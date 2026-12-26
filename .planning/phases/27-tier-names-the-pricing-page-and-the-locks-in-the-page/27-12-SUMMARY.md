---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 12
subsystem: ui
status: complete
tags: [locks, copy, sign-in, dialog, base-ui, webkit, vitest, playwright]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01: the two lock windows and the sign-in card inside them; 27-09: the words page, the walk list and the phone spec; 27-10: LOCK_OVERLAY, LOCK_EDGE and DialogContent's optional overlay"
provides:
  - "LOCK_COPY.visitor.signInHeading and LOCK_COPY.lockedRailCaption: the founder's two wordings"
  - "SignInDialog takes an optional overWindow (ground and edge) and an optional refreshOnSignIn; only the two lock windows pass them"
  - "components/locks/plan-lock-dialog.tsx: CARD_OVER_LOCK, the card's look over a lock window"
affects: [28, 32]

actuals:
  tokens: 4900   # chars/4 over the realized diff (19,700 characters of added and removed lines in 13 files)
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "A shared dialog that must look different for some openers takes one optional prop, and a source test names the only files that pass it"

key-files:
  created: []
  modified:
    - components/auth/sign-in-dialog.tsx
    - components/locks/lock-copy.ts
    - components/locks/plan-lock-dialog.tsx
    - components/locks/print-account-dialog.tsx
    - components/locks/locks-source.test.ts
    - components/locks/lock-copy.test.ts
    - components/locks/phase27-words.test.ts
    - components/rails/view-full-sized-dialog.tsx
    - components/rails/view-full-sized-dialog.test.ts
    - e2e/locks-tracer.spec.ts
    - e2e/locks-phone.spec.ts
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md
    - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WALK.md

key-decisions:
  - "The card's ground over a lock window is black at a quarter, half the lock windows' own: at half strength the small window under the card was nearly lost in Slate"
  - "The page is read again on the card's self-close only for the two lock windows (code review IN-04); every other opener behaves as before"

requirements-completed: [TIER-03, BILL-01]

coverage:
  - id: D1
    description: "The card opened from 'Already have a plan? Sign in' is headed 'Sign in to use your plan'"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/locks-phone.spec.ts ph10 (iphone, android, three sizes)"
        status: pass
      - kind: unit
        ref: "components/locks/lock-copy.test.ts, components/locks/phase27-words.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "RAILS' View Full Sized on a phone says only 'Shown smaller than actual size.' while Print is padlocked, and the whole sentence with the plans off, at interim and as GOOD"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/locks-phone.spec.ts ph11 (iphone, android); e2e/phone-rails.spec.ts, unedited"
        status: pass
      - kind: unit
        ref: "components/rails/view-full-sized-dialog.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The sign-in card over a lock window or the print window dims it and wears its edge; Escape, a press on the ground and the close button close the card alone, with focus back on what opened it"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t12 (desktop, iphone)"
        status: pass
    human_judgment: true
    rationale: "How dark the page behind may go is judged by eye, and the suite's fake keys never load the card's own form"
  - id: D4
    description: "Every other opener of the sign-in card is unchanged"
    requirement: TIER-03
    verification:
      - kind: unit
        ref: "components/locks/locks-source.test.ts#a lock window stands clear of what is under it"
        status: pass
      - kind: e2e
        ref: "e2e/board-name-band.spec.ts, unedited (see the gate: e1 failed on time under load and passed re-run alone)"
        status: pass
    human_judgment: false
  - id: D5
    description: "If the page's signed-in answer is behind Clerk's, the card's self-close reads the page again"
    verification:
      - kind: unit
        ref: "components/locks/locks-source.test.ts (source check only)"
        status: pass
    human_judgment: true
    rationale: "Read, not played: the suite's fake keys cannot sign anyone in"

duration: 84min
completed: 2026-12-26
---

# Phase 27 Plan 12: The Founder's Two Wordings and a Card That Stands Clear Summary

**The sign-in card from a lock window now says "Sign in to use your plan", a phone no longer tells anyone to tap a padlocked Print, and the card dims the small window under it and wears a visible edge in all four themes.**

## Performance

- **Duration:** about 84 minutes
- **Started:** 2026-12-26T02:42:10Z
- **Tasks:** 2 of 2
- **Files changed:** 13, every one on the plan's own list

## What changed on the screen

- **The sign-in card after "Already have a plan? Sign in"** is headed "Sign in to use your plan".
- **RAILS, View Full Sized, on an upright phone, as FAIR or a visitor:** "Shown smaller than actual size." As GOOD or EPIC, with the plans off and at interim, the whole sentence as before.
- **The sign-in card over a lock window or the print window:** the small window goes darker and the card has a clear edge. Closing the card puts you back on the button you pressed.
- **A stale page:** if the page has not caught up with a sign-in, pressing Sign In on a lock window now reads the page again, so the card cannot flash shut on every press until a reload. This was read from the code and not played.
- **The live site:** nothing changes. The lock windows exist only once the plans are switched on, and no other opener of the card passes anything new.

