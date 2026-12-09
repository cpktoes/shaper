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
  - "Every row stands at the full 380-dot height, however many rows there are"
affects:
  - components/setup/setup-screen.tsx
  - components/setup/board-rack.tsx
  - components/setup/hover-rack.tsx
  - lib/geometry/rack-layout.ts
  - lib/geometry/rack-layout.test.ts
  - lib/geometry/rack-room.test.ts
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
    - lib/geometry/rack-room.test.ts
    - e2e/board-rack.spec.ts
decisions:
  - "The page's outer box is capped at 1,600 dots (max-w-[100rem]); the heading, cards and Open a board file keep the 960-dot column in data-setup-column (first build, kept)"
  - "Rows fill one at a time (the founder, 2026-12-08); the Phase 15 balanced-rows rule is retired for the hover rack"
  - "Every row stands at 380, whatever the row count (the founder's fourth ruling); HOVER_MULTI_ROW_HEIGHT (288) is removed, since nothing reads it any more"
  - "The rack block is never narrower than the cards' column and never wider than the room; the swipe rack and the first paint keep the cards' column"
metrics:
  completed: 2026-12-08
actuals:
  tokens: 13600
  tasks: 5
  commits: 9
---

# Quick 261208-ktp Plan 01: The Board Rack on a wide window — Summary

On a computer the Board Rack now stands centred on the screen, only as wide as its boards need. It fills its top row
before any board goes below, and every row stands at the full height. A phone keeps its one long row to swipe through.
The heading, the preset cards, Open a board file and the footer stay in their 960-dot centre column.

## The revision (Tasks 4 and 4b)

### The founder's four rulings, verbatim (2026-12-08)

1. "Can we center the rack on the screen and just grow it until it overflows to the next row"
2. "No, not balanced rows. Fully fill top row before adding a single then second board in second row."
3. "Yes, screen sizes dictate how many fit on a row. Phones may act differently, a single row that scrolls thru the available screen space."
4. "lets not shrink them when there's more than 1 row" (given at the look at Task 5, before approval)

### What changes for the founder

Your Board Rack now stands in the middle of the screen and is only as wide as your boards need. On your 1920 monitor
the practice rack's 19 boards stand in one tall row, centred over the preset cards (picture 1). Your own 19 make a row
about 1,071 dots wide.

Add boards and the row grows outwards until it reaches the edge of the space the screen gives it. Then the next board
starts a second row on its own, and that row fills the same way. The top row is always full before anything goes below
it, and rows are never split evenly any more (picture 2: 30 boards still in one row; picture 3: 31 boards, the 31st
alone on the second row). Every row stands at the same full height, so a board on the second row is drawn exactly as
tall as one on the first; the boards never shrink when the rack wraps.

The screen's width decides how many fit in a row. On a 1,000-dot window the practice rack's 19 now stand 17 on top and
2 underneath (picture 4), where they used to stand 10 and 9. With only a few boards the rack is exactly as wide as the
column of preset cards, lined up with them as it always was (picture 5: 15 boards).

Shape a New Board, the four preset cards, Open a board file and the footer have not moved. Your phone is unchanged: one
long row you swipe through (picture 6).

### What the fourth ruling changed

- Every row stands at 380, the height one row always had. The shorter 288 height is gone from the layout, and its
  constant `HOVER_MULTI_ROW_HEIGHT` is removed because nothing reads it any more.
- With taller boards each needing a little more room to turn, a row holds a board or two fewer on some windows.
  Measured against the practice rack:

  | Window (room) | Before 4b (rows at 288) | Now (rows at 380) |
  |---|---|---|
  | 1000 x 800 (936), 19 boards | 18 + 1 | **17 + 2** (the coordinator asked whether 18 + 1 held: it does not) |
  | 1280 x 800 (1216), 30 boards | 24 + 6 | **23 + 7** |
  | 1440 x 900 (1376), 30 boards | 27 + 3 | 27 + 3 |
  | 1920 x 1080 (1536), 31 boards | 30 + 1 | 30 + 1 |
  | 1920, 1600, 1280, 19 boards | one row | one row |

- The planner's open case (a quiver that misses one row at 380 but fits at 288) no longer exists: there is one height,
  so a row fills to its capacity at 380 and the next board starts the next row. At a 1,216-dot room, 23 practice-quiver
  boards stand in one row and the 24th starts the second row alone.
- A second row now sits 520 dots below the first, so on a 1280 x 800 window the second row of a 30-board rack starts
  below the bottom of the window. A shaper scrolls down to reach it.

