# Your test-money walk

Two short sittings on Thursday, December 31, 2026. This is the only page you need. No real money moves, and nothing here touches the live site.

- **Sitting one, about 25 minutes.** Start whenever you're ready. You buy plans in a pretend free month.
- **Sitting two, about 10 minutes.** Come back at about **5:15 PM Pacific**. You see the first payments.

**Finish buying by 2:05 PM Pacific.** The pretend free month ends at 4:10 PM. If you start after 12:50 PM, all three times move later, and the agent tells you the new ones.

## Before you start

- **Chrome,** and **Terminal.**
- **Stripe's dashboard,** signed in, in a second tab. It must say **Sandbox**.
- **This Mac plugged in and awake,** lid open, until sitting two is over. The app has to hear from Stripe at 4:10 PM.
- Nothing else running at localhost:3000. If you started an app there, stop it.

Four things that hold all the way through:

- **Open the app only as http://localhost:3000.** No other address can take a payment, and neither can your phone.
- **For every card:** any future date, any three numbers, any name, any United States address. If Stripe fills in somebody's details, press **Pay without Link**.
- **Prices here are before tax.** Stripe adds tax if there is any.
- **Never use your own account.** Yours has the EPIC plan for nothing.

If you see something else than what is written, write a line under the step and go on. If you can't go on, say `stop` and what the screen shows.

## Sitting one, about 25 minutes

- [x] **1. Get Stripe ready.** (2 minutes) Paste this in Terminal, press Return, then say `ready`.

  ```bash
  cd ~/Code/shaper/.claude/worktrees/photo-trace-int && npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
  ```

  You should see: a last line that starts `catalogue as expected: 2 products, 8 prices, 7 portal setups`. If not, read the agent the last line.

  Wait until the agent says the app is up. Then open http://localhost:3000.

- [x] **2. Sign up six test accounts.** (4 minutes) Press **Sign in** and type the address. The code is always **424242**, and no email is sent. If it asks for a password, use one for all six. Sign out between them, from your picture at the top.

  Do them in this order, so you end as A:

  ```
  walk-f+clerk_test@example.com
  walk-e+clerk_test@example.com
  walk-d+clerk_test@example.com
  walk-c+clerk_test@example.com
  walk-b+clerk_test@example.com
  walk-a+clerk_test@example.com
  ```

  Say `signed up`, and wait for "go" and two times.

  **Finish buying by:** ______________  **Come back at:** ______________

  You should see: your picture at the top, each time. If 424242 isn't taken, use six addresses of your own. Those codes may land in spam.

- [x] **3. As A: the GOOD plan, by the month.** (3 minutes) Open http://localhost:3000/pricing. Press **Keep GOOD Plan**, tick the box, and press **Continue to Payment**. Pay with **4242 4242 4242 4242**.

  You should see, in this order:
  - in the window: "You pay nothing today. Your plan starts Dec 31, 2026, when your free month ends."
  - on Stripe's page: $0.00 due today
  - back in the app: "Your GOOD plan starts Dec 31, 2026. You pay nothing until then."

  The GOOD card says it is free through yesterday. That's right: a whole month is squeezed into today. Stripe may write the day as January 1. That's fine too.

  If there is no **Keep GOOD Plan** button, or the app says "Payment isn't open yet.", say `stop`.

  Say `A bought` and go on. If the agent answers "stop", stop there.

- [x] **4. As D: the GOOD plan, by the year.** (2 minutes) The same, but press **Yearly** first. Pay with **4242 4242 4242 4242**.

  You should see: $24 a year in the window, and $0.00 due today at Stripe.

- [x] **5. As E: a card that will fail tonight.** (2 minutes) The GOOD plan by the month, like A, but pay with **4000 0000 0000 0341**.

  You should see the same as A. Stripe takes this card now and fails it later, on purpose.

- [x] **6. As C: move up to the EPIC plan, with two cards that don't go through first.** (5 minutes) Start only when the agent has said "go on" about A.

  1. Buy the GOOD plan by the month with **4242 4242 4242 4242**, like A.
  2. Open the pricing page again and press **Choose EPIC Plan**. Tick, and go on. Stripe's page says $7.50 due today. Pay with **4000 0000 0000 0002**.

     You should see: Stripe says the card was declined, and its page stays open.
  3. On that same page, pay with **4000 0027 6000 3184**. A test page for your bank opens. **Press nothing on it.** Press Chrome's Back button until you're in the app again. Say `declined`.
  4. Open your picture's menu, then **Your plan**.

     You should see: "GOOD plan", and "First payment on Dec 31, 2026, when your free month ends." Nothing was lost.
  5. There, press **Move Up to EPIC Plan**. The pricing page opens. Press **Choose EPIC Plan**, tick, and pay with **4242 4242 4242 4242**.

     You should see: "You're on the EPIC plan."

  If the app says "Your last payment wasn't finished, so you weren't charged", wait two minutes and press again. If it says "You pay nothing until then" after you paid in part 5, write that down. If you let the bank's payment through by mistake, C has the EPIC plan already: say so and go to step 7.

