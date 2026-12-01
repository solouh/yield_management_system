---
title: Run and Test
area: reference
status: current
updated: 2026-12-01
tags:
  - area/reference
  - operations
---

# Run and Test

## Requirements

- Windows 10/11
- .NET 8 SDK (or the Desktop Runtime for a published build)

`run.cmd` and `publish.cmd` first look for a local SDK at
`%LOCALAPPDATA%\Microsoft\dotnet\dotnet.exe`, then fall back to `dotnet` on `PATH`.

## Commands

| Task | Command |
|---|---|
| Run | `run.cmd` |
| Run manually | `dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj` |
| Run all tests | `dotnet test` |
| Build only | `dotnet build YieldTrack.sln` |
| Publish self-contained | `publish.cmd` |
| Seed demo data (CLI) | `dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj -- --seed-demo` |

`publish.cmd` writes a self-contained `win-x64` build to `dist\YieldTrack\`; the executable
is `YieldTrack.Desktop.exe`.

## Baseline

Verified 2026-12-01:

```text
Passed! - Failed: 0, Passed: 43, Skipped: 0, Total: 43
```

Known build warnings: `NU1701` for OpenTK / SkiaSharp WPF chart packages. They are
expected; the app builds and runs.

Test coverage is domain/data only:

- stage order and timing
- inspection summary
- shelf-life precedence and defaults
- theme schedule
- batch numbering
- weight conversion
- yield math
- one legacy database upgrade path

There are no UI or view-model tests.

## Database

- Default: `%LOCALAPPDATA%\YieldTrack\yieldtrack.db`
- Override for a sandbox: set `YIELDTRACK_DB=C:\path\to\scratch.db` before launching.
- The app creates the folder and database on first launch, applies upgrades, then seeds
  Hog/Goat reference data.
- The README mentions WAL sidecars; the code only checkpoints and cleans them around
  backup/restore. Verify the journal mode before relying on it.
- Backup and restore live in **Settings → Data & backups**. Restart after a restore.
- Tests create temporary databases and delete them; they do not touch the live file.

## Demo data

Two equivalent options:

1. **Settings → Load sample data**
2. `--seed-demo`

The seeder is idempotent: it looks for the marker owner `Green Valley Farm` and exits 2 if
already present. It creates three owners, six batches across statuses, animals, yield
lines and stage history.

## Report smoke tests

| Switch | Output |
|---|---|
| `--report-test` | `%TEMP%\yieldtrack-report-test.pdf` |
| `--report-preview` | `%TEMP%\yieldtrack-preview-*.png` |

Both use the first batch in the database, so run them against a database that has data
(seed demo data first).

## Developer navigation switches

```bat
dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj -- --page=Analytics
dotnet run --project src\YieldTrack.Desktop\YieldTrack.Desktop.csproj -- --batch=7
```

`--page` accepts the `AppPage` names: `Dashboard`, `Batches`, `Owners`,
`Expiration`, `Analytics`, `Settings`. `--batch` opens a specific batch detail page.

## Logs

Startup log: `%TEMP%\yieldtrack-startup.log`

It records startup stages and unhandled UI exceptions. Check it first when the window does
not appear or a page fails to load.

## Troubleshooting

| Symptom | Check |
|---|---|
| `dotnet` not found | Install the .NET 8 SDK, or confirm `%LOCALAPPDATA%\Microsoft\dotnet\dotnet.exe` exists |
| App starts then closes | `%TEMP%\yieldtrack-startup.log`; a startup dialog should also appear |
| Database is locked | Close other YieldTrack instances; check for stray `-wal` / `-shm` files |
| Schema error after an update | The database predates a schema change; extend `DatabaseUpgrade` or restore a backup |
| Charts render incorrectly | Known `NU1701` warnings; try the light theme first |
| Restored data not visible | Restart the app — restore does not hot-reload the database |

## Repository status

- Remote: <https://github.com/solouh/yield_management_system>
- Connected on 2026-12-01; default branch `main`.
- Initial commit: `34a2730` — *Initial commit: YieldTrack v1 with project vault*.
- `origin` uses the GitHub CLI credential helper, so pushes work without re-entering
  credentials.
- `.obsidian/` is ignored at every level; `vault/` notes are tracked.

## Related

- [[System Overview]]
- [[Data Model]]
- [[Agent Notes]]
