using Microsoft.EntityFrameworkCore;

namespace YieldTrack.Data;

public static class DatabasePaths
{
    public static string Folder =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "YieldTrack");

    public static string DatabaseFile =>
        Environment.GetEnvironmentVariable("YIELDTRACK_DB") ??
        Path.Combine(Folder, "yieldtrack.db");

    public static string EnsureFolder()
    {
        var folder = Path.GetDirectoryName(DatabaseFile);
        if (!string.IsNullOrWhiteSpace(folder))
        {
            Directory.CreateDirectory(folder);
        }

        return DatabaseFile;
    }
}

public sealed class AppDbContextFactory : IDbContextFactory<AppDbContext>
{
    private readonly string _databaseFile;

    public AppDbContextFactory(string? databaseFile = null)
    {
        _databaseFile = databaseFile ?? DatabasePaths.DatabaseFile;
    }

    public AppDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite($"Data Source={_databaseFile}")
            .Options;

        return new AppDbContext(options);
    }

    public Task<AppDbContext> CreateDbContextAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult(CreateDbContext());
}
