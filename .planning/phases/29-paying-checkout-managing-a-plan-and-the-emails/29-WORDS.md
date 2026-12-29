# Phase 29: every new word, for you to mark up

Every row shows only once charging is turned on. With the switch off or at interim the app keeps today's words.

Mark up any row, or write a line in the space below, and the code is changed to match.
The day, the shaper and the plans in the rows are examples.

If you change a word in the window before Stripe's page, the app gives that window's words a new version by itself.
Each shaper's yes is stored with the exact words they read.

## Your notes

(Write here.)

## Words worth a second look

Nothing here has been changed. Each one shows the words as they are now, the question, and my suggestion.
The last two were found while writing this page.

- (a) The strip: "Your card didn't go through. Fix it by Jan 28, 2027 to keep your GOOD plan."
  It does not say that boards are kept. Your plan, one press away, does.
  My suggestion: leave it. One more sentence makes three lines on a phone, and they come out of the drawing.

- (b) On a cancelled plan: "Changed your mind? You can keep your plan on Stripe's page. Press Billing History to open it."
  Stripe's own word for this is reactivate, so a shaper would be looking for "keep" and not find it.
  My suggestion: "Changed your mind? Press Billing History. On Stripe's page you can reactivate your plan."
  Part 2 of your walk shows what Stripe's button really says. Settle it after that.

- (c) Beside Pay Now: "Pay Now opens the bill itself. To change the card your plan uses, use Update Card."
  It says "uses" and "use" side by side, and every other line says "press".
  My suggestion: "Pay Now opens the unpaid bill. To change the card your plan uses, press Update Card."

- (d) Two buttons with two names: "Fix Card" on the strip, and "Update Card" on Your plan.
  The first opens Your plan. The second opens Stripe's page.
  My suggestion: leave them. Two buttons that do two things should not share a name.

- (e) In the delete box: "Your GOOD plan ends now and you aren't charged again. There's no refund for the time you've paid for, unless you ask within 14 days of your first payment or the law gives you more."
  It is read before Delete is pressed, so "ends now" could sound as if the plan has ended already.
  My suggestion for the first sentence: "Your GOOD plan ends as soon as your account is deleted, and you aren't charged again."

- (f) The button on Your plan: "Move Up to EPIC Plan".
  It is written the way the pricing page's Choose EPIC Plan is.
  My suggestion: leave it, so the two buttons match.

- (g) In the window before Stripe's page: "It renews every month at that price until you cancel."
  "At that price until you cancel" could be read as a promise that the price never goes up. The terms say it may, with at least 30 days' notice before a renewal.
  My suggestion: "It renews every month until you cancel. If the price is going to change, we tell you at least 30 days before you renew."
  The same words end the price line in the window for moving up. Settle this one before charging opens, because the words are stored with every yes.

- (h) In both windows: "Ask within 14 days of your first payment and you get a full refund, or more where the law gives you more."
  It does not say whom to ask.
  My suggestion: "Email support@shaperassistant.com within 14 days of your first payment and you get a full refund, or more where the law gives you more."

## Emails a shaper gets

Stripe writes and sends all of them. The app writes none to a shaper. (D-08, D-10)

- **A receipt for every charge**: the first payment, a move up, and each renewal.
- **A note for every refund.**
- **A card that failed.** You switched this on.
- **A card about to run out.** You switched this on.
- **A link to finish a payment**, when the bank wants its own check. You switched this on.
- **A reminder before a yearly plan renews.** Stripe says it always sends this one, before the 12-month mark.

"Upcoming renewals" is off. With it on, Stripe would write before every monthly renewal.

Nobody here has read a real one yet, so what they say is not known. Stripe's support says the receipt gives the terms and how to cancel.
You read the first ones in part 8 of your walk, and a real receipt is read before charging opens to everybody.

**Your own notes** come to support@ when a shaper buys, moves up, cancels, is refunded, has a charge disputed, or ends up with two plans. (D-09)
They are sent only from the live site, so you will not see one on your walk. Their words are the last table on this page.

