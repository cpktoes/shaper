# Test money: the extra steps, and what they prove

This page adds five short steps to your two sittings on Thursday, December 31. No real money moves. An agent folds them into your one walk sheet before you start, so you only follow that sheet.

## The day

- **Morning, whenever you like:** your look at the new pages (`31-WALK.md`).
- **Sitting one, about 25 minutes:** start whenever you're ready. The agent works the times out so the free month ends at 4:10 PM Pacific.
- **Finish buying by 2:05 PM Pacific.** After that, a GOOD plan is charged at once, and that isn't what we're testing.
- **Sitting two, about 10 minutes:** come back at about 5:15 PM Pacific.

If you start after 12:50 PM, everything moves later by the same amount. The agent tells you both times.

This time it runs on the app the way the live site runs it, not the version we build with. If something breaks and can't be mended the same day, we go back to that one and carry on.

## The extra steps

For every card: any future date, any three numbers, any name.

**Extra 1. The bank asks first.** Sitting one, when B pays for the EPIC plan. It takes the place of the 4242 card there.

- [ ] Pay with **4000 0027 6000 3184**. A test page stands in for your bank. Let the payment through.

  You should see: nothing opens until you let it through. Then EPIC is open, and One Long Sheet has no padlock.

  Use this card for B only. On a GOOD plan it would block the first payment later in the day.

**Extra 2. A card that is turned down.** Sitting one, when C moves up from GOOD to EPIC. It comes just before the payment on the sheet.

- [ ] Pay with **4000 0000 0000 0002** first. Stripe says the card was declined. Press Stripe's arrow back to the app and open Your plan.

  You should see: C still has the GOOD plan with its first payment day, and nothing was charged. Then move up again and pay with 4242 as the sheet says. If the app asks you to wait, write that down.

**Extra 3. A full refund.** Sitting one, after the last purchase.

- [ ] In Stripe's dashboard, check that it says **Sandbox**. Open the payments, pick B's payment of about $60, and refund all of it. Then sign in as B and open Your plan.

  You should see: the EPIC plan is gone, the padlock is back on One Long Sheet, and B has the GOOD plan free until the free month ends.

**Extra 4. A payment the buyer disputes with their bank.** Straight after the refund, still as B.

- [ ] Buy the EPIC plan by the month with **4000 0000 0000 0259**. Wait a minute and reload.

  You should see: EPIC opens, then ends by itself, and B is back on the GOOD plan, free. On the live site you'd also get an email about it. This Mac can't send one.

**Extra 5. Deleting an account that has a plan.** The very last step of sitting two, as D, after its move up.

- [ ] Your picture's menu, **Your data**, **Delete my account…**, type DELETE and confirm.

  You should see: the box says the plan ends now, that you aren't charged again, and what the refund rule is. Then you're signed out. The agent checks that Stripe ended the plan.

Because of extras 3 and 4, B is on the FAIR plan in sitting two, and does not say "Renews on".

## What only the live site can show

These are on the go-live page, on launch day:

- the sign-up code reaching an inbox, and not spam
- buying on your phone, at the real address
- the padlocks changing on your computer within seconds of paying on the phone
- a real receipt
- an email to support@ about a purchase and about a refund
- California's tax on a real bill

## What nobody can see in one afternoon

These rest on their tests. The first real ones come in February.

- a failed card on its fourteenth day
- a paid plan that was cancelled, on its last day
- a full month running out and the next bill being made
- an account deleted from Clerk's own page while its plan is running. Clerk can't reach this Mac.

## For the agent: every item, and where it is proven

You can skip this part. "Phase 29" is the sitting recorded in `29-SANDBOX.md`, on the developer's app. "Walk" is the sheet, on the built app.

### What the requirement names

