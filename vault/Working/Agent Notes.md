---
title: Agent Notes
area: working
status: current
updated: 2026-12-01
tags:
  - area/working
  - agent
---

# Agent Notes

Working agreement for an AI session on YieldTrack. Read this before changing code.

## Read order

1. [[Home]] — status and the five invariants.
2. [[System Overview]] — startup, services, navigation.
3. [[Data Model]] — schema and SQLite rules.
4. [[Batch Workflow]] — stage and queue rules.
5. [[Yield and Expiry]] — formulas.
6. [[Feature Map]] — where the feature lives.
7. This note — conventions and recipes.

## Ground rules

- **The code is the source of truth.** The README is mostly accurate, but this vault
  flags known discrepancies (for example the WAL claim in [[Data Model]]).
- **Do not touch the live database** at `%LOCALAPPDATA%\YieldTrack\yieldtrack.db` during
  development. Use `YIELDTRACK_DB` to point at a scratch file, or the temp databases the
  tests create.
- **Git is connected.** `origin` is
  [solouh/yield_management_system](https://github.com/solouh/yield_management_system),
  `main` tracks it, and `gh auth setup-git` stores the credential. Commit and push
  working changes when asked. Keep `.obsidian/` out of git; it is ignored at every level.
- **Keep this vault current in the same change** when behavior, schema, commands or
  decisions change.
- **Append to the audit trail:** add a dated entry to [[Changelog]] and,
  for a real choice, a row to [[Decisions]].
- Prefer small, focused changes. The UI has no automated tests, so manual verification
  matters.

## Commands

| Task | Command |
|---|---|
| Run the app | `run.cmd` or `dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj` |
| Run tests | `dotnet test` |
| Seed demo data | `dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj -- --seed-demo` |
| PDF smoke test | `... -- --report-test` |
| PNG report preview | `... -- --report-preview` |
| Open a page | `... -- --page=Analytics` |
| Open a batch | `... -- --batch=7` |
| Publish | `publish.cmd` (self-contained `win-x64` into `dist\YieldTrack`) |

Full details and troubleshooting: [[Run and Test]].

## Conventions

- C# 12, file-scoped namespaces, nullable enabled, implicit usings.
- Async data access; create a short-lived `AppDbContext` from
  `AppServices.DbFactory` per operation.
- View models: `ObservableObject`, `[ObservableProperty]` for state,
  `[RelayCommand]` for actions, `ILoadable.LoadAsync` for page loading.
- Navigation goes through `AppServices.Navigation`; pages never construct the shell.
- Display strings and status labels go through `Services/Display.cs` so the UI, PDF and
  dashboard agree.
- Domain calculations belong in `YieldTrack.Core/Services`, not in view models.
- Workflow transitions belong in `BatchWorkflowService`, not in XAML event handlers.
- New UI text should use the existing tone (short, operational, no jargon).

## Recipes

### Add a persisted field

1. Add the property to the entity in `src/YieldTrack.Core/Entities`.
2. Configure length/index/converter in `AppDbContext.OnModelCreating` if needed.
3. Add an idempotent step to `DatabaseUpgrade.ApplyAsync` for existing databases — do not
   rely on `EnsureCreated`.
4. Surface it in the relevant view model and XAML.
5. Add a domain test if the field participates in a calculation.
6. Update [[Data Model]] and [[Changelog]].

### Add a processing stage

1. Append to `BatchStage` with the next integer (never insert or reorder).
2. Add its UI label in `Display.Stage`.
3. Check `BatchStageBackfill` inference and any stage-specific UI.
4. Add/extend `BatchProcessTests`.
5. Update [[Batch Workflow]].

### Add a page

1. Add a value to `AppPage` in `Services/NavigationService.cs`.
2. Add a `NavItem` and the `NavigateAsync` switch arm in `MainViewModel`.
3. Create `ViewModels/XxxViewModel` implementing `ILoadable`.
4. Create `Views/XxxView.xaml` (+ code-behind).
5. Add the `DataTemplate` mapping in `App.xaml`.
6. Update [[Feature Map]].

### Add a setting

1. Add a property + load/save method to `AppSettingsService`.
2. Add the default key to `DbSeeder` (`SeedReferenceDataAsync`).
3. Add UI in `SettingsViewModel` / `SettingsView`.
4. Document the key in [[Data Model]].

## Gotchas

- **`EnsureCreated` does not migrate.** An existing `yieldtrack.db` keeps its old schema.
  Every schema change needs `DatabaseUpgrade`.
- **Decimal converters.** All decimal properties are mapped to `double`; don't add a
  decimal column without the matching converter.
- **One open stage.** `BatchProcess.CurrentStage` assumes at most one record with
  `CompletedAt is null`. Keep it true.
- **Stage uniqueness.** The `(BatchId, Stage)` index will reject duplicates.
- **`Cancelled` is a half-implemented status.** It is filtered out of analytics and owner
  counts, but nothing sets it. Don't assume a cancel UI exists.
- **No DI container.** `AppServices` is initialized once in `App.OnStartup`; unit tests
  cannot construct most view models without it.
- **Test target is `net8.0`.** The test project cannot reference the WPF project, so it
  links `ThemeSchedule.cs` directly. Keep that file free of WPF dependencies.
- **Build warnings are known.** `NU1701` for OpenTK/SkiaSharp WPF packages. Do not treat
  them as new breakage.
- **Large files.** `BatchDetailViewModel.cs` (~1,400 lines) and `SettingsViewModel.cs`
  (~720 lines) need careful, minimal edits.
- **Startup failures are silent-ish.** Check `%TEMP%\yieldtrack-startup.log` before
  debugging the UI.

## Definition of done

- `dotnet test` passes (baseline: 43).
- The app builds and, for UI changes, launches and the touched page works.
- No change to the user's live database during verification.
- [[Changelog]] has a dated entry.
- Affected notes are updated: Home status if counts change, Data Model / Workflow / Yield
  for behavior, Feature Map for new surfaces, Decisions for a real tradeoff.
- No broken wikilinks in the notes you touched.

## Current state (2026-12-01)

- v1 feature set is present; 43 tests pass.
- No git repository.
- No active implementation task recorded. See [[Roadmap]] for candidates.

## Related

- [[Run and Test]]
- [[Decisions]]
- [[Changelog]]
