---
phase: quick-261215-s5k
plan: 01
subsystem: shop
tags: [shop, display-name, save, duplicate, make-public, import, server-gate]
status: complete
requires:
  - phase: 21-community-board-shop
    provides: D-04 as amended by D-36 (every Shop board shows its maker), D-39 (a null display name means none chosen yet), the Pick a display name box
provides:
  - a "no-display-name" refusal on the server for every write that would put a board in the Shop
  - the Pick a display name box opening on that refusal, even when a stale tab thought a name was there
  - the top bar's Save finishing a first save by itself once the name is in
affects: [save, duplicate, make-public, import-my-designs, community-provider]
actuals:
  tokens: 13700   # chars/4 over the realized diff (54,862 characters across the four commits, 16 files)
  tasks: 2
  commits: 4
tech-stack:
  added: []
  patterns:
    - "the server asks the browser: a refusal answer opens a dialog through the community provider's askForDisplayName, and a saved name clears the ask"
key-files:
  created:
    - lib/shop/public-board-needs-name.test.ts
  modified:
    - app/design/actions.ts
    - app/actions/account.ts
    - lib/db/queries.ts
    - lib/shop/shop-refusal.ts
    - lib/shop/display-name-choice.ts
    - lib/shop/display-name-choice.test.ts
    - lib/db/ownership.test.ts
    - lib/db/import-designs-action.test.ts
    - components/community-provider.tsx
    - components/community/display-name-dialog.tsx
    - components/design/design-store.tsx
    - components/design/save-button.tsx
    - components/setup/board-name-prompt.tsx
    - components/setup/board-name-prompt.test.ts
    - components/setup/board-rack.tsx
decisions:
  - "The server reads the account's display name itself (readDisplayNamePreference with the session's own id) before any write that makes a board public; the browser's idea of whether a name exists is never trusted"
  - "Importing never refuses: with no display name every board comes in private, the same way a name the Shop can't show already does (D-17 precedent)"
  - "A private write never reads the name: a Pro shaper's boards, every later save of a board already saved, renames, locks, deletes, and Make private"
  - "No migration and no new exported action"
metrics:
  duration: about 80 minutes, most of it the full unit suite (12 minutes) and the browser gates (15 minutes)
  completed: 2026-12-15
---

# Quick 261215-s5k: a board can't go into the Shop from an account with no display name — Summary

## What changed, in plain English

Every board in the Community Board Shop shows who shaped it. Until now the only thing that
made sure a shaper had a name was the Pick a display name box on the screen. A save that got
around the box (a tab left open from before, a name check that failed, a brand-new sign-up
whose Save went through before the box appeared, or a hand-made request) could put a board in
the Shop with no "Shaped by" line on its card.

Now the server checks the account itself. With no display name:

- **A free shaper's first save of a new board** is stopped. Nothing is saved, nothing goes in the
  Shop, and the Pick a display name box opens. That includes the first save of a copy opened from
  the Shop. Once the name is saved, a board being saved from the **top bar's Save** finishes saving
  by itself. A board named in the tab band's **Untitled**, and the Save prompt, close so the name
  box is the only thing on screen; press Save again after the name.
- **Duplicate** and **Make public…** (and a Pro shaper's Make public tick) are stopped the same
  way, nothing written, the name box opens. Press the button again once the name is saved.
- **Import my designs** still brings in every board, but private. Make public… is the way in once
  a name is chosen.

A shaper who has a name sees no change at all, anywhere. A Pro shaper's private boards, every later
save of a board already saved, renames, the lock, deleting, and Make private never look at the name,
so an autosave is never held up.

## The four server paths covered

1. A free shaper's first save (`saveModel` with no board id), which also covers Open as a Copy from the Shop.
2. Duplicate (`duplicateModel`).
3. Make public, from the rack's confirm and from a Pro shaper's tick (`setModelPublic(id, true)`).
4. Import my designs (`importMyDesigns`): goes private instead of being refused.

## Left alone on purpose

- `saveModel`'s update path, rename, the lock and delete: they never change whether a board is in the Shop (D-01, D-05), and refusing an autosave would cost a shaper their edits.
- The founder's Unhide: it only lifts a hidden mark, and its caller is the founder, who has a name. After this fix every board that enters the Shop has a named owner, and a name can never be cleared once chosen (D-36).
- The signed-out practice-rack stand-ins: no account, and the browser suite relies on them.
- No database change and no migration (a null display name already means none, D-39).

## Commits

- `c5bfd410` test: a first save with no display name must be refused and open the name box
- `d8f8d27b` fix: a first save from an account with no display name no longer puts a board in the Shop (tracer)
- `e3304548` test: Duplicate, Make public and Import must also wait for a display name
- `a7d5cdec` fix: Duplicate, Make public and Import also wait for a display name

## Gate results

| Gate | Result |
| --- | --- |
| Named unit files + `npx tsc --noEmit` (tracer, before Task 2) | pass, tsc exit 0 |
| `npm run lint` | EXIT 0 (0 errors; 3 warnings, 2 of them the same unused-argument pattern in the new test file copied from the existing import test) |
| `npx tsc --noEmit` | EXIT 0 |
| `npm test` (whole unit suite) | EXIT 1 on the first run: 2 files failed with 5000 ms load timeouts (`lib/blanks/shape3d-generated.test.ts`, `lib/geometry/guide-rails.test.ts`), 16,667 tests passed. Both re-run alone: EXIT 0, 46 passed. Neither touches this change |
| Scoped browser specs on desktop, iPhone and Android (port 3150): shop-make-public, board-rack, board-rack-phone, shop-display-name-choice, shop-display-name, board-name-band, shop-mark-on-pages | 212 passed, 175 skipped (the specs' own per-project skips), 0 failed, 14.7 min |
| `npm run test:e2e:prod` (port 3107) | PROD EXIT 0, 57 passed |

TDD: each task's tests were committed first and shown failing (5 red in Task 1, 8 red in Task 2), then the fix went green.
No browser spec can drive a signed-in refusal (fake Clerk keys); the server gates are proved by the mocked-database tests in
`lib/shop/public-board-needs-name.test.ts` and `lib/db/import-designs-action.test.ts`, pinned in `lib/db/ownership.test.ts`,
and the store-to-box and rack-to-box wiring by source pins.

## Deviations from Plan

None. The plan was executed as written. One small design detail beyond the plan's wording: the Save button's resume effect watches both the display name and the server's ask, so a stale tab that already held a name still finishes its save once the name box saves.

## Known Stubs

None.

## Threat Flags

None. The extra read is one select of one column on the session's own id, only on a free shaper's public write (T-s5k-01..03, 06 as planned).

## Notes for the founder

- The test files show a small amount of the same "unused argument" lint warning the existing import test already carries; no new lint errors.
- Nothing was pushed. The founder-run production migration step does not apply: there is no migration.

## Self-Check: PASSED

- Commits `c5bfd410`, `d8f8d27b`, `e3304548`, `a7d5cdec` exist in `git log`.
- `lib/shop/public-board-needs-name.test.ts` exists; the three changed files named above are committed.
- Servers on 3150, 3151 and 3107 are stopped.
