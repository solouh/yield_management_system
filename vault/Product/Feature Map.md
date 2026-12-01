---
title: Feature Map
area: product
status: current
updated: 2026-12-01
tags:
  - area/product
  - features
---

# Feature Map

Every user-facing capability and the code that implements it. Views are XAML; each view
is bound to the matching view model through a `DataTemplate` in `App.xaml`.

## Workspaces

### Dashboard

**`src/YieldTrack.Desktop/Views/DashboardView.xaml`** ·
`ViewModels/DashboardViewModel.cs`

- Batch currently on the line, with owner, kind, head count and elapsed stage time.
- Nine-step progress indicator and the next-stage action.
- Start the next queued batch when the line is free.
- Waiting queue with positions.
- Five most recent completed batches.
- Expiry alerts for non-disposed lines expiring within 7 days.

Start/advance calls `BatchWorkflowService`; nothing is changed directly from the view
model.

### Batches

**`Views/BatchesView.xaml`** · `ViewModels/BatchesViewModel.cs`

- Register a batch: owner, animal kind, received date, head count, notes.
- Automatic batch number `B-YYYY-NNNN` from `BatchNumberGenerator`.
- Queue list with status, kind, owner and position.
- Search and status filtering.
- Open a batch detail page.

### Batch detail

**`Views/BatchDetailView.xaml`** · `ViewModels/BatchDetailViewModel.cs` (largest view model,
~1,400 lines)

- Header summary: owner, kind, received date, status, head count.
- Live/carcass/cut totals, packages, carcass yield, cut yield, waste.
- Process timeline with per-stage start/end and notes; advance stage.
- Animal roster: tag, live weight, hot carcass, slaughter date, inspection status and
  notes.
- Yield-line editor: cut, weight, packages, storage, pack date, expiry preview.
- Expiry status per line; report generation/printing.
- Validation messages for animals and lines.

### Owners

**`Views/OwnersView.xaml`** · `ViewModels/OwnersViewModel.cs`

- Producer registry: name, phone, address, notes.
- Add and edit owners.
- Batch counts (cancelled excluded) and per-owner batch history.
- Open a batch from the history.

### Expiry

**`Views/ExpiryView.xaml`** · `ViewModels/ExpiryViewModel.cs`

- Stock grouped into expired, due within 7 days, due within 30 days, active and disposed.
- Search and storage-type filter.
- Mark a line disposed / restore it.
- Weight and lot summaries per bucket.
- Status labels from `Display.ExpiryStatus`.

### Analytics

**`Views/AnalyticsView.xaml`** · `ViewModels/AnalyticsViewModel.cs`

- Period and animal-kind filters.
- Head processed, average carcass yield, average cut yield, waste.
- Owner performance chart and per-batch yield trend (LiveCharts2).
- CSV export.
- Cancelled batches excluded.

### Settings

**`Views/SettingsView.xaml`** · `ViewModels/SettingsViewModel.cs`

| Section | What it controls |
|---|---|
| Appearance | Light/dark theme, automatic 19:30–07:00 schedule, navigation rail |
| Operation | Operation name, weight unit (kg/lb) |
| Animal kinds & cuts | Kinds, cut templates, expected yield percentages |
| Shelf life | Rules per storage/kind/cut, active flag |
| Data & backups | Backup, restore, load sample data, clear operational data |

Settings are stored in the `AppSettings` table; see [[Data Model]].

## Cross-cutting features

| Feature | Implementation |
|---|---|
| Batch PDF record | `Services/ReportService.cs` (QuestPDF), includes summary, process, animals and lines |
| Report preview | `--report-preview` renders PNG pages |
| Dark mode schedule | `Services/ThemeSchedule.cs` + `ThemeService.cs` |
| Collapsible navigation | `MainViewModel.IsNavCollapsed`, `Ctrl+B` binding in `MainWindow` |
| Weight units | `AppSettingsService` + `Core/Services/WeightUnits.cs` |
| CSV export | `AnalyticsViewModel` |
| Demo data | `Data/SampleDataSeeder.cs`; marker owner `Green Valley Farm` |
| Startup log | `App.xaml.cs` → `%TEMP%\yieldtrack-startup.log` |
| Sample/seed data | `Data/DbSeeder.cs` seeds Hog, Goat, cut templates, shelf rules, settings |

## Page wiring

1. `AppPage` enum in `Services/NavigationService.cs`.
2. `MainViewModel.NavItems` adds the sidebar entry.
3. `MainViewModel.NavigateAsync` creates the view model and calls `LoadAsync`.
4. View model implements `ILoadable`.
5. View exists under `Views/`.
6. `App.xaml` maps view model type → view.

See [[Agent Notes]] for the step-by-step recipe.

## Related

- [[System Overview]]
- [[Batch Workflow]]
- [[Yield and Expiry]]
- [[Roadmap]]
