---
phase: quick-261208-ktp
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - components/setup/setup-screen.tsx
  - e2e/board-rack.spec.ts
  - lib/geometry/rack-layout.ts
  - lib/geometry/rack-layout.test.ts
  - components/setup/board-rack.tsx
  - components/setup/hover-rack.tsx
  - .planning/quick/261208-ktp-board-rack-wide-window/pictures/before/
  - .planning/quick/261208-ktp-board-rack-wide-window/pictures/after/
  - .planning/quick/261208-ktp-board-rack-wide-window/pictures/revised/
  - .planning/quick/261208-ktp-board-rack-wide-window/261208-ktp-SUMMARY.md
autonomous: false
requirements: [todo-2026-12-08-board-rack-wide-window]

estimate:
  tokens: 230000
  raw_tokens: 230000
  tasks: 5
  confidence: low
  # estimate-calibration: factor 1, 0 samples. Tasks 1-3 (built, about 80k): one class change and one wrapper, six
  # browser tests, the gate and pictures. Task 4 (about 150k): the fill-the-top-row rule and two width functions in the
  # pure layout with their unit tests, the measure moved out of the hover rack into two sizers in the rack's section,
  # the centred block, eleven browser tests amended or added, the gate and nine pictures.

must_haves:
  truths:
    - "On a computer the Board Rack — its heading row and count line, the dashed height lines, the boards and the caption under the turned board — is ONE centred block as wide as its top row needs (the 28-dot label gutter, one 48-dot slot per board in the top row and the turn room for the widest board), never narrower than the cards' column beneath it and never wider than the room the page gives the rack (up to 1,536 dots)"
    - "Rows fill one at a time (the founder, 2026-12-08): the top row takes as many boards as the room holds, the first board that does not fit starts the second row alone, every row is full except the last; one row stands at 380 dots while every board fits it at 380, otherwise every row stands at 288 and a row's capacity is worked out at 288 — so a quiver that just misses one row at 380 but fits one row at 288 stands as one row at 288"
    - "The practice rack's 19 boards stand in one row at 380 in a centred block of about 991 dots at 1920, 1600 and 1280; at 1000 x 800 they stand 18 in the top row and the 19th alone beneath it at 288, the block exactly the cards' column (936)"
    - "30 practice boards at 1920 stand in one row at 380 in a block of about 1,519 dots; 31 fill a top row of 30 and the 31st stands alone in the second row at 288, the block about 1,500 dots, centred"
    - "With only a few boards (15 at 1920) the block is exactly the cards' column, 960 dots, its left edge on the heading's; on a short wide window (1200 x 450) the block is at least the short screen's 992-dot column"
    - "Shape a New Board, the four preset cards, Open a board file and the footer keep their 960-dot centre column at every width, exactly as built in eb54a0ed (setup-screen.tsx is not touched again)"
    - "On a phone nothing changes — the founder: 'Phones may act differently, a single row that scrolls thru the available screen space': the swipe rack, its gutters, the page never scrolling sideways, and every phone rack and phone home test passing untouched"
    - "The rack never measures the block it sizes: the room and the floor are read by one ResizeObserver in BoardRack from two zero-height sizers that span the rack's section, and the hover rack no longer observes its own box"
    - "The fill-the-top-row split and the block's width are pure functions in lib/geometry/rack-layout.ts with unit tests (Rule 1); outside the task folder Task 4 changes exactly lib/geometry/rack-layout.ts, lib/geometry/rack-layout.test.ts, components/setup/board-rack.tsx, components/setup/hover-rack.tsx and e2e/board-rack.spec.ts"
  artifacts:
    - path: "lib/geometry/rack-layout.ts"
      provides: "hoverRackLayout filling rows one at a time; hoverRackUsedWidth (the top row's width with its gutter and turn room); hoverRackBlockWidth (that width clamped between the floor and the room)"
      contains: "hoverRackBlockWidth"
    - path: "lib/geometry/rack-layout.test.ts"
      provides: "Unit tests for the fill-the-top-row split, the 288 one-row case, the used width and the block's clamp"
      contains: "hoverRackUsedWidth"
    - path: "components/setup/board-rack.tsx"
      provides: "The room and floor sizers, the one ResizeObserver that reads them, and the centred data-rack-block around the heading row and the rack"
      contains: "data-rack-block"
    - path: "components/setup/hover-rack.tsx"
      provides: "The hover rack laid out at the room it is given, drawn at the block's width, reporting that width through onBlockWidth"
      contains: "onBlockWidth"
    - path: "components/setup/setup-screen.tsx"
      provides: "The outer content box capped at 100rem and the inner data-setup-column, as built in eb54a0ed"
      contains: "data-setup-column"
    - path: "e2e/board-rack.spec.ts"
      provides: "Wide-window tests w1-w7 and p1 (tag 261208-ktp) and tests 7, 12, m15 and m18a moved to the fill-the-top-row split"
      contains: "261208-ktp"
    - path: ".planning/quick/261208-ktp-board-rack-wide-window/pictures/revised/"
      provides: "The revised home page: 19 boards at 1920, 1600, 1280, 1000, 1200 x 450 and an upright iPhone; 15, 30 and 31 boards at 1920"
  key_links:
    - from: "components/setup/board-rack.tsx [data-rack-room] and [data-rack-floor]"
      to: "components/setup/hover-rack.tsx props roomWidth and floorWidth"
      via: "one ResizeObserver in BoardRack reads both zero-height sizers, which span the section and never depend on the block"
      pattern: "data-rack-room"
    - from: "components/setup/hover-rack.tsx hoverRackBlockWidth(layout, floorWidth)"
      to: "the SVG's width, both height lines' x2, the caption's clamp, and BoardRack's data-rack-block width"
      via: "the component's `width` is now the drawn block width (no longer a measurement), reported up through onBlockWidth in a layout effect"
      pattern: "onBlockWidth"
    - from: "lib/geometry/rack-layout.ts hoverRowStart / hoverRowCount"
      to: "hoverSlotPosition, hoverSlotAt (pointer, drag drop, the ↑ / ↓ keys)"
      via: "row r starts at r x perRow and holds min(perRow, what is left): every row full but the last"
      pattern: "hoverRowStart"
    - from: "e2e/phone-home.spec.ts, e2e/board-rack-phone.spec.ts, e2e/phone-setup-landscape.spec.ts"
      to: "[data-setup-content] paddings and its parentElement (the page's scroller)"
      via: "unchanged since eb54a0ed, so these specs pass without edits"
      pattern: "data-setup-content"
---

<objective>
REVISION, 2026-12-08 — READ THIS FIRST; Tasks 4 and 5 are the work now. Tasks 1-3 were executed in the worktree
(eb54a0ed the change, d2c43ced the pictures, 3292a62b the SUMMARY) and stay below as the record; do not re-run
them, and do not revert eb54a0ed — its outer box and inner column are what Task 4 builds on. At Task 3 the
founder looked at the pictures and did not approve the full-width rack. His three rulings, verbatim:

1. "Can we center the rack on the screen and just grow it until it overflows to the next row"
2. "No, not balanced rows. Fully fill top row before adding a single then second board in second row."
3. "Yes, screen sizes dictate how many fit on a row. Phones may act differently, a single row that scrolls thru the available screen space."

What Task 4 builds from them (the orchestrator's design decisions, taken as given, with the planner's measurements):

- ONE CENTRED BLOCK, AS WIDE AS ITS BOARDS NEED. On a computer the Board Rack section — the BOARD RACK heading row
  with its count line, the dashed height lines, the boards and the caption under the turned board — is one centred
  block whose width is what its top row needs: the 28-dot label gutter + one 48-dot slot per board in the top row +
  the turn room for the widest board. Never narrower than the cards' column (960 dots on a computer; where the window
  gives less, the whole room, as today); never wider than the room the 1,600-capped outer box gives (1,536 at most).