- [x] **7. As F: cancel before the first payment.** (2 minutes) Buy the GOOD plan by the month with **4242 4242 4242 4242**. Open **Your plan** and press **Cancel Plan**. Confirm on Stripe's page, which opens in a new tab.

  You should see, in Your plan: "Your plan is cancelled, and you won't be charged." Its last day reads as yesterday. That's the squeezed month again.

- [x] **8. As B: the EPIC plan by the year, and the bank asks first.** (3 minutes) Open any board and go to **TEMPLATE**. In the same tab, open http://localhost:3000/pricing. Press **Yearly**, then **Get EPIC Plan Now**. Stripe's page says $60.00 due today. Pay with **4000 0027 6000 3184**, and this time **let the payment through** on the bank's page.

  You should see: you're back on TEMPLATE, and it says "You're on the EPIC plan." Press **Print Template** and pick **One Long Sheet**. **Download PDF** has no padlock.

- [x] **9. Still B: a full refund.** (2 minutes) In Stripe's dashboard, check that it says **Sandbox**. Open **Payments**, find the one for $60.00 at the top, press its three dots, and refund all of it. Refund only. Delete nothing there. Then go back to TEMPLATE, reload, and say `refunded`.

  You should see: the padlock is back on **Download PDF** for One Long Sheet. **Your plan** says "GOOD plan" and that it is free. If not, wait a minute and reload.

