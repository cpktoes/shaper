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
  - lib/seller-server.ts
  - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
  - .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md
source: Phase 30, plan 30-05 (that phase's D-01, D-09, D-14, D-21, D-22); step 3a from plan 30-06 (D-19).
---

# What the early users phase leaves for go-live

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

The three lines you will type most:

```
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --launch-at now
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check
```

The first only looks and writes nothing. The second is the real run. The third reads the record back.

## The steps, in this order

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
      yet: that is step 2.

### 2. The hand-marks script: before launch day, or not at all

It must have run on production once before step 3, because it is what writes the row for your own plan, and step 3
looks for that row. It did run at the go-live of Phases 25 and 26 on 2026-12-24 (Phase 26's walk-through page records
262 accounts read and 12 of 12 marked accounts held). The paying phase's list asks for one more run and check: do both
before step 3.

- [ ] Look: `MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production --check`
- [ ] Run: `MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production`
      Its second line should read `marked Pro by hand: <n>; the site owner's own: 1`, and its read-back should end
      `marked in Clerk but missing from the record: 0`.

From step 3 on, this script gives no plan for a Pro tag, whatever Clerk says. Step 9 says what it is still for.

### 3. On launch day, a few minutes before the switch, with the site still at interim

- [ ] Look first:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now`
      You should see about 260 accounts listed, all of them made before the launch moment, none already marked, the
      count of EPIC plans from the old Pro tag it would end (about a dozen), and this line exactly:
      `The site owner's own plan: EPIC, no end date, on 1 account. This run does not change it.`
      It also shows the three days: the launch moment, the free month's last whole day, and the last whole day half
      price can be started. **If the line for your own plan says anything else, or the run stops with "Refusing", stop
      here.** Nothing has been written, and the hand-marks script (step 2) comes first.
- [ ] The real run:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --launch-at now`
      You should see `Accounts marked as early users by this run: <about 260>` and
      `EPIC plans from the old Pro tag ended by this run: <about a dozen>`, then the read-back, ending
      `Read back from the record: everything is as it should be.`
- [ ] Read it back once more on its own:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check`
      It must end `Read back from the record: everything is as it should be.`, with no line that starts `FAILED`,
      and show `Made before the launch moment and still not marked: 0`, `EPIC plans from the old Pro tag with no end
      date: 0`, and the line for your own plan unchanged. Typed on its own like this, `--check` is the read-back: if
      an account were left unmarked or an old-tag plan left with no end date, it would say `FAILED` and why.

The launch moment is the instant of that real run. The old tag's plans end at that same instant, so no shaper is ever
left with neither the old plan nor the free month. If the real run fails, nothing was written: the moment and the
endings go into the record together or not at all. Run it again.

### 3a. Before the deploy that turns the switch on: your name and address, in two settings

Both payment windows now show every buyer who is selling, above the box they tick: your legal name and your full street
address, with a line on how to get it by email (your ruling of 2026-12-29, D-19). They come from two settings on Vercel
that only you fill in. They are in no file of this repository, and no agent ever sees them or asks for them.

- [ ] In Vercel, open the project's Environment Variables and add these two. For each, tick **Production** only (leave
      Preview and Development unticked) and choose the type **Secret**:
      - `SHAPER_SELLER_NAME`: your legal name, as it should read after the words "Sold by".
      - `SHAPER_SELLER_ADDRESS`: the full street address on one line (street, town, state and ZIP), as it should read
        after your name.
- [ ] Deploy after saving. Save both first, and then make the deploy that turns the switch on (step 4). If the switch is
      already on when you save them, redeploy.
- [ ] On the live site, the first payment window you open (the separate new account's, step 7) must show your name and
      address above the box, with the line about email under them. Read both for a typing mistake before you pay: the
      window is the only place they can be read back.
- If the window says "That didn't go through. Try again in a moment." where the box should be, and has no button to pay,
  the settings did not reach the site. Nothing was sold and nobody was charged. Save them and redeploy.
- [ ] **From then on, answer within five days.** Under your name and address the window says "Email
      support@shaperassistant.com for a copy of this and our refund policy." The five days are not on the screen any
      more (your ruling of 2026-12-29, to keep the windows short), but the rule still gives five: when a shaper writes
      to support@ and asks, send them your legal name, the address the window shows and the refund policy within five
      days of being asked. Nothing in the app sends it for you.

What Vercel's own pages say, read on 2026-12-29, and what the two choices above rest on:

- **A changed setting reaches only deployments made after it was saved.** "After changing a variable, redeploy your
  project in the affected environment. Existing deployments keep their original values, even when a function reads the
  variable at runtime." (vercel.com/docs/environment-variables, and the same on
  vercel.com/docs/environment-variables/managing-environment-variables.) That is why the deploy comes after the save.
