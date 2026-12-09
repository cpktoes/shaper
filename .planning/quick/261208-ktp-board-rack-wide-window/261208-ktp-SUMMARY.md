---
phase: quick-261208-ktp
plan: 01
subsystem: home page (Board Rack)
tags: [board-rack, layout, wide-window, rack-layout, e2e]
status: complete
requires: []
provides:
  - "On a computer the Board Rack is one centred block as wide as its top row needs, between the cards' column and the room the page gives it (up to 1,536 dots)"
  - "The hover rack's rows fill one at a time: the top row is full before the next board starts a second row alone"
affects:
  - components/setup/setup-screen.tsx
  - components/setup/board-rack.tsx
  - components/setup/hover-rack.tsx
  - lib/geometry/rack-layout.ts
  - lib/geometry/rack-layout.test.ts
  - e2e/board-rack.spec.ts
tech-stack:
  added: []
  patterns:
    - "Two zero-height sizers in the rack's section (data-rack-room, data-rack-floor) read by one ResizeObserver in BoardRack; the hover rack no longer measures its own box, so the block it sizes can never feed back into its own measure"
    - "The drawn width is worked out in the pure layout (hoverRackBlockWidth) and reported up through onBlockWidth in a layout effect"
key-files:
  created:
    - .planning/quick/261208-ktp-board-rack-wide-window/pictures/before/ (6 PNGs)
    - .planning/quick/261208-ktp-board-rack-wide-window/pictures/after/ (6 PNGs, the first build)
    - .planning/quick/261208-ktp-board-rack-wide-window/pictures/revised/ (9 PNGs, the revision)
  modified:
    - components/setup/setup-screen.tsx
    - components/setup/board-rack.tsx
    - components/setup/hover-rack.tsx
    - lib/geometry/rack-layout.ts
    - lib/geometry/rack-layout.test.ts
    - e2e/board-rack.spec.ts
decisions:
  - "The page's outer box is capped at 1,600 dots (max-w-[100rem]); the heading, cards and Open a board file keep the 960-dot column in data-setup-column (first build, kept)"
  - "Rows fill one at a time (the founder, 2026-12-08); the Phase 15 balanced-rows rule is retired for the hover rack"
  - "A quiver that just misses one row at 380 but fits one row at 288 stands as one row at 288 (the planner's call; the rulings leave it open)"
  - "The rack block is never narrower than the cards' column and never wider than the room; the swipe rack and the first paint keep the cards' column"
metrics:
  completed: 2026-12-08
actuals:
  tokens: 13300
  tasks: 4
  commits: 6
---

# Quick 261208-ktp Plan 01: The Board Rack on a wide window — Summary

On a computer the Board Rack now stands centred on the screen, only as wide as its boards need. It fills its top row
before any board goes below. A phone keeps its one long row to swipe through. The heading, the preset cards, Open a
board file and the footer stay in their 960-dot centre column.

## The revision (Tasks 4 and 5)

### The founder's three rulings, verbatim (2026-12-08)

1. "Can we center the rack on the screen and just grow it until it overflows to the next row"
2. "No, not balanced rows. Fully fill top row before adding a single then second board in second row."
3. "Yes, screen sizes dictate how many fit on a row. Phones may act differently, a single row that scrolls thru the available screen space."

### What changes for the founder

Your Board Rack now stands in the middle of the screen and is only as wide as your boards need. On your 1920 monitor
the practice rack's 19 boards stand in one tall row, centred over the preset cards (picture 1). Your own 19 make a row
about 1,071 dots wide.

Add boards and the row grows outwards until it reaches the edge of the space the screen gives it. Then the next board
starts a second row on its own, and that row fills the same way. The top row is always full before anything goes below
it; rows are never split evenly any more (picture 2: 30 boards still in one row; picture 3: 31 boards, the 31st alone on
the second row). Once there is a second row, every row stands a little shorter, as before.

The screen's width decides how many fit in a row. On a 1,000-dot window your 19 now stand 18 on top and 1 underneath
(picture 4), where they used to stand 10 and 9. With only a few boards the rack is exactly as wide as the column of
preset cards, lined up with them as it always was (picture 5: 15 boards).

Shape a New Board, the four preset cards, Open a board file and the footer have not moved. Your phone is unchanged: one
long row you swipe through (picture 6).

One small case: when your boards only just miss fitting one tall row, they first stand in one slightly shorter row, and
only the next board starts the second row.

### The planner's call on the case the rulings leave open

If a quiver just misses one row at the tall 380 height but fits one row at the shorter 288 height, it stands as one row
at 288. Sending its last board down alone would leave a top row that is not full, which ruling 2 rules out. Measured:
24 practice boards at a 1,280 window. That band is one board wide, or empty, at every width measured. The unit test
"a quiver that just misses one row at 380 but fits one row at 288 stands as one row at 288" pins it: 23 boards are one
row at 380, 24 are one row at 288, and 25 are 24 + 1.