## Task Commits

1. **Task 1: the two wordings, and the page of words that holds them** - `927f1721`
2. **Task 2: the sign-in card stands clear of the window under it** (with the code review's IN-04) - `e89a4282`

## The pictures

Each shows the card over a small window that is itself over Print Template. All 16 "after" pictures were taken on the final look. They were opened by eye on a sample, and the run read three grounds (0.1, 0.5, 0.25) and the theme's own edge colour on every one.

Folder before: `/private/tmp/claude-501/s/241440192481/scratchpad/a12-before/` (Daylight, Slate, Phosphor):

- `desktop-{daylight,slate,phosphor}-card-over-{lock,account}.png`
- `iphone-{daylight,slate,phosphor}-card-over-{lock,account}.png`

Folder after: `/private/tmp/claude-501/s/241440192481/scratchpad/a12-after/` (the same names, plus Chalk):

- `desktop-{daylight,chalk,slate,phosphor}-card-over-{lock,account}.png`
- `iphone-{daylight,chalk,slate,phosphor}-card-over-{lock,account}.png`

The first try, with the card's ground as dark as the lock window's, is in `/private/tmp/claude-501/s/241440192481/scratchpad/a12-try-black50/`.

**Worth a look:** in Slate and Phosphor the page behind is very dark, because those themes are near black and the lock window's own half-black ground (plan 27-10) already takes most of it. The card adds a little. If it should be lighter still, it is one number in `CARD_OVER_LOCK`.

## Gates, as they came out

| Gate | Exit | Result |
|---|---|---|
| `npx next typegen` | 0 | |
| `npx tsc --noEmit` | 0 | |
| `npm run lint` | 0 | 0 errors, 3 warnings in two test files the phase did not touch |
| Task 1 unit (`components/locks`, `components/rails`, `names-source`) | 0 | 266 passed |
| Task 1 browser (`locks-phone`, `phone-rails`; iphone, android) | 0 | 89 passed, 19 skipped |
| Task 2 unit (`components/locks`, `components/auth`) | 0 | 122 passed |
| Task 2 browser (`locks-tracer`, `locks-account`, `board-name-band`, `interim`; desktop, iphone) | **1** | 64 passed, 11 skipped, **1 failed**: `board-name-band` e1 on desktop |
| `board-name-band` alone, fresh server, both profiles | **1** | 12 passed, 11 skipped, **1 failed**: e1 again |
| `board-name-band` alone, desktop, screens built first (load average 52) | **1** | 7 passed, 4 skipped, **1 failed**: e1 again |
| e1 alone with `--timeout=240000` | 0 | passed in 49.6 s |
| `board-name-band` alone, desktop, normal limit (load average about 11) | 0 | 8 passed, 4 skipped, e1 among them |

**e1's failures.** Each was "Test timeout of 30000ms exceeded" while waiting for the next design screen, on a different screen each time. The test walks six screens and renames a board inside 30 seconds; with the machine's load between 20 and 50 on 8 cores a single screen took up to 36 seconds to build. It passed with the normal limit once the load fell. The spec is unedited.

The whole `npm test` was not run, as the plan rules.

## Deviations from Plan

### Added during the plan

**1. [Code review IN-04, sent by the orchestrator] The card's self-close reads the page again for the lock windows**
- **Issue:** the windows read "signed in" from the server's answer on the page, the card from Clerk. With a stale page, Sign In would flash shut on every press.
- **Fix:** an opt-in `refreshOnSignIn`, passed by the two lock windows only, following the Shop preview's guard
- **Files:** `components/auth/sign-in-dialog.tsx`, the two lock windows, `components/locks/locks-source.test.ts`
- **Commit:** `e89a4282`
- **Proof:** a source test. No browser test, since nobody can sign in under the suite's fake keys.

### Choices within the plan

- **The card's ground is lighter than the lock windows'** (a quarter black, not half), as the plan allows. The windows pass `CARD_OVER_LOCK`, built from `LOCK_OVERLAY` and `LOCK_EDGE`.
- **The lock window's "Sign in" text button has a tab index**, following plan 27-09's finding that Safari gives focus back only to a button that has one. It was added up front; I did not run the test without it.
- **The short caption lives in `lock-copy.ts`** with the other lock words. The whole sentence stays written in the view, letter for letter.
- **The words page** had seven open questions; the two settled ones are gone and five remain, renumbered.

## Known Stubs

None.

## Threat Flags

None - no new attack surface. T-27-12-01 (the card is shared by every sign-in) is held: both new props are optional and a source test names the only files that pass them.

## User Setup Required

None.

## Self-Check: PASSED

The 13 changed files, this summary, both task commits, the 12 "before" and 16 "after" pictures are all present.
