---
title: Changelog
area: working
status: current
updated: 2026-12-01
tags:
  - area/working
  - changelog
---

# Changelog

Dated, newest first. This is a human-readable project log, not a git history.

## 2026-12-01 — Repository connected

**Added**

- Initialized git on `main`, set author `Solus`, added `origin`, and pushed the v1
  baseline + `vault/` as commit `34a2730`.
- Configured the GitHub CLI credential helper with `gh auth setup-git`.
- Ignored `.obsidian/` at every level; vault notes are tracked, local layout is not.

**Verified**

- `git ls-remote origin refs/heads/main` → `34a2730`
- Working tree clean; `main` tracks `origin/main`.

## 2026-12-01 — Vault created; v1 baseline verified

**Added**

- Obsidian vault at `vault/` with dashboard, architecture, product, working and reference
  notes, plus an architecture canvas and minimal `.obsidian` config.

**Verified**

- `dotnet test` → **43 passed, 0 failed, 0 skipped** (2 s test run).
- Solution builds; known `NU1701` warnings from OpenTK / SkiaSharp WPF chart packages.
- Source size (excluding `bin/`, `obj/`, `dist/`):
  - Core: 16 files, 422 lines
  - Data: 6 files, 785 lines
  - Desktop: 50 files, 9,445 lines
  - Tests: 7 files, 471 lines
  - Total: 79 files, ~11.1k lines of text

**Noted**

- GitHub remote `solouh/yield_management_system` exists but has no commits; this folder
  is not a clone and has no local git history.
- README's WAL statement does not match an explicit pragma in the code; see
  [[Decisions]] and [[Data Model]].

## Before 2026-12-01

No vault existed, so earlier history is reconstructed from file timestamps, the README
and the code (source files dated 2026-11-28 to 2026-11-29). The v1 feature set was
already present: owners, batches, nine-stage tracking, yield entry, expiry control,
analytics, PDF records, themes and settings.

## Entry template

```markdown
## YYYY-MM-DD — Short title

**Changed**
- ...

**Why**
- ...

**Verified**
- `dotnet test` → ...
- Manual check: ...
```
