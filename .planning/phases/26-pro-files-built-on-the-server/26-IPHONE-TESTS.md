# The 17 tests that failed only on the emulated iPhone (D-13)

Plan 26-08, measured on 2026-12-23 on this Mac, on the code that will ship (plans 26-01 to 26-07 merged). Every run below
was made on its own, with nothing else heavy running, through the test suite's own webpack development server
(`IS_WEBPACK_TEST=1`, port 3148) unless it says "production build". The production-build runs used a webpack production
build of the same code, served by `next start` on port 3198, the way the live site serves it.

## What was measured

**How long the Board file preview takes to open (test b1's own steps).** A throwaway test picked the Shortboard's .brd
through Open a board file… on the home page and timed the moment of the pick to the moment the preview showed.

| Where | Run 1 | Run 2 | Run 3 | Run 4 |
|---|---|---|---|---|
| Emulated iPhone, test server | 9,668 ms | 9,705 ms | 10,283 ms | 12,749 ms |
| Emulated Android, test server | 1,345 ms | 1,516 ms | 1,489 ms | |
| Emulated iPhone, production build | 1,356 ms | 1,350 ms | 1,363 ms | |
| Emulated Android, production build | 857 ms | 951 ms | 943 ms | |

(An earlier set of four iPhone runs on the test server gave 11,948 ms and 11,975 ms for its last two.) The tests wait
five seconds for the preview, so on the iPhone's test server every one of them gave up about halfway through the work.

**What the page was doing while it said "Reading the file…".** The trace of the first iPhone run shows the background
worker started 264 ms after the pick and ran for 9.0 s, then answered; the preview opened a moment later. The page's
own fallback (the copy of the fitting code it loads only when a worker fails) was never fetched, and the page logged no
error. So the worker was working the whole time, slowly: nothing was stuck. On the Android profile the same worker
finished in about 0.9 s, and on the production build the iPhone's worker finished in about 0.85 s.

**Why the iPhone's test browser is so much slower.** The same fit takes about 9 s in the iPhone's test browser (WebKit,
the engine inside Safari) on the test server, 1 s in the Android's (Chromium), and under 1 s in WebKit on the
production build. The test server sends an unoptimised build of the app, wrapped for debugging line by line, and WebKit
runs that kind of build roughly ten times slower than Chromium does on this Mac. The production build, which is what a
real iPhone gets from the live site, opens the preview in WebKit in 1.4 s.

**The two that were not about the preview.**

- **l5 (the Shop's page source).** It fails because the move to `/shop` "is interrupted by another navigation to `/`".
  The trace shows why: the first visit to `/shop` makes the test server build that page, and that build makes the test
  server's live-reload ("Fast Refresh had to perform a full reload") reload the home page the test was leaving, which
  overtakes the move. A production build has no live-reload. This only ever happens on the first project the suite runs,
  which is the iPhone. Retrying the move once it was overtaken, the test passed in 13.0 s.
- **The tip-below-centre test (ROCKER).** With its own 30 s limit it runs out of time while opening Pick a Blank: the
  page takes 9.6 s to load and each of the 30 arrow-key presses on the thickness sliders takes about 0.55 s. Given two
  minutes it got further and then failed differently: pressing **Bottom** under Pin tips to (after the Arctic Foam 6'8" F
  is picked) did not answer for 92 s. Given more than six minutes it passed in 2 min 6 s, the Bottom press taking 93 s.
  The same Bottom press took 7.5 s on the Android profile on the test server, **4.3 s in WebKit on the production build
  and 3.7 s in Chromium on the production build**. So the page does answer in the end, but on the production build, on
  this fast Mac, in both engines, the page is frozen for about 4 seconds after that one press. That is the app's own
  speed, not the test browser's, and a real phone may be slower than this Mac.

## The 17

Each was first run as it is today, alone, on the iPhone profile ("As it is"), then again with the time the measurement
shows it needs: the preview's wait raised to 60 s in a scratch copy, a move between screens retried once overtaken, or
the test's own limit raised ("Given the time it needs"). The scratch copies were deleted afterwards.

| Test | File and line | Cause | As it is | Given the time it needs | What changed | Result on the iPhone project | Reason, and the founder's real-iPhone check |
|---|---|---|---|---|---|---|---|
| b1 | e2e/brd-fit-preview.spec.ts:186 | slow | preview not open in 5 s (line 196), 17.0 s | passed, 21.0 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 20.6 s | none needed: passes |
| b6 | e2e/brd-fit-preview.spec.ts:388 | slow | preview not open in 5 s (line 395), 11.5 s | passed, 15.0 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 15.3 s | none needed: passes |
| b7 | e2e/brd-fit-preview.spec.ts:449 | slow | preview not open in 5 s (line 460), 9.8 s | passed, 17.9 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 16.4 s | none needed: passes |
| b9 | e2e/brd-fit-preview.spec.ts:527 | slow | preview not open in 5 s (line 534), 8.9 s | passed, 15.6 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 16.9 s | none needed: passes |
| b10 | e2e/brd-fit-preview.spec.ts:579 | slow | preview not open in 5 s (line 596), 9.2 s | preview opened, then its own check "the block must show well inside five seconds" failed: the blanks showed 12,948 ms after the pick (line 604). On the production build the same test passed on the iPhone (2,367 ms) and the Android (1,795 ms) | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s); its five-second check on how fast the blanks show is unchanged | **still fails**: the blanks showed 12,562 ms after the pick, against its own limit of 5,000 ms | The check times the app itself, and on this machine's test server the iPhone's browser runs an unoptimised build about ten times slower than a real one: the same test passes on the production build in the same browser (2,367 ms), on the test Android (1,594 ms) and on the computer (1,549 ms). **On your iPhone:** check 1 below, timing how long the four blank makers take to show under the drawings after you pick the file; it should be well under five seconds. |
| b13 | e2e/brd-fit-preview.spec.ts:762 | slow | preview not open in 5 s (line 775), 10.2 s | passed, 26.8 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 26.5 s | none needed: passes |
| b14 | e2e/brd-fit-preview.spec.ts:838 | slow | preview not open in 5 s (line 845), 10.1 s | passed, 15.9 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 15.9 s | none needed: passes |
| b15 | e2e/brd-fit-preview.spec.ts:858 | slow | preview not open in 5 s (line 869), 10.1 s | the preview opened; then the move to BOTTOM was overtaken by the test server's live-reload (line 885, the same thing as l5). With that move retried too it passed, 51.4 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s); its move to BOTTOM is retried if the test server's live reload overtakes it (`gotoLanded`) | passed, 39.2 s | none needed: passes |
| b18 | e2e/brd-fit-preview.spec.ts:966 | slow | preview not open in 5 s (line 975), 9.9 s | passed, 15.8 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 17.9 s | none needed: passes |
| b31 | e2e/brd-fit-preview.spec.ts:1153 | slow | preview not open in 5 s (line 1159), 9.0 s | passed, 17.9 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 15.7 s | none needed: passes |
| b23 | e2e/brd-fit-preview.spec.ts:1245 | slow | preview not open in 5 s (line 1256), 9.8 s | passed, 16.8 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 16.5 s | none needed: passes |
| b24 | e2e/brd-fit-preview.spec.ts:1336 | slow | preview not open in 5 s (line 1347), 9.7 s | passed, 15.9 s (18.7 s with its move to RAILS retried) | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s); its move to RAILS is retried if the test server's live reload overtakes it (`gotoLanded`) | passed, 15.3 s | none needed: passes |
| b38 | e2e/brd-fit-preview.spec.ts:1370 | slow | preview not open in 5 s (line 1387), 9.7 s | passed, 18.0 s (17.9 s with its move to RAILS retried) | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s); its move to RAILS is retried if the test server's live reload overtakes it (`gotoLanded`) | passed, 17.9 s | none needed: passes |
| b32 | e2e/brd-fit-preview.spec.ts:1519 | slow | preview not open in 5 s (line 1529), 9.5 s | passed, 16.0 s | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s) | passed, 15.7 s | none needed: passes |
| b33 | e2e/brd-fit-preview.spec.ts:1582 | slow | preview not open in 5 s (line 1593), 9.4 s | passed, 16.9 s (18.3 s with its move to FINS retried) | the preview's wait is `PREVIEW_OPENS_WITHIN_MS` (60 s); its move to FINS is retried if the test server's live reload overtakes it (`gotoLanded`) | passed, 14.7 s | none needed: passes |
| l5 | e2e/shop-logo.spec.ts:119 | race | the move to `/shop` overtaken by a reload of `/` (line 126), 14.9 s | passed with the move retried, 13.0 s | the move to each page is retried if the test server's live reload overtakes it | passed, 7.5 s (whole spec: 13 passed, 2 skipped) | none needed: passes |
| tip below centre | e2e/tip-below-center.spec.ts:35 | neither | the 30 s limit ran out while opening Pick a Blank (line 66 of e2e/helpers/blank-picker.ts), 31.0 s | with 2 minutes: failed, the press on Bottom did not answer for 92 s (line 59). With 6 min 40 s: passed in 2 min 6 s, Bottom taking 93 s. Production build: passed, Bottom taking 4.3 s (iPhone) and 3.7 s (Android) | nothing: left as it was | **still fails**: the press on Bottom under Pin tips to did not answer within the test's 30 s (line 57) | Not the test machine alone: pressing Bottom freezes the page for about 4 seconds on the production build too, in both browsers (4.3 s in Safari's engine, 3.7 s in Chrome's) on this fast Mac, so a real phone may freeze for longer. Given enough time the app does answer (93 s on the test iPhone), so it is slow, not broken; making it faster is app work for a later plan, so this test is left failing on the iPhone profile rather than given a longer limit. **On your iPhone:** check 4 below. |

