---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 16
subsystem: ui
tags: [copy, names, camera, full-size, words-page, e2e]

requires:
  - phase: 27-13
    provides: the order form's foot and the pricing table's Order form row, on the base this plan builds from
provides:
  - The Camera has one name, "Trace a Photo" (button, menu heading, chip button's note, padlock note, spoken name)
  - "Full-Size" everywhere a shaper reads it (Full-Size Template, View Full-Size, full-size rail)
  - The four wording questions marked answered on the words page
affects: [27-14, 27-15, the founder's walk, the next push]

actuals:
  tokens: 36000
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - components/outline/photo-guide-copy.ts
    - components/locks/lock-copy.ts
    - components/template/export-preview-dialog.tsx
    - components/rails/rail-band-editor.tsx
    - components/rails/view-full-sized-dialog.tsx
    - components/outline/outline-controls.tsx
    - lib/pricing/pricing-copy.ts
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WALK.md
    - e2e/desktop-baseline.spec.ts-snapshots/outline-desktop-desktop-darwin.png

key-decisions:
  - "Code names stay (photo-guide-*.ts, ViewFullSizedDialog, data-view-full-sized-dialog, feature ids, part names): only words changed."
  - "CLAUDE.md was not edited, although the plan lists it: an agent's plan cannot authorize a change to it. The two lines are named below."
  - "The founder's own quoted words in one code comment (\"like the full sized template has\") stay as history."

patterns-established: []

requirements-completed: [BILL-07]

coverage:
  - id: D1
    description: "The Camera reads Trace a Photo on its button, menu, padlock note and spoken name"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "components/locks/phase27-words.test.ts, components/outline/photo-lock-source.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/photo-trace.spec.ts, e2e/photo-menu.spec.ts, e2e/template-toolbar.spec.ts, e2e/viewer-toolbar.spec.ts, e2e/outline-ghost.spec.ts, e2e/locks-design.spec.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Full-Size Template, View Full-Size and full-size rail everywhere a shaper reads them"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "components/locks/lock-copy.test.ts, components/rails/view-full-sized-dialog.test.ts, components/locks/phase27-words.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/rails-full-size-print.spec.ts, e2e/phone-rails.spec.ts, e2e/locks-paper.spec.ts, e2e/locks-template.spec.ts, e2e/long-sheet.spec.ts, e2e/board-lock-screens.spec.ts, e2e/desktop-safari-print.spec.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The words page and the walk sheet carry the answers and the new names"
    verification: []
    human_judgment: true
    rationale: "The founder reads and marks up these two pages"

duration: 1h 45min
completed: 2026-12-26
status: complete
---

# Phase 27 Plan 16: One Name for the Camera, and Full-Size Everywhere Summary

**The Camera is now "Trace a Photo" wherever a shaper reads or hears it, and "Full Sized" and "full-sized" have given way to "Full-Size" (D-33 items 2 and 3). Words only.**

## What a shaper sees

- **The Camera on TEMPLATE:** its menu is headed "Trace a Photo". Its note and spoken name read the same.
- **Print Template:** "Full-Size Template", "Full-Size Template - Paper Saver" and "Full-Size Template - One Long Sheet".
- **TEMPLATE's side panel:** "Design and print full-size templates".
- **RAILS:** the button reads "View Full-Size". The phone line over the drawing and the print failure line say "full-size rail".
- **Pricing page and lock windows:** "Full-Size Template".

These are not behind the go-live switch, so they show on the live site with the next push.

**Downloaded file names:** none changed. No file name held "sized"; the rail's was already `<section>-rail-full-size.pdf`.

**Terms and Privacy:** neither uses either name.

## Task Commits

1. **Task 1: the two names, everywhere a shaper reads or hears them** - `3163804d` (feat). Also carries the words page's changed rows and its answered questions, so the words test is green at that commit.
2. **Task 2: the specs and the walk sheet** - `4d9b36e8` (test)

## Verification

- **Search** of `app`, `components`, `lib`, `content` and `public`: no "Photo Guide", "Full Sized" or "full-sized" in anything a shaper meets. What is left is the lower-case internal name "the photo guide" in code comments, the file and attribute names, and the one quoted comment.
- **Unit tests:** `vitest run components lib app --maxWorkers=2`: 399 files, 19575 passed, 2 skipped. `components/locks` again before the last commit: 108 passed.
- **Type check and lint** on the touched files: clean.
- **Browser tests** (`IS_WEBPACK_TEST=1`, port 3169, one worker), the tests that read the changed words, desktop and iPhone: 110 listed, 71 passed, 34 skipped by their own project rules, 5 failed on the first pass.
  - 3 iPhone failures (`board-lock-screens` x-template and x-summary, `locks-never-strip` n1) were timeouts under heavy load. They passed alone with a longer timeout, in a run of 12 iPhone tests that all passed.
  - The FINS baseline picture differed once (larger lettering on the drawing) and passed when run again. Nothing here touches FINS.
  - The TEMPLATE baseline differed by the line under "TEMPLATE BUILDER" and nothing else. Looked at the difference picture, re-recorded that one picture, and looked at the new one.
  - Desktop Safari's View Full-Size print test (`desktop-safari` project): 1 passed.

## Deviations from Plan

1. **CLAUDE.md not edited.** It still says "the Full Sized Template" at line 165 and "the Full Sized Template's wrapped dims row" at line 176. Both should read "Full-Size Template" if the founder or the orchestrator wants them changed.
2. **The browser run was narrowed.** Running all 19 changed spec files (480 tests) was going at about two tests a minute on a heavily loaded Mac, so that run was stopped at 52 tests and replaced by the tests that read the changed words. The 9 failures the stopped run had reached were each run again (in the narrowed run or alone) and passed.
3. **The unit run was wider than the plan asked.** Naming `components lib app` runs almost the whole suite, which the plan said not to do.
4. **More files than `files_modified` lists** (the plan allows "every other file"): TEMPLATE's side panel (`outline-controls.tsx`), comments and test titles across `components` and `lib`, and the specs.
5. **Walk sheet:** besides the names, one tick was added under "As the live site has it" for the names that now show there, and the "window behind Add Your Logo" decision is ticked with his "ok".

## Not changed, for the founder to decide

`marketing/` (the counter card and `marketing/COPY.md`) still says "full sized template". It is outside the folders this plan searches, and reprinting a card is his call.

## Issues Encountered

None beyond the load timeouts above.

## Threat Flags

None - no new attack surface.

## User Setup Required

None.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-26*

## Self-Check: PASSED
