---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 06
subsystem: entitlements
status: complete
tags: [tiers, locks, photo-trace, 3d-export, brd, step, dxf, vitest, playwright]

requires:
  - phase: 27-01
    provides: "useLock, lockOf, PadlockBadge, PadlockInline, LockedNote, PlanLockDialog, every lock's words and refusal line, and the browser suite's asVisitor and asShaper"
  - phase: 26-pro-files-built-on-the-server
    provides: "the server that makes the .brd, the STEP file and the 3D .dxf and decides again on each"
  - phase: 23-photo-tracing
    provides: "the Camera, its menu, the chip and the photo's own store"
provides:
  - "TEMPLATE's Camera with a padlock branch keyed on useLock(\"photo-trace\"): the badge, the hover note and the lock window, and no photo menu"
  - "ThreeDControls takes brdLock, stepLock and dxfLock (open by default); PadlockedExportButton draws a locked export button and owns its window"
  - "three-d-screen.tsx asks lockOf once per file, and the server's refusal names the plan that has the file once charging is on"
  - "e2e/locks-design.spec.ts: the FAIR walk of all eight screens, the Camera and the 3D page as a visitor, FAIR, GOOD and EPIC"
affects: [27-08, 27-09]

actuals:
  tokens: 13200   # chars/4 over the realized diff (about 52,900 characters of added and removed lines in 7 files)
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "Three alike locked buttons on one screen are one small component that owns its own lock window, so the window goes with the button when the plan gains the feature"
    - "When one open flag serves both a menu and a lock window, a change of plan closes it, so neither ever opens on its own"

key-files:
  created:
    - components/outline/photo-lock-source.test.ts
    - components/3d/three-d-locks-source.test.ts
    - e2e/locks-design.spec.ts
  modified:
    - components/outline/photo-guide-button.tsx
    - components/3d/three-d-controls.tsx
    - components/3d/three-d-screen.tsx
    - components/3d/brd-refusal-words.test.ts

key-decisions:
  - "The Camera's menu and its lock window share the photo host's one open flag; if the plan changes while either is open it is closed, so signing in from the lock window never pops the photo menu open"
  - "Export .brd File: for a shaper the page knows as signed in, a sign-in answer from the server reads the try-again words, not the plan line, as the CAD buttons already did"

patterns-established:
  - "PadlockedExportButton: a locked button takes its look from the caller and everything about the lock (name, note, padlock, press, window) from one place"

requirements-completed: [TIER-02, TIER-04, TIER-05, BILL-07]  # copied from the plan. TIER-04, TIER-05 and BILL-07 also need the other plans' locks (27-04, 27-05, 27-07); this plan finishes the Camera, the .brd export and the two CAD files.

coverage:
  - id: D1
    description: "A FAIR shaper walks all eight design screens: each draws, five GUIDEs open, RAILS' Advanced menu opens, a fin model can be picked, 3D draws; the Camera's is the only padlock from TEMPLATE to SUMMARY"
    requirement: TIER-02
    verification:
      - kind: e2e
        ref: "e2e/locks-design.spec.ts ld1 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The Camera has the badge and names its plan for a visitor and a FAIR shaper; a press opens the lock window and no menu or file window; no toolbar button moves; a GOOD shaper's Camera is today's"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-design.spec.ts ld2, ld3, ld4, ld6 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "components/outline/photo-lock-source.test.ts"
        status: pass
    human_judgment: true
    rationale: "The badge's look and the window's words are for the founder to judge from the pictures and on his own machine"
  - id: D3
    description: "A photo already on the drawing stays when the plan ends mid-visit; the chip's eye and remove keep working; the Camera and the chip's words open the lock window"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-design.spec.ts ld5 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "components/outline/photo-lock-source.test.ts, lib/photo-isolation.test.ts (unedited)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Each of the 3D page's three export buttons has its own padlock, name and window; none is greyed; the server is not asked; GOOD has the .brd open and the CAD pair locked; EPIC has none locked"
    requirement: TIER-05
    verification:
      - kind: e2e
        ref: "e2e/locks-design.spec.ts ld7, ld8, ld9, ld11 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "components/3d/three-d-locks-source.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "With the switch off or at interim both screens are today's"
    requirement: TIER-05
    verification:
      - kind: e2e
        ref: "e2e/locks-design.spec.ts ld10; e2e/interim.spec.ts, e2e/three-d-export.spec.ts, e2e/photo-menu.spec.ts, e2e/photo-lifetime.spec.ts and e2e/prod (all unedited)"
        status: pass
    human_judgment: false
  - id: D6
    description: "When the server refuses a file the page still showed as open, the line names the plan that has it; a stale sign-in and an unreadable account read try again"
    requirement: BILL-07
    verification:
      - kind: e2e
        ref: "e2e/locks-design.spec.ts ld12 (desktop, iphone), the server's answers played by the test"
        status: pass
      - kind: unit
        ref: "components/3d/brd-refusal-words.test.ts, components/3d/three-d-locks-source.test.ts"
        status: pass
    human_judgment: false
