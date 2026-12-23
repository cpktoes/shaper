---
phase: 26-pro-files-built-on-the-server
fixed_at: 2026-12-23T23:35:00Z
review_path: .planning/phases/26-pro-files-built-on-the-server/26-REVIEW.md
iteration: 2
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 26: Code Review Fix Report

**Fixed at:** 2026-12-23
**Source review:** `.planning/phases/26-pro-files-built-on-the-server/26-REVIEW.md`
**Iterations:** 2. The first pass (below, kept as it was written) fixed the blocker's first step and the four warnings. The second pass ("Iteration 2", further down) did everything the first left: the two deferred steps, the rest of WR-02 and every Info item. The counts at the top of this file are the second pass's own. Across both passes every finding in the review (CR-01, WR-01 to WR-04, IN-01 to IN-06) is fixed and none is skipped.

## Iteration 1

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

_Both were done in iteration 2, below. The WR-02 "say if you want it" note above and the stale comment noted under WR-01 were done there too, and the `e2e/pro-files.spec.ts` run that WR-01 could not make was made there._

- **CR-01 step 2: a hard time limit on every build** (run the builder in a `worker_threads` worker, stop it after about 15 seconds, answer `fail`; and lower `maxDuration` from 120 to what a real file needs). Deferred: a design and risk step of its own (bundling a worker for the route, the writers' byte-identity under a worker, Vercel's runtime) that is not needed to close the reported blocker, since the checked numbers can no longer reach the writers. The probe was one number at a time on one board, so "another combination hangs" is still possible; the time limit is what closes the next unknown.
- **CR-01 step 3: count failed or stopped builds against a small limit of their own** (about five an hour per account or address). Deferred: it needs a new counter and a decision about wording for a shaper who hits it.

## Checks

