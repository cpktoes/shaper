---
phase: 30-the-founders-reward
plan: 05
subsystem: entitlements
status: complete
tags: [early-users, launch-moment, hand-marks, scripts, clerk, drizzle, source-tests, go-live]

requires:
  - phase: 30-the-founders-reward
    provides: "30-01: the launch moment column (founding_launch_at), foundingDates, lastWholeDayText, earlyStanding and heldForGood; 30-02: lib/early-user-server.ts, the first server file that reads the early users' prices"
  - phase: 25-one-tier-table-behind-every-check
    provides: the hand-marks script, its pure rules (move-plan.ts) and its guards (the list proved whole, the key and the database proved to belong together)
provides:
  - "scripts/mark-early-users.ts: the one script that writes the launch moment. --check, --launch-at, --move-launch-to, --launch-slipped, --production, --verbose. One batch, all or nothing: the launch moment onto every account made before it, and the launch moment as the end date of every grant whose source is the hand mark's"
  - "lib/entitlements/early-users-plan.ts: the script's pure rules (readEarlyOptions, momentTyped, heldMoments, launchVerdict, creationTimeRefusal, planEarlyUsers, payingAmong, handMarkEndings, siteOwnerPlans, siteOwnerPlanRefusal, checkStage, summariseEarlyCheck, earlyCheckFails, earlyCheckLines, writtenLines, momentText)"
  - "lib/entitlements/move-plan.ts: RecordRow.foundingLaunchAt, launchHeld(rows), MovePlan.oldTags and CheckSummary.oldTags; with a launch moment on the record no plan is written for a Pro tag and every removal is refused"
  - "scripts/move-hand-marks.ts: reads each row's launch moment; its delete and its clearing update each require a row that holds none"
  - "lib/entitlements/names-source.test.ts rule 7: no file a browser loads reaches the Stripe price list by any road"
  - ".planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md: the founder's eleven production steps"
affects: [30-06, 30-07, 30-08, 30-09, 31, 32]

actuals:
  tokens: 60742
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "A founder's script is rules first: every decision is a pure function with a fixed sentence for an answer, and the script only reads, asks the rules and writes one batch."
    - "The moment and the endings go in one batch, so the old plan's end and the free month's start are one instant and nobody is ever left with neither."
    - "A guard that must not depend on a person's follow-up is put in three places: the rule (nothing planned), the refusal (one sentence), and the database's own condition."
    - "A follow-every-import walk is proved able to see: the same walk started from the server's own file must reach what the browser's walk must not."

key-files:
  created:
    - lib/entitlements/early-users-plan.ts
    - lib/entitlements/early-users-plan.test.ts
    - lib/entitlements/early-users-source.test.ts
    - scripts/mark-early-users.ts
    - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md
  modified:
    - lib/entitlements/move-plan.ts
    - lib/entitlements/move-plan.test.ts
    - scripts/move-hand-marks.ts
    - lib/entitlements/move-script-source.test.ts
    - lib/entitlements/reader.ts
    - lib/entitlements/reader.test.ts
    - lib/entitlements-server.ts
    - lib/entitlements/names-source.test.ts
    - lib/db/board-limits-source.test.ts
    - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
    - .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md
    - .planning/todos/completed/2026-12-25-founders-price-list-follow-every-import.md

key-decisions:
  - "A check typed on its own, once the record holds its launch moment, is the read-back and fails when anything a run must leave is missing; a check of a first moment or of a move is a look."
  - "On production a typed launch moment, first or moved, must be within 48 hours of now, and a move can only go later; more than 48 hours later needs --launch-slipped."
  - "With a launch moment on the record the hand-marks script plans, writes and checks the site owner's own account alone; accounts still carrying the Pro tag are counted on their own line and never fail the check."
  - "The count of accounts holding the site owner's plan must be the same after a run as before it, on any environment, not only on production."
  - "Every file under components/ is a starting point of the price list's walk, marked for the browser or not."

