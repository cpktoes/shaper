# Phase 29: what to walk

This is your list for the second test-money sitting. It takes about an hour. You can stop and start.

## Before this branch is pushed again

**One thing can't wait for go-live: the real database needs migration 0023 first.**

Why: the live site is at interim, and it reads the new plan columns the moment this branch's code goes live. If the columns are not there yet, the site can't read anybody's plan. The migration only adds, so the site that is live today keeps working after it.

You run it yourself, from this branch, the way the Database section of CLAUDE.md says. No agent does it. `<file>` is the small file you write by hand with the real database's address in it.

1. Look first. Note the number after `drizzle migrations recorded:`.

   ```bash
   CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts
   ```

2. Run the migration.

   ```bash
   MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate
   ```

3. Look again, with the first line. This is the proof, not the "success" line before it:

   - the `account_entitlements` line names all seventeen columns and says `(17 of 17 columns)`
   - the `billing_consents` line says `(11 of 11 columns)`
   - `drizzle migrations recorded:` is one higher than before (on the practice copy it went from 23 to 24)

4. Delete your file as soon as you are done. A build on this Mac could pick it up.

**The walk below needs none of this.** It uses the practice copy, which has the migration already. You can walk today and do this before the push.

## What this walk is

**Nothing here touches the live site, and no real money moves.** Every card below is a Stripe test card. Your boards here are the practice copy.

If something looks wrong, write a line under it and move on. The letters and numbers like (D-02) are the rulings each step shows you.

For every test card, use any future date, any three numbers for the code, and any name.

| Card | What it does |
|---|---|
| 4242 4242 4242 4242 | always pays |
| 4000 0000 0000 0341 | saves fine, then declines when it is charged |
| 4000 0027 6000 3184 | opens the bank's own check before it pays |

## Before you start

Stop any app you have running on this Mac. Every line is typed in this folder:

```
/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int
```

Start the app with this line, and leave it running. It turns the plans on and lets Stripe's messages reach the app. It asks you to type no secret, and shows none.

```bash
SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts
```

If it says Stripe's tool is not signed in, type this, choose the sandbox, and start the app again:

```bash
~/.stripe/bin/stripe login --new-session
```

- [ ] Open the app at localhost, port 3000.
- [ ] Sign in with the test account you bought GOOD with at the first sitting. Not your own: you were given EPIC by hand, so nothing would lock.
- [ ] Open App Default Settings (the gear). Under **See the App As**, press **My own account**.

## 1. Your plan

- [ ] Open your picture's menu. There is a **Your plan** row. Press it. (D-03)
- [ ] You bought GOOD and moved it up at the first sitting, so it reads EPIC plan, "$15 a month, plus tax where it applies." and "It renews on Jan 28, 2027." (D-03)
- [ ] There are three buttons: Update Card, Billing History and Cancel Plan. Nothing offers moving down, or changing between monthly and yearly.

## 2. Cancel, then keep

- [ ] On Your plan, press **Cancel Plan**. Stripe's page says when the plan ends and asks why. You can leave the question blank. Nothing else stands in the way. (D-05)
- [ ] Confirm, then press the way back to Shaper Assistant.
- [ ] Your plan says it is cancelled, names the last day, and says every board you've saved is kept. (D-05)
- [ ] Open RAILS, View Full-Size. Print has no padlock. EPIC is still yours until that day. (D-05)

Now keep it after all:

- [ ] On Your plan, press **Billing History**. On Stripe's page, press the button that takes the plan back. Your plan's own words call it "keep", and Stripe may call it "Reactivate". Write down what the button says:
- [ ] Come back. Your plan reads as it did in part 1. If it doesn't, wait a minute and open it again.

## 3. A card that fails

First, put a card on the plan that will fail:

- [ ] On Your plan, press **Update Card**. The page told you where to press: open the plan, then **Change payment method**. (D-03)
- [ ] Add 4000 0000 0000 0341 there and save. Come back to the app.