- `npx tsc --noEmit`: clean (no output).
- `npm run lint`: 0 errors, 3 warnings, all pre-existing (unused `_calls` / `_clerkId` in `lib/shop/*.test.ts`, files this work did not touch).
- Unit tests: `lib/pro-files/` 11 files, 374 tests passed; `components/pro-files` + `components/3d` + `components/template` passed (729 passed, 2 skipped in that run before the last commit; 26 in `components/pro-files` + `components/3d` after it); **the whole unit suite: 379 files, 18,857 passed, 2 skipped, 0 failed**, run after the last commit.
- Not run: any browser test (see WR-01's note: port 3000 is in use by an existing dev server for this checkout), and anything against a database.

## Iteration 2

**Fixed at:** 2026-12-23
**Scope:** everything the first pass left: CR-01's two deferred steps, WR-02's remaining half, every Info item (IN-01 to IN-06), and the stale comment the first pass noted.

**Summary:**
- Findings in scope: 9 (CR-01 step 2, CR-01 step 3, WR-02's remaining half, IN-01 to IN-06), plus the one stale comment
- Fixed: 9 (two of them marked "requires human verification" below, each with the reason)
- Skipped: 0
- **Where the work and every check ran:** in the fixer's own worktree, `.claude/worktrees/agent-ac890d59e1d1a57fb`, on branch `worktree-agent-ac890d59e1d1a57fb`, started from `b14abfd0`. Not in the main checkout and not on `turn-on-pro` itself. Nothing pushed, merged or deployed; no Vercel setting changed; no `.env*` file read or named. The development database and the development sign-in settings were reached only through `npx --no-install vercel env run -- <command>`. No new package.

### Fixed Issues

#### CR-01 step 2: every Pro file is made within a hard 15-second limit

**Status:** fixed: requires human verification (one thing only: it has not run on Vercel itself, because nothing was deployed; see "What was not proven")
**Files modified:** `lib/pro-files/protocol.ts`, `lib/pro-files/builders.ts` (new), `lib/pro-files/build-limit.ts` (new), `lib/pro-files/build-worker.ts` (new), `lib/pro-files/build-in-worker.ts` (new), `lib/pro-files/build-limit.test.ts` (new), `app/api/pro-files/route.ts`, `lib/pro-files/serve.ts`, `lib/pro-files/whole-file.test.ts`, `next.config.ts`
**Commit:** 08ffc9fb
**Applied fix:** All four files (STEP, 3D .dxf, .brd, the long sheet) are now made in a helper thread beside the main server program (a Node worker thread), one per file. If a file is not finished 15 seconds after it was started (`PRO_FILE_BUILD_LIMIT_MS`, beside `PRO_FILE_TIMEOUT_MS` in `lib/pro-files/protocol.ts`), the helper is stopped outright, the shaper reads the usual "could not be made" words, nothing is counted against their 25 an hour, and the main server program was free the whole time to answer everyone else. Before this, a board that sent a writer round in circles held the whole server until Vercel's own two-minute limit.

The files themselves are unchanged, byte for byte: the same four writers run, only in a different thread. `lib/pro-files/builders.ts` is the one list of the four; the worker and the tests both call it.

**How it was proven:**
- `lib/pro-files/build-limit.test.ts` (9 tests). A real .brd made through the real worker file has the same bytes as one made the old way. The reviewer's own runaway board (Width 1e20), handed straight to the real worker past the drawable check, is stopped at a 5-second test limit (it took between 4.99 and 12 seconds to answer, and the main thread kept ticking more than 40 times meanwhile, so it was never blocked). A deliberately endless loop is stopped at a 400 ms test limit and the worker is confirmed gone. A worker that throws, dies early, sends something that is not a file, or cannot be started each give the "could not be made" answer, never a hang.
- The existing byte-identity suites (84 .brd boards, 19 STEP/.dxf boards, the long sheet) still pass unchanged.
- A real production build (Turbopack, what Vercel builds): the worker is bundled as its own file and the route's file list (`.next/server/app/api/pro-files/route.js.nft.json`) names it, which is how Vercel decides what to ship with the route. `e2e/prod/pro-file-route.spec.ts` asks the built server for a real .brd and compares it to the writer's own bytes: passed on all three projects (see Checks).
- `next dev` both ways: with Turbopack (plain `npm run dev`) and with webpack (the browser suite's server, `IS_WEBPACK_TEST=1`), `e2e/pro-file-route.spec.ts` 4 of 4 on the desktop each way.

**Three things to know:**
1. **`next.config.ts` gained one setting, and only for the browser suite.** Webpack (which only the browser suite's server uses) looked for the worker at a web address instead of beside the server's own files, so every file failed there. The setting (`output.workerPublicPath = "./"` on the server build) is applied only when `IS_WEBPACK_TEST` is set. `npm run dev`, `npm run build` and Vercel all use Turbopack and never see it.
2. **`maxDuration` stays at 120 seconds; it was not lowered.** That number also covers the time the finished file takes to travel to the shaper, and a long sheet can be 26 MB. With the build now held to 15 seconds, lowering the total would only cut off a slow connection's download. A test now pins that the route's limit, the page's tidy-up time (IN-06) and the build limit agree.
3. **There is no ceiling on how many helpers run at once across all callers.** One caller can have only one file being made at a time (that rule already existed), and each helper lives at most 15 seconds, so the review's blocker is closed. A total ceiling was not asked for and not added; say if you want one.

**What was not proven:** that the worker starts on Vercel's own servers. Everything Vercel needs is in place as far as can be seen from here (the worker file is in the route's shipped file list, and the built server makes real files through it on this Mac), but the only real proof is a preview deploy and one Export .brd File press. Until then this is the one item to check by hand before go-live. If it did fail there, the answer a shaper would see is "could not be made" on every file, never a hang.

#### CR-01 step 3: a caller whose files keep failing to be made is refused for a while

**Status:** fixed
**Files modified:** `lib/pro-files/failed-builds.ts` (new), `lib/pro-files/protocol.ts`, `lib/pro-files/serve.ts`, `lib/pro-files/headers.ts` (comment), `app/api/pro-files/route.ts`, `lib/pro-files/serve.test.ts`, `lib/pro-files/tier-matrix.test.ts`, `lib/pro-files/whole-file.test.ts`
**Commit:** f4149dae
**Applied fix:** **The number is 20 failed builds in an hour** (`PRO_FILE_FAILED_BUILDS_PER_HOUR`), per account, or per connection for a signed-out visitor. After 20, the next request is refused before anything is built, until the oldest of the 20 is an hour old. It reuses `lib/rate-limit/visitor-window.ts` exactly as the signed-out visitor's count does.

- **What counts as a failed build:** a board no file can be drawn from (the first pass's check; the page never sends one), a build stopped at the 15-second limit, and a build whose writer gave up. The third is one more than the orchestrator's list named; it is the review's own wording ("fail or are stopped") and it closes the same door.
- **What never counts:** a file that was made, a refusal for the tier or the 25-an-hour cap, a board the save check refuses, and the refusal this limit itself gives.
- **Why 20:** the review suggested about five. No real board fails at all (all 151 boards the tests use are made, every time), so any number is generous to a shaper; 20 leaves room for an honest run of bad luck while holding a deliberate caller to at most 20 fifteen-second builds an hour, one at a time.
- **What the shaper reads:** the existing "could not be made" words. No new words were written, so nothing here tells a deliberate caller what the limit is. The answer is a 429.
- **It fails open, like the cap (D-17):** if the count cannot be read or written, the file is made and a line goes in the log.
- **Its two honest limits**, the same as the signed-out count's: it lives in each server copy's own memory (so the count is per copy and resets when a copy restarts), and visitors behind one shared address share one count.

Tests: 8 new cases in `lib/pro-files/serve.test.ts` (the 20th failure still answers normally and the 21st request is refused with nothing built; each of the three kinds of failure counts; made files and cap or tier refusals do not; an unreadable or unwritable count still makes the file).

#### WR-02 (remaining half): a sign-in that has just gone stale is renewed at once

**Status:** fixed: requires human verification (it cannot be watched happening in the test browsers; see below)
**Files modified:** `components/pro-files/use-refresh-sign-in.ts` (new), `components/pro-files/pro-file-copy.ts`, `components/pro-files/pro-file-copy.test.ts`, `components/3d/three-d-screen.tsx`, `components/template/export-preview-dialog.tsx`
**Commit:** f8c40812
**Applied fix:** There was a clean, small way with the installed Clerk, so it is done. When a signed-in shaper presses Export STEP File, Export 3D .dxf File or Download PDF and the server answers "sign in" (their sign-in went stale in a sleeping tab), the page still reads "try again" as the first pass made it, and now also asks Clerk for a fresh sign-in on the spot, so the very next press works instead of waiting a few seconds for Clerk's own renewal. It is one small hook using `useAuth().getToken({ skipCache: true })`, the same `useAuth` the design store already uses on both screens. It shows nothing, decides nothing about who may have a file, and does nothing for the .brd, where "sign in" can be a true answer for a signed-out visitor.

**Why I believe it works, and what I could not see:** the installed Clerk package's own types offer `skipCache`. Clerk's browser code is not installed in the project (the page loads it from Clerk's servers), so I read the public `@clerk/clerk-js` 6.50.6 package in a scratch folder: a forced fetch announces the new token, and Clerk's cookie keeper writes the sign-in cookie the server reads on that announcement. What I could not do is watch it in a browser: the test suite runs signed out with stand-in Clerk settings, where Clerk's browser code never loads. So the tests pin only that the hook asks for exactly this, only on a "sign in" answer, and only from the two signed-in screens. **To check by hand:** signed in as a Pro shaper, leave the 3D page in a background tab for a few minutes, come back and press Export STEP File straight away; if it reads "try again", the second press should save the file. If Clerk cannot be reached, nothing gets worse: the retry waits for Clerk's own renewal, as before.

#### IN-01: the log says which Pro file could not be made, and why

**Status:** fixed
**Files modified:** `lib/pro-files/serve.ts`, `lib/pro-files/serve.test.ts`
**Commit:** b45fc56c
**Applied fix:** The server's log line for a file that could not be made now ends with the kind of file and a short reason, for example `(long-sheet, stopped at the time limit)` or `(brd, RangeError)`. A board that was refused as undrawable gets a line too, with the kind. The reason is only ever one of a few fixed phrases or the bare name of the error's type (letters and digits, 40 at most): never the error's own message, never anything from the board, the account or the address.

#### IN-02: an answer with no result clears "Preparing…" straight away

**Status:** fixed
**Files modified:** `components/pro-files/pro-file-delivery.ts`, `e2e/helpers/pro-files.ts`, `e2e/pro-files.spec.ts`
**Commit:** b66d9153
**Applied fix:** In the one-tap way (Chrome, Android, a computer), if the server's answer arrives carrying neither a file nor the small cookie that says what happened, the button used to read "Preparing…" for the full 45 seconds. Now the page notices the answer has landed, looks once more a second later, and if there is still no word it shows the failed line at once. A real download never lands in the hidden frame, so a file that is on its way is not disturbed. A new browser test answers with no cookie and expects the failed line well inside the 45 seconds: passed on all three projects.

#### IN-03: the 25-an-hour count's check runs on the development database only

**Status:** fixed
**Files modified:** `scripts/check-pro-file-cap.ts`, `lib/pro-files/cap-check-guard.ts` (new), `lib/pro-files/cap-check-guard.test.ts` (new)
**Commit:** ec911e61
**Applied fix:** The script's header said it refuses anything but development; its code checked less than that. It now stops, before it connects to anything, if any option is typed after its name (so there is no way to hand it another database on the command line), if Vercel says the environment is anything but development, if there is no database address, or if the Clerk key beside the address is a production key or is not a development key (the same key check `lib/entitlements/move-plan` uses, as the other development-only scripts do). It never prints a value. The header now says exactly what it checks and the one thing it cannot see: it trusts that the database address beside a development Clerk key is the development database, because the two are pulled together.

Run three ways: with a made-up address and no key it stopped; with `--production` typed it stopped; with the real Development settings (through `vercel env run`) every line read ok, 25 rows were written to the development database and removed, 0 left.

#### IN-04: a long sheet the browser refuses to save says so and keeps the window open

**Status:** fixed
**Files modified:** `components/template/export-preview-dialog.tsx`, `e2e/long-sheet.spec.ts`
**Commit:** 577834ec
**Applied fix:** On an iPhone or iPad the long sheet takes two taps: Download PDF, then Save PDF. If the browser refused the save on the second tap, the window closed as if it had worked. It now does what the 3D page's buttons do: the failed line shows, the window stays open, and Download PDF is there to try again. A new browser test makes the browser refuse and expects exactly that: passed on all three projects.

#### IN-05: the Privacy page says what making a Pro file sends and keeps

**Status:** fixed (a first draft for the founder's own words)
**Files modified:** `content/legal/privacy.md`, `lib/legal/pro-files-paragraph.test.ts` (new)
**Commit:** 3c7def40
**Applied fix:** A new paragraph, "Files we make for you.", in section 2 (What we collect), between Usage information and Payment information; and the Neon row of the services table now ends "the record of files made for you". No heading was added or moved and the table still has six rows. The paragraph as written:

> **Files we make for you.** When you ask for a STEP file, a 3D .dxf, a .brd board file or the One Long Sheet, the board on your screen, unsaved changes included, is sent to our server, which makes the file and sends it straight back; we don't keep the board or the file. To hold each shaper to 25 files an hour, we keep a small record of each file made for your account, saying which kind of file it was and when, and nothing about the board. Records more than a day old are cleared the next time we make a file for you, and all of them are deleted when you close your account. If you aren't signed in, we count by your internet address instead: for this count it's held only in our server's short-term memory, never saved, and it stops counting after an hour. Requests that end with no file made are counted the same short-lived way, by your account or your internet address.

**Each claim was checked against the code, and the words differ from the brief in three places because the code does:**
1. **"Kept up to a day" is not quite what the code does, so the page does not say it.** A shaper's records older than a day are removed in the same step that records their next file (`lib/pro-files/cap-store.ts`). Nothing sweeps the table daily. A shaper who makes one file and never another keeps that one record until they close their account (when it is deleted with everything else). So the page says "cleared the next time we make a file for you" and "deleted when you close your account". If you would rather the page could say "kept for a day", that needs a small scheduled clean-up, which is a change of its own.
2. **"Held up to an hour" became "stops counting after an hour".** A signed-out visitor's address counts for an hour; it actually leaves the server's memory the next time that server copy counts a file, or when the copy shuts down. It is never written to the database or a log by this feature. (The page's existing Usage information paragraph already says the hosting provider records IP addresses for every visit.)
3. **One sentence was added for this pass's own new count**: failed requests are counted in memory too (CR-01 step 3), by account or by address, so the page says so.

The new test pins the paragraph's place and its key phrases, and ties them to the code they describe (the record's columns, the one-day clearing, the account deletion, the one-hour in-memory counts with no database or log). **The effective date at the top of the page was not changed**; that is the founder's to set when he approves the words. `e2e/privacy.spec.ts` and `e2e/legal-pages.spec.ts` on the desktop: 16 of 16.

#### IN-06: a slow download is never cut short by the page tidying up

**Status:** fixed
**Files modified:** `components/pro-files/pro-file-delivery.ts`, `lib/pro-files/protocol.ts`, `lib/pro-files/route-source.test.ts`, `e2e/pro-files.spec.ts`
**Commit:** b45679c5
**Applied fix:** The hidden frame a file saves through was removed 60 seconds after the file started arriving, while the server allows a download 120. On a slow connection a big long sheet could have been cut off by the page itself. The frame now stays 120 seconds, from one shared number (`PRO_FILE_DOWNLOAD_MAX_MS`) that a test holds equal to the route's own limit. A browser test moves the clock and checks the frame is still there just before two minutes and gone just after: passed on all three projects.

#### The stale comment in `components/3d/three-d-controls.tsx`

**Files modified:** `components/3d/three-d-controls.tsx`
**Commit:** f1ed442f
**Applied fix:** The note near line 463 said the other buttons "stay as they were" while a file is made. Since the first pass (WR-01) they wait, greyed. The note now says so. Comment only.

### Checks (all in the fixer's worktree, after the last code commit)

- `npx tsc --noEmit`: clean.
- `npm run lint`: 0 errors, 3 warnings, the same three as before this work (unused names in `lib/shop/*.test.ts`, untouched).
- **The whole unit suite (`npx vitest run`): 382 files, 18,904 passed, 2 skipped, 0 failed.** (Iteration 1 ended at 379 files, 18,857 passed.)
- **Browser tests on the suite's development server** (`IS_WEBPACK_TEST=1 PW_PORT=3151`, `e2e/pro-files.spec.ts`, `e2e/privacy.spec.ts`, `e2e/interim.spec.ts`, all three projects): **96 tests: 90 passed, 5 skipped, 1 failed.** The one failure is `[iphone] e2e/privacy.spec.ts:90 "the visit counter is on every page, exactly once"`. It fails alone too, and it **fails the same way on `b14abfd0`, the code before this pass** (I checked that commit out and ran it): the emulated iPhone's second page visit is interrupted by the first ("Navigation to /design/rails is interrupted by another navigation to /privacy"). It has nothing to do with the Privacy paragraph or any other change here, it passes on the Android and desktop projects, and it is not one of the two in `26-IPHONE-TESTS.md`. I left it alone as out of scope; it wants a look before the push gate.
- **Production-build specs** (`PW_PROD_PORT=3201 npx --no-install vercel env run -- npm run test:e2e:prod`, a fresh Turbopack production build, all three projects): **87 tests: 78 passed, 9 skipped, 0 failed**, including the route's real .brd through the worker on the iPhone, Android and desktop projects.
- Earlier in the pass, on their own: `e2e/long-sheet.spec.ts -g "two taps"` 6 of 6 on all projects; `e2e/pro-file-route.spec.ts` 4 of 4 on the desktop under both the webpack and the Turbopack development server; a webpack production build plus the route spec 3 of 3.
- `scripts/check-pro-file-cap.ts` against the development database: every line ok, nothing left behind.
- Not done: anything on Vercel (no deploy), anything against production, and a signed-in browser session (see WR-02).

**Left running:** nothing. Ports 3151 and 3201 are free again; port 3000 was never touched.

---

_Fixed: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2 (iteration 1 kept above)_