Fifteen are **slow**: the test browser's unoptimised build, not the app. One is a **race**: the test server's live-reload
overtaking a move, which a production build cannot do. One, the tip-below-centre test, is **neither** by this plan's own
rule (it still fails with two minutes), and the measurement behind it points at the app: one press freezes the page for
about four seconds even on the production build.

## What changed, and the result

Only two test files changed, and no check was taken away: every figure, word and count each test asserted before it still
asserts. Nothing under `lib/`, `app/` or `components/` was touched, and `e2e/tip-below-center.spec.ts` was left exactly as
it was.

- `e2e/brd-fit-preview.spec.ts`: one named wait, `PREVIEW_OPENS_WITHIN_MS` (60 s), for every place a test waits for the
  Board file preview to open, with a comment giving the measured figures. That is about five times the slowest iPhone run
  (12.7 s), and the same 60 s two tests in the file (b22 and b28) already gave the preview. One helper, `gotoLanded`, for
  the four moves to BOTTOM, RAILS and FINS after Open as a Board: if the test server's live reload overtakes the move, it
  is made again.
- `e2e/shop-logo.spec.ts`: l5's moves to `/` and `/shop` are made again if the live reload overtakes them.

Each spec was then run on its own on each profile, on the test server:

| Spec | iPhone | Android | Computer |
|---|---|---|---|
| e2e/brd-fit-preview.spec.ts | 15 passed, 1 failed (b10), 23 skipped | 16 passed, 23 skipped | 38 passed, 1 skipped |
| e2e/shop-logo.spec.ts | 13 passed, 2 skipped | 13 passed, 2 skipped | 15 passed |
| e2e/tip-below-center.spec.ts | 1 failed | 1 passed | 1 passed |

