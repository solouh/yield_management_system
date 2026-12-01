using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;

namespace YieldTrack.Tests;

public class BatchProcessTests
{
    [Fact]
    public void StageOrder_MatchesTheSlaughterFlow()
    {
        Assert.Equal(
            new[]
            {
                BatchStage.Pickup,
                BatchStage.Arrival,
                BatchStage.Monitor,
                BatchStage.Slaughter,
                BatchStage.YieldHarvest,
                BatchStage.Hanging,
                BatchStage.CuttingPacking,
                BatchStage.Frozen,
                BatchStage.Returned
            },
            BatchProcess.Stages);
    }

    [Fact]
    public void NextAndPrevious_StopAtTheEnds()
    {
        Assert.Equal(BatchStage.Arrival, BatchProcess.Next(BatchStage.Pickup));
        Assert.Equal(BatchStage.Frozen, BatchProcess.Next(BatchStage.CuttingPacking));
        Assert.Null(BatchProcess.Next(BatchStage.Returned));
        Assert.Equal(BatchStage.Hanging, BatchProcess.Previous(BatchStage.CuttingPacking));
        Assert.Null(BatchProcess.Previous(BatchStage.Pickup));
    }

    [Fact]
    public void CurrentStage_IsTheOpenRecord()
    {
        var records = new[]
        {
            new BatchStageRecord { Stage = BatchStage.Pickup, CompletedAt = DateTime.Now },
            new BatchStageRecord { Stage = BatchStage.Arrival, CompletedAt = DateTime.Now },
            new BatchStageRecord { Stage = BatchStage.Monitor, CompletedAt = DateTime.Now },
            new BatchStageRecord { Stage = BatchStage.Slaughter, StartedAt = DateTime.Now }
        };

        Assert.Equal(BatchStage.Slaughter, BatchProcess.CurrentStage(records));
        Assert.Equal(BatchStage.Slaughter, BatchProcess.LastRecordedStage(records));
    }

    [Fact]
    public void CurrentStage_IsNullWhenEverythingIsCompleted()
    {
        var records = new[]
        {
            new BatchStageRecord { Stage = BatchStage.Pickup, CompletedAt = DateTime.Now },
            new BatchStageRecord { Stage = BatchStage.Returned, CompletedAt = DateTime.Now }
        };

        Assert.Null(BatchProcess.CurrentStage(records));
        Assert.Equal(BatchStage.Returned, BatchProcess.LastRecordedStage(records));
    }

    [Fact]
    public void Elapsed_UsesNowForAnOpenStage()
    {
        var started = new DateTime(2026, 11, 29, 10, 0, 0);
        var record = new BatchStageRecord { Stage = BatchStage.Hanging, StartedAt = started };

        Assert.Equal(TimeSpan.FromHours(4), BatchProcess.Elapsed(record, started.AddHours(4)));
    }

    [Fact]
    public void Elapsed_UsesCompletionForAClosedStage()
    {
        var started = new DateTime(2026, 11, 29, 10, 0, 0);
        var record = new BatchStageRecord
        {
            Stage = BatchStage.Hanging,
            StartedAt = started,
            CompletedAt = started.AddHours(6)
        };

        Assert.Equal(TimeSpan.FromHours(6), BatchProcess.Elapsed(record, started.AddDays(2)));
    }

    [Fact]
    public void InspectionSummary_CountsFlaggedAnimals()
    {
        var animals = new[]
        {
            new Animal { InspectionStatus = AnimalInspectionStatus.Passed },
            new Animal { InspectionStatus = AnimalInspectionStatus.Passed },
            new Animal { InspectionStatus = AnimalInspectionStatus.Segregated },
            new Animal { InspectionStatus = AnimalInspectionStatus.DeadOnArrival },
            new Animal { InspectionStatus = AnimalInspectionStatus.Pending }
        };

        var summary = BatchProcess.SummarizeInspection(animals);

        Assert.Equal(5, summary.Total);
        Assert.Equal(2, summary.Passed);
        Assert.Equal(1, summary.Segregated);
        Assert.Equal(1, summary.DeadOnArrival);
        Assert.Equal(1, summary.Pending);
        Assert.Equal(2, summary.Flagged);
    }
}
