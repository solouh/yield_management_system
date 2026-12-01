---
title: Batch Workflow
area: architecture
status: current
updated: 2026-12-01
tags:
  - area/architecture
  - workflow
---

# Batch Workflow

A batch is one owner's delivery of one animal kind. It waits in a queue, then moves
through nine fixed stages while it owns the processing line.

## The nine stages

| # | Enum | UI label |
|---|---|---|
| 1 | `Pickup` | Pickup |
| 2 | `Arrival` | Arrival |
| 3 | `Monitor` | Monitor |
| 4 | `Slaughter` | Slaughter |
| 5 | `YieldHarvest` | Organ harvest |
| 6 | `Hanging` | Hanging |
| 7 | `CuttingPacking` | Cutting & packing |
| 8 | `Frozen` | Frozen |
| 9 | `Returned` | Returned |

The enum values are **persisted as integers**. The source comment is explicit: keep
existing numbers stable for future sync and owner portals. Add new stages at the end;
do not reorder.

`BatchProcess` in Core owns the pure helpers: `Next`, `Previous`, `CurrentStage`,
`LastRecordedStage`, `Elapsed`, `StepNumber`, and `SummarizeInspection`.

## Statuses

| Status | Meaning |
|---|---|
| `Queued` | registered, waiting for the line |
| `InProgress` | on the line; has one open stage |
| `Completed` | returned; line is free |
| `Cancelled` | reserved in the model; no cancel action is exposed today |

## Queue rules

- Order is **`CreatedAt`, then `Id`** — first come, first served.
- Only one batch may be `InProgress` at a time.
- A batch can start only if:
  1. it is `Queued`,
  2. no other batch is `InProgress`,
  3. it is the first queued batch.
- The dashboard's start button starts the head of the queue; the batch page can start
  the same batch only if it is still the head.

## Start behaviour

`BatchWorkflowService.StartBatchAsync`:

1. Loads the batch with its stage records.
2. Rejects an unknown batch, an already-running batch, or a non-queued batch.
3. Rejects if another batch is on the line (message names it).
4. Rejects if this batch is not first in the queue.
5. If an open stage exists, **resumes** it.
6. Otherwise starts the stage after the last recorded stage; a fresh batch starts at
   Pickup.
7. Sets status to `InProgress`, clears `CompletedAt`, saves.

This resume path matters after a restore or an upgrade: a batch can have history but no
open stage, and it continues from the next recorded stage.

## Advancing

`BatchWorkflowService.AdvanceStageAsync`:

1. Rejects unless the batch is `InProgress`.
2. Finds the single open stage record (`CompletedAt is null`).
3. Stamps `CompletedAt = now`.
4. If there is a next stage, opens it with `StartedAt = now`.
5. If the completed stage was `Returned`, sets `Completed`, sets `CompletedAt`, and frees
   the line.

Both dashboard and batch detail call this service, so the rules cannot drift between
screens.

## Timeline and timing

- Each stage record carries start/end timestamps; the UI shows current stage, time in
  stage, and full progress.
- `BatchProcess.Elapsed` returns `now - StartedAt` for an open stage, and clamps negative
  durations to zero.
- Stage notes are stored on the record.
- Inspection results live per animal (Pending, Passed, Segregated, DeadOnArrival), not on
  the stage record; the summary counts flagged animals.

## Legacy backfill

`BatchStageBackfill` gives batches created before process tracking a starter timeline:

- Pickup and Arrival are recorded at the received date/time (clamped to now).
- Completed batches get a closed Returned record at `CompletedAt`.
- An in-progress batch gets one open stage inferred from its data:
  - any frozen line → Frozen
  - any yield line → Cutting & packing
  - any carcass weight → Slaughter
  - otherwise → Monitor
- Earlier stages are not invented; the UI shows them as not recorded.

`DatabaseUpgrade` also forces a single active batch: the oldest stays on the line, the
rest return to the queue with history intact.

## Invariants to protect

1. At most one batch is `InProgress`.
2. At most one open stage record per batch.
3. At most one stage record per `(BatchId, Stage)`.
4. A completed batch has no open stage.
5. Queue order is deterministic (`CreatedAt`, `Id`).
6. Stage integers never change meaning.

## Where the code lives

| Concern | File |
|---|---|
| Stage order and helpers | `src/YieldTrack.Core/Services/BatchProcess.cs` |
| Stage enum/entity | `src/YieldTrack.Core/Entities/BatchStageRecord.cs` |
| Start/advance rules | `src/YieldTrack.Desktop/Services/BatchWorkflowService.cs` |
| Backfill and upgrade | `src/YieldTrack.Data/DatabaseUpgrade.cs` |
| Dashboard commands | `src/YieldTrack.Desktop/ViewModels/DashboardViewModel.cs` |
| Batch page commands | `src/YieldTrack.Desktop/ViewModels/BatchDetailViewModel.cs` |
| Labels | `src/YieldTrack.Desktop/Services/Display.cs` |

## Related

- [[Data Model]]
- [[Yield and Expiry]]
- [[Feature Map]]
