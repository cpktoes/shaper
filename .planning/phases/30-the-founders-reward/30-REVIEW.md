---
phase: 30-the-founders-reward
reviewed: 2026-12-30T10:40:28Z
depth: deep
files_reviewed: 46
files_reviewed_list:
  - lib/billing/checkout.ts
  - lib/billing/sync.ts
  - lib/billing/plan-state.ts
  - lib/billing/plan-change.ts
  - lib/billing/plan-view.ts
  - lib/billing/move-up.ts
  - lib/billing/portal.ts
  - lib/billing/portal-configs.ts
  - lib/billing/end-plan.ts
  - lib/billing/early-copy.ts
  - lib/billing/early-user-copy.ts
  - lib/billing/first-payment.ts
  - lib/billing/founders-guard.ts
  - lib/billing/stripe-client.ts
  - lib/billing/server-deps.ts
  - lib/billing/webhook.ts
  - lib/billing/card-failed-server.ts
  - lib/billing/test-checkout.ts
  - lib/billing/billing-stand-in.ts
  - lib/billing/plan-return-rules.ts
  - lib/billing/__fixtures__/fake-billing.ts
  - lib/billing/sync.test.ts
  - lib/entitlements/reader.ts
  - lib/entitlements/founding.ts
  - lib/entitlements/early-users-plan.ts
  - lib/entitlements/move-plan.ts
  - lib/entitlements-server.ts
  - lib/early-user-server.ts
  - lib/db/billing-writes.ts
  - lib/db/queries.ts
  - lib/db/schema.ts
  - lib/db/shop-logo-queries.ts
  - lib/contact/plan-notice.ts
  - app/actions/billing.ts
  - app/api/webhooks/stripe/route.ts
  - app/api/webhooks/clerk/route.ts
  - components/billing/agreement-window.tsx
  - components/billing/plan-return.tsx
  - components/pricing/plan-button.tsx
  - components/pricing/pricing-card.tsx
  - components/pricing/pricing-view.tsx
  - components/account/your-plan-page.tsx
  - scripts/mark-early-users.ts
  - scripts/move-hand-marks.ts
  - scripts/stripe-catalog.ts
  - scripts/stripe-test-checkout.ts
findings:
  critical: 1
  warning: 1
  info: 3
  total: 5
status: issues_found
---

# Phase 30: Code Review Report

**Reviewed:** 2026-12-30T10:40:28Z
**Depth:** deep
**Files Reviewed:** 46 (plus `drizzle/0023_billing.sql` and `drizzle/0024_early_users.sql`)
**Status:** issues_found

## Summary

The money path of Phase 30 (range `35493497^..e30fbd4a`) was read end to end and traced across files: the press
in the payment window, the server's checkout, Stripe's messages, the read that stores a plan, the reader that
decides what an account may use, the move up, the marking script and the founder's notes. Two real defects were
found and each was reproduced with a throwaway test. Neither lets anyone get EPIC or half price they are not
owed, and no secret or personal detail was found in a log, an error, a note or the browser.

- **One Critical:** a shaper who buys GOOD in the free month and then EPIC can end up charged for both, every
  period, if Stripe refuses the one request that ends the GOOD plan. The refusal is caught and Stripe's message
  is still answered "fine", so Stripe never sends it again, and once the first payment's moment has passed no
  code ever ends the GOOD plan.
- **One Warning:** an account that already paid for a plan before the launch moment (the marking script counts
  these and says they keep their plan) is read as "bought in the free month, not yet charged". Your plan and
  the founder's notes then say things about money that are not true. No money moves wrongly.

**How the checks were run.** Read-only on source. Fourteen of the phase's own unit suites were run and pass
(2,301 tests: sync, plan-state, checkout, first-payment, first-payment-later, every-door, move-up, plan-change,
plan-view, webhook, reader, founding, early-users-plan, move-plan). The two findings above and the date rules
were proven with one throwaway test file kept outside the project
(`/private/tmp/claude-501/s/331965065238/scratchpad/phase30.proof.test.ts`), run against the project's own
pretend Stripe. No browser suite, no settings file, no call to Stripe, no edit, no commit.

**Traced and found sound (no finding).**

- *Forged browser input.* The browser names only a plan and a tick. The price comes from the account's own
  record, the version of the words must equal the server's own, the price at Stripe is checked against the
  server's figure, and a founders' price named directly is an unknown plan. An old window's version is refused
  and the server's words come back unticked.
