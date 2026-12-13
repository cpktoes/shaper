---
phase: quick-261213-3ah
plan: 01
subsystem: shop
tags: [shop, preview, 3d, drag, quaternion, glide, svg]
status: complete
requires:
  - phase: quick-261212-w0v
    provides: the preview's 3D fill and the lines-over-the-fill rule
provides:
  - the Shop preview's 3D turns like the 3D page's board (ball under the hand, half a turn per short side)
  - the glide on release, the 3D page's own recipe, never under reduced motion
  - one frame per board, so the board turns in place
affects: [shop-preview, wire-view, view-3d]
actuals:
  tokens: 14600   # chars/4 over the realized diff (58,570 changed characters in 8 files)
  tasks: 4        # Task 5 is the orchestrator's look and the founder's feel
  commits: 3
tech-stack:
  added: []
  patterns:
    - "the preview's view held as a quaternion and turned by view-3d's dragTurn with the drawing's own screen axes"
    - "releaseVelocity: the 3D page's release-speed recipe as a pure, tested function the preview shares"
key-files:
  created: []
  modified:
    - lib/geometry/view-3d.ts
    - lib/geometry/view-3d.test.ts
    - lib/geometry/wire-view.ts
    - lib/geometry/wire-view.test.ts
    - components/shop/shop-wire-view.tsx
    - lib/shop/shop-wire.test.ts
    - lib/shop/shop-source.test.ts
    - e2e/shop-preview.spec.ts
key-decisions:
  - "The preview's 3D gets the 3D page's exact drag (the founder, 2026-12-13): a quaternion turned by dragTurn, half a turn per shorter side, glide by glideAt"
  - "One frame per board, option (a): today's opening viewBox held for every turn; the sphere fit (b) drew the board 41.7-66.6% smaller as it opens and was rejected"
  - "three-d-screen.tsx keeps its own copy of the release recipe on purpose (its rack and walk glides read vx and vy apart); it is untouched"
requirements-completed: [3AH-R1, 3AH-R2, 3AH-R3, 3AH-R4, 3AH-R5, 3AH-R6]
duration: about 50 min
completed: 2026-12-13
---

# Quick 261213-3ah: The Shop preview's 3D turns like the 3D page's board — Summary

**The 3D drawing in a Shop card's preview now turns like a board in your hands: the spot you grab follows your finger, a
drag across the drawing's height is half a turn, a flick glides to rest, and the board holds one size and turns in place.
It opens exactly as before, pixel for pixel.**

## What the founder will feel

- **The spot he grabs follows his finger.** Before, a sideways drag spun the board about its own upright line, like a
  plate turning on a table, so the part under his finger swung away from it. Now the board turns like a ball under the
  hand, exactly as the board on the 3D page does.
- **A drag across the drawing's height is half a turn**, the 3D page's rate. Before, a drag across the window was more
  than a whole turn.
- **Drag straight back and it is as it opened.**
- **A flick glides on and stops** within about half a second. Holding still before letting go stops it dead, and so does
  the phone's or computer's "reduce motion" setting. A tap on a gliding board stops it. It never turns by itself.
- **Level is now a drag up, and the deck face-on a drag down**, as on the 3D page (the old drawing had these the other way
  round). Nothing stops the tip any more, so the board can be turned right over to look at its bottom.
- **The board holds one size** and turns about its own middle, which stays where the preview first draws it. Before, the
  drawing re-fitted itself round the board on every frame, so the board swelled and shrank by about a fifth and its middle
  drifted under the finger. Stood up, or turned across a short phone window, its ends now run cleanly off the drawing's
  edge rather than the whole board shrinking to fit.
- **What does not change:** the opening picture, the board-coloured fill, the lines drawn over it (all the way down the
  near rail at level), the channel and concave lines, and the fins' behind-from-above, in-front-from-below rule.

## The frame

- **(a) chosen:** the frame is the box the board has as it opens (`wireFrame`), held for every turn. On the four stand-in
  boards it is character for character today's opening viewBox (Shortboard `-892 -327 1760 636`, Longboard 12'0"
  `-1788 -649 3542 1296`, Channel Bottom Thruster `-916 -332 1808 644`, Keel Twin `-858 -342 1655 662`).
- **(b) rejected** (plan-time figures): a frame big enough for every turn would draw the board 41.7% smaller as it opens at
  380×240, 49.6% at 366×200, 54.5% on the computer's 825×407 window and 66.6% on the iPhone's 121-dot window.
- **Clipping seen in the pictures:** only the drag down a quarter (deck face-on, the length lying slanted). On the computer
  the tail's corner is cut at the top-left and the nose tip just touches the bottom-right edge. On the iPhone's 120-dot
  window the deck runs off the top and the right side. Both are clean cuts at the drawing's edge, as the plan measured
  (about 21 and 30 dots). No other picture clips.