---

# Phase 27 Plan 06: The Camera's Padlock and the Three 3D Export Padlocks Summary

**Once charging is on, TEMPLATE's Camera and the 3D page's three export buttons each carry a padlock that says which plan has them, and a FAIR shaper still designs a whole board with everything else open.**

## What each person sees

### The live site today, and the time before charging starts

Nothing changes. The Camera opens its photo menu for everyone. On 3D, Export .brd File is open, and the STEP and 3D .dxf buttons are the same greyed pair with the same one line under them.

### A FAIR shaper, or a visitor, once the plans are switched on

- **Designing is free.** Every control, GUIDE, Advanced menu, fin model and the 3D view works. From TEMPLATE to SUMMARY the only padlock is the Camera's.
- **The Camera** keeps its place, size and colour, with a small round padlock at its lower right corner. No other button moves. Pressing it opens "Trace a Photo comes with GOOD", never the photo menu or a file window.
- **On 3D**, Export .brd File comes with GOOD, Export STEP File and Export 3D .dxf File with EPIC. Each has a small padlock before its words, is not greyed, and opens its own window.
- A visitor's windows also say "Already have a plan? Sign in".
- All of this works on a board whose own board lock is on.

### A GOOD shaper

The Camera and Export .brd File are as today. The STEP and 3D .dxf buttons have padlocks.

### An EPIC shaper

No padlock on either screen.

### A plan that ends while the page is open

- A photo already on the drawing stays. Its chip still hides, shows and removes it. The Camera and the chip's words open the lock window.
- If a button on 3D still looked open and the server refuses the file, the line under it reads ".brd files come with GOOD.", "STEP files come with EPIC." or "3D .dxf files come with EPIC."
- A shaper whose account could not be read sees no padlock and three live buttons, and is only told to try again.

## Pictures

A FAIR shaper's TEMPLATE:

- Computer: `/private/tmp/claude-501/s/241440192481/scratchpad/a06-template-fair-desktop.png`
- Upright iPhone: `/private/tmp/claude-501/s/241440192481/scratchpad/a06-template-fair-iphone.png`

A FAIR shaper's 3D page:

- Computer, the mouse resting on Export STEP File: `/private/tmp/claude-501/s/241440192481/scratchpad/a06-3d-fair-note.png`
- Upright iPhone: `/private/tmp/claude-501/s/241440192481/scratchpad/a06-3d-fair-iphone.png`

## Task Commits

1. **Task 1: the Camera's padlock, and the walk of every screen** - `f84f65a3` (feat)
2. **Task 2: a padlock per export button on 3D** - `749ab8ca` (feat)

## Checks run

