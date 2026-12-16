# Phase 19: Your Brand on the Order Form and in the Shaping Bay - Research

**Researched:** 2026-12-07 (branch `premium-branding`, HEAD `ed57cebc`)
**Domain:** Clerk session claims, browser-side image resizing, jsPDF pictures, the SVG/PDF sheet grammar, three.js textures, Base UI dialogs, Drizzle additive migrations
**Confidence:** HIGH for everything measured here (all of it re-runnable from the scratch folder below); MEDIUM for Clerk dashboard steps (cited from Clerk's docs, not exercised); LOW only where marked (an iPhone's HEIC hand-over, which cannot be measured headless)

**How every number was produced.** All scratch work is in
`/private/tmp/claude-501/s/310246673680/scratchpad/plan19/research/` (its `README.txt` lists each script). Paper and screen
widths: `npx tsx --tsconfig ./tsconfig.json <script>` from the repo root against the real `components/print-sheets/`
modules (`e-brand-fit.ts`, `e-eps.ts`, `k-widths.ts`, `k-mark.ts`). Picture pipeline: `b-pics.mjs` run as
`/Users/kontoes/Code/shaper/_r19-pics.tmp.mjs` and deleted in the same command, headless Chromium 153.0.8010.12 and
WebKit 26.6 (Playwright 1.63.0), on test pictures made by `make_pics.py`. PDF: `d-pdf.ts` (jsPDF 4.2.1 through the repo's
own `renderSheetDoc`), rendered with macOS `sips` and inspected with pypdf 6.16.1. Bay: `f-entry.js` bundled with esbuild
0.28.2 (three 0.186.1 from the repo's node_modules), driven headless by `f-run.mjs`. Dialog: `g-entry.js` bundled with
React 19 + `@base-ui/react` 1.7.0, driven headless. Bundle weights: `esbuild --bundle --minify` of `entry-*.ts`. Nothing
in the repo was changed, no dev server was started, no database or Clerk call was made.

## Summary

Everything this phase needs already has a seat in the codebase, and the measurements found **no blocker**. The order
form's `image` item, `loadSheetImages` and jsPDF's `addImage` carry a transparent PNG data URL with no change to the
renderers: jsPDF writes the alpha as an SMask (proven by rendering the PDF over a red box), stores a picture used on two
pages once, never writes the alias into the file, and the PDF's bytes are identical whether the alias is the 68,884-char
data URL or a short key. Three's `TextureLoader` loads the same data URL headless in Chromium and WebKit, a transparent
PNG shows the wall's own colour through it, and a runtime swap (dispose, new geometry, `needsUpdate`) works. A hidden
file input inside a Base UI dialog opens the picker (`filechooser` fires) in both engines and picking a file does not
close the dialog.

Six findings the planner must act on: **(1)** the shrink-to-fit rule cuts the widest line with `…` at exactly the
fitted size because of a 7×10⁻¹⁵ mm floating-point overshoot — cut only when the factor hits the 5 pt floor;
**(2)** a 4000 × 4000 phone photo is still over the 500,000-character cap at 512 px (568,038 chars in Chromium, 637,490
in WebKit), so the contracted ladder refuses photos — a 384 rung would take them (392,298 / 373,918) and is a founder
call; **(3)** `createImageBitmap` throws on SVG in both engines and an SVG with no size decodes as 300 × 150, so SVGs go
through `<img>` drawn at the target size from their `viewBox`; **(4)** the write queue gives up silently, but the
UI-SPEC needs a save-failed line for the logo, so `createPreferenceWriteQueue` gains an optional `onGiveUp`;
**(5)** importing `order-form-page-1.ts` (or `order-form-page-2.ts`) into the always-mounted dialog costs ~370 KB
minified / ~80 KB gzipped, while a brand-block module built only on `sheet-text`, `sheet-page` and
`order-form-layout` costs ~39 KB / ~13 KB — so the brand builder lives in its own light module; **(6)** in Next the
React root is the document, so an inner `stopPropagation` is not a safe way to keep Esc from closing the dialog —
`onOpenChange(open, details)` with `details.reason === "escape-key"` and `details.cancel()` is (proven to work).

**Primary recommendation:** read premium from **Clerk session claims** (`auth().sessionClaims.metadata.plan === "pro"`)
through one pure function in `lib/premium.ts`; store the brand in **nine additive nullable columns** on
`user_preferences` (migration `0014`, production before the deploy); keep the logo as a PNG data URL that is the sheet
item's `src`, the SVG's `href` and the texture's URL alike; prove the premium path in the browser suite with a
**dev-only stand-in** (`SHAPER_BRAND_STAND_IN` + a cookie), the same seam the practice rack uses, proven dead by an
`e2e/prod` spec.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### The premium mark (ambiguity rows A and F)
- **D-01:** An account is premium by a **Clerk public-metadata flag** the founder sets by hand in the Clerk dashboard
  (a plan name, e.g. `plan: "pro"`; the exact key and value are the planner's, written once in one place). **One reader
  function** in the app answers "is this shaper premium?" and everything in this phase and Phase 20 asks it; when
  Clerk Billing arrives in M5, only that reader changes. No database column for the plan. — **Reversibility:** costly —
  the reader is one function, but every gate in Phases 19 and 20 calls it, and M5's billing check must keep its shape.
- **D-02:** During the beta **only accounts the founder marks by hand** are premium. Nobody is premium by default;
  there is no "everyone until billing" window.
- **D-03:** On lapse the brand is **kept, not shown**: the logo and lines stay on the account; the order form and the
  bay go back to today's look; the Your Brand section says branding is a premium feature; marking the account premium
  again brings the brand straight back with nothing to re-enter.
- **D-04:** A free shaper sees **the Your Brand section, locked**: it appears in settings with a short line saying it
  is a premium feature and nothing editable. No upload, no lines, no preview of their own.
- **D-05 (gating, carried from D-01 and D-03):** premium is decided on the server, where the account's preferences are
  read, and the client is told whether the brand is active; a free or lapsed account's page never receives the brand
  for drawing. The sheet builder and the bay draw the brand only when told it is active.

#### The logo file (ambiguity rows B and C)
- **D-06:** The logo lives **in the database, resized**: the browser shrinks the uploaded picture to a bounded size
  (about 1024 dots on its long side; the planner fixes the number and a byte cap of a few hundred KB) and the app
  stores it as text (a PNG data URL or base64) in a new nullable column on `user_preferences`, beside the shaper's
  other preferences. No new service, no new bill; deleted with the account like every other preference; one additive
  migration, which goes to production BEFORE the deploy (CLAUDE.md, Database). The PDF and the bay read the same
  stored picture. — **Reversibility:** one-way — a migration adds the column; moving to a file store later means a
  second migration and a copy of every stored logo.
- **D-07:** A shaper may upload **PNG, JPG or SVG**. An SVG is drawn to a PNG in the browser on upload, so the stored
  picture, the PDF and the walls only ever see one kind (PNG, with transparency where the original had it). The
  section's wording suggests a transparent PNG for the best result on the walls.
- **D-08:** On the walls the logo reads **as uploaded**: a transparent PNG paints onto the wall in its own colours;
  a JPG or an opaque logo hangs as a sign with its own background. No white-stencil treatment, no switch. The shaper
  controls the look by what they upload.

#### The form's brand block (ambiguity rows D, E and I)
- **D-09:** The brand block goes **inside today's logo box** on page 1 — the rounded ink box at the left of the
  header band where the SHAPER wordmark is centred now (`page1Frame().logoBox`; the band is `share.header` = 0.12 of
  the sheet's inner height, the box spans the spine, the gap and the left column). Both layouts fit that box; the
  band's height and everything below it do not move. The planner measures the type sizes and the logo's room in each
  layout and shows the founder pictures.
- **D-10:** The wide layout: the logo across the top of the box, the lines under it. The tall layout: the logo at
  the left of the box, the lines to its right. **The shaper picks** which, with two tiles in Your Brand, each
  showing a preview of the block as it will print (the founder chose this over reading it from the picture's
  proportions; a sensible default tile may be pre-selected from the proportions, but the pick is theirs).
- **D-11:** The lines are: **company or shaper name (optional), phone number, address as up to two lines, and one
  line for an email address or website** — five lines at most, so the type in the box is small. An empty line closes
  up; the box never shows a blank row. Every line is typed free text; nothing is validated beyond length.
- **D-12:** Shaper Assistant's own mark on a branded sheet: **the wordmark leaves the header box; a small line at the
  foot of each page keeps the app with the sheet.** The page mark already prints the site address at the right foot
  of every sheet (`L.pageMark`); the planner decides whether that address is the footer line as it stands or is
  reworded (for example "Made with shaperassistant.com") so it reads as a credit on a branded sheet. A free shaper's
  sheet is unchanged, wordmark and page mark alike.
- **D-13:** On page 2 and the bottom-contour pages **the shaper's logo takes the wordmark's slot in the
  identification strip**, scaled into the strip's height (`L.strip.wordmarkWidthMm` is the slot today); a tall logo
  takes less width and the board's name moves left. Nothing else in the strip changes. The shaper's name does not
  join the strip.

#### The bay walls and the Your Brand section (ambiguity rows G and H)
- **D-14:** The shaper's one logo hangs on **all four walls in the same places the founder's logos have** — above the
  light strips on the two side walls (`baySideLogo`, `BAY.sideLogoShare`) and high on the two end walls
  (`bayEndLogo`, `BAY.endLogoWidthShare` / `endLogoDropShare`) — **fit by its shape**: scaled into the room each place
  has by the picture's own proportions (a square logo fills the side-wall square; a wide one takes the end wall's
  width). The founder's circle and line logos are not shown to a premium shaper.
- **D-15:** In the **no-room view** (the Room icon's third step, where today the founder's line logo alone stays on
  the back wall) **the shaper's logo stays there** in its place.
- **D-16:** The shaper enters it in **Your Brand, a new section in App Default Settings** (the gear menu on a
  computer, the ☰ menu on a phone; `components/app-settings-dialog.tsx`), beside Units and Fit & Tip Defaults: an
  upload control, the two layout tiles with previews, the five lines, a Remove logo control, and a preview of the
  order-form block as it will print. Like the rest of that dialog, changes apply as they are made.

#### Project habits carried into this phase (not asked; standing rules)
- **D-17:** No code before the founder approves the plan; pictures of every screen and sheet before each merge;
  the founder's go before any push; one go-live unless the planner proposes two at approval.
- **D-18:** `/privacy` names the new stored data (a logo and business contact details, on the account, deleted with
  it) in one sentence, as the saved-board file work did.

### Claude's Discretion
- The Clerk metadata key and value, and the reader's name and home (one file).
- The resize bound and byte cap; the data-URL vs base64 storage detail; the upload's error wording when a file is
  too big or not a picture.
- Type sizes and the logo's room inside the box in both layouts (measured, shown in pictures).
- Whether the footer credit is the page mark's site address as it stands or a reworded line (D-12).
- How the strip's name column takes the width a tall logo frees (D-13).
- Which layout tile is pre-selected before the shaper picks (D-10).

*(The approved `19-UI-SPEC.md` has since made every one of these calls; the founder ruled on its four starred ones on
2026-12-07: credit `Made with www.ShaperAssistant.com`, lines-without-a-logo print nothing, side walls fit the 800.4 mm
square, and a too-long line shrinks the whole block to a 5 pt floor then ends in `…`.)*

### Deferred Ideas (OUT OF SCOPE)
- **Phase 20 — Pro Files** (one long sheet; 3D `.dxf` and STEP (`.step` / `.stp`)): its own SPEC, its own discussion once the premium
  reader (D-01) exists.
- **Billing (M5):** Clerk Billing replaces the hand-set flag inside the one reader; the Your Brand lock line can then
  link to the upgrade.
- **Vercel Blob / photo uploads** (to-do 2026-08-19): not needed for a resized logo in the database; revisit if large
  originals or many files are wanted.

#### Reviewed Todos (not folded)
- *Read and write quad and five-fin setups in a .brd* — export, unrelated (matcher score 0.2).
- *A community Board Rack of boards other shapers have made public* — its own milestone (0.2).
- *Belly bottoms and Symmetrical rails in the .brd import* — import, unrelated (0.2).
</user_constraints>

<phase_requirements>
## Phase Requirements

There is no `.planning/REQUIREMENTS.md`; the SPEC is the requirements file (`19-SPEC.md` § Requirements).

| ID | Description | Research Support |
|----|-------------|------------------|
| R1 | A shaper's brand, entered once on the account (logo + name, phone, address, beside the other preferences, follows to any device) | § C storage (nine columns, migration 0014), § G dialog wiring, § B picture pipeline, § A server-side premium gate on every write |
| R2 | The logo and lines on the printed order form | § D the logo in the PDF (data URL as `src`, SMask proven), § E brand block builder, strip slot and page-mark credit |
| R3 | Two layouts by the logo's shape (wide on top, tall/square at left) | § E fitting rule measured in both layouts, `logoBoxRect()` light mirror, pre-selection rule aspect ≥ 2 |
| R4 | The logo on all four walls of the 3D bay | § F two pure fits in `shaping-bay.ts`, `setBrandLogo` handle method, headless texture + swap proof |
| R5 | Premium only; a free shaper keeps exactly today's sheet and room | § A one reader, § H stand-in seam + byte-identity tests, Edge Coverage and Prohibitions |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- **Plain English** to the founder in every summary, commit message and answer: what it does to the board or the screen.
- **Rule 1:** geometry math lives in `lib/geometry/`, pure (no React, browser, database or `three` import), every
  exported function unit-tested; expected values generated, never hand-typed. The two new bay fits belong there.
- **Rule 2:** metric in the data; every design-value conversion through `lib/geometry/units.ts`; **no `25.4` (or
  `2.54`) anywhere else** — `lib/units-isolation.test.ts` walks every non-test file in `components/print-sheets/` and
  `components/print-sheets/drawings/` for it, and any print-surface file that imports `lib/geometry/units` must be
  named in its ledger. Branding is identity, not measurement: nothing in it goes through `units.ts`.
- **Printed paper:** one page description in millimetres drawn by jsPDF and as SVG; every paper and type size in
  `components/print-sheets/order-form-layout.ts`.
- **Database rule:** additive changes migrate **production first, before the code that uses it ships**
  (`npm run db:migrate:prod` from the branch carrying the migration); development is migrated during the work. Drizzle
  names every column on every insert, so code that knows a new column breaks every preference save until the column
  exists.
- **Never read, print or name an `.env*` file**; `.env.local` is pulled, never hand-edited.
- **Three screen switches** stay separate: width → layout (`max-shell`/`shell` at 820), pointer → control size
  (`coarse:`), height → short screen (`[@media(max-height:500px)]`). The section reads none of them in JavaScript.
- **Next.js 16 is not the Next you know:** read `node_modules/next/dist/docs/` before writing code (AGENTS.md).
- **Stack is fixed:** Next 16 + React 19 + TS strict, Tailwind v4, shadcn on Base UI, Clerk, Neon + Drizzle, Vitest,
  Playwright. No new package (this phase needs none — see Standard Stack).
- **GSD workflow:** edits only through a GSD command; `npm run build` only from the main checkout.
- **Testing:** `npm test` (all suites green), `npm run test:e2e`, `npm run test:e2e:phone`, `npm run test:e2e:prod`
  (a production build on 3107, catches what StrictMode hides).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| "Is this shaper premium?" | API / Backend (server: `auth()` session claims) | — | D-05: the server decides; the client is only told. One pure reader in `lib/premium.ts`. |
| Reading the brand for a page | Frontend Server (root layout handoff) | Database | Joins the five existing handoffs in `app/layout.tsx:75-82`; a non-premium page never receives it. |
| Writing the brand | API / Backend (Server Actions) | Database | `await auth()` first, premium re-checked, every value re-validated (allow-list) before the upsert. |
| Turning an upload into a stored PNG | Browser / Client | — | Canvas, `createImageBitmap`, `<img>` — browser APIs; only the size decisions are pure and live in `lib/brand/`. |
| Storing the logo and lines | Database / Storage | — | Nine nullable columns on `user_preferences`; deleted with the row by `lib/db/account-deletion.ts`. |
| The brand block's layout | Browser / Client (pure builder in `components/print-sheets/`) | — | Same page description drawn by jsPDF and SVG; pure, unit-tested in node. |
| The bay's fitted sizes | Pure geometry (`lib/geometry/shaping-bay.ts`) | Browser (three.js scene) | Rule 1: numbers in `lib/geometry`, textures and meshes in `components/3d/board-scene.ts`. |
| Proving the premium path in the suite | Frontend Server (dev-only stand-in) | — | The suite runs signed out on fake Clerk keys; a stand-in gated on the literal `process.env.NODE_ENV` is dead in a production build. |

## Standard Stack

### Core (all already installed — this phase adds no package)

| Library | Version (read from node_modules) | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@clerk/nextjs` | 7.8.2 | `auth()` → `sessionClaims` for the premium flag | Already the app's auth; session claims cost no network call [CITED: clerk.com/docs/guides/secure/basic-rbac] |
| `@clerk/shared` | 4.30.1 | `CustomJwtSessionClaims` global interface for typing `metadata` | Declared in `node_modules/@clerk/shared/dist/types/jwtv2.d.ts:37` [VERIFIED: read this session] |
| `next` | 16.3.6 | Server Actions (1 MB body cap), root-layout handoff | [CITED: node_modules/next/dist/docs/01-app/02-guides/server-actions.md:83] |
| `jspdf` | 4.2.1 | `addImage` of the PNG logo, alpha kept as SMask | Measured this session (§ D) |
| `three` | 0.186.1 | `TextureLoader.load(dataUrl)`, `MeshBasicMaterial({ transparent: true })` | Measured this session (§ F) |
| `@base-ui/react` | 1.7.0 | Dialog: `onOpenChange(open, details)`, `details.reason`, `details.cancel()` | Read in source this session (§ G) |
| `drizzle-orm` / `drizzle-kit` | 0.45.2 / 0.31.10 | Columns + migration 0014 | The house ORM |
| `vitest` | 4.1.11 | Pure builders, fits, reader, ladder decisions | `vitest.config.ts` includes `lib/**/*.test.ts`, `components/**/*.test.ts`, node env |
| `@playwright/test` | 1.63.0 | iPhone / Android / desktop projects; `e2e/prod` | Chromium + WebKit installed (`~/Library/Caches/ms-playwright`: chromium-1243, webkit-2359) |

**Installation:** none. **Version verification:** versions above were read from each package's `package.json` in
`node_modules` this session (`node -e "require('<pkg>/package.json').version"` or `grep '"version"'`).

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Session claims | `currentUser()` | No dashboard change, always fresh — but one Backend API call (`GET /v1/users/{id}`) per request, counting toward the production limit of 1000 requests / 10 s (100 in development) [CITED: clerk.com/docs/reference/nextjs/app-router/current-user; clerk.com/docs/guides/how-clerk-works/system-limits]. The root layout runs on every page, so every signed-in page view would spend one. Rejected. |
| Nine columns | One `brand_logo` column + one JSON column for the rest (the UI-SPEC's open item 4 suggestion) | A JSON column written whole lets two devices overwrite each other's line edits; patching it needs a jsonb merge or read-modify-write. Nine columns follow `fit-defaults`' proven per-field patch (`app/actions/fit-defaults.ts`). Recommended: columns. |
| Logo inline in the handoff | A `GET /api/brand-logo?v=` route | The route keeps every page's payload small but adds a public endpoint, an auth+premium check per fetch, and two `src` kinds (route URL after a reload, data URL right after an upload). Recommended: inline for this phase; the route is the fallback if the payload measurement (Open Question 2) disappoints. |

## Package Legitimacy Audit

This phase installs **no external package** (UI-SPEC § Registry Safety: "This phase adds no npm package"; confirmed by
this research — every capability above is served by an installed dependency). The legitimacy gate has nothing to run on.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none new) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none. **Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
                       Clerk session JWT (metadata.plan, ≤60 s stale)
                                       │
 request ──► app/layout.tsx ──► resolveBrandHandoff() ──► isPremiumClaims(sessionClaims)
                                       │                        │ false / signed out
                                       │                        └──► { kind: "locked" }  (no brand data sent)
                                       │ true
                                       ├──► dev stand-in? (NODE_ENV≠production && SHAPER_BRAND_STAND_IN==="1" && cookie)
                                       └──► readBrandPreference(userId) ─► Neon user_preferences (9 cols)
                                                 │ throws → { kind: "unreadable" }
                                                 ▼
                                   { kind: "premium", brand: { logo | null, layout, lines } }
                                                 │ (RSC payload)
                                                 ▼
                                      <BrandProvider handoff>  (client; no browser copy)
                 ┌───────────────────────────────┼───────────────────────────────────────┐
                 ▼                               ▼                                       ▼
   App Default Settings › YOUR BRAND    SUMMARY: useOrderFormSheetInput()          3D: ThreeDScreen
   (next/dynamic premium body)          brand: activeBrand | null                   setBrandLogo(active?)
     │ pick file                          │                                          │
     ▼                                    ▼                                          ▼
   decode (bitmap | <img> for SVG)      buildOrderFormSheets(input)               board-scene: logo() x2
   → canvas ≤1024 → PNG data URL        ├ page 1: brandBlockItems(…) in logo box   (side square / end fit)
   → ladder 1024/768/512 vs cap         ├ strip: strip-brand-logo slot
     │                                  └ page mark: "Made with" credit
     ▼                                    │                     │
   saveBrandLogo(...)  ──► Server Action  SheetPageSvg (screen)  loadSheetImages → renderSheetDoc (jsPDF, SMask)
   saveBrandPreference(patch)  (auth → premium → validate → upsert)
```

### Recommended file layout (new files marked +)

```
lib/
├── premium.ts                    + pure: PREMIUM_PLAN, isPremiumClaims(claims)       (Phase 20 reuses it)
├── premium.test.ts               +
├── brand-preference.ts           + pure: types, allow-list reader, patch parse, insert/update helpers,
│                                    BRAND_PREFERENCE_KEYS, pre-selection rule, PNG header check
├── brand-preference.test.ts      +
├── brand-server.ts               + resolveBrandHandoff() (auth → premium → stand-in → read)
├── brand/logo-size.ts            + pure: target sizes, ladder decision, cap
├── brand/logo-size.test.ts       +
├── brand/brand-stand-in.ts       + pure: brandStandInEnabled({nodeEnv, flag}), cookie names, fixture choice
├── brand/__fixtures__/*.png      + two small fixture logos (wide 4:1, square), made by a committed script
├── db/queries.ts                   + readBrandPreference(clerkId)
├── db/schema.ts                    + nine columns
├── account/account-data.ts         drop brand keys from the export
├── preference-handoff.ts           + optional onGiveUp in the write queue
└── geometry/shaping-bay.ts         + bayBrandSideLogo(aspect), bayBrandEndLogo(aspect)
app/
├── actions/brand.ts              + saveBrandLogo, saveBrandPreference
└── layout.tsx                      + sixth handoff, <BrandProvider>
components/
├── brand-provider.tsx            + client provider + useBrand()
├── brand/your-brand-section.tsx  + the premium body (loaded with next/dynamic)
├── brand/logo-picture.ts         + browser-only: decode + draw + encode (calls lib/brand/logo-size.ts)
├── print-sheets/order-form-brand.ts + pure: logoBoxRect(), brandBlockItems(), stripBrandSlot()
├── print-sheets/order-form-input.ts   + brand: SheetBrand | null
├── print-sheets/sheet-images.ts       + `data:` branch (no fetch, no cache)
├── print-sheets/__fixtures__/sheet-images-from-disk.ts + `data:` branch (required)
└── 3d/board-scene.ts, 3d/three-d-screen.tsx + setBrandLogo
drizzle/0014_<name>.sql, drizzle/meta/0014_snapshot.json, _journal.json idx 14
scripts/check-preference-columns.ts   + expects the nine columns (the production proof)
e2e/brand-*.spec.ts, e2e/prod/brand-stand-in.spec.ts +
```

### Pattern 1: One premium reader on session claims (D-01, D-05)

**What:** the flag lives in Clerk public metadata as `{"plan": "pro"}`; the session token is customised to carry
`publicMetadata` as a `metadata` claim; one pure function reads it.
**When:** every gate in Phases 19 and 20.

```ts
// lib/premium.ts — pure: no Clerk import, so it is unit-testable and M5 changes only this body.
export const PREMIUM_PLAN = "pro";
/** True only for a session whose public metadata says plan "pro". Any other shape is free. */
export function isPremiumClaims(claims: unknown): boolean {
  if (typeof claims !== "object" || claims === null) return false;
  const metadata = (claims as { metadata?: unknown }).metadata;
  if (typeof metadata !== "object" || metadata === null) return false;
  return (metadata as { plan?: unknown }).plan === PREMIUM_PLAN;
}

// Callers (server only): a Server Action keeps the literal `await auth()` that lib/db/ownership.test.ts looks for.
const { userId, sessionClaims } = await auth();
if (!userId || !isPremiumClaims(sessionClaims)) return; // quiet, like a signed-out caller (app/actions/units.ts:31-32)
```

- Claim template and reading pattern [CITED: clerk.com/docs/guides/secure/basic-rbac — "`{"metadata": "{{user.public_metadata}}"}`",
  "`sessionClaims?.metadata?.role`"]. Typing via a global `CustomJwtSessionClaims` [CITED: clerk.com/docs/guides/sessions/customize-session-tokens;
  VERIFIED declared at `node_modules/@clerk/shared/dist/types/jwtv2.d.ts:37-39`: `interface CustomJwtSessionClaims { [k: string]: unknown; }`].
  The reader above needs no global declaration (it narrows `unknown`); adding one is optional.
- **Freshness:** "Clerk refreshes the session token every 60 seconds", so a mark or a lapse shows within about a minute
  [CITED: clerk.com/docs/guides/sessions/customize-session-tokens].
- **Budget:** custom claims share about **1.2 KB** of the cookie; "Exceeding this limit will cause the cookie to not be
  set, which will break your app" [CITED: same page]. Public metadata must therefore hold the plan only — **never the
  brand**.
- **M5:** v2 session tokens already carry a `pla` (plans) claim for Clerk Billing [VERIFIED:
  `node_modules/@clerk/shared/dist/types/jwtv2.d.ts:124-126`, "`* Plans for session.`" … "`pla?: string;`"], so M5's
  change is the body of `isPremiumClaims` (or a swap to `auth().has({ plan: "pro" })` [ASSUMED]).
- **Under the browser suite's fake keys** every request is signed out: `playwright.config.ts` says the suite "never
  needs a real Clerk key or a real database" and sets `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_ZXhhbXBsZS5jbGVyay5hY2NvdW50cy5kZXYk"`
  and `CLERK_SECRET_KEY: "sk_live_fake-not-a-secret-for-playwright-only"` [VERIFIED: playwright.config.ts read this
  session]. So `isPremiumClaims` is always false there → the stand-in (Pattern 6) is required.

**Cost in the root layout:** the layout already awaits five resolvers that each call `auth()`
(`app/layout.tsx:75-82`, "`await Promise.all([ resolveUnitsHandoff(), resolvePrintRailInstructionsHandoff(), resolveFitDefaultsHandoff(), resolveBlankMakersHandoff(), resolveStarredBlanksHandoff(), ]);`"
[VERIFIED: read this session]). Claims add zero network calls; `currentUser()` would add one Backend API call per page
view [CITED above].

**The founder's dashboard steps (do them on every Clerk instance the app uses — Development for local work and
Production for the live site are separate instances in Clerk's dashboard [ASSUMED]):**
1. Dashboard → **Sessions** → **Customize session token** → Claims editor → enter `{"metadata": "{{user.public_metadata}}"}` → **Save**
   [CITED: clerk.com/docs/guides/sessions/customize-session-tokens; clerk.com/docs/guides/secure/basic-rbac].
2. Dashboard → **Users** → his own user → **User metadata** → next to **Public** select **Edit** → `{"plan": "pro"}` →
   Save [CITED: clerk.com/docs/guides/secure/basic-rbac].
3. Wait a minute (or sign out and in) and reload: YOUR BRAND unlocks. Removing the key (or setting another value)
   lapses the account within a minute (D-03: the brand stays stored).

### Pattern 2: The browser-side picture pipeline (D-06, D-07; UI-SPEC § 2)

Measured headless in Chromium 153 and WebKit 26.6 (`b-pics.mjs`, `pics2`):

| Input | Decoded as | 1024 rung | 768 rung | 512 rung | Corner alpha |
|-------|-----------|-----------|----------|----------|--------------|
| `logo-wide.png` 1800×420 | 1800×420 (bitmap) | 1024×239: **68,906** chars Chromium / **51,674** WebKit | 768×179: 45,470 / 32,398 | 512×119: 32,466 / 17,598 | 0 (kept) |
| `logo-square.png` 900×900 | 900×900 | 900×900 (not enlarged): **91,030** / **81,038** | 768×768: **127,262** / **118,718** (bigger!) | 512×512: 101,074 / 63,854 | 0 (kept) |
| `photo-4000.jpg` 4000×4000, 4.5 MB | 4000×4000 | 2,259,566 / 2,342,950 | 1,269,530 / 1,361,130 | **568,038 / 637,490 — over 500,000** | 255 |
| `noise-2000.png` (worst case) | 2000×2000 | 2,174,574 / 2,170,674 | 1,204,438 / 1,223,882 | **509,370 / 544,458 — over** | 255 |
| `exif6-400x200.jpg` (EXIF orientation 6) | **200×400 in both engines, with and without `imageOrientation: "from-image"`** | — | — | — | 255 |
| `tiny-200x100.png` | 200×100 | 1,234 / 1,022 | same | same | 0 |
| `damaged.png` (PNG signature + garbage) | **throws `InvalidStateError`** in both | — | — | — | — |
| `nosize.svg` (no `viewBox`, no size) | `createImageBitmap` **throws** in both; `<img>` gives **300×150** | — | — | — | — |
| `viewbox-only.svg` (`viewBox="0 0 400 100"`) | `<img>` **300×75** | — | — | — | — |
| `sized.svg` (`width=120 height=60`) | `<img>` 120×60 | — | — | — | — |
| 384 / 256 extra rungs (`pics2`) | photo 392,298 / 183,714 Chromium, 373,918 / 177,406 WebKit; noise 310,226 / 138,166 and 307,138 / 137,742 | | | | |
| SVG 10-px circle drawn at 1000 px (`pics2`) | 2,939 (Chromium) / 3,172 (WebKit) part-transparent pixels ≈ one crisp edge → **SVG re-rasterises at the target size** | | | | |

**What this means:**

- **EXIF orientation is already applied by default** in both engines (the spec default); passing
  `imageOrientation: "from-image"` is harmless and documents intent.
- **Transparency is kept** through `canvas.toDataURL("image/png")` (corner alpha 0 in both).
- **The ladder is not monotonic.** Downscaling a 900-px logo to 768 makes a *bigger* PNG (anti-aliased colours compress
  worse). The code must measure every rung, never assume a smaller rung is smaller, and skip a rung whose pixel size
  equals the previous one.
- **A phone photo is refused** by the contracted ladder (still 568,038–637,490 chars at 512). A logo is rarely a photo,
  but an iPhone shaper may well pick one. Adding a **384** rung accepts it (≤ 392,298) and shows the small-logo note;
  this is a founder call (Open Question 1). Default: the contract as written (1024 → 768 → 512, cap 500,000).
- **SVG:** never `createImageBitmap`. Read the file's text, parse `viewBox` (else `width`/`height`) with `DOMParser`
  for the aspect, draw the `<img>` from a blob URL **at the target size** (long side 1024 — a vector may be drawn
  larger than its own size, it stays crisp). An SVG with neither `viewBox` nor size gives the couldn't-be-opened line
  rather than a 300×150 guess.
- **Damaged file:** `createImageBitmap` rejects → the couldn't-be-opened line.
- **Encode time** is small (≤ 117 ms in WebKit for the 2000-px noise; one 411 ms first-call warm-up in WebKit) — the
  `Getting your logo ready…` line covers it.
- **Character counts differ by engine** (WebKit's encoder is ~10–25% smaller on the logos), so tests assert against
  the cap, not exact counts.

**HEIC on an iPhone (cannot be measured headless):** WebKit "has logic to automatically transcode images of an
unaccepted format, if an accepted format is specified" [CITED: bugs.webkit.org/show_bug.cgi?id=258467], and "on iOS,
HEIC is unconditionally transcoded to JPEG" (fixed 2024-03-05 to transcode only when the accept list is restricted and
lacks HEIC) [CITED: bugs.webkit.org/show_bug.cgi?id=267277]. A web report says Safari transcodes to the **first** type
listed [ASSUMED — not in WebKit's own words]. **Recommendation:** order the attribute
`accept="image/jpeg,image/png,image/svg+xml"` (JPEG first) so a HEIC photo arrives as a JPEG, never a 20 MB PNG; keep
the real-device check in UI-SPEC open item 12.

**Where it lives:** `components/brand/logo-picture.ts` (browser APIs; not under `lib/geometry/`) calls the pure
`lib/brand/logo-size.ts`, which holds every decision and is unit-tested in node:

```ts
// lib/brand/logo-size.ts — pure
export const LOGO_LONG_SIDES = [1024, 768, 512] as const;   // + 384 if the founder rules so
export const LOGO_MAX_CHARS = 500_000;
export const LOGO_MAX_FILE_BYTES = 20 * 1024 * 1024;         // BOARD_FILE_MAX_BYTES's value, lib/models/board-file.ts:50
export const LOGO_SOFT_BELOW_PX = 512;
/** The canvas size for a rung: raster never enlarged, vector drawn at the rung. Distinct sizes only. */
export function logoDrawSize(w: number, h: number, longSide: number, vector: boolean): { width: number; height: number };
/** The first rung whose encoded length is within the cap, or null (the too-much-detail line). */
export function pickStoredRung(encoded: readonly { width: number; height: number; chars: number }[]): number | null;
```

### Pattern 3: Storage and the write path (D-06; UI-SPEC § 3)

**Columns (migration `0014`, all nullable, no default — "not chosen" is a real state, as every column on this table):**

| Column | Type | Holds |
|--------|------|-------|
| `brand_logo` | text | `data:image/png;base64,…` (≤ 500,000 chars) |
| `brand_logo_width` | integer | pixel width of that PNG (1–1024) |
| `brand_logo_height` | integer | pixel height (1–1024) |
| `brand_layout` | text | `top` / `left`; null = not chosen (pre-selection applies) |
| `brand_name`, `brand_phone`, `brand_address_1`, `brand_address_2`, `brand_contact` | text | trimmed, ≤ 60 / 30 / 60 / 60 / 80 chars |

- Today's table [VERIFIED: `lib/db/schema.ts:97-126`, the block opens "`export const userPreferences = pgTable("user_preferences", {`",
  its newest column "`starredBlanks: text("starred_blanks"),`" at :123, then "`createdAt`"/"`updatedAt`" at :124-125].
- **Next migration number is 0014**: the newest journal entry is [VERIFIED: `drizzle/meta/_journal.json:97-101`]
  "`"idx": 13, "version": "7", "when": 1794726399477, "tag": "0013_blank_catalog_url", "breakpoints": true`", and the
  newest file is `drizzle/0013_blank_catalog_url.sql` holding "`ALTER TABLE "blanks" ADD COLUMN "catalog_url" text;`".
  `npm run db:generate` writes `0014_*.sql`, `meta/0014_snapshot.json` and journal `idx: 14`; its `when` is the run's
  clock (2026-12 ≫ the 2026-11-14 `when` above), which matters because drizzle applies only entries newer than the last
  recorded (project memory, quick 261016-mkb renumbering).
- **Why columns, not one JSON:** line and layout edits are per-field patches exactly like
  `saveFitDefaultsPreference(patch)` [VERIFIED: `app/actions/fit-defaults.ts`, "`only the settings \`patch\` carries are written; a setting it does not carry is never touched, so a pick made on one device can't wipe a setting chosen on another (WR-02)`"].
  The logo, its width and its height are written **in one statement** by their own action, so they can never disagree,
  and no line edit re-sends the logo.
- **Two actions, one file `app/actions/brand.ts`:** `saveBrandLogo(logo: { dataUrl: string; width: number; height: number } | null)`
  and `saveBrandPreference(patch: BrandPatch)`. Each: `const { userId, sessionClaims } = await auth()`; quiet return when
  signed out or `!isPremiumClaims(sessionClaims)`; validate whole-or-nothing; upsert on `clerkUserId`. The logo
  validator (pure, in `lib/brand-preference.ts`) checks: prefix exactly `data:image/png;base64,`, length ≤ 500,000,
  base64 alphabet only, the decoded bytes start with the PNG signature, and the IHDR width/height (bytes 16–23,
  big-endian) equal the claimed `width`/`height` and are 1–1024. That keeps anything but a real PNG out of a column
  that is later fed to `<img src>`, `<image href>` and `TextureLoader` (Security § V5/V12).
- **Body size:** "Action requests are capped at 1MB by default" [CITED: node_modules/next/dist/docs/01-app/02-guides/server-actions.md:83];
  `next.config.ts` sets no `serverActions.bodySizeLimit` [VERIFIED: read this session — only `allowedDevOrigins`,
  `outputFileTracingIncludes` and `experimental.turbopackSourceMaps`]. A 500,000-char base64 string is ≈ 48% of
  1,048,576 bytes — fits with headroom; no config change.
- **`lib/db/ownership.test.ts`** hard-codes each action file in three places (the auth-first loop, the no-owner-param
  loop, the owned-table loop) and has one "exports exactly" test per file [VERIFIED: read this session, e.g.
  "`const STARRED_BLANKS_ACTIONS_PATH = join(REPO_ROOT, "app/actions/starred-blanks.ts");`" and
  "`expect(fns).toEqual(["saveStarredBlanksPreference"]);`"]. `app/actions/brand.ts` joins all four, expecting
  `["saveBrandLogo", "saveBrandPreference"]`.
- **The write queue needs one addition.** `createPreferenceWriteQueue` gives up silently
  [VERIFIED: `lib/preference-handoff.ts`, "`console.error("Shaper: failed to save preference after exhausting retries", error); return;`"],
  but UI-SPEC § 3 shows `Your logo couldn't be saved. Check your connection and try again.` when the ladder gives up.
  Add an optional `onGiveUp?: (value: T) => void` to `PreferenceWriteQueueDeps<T>`, called at that point; every
  existing caller passes nothing and behaves exactly as today (test it in `lib/preference-handoff.test.ts`).
- **No browser copy.** Unlike units or stars, the brand has no signed-out life, so no localStorage/cookie mirror and
  no `decidePreferenceHandoff`: the handoff is the truth, the provider holds an optimistic copy for the session.
  (A shared computer that signs out keeps nothing.)

**How the brand reaches the client** — a sixth resolver in the layout's `Promise.all` and a sixth provider, the same
shape as `resolveStarredBlanksHandoff` (`lib/starred-blanks-server.ts`, which returns `{ kind: "signed-out" }`,
`{ kind: "signed-in", account }` or `{ kind: "account-unreadable" }` [VERIFIED: read this session]):

```ts
// lib/brand-preference.ts
export type BrandHandoff =
  | { kind: "locked" }                         // signed out, free or lapsed — nothing else is sent (D-04, D-05)
  | { kind: "unreadable" }                     // premium, the read failed — never "no brand" (starred-blanks P-3 rule)
  | { kind: "premium"; brand: StoredBrand };  // logo (src, width, height) | null, layout | null, five lines
```

`<BrandProvider handoff={brandHandoff}>` sits with the other providers inside `app/layout.tsx:141-167`, above
`AppSettingsProvider` (the dialog reads it) and `Provider` (SUMMARY and 3D read it). It exposes the *stored* brand for
the section and `activeBrand` = premium **and** a logo stored (UI-SPEC § 9) for the sheet and the bay.

**Export my designs must leave the brand out** [VERIFIED: `lib/account/account-data.ts:24-30` and `:49-58`]:

```ts
// today, :26-30
export type ExportedSettings = {
  [Key in Exclude<keyof UserPreferenceRow, "clerkUserId">]: UserPreferenceRow[Key] extends Date ? string : UserPreferenceRow[Key];
};
// today, :49-52
function settingsForExport(preferences: UserPreferenceRow): ExportedSettings {
  // Copy the row whole and drop only the account id, so a column added later travels too.
  const { clerkUserId: _dropped, ...rest } = preferences;
```

Change: export `BRAND_PREFERENCE_KEYS` (the nine Drizzle keys, `as const`) from `lib/brand-preference.ts`; widen the
`Exclude` to `"clerkUserId" | (typeof BRAND_PREFERENCE_KEYS)[number]`; in `settingsForExport` skip those keys in the
copy loop; reword the comment ("…so a column added later travels too, except the brand, which stays on the account").
`exportMyDesigns` (`app/actions/account.ts:89-102`) keeps its `db.select()`. Tests: `lib/account/account-data.test.ts`'s
typed `preferencesRow: UserPreferenceRow` literal (:42-58) must gain the nine fields (TypeScript forces it) with
non-null brand values, its "carries every settings column except the account id" test (:84) keeps its key list
without them, and a new test asserts no key starting `brand` and no `data:` string anywhere in `JSON.stringify(file)`.
The import already never reads settings (`lib/account/import-designs.ts`: "the file's settings are never read").
**Account deletion needs no change**: it deletes the whole `user_preferences` row
[VERIFIED: `lib/db/account-deletion.ts:34-43`, "`.delete(userPreferences) .where(eq(userPreferences.clerkUserId, clerkUserId))`"].

### Pattern 4: The logo in the PDF and on the SVG page (UI-SPEC § 6, § 9)

Measured with `d-pdf.ts` (the repo's own `renderSheetDoc` + Inter from `sheetFontsFromDisk()`), a two-page 100 × 60 mm
doc with a red box and the 1024 × 239 wide logo on both pages:

| Variant | PDF bytes | `/SMask` | Image XObjects | Alias text in file |
|---------|-----------|----------|----------------|--------------------|
| no image | 153,826 | 0 | 0 | — |
| `src` = the data URL (68,884 base64 chars, 51,661 PNG bytes) | 201,647 | 1 | 2 (image + mask), **one object (id 41) on both pages** | no |
| `src` = `"brand-logo"` | **201,647 (identical)** | 1 | same | no |

- **Alpha is kept:** jsPDF writes an SMask, and `sips` rendering shows the red box through the logo's transparent
  corner (`(234, 51, 35, 255)` — Quartz's colour-managed red), never black or white.
- **Growth:** +47,821 bytes for one 1024-px logo used on two pages — stored once.
- **`fetch` of a `data:` URL works** in Node 24.19 (51,661 bytes back), Chromium and WebKit (`fetch(data:)` → ok in the
  dialog harness). So `loadSheetImages` (`sheet-images.ts:13-28`) works unchanged.

**Recommendation — `src` is the data URL itself:** `SheetPageSvg` draws `<image href={item.src}>`
[VERIFIED: `components/print-sheets/sheet-page-svg.tsx:136-147`, "`<image href={item.src} x={item.x} y={item.y} width={item.w} height={item.h} preserveAspectRatio="none"`"],
so the screen needs no resolver and the UI-SPEC's "no change to that component" holds; jsPDF output is byte-identical
to a short alias. Two small changes:
1. `sheet-images.ts`: for a `src` starting `data:`, return the base64 after the comma directly — no fetch, and no entry
   in the module's `cached` map (which would otherwise keep every replaced logo for the tab's life).
2. **`__fixtures__/sheet-images-from-disk.ts` must branch on `data:`** — today it does
   "`images[src] = readFileSync(join(process.cwd(), "public", src)).toString("base64");`" [VERIFIED: read this session],
   which throws for a data URL.
3. Widen the doc comment at `sheet-page.ts:86` ("`src` is its address under `public/`") to "or the shaper's logo as a
   PNG data URL". `sheet-pdf.ts:133` keeps `"PNG"` — the stored logo is always PNG (D-07).

**Fixture logo for the unit twin:** two small committed PNGs under `lib/brand/__fixtures__/` (a wide 4:1 and a square,
transparent background), made by a committed script (a few lines of `node:zlib` writing a PNG) so they are regenerable;
`__fixtures__/order-form-inputs.ts` turns them into `brand` fixtures. Every existing fixture defaults `brand: null`.

### Pattern 5: The brand block builder (UI-SPEC § 6–§ 8, § 16)

**Confirmed by running `page1Frame()`** (`e-brand-fit.ts`): `logoBox {"x":9.853,"y":9.853,"w":65.932,"h":31.005}`;
inside the 0.265 stroke 65.402 × 30.475; room after `padMm` 2.117: **61.168 × 26.241**; preview sheet (box + 1.588 each
way) **69.108 × 34.181**; today's wordmark 59.052 × 6.839. All match UI-SPEC § 6.

**The founder's rule, implemented and measured** (name 8 pt bold, lines 7 pt regular, pitch 1.2 × size, one factor =
room ÷ widest line ≤ 1, floor 5 pt for lines = factor 0.7143, `missingGlyphs` stripped first):

| Example (UI-SPEC strings) | Layout (room) | Factor | Sizes | Cut? | Block height |
|---|---|---|---|---|---|
| Salt Line set (widest `www.saltlinesurfboards.com` 33.46) | Top (61.168) | 1 | 8 / 7 pt | no | 15.606 |
| Salt Line set | Left beside 22 mm square (37.051) | 1 | 8 / 7 pt | no | 15.606 |
| Kontoes set (widest address 49.41) | Top (61.168) | 1 | 8 / 7 pt | no | 15.606 |
| Kontoes set | Left (37.051) | **0.7499** | name 6.0, lines 5.249 pt | **must be no — see Pitfall 1** | 11.703 |
| 60 × `W` name + 60 × `M` line | Top | 0.7143 (floor) | 5.714 / 5 pt | yes, both `…` | 4.797 |
| `Salt Line ☎ Surfboards 📞` | either | 1 | 8 pt | no; `☎` `📞` stripped (also `東` `京` reported missing) | 3.415 |

**Pitfall 1, proven (`e-eps.ts`):** at factor = 37.051 ÷ 49.41 the address measures **37.05100000000001 mm — over its
room by 7.1 × 10⁻¹⁵** — so `fitWithEllipsis` cuts the very line the factor was chosen to fit. Rule for the builder:
compute `raw = room / widest`; if `raw ≥ 5/7`, use it and **never** call `fitWithEllipsis` (every line ≤ widest × raw =
room by construction); only when `raw < 5/7` set the factor to the floor and cut each line with `fitWithEllipsis`.

**Block heights, full size** (ascent 8 pt bold 2.734, pitch after the name 3.387, after a line 2.963, descent 7 pt 0.596):

| Lines (name first) | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Block height (mm) | **3.41** | 6.72 | 9.68 | 12.64 | 15.61 |
| Logo on Top: logo height left (mm) | **21.24** | 17.94 | 14.97 | 12.01 | 9.05 |

(UI-SPEC § 6 prints 3.33 / 21.32 for one line; see § K.) A single *non-name* line is 2.392 + 0.596 = 2.99 mm.

**Where the builder lives — its own light module.** Bundle weights (`esbuild --bundle --minify`, browser, `.css` empty):

| Entry | Minified | Gzipped |
|---|---|---|
| `page1Frame` from `order-form-page-1.ts` | 372,372 B | 81,318 B |
| `sheetContentBox` from `order-form-page-2.ts` | 369,071 B | 79,662 B |
| `sheet-text` + `order-form-layout` + `sheet-page` helpers (what a brand builder needs) | 39,349 B | 13,317 B |
| `SheetPageSvg` (React external) | 35,286 B | 11,825 B |

(`sheet-font-metrics.json` is 32,241 B and `sheet-fonts.css` 1,343 B on disk.) So: `components/print-sheets/order-form-brand.ts`
imports only `sheet-text`, `sheet-page`, `order-form-layout` (no `lib/geometry/units` import, so the units-isolation
ledger needs no entry) and exports `logoBoxRect()` (the logo box from `ORDER_FORM_LAYOUT` alone, pinned by a test to
`deepEqual(page1Frame().logoBox)`), `brandBlockItems(brand, layout, box, { placeholder })` → `{ items, factor, cut, missing }`,
and `stripBrandSlot(aspect, look)`. `order-form-page-1.ts` and `order-form-page-2.ts` import it; the dialog imports
it and `SheetPageSvg` from inside a `next/dynamic` premium section (`components/brand/your-brand-section.tsx`), so free
shapers and every page carry only the locked line.

**`SheetPageSvg` draws the 69.108 × 34.181 preview unchanged:** its viewBox is `page.sheet` and its style is
`width: "100%", maxWidth: 880, height: "auto"` [VERIFIED: `sheet-page-svg.tsx:171-186`, "`viewBox={\`${x} ${y} ${w} ${h}\`}`",
"`style={{ display: "block", width: "100%", maxWidth: SHEET_PAGE_MAX_WIDTH_PX, height: "auto", background: "#ffffff" }}`"].
The preview's `sheet` is the grown box; `widthMm`/`heightMm` are not read by the SVG.

**Strip slot and page mark** — `identificationStripItems` today places the wordmark and name at
"`const nameX = content.x + L.strip.wordmarkWidthMm + L.strip.wordmarkGapMm;`" [VERIFIED: `order-form-page-2.ts:102`];
the brand variant puts the logo at width `min(aspect × 5.475, 47.272)` and starts the name 2.117 mm after its actual
right edge. `pageMarkItems(title, page, of, look)` (`order-form-page-2.ts:141`) gains a fifth `credit = false`
argument; all four callers (`order-form-page-1.ts:516`, `order-form-page-2.ts:449`, `order-form-bottom-pages.ts:323`,
`order-form-rail-instructions.ts:134`) have `input` in scope and pass `input.brand !== null`.

### Pattern 6: The bay (UI-SPEC § 12, § 13)

**Headless proof** (`f-entry.js` + `f-run.mjs`, three 0.186.1, WebGL2 in both engines):

| Step | Chromium | WebKit |
|---|---|---|
| `TextureLoader.load(dataUrl)` of the wide logo | texture 1024×239 | 1024×239 |
| Transparent corner over a `#123630` (Daylight wall) background | `[18,54,48,255]` = the wall | same |
| Logo's own colour shows | `12,84,92` ×2,164 px | ×2,146 px |
| Swap at runtime (new texture, `old.dispose()`, new `PlaneGeometry`, `needsUpdate`) | square logo 900×900 shows: white centre `[255,255,255]`, teal ×15,520 px, wall outside | same (×15,528) |

**The two pure fits** (new, in `lib/geometry/shaping-bay.ts`, built on the pinned `baySideLogo()` / `bayEndLogo()`;
measured by `e-brand-fit.ts`, which reproduces UI-SPEC § 12's table exactly):

| Aspect | Side (w × h) | End (w × h; bottom edge) |
|---|---|---|
| 8.634 (`WORDMARK_WIDTH / WORDMARK_HEIGHT`) | 800.4 × 92.7 | 2304 × 266.8; 1893.2 |
| 4 | 800.4 × 200.1 | 2304 × 576; 1584 |
| 2.88 | 800.4 × 277.9 | 2304 × 800; 1360 |
| 2 | 800.4 × 400.2 | 1600.8 × 800.4; 1359.6 |
| 1 | 800.4 × 800.4 | 800.4 × 800.4; 1359.6 |
| 0.5 | 400.2 × 800.4 | 400.2 × 800.4; 1359.6 |

Note `bayEndLogo` returns `centreYMm`, not a top [VERIFIED: `lib/geometry/shaping-bay.ts:492-497`,
"`const topMm = BAY.heightMm * (1 - BAY.endLogoDropShare); return { widthMm, heightMm, centreYMm: topMm - heightMm / 2 };`"],
so the capped end fit recomputes the centre from the kept top (2160) and the capped height. The constants:
"`sideLogoShare: 0.46, endLogoWidthShare: 0.576, endLogoDropShare: 0.2,`" [VERIFIED: `shaping-bay.ts:76-78`].

**The handle** — add to `BoardSceneHandle` (`board-scene.ts:122`) and `NOOP_HANDLE` (`:362`):

```ts
/** The shaper's own logo on all four walls (Phase 19), or null for the founder's two. Replaces the hung pictures in place. */
setBrandLogo(logo: { src: string; aspect: number } | null): void;
```

Implementation shape: keep the logo planes and materials of each `logo(...)` call in a small record; `setBrandLogo`
disposes them (geometry, material, texture), clears `host.dataset.bayLogos`, re-runs the two `logo(...)` calls with the
new URL and the fitted sizes (side places in `room`, the −X end place in `logos`, the +X end place in `room` — exactly
`board-scene.ts:670-678` today), and the existing `logosToCome = 2` → `onLogos()` sets `data-bay-logos="ready"` again.
Guard each load callback with a per-generation token (the existing `gone` flag covers only disposal) so a slow founder
logo can't land on a brand material. **Also pass the initial brand into `mountBoardScene`** (a fourth `options`
argument, not `BoardSceneInput`, which `setBoard` re-sends on every edit) so a branded bay never flashes the founder's
logos first; `ThreeDScreen` keeps the brand in a ref and replays `setBrandLogo` after mount like `setRoom`
(`three-d-screen.tsx:619`). `ThreeDScreen` reads `useBrand().activeBrand`. The bare-room hook (`board-scene.ts:763`)
keeps hiding `logos`, so it hides a branded back wall too.

### Pattern 7: The settings section inside the Base UI dialog (UI-SPEC § 1–§ 5)

**Measured** (`g-entry.js`, a Base UI `Dialog.Root/Portal/Popup` with a hidden `<input type="file">` inside the popup and
an in-place confirmation, headless Chromium + WebKit):

| Mode | Picker opens from inside the dialog | Dialog open after a pick | Esc while confirming: dialog | confirmation |
|---|---|---|---|---|
| `onOpenChange` cancels when `details.reason === "escape-key"` and confirming | **yes** (`filechooser` fired) | **yes** | **stays open** | closed |
| inner `onKeyDown` `stopPropagation()` | yes | yes | stays open (**only because the harness's React root was a `<div>`**) | closed |
| nothing | yes | yes | closes | — |

- Base UI closes on Escape from **two** listeners: the popup's React `onKeyDown` and a `document` `keydown` listener
  [VERIFIED: `node_modules/@base-ui/react/floating-ui-react/hooks/useDismiss.mjs:412`, "`addEventListener(doc, 'keydown', closeOnEscapeKeyDown)`",
  and `:427-428`, "`const floating = React.useMemo(() => ({ onKeyDown: closeOnEscapeKeyDown,`"]. Next's App Router
  hydrates React onto the document itself [ASSUMED], so a React `stopPropagation` cannot reliably beat a listener on
  the same node. **Use the documented cancel:** the store calls `onOpenChange` first and stops when cancelled
  [VERIFIED: `node_modules/@base-ui/react/dialog/store/DialogStore.mjs:40-42`, "`this.context.onOpenChange?.(nextOpen, eventDetails); if (eventDetails.isCanceled) { return; }`"],
  the reason string is [VERIFIED: `internals/reason-parts.mjs:20`] "`export const escapeKey = 'escape-key';`".
  So the brand section registers "a confirmation is showing" with the dialog (a ref or context), and
  `AppSettingsDialog`'s `onOpenChange` wrapper does `if (!open && details.reason === "escape-key" && confirmingRef.current) { details.cancel(); closeConfirmation(); return; }`.
  This is the UI-SPEC's "Preferred" Esc behaviour.
- `AppSettingsProvider` passes `setOpen` straight through today (`components/app-settings-provider.tsx`,
  "`<AppSettingsDialog open={open} onOpenChange={setOpen} at={at} />`" [VERIFIED]); the wrapper goes inside
  `AppSettingsDialog`.
- In a real app the popup must sit above Base UI's inert backdrop (the harness's unstyled popup was covered:
  "`<div aria-hidden="true" role="presentation" data-base-ui-inert=""></div> intercepts pointer events`"); the app's
  `DialogContent` already does this, and `e2e/app-settings.spec.ts` clicks inside it today.
- The picker idiom (button → `inputRef.current?.click()` inside the tap, `input.value = ""` at once) is
  `components/setup/open-board-file.tsx:213-256` per the UI-SPEC; the harness confirms it inside a dialog.

### Pattern 8: The premium seam for the browser suite (UI-SPEC open item 7)

The established seam is the practice rack's: a dev-only switch "honoured only outside a production build AND with
`SHAPER_RACK_STAND_IN` exactly "1"" whose page "passes the literal `process.env.NODE_ENV` (never through a variable),
because that literal property access is what Next inlines as the string `"production"` at build time"
[VERIFIED: `lib/models/rack-stand-in.ts:7-12`], set only in `playwright.config.ts`'s `webServer.env`, which
`playwright.prod.config.ts` strips (`const { env: _fakeDevServerEnv, ...productionServer } = base.webServer`)
[VERIFIED: both configs read this session], and proven dead by `e2e/prod/test-rack.spec.ts`.

**Recommended:** `SHAPER_BRAND_STAND_IN: "1"` added to `playwright.config.ts`'s `webServer.env`; in
`resolveBrandHandoff()`, **only for a signed-out caller** and only when
`brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })`, a
`shaper-brand-stand-in` cookie chooses `wide` | `square` | `lines-only` | `unreadable` | absent (locked), returning a
premium handoff with a fixture brand (the fixture PNGs, read from disk only in this branch). Optionally keep stand-in
saves per a session cookie in memory, as `saveStandInRackOrder` does, so an upload → reload round trip is provable.
Weighed:

| Option | Server decides (D-05)? | Dead in production? | Reaches the sheet and the bay? |
|---|---|---|---|
| Client hook like `__shaper3dBareRoom` | **no** — the client would decide | yes (`NODE_ENV` guard) | only what the hook touches |
| **Env flag + cookie read by the layout's resolver** | **yes** | **yes**, provable by an `e2e/prod` spec | **yes**, through the real provider |
| A fixture route (`/test-brand`) | yes | yes | only on that route, not on SUMMARY or 3D |

**Add `e2e/prod/brand-stand-in.spec.ts`**: with the cookie set on the production build, the settings section shows the
locked line and SUMMARY's page 1 still has the `logo` part — the stand-in is provably dead.

### Anti-Patterns to Avoid
- **Reading premium in a client component** (`useUser().publicMetadata`): the client would decide (violates D-05).
- **Putting the brand in Clerk metadata**: the 1.2 KB claims budget breaks the session cookie.
- **Importing `order-form-page-1.ts` into the dialog** (~370 KB min): use the light brand module.
- **Shrinking then always calling `fitWithEllipsis`**: cuts the line that fits (Pitfall 1).
- **Assuming a smaller ladder rung is a smaller file** (the 900-px square grew at 768).
- **`createImageBitmap` on an SVG**: throws in both engines.
- **Swapping only `material.map` when the aspect changes**: the plane keeps the old proportions — rebuild the planes.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Image decode, EXIF rotation | A JPEG/EXIF parser | `createImageBitmap(blob)` (EXIF applied by default in both engines, measured) | Orientation, colour profiles, progressive JPEGs |
| PNG encoding | A JS PNG encoder in the browser | `canvas.toDataURL("image/png")` | Alpha kept, 0–117 ms measured |
| SVG rasterising | An SVG renderer | `<img>` from a blob URL + `drawImage` at the target size | Crisp at any size (measured) |
| PDF image + transparency | Manual SMask objects | `pdf.addImage(dataUrl, "PNG", …, alias)` (as `sheet-pdf.ts:133` does) | jsPDF writes the SMask and dedupes |
| Text fitting | New width code | `textWidthMm`, `fitWithEllipsis`, `missingGlyphs`, `ascentMm`, `descentMm` (`sheet-text.ts`) | The PDF and SVG already agree on these |
| Premium session check | A DB column or webhook sync | Clerk session claims | D-01: no plan column; zero network |
| Retry / last-write-wins | A new save loop | `createPreferenceWriteQueue` (+ `onGiveUp`) | WR-01/WR-02 already solved |
| Escape inside a dialog | Global key handlers | Base UI `onOpenChange` `details.cancel()` | The dialog's own contract |

**Key insight:** every hard part (decoding, encoding, PDF alpha, font measure, retries, dialog dismissal) already has a
tested owner; this phase is plumbing and two small pure fitters.

## Runtime State Inventory

Not a rename/refactor phase — the section is included only for the go-live state that lives outside git:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `user_preferences` gains nine nullable columns (0014); no existing row changes | Additive migration: development during the work, **production before the deploy** |
| Live service config | Clerk dashboard: the session-token claim and the founder's `{"plan":"pro"}` public metadata exist nowhere in git | Founder's hand steps (Pattern 1), on each Clerk instance |
| OS-registered state | None — verified: no scheduler, launchd or pm2 use in this phase | none |
| Secrets/env vars | `SHAPER_BRAND_STAND_IN` only in `playwright.config.ts` (a non-secret test flag, never in Vercel or `.env`) | Code edit only |
| Build artifacts | None — no package added, no generated asset except the two committed fixture PNGs | none |

## Common Pitfalls

### Pitfall 1: The block is shrunk to fit and then cut anyway
**What goes wrong:** the widest line gets `…` at the exact factor chosen for it. **Why:** 7.1 × 10⁻¹⁵ mm float
overshoot (measured). **Avoid:** cut only when the raw factor is below the 5/7 floor. **Warning sign:** a test with
the UI-SPEC's Kontoes set in Logo at Left shows `…` on the address.

### Pitfall 2: A photo is refused, or the ladder picks the wrong rung
**What goes wrong:** a phone photo is still > 500,000 chars at 512 px; a 900-px square logo is larger at 768 than at
its own size. **Avoid:** measure every distinct rung; decide on a 384 rung with the founder. **Warning:** the
too-much-detail line on an ordinary iPhone photo in the real-device check.

### Pitfall 3: SVG decoded at the wrong size
**What goes wrong:** a no-size SVG becomes a 300 × 150 picture; a 120 × 60 SVG is stored tiny. **Avoid:** aspect from
`viewBox`, draw at the rung; refuse an SVG with neither `viewBox` nor size.

### Pitfall 4: Esc closes the whole dialog during Remove Logo's confirmation
**Avoid:** `details.cancel()` in `onOpenChange` (Pattern 7), tested in a spec that presses Esc on the confirmation.

### Pitfall 5: The always-mounted dialog drags the sheet builders onto every page
**Avoid:** the light brand module + `next/dynamic` for the premium section; a unit test can assert
`order-form-brand.ts` imports neither `order-form-page-1` nor `order-form-page-2`.

### Pitfall 6: The free path drifts
**What goes wrong:** a default argument or a new item changes today's pages by a hair. **Avoid:** a test that builds
every fixture with `brand: null` and deep-equals today's description (generate the expected pages from the code at the
start of the phase, before any change, and commit them as a golden — never hand-written); keep `e2e/summary-logo.spec.ts`
and `e2e/three-d-bay.spec.ts` unchanged and green.

### Pitfall 7: Deploy before the production migration
**What goes wrong:** Drizzle names every column on every insert, so the new code's units/fit/star saves fail until
0014 exists on production (CLAUDE.md Database). **Avoid:** the founder runs `npm run db:migrate:prod` before the push,
and `scripts/check-preference-columns.ts` (extended for the nine columns) proves them present.

### Pitfall 8: The logo rides every hard page load for a premium shaper
**What it costs:** the handoff is serialised into the page's payload — 51,674–91,030 chars for the sample logos, at
most 500,000. Only premium shapers with a logo pay it. `revalidatePath` from a Server Function "updates the UI
immediately (if viewing the affected path)" and refreshes previously visited pages on the next visit
[CITED: node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md:19]; whether that re-sends
root-layout props after a board save on `/` is unmeasured (Open Question 2).

### Pitfall 9: The bay flashes the founder's logos, or a late load lands on the wrong material
**Avoid:** initial brand passed into `mountBoardScene`; a generation token on each `logo()` call's loader callback.

### Pitfall 10: The Clerk claim isn't there yet
**What goes wrong:** the founder marks himself premium but YOUR BRAND stays locked. **Why:** the session-token claim
was not added (step 1), it was added only on the other Clerk instance, or the token has not refreshed (≤ 60 s).

## Code Examples

### The fitting rule (throwaway version that produced the tables above)

```ts
// Source: /private/tmp/claude-501/s/310246673680/scratchpad/plan19/research/e-brand-fit.ts (adapted with Pitfall 1's fix)
const NAME_PT = 8, LINE_PT = 7, FLOOR_PT = 5;
const clean = lines
  .map((l) => ({ ...l, text: Array.from(l.text).filter((c) => !missingGlyphs(c, l.name ? 700 : 400).length).join("").trim() }))
  .filter((l) => l.text.length > 0);                                   // an empty line closes up (D-11)
const widest = Math.max(0, ...clean.map((l) => textWidthMm(l.text, l.name ? NAME_PT : LINE_PT, l.name ? 700 : 400)));
const raw = widest === 0 ? 1 : Math.min(1, room / widest);
const atFloor = raw < FLOOR_PT / LINE_PT;
const factor = atFloor ? FLOOR_PT / LINE_PT : raw;
const drawn = clean.map((l) => {
  const size = (l.name ? NAME_PT : LINE_PT) * factor, weight = l.name ? 700 : 400;
  return { ...l, size, text: atFloor ? fitWithEllipsis(l.text, room, size, weight) : l.text };
});
```

### Escape inside the in-place confirmation

```tsx
// Source: Base UI 1.7.0 DialogStore.mjs:40-42 + reason-parts.mjs:20; proven in g-entry.js ("cancel" mode)
<Dialog open={open} onOpenChange={(next, details) => {
  if (!next && details.reason === "escape-key" && confirmingRef.current) {
    details.cancel();
    closeConfirmation();
    return;
  }
  onOpenChange(next);
}}>
```

### The stand-in gate (mirrors `rackStandInRouteEnabled`)

```ts
// Source pattern: lib/models/rack-stand-in.ts:42-44
export function brandStandInEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}
// in lib/brand-server.ts — the literal property accesses are what Next inlines at build time:
brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `imageOrientation: "none"` default, manual EXIF | EXIF applied by default (`from-image`) in Chromium and WebKit | measured this session (Chromium 153, WebKit 26.6) | No EXIF code needed |
| iOS always transcoding HEIC → JPEG | Transcodes only when `accept` is restricted and lacks HEIC | WebKit fix committed 2024-03-05 [CITED: bug 267277] | With `accept` set, a HEIC photo still arrives as an accepted type |
| Clerk v1 session JWT (`org_*` claims) | v2 adds `pla` (plans) and `fea` (features) for Billing | [VERIFIED: jwtv2.d.ts:122-126, "`fea?: string;`" … "`pla?: string;`"] | M5 swaps the reader's body |

**Deprecated/outdated:** none relevant.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Clerk's Development and Production instances are configured separately, so the session-token claim must be added on each | Pattern 1 | Local or live premium stays locked until the step is repeated; caught at once by the founder's first look |
| A2 | Next's App Router hydrates React onto the document, so an inner `stopPropagation` cannot stop Base UI's document listener | Pattern 7 | None if the recommended `details.cancel()` is used — it works either way |
| A3 | iOS Safari transcodes a picked HEIC photo to the *first* type in `accept` | Pattern 2 | A photo could arrive as a large PNG (still capped at 20 MB, then resized); JPEG-first order is cheap insurance; real-device check |
| A4 | M5 can use `auth().has({ plan: "pro" })` | Pattern 1 | M5's own research; the reader's shape is unaffected |

## Open Questions (RESOLVED)

1. **Should the ladder gain a 384 rung so a phone photo is accepted?**
   - Known: at 512 px a 4000 × 4000 photo is 568,038 (Chromium) / 637,490 (WebKit) chars; at 384, 392,298 / 373,918.
   - Unclear: whether the founder wants photos accepted (soft at 384 px; the small-logo note would show).
   - Recommendation: ask at plan approval; default to the UI-SPEC's ladder (refuse) — one constant either way.
2. **How big is a premium page's payload with the logo inline, and does a board save re-send it?**
   - Tried: read the docs (Pitfall 8); no running app per the rules.
   - Recommendation: one e2e measurement in Wave 1 with the stand-in (`wide` cookie): the HTML size of `/design/outline`
     with and without the brand, and the bytes of a Server Action response after `saveModel` on `/`. If a save re-sends
     the logo, switch to the `GET /api/brand-logo?v=` alternative (Standard Stack › Alternatives).
3. **Privacy vendor row** (`content/legal/privacy.md:42`, "`| Neon | Database | Your designs, account ID |`"): add
   "your brand"? The founder's wording call (UI-SPEC open item 11).
4. **The real-device checks** (UI-SPEC open item 12): HEIC arrives as JPEG and upright; the picker opens from the dialog
   on iPhone Safari and the Home Screen app; a 1024-px logo prints crisp on the founder's printer. Cannot be done
   headless.

### Rulings (2026-12-07, the founder, one card)

| # | Ruling | Recorded as |
|---|--------|-------------|
| 1 | **Refuse** a photo still over the cap at 512 px — no 384 rung; the ladder stays as the UI-SPEC has it | D-19 |
| 2 | **`{"plan": "pro"}`** in public metadata, read from the session token's `metadata` claim by `isPremiumClaims` | D-20 |
| 3 | The Neon row reads **"Your designs, your brand, account ID"** | D-21 |
| 4 | Real-device checks stay a closing human-verify step for the founder (UI-SPEC open item 12) | planner's checkpoint |

Open Question 2 (the inline logo's payload and whether a board save re-sends it) is the planner's: measure once in Wave 1 with the stand-in, fall back to the `GET /api/brand-logo?v=` route if a save re-sends it.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v24.19.0 | — |
| Playwright + Chromium + WebKit | e2e, research harnesses | ✓ | 1.63.0; chromium-1243, webkit-2359 | — |
| esbuild (via tsx) | bundle-weight checks | ✓ | 0.28.2 | — |
| Neon development branch | migration 0014 during the work | not probed (no DB access allowed in research) | — | executor runs `npm run db:migrate` |
| Neon production | `npm run db:migrate:prod` | founder's terminal | — | none — the founder's step |
| Clerk dashboard | premium flag | founder only | — | none — the founder's step |
| python3 + PIL + pypdf; macOS `sips` | research only (test pictures, PDF inspection) | ✓ | PIL 11.3.0, pypdf 6.16.1 | not needed by the phase |

**Missing dependencies with no fallback:** none for the code; two hand steps belong to the founder (Clerk, production migrate).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.11 (node env) + Playwright 1.63.0 |
| Config file | `vitest.config.ts` (`include: ["lib/**/*.test.ts", "components/**/*.test.ts"]`); `playwright.config.ts` (projects `iphone` = iPhone 14, `android` = Pixel 7, `desktop` = Desktop Chrome 1280×800; dev server on 3100); `playwright.prod.config.ts` (`e2e/prod/`, `next start` on 3107) |
| Quick run command | `npx vitest run lib/premium.test.ts lib/brand-preference.test.ts lib/brand/ components/print-sheets/ lib/geometry/shaping-bay.test.ts lib/account/ lib/db/ownership.test.ts lib/preference-handoff.test.ts lib/units-isolation.test.ts` |
| Full suite command | `npm test` then `npm run test:e2e` (or the touched specs) then `npm run test:e2e:prod` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R5 | `isPremiumClaims` allow-list: `{metadata:{plan:"pro"}}` true; missing, null, `"Pro"`, `["pro"]`, `{plan:true}` false | unit | `npx vitest run lib/premium.test.ts` | ❌ Wave 0 |
| R1 | Brand reader allow-list, trim + length caps, PNG header check (signature, IHDR = claimed size, ≤1024), patch parse whole-or-nothing, `BRAND_PREFERENCE_KEYS` | unit | `npx vitest run lib/brand-preference.test.ts` | ❌ Wave 0 |
| R1 | Ladder decisions: distinct rungs, never enlarge raster, vector drawn at rung, first rung under cap, null when none | unit | `npx vitest run lib/brand/logo-size.test.ts` | ❌ Wave 0 |
| R1 | Actions: auth first, no owner param, owner-scoped upsert, exports exactly two | unit (source contract) | `npx vitest run lib/db/ownership.test.ts` | ✅ extend |
| R1 | Write queue `onGiveUp` fires once after the ladder; absent → today's behaviour | unit | `npx vitest run lib/preference-handoff.test.ts` | ✅ extend |
| R1/R5 | Export my designs carries no brand key and no `data:` string | unit | `npx vitest run lib/account/account-data.test.ts` | ✅ extend |
| R2/R3 | `logoBoxRect()` equals `page1Frame().logoBox`; brand block items for both layouts against generated expectations; factor/floor/cut (incl. Pitfall 1 case); missing glyphs stripped and reported; empty lines close up; placeholder only with the flag | unit | `npx vitest run components/print-sheets/order-form-brand.test.ts` | ❌ Wave 0 |
| R2 | Branded page 1 has `brand-logo` and no `logo`; strip has `strip-brand-logo` and the name after it; every page has one `page-mark-credit` and still one `page-mark-site` link; every character in Inter | unit | `npx vitest run components/print-sheets/` | ✅ extend |
| R5 | **Free path byte-identical**: every fixture with `brand: null` deep-equals the description captured before the change (generated golden) | unit | `npx vitest run components/print-sheets/order-form-sheets.test.ts` | ❌ Wave 0 golden |
| R2 | PDF: branded doc renders; the logo XObject has an SMask; one object across pages | unit (jsPDF in node + `sheetImagesFromDisk` `data:` branch) | `npx vitest run components/print-sheets/sheet-pdf.test.ts` | ✅ extend |
| R4 | `bayBrandSideLogo` / `bayBrandEndLogo` against the § 12 table, values generated from `baySideLogo()`/`bayEndLogo()` (never typed) | unit | `npx vitest run lib/geometry/shaping-bay.test.ts` | ✅ extend |
| R4 | `lib/` never imports `three` | unit | `npx vitest run components/3d/three-source.test.ts` | ✅ unchanged |
| R2/R5 | No `25.4` in print surfaces; new print file not importing units | unit | `npx vitest run lib/units-isolation.test.ts` | ✅ unchanged |
| R1/R3 | Section: locked line (free), controls (stand-in premium), upload via `filechooser` → swatches + tiles + preview, Esc on confirmation keeps the dialog, every control ≥ 44 on coarse, no sideways scroll at 360 | e2e | `npx playwright test e2e/brand-settings.spec.ts` | ❌ |
| R2 | SUMMARY with stand-in: `brand-logo`, `strip-brand-logo`, `page-mark-credit` present; free: `e2e/summary-logo.spec.ts` unchanged | e2e | `npx playwright test e2e/brand-summary.spec.ts e2e/summary-logo.spec.ts` | ❌ / ✅ |
| R4 | 3D with stand-in: `data-bay-logos="ready"`, brand on walls, no-room keeps the back wall; free: `e2e/three-d-bay.spec.ts` unchanged | e2e | `npx playwright test e2e/brand-bay.spec.ts e2e/three-d-bay.spec.ts` | ❌ / ✅ |
| R5 | Stand-in dead in a production build | e2e:prod | `npm run test:e2e:prod` (`e2e/prod/brand-stand-in.spec.ts`) | ❌ |

### Sampling Rate
- **Per task commit:** the quick run command (≈ seconds; Vitest node env).
- **Per wave merge:** `npm test` + the touched specs on all three projects + `npm run lint` + `npx tsc --noEmit`.
- **Phase gate:** full unit suite, the touched browser specs on iPhone/Android/desktop, `npm run test:e2e:prod`
  before `/gsd-verify-work` (project memory: scoped gates since 2026-11-16; the full browser suite only for wide changes).

### Wave 0 Gaps
- [ ] `lib/premium.test.ts`, `lib/brand-preference.test.ts`, `lib/brand/logo-size.test.ts` — new pure modules
- [ ] `components/print-sheets/order-form-brand.test.ts` — the builder
- [ ] A generated golden of today's sheet descriptions (all fixtures) captured **before** any print-sheets edit, for the byte-identity test
- [ ] `lib/brand/__fixtures__/` fixture PNGs + their generator script
- [ ] `__fixtures__/sheet-images-from-disk.ts` `data:` branch; `__fixtures__/order-form-inputs.ts` `brand: null` default + branded fixtures
- [ ] `playwright.config.ts` `SHAPER_BRAND_STAND_IN: "1"`; an e2e helper to set the stand-in cookie

**The golden rule:** expected numbers come from running the code (the pinned `baySideLogo`/`bayEndLogo`, `textWidthMm`,
`page1Frame`), or from a golden captured from today's code — never typed from this document's tables.

## Security Domain

`security_enforcement: true`, ASVS level 1, block on high (`.planning/config.json`).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (Clerk, unchanged) | — |
| V3 Session Management | yes (claims read from the session) | Clerk session JWT verified by `auth()`; ≤ 60 s staleness accepted |
| V4 Access Control | **yes** | `await auth()` first in every brand action (ownership test); premium re-checked server-side on every write; the handoff never carries the brand to a non-premium page; every read/write scoped by `clerkUserId` |
| V5 Input Validation | **yes** | Allow-list reader for all nine columns on read and write; lengths 60/30/60/60/80; layout ∈ {top, left}; logo prefix, base64 alphabet, PNG signature, IHDR = claimed size ≤ 1024; ≤ 500,000 chars |
| V6 Cryptography | no | — |
| V8 Data Protection | yes | Brand served only to its own account; not in Export my designs (per the brief); deleted with the account row; no browser copy; `/privacy` paragraph |
| V12 Files and Resources | **yes** | 20 MB raw cap before reading; decode-by-content (not extension); SVG rasterised in the browser, never stored; only PNG data URLs stored; 1 MB Server Action cap |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Free account calls the brand action directly | Elevation of privilege | Server-side `isPremiumClaims(sessionClaims)` in each action; quiet refusal |
| Stored SVG/HTML in the logo column rendered by `<img>`/`<image>` | Tampering / XSS | Server accepts only `data:image/png;base64,` with a valid PNG header |
| Oversized payload exhausting the database/row | Denial of service | 1 MB body cap + 500,000-char check + 1024 px dimensions |
| Another shaper's brand leaking | Information disclosure | `clerkUserId` from the session only; ownership test; stand-in only for signed-out callers in non-production |
| Stand-in reachable in production | Elevation of privilege | Literal `process.env.NODE_ENV` gate + flag only in the dev Playwright config + `e2e/prod` proof |
| Brand lines injected into the PDF/SVG | Tampering | React escapes text; jsPDF draws text, never markup; glyphs outside Inter stripped |

## K — UI-SPEC numbers re-derived

| Figure in 19-UI-SPEC.md | Re-derived | Verdict |
|---|---|---|
| Logo box 65.932 × 31.005; room 61.168 × 26.241; preview 69.11 × 34.18 | 65.932 × 31.005; 61.168 × 26.241; 69.108 × 34.181 (`page1Frame()` run) | ✓ |
| Strip slot 47.272 × 5.475; 4.291 above baseline; top 0.207 (p2) / −0.547 (bottom pages) | identical (`e-brand-fit.ts`) | ✓ |
| Tiles 173 × 86 (352 content) / 145 × 72 (296) | (352−6)/2 = 173 × 85.57; (296−6)/2 = 145 × 71.72 | ✓ |
| Preview 352 × 174 / 296 × 146; 7 pt 12.6 px, 8 pt 14.4 px (10.6 / 12.1 phone) | 174.10 / 146.40; 12.58 / 14.37 (10.58 / 12.09) | ✓ |
| Paper widths: `(805) 555-0123` 18.17, `120 Harbor Way, Unit 4` 27.14, `Santa Cruz, CA 95060` 26.13, `www.saltlinesurfboards.com` 33.46, `orders@…` 36.67, 40-char address 49.41, `Salt Line Surfboards` 27.95, 31-char name 46.01, credit 57.05 | all identical | ✓ |
| Screen widths: `YOUR BRAND` 80.3, `Upload Logo…` 97.6, `Replace Logo…` 103.7, `Company or Shaper Name` 174.9, `Logo on Top` 65.9, `Logo at Left` 62.4 | all identical (sheet Inter metrics at px × 0.75 pt) | ✓ |
| Menu subtitle `Units, theme, makers, fit, tips, brand` 188.3 in 202; today's 202.3 | 188.3 / 202.3; room = `min-w-64` 256 − `p-1.5` 12 − `px-2` 16 − icon 16 − `gap-2.5` 10 = **202** | ✓ (the popup is `min-w`, so today's 202.3 already widens it by 0.3) |
| § 12 bay table (five rows, 2.88 threshold, 1359.6 floor, 399.6 above shelves) | identical | ✓ |
| Page-mark room: p1 56.41 + 57.05 + ~19; p2 42.21 + 61.02 + 20.32 | 56.41 + 57.05 + 19.94; 42.21 + 61.02 + 21.33 (`· Page 2 of 2` at 9.626 pt) | ✓ (tail ~1 mm wider than quoted; free gap ≥ 56.9 mm) |
| § 6 table, **1 line**: block 3.33, logo room 21.32 | **3.41 and 21.24** (one name line: 8 pt bold ascent 2.734 + its descent 0.681). A single non-name line: 2.99 / 21.66 | ✗ **correct to 3.41 / 21.24** |
| § 6 "founder's wordmark proportions (8.63:1), 61.17 × 7.09" | 61.168 ÷ 8.6345 = **7.08** (7.09 comes from rounding the aspect to 8.63) | ✗ trivial, 7.08 |
| § 6 Left with the Kontoes set: factor 0.75, lines 5.25 pt | 0.7499, lines 5.249 pt, name 6.0 pt — but a naive builder also cuts the address (Pitfall 1) | ✓ with the fix |
| Open item 8: "Three specs pin today's menu subtitle" | **Two** assert it: `e2e/app-settings.spec.ts:36`, `e2e/fit-defaults.spec.ts:109`; `e2e/phone-sideways-top-bar.spec.ts:267` only mentions it in a comment, as does `components/design/phone-menu.tsx:12` | ✗ two specs (update the two comments too) |

## I — Copy and legal surfaces (confirmed this session)

| File:line | Today (verbatim) | Changes to | Tests that change |
|---|---|---|---|
| `components/settings-menu.tsx:93` | "`Units, theme, blank makers, fit and tips`" | `Units, theme, makers, fit, tips, brand` | `e2e/app-settings.spec.ts:36`, `e2e/fit-defaults.spec.ts:109` (`toContainText`) |
| `components/account/your-data-copy.ts:110` | "`Your settings are deleted: units, fit and tip defaults, blank makers, starred blanks and your rack order.`" | `… starred blanks, your rack order and your brand.` | none pin it (`your-data-copy.test.ts` has no match for "deleted") |
| `content/legal/privacy.md:16` | the "`**Your designs.**`" paragraph | a new `**Your brand.**` paragraph after it (UI-SPEC copy) | `e2e/privacy.spec.ts` reads headings/contact, not this paragraph — re-run it |
| `content/legal/privacy.md:42` | "`| Neon | Database | Your designs, account ID |`" | founder's call (Open Question 3) | none |

## L — Go-live order (who does what)

1. **Executor, during the work:** schema + `npm run db:generate` → `drizzle/0014_*.sql` (nine `ALTER TABLE "user_preferences" ADD COLUMN …` lines) → `npm run db:migrate` on the **development** branch → extend and run `scripts/check-preference-columns.ts` (expects the nine) → re-run migrate (applies nothing) → check again.
2. **Founder, Clerk dashboard (either order with 3, before his own look at a premium build):** add the session-token claim on each instance; mark his own user `{"plan":"pro"}` (Pattern 1).
3. **Founder, his terminal, BEFORE any push that carries the code:** from the branch carrying 0014, `npm run db:migrate:prod`, then the column check against production. **What the live old code does meanwhile: nothing** — it never names the nine columns (every read selects named columns; every insert names only the columns its schema knows), so units, fit, stars and rack saves keep working.
4. **Founder's go, then the push to `main`**; Vercel deploys; the deploy marker (a server-rendered string, per project habit) confirms it.
5. **Live check:** the founder's account shows YOUR BRAND unlocked; a free test account shows the locked line; SUMMARY and 3D unchanged for the free account.
Never the other way round: a deploy first would break every preference save until the migration (CLAUDE.md Database).

## J — Edge Coverage and Prohibitions

The two tables below are written to be pasted over the SPEC's placeholder rows.

## Edge Coverage (for the SPEC)

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| No logo stored (premium) | R2, R4 | resolved | Sheet prints today's wordmark, strip and page mark; bay shows the founder's logos (UI-SPEC § 9, § 15); the section shows `No logo`, the fields, tiles and preview with a placeholder |
| Lines typed, no logo | R2 | resolved | Nothing prints (the founder agreed 2026-12-07); the lines stay stored for when a logo arrives |
| Logo, no lines | R3 | resolved | The logo fills the whole 61.168 × 26.241 mm room, centred, in both layouts |
| Five empty lines / some empty | R1, R3 | resolved | An empty or all-space line draws nothing and takes no pitch (D-11); measured block heights for 1–5 lines |
| Lapsed premium | R5 | resolved | Claims say free within ~60 s; handoff `locked` sends no brand; sheet and bay revert; the stored brand stays (D-03) and returns when marked again |
| Signed out | R5 | resolved | `isPremiumClaims` false; locked line only |
| Premium but brand unreadable (DB down / column missing) | R1, R5 | resolved | Handoff `unreadable`: the section says so, sheet and bay draw today's (starred-blanks P-3 rule) |
| Upload refused: not PNG/JPG/SVG | R1 | resolved | Type check, then decode-by-content; the not-a-picture line; previous logo kept |
| Oversize file (> 20 MB) | R1 | resolved | Refused by `file.size` before reading; too-big line |
| Damaged file | R1 | resolved | `createImageBitmap` throws `InvalidStateError` in Chromium and WebKit (measured); couldn't-be-opened line |
| Too much detail at the last rung (e.g. a phone photo at 512 px = 568,038–637,490 chars) | R1 | resolved | Too-much-detail line, nothing stored; a 384 rung is the founder's open call |
| Small logo (< 512 px) | R1, R2 | resolved | Stored; muted small-logo note |
| SVG with no `viewBox` and no size | R1 | resolved | Decodes as 300×150 (measured) → refused with the couldn't-be-opened line; an SVG with a `viewBox` is drawn at the rung, crisp |
| iPhone HEIC photo | R1 | resolved | `accept` lists JPEG first; iOS transcodes to an accepted type [CITED WebKit 258467, 267277]; real-device check in the plan |
| EXIF-rotated JPG | R1 | resolved | Both engines apply orientation by default (measured 400×200 → 200×400) |
| A 60-character line | R3 | resolved | The block shrinks to fit (one factor), floor 5 pt (5.714 pt name), then `…`; the preview's notes say so; the exact-fit float overshoot is guarded (Pitfall 1) |
| Characters Inter lacks (☎, emoji, CJK) | R2 | resolved | Stripped before measuring; named in a preview note; stored as typed |
| A logo narrower than tall (1:2) | R3, R4 | resolved | Left: 13.12 × 26.24 mm, lines get 45.93 mm; Top: height-bound; strip: 2.74 × 5.475 mm, name moves left; bay: 400.2 × 800.4 mm on every wall |
| A very wide logo (8.63:1) | R3, R4 | resolved | Top 61.17 × 7.08 mm with five lines; strip width-bound at 47.272 mm and centred; end walls 2304 × 266.8 mm |
| The no-room view | R4 | resolved | The −X back wall's end place (in `logos`) holds the shaper's logo; the other three go with the room (D-15) |
| Logo replaced or removed while on 3D | R4 | resolved | `setBrandLogo` rebuilds the planes for the new aspect; `data-bay-logos` clears then returns to `ready` |
| Free shaper's sheet | R5 | resolved | `brand: null` → description deep-equal to a golden captured before the change; `e2e/summary-logo.spec.ts` unchanged |
| Free shaper's bay | R5 | resolved | Today's two URLs; `e2e/three-d-bay.spec.ts` unchanged |
| Esc during Remove Logo's confirmation | R1 | resolved | `details.cancel()` keeps the dialog open and closes the confirmation (proven headless) |
| Save fails after the retry ladder | R1 | resolved | `onGiveUp` shows the logo's save-failed line; lines retry silently as today |
| Two devices editing different lines | R1 | resolved | Per-field patch columns (WR-02), not a whole-object JSON |
| Account deleted | R1 | resolved | The whole `user_preferences` row is deleted (no code change) |
| Deploy before the production migration | R1 | resolved | Forbidden by the go-live order; production migrates first |

## Prohibitions (for the SPEC)

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| A free, signed-out or lapsed shaper's order form must NOT change by a single item | R5 | resolved | Unit golden: every fixture with `brand: null` deep-equals today's description; `e2e/summary-logo.spec.ts` unchanged |
| A free shaper's bay must NOT show anything but today's two logos | R5 | resolved | `e2e/three-d-bay.spec.ts` unchanged; `setBrandLogo(null)` is the founder's URLs |
| The brand must NOT be sent to a page whose account is not premium | R5 | resolved | Handoff `locked` carries no brand fields (unit test on `resolveBrandHandoff`'s pure decision) |
| The client must NOT decide premium | R5 | resolved | Only `lib/premium.ts`'s reader, called on the server; no `publicMetadata` read in a client file (source-contract test) |
| A brand write must NOT succeed for a non-premium session | R1, R5 | resolved | Each action checks `isPremiumClaims` after `await auth()`; ownership test + unit test of the action's decision |
| A brand action must NOT accept a user id from the client | R1 | resolved | `lib/db/ownership.test.ts` no-owner-param loop includes `app/actions/brand.ts` |
| The logo column must NOT hold anything but a PNG data URL ≤ 500,000 chars, ≤ 1024 px | R1 | resolved | Pure validator unit-tested (prefix, alphabet, PNG signature, IHDR = claimed size) |
| The brand must NOT appear in Export my designs | R1 | resolved | `lib/account/account-data.test.ts`: no `brand*` key, no `data:` string in the file |
| The brand must NOT be kept in the browser (localStorage, cookie) | R1 | resolved | No mirror in `BrandProvider`; grep-style source test |
| The brand must NOT be put in Clerk metadata | R1 | resolved | The 1.2 KB claims budget would break the session cookie [CITED Clerk]; metadata holds `plan` only |
| No `.env*` file, secret or real Clerk key may be added, read or committed | R5 | resolved | `SHAPER_BRAND_STAND_IN` lives only in `playwright.config.ts`'s non-secret env; review of the diff |
| The dev stand-in must NOT work in a production build | R5 | resolved | Literal `process.env.NODE_ENV` gate; `e2e/prod/brand-stand-in.spec.ts` |
| No `25.4` / `2.54` may appear outside `lib/geometry/units.ts` | R2 | resolved | `lib/units-isolation.test.ts` walks every print-sheets file |
| Nothing in `lib/geometry/` may import React, `three`, a browser API or the database | R4 | resolved | Rule 1; `components/3d/three-source.test.ts` ("nothing in lib/ imports the package"); the fits take an aspect number only |
| No number on the form may move (Rule 2 untouched) | R2 | resolved | Only the logo box's contents, the strip's logo slot and the page mark's credit change; the golden test covers the rest of a branded sheet too |
| The always-mounted dialog must NOT import the page-1 or page-2 builders | R1 | resolved | Light `order-form-brand.ts` + `next/dynamic`; a source test on its imports |
| Production code must NOT ship before `npm run db:migrate:prod` | R1 | resolved | Go-live order (§ L); `scripts/check-preference-columns.ts` proof |

## Sources

### Primary (HIGH confidence)
- Repo source read this session: `app/layout.tsx`, `lib/db/schema.ts`, `drizzle/meta/_journal.json`, `drizzle/0013_blank_catalog_url.sql`, `lib/preference-handoff.ts`, `app/actions/units.ts`, `app/actions/fit-defaults.ts`, `lib/units-preference.ts`, `lib/db/ownership.test.ts`, `lib/account/account-data.ts` (+ test), `lib/account/import-designs.ts`, `app/actions/account.ts`, `lib/db/account-deletion.ts`, `lib/starred-blanks-server.ts`, `lib/units-server.ts`, `components/print-sheets/{sheet-pdf,sheet-images,sheet-page,sheet-page-svg,sheet-text,order-form-input,order-form-page-1,order-form-page-2,order-form-words}.ts(x)`, `components/print-sheets/__fixtures__/sheet-images-from-disk.ts`, `components/print-sheets/drawings/wordmark.ts`, `components/wordmark-path.ts`, `components/3d/board-scene.ts`, `components/3d/three-d-screen.tsx`, `lib/geometry/shaping-bay.ts` (+ test), `components/app-settings-dialog.tsx`, `components/app-settings-provider.tsx`, `components/settings-menu.tsx`, `components/account/your-data-copy.ts`, `content/legal/privacy.md`, `lib/models/rack-stand-in.ts`, `lib/rack-stand-in-server.ts`, `app/test-rack/page.tsx`, `playwright.config.ts`, `playwright.prod.config.ts`, `lib/units-isolation.test.ts`, `next.config.ts`
- `node_modules/@base-ui/react` 1.7.0: `dialog/root/useDialogRoot.mjs`, `dialog/store/DialogStore.mjs`, `floating-ui-react/hooks/useDismiss.mjs`, `internals/reason-parts.mjs`
- `node_modules/@clerk/shared/dist/types/jwtv2.d.ts`
- `node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, `.../03-api-reference/04-functions/revalidatePath.md`
- Headless measurements this session (Chromium 153, WebKit 26.6, three 0.186.1, jsPDF 4.2.1) — scripts listed in the header

### Secondary (MEDIUM confidence)
- https://clerk.com/docs/guides/sessions/customize-session-tokens — dashboard path, 1.2 KB budget, 60 s refresh
- https://clerk.com/docs/guides/secure/basic-rbac — `{"metadata": "{{user.public_metadata}}"}`, dashboard metadata edit, `sessionClaims?.metadata?.role`
- https://clerk.com/docs/reference/nextjs/app-router/current-user — Backend API call per use, counts toward the limit
- https://clerk.com/docs/guides/how-clerk-works/system-limits — 1000 / 100 requests per 10 s

### Tertiary (LOW confidence)
- https://bugs.webkit.org/show_bug.cgi?id=258467 and https://bugs.webkit.org/show_bug.cgi?id=267277 — iOS transcoding (bug reports, not docs); the "first type in the list" claim is from web search only

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — every package already installed, versions read from node_modules
- Architecture: HIGH — every seam read in source; PDF, texture, dialog and pipeline behaviour measured in both engines
- Pitfalls: HIGH for the measured ones (1–5, 9); MEDIUM for 8 (payload re-send unmeasured) and 10 (Clerk instances)

**Research date:** 2026-12-07
**Valid until:** 2027-01-06 (30 days; re-check Clerk's dashboard wording and the iPhone behaviour at execution)
