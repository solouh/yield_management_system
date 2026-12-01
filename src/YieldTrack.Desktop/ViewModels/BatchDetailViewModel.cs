using System.Collections.ObjectModel;
using System.Diagnostics;
using System.Globalization;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.EntityFrameworkCore;
using Microsoft.Win32;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class BatchDetailViewModel : ObservableObject, ILoadable
{
    private readonly int _batchId;
    private Batch? _batch;
    private List<ShelfLifeRule> _shelfRules = [];
    private int? _editingLineId;
    private bool _firstLoad = true;
    private BatchStage? _stageToSelect;

    [ObservableProperty] private string batchNumber = string.Empty;
    [ObservableProperty] private string ownerName = string.Empty;
    [ObservableProperty] private string kindName = string.Empty;
    [ObservableProperty] private string receivedText = string.Empty;
    [ObservableProperty] private string statusText = string.Empty;
    [ObservableProperty] private string headText = string.Empty;
    [ObservableProperty] private string batchNotes = string.Empty;
    [ObservableProperty] private string liveTotalText = "0";
    [ObservableProperty] private string carcassTotalText = "0";
    [ObservableProperty] private string cutsTotalText = "0";
    [ObservableProperty] private string packagesText = "0";
    [ObservableProperty] private string carcassYieldText = "—";
    [ObservableProperty] private string cutYieldText = "—";
    [ObservableProperty] private string wasteText = "0";
    [ObservableProperty] private string warningText = string.Empty;
    [ObservableProperty] private string animalCountText = string.Empty;
    [ObservableProperty] private string animalValidation = string.Empty;
    [ObservableProperty] private string lineValidation = string.Empty;
    [ObservableProperty] private string expiryPreview = string.Empty;
    [ObservableProperty] private string lineFormTitle = "Add yield line";
    [ObservableProperty] private string lineSummaryText = string.Empty;
    [ObservableProperty] private bool canComplete;
    [ObservableProperty] private bool canReopen;
    [ObservableProperty] private bool isAnimalSelected;
    [ObservableProperty] private bool isEditingLine;
    [ObservableProperty] private bool isBusy;
    [ObservableProperty] private AnimalRow? selectedAnimal;
    [ObservableProperty] private YieldLineRow? selectedYieldLine;

    [ObservableProperty] private ObservableCollection<BatchStageStep> stageSteps = [];
    [ObservableProperty] private BatchStageStep? selectedStage;
    [ObservableProperty] private ObservableCollection<StageDetailRow> stageDetails = [];
    [ObservableProperty] private string selectedStageTitle = string.Empty;
    [ObservableProperty] private string selectedStageStatus = string.Empty;
    [ObservableProperty] private string stageTimeText = string.Empty;
    [ObservableProperty] private string stageNotes = string.Empty;
    [ObservableProperty] private string stageNotesHint = string.Empty;
    [ObservableProperty] private string stageNotesMessage = string.Empty;
    [ObservableProperty] private bool canEditStageNotes;
    [ObservableProperty] private bool canAdvanceStage;
    [ObservableProperty] private bool canGoBackStage;
    [ObservableProperty] private bool isQueued;
    [ObservableProperty] private bool canStartBatch;
    [ObservableProperty] private string startBatchHint = string.Empty;
    [ObservableProperty] private string advanceStageText = "Complete stage & continue";
    [ObservableProperty] private string currentStageText = string.Empty;
    [ObservableProperty] private bool showStageDetails;
    [ObservableProperty] private bool animalsTabActive = true;
    [ObservableProperty] private bool yieldTabActive;

    [ObservableProperty] private string editTag = string.Empty;
    [ObservableProperty] private string editLiveWeight = string.Empty;
    [ObservableProperty] private string editCarcassWeight = string.Empty;
    [ObservableProperty] private DateTime? editSlaughterDate;
    [ObservableProperty] private InspectionOption? editInspection;
    [ObservableProperty] private string editInspectionNotes = string.Empty;
    [ObservableProperty] private string editAnimalNotes = string.Empty;

    [ObservableProperty] private CutOption? editCut;
    [ObservableProperty] private string editWeight = string.Empty;
    [ObservableProperty] private int editPackages = 1;
    [ObservableProperty] private StorageOption? editStorage;
    [ObservableProperty] private DateTime? editPackDate;
    [ObservableProperty] private string editLineNotes = string.Empty;

    public BatchDetailViewModel(int batchId)
    {
        _batchId = batchId;
        StorageOptions =
        [
            new StorageOption(StorageType.Fresh, "Fresh"),
            new StorageOption(StorageType.Frozen, "Frozen"),
            new StorageOption(StorageType.Cured, "Cured")
        ];
        InspectionOptions =
        [
            new InspectionOption(AnimalInspectionStatus.Pending, "Pending"),
            new InspectionOption(AnimalInspectionStatus.Passed, "Passed"),
            new InspectionOption(AnimalInspectionStatus.Segregated, "Segregated"),
            new InspectionOption(AnimalInspectionStatus.DeadOnArrival, "Dead on arrival")
        ];
    }

    public ObservableCollection<AnimalRow> Animals { get; } = [];
    public ObservableCollection<YieldLineRow> YieldLines { get; } = [];
    public ObservableCollection<CutOption> CutOptions { get; } = [];
    public ObservableCollection<StorageOption> StorageOptions { get; }
    public ObservableCollection<InspectionOption> InspectionOptions { get; }

    public AppSettingsService Settings => AppServices.Settings;
    public string UnitSymbol => AppServices.Settings.UnitSymbol;
    public string LiveWeightLabel => $"LIVE WEIGHT ({UnitSymbol.ToUpperInvariant()})";
    public string CarcassWeightLabel => $"CARCASS WEIGHT ({UnitSymbol.ToUpperInvariant()})";
    public string LineWeightLabel => $"WEIGHT ({UnitSymbol.ToUpperInvariant()})";
    public string AnimalTitle => SelectedAnimal is null
        ? "Animal details"
        : $"Animal #{SelectedAnimal.Sequence} · {SelectedAnimal.TagText}";
    public bool HasAnimals => Animals.Count > 0;
    public bool HasYieldLines => YieldLines.Count > 0;
    public bool HasBatchNotes => !string.IsNullOrWhiteSpace(BatchNotes);
    public bool HasWarning => !string.IsNullOrWhiteSpace(WarningText);
    public string StageDetailsButtonText => ShowStageDetails ? "Hide details" : "Stage details";

    public async Task LoadAsync()
    {
        IsBusy = true;
        try
        {
            await LoadCoreAsync(null);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not load batch");
            AppServices.Navigation.Go(AppPage.Batches);
        }
        finally
        {
            IsBusy = false;
        }
    }

    private async Task LoadCoreAsync(int? selectAnimalId)
    {
        await using var db = await AppServices.DbFactory.CreateDbContextAsync();

        _batch = await db.Batches
            .AsNoTracking()
            .Include(batch => batch.Owner)
            .Include(batch => batch.AnimalKind).ThenInclude(kind => kind.CutTemplates)
            .Include(batch => batch.Animals).ThenInclude(animal => animal.YieldLines)
            .Include(batch => batch.StageRecords)
            .FirstOrDefaultAsync(batch => batch.Id == _batchId)
            ?? throw new InvalidOperationException("This batch could not be found.");

        _shelfRules = await db.ShelfLifeRules.AsNoTracking().ToListAsync();

        BatchNumber = _batch.BatchNumber;
        OwnerName = _batch.Owner.Name;
        KindName = _batch.AnimalKind.Name;
        ReceivedText = _batch.ReceivedDate.ToString("dddd, d MMM yyyy", CultureInfo.InvariantCulture);
        StatusText = Display.BatchStatusText(_batch.Status);
        HeadText = $"{_batch.HeadCount} head";
        BatchNotes = _batch.Notes ?? string.Empty;
        CanComplete = _batch.Status == BatchStatus.InProgress;
        CanReopen = _batch.Status == BatchStatus.Completed;

        IsQueued = _batch.Status == BatchStatus.Queued;
        CanStartBatch = false;
        StartBatchHint = string.Empty;

        if (IsQueued)
        {
            var activeNumber = await db.Batches
                .Where(batch => batch.Status == BatchStatus.InProgress)
                .OrderBy(batch => batch.CreatedAt)
                .ThenBy(batch => batch.Id)
                .Select(batch => batch.BatchNumber)
                .FirstOrDefaultAsync();

            var queueHead = await db.Batches
                .Where(batch => batch.Status == BatchStatus.Queued)
                .OrderBy(batch => batch.CreatedAt)
                .ThenBy(batch => batch.Id)
                .Select(batch => new { batch.Id, batch.BatchNumber })
                .FirstOrDefaultAsync();

            if (activeNumber is not null)
            {
                StartBatchHint = $"Queued. The line is busy with {activeNumber}.";
            }
            else if (queueHead is not null && queueHead.Id != _batch.Id)
            {
                StartBatchHint = $"Queued. {queueHead.BatchNumber} is first in line.";
            }
            else
            {
                CanStartBatch = true;
                StartBatchHint = "Queued. The line is free — start this batch when you are ready.";
            }

            if (BatchProcess.CurrentStage(_batch.StageRecords) is { } pausedStage)
            {
                StartBatchHint += $" It will resume at {Display.Stage(pausedStage)}.";
            }
        }

        var summary = YieldCalculator.Summarize(_batch.Animals);
        LiveTotalText = Settings.Weight(summary.LiveWeightKg, 1);
        CarcassTotalText = Settings.Weight(summary.CarcassWeightKg, 1);
        CutsTotalText = Settings.Weight(summary.CutWeightKg, 1);
        PackagesText = summary.Packages.ToString("N0");
        CarcassYieldText = summary.LiveWeightKg > 0 && summary.CarcassWeightKg > 0 ? $"{summary.CarcassYieldPct:0.0}%" : "—";
        CutYieldText = summary.CarcassWeightKg > 0 && summary.CutWeightKg > 0 ? $"{summary.CutYieldPct:0.0}%" : "—";
        WasteText = Settings.Weight(summary.WasteWeightKg, 1);

        WarningText = summary.CarcassWeightKg > 0 && summary.CutWeightKg > summary.CarcassWeightKg * 1.001m
            ? $"Recorded cuts are {Settings.Weight(summary.CutWeightKg - summary.CarcassWeightKg, 1)} above carcass weight. Check the entries."
            : string.Empty;

        CutOptions.Clear();
        foreach (var template in _batch.AnimalKind.CutTemplates
                     .Where(template => template.IsActive)
                     .OrderBy(template => template.SortOrder))
        {
            CutOptions.Add(new CutOption(template.Name, template.ExpectedYieldPct));
        }

        var previousId = selectAnimalId ?? SelectedAnimal?.Id;
        Animals.Clear();
        foreach (var animal in _batch.Animals.OrderBy(animal => animal.Sequence))
        {
            Animals.Add(AnimalRow.From(animal));
        }

        AnimalCountText = $"{Animals.Count} of {_batch.HeadCount} animals recorded";
        OnPropertyChanged(nameof(HasAnimals));
        OnPropertyChanged(nameof(AnimalTitle));
        OnPropertyChanged(nameof(HasBatchNotes));
        OnPropertyChanged(nameof(HasWarning));

        if (_firstLoad && previousId is null)
        {
            previousId = Animals.FirstOrDefault()?.Id;
        }

        _firstLoad = false;
        SelectedAnimal = Animals.FirstOrDefault(animal => animal.Id == previousId) ?? Animals.FirstOrDefault();

        BuildStageSteps(_stageToSelect);
        _stageToSelect = null;
    }

    partial void OnSelectedAnimalChanged(AnimalRow? value)
    {
        AnimalValidation = string.Empty;
        YieldLines.Clear();

        var animal = value is null ? null : _batch?.Animals.FirstOrDefault(entity => entity.Id == value.Id);
        if (animal is null)
        {
            IsAnimalSelected = false;
            EditTag = string.Empty;
            EditLiveWeight = string.Empty;
            EditCarcassWeight = string.Empty;
            EditSlaughterDate = null;
            EditInspection = InspectionOptions[0];
            EditInspectionNotes = string.Empty;
            EditAnimalNotes = string.Empty;
            LineSummaryText = "No animal selected";
            OnPropertyChanged(nameof(AnimalTitle));
            OnPropertyChanged(nameof(HasYieldLines));
            return;
        }

        IsAnimalSelected = true;
        EditTag = animal.TagNumber ?? string.Empty;
        EditLiveWeight = FormatInput(Settings.Display(animal.LiveWeightKg));
        EditCarcassWeight = animal.HotCarcassKg is null
            ? string.Empty
            : FormatInput(Settings.Display(animal.HotCarcassKg.Value));
        EditSlaughterDate = animal.SlaughterDate;
        EditInspection = InspectionOptions.FirstOrDefault(option => option.Value == animal.InspectionStatus)
                          ?? InspectionOptions[0];
        EditInspectionNotes = animal.InspectionNotes ?? string.Empty;
        EditAnimalNotes = animal.Notes ?? string.Empty;

        foreach (var line in animal.YieldLines.OrderBy(line => line.PackDate).ThenBy(line => line.Id))
        {
            YieldLines.Add(YieldLineRow.From(line));
        }

        LineSummaryText = $"{YieldLines.Count} line{(YieldLines.Count == 1 ? "" : "s")} · " +
                          Settings.Weight(animal.YieldLines.Sum(line => line.WeightKg), 1);
        OnPropertyChanged(nameof(AnimalTitle));
        OnPropertyChanged(nameof(HasYieldLines));
        ResetLineEditor();
    }

    private void BuildStageSteps(BatchStage? preferredStage)
    {
        if (_batch is null)
        {
            return;
        }

        var records = _batch.StageRecords.ToDictionary(record => record.Stage);
        var current = BatchProcess.CurrentStage(records.Values);
        var last = BatchProcess.LastRecordedStage(records.Values);
        var selected = preferredStage ?? SelectedStage?.Stage;

        CurrentStageText = _batch.Status == BatchStatus.Cancelled
            ? "This batch was cancelled."
            : _batch.Status == BatchStatus.Queued
                ? StartBatchHint
                : current is { } active
                    ? $"Current stage: {Display.Stage(active)}"
                    : last is { } finished
                        ? $"Process finished: {Display.Stage(finished)}"
                        : "Process not recorded yet.";

        AdvanceStageText = current == BatchStage.Returned
            ? "Mark returned to owner"
            : "Complete stage & continue";
        CanAdvanceStage = current is not null && _batch.Status == BatchStatus.InProgress;
        CanGoBackStage = CanAdvanceStage && current is { } activeStage &&
                         BatchProcess.Previous(activeStage) is not null;

        StageSteps.Clear();
        for (var index = 0; index < BatchProcess.Stages.Count; index++)
        {
            var stage = BatchProcess.Stages[index];
            records.TryGetValue(stage, out var record);

            string state;
            if (record?.CompletedAt is not null)
            {
                state = "Completed";
            }
            else if (record is not null)
            {
                state = "Current";
            }
            else if (current is not null && (int)stage > (int)current.Value)
            {
                state = "Upcoming";
            }
            else if (records.Count > 0)
            {
                state = "Missing";
            }
            else
            {
                state = "Upcoming";
            }

            var stateText = state switch
            {
                "Completed" => $"Done {ShortMoment(record!.CompletedAt!.Value)}",
                "Current" when stage == BatchStage.Hanging =>
                    $"{FormatDuration(BatchProcess.Elapsed(record!, DateTime.Now))} hanging",
                "Current" => $"Since {ShortMoment(record!.StartedAt)}",
                "Missing" => "Not recorded",
                _ => string.Empty
            };

            StageSteps.Add(new BatchStageStep
            {
                Stage = stage,
                Number = (index + 1).ToString(CultureInfo.InvariantCulture),
                Title = Display.Stage(stage),
                State = state,
                StateText = stateText,
                RecordId = record?.Id
            });
        }

        var target = selected is { } wanted
            ? StageSteps.FirstOrDefault(step => step.Stage == wanted)
            : null;

        SelectedStage = target
                         ?? StageSteps.FirstOrDefault(step => step.State == "Current")
                         ?? StageSteps.LastOrDefault(step => step.State == "Completed")
                         ?? StageSteps[0];
    }

    partial void OnSelectedStageChanged(BatchStageStep? value)
    {
        StageDetails.Clear();
        StageNotesMessage = string.Empty;

        foreach (var step in StageSteps)
        {
            step.IsSelected = step == value;
        }

        if (value is null)
        {
            SelectedStageTitle = string.Empty;
            SelectedStageStatus = string.Empty;
            StageTimeText = string.Empty;
            StageNotes = string.Empty;
            StageNotesHint = string.Empty;
            CanEditStageNotes = false;
            return;
        }

        SelectedStageTitle = value.Title;
        SelectedStageStatus = value.State switch
        {
            "Completed" => "Completed",
            "Current" => "In progress",
            "Missing" => "Not recorded",
            _ => "Upcoming"
        };

        var record = _batch?.StageRecords.FirstOrDefault(entry => entry.Stage == value.Stage);
        if (record is null)
        {
            StageTimeText = value.State == "Missing"
                ? "This stage has no record for this batch."
                : "This stage has not started yet.";
            StageNotes = string.Empty;
            CanEditStageNotes = false;
            StageNotesHint = value.State == "Missing"
                ? "Historical stages recorded before process tracking are not available."
                : "Notes become available when the stage starts.";
        }
        else
        {
            var elapsed = BatchProcess.Elapsed(record, DateTime.Now);
            StageTimeText = record.CompletedAt is { } completed
                ? $"Started {record.StartedAt:dd MMM, HH:mm} · completed {completed:dd MMM, HH:mm} · {FormatDuration(elapsed)}"
                : $"Started {record.StartedAt:dd MMM, HH:mm} · {FormatDuration(elapsed)} elapsed";
            StageNotes = record.Notes ?? string.Empty;
            CanEditStageNotes = true;
            StageNotesHint = "Saved with the batch process history.";
        }

        BuildStageDetails(value);
    }

    private void BuildStageDetails(BatchStageStep step)
    {
        if (_batch is null)
        {
            return;
        }

        var record = _batch.StageRecords.FirstOrDefault(entry => entry.Stage == step.Stage);
        if (record is null)
        {
            AddStageDetail("Status", step.State == "Missing" ? "Not recorded" : "Not started");
            return;
        }

        var summary = YieldCalculator.Summarize(_batch.Animals);
        var lines = _batch.Animals.SelectMany(animal => animal.YieldLines).ToList();

        switch (step.Stage)
        {
            case BatchStage.Pickup:
                AddStageDetail("Owner", _batch.Owner.Name);
                AddStageDetail("Head count", _batch.HeadCount.ToString("N0"));
                AddStageDetail("Received date", _batch.ReceivedDate.ToString("dd MMM yyyy"));
                break;

            case BatchStage.Arrival:
                AddStageDetail("Received", _batch.ReceivedDate.ToString("dd MMM yyyy"));
                AddStageDetail("Head count", _batch.HeadCount.ToString("N0"));
                AddStageDetail("Live weight", Settings.Weight(summary.LiveWeightKg, 1));
                AddStageDetail("Average live",
                    summary.AnimalCount > 0
                        ? Settings.Weight(summary.LiveWeightKg / summary.AnimalCount, 1)
                        : "—");
                break;

            case BatchStage.Monitor:
                var inspection = BatchProcess.SummarizeInspection(_batch.Animals);
                AddStageDetail("Passed", inspection.Passed.ToString(CultureInfo.InvariantCulture));
                AddStageDetail("Segregated", inspection.Segregated.ToString(CultureInfo.InvariantCulture));
                AddStageDetail("Dead on arrival", inspection.DeadOnArrival.ToString(CultureInfo.InvariantCulture));
                AddStageDetail("Pending", inspection.Pending.ToString(CultureInfo.InvariantCulture));

                foreach (var animal in _batch.Animals
                             .Where(animal => animal.InspectionStatus is AnimalInspectionStatus.Segregated
                                 or AnimalInspectionStatus.DeadOnArrival)
                             .OrderBy(animal => animal.Sequence))
                {
                    var note = string.IsNullOrWhiteSpace(animal.InspectionNotes)
                        ? string.Empty
                        : $" — {animal.InspectionNotes}";
                    AddStageDetail(
                        animal.TagNumber ?? $"#{animal.Sequence}",
                        $"{Display.Inspection(animal.InspectionStatus)}{note}");
                }

                break;

            case BatchStage.Slaughter:
                var slaughtered = _batch.Animals.Count(animal =>
                    animal.SlaughterDate is not null || animal.HotCarcassKg is > 0);
                AddStageDetail("Head slaughtered", slaughtered.ToString(CultureInfo.InvariantCulture));
                var slaughterDates = _batch.Animals
                    .Where(animal => animal.SlaughterDate is not null)
                    .Select(animal => animal.SlaughterDate!.Value.Date)
                    .Distinct()
                    .OrderBy(date => date)
                    .ToList();
                if (slaughterDates.Count == 1)
                {
                    AddStageDetail("Slaughter date", slaughterDates[0].ToString("dd MMM yyyy"));
                }
                else if (slaughterDates.Count > 1)
                {
                    AddStageDetail("Slaughter dates",
                        $"{slaughterDates[0]:dd MMM} – {slaughterDates[^1]:dd MMM}");
                }

                AddStageDetail("Live weight", Settings.Weight(summary.LiveWeightKg, 1));
                break;

            case BatchStage.YieldHarvest:
                AddStageDetail("Carcass weight", Settings.Weight(summary.CarcassWeightKg, 1));
                AddStageDetail("Carcass yield",
                    summary.LiveWeightKg > 0 && summary.CarcassWeightKg > 0
                        ? $"{summary.CarcassYieldPct:0.0}%"
                        : "—");

                var organLines = lines.Where(line => IsOrganCut(line.CutName)).ToList();
                if (organLines.Count == 0)
                {
                    AddStageDetail("Organ lines", "None recorded");
                }
                else
                {
                    foreach (var group in organLines.GroupBy(line => line.CutName).OrderBy(group => group.Key))
                    {
                        AddStageDetail(group.Key, CutPackageText(group));
                    }
                }

                break;

            case BatchStage.Hanging:
                var hanging = BatchProcess.Elapsed(record, DateTime.Now);
                AddStageDetail(
                    record.CompletedAt is null ? "Hanging for" : "Hanging time",
                    FormatDuration(hanging));
                AddStageDetail("Carcass weight", Settings.Weight(summary.CarcassWeightKg, 1));
                break;

            case BatchStage.CuttingPacking:
                AddStageDetail("Cut weight", Settings.Weight(summary.CutWeightKg, 1));
                AddStageDetail("Cut yield",
                    summary.CarcassWeightKg > 0 && summary.CutWeightKg > 0
                        ? $"{summary.CutYieldPct:0.0}%"
                        : "—");
                AddStageDetail("Packages", summary.Packages.ToString("N0"));
                foreach (var group in lines.GroupBy(line => line.CutName).OrderBy(group => group.Key))
                {
                    AddStageDetail(group.Key, CutPackageText(group));
                }

                break;

            case BatchStage.Frozen:
                var frozen = lines.Where(line => line.StorageType == StorageType.Frozen).ToList();
                AddStageDetail("Frozen weight", Settings.Weight(frozen.Sum(line => line.WeightKg), 1));
                AddStageDetail("Packages", frozen.Sum(line => line.Packages).ToString("N0"));
                AddStageDetail("Frozen items", frozen.Count.ToString(CultureInfo.InvariantCulture));
                if (frozen.Count > 0)
                {
                    var firstExpiry = frozen.Min(line => line.ExpiryDate);
                    var lastExpiry = frozen.Max(line => line.ExpiryDate);
                    AddStageDetail(
                        "Expiry window",
                        firstExpiry == lastExpiry
                            ? firstExpiry.ToString("dd MMM yyyy")
                            : $"{firstExpiry:dd MMM} – {lastExpiry:dd MMM}");
                }

                break;

            case BatchStage.Returned:
                AddStageDetail("Owner", _batch.Owner.Name);
                if (!string.IsNullOrWhiteSpace(_batch.Owner.Phone))
                {
                    AddStageDetail("Phone", _batch.Owner.Phone!);
                }

                AddStageDetail("Head count", _batch.HeadCount.ToString("N0"));
                break;
        }
    }

    private void AddStageDetail(string label, string value) =>
        StageDetails.Add(new StageDetailRow(label, value));

    private string CutPackageText(IEnumerable<YieldLine> lines)
    {
        var items = lines.ToList();
        var weight = items.Sum(line => line.WeightKg);
        var packages = items.Sum(line => line.Packages);
        return $"{Settings.Weight(weight, 1)} · {packages:N0} pkg{(packages == 1 ? "" : "s")}";
    }

    private static bool IsOrganCut(string cutName) =>
        cutName.Contains("offal", StringComparison.OrdinalIgnoreCase) ||
        cutName.Contains("organ", StringComparison.OrdinalIgnoreCase);

    private static string ShortMoment(DateTime moment) =>
        moment.Date == DateTime.Today ? moment.ToString("HH:mm") : moment.ToString("d MMM");

    private static string FormatDuration(TimeSpan? elapsed)
    {
        if (elapsed is null)
        {
            return "—";
        }

        var value = elapsed.Value;
        if (value.TotalMinutes < 60)
        {
            return $"{Math.Max(0, (int)value.TotalMinutes)} min";
        }

        if (value.TotalHours < 24)
        {
            return $"{(int)value.TotalHours}h {value.Minutes}m";
        }

        return $"{(int)value.TotalDays}d {value.Hours}h";
    }

    [RelayCommand]
    private void GoBack() => AppServices.Navigation.Go(AppPage.Batches);

    [RelayCommand]
    private async Task RefreshAsync() => await LoadCoreAsync(SelectedAnimal?.Id);

    [RelayCommand]
    private async Task AddAnimalAsync()
    {
        try
        {
            int animalId;
            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                var batch = await db.Batches
                    .Include(entity => entity.Animals)
                    .FirstAsync(entity => entity.Id == _batchId);

                var sequence = batch.Animals.Count == 0 ? 1 : batch.Animals.Max(animal => animal.Sequence) + 1;
                var prefix = _batch?.AnimalKind.Name.FirstOrDefault().ToString().ToUpperInvariant() ?? "A";
                var animal = new Animal
                {
                    BatchId = _batchId,
                    Sequence = sequence,
                    TagNumber = $"{prefix}-{sequence:D3}"
                };

                db.Animals.Add(animal);
                batch.HeadCount = Math.Max(batch.HeadCount, batch.Animals.Count + 1);
                await db.SaveChangesAsync();
                animalId = animal.Id;
            }

            await LoadCoreAsync(animalId);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not add animal");
        }
    }

    [RelayCommand]
    private async Task SaveAnimalAsync()
    {
        if (SelectedAnimal is null)
        {
            AnimalValidation = "Select an animal first.";
            return;
        }

        if (!TryParseDecimal(EditLiveWeight, out var liveDisplay) || liveDisplay <= 0)
        {
            AnimalValidation = "Enter a live weight greater than zero.";
            return;
        }

        decimal? carcassDisplay = null;
        if (!string.IsNullOrWhiteSpace(EditCarcassWeight))
        {
            if (!TryParseDecimal(EditCarcassWeight, out var parsed) || parsed <= 0)
            {
                AnimalValidation = "Carcass weight must be greater than zero, or left blank.";
                return;
            }

            if (parsed > liveDisplay * 1.02m)
            {
                AnimalValidation = "Carcass weight cannot be higher than live weight.";
                return;
            }

            carcassDisplay = parsed;
        }

        var liveKg = Settings.ToKilograms(liveDisplay);
        var carcassKg = carcassDisplay is null ? (decimal?)null : Settings.ToKilograms(carcassDisplay.Value);

        try
        {
            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                var animal = await db.Animals
                    .Include(entity => entity.Batch)
                    .FirstAsync(entity => entity.Id == SelectedAnimal.Id);

                animal.TagNumber = string.IsNullOrWhiteSpace(EditTag) ? null : EditTag.Trim();
                animal.LiveWeightKg = Math.Round(liveKg, 2, MidpointRounding.AwayFromZero);
                animal.HotCarcassKg = carcassKg is null ? null : Math.Round(carcassKg.Value, 2, MidpointRounding.AwayFromZero);
                animal.SlaughterDate = EditSlaughterDate?.Date ??
                                       (carcassKg is not null ? _batch?.ReceivedDate.Date : null);
                animal.InspectionStatus = EditInspection?.Value ?? AnimalInspectionStatus.Pending;
                animal.InspectionNotes = string.IsNullOrWhiteSpace(EditInspectionNotes) ? null : EditInspectionNotes.Trim();
                animal.Notes = string.IsNullOrWhiteSpace(EditAnimalNotes) ? null : EditAnimalNotes.Trim();

                await db.SaveChangesAsync();
            }

            AnimalValidation = string.Empty;
            await LoadCoreAsync(SelectedAnimal.Id);

            if (SelectedAnimal is not null)
            {
                EditCut = CutOptions.FirstOrDefault();
            }
        }
        catch (Exception ex)
        {
            AnimalValidation = ex.Message;
        }
    }

    [RelayCommand]
    private async Task DeleteAnimalAsync()
    {
        if (SelectedAnimal is null)
        {
            return;
        }

        var message = YieldLines.Count > 0
            ? $"Delete animal #{SelectedAnimal.Sequence} and its {YieldLines.Count} yield lines? This cannot be undone."
            : $"Delete animal #{SelectedAnimal.Sequence}? This cannot be undone.";

        if (!Dialogs.Confirm(message, "Delete animal"))
        {
            return;
        }

        try
        {
            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                await db.Animals.Where(animal => animal.Id == SelectedAnimal.Id).ExecuteDeleteAsync();
            }

            await LoadCoreAsync(null);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not delete animal");
        }
    }

    [RelayCommand]
    private async Task SaveLineAsync()
    {
        if (SelectedAnimal is null)
        {
            LineValidation = "Select an animal before adding a yield line.";
            return;
        }

        if (EditCut is null || string.IsNullOrWhiteSpace(EditCut.Name))
        {
            LineValidation = "Choose a cut.";
            return;
        }

        if (!TryParseDecimal(EditWeight, out var weightDisplay) || weightDisplay <= 0)
        {
            LineValidation = "Enter a weight greater than zero.";
            return;
        }

        if (EditPackages is < 0 or > 10000)
        {
            LineValidation = "Package count must be between 0 and 10,000.";
            return;
        }

        if (EditPackDate is null)
        {
            LineValidation = "Choose a pack date.";
            return;
        }

        if (EditStorage is null)
        {
            LineValidation = "Choose a storage type.";
            return;
        }

        var weightKg = Math.Round(Settings.ToKilograms(weightDisplay), 2, MidpointRounding.AwayFromZero);
        var packDate = EditPackDate.Value.Date;
        var storage = EditStorage.Value;
        var cutName = EditCut.Name;
        var expiry = ShelfLifeCalculator.CalculateExpiry(
            packDate,
            storage,
            _batch?.AnimalKindId,
            cutName,
            _shelfRules);

        try
        {
            int animalId = SelectedAnimal.Id;
            var editingId = _editingLineId;

            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                var batch = await db.Batches
                    .Include(entity => entity.Animals).ThenInclude(animal => animal.YieldLines)
                    .FirstAsync(entity => entity.Id == _batchId);

                if (editingId is null)
                {
                    db.YieldLines.Add(new YieldLine
                    {
                        BatchId = _batchId,
                        AnimalId = animalId,
                        CutName = cutName,
                        WeightKg = weightKg,
                        Packages = EditPackages,
                        PackDate = packDate,
                        StorageType = storage,
                        ExpiryDate = expiry,
                        Notes = string.IsNullOrWhiteSpace(EditLineNotes) ? null : EditLineNotes.Trim()
                    });
                }
                else
                {
                    var line = batch.Animals
                        .SelectMany(animal => animal.YieldLines)
                        .FirstOrDefault(line => line.Id == editingId.Value)
                        ?? throw new InvalidOperationException("This yield line no longer exists.");

                    line.CutName = cutName;
                    line.WeightKg = weightKg;
                    line.Packages = EditPackages;
                    line.PackDate = packDate;
                    line.StorageType = storage;
                    line.ExpiryDate = expiry;
                    line.Notes = string.IsNullOrWhiteSpace(EditLineNotes) ? null : EditLineNotes.Trim();
                }

                await db.SaveChangesAsync();
            }

            LineValidation = string.Empty;
            _editingLineId = null;
            await LoadCoreAsync(animalId);

            if (SelectedAnimal is not null)
            {
                ResetLineEditor(cutName, storage, packDate);
            }
        }
        catch (Exception ex)
        {
            LineValidation = ex.Message;
        }
    }

    [RelayCommand]
    private void EditLine(YieldLineRow? row)
    {
        if (row is null || _batch is null)
        {
            return;
        }

        _editingLineId = row.Id;
        IsEditingLine = true;
        LineFormTitle = "Edit yield line";
        LineValidation = string.Empty;
        EditCut = CutOptions.FirstOrDefault(option => string.Equals(option.Name, row.CutName, StringComparison.OrdinalIgnoreCase));
        if (EditCut is null && !string.IsNullOrWhiteSpace(row.CutName))
        {
            EditCut = new CutOption(row.CutName, 0m);
            CutOptions.Add(EditCut);
        }

        EditWeight = row.WeightInput;
        EditPackages = row.Packages;
        EditStorage = StorageOptions.FirstOrDefault(option => option.Value == row.StorageType) ?? StorageOptions[0];
        EditPackDate = row.PackDate;
        EditLineNotes = row.Notes;
        UpdateExpiryPreview();
    }

    [RelayCommand]
    private void CancelLineEdit() => ResetLineEditor();

    [RelayCommand]
    private async Task DeleteLineAsync()
    {
        if (SelectedYieldLine is null || SelectedAnimal is null)
        {
            return;
        }

        if (!Dialogs.Confirm($"Delete the {SelectedYieldLine.CutName} yield line?", "Delete yield line"))
        {
            return;
        }

        try
        {
            var animalId = SelectedAnimal.Id;
            await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
            {
                await db.YieldLines.Where(line => line.Id == SelectedYieldLine.Id).ExecuteDeleteAsync();
            }

            await LoadCoreAsync(animalId);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not delete yield line");
        }
    }

    [RelayCommand]
    private async Task MarkCompletedAsync()
    {
        if (_batch is null || !CanComplete)
        {
            return;
        }

        if (!Dialogs.Confirm("Mark this batch as completed? Remaining stages will be recorded as completed now. You can reopen it later.", "Complete batch"))
        {
            return;
        }

        await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
        {
            var batch = await db.Batches
                .Include(entity => entity.StageRecords)
                .FirstAsync(entity => entity.Id == _batchId);

            if (batch.Status is BatchStatus.Completed or BatchStatus.Cancelled)
            {
                return;
            }

            var now = DateTime.Now;
            var current = BatchProcess.CurrentStage(batch.StageRecords);
            var fromStage = current ?? BatchProcess.Stages[0];

            foreach (var stage in BatchProcess.Stages.Where(stage => (int)stage >= (int)fromStage))
            {
                var record = batch.StageRecords.FirstOrDefault(entry => entry.Stage == stage);
                if (record is null)
                {
                    batch.StageRecords.Add(new BatchStageRecord
                    {
                        Stage = stage,
                        StartedAt = now,
                        CompletedAt = now
                    });
                }
                else if (record.CompletedAt is null)
                {
                    if (record.StartedAt == default)
                    {
                        record.StartedAt = now;
                    }

                    record.CompletedAt = now;
                }
            }

            batch.Status = BatchStatus.Completed;
            batch.CompletedAt = now;
            _stageToSelect = BatchStage.Returned;
            await db.SaveChangesAsync();
        }

        await LoadCoreAsync(SelectedAnimal?.Id);
    }

    [RelayCommand]
    private async Task ReopenAsync()
    {
        if (_batch is null || !CanReopen)
        {
            return;
        }

        await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
        {
            var activeNumber = await db.Batches
                .Where(entity => entity.Status == BatchStatus.InProgress)
                .OrderBy(entity => entity.CreatedAt)
                .ThenBy(entity => entity.Id)
                .Select(entity => entity.BatchNumber)
                .FirstOrDefaultAsync();

            if (activeNumber is not null)
            {
                Dialogs.Error(
                    $"The line is busy with {activeNumber}. Complete that batch before reopening this one.",
                    "Could not reopen batch");
                return;
            }

            var batch = await db.Batches
                .Include(entity => entity.StageRecords)
                .FirstAsync(entity => entity.Id == _batchId);

            var now = DateTime.Now;
            var returned = batch.StageRecords.FirstOrDefault(record => record.Stage == BatchStage.Returned);
            if (returned is null)
            {
                batch.StageRecords.Add(new BatchStageRecord
                {
                    Stage = BatchStage.Returned,
                    StartedAt = now
                });
            }
            else
            {
                returned.CompletedAt = null;
            }

            batch.Status = BatchStatus.InProgress;
            batch.CompletedAt = null;
            _stageToSelect = BatchStage.Returned;
            await db.SaveChangesAsync();
        }

        await LoadCoreAsync(SelectedAnimal?.Id);
    }

    [RelayCommand]
    private void SelectStage(BatchStageStep? step)
    {
        if (step is not null)
        {
            SelectedStage = step;
            ShowStageDetails = true;
        }
    }

    [RelayCommand]
    private void ToggleStageDetails() => ShowStageDetails = !ShowStageDetails;

    [RelayCommand]
    private void ShowAnimalsTab()
    {
        AnimalsTabActive = true;
        YieldTabActive = false;
    }

    [RelayCommand]
    private void ShowYieldTab()
    {
        AnimalsTabActive = false;
        YieldTabActive = true;
    }

    partial void OnShowStageDetailsChanged(bool value) =>
        OnPropertyChanged(nameof(StageDetailsButtonText));

    [RelayCommand]
    private async Task StartBatchAsync()
    {
        var result = await AppServices.Workflow.StartBatchAsync(_batchId);
        if (!result.Success)
        {
            Dialogs.Error(result.Message, "Could not start batch");
            return;
        }

        _stageToSelect = null;
        await LoadCoreAsync(SelectedAnimal?.Id);
    }

    [RelayCommand]
    private async Task AdvanceStageAsync()
    {
        if (_batch is null)
        {
            return;
        }

        var stage = BatchProcess.CurrentStage(_batch.StageRecords);
        if (stage is null || _batch.Status != BatchStatus.InProgress)
        {
            return;
        }

        if (stage == BatchStage.Returned &&
            !Dialogs.Confirm("Mark this batch as returned to the owner and completed?", "Return to owner"))
        {
            return;
        }

        var result = await AppServices.Workflow.AdvanceStageAsync(_batchId);
        if (!result.Success)
        {
            Dialogs.Error(result.Message, "Could not move stage");
            return;
        }

        _stageToSelect = null;
        await LoadCoreAsync(SelectedAnimal?.Id);
    }

    [RelayCommand]
    private async Task BackStageAsync()
    {
        if (_batch is null)
        {
            return;
        }

        var current = BatchProcess.CurrentStage(_batch.StageRecords);
        if (current is null)
        {
            return;
        }

        var previous = BatchProcess.Previous(current.Value);
        if (previous is null)
        {
            return;
        }

        if (!Dialogs.Confirm(
                $"Move back to {Display.Stage(previous.Value)}? The {Display.Stage(current.Value)} record and its notes will be removed.",
                "Back one stage"))
        {
            return;
        }

        await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
        {
            var batch = await db.Batches
                .Include(entity => entity.StageRecords)
                .FirstAsync(entity => entity.Id == _batchId);

            var currentRecord = batch.StageRecords.FirstOrDefault(record => record.CompletedAt is null);
            if (currentRecord is null)
            {
                return;
            }

            db.BatchStageRecords.Remove(currentRecord);

            var previousRecord = batch.StageRecords.FirstOrDefault(record => record.Stage == previous.Value);
            if (previousRecord is not null)
            {
                previousRecord.CompletedAt = null;
            }
            else
            {
                batch.StageRecords.Add(new BatchStageRecord
                {
                    Stage = previous.Value,
                    StartedAt = DateTime.Now
                });
            }

            batch.Status = BatchStatus.InProgress;
            batch.CompletedAt = null;
            _stageToSelect = previous;
            await db.SaveChangesAsync();
        }

        await LoadCoreAsync(SelectedAnimal?.Id);
    }

    [RelayCommand]
    private async Task SaveStageNotesAsync()
    {
        if (SelectedStage?.RecordId is not int recordId)
        {
            return;
        }

        await using (var db = await AppServices.DbFactory.CreateDbContextAsync())
        {
            var record = await db.BatchStageRecords.FindAsync(recordId);
            if (record is null)
            {
                return;
            }

            record.Notes = string.IsNullOrWhiteSpace(StageNotes) ? null : StageNotes.Trim();
            await db.SaveChangesAsync();

            var live = _batch?.StageRecords.FirstOrDefault(entry => entry.Id == recordId);
            if (live is not null)
            {
                live.Notes = record.Notes;
            }
        }

        StageNotesMessage = "Stage notes saved.";
    }

    [RelayCommand]
    private void GenerateReport()
    {
        if (_batch is null)
        {
            return;
        }

        var dialog = new SaveFileDialog
        {
            Title = "Save batch record",
            Filter = "PDF document (*.pdf)|*.pdf",
            FileName = $"{_batch.BatchNumber}-batch-record.pdf",
            AddExtension = true,
            DefaultExt = ".pdf"
        };

        if (dialog.ShowDialog() != true)
        {
            return;
        }

        try
        {
            AppServices.Reports.GenerateBatchReport(_batch, dialog.FileName);
            Process.Start(new ProcessStartInfo(dialog.FileName) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not generate the batch record");
        }
    }

    partial void OnEditCutChanged(CutOption? value) => UpdateExpiryPreview();

    partial void OnEditStorageChanged(StorageOption? value) => UpdateExpiryPreview();

    partial void OnEditPackDateChanged(DateTime? value) => UpdateExpiryPreview();

    private void ResetLineEditor(string? preferredCut = null, StorageType? storage = null, DateTime? packDate = null)
    {
        _editingLineId = null;
        IsEditingLine = false;
        LineFormTitle = "Add yield line";
        LineValidation = string.Empty;
        EditCut = CutOptions.FirstOrDefault(option =>
                       string.Equals(option.Name, preferredCut, StringComparison.OrdinalIgnoreCase))
                   ?? CutOptions.FirstOrDefault();
        EditStorage = StorageOptions.FirstOrDefault(option => option.Value == (storage ?? StorageType.Fresh))
                      ?? StorageOptions.FirstOrDefault();
        EditPackDate = packDate?.Date ?? DefaultPackDate();
        EditWeight = string.Empty;
        EditPackages = 1;
        EditLineNotes = string.Empty;
        UpdateExpiryPreview();
    }

    private DateTime DefaultPackDate()
    {
        return DateTime.Today;
    }

    private void UpdateExpiryPreview()
    {
        if (EditPackDate is null || _batch is null)
        {
            ExpiryPreview = string.Empty;
            return;
        }

        var storage = EditStorage?.Value ?? StorageType.Fresh;
        var days = ShelfLifeCalculator.ResolveDays(
            storage,
            _batch.AnimalKindId,
            EditCut?.Name,
            _shelfRules);

        var expiry = EditPackDate.Value.Date.AddDays(days);
        ExpiryPreview = $"Expires {expiry:d MMM yyyy}  ·  {days} day{(days == 1 ? "" : "s")} {Display.Storage(storage).ToLowerInvariant()}";
    }

    private string FormatInput(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero).ToString("0.##", CultureInfo.CurrentCulture);

    private static bool TryParseDecimal(string? text, out decimal value) =>
        decimal.TryParse(text, NumberStyles.Number, CultureInfo.CurrentCulture, out value) ||
        decimal.TryParse(text, NumberStyles.Number, CultureInfo.InvariantCulture, out value);
}