## Sentences that stop being true the day charging opens

The privacy and terms pages were not touched in this phase, because nothing in them is untrue today. Phase 31 rewrites them.
These three can't stand once charging opens:

1. **The privacy page, line 26** (`content/legal/privacy.md`): "We never see or store your full card number; we receive only confirmation that you paid and the last four digits."
   It will need to say what we really keep: Stripe's number for the shaper, which plan and until when, whether a payment failed, when a refund was made, and the words they agreed to with the day. The app does not keep the last four digits. It should also say that their yes is kept after the account is deleted, as proof.
2. **The privacy page, line 50** (`content/legal/privacy.md`): "| [PAYMENT PROVIDER] | Payments | Billing details for paid plans |"
   It will need to name Stripe.
3. **The terms, line 62** (`content/legal/terms.md`): "except where the law requires otherwise, payments are not refundable."
   It will need your rule: a full refund within 14 days of a shaper's first payment, once, and more where the law gives more. Moving up brings no new 14 days. (D-07, D-12)

Three more lines for Phase 31 to look at while it is there:

- The privacy page, line 52, says Resend sees a name and an email address at sign-up. With charging on it also sees them when a plan changes, because of your notes.
- The privacy page, lines 16 and 18, and the terms, line 33, say that boards start private and the logo shows in the Shop on "a paid plan". Only the EPIC plan does both. This was already on Phase 31's list.

## Put off, on purpose

You will not find these, and nothing is missing. You put them off on 2026-12-27.

- **Moving down, or switching between monthly and yearly.** (AFTER-02) Stripe's own page undercharged for this in the test account, so its page does not offer it. For now a shaper cancels, and chooses again when the plan ends.
- **A yearly reminder of our own.** (AFTER-03) Stripe says it always sends one itself before the 12-month mark. It has to be read, not built, and before the first yearly plan renews, a year after launch.
- **Refunds without you.** (AFTER-04) You press Refund in Stripe's dashboard. The app sees it and puts the account back on the FAIR plan by itself.

## Every new or changed word, screen by screen

### The window before Stripe's page, for a first plan

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| GOOD by the month: the title | a signed-in shaper with no paid plan, pressing Choose | Start your GOOD plan |  |
| GOOD by the month: the price | a signed-in shaper with no paid plan, pressing Choose | The GOOD plan is $6 a month, plus tax where it applies. |  |
| GOOD by the month: that it renews | a signed-in shaper with no paid plan, pressing Choose | It renews every month at that price until you cancel. |  |
| GOOD by the year: the title | a signed-in shaper with no paid plan, pressing Choose | Start your GOOD plan |  |
| GOOD by the year: the price | a signed-in shaper with no paid plan, pressing Choose | The GOOD plan is $48 a year, plus tax where it applies. |  |
| GOOD by the year: that it renews | a signed-in shaper with no paid plan, pressing Choose | It renews every year at that price until you cancel. |  |
| EPIC by the month: the title | a signed-in shaper with no paid plan, pressing Choose | Start your EPIC plan |  |
| EPIC by the month: the price | a signed-in shaper with no paid plan, pressing Choose | The EPIC plan is $15 a month, plus tax where it applies. |  |
| EPIC by the month: that it renews | a signed-in shaper with no paid plan, pressing Choose | It renews every month at that price until you cancel. |  |
| EPIC by the year: the title | a signed-in shaper with no paid plan, pressing Choose | Start your EPIC plan |  |
| EPIC by the year: the price | a signed-in shaper with no paid plan, pressing Choose | The EPIC plan is $120 a year, plus tax where it applies. |  |
| EPIC by the year: that it renews | a signed-in shaper with no paid plan, pressing Choose | It renews every year at that price until you cancel. |  |
| Cancelling | a signed-in shaper with no paid plan, pressing Choose | You can cancel any time in Your plan, and you keep your plan to the end of the time you have paid for. | the same in all four windows |
| The refund | a signed-in shaper with no paid plan, pressing Choose | Ask within 14 days of your first payment and you get a full refund, or more where the law gives you more. | the same in all four windows |
| When it starts | a signed-in shaper with no paid plan, pressing Choose | Your plan starts straight away. | the same in all four windows |
| Beside the box to tick | a signed-in shaper with no paid plan, pressing Choose | I agree, and I ask for my plan to start now. | the same in all four windows |
| The button on to Stripe's page, dimmed until the box is ticked | a signed-in shaper with no paid plan, pressing Choose | Continue to Payment | the same in all four windows |
| The button that closes the window | a signed-in shaper with no paid plan, pressing Choose | Cancel | the same in all four windows |

