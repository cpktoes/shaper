# Phase 29: Paying - Pattern Map

**Mapped:** 2026-12-28
**Files analyzed:** 36 new or modified (groups counted by row)
**Analogs found:** all but 2 have one (see "No Analog Found")

## File Classification

| New / modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `app/api/webhooks/stripe/route.ts` | route | event-driven | `app/api/webhooks/clerk/route.ts` | exact |
| `lib/billing/webhook.ts` (+test) | service | event-driven | `lib/clerk-webhook.ts` (+test) | exact |
| `app/actions/billing.ts` | server action | request-response | `app/actions/account.ts` `deleteMyAccount` | role |
| `lib/billing/{checkout,portal}.ts` | service | request-response | `lib/billing/test-checkout.ts`, `scripts/stripe-test-checkout.ts` | role |
| `lib/billing/stripe-client.ts` | utility | config | `scripts/stripe-test-checkout.ts:685-705` | partial |
| `lib/billing/sync.ts`, `end-plan.ts` | service | fetch then write | `lib/clerk-webhook.ts` (injected deps) | partial |
| `lib/billing/plan-state.ts`, `return-path.ts` | utility (pure) | transform | `lib/billing/founders-guard.ts` | exact |
| `lib/db/schema.ts`, `drizzle/0023_*.sql` | migration | CRUD | `account_entitlements`, 0021 and 0022 | exact |
| `lib/db/billing-writes.ts` | model | CRUD | `lib/db/board-writes.ts` (lock), `lib/db/account-deletion.ts` | role |
| `lib/db/queries.ts`, `lib/db/shop-logo-queries.ts` | model | read | themselves | exact |
| `lib/entitlements/reader.ts` | utility (pure) | transform | `liveGrantTier` in the same file | exact |
| `lib/db/account-deletion.ts`, `app/actions/account.ts`, `lib/clerk-webhook.ts`, Clerk route | service | request-response | themselves | exact |
| `components/pricing/` agreement window | component | request-response | `components/limits/ask-first-dialog.tsx`, `components/locks/plan-lock-dialog.tsx` | role |
| `lib/pricing/choose-plan.ts`, `components/pricing/plan-button.tsx` | utility / component | request-response | themselves | exact |
| `components/account/your-plan-page.tsx` (+classes) | component | request-response | `components/account/your-data-page.tsx` | exact |
| `components/auth/nav-auth-control.tsx` | component | config | itself | exact |
| `components/design/card-failed-strip.tsx`, `app/design/layout.tsx`, rack | component | read | `components/design/rack-full-strip.tsx` | exact |
| `lib/contact/plan-notice.ts` (+test) | service | event-driven | `lib/contact/sign-up-notice.ts` | exact |
| buyer confirmation email (only if the founder overrides D-08) | service | event-driven | same | role |
| `lib/billing/billing-copy.ts`, words page + test | config / test | transform | `components/account/your-data-copy.ts`, `components/limits/phase28-words.test.ts` | exact |
| `lib/billing/billing-stand-in.ts`, `app/test-your-plan/page.tsx` | utility / route | test seam | `lib/brand/brand-stand-in.ts`, `app/test-your-data/page.tsx` | exact |
| `e2e/billing.spec.ts`, `e2e/prod/billing-stand-in.spec.ts`, `playwright.config.ts` | test / config | request-response | `e2e/account-your-data-theme.spec.ts`, `e2e/prod/brand-stand-in.spec.ts` | exact |
| `lib/billing/portal-configs.ts`, `scripts/stripe-catalog.ts` | config | batch | themselves | exact |
| `scripts/check-preference-columns.ts`, `scripts/move-hand-marks.ts` | utility | batch | themselves | exact |
| root-layout "last path" component (D-02) | component | event-driven | none | none |
| tier refresh on focus / `BroadcastChannel` | hook | pub-sub | none | none |

## Pattern Assignments

### Stripe webhook: route + core

