---
phase: 25-one-tier-table-behind-every-check
fixed_at: 2026-12-22T21:00:00Z
review_path: .planning/phases/25-one-tier-table-behind-every-check/25-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 25: Code Review Fix Report

**Fixed at:** 2026-12-22
**Source review:** .planning/phases/25-one-tier-table-behind-every-check/25-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6 (WR-01 to WR-04, IN-02, IN-06, by the orchestrator's ruling; IN-01, IN-03, IN-04, IN-05 stay as recorded notes)
- Fixed: 6
- Skipped: 0

Where the fixes ran: in the phase checkout itself (the orchestrator's ruling), not in a separate worktree. No dev server was started, stopped or touched, and no browser test was run. The move script was run against DEVELOPMENT only, through `vercel env run`, and printed counts only. Nothing was pushed and nothing was run against production.

Every fix has a test that failed before it was applied (written first, watched fail, then fixed), kept in the pure tested functions where possible: `lib/entitlements/move-plan.ts` and `lib/entitlements-server.ts`. `scripts/move-hand-marks.ts` stays a thin shell. `lib/entitlements/hand-mark.ts` needed no change.

## Fixed Issues

### WR-01: `--remove-unmarked` takes Pro from an account Clerk never listed, and its safety check passes on one shared row

**Files modified:** `lib/entitlements/move-plan.ts`, `lib/entitlements/move-plan.test.ts`, `lib/entitlements/move-script-source.test.ts`, `scripts/move-hand-marks.ts`
**Commit:** 1e2df461
**Applied fix:** A hand-mark row is now removable only when its account was listed THIS run and listed without the mark (`planMove` keeps a set of listed ids). An account Clerk did not list is still counted as "mark gone" in the check, but is never removed. Both reviewer probes are now tests: three marked accounts with one missing from the list removes nothing, and a development key beside production rows removes nothing even after that instance's own accounts were inserted. A new pure `pairingRefusal` runs on EVERY run (the read-only `--check` included) before anything is written: the script now reads two counts (how many distinct accounts own a saved board, and how many of those Clerk listed, never who) and refuses with a fixed sentence when the database holds boards or record rows and no listed account is among them. A listed account that already has a record row also counts as proof, which needs no read and keeps a development run with two board-less accounts working. A source test pins that the check comes before the check block, the insert and the delete, and that the reads are counts. As the reviewer says, it cannot catch a production key beside the development branch (a copy of production); the checklist's steps 1 to 3 with the same file are what catch that.

### WR-02: The move never proves it read every account, and its read-back reuses the same list

**Files modified:** `lib/entitlements/move-plan.ts`, `lib/entitlements/move-plan.test.ts`, `lib/entitlements/move-script-source.test.ts`, `scripts/move-hand-marks.ts`
**Commit:** 5a380f98
**Applied fix:** New pure `listingRefusal(accounts, totalCount)`: the number of distinct accounts read must equal the `totalCount` Clerk returns with its last page, or the run stops with a fixed sentence ("changed while it was being read ... Run it again", exit 1, nothing changed). A missing or non-numeric total is refused rather than trusted. New pure `siteOwnerRefusal(accounts, production)`: a `--production` run that finds no listed account with the site owner's role stops with a fixed sentence instead of printing `held 0 of 0`; a development run is never refused for it. Both run right after the listing and before the database is even loaded, for every run. Run on development: all three modes read as before (2 accounts, both site owners).

### WR-03: Once the old marks are cleared from Clerk, `--remove-unmarked` removes every hand-marked account, and it deletes whole rows

**Files modified:** `lib/entitlements/move-plan.ts`, `lib/entitlements/move-plan.test.ts`, `scripts/move-hand-marks.ts` (header comment), `.planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md`
**Commit:** fe2556c9
**Applied fix:** `removalRefusal` now also refuses, with a fixed sentence, when hand-mark rows exist and not one listed account still carries the hand mark ("the marks look cleared"). The site owner's role alone does not count as the hand mark. Tested with the reviewer's probe (an owner plus three accounts with their marks cleared). The go-live checklist now says so, describes the new pre-write checks of WR-01 and WR-02 in plain words, and records two notes for later phases, as code was not asked for them: (1) Phase 32 must clear the old marks from Clerk and delete `scripts/move-hand-marks.ts` (with `hand-mark.ts`, `move-plan.ts` and their tests) in the same step, because once the marks are gone the table's `grant_source = 'hand-mark'` rows are the only list of who was marked (Phase 30's founders list, D-08); (2) before Phase 29 or 30 puts billing or founding-months columns on the same row, the removal must change from deleting the row to clearing only `grant_tier`, `grant_source` and `grant_ends_at`. For (2) a tripwire already existed and was left as it is: `move-script-source.test.ts`, "the account record has exactly the six columns this script was written for", fails the moment `account_entitlements` gains a column and says what to change.

**Consequence worth knowing:** the removal can no longer take Pro from the very last hand-marked account, because that leaves no listed account carrying the hand mark. The checklist says to do that one by hand in the database console.

### WR-04: "Couldn't read the record" travels beside a ready-to-use free answer

**Files modified:** `lib/entitlements-server.ts`, `lib/entitlements-server.test.ts`, `lib/entitlements/server-trust.test.ts`, `app/actions/account.ts`, `app/actions/brand.ts`, `app/design/actions.ts`, `lib/db/ownership.test.ts`, `lib/brand/brand-write.test.ts`, `lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`
**Commit:** 4120d391
**Applied fix:** New `requireEntitlements()` (and the small pure `entitlementsOrThrow`, the one place the unreadable answer becomes a throw of `TIER_UNREADABLE_MESSAGE`) in `lib/entitlements-server.ts`. The seven writers moved to it: `saveModel`, `duplicateModel`, `setModelPublic` (both the signed-in path and the signed-out practice path, which cannot be unreadable), `importMyDesigns`, `saveBrandLogo`, `saveBrandWallLogo`, `saveBrandPreference`. The pages that only draw (`brand-server.ts`, `community-server.ts`, the handoff) keep `resolveEntitlements`. The server-trust scan now treats a call to `requireEntitlements(` as asking the reader AND as the stop (the earlier of the old `if (x.unreadable)` stop and that call), still rejects a write that comes before it, and a new test says the seven writers ask through it and carry no bare answer. Invented-offender cases cover a write before the call, through a helper before the call, and the accepted shapes. The existing source assertions in `ownership.test.ts` and the three runtime tests' mocks were updated; the mocks keep the stop real by calling `entitlementsOrThrow` and fake only where the answer comes from. Nothing a shaper sees changes. Not done (outside the ruling): the scan still reads Server Action files only, so a route handler or a `lib/` helper that asks the reader on an action's behalf is still not scanned; Phases 26, 28 and 29 should keep adding writers to the actions or use `requireEntitlements()`.

### IN-02: `--verbose` can print parts of the database's address that the scrub does not know

**Files modified:** `lib/entitlements/move-plan.ts`, `lib/entitlements/move-plan.test.ts`
**Commit:** 520f869a
**Applied fix:** `scrubForPrint` now also removes everything after `Connection string:` (whatever it looks like, including a following line), anything shaped `name:password@host` with no `postgres://` start, a bare `ep-...` endpoint id, and a database role named in an error (`user "..."` or `role "..."`). Every error path goes through it: `--verbose`'s failure line, and an unrecognised option repeated back. The default output (kind and code only) is unchanged. Proved on development with a deliberately malformed `DATABASE_URL` (a made-up word, set after the Vercel settings were loaded): the verbose line read `... is not a valid URL. Connection string: <connection string>`.

### IN-06: The schema's header says the record is read by one file alone

**Files modified:** `lib/db/schema.ts`
**Commit:** a09b800d
**Applied fix:** The note now names every reader and writer: `readAccountEntitlement` (called by `lib/entitlements-server.ts` alone), the Shop logo's left join in `lib/db/shop-logo-queries.ts`, the founder's move script (which also writes), the column check script, and the deletion with the account. Comment only.

## Skipped Issues

None. IN-01, IN-03, IN-04 and IN-05 were left out of scope by the orchestrator and remain recorded notes in `25-REVIEW.md` (IN-01 for Phase 27's locks, IN-03 for Phase 29's context, IN-04 and IN-05 for Phases 27 and 28).

## Verification

Run in the phase checkout itself, not an isolated worktree, so the numbers are reproducible from the tree you are looking at.

- `npx tsc --noEmit`: no errors.
- `npm run lint`: 0 errors, 3 warnings (the same three old unused-name warnings in `lib/db/import-designs-action.test.ts` and `lib/shop/public-board-needs-name.test.ts`; none from this fix pass).
- `npx vitest run lib/entitlements lib/db lib/brand lib/shop scripts lib/entitlements-server.test.ts`: 49 test files, 1,295 tests, all passing.
- The move script against DEVELOPMENT only (`npx --no-install vercel env run -- ...`): a normal run (`already held: 2`, `moved this run: 0`, ends in the same five read-back lines), `--check` (2 of 2 held, 0 elsewhere) and `--remove-unmarked` (`removed because the mark is gone: 0`) all read exactly as before: counts only, no name, id or address. Also run once with a made-up malformed database address and `--verbose` (IN-02 above). No `--production`, no `*_ENV_FILE`, no `.env*` file read, printed or named.
- Not run, by the orchestrator's instruction: the full `npm test`, any Playwright test, `npm run build`.

---

_Fixed: 2026-12-22_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
