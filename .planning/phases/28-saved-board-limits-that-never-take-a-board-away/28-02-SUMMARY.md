---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 02
subsystem: entitlements
tags: [entitlements, dev-picker, tier-view, playwright, unreadable-plan]

# Dependency graph
requires:
  - phase: 25-one-tier-table-and-the-dev-picker
    provides: the "See the app as" picker, its cookie and the one reader that answers each view
  - phase: 27-locks-and-the-charging-switch
    provides: the rule for a shaper whose plan can't be read (27-CONTEXT D-16, D-24) and the screens that follow it
provides:
  - the picker's sixth view, `unreadable` ("When my plan can't be read"), on the founder's machine only
  - `asUnreadable(page)` in `e2e/helpers/plan.ts`, the one helper later plans in this phase use to play that shaper
  - `e2e/unreadable.spec.ts`, the app walked once in a browser as that shaper
affects: [28-03, 28-04, 28-05, 28-06, 28-07, 28-08, 28-09, 28-10, 28-11, board limits, the count line, the plan window]

# Actuals: chars/4 over the realized diff (81,679 characters across 11 files).
actuals:
  tokens: 20400
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A dev view that plays a failure takes the same branch the real failure takes (one shared closure), so every line after it is the real code."
    - "A browser walk that proves an absence also proves it can see the presence: the same section switched in place to the lowest plan shows its padlock and plan name."

key-files:
  created:
    - e2e/unreadable.spec.ts
  modified:
    - lib/entitlements/reader.ts
    - lib/entitlements-server.ts
    - components/tier-picker.tsx
    - lib/entitlements/reader.test.ts
    - lib/entitlements-server.test.ts
    - lib/entitlements/handoffs.test.ts
    - components/tier-picker-labels.test.ts
    - e2e/helpers/plan.ts
    - e2e/tier-picker.spec.ts
    - e2e/prod/tier-picker.spec.ts

key-decisions:
  - "The view marks the answer unreadable in the server seam, never in the reader: asked for the view alone, the reader answers what the lowest plan is given."
  - "With nobody signed in, the view is the lowest plan's visitor once charging has started (padlocks, asked for a plan), not the live site's visitor of today. The plan's wording said 'today's visitor'; its own action, the research and the patterns file all give the reader's answer, and that is what was built."
  - "The played view writes the same one server log line a real failed read writes, so the founder's terminal looks the same as the real thing."
  - "The new button's words, When my plan can't be read, are a first draft for the founder to mark up."

patterns-established:
  - "asUnreadable(page): the tier view plus the stand-in that plays a signed-in shaper. Every later plan in Phase 28 that must prove no limit is claimed or refused for an unreadable plan starts with it."

requirements-completed: [LIMIT-01, LIMIT-02]

coverage:
  - id: D1
    description: "On the founder's machine the picker has a seventh button, When my plan can't be read. With it picked and a shaper signed in, the server answers exactly as it does when that shaper's account record could not be read: no paid feature claimed, and every write stops with try again."
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/entitlements-server.test.ts#the dev picker's sixth view: a shaper whose plan can't be read"
        status: pass
      - kind: unit
        ref: "lib/entitlements/reader.test.ts#the sixth view, a plan that can't be read"
        status: pass
      - kind: unit
        ref: "lib/entitlements/handoffs.test.ts#the dev picker's sixth view, a plan that can't be read, on all three handoffs"
        status: pass
      - kind: unit
        ref: "components/tier-picker-labels.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The app walked in a browser as that shaper, on a computer and an iPhone: no padlock, no plan named, every control still presses, and where a press asks the server it answers try again and no plan window opens."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/unreadable.spec.ts (u1 to u7, desktop and iphone)"
        status: pass
      - kind: e2e
        ref: "e2e/tier-picker.spec.ts (tp1 to tp10, desktop and iphone)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A production build ignores the view: a cookie holding it changes nothing on the page and nothing in the server's own answer."
    verification:
      - kind: unit
        ref: "lib/entitlements-server.test.ts#a production build ignores the view"
        status: pass
      - kind: e2e
        ref: "e2e/prod/tier-picker.spec.ts#tpp4, tpp5 (written and listed, not run: the orchestrator runs the production suite after the merge)"
        status: unknown
    human_judgment: false
  - id: D4
    description: "The new button's words, When my plan can't be read."
    verification: []
    human_judgment: true
    rationale: "The label is a first draft; the plan leaves the wording to the founder."

