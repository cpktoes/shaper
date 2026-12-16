---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
plan: 04
subsystem: blanks
tags: [plug-rockers, naming, design-store, snapshot, order-form]

requires:
  - phase: 22
    plan: 01
    provides: BlankCurves, BlankRecord.curves / rockerName / rockers, blankRecordShapeSchema naming them, readShippedCatalog
provides:
  - lib/geometry/blank-rockers.ts — BlankRockerEntry, rockerEntries, entryRecord, defaultEntry, isNaturalEntry, naturalEntryFor, curveOfferFor
  - BlankIdentity (exported) with rockerName; blankDisplayLines reads it (note, else plug name, else Natural)
  - the store's applyCustomRocker(spec, naturalCopy?) — swap to Natural and bend in one setState
  - blankCopySchema — a board's blank copy keeps curves and rockerName, never rockers
affects: [22-05, 22-06, 22-07]

actuals:
  tokens: 12000    # chars/4 over the realized diff (48,264 chars across 13 files)
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "One naming helper decides a blank's second line everywhere: custom note, else the plug's rockerName, else Natural"
    - "A plug rocker is stored as a whole blank copy built by entryRecord; the board copy schema drops the catalogue's other entries"

key-files:
  created:
    - lib/geometry/blank-rockers.ts
    - lib/geometry/blank-rockers.test.ts
  modified:
    - lib/geometry/custom-rocker.ts
    - lib/geometry/custom-rocker.test.ts
    - lib/geometry/custom-rocker-text.ts
    - lib/geometry/screen-tiles.ts
    - lib/geometry/screen-tiles.test.ts
    - components/rocker/rocker-viewer.tsx
    - components/design/design-store.tsx
    - components/design/design-store.test.ts
    - lib/models/design-snapshot.ts
    - lib/models/design-snapshot.test.ts
    - components/print-sheets/order-form-page-2.test.ts

key-decisions:
  - "Phase 22 / 22-04: blankCopySchema is z.object(blankRecordShapeSchema.shape).omit({ rockers: true }).pipe(blankRecordSchema) — zod 4.4 refuses .omit on a refined schema, so the shape is re-wrapped, rockers dropped unread, and the one blank rule still judges the rest"
  - "Phase 22 / 22-04: setBlankRocker is now applyCustomRocker(spec) — the rule lives once; applyCustomRocker stores the given Natural copy as given and swaps only when it is a different object from the board's copy"

requirements-completed: [D-08, D-09, D-10, D-12, D-18, D-20]

duration: 20min
completed: 2026-12-14
status: complete
---

# Phase 22 Plan 04: The plug's name and the maker's-curve offer, in the maths and the store — Summary

**A picked plug rocker's name (`Arctic Foam 6'4" MF R-Fish`) now reads through the one helper every blank line already calls; a blank's rockers are listed Natural-first and copied as whole blanks by pure, tested helpers; the store can swap a plug board to Natural and bend it in one Undo step; a saved board keeps its plug and never drags the catalogue's other rockers along; and the order form's Blank line is measured to fit every plug name.**

## What a shaper gets

Nothing new is drawn yet — the chooser, the offer line and the Customize note are 22-05's. What this plan settles underneath them:

- Wherever a blank is named — the BLANK button, the phone's ROCKER tile, the DATASHEET's blank row, the order form's Blank line and the screen-reader names of the side view, the top view and the Customize drawing — the second word is the custom note if the blank is bent, else the plug rocker's name, else `Natural`. A Natural blank reads exactly as it always has. A star on a blank stays per maker and blank, never per rocker.
- Bending a board that was picked on a plug rocker can now put it back on the blank's Natural rocker and set the bend in one step, so one Undo returns the plug.
- A saved board that was picked on a plug reopens on that same plug, with the maker's curves; the catalogue's other rockers are never saved with it.
- Every line the order form can print for a blank — every blank, every rocker it comes in, with the widest placement note any board can carry — fits its 159.5 mm field with no ellipsis.

## Measured

