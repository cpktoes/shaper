---
quick_id: 261213-btk
slug: shop-wire-auto-zoom-back
date: 2026-12-13
type: quick
status: planned
phase: quick-261213-btk
plan: 01
wave: 1
depends_on: []
files_modified:
  - lib/geometry/wire-view.ts
  - lib/geometry/wire-view.test.ts
  - components/shop/shop-wire-view.tsx
  - lib/shop/shop-wire.test.ts
  - lib/shop/shop-source.test.ts
  - e2e/shop-preview.spec.ts
  - .planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/
  - .planning/quick/261213-btk-shop-wire-auto-zoom-back/261213-btk-SUMMARY.md
autonomous: false
requirements: [BTK-R1, BTK-R2, BTK-R3, BTK-R4]

estimate:
  tokens: 95000
  raw_tokens: 95000
  tasks: 3
  confidence: low
  # estimate-calibration: factor 1, 0 samples. Task 1 (about 45k): the before pictures, one reverse-apply of bc63511b
  # (six files, checked clean at plan time), one new unit case, one new browser case, the 3ah describe on three
  # profiles, one commit. Task 2 (about 50k): identity and timing scratch scripts (both adapted from 3ah's), the scoped
  # gates, the after pictures read one by one, the pixel comparison, the SUMMARY. Task 3: the orchestrator's look, push
  # and the founder's feel.

must_haves:
  truths:
    - "BTK-R1: The Shop preview's 3D fills its window at every turn again, exactly as before bc63511b: projectWire works out the frame round that turn's rings, long lines, outline and fins (4% of the width and 8% of the height either side, whole millimetres) and the drawing takes it on every painted frame. Turned end-on the board grows to fill the window's height; laid over to show its deck it shrinks to fit rather than running off the edge. The one-frame function and the drawing's overflow-hidden class are gone, so lib/geometry/wire-view.ts and components/shop/shop-wire-view.tsx are byte for byte what shipped at 01041e70"
    - "BTK-R2: The drag and the glide (1bb78f5f, 01041e70) are untouched: a ball turn under the hand, half a turn for a drag the length of the drawing's shorter side, measured in the drawing's own CSS dots once at the press and never from the viewBox, so the feel does not change as the frame zooms; a flick glides to rest; a press stops a glide; nothing glides under reduced motion; data-shop-wire-view reports four numbers. Browser cases t1-t5 are exactly their 01041e70 form and pass on the computer, the iPhone and the Android phone"
    - "BTK-R3: The preview opens pixel for pixel as it opened before bc63511b (the opening 21-01 and w0v shipped, unchanged at 01041e70 and on the live site at 3e88041f): the stand-in Shortboard 6'0\" opens in viewBox -892 -327 1760 636, the four stand-in boards' openings match HEAD's one frame character for character, and the opening screenshots on the computer and the iPhone match the before screenshots with 0 pixels different"
    - "BTK-R4: Proved: a unit case pins the fit rule at four turns and that a sideways quarter turn re-frames the board; browser case t6 is the old t6's opposite (a quarter turn changes the viewBox, the drag straight back brings the opening's back exactly, and a glide moves it); one whole frame stays at or under 8 ms on the heaviest boards; typegen, tsc, lint, the unit suite, the two Shop specs on three profiles and the production suite exit 0; every picture was opened and described; the founder feels it on the live site"
  artifacts:
    - path: lib/geometry/wire-view.ts
      provides: "projectWire(model, turn) returning far, fins, finsBehind, solid, outline, near and the viewBox fitted to that turn, exactly 01041e70's file; no one-frame function"
      contains: "viewBox: box.join"
    - path: components/shop/shop-wire-view.tsx
      provides: "the drawing's viewBox read from that frame's picture, exactly 01041e70's file; the drag's short side read from the drawing's CSS box at the press"
      contains: "viewBox={picture?.viewBox}"
    - path: lib/geometry/wire-view.test.ts
      provides: "01041e70's cases (the skin never moves the frame; straight back gives the very same picture, frame included) plus one new case: the fit rule at the opening, a quarter turn right, down a quarter and up a fifth, and the quarter turn's frame narrower at the same height"
      contains: "261213-btk"
    - path: lib/shop/shop-wire.test.ts
      provides: "01041e70's side-on case: the frame holds the whole made-up board"
      contains: "side.viewBox"
    - path: lib/shop/shop-source.test.ts
      provides: "the wire-view allow-list naming exactly what the drawing imports again"
      contains: "\"projectWire\", \"wireGlideTurn\""
    - path: e2e/shop-preview.spec.ts
      provides: "the 3ah describe with t1-t5 as at 01041e70 and a new t6: the opening frame, a quarter turn re-frames it, the drag back restores it exactly, a glide moves it"
      contains: "261213-btk"
    - path: .planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/
      provides: "before (HEAD, one frame) and after opening pictures on the computer and the iPhone compared pixel for pixel, and after a quarter turn right, straight back, down a quarter and up a fifth, each viewBox logged"
    - path: .planning/quick/261213-btk-shop-wire-auto-zoom-back/261213-btk-SUMMARY.md
      provides: "what the founder will feel, the identity, the timing, the pictures, the gates"
  key_links:
    - from: components/shop/shop-wire-view.tsx svg viewBox
      to: lib/geometry/wire-view.ts projectWire
      via: "the picture of the turn last drawn carries its own frame, recomputed once per painted frame of a drag or a glide"
      pattern: "viewBox=\\{picture\\?\\.viewBox\\}"
    - from: components/shop/shop-wire-view.tsx onPointerDown
      to: lib/geometry/wire-view.ts dragWireTurn
      via: "the drag's half-turn length is min(clientWidth, clientHeight) of the svg in CSS dots, read once at the press; the viewBox never enters it"
      pattern: "short: shortSide\\(svg\\)"
    - from: e2e/shop-preview.spec.ts t6
      to: the drawing's viewBox attribute
      via: "read at the opening, after a quarter turn, after the drag back and through a glide"
      pattern: "261213-btk"
