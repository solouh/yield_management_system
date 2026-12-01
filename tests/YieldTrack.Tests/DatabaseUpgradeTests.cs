using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Data;

namespace YieldTrack.Tests;

public class DatabaseUpgradeTests
{
    [Fact]
    public async Task Upgrade_AddsStageTrackingAndBackfillsLegacyBatches()
    {
        var path = Path.Combine(Path.GetTempPath(), $"yieldtrack-upgrade-{Guid.NewGuid():N}.db");

        try
        {
            await using (var connection = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={path}"))
            {
                await connection.OpenAsync();
                await using var command = connection.CreateCommand();
                command.CommandText = LegacySchema + LegacyRows;
                await command.ExecuteNonQueryAsync();
            }

            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlite($"Data Source={path}")
                .Options;

            await using (var db = new AppDbContext(options))
            {
                await DatabaseUpgrade.ApplyAsync(db);
                await DatabaseUpgrade.ApplyAsync(db);
            }

            await using (var db = new AppDbContext(options))
            {
                var batch = await db.Batches
                    .Include(entity => entity.StageRecords)
                    .FirstAsync(entity => entity.Id == 1);

                Assert.Equal(3, batch.StageRecords.Count);
                Assert.Contains(batch.StageRecords, record =>
                    record.Stage == BatchStage.Pickup && record.CompletedAt is not null);
                Assert.Contains(batch.StageRecords, record =>
                    record.Stage == BatchStage.Arrival && record.CompletedAt is not null);
                Assert.Contains(batch.StageRecords, record =>
                    record.Stage == BatchStage.Frozen && record.CompletedAt is null);

                var animal = await db.Animals.FirstAsync(entity => entity.Id == 1);
                Assert.Equal(AnimalInspectionStatus.Pending, animal.InspectionStatus);
                Assert.Null(animal.InspectionNotes);
            }
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
    }

    private const string LegacySchema =
        """
        CREATE TABLE "Batches" (
            "Id" INTEGER NOT NULL CONSTRAINT "PK_Batches" PRIMARY KEY AUTOINCREMENT,
            "BatchNumber" TEXT NOT NULL,
            "OwnerId" INTEGER NOT NULL,
            "AnimalKindId" INTEGER NOT NULL,
            "ReceivedDate" TEXT NOT NULL,
            "HeadCount" INTEGER NOT NULL,
            "Status" INTEGER NOT NULL,
            "Notes" TEXT NULL,
            "CreatedAt" TEXT NOT NULL,
            "CompletedAt" TEXT NULL
        );

        CREATE TABLE "Animals" (
            "Id" INTEGER NOT NULL CONSTRAINT "PK_Animals" PRIMARY KEY AUTOINCREMENT,
            "BatchId" INTEGER NOT NULL,
            "Sequence" INTEGER NOT NULL,
            "TagNumber" TEXT NULL,
            "LiveWeightKg" REAL NOT NULL,
            "HotCarcassKg" REAL NULL,
            "SlaughterDate" TEXT NULL,
            "Notes" TEXT NULL
        );

        CREATE TABLE "YieldLines" (
            "Id" INTEGER NOT NULL CONSTRAINT "PK_YieldLines" PRIMARY KEY AUTOINCREMENT,
            "BatchId" INTEGER NOT NULL,
            "AnimalId" INTEGER NOT NULL,
            "CutName" TEXT NOT NULL,
            "WeightKg" REAL NOT NULL,
            "Packages" INTEGER NOT NULL,
            "PackDate" TEXT NOT NULL,
            "StorageType" INTEGER NOT NULL,
            "ExpiryDate" TEXT NOT NULL,
            "IsDisposed" INTEGER NOT NULL,
            "Notes" TEXT NULL
        );
        """;

    private const string LegacyRows =
        """
        INSERT INTO "Batches" ("Id", "BatchNumber", "OwnerId", "AnimalKindId", "ReceivedDate", "HeadCount", "Status", "Notes", "CreatedAt", "CompletedAt")
        VALUES (1, 'B-2026-0001', 1, 1, '2026-11-20 00:00:00', 10, 1, NULL, '2026-11-20 07:00:00', NULL);

        INSERT INTO "Animals" ("Id", "BatchId", "Sequence", "TagNumber", "LiveWeightKg", "HotCarcassKg", "SlaughterDate", "Notes")
        VALUES (1, 1, 1, 'H-001', 110.0, 80.0, '2026-11-20 00:00:00', NULL);

        INSERT INTO "YieldLines" ("Id", "BatchId", "AnimalId", "CutName", "WeightKg", "Packages", "PackDate", "StorageType", "ExpiryDate", "IsDisposed", "Notes")
        VALUES (1, 1, 1, 'Ham', 20.0, 4, '2026-11-21 00:00:00', 1, '2027-05-20 00:00:00', 0, NULL);
        """;
}
