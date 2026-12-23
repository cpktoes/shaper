---
phase: 26-pro-files-built-on-the-server
plan: 06
subsystem: entitlements
status: complete
tags: [tier-picker, interim, dev-only, playwright, pro-files]

requires:
  - phase: 26-pro-files-built-on-the-server
    provides: "plan 26-03: the view `live-interim` in TIER_VIEWS, the picker's `{ choice, mode }` handoff and its data-tier-switch attribute; plan 26-01: the Pro files' route and its refusal codes"
provides:
  - "components/tier-picker.tsx: the sixth choice, \"As the live site will be until charging starts\" (live-interim), on a line of its own under the other five"
  - "e2e/interim.spec.ts: the app through the live-interim view for a signed-out visitor: the route's answers, the 3D page's and TEMPLATE's locks, the picker's pressed state and switch, and backing out"
  - "e2e/tier-picker.spec.ts: six choices, each walked pressed in turn, the new one spanning the row and fitting whole at 360 dots"
affects: [26-09]

actuals:
  tokens: 4400   # chars/4 over the changed lines of the two task commits (about 17,700 characters)
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A choice in the picker that needs a whole line says so in its own entry (`wide: true`), so the grid's layout follows the list rather than a value check"
    - "A browser test of a view proves the view reached the server: run once with a different view (High tier), it failed where it should (STEP 200 instead of 401), then was put back"

key-files:
  created:
    - e2e/interim.spec.ts
  modified:
    - components/tier-picker.tsx
    - e2e/tier-picker.spec.ts
    - e2e/helpers/tier.ts

key-decisions:
  - "The new choice takes a whole line, like My own account, so the four two-a-line choices above it keep their places"
  - "The founder's own words from D-11 are the label, unshortened; at 360 dots wide they fit on one line, so no wrap was needed"

requirements-completed: [SRV-01]  # copied from the plan; SRV-01 spans the phase.

coverage:
  - id: D1
    description: "The picker offers \"As the live site will be until charging starts\" last, on its own line; the five other choices keep their places"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/tier-picker.spec.ts tp1, tp2, tp2b, tp2c (desktop and iphone)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Through that view a signed-out visitor gets the .brd and is asked to sign in for the STEP, the 3D .dxf and the long sheet; the 3D page's CAD buttons and the One Long Sheet card stay greyed"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/interim.spec.ts in1, in2, in3, in5 (desktop and iphone)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The picker's data-tier-switch reads off under the suite's pinned switch, whatever view is picked"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/tier-picker.spec.ts tp2c, e2e/interim.spec.ts in4 and in5"
        status: pass
    human_judgment: false
  - id: D4
    description: "A production build draws no picker and carries none of its code, the new choice included"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/prod/tier-picker.spec.ts (unchanged), plus a hand grep of .next/static for the new label: 0 files"
        status: pass
    human_judgment: false
  - id: D5
    description: "A signed-in shaper in the interim view: the STEP and the long sheet save, Make private works, a new board starts public"
    requirement: SRV-01
    verification:
      - kind: manual
        ref: "the plan's human-check, the founder's on his own machine (end of phase)"
        status: pending
    human_judgment: true

duration: about 30 minutes
completed: 2026-12-23
---

# Phase 26 Plan 06: The picker's view of the time before charging starts

**The founder's See the App As picker (in App Default Settings, on his own machine only) now has a sixth choice, "As the live site will be until charging starts", and a new browser test proves that a visitor who is not signed in, seen that way, still gets the .brd file and is still asked to sign in for the STEP file, the 3D .dxf and the One Long Sheet.**

## What changed for the founder

- **A new choice in the picker.** "As the live site will be until charging starts" sits last, across the whole row, under "As the live site is today". The five choices above it are where they were. Picking it shows his browser the app as it will be between this go-live and the day charging starts; picking My own account takes that away. No shaper ever sees this picker: it is drawn only on a development server with the picker's setting on, and a production build carries none of it.
- **It reads whole on a phone.** At 360 dots wide (the narrowest phone the app is held to) the label fits on one line inside its button; it did not need to wrap. On a computer at 1280 it sits on one line with room to spare.

The two pictures, the new choice picked:

- 360 dots wide: `/private/tmp/claude-501/s/241440192481/scratchpad/pictures/picker-interim-360.png`
- 1280 dots wide: `/private/tmp/claude-501/s/241440192481/scratchpad/pictures/picker-interim-1280.png`

