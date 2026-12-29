namespace Dart27.Api.Game;

// Players' pictures, uploaded by the admin (made elsewhere) and kept in App_Data/images.
public class Images(string dir)
{
    public const int MaxBytes = 3_000_000;

    /// <summary>The type by the file's first bytes, never by what the client says; null if it is no picture.</summary>
    public static string? TypeOf(ReadOnlySpan<byte> b) =>
        b is [0x89, 0x50, 0x4E, 0x47, ..] ? "image/png"
        : b is [0xFF, 0xD8, 0xFF, ..] ? "image/jpeg"
        : b.Length > 12 && b.StartsWith("RIFF"u8) && b[8..12].SequenceEqual("WEBP"u8) ? "image/webp"
        : null;

    // id is always one of Draw.Players' ids, checked by the endpoints.
    string PathOf(string id) => Path.Combine(dir, id + ".img");
    public async Task SaveAsync(string id, byte[] bytes, CancellationToken ct)
    {
        Directory.CreateDirectory(dir);
        await File.WriteAllBytesAsync(PathOf(id) + ".tmp", bytes, ct);
        File.Move(PathOf(id) + ".tmp", PathOf(id), overwrite: true);
    }
    public byte[]? Read(string id) => File.Exists(PathOf(id)) ? File.ReadAllBytes(PathOf(id)) : null;
}
