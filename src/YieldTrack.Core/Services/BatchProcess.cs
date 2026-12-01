using YieldTrack.Core.Entities;

namespace YieldTrack.Core.Services;

/// <summary>Pure stage-order, timing and inspection helpers.</summary>
public static class BatchProcess
{
    public static IReadOnlyList<BatchStage> Stages { get; } =
        Enum.GetValues<BatchStage>().OrderBy(stage => (int)stage).ToArray();

    public static BatchStage? Next(BatchStage stage)
    {
        var index = IndexOf(stage);
        return index >= 0 && index < Stages.Count - 1 ? Stages[index + 1] : null;
    }

    public static BatchStage? Previous(BatchStage stage)
    {
        var index = IndexOf(stage);
        return index > 0 ? Stages[index - 1] : null;
    }

    /// <summary>The one stage that has been started but not completed.</summary>
    public static BatchStage? CurrentStage(IEnumerable<BatchStageRecord> records) =>
        records
            .Where(record => record.CompletedAt is null)
            .OrderBy(record => (int)record.Stage)
            .Select(record => (BatchStage?)record.Stage)
            .FirstOrDefault();

    /// <summary>The furthest stage that has any record, completed or open.</summary>
    public static BatchStage? LastRecordedStage(IEnumerable<BatchStageRecord> records) =>
        records
            .OrderByDescending(record => (int)record.Stage)
            .Select(record => (BatchStage?)record.Stage)
            .FirstOrDefault();

    public static TimeSpan? Elapsed(BatchStageRecord record, DateTime now)
    {
        if (record.CompletedAt is null && record.StartedAt == default)
        {
            return null;
        }

        var end = record.CompletedAt ?? now;
        var elapsed = end - record.StartedAt;
        return elapsed < TimeSpan.Zero ? TimeSpan.Zero : elapsed;
    }

    public static InspectionSummary SummarizeInspection(IEnumerable<Animal> animals)
    {
        var counts = new Dictionary<AnimalInspectionStatus, int>();
        var total = 0;

        foreach (var animal in animals)
        {
            total++;
            counts[animal.InspectionStatus] = counts.GetValueOrDefault(animal.InspectionStatus) + 1;
        }

        return new InspectionSummary(
            total,
            counts.GetValueOrDefault(AnimalInspectionStatus.Passed),
            counts.GetValueOrDefault(AnimalInspectionStatus.Segregated),
            counts.GetValueOrDefault(AnimalInspectionStatus.DeadOnArrival),
            counts.GetValueOrDefault(AnimalInspectionStatus.Pending));
    }

    private static int IndexOf(BatchStage stage)
    {
        for (var index = 0; index < Stages.Count; index++)
        {
            if (Stages[index] == stage)
            {
                return index;
            }
        }

        return -1;
    }

    public static int StepNumber(BatchStage stage) => IndexOf(stage) + 1;
}

public readonly record struct InspectionSummary(
    int Total,
    int Passed,
    int Segregated,
    int DeadOnArrival,
    int Pending)
{
    public int Flagged => Segregated + DeadOnArrival;
}
