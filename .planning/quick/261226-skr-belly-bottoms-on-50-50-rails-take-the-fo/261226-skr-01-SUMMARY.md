---
phase: quick-261226-skr
plan: 01
status: complete
subsystem: the foam maths (bottom contours under Symmetrical rails)
tags: [geometry, volume, bottom, symmetrical-rails, saved-boards-report, brd-import]
requires:
  - Phase 17 (BOTTOM), Rails v2 (Symmetrical), quick 261125-mf8 (Rail Roll)
provides:
  - lib/geometry/rail-lift.ts, the one home of how a lift and the rail share the foam
  - LIFTS_ADDED_FADE, the old rule by name
  - a record of 937 boards and sixteen boards' files as they read before the change
  - scripts/check-saved-boards.ts --belly-rail-report
affects:
  - plan 02 (RAILS' marks, the note on BOTTOM); nothing goes live until it is in
tech-stack:
  added: []
  patterns:
    - a retired foam rule stays callable by name through a field of SurfaceFit
key-files:
  created:
    - lib/geometry/rail-lift.ts
    - lib/geometry/rail-lift.test.ts
    - lib/geometry/symmetrical-lift.test.ts
    - lib/geometry/__fixtures__/symmetrical-lift-boards.ts
    - lib/geometry/__fixtures__/symmetrical-lift-before.json
    - lib/pro-files/symmetrical-lift-files.test.ts
    - lib/pro-files/__fixtures__/symmetrical-lift-file-digests.ts
    - lib/models/belly-rail-report.ts
    - lib/models/belly-rail-report.test.ts
    - scripts/extract-symmetrical-lift-before.ts
  modified:
    - lib/geometry/volume.ts
    - lib/geometry/bottom.ts
    - lib/geometry/design.ts
    - scripts/check-saved-boards.ts
    - components/print-sheets/__fixtures__/order-form-inputs.ts
    - lib/geometry/__fixtures__/phase17-channel-litres-today.json
    - lib/pro-files/__fixtures__/browser-file-digests.json
decisions:
  - "Beside a concave, the rail is weighed against the whole cut bottom, not the lift alone, so the finished bottom never stands below the cut (differs from the plan's formula by at most 0.0055 L; none where a lift stands alone)"
  - "The import's reading of the app's own 50/50 Longboard is left as found: it was already a coin-flip, and tuning it is separate work"
actuals:
  tokens: 161000
  tasks: 3
  commits: 3
completed: 2026-12-26
---

# Quick 261226-skr Plan 01: a belly on 50/50 rails takes its foam off once Summary

Under Symmetrical (50/50) rails, a belly, a vee, the Spiral Vee's vee, the Tri-Plane and a nose Rail Roll now come off
once: at each spot the cut or the rail's own roll wins, whichever goes deeper, and the edge between them is sanded. The
litres, the 3D board and every file follow it.

**Not to be pushed until plan 02 is in.** RAILS still gives its marks the old way, so today the marks and the litres on these
boards disagree.

## What it does to the stock Longboard

| Cut | Before | After |
|---|---|---|
| Flat | 73.63 L | 73.63 L |
| Belly 1/8" | 73.08 L | 73.56 L |
| Belly 1/4" | 72.53 L | 73.44 L |
| Belly 3/8" | 71.98 L | 73.28 L |
| Belly 1/2" | 71.43 L | 73.04 L |
| Tri-Plane | 73.45 L | 73.63 L, the flat board's own |
| Rolled Belly Entry | 72.27 L | 73.05 L |
| Reverse Vee Nose | 72.38 L | 73.21 L |
| Panel Vee | 73.27 L | 73.49 L |
| Rolled Vee | 73.25 L | 73.50 L |
| Spiral Vee | 73.36 L | 73.45 L |
| Teardrop with a 1/4" Rail Roll | 73.01 L | 73.12 L, as with no roll |

The founder's question about a domed deck (added to plan 02 while this ran): the 3/8" belly at Deck Profile 85% reads 69.65 L
before and 70.90 L after, and the deck does not move at all.

## What was proven

- **937 boards were written down before any maths changed** (commit 9db2d807), with sixteen boards' files.
- **479 cannot be reached** (no lift, or no Symmetrical rail): litres, every cross-section and the blend ends are identical to the
  last digit, and the seven of the sixteen that are out of reach make every file byte for byte.
- **458 can be reached:** 420 read more litres, 38 read the same (the lift is at one end and the 50/50 rail at the other). None reads
  less than it did, and none reads more than the same board with its lifts taken away.
- Under the old rule by name, all 937 still read their recorded figures.
- RAILS' sections are unchanged on all 937; they move in plan 02.
- With six and with eight channels the walls stand straight up and the 3D surface is closed. Boards 3/4" and 1/2" thick with a 1/2"
  belly entry end their foam in one clean point, at the very place they did before. There is no step as a lift comes up from nothing
  beside a deep concave.

## Records that moved, each made again by its own script

- `phase17-channel-litres-today.json`: six boards, the Longboard with a Rolled Vee and 4, 6 or 8 channels, hard and soft tail. A Rolled
  Vee under a 50/50 rail is what this changes. (Its line saying which commit made it moved too.)
- `browser-file-digests.json`: four One Long Sheets, `longboard|hard|rolled-vee|8` and `longboard|soft|rolled-vee|4`, `|6`, `|8`. Their
  printed litres read a tenth more.

Tests reworded because the board now behaves differently, no figure typed: the Longboard's Tri-Plane takes exactly nothing
(`design.test.ts`); on the Longboard a Rail Roll never adds litres, where it used to take some every time
(`bottom-rail-roll.test.ts`); the two named fits gained the new field (`volume.test.ts`); and the first half of
`phase17-channel-litres.test.ts` reads the old rule by name.

## The saved-boards report

On the development copy:

```
belly-rail report: 11 saved boards; 11 open; 0 with a cut that lifts a Symmetrical rail; 0 whose litres move
largest move: none
boards with no lift or no Symmetrical rail that moved: 0
```

For the founder, before the go-live (production, read only):

```
CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-saved-boards.ts --belly-rail-report
```

The last line must say 0. Anything else means stop.

## Opening a board file, before and after

| File | Largest miss before | after | Time before | after |
|---|---|---|---|---|
| S1 | 1.6689 mm | 1.6689 | 0.6 s | 0.6 s |
| S2 | 2.0804 | 2.0804 | 2.2 | 2.1 |
| S3 | 1.1983 | 1.1983 | 0.9 | 0.9 |
| S4, the log | 1.6442 | **1.4141** | 3.1 | 2.5 |
| S5 | 0.9259 | 0.9259 | 1.9 | 1.8 |
| S6 | 1.4162 | 1.4162 | 0.6 | 0.7 |
| S7 | 2.5211 | 2.5211 | 1.3 | 1.5 |
| S8 | 2.5211 | 2.5211 | 1.3 | 1.5 |
| S9 | 2.1966 | 2.1966 | 3.8 | 3.9 |
| S10 | 1.4528 | 1.4528 | 3.9 | 1.4 |
| S11 | 1.7613 | 1.7613 | 1.8 | 1.6 |
| S12 | 55.4884 | 55.4884 | 1.6 | 1.6 |
| S13 | 55.4884 | 55.4884 | 1.5 | 1.5 |
| S14 | 4.9839 | **4.9792** | 3.9 | 3.3 |

No sample file fits worse and none is more than a quarter slower.

**One board does fit worse, and it is ours.** The stock Longboard with a 3/8" belly, exported and opened again, came back before as
Symmetrical with a 1/4" belly, 5.04 mm off in 2.2 s. Now it comes back as ordinary rails with a Tri-Plane and two other cuts, 5.15 mm
off in 4.0 s. The plan says to report this rather than tune it, so nothing was changed. What was found:

- The import was already undecided on our 50/50 Longboards. The flat stock Longboard, which this change does not touch, opens as
  ordinary rails with an invented 7/16" belly. Of eight Longboards tried, 6 came back Symmetrical under the old rule and 4 do now;
  some gained and some lost.
- On all of them the worst spot is the same one, an inch from the nose tip, about 5 mm off whichever reading wins. The import picks
  between two readings that are nearly as close as each other.
- The extra time is the import trying both readings and keeping the first.

Making our own files come back as 50/50 is separate work on the import.

## Deviations from Plan

**1. [Rule 1 - Bug] The plan's formula put foam back beside a concave.** Found in Task 2 by the channel test. Where a concave
sits beside a lift (a Spiral Vee, a rolled nose concave, a belly fading into a concave), the plan's formula left the finished bottom up to 0.35 mm
below the bottom that was cut, and drew channel walls a hair high where no channel had started. Now the rail, as the concave
leaves it, is weighed against the whole cut bottom, with the same sanding. Where a lift stands alone the numbers are the plan's
own. Across the 458 boards, 72 differ from the plan's formula, by 0.0055 L at most, and none of the litres in the plan or
RESEARCH changes at two decimals. **Plan 02 must read `liftedUnderside`, not the formula written in the plans.** Commit abd9dc2e.

**2. [Rule 3 - Blocking] Two files outside the plan's list.** A helper that makes the sixteen boards' files the same way for the
script and the test, and an optional `rails` setting in the order form's test inputs. Commit 9db2d807.

**3. The plan expected the report to list a Tri-Plane as `no change`.** It moves, from 73.45 to 73.63 L, because its planes used to come
off twice. The report says so; `no change` is tested on a board whose vee and 50/50 rail are at opposite ends.

## Checks

- `lib/geometry`, `lib/export`, `lib/models`, `lib/pro-files`: 156 files, 12,494 tests, all passing.
- Every component suite, and the shop, blanks, account and entitlement suites that read a board: 182 files, 5,360 passing, 2 skipped as
  they already were.
- `tsc` and `eslint` clean.
- **Not run here:** the import's spec on the iPhone (`e2e/brd-fit-preview.spec.ts`), which the plan names. Browser specs, the whole unit suite and the
  production build are the coordinator's.

## Known Stubs

None.

## Commits

- 9db2d807 test: 937 boards written down before any foam rule changes
- abd9dc2e fix: a belly on 50/50 rails takes its foam off once
- c9ce2692 feat: the read-only list of saved boards the change moves

## Self-Check: PASSED
