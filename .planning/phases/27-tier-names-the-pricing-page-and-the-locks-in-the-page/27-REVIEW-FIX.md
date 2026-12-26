---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
fixed_at: 2026-12-26T04:04:00Z
review_path: .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 27: Code Review Fix Report

**Fixed at:** 2026-12-26
**Source review:** `.planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 4 (WR-01, WR-02, IN-02, IN-06)
- Fixed: 4 (WR-02 marked "requires human verification", with the reason)
- Skipped: 0
- **Where the work and every check ran:** in the fixer's own worktree, `.claude/worktrees/agent-ae2c88a47b98915b8`, on branch `worktree-agent-ae2c88a47b98915b8`, started from `c6b09c99`. Nothing pushed, merged or deployed; no production or database command run; no `.env*` file read or named; no new package.

## Not in this pass

| Finding | Where it is being handled |
|---|---|
| IN-01 (the sign-in card's ground and edge over a lock window) | Another agent, at the same time |
| IN-03 (the rack's "can't be made private again" for an unreadable record) | The founder rules on it |
| IN-04 (the sign-in card closing at once) | Another agent, at the same time |
| IN-05 (no stand-in for an unreadable record) | Left for Phase 28, where board limits need the same stand-in |

## Fixed Issues

### WR-01: See Plans from Add Your Logo leaves App Default Settings open over the pricing page

**Files modified:** `components/app-settings-provider.tsx`, `components/app-settings-dialog.tsx`, `e2e/locks-account.spec.ts`
**Commit:** 2c0b9b0d
**Applied fix:** App Default Settings closes when the page's path changes, as the review wrote it. A page drawn again in place (the dev picker), a `#` step and a query leave it open.

**One thing added beyond the review's code.** Closing that way could lose a value, and this fix is the one that shows on the live site. Measured in the browser: on a computer, a fit or tip value typed but not yet left (Deck Skin `1/4"`) was dropped when Back changed the page (it came back `1/8"`). Before this fix the settings stayed open and Done saved it. So a field still being typed in is now left first, and its own save runs. The settings' window carries `data-app-settings` for that.

**What a shaper can change page with today, settings open.** Nothing inside the settings is a link, and the window covers the top bar and screen tiles. That leaves the browser's Back and Forward (the swipe and Android's back with them), and, once charging starts, See Plans. With the field saved as above, closing loses nothing found: the brand's lines save as the window goes (measured), a logo still being read is handed to the app-wide brand store whether or not the window is open (read from the code), and everything else in the window saves on the press. The Display name box uses the same save-on-leave, but the suite has no signed-in account to show it, so it is covered by the same line and not separately measured.

**One edge the address rule cannot reach.** The top bar, gear included, is also on `/pricing`. A shaper who opens the settings while already on that page and presses Add Your Logo, then See Plans, stays on the same address, so the settings stay open. Fixing it means See Plans itself closing the settings, which touches the lock window's files (another agent's this pass). Not done.

