---
phase: 32-test-money-run-through-and-go-live
plan: 02
subsystem: billing
status: complete
tags: [stripe, webhook, wrong-key, founder-note, early-users, vitest]

requires:
  - phase: 32-test-money-run-through-and-go-live
    provides: "plan 32-10: the EPIC plan is paid for the day it is bought; the GOOD plan gives way only once it is paid"
provides:
  - "A paid bill from a customer no account holds, who has a live plan at Stripe, sends the founder one note (kind `unknown-customer`)"
  - "`syncFromStripe` and `customerFor` refuse Stripe's 'no such customer' over a record that holds a live plan"
  - "`customerHasLivePlan` in lib/billing/sync.ts; `higherPlanUnpaid` on a sync's answer"
affects: [32-06, 32-07, 32-08, 32-09]

actuals:
  tokens: 16700   # chars/4 over the diff from the base commit to the last code commit
  tasks: 3
  commits: 6   # three task commits, the review fix's test and fix, and this summary

tech-stack:
  added: []
  patterns:
    - "Stripe's 'no such customer' is believed only where there is no live plan to lose: the end of a plan, the read of a plan and the start of a checkout now all hold to it."

key-files:
  created:
    - lib/billing/way-back-note.test.ts
  modified:
    - lib/billing/webhook.ts
    - lib/billing/sync.ts
    - lib/billing/checkout.ts
    - lib/billing/plan-change.ts
    - lib/contact/plan-notice.ts
    - app/api/webhooks/stripe/route.ts
    - app/actions/billing.ts
    - .planning/phases/30-the-founders-reward/30-WORDS.md

decisions:
  - "The new note is told for every paid bill, so a plan left running is told of again at its next payment. Nothing is stored to make it once only."
  - "A 'live plan' is any of the five statuses the app already calls live, an unfinished first payment among them, as the plan and the existing guard in end-plan.ts have it."
---

# Phase 32 Plan 02: Two holes on the payment road closed

A payment from a customer nobody here knows now reaches the founder's inbox, and Stripe saying "no such customer" can no longer empty a paying shaper's plan or give their account a second customer.

## What changed

- **A payment nobody here can be matched to (IN-06).** Stripe says a bill was paid, no account holds that customer, and Stripe says the customer has a live plan: one note goes to support@. Nothing is unlocked and nothing is written. With no live plan there is no note, as before. If Stripe can't be asked, the message is answered so that Stripe sends it again.
- **"No such customer" (UF-10).** Stripe gives that answer for a deleted customer and also to a key of the wrong kind or of another Stripe account. Where the record holds a live plan, the read of the plan now stops and the record stays exactly as it was. Stripe's message is answered 500, so it comes again. A shaper's own press says "try again", and Your plan goes on showing the stored plan.
- **Starting a payment** holds to the same: no new customer is made and nothing is emptied.
- **With no live plan on the record nothing changed.** A plan bought for the first time opens on the same requests to Stripe as before. The one extra question is asked only when Stripe lists nothing at all for a customer whose record holds a live plan.

## Every new sentence the founder reads

In the note's email, which goes to support@ only:

- Subject: `Shaper Assistant plan: payment taken for a plan, but no account holds this customer`
- First line: `A payment was taken for a plan, from a customer no account on Shaper Assistant holds. Nothing was unlocked for anyone. Look at this customer in Stripe: the plan may need to be cancelled and the payment refunded.`
- Under it, the usual lines: `Plan: (not known)`, `Name: (not known)`, `Email: (not known)`, `Stripe customer: cus_...`, `When: ...`, and the sign-off every note has.

No shaper reads anything new. Both sentences are on `30-WORDS.md`, section 8, with the other notes added after Phase 29's page was marked up. `29-WORDS.md` did not change.

## The review's WR-01, fixed here too

A shaper with a GOOD plan waiting for its first payment pays for the EPIC plan and comes back. If Stripe still listed the EPIC plan as unpaid at that moment, the note read "Your GOOD plan starts (day). You pay nothing until then."

- **A fresh read:** while a plan above the one in force is unfinished or not known to be paid, the server answers "try again". The page asks again, five times in all, a second apart, and at worst ends on "We're still checking with Stripe. Your plan will show as soon as it's through."
- **The stored copy** (after 30 reads of Stripe in ten minutes): the record can't tell who has just paid for EPIC from who has just bought GOOD, so a GOOD plan still waiting for its first payment is answered "try again" too. Somebody who really did buy GOOD and has used up the 30 reads sees the "still checking" line, which is true, in place of the day. Plans already paid for are named as before.
- **Backing out, or a refused card:** Stripe sends them back to an address with no mark on it (`cancel_url`; pinned in checkout.test.ts), so no note is asked for and nothing keeps trying. A refused try that Stripe has closed no longer counts, so a later purchase of GOOD gets its usual note.
- No new words. No browser spec needed a change: the suite's stand-in answers the plan from its own cookie and never reaches this rule.
- **Not closed:** if Stripe's list did not hold the new EPIC plan at all on the first read, the note could still name the GOOD plan. Stripe makes the plan before it sends the browser back, so this isn't expected; step 5 of the walk sheet is where it would show.