requirements-completed: [FOUND-01]

metrics:
  duration: 122 min (an internet outage in the middle included)
  completed: 2026-12-29
---

# Phase 30 Plan 05: Who Is an Early User Summary

**One script the founder runs on launch day marks every account made before launch as an early user and, in the same all-or-nothing write, ends the EPIC plans the old Pro tag gave; the hand-marks script can never hand one back or take a mark away; and the early users' half prices are proved unable to reach a browser.**

## The runs against development: made by the orchestrator, 2026-12-29, all as they should be

- Look (`--check --launch-at now`): 5 accounts listed, 5 to mark, nothing written, exit 0. The real run marked 5 (one already pays and keeps its plan
  and price); `--check` alone read it back, exit 0. A different moment was refused, exit 1. `--move-launch-to now`: looked, moved 5, read back, exit 0.
- The site owner's plan on development stands on 2 accounts, the same before and after every run.
- `move-hand-marks.ts --check`: the three launch-day sentences, 2 accounts still carrying the old tag, exit 0.
- Development held no plan from the old tag, so one made-up row was added to prove the ending: `--check` alone failed on it (exit 1), the run ended
  it at the launch moment exactly, the read-back passed, and the row was removed (1 removed, none left).
- Development now holds a launch moment: 2026-12-29 3:20 PM Pacific. Plan 30-09's sitting moves it.

What the plan's executor wrote before those runs:

### The runs as first handed over

By the brief's ruling no run against a database or Clerk was made from this worktree. The code, its unit tests and its
refusals (run with an emptied environment, touching nothing) are done. These are the lines to run from the phase's own
worktree, in this order, and what each must print. Every line prints `Clerk instance: development` first.

**0. The settings reach the shell.** Exit 0, and it prints nothing:

```
npx --no-install vercel env run -- node -e "process.exit(process.env.DATABASE_URL ? 0 : 1)"
```

**1. The look. It writes nothing.**

```
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check --launch-at now
```

Must print, in this order, with exit 0: `Accounts Clerk listed: <n>`, `Made before the launch moment: <the same n>`,
`Already marked as early users: 0`, `Accounts this run would mark as early users: <n>`, `Of those, accounts that already
pay for a plan: <p>. They keep the plan and the price they agreed to.`, `EPIC plans from the old Pro tag that this run
would end at the launch moment: <m>`, `EPIC plans from the old Pro tag with no end date: <m>`, `EPIC plans from the old
Pro tag that end at some other instant than the launch moment: 0`, the site owner's line, `Marked accounts that were made
at or after their launch moment: 0`, `The launch moment: ...`, the free month's line, the half price line, and
`This was a look: nothing was written.`

**STOP RULE (the plan's own).** Read two lines before going on. If the site owner's line reads
`The site owner's own plan: no account in the record holds it.` and `<m>` is 1 or more, **stop before the real run**: one
of those old-tag plans may be the founder's own account on the development copy, and ending its plan there is his to
say. (Running `scripts/move-hand-marks.ts` on development first writes the site owner's row if an account there carries
his role.)

**2. The real run.**

```
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --launch-at now
```

Must print `Accounts marked as early users by this run: <n>`, `Of those, accounts that already pay for a plan: <p>. ...`,
`EPIC plans from the old Pro tag ended by this run: <m>`, then the read-back from a fresh read, with
`Made before the launch moment and still not marked: 0`, `EPIC plans from the old Pro tag with no end date: 0`, the site
owner's line as in step 1, and last `Read back from the record: everything is as it should be.` Exit 0.

**3. The read-back on its own.**

```
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check
```

The same read-back lines, ending `Read back from the record: everything is as it should be.` Exit 0. It finds nothing
left to mark and nothing left to end.

**4. A different moment is refused.**

```
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --launch-at 2027-01-05T09:00:00-08:00
```

