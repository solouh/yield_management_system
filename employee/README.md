# YieldTrack Floor (Android tablet)

The employee capture app. It is deliberately separate from the admin desktop app
and can only do one job: record the current arrival batch.

- One current arrival batch, received from the admin over the shop LAN.
- The owner's locked tag and live-weight list, read-only on the tablet.
- A **Healthy / Limping / Dead** condition per tag; no weight entry on the floor.
- Local Floor staff PIN sign-in, synced from the admin PC and usable offline.
- The submission records which staff member saved it.
- Saves to local SQLite immediately, even with no connection.
- Sends over pinned HTTPS when the admin PC is reachable; retries queued arrivals.
- Shows Pending, Applied or Rejected for its own submission.
- QR pairing from the admin **Settings** screen, plus manual entry fallback.
- No dashboard, queue, batch book, owners, analytics, settings or reports.

## Stack

- Tauri 2 Android, React + TypeScript, Poppins.
- Rust + SQLite for the tablet outbox and settings.
- Rust `reqwest`/`rustls` with a SHA-256 certificate fingerprint pin.
- Android camera plugin for QR pairing.

## Requirements

- Node 24+
- Rust stable with the Android targets (`tauri android init` installs them)
- Android SDK + NDK
- JDK 17–25 (Android Studio's bundled JBR works)
- An Android tablet with USB debugging or a signed APK distribution path

Local paths used here:

```text
ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
NDK_HOME=%LOCALAPPDATA%\Android\Sdk\ndk\27.1.12297006
JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
```

## Run on Windows (preview only)

The desktop preview is useful for testing the sync path without a tablet. QR
scanning is hidden because the camera plugin is Android/iOS only; use the manual
fields with the admin Settings screen.

```bat
cd employee
npm install
npm run tauri dev
```

## Build the Android APK

```bat
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
set NDK_HOME=%ANDROID_HOME%\ndk\27.1.12297006
set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
set PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%USERPROFILE%\.cargo\bin;%PATH%

cd employee
npm run tauri android build -- --apk --debug --target aarch64
```

The debug APK is written under:

```text
employee/src-tauri/gen/android/app/build/outputs/apk/universal/debug/
```

Install it with:

```bat
adb install -r path\to\app-universal-debug.apk
```

For a release build, drop `--debug` and configure a signing keystore.

## Pairing and staff sign-in

1. Admin desktop → **Settings** → copy the six-digit code, URL and fingerprint,
   or show the QR.
2. Tablet → **Scan admin QR**, or enter the three values.
3. The tablet pins the certificate fingerprint, pairs, and fetches the active
   Floor staff accounts from the admin.
4. Staff tap their name and enter their 4–6 digit PIN. The PIN is verified on the
   tablet, so this works while the admin PC is offline.
5. The arrival screen shows only the current batch. The staff member can lock the
   tablet when the shift ends.

Only Floor accounts are sent to the tablet; Admin and Supervisor credentials never
leave the admin PC. Account PINs are Argon2id hashes. If the account cache is more
than 30 days old, the tablet asks for a refresh from the admin PC before sign-in.

If a staff member is disabled on the admin PC, the next arrival submission is
rejected because the admin checks the account again before accepting it.

Android 17+ requires the `ACCESS_LOCAL_NETWORK` permission for LAN access; it is
declared in `src-tauri/gen/android/app/src/main/AndroidManifest.xml`.

## Local data

The tablet database lives in the app data directory as `yieldtrack-floor.db`.
It holds:

- device id, server URL, token and certificate fingerprint
- active Floor account names and Argon2id PIN hashes
- queued arrival payloads (`Outbox`)
- the cached current arrival

Synced arrivals are marked with a timestamp; pending ones retry on open, on
save and on the Retry button. The token and PIN hashes are stored in the app
sandbox for v1; move them to Android Keystore before a public release.

## Test

```bat
npm test
npm run lint
```

The server contract is covered from the admin package; this app has unit tests
for pairing validation and the arrival form.
