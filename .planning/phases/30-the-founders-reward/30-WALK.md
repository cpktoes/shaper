# Phase 30: what to walk

This is your list for two short sittings with test money, on the same day.

- **Sitting one:** about 25 minutes. You buy plans in the free month. Nothing is charged for the GOOD plan. The EPIC plan is paid for that day, with test money. (Your ruling of 2026-12-30.)
- **Sitting two:** under 10 minutes, about four and a half hours after sitting one. You see the GOOD plans' first payments.

**Sitting one can start from 12:40 PM Pacific on Thursday, December 31, 2026.** In the 24 hours before that, a free month can't be made to end the same day. Any later day works too, up to March 27, 2027.

## Before this branch is pushed again

This part is not a sitting. Do it any day before the push.

**The real database needs migrations 0023 and 0024 first.**

Why: the live site reads the new columns the moment this branch goes live. Without them it can't read anybody's plan. Both migrations only add, so today's site keeps working after them.

You run it yourself, from this branch. No agent does. `<file>` is the small file you write by hand with the real database's address in it.

1. Look first. Note the number after `drizzle migrations recorded:`.

   ```bash
   CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts
   ```

2. Run both migrations with one line.

   ```bash
   MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate
   ```

3. Look again, with the first line. This is the proof:

   - the `account_entitlements` line says `(19 of 19 columns)`
   - the `billing_consents` line says `(11 of 11 columns)`
   - `drizzle migrations recorded:` is two higher than before

4. Delete your file. A build on this Mac could pick it up.

The sittings below need none of this. They use the practice copy, which has both already.

## Who does what

**You:** sign up and sign in, type test cards, cancel on Stripe's page, confirm a move up, and paste one line. That line changes your Stripe test account, so it stays yours.

**The agent:** everything else. It starts the app, plays launch day, and reads every plan back from Stripe. Its lines are at the end of this page.

- **Use new test accounts only, never your own.** Yours holds the EPIC plan for nothing and is never charged. (D-21)
- **Leave this Mac on and awake from sitting one to sitting two.** The app has to hear Stripe when the first payments arrive.
- Nothing here touches the live site, and no real money moves. If something looks wrong, write a line under it and move on.

For any card: any future date, any three numbers, any name. Every price here is before tax. Stripe adds tax if there is any.

## Sitting one, about 25 minutes

- [ ] **1.** Stop any app you have running on this Mac, paste this one line in Terminal, then say `ready`.

  ```bash
  cd ~/Code/shaper/.claude/worktrees/photo-trace-int && npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
  ```

  You should see: `portal setups: 7 of 7 as expected`, and a last line that starts `catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode false`. Above them, four lines that start `made portal setup founders-` and one that starts `switched off portal setup founders`, or `nothing to change` if it was run before. A line that starts `left switched on: portal setup normal` is fine. The agent then tells you the app is up at localhost, port 3000.

- [ ] **2.** Sign up six new test accounts, A, B, C, D, E and F, then say `signed up` and wait for two clock times.

  **Finish buying by:** ______________ (after this a plan is charged at once, which is not what we are testing)

  **Come back at:** ______________

  Reload. You should read: all six on the GOOD plan, free. If App Default Settings shows **See the App As**, press **My own account** first. The days look odd, because a month is squeezed into a few hours. "Free through" says yesterday, and the first payment's day is today.

- [ ] **3.** As A: on the pricing page press **Monthly**, then **Keep GOOD Plan**, pay with 4242 4242 4242 4242, say `A bought`, and wait for one line back.

  You should read, in the window: "You pay nothing today. Your plan starts (the day), when your free month ends." Then the Terms of Service line, and "Email support@shaperassistant.com for a copy of this and our refund policy." Beside the box: "I agree that my plan renews until I cancel, and I ask for it to start on (the day)." Nothing says who is selling.

  On Stripe's page: $0.00 due today, then $3.00 a month starting on a date. Write the date:

  Back in the app: "Your GOOD plan starts (the day). You pay nothing until then." In Your plan: "First payment on (the day), when your free month ends."

- [ ] **4.** As B: press **Yearly**, then **Get EPIC Plan Now**, and pay with 4242 4242 4242 4242.

  You should read, in the window: "You pay today, and the EPIC plan opens right away." Beside the box: "I ask for it to start now." Nothing in the window says you pay nothing today. On Stripe's page: $60.00 due today. Back in the app: "You're on the EPIC plan." In Your plan: "Renews on" a day a year from today, and no line about a first payment. Then open a board, go to TEMPLATE and press Print Template: One Long Sheet has no padlock.

