---
phase: 30-the-founders-reward
plan: 01
subsystem: entitlements
status: complete
tags: [early-users, free-month, entitlements, reader, drizzle, migration, vitest]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: the tier table, the one reader (entitlementsFor), the server's answer for a request and the account record
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: paidStanding, the eleven billing columns and the rule that a paid plan joins the grant only with the switch on
provides:
  - "lib/db/schema.ts: founding_launch_at (the launch moment, and the mark that makes an account an early user) and paid_amount_cents on account_entitlements; drizzle/0024_early_users.sql"
  - "lib/entitlements/founding.ts (imports nothing): FREE_MONTHS, HALF_PRICE_DAYS, FREE_MONTH_STRIP_DAYS, FoundingDates, foundingDates(launchAt), FoundingWindow, foundingWindow(launchAt, now), lastWholeDayText(instant, timeZone), the EarlyUserView type"
  - "lib/entitlements/reader.ts: AccountRecord.foundingLaunchAt, EarlyStanding, earlyStanding(record, now), heldForGood(record, now); with the switch on the answer is the better of the grant, the paid plan and the free month"
  - "lib/entitlements-server.ts: ResolvedEntitlements.early (EarlyStanding | null) and .heldForGood (boolean)"
  - "lib/db/queries.ts readAccountEntitlement and lib/db/shop-logo-queries.ts shopLogoOwnerOf both return foundingLaunchAt"
  - "scripts/check-preference-columns.ts: the account record checked at nineteen columns"
affects: [30-02, 30-03, 30-04, 30-05, 30-06, 30-07, 30-08, 30-09]

actuals:
  tokens: 33934
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "One stored moment, one pure rule: an early user's dates are never stored and never worked out twice. Every date comes from foundingDates, and a window opens and closes at the moment a page asks, with no job to run."
    - "The free month is joined as the better of three (grant, paid plan, free month), so by construction it can raise an answer and can never lower or end one."
    - "A guard test that pins a rule is changed in the open: the reason is written in the test's header and beside the case, and a new case proves the old rule still catches what it caught."

key-files:
  created:
    - lib/entitlements/founding.ts
    - lib/entitlements/founding.test.ts
    - drizzle/0024_early_users.sql
    - drizzle/meta/0024_snapshot.json
  modified:
    - lib/db/schema.ts
    - lib/db/queries.ts
    - lib/db/shop-logo-queries.ts
    - lib/db/shop-logo-queries.test.ts
    - lib/entitlements/reader.ts
    - lib/entitlements/reader.test.ts
    - lib/entitlements/purity.test.ts
    - lib/entitlements/move-script-source.test.ts
    - lib/entitlements-server.ts
    - lib/entitlements-server.test.ts
    - drizzle/meta/_journal.json
    - scripts/check-preference-columns.ts

key-decisions:
  - "foundingDates answers null, never made-up dates, for a launch moment that is missing or is not a time, so a wrong value gives nobody anything."
  - "heldForGood is a fact of the grant alone: the top tier with no end date. It does not read where the grant came from and does not depend on the go-live switch."
  - "An account held for good still has a standing inside the 60 days (D-08: if it is ever taken off the mark it is owed the early price). Refusing to sell to it is done by reading heldForGood, not by hiding the standing."
  - "The Shop's read of a board owner's record carries the launch moment too, so an early user is the same shaper in the Shop as on their own pages. What a plan charges is never read there."

requirements-completed: [FOUND-02, GRANT-03]

metrics:
  duration: about 25 minutes
  completed: 2026-12-29
---

# Phase 30 Plan 01: The Launch Moment, Its Dates and the Free Month Summary

**For the founder, first: production's database has not been given migration 0023 yet, and this branch now needs both 0023 and 0024 there before it is next pushed.** One run of your own migrate command applies both, because Drizzle applies every migration newer than the last one it recorded. Your read-back afterwards should show `account_entitlements` with nineteen of nineteen columns, `billing_consents` with eleven of eleven, and two more migrations recorded than before. Before the run the same check reads `(6 of 19 columns)` for the account record and `billing_consents missing`, and exits 1: that is the expected "before". No agent types that command, and none did.

**One line:** an account whose record holds the launch moment is an early user, and with the switch on it is on the GOOD plan for nothing for one calendar month, worked out from that one moment by one pure rule, with the site owner's EPIC plan proved untouched.

## What a shaper gets

Nothing changes on the site today. All of it sits behind the go-live switch, which is not on.

Once it is on:

- Everyone who had an account before launch day is on the GOOD plan for nothing for one month from launch day. There is no checkout, no card and nothing to press. The app works it out from the account's own record, and nothing is made at Stripe.
- The free month only ever adds. A shaper on a paid plan, or on a plan given by hand, keeps exactly what they have. When a paid plan or a grant ends inside the month, the free month is what is left.
- Half price can be started until 60 days after launch day. That date is the same for everyone and is worked out from the same moment.
- The site owner's own account stays on the EPIC plan through launch day, the free month's end, the 60 days' end and a year on.

