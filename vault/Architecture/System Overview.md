---
title: System Overview
area: architecture
status: current
updated: 2026-12-01
tags:
  - area/architecture
---

# System Overview

YieldTrack is a single-user WPF desktop application. The solution deliberately separates
pure domain logic from persistence and presentation so the same domain can later back an
Android companion.

## Stack

| Layer | Choice |
|---|---|
| Runtime | .NET 8 (`net8.0`; desktop target `net8.0-windows`) |
| UI | WPF, MVVM with CommunityToolkit.Mvvm 8.4.2 |
| Data access | EF Core 8.0.34 + SQLite (`Microsoft.EntityFrameworkCore.Sqlite`) |
| Charts | LiveChartsCore.SkiaSharpView.WPF 2.2.0 |
| PDF | QuestPDF 2026.9.2 (Community licence) |
| Tests | xUnit 2.5.3 |
| Typeface | Inter (SIL Open Font License), bundled in `Assets/Fonts` |

## Project layout

```text
src/YieldTrack.Core       pure domain: entities + calculations. No EF, no WPF.
src/YieldTrack.Data       EF Core DbContext, SQLite paths, seeding, schema upgrades.
src/YieldTrack.Desktop    WPF app: views, view models, services, themes, reports.
tests/YieldTrack.Tests    domain + upgrade tests.
```

Dependency direction:

```text
Core  ←  Data  ←  Desktop
  ↑         ↑
  └── Tests ┘        (Tests also link one Desktop file: Services/ThemeSchedule.cs)
```

- **Core** has zero package references, which keeps it reusable from Android.
- **Data** references Core and EF Core only.
- **Desktop** references Core and Data.
- **Tests** target `net8.0` (not Windows), so they reference Core/Data and `<Compile Include>`
  `ThemeSchedule.cs` directly instead of referencing the WPF project.

## Startup sequence

1. `App.OnStartup` opens `%TEMP%\yieldtrack-startup.log` and installs a UI exception
   handler that logs, shows a dialog, and keeps the app alive.
2. `AppServices.Initialize()` creates the database factory, settings, navigation, report,
   theme, and workflow services.
3. `DbSeeder.InitializeAsync` runs `Database.EnsureCreatedAsync`, then
   `DatabaseUpgrade.ApplyAsync`, then seeds reference data. See [[Data Model]].
4. Development switches are handled before the window opens: `--seed-demo`,
   `--report-test`, `--report-preview`.
5. Settings load from the `AppSettings` table, then the theme is initialized.
6. `MainViewModel` is created, `MainWindow` is shown, and the dashboard loads.
7. Optional `--page=<AppPage>` and `--batch=<id>` navigate after startup.

## MVVM and navigation

- Views are XAML; view models are plain classes deriving from `ObservableObject`.
- `CommunityToolkit.Mvvm` source generators create properties (`[ObservableProperty]`)
  and commands (`[RelayCommand]`).
- Every page view model implements `ILoadable.LoadAsync`; `MainViewModel` creates the
  view model, awaits `LoadAsync`, then assigns it to `CurrentViewModel`.
- `App.xaml` holds `DataTemplate` mappings from each view model type to its view. Adding
  a page means adding a view model, a view, and a template.
- `NavigationService` raises a `NavigationRequest`; `MainViewModel` handles it. Pages can
  open a batch detail without knowing about the shell.
- `AppPage` enum: Dashboard, Batches, BatchDetail, Owners, Expiration, Analytics, Settings.

## Services

| Service | Responsibility |
|---|---|
| `AppDbContextFactory` | Creates short-lived `AppDbContext` instances against the SQLite file |
| `AppSettingsService` | Loads/saves operation name, weight unit, theme settings; converts kg ↔ lb |
| `BatchWorkflowService` | Starts the next batch and advances stages; owns the queue rules |
| `ReportService` | Builds the per-batch PDF and PNG previews with QuestPDF |
| `ThemeService` | Swaps light/dark palettes, runs the 19:30–07:00 schedule, handles manual override |
| `NavigationService` | Carries page requests between view models |
| `AppServices` | Static composition root; created once at startup |

There is no DI container. `AppServices` is a deliberate simple service locator for a
single-window desktop app; it also means view models are hard to construct in isolation,
which is why tests stay at the domain/data level.

## Appearance and theme

- Palettes live in `Resources/Theme.Light.xaml` and `Resources/Theme.Dark.xaml`, merged
  through `Theme.xaml`.
- `ThemeSchedule` is pure logic: dark from **19:30** until **07:00** local time.
- `ThemeService` checks every 30 seconds, updates the merged palette, and raises `Changed`.
  A manual header toggle lasts until the next boundary unless automatic mode is off.
- Chart colors are read back from the active palette so LiveCharts matches the theme.
- The title bar uses `DwmSetWindowAttribute` for dark mode on supported Windows builds.

## Command-line switches

| Switch | Effect |
|---|---|
| `--seed-demo` | Loads sample owners/batches and exits (0 = loaded, 2 = already present) |
| `--report-test` | Generates `%TEMP%\yieldtrack-report-test.pdf` from the first batch and exits |
| `--report-preview` | Generates PNG pages under `%TEMP%\yieldtrack-preview-*` and exits |
| `--page=Analytics` | Opens a page after startup |
| `--batch=7` | Opens a batch detail page after startup |

## Error handling

- Startup failures show a message box and exit with code 1.
- UI-thread exceptions are logged and shown, then marked handled.
- The startup log is always `%TEMP%\yieldtrack-startup.log`; it is the first place to look
  when the window never appears.

## Related

- [[Data Model]]
- [[Batch Workflow]]
- [[Yield and Expiry]]
- [[Run and Test]]
- [[Agent Notes]]