- [ ] **5.** As C: **Monthly**, **Keep GOOD Plan**, 4242 4242 4242 4242; then Your plan, **Move Up to EPIC Plan**. On Stripe's page, press the back arrow at the top without paying. Then **Move Up to EPIC Plan** again and pay: first with the card Stripe refuses, 4000 0000 0000 0002, then on the same page with 4242 4242 4242 4242.

  You should read, in Your plan above the button: "Move up to the EPIC plan and you pay today. It opens right away." In the window: "You pay today, and the EPIC plan opens right away." and "This takes the place of your GOOD plan. Nothing was charged for it." On Stripe's page: $7.50 due today.

  After the back arrow, in Your plan: still the GOOD plan, with "First payment on (the day), when your free month ends." Nothing was lost and nothing was charged.

  After the refused card: Stripe's page says the card was declined, and stays open. After 4242, back in the app: "You're on the EPIC plan." In Your plan: the EPIC plan at $7.50 a month, and "Renews on" a day a month from today.

  If the refused card sent you back to the app with no plan change, write that here, then press **Move Up to EPIC Plan** once more and pay with 4242:

- [ ] **6.** As F: **Monthly**, **Keep GOOD Plan**, 4242 4242 4242 4242; then Your plan, **Cancel Plan**, and confirm on Stripe's page.

  You should read, after the cancel, in Your plan: "Your plan is cancelled, and you won't be charged." with its last day.

  Did Stripe's page offer to take the plan back? Write yes or no:

- [ ] **7.** As D: **Yearly**, **Keep GOOD Plan**, 4242 4242 4242 4242.

  You should read, in the window: $24 a year, and "You pay nothing today." On Stripe's page: $0.00 due today.

- [ ] **8.** As E: **Monthly**, **Keep GOOD Plan**, with this other card: 4000 0000 0000 0341.

  You should read the same as A. Stripe saves this card now and fails it later, so E's first payment fails on purpose.

- [ ] **9.** Say `walked one`, with a line for anything that looked wrong.

## Sitting two, under 10 minutes

Start at or after the **Come back at** time above. The agent has already read every first payment back from Stripe, and tells you when it is ready.

- [ ] **10.** Sign in as A, D, B, C, F and E in turn, and open Your plan.

  You should read: A and D say "Renews on" a day. They were charged when the free month ended. B and C say "Renews on" the same day as in sitting one. They paid in sitting one and nothing more was charged. F is on the FAIR plan, with every board kept. E says "Your last payment didn't go through. Fix it by (a day) to keep your GOOD plan." That day is 14 days on.

- [ ] **11.** As A: Your plan, **Move Up to EPIC Plan**, confirm on Stripe's page, and say the amount it showed as due today.

  You should read, in the window: $7.50 a month. The amount should be close to $4.50. Write it:

- [ ] **12.** Say `day 61` and wait for the answer; then as D: reload, look at the pricing page, then Your plan, **Move Up to EPIC Plan**, confirm, and say the amount due today.

  You should read, on the pricing page: the EPIC plan at $120 a year, and nothing about being an early user. In the window: "The last day for half price was (a day)." and $120 a year. The amount should be close to $96. Write it:

- [ ] **13.** If a receipt reached A's inbox, open Link's own page from it, and say whether a plan or its price can be changed there. Don't change anything. Skip this if no email came.

- [ ] **14.** Say `walked two`, with a line for anything that looked wrong.

Any time after: read `30-WORDS.md`, in this folder. It has every new word, and six that are worth a second look.

## What the agent does for you

You can skip this part. Every line is here in full, so it could be run by hand if no agent is there. All are typed in the folder step 1 names. All work on the practice copy and in Stripe's test account, never on the live site.

### After `ready`: start the app, and leave it running until sitting two is over

```bash
SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts
```

It is up when it says `Ready: the app is up at http://localhost:3000 and Stripe's test messages reach it.` If it says Stripe's tool is not signed in, you sign it in with this line, choose the sandbox, and the agent starts the app again:

```bash
~/.stripe/bin/stripe login --new-session
```