## Fitted to 32-10

- The read may end a waiting GOOD plan and ask for the list a second time. The new refusal is judged on the first list only, before that, as the plan says: by the second list Stripe has already answered for this customer.
- The checkout reads the record once, and the refusal uses that same read, so it costs nothing more.

## Deviations from plan

1. **The refused checkout logs a line of its own.** The action's own log line writes only the kind of an error, which for this one is the bare word "Error". The founder could not have told it from any other failure.
2. **Three test cases that pinned the old reading over a live plan were changed to the new rule**, each with a note or a new name saying so:
   - sync.test.ts, "a customer Stripe no longer has reads as no plan" now starts from an ended plan
   - sync.test.ts, "no plan at Stripe, or a customer Stripe no longer has: the price is cleared with the rest", the same
   - checkout.test.ts, "a stored customer Stripe no longer has ... is replaced" now runs on a record with no plan and one with an ended plan
3. **phase29-words.test.ts leaves the new kind out by name**, as it does the two kinds Phase 30 added. phase30-words.test.ts lists it, and its page was written again.
4. **app/actions/billing.ts was changed** only for the review's WR-01, added to this plan by the orchestrator.

## For the go-live page

1. **The log line of a refused read**, word for word:
   `billing: a plan was not read, because Stripe does not know this customer and the record holds a live plan; nothing was changed`
   and of a refused payment:
   `billing: a checkout was not started, because Stripe does not know this customer and the record holds a live plan; nothing was changed`
   One of these for many shapers means the Stripe key in Vercel is wrong. Nobody lost a plan: put the right key back and redeploy. For one shaper only, it means that customer was deleted at Stripe while their plan was live. **So never delete a customer in Stripe to end a plan: cancel the plan.** After such a deletion the stored plan runs out by itself at its paid-for time, but that shaper can't buy again until the record is put right by hand.
2. **The new note's subject** is `Shaper Assistant plan: payment taken for a plan, but no account holds this customer`. When it comes: open Stripe, search for the customer id in the note, cancel the plan and refund the payment, or find out whose it is. The log line beside it: `Stripe webhook: invoice.paid, A PAYMENT FOR A PLAN FROM A CUSTOMER NO ACCOUNT HERE HOLDS: nothing was unlocked; look at the customer in Stripe`
3. **The two read-only roads with a customer Stripe doesn't know:** neither writes anything to the account's record.
   - *Moving up* (`move-up.ts`) reads "no plans", answers "buy it as a new plan" and stores no yes. The press that follows goes through the checkout, which now refuses.
   - *Stripe's own pages from Your plan* (`portal.ts`) asks for a page and Stripe refuses, or, for a bill to pay, finds no bill. The shaper reads "try again".

## Worth knowing

- A practice copy of the real database made after plans are being sold will hold live plans whose customers the test key can't see. Those accounts will say "try again" there, on purpose. Accounts with no live plan work as before.
- The note says a payment was taken. If Stripe marks a $0 bill as paid for an unknown customer's GOOD plan in its free month, the note would come for that too. Look at the amount in Stripe.

## Checks

| Check | Exit | Result |
|---|---|---|
| New tests before each change | 1 | Task 1: 19 failed. Task 2: 10 failed. Task 3: 5 failed. WR-01: 8 failed. Each for the missing rule |
| Task 1's list | 0 | 730 passed |
| Task 2's list | 0 | 600 passed |
| `npx vitest run lib/billing lib/contact components/billing --maxWorkers=2` after Task 3 | 0 | 4,013 passed |
| `npm test -- --maxWorkers=2` on the plan's three commits (the WR-01 change was put in before the run ended) | 1 | 25,369 passed, 6 failed: three on their 5-second limit while the Mac's load was over 100, and the three below |
| lib/billing, lib/contact, components/billing, lib/launch, lib/auth, lib/entitlements, lib/db, lib/legal and lib/early-user-server.test.ts, on the finished code | 1 | 6,952 passed, 6 failed: three on their 5-second limit, and the three below |
| Every test that ran out of time in either run, run again alone | 0 | all passed (487 in three files, and the two geometry ones) |
| `npx tsc --noEmit` | 0 | no errors |
| `npm run lint` | 0 | no errors; 3 warnings, all in files this plan did not touch |

**Three tests fail, and not from this plan:** `lib/db/account-entitlement-read.test.ts` still says an EPIC plan bought in the free month waits for its first payment ("the price list holds four early prices ...", `founders_high_month` and `founders_high_year`). Plan 32-10 changed that rule in the reader and did not run or change this file. The test and all it reads (`lib/entitlements`, `lib/db`, `plan-state.ts`) are the same as at this plan's base commit. Reported, not patched: the test should say that only the GOOD plan waits. `npm test` exits 1 until it does.

## Self-Check: PASSED

- Commits found: f78c4512 (the note), 1a6df0a5 (the read), e7255dd5 (the checkout), ce131389 and 3826e623 (the review's WR-01).
- `lib/billing/way-back-note.test.ts` found. No file this plan may not touch was changed, apart from `app/actions/billing.ts` for WR-01.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
- PASSED is for this plan's own work. The three `lib/db` failures above are open.
