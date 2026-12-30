using System.Net.Http.Headers;
using System.Security.Claims;
using Dart27.Api.Auth;
using Dart27.Api.Storage;

namespace Dart27.Api.Game;

// Everyone with a name follows, guesses and comments. Results, statistics, pictures and asking Claude
// need the admin code. Every change answers the whole state, which the app puts in place at once.
public static class GameEndpoints
{
    public static void MapGameEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api").RequireAuthorization();
        var admin = app.MapGroup("/api").RequireAuthorization(AuthEndpoints.AdminPolicy);

        // The poll. What is visible depends on the version, on what has locked, and on who asks.
        api.MapGet("/state", async (HttpContext http, ClaimsPrincipal user, JsonDoc<GameDoc> doc, TimeProvider clock, IConfiguration config, CancellationToken ct) =>
        {
            var g = await doc.ReadAsync(ct);
            var now = clock.GetUtcNow();
            var locked = g.Matches.Count(m => m.Locked(now)) + (now >= Draw.BracketLock ? 100 : 0);
            var etag = $"\"v{g.Version}-{locked}-{Uri.EscapeDataString(user.Identity!.Name!)}\"";
            http.Response.Headers.ETag = etag;
            http.Response.Headers.CacheControl = "no-cache, private";
            return http.Request.Headers.IfNoneMatch == etag
                ? Results.StatusCode(StatusCodes.Status304NotModified)
                : Results.Ok(Views.State(g, user.Identity!.Name!, now, PredictUrl(config)));
        });

        api.MapPut("/matches/{id}/guess", (string id, GuessInput body, Ctx c) => c.Change((g, now) => Rules.SaveGuess(g, c.Me, id, body, now)));
        api.MapPut("/bracket", (BracketInput body, Ctx c) => c.Change((g, now) => Rules.SaveBracket(g, c.Me, body.Picks ?? [], now)));

        api.MapPost("/comments", (CommentInput body, Ctx c) => c.Change((g, now) =>
        {
            var text = (body.Text ?? "").Trim();
            if (text.Length is 0 or > 1000) throw new RuleException("Skriv en kommentar (højst 1000 tegn).");
            if (body.MatchId is not null) Draw.Find(g, body.MatchId);
            g.Comments.Add(new Comment(Guid.NewGuid().ToString("n")[..10], body.MatchId, c.Me, text, now));
            if (g.Comments.Count > 1000) g.Comments.RemoveAt(0);
        }));
        api.MapDelete("/comments/{id}", (string id, Ctx c) => c.Change((g, _) =>
        {
            var x = g.Comments.Find(x => x.Id == id) ?? throw new RuleException("Kommentaren findes ikke.");
            if (x.By != c.Me && !c.Admin) throw new RuleException("Du kan kun slette dine egne kommentarer.");
            g.Comments.Remove(x);
        }));

        api.MapGet("/images/{id}", (string id, HttpContext http, Images images) =>
        {
            if (!Draw.ById.ContainsKey(id) || images.Read(id) is not { } bytes) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=31536000, immutable"; // the address carries ?v=
            http.Response.Headers.XContentTypeOptions = "nosniff";
            return Results.Bytes(bytes, Images.TypeOf(bytes));
        });

        // ---- Admin ----

        admin.MapPost("/matches/{id}/start", (string id, Ctx c) => c.Change((g, now) => Rules.Start(g, id, now)));
        admin.MapDelete("/matches/{id}/start", (string id, Ctx c) => c.Change((g, _) => Draw.Find(g, id).StartedAt = null));
        admin.MapPut("/matches/{id}/guess/{name}", (string id, string name, GuessInput body, Ctx c) => c.Change((g, now) => Rules.SaveLateGuess(g, name, id, body, now)));
        admin.MapDelete("/matches/{id}/guess/{name}", (string id, string name, Ctx c) => c.Change((g, _) => g.Guesses.RemoveAll(x => x.Late && x.By == name && x.MatchId == id)));
        admin.MapPut("/matches/{id}/result", (string id, ResultInput body, Ctx c) => c.Change((g, _) =>
        {
            Rules.SetResult(g, id, body.SetsA, body.SetsB);
            if (body.Stats is { } s) Rules.SetStats(g, id, s);
        }));
        admin.MapDelete("/matches/{id}/result", (string id, Ctx c) => c.Change((g, _) => Rules.ClearResult(g, id)));
        admin.MapPut("/matches/{id}/stats", (string id, Stats body, Ctx c) => c.Change((g, _) => Rules.SetStats(g, id, body)));

