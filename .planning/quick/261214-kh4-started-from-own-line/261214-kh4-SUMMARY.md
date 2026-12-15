---
phase: quick-261214-kh4
plan: 01
subsystem: rack
tags: [rack, caption, shop, started-from, swipe-rack, hover-rack, practice-rack]
status: complete
requires:
  - phase: 21-community-board-shop
    provides: a copy's startedFromName on the saved board, SHOP_COPY.preview.startedFrom, D-24's one-line rule (now reversed)
  - phase: quick-261213-fah
    provides: the Shop's mark after the name, which took the Shop words off the Last touched line
provides:
  - a copy's own Started from line under Last touched on both racks (data-rack-started-from, its own title)
  - rackCaptionLines and rackShowsStartedFrom, pure and unit-tested, in components/setup/rack-config.ts
  - SWIPE_STARTED_FROM_LINE (21) and swipeCaptionHeight, with the CSS twin --rack-swipe-h-started-from pinned by a test
  - the computer's rack holding still while the pointer is on the turned board's caption
  - the practice rack's ?startedFrom= (test-only), standInRowsWithStartedFrom
affects: [rack-caption, board-rack, swipe-rack, hover-rack, test-rack]
actuals:
  tokens: 11100   # chars/4 over the realized diff (44,268 changed characters in 20 files)
  tasks: 3        # Task 4 is the orchestrator's look and the push
  commits: 3
tech-stack:
  added: []
  patterns:
    - "room for a line is decided once for the whole rack (rackShowsStartedFrom), never per turned board, so swiping never moves the page"
    - "a figure lives in lib/geometry/rack-layout.ts and its CSS twin in app/globals.css, a source test pins the two together"
key-files:
  created: []
  modified:
    - lib/shop/shop-copy.ts
    - lib/shop/shop-source.test.ts
    - components/setup/rack-config.ts
    - components/setup/rack-config.test.ts
    - components/setup/rack-caption.tsx
    - components/setup/rack-source.test.ts
    - components/noted-mark.test.ts
    - components/setup/hover-rack.tsx
    - components/setup/swipe-rack.tsx
    - components/setup/board-rack.tsx
    - lib/geometry/rack-layout.ts
    - lib/geometry/rack-layout.test.ts
    - app/globals.css
    - lib/models/rack-stand-in.ts
    - lib/models/rack-stand-in.test.ts
    - app/test-rack/page.tsx
    - e2e/board-rack.spec.ts
    - e2e/board-rack-phone.spec.ts
    - e2e/shop-make-public.spec.ts
    - e2e/shop-mark-on-pages.spec.ts
key-decisions:
  - "Started from is its own line under Last touched, in the date line's own regular-weight small muted type (C1), words `Started from {name}` (C2)"
  - "A computer's rack does not change size; the copy's line hangs into free room and the rack holds still over the card (C4)"
  - "A phone's rack holding a copy keeps 21 dots more under the boards for the whole rack, from the first paint (C5)"
requirements-completed: [kh4-R1, kh4-R2, kh4-R3, kh4-R4, kh4-R5]
duration: about 1 h 40 min
completed: 2026-12-14
---

# Quick 261214-kh4: a copy's "Started from" on its own line — Summary

**A board copied from the Community Board Shop now says `Started from {name}` on its own line under `Last touched` on both
Board Racks, so the original's name is no longer cut off after a few letters. A computer's rack doesn't move at all, and a
phone's rack that holds a copy keeps 21 dots for the line.**

## What the card reads now

A copied board's card on the Board Rack, under its size line:

    Last touched Oct 3, 2026
    Started from Pacific Swallow Twin

- The second line uses the date line's small grey type. A name of about 30 letters shows whole on a computer, and about
  45 on an iPhone.
- A longer name is cut with "…" and the whole name shows when you rest the pointer on the line. The 60-letter test name
  reads `Started from Overhead Point Break Rhino Cha…` on a computer and `…Rhino Chaser Step-Up fo…` on an iPhone.
- Every other board's card is exactly as it was: the same four lines and the same height.

