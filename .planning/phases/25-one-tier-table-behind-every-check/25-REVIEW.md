---
phase: 25-one-tier-table-behind-every-check
reviewed: 2026-12-22T20:01:48Z
depth: standard
files_reviewed: 46
files_reviewed_list:
  - app/actions/account.ts
  - app/actions/brand.ts
  - app/design/actions.ts
  - app/layout.tsx
  - components/3d/three-d-screen.tsx
  - components/3d/use-cad-files.ts
  - components/app-settings-dialog.tsx
  - components/brand-provider.tsx
  - components/entitlements-provider.tsx
  - components/setup/board-name-prompt.tsx
  - components/setup/board-rack.tsx
  - components/setup/rack-caption.tsx
  - components/setup/rack-card-menu.tsx
  - components/template/export-preview-dialog.tsx
  - components/tier-picker.tsx
  - drizzle/0021_account_entitlements.sql
  - e2e/helpers/tier.ts
  - e2e/prod/tier-picker.spec.ts
  - e2e/tier-picker.spec.ts
  - lib/brand-preference.ts
  - lib/brand-server.ts
  - lib/brand/brand-write.ts
  - lib/clerk-webhook.ts
  - lib/community-server.ts
  - lib/db/account-deletion.ts
  - lib/db/queries.ts
  - lib/db/schema.ts
  - lib/db/shop-logo-queries.ts
  - lib/entitlements-server.ts
  - lib/entitlements/hand-mark.ts
  - lib/entitlements/move-plan.ts
  - lib/entitlements/reader.ts
  - lib/entitlements/tier-table.ts
  - lib/founder.ts
  - lib/rack-stand-in-server.ts
  - lib/shop-logo-server.ts
  - lib/shop/shop-logo.ts
  - playwright.config.ts
  - playwright.prod.config.ts
  - scripts/check-preference-columns.ts
  - scripts/move-hand-marks.ts
  - lib/entitlements-server.test.ts
  - lib/entitlements/server-trust.test.ts
  - lib/db/import-designs-action.test.ts
  - lib/shop/public-board-needs-name.test.ts
  - lib/db/account-deletion.test.ts
findings:
  critical: 0
  warning: 4
  info: 6
  total: 10
status: issues_found
---

# Phase 25: Code Review Report

**Reviewed:** 2026-12-22T20:01:48Z
**Depth:** standard, with cross-file checks along the entitlement path
**Files Reviewed:** 46 (all 41 production, config and browser-spec files of the phase, and 5 test files read closely)
**Status:** issues_found

## Summary

In plain words: the part of this phase that runs on the live site holds up. I found no way for a browser, a cookie
or a hand-set Clerk mark to raise a tier, no save path that publishes a board when the account's record can't be
read, and no difference from today's site with the switch off. The four warnings are about the founder's move
script (three) and about how easy it would be for a later phase to forget the "couldn't read the record" case (one).
None of them affects a shaper unless `--remove-unmarked` is run, or the site has more than 500 accounts when the
move is run.

What was checked and holds:

- **Nothing from the browser raises a tier.** `entitlementsFor` takes only the record, the switch, a view and the
  time. The picker's cookie is read only when `NODE_ENV` is not `production` and `SHAPER_TIER_PICKER` is exactly
  `1`; the brand stand-in's pretend record goes only to a signed-out visitor under the same two conditions. No
  Server Action takes a tier parameter. `ownerEntitlements` applies no view.
- **The switch.** On only for exactly `1`, and off when `VERCEL_ENV` is `preview` (`switchIsOn`, probed with
  `" 1"`, `"true"`, `"1"` + `preview`).
- **Switch off is today's site.** Every former caller of the deleted `isPremiumClaims` was traced
  (`git grep` on `fe7d608d` against the tree now): first save, Duplicate, import, Make private, the three brand
  saves, the brand and community handoffs, the Shop logo, and the client's `proFiles` / `premium`. Each asks one of
  today's seven Pro features, which `todayAnswer` gives to a high-tier record and to nobody else.
