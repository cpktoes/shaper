---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 12
subsystem: payments
tags: [stripe, failed-card, strip, design-pages, board-rack, billing-portal, playwright, vitest]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-05: openPortal(page, returnTo), planViewOf and planLastDayText, and the strip's words in BILLING_COPY.cardFailedStrip; plan 29-11: the stand-in for Stripe and its card-failed choice"
  - phase: 28-saved-board-limits
    provides: "the full-rack strip, whose place, height, cross and never-printed rule this strip copies"
  - phase: 27-turn-on-pro
    provides: "resolveEntitlements, the go-live switch and paidStanding (14 days from the first failure)"
provides:
  - "resolveCardFailedNotice(): for the caller's own account, the instant the plan stops and the plan's name while a card is failing, or null; remembered for the request"
  - "CardFailedStrip: the thin strip on every design page and above the Board Rack, with Fix Card and a cross"
  - "shouldShowCardFailedStrip and its dismissal, kept for one browser tab's visit"
affects: ["29-09 the sitting with real Stripe (a really failed card, signed in)", "phase 30 founders"]

# Actuals (#2632): chars/4 over the realized diff (47,753 characters of added and removed lines across 8 files; this summary is not counted)
actuals:
  tokens: 11938
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A strip whose sentence holds a day draws only once the page is awake in the browser, so it never shows another time zone's day first"
    - "On the home page a strip is mounted beside SetupScreen in its own Suspense boundary, outside the rack's scroller, so the rack never waits on it"

key-files:
  created:
    - lib/billing/card-failed-server.ts
    - lib/billing/card-failed-server.test.ts
    - components/design/card-failed-strip.tsx
    - e2e/card-failed-strip.spec.ts
  modified:
    - lib/models/banner-dismissal.ts
    - lib/models/banner-dismissal.test.ts
    - app/design/layout.tsx
    - app/page.tsx

key-decisions:
  - "The strip shows exactly where Your plan shows a failed card, with the same day and name: both ask the same rule (paidStanding), and a test compares the two"
  - "Fix Card goes the way Update Card goes: the front page of Stripe's manage page, never straight to a new-card form"
  - "The strip is mounted in app/page.tsx, not in components/setup/setup-screen.tsx, so it stands above the rack's scroller as it stands above the drawing"
  - "On phones under about 412 dots wide the sentence is drawn slightly smaller (12 to 14 dots) so it takes two lines and never three"

patterns-established:
  - "asShaper(page, 'low') then billingStandIn(page, 'card-failed') plays a failed card on any page"

requirements-completed: [BILL-06]

coverage:
  - id: D1
    description: "A shaper whose card failed sees the day to fix it by and the plan it keeps, on the design pages and above the rack, over nothing"
    requirement: BILL-06
    verification:
      - kind: unit
        ref: "lib/billing/card-failed-server.test.ts (the same day and name as Your plan)"
        status: pass
      - kind: e2e
        ref: "e2e/card-failed-strip.spec.ts cf1, cf8, cf9 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D2
    description: "Nobody else sees it: day 14 on, a paid-up, cancelled or stopped plan, the free plan, a plan that can't be read, a visitor, and the go-live switch off or at interim"
    requirement: BILL-06
    verification:
      - kind: unit
        ref: "lib/billing/card-failed-server.test.ts (day 13 and day 14, no first-failure time, unreadable, free, visitor, a production build)"
        status: pass
      - kind: e2e
        ref: "e2e/card-failed-strip.spec.ts cf5, cf6 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D3
    description: "Fix Card opens Stripe's page once however fast it is pressed, and comes back to the page it was pressed on; a press that goes nowhere says why"
    requirement: BILL-06
    verification:
      - kind: e2e
        ref: "e2e/card-failed-strip.spec.ts cf2, cf4 on desktop, iphone and android (the stand-in for Stripe)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The cross puts it away for the visit, on every page and after a reload; it is back in a new tab; it is never printed"
    requirement: BILL-06
    verification:
      - kind: unit
        ref: "lib/models/banner-dismissal.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/card-failed-strip.spec.ts cf3, cf7 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D5
    description: "The strip with a real signed-in account and a card that really failed at Stripe"
    requirement: BILL-06
    verification:
      - kind: manual
        ref: "the sitting with real Stripe (plan 29-09); the browser tests are signed out and use the stand-in"
        status: pending
    human_judgment: true