**Browser steps added** (desktop and iPhone, the settings opened from the gear and from the phone's menu): `a1b` See Plans shows the pricing page with the settings gone; `a1c` Back with a half-typed Deck Skin closes them and keeps the value. Each was seen to fail without its half of the fix.

### WR-02: With the plan unreadable, the One Long Sheet's Download PDF says "try again" and can never work

**Status:** fixed: requires human verification (it has never been seen with a real database failure; see below)
**Files modified:** `components/template/export-preview-dialog.tsx`, `lib/export/pro-files-source.test.ts`
**Commit:** aef08bad
**Applied fix:** The review's second way. The press asks the server, as 3D's buttons do; the button reads Preparing… while it waits, and in the two-tap way reads Save PDF. The server's gate is untouched.

- A padlocked button still never asks, and with charging off or at interim nothing changes: the only thing that gets past the two guards on the tier's answer is the unreadable state, which never draws a padlock.
- Both guards at the old `:570` and `:614`, and the reset of a waiting sheet, stay word for word inside a wrap for that one state.
- The one case the review did not name: if a readable EPIC record turned unreadable while a sheet was being made, the wait was stopped but the button would have stayed on Preparing…. The turn from yes to anything else now resets it.
- Source tests: the pinned "try-again line" case is replaced by one that pins the ask; two cases added (a padlock still never asks; the unreadable wait is kept and the lost one dropped). One comment above an unchanged assertion was brought up to date.

**How it was checked.** No stand-in can make a record unreadable (IN-05), so it was faked with a temporary local edit to the server's reader, never committed, and walked on desktop and iPhone: the page unreadable and the server able to read sends the PDF; both unreadable reads the try-again line and a second press asks again; the two-tap way saves; a padlocked FAIR shaper's press sent nothing to the server. What only real use can show: an actual failed database read.

### IN-02: tp2c's lost press

**Files modified:** `e2e/helpers/tier.ts`, `e2e/tier-picker.spec.ts`, `e2e/locks-never-strip.spec.ts`, `e2e/locks-account.spec.ts`, `e2e/locks-design.spec.ts`
**Commit:** 0a776ddb
**Applied fix:** The review's retrying press, written once as `pressUntilPicked` and used by all four specs that pressed the picker's row their own way. `components/tier-picker.tsx` is unchanged. `e2e/interim.spec.ts` has a press of its own and was left alone, as ruled.

### IN-06: Two small tidy-ups

**Files modified:** `components/pricing/pricing-view.tsx`, `components/setup/board-name-prompt.tsx`, `components/setup/board-name-prompt.test.ts`
**Commit:** 607b9478
**Applied fix:** The pricing page's pair is now `billing` / `setBilling`; the save box imports from the Shop's words once. The save box's source test pinned the old one-name import line, so that pattern now names both.

## Checks (all in the fixer's worktree, after the last code commit, unless said)

- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0 (0 errors, 3 warnings, all in `lib/shop/*.test.ts` and `lib/db/import-designs-action.test.ts`, untouched).
- Unit tests, `--maxWorkers=2`: the root `components/` tests, every touched folder, `lib/entitlements`, `lib/export`, `lib/pricing` and every `*-source.test.ts`: **89 files, 3,862 passed, 2 skipped, exit 0**. The whole suite was not run.
- One unit failure on the way: `board-name-prompt.test.ts`, the pinned import line above, fixed before its commit.
- Browser tests (`IS_WEBPACK_TEST=1 PW_PORT=3167`, desktop and iPhone, one worker, a fresh dev server per spec), every one exit 0 on its first run:

| Spec | Result |
|---|---|
| `locks-account` | 22 passed |
| `locks-template` | 22 passed |
| `long-sheet` | 30 passed |
| `tier-picker` | 19 passed, 3 skipped |
| `pricing` | 21 passed, 3 skipped |
| `interim` | 10 passed |
| `locks-design` (edited here) | 28 passed |
| `locks-never-strip` (edited here) | 10 passed |

- Earlier, deliberate failures to prove the new steps: `a1b` and `a1c` run without the fix (both failed as expected). One of those runs also failed on the iPhone for a chunk that did not load on a cold server, and was rerun.
- Seen in passing, not looked into: the iPhone's dev-server runs sometimes log "Hydration failed" in the browser; it appeared with the app's code as it was before this pass.
- Not run: the production-build specs, the Android project, anything on Vercel.

**Left running:** nothing. Port 3167 is free. The throwaway probe specs and the temporary server edit were removed.

---

_Fixed: 2026-12-26_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

## Added after the merge: WR-01's last edge

Opened on the pricing page itself, See Plans does not change the address, so App Default Settings stayed open. The lock
window now tells the settings when See Plans is pressed (`onSeePlans`, passed only by YOUR BRAND) and they close.
`e2e/locks-account.spec.ts` a1d failed on the desktop and the iPhone without the line in `app-settings-dialog.tsx` and
passed on both with it.

IN-01 and IN-04 were fixed in plan 27-12. IN-03 waits for the founder. IN-05 is a to-do for Phase 28.
