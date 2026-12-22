---
phase: 25-one-tier-table-behind-every-check
plan: 01
subsystem: entitlements
tags: [tiers, entitlements, drizzle, neon, clerk, server-actions, vitest, playwright]

requires:
  - phase: 24-stripe-confirmed-and-set-up-in-test-mode
    provides: the rulings on tiers and founding shapers this table is built from (no code dependency)
provides:
  - "lib/entitlements/tier-table.ts: the one tier table (tiers, twelve lockable features, board counts, today's seven Pro features)"
  - "lib/entitlements/reader.ts: the one pure reader (entitlementsFor), the go-live switch rule, the dev picker's rules, the plain-JSON handoff"
  - "lib/entitlements-server.ts: the server's one way to ask (resolveEntitlements, ownerEntitlements, standInEntitlements, resolveEntitlementsHandoff, TIER_UNREADABLE_MESSAGE)"
  - "the account_entitlements table in the schema, its one-row read (readAccountEntitlement) and migration 0021 (written, NOT yet applied to development)"
  - "account deletion covers the account record (a fifth delete in the one batch)"
  - "Make private (setModelPublic) decided by the reader, with a failed read refusing instead of guessing"
  - "both Playwright configs pin the go-live switch off"
affects: [25-02, 25-03, 25-04, 25-05, 25-06, 25-07, 25-08, 26, 27, 28, 29, 30, 32]