---

<objective>
Give the Shop preview's 3D its auto zoom back. On 2026-12-13, after feeling quick 261213-3ah on the live site, the founder
said: "I liked how the 3D shop preview auto zoomed to the window size before. Let's keep these drag controls but those
zoom features."

What 3ah did, in three commits on main:
- `1bb78f5f` the ball drag through `dragTurn`: kept.
- `01041e70` the glide on release: kept.
- `bc63511b` one frame per board: undone by this task.

Before bc63511b, `projectWire` in `lib/geometry/wire-view.ts` worked out the drawing's viewBox on every frame from that
turn's picture. So the board always filled the preview's window: seen end-on it drew large, laid flat it fitted the width.
bc63511b replaced that with one frame for every turn, the old opening frame, made by a new function. It also added
`overflow-hidden` to the svg. Since then the board turns in place and is cut at the window's edges.

This task takes bc63511b out whole and keeps everything else. The two source files return byte for byte to what shipped
at 01041e70. The tests return to 01041e70's form, with two new cases that pin the fit:
- a unit case: the frame rule at four turns;
- a browser t6: the old t6's opposite.

The opening must not move by a dot. It never did: bc63511b's one frame WAS the old opening frame. That is proved again
here, by the source diff, a scratch identity check and before/after screenshots.

Purpose: the founder looks round a shared board by turning it, and wants the board to fill the window whatever its turn.
Output: one `fix(quick-261213-btk): …` commit, pictures, a SUMMARY.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@AGENTS.md

Read before writing anything (each once):
- `git -C /Users/kontoes/Code/shaper show bc63511b`: the whole commit, six files. This task reverses all of it.
- `.planning/quick/261213-3ah-shop-wire-drag-like-3d/261213-3ah-SUMMARY.md`: the sections "The frame", "The identity
  with today's drawing", "Timing", "Pixel comparison" and "Pictures". It records:
  - the four stand-in boards' opening frames (Shortboard 6'0" `-892 -327 1760 636`, Longboard 12'0"
    `-1788 -649 3542 1296`, Channel Bottom Thruster `-916 -332 1808 644`, Keel Twin `-858 -342 1655 662`);
  - that `lib/shop/preview-fit.ts` never reads the 3D's frame;
  - the 18,540-pixel faint-shading finding on one desktop back picture.
- `e2e/shop-preview.spec.ts` lines 453-676: `flickWire`, `openWire`, the 3ah describe with `wireGeometry`, `turnGap`,
  `expectSameTurn` and `dragWire`, then t1-t6 and the reduced-motion t5.
- `lib/geometry/wire-view.test.ts` lines 401-520: the "drawing held as a turn" describe, with `realBoard`, `fieldsOf`,
  `phase16Boards` and the `TURNS` list defined above it.