(The skipped tests are the ones written for one profile only, as before.) Of the 17: **15 now pass on the iPhone
profile, and 2 are left failing with the reason in their row**: b10, whose own five-second check times this machine's
test browser, and the tip-below-centre test, which points at a real four-second freeze on pressing Bottom.

## One more of the same kind, found at the push gate (2026-12-23)

`e2e/privacy.spec.ts:90` ("the visit counter is on every page, exactly once") failed on the iPhone profile only, alone as
well as in the long run, with `Navigation to "/design/rails" is interrupted by another navigation to "/privacy"`. It also
failed at commit `b14abfd0`, before the review fixes, so the fixes did not cause it.

**Measured first.** Run alone on the iPhone profile on a fresh test server, it failed twice in a row, and each time the
server's log printed `Fast Refresh had to perform a full reload` just before the failure. The test opens `/privacy`, then
moves to `/design/rails`, a screen it has not built yet: the first visit builds it, and the build's live reload reloads the
page being left, which overtakes the move. It is the same race as l5 and b15 above, nothing else. The computer and Android
profiles passed because the build finished before the move on those.

**Fixed the same way as plan 26-08 did.** The one move to `/design/rails` is now made again if it is overtaken (a retry for
up to 60 s that checks the page really is `/design/rails`). The check the test makes is unchanged: after the move, exactly
one visit-counter script on the page it lands on. After the change it passed on the iPhone (30 s), and it passed twice on
each of the three profiles in one run. Only `e2e/privacy.spec.ts` changed; nothing under `lib/`, `app/` or `components/`.

**A second one of the same kind, found by the full run at the same gate.** `e2e/board-name-band.spec.ts:661` (p1b, "a board
with no name yet", iPhone) failed in the long run with `Navigation to "/design/rocker" is interrupted by another navigation
to "/design/outline"`, and failed again alone, three times out of three. The cause is the same live reload: the test walks all
eight screens one after another on the iPhone's slow test server, and each first visit builds that screen. Once the moves were
made again, the test ran past its own 30-second default instead (about 31 to 35 s on the iPhone, the screens building one by
one), so it now carries the same 240-second limit its neighbours in that file already have. With both changes it passed twice
on the iPhone and once on the Android phone (the computer skips it). Every figure and word it checks is unchanged. This one was
not on the list the founder was given, so it is written here: on a production build it has no builds to wait for.

## On your iPhone

On the live site after go-live, in Safari on your own iPhone:

1. **Open a board file.** On the home page press Open a board file… and pick one of your own .brd files. "Reading the
   file…" shows, then within a few seconds the Board file preview opens with the drawings and its figures, and the four
   blank makers show under them well inside five seconds of the pick. Close it: nothing changes on the home page.
2. **Open as a Board.** Pick the file again and press Open as a Board. TEMPLATE opens on the file's board; from the ☰
   menu, BOTTOM, RAILS and FINS each show it as fitted.
3. **The Shop.** From the ☰ menu open the Shop. The page opens and its boards show.
4. **Pin tips to Bottom.** On ROCKER, set Center Thickness to 1" and Tail Tip Thickness to 1", then Pick a Blank, search
   Arctic Foam 6'8" F and pick it. The picker closes and the line "The tail would sit 3/16" below the board's center…"
   shows under Pin tips to. Press Bottom and count how long the screen freezes before Bottom shows pressed and the line
   goes. A second or so is fine; if it is several seconds, say so, because that is the app being slow, not the test.