        // A screenshot of the match's statistics: Claude reads the numbers, and the admin saves them with the calls above.
        admin.MapPost("/matches/{id}/screenshot", async (string id, HttpRequest req, JsonDoc<GameDoc> doc, Predictor predictor, CancellationToken ct) =>
        {
            if (!predictor.Configured) return Results.Problem("Det kræver ANTHROPIC_API_KEY på serveren.", statusCode: 400);
            var g = await doc.ReadAsync(ct);
            if (g.Matches.Find(m => m.Id == id) is not { A: not null, B: not null } match) return Results.NotFound();
            if (req.ContentLength is null or > Images.MaxBytes) return Results.Problem("Billedet er for stort.", statusCode: 413);
            using var ms = new MemoryStream();
            await req.Body.CopyToAsync(ms, ct);
            var bytes = ms.ToArray();
            if (Images.TypeOf(bytes) is not { } type) return Results.Problem("Det er ikke et billede (PNG, JPG eller WebP).", statusCode: 400);
            try { return Results.Ok(await predictor.ReadAsync(match, bytes, type, ct)); }
            catch (RuleException ex) { return Results.Problem(ex.Message, statusCode: 400); }
        });

        admin.MapPost("/sync", async (Sync sync, Ctx c, CancellationToken ct) =>
        {
            await sync.WikiAsync(ct);
            await sync.AnalysisAsync(ct);
            return await c.Change((_, _) => { });
        });

        // The button: the server asks Claude itself (Predictor). Without an API key it starts the GitHub workflow instead,
        // and without a token for that either, the app opens the workflow's page and this only notes that an answer may come.
        admin.MapPost("/matches/{id}/predict", async (string id, Ctx c, JsonDoc<GameDoc> doc, IConfiguration config, IHttpClientFactory http,
            Predictor predictor, TimeProvider clock, ILogger<Sync> log, CancellationToken ct) =>
        {
            var g = await doc.ReadAsync(ct);
            var now = clock.GetUtcNow();
            if (g.Matches.Find(m => m.Id == id) is not { } match) return Results.NotFound();
            if (match.A is null || match.B is null) return Results.Problem("Spillerne er ikke fundet endnu.", statusCode: 400);
            if (g.Pending is { } p && now - p.At < Sync.PendingFor) return Results.Problem("Claude er allerede i gang. Vent, til svaret er kommet.", statusCode: 409);
            if (predictor.Configured)
            {
                if (match.Locked(now) && !match.Done) return Results.Problem("Kampen er begyndt.", statusCode: 400);
                return await c.Change((g, now) =>
                {
                    if (g.Pending is { } q && now - q.At < Sync.PendingFor) throw new RuleException("Claude er allerede i gang.");
                    (g.Pending, g.PredictError) = (new Pending(id, now), null);
                }, () => predictor.Start(id));
            }

            if (config["GitHub:Token"] is { Length: > 0 } token)
            {
                using var req = new HttpRequestMessage(HttpMethod.Post,
                    $"https://api.github.com/repos/{config["GitHub:Repo"]}/actions/workflows/{config["GitHub:Workflow"]}/dispatches")
                { Content = JsonContent.Create(new { @ref = "main", inputs = new { match = id } }) };
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                req.Headers.Accept.ParseAdd("application/vnd.github+json");
                try
                {
                    using var res = await http.CreateClient("sources").SendAsync(req, ct);
                    if (!res.IsSuccessStatusCode)
                    {
                        log.LogWarning("GitHub refused to start the prediction: {Status}", (int)res.StatusCode);
                        return Results.Problem($"GitHub ville ikke starte forudsigelsen ({(int)res.StatusCode}). Tjek DISPATCH_TOKEN.", statusCode: 502);
                    }
                }
                catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
                {
                    return Results.Problem("GitHub svarede ikke. Prøv igen.", statusCode: 502);
                }
            }
            return await c.Change((g, now) => g.Pending = new Pending(id, now));
        });
        admin.MapDelete("/pending", (Ctx c) => c.Change((g, _) => g.Pending = null));