# Metrics
duration: 57min
completed: 2026-12-28
---

# Phase 29 Plan 12: The strip that says a card failed Summary

**A shaper whose card failed now sees one thin line above their drawing and above the Board Rack, with the day to fix it by, a Fix Card button to Stripe's page, and a cross to put it away.**

## Four things to read first

1. **`components/setup/setup-screen.tsx` was not changed**, though the plan lists it. The strip is placed in `app/page.tsx` instead, above the rack's scroller, so it does not scroll away with the boards.
2. **On a narrow phone the sentence is drawn a little smaller.** At the app's ordinary size it took three lines on a 360-dot phone. It now takes two, at 12 to 14 dots depending on the width.
3. **Fix Card lands on the front page of Stripe's manage page**, as ruled. Your plan tells the shaper what to press there ("open your plan, then press Change payment method"); the strip has no room to. See "Words to settle".
4. **One browser run failed and passed when run again.** Three cases of the older `phone-chrome.spec.ts` could not load a page in 15 seconds on the iPhone, because this Mac's battery ran down and it slept from 17:35 to 17:55, in the middle of the run (its own power log says so). The same file, run again whole and alone, passed 20 of 20.

## Performance

- **Duration:** 57 minutes on the clock, 20 of them with the Mac asleep
- **Started:** 2026-12-29T00:06:18Z
- **Completed:** 2026-12-28 (local time)
- **Tasks:** 2
- **Files changed:** 8 (4 new, 4 edited), 914 lines added, 7 removed

## What a shaper sees

- **Card failed, days 0 to 13:** under the top bar, "Your card didn't go through. Fix it by Jan 9, 2027 to keep your ... plan.", then Fix Card and a cross. It is on all eight design pages and above the rack.
- **Fix Card:** dims, then Stripe's own page opens. The way back is the page it was pressed on, and with the card mended the strip is gone.
- **If the press can't go anywhere** (payment is switched off, the plan has just ended, signed out, or something went wrong), the sentence is replaced by the same plain words Your plan uses, and the button works again.
- **The cross:** puts it away on every page until the next visit. A new tab counts as a new visit.
- **From day 14:** no strip. The plan has stopped, and Your plan carries on from there.
- **Everyone else**, and everyone while charging is off or at interim: nothing new.
- **On paper:** never.
- **On a phone:** two lines upright, one line on its side, with Fix Card and the cross at full touch size. The drawing moves down by the strip's height and is never covered.

## What was built

- `lib/billing/card-failed-server.ts` answers one question for the signed-in account: is the card failing, by when, and on which plan. It never asks Stripe, writes nothing, reads the account's record at most once, and only for a shaper on a paid plan. If the record can't be read there is no strip and the page still opens.
- `components/design/card-failed-strip.tsx` draws the strip in the full-rack strip's pattern. It draws once the page is awake in the browser, so the day is always the shaper's own and a strip already put away never flashes up.
- `lib/models/banner-dismissal.ts` remembers the cross for the visit, beside the other strips.
- `app/design/layout.tsx` and `app/page.tsx` place it.

## Task Commits

1. **Task 1: the app can tell whether this shaper's card failed, and by which day to fix it** - `0c2696a4` (feat)
2. **Task 2: the strip on the design pages and above the rack, and the browser walk** - `204e2fed` (feat)

**Plan metadata:** the commit that carries this file (docs).

Task 1's tests were written first and seen to fail (3 failing) before the code; they were not committed apart.

## Checks Run

