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

What Stripe reports: products 2 of 2, prices 8 of 8, portal setups 4 of 4. The old normal setup is still on: Stripe made it the account's default one, and a default setup can't be switched off. The new setups are complete, and every portal link the tool makes names its own setup, so the sitting goes on. OPEN, for the catalogue tool before the second sitting: leave a default setup on but take the plan moves out of it, and let `--check` pass once that is so.

## Settings

What you saw:

What Stripe reports:

## Stripe's command-line tool

What you saw:

What Stripe reports:

## The test purchase

The app runs with the plans switched on, on this Mac. Claude starts it and gives the address, or the founder starts it himself:

```bash
SHAPER_TIERS_LIVE=1 npm run dev
```

What you saw:

What Stripe reports:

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

What you saw:

What Stripe reports:

## A failed renewal and a new card

A's new card:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal cus_VqzjSE8IpkxGys manage --flow card
```

Bill A's next month today:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts renew cus_VqzjSE8IpkxGys
```

Read A's plan:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts subscription cus_VqzjSE8IpkxGys
```

What you saw:

What Stripe reports:

## Cancelling

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal cus_Vqzo0OX2l6sULp manage --flow cancel
```

What you saw:

What Stripe reports:

