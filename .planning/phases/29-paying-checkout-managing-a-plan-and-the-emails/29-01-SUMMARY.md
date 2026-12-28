---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 01
subsystem: billing
tags: [stripe, managed-payments, checkout, consent, server-actions, drizzle, entitlements, base-ui-dialog, vitest, playwright]

requires:
  - phase: 24-stripe-confirmed-and-set-up-in-test-mode
    provides: the price list (lib/billing/stripe-catalog.ts), the installed Stripe SDK and the test that keeps it out of every browser
  - phase: 25-one-tier-table-behind-every-check
    provides: the tier table, the one reader (entitlementsFor, requireEntitlements) and the account record
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: the pricing page, its Choose buttons and the lock window's look
provides:
  - "lib/entitlements/reader.ts: paidStanding(record, now), PAID_SLACK_DAYS, CARD_GRACE_DAYS; with the switch on the answer is the better of the grant and the paid plan"
  - "lib/db/schema.ts: eleven billing columns on account_entitlements and the billing_consents table; drizzle/0023_billing.sql"
  - "lib/billing/plan-state.ts: Stripe's answer turned into the facts the app keeps (paidFactsFrom, governingSubscription, liveCount, hasLivePlan, LIVE_STATUSES)"
  - "lib/billing/sync.ts: the BillingStripe and SyncDeps interfaces, syncFromStripe(deps, customerId), syncForOwner(deps, clerkUserId), standingOf"
  - "lib/billing/checkout.ts: startCheckoutFor(deps, input), buildCheckoutParams, OFFERED_LOOKUP_KEYS"
  - "lib/billing/stripe-client.ts: stripeForServer(), billingStripeOn(client), describeStripeError, keyPlace"
  - "lib/billing/server-deps.ts: billingDepsForServer(), the one place the real Stripe and the real database are joined"
  - "lib/db/billing-writes.ts: the BillingStore interface, billingStoreOn(database) and every billing statement"
  - "lib/billing/return-path.ts: safeReturnPath, allowedOrigin, withPlanMark, planMarkOf, RETURN_PATHS"
  - "lib/billing/billing-copy.ts: agreementWords, agreementText, AGREEMENT_WORDS_VERSION, OFFERED_PLANS, BILLING_COPY"
  - "app/actions/billing.ts: startCheckout and refreshMyPlan, the server's one way in to Stripe"
  - "components/billing/agreement-window.tsx and plan-return.tsx, both mounted once in app/layout.tsx"
  - "lib/pricing/choose-plan.ts: choosePlan(facts, tier) and the request the Choose button makes for the agreement window"
  - "lib/billing/__fixtures__/fake-billing.ts: fakeBilling(), a pretend Stripe and a pretend database for every later billing test"
  - "lib/billing/stripe-isolation.test.ts: SERVER_ENTRY_POINTS, the list a later plan adds its webhook or action to"
affects: [29-03, 29-04, 29-05, 29-06, 29-07, 29-08, 29-09, 29-10, 29-11]

actuals:
  tokens: 84709
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Billing code takes its Stripe and its database as two small interfaces (BillingStripe, BillingStore) plus a clock. The real ones are joined in one file, lib/billing/server-deps.ts, and a test holds that every call under app/ and lib/ is handed that file's answer."
    - "One rule, paidStanding in the reader, turns the stored facts into paid time. The reader, the sync and the checkout all ask it, so they can never disagree about whether a plan is in force."
    - "The yes is stored before Stripe is asked for anything, and the checkout is made with an idempotency key built from that row's id, so a double press makes one checkout."
    - "A browser file may reach Stripe only through a named server entry point. The isolation test follows imports from every file a browser can load, to the end."
    - "A page that may not import billing code asks for the agreement window through a small request kept in lib/pricing/choose-plan.ts; the window, mounted once in the layout, listens."

