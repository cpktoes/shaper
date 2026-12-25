---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 03
subsystem: pricing
status: complete
tags: [pricing, tiers, footer, entitlements, vitest, playwright, webkit]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01: TIER_NAMES and TIER_PRICE_CENTS beside the tier table, PRICING_ROUTE, priceText, a first plain pricing page, signedIn on the server's hand-off, and the browser suite's asVisitor and asShaper"
provides:
  - "The full pricing page at PRICING_ROUTE: three cards with colour bands, the Monthly and Yearly switch, the tax line, three promises and the table Everything, side by side; not found unless the plans are switched on"
  - "lib/pricing/pricing-model.ts: buildPricingModel(), which works out every card bullet, saved-board count and table cell from the tier table"
  - "lib/pricing/pricing-copy.ts: every word of the page and the footer's link word, one file for the founder to mark up"
  - "lib/pricing/choose-plan.ts: choosePlan(tier, interval), the one function Phase 29 changes when checkout exists"
  - "components/pricing-footer-link.tsx: the footer's Pricing link, drawn only once charging has started"
  - "e2e/prod/pricing.spec.ts: proof on a production build that a site with the plans off has neither the page nor the link"
affects: [27-04, 27-05, 27-06, 27-07, 27-09, 29]

actuals:
  tokens: 22700   # chars/4 over the realized diff (about 90,600 characters of added and removed lines in 17 files)
  tasks: 3
  commits: 4      # three task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "The pricing page is worked out, never typed: moving a feature to another plan in the tier table moves its bullet and its ticks, with no word retyped"
    - "A small client component inside a server-drawn part (the footer's link) reads useEntitlements().live, so the part around it needs no 'use client'"
    - "A button in the accent colour is built on the shared button's default look, not its outline one, whose own dark-theme fill paints over the accent"
    - "A page's pictures are taken by its own spec, only when PRICING_PICTURES_DIR names a folder"

key-files:
  created:
    - lib/pricing/pricing-model.ts
    - lib/pricing/pricing-model.test.ts
    - lib/pricing/pricing-copy.test.ts
    - lib/pricing/choose-plan.ts
    - components/pricing/pricing-view.tsx
    - components/pricing/pricing-card.tsx
    - components/pricing/pricing-table.tsx
    - components/pricing/plan-button.tsx
    - components/pricing/pricing-source.test.ts
    - components/pricing-footer-link.tsx
    - e2e/pricing.spec.ts
    - e2e/prod/pricing.spec.ts
  modified:
    - lib/pricing/pricing-copy.ts
    - app/pricing/page.tsx
    - components/site-footer.tsx
    - components/site-footer.test.ts
    - lib/auth/open-access.test.ts

key-decisions:
  - "While the plans are off, the pricing address's tab now reads Page not found, exactly like an address that never existed (27-01 had left it reading the site's own name)"
  - "Payment isn't open yet. is drawn in room each card already keeps under its button, so nothing on the page moves when it appears"
  - "A feature a plan lacks is drawn as a short dash, as in the approved mock-up, and is spoken as Not included"
  - "The bands take the app's own theme colours in the dark themes too, so EPIC's band is near white there where the mock-up drew mint"

patterns-established:
  - "Words in pricing-copy.ts, facts in pricing-model.ts, drawing in components/pricing/: none of the three types a plan's name or a price"

requirements-completed: [BILL-01, TIER-01]

coverage:
  - id: D1
    description: "Three cards, FAIR, GOOD and EPIC, each with a colour band, across on a computer and stacked on a phone, then the full table with the price under each name"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/pricing.spec.ts p1, p2, p9 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "lib/pricing/pricing-model.test.ts"
        status: pass
    human_judgment: true
    rationale: "Compared with the approved mock-up by eye; the founder has not yet seen the built page"
  - id: D2
    description: "The Monthly and Yearly switch opens on Monthly; every figure comes from the tier table; the tax line sits under the cards"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/pricing.spec.ts p1, p7 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Start Designing goes to the home page; each Choose button says payment isn't open yet and does nothing else; a signed-in shaper sees Your plan on their own card alone"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/pricing.spec.ts p3, p4, p5 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The One Long Sheet's roll width reads in the shaper's own system on the card and in the table"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/pricing.spec.ts p6 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The footer reads Pricing, Terms, Privacy once charging has started and is exactly today's before that"
    requirement: BILL-01
    verification:
      - kind: unit
        ref: "components/site-footer.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pricing.spec.ts p10, p11; e2e/site-footer.spec.ts unedited (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D6
    description: "On a production build with the plans off the pricing address is not found, its tab says nothing of pricing, the footer has no link, and the founder's preview cookie changes none of it"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/prod/pricing.spec.ts ppp1, ppp2 (iphone, android, desktop)"
        status: pass
    human_judgment: false
  - id: D7
    description: "No plan name and no price is typed in any pricing file; both are read from the tier table"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "components/pricing/pricing-source.test.ts, lib/pricing/pricing-copy.test.ts"
        status: pass
    human_judgment: false

