---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 08
subsystem: entitlements
status: complete
tags: [tiers, locks, entitlements, source-test, vitest, playwright]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "plans 27-01 to 27-07: the lock rule (lockOf, useLock), the lock window, every padlocked control on the design screens, the Board Rack and YOUR BRAND, the pricing page, and the suite's players (asShaper, asVisitor)"
  - phase: 26-pro-files-built-on-the-server
    provides: "the server route that makes the .brd, STEP, 3D .dxf and One Long Sheet files and refuses them by plan"
  - phase: 25-one-tier-table-behind-every-check
    provides: "the tier table and its twelve feature ids"
provides:
  - "lib/entitlements/enforcement.ts: PAGE_ONLY_FEATURES (four features, each with the page files that hold its lock), SERVER_ENFORCED_FEATURES (eight features, each with the server files that enforce it), isPageOnly, and NEVER_LOCKED_FILES (the five files behind a shaper's own data)"
  - "lib/entitlements/enforcement.test.ts: the scan that finds every gate where the list says, fails when a feature is added without being placed, and fails if a never-locked file ever asks the lock rule"
  - "e2e/locks-never-strip.spec.ts: the browser proof, on a computer and an iPhone, that no lock changes a board and that a shaper's own data is never locked"
affects: [27-09, phase-28-subscriptions]

actuals:
  tokens: 18400   # chars/4 over the realized diff (73,510 characters of added lines in 3 new files)
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "One file says where each feature's lock lives (the page, or the server), and a test reads the real files to hold it to that"
    - "A browser test changes a shaper's plan in the middle of a visit with the founder's own picker, by its value, so the board stays open across the change"
    - "A no-change proof compares the whole stored open board before and after, with nothing left out"

key-files:
  created:
    - lib/entitlements/enforcement.ts
    - lib/entitlements/enforcement.test.ts
    - e2e/locks-never-strip.spec.ts
  modified: []

key-decisions:
  - "The never-locked list is a record of file to the control it stands behind, not a bare list, so a failure names the control a shaper would lose"
  - "The scan also runs backwards: a lock call about a page-only feature in any app or components file the list does not name is a failure, so a second gate cannot appear unlisted"
  - "The browser proof compares the whole stored board record; it carries no saved-at time, so nothing is left out of the comparison"
  - "The practice rack's mouse test rests on each board's own slot, the way the rack's own tests do, because a turned board pushes its neighbours off their drawn places"

patterns-established:
  - "PAGE_ONLY_FEATURES and SERVER_ENFORCED_FEATURES together hold every feature id exactly once; adding a feature to the tier table without placing it fails the test"
  - "A press on a padlocked control in a test first sees the padlock on it, then its own lock window, then closes it with Not Now"

requirements-completed: [SRV-03, TIER-02, TIER-06]

coverage:
  - id: D1
    description: "One file says for every feature whether the server enforces it or only the page locks it; the page-only list is exactly Full Sized printing, the clean order form, photo tracing and opening a .brd as a board; the two lists hold every feature once and share none"
    requirement: SRV-03
    verification:
      - kind: unit
        ref: "lib/entitlements/enforcement.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every page-only feature's gate is in the file the list names (a useLock or lockOf call holding the feature's id), every server-enforced feature's id is named in its server file, and the scan reports each real file when its gate is taken out"
    requirement: SRV-03
    verification:
      - kind: unit
        ref: "lib/entitlements/enforcement.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A board with a wing, channels, a custom rocker and a photo is the same board, value for value, after the shaper's plan ends and every padlocked control on all eight screens is pressed; the photo stays on the drawing; nothing prints, saves or is asked of the server"
    requirement: SRV-03
    verification:
      - kind: e2e
        ref: "e2e/locks-never-strip.spec.ts n1 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A private saved board is still private after the plan ends; opening a board's menu and pressing the padlocked Make Private send nothing to the server"
    requirement: SRV-03
    verification:
      - kind: e2e
        ref: "e2e/locks-never-strip.spec.ts n2 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A shaper on the free plan opens and edits a board that has a wing, channels and a custom rocker, with no padlock on any of those controls"
    requirement: TIER-02
    verification:
      - kind: e2e
        ref: "e2e/locks-never-strip.spec.ts n1, last step (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D6
    description: "A visitor with no board open reaches the pricing page from the footer and a .brd preview's lock window"
    requirement: SRV-03
    verification:
      - kind: e2e
        ref: "e2e/locks-never-strip.spec.ts n3 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D7
    description: "A shaper's own data is never locked: on the free plan Save board as file saves a file, Open a board file opens one, and Export my designs, Import my designs and Delete my account are there, enabled, without a padlock and open no lock window; the five files behind them import no lock part and never ask the lock rule"
    requirement: TIER-06
    verification:
      - kind: e2e
        ref: "e2e/locks-never-strip.spec.ts n4, n5 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "lib/entitlements/enforcement.test.ts"
        status: pass
    human_judgment: true
    rationale: "The suite is signed out, so a real export, a real import and a real account deletion are not played here; the founder runs an export and an import on his walk in plan 27-09"