Now make Stripe charge it. In a second window of Terminal, in the same folder:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts renew cus_VtYVjtGBrJIJt1
```

- [ ] The line prints a new bill, and `the new bill was paid: no`.

It also says how it made the bill. If you walk within a day or two of buying, it moves this test plan to the yearly price, and the plan stays there. Later than that it keeps the plan monthly and makes today the billing day. Either is right.

- [ ] Reload a design page. A thin strip says "Your card didn't go through. Fix it by ... to keep your EPIC plan." The day is fourteen days from today. (D-06)
- [ ] Open the home page. The same strip stands over the Board Rack. (D-06)
- [ ] Nothing has locked. RAILS, View Full-Size, Print has no padlock. (D-06)
- [ ] Press the strip's cross on one page. It stays away on the others. A new tab shows it again.
- [ ] Press **Fix Card**. Your plan opens over the page. It names the same day, says every board is kept, and says what to press on Stripe's page. (D-06)

Now fix it:

- [ ] Press **Update Card**. On Stripe's page open the plan, press **Change payment method**, and save 4242 4242 4242 4242. That also pays what is owed, so there is nothing else to press.
- [ ] Come back. The strip is gone, and Your plan names a renewal day again. If the renew line moved the plan to yearly, it reads $120 a year. (D-06)

What you can't see today: after 14 days with no good card, the account drops to FAIR with every board kept. The app's own tests hold that.

## 4. A full refund

- [ ] Open Stripe's dashboard and make sure it says **Sandbox**. Find the customer `cus_VtYVjtGBrJIJt1`, open its latest payment, and refund it in full. (D-07)
- [ ] Reload the app. The padlocks are back. (D-07)
- [ ] Your plan says the EPIC plan has ended and the account is on the FAIR plan. (D-07)
- [ ] Every board is still on the rack. None is gone, and none changed between private and public. (D-07)

On the live site you refund the same way, by hand. If a shaper asks Stripe instead, Stripe emails you first, and you have 48 hours to answer. (D-07)

## 5. A second test account buys by the year, from RAILS

- [ ] Sign out. Open the pricing page (the link is at the foot of the home page), press **Yearly**, and press **Choose GOOD Plan**. The sign-in card opens.
- [ ] Sign up there with a second test email address. The window for the GOOD plan should open by itself, with nothing ticked. If it doesn't, write that down and press Choose GOOD Plan again.

First, a payment you walk away from:

- [ ] Tick the box and go on. Pay with 4000 0027 6000 3184. When the bank's test window opens, press nothing in it. Press the browser's Back button until you are in the app again.
- [ ] The app does not say you have a plan, and the padlocks are still there.
- [ ] On the pricing page press **Choose GOOD Plan** again, tick, and go on. Stripe's page should open as if nothing had happened. If the window says "Your last payment wasn't finished, so you weren't charged..." instead, wait a few minutes and press again. Write down which it was, and how long it took:
- [ ] Don't pay there. Press Stripe's own way back to Shaper Assistant.

Then get ready to buy for real:

- [ ] Set See the App As to **My own account** again.
- [ ] Sign in to the same account on your phone, over Wi-Fi, and leave the app open there on RAILS. Ask Claude for the address to type. If it won't open on the phone, use a second browser on the Mac.

On the Mac:

- [ ] Open a board from the presets, go to RAILS and move a slider. Remember where it is. Don't save.
- [ ] Press **View Full-Size**, then the padlocked **Print**. Press **See Plans**.
- [ ] Press **Yearly**, then **Choose GOOD Plan**. The window says $48 a year, that it renews, how to cancel, the 14-day refund, and that the plan starts straight away. (D-01)
- [ ] **Continue to Payment** is dimmed until you tick the box. (D-01)
- [ ] Tick it and go on. Pay with 4242 4242 4242 4242 and any United States address.
- [ ] You land back on RAILS, not on a thank-you page. A line says "You're on the GOOD plan." (D-02)
- [ ] The slider is where you left it, and Print has no padlock. (D-02)
- [ ] Bring the phone's browser to the front. Its padlocks go within a few seconds, and you did not sign out. If they don't, switch to another app for half a minute and come back. (D-02)
- [ ] On the pricing page the GOOD card says "Your plan". Nothing offers to sell GOOD again.

Buying from the phone itself is part of Phase 32's walk, on the real address.

## 6. Move up in the app

Got ten spare minutes? Do the list at the very end first. It has to come before this part.

Still the second account:

- [ ] On Your plan, press **Move Up to EPIC Plan**. If the pricing page opens, press **Choose EPIC Plan** there.
- [ ] Read the window. It says you pay the difference today, that Stripe's next page shows the exact amount, that your renewal day stays, and what EPIC costs from then. (D-01, D-04)
- [ ] It also says the refund counts from your first payment. Moving up brings no new 14 days. (D-12)
- [ ] Tick the box and go on. Write down the amount Stripe shows. You bought GOOD today, so it should be close to $72, plus tax if there is any: (D-04)
- [ ] Confirm with the card on file. You land back in the app, and EPIC is unlocked at once. (D-04)
- [ ] Your plan reads EPIC plan, $120 a year, with the same renewal day as before. (D-04)

## 7. Delete that account

Still the second account. Be sure it is that one.

- [ ] Open your picture's menu, then **Your data**, then **Delete my account…**. The box has one more line than before: the EPIC plan ends now, you aren't charged again, and what the refund rule is.
- [ ] Type DELETE and confirm. You are signed out.

Claude then reads Stripe and checks that its plan is cancelled there.

## 8. The emails

Look in the inbox of each account you bought with, and in its spam folder.

- [ ] Which emails came, and from whom? Write them down: (D-08)
- [ ] Open a receipt. Does it say what was charged, that it renews, how to cancel, and what the cancellation rule is? Write down any of the four that is missing: (D-08, D-10)
- [ ] If a reminder about a yearly renewal came, write down its words. It is not expected today.

If nothing came, write that. A sandbox often sends none, and the reading then moves to Phase 32.

Two things not to look for:

- An email from Shaper Assistant to the shaper. The app writes none. (D-08)
- Your own notes at support@. They are sent only from the live site, so nothing comes from this Mac. (D-09)

## 9. California

Only on or after 1 January 2027. Before that, skip it.

- [ ] Sign in with the first test account, which is on FAIR since part 4. Buy GOOD by the month with 4242 4242 4242 4242 and a San Francisco address. Write down the tax line on Stripe's page, and anything else that reads differently from the first sitting, where the tax was $0:

California taxes online software from that day. Stripe adds the tax by itself, and nothing has to be built.

## When you are done

- [ ] Say `walked` to Claude, with a line for anything that looked wrong. Say which parts you skipped.
- [ ] Read `29-WORDS.md`, in the same folder as this list. It has every new word, and eight that are worth a second look. Mark up any of them.

## If you have ten spare minutes

A move up that the bank turns down. Do this on the **second account, before part 6**.

- [ ] On Your plan, press **Update Card**. On Stripe's page open the plan, press **Change payment method**, and save 4000 0000 0000 0341.
- [ ] Back in the app, move up as in part 6, up to Stripe's page, and confirm once. Stripe says the payment did not go through. Don't pick another card there.
- [ ] Come back to the app. You are still on the GOOD plan, and nothing was charged. (D-04)
- [ ] Is there no failed-card strip? There should be none, because no renewal failed.
- [ ] What does Your plan say now? Write it down:
- [ ] What does the pricing page say when you press **Choose EPIC Plan** again? Write it down, then press Cancel:
- [ ] Put 4242 4242 4242 4242 back on the plan the same way, and carry on with part 6. Stripe may take the waiting payment as soon as you save it. If EPIC is unlocked then, part 6 is done. Write that down.
