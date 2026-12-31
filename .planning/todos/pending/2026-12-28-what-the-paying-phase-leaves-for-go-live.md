---
created: 2026-12-28T19:10:00.000Z
title: What the paying phase leaves for go-live
area: billing
severity: major
files:
  - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md
  - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WALK.md
  - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
  - lib/billing/webhook.ts
  - scripts/stripe-catalog.ts
  - scripts/move-hand-marks.ts
---

**This list is overtaken (2026-12-30). Follow only `.planning/phases/32-test-money-run-through-and-go-live/32-GO-LIVE.md`. What follows is kept as a record: type nothing from it.**

## Due before the next push of this branch, not at go-live: migration 0023

The live site is at interim, and it reads the new plan columns the moment this branch's code goes live. So the real
database needs migration 0023 first, or the site can't read anybody's plan. The migration only adds, so the site that is
live today keeps working after it.

**The founder runs it, from this branch, the way CLAUDE.md's Database section says. No agent does.** `<file>` is the small
file he writes by hand.

1. Look first, and note the count: `CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts`
2. Migrate: `MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate`
3. Look again, with the first line. The read-back is the proof: all seventeen `account_entitlements` columns named
   `(17 of 17 columns)`, `billing_consents` `(11 of 11 columns)`, and `drizzle migrations recorded:` one higher than before.
4. He deletes his file.

Everything below waits for Phase 31 or 32.

## Problem

Phase 29 was built and walked with test money, on the practice copy. The live Stripe account, the live site's settings and
the public pages know nothing of it yet.

## Phase 31: the words

- [ ] **Rewrite the three sentences that stop being true the day charging opens** (an agent drafts, the founder reads).
      They are quoted in `29-WORDS.md`: the privacy page's line 26 (what we receive about a payment) and line 50 (the
      payment provider with no name), and the terms' line 62 ("payments are not refundable").
      Three more lines to look at are listed under them.
- [ ] **Keep the refund rule to one rule everywhere** (an agent): 14 days from the first payment, more where the law gives
      more, and moving up brings no new days (D-12).
- [x] **The wordings under "Words worth a second look" in `29-WORDS.md`**: settled 2026-12-29, "use all suggested words"
      (quick 261229-bwb).
- [ ] **The terms and the 30 days.** The agreement now promises at least 30 days' notice of a price change. Nothing in the app
      sends one: the founder writes to everyone on a plan before he raises a price.

- [ ] **The address on the site.** California's rules for online sellers may want a full street address, and perhaps a phone number, shown
      before payment; the terms show a town and ZIP. The founder decided against a lawyer (2026-12-29). Ask Stripe whether its checkout or
      receipt already covers this as merchant of record, then he decides. Quoted in Phase 31's `words/CHANGES.md`, decision 3.
      **Stripe answered 2026-12-29: it can't say; its documents claim nothing about either law.** The text itself, read the same day on
      california.public.law (not legal advice):
      - Section 17538(d) looks as if it reaches us: whoever sells or supplies a service online to a buyer in California shows, before
        taking payment, the refund policy, the legal name and the full street address the business is run from. It may be on the
        screen where the order is placed (our payment window), no smaller than the offer, with a line saying how to get it by email
        (sent within five days). Not certain: whether a web app counts as a "service" here, and what Stripe collecting the money changes.
      - Its way out for someone working from home, 17538(d)(3) with 17538.5(b)(2): a private mailbox at a mail-receiving shop, whose
        street address is shown instead, once USPS Form 1583 and the shop's acknowledgment are signed. A post office box is not in it.
      - Civil Code 1789.3 (the phone number) does not seem to reach us: 1789.2 limits it to electronic shopping systems for tangible
        goods and physical services, and leaves out computerized data.
      - **Settled 2026-12-29 (the founder): his home address at first, on the site and in the notice, and a private mailbox's once money
        comes in.** Changing it is one setting on the live site. It is never kept in this repository.
- [ ] **His own account is never charged** ("i want to give myself a free slot", 2026-12-29). It holds EPIC with no end date as the site
      owner's grant (Phase 25). On launch day read back that it still does. The real-money purchase is made from a separate new account.
- [ ] **A price rise or a cut to a plan is not built.** The terms will promise 30 days' email and that a cut waits for each shaper's renewal.
      Neither may be done until it is.

## Phase 32: the live Stripe account

The founder does each of these, in Stripe's live dashboard. They are the sandbox's settings again (`29-SANDBOX.md`, Settings).

- [ ] Failed payments: custom tries after **3, 5 and 7 days**. After the first failure, leave the subscription past-due.
      After the last, cancel the subscription, and leave the invoice past-due.
- [ ] Emails to customers: failed payments **on**, expiring cards **on**, the confirm-payment link **on**, upcoming
      renewals **off**.
