using System.Net.Http.Json;
using System.Text.Json;
using Dart27.Api.Game;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Dart27.Tests;

public class PredictorTests
{
    class FakeClaude(Func<string, string> answer) : IClaude
    {
        public string? Prompt { get; private set; }
        public bool Configured => true;
        public Task<string> AskAsync(string prompt, CancellationToken ct) { Prompt = prompt; return Task.FromResult(answer(prompt)); }
        public Task<string> ReadAsync(string prompt, byte[] image, string mediaType, CancellationToken ct) => AskAsync(prompt, ct);
    }

    static string Prediction(int a, int b) => $$"""
        {"prediction":{"winA":0.3,"setsA":{{a}},"setsB":{{b}},"expected180":12.4,"most180":"B","high":121,"nineChance":0.02,"summary":"Test","reasons":["x"],
         "headToHead":null,"formA":null,"formB":null,"sources":[{"title":"t","url":"https://example.com"},{"title":"t","url":"javascript:alert(1)"}]},"stats":null}
        """;

    static async Task<(JsonElement State, JsonElement Match)> AskAsync(FakeClaude claude, string id, Func<HttpClient, Task>? before = null)
    {
        using var f = new Dart27Factory();
        using var host = f.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IClaude>(claude)));
        var c = host.CreateClient();
        (await c.PostAsJsonAsync("/api/auth/join", new { name = "Hemmelig" })).EnsureSuccessStatusCode();
        (await c.PostAsJsonAsync("/api/auth/admin", new { code = Dart27Factory.AdminCode })).EnsureSuccessStatusCode();
        if (before is not null) await before(c);
        (await c.PostAsync($"/api/matches/{id}/predict", null)).EnsureSuccessStatusCode();
        for (var i = 0; i < 100; i++)
        {
            var s = await Dart27Factory.State(c);
            if (s.GetProperty("pending").ValueKind == JsonValueKind.Null) return (s, s.GetProperty("matches").EnumerateArray().Single(m => m.GetProperty("id").GetString() == id));
            await Task.Delay(50);
        }
        throw new TimeoutException();
    }

    [Fact]
    public async Task The_app_asks_Claude_itself_and_he_plays_along()
    {
        var claude = new FakeClaude(_ => Prediction(2, 4));
        var (state, match) = await AskAsync(claude, "r16-5");
        Assert.Equal(0.3, match.GetProperty("prediction").GetProperty("winA").GetDouble());
        Assert.Equal(1, match.GetProperty("prediction").GetProperty("sources").GetArrayLength());
        Assert.Equal("Claude", match.GetProperty("guessed")[0].GetString());
        Assert.Equal(JsonValueKind.Null, state.GetProperty("predictError").ValueKind);
        Assert.Contains("Gary Anderson", claude.Prompt);
        Assert.DoesNotContain("Hemmelig", claude.Prompt);
    }

    [Theory]
    [InlineData(4, 4)]
    [InlineData(5, 1)]
    public async Task An_impossible_answer_is_refused_and_the_page_says_so(int a, int b)
    {
        var (state, match) = await AskAsync(new(_ => Prediction(a, b)), "r16-5");
        Assert.Equal(JsonValueKind.Null, match.GetProperty("prediction").ValueKind);
        Assert.Equal("r16-5", state.GetProperty("predictError").GetProperty("matchId").GetString());
    }

    static async Task<HttpResponseMessage> ReadAsync(string answer, byte[] image)
    {
        using var f = new Dart27Factory();
        using var host = f.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IClaude>(new FakeClaude(_ => answer))));
        var c = host.CreateClient();
        (await c.PostAsJsonAsync("/api/auth/join", new { name = "Dommer" })).EnsureSuccessStatusCode();
        Assert.Equal(System.Net.HttpStatusCode.Forbidden, (await c.PostAsync("/api/matches/r16-5/screenshot", new ByteArrayContent(image))).StatusCode);
        (await c.PostAsJsonAsync("/api/auth/admin", new { code = Dart27Factory.AdminCode })).EnsureSuccessStatusCode();
        var res = await c.PostAsync("/api/matches/r16-5/screenshot", new ByteArrayContent(image));
        var match = (await Dart27Factory.State(c)).GetProperty("matches").EnumerateArray().Single(m => m.GetProperty("id").GetString() == "r16-5");
        Assert.False(match.GetProperty("done").GetBoolean()); // reading saves nothing
        return res;
    }

    static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0, 0];

    [Fact]
    public async Task A_screenshot_is_read_and_impossible_numbers_are_left_out()
    {
        var res = await ReadAsync("""{"sameMatch":true,"players":"Gurney D. - Anderson G.","finished":true,"setsA":1,"setsB":4,"t180A":8,"t180B":5,"high":171}""", Jpeg);
        var x = (await res.Content.ReadFromJsonAsync<Screenshot>())!;
        Assert.Equal((true, 1, 4, 8, 5, null), (x.Finished, x.SetsA, x.SetsB, x.T180A, x.T180B, x.High));
        // Still being played: no result to fill in.
        res = await ReadAsync("""{"sameMatch":true,"players":null,"finished":false,"setsA":1,"setsB":2,"t180A":3,"t180B":2,"high":90}""", Jpeg);
        Assert.Null((await res.Content.ReadFromJsonAsync<Screenshot>())!.SetsA);
    }

    [Fact]
    public async Task A_screenshot_of_another_match_or_no_picture_is_refused()
    {
        var res = await ReadAsync("""{"sameMatch":false,"players":"Bunting S. - van Barneveld R.","finished":true,"setsA":4,"setsB":1,"t180A":8,"t180B":5,"high":131}""", Jpeg);
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("van Barneveld", await res.Content.ReadAsStringAsync());
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, (await ReadAsync("{}", [1, 2, 3])).StatusCode);
    }

    [Fact]
    public async Task A_finished_match_gets_its_statistics()
    {
        var claude = new FakeClaude(_ => """{"prediction":null,"stats":{"t180A":5,"t180B":null,"high":130,"nineDarter":false,"source":"Test"}}""");
        var (_, match) = await AskAsync(claude, "r16-5", c => c.PutAsJsonAsync("/api/matches/r16-5/result", new { setsA = 1, setsB = 4 }));
        Assert.Equal(130, match.GetProperty("stats").GetProperty("high").GetInt32());
        Assert.Contains("1-4", claude.Prompt);
    }
}
