---
phase: 32-test-money-run-through-and-go-live
plan: 09
subsystem: billing
status: complete
tags: [go-live, checklist, stripe, vercel, early-users, one-push]

requires:
  - phase: 32-test-money-run-through-and-go-live
    provides: "32-01 the live catalogue run and its key file; 32-02 the note for a payment no account holds; 32-04 migration 0025 and the twelve-line column check; 32-05, 32-06 SHAPER_PLAN_CHOICE and 32-WINDOW-LOOK.md; 32-07 the email row; 32-10 which plan waits for a first payment"
provides:
  - "32-GO-LIVE.md: the one page the founder follows from Friday, January 1 to March, 40 numbered steps, numbers unchanged"
  - "One push, on Friday, with plans off. The weekend is keys, prices and a new deploy"
affects: [32-11]

key-files:
  created:
    - .planning/phases/32-test-money-run-through-and-go-live/32-09-SUMMARY.md
  modified:
    - .planning/phases/32-test-money-run-through-and-go-live/32-GO-LIVE.md
    - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
    - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md
    - .planning/todos/pending/2026-12-30-what-the-words-phase-leaves-for-go-live.md

decisions:
  - "One push on Friday, not two: everything is finished and merged on one branch, and the window is off without its setting."
  - "The window is looked at before Friday if he has ten minutes; its switch stays on Monday, after the last marking run."
  - "The step numbers stay as they were, because 32-11 names them."

actuals:
  tokens: 10600   # chars/4 over the diff from 39ec78f7, this summary included
  tasks: 2
  commits: 3   # two task commits and this summary
---

# Phase 32 Plan 9: The go-live checklist, checked line by line

`32-GO-LIVE.md` now tells the founder, step by step, what to type, what he will see and what to do if he sees something else. Every command, option, setting name and expected line on it was held against the code at 39ec78f7.

## One push, and why

The page had two pushes: the new site on Friday, the window at the weekend. That was written when the window might not be ready. Now it is one push, on Friday.

- **It is simpler.** All of it sits merged on one branch. Leaving the window out of Friday would mean taking finished work apart, and testing a mix nobody has run.
- **It is as safe.** Without `SHAPER_PLAN_CHOICE` the window asks nobody, and with plans at interim it asks nobody whatever that setting says (`lib/plan-choice-asked-server.ts:37` and the rule it calls).
- **The checks count once.** The gate and the review look at the very code that goes live, and no new code arrives between Friday and Monday.
- **The privacy page is true from Friday.** It says a shaper can change their answer about email, and that row is in the same push.
- **The note for a payment no account holds** is live before the first sale.
- **The database is the same either way:** all three migrations go in before Friday's push.

What it costs: a word he wants changed in the window after Friday needs one small push of its own. So the page asks him to look before Friday if he has ten minutes.

## The order, and the reason for each

1. **Migrations 0023, 0024 and 0025 before any push, a private copy too.** The new code reads the new columns, and a private copy reads the real database. All three only add.
2. **The look at the early users on Friday.** It finds a missing row for the site owner's own plan three days early.
3. **The webhook address after Friday's push.** The address does not exist before it.
4. **The key and the signing secret before plans are on.** With the key and no secret, a payment is taken and Stripe's message is refused. With no key, an account that has a Stripe customer can't be deleted.
5. **The prices before plans are on.** With no price in Stripe nothing can be bought.
6. **Mark, then plans on, then move the moment.** Marked first, nobody finds a padlock before their free month. Moved after, whoever signed up in between is taken in.
7. **The window after the last marking run.** Each account is asked once, and must be asked as what it is.
8. **The purchase last, from a new account.** The founder's own can't buy, and an early user's would pay half.

## The proof, step by step

"Dry" means the script's own functions were run here on made-up accounts or a made-up Stripe, with no network. "Dashboard" means nobody can check it before the day.

