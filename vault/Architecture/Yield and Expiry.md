---
title: Yield and Expiry
area: architecture
status: current
updated: 2026-12-01
tags:
  - area/architecture
  - domain
---

# Yield and Expiry

Two calculations drive the product: how much saleable weight a batch produced, and when
each packed cut expires.

## Yield chain

```text
Batch (head count)
  └── Animal (live weight, hot carcass weight, inspection)
        └── YieldLine (cut name, weight, packages, storage, pack date, expiry)
```

Weights are stored in **kilograms** everywhere. Pounds are a display/entry convenience.

## Formulas

`YieldCalculator` in `src/YieldTrack.Core/Services/YieldCalculator.cs`:

| Metric | Formula |
|---|---|
| Carcass yield % | `hot carcass kg ÷ live kg × 100` |
| Cut weight | sum of the animal's yield-line weights |
| Cut yield % | `cut weight ÷ hot carcass kg × 100` |
| Waste weight | `max(0, hot carcass kg − cut weight)` |
| Waste % | `waste weight ÷ hot carcass kg × 100` |

Rounding:

- Percentages round to **2 decimal places**, `MidpointRounding.AwayFromZero`.
- Dividing by zero or a missing carcass weight returns `0` / `null`, never an exception.
- Per-animal yield percentages are `null` until a hot carcass weight exists.
- Batch summaries sum live, carcass, cuts and packages, then apply the same formulas.

The UI and PDF usually show one decimal place; the domain keeps two.

## Units

`WeightUnits`:

- 1 kg = `2.2046226218487758` lb.
- Storage stays metric; conversion happens in `AppSettingsService.Display` /
  `ToKilograms`.
- Display rounds to one decimal place by default.
- Changing the unit in Settings affects display and new entries; stored values are
  unchanged. README notes the display change applies after restart.

## Expiry

`ShelfLifeCalculator` in `src/YieldTrack.Core/Services/ShelfLifeCalculator.cs`.

### Defaults

| Storage | Default days |
|---|---|
| Fresh | 7 |
| Frozen | 180 |
| Cured | 30 |

Seeded rules add fresh **Offal = 3 days** and fresh **Trim = 4 days**.

### Rule precedence

For a given storage type, animal kind and cut:

1. rule with both `AnimalKindId` and `CutName` matching
2. rule with `AnimalKindId` matching, no cut
3. rule with `CutName` matching, no kind
4. global rule (no kind, no cut)
5. built-in default for the storage type

Only `IsActive` rules participate. Ties are ordered by the lowest `Days` after
specificity. Matching is case-insensitive and trims whitespace.

```text
days  = ResolveDays(storage, kindId, cutName, activeRules)
expiry = packDate.Date + max(0, days)
```

Expiry is **date-only**; time of day is ignored.

### When expiry is calculated

- When a yield line is saved, using the rules active at that moment.
- Editing a shelf-life rule later does **not** rewrite historical expiry dates.
- The add/edit form shows a preview using the current rules.

This is a deliberate traceability decision: the label printed at packing time must keep
its original date.

## Expiry buckets

`Display.ExpiryStatus` and the Expiry workspace use:

| Bucket | Condition |
|---|---|
| Disposed | `IsDisposed` |
| Expired | `daysLeft < 0` |
| Due soon | `0 ≤ daysLeft ≤ 7` |
| OK / in stock | `daysLeft > 7` |

`daysLeft = expiryDate.Date − today`.

The dashboard alerts on non-disposed lines expiring within 7 days. The Expiry page also
offers 7-day, 30-day, active, expired and disposed filters, plus dispose/restore actions.
Analytics excludes disposed lines.

## Worked example

A hog with:

- live weight 120 kg
- hot carcass 78 kg
- cuts totalling 60 kg

gives:

- carcass yield = 78 ÷ 120 × 100 = **65.00%**
- cut yield = 60 ÷ 78 × 100 = **76.92%**
- waste = 78 − 60 = **18 kg**, or **23.08%** of carcass

A fresh "Offal" line packed 2026-12-01 uses the 3-day cut rule and expires 2026-12-04.

## Where the code lives

| Concern | File |
|---|---|
| Yield math | `src/YieldTrack.Core/Services/YieldCalculator.cs` |
| Shelf-life rules | `src/YieldTrack.Core/Services/ShelfLifeCalculator.cs` |
| Weight units | `src/YieldTrack.Core/Services/WeightUnits.cs` |
| Batch number format | `src/YieldTrack.Core/Services/BatchNumberGenerator.cs` |
| Expiry labels | `src/YieldTrack.Desktop/Services/Display.cs` |
| Expiry workspace | `src/YieldTrack.Desktop/ViewModels/ExpiryViewModel.cs` |
| Yield entry | `src/YieldTrack.Desktop/ViewModels/BatchDetailViewModel.cs` |

## Related

- [[Data Model]]
- [[Batch Workflow]]
- [[Feature Map]]
