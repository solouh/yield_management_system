---
title: Decisions
area: working
status: current
updated: 2026-12-01
tags:
  - area/working
  - decisions
---

# Decisions

A lightweight decision log. Each entry records what was chosen, why, and what it costs.
Entries marked **inferred** were reconstructed from code or the README, not from a
written decision record.

| # | Decision | Why | Consequence |
|---|---|---|---|
| D1 | Local-first SQLite, no server | Single slaughterhouse, one PC, unreliable network; data ownership | No multi-device access until sync is built |
| D2 | Split Core / Data / Desktop | Keep yield, expiry and numbering logic free of EF and WPF | Android can reuse Core; tests can run without Windows UI |
| D3 | One active batch, strict first-come-first-served | The floor processes one batch at a time; queue fairness matters to owners | Starting out of order is rejected; upgrade repairs old data |
| D4 | Nine fixed stages stored as integers | Traceability and future sync need stable stage identities | Never reorder or renumber; append only |
| D5 | Expiry fixed when a yield line is saved | The printed label must keep the date that was valid at packing time | Rule edits do not rewrite history |
| D6 | Store kilograms; convert for display only | One canonical unit avoids drift between views and reports | Unit change affects display/new entry, not stored data |
| D7 | `EnsureCreated` + hand-written additive upgrades before v1 | Fast iteration without a migration pipeline | Every schema change needs an idempotent `DatabaseUpgrade` step; move to migrations post-v1 |
| D8 | WPF + CommunityToolkit.Mvvm | Small desktop team, native Windows, minimal ceremony | View models use source-generated properties/commands; no DI container |
| D9 | QuestPDF for batch records, LiveCharts2 for analytics | Print-ready PDF and native charts without a reporting server | Two UI-oriented NuGet dependencies; chart packages produce NU1701 warnings |
| D10 | Dark from 19:30 to 07:00 local time | Matches night-shift work; automatic but overridable | Uses the PC clock; manual override ends at the next boundary |
| D11 | Store decimals as `double` in SQLite | SQLite has no decimal type; avoids provider-specific mapping | Binary floating point; domain rounds outputs to 2 dp |
| D12 | Static `AppServices` service locator | Simple for one window and a handful of services | Harder to unit test view models in isolation; tests stay at domain/data level |
| D13 | Application name, unit and theme stored in `AppSettings` table | Survive restarts without config files; backup carries settings | Settings are part of the database backup/restore |

## Reasoning notes

### D3 — why both service and upgrade enforce one active batch

The rule protects the physical line, not just the UI. `BatchWorkflowService` blocks a
second start, and `DatabaseUpgrade.EnforceSingleActiveBatchAsync` repairs databases that
already contain more than one in-progress batch. There is no database constraint, so any
new code path that sets `Status` must go through the service.

### D5 — why rule edits are not retroactive

Traceability beats convenience: an inspector or owner should see the expiry that was
assigned when the cut was packed. The UI previews the new rule when adding a line; the
saved date is final.

### D7 — what "additive" means

`DatabaseUpgrade` only creates missing tables/columns/indexes and backfills data. It does
not drop or rename anything. If a change needs a destructive migration, that is the
signal to adopt EF migrations.

### D11 — precision boundary

Weights are practical values (one decimal place in the UI). Percentages are rounded in
the domain. If exact decimal storage becomes a requirement, change the converters and
plan a data migration.

## How to add an entry

Append a row with the next `D#`, then add a short reasoning note if the tradeoff is not
obvious. Date the change in [[Changelog]]. Mark anything reconstructed
from code as **inferred**.

## Related

- [[System Overview]]
- [[Data Model]]
- [[Roadmap]]
