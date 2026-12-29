using System.Text.Json;
using Dart27.Api.Storage;

namespace Dart27.Api.Game;

// Fetches Wikipedia (fixtures and results) every few minutes, and the analysis file from GitHub – more
// often while a prediction the admin asked for is on its way. Nothing here starts Claude.
public class Sync(IHttpClientFactory http, JsonDoc<GameDoc> doc, IConfiguration config, IClaude claude, TimeProvider clock, ILogger<Sync> log) : BackgroundService
{
    public static readonly TimeSpan PendingFor = TimeSpan.FromMinutes(20);
    static readonly TimeSpan Every = TimeSpan.FromMinutes(3), WhilePending = TimeSpan.FromSeconds(20), StaleAfter = TimeSpan.FromMinutes(15);

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await doc.UpdateAsync(g =>
        {
            var seed = Wiki.Parse(Draw.SeedText("schedule.txt"));
            if (g.Played.Count == 0) ApplyWiki(g, seed);
            Draw.Advance(g);
            ApplyTimes(g, seed);
            Rules.ShareWinPoints(g, clock.GetUtcNow());
            if (claude.Configured) g.Pending = null; // a restart stopped the question
            g.Version++;
            return 0;
        }, ct);
        if (!config.GetValue("Sync:Background", true)) return;
        var wikiAt = DateTimeOffset.MinValue;
        var analysisAt = DateTimeOffset.MinValue;
        while (!ct.IsCancellationRequested)
        {
            var now = clock.GetUtcNow();
            var pending = (await doc.ReadAsync(ct)).Pending is not null;
            if (now - wikiAt >= Every) { wikiAt = now; await WikiAsync(ct); }
            if (now - analysisAt >= (pending ? TimeSpan.Zero : Every)) { analysisAt = now; await AnalysisAsync(ct); }
            await Task.Delay(WhilePending, clock, ct);
        }
    }

    public async Task WikiAsync(CancellationToken ct)
    {
        string? error = null;
        try
        {
            var list = Wiki.Parse(await GetAsync(config["Sources:Wiki"]!, ct));
            // An emptied or broken article must not touch what we have.
            if (list.Count < 90) throw new InvalidDataException($"only {list.Count} matches found");
            var now = clock.GetUtcNow();
            await SaveAsync(g => { ApplyWiki(g, list); g.SyncedAt = now; g.SyncError = null; }, ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or InvalidDataException || (ex is OperationCanceledException && !ct.IsCancellationRequested))
        {
            log.LogWarning(ex, "Wikipedia sync failed");
            error = "Wikipedia svarede ikke – viser de seneste resultater, vi har.";
        }
        // One failed fetch is nothing to tell anyone; stale data is.
        var stale = clock.GetUtcNow() - StaleAfter;
        if (error is not null) await SaveAsync(g => g.SyncError = g.SyncedAt is { } at && at > stale ? null : error, ct);
    }

    public async Task AnalysisAsync(CancellationToken ct)
    {
        try
        {
            var url = config["Sources:Analysis"]!;
            var json = await GetAsync($"{url}?t={clock.GetUtcNow().ToUnixTimeSeconds() / 20}", ct);
            var a = JsonSerializer.Deserialize<Analysis>(json, AppJson.Options) ?? new();
            await SaveAsync(g => ApplyAnalysis(g, a, clock.GetUtcNow()), ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException || (ex is OperationCanceledException && !ct.IsCancellationRequested))
        {
            log.LogWarning(ex, "Analysis fetch failed");
            await SaveAsync(g => ExpirePending(g, clock.GetUtcNow()), ct);
        }
    }

    // Wikipedia now and then answers 429 with "try again in a second", also to a polite visitor.
    async Task<string> GetAsync(string url, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            using var res = await http.CreateClient("sources").GetAsync(url, ct);
            if ((int)res.StatusCode is not (429 or 503) || attempt == 4)
            {
                res.EnsureSuccessStatusCode();
                return await res.Content.ReadAsStringAsync(ct);
            }
            var wait = res.Headers.RetryAfter?.Delta ?? TimeSpan.Zero;
            await Task.Delay(TimeSpan.FromSeconds(Math.Clamp(wait.TotalSeconds, 3 * attempt, 30)), clock, ct);
        }
    }

    // Version only moves when something other than the sync time changed, so idle phones keep getting 304.
    Task SaveAsync(Action<GameDoc> change, CancellationToken ct) => doc.UpdateAsync(g =>
    {
        string Key() => JsonSerializer.Serialize(g, AppJson.Options);
        var synced = g.SyncedAt;
        var before = Key();
        change(g);
        Rules.ShareWinPoints(g, clock.GetUtcNow());
        var at = g.SyncedAt;
        g.SyncedAt = synced;
        var changed = before != Key();
        g.SyncedAt = at;
        if (changed) g.Version++;
        return 0;
    }, ct);

    public static void ApplyWiki(GameDoc g, List<WikiMatch> list)
    {
        Draw.Advance(g);
        g.Played = [.. list.Where(w => w.Done && w.No < 112).Select(w => new Played(w.No, w.No <= 64 ? 1 : w.No <= 96 ? 2 : 3,
            DateOnly.FromDateTime(w.StartUtc.UtcDateTime), w.A, w.B, w.SetsA, w.SetsB, w.AvgA, w.AvgB))];

        // Round by round: a quarter-final is only recognised once its players have been moved on.
        foreach (var round in Enum.GetValues<Round>())
        {
            foreach (var m in g.Matches.Where(m => m.Round == round && m.A is not null && m.B is not null))
            {
                if (Row(list, m) is not { } w) continue;
                var flip = Wiki.Slug(w.A) != m.A;
                m.AvgA = flip ? w.AvgB : w.AvgA;
                m.AvgB = flip ? w.AvgA : w.AvgB;
                if (m.Manual) continue;
                m.SetsA = flip ? w.SetsB : w.SetsA;
                m.SetsB = flip ? w.SetsA : w.SetsB;
                m.Sets = flip ? [.. w.Sets.Select(s => new[] { s[1], s[0] })] : w.Sets;
                m.Done = w.Done;
            }
            Draw.Advance(g);
        }
        ApplyTimes(g, list);
    }

    static void ApplyTimes(GameDoc g, List<WikiMatch> list)
    {
        foreach (var m in g.Matches)
        {
            if (Row(list, m) is not { } w) continue;
            m.No = w.No;
            m.StartUtc = Draw.StartOf(w, list);
            m.StartKnown = true;
        }
    }

    static WikiMatch? Row(List<WikiMatch> list, Match m) => m.A is null || m.B is null ? null
        : list.FirstOrDefault(w => w.No >= 112 && (Same(w, m.A, m.B) || Same(w, m.B, m.A)));

    static bool Same(WikiMatch w, string a, string b) => Wiki.Slug(w.A) == a && Wiki.Slug(w.B) == b;

    public static void ApplyAnalysis(GameDoc g, Analysis a, DateTimeOffset now)
    {
        Draw.Advance(g);
        if (a.Strengths.Count > 0) g.Strengths = a.Strengths;
        foreach (var (id, p) in a.Predictions)
        {
            if (g.Matches.FirstOrDefault(m => m.Id == id) is not { } m || m.A != p.A || m.B != p.B) continue;
            if (g.Predictions.GetValueOrDefault(id) is { } old && old.At >= p.At) continue;
            p.Sources = [.. p.Sources.Where(s => Uri.TryCreate(s.Url, UriKind.Absolute, out var u) && u.Scheme is "https" or "http")];
            g.Predictions[id] = p;
            if (g.Pending?.MatchId == id) g.Pending = null;

            // Until somebody has guessed, Claude's expectation sets the over/under line.
            if (!m.Locked(now) && g.Guesses.All(x => x.MatchId != id || x.By == Rules.Claude))
                m.Line180 = Math.Max(4.5, Math.Floor(p.Expected180) + 0.5);
            // Claude plays along on the same terms: a prediction made after the lock is no guess.
            if (m.Locked(now) || p.At >= m.StartUtc) continue;
            var aWins = p.SetsA > p.SetsB;
            g.Guesses.RemoveAll(x => x.By == Rules.Claude && x.MatchId == id);
            g.Guesses.Add(new Guess
            {
                By = Rules.Claude, MatchId = id, Winner = aWins ? p.A : p.B, WinnerSets = Draw.FirstTo(m.Round), LoserSets = Math.Min(p.SetsA, p.SetsB),
                Over180 = p.Expected180 > m.Line180, High = Math.Clamp(p.High, 2, 170), Most180 = p.Most180, NineDarter = p.NineChance >= 0.5, At = p.At,
            });
        }
        foreach (var (id, s) in a.Stats)
        {
            if (g.Matches.FirstOrDefault(m => m.Id == id) is not { Done: true } m) continue;
            // A number once found is not lost because a later answer lacks it, and the admin's own are never replaced, only added to.
            var old = m.Stats;
            var (first, then) = old is { Manual: true } ? (old, s) : (s, old);
            m.Stats = new()
            {
                T180A = first.T180A ?? then?.T180A, T180B = first.T180B ?? then?.T180B, High = first.High ?? then?.High,
                NineDarter = first.NineDarter ?? then?.NineDarter, Source = first.Source ?? then?.Source, Manual = old?.Manual ?? false,
            };
            if (g.Pending?.MatchId == id) g.Pending = null;
        }
        if (a.Bracket.Count > 0 && a.BracketAt < Draw.BracketLock && now < Draw.BracketLock && g.Brackets.All(b => b.By != Rules.Claude))
        {
            // Never let a bad file stop the rest.
            try { Rules.SaveBracket(g, Rules.Claude, a.Bracket, now); } catch (RuleException) { /* a pick is already out */ }
        }
        ExpirePending(g, now);
    }

    static void ExpirePending(GameDoc g, DateTimeOffset now)
    {
        if (g.Pending is { } p && now - p.At > PendingFor) g.Pending = null;
    }
}
