namespace Dart27.Api.Game;

public record Points(int Winner, int Score, int Over180, int High, int Most180, int Nine)
{
    public int Total => Winner + Score + Over180 + High + Most180 + Nine;
}

// The only place that knows the game: what may be guessed and when, and what it is worth.
public static class Rules
{
    public const string Claude = "Claude";

    public static void SaveGuess(GameDoc g, string by, string matchId, GuessInput x, DateTimeOffset now)
    {
        if (Draw.Find(g, matchId).Locked(now)) throw new RuleException("Kampen er begyndt, så gættet er låst.");
        Put(g, by, matchId, x, now, late: false);
    }

    /// <summary>The admin writes a guess for somebody who was too late. It is marked for all to see and never replaces one made in time.</summary>
    public static void SaveLateGuess(GameDoc g, string by, string matchId, GuessInput x, DateTimeOffset now)
    {
        if (!Draw.Find(g, matchId).Locked(now)) throw new RuleException("Kampen er ikke låst endnu, så spilleren kan selv gætte.");
        if (!g.People.Contains(by)) throw new RuleException("Spilleren er ikke med i spillet.");
        if (g.Guesses.Any(o => o.By == by && o.MatchId == matchId && !o.Late)) throw new RuleException("Spilleren har allerede gættet på kampen.");
        Put(g, by, matchId, x, now, late: true);
    }

    static void Put(GameDoc g, string by, string matchId, GuessInput x, DateTimeOffset now, bool late)
    {
        var m = Draw.Find(g, matchId);
        if (m.A is null || m.B is null) throw new RuleException("Spillerne er ikke fundet endnu.");
        if (x.Winner != m.A && x.Winner != m.B) throw new RuleException("Vælg en af de to spillere.");
        if (x.LoserSets < 0 || x.LoserSets >= Draw.FirstTo(m.Round)) throw new RuleException("Resultatet passer ikke til kampen.");
        if (x.High is < 2 or > 170) throw new RuleException("Højeste lukning er mellem 2 og 170.");

        g.Guesses.RemoveAll(o => o.By == by && o.MatchId == matchId);
        g.Guesses.Add(new Guess
        {
            By = by, MatchId = matchId, Winner = x.Winner!, WinnerSets = Draw.FirstTo(m.Round), LoserSets = x.LoserSets,
            Over180 = x.Over180, High = x.High, Most180 = x.Most180, NineDarter = x.NineDarter, At = now, Late = late,
        });
    }

    /// <summary>A whole bracket at once. Every pick must be able to reach its match through the other picks.</summary>
    public static void SaveBracket(GameDoc g, string by, Dictionary<string, string> picks, DateTimeOffset now)
    {
        if (now >= Draw.BracketLock) throw new RuleException("Vejen til finalen er låst.");
        var clean = new Dictionary<string, string>();
        foreach (var m in g.Matches.Where(m => m.Round != Round.R32).OrderBy(m => m.Round))
        {
            if (!picks.TryGetValue(m.Id, out var p)) continue;
            bool Can(bool sideA, string? feeder) => m.Round == Round.R16
                ? Draw.Candidates(g, m, sideA).Contains(p)
                : (Draw.Find(g, feeder!).Winner ?? clean.GetValueOrDefault(feeder!)) == p;
            var f = Draw.Feeders(m);
            if (!Can(true, f.A) && !Can(false, f.B)) throw new RuleException("Træet hænger ikke sammen: en vinder er ikke med i runden før.");
            clean[m.Id] = p;
        }
        g.Brackets.RemoveAll(b => b.By == by);
        g.Brackets.Add(new BracketGuess { By = by, Picks = clean, At = now });
    }

    public static int BracketPoints(Round r) => r switch { Round.R32 => 0, Round.R16 => 1, Round.QF => 3, Round.SF => 6, _ => 12 };

    public static int Score(GameDoc g, BracketGuess b) => g.Matches
        .Where(m => m.Winner is not null && !Draw.NoBracketPoints.Contains(m.Id) && b.Picks.GetValueOrDefault(m.Id) == m.Winner)
        .Sum(m => BracketPoints(m.Round));

    public const int SharedPoints = 6;

