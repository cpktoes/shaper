---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 06
subsystem: payments
tags: [stripe, billing-portal, subscription-update-confirm, move-up, consent, server-actions, stand-in, playwright, vitest, sandbox-tool]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-01: the consent record, the one sync that reads Stripe and raises a tier only on a paid bill; plan 29-02: the two move-up setups at Stripe (by the month, by the year); plan 29-04: the founder's note sent once by the sync, and billingDepsForServer; plan 29-05: Your plan, its views and its window; plan 29-11: the agreement window, the pricing button's request store and the stand-in for Stripe; 29-SANDBOX.md (2026-12-28): the verdict MOVE_UP_MECHANISM: portal-confirm"
  - phase: 27-turn-on-pro
    provides: "the pricing page, the tier names and prices, the go-live switch and the pretend shaper the browser tests play"
provides:
  - "A shaper paying for the lower plan can move up to the higher one: from the higher plan's button on the pricing page, and from a Move Up button on Your plan"
  - "A move-up window with its own words: the difference is paid today, Stripe's next page shows the exact amount, the renewal day stays, the price from that day, and that they stay on their plan if the payment does not go through"
  - "moveUpOffer(timeZone) and startMoveUp(agreed, wordsVersion, returnTo, timeZone): two Server Actions that take no plan, price or amount from the browser"
  - "lib/billing/move-up.ts: who may move up (moveUpStanding), to what (moveUpTarget), the offer, Stripe's confirm-page request and the stand-in's plans, all with Stripe handed in"
  - "A consent record of kind move-up, with the words shown, written before Stripe's page is asked for"
  - "PlanView.canMoveUp, and BILLING_COPY.moveUp with moveUpWords / moveUpWordsVersion"
  - "The sandbox tool's renew command, mended so it really makes Stripe bill a test plan (chooseRenew, with tests)"
affects: ["29-09 (the second sitting with real Stripe: a move up end to end, and renew)", "29-12 (the failed-card strip: a plan past due is offered no move up)", "29-08 (the buyer-facing words: the move-up window's words and its refund sentence)", "phase 30 founders (a founders' price is never moved up here)"]

# Actuals (#2632): chars/4 over the realized diff (168,249 characters of added and removed lines across 18 files; this summary is not counted)
actuals:
  tokens: 42062
  tasks: 3
  commits: 4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Moving up goes through Stripe's own confirm page (the portal opened straight on 'confirm this change'): the app works out no amount, shows none, and charges nothing itself"
    - "The pricing button stays free of billing code: it only files a request (agree, ask or see); the agreement window, mounted once at the root, asks the server and decides which window opens"
    - "The words a shaper agrees to are made on the server for that shaper (they carry the renewal day), and their version is a mark of those exact words; a press carrying another version is answered with the server's words and an unticked box"
    - "The sandbox tool's choices live in a pure, tested function; the script only hands Stripe what that function returns"

key-files:
  created:
    - lib/billing/move-up.ts
    - lib/billing/move-up.test.ts
    - e2e/move-up.spec.ts
  modified:
    - app/actions/billing.ts
    - lib/billing/billing-copy.ts
    - lib/billing/billing-copy.test.ts
    - lib/billing/plan-view.ts
    - lib/billing/plan-view.test.ts
    - lib/billing/stripe-client.ts
    - lib/billing/test-checkout.ts
    - lib/billing/test-checkout.test.ts
    - lib/db/ownership.test.ts
    - lib/pricing/choose-plan.ts
    - lib/pricing/pricing-copy.test.ts
    - components/billing/agreement-window.tsx
    - components/pricing/plan-button.tsx
    - components/account/your-plan-page.tsx
    - scripts/stripe-test-checkout.ts