- [ ] The yearly reminder: **30 days** before, if the page offers a time. At the first sitting he did not say whether it does.
- [ ] Managed Payments refunds: **"Email me for approval"** (D-07).
- [ ] **The webhook address.** Point one at the site's `/api/webhooks/stripe`, with exactly these eight messages:
      `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
      `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`,
      `charge.dispute.created`.
- [ ] **Its signing secret goes in Vercel, for Production only**, as `STRIPE_WEBHOOK_SECRET`. The founder pastes it there
      himself. It is never typed in a chat, a page or a terminal.
- [ ] **The live key goes in Vercel, for Production only**, as `STRIPE_SECRET_KEY`. No live key ever reaches a preview or a
      Mac. The app already refuses a live key anywhere but the live site.

## Phase 32: before the switch is turned on, in this order

- [ ] **The two safeguards first, then the live catalogue run.** The safeguards are an agent's
      (`2026-12-21-safeguards-before-the-live-stripe-catalogue-run.md`). The run makes the two products, eight prices and
      seven portal setups on the live account, with Stripe's own login page for shapers off; the founder runs it.
- [ ] **The key and the signing secret must be in Vercel before any real account has a Stripe customer.** On a server with
      no Stripe key, deleting such an account in Clerk's dashboard is answered with an error, and Clerk tries again and
      again. Clerk can switch off an address that keeps failing, and the same address carries the founder's note for each
      new account. (The founder sets them; an agent checks the order.)
- [ ] **The move script** (`scripts/move-hand-marks.ts`) is the founder's to run. First with `--check` and then for real on
      the practice copy, and later the same two on production. Its lines are at the top of the script. Phase 29 changed it
      so that it can't delete a paying shaper's record, and nobody has run it since (`29-07-SUMMARY.md` says why).
      - **2026-12-29:** run it before the marking run of launch day, or not at all. From that run on it gives no plan for a
        Pro tag (Phase 30, D-22; step 3 of `2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`).
- [ ] **Read a real receipt before selling opens to everybody** (the founder; D-10). It must give the renewal terms, the
      cancellation policy and how to cancel. If one is missing, `29-BUYER-EMAIL-IF-NEEDED.md` is built first.
- [ ] **Limits, paying and the Shop's rude-name fix go live together** (an agent pushes on the founder's word). The three are
      on this branch: Phase 28's saved-board limits, Phase 29's paying, and the quick task of 2026-12-28.

## Found by the code review and the security check, small, to settle before charging opens

None can happen while the switch is off or at interim. `29-REVIEW.md` and `29-SECURITY.md` have the detail.

- [ ] **A payment nobody hears about** (IN-06; an agent). If a shaper pays in another tab in the second their account is being
      deleted, Stripe's message names nobody we know and is ignored. Send the founder a note instead.
- [ ] **"Refunded before" is lost when an account is deleted** (IN-07; the founder says whether it matters). His rule is one
      refund for each shaper. Someone who deletes the account and signs up again reads as never refunded.
- [ ] **A wrong Stripe key must not empty a shaper's plan** (UF-10; an agent). The check that reads a plan back takes Stripe's
      "no such customer" to mean "no plan". Stripe says the same to a key of the wrong kind. Deleting an account is already
      guarded against this, and reading a plan is not.
- [ ] **For the privacy page (Phase 31):** Stripe is also sent the account's sign-in id and the number of the agreement.

## Phase 32: to see with test money on a production build

An agent sets these up and the founder walks them, beside what LAUNCH-01 already names.

- [ ] Buying from the phone itself, on the real address.
- [ ] Deleting a test account **from Clerk's side** while its plan is live. Its plan must be cancelled at Stripe. Clerk's
      messages don't reach the founder's Mac, so the second sitting covers only deleting from inside the app.
- [ ] A new account's sign-up code reaching the inbox and not spam (at the second sitting the practice one went to spam).
- [ ] What the app says after a move up the bank turns down.
- [ ] A real phone as the second device: its padlocks go within seconds of buying on the computer.
- [ ] A disputed charge. It should end the plan at once and send the founder a note. Stripe has a test card for it.
- [ ] One of the founder's notes arriving at support@ (D-09). Only the live site holds the mail key, so none has been seen.
- [ ] Buying EPIC as a first plan, and a yearly move up with the app's own button. Both use the roads that were walked for GOOD and
      for the monthly move up.
- [ ] A failed card reaching its fourteenth day, and a cancelled plan reaching its end. Only the unit tests have seen either.
- [ ] A bill made by a month simply running out. The bills at the sittings were made early, by hand.
- [ ] The refund of the second sitting, and the emails, if that sitting could not show them.

## To keep an eye on

- **A refund after a move up, inside the 14 days, gives back both payments.** Suggested to the founder on 2026-12-29 and taken as his
  answer from "use all suggested words"; he was told so and has not said otherwise.
- **A screen left open and in front does not change by itself.** If a plan is bought on another device meanwhile, it shows when the
  shaper switches away and back, or reloads. Known, and small.
- **Refunding by hand: any full refund ends the whole plan.** That includes refunding only the small charge for moving up. To
  give back that charge and leave the plan running, refund a part of it, not all.
- **The EU's withdrawal button and the UK's rules from 1 January 2027.** The founder accepted both (D-11): selling opens in
  every country, relying on Stripe. Stripe's support could not say who carries either. Look again if Stripe ever says that
  it does not. Nothing is built for either.
- **California's tax from 1 January 2027.** California taxes online software from that day, and Stripe adds the tax by
  itself. Nothing to build. The test is its own to-do
  (`2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md`).
- **The first yearly reminder's words.** They have not been read. The second sitting says whether one came. They must be read
  before the first yearly plan renews, a year after launch (AFTER-03): the product, the price, how often, and how to cancel.
- **The founder's note names Stripe's customer id**, so he can find the shaper in Stripe's dashboard. It goes to support@ and
  nowhere else. His to say if he would rather it did not.