- *Half price or EPIC not owed.* With no launch moment on the record `opensBeforeFirstCharge` is false, so a
  plan at an early price on any other account opens nothing and the founder is told. After the first payment's
  moment the rule is false for good, so a refund, a dispute or a cancel-then-rebuy cannot make it hold again.
  A plan cancelled in the free month stays live until that moment, so it cannot be cancelled and bought again
  inside the month.
- *Crossed, repeated and out-of-order messages.* Every read asks Stripe afresh, the stamp is taken before the
  question, and the write keeps only the newest. Two reads ending the same GOOD plan are harmless.
- *The wrong plan ended.* Only with exactly two live plans, both at an early price with the first payment still
  ahead, one GOOD and one EPIC, and nothing paid on the GOOD one's bill.
- *Cancelling and deleting.* The portal cancels at the period's end, which for a plan not yet charged is the
  first payment's moment, so nothing is charged. Deleting the account ends every live plan first and deletes
  nothing if that fails.
- *The site owner.* Refused before the tick is looked at, in both the checkout and the move up. The marking
  script ends only grants whose source is `hand-mark`, and on production refuses to run without the owner's
  grant in place.
- *The marking script.* A second run changes nothing, a stopped run writes all or nothing (one batch), and
  `--free-month-ends-in` is refused with `--production`, refused again in the verdict, refused with a live
  Clerk key, and refused where no listed account matches the database.
- *Clocks.* The first payment's moment is always rounded up to the second, never down. A press two hours or
  more before the free month's end is finished at Stripe at least 1 h 29 min before it. Month ends (Jan 28 to
  31, Dec 31, leap day) fail safe: nothing is sold on a date Stripe would refuse.
- *Between the free month's end and the first bill.* A stored plan counts for three days past the first
  payment's moment, and a failed first payment keeps the plan for 14 days from the bill's date.

