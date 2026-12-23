---
phase: 26-pro-files-built-on-the-server
fixed_at: 2026-12-23T22:10:00Z
review_path: .planning/phases/26-pro-files-built-on-the-server/26-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 26: Code Review Fix Report

**Fixed at:** 2026-12-23
**Source review:** `.planning/phases/26-pro-files-built-on-the-server/26-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 5 (CR-01, WR-01 to WR-04; Info items out of scope)
- Fixed: 5
- Skipped: 0
- Worked on branch `turn-on-pro` directly (no temporary worktree, per the orchestrator's ruling). Nothing pushed, merged or deployed; no database or production command run; no `.env*` file touched.

## Fixed Issues

### CR-01: A tiny request from anyone makes the server's .brd writer run for minutes

**Files modified:** `lib/pro-files/drawable.ts` (new), `lib/pro-files/drawable.test.ts` (new), `lib/pro-files/serve.ts`, `lib/pro-files/serve.test.ts`
**Commit:** 205520bc
**Applied fix:** A new pure check, `isDrawableBoard`, runs in the route between "the board is read as a save reads it" and "the brand is read / the file is made". It refuses a board whose Width is not between half the app's 16" minimum and the app's own widest Width for the board's length (25", or 31" from 7'0") plus an inch of slack, whose four hand-set rocker heights are past 24", or whose any number anywhere in the board is not finite or is past 100,000. A refused board gets the plain "could not be made" answer (400, `err:bad`), nothing is built and nothing is counted (not even a signed-out visitor's count). The shared save check (`lib/models/design-snapshot.ts`) and `lib/geometry/` are untouched, so a saved board is never refused on reopening.

Tests: `drawable.test.ts` (13) runs every preset, all 151 fixture boards the byte-identity tests use (the 84 .brd and 19 STEP/.dxf boards are subsets of those 151), and the size extremes (4'0", 12'0", 16" narrowest, 25" and 31" wide, from every preset) through the check and expects all to pass; it expects Width 1e12, 1e20, 1e300, a rocker height of 1e300/-1e300 on each of the four, a Width past 31" or 0, NaN and Infinity to be refused. `serve.test.ts` has five new cases (the reviewer's five probes) refused 400 with no builder called and nothing counted; I confirmed they fail with the check switched off. The existing byte-identity, whole-file and tier-matrix suites still pass, so no real board is refused.

Not run: the reviewer's 396-case timing probe was not repeated against the real writers (the checked numbers cannot reach them now); the limits are the app's own plus slack, and every real board in the repo passes them.

### WR-02: A signed-in Pro shaper whose sign-in has just gone stale is told the files are a premium feature

**Files modified:** `components/pro-files/pro-file-copy.ts`, `components/pro-files/pro-file-copy.test.ts`, `components/3d/three-d-screen.tsx`, `components/template/export-preview-dialog.tsx`
**Commit:** ead20774
**Applied fix:** `proFileLine` takes an optional `signedIn` flag. The STEP, 3D .dxf and long-sheet buttons are only live for a signed-in shaper whose tier has the file, so those three call sites pass `signedIn: true` and a "sign in" answer now reads the screen's failed words ("Couldn't make the file — try again." / the long sheet's failed words) instead of the premium line. A "not in your tier" answer still reads the lock. No new words. The page learns it is signed in from the buttons being live (the server's tier handoff), not from a Clerk hook.
**Smallest-safe-version note:** the reviewer also suggested asking Clerk for a fresh token at once (`getToken({ skipCache: true })`). I did not add a Clerk hook to the 3D screen and the template window (neither uses one today and both are rendered without a Clerk provider in tests); the retry the new words invite works once Clerk's own background renewal lands. Say if you want it.

### WR-01: Asking for a second file while the first is being made reads as a failure

**Files modified:** `components/3d/three-d-screen.tsx`, `components/3d/three-d-controls.tsx`, `components/pro-files/pro-file-copy.ts`, `components/pro-files/pro-file-copy.test.ts`, `e2e/pro-files.spec.ts`
**Commit:** 1ff2dc24
**Applied fix:** While any of the three files (STEP, 3D .dxf, .brd) is being made, the other buttons wait (native disabled, their words unchanged; a CAD button already holding its file for the second tap still saves it). The two CAD hooks moved above the .brd's handler so one `fileBeingMade` answer feeds all three presses and the controls. A "one file at a time" answer that still gets through (two tabs) now reads its own new line, "One file at a time, try again in a moment." (`PRO_FILE_COPY.busy`, first draft for the founder), instead of the failed words.
**Behaviour change to know about:** the old comment and the e2e test said "the pressed button alone reads Preparing… and waits, the other stays as it was". That is no longer so: the other two buttons are greyed while one file is made. I updated `e2e/pro-files.spec.ts` (the one-tap test now expects the .dxf and .brd buttons disabled during the STEP's wait and enabled after). **That e2e was edited but not run**: a `next dev` is already running for this checkout on port 3000 (not touched), so the suite's own dev server refused to start. Run `npx playwright test e2e/pro-files.spec.ts --project=desktop -g "one tap"` before the push. The comment in `three-d-controls.tsx` (line ~463) still says "the other stays as it was" and is now stale; I left it to keep the change small.

### WR-03: A long sheet can leave without the shaper's logo when the second tier read disagrees with the first

**Files modified:** `lib/pro-files/serve.ts`, `lib/pro-files/serve.test.ts`, `lib/pro-files/tier-matrix.test.ts`, `lib/entitlements-server.ts` (comment only)
**Commit:** 79c8cfc5
**Applied fix:** After the brand is read, a brand that says locked for a caller whose tier (the first read) includes branding is refused as "could not be checked" (503, `err:unreadable`), the same as an unreadable brand: nothing built, nothing counted. This is the reviewer's first suggested fix; handing the tier into `resolveBrandHandoff` (so it is asked once) was not done because it changes `lib/brand-server.ts`'s shared signature. New test in `serve.test.ts`.
**Test changes to know about:** `tier-matrix.test.ts`'s pretend brand was always "locked", which is not what the real reader does for a high-tier caller; it now answers a premium brand when the tier has branding, as the real one does. And the `serve.test.ts` test "the feature asked for is the kind's own" now expects `branding` as a second, later question for the long sheet (it decides nothing about who gets the file). The comment in `lib/entitlements-server.ts` that said the tier is "read once per request" now says per page drawn, as the reviewer asked.

### WR-04: Once charging starts, a refused .brd reads "try again" forever

**Files modified:** `components/3d/three-d-copy.ts`, `components/3d/three-d-screen.tsx`, `components/3d/brd-refusal-words.test.ts` (new)
**Commit:** 9994d65c
**Applied fix:** The smallest safe version: the .brd's refusal line now reads a locked line of its own, "Board files are a premium feature." (`THREE_D_COPY.exportBrdLocked`, a first draft for the founder, worded like the CAD files' line), not the failed words. Today nobody is refused a .brd, so nothing on the live site changes; the line only appears once the go-live switch is `1`. The button itself is **not** greyed ahead of time (the reviewer's first option, with `entitlements.has("brd-export")`): a per-file lock is Phase 27's, per the code's own comment. A small source test pins that the .brd call hands in the locked words.

## Deferred (not done this pass, by the orchestrator's ruling)

- **CR-01 step 2: a hard time limit on every build** (run the builder in a `worker_threads` worker, stop it after about 15 seconds, answer `fail`; and lower `maxDuration` from 120 to what a real file needs). Deferred: a design and risk step of its own (bundling a worker for the route, the writers' byte-identity under a worker, Vercel's runtime) that is not needed to close the reported blocker, since the checked numbers can no longer reach the writers. The probe was one number at a time on one board, so "another combination hangs" is still possible; the time limit is what closes the next unknown.
- **CR-01 step 3: count failed or stopped builds against a small limit of their own** (about five an hour per account or address). Deferred: it needs a new counter and a decision about wording for a shaper who hits it.

## Checks

- `npx tsc --noEmit`: clean (no output).
- `npm run lint`: 0 errors, 3 warnings, all pre-existing (unused `_calls` / `_clerkId` in `lib/shop/*.test.ts`, files this work did not touch).
- Unit tests: `lib/pro-files/` 11 files, 374 tests passed; `components/pro-files` + `components/3d` + `components/template` passed (729 passed, 2 skipped in that run before the last commit; 26 in `components/pro-files` + `components/3d` after it); **the whole unit suite: 379 files, 18,857 passed, 2 skipped, 0 failed**, run after the last commit.
- Not run: any browser test (see WR-01's note: port 3000 is in use by an existing dev server for this checkout), and anything against a database.

---

_Fixed: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