| Check | Result |
|---|---|
| `npx vitest run lib/billing lib/models lib/error-pages components/design components/setup components/rails lib/entitlements lib/shop lib/db/board-limits-source.test.ts lib/db/ownership.test.ts --maxWorkers=2` (every folder the plan names, and more) | 112 files, **5,088 passed**, exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 warnings in test files this plan did not touch) |
| `e2e/card-failed-strip.spec.ts` on desktop | **9 passed**, exit 0 |
| `e2e/card-failed-strip.spec.ts` on iphone | **9 passed**, exit 0 |
| `e2e/card-failed-strip.spec.ts` on android | **9 passed**, exit 0 |
| `e2e/phone-chrome.spec.ts` on iphone | first run **3 failed**, 17 passed (page loads over 15 seconds; the Mac slept mid-run); second run, alone, **20 passed**, 32 skipped, exit 0 |
| `e2e/phone-chrome.spec.ts` on android | **14 passed**, 38 skipped, exit 0 |
| `package.json` and the lock file | unchanged; no package installed |
| Port 3293 after the last run | free |

While the new spec was being written, two of its own cases failed and were put right before these runs: cf1 looked for the top bar by the wrong name on a computer, and cf8 moved between pages while the development server was still building one. A third, cf8's three-line sentence on a small phone, was a real fault in the strip and was fixed in the strip.

## Deviations from Plan

**1. [Rule 1 - Design] The strip is mounted in `app/page.tsx`, not `components/setup/setup-screen.tsx`**
- **Issue:** inside the setup screen the strip would sit in the part that scrolls, and the rack would have to wait for the answer.
- **Fix:** it is a neighbour above the setup screen, for signed-in and signed-out pages alike, and the rack draws without waiting for it.
- **Commit:** `204e2fed`

**2. [Rule 1 - Bug] Three lines on a small phone**
- **Found during:** Task 2, by cf8 at 360 dots wide (76 dots tall).
- **Fix:** tighter gaps, the cross's touch square reaching the screen's edge, and slightly smaller type on narrow phones. Now 57 dots or less upright. cf8 also measures two of the wider dates and every refusal sentence at each size.
- **Commit:** `204e2fed`

**3. [Rule 2 - Missing] A press that goes nowhere answers in the strip**
- The plan does not say what happens then. It uses Your plan's own words, in the sentence's place, so the strip does not grow.

**Total deviations:** three, none adding scope.

## Known limits

- A shaper with a full rack and a failed card sees both strips, one over the other, each with its own cross. On a phone held sideways that still leaves the drawing on screen (cf9), but it is a lot of strip. Showing one at a time would need a change in `rack-full-strip.tsx`, which was not in this plan's files.
- A tab left open past day 14 keeps the strip until the page is next read again.
- A server with charging on but no Stripe key would still show the strip; Fix Card then says payment isn't open. Checking for the key would pull Stripe's code into every design page.
- The browser tests are signed out, so a real account's record reaching the strip is held by unit tests only, until the sitting with real Stripe.

## For the orchestrator

- **Not run here, yours:** the specs against a production build, and anything needing the database, a key or Stripe. None was needed.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
- **For the founder's look:** pictures of RAILS and the rack in daylight and slate, on a computer and on both phones at three sizes, and the two strips together, are in
  `/private/tmp/claude-501/s/331965065238/scratchpad/29-12-look`
  (for example `/private/tmp/claude-501/s/331965065238/scratchpad/29-12-look/card-failed-rails-daylight-upright-iphone.png`). That folder is scratch and will not survive a restart.

## Known Stubs

None.

## Threat Flags

None. The strip sends the server only which page was wanted and the page it is on, through the action Your plan already uses.

## Words to settle

- **Where to press at Stripe.** After Fix Card the shaper lands on Stripe's front page with no hint that the card is changed under "open your plan, then press Change payment method". Two ways out: leave it, or have Fix Card open Your plan first, which says it. The words file and the account pages were not this plan's to edit.
- **"Fix Card"** here and **"Update Card"** on Your plan open the same page under two names.

## Self-Check: PASSED

- Files found: `lib/billing/card-failed-server.ts`, `lib/billing/card-failed-server.test.ts`, `components/design/card-failed-strip.tsx`, `e2e/card-failed-strip.spec.ts`
- Commits found: `0c2696a4`, `204e2fed`