### How it works

- **The row rule, in the pure layout** (`lib/geometry/rack-layout.ts`). If every board fits one row at 380, the rack
  is one row at 380. Otherwise every row stands at 288, each row holds as many boards as fit at 288, and rows fill in
  order, the last taking what is left. `hoverRowCount` and `hoverRowStart` follow that rule, so the pointer, the drag
  drop and the up and down arrow keys all read the new rows with no change of their own.
- **Two new pure functions** in the same file.
  - `hoverRackUsedWidth` is the top row's width: the label gutter, the turn room, and one slot per board.
  - `hoverRackBlockWidth` clamps that width between the floor (the cards' column) and the room.
- **The measure moved out of the hover rack.**
  - `board-rack.tsx` puts two zero-height sizers at the top of the rack's section: `data-rack-room` spans the whole
    width, and `data-rack-floor` carries the cards' column caps. One ResizeObserver in BoardRack reads both.
  - The hover rack lays out in `roomWidth` and draws at `hoverRackBlockWidth(layout, floorWidth)`. It reports that
    width through `onBlockWidth`, and BoardRack sets it as the centred `data-rack-block`'s width.
  - The hover rack no longer observes its own box, so nothing ever measures the block it sizes.
  - The swipe rack, the server render and the first paint keep the cards' column: the room they had before the page
    widened.
- `setup-screen.tsx` and `swipe-rack.tsx` are unchanged since the first build (eb54a0ed).

### Unit tests (`lib/geometry/rack-layout.test.ts`)

- RED, before the layout change: 11 failed, 48 passed. Every failure was a changed or new test: the fifteen-board
  split, the thirty-board split, five cases of the row-by-row `it.each`, and the four new tests.
- GREEN: 59 of 59. `rack-room.test.ts` and `rack-art.test.ts` (567 tests) also pass with the new rule.
- Changed: "fifteen boards … 14 + 1 at 756, 10 + 5 at 568"; "thirty boards at 960 fill a top row of 18"; the it.each
  "fills $count boards at $width row by row"; and the height check in "never gives fewer rows at a narrower width".
- Added: "the first board that does not fit starts the second row alone"; the 288 one-row case;
  `hoverRackUsedWidth`; `hoverRackBlockWidth`'s clamp.

### Browser tests changed and added (`e2e/board-rack.spec.ts`)

- **w1, w2 (1600, 1920) and w3 (1280):** one row of 19 at the one-row height. The block and the hover rack are as wide
  as the width worked out in node from the stand-in boards' own art (about 991), centred within 2 dots, with the rack's
  heading on the block's left edge. w1 and w2 also check the room (1,536) and the floor (960) sizers, and keep the
  heading, cards and footer column checks.
- **w4 (1000):** rows `[18, 1]`, two 288 rows tall, the block and the rack as wide as the heading (936).
- **w5 (1200 x 450):** the heading at 992 and the block as wide as it.
- **w6 (new, 1920):** 30 boards in one row; 31 boards as `[30, 1]`; both centred and as wide as worked out.
- **w7 (new, 1920):** 15 boards, the block exactly 960 with its left edge on the heading's.
- **p1:** unchanged.
- **Test 7 (1280, 30 boards):** `[24, 6]`, resting on board 27 in row 2.
- **Test 12 (1440, 30 boards):** `[27, 3]`, resting on board 29 in row 2.
- **m15:** the carried third board lands at place 26.
- **m18a:** the down arrow from place 2 goes to place 26, and 24 right-arrow presses reach place 24.

### What each browser project saw (revision)

| Run | Project | Result |
|---|---|---|
| `-g 261208-ktp` (first run of the new tests) | desktop | 8 passed, 1 skipped |
| Whole `e2e/board-rack.spec.ts` | desktop | 37 passed, 1 skipped, exit 0 |
| p1 (`-g 261208-ktp`) | iphone + android | 2 passed, 16 skipped |
| board-rack, board-rack-turn, test-rack, phone-home, error-pages, board-lock, board-name-band, board-file | desktop | 80 passed, 22 skipped, 1 failed: `board-name-band.spec.ts` e1 timed out at `waitForURL("**/design/summary")`, the first visit to SUMMARY on a freshly started dev server. Re-run alone: 1 passed (19.6 s). This change does not touch that page. |
| phone-home, board-rack-phone, phone-setup-landscape, board-rack | iphone + android | 62 passed, 108 skipped, exit 0 |
| Revised pictures (`-g 261208-ktp`, LOOK_SHOTS = revised) | desktop + iphone | 9 passed, 9 skipped |

No screenshot comparison failed and no baseline was touched.

### Gate (revision)

- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0. The one warning was already there before this change (`lib/db/import-designs-action.test.ts`
  `_calls`).
- `npm test`: 273 of 274 files and 15,390 tests passed. The 2 failures were 5-second timeouts in
  `lib/geometry/blank-fit.test.ts` under load. Re-run alone with `--testTimeout=120000`: 86 of 86 passed.

### Revised pictures

All nine were opened and checked:

| # | Picture | What it shows |
|---|---|---|
| 1 | `revised/home-19-boards-1920x1080.png` | One row of 19 in a centred block of about 991 dots, over the cards; the dashed lines span the block only |
| 2 | `revised/home-30-boards-1920x1080.png` | 30 boards in one row, a centred block of about 1,519 |
| 3 | `revised/home-31-boards-1920x1080.png` | A full top row of 30 and the 31st alone below at 288, a centred block of about 1,500 |
| 4 | `revised/home-19-boards-1000x800.png` | 18 + 1, the block exactly the cards' column |
| 5 | `revised/home-15-boards-1920x1080.png` | 15 boards, the block exactly the cards' column, its heading on the cards' left edge |
| 6 | `revised/home-19-boards-iphone-upright.png` | Byte-identical to `before/` |
| — | `revised/home-19-boards-1600x900.png` | One centred row of 19 |
| — | `revised/home-19-boards-1280x800.png` | One centred row of 19 |
| — | `revised/home-19-boards-1200x450.png` | Byte-identical to `before/`: one row of 19 in the 992 column |

Absolute folder:
`/Users/kontoes/Code/shaper/.claude/worktrees/agent-a546ec674433de04f/.planning/quick/261208-ktp-board-rack-wide-window/pictures/revised/`

## Founder's look: Pending

The checkpoint for Task 5 is open: he looks at the revised pictures and says "approved" or describes a change. The
look at Task 3 (the first build) was not approved, and the three rulings above replaced it.

## The first build (Tasks 1-3, the record)

The first build let the rack alone take the screen's width, up to 1,600 dots (`[data-setup-content]` capped at
`max-w-[100rem]`). It added an inner `data-setup-column` capped at 60rem (62rem under the phone and short-screen
gutters) for the heading, the cards and Open a board file. That outer box and inner column stay: the revision measures
the room from them.