**Route analog:** `app/api/webhooks/clerk/route.ts:36-54`. The route only hands over real things.
```ts
export async function POST(request: Request): Promise<Response> {
  return handleClerkWebhook(request, {
    signingSecretSet: Boolean(process.env.CLERK_WEBHOOK_SIGNING_SECRET?.trim()),
    verify: (r) => verifyWebhook(r as unknown as ClerkVerifyRequest),
    deleteAccountData: (id) => deleteAccountData(db, id),
    notifySignUp: (user) => notifyFounderOfSignUp(user, { delivery: resolveContactDelivery({...}), nowMs: Date.now() }),
    log: (level, line) => console[level](line),
  });
}
```
**Core analog:** `lib/clerk-webhook.ts:55-94`. Injected deps, fixed response bodies (frozen object, `:66-76`), caught errors never logged.
```ts
if (!deps.signingSecretSet) {
  deps.log("warn", "Clerk webhook: refused — no signing secret is set on this server");
  return textResponse(CLERK_WEBHOOK_BODIES.refused, 400);
}
let event: WebhookEvent;
try { event = await deps.verify(request); }
catch { deps.log("warn", "Clerk webhook: refused — the signature did not verify"); return textResponse(CLERK_WEBHOOK_BODIES.refused, 400); }
```
Difference: the Stripe `verify` reads `await request.text()` and calls `constructEvent`. A failed sync answers 500; an ignored event 200. POST export only; `proxy.ts` is a bare `clerkMiddleware()`, so it needs no change. **Test analog:** `lib/clerk-webhook.test.ts:37-50` (`vi.fn` deps).

### `app/actions/billing.ts`

**Analog:** `app/actions/account.ts:421-440`. `"use server"` on line 1; identity from `auth()` before anything; a typed result union, not throws.
```ts
export async function deleteMyAccount(confirmation: string): Promise<DeleteMyAccountResult> {
  const { userId } = await auth();
  if (!userId) return { deleted: false, reason: "signed-out" };
  if (typeof confirmation !== "string" || !isDeleteConfirmed(confirmation)) {
    return { deleted: false, reason: "not-confirmed" };
  }
  await deleteAccountData(db, userId);
  try { await (await clerkClient()).users.deleteUser(userId); }
  catch { /* Not logged: Clerk's error can carry the account id. */ return { deleted: false, reason: "account-not-closed" }; }
  return { deleted: true };
}
```
For deletion: cancel at Stripe **before** `deleteAccountData`, with a new reason (`plan-not-ended`), a matching branch in `your-data-page.tsx` `handleDelete` (after `if (result.deleted)`), and a line in `YOUR_DATA_COPY.delete.consequences` (`your-data-copy.ts:186`) shown only when there is a plan.

### Checkout, portal and the Stripe client

**Price choice:** `lib/billing/founders-guard.ts:75` `offeredLookupKey({ foundersOffer, tier, interval })` returns `{status:"ok", lookupKey} | {status:"refused", reason}`. Checks all three against fixed lists; accepts no price id.
**Params builder shape:** `lib/billing/test-checkout.ts:256` `buildTestCheckoutParams`, with `refusedParamsIn` (`:207`) over `MANAGED_PAYMENTS_UNSUPPORTED_PARAMS` (`:177`). Write the real builder pure and assert `refusedParamsIn(params)` is empty.
**SDK calls:** `scripts/stripe-test-checkout.ts` `:259` (`checkout.sessions.create`), `:470` (`billingPortal.sessions.create`), `:513` (`subscriptions.list({status:"all"})`), `:686-705` (key from `process.env.STRIPE_SECRET_KEY`, `new Stripe(key)`), `:650` and `:738` (`redactStripeKeys` on every Stripe message). Key checks: `classifyStripeKey` in `stripe-catalog.ts`.

### Sync, plan state, and billing writes