duration: 32min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 02: The picker's sixth view, "When my plan can't be read" Summary

**The founder's "See the app as" row has a seventh button that shows the app as a signed-in shaper whose plan can't be read for a moment, and a browser test now walks the app in that state and finds no padlock, no plan named, and every control still there to press.**

## Performance

- **Duration:** 32 min
- **Started:** 2026-12-27T21:47:53Z
- **Completed:** 2026-12-27T22:20:00Z
- **Tasks:** 2
- **Files modified:** 11 (1 new, 10 changed)

## What changed, in plain English

A shaper whose plan can't be read for a moment (the account record did not answer) must never be told they lack a plan: they may well be paying. That rule is from Phase 27. Until now the screens around it were only held by tests that read source text, because nothing could put the app into that state on purpose.

- **The founder's picker has a seventh button.** In App Default Settings, under SEE THE APP AS, a new last line reads **When my plan can't be read**. It sits on a line of its own under "As the live site will be until charging starts", at full width, on a computer and on the narrowest phone. Like the rest of the row it exists only on the founder's machine.
- **With it picked and a shaper signed in, the server answers as it does for a real failed read.** No paid feature is claimed, the account's record is never read and no pretend record is handed over, and every action that needs the plan stops with "Couldn't check your account just now. Try again."
- **With it picked and nobody signed in, nothing can fail to read**, so the app is shown as it is to a visitor once charging has started.
- **A production build ignores it**, exactly as it ignores the other five views.
- **A browser test walks the app as that shaper**, on a computer and an iPhone (see "What the walk covers").
- **Later plans have one helper for it**, `asUnreadable(page)`, to prove no board limit is claimed or refused in that state.

## Task Commits

1. **Task 1: the sixth view in the reader, the server seam and the picker** - `30bfe4d7` (feat)
2. **Task 2: the browser walk, the picker's browser test, the production-build cases** - `039af15b` (test)

**Plan metadata:** this SUMMARY's own commit (docs).

## Files Created/Modified

- `lib/entitlements/reader.ts` - `unreadable` is the sixth and last view; asked for it alone, the reader answers what the lowest plan is given.
- `lib/entitlements-server.ts` - when the view is picked and a shaper is signed in (a real session, or the stand-in that plays one), the seam takes the same branch a failed record read takes. One shared `couldNotRead` step serves both.
- `components/tier-picker.tsx` - the seventh button, on its own line, last.
- `lib/entitlements/reader.test.ts`, `lib/entitlements-server.test.ts`, `lib/entitlements/handoffs.test.ts`, `components/tier-picker-labels.test.ts` - the view list, the seam's cases, all three handoffs and the picker's labels.
- `e2e/helpers/plan.ts` - `asUnreadable(page)`.
- `e2e/unreadable.spec.ts` (new) - the walk.
- `e2e/tier-picker.spec.ts` - seven choices; the last two each a whole line with their words uncut; two new cases (tp9, tp10) for the new view picked in the row; two more pictures when the founder asks for pictures.
- `e2e/prod/tier-picker.spec.ts` - two new cases (tpp4, tpp5): the view's cookie changes nothing in a production build.

## What the walk covers

`e2e/unreadable.spec.ts`, eight cases, on `desktop` and `iphone`:

