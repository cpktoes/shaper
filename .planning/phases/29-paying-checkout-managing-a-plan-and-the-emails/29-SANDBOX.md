# Phase 29, first sitting: what the sandbox does

Test money only. Nothing here touches the live site or a real card. "A" is a test shaper on GOOD by the month, "B" one on GOOD by the year.

Every line is typed in this folder: `/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int`. A line that opens one of Stripe's pages prints a link good for five minutes; run it again for a fresh one.

## Before the sitting: the four setups

Read 2026-12-28 with `--check`: products 2 of 2, prices 8 of 8, portal setups 1 of 4. Missing: manage, move-up-month, move-up-year. To switch off: the old normal setup. The founder makes them with this one line, because it changes his Stripe test account:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
```

Then it is read back with `--check`.

What you saw: 2026-12-28, "made portal setup manage", "move-up-month" and "move-up-year", then `Could not finish: You cannot set active: false on your default PortalConfiguration.`

What Stripe reports: products 2 of 2, prices 8 of 8, portal setups 4 of 4. The old normal setup is still on: Stripe made it the account's default one, and a default setup can't be switched off. The new setups are complete, and every portal link the tool makes names its own setup, so the sitting goes on. Mended the same day (quick 261228-gjg): his second run printed `turned off plan changes in portal setup normal`, which stays on as Stripe's default, and ended `catalogue as expected: 2 products, 8 prices, 4 portal setups; livemode false on every object`.

## Settings

What you saw, 2026-12-28, on Billing > Revenue recovery > Retries in the sandbox:

- Card payments > Manage: three tries, 3, 5 and 7 days. Set.
- When the first payment attempt for a renewal fails: leave the subscription past-due.
- If all retries for a payment fail: cancel the subscription.
- Subscription is active when its most recent invoice is settled. Invoice status after all retries: leave the invoice past-due.
- Emails to customers (failed payments, expiring cards and the confirm-payment link on, upcoming renewals off) and Managed Payments refunds ("Email me for approval"): "emails and refunds done". He did not say whether a time for the yearly reminder was offered.

Stripe's help page says each number counts from the try before it, so the tries fall on days 3, 8 and 15 and the cancel on day 15.

What Stripe reports:

## Stripe's command-line tool

What you saw: yes to installing it. Version 1.57.0 installed 2026-12-28 with Stripe's own script (this Mac has no Homebrew), and `stripe login` done.

What Stripe reports:

## The test purchase

The app runs with the plans switched on, on this Mac. Claude starts it and gives the address, or the founder starts it himself:

```bash
SHAPER_TIERS_LIVE=1 npm run dev
```

What you saw, 2026-12-28: "bought the GOOD plan, padlocks are gone", and "tax line said $0". Bought with a new test account, because your own account was made EPIC by hand and shows no padlocks. "slider stayed put and the GOOD plan line showed".

What Stripe reports: customer `cus_VtYVjtGBrJIJt1`, plan `sub_1UrlPtGzfZJVvc42N1kVSLGw`, GOOD by the month, active, paid until Jan 28, 2027. Bill 6.00, tax 0.00 (US, CA), paid 6.00; one charge of 6.00, not refunded. Sold through Managed Payments.

What the app kept: one agreement, GOOD by the month, 600 cents, usd, with its checkout attached.

## Moving up

`portal-confirm` holds only if all of these are true, by the month and by the year. Anything else is `own-step`.

- The amount shown as due today equals the bill's total and the card charge.
- The charge is dated that day, and the renewal date did not move.
- A second confirm made no second charge.
- After the declined card the plan is still live on GOOD, with nothing left that Stripe will charge again by itself.
- The bank's check completed.

| Before, 2026-12-28 | Price | Status | Paid until | Last bill | Waiting change |
|---|---|---|---|---|---|
| A | GOOD by the month, 6.00 | active | Jan 21, 2027 | paid, 6.00 | none |
| B | GOOD by the year, 48.00 | active | Dec 21, 2027 | paid, 57.60 with UK tax | none |

A's move up:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal cus_VqzjSE8IpkxGys move-up-month --to high_month
```

