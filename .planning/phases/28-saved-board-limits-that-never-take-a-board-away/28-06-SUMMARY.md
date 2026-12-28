---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 06
subsystem: board-rack
tags: [board-rack, performance, practice-rack, playwright, measuring-script]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 03)
    provides: "`RackModel.countsPrivate` and the practice rack as it stands"
provides:
  - "`RackModel.summary`: each saved board's size and litres, sent by the server with the board"
  - "`rackBoardSummary` and `rackBoardArtOf`, the two halves of `rackBoardFigures`"
  - "`scripts/measure-rack.ts`, which measures the rack with 3 and with 100 boards on a pretend phone and says pass or fail"
  - "`lib/models/rack-measure.ts`, the measurement's tested pure parts"
  - "`standInRackRows(count, { heavy: true })` and `/test-rack?heavy=1`: every practice board in a maker's blank"
affects: [28-05, 28-11, the phase's verification]

# chars/4 over the realized diff (59,909 characters across 10 files, before this SUMMARY).
actuals:
  tokens: 15000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A saved board's numbers are worked out once, on the server, from the stored board on every request. The page prints them and works out only the drawing."
    - "A stand-in that is off in every real build is measured in a scratch copy of the app with one tested line changed, never by loosening the real file."

key-files:
  created:
    - lib/models/rack-measure.ts
    - lib/models/rack-measure.test.ts
    - scripts/measure-rack.ts
  modified:
    - lib/models/rack-models.ts
    - lib/models/rack-models.test.ts
    - components/setup/use-rack-boards.ts
    - components/setup/rack-source.test.ts
    - lib/models/rack-stand-in.ts
    - lib/models/rack-stand-in.test.ts
    - app/test-rack/page.tsx

key-decisions:
  - "The scratch copy gets a copy-on-write clone of the installed packages, not a link: the live site's bundler refuses packages outside the folder it builds."
  - "The measuring server answers as localhost, not 127.0.0.1: under the number, no page opened at all."
  - "Heavy practice boards use the four catalogue blanks that ship with the presets, so nothing is read from disk or a database."
  - "The script ends with 2 when it could not measure, so a broken run is never read as a fail or a pass."

requirements-completed: [LIMIT-01]

coverage:
  - id: D1
    description: "The server sends each saved board's numbers and the page works out only its drawing."
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/models/rack-models.test.ts (Phase 28, D-19 cases); components/setup/rack-source.test.ts (D-19)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every card reads the numbers it read before, and the rack looks the same."
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/models/rack-models.test.ts (every preset, 100 practice boards, a cut board, a held-in board)"
        status: pass
      - kind: e2e
        ref: "e2e/board-rack.spec.ts and e2e/test-rack.spec.ts, unedited, desktop"
        status: pass
    human_judgment: false
  - id: D3
    description: "With 100 boards a pretend phone draws the rack within D-19's two numbers."
    requirement: LIMIT-01
    verification:
      - kind: manual
        ref: "npx --no-install tsx scripts/measure-rack.ts, by the orchestrator after the merge"
        status: pending
    human_judgment: true
    rationale: "It needs a production build with nothing else running; the founder also opens a 100-board rack on his own phone once."

duration: about 45 min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 06: A Rack of 100 Boards Without the Long Wait Summary

**The server now sends each saved board's size and litres with it, so a phone no longer works out a hundred boards' litres a second time. A script is ready to measure the result, but the measurement has not been run.**

## Where it stands

- **The speed itself is not proven yet.** `scripts/measure-rack.ts` has only been run with `--plan`. The orchestrator runs it after the merge.
- **Heavy boards could be made.** The app ships the catalogue rows of the four blanks its presets open in, so no database is needed. Every measured board carries one.
- **The cards read the same.** Tests hold that every number a card shows is the number it showed before.

## What was done

**Task 1, the numbers travel with the board** (`a6ccfb72`)
- `rackBoardFigures` is now two halves, `rackBoardSummary` (size and litres, nearly all of the work) and `rackBoardArtOf` (the drawing). Both first hold in a board too wide for its length, as the design pages do. Every existing caller is untouched.
- Each `RackModel` carries `summary`, worked out from the stored board on every request and stored nowhere. A board whose numbers or drawing can't be worked out is still dropped and logged by its id.
- On the page, a saved board reads its numbers from the server and works out only its drawing. The board not saved yet is still worked out live.

**Task 2, the measuring script** (`4824a8a7`)
- `lib/models/rack-measure.ts` holds the pretend phone, the middle of three runs, the pass or fail, and the one-line change to the scratch copy. All of it is tested, the one-line change against the repository's real file.
- `scripts/measure-rack.ts` copies the app's source to a temporary folder, changes one line there, builds and serves the copy with made-up keys, and opens the rack with 3 and 100 boards three times each. It prints one line a visit, then the two verdict lines and PASS or FAIL. It stops only the server it started and removes its folder, after Ctrl-C too.

## What `--plan` printed (exit 0, nothing changed in the repository)

```
Steps (nothing has been done; this only prints them):
1. Copy the app's source (app, components, content, db, lib, public and its settings files; no tests, no env file) into a new folder under the system's temporary folder, with a copy-on-write clone of the installed packages.
2. In that copy only, change one line of lib/models/rack-stand-in.ts, so the practice rack opens in a production build.
3. Build the copy once, with made-up keys.
4. Serve it on localhost:3201, to this Mac only.
5. Open the practice rack as a Pixel 7 (processor 4 times slower, 1.6 Mbps down, 150 ms delay, nothing kept between visits, every other address blocked): 3 boards and 100 boards in turn, 3 times each, every board in a maker's blank. One visit to each comes first and is not counted.
6. Say pass or fail: 100 boards drawn no more than 2.0 s after 3, and the longest freeze under 1.0 s.
7. Stop the server it started and remove its folder, whatever happened.
```

## For the orchestrator: running the measurement

From the repository root, with nothing else heavy running:

```bash
npx --no-install tsx scripts/measure-rack.ts
```

- Exit 0 is a pass, 1 a fail, 2 means it could not measure and says why. Five minutes is a guess, since the build has never been timed here.
- Port 3201 must be free. The script refuses to start if it isn't.
- The build fetches the app's two typefaces from Google, as every build does. Nothing else outside is reached.
- Record both figures in the phase's verification notes.

## Deviations from Plan

**1. The installed packages are cloned into the scratch copy, not linked**
- The plan says `node_modules` is linked. CLAUDE.md records that Turbopack, which builds the live site, won't resolve Next from outside the folder it builds. A copy-on-write clone took about 20 seconds here with the source copy, and nothing written to it can reach the repository's own packages.

**2. The script's parts were tried against a development server**
- I never built, served a production build or ran the measurement. But a script nobody had tried might have failed on its first real run, so a throwaway harness (deleted, never committed) used its own functions to make a scratch copy, start `next dev` in it on port 3256, and make four visits. It also type-checked the copy, which a build does too.
- **It found one real fault, fixed before the commit:** served as `127.0.0.1`, every page answered 500, because Next.js took the address for another site. The script now uses `localhost`, which still answers this Mac only.
- It also confirmed that all 100 boards count as drawn, that the page weighs about what the research's heavy page did (826 KB on the development server, 782 KB in the research's production build), that outside addresses are blocked, and that the server stops cleanly.
- The times from those visits mean nothing for D-19 (a development server is far slower) and are not quoted as results.
- **Still untried:** the production build of the copy, `next start`, and clearing up after Ctrl-C.

