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
| b1 | e2e/brd-fit-preview.spec.ts:186 | slow | preview not open in 5 s (line 196), 17.0 s | passed, 21.0 s | | | |
| b6 | e2e/brd-fit-preview.spec.ts:388 | slow | preview not open in 5 s (line 395), 11.5 s | passed, 15.0 s | | | |
| b7 | e2e/brd-fit-preview.spec.ts:449 | slow | preview not open in 5 s (line 460), 9.8 s | passed, 17.9 s | | | |
| b9 | e2e/brd-fit-preview.spec.ts:527 | slow | preview not open in 5 s (line 534), 8.9 s | passed, 15.6 s | | | |
| b10 | e2e/brd-fit-preview.spec.ts:579 | slow | preview not open in 5 s (line 596), 9.2 s | preview opened, then its own check "the block must show well inside five seconds" failed: the blanks showed 12,948 ms after the pick (line 604). On the production build the same test passed on the iPhone (2,367 ms) and the Android (1,795 ms) | | | |
| b13 | e2e/brd-fit-preview.spec.ts:762 | slow | preview not open in 5 s (line 775), 10.2 s | passed, 26.8 s | | | |
| b14 | e2e/brd-fit-preview.spec.ts:838 | slow | preview not open in 5 s (line 845), 10.1 s | passed, 15.9 s | | | |
| b15 | e2e/brd-fit-preview.spec.ts:858 | slow | preview not open in 5 s (line 869), 10.1 s | the preview opened; then the move to BOTTOM was overtaken by the test server's live-reload (line 885, the same thing as l5). With that move retried too it passed, 51.4 s | | | |
| b18 | e2e/brd-fit-preview.spec.ts:966 | slow | preview not open in 5 s (line 975), 9.9 s | passed, 15.8 s | | | |
| b31 | e2e/brd-fit-preview.spec.ts:1153 | slow | preview not open in 5 s (line 1159), 9.0 s | passed, 17.9 s | | | |
| b23 | e2e/brd-fit-preview.spec.ts:1245 | slow | preview not open in 5 s (line 1256), 9.8 s | passed, 16.8 s | | | |
| b24 | e2e/brd-fit-preview.spec.ts:1336 | slow | preview not open in 5 s (line 1347), 9.7 s | passed, 15.9 s (18.7 s with its move to RAILS retried) | | | |
| b38 | e2e/brd-fit-preview.spec.ts:1370 | slow | preview not open in 5 s (line 1387), 9.7 s | passed, 18.0 s (17.9 s with its move to RAILS retried) | | | |
| b32 | e2e/brd-fit-preview.spec.ts:1519 | slow | preview not open in 5 s (line 1529), 9.5 s | passed, 16.0 s | | | |
| b33 | e2e/brd-fit-preview.spec.ts:1582 | slow | preview not open in 5 s (line 1593), 9.4 s | passed, 16.9 s (18.3 s with its move to FINS retried) | | | |
| l5 | e2e/shop-logo.spec.ts:119 | race | the move to `/shop` overtaken by a reload of `/` (line 126), 14.9 s | passed with the move retried, 13.0 s | | | |
| tip below centre | e2e/tip-below-center.spec.ts:35 | neither | the 30 s limit ran out while opening Pick a Blank (line 66 of e2e/helpers/blank-picker.ts), 31.0 s | with 2 minutes: failed, the press on Bottom did not answer for 92 s (line 59). With 6 min 40 s: passed in 2 min 6 s, Bottom taking 93 s. Production build: passed, Bottom taking 4.3 s (iPhone) and 3.7 s (Android) | | | |

Fifteen are **slow**: the test browser's unoptimised build, not the app. One is a **race**: the test server's live-reload
overtaking a move, which a production build cannot do. One, the tip-below-centre test, is **neither** by this plan's own
rule (it still fails with two minutes), and the measurement behind it points at the app: one press freezes the page for
about four seconds even on the production build.
