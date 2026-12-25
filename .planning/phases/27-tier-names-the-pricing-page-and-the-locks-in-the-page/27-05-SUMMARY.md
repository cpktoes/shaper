---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 05
subsystem: entitlements
status: complete
tags: [tiers, locks, print-template, long-sheet, entitlements, vitest, playwright]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "plan 27-01: useLock, usePrintNeedsAccount, PadlockInline, LockedNote, PlanLockDialog, PrintAccountDialog, lock-copy.ts and the suite's asShaper and asVisitor"
  - phase: 26-pro-files-built-on-the-server
    provides: "the One Long Sheet made by the server, which checks the plan again on every press"
provides:
  - "the Print Template window's three gates: Print for the two true-size templates, Download PDF for the One Long Sheet, and the visitor's free account"
  - "a free preview of the One Long Sheet for everyone once charging starts"
  - "markers on the foot buttons: data-export-print, data-export-download, data-export-save"
  - "e2e/locks-template.spec.ts and 14 source cases, among them the unreadable-record branch"
affects: [27-08, 27-09]

actuals:
  tokens: 9700    # chars/4 over about 38,700 characters of added and removed lines in 3 files
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "What a window draws and what it may save are two separate names: longSheetShown decides the picture, longSheetPicked (the server's answer alone) decides the live button"
    - "No premium line is drawn from !proFiles alone: sheetPreviewFree is asked first, because an unreadable record makes proFiles false while the lock rule answers open"

key-files:
  created:
    - e2e/locks-template.spec.ts
  modified:
    - components/template/export-preview-dialog.tsx
    - lib/export/pro-files-source.test.ts

key-decisions:
  - "The padlocked and the unreadable Download PDF each have their own small handler, so neither can reach the one that asks the server"
  - "A small window whose reason has gone is closed for good, as 27-01 ruled for the .brd preview"

requirements-completed: [TIER-03, TIER-04, TIER-05, BILL-07]  # copied from the plan. This plan does the Print Template window's part of each; the other screens are plans 27-04, 27-06 and 27-07.

coverage:
  - id: D1
    description: "On the free plan every printout previews; Print has a padlock for the Full Sized Template and the Paper Saver, each opening its own window; the Overview Sheet prints; a shaper on the plan that has full-size printing has no padlock and prints"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-template.spec.ts p1, p2, p5 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Below EPIC the One Long Sheet picks and previews with its normal caption; Download PDF has a padlock and its window gives the roll's width in Imperial and in Metric; the server is never asked; on EPIC the sheet downloads"
    requirement: TIER-05
    verification:
      - kind: e2e
        ref: "e2e/locks-template.spec.ts p6 (free plan and GOOD), p7, p9 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A visitor is asked for a free account at Print and at Download PDF, with no tab and nothing asked of the server; the paid lock comes first"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/locks-template.spec.ts p3, p8 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "lib/export/pro-files-source.test.ts, the Print Template window's locks (Phase 27)"
        status: pass
    human_judgment: false
  - id: D4
    description: "With the switch off or at interim the window is today's, the greyed One Long Sheet card included"
    requirement: BILL-07
    verification:
      - kind: e2e
        ref: "e2e/locks-template.spec.ts p4, p10; e2e/long-sheet.spec.ts and e2e/interim.spec.ts unedited (desktop, iphone); e2e/prod/long-sheet-locked.spec.ts unedited (production build)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A shaper whose plan could not be read sees no padlock, no greyed card and no word about a plan; Download PDF reads the try-again line"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "lib/export/pro-files-source.test.ts, the cases marked D-16"
        status: pass
    human_judgment: false

duration: about 40 minutes of work (2 h 15 min by the clock, 90 minutes of it with the Mac asleep)
completed: 2026-12-25
---

# Phase 27 Plan 05: Print Template's Padlocks and the One Long Sheet Summary

**Once charging starts, everyone can pick and preview every printout in the Print Template window, the One Long Sheet included; only the button at the foot locks, and a visitor is asked for a free account before anything prints or downloads.**

## What each person sees

### The live site today, and the time before charging starts

Nothing changes. The One Long Sheet is the greyed card with its "premium feature" line and cannot be picked. The other three print as they always have, for a visitor too. No padlock and no small window appears.

### Once charging starts

| | Overview Sheet | Full Sized Template, Paper Saver | One Long Sheet |
|---|---|---|---|
| **Preview** | everyone | everyone | everyone |
| **Visitor** | asked for a free account | padlock; the window names GOOD and offers Sign in | padlock; the window names EPIC and offers Sign in |
| **FAIR** | prints | padlock; the window names GOOD | padlock; the window names EPIC |
| **GOOD** | prints | prints | padlock; the window names EPIC |
| **EPIC** | prints | prints | downloads |