key-files:
  created:
    - app/actions/billing.ts
    - components/billing/agreement-window.tsx
    - components/billing/plan-return.tsx
    - lib/billing/plan-state.ts
    - lib/billing/sync.ts
    - lib/billing/checkout.ts
    - lib/billing/stripe-client.ts
    - lib/billing/server-deps.ts
    - lib/billing/return-path.ts
    - lib/billing/billing-copy.ts
    - lib/billing/__fixtures__/fake-billing.ts
    - lib/billing/purchase-path.test.ts
    - lib/db/billing-writes.ts
    - drizzle/0023_billing.sql
    - drizzle/meta/0023_snapshot.json
  modified:
    - lib/db/schema.ts
    - lib/db/queries.ts
    - lib/db/shop-logo-queries.ts
    - lib/entitlements/reader.ts
    - lib/pricing/choose-plan.ts
    - lib/pricing/pricing-copy.ts
    - components/pricing/plan-button.tsx
    - app/layout.tsx
    - scripts/check-preference-columns.ts
    - lib/billing/stripe-isolation.test.ts
    - lib/db/account-deletion.test.ts
    - lib/db/board-limits-source.test.ts
    - lib/db/ownership.test.ts
    - e2e/pricing.spec.ts
    - drizzle/meta/_journal.json

key-decisions:
  - "The Choose button never imports billing code. An older test forbids it, so the button asks for the agreement window through a request kept in lib/pricing/choose-plan.ts and the window, mounted once in the layout, listens."
  - "A plan above the one a shaper holds opens the agreement window; the server decides from Stripe whether one is already paid for. The page only knows the plan in force, which can be a gift, and buying never replaces a gift."
  - "A shaper who already pays is told so inside the agreement window, where there is room for the sentence. Only two short lines are ever shown under a card's button, each on one line."
  - "The version of the agreement's words is worked out from the words themselves, so it cannot be forgotten when a word changes. A test pins today's value."
  - "No email address is sent to Stripe when the customer is made: only the account's id. Stripe's own page asks the buyer for theirs."
  - "The column check also reads the index that keeps one Stripe customer to one account, on the account record's line."
  - "The move-script tripwire is left failing on purpose. It asks for scripts/move-hand-marks.ts to be changed first, which is plan 29-07's work."

patterns-established:
  - "SERVER_ENTRY_POINTS in lib/billing/stripe-isolation.test.ts: a plan that adds a webhook route or another billing action adds its file there, in the open."
  - "KEPT_AFTER_DELETION in lib/db/account-deletion.test.ts: a table with an owner column that is kept when the account goes is named there, with why."
  - "fakeBilling() for any test that needs Stripe or the billing rows: no network, no key, a clock that can be set."

requirements-completed: [BILL-02, BILL-03, BILL-08]

duration: 70min
completed: 2026-12-28
status: complete
---

**Production must be given migration 0023 before this branch is next pushed. The founder runs it and reads it back with the column check (CLAUDE.md, Database); no agent types that command. The live site reads the new columns as soon as this code is deployed, so until the migration has run there, every signed-in shaper's plan would read as one that can't be read.**

# Phase 29 Plan 01: Choosing a Plan Leads to an Agreement Window and on to Stripe's Payment Page Summary

**With charging switched on, a signed-in shaper who presses Choose now reads the plan's terms in a small window, ticks one box, and is sent to Stripe's payment page made on the server; back from Stripe the app reads their plan from Stripe again and unlocks it. With charging off or at interim, nothing changes.**

## Two things to read first

1. **One unit test fails on purpose, and this plan did not touch it.** `lib/entitlements/move-script-source.test.ts`, "the account record has exactly the six columns this script was written for". It is a tripwire from Phase 25: the moment the account record gains a column, it fails and says `scripts/move-hand-marks.ts --remove-unmarked` must be changed from deleting the row to clearing its grant columns before it is trusted again. This plan adds eleven columns, so it trips. Changing that script and that test is plan 29-07's work (its file list names both), and neither file is in this plan's list, so it is left red. Every other unit test passes. Until 29-07 lands, the unit suite's exit code is 1 for this one test, and this plan's own verify command exits 1 for the same reason. Nobody should run `scripts/move-hand-marks.ts --remove-unmarked` in the meantime.
2. **Migration 0023 is written and committed, and has been applied to no database.** Task 2's steps 2, 4 and 5 (the column check before, the migrate on the development copy twice with the check after each, and the app's own read of the real table) need the development database through `vercel env run`. By the brief they are the orchestrator's, and they have not been run. Later plans must not run against a development database that lacks these columns.

## Performance

