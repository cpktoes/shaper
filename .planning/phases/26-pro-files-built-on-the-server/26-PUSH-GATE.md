# Phase 26 push gate (2026-12-23)

Worked in an own worktree (`worktree-agent-a8bc1035e82cf2011`) started from `19cf5e0b`. Nothing pushed, merged or deployed;
nothing run against production; no Vercel setting changed; no `.env*` file read or named. Development was reached only
through `npx --no-install vercel env run -- <command>` (no `-e`). Ports used: 3153 (suite's dev server) and 3203
(production-build specs), both free again. Port 3000 was never touched.

## 1. The go-live checklist (`25-GO-LIVE-CHECKLIST.md`)

Three additions, everything else left as it was:

- Step 6, under the four presses: they also prove the file makers' helper thread starts on Vercel; if not, every file reads
  "could not be made" (nothing hangs, nobody gets a file they should not): stop and say so.
- A new check in step 6, and again in step 10's live look: the fresh sign-in after a stale one (review WR-02). Signed in
  as Pro, leave the 3D page in a background tab a few minutes, come back, press Export STEP File; if it reads "try again",
  the second press should save.
- Step 6: the Privacy page's "Files we make for you." is a first draft for the founder to read before go-live, and the
  page's effective date is his to set.

Commit `94d4a06b`.

## 2. `e2e/privacy.spec.ts:90` on the iPhone

**Measured: it is the dev-server race, nothing else.** Alone on a fresh test server it failed twice, each time with
`Fast Refresh had to perform a full reload` in the server log just before the error: the first visit to RAILS builds it, the
build's live reload reloads `/privacy`, and that overtakes the move. Fixed the way 26-08 did it: the one move to
`/design/rails` is made again if overtaken (retry up to 60 s, checking the page really is RAILS); the one-counter check is
untouched. Passed on the iPhone, then twice on each of the three profiles, and it passed on the iPhone in the full run.
Written up in `26-IPHONE-TESTS.md`. Commit `a3d7a44b`. No app code touched.

**One more of the same kind found by the full run (not asked for; spec-only, flagged):** `e2e/board-name-band.spec.ts:661`
(p1b, iPhone) failed in the long run with `Navigation to /design/rocker is interrupted by another navigation to
/design/outline`, and failed alone 3 of 3. Same cause (eight first-visits building on the iPhone's slow test server). With
the moves made again it then ran past its 30 s default (31 to 35 s), so it now has the 240 s limit its neighbours in that file
carry. Passed twice on the iPhone and once on the Android phone; nothing it checks changed. Also written in
`26-IPHONE-TESTS.md`. Commit `e07be6f0`. I took this one on my own reading of "only e2e specs"; revert that commit if you would
rather it stayed failing and listed.

## 3. The whole gate at HEAD

| Check | Result |
|---|---|
| `npx tsc --noEmit` | no errors |
| `npm run lint` | 0 errors, the same 3 old warnings |
| `npx vitest run` | 382 files, 18,906 tests: 18,903 passed, 2 skipped, 1 failed on the first run |
| the 1 failure | `lib/geometry/brd-fit.test.ts` "...says so in far less time": 517.8 ms against a 494.9 ms limit, while the whole suite ran at once. Alone: 165 of 165 passed, 3 times out of 3 (about 41 s each). Load flake, both results recorded |
| full browser suite (`IS_WEBPACK_TEST=1 PW_PORT=3153 npm run test:e2e`) | 4,704 slots, 5.7 h: 2,907 passed, 1,773 skipped, 24 failed |
| `--last-failed`, fresh server | 20 passed, 4 failed |
| production-build specs (`test:e2e:prod`, port 3203) | 78 passed, 9 skipped, 0 failed, exit 0 |

The 4 still failing after the fresh server, and what each is:

- `brd-fit-preview.spec.ts:603` b10 (iPhone): known, left failing, recorded in `26-IPHONE-TESTS.md`. (It also failed on the
  computer in the long run and passed there on the fresh server.)
- `tip-below-center.spec.ts:35` (iPhone): known, left failing, recorded.
- `board-name-band.spec.ts:661` p1b (iPhone): the race above, fixed in the test after the batch.
- `viewer-toolbar.spec.ts:155` (Android), "visible toolbar button is missing a bounding box": passed alone 3 of 3 (20.5 s, 19.4 s,
  19.2 s). Load flake, the same test and message the first Phase 26 record already counted as one.

The other 19 that failed once in the long run (iPhone 11, Android 5, computer 3) passed on the fresh server; the names are in the
checklist's new record. No failure fails alone apart from the known two. No app code was edited, no baseline picture changed,
no helper changed.

Comparisons: `package.json`, `package-lock.json` and `lib/geometry/` identical to `5910f8af`; every `e2e/*-snapshots` folder
identical to `19cf5e0b`; since `19cf5e0b` only the checklist, `26-IPHONE-TESTS.md` and the two spec files changed.

The new dated record is in the checklist under "Proven on development (Phase 26), again at HEAD after the code-review
fixes", beneath the earlier record (kept).

## What still needs the founder

Everything in the checklist's steps 1 to 10 and "On your iPhone", plus the two real-iPhone failures (b10 = check 1, the tip test
= check 4). Nothing here changes that.
