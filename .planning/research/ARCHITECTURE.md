# Architecture Research — v1.8 "Turn on Pro" (tiers, entitlements, billing, server-built files)

**Domain:** Integrating a free + low-volume + high-volume paid plan into an existing, shipped Next.js 16 / Clerk / Neon-Drizzle / Vercel app
**Researched:** 2026-12-20
**Confidence:** HIGH on what the repo does today (every file/line below was read in the `photo-trace-int` worktree); MEDIUM on Clerk Billing specifics (docs fetched, several details not stated on the pages — flagged); MEDIUM on capacity numbers (measured from code and the committed catalogue, not from the live database, which was deliberately not touched).

---

## 0. The six decisions this document recommends

1. **Three kinds of gate, not one.** Anything the *server stores, makes or sends* can be truly enforced (board count, private count, branding, Shop logo, STEP / 3D .dxf / long sheet / `.brd` files). Anything the *browser computes and prints on its own* (the Advanced menus, BOTTOM, fin models, full-size template and order-form PDFs, `.brd` import, photo tracing) can only be a UI lock, because every calculator and every PDF builder already ships in the page's JavaScript (Rule 1 puts the maths in `lib/geometry/`, which the browser runs). Say this plainly in the requirements; do not promise "every limit on the server" for the second group.
2. **One pure entitlements reader** `lib/entitlements/` replaces `isPremiumClaims`. It maps *tier → features + limits*, reads the session claims with no network call, and is the only thing any gate asks. `isPremiumClaims` survives one phase as a shim so six callers can move one at a time.
3. **Tier comes from the session token; everything else comes from one new DB table.** Self checks use the billing provider's claims (Clerk Billing `pla` / `fea`) merged with the legacy hand mark (`metadata.plan === "pro"`). Founder facts, reward bookkeeping and a mirror of other people's tier (needed for the Shop logo) live in a new table `account_entitlements`, fed by a *separate* billing webhook route.
4. **Limits are enforced on insert only; a downgrade never touches a board.** Count and private limits are checked where rows are created (`saveModel` first save, `duplicateModel`, `importMyDesigns`) and where a board goes private (`setModelPublic`). Over-limit boards stay readable, editable and openable; the account can only shrink back under the cap (delete, or make public). This also gives "founders keep every saved board" for free, and the Shop never gains a private board's data.
5. **Pro files move behind a server route that answers a native form POST.** `app/api/pro-files/[kind]/route.ts` rebuilds the surface from the posted design fields with the same pure pipeline the Shop preview already uses on the client (`lib/shop/shop-wire.ts:25-41`), checks the entitlement, and answers with `Content-Disposition: attachment`, streamed (Vercel's 4.5 MB response cap does not apply to streams). The tap is a real form submission, which Safari treats as the user's gesture.
6. **The real per-account cap is the home page, not the disk.** `app/page.tsx:73-95` reads and parses *every* snapshot and ships each (about 6–12 KB) to the browser as props on every home load. Disk allows tens of thousands of boards per project; the home render makes ~100 per account the sensible ceiling until the rack is paged.

---

## 1. Standard architecture — today and target

### 1.1 Today (what the repo does)

```
Browser                                   Server (Next 16 on Vercel)                         Stores
────────────────────────────────────      ─────────────────────────────────────────────      ───────────────
app/layout.tsx:83-90  awaits 7 handoffs   resolveBrandHandoff   (lib/brand-server.ts:52)    Clerk: public metadata
  UnitsProvider … BrandProvider            └ auth() → sessionClaims.metadata.plan == "pro"     {"plan":"pro"} set BY HAND
  (components/brand-provider.tsx)              (lib/premium.ts:16)  NO network call           (token customised to carry
    exposes `proFiles`, `premium`          resolveCommunityHandoff (lib/community-server.ts:116-146)  it as `metadata`)
    (brand-provider.tsx:66,73,238-239)     Server Actions (each: auth() → isPremiumClaims)
                                             app/design/actions.ts   saveModel/duplicate/setModelPublic
Browser-only builders:                       app/actions/account.ts  importMyDesigns
  STEP + 3D .dxf  → Web Worker              app/actions/brand.ts    brandWriteAllowed
   (components/3d/cad-files.worker.ts)       lib/shop-logo-server.ts → Clerk Backend users.getUser(owner)  ← network per preview
  long sheet      → jsPDF in the dialog     app/api/webhooks/clerk/route.ts  (user.created, user.deleted ONLY)
   (export-preview-dialog.tsx:325,474-493)                                                   Neon: models, user_preferences,
  .brd export/import, all other PDFs        proxy.ts  clerkMiddleware(), no .protect()        model_ratings, blanks, user_blanks
```

Facts that shape everything below:
- **Pro is one boolean.** `isPremiumClaims(claims)` (`lib/premium.ts:16-21`) bundles four unrelated things: private boards, branding, Pro files, and (via `lib/shop/shop-logo.ts:34-36`) a logo on the Shop preview. Three tiers need these split.
- **Self reads are free of network; other-user reads are not.** `lib/shop-logo-server.ts:87-88` calls Clerk's Backend API for the board owner on every Pro-logo preview. Clerk Billing's plan will not live in `publicMetadata`, so this path must change (section 2.4).
- **There is no `users` table** (`lib/db/schema.ts:1-12`: Clerk is the identity source). Every per-account table is keyed by `clerk_user_id`, and `lib/db/account-deletion.ts:36-52` + its schema-scan test force any new per-account table into the deletion batch.
- **No DB transactions on the Neon HTTP driver** (`account-deletion.ts` header: only `db.batch`). A "check the count, then insert" is not atomic; use one conditional INSERT (section 4.3).
- **The browser e2e suite is always signed out under fake Clerk keys** (`playwright.config.ts:36-48`), and premium is simulated by dev-only cookie stand-ins (`lib/brand/brand-stand-in.ts`, `lib/shop-stand-in-server.ts`, `lib/rack-stand-in-server.ts`). Every new server gate needs a stand-in or it is unit-test-only.

### 1.2 Target

```
                    ┌──────────────────────────── lib/entitlements/  (PURE, no Clerk/DB/React) ────────────────────────────┐
                    │ tiers.ts       TIERS: free | low | high → { features:Set, limits:{savedBoards, privateBoards} }       │
                    │ from-claims.ts entitlementsOf(claims) = billing plan (pla/fea)  ⊕  legacy metadata.plan="pro"       │
                    │ board-save.ts  boardSaveDecision({limits, usage, wantPrivate}) → {ok,isPublic} | {ok:false,reason}   │
                    │ snapshot-features.ts  featuresUsedBy(fields) → Set<FeatureId>   (for notices only, never to strip)    │
                    └──────────────┬───────────────────────────────────────────────────────────────┬────────────────────┘
                                   │                                                               │
        lib/entitlements-server.ts │ getEntitlements() = auth() → claims → pure                    │ same pure module imported by
        resolveEntitlementsHandoff │ getEntitlementsFor(userId) = DB mirror (other-user reads)     │ client components via the handoff
                                   ▼                                                               ▼
   Server Actions (saveModel, duplicateModel, importMyDesigns, setModelPublic, brand*)   EntitlementsProvider (NEW, in layout)
   app/api/pro-files/[kind]/route.ts (NEW)       lib/shop-logo-server.ts (reads mirror)   useEntitlements(): tier, has(f), limits
                                   │                                                      replaces useBrand().proFiles/.premium
                                   ▼
   Neon: models (counts via models_clerk_user_id_idx) · account_entitlements (NEW)
   Billing provider ──webhook──► app/api/webhooks/clerk-billing/route.ts (NEW, separate from the deletion route)
```

---

## 2. Question 2 first, because everything hangs on it: the one entitlements reader

### 2.1 Shape

```ts
// lib/entitlements/tiers.ts  (pure; Rule 1 style: tested in isolation, no Clerk/React/DB imports)
export type TierId = "free" | "low" | "high";                 // ids are internal; display names live in a copy file (founder wants fun names)
export type FeatureId =
  | "advanced-menus" | "full-template-print" | "order-form-print" | "bottom-contours" | "fin-models"
  | "brd-export" | "brd-import" | "cad-files" /* STEP + 3D .dxf */ | "long-sheet" | "branding" | "photo-trace";
export interface TierDef { features: ReadonlySet<FeatureId>; limits: { savedBoards: number; privateBoards: number } }
export const TIERS: Record<TierId, TierDef> = { /* the roadmap's numbers go here — one table, one diff to retune */ };

export interface Entitlements { tier: TierId; source: "billing" | "legacy-mark" | "none"; has(f: FeatureId): boolean; limits: TierDef["limits"] }
// lib/entitlements/from-claims.ts
export function entitlementsOf(claims: unknown): Entitlements;  // pla "u:<slug>" → tier; metadata.plan "pro" → high (legacy, until backfilled)
```

- **Illustrative limits only** (the roadmap decides): Free 3 saved / 0 private; low 25 / 5; high ≤ 100 / ≤ 100. Keep the numbers in `TIERS` and nowhere else — "prices and which features sit in which tier may change at any time" (milestone terms line) is then a one-file change.
- **Callers move from "premium?" to "which feature / which limit?"**:

| Today (`file:line`) | Becomes |
|---|---|
| `app/design/actions.ts:167`, `:357` (new board / copy is public unless premium) | `boardSaveDecision(...)` (section 4) |
| `app/design/actions.ts:487` (private again only if premium) | `limits.privateBoards > 0` AND under the private cap |
| `app/actions/account.ts:149`, `:157`, `:175` (import) | `boardSaveDecision` per board inside the loop at `:173-198` |
| `lib/brand/brand-write.ts:13`, `lib/brand-server.ts:62` | `has("branding")` |
| `lib/community-server.ts:143` (`premium` flag for the rack's Make-public tick) | `limits.privateBoards > 0` |
| `lib/shop/shop-logo.ts:34-36` (owner premium) | `has("branding")` on the **mirror row**, not Clerk |
| `components/brand-provider.tsx:66,238` `proFiles` | `has("cad-files")` / `has("long-sheet")` via `useEntitlements()` |
| client `useBrand().premium` readers: `components/setup/board-name-prompt.tsx:66,143`, `board-rack.tsx:141,592`, `rack-card-menu.tsx:78,112`, `rack-config.ts:61-77`, `display-name-dialog.tsx:95`, `display-name-field.tsx:61` | `useEntitlements()` limits |

`isPremiumClaims` stays exported as `entitlementsOf(c).tier !== "free"` for one phase so the move is mechanical, then is deleted (and its source-contract tests, `lib/premium.test.ts`, replaced).

### 2.2 Where it reads from — recommendation

| Need | Source | Why |
|---|---|---|
| "What is MY tier right now?" (every request, layout, every action) | **Session token claims**: Clerk Billing `pla` (`u:<planslug>`) and `fea`, plus the existing customised `metadata` claim for the hand marks | No network and no DB read on the hot path; layout already awaits seven handoffs (`app/layout.tsx:83-90`), an eighth that reads a DB would add a round trip to *every page*. Checkout then unlocks as soon as the token refreshes. |
| Founder facts, reward state, hand-grant, "tier of ANOTHER account" | **`account_entitlements` table** (NEW) | Only the Shop logo needs another account's tier today; reading it from a row removes the per-preview Clerk call (`lib/shop-logo-server.ts:87`, whose own header admits the rate-limit cost). |
| Counts (saved, private) | **Live query** on `models` | Authoritative, cheap (`models_clerk_user_id_idx`, `lib/db/schema.ts:111`); never cached in a claim. |

Do **not** put the full tier in a DB row *and* the token and read both for self checks: two sources of truth for the same fact is the failure mode. Rule: *self → claims; other → mirror; the webhook keeps the mirror honest, and a unit test pins that both map through the same `tierOfPlanSlug()`*.

Clerk facts (docs fetched 2026-12-20): `has({ plan | feature })` on `auth()` reads the verified token with no round trip; v2 session tokens carry `pla` = `scope:planslug` and `fea`; there is **no created-at claim and no public metadata by default** (metadata appears only because this app customised the token — keep that customisation, and check both Clerk instances). Billing is B2C-capable, Stripe-backed, +0.7% fee (MEDIUM: the 2026-11-15 pricing research lists the gaps — USD only, no 3D Secure, no tax handling, annual/monthly only, coupons since 2026-08-10, "treat as beta"; the provider choice itself belongs to STACK.md and this design is provider-agnostic because only `from-claims.ts` and the webhook mapper know the provider's vocabulary).

### 2.3 How the browser learns the tier

New `components/entitlements-provider.tsx` + `lib/entitlements-server.ts#resolveEntitlementsHandoff()` awaited in `app/layout.tsx`'s existing `Promise.all`. It hands down a serialisable `{ tier, features: FeatureId[], limits }` — **no counts** (they would force a DB read on every page). Counts reach the client the way the rack already learns things:
- the home page already has every board (`app/page.tsx:73-95` → `rackModelsFromRows`), so the rack shows "2 of 3" from its own list;
- `saveModel` etc. answer a refusal value (`{ ok:false, reason:"board-limit" | "private-limit" }`), the existing pattern for `blocked-name` / `no-display-name` (`app/design/actions.ts:103-105`, `lib/shop/shop-refusal.ts`), and `design-store.tsx:2084-2090` turns it into a thrown class the Save button catches.
The browser never decides: every lock it draws is a courtesy, repeated on the server for anything the server holds.

`useBrand().proFiles/.premium` is deleted; `BrandProvider` keeps only the brand.

### 2.4 The mirror row and the billing webhook

```
account_entitlements  (NEW, migration 0021, additive → production FIRST, per CLAUDE.md "Database")
  clerk_user_id        text PRIMARY KEY
  billing_tier         text NULL     -- 'low' | 'high' | NULL, mirrored from billing webhooks (display + other-user reads)
  billing_status       text NULL     -- 'active' | 'past_due' | 'canceled' (cancel keeps access to period_end)
  billing_period_end   timestamptz NULL
  founder_at           timestamptz NULL      -- set once; 'is a founder' = NOT NULL
  founder_reward       text NULL             -- 'free-months-low' | 'discount-high' | NULL  (the founder's choice)
  founder_price_kept   boolean NOT NULL DEFAULT true   -- flips false at the first lapse; price lock is "as long as the account never lapses"
  hand_grant_tier      text NULL     -- carried-over hand marks ('high'), source of truth after the backfill
  created_at / updated_at timestamptz
```
- **New route `app/api/webhooks/clerk-billing/route.ts`, not the existing one.** `lib/clerk-webhook.ts:26-35` documents that repeated failures can make Clerk switch an endpoint off, and that endpoint carries *account deletion*. A billing bug must not be able to disable deletion. Clerk gives each endpoint its own signing secret (new env var, server-only). Mirror `app/api/webhooks/clerk/route.ts`: signature is the only guard, POST only, fixed response bodies, no ids in logs; extend `lib/auth/open-access.test.ts` to cover it.
- Events (Clerk Billing, from the docs): `subscriptionItem.active` (grant; `data.is_free_trial` marks a trial), `.canceled` (access stays to period end — schedule, do not revoke), `.ended` (revoke), `.pastDue` (flag; note the camelCase rename), `.updated` (renewal changes `period_end`), `.freeTrialEnding`. Svix retries on non-2xx, so the handler must be an idempotent upsert; answer 200 for events it ignores. Payload fields beyond these are not on the docs page — pin them with a recorded real event (research flag).
- `deleteAccountData` (`lib/db/account-deletion.ts:36-67`) gains this table in the same batch — the schema-scan test will fail otherwise.

---

## 3. Question 1: inventory of every gate site

Legend — **S** = enforced on the server today, **C** = browser only, **—** = no gate today. "Can be S?" says whether a server check is *possible* without moving calculators/PDF builders server-side.

| # | Candidate gate | Where it sits (file:line — control / action) | Today | Can be S? | Recommended class |
|---|---|---|---|---|---|
| 1 | **Advanced menus** (RAILS) | `components/rails/rail-controls.tsx:481-584` (`AdvancedHeading` + the fuller Advanced menu + `↺ Reset Advanced Settings`); open-state `components/rails/rail-band-editor.tsx:90,124,335`; store `design-store.tsx:1243` (`resetRailAdvanced`) | — | Only by inspecting the saved snapshot (`rails` advanced nudges) | **UI lock** + `featuresUsedBy()` notice |
| 1b | Advanced (FINS) | `components/fins/fin-controls.tsx:542-640` (`DisclosureHeading`), state `fin-placement-editor.tsx:63,115` | — | same | UI lock |
| 2 | **Full-size template printing** (Full Sized Template, Paper Saver) | `components/template/export-preview-dialog.tsx:131-160` (`artifactCards`: `overview` / `full` / `strip` are `locked:false`), print path `:404-462` (`handlePrint`) | — (only `long-sheet` is locked, `:154-155`) | Only by building the PDF on the server | **UI lock** now; server later only if worth it |
| 2b | **Order form printing** | `components/summary/order-form-pages.tsx:55-69` (`print()`), button `:85-95`; `components/print-sheets/print-order-form.ts:13-18`; also the order form is *drawn on screen* from `buildOrderFormSheets` (`order-form-pages.tsx:52`) | — | same (and the page is the preview) | **UI lock on Print only**; the on-screen pages stay free |
| 2c | Overview Sheet stays free | `export-preview-dialog.tsx:136-141` | free | — | keep `locked:false` |
| 3 | **Saved-board count** | `app/design/actions.ts:163-215` (`saveModel` first save, insert at `:195-198`); `:336-382` (`duplicateModel`, insert `:363`); `app/actions/account.ts:146-215` (`importMyDesigns`, inserts in the loop `:173-198`); Shop *Open as a Copy* and *Open a board file…* both end in `saveModel` first save; client refusal handling `components/design/design-store.tsx:2072-2098`, rack `components/setup/board-rack.tsx:335,441,495`; also `user_blanks` (`app/actions/user-blanks.ts:68`, saved blanks — separate, optional cap) | — no cap exists | **Yes** | **S** (insert-time) |
| 4 | **Private-board count** | visibility decided at `app/design/actions.ts:167` (new), `:357` (copy), `account.ts:175` (import), flipped at `:469-506` (`setModelPublic`, one-way rule at `:487`); client shows `board-name-prompt.tsx:143`, `rack-config.ts:56-77`, `rack-card-menu.tsx:112`, `board-rack.tsx:424` | **S** as free-vs-premium, no count | **Yes** | **S** |
| 5 | **One fin model per setup (Free)** | `components/fins/fin-controls.tsx:468-474` (Thruster Model, `THRUSTER_FRONT_MODELS`), `:487-496` (Quad Model); stored `fins.frontModel` / `quadRearModel` (`lib/geometry/fins.ts:79-80,120-121`; default `mckeeSB` at `:133-134`) | — | by snapshot inspection only | **UI lock** |
| 6 | **BOTTOM contours on Free** | route `app/design/bottom/page.tsx`; nav `components/site-nav.tsx:37`; editor `components/bottom/bottom-editor.tsx`; stored `snapshot.bottom` (`lib/models/design-snapshot.ts:739`); consumed by litres (`lib/geometry/design.ts:~600-612`), 3D, `.brd` | — | by snapshot inspection only; **trap:** a `.brd` import (`brd-board.ts`) and a board file can *arrive* with a bottom, and presets/old boards already carry one | **UI lock on the controls**; keep reading/printing an existing bottom (never zero a design) |
| 7 | **3D `.brd` export** | `components/3d/three-d-screen.tsx:486-529` (`onExport`, `onSaveBrd`), `components/3d/export-cnc.ts:28-45`, button `three-d-controls.tsx:351-368` | — (free today) | **Yes** (pure pipeline, section 6) | **S** (phase 2 of server files) |
| 7b | **STEP + 3D .dxf export** | `three-d-screen.tsx:537-578`, `components/3d/use-cad-files.ts:60-156`, `components/3d/cad-files.worker.ts:35-48`; lock = `proFiles` from `brand-provider.tsx:238` | **C** (the 2026-12-10 to-do: reachable from a free page with dev tools) | **Yes** | **S** (phase 1 of server files) |
| 7c | **`.brd` import** | `components/setup/open-board-file.tsx` (pick `:130-241`, lazy fit `:56`, `:140`), `components/setup/brd-fit-dialog.tsx` | — | No — the fit runs in a browser worker (`brd-look.worker.ts`) and takes a second or more | **UI lock** (tell the founder it is soft). Leave JSON *Save board as file / Open a board file…* and *Export my designs* free (data-hostage backlash, `pricing-tiers-2026-11-15.md` §2) |
| 8 | **Long sheet** | `export-preview-dialog.tsx:154-155,310-317,339-341,474-493`; builder `components/template/build-long-sheet-pdf.ts` | **C** (`proFiles`, `:276`) | **Yes** (jsPDF runs in Node: `build-long-sheet-pdf.test.ts` already runs it under Vitest's node environment) | **S** (phase 1) |
| 9 | **Branding** (logo, lines, wall logo) | writes `app/actions/brand.ts:66-68,93-95,116-118` via `lib/brand/brand-write.ts:12-14`; read `lib/brand-server.ts:52-63`; Shop logo `lib/shop-logo-server.ts:78-94`; client `components/brand-provider.tsx`, `components/brand/your-brand.tsx:35-54` | **S** (+ client) | already | **S**; only the premium *reader* changes |
| 10 | Photo tracing (founder decides in v1.8) | `components/outline/photo-guide-button.tsx:197`, mounted `outline-editor.tsx:340` | free, browser-only by design (D-16: never leaves the device) | No server involvement exists or should | **UI lock** if gated |
| 11 | Founder-only Hide/Unhide | `app/actions/shop.ts:169,193`, `lib/founder.ts:20` | **S** | — | untouched (`role: "founder"` stays in metadata) |

**Consequence for the requirements:** the milestone line "every tier limit enforced on the server" is true for rows 3, 4, 7, 7b, 8, 9 and false (by construction) for 1, 1b, 2, 2b, 5, 6, 7c, 10. Add a source-contract test in the style of `lib/export/pro-files-source.test.ts` (it already walks the tree) that lists the UI-only gates by name, so a new gated control cannot be added without an entry and a lock helper.

**The snapshot trap on UI-only gates.** Do not strip or refuse gated *content* in a saved design (a lapsed founder's rails must still print). Enforce only the *control*. `featuresUsedBy(fields)` exists to say "this board uses features your plan does not edit" and to disable the control rather than silently reset it. `design-store` already keeps values when a control is switched off ("off-then-on shows the same values", `design-store.tsx:1161`), which is the right idiom.

---

## 4. Question 3: saved-board limits and downgrade

### 4.1 Where saves happen (all converge on three inserts)

`saveModel` first save (`actions.ts:195-198`) ← autosave, Save button, Shop *Open as a Copy* (carries `startedFromBoard`, `:183-198`), *Open a board file…*, `.brd` Open as a Board; `duplicateModel` (`:363`); `importMyDesigns` loop (`account.ts:173-198`, ≤ 25 boards per call, inserts one at a time so one failure never rolls others back). Updates (`saveModel` with an id, `:234-237`) never create rows and are **never limit-checked**.

### 4.2 The enforcement function (pure, tested like geometry)

```ts
// lib/entitlements/board-save.ts
export function boardSaveDecision(i: {
  limits: { savedBoards: number; privateBoards: number };
  usage: { total: number; private: number };
  intent: "auto" | "public";           // NEW client field on first save; "private" is never sent — server owns it
}): { ok: true; isPublic: boolean } | { ok: false; reason: "board-limit" | "private-limit" };
```
Rules: `total >= savedBoards` → `board-limit`. Free (`privateBoards === 0`) → `isPublic = true` (today's rule, `actions.ts:167`). Paid and `private < privateBoards` and intent `auto` → private (today's Pro rule). Paid at the private cap → **refuse with `private-limit`** unless the shaper's `intent` is `"public"`; **never silently publish** — publishing is irreversible without a private slot and puts a design in the Shop. The browser answers `private-limit` with a choice ("Save this one public" / delete a board / upgrade). Existing `SaveModelResult` (`actions.ts:103-105`), `ShopRefusalReason` (`lib/shop/shop-refusal.ts`) and the store's throw-a-class idiom (`design-store.tsx:2084-2090`) extend directly.

### 4.3 Atomic enough, with the driver we have

Neon HTTP has no interactive transactions, so use one statement that cannot race with *itself*:

```sql
INSERT INTO models (clerk_user_id, name, snapshot, is_public, ...)
SELECT $1, $2, $3, $4, ...
WHERE (SELECT count(*) FROM models WHERE clerk_user_id = $1) < $cap
RETURNING id;
```
Zero rows ⇒ `board-limit`. Two devices saving at the same instant can each pass by one (read-committed); accept ±1 and say so in the plan — it is a business limit, not a security one. Drizzle can express this with `db.insert(models).select(...)`/`sql`; `copyCountIncrement` (`lib/db/copy-count.ts`) shows the batch idiom if the Shop copy counter must ride along. Counts for the *private* decision: `select count(*), count(*) filter (where not is_public) from models where clerk_user_id = $1` (index scan, one round trip). Put both in a new `lib/db/board-counts.ts`; `lib/db/ownership.test.ts` will want its owner-scoping pins.

### 4.4 Downgrade / cancel — the options and what each does to the Shop

The Shop reads only `is_public AND hidden_at IS NULL` (`lib/db/shop-queries.ts:57,92,150`), so *any* option that leaves a private board private keeps it invisible there. "Free boards must stay public" is a rule about **new** saves (`actions.ts:167`), not a property the Shop depends on.

| Option | What happens to boards over the limit | Private boards | Shop effect | Risks |
|---|---|---|---|---|
| **A. Keep everything, block growth (RECOMMENDED)** | All stay; open, edit, print, export-as-JSON all still work. No new boards while `total >= cap`. | Stay private. Free can only flip them **to public** — this is exactly the existing one-way rule (`setModelPublic`, `actions.ts:487`, `not-premium`). | None. A re-subscribe changes nothing in the database. | Free accounts can hold private boards (a loophole of size = what they built while paying). Acceptable; it is the kind option and costs no code beyond the insert-time checks. |
| B. Read-only beyond the cap (newest N editable) | Oldest boards become read-only, computed by rank, not stored | Stay private | None | Confusing ("why can't I edit this one now?"), rank changes as you edit, needs a *second* lock concept — `models.locked` (`schema.ts:94`) already means "the shaper locked it" and also blocks delete (`actions.ts:400`), so reusing it would trap users. |
| C. Hide beyond the cap from the rack | Boards vanish until upgrade | — | None | Data-hostage perception (Fusion 360 backlash in the pricing research). Do not. |
| D. Auto-publish private boards on downgrade | Boards become public | Become public | **Leaks private designs into the Shop** | Irreversible exposure. Never. |
| E. Delete after a grace period | Boards deleted | deleted | — | Destroys a shaper's work; contradicts "keep every saved board" for founders. Never. |

Add one read-only **grace** only for *billing* state: `subscriptionItem.canceled` keeps access until `period_end` (Clerk behaviour), `pastDue` keeps it for the retry window the provider applies; the reader treats both as "still the paid tier". Branding follows the same rule that Phase 19 already has: stored, not shown, nothing cleared on a lapse (`lib/brand-server.ts:9-15`) — keep it.

**Founders over the limit** need no special case under A: limits only apply to inserts, so a founder with 12 boards on Free keeps and edits all 12 and simply cannot add a 13th. Record `founder_at` anyway for the price lock and for the pricing page.

---

## 5. Question 4: database capacity

Method: nothing connected to a database. Numbers from (a) a throw-away script that serialises `buildSnapshot(...)` from the repo's own defaults and the committed blank catalogue (run locally, not committed), (b) `db/seed/blanks/shape3d-blanks.generated.json` (the 200 curve blanks), (c) the schema.

| Measurement | Bytes (compact JSON) |
|---|---|
| Snapshot, hand-set board, no blank (`blank: null`) | **2,604** |
| + a printed-stations catalogue blank (223 blanks) | min 3,489 · median 4,246 · max 5,158 |
| + a high-res blank copy (200 curve blanks; the board stores *its one* blank by value, `lib/geometry/blank.ts:155-157`, `rockers` excluded) | blank copy 2.3–4.9 KB (median 3.8 KB) ⇒ snapshot ≈ **5.0–7.7 KB** (+ ~150 B of slug/page/url the DB copy adds) |
| + wings, bottom cuts, channels, advanced rails | +0.3–1.5 KB |
| The repo's own comment (`lib/models/board-file.ts:48`) | "one board is about 7 KB" |

**Planning figure: 8 KB typical, 12 KB pessimistic** (jsonb stores numbers as `numeric`, often larger than text before TOAST compression; pglz usually claws that back, so disk is likely 4–8 KB — plan on the pessimistic one).

Per board row: ≈150 B tuple (24 header, uuid, 33-byte Clerk id, name, 2×timestamptz, bools, `started_from_id`, `copy_count`) + ≈150 B across three btree entries (`models_pkey`, `models_clerk_user_id_idx`, `models_shop_idx`, `schema.ts:111-113`) + TOAST chunk overhead (~3%) ⇒ **≈ 12.5 KB per board all-in, pessimistic.**

| Store | Capacity at 12.5 KB/board | Notes |
|---|---|---|
| Neon Free **1 GB/project** (neon.com/pricing and the 2026-10-02 changelog; the older 0.5 GB figure in `pricing-tiers-2026-11-15.md` is stale) | ≈ 80,000 boards (≈ 40,000 at the old 0.5 GB) | Writes fail at the cap, no overage billing. Branches share the project's storage. |
| Neon Launch ($0.35/GB-month, no minimum) | 1,000,000 boards ≈ 12.5 GB ≈ **$4.40/month** | Storage is never the binding cost; compute ($0.106/CU-hour) is. |
| Today | ≈ 100 real boards (`lib/models/surface-report.ts` header: "all 102 boards", November 2026) ≈ 1.3 MB | The catalogue (`blanks`, 230 rows, up to 19 KB each, ~1 MB total) is smaller than noise. |

**The bigger per-account disk risk is logos, not boards:** `brand_logo` and `brand_wall_logo` are each capped at 500,000 characters of base64 (`lib/brand-preference.ts:100`) ⇒ up to ~1 MB per branded account (fixtures are 1–5 KB, so real ones are likely 20–200 KB). 1,000 maximal logos ≈ 1 GB. The cap already exists; just remember it when sizing the high tier on the free database.

**The binding limit is the home page, not disk (and it is what the per-tier cap should follow).** `app/page.tsx:73-95` runs `listModels` (every snapshot) → `rackModelsFromRows` → `parseSnapshot` + `rackBoardFigures` (litres) per board, then passes each full snapshot as RSC props to `SetupScreen` (`lib/models/rack-models.ts:28-40,109-135`). Cost scales linearly in boards owned, on every home load: ≈ 8–12 KB of payload and one litres computation each.

**Safe caps (recommendation, LOW-MEDIUM — measure in the phase with `scripts/check-saved-boards.ts`-style timing on real fixtures):**
- Free: **3** (founder's number, trivially safe).
- Low tier: **25–50**.
- High tier: **100** hard, "unlimited" only after the rack reads a card summary (name, figures, thumbnail art) instead of every snapshot — that is a *prerequisite phase* if the founder wants "a lot of boards" to mean more than ~100. At 100 boards the home render ships ≈ 0.8–1.2 MB of props.
- Founders over any of these: allowed (option A), but they inherit the same home cost; the production data (≈ 100 boards total) says this is not yet a real case.

---

## 6. Question 5: building the Pro files on the server

### 6.1 What the browser code uses today (all verified by reading)

| File | Builder | Libraries / APIs | Browser-only? |
|---|---|---|---|
| STEP | `lib/export/step.ts` (1,031 lines; imports only `../geometry/board-surface`, line 48) | none, no WASM; `TextEncoder` (global in Node) | **No** — pure |
| 3D .dxf | `lib/export/dxf.ts` (imports `./xyz`), assembled in `lib/export/cad-files.ts:22-26` | none | **No** — pure |
| Worker wrapper | `components/3d/cad-files.worker.ts`, hook `use-cad-files.ts` | Web Worker, `Transferable` buffers | wrapper only; the work is `cadFiles(surface, name)` |
| `.brd` | `lib/export/brd.ts`, `brd-preview.ts` | none | **No** |
| Long sheet | `components/template/build-long-sheet-pdf.ts:24` | `jspdf` ^4.2.1 (built-in Helvetica, "no font to wait for", `export-preview-dialog.tsx:470`), `./build-template-pdf`, `drawMarkBlock`, `print-sheets/drawings/wordmark` | No DOM access found (grep for `window`/`document`/`canvas` in the long-sheet files returned only a comment); `build-long-sheet-pdf.test.ts` runs it in Vitest's node environment |
| Surface input | `designCrossSectionInput` → `buildBoardSurface` (`lib/geometry/board-surface.ts:301`) | pure; **already assembled from saved fields in `lib/shop/shop-wire.ts:25-41`** (`designSideProfile`, `designFinPlacement`, `designBottomBoard`, `deriveEffectiveRails`, `buildOutline`) | **No** |

Only the *order form* needs browser resources (fonts and pictures fetched by `sheet-fonts`/`sheet-images`, `print-order-form.ts:13-18`), which is one reason not to move it.

### 6.2 Can it run in a Vercel function? **Yes** (HIGH for STEP/dxf/.brd; MEDIUM for the long sheet)

- Vercel (docs fetched 2026-12-11): 2 GB / 1 vCPU default, 300 s default duration, 250 MB bundle; **response bodies are capped at 4.5 MB except streamed responses**, request bodies 4.5 MB (a design is ~10 KB). A 12'0" board's STEP is ~20 MB and the .dxf ~24 MB (`use-cad-files.ts:7-9`), so **stream** them (a `ReadableStream` chunking the `Uint8Array`) — or gzip, but the saved file must be the raw text, so stream raw.
- Build time is ~1.5 s per file on a laptop (same comment) — comfortably inside the default duration; set `export const maxDuration = 60` (`node_modules/next/dist/docs/.../02-route-segment-config/maxDuration.md`).
- Spike needed for the long sheet: confirm `jspdf` bundles for the Node runtime under Next's server build (add to `serverExternalPackages` if not) — Vitest passing is not proof of a Next server bundle. Flag for the phase.

### 6.3 Design

```
POST /api/pro-files/{step|dxf|long-sheet|brd}      app/api/pro-files/[kind]/route.ts   (runtime nodejs, maxDuration 60)
  body (application/x-www-form-urlencoded or multipart): fields=<JSON DesignSnapshotFields>, name, system(long sheet)
  1. auth()                                  → userId, sessionClaims                   (proxy.ts already runs clerkMiddleware)
  2. entitlementsOf(sessionClaims).has("cad-files" | "long-sheet" | "brd-export")  else 403 text/plain
  3. parseSnapshot(buildSnapshot(fields))    → the SAME validator saveModel uses (T-02-05); never trust the body
  4. lib/export/design-surface.ts (NEW, extracted from shop-wire.ts:25-41)  fields → BoardSurface
  5. cadStep / cadDxf / brdText  (unchanged pure writers)  |  long sheet: summarizeDesign(fields) for dims, brandLogo from readBrandPreference(userId) — server-read, never client-sent
  6. Response(stream, { 'Content-Type': application/step|dxf|pdf, 'Content-Disposition': attachment; filename*=UTF-8''<boardFileStem>.step, 'Cache-Control': 'private, no-store', Set-Cookie: dl-<token>=1; Max-Age=60 })
```
- **Posted fields, not a saved-board id.** The 3D page and TEMPLATE work on unsaved edits; the store already produces `designSnapshotFields` (`design-store.tsx:2052-2055`). A saved-id design would force "save first, wait for Saved" before every export. (A saved board id is the fallback if the founder prefers it; then the route reads the row owner-scoped like `duplicateModel`, `actions.ts:340-343`.)
- **Shared pipeline, no copy-paste.** Extract the first 12 lines of `shopWireModel` into `lib/export/design-surface.ts` and have both `shopWireModel` and the route call it (Rule 1: one pipeline, tested once). `three-d-screen.tsx:344-351` keeps its own memoised call because it feeds the renderer.
- **Free pages stop shipping the builders at all.** After the move, delete `cad-files.worker.ts`, `use-cad-files.ts` and the dynamic `import("./build-long-sheet-pdf")` (`export-preview-dialog.tsx:325`) from the client; the to-do's dev-tools hole closes because the code is gone from the bundle, not merely behind a flag. `lib/export/pro-files-source.test.ts` flips from "a free page never imports X" to "no client file imports X".

### 6.4 Keeping the download inside Safari's tap

Safari's rule (kept by `components/download.ts:1-10`): the save must start inside the gesture; a `fetch` awaited *then* a link click is stale. The to-do's own wording is the answer — "the tap starts a download link the server answers". Three ways, best first:

1. **Native form POST in the tap (RECOMMENDED).** The button is a real `<form method="post" action="/api/pro-files/step">` with a hidden `fields` input filled in `onSubmit`/`onClick` synchronously, targeting a hidden `<iframe name="pro-file">`. A form submission started by the tap is the user's gesture; the `attachment` response saves without navigating the page. "Preparing…" is driven by the classic **cookie-poll**: the response sets `dl-<token>` and the client polls `document.cookie` (plus a timeout → the existing failed line, `three-d-controls.tsx` `preparing/failed` states). Errors (403/500) land in the invisible iframe, so the timeout is the failure signal — keep the failed line and the "next tap retries" behaviour already in `use-cad-files.ts:154`. MEDIUM: needs a real iPhone Safari + Home-Screen-app check (the project's rule: only real devices count, `PROJECT.md` Key Decisions).
2. **GET download link after a server-side prepare** (tap = `<a href download>` to a one-use URL): needs storage between prepare and fetch (Vercel Blob or DB) — more moving parts, same gesture rule. Only if (1) fails on a device.
3. **Prefetch the bytes ahead of the tap** (what the worker does today, moved to a fetch): 44 MB per board per edit on a phone; even gzipped it re-downloads on every change. Reject.

The `.brd` is the easy one: it already has a two-step flow (Export tap makes the file and the preview, *Save* tap downloads — `three-d-screen.tsx:486-529`), so the first tap can be an awaited `fetch` to the route returning bytes (< 4.5 MB) and the second tap stays `download(...)` from memory. Preview needs only the bytes plus the client-side `sides` object.

### 6.5 What stays in the browser

Full-size template and order form PDFs stay client-built (UI lock). Moving the order form needs fonts and images read on the server (`sheet-fonts`, `sheet-images`) and interacts with `openPrintTab` — large, fragile, and it would not stop someone printing the *screen*. Revisit only if print revenue matters and after the entitlement reader is in.

---

## 7. Question 6: identifying founders and carrying the hand marks

**Facts:** Clerk's `user.createdAt` exists on the user object but **not in the session token** (no created-at claim; only `iat`). Today's hand marks are `publicMetadata.plan = "pro"` (`lib/premium.ts:13`) and the founder's own `role: "founder"` (`lib/founder.ts:14-20`); the `user.created` webhook has only been subscribed since 2026-10-10 (`lib/clerk-webhook.ts:26`), so older accounts never produced an event.

**Recommended mechanism (two layers, idempotent, race-free):**
1. **Cutoff constant** `FOUNDER_CUTOFF = <go-live instant>` in `lib/entitlements/founders.ts` (pure, tested), and the new billing/user webhook branch that inserts an `account_entitlements` row with `founder_at = now` for any `user.created` whose `created_at < FOUNDER_CUTOFF` — closes the gap for sign-ups between the backfill and go-live.
2. **One-time backfill script** `scripts/seed-founders.ts`, run by the founder with `SEED_ENV_FILE=<file>` exactly like `scripts/seed-blanks.ts` (agents never touch the production string — CLAUDE.md "Database"): pages Clerk's `users.getUserList` (limit 500, offset loop), and for every user with `createdAt < FOUNDER_CUTOFF` upserts `{ clerk_user_id, founder_at: createdAt }`; for every user whose `publicMetadata.plan === "pro"` also sets `hand_grant_tier = 'high'`. Print counts only, never ids (the house rule from `export-saved-boards.ts`), and read back with a `--check` mode (the read-back proof rule). Re-runnable (upsert) up to cutoff.
3. **Reader order after the backfill:** billing plan (claims) > `hand_grant_tier` (mirror) > legacy `metadata.plan` (claims) > free. The legacy claim path stays until the founder confirms the backfill, then is removed; hand-marked accounts keep working throughout because the claim path needs no row.

Why not metadata-only (`publicMetadata.founder = true` written by the script)? It would ride in the token for free, but the founder's *choice* (free months vs discount), the price-lock flag and the lapse bookkeeping are mutable business state that needs a row, and `updateUserMetadata` for thousands of users is rate-limited. Why not compute from `createdAt` at request time? It needs a custom session claim (LOW: whether Clerk's template shortcodes expose `user.created_at` was not verifiable from the docs) and still leaves reward state homeless.

**Founders' price on the billing side** (open — the largest unknown): Clerk plans have one price; "price kept while the account never lapses" is either a hidden founders plan, a forever coupon, or a Stripe-direct feature. Resolve in STACK.md/phase research before the table above is final; the `founder_price_kept` column and the webhook mapper are the only places that change.

---

## 8. New vs modified components

**New**
| File | Purpose |
|---|---|
| `lib/entitlements/{tiers,from-claims,board-save,snapshot-features,founders}.ts` + tests | The reader, limits table, insert decision, UI-lock detector, cutoff (pure, Vitest) |
| `lib/entitlements-server.ts` | `getEntitlements()`, `getEntitlementsFor(userId)`, `resolveEntitlementsHandoff()` |
| `components/entitlements-provider.tsx` | `useEntitlements()` for locks and the Pricing/Settings UI |
| `lib/db/board-counts.ts`, `lib/db/entitlements-queries.ts` | counts; mirror upsert/read |
| `lib/db/schema.ts` `accountEntitlements` + `drizzle/0021_*.sql` | additive table (production first) |
| `app/api/webhooks/clerk-billing/route.ts` + `lib/billing-webhook.ts` | isolated billing events → mirror |
| `app/api/pro-files/[kind]/route.ts` + `lib/export/design-surface.ts` | server-built files |
| `app/pricing/page.tsx`, terms/privacy rewrite | billing UI (provider component or own page) |
| `scripts/seed-founders.ts` | founder/hand-mark backfill |
| a stand-in (`SHAPER_ENTITLEMENTS_STAND_IN` cookie, dev only, literal `process.env.NODE_ENV` per `lib/brand-server.ts:16-22`) | so e2e can walk locks and limits signed-out |

**Modified**
`lib/premium.ts` (shim, then deleted); the 8 server callers in section 2.1; `app/design/actions.ts` (decision + new refusal reasons, `SaveModelResult`); `app/actions/account.ts` (per-board decision, skipped-for-limit report); `lib/shop-logo-server.ts` + `lib/shop/shop-logo.ts` (mirror, drops the Clerk call); `lib/db/account-deletion.ts` (+ its schema-scan test); `lib/clerk-webhook.ts` untouched except documentation; `lib/auth/open-access.test.ts` (new route); `components/brand-provider.tsx` (drop `proFiles`/`premium`); `components/3d/three-d-screen.tsx` + `three-d-controls.tsx` (form-POST buttons, delete the worker path); `components/template/export-preview-dialog.tsx` (long sheet via route; lock cards 2/2b); rail/fin/bottom/print controls (lock helper); `components/design/design-store.tsx` (new refusal classes); rack and name-prompt copy ("Private boards are a premium feature" at `board-name-prompt.tsx:9-12`).

**Untouched (explicitly):** everything in `lib/geometry/` (Rule 1), the snapshot format and `DESIGN_SNAPSHOT_VERSION` (no tier field in a board; "there is no per-board tier"), `deleteModel`, `setModelLocked`, rating/report/hide actions.

---

## 9. Patterns to follow

1. **Refuse with a value, throw a class client-side** (existing Shop-refusal idiom): `board-limit`, `private-limit`, `not-entitled` join `ShopRefusalReason`.
2. **Server decides, browser asks**: the browser may send an *intent* (`"public"`), never a result.
3. **Additive migration first, then deploy, then backfill** (CLAUDE.md order), with the founder-run read-back (`SEED_ENV_FILE`, `--check`) — the table is additive, so it migrates production before the code that reads it ships.
4. **Stand-in per new server gate**, dev-only, dead in production builds, with an `e2e/prod/` spec proving it is dead (`e2e/prod/brand-stand-in.spec.ts` pattern).
5. **Source-contract tests** for "no client file imports the file builders" and "every UI-only gate is listed".

## 10. Anti-patterns to avoid

- **A tier column on `models` or in the snapshot.** The design is the design; entitlements are the account's. (Also would break the Shop copy/"Open as a Copy" flow.)
- **Reading Clerk's Backend API on a hot path** (the current Shop-logo call). Mirror it.
- **Putting the billing handler on the account-deletion webhook.** One bug could switch off deletion.
- **Counting from the browser or a cached claim.** Always the live query.
- **Stripping gated settings on save or downgrade.** Locks live on controls, not on stored values.
- **Prefetching 44 MB of CAD files per edit** to satisfy Safari.
- **Silent publish at the private cap.**
- **Awaiting a fetch and *then* clicking a download link in the tap** (Safari staleness, `components/download.ts:1-10`).

## 11. Question 7: suggested build order

| Phase | Content | Why here | Depends on | Research flag |
|---|---|---|---|---|
| 24 | **Entitlements foundation (no money yet).** `lib/entitlements/` pure module + tests; shim `isPremiumClaims`; `EntitlementsProvider`; move the 8 server callers and client `premium` readers; stand-in; `account_entitlements` migration 0021 (production first) + deletion-batch wiring | Every later phase asks this reader; behaviour for current users must not change (hand-marked Pros stay Pro) — prove with the existing brand/shop suites green | nothing | Standard patterns |
| 25 | **Server-built Pro files.** `design-surface.ts` extract; `/api/pro-files/*` (STEP, dxf, long sheet, optionally `.brd`); form-POST buttons; delete worker/dynamic imports; flip `pro-files-source.test.ts`; real-iPhone + Home-Screen check | The founder's explicit pre-payment blocker (to-do 2026-12-10, major); independent of billing; can use hand-marked Pros to test | Phase 24 | **Yes** — jsPDF in the Next server bundle; Safari form-POST download on a real device; streaming/Content-Disposition; cookie-poll "Preparing…" |
| 26 | **Board limits.** `boardSaveDecision`, conditional insert, counts, new refusal reasons, `intent: "public"`, rack/save-box copy, import skipped-for-limit report; downgrade option A; stand-in e2e walk | Needs the reader; needs no billing (test with hand marks/stand-in); makes downgrade semantics real before anyone can downgrade | 24 | Measure home-page cost at 50/100 boards; decide caps |
| 27 | **UI locks** for the browser-only gates (Advanced menus, fin models, BOTTOM controls, print cards, `.brd` import, photo tracing if gated) + the "this board uses features your plan does not edit" notice + the source-contract list | Pure UI on top of the reader; low risk; can run parallel to 26 | 24 | Per-control founder rulings (copy, what BOTTOM on Free still shows) |
| 28 | **Billing.** Provider setup (test mode), pricing page, checkout, manage/cancel, billing webhook route → mirror, Shop-logo mirror switch, terms/privacy rewrite | Only now is there something worth selling and nothing left to hand-wire | 24–27 | **Yes** — Clerk Billing gaps (3DS, tax, USD, beta), webhook payloads, token refresh latency after checkout; decision lives in STACK.md |
| 29 | **Founders + migration of hand marks.** `seed-founders.ts` (founder-run), reward choice UI, price lock bookkeeping, founder price in the pricing page, remove the legacy claim path | Needs the billing provider's plan/coupon model | 28 | **Yes** — how a forever founders' price is expressed in the chosen provider |
| 30 | **Stripe test-money run-through** (buy → unlock → cancel → re-lock → downgrade with over-limit boards → founder paths) and go-live gate (full suite, code review first per the project rule) | Matches the milestone's own last bullet | 24–29 | — |

Ordering notes: 25 before 28 is non-negotiable (the to-do). 26 before 28 so cancelling has defined behaviour. 24 before everything. 27 and 26 are independent and can overlap. If the rack must support more than ~100 boards, insert a **rack card-summary phase between 26 and 28** (see section 5).

## 12. Confidence and open questions

| Area | Confidence | Why |
|---|---|---|
| Gate inventory | HIGH | Every file/line read |
| Entitlements design | HIGH for structure, MEDIUM for Clerk specifics | `pla`/`fea`, `has()`, webhook event names confirmed on Clerk docs; payload fields, token lifetime/refresh latency and v1-vs-v2 token version of this app's tokens not stated |
| Server-built files | HIGH (STEP/dxf/.brd are pure and already assembled from fields in `shop-wire.ts`); MEDIUM (long sheet bundling, Safari form-POST behaviour on a real iPhone) | Vercel limits read from the docs page dated 2026-12-11 |
| Capacity | MEDIUM | Measured from code/catalogue, not the live database; jsonb on-disk size is an estimate |
| Founder mechanism | MEDIUM | Standard Clerk Backend list-and-upsert; rate limits and the price-lock expression in the billing provider are unverified |

Open questions for the founder or phase research: (1) do hand-marked Pros land on the high tier? (2) does `.brd` export move server-side in phase 25 or stay a UI lock? (3) the Shop-logo rule for a lapsed/downgraded owner stays "not shown, nothing cleared"? (4) is ~100 boards the right ceiling for "a lot of boards" or is the rack to be paged? (5) which provider expresses the founders' price?

## Sources

- Repo files cited inline (all read in `/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int`); `.planning/research/pricing-tiers-2026-11-15.md`; `.planning/todos/pending/2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`.
- Clerk: Billing for B2C (Next.js), Billing webhooks, session token claims — clerk.com/docs (fetched 2026-12-20). MEDIUM.
- Vercel Functions limits — vercel.com/docs/functions/limitations (page dated 2026-12-11). HIGH.
- Neon pricing / Free plan 1 GB — neon.com/pricing, neon.com/docs/changelog/2026-10-02, neon.com/blog/neon-free-plan-1-gb-per-project (search 2026-12-20). HIGH.
- Next.js 16 route handlers and `maxDuration` — `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/` (route.md, 02-route-segment-config/maxDuration.md). HIGH.
