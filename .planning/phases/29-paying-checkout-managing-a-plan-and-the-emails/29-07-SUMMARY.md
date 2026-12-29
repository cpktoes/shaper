---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 07
subsystem: payments
tags: [stripe, account-deletion, clerk-webhook, move-script, server-actions, drizzle, vitest, playwright]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-04: endPlanForOwner (every plan an account holds at Stripe cancelled at once) and billingDepsForServer; plan 29-05: readMyPlan, the eight plan views and the billing stand-in the browser tests use; plan 29-01: the account record's billing columns and billingRowOf"
  - phase: 28-saved-board-limits
    provides: "deleteAccountData, the one place an account's rows are deleted, and the source tests that hold the Clerk route to it"
  - phase: 27-turn-on-pro
    provides: "the hand-mark move script and its rules (lib/entitlements/move-plan.ts), the go-live switch and the tier names"
provides:
  - "Delete my account ends the account's paid plan at Stripe first; if that can't be done nothing is deleted and the page says so"
  - "An account deleted from Clerk's side (user.deleted) has its plan ended first too; a failure answers Clerk 500 'Plan not ended' so Clerk sends the message again"
  - "endPlanOfAccount(steps, accountId) in lib/account/account-data.ts: the one plan step both deletion roads run, answering nothing-to-end, ended or not-ended"
  - "The delete box's fifth line for a shaper who is paying: the plan ends now, no refund for paid time beyond the refund rule"
  - "The move script deletes a record only when it has no Stripe customer, clears the hand-given Pro and keeps the record when it has one, and writes Pro onto a record billing made first"
  - "MovePlan.grantOnto and MovePlan.clearable, RecordRow.stripeCustomerId, and a 'cleared' count line in the move's printout"
affects: ["29-09 (the sitting with real Stripe: delete a test account that has a live test plan)", "phase 30 founders (the move script's seventeen-column pin names what to decide when a column is added)", "any later run of scripts/move-hand-marks.ts"]

# Actuals (#2632): chars/4 over the realized diff (121,941 characters of added and removed lines across 17 files; this summary is not counted)
actuals:
  tokens: 30485
  tasks: 2
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A step two server roads must both run is one pure function with its two reads handed in; each road builds the same small steps object from billing's own factory, never a Stripe client of its own"
    - "A webhook dependency that must stop the work rejects, and the handler answers its own fixed words and logs a fixed line, never the caught error"
    - "A script's SQL statements are held word for word by its source test, and the same words are built in the test and read as SQL with toSQL(), never run"
    - "An insert that must not overwrite uses onConflictDoUpdate with a setWhere that names every column that would make the row somebody's"

key-files:
  created:
    - e2e/your-data-plan.spec.ts
  modified:
    - app/actions/account.ts
    - lib/account/account-data.ts
    - lib/account/account-data.test.ts
    - components/account/your-data-copy.ts
    - components/account/your-data-copy.test.ts
    - components/account/your-data-page.tsx
    - lib/clerk-webhook.ts
    - lib/clerk-webhook.test.ts
    - lib/clerk-webhook-route.test.ts
    - app/api/webhooks/clerk/route.ts
    - lib/db/board-limits-source.test.ts
    - lib/billing/stripe-isolation.test.ts
    - scripts/move-hand-marks.ts
    - lib/entitlements/move-plan.ts
    - lib/entitlements/move-plan.test.ts
    - lib/entitlements/move-script-source.test.ts

key-decisions:
  - "The plan step is one pure function, endPlanOfAccount, shared by Delete my account and Clerk's own deletion, so the two roads cannot drift apart"
  - "An account's record that can't be read is never taken for 'no plan': Delete my account fails, and Clerk is answered 500, with nothing deleted"
  - "An account with a Stripe customer on a server with no Stripe key is not deleted on either road; an account that never paid needs no key"
  - "Ending the plan is its own dependency of the Clerk handler, separate from the delete, so the rule that the handler deletes once and only for user.deleted stays exactly as it was"
  - "The delete box asks the server about the plan only when the box opens, and only when paying is switched on for everyone; the line is the fifth and last consequence"
  - "The move script decides delete-or-clear by one fact, the record's Stripe customer, and each statement tests that fact again in the database"
  - "A record that holds any one of the three grant columns is somebody's and is never written over; only a record with none of the three gets the hand-given Pro written onto it"
  - "An empty text in the Stripe customer column counts as a customer: when in doubt the record is kept"