| Case | Screen | What is held |
|------|--------|--------------|
| u1 | TEMPLATE and 3D | The Camera has no padlock and opens its menu. The three 3D export buttons (.brd, STEP, 3D .dxf) are open with their plain names. Each press asks the server once; the server answers 503, the "couldn't check your account" answer; the line under the button reads "Couldn't make the file — try again." No plan window opens. |
| u1b | Print Template window | Print has no padlock on any of the three printouts, nobody is asked for an account, and the Full-Size Template prints. |
| u2 | YOUR BRAND | "Your brand couldn't be loaded. Reload the page to try again.", with no padlock, no button and no plan named. Switched in place to the lowest plan, the same section shows its padlock and names a plan, so the walk is proven able to see both; switched back, both go. |
| u3 | The box that names a new board | Its Shop line says only that saved boards join the Shop, with the "How the Shop works" link: no plan, no padlock, no count. Save presses; a save that does not land reads the box's ordinary try-again line and no plan window opens. |
| u4 | One Long Sheet on SUMMARY | An ordinary card that picks and previews; Download PDF has no padlock. A press asks the server, which answers 503; the window reads "Couldn't make the sheet — try again."; no file and no tab; pressing again asks again. |
| u5 | Board Rack (practice rack, 16 boards) | A board's menu says "Board is private" in words alone, with no Shop row to press, no padlock and no plan. The heading counts no private boards. Rename still opens its box. |
| u6 | Pricing page | No plan is marked as theirs. |
| u7 | TEMPLATE, nobody signed in | The same view with no shaper signed in is an ordinary visitor: the Camera keeps its padlock. |

## Found on the walk

Nothing. Every screen walked agreed with 27-CONTEXT D-16 and D-24: no padlock, no plan named as missing, no count against a plan, and every control still pressed. No case is marked `test.fixme`.

One limit of the walk itself, which is not a fault of the app: **the walk cannot play a save that reaches the plan check.** The browser suite has no real session, so the server stops a save for the missing sign-in ("Sign in to save a board.") before it ever asks about the plan. So u3 holds the box's side (its line, and that a save which does not land says try again with nothing about a plan), and the server's own stop for an unreadable plan on a save is held by `lib/entitlements-server.test.ts` (`requireEntitlements` rejects with the try-again message). The files the server makes (the three 3D files and the One Long Sheet) do reach the plan check in the walk, and u1 and u4 read the server's own 503 answer there.

## Decisions Made

- **Where the view is marked.** The reader stays pure and knows nothing of "unreadable" beyond the view's name; the server seam marks the answer. This is what the plan asked for and keeps `purity.test.ts`, `stand-in-source.test.ts`, `switch-source.test.ts` and `server-trust.test.ts` green and unedited.
- **A signed-out visitor with the view.** See the first item under "Differences from the plan's wording".
- **The same log line.** The played view writes the same fixed server log line as a real failed read ("Shaper: an account's tier could not be read"). It appears in the founder's terminal each time a page loads with the view picked. It never carries an account id.
- **u6 and u7 were added** beyond the surfaces the plan lists (the pricing page, and the signed-out contrast), because both are cheap and both are places the state could be told wrongly.

## Deviations from Plan

### Differences from the plan's wording