**On a computer** nothing on the rack moves: every row is as tall as before, and every board and Shape a New Board stand
where they stood. The copy's card is one line taller and uses the room that was already free under the rack. When the rack
has a second row, the card reaches a little way into the space above that row. So the rack now holds still while the
pointer is anywhere on a card, and reaching for Open This Board never turns a board in the row below.

**On a phone or an iPad** the boards draw at exactly the same size and in the same place. A rack holding a copy keeps 21
dots under the card for the extra line. That room is kept for the whole rack from the moment the page draws, so swiping
onto or off the copy never makes the page jump. Shape a New Board sits 21 dots lower on such a rack. On an iPhone that is
just below the bottom of the first screen. A rack with no copy is unchanged to the dot.

## The planner's choices, as built (C1–C7)

- **C1, type.** The Started from line has the date line's exact class string (`mt-1 block truncate text-xs leading-[1.4]
  text-surf-ink-muted`): 12 px, regular weight, muted. The brief said semibold, but that would read as a second dims line.
  A source test and the browser's mp6 check that its size, weight and colour match the date line. **Flagged for the founder.**
- **C2, words.** `SHOP_COPY.rack.captionStartedFrom(name)` is now `Started from {name}` with no leading ` · `. That is the
  preview's own `SHOP_COPY.preview.startedFrom`, and a test holds the two equal.
- **C3, markup.** A plain board's date line is today's markup byte for byte: `data-rack-caption-line`, its title and its
  words. The copy's line is a separate `<span data-rack-started-from title={startedFrom}>`. The words come from the pure
  `rackCaptionLines(updatedAt, startedFromName)` in `components/setup/rack-config.ts`. An empty name is not a copy, and a
  long or emoji name comes back whole, because only the CSS cuts it.
- **C4, computer.** `HOVER_ROW_BAND` (116), the 380 drawing and the 24 top room are untouched.
  - `HoverRack.handlePointerMove` now holds the rack still when the pointer's target sits inside `[data-rack-caption]`,
    the same as it already did in the band.
  - The stale "92-dot caption" note on `HOVER_ROW_BAND` is corrected to the measured 103.6 / 124.4.
- **C5, phone and iPad.** `SWIPE_STARTED_FROM_LINE = 21` and `swipeCaptionHeight(hasStartedFrom)` (118 or 139) are in
  `lib/geometry/rack-layout.ts`.
  - The CSS twin is `--rack-swipe-h-started-from: calc(var(--rack-swipe-h) + 21px)`. A source test reads both numbers out
    of `globals.css` and holds them to the constants.
  - `rackShowsStartedFrom(boards)` is the one rule that both `swipe-rack.tsx` (the caption block) and `board-rack.tsx`
    (the first-paint box, two whole class strings picked by a ternary) read.
  - `--rack-swipe-r`, `--rack-swipe-h` and every `--rack-swipe-chrome-*` are untouched.
- **C6, practice rack.** `/test-rack?boards=16&startedFrom=…` renames the copy fixture's original through
  `standInRowsWithStartedFrom`. It takes the first value of a repeated parameter, trims it and ignores a blank one. It is
  clamped to 200 code points and touches only `stand-in-16`. The route is already a not-found page in a production build.
- **C7, test names.** `Pacific Swallow Twin` (20 characters) and `Overhead Point Break Rhino Chaser Step-Up for Big Winter
  Day` (60). Both lengths are checked with `.length` in each spec.

## Measured

Plan-time figures (scratch dev server, 2026-12-14), confirmed by the executor's tests:

| | Plan time | Executor's tests |
|---|---|---|
| Computer, plain caption | 103.6 | 103.6 (sf1) |
| Computer, copy caption | 124.4 | 124.4, bottom at 737.4 (sf1, 1600×900) |
| Computer, rack top / Shape a New Board top, one row | 193 / 761 | 193.0 / 761.0, the same before and after the copy turns |
| Computer, copy caption to Shape a New Board | 23.6 clear | 23.6 clear |
| Computer, 30 boards at 1280: Open This Board below row 2's start (520 under the rack's top) | 720.6–735.6 page, 7.6 past | 527.6–544.4 under the rack's top (Open's 16.8-dot box), 7.6 past |
| iPhone 14, drawn height | 358 | 358, with and without a copy |
| iPhone 14, the rack's box | — | 516.0 → 537.0 with a copy (+21) |
| iPhone 14, Shape a New Board top | 639.4 → 660.4 | 639.5 → 660.5 |
| iPhone 14, captions plain / copy | 152.8 / 173.6 | 152.8 / 173.6 |
| iPhone 14, copy's Open words bottom vs heading words top | 648.3 vs 660.4 (12.1 clear) | 648.3 vs 660.4 (12.1 clear) |
| Pixel 7, drawn height / rack's box | — | 420 / 578.0 → 599.0 |
| Pixel 7, Shape a New Board top | — | 701.8 → 722.8 |
| Pixel 7, copy's Open words bottom vs heading words top | — | 710.0 vs 722.8 (12.8 clear) |

The first-paint probes (`var(--rack-swipe-h)` and `var(--rack-swipe-h-started-from)`) measure the same height as the drawn
rack without a copy and with one, within 0.5 on both phones.

## Gate

Each command ran in its own call, and its exit line was read before the next one started.

| Command | Result |
|---|---|
| `npx tsc --noEmit` | EXIT=0 |
| `npm run lint` | EXIT=0: 0 errors, 1 warning that was already there (`lib/db/import-designs-action.test.ts` `_calls`) |
| `npm test` | EXIT=1: 316 files, 16,471 passed, 2 skipped, **1 failed** — `lib/geometry/board-surface.test.ts` "tucked\|shortboard\|tail-sbt: a blending ring…", `Test timed out in 5000ms` under load (the run took 668 s) |
| `npx vitest run lib/geometry/board-surface.test.ts` (alone) | EXIT=0: 1,258 passed. This task never touched it, so it was a load timeout |
| `PW_PORT=3137 npx playwright test` over board-rack, board-rack-phone, board-rack-turn, test-rack, shop-make-public, shop-mark-on-pages, shop-unhide, board-lock and desktop-baseline, on desktop, iPhone and Android | EXIT=0: **197 passed**, 193 skipped, 0 failed, 0 flaky (10.1 min). No desktop baseline moved |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | EXIT=0: **54 passed**, 3 skipped (2.0 min), with `/test-rack` still a not-found page in the production build on all three profiles |

Scoped runs during the work:

- Task 1's four unit files: 164 passed.
- mp6 on desktop.
- Task 2's four unit files: 231 passed.
- sf1 and sf2 on desktop.
- sf3 on iPhone and Android, and mp7 on iPhone.
- board-rack and board-rack-phone in full: 74 passed, 127 skipped. This includes test 7's 30-board rack, still 2 × ROW_BLOCK.

**RED first:**

- The Task 1 unit tests failed 7 of 164 before the code.
- The Task 2 unit tests failed 11 of 231.
- With the hold-over-the-card line taken back out, sf2 failed twice: the copy turned back to 0 while the pointer sat on its
  Open This Board.

## Pictures (`pictures/`, uncommitted)

Every picture below was opened and looked at.

- `rack-1600-plain-light-desktop.png` and `rack-1600-plain-dark-desktop.png`: 16 boards in one row with the Shortboard
  turned. Its card is today's four lines: name, dims, Last touched, Open This Board.
- `rack-1600-copy-light-desktop.png` and `rack-1600-copy-dark-desktop.png`: the Cruiser 8'4" copy turned.
  - The card reads Last touched Oct 3, 2026, then Started from Pacific Swallow Twin on its own line in the same small grey
    type, then Open This Board.
  - Shape a New Board is in the same place, well clear of the card.
  - Dark mode is easy to read.
- `rack-caption-closeup-desktop.png`: the copy's card at three times the dots. The two lines have the same size and colour,
  and the Started from line is not bold.
- `rack-1600-copy-long-light-desktop.png`: the 60-letter name reads `Started from Overhead Point Break Rhino Cha…`, one
  line, with the card no taller.
- `rack-1280-two-rows-copy-desktop.png`: 30 boards with the Fish copy turned on row 1. Its Started from Fish and Open This
  Board sit just above row 2's 9′ line and clear of row 2's boards. The pointer was resting on Open This Board when the
  picture was taken, and nothing in row 2 turned.
- `rack-phone-15-no-copy-{iphone,android}.png`: a rack without a copy, exactly today's. On the iPhone, Shape a New Board
  is at the bottom of the first screen.
- `rack-phone-copy-rack-plain-turned-{iphone,android}.png`: the rack holding a copy with the Shortboard turned. The
  boards are the same size and in the same place, with 21 more dots of empty room under the card. On the iPhone, Shape a
  New Board has moved just below the first screen.
- `rack-phone-copy-light-{iphone,android}.png` and `rack-phone-copy-dark-{iphone,android}.png`: the copy turned, reading
  Last touched and then Started from Pacific Swallow Twin, whole.
  - On the Pixel, Open This Board stands clear above Shape a New Board.
  - On the iPhone the heading is below the first screen.
- `rack-phone-copy-scrolled-{iphone,android}.png`: the same, scrolled 80 dots, so the iPhone shows Open This Board
  standing clear above Shape a New Board, with nothing overlapping.
- `rack-phone-copy-long-{iphone,android}.png`: the 60-letter name cut with "…" on one line. The iPhone shows about 45
  letters and the Pixel about 50.

## Deviations from Plan

1. **[Rule 1 - Bug, test path] sf2's pointer goes down, then along.** The plan moved the mouse in one slant from the
   board to Open This Board. That slant crosses row 1's drawing, so the rack (correctly) rests on a neighbour along the
   way, and the test failed with the fix in place too. The pointer now goes straight down off the turned board onto its
   card, then along the card to the button, the way test 8 goes straight down. A check confirms the board's centre is
   over the card. With the fix removed, sf2 still fails, so it proves the fix.
2. **[Test-only addition] `rack-phone-copy-scrolled-{iphone,android}.png`.** On an iPhone, a rack with a copy puts Shape
   a New Board below the first screen, so none of the plan's phone pictures showed Open This Board and the heading
   together. sf3 takes one more picture scrolled 80 dots, only when `LOOK_SHOTS` is set. Committed as `test(...)`
   c7fee8b4.
3. **mp7's one line in Task 1.** mp7 read the copy's words from the date line, which no longer holds them after Task 1.
   That one locator moved to `[data-rack-started-from]` in the Task 1 commit so every commit stays green. mp7 was then
   rewritten in Task 2 as planned.
4. **The tracer gate ran autonomously.** As the orchestrator directed, there was no stop after Task 1. mp6 passed on the
   computer, so the work went on.

## For the founder at the look

1. **Phone, a rack holding a copy:** Shape a New Board sits 21 dots lower, and on an iPhone that is just below the first
   screen. The alternative is to draw the boards 21 dots shorter on such a rack, which keeps Shape a New Board on the
   first screen.
2. **The Started from line is regular weight,** like the Last touched line above it, not semibold. Semibold would make it
   read like a second dims line.

## Still open

- On a computer, a copy's card on an upper row reaches 24.4 dots past its row's band, into the next row's top room. It
  stays clear of the next row's boards (see `rack-1280-two-rows-copy-desktop.png`), and the rack holds still while the
  pointer is on it.
- `lib/geometry/board-surface.test.ts` timed out once under the full suite's load and passed alone. It was not touched
  here.

## Commits

- `332ad7e7` feat(quick-261214-kh4): a copied board's card says "Started from …" on a line of its own, so the original's name is no longer cut off
- `74dc9696` feat(quick-261214-kh4): the rack makes room for the Started from line — a phone keeps 21 dots for it under a rack with a copy, and a computer's rack holds still while the pointer is on the card
- `c7fee8b4` test(quick-261214-kh4): the phone pictures add one scrolled a little, so the founder can see Open This Board standing clear of Shape a New Board

## Self-Check: PASSED

- The SUMMARY and the 19 pictures are in `.planning/quick/261214-kh4-started-from-own-line/`.
- Commits 332ad7e7, 74dc9696 and c7fee8b4 are on premium-branding.
- None of the three commits deletes a file.
