---
phase: 25-one-tier-table-behind-every-check
verified: 2026-12-22T20:40:00Z
status: passed
score: 5/5 must-haves verified
behavior_unverified: 0
overrides_applied: 0
carried_to_phase_26:
  - item: "SC2 production half: the founder reads the moved-account count back on production after the backfill"
    where: "25-GO-LIVE-CHECKLIST.md steps 4, 5 and 6"
  - item: "SC4 production half: migration 0021 applied to production by the founder's hand before the code that uses it, and read back"
    where: "25-GO-LIVE-CHECKLIST.md steps 1, 2 and 3"
  - item: "Phase 32 follow-ups already written into the checklist: clear the old Clerk marks and delete scripts/move-hand-marks.ts in one step; change --remove-unmarked to clear grant columns before Phase 29/30 add columns to the row"
    where: "25-GO-LIVE-CHECKLIST.md 'Notes for later phases'"
re_verification: no
---

# Phase 25: One Tier Table Behind Every Check Verification Report

**Phase Goal:** Every Pro check in the app asks one reader built on one tier table, the founder's hand-set Pro mark stops being a way around billing, and a switch keeps the live site exactly as it is until go-live.
**Verified:** 2026-12-22
**Status:** passed (production halves of SC2 and SC4 carried to the Phase 26 go-live by planning ruling D-14, not gaps)
**Re-verification:** No, initial verification

Checked against the code, not the SUMMARY files. I read the tier table, the reader, the server wrapper, the schema and migration, the deletion batch, the picker and its dialog wiring, the move script's header and the check script diff. I grepped every caller and ran the focused unit files and a full type check myself.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Every shaper sees the live site exactly as before (free boards public; hand-marked accounts keep logo, private boards, Pro files) | VERIFIED | `lib/entitlements/reader.ts` `todayAnswer()` (switch off): only a live `high` grant turns on `TODAY_PRO_FEATURES` (private-boards, private-by-default, branding, long-sheet, step-export, dxf-export, shop-logo); everything else open, `savedBoards: null`, `privateBoards: 0` for free. `switchIsOn` is true only for exactly `"1"` and never on `VERCEL_ENV=preview`. `app/design/actions.ts` makes a new board or copy public exactly when `!has("private-by-default")`, so a free account is public and a record on `high` is private, as today. `reader.test.ts` has a row per case (no record, high no end, ended yesterday, ends this instant, low, "pro", "HIGH", empty, null tier, invalid date), switch on and off. Both Playwright configs pin `SHAPER_TIERS_LIVE: "0"`. |
| 2 | A hand-set `{"plan":"pro"}` turns nothing on; the marked accounts are held in the app's own record; the founder reads the count back | VERIFIED (dev); production half carried to Phase 26 | `entitlementsFor` takes only `record, switchOn, view, now`, so no claim or metadata can enter. `lib/premium.ts` and its test are gone (`ls` confirms). No non-test file in `app/ components/ lib/ scripts/` references `isPremium`/`lib/premium`; the only `sessionClaims` uses (`app/page.tsx`, `app/actions/shop.ts`, `lib/shop-server.ts`) hand the claims to `isFounderClaims` alone. `scripts/move-hand-marks.ts` (re-runnable, `--check`, `--production`, `--remove-unmarked`, counts only) is the one importer of `hand-mark.ts`. Development proof (25-02-SUMMARY): run twice, the second moved 0; `--check` read `2 of 2`, 0 missing, exit 0. The two development rows are both the site owner's own, so the hand-mark-source path is proven by the tested pure plan with made-up rows, not by a real marked account (the development instance had none). |
| 3 | Moving a feature or a count is a one-line change in one table; every server check asks one reader; a test fails if anything still reads the old mark | VERIFIED | `lib/entitlements/tier-table.ts`: `FEATURES` (one word per feature) and `LIMITS` (3/25/100, 0/5/100 private), imports nothing. `lib/entitlements-server.ts` is the one server door (`resolveEntitlements`, `requireEntitlements`, `ownerEntitlements`, `standInEntitlements`). Callers I grepped: `app/design/actions.ts` (first save, duplicate, make private/public), `app/actions/account.ts` (import), `app/actions/brand.ts` (three saves), `lib/brand-server.ts`, `lib/community-server.ts`, `lib/shop-logo-server.ts`. The page's Pro files, rack, name prompt, 3D screen and export preview each ask `useEntitlements().has(<feature>)` from one handoff. `old-mark.test.ts` walks every code file on each run, bans the mark's shapes, restricts claims use to `isFounderClaims`, and confines `hand-mark.ts` importers to two files, with invented offenders. `server-trust.test.ts` and `purity.test.ts` back it. The Pro files are still built in the browser and gated by the handoff here; building them on the server is Phase 26 (SRV-01) and is outside this phase. |
| 4 | The account record went into production by the founder's hand before the code, and was read back; deleting an account deletes its record | VERIFIED (dev + deletion); production half carried to Phase 26 | `drizzle/0021_account_entitlements.sql` is one additive `CREATE TABLE` (six columns, text primary key); schema, journal and snapshot are present. `lib/db/account-deletion.ts` adds `account_entitlements` as the fifth batched delete, and the schema-scan test enforces it. Development: 0021 applied, read back `6 of 6 columns, primary key present`, `migrations recorded: 22`, repeated with no change (25-01 addendum). `scripts/check-preference-columns.ts` reads the new table and key (line 7, exit 1 when missing). `25-GO-LIVE-CHECKLIST.md` puts the order as check, migrate, check, move, read back, re-run immediately before the push, delete the file, then push. That matches CLAUDE.md § Database and D-12/D-14. Nothing was run on production and nothing was pushed, as ruled. |
| 5 | A switch keeps every new lock and limit off on the live site until go-live; on his machine he can try Free, low, high | VERIFIED | `SHAPER_TIERS_LIVE` is a server-only setting (exactly `"1"`, forced off on Preview, unset means off). The picker (`components/tier-picker.tsx`, five choices with My own account first, D-18) loads only behind a literal `process.env.NODE_ENV !== "production"` lazy import in `app-settings-dialog.tsx` and only when the server hands down `picker !== null`. The cookie is read only when `tierViewEnabled` (non-production and `SHAPER_TIER_PICKER === "1"`) and `entitlements-server.ts` imports no database writer. `e2e/prod/tier-picker.spec.ts` checks no row, no effect from the cookie, and a `.next/static` scan; earlier recorded run: 65 passed, 0 failed. The founder tried the picker on his machine and approved it (25-06 addendum). |