**1. "Today's visitor" for a signed-out visitor with the view picked**
- **The plan says** (must-have truth 3 and Task 1's behaviour list): with the view chosen and nobody signed in, "the answer is today's visitor's".
- **What was built:** the answer is the lowest plan's visitor with the new rules on (padlocks drawn, asked for a plan), with `unreadable` false and `signedIn` false. That is what the plan's own action text asks for ("answer what the lowest tier would be answered... Nothing else in the seam changes"), and what 28-RESEARCH finding I and 28-PATTERNS both give. It also matches how the three plan views behave for a visitor.
- **Why it matters:** if the founder expected that button, signed out, to show the live site exactly as it is today (no padlocks at all), it does not. It shows a visitor after charging starts. `tp10` and `u7` hold what was built. Changing it would be a small edit to the reader; it is the orchestrator's or the founder's call.

**2. One commit for Task 1, though the task is marked test-first**
- The tests were written first and seen to fail (22 of 310 failing), then the code made them pass. The brief's "one commit per task" was followed, so there is one `feat` commit rather than a `test` commit followed by a `feat` commit.

### Auto-fixed Issues

**1. [Rule 1 - Test fault] The walk's move from TEMPLATE to 3D was cut short once on the iPhone profile**
- **Found during:** Task 2, the first iPhone run of `e2e/unreadable.spec.ts` (1 of 8 failed).
- **Issue:** The development server, still building its pages on a cold start, reloaded the page it had just served, which interrupted the test's move to `/design/3d`. A load fault of the test server, not of the app.
- **Fix:** That one move is retried, the way `e2e/tier-picker.spec.ts` already retries after a pick.
- **Verification:** The file then passed twice over on the iPhone profile (`--repeat-each=2`, 16 of 16) and again on desktop (8 of 8).
- **Committed in:** `039af15b`

**Total deviations:** 1 auto-fixed (a test hardening), 2 differences from the plan's wording.
**Impact on plan:** No scope creep. No file outside the plan's list was touched.

## Checks run

| Check | Result |
|-------|--------|
| Task 1 tests failing before the code (4 files) | 22 failed, 288 passed of 310, as expected |
| `npx vitest run lib/entitlements lib/entitlements-server.test.ts components/tier-picker-labels.test.ts --maxWorkers=2` | 16 files, 975 tests passed |
| Every other unit file that reads the picker, the seam or the reader (21 files) | 896 tests passed |
| `npx tsc --noEmit` (after each task) | exit 0 |
| `npm run lint` (after each task) | exit 0; 3 warnings, all in files this plan did not touch |
| `e2e/unreadable.spec.ts`, desktop | 8 passed |
| `e2e/unreadable.spec.ts`, iphone | 16 passed (8 cases, each run twice) |
| `e2e/tier-picker.spec.ts`, desktop | 11 passed, 2 skipped (the phone-only case and the pictures case) |
| `e2e/tier-picker.spec.ts`, iphone | 12 passed, 1 skipped (the pictures case) |
| The picker's pictures case, both profiles | 2 passed; the new button looked at in both pictures |
| `npx playwright test -c playwright.prod.config.ts --list` | lists tpp4 and tpp5 on all three profiles (102 tests in 14 files); **listing only, not run** |

## Not run, and whose it is

- **`e2e/prod/tier-picker.spec.ts` was edited and not run.** The production suite is the orchestrator's step after the merge: `IS_WEBPACK_TEST=1 PW_PROD_PORT=3281 npx --no-install vercel env run -- npm run test:e2e:prod`. Its two new cases (tpp4, tpp5) are unproven until then. The unit suite already holds that a production build ignores the view.
- This entry was not added to `.planning/WINDOWS.md`: that file is shared with the plan running beside this one, and the orchestrator owns the planning records.

## Issues Encountered

None beyond the one iPhone load fault above.

## Known Stubs

None.

## Threat Flags

None - no new attack surface. The view arrives only through the dev picker's existing cookie reader, which is dead in a production build and without the picker's setting (T-28-08); it can only make the server stop with try again and grants nothing; it never hands over the pretend paid record (T-28-09). No package was added or changed (T-28-SC).

## For the founder to look at

- **The new button's words**, "When my plan can't be read", are a first draft. Two pictures of the row with it picked: `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-02/picker-unreadable-1280.png` and `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-02/picker-unreadable-360.png` (scratch files; they do not survive a restart).
- **The signed-out question** under "Differences from the plan's wording".
- The human walk of this state at the end of the phase is plan 28-11's (28-WALK.md).

## Next Phase Readiness

- Later plans in Phase 28 can play this shaper with `asUnreadable(page)` from `e2e/helpers/plan.ts`.
- The count line and the plan window that Phase 28 adds must stay absent for this shaper; `e2e/unreadable.spec.ts` already asserts no count on the rack's heading, in a board's menu or in the save box, so a later plan that draws one there for this shaper will be caught.

## Self-Check: PASSED

All 11 files named above exist in the worktree, and both task commits (`30bfe4d7`, `039af15b`) are on the branch. The only files changed since the base commit are the 11 in the plan's list.