**Pure modules** (`plan-state.ts`, `return-path.ts`): add them to `PURE_BILLING_MODULES` (`stripe-isolation.test.ts:41`). A listed module may import only other listed modules and `@/lib/entitlements/tier-table`, so neither may import the reader, the schema or `stripe` (types included).
**Owner lock in one batch:** `lib/db/board-writes.ts:64-70`.
```ts
export function ownerLock(database: Database, owner: string) {
  return database.execute(sql`select pg_advisory_xact_lock(hashtextextended(${owner}, 0))`);
}
```
`db.batch([lock, readOld, guardedUpdate])` gives old values for the note. Use a billing-specific key string so plan writes and board saves do not queue on each other. Do not import `board-writes.ts` or `account-deletion.ts` from billing code (see Shared: source tests).

### Schema and migration 0023

**Analog:** `lib/db/schema.ts:300-309`; its header comment (near `:62`) says each later writer adds its own columns and writes only those.
```ts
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
Table with index, for `billing_consents`, `drizzle/0022_pro_file_events.sql`:
```sql
CREATE TABLE "pro_file_events" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (...),
	"clerk_user_id" text NOT NULL,
	"kind" text NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pro_file_events_user_time_idx" ON "pro_file_events" USING btree ("clerk_user_id","made_at" DESC NULLS LAST);
```
Generate with `npm run db:generate`; nullable columns and a new table only. Read-back: `scripts/check-preference-columns.ts` `ACCOUNT_ENTITLEMENTS_COLUMNS` (`:235`), query `:370-380`, line `:469-471`, pass rule `:507`, and the header's expected line `:58`. `billing_consents` needs a line of its own.

### Reader and the two reads

`lib/db/queries.ts:271-280`
```ts
const [row] = await db.select({ grantTier: accountEntitlements.grantTier, grantEndsAt: accountEntitlements.grantEndsAt })
  .from(accountEntitlements).where(eq(accountEntitlements.clerkUserId, clerkId)).limit(1);
return row ? { grantTier: row.grantTier, grantEndsAt: row.grantEndsAt } : null;
```
`lib/db/shop-logo-queries.ts:34-64` selects the same two columns by left join and rebuilds `record`: add the paid facts in both.

`lib/entitlements/reader.ts:90-96` is the model for `livePaidTier` (`now` passed in, allow-list, strict `>`).
```ts
function liveGrantTier(record: AccountRecord | null, now: Date): TierId | null {
  if (record === null) return null;
  const tier = GRANT_TIERS.find((candidate) => candidate === record.grantTier);
  if (tier === undefined) return null;
  if (record.grantEndsAt !== null && !(record.grantEndsAt.getTime() > now.getTime())) return null;
  return tier;
}
```
Join at `entitlementsFor` (`:161-177`, `const grant = liveGrantTier(record, now)`). That one value also feeds `todayAnswer` and `interimAnswer`, so decide on purpose whether a paid plan counts with the switch off or at interim (CONTEXT: nothing here shows then). `AccountRecord` is at `:71`; make `paid?` optional. `lib/entitlements/purity.test.ts` holds the reader pure.

### Agreement window

**Analog:** `components/limits/ask-first-dialog.tsx:45-90`: `AlertDialog`, words arrive as props, `busy` disables confirm, `error` keeps the box open.
```ts
const PRIMARY_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";
const handleConfirm = async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } };
```
For a longer scrolling body use `plan-lock-dialog.tsx` (`Dialog`, `max-h-[85dvh] overflow-y-auto`, `overlay={LOCK_OVERLAY}`, `LOCK_EDGE`, `initialFocus` on the safe button).
**Signed out:** render `SignInDialog` from inside it, as `plan-lock-dialog.tsx` does with `overWindow={CARD_OVER_LOCK}` and `refreshOnSignIn` (the card closes itself and calls `router.refresh()`, `sign-in-dialog.tsx:138-143`). Carrying on to the same plan's window after sign-in is new: keep the pressed tier and interval in the button's state.

### Choose

`lib/pricing/choose-plan.ts` is synchronous and returns `{ kind: "not-open" }`. `plan-button.tsx:41-60` holds `ChooseButton`, with `role="status"` under the button (keep it for `not-open` and errors). `current` is a boolean (`:62-90`, fed from `pricing-view.tsx:78` `card.tier === currentTier`), so move-up and Your plan outcomes need the current tier **and** whether a paid plan exists passed down from `app/pricing/page.tsx` (a grant-only tier may still buy). The file headers that say the button never changes must be rewritten.

### Your plan page

**Analog:** `components/account/your-data-page.tsx`. Page inside Clerk's window: no app pop-ups, confirm in place, root `<div className="flex flex-col gap-4 text-surf-ink">`, sections from `YOUR_DATA_CLASSES` (`your-data-classes.ts`: `section`, `title`, `body`, `buttonBase` with `coarse:min-h-11`, `accentButton`, `outlinedButton`), words from a frozen copy object.
**Mounting:** `components/auth/nav-auth-control.tsx:80-90`. Direct children of `UserButton` only, no fragment or wrapper; keep the `return <UserButton` opening line as it is (a test reads it).
```tsx
<UserButton.Action label={YOUR_DATA_COPY.pageLabel} labelIcon={<FolderOpen className="size-4" />} open="your-data" />
<UserButton.UserProfilePage label={YOUR_DATA_COPY.pageLabel} url="your-data" labelIcon={<FolderOpen className="size-4" />}>
  <YourDataPage />