key-decisions:
  - "Built the portal-confirm road only, as the first sitting ruled. Nothing of the own-step road exists: startMoveUp has no 'done' and no 'declined' answer, because the paying and any decline happen on Stripe's page"
  - "Only a plan that is live, not set to end, not past due, and on today's normal lower price is offered a move up, and only to the higher plan at the same period. Everything else that holds a paid plan is sent to Your plan"
  - "The move-up window's words carry the renewal day, written in the shaper's own time zone as Your plan writes it, so both actions take the browser's time zone as a display-only value"
  - "The button reads 'Move Up to EPIC Plan' (the plan's name always followed by the word plan, as 'Choose EPIC Plan' does) where the plan's text said 'Move Up to EPIC'"
  - "The Move Up offer is drawn under Your plan's own block and outside it, so that block's buttons stay exactly the ones that open Stripe's pages"
  - "In Clerk's account window the Move Up button is a plain link to the pricing page; in the app's own Your plan window it closes that window and opens the move-up window"
  - "renew asks Stripe for a preview first; at a dollar or more it moves the billing date, otherwise it moves a monthly test plan to its yearly price, otherwise it changes nothing"

patterns-established:
  - "A second kind of agreement window reuses the first one's frame, tick and buttons with its own words and its own mark (data-agreement=\"move-up\")"
  - "A request to change a plan at Stripe carries an idempotency key made from the consent record's id"

requirements-completed: [BILL-04, BILL-08]

coverage:
  - id: D1
    description: "On the pricing page a shaper paying for the lower plan who presses the higher plan's button gets the move-up window in their own plan's period (month or year), dimmed until ticked, one press only, then Stripe's page, then home on the higher plan"
    requirement: BILL-04
    verification:
      - kind: e2e
        ref: "e2e/move-up.spec.ts#m1 good-month, m1 good-year, m2, m8 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Who may move up and to what: only a live lower plan on today's normal price, only to the higher plan at the same period; the free plan, the higher plan, an ending plan, a failed card and a founders' or unknown price are never offered it"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/billing/move-up.test.ts#moveUpStanding, moveUpTarget, moveUpOfferOf"
        status: pass
      - kind: e2e
        ref: "e2e/move-up.spec.ts#m3, m4, m5 cancelling, m5 card-failed, m6"
        status: pass
    human_judgment: false
  - id: D3
    description: "The browser never names the plan, the price or an amount: the press carries the yes, the words' version, a page and a time zone; the server reads the customer and plan from the signed-in account"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/db/ownership.test.ts#the billing actions; lib/entitlements/server-trust.test.ts; lib/billing/move-up.test.ts#another account is untouched"
        status: pass
      - kind: e2e
        ref: "e2e/move-up.spec.ts#m1 (the press's payload)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A consent record of kind move-up, with the words shown, is written before Stripe's page is asked for; no record, no request; at most ten an hour"
    requirement: BILL-08
    verification:
      - kind: unit
        ref: "lib/billing/move-up.test.ts#startMoveUpFor (order, idempotency key, rate limit, not agreed, words changed)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The higher plan unlocks only when Stripe reports the bill paid, and the founder's note for a move up is sent once by the one sync"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/billing/move-up.test.ts#a paid move up, a declined move up, the one moved-up note"
        status: pass
    human_judgment: false
  - id: D6
    description: "Your plan offers Move Up under the lower paid plan only, a finger's size on phones; with the switch off or at interim, or on a server with no key, none of it can be reached"
    requirement: BILL-04
    verification:
      - kind: e2e
        ref: "e2e/move-up.spec.ts#m6, m7, m9, m10 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The move-up window's look and words, light and dark, phone and computer"
    requirement: BILL-08
    verification:
      - kind: automated_ui
        ref: "e2e/move-up.spec.ts#m11 (fits 360 dots wide and a computer, buttons a finger's size); pictures under the scratchpad's shots-29-06 folder"
        status: pass
    human_judgment: true
    rationale: "The founder reads the words a buyer agrees to and looks at the window himself; the plan lists this as its human check"
  - id: D8
    description: "A real move up at Stripe, end to end: the confirm page's amount, one charge, the higher plan unlocking on payment, a declined card leaving the lower plan"
    requirement: BILL-04
    verification: []
    human_judgment: true
    rationale: "No request was sent to Stripe in this plan, by ruling. The first sitting proved the mechanism by hand; the app's own road to it is walked at the second sitting (plan 29-09)"
  - id: D9
    description: "The sandbox tool's renew command makes Stripe bill a test plan today: the billing date at a dollar or more, else a monthly plan moved to its yearly price, else nothing"
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts#renew: which way a plan is billed today, and what is sent"
        status: pass
    human_judgment: true
    rationale: "The rule and what is sent are tested, but the command itself could not be run against Stripe here. The founder runs it"

