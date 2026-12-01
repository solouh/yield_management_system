using System.Collections.ObjectModel;
using System.Globalization;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class OwnersViewModel : ObservableObject, ILoadable
{
    private readonly List<OwnerRow> _allOwners = [];

    [ObservableProperty]
    private string searchText = string.Empty;

    [ObservableProperty]
    private OwnerRow? selectedOwner;

    [ObservableProperty]
    private string editName = string.Empty;

    [ObservableProperty]
    private string editPhone = string.Empty;

    [ObservableProperty]
    private string editAddress = string.Empty;

    [ObservableProperty]
    private string editNotes = string.Empty;

    [ObservableProperty]
    private bool isNewOwner = true;

    [ObservableProperty]
    private string validationMessage = string.Empty;

    [ObservableProperty]
    private string summaryText = string.Empty;

    [ObservableProperty]
    private string historyTitle = "Batch history";

    [ObservableProperty]
    private bool detailsTabActive = true;

    [ObservableProperty]
    private bool historyTabActive;

    public ObservableCollection<OwnerRow> Owners { get; } = [];
    public ObservableCollection<OwnerBatchRow> OwnerBatches { get; } = [];

    public string EditorTitle => IsNewOwner ? "New owner" : "Owner details";
    public bool CanDelete => !IsNewOwner && SelectedOwner is not null;
    public bool HasOwners => Owners.Count > 0;
    public bool HasHistory => OwnerBatches.Count > 0;

    public async Task LoadAsync()
    {
        await using var db = await AppServices.DbFactory.CreateDbContextAsync();
        var rows = await db.Owners
            .AsNoTracking()
            .OrderBy(owner => owner.Name)
            .Select(owner => new
            {
                owner.Id,
                owner.Name,
                owner.Phone,
                owner.Address,
                owner.Notes,
                BatchCount = owner.Batches.Count(batch => batch.Status != BatchStatus.Cancelled),
                HeadCount = owner.Batches
                    .Where(batch => batch.Status != BatchStatus.Cancelled)
                    .Sum(batch => (int?)batch.HeadCount) ?? 0
            })
            .ToListAsync();

        _allOwners.Clear();
        foreach (var row in rows)
        {
            _allOwners.Add(new OwnerRow
            {
                Id = row.Id,
                Name = row.Name,
                Phone = row.Phone ?? string.Empty,
                Address = row.Address ?? string.Empty,
                Notes = row.Notes ?? string.Empty,
                BatchCount = row.BatchCount,
                HeadCount = row.HeadCount
            });
        }

        SummaryText = $"{_allOwners.Count} owner{(_allOwners.Count == 1 ? "" : "s")} · " +
                      $"{_allOwners.Sum(owner => owner.BatchCount)} batches";
        ApplyFilter();

        var selectedId = SelectedOwner?.Id;
        var nextSelection = selectedId is not null
            ? Owners.FirstOrDefault(owner => owner.Id == selectedId)
            : Owners.FirstOrDefault();

        if (nextSelection is not null)
        {
            SelectedOwner = nextSelection;
            await LoadHistoryAsync(nextSelection.Id);
        }
        else
        {
            StartNew();
        }

        OnPropertyChanged(nameof(HasOwners));
    }

    partial void OnSelectedOwnerChanged(OwnerRow? value)
    {
        if (value is null)
        {
            return;
        }

        IsNewOwner = false;
        EditName = value.Name;
        EditPhone = value.Phone;
        EditAddress = value.Address;
        EditNotes = value.Notes;
        ValidationMessage = string.Empty;
        HistoryTitle = $"Batch history · {value.Name}";
        OnPropertyChanged(nameof(EditorTitle));
        OnPropertyChanged(nameof(CanDelete));
        _ = LoadHistoryAsync(value.Id);
    }

    partial void OnSearchTextChanged(string value) => ApplyFilter();

    partial void OnIsNewOwnerChanged(bool value) => OnPropertyChanged(nameof(EditorTitle));

    partial void OnEditNameChanged(string value)
    {
        if (IsNewOwner)
        {
            HistoryTitle = "Batch history";
        }
    }

    [RelayCommand]
    private void StartNewOwner()
    {
        SelectedOwner = null;
        StartNew();
    }

    private void StartNew()
    {
        IsNewOwner = true;
        SelectedOwner = null;
        EditName = string.Empty;
        EditPhone = string.Empty;
        EditAddress = string.Empty;
        EditNotes = string.Empty;
        ValidationMessage = string.Empty;
        HistoryTitle = "Batch history";
        OwnerBatches.Clear();
        DetailsTabActive = true;
        HistoryTabActive = false;
        OnPropertyChanged(nameof(EditorTitle));
        OnPropertyChanged(nameof(CanDelete));
    }

    [RelayCommand]
    private async Task SaveAsync()
    {
        var name = EditName.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            ValidationMessage = "Owner name is required.";
            return;
        }

        ValidationMessage = string.Empty;
        int savedId;

        await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
        {
            Owner owner;
            if (IsNewOwner || SelectedOwner is null)
            {
                owner = new Owner();
                db.Owners.Add(owner);
            }
            else
            {
                owner = await db.Owners.FindAsync(SelectedOwner.Id)
                        ?? throw new InvalidOperationException("The owner no longer exists.");
            }

            owner.Name = name;
            owner.Phone = string.IsNullOrWhiteSpace(EditPhone) ? null : EditPhone.Trim();
            owner.Address = string.IsNullOrWhiteSpace(EditAddress) ? null : EditAddress.Trim();
            owner.Notes = string.IsNullOrWhiteSpace(EditNotes) ? null : EditNotes.Trim();

            await db.SaveChangesAsync();
            savedId = owner.Id;
        }

        await LoadAsync();
        var saved = Owners.FirstOrDefault(owner => owner.Id == savedId);
        if (saved is not null)
        {
            SelectedOwner = saved;
            await LoadHistoryAsync(savedId);
        }
    }

    [RelayCommand]
    private async Task DeleteAsync()
    {
        if (SelectedOwner is null || IsNewOwner)
        {
            return;
        }

        if (SelectedOwner.BatchCount > 0)
        {
            Dialogs.Info("This owner has batch history and cannot be deleted. Keep the record for traceability.", "Owner in use");
            return;
        }

        if (!Dialogs.Confirm($"Delete {SelectedOwner.Name}? This cannot be undone.", "Delete owner"))
        {
            return;
        }

        await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
        {
            await db.Owners.Where(owner => owner.Id == SelectedOwner.Id).ExecuteDeleteAsync();
        }

        SelectedOwner = null;
        await LoadAsync();
    }

    [RelayCommand]
    private async Task RefreshAsync() => await LoadAsync();

    [RelayCommand]
    private void OpenBatch(int batchId) => AppServices.Navigation.OpenBatch(batchId);

    [RelayCommand]
    private void ShowOwnerDetails()
    {
        DetailsTabActive = true;
        HistoryTabActive = false;
    }

    [RelayCommand]
    private void ShowOwnerHistory()
    {
        DetailsTabActive = false;
        HistoryTabActive = true;
    }

    private void ApplyFilter()
    {
        var search = SearchText.Trim();
        Owners.Clear();

        foreach (var owner in _allOwners)
        {
            if (search.Length == 0 ||
                owner.Name.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                owner.Phone.Contains(search, StringComparison.OrdinalIgnoreCase))
            {
                Owners.Add(owner);
            }
        }

        OnPropertyChanged(nameof(HasOwners));
    }

    private async Task LoadHistoryAsync(int ownerId)
    {
        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            var batches = await db.Batches
                .AsNoTracking()
                .Where(batch => batch.OwnerId == ownerId)
                .Include(batch => batch.AnimalKind)
                .Include(batch => batch.Animals).ThenInclude(animal => animal.YieldLines)
                .OrderByDescending(batch => batch.ReceivedDate)
                .ThenByDescending(batch => batch.Id)
                .ToListAsync();

            OwnerBatches.Clear();
            foreach (var batch in batches)
            {
                var summary = YieldCalculator.Summarize(batch.Animals);
                OwnerBatches.Add(new OwnerBatchRow
                {
                    BatchId = batch.Id,
                    BatchNumber = batch.BatchNumber,
                    DateText = batch.ReceivedDate.ToString("d MMM yy", CultureInfo.InvariantCulture),
                    KindName = batch.AnimalKind.Name,
                    HeadText = batch.HeadCount.ToString(CultureInfo.InvariantCulture),
                    YieldText = summary.LiveWeightKg > 0 && summary.CarcassWeightKg > 0
                        ? $"{summary.CarcassYieldPct:0.0}%"
                        : "—",
                    StatusText = Display.BatchStatusText(batch.Status)
                });
            }

            OnPropertyChanged(nameof(HasHistory));
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not load owner history");
        }
    }
}

public sealed class OwnerRow
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Phone { get; init; } = string.Empty;
    public string Address { get; init; } = string.Empty;
    public string Notes { get; init; } = string.Empty;
    public int BatchCount { get; init; }
    public int HeadCount { get; init; }

    public string BatchText => BatchCount == 1 ? "1 batch" : $"{BatchCount} batches";
}

public sealed class OwnerBatchRow
{
    public int BatchId { get; init; }
    public string BatchNumber { get; init; } = string.Empty;
    public string DateText { get; init; } = string.Empty;
    public string KindName { get; init; } = string.Empty;
    public string HeadText { get; init; } = string.Empty;
    public string YieldText { get; init; } = string.Empty;
    public string StatusText { get; init; } = string.Empty;
}
