---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 12
subsystem: payments
tags: [stripe, failed-card, strip, design-pages, board-rack, billing-portal, playwright, vitest]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-05: the Your plan page and its window, planViewOf and planLastDayText, and the strip's words in BILLING_COPY.cardFailedStrip; plan 29-11: the stand-in for Stripe and its card-failed choice"
  - phase: 28-saved-board-limits
    provides: "the full-rack strip, whose place, height, cross and never-printed rule this strip copies"
  - phase: 27-turn-on-pro
    provides: "resolveEntitlements, the go-live switch and paidStanding (14 days from the first failure)"
provides:
  - "resolveCardFailedNotice(): for the caller's own account, the instant the plan stops and the plan's name while a card is failing, or null; remembered for the request"
  - "CardFailedStrip: the thin strip on every design page and above the Board Rack, with Fix Card (which opens Your plan over the page) and a cross"
  - "useYourPlanWindow(opener): the Your plan page in the app's own window for any button that opens it; the pricing page's Manage Your Plan uses it too"
  - "shouldShowCardFailedStrip and its dismissal, kept for one browser tab's visit"
affects: ["29-09 the sitting with real Stripe (a really failed card, signed in)", "phase 30 founders"]

# Actuals (#2632): chars/4 over the realized diff (56,371 characters of added and removed lines across 11 files; this summary is not counted)
actuals:
  tokens: 14093
  tasks: 2
  commits: 3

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
    - components/account/your-plan-page.tsx
    - components/billing/your-plan-dialog.tsx
    - lib/billing/billing-copy.ts
    - lib/models/banner-dismissal.ts
    - lib/models/banner-dismissal.test.ts
    - app/design/layout.tsx
    - app/page.tsx

key-decisions:
  - "The strip shows exactly where Your plan shows a failed card, with the same day and name: both ask the same rule (paidStanding), and a test compares the two"
  - "Fix Card opens Your plan, not Stripe's page (ruled 2026-12-28, after the first build): that page says what to press at Stripe and that it also pays what is owed, so nobody changes the wrong card by guessing"
  - "The window's code is a plain import: the agreement window in the root layout already brings the same page to every screen, so loading it later would save nothing"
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
    description: "Fix Card opens Your plan over the page with the words on where to press; Update Card there leaves for Stripe's page and comes back to the page the shaper was on; Close leaves the board untouched; the window stays open if the page is read again"
    requirement: BILL-06
    verification:
      - kind: e2e
        ref: "e2e/card-failed-strip.spec.ts cf2, cf4, cf8, cf10 on desktop, iphone and android (the stand-in for Stripe)"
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
duration: 97min
completed: 2026-12-28
---

# Phase 29 Plan 12: The strip that says a card failed Summary

**A shaper whose card failed now sees one thin line above their drawing and above the Board Rack, with the day to fix it by, a Fix Card button that opens Your plan, and a cross to put it away.**

## Four things to read first

1. **`components/setup/setup-screen.tsx` was not changed**, though the plan lists it. The strip is placed in `app/page.tsx` instead, above the rack's scroller, so it does not scroll away with the boards.
2. **On a narrow phone the sentence is drawn a little smaller.** At the app's ordinary size it took three lines on a 360-dot phone. It now takes two, at 12 to 14 dots depending on the width.
3. **Fix Card opens Your plan, not Stripe's page.** The first build (`204e2fed`) went straight to Stripe's front page; the orchestrator ruled the other way the same day, and `f3174c5f` changed it. Your plan says what to press at Stripe before the shaper goes, and that a new card saved there also pays what is owed.
4. **One browser run failed and passed when run again.** Three cases of the older `phone-chrome.spec.ts` could not load a page in 15 seconds on the iPhone, because this Mac's battery ran down and it slept from 17:35 to 17:55, in the middle of the run (its own power log says so). The same file, run again whole and alone, passed 20 of 20.

## Performance