- The shipped catalogue in this worktree holds one plug line: `US Blanks 5'0"W Wake Surf` (22-01's US Blanks file). The every-blank test is data-driven and will cover every Arctic plug name after 22-02 merges, with no change.
- The explicit plug case puts `Reverse Rocker` on the widest maker-and-name in the shipped catalogue, `Marko Foam 10'0" MK-SUP-STD`: `Marko Foam 10'0" MK-SUP-STD Reverse Rocker — centered` measures **123.7 mm** against the 159.5 mm rule — about 36 mm to spare (the test asks for at least 10).

## Gates

- `npx tsc --noEmit -p tsconfig.json` (after `npx next typegen`) — EXIT=0
- `npm run lint` — EXIT=0 (one pre-existing warning in lib/db/import-designs-action.test.ts, untouched)
- `npx vitest run lib/geometry` — EXIT=0, 99 files, 10,389 tests (Task 1's code; 467 s under load)
- `npx vitest run components/design lib/models` — EXIT=0, 32 files, 958 tests
- `npx vitest run components/print-sheets` — EXIT=0, 22 files, 831 tests
- `npx vitest run --testTimeout=120000` (whole suite) — EXIT=1: 325 files, 16,559 passed, 2 skipped, **4 failed**, 999 s. None is this plan's:
  - `lib/db/blanks.test.ts:108` — the known pre-existing failure 22-03 fixes (the stand-in now reads the overlay).
  - three `lib/geometry/shaping-bay.test.ts` cases (the 120" board, Raise ±60°, fin points on every preset) — **timeouts** (`Test timed out in 120000ms`, 122–145 s each) with another executor's suites running beside this one; nothing this plan changed is in the 3D shaping bay. Re-run alone: `npx vitest run lib/geometry/shaping-bay.test.ts --testTimeout=300000` — EXIT=0, 166 passed (203 s), and the same file passed inside the earlier `lib/geometry` run.

## Deviations from Plan

1. **[Plan truth — zod 4.4] `blankRecordShapeSchema.omit({ rockers: true })` throws.** Zod 4.4.3 refuses `.omit()` on an object schema that carries refinements (`.omit() cannot be used on object schemas containing refinements`), and the shape schema carries the tail-to-nose refine. Implemented as `z.object(blankRecordShapeSchema.shape).omit({ rockers: true }).pipe(blankRecordSchema)`: the shape is re-wrapped without its refine, `rockers` is dropped unread, and the result is piped through the existing `blankRecordSchema` so the one blank rule (bounded, tail to nose, pickable) still judges the copy — no rule is duplicated. The acceptance grep `omit({ rockers: true })` still finds it. `blankRecordSchema` stays exported unchanged for the saved-blanks reader. A malformed `rockers` value on a board's copy is now dropped rather than rejecting the board (tested).
2. **[Shape] `setBlankRocker` delegates to `applyCustomRocker`.** The plan asked for both "keep setBlankRocker as it is" and "have it delegate to the shared body so the rule lives once"; it is now `const setBlankRocker = (spec) => applyCustomRocker(spec)`, behaving exactly as before for its callers (customize-rocker-dialog.tsx, untouched). The store's source-contract tests that pinned setBlankRocker's body now pin applyCustomRocker's body plus the one-line delegation, and the four handler lists (may-assign-blank, blank moves, starts-the-board) name applyCustomRocker in its place.
3. **[Test idiom] The store tests are source-contract tests**, as the file's idiom is (the store is a React provider and the suite runs in node): they pin one `noteEdit` and one `setState` in applyCustomRocker, the swap and the bend inside that one update, the lock check first, the no-op rule, and that the body never writes `rockerName` or `rockers` — the copy stored is exactly the Natural entry given.
4. **[Reading] `applyCustomRocker` stores the given copy as given.** The plan's truth says it "drops rockerName": a true Natural entry (`defaultEntry` of a record with a Natural) carries none, so the plug's name is gone. On a D-18 blank (no Natural file) the default entry carries its own plug name (`MO6`) — the store keeps whatever the caller passes, and the line shows the custom note anyway (the note wins). 22-05 passes `naturalEntryFor(copy, catalogue)`.
5. **[Kept] `entryRecord` keeps the record's `deckLengthMm` on a plug entry.** The plan names identity and link fields plus the entry's length, litres, stations and curves; the deck length is the CSV's printed figure and nothing on screen reads it today.

## Needs the founder

None.

## Threat Flags

None beyond the plan's register. T-22-14 is mitigated as planned (a board copy drops `rockers`; `rockerName` held to the 20-character rule — a 21-character name is refused, tested); T-22-16 by applyCustomRocker's one setState, pinned by the store test.

## Commits

- `de83c3e1` feat(22-04): a picked plug rocker's name reads wherever the blank is named
- `ea33c67f` feat(22-04): bending a plug-rocker board starts from Natural in one undo step; a saved board keeps its plug
- `0636b651` test(22-04): the order form's Blank line fits every plug rocker's name

## Self-Check

## Self-Check: PASSED

Both created files found on disk; commits de83c3e1, ea33c67f and 0636b651 found in `git log 0ac0e736..HEAD`; `blankStarIdentity`'s body and doc comment are untouched; no file outside the plan's `files_modified` changed.