### The window before Stripe's page, for moving up

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| The title | a shaper paying for GOOD, pressing Choose on EPIC | Move up to the EPIC plan |  |
| What is paid today, by the month | a shaper paying for GOOD by the month, pressing Choose on EPIC | Today you pay the difference for the rest of the month you have paid for, plus tax where it applies. |  |
| What is paid today, by the year | a shaper paying for GOOD by the year, pressing Choose on EPIC | Today you pay the difference for the rest of the year you have paid for, plus tax where it applies. |  |
| Where the exact amount is | a shaper paying for GOOD, pressing Choose on EPIC | Stripe's next page shows the exact amount before you confirm. |  |
| The renewal day | a shaper paying for GOOD, pressing Choose on EPIC | Your renewal day stays Jan 28, 2027. |  |
| The price from that day, by the month | a shaper paying for GOOD by the month, pressing Choose on EPIC | From that day the EPIC plan is $15 a month, plus tax where it applies, and it renews every month at that price until you cancel. |  |
| The price from that day, by the year | a shaper paying for GOOD by the year, pressing Choose on EPIC | From that day the EPIC plan is $120 a year, plus tax where it applies, and it renews every year at that price until you cancel. |  |
| When it starts, and if the payment fails | a shaper paying for GOOD, pressing Choose on EPIC | Your EPIC plan starts as soon as the payment goes through. If it does not go through, you stay on the GOOD plan. |  |
| Cancelling | a shaper paying for GOOD, pressing Choose on EPIC | You can cancel any time in Your plan, and you keep your plan to the end of the time you have paid for. | the first window's own sentence |
| The refund | a shaper paying for GOOD, pressing Choose on EPIC | Ask within 14 days of your first payment and you get a full refund, or more where the law gives you more. | the first window's own sentence, and your ruling: one rule, from the first payment |
| Beside the box to tick | a shaper paying for GOOD, pressing Choose on EPIC | I agree, and I ask for my EPIC plan to start now. |  |
| The button on to Stripe's page, dimmed until the box is ticked | a shaper paying for GOOD, pressing Choose on EPIC | Continue to Payment |  |
| The button that closes the window | a shaper paying for GOOD, pressing Choose on EPIC | Cancel |  |

### In either window, when the press doesn't go through

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| The box is not ticked | rarely: the button is dimmed until it is | Tick the box to go on. |  |
| The terms changed while the page was open | rarely: the window then shows the new terms with the box unticked | These terms have changed since this page was opened. Read them again, then tick the box to go on. |  |
| They already have a plan | a shaper who bought on another device a moment ago | You already have a plan, and it's unlocked. |  |
| They already have a plan, and its card failed | a shaper whose plan waits on a payment | Your plan is waiting on a payment. Update your card in Your plan. |  |
| Their last payment was never finished | a shaper whose first payment stopped at the card or at the bank's check, if Stripe is still closing it | Your last payment wasn't finished, so you weren't charged. Stripe is still closing it. Please try again in a few minutes. |  |
| They were signed out meanwhile | rarely | You've been signed out. Sign in and choose your plan again. |  |
| Too many tries | after ten in an hour | That's a lot of tries. Wait a while and try again. |  |
| Anything else | rarely | That didn't go through. Try again in a moment. |  |
| Payment is not switched on | nobody, once charging has started | Payment isn't open yet. | said before this phase too |