- `components/shop/shop-wire-view.tsx` lines 113-229: `shortSide`, `onPointerDown`, `endDrag` and the svg.
- Scratch recipes from 3ah, all still in the scratchpad:
  - `/private/tmp/claude-501/s/877293803707/scratchpad/3ah-pictures/pictures.config.ts` and `pictures.spec.ts`: the
    picture script, with a before stage and an after stage;
  - `/private/tmp/claude-501/s/877293803707/scratchpad/3ah-identity.mts`;
  - `/private/tmp/claude-501/s/877293803707/scratchpad/3ah-timing.mts`;
  - `/private/tmp/claude-501/s/877293803707/scratchpad/3ah-compare.mts`.
- Plan-time copies of the code, already in the scratchpad:
  - `/private/tmp/claude-501/s/877293803707/scratchpad/btk-wire-view-01041e70.ts` is 01041e70's `wire-view.ts`, its
    `./` imports rewritten to absolute paths so `tsx` can load it;
  - `/private/tmp/claude-501/s/877293803707/scratchpad/btk-old-box.mts` and `btk-phase16-probe.mts` are the plan's
    measurements, figures below.

## Measured at plan time (01041e70's projectWire, at exact turns)

These are the per-turn frames. "Short" is the drawing's shorter side.

| Board | opening | quarter turn right (drag right short/2) | down a quarter (drag down short/4) | up a fifth (drag up short/5) |
|---|---|---|---|---|
| stand-in Shortboard 6'0" | `-892 -327 1760 636` | `-504 -327 932 636` | `-892 -560 1760 1071` | `-892 -85 1760 277` |
| stand-in Longboard 12'0" | `-1788 -649 3542 1296` | `-975 -649 1841 1296` | `-1788 -1109 3542 2204` | `-1788 -111 3542 516` |
| unit tests' Shortboard (phase16 `shortboard\|asis\|hard`, no fins) | `-916 -332 1808 644` | `-460 -332 894 644` | `-916 -574 1808 1097` | `-916 -73 1808 143` |

- At the opening, each frame is equal to HEAD's one frame on all four stand-in boards. A half turn (t1) frames the
  Shortboard at `-868 -327 1760 636`, its mirror image.
- A sideways turn never moves the frame's top or height. Turning about the picture's upright line moves no point up or
  down.
- How big the board draws compared with the opening (stand-in Shortboard):
  - computer window (808×407): quarter turn right 1.39×, down a quarter 0.83×, up a fifth 1.00×;
  - iPhone window (366×121): quarter turn right 1.00×, down a quarter 0.59×, up a fifth 1.09×.
- 01041e70's per-frame projection, 200 frames of a drag, one round:
  - stand-in Longboard 12'0": 6.37 ms a frame;
  - Shortboard: 3.76 ms;
  - Channel Bottom Thruster: 3.37 ms;
  - Keel Twin: 2.97 ms.

  3ah measured the fit alone at about 0.5 ms.

## The drag's feel does not change with the zoom

`dragTurn(turn, dx, dy, shortSide, axes)` in `lib/geometry/view-3d.ts` turns by `π × length / shortSide`. The drawing
works out `shortSide` as `Math.min(svg.clientWidth, svg.clientHeight)`, in CSS dots. Only if those are 0 does it use the
bounding box. On every preview layout that is the drawing's CSS height, set by `previewWireFit` and never by the viewBox.

The short side is read once, when the press lands. It is held in `dragRef` for the drag and its glide
(`wireReleaseVelocity(…, drag.short)`). Neither this task nor bc63511b touches any of it. So a drag across the drawing's
height stays half a turn however the frame zooms.

What comes back with the zoom is the trade bc63511b was made to avoid. The board swells and shrinks as it turns (figures
above), and its middle drifts with the fitted box. So the spot under the finger is followed less exactly while the zoom
changes. The founder has asked for exactly that.

## Before anything: when and where

- Work on branch `premium-branding` in the main checkout, `/Users/kontoes/Code/shaper`, at HEAD `3e88041f` (live).
  - No worktree.
  - Never `cd` anywhere: use absolute paths and `git -C /Users/kontoes/Code/shaper`.
  - Never read, print or name any environment file.
