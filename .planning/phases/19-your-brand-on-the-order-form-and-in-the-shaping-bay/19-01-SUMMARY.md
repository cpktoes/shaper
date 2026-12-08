---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 01
subsystem: order-form, premium, brand
status: complete
tags: [premium, brand, order-form, pdf, tracer]
requires: []
provides:
  - "lib/premium.ts: PREMIUM_PLAN, isPremiumClaims"
  - "lib/brand-preference.ts: BrandLayout, BRAND_LINE_KEYS, BrandLineKey, BrandLines, BRAND_LINE_MAX, EMPTY_BRAND_LINES, BrandLogo, StoredBrand, SheetBrand, BrandHandoff, BRAND_TOP_FROM_ASPECT, preselectedLayout, activeBrandOf, brandHandoffFor"
  - "lib/brand/brand-stand-in.ts: BRAND_STAND_IN_ENV, BRAND_STAND_IN_COOKIE, brandStandInEnabled, BRAND_STAND_IN_CHOICES, brandStandInChoice, SALT_LINE_LINES, KONTOES_LINES"
  - "lib/brand-server.ts: resolveBrandHandoff (sixth root-layout handoff)"
  - "components/brand-provider.tsx: BrandProvider, useBrand"
  - "components/print-sheets/order-form-brand.ts: logoBoxRect, brandBlockItems, BRAND_LINE_PARTS"
  - "components/print-sheets/sheet-pdf.ts: SHEET_PICTURES_FAILED"
  - "OrderFormSheetInput.brand; ORDER_FORM_LAYOUT.page1.brand"
  - "the free-sheet golden (components/print-sheets/__fixtures__/phase19-free-sheet-golden.json)"
affects: [19-02, 19-03, 19-04, 19-05, 19-06, 19-07]
tech-stack:
  added: []
  patterns:
    - "premium decided on the server from session claims, handed down as a locked/unreadable/premium handoff"
    - "dev-only env flag + cookie stand-in, literal process.env.NODE_ENV, proven dead by an e2e/prod spec"
    - "a page-by-page hash golden captured before any print-sheets edit, refusing to re-run afterwards"
key-files:
  created:
    - scripts/extract-phase19-free-sheet-golden.ts
    - components/print-sheets/__fixtures__/phase19-free-sheet-golden.json
    - components/print-sheets/phase19-free-sheet-golden.test.ts
    - lib/brand/__fixtures__/png-bytes.ts
    - lib/brand/__fixtures__/brand-fixture-logos.ts
    - scripts/make-brand-fixture-logos.ts
    - lib/brand/__fixtures__/logo-wide.png
    - lib/brand/__fixtures__/logo-square.png
    - lib/brand/__fixtures__/logo-tall.png
    - lib/brand/__fixtures__/logo-very-wide.png
    - lib/premium.ts
    - lib/premium.test.ts
    - lib/brand-preference.ts
    - lib/brand-preference.test.ts
    - lib/brand/brand-stand-in.ts
    - lib/brand/brand-stand-in.test.ts
    - lib/brand-server.ts
    - components/brand-provider.tsx
    - components/print-sheets/order-form-brand.ts
    - components/print-sheets/order-form-brand.test.ts
    - components/brand/brand-source.test.ts
    - e2e/helpers/brand.ts
    - e2e/brand-summary.spec.ts
    - e2e/prod/brand-stand-in.spec.ts
  modified:
    - app/layout.tsx
    - components/print-sheets/order-form-input.ts
    - components/print-sheets/__fixtures__/order-form-inputs.ts
    - components/summary/use-order-form-sheet-input.ts
    - components/print-sheets/order-form-layout.ts
    - components/print-sheets/order-form-page-1.ts
    - components/print-sheets/sheet-page.ts
    - components/print-sheets/sheet-images.ts
    - components/print-sheets/sheet-pdf.ts
    - components/print-sheets/sheet-pdf.test.ts
    - components/print-sheets/__fixtures__/sheet-images-from-disk.ts
    - playwright.config.ts
decisions:
  - "SHEET_PICTURES_FAILED lives in sheet-pdf.ts and sheet-images.ts imports it (sheet-images already imported sheet-pdf's types; sheet-fonts already imports its values)."
  - "order-form-brand.ts reads @/lib/brand-preference for types only (source rule d); the print order of the lines is its own BRAND_LINE_PARTS record, held equal to BRAND_LINE_KEYS by a test."
  - "The brand stand-in's choices name a fixture logo by key; lib/brand-server.ts reads the PNG from disk (process.cwd()-anchored) only on the stand-in path."
  - "The PDF picture is rendered with macOS Quick Look (qlmanage -t), which paints the paper white; sips leaves the paper outside the sheet see-through, which shows as black in an image viewer."
