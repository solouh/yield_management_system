using CommunityToolkit.Mvvm.ComponentModel;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Services;
using YieldTrack.Data;

namespace YieldTrack.Desktop.Services;

public partial class AppSettingsService : ObservableObject
{
    private readonly IDbContextFactory<AppDbContext> _factory;

    [ObservableProperty]
    private string operationName = "My Abattoir";

    [ObservableProperty]
    private WeightUnit unit = WeightUnit.Kilograms;

    [ObservableProperty]
    private string databasePath = DatabasePaths.DatabaseFile;

    [ObservableProperty]
    private bool autoDarkMode = true;

    [ObservableProperty]
    private bool darkTheme;

    public AppSettingsService(IDbContextFactory<AppDbContext> factory)
    {
        _factory = factory;
    }

    public string UnitSymbol => WeightUnits.Symbol(Unit);

    public string UnitLabel => WeightUnits.Name(Unit);

    public decimal Display(decimal kilograms) => WeightUnits.FromKg(kilograms, Unit);

    public decimal ToKilograms(decimal displayValue) => WeightUnits.ToKg(displayValue, Unit);

    public string Weight(decimal kilograms, int decimals = 1) => WeightUnits.Format(kilograms, Unit, decimals);

    public string WeightNumber(decimal kilograms, int decimals = 1) => WeightUnits.FormatNumber(kilograms, Unit, decimals);

    public async Task LoadAsync()
    {
        await using var db = await _factory.CreateDbContextAsync();
        var settings = await db.AppSettings.AsNoTracking().ToDictionaryAsync(setting => setting.Key, setting => setting.Value);

        if (settings.TryGetValue(DbSeeder.OperationNameKey, out var name) && !string.IsNullOrWhiteSpace(name))
        {
            OperationName = name;
        }

        if (settings.TryGetValue(DbSeeder.WeightUnitKey, out var unit) &&
            string.Equals(unit, "lb", StringComparison.OrdinalIgnoreCase))
        {
            Unit = WeightUnit.Pounds;
        }

        if (settings.TryGetValue(DbSeeder.ThemeAutoKey, out var autoTheme))
        {
            AutoDarkMode = autoTheme is "1" or "true";
        }

        if (settings.TryGetValue(DbSeeder.ThemeManualKey, out var manualTheme))
        {
            DarkTheme = string.Equals(manualTheme, "dark", StringComparison.OrdinalIgnoreCase);
        }

        DatabasePath = DatabasePaths.DatabaseFile;
    }

    public async Task SaveOperationNameAsync(string name)
    {
        OperationName = string.IsNullOrWhiteSpace(name) ? "My Abattoir" : name.Trim();
        await SetAsync(DbSeeder.OperationNameKey, OperationName);
    }

    public async Task SaveUnitAsync(WeightUnit unit)
    {
        Unit = unit;
        await SetAsync(DbSeeder.WeightUnitKey, unit == WeightUnit.Pounds ? "lb" : "kg");
    }

    public async Task SaveAutoDarkModeAsync(bool enabled)
    {
        AutoDarkMode = enabled;
        await SetAsync(DbSeeder.ThemeAutoKey, enabled ? "1" : "0");
    }

    public async Task SaveDarkThemeAsync(bool dark)
    {
        DarkTheme = dark;
        await SetAsync(DbSeeder.ThemeManualKey, dark ? "dark" : "light");
    }

    private async Task SetAsync(string key, string value)
    {
        await using var db = await _factory.CreateDbContextAsync();
        var setting = await db.AppSettings.FindAsync(key);
        if (setting is null)
        {
            db.AppSettings.Add(new Core.Entities.AppSetting { Key = key, Value = value });
        }
        else
        {
            setting.Value = value;
        }

        await db.SaveChangesAsync();
    }

    partial void OnUnitChanged(WeightUnit value)
    {
        OnPropertyChanged(nameof(UnitSymbol));
        OnPropertyChanged(nameof(UnitLabel));
    }
}
