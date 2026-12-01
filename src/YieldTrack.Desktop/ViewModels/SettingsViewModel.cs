using System.Collections.ObjectModel;
using System.Globalization;
using System.IO;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Win32;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Data;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class SettingsViewModel : ObservableObject, ILoadable
{
    private bool _suppressKindReload;
    private bool _suppressAppearanceChange;

    [ObservableProperty] private string operationName = string.Empty;
    [ObservableProperty] private UnitOption? selectedUnit;
    [ObservableProperty] private string settingsMessage = string.Empty;
    [ObservableProperty] private bool autoDarkMode = true;
    [ObservableProperty] private string appearanceMessage = string.Empty;
    [ObservableProperty] private KindOption? selectedCutKind;
    [ObservableProperty] private CutRow? selectedCut;
    [ObservableProperty] private string newKindName = string.Empty;
    [ObservableProperty] private string newCutName = string.Empty;
    [ObservableProperty] private string newCutYieldPct = string.Empty;
    [ObservableProperty] private string cutMessage = string.Empty;
    [ObservableProperty] private string kindMessage = string.Empty;
    [ObservableProperty] private ShelfRuleRow? selectedRule;
    [ObservableProperty] private RuleKindOption? newRuleKind;
    [ObservableProperty] private string newRuleCut = string.Empty;
    [ObservableProperty] private StorageOption? newRuleStorage;
    [ObservableProperty] private string newRuleDays = "7";
    [ObservableProperty] private string ruleMessage = string.Empty;
    [ObservableProperty] private SettingsSectionOption? selectedSettingsSection;
    [ObservableProperty] private bool showAppearance = true;
    [ObservableProperty] private bool showOperation;
    [ObservableProperty] private bool showAnimalKinds;
    [ObservableProperty] private bool showShelfLife;
    [ObservableProperty] private bool showData;

    public SettingsViewModel()
    {
        SettingsSections =
        [
            new("appearance", "Appearance"),
            new("operation", "Operation"),
            new("kinds", "Animal kinds"),
            new("shelf", "Shelf life"),
            new("data", "Data & backups")
        ];

        SelectedSettingsSection = SettingsSections[0];
    }

    public ObservableCollection<SettingsSectionOption> SettingsSections { get; }

    public ObservableCollection<KindOption> KindOptions { get; } = [];
    public ObservableCollection<CutRow> Cuts { get; } = [];
    public ObservableCollection<ShelfRuleRow> Rules { get; } = [];
    public ObservableCollection<RuleKindOption> RuleKinds { get; } = [];
    public ObservableCollection<UnitOption> Units { get; } =
    [
        new(WeightUnit.Kilograms, "Kilograms (kg)"),
        new(WeightUnit.Pounds, "Pounds (lb)")
    ];
    public ObservableCollection<StorageOption> StorageOptions { get; } =
    [
        new(StorageType.Fresh, "Fresh"),
        new(StorageType.Frozen, "Frozen"),
        new(StorageType.Cured, "Cured")
    ];

    public string DatabasePath => AppServices.Settings.DatabasePath;
    public string VersionText => "YieldTrack 1.0 · local SQLite";
    public bool HasCuts => Cuts.Count > 0;
    public bool HasRules => Rules.Count > 0;

    public async Task LoadAsync()
    {
        OperationName = AppServices.Settings.OperationName;
        SelectedUnit = Units.First(unit => unit.Value == AppServices.Settings.Unit);
        NewRuleStorage = StorageOptions[0];

        _suppressAppearanceChange = true;
        AutoDarkMode = AppServices.Settings.AutoDarkMode;
        _suppressAppearanceChange = false;
        AppearanceMessage = AutoDarkMode
            ? "Dark from 19:30 to 07:00. The header button switches now and lasts until the next switch."
            : "The automatic schedule is off. The header button controls the theme.";

        await using var db = await AppServices.DbFactory.CreateDbContextAsync();
        await ReloadReferenceDataAsync(db);
        await ReloadRulesAsync(db);

        NewRuleKind = RuleKinds.FirstOrDefault();
    }

    partial void OnAutoDarkModeChanged(bool value)
    {
        if (_suppressAppearanceChange)
        {
            return;
        }

        AppServices.Theme.SetAuto(value);
        AppearanceMessage = value
            ? "Automatic dark mode on. Dark from 19:30 to 07:00; the header button still overrides until the next switch."
            : "Automatic dark mode off. The header button now controls the theme.";
    }

    private async Task ReloadReferenceDataAsync(AppDbContext db)
    {
        var previousKindId = SelectedCutKind?.Id;

        var kinds = await db.AnimalKinds.AsNoTracking()
            .OrderBy(kind => kind.SortOrder)
            .ThenBy(kind => kind.Name)
            .ToListAsync();

        _suppressKindReload = true;
        KindOptions.Clear();
        RuleKinds.Clear();
        RuleKinds.Add(new RuleKindOption(null, "All kinds"));
        foreach (var kind in kinds)
        {
            KindOptions.Add(new KindOption(kind.Id, kind.Name));
            RuleKinds.Add(new RuleKindOption(kind.Id, kind.Name));
        }

        SelectedCutKind = KindOptions.FirstOrDefault(kind => kind.Id == previousKindId) ?? KindOptions.FirstOrDefault();
        NewRuleKind = RuleKinds.FirstOrDefault(option => option.Id == NewRuleKind?.Id) ?? RuleKinds[0];
        _suppressKindReload = false;

        await LoadCutsAsync(db);
    }

    private async Task LoadCutsAsync(AppDbContext db)
    {
        Cuts.Clear();
        if (SelectedCutKind is null)
        {
            OnPropertyChanged(nameof(HasCuts));
            return;
        }

        var cuts = await db.CutTemplates.AsNoTracking()
            .Where(cut => cut.AnimalKindId == SelectedCutKind.Id)
            .OrderBy(cut => cut.SortOrder)
            .ThenBy(cut => cut.Name)
            .ToListAsync();

        foreach (var cut in cuts)
        {
            Cuts.Add(new CutRow
            {
                Id = cut.Id,
                Name = cut.Name,
                ExpectedYieldText = cut.ExpectedYieldPct.ToString("0.##", CultureInfo.CurrentCulture)
            });
        }

        SelectedCut = null;
        OnPropertyChanged(nameof(HasCuts));
    }

    private async Task ReloadRulesAsync(AppDbContext db)
    {
        Rules.Clear();
        var rules = await db.ShelfLifeRules.AsNoTracking()
            .Include(rule => rule.AnimalKind)
            .OrderBy(rule => rule.StorageType)
            .ThenBy(rule => rule.AnimalKind == null ? 0 : 1)
            .ThenBy(rule => rule.CutName)
            .ToListAsync();

        foreach (var rule in rules)
        {
            Rules.Add(ShelfRuleRow.From(rule));
        }

        SelectedRule = null;
        OnPropertyChanged(nameof(HasRules));
    }

    partial void OnSelectedCutKindChanged(KindOption? value)
    {
        if (_suppressKindReload)
        {
            return;
        }

        _ = LoadCutsForSelectionAsync();
    }

    private async Task LoadCutsForSelectionAsync()
    {
        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            await LoadCutsAsync(db);
        }
        catch (Exception ex)
        {
            CutMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task SaveSettingsAsync()
    {
        if (SelectedUnit is null)
        {
            return;
        }

        var unitChanged = SelectedUnit.Value != AppServices.Settings.Unit;

        try
        {
            await AppServices.Settings.SaveOperationNameAsync(OperationName);
            await AppServices.Settings.SaveUnitAsync(SelectedUnit.Value);
            SettingsMessage = unitChanged
                ? "Saved. Restart YieldTrack to apply the new weight unit everywhere."
                : "Settings saved.";
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not save settings");
        }
    }

    [RelayCommand]
    private async Task AddKindAsync()
    {
        KindMessage = string.Empty;
        var name = NewKindName.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            KindMessage = "Enter a kind name.";
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            if (await db.AnimalKinds.AnyAsync(kind => kind.Name == name))
            {
                KindMessage = "That animal kind already exists.";
                return;
            }

            var sortOrder = await db.AnimalKinds.AnyAsync()
                ? await db.AnimalKinds.MaxAsync(kind => kind.SortOrder) + 1
                : 0;

            var newKind = new AnimalKind { Name = name, SortOrder = sortOrder };
            db.AnimalKinds.Add(newKind);
            await db.SaveChangesAsync();

            NewKindName = string.Empty;
            await ReloadReferenceDataAsync(db);
            SelectedCutKind = KindOptions.FirstOrDefault(kind => kind.Id == newKind.Id) ?? SelectedCutKind;
        }
        catch (Exception ex)
        {
            KindMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task DeleteKindAsync()
    {
        if (SelectedCutKind is null)
        {
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            if (await db.Batches.AnyAsync(batch => batch.AnimalKindId == SelectedCutKind.Id))
            {
                Dialogs.Info("This kind has batches recorded and cannot be deleted.", "Kind in use");
                return;
            }

            if (!Dialogs.Confirm($"Delete {SelectedCutKind.Name} and its cut templates?", "Delete animal kind"))
            {
                return;
            }

            await db.AnimalKinds.Where(kind => kind.Id == SelectedCutKind.Id).ExecuteDeleteAsync();
            await ReloadReferenceDataAsync(db);
            await ReloadRulesAsync(db);
        }
        catch (Exception ex)
        {
            KindMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task SaveCutsAsync()
    {
        CutMessage = string.Empty;
        if (SelectedCutKind is null)
        {
            CutMessage = "Choose an animal kind first.";
            return;
        }

        var normalized = new List<(CutRow Row, string Name, decimal Yield)>();
        foreach (var row in Cuts)
        {
            var name = row.Name.Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                CutMessage = "Every cut needs a name.";
                return;
            }

            if (!TryParseDecimal(row.ExpectedYieldText, out var yield) || yield is < 0 or > 100)
            {
                CutMessage = $"Expected yield for {name} must be between 0 and 100.";
                return;
            }

            normalized.Add((row, name, yield));
        }

        if (normalized.GroupBy(item => item.Name, StringComparer.OrdinalIgnoreCase).Any(group => group.Count() > 1))
        {
            CutMessage = "Cut names must be unique within an animal kind.";
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            var entities = await db.CutTemplates
                .Where(cut => cut.AnimalKindId == SelectedCutKind.Id)
                .ToListAsync();

            foreach (var (row, name, yield) in normalized)
            {
                var entity = entities.FirstOrDefault(cut => cut.Id == row.Id);
                if (entity is null)
                {
                    continue;
                }

                entity.Name = name;
                entity.ExpectedYieldPct = yield;
            }

            await db.SaveChangesAsync();
            CutMessage = "Cut templates saved.";
            await LoadCutsAsync(db);
        }
        catch (Exception ex)
        {
            CutMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task AddCutAsync()
    {
        CutMessage = string.Empty;
        if (SelectedCutKind is null)
        {
            CutMessage = "Choose an animal kind first.";
            return;
        }

        var name = NewCutName.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            CutMessage = "Enter a cut name.";
            return;
        }

        if (!TryParseDecimal(NewCutYieldPct, out var yield) || yield is < 0 or > 100)
        {
            CutMessage = "Expected yield must be between 0 and 100.";
            return;
        }

        if (Cuts.Any(cut => string.Equals(cut.Name.Trim(), name, StringComparison.OrdinalIgnoreCase)))
        {
            CutMessage = "That cut already exists for this animal kind.";
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            var sortOrder = await db.CutTemplates.AnyAsync(cut => cut.AnimalKindId == SelectedCutKind.Id)
                ? await db.CutTemplates
                    .Where(cut => cut.AnimalKindId == SelectedCutKind.Id)
                    .MaxAsync(cut => cut.SortOrder) + 1
                : 0;

            db.CutTemplates.Add(new CutTemplate
            {
                AnimalKindId = SelectedCutKind.Id,
                Name = name,
                ExpectedYieldPct = yield,
                SortOrder = sortOrder
            });

            await db.SaveChangesAsync();
            NewCutName = string.Empty;
            NewCutYieldPct = string.Empty;
            await LoadCutsAsync(db);
        }
        catch (Exception ex)
        {
            CutMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task DeleteCutAsync()
    {
        if (SelectedCut is null || SelectedCutKind is null)
        {
            return;
        }

        if (!Dialogs.Confirm($"Delete the {SelectedCut.Name} cut template?", "Delete cut"))
        {
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            await db.CutTemplates.Where(cut => cut.Id == SelectedCut.Id).ExecuteDeleteAsync();
            await LoadCutsAsync(db);
        }
        catch (Exception ex)
        {
            CutMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task AddRuleAsync()
    {
        RuleMessage = string.Empty;
        if (!int.TryParse(NewRuleDays, out var days) || days is < 0 or > 3650)
        {
            RuleMessage = "Shelf life must be between 0 and 3,650 days.";
            return;
        }

        if (NewRuleStorage is null)
        {
            RuleMessage = "Choose a storage type.";
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            db.ShelfLifeRules.Add(new ShelfLifeRule
            {
                AnimalKindId = NewRuleKind?.Id,
                CutName = string.IsNullOrWhiteSpace(NewRuleCut) ? null : NewRuleCut.Trim(),
                StorageType = NewRuleStorage.Value,
                Days = days
            });

            await db.SaveChangesAsync();
            NewRuleCut = string.Empty;
            NewRuleDays = "7";
            await ReloadRulesAsync(db);
            RuleMessage = "Rule added.";
        }
        catch (Exception ex)
        {
            RuleMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task DeleteRuleAsync()
    {
        if (SelectedRule is null)
        {
            return;
        }

        if (!Dialogs.Confirm("Delete this shelf-life rule? The default rule will be used instead.", "Delete rule"))
        {
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            await db.ShelfLifeRules.Where(rule => rule.Id == SelectedRule.Id).ExecuteDeleteAsync();
            await ReloadRulesAsync(db);
        }
        catch (Exception ex)
        {
            RuleMessage = ex.Message;
        }
    }

    [RelayCommand]
    private void BackupDatabase()
    {
        var dialog = new SaveFileDialog
        {
            Title = "Back up YieldTrack database",
            Filter = "SQLite database (*.db)|*.db",
            FileName = $"yieldtrack-backup-{DateTime.Today:yyyy-MM-dd}.db",
            AddExtension = true,
            DefaultExt = ".db"
        };

        if (dialog.ShowDialog() != true)
        {
            return;
        }

        try
        {
            using (var db = AppServices.DbFactory.CreateDbContext())
            {
                db.Database.ExecuteSqlRaw("PRAGMA wal_checkpoint(TRUNCATE);");
            }

            File.Copy(DatabasePath, dialog.FileName, true);
            Dialogs.Info($"Backup saved to:\n{dialog.FileName}", "Backup complete");
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Backup failed");
        }
    }

    [RelayCommand]
    private void RestoreDatabase()
    {
        var dialog = new OpenFileDialog
        {
            Title = "Restore YieldTrack database",
            Filter = "SQLite database (*.db)|*.db",
            CheckFileExists = true
        };

        if (dialog.ShowDialog() != true)
        {
            return;
        }

        if (!Dialogs.Confirm("Replace the current database with the selected backup? This cannot be undone.", "Restore database"))
        {
            return;
        }

        try
        {
            SqliteConnection.ClearAllPools();
            File.Copy(dialog.FileName, DatabasePath, true);

            foreach (var suffix in new[] { "-wal", "-shm" })
            {
                var sidecar = DatabasePath + suffix;
                if (File.Exists(sidecar))
                {
                    File.Delete(sidecar);
                }
            }

            Dialogs.Info("Database restored. Restart YieldTrack to load the restored data.", "Restore complete");
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Restore failed");
        }
    }

    [RelayCommand]
    private async Task LoadSampleDataAsync()
    {
        if (!Dialogs.Confirm("Add sample owners, batches and yield lines for exploring the app?", "Load sample data"))
        {
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            var loaded = await SampleDataSeeder.LoadAsync(db);
            if (!loaded)
            {
                Dialogs.Info("Sample data has already been loaded.", "Sample data");
                return;
            }

            Dialogs.Info("Sample data loaded. The dashboard will now show the demo operation.", "Sample data ready");
            AppServices.Navigation.Go(AppPage.Dashboard);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not load sample data");
        }
    }

    [RelayCommand]
    private async Task ClearDataAsync()
    {
        if (!Dialogs.Confirm("Delete all owners, batches, animals and yield lines? Reference data and settings are kept.", "Clear operational data"))
        {
            return;
        }

        if (!Dialogs.Confirm("This is permanent. Delete all operational records now?", "Confirm clear"))
        {
            return;
        }

        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            await db.YieldLines.ExecuteDeleteAsync();
            await db.Animals.ExecuteDeleteAsync();
            await db.Batches.ExecuteDeleteAsync();
            await db.Owners.ExecuteDeleteAsync();
            await db.AppSettings.Where(setting => setting.Key == DbSeeder.DemoLoadedKey).ExecuteDeleteAsync();

            Dialogs.Info("All operational data has been cleared.", "Data cleared");
            AppServices.Navigation.Go(AppPage.Dashboard);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not clear data");
        }
    }

    [RelayCommand]
    private void SelectSettingsSection(string? key)
    {
        SelectedSettingsSection = SettingsSections.FirstOrDefault(section => section.Key == key);
    }

    partial void OnSelectedSettingsSectionChanged(SettingsSectionOption? value)
    {
        foreach (var section in SettingsSections)
        {
            section.IsSelected = section == value;
        }

        ShowAppearance = value?.Key == "appearance";
        ShowOperation = value?.Key == "operation";
        ShowAnimalKinds = value?.Key == "kinds";
        ShowShelfLife = value?.Key == "shelf";
        ShowData = value?.Key == "data";
    }

    private static bool TryParseDecimal(string? text, out decimal value) =>
        decimal.TryParse(text, NumberStyles.Number, CultureInfo.CurrentCulture, out value) ||
        decimal.TryParse(text, NumberStyles.Number, CultureInfo.InvariantCulture, out value);
}

public sealed partial class SettingsSectionOption : ObservableObject
{
    public SettingsSectionOption(string key, string title)
    {
        Key = key;
        Title = title;
    }

    public string Key { get; }
    public string Title { get; }

    [ObservableProperty]
    private bool isSelected;
}

public sealed record UnitOption(WeightUnit Value, string Label);

public sealed record RuleKindOption(int? Id, string Name);

public sealed class CutRow
{
    public int Id { get; init; }
    public string Name { get; set; } = string.Empty;
    public string ExpectedYieldText { get; set; } = string.Empty;
}

public sealed class ShelfRuleRow
{
    public int Id { get; init; }
    public string KindName { get; init; } = string.Empty;
    public string CutName { get; init; } = string.Empty;
    public string StorageText { get; init; } = string.Empty;
    public int Days { get; init; }
    public bool IsActive { get; init; }

    public static ShelfRuleRow From(ShelfLifeRule rule) => new()
    {
        Id = rule.Id,
        KindName = rule.AnimalKind?.Name ?? "All kinds",
        CutName = string.IsNullOrWhiteSpace(rule.CutName) ? "All cuts" : rule.CutName!,
        StorageText = Display.Storage(rule.StorageType),
        Days = rule.Days,
        IsActive = rule.IsActive
    };
}