# Metrics
duration: 56min
completed: 2026-12-28
---

# Phase 29 Plan 06: Moving Up to the Higher Plan Summary

**A shaper paying for the lower plan can move up to the higher one from the pricing page or from Your plan: they agree to a move-up window that says what happens, their yes is kept, and Stripe's own confirm page shows the exact difference and takes the payment. The app works out no amount and unlocks the higher plan only when Stripe says the bill is paid.**

## Which road was built

`.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md` ends with the founder's verdict from the first sitting:

> MOVE_UP_MECHANISM: portal-confirm
> Stripe's own confirm page showed the right amount, charged once with two tabs open, kept the old plan on a declined card and while the bank was being asked, and moved up only when paid.

So only that road exists. Nothing of the plan's other road (the app changing the plan itself, called own-step) was built.

## Performance

- **Duration:** 56 min
- **Started:** 2026-12-28T23:03:54Z
- **Completed:** 2026-12-29T00:00:00Z
- **Tasks:** 3 (the plan's two, and the orchestrator's third: mending renew)
- **Files modified:** 18 (3 new)

## Accomplishments

- **The move-up window.** A shaper who pays for the lower plan and presses the higher plan's button on the pricing page no longer gets a second purchase. They get a window that says: today they pay the difference for the rest of the month or year they have paid for, plus tax where it applies; Stripe's next page shows the exact amount before they confirm; their renewal day stays the same (the day is named); what the higher plan costs from that day; that it starts as soon as the payment goes through and that they stay on their plan if it does not; then the cancel and refund sentences. Continue to Payment is dimmed until the box is ticked.
- **The plan's own period decides.** A plan paid by the year moves up by the year and reads the yearly words, whatever the page's Monthly and Yearly switch is set to.
- **Move Up on Your plan.** Under the lower paid plan, and under nothing else, Your plan shows one sentence and a Move Up button.
- **Nobody is sold a second plan, and nothing moves down.** On the higher plan, the lower plan's button opens Your plan. A plan that is ending, or whose card failed, opens Your plan instead of a move up. No way to move down or to switch between monthly and yearly is offered anywhere.
- **The yes is kept first.** A record of what the shaper agreed to, with the exact words shown, is written before Stripe is asked for its page. If the record cannot be written, Stripe is not asked.
- **The sandbox tool's renew command now bills.** See Task 3 below.

## Task Commits

1. **Task 1: who may move up, the words, the two actions and the request to Stripe** - `b49f7a2c` (feat)
2. **Task 2: the move-up window, the pricing button, Move Up on Your plan and the browser test** - `8651d88f` (feat)
3. **Task 3 (added by the orchestrator): mending the sandbox tool's renew command** - `5e1a35f2` (fix)

**Plan metadata:** the commit that carries this summary (docs).

## Files Created/Modified

