namespace Dart27.Api.Game;

public enum Round { R32, R16, QF, SF, F }
public enum Most { A, B, Equal }

// A player still in the tournament at the last 16 (Seed/players.json). Images are uploaded by the admin.
public record Player(string Id, string Name, string Country, int? Seed, string? Nickname, string? Born, string? Home,
    string? Darts, string? Best, string? Bio, List<string> Titles);

// The whole app state: one JSON document, App_Data/game.json. Version is the ETag's base.
public class GameDoc
{
    public int Version { get; set; }
    public List<Match> Matches { get; set; } = [];
    /// <summary>Rounds 1–3 and everything else Wikipedia lists, for the players' way through the tournament.</summary>
    public List<Played> Played { get; set; } = [];
    public List<Guess> Guesses { get; set; } = [];
    /// <summary>No longer part of the game: the bracket is only for information since 30 December. Kept as it was filled in.</summary>
    public List<BracketGuess> Brackets { get; set; } = [];
    public List<Comment> Comments { get; set; } = [];
    public List<string> People { get; set; } = [];
    public Dictionary<string, Prediction> Predictions { get; set; } = [];
    /// <summary>Playing strength on a logit scale (difference 0 = 50/50 in a best of 7), from the analysis file.</summary>
    public Dictionary<string, double> Strengths { get; set; } = [];
    public Dictionary<string, long> Images { get; set; } = [];
    public Pending? Pending { get; set; }
    /// <summary>Why the last question to Claude gave no answer; shown at its match until the next one.</summary>
    public PredictError? PredictError { get; set; }
    public DateTimeOffset? SyncedAt { get; set; }
    public string? SyncError { get; set; }
}

/// <summary>The admin asked Claude for a prediction and the answer has not arrived yet.</summary>
public record Pending(string MatchId, DateTimeOffset At);
public record PredictError(string MatchId, string Text);

public class Match
{
    public required string Id { get; set; }
    public Round Round { get; set; }
    public int Index { get; set; }
    public string? A { get; set; }
    public string? B { get; set; }
    /// <summary>When the match is expected to start (Draw.StartOf); its guesses lock here.</summary>
    public DateTimeOffset StartUtc { get; set; }
    /// <summary>False while only the day is known; StartUtc is then the day's first session.</summary>
    public bool StartKnown { get; set; }
    /// <summary>When the admin started the match; that locks the guesses before the expected time.</summary>
    public DateTimeOffset? StartedAt { get; set; }
    /// <summary>The admin opened it again after its time had passed, because it begins later. The clock no longer locks it.</summary>
    public bool Held { get; set; }
    /// <summary>Order of play within the tournament (Wikipedia's match number), when known.</summary>
    public int? No { get; set; }
    public int SetsA { get; set; }
    public int SetsB { get; set; }
    /// <summary>Legs per set, [a, b].</summary>
    public List<int[]> Sets { get; set; } = [];
    public double? AvgA { get; set; }
    public double? AvgB { get; set; }
    public bool Done { get; set; }
    /// <summary>The admin typed the result; the sync leaves it alone.</summary>
    public bool Manual { get; set; }
    public double Line180 { get; set; }
    public Stats? Stats { get; set; }
    /// <summary>What a win for A is worth, 1–5 of the 6 shared points; B's is the rest (Rules.ShareWinPoints). Null: 3 each.</summary>
    public int? WinPointsA { get; set; }

    public int WinPoints(bool a) => a ? WinPointsA ?? 3 : Rules.SharedPoints - (WinPointsA ?? 3);
    public string? Winner => !Done ? null : SetsA > SetsB ? A : B;
    /// <summary>The times are estimates, so a match that is already under way is locked too.</summary>
    public bool Locked(DateTimeOffset now) => Done || StartedAt is not null || (now >= StartUtc && !Held) || Sets.Count > 0 || SetsA + SetsB > 0;
}

/// <summary>What the special bets are settled on. Any field may be unknown; its bet then waits.</summary>
public class Stats
{
    public int? T180A { get; set; }
    public int? T180B { get; set; }
    public int? High { get; set; }
    public bool? NineDarter { get; set; }
    public string? Source { get; set; }
    public bool Manual { get; set; }
}

public record Played(int No, int Round, DateOnly Date, string A, string B, int SetsA, int SetsB, double? AvgA, double? AvgB);

public class Guess
{
    /// <summary>Written by the admin after the match had locked.</summary>
    public bool Late { get; set; }
    public required string By { get; set; }
    public required string MatchId { get; set; }
    public required string Winner { get; set; }
    public int WinnerSets { get; set; }
    public int LoserSets { get; set; }
    public bool? Over180 { get; set; }
    public int? High { get; set; }
    public Most? Most180 { get; set; }
    public bool? NineDarter { get; set; }
    public DateTimeOffset At { get; set; }
}

public class BracketGuess
{
    public required string By { get; set; }
    /// <summary>Match id → the player who wins it.</summary>
    public Dictionary<string, string> Picks { get; set; } = [];
    public DateTimeOffset At { get; set; }
}

public record Comment(string Id, string? MatchId, string By, string Text, DateTimeOffset At);

public record Source(string Title, string Url);

// Claude's analysis of one match, written by .github/workflows/predict.yml into data/analysis.json.
public class Prediction
{
    public required string A { get; set; }
    public required string B { get; set; }
    public DateTimeOffset At { get; set; }
    /// <summary>Chance that A wins, 0–1.</summary>
    public double WinA { get; set; }
    public int SetsA { get; set; }
    public int SetsB { get; set; }
    public double Expected180 { get; set; }
    public Most Most180 { get; set; }
    public int High { get; set; }
    /// <summary>Chance of a nine-darter, 0–1.</summary>
    public double NineChance { get; set; }
    public string Summary { get; set; } = "";
    public List<string> Reasons { get; set; } = [];
    public string? HeadToHead { get; set; }
    public string? FormA { get; set; }
    public string? FormB { get; set; }
    public List<Source> Sources { get; set; } = [];
}

public class Analysis
{
    public Dictionary<string, double> Strengths { get; set; } = [];
    public Dictionary<string, Prediction> Predictions { get; set; } = [];
    public Dictionary<string, Stats> Stats { get; set; } = [];
}

public class RuleException(string message) : Exception(message);