- **An unreadable record never publishes.** `saveModel` (first save), `duplicateModel`, `importMyDesigns`,
  `setModelPublic` (going private) and the three brand saves all throw before their first statement. Runtime tests
  pin each one with nothing written.
- **Account deletion and the Clerk webhook** remove the record in the same all-or-nothing batch.
- **The Shop logo** with no record: the left join hands back two nulls, the reader answers free, no logo. A missing
  table is caught and answers no logo.
- **The move script's output** on a normal run, on `--check` and on its refusals is counts and fixed sentences.

How it was checked: the files above were read in full or as their full diff; 16 of the phase's unit-test files were
run (635 tests, all passing); the move's rules and the reader were probed with a scratch script over the pure
functions only. No database, Clerk instance or settings file was touched, and nothing was committed. The phase's
other 20 test files were run or skimmed, not read line by line, so they are not in the list above.

No structural (fallow) findings were supplied for this review.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: `--remove-unmarked` takes Pro from an account Clerk never listed, and its safety check passes on one shared row

**File:** `lib/entitlements/move-plan.ts:135-140`, `lib/entitlements/move-plan.ts:198-208`, `scripts/move-hand-marks.ts:149-179`
**Issue:** In plain words: the one command that takes Pro away treats "this account was not in the list I just
read" as "this account's mark is gone". Those are not the same thing, and D-15 allows removal only for the second.

`planMove` makes a hand-mark row removable whenever its id is not among the marked accounts, whether or not Clerk
listed that account at all. Two ways that removes Pro from accounts that still carry the mark, both confirmed with
the real functions:

1. *A wrong Clerk key beside the real database.* `removalRefusal` refuses only when not one row belongs to a listed
   account. A normal run under the same wrong pairing inserts that instance's own marked accounts first (a normal
   run has no pairing check at all), and from then on the guard is satisfied. Probe: development accounts listed
   against a record holding three production hand-mark rows gives the refusal; the same call after the planted
   rows gives `null` and `removable: ["user_a", "user_b", "user_c"]`, and `--check` ends green (`held 2 of 2`).
2. *An account the listing skipped* (see WR-02). Probe: three marked accounts, one missing from the list, gives
   `removable: ["user_b"]`.

Each such account becomes a free account on the live site at once, and its next saved board joins the Shop. It is
recoverable by running the move again while the marks are still in Clerk.
**Fix:** Remove only what was seen. An account that has really left Clerk already lost its row through the
`user.deleted` webhook, so nothing is lost by skipping it.
```ts
// lib/entitlements/move-plan.ts, planMove
const listedIds = new Set(uniqueAccounts(accounts).map((account) => account.id));
for (const row of byId.values()) {
  if (markedIds.has(row.id) || !isMovedRow(row)) continue;
  plan.markGone += 1;
  // Only a hand-mark row whose account Clerk listed THIS run, without the mark.
  if (row.grantSource === HAND_MARK_SOURCE && listedIds.has(row.id)) plan.removable.push(row.id);
}
```
With that rule a mismatched key can remove nothing. Also check the pairing before ANY write, not only before a
removal: read the owner ids already in `models` (or `user_preferences`) and refuse, with a fixed sentence, when the
database has owners and Clerk listed none of them. (That catches a development key beside production. It cannot
catch a production key beside the development branch, which is a copy of production; the checklist's steps 1 to 3
with the same file are what catch that.) Add both cases to `move-plan.test.ts`.

### WR-02: The move never proves it read every account, and its read-back reuses the same list

**File:** `scripts/move-hand-marks.ts:117-122`, `scripts/move-hand-marks.ts:186-188`, `lib/entitlements/move-plan.ts:188-190`
**Issue:** In plain words: if the list of accounts comes back short, the script cannot tell, and its own proof says
everything is fine.

The accounts are read 500 at a time by offset, oldest first. A sign-up during the read lands at the end and is
harmless, but an account *deleted* during the read moves every later account up one place, so the account at the
next page's edge is never read. With 500 accounts or fewer it is one request and cannot happen. Beyond that, a
skipped marked account is not moved, and the final read-back (`summariseCheck(accounts, …)`) compares against the
same short list, so it prints `missing: 0` and exits 0. That account loses Pro at the deploy with a green check.
Under `--remove-unmarked` its row is deleted (WR-01).

