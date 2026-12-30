using System.Reflection;
using System.Text.Json;
using Dart27.Api.Storage;

namespace Dart27.Api.Game;

// The fixed bracket from the last 16 to the final, plus the one match of round 3 still to play when the game opened. The draw was made on 30 November, so who meets whom
// is known all the way: winners of r16-1 and r16-2 meet in qf-1, qf-1 and qf-2 in sf-1, and so on.
public static class Draw
{
    public static readonly IReadOnlyList<Player> Players = Load<List<Player>>("players.json");
    public static readonly IReadOnlyDictionary<string, Player> ById = Players.ToDictionary(p => p.Id);

    static readonly DateTimeOffset Tue29Eve = Utc(12, 29, 19, 0), Wed30Noon = Utc(12, 30, 12, 30), Wed30Eve = Utc(12, 30, 19, 0);

    /// <summary>Brackets lock when the first afternoon session of the last 16 starts.</summary>
    public static readonly DateTimeOffset BracketLock = Wed30Noon;
    /// <summary>These two were played before the game opened, so they give no bracket points to anyone.</summary>
    public static readonly string[] NoBracketPoints = ["r16-1", "r16-2"];

    public static int FirstTo(Round r) => r switch { Round.R32 or Round.R16 => 4, Round.QF => 5, Round.SF => 6, _ => 7 };
    static double Line(Round r) => r switch { Round.R32 or Round.R16 => 13.5, Round.QF => 17.5, Round.SF => 21.5, _ => 25.5 };

    public static List<Match> NewMatches()
    {
        Match M(string id, Round r, int i, string? a, string? b, DateTimeOffset start, bool known = false, int? no = null) =>
            new() { Id = id, Round = r, Index = i, A = a, B = b, StartUtc = start, StartKnown = known, No = no, Line180 = Line(r) };
        return
        [
            M("r32-1", Round.R32, 0, "michael-van-gerwen", "ryan-joyce", Tue29Eve.AddMinutes(15), true, 112),
            M("r16-1", Round.R16, 0, "luke-littler", "cor-dekker", Tue29Eve, true, 114),
            M("r16-2", Round.R16, 1, "beau-greaves", "rob-cross", Tue29Eve, true, 113),
            M("r16-3", Round.R16, 2, "luke-humphries", "jermaine-wattimena", Wed30Eve, true),
            M("r16-4", Round.R16, 3, "andrew-gilding", "martin-schindler", Wed30Noon, true, 116),
            M("r16-5", Round.R16, 4, "daryl-gurney", "gary-anderson", Wed30Noon, true, 117),
            M("r16-6", Round.R16, 5, "ross-smith", "stephen-bunting", Wed30Eve, true),
            M("r16-7", Round.R16, 6, "alan-soutar", "cam-crabtree", Wed30Noon, true, 115),
            // A is the winner of r32-1.
            M("r16-8", Round.R16, 7, null, "dave-chisnall", Wed30Eve, true),
            M("qf-1", Round.QF, 0, null, null, Utc(1, 1, 12, 30)),
            M("qf-2", Round.QF, 1, null, null, Utc(1, 1, 12, 30)),
            M("qf-3", Round.QF, 2, null, null, Utc(1, 1, 12, 30)),
            M("qf-4", Round.QF, 3, null, null, Utc(1, 1, 12, 30)),
            M("sf-1", Round.SF, 0, null, null, Utc(1, 2, 19, 0), true),
            M("sf-2", Round.SF, 1, null, null, Utc(1, 2, 19, 0), true),
            M("f-1", Round.F, 0, null, null, Utc(1, 3, 19, 0), true, 127),
        ];
    }

    /// <summary>The matches whose winners meet in this one; null for a side that the draw filled in.</summary>
    public static (string? A, string? B) Feeders(Match m) => m.Round switch
    {
        Round.QF => ($"r16-{2 * m.Index + 1}", $"r16-{2 * m.Index + 2}"),
        Round.SF => ($"qf-{2 * m.Index + 1}", $"qf-{2 * m.Index + 2}"),
        Round.F => ("sf-1", "sf-2"),
        Round.R16 when m.Index == 7 => ("r32-1", null),
        _ => (null, null),
    };

    /// <summary>Who can still be in each side of a match: known players, else both sides of the feeder.</summary>
    public static HashSet<string> Candidates(GameDoc g, Match m, bool sideA)
    {
        if ((sideA ? m.A : m.B) is { } known) return [known];
        var f = Feeders(m);
        var from = Find(g, (sideA ? f.A : f.B)!);
        return from.Winner is { } w ? [w] : [.. Candidates(g, from, true), .. Candidates(g, from, false)];
    }

    public static Match Find(GameDoc g, string id) =>
        g.Matches.FirstOrDefault(m => m.Id == id) ?? throw new RuleException("Kampen findes ikke.");

    /// <summary>Moves winners on. A match whose players change starts over (a corrected result before it).</summary>
    public static void Advance(GameDoc g)
    {
        // Also adds a match that a stored game from an older version does not have.
        if (g.Matches.Count < 16) g.Matches = [.. NewMatches().Select(n => g.Matches.Find(m => m.Id == n.Id) ?? n)];
        foreach (var m in g.Matches.OrderBy(m => m.Round))
        {
            var f = Feeders(m);
            Put(m, f.A is null ? m.A : Find(g, f.A).Winner, f.B is null ? m.B : Find(g, f.B).Winner);
        }
    }

    /// <summary>The first match starts 15 minutes into the session and the rest follow 90 minutes apart, as the TV times do.</summary>
    public static DateTimeOffset StartOf(WikiMatch w, List<WikiMatch> all) =>
        w.StartUtc.AddMinutes(15 + 90 * all.Count(o => o.StartUtc == w.StartUtc && o.No < w.No));

    public static void Put(Match m, string? a, string? b)
    {
        if (m.A == a && m.B == b) return;
        var had = m.A is not null && m.B is not null;
        m.A = a; m.B = b;
        if (!had) return;
        m.SetsA = m.SetsB = 0; m.Sets = []; m.AvgA = m.AvgB = null; m.Done = m.Manual = false; m.Stats = null; m.StartedAt = null; m.Held = false; m.WinPointsA = null;
    }

    static DateTimeOffset Utc(int month, int day, int h, int min) => new(month == 12 ? 2026 : 2027, month, day, h, min, 0, TimeSpan.Zero);

    /// <summary>schedule.txt is Wikipedia's schedule as of 29 December, so the app has rounds 1–3 from its first second.</summary>
    public static string SeedText(string name)
    {
        using var s = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("Seed." + name)!);
        return s.ReadToEnd();
    }

    static T Load<T>(string name) => JsonSerializer.Deserialize<T>(SeedText(name), AppJson.Options)!;
}
