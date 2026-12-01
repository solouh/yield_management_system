using Microsoft.EntityFrameworkCore;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;

namespace YieldTrack.Data;

public static class SampleDataSeeder
{
    public static async Task<bool> LoadAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        const string markerOwner = "Green Valley Farm";
        if (await db.Owners.AnyAsync(owner => owner.Name == markerOwner, cancellationToken))
        {
            return false;
        }

        var kinds = await db.AnimalKinds
            .Include(kind => kind.CutTemplates.OrderBy(cut => cut.SortOrder))
            .OrderBy(kind => kind.SortOrder)
            .ToListAsync(cancellationToken);

        var rules = await db.ShelfLifeRules.AsNoTracking().ToListAsync(cancellationToken);
        var hog = kinds.FirstOrDefault(kind => kind.Name == "Hog") ?? throw new InvalidOperationException("Hog animal kind is missing.");
        var goat = kinds.FirstOrDefault(kind => kind.Name == "Goat") ?? throw new InvalidOperationException("Goat animal kind is missing.");

        var greenValley = new Owner { Name = markerOwner, Phone = "555-0134", Address = "14 Meadow Lane", Notes = "Weekly goat and hog drops." };
        var riverside = new Owner { Name = "Riverside Goats", Phone = "555-0177", Address = "8 River Road" };
        var hillcrest = new Owner { Name = "Hillcrest Ranch", Phone = "555-0192", Address = "220 Ridge Trail" };
        db.Owners.AddRange(greenValley, riverside, hillcrest);
        await db.SaveChangesAsync(cancellationToken);

        var random = new Random(20261128);
        var today = DateTime.Today;
        var plans = new (Owner Owner, AnimalKind Kind, int Head, int DaysAgo, BatchStatus Status, string? Notes)[]
        {
            (riverside, goat, 18, 38, BatchStatus.Completed, "Two pens, mixed ages."),
            (greenValley, goat, 12, 26, BatchStatus.Completed, null),
            (hillcrest, hog, 10, 17, BatchStatus.Completed, "Heavier hogs this run."),
            (greenValley, hog, 8, 9, BatchStatus.InProgress, null),
            (riverside, hog, 14, 4, BatchStatus.Queued, "Second load arriving Friday."),
            (hillcrest, goat, 16, 1, BatchStatus.Queued, null)
        };

        var existingNumbersByYear = new Dictionary<int, List<string>>();

        foreach (var plan in plans)
        {
            var received = today.AddDays(-plan.DaysAgo);
            var year = received.Year;
            if (!existingNumbersByYear.TryGetValue(year, out var existingNumbers))
            {
                existingNumbers = await db.Batches
                    .Where(batch => batch.BatchNumber.StartsWith($"B-{year}-"))
                    .Select(batch => batch.BatchNumber)
                    .ToListAsync(cancellationToken);
                existingNumbersByYear[year] = existingNumbers;
            }

            var number = BatchNumberGenerator.Next(year, existingNumbers);
            existingNumbers.Add(number);

            var batch = new Batch
            {
                BatchNumber = number,
                Owner = plan.Owner,
                AnimalKind = plan.Kind,
                ReceivedDate = received,
                HeadCount = plan.Head,
                Status = plan.Status,
                Notes = plan.Notes,
                CreatedAt = received.AddHours(7),
                CompletedAt = plan.Status == BatchStatus.Completed ? received.AddDays(3).AddHours(9) : null
            };

            for (var index = 1; index <= plan.Head; index++)
            {
                var live = plan.Kind.Id == hog.Id
                    ? 108m + random.Next(0, 28)
                    : 32m + random.Next(0, 16);

                var animal = new Animal
                {
                    Batch = batch,
                    Sequence = index,
                    TagNumber = $"{(plan.Kind.Id == hog.Id ? "H" : "G")}-{index:D3}",
                    LiveWeightKg = live,
                    SlaughterDate = plan.Status == BatchStatus.Queued ? null : received
                };

                if (plan.Status != BatchStatus.Queued)
                {
                    var ratio = plan.Kind.Id == hog.Id
                        ? 0.78m + (decimal)random.NextDouble() * 0.04m
                        : 0.47m + (decimal)random.NextDouble() * 0.06m;
                    var carcass = Math.Round(live * ratio, 1, MidpointRounding.AwayFromZero);
                    animal.HotCarcassKg = carcass;

                    var targets = plan.Kind.CutTemplates
                        .Where(cut => cut.IsActive)
                        .OrderBy(cut => cut.SortOrder)
                        .Select(cut => new
                        {
                            Cut = cut,
                            Weight = carcass * (cut.ExpectedYieldPct / 100m) *
                                     (0.9m + (decimal)random.NextDouble() * 0.2m)
                        })
                        .ToList();

                    var targetTotal = carcass * 0.95m;
                    var rawTotal = targets.Sum(item => item.Weight);
                    var scale = rawTotal > 0 ? targetTotal / rawTotal : 1m;
                    var packedDate = received.AddDays(1);

                    for (var cutIndex = 0; cutIndex < targets.Count; cutIndex++)
                    {
                        var item = targets[cutIndex];
                        var weight = cutIndex == targets.Count - 1
                            ? Math.Round(targetTotal - animal.YieldLines.Sum(line => line.WeightKg), 2)
                            : Math.Round(item.Weight * scale, 2, MidpointRounding.AwayFromZero);

                        if (weight <= 0)
                        {
                            continue;
                        }

                        var storage = random.Next(0, 100) switch
                        {
                            < 72 => StorageType.Fresh,
                            < 90 => StorageType.Frozen,
                            _ => StorageType.Cured
                        };

                        var expiry = ShelfLifeCalculator.CalculateExpiry(
                            packedDate,
                            storage,
                            plan.Kind.Id,
                            item.Cut.Name,
                            rules);

                        animal.YieldLines.Add(new YieldLine
                        {
                            Batch = batch,
                            Animal = animal,
                            CutName = item.Cut.Name,
                            WeightKg = weight,
                            Packages = Math.Max(1, (int)Math.Round(weight / 2.5m, MidpointRounding.AwayFromZero)),
                            PackDate = packedDate,
                            StorageType = storage,
                            ExpiryDate = expiry,
                            IsDisposed = expiry < today.AddDays(-21) && random.Next(0, 2) == 0
                        });
                    }
                }

                batch.Animals.Add(animal);
            }

            AddDemoStages(batch, plan.Status, received);
            db.Batches.Add(batch);
        }