patterns-established:
  - "billingStandIn(page, choice) then the Your data practice page walks the delete box for any plan view; the final Delete is never pressed in a browser test"
  - "PLAN_ENDING: the three-line steps object a server file hands to endPlanOfAccount, built from billingRowOf and billingDepsForServer"

requirements-completed: [BILL-04, BILL-05]

coverage:
  - id: D1
    description: "Delete my account ends the account's plan at Stripe before anything is deleted, in the order plan, data, Clerk account"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/account/account-data.test.ts (the order of the three steps against a pretend Stripe; an account that never paid; an account with two plans)"
        status: pass
    human_judgment: false
  - id: D2
    description: "If the plan can't be ended (Stripe fails at any of its calls, the server has no key while the account has a customer, or the record can't be read) nothing is deleted and the page says so; pressing again once Stripe is back deletes"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/account/account-data.test.ts (failures at four of Stripe's calls, no key, record unreadable, the retry); components/account/your-data-copy.test.ts (plan-not-ended shows its own words)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The delete box tells a paying shaper the plan ends now and what the refund rule is, by the plan's own name, and shows no such line to anyone else"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "components/account/your-data-copy.test.ts (the words, which views get the line, the page asks only when paying is live)"
        status: pass
      - kind: e2e
        ref: "e2e/your-data-plan.spec.ts, 10 cases on desktop and iphone"
        status: pass
    human_judgment: true
  - id: D4
    description: "An account deleted from Clerk's side has its plan ended before its data is deleted; a failure answers 500 with a fixed body and deletes nothing; every other message ends no plan"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/clerk-webhook.test.ts (order, the 500, the retry, the second delivery, other events, bad ids, forged signatures); lib/clerk-webhook-route.test.ts R13 to R16 (the real route with the record and the key stood in)"
        status: pass
      - kind: e2e
        ref: "e2e/clerk-webhook.spec.ts E1 to E3 on desktop (unsigned, forged, GET) still pass"
        status: pass
    human_judgment: false
  - id: D5
    description: "The Clerk route still deletes through deleteAccountData alone, and reaches Stripe only through billing's own factory"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/db/board-limits-source.test.ts (accountDeleteOffences unchanged and answering nothing; endPlan a property of its own); lib/billing/stripe-isolation.test.ts (the route listed as a server entry point); lib/auth/open-access.test.ts unedited"
        status: pass
    human_judgment: false
  - id: D6
    description: "The move script never deletes a record that has a Stripe customer, clears only the hand-given Pro on one, and writes Pro onto a record billing made first without touching a billing column"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/entitlements/move-plan.test.ts (160 cases); lib/entitlements/move-script-source.test.ts (the three statements word for word, the SQL they become, 23 invented offenders)"
        status: pass
    human_judgment: false
  - id: D7
    description: "With real Stripe: deleting a test account that has a live test plan cancels that plan in Stripe's sandbox"
    requirement: BILL-05
    verification: []
    human_judgment: true
    rationale: "Agents never call Stripe or sign in. This is the founder's walk at the sitting with real Stripe (plan 29-09)."

# Metrics
duration: 52min
completed: 2026-12-28
---

# Phase 29 Plan 07: Ending a Paid Plan When Its Account Is Deleted Summary

**Deleting an account, from the app or from Clerk's side, now cancels its plan at Stripe first and deletes nothing if that fails; and the founder's move script can no longer wipe a paying shaper's record.**

## Five things to read first

1. **One file outside the plan's list was changed:** `lib/clerk-webhook-route.test.ts` (80 added lines, nothing removed). It runs the real Clerk route, which now reads the account's record before it deletes. Without a stand-in for that read the file's existing cases would have dialled a database. It gained four cases (R13 to R16) and one extra check on R1. Nothing in it was loosened.
2. **The move script was not run, by anyone.** Its three statements changed. They are held word for word by its test, and the SQL they turn into is pinned beside them, built and read but never sent anywhere. Running `--check` and then the script on the development copy, and later on production, is the founder's.
3. **The red test is green, changed in the open.** `move-script-source.test.ts` held the account record to six columns and went red when billing's eleven arrived. It now holds seventeen, with a message that says what to decide when an eighteenth is added (a founding shaper's free months, say, on a record with no Stripe customer).
4. **On a server with no Stripe key, an account that has a Stripe customer cannot be deleted from Clerk's side.** Clerk is answered 500 and tries again, for as long as Clerk keeps trying. This is what the plan asked for (never delete while a plan could charge). It matters on the development site: a practice account that has pressed Choose there and is then deleted in Clerk's dashboard will keep failing until the key is set or its record is cleared. Clerk can switch off an endpoint that fails for long enough, and that endpoint also carries the new-account email.
5. **The browser test never presses the final Delete.** The suite has no account to delete. That the page shows "We couldn't end your plan" is proved by reading the page's code and by the action's own tests, not by a click.