</UserButton.UserProfilePage>
```
The plan's price and dates are not in `EntitlementsHandoff`; the page asks an action for them.

**Browser proof:** Clerk never draws its account window under the suite's fake keys. Copy `app/test-your-data/page.tsx`: a stand-in route that draws the real page on a box in Clerk's card colours, gated by `rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_YOUR_DATA_STAND_IN })`, else `notFound()`.

### Failed-card strip

**Analog:** `components/design/rack-full-strip.tsx:45-117`, mounted at `app/design/layout.tsx:44`.
```tsx
<div data-print-hide data-rack-full-strip
  className="flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center max-shell:gap-2 max-shell:px-3 print:hidden">
  <p className="min-w-0 text-balance text-sm text-surf-ink">...</p>
  <Link className="... text-sm font-bold text-surf-accent-ink ... coarse:-my-3 coarse:h-11">{LIMIT_COPY.seePlans}</Link>
```
Show/hide rule and dismissal: `lib/models/banner-dismissal.ts` (pure `shouldShow...` function, `sessionStorage` behind `try/catch`), read through `useSyncExternalStore` with a `false` server snapshot. Whether D-06's strip can be dismissed is the planner's call. Rack placement: `app/page.tsx` `Home` renders `SetupScreen` / `BoardRackData`.

### Founder note (and any buyer email)

**Analog:** `lib/contact/sign-up-notice.ts`: frozen copy (`:57`), pure `build...Notice(data, nowMs): ResendSendBody` (`:185`), `notify...` that answers `"sent" | "skipped" | "failed"` and never throws (`:210`). Text only, `formatSignUpTime` for Pacific time.
**Send:** `lib/contact/delivery.ts:83` `sendWithResend(body, apiKey, fetchImpl, failureLabel)`; pass a label such as `"plan note"`. `resolveContactDelivery` (`:44`) decides skip when there is no key. `CONTACT_SENDER` and `CONTACT_RECIPIENT`: `lib/contact/message.ts:16-17`. `reply_to` is optional in `sendWithResend`. `lib/contact/` may not import `@clerk/`.
**Buyer email:** D-08 says none. It is only a research recommendation awaiting the founder. If he agrees: same builder, `to: [buyerEmail]`, `reply_to: CONTACT_RECIPIENT`, address taken on the server, never from the browser.

### Portal setups

`lib/billing/portal-configs.ts`: `setupFor` `:45`, `PORTAL_SETUPS` `:57`, params type `:60` and `:75`, `PRORATION_BEHAVIOR` `:100`, `subscription_cancel` `:151`, observed shape `:200`, reader `:212`, difference report `:333`. `cancellation_reason` touches all of these. `portalSetForLookupKey` (`founders-guard.ts:121`) returns `CatalogueSet`, so new setup names need that mapping revisited.

### Browser-test stand-in

`lib/brand/brand-stand-in.ts`: env name and cookie constants, `...Enabled({nodeEnv, flag})` = `nodeEnv !== "production" && flag === "1"`, cookie value checked with `Object.hasOwn`. The server passes the literal `process.env.NODE_ENV`. Set the flag only in `playwright.config.ts` `webServer.env` (`:34` on). Prod proof: `e2e/prod/brand-stand-in.spec.ts` (add the cookie, assert nothing changes).

### Words page

`components/limits/phase28-words.test.ts`: a `WordsEntry {screen, place, who, words, before, note}` list built from the owning copy files, compared with `29-WORDS.md` found anywhere under `.planning/`, rewritten with a `WRITE_PHASE29_WORDS=1` variable.

## Shared Patterns

- **Identity:** `const { userId } = await auth();` first in every action. No customer, subscription or price id from the browser. `lib/db/ownership.test.ts` (action source walk from `:92`; kept-out files `:702`).
- **Logging:** fixed strings, never the caught error or an id (`lib/entitlements-server.ts` `couldNotRead`, `lib/clerk-webhook.ts`).
- **Unreadable is not free:** a failed read marks `unreadable`; writes use `requireEntitlements()`.
- **Layout:** `max-shell:` for width, `coarse:` for 44-dot touch boxes.
- **Copy:** frozen objects, one per surface; names from `TIER_NAMES`, prices from `TIER_PRICE_CENTS`.

### Source-reading tests to amend

| Test | Change |
|---|---|
| `lib/billing/stripe-isolation.test.ts` (`billingSideDoorViolation` `:197`, `:241`) | Read the note below; add `lib/billing` pure files at `:41` |
| `lib/db/board-limits-source.test.ts` | Add `app/actions/billing.ts` to `PLAN_REACTOR_FILES` (`:562-568`). `app/api/webhooks/` and `lib/billing/` are already covered. `ALLOWED_REACH` (`:584`) and `accountDeleteOffences` (`:681`): keep `deleteAccountData: (id) => deleteAccountData(db, id)` untouched and add `endPlan` as a separate dep; `lib/billing/end-plan.ts` must not reach `account-deletion.ts` |
| `lib/db/account-deletion.test.ts` (`:57` case 10) | Named exception for `billing_consents` in both the table list and the statement-count line (`statements.length` equals `tablesWithOwner.length`) |
| `lib/clerk-webhook.test.ts` `:37-50` | Add the `endPlan` fake; a throw gives 500 and no delete |
| `lib/pricing/pricing-copy.test.ts:112-116`, `e2e/pricing.spec.ts:218-241` | Rewrite for the new Choose |
| `lib/billing/portal-configs.test.ts`, `test-checkout.test.ts` | New setups and reason |

**Note on the isolation test.** It looks at **direct** imports only. `billingFilesImportingStripe` (`:186`) lists billing files that themselves name `stripe` (an `import type` counts), and `billingSideDoorViolation` flags outside files importing one of those. An action importing `checkout.ts` that only imports `./stripe-client` would pass silently; importing `stripe-client.ts`, or a billing file with a Stripe type import, fails. So whether the test fails depends on file layout. Make the guard follow imports, then add the named allow-list of server entry points (route or `"use server"` file), so it cannot be passed by accident.

**Scripts:** `scripts/move-hand-marks.ts:213-222` deletes hand-mark rows; add `isNull(accountEntitlements.stripeCustomerId)`, or blank only the grant columns.

## No Analog Found

| File | Role | Data flow | Reason |
|---|---|---|---|
| "last path" memory for the return address (D-02) | component | event-driven | Nothing records the last route. Nearest storage idiom: `lib/models/open-board.ts`, `banner-dismissal.ts` |
| Tier refresh on focus and across tabs | hook | pub-sub | No `BroadcastChannel` or focus refresh of server data; only `router.refresh()` calls (for example `sign-in-dialog.tsx:141`) |

## Metadata

**Searched:** `app/`, `components/`, `lib/`, `scripts/`, `drizzle/`, `e2e/`. No tests or servers run; no env file opened. Line numbers are as of commit `797a51a8`.
