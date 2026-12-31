---
created: 2026-12-30T00:00:00.000Z
title: What the early users phase leaves for go-live
area: billing
severity: major
files:
  - scripts/mark-early-users.ts
  - scripts/move-hand-marks.ts
  - lib/entitlements/early-users-plan.ts
  - lib/entitlements/move-plan.ts
  - lib/entitlements/hand-mark.ts
  - scripts/stripe-catalog.ts
  - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
  - .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md
source: Phase 30, plan 30-05 (that phase's D-01, D-09, D-14, D-21, D-22); put in order, with the catalogue run, the terms' date and the notice, by plan 30-08; brought up to the rule for plans bought in the free month (D-24) by plan 30-14.
---

# What the early users phase leaves for go-live

**This list is overtaken (2026-12-30). Follow only `.planning/phases/32-test-money-run-through-and-go-live/32-GO-LIVE.md`. What follows is kept as a record: type nothing from it.**

Your ruling of 2026-12-29, in your own words: "Everybody who is signed up before launch gets the same deal. They are all
early users, period." So the Pro tag you once set by hand counts for nothing from launch day: the EPIC plans it gave end
at the launch moment, and those shapers get the free month and the half price like everyone else. Your own account is
the one exception: it keeps the EPIC plan for nothing, with no end date, and is never charged ("i want to give myself a
free slot").

**You type every line on this page yourself. No agent types any of them, and no agent opens your file.** `<file>` is the
small file you write by hand for a production command, the way CLAUDE.md's Database section says: the production
branch's connection string from Neon, and for the two scripts below the production Clerk instance's secret key beside
it. Delete it when the last command of the sitting is done.

Every line the scripts print is a count or a day. They never print a name, an email, an id or a key. If a line you see
is not the line written here, stop and ask before the next step. A run that stops with a sentence beginning
"Refusing" has changed nothing.

The three lines you will type most (steps 4 and 6):

```
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now --promised-launch-day <launch day>
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --launch-at now --promised-launch-day <launch day>
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --promised-launch-day <launch day>
```

The first only looks and writes nothing. The second is the real run. The third reads the record back.

`<launch day>` is the day you put in `SHAPER_LAUNCH_DAY`, written the same way, like 2027-01-12: the day the site and the
email named. With it the script stops, before it writes anything, if the free month or the half price would end on any
other day than the ones they named, in California or in Hawaii.

## First, choose the launch day

**Make the switch on the 1st to the 27th of the month, before 4 PM Pacific, with step 6 done by then too.** Phase 31's
page adds: not before 4 in the morning, Pacific.

Why: the free month is counted by the world clock, where 4 PM Pacific is already the next day. After a launch on the 28th
to the 30th, a plan by the month can't be bought for some hours on the first days of the free month. The shaper is told to
try again in a few hours, or to choose by the year. January is the worst: after a launch on January 28 it can be almost
three days in all.

## The steps, in this order

(The numbers changed on 2026-12-30, when the old step 1 went. Pages written before that may say step 2 for step 1 here, or
step 4 for step 3.)

### 1. Before this branch is next pushed: migrations 0023 and 0024, then one look

The live site reads the new columns the moment this branch's code goes live, so the real database gets both migrations
first. Both only add, so the site that is live today keeps working after them. One run of your own migrate command
applies both.

- [ ] Look first, and note the count on the last line:
      `CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts`
- [ ] Migrate: `MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate`
- [ ] Look again with the first line. The read-back is the proof. You should see `account_entitlements` end
      `(19 of 19 columns)`, `billing_consents` end `(11 of 11 columns)`, and `drizzle migrations recorded:` two higher
      than before.
- [ ] The same day, once the code is live, one look-first run of the marking script. It writes nothing:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now`
      You should see, among its lines:
      ```
      Accounts Clerk listed: <about 260>
      Made before the launch moment: <the same number>
      Already marked as early users: 0
      Accounts this run would mark as early users: <the same number>
      EPIC plans from the old Pro tag that this run would end at the launch moment: <about a dozen>
      The site owner's own plan: EPIC, no end date, on 1 account. This run does not change it.
      This was a look: nothing was written.
      ```
      This is days ahead of launch, so that launch day holds no surprise. If instead it stops with "Refusing to go on:
      no account in the record holds the site owner's own plan", the hand-marks script has not been run on production
      yet: that is step 3.
- [ ] **An agent's look, on the first preview deploy of this branch.** Both payment windows name the Terms by their date,
      and the site reads that date from the Terms page's own file. `npm run test:e2e:prod` checks that the file is packed
      with the pages. The first preview deploy is the last proof: the source of the home page, the pricing page and one
      design page must each carry the Terms' date. If one doesn't, no plan can be sold from that page.

### 2. Before the switch: the live catalogue run

This is Phase 32's step, and it changed here. An agent builds the two safeguards first
(`2026-12-21-safeguards-before-the-live-stripe-catalogue-run.md`). Then you type the run yourself. No agent ever types
`--live`. It needs your live Stripe key, and Phase 32's own list will say how the script gets it.

- [ ] Run `scripts/stripe-catalog.ts` with `--live`. It makes the two products and the eight prices. It now keeps seven
      portal setups, where Phase 29 kept four. The four new ones let an early user move up at half price inside the 60
      days, and at the usual price after them.
- [ ] It also switches off the founders' old portal setup if the account has one, because a shaper opened in it could pick
      half price after the 60 days. A new live account has none, so expect no line about it.
- [ ] Read the end of what it prints. The seven portal setups must all be there:
      ```
      products: 2 of 2 as expected
      prices: 8 of 8 as expected
      portal setups: 7 of 7 as expected
      catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode true on every object
      ```
      Anything else after `portal setups:` means something is missing or different. Stop and ask.
- [ ] While you are in the live Stripe account, do step 9 too.

### 3. The hand-marks script: before launch day, or not at all

It must have run on production once before step 4, because it is what writes the row for your own plan, and step 4
looks for that row. It did run at the go-live of Phases 25 and 26 on 2026-12-24 (Phase 26's walk-through page records
262 accounts read and 12 of 12 marked accounts held). The paying phase's list asks for one more run and check: do both
before step 4.

- [ ] Look: `MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production --check`
- [ ] Run: `MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production`
      Its second line should read `marked Pro by hand: <n>; the site owner's own: 1`, and its read-back should end
      `marked in Clerk but missing from the record: 0`.

From step 4 on, this script gives no plan for a Pro tag, whatever Clerk says. "What the hand-marks script is for", below,
says what is left for it.

### 4. On launch day, a few minutes before the switch, with the site still at interim

- [ ] Look first:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now --promised-launch-day <launch day>`
      You should see about 260 accounts listed, all of them made before the launch moment, none already marked, the
      count of EPIC plans from the old Pro tag it would end (about a dozen), and this line exactly:
      `The site owner's own plan: EPIC, no end date, on 1 account. This run does not change it.`
      It also shows the three days: the launch moment, the free month's last whole day, and the last whole day half
      price can be started. **If the line for your own plan says anything else, or the run stops with "Refusing", stop
      here.** Nothing has been written, and the hand-marks script (step 3) comes first.

      **If it stops with "Refusing to go on: from this launch moment", stop. Nothing was written.** The days a shaper would
      get are not the days the email named. First check that the day you typed is the one the pricing page shows. If it is,
      the hour is wrong: before 2 in the morning in California (3 in summer), wait for 4. If the day itself is wrong, don't
      switch plans on. Ask first.
- [ ] The real run:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --launch-at now --promised-launch-day <launch day>`
      You should see `Accounts marked as early users by this run: <about 260>` and
      `EPIC plans from the old Pro tag ended by this run: <about a dozen>`, then the read-back, ending
      `Read back from the record: everything is as it should be.`
- [ ] Read it back once more on its own:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --promised-launch-day <launch day>`
      It must end `Read back from the record: everything is as it should be.`, with no line that starts `FAILED`,
      and show `Made before the launch moment and still not marked: 0`, `EPIC plans from the old Pro tag with no end
      date: 0`, and the line for your own plan unchanged. Typed on its own like this, `--check` is the read-back: if
      an account were left unmarked or an old-tag plan left with no end date, it would say `FAILED` and why.

The launch moment is the instant of that real run. The old tag's plans end at that same instant, so no shaper is ever
left with neither the old plan nor the free month. If the real run fails, nothing was written: the moment and the
endings go into the record together or not at all. Run it again.

### 5. Then the switch, as Phase 32's list has it

Until the switch is on, nobody sees anything of the reward. In the minutes between step 4 and the switch the site is
still free to everyone, so the dozen shapers who had the old tag notice one thing only: a new board of theirs starts
public, as it will on the GOOD plan.

### 6. Straight after the switch: take in the accounts made in those minutes

**Do this at once.** A plan bought between the switch and this step keeps its first payment at the earlier moment, a few
minutes before that shaper's free month ends on screen.

- [ ] Look first:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --move-launch-to now --promised-launch-day <launch day>`
      Read what it would do: `This run would move the launch moment <a few minutes> later`, how many accounts made in
      those minutes it would mark, how many of them already pay, and the three days. They are the same days as in step 4
      as long as it is still launch day in California. The line for your own plan must read as in step 4. If it stops with
      "Refusing to go on: from this launch moment", nothing was changed and step 4's moment stands. Stop and ask.
- [ ] The same line without `--check`:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --move-launch-to now --promised-launch-day <launch day>`
- [ ] Then read it back:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --promised-launch-day <launch day>`
      It must end `Read back from the record: everything is as it should be.`, with no line that starts `FAILED`:
      nothing left to mark, `EPIC plans from the old Pro tag with no end date: 0`, and the line for your own plan
      unchanged.

Now everyone who had an account when the switch went on is an early user. Every early user's free month and 60 days
end those few minutes later than step 4 set them, never earlier.

### 7. Clear the old Pro tags in Clerk, by your own hand

Any time after step 4's read-back says `EPIC plans from the old Pro tag with no end date: 0`. **Nothing waits for this
step, and no later step reads it.**

- [ ] In Clerk's dashboard, on the **Production** instance, open each account that carries the tag. There are about a
      dozen.
- **What to delete:** in that account's **Public metadata**, the one entry `"plan": "pro"`. That entry, spelled exactly
  so, is the whole of the old tag.
- **What to leave:** every other entry on those accounts. On your own account, the entry `"role": "founder"`: it is what
  makes you the site owner, and it is what the row for your own plan was written from. Everything under Private metadata
  and Unsafe metadata. And the accounts themselves: none is deleted.
- The scripts never say who carries a tag (Phase 25's rule: counts only), so you find the accounts yourself. This line
  says how many still carry it:
  `MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production --check`
  Its second line reads `Accounts still carrying the old Pro tag in Clerk: <n>. Clearing them is yours to do by hand,
  and nothing waits for it.` When you are done it reads 0.
- If you miss one, or never get to it, nothing changes for anyone. The app stopped reading the tag at Phase 25's
  go-live, and from step 4 on the hand-marks script gives nothing for it.

### 8. Only after step 6: the first real payment

Phase 32's list has the purchase itself. Make it **from a separate new account made after step 6, never from your own**.
That account is not an early user, so it pays the normal price, which is the price to prove with real money. Then refund
it in full. Your own account holds the EPIC plan with no end date: the app draws it no button that pays, and the server
refuses to sell it a plan.

- [ ] Pay, and refund it in full.

### 9. One setting to look at once on the live Stripe account

It is already on Phase 32's list (the paying phase's to-do, "Failed payments"): a card that keeps failing must end the
plan after the last retry. That is what ends a half-price plan, so check it is set before the first early user pays.
A first payment that fails follows the same retries, and the shaper gets the same 14 days to fix the card.

### 10. The first month after launch: two plans on one account, and the first payments

Every GOOD plan bought in the free month is first charged at the same moment: the moment the free month ends. Step 6's
last read-back names it, on the line that starts `The free month's last whole day`. The EPIC plan is different (your
ruling of 2026-12-30): it is charged the day it is bought, in the free month too, so its payments come one by one all
month and none of them waits for that moment.

- [ ] **During that month, watch support@ for a note that says "two plans on one account, the GOOD plan could not be
      ended".** A shaper went from the GOOD plan to the EPIC plan and paid for the EPIC plan that day, and Stripe did
      not end the GOOD plan. The app keeps trying, so look in Stripe first. If the GOOD plan is still there, **end it in
      Stripe before the day the note names. If you don't, the GOOD plan is charged too.** After that day, end the GOOD
      plan and refund its charge.
- [ ] Any other note about two plans on one account in that month: look at that account in Stripe the same way, before the
      free month ends.
- [ ] **On the day of the GOOD plans' first payments, look at Stripe.** They come within about an hour after that
      moment. Look for payments that failed, and for any account charged twice: a shaper charged for the GOOD plan that
      day who also paid for the EPIC plan earlier in the month.
- [ ] **If you refund an EPIC plan bought in the free month,** the shaper goes back to the free month until it ends,
      then to the FAIR plan. The GOOD plan they may have had waiting is gone, and nothing is charged for it. They can buy
      either plan again at half price.

## Two things that go with this list

### When the terms' date changes

Phase 31 puts the new terms on the terms page. From that moment every yes names the new date by itself: the site reads the
day from the line that starts `Effective date:` and stops at its end.

- [ ] **An agent's step, in the same commit as the new date.** Two words pages quote that date, `29-WORDS.md` and
      `30-WORDS.md`, and a test holds each one. Write both again:
      ```
      WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts
      WRITE_PHASE30_WORDS=1 npx vitest run components/billing/phase30-words.test.ts
      ```
      Without them the unit tests fail on both pages.
- [ ] Yours, afterwards: open a payment window and check that its line reads the new day.

### The notice to shapers

- [ ] It goes out as Phase 31's page has it, and **only once this phase is live in the code**. It names the days and the
      window's line about the terms, and this phase is what builds them.

## If, and what is left

### If launch slips by days after the marks are written

On the new day, look first and then for real. `<new launch day>` is the day `SHAPER_LAUNCH_DAY` holds now. The email named
the old one, so shapers need telling too (Phase 31's page, "If a day moves").

```
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --move-launch-to now --launch-slipped --promised-launch-day <new launch day>
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --move-launch-to now --launch-slipped --promised-launch-day <new launch day>
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --promised-launch-day <new launch day>
```

The look says `Launch slipped: this run would start every early user's free month again from the new launch moment, and
would mark every account made since the old one: <n>`, and that the old tag's plans would end at the new moment. Without
`--launch-slipped` a move of more than 48 hours is refused. In the days between, the site is still free to everyone, so
nobody has lost a feature; the dozen shapers' new boards start public.

**Once anyone has bought a plan, don't move launch without looking at Stripe first.** A plan already bought in the free
month keeps the first-payment day Stripe was given. If launch moves later, that shaper is charged before their free month
ends on screen. Ask an agent before you type the line.

### What the hand-marks script is for from step 4 on

Two things: the row for your own plan, and a count of the tags still in Clerk. It writes no plan for a tag, and it
refuses `--remove-unmarked` with "Refusing to remove anything: launch day is on the record". So running it again at any
time, only to look or by mistake, is safe.

### What is not yours to do

Nothing at Stripe for the free month. The free month is the app's own record: the launch moment the marking script
writes is the whole of it. A plan bought in the free month sits at Stripe from that day, with nothing charged and its first
payment set for the moment the free month ends. The app does that by itself.

### Two old settings, if you ever added them

If `SHAPER_SELLER_NAME` and `SHAPER_SELLER_ADDRESS` are in Vercel, delete them. Nothing reads them now.

### When a shaper asks for a copy by email

Every payment window says to email support@shaperassistant.com for a copy of the terms of the purchase and the refund
policy. Nothing in the app sends it. Answer within five days.

## By design, so it does not look like a mistake later

- **An account made after step 6's run is not an early user**, however often the script runs afterwards.
- **On production the launch moment can only ever be moved later.** The script refuses an earlier one before it writes
  anything.
- **A shaper who had the old Pro tag keeps every board**, past the GOOD plan's numbers too. The things only the EPIC plan
  has, their logo and the One Long Sheet among them, need the EPIC plan again.
- **Your own plan is out of both scripts' reach.** Neither can end it, remove it or change it, and every look and every
  read-back says so on a line of its own.
