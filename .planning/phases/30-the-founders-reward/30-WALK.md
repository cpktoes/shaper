# Phase 30: what to walk

This is your list for one sitting with test money. It takes about fifteen minutes.

## Before this branch is pushed again

This part is not the sitting. Do it any day before the push.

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

The sitting below needs none of this. It uses the practice copy, which has both already.

## Two things to know first

- **Use new test accounts only, never your own.** Yours holds the EPIC plan for nothing and is never charged. (D-21)
- **This copy says the seller's name and address are not set. That is right.** Yours go in the live site's settings alone. Don't write your address on this page or any other. (D-19)

Nothing here touches the live site, and no real money moves. If something looks wrong, write a line under it and move on.

## 1. Get the test copy ready

Stop any app you have running on this Mac. Every line is typed in this folder:

```
/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int
```

- [ ] Paste this. It makes Stripe's test account ready.

  ```bash
  npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
  ```

  You should see four lines that start `made portal setup founders-`, and `switched off portal setup founders`. Then `portal setups: 7 of 7 as expected`, and a last line that starts `catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode false`.

  A line that starts `left switched on: portal setup normal` is fine. So is `nothing to change`, if the line has been run before.

- [ ] Paste this, and leave it running. It starts the app with the plans switched on.

  ```bash
  SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts
  ```

  You should see it say the app is up. Open localhost, port 3000.

  If it says Stripe's tool is not signed in, paste this, choose the sandbox, and start the app again:

  ```bash
  ~/.stripe/bin/stripe login --new-session
  ```

## 2. Two new accounts, and launch day

- [ ] Sign up a new test account. Call it **A**. In a second browser, sign up another. Call it **B**.
- [ ] In each, open App Default Settings (the gear). If **See the App As** is there, press **My own account**.
- [ ] In each, open your picture's menu and press **Your plan**. Both read the FAIR plan. They were made after this copy's launch day, so they are not early users yet.
- [ ] Now play launch day. In a second Terminal window, in the same folder, paste this. It is the practice twin of the line you type just after the switch.

  ```bash
  npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
  ```

  You should see its counts, the line `The site owner's own plan: EPIC, no end date`, and a last line `Read back from the record: everything is as it should be.`

- [ ] Reload both. Your plan reads GOOD plan, "Free through" a day about a month away, "No card needed." The GOOD card on the pricing page says the same.

## 3. A pays half price

- [ ] As A, open the pricing page. Press **Start Paying Now**.
- [ ] The window says $3 a month, and "You pay today, and your free month ends today."
- [ ] Above the box it says the seller's name and address are not set on this copy.
- [ ] Press **Terms of Service**. It opens in a new tab. Come back. The box is as you left it.
- [ ] Tick the box and press **Continue to Payment**. Stripe's page says $3.00, plus tax if there is any.
- [ ] Pay with 4242 4242 4242 4242, any future date, any three numbers and any name.
- [ ] Back in the app, Your plan reads GOOD plan, $3 a month, half price.

## 4. A moves up at half price

- [ ] On Your plan, press **Move Up to EPIC Plan**. The window says $7.50 a month.
- [ ] Tick the box and go on. Write down what Stripe says is due today. It should be close to $4.50:
- [ ] Confirm. Your plan reads EPIC plan, $7.50 a month, half price.

## 5. B pays by the year, then day 61

- [ ] As B, open the pricing page. Press **Yearly**, then **Start Paying Now**. The window says $24 a year.
- [ ] Tick the box, go on, and pay with the same card. Your plan reads GOOD plan, $24 a year, half price.
- [ ] Now play day 61. In the second Terminal window, paste this. It works the date out by itself.

  ```bash
  npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to "$(date -u -v-61d +%Y-%m-%dT%H:%M:%SZ)"
  ```

  You should see a note that some marked accounts were made after the launch moment, and that this is allowed off production only. Expect it here and nowhere else. The last line is `Read back from the record: everything is as it should be.`

- [ ] Reload as B. On the pricing page the EPIC card says $120 a year, and nothing says you're an early user.
- [ ] On Your plan, press **Move Up to EPIC Plan**. The window says "The last day for half price was" and a day, and $120 a year.
- [ ] Tick the box and go on. Write down what Stripe says is due today. It should be close to $96:
- [ ] Confirm. Your plan reads EPIC plan, $120 a year, and no longer says half price.

## 6. Link's own page

Two minutes. Skip it if no email came.

- [ ] Open the inbox A signed up with. Open the receipt from Stripe or Link, and follow it to the page where a buyer manages a plan.
- [ ] Is there any way there to change the plan, or its price? Write down what it offers. Don't change anything:

## When you are done

- [ ] Say `walked` to Claude, with a line for anything that looked wrong and the two amounts you wrote down.
- [ ] Read `30-WORDS.md`, in this folder. It has every new word, and three that are worth a second look.

What happens next: an agent reads Stripe back and writes the record. It also puts this copy's launch day back where it was.
