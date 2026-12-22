# Phase 25: One Tier Table Behind Every Check — SPEC

**Written:** 2026-12-21 (planning, from ROADMAP § Phase 25, REQUIREMENTS.md and 25-CONTEXT.md D-01..D-17)
**Requirements:** TIER-07, SRV-02

## Requirements

- **TIER-07:** One tier table decides every lock, every limit and the pricing page, so moving a feature between tiers is a one-line change. (D-16: low tier's new boards start public.)
- **SRV-02:** Every server check reads one entitlements reader; the founder's hand-set `{"plan":"pro"}` mark is retired so it is no longer a way around billing. (D-01..D-15, D-17.)

## Acceptance (the ROADMAP's five success criteria)

1. Every shaper sees the live site exactly as before: a free shaper's boards are public, and the accounts the founder marked Pro keep their logo, private boards and Pro files.
2. Setting `{"plan":"pro"}` on an account by hand in Clerk no longer turns anything on; the accounts that carried it are held in the app's own account record instead, and the founder reads their count back after the backfill. *(Planning note 2026-12-21, D-14: the backfill and its read-back on production run at the Phase 26 go-live; in this phase they are proven against the development branch.)*
3. Moving a feature between tiers, or changing a tier's board count, is a one-line change in one tier table, and every server check — saving, making a board private, branding, the Shop logo, the Pro files — asks one reader; a test fails if anything still reads the old mark.
4. The new account record went into production by the founder's hand before the code that uses it, and was read back; deleting an account deletes its record too. *(Planning note 2026-12-21, D-14: the production half happens at the Phase 26 go-live, in the D-12 order; this phase migrates the development branch and writes the founder's checklist.)*
5. A switch keeps every new lock and limit off on the live site until go-live, while on his own machine the founder can try the app as Free, the low tier or the high tier.

## Out of scope

Tier names and the pricing page (27), locks drawn in the page (27), Pro files built on the server (26), the board limits themselves (28), checkout and the Stripe webhook (29), the founders' reward (30), the free-accounts tool (29–31), clearing the old Clerk marks (32).

## Edge Coverage

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Signed-out visitor | SRV-02 | resolved | Reader never touches the DB when signed out; free-today answer; reader unit row "none/off" and the browser suite (fake DB) both prove it |
| Free account, no record row | SRV-02 | resolved | `record: null` ⇒ free; switch off ⇒ every new-lock feature `true`, no limit (§ C table) |
| Hand-marked account (record high, no end) | SRV-02 | resolved | § C table rows 2 and 8 |
| Site owner's own account | SRV-02 | resolved | `grant_source = 'site-owner'`; `role: "founder"` mark untouched (A1) |
| Record with a past `grant_ends_at` | SRV-02 | resolved | Reader treats as free; table row 3 |
| Record with unknown tier text | SRV-02 | resolved | Allow-list ⇒ free; table row 5 |
| Failed record read | SRV-02 | resolved | `unreadable`; saves refuse, display falls back (T4 test) |
| Table missing (Preview of this branch before the migration) | SRV-02 | resolved | Same as failed read; D-12 order prevents it on production |
| Switch unset / malformed / `"true"` | SRV-02 | resolved | Exactly `"1"`; unit rows |
| `VERCEL_ENV=preview` with the switch on | SRV-02 | resolved | Forced off; pure function test |
| Picker on, signed in vs signed out | SRV-02 (D-07) | resolved | Cookie seam works both; e2e dev spec |
| Picker in a production build | SRV-02 (D-05) | resolved | `e2e/prod/tier-picker.spec.ts` + `.next/static` scan |
| Dev `.env.local` carries switch on while the e2e suite runs | SRV-02 | resolved | Both Playwright configs pin `SHAPER_TIERS_LIVE: "0"`; Wave-0 confirmation of precedence (A3) |
| Mark set in Clerk after the move, before the deploy | SRV-02 | resolved | Re-run move + `--check` right before the push (§ I step 6) |
| Mark removed in Clerk after the move | SRV-02 | resolved | D-15: a normal run never removes; `--remove-unmarked` deletes only hand-mark rows whose mark is gone and prints a count; `--check` counts them without failing |
| Move script run twice / concurrently | SRV-02 | resolved | `ON CONFLICT DO NOTHING`; planner test |
| A later phase's row for the same account | SRV-02 | resolved | Disjoint columns + never overwrite |
| Duplicate users from paging while a sign-up lands | SRV-02 | resolved | Ordered `+created_at`, de-dupe by id |
| Account deleted | SRV-02 | resolved | Fifth statement in the batch; schema-scan test |
| Delete my account then Clerk's `user.deleted` (both run) | SRV-02 | resolved | Second run finds nothing (existing case 14 extended) |
| A stale layout handoff after a client navigation | SRV-02 | resolved | Server checks re-read; handoff only draws; Phase 27 may `router.refresh()` |
| Low tier's default for new boards | TIER-07 | resolved | D-16: public; `private-by-default` is the high tier only; tier-table unit row |
| Reader asked for an account that is not the viewer (Shop logo) | SRV-02 | resolved | `view: null` — picker never applies to other accounts |

## Prohibitions

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| No code path may read the old `{"plan":"pro"}` mark except the founder-run move script | SRV-02 | resolved | `lib/entitlements/old-mark.test.ts` (scan + invented offenders + importer confinement + `lib/premium.ts` absent) |
| The reader must NOT accept claims, metadata, a cookie value or any client input as a tier | SRV-02 | resolved | Signature has only record, switch, view, now; purity test; runtime test (claim + no record ⇒ free) |
| The switch must NOT default on, nor be on in Preview | SRV-02 | resolved | `switchIsOn` unit rows; Production/Preview left unset (founder) |
| The switch-off site must NOT lock or limit anything new | SRV-02 | resolved | § C table "none/off ⇒ five new-lock features true, no limit"; the 16 stand-in e2e specs unchanged |
| The picker must NOT write the account record or exist in a production build | SRV-02 | resolved | No `db` import in the seam (scan); `e2e/prod/tier-picker.spec.ts` incl. bundle scan |
| A failed tier read must NOT publish a board (never "free ⇒ public") | SRV-02 | resolved | `unreadable` refusal tests on first save, duplicate, import, Make private |
| The move script must NOT print an account id, name, email, key or connection string | SRV-02 | resolved | Counts-only output tests; source scan of the script; fixed-sentence failures |
| The move script must NOT overwrite or delete any existing record row | SRV-02 | resolved | `onConflictDoNothing` only; no `delete`/`update` in the script (scan); planner tests |
| No server check may trust a tier/premium value sent by the browser | SRV-02 | resolved | Server actions take no such parameter (scan of `app/**/actions` parameter lists) |
| The tier must NOT be written into Clerk metadata by the app | SRV-02 | resolved | Existing `components/brand/brand-source.test.ts` metadata-write ban stays untouched and green |
| The `role: "founder"` mark and its readers must NOT change | SRV-02 | resolved | `lib/founder.test.ts`, `lib/shop/shop-hidden-read.test.ts`, `lib/shop/unhide-action.test.ts` unchanged |
| The Shop logo read must NOT call Clerk | SRV-02 | resolved | `lib/shop-logo-server.test.ts` asserts no `clerkClient` call |
| No new package may be added | SRV-02 | resolved | `package.json` diff empty in the plan's verification |
| The tier table/reader must NOT import React, a database, Clerk or `lib/billing/` | TIER-07 | resolved | `purity.test.ts` (`importsOf(...)` = `[]`) |