Must print one line and exit 1: `Refusing to go on: a launch moment is already on the record (<the moment>), and the
moment typed is a different one. To look at the record, run --check with no moment. To move launch day, use
--move-launch-to. Nothing was changed.`

**5. The move, looked at, then for real.**

```
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check --move-launch-to now
npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
```

The look must open `This run would move the launch moment <some minutes> later, from <the first moment>.` and
`Early users whose free month and 60 days would end <some minutes> later, never earlier: <n>`, show
`EPIC plans from the old Pro tag that this run would end at the new launch moment: <m>`, and end
`This was a look: nothing was written.` The real one must print `Early users whose launch moment this run moved: <n>`,
`Accounts marked as early users by this run: <accounts made since step 2, usually 0>`,
`EPIC plans from the old Pro tag whose end this run set to the new launch moment: <m>`, then a read-back that ends
`Read back from the record: everything is as it should be.` Both exit 0. The dates are later by the minutes since step
2, the endings follow, and nobody is unmarked.

**6. The hand-marks check, with a launch moment now on the record.**

```
npx --no-install vercel env run -- npx --no-install tsx scripts/move-hand-marks.ts --check
```

Must print the three new sentences first: `Launch day is on the record: the old Pro tag in Clerk gives no plan now.`,
`Accounts still carrying the old Pro tag in Clerk: <n>. Clearing them is yours to do by hand, and nothing waits for it.`,
`The counts of marked, missing and differing accounts below are of the site owner's own account alone.` Then its five
lines as before, with `marked in Clerk but missing from the record: 0` and
`record rows that differ from what their mark asks for (tier, end date): 0`. Exit 0 as long as the site owner's row is
in place.

After these, development's accounts that held a plan from the old tag read as early users like every other account
there. That sentence is the plan's to record, and it becomes true only once steps 1 to 5 are run.

## What was built

**The marking script (Task 1).** `scripts/mark-early-users.ts` is the only thing that writes the launch moment. It lists
the accounts in Clerk (id and creation time, nothing else about a person), proves the list was read whole and every
creation time plausible, proves the key and the database belong together, settles the one launch moment, and then either
looks (`--check`) or writes one batch: the launch moment onto every account made strictly before it that has none, and
the launch moment as the end date of every grant whose source is the hand mark's. It never sets a tier or a source,
never deletes, and cannot reach the site owner's row: the one statement that names a grant's column names the other
source. Every rule is a pure function in `lib/entitlements/early-users-plan.ts`. The "neither at no instant" claim is
tested on the real reader one millisecond either side of the launch moment.

**The hand-marks script from launch day (Task 2).** The rules now read each row's launch moment. As soon as any row
holds one: an account carrying the Pro tag is never written (no row, a row with no grant, and an ended grant are each
proved), `moveRows` holds no hand-mark row, `--remove-unmarked` is refused in one fixed sentence ahead of its other three
reasons, and the delete and the clearing update each require, in their own SQL, a row that holds no launch moment. The
site owner's row is planned and checked exactly as before, and is proved out of reach of every removal in twelve cases.
While no row holds a launch moment, every answer is exactly what it was: no existing test changed but for the new field
on a row. In `reader.ts` and `entitlements-server.ts` only comments changed (checked by comparing the code with comments
stripped, before and after), and in `reader.test.ts` only one test's name.

**The walk and the founder's steps (Task 3).** `lib/entitlements/names-source.test.ts` gained rule 7: starting from every
file marked for the browser, every worker and every file under `components/`, it follows every import to the end and
fails with the whole road named if it reaches `lib/billing/stripe-catalog.ts`. The same walk started from
`app/pricing/page.tsx` does reach the list through `lib/early-user-server.ts`. The founder's eleven production steps are
in the new to-do, two older pages carry their one dated note (additions only: 6 lines and 2 lines), and the 2026-12-25
to-do is under `completed/`.

