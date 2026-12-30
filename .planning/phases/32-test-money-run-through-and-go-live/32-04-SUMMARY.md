---
phase: 32-test-money-run-through-and-go-live
plan: 04
subsystem: database
status: complete
tags: [plan-choice, email-answer, drizzle, migration, account-deletion, vitest]

requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: billing_consents and the way a record of proof is written here
  - phase: 30-the-founders-reward
    provides: migration 0024, the one before this
provides:
  - "drizzle/0025_plan_choices.sql: two new tables, plan_choices and email_answers, and one index"
  - "lib/db/plan-choice-writes.ts: recordPlanChoice, planChoiceOf, recordEmailAnswer, latestEmailAnswer, emailAnswersOf, PLAN_CHOICES, EMAIL_ANSWER_PLACES, EMAIL_ANSWER_WORDS_MAX"
  - "lib/db/account-deletion.ts: both tables go with the account"
  - "scripts/check-preference-columns.ts: two more printed lines, twelve in all"
affects: [32-06, 32-07]

key-files:
  created:
    - drizzle/0025_plan_choices.sql
    - drizzle/meta/0025_snapshot.json
    - lib/db/plan-choice-writes.ts
    - lib/db/plan-choice-writes.test.ts
  modified:
    - drizzle/meta/_journal.json
    - lib/db/schema.ts
    - lib/db/account-deletion.ts
    - lib/db/account-deletion.test.ts
    - lib/clerk-webhook.ts
    - lib/clerk-webhook.test.ts
    - lib/clerk-webhook-route.test.ts
    - lib/account/account-data.test.ts
    - lib/db/board-limits-source.test.ts
    - scripts/check-preference-columns.ts

decisions:
  - "The choices are stored as fair, good and epic, the plans' names on the screen, and not as the tiers' own ids, so a choice can't be taken for a plan"
  - "An email answer is compared with the newest one inside the one statement that adds it"
  - "The two new counts are in the deletion's answer and not in the webhook's logged line"

actuals:
  tokens: 15000   # chars/4 of the diff, without Drizzle's own snapshot file
  tasks: 3
  commits: 3
completed: 2026-12-30
---

# Phase 32 Plan 04: A place for the plan choice and the email answers Summary

**Two new tables made by one migration that only adds, their reads and writes, their removal with the account, and two new lines in the founder's column check.**

## One step is left: the practice copy

**Migration 0025 has not been applied to the practice copy.** This worktree holds no database settings, so the project's
own command could not reach it. Nothing else was tried.

| Command, run here | What it said | Exit |
| ----------------- | ------------ | ---- |
| `npx --no-install tsx scripts/check-preference-columns.ts` | `Could not check the user_preferences columns (Error).` | 1 |
| `npm run db:migrate` | `Error  Please provide required params for Postgres driver: [x] url: undefined` | 1 |

For the orchestrator, from a checkout of this branch that reaches the practice copy:

1. The column check. Expect `plan_choices missing (0 of 5 columns)`, `email_answers missing (0 of 7 columns)`, 25
   migrations recorded, exit 1.
2. `npm run db:migrate`, twice.
3. The column check again. Expect the two "after" lines below, 26 migrations recorded, exit 0.
4. No statement of this plan has run on a real Postgres: this Mac has none, and the tests pin the SQL without sending
   it. The one worth a real try is `recordEmailAnswer`, under an invented account: yes, yes again, no. It should answer
   true, false, true. Then remove the rows with `accountDeletionStatements`' two for these tables.

## For the go-live page

**Production must have migration 0025 before this branch is pushed**, because deleting an account now names the two new
tables, and without them every account deletion would fail.