actuals:
  tokens: 36300
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A server check is three statements: const tier = await resolveEntitlements(); if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE); then a decision on tier.entitlements.has(\"<feature id>\")"
    - "A stand-in hands the reader a pretend account record (PRETEND_HIGH_RECORD) and the reader decides under the real switch; only the picker's own cookie is a view"
    - "Board counts are pinned in one test file (tier-table.test.ts); every other test reads them from LIMITS"

key-files:
  created:
    - lib/entitlements/tier-table.ts
    - lib/entitlements/reader.ts
    - lib/entitlements-server.ts
    - lib/entitlements-server.test.ts
    - lib/entitlements/tier-table.test.ts
    - lib/entitlements/reader.test.ts
    - lib/entitlements/purity.test.ts
    - drizzle/0021_account_entitlements.sql
    - drizzle/meta/0021_snapshot.json
  modified:
    - lib/db/schema.ts
    - lib/db/queries.ts
    - lib/db/account-deletion.ts
    - lib/clerk-webhook.ts
    - app/design/actions.ts
    - lib/rack-stand-in-server.ts
    - playwright.config.ts
    - playwright.prod.config.ts
    - scripts/check-preference-columns.ts
    - drizzle/meta/_journal.json

key-decisions:
  - "A text that is no feature is never had: has() and tierHas() answer false for an unknown id, on today's site and under the tiers (fail closed)"
  - "What a tier includes with the switch on is tested against the table itself, so moving a feature stays a one-line change; only the founder's D-16 ruling about private boards is pinned by name"
  - "The six board counts are pinned in tier-table.test.ts alone, so a count change is exactly two edits"
  - "Make private's refusal is written without a second !isPublic inside its own if (!isPublic) block; the three-statement house shape is kept"

patterns-established:
  - "Server check shape: resolveEntitlements, unreadable throws, then has(feature), all before the first database statement"
  - "Action tests mock @/lib/entitlements-server with a resolveEntitlements built from the real entitlementsFor over a record the case names"

requirements-completed: [TIER-07, SRV-02]  # copied from the plan. SRV-02 is begun, not finished: one check (Make private) asks the reader; the others move in plans 25-03 to 25-05.

coverage:
  - id: D1
    description: "One tier table holds every lockable feature's lowest tier and each tier's board counts (3/0, 25/5, 100/100); moving a feature is one line"
    requirement: TIER-07
    verification:
      - kind: unit
        ref: "lib/entitlements/tier-table.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "One pure reader answers from a record, the switch, a dev view and the time; switch off is exactly today's site; unknown tier text and ended grants are free"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements/reader.test.ts"
        status: pass
      - kind: unit
        ref: "lib/entitlements/purity.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The server's reader: a hand-set Pro claim with no record is free; signed out never reads the database; a failed read is unreadable, never a quiet free answer; the picker is dead in a production build"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/entitlements-server.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Make private is decided by the reader before any database statement, signed in and on the practice rack"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/db/ownership.test.ts#setModelPublic refuses private on a tier without private boards"
        status: pass
      - kind: unit
        ref: "lib/shop/public-board-needs-name.test.ts"
        status: pass
      - kind: e2e
        ref: "PW_PORT=3125 npx playwright test e2e/shop-make-public.spec.ts --project=desktop -g \"mp1\\.|mp3\\.\""
        status: pass
    human_judgment: false
  - id: D5
    description: "Deleting an account deletes its account record in the same batch as its boards, settings, saved blanks and ratings"
    verification:
      - kind: unit
        ref: "lib/db/account-deletion.test.ts"
        status: pass
      - kind: unit
        ref: "lib/clerk-webhook-route.test.ts#R1"
        status: pass
    human_judgment: false
  - id: D6
    description: "The account_entitlements table exists on the development database with six columns and its primary key, applied twice and read back"
    verification:
      - kind: other
        ref: "npx --no-install vercel env run -- npx --no-install tsx scripts/check-preference-columns.ts"
        status: unknown
    human_judgment: true
    rationale: "NOT DONE. Neon refused every read from the development branch (HTTP 402, quota exceeded), so the migration was not applied and nothing was read back. The orchestrator runs it from the phase checkout once the database answers."

duration: 35min
completed: 2026-12-21
status: complete
---

# Phase 25 Plan 01: The one tier table, its reader and the account record Summary

**Make private is now decided by one tier table through one reader over the app's own account record; the table's migration is written but could not be applied to development, because Neon is refusing the project for being over its quota.**

## Read this first

Two things need a person, and the first may matter more than this plan.

1. **The live site may be unable to read its database right now.** While this plan ran, Neon answered every
   read from the development branch with "Your account or project has exceeded the quota. Upgrade your plan to increase
   limits." (HTTP 402). Development and production are two branches of the same Neon project. One plain fetch of
   the public Shop page at about 21:36 PST on 2026-12-21 came back with "The Shop couldn't be reached just now — try again
   in a moment." That is what the Shop shows when it cannot read its boards. Nothing in this plan touched production, and
   nothing here could have caused it; it was found, not made. It is worth a look at Neon's console before anything else.
2. **Migration 0021 is written but not applied to the development database.** For the same reason. What is still
   to do is listed under "Still to do" below.

## Performance

- **Duration:** about 35 min
- **Started:** 2026-12-22T05:23Z
- **Completed:** 2026-12-22T05:58Z
- **Tasks:** 3 (Task 2 in part: see Still to do)
- **Files modified:** 24 code and test files, plus this summary and the defect ledger

## Accomplishments

- **One tier table.** `lib/entitlements/tier-table.ts` says what Free, the low tier and the high tier include: twelve
  lockable features, each with the lowest tier that has it, and each tier's board counts (3 saved and none private, 25
  and 5, 100 and 100). Moving a feature between tiers is one word on one line, and no test fails when you do. Changing
  a count takes two edits on purpose, the table and one test, because it is a money decision.
- **One reader.** `lib/entitlements/reader.ts` works out what an account may do from four things only: the account's
  own record, the go-live switch, a dev-only view, and the time. It takes no session claims, so a Pro mark set by hand
  in Clerk has no way in.
- **The go-live switch is off unless it is exactly `1`, and always off on a Preview link.** Off means exactly today's
  site: an account whose record holds the high tier keeps today's seven Pro features, every other account is today's
  free account, and nothing new is locked or limited for anyone.
- **The account record.** The schema has a new table, `account_entitlements`, read once per request for a signed-in
  shaper and never for a visitor. Deleting an account deletes its record in the same all-or-nothing batch as its
  boards, settings, saved blanks and ratings.
- **Make private asks the reader.** Pressing Make private, signed in or on the practice rack, is decided by the reader
  before anything is written. An account whose session still carries the old Pro mark but has no record is refused.
- **The browser tests run with the new tiers pinned off** in both Playwright configs, so they keep proving today's
  site even on a machine whose own settings turn the tiers on.