## Checks run, and their results

| Check | Result |
|---|---|
| `npx vitest run lib/entitlements lib/db/board-limits-source.test.ts lib/billing/stripe-isolation.test.ts lib/export/pro-files-source.test.ts --maxWorkers=2` (the plan's overall check, after the last commit's change) | 22 files, 1830 tests passed, exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0: 0 errors, 3 warnings, all in two files this plan did not touch (`lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`) |
| Both scripts with an emptied environment: a mistyped option, `--check` beside `--remove-unmarked`, no settings | each printed its fixed refusal and exited 1; nothing was read |
| Every run against development | **not made**: see the top of this page |

Tests by file: `early-users-plan.test.ts` 131 (new), `early-users-source.test.ts` 72 (new), `move-plan.test.ts` 209 (34
new), `move-script-source.test.ts` 74 (4 new invented offenders), `names-source.test.ts` 70 (16 new). The rules' tests
(`early-users-plan.test.ts`, the new cases in `move-plan.test.ts`, and the fix's six) were seen failing before the code
that passes them was written. The source tests and the walk read code that was already there, so they could not fail
first; each of their detectors is tried on invented offenders instead.

## Task Commits

1. **Task 1: the marking script** - `c1d8df8d` feat(30-05): one script marks the early users and ends the plans the old Pro tag gave
2. **Task 2: the hand-marks script from launch day** - `20bd2df5` feat(30-05): from launch day the old Pro tag gives nothing, and no early user's mark can be taken
3. **Task 3: the walk and the founder's steps** - `edaec14e` test(30-05): the early prices can reach no browser by any road, and the founder's launch-day steps are written down
4. **A fix to Task 1, found in Task 3** - `60da3d87` fix(30-05): the check typed on its own after a marking run now fails when something was left undone

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A check typed on its own after a run could not fail**
- **Found during:** Task 3, while writing step 3 of the founder's steps ("then `--check` alone, which must exit 0").
- **Issue:** My Task 1 code judged every `--check` as a look. After a real run, an account left unmarked or an old-tag plan left with no end date would have shown as a number and still passed. The plan requires that check to fail loudly.
- **Fix:** `checkStage(kind)`: a check of the moment the record already holds is the read-back and fails as one; a check of a first moment or of a move is still a look. Six new tests; the source test pins that the script asks the rule.
- **Files modified:** `lib/entitlements/early-users-plan.ts`, its test, `lib/entitlements/early-users-source.test.ts`, `scripts/mark-early-users.ts`, the new to-do (it quotes the line that check ends with).
- **Commit:** `60da3d87`. This is a fourth code commit where the plan asked for three.

### Other differences, each the safer reading

- **`early-users-plan.ts` imports `./tier-table`** as well as `./founding` and `./move-plan` (the plan named two), so the plan's name is read from the table and never typed. Two thin adapters (`accountsForGuards`, `rowsForGuards`) let it reuse the hand-marks script's own guards.
- **The site owner's count differing across a run fails on any environment**, not only with `--production`.
- **On production with no site owner's plan in the record, the run stops with a refusal sentence**, a look included, instead of printing a summary line that says so. The founder's step 1 quotes that sentence.
- **The 48-hours-from-now bound on production applies to a move's target as well as to a first moment.**
- **A record that holds more than one launch moment is refused unless the run is a move**, which sets them all to one.
- **A duplicate account in Clerk's pages takes the later creation time**, so a doubt never makes somebody an early user.
- **The marks are written in parts of 1,000 accounts inside the one batch.** The batch is ordered endings, then the move, then the marks.
- **"Already pays" means a paid plan that is active, trialing or past due.**
- **Roots of the walk include every background worker**, beside what the plan named.
- **The walk's "through `lib/early-user-server.ts`" is proved in two parts** (the page loads that file itself, and that file alone reaches the list) so the test does not depend on which of two equally short roads a walk happens to find first.
- **The to-do's step 2 quotes a real run's line** (`marked Pro by hand: <n>; the site owner's own: 1`); the plan called it the check's line, but only a run that may write prints it.
- **RED and GREEN are inside one commit per task**, because the plan asks for one commit per task.
- **The broken-windows ledger was not written to.** `.planning/WINDOWS.md` is shared with the plan running beside this one, and the runs not made are listed at the top of this page instead.

## Sentences the scripts print: first drafts for the founder's words page (plan 30-08)

All are in `lib/entitlements/early-users-plan.ts` (`earlyCheckLines`, `writtenLines`, `launchVerdict`,
`siteOwnerPlanRefusal`, `creationTimeRefusal`, `readEarlyOptions`) and `lib/entitlements/move-plan.ts` (`checkLines`,
`moveLines`, `removalRefusal`), each pinned word for word by a test. The ones he will read on launch day:

- `Accounts this run would mark as early users: N`
- `Of those, accounts that already pay for a plan: N. They keep the plan and the price they agreed to.`
- `EPIC plans from the old Pro tag that this run would end at the launch moment: N`
- `The site owner's own plan: EPIC, no end date, on 1 account. This run does not change it.`
- `The launch moment: Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z)`
- `The free month's last whole day: Feb 4, 2027. It ends ...` and `The last whole day half price can be started: Mar 5, 2027. The 60 days end ...`
- `This was a look: nothing was written.` and `Read back from the record: everything is as it should be.`
- `This check FAILED. Read the lines that start with FAILED.`
- `Launch slipped: this run would start every early user's free month again from the new launch moment, and would mark every account made since the old one: N`
- `Refusing to go on: on production a launch moment can only be moved later. Nothing was changed.`
- New in the hand-marks script: `Launch day is on the record: the old Pro tag in Clerk gives no plan now.`, `Accounts still carrying the old Pro tag in Clerk: N. Clearing them is yours to do by hand, and nothing waits for it.`, `The counts of marked, missing and differing accounts below are of the site owner's own account alone.`, `Launch day is on the record, so this run gave no plan for the old Pro tag.`, and `Refusing to remove anything: launch day is on the record, so no account holds a plan from the old Pro tag any more and there is nothing to take back. Nothing was changed.`

The plan's name in these lines is read from the tier table; it is written out here only because this page is not code.

## Known Stubs

None. Nothing in this plan's files is a placeholder, and no test is skipped.

## Issues Encountered

- An internet outage stopped the work once, between Task 2's commit and Task 3's. Nothing was lost: the uncommitted change at that moment was Task 3's walk, checked line by line against what was meant before it was kept, and every check was rerun afterwards.
- The first attempt at Task 3's commit named the old path of the moved to-do and was refused by git; nothing was committed, and the second attempt named the five real paths.

## User Setup Required

None for this plan. The founder's production steps for the whole phase are in
`.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`; they wait for launch day, except
step 1 (migrations 0023 and 0024), which is due before this branch is next pushed.

## Next Phase Readiness

- The orchestrator runs the six development steps at the top of this page. Until then no development account is marked, and plans that need a marked development account (the test sitting) wait for them.
- Plan 30-08's words page can take the sentences above.
- Not touched, as ruled: STATE.md, ROADMAP.md, REQUIREMENTS.md, anything of plan 30-04's (`lib/billing/`, `lib/early-user-server.ts`, `app/actions/billing.ts`, the two Stripe scripts, `e2e/`), and no package was installed.

## Self-Check: PASSED

- Found on disk: the four created code files, the new to-do, the closed to-do under `completed/` (and gone from `pending/`), and this page.
- Found in the branch's history: `c1d8df8d`, `20bd2df5`, `edaec14e`, `60da3d87`.
- No file of plan 30-04's, and none of STATE.md, ROADMAP.md or REQUIREMENTS.md, is in this plan's changes.
