using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Data;

namespace YieldTrack.Desktop.Services;

/// <summary>
/// Owns the two transitions that decide what happens on the floor:
/// starting the first batch in the queue, and completing its current stage.
/// Both the dashboard and the batch page use this so the rule cannot drift.
/// </summary>
public sealed class BatchWorkflowService
{
    private readonly IDbContextFactory<AppDbContext> _factory;

    public BatchWorkflowService(IDbContextFactory<AppDbContext> factory)
    {
        _factory = factory;
    }

    public async Task<WorkflowResult> StartBatchAsync(int batchId)
    {
        await using var db = await _factory.CreateDbContextAsync();

        var batch = await db.Batches
            .Include(entity => entity.StageRecords)
            .FirstOrDefaultAsync(entity => entity.Id == batchId);

        if (batch is null)
        {
            return WorkflowResult.Fail("This batch could not be found.");
        }

        if (batch.Status == BatchStatus.InProgress)
        {
            return WorkflowResult.Fail($"{batch.BatchNumber} is already in process.");
        }

        if (batch.Status != BatchStatus.Queued)
        {
            return WorkflowResult.Fail($"{batch.BatchNumber} is not waiting in the queue.");
        }

        var activeNumber = await db.Batches
            .Where(entity => entity.Status == BatchStatus.InProgress)
            .OrderBy(entity => entity.CreatedAt)
            .ThenBy(entity => entity.Id)
            .Select(entity => entity.BatchNumber)
            .FirstOrDefaultAsync();

        if (activeNumber is not null)
        {
            return WorkflowResult.Fail(
                $"The line is busy with {activeNumber}. Return that batch before starting another.");
        }

        var head = await db.Batches
            .Where(entity => entity.Status == BatchStatus.Queued)
            .OrderBy(entity => entity.CreatedAt)
            .ThenBy(entity => entity.Id)
            .Select(entity => new { entity.Id, entity.BatchNumber })
            .FirstOrDefaultAsync();

        if (head is null || head.Id != batch.Id)
        {
            var firstName = head?.BatchNumber ?? "another batch";
            return WorkflowResult.Fail(
                $"{firstName} is first in the queue. The batches are processed first come, first served.");
        }

        var now = DateTime.Now;
        var current = BatchProcess.CurrentStage(batch.StageRecords);
        var resumed = current is not null;

        if (current is null)
        {
            var last = BatchProcess.LastRecordedStage(batch.StageRecords);
            var start = last is null ? BatchStage.Pickup : BatchProcess.Next(last.Value);

            if (start is null)
            {
                return WorkflowResult.Fail(
                    $"{batch.BatchNumber} has no remaining stages. Reopen it or create a new batch.");
            }

            batch.StageRecords.Add(new BatchStageRecord
            {
                Stage = start.Value,
                StartedAt = now
            });
            current = start;
        }

        batch.Status = BatchStatus.InProgress;
        batch.CompletedAt = null;
        await db.SaveChangesAsync();

        var verb = resumed ? "resumed" : "started";
        return WorkflowResult.Ok(
            $"{batch.BatchNumber} {verb} at {Display.Stage(current.Value)}.");
    }

    public async Task<WorkflowResult> AdvanceStageAsync(int batchId)
    {
        await using var db = await _factory.CreateDbContextAsync();

        var batch = await db.Batches
            .Include(entity => entity.StageRecords)
            .FirstOrDefaultAsync(entity => entity.Id == batchId);

        if (batch is null)
        {
            return WorkflowResult.Fail("This batch could not be found.");
        }

        if (batch.Status != BatchStatus.InProgress)
        {
            return WorkflowResult.Fail("Only the batch on the line can move to the next stage.");
        }

        var currentRecord = batch.StageRecords
            .Where(record => record.CompletedAt is null)
            .OrderBy(record => (int)record.Stage)
            .FirstOrDefault();

        if (currentRecord is null)
        {
            return WorkflowResult.Fail("No stage is currently open for this batch.");
        }

        var now = DateTime.Now;
        var completedStage = currentRecord.Stage;
        currentRecord.CompletedAt = now;

        var next = BatchProcess.Next(completedStage);
        if (next is null)
        {
            batch.Status = BatchStatus.Completed;
            batch.CompletedAt = now;
            await db.SaveChangesAsync();

            return WorkflowResult.Ok(
                $"{batch.BatchNumber} is returned and closed. The line is free.");
        }

        batch.StageRecords.Add(new BatchStageRecord
        {
            Stage = next.Value,
            StartedAt = now
        });

        await db.SaveChangesAsync();

        return WorkflowResult.Ok(
            $"{Display.Stage(completedStage)} complete. {batch.BatchNumber} started {Display.Stage(next.Value)}.");
    }
}

public sealed record WorkflowResult(bool Success, string Message)
{
    public static WorkflowResult Ok(string message) => new(true, message);

    public static WorkflowResult Fail(string message) => new(false, message);
}