## What was built

### Task 1: one path, end to end (commit 35493497)

- **The record.** Two empty-by-default columns on the account record: the launch moment, and what a plan really charges each period. The launch moment is written only by the early users' script of plan 30-05; this plan writes it nowhere.
- **The one rule for the dates** (`lib/entitlements/founding.ts`, imports nothing). The free month ends one calendar month after the launch moment: the same day number and time of day in UTC, and a day the next month does not have becomes that month's last day (a launch on Jan 31 ends on the last day of February). Half price can be started until 60 days of 24 hours after it. Each window is open from the launch moment up to, but not at, its end.
- **The day a sentence may promise.** `lastWholeDayText` writes the last day that is the shaper's whole, in their own time zone: the day before the one the moment falls on. A launch at 9 in the morning means the free month stops at 9 in the morning a month later, so "free through" must name the day before. It is written as a renewal day is (`Feb 19, 2027`).
- **The reader.** With the switch on and no view picked, the plan is the better of the grant, the paid plan and the free month. Off, interim and the two live views never look at the launch moment.
- **Where an early user stands** (`earlyStanding`): the free month's end while the free month is what they are on; the end of the 60 days while they are open; and that same end once it has passed, so a later sentence can still name the day.
- **Held for good** (`heldForGood`): true only for the top tier by a grant with no end date, which is how the site owner's account and the hand-marked accounts are recorded.
- **The server's answer** now carries both, for the one record it read, at the same moment as the plan.

### Task 2: the development database (commit 0df15621)

Migration 0024, written by Drizzle, adds the two columns and nothing else:

```sql
ALTER TABLE "account_entitlements" ADD COLUMN "founding_launch_at" timestamp with time zone;
ALTER TABLE "account_entitlements" ADD COLUMN "paid_amount_cents" integer;
```

**It reached the development database, and only that one.**

| Step | What the check said | Exit |
| ---- | ------------------- | ---- |
| Before | `… paid_plan_count integer, founding_launch_at missing, paid_amount_cents missing (17 of 19 columns), primary key present, customer index present` and `drizzle migrations recorded: 24` | 1 |
| First migrate | `migrations applied successfully!` | 0 |
| Read-back | `… founding_launch_at timestamp with time zone, paid_amount_cents integer (19 of 19 columns), primary key present, customer index present` and `drizzle migrations recorded: 25` | 0 |
| Second migrate | `migrations applied successfully!` | 0 |
| Read-back again | `(19 of 19 columns), primary key present, customer index present` and `drizzle migrations recorded: 25` | 0 |
| The app's own read of an account with no row | `no row reads as no record` | 0 |

How it is known to be development and not production: the Vercel command line said it was downloading the development settings, and the "before" line itself shows it. A database that has migration 0023 and not 0024 reads 17 of 19 with `billing_consents` present and 24 migrations recorded. Production has not had 0023, so it would have read 6 of 19 with `billing_consents` missing.

## Checks, with their real results

| Check | Result |
| ----- | ------ |
| `npx vitest run lib/entitlements lib/entitlements-server.test.ts lib/db/shop-logo-queries.test.ts components/entitlements-provider-source.test.ts --maxWorkers=2` | exit 0: 19 files, 1380 tests passed (first run: 1 failed, an expectation of mine in the Shop logo test that left the new column out; fixed, then green) |
| The same, with `lib/shop/display-name-choice.test.ts` added, after Task 2 | exit 0: 20 files, 1414 tests passed |
| `npx vitest run lib/db lib/billing lib/shop-logo-server.test.ts lib/account lib/clerk-webhook-route.test.ts lib/shop lib/pro-files lib/models/rack-stand-in.test.ts lib/brand --maxWorkers=4` (the neighbours that read the record or its table) | exit 0: 86 files, 3811 tests passed |
| `npx tsc --noEmit`, after each task | exit 0, both times |
| `npm run lint`, after each task | exit 0, both times: 0 errors, 3 warnings, all three in files this plan did not touch |
| `grep -c "ADD COLUMN" drizzle/0024_early_users.sql` | 2 |
| `grep -c "0024_early_users" drizzle/meta/_journal.json` | 1 |
| The plan's own check, the count of lines matching `account_entitlements: .*(19 of 19 columns), primary key present` | 1 |

Not run, on purpose: the whole unit suite, a build, and any browser run. The plan asks for none.

`lib/entitlements/server-trust.test.ts`, `lib/entitlements/names-source.test.ts`, `lib/entitlements/switch-source.test.ts`, `lib/entitlements/stand-in-source.test.ts` and `components/entitlements-provider-source.test.ts` pass untouched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A second case of the move script's source test had to change too**
- **Found during:** Task 1
- **Issue:** The plan named one pin in `lib/entitlements/move-script-source.test.ts`, the list of seventeen columns. The case under it also fails with two more columns: it holds that everything on a row beside the grant is one of billing's eleven, each named in `lib/db/billing-writes.ts`. The launch moment is not billing's, and no statement writes the amount until plan 30-03.
- **Fix:** The two new columns are set apart by name before that case counts the eleven, with the reason beside it. Nothing else may be set apart, and billing's eleven are still held exactly as before.
- **Files modified:** lib/entitlements/move-script-source.test.ts
- **Commit:** 35493497

