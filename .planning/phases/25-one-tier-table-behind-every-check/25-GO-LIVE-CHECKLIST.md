# Phase 25 go-live checklist (for the Phase 26 go-live)

This page is for you, the founder, to follow by hand. Every step says what it does to the live site and to your
shapers' accounts, the one command to type, and what you should see. Tick each box as you go. If a line you see is
not the line written here, stop and ask before the next step.

## What this is

Phase 25 changed nothing a shaper can see. It gave the app one list of what each kind of account may do, one place
that reads it, and a small table of its own in the database that remembers each account's tier. It is held back and
goes out with Phase 26 (your ruling D-14). Nothing from Phase 25 has been run against production, and nothing has
been pushed.

Until it goes out, the live site still reads the old hand-set Pro mark in Clerk. So marking a new Pro account works
exactly as it always has: set the mark in Clerk, and nothing else.

Once the new code is live, the old mark turns nothing on by itself. An account is Pro only if the new table says so.
That is why the table and the move below must be in place before the deploy, never after.

## Vercel settings (set these before you start, in Vercel's Environment Variables)

| Setting | Production | Preview | Development |
|---|---|---|---|
| `SHAPER_TIERS_LIVE` | leave unset | leave unset | `1` |
| `SHAPER_TIER_PICKER` | leave unset | leave unset | `1` |

- `SHAPER_TIERS_LIVE` is the go-live switch for the new tiers. Only the exact text `1` turns it on. On the live site
  it stays unset until Phase 32 turns it on on purpose, so for now the live site behaves exactly as it does today.
  A Preview deployment ignores it even if it were set.
- `SHAPER_TIER_PICKER` shows the "See the app as" row in App Default Settings on your own machine, so you can view the
  app as a free, low-tier or high-tier shaper. It does nothing on the live site, even if set by mistake.
- An unset switch is the safe side: the site is today's site. If you are ever unsure, leave it unset.

## Your file

Every production command below reads its settings from one small file that you write by hand, the way you did for
Phase 22. Nobody else ever opens it.

- [ ] In Neon's console, open the production branch's connection details. Write two lines into a small new file at
  the repo root: `DATABASE_URL=` with the pooled connection string, and `DATABASE_URL_UNPOOLED=` with the direct one.
- [ ] In Clerk's dashboard, switch to the Production instance, open API keys, and add a third line to the same file:
  `CLERK_SECRET_KEY=` with that instance's secret key. It must be the production key. The move script refuses a
  development key when you add `--production`, and nothing is read.
- [ ] Name the file starting with `.env.` followed by a word of your own, so that git ignores it. Do not use
  `.env.production`, `.env.local`, `.env.development` or `.env.test` as the start of the name: Next.js reads those
  whenever it builds or serves a production build on this machine, and would quietly point a local build at your
  shapers' real boards. The commands below show `<file>` where you put your file's name.
- [ ] The file is deleted the moment the last command in this list is done. It must not sit in the folder overnight.

## The steps, in the only safe order

The order is migrate, then move, then read back, then deploy. Doing the deploy first would make every Shop preview's
logo quietly disappear, and every marked Pro account would be treated as free, because the new code reads a table that
would not be there yet or would not yet hold them.

### 1. Check first (the table is not there yet)

- [ ] ```
  CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts
  ```
  What this does: reads the production database's column names and types. It writes nothing.
  What you should see: eight lines, and the seventh reads `account_entitlements missing (0 of 6 columns)`. The
  command ends with exit code 1. That is the right answer here: it proves the table is not on production yet.
  Write down the number on the last line, `drizzle migrations recorded: <n>`.

### 2. Migrate (add the table)

- [ ] ```
  MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate
  ```
  What this does: adds one new table, `account_entitlements`, to production. It adds; it changes and removes
  nothing, so the live site keeps working exactly as before. Drizzle's own success line proves little on its own;
  the next step is the proof.

### 3. Check again (the table is there)

- [ ] ```
  CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts
  ```
  What you should see: the seventh line now reads
  `account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns), primary key present`,
  and `drizzle migrations recorded:` is one higher than the number you wrote down in step 1 (one higher for each
  migration that went in; Phase 25 brings one). The command ends with exit code 0.
  If it does not: stop. Do not go on to step 4.

### 4. Move the hand-marked accounts into the new table

- [ ] ```
  MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production
  ```
  What this does: reads every account that carries the old Pro mark in Clerk, plus your own account, and writes each
  one into the new table as the high tier with no end date. It never writes to Clerk: the old marks stay where they
  are. Running it again is always safe, because it only adds what is missing.
  What you should see, a line each (the numbers are the point; no names or ids are ever printed):
  ```
  Clerk instance: production
  accounts read from Clerk's production instance: <n>
  marked Pro by hand: <n>; the site owner's own: <n>
  moved this run: <n>; already held: <n>; left alone (written by something else): <n>
  marked in Clerk and held in the record: <x> of <y>
  marked in Clerk but missing from the record: 0
  in the record as moved, but the mark is gone from Clerk: <n>
  record rows that differ from what their mark asks for (tier, end date): 0
  rows written by something else, left alone: <n>
  ```
  The first run should say `moved this run:` is the number of accounts you have marked by hand plus your own. The
  command ends with exit code 0.