duration: about 1 hour 55 minutes
completed: 2026-12-25
---

# Phase 27 Plan 03: The Full Pricing Page and the Footer's Pricing Link Summary

**The pricing page from the approved mock-up is built: three colour-banded cards, a Monthly and Yearly switch and one full table, all worked out from the tier table, with a Pricing link in the footer. The live site shows none of it until the plans are switched on.**

## Performance

- **Duration:** about 1 hour 55 minutes, much of it waiting on a crowded machine
- **Started:** 2026-12-25T17:27:06Z
- **Completed:** 2026-12-25T19:21:00Z
- **Tasks:** 3 of 3
- **Files changed:** 17 (12 new, 5 edited), every one on the plan's own list

## What each person sees

### The live site today (the plans switched off), and the time before charging starts (interim)

Nothing new. The footer reads Terms and Privacy, as it does now. The pricing address answers as a page that is not there. One small change: its browser tab now reads "Page not found — Shaper Assistant", like any address that never existed.

### Anyone, once the plans are switched on

- The foot of every page reads Pricing, Terms, Privacy. No menu and no spot on the home page gets a link.
- The pricing page opens for anyone, signed in or not, with no board needed.
- **Three cards.** FAIR with a sand band, GOOD in the app's accent colour, EPIC in ink. Side by side on a computer, one under the other on a phone.
- **Monthly and Yearly.** The switch opens on Monthly: Free, $6 and $15 a month. Yearly shows $48 and $120 a year, with "$4 a month, paid once a year" and "$10 a month, paid once a year" under them, and "save a third" on the switch.
- **Under the cards:** "Prices in US dollars. Tax is added at checkout where it applies.", then three short promises: Cancel any time, Your boards stay yours, One board this year?
- **Everything, side by side.** One table of 18 rows in five groups (Designing, Saved boards, Printing, Files, Your brand), with each plan's price under its name. The prices follow the switch.
- **Start Designing** goes to the home page. **Choose GOOD** and **Choose EPIC** say "Payment isn't open yet." under themselves. Nothing moves and nothing else happens.
- The One Long Sheet is for a 24" plotter in Imperial and 610 mm in Metric.

### A signed-in shaper, once the plans are switched on

"Your plan" stands where the button was, on their own plan's card. If their plan can't be read at that moment, no card carries the mark.

## The four pictures

- Computer, light theme: `/private/tmp/claude-501/s/241440192481/scratchpad/a03-pics/desktop-light-monthly.png`
- Computer, dark theme: `/private/tmp/claude-501/s/241440192481/scratchpad/a03-pics/desktop-dark-monthly.png`
- Upright phone, Monthly: `/private/tmp/claude-501/s/241440192481/scratchpad/a03-pics/iphone-light-monthly.png`
- Upright phone, Yearly: `/private/tmp/claude-501/s/241440192481/scratchpad/a03-pics/iphone-light-yearly.png`

A fifth shows a GOOD shaper's phone with Choose EPIC pressed: `/private/tmp/claude-501/s/241440192481/scratchpad/a03-pics/iphone-your-plan-and-not-open.png`

These sit in a temporary folder that a restart can clear.

## Compared with the approved mock-up

The mock-up and the built page were laid side by side: computer light, computer dark, and phone light. The layout, bands, prices, bullets, buttons, promises and table match. Looking found three things the tests had missed, all fixed before the commit:

1. In the dark themes the two Choose buttons drew grey instead of the accent colour. A browser test now holds their colour in a light and a dark theme.
2. The line under the headline was smaller and darker than the mock-up's, with too much room above it.
3. The lines between table rows were as heavy as the lines under a group's name.

What still differs, on purpose:

- **EPIC's band in the dark themes** is near white. The mock-up drew it mint. The plan names the app's own ink colour, which is near white there.
- **FAIR's band in the dark themes** is a darker grey than the mock-up's, also the app's own colour.
- **The room under each card's button** is 28 dots, not 18, so "Payment isn't open yet." can appear without moving the page.
- **A few words follow the plan, not the mock-up:** "Save up to 3 boards, shown in the Shop", two longer promises ("You just can't save new ones past your plan's number." and "Your boards stay."), and "One Long Sheet, for a 24" plotter" in the table.
- **The cards stack below 820 dots**, the app's own line. The mock-up used 760. Its bottom bar and its other name ideas are not part of the page.

## Task Commits

1. **Task 1: the page's facts worked out from the tier table, and its words in one file** - `e19d4c32` (feat)
2. **Task 2: the page itself** - `fa61ac25` (feat)
3. **Task 3: the footer's link, and the proof on a production build** - `9474b23c` (feat)

## Checks run

