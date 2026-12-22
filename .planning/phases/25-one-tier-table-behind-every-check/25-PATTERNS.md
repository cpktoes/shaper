# Phase 25: One Tier Table Behind Every Check - Pattern Map

**Mapped:** 2026-12-21
**Files analyzed:** 33 (14 new, 19 modified/deleted)
**Analogs found:** 31 / 33 (the two without one are the picker's `e2e/prod` bundle scan and the "no `clerkClient` call" assertion; both extend an existing spec)

Names are the ones in CONTEXT/RESEARCH: `account_entitlements`, `SHAPER_TIERS_LIVE`, `SHAPER_TIER_PICKER`, `shaper-tier-view`, `scripts/move-hand-marks.ts`, `--remove-unmarked` (D-15), `grant_source` values `hand-mark` / `site-owner`. "Founder" means only the site owner's `role: "founder"` mark; pre-go-live accounts are "founding shapers".

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `lib/entitlements/tier-table.ts` (new) | utility (pure table) | transform | `lib/premium.ts` (pure, imports nothing) | role-match |
| `lib/entitlements/reader.ts` (new) | utility (pure reader) | transform | `lib/premium.ts` + `lib/brand/brand-stand-in.ts` `brandStandInEnabled` | role-match |
| `lib/entitlements/move-plan.ts`, `hand-mark.ts` (new) | utility (pure script brain) | batch/transform | `lib/blanks/prune.ts` (`readSeedOptions`), `lib/premium.ts` | role-match |
| `lib/entitlements/*.test.ts` (tier-table, reader, move-plan, purity) | test | transform | `lib/premium.test.ts`; `components/brand/brand-source.test.ts:92-95` (`importsOf` = `[]`) | exact |
| `lib/entitlements/old-mark.test.ts` (new) | test (source scan) | file-I/O | `lib/units-isolation.test.ts`, `lib/billing/stripe-isolation.test.ts:246-262` (invented offenders) | exact |
| `lib/entitlements-server.ts` (+ `.test.ts`) (new) | service (server wrapper) | request-response | `lib/brand-server.ts` `resolveBrandHandoff` (:53-64) and `lib/shop-logo-server.ts` (`cache()` at :98) | exact |
| `lib/db/schema.ts` (+ `accountEntitlements`) | model | CRUD | `userPreferences` / `userBlanks` in same file | exact |
| `drizzle/0021_account_entitlements.sql` + meta | migration | batch | `drizzle/0012_user_blanks.sql`, `0020_blank_curves.sql` | exact |
| `lib/db/queries.ts` (+ `readAccountEntitlement`) | service (query) | CRUD read | existing owner-scoped reads in `lib/db/queries.ts` | exact |
| `lib/db/shop-logo-queries.ts` (LEFT JOIN) | service (query) | request-response | itself, `shopLogoOwnerOf` :23-38 | exact |
| `lib/shop-logo-server.ts`, `lib/shop/shop-logo.ts` | service | request-response | themselves (drop Clerk call :87, `ownerIsPremium` :34) | exact |
| `lib/db/account-deletion.ts` (+ test, `lib/clerk-webhook.ts` type) | service | batch | itself :34-64 | exact |
| `scripts/move-hand-marks.ts` (new) | script | batch + file-I/O | `scripts/seed-blanks.ts` (:80-125), `scripts/export-saved-boards.ts`, `scripts/stripe-catalog.ts` (`--live` key guard) | exact |
| `scripts/check-preference-columns.ts` (+ eighth line) | script | read-only check | itself, `model_ratings` block ~:289-361 | exact |
| `app/design/actions.ts` (:167, :357, :478-487) | controller (server action) | request-response | itself | exact |
| `app/actions/account.ts` (:149-211) | controller | request-response | itself | exact |
| `lib/brand/brand-write.ts` -> async `has("branding")` (+ `app/actions/brand.ts` :68,:95,:118) | middleware (gate) | request-response | itself :11-14 | exact |
| `lib/brand-server.ts`, `lib/community-server.ts`, `lib/rack-stand-in-server.ts`, `lib/shop-logo-server.ts` stand-ins | service | request-response | `lib/brand-server.ts:53-64` | exact |
| `components/entitlements-provider.tsx` (new) + `app/layout.tsx` `Promise.all` | provider | request-response | `components/brand-provider.tsx` (handoff provider) | exact |
| `components/brand-provider.tsx` (remove `premium`, `proFiles`) | provider | request-response | itself :53-66, :238 | exact |
| Client readers: `board-rack.tsx`, `rack-caption.tsx`, `rack-card-menu.tsx`, `board-name-prompt.tsx`, `display-name-dialog.tsx`, `display-name-field.tsx`, `three-d-screen.tsx`, `export-preview-dialog.tsx` | component | request-response | themselves (keep local `proFiles` name; keep `rackShopRowOf({ shop, premium, canUnhide })` parameter) | exact |
| `components/tier-picker.tsx` (new) + `components/app-settings-dialog.tsx` mount | component | event-driven | `components/app-settings-dialog.tsx` COMMUNITY / YOUR BRAND groups (:374-391) | role-match |
| `lib/premium.ts`, `lib/premium.test.ts` (delete, last wave) | utility | transform | n/a (deletion) | n/a |
| `lib/brand/brand-source.test.ts:92-95`, `lib/db/ownership.test.ts` (:520-566), `lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`, `lib/brand/brand-write.test.ts`, `lib/shop-logo-server.test.ts`, `lib/db/shop-logo-queries.test.ts` | test | transform | themselves | exact |
| `e2e/helpers/tier.ts` (new) | test helper | event-driven | `e2e/helpers/brand.ts` (`brandStandIn` cookie helper) | exact |
| `e2e/tier-picker.spec.ts` (new) | test | event-driven | `e2e/brand-settings.spec.ts` | role-match |
| `e2e/prod/tier-picker.spec.ts` (new) | test | event-driven | `e2e/prod/brand-stand-in.spec.ts` | exact (bundle scan has no analog) |
| `playwright.config.ts`, `playwright.prod.config.ts` | config | n/a | themselves (`webServer.env`, lines 57-98) | exact |

## Pattern Assignments

### `lib/entitlements/tier-table.ts`, `reader.ts` (pure)

**Analog:** `lib/premium.ts` (lines 1-21): doc comment, no imports, tiny exported function, unknown shape returns the safe answer.
```typescript
export const PREMIUM_PLAN = "pro";
export function isPremiumClaims(claims: unknown): boolean {
  if (typeof claims !== "object" || claims === null) return false;
  ...
  return (metadata as { plan?: unknown }).plan === PREMIUM_PLAN;
}
```
Copy: header comment, zero imports, "anything unknown is free". The new reader has no claims argument (RESEARCH Pattern 2). Table and reader shapes are in RESEARCH § Architecture Patterns 1-2 and § D; use them verbatim (`FEATURES` min-tier map, `LIMITS` 3/0, 25/5, 100/100, `private-by-default: "high"` per D-16).

**Env helpers analog:** `lib/brand/brand-stand-in.ts:20-30`:
```typescript
export const BRAND_STAND_IN_ENV = "SHAPER_BRAND_STAND_IN";
export const BRAND_STAND_IN_COOKIE = "shaper-brand-stand-in";
export function brandStandInEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}
```
`tierViewEnabled` has this exact shape; `switchIsOn(flag, vercelEnv)` = `flag === "1" && vercelEnv !== "preview"` (D-17).

**Purity test analog:** `components/brand/brand-source.test.ts:92-95`:
```typescript
it("the premium reader imports nothing", () => {
  expect(importsOf(read("lib/premium.ts"))).toEqual([]);
});
```
Retarget to `lib/entitlements/tier-table.ts` and `reader.ts`. Only `.test.ts` under `lib/**` and `components/**` run (vitest.config.ts:7); every helper the scripts need lives under `lib/`.

### `lib/entitlements-server.ts` (server wrapper)

**Analog:** `lib/brand-server.ts:53-64`, the dev seam and the signed-out branch:
```typescript
export async function resolveBrandHandoff(): Promise<BrandHandoff> {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    if (brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })) {
      return standInHandoff();
    }
    return { kind: "locked" };
  }
  return brandHandoffFor(isPremiumClaims(sessionClaims), () => readBrandOrUnreadable(() => readBrandPreference(userId)));
}
```
Copy: literal `process.env.NODE_ENV` / flag property accesses (never through a variable; Next inlines the literal), signed-out returns before any DB read, `readBrandOrUnreadable` wrapper = the model for `unreadable` (RESEARCH T4: public-creating paths refuse on `unreadable`). Wrap in `cache()` from react as `lib/shop-logo-server.ts:98` does. Replace `sessionClaims` with the record read; cookies read only after the NODE_ENV guard.

### `lib/db/schema.ts` + `drizzle/0021_account_entitlements.sql` + `lib/db/queries.ts`

**Analogs:** `userPreferences` (`clerkUserId: text("clerk_user_id").primaryKey()`), timestamps `{ withTimezone: true }.defaultNow().notNull()` as in `userBlanks` / `modelRatings`; SQL shape from `drizzle/0012_user_blanks.sql`. Use RESEARCH § E schema block. Last migration on disk is `0020_blank_curves.sql`; run `npm run db:generate` and keep its output; `_journal.json` `when` must exceed `1797308759708`. Read function goes in `lib/db/queries.ts` (header: plain async reads, owner id from `await auth()`, covered by `lib/db/ownership.test.ts`'s walk), selecting only `grantTier`, `grantEndsAt`, `.limit(1)`, imports like `queries.ts:10-12` (`eq` from drizzle-orm, `db` from `./client`).

### `lib/db/shop-logo-queries.ts` + `lib/shop-logo-server.ts`

**Analog:** `shopLogoOwnerOf` (:23-38): `models` LEFT JOIN `userPreferences` on `clerkUserId`, `.where(and(eq(models.id, boardId), eq(models.isPublic, true), isNull(models.hiddenAt))).limit(1)`. Add a second `.leftJoin(accountEntitlements, eq(accountEntitlements.clerkUserId, models.clerkUserId))` selecting `grantTier`, `grantEndsAt`. `ownerId` still leaves only this function (pinned by its test). In `shop-logo-server.ts` delete `(await clerkClient()).users.getUser(...)` (:87) and `ownerIsPremium`, call `entitlementsFor({ record, switchOn, view: null, now })`. Update the file header comments in both files, which say "only once Clerk has said that owner is premium".

### `lib/db/account-deletion.ts`

**Analog:** itself. Add a fifth entry to `accountDeletionStatements` in the existing form (:44-47):
```typescript
database.delete(modelRatings).where(eq(modelRatings.clerkUserId, clerkUserId)).returning({ modelId: modelRatings.modelId }),
```
-> `database.delete(accountEntitlements)....returning({ clerkUserId: accountEntitlements.clerkUserId })`; destructure a fifth value in `deleteAccountData` (:55) and return `entitlements: n`. Ripples: `AccountDataDeleted` in `lib/clerk-webhook.ts:40` and its log/body at :119-127, `lib/db/account-deletion.test.ts` cases 9-12, 14, `lib/clerk-webhook.test.ts:49,120`. The schema-scan test (case 10) enforces this.

### `scripts/move-hand-marks.ts` (+ `lib/entitlements/move-plan.ts`, `hand-mark.ts`)

**Analog:** `scripts/seed-blanks.ts:86-109`: env-file rule and dynamic imports after the file loads.
```typescript
const envFile = path.resolve(process.cwd(), process.env.SEED_ENV_FILE ?? ".env.local");
if (existsSync(envFile)) {
  delete process.env.DATABASE_URL;
  delete process.env.DATABASE_URL_UNPOOLED;
  process.loadEnvFile(envFile);
} else if (process.env.SEED_ENV_FILE) {
  throw new Error(`SEED_ENV_FILE names ${process.env.SEED_ENV_FILE}, which does not exist`);
}
...
const { db } = await import("../lib/db/client");   // relative imports on purpose
```
Use `MOVE_ENV_FILE`. Never name a real env file in the plan or script header beyond this variable pattern. Write path: `db.insert(accountEntitlements).values(rows).onConflictDoNothing()`, the idiom at `app/actions/account.ts:178-181`. Options parsed by a pure function (analog `readSeedOptions` in `lib/blanks/prune.ts`); `--check` and `--remove-unmarked` (D-15) exit codes follow `seed-blanks.ts --check`. Key guard `sk_live_` needs `--production`, as `scripts/stripe-catalog.ts --live`. Clerk: `import { createClerkClient } from "@clerk/nextjs/server"`, page with `limit: 500`, de-dupe by id. Output counts only (D-13, `export-saved-boards.ts` rule). `hand-mark.ts` is the one file allowed to say `publicMetadata`, `plan`, `"pro"`, and imports `FOUNDER_ROLE` from `lib/founder.ts`.

### `scripts/check-preference-columns.ts`

**Analog:** its own `model_ratings` block (select from `information_schema.columns where table_name = 'model_ratings'` at ~:289; output line at ~:360). Add `ACCOUNT_ENTITLEMENTS_COLUMNS` (6) and an `account_entitlements_pkey` `pg_indexes` read. Update the header text that counts the lines.

### Server checks: `app/design/actions.ts`, `app/actions/account.ts`, `lib/brand/brand-write.ts`

**Analog (itself), `lib/brand/brand-write.ts:9-14`:**
```typescript
import { isPremiumClaims } from "@/lib/premium";
export function brandWriteAllowed(input: { userId: string | null; sessionClaims: unknown }): boolean {
  return input.userId !== null && isPremiumClaims(input.sessionClaims);
}
```
becomes an async gate over `resolveEntitlements()` + `has("branding")`, still called "right after `await auth()` and before any database statement". `app/design/actions.ts:167` and `:357` become `!entitlements.has("private-by-default")`; `:487` becomes `!entitlements.has("private-boards")` (reason `"not-premium"` string kept); `app/actions/account.ts:149` becomes `private-by-default`. Each refuses on `unreadable` (RESEARCH "How a server action asks" block). Keep `await auth()` first and the refusal before the first `db.select/update` (`lib/db/ownership.test.ts:519-523, 555-560`).

### Stand-ins (`lib/brand-server.ts:55-58`, `lib/community-server.ts:97-102,123`, `lib/rack-stand-in-server.ts:194-203`, `lib/shop-logo-server.ts:60-76`)

**Analog:** the brand stand-in branch above. Funnel the "premium" meaning through `devTierView()` precedence `shaper-tier-view` > shop cookie > brand cookie > null. Brand cookie still picks WHICH brand. Zero change to the 16 e2e files using `brandStandIn` / `shopStandIn`.

### `components/entitlements-provider.tsx` + `app/layout.tsx`

**Analog:** `components/brand-provider.tsx` (handoff prop -> context). Join the existing `Promise.all` at `app/layout.tsx:83-90`; mount the provider outside `BrandProvider`. Handoff is plain JSON (`features: FeatureId[]`, `null` = no limit; RESEARCH Pitfall 6). `BrandContextValue` loses `premium` (:73) and `proFiles` (:66), set at :238-239.

### `components/tier-picker.tsx` + `app-settings-dialog.tsx`

**Analog:** the account groups in `components/app-settings-dialog.tsx` (:374-391, above `DialogFooter`). Both gear and phone menus open this one dialog (`settings-menu.tsx:96-111`; `phone-menu.tsx:50,121`), so one group serves D-05. Guard the mount with a literal `process.env.NODE_ENV !== "production"`, carry `data-tier-picker`, 44-dot targets via the `coarse:` variant, no layout rule of its own. Cookie `shaper-tier-view` written from the browser then `router.refresh()`.

### `e2e/helpers/tier.ts`

**Analog:** `e2e/helpers/brand.ts` (whole file):
```typescript
const baseURL = test.info().project.use.baseURL;
if (!baseURL) throw new Error("the Playwright project has no baseURL");
await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: choice, url: baseURL }]);
```
Import the cookie constant from `lib/` with a relative path, as it does.

### `e2e/prod/tier-picker.spec.ts`

**Analog:** `e2e/prod/brand-stand-in.spec.ts` (cookie set, signed-out page keeps today's answer: `[data-sheet-part="logo"]` count 1, `[data-brand-locked]`). Add the `.next/static` scan for `data-tier-picker` (no existing analog).

### Playwright configs

**Analog:** `playwright.config.ts` `webServer.env` (lines 57-98: `SHAPER_BRAND_STAND_IN: "1"` etc.). Add `SHAPER_TIERS_LIVE: "0"` and `SHAPER_TIER_PICKER: "1"`. `playwright.prod.config.ts` strips the env block (`const { env: _fakeDevServerEnv, ...} = base.webServer`) and must re-add `env: { SHAPER_TIERS_LIVE: "0" }`.

## Shared Patterns

### Dev-only literal guard
**Source:** `lib/brand-server.ts:55`, `lib/brand/brand-stand-in.ts:28-30`. **Apply to:** `lib/entitlements-server.ts`, `components/tier-picker.tsx`, every stand-in funnel. Literal `process.env.NODE_ENV`, returns before `cookies()`.

### Source-scan test style
**Source:** `components/brand/brand-source.test.ts` (`importsOf`, `stripComments`, `sourceFiles`, `METADATA_WRITE` ban at :100-106), `lib/units-isolation.test.ts`. **Apply to:** `old-mark.test.ts`, `purity.test.ts`, the script's counts-only scan. Keep `METADATA_WRITE` untouched and green (the tier is never written into Clerk).

### Never an owner or tier from the browser
**Source:** `lib/db/ownership.test.ts`. **Apply to:** all server actions; add a check that no exported action parameter is named `premium`, `tier`, `plan`, `features` or `proFiles`.

### Counts-only output, never ids
**Source:** `scripts/export-saved-boards.ts`. **Apply to:** `move-hand-marks.ts`.

### Neon HTTP: batch only
**Source:** `lib/db/account-deletion.ts:10-13`. **Apply to:** anything atomic. No `db.transaction`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| bundle scan in `e2e/prod/tier-picker.spec.ts` | test | file-I/O | no spec scans `.next/static`; build it fresh from RESEARCH § G |
| assertion that `shop-logo-server` makes no `clerkClient` call | test | request-response | existing test mocks Clerk (`lib/shop-logo-server.test.ts:18,46,76`); invert it |

## Metadata

**Analog search scope:** `lib/`, `lib/db/`, `lib/brand/`, `lib/shop/`, `scripts/`, `components/`, `app/`, `e2e/`, `e2e/helpers/`, `drizzle/`, Playwright configs
**Files scanned:** about 40 opened or grepped
**Pattern extraction date:** 2026-12-21