    /// <summary>The bigger the favourite, the less a win is worth: 6 points are split 1–5 to 5–1 by the chances. Follows the
    /// newest odds until the match locks and stands still from then on.</summary>
    public static void ShareWinPoints(GameDoc g, DateTimeOffset now)
    {
        foreach (var m in g.Matches.Where(m => m.A is not null && m.B is not null && !m.Locked(now)))
            m.WinPointsA = Math.Clamp((int)Math.Round(SharedPoints * (1 - Outlook.Beats(g, m, m.A!, m.B!)), MidpointRounding.AwayFromZero), 1, SharedPoints - 1);
    }

    /// <summary>Points for one guess; null until the match is over. "Closest" is among everyone who guessed.</summary>
    public static Points? Score(Match m, Guess x, IEnumerable<Guess> all)
    {
        if (m.Winner is not { } winner) return null;
        var s = m.Stats;
        var right = x.Winner == winner;
        var exact = right && x.LoserSets == Math.Min(m.SetsA, m.SetsB);
        int over = 0, high = 0, most = 0, nine = 0;
        if (s is { T180A: { } a, T180B: { } b })
        {
            if (x.Over180 is { } o && o == a + b > m.Line180) over = 2;
            if (x.Most180 is { } q && q == (a > b ? Most.A : a < b ? Most.B : Most.Equal)) most = q == Most.Equal ? 4 : 1; // a tie is about four times as rare
        }
        if (s?.High is { } h && x.High is { } mine)
        {
            var best = all.Where(o => o.MatchId == m.Id && o.High is not null).Min(o => Math.Abs(o.High!.Value - h));
            if (Math.Abs(mine - h) == best) high = 2;
        }
        if (s?.NineDarter is { } n && x.NineDarter == n) nine = n ? 10 : 1;
        return new(right ? m.WinPoints(winner == m.A) : 0, exact ? 2 : 0, over, high, most, nine);
    }

    /// <summary>The admin says the match has begun: guesses lock at once, whatever the expected time.</summary>
    public static void Start(GameDoc g, string id, DateTimeOffset now)
    {
        var m = Draw.Find(g, id);
        if (m.A is null || m.B is null) throw new RuleException("Spillerne er ikke fundet endnu.");
        if (m.Done) throw new RuleException("Kampen er slut.");
        m.StartedAt ??= now;
        m.Held = false;
    }

    /// <summary>The admin opens a match again: after a slip, or because it begins later than expected. From then on it locks when
    /// the admin starts it or the first set is on the board; before its expected time also when that comes.</summary>
    public static void Reopen(GameDoc g, string id, DateTimeOffset now)
    {
        var m = Draw.Find(g, id);
        if (m.Done || m.Sets.Count > 0 || m.SetsA + m.SetsB > 0) throw new RuleException("Kampen er i gang eller slut, så den kan ikke låses op.");
        m.StartedAt = null;
        m.Held = now >= m.StartUtc;
    }

    public static void SetResult(GameDoc g, string id, int a, int b)
    {
        var m = Draw.Find(g, id);
        var n = Draw.FirstTo(m.Round);
        if (m.A is null || m.B is null) throw new RuleException("Spillerne er ikke fundet endnu.");
        if (Math.Max(a, b) != n || Math.Min(a, b) < 0 || Math.Min(a, b) >= n) throw new RuleException($"Der spilles først til {n} sæt.");
        // Legs per set are the sync's; they stay only if they still fit the typed result.
        if (m.SetsA != a || m.SetsB != b) m.Sets = [];
        m.SetsA = a; m.SetsB = b; m.Done = true; m.Manual = true;
        Draw.Advance(g);
    }

    public static void SetStats(GameDoc g, string id, Stats s)
    {
        if (s.T180A is < 0 or > 99 || s.T180B is < 0 or > 99 || s.High is < 2 or > 170) throw new RuleException("Tjek tallene igen.");
        var m = Draw.Find(g, id);
        if (!m.Done) throw new RuleException("Kampen er ikke slut endnu.");
        s.Manual = true;
        s.Source = "Tastet ind";
        m.Stats = s;
    }

    /// <summary>Back to what Wikipedia says; the next sync fills it in.</summary>
    public static void ClearResult(GameDoc g, string id)
    {
        var m = Draw.Find(g, id);
        m.SetsA = m.SetsB = 0; m.Sets = []; m.Done = m.Manual = false; m.AvgA = m.AvgB = null;
        Draw.Advance(g);
    }

    public static string? CleanName(string? raw)
    {
        var name = string.Join(' ', (raw ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        return name.Length is 0 or > 30 ? null : name;
    }
}

public record GuessInput(string? Winner, int LoserSets, bool? Over180, int? High, Most? Most180, bool? NineDarter);