### Back from Stripe's page

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| The note, on GOOD | a shaper who has just paid, across the top of the page they came from | You're on the GOOD plan. |  |
| The note, on EPIC | a shaper who has just paid, across the top of the page they came from | You're on the EPIC plan. |  |
| The note, while Stripe is still checking | the same shaper, if Stripe is slow | We're still checking your payment. Your plan will show as soon as it's through. |  |
| Its cross, as a screen reader says it | a shaper who has just paid, across the top of the page they came from | Dismiss |  |

### The pricing page

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| The sign-in card's heading | a visitor pressing Choose | Sign in to choose a plan |  |
| Under the button: a lower plan | a shaper on EPIC, pressing Choose on GOOD. Your plan then opens | You're on a higher plan. |  |
| Under the button: the plan can't be read | rarely | Try again in a moment. |  |
| Under the button: payment is not switched on | nobody, once charging has started | Payment isn't open yet. | said before this phase too |
| The line that opens Your plan | a shaper who is paying, under the cards | Manage Your Plan |  |

### Your plan

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| Its row in the account menu, and its heading | every signed-in shaper | Your plan |  |
| While it loads | everyone, for a moment | Checking your plan. |  |
| The first line, on FAIR | a shaper on FAIR | FAIR plan |  |
| The first line, on GOOD | a shaper on GOOD | GOOD plan |  |
| The first line, on EPIC | a shaper on EPIC | EPIC plan |  |
| The price, GOOD by the month | a shaper paying for GOOD by the month | $6 a month, plus tax where it applies. |  |
| The price, GOOD by the year | a shaper paying for GOOD by the year | $48 a year, plus tax where it applies. |  |
| The price, EPIC by the month | a shaper paying for EPIC by the month | $15 a month, plus tax where it applies. |  |
| The price, EPIC by the year | a shaper paying for EPIC by the year | $120 a year, plus tax where it applies. |  |
| When it renews | a shaper whose plan is paid up | It renews on Jan 28, 2027. |  |
| How to change the card | a shaper whose plan is paid up | To change your card, press Update Card. On Stripe's page, open your plan, then press Change payment method. |  |
| Over Move Up | a shaper paying for GOOD | You can move up to the EPIC plan any time and pay only the difference for the rest of the time you have paid for. |  |
| The Move Up button | a shaper paying for GOOD | Move Up to EPIC Plan |  |
| Cancelled | a shaper who has cancelled, until the last day | Your plan is cancelled. Its last day is Jan 28, 2027. After that your account is on the FAIR plan. Every board you've saved is kept. |  |
| Cancelled: how to keep the plan | a shaper who has cancelled, until the last day | Changed your mind? You can keep your plan on Stripe's page. Press Billing History to open it. |  |
| The card failed, on GOOD | a shaper whose card failed, for 14 days | Your last payment didn't go through. Fix it by Jan 28, 2027 to keep your GOOD plan. After that day your account is on the FAIR plan. Every board you've saved is kept. |  |
| The card failed, on EPIC | a shaper whose card failed, for 14 days | Your last payment didn't go through. Fix it by Jan 28, 2027 to keep your EPIC plan. After that day your account is on the FAIR plan. Every board you've saved is kept. |  |
| The plan has stopped, on GOOD | a shaper whose card was not fixed in those 14 days | Your GOOD plan has stopped because the payment didn't go through. Your account is on the FAIR plan for now. Every board you've saved is kept. Paying what is owed brings your plan back. |  |
| The plan has stopped, on EPIC | a shaper whose card was not fixed in those 14 days | Your EPIC plan has stopped because the payment didn't go through. Your account is on the FAIR plan for now. Every board you've saved is kept. Paying what is owed brings your plan back. |  |
| How to fix the card | both of these shapers | To fix it, press Update Card. On Stripe's page, open your plan, then press Change payment method. Saving a new card there also pays what is owed. |  |
| Beside Pay Now | both of these shapers | Pay Now opens the bill itself. To change the card your plan uses, use Update Card. |  |
| The plan has ended, on GOOD | a shaper whose plan ran out, was refunded or was stopped by Stripe | Your GOOD plan has ended. Your account is on the FAIR plan. Every board you've saved is kept. |  |
| The plan has ended, on EPIC | a shaper whose plan ran out, was refunded or was stopped by Stripe | Your EPIC plan has ended. Your account is on the FAIR plan. Every board you've saved is kept. |  |
| The plan has ended, when its name is not known | rarely | Your plan has ended. Your account is on the FAIR plan. Every board you've saved is kept. |  |
| No paid plan | a shaper on FAIR | You're on the FAIR plan, which is free. |  |
| A plan you gave them, GOOD | a shaper you gave a plan to | Your GOOD plan was given to you by Shaper Assistant. There is nothing to pay. |  |
| A plan you gave them, EPIC | a shaper you gave a plan to | Your EPIC plan was given to you by Shaper Assistant. There is nothing to pay. |  |
| Its last day, if it has one | the same shaper | Its last day is Jan 28, 2027. |  |
| The plan can't be read | rarely | We couldn't check your plan just now. Try again in a moment. |  |
| Payment is not switched on | nobody, once charging has started | Payment isn't open yet. | said before this phase too |
| Nobody is signed in | rarely: signed out while the page was open | Sign in to see your plan. |  |
| The card button | every shaper with a paid plan that is not ending | Update Card |  |
| The pay button | a shaper whose card failed | Pay Now |  |
| The bills button | every shaper who has or had a paid plan | Billing History |  |
| The cancel button | every shaper with a paid plan that is not ending | Cancel Plan |  |
| The plans button | a shaper on FAIR | See Plans | said before this phase too |
| The button that closes the window | opened from the pricing page or the strip | Close |  |
| Under the buttons: Stripe's page didn't open | rarely | Stripe's page didn't open. Try again in a moment. |  |
| Under the buttons: no plan was found | rarely | We couldn't find a plan on your account. Try again in a moment. |  |
| Under the buttons: signed out | rarely | You've been signed out. Sign in and open Your plan again. |  |