### How it works

- **The row rule, in the pure layout** (`lib/geometry/rack-layout.ts`). Each row holds as many boards as fit at the 380
  height (the label gutter, the turn room for the widest board, one 48-dot slot per board), and rows fill in order, the
  last taking what is left. `hoverRowCount` and `hoverRowStart` follow that rule, so the pointer, the drag drop and the
  up and down arrow keys all read the new rows with no change of their own.
- **Two new pure functions** in the same file.
  - `hoverRackUsedWidth` is the top row's width.
  - `hoverRackBlockWidth` clamps that width between the floor (the cards' column) and the room.
- **The measure moved out of the hover rack.**
  - `board-rack.tsx` puts two zero-height sizers at the top of the rack's section: `data-rack-room` spans the whole
    width, and `data-rack-floor` carries the cards' column caps. One ResizeObserver in BoardRack reads both.
  - The hover rack lays out in `roomWidth` and draws at `hoverRackBlockWidth(layout, floorWidth)`. It reports that
    width through `onBlockWidth`, and BoardRack sets it as the centred `data-rack-block`'s width.
  - The hover rack no longer observes its own box, so nothing ever measures the block it sizes.
  - The swipe rack, the server render and the first paint keep the cards' column: the room they had before the page
    widened.
- **No component change for 4b.** `hover-rack.tsx` and `board-rack.tsx` already took the row height and row block
  (380 and 520) from the layout, so every row's drawing, band, drop strip and caption follow with no edit.
- `setup-screen.tsx` and `swipe-rack.tsx` are unchanged since the first build (eb54a0ed).

### Unit tests (`lib/geometry/rack-layout.test.ts`)

- **Task 4.** RED: 11 failed, all changed or new tests. GREEN: 59 of 59.
- **Task 4b.** RED: 11 failed, every one a height assertion. GREEN: 59 of 59; with `rack-room.test.ts` and
  `rack-art.test.ts`, 626 of 626.
- **Changed in 4b.**
  - The 288 assertions became 380.
  - "a quiver that just misses one row at 380 but fits one row at 288" is replaced by "every row stands at the tall
    height, however many rows there are", which quotes ruling 4: 23 boards one row at 1216; 24 → 23 + 1 at 380 with
    the same scale; ten rows of 520.
  - "never gives fewer rows at a narrower width" now checks one height at every width.
- **Kept from Task 4.** The fill-the-top-row checks; `hoverRackUsedWidth`; `hoverRackBlockWidth`'s clamp. The practice
  quiver's splits at 960/756/568 are the same at 380 as they were at 288 (19@960 → 18 + 1, 30@960 → 18 + 12).

### Browser tests (`e2e/board-rack.spec.ts`)

- **w1, w2 (1600, 1920) and w3 (1280):** one row of 19, one row tall. The block and the hover rack are as wide as the
  width worked out in node from the stand-in boards' own art (about 991), centred within 2 dots, with the rack's
  heading on the block's left edge. w1 and w2 also check the room (1,536) and the floor (960) sizers, and keep the
  heading, cards and footer column checks.
- **w4 (1000):** rows `[17, 2]` (was `[18, 1]`), two full-height rows tall, the block and the rack as wide as the
  heading (936).
- **w5 (1200 x 450):** the heading at 992 and the block as wide as it.
- **w6 (1920):** 30 boards in one row; 31 boards `[30, 1]`, now two full-height rows tall.
- **w7 (1920):** 15 boards, the block exactly 960 with its left edge on the heading's.
- **p1:** unchanged.
- **Test 7 (1280, 30 boards):** `[23, 7]`, two full-height rows, resting on board 27 in row 2.
- **Test 12 (1440):** `[27, 3]`, resting on board 29 in row 2.
- **m15:** the carried third board lands at place 25.
- **m18a:** the down arrow from place 2 goes to place 25, and 23 right-arrow presses reach place 23.
- **One row height everywhere.** The spec's two row-height constants are now one, `ROW_BLOCK` (24 + 380 + 116).
- **restOn scrolls first.** The helper that rests the pointer on a board now scrolls that board into view before
  pointing at it. Tests 7 and 12 failed without it: the second row now sits below the window's edge, where a test
  pointer cannot reach. For a board already on screen the scroll does nothing, and every other test that uses the
  helper passes.

### What each browser project saw (Task 4b)

| Run | Project | Result |
|---|---|---|
| Whole `e2e/board-rack.spec.ts`, first run | desktop | 35 passed, 1 skipped, 2 failed (tests 7 and 12: the row-2 board off-screen, see above) |
| Tests 7 and 12 after the scroll step | desktop | 2 passed |
| board-rack, board-rack-turn, test-rack, phone-home, error-pages, board-lock, board-name-band, board-file | desktop | 81 passed, 22 skipped, exit 0 |
| phone-home, board-rack-phone, phone-setup-landscape, board-rack | iphone + android | 62 passed, 108 skipped, exit 0 |
| Pictures (`-g 261208-ktp`, LOOK_SHOTS = revised) | desktop + iphone | 8 passed, 9 skipped, 1 failed. w4 found no boards on the page within 5 s, a load hiccup: it had passed in the eight-spec run. Re-run alone it passed and took its picture. |

No screenshot comparison failed and no baseline was touched.

Task 4's own runs, before the fourth ruling:
- New tests: 8 passed.
- Whole rack spec: 37 passed.
- Eight computer specs: 80 passed. board-name-band e1 timed out on a cold SUMMARY page and passed alone.
- Four phone specs: 62 passed.

### Gate (Task 4b)

- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0. The one warning was already there before this change (`lib/db/import-designs-action.test.ts`
  `_calls`).
- `npm test`: 274 of 274 files, 15,392 passed and 2 skipped, exit 0. No load timeouts this time. Task 4's run had two
  5-second timeouts in `blank-fit.test.ts`, which passed alone, 86 of 86.

### Revised pictures

All nine were opened and checked. 4b re-took them all; only the two the fourth ruling changes came out different, and
the other seven are byte-identical to Task 4's.

| # | Picture | What it shows |
|---|---|---|
| 1 | `revised/home-19-boards-1920x1080.png` | One row of 19 in a centred block of about 991 dots, over the cards; the dashed lines span the block only |
| 2 | `revised/home-30-boards-1920x1080.png` | 30 boards in one row, a centred block of about 1,519 |
| 3 | `revised/home-31-boards-1920x1080.png` | **Re-taken.** A full top row of 30 and the 31st alone below, both rows the full height, a centred block of about 1,519 |
| 4 | `revised/home-19-boards-1000x800.png` | **Re-taken.** 17 + 2, both rows the full height, the block exactly the cards' column |
| 5 | `revised/home-15-boards-1920x1080.png` | 15 boards, the block exactly the cards' column, its heading on the cards' left edge |
| 6 | `revised/home-19-boards-iphone-upright.png` | Byte-identical to `before/` |
| — | `revised/home-19-boards-1600x900.png` | One centred row of 19 |
| — | `revised/home-19-boards-1280x800.png` | One centred row of 19 |
| — | `revised/home-19-boards-1200x450.png` | Byte-identical to `before/`: one row of 19 in the 992 column |

Absolute folder:
`/Users/kontoes/Code/shaper/.claude/worktrees/agent-a546ec674433de04f/.planning/quick/261208-ktp-board-rack-wide-window/pictures/revised/`

## Founder's look: Approved (2026-12-08)

The founder looked at the revised pictures — 19 boards centred in one tall row at 1920, 30 in one row, 31 with the top
row full and one board below at the same height, 19 on a 1000-dot window as 17 + 2, 15 boards sitting on the cards'
column, the iPhone unchanged — and answered **"Approved"**. He was told that a full-height board needs a little more
room to turn, so a 1000-dot window holds 17 + 2 rather than 18 + 1 and a 1280 laptop with 30 boards shows 23 + 7
with the second row below the fold; he approved with that. He did not ask for a push.

His four rulings at this task, in order: "Can we center the rack on the screen and just grow it until it overflows
to the next row"; "No, not balanced rows. Fully fill top row before adding a single then second board in second row";
"Yes, screen sizes dictate how many fit on a row. Phones may act differently, a single row that scrolls thru the
available screen space"; "lets not shrink them when there's more than 1 row". Earlier, asked whether the heading
moves inward with only three boards: no — the block never shrinks below the cards' column, so a small quiver keeps
today's look; he did not ask to change that. The first build's look (Task 3) was not approved, and the rulings
replaced it.

## The first build (Tasks 1-3, the record)

The first build let the rack alone take the screen's width, up to 1,600 dots (`[data-setup-content]` capped at
`max-w-[100rem]`). It added an inner `data-setup-column` capped at 60rem (62rem under the phone and short-screen
gutters) for the heading, the cards and Open a board file. That outer box and inner column stay: the revision measures
the room from them.