B's new card:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal cus_Vqzo0OX2l6sULp manage --flow card
```

B's move up:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal cus_Vqzo0OX2l6sULp move-up-year --to high_year
```

What you saw, 2026-12-28:

- A, good card, two tabs: "they both say $7.01", then "confirmed in both tabs".
- B, after typing the card ending 0341 (declines when charged) on the new-card link: "$84.78 plan updated it says".

What Stripe reports:

- A: now EPIC by the month, active. One new bill of 7.01, paid by one charge of 7.01, both made the moment you confirmed. The second confirm charged nothing. Paid until Jan 21, 2027, as before. No waiting change.
- B: now EPIC by the year, active. One new bill of 84.78 (UK tax in it), paid by one charge of 84.78 the same minute. Paid until Dec 21, 2027, as before. **But the OLD card (ending 3184) paid it.** The new-card link made 0341 the customer's default card and left the plan's own card (`subscription.default_payment_method`) on 3184, and a plan's own card always wins. So the declined card has not been tried yet.

**What this means for the app.** A shaper who types a new card on that link would think they had changed it, and the plan would go on charging the old one: a failed renewal would stay failed. Stripe's docs agree on both halves: the link sets only the customer's default, and with Managed Payments the app may not change the plan's own card itself ("Customers can update it through the Customer Portal"). Next to try: Stripe's own front page (`portal <customer> manage`, no `--flow`), where the plan's card may be changed. Plan 29-05's card button waits for that answer.

**The answer, the same day.** On Stripe's front page, Wallet lists the cards and calls 0341 "Default", which says nothing about the plan. The plan's own page (Overview, then the plan) has "Payment method" with a **Change payment method** button. After he used it, `subscription.default_payment_method` was 0341: the plan's own card moved. So changing the card must go by the plan's page. There is no link straight to that page, so the app opens Stripe's front page and says where to press, and it can read whether the plan's card is still another one than the customer's default.

**A declined card, then the bank's check, the same day.** On the account he bought GOOD with (`cus_VtYVjtGBrJIJt1`), its card changed on the plan's page to 0341, then `portal cus_VtYVjtGBrJIJt1 move-up-month --to high_month`:

