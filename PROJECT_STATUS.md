# YieldTrack — project status

## Focus

Tauri desktop, owner PWA and floor tablet are live. Closing the remaining WPF gaps: floor data entry and customer records.

Team questions: <#1578078182974955530>

## Working now — desktop

- Tauri admin: dashboard, batches, bookings archive, arrivals, analytics, users/settings
- Booking officer: confirmation, Pickup/Arrival, arrival review, owner details, intake PDF
- Admin/supervisor: view batches and arrivals; no stage advancement
- Floor tablet: Monitor → Returned stage console with blockers and audit
- Release PDF at Returned; both PDFs have printed name/signature/date blocks
- LAN sync and Supabase relay

## Working now — owner website

- Landing page, accounts, farm profile and map pin
- Calendar: 2 bookings/day at 06:00 and 13:00; full days close
- My bookings table, cancel/move requests, rebook
- Clickable nine-stage timeline with stage details
- Per-tag or one-total owner weights
- Installable light-mode PWA

## In progress / blockers

- Floor blocks at Slaughter until Tauri slaughter/carcass entry exists
- Cutting/Frozen need cut, storage and expiry entry
- Customer background-check fields and rebooking notes are not built
- Owner PWA public deployment pending
- WPF remains until Tauri parity

## QA questions

- Can a Booking officer start a batch before its scheduled slot? Current: no.
- Should Admin/Supervisor ever override stage ownership? Current: no.
- Which customer background fields are required? (ID number, verified by/date, notes?)
- Should floor print the release form from the tablet, or only desktop?
- Are signatures paper-only, or should the tablet capture a signature?
- Should intake use owner-submitted or tablet-received weights?

## Next

- Tauri slaughter, carcass, cut and storage entry screens
- Customer record, background check and rebooking notes
- Public owner PWA deployment and final Supabase checks
- Role handoff QA between Booking and Floor
- Retire WPF after parity

## Architecture

- The admin PC is the source of truth: Tauri + SQLite, fully offline.
- The owner PWA talks to Supabase Auth/Postgres; the desktop pulls bookings and owner submissions.
- The floor tablet pairs to the admin PC over LAN TLS and sends arrivals and stage updates.
- Supabase is a relay/mirror, not the primary database.
- WPF remains the legacy app until Tauri parity.

## Tech stack

- Desktop: Tauri 2, React 19, TypeScript, Vite, Rust, rusqlite/SQLite, argon2, Axum/rustls, jsPDF, ECharts.
- Owner PWA: React 19, TypeScript, Vite, Supabase JS/Auth/Postgres, Workbox, Leaflet.
- Floor tablet: Tauri 2 Android, React, Rust, reqwest/rustls, SQLite cache/outbox.
- Legacy: WPF .NET 8, EF Core, QuestPDF, LiveCharts2.
- CI: GitHub Actions, Vitest, Cargo tests.

## Data & database

- SQLite: `%LOCALAPPDATA%\YieldTrack\yieldtrack.db`.
- Local tables: Users, Owners, AnimalKinds, Batches, BatchStageRecords, Animals, YieldLines, EmployeeSubmissions, AuditLog.
- Supabase tables: owner_profiles, bookings, owner_links, owner_submissions, owner_stage_state.
- Sync: desktop pushes stage state and pulls owner lists; tablet uses a local outbox; owner PWA uses RLS.
- Strict gates check owner details, arrival check, weights, slaughter/carcass, yield lines and storage/expiry.

## Build & run

- Desktop: `run-desktop.cmd`, or `cd desktop && npm run tauri dev`.
- Release: `cd desktop && npm run tauri build -- --no-bundle`; exe under `desktop/src-tauri/target/release`.
- Owner PWA: `cd web && npm run dev -- --host 0.0.0.0 --port 5173`.
- Floor APK: `build-employee-android.cmd`; output under `employee/src-tauri/gen/android/app/build/outputs/apk/universal/debug`.
- Tests: `npm test` in desktop/web/employee; `cargo test` in the Tauri crates.
- CI: `.github/workflows/ci.yml`.

## Security & roles

- Desktop accounts use argon2 hashes, 8-hour sessions and lockout after failed attempts.
- Roles: admin, supervisor, booking, floor.
- Stage ownership is enforced in Rust, not just in the UI.
- Tablet pairing uses a one-time code and SHA-256 TLS certificate pinning over LAN.
- The Supabase service key stays on the admin PC; the owner PWA uses the publishable key + RLS.
- PDFs are saved locally and use printed signature blocks.

## Key decisions

- Tauri is the future; WPF remains until parity.
- 2 bookings/day at 06:00 and 13:00; full days close automatically.
- Bookings are binding; owners can request move/cancel; only Admin cancels.
- Strict stage gates; no stage can be skipped.
- Booking officer handles Pickup/Arrival and arrival review; Floor handles Monitor → Returned.
- Total-weight mode splits evenly across the head count.
- PDFs cover intake/origin and release/handover.
