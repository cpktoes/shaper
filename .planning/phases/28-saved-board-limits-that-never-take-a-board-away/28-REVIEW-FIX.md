---
phase: 28-saved-board-limits-that-never-take-a-board-away
fixed_at: 2026-12-28T04:05:40Z
review_path: .planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 28: Code Review Fix Report

**Source review:** `28-REVIEW.md` (2 warnings, 6 notes)
**In scope:** WR-01, WR-02, IN-01. All three are fixed. No word a shaper reads was added or changed.

Each new test was run on the old code first and seen to fail there, then run again after the fix.

## Fixed

### WR-01: the full-rack window could open over a board opened since the press

**Commit:** `ff7c26d5`
**Files:** `components/design/design-store.tsx`, `components/design/use-rack-full-check.ts`, and the tests
`design-store.test.ts`, `rack-full-check.test.ts`, `e2e/late-answers.spec.ts`

**What changed:** the design store now offers `boardOnScreenNow`, which reads the counter it already keeps for the board
on screen, at the moment of asking. A press that has to wait for a fresh count remembers that number. If any other
board, saved or not, has the screen when the answer lands, the press is over: no window and no name box. The check sits
in the one hook that Save and the tab band's "Untitled" both use, so both are covered. A press with nothing to wait for
takes the same path as before.

**Differs from the review:** the review said this check could replace the older "a saved board has the screen" test. That
test is kept beside it. A first save can finish while a second press waits, and then the same board is on screen but
saved; the counter does not change for that, and only the older test stops the window.

**Proof:**
- `rack-full-check.test.ts`: another board on screen, with the fresh count full, with room and unreadable: three cases,
  red before and green after, plus a pin on the source for the order of the check.
- `design-store.test.ts`: a pin on the reader, red before and green after.
- `late-answers.spec.ts` la5 (Save) and la6 (Untitled in the tab band): the rack is still full after the switch. On the
  old code the window opened over the second board in both; now it does not, and the second board's own press opens its
  own window. la4 is unchanged in what it checks; its stretched wait moved into a helper the three share.

### WR-02: Import could promise a board and add nothing

**Commit:** `2483c336`
**Files:** `components/account/import-designs-view.tsx`, and the tests `import-designs-view.test.ts`,
`e2e/board-limits-import.spec.ts`

**What changed:** when no tick list is drawn, the one board that fits is ticked, whatever became of its tick before. The
rule is in `ticksAfterRefit`, the pure function in the view file that every change to the list already goes through, so
`import-designs-section.tsx` needed no edit.

**Side effect, on purpose:** a shaper who unticks the new board, turns copies off and then on again finds the new board
ticked, because the page had just said it would be added.

**Proof:**
- `import-designs-view.test.ts`: one case for each of the review's two routes, red before and green after. A single board
  that still does not fit stays a list and stays unticked.
- `board-limits-import.spec.ts` bi17: the first route in a browser. The old code ended with "Nothing was added. 1 already
  on your account was left as it was."; now it adds the board.

### IN-01: `countPrivateBoards` had no caller

**Commit:** `c90b510e`
**Files:** `lib/db/queries.ts`, `lib/private-boards-route.test.ts`

**What changed:** a search of the app, the library, the scripts and the tests found no caller, so the function and its
import are gone. The test lines that read its text are replaced by one that holds `lib/db/queries.ts` to no count of its
own (red before, green after). The rest of that test is unchanged.

## Left as they are

IN-02, IN-03, IN-04, IN-05 and IN-06 were not in scope and nothing was changed for them.

## Where the checks ran

In the fixer's own worktree, on the code of the three commits together (nothing changed between the checks and the
commits).

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, 0 errors, 3 warnings, all in test files these fixes did not touch |
| vitest: `lib/private-boards-route.test.ts lib/db lib/entitlements lib/account components/design components/account components/limits` | 51 files, 1736 tests passed, exit 0 |
| Playwright, `desktop` and `iphone`: `late-answers`, `board-limits-import`, `board-limits`, `board-limits-strip` | 118 passed, 22 skipped, 0 failed, exit 0 |

The 22 skips are the specs' own: `late-answers.spec.ts` runs on the computer only (6 on the iPhone, la5 and la6 among
them), and the phone-size cases skip on the computer (16).

---

_Fixer: Claude (gsd-code-fixer)_
