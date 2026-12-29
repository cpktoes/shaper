---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
reviewed: 2026-12-29T02:14:03Z
depth: deep
files_reviewed: 67
files_reviewed_list:
  - app/actions/account.ts
  - app/actions/billing.ts
  - app/api/webhooks/clerk/route.ts
  - app/api/webhooks/stripe/route.ts
  - app/design/layout.tsx
  - app/layout.tsx
  - app/page.tsx
  - app/pricing/page.tsx
  - app/test-stripe/page.tsx
  - app/test-your-plan/page.tsx
  - components/account/your-data-copy.ts
  - components/account/your-data-page.tsx
  - components/account/your-plan-page.tsx
  - components/auth/nav-auth-control.tsx
  - components/billing/agreement-window.tsx
  - components/billing/plan-return.tsx
  - components/billing/your-plan-dialog.tsx
  - components/design/card-failed-strip.tsx
  - components/pricing/plan-button.tsx
  - components/pricing/pricing-view.tsx
  - drizzle/0023_billing.sql
  - e2e/helpers/billing.ts
  - e2e/prod/billing-stand-in.spec.ts
  - lib/account/account-data.ts
  - lib/billing-stand-in-server.ts
  - lib/billing/__fixtures__/fake-billing.ts
  - lib/billing/billing-copy.ts
  - lib/billing/billing-stand-in.ts
  - lib/billing/card-failed-server.ts
  - lib/billing/checkout.ts
  - lib/billing/end-plan.ts
  - lib/billing/end-plan.test.ts
  - lib/billing/move-up.ts
  - lib/billing/plan-change.ts
  - lib/billing/plan-return-rules.ts
  - lib/billing/plan-state.ts
  - lib/billing/plan-view.ts
  - lib/billing/portal-configs.ts
  - lib/billing/portal.ts
  - lib/billing/purchase-path.test.ts
  - lib/billing/return-path.ts
  - lib/billing/server-deps.ts
  - lib/billing/stripe-client.ts
  - lib/billing/sync.ts
  - lib/billing/sync.test.ts
  - lib/billing/webhook.ts
  - lib/billing/webhook.test.ts
  - lib/clerk-webhook.ts
  - lib/contact/plan-notice.ts
  - lib/db/account-deletion.ts
  - lib/db/billing-writes.ts
  - lib/db/billing-writes.test.ts
  - lib/db/queries.ts
  - lib/db/schema.ts
  - lib/db/shop-logo-queries.ts
  - lib/entitlements-server.ts
  - lib/entitlements/move-plan.ts
  - lib/entitlements/reader.ts
  - lib/models/banner-dismissal.ts
  - lib/pricing/choose-plan.ts
  - lib/pricing/pricing-copy.ts
  - lib/shop/blocked-words.ts
  - lib/shop/blocked-words.list.ts
  - playwright.prod.config.ts
  - scripts/move-hand-marks.ts
  - scripts/stripe-catalog.ts
  - scripts/stripe-test-checkout.ts
findings:
  critical: 1
  warning: 6
  info: 9
  total: 16
status: issues_found
---

# Phase 29: Code Review Report

**Reviewed:** 2026-12-29T02:14:03Z
**Depth:** deep
**Files Reviewed:** 67 (the money, identity and entitlement files whole; the rest by their changes; unchanged code followed where a call led into it)
**Status:** issues_found

## Summary

Phase 29 is the paying path: Choose and Stripe's checkout, moving up, Your plan, Stripe's messages, account deletion and the failed-card strip. It was reviewed against the range `e042f421^..93de14fa`, with the founder's rulings D-01 to D-12 treated as decided and not reported.

The core of it holds up well. Every billing action takes the account from the signed-in session and nothing else; no customer, plan or bill id is ever taken from the browser. The return address is one of eleven fixed pages on one of two fixed sites. The stand-ins for Stripe are dead in a production build. A message from Stripe is verified against the raw text, turned away when it is for the other kind of key, and is only ever used as a pointer: the app then asks Stripe itself. A consent row is written before Stripe is asked for anything that can charge. At `off` and `interim` nothing changes for a shaper: `/pricing` is not found, the Your plan row, the strip and the delete line are not drawn, every billing action answers "not open", and the Clerk webhook's new-account email is untouched. Migration 0023 only adds, and is safe beside the code that is live today.

