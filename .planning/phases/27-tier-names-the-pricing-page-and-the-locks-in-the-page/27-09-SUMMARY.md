---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 09
subsystem: testing
status: complete
tags: [locks, phone, copy, playwright, webkit, vitest, gate]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01 to 27-08: every lock, both small windows, the pricing page, the tier names; 27-10: the bands, the dimmed ground and the button colours"
provides:
  - "e2e/locks-phone.spec.ts: every lock at 360 and 430 dots wide and held sideways, on both phone engines"
  - "27-WORDS.md: every new word of the phase on one page for the founder, with seven places for him to decide"
  - "components/locks/phase27-words.test.ts: holds that page to the code, row for row; WRITE_PHASE27_WORDS=1 rewrites its tables"
  - "27-WALK.md: the founder's list to walk, with the two Stripe commands that are his to run"
affects: [28, 32]

actuals:
  tokens: 21000   # chars/4 over the realized diff (about 72,200 characters in the two task commits, 11,500 in the walk list)
  tasks: 3
  commits: 4      # three task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "A page of words for the founder is generated from the code's own copy files and compared with them in a unit test; the prose above the tables is hand-written and left alone"
    - "A browser test that measures several buttons finds and measures them in one step inside the page"

key-files:
  created:
    - e2e/locks-phone.spec.ts
    - components/locks/phase27-words.test.ts
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WALK.md
  modified:
    - components/locks/padlock.tsx

key-decisions:
  - "The padlock's trigger carries tabIndex 0, so Safari gives focus back to a plain toolbar button when its lock window closes"

requirements-completed: [TIER-01, TIER-03, BILL-01, BILL-07]

coverage:
  - id: D1
    description: "Every padlocked button and both small windows fit, scroll and can be pressed on small phones and a phone held sideways, and no padlock moves a control"
    requirement: BILL-07
    verification:
      - kind: e2e
        ref: "e2e/locks-phone.spec.ts ph1 to ph10 (iphone, android; ph9 desktop)"
        status: pass
    human_judgment: true
    rationale: "The founder's own iPhone, upright and sideways, is on the walk list"
  - id: D2
    description: "Every new word is on one page, and the page and the app agree"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "components/locks/phase27-words.test.ts (7 tests)"
        status: pass
    human_judgment: true
    rationale: "Whether the words read right is his to say"
  - id: D3
    description: "Nothing changes with charging off or at the live site's present setting"
    requirement: BILL-07
    verification:
      - kind: e2e
        ref: "the regression set on desktop, iphone and android, e2e/interim.spec.ts unedited, and the production build's own suite"
        status: pass
    human_judgment: false
  - id: D4
    description: "Real sign-in from the two small windows, and the two Stripe commands"
    verification: []
    human_judgment: true
    rationale: "No test can sign in, and no agent runs the Stripe script"

duration: 187min
completed: 2026-12-25
---

# Phase 27 Plan 09: Phone sizes, the words page, the gate and the walk list Summary

**Every padlock and small window now proven at 360, 430 and sideways in Safari's and Chrome's engines (one Safari focus fault found and fixed), every new word on one page held to the app by a test, and the founder's walk list written.**

## For the founder

