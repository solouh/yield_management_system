# YieldTrack Desktop (Tauri)

The re-platform of the WPF desktop app, built with Tauri 2, React, TypeScript
and Rust.

The current slice opens the real YieldTrack SQLite database and shows:

- Dashboard with the batch on the line, waiting queue, expiry watch and recent returns.
- Batch book with status filters, search and the full batch history.
- Register a batch, start the queue head, and advance stages.
- Owner details: enter tags and live weights row by row, or paste a
  `TAG, WEIGHT` list. Locking the list sends it to the arrival tablet.
- Local accounts: first-run Admin setup, Supervisor and Floor roles, forced
  password change, lockout, audit log and an Admin-only Users screen.
- Batch record with summary, process timeline, animals and yield lines.
- Tablet arrivals inbox: review tags marked Healthy / Limping / Dead and who
  recorded the submission, approve them into the batch, or reject with a reason.
- LAN sync hub for paired employee tablets: HTTPS, one-time pairing QR,
  role-scoped endpoints, current-arrival worklist and arrival submissions.
- Automatic light/dark theme on the same 19:30–07:00 night-shift schedule.

Animal and yield-line editing, owners, expiry actions, analytics, reports and
backups are the next slices. The WPF app remains the working app until parity.

## Requirements

- Node 24+
- Rust stable (`rustup`, MSVC toolchain)
- Visual Studio 2022 Build Tools with **Desktop development with C++**
- WebView2 runtime (already present on Windows 10/11)

If `cargo` is not found in a fresh shell, add `%USERPROFILE%\.cargo\bin` to
`PATH`, or run from the repository root:

```bat
run-desktop.cmd
```

## Run

```bat
cd desktop
npm install
npm run tauri dev
```

The Vite-only preview runs without Rust and uses demo data:

```bat
npm run dev
```

## Tablet sync

The admin app runs a local HTTPS hub on port `8787` (override with
`YIELDTRACK_SYNC_PORT`). Open **Settings** in the app to get:

- the `https://<lan-ip>:8787` address
- a one-time pairing code and QR payload
- the certificate fingerprint
- paired tablets and a revoke action

The certificate is generated once under `%LOCALAPPDATA%\YieldTrack\` and the
tablet pins its SHA-256 fingerprint. Pairing codes expire after 10 minutes and
five wrong attempts trigger a one-minute lockout.

Employee tokens can only call:

```text
GET  /api/employee/current-arrival
GET  /api/employee/accounts
POST /api/employee/arrivals
GET  /api/employee/arrivals/{id}
```

There are no analytics, batch book, queue or approval endpoints on the hub.
Employee submissions land in **Tablet arrivals** for admin review.

Windows Firewall will ask to allow the port the first time. Allow it only on the
private staff network. If the admin PC's LAN IP changes, re-pair the tablet; the
server address and certificate host are tied to that IP.

## Accounts and roles

The first launch shows a one-time setup screen for the Admin account. After that,
**Users & roles** is the only place accounts are created:

- **Admin** — accounts, settings, sync, backups and every operation.
- **Supervisor** — dashboard, batches, owner details, arrivals and approvals.
  Settings and Users are hidden and the backend rejects Admin-only commands.
- **Floor staff** — tablet-only accounts with a 4–6 digit PIN. They cannot sign in
  on the desktop.

Passwords and PINs use Argon2id. Five failed desktop sign-ins lock the account for
five minutes. The first sign-in after an Admin sets or resets a password forces the
user to choose their own. Login, account changes and approvals go to `AuditLog`.
Everything stays in the local SQLite database; no account data leaves the PC.

Paired tablets fetch only active Floor accounts over the pinned LAN connection.
The tablet stores those PIN hashes locally so staff can sign in without the admin
PC. Accounts older than 30 days require a refresh. Arrival submissions include the
staff member’s id, and the admin validates that the account is still active before
accepting the arrival.

SQLCipher encryption is intentionally deferred until WPF is retired: encrypting
the shared database now would make WPF unable to open it.

## Database

The app opens the existing database at:

```text
%LOCALAPPDATA%\YieldTrack\yieldtrack.db
```

`YIELDTRACK_DB` overrides the path for testing. The Tauri app currently writes
batches, owner details, stage changes and approved arrivals. Stop the WPF app
before using the Tauri app on the real database so the two apps do not write
concurrently.

## Test

```bat
npm test
npm run lint
cargo test --manifest-path src-tauri/Cargo.toml
```

Set `YIELDTRACK_DB` to a real database to run the read probe against it:

```bat
set YIELDTRACK_DB=%LOCALAPPDATA%\YieldTrack\yieldtrack.db
cargo test --manifest-path src-tauri/Cargo.toml reads_the_configured_database
```

## Build

```bat
npm run tauri build
```

The installer is written under `src-tauri/target/release/bundle`.
