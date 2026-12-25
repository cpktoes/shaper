# Phase 27: Tier Names, the Pricing Page and the Locks in the Page - Research

**Researched:** 2026-12-25
**Domain:** Next.js 16 App Router UI: entitlement-driven locks, a pricing route, printed-page variants (in-repo work, no new libraries)
**Confidence:** HIGH for the inventory, the switch and the print foot (read and measured in the code). MEDIUM for nested dialogs on a real iPhone. LOW for how Clerk's card can open on its create-account side.

Paths below are relative to the worktree root `/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int`. "Read" means the file was opened this session. Line numbers marked "about" were not re-checked line by line.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### The names
- **D-01: The tiers are FAIR, GOOD and EPIC, always in capitals.** The founder picked them from the mock-up (sketch 029, 2026-12-25): "I think Free (aka Fair), Good, and Epic are our best tier names." He then asked for capitals: "Fair good and Epic should be in all caps." The stored names are the capitals themselves, so they read the same in a sentence, on a button, on a receipt and to a search, and nothing depends on a text style. FAIR is the free tier, and its price reads "Free", so nobody has to guess that it costs nothing. GOOD is the $6 tier and EPIC the $15 one. — **Reversibility:** costly — the names go into the page's words, Stripe's product names and, later, emails.
- **D-02: The ids `free`, `low` and `high` do not change.** A display name is set once, beside the tier table, and everything that shows a name reads it from there: the pricing page, the lock window, the dev picker and Stripe's product names (`PRODUCTS` in `lib/billing/stripe-catalog.ts`; re-running the catalogue script is the founder's step). On its own a receipt line reading "GOOD" says nothing, so Stripe's product names read "Shaper Assistant Plan: GOOD" and "Shaper Assistant Plan: EPIC" (the founder's wording, 2026-12-25, with the names in capitals).

#### The pricing page
- **D-03: Three cards, then a full table.** Free and the two paid tiers stand side by side with a price and a few highlights, stacked on a phone. Below them a table ticks every feature per tier. Both are built from the tier table, so moving a feature moves it on the page. Each card has a band of colour across its top with the tier's name in it, from the app's own palette and following the theme (sketch 029, Colour): sand for FAIR, the accent for GOOD, ink for EPIC. No new hues, and never Surfline's.
- **D-04: A Monthly / Yearly switch that opens on Monthly**, showing $6 and $15 a month, with the saving ("save a third") on the Yearly side. Yearly shows $48 and $120. A line says tax is added at checkout where it applies.
- **D-05: Shapers find the page from the locks and from the footer.** A Pricing link stands beside Terms and Privacy. The founder did not pick the menus or the home page, so neither gets a link of its own. The footer link shows only when the switch is on.

#### The locks
- **D-06: A locked control stays in its place, readable, with a small padlock and nothing more.** It is not greyed out and it can be pressed. The founder chose the padlock alone over the tier's name on the button (sketch 029). The name is given by the window a press opens (D-07), by the note a mouse gets on hover, and by the control's spoken name, which is how "every locked control says which tier unlocks it" (BILL-07) is met. This replaces the greyed One Long Sheet card and the grey CAD buttons once the switch is on.
- **D-07: Pressing a locked control opens a small window, never the pricing page directly.** One sentence on what the control does, which tier has it and its price, with See Plans (to the pricing page) and Not Now. The open board is untouched either way.
- **D-08: Previews stay free; only the print or download is locked.** In Print Template a Free shaper can pick the Full Sized Template, the Paper Saver and the One Long Sheet and see each preview; its Print or Download PDF button carries the lock. RAILS' View Full Sized follows the same rule: the view is free, its print is the low tier's. A `.brd` file's preview stays free and its Open as a Board is locked (TIER-06).

#### What Free prints
- **D-09: The whole order form is free, with its Bottom Contours pages and its Rail Band Instructions page.** The paid printing is the true-size sheets: the Full Sized Template, the Paper Saver and RAILS' full-size rail (low tier), and the One Long Sheet (high tier). This settles "the rail and bottom printouts" in TIER-04, which now means RAILS' full-size rail alone.
- **D-10: The line at the foot of every order form page depends on the tier.** Today every page prints the web address there.
  - Free: "Designed with Shaper Assistant" beside the address.
  - Low tier: the small address alone, as today, and our logo stays in the logo box.
  - High tier with the shaper's own logo: "Made with www.ShaperAssistant.com", unchanged from Phase 19's D-22, so the address never reads as the shop's own.
  - High tier with no logo of its own: the same sheet as the low tier.

#### Visitors who are not signed in
- **D-11: A visitor sees the same locks as Free**, Export .brd File included, and the lock window adds "Already have a plan? Sign in".
- **D-12: Printing needs a free account once charging starts.** Today a visitor prints the Overview Sheet and the order form without one. With the switch on, a visitor still opens the print window, sees every preview and sees the whole order form on SUMMARY. Pressing Print on something Free includes opens a small window, "Printing is free with an account", with Sign Up and Sign In. The Print Overview button in the `.brd` preview follows the same rule. — **Reversibility:** reversible — one rule behind the switch.

### Claude's Discretion
- The exact words of the lock window, the pricing page and the visitor's print window. Plain and short; the founder sees them on the mock-up or at the look. Use what the research recommends saying on the page: cancel any time, and boards are never deleted, hidden or made public.
- What the plan buttons do before Phase 29 builds checkout. The page is reachable only where the switch is on, which is the founder's own machine, so a button that says payment isn't open yet is enough.
- Marking the shaper's current tier on the pricing page, and the page's address.
- Every "premium feature" wording becomes the tier's name when the switch is on (`exportCadLocked`, `exportBrdLocked`, `LONG_SHEET_LOCKED_CAPTION`, the YOUR BRAND line, the private boards line). With the switch off or at `interim` those words stay as they are.
- The dev picker's "Low tier" and "High tier" labels take the real names.
- How the page-only locks are listed in one place and tested (SRV-03). It must also prove that opening a board that uses a locked feature never changes or strips a value.

### Deferred Ideas (OUT OF SCOPE)
- Telling signed-in shapers before charging starts that printing and the Pro files will change — Phase 31 (LAUNCH-03). It should mention that visitors will need a free account to print (D-12).

#### Reviewed Todos (not folded)
Ten open to-dos matched on shared words only; none belongs to this phase. The billing ones stay with Phases 29, 30 and 32, and the `.brd`, testing and blank ones stay as quick tasks.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (from 27-SPEC.md) | Research support |
|----|-------------------------------|------------------|
| TIER-01 | FAIR, GOOD, EPIC, always capitals, each name set once beside the tier table | C, M, N |
| TIER-02 | FAIR uses every design screen, Advanced menu, fin model, 3D and GUIDE | A: only Camera, prints and files are gated anywhere in the design screens |
| TIER-03 | FAIR prints the Overview Sheet and order form with the line; a visitor is asked at Print | E, F |
| TIER-04 | GOOD: full-size prints, clean order form, photo, `.brd` export and open | A, B, D, I |
| TIER-05 | EPIC: long sheet, STEP, `.dxf`, own branding | A, J |
| TIER-06 | Board file, `.brd` preview and account delete on every tier | A (rows 20), Prohibitions |
| SRV-03 | Page-only locks listed in one place, tested, never strip a value | D, I, Validation |
| BILL-01 | Anyone opens the pricing page | C, K |
| BILL-07 | Every locked control names its tier and leads to the page | A, G, P, R |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Read the Next guide in `node_modules/next/dist/docs/` before writing code (AGENTS.md). Next is 16.3.6, the request guard file is `proxy.ts`.
- Explain everything in plain English (users are shapers).
- Geometry math only in `lib/geometry/`, pure and tested. No new conversion factor anywhere; Metric/Imperial through `lib/geometry/units.ts` and `measure-display.ts`. The preference is display only.
- Printed pages are one pure description (`components/print-sheets`), paper sizes in `order-form-layout.ts`. Printing is always a PDF, never `window.print` (`components/print-sheets/print-paths.test.ts`).
- Layout by width (820 `max-shell`/`shell`), control size by pointer (`coarse`), short-screen rules by height. Never conflate. Touch boxes 44 dots.
- Theme colours are the `--surf-*` tokens in `app/globals.css`. No new hues.
- GSD workflow for edits. Stack is fixed (Next, Tailwind v4, shadcn on Base UI, Clerk, Neon/Drizzle, Vitest, Playwright).
- Agents never read, print or name an env file, never push, never run production steps.

