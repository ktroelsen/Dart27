using System.Globalization;
using System.Text.RegularExpressions;

namespace Dart27.Api.Game;

public record WikiMatch(int No, DateTimeOffset StartUtc, string A, string B, int SetsA, int SetsB, List<int[]> Sets, double? AvgA, double? AvgB, bool Done);

// Reads the "Schedule" section of Wikipedia's article: one table row per match with averages and legs
// per set. The article is edited during play, so a running match has its sets but no total yet.
public static partial class Wiki
{
    public static List<WikiMatch> Parse(string text)
    {
        var from = text.IndexOf("==Schedule==", StringComparison.Ordinal);
        if (from < 0) return [];
        var to = text.IndexOf("\n==Draw==", from, StringComparison.Ordinal);
        var list = new List<WikiMatch>();
        DateOnly? date = null;
        var time = new TimeOnly(12, 30);
        foreach (var line in (to < 0 ? text[from..] : text[from..to]).Split('\n'))
        {
            if (DateRx().Match(line) is { Success: true } d &&
                DateOnly.TryParseExact(d.Groups[1].Value, "d MMMM yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)) date = day;
            if (SessionRx().Match(line) is { Success: true } s && TimeOnly.TryParse(s.Groups[1].Value, CultureInfo.InvariantCulture, out var t)) time = t;
            if (date is { } on && Row(line, new DateTimeOffset(on.ToDateTime(time), TimeSpan.Zero)) is { } m) list.Add(m);
        }
        return list;
    }

    static WikiMatch? Row(string line, DateTimeOffset start)
    {
        if (NoRx().Match(line) is not { Success: true } no) return null;
        var number = int.Parse(no.Groups[1].Value, CultureInfo.InvariantCulture);
        if (number is < 1 or > 127) return null;
        // "||" also turns up as a typo inside templates; there it is one separator, not a new cell.
        var cells = TemplateRx().Replace(line, m => m.Value.Replace("||", "|")).Split("||");
        var ia = Array.FindIndex(cells, c => c.Contains("{{PDCFlag|"));
        var ib = Array.FindLastIndex(cells, c => c.Contains("{{PDCFlag|"));
        if (ia < 0 || ib != ia + 2 || Name(cells[ia]) is not { } a || Name(cells[ib]) is not { } b) return null;

        var firstTo = number switch { <= 96 => 3, <= 120 => 4, <= 124 => 5, <= 126 => 6, _ => 7 };
        var sets = cells[(ib + 1)..].Select(Score).OfType<int[]>().ToList();
        var total = Score(cells[ia + 1]);
        var done = total is not null && Math.Max(total[0], total[1]) == firstTo && Math.Min(total[0], total[1]) < firstTo;
        var won = done ? total! : [sets.Count(s => Won(s, 0)), sets.Count(s => Won(s, 1))];
        return new(number, start, a, b, won[0], won[1], sets, Avg(cells[ia]), Avg(cells[ib]), done);
    }

    static bool Won(int[] s, int side) => s[side] >= 3 && s[side] > s[1 - side];
    static int[]? Score(string cell) =>
        ScoreRx().Match(cell) is { Success: true } m ? [int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value)] : null;
    static string? Name(string cell)
    {
        var args = cell[(cell.IndexOf("{{PDCFlag|", StringComparison.Ordinal) + 10)..].Split("}}")[0].Split('|');
        var name = args.FirstOrDefault(x => x.Length > 0 && !x.Contains('='))
            ?? args.FirstOrDefault(x => x.StartsWith("txt=", StringComparison.Ordinal))?[4..];
        return string.IsNullOrWhiteSpace(name) ? null : name.Trim();
    }
    static double? Avg(string cell) =>
        AvgRx().Match(cell) is { Success: true } m && double.TryParse(m.Groups[1].Value, CultureInfo.InvariantCulture, out var v) ? v : null;

    /// <summary>Wikipedia's name → our player id ("Cam Crabtree" → "cam-crabtree").</summary>
    public static string Slug(string name) => name.Trim().ToLowerInvariant().Replace(' ', '-').Replace("'", "") switch
    {
        "cameron-crabtree" => "cam-crabtree",
        "david-chisnall" => "dave-chisnall",
        var s => s,
    };

    [GeneratedRegex(@"title=\w+, (\d{1,2} \w+ \d{4})")] private static partial Regex DateRx();
    [GeneratedRegex(@"session \((\d{1,2}:\d{2})")] private static partial Regex SessionRx();
    [GeneratedRegex(@"^\|\s*'''(\d+)'''")] private static partial Regex NoRx();
    [GeneratedRegex(@"\{\{[^{}]*\}\}")] private static partial Regex TemplateRx();
    [GeneratedRegex(@"dart score\|(\d+)\|(\d+)")] private static partial Regex ScoreRx();
    [GeneratedRegex(@"avg=\s*(\d+(?:\.\d+)?)")] private static partial Regex AvgRx();
}