metrics:
  duration: "about 25 minutes of executor time to the checkpoint"
  completed: 2026-12-07
actuals:
  tokens: 19400
  tasks: 2
  commits: 8
---

# Phase 19 Plan 01: A premium shaper's logo and lines on page 1 of the order form (the tracer) Summary

One path, end to end: the server decides from the shaper's own sign-in whether they are premium (plan "pro"), hands
their brand down, and page 1 of the order form draws their logo and five lines inside today's logo box — on SUMMARY's
screen and in the printed PDF, with the logo's see-through background kept — while a free shaper's order form is proven
unchanged page by page against a record taken before the first edit.

## What changes for the founder

- **A premium shaper's order form now carries their own brand at the top of page 1.** Where the Shaper Assistant
  wordmark sits today, inside the same rounded box, page 1 prints the shaper's logo and up to five lines: their name in
  bold, then phone, two address lines and a contact line. A wide logo goes across the top with the lines centred under
  it; a square or tall logo sits at the left with the lines beside it. A line left empty takes no room — the next one
  moves up. With no lines at all, the logo fills the whole box.
- **Nothing changes for anyone else.** A signed-out visitor, a free shaper, or a premium shaper who has not uploaded a
  logo gets exactly today's order form. This is proven: every page of eight boards (the six the order-form tests use,
  plus a board that prints every sheet, in Imperial and Metric) was fingerprinted before any order-form code changed,
  and a test checks every one still matches.
- **Who is premium is decided only on the server.** You mark an account premium in Clerk with `{"plan": "pro"}`; the
  browser is never trusted to say so. A free page is never sent anyone's brand.
- **Nobody can see a brand on the live site yet.** There is no place to upload a logo until plans 19-02 to 19-07; a real
  premium account reads as "brand could not be read" until 19-02 adds where the brand is stored. The browser tests play
  a premium shaper through a test-only switch that is switched off in a real build — a production-build test proves it.
- **Page 2's strip and the page mark still show today's wordmark and address**; they change in plan 19-03.

## The inline logo's cost (Task 2, measured)

Measured on this plan's dev server (port 3101, webpack) with a scratch Playwright script, archived in
`pictures/19-01-pictures-source.tar.gz`:

| What | Bytes |
|------|-------|
| `/design/outline` HTML, no brand (a free visitor) | 179,246 |
| `/design/outline` HTML, `wide` stand-in (a 2,699-byte test logo, five lines) | 183,221 (+3,975) |
| `/design/outline` HTML, `square-long` stand-in (a 5,115-byte test logo, the long lines) | 186,482 (+7,236) |
| Lock-a-board Server Action response on the practice rack, `wide` stand-in | 33,785 (200, `text/x-component`) |
| Does that action response carry the logo? | **Yes** — it contains `data:image/png;base64` |

What it means: every page a premium shaper opens carries their logo once, inline, at about its own size as text
(base64 is about a third larger than the PNG file). The test logos are tiny; a real logo is allowed up to 500,000
characters, so a premium shaper's every page — and **every save or other action that refreshes the page** — could carry
up to about half a megabyte more. Free shapers pay nothing. If that re-sending on each save is not wanted, the
alternative is a small plan before 19-04 that serves the logo from its own address instead.

## Pictures for the founder's look (Task 3)