## Summary

Every screen already asks one question, `useEntitlements().has(id)`, and `has` is already true for the four page-only features whenever the switch is off or at `interim`. So the new locks need one pure rule: show the padlock only when `live && !has(feature) && !unreadable`; otherwise do exactly what the screen does today. `live` is true only with the switch on (or a dev picker tier view), which makes "off and interim are unchanged" provable with one exhaustive unit test plus the existing browser suite, which runs with the switch pinned to `"0"`.

Three things are missing from the handoff and the code. (1) The page cannot tell a visitor from a FAIR shaper: add `signedIn` to the server's handoff (the server already computes it) rather than reading Clerk in the browser, which never finishes loading under the browser suite's fake keys. (2) There is no lock window and no padlock: build them once in `components/locks/`, and render the window inside whatever dialog opened it, because Base UI only stacks dialogs safely when they are nested in the React tree. (3) The order form's new foot line fits every page except two long Bottom Contours titles, which overlap or nearly touch it (measured); those titles need a shorter form when the line prints.

No new packages, no database change, no production step other than the founder re-running the Stripe catalogue script in test mode.

**Primary recommendation:** One pure lock rule (`lib/entitlements/lock.ts`), one `signedIn` field on the handoff, one shared lock window, names and normal prices beside the tier table, and every gate added beside today's code so the off/interim path is not rewritten.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Which tier, which switch state, signed in or not | API / Backend (`lib/entitlements-server.ts`) | Browser draws the handoff | The server decides; the page only draws |
| STEP, `.dxf`, long sheet, `.brd` export, private boards, branding, Shop logo | API / Backend (already enforced) | Browser draws the padlock | Phases 25 and 26 |
| Full-size printing, order form line, photo tracing, Open as a Board | Browser | none | The file or action never touches the server (SRV-03) |
| Visitor print rule (D-12) | Browser | Server supplies `signedIn` | The PDF is built in the browser |
| Pricing page | Frontend server (server component) | Browser (Monthly/Yearly switch) | Must be a 404 when the switch is not on |
| Order form foot line | Pure page builder (`components/print-sheets`) | Hook passes the flag in | Screen and PDF draw the same description |
| Product names in Stripe | Founder-run script | none | No app request renames anything |

## Standard Stack

No new library. Use what is installed: Next 16.3.6, React 19.2.8, `@base-ui/react` 1.7.0 (Dialog, Tooltip), `lucide-react` (`LockIcon`), `@clerk/nextjs` 7.8.2, Tailwind v4, Vitest 4.1.11, Playwright 1.63, `stripe` 23.4.0 (script only). [VERIFIED: package.json grep]

**Installation:** none.

## Package Legitimacy Audit

No external package is installed by this phase. Removed: none. Flagged: none.

## Architecture Patterns

### System diagram

```
SHAPER_TIERS_LIVE + VERCEL_ENV + (dev only) picker cookie + Clerk session + account record
        |
        v
lib/entitlements-server.ts  ->  handoff {tier, live, unreadable, features[], limits, picker, signedIn(new)}
        |                                   |
        |                                   v
        |                        useEntitlements()  ->  lockOf(ent, feature) -> open | today | padlock
        |                                   |                                     |
        |                                   |            padlock: control keeps its place -> press
        |                                   |                     -> PlanLockDialog -> See Plans -> /pricing
        |                                   |                                        -> Sign in (visitor)
        |                                   +-> printNeedsAccount(ent) -> PrintAccountDialog -> SignInDialog
        |                                   +-> order form input { designedWith } -> SheetDoc -> screen SVG and PDF
        v
server checks (unchanged): pro-files route, design actions, brand, shop logo

/pricing (server): not live -> notFound();  live -> pricing model(TIER_NAMES, prices, FEATURES, LIMITS) -> page
```

### Recommended structure

```
lib/entitlements/tier-table.ts      + TIER_NAMES, TIER_PRICE_CENTS
lib/entitlements/lock.ts            NEW  lockOf, printNeedsAccount (pure)
lib/entitlements/enforcement.ts     NEW  SERVER_ENFORCED, PAGE_ONLY with their gate files (pure)
lib/pricing/price-text.ts           NEW  "$6", "$4 a month, paid once a year"
lib/pricing/pricing-model.ts        NEW  cards and table from the table
components/locks/                   NEW  plan-lock-dialog, print-account-dialog, padlock, use-lock, locks-copy
components/pricing/                 NEW  page view, billing switch, pricing-copy
app/pricing/page.tsx                NEW
```

### Pattern: add the lock beside today's code, never in place of it

Today's locked look stays reachable as the `"today"` branch. Keep the lines that source tests pin word for word: `const proFiles = useEntitlements().has("long-sheet");` (export dialog), `const proFiles = entitlements.has("step-export") && entitlements.has("dxf-export");` (3D screen), `const premium = useEntitlements().has("private-boards");` (board rack) and the `private-by-default` line in the save box. [VERIFIED: components/entitlements-provider-source.test.ts:156-172]