        admin.MapPut("/images/{id}", async (string id, HttpRequest req, Images images, Ctx c, CancellationToken ct) =>
        {
            if (!Draw.ById.ContainsKey(id)) return Results.NotFound();
            if (req.ContentLength is null or > Images.MaxBytes) return Results.Problem("Billedet er for stort.", statusCode: 413);
            using var ms = new MemoryStream();
            await req.Body.CopyToAsync(ms, ct);
            var bytes = ms.ToArray();
            if (Images.TypeOf(bytes) is null) return Results.Problem("Det er ikke et billede (PNG, JPG eller WebP).", statusCode: 400);
            await images.SaveAsync(id, bytes, ct);
            return await c.Change((g, now) => g.Images[id] = now.ToUnixTimeSeconds());
        });

        admin.MapGet("/backup", async (JsonDoc<GameDoc> doc, CancellationToken ct) =>
            Results.File(System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(await doc.ReadAsync(ct), AppJson.Options), "application/json", "dart27.json"));

        // What the workflow gives Claude: public tournament facts only – no names, guesses or comments.
        app.MapGet("/api/public/context", async (JsonDoc<GameDoc> doc, TimeProvider clock, CancellationToken ct) =>
        {
            var g = await doc.ReadAsync(ct);
            var now = clock.GetUtcNow();
            return Results.Ok(new
            {
                now,
                matches = g.Matches.Where(m => m.A is not null && m.B is not null).OrderBy(m => m.StartUtc).ThenBy(m => m.No)
                    .Select(m => new { m.Id, m.Round, m.A, m.B, nameA = Draw.ById[m.A!].Name, nameB = Draw.ById[m.B!].Name, m.StartUtc, firstTo = Draw.FirstTo(m.Round), locked = m.Locked(now), m.Done, m.SetsA, m.SetsB, needsStats = m.Done && m.Stats is not { T180A: not null, T180B: not null, High: not null, NineDarter: not null } }),
                played = g.Played.Where(p => Draw.ById.ContainsKey(Wiki.Slug(p.A)) || Draw.ById.ContainsKey(Wiki.Slug(p.B))),
            });
        });
    }

    internal static string? PredictUrl(IConfiguration config) => config["GitHub:Token"] is { Length: > 0 } || config["Claude:ApiKey"] is { Length: > 0 } ? null
        : $"https://github.com/{config["GitHub:Repo"]}/actions/workflows/{config["GitHub:Workflow"]}";
}

/// <summary>One request's change: applied under the document's lock, and nothing is written when a rule says no.</summary>
public class Ctx(HttpContext http, JsonDoc<GameDoc> doc, TimeProvider clock, IConfiguration config)
{
    public static ValueTask<Ctx> BindAsync(HttpContext http)
    {
        var s = http.RequestServices;
        return ValueTask.FromResult(new Ctx(http, s.GetRequiredService<JsonDoc<GameDoc>>(), s.GetRequiredService<TimeProvider>(), s.GetRequiredService<IConfiguration>()));
    }

    public string Me => http.User.Identity!.Name!;
    public bool Admin => AuthEndpoints.IsAdmin(http.User);

    public async Task<IResult> Change(Action<GameDoc, DateTimeOffset> change, Action? then = null)
    {
        var now = clock.GetUtcNow();
        try
        {
            var g = await doc.UpdateAsync(g => { change(g, now); Rules.ShareWinPoints(g, now); g.Version++; return g; }, http.RequestAborted);
            then?.Invoke();
            return Results.Ok(Views.State(g, Me, now, GameEndpoints.PredictUrl(config)));
        }
        catch (RuleException ex) { return Results.Problem(ex.Message, statusCode: 400); }
    }
}

public record BracketInput(Dictionary<string, string>? Picks);
public record CommentInput(string? MatchId, string? Text);
public record ResultInput(int SetsA, int SetsB, Stats? Stats = null);
