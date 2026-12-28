---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 12
subsystem: ui
tags: [copy, plan-names, saved-board-limits, locks, pricing, vitest, playwright]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away
    provides: "28-02: limit-copy.ts; 28-05, 28-07, 28-08, 28-09: the screens that read it; 28-09: the import's count line, which already said \"The FAIR plan\""
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "lock-copy.ts, pricing-copy.ts, the brand line, the save box's lines, and 27-WORDS.md with the test that holds it to the code"
provides:
  - "Every sentence, window title, hover note, spoken name and button that names a plan says \"plan\" after the name (D-23)"
  - "thePlan in limit-copy.ts and thePlan and planLabel in lock-copy.ts: the only places those phrases are built"
  - "Two unit checks that fail when any limit or lock sentence names a plan without the word"
affects: [28-11, the phase's verification, 29]

actuals:
  tokens: 17400
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A copy function is handed the bare name and adds \"the ... plan\" itself, so no screen file changes when the wording does."

key-files:
  created: []
  modified:
    - components/limits/limit-copy.ts
    - components/locks/lock-copy.ts
    - components/brand/your-brand-copy.ts
    - lib/shop/shop-copy.ts
    - lib/pricing/pricing-copy.ts
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md

key-decisions:
  - "The strip over the number keeps the plan's own words although they take three lines on a 360-dot phone: the plan said to report a line that doesn't fit, not to change a layout, so the founder chooses."
  - "lockWindowWords still hands its screen the bare tier name; only the words a shaper reads carry \"plan\"."

patterns-established:
  - "A plan in a sentence is \"the {name} plan\"; in a label it is \"{name} plan\"; bare only where the name is a heading."

requirements-completed: [LIMIT-02]

coverage:
  - id: D1
    description: "Every sentence, title, hover note, spoken name and button that points at a plan says \"plan\" after its name"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/limits/limit-copy.test.ts#wherever a sentence names a plan, the word plan follows its name (D-23)"
        status: pass
      - kind: unit
        ref: "components/locks/lock-copy.test.ts#wherever a tier is named the word plan follows it"
        status: pass
      - kind: unit
        ref: "components/locks/phase27-words.test.ts#the page and the code agree, row for row and word for word"
        status: pass
    human_judgment: false
  - id: D2
    description: "With the switch off or at interim every screen reads as before"
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/interim.spec.ts (unedited, desktop)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The longer words fit on a computer and a phone"
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls20, 360 by 740"
        status: fail
      - kind: e2e
        ref: "every other listed case at both sizes, except locks-account a5, which failed before this plan"
        status: pass
    human_judgment: true
    rationale: "The strip over the number takes a third line on a 360-dot phone. The founder picks shorter words or accepts the line."

duration: 68 min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 12: The Word "Plan" After a Plan's Name Summary

**Wherever a sentence names a plan it now says so: "Trace a Photo comes with the GOOD plan", "The FAIR plan saves 3 boards and you have 3", "Choose EPIC Plan". It all fits except one line: over the number, the strip takes three lines instead of two on a 360-dot phone. The founder needs to choose shorter words or accept it.**

## Performance

- **Duration:** 68 min
- **Tasks:** 2 of 2
- **Files:** 19 changed, none created

## What a shaper reads now

| Where | Words |
| --- | --- |
| A lock window | Trace a Photo comes with the GOOD plan. / The GOOD plan is $6 a month or $48 a year. |
| A padlocked button, on hover | Trace a Photo: GOOD plan |
| The same button, spoken | Trace a Photo, GOOD plan |
| A refused file | STEP files come with the EPIC plan. |
| YOUR BRAND | Your logo on order forms, in the 3D bay and in the Shop comes with the EPIC plan. |
| The save box on FAIR | Private boards come with the GOOD plan. |
| The full-rack window | The FAIR plan saves 3 boards and you have 3. To save this one, delete a board, or the GOOD plan saves 25. This board stays open here. |
| The line under the rack's heading | The FAIR plan saves 3 boards. You keep all 12, and they open, edit and save as before. To save a new one, get under 3 or see plans. |
| The strip over the number | Your rack is full: the FAIR plan saves 3 boards and you have 12. |
| The private window | The GOOD plan keeps 5 boards private and you have 20 / ...or the EPIC plan keeps every board private. |
| The Make Public box | You have 20 private boards and the GOOD plan keeps 5. ... |
| The pricing page | Everything in the FAIR plan, plus / Choose GOOD Plan / ...then go back to the FAIR plan. |

The name still stands alone on the pricing cards' titles, over the table's columns and in the founder's picker. "2 of 3 boards" and "6 of 5 private boards used" are as they were (D-24). `your-data-copy.ts` needed no change: 28-09 had already written "The FAIR plan has room for 3."

## For the founder to decide

**The strip over the number, on a small phone.** "Your rack is full: the FAIR plan saves 3 boards and you have 12." takes three lines at 360 dots wide, so the strip is 76 dots tall instead of 56 and the drawing loses 20. Nothing is cut off. The rule was never more than two lines upright, and `bls20` fails on it. The test and the layout are untouched.

Measured in the real strip:

| Words | 360 wide | 375 wide | 390 wide |
| --- | --- | --- | --- |
| Your rack is full: the FAIR plan saves 3 boards and you have 12. (now) | 3 lines | 2 | 2 |
| Your rack is full: the GOOD plan saves 25 boards and you have 40. (now) | 3 lines | 3 lines | 2 |
| The FAIR plan saves 3 boards and you have 12. | 2 | 2 | 2 |
| The GOOD plan saves 25 boards and you have 40. | 2 | 2 | 2 |
| The EPIC plan saves 100 boards and you have 105. | 2 | 2 | 2 |

Dropping "Your rack is full:" from this one sentence fits on every plan and size measured. It would change `stripWords` in `limit-copy.ts` and its one unit expectation. The strip at the number, "Your rack is full: 3 of 3 boards saved.", is fine as it is.

## Task Commits

1. **Task 1, the tests first** - `93fa863e` test(28-12): the tests ask for "the GOOD plan" wherever a sentence names a plan
2. **Task 1, the words** - `f31fef4b` feat(28-12): a plan's name is followed by the word "plan" wherever a sentence names it
3. **Task 2, the browser tests** - `a14e2e02` test(28-12): the browser tests hear "GOOD plan" from a padlocked control

## Checks run

| Check | Result |
| --- | --- |
| The five copy tests before the words changed | 57 failed, as they should |
| The plan's eleven unit folders | 2,813 passed in 77 files |
| `phase27-words.test.ts` without the write variable | passes (in the run above) |
| `npx tsc --noEmit` | clean |
| `npm run lint` | 0 errors, 3 warnings, in files this plan doesn't touch |
| The fifteen browser specs on `desktop` | 175 passed, 32 skipped, **1 failed** (a5, below) |
| The seven browser specs on `iphone` | 142 passed, 2 skipped, **1 failed** (bls20, above) |

`e2e/interim.spec.ts` and `names-source.test.ts` ran unedited. No `.tsx`, snapshot, fixture, tier table or billing file changed.

A throwaway walk, not committed, took the pictures and checked that no window or button spills or is cut, that the page never moves sideways, and that both Choose buttons stay on one line. On a phone the longest lock title, "Full-Size Template comes with the GOOD plan", wraps onto a second line holding only "plan". It fits.

## Findings

**`e2e/locks-account.spec.ts` a5 was already failing, and still is.** It makes a GOOD shaper's board public on a practice rack holding 15 private boards and expects it to switch at once. Since this phase's Make Public box (D-08) that press asks first. I ran the case with this plan's base wording put back and it failed the same way, with the old sentence in the box. The box is right and the test is out of date: it needs to answer the box, or start with 5 or fewer private boards. Left alone, because this plan doesn't name it as one to edit.

## Deviations from Plan

**1. [Rule 3 - Blocking] Three browser specs outside the plan's file list needed the new name**
- `e2e/locks-account.spec.ts` (two spoken names) and `e2e/locks-tracer.spec.ts` (three spoken names and the price line) built the old wording by hand and would have failed.
- `e2e/board-limits.spec.ts`, case bl1: its typed check now reads "The FAIR plan saves 3 boards and you have 3". The line above it already calls the copy function, so this one stays typed as a second, independent check.
- **Commit:** `a14e2e02`

**2. Two checks were added that the plan didn't ask for.** One in each of the limit and lock copy tests: no sentence may name a plan without the word after it.

**3. The plan has no `<executor_environment>` block**, although the brief points to one. I followed 28-09's, with port 3262.

**4. Plan 28-10 was still being built**, so these runs are without it.

## Known Stubs

None.

## User Setup Required

None.

## Next Phase Readiness

- Two things should be settled before the phase's browser gate can be green: the strip's words, and a5.
- 28-11's words page should be written from the code as it stands after the strip is settled.

## Self-Check: PASSED

All changed files are on disk, the three commits are on this branch, no file was deleted, the throwaway walk is gone, and port 3262 is free.
