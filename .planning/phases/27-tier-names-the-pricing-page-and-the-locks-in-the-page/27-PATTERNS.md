# Phase 27: Tier Names, the Pricing Page and the Locks in the Page - Pattern Map

**Mapped:** 2026-12-25
**Scope:** files named in 27-CONTEXT.md and 27-RESEARCH.md (line numbers read this session unless marked "about")
All paths are relative to `/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int`.

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `lib/entitlements/lock.ts` (+test) | utility | transform | `lib/entitlements/tier-table.ts` (`tierHas`) | role |
| `lib/entitlements/enforcement.ts` (+test) | config | transform | `TODAY_PRO_FEATURES` in `tier-table.ts`; `switch-source.test.ts` for the scan | role |
| `lib/pricing/price-text.ts` (+test) | utility | transform | `lib/shop/paging.ts` (pure, imports nothing) | role |
| `lib/pricing/pricing-model.ts` (+test) | service | transform | `lib/entitlements/tier-table.ts` + `components/setup/rack-config.ts` | partial |
| `components/locks/plan-lock-dialog.tsx` | component | request-response | `components/auth/sign-in-dialog.tsx` | role |
| `components/locks/print-account-dialog.tsx` | component | request-response | same, plus `components/setup/replace-board-dialog.tsx` | role |
| `components/locks/padlock.tsx` | component | transform | `PhotoDot` in `photo-guide-button.tsx`; `components/noted-mark.tsx` | exact |
| `components/locks/use-lock.ts` | hook | transform | `useEntitlements` in `entitlements-provider.tsx` | role |
| `components/locks/locks-copy.ts`, `components/pricing/pricing-copy.ts` (+test) | config | transform | `components/brand/your-brand-copy.ts`, `components/pro-files/pro-file-copy.ts` | exact |
| `app/pricing/page.tsx` | route | request-response | `app/contact/page.tsx`; `app/terms/page.tsx` (`generateMetadata`) | exact |
| `components/pricing/` page view | component | request-response | `app/contact/page.tsx` body | partial |
| `components/pricing/` billing switch | component | event-driven | `components/tier-picker.tsx` button group | role |
| `PricingFooterLink` (child of the footer) | component | request-response | `components/site-footer.tsx` | exact |
| `e2e/pricing.spec.ts`, `e2e/locks-*.spec.ts` | test | request-response | `e2e/interim.spec.ts` | exact |
| `e2e/prod/pricing.spec.ts` | test | request-response | `e2e/prod/long-sheet-locked.spec.ts` | exact |
| e2e helper for a signed-in FAIR/GOOD/EPIC | utility | request-response | `e2e/helpers/tier.ts`, `e2e/helpers/brand.ts` | exact |

### Modified files (each is its own analog; see the gate sites below)

| Files | Role | Data flow |
|---|---|---|
| `lib/entitlements/tier-table.ts`, `reader.ts`, `lib/entitlements-server.ts`, `components/entitlements-provider.tsx` | config / provider | request-response |
| `lib/billing/stripe-catalog.ts`, `stripe-isolation.test.ts`, `test-checkout.ts` (+tests), `components/tier-picker.tsx`, `e2e/tier-picker.spec.ts` | config / component | batch |
| `components/print-sheets/order-form-page-2.ts` (and its input type, words, four callers), `components/summary/use-order-form-sheet-input.ts` | utility / hook | transform |
| `components/template/export-preview-dialog.tsx`, `rails/view-full-sized-dialog.tsx`, `summary/order-form-pages.tsx`, `setup/brd-fit-dialog.tsx` | component | file-I/O |
| `components/outline/photo-guide-button.tsx`, `outline-editor.tsx`, `photo-chip.tsx`, `3d/three-d-controls.tsx`, `3d/three-d-screen.tsx`, `3d/three-d-copy.ts`, `brd-refusal-words.test.ts` | component | event-driven |
| `components/brand/your-brand.tsx` (+copy), `setup/rack-config.ts` (+test), `rack-card-menu.tsx`, `board-rack.tsx`, `board-name-prompt.tsx`, `lib/shop/shop-copy.ts` | component | CRUD |
| `components/site-footer.tsx` (+test), `lib/auth/open-access.test.ts` | component / test | request-response |

## Pattern Assignments

### `lib/entitlements/lock.ts`, `enforcement.ts`, `tier-table.ts` additions

**Analog:** `lib/entitlements/tier-table.ts`. Plain `as const satisfies`, header comment in plain English, no imports (`purity.test.ts`).

