---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 05
subsystem: payments
tags: [stripe, billing-portal, your-plan, clerk-user-button, server-actions, stand-in, playwright, vitest]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-01: refreshMyPlan, the return note, safeReturnPath and the billing words; plan 29-02: the manage setup at Stripe with plan changes off; plan 29-04: the founder's note sent by the one sync; plan 29-11: the stand-in for Stripe, its cookie and /test-stripe; 29-SANDBOX.md (2026-12-28): where a card is really changed on Stripe's page"
  - phase: 27-turn-on-pro
    provides: "the pricing page, the tier names and prices, the go-live switch and the pretend shaper the browser tests play"
provides:
  - "Your plan: a row in the account menu and a page in the account window that says the plan, its price plus tax where it applies, and the day it renews, ends or must be fixed by"
  - "readMyPlan(): the caller's own plan as one of eight views, read from Stripe again at most once a minute"
  - "openPortal(page, returnTo): the address of Stripe's own page for the card, the bills, cancelling, or the bill to pay, for the caller's own customer only"
  - "lib/billing/plan-view.ts: planViewOf, planButtonsOf and the day texts, pure and browser-safe"
  - "lib/billing/portal.ts: portalAddressFor and payPageFor, with Stripe handed in"
  - "Manage Your Plan on the pricing page for a shaper who is paying, opening the same page in the app's own window"
  - "BILLING_COPY.yourPlan and BILLING_COPY.cardFailedStrip (the strip's words, ready for plan 29-12)"
  - "A stand-in practice page, /test-your-plan, and a new stand-in choice, stopped"
affects: ["29-06 (moving up or down: the same views and the changed mark)", "29-12 (the failed-card strip: its words and the card-failed view are here)", "29-07 account deletion", "29-09 the sitting with real Stripe", "phase 30 founders"]

# Actuals (#2632): chars/4 over the realized diff (162,727 characters of added and removed lines across 20 files; this summary is not counted)
actuals:
  tokens: 40682
  tasks: 2
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A page of the account asks the server one question as it opens and draws the one view it is answered with; the view is worked out by a pure function from the stored facts and the clock"
    - "A button that leaves for Stripe sends only which button it was and the page it is on; the server reads whose customer it is from the signed-in account"
    - "An action that needs the plan read again calls the one action that already does it, so there stays exactly one place the app reads Stripe"
    - "A row or page added to Clerk's account menu is a direct child wrapped in the go-live switch, never inside a fragment or a component of our own"

key-files:
  created:
    - lib/billing/plan-view.ts
    - lib/billing/plan-view.test.ts
    - lib/billing/portal.ts
    - lib/billing/portal.test.ts
    - components/account/your-plan-page.tsx
    - components/billing/your-plan-dialog.tsx
    - app/test-your-plan/page.tsx
    - e2e/your-plan.spec.ts
  modified:
    - app/actions/billing.ts
    - lib/billing/billing-copy.ts
    - lib/billing/billing-copy.test.ts
    - lib/billing/billing-stand-in.ts
    - lib/billing/billing-stand-in.test.ts
    - lib/billing/stripe-client.ts
    - components/billing/plan-return.tsx
    - components/auth/nav-auth-control.tsx
    - components/auth/nav-auth-control.test.ts
    - components/pricing/pricing-view.tsx
    - e2e/helpers/billing.ts
    - e2e/prod/billing-stand-in.spec.ts

key-decisions:
  - "Update Card opens the front page of Stripe's manage page and nothing deeper: Stripe's new-card form does not change the card a plan pays with, so the app never asks for it, and the page says where to press instead"
  - "Where a payment is owed, Update Card is the main button and the words say a new card saved there also pays what is owed; Pay Now is the second button and is only ever said to open the bill"
  - "The bill's pay page is a fourth thing a press can ask for; the page itself only holds a yes or no that there is a bill, never Stripe's address for it"
  - "Only a plan Stripe calls past due is a failed card. A plan that is active with an unpaid bill waiting (a declined move up) reads as an ordinary paid plan"
  - "readMyPlan reads Stripe through refreshMyPlan, at most once a minute for an account, so a change it finds first still sends the founder's note and shares the one limit"
  - "A plan given by Shaper Assistant shows its name and who it is from, with no buttons at all"
  - "Coming back from Stripe's manage page shows no note: the plan is read once and the screen and other tabs catch up"