public sealed class AnimalRow
{
    public int Id { get; init; }
    public int Sequence { get; init; }
    public string TagText { get; init; } = string.Empty;
    public string LiveText { get; init; } = string.Empty;
    public string CarcassText { get; init; } = string.Empty;
    public string YieldText { get; init; } = string.Empty;
    public string CutsText { get; init; } = string.Empty;
    public AnimalInspectionStatus InspectionStatus { get; init; }
    public string InspectionText { get; init; } = string.Empty;

    public static AnimalRow From(Animal animal)
    {
        var settings = AppServices.Settings;
        return new AnimalRow
        {
            Id = animal.Id,
            Sequence = animal.Sequence,
            TagText = string.IsNullOrWhiteSpace(animal.TagNumber)
                ? $"#{animal.Sequence}"
                : animal.TagNumber!,
            LiveText = settings.Weight(animal.LiveWeightKg, 1),
            CarcassText = animal.HotCarcassKg is null ? "—" : settings.Weight(animal.HotCarcassKg.Value, 1),
            YieldText = YieldCalculator.CarcassYield(animal) is { } yield ? $"{yield:0.0}%" : "—",
            CutsText = settings.Weight(YieldCalculator.CutWeight(animal), 1),
            InspectionStatus = animal.InspectionStatus,
            InspectionText = Display.Inspection(animal.InspectionStatus)
        };
    }
}