- RED on the old code: w1, w2 and w3 failed (rows `[10, 9]`); w4, w5 and p1 passed. GREEN: 6 of 6.
- Whole rack spec on the computer: 34 passed. Five computer specs: 51 passed. Four phone specs: 62 passed.
- The iPhone run of p1 timed out twice at the first page load: Playwright's newly started dev server took 22 s to
  compile the practice rack. It passed on a warm server I started myself (ruling B).
- `npm test` in the first build: 8 load failures in 5 heavy files. All 1,691 tests in those files passed when re-run
  alone.
- Pictures: `pictures/before/` (the live look today) and `pictures/after/` (the first build).
- The founder did not approve the full-width rack and gave the three rulings above.

## Commits

- `eb54a0ed` feat: on a wide screen the Board Rack uses the screen's width (first build)
- `d2c43ced` docs: before and after pictures (first build)
- `3292a62b` docs: summary of the first build
- `4309aedf` docs: the revised plan (by the orchestrator)
- `29ec0b6e` feat: the Board Rack stands in the middle of the screen, as wide as its boards, and fills its top row
  before starting the next
- `770716d1` docs: pictures of the revised rack
- this SUMMARY's commit

## Deviations from Plan

1. **[Rule 3 - Blocking] Own warm dev server.** For both builds I started this worktree's own webpack dev server on
   3111 with the config's non-secret test environment and let Playwright reuse it, because a newly started server
   compiled the practice rack too slowly for a 30-second test. I stopped it afterwards, killing only my own process
   ids. No code changed.
2. **SUMMARY before the founder's answer.** The plan's output section says to write the SUMMARY after he answers;
   the orchestrator's ruling G asks for it before the checkpoint. It is committed with "Founder's look: Pending".
3. **Task 4's base.** The plan names base 3292a62b. The orchestrator's plan commit 4309aedf sits on top of it and
   touches only `.planning`, so the check "outside `.planning`, the diff since 3292a62b names exactly the five files"
   holds as written.

Outside `.planning`, the diff since 3292a62b names exactly `components/setup/board-rack.tsx`,
`components/setup/hover-rack.tsx`, `e2e/board-rack.spec.ts`, `lib/geometry/rack-layout.test.ts` and
`lib/geometry/rack-layout.ts`. `setup-screen.tsx`, the swipe rack, STATE.md, ROADMAP.md, CLAUDE.md, `.claude/skills`
and `marketing/` are untouched by the revision.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: `hoverRackBlockWidth` and `hoverRackUsedWidth` in lib/geometry/rack-layout.ts, with unit tests
- FOUND: `data-rack-room`, `data-rack-floor` and `data-rack-block` in components/setup/board-rack.tsx; `onBlockWidth` in
  components/setup/hover-rack.tsx
- FOUND: w6 and w7 tagged 261208-ktp in e2e/board-rack.spec.ts
- FOUND: 9 PNGs in pictures/revised
- FOUND: commits 29ec0b6e and 770716d1
