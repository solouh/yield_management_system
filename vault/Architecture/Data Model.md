---
title: Data Model
area: architecture
status: current
updated: 2026-12-01
tags:
  - area/architecture
  - data
---

# Data Model

Nine tables, all mapped in `src/YieldTrack.Data/AppDbContext.cs`. Entities live in
`src/YieldTrack.Core/Entities`.

```mermaid
erDiagram
    OWNER ||--o{ BATCH : places
    ANIMAL_KIND ||--o{ BATCH : classifies
    ANIMAL_KIND ||--o{ CUT_TEMPLATE : defines
    BATCH ||--o{ ANIMAL : contains
    BATCH ||--o{ YIELD_LINE : owns
    ANIMAL ||--o{ YIELD_LINE : yields
    BATCH ||--o{ BATCH_STAGE_RECORD : logs
    ANIMAL_KIND o|--o{ SHELF_LIFE_RULE : scopes
```

`AppSetting` is standalone key/value data.

## Tables

### Owners

| Column | Notes |
|---|---|
| `Id` | PK |
| `Name` | required, max 120, indexed |
| `Phone` | max 40 |
| `Address` | max 240 |
| `Notes` | max 1000 |
| `CreatedAt` | local time |

### AnimalKinds

| Column | Notes |
|---|---|
| `Id` | PK |
| `Name` | required, max 60, unique |
| `SortOrder` | display order |
| `IsActive` | hide without deleting |

Seed data creates **Hog** and **Goat**.

### CutTemplates

Expected cut yields per animal kind.

| Column | Notes |
|---|---|
| `Id` | PK |
| `AnimalKindId` | FK → AnimalKinds, cascade delete |
| `Name` | max 80; unique together with kind |
| `ExpectedYieldPct` | decimal, stored as double |
| `SortOrder` | display order |
| `IsActive` | hide without deleting |

Seeded hog cuts: Ham 23%, Loin 18%, Belly 14%, Shoulder 19%, Ribs 8%, Jowl 3%,
Trotters 4%, Offal 6%, Trim 3%.

Seeded goat cuts: Leg 27%, Shoulder 20%, Loin 15%, Ribs 9%, Neck 7%, Breast 8%,
Offal 8%, Trim 4%.

### Batches

| Column | Notes |
|---|---|
| `Id` | PK |
| `BatchNumber` | required, max 30, unique; format `B-YYYY-NNNN` |
| `OwnerId` | FK → Owners, **restrict** delete |
| `AnimalKindId` | FK → AnimalKinds, **restrict** delete |
| `ReceivedDate` | indexed |
| `HeadCount` | expected animals |
| `Status` | Queued / InProgress / Completed / Cancelled |
| `Notes` | free text |
| `CreatedAt` | drives queue order |
| `CompletedAt` | set when the returned stage closes |

Queue order is `CreatedAt`, then `Id`.

### Animals

| Column | Notes |
|---|---|
| `Id` | PK |
| `BatchId` | FK → Batches, cascade delete |
| `Sequence` | 1-based animal number inside the batch |
| `TagNumber` | max 40 |
| `LiveWeightKg` | decimal, stored as double |
| `HotCarcassKg` | nullable decimal |
| `SlaughterDate` | nullable |
| `InspectionStatus` | Pending / Passed / Segregated / DeadOnArrival |
| `InspectionNotes` | max 500 |
| `Notes` | free text |

Index: `(BatchId, Sequence)`.

### YieldLines

One packed cut line, tied to both a batch and an animal.

| Column | Notes |
|---|---|
| `Id` | PK |
| `BatchId` | FK → Batches, cascade delete |
| `AnimalId` | FK → Animals, cascade delete, indexed |
| `CutName` | required, max 80 |
| `WeightKg` | decimal, stored as double |
| `Packages` | integer package count |
| `PackDate` | date only in practice |
| `StorageType` | Fresh / Frozen / Cured |
| `ExpiryDate` | indexed; calculated when saved |
| `IsDisposed` | removes the line from active stock |
| `Notes` | free text |

### BatchStageRecords

| Column | Notes |
|---|---|
| `Id` | PK |
| `BatchId` | FK → Batches, cascade delete |
| `Stage` | integer enum, see [[Batch Workflow]] |
| `StartedAt` | local time |
| `CompletedAt` | null while the stage is open |
| `Notes` | max 1000 |

Unique index: `(BatchId, Stage)` — one record per stage per batch.

### ShelfLifeRules

| Column | Notes |
|---|---|
| `Id` | PK |
| `AnimalKindId` | nullable FK → AnimalKinds, **set null** on delete |
| `CutName` | nullable, max 80 |
| `StorageType` | Fresh / Frozen / Cured |
| `Days` | shelf life |
| `IsActive` | inactive rules are ignored |

Seeded rules: fresh 7, frozen 180, cured 30, plus fresh Offal 3 and fresh Trim 4.
Resolution order is documented in [[Yield and Expiry]].

### AppSettings

| Column | Notes |
|---|---|
| `Key` | PK, max 80 |
| `Value` | max 2000 |

Known keys: `operation.name`, `weight.unit`, `theme.auto`, `theme.manual`,
`demo.loaded`.

## SQLite specifics

- **Decimals are stored as `double`** through explicit value converters in
  `AppDbContext`. SQLite has no decimal type. The domain rounds percentages to two
  decimal places, but stored weights go through binary floating point.
- **DateTimes are stored as TEXT** by the EF Core SQLite provider.
- **No EF migrations yet.** `DbSeeder` calls `EnsureCreatedAsync`, which does nothing to an
  existing schema. Schema changes for existing databases are applied by hand in
  `DatabaseUpgrade.ApplyAsync`:
  - creates `BatchStageRecords` when missing,
  - adds `Animals.InspectionStatus` and `Animals.InspectionNotes`,
  - creates the unique stage index,
  - backfills stage history for legacy batches,
  - returns extra in-progress batches to the queue.
- The upgrade is idempotent and wrapped in a transaction.
- **Database path:** `%LOCALAPPDATA%\YieldTrack\yieldtrack.db`. The `YIELDTRACK_DB`
  environment variable overrides the file path — useful for sandboxing a session.
- The README mentions WAL sidecars. No explicit `journal_mode` pragma exists in the code;
  the backup flow runs `PRAGMA wal_checkpoint(TRUNCATE)` and deletes `-wal` / `-shm`
  files, so treat the WAL detail as something to verify rather than a guaranteed setting.
- Tests create throwaway databases under the temp folder and delete them afterwards.

## Database tools in Settings

- **Backup** — checkpoints, then copies the database to a chosen file.
- **Restore** — copies a backup over the live file, clears SQLite pools, and deletes
  sidecars. The app must be restarted afterwards.
- **Load sample data** — idempotent; detects the marker owner `Green Valley Farm`.
- **Clear operational data** — deletes yield lines, animals, batches and owners, then
  clears the demo marker. Reference data and settings stay.

## Related

- [[System Overview]]
- [[Batch Workflow]]
- [[Yield and Expiry]]
- [[Run and Test]]
