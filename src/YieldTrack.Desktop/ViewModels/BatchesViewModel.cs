using System.Collections.ObjectModel;
using System.Globalization;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class BatchesViewModel : ObservableObject, ILoadable
{
    private readonly List<BatchRow> _allBatches = [];
    private bool _loaded;

    [ObservableProperty]
    private string searchText = string.Empty;

    [ObservableProperty]
    private OwnerOption? selectedOwner;

    [ObservableProperty]
    private KindOption? selectedKind;

    [ObservableProperty]
    private DateTime receivedDate = DateTime.Today;

    [ObservableProperty]
    private int headCount = 1;

    [ObservableProperty]
    private string notes = string.Empty;

    [ObservableProperty]
    private bool isNewBatchOpen;

    [ObservableProperty]
    private string validationMessage = string.Empty;

    [ObservableProperty]
    private string queueMessage = string.Empty;

    [ObservableProperty]
    private string summaryText = string.Empty;

    [ObservableProperty]
    private bool isBusy;

    public ObservableCollection<BatchRow> Batches { get; } = [];
    public ObservableCollection<OwnerOption> Owners { get; } = [];
    public ObservableCollection<KindOption> Kinds { get; } = [];

    public bool HasBatches => Batches.Count > 0;
    public bool HasOwners => Owners.Count > 0;
    public bool IsEmptyDatabase => !HasOwners;
    public AppSettingsService Settings => AppServices.Settings;

    public async Task LoadAsync()
    {
        IsBusy = true;
        QueueMessage = string.Empty;
        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();

            var owners = await db.Owners.AsNoTracking().OrderBy(owner => owner.Name).ToListAsync();
            var kinds = await db.AnimalKinds.AsNoTracking()
                .Where(kind => kind.IsActive)
                .OrderBy(kind => kind.SortOrder)
                .ToListAsync();

            var previousOwnerId = SelectedOwner?.Id;
            var previousKindId = SelectedKind?.Id;

            Owners.Clear();
            foreach (var owner in owners)
            {
                Owners.Add(new OwnerOption(owner.Id, owner.Name));
            }

            Kinds.Clear();
            foreach (var kind in kinds)
            {
                Kinds.Add(new KindOption(kind.Id, kind.Name));
            }

            SelectedOwner = Owners.FirstOrDefault(owner => owner.Id == previousOwnerId) ?? Owners.FirstOrDefault();
            SelectedKind = Kinds.FirstOrDefault(kind => kind.Id == previousKindId) ?? Kinds.FirstOrDefault();

            var batches = await db.Batches
                .AsNoTracking()
                .Include(batch => batch.Owner)
                .Include(batch => batch.AnimalKind)
                .Include(batch => batch.Animals).ThenInclude(animal => animal.YieldLines)
                .Include(batch => batch.StageRecords)
                .OrderByDescending(batch => batch.ReceivedDate)
                .ThenByDescending(batch => batch.Id)
                .Take(500)
                .ToListAsync();

            var queuedIds = await db.Batches
                .Where(batch => batch.Status == BatchStatus.Queued)
                .OrderBy(batch => batch.CreatedAt)
                .ThenBy(batch => batch.Id)
                .Select(batch => batch.Id)
                .ToListAsync();
            var queuePositions = queuedIds
                .Select((id, index) => new { Id = id, Position = index + 1 })
                .ToDictionary(item => item.Id, item => item.Position);

            _allBatches.Clear();
            foreach (var batch in batches)
            {
                var summary = YieldCalculator.Summarize(batch.Animals);
                var current = BatchProcess.CurrentStage(batch.StageRecords);
                var last = BatchProcess.LastRecordedStage(batch.StageRecords);
                var stage = current ?? last;
                var currentRecord = current is null
                    ? null
                    : batch.StageRecords.First(record => record.Stage == current.Value);

                _allBatches.Add(new BatchRow
                {
                    Id = batch.Id,
                    BatchNumber = batch.BatchNumber,
                    DateText = batch.ReceivedDate.Date == DateTime.Today
                        ? "Today"
                        : batch.ReceivedDate.ToString("d MMM yyyy", CultureInfo.InvariantCulture),
                    OwnerName = batch.Owner.Name,
                    KindName = batch.AnimalKind.Name,
                    HeadText = $"{batch.HeadCount} head",
                    RecordedText = $"{batch.Animals.Count}/{batch.HeadCount}",
                    YieldText = summary.LiveWeightKg > 0 && summary.CarcassWeightKg > 0
                        ? $"{summary.CarcassYieldPct:0.0}%"
                        : "—",
                    StageText = batch.Status switch
                    {
                        BatchStatus.Cancelled => "Cancelled",
                        BatchStatus.Queued => queuePositions.TryGetValue(batch.Id, out var position)
                            ? $"Queued #{position}"
                            : "Queued",
                        _ when stage is { } activeStage => Display.Stage(activeStage),
                        _ => "—"
                    },
                    StageSinceText = batch.Status == BatchStatus.Queued
                        ? batch.CreatedAt.ToString("d MMM", CultureInfo.InvariantCulture)
                        : currentRecord is null
                            ? string.Empty
                            : currentRecord.StartedAt.Date == DateTime.Today
                                ? $"since {currentRecord.StartedAt:HH:mm}"
                                : $"since {currentRecord.StartedAt:d MMM}",
                    StageProgress = batch.Status == BatchStatus.Queued || stage is null
                        ? 0
                        : BatchProcess.StepNumber(stage.Value) * 100d / BatchProcess.Stages.Count,
                    StatusText = Display.BatchStatusText(batch.Status),
                    SortDate = batch.ReceivedDate
                });
            }

            var totalHead = batches.Sum(batch => batch.HeadCount);
            var queued = batches.Count(batch => batch.Status == BatchStatus.Queued);
            var inProcess = batches.Count(batch => batch.Status == BatchStatus.InProgress);
            SummaryText = $"{batches.Count} batches · {totalHead:N0} head · {queued} queued · {inProcess} in process";

            if (!_loaded)
            {
                IsNewBatchOpen = batches.Count == 0;
                _loaded = true;
            }

            ValidationMessage = string.Empty;
            ApplyFilter();
            OnPropertyChanged(nameof(HasOwners));
            OnPropertyChanged(nameof(IsEmptyDatabase));
        }
        finally
        {
            IsBusy = false;
        }
    }

    partial void OnSearchTextChanged(string value) => ApplyFilter();

    private void ApplyFilter()
    {
        var search = SearchText.Trim();
        Batches.Clear();

        foreach (var row in _allBatches)
        {
            if (search.Length == 0 ||
                row.BatchNumber.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                row.OwnerName.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                row.KindName.Contains(search, StringComparison.OrdinalIgnoreCase))
            {
                Batches.Add(row);
            }
        }

        OnPropertyChanged(nameof(HasBatches));
    }

    [RelayCommand]
    private void ToggleNewBatch()
    {
        IsNewBatchOpen = !IsNewBatchOpen;
        ValidationMessage = string.Empty;
        QueueMessage = string.Empty;
    }

    [RelayCommand]
    private void OpenNewBatch()
    {
        IsNewBatchOpen = true;
        ValidationMessage = string.Empty;
        QueueMessage = string.Empty;
    }

    [RelayCommand]
    private void CancelNewBatch()
    {
        IsNewBatchOpen = false;
        ValidationMessage = string.Empty;
        QueueMessage = string.Empty;
    }

    [RelayCommand]
    private async Task CreateBatchAsync()
    {
        ValidationMessage = string.Empty;

        if (SelectedOwner is null || SelectedKind is null)
        {
            ValidationMessage = HasOwners
                ? "Choose an owner and animal kind."
                : "Add an owner before creating a batch.";
            return;
        }

        if (HeadCount is < 1 or > 500)
        {
            ValidationMessage = "Head count must be between 1 and 500.";
            return;
        }

        if (ReceivedDate.Date > DateTime.Today.AddDays(1))
        {
            ValidationMessage = "Received date cannot be in the future.";
            return;
        }

        try
        {
            string number;
            int queuePosition;

            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                var existingNumbers = await db.Batches
                    .Where(batch => batch.BatchNumber.StartsWith($"B-{ReceivedDate.Year}-"))
                    .Select(batch => batch.BatchNumber)
                    .ToListAsync();

                number = BatchNumberGenerator.Next(ReceivedDate.Year, existingNumbers);

                var batch = new Batch
                {
                    BatchNumber = number,
                    OwnerId = SelectedOwner.Id,
                    AnimalKindId = SelectedKind.Id,
                    ReceivedDate = ReceivedDate.Date,
                    HeadCount = HeadCount,
                    Status = BatchStatus.Queued,
                    Notes = string.IsNullOrWhiteSpace(Notes) ? null : Notes.Trim(),
                    CreatedAt = DateTime.Now
                };

                for (var index = 1; index <= HeadCount; index++)
                {
                    batch.Animals.Add(new Animal
                    {
                        Sequence = index,
                        TagNumber = $"{SelectedKind.Name[..1].ToUpperInvariant()}-{index:D3}"
                    });
                }

                db.Batches.Add(batch);
                await db.SaveChangesAsync();

                var queuedIds = await db.Batches
                    .Where(entity => entity.Status == BatchStatus.Queued)
                    .OrderBy(entity => entity.CreatedAt)
                    .ThenBy(entity => entity.Id)
                    .Select(entity => entity.Id)
                    .ToListAsync();
                queuePosition = queuedIds.IndexOf(batch.Id) + 1;
            }

            Notes = string.Empty;
            HeadCount = 1;
            ReceivedDate = DateTime.Today;
            IsNewBatchOpen = false;
            await LoadAsync();
            QueueMessage = queuePosition == 1
                ? $"{number} is first in line. Start it from the Dashboard when the line is free."
                : $"{number} was added to the queue at position {queuePosition}.";
        }
        catch (Exception ex)
        {
            ValidationMessage = ex.Message;
        }
    }

    [RelayCommand]
    private async Task RefreshAsync() => await LoadAsync();

    [RelayCommand]
    private void OpenBatch(int batchId) => AppServices.Navigation.OpenBatch(batchId);

    [RelayCommand]
    private void GoOwners() => AppServices.Navigation.Go(AppPage.Owners);
}

public sealed record OwnerOption(int Id, string Name);

public sealed record KindOption(int Id, string Name);

public sealed class BatchRow
{
    public int Id { get; init; }
    public string BatchNumber { get; init; } = string.Empty;
    public string DateText { get; init; } = string.Empty;
    public string OwnerName { get; init; } = string.Empty;
    public string KindName { get; init; } = string.Empty;
    public string HeadText { get; init; } = string.Empty;
    public string RecordedText { get; init; } = string.Empty;
    public string YieldText { get; init; } = string.Empty;
    public string StageText { get; init; } = string.Empty;
    public string StageSinceText { get; init; } = string.Empty;
    public double StageProgress { get; init; }
    public string StatusText { get; init; } = string.Empty;
    public DateTime SortDate { get; init; }
}