patterns-established:
  - "billingStandIn(page, choice) then openYourPlan(page) walks any Your plan view in a browser test; yourPlan(page) finds the page wherever it is drawn"
  - "A view's sentences live in BILLING_COPY.yourPlan and a test holds the kept-boards sentence on every view where a plan is ending, failed, stopped or ended"

requirements-completed: [BILL-04, BILL-05, BILL-06]

coverage:
  - id: D1
    description: "Your plan says the plan's name, its price plus tax where it applies, and the day it renews; a yearly plan and the higher plan read the same way"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/billing/plan-view.test.ts (every view; the day text in three time zones); lib/billing/billing-copy.test.ts (the tax words against the agreement's own line)"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y1 paid-month, paid-year, paid-higher on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D2
    description: "Update Card, Billing History and Cancel Plan each leave for Stripe's own page for the caller's own customer and come back to the page they left; no session ever asks for Stripe's new-card form"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/billing/portal.test.ts (the request for each page, whose customer, manage setup only, no payment_method_update anywhere in the code); lib/billing/billing-stand-in.test.ts (openPortal counted before it asks)"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y3, y4, y5 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D3
    description: "A cancelled plan reads: cancelled, its last day, the free plan after, every board kept; the last day shown is never later than the day access ends"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/billing/plan-view.test.ts (ending; planLastDayText one instant before the end, across zones)"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y1 ending"
        status: pass
    human_judgment: false
  - id: D4
    description: "A failed card reads with its fix-by day, Update Card first and Pay Now second; from the fix-by instant the plan reads as stopped, boards kept, with the same ways to fix it"
    requirement: BILL-06
    verification:
      - kind: unit
        ref: "lib/billing/plan-view.test.ts (the day before, the day of and the day after the fix-by day; a failed card with no first-failure time; an active plan with an unpaid bill stays paid)"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y1 card-failed and stopped; y6 fits a 360-dot phone in daylight and slate"
        status: pass
    human_judgment: false
  - id: D5
    description: "A plan given by Shaper Assistant, the free plan, a plan that can't be read, a server with no key and a signed-out visitor each get their own plain sentence and no dead button"
    requirement: BILL-06
    verification:
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y1 free, granted, unreadable, no-key; y2"
        status: pass
    human_judgment: false
  - id: D6
    description: "With the go-live switch off or at interim there is no Your plan row or page and no Manage Your Plan line"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "components/auth/nav-auth-control.test.ts (both wrapped in the switch, direct children, the opening line unchanged)"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y1 switch-off and switch-interim, y9"
        status: pass
    human_judgment: false
  - id: D7
    description: "The pricing page's Manage Your Plan opens the same page in a window, for a paying shaper only, and returns to the pricing page"
    requirement: BILL-04
    verification:
      - kind: e2e
        ref: "e2e/your-plan.spec.ts y7, y8 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D8
    description: "The look of Your plan inside Clerk's real account window, signed in"
    requirement: BILL-04
    verification:
      - kind: manual
        ref: "the founder's walk (plan 29-09); the browser tests draw the page on a practice page because they cannot sign in"
        status: pending
    human_judgment: true
  - id: D9
    description: "The practice page is not found in a production build"
    requirement: BILL-04
    verification:
      - kind: e2e
        ref: "e2e/prod/billing-stand-in.spec.ts pbs4, written and not run here (a production build is the orchestrator's)"
        status: pending
    human_judgment: false

# Metrics
duration: 50min
completed: 2026-12-28
---

# Phase 29 Plan 05: Your plan Summary

**A signed-in shaper can open Your plan from the account menu, read what they pay and the day it renews, ends or must be fixed by, and reach Stripe's own page to change a card, see their bills or cancel, with the words telling them where to press once they get there.**

## Five things to read first

1. **The card button follows the orchestrator's ruling, not the plan.** Update Card opens the front page of Stripe's manage page. No part of the code asks Stripe for its new-card form, and a test holds that. Beside the button the page says: open your plan, then press Change payment method.
2. **One file outside the plan's list was changed:** `lib/billing/stripe-client.ts` (42 added lines). It is the only file allowed to hold Stripe's own library, so the three requests Your plan needs had to be written there.
3. **`lib/db/ownership.test.ts` is red on one case and was not edited,** as ruled. The exact lines it needs are under "For the orchestrator".
4. **A plan with an unpaid bill is not always a failed card.** The account's stored record holds nothing about a bill, so neither it nor the view can see one. Only a plan Stripe calls past due draws the failed-card or stopped view, and only then is the bill's pay page ever asked for.
5. **`e2e/prod/billing-stand-in.spec.ts` has a new case, pbs4, that was not run.** It needs a production build, which is the orchestrator's.

## Performance

- **Duration:** about 50 minutes
- **Started:** 2026-12-28T22:03:10Z
- **Completed:** 2026-12-28
- **Tasks:** 2
- **Files changed:** 20 (8 new, 12 edited), 2,975 lines added, 25 removed

## What a shaper sees

- **In the account menu:** a new row, Your plan, under Manage account. It opens the account window on a Your plan page, which sits before Your data.
- **Paying:** the plan's name, "$6 a month, plus tax where it applies." and "It renews on Jan 16, 2027." Under that, one line on how to change a card and three buttons: Update Card, Billing History, Cancel Plan.
- **Cancelled:** "Your plan is cancelled. Its last day is ..." with the free plan after and every board kept, a line on how to keep the plan after all, and Billing History.
- **Card failed:** the day to fix it by, then Update Card as the main button with "Saving a new card there also pays what is owed", Pay Now beside it, and a line under the buttons that Pay Now opens the bill itself.
- **Stopped (from the fix-by day):** the plan has stopped, the account is on the free plan for now, every board is kept, and paying what is owed brings the plan back. The same buttons as a failed card.
- **Free:** one sentence and See Plans. **Given by Shaper Assistant:** the plan's name, who it is from, its last day if it has one, and no buttons.
- **Can't be read, no key on the server, signed out:** one plain sentence each, no buttons.
- **On the pricing page:** a quiet Manage Your Plan line under the tax line, for a paying shaper only. It opens the same page in a small window with a Close button.
- **Coming back from Stripe's page:** no note. The plan is read once and the screen and any other open tab catch up.
- **With the go-live switch off or at interim:** nothing new anywhere.

## What was built

- `lib/billing/plan-view.ts` turns the stored facts and the clock into one of eight views (not open, can't be read, no plan, paid, ending, card failed, stopped, given), the buttons each view gets, and the day written in the shaper's own time zone. It asks the reader's own rule (`paidStanding`) what a plan is worth, so the page can never disagree with what the account unlocks.
- `lib/billing/portal.ts` builds the request for Stripe's page. Card and bills open the front page; cancel opens straight on cancelling when there is a live plan to cancel; pay opens the bill's own page when the plan is past due and its latest bill is unpaid, and the front page otherwise.
- `app/actions/billing.ts` gains `readMyPlan()` and `openPortal(page, returnTo)`. Both read who is asking from the session and nothing else from the browser. Opening Stripe's page is limited to 20 times in ten minutes for an account.
- `components/account/your-plan-page.tsx` draws the page in Clerk's window and in the app's own window; `components/billing/your-plan-dialog.tsx` is that window.
- `components/billing/plan-return.tsx` now also handles the mark a return from Stripe's manage page carries.

## Task Commits

1. **Task 1: the server can say what a plan is and open Stripe's page** - `2cb52a27` (feat)
2. **Task 2: the Your plan page, the menu row, the pricing line and the browser walk** - `865d4282` (feat)

**Plan metadata:** the commit that carries this file (docs).

Each task is one commit, as the plan says. The tests for Task 1 were written first and seen to fail (16 failing across four files) before the code was written, but they were not committed apart.

## Checks Run

| Check | Result |
|---|---|
| `npx vitest run lib/billing components/auth components/pricing components/billing components/account lib/db lib/entitlements --maxWorkers=2` (the plan's command, two folders wider) | 58 files, **3,292 passed, 2 failed**: the two counted apart below, nothing else |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 warnings in test files this plan did not touch) |
| `e2e/your-plan.spec.ts` on desktop | **20 passed** (3.6 min), exit 0 |
| `e2e/your-plan.spec.ts` on iphone | **20 passed** (2.6 min), exit 0 |
| `e2e/your-plan.spec.ts` on android | **20 passed** (2.4 min), exit 0 |
| `package.json` and the lock file | unchanged; no package installed |
| Port 3295 after the last run | free |

**Counted apart, both foreseen in the brief:**

- `lib/entitlements/move-script-source.test.ts`, "the account record has exactly the six columns": red in the base, plan 29-07's, untouched.
- `lib/db/ownership.test.ts`, "app/actions/billing.ts exports exactly the expected actions": red because this plan adds two actions and the file may not be edited here.

Every browser run was with `IS_WEBPACK_TEST=1`, `PW_PORT=3295` and one worker, each project in its own call. Nothing timed out and nothing was re-run.

## Deviations from Plan

### Orchestrator rulings applied

**1. The card button (overrides the plan)**
- **Plan said:** Update Card opens Stripe's page straight on a new card.
- **Built:** it opens the manage page's front page with no deep link. `lib/billing/portal.test.ts` holds that no session carries `payment_method_update`, with the reason in a comment, and that the word appears nowhere in the code that builds a session. Cancel keeps its deep link; bills opens the front page.
- **Words:** "To change your card, press Update Card. On Stripe's page, open your plan, then press Change payment method." On a failed or stopped plan: "To fix it, press Update Card. ... Saving a new card there also pays what is owed." Pay Now is described only as opening the bill. No check of which card a plan holds was built.

**2. The coordinator's two additions, folded into Task 1 (no extra commit)**
- **Tax:** wherever a price shows on Your plan it reads "plus tax where it applies", the agreement's own words. No tax amount is worked out or shown. A test ties the words to the agreement's line.
- **A declined move up:** an active plan with an unpaid bill waiting is a paid view. The stored record and the view cannot see a bill at all, so there is nothing for them to mistake; `plan-view.test.ts` has the row. In `portal.ts` the pay page is asked for only when the plan is past due, with tests that an active plan's unpaid bill is never opened and Stripe is not even asked.

### Auto-fixed and adjusted

**3. [Rule 3 - Blocking] A file outside the plan's list: `lib/billing/stripe-client.ts`**
- **Found during:** Task 1
- **Issue:** `lib/billing/stripe-isolation.test.ts` (not editable here) lets only this file hold Stripe's library. The requests for a manage session, the manage setup and the latest bill had nowhere else to live.
- **Fix:** the smallest addition: `portalStripeOn(client)` and `portalStripeForServer(settings)`, 42 lines, no change to anything already there.
- **Commit:** `2cb52a27`

**4. [Rule 3 - Blocking] `lib/billing-stand-in-server.ts` is in the plan's list and was not changed**
- Nothing in it needed to change: the new stand-in functions read the cookie through what it already offers.

**5. [Rule 1 - Design] `readMyPlan` reads Stripe by calling `refreshMyPlan()`**
- **Issue:** `purchase-path.test.ts` holds that `app/actions/billing.ts` reads Stripe in exactly one place, and the stand-in test pins the order inside `refreshMyPlan`.
- **Fix:** `readMyPlan` calls `refreshMyPlan()` when the stored record is more than a minute old, then reads the record back. No pinned test was edited for this. It shares `refreshMyPlan`'s limit of 30 in ten minutes.

**6. [Rule 2 - Missing] Pay Now is a fourth thing a press can ask for**
- **Plan said:** the view carries the bill's pay page.
- **Built:** the view carries only a yes or no (`payPage`), and Stripe's address for the bill is fetched on the press like the others. That keeps a long-lived Stripe address out of the page. Looking up whether there is a bill happens only for a failed or stopped plan, under its own limit.

**7. [Rule 1 - Design] The stopped view gets the same buttons as a failed card**
- The plan's truth for day 14 says the page "still offers the card and pay pages". Cancel Plan and Billing History are offered there too, since the plan still exists at Stripe for that day.

**8. [Rule 3 - Blocking] Manage Your Plan lives in `components/account/your-plan-page.tsx`**
- **Issue:** `pricing-source.test.ts` (not edited) forbids a pricing file from importing anything under a `billing/` path.
- **Fix:** the line and its window are exported from the account folder's file, which the pricing page may import. The other way would be the request-store pattern the lock windows use; it was not needed.

**9. The stand-in**
- A new choice, `stopped` (a card that failed 20 days ago). The browser tests' pretend shaper's tier stands for a plan given by Shaper Assistant, since the stand-in has no grants of its own.
- No stand-in choice draws the "your plan has ended" sentence in a browser; it is held by unit tests only.
- `/test-your-plan` is not on the list of pages a return may land on, so its return from the stand-in for Stripe lands on the home page, which is what y3 walks.

---

**Total deviations:** two rulings applied, seven adjustments (three blocking, three design, one missing safeguard).
**Impact on plan:** every truth in the plan holds except the one the ruling replaced (Update Card "straight on a new card"). No scope added beyond the coordinator's two additions.

## For the orchestrator

**`lib/db/ownership.test.ts` needs exactly these changes** (proved with a throwaway copy of the file, which then passed 51 of 51; the copy was deleted and never committed):

- the expected list of billing actions becomes
  `["myPlanStamp", "openPortal", "readMyPlan", "refreshMyPlan", "startCheckout"]`
- two lines added beside the other parameter checks:
  `expect(fns.find((fn) => fn.name === "readMyPlan")!.params.trim()).toBe("");`
  `expect(fns.find((fn) => fn.name === "openPortal")!.params).toBe("page: unknown, returnTo: unknown");`

**Not run here, yours:**

- `e2e/prod/billing-stand-in.spec.ts` (new case pbs4: the practice page is not found in a production build).
- Anything that needs the database, a key or Stripe itself. None was run and none was needed.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.

**For the founder's look:** 67 pictures of every view, in daylight and slate, on a computer and both phones, are in
`/private/tmp/claude-501/s/331965065238/scratchpad/your-plan-look`
(for example `/private/tmp/claude-501/s/331965065238/scratchpad/your-plan-look/your-plan-card-failed-daylight-desktop.png` and `/private/tmp/claude-501/s/331965065238/scratchpad/your-plan-look/your-plan-window-from-pricing-desktop.png`). That folder is scratch and will not survive a restart.

**For plan 29-12:** the strip's words are in `BILLING_COPY.cardFailedStrip` (a sentence with the plan's name and the day, Fix Card, Dismiss), and the card-failed view and its fix-by day come from `planViewOf`.

## Known limits

- The browser tests cannot sign in, so Your plan inside Clerk's real account window has not been seen by a test. The tests hold the menu row and the page by reading the source (direct children, wrapped in the switch) and draw the same component on the practice page. The real window is the founder's walk.
- The manage setup's id at Stripe is remembered in the server's memory and found again if Stripe says it is gone. A server that has just started asks Stripe for it once.
- The limits on opening Stripe's page and on looking up a bill are kept in the server's memory, like `refreshMyPlan`'s, so each running copy of the server counts for itself.

## Known Stubs

None. Every view is drawn from the account's real record; the practice page exists only for the browser tests and is not found without their flag.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: information-disclosure | lib/billing/portal.ts | Pay Now sends the browser the address of a bill's own pay page at Stripe. Unlike a manage session (which Stripe expires in minutes, T-29-25), a bill's address stays good for weeks. It is fetched on the press for the signed-in owner's own customer, only while the plan is past due, and is never stored, logged or drawn into the page. |
| threat_flag: new-read | lib/billing/stripe-client.ts | One new read from Stripe: the customer's latest bill (its state and pay page), for a failed or stopped plan only, limited per account. |

## Words to settle

- **The strip's sentence** (`cardFailedStrip.sentence`, for plan 29-12) is short on purpose and does not say boards are kept; Your plan says it in full. Say if the strip should carry it too.
- **"Changed your mind? You can keep your plan on Stripe's page. Press Billing History to open it."** It names our button, not Stripe's, because Stripe's own word for un-cancelling was not confirmed in the sandbox notes.
- **"Pay Now opens the bill itself. To change the card your plan uses, use Update Card."** Written to say nothing about whether paying a bill moves the plan's card.
- **Button names:** Update Card, Pay Now, Billing History, Cancel Plan, See Plans, Manage Your Plan.

## Next Phase Readiness

- Plan 29-06 (moving up or down) can draw on the same views and the same return mark.
- Plan 29-12 has the strip's words and the view it reads.
- Before go-live: the ownership test's three lines, the production-build case pbs4, and the founder's look at Your plan in Clerk's real window.

## Self-Check: PASSED

- Files found: `lib/billing/plan-view.ts`, `lib/billing/plan-view.test.ts`, `lib/billing/portal.ts`, `lib/billing/portal.test.ts`, `components/account/your-plan-page.tsx`, `components/billing/your-plan-dialog.tsx`, `app/test-your-plan/page.tsx`, `e2e/your-plan.spec.ts`
- Commits found: `2cb52a27`, `865d4282`
