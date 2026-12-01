using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;

namespace YieldTrack.Data;

public static class DbSeeder
{
    public const string OperationNameKey = "operation.name";
    public const string WeightUnitKey = "weight.unit";
    public const string DemoLoadedKey = "demo.loaded";
    public const string ThemeAutoKey = "theme.auto";
    public const string ThemeManualKey = "theme.manual";

    private static readonly (string Cut, decimal YieldPct)[] HogCuts =
    [
        ("Ham", 23m),
        ("Loin", 18m),
        ("Belly", 14m),
        ("Shoulder", 19m),
        ("Ribs", 8m),
        ("Jowl", 3m),
        ("Trotters", 4m),
        ("Offal", 6m),
        ("Trim", 3m)
    ];

    private static readonly (string Cut, decimal YieldPct)[] GoatCuts =
    [
        ("Leg", 27m),
        ("Shoulder", 20m),
        ("Loin", 15m),
        ("Ribs", 9m),
        ("Neck", 7m),
        ("Breast", 8m),
        ("Offal", 8m),
        ("Trim", 4m)
    ];

    public static async Task InitializeAsync(IDbContextFactory<AppDbContext> factory, CancellationToken cancellationToken = default)
    {
        await using var db = await factory.CreateDbContextAsync(cancellationToken);
        await db.Database.EnsureCreatedAsync(cancellationToken);
        await DatabaseUpgrade.ApplyAsync(db, cancellationToken);
        await SeedReferenceDataAsync(db, cancellationToken);
    }

    public static async Task SeedReferenceDataAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        if (!await db.AnimalKinds.AnyAsync(cancellationToken))
        {
            var hog = new AnimalKind { Name = "Hog", SortOrder = 0 };
            var goat = new AnimalKind { Name = "Goat", SortOrder = 1 };
            db.AnimalKinds.AddRange(hog, goat);
            await db.SaveChangesAsync(cancellationToken);

            var order = 0;
            foreach (var (cut, yieldPct) in HogCuts)
            {
                db.CutTemplates.Add(new CutTemplate
                {
                    AnimalKindId = hog.Id,
                    Name = cut,
                    ExpectedYieldPct = yieldPct,
                    SortOrder = order++
                });
            }

            order = 0;
            foreach (var (cut, yieldPct) in GoatCuts)
            {
                db.CutTemplates.Add(new CutTemplate
                {
                    AnimalKindId = goat.Id,
                    Name = cut,
                    ExpectedYieldPct = yieldPct,
                    SortOrder = order++
                });
            }

            await db.SaveChangesAsync(cancellationToken);
        }

        if (!await db.ShelfLifeRules.AnyAsync(cancellationToken))
        {
            db.ShelfLifeRules.AddRange(
                new ShelfLifeRule { StorageType = StorageType.Fresh, Days = 7 },
                new ShelfLifeRule { StorageType = StorageType.Frozen, Days = 180 },
                new ShelfLifeRule { StorageType = StorageType.Cured, Days = 30 },
                new ShelfLifeRule { CutName = "Offal", StorageType = StorageType.Fresh, Days = 3 },
                new ShelfLifeRule { CutName = "Trim", StorageType = StorageType.Fresh, Days = 4 });

            await db.SaveChangesAsync(cancellationToken);
        }

        var settings = await db.AppSettings.ToDictionaryAsync(setting => setting.Key, setting => setting, cancellationToken);
        if (!settings.ContainsKey(OperationNameKey))
        {
            db.AppSettings.Add(new AppSetting { Key = OperationNameKey, Value = "My Abattoir" });
        }

        if (!settings.ContainsKey(WeightUnitKey))
        {
            db.AppSettings.Add(new AppSetting { Key = WeightUnitKey, Value = "kg" });
        }

        if (!settings.ContainsKey(ThemeAutoKey))
        {
            db.AppSettings.Add(new AppSetting { Key = ThemeAutoKey, Value = "1" });
        }

        if (!settings.ContainsKey(ThemeManualKey))
        {
            db.AppSettings.Add(new AppSetting { Key = ThemeManualKey, Value = "light" });
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