### The strip that says a card failed

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| The sentence, on GOOD | a shaper whose card failed, for 14 days, on the design pages and over the Board Rack | Your card didn't go through. Fix it by Jan 28, 2027 to keep your GOOD plan. |  |
| The sentence, on EPIC | a shaper whose card failed, for 14 days, on the design pages and over the Board Rack | Your card didn't go through. Fix it by Jan 28, 2027 to keep your EPIC plan. |  |
| Its button, which opens Your plan | a shaper whose card failed, for 14 days, on the design pages and over the Board Rack | Fix Card |  |
| Its cross, as a screen reader says it | a shaper whose card failed, for 14 days, on the design pages and over the Board Rack | Dismiss |  |

### Delete my account

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| The last line in the box, on GOOD | a shaper with a paid plan, opening the box | Your GOOD plan ends now and you aren't charged again. There's no refund for the time you've paid for, unless you ask within 14 days of your first payment or the law gives you more. |  |
| The last line in the box, on EPIC | a shaper with a paid plan, opening the box | Your EPIC plan ends now and you aren't charged again. There's no refund for the time you've paid for, unless you ask within 14 days of your first payment or the law gives you more. |  |
| The same line, when the plan's name is not known | rarely | Your plan ends now and you aren't charged again. There's no refund for the time you've paid for, unless you ask within 14 days of your first payment or the law gives you more. |  |
| If the plan can't be ended at Stripe | rarely: nothing is deleted and they can press again | We couldn't end your plan, so nothing was deleted. Try again, or email support@shaperassistant.com. |  |