- RED on the old code: w1, w2 and w3 failed (rows `[10, 9]`); w4, w5 and p1 passed. GREEN: 6 of 6.
- Whole rack spec on the computer: 34 passed. Five computer specs: 51 passed. Four phone specs: 62 passed.
- The iPhone run of p1 timed out twice at the first page load on a newly started dev server, then passed on a warm
  server (ruling B).
- Pictures: `pictures/before/` (the live look today) and `pictures/after/` (the first build).

## Commits

- `eb54a0ed` feat: on a wide screen the Board Rack uses the screen's width (first build)
- `d2c43ced` docs: before and after pictures (first build)
- `3292a62b` docs: summary of the first build
- `4309aedf` docs: the revised plan (by the orchestrator)
- `29ec0b6e` feat: the rack stands centred, as wide as its boards, and fills its top row first (Task 4)
- `770716d1` docs: pictures of the revised rack (Task 4)
- `8291211a` docs: summary of Task 4
- `e4502315` feat: every row stands at the full height (Task 4b)
- this commit: the two re-taken pictures and this SUMMARY (Task 4b)

## Deviations from Plan

1. **[Rule 3 - Blocking] Own warm dev server.** For every build I started this worktree's own webpack dev server on
   3111 with the config's non-secret test environment and let Playwright reuse it, because a newly started server
   compiled the practice rack too slowly for a 30-second test. I stopped it afterwards, killing only my own process
   ids. No code changed.