**3. One visit to each rack comes first and is not counted**
- The server does some work only for its first visitor. The plan's three counted visits each are unchanged.

**4. One commit per task, though both are marked test-first**
- The plan's rule is one commit per task. Task 1's tests were run red first (11 failing); Task 2's were written with the code and not run red.

**5. Three choices inside the plan's wording**
- The practice boards at 9'4" are about an inch longer than the longest shipped blank, so they sit in that one. They are there for their weight on the wire, not to be shaped.
- A verdict line quotes whole milliseconds beside the seconds, so 2,001 ms never reads as "2.0 s" and a surprise fail.
- The script accepts nothing but `--plan`, so a mistyped word can't start a build.

**Total deviations:** 1 change of method (packages), 1 fault found and fixed in new code, no file outside the plan's list.

## Checks run

| Check | Result |
|-------|--------|
| Task 1's new tests before the code | 11 failed, as expected |
| Task 1: rack models, practice rack, `components/setup`, plus the Shop's, the board export's and the rack room's tests | 31 files, 784 tests passed |
| Final: `lib/models components/setup`, rack room, tier-name, switch and unit-conversion source tests (`--maxWorkers=2`) | 32 files, 1,236 tests passed |
| `npx tsc --noEmit` (after each task) | exit 0 |
| `npm run lint` (after each task) | exit 0; 3 warnings, all in files this plan does not touch |
| `e2e/board-rack.spec.ts` and `e2e/test-rack.spec.ts`, desktop, port 3256, after Task 1 and again after Task 2 | 42 passed, 1 skipped, both times (the skip is the spec's own phone-only case) |
| Baseline pictures, `lib/geometry/`, any file in `e2e/` | none changed |
| Acceptance greps | each answers 1 |
| Port 3256 | free before and after every browser run |

The full unit suite was not run; the plan names only the sets above.

## Not run, and whose it is

- **The measurement** (above): the orchestrator, after the merge.
- **`e2e/prod/test-rack.spec.ts`**, which proves the real build has no practice rack: the orchestrator's production run. The real switch is unchanged.
- **A 100-board rack on the founder's own phone:** the step on 28-WALK.md. The pretend phone is a stand-in, and the practice boards share four blanks, so they pack smaller than a shaper's own hundred would.
- STATE.md, ROADMAP.md, REQUIREMENTS.md and `.planning/WINDOWS.md` were not touched.

## Noticed, not changed

- **A board not saved yet, with a bottom cut, probably shows flat litres on the rack.** `use-rack-boards.ts` hands the unsaved board's outline, rails, foil, rocker, blank and volume to the sums, but not its bottom or fins, while VOLUME counts them. The two could then quote different litres until the board is saved. It was there before this plan, I read it in the code and did not see it on screen, and the plan asks for the unsaved board to read as before. Worth a quick task.

## Known Stubs

None.

## Threat Flags

None: no surface beyond the plan's list.
- **T-28-27:** equality tests cover every preset and 100 practice boards; nothing is cached.
- **T-28-29:** the repository's switch is untouched, and `?heavy=1` is read only behind it.
- **T-28-30:** the script stops only processes it started, by id, and removes its folder in a `finally`.
- **T-28-SC:** no package was added or changed.

## Self-Check: PASSED

All 10 files exist and both task commits (`a6ccfb72`, `4824a8a7`) are on the branch. The only files changed since the base commit are the plan's 10 and this SUMMARY.

## The orchestrator's measurement (2026-12-27, after wave 3's merge, alone on the machine)

`npx --no-install tsx scripts/measure-rack.ts`: exit 0, PASS. 3 boards drawn at 4.77 s, 100 boards at 5.96 s (the middle of three visits each): 1.2 s later, against the 2.0 s allowed. Longest freeze with 100 boards 0.43 s, against under 1.0 s allowed. The Mac's own speed check read 699 ms before and 678 ms after, so the machine was steady. Research had measured 3.3 s and 2.1 s before the change. ROADMAP criterion 4 and D-19 are met on the emulated phone; a real phone is the founder's to try (28-WALK.md).