Under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`:

1. `19-01-page1-logo-on-top-desktop.png` — SUMMARY page 1's header band on a computer, wide test logo (Logo on Top).
2. `19-01-page1-logo-at-left-desktop.png` — the same with the square test logo (Logo at Left).
3. `19-01-page1-logo-on-top-iphone.png` — the wide test logo on an iPhone.
4. `19-01-page1-free-desktop.png` — a free visitor's page 1: today's wordmark.
5. `19-01-pdf-page1-logo-on-top.png` — the printed PDF's first page (wide test logo), rendered on white paper with macOS
   Quick Look: the logo's see-through corners show white paper, not black or grey.

Every picture was looked at before it was committed: the logo sits inside the rounded logo box in all four screen
pictures, the free picture is today's page 1, and the PDF render shows white through the logo's transparent corners.

## Founder's look: Approved (2026-12-07)

The founder saw the five pictures (page 1 with the wide test logo on a computer and an iPhone, the square logo at the
left, a free visitor's page 1, and the printed PDF's first page) and answered **"Approved"**. On the payload he chose
**"Keep it inline"**: the logo rides inside every page a premium shaper opens and every save that refreshes the page;
no separate logo address is added before plan 19-04. Merged to `premium-branding` as 9d40918a.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (1) | Today's order form recorded page by page, before any print-sheets edit | 2f82a6b1 |
| 1 (2) | Four fixture logos, made by a byte-stable script | 8cc1d2c6 |
| 1 (3)-(5) | The premium reader, the brand's types, the stand-in, the server handoff, the provider, the sheet input | f43a032f |
| 1 (6)-(7) | The brand block, page 1's swap, the PDF picture path | fc63aebe |
| 1 (8) | The browser proof on iPhone, Android and desktop | be281f9f |
| 2 (1)-(2) | The production-build proof and the brand's source rules | cad22427 |
| 2 (fix) | The stand-in's switch name written only in its three files | 2e22eb15 |
| 3 | Checkpoint: pictures and this SUMMARY | (this commit) |

## Verification

- `npx tsc --noEmit` clean; `npm run lint` 0 errors (one pre-existing warning in `lib/db/import-designs-action.test.ts`).
- `npx vitest run components/print-sheets/ lib/units-isolation.test.ts lib/brand/ lib/premium.test.ts lib/brand-preference.test.ts`:
  24 files, 718 tests passed; `components/brand/brand-source.test.ts` 7 tests passed.
- `npm test` (the whole unit suite): 266 files, 15,065 tests passed, 2 skipped, exit 0 (run before commit 2e22eb15, whose one changed test file, `lib/brand/brand-stand-in.test.ts`, was re-run alone and passed).
- `PW_PORT=3101 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-summary.spec.ts e2e/summary-logo.spec.ts`: 24 passed,
  15 skipped (device-specific skips), on iphone, android and desktop.
- `npx playwright test --config playwright.prod.config.ts --list e2e/prod/brand-stand-in.spec.ts` lists the spec on all
  three projects (the orchestrator runs it against a production build from the main checkout at the merge).
- The golden script, run after the page-1 change, exits non-zero with "the free-sheet golden records the order form from
  before the brand — it is never re-run"; the fixture-logo script run twice leaves the PNGs byte-identical.
- `git diff a09c33e8 HEAD -- lib/db/schema.ts drizzle e2e/summary-logo.spec.ts e2e/three-d-bay.spec.ts
  components/print-sheets/order-form-page-1.test.ts` is empty; STATE.md, ROADMAP.md and `marketing/` untouched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `brandFixtureLogo` returns a structural type in its own commit**
- **Found during:** Task 1 step (2)
- **Issue:** `lib/brand-preference.ts` (with `BrandLogo`) is step (3); importing its type in step (2)'s commit would
  leave that commit not type-checking.
- **Fix:** `brandFixtureLogo` returns `{ src: string; width: number; height: number }`, which is `BrandLogo`'s shape.
- **Commit:** 8cc1d2c6

**2. [Rule 2 - Contract] The brand block reads the brand module for types only**
- **Found during:** Task 2 step (2), source rule (d)
- **Issue:** `order-form-brand.ts` first imported the value `BRAND_LINE_KEYS`; rule (d) allows `@/lib/brand-preference`
  type-only.
- **Fix:** the block keeps its own `BRAND_LINE_PARTS` record in print order; a test holds its keys equal to
  `BRAND_LINE_KEYS`. The source test asserts the import is `import type`.
- **Commit:** cad22427

**3. [Rule 2 - Contract] The switch's name only in its three files**
- **Found during:** acceptance check (`git grep -l SHAPER_BRAND_STAND_IN`)
- **Issue:** `lib/brand/brand-stand-in.test.ts` spelled the switch's name out.
- **Fix:** the test checks `playwright.config.ts` sets `${BRAND_STAND_IN_ENV}: "1"` instead.
- **Commit:** 2e22eb15

**4. [Picture tooling] The PDF picture rendered with Quick Look, not sips**
- `sips -s format png` renders the page with the paper outside the sheet see-through (an image viewer shows it black);
  `qlmanage -t` paints white paper, which is what the founder's check needs. Both are macOS built-ins; no package added.

No file outside `files_modified` was changed.

## Known Stubs

- `lib/brand-server.ts`: a signed-in premium account reads `{ kind: "unreadable" }` (`async () => "unreadable"`) until
  plan 19-02 adds the brand columns and replaces that function argument. Intentional and planned (the honest state: the
  columns do not exist yet).

## Threat Flags

None beyond the plan's register: the stand-in branch (T-19-01) is gated by the literal `process.env.NODE_ENV` and the
flag, honoured only for a signed-out caller, and proven dead by `e2e/prod/brand-stand-in.spec.ts`; data-URL failures
throw the fixed `SHEET_PICTURES_FAILED` line (T-19-06).

## Self-Check: PASSED
