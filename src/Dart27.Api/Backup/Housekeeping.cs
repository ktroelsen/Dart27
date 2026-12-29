namespace Dart27.Api.Backup;

// Once at start-up and then every hour: a copy of game.json in App_Data/backups, one per hour that
// something changed, the newest 48 kept – a safety net against a wrong click.
public class Housekeeping(string dataDir, TimeProvider clock, ILogger<Housekeeping> log) : BackgroundService
{
    public const int KeepBackups = 48;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try { RunOnce(); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                log.LogError(ex, "Backup failed");
            }
            await Task.Delay(TimeSpan.FromHours(1), clock, ct);
        }
    }

    public void RunOnce()
    {
        var source = Path.Combine(dataDir, "game.json");
        if (!File.Exists(source)) return;
        var dir = Path.Combine(dataDir, "backups");
        Directory.CreateDirectory(dir);

        var newest = Directory.GetFiles(dir, "game-*.json").Order().LastOrDefault();
        if (newest is not null && File.ReadAllBytes(newest).AsSpan().SequenceEqual(File.ReadAllBytes(source))) return;

        File.Copy(source, Path.Combine(dir, $"game-{clock.GetLocalNow():yyyy-MM-dd-HHmm}.json"), overwrite: true);
        foreach (var old in Directory.GetFiles(dir, "game-*.json").OrderDescending().Skip(KeepBackups))
            File.Delete(old);
    }
}
