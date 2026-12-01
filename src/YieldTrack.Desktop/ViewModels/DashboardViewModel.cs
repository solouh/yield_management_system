using System.Collections.ObjectModel;
using System.Globalization;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class DashboardViewModel : ObservableObject, ILoadable
{
    private int? _currentBatchId;
    private int? _nextQueuedBatchId;
    private BatchStage? _currentStage;

    [ObservableProperty]
    private ActiveBatchView? currentBatch;

    [ObservableProperty]
    private bool isBusy;

    [ObservableProperty]
    private string overviewText = "Line free";

    [ObservableProperty]
    private string queueSummaryText = "First come, first served.";

    [ObservableProperty]
    private string startNextBatchText = "Start next batch";

    [ObservableProperty]
    private string advanceStageText = "Complete stage";

    [ObservableProperty]
    private string expiringCountText = "0 lines";

    [ObservableProperty]
    private bool canAdvanceStage;

    [ObservableProperty]
    private bool canStartNextBatch;

    public string TodayText => DateTime.Today.ToString("dddd, d MMMM yyyy");
    public AppSettingsService Settings => AppServices.Settings;

    public ObservableCollection<DashboardStageStep> StageSteps { get; } = [];
    public ObservableCollection<QueueRow> Queue { get; } = [];
    public ObservableCollection<CompletedBatchRow> RecentCompleted { get; } = [];
    public ObservableCollection<ExpiringRow> ExpiringSoon { get; } = [];

    public bool HasCurrentBatch => CurrentBatch is not null;
    public bool HasQueue => Queue.Count > 0;
    public bool HasRecentCompleted => RecentCompleted.Count > 0;
    public bool HasExpiringSoon => ExpiringSoon.Count > 0;
    public string QueueTitle => Queue.Count switch
    {
        0 => "0 waiting",
        1 => "1 waiting",
        _ => $"{Queue.Count} waiting"
    };

    public async Task LoadAsync()
    {
        IsBusy = true;
        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();
            var today = DateTime.Today;

            var active = await db.Batches
                .AsNoTracking()
                .Include(batch => batch.Owner)
                .Include(batch => batch.AnimalKind)
                .Include(batch => batch.StageRecords)
                .Where(batch => batch.Status == BatchStatus.InProgress)
                .OrderBy(batch => batch.CreatedAt)
                .ThenBy(batch => batch.Id)
                .FirstOrDefaultAsync();

            var queued = await db.Batches
                .AsNoTracking()
                .Include(batch => batch.Owner)
                .Include(batch => batch.AnimalKind)
                .Include(batch => batch.StageRecords)
                .Where(batch => batch.Status == BatchStatus.Queued)
                .OrderBy(batch => batch.CreatedAt)
                .ThenBy(batch => batch.Id)
                .ToListAsync();

            var completed = await db.Batches
                .AsNoTracking()
                .Include(batch => batch.Owner)
                .Include(batch => batch.AnimalKind)
                .Where(batch => batch.Status == BatchStatus.Completed)
                .OrderByDescending(batch => batch.CompletedAt ?? batch.ReceivedDate)
                .ThenByDescending(batch => batch.Id)
                .Take(5)
                .ToListAsync();

            var attention = await db.YieldLines
                .AsNoTracking()
                .Include(line => line.Batch).ThenInclude(batch => batch.Owner)
                .Include(line => line.Batch).ThenInclude(batch => batch.AnimalKind)
                .Where(line => !line.IsDisposed && line.ExpiryDate <= today.AddDays(7))
                .OrderBy(line => line.ExpiryDate)
                .ToListAsync();

            _currentBatchId = active?.Id;
            _currentStage = active is null ? null : BatchProcess.CurrentStage(active.StageRecords);
            CurrentBatch = active is null ? null : ActiveBatchView.From(active, today);

            StageSteps.Clear();
            if (active is not null)
            {
                BuildStageSteps(active);
            }

            Queue.Clear();
            var position = 1;
            foreach (var batch in queued)
            {
                Queue.Add(QueueRow.From(batch, position++));
            }

            _nextQueuedBatchId = queued.FirstOrDefault()?.Id;
            CanStartNextBatch = active is null && _nextQueuedBatchId is not null;
            StartNextBatchText = queued.FirstOrDefault() is { } next
                ? $"Start {next.BatchNumber}"
                : "Start next batch";

            RecentCompleted.Clear();
            foreach (var batch in completed)
            {
                RecentCompleted.Add(CompletedBatchRow.From(batch, today));
            }

            ExpiringSoon.Clear();
            foreach (var line in attention.Take(5))
            {
                ExpiringSoon.Add(ExpiringRow.From(line, today));
            }

            CanAdvanceStage = active is not null && _currentStage is not null;
            AdvanceStageText = active is null || _currentStage is null
                ? "Complete stage"
                : NextStageActionText(_currentStage.Value);

            ExpiringCountText = attention.Count == 1
                ? "1 line needs attention"
                : $"{attention.Count:N0} lines need attention";

            QueueSummaryText = "First come, first served.";

            OverviewText = active is not null
                ? $"{active.BatchNumber} on the line · {Queue.Count} waiting"
                : Queue.Count > 0
                    ? $"Line free · {Queue.Count} waiting"
                    : "Line free · no batches in the queue";

            OnPropertyChanged(nameof(HasCurrentBatch));
            OnPropertyChanged(nameof(HasQueue));
            OnPropertyChanged(nameof(HasRecentCompleted));
            OnPropertyChanged(nameof(HasExpiringSoon));
            OnPropertyChanged(nameof(QueueTitle));
        }
        finally
        {
            IsBusy = false;
        }
    }

    private void BuildStageSteps(Batch batch)
    {
        var records = batch.StageRecords.ToDictionary(record => record.Stage);
        var current = BatchProcess.CurrentStage(batch.StageRecords);

        for (var index = 0; index < BatchProcess.Stages.Count; index++)
        {
            var stage = BatchProcess.Stages[index];
            records.TryGetValue(stage, out var record);

            var state = record?.CompletedAt is not null
                ? "Completed"
                : record is not null
                    ? "Current"
                    : current is not null && (int)stage < (int)current.Value
                        ? "Missing"
                        : "Upcoming";

            StageSteps.Add(new DashboardStageStep
            {
                Number = (index + 1).ToString(CultureInfo.InvariantCulture),
                Title = Display.Stage(stage),
                State = state,
                StateText = state switch
                {
                    "Completed" => "Done",
                    "Current" => "Now",
                    "Missing" => "Not recorded",
                    _ => string.Empty
                }
            });
        }
    }

    [RelayCommand]
    private async Task RefreshAsync() => await LoadAsync();

    [RelayCommand]
    private async Task AdvanceStageAsync()
    {
        if (_currentBatchId is not int batchId || _currentStage is null)
        {
            return;
        }

        if (_currentStage == BatchStage.Returned &&
            !Dialogs.Confirm(
                "Mark this batch as returned to the owner and close it? The next batch in the queue will be ready to start.",
                "Return to owner"))
        {
            return;
        }

        var result = await AppServices.Workflow.AdvanceStageAsync(batchId);
        if (!result.Success)
        {
            Dialogs.Error(result.Message, "Could not move stage");
            return;
        }

        await LoadAsync();
    }

    [RelayCommand]
    private async Task StartNextBatchAsync()
    {
        if (_nextQueuedBatchId is not int batchId)
        {
            return;
        }

        var result = await AppServices.Workflow.StartBatchAsync(batchId);
        if (!result.Success)
        {
            Dialogs.Error(result.Message, "Could not start batch");
            return;
        }

        await LoadAsync();
    }

    [RelayCommand]
    private void OpenCurrentBatch()
    {
        if (_currentBatchId is int batchId)
        {
            AppServices.Navigation.OpenBatch(batchId);
        }
    }

    [RelayCommand]
    private void OpenBatch(int batchId) => AppServices.Navigation.OpenBatch(batchId);

    [RelayCommand]
    private void GoBatches() => AppServices.Navigation.Go(AppPage.Batches);

    [RelayCommand]
    private void GoExpiration() => AppServices.Navigation.Go(AppPage.Expiration);

    private static string NextStageActionText(BatchStage current)
    {
        var next = BatchProcess.Next(current);
        return next switch
        {
            null => "Complete return & close batch",
            BatchStage.Returned => $"Finish {Display.Stage(current)} → Return to owner",
            _ => $"Finish {Display.Stage(current)} → Start {Display.Stage(next.Value)}"
        };
    }

    private static string DurationText(TimeSpan? elapsed)
    {
        if (elapsed is null)
        {
            return "just started";
        }

        if (elapsed.Value.TotalDays >= 1)
        {
            return $"{(int)elapsed.Value.TotalDays}d {elapsed.Value.Hours}h";
        }

        if (elapsed.Value.TotalHours >= 1)
        {
            return $"{(int)elapsed.Value.TotalHours}h {elapsed.Value.Minutes}m";
        }

        return $"{Math.Max(1, elapsed.Value.Minutes)}m";
    }

    public sealed class ActiveBatchView
    {
        public required int BatchId { get; init; }
        public required string BatchNumber { get; init; }
        public required string OwnerName { get; init; }
        public required string Subtitle { get; init; }
        public required string MetaText { get; init; }
        public required string StageTitle { get; init; }
        public required string StageMeta { get; init; }
        public required string StageSinceText { get; init; }
        public required string NextStageText { get; init; }
        public required int StepNumber { get; init; }
        public required int StageCount { get; init; }

        public static ActiveBatchView From(Batch batch, DateTime today)
        {
            var current = BatchProcess.CurrentStage(batch.StageRecords);
            var currentRecord = current is null
                ? null
                : batch.StageRecords.First(record => record.Stage == current.Value);
            var next = current is null ? null : BatchProcess.Next(current.Value);
            var step = current is null ? 0 : BatchProcess.StepNumber(current.Value);
            var elapsed = currentRecord is null ? null : BatchProcess.Elapsed(currentRecord, DateTime.Now);

            return new ActiveBatchView
            {
                BatchId = batch.Id,
                BatchNumber = batch.BatchNumber,
                OwnerName = batch.Owner.Name,
                Subtitle = $"{batch.Owner.Name} · {batch.AnimalKind.Name} · {batch.HeadCount} head",
                MetaText = $"Received {batch.ReceivedDate:d MMM yyyy}",
                StageTitle = current is null ? "Waiting" : Display.Stage(current.Value),
                StageMeta = current is null
                    ? "No stage recorded"
                    : $"Stage {step} of {BatchProcess.Stages.Count} · {DurationText(elapsed)} in this stage",
                StageSinceText = currentRecord is null
                    ? string.Empty
                    : currentRecord.StartedAt.Date == today
                        ? $"Since {currentRecord.StartedAt:HH:mm}"
                        : $"Since {currentRecord.StartedAt:d MMM, HH:mm}",
                NextStageText = next switch
                {
                    null => "This is the final step. Completing it returns the batch and frees the line.",
                    BatchStage.Returned => "Next: return the batch to its owner.",
                    _ => $"Next: {Display.Stage(next.Value)}"
                },
                StepNumber = step,
                StageCount = BatchProcess.Stages.Count
            };
        }
    }

    public sealed class QueueRow
    {
        public required int BatchId { get; init; }
        public required int Position { get; init; }
        public required string PositionText { get; init; }
        public required string BatchNumber { get; init; }
        public required string Subtitle { get; init; }
        public required string WaitingText { get; init; }
        public required string StateText { get; init; }
        public required bool IsNext { get; init; }

        public static QueueRow From(Batch batch, int position)
        {
            var pausedAt = BatchProcess.CurrentStage(batch.StageRecords);

            return new QueueRow
            {
                BatchId = batch.Id,
                Position = position,
                PositionText = position.ToString(CultureInfo.InvariantCulture),
                BatchNumber = batch.BatchNumber,
                Subtitle = $"{batch.Owner.Name} · {batch.AnimalKind.Name} · {batch.HeadCount} head",
                WaitingText = $"Queued {batch.CreatedAt:d MMM}",
                StateText = pausedAt is null ? "Waiting" : $"Paused at {Display.Stage(pausedAt.Value)}",
                IsNext = position == 1
            };
        }
    }

    public sealed class CompletedBatchRow
    {
        public required int BatchId { get; init; }
        public required string BatchNumber { get; init; }
        public required string Subtitle { get; init; }
        public required string CompletedText { get; init; }
        public required string HeadText { get; init; }

        public static CompletedBatchRow From(Batch batch, DateTime today)
        {
            var completed = batch.CompletedAt;
            var completedText = completed is null
                ? "Completed"
                : completed.Value.Date == today
                    ? $"Completed {completed.Value:HH:mm}"
                    : $"Completed {completed.Value:d MMM}";

            return new CompletedBatchRow
            {
                BatchId = batch.Id,
                BatchNumber = batch.BatchNumber,
                Subtitle = $"{batch.Owner.Name} · {batch.AnimalKind.Name}",
                CompletedText = completedText,
                HeadText = $"{batch.HeadCount} head"
            };
        }
    }

    public sealed class ExpiringRow
    {
        public required int BatchId { get; init; }
        public required string CutName { get; init; }
        public required string Subtitle { get; init; }
        public required string WeightText { get; init; }
        public required string DaysText { get; init; }
        public required string StatusText { get; init; }

        public static ExpiringRow From(YieldLine line, DateTime today)
        {
            var days = (line.ExpiryDate.Date - today).Days;
            var status = days < 0 ? "Expired" : days <= 7 ? "Due soon" : "OK";

            return new ExpiringRow
            {
                BatchId = line.BatchId,
                CutName = line.CutName,
                Subtitle = $"{line.Batch.Owner.Name} · {line.Batch.BatchNumber}",
                WeightText = AppServices.Settings.Weight(line.WeightKg, 1),
                DaysText = days < 0 ? $"{-days}d overdue" : days == 0 ? "Today" : $"in {days}d",
                StatusText = status
            };
        }
    }
}

public sealed class DashboardStageStep
{
    public required string Number { get; init; }
    public required string Title { get; init; }
    public required string State { get; init; }
    public required string StateText { get; init; }
}