- Confirmed once: Stripe went to "Select a payment method" and said "We couldn't process your payment. Choose a payment method to use for Shaper Assistant Plan: GOOD." At Stripe the 8.99 was declined and nothing taken; the plan stayed GOOD and active with the move waiting (a pending update that expires after about a day; the bill's own next try is dated after that). Stripe's docs say the bill is voided and the move dropped when it expires, 23 hours after the press, so that later try never comes; this was read, not watched.
- On the same page he added 3184 and pressed Pay and save: the bank's window opened. While it was open the plan was still GOOD, active, nothing charged.
- Complete: "Plan updated", EPIC, "Bills monthly on the 28th, $16.29 due Jan 28, 2027". One charge of 8.99 on 3184, the same bill now paid, no waiting change, renewal date unmoved, and 3184 is the plan's card.
- For the app: after a declined move the plan is active with an OPEN latest bill, so an open bill alone is not a failed renewal; only `past_due` is.

**California tax from Jan 1, 2027.** The next bill is 15.00 plus 1.29. Same San Francisco address and same tax code as today's bills, which Stripe marked exempt with no tax. California's SB 122 taxes software used online from Jan 1, 2027, by the buyer's address. Stripe works it out and adds it by itself; our prices stay before tax.

## A failed renewal and a new card

Done on shaper C (`cus_VqzrFvY1rpSuTb`, EPIC by the month, Germany), not on A: the two ways first written here do not work.

- `--flow card` changes only the customer's default card, never the plan's own (see Moving up).
- `renew` moved B's billing date and Stripe made **no bill**, so nothing was charged and nothing failed. A short trial ended early, and one left to run out, each gave a bill of 0 on a plan already paid to 2027. What does bill today is moving the billing date AND asking for the time used to be billed, which only charges something on a plan that has run for some days:

```bash
~/.stripe/bin/stripe subscriptions update <plan id> -d "billing_cycle_anchor[type]=now" -d proration_behavior=always_invoice -d payment_behavior=allow_incomplete
```

The tool's `renew` was mended in plan 29-06 and tried by the founder the same day on A, billed hours before: it moved A from EPIC by the month to EPIC by the year, and Stripe made a bill of 105.02 and charged it to 4242 at once. So it makes a real bill at any age of a monthly plan. Seeing that bill fail is for the second sitting (29-09), with the plan's own card changed to 0341 first.

What he saw:

- A: the card had not been changed when the bill was made, so 3.32 was charged to A's good card (4242) and paid. Nothing learnt about failure.
- C: "Change payment method" on the plan's page, card ending 0341; the page then showed 0341. The form asked for a zip code and, for Stripe's Link, a phone number.
- C after the failed bill: Stripe's front page showed "Outstanding invoices", 3.95 with a **Pay now** button, and under Active plans the EPIC plan marked **Overdue**, "$3.95 was due Dec 28, 2026", Visa 0341.
- C: Change payment method, card ending 4242, saved; the plan's page showed 4242.

What Stripe reports:

- The bill of 3.95 was declined on 0341 (`card_declined`), left open, the plan `past_due`, nothing cancelled, the next try 3 days later: the 3, 5 and 7 day schedule holds.
- On saving 4242, Stripe charged the 3.95 to it at once and the plan was `active` again; about five seconds later 4242 became the plan's card and the customer's default. One press did all of it. He was asked not to press Pay now.
- Not learnt: whether paying the bill on its own pay page with a new card also moves the plan's card. So Update Card is the way to offer first.

## Cancelling

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal cus_Vqzo0OX2l6sULp manage --flow cancel
```

What you saw, 2026-12-28:

- One page, "Review your changes": "Your plan stays active until December 28, 2027.", then "Reason for cancellation (optional)" with eight choices, then Cancel plan. He left the reasons blank.
- "Plan canceled", "Access ends on December 28, 2027", "You still have access until then and can reactivate anytime."

What Stripe reports:

- B is still active on EPIC, set to end at exactly the end of the paid time, no reason kept, nothing refunded, no new charge. (December 28 and not 21 because the billing tests that day moved B's date.)
- Stripe sets the end as a date (`cancel_at`) and leaves `cancel_at_period_end` false.

## Verdicts

CARD_FIX: pays-by-itself
Changing the card with "Change payment method" on the plan's page at Stripe charged the missed bill to the new card in the same press and the plan was active again within seconds.

MOVE_UP_MECHANISM: portal-confirm
Stripe's own confirm page showed the right amount, charged once with two tabs open, kept the old plan on a declined card and while the bank was being asked, and moved up only when paid.

CLI: yes
He said yes, installed Stripe's command-line tool himself and signed it in to the sandbox only; its sign-in stopped working once the same day and `stripe login --new-session` mended it.

## The second sitting

The steps are in `29-WALK.md`. Each part takes what the founder saw, then what Stripe reports.

Before it, 2026-12-28: the catalogue check passes, the practice database has all its columns, and `cus_VtYVjtGBrJIJt1` is on EPIC by the month, active, not set to end.

### 1. Your plan

What you saw:

What Stripe reports:

### 2. Cancel, then keep

What you saw:

What Stripe reports:

### 3. A card that fails

What you saw:

What Stripe reports:

### 4. A full refund

What you saw:

What Stripe reports:

### 5. A second test account buys by the year, from RAILS

What you saw:

What Stripe reports:

### 6. Move up in the app

What you saw:

What Stripe reports:

### 7. Delete that account

What you saw:

What Stripe reports:

### 8. The emails

What you saw:

What Stripe reports:

### 9. California

What you saw:

What Stripe reports:

### The ten spare minutes: a move up the bank turns down

What you saw:

What Stripe reports:
