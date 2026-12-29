# Go-live checklist for Phases 25 and 26 (one go-live, your ruling D-10)

> **Note, 2026-12-29 (Phase 30, D-22).** From launch day the Pro tag gives no plan, and the plans it gave end at the
> launch moment: everyone signed up before launch gets the same deal. "Taking Pro back" below is refused by the script
> from then on. And this page's note that clearing the tags and deleting the script must be one step is overtaken: you
> clear the tags by hand at launch, and the script stays, for the row that holds your own plan. Your steps are in
> `.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`.

This page is for you, the founder, to follow by hand. Every step says what it does to the live site and to your
shapers' accounts, the one command to type, and what you should see. Tick each box as you go. If a line you see is
not the line written here, stop and ask before the next step.

## What this is

Phase 25 changed nothing a shaper can see. It gave the app one list of what each kind of account may do, one place
that reads it, and a small table of its own in the database that remembers each account's tier. It is held back and
goes out with Phase 26 (your ruling D-14). Nothing from Phase 25 has been run against production, and nothing has
been pushed.

Phase 26 moves the making of the four Pro files to the server. The STEP file, the 3D .dxf, the One Long Sheet and the
.brd are now made by the server at the moment a shaper presses the button, so the free app no longer carries the code
that makes them. A second small table in the database counts the files made, one row per file per account, so the
server can hold each account to 25 files an hour. Both phases go out in this one go-live, and on the day every signed-in
shaper is given the Pro features free of charge until charging starts (your ruling D-12). Nothing in this go-live
charges anyone.

Until it goes out, the live site still reads the old hand-set Pro mark in Clerk. So marking a new Pro account works
exactly as it always has: set the mark in Clerk, and nothing else.

Once the new code is live, the old mark turns nothing on by itself. An account is Pro only if the new table says so.
That is why the table and the move below must be in place before the deploy, never after. The same goes for the second
table: the new code writes a row to it every time a file is made, so it must be there before the deploy.

## Vercel settings (set these before you start, in Vercel's Environment Variables)

| Setting | Production | Preview | Development |
|---|---|---|---|
| `SHAPER_TIERS_LIVE` | `interim`, set at step 9, not before | leave unset | `1` |
| `SHAPER_TIER_PICKER` | leave unset | leave unset | `1` |

- `SHAPER_TIERS_LIVE` is the go-live switch for the new tiers. It has three settings, and only these exact texts count
  (a capital letter, a space or any other word reads as unset, which is the safe side):
  - **Unset, `0` or anything else:** today's site. Only the hand-marked accounts have the Pro features.
  - **`interim` (all small letters, nothing beside it):** every signed-in shaper has every Pro feature free of charge:
    the STEP file, the 3D .dxf, the One Long Sheet, private boards, the logo and contact lines on prints, and the logo
    on their public boards in the Shop. New boards still start public, unless the account is hand-marked. A visitor who
    is not signed in gets exactly what they have today, the .brd included. Nobody is charged.
  - **`1`:** charging. The tier table decides, with its board counts. That is Phase 32's step and is not part of this
    go-live.
  - A Preview deployment ignores the setting, whatever it says, and runs today's rules. A change to a Vercel setting
    reaches only a deployment made after it, which is why step 9 sets it before the push. On this go-live day the
    Production setting is `interim`, and Preview and Development are left exactly as they are in the table.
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

The order is migrate, then move, then read back, then the Preview look, then move once more, then the setting, then
the push, then the live look. Doing the deploy first would make every Shop preview's logo quietly disappear, every
marked Pro account would be treated as free, and every Pro file would fail to count, because the new code reads two
tables that would not be there yet or would not yet hold what it needs.

### 1. Check first (the two new tables are not there yet)

- [ ] ```
  CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts
  ```
  What this does: reads the production database's column names and types. It writes nothing.
  What you should see: nine lines. The seventh reads `account_entitlements missing (0 of 6 columns)` and the eighth
  reads `pro_file_events missing (0 of 4 columns)`. The command ends with exit code 1. That is the right answer here:
  it proves neither table is on production yet.
  Write down the number on the last line, `drizzle migrations recorded: <n>`.

### 2. Migrate (add the two tables)

- [ ] ```
  MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate
  ```
  What this does: adds two new tables to production, `account_entitlements` (migration 0021) and `pro_file_events`
  (migration 0022, with one index). It adds; it changes and removes nothing, so the live site keeps working exactly
  as before. Drizzle's own success line proves little on its own; the next step is the proof.