### Your own notes at support@

| Where it shows | Who sees it, and when | The words | Note |
|---|---|---|---|
| new plan: the subject | you, when a shaper buys a plan | Shaper Assistant plan: new plan (GOOD plan, monthly) |  |
| new plan: the first line | you, when a shaper buys a plan | A shaper just started a paid plan on Shaper Assistant. |  |
| moved up: the subject | you, when a shaper moves up and the difference is paid | Shaper Assistant plan: moved up (EPIC plan, monthly) |  |
| moved up: the first line | you, when a shaper moves up and the difference is paid | A shaper just moved up to a higher plan on Shaper Assistant. |  |
| cancelled: the subject | you, when a shaper cancels | Shaper Assistant plan: cancelled (EPIC plan, yearly) |  |
| cancelled: the first line | you, when a shaper cancels | A shaper just cancelled their plan on Shaper Assistant. |  |
| two plans on one account: the subject | you, when one account holds two plans, which should never happen | Shaper Assistant plan: two plans on one account (EPIC plan, monthly) |  |
| two plans on one account: the first line | you, when one account holds two plans, which should never happen | An account on Shaper Assistant now holds two plans at once at Stripe. Look at the account in Stripe: one of the two should be cancelled, and may need refunding. |  |
| refunded: the subject | you, when a charge is refunded in full | Shaper Assistant plan: refunded (GOOD plan, monthly) |  |
| refunded: the first line | you, when a charge is refunded in full | A charge was refunded in full on Shaper Assistant, and the plan it paid for is ended. |  |
| charge disputed: the subject | you, when a shaper's bank disputes a charge | Shaper Assistant plan: charge disputed (GOOD plan, monthly) |  |
| charge disputed: the first line | you, when a shaper's bank disputes a charge | A shaper's bank has disputed the charge for a plan, so that plan has been ended. The dispute is in Stripe's dashboard. |  |
| refunded, the plan was over already: the subject | you, rarely | Shaper Assistant plan: refunded (GOOD plan, monthly) |  |
| refunded, the plan was over already: the first line | you, rarely | A charge was refunded in full on Shaper Assistant. The plan it paid for had already ended. |  |
| refunded, no plan found: the subject | you, if the charge's plan can't be found. Look in Stripe | Shaper Assistant plan: refunded, NO PLAN WAS ENDED (GOOD plan, monthly) |  |
| refunded, no plan found: the first line | you, if the charge's plan can't be found. Look in Stripe | A charge was refunded in full on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running. |  |
| charge disputed, no plan found: the subject | you, if the charge's plan can't be found. Look in Stripe | Shaper Assistant plan: charge disputed, NO PLAN WAS ENDED (GOOD plan, monthly) |  |
| charge disputed, no plan found: the first line | you, if the charge's plan can't be found. Look in Stripe | A shaper's bank has disputed a charge on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running. The dispute is in Stripe's dashboard. |  |
| The plan | you, in every note | Plan: GOOD plan, monthly |  |
| The day it ends | you, when a shaper cancels | Ends: Thursday, January 28, 2027 at 12:00 PM PST (Pacific time) |  |
| Whether it is the first refund: yes | you, when a charge is refunded in full | Refunded before: no. This is the first refund on this account. |  |
| Whether it is the first refund: no | you, when a charge is refunded in full | Refunded before: YES. This account has been refunded before. |  |
| Who it is | you, in every note | Name: Jane Shaper |  |
| Their email | you, in every note | Email: jane@example.com |  |
| What to search Stripe for | you, in every note | Stripe customer: cus_example | yours to say if you would rather it did not name this |
| When | you, in every note | When: Tuesday, January 5, 2027 at 12:00 PM PST (Pacific time) |  |
| When a name, an email or a plan can't be found | you, rarely | (not known) |  |
| The last line | you, in every note | Sent automatically by shaperassistant.com when a plan changes. |  |
