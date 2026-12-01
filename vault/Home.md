---
title: YieldTrack
area: home
status: current
updated: 2026-12-01
tags:
  - home
---

# YieldTrack

Desktop yield and traceability system for a custom slaughterhouse. Hogs and goats
arrive in owner batches, move through a nine-stage process, get weighed and cut, and
leave as packed cuts with expiry dates. Yield performance is reviewed per owner, batch
and animal.

Built with WPF on .NET 8. Data stays local in SQLite.

## Status at a glance

| | |
|---|---|
| **Version** | v1 — single-user, single-PC desktop tool |
| **Build** | Restores and builds; `NU1701` warnings from OpenTK / SkiaSharp WPF packages used by the charts |
| **Tests** | **43 passing, 0 failing** — verified 2026-12-01 |
| **Source** | 79 project files, ~11.1k lines of text, excluding `bin/`, `obj/` and `dist/` |
| **Database** | `%LOCALAPPDATA%\YieldTrack\yieldtrack.db` |
| **Repository** | [solouh/yield_management_system](https://github.com/solouh/yield_management_system) — remote has no commits yet; this folder is not a clone |

## Start here

| Note | Why |
|---|---|
| [[System Overview]] | Three projects, startup flow, services |
| [[Data Model]] | Tables, relationships, SQLite specifics |
| [[Batch Workflow]] | Nine stages and the queue invariants |
| [[Yield and Expiry]] | Formulas and shelf-life precedence |
| [[Feature Map]] | Every feature → code location |
| [[Roadmap]] | What is planned and what is open |
| [[Agent Notes]] | Working agreement for AI sessions |
| [[Decisions]] | Why it works this way |
| [[Changelog]] | What changed, when |
| [[Run and Test]] | Commands and troubleshooting |

## The five things to remember

1. **Only one batch can be on the line.** The next batch must also be first in the
   first-come, first-served queue.
2. **Every batch moves through a fixed nine-stage sequence.** Stage numbers are stored
   in the database — append new stages, never reorder or renumber existing ones.
3. **Weights are stored in kilograms** and converted only for display and entry.
4. **An expiry date is fixed when a yield line is saved.** Later shelf-life rule edits
   do not rewrite history.
5. **The app is local-first:** one PC, one user, one SQLite file, no sync.

## Map

[[Architecture.canvas|Architecture canvas]] — visual map of the layers and data flow.

## Vault conventions

- `Architecture/` — how the system works today.
- `Product/` — what the app does and where it is going.
- `Working/` — decisions, history, and the AI working agreement.
- `Reference/` — commands, paths, and operational details.
- Notes are hand-written, not generated. If code changes behavior, update the note in
  the same change.
