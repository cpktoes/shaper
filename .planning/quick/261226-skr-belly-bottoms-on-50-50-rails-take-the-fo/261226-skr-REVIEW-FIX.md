---
phase: 261226-skr
fixed_at: 2026-12-27
review_path: .planning/quick/261226-skr-belly-bottoms-on-50-50-rails-take-the-fo/261226-skr-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Quick 261226-skr: Code Review Fix Report

**Findings in scope:** CR-01, WR-01, WR-02, IN-01, IN-05. All fixed. IN-02, IN-03, IN-04, IN-06 and IN-07 were left alone
on instruction.

No app maths, screen or shaper-facing wording changed. The only non-test code changed is the founder's read-only report,
the script that runs it, and two record scripts.

## Fixed Issues

### CR-01: the report's last line said 0 when boards were skipped (fixed: requires human verification)

**Files:** `lib/models/belly-rail-report.ts`, `lib/models/belly-rail-report.test.ts`, `scripts/check-saved-boards.ts`
**Commit:** e3484062

- A board that did not open, whose litres are not finite, or on which the maths throws, is counted as could not be
  checked. Litres finite under one rule only also count, and that board's short id is listed.
- A board that moved and should not have is listed with its short id and litres.
- The last line is the all-clear sentence only when every saved board was checked and none moved wrongly. Otherwise it
  starts with STOP, including when no boards were read at all.
- The script exits 1 on a STOP. It still does one select and prints no names, accounts or board names.
- Beyond the finding: the script now prints this report after its "boards that do not open" lines, so the verdict is the
  last line on the screen. Those lines are unchanged.
- Beyond the finding: the report's first line says "could not be checked" where it said "did not open".

### WR-01: the "moved but shouldn't" count compares the new code with itself

**Files:** `lib/models/belly-rail-report.ts`, `lib/models/belly-rail-report.test.ts`
**Commit:** f3d3111c (the injectable litres functions came in with e3484062)

The header comment now says what the count proves (the report sorts boards as the maths does) and what proves the other
boards unchanged (`symmetrical-lift.test.ts` against the 937-board record, which holds test boards, not saved ones).
Tests force every STOP and the all-clear line. The not-a-number row is made with injected litres: none of the saved-board
fields tried gives a NaN by itself (each throws or is ignored), so a NaN length is tested as a throwing row.

### WR-02: the new numbers were pinned only loosely

**Files:** `scripts/extract-symmetrical-lift-after.ts` (new), `lib/geometry/__fixtures__/symmetrical-lift-after.json`
(new, generated), `lib/geometry/symmetrical-lift.test.ts`, `lib/pro-files/symmetrical-lift-files.test.ts`
**Commit:** bc9a0712

458 boards in reach (litres, section digest, blend ends, RAILS sections and dome tops) and 9 file boards (.brd, STEP,
3D .dxf, both order forms) are compared exactly. The `before` record is untouched and the existing assertions remain.

### IN-01: the record named a commit whose code does not make its numbers

**Files:** `scripts/extract-phase17-channel-litres-today.ts`, `lib/geometry/__fixtures__/phase17-channel-litres-today.json`
**Commit:** 7f2f705b

Re-run by the script, now naming f3d3111c. Only the provenance line changed. The script now says so when the maths under
`lib/geometry` is uncommitted.

### IN-05: a loosened assertion

**File:** `lib/geometry/bottom-rail-roll.test.ts`
**Commit:** d64fd016

On the Longboard, a 1/8" or 1/4" Rail Roll now must equal the flat litres exactly; 3/8" must be strictly less, and 1/2"
less again.

## Verification

Run in the checkout `.claude/worktrees/photo-trace-int` (branch `turn-on-pro`) directly, one vitest file at a time.

| Test file | Passed |
|---|---|
| `lib/models/belly-rail-report.test.ts` | 16 |
| `lib/geometry/bottom-rail-roll.test.ts` | 81 |
| `lib/geometry/phase17-channel-litres.test.ts` | 106 |
| `lib/pro-files/symmetrical-lift-files.test.ts` | 18 |
| `lib/geometry/symmetrical-lift.test.ts` | 42 |

`tsc --noEmit` exit 0; eslint clean on the changed TypeScript files. No browser test, build or database command was run,
so `check-saved-boards.ts` itself has not been run.

---

_Fixed: 2026-12-27_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
