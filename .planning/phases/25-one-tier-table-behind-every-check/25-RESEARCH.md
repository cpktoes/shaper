# Phase 25: One Tier Table Behind Every Check - Research

**Researched:** 2026-12-21
**Domain:** Entitlements (one pure tier table + one reader), a new additive Neon table, a founder-run move script, a dev-only tier picker, behind a go-live switch. A MONEY phase: a wrong read is either a free back door around billing or a paying shaper locked out.
**Confidence:** HIGH on what the code does today (every gate below was read this session); MEDIUM on the recommended read path's cost (no database was touched, by rule); MEDIUM on three env-file behaviours marked ASSUMED in the log.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**The go-live switch**
- **D-01:** **The switch is a Vercel environment setting**, set separately for Production, Preview and Development. Turning it on at go-live is one deliberate step plus a redeploy (about 2 minutes), at the same moment Stripe's live keys go in (Phase 32). Vercel's Instant Rollback undoes it. It costs no database read on any page. The founder sets it in Vercel himself. Agents never read, print or name an env file (CLAUDE.md § Database). **An unset value means off**, so the live site is safe by default. The variable's name is the planner's call. — **Reversibility:** reversible — one setting.
- **D-02:** **Preview links behave exactly like the live site**: the switch is off there. Previews read the real shapers' production database, so no tier may be tried on them. The founder tries tiers on his own machine instead (D-05..D-07).
- **D-03:** **On the founder's own machine the switch is on by default.** His Development setting turns it on, so the dev server behaves the way the live site will after go-live while Phases 27 and 28 build the locks and limits. He can turn it off, or use the picker's "As the live site is today" choice (D-06).
- **D-04:** **"Switch off" means exactly today's site.** Everything free today stays free for everyone, with no new lock and no new limit. An account whose record holds the high tier (the hand-marked accounts, D-08) gets exactly today's Pro bundle: logo and branding, private boards, the Pro files, the Shop logo. Every other account is today's free account: new boards public, no board count. Success criterion 1 is this decision. The browser and e2e suites that prove today's behaviour must stay green with the switch off.

**Trying the tiers at home**
- **D-05:** **A tier picker in App Default Settings**, shown only by the dev server: a "See the app as" row in the gear menu on a computer and the ☰ menu on a phone. It is dead in a production build, and an `e2e/prod/` spec proves it can never appear on the live site, the way the brand, Shop and rack stand-ins are proven dead today (`lib/brand/brand-stand-in.ts`, `e2e/prod/brand-stand-in.spec.ts`).
- **D-06:** **Four choices: Free / Low tier / High tier / As the live site is today.** The fourth shows the switch-off behaviour (D-04) without touching the Vercel setting, so the founder can check that nothing leaked out from behind the switch. The tier labels use the stand-in names until Phase 27 names the tiers.
- **D-07:** **The picker works signed in and signed out**, including on his phone over Wi-Fi against the dev server. Signed in to his development account, the picked tier overrides that account's real tier, so the server checks (saving, making a board private, branding) follow the picked tier. Signed out, it shows what a visitor meets at each tier. It never writes to the account record: it is a view, not a grant.

**The hand-marked accounts**
- **D-08:** **Hand-marked accounts are held on the high tier with no end date.** They keep exactly what they have today. What they get after go-live, as founders (REQUIREMENTS.md header: "hand-marked Pro accounts treated as founders"), is settled in Phase 30, not here. The record says where a grant came from (moved from a hand mark), so Phase 30 can tell these accounts apart.
- **D-09:** **The old `{"plan":"pro"}` mark is left in Clerk until go-live, and the app stops reading it.** A test proves that no code path reads it (success criterion 3). The leftover mark is the record of who was marked, so the move can be re-run if anything goes wrong. It is cleared at go-live (a Phase 32 step).
- **D-10:** **The founder's own account gets the high tier for good**, with no end date, in the record. His existing `{"role":"founder"}` mark (the one that can Unhide Shop boards, `lib/founder.ts`) is untouched and stays separate from tiers. At the Phase 32 smoke test he can still buy a plan with his own card.
- **D-11:** **Until go-live, a new Pro account is made by setting the Clerk mark and re-running the move script.** The script is re-runnable: running it twice changes nothing, and a mark set later is copied in on the next run. The mark alone still turns nothing on, so it is no back door. A proper way to grant and take back free accounts is the "Free accounts" to-do (Phases 29–31).

**The move into the record (order and proof)**
- **D-12:** **The live order is migrate, move, read back, then deploy.** (1) The founder adds the new table to production by hand and reads its columns back. (2) He runs the move script and reads back the count of moved accounts. (3) Only then does the code that ignores the old mark ship. This way no hand-marked account loses Pro for even a minute. It is the CLAUDE.md "additive changes migrate production first" rule plus a backfill before the deploy. The founder runs every production step from a connection-details file he writes by hand (CLAUDE.md § Database), and agents never type those commands or name the file. The move script needs Clerk's production secret too; how he supplies it follows the same file rule. — **Reversibility:** one-way — the table is a production migration (additive, but every later phase reads its shape).
- **D-13:** **The move script prints counts only, never names, emails or account ids** (the house rule of `scripts/export-saved-boards.ts`). It has a `--check` mode that reads every moved account back against the Clerk marks and reports any mismatch as a count, modelled on `scripts/seed-blanks.ts --check`. The founder reads that count back, as success criterion 2 asks.

### Claude's Discretion
- **How the reader learns the tier on each request.** Billing is Stripe directly (REQUIREMENTS.md), not Clerk Billing, so there is no Clerk plan claim. The research (`ARCHITECTURE.md` §2.2, `SUMMARY.md`'s rail table) suggests either a read of the new record or a small mark that the app alone writes into Clerk metadata, so the token carries it with no network call. Research picks one and measures the cost. **Constraint:** the account record in our database is the source of truth. Anything copied into the token is written only by the app, and is never something the founder sets by hand as a grant, so success criterion 2 holds. Other accounts' tiers (the Shop logo) come from the record, which removes today's per-preview Clerk call (`lib/shop-logo-server.ts`).
- The table's name and columns beyond what D-08..D-11 need. Leave room for Phase 29's billing fields and Phase 30's founder fields, but don't build them. The research sketch is `account_entitlements` (migration 0021) in `ARCHITECTURE.md` §2.4. Planning-time trim is expected.
- The switch variable's name, the picker's cookie or storage, and how the e2e suite sets tiers: extend the existing stand-in pattern, or replace the brand stand-in with the picker's mechanism.
- Whether `isPremiumClaims` survives as a one-phase shim while callers move, or is deleted in this phase. Either way it is gone by the end of the phase, and the success-criterion-3 test guards it.
- Feature ids and the shape of the tier table, kept as pure code under `lib/` with Vitest tests (Rule 1 style: no React, database or Clerk imports in the table or reader).

### Deferred Ideas (OUT OF SCOPE)
- Clearing the old `{"plan":"pro"}` marks from Clerk: a go-live step (Phase 32), per D-09.
- What the hand-marked accounts get after go-live: Phase 30 (founders).
- A tool to grant and take back free accounts, and discount codes: the "Free accounts" to-do (Phases 29–31).
- Reviewed to-dos not folded: change-of-plan billing (29), founders' portal choices (30), free accounts and discount codes (29–31), California re-test (January), safeguards before the live Stripe catalogue run (32), switching off the hand-made live Stripe product (32).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TIER-07 | One tier table decides every lock, every limit and the pricing page, so moving a feature between tiers is a one-line change | § D: `FEATURES` map (feature → lowest tier that has it) + `LIMITS` per tier in one pure file; the 3 / 25 / 100 and none / 5 / 100 numbers pinned by a test; the switch-off bundle as a second small table |
| SRV-02 | Every server check reads one entitlements reader; the founder's hand-set `{"plan":"pro"}` mark is retired so it is no longer a way around billing | § A (every read, with file:line), § B (reader reads the account record, never the token), § D (the old-mark source scan), § E/F (record + move script), § I (live order) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- **GSD workflow only**: file edits start from a GSD command (`/gsd-execute-phase` for this phase). Explain every change in plain English (shapers, not developers). [CITED: .claude/CLAUDE.md "GSD Workflow Enforcement"; CLAUDE.md "Users are shapers and surfers, not developers"]
- **Rule 1**: formulas live in `lib/geometry/`; this phase has none. The tier table and reader follow the same *spirit* (pure, no React / browser / database / Clerk imports, every exported function tested), as `lib/premium.ts` does today.
- **Database order (§ Database)**: an additive table migrates production BEFORE the code that uses it ships; the founder runs every production step from a hand-written file; "Agents never type any of these, never read or name the file, and never push"; the read-back is the proof (column check names every column; `drizzle migrations recorded:` count rises by one). `.env.production*` files must not sit in the folder (Next reads them in local production builds).
- **Never read, print, list or name any `.env*` file.** Neon HTTP driver: no transactions, only `db.batch` (`lib/db/client.ts`).
- **Next.js is 16** (`next@16.3.6`, `package.json`): read `node_modules/next/dist/docs/` before stating how something works (done below for env variables and `React.cache`).
- **Vitest only sees `lib/**/*.test.ts` and `components/**/*.test.ts`** — [VERIFIED: vitest.config.ts] `include: ["lib/**/*.test.ts", "components/**/*.test.ts"]`. A test under `scripts/`, `app/` or a `.tsx` test never runs. Every pure helper the scripts need must live under `lib/`.
- **Three screen switches** (CLAUDE.md "Layout"): the picker's row must not conflate them — it is a plain dialog group, no layout rule of its own; a touch pointer gets 44-dot targets via the `coarse` variant like its neighbours.
- Browser suite: signed out, fake Clerk keys, own dev server on port 3100; `npm run build` from the main checkout. Facts for the e2e plan in § H.
- Money phases use the Fable planner/executors/reviewer/security auditor (memory `shaper-model-use-policy`) — an orchestrator concern, noted for the planner.

## Summary

Today "Pro" is one boolean read from a Clerk public-metadata mark carried in the session token: `isPremiumClaims(claims)` returns true only when `claims.metadata.plan === "pro"` [VERIFIED: lib/premium.ts:13,16-21]. It is read in **eight server places** (three board-visibility decisions, the import loop, three brand writes via one helper, the brand handoff, the community handoff, and the Shop logo owner check that makes a Clerk Backend call per preview), plus four dev stand-in branches that fake the same answer, and it reaches the browser as `useBrand().premium` / `useBrand().proFiles` plus the community handoff's `premium`. A full list with file:line is in § A. ARCHITECTURE.md §3's table is still accurate for lines, but it misses the stand-in branches, `lib/shop/shop-logo.ts`'s pure `ownerIsPremium`, and the client reads in `board-name-prompt.tsx`, `rack-config.ts` and `display-name-*`; and CONTEXT's list names `design-store.tsx` as a reader when it only mentions premium in comments [VERIFIED: grep, § A].

**Recommendation for the open choice (B): read the new account record on the server, memoised per request with `React.cache()`; do not write a mark into Clerk metadata.** Reasons, measured: a signed-in shaper's root layout already makes **7 parallel Neon reads on every full page load** (8 for a Pro account) [VERIFIED: § B count], so one more primary-key lookup beside them adds one HTTP call and no extra wait; a gated server action already makes 2–5 database calls; the app-written-mark option needs a Clerk write on every tier change (a second source of truth and a Phase 29 drift risk), the token is up to 60 s stale (Clerk refreshes every 60 s [CITED: clerk.com/docs/guides/sessions/customize-session-tokens]) which fights BILL-03 "within seconds", Clerk public metadata is hand-editable in the dashboard (the founder does exactly that today [VERIFIED: lib/premium.ts:4]) so a plain mark can never be a grant, and an existing test (`components/brand/brand-source.test.ts`) bans every metadata write under `app/`, `lib/`, `components/`. The one honest cost of the record read is a new failure mode (the read can fail) — § B and § Pitfalls say it must fail *closed on public-ness* (refuse the save), never default to "free, so public".

**The switch: `SHAPER_TIERS_LIVE`, server-only, exactly `"1"` = on, unset = off** (C). A server variable is read at request time on dynamic routes (the root layout is dynamic: it reads cookies and `auth()`), so a redeploy-free flip is not needed and no `NEXT_PUBLIC_` inlining is wanted; the client learns the answer through the layout handoff. Two findings the plan must carry: (1) **D-03 collides with the browser suite** — `next dev` and `next start` both load `.env.local` (pulled from Vercel Development, where the switch will be on), so `playwright.config.ts` must pin the switch off in `webServer.env`, and `playwright.prod.config.ts` (which *drops* the env block) must pin it too; (2) the new account table is **`account_entitlements`** (migration `0021`), holding only a *grant* (`grant_tier`, `grant_source`, `grant_ends_at`) so Phase 29's billing columns and Phase 30's founding columns can be added later as separate, disjoint additive columns — which is also what makes "never overwrite a row a later phase wrote" true by construction.

**Primary recommendation:** Build `lib/entitlements/` (pure table + pure reader + pure move planner + old-mark scan test), a server wrapper that reads `account_entitlements` once per request, an `EntitlementsProvider` handoff that replaces `useBrand().premium/proFiles` and the community handoff's `premium`, one dev-only `shaper-tier-view` cookie seam that also absorbs the three existing stand-in cookies, `scripts/move-hand-marks.ts` (counts only, `--check`, never deletes, `ON CONFLICT DO NOTHING`), and delete `lib/premium.ts` in the last wave with the source-scan test landing in the same wave.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Tier table (features, limits) | Pure library (`lib/entitlements/`) | — | Imported by server, tests and (as data) the handoff; no Clerk/DB/React (Rule 1 spirit) |
| "What may this account do right now" (the reader) | Pure library | API / Backend wrapper gathers inputs | Pure function of (record, switch, picker view, clock); the wrapper only fetches |
| Account record (tier of every account) | Database (`account_entitlements`) | — | Source of truth; read per request; written only by the move script now, billing later |
| Every enforcing check (save public/private, brand write, import, Make private) | API / Backend (Server Actions) | — | Browser value is never trusted by a server check |
| Shop logo owner check | API / Backend + Database (join) | — | Owner's tier comes from the record in the same query that finds the owner; the Clerk call goes away |
| Locks and upsell drawing | Browser (display only) | Frontend Server (layout handoff) | Fed by the handoff; a courtesy that the server repeats |
| Go-live switch | Frontend Server / Backend (server env) | — | Server-only variable read at request time; handed to the browser as data |
| Dev tier picker | Browser (UI + cookie) | Backend (cookie read, dev only) | A view, never a grant; dead in a production build |
| Move script | Local CLI run by the founder | Clerk Backend API + Database | Reads Clerk marks once, writes the record; counts only |
| Account deletion of the record | Database (`db.batch`) | Clerk webhook / Your data action | A new per-account table must join the existing batch |

## Standard Stack

### Core (all already installed; no new package)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| drizzle-orm | 0.45.2 | Schema + queries for `account_entitlements` | [VERIFIED: `npx drizzle-kit --version` → "drizzle-orm: v0.45.2"; package.json `"drizzle-orm": "^0.45.2"`] already the app's ORM |
| @neondatabase/serverless | ^1.1.0 | HTTP driver (no transactions, `db.batch` only) | [VERIFIED: package.json line 27; lib/db/client.ts] |
| @clerk/nextjs | ^7.8.2 | `auth()` (server), and — for the script — `createClerkClient` | [VERIFIED: node_modules/@clerk/nextjs/dist/types/server/index.d.ts:5] `export { verifyToken, createClerkClient } from '@clerk/backend';` — `@clerk/backend` itself is only transitive (not in package.json), so the script imports from `@clerk/nextjs/server` |
| react | 19.2.8 | `cache()` per-request memo | [VERIFIED: package.json; already used at lib/shop-logo-server.ts:26,98] |
| next | 16.3.6 | Dynamic layout, `cookies()`, server env | [VERIFIED: package.json] |
| vitest | ^4.1.11 | Unit tests | [VERIFIED: package.json; `npx vitest run` printed "RUN v4.1.11"] |
| tsx | ^4.23.12 | Run the script | [VERIFIED: `npx --no-install tsx --version` → v4.23.12] |
| @playwright/test | ^1.63.0 | e2e specs | [VERIFIED: package.json] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Record read per request | App-written signed/plain mark in Clerk metadata | See § B: second source of truth, ≤60 s stale, hand-editable, an existing test forbids metadata writes, needs an HMAC to be safe (hand-rolled crypto). Rejected for this phase. |
| `NEXT_PUBLIC_` switch | Server variable + handoff | Inlined at build time and frozen until rebuild [CITED: node_modules/next/dist/docs/01-app/02-guides/environment-variables.md:166] — wrong for a switch the founder flips with a redeploy at go-live *and* wants testable per deployment |
| Pre-building Phase 29/30 columns | Add them later, additive | Later phases each ship a founder-run production migration anyway; guessing their shape now risks a wrong column in production for good (D-12 "one-way") |

**Installation:** none. **Version verification:** versions above were read from `package.json`/node_modules and CLI output this session (2026-12-21).

## Package Legitimacy Audit

No external package is added by this phase, so the audit is empty by construction.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none added) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none
Note for the planner: do NOT add `@clerk/backend` or `svix`-style packages for the script — `createClerkClient` is already reachable through `@clerk/nextjs/server` (a direct dependency); the import works under `tsx` outside Next [VERIFIED: scratch run, `typeof createClerkClient` → `function`, `users.getUserList` → `function`].