## Performance

- **Duration:** about 52 minutes
- **Started:** 2026-12-28T23:08:29Z
- **Completed:** 2026-12-28T23:59Z
- **Tasks:** 2
- **Files changed:** 17 (1 new, 16 edited), 1,813 lines added, 113 removed

## What a shaper sees

- **The delete box, for a shaper who is paying.** Under the four things that are deleted there is a fifth line: "Your [plan's name] plan ends now and you aren't charged again. There's no refund for the time you've paid for, unless you ask within 14 days of your first payment or the law gives you more." It shows for a plan paid by the month or the year, a plan already cancelled and running out its time, and a plan kept while its card is failing. The 14 comes from the same place as the agreement's.
- **For everyone else, the box is exactly as it was.** No line for a shaper on the free plan, one whose plan has stopped, or one whose plan was given by Shaper Assistant. And while paying is not switched on for everyone (today's site and the interim setting), the box never asks the server about a plan at all.
- **If Stripe can't be reached when Delete is pressed.** Nothing is deleted, the box stays open, and it says: "We couldn't end your plan, so nothing was deleted. Try again, or email support@shaperassistant.com." Pressing again once Stripe answers deletes as usual.
- **Deleting from Clerk's own panel** ends the plan the same way. The shaper sees nothing new; the difference is that their card is no longer charged for an account that no longer exists.

## What was built

- **Task 1.** `endPlanOfAccount` in `lib/account/account-data.ts`: reads whether the account has a Stripe customer; if not, there is nothing to end; if so, asks billing for its way to end plans (none without a key) and runs it. `deleteMyAccount` runs it between the typed-word check and the delete, and stops with `plan-not-ended` when it fails. The delete box asks `readMyPlan()` as it opens and draws the line from the answer.
- **Task 2, Clerk's road.** The handler gained an `endPlan` dependency that runs for `user.deleted` alone, for the account Clerk's verified message names, before the delete. A rejection answers 500 with the eighth fixed body, "Plan not ended", and one fixed log line. The route hands it the same step the action runs.
- **Task 2, the move script.** `planMove` now sorts a record three more ways: a marked account whose record holds no grant goes to `grantOnto`; a hand-mark record whose mark is gone goes to `removable` when it has no Stripe customer and to `clearable` when it has one. The script's insert writes the three grant columns onto a record only where all three are empty; its delete requires no Stripe customer; a new update, behind the same `--remove-unmarked` flag, clears the three grant columns where there is one. The run prints a new count line: "Pro cleared and the row kept, because the account has a Stripe customer: N".

## Task Commits

1. **Task 1: Delete my account ends the plan first, and the delete box says so** - `c91a0d7b` (feat)
2. **Task 2: Clerk's own deletion ends the plan too, and the move script spares a plan's record** - `f371bd39` (feat)

**Plan metadata:** this summary, committed as `docs(29-07)`.

## Checks Run

| Check | Result |
| --- | --- |
| Task 1 tests written first, run against the old code | 29 failed, 160 passed (the failures are the new behaviour, as expected) |
| Task 2 Clerk tests, run against the old handler and route | 16 failed, 195 passed (as expected) |
| Task 2 move tests, run against the old rules and script | 36 failed, 194 passed (as expected) |
| `npx vitest run lib/clerk-webhook.test.ts lib/clerk-webhook-route.test.ts lib/db lib/entitlements lib/billing lib/auth lib/account components/account --maxWorkers=2` | 59 files, 3,466 passed, exit 0 |
| The whole unit suite, `npx vitest run --maxWorkers=2` | 435 files, 21,785 passed, 2 skipped (both there before this plan), exit 0 |
| The nine files nearest this plan, counted | 519 passed: account-data 36, your-data-copy 30, clerk-webhook 42, clerk-webhook-route 16, board-limits-source 28, stripe-isolation 125, move-plan 160, move-script-source 70, open-access 12 (unedited) |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, 3 warnings, all in files this plan did not touch and all there before |
| `e2e/your-data-plan.spec.ts`, desktop | 10 passed (run twice, after each task) |
| `e2e/your-data-plan.spec.ts`, iphone | 10 passed (run twice, after each task) |
| `e2e/clerk-webhook.spec.ts`, desktop | 3 passed (the real route, after its change) |
| `package.json` and the lock file | identical to the phase branch; no package installed |
| Port 3297 | free before and after every browser run |

Not run, and why: `scripts/move-hand-marks.ts` (it needs Clerk's key and a database; the founder's), the android profile for the new spec (the plan asks for desktop and iphone), `npm run build` and the production-build browser tests (never in a worktree), the full browser suite (the orchestrator's, once per phase).

After the whole unit suite ran, one comment block in `app/api/webhooks/clerk/route.ts` was moved back above the function it describes. No code changed. The route's tests, the source tests that read that file, the type check, lint on the touched files and both browser specs were run again after the move and passed.

## Deviations from Plan

### Orchestrator rulings applied

- **One commit per task**, not a failing-test commit followed by a passing one. The tests were still written first and seen to fail each time; the counts are in the table above.
- **No state files touched.** STATE.md, ROADMAP.md, REQUIREMENTS.md and 29-CONTEXT.md are the orchestrator's.

### Auto-fixed and adjusted

**1. [Rule 3 - Blocking] A file outside the plan's list: `lib/clerk-webhook-route.test.ts`**
- **Found during:** Task 2
- **Issue:** The file runs the real route with the database's batch stood in. The route now reads the account's record first, through a call that file did not stand in.
- **Fix:** Stood in `billingRowOf`, emptied the Stripe key for the file, and added R13 (customer and no key: 500, nothing deleted, nothing leaked), R14 (record unreadable: 500, nothing deleted), R15 (no customer: deleted, no key needed) and R16 (other and refused messages never read the record). R1 also checks whose record was read.
- **Commit:** f371bd39

**2. [Rule 2 - Missing critical] A record that can't be read is not "no plan"**
- **Found during:** Task 1
- **Issue:** The plan lists Stripe failing and a missing key. It does not say what happens when the app's own read of the account's record fails. Treating that as "no customer" would delete an account whose plan goes on charging.
- **Fix:** The read's failure passes through `endPlanOfAccount`. Delete my account fails without deleting; the Clerk road answers 500 "Plan not ended".
- **Commit:** c91a0d7b, f371bd39

**3. [Rule 2 - Missing critical] The move's printout says how many records were cleared**
- **Found during:** Task 2
- **Issue:** With `--remove-unmarked`, the run printed how many records it removed. A record now kept with its Pro cleared would have been counted nowhere, and the founder reads those counts as the proof.
- **Fix:** `moveLines` takes a `cleared` count and prints its own line after the removed line, only on a run asked to take Pro back. The count is what the database handed back, not what was planned.
- **Commit:** f371bd39

**4. [Rule 2 - Missing critical] Each of the script's statements tests the Stripe customer again in the database**
- **Found during:** Task 2
- **Issue:** The script reads the record, decides, then writes. A shaper could press Choose between the read and the delete.
- **Fix:** The delete carries "has no Stripe customer" and the update carries "has a Stripe customer" in their own conditions, beside the planned list and the hand-mark source. The insert's "only where no grant" is in the database's own rule too.
- **Commit:** f371bd39

**5. [Adjustment] The script's header sentence the test looks for changed**
- **Found during:** Task 2
- **Issue:** The header said "There is no update anywhere in this file." and a test checks that sentence is there. It is no longer true.
- **Fix:** The header now says "A normal run never changes a row that already holds a grant." and the test looks for that.
- **Commit:** f371bd39

**6. [Adjustment] Where the plan line sits**
- The plan says the box "says so". The line is the fifth and last item of the list of consequences, above the field, so the field keeps its place. Looked at on a computer and an iPhone.

## For the orchestrator

- **`lib/db/ownership.test.ts` was not touched** (plan 29-06 owns it) and passes: the account actions still export exactly four functions.
- **`lib/billing/stripe-isolation.test.ts`:** two entries were added to `SERVER_ENTRY_POINTS`, `app/actions/account.ts` and `app/api/webhooks/clerk/route.ts`, each with its reason, and the pinned list in the same file now has four. If 29-06 also adds an entry there, the merge is a list of lines.
- **`app/actions/account.ts` and the Clerk route each hold the same three-line `PLAN_ENDING`.** It is duplicated on purpose: a shared module would be one more file that reaches Stripe, and the isolation test names entry points by file.
- **Pictures of the delete box**, 18 of them, desktop and iphone, one per plan view: `/private/tmp/claude-501/s/331965065238/scratchpad/exec-29-07/looks/`

## For the founder's walk

- At the sitting with real Stripe: delete a test account that has a live test plan, from the app, and see in Stripe's sandbox that its plan is cancelled. Then do the same from Clerk's dashboard with a second test account.
- Before the move script is next run for real: run it with `--check` on the development copy first. A marked account whose record billing made first shows there as a record that differs, and the check fails until the script has run once.

## Known limits

- **Clerk's road has no way to tell the shaper anything.** If the plan can't be ended the account's data stays, Clerk's own account is already gone, and Clerk keeps sending the message. The log line says so in fixed words.
- **A plan ended this way gets no refund from the app.** `endPlanForOwner` cancels at once; any refund inside the 14 days is still the founder's to give in Stripe.
- **The move script reads an account's Stripe customer to decide, and nothing else of billing's.** That is right while every other billing column hangs off the customer, which a test now holds against billing's own writes.

## Known Stubs

None.

## Threat Flags

None beyond the plan's own model. The Clerk route now makes calls to Stripe, which T-29-35 and T-29-36 cover: the account's id comes only from Clerk's verified signature, and the route reaches Stripe only through billing's factory.

| Threat | How it is held |
| --- | --- |
| T-29-35 | The plan is ended before any delete on both roads; a failure stops the delete; Clerk's road answers 500 |
| T-29-36 | The action ends the signed-in account's plan and takes no id from the page; the handler's id comes from the verified message |
| T-29-37 | `endPlan` is a separate dependency; `accountDeleteOffences` and the reach walk are unchanged and pass |
| T-29-38 | The consent rows are not in the deletion batch; the batch was not edited |
| T-29-SC | No package installed; package files identical to the phase branch |

## Next Phase Readiness

- Both deletion roads are ready for the sitting with real Stripe.
- The move script is safe to run beside billing, once the founder has looked at a `--check` on the development copy.

## Self-Check: PASSED

- Every file under key-files exists in the worktree.
- Commits `c91a0d7b` and `f371bd39` are in the branch's history.
- The working tree was clean after the second commit, before this file was written.