        await db.SaveChangesAsync(cancellationToken);

        var operationSetting = await db.AppSettings.FindAsync([DbSeeder.OperationNameKey], cancellationToken);
        if (operationSetting is not null &&
            string.Equals(operationSetting.Value, "My Abattoir", StringComparison.OrdinalIgnoreCase))
        {
            operationSetting.Value = "Hillcrest Custom Meats";
        }

        var demoSetting = await db.AppSettings.FindAsync([DbSeeder.DemoLoadedKey], cancellationToken);
        if (demoSetting is null)
        {
            db.AppSettings.Add(new AppSetting { Key = DbSeeder.DemoLoadedKey, Value = "1" });
        }

        await db.SaveChangesAsync(cancellationToken);

        return true;
    }

    private static void AddDemoStages(Batch batch, BatchStatus status, DateTime received)
    {
        if (status == BatchStatus.Queued)
        {
            return;
        }

        var pickup = received.AddHours(6);
        var arrival = received.AddHours(7);
        var monitor = received.AddHours(7.5);
        var slaughter = received.AddHours(8);
        var organHarvest = received.AddHours(9);
        var hangingStart = received.AddHours(9.5);
        var hangingEnd = received.AddHours(14);
        var cutting = received.AddDays(1).AddHours(8);
        var frozen = received.AddDays(1).AddHours(12);
        var returned = batch.CompletedAt ?? received.AddDays(2).AddHours(9);

        void Add(BatchStage stage, DateTime started, DateTime? completed) =>
            batch.StageRecords.Add(new BatchStageRecord
            {
                Stage = stage,
                StartedAt = started,
                CompletedAt = completed
            });

        Add(BatchStage.Pickup, pickup, pickup);
        Add(BatchStage.Arrival, arrival, arrival);
        Add(BatchStage.Monitor, monitor, monitor.AddMinutes(45));
        Add(BatchStage.Slaughter, slaughter, slaughter.AddHours(1));
        Add(BatchStage.YieldHarvest, organHarvest, organHarvest.AddHours(1));
        Add(BatchStage.Hanging, hangingStart, hangingEnd);

        if (batch.Animals.SelectMany(animal => animal.YieldLines).Any(line => line.StorageType == StorageType.Frozen))
        {
            Add(BatchStage.CuttingPacking, cutting, cutting.AddHours(3));
            if (status == BatchStatus.Completed)
            {
                Add(BatchStage.Frozen, frozen, frozen.AddHours(4));
                Add(BatchStage.Returned, returned.AddMinutes(-30), returned);
            }
            else
            {
                Add(BatchStage.Frozen, frozen, null);
            }

            return;
        }

        Add(BatchStage.CuttingPacking, cutting, status == BatchStatus.Completed ? cutting.AddHours(3) : null);

        if (status == BatchStatus.Completed)
        {
            Add(BatchStage.Frozen, frozen, frozen.AddHours(4));
            Add(BatchStage.Returned, returned.AddMinutes(-30), returned);
        }
    }
}