## Architecture Patterns

### System Architecture Diagram

```
                        ┌──────────── founder's machine, by hand (CLAUDE.md § Database) ────────────┐
 Clerk (publicMetadata:  │ scripts/move-hand-marks.ts  [--check] [--production]                       │
  plan:"pro" / role:     │   reads marks via getUserList ──► lib/entitlements/move-plan.ts (PURE)     │
  "founder", hand-set)───┼──►  planMove(users, rows) ──► INSERT … ON CONFLICT DO NOTHING (db.batch)   │
                         └───────────────────────────────────────────┬────────────────────────────────┘
                                                                     ▼
                                              Neon: account_entitlements (grant_tier, grant_source, grant_ends_at)
                                                                     │  ONE primary-key read per request (React cache)
 Vercel env  SHAPER_TIERS_LIVE ("1" = on)  ─┐                        ▼
 Vercel env  VERCEL_ENV (preview ⇒ off)    ─┤     lib/entitlements-server.ts  resolveEntitlements()
 cookie shaper-tier-view  (dev only) ───────┼──►   inputs: auth() userId · record · switch · dev view · now
 old stand-in cookies (dev/e2e only) ───────┘                        │
                                                                     ▼
                                        lib/entitlements/reader.ts  entitlementsFor(...)  (PURE)
                                              ▲ tier table (lib/entitlements/tier-table.ts, PURE)
                                              │ switch-off bundle (today's Pro / today's free)
                          ┌───────────────────┼────────────────────────────────────────────┐
                          ▼                   ▼                                            ▼
   Server Actions (decide):            Layout handoff (display):                  Shop logo (other account):
   saveModel · duplicateModel ·        resolveEntitlementsHandoff() in            owner query LEFT JOIN
   setModelPublic · importMyDesigns ·  app/layout.tsx Promise.all →               account_entitlements →
   saveBrand* · brand handoff          EntitlementsProvider → useEntitlements()   reader(owner record) → has("shop-logo")
```

Picker path: gear / ☰ → App Default Settings → "See the app as" → client writes cookie `shaper-tier-view` → `router.refresh()` → the same wrapper reads it (dev only) and overrides the reader's tier. It never writes the record.

### Recommended Project Structure
```
lib/entitlements/
├── tier-table.ts        # TIER_IDS, FEATURE_IDS, FEATURES (min tier), LIMITS, TODAY_PRO_FEATURES — PURE
├── reader.ts            # entitlementsFor(), switchIsOn(), tierViewEnabled(), tierViewChoice(), toHandoff() — PURE
├── move-plan.ts         # planMove(), summariseCheck() — PURE (the script's brain, so Vitest can see it)
├── hand-mark.ts         # the ONE file that may read the old mark (script-only); allow-listed in the scan test
├── *.test.ts            # table pins, switch-off table, reader, planner, old-mark scan
lib/entitlements-server.ts   # server wrapper: auth() + record read + env + dev cookie, wrapped in React cache()
lib/db/schema.ts             # + accountEntitlements
lib/db/queries.ts            # + readAccountEntitlement(clerkId)   (inside the ownership walk)
lib/db/shop-logo-queries.ts  # shopLogoOwnerOf gains the LEFT JOIN
components/entitlements-provider.tsx   # useEntitlements(); replaces useBrand().premium / .proFiles
components/tier-picker.tsx             # dev-only "See the app as" group in App Default Settings
scripts/move-hand-marks.ts             # founder-run; counts only; --check
drizzle/0021_account_entitlements.sql  # hand-sketched below; real file from `npm run db:generate`
```

### Pattern 1: The table is a map from feature to the lowest tier that has it
**What:** one value per feature, tiers ordered `free < low < high`. Moving a feature is editing one word.
**Example (shape, to be pinned by tests against REQUIREMENTS.md):**
```typescript
// lib/entitlements/tier-table.ts  — pure; imports nothing
export const TIER_IDS = ["free", "low", "high"] as const;
export type TierId = (typeof TIER_IDS)[number];

/** Only GATED capabilities appear. Everything not listed (every design screen, GUIDE, the Overview Sheet, the order form
 *  with its line, the app's own board file, a .brd's preview, deleting an account) is free for everyone (TIER-02, -03, -06). */
export const FEATURES = {
  "private-boards":     "low",   // may turn a board private (limited by LIMITS[tier].privateBoards)   LIMIT-01
  "private-by-default": "high",  // a NEW board starts private; low-tier default is an open question (§ M)
  "full-size-printing": "low",   // Full Sized Template, Paper Saver, rail + bottom printouts           TIER-04
  "order-form-clean":   "low",   // order form without the "Designed with Shaper Assistant" line         TIER-04
  "photo-trace":        "low",   //                                                                      TIER-04
  "brd-export":         "low",   // Export .brd File — the founder's ruling of 2026-12-21               TIER-04
  "brd-open":           "low",   // Open as a Board from a .brd                                          TIER-04
  "long-sheet":         "high",  //                                                                      TIER-05
  "step-export":        "high",  //                                                                      TIER-05
  "dxf-export":         "high",  //                                                                      TIER-05
  "branding":           "high",  // logo + lines on the order form, logo on the 3D bay's walls           TIER-05
  "shop-logo":          "high",  // the logo beside their boards in the Shop                             TIER-05
} as const satisfies Record<string, TierId>;
export type FeatureId = keyof typeof FEATURES;

export const LIMITS = {                       // null = no limit
  free: { savedBoards: 3,   privateBoards: 0   },
  low:  { savedBoards: 25,  privateBoards: 5   },
  high: { savedBoards: 100, privateBoards: 100 },
} as const satisfies Record<TierId, { savedBoards: number; privateBoards: number }>;
```
"Moving `.brd` export back to the high tier" = change `"brd-export": "low"` to `"high"`. "Low tier gets 30 boards" = change `savedBoards: 25` to `30`. Source of the numbers: REQUIREMENTS.md LIMIT-01 ("a free shaper saves up to 3 boards …; a low-tier shaper up to 25, of which up to 5 private; a high-tier shaper up to 100, private by default") and TIER-04/05.

### Pattern 2: A pure reader with every input injected
```typescript
// lib/entitlements/reader.ts — pure
export interface AccountRecord { grantTier: string | null; grantEndsAt: Date | null }   // what account_entitlements holds today
export type TierView = "free" | "low" | "high" | "live-today";                           // the picker's four choices (D-06)

export interface Entitlements {
  tier: TierId;                 // the tier whose contents apply ("free" for a switch-off free account)
  live: boolean;                // true = the new tier rules apply; false = "today's site" (switch off)
  has(feature: FeatureId): boolean;
  limits: { savedBoards: number | null; privateBoards: number | null };
}

export function entitlementsFor(input: {
  record: AccountRecord | null;      // null = no row (every free account) or signed out
  switchOn: boolean;                 // switchIsOn(process.env.SHAPER_TIERS_LIVE, process.env.VERCEL_ENV)
  view: TierView | null;             // dev picker / stand-in; null in every production build
  now: Date;
}): Entitlements;
```
Rules (each is a unit-test row): (1) `view` `free|low|high` ⇒ that tier's contents, `live: true`, whatever the switch and record say ("show me the tiered app"); (2) `view` `live-today` ⇒ ignore the switch, evaluate the REAL record as switch-off; (3) otherwise `switchOn` decides; (4) an unknown `grantTier` text, a missing row, or a `grantEndsAt` in the past is `free`; (5) a tier value is never taken from anything but `record`. **The reader's signature has no claims argument at all — that is how "a hand-set mark turns nothing on" is structural, not a convention.**

### Pattern 3: Server wrapper, one read per request, fail-closed
```typescript
// lib/entitlements-server.ts (sketch)
export const resolveEntitlements = cache(async () => {
  const { userId } = await auth();
  const view = devTierView();                     // null unless nodeEnv !== "production" && picker/stand-in flag
  const switchOn = switchIsOn(process.env.SHAPER_TIERS_LIVE, process.env.VERCEL_ENV);
  let record: AccountRecord | null = null; let unreadable = false;
  if (userId && view?.kind !== "tier") {          // a picked tier needs no read; signed out never touches the database
    try { record = await readAccountEntitlement(userId); } catch { unreadable = true; }
  }
  return { userId, unreadable, entitlements: entitlementsFor({ record, switchOn, view: view?.choice ?? null, now: new Date() }) };
});
```
The **two consumers differ on `unreadable`**: display handoffs fall back to the free answer and carry `unreadable: true`; any check that would write a public board or refuse a private one **throws / refuses instead of guessing free** (§ Pitfall 1).