(The same run also re-took the row's earlier pictures, `picker-computer.png`, `picker-free.png`, `picker-low.png`, `picker-high.png` and `picker-phone.png`, in the same folder.)

## What the new test proves (signed out)

Through the new view, a visitor who is not signed in is today's visitor exactly:

| Where | What he gets |
| --- | --- |
| The route, asked with the Shortboard | the .brd: 200, a file named `Shortboard.brd`. The STEP, the 3D .dxf and the long sheet: 401, the page is told to ask him to sign in, no file |
| The 3D page | Export .brd File live; Export STEP File and Export 3D .dxf File greyed, with their one premium line |
| TEMPLATE's Print Template window | the One Long Sheet card greyed with its premium line; a tap picks nothing |
| App Default Settings | the new choice pressed (the only one), and the row still says the real switch is off |
| After My own account | the view's cookie is gone, and the same visitor gets the same answers (.brd 200, STEP 401) |

To be sure the route really read the view and was not just answering a plain visitor, the route test was run once with the High tier view in its place: it failed exactly where it should (the STEP came back 200 instead of 401). The file was then put back byte for byte.

What a signed-in shaper gets in this view (every Pro file, private boards, the brand, new boards still starting public) is held by plan 26-03's unit tables, `lib/pro-files/tier-matrix.test.ts` and `lib/entitlements/reader.test.ts`, and is the founder's to see by hand (below).

## Performance

- **Duration:** about 30 minutes
- **Started:** 2026-12-23T12:15:00Z (approximate)
- **Completed:** 2026-12-23T12:47:00Z
- **Tasks:** 2 of 2
- **Files:** 1 created, 3 modified

## Task Commits

1. **Task 1: the picker's sixth choice** - `a0d6e3c8` (feat)
2. **Task 2: the app walked through that choice, as a signed-out visitor** - `8eeeb93f` (test)

## Test results

| Gate | Result |
| --- | --- |
| `npx next typegen` | exit 0 |
| `npx tsc --noEmit` (after each task) | exit 0 |
| `npm run lint` (after each task) | exit 0 (0 errors; the same three unused-name warnings in test files this plan did not touch) |
| `TIER_PICTURES_DIR=… IS_WEBPACK_TEST=1 PW_PORT=3146 npx playwright test e2e/tier-picker.spec.ts --project=desktop --project=iphone --project=android` | exit 0: 21 passed, 12 skipped (3.6 min) |
| `IS_WEBPACK_TEST=1 PW_PORT=3146 npx playwright test e2e/interim.spec.ts --project=desktop --project=iphone` | exit 0: 10 passed (1.1 min) |
| The control run (route test with the High tier view) | exit 1, as intended: `Error: step`, expected 401, received 200 |
| `IS_WEBPACK_TEST=1 PW_PROD_PORT=3196 npx --no-install vercel env run -- npm run test:e2e:prod` | exit 0: 71 passed, 7 skipped (1.9 min after the build); `tier picker scan: 107 files read, control marker in 1, picker marker in 0` |
| `grep -rl "until charging starts" .next/static` after that build | 0 files (the brand control marker: 1 file) |
| `git status --short -- lib app components package.json package-lock.json` after Task 2 | nothing |

## Decisions Made

- The new choice spans the whole row, as My own account does, marked in its own entry (`wide: true`) rather than by a check on its value, so the grid follows the list.
- The founder's words from D-11 are the label as written. They fit at 360 dots, so nothing wrapped and nothing was shortened.

## Deviations from Plan

None that changed what was built. Differences in detail:

- **The picker's spec skips the Android phone.** The plan's command names `--project=android`, and it exits 0, but the spec's own rule (unchanged since Phase 25) runs it on the computer and the iPhone only, so every Android row is skipped. That is where the 12 skipped come from: the 11 Android rows, and the one iPhone-only test (`tp2`, the touch size) on the computer. The picture test ran, because its folder was set.
- **The 360 check is on the iPhone project at 360 dots.** The picker's spec has no 360-dot phone of its own, so the new test `tp2b` sets the iPhone's window to 360 by 780 before it loads, and the picture test does the same for its 360 picture. It checks the label is not cut (its words fit inside the button both ways) and that the dialog is never pushed sideways.
- **"The test that walks the pressed state through the views" did not exist.** No earlier test walked every choice, so a new one, `tp2c`, presses each choice in the row's order and back to My own account, checking each time that only that one is pressed, that the cookie holds that view, and that the row still says the switch is off.
- **`e2e/prod/tier-picker.spec.ts` was left as it is.** It scans the built files only for the row's marker (`data-tier-picker`), not for any choice's value or label, so the plan's rule was to leave it. The new label was also looked for by hand in that build's files and is in none of them.
- **The new spec never names the go-live setting**, as 26-03's source test requires; it reaches the interim state through the picker's view only.

## Known Stubs

None.

## Threat Flags

None. The picker's view stays a session cookie read only outside a production build with the picker's setting on (T-26-24, T-26-27 as planned); the production suite and the hand grep above show none of it is built.

## User Setup Required

None. The founder's own look, from the plan's human check, at the end of the phase: signed in on his machine with a dev account that has no Pro mark, open App Default Settings, pick "As the live site will be until charging starts", then try Export STEP File on the 3D page, One Long Sheet in the print window, Make private on a board in the rack, and start a new board and save it. Expected: the STEP and the long sheet save, Make private works, and the newly saved board starts public (the globe mark, not the crossed eye).

## Self-Check: PASSED

- `e2e/interim.spec.ts` exists; `components/tier-picker.tsx`, `e2e/tier-picker.spec.ts` and `e2e/helpers/tier.ts` are in commit `a0d6e3c8`, `e2e/interim.spec.ts` alone in `8eeeb93f`.
- Both commits are in `git log`; neither deleted a file.
- `package.json`, `package-lock.json`, `lib/`, `app/` and both Playwright configs are unchanged.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