## What a shaper sees when Make private meets a failed read

If the account's record can't be read, Make private does not guess. Nothing is written. On the rack the board's
caption goes back to what it was (In the Shop) and the status pill says **"Couldn't save — try again."** That is the
rack's existing failure path (`handleTogglePublic` in `components/setup/board-rack.tsx` catches the throw, undoes its
optimistic caption and announces `SHOP_COPY.rack.toggleFailed`). The sentence the server throws, "Couldn't check your
account just now. Try again.", is not what the shaper reads: the rack shows its own line, and a production build hides
a thrown action's message anyway. A free account is never mistaken for this case and a Pro account is never quietly
treated as free.

## Task Commits

1. **Task 1: Make private asks the one tier table (the tracer)** - `eaf10e87` (feat)
2. **Task 2: Write the migration and teach the column check to read it back** - `e7330cbb` (feat; the database steps are not done)
3. **Task 3: Pin the table and the reader** - `2d232276` (test)

## The generated SQL, in full

`drizzle/0021_account_entitlements.sql`, exactly as `drizzle-kit generate` wrote it (one new table, nothing altered or
dropped):

```sql
CREATE TABLE "account_entitlements" (
	"clerk_user_id" text PRIMARY KEY NOT NULL,
	"grant_tier" text,
	"grant_source" text,
	"grant_ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
```

The journal's new entry is idx 21, tag `0021_account_entitlements`, `when` 1797917829779 (later than 0020's
1797308759708, so drizzle will apply it). `drizzle/meta/0021_snapshot.json` exists.

## Still to do (Task 2's database steps)

The column check's lines before and after could not be recorded, because the check never got an answer. What it
printed, both times it was tried:

```
Could not check the user_preferences columns (Error). Run again with --verbose to see the database driver's own message.
```

with exit 1. The cause, read once with host names masked: Neon's "exceeded the quota" answer, HTTP 402, on the very
first read. The settings did reach the command (the Vercel CLI loaded the Development settings and the database
address was present), so this is Neon refusing, not the sandbox and not a missing setting.

Once the development database answers again, from the phase checkout, in this order:

1. `npx --no-install vercel env run -- npx --no-install tsx scripts/check-preference-columns.ts`
   Expect the new line `account_entitlements missing (0 of 6 columns)` and exit 1. Note the
   `drizzle migrations recorded:` number.
2. `npx --no-install vercel env run -- npm run db:migrate`
3. The check again. Expect `account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at
   timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns),
   primary key present`, the migrations count up by exactly one, exit 0.
4. The migrate command a second time, then the check a third time: same line, same count, exit 0.
5. The app's own read on the real table: a one-off run, through the same `vercel env run`, that awaits
   `readAccountEntitlement("user_no_such_account")` from `lib/db/queries.ts` and expects `null`. This is the proof that
   the query's SQL is valid against the real table, and it may not be skipped.

This is recorded as an open `unrun-verify` entry in `.planning/WINDOWS.md`. No later plan in this phase should run
against a development database that lacks the table.

## Files Created/Modified

- `lib/entitlements/tier-table.ts` - the one tier table; imports nothing
- `lib/entitlements/reader.ts` - the one reader, the switch rule, the picker's rules, the handoff; imports only the table
- `lib/entitlements-server.ts` - the server's one way to ask; reads one record, writes nothing
- `lib/db/schema.ts` - the `accountEntitlements` table and `AccountEntitlementRow`
- `lib/db/queries.ts` - `readAccountEntitlement(clerkId)`
- `lib/db/account-deletion.ts`, `lib/clerk-webhook.ts` - the fifth delete, and `, account records <n>` on the webhook's log line and its 200 body
- `app/design/actions.ts` - `setModelPublic` asks the reader (the other checks move in wave 2)
- `lib/rack-stand-in-server.ts` - the practice rack no longer answers the Pro question itself
- `playwright.config.ts`, `playwright.prod.config.ts` - `SHAPER_TIERS_LIVE: "0"` in both; `SHAPER_TIER_PICKER: "1"` on the dev server
- `scripts/check-preference-columns.ts` - an eighth printed line for `account_entitlements` and its primary key
- `drizzle/0021_account_entitlements.sql`, `drizzle/meta/0021_snapshot.json`, `drizzle/meta/_journal.json` - migration 0021
- Tests: `lib/entitlements-server.test.ts` (39), `lib/entitlements/reader.test.ts`, `lib/entitlements/tier-table.test.ts`, `lib/entitlements/purity.test.ts` (181 across the four), plus updates to `lib/db/account-deletion.test.ts`, `lib/clerk-webhook.test.ts`, `lib/clerk-webhook-route.test.ts`, `lib/db/ownership.test.ts`, `lib/shop/public-board-needs-name.test.ts`