### Anti-Patterns to Avoid
- **Reading `sessionClaims` for anything but `role: "founder"`** after this phase (the token still carries `metadata`; only `role` is read).
- **Trusting a client value in a server check** (`premium`/`proFiles` props exist only to draw; `canUnhide` is the model: server computes, browser draws).
- **A shim that stays** — a kept `isPremiumClaims` is the back door by another name. Delete it in the last wave.
- **Counting from a handoff** — Phase 28 counts boards live; this phase's handoff carries no counts.
- **Putting the reader or table under `lib/billing/`** — `lib/billing/stripe-isolation.test.ts` polices that folder's Stripe imports; entitlements must not need Stripe.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Per-request memo | A module-level `Map` | `React.cache()` | [CITED: node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md:604] "scoped to the current request only. Each request gets its own memoization scope" — a module `Map` would leak one shaper's tier to the next request |
| Signing a tier into the token | A homemade HMAC of `userId|tier|exp` in public metadata | Read the record | Hand-rolled crypto, a second source of truth, and an existing test forbids the metadata write |
| Paging every Clerk user | Own fetch loop with raw REST | `createClerkClient().users.getUserList({ limit: 500, offset })` | Typed, in the installed SDK; limit max 500 [VERIFIED: node_modules/@clerk/shared/dist/types/pagination.d.ts:10 "less than `501`"] |
| Upsert-without-overwrite | Select-then-insert in the script | `INSERT … ON CONFLICT DO NOTHING` via Drizzle `onConflictDoNothing()` | Atomic in one statement; a re-run or a race cannot overwrite a later phase's row. Already used: `app/actions/account.ts:178-181` |
| Several statements atomically | `db.transaction` | `db.batch([...])` | [VERIFIED: lib/db/account-deletion.ts:10-13] "`db.transaction` throws "No transactions support in neon-http driver" on this driver, so `batch` is the only way" |
| Cookie plumbing for the picker | New storage | The `cookies()` + literal `process.env.NODE_ENV` pattern of `lib/brand-server.ts` | Proven dead in production by `e2e/prod/brand-stand-in.spec.ts` |

**Key insight:** the dangerous part of this phase is not the table, it is the number of places that each hold a private copy of "is this account Pro" (eight server reads, four stand-in branches, six client readers). The win is that after the phase there is exactly one function that can answer, and a test that fails when anything else tries.

## A. Gate inventory, complete

**How measured:** `git ls-files` + `grep -n -E "isPremiumClaims|PREMIUM_PLAN|publicMetadata|metadata\??\.plan|sessionClaims|proFiles|isFounderClaims|premium"` over `app/ lib/ components/` excluding `.planning`, then every hit opened and read (2026-12-21, branch `turn-on-pro`, HEAD `57a8b161`). In-repo values are quoted verbatim.

### A1. The definition and the token
- `lib/premium.ts:13` — `export const PREMIUM_PLAN = "pro";` and `:16-21` `isPremiumClaims(claims)` returns `(metadata as { plan?: unknown }).plan === PREMIUM_PLAN` where `metadata = claims.metadata`. Imports nothing. [VERIFIED: lib/premium.ts:12-21]
- **How the token carries `plan`:** the repo has *no* token template: `git grep -i "CustomJwtSessionClaims|{{user|public_metadata"` finds only comments. The comment says "the session token is customised to carry that public metadata as its `metadata` claim, so the answer costs no network call" [VERIFIED: lib/premium.ts:5-6; lib/founder.ts:6-7 "the session token already carries that public metadata as its `metadata` claim (Phase 19)"]. So the customisation lives in Clerk's dashboard on **both instances**, outside the repo. **Do not remove it**: `role: "founder"` still rides in it.
- `lib/founder.ts:14,17-22` — `export const FOUNDER_ROLE = "founder";` / `isFounderClaims(claims)` reads `claims.metadata.role`. **Stays untouched (D-10).** Readers: `app/actions/shop.ts:169` and `:193` (hide / unhide, `reason: "not-founder"`), `app/page.tsx:51` (`canUnhide`), `lib/shop-server.ts:30` (`canHide`), plus the stand-in `shopStandInViewer` `canHide`.

### A2. Server checks (these DECIDE; each must move to the reader)

| # | file:line | What it decides today | Becomes (feature) | Class |
|---|-----------|-----------------------|-------------------|-------|
| 1 | `app/design/actions.ts:167` `const isPublic = !isPremiumClaims(sessionClaims);` (`saveModel`, first save only) | new board public unless Pro | `!has("private-by-default")` | server check |
| 2 | `app/design/actions.ts:357` same line (`duplicateModel`) | a copy is public unless Pro | `!has("private-by-default")` | server check |
| 3 | `app/design/actions.ts:487` `if (!isPublic && !isPremiumClaims(sessionClaims)) return { ok: false, reason: "not-premium" };` (`setModelPublic`) | only Pro may make a board private again | `has("private-boards")` | server check |
| 3b | `app/design/actions.ts:478` `if (!isPublic && !practice.premium) …` + `lib/rack-stand-in-server.ts:194-203` `standInPublicContext` (premium = brand stand-in cookie present) | the practice rack's copy of #3 for the browser suite | same, via the dev seam | stand-in |
| 4 | `app/actions/account.ts:149` `const premium = isPremiumClaims(sessionClaims);` then `:157` (`named = premium ? true : …`), `:175` (`isPublic = premium ? false : named && !isBlockedName(...)`), `:211` (`if (!premium) revalidatePath("/shop")`) (`importMyDesigns`) | imported boards private for Pro; display-name read skipped for Pro | `has("private-by-default")` | server check |
| 5 | `lib/brand/brand-write.ts:12-14` `brandWriteAllowed({userId, sessionClaims})` → `app/actions/brand.ts:68`, `:95`, `:118` (`saveBrandLogo`, `saveBrandWallLogo`, `saveBrandPreference`), refusal `brandRefused("locked")` | who may write the brand | `has("branding")` (becomes async) | server check |
| 6 | `lib/brand-server.ts:62` `brandHandoffFor(isPremiumClaims(sessionClaims), …)` (+ stand-in branch `:55-58`, `standInHandoff` `:32-50` returns `kind: "premium"` for a signed-out visitor with the brand cookie) | whether the brand columns are read and handed to the page | `has("branding")` | server read → client display |
| 7 | `lib/community-server.ts:143` `premium: isPremiumClaims(sessionClaims),` (+ stand-in `:97-102,:123` `viewer.premium`) | the community handoff's `premium`, read by `display-name-dialog.tsx:95`, `display-name-field.tsx:61` to pre-fill the shop name from the brand | `has("branding")` | display (feeds a suggestion) |
| 8 | `lib/shop-logo-server.ts:87-88` `const user = await (await clerkClient()).users.getUser(owner.ownerId); if (!ownerIsPremium(user.publicMetadata)) return null;` with `lib/shop/shop-logo.ts:34-36` `ownerIsPremium(publicMetadata) { return isPremiumClaims({ metadata: publicMetadata }); }` | whether the owner's logo shows on a public board's preview (callers `app/actions/shop-board.ts:33` `readShopLogo(boardId)` and `app/actions/shop.ts:138` for Report Board) | `has("shop-logo")` on the owner's **record**, read in the owner query | server check, other account |
| 8b | `lib/shop-logo-server.ts:60-76` `standInShopLogo` (uses `shopStandInViewer(choice).premium` for the viewer's own board, `SHOP_STAND_IN_LOGOS[id].premium` for fixture owners) | stand-in answers | fixture owners stay as data; the viewer's own board reads the dev seam | stand-in |
| 9 | the **Pro files have NO server check today**: `components/brand-provider.tsx:238` `proFiles: handoff.kind !== "locked",` is the only gate (Phase 26 builds the server side) | whether STEP / 3D .dxf / One Long Sheet are offered | `has("long-sheet")`, `has("step-export")`, `has("dxf-export")` handed to the client | client display now; **server check arrives in Phase 26** |

Everything in the table is "must move to the reader" except #7/#9, which are display values fed by the handoff. After the move there is no `sessionClaims` argument in any of #1–#8 except `app/design/actions.ts`'s `auth()` destructure being trimmed to `{ userId }`.

### A3. Client displays (fed by the handoff; never decide)

| file:line | Reads | Draws | Becomes |
|-----------|-------|-------|---------|
| `components/brand-provider.tsx:66,73,238-239` (context fields `proFiles: boolean`, `premium: boolean`; values `handoff.kind !== "locked"`) | the BRAND handoff's kind | the source of every client `premium`/`proFiles` | **remove both fields**; `BrandProvider` keeps only the brand. Note today `unreadable` counts as `premium` (a Pro shaper whose brand failed to load keeps the files) — after the split the files no longer depend on the brand read |
| `components/setup/board-rack.tsx:141` `const { premium } = useBrand();` → `:592` `premium={premium}` → `rack-caption.tsx:68,105,173` → `rack-card-menu.tsx:77,103,112` → `rack-config.ts:69-77` `rackShopRowOf({ shop, premium, canUnhide })` returns `"tick"` when premium | which Make-public row the ⋯ menu offers | `has("private-boards")` (the tick that goes both ways) |
| `components/setup/board-name-prompt.tsx:66,143` `{!premium && ( <p data-save-box-shop-line …` | the save box's "Saved boards join the Community Board Shop" line | show the line when new boards will be public: `!has("private-by-default")` |
| `components/community/display-name-dialog.tsx:95`, `display-name-field.tsx:61` (`handoff.premium ? brand?.lines.name … : ""`) | the community handoff's `premium` | pre-fill name from the brand | `has("branding")` |
| `components/3d/three-d-screen.tsx:446,537,538` (`const { bayLogo, proFiles } = useBrand();` → `useCadFiles(…, proFiles && built.ok)`, `cadAvailability = !proFiles ? "locked" …`) | proFiles | enables STEP / 3D .dxf buttons and the worker | `has("step-export") && has("dxf-export")` (keep a local `proFiles` name — `lib/export/pro-files-source.test.ts:130-144` pins that identifier in the *dialog*) |
| `components/template/export-preview-dialog.tsx:276` (`const { proFiles, activeBrand } = useBrand();`), `:154-155,314,340,476,496,512` | proFiles | the One Long Sheet card/lock | `has("long-sheet")`; keep the local identifier `proFiles` (three regexes in `pro-files-source.test.ts:130-144`) |
| `components/brand/your-brand.tsx:34-54` | `handoff.kind === "premium"` | the YOUR BRAND section vs its locked line (`data-brand-locked`) | stays driven by the brand handoff, which now asks `has("branding")` on the server |
| `components/rails/view-full-sized-dialog.tsx:119`, `components/summary/use-order-form-sheet-input.ts:72` | `activeBrand` only | brand on the printouts | **not tier readers** (brand consumers) — no change |

`components/design/design-store.tsx` — CONTEXT lists it among readers, but its only hits are comments (`:321, :632, :1337, :1356`) and `grep -n -E "premium|proFiles|useBrand"` finds no code read [VERIFIED]. No code change there; the old-mark scan strips comments.

### A4. What ARCHITECTURE.md §3 missed (checked against today's code)
1. The four **stand-in premium branches** (brand-server, community-server `standInViewer`, shop-logo-server `standInShopLogo`, rack-stand-in-server `standInPublicContext`): they fake the answer for the browser suite and must be funnelled through one dev seam or every brand/shop spec breaks.
2. `lib/shop/shop-logo.ts:34-36 ownerIsPremium` — a pure wrapper that feeds `publicMetadata` into the old reader; it and its tests (`lib/shop/shop-logo.test.ts`) change.
3. The community handoff's own `premium` field (`lib/community-server.ts:50,143`; `components/community-provider.tsx:42`), separate from `useBrand().premium`.
4. `lib/shop/shop-refusal.ts:18` reason `"not-premium"` (keep the string; its caller changes).
5. Wording that mentions "premium feature" in copy (`components/3d/three-d-copy.ts:157`, `lib/geometry/template.ts:1358`, `lib/shop/shop-copy.ts:138`, `components/brand/your-brand-copy.ts:39-40`) is Phase 27's, not this phase's — switch off must read exactly as today.
6. There is **no** `app/api/**` route reading the mark (webhooks only); `app/actions/brand-in-shop.ts` and `app/actions/display-name.ts` carry no tier check by design (`brand-in-shop.ts:9` "No premium check here").

## B. How the reader learns a shaper's tier on each request

### Measured facts
| Question | Measure | Evidence |
|---|---|---|
| DB reads in the root layout, signed-in FREE shaper | **7**, all inside one `Promise.all` (parallel) | Layout awaits `[units, printInstructions, fitDefaults, blankMakers, starredBlanks, brand, community]` (`app/layout.tsx:83-90`). Each `resolve…Handoff` reads for a signed-in user: `readUnitsPreference` (`lib/units-server.ts:30`), `readPrintRailInstructionsPreference` (`lib/print-instructions-server.ts:34`), `readFitDefaultsPreference` (`lib/fit-defaults-server.ts:46`), `readBlankMakersPreference` (`lib/blank-makers-server.ts:36`), `readStarredBlanksPreference` (`lib/starred-blanks-server.ts:30`), and the community handoff makes **two** (`readDisplayNamePreference`, `readBrandInShopPreference`, `lib/community-server.ts:127-137`); the brand handoff reads nothing for a free account (`brandHandoffFor(false, …)` returns `locked`, `lib/brand-preference.ts:396-399`) |
| …Pro shaper | **8** (+ `readBrandPreference`) | same files |
| …signed out | **0** | each returns before any read (`if (!userId) …`) |
| Plus on the home page | 2 more (`listModels`, `readRackOrder`) | `app/page.tsx:68-75` |
| Gated action: `saveModel` first save | 2–5 DB calls today: optional `readDisplayNamePreference` (public only), optional `shopWriteTargetOf`, the insert, `readStoredRackOrder` (+ `storeRackOrder`/`listRackEntries` when a rack order exists) | `app/design/actions.ts:171,187,195-198,208-214` |
| `setModelPublic` going private | 1 DB call (the update) | `app/design/actions.ts:496-500` |
| Neon HTTP per-query cost | **not measured** (no database touched, by rule). Docs: HTTP "is the fastest option for single queries" and give no numbers [CITED: neon.com/docs/serverless/serverless-driver] | tagged ASSUMED A1 |
| Does the layout's handoff already hit Neon on every page? | **Yes**, for every signed-in full-page load (7–8 parallel reads); a soft client navigation does not re-run the layout | list above; routes are dynamic because the layout reads `cookies()`/`auth()` (`app/layout.tsx:66-73` comment) |
| `React.cache()` applies? | Yes — "scoped to the current request only" [CITED: node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md:604]; already used for the Shop logo (`lib/shop-logo-server.ts:98`). It gives one tier read per layout render even though three handoffs (entitlements, brand, community) ask. Inside a Server Action invocation the memo helps only if the action asks twice — ASSUMED A4 |

### Comparison
| | (1) Read the record per request | (2) App-written mark in Clerk metadata → token |
|---|---|---|
| Source of truth | The record, alone | Record **and** a copy that can drift (PITFALLS C6) |
| Hand-set mark = grant? | Impossible: the reader never sees claims | **Yes unless the mark is cryptographically signed** — Clerk public metadata is editable in the dashboard (the founder does exactly this today, `lib/premium.ts:4`); private metadata is not carried in the token [CITED: clerk.com/docs/guides/users/extending: "Private … Read on frontend: No"] and cannot be added as a claim. A plain mark would reopen the back door; a signed one means hand-rolled HMAC |
| Freshness after a tier change | next request | up to 60 s [CITED: clerk.com/docs/guides/sessions/customize-session-tokens "refreshes the session token every 60 seconds"]; BILL-03 wants "within seconds on every device" |
| Extra writes | none | a Clerk Backend write on every tier change, failure = drift |
| Token budget | none | custom claims limited to ~1.2 KB [CITED: same page] |
| Existing guard | none | `components/brand/brand-source.test.ts` — "no source file under app/, lib/ or components/ writes a user's metadata" with `METADATA_WRITE = /\bupdateUserMetadata\b|\bupdateUser\s*\(|\bunsafeMetadata\b|\bprivateMetadata\b/` [VERIFIED: components/brand/brand-source.test.ts:61,100-106] would have to be carved open |
| DB cost | +1 PK read, parallel with 7–8 existing ones; +1 call in a gated action | 0 reads, but Clerk write path |
| New failure mode | the read can fail (→ § Pitfall 1: fail closed on public-ness) | token stale / write failed |

**Recommendation: (1).** A premium-looking saving of one parallel PK read does not justify a second source of truth, a hand-rolled signature, a 60-second lag against BILL-03, and a carve-out in an existing test. The research SUMMARY's rail table suggested the token mark; this measurement overrules it for Phase 25 (it can be revisited behind the same reader if Neon latency ever shows up as a measured problem — the reader's signature does not change).