2. **[Rule 1 - Bug] One test-case label outside the plan's files.** `lib/geometry/rack-room.test.ts` named a case
   "thirty boards in two rows at 288". With the fourth ruling that label was wrong, so it now reads "at 380". This is a one-word label change; the case's assertions are untouched and pass.
3. **[Rule 3 - Blocking] restOn scrolls into view.** Without it tests 7 and 12 could not point at a row-2 board, which
   now sits below the window. It is a test helper in `e2e/board-rack.spec.ts`, inside the plan's files.
4. **SUMMARY before the founder's answer.** Ruling G asks for it before the checkpoint; it says "Founder's look:
   Pending".
5. **Task 4's base.** The plan names 3292a62b; the orchestrator's plan commit 4309aedf sits on top and touches only
   `.planning`.

Outside `.planning`, the diff since 3292a62b names `components/setup/board-rack.tsx`, `components/setup/hover-rack.tsx`,
`e2e/board-rack.spec.ts`, `lib/geometry/rack-layout.test.ts`, `lib/geometry/rack-layout.ts` and the one-word label in
`lib/geometry/rack-room.test.ts`. `setup-screen.tsx`, the swipe rack, STATE.md, ROADMAP.md, CLAUDE.md, `.claude/skills`
and `marketing/` are untouched by the revision. CLAUDE.md's Board Rack line and the sketch-findings skill still
describe balanced rows and the 288 height; the orchestrator updates them after the merge.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: `hoverRackBlockWidth` and `hoverRackUsedWidth` in lib/geometry/rack-layout.ts, and no `HOVER_MULTI_ROW_HEIGHT`
  anywhere outside `.planning`
- FOUND: `data-rack-room`, `data-rack-floor` and `data-rack-block` in components/setup/board-rack.tsx; `onBlockWidth` in
  components/setup/hover-rack.tsx
- FOUND: w6 and w7 tagged 261208-ktp, and `ROW_BLOCK`, in e2e/board-rack.spec.ts
- FOUND: 9 PNGs in pictures/revised

## Gate on `premium-branding` after the merge (the orchestrator, 2026-12-08)

Merged as 144be816 with the bounded cleanup helper (`worktree.cleanup-wave`), then on the merged checkout:
`npx next typegen`, `npx tsc --noEmit`, `npm run lint`, `npm run build` — all exit 0; `npm test` 274 files, 15,392
passed, 2 skipped; `npm run test:e2e:prod` 30 passed, 3 skipped; the rack, home and phone-home browser specs
(board-rack, board-rack-turn, test-rack, board-rack-phone, phone-home, phone-setup-landscape, brd-home-weight,
home-screen-icon) on the computer and both phones, `--retries=0`: 129 passed, 165 skipped, 0 failed. No desktop
baseline changed. Pushed on the founder's "push it" (2026-12-08): `premium-branding` → `main` 55cc0a97..57060d7a; the live home page carried the new `data-setup-column` hook about 45 seconds later (0 at 18:32:50, 1 at 18:33:37). Live as main 57060d7a.

