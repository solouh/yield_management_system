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
- Live nine-stage timeline with clickable details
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

## Stack

Tauri 2 · React + TypeScript · Rust · SQLite
Supabase Auth/Postgres relay · Owner PWA · Android floor tablet