- **`lib/shop/preview-fit.ts` needs no change**, and is unchanged. It never reads the 3D's frame: the 3D's height is what
  the room leaves (never under `PREVIEW_WIRE_LEAST`, 120), its width is the column's or the computer's window's, and
  `shopDrawingShapes` (`components/shop/shop-preview-drawings.tsx`) lists only the bottom and the rocker. The only
  reader of the 3D's `viewBox` anywhere is this task's own browser case t6.

## The identity with today's drawing (scratch `3ah-identity.mts`)

Today's projection (saved from HEAD before any edit) against the new one, on Shortboard 6'0", Longboard 12'0", Channel
Bottom Thruster and Keel Twin, at the seven test views:

- **After Task 1:** far, near, solid, outline, fins, finsBehind and viewBox identical, character for character, at six
  views on all four boards: the opening, the founder's (−0.5, 0.02), side-on, from below, oblique and steepest.
- **Exactly end-on (π/2, 0)** differs, as the plan expected: single coordinates that round the other way by 1 mm where a
  point sits on a half millimetre (for example `-126 7` against `-127 7`), in far, near and solid on every board and the
  outline on the Longboard and Keel Twin. This is floating-point noise at an exact edge-on view (cos π/2 is 6e-17, not
  0). A real drag never lands exactly there.
- **After Task 3:** the same six views identical, and `wireFrame(model)` equal to the old opening viewBox on all four
  boards.
- In the unit tests, every point lands within 1e-9 mm of the old two-number formula at all seven views (343 grid points
  each), and the eye's direction within 1e-12.

## Timing (scratch `3ah-timing.mts`, 200 frames of a drag, 7 rounds)

| Board | old best / median (ms) | new best / median (ms) | wireFrame, once per board (ms) |
|---|---|---|---|
| Longboard stretched to 12' (longboard\|asis\|soft) | 5.55 / 5.99 | 5.44 / 5.77 | 0.47 / 0.51 |
| Longboard with two wings (wing\|longboard\|two) | 5.15 / 5.22 | 4.90 / 5.06 | 0.43 / 0.47 |
| stand-in Longboard 12'0" | 5.55 / 5.74 | 5.36 / 5.50 | 0.49 / 0.49 |

Every whole frame is under the 8 ms line, and the new projection is slightly quicker than the old on all three. The frame
is worked out once when the board lands, never per turn.

## Pixel comparison (scratch `3ah-compare.mts`, tolerance 0)

| Pair | Size | Pixels that differ |
|---|---|---|
| before-desktop-opening vs after-desktop-opening | 808×407 | 0 |
| before-iphone-opening vs after-iphone-opening | 1098×363 | 0 |
| after-iphone-back vs after-iphone-opening | 1098×363 | 0 |
| after-desktop-back vs after-desktop-opening | 808×407 | 18,540, each by 1-6 levels of 255 |

**Finding (desktop back against opening).** The two pictures look the same. The differences are faint shading steps of 1
level in 17,283 pixels, 2 in 1,172 and at most 6 in 11, all inside the board. The board's position is the same in both. The reported turn is the
opening's to every figure (`0.2956 0.0755 -0.2356 0.9227`) and the viewBox the same. A scratch probe
(`3ah-probe2/probe.spec.ts`, desktop) repeated the same two drags and checked every path of the drawing after the drag
back: **every path's data is identical to the opening's, and the screenshot after the drag back differs from the opening
in 0 pixels.** Other 0-pixel results: the opening shot twice 800 ms apart, and with the mouse resting on the drawing.
So the drawing is the same. The 1-level steps come from the browser's software rasteriser on that one run; the pictures
run took the whole-preview screenshot between the two. Per the plan, the pictures were not retaken.

## Pictures

All in `.planning/quick/261213-3ah-shop-wire-drag-like-3d/pictures/`. Each was opened and looked at. The viewBox reads
`-892 -327 1760 636` in every after picture on both profiles.

| File | What it shows |
|---|---|
| before-desktop-opening.png | Today's opening on the computer: the Shortboard turned a little, seen from above, deck lines over the fill, two fins showing behind the tail. The same view as w0v's after-t3-desktop-opening.png. |
| before-iphone-opening.png | The same opening on the iPhone's 366×120 window. |
| after-desktop-opening.png | Identical to the before picture (0 pixels differ). |
| after-iphone-opening.png | Identical to the before picture (0 pixels differ). |
| after-desktop-preview.png | The whole preview on the computer: header, Rate This Board, the 3D in its faint window on the left, the bottom and the rocker standing on the right, nothing out of place. |
| after-iphone-preview.png | The whole preview on the iPhone: the 3D, then the bottom, then the rocker stacked, Close and Open as a Copy at the foot. |
| after-desktop-right-half.png | After a drag right of half the short side: the board a quarter turned about the picture's upright, now seen nearly end-on, the tail up-left, the nose down-right, the three fins standing off it. It is the same size and centred where the opening's middle was (turn `0.1556 0.2624 0.4859 0.8191`). |
| after-iphone-right-half.png | The same quarter turn on the iPhone, same turn reading. |
| after-desktop-back.png | After the same drag straight back: the opening again, by eye identical (see the pixel finding above). |
| after-iphone-back.png | The opening again, 0 pixels different. |
| after-desktop-down-quarter.png | After a drag down a quarter of the short side: the deck from almost straight above, the board lying slanted. Its tail corner is cut cleanly at the top-left edge and the nose tip touches the bottom-right. That is the expected clip; the board is not shrunk (turn `0.6262 0.1599 -0.1888 0.7394`). |
| after-iphone-down-quarter.png | The same deck-from-above on the 120-dot window: the deck runs cleanly off the top and right edges, as measured at plan time. |
| after-desktop-up-fifth.png | After a drag back up and then up a fifth of the short side: the board at about level, side-on. The rings run down the near rail, the rocker shows, and all three fins hang below. The eye is a hair under level, so the fins are drawn in front (turn `-0.004 -0.001 -0.2474 0.9689`). |
| after-iphone-up-fifth.png | The same about-level view on the iPhone. |