## Names

No name differs from the plan's "Artifacts this phase produces". One name was added: `ACCOUNT_ENTITLEMENTS_KEY` in
`scripts/check-preference-columns.ts`, the primary key's name as Postgres writes it (`account_entitlements_pkey`).

## Did Task 3 change anything Task 1 wrote?

No rule changed. Task 3's tests passed against Task 1's table and reader as written. Because the tests could not be
seen failing first, each rule was broken on purpose once (ten breaks: the switch on in Preview, on for the word
`true`, new features locked with the switch off, an ended grant still counting, `HIGH` in capitals counting, a count
changed, low tier private by default, a picked tier still reading the record, the picker's cookie read in a production
build, a failed read answered as free) and every one made a test fail; each file was then put back. Moving `.brd`
export from low to high, the one-line change the table promises, left all 181 tests green.

Task 3 did touch one file Task 1 created, `lib/entitlements-server.test.ts`, to read its board counts from the table
instead of writing them out again.

## Decisions Made

- **A text that is no feature is never had.** With the switch off the rule is "everything outside today's Pro bundle
  is open to everyone", which would have answered yes to a mistyped feature id. `has()` and `tierHas()` now answer no
  for any text that is not in the table.
- **Tests read the table for what a tier includes.** The plan's test rows spelled out "low, switch on: all five
  new-lock features, 25 and 5". Written that way, moving a feature or changing a count would have broken the reader's
  tests too, against the plan's own promise of a one-line move and a two-edit count. The switch-on rows compare the
  reader with the table instead, the founder's D-16 ruling about private boards is pinned by name, and the switch-off
  rows (today's site) are written out in full.
- **Make private's refusal** sits inside `if (!isPublic) { … }` without repeating `!isPublic`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The webhook's route test pinned four deletes**
- **Found during:** Task 1
- **Issue:** `lib/clerk-webhook-route.test.ts` is in the task's verify command but not its file list; it pins the batch at four statements and the 200 body's exact text.
- **Fix:** Five statements, the fifth pinned SQL, and `, account records 1` on the body.
- **Committed in:** `eaf10e87`

**2. [Rule 1 - Bug] An existing test's Pro shaper was a session claim**
- **Found during:** Task 1
- **Issue:** `lib/shop/public-board-needs-name.test.ts` made a board private by feeding the old Pro mark through the mocked session. With Make private asking the reader, that case would have failed, correctly.
- **Fix:** The file mocks `@/lib/entitlements-server` with a `resolveEntitlements` built from the real reader over a record each case names (the shape plan 25-03 asks for). Three cases added: the old mark with no record is refused and writes nothing; an unreadable record throws and writes nothing; going public never asks for the tier. The file's saveModel and duplicateModel cases still feed the claim and are left for plan 25-03.
- **Committed in:** `eaf10e87`

**3. [Rule 2 - Missing critical] Unknown feature ids failed open**
- **Found during:** Task 1
- **Fix:** See Decisions Made. Tested in both pure test files.
- **Committed in:** `eaf10e87`, tests in `2d232276`

### Not done

**4. Task 2's database steps** (the before and after read-backs, the two migrate runs, the app's own read). Blocked by
Neon's quota answer; stopped there by the orchestrator's ruling, with no other route to the database tried.

### Other differences

- **The tracer ran straight through** with no human checkpoint, by the orchestrator's ruling (human_verify_mode: end-of-phase). Its verify was run in full before its commit.
- **Task 3 has no failing-tests-first commit.** The implementation was Task 1's by the plan's own order, so the tests were proven by breaking each rule instead.
- **The full `npm test` exited 1**, with 2 failures out of 17,778 (see Issues Encountered).