Separately, a run in which Clerk lists accounts but none is marked prints `held 0 of 0`, `missing: 0` and exits 0.
On `--production` that can only be wrong: the site owner's own account must be there (D-10).
**Fix:** Clerk's list answers `totalCount`. Compare it with the number of distinct ids read and stop when they
differ; running again is always safe.
```ts
let total = 0;
for (let page = 0; ; page += 1) {
  // …
  total = listed.totalCount;
  // …
}
if (new Set(accounts.map((account) => account.id)).size !== total) {
  throw new Error("Clerk's list of accounts changed while it was being read. Run again.");
}
```
And on `--production`, end with exit 1 and a fixed sentence when no listed account carries the site owner's role.

### WR-03: Once the old marks are cleared from Clerk, `--remove-unmarked` removes every hand-marked account, and it deletes whole rows

**File:** `lib/entitlements/move-plan.ts:135-140`, `scripts/move-hand-marks.ts:168-179`
**Issue:** In plain words: the "Taking Pro back" command is safe today and becomes a trap on the day the old marks
are cleared.

D-09 leaves the marks in Clerk until go-live and has Phase 32 clear them. From that moment every hand-mark row is
"moved, but the mark is gone", and a correctly paired `--remove-unmarked` run deletes all of them. Probe: an owner
plus three accounts with their marks cleared gives no refusal and `removable: 3`. The marks were also the only
record of who was marked, so the founders' list Phase 30 depends on (`grant_source = 'hand-mark'`, D-08) could not
be rebuilt. 25-07-SUMMARY says the script "can go" at Phase 32; nothing in the code holds anyone to that.

The removal is also a `delete` of the row. The schema's own plan is for Phase 29 and Phase 30 to add their columns
to this same row (the primary key is the account), so "never a row a later phase wrote" stops being true the day a
hand-marked shaper also has billing columns: the delete would take those with it.
**Fix:** Refuse `--remove-unmarked` with a fixed sentence when hand-mark rows exist and not one listed account
carries the hand mark ("the marks look cleared; this would take Pro from everyone"). Record in the Phase 32 plan
that clearing the marks and deleting `scripts/move-hand-marks.ts` happen in the same step. Before Phase 29 adds a
column, either change the removal to clear only `grant_tier`, `grant_source` and `grant_ends_at`, or add a test
that fails when `accountEntitlements` gains a column so the removal is revisited on purpose.

### WR-04: "Couldn't read the record" travels beside a ready-to-use free answer

**File:** `lib/entitlements-server.ts:52-60`, `lib/entitlements-server.ts:97-119`
**Issue:** In plain words: every save today remembers to check, but the check is a habit each caller must repeat,
and forgetting it publishes a paying shaper's board.

`resolveEntitlements()` returns `{ unreadable: true, entitlements: <the free answer> }`. A caller that writes
`!tier.entitlements.has("private-by-default")` without first testing `tier.unreadable` gets "public". The seven
current writers all test it, and `server-trust.test.ts` scans for it, but the scan is text matching over Server
Action files only: a route handler, or a helper in `lib/` that asks the reader on an action's behalf, is not read.
Phases 26, 28 and 29 all add callers.
**Fix:** Give writers a function that cannot be misused, and keep `resolveEntitlements` for paths that only draw.
```ts
/** For a check that writes: the answer, or a throw when the account's record could not be read. */
export async function requireEntitlements(): Promise<Entitlements> {
  const resolved = await resolveEntitlements();
  if (resolved.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);
  return resolved.entitlements;
}
```
Move the seven writers to it and teach the scan's `STOPS_WHEN_UNREADABLE` rule that a call to it is the stop.

## Info

### IN-01: A paying shaper is told their features are "premium" when the record read fails, and the page never uses `unreadable`