### After `signed up`: two lines, in this order

First, launch day is now. This marks the six new accounts, because they were made before this moment:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
```

Second, the free month ends 200 minutes from now. This moves every marked account's launch to about a month ago:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --free-month-ends-in 200
```

- Both end `Read back from the record: everything is as it should be.` Both have the line `The site owner's own plan: EPIC, no end date`.
- The second also counts marked accounts made at or after their launch moment, and says that is allowed off production only. **Expect that here.** The six were marked a moment ago and stay marked.
- The other way round, the six would never be marked. They would stay on the FAIR plan.
- If the second line stops with "no launch moment has a free month that ends 200 minutes from now", it wrote nothing. It names the hour, in world time (UTC), from which it will work. The agent tells you that hour in Pacific time and waits. For this sitting it is 12:40 PM Pacific on December 31, 2026.
- The agent looks at the six accounts' own rows, to see that they hold the new launch moment. Then it tells you the two times and writes them in step 2. **Finish buying by** is 75 minutes after the second line. **Come back at** is four and a half hours after it: the free month ends after 3 hours and 20 minutes, and Stripe can take about an hour more to charge.

### After `A bought`: what Stripe really holds before the first payment

Nobody has seen this yet, and the app rests on it. Three lines: the first lists what happened, the second takes the checkout's id from it, and the third takes the customer's id from the second.

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts events --minutes 30
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts read <session id>
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts subscription <customer id>
```

It settles the two questions the code review left open, and writes Stripe's own words down either way:

1. **Does Stripe make a $0 bill and mark it paid?** (IN-01) Good: `last bill: none`, or a bill that is not marked `paid`. If there is a $0 bill marked `paid`, **stop before step 5**: the app would tell C "you already have a plan" and never sell the EPIC plan. That needs a fix before launch.
2. **What are the plan's status and dates?** (IN-02) Good: `status: active` or `status: trialing`, with a `billing anchor` at the free month's end and `still ahead`. The lines `period started` and `paid period ends` are written down too. If the status or the anchor is anything else, **stop**: the plan would not open before it is paid, and a failed first payment would get no 14 days.

It answers you in one line: go on, or stop.

### After `walked one`: read all six back

The same three lines for each account, with `--minutes 120` on the first, and one check of your Stripe test account:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check
```

- A, D, E and F: one GOOD plan each, at the half price, nothing charged, with a `billing anchor` at the free month's end. F's is set to end at that moment.
- B: one EPIC plan, `status: active`, with a $60.00 bill marked `paid` today. Its `period started` is today and its `paid period ends` a year from today. No `billing anchor` at the free month's end.
- C: one EPIC plan, `status: active`, with a $7.50 bill marked `paid` today, and a `paid period ends` a month from today. The GOOD plan is ended, with nothing charged for it at any time. In the `events` list the EPIC plan's bill is paid before the GOOD plan ends, never after. No plan is left `incomplete` from the refused card or from the page you backed out of. If one is, the agent writes Stripe's own words down and tells you: the app closes it at C's next press, but it should not outlast the sitting.
- If C's GOOD plan ended before the EPIC plan's bill was paid, or C holds both plans, or the EPIC plan is `active` with no paid bill: **stop**. That needs a fix before launch.
- The app is left running, and the practice copy is left as it is.

### Before sitting two: the first payments

The app must still be running. Then the `subscription` line again, for each account:

- A $3.00 and D $24.00, each paid, and neither before the free month ended.
- B $60.00 and C $7.50: paid in sitting one, and nothing more charged to either. Nothing was ever charged for C's GOOD plan.
- F: no plan running, and nothing charged at any time.
- E: a $3.00 bill, not paid, and the plan `past_due`.

If a bill is neither paid nor failed yet, the agent tells you when to look again.

### After `day 61`: 61 days have passed since launch

It works the date out by itself:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to "$(date -u -v-61d +%Y-%m-%dT%H:%M:%SZ)"
```

Expect the same note about accounts made after the launch moment. The last line is `Read back from the record: everything is as it should be.`

### After `walked two`: read it all once more, then put the practice copy back

The `subscription` line for each account again. Then:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check
```

The last line is `Read back from the record: everything is as it should be.`, and the line for the site owner's own plan reads as it did before sitting one. Then the agent stops the app it started, and writes the record in `30-SITTING.md`.