---

**Total deviations:** 3 auto-fixed (1 blocking, 1 bug, 1 missing critical), 1 step not done.
**Impact on plan:** The code, the tests and the migration file are complete. The development database does not yet hold the table.

## Issues Encountered

- **Neon over quota (HTTP 402)** on the development branch; and the live Shop page reported it could not be reached. See "Read this first".
- **The full unit run was not green in one go.** `npm test`: 353 of 355 files passed, 17,774 tests passed, 2 failed, 2 skipped, exit 1, in 624 seconds with the machine's load average near 37. Both failures are stopwatch tests in geometry files this plan does not touch: `lib/geometry/blank-fit.test.ts` ("(b′) a fine-tune is not blamed…", timed out at 5000 ms) and `lib/geometry/brd-fit.test.ts` ("…and says so in far less time", 568 ms against a 542 ms bar). Run on their own straight after, both files passed (256 of 256). The suite was not run a second time in full.
- **Gates that passed:** `npx next typegen`, `npx tsc --noEmit` and `npm run lint` exit 0 (lint: 0 errors, the 3 warnings that were there before); the four entitlements test files 181 of 181; the database, Shop, brand, rack and billing folders 2,369 of 2,369; Playwright mp1 and mp3 on the desktop project, 2 of 2, under the webpack dev server on port 3125, with no file under `e2e/` changed. `package.json` and `package-lock.json` are unchanged.

## Known Stubs

None. Four exports are built and tested but not yet called by the app, by the plan's design: `ownerEntitlements`,
`standInEntitlements`, `resolveEntitlementsHandoff` (with `toHandoff`) and the picker's two cookie strings. Plans
25-02 to 25-06 wire them.

## Threat Flags

None - no new attack surface beyond what the plan's threat model registers (the new table, the dev-only picker cookie, the two server settings).

## User Setup Required

None for this plan. The founder's own steps (the Development setting that turns the tiers on for his machine, and the production migration at the Phase 26 go-live) are written down by plan 25-08.

## Next Phase Readiness

- Wave 2 can move the other checks: the reader, its server wrapper and the three-statement shape are in place and proven on one real action.
- **SRV-02 is begun, not finished.** One check, Make private, asks the reader. Saving a first board, a copy, an import, the brand, the rack's Make public tick and the Shop logo still read the old Pro mark until plans 25-03 to 25-05 move them, and the test that forbids the old mark lands with the last of them.
- **Blocker:** the development database needs migration 0021 applied and read back first (Still to do), which needs Neon to answer again.

## Self-Check: PASSED

- Created files found: `lib/entitlements/tier-table.ts`, `lib/entitlements/reader.ts`, `lib/entitlements-server.ts`, `lib/entitlements-server.test.ts`, `lib/entitlements/tier-table.test.ts`, `lib/entitlements/reader.test.ts`, `lib/entitlements/purity.test.ts`, `drizzle/0021_account_entitlements.sql`, `drizzle/meta/0021_snapshot.json`.
- Commits found: `eaf10e87`, `e7330cbb`, `2d232276`.
- STATE.md, ROADMAP.md and REQUIREMENTS.md untouched.

---
*Phase: 25-one-tier-table-behind-every-check*
*Completed: 2026-12-21*

## Addendum (orchestrator, 2026-12-21 22:15 PST): development migration applied

After the founder raised the Neon plan (Vercel dashboard → Storage), the development database answered again and the
orchestrator ran Task 2's database steps from the phase checkout, all through `npx --no-install vercel env run --`:
the column check before read `account_entitlements missing (0 of 6 columns)` with `drizzle migrations recorded: 21`;
`npm run db:migrate` applied 0021; the check after read `account_entitlements: … (6 of 6 columns), primary key
present`, `drizzle migrations recorded: 22`, exit 0; a second migrate and a third check changed nothing (22, exit 0);
`readAccountEntitlement("user_no_such_account")` on the real table printed `no row reads as no record`. The live site
(www.shaperassistant.com and /shop) loaded its boards again at 22:12 PST. Broken-windows entry 4 marked fixed.