- [x] **10. Still B: a payment the buyer disputes.** (2 minutes more. Skip it if you've had enough.) On the pricing page press **Get EPIC Plan Now**, by the month. Pay $7.50 with **4000 0000 0000 0259**. Wait a minute, reload, and say `disputed`.

  You should see: the EPIC plan ends by itself, and Your plan says "GOOD plan", free, again. If the EPIC plan is still there after five minutes, say so and go on. The agent looks at whether Stripe sent it at all.

- [x] **11. Say `walked one`,** with a line for anything that looked wrong. Leave the Mac on.

**If the finishing time comes too soon:** steps 3 to 7 must be done by then. Steps 8 to 10 can run past it. The window then says "You pay today, and your free month ends today." That's right.

## Sitting two, about 10 minutes

Start when the agent says it is ready, at or after the **Come back at** time. The days below are right for December 31.

- [x] **12. As B,** still signed in: reload, and open **Your plan**. (1 minute)

  You should see: "FAIR plan", and "Your EPIC plan has ended."

- [x] **13. As C, then as F:** open **Your plan**. (2 minutes)

  You should see: C has the EPIC plan and "Renews on Jan 30, 2027." F has the FAIR plan and "Your plan has ended. You're on the FAIR plan. You keep every board."

- [x] **14. As E:** open **Your plan**. (1 minute)

  You should see: "Your last payment didn't go through. Fix it by Jan 14, 2027 to keep your GOOD plan."

- [x] **15. As A: move up after the first payment.** (2 minutes) Open **Your plan**.

  You should see: "Renews on Jan 31, 2027."

  Press **Move Up to EPIC Plan**, then **Choose EPIC Plan** on the pricing page. Tick, go on, and confirm on Stripe's page.

  You should see: about $4.50 due today, then "You're on the EPIC plan." Write the amount: $4.78, with California's tax, which starts on January 1

- [x] **16. As D: move up after the 60 days.** (2 minutes) Say `day 61` and wait for "go". Sign in as D, open the pricing page, and press **Yearly**.

  You should see: the EPIC plan at $120 a year.

  Press **Choose EPIC Plan**. The window says "The last day for half price was" and a day. Tick, go on, and confirm.

  You should see: about $96 due today. Write the amount: $103.33, with tax

- [x] **17. Still D: delete the account.** (1 minute) Be sure it is D. Open your picture's menu, **Your data**, **Delete my account…**

  You should see, in the box: "Your EPIC plan ends as soon as your account is deleted, and you aren't charged again."

  Type DELETE and press **Delete my account forever**. You're signed out. If it says the account or the plan couldn't be ended, say `stop`.

- [x] **18. Say `walked two`,** with a line for anything that looked wrong. That's all of it.

## What the agent does for you

You can skip this part. Every line is typed in the folder step 1 names. All of them work on the practice copy and in Stripe's test account. None may carry `--live` or `--production`.

The real database needs three changes before the pages go up. They are on `32-GO-LIVE.md`, under Friday, and nothing here needs them.

### In the morning, before he sits down

1. **The practice copy.**

   ```bash
   npx --no-install vercel env run -- npx --no-install tsx scripts/check-preference-columns.ts
   npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check
   npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check
   ```

   The first must say `(19 of 19 columns)`, `(11 of 11 columns)`, `(5 of 5 columns)` for `plan_choices` and `(7 of 7 columns)` for `email_answers`. Without the last two, step 17 ends the plan and then can't delete the account. Keep the second one's line for the site owner's own plan. The third may exit 1 until he has done step 1. If it already passes, tell him he can skip the line in step 1.

2. **A new build,** after the last change to the app. An older one refuses every payment.

   ```bash
   SHAPER_TIERS_LIVE=1 npx vercel env run -- npm run build
   ```

   No file of production settings may be in the folder. The build names the settings files it used: only this Mac's own practice one may be there. If it names another, stop, delete nothing, and ask him. From its list of pages, write down whether the home page, the pricing page and a design page are made fresh on every visit.

3. **Start it once,** see that it comes up, and stop it. Nobody has signed in on a built app on this Mac yet, so his first sign-up is the first proof of that.

### After `ready`: start the app, and leave it running until sitting two is over

See first that nothing holds port 3000. Never stop a program you didn't start.

```bash
SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts --built
```

Start it so that it outlives you, keep what it prints, and write its process number on the record's page. It is up when it says:

```
This is the built app, the way the live site runs it.
Ready: the app is up at http://localhost:3000 and Stripe's test messages reach it.
```

- **If it isn't up in five minutes,** or something in the app has to be mended the same day, use the same line without `--built` and write that down. That app may have **See the App As** in App Default Settings. If it does, he presses **My own account** there.
- **If it says Stripe's tool is not signed in,** he types this, chooses the sandbox, and you start the app again:

  ```bash
  ~/.stripe/bin/stripe login --new-session
  ```

- **On a built app** there is no See the App As, and a mend needs a new build. No note goes to support@ from this Mac. What would have been a note shows only in what the app prints.

### After `signed up`: two lines, in this order

First, launch day is now. This marks the six, because they were made before this moment:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
```

Then work out the minutes until 4:10 PM Pacific on December 31, never fewer than 200:

```bash
END=$(TZ=America/Los_Angeles date -j -f "%Y-%m-%d %H:%M:%S" "2026-12-31 16:10:00" +%s)
MINUTES=$(( (END - $(date +%s)) / 60 ))
if [ "$MINUTES" -lt 200 ]; then MINUTES=200; fi
echo "minutes: $MINUTES"
TZ=America/Los_Angeles date -v+"$((MINUTES - 125))"M "+Finish buying by: %-I:%M %p"
TZ=America/Los_Angeles date -v+"$((MINUTES + 65))"M "+Come back at: %-I:%M %p"
```

Look, read the time the free month ends, then run it. `<minutes>` is the number above:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check --free-month-ends-in <minutes>
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --free-month-ends-in <minutes>
```

- The first line and the last end `Read back from the record: everything is as it should be.` The look ends `This was a look: nothing was written.` All have the line `The site owner's own plan: EPIC, no end date`.
- **The order matters.** The other way round, the six are never marked and stay on the FAIR plan.
- It also counts marked accounts made at or after their launch moment, and says that is allowed off production only. Expect that here.
- If it says "no launch moment has a free month that ends" then, it wrote nothing, and it names the hour from which it will work.
- See in the record that all six hold the new launch moment. Tell him "go" and the two times, and write them in step 2 and on the record's page.
- **On any later day** the minutes are 200, the days written in the steps move with it, and he needs six new addresses.

### After `A bought`: what Stripe really holds before the first payment

He goes on with steps 4 and 5 while you read. The first line lists what happened, the second takes the checkout's id from it, and the third takes the customer's id from the second.

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts events --minutes 30
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts read <session id>
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts subscription <customer id>
```

Write Stripe's own words down either way, and answer him in one line, "go on" or "stop", before step 6:

1. **Does Stripe make a $0 bill and mark it paid?** Good: `last bill: none`, or a bill that isn't `paid`. If there is a $0 bill marked `paid`, say **stop**: the app would tell C "You already have a plan, and it's unlocked." and never sell the EPIC plan.
2. **What are the plan's status and dates?** Good: `status: active` or `status: trialing`, with a `billing anchor` at the free month's end and `still ahead`. Anything else, say **stop**: the plan would not open before it is paid, and a failed first payment would get no 14 days.

If the finishing time is near and one of steps 3 to 7 isn't done, tell him at once.

### After `declined`: C, before the payment that goes through

Read C's plans at once with `subscription`, while he looks at Your plan. One GOOD plan, live, with nothing charged. Beside it there may be one `incomplete` EPIC plan with refused or unfinished charges. Write down what Stripe calls it. His next press must open a new payment page and close the old one. Nobody has seen any of this beside a waiting GOOD plan.

### After `refunded`, and after `disputed`

The `events` line doesn't list refunds or disputes. Read them in two places: B's `subscription`, where the charge says `refunded:` and `disputed:`, and what the app printed:

- `Stripe webhook: charge.refunded, the plan the charge paid for was ended and the customer's plan was read from Stripe again`
- the same with `charge.dispute.created`

After each, B holds no live plan at Stripe. If there is no `charge.dispute.created` at all, Stripe didn't send it. Write that down as Stripe's: on the live site a dispute would then be ended by hand. If the message came and the EPIC plan is still live, it is a fault of the app.

### After `walked one`: read all six back

The `subscription` line for each account, with `events --minutes` as far back as sitting one began, then `scripts/stripe-catalog.ts --check`, which must now exit 0.

| Account | Plan | Price before tax | Charged | What Stripe must hold now |
|---|---|---|---|---|
| A | GOOD, by the month | $3.00 | when the free month ends | one live plan, nothing charged |
| B | EPIC, by the year | $60.00 | at once, then refunded | plan ended |
| B, step 10 | EPIC, by the month | $7.50 | at once, then disputed | plan ended, none left live |
| C | GOOD, by the month | $3.00 | never | plan ended, nothing charged |
| C | EPIC, by the month | $7.50 | at once | one live plan, bill `paid` today, paid to a month from today |
| D | GOOD, by the year | $24.00 | when the free month ends | one live plan, nothing charged |
| E | GOOD, by the month | $3.00 | tried when the free month ends | one live plan, nothing charged |
| F | GOOD, by the month | $3.00 | never | set to end at the free month's end, nothing charged |

- **Stop, and it needs a mend before launch:** C's GOOD plan ended before the EPIC plan's bill was paid; C holds both plans; the EPIC plan is `active` with no paid bill; anything was charged at the bank's page he walked away from.
- No plan of C's is left `incomplete`.
- **In what the app printed, none of these should be there.** If one is, stop:
  - `A PAYMENT FOR A PLAN FROM A CUSTOMER NO ACCOUNT HERE HOLDS`: a payment came in for somebody the app doesn't know. On the live site this sends a note to support@.
  - `Stripe does not know this customer and the record holds a live plan`: the key belongs to another Stripe account, or somebody deleted that customer. The shaper reads "try again" and keeps the plan.
- Leave the app running, and the practice copy as it is.

### Before sitting two: the first payments

See that the app is still up. Then the `subscription` line for each account:

- A $3.00 and D $24.00: `paid`, and neither before the free month ended.
- C: nothing more than the $7.50 of sitting one. B: no live plan.
- F: no live plan, and nothing charged at any time.
- E: a $3.00 bill, not paid, and the plan `past_due`.

If a bill is neither paid nor failed yet, tell him when to look again. **A must not move up while its $3.00 bill is still a draft.** If he does, both amounts are charged within the hour. Write both down: they should add up to about $7.50.

A bill made after 4 PM Pacific is dated January 1 by Stripe, so California's new tax may be on it. That isn't a fault.

### After `day 61`: 61 days have passed since launch

A's move up must be done first. The line works the date out by itself:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to "$(date -u -v-61d +%Y-%m-%dT%H:%M:%SZ)"
```

Expect the same note about accounts made after the launch moment. The last line is `Read back from the record: everything is as it should be.` Then tell him "go".

### After `walked two`: read it all once more, then put the practice copy back

The `subscription` line for each account again. D's plan is ended at Stripe, seconds before or after the account went. Then:

```bash
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check
```

The last line is `Read back from the record: everything is as it should be.`, and the line for the site owner's own plan reads as it did in the morning. Then stop the app by the process number on the record's page and no other, and finish the record in `30-SITTING.md`.
