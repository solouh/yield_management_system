# YieldTrack Owner (preview)

Customer-facing PWA for batch owners. Read-only view of a batch as it moves
through the nine slaughterhouse stages, plus an interim owner sheet for entering
the tag + live weight list after admin check-in. Built with React, TypeScript and
Vite; installable to a phone home screen and works offline with the last loaded
data. The light theme uses a mint and pastel palette with Poppins, taking the feel
from the supplied owner-app reference; dark mode keeps the same mint accent.

The owner sheet at `/entry` saves a local draft, accepts pasted `TAG, WEIGHT`
rows, and can copy or download the list for the admin to import. It is the
interim path until the Supabase bridge and real owner accounts are connected.

## Owner sheet

Open the sheet with batch details in the query string:

```text
/entry?batch=B-2026-0008&owner=Green%20Valley%20Farm&kind=Hog&head=6
```

The sheet stores its draft in `localStorage`, validates unique tags and positive
live weights, and offers **Copy list** and **Download CSV**. The admin can paste
the copied `TAG, WEIGHT` lines into the batch's Owner details panel and lock them
for the arrival tablet.

This is the first slice of the `Batch Owner App` plan: the same UI will later be
wrapped in Tauri 2 mobile, and a staff desktop app will be rebuilt in Tauri.

## Run

```bat
cd web
npm install
npm run dev -- --host
```

Open the printed local URL. To try it on a phone on the same network, open the
`Network` URL. Service-worker installation needs HTTPS, so use a Vercel preview
or another HTTPS tunnel for a real install test.

## Build

```bat
npm run build
npm run preview
```

`dist/` contains the PWA. Deploy it with Vercel (the included `vercel.json`
handles deep links) or any static host.

## Test

```bat
npm test
npm run lint
```

The domain logic (stages, progress, status, time labels) and every screen have
Vitest + Testing Library coverage. Sample data lives in `src/data/demo.ts` and is
deliberately local; Supabase is not connected yet.

## Preview flow

1. Sign in with **Continue as demo owner**.
2. Open a batch to see its timeline and current stage.
3. Use **Account** to switch System / Light / Dark.
4. Install from the browser menu to test the standalone phone feel.