duration: 36min
completed: 2026-12-25
---

# Phase 27 Plan 08: The tested list of locks, and the proof that no lock changes a board Summary

**One file now says where every feature's lock lives, a test holds the real code to it, and a browser test proves that a shaper whose plan ends keeps their whole board, their photo, their private boards and their own data.**

## The finding

**No lock was found that changes, strips or loses anything on a board.** The proof was written to fail if one did, was not softened, and passes on a computer and on an iPhone. Nothing in the app was edited by this plan: three new files, all of them a list or a test.

## Performance

- **Duration:** 36 min
- **Started:** 2026-12-25T22:35:19Z
- **Completed:** 2026-12-25T23:11:07Z
- **Tasks:** 2
- **Files created:** 3 (none modified)

## What a shaper sees

Nothing new. This plan adds no screen, button or word. With the plans switched off, or in the time before charging starts, the site is exactly as it is today. What it adds is the guarantee behind the locks the earlier plans built:

- **A board is never touched by a lock.** A shaper on EPIC who builds a board with a wing, channels, a custom rocker and a photo behind the outline, and whose plan then ends, still has that same board. Every padlocked button they press only opens its small window. The wing, the channels and the custom rocker can still be changed on FAIR, with no padlock on any of them.
- **A private board stays private.** When a plan ends, boards that were private are still private. The padlocked Make Private on a public board only explains.
- **A shaper's own data is never behind a padlock.** Save board as file, Open a board file, Export my designs, Import my designs and Delete my account work on FAIR.

## The list, as it ended up

### Four features only the page locks (`PAGE_ONLY_FEATURES`)

The server has nothing to refuse for these: the work happens in the browser, so the lock is a window in front of a button.

| Feature | Where its lock is |
|---|---|
| Full Sized printing (`full-size-printing`) | `components/template/export-preview-dialog.tsx`, `components/rails/view-full-sized-dialog.tsx` |
| The clean order form (`order-form-clean`) | `components/summary/use-order-form-sheet-input.ts` |
| Photo tracing (`photo-trace`) | `components/outline/photo-guide-button.tsx` |
| Opening a .brd as a board (`brd-open`) | `components/setup/brd-fit-dialog.tsx` |

### Eight features the server enforces (`SERVER_ENFORCED_FEATURES`)

A padlock is drawn in the page for these too, but the server is what refuses.

| Feature | Where the server enforces it |
|---|---|
| Private boards (`private-boards`) | `app/design/actions.ts` |
| Private by default (`private-by-default`) | `app/design/actions.ts`, `app/actions/account.ts` |
| The .brd file (`brd-export`) | `lib/pro-files/protocol.ts` |
| The One Long Sheet (`long-sheet`) | `lib/pro-files/protocol.ts` |
| The STEP file (`step-export`) | `lib/pro-files/protocol.ts` |
| The 3D .dxf (`dxf-export`) | `lib/pro-files/protocol.ts` |
| A shaper's brand on printouts (`branding`) | `lib/brand/brand-write.ts`, `lib/brand-server.ts` |
| The Shop logo (`shop-logo`) | `lib/shop-logo-server.ts` |

Every entry is where the plan said it would be. No feature was found named in a different file, so there is nothing to report there.