**Not covered.** `lib/seller-server.ts`, `lib/billing/seller-line.ts`, the browser specs under `e2e/` and all
wording, as instructed (so `billing-copy.ts` was not read for its sentences). SUMMARYs 30-01 to 30-10 were not
re-read line by line (30-CONTEXT, 30-11 and 30-12 were). D-07 (boards kept past the plan's number) is Phase
28's code and was not re-proven. What the real Stripe answers before a first payment is still unseen: see
IN-01 and IN-02.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: GOOD then EPIC in the free month can leave both plans charged, and nothing ever puts it right

**File:** `lib/billing/sync.ts:255-266` (and `:209-217`)

**Issue:** When a shaper who bought GOOD in the free month buys EPIC, the payment window says EPIC "takes the
place of" the GOOD plan and that nothing was charged for it; that sentence is stored with their yes. The GOOD
plan is ended by the next read of Stripe. If Stripe refuses that one request, the failure is caught, one line
is logged, and the read carries on as if it had worked:

```ts
} catch {
  console.error("billing: the lower plan that gives way to the top plan could not be ended; the next read tries again");
}
```

Three things follow from that catch:

1. Stripe's message is answered 200, so Stripe never sends it again. Everywhere else in this path a failure
   answers 500 "so Stripe sends the message again" (`lib/billing/webhook.ts:317`, `:353`, and `:233` for a
   refund's plan that could not be ended). This is the one ending that throws its retry away.
2. "The next read" may never come. After the handful of reads in the seconds after the purchase (two or three
   messages and the one read on the way back from Stripe's page, which stops as soon as it sees EPIC), nothing
   reads Stripe for that account again until Stripe's next message, which is the first payment itself.
3. From the first payment's moment on, `planThatGivesWay` is false for good (both plans must still have the
   payment ahead; the project's own test at `lib/billing/sync.test.ts:1230` holds this). Both plans are
   charged ($3 and $7.50 by the month, or $24 and $60 by the year) and both go on renewing. No later read ends
   the GOOD plan, and no later note is sent.

The only backstop is the general "two plans on one account" note, sent once when the second plan appears, if
the mail key is set and the send works. It does not say that a charge is hours or days away.

How likely: it needs Stripe to refuse the cancel on each of those few reads (a short outage, or an error the
Stripe library's own retries do not cover). That is rare, but the result is a shaper silently billed twice against
the words they agreed to, and the repair is small.

**Proven by:** a throwaway test against the project's pretend Stripe. Three reads with the ending refused
logged the line three times and sent `new-plan`, `moved-up`, `two-plans`. After the first payment's moment
both plans were `active` with a paid bill, the record counted two plans, three more reads ended nothing and
sent no note.

**Fix:** let the caller know, so Stripe's message is answered 500 and sent again (Stripe keeps trying for up
to three days), and the browser's road can say try again:

```ts
// lib/billing/sync.ts
let lowerPlanNotEnded = false;
try {
  await deps.ending.cancelSubscriptionNow(givesWay.id);
} catch {
  lowerPlanNotEnded = true;
  console.error("billing: the lower plan that gives way to the top plan could not be ended; the next read tries again");
}
// ... the write and the notes as now, then:
return { kind: "synced", /* as now */, lowerPlanNotEnded };

// lib/billing/webhook.ts, after deps.sync(...) at :315 and :350
if (outcome.kind === "synced" && outcome.lowerPlanNotEnded) return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
```

Worth adding in the same change: a note of its own for this case that names the day the GOOD plan will be
charged, since the general two-plans note does not, and since after that day only the founder can put it right
(cancel and refund at Stripe).

## Warnings

### WR-01: A plan paid for before the launch moment is read as "first payment still ahead"

**File:** `lib/entitlements/reader.ts:292-300` and `lib/billing/plan-change.ts:165-174`

**Issue:** Both rules decide that a stored plan was "bought in the free month and not yet charged" from its
shape alone: in force, and paid up to a moment after the launch and no later than the free month's end. Neither
looks at the price or at when the plan was made. The comment says a real plan cannot have that shape except by
being bought in the free month, but one can: an account that paid before the launch moment. A plan by the month
bought ten days before launch renews twenty days after it, inside the free month. The marking script expects
such accounts (`lib/entitlements/early-users-plan.ts:814`: "accounts that already pay for a plan ... They keep
the plan and the price they agreed to"), and on production it accepts a launch moment up to 48 hours ahead, so
anyone who buys between the run and the launch is one too.

For such an account, until its next renewal:

- Your plan says "First payment" with the renewal's day where it should say the plan renews
  (`components/account/your-plan-page.tsx:121`), and above the Move Up button says EPIC opens now with the
  first payment on that same day (`:315`). In fact the move is charged that day. The window that follows the
  press has the right words, so the yes that is stored is right.
- If they cancel, the founder's note reads "Cancelled before its first payment. Nothing was charged." beside a
  price of $6 that was charged (`lib/billing/plan-change.ts:263`, `lib/contact/plan-notice.ts:214`). That is
  the note he would read before answering a refund request.
- The EPIC window built in the browser would say it takes the GOOD plan's place and nothing was charged for it.
  The server then answers "you already have a plan", because its own check reads the real plan at Stripe.

No money moves wrongly: every door that sells or ends a plan uses `opensBeforeFirstCharge` on Stripe's own
answer, which asks for the early price and the real first-payment moment.

**Proven by:** a throwaway test. A GOOD plan at $6 charged on Jan 10, launch moment set to Jan 12:
`earlyStanding` answered `firstPaymentAt: 2027-02-09`, `firstPaymentTier: "low"`; `planViewOf` answered a paid
plan with `firstPaymentAt` set and `canMoveUp: true`; cancelling sent
`{"kind":"cancelled", "amountCents":600, "beforeFirstPayment":true}`.

**Fix:** make both rules also ask for the early price, which a plan charged before launch can never be on. The
record already stores what the plan charges (`paid_amount_cents`, migration 0024):

```ts
// lib/billing/plan-change.ts: storedFirstPayment takes the copy's tier and amount as well
const early = EARLY_CENTS[tier]; // the two half prices of that plan: by the month and by the year
if (!early.includes(copy.amountCents)) return null;

// lib/entitlements/reader.ts: add paidAmountCents to AccountRecord (readAccountEntitlement already reads the
// row) and return null from firstPaymentAhead unless it is one of the stored plan's two half prices
```

The four half prices (300, 2400, 750, 6000) and the four usual ones (600, 4800, 1500, 12000) share no figure,
so the amount alone settles it without the billing period.

## Info

### IN-01: If Stripe makes a $0 paid bill at the purchase, EPIC can never take GOOD's place

**File:** `lib/billing/plan-state.ts:322-326`

**Issue:** `hasNoPaidBill` calls any bill with status `paid` a paid bill. What Stripe really puts on a plan
whose first payment is set ahead has not been seen yet (D-24: "Not yet seen"; 30-12's first unknown). If it
makes a bill for $0 and marks it paid, as it does for a trial, every shaper who bought GOOD in the free month
is shown the EPIC window, ticks, presses, and reads "you already have a plan". It fails safe on money (nothing
is sold and nothing is ended), but the road is shut for the whole free month.

**Fix:** settle it at the sandbox sitting before launch. If the bill is $0 and paid, judge by the amount
(`amount_paid > 0`), which needs that one field added to the bill the code reads.

### IN-02: A plan Stripe reports in a way the code does not expect gets no 14 days and an hour on the free plan

**File:** `lib/billing/plan-state.ts:347`

**Issue:** The answer to "does each case fail safe": on money, yes. If before the first payment Stripe reports
a status other than `active` or `trialing`, or a billing anchor that is not the moment asked for, the plan is
simply not stored until its first bill is paid. Nobody is charged wrongly and EPIC is not opened. But two
things promised by D-24 are then lost: from the free month's end until Stripe has paid the first bill (about an
hour) the shaper is on the free plan, and a first payment that fails gives no 14 days, because the rule keeps a
plan through a failed card only when it was stored before.

**Fix:** nothing to change if the sitting shows `active` with the anchor ahead. If it shows anything else, the
rule in `opensBeforeFirstCharge` has to be widened to what Stripe really answers.

### IN-03: A launch on the 28th, 29th or 30th of January shuts early buying by the month for part of the next days

**File:** `lib/billing/first-payment.ts:81-97`

**Issue:** By design, and safe, but worth knowing before a launch day is picked. February is short, so a plan
by the month made on Jan 29, 30 or 31 can have its first period end before the free month does. Stripe would
refuse the date, and the code answers "not yet" instead. Measured with the code's own rule, for a launch at
17:00 UTC in 2027: a launch on Jan 30 turns away every press for a plan by the month from 23:27 UTC that
evening until 17:00 UTC on Jan 31 (17.6 hours); a launch on Jan 29 turns away 35.1 hours over the next two
days; a launch on Jan 28 turns away 52.6 hours over the next three. A launch on Dec 31, Jan 5, Jan 27 or Jan 31
turns away none. The same happens on the 30th of any 31-day month that is followed by a 30-day one (Mar 30:
17.6 hours). Plans by the year are never affected.

**Fix:** none in code. Pick a launch day that is not Jan 28, 29 or 30.

---

_Reviewed: 2026-12-30T10:40:28Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

---

## Fixes

_Added 2026-12-30, after the review. The findings above stand as the reviewer wrote them. Each fix was written test
first: the failing tests were committed, then the fix._

### CR-01: fixed

**Commits:** `1bffeb7e` (the tests, failing), `c5fde038` (the fix).

A shaper who buys GOOD in the free month and then EPIC can no longer be left quietly paying for both.

- **Whether the GOOD plan was ended is judged by Stripe's own list, read after the attempt.** If the plan is gone
  from that list, or no longer live, all is well, even if the request itself failed on the way back. If the plan is
  still live there, it was not ended, even if the request seemed to work.
- **Stripe is asked to send its message again.** What Stripe holds is still stored and the founder is still told, as
  before. Then the read's answer says the GOOD plan was not ended, and Stripe's message is answered 500 with one
  fixed log line (no customer, no email, nothing Stripe said). Stripe keeps sending a message answered that way,
  for days, and every delivery is a fresh try. The refund and dispute road does the same for its own read.
- **A second delivery does nothing twice.** On the refund and dispute road the charge's own plan is found already
  ended, the refund's time is found already kept, and no second note is sent. A dispute's "no plan was found" note
  still waits for the delivery that is answered 200, so it is sent once.
- **The founder's two-plans note says what is wrong, in this one case.** Its subject reads "two plans on one
  account, the GOOD plan could not be ended", and its first line reads: "A shaper bought the EPIC plan in their free
  month. Their GOOD plan could not be ended. Both plans will be charged on (the day and time). End the GOOD plan in
  Stripe before then." The day is the GOOD plan's own first payment. Every other line is the two-plans note's own,
  so it names nothing more about the customer. It is sent once, when the second plan is first found, never once per
  retry. Every other two-plans note reads as it always did.
- **Nothing changes for the shaper.** The way back from Stripe's page, Your plan and the buttons read nothing new.

Files: `lib/billing/sync.ts`, `lib/billing/webhook.ts`, `lib/billing/plan-change.ts`, `lib/contact/plan-notice.ts`
and their four test files.

**For the sitting.** The new note's words are not on `30-WORDS.md` (plan 30-13 owns that page). If Stripe goes on
refusing until the first payment's day, both plans are charged and the founder's one note is what catches it: after
that day no read ends a plan, as before. If the request works but Stripe's list is a moment behind, the founder gets
the note and the next delivery ends the matter; he would find the GOOD plan already ended.

### WR-01: fixed

**Commits:** `88e3dccb` (the tests, failing), `c270c8bd` (the fix).

A plan that was paid for before launch day is no longer read as "bought in the free month, first payment still
ahead".

- **Both rules now also ask for the price.** A stored plan is only waiting for its first payment when what it
  charges is the early (half) price for that plan. A plan charged before launch is at the usual price, so it can
  never be one. A plan with no price stored is not a first payment ahead either.
- **The founder's cancellation note** (`storedFirstPayment` in `lib/billing/plan-change.ts`) takes the early price
  from the price list, for the stored plan and its period (by the month or by the year). So "Cancelled before its
  first payment. Nothing was charged." is only ever said of a plan at the early price.
- **Your plan and the payment windows** (`firstPaymentAhead` in `lib/entitlements/reader.ts`) could not be given the
  price list: that file is loaded by the browser, and the project's own check keeps the price list away from every
  browser. So the account's record now carries what the plan really charges (one new field, `paidAmountCents`, read
  with the rest in `lib/db/queries.ts`), and the rule holds it against half the usual price of that plan from the
  tier table. No price is typed. The record holds no billing period, so **either of that plan's two half prices is
  accepted** (by the month or by the year). That is safe because no half price of a plan equals a usual price of it,
  and tests hold all of this to the price list for all eight prices.
- **One rule now says what "the early price" is** for the money path (`isEarlyPrice` in
  `lib/billing/plan-state.ts`), and the rule that opens a plan before its first charge uses it too.

A first try worked the answer out where the record is read from the database. The check that keeps the price list
from every browser refused that (the read is reached from pages), so it was not kept.

**Left for plan 30-13, which owns these files.** Nine unit tests in four files build a plan "bought in the free
month" with no price on it, and fail until each is given its half price. Nothing was weakened and none of these
files was edited:

| File | Tests | The change needed |
| --- | --- | --- |
| `lib/billing/billing-stand-in.ts` | (source, not a test) | The pretend shaper's waiting plan needs its price: in `billingStandInFacts`, state `waiting`, also answer `paidAmountCents` at half the tier table's price for the plan and period, and add that optional field to `BillingStandInFacts`. Until then the browser suite's `early-waiting-good` shaper reads as a plan that renews. This one line also clears the three stand-in tests below. |
| `lib/billing/billing-stand-in.test.ts` | "early-waiting-good bought in the free month and is not yet charged…" | Cleared by the line above. |
| `lib/billing/move-up.test.ts` | "early-waiting-good: the pretend plan was bought in the free month…" | Cleared by the line above. |
| `lib/early-user-server.test.ts` | "early-waiting-good is the lower plan by the month at half price…" | Cleared by the line above. |
| `lib/early-user-server.test.ts` | "paying inside the 60 days…", "the free month's end rides along…", "which plan a first payment is for…" | Give the hand-built records their half price: `paidAmountCents` on `PAID_UP` and on the two `at(10, { … })` records. |
| `lib/billing/checkout.test.ts` | Three under "the top plan in place of a lower plan not yet charged" | Give `holding()` its half price: `paidAmountCents: foundersCents(paidTier, "month")`. |

Each change in the table was tried in a scratch copy and the nine tests then pass; the scratch changes were not kept.

### Not changed

- **IN-01 and IN-02** wait for the sandbox sitting, where a finished test purchase shows what Stripe really answers
  before a first payment.
- **IN-03** is by design. Pick a launch day that is not Jan 28, 29 or 30.

### Checks

Unit suites named for this work, with `lib/db` added: 6,741 tests, 6,732 pass, and the 9 that fail are the nine in
the table above. Type check clean. Lint clean (three old warnings in files not touched here). No browser suite was
run.