**Other accounts' tiers (Shop logo):** extend the single owner query so the tier arrives in the same round trip. `shopLogoOwnerOf(boardId)` already does `models LEFT JOIN user_preferences ON clerk_user_id` and selects `ownerId`, `brandInShop`, `hasLogo` (`lib/db/shop-logo-queries.ts:25-41`); add `LEFT JOIN account_entitlements ON clerk_user_id` selecting `grantTier`, `grantEndsAt`, then call `entitlementsFor({ record, switchOn, view: null, now }).has("shop-logo")` — **zero extra round trips and the Clerk call at `lib/shop-logo-server.ts:87` disappears** (its comment admits the rate-limit cost, `:14-17`). Keep `ownerId` leaving only `shopLogoOwnerOf` (pinned by its test). For a future batch (Phase 30's Founder mark on cards) add `readEntitlementsFor(ids: string[])` = one `WHERE clerk_user_id IN (…)` — not needed now; do not build it.

## C. The go-live switch

**Name: `SHAPER_TIERS_LIVE`.** House style is `SHAPER_<THING>_STAND_IN` for dev flags (`SHAPER_BRAND_STAND_IN`, `SHAPER_SHOP_STAND_IN`, `SHAPER_RACK_STAND_IN`, `SHAPER_CONTACT_STAND_IN`, `SHAPER_YOUR_DATA_STAND_IN` — [VERIFIED: playwright.config.ts webServer.env]); this one is the opposite kind (a real production setting), so it deliberately does not end in `_STAND_IN`. Exactly the string `"1"` is on; unset, empty, `"0"`, `"true"`, anything else is off.

**Server-only, not `NEXT_PUBLIC_`.** [CITED: node_modules/next/dist/docs/01-app/02-guides/environment-variables.md:158-166] `NEXT_PUBLIC_` values are inlined "at build time" and "After being built, your app will no longer respond to changes to these environment variables". [CITED: same file :194-217] "You can safely read environment variables on the server during dynamic rendering". The root layout is dynamic (it reads `cookies()` and `auth()`), and Server Actions run per request, so a plain server variable is read at request time; Phases 27/28's client screens learn the answer from the layout handoff (`EntitlementsHandoff.live`), which also removes any chance of the client and server disagreeing.

**Preview belt (defence for D-02):** `switchIsOn(flag, vercelEnv)` = `flag === "1" && vercelEnv !== "preview"`. `VERCEL_ENV` is "production, preview, or development" at build and runtime [CITED: vercel.com/docs/environment-variables/system-environment-variables] — but only when the project's "Enable access to System Environment Variables" box is on (ASSUMED A5), so this is a belt, not the primary control: the primary control is that the founder leaves the variable unset in Preview. It is tested as a pure function.