No specks, holes or stray triangles in any picture.

## Gates

| Gate | Exit | Counts |
|---|---|---|
| `npx vitest run` wire-view, shop-wire, shop-source, view-3d (per task) | 0 | 114 passed after Task 3 |
| `npm test` (whole unit suite) | 1, then 0 on rerun | 16,304 passed, 2 skipped, 1 failed: `lib/geometry/blank-fit.test.ts` "the board's deck sits exactly the deck skin below the blank's deck…" timed out at 5,000 ms under load (load average about 25; this task never touches that file). Rerun alone: 86 of 86 passed, exit 0. |
| `npx next typegen` | 0 | |
| `npx tsc --noEmit` | 0 | |
| `npm run lint` | 0 | 0 errors, 1 warning that was already there (`lib/db/import-designs-action.test.ts` `_calls`) |
| Task 1 browser: `-g "261213-3ah\|v1\."` on desktop, iPhone, Android | 0 | 10 passed, 2 skipped (v1 skips Android by design) |
| Task 2 browser: `-g "261213-3ah"` on three profiles | 0 | 15 passed |
| Task 3 browser: `-g "261213-3ah\|v1\."` on three profiles | 0 | 22 passed, 2 skipped |
| `e2e/shop-preview.spec.ts` + `e2e/shop-home.spec.ts`, three profiles, `PW_PORT=3137` | 0 | 71 passed, 16 skipped (the specs' own Android and profile skips) |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` (built first) | 0 | 51 passed, 3 skipped |

`components/3d` is untouched: `git diff --stat 549834e1 -- components/3d` is empty.

## Commits

- `1bb78f5f` fix(quick-261213-3ah): the Shop preview's 3D turns like a ball under your hand, like the 3D page's board
- `01041e70` fix(quick-261213-3ah): the Shop preview's 3D glides to rest when let go mid-drag, like the 3D page's board
- `bc63511b` fix(quick-261213-3ah): the Shop preview's 3D holds one frame, so the board turns in place under your hand

Nothing pushed. The pictures and this SUMMARY are left for the orchestrator's docs commit. `AGENTS.md` was not rewritten by
`next dev` this time.

## Deviations from Plan

1. **[Rule 1 - Bug in a test] A "straight back" check read by angle could not tell 1e-12.** The plan asked that the drag
   back land "within 1e-12" in `lib/shop/shop-wire.test.ts`, and the first browser run read t1's return with `turnAngle`
   against 0.01. `turnAngle` works through `acos`, which cannot resolve an angle that small: in the browser, four-figure
   numbers gave 0.012 for a turn that is the opening to every figure. Both checks now compare the four numbers directly
   (1e-12 in the unit test, 2e-4 a number in the browser, either sign), which is what the plan's t1 step 6 specifies.
   Found in Task 1; in commit `1bb78f5f`.
2. **[Rule 3 - Blocking] A test helper's name clash.** `wire-view.test.ts` already has a module-level `turn(a, b, c)`
   helper, so the converted "every piece wound one way" loop names its view `view`, not `turn`. Task 1.
3. **Test placement.** t6 sits at the end of the closing describe (after t4), and the reduced-motion describe (t5) comes
   last. `openWire` and the flick helper `flickWire` are at module level so both describes share them. The flick helper
   also records `viewBox` changes and can land a second press, so t4 and t6 use the same one helper.
4. **The desktop back-vs-opening pixel count was 18,540, not 0** (see the finding above). The drawing itself is proved
   identical by path data and by a 0-pixel rerun; it was reported, not retaken, as the plan says.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: lib/geometry/wire-view.ts (`export function wireFrame`, `dragWireTurn`, `wireGlideTurn`, `wireReleaseVelocity`)
- FOUND: lib/geometry/view-3d.ts (`export function releaseVelocity`, `GLIDE_SAMPLE_MS`)
- FOUND: components/shop/shop-wire-view.tsx (`wireFrame(model)`, `dragWireTurn(`, `wireGlideTurn(`)
- FOUND: e2e/shop-preview.spec.ts (`261213-3ah`, `wireTurnText(WIRE_OPENING)`)
- FOUND: all 14 pictures
- FOUND commits: 1bb78f5f, 01041e70, bc63511b
