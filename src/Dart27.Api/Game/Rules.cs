namespace Dart27.Api.Game;

public record Points(int Winner, int Score, int Over180, int High, int Most180, int Nine, int Factor)
{
    public int Total => (Winner + Score + Over180 + High + Most180 + Nine) * Factor;
}

// The only place that knows the game: what may be guessed and when, and what it is worth.
public static class Rules
{
    public const string Claude = "Claude";

    public static void SaveGuess(GameDoc g, string by, string matchId, GuessInput x, DateTimeOffset now)
    {
        var m = Draw.Find(g, matchId);
        if (m.Locked(now)) throw new RuleException("Kampen er begyndt, så gættet er låst.");
        if (m.A is null || m.B is null) throw new RuleException("Spillerne er ikke fundet endnu.");
        if (x.Winner != m.A && x.Winner != m.B) throw new RuleException("Vælg en af de to spillere.");
        if (x.LoserSets < 0 || x.LoserSets >= Draw.FirstTo(m.Round)) throw new RuleException("Resultatet passer ikke til kampen.");
        if (x.High is < 2 or > 170) throw new RuleException("Højeste lukning er mellem 2 og 170.");

        if (x.Joker)
        {
            foreach (var other in g.Guesses.Where(o => o.By == by && o.MatchId != matchId && o.Joker))
            {
                var om = Draw.Find(g, other.MatchId);
                if (om.StartUtc.UtcDateTime.Date != m.StartUtc.UtcDateTime.Date) continue;
                if (om.Locked(now)) throw new RuleException("Du har allerede brugt dagens joker på en kamp, der er begyndt.");
                other.Joker = false; // the joker moves
            }
        }
        g.Guesses.RemoveAll(o => o.By == by && o.MatchId == matchId);
        g.Guesses.Add(new Guess
        {
            By = by, MatchId = matchId, Winner = x.Winner!, WinnerSets = Draw.FirstTo(m.Round), LoserSets = x.LoserSets,
            Over180 = x.Over180, High = x.High, Most180 = x.Most180, NineDarter = x.NineDarter, Joker = x.Joker, At = now,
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
            if (x.Most180 is { } q && q == (a > b ? Most.A : a < b ? Most.B : Most.Equal)) most = 1;
        }
        if (s?.High is { } h && x.High is { } mine)
        {
            var best = all.Where(o => o.MatchId == m.Id && o.High is not null).Min(o => Math.Abs(o.High!.Value - h));
            if (Math.Abs(mine - h) == best) high = 2;
        }
        if (s?.NineDarter is { } n && x.NineDarter == n) nine = n ? 10 : 1;
        return new(right ? 3 : 0, exact ? 3 : 0, over, high, most, nine, x.Joker ? 2 : 1);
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

public record GuessInput(string? Winner, int LoserSets, bool? Over180, int? High, Most? Most180, bool? NineDarter, bool Joker);