- A locked button keeps its place, size and colour, with a small padlock before its words. It is never greyed.
- The One Long Sheet's window gives the roll's width in the shaper's own units.
- Escape closes the small window alone. Print Template stays open under it, with the same card picked.

### Three edge cases

- **A plan ends while the One Long Sheet is picked.** The pick and the preview stay, and Download PDF gains its padlock. If the server refuses before the page has heard, the line reads "The One Long Sheet comes with EPIC."
- **A sign-in ends mid-visit.** Download PDF and Save PDF ask for an account, and nothing is sent to the server.
- **The plan could not be read.** The shaper is never told they lack a plan. The card is ordinary, the preview shows, there is no padlock, and Download PDF reads "Couldn't make the sheet — try again." The other three print as today.

## Pictures

The window with the One Long Sheet picked, as a FAIR shaper:

- Computer: `/private/tmp/claude-501/s/241440192481/scratchpad/a05-long-sheet-free-desktop.png`
- Upright phone: `/private/tmp/claude-501/s/241440192481/scratchpad/a05-long-sheet-free-iphone.png`

The lock window over it: `/private/tmp/claude-501/s/241440192481/scratchpad/a05-long-sheet-lock-desktop.png` and `/private/tmp/claude-501/s/241440192481/scratchpad/a05-long-sheet-lock-iphone.png`. These are in a temporary folder that a restart can clear.

## Task Commits

1. **Task 1: Print's padlock for the two true-size templates, and the visitor's account** - `6ae9dfe4` (feat)
2. **Task 2: the One Long Sheet's free preview and Download PDF's padlock** - `4ad5bc33` (feat)

## Checks run

| Check | Result |
|-------|--------|
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (3 warnings in test files this plan did not touch) |
| The plan's unit files, `lib/entitlements`, `lib/pricing`, `components/locks`, `components/pro-files`, every `*-source.test.ts`, and the units and photo isolation tests | 30 files, 1,268 tests, all passing |
| `e2e/locks-template.spec.ts`, `e2e/long-sheet.spec.ts`, `e2e/interim.spec.ts` on desktop and iPhone, on the finished code | 62 passed, exit 0 |
| Production-build suite (`npm run test:e2e:prod`, through `vercel env run`) | 78 passed, 9 skipped by their own rules, exit 0 |
| The long-sheet, interim and prod specs, both Playwright configs, `package.json`, the lockfile, `lib/geometry` | unchanged |

**Not run:** the whole `npm test`. It was left to the orchestrator, who runs it on the merged branch, as the brief rules. The new spec was not run on the Android profile; the plan names desktop and iPhone.

## Deviations from Plan

No file outside the plan's three was edited, and the lock parts from 27-01 were used as they are.

**1. Two failures during Task 1, neither from the code.**
- `p2` on the iPhone timed out in the first run because the Mac's battery ran out and it slept from 11:19 to 12:49 in the middle of the test (the power log shows it). It has passed in both runs since.
- `long-sheet.spec.ts`, the 12'0" Longboard on the iPhone, waited 90 seconds for its download in Task 1's gate, with another executor working on the machine. It passed alone in 13 seconds, and again in Task 2's full gate.

**2. Two browser cases beyond the plan's list.** `p8` plays a sign-in that has ended on a plan with everything (the account window, nothing asked of the server). `p9` ends the plan under an open window (the pick stays and the padlock appears).

**3. A small window whose reason has gone is closed for good.** The plan did not name it for this window. It is the rule 27-01 set for the `.brd` preview, held here by a source case.

**4. The card's test inside `artifactCards` is one name.** The plan describes today's card as `locked: !proFiles` when the preview is not free. The code asks `longSheetOpen = proFiles || sheetPreviewFree` once and uses it for both the caption and the lock. When the preview is not free that is exactly `proFiles`.

## Known limits

- **The unreadable record is proven in the source, not in a browser.** The suite has no way to make the plan's read fail, as the plan says.
- **The Full Sized Template and the Paper Saver are locked in the page only.** They are made in the browser, with nothing for the server to refuse. The plan accepts this by name (T-27-19), and plan 27-08 lists it.
- **A real sign-in from the small windows was not tried.** The suite runs on fake keys; that is the founder's walk in plan 27-09.

## Known Stubs

None.

## Threat Flags

None. No new address, file access or data leaves the page.

## Next Phase Readiness

Plan 27-08 can name this window's page-only gate by `useLock("full-size-printing")` in `components/template/export-preview-dialog.tsx`, where it appears once.

## Self-Check: PASSED

- The new spec, both edited files and the two pictures exist on disk.
- Commits `6ae9dfe4` and `4ad5bc33` are in `git log`, and together they change the plan's three files and nothing else.
- Every line the older source cases hold in this window is still word for word; those cases are unedited and pass.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*