One lock per button on 3D: today STEP and `.dxf` open or lock as a pair (`three-d-screen.tsx` about :560-563 says a lock per file is Phase 27's). In the `padlock` branch call `lockOf` once per button (`step-export`, `dxf-export`, `brd-export`); keep the pair for the `today` branch.

## Findings by question

### A. Inventory

Key: **O** open as today. **G** greyed or a "premium feature" line (today's lock). **L** (new) control stays, small padlock, press opens the lock window. **A** (new) press opens "Printing is free with an account". **-** not drawn.

Under **off**, a `low` grant behaves as free; only a `high` record is different. Under **interim**, every signed-in shaper has everything except private-by-default. [VERIFIED: lib/entitlements/reader.ts:103-139, read with cat -n]

| # | Surface (file:line) | off: visitor/free | off: marked high | interim: visitor | interim: signed in | on: visitor | on: FAIR | on: GOOD | on: EPIC |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Camera / Photo Guide (`components/outline/photo-guide-button.tsx:197-215`; chip `outline-editor.tsx:378`) | O | O | O | O | L | L | O | O |
| 2 | Print Template: Overview Print (`components/template/export-preview-dialog.tsx:430`, footer about :715) | O | O | O | O | A | O | O | O |
| 3 | Print Template: Full Sized and Paper Saver Print (same) | O | O | O | O | L | L | O | O |
| 4 | Print Template: One Long Sheet card and Download PDF (`:142-172`, `:338-349`, `:504-534`, `:569-586`) | G | O | G | O | L | L | L | O |
| 5 | SUMMARY Print Order Form (`components/summary/order-form-pages.tsx:55-93`) | O | O | O | O | A | O | O | O |
| 6 | Order form foot, every page (screen and PDF) | address | logo: "Made with" | address | logo: "Made with" | Designed with | Designed with | address | logo: "Made with" |
| 7 | RAILS View Full Sized, its Print (`components/rails/view-full-sized-dialog.tsx:139`, `:280`) | O | O | O | O | L | L | O | O |
| 8 | 3D Export .brd File (`components/3d/three-d-controls.tsx:371-440`) | O | O | O | O | L | L | O | O |
| 9 | 3D STEP and 3D .dxf (`three-d-controls.tsx:474-565`, `three-d-screen.tsx:563`) | G | O | G | O | L | L | L | O |
| 10 | 3D bay logo (no control) | - | logo | - | logo | - | - | - | logo |
| 11 | Open a board file, `.brd` preview, Print Overview (`components/setup/brd-fit-dialog.tsx:314-316`) | O | O | O | O | A | O | O | O |
| 12 | Same dialog, Open as a Board (`:321-331`) | O | O | O | O | L | L | O | O |
| 13 | YOUR BRAND in App Default Settings (`components/brand/your-brand.tsx:44-52`) | G line | form | G line | form | L | L | L | form |
| 14 | Rack menu Make public tick (`components/setup/rack-config.ts:56-78`, `rack-card-menu.tsx:165-180`) | no rack / one-way on private boards | tick | no rack | tick | no rack | L row (proposed, see Open Question 1) | tick | tick |
| 15 | Save box private line (`components/setup/board-name-prompt.tsx:68`, `:145-152`) | line | none | line | **line unless a high grant** (see Q) | (signed in only) | "come with GOOD" | "make one private from your rack" | none |
| 16 | "Show my logo in the Shop", display-name brand field | - | shown | - | shown | - | - | - | shown |
| 17 | Shop logo (server, `lib/shop-logo-server.ts`) | none | logo | none | logo | owner's tier decides | | | |
| 18 | Footer Pricing link (`components/site-footer.tsx`) | - | - | - | - | link | link | link | link |
| 19 | `/pricing` | 404 | 404 | 404 | 404 | page | page | page | page |
| 20 | Save board as file, Open a board file (app's own), Import, `.brd` preview, Export my designs, delete account | O | O | O | O | O | O | O | O |

Surfaces CONTEXT's code list does not name:
- The photo chip's `onOpenMenu` is a second door into the Camera menu (`outline-editor.tsx:378`); the WINGS panel shows the chip too (no menu there).
- Export .brd File has no lock in the page at all today (`three-d-screen.tsx` about :655-665 says its lock is Phase 27's).
- The One Long Sheet card cannot be picked today, and a render-time reset at `export-preview-dialog.tsx:338-349` throws the pick away. D-08 needs both changed for the `padlock` branch only.
- Download PDF (long sheet) and its second tap "Save PDF" are print buttons for D-12 and D-08.
- The dev picker labels, the founder's test-checkout labels (`lib/billing/test-checkout.ts` about :76-109).
- Legal text: `content/legal/privacy.md:16,18` and `content/legal/terms.md:33` describe paid plans (see Q).
- The print-tab strip's "Print" again button only appears after an allowed print; no gate needed.
- There is no photo drag-and-drop or paste path (grep for `onDrop`/`onPaste` in `components/` and `app/` found nothing).

### B. The switch, the condition, and proof that off and interim are unchanged

- `switchMode`: preview is always off; `"1"` on; `"interim"` interim; anything else off. [VERIFIED: lib/entitlements/reader.ts:178-183; names at :37 `"SHAPER_TIERS_LIVE"`, :46 `"interim"`, :52 `["off", "interim", "on"]`, :61 `["free", "low", "high", "live-today", "live-interim"]`]
- The browser gets only the handoff from the root layout (`app/layout.tsx:105,177`). The browser never reads the setting (`lib/entitlements/switch-source.test.ts`).
- `live` is false for off and interim, true for on and for a `free`/`low`/`high` picker view. [VERIFIED: lib/entitlements/reader.ts:93-169]
- **The condition every lock uses:**

```ts
// lib/entitlements/lock.ts (new, pure)
export type Lock = "open" | "today" | "padlock";
export function lockOf(ent: { live: boolean; unreadable: boolean; has(f: FeatureId): boolean }, feature: FeatureId): Lock {
  if (ent.has(feature)) return "open";
  if (!ent.live) return "today";          // off and interim: whatever the screen does now
  return ent.unreadable ? "open" : "padlock";
}
export function printNeedsAccount(ent: { live: boolean; unreadable: boolean; signedIn: boolean }): boolean {
  return ent.live && !ent.unreadable && !ent.signedIn;
}
```

- Today's look and the code that keeps it: export card `locked: !proFiles` and `ARTIFACT_CARD_CLASS` dimming (:142-172, :569-586); `CadExportSection`'s `aria-disabled`, `opacity-50` and `exportCadLocked` line (:474-565); the YOUR BRAND line; the save box line; the rack's `rackShopRowOf`. Page-only features never reach `"today"` because `has` is true there under off and interim.
- **Proof:** (1) a unit test over every feature x {off, interim, on} x {signed in, out} x {no record, low, high} asserting `lockOf` is never `"padlock"` and `printNeedsAccount` is false under off and interim; (2) the existing browser specs run unchanged under `SHAPER_TIERS_LIVE: "0"` (`playwright.config.ts:103`), and `e2e/interim.spec.ts` keeps passing unedited; (3) `phase19-free-sheet-golden.test.ts` stays unedited; (4) the desktop baseline screenshots do not change.

### C. The tier table drives the page

- Put `TIER_NAMES = { free: "FAIR", low: "GOOD", high: "EPIC" }` and the four normal prices (`TIER_PRICE_CENTS`) in `lib/entitlements/tier-table.ts`. The file is pure and already in the browser bundle's reach through `reader.ts`. Today the ids are `["free", "low", "high"]` [VERIFIED: lib/entitlements/tier-table.ts:22] and prices live only in the catalogue: `600`, `4800`, `1500`, `12000`, founders `300`, `2400`, `750`, `6000` [VERIFIED: lib/billing/stripe-catalog.ts:68-75].
- Let `stripe-catalog.ts` read names and normal prices from the tier table. Its isolation test allows a pure billing module to import only other pure billing modules (`lib/billing/stripe-isolation.test.ts:41-46,150`), so add one allowed import: the tier table, which imports nothing (`lib/entitlements/purity.test.ts`).
- Do not import `PRICES` into a client component: the array carries the founders' half prices into the bundle. `stripe-catalog.ts` pulls no Stripe SDK (it is in `PURE_BILLING_MODULES`), so this is about disclosure, not weight.
- Build the page from a pure `buildPricingModel(features = FEATURES, limits = LIMITS)` so a test can pass a table with one feature moved and see the row tick and the card bullet move.
- Card bullets are data `{ text, features: FeatureId[] }`; a bullet appears on the card of the lowest tier that has all its features. Table rows are `{ label, features }`, a cell is ticked when the tier has them all.

| Mock-up row | Feature id(s) | Note |
|---|---|---|
| Every design screen and GUIDE; Every blank, fin model and Advanced menu; Save and open board files; Preview a .brd file; Overview Sheet | none | always free, written as fixed rows |
| Trace a template from a photo | `photo-trace` | |
| Boards you can save / Of those, private | `LIMITS` (and `private-boards`) | enforced only from Phase 28 |
| New boards start | `private-by-default` | Public / Public / Private matches D-16 |
| Order form: With our line / Clean / Your logo | `order-form-clean` + `branding` | one row, three values |
| Full Sized Template and Paper Saver; Full-size rail | `full-size-printing` | two rows, one id |
| One Long Sheet | `long-sheet` | |
| Export .brd File / Open a .brd as a board | `brd-export` / `brd-open` | |
| STEP and 3D .dxf | `step-export` + `dxf-export` | test that the two sit on one tier, or split the row |
| Logo and contact on the order form | `branding` | |
| Logo in the 3D bay and the Shop | `branding` (bay) + `shop-logo` | |

Test that all 12 feature ids appear in at least one row. Test that each yearly price is 8 monthly prices, so "save a third" cannot go false.

The roll width follows Metric/Imperial in the app (`longSheetCaption` uses `formatMark(LONG_SHEET_ROLL_WIDTH_MM, system)`, `lib/geometry/template.ts` about :1352). The mock-up types `24"`. Format it the same way on the page and in the lock window.

### D. The page-only list (SRV-03)

Smallest honest list, in `lib/entitlements/enforcement.ts`:

- **Page only:** `full-size-printing`, `order-form-clean`, `photo-trace`, `brd-open`. These are exactly the four SRV-03 names.
- **Server enforced:** `private-boards` (`app/design/actions.ts:503,518`), `private-by-default` (`app/design/actions.ts:182,377`, `app/actions/account.ts:162`), `brd-export`, `long-sheet`, `step-export`, `dxf-export` (`lib/pro-files/protocol.ts:34-39` with `serve.ts`), `branding` (`lib/brand/brand-write.ts:19`, `lib/brand-server.ts:75`), `shop-logo` (`lib/shop-logo-server.ts:104`).

| Page-only feature | Gate files |
|---|---|
| `full-size-printing` | `export-preview-dialog.tsx`, `view-full-sized-dialog.tsx` |
| `order-form-clean` | `use-order-form-sheet-input.ts` (no control; the line just prints) |
| `photo-trace` | `photo-guide-button.tsx`, `outline-editor.tsx` (chip) |
| `brd-open` | `brd-fit-dialog.tsx` |

Test: the two lists are disjoint and together equal `FEATURE_IDS`; each page-only id appears as `"<id>"` inside a `lockOf`/`useLock` call in each listed gate file; each server id appears in its listed server file. A new feature id then fails the test until someone places it.

### E. The order form foot (D-10)

- `pageMarkItems(title, page, of, look, credit)` draws title (left, capitals, tracked), optional "Made with", the linked address, then `· Page N of M` (`components/print-sheets/order-form-page-2.ts:156-215`). Four callers, each passing `input.brand !== null`: `order-form-page-1.ts:517`, `order-form-page-2.ts:484`, `order-form-bottom-pages.ts:323`, `order-form-rail-instructions.ts:134`. The screen (SVG) and the PDF draw the same `SheetDoc`.
- There is one paper size, 210 x 279.4 mm (the smaller of A4 and Letter on each side, `order-form-layout.ts:18-20`); content width 190.29 mm. Metric and Imperial do not change the foot.
- Change: add `designedWith?: boolean` to `OrderFormSheetInput`; `use-order-form-sheet-input.ts` sets it to `lockOf(ent, "order-form-clean") === "padlock"` (add it to the memo's inputs). In `pageMarkItems`, `credit` becomes `"made" | "designed" | null`; "designed" draws `Designed with Shaper Assistant ·` ending one space left of the address. A branded sheet keeps "made". Builders stay pure.
- With the flag absent or false the items are identical, so `phase19-free-sheet-golden.test.ts` (hashes of 8 unbranded boards) and `order-form-branded-sheet.test.ts` stay unedited.
- **Measured with the real layout code** (scratch scripts using `textWidthMm` and `sheetContentBox`; page 9 of 9). Gap between title and the new foot:

| Page title | Type size | Gap |
|---|---|---|
| Custom Surfboard Order | 9 pt | 23.1 mm |
| Shaper Reference | 9.626 pt | 29.6 mm |
| Rail Band Reference | 9.626 pt | 23.5 mm |
| Bottom Contours | 9 pt | 39.4 mm |
| Bottom Contours · Depths / · Tables | 9 pt | about 20 mm |
| **Bottom Contours · Layout Marks** | 9 pt | **3.6 mm** |
| **Bottom Contours · Reading the Tables** | 9 pt | **-7.9 mm (overlaps)** |

- **Settled:** only when the "designed" foot prints, and the gap would be under 6 mm, the foot title drops its `Bottom Contours · ` lead (reads `LAYOUT MARKS`, `READING THE TABLES`). Every other sheet is unchanged. Write it as a pure fit rule in `order-form-words.ts` or beside `pageMarkItems`, and test every page kind for no overlap. The founder sees it in the words table.

### F. The visitor print rule (D-12)

- **Every print entry a visitor can reach:** Print Template's Print (all artifacts) and Download PDF (long sheet), from TEMPLATE and SUMMARY; SUMMARY's Print Order Form; `.brd` preview's Print Overview; RAILS View Full Sized Print. The last one and the paid artifacts are feature locks first: check `lockOf` first, then `printNeedsAccount`.
- **Signed-in state:** add `signedIn: boolean` to `EntitlementsHandoff`. The server already works it out (`lib/entitlements-server.ts:110-129`), including the dev brand stand-in, so browser tests can play a signed-in FAIR, GOOD or EPIC shaper (`tierView` + `brandStandIn`) and a visitor (`tierView` alone). Reading Clerk's `useUser()` instead would be untestable (`isLoaded` never settles under the suite's fake keys, `e2e/phone-account.spec.ts` header) and would have a loading state.
- **After signing in** inside the window, Clerk calls `router.refresh()` (`node_modules/@clerk/nextjs/dist/esm/app-router/client/ClerkProvider.js`, `__internal_onAfterSetActive`), which re-renders the layout and keeps client state (Next `use-router.md:46`). The handoff updates; the window closes itself. Do not print automatically: a phone blocks a tab not opened by a tap.
- **Order matters:** decide before `openPrintTab()`, or a blank tab is left open.
- **Loading / offline:** the handoff arrives with the page, so there is no loading state, and an open Home Screen app offline keeps what it was served. A stale "signed in" fails open (prints), which costs nothing.
- **Unreadable record today:** the server answers as a free account with `unreadable: true`; no component reads `unreadable` for drawing except the brand handoff's own `unreadable` kind; server writes refuse with "Couldn't check your account just now. Try again." With the switch on, an unguarded lock would tell a paying shaper they are not one. `lockOf` above treats unreadable as open for every page control (server files still refuse with their own "try again"), and `designedWith` and `printNeedsAccount` are false.

### G. The lock window

- Build two small dialogs on `components/ui/dialog.tsx`: `PlanLockDialog({ feature, open, onOpenChange })` and `PrintAccountDialog`. "Already have a plan? Sign in" and Sign Up / Sign In open the existing `components/auth/sign-in-dialog.tsx` (it takes `open`, `onOpenChange`, `title`).
- **Nesting:** Base UI marks a Dialog.Root as nested when it sits inside another in the React tree; the parent then ignores Escape and outside presses while the child is open, and the child draws no second backdrop (`node_modules/@base-ui/react/dialog/root/useRenderDialogRoot.js:36-41,81`, `useDialogRoot.js:27-78`, `backdrop/DialogBackdrop.js:48`). Precedent: the Shop preview nests `SignInDialog`, report and hide dialogs.
- So **do not mount one global window**. Each opener renders its own `<PlanLockDialog>` inside its `DialogContent` (export dialog, View Full Sized, `.brd` preview, App Default Settings) or beside its button (Camera, 3D). The sign-in dialog is rendered inside the lock window the same way.
- **Menus lose typing** when a dialog lives inside a menu popup (fixed once for the phone menu: `components/design/phone-menu.tsx:139` renders `SignInDialog` beside the menu). The rack's new row must set state and open the dialog outside `Menu.Root`. The Camera is a Popover, not a Menu: a locked Camera renders a plain button, with no Popover at all.
- **Hover note:** use the drawn Base UI tooltip like `components/noted-mark.tsx` (mouse only), with `title=""` so the browser's own note does not double it; `aria-label` carries "{Control}, {TIER}".
- **Focus:** Base UI returns focus to what had it; autofocus Not Now.
- **Board lock:** buttons in `photo-guide-button.tsx`, `three-d-controls.tsx`, `order-form-pages.tsx` and `brd-preview-dialog.tsx` must carry `data-lock-exempt` or be tied to the board lock (`components/design/board-lock-scope.test.ts`).
- The mock-up's Sign Up and Sign In: the app has one Clerk card (`<SignIn routing="hash" withSignUp />`), and its comment forbids adding a separate `<SignUp>`. Both buttons open that card; try landing Sign Up on the create-account step (A1), otherwise it opens the same card.

### H. The board survives

- The design store sits in the root layout and the open board is also kept in this browser (`shaper-open-board`, written 250 ms after a change and on page hide; `components/design/design-store.tsx:2183-2262`). See Plans must be a Next `Link` (client navigation), so the board, undo history and a traced photo all stay.
- A full-page sign-up redirect (for example Google) reloads: the board comes back; the photo does not (memory only, by design).
- The `.brd` preview and its fit live in component state (`components/setup/open-board-file.tsx`), so See Plans from that window drops them; the shaper re-picks the file. The open board is untouched. Acceptable; do not add storage for it.

### I. Photo tracing

- A photo is held only in `components/outline/photo-guide-store.ts` (module memory). It is never stored, saved, exported or printed, and is dropped on reload or when another board opens (`design-store.tsx:1036,1063,1105`). Opening a saved board can never bring a photo, so there is nothing to strip.
- A FAIR shaper holds a photo only if the tier changed mid-visit (sign-out, lapse). Keep it on the drawing; the chip's eye and remove keep working; the Camera and the chip's words open the lock window.
- Lock code must never call `dropTemplatePhoto` or any photo setter, and must not add an importer of the photo store outside `components/outline/` (`lib/photo-isolation.test.ts:234-283`).

### J. Branding (TIER-05)

Already enforced by Phase 25: with no `branding`, the server hands `{kind:"locked"}`, never reads the saved columns, and refuses brand writes; saved logo columns are kept; the order form, rail print, bay and Shop fall back to ours. A GOOD shaper therefore gets exactly today's unbranded order form, which is D-10. Left to do: the YOUR BRAND lock and its words only.

### K. The pricing route

- Address `/pricing`, `app/pricing/page.tsx`, a server component:

```tsx
export async function generateMetadata(): Promise<Metadata> {
  const { entitlements } = await resolveEntitlements();
  return entitlements.live ? { title: "Shaper Assistant Pricing" } : {};
}
export default async function PricingPage() {
  const { entitlements } = await resolveEntitlements();
  if (!entitlements.live) notFound();   // off and interim: the same 404 as today
  ...
}
```

- It is rendered per request already (the root layout reads cookies). `notFound()` renders the app's `not-found.tsx` and adds `noindex` (Next `not-found.md`); there is no `loading.tsx`, so expect a 404 status [ASSUMED].
- `proxy.ts` runs `clerkMiddleware()` with no guard, so it is open to visitors. Add a case to `lib/auth/open-access.test.ts` (no `.protect`, no `redirect`; `notFound` is expected here).
- Use the Contact page's scroller shape (`<main className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">`), or the page will not scroll. End with `<SiteFooter>`.
- No sitemap or robots file exists, so none to update. Analytics counts the page automatically.
- **Footer:** `SiteFooter` has no `"use client"` and is used by server and client pages. Add a small client child `PricingFooterLink` that reads `useEntitlements().live` and renders before Terms. Outside a provider `live` is false, so `components/site-footer.test.ts` still passes. The footer is drawn on home, Shop, Contact, Terms, Privacy, not-found, error, SUMMARY and at the end of every design screen's controls.
- **Current plan:** mark "Your plan" when `signedIn && !unreadable` on the card matching `tier`. **Plan buttons:** FAIR "Start Designing" links to `/`; GOOD and EPIC show "Payment isn't open yet."

### L. Server refusals

- Error codes are `["bad", "signin", "tier", "cap", "busy", "unreadable", "fail"]` [VERIFIED: lib/pro-files/protocol.ts:63]; the body text for `tier` is "Your plan does not include this file." and `signin` "Sign in to make this file." [VERIFIED: lib/pro-files/headers.ts:93-101]. The page reads the code, and `proFileLine` shows the screen's own `locked` words. Leave the server and its bodies unchanged.
- Change only the words handed in: `locked: ent.live ? <tier wording> : <today's constant>` at `three-d-screen.tsx:422` and `:660`, and `export-preview-dialog.tsx:529`. When live, a padlocked button never calls the server, so these show only after a lapse mid-visit.
- `components/3d/brd-refusal-words.test.ts` pins `locked: THREE_D_COPY.exportBrdLocked` by source; update it if the expression changes.

### M. Stripe names

- Change the two `name` fields, today `"Low tier"` and `"High tier"` [VERIFIED: lib/billing/stripe-catalog.ts:52-53], to `` `Shaper Assistant Plan: ${TIER_NAMES.low}` `` and `high`.
- `planCatalogue` emits `update-product` with only the name, and `scripts/stripe-catalog.ts` renames with `products.update`; a second run prints "nothing to change". `--check` first reports `differs: product shaper_low needs its name set to "..."`. Ids, prices and lookup keys are untouched. Portal setups are unaffected (they list ids; headline "Shaper Assistant").
- Founder's step, test mode: `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts`, then `--check`. Live mode is Phase 32. Agents do not run it.
- Tests that pin the old names: `stripe-catalog.test.ts:36-37,410-411,578,601,608,754-761`; labels in `test-checkout.ts` and `test-checkout.test.ts:108,119,130,141` (rename to GOOD/EPIC from `TIER_NAMES`).
- Bank statement: "Shaper Assistant Plan: GOOD" is 27 characters and cannot be the 22-character statement line, but nothing in `lib/`, `scripts/`, `app/` or `components/` sets a statement descriptor (grep, no hits). The statement line comes from the Stripe account's own settings [ASSUMED].

### N. The dev picker

`components/tier-picker.tsx:43-45` holds the labels; take them from `TIER_NAMES` (FAIR, GOOD, EPIC). Update `CHOICE_LABELS` in `e2e/tier-picker.spec.ts`. A visitor with the switch on is already reachable: sign out and pick a tier view (`live` true, `signedIn` false). Picked GOOD while signed out shows GOOD's locks and still asks for an account at Print, which matches real life (a signed-out person has no plan).

### O. Tests

See Validation Architecture.

### P. Phone

- **Padlock badge:** an absolute 19-dot accent circle at the button's bottom-right, `pointer-events-none`, `aria-hidden`, so nothing moves when it appears. The photo dot sits top-right, so they never collide. The Camera keeps its `CAMERA_TOUCH_BOX` (5 dots each side, 10 below, never above).
- **Text buttons:** a 16-dot `LockIcon` inline before the label. 3D's buttons are full width. The export dialog footer stacks on a narrow screen. The `.brd` dialog footer already wraps (`flex-wrap`). Check at 360 and 430 wide and on a held-sideways phone.
- **Lock window:** `max-h-[85dvh] overflow-y-auto` like the other dialogs, so it scrolls on a 340-dot-tall sideways screen. Buttons 44 dots on `coarse`.
- **No shift:** the tier is in the handoff at first paint, so nothing appears late.
- The board-lock mark and the rack's "Board locked" row also use a padlock (`rack-card-menu.tsx`). Keep the paid badge visually distinct (accent circle), and never use it for the board lock.

### Q. Contradictions found

1. **Free foot line vs two page titles** (D-10): measured overlap; settled in E.
2. **Save box line on the live site today:** under `interim` a signed-in shaper can make any board private, yet the save box says "Private boards are a premium feature." unless their record grants high, because it asks `private-by-default` (`board-name-prompt.tsx:68`, `reader.ts:130-139`). Phase 27 must not change interim; see Open Question 3.
3. **Save box line with the switch on:** the same question would tell a GOOD shaper private boards are premium. Ask `private-boards` too in the `live` branch.
4. **Legal text vs the table:** privacy says "on a paid plan a board is private by default" and the logo shows in the Shop "while you're on a paid plan"; terms say the same about private. The table gives both to EPIC only (GOOD's new boards are public, D-16). See Open Question 2.
5. **Mock-up's two buttons vs one Clerk card:** G.
6. **D-06 "stays in its place":** a FAIR shaper's rack has no private control today, so there is nothing to padlock. Open Question 1.
7. **D-12 says "Print":** Download PDF and Save PDF must follow it too, or it is walked around. Settled: they do.
8. **"The `.brd` preview" means two things:** Print Overview and Open as a Board are in `brd-fit-dialog` (Open a board file). 3D's export preview has only Save .brd File, and its lock is on the Export button (the server will not make the file for FAIR).
9. **Stale comments:** `tier-table.ts:33` still says "the rail and bottom printouts" (D-09 narrows it); `photo-guide-button.tsx` header says "Free for everyone" (Phase 23 D-14, superseded by TIER-04). Fix both in passing.
10. **Sketch 029 types `24"`:** follow the shaper's system (C).

### R. Words (first drafts for the founder to mark up)

Every row shows only with the switch on. Off and interim keep today's words.

| Screen | Who, when | Proposed words | Today's words |
|---|---|---|---|
| Lock window buttons | anyone locked | See Plans / Not Now | none |
| Lock window, extra line | visitor | Already have a plan? Sign in | none |
| Camera | visitor, FAIR | Title "Trace a Photo comes with GOOD". "Puts a photo of a board behind your outline so you can trace its template. GOOD is $6 a month or $48 a year." | none |
| Full Sized Template print | visitor, FAIR | "Full Sized Template comes with GOOD". "Prints your outline at true size, ready to trace onto foam. ..." | none |
| Paper Saver print | visitor, FAIR | "Paper Saver comes with GOOD". "Prints your outline at true size on fewer pages. ..." | none |
| RAILS full-size print | visitor, FAIR | "Full-Size Rail comes with GOOD". "Prints your rail cross-sections at true size. ..." | none |
| Export .brd File | visitor, FAIR | "Export .brd File comes with GOOD". "Saves your board for AkuShaper and Shape3D. ..." | none |
| Open as a Board | visitor, FAIR | "Open as a Board comes with GOOD". "Opens a .brd file as a board you can edit. ..." | none |
| One Long Sheet | below EPIC | "One Long Sheet comes with EPIC". "Saves your half template as one page for a 24\" roll. EPIC is $15 a month or $120 a year." (width follows Metric) | card: "One long sheet for a plotter is a premium feature." |
| STEP | below EPIC | "STEP File comes with EPIC". "Saves your board as a solid for CAD programs. ..." | "CAD files are a premium feature." (line not drawn when on) |
| 3D .dxf | below EPIC | "3D .dxf File comes with EPIC". "Saves your board as a 3D surface for cutting software. ..." | same |
| YOUR BRAND | below EPIC | Line "Your logo on order forms, in the 3D bay and in the Shop comes with EPIC." with a padlocked button "Add Your Logo" | "Put your own logo and contact details on the order form and on the 3D bay's walls. Branding is a premium feature." |
| Rack menu (if approved) | FAIR, public board | "Make Private" with padlock. Window "Private boards come with GOOD". "Keeps a board out of the Community Board Shop. ..." | no row |
| Save box | FAIR | "Saved boards join the Community Board Shop. Private boards come with GOOD." | "... Private boards are a premium feature." |
| Save box | GOOD | "Saved boards join the Community Board Shop. You can make one private from your rack." | same |
| Hover note / spoken name | locked controls | "Photo: GOOD" / "Photo Guide, GOOD" (same shape for each control) | control's own name |
| Server refusal after a lapse | lapsed mid-visit | ".brd files come with GOOD." / "STEP and 3D .dxf files come with EPIC." / "The One Long Sheet comes with EPIC." | the three "premium" lines |
| Visitor print window | visitor | "Printing is free with an account". "It takes a minute, and your board stays as it is." Sign In / Sign Up | prints at once |
| Order form foot | visitor, FAIR | "Designed with Shaper Assistant · www.ShaperAssistant.com · Page 1 of 2" | "www.ShaperAssistant.com · Page 1 of 2" |
| Two bottom sheets' foot title | visitor, FAIR | "LAYOUT MARKS", "READING THE TABLES" | "BOTTOM CONTOURS · LAYOUT MARKS", "... · READING THE TABLES" |
| Footer | everyone | Pricing | Terms, Privacy only |
| Dev picker | founder | FAIR, GOOD, EPIC | Free, Low tier, High tier |
| Stripe receipts | paying shaper | Shaper Assistant Plan: GOOD / Shaper Assistant Plan: EPIC | Low tier / High tier |
| Pricing tab title | everyone | Shaper Assistant Pricing | none |
| Pricing headline and lead | everyone | "Design free. Pay when you cut." / "Every design screen is free on every plan. The paid plans add the true-size printing and the files." | none |
| Pricing switch and tax | everyone | Monthly / Yearly "save a third"; "Prices in US dollars. Tax is added at checkout where it applies." | none |
| FAIR card | everyone | "Free". "Design any board, start to finish." Every design screen, every GUIDE and the 3D view; Every maker's blanks and every fin model; 3 saved boards, shown in the Shop; Overview Sheet and order form, with our small line. "Start Designing", "No card needed" | none |
| GOOD card | everyone | "$6" a month, "or $48 a year" (yearly: "$48", "$4 a month, paid once a year"). "For the few boards a year you cut yourself." Everything in FAIR, plus: Full Sized Template and Paper Saver; 25 saved boards, 5 of them private; Trace a template from a photo; Export .brd files, and open one as a board; Order form without our line. "Choose GOOD" | none |
| EPIC card | everyone | "$15" a month, "or $120 a year" (yearly: "$120", "$10 a month, paid once a year"). "For shapers with customers, a plotter or a CNC cutter." Everything in GOOD, plus: STEP and 3D .dxf files; One Long Sheet for a 24" plotter; Your logo on order forms, in the 3D bay and in the Shop; 100 saved boards, private from the start. "Choose EPIC" | none |
| Promises | everyone | "Cancel any time": "You keep your plan to the end of the time you've paid for." "Your boards stay yours": "Dropping a plan never deletes, hides or makes public a board." "One board this year?": "Take one month, print your template, then go back to FAIR." | none |
| Table | everyone | "Everything, side by side"; groups Designing, Saved boards, Printing, Files, Your brand, with the rows in C | none |
| Plan buttons | before Phase 29 | "Payment isn't open yet." | none |
| Current plan mark | signed in | "Your plan" | none |

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---------|-------------|-------------|-----|
| Stacked windows | a portal or z-index of your own | nested Base UI `Dialog` | focus trap, Escape and backdrop order are handled |
| Sign in / sign up | a second form or `<SignUp>` | `SignInDialog` | the footer link broke production once |
| Tier checks | `tier === "low"` comparisons | `has(id)` through `lockOf` | moving a feature must move every screen |
| Visitor detection | cookies, storage or Clerk polling | `signedIn` on the handoff | one answer, at first paint, testable |
| Prices and names in copy | typed "$6", "GOOD" | `TIER_NAMES`, `TIER_PRICE_CENTS`, one formatter | D-02 |
| Widths in words | typed inches | `formatMark(..., system)` | Metric |

## Common Pitfalls

1. **Gating on `!has()` alone.** Off and interim then change (the CAD buttons would gain padlocks on the live site). Always go through `lockOf`.
2. **Unreadable record.** Without the `unreadable` branch a paying shaper sees padlocks during a database hiccup.
3. **Padlock but `aria-disabled` kept.** D-06 says pressable: in the `padlock` branch drop `aria-disabled`, `pointer-events-none`, `opacity-50` and the old `aria-describedby`.
4. **Long sheet still unpickable.** `pickArtifact`, `longSheetPicked` and the reset at `:338-349` key on `proFiles`; key them on the `"today"` branch instead, and guard `handleDownloadLongSheet`.
5. **Print tab opened before the check.** Leaves an empty tab on a phone.
6. **Global lock window over an open dialog.** Two sibling modal dialogs fight over focus and Escape.
7. **Founders' prices in the browser.** Importing `PRICES` into client code ships them.
8. **Route 404 but title leaks.** Gate `generateMetadata` too.
9. **Rewriting pinned source lines** fails `entitlements-provider-source`, `pro-files-source`, `board-lock-scope` and `brd-refusal-words` tests.
10. **Testing "signed in" through Clerk.** Use `tierView` plus `brandStandIn`; never wait on `useUser` in the suite.
11. **Name collision:** `premium`/`proFiles` local names are asserted; do not add them to the context type.

## Code Examples

```ts
// order-form-page-2.ts, inside pageMarkItems (sketch of the change; existing names from the file)
const creditText = credit === "made" ? PAGE_MARK_CREDIT : credit === "designed" ? PAGE_MARK_DESIGNED : null;
// drawn exactly as today's credit item: x: addressX - spaceWidth, align: "right", part: "page-mark-credit"
```

```tsx
// an opener (the shape for every text button)
const ent = useEntitlements();
const lock = lockOf(ent, "brd-open");
<Button onClick={lock === "padlock" ? () => setAsking("brd-open") : onOpenBoard}
        aria-label={lock === "padlock" ? `Open as a Board, ${TIER_NAMES[FEATURES["brd-open"]]}` : undefined}>
  {lock === "padlock" && <LockIcon aria-hidden />}
  Open as a Board
</Button>
{asking && <PlanLockDialog feature={asking} open onOpenChange={() => setAsking(null)} />}
```

## State of the Art

| Old | Current in this repo | Impact |
|-----|----------------------|--------|
| Greyed card, "premium feature" line | padlock, pressable, window | only when `live` |
| Stand-in names "Low tier" / "High tier" | GOOD / EPIC | picker, catalogue, test labels |
| Phase 23 D-14 "photo free for everyone" | `photo-trace` on GOOD | comment and lock |

## Suggested plan split (no two parallel plans share a file)

| Plan | Wave | Owns |
|------|------|------|
| 27-01 Foundation: names, prices, lock rule, page-only list, `signedIn` | 1 | `tier-table.ts`, `lock.ts`, `enforcement.ts`, `reader.ts`, `entitlements-server.ts`, `entitlements-provider.tsx`, `lib/pricing/price-text.ts`, `stripe-catalog.ts`, `stripe-isolation.test.ts`, `test-checkout.ts`, `tier-picker.tsx`, their tests, `e2e/tier-picker.spec.ts` |
| 27-02 Lock window, print window, padlock | 2 | `components/locks/**` |
| 27-03 Pricing page and footer link | 2 | `app/pricing/**`, `components/pricing/**`, `lib/pricing/pricing-model.ts`, `components/site-footer.tsx` (+test), `lib/auth/open-access.test.ts`, `e2e/pricing.spec.ts`, `e2e/prod/pricing.spec.ts` |
| 27-04 Order form foot | 2 | `components/print-sheets/**`, `components/summary/use-order-form-sheet-input.ts` |
| 27-05 Print gates | 3 | `export-preview-dialog.tsx`, `view-full-sized-dialog.tsx`, `order-form-pages.tsx`, `brd-fit-dialog.tsx`, `e2e/locks-print.spec.ts` |
| 27-06 Camera and 3D gates | 3 | `photo-guide-button.tsx`, `outline-editor.tsx`, `photo-chip.tsx`, `three-d-controls.tsx`, `three-d-screen.tsx`, `three-d-copy.ts`, `brd-refusal-words.test.ts`, `e2e/locks-design.spec.ts` |
| 27-07 Account gates and words | 3 | `your-brand.tsx` and copy, `rack-config.ts`, `rack-card-menu.tsx`, `board-rack.tsx`, `board-name-prompt.tsx`, `lib/shop/shop-copy.ts`, `e2e/locks-account.spec.ts` |
| 27-08 Proof and look | 4 | gate-scan half of `enforcement.test.ts`, `e2e/locks-never-strip.spec.ts`, phone sizes, founder's walk list |

The shared lock window imports nothing from the design store or the photo store. Parallel executors need their own worktree and `PW_PORT`.

## Edge Coverage (for the SPEC)

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Switch off / interim | all | covered | `lockOf` never `padlock`; exhaustive unit test plus unchanged suite |
| Preview deployment | all | covered | `switchMode` forces off |
| Unreadable record | TIER-03, TIER-04, BILL-07 | covered | treated as open for drawing; server still refuses writes |
| Visitor vs free account | TIER-03 | covered | `signedIn` on the handoff; paid lock is checked before the account rule |
| Sign-in while a window is open | BILL-07 | covered | `router.refresh` updates the handoff, window closes, no auto print |
| Sign-out or lapse mid-visit | TIER-04, TIER-05 | covered | photo kept on screen; server refusal shows tier wording; brand falls back |
| Window opened from inside a window | BILL-07 | covered | nested in the opener's React tree; browser test on export, rail, `.brd` dialogs |
| Window opened from a menu | BILL-07 | covered | dialog rendered outside the menu |
| Offline / Home Screen app | BILL-07, TIER-03 | covered | state arrives with the page; See Plans offline fails like any navigation |
| Locked board (board lock) | BILL-07 | covered | paid-lock buttons are `data-lock-exempt` |
| Metric | BILL-01, TIER-05 | covered | widths through `formatMark`; foot unaffected |
| Phone 360-430, held sideways | BILL-07, BILL-01 | covered | absolute badge, scrolling dialog, cards stack at 760 and table shrinks (mock-up) |
| Longest page titles, page 9 of 9 | TIER-03 | covered | title fit rule with a no-overlap test |
| Both CAD features moved apart | BILL-07 | covered | row and locks test one tier or split; recommend a lock per button |
| Feature moved in the table | BILL-01 | covered | model built from a table argument; test moves one |
| `/pricing` while not live | BILL-01 | covered | `notFound()`, metadata gated, e2e and prod spec |
| Empty state: visitor with no board | TIER-03 | covered | locks do not depend on a board |
| Saved board with channels, wings, brand, private flag | SRV-03 | covered | no lock writes to the board; never-strip test |
| Saved-board limits | TIER-01 | dismissed | Phase 28 |
| Real payment on Choose buttons | BILL-01 | dismissed | Phase 29 |

## Prohibitions (for the SPEC)

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| Must not change any screen, printout or word with the switch off or at interim | all | covered | unit matrix, unchanged e2e, golden |
| Must not change or remove any value on a board because a feature is locked | SRV-03 | covered | lock modules import no store setters (source test); e2e compares the stored open board before and after |
| Must not drop a traced photo from lock code | SRV-03, TIER-04 | covered | `lib/photo-isolation.test.ts` |
| Must not lock the app's own board file, the `.brd` preview, Export my designs or account deletion | TIER-06 | covered | e2e as FAIR with the switch on |
| Must not lock any design screen, Advanced menu, fin model, GUIDE or 3D view | TIER-02 | covered | the table has no such id; e2e walk as FAIR |
| Must not tell a shaper whose record could not be read that they lack a plan | BILL-07 | covered | unit test on `lockOf` |
| Must not send the shaper to the pricing page directly from a locked control | BILL-07 | covered | e2e: press opens the window, URL unchanged |
| Must not grey a locked control or block its press when the switch is on | BILL-07 | covered | e2e asserts no `aria-disabled` |
| Must not show the Pricing link or page when not live | BILL-01 | covered | e2e and `e2e/prod` |
| Must not put the founders' prices in the page | BILL-01 | covered | test that no client file imports `PRICES` |
| Must not write a tier name in lower or mixed case | TIER-01 | covered | names are the stored capitals; test on copy files |
| Must not run the catalogue script or touch Stripe from an agent or the app | TIER-01 | covered | founder's step |

## Open Questions (RESOLVED)

**Rulings, 2026-12-25:** 1 → yes, padlocked (the founder; 27-CONTEXT D-13). 2 → the tier table is right, the legal pages are reworded in Phase 31. 3 → leave the live site's line until charging starts (the founder; D-14). 4 → no price promise until Phase 31 (D-18). The live site is at `interim` (set by the founder 2026-12-24).

1. **A FAIR shaper has no "make private" button today, so there is nothing to put a padlock on. Add one?**
   Recommend yes: a "Make Private" row with a padlock in the board's menu on the rack. The shaper sees it at the moment they want privacy, and pressing it says it comes with GOOD.
2. **The Privacy and Terms pages say every paid plan starts your boards private and shows your logo in the Shop. The tier table gives both to EPIC only. Which is right?**
   Recommend the table (your D-16 ruling), with the two legal sentences reworded in Phase 31 before anyone is charged.
3. **On the live site today, the save box tells signed-in shapers "Private boards are a premium feature", though for now they can make boards private.** (The live site being at `interim` is from session notes, not checked.)
   Recommend a small quick task now: during this free period the line reads only "Saved boards join the Community Board Shop."
4. **Should the pricing page also promise that your price holds until your next renewal, with 30 days' notice (60 for yearly)?** The research file suggests it; the mock-up does not have it.
   Recommend leaving it off until Phase 31 writes the terms, so the page never promises more than the terms.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | Clerk's one card can be opened on its create-account step | G | Sign Up and Sign In open the same view; founder sees it at the look |
| A2 | `notFound()` here answers with status 404 | K | e2e asserts the not-found screen instead of the status |
| A3 | Nested lock windows behave on real iPhone Safari (focus, scroll) | G, P | verify in e2e and by the founder's phone |
| A4 | The bank statement line is a Stripe account setting | M | founder checks the dashboard in Phase 32 |
| A5 | A redirecting sign-up returns to the same page | H | shaper lands on home; board still kept |
| A6 | The live site runs at `interim` (session notes) | Q | Open Question 3 changes urgency |

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node / npm | tests | yes | 24.19.0 / 11.17.0 | none |
| Installed packages | build and tests | yes | see Standard Stack | none |
| Playwright browsers | e2e | assumed (suite used in Phase 26) | 1.63 | `npx playwright install chromium webkit` |
| Stripe test key | renaming products | founder only | - | code and tests land without it |

No missing dependency blocks planning.

## Validation Architecture

### Test framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.11 (node; `lib/**/*.test.ts`, `components/**/*.test.ts`) and Playwright 1.63 |
| Config | `vitest.config.ts`, `playwright.config.ts` (port 3100, switch `"0"`, picker `"1"`), `playwright.prod.config.ts` (port 3107) |
| Quick run | `npx vitest run lib/entitlements lib/pricing lib/billing components/locks components/print-sheets` |
| Full suite | `npm test`, `npm run lint`, `npx --no-install tsc --noEmit`, then scoped e2e and `npm run test:e2e:prod` |

Switch-on browser tests use `tierView(page, "free"|"low"|"high")` (visitor) plus `brandStandIn(page, ...)` for a signed-in shaper. Never change the config's `"0"`. A second dev server cannot start in a checkout that already has `next dev` running; set `PW_PORT` and use a worktree.

Regression set, unchanged under switch off: `e2e/long-sheet.spec.ts`, `pro-files.spec.ts`, `interim.spec.ts`, `site-footer.spec.ts`, `summary-print-pdf.spec.ts`, `rails-full-size-print.spec.ts`, `three-d-export.spec.ts`, `brd-fit-preview.spec.ts`, the `photo-*` specs, `phone-dialogs.spec.ts`, `tier-picker.spec.ts` (labels updated), `e2e/prod/`.

### Requirement to test map
| Req | Behaviour | Type | Command | File exists |
|-----|-----------|------|---------|-------------|
| TIER-01 | names once, capitals, catalogue agrees | unit | `npx vitest run lib/entitlements lib/billing` | partly; new cases |
| TIER-02 | FAIR walks every screen with no padlock but the Camera | e2e | `npx playwright test e2e/locks-design.spec.ts --project=desktop --project=iphone` | no, Wave 0 |
| TIER-03 | foot line, no overlap, golden unchanged, visitor window | unit + e2e | `npx vitest run components/print-sheets`; `e2e/locks-print.spec.ts` | golden yes; rest new |
| TIER-04 | GOOD opens, FAIR locked on each control | unit + e2e | `e2e/locks-*.spec.ts` | new |
| TIER-05 | EPIC's files and brand; GOOD's plain sheet | unit + e2e | `lib/pro-files/tier-matrix.test.ts`, `e2e/locks-design.spec.ts` | matrix yes |
| TIER-06 | board file and preview never locked | e2e | `e2e/locks-account.spec.ts` | new |
| SRV-03 | list complete, gates present, board unchanged | unit + e2e | `npx vitest run lib/entitlements/enforcement.test.ts`; `e2e/locks-never-strip.spec.ts` | new |
| BILL-01 | page, switch, 404 when not live | unit + e2e | `lib/pricing/*.test.ts`, `e2e/pricing.spec.ts`, `e2e/prod/pricing.spec.ts` | new |
| BILL-07 | window names the tier, See Plans, hover, spoken name | e2e | `e2e/locks-*.spec.ts` | new |

### Sampling rate
- Per task: the quick run. Per wave: `npm test` plus the wave's specs and the touched regression specs. Phase gate: full `npm test`, lint, typecheck, the regression set, `e2e/prod`, then the founder's look.

### Wave 0 gaps
- [ ] `lib/entitlements/lock.test.ts` (the off/interim matrix), `enforcement.test.ts`
- [ ] `lib/pricing/pricing-model.test.ts`, `price-text.test.ts`
- [ ] `e2e/pricing.spec.ts`, `e2e/prod/pricing.spec.ts`, `e2e/locks-*.spec.ts`
- [ ] a small e2e helper that sets "signed-in FAIR/GOOD/EPIC" (tier view plus brand stand-in)

## Security Domain

### Applicable ASVS categories
| Category | Applies | Control |
|----------|---------|---------|
| V2 Authentication | no change | Clerk |
| V3 Session | no change | Clerk |
| V4 Access control | yes | server checks unchanged; page-only locks are not a security boundary (listed and accepted) |
| V5 Input validation | no new input | the billing switch is local state |
| V6 Cryptography | no | none |

### Threat patterns
| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Edited handoff unlocks page-only features | Tampering | accepted (SRV-03); server files still refuse |
| Picker cookie on the live site | Elevation | dead in production, proven by `e2e/prod/tier-picker.spec.ts` |
| `signedIn` in the page | Information disclosure | a boolean, no id |
| Founders' prices in the bundle | Information disclosure | import names and normal prices only |
| Switch value readable in the browser | Information disclosure | no `NEXT_PUBLIC` twin (`switch-source.test.ts`) |

## Sources

### Primary (read or run this session)
- Entitlements: `lib/entitlements/{tier-table,reader}.ts`, `lib/entitlements-server.ts`, `components/entitlements-provider.tsx` and source tests
- Gates and copy: export preview, View Full Sized, order form pages, `.brd` fit dialog, 3D controls and screen, Camera, rack menu, save box, YOUR BRAND, footer, sign-in dialog
- Print: `components/print-sheets/*`, two scratch measurement scripts in `/private/tmp/claude-501/s/241440192481/scratchpad/r27/`
- Billing: `lib/billing/{stripe-catalog,portal-configs,stripe-isolation.test}.ts`, `scripts/stripe-catalog.ts`
- Docs in `node_modules`: Next `not-found.md`, `use-router.md`; Base UI dialog source; Clerk `ClerkProvider.js`
- Planning: 27-CONTEXT, 27-SPEC, sketch 029, 25-CONTEXT, 26-CONTEXT, FEATURES.md §3, §5, §7, REQUIREMENTS.md, ROADMAP.md

### Not verified
No test, build, dev server or browser run was made. No web search was needed.

## Metadata

**Confidence:** Standard stack HIGH (nothing new). Architecture HIGH. Pitfalls HIGH for source-test and switch traps, MEDIUM for phone and nested-dialog behaviour.

**Research date:** 2026-12-25. **Valid until:** about 30 days, or until these files change.
