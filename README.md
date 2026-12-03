# YieldTrack

Desktop yield and traceability system for a custom slaughterhouse. Track incoming
batches of hogs and goats by owner, record live and carcass weights, log packed
cuts with automatic expiry dates, and review yield performance by owner and batch.

Built for Windows. The current working app is WPF on .NET 8; the Tauri 2
re-platform in `desktop/` reads the same local SQLite database. Data stays local.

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

## Owner app

A phone-first PWA for batch owners lives in `web/`. Owners create an email/password
account, complete a farm profile with a map pin, and book a pickup from the
calendar. Each day has two 7-hour slots (06:00 and 13:00); booked days show dots and
a full day closes.

A booking is a request until the slaughterhouse calls and confirms it. Owners can
request a cancellation or move, but only an Admin can cancel a confirmed booking.
Confirmed bookings become scheduled batches in the local queue.

The tag + weight link is still available at `/entry`:

```text
/entry?batch=B-2026-0008&owner=Green%20Valley%20Farm&kind=Hog&head=6
```

It saves a draft, accepts pasted `TAG, WEIGHT` rows, and submits the list through
Supabase.

### Online bridge

Supabase relays owner accounts, bookings and tag/weight lists. The admin desktop
holds the secret key and the local SQLite database remains the source of truth.
The schema lives in `supabase/migrations/`.

```bat
cd web
npm install
npm run dev -- --host
```

The build is installable and works offline once loaded:

```bat
npm run build
npm run preview
```

See `web/README.md` for the preview flow and test commands.

## Tauri desktop preview

`desktop/` is the re-platform of the WPF app on Tauri 2 + React + Rust. It opens
the real SQLite database at `%LOCALAPPDATA%\YieldTrack\yieldtrack.db` and covers
the dashboard, batch book and batch record. The admin can register a batch, enter
or paste the owner's tag + live weight list, lock those details, start the batch,
advance stages, and review a tablet arrival into animal rows. The admin app also
runs the LAN sync hub for paired employee tablets. Local Admin, Supervisor and
Floor accounts are managed on the PC. The WPF app remains the working app until
parity.

```bat
run-desktop.cmd
```

See `desktop/README.md` for prerequisites, tests and build steps.

## Android floor app

`employee/` is the separate employee tablet app. It only handles the current
arrival batch: the owner's locked tag and live-weight list, with a condition per
tag of **Healthy / Limping / Dead**. No weights are entered on the floor. Staff
sign in with a local PIN synced from the admin PC; the app records who submitted
the arrival. It saves to local SQLite, syncs over pinned HTTPS to the admin PC and
queues arrivals when offline. It cannot see the dashboard, queue, owners,
analytics or any admin workspace.

```bat
run-employee.cmd          # desktop preview
build-employee-android.cmd  # debug Android APK
```

See `employee/README.md` for pairing, Android prerequisites and APK install steps.

## Owner cloud relay

Supabase relays owner tag and live-weight lists; the local SQLite database stays
authoritative. Run `supabase/migrations/202612030001_owner_relay.sql` once in the
Supabase SQL Editor, then enter the project URL, secret key and owner app address
in **Settings → Owner cloud**. A batch can produce a one-time owner link before it
reaches Arrival. The owner opens the link without an account, enters tags and live
weights, and sends the list. It appears in **Arrivals → Owner lists**, is applied
to the local batch, then locks. Stage changes mirror back to the link on a
best-effort basis.

## Local accounts

- The first launch creates the Admin account; there is no default password.
- **Admin** manages accounts, settings, bookings, cancellations and sync.
- **Booking officer** confirms owner bookings and schedules pickups, but cannot cancel or manage accounts.
- **Supervisor** runs the daily batches and approvals, but cannot manage accounts.
- **Floor staff** sign in on the arrival tablet with a 4–6 digit PIN.
- Passwords and PINs are stored as Argon2id hashes, never plain text.
- Five failed desktop sign-ins lock the account for five minutes.
- Login, account changes, stage changes and approvals are written to `AuditLog`.
- Accounts are local to the admin PC. No account data is sent to the internet.
- Floor accounts sync to paired tablets over the pinned LAN connection. The tablet
  keeps the account PIN hashes it needs to sign in offline; accounts older than 30
  days require a refresh from the admin PC.
- SQLCipher database encryption is deferred until the WPF app is retired, because
  encrypting the shared SQLite file would make WPF unable to open it.

## Tests

```bat
dotnet test

cd web
npm test

cd ..\desktop
npm test
cargo test --manifest-path src-tauri\Cargo.toml

cd ..\employee
npm test
```

The domain tests cover yield math, shelf-life rule precedence, batch numbering and
weight-unit conversion.

## Project layout

```text
src/YieldTrack.Core       domain entities and calculations (no UI, Android-ready)
src/YieldTrack.Data       EF Core + SQLite, reference seeding and demo data
src/YieldTrack.Desktop    WPF application (MVVM)
tests/YieldTrack.Tests    domain unit tests
web/                      owner PWA preview (React + Vite)
desktop/                  Tauri desktop re-platform (React + Rust)
employee/                 Tauri Android floor app (React + Rust)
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