public sealed record InspectionOption(AnimalInspectionStatus Value, string Label);

public sealed record StageDetailRow(string Label, string Value);

public sealed partial class BatchStageStep : ObservableObject
{
    public BatchStage Stage { get; init; }
    public string Number { get; init; } = string.Empty;
    public string Title { get; init; } = string.Empty;
    public string State { get; init; } = string.Empty;
    public string StateText { get; init; } = string.Empty;
    public int? RecordId { get; init; }

    [ObservableProperty]
    private bool isSelected;
}

public sealed class YieldLineRow
{
    public int Id { get; init; }
    public string CutName { get; init; } = string.Empty;
    public decimal WeightKg { get; init; }
    public string WeightText { get; init; } = string.Empty;
    public string WeightInput { get; init; } = string.Empty;
    public int Packages { get; init; }
    public DateTime PackDate { get; init; }
    public string PackDateText { get; init; } = string.Empty;
    public StorageType StorageType { get; init; }
    public string StorageText { get; init; } = string.Empty;
    public string ExpiryText { get; init; } = string.Empty;
    public string StatusText { get; init; } = string.Empty;
    public string DaysText { get; init; } = string.Empty;
    public string Notes { get; init; } = string.Empty;

    public static YieldLineRow From(YieldLine line)
    {
        var today = DateTime.Today;
        var status = Display.ExpiryStatus(line.ExpiryDate, line.IsDisposed, today, out var days);
        var settings = AppServices.Settings;

        return new YieldLineRow
        {
            Id = line.Id,
            CutName = line.CutName,
            WeightKg = line.WeightKg,
            WeightText = settings.Weight(line.WeightKg, 1),
            WeightInput = settings.Display(line.WeightKg).ToString("0.##", CultureInfo.CurrentCulture),
            Packages = line.Packages,
            PackDate = line.PackDate.Date,
            PackDateText = line.PackDate.ToString("d MMM", CultureInfo.InvariantCulture),
            StorageType = line.StorageType,
            StorageText = Display.Storage(line.StorageType),
            ExpiryText = line.ExpiryDate.ToString("d MMM yy", CultureInfo.InvariantCulture),
            StatusText = status,
            DaysText = Display.DaysLeftText(days),
            Notes = line.Notes ?? string.Empty
        };
    }
}

public sealed record CutOption(string Name, decimal ExpectedYieldPct);

public sealed record StorageOption(StorageType Value, string Label);