### 3. Check again (both tables are there)

- [ ] ```
  CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts
  ```
  What you should see: the seventh line now reads
  `account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns), primary key present`,
  the eighth line now reads
  `pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present`,
  and `drizzle migrations recorded:` is two higher than the number you wrote down in step 1 (one higher for each
  migration that went in; Phase 25 brings one and Phase 26 brings one). The command ends with exit code 0.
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

### 6. The Preview look (a private copy of the new site, before anything goes live)

Why: Vercel itself is the only place that can show a 25 MB file sent whole, and only your own iPhone can show whether
one tap saves a file. This look finds out before any shaper does. A Preview is a private copy of the new site at its own
address that only you open. It reads the real production database, which is why the two tables and the move come first.
It runs today's rules whatever the setting says, so your own hand-marked account has the Pro files there.

- [ ] Push the branch `turn-on-pro` to GitHub (not `main`; the push is yours to say, and an agent never does it). Wait
  for Vercel to finish building the Preview, then open its private link from Vercel's Deployments page.
- [ ] Sign in with your own account. If you cannot sign in on the Preview link, stop and say so. That is a question about
  signing in on a Preview address, and it has to be answered before go-live.
- [ ] On your computer, with a board set to 12'0":
  - Press **Export STEP File**: the pressed button reads "Preparing…" and then the file saves. In Finder, look at the
    saved file's size: it must be over 4.5 MB.
  - Press **Export 3D .dxf File**: the same, and over 4.5 MB.
  - Open TEMPLATE's print window, pick One Long Sheet and press Download PDF: it reads "Preparing…", saves, and opens as
    a PDF.
  - Press **Export .brd File**: its preview opens. Press Save .brd File: the file saves.
  - These four presses also prove one more thing: that the small helper thread every file is now made in (it keeps a
    file that goes wrong from holding up the whole server) starts on Vercel. If it does not, every file reads "could
    not be made". Nothing hangs and nobody gets a file they should not, but stop and say so.
- [ ] The fresh sign-in after a stale one. Signed in as Pro, leave the 3D page in a background tab for a few minutes,
  come back and press **Export STEP File** at once. If it reads "try again", press it a second time: the second press
  should save. (A sign-in that has gone stale in a sleeping tab is renewed on the spot by the page; the test browsers
  cannot watch this happen, so it is yours to see.)
- [ ] On your real iPhone, in Safari, on the same Preview link, signed in: do the same four, once on Wi-Fi. Then press
  Export STEP File once more on mobile data, with Wi-Fi switched off. One tap should save each file.
- [ ] What to do if something is wrong: a file that fails, arrives cut short or will not open means stop, no go-live, and
  say what you saw. A file that needs a second tap, or does not save at all on the iPhone, also means stop: ask for
  the two-tap way (see "If something goes wrong", item a).
- [ ] If this look will take more than a few minutes, delete your file first (step 8) and write it again before step 7.
  It must not sit in the folder while you wait.
- [ ] Read the Privacy page on the Preview. Its new paragraph, "Files we make for you.", is a first draft for you to
  read and word as you like before go-live, and the page's effective date is yours to set. An agent did not change the
  date.

### 7. Immediately before the push, run steps 4 and 5 again

- [ ] Run the move (step 4's command) and then its read-back (step 5's command) a second time,
  **immediately before the push**, with nothing else in between.
  Why: an account you marked in Clerk after the first run is not in the table yet. The new code no longer reads the
  old mark, so that account would lose Pro the moment the deploy goes out. This second run copies it in, and the
  read-back proves it.
  What you should see: `moved this run:` is the number of accounts marked since the first run (usually 0), and the
  read-back ends with `missing from the record: 0` and exit code 0.

### 8. Delete your file

- [ ] Delete the file you wrote, now. It holds the production database and Clerk keys.

### 9. Set the switch to `interim`

- [ ] In Vercel's Environment Variables, set `SHAPER_TIERS_LIVE` to the word `interim` for **Production only**. Leave
  Preview unset and Development as `1`.
  What this does: nothing yet. It reaches only the next deployment, which is the one your push makes. From that deploy
  on, every signed-in shaper has the Pro features free of charge. Nobody is charged.
  What you should see: the setting listed under Production with the value `interim`, and nothing else changed.

