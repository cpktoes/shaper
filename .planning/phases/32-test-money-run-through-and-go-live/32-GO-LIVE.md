# Going live: your one checklist

Plans start on **Monday, January 4, 2027**. This page takes the place of the three "leaves for go-live" lists.

- **Friday:** the new site goes up, with plans still off. It is the only push.
- **The weekend:** the keys and the prices.
- **Monday:** plans on, and one real purchase.

**You** type every line for the real site, set every setting and give the word for the push. **An agent** does the rest, and never types a line that touches the real database or real money.

- Work from top to bottom. Tick as you go.
- If you see something other than what is written here, stop and ask. Nothing on this page is so urgent that you should guess.
- A line that starts "Refusing" has changed nothing.
- Never paste a key into a chat, an email or a page.
- Dashboards change their words. If a button isn't there, stop and ask.

Every Terminal line is typed in this folder:

```bash
cd ~/Code/shaper/.claude/worktrees/photo-trace-int
```

## Three things you'll do more than once

**A. Make the key file.** You do this on Friday and again on Monday. It is a small file in Downloads, never in the project folder, because a build there could pick it up.

For each line: paste it in Terminal and **don't press Return yet**. Go and copy the value on the website. Come back and press Return. The line takes whatever you copied last, so the order matters.

1. Neon, the **production** branch, **Connect**, connection pooling **on**. Copy the connection string.

   ```bash
   (umask 077; printf 'DATABASE_URL="%s"\n' "$(pbpaste)" > ~/Downloads/live-keys.txt)
   ```

2. The same place, connection pooling **off**.

   ```bash
   printf 'DATABASE_URL_UNPOOLED="%s"\n' "$(pbpaste)" >> ~/Downloads/live-keys.txt
   ```

