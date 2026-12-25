---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 10
subsystem: ui
status: complete
tags: [pricing, themes, locks, dialog, vitest, playwright, webkit]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01: the two lock windows and their browser spec; 27-03: the pricing page, its cards and their bands"
provides:
  - "app/globals.css: --surf-tier-free/low/high-band and -ink, set by every theme block and the print block, with their Tailwind colours"
  - "components/ui/dialog.tsx: DialogContent's optional overlay prop; left out, a window's ground is what it always was"
  - "components/locks/plan-lock-dialog.tsx: LOCK_OVERLAY and LOCK_EDGE, worn by both lock windows"
affects: [27-08, 27-09]

actuals:
  tokens: 9000   # chars/4 over the realized diff (36,200 characters of diff in 10 files)
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "A theme colour that is new gets its own ramp value; one that equals a colour the theme already has points at that ramp, so nothing is typed twice"
    - "A window opened inside another asks for a ground of its own with overlay={{ forceRender: true, className }}; Base UI draws none for a nested window unless asked"

key-files:
  created: []
  modified:
    - app/globals.css
    - lib/theme.test.ts
    - components/pricing/pricing-card.tsx
    - components/pricing/pricing-source.test.ts
    - components/ui/dialog.tsx
    - components/locks/plan-lock-dialog.tsx
    - components/locks/print-account-dialog.tsx
    - components/locks/locks-source.test.ts
    - e2e/pricing.spec.ts
    - e2e/locks-tracer.spec.ts

key-decisions:
  - "The ground behind a lock window is black at half strength, as in the approved mock-up, over the shared window's own soft blur"
  - "The lock windows' edge is the stronger line colour in all four themes, not only the dark two; their old border colour had no border to colour, so the only edge was a very faint ring"
  - "Printing the pricing page uses Daylight's bands whatever theme is on the screen, like every other colour on paper"

requirements-completed: [TIER-01, BILL-01, BILL-07]  # copied from the plan; this plan adjusts how they look

coverage:
  - id: D1
    description: "Each plan's band and letters are the founder's colours in all four themes, and in the two themes a device's own setting picks; Daylight and Chalk are as they were"
    requirement: BILL-01
    verification:
      - kind: unit
        ref: "lib/theme.test.ts#the pricing page's plan bands (values in every block, contrast 4.5 or better on all twelve)"
        status: pass
      - kind: e2e
        ref: "e2e/pricing.spec.ts p9 (desktop, iphone)"
        status: pass
    human_judgment: true
    rationale: "Judged by eye: the Phosphor shades are a reading of his words, shown to him as option A"
  - id: D2
    description: "See Plans and Sign Up are the accent colour in every theme, never grey"
    requirement: BILL-07
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t10 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A lock window over another window dims it and has an edge that can be seen; a press on the dimmed ground closes the lock window alone"
    requirement: BILL-07
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t1, t5, t6, t11 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "components/locks/locks-source.test.ts#a lock window stands clear of what is under it"
        status: pass
    human_judgment: true
    rationale: "Judged by eye: how strong the dimming should be is the founder's call"

duration: 30min
completed: 2026-12-25
---

# Phase 27 Plan 10: Band Colours, Accent Buttons and a Dimmed Ground Summary

**EPIC's band is the warmer sand in Slate, Phosphor's three bands stand well apart, the lock windows' main buttons are the accent colour in every theme, and a lock window opened over another window now dims it.**

## Performance

- **Duration:** about 30 minutes
- **Started:** 2026-12-25T22:34:27Z
- **Tasks:** 2 of 2
- **Files changed:** 10, every one on the plan's own list

## What changed on the screen

