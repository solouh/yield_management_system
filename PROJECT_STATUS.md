# YieldTrack — project status

## Focus

Tauri desktop, owner PWA and floor tablet are live. Closing the remaining WPF gaps: floor data entry and customer records.

Team questions: <#1578078182974955530>

## Working now — desktop

**Admin** — dashboard, batches, bookings archive, arrivals, analytics, users/settings
**Booking** — confirmation, Pickup/Arrival, arrival review, owner details, intake PDF
**Admin/supervisor** — view-only for stage advancement
**Floor tablet** — Monitor → Returned console with blockers and audit
**Delivery** — release PDF at Returned with signature blocks
**Sync** — LAN sync + Supabase relay

## Working now — owner website

**Landing** — accounts, farm profile and map pin
**Calendar** — 2/day at 06:00 and 13:00; full days close
**Bookings** — table, move/cancel requests, rebook
**Stages** — clickable nine-stage timeline
**Weights** — per-tag or one total split evenly
**PWA** — installable, light mode

## In progress / blockers

**Trade blocker** — floor stops at Slaughter until Tauri slaughter/carcass entry exists
**Cut / Frozen** — need cut, storage and expiry entry
**Customer records** — background fields and rebooking notes not built
**Deployment** — owner PWA still local-only
**Legacy** — WPF remains until parity

## QA questions

1. Can a Booking officer start a batch before its scheduled slot? Current: no.
2. Should Admin/Supervisor ever override stage ownership? Current: no.
3. Which customer background fields are required? (ID number, verified by/date, notes?)
4. Should floor print the release form from the tablet, or only desktop?
5. Are signatures paper-only, or should the tablet capture a signature?
6. Should intake use owner-submitted or tablet-received weights?

## Next

1. Tauri slaughter, carcass, cut and storage entry
2. Customer record, background check and rebooking notes
3. Public owner PWA + final Supabase checks
4. Role handoff QA between Booking and Floor
5. Retire WPF after parity

## Architecture

**Admin PC** — Tauri + SQLite source of truth; offline-first
**Owner PWA** — Supabase Auth/Postgres; desktop pulls bookings and owner lists
**Floor tablet** — pairs to admin PC over LAN TLS; sends arrivals and stage updates
**Supabase** — relay/mirror, not the primary store
**Legacy** — WPF until Tauri parity

## Tech stack

**Frontend**
Desktop admin — React 19, TypeScript, Vite, Tauri 2 WebView, ECharts, jsPDF
Owner PWA — React 19, TypeScript, Vite, Workbox, Leaflet, Supabase JS
Floor tablet — React 19, TypeScript, Tauri 2 Android

**Backend**
Desktop — Rust, Tauri commands, rusqlite/SQLite, argon2, Axum + rustls (LAN sync)
Relay — Supabase Auth, Postgres, RLS, SQL RPC functions
Tablet sync — Rust reqwest/rustls client, SQLite outbox/cache

**Database**
SQLite on the admin PC (source of truth) + Supabase Postgres (relay/mirror)

**Legacy**
WPF .NET 8, EF Core, QuestPDF, LiveCharts2

**CI**
GitHub Actions, Vitest, Cargo tests

## Data & database

**SQLite** — `%LOCALAPPDATA%\YieldTrack\yieldtrack.db`
**Local tables** — Users, Owners, AnimalKinds, Batches, BatchStageRecords, Animals, YieldLines, EmployeeSubmissions, AuditLog
**Supabase tables** — owner_profiles, bookings, owner_links, owner_submissions, owner_stage_state
**Sync** — desktop pushes stages and pulls owner lists; tablet outbox; PWA uses RLS
**Gates** — owner details, arrival check, weights, slaughter/carcass, yield lines, storage/expiry

## Build & run

**Desktop dev** — `run-desktop.cmd`, or `cd desktop && npm run tauri dev`
**Desktop release** — `npm run tauri build -- --no-bundle`; exe under `desktop/src-tauri/target/release`
**Owner PWA** — `cd web && npm run dev -- --host 0.0.0.0 --port 5173`
**Floor APK** — `build-employee-android.cmd`; output under `employee/src-tauri/gen/android/app/build/outputs/apk/universal/debug`
**Tests** — `npm test` in desktop/web/employee; `cargo test` in the Tauri crates
**CI** — `.github/workflows/ci.yml`

## Security & roles

**Accounts** — argon2 hashes, 8-hour sessions, lockout after failed attempts
**Roles** — admin, supervisor, booking, floor
**Stages** — ownership enforced in Rust, not just the UI
**Tablet** — one-time code + SHA-256 TLS certificate pinning over LAN
**Supabase** — service key stays on the admin PC; owner PWA uses publishable key + RLS
**PDFs** — saved locally with printed signature blocks

## Key decisions

1. Tauri is the future; WPF remains until parity.
2. 2 bookings/day at 06:00 and 13:00; full days close automatically.
3. Bookings are binding; owners can request move/cancel; only Admin cancels.
4. Strict stage gates; no stage can be skipped.
5. Booking officer handles Pickup/Arrival and arrival review; Floor handles Monitor → Returned.
6. Total-weight mode splits evenly across the head count.
7. PDFs cover intake/origin and release/handover.