- **Secret is Vercel's name today for what it used to call Sensitive.** A Secret's value is write-only once saved: nobody
  can read it back in the dashboard, and `vercel env pull` cannot return it, so a pull never writes your address to a
  file on a machine. It writes a placeholder instead, as it now does for the database's address.
  (vercel.com/docs/environment-variables/sensitive-environment-variables and vercel.com/docs/cli/env.)
- **Secrets are now allowed in Development too**, where the old Sensitive kind was for Production and Preview alone.
  So ticking Production only is your choice here and not Vercel's rule. Keep to it: with Development left out, the
  address is never handed to a dev server on any machine.

With Preview and Development left without them, each copy of the site does something different, by design:

- **A development copy** (your own machine's dev server, the test sitting) draws one line where your name and address
  would be: "The seller's name and address are not set on this copy of the site." It goes on working, so the stand-in
  for Stripe can still be walked.
- **A Preview copy** is a built site like the live one, so it never draws that line. Payment is not open there at all:
  the go-live switch reads as off on a Preview copy whatever it is set to. If a payment window were ever reached there
  it would say try again and sell nothing. So a Preview copy is no place to look for your address, or for the not-set
  line.
- **A production build on your own machine** (`npm run build` with `next start`, and `npm run test:e2e:prod`) is a built
  site too. Its payment windows say try again and sell nothing. That is the same safe answer, not a fault.

**When the private mailbox comes:** change the one setting `SHAPER_SELLER_ADDRESS` to the mailbox's street address,
redeploy, open a payment window and read the line again. No code changes, the version of the words a shaper agrees to
does not change, and nobody is asked to agree again.

### 4. Then the switch, as Phase 32's list has it

Until the switch is on, nobody sees anything of the reward. In the minutes between step 3 and the switch the site is
still free to everyone, so the dozen shapers who had the old tag notice one thing only: a new board of theirs starts
public, as it will on the GOOD plan.

### 5. Straight after the switch: take in the accounts made in those minutes

- [ ] Look first:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --move-launch-to now`
      Read what it would do: `This run would move the launch moment <a few minutes> later`, how many accounts made in
      those minutes it would mark, how many of them already pay, and the three days. They are the same days as in step 3
      unless midnight in Pacific time passed in between. The line for your own plan must read as in step 3.
- [ ] The same line without `--check`:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --move-launch-to now`
- [ ] Then read it back:
      `EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check`
      It must end `Read back from the record: everything is as it should be.`, with no line that starts `FAILED`:
      nothing left to mark, `EPIC plans from the old Pro tag with no end date: 0`, and the line for your own plan
      unchanged.

Now everyone who had an account when the switch went on is an early user. Every early user's free month and 60 days
end those few minutes later than step 3 set them, never earlier.

### 6. Clear the old Pro tags in Clerk, by your own hand

Any time after step 3's read-back says `EPIC plans from the old Pro tag with no end date: 0`. **Nothing waits for this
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
  go-live, and from step 3 on the hand-marks script gives nothing for it.

### 7. Only after step 5: the first real payment

Phase 32's list has the purchase itself. Make it **from a separate new account made after step 5, never from your own**.
That account is not an early user, so it pays the normal price, which is the price to prove with real money. Then refund
it in full. Your own account holds the EPIC plan with no end date: the app draws it no button that pays, and the server
refuses to sell it a plan.

### 8. If launch slips by days after the marks are written

On the new day, look first and then for real:

```
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --move-launch-to now --launch-slipped
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --move-launch-to now --launch-slipped
EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check
```

The look says `Launch slipped: this run would start every early user's free month again from the new launch moment, and
would mark every account made since the old one: <n>`, and that the old tag's plans would end at the new moment. Without
`--launch-slipped` a move of more than 48 hours is refused. In the days between, the site is still free to everyone, so
nobody has lost a feature; the dozen shapers' new boards start public.

### 9. What the hand-marks script is for from step 3 on

Two things: the row for your own plan, and a count of the tags still in Clerk. It writes no plan for a tag, and it
refuses `--remove-unmarked` with "Refusing to remove anything: launch day is on the record". So running it again at any
time, only to look or by mistake, is safe.

### 10. What is not yours to do

Nothing at Stripe for the free month. The free month is the app's own record: the launch moment the marking script
writes is the whole of it.

### 11. One setting to look at once on the live Stripe account

It is already on Phase 32's list (the paying phase's to-do, "Failed payments"): a card that keeps failing must end the
plan after the last retry. That is what ends a half-price plan, so check it is set before the first early user pays.

## By design, so it does not look like a mistake later

- **An account made after step 5's run is not an early user**, however often the script runs afterwards.
- **On production the launch moment can only ever be moved later.** The script refuses an earlier one before it writes
  anything.
- **A shaper who had the old Pro tag keeps every board**, past the GOOD plan's numbers too. The things only the EPIC plan
  has, their logo and the One Long Sheet among them, need the EPIC plan again.
- **Your own plan is out of both scripts' reach.** Neither can end it, remove it or change it, and every look and every
  read-back says so on a line of its own.
