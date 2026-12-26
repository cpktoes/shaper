---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 13
subsystem: print-sheets
status: complete
tags: [tiers, order-form, pdf, pricing, vitest, playwright]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-04's three foot readings (now one), 27-03's pricing model and words, 27-08's list of page-only locks, 27-09's words page and its test"
  - phase: 19-premium-branding
    provides: "the Made with credit and the free sheet's golden record"
provides:
  - "One foot on every order form page: Made with www.ShaperAssistant.com, Page N of M"
  - "pageMarkItems takes no credit; a sheet's input carries nothing about a plan"
  - "The Order form row of the pricing table: a tick below the plan with branding, the word Your Brand on it"
  - "Eleven features in the tier table and three page-only locks (the clean order form has gone)"
affects: [28, 29]

actuals:
  tokens: 10600   # chars/4 over the added and removed lines (about 42,500 characters in 24 files)
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "A golden record is kept and the one new item is set aside before comparing, instead of recording it again"

key-files:
  created: []
  modified:
    - components/print-sheets/order-form-words.ts
    - components/print-sheets/order-form-page-2.ts
    - components/summary/use-order-form-sheet-input.ts
    - lib/entitlements/tier-table.ts
    - lib/entitlements/enforcement.ts
    - lib/pricing/pricing-copy.ts
    - lib/pricing/pricing-model.ts

key-decisions:
  - "The free sheet's Phase 19 record was not recorded again: the test checks each page has exactly one Made with, sets it aside, and holds the rest to the old record"

requirements-completed: [TIER-03, TIER-04, BILL-01]  # copied from the plan; TIER-04 was built in 27-04 to 27-07

coverage:
  - id: D1
    description: "Every page of every order form reads Made with www.ShaperAssistant.com, Page N of M, on screen and in the PDF, for a visitor and on every plan, with or without a logo, whatever the switch says"
    requirement: TIER-03
    verification:
      - kind: unit
        ref: "components/print-sheets/order-form-foot.test.ts, order-form-branded-sheet.test.ts, phase19-free-sheet-golden.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/locks-paper.spec.ts p1 to p5, e2e/brand-summary.spec.ts (desktop, iphone)"
        status: pass
      - kind: manual_procedural
        ref: "a FAIR shaper's six-page PDF printed from the running app; page 1 and the Reading the Tables foot looked at"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every title prints whole and clear of the line, as the last of 2 to 9 pages, in both systems; one link a page"
    requirement: TIER-03
    verification:
      - kind: unit
        ref: "components/print-sheets/order-form-foot.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The pricing table's Order form row reads tick, tick, Your Brand; FAIR's card says Overview Sheet and order form; GOOD's card has no order form bullet"
    requirement: BILL-01
    verification:
      - kind: unit
        ref: "lib/pricing/pricing-model.test.ts, components/locks/phase27-words.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pricing.spec.ts (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D4
    description: "No code asks for the clean order form"
    requirement: TIER-04
    verification:
      - kind: unit
        ref: "lib/entitlements/*.test.ts, components/locks/lock-copy.test.ts"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-12-26
---

# Phase 27 Plan 13: One Order Form Foot and the Pricing Row Summary

**Every order form, for everyone, now ends "Made with www.ShaperAssistant.com · Page 1 of 2". The pricing table's Order form row reads tick, tick, "Your Brand".**

## Performance

- **Duration:** about 45 minutes, most of it browser tests
- **Started:** about 2026-12-26T17:18Z
- **Completed:** 2026-12-26T18:00Z
- **Tasks:** 2 of 2
- **Files changed:** 24

## What each person sees

- **The order form.** The foot is the same for a visitor, FAIR, GOOD and EPIC, with or without a logo. **It does not wait for charging:** once this is pushed, the live site prints it too. "Designed with Shaper Assistant" is printed nowhere.
- **The logo box is unchanged.** EPIC's own logo prints there; everyone else's sheet keeps ours.
- **Titles print whole again.** "Bottom Contours · Layout Marks" and "Bottom Contours · Reading the Tables" are no longer shortened. The longest, Reading the Tables, has about 26 mm of white before the line.
- **The pricing page.** Order form reads tick, tick, "Your Brand". On the narrowest phone "Your Brand" takes two lines inside its cell. FAIR's card says "Overview Sheet and order form". GOOD's card has four bullets, none about the order form.
- **The Overview Sheet, the templates and the One Long Sheet** were not touched, nor were their tests.

## Pictures

In a temporary folder that goes when it is cleared:

- FAIR's page 1, from the PDF: `/private/tmp/claude-501/s/241440192481/scratchpad/a13-fair-p1.png`
- The Reading the Tables foot: `/private/tmp/claude-501/s/241440192481/scratchpad/a13-reading-the-tables-foot.png`
- The pricing table on a computer: `/private/tmp/claude-501/s/241440192481/scratchpad/a13-pricing-desktop.png`
- The pricing table on a phone 360 dots wide: `/private/tmp/claude-501/s/241440192481/scratchpad/a13-table-iphone.png`

## Task Commits

1. **Task 1: one foot** - `48743770` (feat)
2. **Task 2: the pricing row, the cards and the tier table** - `8280b0ca` (feat)

## A page already open when this goes live

A browser may still hold the old list of what a plan includes, with the removed feature's name on it. That does no harm. `components/entitlements-provider.tsx` puts the names in a set and only answers questions about the ones it is asked for, and nothing asks for that one now. This was read in the code; no test was added for it.

## Checks run

| Check | Result |
|-------|--------|
| `npx tsc --noEmit`, eslint on the touched files | clean |
| `components/print-sheets`, `components/summary` (after Task 1) | 1,412 passed |
| `lib/entitlements`, `lib/pricing`, `components/pricing`, `components/locks`, the provider's source test | 1,104 passed |
| `locks-paper`, `brand-summary`, `summary-logo` (desktop, iPhone) | 53 passed, 9 skipped by their own rules |
| `summary-bottom-page` (desktop) | 24 passed |
| `pricing` (desktop, iPhone) | 21 passed, 3 skipped by their own rules |

Not run here: the whole `npm test`, the whole browser suite, the production-build suite, and Android.

## Deviations from Plan

**1. One test file outside the plan's list by name.** `e2e/brand-summary.spec.ts` held a free sheet to having no credit. It is one of "the tests that pin the old foot" and now expects the credit.

**2. The free sheet's old record is kept.** It pins every page of eight boards by a fingerprint. Rather than record it again, the test checks for exactly one "Made with" a page, sets it aside, and compares the rest with the old record. So it also proves that nothing but the foot moved.

**3. The words page has two new notes** above its tables, one on the foot and one on the pricing row, because the founder reads that page. Its opening line still says no shaper sees any of the words yet; the new note says the foot is the exception once pushed.

**4. Between the two commits one check is red.** After Task 1 alone, the list of page-only locks still names a lock that has gone (`lib/entitlements/enforcement.test.ts`). Task 2 removes it, as the plan orders the work.

## TDD Gate Compliance

Both tasks' tests were written before their code. Task 1's were seen failing (175 of 332). Task 2's were not run red on their own; only the type check was seen failing on them. The brief orders one commit per task, so there is no separate `test(...)` commit.

## Known Stubs

None.

## Threat Flags

None. One page-only lock fewer.

## User Setup Required

None.

## Self-Check: PASSED

- Commits `48743770` and `8280b0ca` are in `git log`; the working tree was clean before this file.
- A search of `app`, `components`, `lib` and `e2e` for "Designed with Shaper Assistant" and `order-form-clean` finds nothing.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-26*