3. The Clerk key named `launch`, made on January 1 and kept in your password manager. It starts `sk_live_`. (Clerk shows a key only once, when it is made. If you don't have it: Clerk, the switch at the top on **Production**, **API keys**, **+ Add new key**. Never delete the older key: the live site uses it.)

   ```bash
   printf 'CLERK_SECRET_KEY="%s"\n' "$(pbpaste)" >> ~/Downloads/live-keys.txt
   ```

4. Check it. This shows a number, never a key.

   ```bash
   grep -cE '="(postgres[^ ]{40,}|sk_live_[A-Za-z0-9]{20,})"$' ~/Downloads/live-keys.txt
   ```

   You should see `3`. If not, delete the file with the next line and start again.

   ```bash
   rm ~/Downloads/live-keys.txt
   ```

5. Empty what you copied, so a key can't be pasted by mistake. This shows nothing.

   ```bash
   pbcopy < /dev/null
   ```

**B. Add a setting in Vercel.** Open the project, then **Environment Variables**. Type the name and the value, choose **Production** only, and press **Save**. If the same name is already there for **Development**, leave that one alone: it is this Mac's. A setting does nothing until the next deploy.

**C. Make a new deploy.** In Vercel, open **Deployments** and find the newest one marked **Production**. Press its three dots, **Redeploy**, and **Redeploy** again. Wait until it says **Ready**. It took about two minutes last time.

## Done already

- [x] **Vercel's paid plan.** You're on Pro (December 30).
- [x] **No launch email.** Resend says signing up isn't a yes to email like this, and it could pause the account that carries your Contact page. The thank-you is in the app.

## Any day from today

All in Stripe's **live** dashboard. If the top says Sandbox or Test, switch first. About ten minutes.

- [ ] **1. You: what happens when a card fails.** Billing, **Revenue recovery**, **Retries**, then **Manage** beside card payments. Three tries: 3, 5 and 7 days. After the first failure, leave the subscription past due. If all retries fail, **cancel the subscription** and leave the invoice past due.
- [ ] **2. You: Stripe's emails to shapers.** Settings, Billing, **Subscriptions and emails**. Failed payments on, expiring cards on, the link to confirm a payment on, upcoming renewals **off**. If it offers a time for the yearly reminder, choose 30 days.
- [ ] **3. You: refunds shapers ask Stripe for.** Settings, **Managed Payments**. Choose **Email me for approval**.
- [ ] **4. You: the account's own number.** Settings, **Account**. Copy the ID that starts `acct_` into your notes. It isn't secret. You need it in step 21. While you're there, look at the dashboard's first page. If Stripe still asks you for something, such as a bank account to pay you into, give it now.

You can't break anything here: nobody can buy yet. Don't make a live key yet. Stripe shows it once, and you want to use it that same minute.

**If you have ten more minutes before Friday, do step 23 now.** Then a word you want changed goes up with the push.

## Friday, January 1: the new site goes up

About 40 minutes of your time, with a wait in the middle for the tests. Nobody can buy after this. Shapers can read the plans, the new terms and the day.

- [x] **5. An agent: everything is checked.** Thursday's two sittings came out clean, the payment code was reviewed, and every test passed on the very code that goes up. Don't start before it says so.
- [x] **6. You: make the key file** (A above).
- [x] **7. You: look at the real database.** This only reads.

  ```bash
  CHECK_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/check-preference-columns.ts
  ```

  You should see `(6 of 19 columns)` on the `account_entitlements` line, and the word `missing` on the lines for `billing_consents`, `plan_choices` and `email_answers`. That is right for now. The last line is `drizzle migrations recorded:` and a number, most likely 23. **Write it down:** 23

  If it already says `(19 of 19 columns)`, your file points at the practice copy. Stop.
- [x] **8. You: add what paying needs.** It only adds. Today's site keeps working.

  ```bash
  MIGRATE_ENV_FILE=~/Downloads/live-keys.txt npx --no-install drizzle-kit migrate
  ```

  You should see `migrations applied successfully!` That line alone proves little, so go on to step 9.
- [x] **9. You: look again,** with the line from step 7. This is the proof.

  You should see `(19 of 19 columns)` for `account_entitlements`, `(11 of 11 columns)` for `billing_consents`, `(5 of 5 columns)` for `plan_choices`, `(7 of 7 columns)` for `email_answers`, and a number **three higher** than the one you wrote down.

  If one is missing, stop. **Nothing may be pushed until this reads right,** not even a private copy: private copies read the real database too.
- [x] **10. You: a first look at the early users.** It writes nothing.

  ```bash
  EARLY_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now
  ```

  You should see about 260 accounts, all of them made before the launch moment, `Already marked as early users: 0`, about a dozen EPIC plans from the old Pro tag, and these two lines:

  ```
  The site owner's own plan: EPIC, no end date, on 1 account. This run does not change it.
  This was a look: nothing was written.
  ```

  It also names a launch moment and two last days. They are for a launch today, so don't mind them here.

  If it says no account in the record holds the site owner's own plan, stop and tell the agent. It has two lines for you to type first.
- [ ] **11. You: delete the key file.**

  ```bash
  rm ~/Downloads/live-keys.txt
  ```

- [ ] **12. You: the day, in Vercel** (B above). Name `SHAPER_LAUNCH_DAY`, value `2027-01-04`, Production only. If you see `SHAPER_SELLER_NAME` or `SHAPER_SELLER_ADDRESS` there, delete them. Nothing reads them.
- [x] **13. An agent: the dates on the terms and the privacy page.** The terms carry today, January 1, and say January 17 for accounts made before. The privacy page carries January 2. All tests run once more.
- [ ] **14. You: a private copy.** Say `push the private copy`. Open the link the agent gives you, and one board. In Chrome choose View, Developer, **View Source**, press Command F and type `termsDay`.

  You should see January 1, 2027 beside it, on the home page and on the board's page. If it says `null`, stop: no plan could be sold from that page. Pricing says "not found" on a private copy, and that is right. Don't save or delete anything there. It uses the real database.
- [ ] **15. You: say `push`.** An agent puts it live and tells you when it's up.
- [ ] **16. You: look at www.shaperassistant.com.** Ten minutes.
  - Terms: January 1, and January 17 for accounts made before.
  - Privacy: January 2, and it says the older policy applies until then.
  - Pricing: "Nothing can be bought before then", "Starts Jan 4, 2027" on the two paid plans, and no button that buys.
  - The FAQ opens, and the foot of the home page links to it and to Pricing.
  - Signed in: a strip says "Paid plans start on Jan 4, 2027. You keep every board." **What Changes** opens. A line about the new terms names Jan 17, 2027. Under it: "We have a new Privacy Policy, from Jan 2, 2027."
  - App Default Settings has a new row, "Email me news and offers from Shaper Assistant", switched off.
  - Your designs open as before, and one saves.

  If a day is wrong or a page is missing, tell the agent. It can put the last version back, and the additions to the database can stay.

**If Friday slips to Saturday,** the agent fills in Saturday's date and January 17 still works. If it slips to Sunday, the new terms' day becomes January 18. If the pages aren't up by Sunday night, launch day moves. Nobody outside has been told January 4 before they go up, so that costs nothing.

## Saturday or Sunday: the keys and the prices

About 30 minutes. Do 17 to 22 in one go. It waits until after Friday's push because the address Stripe calls doesn't exist before then. It comes before Monday so that Monday only turns switches. With plans still off, the live key opens nothing, and shapers see no change.

- [ ] **17. You: tell Stripe where to send its messages.** Live dashboard, **Webhooks**, **Create an event destination** (or Add destination). Choose:
  - **Your account**
  - **Snapshot**, not Thin. If it asks for a version, choose `2026-12-16.endive`. If that isn't offered, stop and ask.
  - exactly these eight: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`
  - **Webhook endpoint**, with this address. The `www` matters.

    ```
    https://www.shaperassistant.com/api/webhooks/stripe
    ```

- [ ] **18. You: its signing secret, into Vercel.** On the page you just made, press **Reveal secret**. It starts `whsec_`. Add it as `STRIPE_WEBHOOK_SECRET`, Production only (B above).
- [ ] **19. You: get ready for the live key.** Stripe shows it once. In Vercel, start a new setting named `STRIPE_SECRET_KEY`, Production only, and leave the value empty. There is one with that name for Development. Don't change it. In Terminal, paste this and **don't press Return**:

  ```bash
  (umask 077; printf 'STRIPE_SECRET_KEY=%s\n' "$(pbpaste)" > ~/Downloads/stripe-key.txt)
  ```

- [ ] **20. You: make the live key.** Live dashboard, **API keys**, **Create secret key**. Choose the one for your own site, with full access, and name it `Shaper Assistant site`. Copy it. Press Return in Terminal. Paste it in Vercel and press **Save**.

  It must start `sk_live_`. If you lose it, make another and delete the first. When both are done, empty what you copied:

  ```bash
  pbcopy < /dev/null
  ```

- [ ] **21. You: make the prices in Stripe.** Look first. Put your own number after `--account`.

  ```bash
  CATALOG_ENV_FILE=~/Downloads/stripe-key.txt npx --no-install tsx scripts/stripe-catalog.ts --live --check --account acct_YOURS
  ```

  You should see `key: sk_live (live mode)`, then your own `acct_` number with the account's name after it, `ShaperAssistant.com` or `Shaper Assistant`, then `products: 0 of 2 as expected`. Below that is a list of what is missing, and a line saying the key file is still there. That is right for now. If it names any other business, stop: the number and the key are both from the wrong account.

  Then the same line without `--check`:

  ```bash
  CATALOG_ENV_FILE=~/Downloads/stripe-key.txt npx --no-install tsx scripts/stripe-catalog.ts --live --account acct_YOURS
  ```

  You should see `made` seventeen times, then these four lines, and last `The key file ~/Downloads/stripe-key.txt is deleted.`

  ```
  products: 2 of 2 as expected
  prices: 8 of 8 as expected
  portal setups: 7 of 7 as expected
  catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode true on every object
  ```

  If it stops halfway, it is safe to run again. If it still doesn't end like this, leave Terminal open and ask. When it couldn't finish it keeps the key file, and prints the line that deletes it.
- [ ] **22. You: put the old product away.** Live dashboard, **Product catalogue**, "Shaper Assistant subscription" at $6.00 a month. Choose **Archive**, not Delete. The two new ones stay.
- [ ] **23. You: look at the choose-a-plan window,** if you haven't yet. Ten minutes, on this Mac, with `32-WINDOW-LOOK.md`. An agent starts the app. The window is on the live site from Friday, switched off. If something in it is wrong, plans can start without it: leave out step 33.
- [ ] **24. You: make a new deploy** (C above). The site can't see the two settings before it. Nothing is pushed.
- [ ] **25. You and an agent: the keys are in place.** The agent sends one blank message to the address in step 17. In Vercel, open **Logs** and look for `Stripe webhook`.

  You should see: `refused, the request carried no signature`. That is the good answer. If it says `this server has no Stripe key it may use or no signing secret`, a setting is missing, is misspelled or isn't for Production. Mend it and make a new deploy. If all of that is right, tell the agent.

  Then open the site signed in. Pricing still has no button that buys.

## Monday, January 4: plans start

At **about 7 AM Pacific**. Steps 26 to 33 take about 40 minutes, and buying one yourself about 30 more. An agent stays with you. If the morning goes wrong, any start from 4 AM to 2 PM will do, with step 33 done by 4 PM.

- [ ] **26. You: make the key file again** (A above).
- [ ] **27. You: look at who will be marked.** It writes nothing.

  ```bash
  EARLY_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now --promised-launch-day 2027-01-04
  ```

  You should see what Friday's look showed, with your own plan's line the same. This time the two days count: `The free month's last whole day: Feb 3, 2027.` and `The last whole day half price can be started: Mar 4, 2027.` If not, stop here. Nothing has changed.
- [ ] **28. You: mark the early users.** The same line without `--check`.

  ```bash
  EARLY_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/mark-early-users.ts --production --launch-at now --promised-launch-day 2027-01-04
  ```

  You should see about 260 accounts marked, `Of those, accounts that already pay for a plan: 0`, about a dozen old EPIC plans ended, and last: `Read back from the record: everything is as it should be.` If it stops before that, run it again. If it then says a launch moment is already on the record, the first run did work: type the last line of step 31, which reads it back, and go on if it ends the same way. If it counts anyone as already paying, stop and tell the agent: nobody can have paid yet.
- [ ] **29. You: turn plans on.** In Vercel, edit the `SHAPER_TIERS_LIVE` that is for **Production**. Its value is `interim`. Type `1` in its place, with no space, and save. Then make a new deploy (C above).
- [ ] **30. You: is it on?** When it says Ready, open Pricing signed out. You should see **Choose GOOD Plan** and **Choose EPIC Plan**, and no "Starts Jan 4". If nothing changed after five minutes, check that the value is exactly `1`.
- [ ] **31. You: take in anyone who signed up in between.** Do this at once. Look, run, then read back.

  ```bash
  EARLY_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/mark-early-users.ts --production --check --move-launch-to now --promised-launch-day 2027-01-04
  ```

  ```bash
  EARLY_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/mark-early-users.ts --production --move-launch-to now --promised-launch-day 2027-01-04
  ```

  ```bash
  EARLY_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/mark-early-users.ts --production --check --promised-launch-day 2027-01-04
  ```

  You should see the launch moment move a few minutes later, the same two last days, and at the end `Read back from the record: everything is as it should be.` If it refuses, step 28 still stands. Stop and ask.

  **Write down the launch moment the last line shows:** ____________
- [ ] **32. You: delete the key file.**

  ```bash
  rm ~/Downloads/live-keys.txt
  ```

- [ ] **33. You: turn the choose-a-plan window on.** Add `SHAPER_PLAN_CHOICE` in Vercel, value `1`, Production only, then make a new deploy. Skip this if step 23 showed something wrong. It comes after step 31 because each account is asked once, and somebody who signed up in those minutes must be asked as an early user.

  You should see nothing yourself: your own account is never asked.
- [ ] **34. You: clear the old Pro tags.** Nothing waits for this, so any day will do. In Clerk, **Production**, open each account that has the tag, about a dozen. Under **Public metadata**, delete only `"plan": "pro"`. On your own account, leave `"role": "founder"`. If you miss one, nothing happens.

### Buy one yourself, for real

On your phone, with your computer beside it. Use a **new** account, never your own, and a real card.

- [ ] **35. You: sign up on your phone.** Did the code reach your inbox, or spam? Write it down: ____________

  The choose-a-plan window opens. Press **Start on the FAIR Plan**. It goes, and it doesn't ask this account again. If you left out step 33, no window opens.
- [ ] **36. You: sign in to the same new account on your computer,** in a private window (Shift, Command and N), because your usual one is signed in as you. Open a board, then TEMPLATE, then Print Template. **One Long Sheet** has a padlock.
- [ ] **37. You: buy the EPIC plan by the month, on the phone.** Open Pricing from the foot of the home page. Press **Monthly**, then **Choose EPIC Plan**. It is $15.00 a month, plus tax if there is any. This account pays the normal price: it is new.

  You should see: "You're on the EPIC plan" on the phone. On the computer, click on another app and back. The padlock is gone.

  If you were charged and nothing opened, tell the agent at once. Then look at Stripe, **Webhooks**, your address, **Event deliveries**. "Failed" there most often means the signing secret in Vercel is wrong. Copy it again, make a new deploy, and press **Resend** on the failed ones.
- [ ] **38. You: check four things.**
  - Stripe, **Event deliveries**: every message says Delivered.
  - The receipt in your inbox: the price, that it renews, how to cancel, and the refund rule. If one is missing, tell the agent. The plan for an email of our own is written and waits for that. You decide whether selling goes on meanwhile.
  - If the receipt links to Stripe's own page for the plan (it may be called Link), open it. It must not let you change the plan or its price there. If it does, tell the agent.
  - support@: a note about the new plan. Write down the tax: ____________
- [ ] **39. You: give yourself a full refund.** Live dashboard, **Payments**, the three dots beside it, **Refund payment**, the full amount, **Refund**.

  You should see: the padlock comes back on both screens once you leave each and come back to it, Your plan says "Your EPIC plan has ended", and a second note reaches support@. Stripe keeps its fee, a dollar or two.

  A new Stripe account has no settled money yet, so the refund may say **Pending**. We can't know this before the day. If the padlock isn't back in five minutes, cancel the plan in the app so it can't renew (your picture, **Your plan**, **Cancel Plan**), and look again each day until the refund has gone through.
- [ ] **40. You: say `launched`.** An agent writes it all down.

## Turning it back

If something is badly wrong with plans on, edit `SHAPER_TIERS_LIVE` back to `interim` and make a new deploy. It takes about two minutes.

- Every signed-in shaper has the EPIC features free again, as before Monday. Nobody can buy.
- **Anyone who has bought is still being charged by Stripe.** Their features work, but Your plan is closed, so they can't cancel in the app. Cancel the plan in Stripe by hand the same day, refund it, and write to them. **Never delete a customer in Stripe to end a plan.** Cancel the plan.
- The early users keep their marks and their days. Before you turn plans on again on a later day, ask the agent. The free month may need to move, and that isn't safe once somebody has paid.

If only the window is wrong, delete `SHAPER_PLAN_CHOICE` in Vercel and make a new deploy. Plans stay on. If you turn plans off, the window stops by itself.

## The month after

- [ ] **Every day for the first week:** look at support@ and at Stripe's failed payments.
- [ ] **Stripe asks you about a refund:** answer within 48 hours, or it may give it by itself.
- [ ] **A note says "two plans on one account":** end the GOOD plan in Stripe before February 4. If you don't, both are charged. If it holds two EPIC plans, end one and refund it.
- [ ] **A note says "payment taken for a plan, but no account holds this customer":** somebody paid while their account was being deleted. Search Stripe for the customer the note names, cancel the plan and refund it.
- [ ] **To end a plan, cancel it.** Never delete the customer in Stripe.
- [ ] **A full refund ends the whole plan.** To let somebody keep it, refund only a part.
- [ ] **Somebody asks for a copy of what they agreed to:** send it within five days.
- [ ] **January 17:** the new terms reach everyone. Nothing to do.
- [ ] **Thursday, February 4, in the evening, and again on Friday morning:** the first GOOD payments, all at once. The free month ends at the time in step 31, and Stripe can take the money hours later: in our practice it took three to four. Nobody loses their plan in that wait. EPIC plans were paid for on the day they were bought. Look in Stripe for payments that failed and for anyone charged twice.
- [ ] **February 18:** a card that failed on February 4 reaches its last day. Look at one such account, if there is one.
- [ ] **March 4:** the last day for half price. A shaper who hasn't opened the app by then will have missed it, because there was no email.
- [ ] **Early March:** the 30 days for an early user to come back at half price should be built by now. An agent's.