- Your words page: `/Users/kontoes/Code/shaper/.claude/worktrees/agent-a7cf803daf6ee3621/.planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md`
- Your walk list: `/Users/kontoes/Code/shaper/.claude/worktrees/agent-a7cf803daf6ee3621/.planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WALK.md`
- Three phone pictures of a lock window:
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a09-pics/lock-window-360-wide.png`
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a09-pics/lock-window-430-wide.png`
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a09-pics/lock-window-sideways.png`

No agent ran the Stripe script, with or without `--check`. Its two commands are on the walk list as text.

## Accomplishments

- **Phone sizes.** The Camera, 3D's buttons, Print Template, View Full Sized, the .brd preview, YOUR BRAND, the Board Rack's menu, a visitor's print window and the tallest lock window are each checked at three sizes on two engines.
- **One fault fixed.** In Safari, closing the Camera's lock window left the keyboard and a screen reader nowhere. Focus now returns to the Camera.
- **The words page.** Every new word with where it shows, who sees it and what stands there today. It opens with what changed since the draft and seven places for him to decide.
- **The walk list.** FAIR, GOOD, EPIC and a visitor, on his computer and his iPhone, signing in for real from both windows, the live site's two views, and the Stripe names.

## Task Commits

1. **Task 1: the locks on a phone** - `34058de4` (test, with the one-line fix)
2. **Task 2: the words page and its test** - `cfbb7b54` (docs)
3. **Task 3: the gate and the walk list** - `9f03439f` (docs)

## The gate, as it came out

| Gate | Exit | Result |
|---|---|---|
| `npx next typegen` | 0 | |
| `npx tsc --noEmit` | 0 | |
| `npm run lint` | 0 | 0 errors, 3 warnings, in two test files the phase did not touch |
| Whole unit suite, `--maxWorkers=4` | 0 | 398 files, 19,569 passed, 2 skipped |
| The eight phase specs, all three profiles | **1** | 253 passed, 52 skipped, **1 failed**: `locks-tracer` t2 on iphone |
| `locks-tracer` t2 alone, three times | 0 | 3 passed |
| Regression set, desktop | **1** | 208 passed, 21 skipped, **4 failed**: `brd-fit-preview` b12, b15, b38; `interim` in2 |
| Those four alone | 0 | 4 passed |
| Regression set, iphone, first half | **1** | 78 passed, 37 skipped, **1 failed**: `brd-fit-preview` b10, known before this phase; not re-run |
| Regression set, iphone, second half | 0 | 57 passed, 60 skipped |
| Regression set, android, first half | 0 | 74 passed, 42 skipped |
| Regression set, android, second half | 0 | 51 passed, 66 skipped |
| `tier-picker`, all three profiles | 0 | 19 passed, 14 skipped |
| Production build and its own suite | 0 | 84 passed, 9 skipped |

**The first-run failures.**

- `locks-tracer` t2 and `interim` in2 both timed out waiting for a page to load. The dev server's own log shows it ran short of memory and restarted itself twice in that session; in2 was seen hanging as one of those restarts happened, and t2 fits the first. From then on each part of the gate had a fresh server.
- `brd-fit-preview` b12, b15 and b38 ran out of time waiting for the next page after Open as a Board, while a second plan's browser run was using the same Mac (load average over 25 on 8 cores). That the load was the cause is inferred from their passing alone, on a fresh server.
- `brd-fit-preview` b10 on iphone asks that a block show inside five seconds. The brief lists it as failing before this phase.

**Unchanged by the phase.** Against `4d83a140`, the commit before 27-01: `package.json`, `package-lock.json`, `lib/geometry`, both Playwright configs and `e2e/interim.spec.ts` have no difference. No baseline picture and no golden file is in the phase's diff. All six desktop baseline pictures matched. `scripts/stripe-catalog.ts` has no commit in the phase.

## Earlier runs of the new phone spec

- iphone, before the fix: exit 1, 24 passed, 3 failed (ph1 at all three sizes, the focus fault above).
- All three profiles, after the fix: exit 1, 53 passed, 2 failed (android sideways ph1 and ph8). Again: exit 1, 54 passed, 1 failed (ph1).
- ph1 repeated 15 times alone: 2 failed. The test found the toolbar's buttons and measured them in two steps, and now and then the page redrew the toolbar in between, so it measured nothing. It now does both in one step: 17 of 17 passed, and it passed in the gate.
- ph8's one failure was SUMMARY answering with a server error from the dev server itself ("Unexpected end of JSON input"). It has passed in every run since.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Safari did not give focus back to the Camera**
- **Found during:** Task 1
- **Issue:** Safari's engine gives focus only to a button that has a tab index. The Camera's plain toolbar button has none.
- **Fix:** `tabIndex={0}` on the padlock's trigger, with a note saying why
- **Files modified:** `components/locks/padlock.tsx`
- **Commit:** `34058de4`

### Other differences

- One case was added: ph10, a visitor's tallest lock window, the one with the Sign in line.
- The dev server was started by hand with the Playwright config's own values, so one server could serve several runs.
- The regression set was run in parts, one per profile and half, with a fresh server for each after the first.

**Impact on plan:** none on scope.

## Known failures

`e2e/brd-fit-preview.spec.ts` b10 on iphone, from before this phase. None of this phase's own.

## For the orchestrator

- From 27-10, not fixed: two other main buttons may draw grey in the dark themes, Open as a Board in `brd-fit-dialog.tsx` and the Shop preview's main button. Both are live today.
- The seven items under "For you to decide" in `27-WORDS.md` are words this plan did not change. Number 3 (the "can't be made private again" box for a paying shaper whose plan can't be read) is worth settling before charging starts.

## Known Stubs

None.

## Next Phase Readiness

Ready for the founder's walk. Real sign-in from the two windows, his own iPhone and the two Stripe commands are his, and none is proven here.

## Self-Check: PASSED

All seven files and the three task commits were found.
