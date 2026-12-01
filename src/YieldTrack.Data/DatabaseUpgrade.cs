using System.Data;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;

namespace YieldTrack.Data;

/// <summary>
/// EnsureCreated does not alter an existing database, so this applies the
/// additive schema changes for process tracking and backfills old batches.
/// </summary>
public static class DatabaseUpgrade
{
    public static async Task ApplyAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        if (!await TableExistsAsync(db, "BatchStageRecords", cancellationToken))
        {
            await db.Database.ExecuteSqlRawAsync(
                """
                CREATE TABLE "BatchStageRecords" (
                    "Id" INTEGER NOT NULL CONSTRAINT "PK_BatchStageRecords" PRIMARY KEY AUTOINCREMENT,
                    "BatchId" INTEGER NOT NULL,
                    "Stage" INTEGER NOT NULL,
                    "StartedAt" TEXT NOT NULL,
                    "CompletedAt" TEXT NULL,
                    "Notes" TEXT NULL,
                    CONSTRAINT "FK_BatchStageRecords_Batches_BatchId"
                        FOREIGN KEY ("BatchId") REFERENCES "Batches" ("Id") ON DELETE CASCADE
                );
                """,
                cancellationToken);
        }

        var animalColumns = await ColumnNamesAsync(db, "Animals", cancellationToken);
        if (!animalColumns.Contains("InspectionStatus"))
        {
            await db.Database.ExecuteSqlRawAsync(
                """ALTER TABLE "Animals" ADD COLUMN "InspectionStatus" INTEGER NOT NULL DEFAULT 0;""",
                cancellationToken);
        }

        if (!animalColumns.Contains("InspectionNotes"))
        {
            await db.Database.ExecuteSqlRawAsync(
                """ALTER TABLE "Animals" ADD COLUMN "InspectionNotes" TEXT NULL;""",
                cancellationToken);
        }

        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_BatchStageRecords_BatchId_Stage"
                ON "BatchStageRecords" ("BatchId", "Stage");
            """,
            cancellationToken);

        await BatchStageBackfill.ApplyAsync(db, cancellationToken);
        await EnforceSingleActiveBatchAsync(db, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

    /// <summary>
    /// The floor processes one batch at a time. Older data may contain more than
    /// one open batch; keep the earliest one running and return the rest to the
    /// queue. Their stage history is left intact so they resume where they stopped.
    /// </summary>
    private static async Task EnforceSingleActiveBatchAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        var active = await db.Batches
            .Where(batch => batch.Status == BatchStatus.InProgress)
            .OrderBy(batch => batch.CreatedAt)
            .ThenBy(batch => batch.Id)
            .ToListAsync(cancellationToken);

        if (active.Count <= 1)
        {
            return;
        }

        foreach (var batch in active.Skip(1))
        {
            batch.Status = BatchStatus.Queued;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static async Task<bool> TableExistsAsync(AppDbContext db, string table, CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        var wasClosed = connection.State == ConnectionState.Closed;
        if (wasClosed)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = $name;";
            var parameter = command.CreateParameter();
            parameter.ParameterName = "$name";
            parameter.Value = table;
            command.Parameters.Add(parameter);
            var result = await command.ExecuteScalarAsync(cancellationToken);
            return Convert.ToInt32(result) > 0;
        }
        finally
        {
            if (wasClosed)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task<HashSet<string>> ColumnNamesAsync(AppDbContext db, string table, CancellationToken cancellationToken)
    {
        var columns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var connection = db.Database.GetDbConnection();
        var wasClosed = connection.State == ConnectionState.Closed;
        if (wasClosed)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = $"PRAGMA table_info(\"{table}\");";
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                columns.Add(reader.GetString(1));
            }
        }
        finally
        {
            if (wasClosed)
            {
                await connection.CloseAsync();
            }
        }

        return columns;
    }
}

/// <summary>
/// Gives batches created before process tracking a starter timeline:
/// pickup and arrival recorded, plus the stage their current data suggests.
/// </summary>
public static class BatchStageBackfill
{
    public static async Task ApplyAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        var now = DateTime.Now;
        var batches = await db.Batches
            .Include(batch => batch.StageRecords)
            .Include(batch => batch.Animals).ThenInclude(animal => animal.YieldLines)
            .Where(batch => batch.StageRecords.Count == 0 &&
                            (batch.Status == BatchStatus.Completed || batch.Status == BatchStatus.InProgress))
            .ToListAsync(cancellationToken);

        foreach (var batch in batches)
        {
            var anchor = batch.CreatedAt == default ? batch.ReceivedDate.Date.AddHours(7) : batch.CreatedAt;
            var arrival = batch.ReceivedDate.Date.Add(anchor.TimeOfDay);
            if (arrival > now)
            {
                arrival = now;
            }

            batch.StageRecords.Add(new BatchStageRecord
            {
                Stage = BatchStage.Pickup,
                StartedAt = arrival,
                CompletedAt = arrival
            });

            batch.StageRecords.Add(new BatchStageRecord
            {
                Stage = BatchStage.Arrival,
                StartedAt = arrival,
                CompletedAt = arrival
            });

            if (batch.Status == BatchStatus.Completed)
            {
                var completed = batch.CompletedAt ?? arrival;
                batch.StageRecords.Add(new BatchStageRecord
                {
                    Stage = BatchStage.Returned,
                    StartedAt = completed,
                    CompletedAt = completed
                });
                continue;
            }

            var lines = batch.Animals.SelectMany(animal => animal.YieldLines).ToList();
            var current = lines.Any(line => line.StorageType == StorageType.Frozen)
                ? BatchStage.Frozen
                : lines.Count > 0
                    ? BatchStage.CuttingPacking
                    : batch.Animals.Any(animal => animal.HotCarcassKg is > 0)
                        ? BatchStage.Slaughter
                        : BatchStage.Monitor;

            var currentStart = current switch
            {
                BatchStage.Monitor => arrival,
                BatchStage.Slaughter => batch.Animals
                    .Where(animal => animal.SlaughterDate is not null)
                    .Select(animal => animal.SlaughterDate!.Value.Date.AddHours(8))
                    .DefaultIfEmpty(arrival)
                    .Max(),
                BatchStage.CuttingPacking or BatchStage.Frozen => lines.Count > 0
                    ? lines.Max(line => line.PackDate).Date.AddHours(8)
                    : now,
                _ => now
            };

            if (currentStart > now)
            {
                currentStart = now;
            }

            batch.StageRecords.Add(new BatchStageRecord
            {
                Stage = current,
                StartedAt = currentStart
            });
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