### 5. Read the move back

- [ ] ```
  MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production --check
  ```
  What this does: only reads, and writes nothing. It is the proof that the move worked.
  What you should see: the last five lines of step 4, with `marked in Clerk and held in the record: <x> of <x>`
  (every marked account held) and `marked in Clerk but missing from the record: 0`, and exit code 0.

### 6. Immediately before the push, run steps 4 and 5 again

- [ ] Run the move (step 4's command) and then its read-back (step 5's command) a second time,
  **immediately before the push**, with nothing else in between.
  Why: an account you marked in Clerk after the first run is not in the table yet. The new code no longer reads the
  old mark, so that account would lose Pro the moment the deploy goes out. This second run copies it in, and the
  read-back proves it.
  What you should see: `moved this run:` is the number of accounts marked since the first run (usually 0), and the
  read-back ends with `missing from the record: 0` and exit code 0.

### 7. Delete your file

- [ ] Delete the file you wrote, now. It holds the production database and Clerk keys.

### 8. The push, on your word, then the live look

- [ ] The push is yours to say, and an agent never does it. Wait for Vercel to finish deploying.
- [ ] Sign in as an account you marked Pro. Check that the brand logo and the YOUR BRAND settings are still there, a
  new board can be made private, and the Pro files (long sheet, STEP, the 3D board's CAD files) still open.
- [ ] Sign in as a free account. Check that a new board saves as public, as it does today.
- [ ] Open a Community Board Shop board whose maker has a logo; the logo should still show on its preview.

## What each count means, and what to do

| Line | What it means | If it is not as expected |
|---|---|---|
| `marked in Clerk and held in the record: <x> of <y>` | How many marked accounts the table now keeps on Pro. | `<x>` should equal `<y>`. If it is lower, run step 4 again, then step 5. |
| `marked in Clerk but missing from the record: <n>` | Accounts that carry the old mark and are not in the table. They would lose Pro at the deploy. | Above 0: run step 4 again, then the check again. Do not push until it reads 0. |
| `in the record as moved, but the mark is gone from Clerk: <n>` | Accounts the move copied in whose old mark you have since removed in Clerk. They are still on Pro in the table. | Not a failure. It is only a count. See "Taking Pro back" below if you want them taken off. |
| `record rows that differ from what their mark asks for (tier, end date): <n>` | A row exists but would not keep the marked account on the high tier. | Above 0: stop and ask before deploying. |
| `rows written by something else, left alone: <n>` | A row that a later phase or a person wrote. The move never overwrites it. | Not a failure. Nothing to do. |
| `moved this run: <n>` | Rows added by this run. | On the first run it should equal your marked accounts plus your own; on a repeat, usually 0. |
| `already held: <n>` | Rows this run found already in place. | None. |

## Taking Pro back (a marked account you no longer want on Pro)

Removing the old mark in Clerk does nothing by itself, and a normal run of the move never takes Pro away from anyone.
There is exactly one command that does:

```
MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production --remove-unmarked
```

- It removes only accounts that were copied in from a hand mark, that Clerk listed in this very run, and whose mark you
  have since removed in Clerk. An account Clerk did not list at all is never removed (not listed is not the same as
  unmarked; an account that really left Clerk already lost its row when it was deleted).
- It never removes your own account's row, and never a row that something else wrote.
- It prints `removed because the mark is gone: <n>`, so you can see how many accounts lost Pro.
- It refuses to run at all, and changes nothing, in three cases: Clerk lists no account; none of the table's accounts
  is one Clerk listed (the Clerk key and the database do not belong together, and every account would look unmarked);
  or the table holds hand-marked accounts and not one account Clerk listed still carries the hand mark. That third
  case is what the table looks like once every old mark has been cleared, and removing then would take Pro from
  everyone. It also means you cannot use this command to take Pro from the very last hand-marked account: do that one
  by hand, in the database console.
- To see how many accounts it would take Pro from, run the `--check` command first. Its line
  `in the record as moved, but the mark is gone from Clerk: <n>` is that number, and it does not fail the check. (That
  count also includes accounts Clerk did not list; the removal itself never touches those.)

### Every run now checks the key and the database belong together, and that Clerk's list is whole

Before it writes anything, every run of the move script (the read-back included) does these checks, each answering with
a fixed sentence and exit code 1, and each changing nothing:

- It counts, without naming anyone, how many accounts own a saved board in the database and how many of those Clerk
  listed. If the database holds boards or record rows and not one account Clerk listed is among them, the Clerk key and
  the database do not belong together: it stops. (This catches a development key beside production. It cannot catch a
  production key beside the development branch, which is a copy of production: steps 1 to 3 above, which use the same
  file, are what catch that.)
- It compares the number of distinct accounts it read with the total Clerk says it has. If they differ, the list was
  not read whole (an account was added or deleted while it was being read): it stops. Run it again; running it again is
  always safe.
- On `--production` it stops when no account Clerk listed carries the site owner's role, because your own account must
  be there.

### Notes for later phases (no code now)

- **Phase 32 (clearing the old marks).** Clearing the Pro marks from Clerk and deleting `scripts/move-hand-marks.ts`
  (with `lib/entitlements/hand-mark.ts`, `lib/entitlements/move-plan.ts` and their tests) must be the same step. Once
  the marks are gone the marks were the only list of who was hand-marked; the table's `grant_source = 'hand-mark'` rows
  (D-08) are then that list, and Phase 30's founders list depends on them. The `--remove-unmarked` refusal above stops
  the command from emptying them in the meantime, but only the deletion of the script makes sure nobody runs it by
  accident later.
- **Phase 29 and Phase 30 (billing columns on the same row).** `--remove-unmarked` deletes the whole row, which is
  right only while the row holds nothing but the grant. The day a hand-marked shaper also has a billing column or
  founding months on that row, a delete would take those too. A test
  (`lib/entitlements/move-script-source.test.ts`, "the account record has exactly the six columns this script was written
  for") fails the moment `account_entitlements` gains a column, and says to change the removal from deleting the row to
  clearing only `grant_tier`, `grant_source` and `grant_ends_at`, first. Do that before trusting the command again.

## If something goes wrong

The old marks stay in Clerk, which is what makes this safe. Vercel's rollback to the previous deployment returns to
the code that reads those marks, so nobody loses Pro either way, and the new table is harmless to the old code (it
never mentions it). Clearing the old marks from Clerk is Phase 32's job, not part of this go-live.

## Proven on development

This is the record of what was run on 2026-12-22, in a copy of the code on the development branch, with the go-live
switch pinned off (the browser tests pin `SHAPER_TIERS_LIVE` to `0`). The starting point for the comparisons below
is commit `fe7d608d`, the last commit before the phase's first code.

- **Types and lint.** `npx tsc --noEmit` finished with no errors, and `npm run lint` with no errors (three old
  warnings about unused names in two test files, none from this phase's code).
- **Unit tests (`npm test`).** 362 files and 18,211 tests. 18,208 passed, 2 were skipped on purpose, and 1 failed:
  a test in `lib/geometry/board-surface.test.ts` that timed out at its 5-second limit while the machine's load was
  about 30. Run alone straight afterwards, the same file passed, 1,258 of 1,258. So it was the machine being busy,
  not the code.
- **The two development read-backs.**
  - The column check printed `account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns), primary key present` and `drizzle migrations recorded: 22`, exit 0.
  - The move script's read-back (`--check`, development) printed `marked in Clerk and held in the record: 2 of 2` and
    `marked in Clerk but missing from the record: 0`, with 0 on the other three lines, exit 0.
- **The whole browser suite (switch off), 4,596 tests on the phone and computer profiles.** The first full run took
  five hours and was cut short: the test server ran out of memory about three-quarters of the way through (it had
  been up for hours on a machine that other projects were also loading to a load of 250 to 400), and every test after
  that point failed with "connection refused". That is a fault of the test server, not of the site. Every test that
  had failed in that run, 1,119 of them, was run again on a fresh server. 1,061 passed. The remaining 58 were run once
  more: 39 passed. That left 19, and they were looked at one by one:
  - 14 tests in `brd-fit-preview.spec.ts`, plus `shop-logo.spec.ts` test l5 and `tip-below-center.spec.ts`, all on
    the iPhone profile only: they fail the same way, with the same messages, on the code from before the phase
    (`fe7d608d`, run in a separate copy), so they are not caused by Phase 25. They fail on this machine's iPhone test
    browser only; the same specs pass on the Android and computer profiles.
  - `viewer-toolbar.spec.ts` test at line 233 (iPhone) and `open-board-reload.spec.ts` test at line 168 (computer):
    each failed three times inside the long runs and then passed three times out of three when run alone. Counted as
    load flakes, with both results.
  - No spec, no helper and no baseline picture that existed before the phase was changed; no failure was patched.
- **The production-build specs (`npm run test:e2e:prod`).** 65 passed, 7 skipped on purpose, 0 failed, exit 0. This
  includes the new proof that a production build shows no "See the app as" row, ignores its cookie and ships none of its
  code.
- **Comparisons against the starting point.**
  - `package.json` and `package-lock.json`: identical, so no package was added.
  - The founder's role mark's tests (`lib/founder.test.ts`, `lib/shop/shop-hidden-read.test.ts`,
    `lib/shop/unhide-action.test.ts`): identical.
  - The browser tests: the only differences are three new files (the picker's spec, its helper and its
    production-build spec). No existing spec or baseline picture changed.

What was NOT done, on purpose: nothing was run against production, no production file or key was read, created or
named, and nothing was pushed, merged or deployed. Every production step above is still yours to do at the
Phase 26 go-live.