**2. [Rule 2 - Correctness] `foundingDates` answers null for a moment that is not a time**
- **Found during:** Task 1
- **Issue:** The plan gives `foundingDates(launchAt)` no answer for a bad value. Handing back dates that are not times would let a caller compare against them and get nonsense.
- **Fix:** It answers `FoundingDates | null`: null for nothing, for a text, a number, an invalid Date, and for a moment so far off that one of its dates could not be a time. Callers in later plans must handle null.
- **Files modified:** lib/entitlements/founding.ts
- **Commit:** 35493497

### Readings of the plan, taken on the safer side

**3. `heldForGood` on the server's answer is the rule over whichever record the reader was handed.** The plan says "false wherever no record was read". It is false for a visitor, an unreadable record and a picked tier (which reads none). For the browser suite's signed-out stand-in that plays a Pro shaper it is true, because the pretend record it hands the reader is the top tier with no end date. That stand-in is dead in a production build. It is also true whatever the switch says, because never selling the site owner a plan should not depend on the switch.

**4. `early` is null under every dev view, the two that read the real record included** (as the live site is today, as it will be until charging starts). Those views never look at the launch moment for the plan, so they get no standing either.

**5. The two new fields on the server's answer are required, not optional.** The plan said to make them optional if any test builds the whole answer as a typed value. None does: `ResolvedEntitlements` is named in no file but its own. Several tests mock `resolveEntitlements` with a partial object, and in those the two fields are simply absent.

**6. No stop after the tracer task.** Auto mode is off, and the workflow's own rule would then pause for a look after Task 1. The orchestrator asked for both tasks in one run, the plan says not to stop for a decision, and the tracer's check is automated with nothing on a screen to look at. Its check was run again after Task 2 and is green.

**7. One `cd`.** The first test run was started with `cd` to the checkout's own root, against the rule. It moved nothing (the shell starts there on every call) and no later call used it.

**8. A file path printed by a tool.** The Vercel command line prints the path of the checkout's local settings file on its own line when it runs a command. No agent read, listed or named that file, and no value from it was printed.

## Known Stubs

None. `paid_amount_cents` is a column with no writer yet by design: plan 30-03 writes it.

## What the next plans must know

**Plan 30-02**
- `resolveEntitlements()` now answers `early` and `heldForGood`. `early` is null unless the switch is on, no dev view is picked and the record was read.
- An account held for good still has `early.halfPriceUntil` set inside the 60 days. To give it no view and sell it nothing, read `heldForGood`; `early` alone will not say so.
- `early.freeUntil` is null for anyone on a grant or a paid plan, the free month's window being open or not.
- In tests that mock `resolveEntitlements` with a partial object, `early` and `heldForGood` are undefined, not null and false. Read them as `?? null` and as a plain truth test.
- `lib/entitlements-server.test.ts` pins that `lib/entitlements-server.ts` calls `earlyStanding(` once and `heldForGood(` once and takes the time in three places. A plan that adds a call in that file changes that pin in the open.
- `EarlyUserView.cents` is `{ low: { month, year }, high: { month, year } } | null`. `founding.ts` imports nothing, so the two tiers are written out there.

**Plan 30-03**
- When `lib/db/billing-writes.ts` starts writing `paidAmountCents`, take it out of the set-apart list in `lib/entitlements/move-script-source.test.ts` (`EARLY_USERS_COLUMNS`) and count billing's columns as twelve. The same case checks that every statement of billing's that writes the record is handed the Stripe customer.
- `lib/db/shop-logo-queries.test.ts` holds that the Shop's read never selects `paidAmountCents`.

**Plan 30-05**
- `scripts/move-hand-marks.ts --remove-unmarked` still deletes a row that has no Stripe customer. A row with no customer can now hold a launch moment, and deleting it would lose an early user's mark. No row holds one yet. The removal rule must be rewritten before the early users' script writes the first one; the test's header and the comment beside the nineteen-column pin both say so.
- `foundingDates` can answer null. `lastWholeDayText(instant, "America/Los_Angeles")` gives the days the notice may quote.

**Every later plan**
- The development database holds migration 0024, so the reader's select of the launch moment works there. Production needs 0023 and 0024, in one run, before this branch is pushed.
- The pure rule's test imports `planDayText` from the billing folder to hold the written form of a day to it. Only the test does; `founding.ts` itself imports nothing and the purity test holds that.

## Self-Check: PASSED

- FOUND: lib/entitlements/founding.ts
- FOUND: lib/entitlements/founding.test.ts
- FOUND: drizzle/0024_early_users.sql
- FOUND: drizzle/meta/0024_snapshot.json
- FOUND: commit 35493497
- FOUND: commit 0df15621
