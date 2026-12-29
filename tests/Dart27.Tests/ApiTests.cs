using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Dart27.Tests;

public class ApiTests
{
    static object Guess(string winner) => new { winner, loserSets = 2, over180 = true, high = 120, most180 = "B", nineDarter = false, joker = false };
    static JsonElement Match(JsonElement s, string id) => s.GetProperty("matches").EnumerateArray().Single(m => m.GetProperty("id").GetString() == id);

    [Fact]
    public async Task Everything_needs_a_name_and_admin_needs_the_code()
    {
        using var f = new Dart27Factory();
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.CreateClient().GetAsync("/api/state")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await f.CreateClient().GetAsync("/api/health")).StatusCode);
        var c = await f.JoinedAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await c.PutAsJsonAsync("/api/matches/r16-4/result", new { setsA = 4, setsB = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await c.PostAsync("/api/matches/r16-4/predict", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await c.GetAsync("/api/backup")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await f.CreateClient().PostAsJsonAsync("/api/auth/join", new { name = " claude " })).StatusCode);
    }

    [Fact]
    public async Task Others_guesses_are_hidden_until_the_session_starts()
    {
        using var f = new Dart27Factory();
        var a = await f.JoinedAsync("Anna");
        var b = await f.JoinedAsync("Bo");
        (await a.PutAsJsonAsync("/api/matches/r16-5/guess", Guess("gary-anderson"))).EnsureSuccessStatusCode();
        var seen = Match(await Dart27Factory.State(b), "r16-5");
        Assert.Equal(0, seen.GetProperty("guesses").GetArrayLength());
        Assert.Equal("Anna", seen.GetProperty("guessed")[0].GetString());

        var etag = (await b.GetAsync("/api/state")).Headers.ETag!;
        f.Clock.Now = new(2026, 12, 30, 12, 31, 0, TimeSpan.Zero);
        var req = new HttpRequestMessage(HttpMethod.Get, "/api/state");
        req.Headers.IfNoneMatch.Add(etag);
        Assert.Equal(HttpStatusCode.OK, (await b.SendAsync(req)).StatusCode); // the lock alone is news
        Assert.Equal(1, Match(await Dart27Factory.State(b), "r16-5").GetProperty("guesses").GetArrayLength());
        Assert.Equal(HttpStatusCode.BadRequest, (await b.PutAsJsonAsync("/api/matches/r16-5/guess", Guess("gary-anderson"))).StatusCode);
    }

    [Fact]
    public async Task Result_statistics_and_table()
    {
        using var f = new Dart27Factory();
        var a = await f.JoinedAsync("Anna");
        (await a.PutAsJsonAsync("/api/matches/r16-5/guess", Guess("gary-anderson"))).EnsureSuccessStatusCode();
        var admin = await f.AdminAsync();
        (await admin.PutAsJsonAsync("/api/matches/r16-5/result", new { setsA = 2, setsB = 4 })).EnsureSuccessStatusCode();
        var res = await admin.PutAsJsonAsync("/api/matches/r16-5/stats", new { t180A = 5, t180B = 10, high = 121, nineDarter = false });
        res.EnsureSuccessStatusCode();
        var top = (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("table")[0];
        Assert.Equal(("Anna", 12), (top.GetProperty("name").GetString(), top.GetProperty("points").GetInt32()));
    }

    [Fact]
    public async Task Button_without_a_token_points_to_GitHub_and_cannot_be_pressed_twice()
    {
        using var f = new Dart27Factory();
        var admin = await f.AdminAsync();
        Assert.Contains("predict.yml", (await Dart27Factory.State(admin)).GetProperty("predictUrl").GetString());
        (await admin.PostAsync("/api/matches/r16-4/predict", null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsync("/api/matches/r16-4/predict", null)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await (await f.AdminAsync()).PostAsync("/api/matches/r16-8/predict", null)).StatusCode);
    }

    [Fact]
    public async Task Pictures_are_checked_by_content()
    {
        using var f = new Dart27Factory();
        var admin = await f.AdminAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsync("/api/images/luke-littler", new StringContent("<svg onload=x>"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsync("/api/images/..%2Fgame", new ByteArrayContent([0xFF, 0xD8, 0xFF, 1]))).StatusCode);
        (await admin.PutAsync("/api/images/luke-littler", new ByteArrayContent([0xFF, 0xD8, 0xFF, 1]))).EnsureSuccessStatusCode();
        Assert.Equal("image/jpeg", (await admin.GetAsync("/api/images/luke-littler")).Content.Headers.ContentType!.MediaType);
    }

    [Fact]
    public async Task The_public_context_names_nobody_in_the_game()
    {
        using var f = new Dart27Factory();
        var a = await f.JoinedAsync("Hemmelig");
        (await a.PutAsJsonAsync("/api/matches/r16-5/guess", Guess("gary-anderson"))).EnsureSuccessStatusCode();
        var text = await f.CreateClient().GetStringAsync("/api/public/context");
        Assert.DoesNotContain("Hemmelig", text);
        Assert.Contains("Gary Anderson", text);
    }
}