What was found is mostly at the edges, where Stripe has not yet been seen doing the thing the code plans for. Nobody has yet refunded or disputed a charge in the sandbox, so the road from a refunded charge to its plan is unproven, and the code says "the plan is ended" to the founder whether or not it ended one. That is the one critical finding. The warnings are: an account that can be closed from a Preview deployment while its plan goes on charging; a first payment left unfinished that locks Choose for a day with words pointing at a page that offers nothing; the wrong plan governing when an account holds two; a filter gap in the Shop's rude-name fix; and two places where tests pass without proving the claim they are named for.

Nothing here was run against Stripe or the database, by the rules of the review. Where a finding depends on what Stripe does and nobody has seen it, it says "plausible, not verified".

## Critical Issues

### CR-01: After a full refund the founder is told "the plan it paid for is ended" even when no plan was ended

**File:** `lib/billing/webhook.ts:269-277`, with `lib/contact/plan-notice.ts:63` and `lib/billing/end-plan.ts:72-80`
**Issue:** When Stripe says a charge was refunded in full, the app looks up the plan that charge paid for and cancels it (`endPlanOfCharge`). That lookup can come back empty three ways: the charge has no payment behind it that Stripe names (`end-plan.ts:74`), Stripe's list of invoice payments finds no bill for it (`end-plan.ts:77`, `stripe-client.ts:184-198`), or the plan cannot be read (`end-plan.ts:80`). In all three the answer is `nothing-to-end` and nothing is cancelled. The next lines then send the founder's note anyway (`webhook.ts:273-274` does not look at `ended.outcome`), and the note's fixed first line is "A charge was refunded in full on Shaper Assistant, and the plan it paid for is ended." The app's own test pins this: `lib/billing/webhook.test.ts:512-522` asserts the plan is still `active` and that the "refunded" note went out.

The sequence that goes wrong: the founder refunds a shaper in full in Stripe's dashboard; the lookup misses; the plan stays active; the sync that follows reads it as active and the shaper stays unlocked; the founder's email says the plan is ended, so he does nothing; the shaper is charged again at the next renewal. For a disputed charge it is quieter still: `webhook.ts:275-276` sends no note at all when nothing was ended.

What is certain: the words are wrong whenever nothing was ended, and the only log line that tells the truth ("there was no plan left to end") is an info line nobody reads. What is plausible, not verified: that the lookup misses on a real plan charge. In this product every charge is a plan's bill, so the "no plan" branch is reached only by a miss or by a plan that had already ended. The road used (`invoicePayments.list` filtered by payment intent, then the bill's `parent.subscription_details.subscription`) has never been walked against Stripe: 29-SANDBOX.md has no refund or dispute sitting, and 29-09's second sitting, which plans one, has not happened. Under Managed Payments Stripe is the seller, and what a charge and its bill look like there is exactly the kind of thing the first sitting found surprises in.

**Fix:** Make the note say what happened, and treat "refunded and nothing ended" as something the founder must act on. Keep the note where it is, before the read of Stripe, so a failed read still cannot lose it (the test at `webhook.test.ts:580` holds that).

```ts
// lib/billing/webhook.ts:271-277
const planEnded = ended.outcome === "ended";
const planFound = ended.subscriptionId !== null; // null: the road from the charge to its plan found nothing
if (refundedAt !== null) {
  const noted = await deps.noteRefund(stripeCustomerId, refundedAt);
  if (noted !== null) await tell(deps, { kind: "refunded", tier: ended.tier, interval: ended.interval, refundedBefore: noted.before !== null, planEnded, planFound }, stripeCustomerId);
} else if (planEnded || !planFound) {
  await tell(deps, { kind: "disputed", tier: ended.tier, interval: ended.interval, planEnded, planFound }, stripeCustomerId);
}
```