### 10. The push, on your word, then the live look

- [ ] The push to `main` is yours to say, and an agent never does it. Wait for Vercel to finish deploying.
- [ ] On each of these, do the checks below: Chrome on a computer, Safari on a computer, Safari on your real iPhone, and
  the app on your iPhone's Home Screen.
  - Each of the four files saves: Export STEP File, Export 3D .dxf File, One Long Sheet, and the .brd.
  - The pressed button reads "Preparing…" while the file is made.
  - With the connection off (airplane mode), a press shows "Needs a connection, try again when you're online." and
    saves nothing.
- [ ] Sign in as an account you marked Pro. Check that the brand logo and the YOUR BRAND settings are still there, a
  new board can be made private, and the Pro files (long sheet, STEP, the 3D board's CAD files) still open.
- [ ] Sign in as an account with no Pro mark. Check that the four files save, that Make private works on a board, and
  that a board you save new starts public.
- [ ] The fresh sign-in after a stale one, once more on the live site: signed in as Pro, leave the 3D page in a
  background tab for a few minutes, come back and press Export STEP File. If it reads "try again", the second press
  should save.
- [ ] Signed out: Export .brd File and its preview work. The STEP, the 3D .dxf and the long sheet are greyed.
- [ ] Open a Community Board Shop board whose maker has a logo; the logo should still show on its preview.
- [ ] Try one STEP file on your iPhone on mobile data once more. A very slow connection cannot be tried by a test, so
  this and the Preview's mobile-data save are the proof that a slow save works. The limit of 25 files an hour is proven
  by the tests: do not try to reach it by hand.

#### On your iPhone

On the live site, in Safari on your own iPhone:

1. **Open a board file.** On the home page press Open a board file… and pick one of your own .brd files. "Reading the
   file…" shows, then within a few seconds the Board file preview opens with the drawings and its figures, and the four
   blank makers show under them well inside five seconds of the pick. Close it: nothing changes on the home page.
2. **Open as a Board.** Pick the file again and press Open as a Board. TEMPLATE opens on the file's board; from the ☰
   menu, BOTTOM, RAILS and FINS each show it as fitted.
3. **The Shop.** From the ☰ menu open the Shop. The page opens and its boards show.
4. **Pin tips to Bottom.** On ROCKER, set Center Thickness to 1" and Tail Tip Thickness to 1", then Pick a Blank, search
   Arctic Foam 6'8" F and pick it. The picker closes and the line "The tail would sit 3/16" below the board's center…"
   shows under Pin tips to. Press Bottom and count how long the screen freezes before Bottom shows pressed and the line
   goes. A second or so is fine; if it is several seconds, say so, because that is the app being slow, not the test.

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

### Notes for later (this go-live)

- **Charging is a later, separate change.** Moving `SHAPER_TIERS_LIVE` from `interim` to `1` is Phase 32's step.
  Nothing in this go-live charges anyone.
- **The belly and 50/50 rail fix is its own task after go-live.** It was measured during Phase 26's research and is not in
  this deploy (D-15): this phase changed no board maths, so every number a shaper cuts to is exactly what it was.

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
the code that reads those marks, so nobody loses Pro either way, and the new tables are harmless to the old code (it
never mentions them). Clearing the old marks from Clerk is Phase 32's job, not part of this go-live.

- **(a) A file saves on a computer but not in one tap on the iPhone.** The fix is one word. In
  `components/pro-files/pro-file-delivery.ts` the line `PRO_FILE_DELIVERY` is changed from the one-tap way to the
  two-tap way, and the site is deployed again. The button then reads "Preparing…" and then Save, and the second tap
  saves the file. Ask for it; do not edit the file yourself.
- **(b) Taking the interim back.** Unset `SHAPER_TIERS_LIVE` in Production in Vercel and deploy again. The site is then
  today's site again (only hand-marked accounts have the Pro features), with the files still made by the server.
- **(c) Rolling back.** Vercel's rollback to the previous deployment returns to the old code, which makes the files in
  the browser. Both new tables are harmless to it.

## Proven on development (Phase 25)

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

## Proven on development (Phase 26)

This is the record of what was run on 2026-12-23, in a copy of the code on the development branch, with the go-live
switch pinned off (the browser tests pin `SHAPER_TIERS_LIVE` to `0` and never name it; the interim state is driven in the
tests through the "See the app as" picker). The starting point for the comparisons below is commit `5910f8af`, the
last commit before the phase's first code.

- **Types and lint.** `npx tsc --noEmit` finished with no errors (exit 0), and `npm run lint` with no errors (the same
  three old warnings about unused names in two test files, none from this phase's code).
- **Unit tests (`npm test`).** 377 files and 18,835 tests: 18,833 passed, 2 were skipped on purpose, 0 failed, exit 0
  (514 seconds).
- **The three development read-backs**, each run through Vercel's development settings, each exit 0.
  - The column check printed all nine lines, including
    `account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns), primary key present`
    and `pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present`,
    then `drizzle migrations recorded: 23`.
  - The cap check (`scripts/check-pro-file-cap.ts`) passed every line: 24 files read as 24 used, file 25 was allowed,
    file 26 was refused with a wait of 1 to 60 minutes, and its last line read
    `ok: every row this check wrote was removed (0 left)`.
  - The move script's read-back (`--check`, development) printed `marked in Clerk and held in the record: 2 of 2` and
    `marked in Clerk but missing from the record: 0`, with 0 on the other three lines.
- **The whole browser suite (switch off), phone and computer profiles.** One full run, 4,695 test slots, took 5.2 hours:
  2,911 passed, 1,773 were skipped on purpose (a test written for one profile only), 11 failed, exit 1. The 11 were
  looked at one by one, and run again on a fresh server (`--last-failed`): 8 passed, 3 failed again.
  - **Known failures on the iPhone test browser, exactly as written up in `26-IPHONE-TESTS.md`, left failing on
    purpose:** `brd-fit-preview.spec.ts` test b10 (the blanks showed 17,765 ms after the pick on the slow test build,
    against its own limit of 5,000 ms) and `tip-below-center.spec.ts` test at line 35 (the press on Bottom ran past the
    30 seconds the test allows). Both failed again on the fresh server in the same way. On your real iPhone these are
    "On your iPhone" checks 1 and 4 in step 10.
  - **One more failed in the batch rerun, and passed alone:** `viewer-toolbar.spec.ts` test at line 155 (Android
    profile, "ROCKER: one icon sits alone in the corner", "visible toolbar button is missing a bounding box"). It failed
    in the long run and again in the batch of 11, then passed 3 times out of 3 when run alone (23.4 s, 22.7 s,
    20.1 s). Counted as a load flake, with both results.
  - **Eight load flakes, each failed in the long run and passed on the fresh server:**
    `open-board-reload.spec.ts:101` (iPhone), `phone-sideways-top-bar.spec.ts:328` (iPhone),
    `shop-make-public.spec.ts:213` (iPhone), `board-lock.spec.ts:279` (Android), `phone-screen-tiles.spec.ts:450`
    (Android), `privacy.spec.ts:118` (Android and computer, the `/contact` link) and `board-size-walk.spec.ts:239`
    (computer). Several of them failed with "connection refused" or a page that took 90 seconds to answer, which is the
    test server being starved, not the site.
  - No spec, no helper and no baseline picture was changed to make anything pass.
- **The production-build specs (`npm run test:e2e:prod`).** 78 passed, 9 skipped on purpose, 0 failed, exit 0.
- **Comparisons against the starting point.**
  - `package.json` and `package-lock.json`: identical, so no package was added.
  - `lib/geometry/`: identical, so no board maths changed (D-15).
  - Baseline pictures (every `*-snapshots` folder under `e2e/`): identical, none re-recorded.

### Proven on development (Phase 26), again at HEAD after the code-review fixes

This is a second record, run on 2026-12-23 at the end of the day, at the head of the branch after the code review's fixes
and the security check (39 files changed since the record above, which stays as it was). It was run in a copy of the code
on the development branch, with the go-live switch pinned off, exactly as the first record was. The code under test is
commit `19cf5e0b`; the three test-only commits that follow it (below) changed nothing a shaper sees.

- **Types and lint.** `npx tsc --noEmit`: no errors (exit 0). `npm run lint`: 0 errors and the same three old warnings.
- **Unit tests (`npx vitest run`).** 382 files and 18,906 tests: 18,903 passed, 2 skipped on purpose, 1 failed on the first
  run. The one was `lib/geometry/brd-fit.test.ts`, "gives exactly the fit it gives when it searches again, for a wingless
  board, and says so in far less time", a timing comparison that read 517.8 ms against a 494.9 ms limit while the whole suite
  was running at once (about 11 minutes). Run alone it passed three times out of three (165 of 165 each time, about 41 s
  each). Counted as a load flake, with both results.
- **The whole browser suite (switch off), phone and computer profiles, one run.** 4,704 test slots, 5.7 hours:
  2,907 passed, 1,773 skipped on purpose, 24 failed. Run again on a fresh server (`--last-failed`): 20 passed, 4 failed.
  - **Known iPhone failures, left failing on purpose, exactly as written in `26-IPHONE-TESTS.md`:**
    `brd-fit-preview.spec.ts` b10 (iPhone; it also failed on the computer in the long run and passed there on the fresh
    server) and `tip-below-center.spec.ts:35`. Both failed again in the same way.
  - **One more failed again in the batch and was a test, not the app:** `board-name-band.spec.ts:661` (p1b, iPhone). The same
    first-visit-builds-the-screen race as the others in `26-IPHONE-TESTS.md` ("A second one of the same kind"), plus a 30 s
    limit it ran past. It failed alone three times out of three, then after the test was changed (its moves made again if
    overtaken, and the 240 s limit its neighbours have) it passed alone twice on the iPhone and once on the Android phone.
  - **One passed alone and is a load flake:** `viewer-toolbar.spec.ts:155` (Android), "visible toolbar button is missing a
    bounding box", failed in the long run and again in the batch, then passed alone 3 times out of 3 (20.5 s, 19.4 s,
    19.2 s). It is the same test, with the same message, that the first record already counted as a load flake.
  - **Nineteen more failed once in the long run and passed on the fresh server** (load flakes): iPhone
    `board-lock.spec.ts:381`, `board-rack-phone.spec.ts:338`, `brd-fit-preview.spec.ts` b7, b38 and b33,
    `phone-sideways-top-bar.spec.ts:328` and `:340`, `step-nav.spec.ts:87` and `:312`, `three-d-export.spec.ts:506`,
    `viewer-toolbar.spec.ts:233`; Android `board-file.spec.ts:312`, `board-lock-screens.spec.ts:639` and `:672`,
    `fit-defaults.spec.ts:268`, `privacy.spec.ts:90` (its first page took longer than the test's 30 s to build); computer
    `contact.spec.ts:102`, `rocker-cut.spec.ts:165`, `site-footer.spec.ts:61`. The iPhone's `privacy.spec.ts:90` (the one
    fixed at this gate) passed in the long run.
  - Test changes made at this gate, all in test files, none loosening what a test checks: `e2e/privacy.spec.ts` (the move to
    RAILS made again if overtaken; the iPhone failure the security check carried) and `e2e/board-name-band.spec.ts` (p1b, as
    above). No helper and no baseline picture changed.
- **The production-build specs (`npm run test:e2e:prod`).** 78 passed, 9 skipped on purpose, 0 failed, exit 0 (2.2 minutes).
- **Comparisons against the starting point (`5910f8af`).** `package.json`, `package-lock.json` and `lib/geometry/`: identical.
  Every `*-snapshots` folder under `e2e/`: identical, none re-recorded. Since `19cf5e0b` only the checklist, the iPhone
  write-up and the two test files above changed; nothing under `lib/`, `app/` or `components/`.

What neither record of the gate could prove, and who proves it:

- **A 25 MB file sent whole by Vercel** (Vercel's own 4.5 MB reply limit): only Vercel can show it. Step 6, the Preview
  look, saves a 12'0" board's STEP and 3D .dxf and checks each file's size.
- **The PDF maker running inside Vercel's own build:** step 6 saves one long sheet and opens it.
- **One tap saving on a real iPhone, in Safari and in the Home Screen app:** your own taps in step 6 (Safari) and step 10
  (Safari and the Home Screen app). If it does not save in one tap, "If something goes wrong" item (a) is the fix.
- **A very slow connection outlasting the server's two-minute limit mid-download:** it cannot be tried here. Step 6's
  save over mobile data and step 10's last check on mobile data are the proof.
- **The two iPhone failures above and the real freeze on pressing Bottom:** the four "On your iPhone" checks in step 10.

What was NOT done, on purpose: nothing was run against production, no production file or key was read, created or
named, and nothing was pushed, merged or deployed. Every production step above is still yours to do.