- **Duration:** 57 minutes on the clock for the two tasks (20 of them with the Mac asleep), then 40 minutes for the ruling, most of it browser runs
- **Started:** 2026-12-29T00:06:18Z
- **Completed:** 2026-12-28 (local time)
- **Tasks:** 2
- **Files changed:** 11 (4 new, 7 edited), 1,030 lines added, 23 removed

## What a shaper sees

- **Card failed, days 0 to 13:** under the top bar, "Your card didn't go through. Fix it by Jan 9, 2027 to keep your ... plan.", then Fix Card and a cross. It is on all eight design pages and above the rack.
- **Fix Card:** opens Your plan in a small window over the page: the plan, the day to fix it by, "To fix it, press Update Card. On Stripe's page, open your plan, then press Change payment method. Saving a new card there also pays what is owed.", and its buttons. Update Card there leaves for Stripe; the way back is the page the shaper was on, and with the card mended the strip is gone.
- **Close** (or Escape, or a press behind the window) puts it away with the board exactly as it was.
- **The cross:** puts it away on every page until the next visit. A new tab counts as a new visit.
- **From day 14:** no strip. The plan has stopped, and Your plan carries on from there.
- **Everyone else**, and everyone while charging is off or at interim: nothing new.
- **On paper:** never.
- **On a phone:** two lines upright, one line on its side, with Fix Card and the cross at full touch size. The drawing moves down by the strip's height and is never covered.

## What was built

- `lib/billing/card-failed-server.ts` answers one question for the signed-in account: is the card failing, by when, and on which plan. It never asks Stripe, writes nothing, reads the account's record at most once, and only for a shaper on a paid plan. If the record can't be read there is no strip and the page still opens.
- `components/design/card-failed-strip.tsx` draws the strip, and beside it Your plan's window, in the full-rack strip's pattern. It draws once the page is awake in the browser, so the day is always the shaper's own and a strip already put away never flashes up.
- `useYourPlanWindow` in `components/account/your-plan-page.tsx` is the pricing page's own window code, now shared by Manage Your Plan and Fix Card. The window hands the focus back to the button that opened it, and is never printed.
- `lib/models/banner-dismissal.ts` remembers the cross for the visit, beside the other strips.
- `app/design/layout.tsx` and `app/page.tsx` place it.

## Task Commits

1. **Task 1: the app can tell whether this shaper's card failed, and by which day to fix it** - `0c2696a4` (feat)
2. **Task 2: the strip on the design pages and above the rack, and the browser walk** - `204e2fed` (feat)
3. **The ruling: Fix Card opens Your plan** - `f3174c5f` (fix)

**Plan metadata:** the commit that carries this file (docs).

Task 1's tests were written first and seen to fail (3 failing) before the code; they were not committed apart.

## Checks Run

After the ruling's commit's code was in place:

| Check | Result |
|---|---|
| `npx vitest run lib/billing lib/models lib/error-pages components/design components/setup components/rails components/account components/billing components/pricing components/auth lib/pricing lib/entitlements lib/shop lib/db/board-limits-source.test.ts lib/db/ownership.test.ts --maxWorkers=2` | 121 files, **5,267 passed**, exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 warnings in test files this plan did not touch) |
| `e2e/card-failed-strip.spec.ts` on desktop, iphone, android | **10 passed** on each, exit 0 |
| `e2e/your-plan.spec.ts` on desktop, iphone, android (it shares the window) | **20 passed** on each, exit 0 |
| `e2e/move-up.spec.ts` on desktop, iphone, android (it shares the window) | **13 passed** on each, exit 0 |
| `package.json` and the lock file | unchanged; no package installed |

Before the ruling, and not run again since because it left the strip's look and height alone (cf8 still measures them):

| Check | Result |
|---|---|
| `e2e/phone-chrome.spec.ts` on iphone | first run **3 failed**, 17 passed (page loads over 15 seconds; the Mac slept mid-run); second run, alone, **20 passed**, 32 skipped, exit 0 |
| `e2e/phone-chrome.spec.ts` on android | **14 passed**, 38 skipped, exit 0 |

