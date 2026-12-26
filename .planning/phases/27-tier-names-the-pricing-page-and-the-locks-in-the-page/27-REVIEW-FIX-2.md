---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
fixed_at: 2026-12-26T23:00:00Z
review_path: .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-REVIEW-2.md
iteration: 2
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 27: Fix Report for the Second Review

**Base commit:** 2ac50782

The three findings in scope (CR-01, CR-02, WR-01) are fixed, and one production-build case is added. All checks ran in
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
- A first save still applies its answer to whatever board is on screen when it lands (`saveForFirstTime` and
  `markSaved`). A shaper who pressed Save and opened another board before the answer would give that board the first
  one's saved row, and its next save would write over it. This fix guards later saves only.
- The rack's "is this the board open in the editor" check is read from the rack as it was when the shaper left it, for
  the Shop choice as for the lock. A shaper who went back, opened a different board and only then had the first request
  fail would have the wrong board's mark moved. Its next save puts it right.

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
