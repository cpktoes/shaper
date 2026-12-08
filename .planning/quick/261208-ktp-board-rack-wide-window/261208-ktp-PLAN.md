---
phase: quick-261208-ktp
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - components/setup/setup-screen.tsx
  - e2e/board-rack.spec.ts
  - .planning/quick/261208-ktp-board-rack-wide-window/pictures/before/
  - .planning/quick/261208-ktp-board-rack-wide-window/pictures/after/
  - .planning/quick/261208-ktp-board-rack-wide-window/261208-ktp-SUMMARY.md
autonomous: false
requirements: [todo-2026-12-08-board-rack-wide-window]

estimate:
  tokens: 80000
  raw_tokens: 80000
  tasks: 3
  confidence: low
  # estimate-calibration: factor 1, 0 samples. One class change and one new wrapper in a single file, about 150 lines of
  # browser tests in one spec, one red run and one green run, then the unit suite, types, lint, five browser specs and
  # the picture run.

must_haves:
  truths:
    - "On a 1920 x 1080 window and on a 1600 x 900 window, the practice rack's 19 boards stand in ONE row at the taller 380-dot height, and the rack is 1,536 dots wide (its 1,600-dot cap less two 32-dot gutters), centred on the page"
    - "On those same windows, Shape a New Board, the four preset cards, Open a board file and the footer keep their 960-dot centre column, all four sharing one left edge, exactly where they sat before"
    - "On a window no wider than the old 1,024-dot column (pinned at 1000 x 800), the rack is exactly as wide as the column of cards, the room it always had there, and 19 boards stand 10 + 9 at the 288-dot height, as today"
    - "On a short wide window (1200 x 450) the column of cards keeps its short-screen width of 992 dots (1,024 less two 16-dot gutters), as today"
    - "On the default 1280 x 800 computer window, 19 boards now also stand in one row (the rack has 1,216 dots); this is a deliberate, measured consequence of the founder's rule and is shown to him in a picture before the merge"
    - "On an upright phone the swipe rack is unchanged: same gutters, the rack exactly as wide as the heading, the page never scrolling sideways, and every existing phone home and phone rack test passing untouched"
    - "30 boards on the default computer window still stand in two balanced rows of 15 (existing test 7 passes unchanged); the one-row-else-balanced-rows rule in lib/geometry/rack-layout.ts is not edited"
    - "Outside the task folder the change touches exactly two files: components/setup/setup-screen.tsx and e2e/board-rack.spec.ts"
  artifacts:
    - path: "components/setup/setup-screen.tsx"
      provides: "The home page's outer content box capped at 100rem (1,600 dots) holding the Board Rack, with an inner centred column (data-setup-column) capped at the old column's content width under each gutter rule, holding the heading, the preset cards and Open a board file"
      contains: "data-setup-column"
    - path: "e2e/board-rack.spec.ts"
      provides: "Wide-window tests (1920, 1600, 1280, 1000, 1200 x 450) and an upright-phone test, tagged 261208-ktp, each able to save a picture when LOOK_SHOTS is set"
      contains: "261208-ktp"
    - path: ".planning/quick/261208-ktp-board-rack-wide-window/pictures/after/"
      provides: "The home page with 19 boards at 1920 x 1080, 1600 x 900, 1280 x 800 and on an upright iPhone, after the change (plus the same sizes before it, in pictures/before/)"
  key_links:
    - from: "components/setup/setup-screen.tsx [data-setup-content]"
      to: "components/setup/hover-rack.tsx ResizeObserver (line ~557)"
      via: "BoardRack sits directly in the wide box, so the rack measures up to 1,536 dots and passes it to hoverRackLayout as contentWidth"
      pattern: "data-setup-content"
    - from: "components/setup/setup-screen.tsx [data-setup-column]"
      to: "h1 Shape a New Board, the preset grid, OpenBoardFile"
      via: "inner mx-auto column whose cap equals the old column's content box (64rem less its gutters)"
      pattern: "data-setup-column"
    - from: "e2e/phone-home.spec.ts, e2e/board-rack-phone.spec.ts, e2e/phone-setup-landscape.spec.ts"
      to: "[data-setup-content] paddings and its parentElement (the page's scroller)"
      via: "the hook stays on the same element with the same gutters, so these specs pass without edits"
      pattern: "data-setup-content"
---

<objective>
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
On a 1920 or 1600 window the founder's rack stands every board in one row at the taller height across a centred
1,536-dot rack, while the heading, cards, Open a board file and footer stay in their 960-dot column; nothing changes
below the old 1,024-dot column or on a phone; the founder has seen the before and after pictures, including the
1280 window's change, and approved before the merge.
</success_criteria>

<output>
Create `.planning/quick/261208-ktp-board-rack-wide-window/261208-ktp-SUMMARY.md` once the founder answers: the
plain-English summary from Task 3, his answer, the cap chosen (and the 2xl alternative if he chose it), the red and
green runs, every gate line with its count and any load flake re-run alone, and the picture paths. Commit it alone.
</output>