- **Slate:** EPIC's band is `#d2b887` with dark letters. FAIR and GOOD are as before.
- **Phosphor:** FAIR's band is `#142414`, just off the background. EPIC's is `#6dff6d` with dark letters. GOOD keeps the accent green.
- **Daylight and Chalk:** exactly as before.
- **See Plans and Sign Up:** both really did draw grey in Slate and Phosphor (measured before the change). Sign Up's dark letters could hardly be read in Phosphor. Both are now the accent.
- **A lock window over another window:** the window beneath goes dark and steps back, and the lock window has a clear thin edge. A press on the dark part closes the lock window alone.
- **The live site:** nothing changes. The pricing page and the lock windows exist only once the plans are switched on, and no other window asks for the new dimming.

Contrast of the letters on each band (4.5 is the bar): Daylight 10.5, 7.2, 14.5; Chalk 10.5, 5.4, 14.5; Slate 15.0, 7.7, 9.6; Phosphor 7.8, 6.3, 15.5. None was below the bar.

## Task Commits

1. **Task 1: the bands wear the founder's colours in Slate and Phosphor** - `2c6248cf`
2. **Task 2: See Plans and Sign Up keep the accent colour, and a lock window stands clear of what is under it** - `ef22ccf0`

## The pictures

Every one was looked at. The pricing page, whole, by the month (the same names ending `-yearly.png` are there too):

- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-slate-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-slate-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-phosphor-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-phosphor-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-daylight-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-daylight-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-chalk-monthly.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-chalk-monthly.png`

The lock window over Print Template:

- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-daylight-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-daylight-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-slate-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-slate-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-phosphor-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-phosphor-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-chalk-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-chalk-lock-over-print-template.png`

"Printing is free with an account" over Print Template:

- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-daylight-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-daylight-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-slate-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-slate-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-phosphor-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-phosphor-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-chalk-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-chalk-account-over-print-template.png`

Before this plan, for comparison:

- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-before/desktop-slate-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-before/desktop-slate-account-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-before/desktop-phosphor-lock-over-print-template.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-before/desktop-phosphor-account-over-print-template.png`

Not fixed, see below, the sign-in card over a lock window:

- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/desktop-slate-sign-in-card-over-lock.png`
- `/private/tmp/claude-501/s/241440192481/scratchpad/a10-after/iphone-phosphor-sign-in-card-over-lock.png`

## Checks

- Unit tests: `lib/theme.test.ts`, `components/pricing`, `components/locks`, `lib/entitlements`, `lib/pricing`: 1,045 passed. Every `*-source.test.ts` with the locks, entitlements and shared parts: 1,285 passed (the two runs overlap).
- Browser tests on a computer and an iPhone: `pricing` 23 passed and 1 skipped by design (a finger-size check that is only for phones), `locks-tracer` 22 passed, `locks-template`, `locks-account` and `interim` 50 passed. `interim.spec.ts` was not edited.
- Type check and lint both exit 0. The whole `npm test` was not run here, as ruled.

## Deviations from Plan

None in what was built. Two notes:

- The lock windows' edge uses the stronger line colour, the plan's "if still hard to see" step, because on Phosphor and Slate dimming alone leaves near black on near black. It is a ring outside the window, so the window's size did not move.
- The stale comment near the pricing 404 test now says the tab carries the not-found page's own title.

## Found and left alone

1. **The sign-in card over a lock window has the same fault.** It opens on top of the lock window with no dimming between them and a faint edge. It is a shared card, and the plan allows only the two lock windows to change. The pictures show it without its form, which never loads under the test keys; with the form in it, the card is taller and covers more.
2. **Two other main buttons are built the same way and so should draw grey in Slate and Phosphor too:** Open as a Board on the .brd preview (`components/setup/brd-fit-dialog.tsx`) and the main button on the Shop's preview (`components/shop/shop-preview-dialog.tsx`). Both are on the live site today. This was read from the code, not measured. The fix is one word on each.

## Known Stubs

None.

## Threat Flags

None - no new attack surface.

## User Setup Required

None.

## Self-Check: PASSED

The ten files and both commits exist, and every picture listed above is on disk.