```ts
export const FEATURES = {
  "private-boards": "low",
  ...
} as const satisfies Record<string, TierId>;
export type FeatureId = keyof typeof FEATURES;
export const FEATURE_IDS = Object.keys(FEATURES) as FeatureId[];

export function tierHas(tier: TierId, feature: FeatureId): boolean {
```

Add `TIER_NAMES` and `TIER_PRICE_CENTS` in the same shape (`Record<TierId, …>`). The `TierId` comment ("stand-ins until Phase 27") needs updating, and the `full-size-printing` comment says "rail and bottom printouts" (now RAILS' full-size rail only). `lock.ts` is in RESEARCH section B.

**Test matrix analog:** `lib/entitlements/reader.test.ts`; the answers to enumerate are `todayAnswer`, `interimAnswer`, `tieredAnswer` (`reader.ts` 93-139). `interimAnswer` has `live: false`.

**Source-scan test analog** (for `enforcement.test.ts`): `lib/entitlements/switch-source.test.ts` 34-60 (`REPO_ROOT`, `stripComments`, `read`, `code`, `SKIP_DIRS`). Its header rule: try each detector on an invented offender before trusting it.

### `signedIn` on the handoff

**Source:** `lib/entitlements-server.ts` 110-129 already computes it (`let signedIn = false; if (userId) { signedIn = true; …` and the brand stand-in branch). Carry it through `EntitlementsHandoff`.

**Provider** (`components/entitlements-provider.tsx` 25-68): add the field to `EntitlementsValue`, to `FREE_TODAY` (`signedIn: false`) and to the `useMemo` object. Do not add `premium` or `proFiles` names (asserted by `entitlements-provider-source.test.ts`).

### `components/locks/plan-lock-dialog.tsx` and `print-account-dialog.tsx`

**Analog:** `components/auth/sign-in-dialog.tsx` 44-81

```tsx
"use client";
import { SignIn, useUser } from "@clerk/nextjs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function SignInDialog({ open, onOpenChange, title = "Sign in to save your boards" }: SignInDialogProps) {
  useEffect(() => {
    if (open && isSignedIn) onOpenChange(false);
  }, [open, isSignedIn, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100vh-4rem)] overflow-y-auto border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-surf-ink">{title}</DialogTitle>
```

Reuse it as is (pass `title`) for Sign In and Sign Up (D-19). Do not add a `<SignUp>` (its header, lines 14-20). The new windows use the same `open` / `onOpenChange` props and `max-h-[85dvh] overflow-y-auto … sm:max-w-sm` (export dialog). The `signedIn` to close on is the handoff's (tests cannot wait on `useUser`).

**Placement:** render each window inside the `DialogContent` of the dialog that opened it, or beside the button. Never one global window.

**Menu case:** `components/design/phone-menu.tsx` about 127-139. Set state and close the menu; the dialog sits after `</Menu.Root>`:

```tsx
                onSignIn={() => {
                  setMenuOpen(false);
                  setSignInOpen(true);
                }}
…
    </Menu.Root>
    <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
```

### `components/locks/padlock.tsx` (badge, inline icon, hover note)

**Badge analog:** `components/outline/photo-guide-button.tsx` about 182-193

```tsx
<span data-photo-dot aria-hidden
  className="pointer-events-none absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-surf-ground bg-surf-accent-ink" />
```

The padlock is a 19-dot accent circle at bottom-right (the photo dot holds top-right).

**Icon:** `import { LockIcon } from "lucide-react";` with `<LockIcon aria-hidden className="size-3.5" />` (`components/design/save-button.tsx` 30, 223). That and the rack use it for the board lock, so keep the paid badge visually distinct.

**Hover note analog:** `components/noted-mark.tsx` 48-72: `Tooltip disableHoverablePopup`, `TooltipTrigger … delay={150} closeDelay={0} title=""`, `TooltipContent … aria-hidden className="pointer-events-none select-none"`. `NotedMark` renders a span with `role="img"`; a locked button needs the tooltip around the button itself.

### `app/pricing/page.tsx`

**Analog:** `app/contact/page.tsx` 28-53

```tsx
<main data-contact-page className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">
  <div className="mx-auto max-w-xl px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6 max-shell:pb-8">
    <h1 className="text-3xl max-shell:text-xl leading-[1.2] font-display text-surf-ink uppercase tracking-architectural font-extrabold">
  …
  <div className={PAGE_FOOTER_FRAME}>
    <SiteFooter className="mt-0" />
  </div>
</main>
```

For a wider page copy `app/shop/page.tsx` (`max-w-[100rem]`, its own `FOOTER_FRAME`, and the `[@media(max-height:500px)]` paddings). Title: `export async function generateMetadata(): Promise<Metadata>` (`app/terms/page.tsx` 9). Gate both metadata and page on `entitlements.live` from `resolveEntitlements()`, with `notFound()` (RESEARCH K).

**Open access:** add a `/pricing` case in `lib/auth/open-access.test.ts`.

### Billing switch

**Analog:** `components/tier-picker.tsx` 77-96: `role="group"` with `aria-label`, buttons with `aria-pressed`, `coarse:min-h-11`, active classes `border-surf-on-accent bg-surf-accent text-surf-on-accent`, idle `border-surf-line bg-surf-sidebar text-surf-ink`, plus `focus-ring-accent`.

### Footer link

**Analog:** `components/site-footer.tsx` 29-31 and 52-59

```tsx
const FOOTER_LINK = "relative text-surf-ink-muted underline-offset-4 hover:… coarse:after:h-11 …";
<span className="flex gap-x-3">
  <Link href={TERMS_ROUTE} className={FOOTER_LINK}>Terms</Link>
```

The footer has no `"use client"`, so `PricingFooterLink` is its own client file and `FOOTER_LINK` must be passed or shared. **Test:** `components/site-footer.test.ts` uses `renderToStaticMarkup(createElement(SiteFooter, {}))`; with no provider `live` is false.

### Copy files

**Analog:** `components/brand/your-brand-copy.ts` (`Object.freeze` nested object, a test holds each string) and `pro-file-copy.ts` 19-31 (`as const`, functions for numbers). Names and prices come from `TIER_NAMES` and the price formatter, never typed.

### Gate sites (today's code to keep as the `"today"` branch)

**3D CAD pair**, `three-d-controls.tsx` about 510-567:

```tsx
<Button type="button" variant="outline" data-lock-exempt data-three-d-step
  disabled={disabled(stepLine)}
  aria-disabled={locked ? "true" : undefined}
  aria-describedby={locked ? "three-d-cad-locked" : undefined}
  onClick={() => { if (!locked) onExportStep(); }}
  className="w-full whitespace-nowrap aria-disabled:pointer-events-none">
```

In the padlock branch drop `aria-disabled`, the `opacity-50` label, `aria-describedby` and the `exportCadLocked` line. One lock per button.

**Long sheet**, `export-preview-dialog.tsx`: reset at about 338-349 (`if (!proFiles && artifact === "long-sheet")`), guard `if (!proFiles) return;` in `handleDownloadLongSheet` and `handleSaveLongSheet`, `longSheetPicked`, and the card:

```tsx
aria-pressed={card.locked ? false : artifact === card.value}
aria-disabled={card.locked ? "true" : undefined}
onClick={() => pickArtifact(card.value, card.locked)}
className={cn(ARTIFACT_CARD_CLASS, card.locked && "pointer-events-none")}
```

**Print buttons** (check the lock first, then the account, both before `openPrintTab()`):
- `export-preview-dialog.tsx` `handlePrint`: `const tab = openPrintTab();`
- `order-form-pages.tsx` about 55-70: `const tab = openPrintTab(); setPreparing(true);`
- `view-full-sized-dialog.tsx` about 139: same shape
- `brd-fit-dialog.tsx` about 310-333: `data-brd-fit-print` / `onClick={handlePrint}`; `data-brd-fit-open` / `onClick={onOpenBoard}`

Every one of these buttons keeps `data-lock-exempt` (the board lock).

**Camera**, `photo-guide-button.tsx` about 197-213: `Popover` > `PopoverTrigger render={<ViewerToolbarButton label={PHOTO_GUIDE_COPY.button} … className={cn("relative …", CAMERA_TOUCH_BOX)}>`. Locked: a plain `ViewerToolbarButton` with no Popover. Second door: `outline-editor.tsx` about 378, `<PhotoChip photo={photoGuide.photo} onOpenMenu={() => photoGuide.setMenuOpen(true)} />`.

**Rack**, `rack-config.ts` about 58-78 (`rackShopRowOf` returns `"tick" | "one-way" | "unhide" | null`) and `rack-card-menu.tsx` about 165-181 (`Menu.Item … className={cn(ROW_CLASS, "text-surf-ink")}`; trailing icon `className="ml-auto size-4 text-surf-ink-muted"`). Add a locked row value and test it in `rack-config.test.ts`.

**Save box**, `board-name-prompt.tsx` 68 and about 143-150: `const premium = useEntitlements().has("private-by-default");` then `{!premium && (<p data-save-box-shop-line …>{SHOP_COPY.saveBox.lead}<Link href="/privacy">…`.

**YOUR BRAND**, `your-brand.tsx` 34-55: the line is picked from `handoff.kind` (`premium` / `unreadable` / else `notPremium`); `data-brand-locked` marks it. Keep the `unreadable` line.

### Order form foot

**Analog:** `order-form-page-2.ts` about 156-215, `pageMarkItems(title, page, of, look, credit = false)`:

```ts
const addressX = right - tailWidth - spaceWidth - addressWidth;
…
...(credit ? [textItem({ x: addressX - spaceWidth, y: baseline, text: PAGE_MARK_CREDIT,
  sizePt: type.microPt, weight: 400, color: L.palette.inkMuted, align: "right", part: "page-mark-credit" })] : []),
```

`credit` becomes `"made" | "designed" | null`. Width checks use `textWidthMm` and `sheetContentBox`.

**Input hook:** `use-order-form-sheet-input.ts` 64-114: read context at the top, add the field inside the `useMemo` object and its dependency list (as `brand: activeBrand` is).

### Names in Stripe and the dev picker

`stripe-catalog.ts` 50-54 (`PRODUCTS`, `name: "Low tier"` / `"High tier"`) and 67-76 (`PRICES`, `cents: 600, 4800, 1500, 12000`). `stripe-isolation.test.ts` `PURE_BILLING_MODULES` and `pureModuleViolation` forbid any import outside that list, so allow the tier table there. `tier-picker.tsx` 43-45: `{ value: "free", label: "Free" }, { value: "low", label: "Low tier" }, { value: "high", label: "High tier" }`.

### Browser tests

**Analog:** `e2e/interim.spec.ts` 34-57 (`ANSWER_MS`, `SERVER = { timeout: 90_000 }`, `quietPage`, `keepShortboard`).

```ts
// e2e/helpers/tier.ts 15-19; brand.ts is the same shape with BRAND_STAND_IN_COOKIE
await page.context().addCookies([{ name: TIER_VIEW_COOKIE, value: choice, url: baseURL }]);
```

Signed-in shaper = `tierView` + `brandStandIn`; visitor = `tierView` alone. Call before the first `goto`.

**Prod:** `e2e/prod/long-sheet-locked.spec.ts` 20-57 (dismiss banners, set the dev cookie, prove it changes nothing, tap-until-open with `expect(async () => …).toPass`).

## Shared Patterns

| Pattern | Source | Apply to |
|---|---|---|
| `const ent = useEntitlements();` then `lockOf(ent, "<id>")`; never `tier === "low"` or bare `!has()` | `entitlements-provider.tsx` 70-73 | every gate |
| Buttons stay `data-lock-exempt` | 3D, `.brd`, order form, Camera buttons | every new or changed button there |
| Theme tokens `--surf-*`; `coarse:min-h-11`; `focus-ring-accent` | `tier-picker.tsx`, `site-footer.tsx` | pricing page, lock windows |
| Errors: `role="alert"` muted line; close the print tab on failure | `order-form-pages.tsx` about 62-68 | unchanged print paths |
| Server refusal words: hand a different `locked:` string to `proFileLine` | `pro-file-copy.ts` 52-69 | 3D screen, export dialog |

## Pinned Lines (do not rewrite)

`components/entitlements-provider-source.test.ts` about 156-180 pins the `const premium` lines in `board-rack.tsx` and `board-name-prompt.tsx`, `const proFiles = useEntitlements().has("long-sheet");`, and in `three-d-screen.tsx` `const entitlements = useEntitlements();` and the `step-export && dxf-export` pair. Also watch `pro-files-source`, `board-lock-scope`, `brd-refusal-words`, `photo-isolation` and `print-paths` tests. `phase19-free-sheet-golden.test.ts` stays unedited.

## No Analog Found

| File | Reason |
|---|---|
| The cards and feature table in `components/pricing/` | No comparison table or price card exists. Use sketch 029 (`.planning/sketches/029-pricing-page/`) and RESEARCH C, R. |

## Metadata

**Search scope:** `app/`, `components/`, `lib/entitlements`, `lib/billing`, `lib/shop`, `e2e/`
**Extraction date:** 2026-12-25
