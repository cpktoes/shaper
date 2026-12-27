---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
fixed_at: 2026-12-26T23:00:00Z
review_path: .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-REVIEW-2.md
iteration: 2
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 27: Fix Report for the Second Review

**Base commit:** 2ac50782

The three findings in scope (CR-01, CR-02, WR-01) are fixed, one production-build case is added, and two faults found
along the way are fixed too. All checks ran in
this fix's own worktree, not the main checkout.

## Fixed

### CR-01: a design screen went on saying Private after the board was made public somewhere else

**Commit:** `a8f1ee49`
**Status:** fixed: requires human verification (state handling; the save path itself can't be driven in the signed-out suite)

- Every save of a saved board now answers with where the board stands (public, private or hidden), read from the row the
  update wrote. No extra statement, and nothing about what is written or who may write changed.
- The open board takes that answer, so its mark is right from the first save after a change made in another tab or on
  another device. A locked board's answer carries nothing and changes nothing.
- A save that answers after another board has been opened now changes nothing about that board: not its mark, its lock,
  its saved state or its failure count. Before, the answer was applied to whatever board was on screen.
- A copy kept in the browser is now written with a mark (`shopSeen`). A copy without it that says private shows no mark,
  since it may have been filled in from no word at all. Public and hidden from an older copy are kept.

### CR-02: a board opened while its Shop choice was still on its way kept the choice after a failure

**Commit:** `f1c940f5`

- After a failed or refused tick, and after a failed Unhide, the board open in the editor goes back to what the server
  holds, the way the lock already did.
- Three new browser cases (`pm17` to `pm19` in `e2e/shop-mark-on-pages.spec.ts`): a lost request, a refused name and a
  failed Unhide. All six runs (computer and iPhone) failed on their last check before the fix and passed after it.

### WR-01: "private" stood in for "no saved board" and "no word from the server"

**Commit:** `4dd14aa7`

All five places now read as not known, which draws no mark. A first save whose answer lacks the field draws nothing.

### Added: the private boards count on a production build

**Commit:** `b5a8cbd8`

One case in `e2e/prod/test-rack.spec.ts`: signed out with the practice rack's session cookie, the count answers
`{ "used": null }` and is never stored. The file set no cookies of its own, so the case uses the suite's shared
`freshPracticeRack` helper. It has **not been run**.

## Set aside

- IN-01 and IN-04 stay as they are; IN-02 and IN-03 go to Phase 28.
- The brief asked for the practice rack's stand-in for the save action to answer the same way. There is no such
  stand-in: signed out, the save refuses with "Sign in to save a board." The stand-ins cover the lock, the name, public or
  private, Unhide and the order only, so there was nothing to change.

## Found along the way, not changed

- `components/entitlements-provider-source.test.ts` fails one case, on `components/setup/board-name-prompt.tsx`: it
  looks for `const premium = useEntitlements().has("private-by-default");`, and the save box now takes `has` out of
  `useEntitlements()` with its other values. Neither file differs from the base commit, so it failed before this work.
  The test's line needs to follow the component.
- Two more were found in the save and rack paths and are now fixed: see the next section.

## Two more, found while fixing and then asked for

### A first save's answer landed on whatever board was on screen

**Commit:** `30b17cfc`
**Status:** fixed: requires human verification (a real first save needs a signed-in browser)

- A shaper who pressed Save and opened another board before the answer had the second board handed the first one's
  saved row and name, so its next autosave wrote over the first board.
- A counter now moves each time a different board takes the screen: a preset, a saved board, a board file, and the board
  brought back on load. These are the only four writes of a whole board. An edit, a rename, Undo, a lock and a Shop
  change leave it alone.
- An answer for a board that has left the screen, good, refused or lost, changes nothing and asks nothing. The first
  board is on the rack. A lost or refused one is only logged.
- A Save on the second board while the first is on its way now sends its own.
- An edit made to the same board between the press and the answer was marked saved. It now stays unsaved, and autosave
  sends it.
- **Tests:** source tests in `design-store.test.ts`. The practice rack cannot answer a first save (signed out,
  `saveModel` refuses), and no stand-in was added. The three behaviours were also driven once in a real browser with a
  temporary local edit to `saveModel` and a temporary spec, both deleted and never committed. Before the fix the second
  board held the first one's row and name and the edit read as saved; after it, neither did, and two saves went out.
- **No second save when nothing was edited:** `designSnapshotFields` is memoised on state slices, so it keeps its
  identity across a re-render with no edit. Checked the same temporary way, with the server re-render a real save
  triggers added: on an untouched stock board and on a preset, the board read as saved and exactly one save went out.

### A late answer about one board changed another board's lock or Shop mark

**Commit:** `8b58ebf8`

- `setOpenBoardLocked` and `setOpenBoardShop` now take the board's id and apply only when that board is open, decided in
  the store. The rack's own frozen check is gone. The top bar's Unlock had the same late answer and names its board too.
- **Tests:** source tests, and `pm20` in `shop-mark-on-pages.spec.ts`, which failed on both devices before the fix.

### Seen on the way, not changed

- While a first save is on its way, the top bar's Save reads "Saving…" and cannot be pressed even on a different board.
  The name in the tab band still saves it.
- A first save refused for want of a display name is remembered by the Save button. If the shaper dismisses that box,
  opens another board and picks a name later, the button saves the new board under the old name, as a new board.
- The rack's Rename and Delete still compare with the board that was open when they were pressed. A very late Delete
  answer could unlink a different board, whose next Save would then make a second copy of it.

## Checks

- **Unit (vitest, two workers):** 105 files, 3,727 tests: 3,726 passed, 1 failed (the save box source check above).
- **Browser** (computer and iPhone, one worker, webpack, port 3168): `shop-mark-on-pages`, `shop-make-public` and
  `open-board-reload` gave 80 tests: 56 passed, 23 skipped by their own device rules, 1 failed. The failure was a
  timing guard ("a name typed a moment before a reload still comes back": 396 ms against a 250 ms limit) with the load
  at about 36. Run alone it passed. One earlier try at that lone rerun never started, because the test server did not
  come up in two minutes with the load near 90.
- **Type check:** clean. **Lint** on the touched files: no errors; two unused-argument warnings in
  `lib/shop/public-board-needs-name.test.ts`, on lines this fix did not write.
- **Not run:** the production-build suite, the full unit run and the full browser suite.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
