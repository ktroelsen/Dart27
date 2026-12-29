namespace Dart27.Api.Game;

// Each player's chance to win each remaining match on the way, worked out exactly through the fixed
// bracket. A single match uses Claude's own percentage when there is one, else the players' strengths.
public static class Outlook
{
    /// <summary>Player → match id → chance of winning it.</summary>
    public static Dictionary<string, Dictionary<string, double>> Compute(GameDoc g)
    {
        var win = new Dictionary<string, Dictionary<string, double>>(); // match → player → chance of winning it
        foreach (var m in g.Matches.OrderBy(m => m.Round))
        {
            if (m.Winner is { } w) { win[m.Id] = new() { [w] = 1 }; continue; }
            var f = Draw.Feeders(m);
            var a = Side(m, m.A, f?.A, win);
            var b = Side(m, m.B, f?.B, win);
            var res = new Dictionary<string, double>();
            foreach (var (pa, ca) in a)
                foreach (var (pb, cb) in b)
                {
                    var p = Beats(g, m, pa, pb);
                    res[pa] = res.GetValueOrDefault(pa) + ca * cb * p;
                    res[pb] = res.GetValueOrDefault(pb) + ca * cb * (1 - p);
                }
            win[m.Id] = res;
        }
        var by = new Dictionary<string, Dictionary<string, double>>();
        foreach (var (id, players) in win)
            foreach (var (p, c) in players)
                (by.TryGetValue(p, out var d) ? d : by[p] = [])[id] = Math.Round(c, 4);
        return by;
    }

    static Dictionary<string, double> Side(Match m, string? known, string? feeder, Dictionary<string, Dictionary<string, double>> win)
    {
        if (known is not null) return new() { [known] = 1 };
        if (feeder is not null) return win[feeder];
        return new() { ["michael-van-gerwen"] = 0.7, ["ryan-joyce"] = 0.3 }; // r16-8 until match 112 is over
    }

    // Longer matches favour the better player a little more.
    static double Beats(GameDoc g, Match m, string a, string b)
    {
        if (g.Predictions.GetValueOrDefault(m.Id) is { } x)
        {
            if (x.A == a && x.B == b) return x.WinA;
            if (x.A == b && x.B == a) return 1 - x.WinA;
        }
        var len = Math.Sqrt(Draw.FirstTo(m.Round) / 4.0);
        return 1 / (1 + Math.Exp(-len * (g.Strengths.GetValueOrDefault(a) - g.Strengths.GetValueOrDefault(b))));
    }
}