| Step | What the page promises | Where it is held | Changed? |
|---|---|---|---|
| A | `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `CLERK_SECRET_KEY` in one file; count of 3 | `drizzle.config.ts:18-31`, `scripts/mark-early-users.ts:139` | the clipboard is emptied at the end |
| B | a setting for Production only | `lib/entitlements/reader.ts:447-453`, `lib/billing/stripe-client.ts:51` | **the same name may exist for Development; leave it** |
| 1 to 4 | Stripe's settings and the account's number | dashboard; 29-SANDBOX.md, Settings | a look for anything Stripe still asks for |
| 7 | 6 of 19; three tables missing; 23 | `scripts/check-preference-columns.ts:669-685`; the journal ends at 0025 | **"ends with an error" taken out: it prints none** |
| 8 | `migrations applied successfully!` | drizzle-kit's own text | added |
| 9 | 19 of 19, 11 of 11, 5 of 5, 7 of 7, three higher | the same script; seen on the practice copy by 32-04 | no |
| 10 | the two lines, about 260, about a dozen | `lib/entitlements/early-users-plan.ts:642, 918`; dry | **the two days it prints are for a launch today: told to pass over them; two lines to type, not one** |
| 12 | `SHAPER_LAUNCH_DAY`, `2027-01-04` | `lib/launch-day-server.ts:64` | no |
| 13 | January 1, 17 and 2 | `scripts/fill-legal-days.ts`; dry for today = December 31 and January 1, 2, 3 | no |
| 14 | `termsDay` in the page's source | `app/layout.tsx:121, 245` | Pricing "not found" there is right |
| 16 | the strip, the cards, the pricing line, the email row | `lib/launch/launch-copy.ts:46, 56, 63`, `lib/launch/terms-notice-copy.ts:20`, `components/app-settings-dialog.tsx:213` | the exact words, and the email row |
| Friday slips | January 17 for Friday or Saturday, 18 for Sunday | dry | no |
| 17 | eight messages, the address, the version | `lib/billing/webhook.ts:137-151`, `app/api/webhooks/stripe/route.ts`, `node_modules/stripe/cjs/apiVersion.js:5` | no |
| 18, 20 | `STRIPE_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY` | `lib/billing/server-deps.ts`, `lib/billing/stripe-client.ts` | leave Development's key alone; empty the clipboard |
| 21 look | live mode, the account, 0 of 2, a list of missing | `scripts/stripe-catalog.ts:521`, dry | **"ends with an error" taken out; the account's name reads as he named it, `ShaperAssistant.com`, so the page no longer stops him there** |
| 21 run | seventeen `made` lines, the four lines, the file deleted | `scripts/stripe-catalog.ts:265-277, 463, 472` | the count and the last line, in the script's words |
| 23, 24 | the window; a new deploy | `lib/plan-choice-asked-server.ts:37` | **no second push** |
| 25 | the two refusals | `lib/billing/webhook.ts:200, 206` | one more way out: tell the agent |
| 27, 28, 31 | every line and both days | `early-users-plan.ts`; dry for January 4 at 7:00, 7:09, 7:11 and 7:12, and every hour of the day | **if a second try says the moment is on the record, the first run worked** |
| 29 | `interim` to `1` | `lib/entitlements/reader.ts:447-453` | the Production one, no space |
| 30 | the two Choose buttons | `lib/pricing/pricing-copy.ts:75` | their exact words |
| 33 | `SHAPER_PLAN_CHOICE`, `1` | `lib/plan-choice-asked-server.ts:37` | skipped if step 23 showed something wrong |
| 35 to 37 | the window first, then Pricing, Monthly, Choose EPIC Plan; $15.00 | `lib/launch/choose-plan-copy.ts:44`, `components/billing/plan-return.tsx:183-192` | **the window opens on a new account and the page didn't say so; the computer needs a private window** |
| 38 | four things to check | dashboard, his inbox | it said three |
| 39 | the plan ended, the padlock back | `lib/billing/billing-copy.ts:433` | leave each screen and come back |
| Turning back | interim, a new deploy, charged by hand | `app/actions/billing.ts` (every paying road asks the switch first) | **cancel the plan, never delete the customer** |
| February 4 | the first GOOD payments, all at once | `lib/billing/first-payment.ts` | step 31's moment, not step 28's; EPIC is paid on the day |

## If step 10 says nobody holds the site owner's own plan

Two lines for him, with the key file of step 6. Look, then run:

```bash
MOVE_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/move-hand-marks.ts --production --check
MOVE_ENV_FILE=~/Downloads/live-keys.txt npx --no-install tsx scripts/move-hand-marks.ts --production
```

The second should end with `marked in Clerk but missing from the record: 0`. Then step 10 again. It last ran on the real database on December 24, so this should not be needed.

## The three older lists

Each now says under its title that it is overtaken. Every open item, and where it went:

| Item | Where |
|---|---|
| The migrations, the column check | steps 6 to 9 |
| Stripe's retries, emails and refund approval | steps 1 to 3 |
| The webhook, its secret, the live key, the catalogue | steps 17 to 21 |
| Key and secret before any real customer | steps 18 to 25, before step 29 |
| The hand-marks script | above; only if step 10 stops |
| The marking runs, before and after the switch | steps 27, 28 and 31 |
| Clearing the old tags | step 34 |
| The first real payment and its refund, his own account never charged | steps 35 to 39; step 10 reads his plan's line |
| Reading a real receipt | step 38 |
| Limits, paying and the rude-name fix live together | step 15 |
| The terms' and privacy page's days, the two words pages | step 13, an agent's |
| The terms' date in a private copy's source | step 14 |
| The look at the live site | step 16 |
| Two plans on one account, first payments, refunds, copies by email | The month after |
| The first month's list to watch, February 4 and 18, March 4 | The month after |
| The privacy and terms sentences, one refund rule | done in Phase 31 |
| The two safeguards on the catalogue run | done in 32-01 |
| A payment nobody hears about; a wrong key emptying a plan | done in 32-02 |
| What to see with test money | the two sittings, 32-TEST-MONEY.md |
| Sign-up code in the inbox; the phone; a note at support@ | steps 35, 37 and 38 |
| The email to shapers, Resend's rule, the send sheet | left out: no launch email (D-10) |
| A full street address on the site, a postal address | left out: its own to-do, after launch |
| The refund forgotten when an account is deleted (IN-07) | left out: small, after launch |
| A price rise has no notice built | left out: a to-do. He must not raise a price before it is built |
| The yearly reminder's words | left out: AFTER-03, before the first yearly renewal |
| California's tax, read from a test checkout | its own to-do; step 38 also writes down the real one |
| Launch slips by days after the marks | "Turning it back" says to ask the agent; the lines stay on the older list for the agent |
| Deleting test cases that only fit the old terms | left out: an agent's, after launch |
| `SHAPER_SELLER_NAME`, `SHAPER_SELLER_ADDRESS` | step 12 |

## What was not run

- **Nothing was run against the practice copy, the real site, Stripe, Clerk or Vercel.** 32-08 lets nobody touch the practice copy before `walked two` is recorded, and that is December 31. So the column check, the marking script and the catalogue's `--check` were not run there. Their printed lines rest on the code, on 32-04's recorded practice run, and on the dry runs above.
- `npx --no-install tsx scripts/stripe-catalog.ts --describe` was run. It needs no key and reaches nothing.
- No test, build or server.

## Deviations from Plan

- **The second push is gone**, on the brief's question. 32-11's Task 3 (a gate for a second push) and the word "second" in `32-WINDOW-LOOK.md` and 32-11 are now out of date. They are outside this plan's files, so they are named here and not changed.
- **Task 2's automatic check names the wrong file.** The switch is read in `lib/plan-choice-asked-server.ts`, not `lib/plan-choice-server.ts`. The check was run against the right one.
- **The practice-copy dry runs of the plan were not done**, for the reason above.

## Self-Check: PASSED

- 32-GO-LIVE.md holds every name both tasks' checks look for, steps 1 to 40 in order, no long dash, no key, no account number, no connection string, no legal name and no address.
- The three older lists each name 32-GO-LIVE.md. 32-WINDOW-LOOK.md is there.
- Commits c3c01e17 and a7aa5e5c are on this branch. Only the four planning pages above and this one changed.
