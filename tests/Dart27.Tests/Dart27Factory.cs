using System.Net.Http.Json;
using System.Text.Json;
using Dart27.Api.Storage;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Dart27.Tests;

public class TestClock(DateTimeOffset now) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = now;
    public override DateTimeOffset GetUtcNow() => Now;
}

// Boots the real API against a throwaway App_Data dir, a clock the test can move, and no background sync.
public class Dart27Factory : WebApplicationFactory<Program>
{
    public const string AdminCode = "test-code";
    public TestClock Clock { get; } = new(new(2026, 12, 29, 22, 0, 0, TimeSpan.Zero));
    readonly string _dataDir = Path.Combine(Path.GetTempPath(), "dart27-tests", Guid.NewGuid().ToString("n"));

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("Storage:DataDir", _dataDir);
        builder.UseSetting("Storage:WellKnownDir", Path.Combine(_dataDir, "well-known"));
        builder.UseSetting("Sync:Background", "false");
        builder.UseSetting("Admin:Code", AdminCode);
        builder.UseSetting("Auth:LoginAttemptsPerMinute", "1000");
        builder.UseSetting("Auth:FailedLoginsPerIp", "1000");
        builder.UseSetting("Auth:FailedLoginsTotal", "1000");
        builder.ConfigureTestServices(s => s.AddSingleton<TimeProvider>(Clock));
    }

    public async Task<HttpClient> JoinedAsync(string name = "KT")
    {
        var client = CreateClient();
        (await client.PostAsJsonAsync("/api/auth/join", new { name })).EnsureSuccessStatusCode();
        return client;
    }

    public async Task<HttpClient> AdminAsync()
    {
        var client = await JoinedAsync("Dommer");
        (await client.PostAsJsonAsync("/api/auth/admin", new { code = AdminCode })).EnsureSuccessStatusCode();
        return client;
    }

    public static async Task<JsonElement> State(HttpClient c) => await c.GetFromJsonAsync<JsonElement>("/api/state");

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        try { Directory.Delete(_dataDir, recursive: true); } catch (IOException) { /* best effort */ }
    }
}
