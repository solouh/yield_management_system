using System.Collections.ObjectModel;
using System.Globalization;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class ExpiryViewModel : ObservableObject, ILoadable
{
    private readonly List<ExpiryRow> _allRows = [];

    [ObservableProperty] private string searchText = string.Empty;
    [ObservableProperty] private ExpiryFilterOption? selectedFilter;
    [ObservableProperty] private StorageFilterOption? selectedStorage;
    [ObservableProperty] private ExpiryRow? selectedRow;
    [ObservableProperty] private string summaryText = string.Empty;
    [ObservableProperty] private string expiredCountText = "0";
    [ObservableProperty] private string expiredWeightText = "0";
    [ObservableProperty] private string dueCountText = "0";
    [ObservableProperty] private string dueWeightText = "0";
    [ObservableProperty] private string activeWeightText = "0";
    [ObservableProperty] private string activeLotsText = "0 lots";
    [ObservableProperty] private string disposedCountText = "0";

    public ObservableCollection<ExpiryRow> Rows { get; } = [];
    public List<ExpiryFilterOption> Filters { get; } =
    [
        new("Needs attention", ExpiryFilterMode.NeedsAttention),
        new("All active", ExpiryFilterMode.AllActive),
        new("Due within 7 days", ExpiryFilterMode.Due7),
        new("Due within 30 days", ExpiryFilterMode.Due30),
        new("Expired", ExpiryFilterMode.Expired),
        new("Disposed", ExpiryFilterMode.Disposed)
    ];
    public List<StorageFilterOption> StorageFilters { get; } =
    [
        new(null, "All storage"),
        new(StorageType.Fresh, "Fresh"),
        new(StorageType.Frozen, "Frozen"),
        new(StorageType.Cured, "Cured")
    ];

    public bool HasRows => Rows.Count > 0;
    public bool CanMarkDisposed => SelectedRow is { IsDisposed: false };
    public bool CanRestore => SelectedRow is { IsDisposed: true };

    public async Task LoadAsync()
    {
        SelectedFilter ??= Filters.First(filter => filter.Mode == ExpiryFilterMode.NeedsAttention);
        SelectedStorage ??= StorageFilters[0];

        await using var db = await AppServices.DbFactory.CreateDbContextAsync();
        var lines = await db.YieldLines
            .AsNoTracking()
            .Include(line => line.Batch).ThenInclude(batch => batch.Owner)
            .Include(line => line.Batch).ThenInclude(batch => batch.AnimalKind)
            .OrderBy(line => line.ExpiryDate)
            .ThenBy(line => line.Id)
            .ToListAsync();

        _allRows.Clear();
        foreach (var line in lines)
        {
            _allRows.Add(ExpiryRow.From(line));
        }

        var active = _allRows.Where(row => !row.IsDisposed).ToList();
        var expired = active.Where(row => row.DaysLeft < 0).ToList();
        var due = active.Where(row => row.DaysLeft is >= 0 and <= 7).ToList();
        var inStock = active.Where(row => row.DaysLeft >= 0).ToList();
        var disposed = _allRows.Where(row => row.IsDisposed).ToList();

        ExpiredCountText = expired.Count.ToString("N0");
        ExpiredWeightText = AppServices.Settings.Weight(expired.Sum(row => row.WeightKg), 1);
        DueCountText = due.Count.ToString("N0");
        DueWeightText = AppServices.Settings.Weight(due.Sum(row => row.WeightKg), 1);
        ActiveWeightText = AppServices.Settings.Weight(inStock.Sum(row => row.WeightKg), 1);
        ActiveLotsText = $"{inStock.Count:N0} lots not expired";
        DisposedCountText = disposed.Count.ToString("N0");
        SummaryText = $"{inStock.Count:N0} lots in stock · {AppServices.Settings.Weight(inStock.Sum(row => row.WeightKg), 1)} sellable";

        ApplyFilter();
    }

    partial void OnSelectedFilterChanged(ExpiryFilterOption? value) => ApplyFilter();

    partial void OnSelectedStorageChanged(StorageFilterOption? value) => ApplyFilter();

    partial void OnSearchTextChanged(string value) => ApplyFilter();

    partial void OnSelectedRowChanged(ExpiryRow? value)
    {
        OnPropertyChanged(nameof(CanMarkDisposed));
        OnPropertyChanged(nameof(CanRestore));
    }

    private void ApplyFilter()
    {
        if (SelectedFilter is null)
        {
            return;
        }

        var search = SearchText.Trim();
        Rows.Clear();

        foreach (var row in _allRows)
        {
            if (SelectedStorage?.Value is { } storage && row.StorageType != storage)
            {
                continue;
            }

            var matchesMode = SelectedFilter.Mode switch
            {
                ExpiryFilterMode.NeedsAttention => !row.IsDisposed && row.DaysLeft <= 7,
                ExpiryFilterMode.AllActive => !row.IsDisposed,
                ExpiryFilterMode.Due7 => !row.IsDisposed && row.DaysLeft is >= 0 and <= 7,
                ExpiryFilterMode.Due30 => !row.IsDisposed && row.DaysLeft is >= 0 and <= 30,
                ExpiryFilterMode.Expired => !row.IsDisposed && row.DaysLeft < 0,
                ExpiryFilterMode.Disposed => row.IsDisposed,
                _ => true
            };

            if (!matchesMode)
            {
                continue;
            }

            if (search.Length > 0 &&
                !row.CutName.Contains(search, StringComparison.OrdinalIgnoreCase) &&
                !row.OwnerName.Contains(search, StringComparison.OrdinalIgnoreCase) &&
                !row.BatchNumber.Contains(search, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            Rows.Add(row);
        }

        OnPropertyChanged(nameof(HasRows));
    }

    [RelayCommand]
    private async Task MarkDisposedAsync()
    {
        if (SelectedRow is null || SelectedRow.IsDisposed)
        {
            return;
        }

        if (!Dialogs.Confirm($"Mark {SelectedRow.CutName} from {SelectedRow.BatchNumber} as disposed?", "Dispose stock"))
        {
            return;
        }

        await SetDisposedAsync(SelectedRow.Id, true);
    }

    [RelayCommand]
    private async Task RestoreAsync()
    {
        if (SelectedRow is not { IsDisposed: true })
        {
            return;
        }

        await SetDisposedAsync(SelectedRow.Id, false);
    }

    private async Task SetDisposedAsync(int lineId, bool disposed)
    {
        try
        {
            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                await db.YieldLines
                    .Where(line => line.Id == lineId)
                    .ExecuteUpdateAsync(setters => setters.SetProperty(line => line.IsDisposed, disposed));
            }

            await LoadAsync();
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not update stock");
        }
    }

    [RelayCommand]
    private async Task RefreshAsync() => await LoadAsync();

    [RelayCommand]
    private void OpenBatch(int batchId) => AppServices.Navigation.OpenBatch(batchId);
}

public enum ExpiryFilterMode
{
    NeedsAttention,
    AllActive,
    Due7,
    Due30,
    Expired,
    Disposed
}

public sealed record ExpiryFilterOption(string Label, ExpiryFilterMode Mode);

public sealed record StorageFilterOption(StorageType? Value, string Label);

public sealed class ExpiryRow
{
    public int Id { get; init; }
    public int BatchId { get; init; }
    public string CutName { get; init; } = string.Empty;
    public string BatchNumber { get; init; } = string.Empty;
    public string OwnerName { get; init; } = string.Empty;
    public string KindName { get; init; } = string.Empty;
    public string PackDateText { get; init; } = string.Empty;
    public string ExpiryText { get; init; } = string.Empty;
    public string DaysText { get; init; } = string.Empty;
    public int DaysLeft { get; init; }
    public decimal WeightKg { get; init; }
    public string WeightText { get; init; } = string.Empty;
    public string PackagesText { get; init; } = string.Empty;
    public StorageType StorageType { get; init; }
    public string StorageText { get; init; } = string.Empty;
    public string StatusText { get; init; } = string.Empty;
    public bool IsDisposed { get; init; }

    public static ExpiryRow From(YieldLine line)
    {
        var today = DateTime.Today;
        var status = Display.ExpiryStatus(line.ExpiryDate, line.IsDisposed, today, out var days);

        return new ExpiryRow
        {
            Id = line.Id,
            BatchId = line.BatchId,
            CutName = line.CutName,
            BatchNumber = line.Batch.BatchNumber,
            OwnerName = line.Batch.Owner.Name,
            KindName = line.Batch.AnimalKind.Name,
            PackDateText = line.PackDate.ToString("d MMM yyyy", CultureInfo.InvariantCulture),
            ExpiryText = line.ExpiryDate.ToString("d MMM yy", CultureInfo.InvariantCulture),
            DaysLeft = days,
            DaysText = line.IsDisposed ? "—" : Display.DaysLeftText(days),
            WeightKg = line.WeightKg,
            WeightText = AppServices.Settings.Weight(line.WeightKg, 1),
            PackagesText = line.Packages.ToString(CultureInfo.InvariantCulture),
            StorageType = line.StorageType,
            StorageText = Display.Storage(line.StorageType),
            StatusText = status,
            IsDisposed = line.IsDisposed
        };
    }
}
