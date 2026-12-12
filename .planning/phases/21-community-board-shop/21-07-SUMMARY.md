---
phase: 21-community-board-shop
plan: 07
subsystem: geometry-display
tags: [units, litres, rule-2, housekeeping]
requires: ["21-01"]
provides: ["one litres formatter for every surface", "units-ledger case forbidding a sixth hand-written litres figure"]
affects: ["lib/geometry/summary-line.ts", "lib/geometry/blank-reasons.ts", "lib/geometry/guide-volume.ts", "components/print-sheets/order-form-words.ts", "components/template/build-template-pdf.ts", "lib/units-isolation.test.ts"]
tech-stack:
  added: []
  patterns: ["one formatter per kind of number (CLAUDE.md Rule 2)", "ledger test walks lib/, components/ and app/ for a hand-written unit term"]
key-files:
  created: []
  modified:
    - lib/geometry/summary-line.ts
    - lib/geometry/blank-reasons.ts
    - lib/geometry/guide-volume.ts
    - components/print-sheets/order-form-words.ts
    - components/template/build-template-pdf.ts
    - lib/units-isolation.test.ts
decisions:
  - "The existing print-surface litres guard (a litres line may not call a display formatter) now sets the name formatLitres aside first: it is the one litres formatter and takes no system, so it is what that guard wants a litres line to call."
  - "The ledger regex requires a space before the L, so an SVG path's L command (toFixed(1)}L...) in bottom-draw.ts is not mistaken for litres."
  - "Test files are outside the ledger walk (two tests, guide-volume.test.ts and dimension-fit.test.ts, type the expected string on purpose and are not edited)."
status: complete
actuals:
  tokens: 9000
  tasks: 2
  commits: 2
---

# Phase 21 Plan 07: One litres formatter for the whole app Summary

Every litres figure in the app is now written by `formatLitres` in `lib/geometry/units.ts`, and the units ledger fails any file that writes `toFixed(1)} L` on its own again.

## What changes for the shaper

Nothing visible. The order form's cells, the Full Sized Template's dims row, the GUIDE's VOLUME card lines, the Pick a Blank rows, and every rack, preset and Shop card read exactly as they did, to the character. This is housekeeping so that the figure a shaper reads for a board's litres comes from one place and cannot drift between screens.

## The five sites

1. `lib/geometry/summary-line.ts` — `formatSummaryLine`'s litres term (rack and preset cards).
2. `lib/geometry/blank-reasons.ts` — `blankRowVolume` (BLANK button, Pick a Blank cards; keeps its `null` branch).
3. `lib/geometry/guide-volume.ts` — the local `quickLitres` helper is deleted; its two uses call `formatLitres`.
4. `components/print-sheets/order-form-words.ts` — `volumeLitresText` (the order form's volume cell).
5. `components/template/build-template-pdf.ts` — the dims row's `Volume ` term (prefix kept).

## Tasks and commits

| Task | Commit | What |
| ---- | ------ | ---- |
| 1 (tracer) | 612fb00a | Five sites call `formatLitres`; no expected string edited |
| 2 | 23766037 | Ledger case in `lib/units-isolation.test.ts`; the print-surface litres guard lets `formatLitres` through |

## Verification

- Task 1's tests (`lib/geometry/summary-line`, `blank-reasons`, `guide-volume`, `components/print-sheets`, `components/template`): 30 files, 1670 passed, 2 skipped, EXIT 0 (run with a 120 s test timeout because four other executors share the machine).
- `lib/units-isolation.test.ts`: 45 passed.
- Red proof: restoring `${volume.toFixed(1)} L` in `order-form-words.ts` made the new ledger case fail naming that file ("expected [ 'components/print-sheets/order-form-words.ts' ] to deeply equal []"); the revert was undone.
- `npx tsc --noEmit`: EXIT 0.
- `npm run lint`: EXIT 0 (one existing warning in `lib/db/import-designs-action.test.ts`, not this plan's file).
- `git diff --stat` names nothing under `lib/export` and nothing in `lib/geometry/units.ts`.

## Gate table

| Gate | Result |
| ---- | ------ |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors, 1 existing warning in an unrelated test file) |
| Unit files of the five sites + `components/print-sheets` + `components/template` | 30 files, 1670 passed, 2 skipped, EXIT 0 |
| `lib/units-isolation.test.ts` | 45 passed (also after the red proof was undone) |
| Full `npm test` | Started, then replaced by the orchestrator's ruling (machine load over 180). The run had finished once: 243 of 292 files passed, 283 tests failed in 49 files. Of the 283, 281 were "Test timed out in N ms" under load and 2 were wall-clock assertions in `lib/geometry/brd-fit.test.ts` (`< 1000` ms read 5049 ms; a reuse-faster-than-search comparison 2675 vs 2452 ms) — no wrong value anywhere, and none of the failing files is one of this plan's six. A re-run of those 49 files alone at a long timeout was started and then stopped on the orchestrator's word, so they are NOT shown green here. |
| Print specs / browser | `e2e/guide-volume.spec.ts` (the one spec that reads the GUIDE's litres line) could not start: the suite's dev server cannot resolve the symlinked `node_modules` from inside a worktree (Turbopack: "Symlink [project]/node_modules is invalid"). Not run. |
| Full unit suite and the rest of the print specs | Deferred to the orchestrator's post-merge gate on the merged tree. |

The litres strings themselves are proven by the unit tests that type them (summary line, blank reasons, GUIDE volume, order-form words, template PDF), which all passed with no expected string edited.

## Deviations from Plan

**1. [Rule 1 - Bug] The existing print-surface litres guard rejected the new call**
- **Found during:** Task 2 (first run of `lib/units-isolation.test.ts`)
- **Issue:** the guard "no print surface composes a litres figure on a line that also names a display formatter" matched the name `formatLitres` itself on the template and order-form lines.
- **Fix:** the line is checked with `formatLitres` removed; any other `format*` call on a litres line still fails. No expected value changed.
- **Files modified:** `lib/units-isolation.test.ts`
- **Commit:** 23766037

**2. [Rule 1 - Bug] The plan's suggested regex also matched SVG path strokes**
- **Found during:** Task 2
- **Issue:** `toFixed(1)\s*\}?\s*...\s*L\b` matched `${x.toFixed(1)}L${...}` path text in `lib/geometry/bottom-draw.ts`.
- **Fix:** the pattern requires whitespace before the `L` (`\s+L\b`), which a litres figure always has; a self-test case pins both spellings and the path text.
- **Commit:** 23766037

Also: an orphaned doc comment above `stepLitres` in `guide-volume.ts` was removed with the helper it described.

## Known Stubs

None.

## Threat Flags

None.