| Check | Result |
|-------|--------|
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | no errors; 3 warnings, none in this plan's files |
| The plan's unit files with `lib/entitlements` and `lib/pricing` | 29 files, 1,203 tests, all passing |
| Every `*-source.test.ts` file | 16 files, 426 tests, all passing |
| `locks-design` (Camera half), `photo-menu`, `photo-lifetime`, desktop and iPhone | 44 passed, 20 skipped by their own rules |
| `locks-design` (whole), `three-d-export`, `interim`, desktop and iPhone | 73 passed, 9 skipped by their own rules |
| `npm run test:e2e:prod` through `vercel env run`, port 3186 | 78 passed, 9 skipped by their own rules |
| The files the plan holds unedited | unchanged |

**Not run: the whole `npm test`.** The orchestrator's brief keeps it for the merged branch, because it overloads this machine while another executor runs.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] The photo menu could have opened on its own**
- **Found during:** Task 1
- **Issue:** the plan has the Camera's menu and its lock window share one open flag. A visitor who signed in from the lock window and turned out to have the plan would have had the photo menu open by itself. A plan ending with the menu open would have opened the lock window by itself.
- **Fix:** when the lock changes, whatever is open is closed.
- **Proof:** a source test holds the lines. No browser test signs in for real.
- **Files modified:** `components/outline/photo-guide-button.tsx`, `components/outline/photo-lock-source.test.ts`
- **Commit:** `f84f65a3`

**2. [Rule 1 - Bug, against the plan's wording] A stale sign-in on Export .brd File is not told their plan lacks it**
- **Found during:** Task 2
- **Issue:** the plan hands the `.brd` two words only, failed and refused. A paying shaper coming back to a sleeping tab can be answered "sign in" by the server, and would have read ".brd files come with GOOD." although they have GOOD. The two CAD buttons were fixed for exactly this in Phase 26's code review (WR-02).
- **Fix:** once charging is on, a shaper the page knows as signed in reads "Couldn't make the file — try again." for that answer. A real plan refusal still names the plan.
- **Consequence:** a shaper who signs out in another tab reads "try again" here until the page refreshes, as on the CAD buttons.
- **Files modified:** `components/3d/three-d-screen.tsx`
- **Commit:** `749ab8ca`

### Differences in how it was built

- **One component for the three locked export buttons.** The plan describes a window drawn in each of the panel's two export sections. `PadlockedExportButton` draws the button and its window together, and each section uses it.
- **VOLUME has no drawing**, so the walk looks for its litres there.

### Other ways into the photo (the plan asked)

`photo-guide-host.tsx` has no door that skips the menu: the file window and Pick the Tips Again are only reached from the menu's own rows. Two rare cases were left alone, both only when a plan ends in the seconds between choosing a file and the file loading:
- a picture that loads still opens Pick the Tips, so work begun while the plan was good can be finished;
- a file that cannot be opened opens the lock window where the menu would have shown its problem line.

## TDD Gate Compliance

The 3D source tests were written first and seen failing before the code. The Camera's source test was written beside its code. The brief orders one commit per task, so there are no separate `test(...)` commits.

## Known Stubs

None.

## Threat Flags

None. The three files are still decided by the server; photo tracing is a page-only lock the plan accepts by name (T-27-23), for plan 27-08's list.

## Not checked here

- A real sign-in inside a lock window: the suite runs on fake sign-in keys. It is for the founder's walk in plan 27-09.
- ld12 plays the server's refusals in the browser. The server's own decisions are held by Phase 26's tests.

## Next Phase Readiness

- Plan 27-08 finds the photo gate at `useLock("photo-trace")` in `components/outline/photo-guide-button.tsx`.
- No tier name or price is typed in this plan's component files, comments included, so plan 27-02's names test should pass after the merge.
- `components/locks/*` was not changed.

## Self-Check: PASSED

- The three new files, this summary and the pictures exist on disk.
- Commits `f84f65a3` and `749ab8ca` are in `git log`; the seven files they change are the seven in the plan's list.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*