- ROWS FILL ONE AT A TIME (the Phase 15 balanced-rows rule, "30 boards make 15 + 15", is retired for the hover rack).
  The layout decides in two steps: if every board fits one row at the 380 height, one row at 380; otherwise every row
  stands at 288, each row holds as many boards as fit at 288's turn room (perRow), and the rows are filled in order,
  the last taking the remainder. The planner's call on the one case the rulings leave open: a quiver that just misses
  one row at 380 but fits one row at 288 stands as ONE row at 288, because sending its last board down alone would
  leave a top row that is not full (measured: 24 practice boards at a 1280 window; the band is one board wide or
  empty at every width measured). The block is then as wide as the full top row: the one-row width before the
  overflow, within one slot of the room after it.
- THE MEASURE MOVES OUT OF THE HOVER RACK. Today hover-rack.tsx observes its own root with a ResizeObserver and lays
  itself out in that width; a block sized from that layout would resize the box being measured. So the hover rack's
  ResizeObserver is removed. BoardRack renders two zero-height sizers as the first children of its section —
  `data-rack-room` (full width: the room) and `data-rack-floor` (the cards' column caps: the floor) — and one
  ResizeObserver in BoardRack reads both. Both span the section, whose width comes from the page's outer box, so
  neither can ever depend on the block. HoverRack takes `roomWidth` and `floorWidth` as props, lays out at
  `roomWidth`, and its `width` becomes the drawn block width from the pure `hoverRackBlockWidth(layout, floorWidth)`
  — so the SVG's `width`, the dashed lines' and floor lines' `x2={width}` and the caption's clamp
  `width - HOVER_CAPTION_WIDTH` all take the drawn width with no change to those lines — and reports it through
  `onBlockWidth`, which BoardRack applies as the inline width of the centred `data-rack-block`.
- PHONES: unchanged (ruling 3). The swipe rack's code is not touched; its block keeps the cards' column caps, which
  is exactly the room it had before eb54a0ed on every touch screen.
- setup-screen.tsx stays as built in eb54a0ed: the outer box capped at 100rem is still needed (the room is measured
  from it) and the inner `data-setup-column` still holds Shape a New Board, the cards and Open a board file. The rack's
  own heading belongs to the rack block, not to that column.

Measured with `npx tsx` against the layout (the new rule simulated beside the old) for the practice rack:

| Boards | Window (room) | Rows, top first | Height | Block |
|---|---|---|---|---|
| 15 | 1920 (1536) | 15 | 380 | 960 (the floor) |
| 19 | 1920 / 1600 (1536) | 19 | 380 | about 991 |
| 19 | 1280 (1216) | 19 | 380 | about 991 |
| 19 | 1000 (936) | 18 + 1 | 288 | 936 (the floor = the room) |
| 19 | 1200 x 450 (1168) | 19 | 380 | 992 (the short screen's floor) |
| 30 | 1920 (1536) | 30 | 380 | about 1,519 |
| 31 | 1920 (1536) | 30 + 1 | 288 | about 1,500 |
| 30 | 1440 (1376) | 27 + 3 | 288 | about 1,356 |
| 30 | 1280 (1216) | 24 + 6 | 288 | about 1,212 |
| 15 | 600 mouse (568) | 10 + 5 | 288 | 568 (the room) |

Two notes on those numbers. The practice rack's 30 boards still fit one row at 1920 (its widest board is narrower than
the founder's 12'0" x 22 1/2"), so the overflow picture and test at 1920 use 31 boards — the 31st alone on the second
row, exactly ruling 2 — beside a 30-board picture. The founder's own 19 make a block of about 1,071 dots; his own 30
would overflow at 1920 (about 1,599 needed against 1,536).

FIRST BUILD (Tasks 1-3, the record — superseded where the revision above says otherwise):

On a wide computer window, let the Board Rack alone use the screen's width (up to 1,600 dots, centred) so a big
monitor stands every board in one row at the taller height, the way the phone already shows them in one long row.
The heading, the four preset cards, Open a board file and the footer stay in their 960-dot centre column. Below the
old 1,024-dot column nothing moves at all.

Purpose: the founder's ruling of 2026-12-08 (BRIEF.md, to-do 2026-12-08-board-rack-wide-window.md) — on his
1920-dot monitor his 19 boards stood in two short rows, 10 and 9, stopping halfway across the screen.

Output: one layout change in components/setup/setup-screen.tsx, new browser tests in e2e/board-rack.spec.ts,
before and after pictures for the founder, and his look before the merge.

THE CAP: 1,600 dots (Tailwind `max-w-[100rem]`), not 1,400. Measured with `npx tsx` against `hoverRackLayout`:
with 1,536 dots of rack (1,600 less two gutters) about 28 of the founder's boards stand in one row before the rack
falls back to balanced rows, against about 24 with a 1,400 cap, so his growing quiver keeps its one row longer;
and the empty run to the right of a one-row 19 (about 30 percent of the rack) is the same share the rack leaves
today beside 10 + 9 in the 960 column (about 35 percent), so it reads as the same rack, not a sparser one. The
turn room at the row's ends is set by the widest board, not by the cap, so the cap cannot make it look sparse.

DEVIATION FROM THE BRIEF — MEASURED, READ BEFORE STARTING: the brief's proof item 1 asks for 19 boards at the
default 1280 x 800 window to stand "exactly as today (two rows, 10 + 9, 288)". No wider cap can keep that. Today
the 1,024-dot column caps the rack at 960 dots on every window 1,100 or wider (the brief's own table); with the
rack's own 1,600 cap a 1280 window gives it 1,216 dots, and the practice rack's 19 boards stand in one row from
991 dots (the founder's own 19 from about 1,071). So this plan pins "below today's width nothing changes" where it
is true — a 1000 x 800 window, narrower than the old column, where the rack keeps exactly the room it had — and it
records the 1280 window's change as deliberate, with a picture for the founder. If he wants smaller computer
screens kept as they were, Task 3 carries the one-line alternative (the wider cap only from 1,536 dots). Do NOT
"fix" the 1280 test back to two rows unless the founder chooses that alternative at Task 3.

WHY THE NESTING IS INVERTED FROM THE BRIEF'S WORDING: the brief describes a new wide wrapper for the rack above the
existing column. Three existing specs read `[data-setup-content]` directly — board-rack-phone.spec.ts test 8 expects
its top padding to be 8px on a short screen, phone-home.spec.ts reads its side paddings and uses its parentElement as
the page's scroller, phone-setup-landscape.spec.ts uses its parentElement too. Moving the top gutter onto a new
sibling would break them. So `[data-setup-content]` itself becomes the wide box (only its cap changes, every gutter
class identical) and a new inner column inside it holds the heading, cards and Open a board file. The pixels are
the same as the brief's design: the inner column's cap is the old column's content width, so its left edge, width
and centring are unchanged at every window size.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/Users/kontoes/Code/shaper/CLAUDE.md
@/Users/kontoes/Code/shaper/.planning/quick/261208-ktp-board-rack-wide-window/261208-ktp-BRIEF.md
@/Users/kontoes/Code/shaper/components/setup/setup-screen.tsx
@/Users/kontoes/Code/shaper/e2e/board-rack.spec.ts

House rules for this executor (the orchestrator restates them in the dispatch):
- Work only in the worktree the orchestrator gives you (call it WT below). Link the main checkout's packages with
  `ln -s /Users/kontoes/Code/shaper/node_modules "$WT/node_modules"` and run `npx next typegen` once in WT. Never
  `cd` the session itself: run each command as `( cd "$WT" && ... )` in a subshell, or with `git -C "$WT"` and
  absolute paths.
- Every Playwright run uses `PW_PORT=3111`. Never pass `--update-snapshots`. If any screenshot comparison fails,
  STOP and report it; do not regenerate a baseline (the six desktop baselines are design screens, not the home page,
  so none should move).
- One commit per task, each ending with `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Commit messages
  in plain English for a shaper: what the rack does on a big screen, never which component re-renders.
- Never touch `marketing/`, any `.env*` file, `drizzle/`, `board-exports/`, any JSON in the project root,
  `lib/geometry/rack-layout.ts`, `components/setup/hover-rack.tsx`, `components/setup/board-rack.tsx` or the swipe
  rack's files. Record the starting commit first: `BASE=$(git -C "$WT" rev-parse HEAD)`.

Interfaces the executor uses (already in the codebase; no exploration needed):

From components/setup/setup-screen.tsx (today, lines 149-181):
- The scroller: the root div `min-h-0 flex-1 overflow-y-auto bg-surf-ground`.
- `[data-setup-content]` div, class string today: `mx-auto max-w-5xl px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6
  max-shell:pb-8 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-8`.
  Children in order: `<BoardRack …/>`, the `h1` "Shape a New Board", the preset grid div
  (`mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 max-shell:mt-4 max-shell:gap-4`), `<OpenBoardFile/>`.
- The footer's own div after it: `mx-auto max-w-5xl px-8 pb-8 max-shell:px-4 max-shell:pb-6
  [@media(max-height:500px)]:px-4` wrapping `<SiteFooter className="mt-0" />` (renders `footer[data-site-footer]`,
  no horizontal margin). This div is NOT changed.
- BoardRack renders nothing when there are no boards (signed out, nothing in progress), and its `<section>` ends with
  `mb-12 max-shell:mb-8`.
- Theme: no override of `--container-*`, `--spacing` or `--breakpoint-*` in app/globals.css, so `max-w-5xl` is 64rem
  (1,024 dots), `px-8` is 2rem (32 dots), `px-4` is 1rem (16 dots), and `2xl` is 96rem (1,536 dots).

From e2e/board-rack.spec.ts (reuse, do not redefine):
- Imports already present: `expect, test, type Page`; `RACK_COPY, rackHeadingLine`; `HOVER_MULTI_ROW_HEIGHT,
  HOVER_ROW_BAND, HOVER_ROW_TOP_ROOM, HOVER_SLOT` from ../lib/geometry/rack-layout (add `HOVER_ONE_ROW_HEIGHT` to
  this import); `RACK_STAND_IN_ROUTE, standInRackRows`.
- `dismissBannerAndTip(page)` — the beforeEach setup (banner, toolbar tip, a fresh practice rack).
- `openRack(page, path, count)` — goes to the path and waits until every board is drawn (works for the swipe rack too).
- `boardTops(page)` — every board button's rounded top edge, in board order (one distinct value per row).
- `MULTI_ROW_BLOCK` (module level, ~line 413) — one row's whole height on a rack of two or more rows (24 + 288 + 116).
- Pattern for a picture only when asked: `if (process.env.LOOK_SHOTS) await page.screenshot({ path: … })`
  (board-lock-screens.spec.ts line ~715). Playwright creates the folder.
- Headless Chromium hides scrollbars, so the scroller is the full window width in these runs; the tests still read
  the scroller's own `clientWidth` (the parentElement of `[data-setup-content]`) rather than assume it.

Measured with `npx tsx` against `hoverRackLayout` for the practice rack (`standInRackRows(n)`):
- 15 boards: one row from 799 dots of rack. 19 boards: one row from 991. 30 boards: one row from 1,519, otherwise
  15 + 15 at 288.
- Rack width by window after the change: 1920 -> 1,536; 1600 -> 1,536; 1440 -> 1,376; 1280 -> 1,216;
  1000 -> 936 (same as today); upright phones -> window less 32 (same as today).
- So: 19 boards are one row at 1920, 1600 and 1280; 10 + 9 at 1000. 30 boards stay 15 + 15 at 1280 and 1440
  (existing tests 7, 12, m15, m18a unaffected). Every other spec that opens the practice rack uses 15 or fewer boards,
  which stand in one row at both the old and the new width with identical slot positions (rows are left-aligned).

REVISION CONTEXT for Tasks 4 and 5 (read these files once, in the worktree):
@lib/geometry/rack-layout.ts
@lib/geometry/rack-layout.test.ts
@components/setup/board-rack.tsx
@components/setup/hover-rack.tsx

- Worktree: WT=/Users/kontoes/Code/shaper/.claude/worktrees/agent-a546ec674433de04f, branch
  worktree-agent-a546ec674433de04f, HEAD 3292a62b on top of 206380cf. Task 4's base is BASE2=3292a62b. The
  orchestrator carries this revised PLAN.md into the worktree; nothing else in .planning changes there except the
  pictures and the SUMMARY.
- House rules as above, with `IS_WEBPACK_TEST=1 PW_PORT=3111` on every Playwright run, the trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`, never `--update-snapshots`. CLAUDE.md's Board Rack line
  about balanced rows and the sketch-findings-shaper skill are updated by the orchestrator afterwards — the executor
  does not edit CLAUDE.md, the skill or any file under .claude/skills.
- lib/geometry/rack-layout.ts today (lines 116-200): `hoverRackLayout` builds `fit(rackHeight)` →
  `{ rackHeight, scale, reserve, cap }` with `cap = Math.max(1, Math.floor((contentWidth - gutter - reserve) / slot))`,
  tries `fit(HOVER_ONE_ROW_HEIGHT)`, falls to `fit(HOVER_MULTI_ROW_HEIGHT)` with `rows = Math.max(2, Math.ceil(count /
  chosen.cap))` and `perRow = Math.max(1, Math.ceil(count / rows))`. The private `hoverRowCount` / `hoverRowStart`
  balance the rows ("100 boards in six rows are 17, 17, 17, 17, 16, 16"); `hoverSlotPosition`, `hoverSlotAt` and
  `hoverPointerZone` read rows only through those two and `rowBlock`. The header comment (line ~7) says "balanced
  rows". `HoverRackLayout.contentWidth` already carries the room the layout was made for.
- lib/geometry/rack-layout.test.ts: `layoutFor(count, contentWidth)` builds the layout for a quiver cycling the
  presets' lengths and a 9'4" log, with `WIDEST_HALF` from the presets; `WIDTHS = [960, 756, 568]`. The describe
  "Edge: 30 or more boards (R2, R5, R6) — the hover rack's rows" (lines 115-206) holds every row-split assertion.
  Measured for that quiver under the new rule: 15@960 one row at 380; 15@756 → 14 + 1; 15@568 → 10 + 5; 19@960 →
  18 + 1; 30@960 → 18 + 12; 30@756 → 14 + 14 + 2; 30@568 → 10 + 10 + 10; 100@960 → 18 x 5 + 10; 100@756 → 14 x 7 + 2;
  100@568 → 10 x 10; at 1216, 23 boards stand one row at 380, 24 one row at 288, 25 → 24 + 1.
- components/setup/board-rack.tsx: `sectionRef` on the `<section>` (line ~399, `mb-12 max-shell:mb-8`), children in
  order: the heading row div (`flex flex-wrap items-baseline justify-between …`, the h2 RACK_COPY.heading and the count
  line), the `mt-6 max-shell:mt-4 [@media(max-height:500px)]:mt-2` div holding SwipeRack / HoverRack / the first-paint
  placeholder, then RenameDialog, DeleteConfirmDialog and RackStatus. `mounted` comes from useSyncExternalStore (false
  on the server and the hydration pass); `kind` is "swipe" for a coarse pointer, else "hover"; the component returns
  null at line ~185 when there are no boards, so any hook must sit above that line. React imports today: useCallback,
  useEffect, useId, useMemo, useRef, useState, useSyncExternalStore (add useLayoutEffect).
- components/setup/hover-rack.tsx: `const [width, setWidth] = useState(0)` (line ~537) and the ResizeObserver
  useLayoutEffect on `rootRef` (lines ~556-567) that also sets `fontFamily`; the layout memo passes
  `contentWidth: width` (line ~573); `width` is then read at ~634 and ~799 (`width <= 0` gates), ~954 (height), ~960
  (the caption's clamp), ~975 (the render gate), ~980 (the SVG's `width`), ~995 and ~1020 (`x2={width}`). The root
  div (`data-rack-kind="hover"`, `relative`, inline height) carries the pointer handlers and `pointIn` reads its box,
  so the root must fill the block. A local variable named `room` exists inside the frame-step code (line ~491) —
  name the new props `roomWidth` and `floorWidth` to keep clear of it.
- The worktree's e2e/board-rack.spec.ts already holds the 261208-ktp describes from Task 1 (lines ~991-1171):
  constants WIDE_RACK_CAP, DESKTOP_GUTTER, OLD_COLUMN, CARD_COLUMN, ONE_ROW_BLOCK; helpers scrollerWidth, rowCounts,
  boxOf, homeHeading, homePicture(page, name, lengthen); tests w1/w2 (a loop), w3, w4, w5 and p1. The rest of the
  file is as read at the top of this plan: test 7 (line ~265, 30 boards [15, 15], rests on rows[19]), test 12 (line
  ~343, 1440 window, 30 boards, rests on rows[19] "in row 2"), m15 (line ~551, carried to place 17), m18a (line ~732,
  ↓ to rows[17], 15 presses to rows[15]).
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: A wide window gives the Board Rack the screen's width, so 19 boards stand in one row — tests first</name>
  <files>e2e/board-rack.spec.ts, components/setup/setup-screen.tsx</files>
  <behavior>
    - w1 (1600 x 900) and w2 (1920 x 1080), one test each from a loop: 19 practice boards stand in one row (one distinct board top); the hover rack's height is HOVER_ROW_TOP_ROOM + HOVER_ONE_ROW_HEIGHT + HOVER_ROW_BAND (520) to the nearest dot; the rack's width is min(1600, scroller width) - 64 to the nearest dot (1,536 here); the rack's centre is the scroller's centre within 1 dot.
    - Same two tests: the h1 "Shape a New Board" is min(960, scroller width - 64) wide (960 here); the four "Start Shaping" cards span the same 960 (leftmost card's left to rightmost card's right); the h1, the leftmost card and footer[data-site-footer] share one left edge (to the nearest dot); the h1's centre is the scroller's centre within 1 dot.
    - w3 (1280 x 800, the default computer window): 19 boards stand in one row at the 520 height; the rack is scroller width - 64 wide (1,216); the h1 is still 960 wide. Its title says plainly that this is the change on a smaller computer window.
    - w4 (1000 x 800, narrower than the old column — the "nothing changes" pin): the per-row board counts, in order, are [10, 9]; the rack's height is 2 x MULTI_ROW_BLOCK; the rack's width equals the h1's width (both scroller width - 64, 936).
    - w5 (1200 x 450, a short wide window): the h1 is 992 wide (1,024 less two 16-dot gutters, today's short-screen column).
    - p1 (upright phone, runs on the iphone and android projects, skipped on desktop): 19 boards on `[data-rack-kind="swipe"]` (count 1); the rack's section (the `section` that has the heading RACK_COPY.heading) is as wide as the h1, both scroller width - 32; `document.scrollingElement.scrollWidth` equals the window width (no sideways scroll).
    - RED before the change: w1, w2 and w3 fail on today's code (two rows at 288, a 960 rack); w4, w5 and p1 pass on today's code, which proves they describe what exists.
  </behavior>
  <action>
Setup, once: record BASE, link node_modules, run `npx next typegen` in WT (house rules above).

1. Write the tests first, at the END of e2e/board-rack.spec.ts, in two new describes whose titles carry the tag
`261208-ktp` so one `-g` picks them all: "the Board Rack on a wide window (261208-ktp)" — beforeEach skips every
project but desktop, then `dismissBannerAndTip(page)` — and "the Board Rack on an upright phone (261208-ktp)" —
beforeEach skips the desktop project, then `dismissBannerAndTip(page)`. Add `HOVER_ONE_ROW_HEIGHT` to the existing
rack-layout import. Each test opens `${RACK_STAND_IN_ROUTE}?boards=19` with `openRack(page, …, 19)` after
`page.setViewportSize(…)`, and asserts exactly the behaviour block above. Name the module-level constants once:
`WIDE_RACK_CAP = 1600`, `DESKTOP_GUTTER = 32`, `OLD_COLUMN = 1024`, and read the scroller's width as
`[data-setup-content]`'s parentElement.clientWidth inside `evaluate`. Count rows in order the way test 7 does (a Map
from each rounded top to its count, insertion order). Find the cards with
`page.getByRole("button").filter({ hasText: "Start Shaping" })` (four of them, as phone-home.spec.ts does) and the
footer with `page.locator("[data-site-footer]")`. Every test title says in plain words what a shaper would see (for
example "w2. on a 1920-dot monitor all 19 boards stand in one row, and the cards keep their centre column").

2. Pictures, inside those tests, ONLY when `process.env.LOOK_SHOTS` is set, taken right after `openRack` and BEFORE
the assertions (so the red run on today's code still leaves its pictures). Add one small helper beside the new
describes, `homePicture(page, name, lengthen)`: when `lengthen` is true it lengthens the window to fit the whole
page in one picture (new height = window.innerHeight - scroller.clientHeight + scroller.scrollHeight, never less than
the nominal height), waits two animation frames, saves `${LOOK_SHOTS}/${name}.png`, puts the nominal size back and
waits two frames again. Pass `lengthen` true only for the computer windows taller than 500 dots (w1-w4): nothing in
the desktop layout reads the window's height above 500 dots, so the picture is the same page, just all of it. Pass
false for w5 (lengthening past 500 would switch off the short-screen gutters it is there to show) and for p1 (the
swipe rack's height follows the window's height); those save the view as the window shows it on arrival. Names: `home-19-boards-1920x1080`, `home-19-boards-1600x900`,
`home-19-boards-1280x800`, `home-19-boards-1000x800`, `home-19-boards-1200x450`, and
`home-19-boards-${testInfo.project.name}-upright` for p1.

3. RED run, on today's code, saving the before pictures:
`( cd "$WT" && LOOK_SHOTS="$WT/.planning/quick/261208-ktp-board-rack-wide-window/pictures/before" PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g "261208-ktp" --project=desktop --project=iphone )`.
Expect exactly w1, w2 and w3 to fail (row count and rack width) and w4, w5 and p1 to pass. If w4, w5 or p1 fails
here, the test is wrong about today's page: fix the test, not the page, and run red again. If the h1 / cards /
footer left-edge assertion fails on today's code, read the boxes, correct the measurement (not the expectation that
they line up), and run red again.

4. The change, in components/setup/setup-screen.tsx only (the founder's ruling, BRIEF.md "The change"):
   - On the `[data-setup-content]` div, replace the cap `max-w-5xl` with `max-w-[100rem]` (1,600 dots). Every other
     class on it stays character for character — `mx-auto px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6
     max-shell:pb-8 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-8` —
     so the three screen switches in CLAUDE.md stay what they are: width picks the layout (and this cap is a width
     question too), pointer picks sizing, height picks the short-screen gutters.
   - Leave `<BoardRack …/>` as the first child of that div, untouched.
   - Wrap the `h1`, the preset grid div and `<OpenBoardFile …/>` together, in their current order and with their own
     classes untouched, in one new div with the bare hook `data-setup-column` and the classes
     `mx-auto max-w-[60rem] max-shell:max-w-[62rem] [@media(max-height:500px)]:max-w-[62rem]` — no padding of its
     own. 60rem is the old column's content box (64rem less two 2rem gutters) and 62rem the same under the 1rem
     phone and short-screen gutters, so the heading and cards keep exactly the width, left edge and centring they had
     at every window size. (Under the phone width the 62rem cap never binds; it is written so the column's rule reads
     "64rem less its gutters" under every gutter rule.)
   - Leave the footer's own div, the ReplaceBoardDialog and the scroller exactly as they are.
   - Rewrite the comment above `[data-setup-content]` in plain English to add: quick 261208-ktp (the founder,
     2026-12-08) — on a wide window the Board Rack alone takes up to 1,600 dots so a big monitor stands every board in
     one row; the heading, cards and Open a board file keep the old 960-dot column in the inner `data-setup-column`;
     below 1,024 dots nothing moves; the hook stays on this element because the phone specs read its gutters. Keep the
     comment's existing history; do not quote the old cap's class name in it.
   Spacing is unchanged by construction: the rack section's 48-dot bottom margin still meets the heading with nothing
   between, and with no boards the column starts at the same 64-dot top gutter.

5. GREEN run: the same command as step 3 without LOOK_SHOTS — all six new tests pass (p1 on iphone). Then the whole
rack spec on the computer: `( cd "$WT" && PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts --project=desktop )`.

6. Check the diff names exactly two files: `git -C "$WT" diff --name-only "$BASE"` lists
`components/setup/setup-screen.tsx` and `e2e/board-rack.spec.ts` and nothing else (the before pictures are
untracked until Task 2). Commit those two files: "On a wide screen the Board Rack uses the screen's width, so 19
boards stand in one row" with a body of two or three plain sentences (the cards and heading stay in their centre
column; below 1,024 dots nothing moves; a 1280-dot window now also gets one row of 19).
  </action>
  <verify>
    <automated>( cd "$WT" && PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts --project=desktop && PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g "261208-ktp" --project=iphone --project=android ) ; git -C "$WT" diff --name-only "$BASE" -- . ':!.planning'</automated>
  </verify>
  <done>
The red run failed exactly w1, w2 and w3 on today's code and passed w4, w5 and p1, leaving five computer pictures and
one iPhone picture in pictures/before/. After the change every test in e2e/board-rack.spec.ts passes on the desktop
project (the old tests 1-12, m12-m22, k1-k3 and 10 unchanged) and p1 passes on iphone and android. The diff outside
.planning names only components/setup/setup-screen.tsx and e2e/board-rack.spec.ts. One commit.
  </done>
</task>

<task type="auto">
  <name>Task 2: Prove nothing else moved, and take the after pictures for the founder</name>
  <files>.planning/quick/261208-ktp-board-rack-wide-window/pictures/before/, .planning/quick/261208-ktp-board-rack-wide-window/pictures/after/</files>
  <action>
Run the gate, each in WT through a subshell, and read each result's own exit line before going on:
1. `npx tsc --noEmit` — no errors.
2. `npm run lint` — no errors.
3. `npm test` — all green. No geometry file changed, so a failure is either a known load timeout in a heavy geometry
   suite (re-run that one file alone; it must pass alone, and record it) or a real problem (STOP and report).
4. Computer: `PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts e2e/board-rack-turn.spec.ts e2e/test-rack.spec.ts e2e/phone-home.spec.ts e2e/error-pages.spec.ts --project=desktop`
   (phone-home's desktop describe pins the 32-dot gutter, the 30-dot headline and four cards in a row; error-pages
   reads the content hook).
5. Phones: `PW_PORT=3111 npx playwright test e2e/phone-home.spec.ts e2e/board-rack-phone.spec.ts e2e/phone-setup-landscape.spec.ts e2e/board-rack.spec.ts --project=iphone --project=android`
   (the phone specs read `[data-setup-content]`'s gutters and its scroller, untouched; board-rack.spec.ts brings p1).
A load flake in a browser test is re-run alone and must pass alone; record it. A real failure: STOP and report.

Then the after pictures:
`( cd "$WT" && LOOK_SHOTS="$WT/.planning/quick/261208-ktp-board-rack-wide-window/pictures/after" PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g "261208-ktp" --project=desktop --project=iphone )`.
Open each after picture with the Read tool and look at it: at 1920 x 1080 and 1600 x 900 one row of 19 boards
across the wide rack, the faint height lines running its full width, the heading and four cards in the narrower
centre column below; at 1280 x 800 one row of 19; at 1000 x 800 two rows, 10 and 9, as in the before picture of the
same size; on the iPhone the swipe rack as before. Compare each after picture with its before twin. If any picture
shows something the tests did not catch (a board cut off, a caption off the rack's edge, the heading or cards out of
line), STOP and report it with the picture's path.

Commit both picture folders (before and after) in one commit: "Pictures of the home page with 19 boards, before and
after, at 1920, 1600, 1280 and 1000 dots wide, a short wide window and an iPhone".
  </action>
  <verify>
    <automated>( cd "$WT" && npx tsc --noEmit && npm run lint && ls .planning/quick/261208-ktp-board-rack-wide-window/pictures/before .planning/quick/261208-ktp-board-rack-wide-window/pictures/after | grep -c "home-19-boards" )</automated>
  </verify>
  <done>
Types, lint and the unit suite green; the five computer specs on desktop and the four specs on both phones green
(any load flake re-run alone and recorded); no screenshot baseline touched. pictures/before and pictures/after each
hold home-19-boards-1920x1080, -1600x900, -1280x800, -1000x800, -1200x450 and -iphone-upright, looked at one by one.
One commit.
  </done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 3: The founder looks at the pictures before the merge</name>
  <what-built>
Stop here and hand the orchestrator this summary, in these words or very close, with the absolute paths of the
four pictures it names (in WT's pictures/after/) and their before twins:

"On a big screen your Board Rack now uses the screen's width. It can grow to 1,600 dots wide, centred, so on your
1920 monitor all 19 boards stand in one row at the taller height, the way your phone stands them in one long row
(picture 1, 1920 x 1080; picture 2, 1600 x 900). Shape a New Board, the four preset cards, Open a board file and the
footer stay exactly where they were, in their narrower centre column, so on a wide screen the rack now starts further
left than the cards beneath it. The rule for rows has not changed: when the boards don't all fit in one row they
split into even rows (30 boards make 15 + 15). There is room for about 28 of your boards in one row before that
happens. On any window narrower than about 1,024 dots, and on every phone, nothing changed (picture 4, the iPhone).
One thing to look at: a smaller computer screen 1,280 dots wide now also stands your 19 boards in one row (picture
3) — before, it showed 10 + 9. If you would rather keep smaller computer screens exactly as they were, say so and the
wider rack will only start from 1,536 dots. A big iPad held sideways also gets the extra room for its swipe rack.
The pictures use the practice rack's 19 stand-in boards, not your saved ones; your widest board, the 12'0", needs a
little more room, and your 19 stand in one row on any window wider than about 1,135 dots."
  </what-built>
  <how-to-verify>
    1. Open pictures/after/home-19-boards-1920x1080.png and pictures/before/home-19-boards-1920x1080.png side by side: one row of 19 now, two short rows before; the cards and heading in the same place in both.
    2. Open pictures/after/home-19-boards-1600x900.png: one row of 19, the rack centred.
    3. Open pictures/after/home-19-boards-1280x800.png beside its before twin: one row of 19 now, 10 + 9 before. Decide whether that is wanted.
    4. Open pictures/after/home-19-boards-iphone-upright.png beside its before twin: the same.
  </how-to-verify>
  <resume-signal>Type "approved", or "keep smaller computer screens as they were", or describe what to change</resume-signal>
  <action>
On "approved": write the SUMMARY (see output) and finish; the orchestrator merges and moves the to-do.

On "keep smaller computer screens as they were": in components/setup/setup-screen.tsx change the
`[data-setup-content]` cap from `max-w-[100rem]` to `max-w-5xl 2xl:max-w-[100rem]` (the wider rack only from 1,536
dots, Tailwind's standard 2xl step, a width question like the cap itself) and update the comment to say so; in
e2e/board-rack.spec.ts change w3 to expect today's 1280 rack — rows [10, 9], height 2 x MULTI_ROW_BLOCK, the rack as
wide as the h1 (960) — and its title to match. w1, w2, w4, w5 and p1 stay as they are (1600 is above 1,536). Re-run
Task 2's steps 4 and 5 and the after-picture run, commit ("Smaller computer screens keep the rack as it was; the
wider rack starts at 1,536 dots"), and come back to this checkpoint with the new 1280 picture.

On anything else: make the change he describes inside setup-screen.tsx and the new tests only, re-run Task 2's
gate and pictures, and come back to this checkpoint.
  </action>
  <verify>
    <automated>( cd "$WT" && PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g "261208-ktp" --project=desktop --project=iphone )</automated>
  </verify>
  <done>The founder has said "approved" (or chose the alternative and then approved its pictures), and the SUMMARY is written.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 4 (revision): The rack stands centred, as wide as its boards, and fills its top row before starting the next</name>
  <files>lib/geometry/rack-layout.ts, lib/geometry/rack-layout.test.ts, components/setup/board-rack.tsx, components/setup/hover-rack.tsx, e2e/board-rack.spec.ts, .planning/quick/261208-ktp-board-rack-wide-window/pictures/revised/</files>
  <behavior>
    - Unit, the split: layoutFor(19, 960) is two rows at 288, perRow 18, board index 17 at row 0 col 17 and index 18 at row 1 col 0 (the first board that does not fit starts the second row alone); layoutFor(30, 960) is 18 + 12; layoutFor(15, 756) is 14 + 1; layoutFor(15, 568) is 10 + 5; layoutFor(15, 960) is one row at 380.
    - Unit, the 288 one-row case: layoutFor(23, 1216) is one row at 380; layoutFor(24, 1216) is one row at 288 with perRow 24; layoutFor(25, 1216) is 24 + 1 at 288.
    - Unit, for every case of the existing it.each (15/30/100 boards at 960/756/568): every row but the last holds perRow, the last holds between 1 and perRow, every board has its own slot, the top row fits inside the width, and when there are two or more rows the top row is full (one more slot would not fit: gutter + reserve + (perRow + 1) x slot exceeds the width).
    - Unit, the widths: hoverRackUsedWidth(layout) equals gutter + reserve + perRow x slot; for layoutFor(30, 960) it is at most 960 and more than 960 - 48. hoverRackBlockWidth(layoutFor(3, 1536), 960) is 960 (the floor); for layoutFor(19, 1536) with floor 960 it equals hoverRackUsedWidth (between floor and room); a floor wider than the room gives the room (layoutFor(3, 600) with floor 960 → 600); a room too small for even one board gives the room (layoutFor(1, 60) → 60).
    - Browser, 19 boards: w1/w2 (1600, 1920) and w3 (1280) one row at ONE_ROW_BLOCK, the block `[data-rack-block]` and the hover root as wide as the expected block width (about 991), centred (left and right margins within 2 dots), the rack's h2 on the block's left edge; w4 (1000) rows [18, 1] at 2 x MULTI_ROW_BLOCK with the block exactly the h1's width (936); w5 (1200 x 450) also the block as wide as the h1 (992).
    - Browser, new: w6 at 1920 — 30 boards one row at ONE_ROW_BLOCK (block about 1,519), 31 boards rows [30, 1] at 2 x MULTI_ROW_BLOCK (block about 1,500), both centred; w7 at 1920 — 15 boards, the block exactly 960 and its left edge on the h1's.
    - Browser, existing at 1280 / 1440: test 7 rows [24, 6]; tests 12, m15 and m18a use the second row at its new places (below). p1 and every phone spec unchanged.
  </behavior>
  <action>
Setup: confirm `git -C "$WT" rev-parse HEAD` is 3292a62b and set BASE2 to it; node_modules is already linked; run
`npx next typegen` once more in WT only if tsc reports missing route types. All commands run as `( cd "$WT" && … )`.

A. THE PURE LAYOUT, TESTS FIRST (Rule 1 — the founder's rulings 2 and 3 live here, nowhere else).
1. In lib/geometry/rack-layout.test.ts, inside "Edge: 30 or more boards (R2, R5, R6) — the hover rack's rows":
   - CHANGE "fifteen boards stand in one row at 960 and in two rows of up to 8 at 756 and 568" to "fifteen boards
     stand in one row at 960; at 756 the top row takes 14 and the 15th starts the second row alone; at 568, 10 + 5":
     wide rows 1 at HOVER_ONE_ROW_HEIGHT; mid rows 2 at HOVER_MULTI_ROW_HEIGHT with perRow 14; narrow rows 2, perRow 10.
   - CHANGE "thirty boards at 960 stand in two balanced rows of 15" to "thirty boards at 960 fill a top row of 18 and
     stand the other 12 in the second": rows 2, perRow 18.
   - CHANGE the it.each "balances $count boards at $width and fits every row inside the width" to "fills $count boards
     at $width row by row: every row full but the last, and every row inside the width": replace the
     `perRow === ceil(count / rows)` and the "within one board of each other" assertions with the per-row counts read
     through hoverSlotPosition (every row but the last equals perRow; the last between 1 and perRow), keep the
     one-slot-per-board and inside-the-width checks, add the top-row-is-full check for rows ≥ 2 (behaviour block),
     and replace the height check with: rows ≥ 2 stand at 288; a rack at 380 is one row.
   - CHANGE, in "never gives fewer rows at a narrower width", only the height assertion and its comment (the old
     comment says the 288 height is only ever for two or more rows — retired by ruling 2): instead, a rack at 380 is
     always one row, and once the height has dropped to 288 it never goes back to 380 at a narrower width. The rows
     check and the inside-the-width check stay.
   - ADD the tests in the behaviour block: "the first board that does not fit starts the second row alone (the founder,
     2026-12-08)", "a quiver that just misses one row at 380 but fits one row at 288 stands as one row at 288",
     "hoverRackUsedWidth is the top row's slots with the label gutter and the turn room", and "hoverRackBlockWidth is
     never narrower than the floor and never wider than the room". Import the two new functions.
   - UNCHANGED (they hold under the new split and must still pass): "lays a 30-board quiver out with ONE scale…",
     "finds every one of $count boards at $width from its own slot", "clamps a pointer outside the rack to the nearest
     board", "reserves every row's band…", and every other describe in the file.
   Run `npx vitest run lib/geometry/rack-layout.test.ts`: RED on the changed and added tests only.
2. In lib/geometry/rack-layout.ts:
   - `hoverRackLayout`: keep `fit` exactly. If `count` is at most `fit(HOVER_ONE_ROW_HEIGHT).cap`, choose that fit;
     otherwise choose `fit(HOVER_MULTI_ROW_HEIGHT)`. Then `perRow = Math.max(1, Math.min(count, chosen.cap))` and
     `rows = Math.max(1, Math.ceil(count / perRow))`. Remove the `Math.max(2, …)` forcing and its comment.
   - `hoverRowCount(layout, row)`: `Math.max(0, Math.min(layout.perRow, layout.count - row * layout.perRow))`;
     `hoverRowStart(layout, row)`: `row * layout.perRow`.
   - New exports: `hoverRackUsedWidth(layout)` returning `layout.gutter + layout.reserve + layout.perRow * layout.slot`
     (the top row is the widest row), and `hoverRackBlockWidth(layout, floor)` returning `Math.min(room, Math.max(
     Math.min(floor, room), hoverRackUsedWidth(layout)))` with `room = layout.contentWidth`.
   - Rewrite the docs in plain English: the header line that says the boards stand "in balanced rows", the
     `HoverRackLayout.perRow` doc ("How many boards stand in the top row; every row but the last holds exactly this
     many"), the `hoverRackLayout` doc (the two-step rule, the 288 one-row case, ruling 2 quoted verbatim with its
     date) and the `hoverRowCount` doc (every row full but the last). Nothing else in the file changes.
   Run the file's tests: GREEN. Then `npx vitest run lib/geometry`.

B. THE MEASURE AND THE CENTRED BLOCK (no feedback: nothing measures the block).
3. components/setup/board-rack.tsx (add useLayoutEffect to the React import; every hook above the early return):
   - Refs `roomRef` and `floorRef` (HTMLDivElement); state `rackRoom` `{ roomWidth: 0, floorWidth: 0 }`; state
     `blockWidth` (number or null). One useLayoutEffect, keyed on whether there are boards (the section exists only
     then): if either ref is missing, return; else one ResizeObserver observes both sizers and, on every call, reads
     each sizer's `getBoundingClientRect().width` rounded to hundredths (as hover-rack.tsx rounds today) and sets
     `rackRoom` only when a value changed; it disconnects on cleanup.
   - In the section, before everything else, two sizers, always rendered (both kinds, before and after mount):
     `<div ref={roomRef} aria-hidden="true" data-rack-room className="h-0" />` and `<div ref={floorRef}
     aria-hidden="true" data-rack-floor className="mx-auto h-0 max-w-[60rem] max-shell:max-w-[62rem]
     [@media(max-height:500px)]:max-w-[62rem]" />`. The floor's caps are the same three as `data-setup-column` in
     setup-screen.tsx (the cards' column: 64rem less its gutters, under every gutter rule); say so in a comment, and
     that w4, w5 and w7 pin the two in step. Zero height and no margins: nothing below moves.
   - Wrap the heading row div and the `mt-6 …` rack div together, in their current order and with their own classes
     untouched, in `<div data-rack-block …>`. When `mounted && kind === "hover" && blockWidth !== null`: className
     `mx-auto`, inline style width `blockWidth`. Otherwise (the server render, the hydration pass, the swipe rack):
     className `mx-auto max-w-[60rem] max-shell:max-w-[62rem] [@media(max-height:500px)]:max-w-[62rem]` and no style —
     so the first paint and the swipe rack sit in exactly the cards' column, the room they had before eb54a0ed.
     RenameDialog, DeleteConfirmDialog and RackStatus stay outside the block, where they are.
   - Pass HoverRack `roomWidth={rackRoom.roomWidth}`, `floorWidth={rackRoom.floorWidth}` and
     `onBlockWidth={setBlockWidth}`. SwipeRack's props do not change.
   - Comment in plain English: quick 261208-ktp, the founder's rulings 1-3 (verbatim, short), why the room is read from
     the sizers and never from the block.
4. components/setup/hover-rack.tsx:
   - Props `roomWidth: number`, `floorWidth: number`, `onBlockWidth: (width: number) => void`, documented.
   - Remove the `width` state and its ResizeObserver. Keep reading the font: a useLayoutEffect on `roomWidth` sets
     `fontFamily` from `getComputedStyle(rootRef.current).fontFamily` once the room is known.
   - The layout memo passes `contentWidth: roomWidth` (deps boards and roomWidth). Right after it, `const width =
     roomWidth > 0 ? hoverRackBlockWidth(layout, floorWidth) : 0` with a comment: the drawn width, worked out, never
     measured. Every existing read of `width` (the two `<= 0` gates, the height, the caption's clamp, the render gate,
     the SVG's `width`, both `x2={width}`) stays as written and now takes the drawn width.
   - A useLayoutEffect on `[width, onBlockWidth]` calls `onBlockWidth(width)` when `width > 0` (a layout effect, so
     the block takes its width before the browser paints).
   - The root div keeps its classes and inline height and gets no width of its own: it fills the block.
   - Import `hoverRackBlockWidth`. Do not touch the frame loop, the drag, the keys or the caption.

C. THE BROWSER TESTS (e2e/board-rack.spec.ts).
5. Helpers next to the 261208-ktp constants: `rackRoom(page)` returning the widths of `[data-rack-room]` and
   `[data-rack-floor]`; `expectedBlockWidth(count, roomWidth, floorWidth)` building the practice rack's art in node as
   test 4 does (`rackModelsFromRows(standInRackRows(count))` → `rackBoardFigures(model.snapshot).art`), with
   `longestMm` the longest art, `widestHalfMm` the largest `halfExtent(art, Math.PI / 2, 1)`, `wordColumnPx`
   `spineWordColumn(HOVER_WORD_SIZE)` — the same inputs HoverRack passes — then `hoverRackBlockWidth(hoverRackLayout(
   …), floorWidth)`; `expectCentred(page, box)` asserting the block's left margin and right margin inside the scroller
   differ by at most 2 dots. Add the imports (halfExtent, spineWordColumn, HOVER_WORD_SIZE, hoverRackLayout,
   hoverRackBlockWidth).
6. Amend and add, each title in plain words for a shaper:
   - w1/w2 (1600, 1920; 19 boards): keep rows [19] and ONE_ROW_BLOCK; replace the rack-width line with: the room
     sizer is min(1600, scroller) - 64 and the floor sizer min(960, room); `[data-rack-block]` and
     `[data-rack-kind="hover"]` are both expectedBlockWidth wide (to the nearest dot); the block is centred; the h2
     RACK_COPY.heading's left edge is the block's (within 1 dot). Keep the h1 / cards / footer column checks. Title:
     "… all 19 boards stand in one row, centred, as wide as they need, over the cards' column".
   - w3 (1280; 19): one row at ONE_ROW_BLOCK, the block expectedBlockWidth wide and centred, the h1 still 960.
   - w4 (1000; 19): rows [18, 1] (was [10, 9]) at 2 x MULTI_ROW_BLOCK; the block and the hover root as wide as the
     h1 (both scroller - 64). Title: the top row fills before the 19th board starts a second row, and the rack is the
     cards' column.
   - w5 (1200 x 450): keep the 992 h1 check and ADD: the block is as wide as the h1 (the floor under the short screen's
     gutters).
   - NEW w6 (1920 x 1080, a loop over 30 and 31 boards): 30 → rows [30] at ONE_ROW_BLOCK; 31 → rows [30, 1] at
     2 x MULTI_ROW_BLOCK; both the block expectedBlockWidth wide and centred. Pictures `home-30-boards-1920x1080` and
     `home-31-boards-1920x1080` (lengthen true).
   - NEW w7 (1920 x 1080; the default 15 boards via RACK_STAND_IN_ROUTE): the block exactly the floor (960, the h1's
     width) and its left edge on the h1's. Picture `home-15-boards-1920x1080`.
   - p1: unchanged.
   - Test 7 (1280; 30): rows [24, 6] at 2 x MULTI_ROW_BLOCK (unchanged height); rest on rows[26] (row 2) instead of
     rows[19]; rows[0] back at 0; rows[26]'s caption visible. Title: "7. thirty boards fill a top row of 24, the other
     6 stand in a second row at one height, and resting on row 2 hands it the turn".
   - Test 12 (1440; its 30-board part): rows [27, 3], so rest on rows[28] instead of rows[19], read its turn as 90 and
     its crossings as empty; the soft message names board 29 in row 2. The 15-board part is unchanged.
   - m15 (1280; 30): row 2 starts at place 24, so the carried third board lands at place 26: the order equals
     movedOrder(before, third.id, 26), and tops[26] > tops[0] and tops[26] === tops[29]; fix the comment.
   - m18a (1280; 30): ↓ from rows[2] focuses and turns rows[26]; ↑ returns to rows[2]; after End and Home, 24
     ArrowRight presses reach rows[24] (the end of row 1 continues at the start of row 2).
   - Every other test in the file is unchanged (15 or fewer boards stand in one row, and test 9's 600-dot mouse window
     still has two rows: 10 + 5).
7. Run `( cd "$WT" && IS_WEBPACK_TEST=1 PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts --project=desktop )`
   and the phone pin `( cd "$WT" && IS_WEBPACK_TEST=1 PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g
   "261208-ktp" --project=iphone --project=android )`. All green.
8. The diff since BASE2 outside .planning names exactly lib/geometry/rack-layout.ts, lib/geometry/rack-layout.test.ts,
   components/setup/board-rack.tsx, components/setup/hover-rack.tsx and e2e/board-rack.spec.ts; setup-screen.tsx and
   components/setup/swipe-rack.tsx are unchanged since eb54a0ed. Commit those five files: "The Board Rack stands in the
   middle of the screen, as wide as its boards, and fills its top row before starting the next", with two or three
   plain sentences (a big screen grows the row until it reaches the edge, then the next board starts a second row on
   its own; a phone keeps its one long row; the cards and heading have not moved).

D. THE GATE AND THE PICTURES.
9. In WT: `npx tsc --noEmit`; `npm run lint`; `npm test` (a load timeout in a heavy geometry file is re-run alone and
   must pass alone; record it). Computer: `IS_WEBPACK_TEST=1 PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts
   e2e/board-rack-turn.spec.ts e2e/test-rack.spec.ts e2e/phone-home.spec.ts e2e/error-pages.spec.ts
   e2e/board-lock.spec.ts e2e/board-name-band.spec.ts e2e/board-file.spec.ts --project=desktop` (the last three open
   the practice rack and press its boards, through the new block). Phones: `IS_WEBPACK_TEST=1 PW_PORT=3111 npx
   playwright test e2e/phone-home.spec.ts e2e/board-rack-phone.spec.ts e2e/phone-setup-landscape.spec.ts
   e2e/board-rack.spec.ts --project=iphone --project=android`. A load flake is re-run alone and must pass alone; a real
   failure or any screenshot mismatch: STOP and report.
10. Pictures: `( cd "$WT" && LOOK_SHOTS="$WT/.planning/quick/261208-ktp-board-rack-wide-window/pictures/revised"
    IS_WEBPACK_TEST=1 PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g "261208-ktp" --project=desktop
    --project=iphone )` — nine pictures: home-19-boards at 1920x1080, 1600x900, 1280x800, 1000x800, 1200x450 and
    iphone-upright, and home-15, home-30 and home-31-boards at 1920x1080. pictures/before and pictures/after stay as
    the record. Open every revised picture with the Read tool: the rack centred over the cards, its heading at the
    block's left edge and its count line at the right, the dashed lines spanning the block only, the caption inside
    it; 18 + 1 at 1000; 30 + 1 at 1920 with 31; the iPhone as before. Anything the tests missed (a board or caption cut
    off at the block's edge, the heading out of line): STOP and report with the picture's path. Commit the folder:
    "Pictures of the revised rack: centred, as wide as its boards, the top row filled first".
  </action>
  <verify>
    <automated>( cd "$WT" && npx vitest run lib/geometry/rack-layout.test.ts && npx tsc --noEmit && IS_WEBPACK_TEST=1 PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts --project=desktop ) ; git -C "$WT" diff --name-only 3292a62b -- . ':!.planning'</automated>
  </verify>
  <done>
The unit file is green with the four changed tests and four new ones (RED first, then GREEN); the whole unit suite,
types and lint green; the eight computer specs and four phone specs green (flakes re-run alone and recorded); no
baseline touched. The diff since 3292a62b outside .planning names exactly the five files. Nine revised pictures,
each looked at. Two commits: the change with its tests, then the pictures.
  </done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 5: The founder looks at the revised rack before the merge</name>
  <what-built>
Stop here and hand the orchestrator this summary, in these words or very close, with the absolute paths of the
pictures it names (in WT's pictures/revised/):

"Your Board Rack now stands in the middle of the screen and is only as wide as your boards need. On your 1920 monitor
the practice rack's 19 boards stand in one tall row, centred over the preset cards (picture 1; your own 19 make a row
about 1,071 dots wide). Add boards and the row grows outwards until it reaches the edge of the space the screen gives
it; then the next board starts a second row on its own, and that row fills the same way — the top row is always full
before anything goes below it, never split evenly any more (picture 2: 30 boards still in one row; picture 3: 31
boards, the 31st alone on the second row). Once there is a second row every row stands a little shorter, as before.
The screen's width decides how many fit in a row, so on a 1,000-dot window your 19 now stand 18 on top and 1
underneath (picture 4), where they used to stand 10 and 9. With only a few boards the rack is exactly as wide as the
column of preset cards, lined up with them as it always was (picture 5: 15 boards). Shape a New Board, the four preset
cards, Open a board file and the footer have not moved. Your phone is unchanged: one long row you swipe through
(picture 6). One small case: when your boards only just miss fitting one tall row, they first stand in one slightly
shorter row, and only the next board starts the second row."

Pictures: 1 home-19-boards-1920x1080, 2 home-30-boards-1920x1080, 3 home-31-boards-1920x1080, 4
home-19-boards-1000x800, 5 home-15-boards-1920x1080, 6 home-19-boards-iphone-upright; also home-19-boards-1600x900,
-1280x800 and -1200x450 for reference, and the matching pictures/before/ files for today's live look.
  </what-built>
  <how-to-verify>
    1. Picture 1 beside pictures/before/home-19-boards-1920x1080.png: one centred row of 19 now; two short rows at the left before.
    2. Pictures 2 and 3: 30 boards in one row; 31 with the top row full and one board alone below.
    3. Picture 4 beside pictures/before/home-19-boards-1000x800.png: 18 + 1 now, 10 + 9 before.
    4. Picture 5: a short rack lined up with the cards.
    5. Picture 6 beside its before twin: the same.
  </how-to-verify>
  <resume-signal>Type "approved", or describe what to change</resume-signal>
  <action>
On "approved": update `261208-ktp-SUMMARY.md` (see output) and finish; the orchestrator merges, moves the to-do and
updates CLAUDE.md's Board Rack line and the sketch-findings skill.

On anything else: make the change he describes inside the five Task 4 files only (the split and the widths stay in
lib/geometry/rack-layout.ts with their unit tests), re-run Task 4's steps 7-10, and come back to this checkpoint with
the new pictures.
  </action>
  <verify>
    <automated>( cd "$WT" && IS_WEBPACK_TEST=1 PW_PORT=3111 npx playwright test e2e/board-rack.spec.ts -g "261208-ktp" --project=desktop --project=iphone )</automated>
  </verify>
  <done>The founder has said "approved" to the revised pictures, and the SUMMARY records the revision.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| none new | A layout cap and browser tests; no input, storage, network or account path changes |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-ktp-01 | Information disclosure | committed pictures under pictures/ | low | mitigate | Pictures come only from the practice rack (`/test-rack`, stand-in boards, a dev server with no database), never from the live site or a signed-in shaper's boards |
| T-ktp-02 | Tampering | `LOOK_SHOTS` in e2e/board-rack.spec.ts | low | accept | Test-only; writes PNGs only when the variable is set by the person running the suite, to the path they give |
</threat_model>

<verification>
Revision (Tasks 4 and 5 — the standard now):
- lib/geometry/rack-layout.test.ts green with the changed and new tests: rows fill one at a time (19 at 960 → 18 + 1;
  30 at 960 → 18 + 12), the 288 one-row case (24 at 1216), the used width and the block's clamp.
- The 261208-ktp browser tests pass: 19 boards one centred row about 991 wide at 1920, 1600 and 1280; 18 + 1 at 1000
  with the block the cards' column; 30 boards one row and 31 boards 30 + 1 at 1920, centred; 15 boards at 1920 on the
  960 floor; the short wide window's block at 992; the phone unchanged.
- Tests 7, 12, m15 and m18a pass at their new places ([24, 6] at 1280, [27, 3] at 1440); every other test in the
  eight computer specs and the four phone specs passes without edits.
- `npx tsc --noEmit`, `npm run lint`, `npm test` green.
- `git diff --name-only 3292a62b -- . ':!.planning'` names exactly lib/geometry/rack-layout.ts,
  lib/geometry/rack-layout.test.ts, components/setup/board-rack.tsx, components/setup/hover-rack.tsx and
  e2e/board-rack.spec.ts.

First build (Tasks 1-3, the record):
- The six new tests (tag 261208-ktp) pass: one row of 19 at 1920, 1600 and 1280; 10 + 9 at 1000 with the rack exactly
  as wide as the cards; the short wide window's column at 992; the phone unchanged. They failed on today's code
  exactly where the change is (w1-w3) and passed where nothing should change (w4, w5, p1).
- Every existing test in e2e/board-rack.spec.ts, board-rack-turn, test-rack, phone-home and error-pages on the
  computer, and phone-home, board-rack-phone and phone-setup-landscape on both phones, passes without edits.
- `npx tsc --noEmit`, `npm run lint`, `npm test` green.
- `git diff --name-only "$BASE" -- . ':!.planning'` names only components/setup/setup-screen.tsx and
  e2e/board-rack.spec.ts.
</verification>

<success_criteria>
On any computer window the Board Rack stands in the middle of the screen as one block as wide as its top row needs —
never narrower than the cards' column, never wider than the room — and its boards fill the top row before the next
board starts a second row alone; the screen's width decides how many fit in a row; the heading, cards, Open a board
file and footer stay in their 960-dot column; a phone keeps its one long swipe row; the split and the block's width
are pure, unit-tested functions; and the founder has seen the revised pictures and approved before the merge.
</success_criteria>

<output>
Update `.planning/quick/261208-ktp-board-rack-wide-window/261208-ktp-SUMMARY.md` once the founder answers Task 5:
keep the first build's record, then add the revision — his three rulings verbatim, the plain-English summary from
Task 5 and his answer, the fill-the-top-row rule and the 288 one-row case, where the measure moved (two sizers in the
rack's section, one ResizeObserver in BoardRack; the hover rack no longer measures itself), the unit RED and GREEN
runs, every gate line with its count and any load flake re-run alone, the browser tests changed (7, 12, m15, m18a,
w1-w5) and added (w6, w7), and the revised picture paths. Commit it alone.
</output>