- `lib/billing/move-up.ts` (new) - who may move up and to what, the offer and its words, the request for Stripe's confirm page, the two steps the actions call, and the stand-in's pretend plans. Stripe is handed in; the file loads no Stripe library, no database and no settings.
- `lib/billing/move-up.test.ts` (new) - every standing, the exact request, the yes written before the request, the idempotency key, the hourly limit, a missing or doubled setup at Stripe, a price that does not match, another account left alone, a paid and a declined move up, the one founder's note.
- `e2e/move-up.spec.ts` (new) - thirteen cases on a computer, an iPhone and an Android phone.
- `app/actions/billing.ts` - `moveUpOffer` and `startMoveUp`.
- `lib/billing/billing-copy.ts` (+ test) - the move-up window's words and their version; the Move Up button's words. The cancel and refund sentences are now shared with the first purchase's window, word for word.
- `lib/billing/plan-view.ts` (+ test) - `canMoveUp` on the view Your plan draws.
- `lib/billing/stripe-client.ts` - the three requests the move up needs (the customer's plans, the portal setups, the confirm page).
- `lib/db/ownership.test.ts` - the one billing-actions case now names the two new actions and pins what they take.
- `lib/pricing/choose-plan.ts` (+ `pricing-copy.test.ts`) - the button's answer `ask` (holds a paid tier, pressed a higher one) and the request's `want` (agree, ask or see).
- `components/pricing/plan-button.tsx` - files the request; imports no billing code.
- `components/billing/agreement-window.tsx` - asks the server what to open: the move-up window, the first-purchase window or Your plan.
- `components/account/your-plan-page.tsx` - the Move Up sentence and button.
- `lib/billing/test-checkout.ts` (+ test), `scripts/stripe-test-checkout.ts` - renew.

## Task 3: the renew command

The first sitting showed that moving a test plan's billing date with nothing charged for the days left makes Stripe produce no bill, so a renewal on a failing card could not be seen. Now:

1. renew asks Stripe what moving the billing date to today would bill (a preview; it changes nothing).
2. If that comes to at least one dollar, it moves the date and Stripe bills at once.
3. If not, and the test plan is monthly, it moves the plan to the same tier's yearly price in the same price list and Stripe bills the difference at once. **This leaves the test plan on the yearly price.**
4. If neither will do (a yearly plan bought today, a price outside the catalogue, a plan with more than one item, or a sandbox without the yearly price) it says the plan cannot be billed today and changes nothing.

Before the change it says which way it is going and why. Afterwards it says what was done, the plan's status, the new bill's amount and what was paid, and plainly whether the bill was paid. Both ways send `always_invoice` and `allow_incomplete`, so a failing card still leaves a bill to look at. Every guard it had is kept: a test key only, test data only, the customer's one plan only. The header no longer says nothing is charged; it says in capitals that renew charges the test card.

**It was not run against Stripe.** I may not send Stripe a request or hold a key. The choice and what is sent are tested (`chooseRenew`, `renewPreviewParams`, `renewOutcomeLines`, `yearlyKeyFor`), the script type-checks against Stripe's own types, and its `cases` command (no key, no request) still runs. The founder runs renew at the next sitting. One thing only that run can show: whether Stripe answers the preview for a plan under Managed Payments. If it refuses, the tool prints Stripe's own words and goes on as if the preview were under a dollar.

## Checks Run

| Check | Result |
|-------|--------|
| Unit tests after Task 1: `lib/billing`, `lib/pricing`, `components/pricing`, the ownership, server-trust and board-limits cases | 27 files, 2004 passed, 0 failed |
| Unit tests at the end: `lib/billing lib/pricing components/pricing lib/db lib/entitlements` and the units rule | 58 files: 3394 passed, 1 failed (the one known red, below) |
| The sandbox tool's own tests with the four files that read the script | 5 files, 742 passed |
| `npx tsc --noEmit` | clean |
| `npm run lint` | no errors; 3 warnings, all in two files this plan did not touch |
| `e2e/move-up.spec.ts`, `e2e/billing.spec.ts`, `e2e/your-plan.spec.ts` on the computer | 47 passed (13 + 14 + 20) |
| `e2e/move-up.spec.ts` on the iPhone | 13 passed |
| `e2e/move-up.spec.ts` on the Android phone | 13 passed |
| `e2e/pricing.spec.ts` on the computer (an extra check, because its button changed) | 14 passed, 2 skipped by the test's own rules (a phone-only check and a pictures-only one) |

**The one red unit test is not this plan's:** `lib/entitlements/move-script-source.test.ts`, "the account record has exactly the six columns this script was written for". It was red in the base, belongs to plan 29-07, and was not touched.

Pictures of the window and of Your plan, light and dark, on all three projects, are in `/private/tmp/claude-501/s/331965065238/scratchpad/shots-29-06/` (a temporary folder; they are for the founder's look and are not in the repository).

## Decisions Made

- **No amount is shown or worked out by the app.** The window says the difference is paid today and that Stripe's next page shows the exact figure. `moveUpWords(interval, renewsOn)` takes no amount.
- **The words version is per shaper.** Because the words carry the renewal day, their version is a mark of those exact words. The first purchase's words and their version are unchanged.
- **The time zone.** Both actions take the browser's time zone so the renewal day reads as Your plan writes it. It only chooses how one day is written; a value that is not shaped like a zone's name, or names a zone nobody knows, falls back to the server's own zone.
- **The pricing button asks nothing itself.** It files a request and the agreement window (mounted once for the whole app) asks the server. That keeps pricing files free of billing code, which an existing test requires so that founders' prices can never reach a browser.
- **The higher plan held, the lower plan's button pressed.** The line "You're on a higher plan." is said at once under the button, and Your plan opens only when the server finds a paid plan. A shaper given the higher plan as a gift has no plan to manage, so they get the line alone.
- **A gift of the lower plan is not a plan to move up from.** With nothing paid for, the higher plan's button is an ordinary first purchase.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two files outside the plan's list were changed, both allowed by the orchestrator's ruling**
- **Found during:** Task 1
- **Issue:** Stripe's library may live in one file only, and the test that lists the billing actions is pinned.
- **Fix:** Three requests added to `lib/billing/stripe-client.ts`; the one billing-actions case in `lib/db/ownership.test.ts` names the two new actions and pins what they take.
- **Committed in:** `b49f7a2c`

**2. [Rule 2 - Missing critical] A limit on how often the server is asked what to offer**
- **Found during:** Task 1
- **Issue:** `moveUpOffer` reads Stripe; nothing in the plan limited how often one account could ask.
- **Fix:** At most 20 asks or starts in ten minutes for an account (the same ten-minute window Your plan's reads use), beside the existing limit of 10 consent records an hour. `startMoveUp` gained a `too-many` answer.
- **Committed in:** `b49f7a2c`

**3. [Rule 1 - Bug] A pinned test of the old renew was replaced**
- **Found during:** Task 3
- **Issue:** `lib/billing/test-checkout.test.ts` held renew to the very request the ruling says makes no bill (`proration_behavior: "none"`).
- **Fix:** That one case now holds the new behaviour: one changing request, sent only after the preview and the choice, the old request gone, the customer's one plan only. Nothing else in the file was loosened.
- **Committed in:** `5e1a35f2`

### Other differences from the plan's text

- **The actions' parameters.** The plan gave `moveUpOffer()` and `startMoveUp(agreed, wordsVersion, returnTo)`. Both take one more value, the time zone (see Decisions). `moveUpWords` has no `dueToday`, because no figure is computed.
- **`startMoveUp`'s answers.** No `done` and no `declined` (those belong to the road not built); `too-many` added.
- **Two files on the plan's list were not needed:** `lib/billing/billing-stand-in.ts` and `lib/billing-stand-in-server.ts`. The stand-in's pretend plans live in `lib/billing/move-up.ts`.
- **The button's words** are "Move Up to EPIC Plan", not "Move Up to EPIC". For the founder to rule.
- **No yearly higher-plan stand-in.** The stand-in's list of choices is pinned by a test that is not this plan's, and it has no higher plan by the year. After a yearly move up the browser test plays the shaper as holding the higher plan by the month; what it checks on the way back is the plan's name, which is the same.
- **Tests first, one commit per task.** Tests were written with the code and committed in the task's own commit, as the orchestrator ruled (one commit a task), so there is no separate failing-test commit.
- **D-10 and D-11** (no email to the buyer from the app; selling open in every country) were ruled after the plan was written. Nothing was built for either.

**Total deviations:** 3 auto-fixed (1 blocking, 1 missing critical, 1 bug), plus the differences listed.
**Impact on plan:** No scope creep. Every difference follows from the verdict, a ruling, or a test that had to stay true.

## For the Founder to Rule or Look At

1. **The window's words**, light and dark, phone and computer (the plan's human check). The pictures are in the folder named above.
2. **"Move Up to EPIC Plan" or "Move Up to EPIC"** on the button.
3. **The refund sentence in the move-up window** is the first purchase's, word for word: "Ask within 14 days of your first payment and you get a full refund". Whether a move-up payment made after those 14 days can be refunded is a wording question for him (plan 29-08's ground).
4. **A declined move up.** Stripe keeps the lower plan, leaves an unpaid bill and a waiting change that it drops after 23 hours. In that time the app reads the plan as an ordinary lower plan and would offer the move up again; `moveUpStanding` does not look for a waiting change. Stripe's own page is where the second try is refused or allowed. Worth trying at the second sitting.
5. **The note on the way back.** Stripe sends a shaper who has paid back with the "welcome" mark. If Stripe has not yet reported the higher plan paid at that instant, the return note could name the lower plan until the next read. `components/billing/plan-return.tsx` is not this plan's file.
6. **While the server is asked** what to open (a moment after the press), nothing is drawn: no spinner.

## Issues Encountered

- Eight unit tests first answered "no setup found" because the move-up setup is found by the price the plan is **on**, not the one it is moving to. Corrected before Task 1's commit.
- The development server logged chunk-load and hydration warnings during one browser run. The same warnings are in earlier plans' logs; every test passed, and none repeated in the three runs after it.

## Known Stubs

None. No placeholder text, no empty data wired to a screen.

The cross-phase ledger (`.planning/WINDOWS.md`) was not written to: shared planning files are the orchestrator's while plan 29-07 runs beside this one. The one entry it would take is "renew was not run against Stripe" (kind: unrun-verify, `scripts/stripe-test-checkout.ts`).

## Threat Flags

| Surface | Where | Data crossing it | Registered as |
|---------|-------|------------------|---------------|
| Two new Server Actions | `app/actions/billing.ts` (`moveUpOffer`, `startMoveUp`) | the yes, the words' version, a return page, a time zone; no plan, price or amount | T-29-30, T-29-33 |
| A time zone chosen by the browser reaches the server | `app/actions/billing.ts` (`zoneOf`), then `lib/billing/move-up.ts` | A string from the browser picks how the renewal day is written, and that day is part of the words stored in the consent record. It must be shaped like a zone's name (letters, digits and `_ + - /`, 64 characters at most), and a name the runtime does not know falls back to the server's zone. It can move the written day by at most one day and changes nothing that is charged | unregistered |
| A new request to Stripe that can lead to a charge | `lib/billing/stripe-client.ts` (`moveUpStripeOn`): a portal session opened on "confirm this change" | the customer and plan ids from the signed-in account's own record, the target price read on the server, an idempotency key from the consent id | T-29-30, T-29-32, T-29-33 |
| The consent record gains a second kind | `lib/billing/move-up.ts` (`recordConsent` with kind `move-up`) | the words shown, the tier, the period and the renewal price from the tier table | T-29-34 |
| The sandbox tool sends two new kinds of request | `scripts/stripe-test-checkout.ts` (`invoices.createPreview`; a plan's item moved to another price) | a customer id typed by the founder; test key and test data only, refused otherwise | unregistered (a tool run by hand, never by the app) |

No package was installed: `package.json` and the lock file are unchanged (T-29-SC).

## User Setup Required

None. No new setting, no migration, no new package. Nothing here was run against production or against Stripe.

## Next Phase Readiness

- Ready for the second sitting (plan 29-09): a real move up through the app's own button, and renew.
- Plan 29-12's failed-card strip can rely on this: a plan past due is never offered a move up.
- Not updated by this plan, by ruling: `STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md`. They are the orchestrator's.

---
*Phase: 29-paying-checkout-managing-a-plan-and-the-emails*
*Completed: 2026-12-28*

## Self-Check: PASSED

- Found: `lib/billing/move-up.ts`, `lib/billing/move-up.test.ts`, `e2e/move-up.spec.ts`, and every modified file listed above.
- Found in the branch's history: `b49f7a2c`, `8651d88f`, `5e1a35f2`.