### Five files that are never locked (`NEVER_LOCKED_FILES`)

| File | The control it stands behind |
|---|---|
| `components/setup/board-file-download.ts` | Save board as file |
| `components/setup/open-board-file.tsx` | Open a board file |
| `components/account/your-data-page.tsx` | Export my designs and deleting an account |
| `components/account/import-designs-section.tsx` | Import my designs |
| `components/account/import-designs-view.tsx` | Import my designs |

None of the five imports a lock part or asks the lock rule, and the test fails if one ever does.

## Accomplishments

- **The list and its scan (Task 1).** `lib/entitlements/enforcement.ts` holds the three lists above. `lib/entitlements/enforcement.test.ts` (88 tests) reads the real files with their comments taken out and checks: the two feature lists hold all twelve features exactly once and share none; the page-only list is exactly the four that requirement SRV-03 names; each gate file really asks the lock rule about its feature; each server file really names its feature; and each never-locked file stays clear of the locks. Each detector is also tried on invented sources and on each real file with its gate removed, so a detector that cannot fail is caught.
- **The browser proof (Task 2).** `e2e/locks-never-strip.spec.ts` has five tests, each run on a computer and an iPhone:
  - **n1.** Builds the board that uses everything as EPIC, ends the plan in place, presses every padlocked control across all eight screens (the Camera, Print with the Full Sized Template, Print with the Paper Saver, Download PDF with the One Long Sheet, RAILS' View Full Sized Print, the three 3D exports and Add Your Logo), and compares the whole stored board before and after: equal. The photo is still drawn, no tab opened, no file saved, no Pro file was asked of the server, and the page was never reloaded. The plan comes back and the Camera opens its menu again. Then, on FAIR, the wing's Depth is moved, the channels go from 6 to 8, and the custom rocker window opens with its sliders live.
  - **n2.** On the practice rack, one board is put in the Shop and four stay private. The plan ends. Each private board's menu is opened and closed, the public board's padlocked Make Private is pressed and closed. No POST left the page, and the same four boards are private, also after a fresh load.
  - **n3.** A visitor with no board reaches the pricing page from the footer and a .brd preview's lock window.
  - **n4.** On FAIR, Save board as file saves the board's file and Open a board file opens one of the app's own board files as a board.
  - **n5.** On the Your data page, Export my designs, Import my designs and Delete my account are enabled, carry no padlock and open no lock window. The confirmation word is never typed and the final delete is never pressed.

## Task Commits

1. **Task 1: The list, and the scan that holds every gate to it** - `d36fb05d` (feat)
2. **Task 2: The browser proof that no lock ever changes a board** - `1c75175e` (test)

## Checks run

| Check | Result |
|---|---|
| `npx vitest run lib/entitlements/enforcement.test.ts` before the list existed | failed, as it should (the list could not be loaded) |
| `npx vitest run lib/entitlements/enforcement.test.ts` | 88 passed |
| `npx vitest run lib/entitlements --maxWorkers=2` | 15 files, 940 tests passed |
| `npx vitest run lib/entitlements components/locks lib/pricing lib/photo-isolation.test.ts --maxWorkers=2` | 21 files, 1,083 tests passed |
| The 14 other `*-source.test.ts` files | 14 files, 321 tests passed |
| `IS_WEBPACK_TEST=1 PW_PORT=3158 npx playwright test e2e/locks-never-strip.spec.ts --project=desktop --project=iphone --workers=1` | 10 passed (5 on each), exit 0, 4.5 min |
| `npx next typegen`, `npx tsc --noEmit` | exit 0 each |
| `npm run lint` | exit 0 (no errors; 3 warnings in two files this plan did not touch) |
| `grep -c PAGE_ONLY_FEATURES` / `SERVER_ENFORCED_FEATURES` in `enforcement.ts` | 3 / 2 |
| `git status --short -- components app lib e2e/interim.spec.ts playwright.config.ts playwright.prod.config.ts package.json package-lock.json` | prints nothing |

## Deviations from Plan

### What differed, and why

**1. The whole `npm test` was not run.** The plan's acceptance asks for it once at the end. The orchestrator's brief overrides that for this wave (two executors on one machine): run the plan's own files, `components/locks`, `lib/entitlements`, `lib/pricing` and every `*-source.test.ts`, and leave the whole suite to the orchestrator on the merged branch. All of those passed (1,404 tests in 35 files).

**2. The never-locked list is a record, not a bare list.** The plan asks for "an exported list". Each file is written with the control it stands behind, so a failure reads "Save board as file is locked" and not only a file path. The test still walks it as a list.

**3. The scan checks more than the plan's list of behaviours.** Added because each closes a way the list could go quietly wrong:
- It also runs backwards over `app/` and `components/`: a lock call about a page-only feature in a file the list does not name fails. Without it, a second gate could be added and never listed.
- A never-locked file fails if it imports `lib/entitlements/lock`, not only `components/locks`.
- For each real gate file and each real server file, the scan is shown to report it once its lock call or feature name is taken out.
- The lists are frozen, and the list file imports only the tier table.

**4. "The eight gate and server files" is eleven.** The plan's own wording counts eight. The list as built names five page files and six server files, because Full Sized printing has two gates and two server-enforced features have two files each. Nothing is missing; the plan's count was a round figure.

**5. The dev server was started by hand for the browser runs.** After the first run, the config's own server command was started on port 3158 so later runs could reuse it, as the brief allows. It was stopped at the end; nothing is left listening on the port.

### Auto-fixed Issues

Three mistakes in the new browser test itself, found on its first runs and fixed before the commit. None was a fault in the app.

**1. [Rule 1 - Bug] The mouse rested on a board's drawn place, not its slot.** On the practice rack a turned board pushes its neighbours a little off their places, so the fourth board started to turn and fell back. The test now rests on each board's own slot, the way `e2e/board-rack.spec.ts` does.

**2. [Rule 1 - Bug] The test looked for the custom rocker in the wrong place in the stored board.** It is kept as the blank's `rocker` with its changes; the first draft read a field that does not exist. The board itself was right.

**3. [Rule 1 - Bug] An unused import and an unused check** in the new spec, removed before the type check.

## TDD Gate Compliance

Task 1 is marked test-first, and the plan's own done line asks for one commit. The test was written first and seen to fail (the list file did not exist, so the test file could not load), then the list was written and the test passed. Both went into the one commit `d36fb05d`, so there is no separate `test(...)` commit before the `feat(...)` one in the log. This is the same reading plan 27-01 took.

## Known Stubs

None. The three files are a list and two tests; nothing is drawn from a placeholder.

## Threat Flags

None. No endpoint, sign-in path, file access or database change was added. The plan edits no gate and no server file.

## Not checked here

- **A real export, a real import and a real account deletion.** The suite is signed out with no database. The test holds that the three controls are there, enabled and unlocked; the founder runs an export and an import on his walk in plan 27-09.
- **A saved board in the real database.** "Private stays private" is played on the practice rack's stand-in boards, which keep their marks on the test server the way the real rack keeps them in the database. The server-side rule that a plan change never rewrites a saved board's private flag is the server tests' ground, not this file's.
- **The board "kept in the browser"** is the copy the browser keeps of the open board. It is written by the same writer a save uses, so it is the right thing to compare, but it is not a saved row.
- **Android and desktop Safari.** The plan asks for the computer and the iPhone only.

## Issues Encountered

- The session was summarised part-way through (it ran out of room), after Task 1 was committed and before a line of Task 2 was written. Nothing was lost: the work picked up from the commit and the notes.
- `e2e/brd-fit-preview.spec.ts` b10 on the iPhone profile is known to fail and is not this plan's; it was not run or edited.

## User Setup Required

None.

## Next Phase Readiness

- Plan 27-09 (the founder's walk) can rely on the list above when it checks each lock by hand, and should include one real export and one real import while signed in.
- Phase 28 (subscriptions): when a paid plan really ends, the same proof applies. Any new feature added to the tier table must be placed in one of the two lists, or `enforcement.test.ts` fails and says which.

## Self-Check: PASSED

The three files this plan made and this summary exist, and both task commits (`d36fb05d`, `1c75175e`) are in the branch's history.