- **Duration:** 70 min
- **Started:** 2026-12-28T16:43:51Z
- **Completed:** 2026-12-28T17:54:00Z
- **Tasks:** 2 of 2 (Task 2: steps 1, 3 and 6 done here; steps 2, 4 and 5 are the orchestrator's)
- **Files:** 40 changed (22 created, 18 modified), 6,660 lines added, 112 removed

## What a shaper sees

Only once charging is switched on. Until then the pricing page is not there at all, exactly as today.

- **Signed in, on the free plan, pressing Choose:** a small window opens over the pricing page. Its title is "Start your (plan's name) plan". It says the price by the month or the year plus tax where it applies, that it renews until cancelled, that the plan can be cancelled any time and is kept to the end of the paid time, that a full refund is given within 14 days of the first payment, and that the plan starts straight away. Under that is one box, "I agree, and I ask for my plan to start now.", in a row tall enough for a finger. The Continue to Payment button is dimmed until the box is ticked. Cancel, Escape or a press outside closes it, and it opens again with nothing ticked.
- **Pressing Continue to Payment:** the button dims while the server works, then the browser goes to Stripe's own payment page.
- **Back from Stripe:** the shaper lands on the rack. The address is cleaned at once, a line across the top says "You're on the (plan's name) plan." and the page unlocks without signing out. If Stripe has not finished within about five seconds the line says "We're still checking your payment. Your plan will show as soon as it's through."
- **Not signed in, pressing Choose:** the sign-in card opens, headed "Sign in to choose a plan". No agreement window.
- **Already paying, pressing Choose on a plan above theirs:** the window opens, and on Continue it says "You already have a plan, and it's unlocked." (or that the plan is waiting on a payment). Nothing is sold twice.
- **On a plan, pressing Choose on a lower one:** one line under the button, "You're on a higher plan."
- **Their plan can't be read just now:** one line under the button, "Try again in a moment." Nothing is sold on a guess.

No board is touched by any of this, and no email is sent by the app.

## What was built

**What a paid plan means (the reader).** `paidStanding(record, now)` in `lib/entitlements/reader.ts` is the one rule. A plan that is active counts until three days after its paid time ends (Stripe can be a little late saying it renewed), or until its cancel time if it has one. A plan whose card failed counts for fourteen days from the first failure. With the switch on, the answer is the better of a gift and a paid plan. With the switch off, at interim, and in every "See the app as" view, the answer is exactly what it was: a test asks every earlier row again with a paid top-tier plan on the record and expects the same answer.

**Where the facts live.** Eleven new empty-by-default columns on the account record hold what Stripe says (its customer, its plan, the tier, monthly or yearly, the status, five dates and a count of plans in force). A new table, `billing_consents`, keeps each yes: the account, when, the plan, monthly or yearly, the price in cents, the currency, the version of the words, the exact words, and Stripe's checkout once there is one.

**Starting a checkout (`startCheckoutFor`).** In order: the plan must be one of the four on offer; the box must be ticked and the words must be the server's current ones; the shaper's own Stripe customer is found or made once; if a plan is already in force the answer is "you have a plan" after reading Stripe; no more than ten starts an hour; Stripe's price for the plan must match the tier table's amount and currency; the yes is stored; only then is Stripe asked for its hosted page under Managed Payments; older unfinished checkouts for the same customer are closed. The browser sends which plan, the tick, the words' version and where to come back to, and nothing else.

**Reading the plan back (`syncFromStripe`).** The server lists the customer's plans at Stripe, picks the one that governs, and writes the facts. A tier is only ever raised on an invoice Stripe says is paid. A write is skipped when a newer read has already been stored.

**The server's way in (`app/actions/billing.ts`).** Two actions, `startCheckout` and `refreshMyPlan`. Both find out who is asking first, then ask the one reader whether charging is on, then use the key. Neither takes an account, a customer or a price.

**The screen.** `AgreementWindow` and `PlanReturn`, mounted once in the layout beside the full-rack window. Every word is in `lib/billing/billing-copy.ts` (the agreement, the return note, the refusals) or `lib/pricing/pricing-copy.ts` (the three under-button and sign-in words).

## Task Commits

1. **Task 1: the purchase path, end to end** - `19099d54` (feat) "choosing a plan now leads to an agreement window and on to Stripe's payment page"
2. **Task 2: the migration and the column check** - `4cb1a4e3` (feat) "the database change for paid plans, written by drizzle, and the check that reads it back"

**Plan metadata:** the commit that adds this file (docs).

## Checks run

| Check | Result |
|---|---|
| The whole unit suite, `npx vitest run --maxWorkers=2` | 20,813 passed, 2 skipped, **1 failed** (the tripwire above), 427 files |
| Task 1's own unit gate (`lib/billing lib/entitlements lib/db lib/pricing components/pricing`) | 2,553 passed, **1 failed** (the same one), 49 files |
| The seventeen new or amended test files, alone | 1,025 passed, 0 failed |
| `npx tsc --noEmit` | exit 0 (after each task) |
| `npm run lint` | exit 0 (three warnings, all in files this plan did not touch) |
| `e2e/pricing.spec.ts`, desktop, port 3291, webpack | 14 passed, 2 skipped (the two that only run on a phone or for pictures), exit 0 |
| `npm run db:generate -- --name billing` | wrote `drizzle/0023_billing.sql`; one `CREATE TABLE`, eleven `ADD COLUMN` with none `NOT NULL`, two indexes, nothing else altered or dropped; journal tag `0023_billing` |
| `package.json`, `package-lock.json` | unchanged |

Tests by file: `reader.test.ts` 254, `stripe-isolation.test.ts` 119, `checkout.test.ts` 97, `server-trust.test.ts` 95, `return-path.test.ts` 88, `plan-state.test.ts` 66, `ownership.test.ts` 50, `stripe-client.test.ts` 48, `purity.test.ts` 41 (unedited), `billing-copy.test.ts` 40, `sync.test.ts` 34, `billing-writes.test.ts` 26, `board-limits-source.test.ts` 26, `purchase-path.test.ts` 19, `shop-logo-queries.test.ts` 18, `pricing-copy.test.ts` 16, `account-deletion.test.ts` 6.

**Not run, and whose they are:**

- Task 2 steps 2, 4, 5 and its verify command (the development database): the orchestrator's.
- No press on Continue to Payment was made in a browser, Stripe's page was never opened and the return note was never seen with a real plan. The suite cannot sign in and must never reach Stripe. The path is proven at the library level with the pretend Stripe and database (`purchase-path.test.ts`), and the window, its dimmed button, the sign-in card, the two under-button lines and the cleaned address are proven in the browser. The real purchase is plan 29-08's walk.
- The phone projects and `test:e2e:prod`: not this plan's gate.

## Deviations from Plan

### Findings left as they are

**1. The move-script tripwire fails, on purpose, until plan 29-07**
- **Found during:** Task 1, the first run of `lib/entitlements`.
- **Issue:** `lib/entitlements/move-script-source.test.ts` pins the account record at six columns. See "Two things to read first".
- **Not fixed because:** the test and the script are plan 29-07's files, not this plan's, and passing it by editing its list would defeat what it is for.

### Auto-fixed Issues

**2. [Rule 3 - Blocking] The Choose button may not import billing code, so it asks for the window instead of opening it**
- **Found during:** Task 1, step 9.
- **Issue:** `components/pricing/pricing-source.test.ts` (not in this plan's list, and it must pass unedited) allows exactly five files under the pricing folders and forbids any of them importing from `lib/billing` or a `billing/` folder. The plan had the button open `AgreementWindow` directly.
- **Fix:** the button makes a small request (`requestAgreement(tier, interval)` in `lib/pricing/choose-plan.ts`); `AgreementWindow`, mounted once in `app/layout.tsx`, listens for it and draws itself. The button opens the sign-in card itself and shows its own two short lines.
- **Files modified:** lib/pricing/choose-plan.ts, components/pricing/plan-button.tsx, components/billing/agreement-window.tsx, app/layout.tsx
- **Commit:** 19099d54

**3. [Rule 3 - Blocking] The agreement window stands on the ordinary ground, and Choose's sign-in card is opened the ordinary way**
- **Found during:** Task 1, the component tests.
- **Issue:** `components/locks/locks-source.test.ts` (not in this plan's list) names the only windows that may ask for a dimmed ground of their own and the only two that may ask the sign-in card to read the page again.
- **Fix:** the agreement window uses the lock windows' panel and edge with no ground of its own, and the sign-in card is opened with a title only.
- **To check on the walk:** after signing in from a Choose button, that the card redraws as signed in the way every other sign-in in the app does. The suite cannot sign in, so this was not seen.
- **Commit:** 19099d54

**4. [Rule 1 - Bug] The lines under a card's button wrapped past the card's edge**
- **Found during:** Task 1, the browser spec at 820 dots wide, the narrowest the three cards stand side by side.
- **Issue:** the card leaves room for one line under its button. My first words for "can't read your plan" and "you already have a plan" took two.
- **Fix:** the two under-button lines are now "Try again in a moment." and "You're on a higher plan.", a test holds each to the length of the line they replaced, and the browser spec measures one line at 820 and 1,280. The longer "you already have a plan" and "waiting on a payment" sentences are said inside the agreement window instead.
- **Commit:** 19099d54

### Smaller differences, all in the plan's own files

- **`choosePlan` changed shape.** It was `choosePlan(tier)` and always answered "not open". It is now `choosePlan({ signedIn, held, unreadable }, tier)` and answers `sign-in`, `not-open` (plan unreadable), `agree` or `your-plan`. A plan above the held one answers `agree`: see key decisions.
- **`data-pricing-not-open` is now `data-pricing-line`.** The span says more than one thing now. Only `e2e/pricing.spec.ts` used the old name.
- **The tick and the words' version are checked inside `startCheckoutFor`**, not in the action, so the library tests cover them. The action passes them through untouched.
- **More answers than the plan listed.** `startCheckoutFor` can also answer `too-many`, `unknown-plan`, `price-mismatch` and `no-address`. The action turns the last three into "not open" or "try again" and logs a fixed sentence for the two that mean something is wrong at Stripe.
- **`refreshMyPlan` calls `syncForOwner(deps, userId)`**, which looks up the caller's own customer and then calls `syncFromStripe`. The plan's key-link pattern names `syncFromStripe(` in the action file; it is one call further in, in `lib/billing/sync.ts`.
- **`BillingStore`, `replaceCustomer` and `customerExists` are additions.** If the customer stored for an account no longer exists at Stripe (a test-mode clean-out, say), a new one is made under a new idempotency key and stored in its place.
- **The words' version is worked out from the words** (`AGREEMENT_WORDS_VERSION`, today `a937a3980f4a5bd8`) instead of being a typed number.
- **The window sends "the rack" as where to come back to.** Landing on the very page the shaper left is plan 29-11's.
- **The column check reads one more thing than asked:** the index that keeps one Stripe customer to one account. The account line now ends `(17 of 17 columns), primary key present, customer index present`. The plan's own grep still matches it.
- **The browser spec gained four cases** beside the rewritten p4: p4b (a visitor is asked to sign in), p4c (the two under-button lines, one line each, at two widths), p4d (a plan above theirs opens the window) and p4e (the return mark is taken off the address and by itself shows nothing and unlocks nothing).
- **Three words were added to `PRICING_COPY`** (`cantCheck`, `onHigherPlan`, `signInToChoose`), because the pricing files may not read the billing words.

## Older tests amended in the open

Each was named by the plan, and each says why in a comment at the change.

- **`lib/billing/stripe-isolation.test.ts`.** Its header no longer says later phases never edit it. It now names the server's ways in (`SERVER_ENTRY_POINTS`, today `app/actions/billing.ts`, each held to be a `"use server"` file or a route file) and follows imports from every file a browser can load (every `"use client"` file and everything under `components/`) to the end, stopping only at those. Reaching a file that imports Stripe's SDK or names the key's setting fails, and the sentence says through which files. Invented offenders include a browser file reaching Stripe through two imports, which the old rule could not see. The price list itself counts, so the founders' prices cannot reach a browser either.
- **`lib/db/account-deletion.test.ts`, case 10.** `billing_consents` has an owner column and is not deleted with the account. It is named in `KEPT_AFTER_DELETION` with the reason (California asks a seller to keep proof of consent to a renewing plan), and the case now also checks that every other owner table has its delete and that no delete ever touches a kept table.
- **`lib/db/board-limits-source.test.ts`.** `app/actions/billing.ts` and `lib/db/billing-writes.ts` join the files that react to a plan changing and so may never reach anything that writes a board.
- **`lib/db/ownership.test.ts`.** The billing actions join the walk, with their own case: exactly two actions, each finding out who is asking before anything else, and neither taking an account.

## For the orchestrator

1. **Apply migration 0023 to the development database and read it back** (Task 2 steps 2, 4, 5), from the phase's own worktree:
   - Before: `npx --no-install vercel env run -- npx --no-install tsx scripts/check-preference-columns.ts`. Expect the account line to read `(6 of 17 columns), primary key present, customer index missing`, the new ninth line `billing_consents missing (0 of 11 columns)`, and exit 1. Note the migrations count. This quoted "before" output is an acceptance criterion and is still owed.
   - `npx --no-install vercel env run -- npm run db:migrate`, then the check: `(17 of 17 columns), primary key present, customer index present`, `billing_consents: id uuid, … (11 of 11 columns), index present`, the count up by exactly one, exit 0. Then the migrate and the check once more: the same.
   - The one-off read of `readAccountEntitlement("user_no_such_account")` printing `no row reads as no record`.
2. **The tripwire** stays red until 29-07. A wave gate that reads the unit suite's exit code will see it.
3. **Plan 29-02 runs beside this one** and none of its files were touched here.

## Built here, used by later plans

- **A webhook (or any new server file that reaches Stripe)** adds its path to `SERVER_ENTRY_POINTS` in `lib/billing/stripe-isolation.test.ts`, and gets its Stripe and database from `billingDepsForServer()`: `purchase-path.test.ts` fails any call to `syncFromStripe`, `syncForOwner` or `startCheckoutFor` that is handed anything else.
- **`syncFromStripe(deps, stripeCustomerId)`** is what a webhook calls for any message about a customer. It answers `no-record` when no account holds that customer.
- **`fakeBilling()`** gives a test a pretend Stripe (customers, plans, prices, checkouts, a failure on demand) and a pretend database, with a clock that can be set.
- **`BILLING_COPY`** is where a new billing sentence goes. **`RETURN_PATHS`** is the list of pages a shaper may land on after Stripe.
- **`paid_plan_count`** on the account record is more than one when Stripe holds two plans in force for one customer. Nothing reads it yet; it is there for the plan that tells the founder.

## Known Stubs

None. Nothing is drawn from made-up data and no control is waiting on a later plan to do anything.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: denial-of-service | app/actions/billing.ts | `refreshMyPlan` has no limit of its own. A signed-in shaper could call it over and over, and each call asks Stripe to list that one customer's plans. Stripe's own rate limit is the only stop. The plan's list limits `startCheckout` (ten an hour) and does not name this action. |

Everything else new here (the two actions, the return address, the key, the consent rows) is in the plan's threat list, T-29-01 to T-29-08, and each has its test.

## Words to settle

All in `lib/billing/billing-copy.ts` unless noted. First drafts, for the founder to mark up. Changing any word of the agreement changes its version by itself; the one pinned value in `billing-copy.test.ts` is then updated.

- The agreement's five lines and its tick. One to look at: "It renews every month at that price until you cancel." follows the plan's wording, but "at that price until you cancel" could be read as a promise that the price never changes.
- "Continue to Payment" and "Cancel".
- "You're on the (name) plan." and "We're still checking your payment. Your plan will show as soon as it's through."
- In the window: "You already have a plan, and it's unlocked.", "Your plan is waiting on a payment. Update your card in Your plan.", "You've been signed out. Sign in and choose your plan again.", "These terms have changed since this page was opened. Reload the page and choose your plan again.", "Tick the box to go on.", "That's a lot of tries. Wait a while and try again.", "That didn't go through. Try again in a moment."
- Under a card's button (`lib/pricing/pricing-copy.ts`, one line each, no room for more): "Try again in a moment." and "You're on a higher plan." The sign-in card's heading: "Sign in to choose a plan".
- Several sentences say "in Your plan". That page is a later plan's; until it exists the words point at something a shaper cannot find.

## Next Phase Readiness

- The purchase path is whole at the library level and on the screen up to Stripe's door. Later plans can build on `syncFromStripe`, `billingDepsForServer`, `BILLING_COPY` and `fakeBilling` as they stand.
- **Blocked until the orchestrator applies migration 0023 to the development database:** any plan that runs the app or a script against it.
- **Before this branch is next pushed:** production needs migration 0023, run and read back by the founder.
- **Red until plan 29-07:** the move-script tripwire.

## Self-Check: PASSED

- Every file listed under key-files exists on disk (the fifteen created ones checked by name).
- Both task commits are in the log: `19099d54` and `4cb1a4e3`.
- `package.json` and `package-lock.json` are unchanged from the base commit.
- Not claimed: the development database has not been migrated, and one unit test fails on purpose. Both are said at the top.

## The orchestrator's steps, done after the merge (2026-12-28)

- Before: the account line read eleven columns `missing`, `billing_consents missing (0 of 11 columns)`, `drizzle migrations recorded: 23`, exit 1.
- Migration 0023 applied to the development database, then read back: every column there, `billing_consents` 11 of 11 with its index, `drizzle migrations recorded: 24`, exit 0. A second migrate changed nothing.
- The app's own read of an account that does not exist printed `no row reads as no record`.
- Production has not been given it. That is the founder's step before this branch is next pushed.