One run of the founder's migrate command takes 0023, 0024 and 0025 together. After it, the count of migrations is
**three higher** than before it. (Step 1 of
`.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md` still says two migrations and "two
higher". This plan did not change that page.)

These lines are the check's own output, from running the script against a pretend database that answers from Drizzle's
record of the schema after migration 0022 (production today) and after 0025. No real database was read. The other six
lines before the count read the same before and after.

**Before**, exit 1:

```
account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, stripe_customer_id missing, stripe_subscription_id missing, paid_tier missing, paid_interval missing, paid_status missing, paid_period_end missing, paid_cancel_at missing, past_due_since missing, refunded_at missing, billing_synced_at missing, paid_plan_count missing, founding_launch_at missing, paid_amount_cents missing (6 of 19 columns), primary key present, customer index missing
pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present
billing_consents missing (0 of 11 columns)
plan_choices missing (0 of 5 columns)
email_answers missing (0 of 7 columns)
drizzle migrations recorded: 23
```

**After**, exit 0:

```
account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, stripe_customer_id text, stripe_subscription_id text, paid_tier text, paid_interval text, paid_status text, paid_period_end timestamp with time zone, paid_cancel_at timestamp with time zone, past_due_since timestamp with time zone, refunded_at timestamp with time zone, billing_synced_at timestamp with time zone, paid_plan_count integer, founding_launch_at timestamp with time zone, paid_amount_cents integer (19 of 19 columns), primary key present, customer index present
pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present
billing_consents: id uuid, clerk_user_id text, created_at timestamp with time zone, kind text, tier text, interval text, amount_cents integer, currency text, words_version text, words text, checkout_session_id text (11 of 11 columns), index present
plan_choices: clerk_user_id text, choice text, asked_as_early_user boolean, words_version text, chosen_at timestamp with time zone (5 of 5 columns)
email_answers: id uuid, clerk_user_id text, answered_at timestamp with time zone, said_yes boolean, place text, words_version text, words text (7 of 7 columns), index present
drizzle migrations recorded: 26
```

23 and 26 are worked out from the 23 migrations up to 0022. If his first look shows another count, note it: three more
than that is the proof.

## What was built

- **The migration** (39eb6185). `0025_plan_choices.sql` holds two `CREATE TABLE` and one `CREATE INDEX` and nothing else.
- **The plan choice** (39eb6185). One row for each account, written once. A second write changes nothing and answers false.
- **The email answers** (9c7b1423). A row is added when it is the first answer or differs from the newest one. It keeps
  when, where, the version and the exact words. Nothing changes or removes one while the account exists.
- **Deletion** (9c7b1423). Both go in the same batch as the boards and settings, and are counted.
- **The column check** (ed1e416a). Two new lines, and exit 1 until both tables and the answers' index are there.

## For the builders of 32-06 and 32-07

All in `lib/db/plan-choice-writes.ts`; each takes the database first.

- `recordPlanChoice(db, { clerkUserId, choice, askedAsEarlyUser, wordsVersion })`: true when written, false when the
  account had already chosen. `choice` is `"fair"`, `"good"` or `"epic"`.
- `planChoiceOf(db, id)`: the row (`choice`, `askedAsEarlyUser`, `wordsVersion`, `chosenAt`) or null.
- `recordEmailAnswer(db, { clerkUserId, saidYes, place, wordsVersion, words })`: true when added, false for the same
  answer again. **False is not a failed save.** `place` is `"choose-a-plan"` or `"app-default-settings"`.
- `latestEmailAnswer(db, id)`: the newest row (`saidYes`, `answeredAt`, `place`, `wordsVersion`, `words`) or null.
- `emailAnswersOf(db, id)`: every row, oldest first.
- A value that is not allowed throws, with fixed words and no account in them. A database error can carry the account's
  id in its message, so never log the error itself.

## Checks

| Check | Result |
| ----- | ------ |
| `npx vitest run lib/db/plan-choice-writes.test.ts --maxWorkers=2`, Task 1 | exit 0: 6 passed (failed first, before the file existed) |
| `npx vitest run lib/db --maxWorkers=2`, Task 2 | exit 0: 19 files, 418 passed (12 failed first, before the code) |
| `npm test -- --maxWorkers=2` | exit 1: 24977 passed, 9 failed, 2 skipped, on a very busy Mac. All nine failures read `Test timed out in 5000ms`, in eight files this plan did not touch |
| Those eight files, run once more alone | exit 0: 8 files, 672 passed |
| `npx tsc --noEmit`, after each task | exit 0, each time |
| `npm run lint` | exit 0: 0 errors, 3 warnings, all in files this plan did not touch |

## Deviations from Plan

1. **The practice copy was not reached**, as said above. Task 1's "applied twice" and Task 3's "run on the practice copy"
   are open.
2. **Five files beyond the plan's list.** The deletion's answer has a type in `lib/clerk-webhook.ts`, which gained the two
   counts, and four test files hold pretend answers or the batch's exact list. No behaviour of a caller changed: the line
   the webhook logs reads as it did.
3. **There was no house cap for stored words** to use, so one was set: 1,000 characters for one answer. Empty words are
   refused too.
4. **Task 1's commit alone fails one older test**, the one that says every table with an owner must be in the deletion.
   Task 2, the next commit, puts them there.

## Known Stubs

None.

## Applied to the practice copy (the orchestrator, 2026-12-30)

- Before: 25 migrations recorded, both tables missing. `npm run db:migrate` twice, no error. After: `(5 of 5 columns)`, `(7 of 7 columns), index present`, 26 recorded, exit 0.
- The real queries, under an invented account: a choice is written once (true, then false, and the first stands); an email answer reads true, false, true for yes, yes, no. The rows were removed and read back as gone.

## Self-Check: PASSED

What follows was written before that:

Every file and commit named here exists, and nothing under `lib/entitlements` or `lib/billing` names the new tables. One
must-have is open: the practice copy does not have migration 0025. Once the orchestrator has applied it and read it
back, this passes.
