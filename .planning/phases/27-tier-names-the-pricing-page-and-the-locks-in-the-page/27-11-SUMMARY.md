---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 11
subsystem: ui
status: complete
tags: [themes, buttons, brd, shop, source-test, typescript-ast, vitest, playwright, webkit]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01: the padlocked Open as a Board and the suite's players; 27-10: See Plans and Sign Up built on the shared button's default look"
provides:
  - "Open as a Board (open and padlocked) and Open as a Copy drawn in the accent colour in all four themes"
  - "components/ui/accent-button-source.test.ts: no page or component can ask for the accent fill on the shared button's outline look"
  - "e2e/accent-buttons.spec.ts: both buttons held to the theme's accent and on-accent colours in all four themes, with pictures on request"
affects: [phase-27-walk, phase-27-verification]

actuals:
  tokens: 5400   # chars/4 over the realized diff (21,587 characters of added and removed lines in 4 files)
  tasks: 1
  commits: 2     # the task commit and this summary's

tech-stack:
  added: []
  patterns:
    - "A button in the accent colour is built on the shared button's default look, never the outline one; a source test now holds that across the app"
    - "A source test that follows class constants through imports, using the TypeScript parser already installed"

key-files:
  created:
    - components/ui/accent-button-source.test.ts
    - e2e/accent-buttons.spec.ts
  modified:
    - components/setup/brd-fit-dialog.tsx
    - components/shop/shop-preview-dialog.tsx

key-decisions:
  - "The whole fix is taking variant=\"outline\" off the three buttons; no class was added and the shared button is unchanged"
  - "The source test also counts a fill that only shows under a pointer or when pressed, and Cancel buttons that are outline by default, because the outline look's dark fills would paint over those too"

requirements-completed: [TIER-03]  # copied from the plan's frontmatter

coverage:
  - id: D1
    description: "Open as a Board, open or padlocked, is the accent colour with the on-accent letters in Daylight, Chalk, Slate and Phosphor"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/accent-buttons.spec.ts a1, a2 (four themes; desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Open as a Copy on the Shop preview is the accent colour with the on-accent letters in all four themes"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/accent-buttons.spec.ts a3 (four themes; desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D3
    description: "In Daylight and Chalk both buttons look as before, and in every theme their size and place are unchanged"
    verification:
      - kind: other
        ref: "measured boxes and computed colours, before against after, 24 cases: 0 boxes moved; no colour changed in Daylight or Chalk"
        status: pass
    human_judgment: false
  - id: D4
    description: "No button in the app asks for the accent fill on the outline look"
    verification:
      - kind: unit
        ref: "components/ui/accent-button-source.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "The founder agrees the two buttons now read as the main button in Slate and Phosphor"
    verification: []
    human_judgment: true
    rationale: "He reported the fault by eye on the preview site; the colours are proven, his look at it is his own"

# Metrics
duration: 45min
completed: 2026-12-25
---

# Phase 27 Plan 11: The two main buttons keep their colour in the dark themes Summary

**Open as a Board and the Shop's Open as a Copy now draw in the accent colour in Slate and Phosphor, as they already did in Daylight and Chalk, and a test stops the fault coming back.**

## What a shaper sees

- **Slate:** both buttons were the same grey as Close. They are now the blue of the app's main buttons, with white letters and a light edge, like See Plans.
- **Phosphor:** the letters were nearly black on dark green and barely readable. The buttons are now bright green with dark letters.
- **Daylight and Chalk:** no change.
- No button changed size or moved, on a computer or an iPhone. What the buttons do is unchanged, and the padlocked one still opens the lock window.
- As D-22 says, this is the one change of the phase that shows on the live site before charging starts.

## Performance

- **Duration:** about 45 min, most of it waiting on browser tests on a busy machine
- **Started:** 2026-12-26T00:53:27Z
- **Completed:** 2026-12-26T01:37Z
- **Tasks:** 1
- **Files modified:** 4

## Task Commits

1. **Task 1: Open as a Board and Open as a Copy keep the accent colour in every theme** - `d0e2bc00` (fix)

The browser test and the source test were both written and seen to fail before the buttons were changed; they are in the same commit as the fix, because the plan has one task.

## Gate results, as they came out

| Gate | Result |
|------|--------|
| `accent-buttons.spec.ts` before the fix | 12 failed, 12 passed, as expected: every Slate and Phosphor case failed on the fill, every Daylight and Chalk case passed |
| Source test before the fix | 1 failed, 8 passed: it named exactly the three faulty places |
| `accent-buttons.spec.ts` after the fix | 24 passed |
| Outline look put back on the .brd preview's buttons | source test failed, naming both (then undone) |
| Outline look put back on the Shop preview's button | source test failed, naming it (then undone; 9 passed) |
| Plan's Vitest line (`components/ui`, `setup`, `shop`, `locks`, `lib/shop`, `names-source`) | exit 0, 34 files, 713 passed |
| Plan's Playwright line (`accent-buttons`, `shop-preview`, `locks-tracer`, `interim`; desktop, iphone) | exit 0, 99 passed, 3 skipped (the Shop preview spec's own iPhone skips) |
| `npx next typegen` | exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0. The first run had 4 warnings, one of them in the new browser test; fixed, and 3 warnings remain in files this plan did not touch |

No test timed out, and none needed a second run to pass. The whole unit suite and the whole browser suite were not run here.

## Pictures

All under `/private/tmp/claude-501/s/241440192481/scratchpad/`, which a reboot can clear.

- Contact sheets (rows are the four themes; columns are Open as a Board, the padlocked one, Open as a Copy):
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a11-sheet-before-desktop.png`
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a11-sheet-after-desktop.png`
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a11-sheet-before-iphone.png`
  - `/private/tmp/claude-501/s/241440192481/scratchpad/a11-sheet-after-iphone.png`
- Single windows: `/private/tmp/claude-501/s/241440192481/scratchpad/a11-before/` and `/private/tmp/claude-501/s/241440192481/scratchpad/a11-after/`, named `<desktop|iphone>-<board-open|board-locked|shop-copy>-<theme>.png`, each with a `.json` of the button's box and colours.

The Shop pictures were taken before its 3D drawing had appeared, so that window's left pane is empty in both sets.

## Deviations from Plan

None in what the app does. Two small widenings of the proof:

- The source test also catches a fill that only shows under a pointer or when pressed, the shared `bg-primary` spelling of the same colour, and `AlertDialogCancel`, which is outline unless told otherwise. It finds nothing of the kind in the app today.
- Boxes were compared in all four themes on both sizes, not only Daylight and Slate.

No file outside the plan's `files_modified` was changed. `STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md` were left to the orchestrator.

## Issues Encountered

None.

## User Setup Required

None.

## Self-Check: PASSED

Checked after writing: both new files exist, commit `d0e2bc00` is in the history, the four contact sheets and 24 before and 24 after pictures are on disk, and port 3163 is free.
