# YieldTrack

Desktop yield and traceability system for a custom slaughterhouse. Track incoming
batches of hogs and goats by owner, record live and carcass weights, log packed
cuts with automatic expiry dates, and review yield performance by owner and batch.

Built for Windows with WPF on .NET 8. Data stays local in SQLite.

## What it does

- **Owners** — producer registry with contact details and complete batch history.
- **Batch queue** — register each customer's batch with owner, animal kind, received
  date, head count and an automatic number (for example `B-2026-0007`). Batches wait
  first come, first served; only one batch can be on the line, and only the first in
  the queue can start.
- **Operations dashboard** — the batch on the line with its current stage, time in
  stage, full nine-step progress and the next-stage action. It also shows the waiting
  queue, recent returns and stock expiry alerts.
- **Batch progress** — every batch moves through pickup, arrival, monitor inspection,
  slaughter, organ harvest, hanging, cutting & packing, freezing and return, with
  timestamps, stage notes, per-animal inspection results and a clickable timeline.
- **Yield workspace** — per-animal live weight, hot carcass weight, cut lines,
  package counts, storage type and pack date. Yield %, cut yield % and waste are
  calculated automatically.
- **Expiry control** — expiry dates are calculated from configurable shelf-life
  rules (fresh, frozen, cured, optionally overridden by animal kind or cut). Stock
  is grouped into expired, due within 7 days, in stock and disposed.
- **Collapsible navigation** — a dark side rail with every workspace, which can
  collapse to an icon-only bar to give the page more room (or press Ctrl+B).
- **Night-shift dark mode** — the workspace turns dark automatically at 19:30 and
  back to light at 07:00, based on the PC clock. The sidebar button switches themes
  immediately, and Settings can turn the automatic schedule off.
- **Analytics** — head processed, average carcass/cut yield, waste, owner
  performance and per-batch yield charts, with CSV export.
- **Batch records** — a printable PDF record per batch, including owner, summary,
  every animal and every yield line.
- **Settings** — appearance/theme schedule, animal kinds, cut templates and expected
  yields, shelf-life rules, weight units (kg/lb), database backup/restore, sample
  data and clear-data tools.

## Run it

Requirements: Windows 10/11 and the .NET 8 SDK (or Desktop Runtime for a published
build).

```bat
run.cmd
```

Or from a terminal:

```bat
dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj
```

The app creates `%LOCALAPPDATA%\YieldTrack\yieldtrack.db` on first launch and seeds
the Hog and Goat reference data.

To explore with demo owners, batches and yield records, use
**Settings → Load sample data**, or run the one-off command:

```bat
dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj -- --seed-demo
```

## Tests

```bat
dotnet test
```

The domain tests cover yield math, shelf-life rule precedence, batch numbering and
weight-unit conversion.

## Project layout

```text
src/YieldTrack.Core       domain entities and calculations (no UI, Android-ready)
src/YieldTrack.Data       EF Core + SQLite, reference seeding and demo data
src/YieldTrack.Desktop    WPF application (MVVM)
tests/YieldTrack.Tests    domain unit tests
```

The Core project has no WPF or EF dependency, so a future Android companion can
reuse the same yield, expiry and numbering logic.

## Data and backups

- Database: `%LOCALAPPDATA%\YieldTrack\yieldtrack.db`
- SQLite WAL files live beside it while the app is running.
- Use **Settings → Backup database** for a consistent single-file backup.
- **Restore database** replaces the current database; restart YieldTrack afterwards.
- The app is intentionally a single-user, single-PC desktop tool for v1.

## Notes

- New batches join the queue. Starting the first queued batch opens its Pickup stage;
  from there each stage advances from the dashboard or the batch page. Returning the
  batch frees the line for the next queue entry.
- If an older database has more than one batch in progress, the oldest stays on the
  line and the rest return to the queue with their stage history intact. They resume
  from their last open stage when their turn comes.
- Weights are stored in kilograms. Switching to pounds changes displays and new
  entries after restarting the app.
- Expiry dates are recalculated when a yield line is saved from the rules active
  at that moment; editing a shelf-life rule does not rewrite historical expiry dates.
- The app switches between light and dark at 19:30 and 07:00 local time. A manual
  switch from the header lasts until the next scheduled change unless automatic
  dark mode is turned off in Settings.
- Batch records are generated with QuestPDF and opened in the default PDF viewer,
  where they can be printed. Reports always use the light palette and include the
  recorded process history.
- Existing batches are given a starter timeline when process tracking is introduced:
  pickup and arrival from the creation/received date, plus the current stage their
  data suggests. Earlier stages are not invented and show as "not recorded".
- PDF, charting and UI packages: QuestPDF, LiveCharts2 and CommunityToolkit.Mvvm.
- The interface uses the Inter typeface (SIL Open Font License); the license is in
  `src/YieldTrack.Desktop/Assets/Fonts`.

## Roadmap

- Android companion app (shared Core; local-network or cloud sync)
- Owner portal (Supabase) showing live batch stages and history
- Multi-user accounts and audit trails
- Optional label printing and barcode scanning
- Migration-based schema upgrades after v1