**File:** `lib/brand-server.ts:73-74`, `components/entitlements-provider.tsx:31`
**Issue:** The handoff carries `unreadable` to the page, but no component reads it. During a database hiccup a Pro
shaper's YOUR BRAND reads "Branding is a premium feature", the CAD buttons read locked, and the save box says the
board will join the Shop (the save itself then refuses, correctly). `app/actions/brand.ts`'s own header gives the
reason not to do this: "a paying shaper would be told their brand is no longer theirs". Display falling back to
free is what the SPEC asks for, so this is wording, not a wrong decision.
**Fix:** When `useEntitlements().unreadable` is true, show one neutral line ("Couldn't check your account just
now") in place of the locked captions. Phase 27 draws the locks and is the natural place.

### IN-02: `--verbose` can print parts of the database's address that the scrub does not know

**File:** `lib/entitlements/move-plan.ts:337-344`, `lib/entitlements/move-plan.ts:370`
**Issue:** Only with `--verbose`, on the founder's own screen. The Neon driver's error for a malformed
`DATABASE_URL` is `…is not a valid URL. Connection string: <the string>`. The scrub removes it only when it
contains `postgres://` or `postgresql://`; a string pasted without that start is printed apart from whatever the
email pattern happens to catch. A bare endpoint id (`ep-…` with no `.neon.tech` after it) and a database role name
in an authentication error are also printed. The default output (kind and code only) is clean.
**Fix:** Add `\bep-[a-z0-9-]+` to the scrub, replace anything shaped `\S+:\S+@\S+` with `<connection string>`, and
drop everything after `Connection string:` in a message.

### IN-03: A half-finished Delete my account now leaves a live account with no record

**File:** `app/actions/account.ts:252-259`
**Issue:** The data batch (which now includes the account's record) runs before Clerk closes the account. If Clerk
refuses (`account-not-closed`) and the shaper does not press again, the account lives on as a free account, where
before this phase its Pro mark stayed in Clerk. Harmless for a hand-marked account (the move puts it back), but
Phase 29 must not let this delete a paying customer's record while their Stripe subscription is still running.
**Fix:** Note it in the Phase 29 context: on deletion, cancel the subscription first, or keep the billing columns
until Clerk confirms the account is closed.

### IN-04: The hook's fallback outside a provider is not the reader's free-today answer

**File:** `components/entitlements-provider.tsx:41-48`
**Issue:** `FREE_TODAY.has` answers false for every feature. The reader's answer for a free account with the switch
off is true for the five features that are free today (`full-size-printing`, `order-form-clean`, `photo-trace`,
`brd-export`, `brd-open`). The comment says the fallback is "the free account on today's site". Nothing reads
those five yet, and the root layout always mounts the provider, so nothing is wrong on screen today; a Phase 27
component drawn alone in a test would see everything locked.
**Fix:** Build the fallback from the reader: `toHandoff(entitlementsFor({ record: null, switchOn: false, view: null, now: new Date() }), { unreadable: false, picker: null })`.

### IN-05: The production browser suite's pinned switch does not reach a server that is already running

**File:** `playwright.prod.config.ts:52-55`
**Issue:** `env: { SHAPER_TIERS_LIVE: "0" }` applies only to a server Playwright starts. With
`reuseExistingServer: true`, a `next start` already on that port keeps this machine's Development setting (`1`,
per the checklist). The dev suite has a standing proof (`tp1` asserts `data-tier-switch="off"`); the production
suite has none, because the picker row is absent there. Nothing in Phase 25 depends on the difference, but the
Phase 27 and 28 production specs that prove "today's site" will.
**Fix:** Add one production spec that fails when the switch is on (for instance a server-rendered marker that
exists only in test runs), or set `reuseExistingServer: false` for this config.

### IN-06: The schema's header says the record is read by one file alone

**File:** `lib/db/schema.ts:70-71`
**Issue:** "It is read through `readAccountEntitlement` … by `lib/entitlements-server.ts` alone" is no longer true:
`lib/db/shop-logo-queries.ts` joins the table for the Shop logo, and `scripts/move-hand-marks.ts` reads and writes
it.
**Fix:** Name all three readers in the comment.

---

_Reviewed: 2026-12-22T20:01:48Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