| Check | Result |
|-------|--------|
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 warnings in test files this plan did not touch) |
| `lib/pricing`, `components/pricing`, `components/locks`, `lib/entitlements`, the footer's test, the open-access test, the provider's source test | 22 files, 963 tests, all passing |
| Every `*-source.test.ts` file in the repo | 15 files, 410 tests, all passing |
| `e2e/pricing.spec.ts` and `e2e/site-footer.spec.ts` (unedited) on desktop, iPhone and Android, one run on the finished pages | exit 0: 104 passed, 1 skipped by its own rule |
| `e2e/pricing.spec.ts` and `e2e/locks-tracer.spec.ts` on the three devices (Task 2) | exit 1: 55 passed, 1 skipped, 1 timed out; that one passes alone, see below |
| `npm run test:e2e:prod`, a real production build with the plans off | exit 0: 84 passed, 9 skipped by their own rules |
| `package.json`, `package-lock.json`, `lib/geometry`, both Playwright configs, `e2e/interim.spec.ts`, `e2e/site-footer.spec.ts` | unchanged |

The whole `npm test` was not run. It is left to the orchestrator, as the brief says.

Plan 27-02's coming names test was read. No file here types a plan's name or a price, or imports the Stripe price list.

## Deviations from Plan

### Timeouts on a crowded machine

Three executors shared this Mac, and its load ran from 40 to over 450. These failed on a time limit and passed when run again. None needed a code change.

- **`e2e/locks-tracer.spec.ts` t9, iPhone (27-01's test).** It failed twice, at two different steps: the tab for the PDF did not fill within 5 seconds, then the .brd preview did not open within 60. It passed alone on the third try. This plan does not touch that path.
- **`e2e/site-footer.spec.ts`, the FINS case, desktop.** The page did not load within 30 seconds. It passed alone, and again in the clean run.
- **Six checks in two source tests** (`switch-source`, `shop-source`) passed their 5-second limit. Both files pass when run again.

### Auto-fixed issues

**1. [Rule 1 - Bug, in this plan's own new code] The Choose buttons were grey in the dark themes**
- **Found during:** Task 2, comparing with the mock-up
- **Fix:** the buttons are built on the shared button's default look; test p9 holds the colour
- **Commit:** `fa61ac25`

**2. [Rule 1 - Bug, in this plan's own new test] Lint refused how the footer's test handed over its child**
- **Found during:** Task 3's last check, just after the commit
- **Fix:** the child is passed as an argument, and the fix was folded into the same local commit
- **Commit:** `9474b23c`

### Choices the plan left open, for the founder to see

- **The tab's title when the plans are off.** 27-01 left this open; the two not-found tabs now read alike.
- **A dash for "not included".** The plan says an empty cell. The approved mock-up draws a short dash, so the page does too, and a screen reader says "Not included".
- **Private boards on EPIC read "All"** in the table, as in the mock-up. The number behind it is the plan's 100.

No file outside the plan's `files_modified` list was edited.

## Found, and not fixed because the files belong to 27-01

- **See Plans and Sign Up probably draw grey in the dark themes.** Both buttons (`components/locks/plan-lock-dialog.tsx` and `components/locks/print-account-dialog.tsx`) are built the way this page's Choose buttons were before the fix. This comes from reading the code; no picture was taken. The fix is small: build them on the shared button's default look, as `components/pricing/plan-button.tsx` now does.
- **One comment is out of date.** `e2e/locks-tracer.spec.ts` says the pricing address's tab reads the site's own name when the plans are off. It now reads "Page not found". The test itself still passes.

## TDD Gate Compliance

Task 1's tests and Task 3's footer test were seen failing before their code. The brief orders one commit per task, so there are no separate `test(...)` commits before the `feat(...)` ones.

## Known Stubs

**The two Choose buttons do not take payment.** They say "Payment isn't open yet." by design (`lib/pricing/choose-plan.ts`). Phase 29 changes that one function when checkout exists. No shaper can reach the page before the plans are switched on.

## Threat Flags

None. The one open address is in the plan's threat model, and the page sends nothing to the server.

## Not checked here

- The founder has not seen the built page. The words are his to mark up in `lib/pricing/pricing-copy.ts`.
- A real iPhone. The phone checks ran in Playwright's iPhone (Safari's engine) and Android emulations, upright and sideways.
- A real signed-in account. "Your plan" was proven with the suite's stand-in shapers; the walk in plan 27-09 covers a real one.

## User Setup Required

None. No setting, key or database change.

## Next Phase Readiness

- Every lock window's See Plans button now lands on the full page.
- Phase 29 swaps `choosePlan(tier, interval)`; both buttons already pass it the plan and Monthly or Yearly.

## Self-Check: PASSED

- All 12 new files and this summary exist on disk.
- Commits `e19d4c32`, `fa61ac25` and `9474b23c` are in `git log`.
- `git diff --name-only` from the plan's base lists the plan's own 17 files.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*