and in `lib/contact/plan-notice.ts` three first lines instead of one: "...and the plan it paid for is ended."; "...The plan it paid for had already ended."; and, when no plan was found, "...NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running." Log that last case as an error, not as info. Then walk one full refund and one dispute in the sandbox (29-09's second sitting) before the switch goes to `1`, and read back that the plan is `canceled` at Stripe.

## Warnings

### WR-01: From a Preview deployment an account can be closed while its plan goes on charging

**File:** `lib/billing/end-plan.ts:113`, with `lib/billing/stripe-client.ts:48-50` and `:123-131`, `lib/account/account-data.ts:151-162`
**Issue:** Deleting an account first ends its plan. `endPlanForOwner` asks Stripe whether the stored customer exists, and when Stripe answers "no such customer" it answers `done` with nothing ended, on the reasoning that a customer Stripe no longer has holds no plan. But "no such customer" is also exactly what Stripe says to a key of the other kind. `keyPlace` allows a test key anywhere that is not the live site, and Preview deployments read and write the production database. Account deletion is not gated by the go-live switch (it must not be), so on a Preview deployment that holds a test key: the shaper's live customer is asked for with the test key, Stripe says it does not exist, the app takes that as "nothing to end", deletes every board and the account's record, and asks Clerk to close the account. The live plan goes on renewing and nobody can sign in to cancel it.

This needs someone signed in on a Preview address who has a live plan, which today means the founder testing after go-live. It is conditional on a test key being set for Preview (not checked; no settings were read) and on Preview using the live site's sign-in. Every other billing road is already safe there because the switch is forced off on Preview; deletion is the one road that is not behind it.

**Fix:** Never read "missing" as "gone" when the record says there is something to end, and keep plan-ending off Preview altogether.

```ts
// lib/billing/end-plan.ts
if (!(await deps.stripe.customerExists(customerId))) {
  // A record that still holds a live plan, and a Stripe that says it has never heard of the customer:
  // far more likely the wrong kind of key than a deleted customer. Refuse, so the account is not closed.
  if (isLiveStatus(row?.paidStatus)) throw new Error("plan not ended: Stripe does not know this customer");
  return { kind: "done", plansEnded: 0, checkoutsExpired: 0 };
}
```

and in the factory that hands out the ender, answer null (which `endPlanOfAccount` already turns into "not ended, try again") when `VERCEL_ENV === "preview"`.

### WR-02: A first payment left unfinished can lock Choose for about a day, with words that point at a page offering nothing (plausible, not verified)

**File:** `lib/billing/plan-state.ts:39`, `lib/billing/checkout.ts:150-153`, `lib/billing/billing-copy.ts:230`, `lib/billing/plan-view.ts:143-146`
**Issue:** `incomplete` is Stripe's state for a plan whose first payment has not gone through (a bank check abandoned, a card declined at the confirm). The code counts it as a live plan (`LIVE_STATUSES`), so the next press on Choose stops at `have-plan` with `unlocked: false`, and the shaper reads "Your plan is waiting on a payment. Update your card in Your plan." Your plan, though, has no view for an `incomplete` plan: its tier is stored as null (a tier only rises on a paid bill), so `planViewOf` falls through to the last line and shows the free plan with only See Plans. Pay Now is offered only for `past_due` (`portal.ts:162`). So the shaper is told to fix it on a page that shows nothing to fix, and cannot start again until Stripe gives the plan up, about 23 hours later.

Whether Stripe's checkout page leaves an `incomplete` plan behind after a declined or abandoned first payment was not seen in the sandbox (the declined cards there were on a move up and a renewal). The code itself plans for the state, which is why this is raised; the same dead end exists for `unpaid`, which the present retry settings never reach.

**Fix:** Either end the unfinished plan and let the shaper start clean, or show it. The first is smaller and matches "nobody is sold a second plan":

```ts
// lib/billing/checkout.ts, before the have-plan answer
const plans = await deps.stripe.listSubscriptions(customerId);
const unfinished = plans.filter((plan) => plan.status === "incomplete");
if (unfinished.length > 0 && plans.every((plan) => plan.status === "incomplete" || !isLiveStatus(plan.status))) {
  // nothing was ever paid on these: close their checkouts, cancel them, and carry on to a new checkout
}
```

(the cancel belongs with the plan-ending requests, not the checkout's seven). If it is left as it is, give Your plan a view for it with the bill's pay page, and add a declined first card (4000 0000 0000 0341 at checkout, and the 3DS card abandoned) to the second sitting so the state is seen rather than guessed.

### WR-03: With two plans on one account, an unpaid one can govern over the paid one

**File:** `lib/billing/plan-state.ts:141-150`
**Issue:** `governingSubscription` puts every "live" status on one level, then prefers the higher tier, then the newest. `incomplete` and `unpaid` are live for this purpose but give no access (`reader.ts`, `paidStanding`). So an account holding an `active` GOOD plan and an `incomplete` or `unpaid` EPIC one (two tabs paying at once, or a plan made in Stripe's dashboard) is stored as the EPIC one: status `incomplete`, tier held back to what was paid. The shaper who is paying reads as FAIR until the founder sorts the two plans out; the "two plans" note does go to him. Two `active` plans are handled correctly (higher tier wins).

**Fix:** Rank by what gives standing before tier.

```ts
const strength = (status: string) => (status === "active" || status === "trialing" ? 3 : status === "past_due" ? 2 : isLiveStatus(status) ? 1 : 0);
// in the sort: strength(b.status) - strength(a.status) first, then tier, then newest
```

### WR-04: The rule that keeps the freshest read of Stripe, and "one note per change", are proven only against a stand-in written to agree with them

**File:** `lib/db/billing-writes.test.ts:214-312`, `lib/billing/__fixtures__/fake-billing.ts:8-10`, `lib/billing/sync.test.ts:311-357`
**Issue:** The one statement that stores a plan (`writePaidFactsStatement`: an update joined to a locked read of the same row, guarded on the time of the read, answering the row as it was and as it is) carries the two promises the whole design rests on: an older read never overwrites a newer one, and of two reads at once only one sees the change and sends the founder's note. The tests for the statement compare its SQL text and feed it canned rows (`answering([...])`); the tests named "two reads at once…" run against `fake-billing.ts`, whose header says its write "behaves as the real statement does". Nothing runs the statement against Postgres with two writers, and the phase summaries record no such run on the development branch. The behaviour of a locked sub-read inside an update, when a second writer is waiting on the lock, is the one part of this that is easy to get subtly wrong, and it is the part no test touches. The tests are honest about what they check; their names promise more.

There is also a small real gap in the rule itself: reads are ordered by when each sync began (`fetchedAt`, taken before the record is read and before Stripe is asked), not by when Stripe answered. A sync that began first but was slow to reach Stripe can hold the fresher answer and lose to one that began later and read earlier; the record is then stale until Stripe's next message or the next look at Your plan, and in one three-way ordering the founder can get the same "new plan" note twice. It heals itself, because every change at Stripe is followed by a message that begins after it.

**Fix:** One small script, run by the orchestrator against the development branch only, that fires two `writePaidFacts` at one test row at once (and one with an older `fetchedAt`) and reads back that exactly one answered a change and the older one answered nothing; record the output in the phase folder. In `sync.ts`, read the record before taking `fetchedAt`, so the stamp sits as close to the read of Stripe as it can.

### WR-05: Every refund and dispute test, and the charge-to-plan lookup, run against a pretend Stripe that already knows the answer

**File:** `lib/billing/__fixtures__/fake-billing.ts` (`addCharge`, `subscriptionOfCharge`), `lib/billing/end-plan.test.ts:297-316`, `lib/billing/webhook.test.ts:383-745`
**Issue:** In the fixture a charge is created holding the id of the plan it paid (`FakeCharge.subscriptionId`), and the pretend `subscriptionOfCharge` hands it back. The one test of the real request (`end-plan.test.ts:297`) hands a pretend SDK a bill already shaped with `parent.subscription_details.subscription`. So the tests prove the handler's order and its idempotence, which they do well, and prove nothing about whether Stripe's real answer has that shape for this account's charges. This is the evidence gap behind CR-01: forty tests are green and the road has never met Stripe.

**Fix:** After the second sitting's refund, save Stripe's real answer to `invoicePayments.list` for that charge (ids replaced) as a fixture and run the real `planEndingStripeOn` over it; and add the read-back "plan is `canceled` at Stripe" to the sitting's sheet as the pass line.

### WR-06: The Shop's rude-name fix is beaten by doubling one letter

**File:** `lib/shop/blocked-words.ts:133-140`
**Issue:** A word stretched to three of a letter is squeezed and caught (`Fuuuck`, `Shiiit`), and the strongest words are caught anywhere inside a word, but a word with one letter doubled is tested neither way: the squeeze at line 136 runs only when some letter appears three times in a row. Run against the code as it stands: `Fuuck Stick`, `Fucck Stick`, `Shiit Stick`, `Asshoole` and `Cuunt` all pass as clean names, while `Fuuuck` and `Shiiit` are refused. The quick task this range carries was written to close exactly this kind of name.

**Fix:** For the three STRONG_ANYWHERE words there is no honest word to protect, so squeeze every word for them, not only stretched ones; and try the squeezed word against the strong forms when the word has any doubled letter that the list's own spelling does not have.

```ts
const squeezed = collapseAll(word);
if (SQUEEZED_ANYWHERE.some((strong) => squeezed.includes(strong))) return true; // always, not only when stretched
if (/([a-z])\1/.test(word) && STRONG_SQUEEZED.has(squeezed)) return true;        // strong forms only, never the whole list
```

with `STRONG_SQUEEZED` built from `strongForms()` alone, so `as`, `bob` and `Bass` stay safe. Add the five names above to `blocked-words.test.ts`.

## Info

### IN-01: The order of the migration and the deploy matters more than usual this time

**File:** `drizzle/0023_billing.sql`, `lib/db/queries.ts` (`readAccountEntitlement`), `lib/db/shop-logo-queries.ts`, `lib/account/account-data.ts:152`
**Issue:** 0023 only adds (one table, eleven empty columns, two indexes) and the code live today never names any of it, so migrating first is safe. The other order is not: the new code names the new columns on every signed-in page load, on the Shop's logo read, and on both roads that delete an account, at `interim` too. Deployed before the migration, every signed-in shaper's plan would be unreadable and no account could be deleted.
**Fix:** None in code. Migrate production first, read the columns back, then deploy, as CLAUDE.md already says.

### IN-02: Pay Now's address is long-lived, unlike the five-minute portal link

**File:** `lib/billing/portal.ts:162-165`, `:197-202`, `lib/billing/stripe-client.ts:240-250`
**Issue:** The bill's pay page is Stripe's hosted invoice address, good for weeks, and it is handed to the browser as the place to go, so it lands in the browser's history. It is only ever given to the bill's own signed-in owner, is never stored or logged by the app, and shows no more than the bill. Threat T-29-25 reasons as if it were short-lived like the portal's. Also not yet learnt (29-SANDBOX.md): whether paying there with a new card moves the plan's own card, or leaves the failing one to fail again next time.
**Fix:** Accept and correct the threat model's wording, or drop Pay Now and offer Update Card alone, which the sandbox proved pays the bill in the same press.

### IN-03: `http://localhost:<port>` is accepted as a return site on the live site too

**File:** `lib/billing/return-path.ts:71-78`
**Issue:** Not reachable by an attacker: a browser sets the Origin header itself and Next refuses a Server Action from another origin. It is a loose end.
**Fix:** Allow the localhost form only when `process.env.NODE_ENV !== "production"`.

### IN-04: The press limits are per server instance

**File:** `app/actions/billing.ts` (the three limits of 30, 20 and 20 per ten minutes)
**Issue:** They are kept in memory, so on Vercel each instance counts on its own, as the code's own comment says. The limit that matters for money, ten consents an hour, is counted in the database and holds. `moveUpOffer` asks Stripe three things per press.
**Fix:** None needed for launch; if abuse is ever seen, count in the database as the consents do.

### IN-05: The tier-rise rule does not ask which plan the stored tier belonged to

**File:** `lib/billing/plan-state.ts:153-156`, `:173-175`
**Issue:** "A tier only goes up on a paid bill" compares Stripe's tier with the stored one, without checking the stored one describes the same plan. With one plan an account it makes no difference; with two it could lend an old plan's tier to a new unpaid one.
**Fix:** In `storedTier`, also require `stored.subscriptionId === subscription.id`.

### IN-06: A plan paid for on an account that has just been deleted is ignored in silence

**File:** `lib/billing/webhook.ts` (the `no-record` answer), `lib/billing/end-plan.ts:115-129`
**Issue:** Deletion closes the open checkouts and then ends the plans. A checkout opened in another tab in the second between those two steps and the record's removal stays payable for 31 minutes; if it is paid, Stripe's message names a customer no account holds and is logged as ignored. Very narrow, but the result is a charge nobody is told about. The same silence covers Clerk's `user.deleted` retries running out with a plan still live.
**Fix:** When a plan message for an unknown customer arrives, ask Stripe once whether that customer has a live plan and, if so, send the founder a note.

### IN-07: A move-up consent row carries no Stripe id, and "refunded before" does not survive a deleted account

**File:** `lib/billing/move-up.ts` (`startMoveUpFor`), `lib/db/account-deletion.ts`
**Issue:** A new-plan consent row gets its checkout's id attached; a move-up row gets nothing, so matching a consent to a charge later is by time alone. And the "once per shaper" refund mark lives on the account's record, which deletion removes, so a shaper who deletes and signs up again reads as never refunded. A second refund on the same day (the plan's charge and the move-up's) also reads "Refunded before: YES".
**Fix:** Attach the portal session's id to the move-up row; keep the refund's time on the consent rows (which are kept) or accept it.

### IN-08: A renewal whose messages are all lost locks a paying shaper three days after the period ends

**File:** `lib/entitlements/reader.ts` (`PAID_SLACK_DAYS = 3`)
**Issue:** Accepted in T-29-22 and it heals when Your plan is opened or any later message arrives. Recorded so it is not rediscovered.
**Fix:** None.

### IN-09: The production-build check of the stand-in runs with the switch pinned off

**File:** `playwright.prod.config.ts:52`, `e2e/prod/billing-stand-in.spec.ts:89-111`
**Issue:** `pbs3` shows no note and no plans page on a production build, but with `SHAPER_TIERS_LIVE=0` that is also true of a build whose stand-in guard is broken, because payment is closed either way. `pbs1`, `pbs2` and `pbs4` (the stand-in pages are not found) do prove the build-time guard. The unit test of the literal `NODE_ENV` read is what holds the action side.
**Fix:** Say so in `pbs3`'s comment, or add one production run with the switch on and assert the stand-in cookie still changes nothing.

---

_Reviewed: 2026-12-29T02:14:03Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## What was checked at Stripe afterwards, and what is done about each finding (the orchestrator, 2026-12-28)

- **CR-01, the lookup:** read back in the sandbox the same evening. For shaper A's charge of 105.02, Stripe's list of invoice payments names the bill, and the bill names the plan at `parent.subscription_details.subscription`, exactly as the code reads it. So a refund on a real plan charge does find its plan. The note's wrong words when nothing was ended are real and are fixed; the refund itself is walked at the second sitting.
- **WR-02:** Stripe's docs confirm that a declined card or an abandoned bank check leaves the plan `incomplete` for up to 23 hours, that the app may not touch that plan or its bill while the checkout is open, and that expiring the checkout is the way to cancel it. Fixed that way, and walked at the second sitting.
- **Fixed now:** CR-01, WR-01, WR-02, WR-03, WR-04 (the order of the stamp; the two-writer run on the development copy), WR-05, WR-06, IN-03, IN-05, and the comment of IN-09.
- **Accepted:** IN-01 (the order is in the go-live list), IN-02 (Pay Now stays; Update Card is offered first), IN-04, IN-06 (a window of about a second), IN-07, IN-08.
