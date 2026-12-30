namespace Dart27.Api.Game;

public record GuessView(string By, string Winner, int WinnerSets, int LoserSets, bool? Over180, int? High, Most? Most180, bool? NineDarter, bool Late, Points? Points);
public record MatchView(string Id, Round Round, int Index, string? A, string? B, List<string> CanA, List<string> CanB, DateTimeOffset StartUtc, bool StartKnown,
    int? No, int SetsA, int SetsB, List<int[]> Sets, double? AvgA, double? AvgB, bool Done, bool Manual, bool Locked, bool Started, bool Held, double Line180, int FirstTo, int WinPointsA, int WinPointsB, Stats? Stats,
    Prediction? Prediction, List<GuessView> Guesses, List<string> Guessed);
public record BracketView(string By, Dictionary<string, string> Picks, int Points);
public record TableRow(string Name, int Points, int MatchPoints, int BracketPoints, int Winners, int Exact, int Guesses);
public record PlayerView(Player Player, long? Image, Dictionary<string, double> Chances);
public record StateView(int Version, DateTimeOffset Now, List<MatchView> Matches, List<PlayerView> Players, List<Played> Played, List<TableRow> Table,
    List<BracketView> Brackets, List<string> BracketDone, DateTimeOffset BracketLock, bool BracketLocked, List<Comment> Comments, Pending? Pending, PredictError? PredictError,
    string? PredictUrl, DateTimeOffset? SyncedAt, string? SyncError);

public static class Views
{
    /// <summary>What one person may see: others' guesses stay hidden until the match (or the bracket) locks.</summary>
    public static StateView State(GameDoc g, string me, DateTimeOffset now, string? predictUrl)
    {
        var chances = Outlook.Compute(g);
        var bracketLocked = now >= Draw.BracketLock;
        return new(g.Version, now,
            [.. g.Matches.Select(m => Of(g, m, me, now))],
            [.. Draw.Players.Select(p => new PlayerView(p, g.Images.TryGetValue(p.Id, out var v) ? v : null, chances.GetValueOrDefault(p.Id) ?? []))],
            g.Played, Table(g),
            [.. g.Brackets.Where(b => bracketLocked || b.By == me).Select(b => new BracketView(b.By, b.Picks, Rules.Score(g, b)))],
            [.. g.Brackets.Select(b => b.By)], Draw.BracketLock, bracketLocked,
            g.Comments, g.Pending, g.PredictError, predictUrl, g.SyncedAt, g.SyncError);
    }

    static MatchView Of(GameDoc g, Match m, string me, DateTimeOffset now)
    {
        var all = g.Guesses.Where(x => x.MatchId == m.Id).ToList();
        var locked = m.Locked(now);
        return new(m.Id, m.Round, m.Index, m.A, m.B, [.. Draw.Candidates(g, m, true)], [.. Draw.Candidates(g, m, false)], m.StartUtc, m.StartKnown,
            m.No, m.SetsA, m.SetsB, m.Sets, m.AvgA, m.AvgB, m.Done, m.Manual, locked, m.StartedAt is not null, m.Held, m.Line180, Draw.FirstTo(m.Round), m.WinPoints(true), m.WinPoints(false), m.Stats,
            // A corrected earlier result can change who plays; then the old analysis is about another match.
            g.Predictions.GetValueOrDefault(m.Id) is { } p && p.A == m.A && p.B == m.B ? p : null,
            [.. all.Where(x => locked || x.By == me).Select(x => new GuessView(x.By, x.Winner, x.WinnerSets, x.LoserSets, x.Over180, x.High, x.Most180, x.NineDarter, x.Late, Rules.Score(m, x, all)))],
            [.. all.Select(x => x.By)]);
    }

    public static List<TableRow> Table(GameDoc g)
    {
        var names = g.People.Concat(g.Guesses.Select(x => x.By)).Concat(g.Brackets.Select(b => b.By)).Append(Rules.Claude).Distinct();
        return [.. names.Select(name =>
        {
            var mine = g.Guesses.Where(x => x.By == name).ToList();
            var points = mine.Select(x => Rules.Score(Draw.Find(g, x.MatchId), x, g.Guesses)).OfType<Points>().ToList();
            var fromMatches = points.Sum(p => p.Total);
            var fromBracket = g.Brackets.FirstOrDefault(b => b.By == name) is { } b ? Rules.Score(g, b) : 0;
            return new TableRow(name, fromMatches + fromBracket, fromMatches, fromBracket, points.Count(p => p.Winner > 0), points.Count(p => p.Score > 0), mine.Count);
        }).OrderByDescending(r => r.Points).ThenByDescending(r => r.Exact).ThenByDescending(r => r.Winners).ThenBy(r => r.Name)];
    }
}
