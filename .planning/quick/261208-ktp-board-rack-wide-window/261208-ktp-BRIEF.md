# Brief for the planner — quick 261208-ktp: the Board Rack on a wide window

Written by the orchestrator, 2026-12-08, from the founder's words and measured facts. Everything below is verified
in the code or against `hoverRackLayout` with `npx tsx`; take it as given and do not re-derive it.

## What the founder saw and ruled

On his 1920-dot monitor the live home page stands his 19 saved boards in two rows, 10 and 9, that stop halfway
across the screen. His words: *"Why on a large screen do I have only 10 boards on my rack while on other screens it
was filling up the whole width. My phone show all in one row."* His ruling the same day: do it in this session,
after Phase 19 went live (it did, main 927851ea), as a GSD quick task whose planner and executor run on Opus.

## Why it happens (measured)

- The home page's content column in `components/setup/setup-screen.tsx` (the `data-setup-content` div, line ~151)
  is `mx-auto max-w-5xl px-8 …` — 1024 dots wide at most, 32-dot side paddings — so the hover rack (`BoardRack` →
  `HoverRack`, which measures its own width with a ResizeObserver, `components/setup/hover-rack.tsx` ~line 556)
  gets about 960 dots on ANY window 1100 dots or wider.
- `hoverRackLayout` in `lib/geometry/rack-layout.ts` (pure, tested) tries one row at `HOVER_ONE_ROW_HEIGHT` (380);
  one row of 19 needs `LABEL_GUTTER` 28 + 19 × `HOVER_SLOT` 48 + about 131 dots for the widest board (a
  12'0" × 22 1/2") to turn fully ≈ 1071 dots. 960 is short, so the rack falls to balanced rows at
  `HOVER_MULTI_ROW_HEIGHT` (288): 10 + 9, about 625 dots wide, leaving the right third of the 960 empty.

| Rack width | Rows | Per row | Height |
|---|---|---|---|
| 960 (every window ≥ 1100 today) | 2 | 10 + 9 | 288 |
| 700 | 2 | 10 + 9, looking full | 288 |
| ≥ about 1071 | 1 | 19 | 380 |

## The change (scope, exactly)

Let the **Board Rack section alone** take more room on a wide window — the rest of the page (the "Shape a New
Board" heading, the four preset cards, Open a board file, the footer) keeps its 1024-dot column. Concretely: the
rack gets its own centred wrapper whose cap is wider (1600 dots, same 32-dot paddings; a 1400 cap is acceptable if
the planner finds 1600 lets the widest-board turn room look sparse — say which and why in the plan), while the
heading, cards and footer stay inside the existing `max-w-5xl` column. Below today's width (any window where the
rack already got the whole column) NOTHING changes: same rack width, same rows, same pictures.

- The maths stays pure in `lib/geometry/rack-layout.ts` and is NOT changed: the one-row-else-balanced-rows rule
  ("30 boards make 15 + 15", the founder's Phase 15 rule) is untouched; the cap is a CSS width on the wrapper.
- The swipe rack (a finger, `data-rack-kind="swipe"`) is untouched — it already stands every board in one long row.
- The page's gutters follow the existing rules (phone `max-shell:px-4`, short screen `[@media(max-height:500px)]:px-4`),
  copied onto the rack's wrapper so the three screen switches in CLAUDE.md stay what they are — width alone picks
  the layout; the wrapper's cap is a width question too.
- The faint lines the rack draws across its full width (`x2={width}`, hover-rack.tsx ~995 and ~1020) will now
  span the wider wrapper on a big monitor — that is wanted (the rack "filling up the whole width").

## Proof the plan must require (and the executor must leave behind)

1. A browser test in `e2e/board-rack.spec.ts` (the practice rack via `RACK_STAND_IN_ROUTE` + `?boards=19`, see
   its tests 7 and 9 for the shape): at a 1600 × 900 viewport, 19 boards stand in ONE row at the 380 height
   (read the rack's `data-*` or the rows' geometry as test 7 does); at the default 1280 × 800 desktop viewport the
   SAME 19 boards stand exactly as today (two rows, 10 + 9, 288) — the "nothing changes below today's width" pin.
   Also pin that the heading and preset cards still sit in a 1024-dot column at 1600 (their bounding box width
   ≤ 1024 − 64 = 960).
2. A unit test is not needed for CSS; `npm test` must stay green (no geometry change).
3. `npx tsc --noEmit`, `npm run lint`, and the touched specs `e2e/board-rack.spec.ts e2e/board-rack-turn.spec.ts
   e2e/test-rack.spec.ts` on the desktop project, plus `e2e/phone-home.spec.ts` and `e2e/board-rack-phone.spec.ts`
   on the two phone projects to prove the phone is untouched.
4. Pictures for the founder, under `.planning/quick/261208-ktp-board-rack-wide-window/pictures/`: the home page
   with 19 boards at 1920 × 1080, at 1600 × 900, at 1280 × 800 (unchanged) and on an upright phone (unchanged) —
   full-page screenshots from the browser test or a small Playwright script. The orchestrator shows them to the
   founder BEFORE the merge; the executor stops at a checkpoint after the pictures, with the plain-English summary.
5. Desktop baselines: `e2e/desktop-baseline.spec.ts` has no home-page baseline (its six are the design screens),
   so none should change; if any snapshot test fails, STOP and report, do not update snapshots.

## House rules the executor must follow (the orchestrator will restate them in the dispatch)

- Work in the worktree the orchestrator gives you; `ln -s` the main checkout's `node_modules`, run `npx next typegen`
  once; use `PW_PORT=3111` for every Playwright run; never `cd` in a way that re-points the session (use absolute
  paths / `git -C`).
- Commit trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; one commit per task; never touch
  `marketing/`, `.env*`, `drizzle/`, `board-exports/`, or any JSON in the project root.
- Plain English for the founder: say what the rack does on a big screen, not which component re-renders.

## Files

- `components/setup/setup-screen.tsx` — the column; the rack moves to its own wider wrapper above the column.
- `components/setup/board-rack.tsx` / `components/setup/hover-rack.tsx` — read only (they already fill the room given).
- `lib/geometry/rack-layout.ts` — read only.
- `e2e/board-rack.spec.ts` — the new wide-window test.
- `.planning/quick/261208-ktp-board-rack-wide-window/` — PLAN, SUMMARY, pictures.
- Source to-do: `.planning/todos/pending/2026-12-08-board-rack-wide-window.md` (move to `.planning/todos/done/`
  in the docs commit — orchestrator work).