**Score:** 5/5 truths verified, 0 behavior-unverified.

Behavior-dependent truths (a failed read stores nothing; an ended grant reads as free; an unreadable record never publishes a board) have behavioral tests that exercise them, not presence alone. Examples are the `unreadable` refusal tests on first save, duplicate, import and Make private, `entitlementsOrThrow`, and the reader's grant-end rows. I ran them (below).

### Requirements Coverage

| Requirement | Source plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| TIER-07 | 25-01, 25-05 (`requirements: [TIER-07, SRV-02]` in both) | One tier table decides every lock, limit and the pricing page; moving a feature is a one-line change | SATISFIED | `lib/entitlements/tier-table.ts` and `tier-table.test.ts` (six counts pinned; low-tier new boards public, D-16). The pricing page itself is Phase 27 and the limits' enforcement Phase 28; the table they read exists with their numbers. |
| SRV-02 | 25-01 to 25-08 | Every server check reads one entitlements reader; the hand-set `{"plan":"pro"}` mark is retired | SATISFIED | All callers grepped above; `lib/premium.ts` deleted; `old-mark.test.ts`, `server-trust.test.ts`, `purity.test.ts`. |

Both IDs in the plan frontmatter appear in REQUIREMENTS.md (lines 24 and 35; the traceability table maps both to Phase 25). No other requirement is mapped to Phase 25, so there are no orphans. REQUIREMENTS.md still shows both as `Pending` and unchecked; the orchestrator should tick them at phase close.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lib/entitlements/tier-table.ts` | Pure table, features and limits | VERIFIED | 104 lines, imports nothing; 12 features, 3 tiers, `TODAY_PRO_FEATURES`, grant allow-lists |
| `lib/entitlements/reader.ts` | Pure reader, four inputs | VERIFIED | Imports only the table; switch, view and handoff helpers |
| `lib/entitlements-server.ts` | The one server wrapper | VERIFIED | `requireEntitlements` throws on an unreadable record; cached per request |
| `drizzle/0021_account_entitlements.sql` + schema + journal/snapshot | Additive table | VERIFIED | Matches the six columns in `lib/db/schema.ts` |
| `lib/db/account-deletion.ts` | Record deleted with the account | VERIFIED | Fifth statement in the batch |
| `scripts/move-hand-marks.ts` + `lib/entitlements/move-plan.ts` | Founder's re-runnable move with `--check` | VERIFIED | Counts only; review fixes WR-01 to WR-03 and IN-02 in place |
| `components/entitlements-provider.tsx` + `components/tier-picker.tsx` | Page handoff, dev picker | VERIFIED | Wired in `app/layout.tsx` and `app-settings-dialog.tsx` |
| `e2e/prod/tier-picker.spec.ts`, `e2e/tier-picker.spec.ts`, `e2e/helpers/tier.ts` | Browser proofs | VERIFIED | Present; run results as recorded |
| `25-GO-LIVE-CHECKLIST.md` | Founder's Phase 26 steps | VERIFIED | Order and commands consistent with the check script's lines and the move script's flags |
| `lib/premium.ts` | Must be absent | VERIFIED | Not found |

### Key Link Verification

| From | To | Status | Details |
|------|----|--------|---------|
| `app/layout.tsx` | `resolveEntitlementsHandoff` then `EntitlementsProvider` | WIRED | Joins the layout's `Promise.all` |
| Server actions (save, duplicate, make private, import, brand x3) | `requireEntitlements()` | WIRED | Before any write; a failed read throws `TIER_UNREADABLE_MESSAGE` (review WR-04 fixed) |
| Shop logo | `ownerEntitlements(record)` over a left join on `account_entitlements` | WIRED | No `clerkClient` in `lib/shop-logo-server.ts` or `lib/db/shop-logo-queries.ts` |
| Dialog | `TierPicker` | WIRED, dev-only | Literal `NODE_ENV` guard, lazy import |
| Clerk `user.deleted` | `accountDeletionStatements` | WIRED | Includes the new record |

### Data-Flow Trace (Level 4)

The tier flows from `account_entitlements` through `readAccountEntitlement` and `entitlementsFor` to the handoff and the actions. It is not a static value. A signed-out visitor never reaches the database; the brand stand-in is the only pretend record, and it is test-server-only.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Tier table, reader, server trust, old-mark ban, purity, move plan and script source, deletion, Shop logo, brand, provider, webhook, founder | `npx vitest run lib/entitlements lib/entitlements-server.test.ts lib/db/account-deletion.test.ts lib/shop-logo-server.test.ts lib/brand components/entitlements-provider-source.test.ts lib/clerk-webhook-route.test.ts lib/founder.test.ts` | 22 files, 826 tests passed | PASS |
| Type check | `npx tsc --noEmit` | exit 0, no output | PASS |
| `package.json` / `package-lock.json` unchanged since `fe7d608d` | `git diff --stat fe7d608d..HEAD -- package.json package-lock.json` | empty | PASS |

Already established and cited, not redone: full unit suite 362 files / 18,249 tests green after the review fixes; 25-REVIEW.md with WR-01 to WR-04 fixed (25-REVIEW-FIX.md, 6 of 6); 25-SECURITY.md 49 threats, 0 open; full browser suite with 17 iPhone-only failures that fail the same on the pre-phase commit `fe7d608d`, not a Phase 25 gap.

### Probe Execution

No probes were declared by the plans. Step skipped.

### Anti-Patterns Found

Scanned the phase's new code files. No `TBD`/`FIXME`/`XXX` in `lib/entitlements*`, the picker, the provider, the move script or the new specs. No stubs: the one empty-shaped default (`has: () => false` in the provider outside any provider) is intentional and documented, and the real provider always wraps the layout.

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| (none) | | | |

### Requirements, Prohibitions and Scope Notes (SPEC)

The SPEC's 14 prohibitions each name a proving test. I confirmed the ones with the most weight: no reader of the old mark (`old-mark.test.ts`), no client input as a tier (reader signature, `server-trust.test.ts`), switch defaults off and never on in Preview (`switchIsOn`), failed read never publishes (`requireEntitlements`), picker never writes the record and never exists in production (import scan, prod spec), no new package (empty diff), `role: "founder"` readers untouched.

### Human Verification Required

None open for this phase. The picker's look and use was already approved by the founder (25-06 addendum).

### Carried to Phase 26 (not gaps, by D-14)

1. **SC2 production half.** Run the move on production and read the count back (checklist steps 4 to 6).
2. **SC4 production half.** Migrate production to 0021 by hand and read it back before the deploy (checklist steps 1 to 3).
3. **The production-build browser specs** are being re-run by the orchestrator after the review fixes. The recorded earlier result (65 passed, 0 failed) is the evidence used here. If the re-run fails, treat it as a regression against SC5, not a new truth.
4. Phase 32 and Phase 29/30 notes on the move script, already written into the checklist.

Non-blocking notes from review that remain by ruling: IN-01 (Phase 27), IN-03 (Phase 29), IN-04 and IN-05 (Phases 27 and 28). SECURITY AR-25-03 (a refused save when the tier cannot be read) is an accepted risk, deliberately safe-failing.

## Gaps Summary

No gaps. The phase goal is met in the codebase. One tier table and one reader decide every check. The old Pro mark is read by nothing but the founder's move script. The go-live switch defaults off, is forced off on Preview, and leaves today's site unchanged, with the dev-only picker proven absent from a production build. The production steps are written in a safe order in the checklist for the Phase 26 go-live.

---

_Verified: 2026-12-22_
_Verifier: Claude (gsd-verifier)_