**Dev-only flag for the picker/cookie: `SHAPER_TIER_PICKER`** (exactly `"1"`, and only when `process.env.NODE_ENV !== "production"`). Set in Vercel Development (so `vercel env pull` puts it on the founder's Mac) and in `playwright.config.ts` `webServer.env`; never in Production/Preview.

### What the reader returns with the switch off (D-04), from the code
**Today's free features** = everything not in today's Pro bundle. **Today's Pro bundle** (what `isPremiumClaims` unlocks, read from the code):
1. **Private boards by default**: a new board, a copy and every imported board is private; the account may flip a board private again (`app/design/actions.ts:167,357,487`; `app/actions/account.ts:175`) → `private-boards` + `private-by-default`.
2. **Branding**: logo, five lines, layout, wall logo — saved and read only for Pro (`lib/brand/brand-write.ts:12-14`, `lib/brand-server.ts:62`) → `branding`.
3. **The Pro files** — exactly three, the client's `proFiles` gate: the One Long Sheet (`components/template/export-preview-dialog.tsx:154-155`), Export STEP File and Export 3D .dxf File (`components/3d/three-d-screen.tsx:537-538`). **`.brd` export is NOT a Pro file today** — it is free for everyone (ARCHITECTURE.md §3 row 7: "— (free today)") → `long-sheet`, `step-export`, `dxf-export`.
4. **The Shop logo**: the owner's paper logo on the preview of their public boards (`lib/shop-logo-server.ts:87-90`) → `shop-logo`.

So, with the switch off: `TODAY_PRO_FEATURES = [private-boards, private-by-default, branding, long-sheet, step-export, dxf-export, shop-logo]`; **every other feature id is `true` for everyone** (they are new locks that must not exist yet: `full-size-printing`, `order-form-clean`, `photo-trace`, `brd-export`, `brd-open`); `limits.savedBoards = null` for everyone; `limits.privateBoards = null` for a high-tier record (as many as wanted, today's Pro) and `0` for everyone else (today's free can only go public).

**Switch-off test table (write it as one `it.each`):** "high" = `grantTier: "high"`, `grantEndsAt: null`.

| record | switch | view | private-boards | private-by-default | branding | long-sheet / step / dxf | shop-logo | the five new-lock features | savedBoards | privateBoards |
|---|---|---|---|---|---|---|---|---|---|---|
| none / signed out | off | — | no | no | no | no | no | **yes** | null | 0 |
| high, no end | off | — | yes | yes | yes | yes | yes | yes | null | null |
| high, end in the past | off | — | no | no | no | no | no | yes | null | 0 |
| low | off | — | no | no | no | no | no | yes | null | 0 |
| unknown text (`"pro"`, `"HIGH"`, `""`) | off | — | no | no | no | no | no | yes | null | 0 |
| none | on | — | no | no | no | no | no | **no** | 3 | 0 |
| low | on | — | yes | no | no | no | no | yes | 25 | 5 |
| high, no end | on | — | yes | yes | yes | yes | yes | yes | 100 | 100 |
| any | on, VERCEL_ENV=preview | — | as switch off | | | | | | | |
| high | on | `live-today` | as switch off, high | | | | | | | |
| none | off | `high` | yes | yes | yes | yes | yes | yes | 100 | 100 |
| high | on | `free` | no | no | no | no | no | no | 3 | 0 |

(Rows 11–12 show the picker overriding both the record and the switch.) The "five new-lock features" column on a `none/off` row being **yes** is the single most important assertion in the phase: it is "nothing new locks on the live site".

## D. The tier table (TIER-07) and the reader (SRV-02)

**Files (all pure, no React / DB / Clerk imports, house style of `lib/premium.ts`):** `lib/entitlements/tier-table.ts`, `lib/entitlements/reader.ts`, plus tests beside them. Table and reader shapes are in § Architecture Patterns 1–2. Add:

```typescript
export function switchIsOn(flag: string | undefined, vercelEnv: string | undefined): boolean {
  return flag === "1" && vercelEnv !== "preview";
}
export function tierViewEnabled(i: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return i.nodeEnv !== "production" && i.flag === "1";      // same shape as brandStandInEnabled (lib/brand/brand-stand-in.ts:28-30)
}
export function tierViewChoice(raw: string | undefined): TierView | null {   // exact names only, like brandStandInChoice
  return raw !== undefined && (["free","low","high","live-today"] as const).includes(raw as TierView) ? (raw as TierView) : null;
}
export interface EntitlementsHandoff {            // plain JSON for the layout → provider; no Set, no Infinity
  tier: TierId; live: boolean; unreadable: boolean;
  features: FeatureId[];
  limits: { savedBoards: number | null; privateBoards: number | null };
  picker: { choice: TierView | null } | null;     // null = picker not shown (production, or flag off)
}
```
**Tests that make the table "one line":** (a) `FEATURES`' keys equal `FEATURE_IDS`; every value is a `TierId`; (b) `LIMITS` pinned to 3/0, 25/5, 100/100 with the comment "REQUIREMENTS.md LIMIT-01" (changing a number then needs two edits, deliberately: it is a money decision); (c) the `TODAY_PRO_FEATURES` ⊆ `FEATURE_IDS` and every id not in it is "everyone" when the switch is off; (d) the switch-off table in § C; (e) the picker overrides; (f) `entitlementsFor` has no claims parameter (a `.length`/parameter-name assertion is too clever — assert instead that `reader.ts` and `tier-table.ts` import nothing: `importsOf(...)` is `[]`, the exact pattern of `components/brand/brand-source.test.ts:92-95`).

**`isPremiumClaims`: delete it in this phase; no shim crosses a wave boundary.** ARCHITECTURE.md §0 proposed a one-phase shim so six callers could move one at a time. This phase has no shipped intermediate state (the branch is unpushed and the phase lands as one deployable unit), so the shim buys nothing and its existence is the very thing the success-criterion-3 test must forbid. Plan order: Wave A table + reader + schema + migration; Wave B record read + move script + deletion batch; Wave C callers move (server checks, handoff, client readers, stand-in funnel, picker); Wave D **delete `lib/premium.ts` + `lib/premium.test.ts`, land the old-mark scan test in the same commit**, retarget `components/brand/brand-source.test.ts:92-95` ("the premium reader imports nothing") to `lib/entitlements/*.ts`. While Wave C is in flight the shim may exist in the working tree only.

**Success-criterion-3 test** — house style of `lib/units-isolation.test.ts` (read real source, strip comments, assert structure; plus the "invented offender" cases of `lib/billing/stripe-isolation.test.ts:246-262`). Put it at `lib/entitlements/old-mark.test.ts`:

```typescript
// pure detector, tested with invented offenders AND run over the real tree
export function oldMarkViolation(path: string, source: string): string | null { /* strip comments, then: */ }
const BANNED = [
  /\bisPremiumClaims\b/, /\bPREMIUM_PLAN\b/, /["'@/]lib\/premium["']|from\s+["'][^"']*\/premium["']/,
  /\bmetadata\s*\??\.\s*plan\b/, /\bplan\s*:\s*["']pro["']/, /\[\s*["']plan["']\s*\]/,
  /\bpublicMetadata\b/, /\bpublic_metadata\b/,
];
```
Walk `app/ components/ lib/ scripts/ proxy.ts`, skip `*.test.ts(x)`, `__fixtures__`, `.next`, and the **one allow-listed pair** (`lib/entitlements/hand-mark.ts`, `scripts/move-hand-marks.ts`). Assertions: (1) no other file matches; (2) `lib/premium.ts` does not exist (`existsSync`); (3) `hand-mark.ts` is imported only by `scripts/move-hand-marks.ts` and `lib/entitlements/move-plan.ts`, never by anything under `app/`, `components/`, or any other `lib/` file (an `importersOf` walk like `lib/shop/shop-source.test.ts:255-285`); (4) invented offenders (`metadata?.plan === "pro"`, a re-export of `isPremiumClaims`, a `publicMetadata.plan` read in a route handler) are caught with a plain sentence. `\bplan\b` alone is **not** banned (Phase 29's Stripe code will use the word); only the mark's shapes are. `sessionClaims` is not banned (the founder mark still uses it).

**Runtime proof that a hand-set mark is no grant** (not just source): a Vitest on `lib/entitlements-server.ts` with `auth` mocked to `{ userId: "user_x", sessionClaims: { metadata: { plan: "pro" } } }` and the record read mocked to `null` ⇒ `has("private-by-default") === false`, `has("branding") === false`. Existing tests use this mocking idiom (`lib/shop/public-board-needs-name.test.ts:17-19`, `lib/db/import-designs-action.test.ts:26-28`).

## E. The account record (migration 0021)

**Name: `account_entitlements`** (CONTEXT's research sketch; ARCHITECTURE.md §2.4). Keyed by `clerk_user_id` text PK — one row per account, the convention of `user_preferences` (`lib/db/schema.ts`: `clerkUserId: text("clerk_user_id").primaryKey()`), and no users table exists [VERIFIED: lib/db/schema.ts:1-4 "There is deliberately no local `users` table"].

**Columns — only what D-08..D-11 need, named by *what the row holds* so later phases add disjoint columns:**

| column | type | null? | meaning |
|---|---|---|---|
| `clerk_user_id` | text, PRIMARY KEY | no | the account |
| `grant_tier` | text | yes | `'high'` for every row this phase writes; the reader's allow-list is `low` / `high`, anything else (or null) reads as no grant |
| `grant_source` | text | yes | `'hand-mark'` (moved from the Clerk `plan: "pro"` mark, D-08) or `'site-owner'` (the site owner's own account, D-10). Names deliberately avoid the word "founder" |
| `grant_ends_at` | timestamptz | yes | null = no end date (D-08, D-10) |
| `created_at`, `updated_at` | timestamptz default now() not null | no | house convention (`user_blanks`, `model_ratings`) |

`grant_source` values are allow-listed in `tier-table.ts`/`move-plan.ts`, **not** by a `CHECK` (house practice: `units`, `tip_style`, `brand_layout` are text with an allow-list in code, no CHECK — [VERIFIED: lib/db/schema.ts comments on `tipStyle`/`brandLayout`]); a CHECK would make Phase 29/30 widen a constraint in production.

**Room for later phases, not built:** Phase 29 adds `billing_tier`, `billing_status`, `billing_period_end`, the Stripe customer id (all nullable) and its webhook writes **only those columns**; Phase 30 adds `founding_at`, `founding_reward`, `free_until` (nullable; D-10 of Phase 24 "The app's own record holds the free-until date"). The reader's effective tier becomes the highest *live* of grant, billing and founding months. Because the move script writes only `grant_*` and a later webhook writes only `billing_*`, neither can clobber the other — that is the whole answer to "never overwrite a row a later phase wrote". "Founding shaper" is the Phase 24 term for the pre-go-live accounts [VERIFIED: 24-STRIPE-ANSWERS.md lines 24-27 "The founder: the site's owner, and nobody else. A founding shaper: any account that exists before billing goes live."]; use `founding_*` for those and `site-owner` for the role mark, so the two meanings never share a name.

**Drizzle schema** (add to `lib/db/schema.ts`, same import set):
```typescript
export const accountEntitlements = pgTable("account_entitlements", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  grantTier: text("grant_tier"),
  grantSource: text("grant_source"),
  grantEndsAt: timestamp("grant_ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
export type AccountEntitlementRow = typeof accountEntitlements.$inferSelect;
```

**Migration SQL — HAND-WRITTEN sketch (`drizzle-kit generate` is refused at research time; the executor runs `npm run db:generate` and keeps whatever it writes, which should match this):**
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
This is the same shape drizzle wrote for `user_preferences` (`drizzle/0002_tearful_vanisher.sql`) and `user_blanks` (`drizzle/0012_user_blanks.sql`). It needs `drizzle/meta/_journal.json` entry `idx: 21`, `tag: "0021_account_entitlements"`, a `when` **greater than** the last one (`1797308759708` for `0020_blank_curves` [VERIFIED: drizzle/meta/_journal.json tail]) and `drizzle/meta/0021_snapshot.json` — drizzle applies only entries newer than the last recorded (memory: migration renumbered 0011→0012). Last migration on disk is `0020_blank_curves.sql` [VERIFIED: `ls drizzle`]. It is purely additive: the old, still-deployed code never names the table, so production-first is safe (CLAUDE.md § Database).

**Deletion batch (success criterion 4).** `lib/db/account-deletion.ts:34-49` returns four `database.delete(...).returning(...)` statements; add a fifth: `database.delete(accountEntitlements).where(eq(accountEntitlements.clerkUserId, clerkUserId)).returning({ clerkUserId: accountEntitlements.clerkUserId })`. Ripples the plan must list: `deleteAccountData` (`:51-63`) gains `entitlements: deletedEntitlements.length`; `AccountDataDeleted` in `lib/clerk-webhook.ts:40` (type) gains the field and `:119-127` (log line and the 200 body text); `lib/db/account-deletion.test.ts` — case 9 (pinned SQL, add a fifth), case 10 (`tablesWithOwner` list gains `"account_entitlements"` and the length check becomes 5), cases 11, 12, 14 (`mockResolvedValue` arrays gain a fifth element; `toHaveLength(4)` → 5; the result objects gain the key); `lib/clerk-webhook.test.ts:49,120` (`AccountDataDeleted` literals). The schema-scan test (case 10) is what forces this, as intended. `app/actions/account.ts:241` (Delete my account) already calls the same function, so it needs no change.

**Read:** `readAccountEntitlement(clerkId)` goes in `lib/db/queries.ts` (so `lib/db/ownership.test.ts`'s walk — every exported function takes the owner id and scopes by it — covers it); one `select grantTier, grantEndsAt` with `eq(accountEntitlements.clerkUserId, clerkId)` `.limit(1)`; returns `null` for no row. It selects only the columns it needs (house rule at `lib/db/schema.ts:35-42`: "every read of this table selects only the columns it needs").

**`scripts/check-preference-columns.ts` read-back for this table** (the script's header says it "prints exactly seven lines"; this adds an eighth and its header must be updated): a constant `ACCOUNT_ENTITLEMENTS_COLUMNS = [clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone]` and the same `information_schema.columns` select the `model_ratings` block uses (`:…` "where table_name = 'model_ratings'"), printing `account_entitlements: clerk_user_id text, … (6 of 6 columns)` or `account_entitlements missing (0 of 6 columns)`, and exit 1 when fewer than 6 match. Add one read of `pg_indexes` for `account_entitlements_pkey` (so a table created without its primary key — which the move script's `ON CONFLICT` depends on — fails the check). Expected sequence for the founder (CLAUDE.md "check first (expect … `missing` and exit 1), then migrate, then check again"): `missing (0 of 6 columns)` + exit 1 → migrate → `(6 of 6 columns)` + exit 0 and `drizzle migrations recorded: <n+1>`.

## F. The move script (D-11..D-13)

**File:** `scripts/move-hand-marks.ts` + pure brain `lib/entitlements/move-plan.ts` (+ `hand-mark.ts`, the one allow-listed reader of the old mark). Model: `scripts/seed-blanks.ts` (`--check`, file rule, `process.exitCode`) and `scripts/export-saved-boards.ts` (counts only).

**Environment / file rule.** Same shape as `SEED_ENV_FILE`/`CHECK_ENV_FILE` [VERIFIED: scripts/seed-blanks.ts:86-97]: `MOVE_ENV_FILE` (default `.env.local`, resolved from the current directory); when the file exists, delete any `DATABASE_URL`/`DATABASE_URL_UNPOOLED` already in the shell and `process.loadEnvFile(envFile)`; if `MOVE_ENV_FILE` names a missing file, throw; the database client is imported only after the file loads. **Clerk's production secret comes from the same hand-written file**: the founder adds one line `CLERK_SECRET_KEY=<the production instance's secret>` copied from Clerk's dashboard (API keys). Agents never type or name it. Whether Vercel's own production variable would be readable via `vercel env run` is unknown (the founder's recent finding: `DATABASE_URL` and every Postgres URL are Secret; `vercel env run` did deliver the Stripe key from Development — memory) — hence the file. Guard: classify the key by prefix (`sk_test_` development, `sk_live_` production) and print which; **refuse an `sk_live_` key unless `--production` is given and refuse `--production` with `sk_test_`** (the `scripts/stripe-catalog.ts --live` pattern, `:25-27`). The key and the connection string are never printed. In development the default `.env.local` (pulled from Vercel Development) supplies a dev `CLERK_SECRET_KEY` (ASSUMED A2 — `next dev` needs it, but the file was not read).

**Listing Clerk users.** `import { createClerkClient } from "@clerk/nextjs/server"` (direct dependency; verified under tsx). `getUserList` has **no metadata filter** [VERIFIED: node_modules/@clerk/backend/dist/api/endpoints/UserApi.d.ts:24-59 — parameters are email, phone, username, wallet, `query`, userId, externalId, `orderBy`, activity and created-at windows, organization; nothing on metadata], so page every user: `{ limit: 500, offset, orderBy: "+created_at" }` until a short page, de-duplicate by id (offset paging while a sign-up lands can repeat a row), then filter in code. Rate limit: 2000 requests per 10 s on production instances, 100 per 10 s on development [CITED: clerk.com/docs/guides/how-clerk-works/system-limits] — at this account count one or two calls, so no pacing is needed; a 429 prints one fixed sentence. The marks are read in `hand-mark.ts` (the only file allowed to say `publicMetadata`/`plan`/`"pro"`): `handMarkOf(publicMetadata): "pro" | null` and `siteOwnerMarkOf(publicMetadata): boolean` (role `"founder"`, the value in `lib/founder.ts:14`; reading it here duplicates the literal on purpose — the script may not import `lib/founder.ts`'s claims reader because the planner's scan keeps that file's callers explicit; importing the exported `FOUNDER_ROLE` constant is fine and preferred).

**The site owner's own account (D-10).** Found by the existing role mark: any Clerk user whose `publicMetadata.role === "founder"` is written `grant_source = 'site-owner'`, `grant_tier = 'high'`, `grant_ends_at = null`, **whether or not it also carries `plan: "pro"`** (`lib/founder.ts:5-6` says the founder sets `{"plan": "pro", "role": "founder"}` on both instances). No Clerk id is ever put in the repository or an env var. On the development instance his dev user "had no pro mark" (memory, Phase 20), so on dev the script may legitimately move nothing; the picker covers dev testing.

**Plan (pure, in `move-plan.ts`):**
```typescript
export interface ClerkAccount { id: string; handMark: "pro" | null; siteOwner: boolean }
export interface RecordRow { id: string; grantTier: string | null; grantSource: string | null; grantEndsAt: Date | null }
export function planMove(accounts: ClerkAccount[], rows: RecordRow[]): {
  insert: { id: string; source: "hand-mark" | "site-owner" }[];   // no row yet
  alreadyHeld: number;        // row matches what the mark asks for
  leftAlone: number;          // a row exists with a different source/tier/end date (a later phase or a person wrote it) — never touched
  markGone: number;           // a hand-mark / site-owner row whose mark has been removed in Clerk — never deleted here
};
```
**Idempotency / never overwrite:** the write is `db.insert(accountEntitlements).values(rows).onConflictDoNothing()` in one statement (Drizzle `onConflictDoNothing` — already used at `app/actions/account.ts:181`), so a second run inserts nothing, a mark set later is inserted on the next run (D-11), and a row that a later phase (a paid subscription's `billing_*`, a Phase 30 grant) or a person wrote can never be overwritten *by the database's own rule*, even in a race. The plan's counts are for the printout, not for safety.

**Printed output — counts only (D-13):** no ids, names, emails, no key, no host. Fixed sentences; on any failure one fixed sentence with the error's kind and code only (`describeFailure` of `scripts/check-preference-columns.ts:…`), `--verbose` appends the message. Suggested lines:
```
Clerk instance: production (sk_live); accounts read: <n>
marked Pro by hand: <p>; the site owner's own: <s>
moved this run: <m>; already held: <h>; left alone (written by something else): <l>
```
and `--check` (reads only, writes nothing, modelled on `seed-blanks.ts --check`'s read-back and exit codes):
```
marked in Clerk and held in the record: <x> of <p+s>
marked in Clerk but missing from the record: <missing>
in the record as moved, but the mark is gone from Clerk: <gone>
record rows that differ from what their mark asks for (tier, end date): <differ>
rows written by something else, left alone: <other>
```
exit 1 when `missing > 0` or `differ > 0` (the founder's "mismatch count"). `gone > 0` prints but does **not** fail until the founder rules on un-marking (open question 2). Refused before any request: unknown option, `--check` with anything but `--production`/`--verbose`, missing `DATABASE_URL`/`CLERK_SECRET_KEY`, a key/flag mismatch.

**What `--check` must NOT do:** print which account is missing. If a count is wrong the founder re-runs the move; there is no "which one" output by rule.

**Testing without Clerk or a database:** all logic is in `lib/entitlements/move-plan.ts` and `hand-mark.ts`, under `lib/` so Vitest sees it. Tests: `planMove` over fakes (empty record; every account new; re-run; later-phase row with `grantSource: "founding-months"` untouched; site owner with and without `plan:"pro"`; a `plan:"PRO"` or `plan:"free"` mark ignored; duplicate ids from paging collapse), `handMarkOf` over `{}`, `null`, `{plan:"pro"}`, `{plan:"pro",role:"founder"}`, wrong types; the script's option parser as a pure function (like `readSeedOptions` in `lib/blanks/prune.ts`) and the key classifier (like `classifyStripeKey`). The script file itself is thin glue; a source-scan test (in `lib/`) asserts it never `console.log`s anything containing `id`/`email` fields and imports the DB client dynamically after the env file loads (the `seed-blanks.ts` ordering).

## G. The dev-only "See the app as" picker (D-05..D-07)

**Read today:** the brand stand-in `lib/brand/brand-stand-in.ts` — `brandStandInEnabled({ nodeEnv, flag })` is `input.nodeEnv !== "production" && input.flag === "1"` (`:28-30`), cookie `export const BRAND_STAND_IN_COOKIE = "shaper-brand-stand-in";` (`:22`), flag `export const BRAND_STAND_IN_ENV = "SHAPER_BRAND_STAND_IN";` (`:20`); `lib/brand-server.ts:55` passes `process.env.NODE_ENV` and `process.env.SHAPER_BRAND_STAND_IN` as literal property accesses "never through a variable, because that literal form is what Next inlines at build time". The Shop stand-in cookie is `export const SHOP_STAND_IN_COOKIE = "shaper-shop-stand-in";` with choices `["free", "pro", "founder", "empty", "error", "many"]` (`lib/shop/shop-stand-in.ts:37,40`); the rack's practice rack asks the brand cookie for premium (`lib/rack-stand-in-server.ts:197-199`).

**Where the picker draws.** Both menus open the **same** dialog: `AppSettingsMenuItem` is shared by the gear menu and the phone's ☰ sheet (`components/settings-menu.tsx:96-111`, imported at `components/design/phone-menu.tsx:50,121`), and `AppSettingsProvider` renders one `AppSettingsDialog` (`components/app-settings-provider.tsx`). So one new dev-only group inside `components/app-settings-dialog.tsx` (above the `DialogFooter`, near the COMMUNITY / YOUR BRAND account groups at `:374-391`) appears on both a computer and a phone with no per-menu code; this satisfies D-05's "gear menu on a computer and the ☰ menu on a phone" because both menus open it. A separate Menu row would need two edits and a second place to keep in step. 44-dot touch targets via `coarse:` like its neighbours.

**How the choice reaches the server:** a cookie **`shaper-tier-view`**, values exactly `free` | `low` | `high` | `live-today`, written from the browser (`document.cookie`, `path=/; SameSite=Lax`) and followed by `router.refresh()` so the layout's handoffs re-run. Works signed in or out, on a phone against the dev server (a cookie is origin-scoped; no storage API needed). The server seam, `devTierView()` in `lib/entitlements-server.ts`:
```typescript
async function devTierView(): Promise<{ choice: TierView } | null> {
  if (!tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })) return null;  // returns BEFORE cookies() in a production build
  …precedence: shaper-tier-view  >  shaper-shop-stand-in (free→free, pro/founder→high)  >  shaper-brand-stand-in (any valid choice→high)  >  null
}
```
It overrides the reader's tier for a signed-in dev account **without ever writing the record** (nothing in the seam imports `db`; the scan test asserts `lib/entitlements-server.ts`'s dev branch has no `insert`/`update`).

**Dead in a production build.** (1) Server: the literal `process.env.NODE_ENV` check at the top of `devTierView()`, the same literal the three stand-ins use and `e2e/prod/brand-stand-in.spec.ts` proves dead. (2) Client: wrap the group's mount in `process.env.NODE_ENV !== "production" && …` *in the client component itself* (Next inlines `NODE_ENV` in client bundles too) and also have the server hand `picker: null` when disabled, so the row can never be drawn from a server answer. (3) Proof: **`e2e/prod/tier-picker.spec.ts`** (runs on `next start`, port 3107; `npm run test:e2e:prod`): with the `shaper-tier-view` cookie set to `high`, a signed-out visitor still sees the free answer (e.g. SUMMARY page 1 keeps today's wordmark — the existing spec's assertions `[data-sheet-part="logo"]` count 1, `[data-sheet-part^="brand-"]` count 0; App Default Settings' YOUR BRAND stays locked, `[data-brand-locked]`), `[data-tier-picker]` has count 0 in the opened dialog, and (stronger than today's specs) a file-system scan of `.next/static/**/*.js` finds no occurrence of the picker's unique marker (`data-tier-picker`) — this proves the code is gone from the client bundle, not merely hidden. Note `next start` loads the founder's `.env.local`, which will carry `SHAPER_TIER_PICKER=1` and `SHAPER_TIERS_LIVE=1` from his Development setting; the picker spec is therefore a *real* test of the NODE_ENV guard.

**Keep or replace the brand stand-in?** **Keep it, and route it through the seam.** The brand stand-in picks *which fixture brand* (ten choices, `BRAND_STAND_IN_CHOICES`), which the picker does not do; nine e2e files depend on it through `e2e/helpers/brand.ts`. What changes is only the *premium meaning*: today the mere presence of the cookie makes a signed-out visitor Pro (`lib/brand-server.ts:55-58`, `lib/rack-stand-in-server.ts:197-199`); after the phase `devTierView()` maps "a valid brand cookie" to `high` when no picker cookie is set. Same for the Shop cookie's `pro`/`founder` → `high`, `free` → `free`. The picker cookie wins when present. Result: zero changes to the 16 existing e2e files that use `brandStandIn`/`shopStandIn`, and one place that decides.

**How the browser suite sets a tier:** a new helper `e2e/helpers/tier.ts` `tierView(page, "low")` that adds the `shaper-tier-view` cookie exactly as `e2e/helpers/brand.ts` does, honoured because `playwright.config.ts` `webServer.env` gains `SHAPER_TIER_PICKER: "1"`. Signed out, the suite's DB is fake (`DATABASE_URL: "postgresql://user:pass@localhost:5432/shaper"`) — the reader must therefore **not touch the database when the visitor is signed out or a picked tier is in force** (it does not; see Pattern 3) or every spec would see a connection error.

## H. What must stay green

**Measured baseline (2026-12-21, this branch):** `npx vitest run` → **351 files, 17,592 passed, 2 skipped, 518 s** (8 min 40 s wall) [VERIFIED: scratch log]. The 11-file scoped run covering every spec named below → 161 tests in 3.7 s.

**Must pass unchanged with the switch off** (they prove today's behaviour; any failure means a leak):
- All geometry/print/export suites — unaffected.
- `lib/founder.test.ts`, `lib/shop/shop-hidden-read.test.ts`, `lib/shop/unhide-action.test.ts`, `lib/db/shop-writes.test.ts` (founder mark, untouched).
- `lib/brand-preference.test.ts` (`brandHandoffFor(premium, …)` keeps its boolean parameter), `lib/shop/shop-stand-in.test.ts`, `components/setup/rack-config.test.ts` (keep `rackShopRowOf({ shop, premium, canUnhide })`'s parameter name — only the *source* of `premium` changes), `components/setup/board-name-prompt.test.ts:51` (still true: the prompt imports no claim reader).
- `lib/export/pro-files-source.test.ts` — keep the local identifier `proFiles` in `export-preview-dialog.tsx` (regexes at `:130-144`).
- **e2e (dev server), with `SHAPER_TIERS_LIVE: "0"` pinned:** every spec that plays a Pro shaper through a stand-in must pass untouched: `e2e/brand-bay.spec.ts`, `brand-settings.spec.ts`, `brand-summary.spec.ts`, `brand-upload.spec.ts`, `brand-wall-logo.spec.ts`, `long-sheet.spec.ts`, `photo-trace.spec.ts`, `pro-files.spec.ts`, `rails-full-size-print.spec.ts`, `shop-display-name*.spec.ts`, `shop-logo.spec.ts`, `shop-make-public.spec.ts`, `shop-mark-on-pages.spec.ts`, `shop-unhide.spec.ts` (the 16 files `git grep -l "brandStandIn|helpers/brand"` returns), plus the shop-stand-in ones. **e2e/prod:** `brand-stand-in.spec.ts`, `long-sheet-locked.spec.ts`, `shop-stand-in.spec.ts`, `three-d.spec.ts` (+ new `tier-picker.spec.ts`).
- **Pin the switch in BOTH Playwright configs.** `next dev` and `next start` load `.env.local`; D-03 puts `SHAPER_TIERS_LIVE=1` there. `playwright.config.ts` `webServer.env` must add `SHAPER_TIERS_LIVE: "0"` (env set in the process wins over `.env*` files — ASSUMED A3, to be confirmed in Wave 0 by a one-line spec asserting the live answer), and `playwright.prod.config.ts` — which deliberately **drops** the whole env block (`const { env: _fakeDevServerEnv, …} = base.webServer`) so `next start` reads the machine's `.env.local` — must re-add `env: { SHAPER_TIERS_LIVE: "0" }` for the same reason. Without this the whole browser suite runs with the new locks on the day Phase 27 draws them.

**Specs that must change (their harness fed the old mark, or they pin its source):**
| Spec | Why | Change |
|---|---|---|
| `lib/premium.test.ts` | deletes with the file | delete; replaced by `lib/entitlements/*.test.ts` |
| `lib/brand/brand-write.test.ts` (`brandWriteAllowed({ sessionClaims: PRO })` cases) | gate becomes async and record-based | rewrite around `has("branding")` with a faked record |
| `lib/shop-logo-server.test.ts:18,46,76` (mocks `clerkClient().users.getUser → publicMetadata`) | the Clerk call is gone | mock the owner query returning a record; assert **no Clerk call is made** |
| `lib/shop/shop-logo.test.ts` (`ownerIsPremium`) | function removed or re-pointed | pin `shopLogoFor({ premium })` as-is; add the join's shape test |
| `lib/db/shop-logo-queries.test.ts` | query gains a join | update the pinned shape; `ownerId` still leaves only `shopLogoOwnerOf` |
| `lib/db/ownership.test.ts:520,558,564,566` (regexes name `isPremiumClaims(sessionClaims)`) | callers change | retarget to the reader call; keep the ordering assertions: refusal before any `db.select/update` in `setModelPublic` (`:558-560`), decision before `db.insert(` in `saveModel` (`:519-523`) |
| `lib/db/import-designs-action.test.ts:253,278`, `lib/shop/public-board-needs-name.test.ts:92,150,189,213` (`sessionClaims = { metadata: { plan: "pro" } }`) | the claim no longer grants | give the mocked reader/record a high-tier grant instead; add the inverse test (claim present, no record ⇒ public) |
| `components/brand/brand-source.test.ts:92-95` (`importsOf(read("lib/premium.ts"))`) | file gone | point at `lib/entitlements/tier-table.ts`, `reader.ts`; keep the client-import ban on the new server file |
| `lib/db/account-deletion.test.ts`, `lib/clerk-webhook.test.ts` | one more table | § E |
| `lib/billing/stripe-isolation.test.ts:254,283` | uses `"lib/premium.ts"` only as an invented path string | no change needed (strings, not files) [VERIFIED] |

## I. Delivery and go-live order (D-12)

**Is Phase 25 expected to go live alone?** Not stated. The facts: branch `turn-on-pro` is unpushed and Phase 24 is not on main [VERIFIED: gitStatus "Current branch: turn-on-pro"; STATE.md "last commit 35a9d524, NOT pushed" (memory)]; ROADMAP's v1.8 line says it "lands in nine steps, each safe to ship on its own" [VERIFIED: ROADMAP.md:21]. The *code* is safe to ship alone (switch off = today's site); what is not free is the **chore it creates while it is live alone**: until go-live every new Pro account needs "set the Clerk mark, re-run the move script" (D-11). Listed as open question 1 with a recommendation.

**Founder's production steps, in the CLAUDE.md § Database file-rule form (agents type none of these, read or name no file, and never push):**
1. He writes his hand-made file at the repo root with the production branch's `DATABASE_URL` and `DATABASE_URL_UNPOOLED` from Neon's console, plus one line with the production Clerk instance's secret key from Clerk's dashboard. (Next reads any `.env.production*` file in local production builds — he names it something else and deletes it when done.)
2. **Before:** `CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts` → expect `account_entitlements missing (0 of 6 columns)`, exit 1.
3. **Migrate:** `MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate`.
4. **Read back:** the same check → `account_entitlements: … (6 of 6 columns)`, exit 0, `drizzle migrations recorded:` up by one (Drizzle's success line alone proves little).
5. **Move:** `MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production` → he reads the counts.
6. **Read back the move:** the same with `--check` → `marked in Clerk and held in the record: n of n`, mismatch counts 0, exit 0. Run it **again immediately before the push**: a mark set between steps 5 and the deploy would otherwise lose Pro at the deploy (the new code ignores the mark).
7. Delete the file. Then (his word) the push; poll a server-rendered marker to confirm the deploy; sign in as a hand-marked account (logo, private boards, Pro files) and as a free account (new board public) — the live "exactly as before" check (success criterion 1).
8. **Rollback is safe by design (D-09):** Vercel Instant Rollback to the previous deployment returns to code that reads the *still-present* Clerk mark, so no one loses Pro either way.

Order of the Vercel settings: `SHAPER_TIERS_LIVE` stays **unset in Production and Preview**; set to `1` in Development only; `SHAPER_TIER_PICKER=1` in Development only.

## J. Security (ASVS L1, block on high) — threats for each plan's `<threat_model>`

`security_enforcement: true`, `security_asvs_level: 1`, `security_block_on: "high"` [VERIFIED: .planning/config.json:47-49].

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes (the identity every check trusts) | Clerk `auth()` userId only; no id from the client |
| V3 Session Management | yes (a stale token is no longer the source of tier) | tier is read per request from the record, not the token |
| V4 Access Control | **yes — the heart of the phase** | one reader; server decides; client display only; fail closed on public-ness |
| V5 Input Validation | yes | cookie values by exact allow-list (`tierViewChoice`); record text by allow-list; script options by pure parser |
| V6 Cryptography | no new crypto | no hand-rolled signing (rejected option 2) |
| V7 Error Handling / Logging | yes | scripts and logs print counts and error kinds only, never ids/emails/keys/hosts |
| V8 Data Protection | yes | the record is personal data tied to an account: deleted with the account; script never prints it |
| V14 Configuration | yes | switch default-off, Preview belt, dev flags dead in production, no secret in the repo |

### Known Threat Patterns for this stack
| # | Threat | STRIDE | Severity | Mitigation + test |
|---|--------|--------|----------|-------------------|
| T1 | A hand-set `{"plan":"pro"}` in Clerk's dashboard grants Pro (the retired back door, success criterion 2) | Elevation | **high** | The reader takes no claims; the move script is the only reader of the mark and writes only when the founder runs it; § D scan test + the runtime test (claim present, record null ⇒ free); `hand-mark.ts` importable only by the script and the planner |
| T2 | The dev picker or stand-in cookies leak into production (anyone sets `shaper-tier-view=high`) | Elevation | **high** | `devTierView()` returns before `cookies()` unless `process.env.NODE_ENV !== "production"` (literal); server hands `picker: null`; client mount guarded by the same literal; `e2e/prod/tier-picker.spec.ts` incl. a `.next/static` scan |
| T3 | The go-live switch defaults ON or turns on by accident (a free account gets new locks, or a Pro account loses features) | Tampering/DoS | **high** | Exactly `"1"` is on; unset/other = off; `VERCEL_ENV=preview` forces off; the § C table pins "none/off ⇒ every new-lock feature `true`"; the founder keeps it unset in Production/Preview |
| T4 | **A failed record read is treated as "free", so a Pro shaper's board is saved PUBLIC** (private design published to the Shop — irreversible exposure, ARCHITECTURE §4.4 option D) | Information disclosure | **high** | `resolveEntitlements()` reports `unreadable`; first save, duplicate, import and Make-private **throw/refuse** on `unreadable`; display handoffs fall back free + `unreadable: true`. Test: record read rejects ⇒ `saveModel` first save throws and nothing is inserted |
| T5 | A stale token after a tier change | Spoofing/Elevation | medium | Not applicable by design: no token read. But the **layout handoff is stale after a client-side navigation** until the layout re-renders; server checks re-read, so staleness only affects drawing. Test: a server check never consumes a handoff value |
| T6 | The move script prints personal data (ids, names, emails) or the Clerk/DB secret | Information disclosure | **high** | Counts only (D-13); fixed-sentence failures with error kind/code only; `--verbose` appends only the driver message the way `check-preference-columns.ts` does; key never printed, only its kind; a source-scan test over the script (no `console.*` of a user/row value) |
| T7 | Deleting an account leaves its record behind | Repudiation/Info | medium | Fifth statement in the `db.batch`; `account-deletion.test.ts` schema-scan fails if omitted (success criterion 4) |
| T8 | A client value is trusted by a server check | Tampering | **high** | Server actions never accept a tier/flag/premium param; `ownership.test.ts` already pins "never accepts a client-supplied owner"; add: no exported server action's parameter list contains `premium`, `tier`, `plan`, `features`, `proFiles` |
| T9 | A Preview deployment reads production with tiers on | Tampering | **high** | `VERCEL_ENV=preview` ⇒ off regardless of the variable; Preview env left unset (D-02); the production table exists before any preview of this branch (D-12 order) — a preview before migration would see "relation does not exist" and hit T4's refuse path |
| T10 | The move script overwrites a later phase's row, or a re-run re-grants an un-marked account | Tampering | **high** | `ON CONFLICT DO NOTHING`; script writes only `grant_*`; never deletes; planner tests for "left alone" |
| T11 | `--check` hides a mismatch behind a success line | Repudiation | medium | exit 1 on any missing/differing row; counts compared as `x of y` like `seed-blanks.ts` |
| T12 | A production secret ends up in a repo file, a plan or a log | Info | **high** | secret only in the founder's hand-made file; script reads it from `process.env` after `loadEnvFile`; `.env*` never named in the plan |
| T13 | The record gets a tier the reader doesn't know (bad text) and locks a paying shaper out, or elevates | Tampering | medium | allow-list in the reader; unknown text ⇒ free; `check-preference-columns` reads columns only |
| T14 | The picker's cookie lets a *signed-in dev account* write data as a different tier | Tampering | low | dev-only, never writes the record; the saves it permits are the same saves that tier could make |

## Common Pitfalls

### Pitfall 1: Failing open on a failed read
**What goes wrong:** the new per-request read throws (Neon blip, or `account_entitlements` not there yet on a Preview), the wrapper catches it and answers "free", and `saveModel` stores a Pro shaper's private design with `isPublic: true`.
**Why it happens:** today's reader cannot fail (it reads a token), so every existing caller has no failure branch.
**How to avoid:** `unreadable` is a first-class output (T4). Public-creating paths refuse; display falls back and flags it. Mirror the brand handoff's `unreadable` kind (`lib/brand-preference.ts:213`) rather than inventing a state.
**Warning signs:** a `catch` that returns an entitlements object with no flag.

### Pitfall 2: The browser suite silently runs with tiers on
**What goes wrong:** the founder's `.env.local` (Development: switch on) is loaded by `next dev` *and* by `next start` in `npm run test:e2e:prod`; the suite then runs the new locks.
**How to avoid:** pin `SHAPER_TIERS_LIVE: "0"` in both Playwright configs (§ H); Wave-0 spec asserts the pinned answer.

### Pitfall 3: The move happens, then a mark is set, then the deploy
**What goes wrong:** an account marked after step 5 loses Pro at the deploy (the new code ignores the mark).
**How to avoid:** re-run the move and `--check` immediately before the push (§ I step 6).

### Pitfall 4: A stand-in keeps answering "premium" on its own
**What goes wrong:** one of the four stand-in branches (§ A4) is left reading the brand cookie directly, so the client says free while the server says Pro in a spec — or worse, a stand-in grants in a way production can't be tested for.
**How to avoid:** funnel all four through `devTierView()`; the old-mark scan can't catch these (no mark involved), so add a source test: only `lib/entitlements-server.ts` may read `BRAND_STAND_IN_COOKIE`/`SHOP_STAND_IN_COOKIE` for a *tier* decision (the brand cookie is still read for *which brand*).

### Pitfall 5: `unreadable` brand used to keep the Pro files open
**What goes wrong:** today a Pro shaper whose brand failed to load still has the files (`proFiles = handoff.kind !== "locked"`, `components/brand-provider.tsx:238`). After the split the files come from the tier handoff; if someone keeps `proFiles` derived from the brand kind, a free account with an `unreadable` brand (impossible today, since free accounts never read the brand) could unlock the buttons.
**How to avoid:** delete `proFiles`/`premium` from `BrandContextValue` (the old-mark scan does not, so add a test that the context type has neither key).

### Pitfall 6: Sending `Infinity` or a `Set` through the layout handoff
**How to avoid:** `EntitlementsHandoff` is plain JSON (`features: FeatureId[]`, `null` = no limit), as § D.

### Pitfall 7: `ownership.test.ts` ordering
`setModelPublic`'s test asserts the refusal appears before the first `db.select/update` (`lib/db/ownership.test.ts:555-560`); a tier read via a helper is fine only if the helper call is the first statement the refusal depends on and is not itself written as `db.select(`. Keep the read inside `lib/db/queries.ts`.

### Pitfall 8: Vitest never sees the script's tests
Tests under `scripts/` or `app/` or `.tsx` are silently excluded (`vitest.config.ts:7`). Everything testable goes under `lib/` or `components/` as `.test.ts`.

### Pitfall 9: Journal `when` older than the last migration
A hand-edited `_journal.json` with an earlier `when` is silently skipped by `drizzle-kit migrate` (memory: "drizzle applies only entries newer than the last recorded"). Use `npm run db:generate`'s output.

## Code Examples

### The old-mark reader, confined (`lib/entitlements/hand-mark.ts`)
```typescript
// The ONLY file in the repository that may say what the old Pro mark looked like. Imported by scripts/move-hand-marks.ts
// and lib/entitlements/move-plan.ts alone (lib/entitlements/old-mark.test.ts holds that).
import { FOUNDER_ROLE } from "@/lib/founder";   // the constant only; lib/founder.ts's claims reader stays out of here
export function handMarkOf(publicMetadata: unknown): "pro" | null {
  if (typeof publicMetadata !== "object" || publicMetadata === null) return null;
  return (publicMetadata as { plan?: unknown }).plan === "pro" ? "pro" : null;
}
export function siteOwnerMarkOf(publicMetadata: unknown): boolean {
  if (typeof publicMetadata !== "object" || publicMetadata === null) return false;
  return (publicMetadata as { role?: unknown }).role === FOUNDER_ROLE;
}
```
(`"pro"` here is the literal today's mark carries — `PREMIUM_PLAN = "pro"` [VERIFIED: lib/premium.ts:13].) Note: `lib/entitlements/hand-mark.ts` importing `@/lib/founder` is fine for the scan (it only bans the *old-mark* shapes); the `isFounderClaims` claims reader is untouched.

### How a server action asks (replacing `app/design/actions.ts:167`)
```typescript
const { userId } = await auth();
if (!userId) throw new Error("Sign in to save a board.");
const { entitlements, unreadable } = await resolveEntitlements();
if (unreadable) throw new Error("Couldn't check your plan just now. Try saving again.");   // never guess "free ⇒ public"
const isPublic = !entitlements.has("private-by-default");
```
(`await auth()` stays first, so the ordering test at `lib/db/ownership.test.ts:~100` — `auth()` before any `db.` call — still holds.)

### Layout (one more handoff in the existing `Promise.all`, `app/layout.tsx:83-90`)
```typescript
const [..., brandHandoff, communityHandoff, entitlementsHandoff] = await Promise.all([..., resolveEntitlementsHandoff()]);
// <EntitlementsProvider handoff={entitlementsHandoff}> goes OUTSIDE BrandProvider so the brand and community providers' consumers can read it.
```

### Shop logo owner check without Clerk
```typescript
const owner = await shopLogoOwnerOf(boardId);   // now also { grantTier, grantEndsAt } from the LEFT JOIN
if (owner === null || !shopLogoNeedsPremiumCheck(owner)) return null;
const owns = entitlementsFor({ record: owner.record, switchOn: switchIsOn(process.env.SHAPER_TIERS_LIVE, process.env.VERCEL_ENV), view: null, now: new Date() });
if (!owns.has("shop-logo")) return null;        // dev stand-in path unchanged (fixture owners)
```
(`view: null` on purpose: the picker changes the *viewer's* tier, never another account's.)

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Pro = a boolean from a hand-set Clerk mark in the token | Tier read from the app's own record by one reader | this phase | Hand-marks stop being a grant; Stripe (Phase 29) can write the record |
| Clerk Billing `pla`/`fea` claims (ARCHITECTURE.md) | Stripe directly | 2026-12-20 founder ruling | ARCHITECTURE's `from-claims.ts` is superseded; no billing claim exists |
| Token mark for no-network reads (SUMMARY rail table) | Record read, memoised per request | this research | § B |
| Shim for `isPremiumClaims` (ARCHITECTURE §0.2) | Deleted in the phase's last wave | this research | success criterion 3 can be a plain "nothing reads it" test |

**Deprecated/outdated within the repo:** `useBrand().premium` and `.proFiles`; `ownerIsPremium(publicMetadata)`; the Clerk `users.getUser` call per preview; `lib/premium.ts`.

## Runtime State Inventory

(This is not a rename, but the old mark is *retired*, which has the same "files vs live state" shape. Answered explicitly.)

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Clerk public metadata `{"plan":"pro"}` on N hand-marked accounts (count unknown to the repo — the move script reads it) and `{"plan":"pro","role":"founder"}` on the site owner's account, on **both** Clerk instances [CITED: lib/founder.ts:5-6] | **Data migration**: the move script (§ F). Marks are *left in Clerk* until Phase 32 (D-09) |
| Live service config | Clerk dashboard session-token template carrying `metadata` (outside git) | None — keep it; `role` still rides in it |
| OS-registered state | None — verified by `git grep` for launchd/pm2/cron in repo: none relevant | None |
| Secrets / env vars | New: `SHAPER_TIERS_LIVE` (unset in Prod/Preview, `1` in Development), `SHAPER_TIER_PICKER` (Development + Playwright only), `CLERK_SECRET_KEY` in the founder's hand-made file for the move | Founder sets in Vercel; agents never touch env files |
| Build artifacts | `drizzle/meta/_journal.json` + `0021_snapshot.json`; `.next` | Generated by `npm run db:generate` |

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v24.19.0 | — |
| tsx | script + scratch | ✓ | 4.23.12 | — |
| drizzle-kit | migration (executor generates; founder migrates) | ✓ | 0.31.10 | — |
| vitest | unit tests | ✓ | 4.1.11 (518 s full run measured) | — |
| Vercel CLI | founder's env steps | ✓ | 60.1.3 (`npx --no-install vercel --version`) | dashboard |
| Playwright browsers | e2e (executor-time) | not probed (rule: no Playwright runs) | — | `npx playwright install chromium webkit` |
| Neon production / dev DB | migration, move | not touched (rule) | — | founder-run, § I |
| Clerk production secret | move script | founder-supplied | — | none (the move cannot run without it) |

**Missing dependencies with no fallback:** none for planning. **With fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.11 (unit, node environment); Playwright 1.63 (browser) |
| Config file | `vitest.config.ts` (include `lib/**/*.test.ts`, `components/**/*.test.ts` only); `playwright.config.ts`, `playwright.prod.config.ts` |
| Quick run command | `npx vitest run lib/entitlements lib/db/account-deletion.test.ts lib/db/ownership.test.ts lib/clerk-webhook.test.ts lib/brand lib/shop components/brand components/setup` (scoped; seconds) |
| Full suite command | `npm test` → measured **351 files / 17,592 tests / 518 s** today; browser: `npm run test:e2e` (own server on 3100), `npm run test:e2e:prod` (builds, port 3107 — run from the main checkout) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TIER-07 | Table holds the founder's numbers and gating; a feature moves with one edit | unit | `npx vitest run lib/entitlements/tier-table.test.ts` | ❌ Wave 0 |
| TIER-07 | Pure files import nothing (Rule 1 spirit) | source-scan | `npx vitest run lib/entitlements/purity.test.ts` | ❌ Wave 0 |
| SRV-02 | Switch-off table (today's Pro / today's free; no new lock) | unit | `npx vitest run lib/entitlements/reader.test.ts` | ❌ Wave 0 |
| SRV-02 | Picker overrides record and switch; `live-today` evaluates the real record | unit | same file | ❌ Wave 0 |
| SRV-02 | Hand-set claim + no record ⇒ free (runtime) | unit (mocked `auth`) | `npx vitest run lib/entitlements-server.test.ts` | ❌ Wave 0 |
| SRV-02 | Failed read ⇒ saves refuse, display falls back free + flag | unit | same | ❌ Wave 0 |
| SRV-02 | Nothing reads the old mark; `lib/premium.ts` gone; hand-mark importers confined | source-scan | `npx vitest run lib/entitlements/old-mark.test.ts` | ❌ Wave 0 |
| SRV-02 | Each server check asks the reader (saveModel, duplicateModel, setModelPublic, importMyDesigns, brand ×3, brand handoff, community, shop logo) | source-scan + unit | `npx vitest run lib/db/ownership.test.ts lib/db/import-designs-action.test.ts lib/shop/public-board-needs-name.test.ts lib/brand/brand-write.test.ts lib/shop-logo-server.test.ts` | ✅ (to be updated) |
| SRV-02 | Move planner: idempotent, never overwrites, site owner, ignores wrong marks | unit | `npx vitest run lib/entitlements/move-plan.test.ts` | ❌ Wave 0 |
| SRV-02 | Move script prints counts only; refuses bad options/key mismatch | unit + source-scan | `npx vitest run lib/entitlements/move-script-source.test.ts` | ❌ Wave 0 |
| SRV-02 | Deletion batch includes the new table | unit | `npx vitest run lib/db/account-deletion.test.ts lib/clerk-webhook.test.ts` | ✅ (to be updated) |
| SRV-02 | Shop logo reads the tier from the owner join, no Clerk call | unit | `npx vitest run lib/shop-logo-server.test.ts lib/db/shop-logo-queries.test.ts` | ✅ (to be updated) |
| Switch (C5) | Dev picker draws four choices, signed in and out, changes what the page shows | e2e (dev) | `npx playwright test e2e/tier-picker.spec.ts --project=desktop --project=iphone` | ❌ Wave 0 |
| Switch (C5) | Picker and cookie are dead in a production build; marker absent from `.next/static` | e2e (prod) | `PW_PROD_PORT=3107 npx playwright test -c playwright.prod.config.ts e2e/prod/tier-picker.spec.ts` (after `npm run build` from the main checkout) | ❌ Wave 0 |
| SC1 | Today's behaviour unchanged with switch off | e2e (dev) + unit | the 16 brand/shop specs of § H | ✅ |
| Production steps | Column read-back for the new table | script (founder) | `CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts` | ✅ (extend) |

### Sampling Rate
- **Per task commit:** the scoped vitest command above (seconds).
- **Per wave merge:** `npm test` full (≈ 9 min) + the touched Playwright specs with `PW_PORT` unique per executor.
- **Phase gate:** full vitest green, the full browser suite once (memory: "full suite once per phase before the push"), `npm run test:e2e:prod`, `npm run lint`, code review first.

### Wave 0 Gaps
- [ ] `lib/entitlements/{tier-table,reader,move-plan,old-mark,purity}.test.ts` and `lib/entitlements-server.test.ts`
- [ ] `e2e/tier-picker.spec.ts`, `e2e/prod/tier-picker.spec.ts`, `e2e/helpers/tier.ts`
- [ ] A spec/assertion confirming `SHAPER_TIERS_LIVE: "0"` in `webServer.env` beats a `.env.local` that says `1` (A3)
- [ ] `playwright.config.ts` env additions (`SHAPER_TIERS_LIVE: "0"`, `SHAPER_TIER_PICKER: "1"`) and `playwright.prod.config.ts` pinned env
- [ ] No framework install needed.

## Security Domain
See § J (table above). All findings tagged high are blocking per `security_block_on: "high"`.

## Edge Coverage (for the SPEC)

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

## Prohibitions (for the SPEC)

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

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A primary-key read over Neon's HTTP driver costs the same class as the seven parallel preference reads the layout already makes (no latency number was measured; no DB touched) | § B | A slower layout; mitigated by running in the existing `Promise.all` and by `cache()`; revisit only if measured |
| A2 | The Development env file the founder's Mac already holds includes a `CLERK_SECRET_KEY` for the development Clerk instance (file not read) | § F | The dev run of the script would need the key added to the file the same way the production one is |
| A3 | A variable set in Playwright's `webServer.env` (or in the `next start` process env) overrides the same name in `.env.local` | § C, H | The suite would run with the switch on from `.env.local`; Wave 0 includes a confirming assertion |
| A4 | `React.cache()` inside a Server Action invocation memoises within that invocation | § B | One extra read per action that asks twice — harmless; actions should ask once |
| A5 | "System Environment Variables" are enabled on the Vercel project (so `VERCEL_ENV` exists at runtime) | § C | The Preview belt does nothing; the primary control (variable unset in Preview) still holds |
| A6 | The low tier's new boards default to *public* (LIMIT-01 says low: "up to 5 private" and only high "private by default") | § D `private-by-default: "high"` | One word in the table; ask in open question 3 |
| A7 | Clerk's `getUserList` with `orderBy: "+created_at"` and offset paging returns a stable enough sequence (de-dupe covers the rest) | § F | A rare double count; `--check` still compares by id |
| A8 | Clerk production secret is not obtainable by the founder from `vercel env run` (it may be marked Secret/Sensitive like the Postgres URLs) — so the hand-made file carries it | § F | If it *is* readable, the file rule still works; only a convenience is lost |
| A9 | The `NODE_ENV` literal is eliminated from client bundles in a production build (so the picker's client code is absent) | § G | The `.next/static` marker scan in the prod spec is exactly the test that would catch it |
| A10 | The picker group in the dialog does not disturb existing dialog specs (none counts dialog groups; `e2e/app-settings.spec.ts` counts roles inside the *menu*) | § G, H | A spec fails in Wave 0 and the planner adjusts; low risk |

## Open Questions (RESOLVED)

### Rulings (the founder, 2026-12-21)

| # | Ruling | Decision |
|---|---|---|
| 1 | Hold Phase 25 and ship it with Phase 26 — NOT on its own (the recommendation was declined) | D-14 |
| 2 | `--remove-unmarked` flag as recommended; a normal run never removes | D-15 |
| 3 | Low tier: new boards start public, as recommended | D-16 |
| — | `VERCEL_ENV=preview` forces the switch off (planning default) | D-17 |


1. **Does Phase 25 go live on its own, or with later phases?** — CONTEXT/ROADMAP say each step is "safe to ship on its own" and D-12 describes a standalone order, but nothing says whether the founder wants it live before go-live. What's unclear: while live alone, every account he marks Pro by hand needs "mark, then re-run the move script" (D-11). **Recommendation: ship it on its own once verified** — it rehearses the production migration, the move and the read-back long before go-live, and retires the back door early; the chore is small if he marks accounts rarely. If he marks accounts often, hold it and ship with Phase 26.
2. **If he removes `{"plan":"pro"}` from an account in Clerk after it was moved, should the next run take Pro away?** D-09/D-11 cover adding, not taking back (the "Free accounts" tool is a later to-do). **Recommendation: yes, through an explicit `--remove-unmarked` flag** that deletes only rows whose `grant_source` is `'hand-mark'` (never `'site-owner'`, never anything a later phase wrote) and prints a count; a normal run never removes. Until he rules, `--check` reports the count but does not fail on it.
3. **Do new boards on the low tier start public or private?** LIMIT-01 says only the high tier is "private by default". **Recommendation: low = public by default (can be made private up to 5)**, encoded as `"private-by-default": "high"`; a one-word change if he wants otherwise. (Phase 28 builds the behaviour; the table needs the answer now.)

## Sources

### Primary (HIGH confidence)
- Repository files read this session (cited file:line above) — `lib/premium.ts`, `lib/founder.ts`, `lib/brand-server.ts`, `lib/brand/brand-write.ts`, `lib/brand/brand-stand-in.ts`, `lib/community-server.ts`, `lib/shop-logo-server.ts`, `lib/shop/shop-logo.ts`, `lib/db/shop-logo-queries.ts`, `lib/db/account-deletion.ts` (+ test), `lib/db/schema.ts`, `lib/db/client.ts`, `app/design/actions.ts`, `app/actions/{account,brand}.ts`, `app/layout.tsx`, `app/page.tsx`, `components/{brand-provider,settings-menu,app-settings-dialog,app-settings-provider}.tsx`, `playwright{,.prod}.config.ts`, `e2e/prod/brand-stand-in.spec.ts`, `scripts/{check-preference-columns,seed-blanks,export-saved-boards,stripe-catalog}.ts`, `drizzle/*`, `vitest.config.ts`, `.planning/{REQUIREMENTS,ROADMAP,STATE}.md`, research ARCHITECTURE/SUMMARY/PITFALLS, Phase 24 CONTEXT and STRIPE-ANSWERS.
- `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md` (NEXT_PUBLIC inlining; server env at runtime) and `…/01-getting-started/06-fetching-data.md:546-615` (`React.cache`, per-request scope).
- `node_modules/@clerk/backend/dist/api/endpoints/UserApi.d.ts`, `node_modules/@clerk/shared/dist/types/pagination.d.ts`, `node_modules/@clerk/nextjs/dist/types/server/index.d.ts:5`.
- Scratch runs under `/private/tmp/claude-501/s/241440192481/scratchpad/research25/` — full `npx vitest run` log (351 files, 17,592 passed, 2 skipped, 518 s) and `clerk-import.ts` (createClerkClient reachable under tsx).

### Secondary (MEDIUM confidence)
- clerk.com/docs/guides/sessions/customize-session-tokens — 60-second refresh, ~1.2 KB custom-claim budget.
- clerk.com/docs/guides/users/extending — metadata kinds (private not readable on frontend), 8 KB limit.
- clerk.com/docs/guides/how-clerk-works/system-limits — Backend API 2000 req/10 s (production), 100 req/10 s (development).
- vercel.com/docs/environment-variables/system-environment-variables — `VERCEL_ENV` values, runtime availability.
- neon.com/docs/serverless/serverless-driver — HTTP fastest for single queries; no latency figures.

### Tertiary (LOW confidence)
- None used for a recommendation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — nothing new; versions read from the repo/CLI this session.
- Architecture / gate inventory: HIGH — every site opened; only the stand-ins' fixture details are summarised.
- Read-path recommendation: MEDIUM — decided on counted reads and existing tests, but no Neon latency was measured (A1).
- Env/Playwright precedence: MEDIUM — reasoned from Next's docs, confirmed by a Wave-0 check (A3).
- Pitfalls: HIGH for 1–2, 4, 8 (grounded in code); MEDIUM for 3, 9 (process).

**Research date:** 2026-12-21
**Valid until:** 2027-01-20 (stable; revisit if Phase 24's catalogue types change `lib/billing`'s `Tier` — today `export type Tier = "low" | "high";` [VERIFIED: lib/billing/stripe-catalog.ts:20] — the entitlements `TierId` adds `"free"` and must stay assignable)
