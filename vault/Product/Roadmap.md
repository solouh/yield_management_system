---
title: Roadmap
area: product
status: current
updated: 2026-12-01
tags:
  - area/product
  - roadmap
---

# Roadmap

## Shipped in v1

- Owner registry and batch history.
- First-come, first-served queue with one active batch.
- Nine-stage process tracking with timestamps, notes and inspection results.
- Per-animal live/carcass weights and cut yield lines.
- Automatic expiry dates from configurable shelf-life rules.
- Expiry workspace with dispose/restore.
- Dashboard, analytics and CSV export.
- Printable per-batch PDF records.
- Settings: appearance, units, animal kinds, cut templates, shelf rules, backups,
  sample data and clear-data tools.

## Planned (from the README)

| Item | Shape of the work |
|---|---|
| Android companion | Reuse `YieldTrack.Core`; add local storage and sync with the desktop |
| Owner portal | Supabase-backed read model showing live batch stages and history |
| Multi-user accounts + audit trails | Identity, roles, and an append-only action log |
| Label printing + barcode scanning | Pack labels, scanner input, lookup by barcode |
| Migration-based schema upgrades | Replace the hand-written pre-v1 upgrade path |

These are intentions, not scheduled commitments.

## Open technical questions

1. **EF migrations.** `EnsureCreated` + `DatabaseUpgrade` works while the schema is
   stable, but every change needs a hand-written idempotent upgrade. Moving to EF
   migrations is the README's post-v1 plan. Decide this before the next persisted field.
2. **Decimal precision.** Decimals are stored as `double` through a converter. Fine for
   weights at this scale, but revisit if reporting or external systems need exact
   decimal round-trips.
3. **`Cancelled` status.** The enum and display paths exist, but no UI action sets it.
   Either expose a cancel flow or remove it.
4. **WAL claim.** The README mentions WAL sidecars; the code has no explicit
   `journal_mode` setting, only checkpoint/cleanup around backup and restore. Confirm
   the actual journal mode.
5. **Single-active-batch enforcement.** It is enforced in `BatchWorkflowService` and
   repaired during upgrade, but there is no database constraint. Acceptable for a
   single-user app; revisit for sync or multi-user.
6. **Test coverage shape.** 43 tests cover domain math, stage rules, theme schedule,
   batch numbering, unit conversion and one upgrade path. There are no UI or
   view-model tests, and no end-to-end test of the WPF shell.
7. **Repository not connected.** `solouh/yield_management_system` exists on GitHub but is
   empty, and this folder is not a git clone. History currently lives in file timestamps
   and this vault.

## Suggested order (proposal)

1. Connect this folder to the existing empty GitHub repo and commit the v1 baseline
   (decide first whether `vault/` should be tracked).
2. Decide migrations vs `DatabaseUpgrade` before the next schema change.
3. Define the sync contract (stage integers, timestamps, IDs) before Android or the
   portal.
4. Build the owner portal read model.
5. Android companion.
6. Accounts and audit trails.
7. Labels and barcode scanning.

This order is a recommendation, not a decision. Record any actual decision in
[[Decisions]].

## Related

- [[Feature Map]]
- [[Decisions]]
- [[Changelog]]