- Stage files by explicit path only. **Never stage `marketing/README.md`, `marketing/email/` or `brand/inter/dtf-shirt/`**
  (the founder's own work in progress). If `next dev` rewrites `AGENTS.md`, leave that change unstaged and say so in the
  SUMMARY.
- Browser runs use `PW_PORT=3137`; the production suite uses `PW_PROD_PORT=3138`. Never use any other port, and never
  stop anything you did not start.
  - Before the first browser run, check that nothing listens on 3137 or 3138 (`lsof -nP -iTCP:3137 -sTCP:LISTEN`, the
    same for 3138).
  - Check that no `next dev` from `/Users/kontoes/Code/shaper` is running (`ps -axo pid,command`, look for that path).
    Next allows one `next dev` per checkout. If one is running, do not stop it: stop and report to the orchestrator.
- Run each long browser run in the background, writing to a log in the scratchpad. Then read its last lines (the exit
  code) in their own call.
  - A failure that is only a timeout gets one rerun on its own (`PW_PORT=3137 npx playwright test <file> -g "<case>"
    --project=<project>`). Any other failure is real.
  - No `--update-snapshots`, no baseline changes.
- One code commit, `fix(quick-261213-btk): …`, written in plain English about the board and the screen (see Task 1). It
  ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Write the message to a scratch file and
  commit with `git -C /Users/kontoes/Code/shaper commit -F <file>`.
- Leave the pictures and the SUMMARY uncommitted: the orchestrator makes the docs commit. Nobody but the orchestrator
  pushes.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: The fit back, end to end — bc63511b reversed, the fit pinned in a unit case and a browser case, one commit</name>
  <files>lib/geometry/wire-view.ts, lib/geometry/wire-view.test.ts, components/shop/shop-wire-view.tsx, lib/shop/shop-wire.test.ts, lib/shop/shop-source.test.ts, e2e/shop-preview.spec.ts, .planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/</files>
  <read_first>git show bc63511b (whole); e2e/shop-preview.spec.ts lines 453-676; lib/geometry/wire-view.test.ts lines 401-520; /private/tmp/claude-501/s/877293803707/scratchpad/3ah-pictures/pictures.spec.ts and pictures.config.ts</read_first>
  <action>
**1. Preflight.** Run the port and `next dev` checks in the context section. `git -C /Users/kontoes/Code/shaper status
--short` must show only the founder's three paths, and HEAD must be `3e88041f`. Anything else: stop and report.

**2. The before pictures, at HEAD, before any edit.**
- Make a new scratch folder, `/private/tmp/claude-501/s/877293803707/scratchpad/btk-pictures/`, and copy 3ah's
  `pictures.config.ts` and `pictures.spec.ts` into it.
- In the config, point `testDir` at the new folder.
- In the spec, change three things:
  - `OUT` becomes `/Users/kontoes/Code/shaper/.planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures`;
  - the stage variable becomes `SHOP_BTK_STAGE`;
  - the test is named "btk pictures".

  Nothing else changes. The after stage already takes, in order: the opening, the whole preview, a quarter turn right
  (a drag right of half the short side), straight back, down a quarter of the short side, back up (no picture) and up a
  fifth. It logs each picture's `data-shop-wire-view` and its `viewBox`.
- Run the before stage on the computer and the iPhone: `SHOP_BTK_STAGE=before PW_PORT=3137
  /Users/kontoes/Code/shaper/node_modules/.bin/playwright test --config
  /private/tmp/claude-501/s/877293803707/scratchpad/btk-pictures/pictures.config.ts --project=desktop --project=iphone`.
  Run it in the background with a log.
- It writes `before-desktop-opening.png` and `before-iphone-opening.png`. Both logs must read viewBox
  `-892 -327 1760 636` and turn `0.2956 0.0755 -0.2356 0.9227`. Anything else: stop and report.

**3. Reverse bc63511b whole.**
- Run `git -C /Users/kontoes/Code/shaper show bc63511b --format= | git -C /Users/kontoes/Code/shaper apply -R`.
  - Use this, not `git revert`: it leaves no revert in progress and stages nothing.
  - At plan time `apply -R --check` passed on all six files. The `shop-source.test.ts` hunk lands 13 lines off, from
    quicks 34o and 363.
- Then `git -C /Users/kontoes/Code/shaper diff --exit-code 01041e70 -- lib/geometry/wire-view.ts
  components/shop/shop-wire-view.tsx lib/shop/shop-wire.test.ts lib/geometry/wire-view.test.ts e2e/shop-preview.spec.ts`
  must exit 0: all five files byte for byte 01041e70's.
- `git -C /Users/kontoes/Code/shaper diff -- lib/shop/shop-source.test.ts` must show one change only: the `"wire-view"`
  allow-list line no longer names `wireFrame`. Every 34o/363 line stays.

What this brings back, in words:
- `projectWire` again gathers the box over every point it draws (the far and near pieces, the outline, the fins; never
  the skin), pads it by 4% of its width and 8% of its height either side, rounds to whole millimetres, and returns it as
  `viewBox`. An empty model gets `0 0 1 1`.
- The drawing's svg takes `viewBox={picture?.viewBox}`, so the frame follows the turn on every painted frame.

`wireFrame` goes. Nothing else ever used it: only the drawing and the tests, and `lib/shop/preview-fit.ts` never read the
3D's frame (3ah SUMMARY). `overflow-hidden` goes too. With the fit nothing reaches past the frame, the svg clips at its
own box by default anyway, and the component must be the very file that shipped.

**4. Add one unit case** to `lib/geometry/wire-view.test.ts`. Put it in the describe "the drawing held as a turn of the
board, like the 3D page's (quick 261213-3ah)", right after the case "nothing stops the tip: …".

Name it: "the frame fits each turn, as before the one-frame change: the box round that turn's rings, long lines, outline
and fins, 4% of its width and 8% of its height either side (quick 261213-btk)". Give it a 60_000 timeout like its
neighbours. What it does:
- Build `real` from `realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard")).model`.
- Use four turns:
  - `WIRE_OPENING`;
  - a quarter turn right, `dragWireTurn(WIRE_OPENING, 200, 0, 400)`;
  - down a quarter of the short side, `dragWireTurn(WIRE_OPENING, 0, 100, 400)`;
  - up a fifth, `dragWireTurn(WIRE_OPENING, 0, -80, 400)`.
- For each turn, work out the expected frame from the rule, never a typed figure. This is the body of bc63511b's
  removed "one frame per board" case, with the turn as a parameter:
  - `screen = wireScreenOf(turn)`;
  - the points are every point of `real.rings`, `real.deck` and `real.bottom`, then `real.outline`, then the fins
    flattened;
  - take the min and max of screen X and screen Y;
  - pad by 0.04 of the width and 0.08 of the height either side;
  - `Math.round` each of x, y, width, height.

  Expect `projectWire(real, turn).viewBox.split(" ").map(Number)` to equal it.
- Then compare the quarter turn's frame with the opening's:
  - its width is under three quarters of the opening's (plan time: 894 against 1808);
  - its y and its height are each within 1 of the opening's (plan time: both `-332` and `644`), because a turn about
    the picture's upright moves nothing up or down.

The cases that come back with the reverse apply now pin the rest:
- "the fill moves nothing else", with `viewBox` back in its keys: the skin never moves the frame;
- "dragging straight back brings back the opening turn, and the very same picture", with `viewBox` back: the drag back
  restores the opening frame;
- "the box holds every point with a margin, and an empty model gets a unit box".

The module's export list case is back to 01041e70's list.

**5. Add browser case t6** to `e2e/shop-preview.spec.ts`. Put it in the describe "the preview's 3D turns like the 3D
page's board (quick 261213-3ah)", after t4, where the old t6 sat. Name it: "t6. the drawing fits the board at every
turn: a quarter turn re-frames it, the drag straight back brings the opening frame back, and a glide moves it (quick
261213-btk)". Use the describe's own helpers. In order:
1. `openWire(page)`, then expect `data-shop-wire-view` to read `wireTurnText(WIRE_OPENING)`.
2. Read the svg's `viewBox` as `frame`. Expect it to be exactly `-892 -327 1760 636`. Say in a one-line comment: the
   stand-in Shortboard 6'0"'s opening frame, as shipped before the one-frame change and read the same on the live site
   at 3e88041f (quick 261213-3ah SUMMARY).
3. `wireGeometry(wire)`, then `dragWire(page, testInfo.project.name, x - short / 4, y, short / 2, 0)`.
4. Poll `Math.abs(turnAngle(turnOf, WIRE_OPENING) - Math.PI / 2)` below 0.02, as t2 does.
5. Expect the wire `not.toHaveAttribute("viewBox", frame)`. Then read the new viewBox and compare it with `frame`:
   - its width under 0.75 of the opening's (plan time: 932 against 1760);
   - its y and its height within 2 of the opening's (plan time: `-327` and `636`).
6. `dragWire(page, testInfo.project.name, x + short / 4, y, -short / 2, 0)`. Poll `turnGap(turnOf, WIRE_OPENING)` at
   or under 2e-4, then expect the wire `toHaveAttribute("viewBox", frame)` exactly.
7. Run `flickWire(wire)`. Expect `viewBoxChanges.length` above 0 and `turnChanges` above 0: the frame follows the board
   while it glides.

t1-t5 stay exactly their 01041e70 form. bc63511b's two viewBox lines in t1 go with the reverse apply: the one mid-drag is
false now (a half turn frames the mirror image), and the drag-back one is in t6.

If step 6's exact check fails on one profile by a single millimetre in one number, loosen only that check to within 1
per number. That is a box edge rounding at a half millimetre after a real drag's turn. Record it as a deviation.

**6. Run, all exits 0:**
- `npx vitest run lib/geometry/wire-view.test.ts lib/shop/shop-wire.test.ts lib/shop/shop-source.test.ts
  lib/geometry/view-3d.test.ts`;
- `PW_PORT=3137 npx playwright test e2e/shop-preview.spec.ts -g "261213-3ah|261213-btk" --project=desktop
  --project=iphone --project=android`, in the background with a log. That covers t1-t6 and the reduced-motion t5 on
  three profiles.

**7. Commit** the six code and test files by explicit path, never the pictures. Use a message in this pattern, plain
English for a shaper:
- Subject: `fix(quick-261213-btk): the Shop preview's 3D zooms to fill its window at every turn again`.
- Body:
  - This morning the preview's 3D was changed to hold one size while it turns, so a board stood end-on or laid over was
    cut off at the window's edge.
  - The founder liked it better before. Now, as it was:
    - turned end-on the board grows to fill the window;
    - laid over to show the deck it shrinks to fit rather than running off the edge;
    - it opens exactly as it always has.
  - The drag and the glide are unchanged: the board turns like a ball under your hand, a drag across the drawing's
    height is half a turn, and a flick glides to rest.
- Last line: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  </action>
  <verify>
    <automated>git -C /Users/kontoes/Code/shaper diff --exit-code 01041e70 -- lib/geometry/wire-view.ts components/shop/shop-wire-view.tsx lib/shop/shop-wire.test.ts && npx vitest run lib/geometry/wire-view.test.ts lib/shop/shop-wire.test.ts lib/shop/shop-source.test.ts lib/geometry/view-3d.test.ts && PW_PORT=3137 npx playwright test e2e/shop-preview.spec.ts -g "261213-3ah|261213-btk" --project=desktop --project=iphone --project=android</automated>
  </verify>
  <done>
    - `lib/geometry/wire-view.ts`, `components/shop/shop-wire-view.tsx` and `lib/shop/shop-wire.test.ts` are byte for byte
      01041e70's.
    - `lib/shop/shop-source.test.ts` differs from HEAD only in the one allow-list line.
    - The new unit case and t6 pass. t1-t5 pass unchanged on the computer, the iPhone and the Android phone.
    - The two before pictures exist and log `-892 -327 1760 636`.
    - One `fix(quick-261213-btk): …` commit, with no pictures and none of the founder's paths in it. Nothing pushed.
  </done>
</task>

<task type="auto">
  <name>Task 2: Prove it whole — identity, timing, the scoped gates, the pictures looked at, the SUMMARY</name>
  <files>.planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/, .planning/quick/261213-btk-shop-wire-auto-zoom-back/261213-btk-SUMMARY.md</files>
  <read_first>/private/tmp/claude-501/s/877293803707/scratchpad/3ah-identity.mts, /private/tmp/claude-501/s/877293803707/scratchpad/3ah-timing.mts, /private/tmp/claude-501/s/877293803707/scratchpad/3ah-compare.mts, e2e/helpers/canvas-pixels.ts (lines 1-20 and 84-95)</read_first>
  <action>
**1. Identity (scratch).**
- Save HEAD's module: write `git -C /Users/kontoes/Code/shaper show 3e88041f:lib/geometry/wire-view.ts` to
  `/private/tmp/claude-501/s/877293803707/scratchpad/btk-wire-view-3e88041f.ts`. Rewrite its `from "./` imports to
  `from "/Users/kontoes/Code/shaper/lib/geometry/`, as was done for the 01041e70 copy.
- Write `/private/tmp/claude-501/s/877293803707/scratchpad/btk-identity.mts` after 3ah's identity script. Use the same
  four stand-in boards through `shopWireModel(parseSnapshot(standInShopRows(20)…))`, and the same seven views as turns
  via `wireTurnAt`. Check:
  - the new `projectWire`'s far, near, solid, outline, fins and finsBehind equal HEAD's character for character at all
    seven views;
  - the new opening viewBox equals HEAD's one-frame string on each board;
  - all seven keys, viewBox included, equal those of `btk-wire-view-01041e70.ts` at all seven views.
- Run it with `/Users/kontoes/Code/shaper/node_modules/.bin/tsx`. Any difference at the opening: stop and report.

**2. Timing (scratch).** Write `/private/tmp/claude-501/s/877293803707/scratchpad/btk-timing.mts` from 3ah's timing
script.
- Use the same three boards: the phase16 Longboard stretched to 12', `wing|longboard|two`, and the stand-in
  `Longboard 12'0"`.
- Time 200 frames of a drag, the turn stepped by `dragWireTurn(turn, 3, 1, 380)`, best and median of 7 rounds. Time
  the new `projectWire`, with its per-frame fit, against HEAD's copy.
- A median over 8 ms on any board is a stop: report it.

**3. Scoped gates**, each exit recorded:
- `npx next typegen` then `npx tsc --noEmit`;
- `npm run lint`;
- `npm test`. A test that only timed out under load gets one rerun of its file alone; any other failure is real.
- `PW_PORT=3137 npx playwright test e2e/shop-preview.spec.ts e2e/shop-home.spec.ts --project=desktop --project=iphone
  --project=android`, in the background, its exit read on its own;
- then, with that dev server gone, `PW_PROD_PORT=3138 npm run test:e2e:prod` (it builds first, from this checkout).

Do not run the whole browser suite: that is the orchestrator's call.

**4. After pictures.** Run the scratch picture spec's after stage: `SHOP_BTK_STAGE=after`, same command as the before
stage, desktop and iPhone.
- It writes, per profile, `after-<p>-opening.png`, `after-<p>-preview.png`, `after-<p>-right-half.png` (the quarter
  turn right), `after-<p>-back.png`, `after-<p>-down-quarter.png` and `after-<p>-up-fifth.png`.
- Quote every logged viewBox and turn in the SUMMARY. Expected, from the plan-time table:
  - opening and back exactly `-892 -327 1760 636`;
  - right-half about `-504 -327 932 636`;
  - down-quarter about `-892 -560 1760 1071`;
  - up-fifth about `-892 -85 1760 277`.

  A real drag lands within a few millimetres of these.

**5. Pixel comparison (scratch).** Write `/private/tmp/claude-501/s/877293803707/scratchpad/btk-compare.mts` after 3ah's.
Use `decodePng` and `countDifferent`, tolerance 0. For each of desktop and iphone, compare:
- `before-<p>-opening.png` with `after-<p>-opening.png`. Sizes equal and 0 pixels: the opening as it shipped.
- `after-<p>-back.png` with `after-<p>-opening.png`. Expect 0. If not, check the logged viewBox and turn readings
  first. Report what differs and how much, as 3ah did for its desktop back. Do not retake until it matches.
- `after-<p>-opening.png` with 3ah's `before-<p>-opening.png` in
  `/Users/kontoes/Code/shaper/.planning/quick/261213-3ah-shop-wire-drag-like-3d/pictures/`: the opening from before
  1bb78f5f, the one 21-01 and w0v shipped.
  - If the sizes match, expect 0.
  - If they differ (the preview's layout may have moved since in 34o or 363), say so. The comparison with this task's
    own before picture is the one that counts.

**6. Look.** Open every picture with the Read tool and say what each shows.
- Opening: the Shortboard turned a little, seen from above.
- Right-half: nearly end-on, and on the computer filling the window's height (about 1.4× the opening's size), not cut.
- Down-quarter: the deck from about straight above. The whole board is inside the window, shrunk to fit (about 0.83×
  on the computer, 0.59× on the iPhone). Nothing runs off an edge.
- Up-fifth: about level, filling the width.
- Back: the opening.
- No specks, holes or stray triangles anywhere.

For contrast, name 3ah's matching one-frame pictures in its pictures folder: the same turns, the board one size and cut
at the edge.

**7. SUMMARY.** Write `261213-btk-SUMMARY.md` beside this plan, in plain English for the founder first.
- What changes: the board fills the window again at every turn. Turned end-on it grows; laid over it shrinks to fit
  rather than being cut off.
- What stays: the drag under the hand, half a turn across the drawing's height (the drag's length is measured in the
  drawing's own dots, not its zoom), the glide, the press that stops it, nothing under reduced motion, and the opening
  exactly.
- What comes back with the zoom: the board swells and shrinks as it turns, and its middle moves a little with the fit.
  That is the founder's own trade.

Then the technical record:
- the source identity: the diff against 01041e70, and the scratch identity results;
- the timing table;
- the gates with their exits;
- the pictures table with each viewBox;
- the pixel comparison;
- the commit;
- deviations.

Leave the pictures and the SUMMARY uncommitted.
  </action>
  <verify>
    <automated>npx tsc --noEmit && npm run lint && npm test && ls /Users/kontoes/Code/shaper/.planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/before-desktop-opening.png /Users/kontoes/Code/shaper/.planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/after-iphone-up-fifth.png /Users/kontoes/Code/shaper/.planning/quick/261213-btk-shop-wire-auto-zoom-back/261213-btk-SUMMARY.md</automated>
  </verify>
  <done>
    - The opening is identical to HEAD's and to 01041e70's on four stand-in boards.
    - Every frame median is at or under 8 ms.
    - Typegen, tsc, lint, the unit suite, the two Shop specs on three profiles and the production suite all exit 0.
    - Before and after openings match pixel for pixel on the computer and the iPhone.
    - Every picture was opened and described, with its viewBox.
    - The SUMMARY is written. Nothing is committed in this task, and nothing is pushed.
  </done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 3: The orchestrator looks at the pictures and pushes; the founder feels the zoom on the live site</name>
  <what-built>
    The Shop preview's 3D fills its window at every turn again, as it did before this morning's one-frame change. Turned
    end-on, the board grows to fill the window. Laid over to show its deck, it shrinks to fit rather than being cut off at
    the edge. The drag stays as the founder now has it: a ball turn under the hand, half a turn across the drawing's
    height, a glide on a flick, a press to stop it. It opens exactly as it always has.
  </what-built>
  <how-to-verify>
    1. The orchestrator opens the pictures in
       /Users/kontoes/Code/shaper/.planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/ and checks them:
       - before and after opening the same, with the SUMMARY's pixel count 0;
       - right-half fills the window's height on the computer;
       - down-quarter shows the whole board, nothing cut;
       - back is the opening.
       It also reads the SUMMARY's identity, timing and gates.
    2. The orchestrator makes the docs commit (pictures, SUMMARY) and pushes. The live site is the only place the founder
       can feel it on his own devices.
    3. The founder, on https://www.shaperassistant.com, on his iPhone and his Mac:
       - opens a Shop card;
       - turns the 3D end-on: the board grows to fill the window;
       - drags down to look at the deck: the whole board shows, smaller, nothing cut off;
       - drags straight back: as it opened;
       - checks the drag still feels like the one he kept: half a turn across the drawing's height, a flick glides and
         stops.
  </how-to-verify>
  <resume-signal>Type "approved", or describe what still feels wrong</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| pointer → drawing | A shaper's finger or mouse on the preview's 3D drawing; nothing crosses to the server |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-btk-01 | Denial of service | lib/geometry/wire-view.ts projectWire, per painted frame | low | mitigate | The fit is one min/max pass over points the frame already projects (about 0.5 ms). It stays one picture per painted frame, with the glide capped and timed as before. A whole frame is measured at or under 8 ms on the three heaviest boards (Task 2 step 2), and a breach is a stop. |
| T-btk-02 | Tampering | lib/geometry/wire-view.ts | low | accept | The drawing reads only the board the preview already holds. No new data path, no server or database change. |
| T-btk-03 | Information disclosure | the svg viewBox and data-shop-wire-view | low | accept | Both carry only the drawing's frame and turn: numbers about a board already shown, nothing about the shaper or the owner. |
</threat_model>

<verification>
- Source coverage:
  - the founder's ask, the zoom back → Task 1 (the reverse apply);
  - his "keep these drag controls" → Task 1 (t1-t5 unchanged, the short side read in CSS dots) and Task 3;
  - the opening unchanged → Task 1 before pictures, Task 2 identity and pixels;
  - the orchestrator's brief items:
    - the one-frame function and `overflow-hidden` both go;
    - t6 becomes its opposite;
    - the 8 ms line;
    - the scoped gates;
    - the pictures with viewBoxes.

  No item is missing and nothing is deferred.
- `lib/geometry` stays pure, and the Shop's source rules pass with the allow-list as it was.
- `components/3d/` and `lib/geometry/view-3d.ts` are untouched (`git diff --stat 3e88041f -- components/3d
  lib/geometry/view-3d.ts` is empty).
</verification>

<success_criteria>
- At every turn the preview's 3D board fills its window: larger end-on, smaller to fit when laid over, never cut at the
  edge.
- The drag and the glide feel exactly as the founder kept them.
- The opening is identical to the one that shipped: source, strings and pixels.
- Every frame at or under 8 ms. The scoped gates and the production suite exit 0. The pictures were looked at.
- The founder approves on the live site.
</success_criteria>

<output>
Create `.planning/quick/261213-btk-shop-wire-auto-zoom-back/261213-btk-SUMMARY.md` when done (left uncommitted for the
orchestrator's docs commit).
</output>