While the new spec was being written, two of its own cases failed and were put right before these runs: cf1 looked for the top bar by the wrong name on a computer, and cf8 moved between pages while the development server was still building one. A third, cf8's three-line sentence on a small phone, was a real fault in the strip and was fixed in the strip.

## Deviations from Plan

**1. [Rule 1 - Design] The strip is mounted in `app/page.tsx`, not `components/setup/setup-screen.tsx`**
- **Issue:** inside the setup screen the strip would sit in the part that scrolls, and the rack would have to wait for the answer.
- **Fix:** it is a neighbour above the setup screen, for signed-in and signed-out pages alike, and the rack draws without waiting for it.
- **Commit:** `204e2fed`

**2. [Rule 1 - Bug] Three lines on a small phone**
- **Found during:** Task 2, by cf8 at 360 dots wide (76 dots tall).
- **Fix:** tighter gaps, the cross's touch square reaching the screen's edge, and slightly smaller type on narrow phones. Now 57 dots or less upright. cf8 also measures two of the wider dates at each size.
- **Commit:** `204e2fed`

**3. [Ruling] Fix Card opens Your plan**
- **Plan said:** Fix Card opens Stripe's page. **Built:** it opens Your plan in the app's own window; the strip no longer asks for Stripe's address, dims, or holds any refusal of its own.
- **Files outside the plan's list, as the ruling allowed:** `components/account/your-plan-page.tsx` (its window code made shareable), `components/billing/your-plan-dialog.tsx` (focus back to the button, never printed), and one comment in `lib/billing/billing-copy.ts`. No word a shaper reads was changed.
- **Commit:** `f3174c5f`

**4. [Rule 1 - Bug] A double press opened the window and shut it again**
- **Found during:** the ruling's build, on a computer: the second click landed behind the window that the first had opened. The pricing page's Manage Your Plan ran the same code.
- **Fix:** in the shared window code, a press behind the window in the first half second is ignored. After that it closes as before.
- **Commit:** `f3174c5f`

**Total deviations:** three adjustments and one ruling, none adding scope.

## Known limits

- A shaper with a full rack and a failed card sees both strips, one over the other, each with its own cross. On a phone held sideways that still leaves the drawing on screen (cf9), but it is a lot of strip. Showing one at a time would need a change in `rack-full-strip.tsx`, which was not in this plan's files.
- A tab left open past day 14 keeps the strip until the page is next read again.
- A server with charging on but no Stripe key would still show the strip; Your plan then says payment isn't open. Checking for the key would pull Stripe's code into every design page.
- If the card is mended on another device while the page is open, Fix Card opens Your plan showing the plan paid up, and the strip goes the next time the page is read again.
- The browser tests are signed out, so a real account's record reaching the strip is held by unit tests only, until the sitting with real Stripe.

## For the orchestrator

- **Not run here, yours:** the specs against a production build, and anything needing the database, a key or Stripe. None was needed.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
- **For the founder's look:** pictures of RAILS and the rack in daylight and slate, on a computer and on both phones at three sizes, the two strips together, and Your plan's window open over RAILS and over the rack, are in
  `/private/tmp/claude-501/s/331965065238/scratchpad/29-12-look`
  (for example `/private/tmp/claude-501/s/331965065238/scratchpad/29-12-look/card-failed-rails-daylight-upright-iphone.png` and `/private/tmp/claude-501/s/331965065238/scratchpad/29-12-look/card-failed-window-rails-daylight-upright-iphone.png`). That folder is scratch and will not survive a restart.

## Known Stubs

None.

## Threat Flags

None. The strip itself sends the server nothing; everything goes through the Your plan page as it already did.

## Self-Check: PASSED

- Files found: `lib/billing/card-failed-server.ts`, `lib/billing/card-failed-server.test.ts`, `components/design/card-failed-strip.tsx`, `e2e/card-failed-strip.spec.ts`
- Commits found: `0c2696a4`, `204e2fed`, `f3174c5f`