| Item | Proven before | Tests | Seen on the built app |
|---|---|---|---|
| Buy | Phase 29, parts 5 and 6 | `lib/billing/checkout.test.ts`, `e2e/billing.spec.ts`, `e2e/early-window.spec.ts`, `e2e/prod/billing-stand-in.spec.ts` | Walk: A, B, C and D |
| Unlock | Phase 29, part 5 | `lib/entitlements/reader.test.ts`, `e2e/billing.spec.ts` | Walk: B, One Long Sheet |
| Cancel | Phase 29, part 2 | `lib/billing/sync.test.ts`, `e2e/your-plan.spec.ts` | Walk: the GOOD plan cancelled before its first payment |
| Re-lock | Phase 29, part 4 | `lib/billing/plan-view.test.ts` ("a cancelled plan whose cancel time has passed has ended") | Extra 3, and that cancelled account on FAIR in sitting two |
| A declined renewal | Phase 29, part 3 | `lib/billing/sync.test.ts`, `lib/entitlements/reader.test.ts` ("a failed card: paid until 14 days after the first failure") | Walk: E. It is a first payment, on the same road |
| The bank's extra check | Phase 29, part 5 | `lib/billing/plan-state.test.ts` | Extra 1 |
| A refund | Phase 29, part 4 | `lib/billing/webhook.test.ts` ("a charge refunded in full ends the plan it paid for"), `lib/billing/end-plan.test.ts` | Extra 3 |
| An early user's expired card | no | `lib/billing/sync.test.ts` ("a first bill that fails: past due from the bill's own time, held for 14 days"), `e2e/card-failed-strip.spec.ts` | Walk: E, with a day to fix it by |
| Deleting an account with a live plan | Phase 29, part 7 | `lib/account/account-data.test.ts`, `lib/billing/end-plan.test.ts`, `e2e/your-data-plan.spec.ts` | Extra 5 |

### What the to-do list names

| Item | Where it is shown |
|---|---|
| Buying from the phone, on the real address | Launch day. A phone can't open the app on this Mac |
| Deleting an account from Clerk's side | Tests only: `lib/clerk-webhook.test.ts` ("user.deleted ends the account's paid plan before anything is deleted"), `lib/clerk-webhook-route.test.ts`, `e2e/clerk-webhook.spec.ts` |
| The sign-up code reaching the inbox | Launch day. The practice sign-in sends from another address |
| What the app says after a move up the bank turns down | Extra 2 for a plan not yet charged. For a paid plan: `lib/billing/plan-view.test.ts` ("an active plan with an open latest bill is a paid plan like any other"), `lib/billing/move-up.test.ts`, `e2e/move-up.spec.ts`, and Stripe's half in `29-SANDBOX.md` |
| A real phone as the second device | Launch day. A second browser was seen in Phase 29, part 5 |
| A disputed charge | Extra 4. Also `lib/billing/webhook.test.ts` ("a disputed charge ends the plan it paid for") |
| A note arriving at support@ | Launch day. Words: `lib/contact/plan-notice.test.ts` |
| EPIC as a first plan | Walk: B |
| A yearly move up with the app's own button | Walk: D |
| A failed card's fourteenth day | Tests only: `lib/entitlements/reader.test.ts`, `lib/billing/sync.test.ts` ("14 days after the first failure"), `lib/billing/plan-view.test.ts` ("the day before, the day of and the day after the fix-by day") |
| A cancelled plan reaching its end | Walk, for a plan never charged. For a paid one, tests only: `lib/entitlements/reader.test.ts` ("a cancelled plan: paid until its cancel time exactly"), `lib/billing/sync.test.ts` ("a cancellation that runs out") |
| A bill made by a month running out | Sitting two: Stripe makes the first GOOD bills by its own clock. A second month: `lib/billing/sync.test.ts` ("a renewal: the paid time moves on"), then the look in February |
| The refund, and the emails | Refund: seen in Phase 29, part 4, and Extra 3. Emails: launch day, because Stripe's test account sent none |

### What the agent must know

- Bills made after 4 PM Pacific on December 31 are dated January 1 by Stripe. California's new tax may be on them. That isn't a fault.
- The minutes for the free month: those left until 4:10 PM Pacific on December 31, and never fewer than 200. No free month can end that day before 4 PM Pacific.
- "Finish buying by" is two hours and five minutes before the free month ends. "Come back at" is an hour and five minutes after it.
- If Extra 4 shows EPIC still open after five minutes, read Stripe's events. If Stripe sent no message about the dispute, write that down: it isn't the app's fault, and on the live site a dispute would then be ended by hand.
