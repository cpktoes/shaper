---
phase: 19
slug: your-brand-on-the-order-form-and-in-the-shaping-bay
status: approved
reviewed_at: 2026-12-07
shadcn_initialized: true
preset: base-nova (components.json — baseColor neutral, cssVariables true, iconLibrary lucide, registries {})
created: 2026-12-07
---

# Phase 19 — UI Design Contract

> The visual and interaction contract for **Your Brand**: a new section at the foot of App Default Settings, the brand
> block that replaces the SHAPER wordmark inside page 1's logo box (two layouts), the shaper's logo in the
> identification strip's wordmark slot on page 2 and the bottom pages, the page mark's credit on a branded sheet, and the
> shaper's logo on the 3D bay's four walls and in the no-room view. It takes four things as given and never re-asks them:
>
> 1. **`19-SPEC.md`** (five locked requirements) and **`19-CONTEXT.md`** (D-01 to D-18, locked). Where CONTEXT left a
>    choice to Claude, this contract makes it and marks it `(Claude's discretion — founder may overrule)`; every such call
>    is listed once in § Discretion calls.
> 2. **The sketch findings** (`.claude/skills/sketch-findings-shaper/SKILL.md`): the app's own palettes only, no new hue,
>    the accent marks interaction, the warning colour never informational, uppercase tracked group labels.
> 3. **The approved contracts before this one** (`.planning/milestones/v1.5-phases/16-…/16-UI-SPEC.md`, `17-…/17-UI-SPEC.md`)
>    for the house's type and spacing roles, and **quick 261202-v6c** (`261202-v6c-CONTEXT.md`, `BRIEF.md`) for the PDF
>    sheets: one page description in millimetres drawn by jsPDF and as SVG. **This phase changes the header box's
>    contents, the strip's logo slot and the page mark's right-hand words, nothing else on paper**; the founder's
>    reformat-later list (fin system drop-down, the rocker readings on a 12'0" Metric board, `off the strin…`) is not
>    touched.
> 4. **A delta contract.** The dialog, the sheets and the bay exist. Only what this phase adds or changes is contracted;
>    inherited roles are documented with their `path:line`, not restated as new.
>
> Every claim about existing code was read from the file on 2026-12-07 (branch `premium-branding` at `48439c1d`) and is
> cited `path:line`. Paper widths were measured with the sheet's own Inter advance table (`textWidthMm`,
> `components/print-sheets/sheet-text.ts:49`) and the frame with `page1Frame()` itself
> (`components/print-sheets/order-form-page-1.ts:113`), run from a scratch script; screen widths with the same Inter
> advances at the CSS size (px = pt ÷ 0.75). No dev server was started or loaded. Product strings use the product's own
> spelling (`Center`, `ZIP`); prose here is British.
>
> **This phase adds no shadcn component, no icon, no colour token, no hue and no screen type size.** It adds two
> **paper** type roles (8 pt bold, 7 pt regular — § Typography) and one CSS variable read in a new place
> (`--surf-3d-room-wall` behind the logo's "Wall" swatch, § Color). Nothing here is a measurement: **nothing goes
> through `lib/geometry/units.ts`**, and no unit-aware string is introduced (CLAUDE.md Rule 2 untouched).
>
> **Plain English, for the founder:** at the bottom of App Default Settings there is a new part, YOUR BRAND. A free
> shaper sees only its heading and one line saying branding is a premium feature. A premium shaper sees Upload Logo…,
> their logo shown twice small (on white paper and on the bay's wall colour, so a logo that would vanish on either shows
> it at once), five lines to type (company or shaper name, phone, two address lines, email or website), two picture
> tiles to pick **Logo on Top** or **Logo at Left**, and a picture of the order form's top-left box exactly as it will
> print. On the printed form that box carries their logo and lines instead of the SHAPER wordmark; their logo takes the
> wordmark's place in the strip across the top of page 2 and the bottom-contour pages; and the foot of each page reads
> `Made with www.ShaperAssistant.com`. In the 3D bay their logo hangs where yours do today, on all four walls, and stays
> on the back wall in the no-room view. Until a premium shaper uploads a logo, their sheet and bay look exactly as today.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (already initialized — `components.json`) |
| Preset | `base-nova`, baseColor `neutral`, cssVariables `true`, `"registries": {}` (the shadcn gate is answered by the file; nothing asked, `npx shadcn` not run) |
| Component library | Base UI (`@base-ui/react`) through shadcn's Base UI preset, not Radix |
| Icon library | lucide-react. **No new icon.** The section uses none; the pressed tile's tick is ThemeTiles' existing `CheckIcon` (`components/theme-tiles.tsx:119-121`). |
| Font (screen) | Inter (`--font-display` / `--font-body`); tracking `--tracking-architectural` 0.15em |
| Font (paper and the section's two previews) | "Sheet Inter" — the four static Inter files the PDF embeds, drawn on screen through `components/print-sheets/sheet-fonts.css`, which `sheet-page-svg.tsx:2` imports |

**What this phase builds from, all of it existing:**

- **`AppSettingsDialog`** (`components/app-settings-dialog.tsx`): its section markup (`:202`), its group heading class
  `GROUP_LABEL_CLASS` (`:64`), the fit groups' heading-plus-hint block (`:281-293`), the row label `text-sm text-surf-ink`
  (`:300`, `:327`), the two-across grid `grid grid-cols-2 gap-1.5` (`:204`, `:248`), the footer text button's class
  (`:356`), the hairline divider (`:279`), apply-as-you-go with "only a real change counts" (`:155-162`).
- **`ThemeTiles`** (`components/theme-tiles.tsx:90-126`): the picture-tile grammar — a pressed tile's `ring-2
  ring-surf-accent-ink` (`:114`), its tick badge (`:119`), its 11px label (`:124`), `aria-pressed` buttons in a
  `role="group"` (`:90`, `:101`).
- **`Input`** (`components/ui/input.tsx:6-25`): `h-8 … md:text-sm coarse:h-11 coarse:text-base`, the 16px-on-touch rule
  that stops an iPhone zooming on focus. **`Button`** (`components/ui/button.tsx:7`, `:26`): `variant="outline"`, default
  size `h-8 px-2.5 coarse:h-11`.
- **The file-picker idiom** (`components/setup/open-board-file.tsx:213-256`): a visible Button whose `onClick` calls the
  hidden input's `click()` synchronously inside the tap (the Safari rule), the input emptied at once so re-picking the
  same file counts (`:216`), a size check before reading (`:227-230`), one quiet status line under it with
  `role="status" aria-live="polite"` in `text-xs text-surf-warning-ink` (`:270`).
- **The in-place confirmation** (`components/account/your-data-page.tsx:15-19`, `:177-238`) and the confirm button's
  accent fill (`components/rocker/remove-blank-dialog.tsx:66-72`).
- **The sheet grammar** (`components/print-sheets/sheet-page.ts:24-104`): the `image` item already exists
  (`:85-94`), drawn by `sheet-pdf.ts:129-135` (`pdf.addImage(…, "PNG", …)`) and by `sheet-page-svg.tsx:136-147`
  (`<image … preserveAspectRatio="none">`). **No new item kind.** `fitWithEllipsis` (`sheet-text.ts:104-121`),
  `textWidthMm` (`:49`), `ascentMm` / `descentMm` (`:89`, `:95`), `missingGlyphs` (`:73`).
- **The bay's logo helper** (`components/3d/board-scene.ts:644-678`) and the pure places `baySideLogo()` /
  `bayEndLogo(aspect)` (`lib/geometry/shaping-bay.ts:486`, `:492`).

**Not used, on purpose:** a dialog over the dialog (Remove Logo confirms in place, § 2), a checkerboard (the two swatches
show transparency against both real backgrounds, § 2), `capture` on the file input (§ 2), a new paper item kind, any
third-party registry.

---

## Spacing Scale

Declared values for this phase's new screen surfaces. All multiples of 4.

| Token | Value | Usage in this phase |
|-------|-------|-------|
| xs | 4px | A field's label → its input (`gap-1`); a swatch → its caption (`gap-1`); the Upload button → Remove Logo… (`gap-1`); the confirmation's question → its line |
| sm | 8px | Between the two swatches (`gap-2`); between Keep Logo and Remove Logo (`gap-2`); a block's row label → its content (`gap-2`, the dialog sections' own `:202`) |
| 12px | 12px | Between the five fields (`gap-3`); the swatches → the buttons column (`gap-3`). On the 4px grid, and the app's existing gap between stacked blocks (`components/setup/brd-fit-dialog.tsx:143`'s `gap-3`); kept rather than widened to 16 so the five fields read as one block |
| md | 16px | Between the section's blocks — heading, logo, lines, layout, preview (`gap-4`, the fit groups' own `:283`) |
| lg / xl / 2xl / 3xl | 24 / 32 / 48 / 64px | Not used by this phase |

**Inherited, reused exactly, never "corrected" to the table:**

- The dialog's `p-4` (16px) and its `gap-4` between direct children (`components/ui/dialog.tsx:56`); `sm:max-w-sm`
  (384px) at 640 dots and wider, `max-w-[calc(100%-2rem)]` below (`:56`, `app-settings-dialog.tsx:194`).
- The two-across grid's `gap-1.5` (6px) between the two layout tiles (`app-settings-dialog.tsx:204`, `:248`).
- The hairline above the section: the dialog's existing `border-t border-surf-line-faint` divider, repeated once (`:279`).
- The heading block's `mt-1` (4px) between heading and hint (`:293`).

**Paper measures** live in `components/print-sheets/order-form-layout.ts` as millimetres (and points for type), never in
this table — § 6 gives every one as the entry it becomes.

**Touch.** Every control in the section takes the app's existing pointer rule: `Button`'s and `Input`'s `coarse:h-11`,
the tiles' and the Remove Logo… text button's `coarse:min-h-11` (44 dots). No control in the section is under 44 on a
coarse pointer, so `e2e/app-settings.spec.ts:282-323`'s every-control-44 check extends to them unchanged.

---

## Typography

**Screen: nothing new.** The section adds no screen type role: its 10 / 11 / 12 / 14 px sizes (16 px only on a touch pointer) and its 400 / 500 / 700 weights are the dialog's existing set, each cited to the line it comes from; the two-weight, four-size caps apply to what a phase *adds*, and this phase adds nothing on screen:

| Role | Size / weight | Source |
|------|---------------|--------|
| Section heading `YOUR BRAND` | 10px / 700, uppercase, `tracking-architectural`, muted (`GROUP_LABEL_CLASS`) | `app-settings-dialog.tsx:64` |
| The hint and the locked line | 12px / 400, muted, `mt-1 text-xs` | `app-settings-dialog.tsx:293` |
| Block labels `Logo`, `Layout`, `On the Order Form`; the five field labels | 14px / 400, ink (`text-sm text-surf-ink`) | `app-settings-dialog.tsx:300`, `:327` |
| Typed text in a field | 14px on a mouse (`md:text-sm`), 16px on a finger (`coarse:text-base`) | `components/ui/input.tsx` |
| Upload Logo… / Replace Logo…, Keep Logo, Remove Logo | 14px / 500 (`text-sm font-medium`) | `components/ui/button.tsx:7` |
| Remove Logo… (the text button) | 11px / 700 (`text-[11px] font-bold`), warning ink | the Restore button's class, `app-settings-dialog.tsx:356` |
| Tile labels `Logo on Top`, `Logo at Left`; swatch captions `Paper`, `Wall`; the `No logo` box; the preview's notes | 11px / 400, `leading-tight` | `theme-tiles.tsx:124`, `app-settings-dialog.tsx:226` |
| Status and error line | 12px / 400 (`text-xs`), muted or warning ink | `components/setup/open-board-file.tsx:270` |

**Paper: two new roles, declared here (the brand block's lines). Everything else on the sheet is unchanged.**

| Role | Size | Weight | Line pitch | Colour | Usage |
|------|------|--------|-----------|--------|-------|
| Brand name | 9 pt (3.175 mm) — the Rider Info labels' `captionPt` | 700 | 1.2 × size = 3.81 mm to the next baseline | `palette.ink` #1f2a3b | The company or shaper name, first line of the block |
| Brand line | 9 pt (3.175 mm), the same | 400 | 1.2 × size = 3.81 mm | `palette.ink` #1f2a3b | Phone, Address Line 1, Address Line 2, Email or Website |

- **Changed 2026-12-08, three times, the founder after go-live.** Fast 226: "The your brand text needs to be as large as
  possible, filling all available space, Font shrinks when it would start to wrap. Default starting font for the
  name/company line should be as large as the Rider name field. rest of the lines not bold, but just as big. All fonts in
  this box shrink to whatever the smallest font that is needed." Fast 228 raised the floor to 7 pt; fast 229 the same
  evening replaced both: "Let's make the starting size 11pt. Do not cut, just reduce the font size to fit how ever many
  lines or characters are needed. The user can choose to use less characters to get a larger font. Reduce margins to a
  minimum near the text to make the most space." **The rule now:** every line starts at **11 pt**, the name bold and the
  rest regular, all one size; the whole block is drawn smaller by one factor when its widest line would wrap OR its lines
  would not stand in the room's height — beside the logo at the left, or on top under a logo kept at least 6.35 mm (24
  dots, `topLogoMinHeightMm`) tall — to whatever size fits. **There is no floor and no line is ever cut**; the cut-line
  note is gone, and the preview's "drawn smaller" note speaks only when a long line set the size (`widthBound`). The air
  round the block (`padMm`), the gap under a logo on top (`topGapMm`) and the gap beside a logo at left (`leftGapMm`) are
  all **2 dots (0.529 mm)**, down from 8, 6 and 8. Every "5 pt floor", "8 pt / 7 pt" or `…` cut below this line is the
  rule as it stood before.
- **The page-mark credit inherits** the page mark's own `microPt` (9 pt on page 1, 9.626 pt on page 2, 9 pt on the
  bottom pages), weight 400, `inkMuted` — the size of the address it sits beside (`order-form-page-2.ts:141-184`).

**Measured widths (sheet Inter, 2026-12-07):**

- Screen: `YOUR BRAND` 80.3px (10/700 tracked); `Upload Logo…` 97.6 and `Replace Logo…` 103.7 (14/500; buttons 120 and
  126 with padding and border); `Company or Shaper Name` 174.9 (14/400); `Logo on Top` 65.9 and `Logo at Left` 62.4
  (11/400); `Units, theme, makers, fit, tips, brand` 188.3 (11/400; today's subtitle is 202.3).
- Paper, 7 pt regular: `(805) 555-0123` 18.17 mm; `120 Harbor Way, Unit 4` 27.14; `Santa Cruz, CA 95060` 26.13;
  `www.saltlinesurfboards.com` 33.46; `orders@saltlinesurfboards.com` 36.67; the 40-character
  `1234 Pacific Coast Highway, Suite 200 CA` **49.41 mm**. 8 pt bold: `Salt Line Surfboards` 27.95; the 31-character
  `Kontoes Surfboards & Design Co.` 46.01. Credit at 9 pt: `Made with www.ShaperAssistant.com` 57.05 mm.

---

## Color

**No new hue, no new token.** Every colour on screen is a `--surf-*` token the dialog or the app already uses; every
colour on paper is `ORDER_FORM_LAYOUT.palette` (`order-form-layout.ts:64-94`). Paper is always ink on white in every
theme (P-05).

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--surf-panel` | The dialog's ground (`app-settings-dialog.tsx:194`) |
| Secondary (30%) | `--surf-ground` (the fields, MeasureField's own `bg-surf-ground`, `measure-field.tsx:117`), `--surf-line` (field and swatch borders), `--surf-line-faint` (the hairline, the preview's frame), `--surf-ink-muted` (hint, captions, notes), white `#ffffff` (the two paper drawings and the Paper swatch) | Everything that is not the accent |
| Accent (10%) | `--surf-accent` fill / `--surf-accent-ink` ring | Only the uses below |
| Destructive | `--surf-warning-ink` | The Remove Logo… text button and the error lines only |

**Accent reserved for** (and nothing else in the section):

1. **The pressed layout tile**: its picture's `ring-2 ring-surf-accent-ink` and the round tick badge
   `bg-surf-accent text-surf-on-accent` — ThemeTiles' exact grammar (`theme-tiles.tsx:114`, `:119`).
2. **The confirmation's Remove Logo button**: `border-surf-on-accent bg-surf-accent text-surf-on-accent
   hover:bg-surf-accent/85`, the Remove Blank confirm's string (`remove-blank-dialog.tsx:70`). Not the warning fill: the
   app has never filled a button in `--surf-warning`, and the shaper still holds the file — uploading it again undoes it.
3. **Focus rings** (`focus-ring-accent`, the shadcn buttons' and inputs' own `--ring` = `--surf-accent-ink`,
   `app/globals.css:848`), unchanged.
4. **Done** (the dialog's existing default Button, unchanged).

**The Wall swatch** fills with `var(--surf-3d-room-wall)` (written `bg-(--surf-3d-room-wall)`), the theme room's wall
the bay opens on (`app/globals.css:453` and the five theme blocks: Daylight `#123630`, Chalk `#133445`, Slate `#0f3446`,
Phosphor `#0f380f`). Read in a new place, not a new token.

**Legibility** (computed 2026-12-07 from the ramps, `app/globals.css:250-391`; Daylight / Chalk / Slate / Phosphor):

| Pairing | Ratio | Bar |
|---------|-------|-----|
| Ink on the panel (labels, typed text) | 14.46 / 14.46 / 16.71 / 9.71 | 4.5 ✓ |
| Muted ink on the panel (hint, captions, notes, status) | 6.28 / 6.28 / 7.69 / 6.32 | 4.5 ✓ |
| Warning ink on the panel (Remove Logo…, errors) | 6.31 / 6.31 / 8.63 / 16.75 | 4.5 ✓ |
| On-accent on accent (Remove Logo confirm, tick badge) | 7.21 / 5.40 / 7.73 / 6.32 | 4.5 ✓ |
| Accent-ink ring against the panel (pressed tile) | 6.77 / 10.57 / 5.14 / 7.00 | 3 graphic ✓ |
| Field border (`--surf-line` via `--input`, `globals.css:847`) on the panel | 4.13 / 4.13 / 3.70 / 3.80 | 3 graphic ✓ |
| White paper drawing against the panel | 1.00 / 1.00 / 18.41 / 20.13 | see below |
| Paper ink on white (brand lines) | 14.46 | 4.5 ✓ |

- **In Daylight and Chalk the white paper drawings sit on a white panel**, so each tile picture and the preview carries
  a 1-dot `border-surf-line-faint` frame (4.13 there). In Slate and Phosphor the paper stands out on its own; the frame
  stays for one rule everywhere.
- **The preview's placeholder** (`palette.placeholder` #9aa0aa, 2.63 on white) appears only in the settings preview
  before a logo is uploaded, the same faint grey `Name this board` prints in (`order-form-layout.ts:72-76`); it is never
  on a printed sheet.
- **A logo's own colours are not a token pairing.** D-08: the logo reads as uploaded on paper and wall alike. The two
  swatches (§ 2) are how the shaper sees a white logo vanish on paper or a dark one go faint on the wall before printing.

---

## Copywriting Contract

**Numbers (CLAUDE.md Rule 2).** The section shows no measurement. The only numerals it may show are inside the shaper's
own typed lines (printed exactly as typed, never parsed) and the `20 MB` and `1024 pixels` in two fixed lines below,
which describe a picture file, not a board. Nothing here goes through `lib/geometry/units.ts`.

**Case.** Section heading and its `aria-label` in tracked capitals like every other section (`UNITS`, `THEME`,
`BLANK MAKERS`, `:202`, `:235`, `:246`); labels and buttons in Title Case (the founder's ruling of 2026-11-03,
16-UI-SPEC § Checker Sign-Off); lines and messages in sentence case with a full stop.

### Headline elements (template rows)

| Element | Copy |
|---------|------|
| Primary CTA | **Upload Logo…** (becomes **Replace Logo…** once a logo is stored). The ellipsis says a picker opens, as `Open a board file…` does (`components/setup/board-file-copy.ts:16`). |
| Empty state heading | None — the section's heading `YOUR BRAND` stands in every state. |
| Empty state body | Premium, no logo yet: the logo box reads **`No logo`**, and under the preview **`Upload a logo to put your brand on the order form and in the 3D bay.`** |
| Error state | Five lines, § "The logo's status line" below: each says what went wrong and what to do next. |
| Destructive confirmation | **Remove Logo…** → in place: **`Remove your logo?`** / **`Your order forms and the 3D bay go back to Shaper Assistant's own logo. Your lines are kept.`** / **Keep Logo** · **Remove Logo** |

### The section, top to bottom (premium)

| Place | Copy |
|-------|------|
| `<section aria-label>` and `<h3>` | `YOUR BRAND` |
| Hint under the heading | `Printed on your order forms and hung on the walls of the 3D bay. A PNG with a see-through background looks best.` |
| Logo block label | `Logo` |
| Empty logo box (no logo stored) | `No logo` |
| Swatch captions (logo stored) | `Paper` · `Wall` |
| Upload button | `Upload Logo…` / `Replace Logo…` |
| Remove trigger (logo stored) | `Remove Logo…` |
| Confirmation, question | `Remove your logo?` |
| Confirmation, line | `Your order forms and the 3D bay go back to Shaper Assistant's own logo. Your lines are kept.` |
| Confirmation, buttons | `Keep Logo` (outline, first, takes focus) · `Remove Logo` (accent fill) |
| Field 1 label / placeholder | `Company or Shaper Name` / `Your company or your own name` |
| Field 2 label / placeholder | `Phone` / `Shop or mobile number` |
| Field 3 label / placeholder | `Address Line 1` / `Street address` |
| Field 4 label / placeholder | `Address Line 2` / `City, state and ZIP code` |
| Field 5 label / placeholder | `Email or Website` / `Email address or website` |
| Layout block label | `Layout` |
| Tile 1 visible / spoken name | `Logo on Top` / `Logo on Top: your logo above your lines` |
| Tile 2 visible / spoken name | `Logo at Left` / `Logo at Left: your logo beside your lines` |
| Preview block label | `On the Order Form` |
| Preview's spoken name (`aria-label` of its SVG) | `Your logo box as it prints on the order form` |
| Note under the preview, only when the block was drawn smaller to fit (§ 7) | `Your lines are drawn smaller so the longest fits the box. Shorten it, or try the other layout.` |
| Note under the preview, only when a line was cut at the 5 pt floor (§ 7) — RETIRED 2026-12-08, fast 229: no line is ever cut | `A line too long for the box ends in “…”. Shorten it, or try the other layout.` |
| Note under the preview, only when a typed character can't be printed (§ 7) | `These characters can't be printed and are left off: ☎ 📞` (the characters themselves, space-separated, in typed order, each once) |
| Note under the preview, only with no logo | `Upload a logo to put your brand on the order form and in the 3D bay.` |

### The logo's status line (one line under the buttons, `role="status" aria-live="polite"`)

| When | Copy | Ink |
|------|------|-----|
| A picked file is being read and resized | `Getting your logo ready…` | muted |
| The file is not a PNG, JPG or SVG (by type, or it decodes as none) | `That file isn't a PNG, JPG or SVG picture.` | warning |
| The file is over 20 MB before any reading | `That picture is too big to use (over 20 MB). Pick a smaller file.` | warning |
| It could not be decoded or drawn (a damaged file; an SVG that won't draw) | `That picture couldn't be opened. It may be damaged — try saving it again as a PNG.` | warning |
| Still over the stored-size cap at 512 pixels (§ 2) | `That picture has too much detail to keep as a logo. Try a simpler version of it.` | warning |
| Stored, but the picture's long side was under 512 pixels | `This logo is small, so it may print a little soft. A picture at least 1024 pixels across prints sharper.` | muted |
| The account write failed after the retry ladder (§ 3) | `Your logo couldn't be saved. Check your connection and try again.` | warning |

The line is empty otherwise. A new pick clears it at once (`open-board-file.tsx:217`'s `setProblem(null)`).

### The section, not premium (free, signed out, or lapsed — D-03, D-04)

| Place | Copy |
|-------|------|
| `<section aria-label>` and `<h3>` | `YOUR BRAND` |
| The one line | `Put your own logo and contact details on the order form and on the 3D bay's walls. Branding is a premium feature.` |
| The account's brand could not be read (premium, database unreachable) | `Your brand couldn't be loaded. Reload the page to try again.` |

Nothing else: no upload, no fields, no tiles, no preview, no disabled controls (D-04). The line will gain an upgrade link
when billing arrives (CONTEXT § Deferred); not now.

### On paper (branded sheet only)

| Place | Copy |
|-------|------|
| Page-mark credit, right foot of every page, before the address | `Made with` + a space, then the existing `www.ShaperAssistant.com` link and `· Page N of M` — reads `Made with www.ShaperAssistant.com · Page 1 of 2` |
| The brand lines | Exactly as typed, trimmed of leading and trailing spaces; never re-cased, never parsed |

A free shaper's sheet prints **byte-for-byte today's** page mark: `www.ShaperAssistant.com · Page N of M` (`order-form-page-2.ts:141-184`).

### Elsewhere

| Place | Copy |
|-------|------|
| App Default Settings menu row's subtitle, gear menu and ☰ sheet (`components/settings-menu.tsx:93`) | `Units, theme, makers, fit, tips, brand` (188.3px in the row's 202px of text room; today's `Units, theme, blank makers, fit and tips` is 202.3) |
| `/privacy`, a new paragraph in § 2 "What we collect" after **Your designs.** (`content/legal/privacy.md:16`) | `**Your brand.** If you add a logo and business contact details for your order forms — a company or shaper name, phone number, address, and email or website — we store them on your account, use them only on your own order forms and 3D bay, and delete them when you remove them or close your account.` |
| `/privacy`, the services table's Neon row (`content/legal/privacy.md:42`) | `Your designs, your brand, account ID` (D-21, the founder 2026-12-07) |
| Your data page, the delete confirmation's settings line (`components/account/your-data-copy.ts:110`) | `Your settings are deleted: units, fit and tip defaults, blank makers, starred blanks, your rack order and your brand.` |

---

## Already done — read this before planning

- **The image item exists.** `SheetItem`'s `image` kind (`sheet-page.ts:85-94`) is drawn by both renderers today; the
  brand logo is one more `image` item. `sheet-pdf.ts:133` hard-codes `"PNG"`; the stored logo is always a PNG (D-07), so
  that line holds. The doc comment at `sheet-page.ts:86` ("its address under `public/`") needs widening to "or the
  shaper's logo", nothing more.
- **The strip is one function for page 2 and the bottom pages.** `identificationStripItems` (`order-form-page-2.ts:88-122`)
  is reused by every bottom page with a smaller look (`order-form-bottom-pages.ts:57`, `:323`), so one change reaches
  both. The Rail Band Reference page has no strip (`order-form-rail-instructions.test.ts:70`) and stays so.
- **The page mark is one function for every page** (`order-form-page-2.ts:141`; called at `order-form-page-1.ts:516`,
  `order-form-page-2.ts:449`, `order-form-bottom-pages.ts:323`, `order-form-rail-instructions.ts:134`).
- **The `logos` group is already kept beside the room** (`board-scene.ts:546`, `:676`, `:760`, `:1101`): the no-room view
  shows exactly what sits in it. D-15 needs only the brand picture placed where the line logo is.
- **Account deletion already takes the brand**: it deletes the whole `user_preferences` row
  (`lib/db/account-deletion.ts:34-43`), so new columns there go with it, no code change.
- **The dialog already sits outside every menu** (`app/layout.tsx:154`, `components/app-settings-provider.tsx`), so typed
  fields in it never lose keys to a menu's type-to-find (the 2026-10-18 bug, `components/design/phone-menu.tsx:126-133`).

---

## Interaction & Layout Contract

### What triggers what

| The shaper does | What happens |
|-----------------|--------------|
| Taps Upload Logo… / Replace Logo… | The picker opens inside the tap. On a pick: the status line reads `Getting your logo ready…`; the picture is read, drawn to PNG, resized (§ 2); the swatches, tiles and preview show it at once; the account write starts. |
| Taps Remove Logo… | The logo block's buttons give way to the in-place confirmation; Keep Logo takes focus. |
| Taps Remove Logo (confirm) | The logo is cleared from the account; the block shows `No logo`; the sheet and bay go back to today's; focus goes to Upload Logo…. |
| Taps Keep Logo | The confirmation closes; nothing changes; focus returns to Remove Logo…. |
| Presses Esc while the confirmation shows | The logo is kept either way. Preferred: the confirmation closes and the dialog stays (an Escape handler on the confirmation stops the key); if Base UI's dialog takes Escape before an inner handler can, Esc closes the whole dialog — also safe, since nothing was confirmed. The planner picks by what Base UI allows. |
| Types in a field | The tiles and the preview redraw at each keystroke from the draft; nothing is saved yet. |
| Leaves a field (blur), presses Enter, or closes the dialog (Done, ✕, Esc, outside tap) | The trimmed value saves if it differs from the saved one ("only a real change counts", `app-settings-dialog.tsx:155-162`); Enter keeps focus in the field (`measure-field.tsx:139-143`). SUMMARY's pages and the PDF follow. |
| Taps a layout tile | That layout is stored at once if it differs from the one shown; the preview switches. |
| Taps Restore Fit & Tip Defaults | Nothing in YOUR BRAND changes (that button restores the seven fit and tip values only, `app-settings-dialog.tsx:15-18`). |
| Prints the order form, or opens 3D | The brand is drawn if, and only if, the server said it is active (D-05) **and** a logo is stored (§ 9). |

### What draws the eye first

In the section: the logo swatches (the shaper's own picture, the only colour picture in the dialog), then the pressed
tile's ring. On paper: the brand block takes the place and the size of today's wordmark box; it does not compete with the
dimensions row. In the bay: nothing changes in emphasis — the logo hangs where the founder's do.

### 1. Where the section sits (question A)

- **At the end of the dialog**, after NEW BOARDS START WITH and before the footer, behind a second hairline — the same
  `<div aria-hidden className="border-t border-surf-line-faint" />` as `app-settings-dialog.tsx:279`. Order of the
  dialog: UNITS, THEME, BLANK MAKERS, hairline, WHICH BLANKS FIT, NEW BOARDS START WITH, **hairline, YOUR BRAND**, footer.
  *(Claude's discretion — founder may overrule.)* Why last: it is the largest section and the only account-identity one;
  a free shaper should not meet a locked section above the settings they use; ROCKER's `at="fit"` landing
  (`:164-187`) is untouched.
- **Markup, matching the fit groups exactly** (`:283-293`):
  `<section className="flex flex-col gap-4" aria-label="YOUR BRAND" data-app-settings-brand>` holding
  `<div><h3 className={GROUP_LABEL_CLASS}>YOUR BRAND</h3><p className="mt-1 text-xs text-surf-ink-muted">…</p></div>`
  then the blocks below, each a `<div className="flex flex-col gap-2">` led by its label
  `<div className="text-sm text-surf-ink">`.
- **Not premium:** the heading block alone, its `<p>` holding the locked line. No other element. The same for a
  signed-out visitor, a free account and a lapsed one (D-03, D-04): one line for all three, so the page never tells a
  lapsed shaper's brand apart from nothing (D-05: the brand is not sent to a non-premium page). *(Claude's discretion.)*
- **Premium, brand unreadable** (the database read failed — the starred-blanks rule that unreadable is never empty,
  `lib/starred-blanks-preference.ts:138-142`): the heading block with `Your brand couldn't be loaded. Reload the page to
  try again.` and no controls; the sheet and bay draw today's look.

### 2. The logo block (question B)

**Layout.** `<div className="flex flex-wrap items-start gap-3">`: the swatches, then a column
`<div className="flex flex-col items-start gap-1">` with the Upload/Replace button and Remove Logo… under it (logo stored
only); then the status line as the row's last child at `basis-full`, so it wraps across the section's full width beneath
the swatches and buttons and never widens the buttons column (the probe's E05 finding).

- **No logo stored:** one box `size-16` (64px) `rounded-md border border-dashed border-surf-line`, `No logo` centred in
  11px muted.
- **Logo stored: two swatches**, each `size-16` (64px) `rounded-md border border-surf-line overflow-hidden`, `gap-2`
  apart, each with its 11px muted caption under it (`gap-1`):
  - **Paper** — `bg-white`, the logo `object-contain` with `p-1` (4px) inset; `alt` = the typed company or shaper name,
    else `Your logo`.
  - **Wall** — `bg-(--surf-3d-room-wall)`, the same picture, `alt=""` and `aria-hidden` (a second look at the same image).
  - Why two swatches instead of a checkerboard *(Claude's discretion)*: D-08 hangs the logo as uploaded, one picture for
    white paper and dark walls. A white-on-clear logo vanishes on the Paper swatch; a dark-on-clear one goes faint on the
    Wall swatch; an opaque JPG shows its own box on both. That answers SPEC row C in the shaper's own picture.
  - Row width: 64 + 8 + 64 + 12 + 126 (Replace Logo…) = 274px — fits the 296px content of a 360 phone and the 352px of a
    computer; `flex-wrap` drops the buttons under the swatches on anything narrower.
- **Upload Logo… / Replace Logo…**: `<Button type="button" variant="outline">` (h-8, 44 on a finger), no icon. Its
  `onClick` calls `inputRef.current?.click()` synchronously — the Safari rule (`open-board-file.tsx:245`). Beside it,
  inside the dialog's popup so the dialog's focus trap holds it:
  `<input ref type="file" hidden accept="image/png,image/jpeg,image/svg+xml" data-brand-logo-input onChange>`.
  - **`accept` is set** (unlike the board-file picker, whose `.brd` an iPhone greys out, `open-board-file.tsx:251-252`):
    PNG, JPEG and SVG have real MIME types every device knows. On an iPhone the sheet offers Photo Library, Take Photo
    and Choose File; **`capture` is not set**, so the camera is offered, never forced. iOS hands a HEIC photo over as a
    JPEG when `accept` does not list HEIC (to verify once on a real iPhone, § Open items).
  - The handler empties `input.value` at once (`open-board-file.tsx:216`), clears the status line, then: a type outside
    the three → not-a-picture line; `file.size > 20 MB` (`20 * 1024 * 1024`, the board file's own cap,
    `lib/models/board-file.ts:50`) → too-big line; then decode (`createImageBitmap` with EXIF orientation applied; an SVG
    through an `<img>` from a blob URL, drawn at its `viewBox` proportions) → failure gives the couldn't-be-opened line.
- **The stored picture** *(Claude's discretion — CONTEXT leaves the numbers to Claude)*:
  - Drawn to a canvas with its **long side at most 1024 pixels**, proportions kept, **never enlarged**; transparency kept;
    encoded as **PNG**; stored as a `data:image/png;base64,…` text.
  - **Cap: 500,000 characters** of data-URL text (about 370 KB of PNG) — half the 1 MB a Server Action takes
    (`lib/account/import-designs.ts:20-21`). Over the cap at 1024 → redraw at 768 → at 512; still over → the
    too-much-detail line and nothing stored.
  - Its pixel width and height are stored with it, so the sheet builder and the bay know its proportions without decoding.
  - A long side under 512 pixels stores normally and shows the muted small-logo line.
- **Remove Logo…** (logo stored only): a text button with the Restore button's class in warning ink —
  `focus-ring-accent cursor-pointer text-left text-[11px] font-bold text-surf-warning-ink coarse:flex coarse:min-h-11
  coarse:items-center`. **It confirms, in place** (the Your data page's rule, `your-data-page.tsx:15-19`; never a second
  dialog over this one): the buttons column is replaced by
  `<p className="text-sm text-surf-ink">Remove your logo?</p>`, `<p className="text-xs text-surf-ink-muted">…</p>`, and a
  `flex flex-wrap gap-2` row of **Keep Logo** (`Button variant="outline"`, first in order, focused on open) and **Remove
  Logo** (`Button`, the accent fill string, § Color). An accidental Enter keeps the logo. The five lines and the layout
  stay stored when the logo goes.

### 3. Saving (questions B and D)

- **The logo** saves through its own server action (one call per upload or removal, never re-sent with a line edit).
  Optimistic: the swatches, tiles and preview show the new logo at once; the write runs behind, through the house's
  write queue and retry ladder (`lib/preference-handoff.ts:71`, `:121-188`). Only if the ladder gives up does the status
  line show the save-failed line (the queue's silent give-up is the one difference from the other preferences: a logo
  that silently fails to save would vanish on the next load).
- **The lines and the layout** save like every other preference in the dialog: a patch per change, the same queue,
  silent retries.
- **The server refuses** a write from an account the premium reader says is not premium (D-05), quietly, like a
  signed-out caller (`app/actions/units.ts:10-15`).

### 4. The five fields (question D)

- **Order:** Company or Shaper Name, Phone, Address Line 1, Address Line 2, Email or Website — the order they print.
- **Layout, computer and phone alike:** one column, every field the section's full width. Each is
  `<label className="flex flex-col gap-1">` with its `<span className="text-sm text-surf-ink">` label and an `Input`
  (`className="bg-surf-ground text-surf-ink"`, MeasureField's ground, `measure-field.tsx:117`). The five sit in a
  `flex flex-col gap-3`.
- **All five are optional** (D-11; the name is "optional" in the founder's words, the rest are optional because an empty
  line closes up). **No validation beyond length**: `type="text"` on all five; nothing checks a phone number's digits or
  an email's `@`.

| Field | `maxLength` | `inputMode` | `autoComplete` | `autoCapitalize` | `spellCheck` |
|-------|-------------|-------------|----------------|------------------|--------------|
| Company or Shaper Name | 60 | text | `organization` | words | false |
| Phone | 30 | `tel` (the number pad on a phone, still free text) | `tel` | off | false |
| Address Line 1 | 60 | text | `address-line1` | words | false |
| Address Line 2 | 60 | text | `address-line2` | words | false |
| Email or Website | 80 | `email` | `email` | off | false |

- `maxLength` bounds what is stored, not what fits on paper (§ 7 decides that). The server re-checks each length and
  trims. *(Claude's discretion — the lengths.)*
- **Apply as you go** (D-16): a field holds a local draft while focused; the draft drives the tiles and preview at every
  keystroke; the value saves on blur, on Enter (`preventDefault`, focus kept — `measure-field.tsx:136-143`) and when the
  dialog closes with a field still being typed in. Only a trimmed value different from the saved one saves.

### 5. The layout tiles (question C)

- **A two-across group**, `<div role="group" aria-label="Layout" className="grid grid-cols-2 gap-1.5">`, holding two
  `<button type="button" aria-pressed data-brand-layout="top|left">` in ThemeTiles' grammar (`theme-tiles.tsx:101-125`):
  `focus-ring-accent flex cursor-pointer flex-col items-stretch gap-1 rounded-md p-0 text-center coarse:min-h-11`; a
  picture `<span aria-hidden className="relative block w-full overflow-hidden rounded-[4px] border
  border-surf-line-faint">` with, when pressed, `ring-2 ring-surf-accent-ink` and the tick badge
  (`theme-tiles.tsx:119-121`); then `<span className="block w-full text-[11px] leading-tight text-surf-ink">` with
  `Logo on Top` / `Logo at Left`. Each button's `aria-label` is its spoken name (§ Copywriting), which starts with the
  visible words.
- **`aria-pressed`, not radios** *(Claude's discretion)*: the dialog's three existing one-of-N pickers (Units `:208`,
  Theme `theme-tiles.tsx:101`, Tip Style) are all pressed-button groups; a fourth that announced itself as radios would
  be the odd one out in the same pop-up.
- **The picture is the real brand block**, both layouts drawn with the shaper's own logo and lines by the same builder
  the sheet uses (§ 6), through `SheetPageSvg` (§ 8). Size: the logo box plus 1.588 mm of white round it (69.11 × 34.18
  mm), so the box's own rounded border shows. **173 × 86 px** per tile on a computer (352px of content), **145 × 72 px**
  on a 360 phone (296px) — readable as a shape, not as words; the preview below is the readable one.
- **Which is pressed before the shaper picks** *(Claude's discretion)*: the layout is stored as not chosen until the
  first tap. While not chosen, **Logo on Top** shows pressed when the logo is at least **2 times as wide as it is tall**,
  otherwise **Logo at Left**; with no logo, Logo on Top. Why 2: measured in § 6, a 2:1 logo prints at about the same
  size either way (Top 18.1 × 9.0 mm with five lines, 29.9 × 15.0 with three; Left 22.0 × 11.0), and Top gives the lines
  the box's full width; below 2:1 Left prints the logo larger at every line count. A new logo re-derives the pick only
  while the layout is still not chosen.
- **Before a logo is uploaded**, both tiles draw the layout with a placeholder where the logo goes (§ 8) and the
  shaper's lines if typed. They can be tapped; the pick is stored for when a logo arrives.

### 6. The page-1 box: geometry and the two layouts (questions F and E)

**The box, worked from `page1Frame()`** (`order-form-page-1.ts:113-201`, run 2026-12-07):

- The sheet's content box is 190.294 × 258.377 mm at (9.853, 9.853) (`sheetContentBox`, `order-form-page-2.ts:49-52`).
- Header band height = 258.377 × `share.header` 0.12 = **31.005 mm** (`:117`, `order-form-layout.ts:329`).
- Column width = 190.294 − `spine.widthMm` 6.35 − `bandGapMm` 1.058 = 182.886; left column = × 0.32 = 58.524 mm (`:127-129`).
- **Logo box** = spine 6.35 + gap 1.058 + left column 58.524 = **65.932 mm wide × 31.005 mm tall** (`:131`, `:178`).
- Inside its 0.265 mm stroke (`P1.box.borderMm`, drawn inside the box, `:293-302`): 65.402 × 30.475 mm.
- Today's wordmark: 65.932 − 2 × (0.265 + `logoPadXMm` 3.175) = 59.052 mm wide, 6.839 mm tall, centred (`:279-284`).

**The brand block's room** = the inside less **`padMm` 2.117 mm** all round = **61.168 × 26.241 mm**. The `logo-box`
rect itself (`part: "logo-box"`, `:301`) is drawn **unchanged** on a branded sheet; only what is inside it changes.

**New entries in `order-form-layout.ts`, under `page1`** (names are the contract; the planner writes the comments):

```ts
/** The shaper's own brand inside the logo box (Phase 19), drawn in place of the wordmark on a branded sheet. */
brand: {
  /** Air between the logo box's border and the brand block, all four sides. */
  padMm: 2.117,
  /** The company or shaper name: bold. The other four lines: regular. */
  namePt: 8,
  linePt: 7,
  /** A line's pitch (baseline to the next baseline) as a multiple of its own type size. */
  leading: 1.2,
  /** Logo on Top: the gap between the logo and the first line. */
  topGapMm: 1.588,
  /** Logo at Left: the widest the logo may be, and the gap between it and the lines. */
  leftLogoMaxWidthMm: 22,
  leftGapMm: 2.117,
},
```

Every figure is a multiple of the sheet's dot or an existing entry: 2.117 = 8 dots (`wordmarkGapMm`, `noteGapMm`);
1.588 = 6 dots (`sheetPaddingMm`). No conversion factor (`lib/units-isolation.test.ts` stays green).

**The lines' block height** (first line's ascent → each pitch → last line's descent; Inter's ascent and descent from
`sheet-text.ts:89-98`): ascent of 8 pt bold 2.734 mm; pitch after the name 3.387; pitch after any other line 2.963;
descent of 7 pt regular 0.596.

| Lines printed (name first) | 0 | 1 | 2 | 3 | 4 | 5 |
|----------------------------|---|---|---|---|---|---|
| Block height (mm) | — | 3.41 | 6.72 | 9.68 | 12.64 | **15.61** |
| Logo on Top: room left for the logo's height (mm) | 26.24 | 21.24 | 17.94 | 14.97 | 12.01 | **9.05** |

Without a name the block starts at 7 pt's ascent (2.392) instead, a little shorter.

**Logo on Top** (`data-brand-layout="top"`):

- The logo fits inside **61.168 mm wide × (26.241 − 1.588 − block height) tall**, proportions kept, never stretched
  (the `image` item stretches to its box, `sheet-page.ts:85`, so the builder passes the fitted box).
- **The logo grows into room the lines free** *(Claude's discretion)*: two lines give it up to 17.94 mm of height, five
  lines 9.05 mm. A box never shows a blank band where a missing line would have been (D-11).
- The logo, the 1.588 mm gap and the lines form one block, **centred vertically** in the room; the logo is centred
  across it; the lines are **centred** under it (`align: "center"` at the room's middle, `sheet-page.ts:35`).
- Measured, five lines: a square logo prints 9.05 × 9.05 mm; 2:1, 18.09 × 9.05; 4:1, 36.19 × 9.05; the founder's
  wordmark proportions (8.63:1), 61.17 × 7.08. Two lines: square 17.94; 4:1, 61.17 × 15.29.
- Each line's room is the full 61.168 mm; the 40-character address line (49.41 mm) fits with 11.76 mm to spare.

**Logo at Left** (`data-brand-layout="left"`):

- The logo fits inside **22 mm wide × 26.241 mm tall**, proportions kept, at the room's left edge, centred vertically.
  A square logo prints 22 × 22 mm; a 1:2 portrait logo 13.12 × 26.24 mm.
- The lines start **2.117 mm** right of the logo's **actual** right edge (a narrower logo gives the lines more room) and
  are **left-aligned**; the block is centred vertically in the room.
- Line room = 61.168 − logo width − 2.117: **37.05 mm** beside a square logo, 45.93 mm beside a 1:2 logo. Beside a
  square logo every line of the measured example set fits (the longest, `orders@saltlinesurfboards.com`, 36.67 mm); the
  31-character name (46.01 mm) and the 40-character address (49.41 mm) do not, so the block shrinks to fit (§ 7: the
  address at 49.41 → 37.05 mm is a factor of 0.75, the lines at 5.25 pt) — the note under the preview says so and points
  to the other layout.
- **Five lines fit with room to spare**: 15.61 mm of block in 26.24 mm.

**No lines typed, a logo stored:** both layouts draw the same — the logo fitted into the whole 61.168 × 26.241 mm room,
centred both ways.

**Parts** (`data-sheet-part`, for the tests): `brand-logo` (the image), `brand-name`, `brand-phone`, `brand-address-1`,
`brand-address-2`, `brand-contact` (text items; a line that is empty is not drawn at all). `logo-box` stays; the
wordmark's `logo` part is absent on a branded page 1.

### 7. Fitting rules (question G)

- **One rule: the block shrinks as a whole to fit, then cuts at the floor.** *(The founder's ruling, 2026-12-07, over
  Claude's cut-never-shrink recommendation.)* The block is measured at full size (name 8 pt, lines 7 pt). If its widest
  line is wider than its room — the full 61.168 mm in Logo on Top, the room beside the logo in Logo at Left — one factor
  = room ÷ widest line (never above 1) scales every line's size and pitch together, so the name stays 8:7 to the lines
  and nothing inside the block reads ragged (not the dimension row's per-value `dimensionValueFitStep`). The factor
  stops at the **5 pt floor** for the lines (factor 5 ÷ 7 = 0.714); a line still too wide at the floor ends in `…`
  through `fitWithEllipsis` (`sheet-text.ts:104-121`) at the floor size — the strip's board-name rule
  (`order-form-page-2.ts:104-105`). In Logo on Top the shrunk block is shorter, so the logo gains the height it frees
  (§ 6's table is the full-size case). The factor is one number the pure builder returns beside the items, so the preview
  can show its note.
- **An empty line closes up** (D-11): an empty or all-space field draws nothing and takes no pitch; the next line moves
  up. The block is built from the non-empty lines only.
- **Characters the sheet cannot print** (no glyph in Inter: `missingGlyphs`, `sheet-text.ts:73-80`; e.g. `☎`, emoji,
  CJK) are **left off** the printed line before it is measured, so `textWidthMm` never counts a zero-width ghost
  (`:49-57`) and `order-form-sheets.test.ts:210`'s no-missing-glyph promise holds for any typed text. The stored line
  keeps what was typed; the settings preview shows the stripped line and the note naming what was left off.
- **The settings preview shows both truths**: whenever the chosen layout drew the block smaller, the drawn-smaller note
  appears under it; whenever a line was cut at the floor, the cut-line note appears too.

### 8. The preview in the section (question E)

- **The same builder, the same renderer.** The page-1 builder exports one pure function for the brand block's items
  (the box's rect and everything inside it, from the brand and the layout). The section draws it through
  `SheetPageSvg` (`sheet-page-svg.tsx:171-186`) **with no change to that component**: a `SheetPage` whose `sheet` is the
  logo box grown by 1.588 mm each way (69.11 × 34.18 mm) and whose `items` are that function's. The SVG is white,
  `width: 100%`, so it scales to its wrapper. A `pageIndex` no SUMMARY page uses (e.g. `90`, `91`, `92` for the preview
  and the two tiles) keeps clip ids apart should a later item add a clip (`sheet-page-svg.tsx:149`); the brand items use none today.
- **Wrapper:** `<div className="overflow-hidden rounded-md border border-surf-line-faint">`. Full section width:
  **352 × 174 px** on a computer, **296 × 146 px** on a 360 phone; 7 pt reads at **12.6 px** and 8 pt at **14.4 px** on a
  computer (10.6 / 12.1 on the phone).
- **It shows the pressed layout** and updates at every keystroke and every tap; the tiles show both layouts.
- **Before a logo:** where the logo goes, a dashed rectangle in `palette.placeholder` (a `path` item with `dash`,
  0.265 mm stroke) with `Your logo` centred in 7 pt regular placeholder grey — 4:1 in Logo on Top, square in Logo at
  Left. Drawn **only** by the preview's call (a `placeholder` flag); the sheet builder never receives it (§ 9).
- **Its spoken name** is the SVG's `aria-label` (`Your logo box as it prints on the order form`), set through the page's
  `label` (`sheet-page-svg.tsx:176`). The tiles' copies sit inside `aria-hidden` spans.
- **Font:** importing `SheetPageSvg` brings `sheet-fonts.css` (`sheet-page-svg.tsx:2`), so the preview's letters are the
  PDF's. Because the dialog mounts on every page, the premium section's previews load on demand (§ Open items, 9).

### 9. When the brand draws, and SUMMARY (questions J and M)

- **The brand is active** when the server says the account is premium (D-01, D-05) **and a logo is stored**. Lines with
  no logo do not print, and the founder's logos stay on the walls. *(Claude's discretion — founder may overrule: the
  alternative prints a logo-less name-and-address block.)* Why: the layouts are both defined by a logo; a lines-only
  block would be a third layout D-10 does not have; and it keeps one switch for sheet and bay (M below).
- **A free, signed-out or lapsed shaper** gets today's sheet and today's bay **byte for byte**: `brand: null` on the
  sheet input gives exactly today's items (a test compares a fixture's pages with and without the new field), and the
  bay loads today's two URLs.
- **SUMMARY's screen changes nothing of its own** (`components/summary/order-form-pages.tsx`): the same stacked pages,
  Board Name box, Print Order Form button, `Preparing…` state and failure line. Only the pages' contents change. The
  pages' `aria-label`s are unchanged (`Page 1 of 2 — Custom Surfboard Order`, `e2e/summary-print-pdf.spec.ts:76-77`).
  The logo joins the PDF's picture files through `loadSheetImages` (`sheet-images.ts:31-38`); its existing failure line
  covers it.
- **M — a premium shaper with no logo yet sees the founder's logos in the bay and today's wordmark on the sheet.**
  *(Claude's discretion.)* Blank walls would look broken; the founder's logos are what every shaper has seen.

### 10. The identification strip (question H)

- **Today:** the wordmark is 47.272 mm wide (`L.strip.wordmarkWidthMm`, `order-form-layout.ts:127`), so
  47.272 × 188.77 / 1629.93 = **5.475 mm tall**, 4.291 mm of it above the baseline (`components/wordmark-path.ts:16-22`,
  `wordmarkHeightAboveBaselineMm`, `drawings/wordmark.ts:28-30`). Its box's top sits `baselineFromTopMm − 4.291` below
  the content top: **0.207 mm** on page 2 (baseline 4.498), **−0.547 mm** on the bottom pages (baseline 3.744, the strip
  row 5.277 tall — the wordmark already rises a hair into the sheet padding there).
- **On a branded sheet the shaper's logo takes exactly that box:** its slot is the wordmark's own — left at the content's
  left edge, top at the wordmark's top, **5.475 mm tall, at most 47.272 mm wide**, on page 2 and the bottom pages alike
  (both read the same width; only the baseline differs). Fitted by proportions: width = min(aspect × 5.475, 47.272),
  height = width ÷ aspect, centred in the 5.475 mm height when width-bound (only past 8.63:1). A square logo prints
  5.475 × 5.475 mm; 4:1, 21.9 × 5.475.
- **The board's name starts** 2.117 mm (`wordmarkGapMm`) right of the logo's **actual** right edge, so a square logo
  gives the name 41.8 mm more room; the name's room and ellipsis rule are otherwise unchanged (`order-form-page-2.ts:103-105`).
- Nothing else in the strip changes: figures, rule, heights. The bodies below it do not move
  (`order-form-bottom-pages.ts:327-329`). Part: **`strip-brand-logo`** (image) in place of `strip-logo` (path).
  No new layout entries: the slot is derived from `wordmarkWidthMm` and the wordmark's own proportions.

### 11. The page mark's credit (question I)

- **Recommended and contracted: `Made with www.ShaperAssistant.com`.** *(Claude's discretion — D-12 leaves it.)* A bare
  address on a sheet that carries a shop's logo reads as the shop's website; "Made with" makes it a credit and keeps the
  app with the sheet. The address keeps its own item, link and part (`page-mark-site`), so every page still carries
  exactly one link (`order-form-bottom-pages.test.ts:103`). A new text item, part **`page-mark-credit`**, prints
  `Made with` right-aligned to end one space-width left of the address, at the mark's `microPt`, weight 400, `inkMuted`,
  no link.
- **Room:** page 1 at 9 pt — title `CUSTOM SURFBOARD ORDER` 56.41 mm, credit and address 57.05, `· Page 1 of 2` about
  19 — about 135 of 190.29 mm. Page 2 at 9.626 pt: 42.21 + 61.02 + 20.32 = about 124. No page crowds.
- **Size unchanged** (the mark's own `microPt`), on every page including the Rail Band Reference.
- **A free shaper's page mark is byte-for-byte today's**: no `page-mark-credit` item, the address where it is.

### 12. The bay's four walls (question K)

**Today** (`lib/geometry/shaping-bay.ts:76-78`, `:486-497`; `components/3d/board-scene.ts:669-678`): the space above the
shelves is 2700 − 960 = 1740 mm; the side square is 0.46 × 1740 = **800.4 mm**, centred 1830 mm up the wall; the end
logo is 0.576 × 4000 = **2304 mm** wide with its top at 2700 × (1 − 0.2) = **2160 mm**; the founder's line logo
(8.63:1) is 2304 × 266.8 mm.

**One logo, fitted by its proportions, in the same four places** (D-14):

- **Side walls — inside the 800.4 mm square** (`baySideLogo().sizeMm`), centred where the circle is now (along the
  wall at 0, 1830 mm up): a logo wider than tall takes the square's width (height = 800.4 ÷ aspect); a taller one takes
  its height (width = 800.4 × aspect).
- **End walls — the width `bayEndLogo(aspect)` gives, height capped at 800.4 mm** (the side square's own side, so a square
  logo is the same size on all four walls): a logo at least 2304 ÷ 800.4 = **2.88 times** as wide as tall takes the full
  2304 mm width, height 2304 ÷ aspect; a narrower one is height-bound at 800.4 mm, width 800.4 × aspect. **The top stays
  at 2160 mm** in every case (`bayEndLogo`'s rule).
- **The cap keeps every logo clear of the shelves and strips:** the room from the logo's top (2160) down to the shelf
  tops (`benchTopMm` 960) is 1200 mm; capped at 800.4, the lowest a logo's bottom ever reaches is **1359.6 mm — 399.6 mm
  above the shelves** and 459.6 mm above the strips (`stripHeightMm` 900).

| Logo proportions | Side walls (w × h, mm) | End walls (w × h, mm; bottom edge) |
|------------------|------------------------|-------------------------------------|
| 8.63:1 (the founder's line logo) | 800.4 × 92.7 | 2304 × 266.8; 1893.2 (as today) |
| 4:1 | 800.4 × 200.1 | 2304 × 576.0; 1584.0 |
| 2:1 | 800.4 × 400.2 | 1600.8 × 800.4; 1359.6 |
| 1:1 | 800.4 × 800.4 | 800.4 × 800.4; 1359.6 |
| 1:2 | 400.2 × 800.4 | 400.2 × 800.4; 1359.6 |

- **The two pinned functions stay as they are** (`shaping-bay.test.ts:806`, `:814`). Two new pure functions beside them
  in `lib/geometry/shaping-bay.ts` (Rule 1, no `three`, `components/3d/three-source.test.ts:108`) give the fitted sizes
  from an aspect, built on them: the side fit on `baySideLogo()`, the end fit on `bayEndLogo(aspect)` plus the cap.
- **Everything else about a logo stays:** `LOGO_STANDOFF_MM` 5 off the wall (`board-scene.ts:540`); one
  `MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, visible: false })` per picture (`:651`);
  `SRGBColorSpace` and the renderer's anisotropy on the texture (`:659-660`). There is **no `alphaTest`** today and none
  is added. The data URL loads through the same `TextureLoader.load(url, …)` (`:654`) a `/public` path does.
- **Readiness:** the brand picture is loaded by the same two `logo(…)` calls (once for the side places, once for the end
  places), so `logosToCome = 2` (`:647`) and `data-bay-logos="ready"` (`:756`, waited on by
  `e2e/three-d-bay.spec.ts:934`, `:960`) work unchanged.
- **As uploaded** (D-08): a transparent PNG paints its own colours onto the wall; an opaque logo hangs as a flat sign in
  its own background colour, unlit (as today's logos are), so a white JPG background reads bright in every room.
- **A change while on 3D** (the gear menu opens the dialog over the 3D screen): an upload or removal re-hangs the walls
  without leaving the screen, the view kept; `data-bay-logos` clears and returns to `ready` when the new picture lands.

### 13. The no-room view (question L)

The `logos` group stays beside the room (`board-scene.ts:546`, `:760`), and `setRoom("none")` hides only the room
(`:1101`). On a branded bay the **-X back wall's end place** — today the line logo's
(`:676`, `parent: logos`) — holds the shaper's logo at its end-wall fit; the other three places stay in `room` and go
with it (D-15). The dev-only bare-room hook (`:763`) hides `logos` exactly as today.

### 14. Phones and access (question N)

- **Upright phone (`max-shell:`, below 820 dots):** the dialog is already phone-sized (`dialog.tsx:56`): 328px wide on a
  360 phone, 296px of content. Swatches and buttons share a row (274px); the two tiles stay **side by side** (145px each);
  the five fields and the preview take the full width. No sideways scroll (`e2e/app-settings.spec.ts:290-296`).
- **Sideways phone (short screen):** the dialog scrolls inside itself to Done as today (`e2e/app-settings.spec.ts:327-339`);
  the section only adds height.
- **Touch (`coarse:`):** Upload/Replace Logo…, Keep Logo and Remove Logo are `Button`s (44); the five `Input`s are 44 tall
  with 16px text; the tiles and the Remove Logo… text button carry `coarse:min-h-11`. On opening, the dialog focuses
  itself on a touch pointer, never a field (`app-settings-dialog.tsx:185-186`), so no keyboard leaps up.
- **Screen readers:** the section is named `YOUR BRAND`; the layout group `Layout`, each tile by its spoken name and
  `aria-pressed`; each field by its visible label (the `<label>` wraps it); the status line is polite live; the paper
  swatch's alt is the company name or `Your logo`; the preview is one image with its own name.
- **Reduced motion:** nothing in the section moves. The dialog's own open fade is today's.
- **Width, pointer and height stay three separate switches** (CLAUDE.md § Layout); this section reads none of them in
  JavaScript.

### 15. States

| State | The section | Page 1 box | Strip | Page mark | Bay |
|-------|-------------|------------|-------|-----------|-----|
| Signed out / free / lapsed | Heading + locked line | Today's wordmark | Today's | Today's | Founder's logos |
| Premium, brand unreadable | Heading + unreadable line | Today's | Today's | Today's | Founder's |
| Premium, no logo | `No logo`, Upload Logo…, fields, tiles and preview with the placeholder, the no-logo note | Today's | Today's | Today's | Founder's |
| Premium, reading a picture | Status `Getting your logo ready…`; the old logo (if any) shown until the new one is ready | Unchanged until stored | Unchanged | Unchanged | Unchanged |
| Premium, logo stored | Swatches, Replace Logo…, Remove Logo…, fields, tiles, preview | Brand block, chosen layout | Shaper's logo | `Made with …` | Shaper's logo, four walls |
| Premium, confirming removal | The confirmation in the buttons' place | Brand | Brand | Brand | Brand |
| Premium, upload refused | The error line; the previous logo (or none) kept | Unchanged | Unchanged | Unchanged | Unchanged |

### 16. The pure functions this contract implies (Rule 1 spirit; the planner writes the tests)

- In `components/print-sheets/`: the brand block's items for a layout (fit, close-up, the shrink factor and the floor cut, glyph strip, centring), and
  the strip's logo slot from an aspect — pure, no React, measured with `sheet-text.ts`, tested against the numbers in § 6
  and § 10.
- The pre-selection rule (aspect ≥ 2 → top) and the line clean-up (trim, length cap) in the brand preference's reader,
  beside its allow-list, following `lib/units-preference.ts:36-45`.
- In `lib/geometry/shaping-bay.ts`: the side and end fits from an aspect (§ 12), tested against the table there.
- The browser-side resize (canvas, PNG, the 1024 → 768 → 512 ladder, the cap) lives outside `lib/geometry/` (it uses
  browser APIs) behind a small function whose size decisions are pure and unit-tested.

---

## Where this contract reads CONTEXT one way of two

None of these changes a locked decision; each is a reading the founder can reverse.

| Decision | Reading here | The other reading |
|----------|--------------|-------------------|
| D-10 "two tiles … each showing a preview" and D-16 "a preview of the order-form block" | Both: two small tiles drawing both layouts, plus one readable preview of the chosen one | The tiles are the only previews |
| D-11 "an empty line closes up" | Lines with no logo do not print at all (§ 9) | A lines-only block prints without a logo |
| D-14 "scaled into the room each place has" | Side walls fit into the 800.4 mm square, so a wide logo is 800 mm across there and 2304 on the end walls | The side place widens for a wide logo to the end walls' 2304 mm, so a wide logo is one size on all four walls |
| D-12 "a small line at the foot of each page" | The page mark's existing address, prefixed `Made with` | The address as it stands, unchanged |

---

## Discretion calls

Every call this contract made where CONTEXT left the choice to Claude. ★ marks the ones the founder would most likely
want to see on one card.

| # | Call | Made | Alternative |
|---|------|------|-------------|
| 1 ★ | Credit on a branded sheet's page mark | `Made with www.ShaperAssistant.com` — **the founder agreed, 2026-12-07** | The address as it stands |
| 2 ★ | Pre-selected layout before the shaper picks | Logo on Top when the logo is ≥ 2× as wide as tall, else Logo at Left; Top with no logo | A different threshold (1.5, 2.5), or always Top |
| 3 ★ | A premium shaper with lines but no logo | Nothing prints and the bay keeps the founder's logos until a logo is uploaded — **the founder agreed, 2026-12-07** | A lines-only block in the box |
| 4 ★ | Side walls with a wide logo | Fitted into the 800.4 mm square (a 4:1 logo is 800 × 200 mm there, 2304 × 576 on the end walls) — **the founder agreed, 2026-12-07** | Widen the side place to 2304 mm so a wide logo matches the end walls |
| 5 | End walls with a tall or square logo | Height capped at 800.4 mm (the side square), top kept at 2160 mm, ≥ 399.6 mm above the shelves | Cap at the full 1200 mm to the shelf tops |
| 6 ★ | Where YOUR BRAND sits in the dialog | Last, after the fit groups, behind a hairline | First, above UNITS |
| 7 | The locked line | One line for free, signed-out and lapsed shapers | A second line for a lapsed shaper ("your brand is kept") |
| 8 ★ | Paper type | Name 8 pt bold, other lines 7 pt regular, all in ink, at full size; the block shrinks together to a 5 pt floor when a line is too wide (row 11) | Larger type with fewer lines allowed |
| 9 | Logo on Top behaviour | Logo grows into room the lines leave; lines centred under it | A fixed logo band; left-aligned lines |
| 10 | Logo at Left | Logo at most 22 mm wide; lines left-aligned beside its actual edge | A wider logo square (24 mm leaves 35.05 mm for the lines) |
| 11 ★ | A line too long for the box | **The founder ruled, 2026-12-07: shrink the whole block to fit** (one factor, 5 pt floor, then `…`); a note in settings says so | Claude had recommended cut with `…`, never shrunk |
| 12 | Characters with no letter in the sheet's typeface | Left off the print, named in a note | Refused while typing |
| 13 | The stored picture | PNG, long side ≤ 1024 px (never enlarged), ladder to 768 and 512, cap 500,000 characters, 20 MB raw cap, small-logo note under 512 px | Other bounds |
| 14 | Remove Logo | Confirms in place (Keep Logo / Remove Logo, accent fill) | No confirmation; or a second dialog |
| 15 | Seeing transparency | Two swatches, on paper and on the bay's wall colour | A checkerboard behind one thumbnail |
| 16 | Tile semantics | Pressed-button group like Units and Theme | A radio group |
| 17 | Tile and block names | `Logo on Top` / `Logo at Left`; blocks `Logo`, `Layout`, `On the Order Form` | `Wide Logo` / `Tall or Square Logo` |
| 18 | Field lengths | 60, 30, 60, 60, 80 characters | Other caps |
| 19 | Order of the blocks | Logo, the five lines, Layout, the preview | Preview first |
| 20 | Menu subtitle | `Units, theme, makers, fit, tips, brand` (fits the menu's width) | Leave today's subtitle |
| 21 | A premium shaper's bay with no logo | The founder's logos, as today | Bare walls |

---

## Open items for the planner

None blocks the plan; each needs a code decision.

1. **The premium reader** (D-01): one function, one file, read on the server. Reading Clerk public metadata through
   `auth()`'s session claims costs nothing per request but needs the founder to add the metadata to the session token in
   the Clerk dashboard (and a change shows within the token's refresh, about a minute); `currentUser()` needs no dashboard
   change but makes a Clerk API call on every page, since the root layout resolves every preference
   (`app/layout.tsx:74-82`). No code reads metadata today (facts § 4).
2. **Where the brand joins the sheet:** a `brand: SheetBrand | null` field on `OrderFormSheetInput`
   (`components/print-sheets/order-form-input.ts:22-56`) — logo text, pixel size, layout, five lines; `null` gives
   today's pages exactly. Every fixture in `__fixtures__/order-form-inputs.ts` defaults it to `null`; the hand-listed memo
   dependencies in `use-order-form-sheet-input.ts:88-131` gain it; the brand arrives from a new client provider fed by a
   root-layout handoff, beside the other five (`app/layout.tsx:74-82`, `:141-167`).
3. **The logo as a PDF picture:** `loadSheetImages` fetches each `src` (`sheet-images.ts:11-38`) and jsPDF uses `src` as
   the picture's alias (`sheet-pdf.ts:133`). A 500,000-character data URL works as both but is wasteful; a short key
   (e.g. `brand-logo`) resolved from the provider is cleaner. The sheet's test twin (`__fixtures__/sheet-images-from-disk.ts`)
   needs a fixture logo.
4. **The migration (0014):** additive, nullable, on `user_preferences` — keep the logo text in its own column (so a line
   edit never re-sends it and no other read selects it, `lib/db/schema.ts:13-38`) and the rest (layout, five lines, the
   logo's pixel size) in a second. **Production first, before the deploy** (CLAUDE.md § Database).
5. **Export my designs must leave the brand out:** `exportMyDesigns` (`app/actions/account.ts:89`) copies every
   preference column through `settingsForExport` (`lib/account/account-data.ts:49-57`, "so a column added later travels
   too"). Drop the brand columns there and test it; the import already never reads settings
   (`lib/account/import-designs.ts:12`).
6. **`lib/db/ownership.test.ts:16-24`** hard-codes the action files and their exports; the new brand action file joins
   it. Its saves check premium on the server too (§ 3).
7. **A premium account in the browser suite:** none exists (Playwright runs on fake Clerk keys, `playwright.config.ts`).
   The planner designs a seam (a non-production hook in the spirit of `__shaper3dBareRoom`, `board-scene.ts:763`, or a
   handoff override) so `brand-logo`, `strip-brand-logo`, `page-mark-credit` and the bay's walls are provable; the free
   path is provable today and must stay byte-identical (`e2e/summary-logo.spec.ts:88-116`,
   `order-form-page-1.test.ts:147-149`, `:180`).
8. **Two specs pin today's menu subtitle**: `e2e/app-settings.spec.ts:36` and `e2e/fit-defaults.spec.ts:109` (with
   `components/settings-menu.tsx:93`); `e2e/phone-sideways-top-bar.spec.ts:267` and `components/design/phone-menu.tsx:12`
   only quote it in comments (corrected by the planning research, 2026-12-07).
9. **Bundle weight:** the dialog mounts on every page (`app/layout.tsx:154`). The premium section's previews pull the
   page-1 builder, `sheet-font-metrics.json` (32 KB) and `sheet-fonts.css` into it; load that part on demand so free
   shapers and every page do not carry it.
10. **The bay handle:** a method to swap the logo (also on `NOOP_HANDLE`, `board-scene.ts:362`), replayed from a ref after
    mount like `setRoom` (`components/3d/three-d-screen.tsx:603-619`); `ThreeDScreen` takes the brand from the provider.
11. **Copy elsewhere:** the Your data page's settings line (`components/account/your-data-copy.ts:110`) and its test; the
    privacy paragraph (§ Copywriting); the vendor table's Neon row (`content/legal/privacy.md:42`, "Your designs, account
    ID") may want "and your brand" — the founder's wording call.
12. **Real-device checks:** an iPhone's Photo Library pick arrives as a JPEG (HEIC transcoded) and the right way up; the
    picker opens from inside the dialog on iPhone Safari and the Home Screen app; a 1024-pixel logo prints crisp on the
    founder's printer.

## Amended by the planning research (2026-12-07)

Read with the sections above; where the two differ, this block wins (19-RESEARCH.md has the measurements).

1. **§ 7, the shrink rule (D-25):** the cut must fire only when the raw factor is below the 5 ÷ 7 floor. A naive builder that shrinks and then always calls `fitWithEllipsis` cuts the very line it fitted (a 7 × 10⁻¹⁵ mm float overshoot, measured) — research Pitfall 1.
2. **§ 2, the ladder (D-19):** stays 1024 → 768 → 512 with the 500,000-character cap; a phone photo still over at 512 is refused with the too-much-detail line. The rungs are not monotonic (a 900-px square logo encodes larger at 768 than at its own size), so every distinct rung is measured and the first under the cap wins; a rung whose pixel size equals the previous is skipped.
3. **§ 2, SVG:** never `createImageBitmap` (throws in both engines); the aspect comes from `viewBox` (else `width`/`height`) and the picture is drawn through `<img>` at the rung's size, so a vector stays crisp; an SVG with neither gets the couldn't-be-opened line, never a 300 × 150 guess.
4. **§ 2, the picker:** `accept="image/jpeg,image/png,image/svg+xml"` — JPEG first, so an iPhone's HEIC photo is transcoded to a JPEG rather than a PNG (cited WebKit behaviour; the real-device check stays).
5. **§ 3, the write queue:** `createPreferenceWriteQueue` gains an optional `onGiveUp` so the logo's save-failed line can show; every other caller is unchanged.
6. **§ 3, storage:** nine nullable columns on `user_preferences` (migration 0014): `brand_logo`, `brand_logo_width`, `brand_logo_height`, `brand_layout`, `brand_name`, `brand_phone`, `brand_address_1`, `brand_address_2`, `brand_contact` — the logo and its size written in one statement by `saveBrandLogo`, the rest as per-field patches by `saveBrandPreference` (both in `app/actions/brand.ts`). The brand reaches the client as a sixth root-layout handoff and provider (`BrandProvider`), with `activeBrand` = premium and a logo stored (D-23).
7. **§ 8, § 9, the preview's weight:** the brand block lives in its own light module (`components/print-sheets/order-form-brand.ts`, built only on `sheet-text`, `sheet-page` and `order-form-layout`: about 39 KB minified) and the premium section loads through `next/dynamic`; pulling the page-1 builder into the always-mounted dialog would cost about 370 KB.
8. **§ 2, Esc during the confirmation:** handled through Base UI's own `onOpenChange(open, details)` — `details.reason === "escape-key"` → `details.cancel()` — proven headless; an inner `stopPropagation` is not reliable under Next's document-level React root.
9. **§ 9, the PDF:** the logo's data URL is the `image` item's `src` itself; jsPDF keeps the transparency (an SMask), stores the picture once across pages, and the on-screen SVG renderer needs no change. The test twin `sheet-images-from-disk.ts` gains a `data:` branch.
10. **§ 12, the bay:** the initial brand is passed into `mountBoardScene` (no flash of the founder's logos) and a generation token guards each loader callback; a change of aspect rebuilds the logo planes rather than swapping only the material's map.
11. **Open item 1 (D-20):** `isPremiumClaims(sessionClaims)` in `lib/premium.ts` reads `metadata.plan === "pro"`; the founder's dashboard steps are in research Pattern 1.
12. **Open item 7:** the browser suite's premium seam is a dev-only `SHAPER_BRAND_STAND_IN` flag plus a `shaper-brand-stand-in` cookie read by the layout's resolver for a signed-out caller only (the practice rack's pattern), proven dead in a production build by an `e2e/prod` spec.
13. **Open item 11 (D-21):** the Neon row of the privacy table reads "Your designs, your brand, account ID".

### Added by the planning (2026-12-07, the eight plans)

Text only; each is already written into the plan named.

14. **E01–E16, test hooks (19-06, 19-07, 19-05):** the browser tests read `data-app-settings-brand`, `data-brand-locked`, `data-brand-logo-box`, `data-brand-field`, `data-brand-preview`, `data-brand-note`, `data-brand-logo-status` and `data-brand-remove-confirm` in the settings, and `data-bay-logo-source="brand" | "founder"` on the 3D host. None is styling; none changes what a shaper sees.
15. **Open item 7, the stand-in (19-01):** beyond the research's four choices the dev-only stand-in also offers `wide-left`, `square-long`, `too-long`, `tall` and `very-wide`, and a second dev-only cookie `shaper-brand-stand-in-save=fail` makes a save fail on purpose so E02's and E04's save-failed line can be proven. All of it is dead in a production build (`e2e/prod/brand-stand-in.spec.ts`).
16. **E08, the preview (19-06):** two sheet parts exist for the settings preview alone, `brand-placeholder` and `brand-placeholder-label`, drawn where the logo will sit until one is uploaded. They never reach the printed form.
17. **E04, a failed remove (19-07):** when removing the logo fails to save, the status line reuses the upload's save-failed sentence. No new copy.
18. **E03, split across plans:** 19-06 covers no logo, logo shown and the broken-picture backstop; 19-07 covers the loading state while a picture is resized.
19. **E05, the status line (19-07):** the `role="status"` line is always in the page, empty when there is nothing to say, so a screen reader hears each change. When a picked file carries no MIME type, its extension (.png, .jpg, .jpeg or .svg) decides whether it is accepted.
20. **E16, the privacy page's date (19-02, 19-08):** the effective date stays "October 10, 2026" when the paragraph is written; 19-08's last checkpoint asks the founder whether it should move.
21. **§ 6 figures, corrected by research § K:** one line reads 3.41 mm of block and leaves 21.24 mm for the logo (not 3.33 / 21.32); the 8.63:1 wordmark at one line fits 61.17 × 7.08 mm (not 7.09). The table in § 6 already carries the corrected figures.

### Added at 19-07's look (2026-12-08, plan 19-09)

The founder approved 19-07's logo controls as built and asked for two more things, ruled as D-26 (a second, optional
logo for the walls) and D-27 (a note under the five lines). This block is the contract for both and wins over § 2, § 12,
§ 13 and the Copywriting Contract where they differ. Every string below is shown character for character: Title Case
buttons, the `…` character (U+2026), straight apostrophes, American spelling. Widths are measured with the app's own text
metrics (`textWidthMm`, 13.33 px per 10 pt) at the type sizes 19-07 shipped.

22. **§ 2, the logo block becomes two rows (D-26).** Under the `Logo` label: the **Paper row**, then the **Wall row**,
    each `flex flex-wrap items-start gap-3` holding (a) a column with the 64-px swatch and its caption under it — `Paper`
    or `Wall`, shown in every state, the dashed `No logo` box included; (b) the row's buttons, or its question when open;
    (c) the row's hidden picker; (d) the row's own status line across the row's full width (`basis-full`, empty when there
    is nothing to say). The Paper row is 19-07's in every behaviour: its swatch shows the paper logo on white, or `No logo`.
    The Wall row is at most 64 + 12 + 158.5 = 234.5 px wide (with `Replace Wall Logo…`), inside a 360 phone's 296 px.
23. **The Wall swatch (D-26).** On the wall colour (`bg-(--surf-3d-room-wall)`): the wall logo when one is stored (its
    `alt` is `Your wall logo`); otherwise the paper logo, as 19-06 drew it (`alt=""`, `aria-hidden`); otherwise the dashed
    `No logo` box. A wall logo that fails to show falls back the same way (the backstop of E03, for the wall).
24. **The Wall row's buttons.** `Upload Wall Logo…` while no wall logo is stored — even while the swatch shows the paper
    logo — and `Replace Wall Logo…` once one is; the same outline button, opening the picker inside the tap. `Remove Wall
    Logo…` (a wall logo stored only), the same warning-ink text button as `Remove Logo…`. The same picker (`accept`
    JPEG first, no `capture`), the same resize ladder and cap (D-19), the same four refusals (D-07). A wall logo applies
    at once to the swatch and the bay and saves behind (D-16).
25. **Remove Wall Logo…'s question (in place, like 19-07's).** Question `Remove your wall logo?`. Line, chosen by what the
    walls go back to: with a paper logo stored, `The 3D bay's walls go back to your paper logo. Your order forms don't
    change.`; with none, `The 3D bay's walls go back to Shaper Assistant's own logo. Your order forms don't change.`
    Buttons `Keep Wall Logo` (outline, first, focused when the question opens) · `Remove Wall Logo` (the accent fill).
    Keep returns focus to `Remove Wall Logo…`; Remove clears the wall logo — the swatch shows the paper logo or `No logo` —
    and moves focus to `Upload Wall Logo…`. Esc closes the question and keeps the settings open (Amended 8). One question
    at a time: opening one row's question closes the other's. The two buttons measure 126.7 + 8 + 146.5 = 281.2 px, so in
    their `flex flex-wrap gap-2` row they sit on two lines on a phone and beside the swatch on a computer where the
    question's column allows, never overflowing (E04's rule).
26. **Remove Logo…'s line while a wall logo is stored.** `Your order forms go back to Shaper Assistant's own logo. Your
    wall logo stays in the 3D bay, and your lines are kept.` With no wall logo, 19-07's line is unchanged.
27. **The bay (D-26 with D-14, D-15, D-23, D-24).** For a premium shaper the walls hang the **wall logo** whenever one is
    stored — on all four walls in both rooms, and alone on the back wall with the room hidden (§ 13) — else the **paper
    logo** exactly as 19-05 built it, else the **founder's logos** (D-23). A free, signed-out or lapsed shaper's bay is
    today's whatever is stored (R5). The fits in § 12 do not change (D-24): a wall logo is fitted by its own shape, as a
    paper logo is. **Only a wall logo stored, no paper logo:** the walls hang the wall logo and the order form prints
    today's free page 1 — the paper brand draws only with a paper logo (D-23 as built) — shown in the pictures
    `19-09-bay-wall-only-desktop.png` and `19-09-summary-wall-only-desktop.png`.
28. **The preview's no-logo note while only a wall logo is stored.** `Upload a logo to put your brand on the order form.`
    (the bay already carries the wall logo). Otherwise the note is unchanged.
29. **The note under the five lines (D-27).** `All five lines are optional. Lines that fit the box print at full size;
    with Logo on Top, fewer lines leave more room for the logo.` — 12 px in muted ink (`text-xs text-surf-ink-muted`),
    the last item of the five fields' column: under `Email or Website`, above `Layout`. Every premium shaper sees it, in
    every logo state; the locked and unreadable sections never show it. 131 characters, 697.9 px at 12 px: two lines in
    the computer's 352 px, three in a 360 phone's 296 px.
30. **Unchanged by the wall logo:** the hint under `YOUR BRAND`, the two layout tiles, the preview (the paper logo), the
    printed order form, the strip and page mark, and the privacy paragraph (E16: "If you add a logo …" stays true of each
    logo, and both are used only on the shaper's own order forms and 3D bay).
31. **Test hooks.** `data-brand-logo-row="paper" | "wall"`; the Paper row keeps `data-brand-logo-box` (`empty` | `stored`,
    now on the Paper box alone), `data-brand-logo-input`, `data-brand-logo-status` and `data-brand-remove-confirm`; the
    Wall row has `data-brand-wall-logo-box` (`empty` | `paper` | `stored`), `data-brand-wall-logo-input`,
    `data-brand-wall-logo-status` and `data-brand-wall-remove-confirm`; the note `data-brand-lines-note`; the 3D host
    `data-bay-brand-logo="paper" | "wall"` beside `data-bay-logo-source="brand"`, absent while the founder's logos hang.
    None is styling.
32. **The stand-in.** Two more dev-only choices: `wide-white-wall` (the wide paper logo and a white 1024 × 512 wall logo
    with a see-through bar, `lib/brand/__fixtures__/logo-wall-white.png`) and `wall-only` (that wall logo, no paper logo).
    Dead in a production build like the rest (`e2e/prod/brand-stand-in.spec.ts`).

33. **The Wall row's hint line (D-28, the founder at the plan's approval, 2026-12-08).** `A simple white logo on a see-through background looks best on the walls.` — 12 px in muted ink (`text-xs text-surf-ink-muted`), the last item of the Wall row (`basis-full`, under its buttons and its status line), `data-brand-wall-note`. Every premium shaper sees it in every wall-logo state — empty, paper shown, or a wall logo stored; the locked and unreadable sections never show it. 72 characters, one line on a computer, two on a 360 phone. The Paper row has no such line.

**Copywriting Contract rows added by this block** (the section, top to bottom, premium):

| Place | Copy |
|-------|------|
| Wall swatch `alt` (a wall logo stored) | `Your wall logo` |
| Wall row's upload button | `Upload Wall Logo…` / `Replace Wall Logo…` |
| Wall row's remove trigger (a wall logo stored) | `Remove Wall Logo…` |
| Wall confirmation, question | `Remove your wall logo?` |
| Wall confirmation, line (a paper logo stored) | `The 3D bay's walls go back to your paper logo. Your order forms don't change.` |
| Wall confirmation, line (no paper logo) | `The 3D bay's walls go back to Shaper Assistant's own logo. Your order forms don't change.` |
| Wall confirmation, buttons | `Keep Wall Logo` (outline, first, takes focus) · `Remove Wall Logo` (accent fill) |
| Paper confirmation, line (a wall logo stored) | `Your order forms go back to Shaper Assistant's own logo. Your wall logo stays in the 3D bay, and your lines are kept.` |
| Wall row's hint line (D-28) | `A simple white logo on a see-through background looks best on the walls.` |
| Note under the five lines (D-27) | `All five lines are optional. Lines that fit the box print at full size; with Logo on Top, fewer lines leave more room for the logo.` |
| Note under the preview, only with no paper logo and a wall logo stored | `Upload a logo to put your brand on the order form.` |

**The Wall row's status line** (its own `role="status" aria-live="polite"` line, the same place and ink rules as § "The
logo's status line"):

| When | Copy | Ink |
|------|------|-----|
| A picked file is being read and resized | `Getting your wall logo ready…` | muted |
| Not a PNG, JPG or SVG; over 20 MB; couldn't be opened; too much detail at 512 pixels | the paper row's four lines, word for word (§ "The logo's status line") | warning |
| Stored, but the picture's long side was under 512 pixels | `This logo is small, so it may look a little soft on the walls. A picture at least 1024 pixels across looks sharper.` | muted |
| The account write failed after the retry ladder (also for a removal) | `Your wall logo couldn't be saved. Check your connection and try again.` | warning |

### Added at the code review (2026-12-08)

The phase's code review (19-REVIEW.md, WR-01 and WR-02) found that a typed line could fail to save, or be refused by the
server, with nothing said, as a logo's save-failed line already says. This block adds the lines' own line and the rule
that a refused save is not retried. Text only; the strings are character for character, straight apostrophe, American
spelling.

34. **The lines' save-failed line (WR-02).** `Your lines couldn't be saved. Check your connection and try again.` — one
    status line under the five fields (under `Email or Website`), above the D-27 note, `role="status" aria-live="polite"`,
    12 px in warning ink (`text-xs text-surf-warning-ink`, the logo's save-failed ink), test hook
    `data-brand-lines-status` (`save-failed` while shown, empty otherwise). Always in the page and empty when there is
    nothing to say, so a screen reader hears it appear; an empty line adds no height. It shows when a save of the lines or
    the layout could not be kept — after the retry ladder runs out on a network failure, **or at once when the server
    refuses the save** (the shaper's plan lapsed, the sign-in ended, or the payload was refused: a refused save shows the
    save-failed line at once, with no retries, because trying again will not change the answer) — and clears the next time
    any line or the layout changes. The unsent lines are kept and are sent with the next change. The same rule holds for
    the two logo rows: a refused logo save shows that row's save-failed line (`Your logo couldn't be saved…` /
    `Your wall logo couldn't be saved…`) at once. The locked and unreadable sections never show it.

**Copywriting Contract row added by this block** (the section, premium):

| Place | Copy |
|-------|------|
| The lines' save-failed line (under the five fields, above the D-27 note; warning ink) | `Your lines couldn't be saved. Check your connection and try again.` |

---

## UI Considerations

Probed 2026-12-07 with `ui-consideration-probe.cjs` over the sixteen surfaces below (authored kinds, no heuristic classification). Coverage: 64 applicable considerations, 64 resolved (59 explicit, 5 backstop), 0 unresolved, none dismissed. **Explicit** = the contract states a rule the planner can test; **backstop** = the contract implies one and the planner makes the call named in the row.

### E01 — YOUR BRAND, locked

_Kinds: static-content._ the section's heading and its one premium-feature line for a free, signed-out or lapsed shaper, and the unreadable line for a premium shaper whose brand could not be read.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | The locked line is one `<p>` in the heading block; it wraps inside the dialog's content width (296px on a 360 phone, 352px on a computer) and is never clipped — the same `mt-1 text-xs` hint pattern the fit groups use (§ 1). |
| Long text | explicit | Fixed copy, two sentences (§ Copywriting); no shaper text reaches it. The unreadable-brand variant is one sentence and wraps the same way. |

### E02 — Upload Logo… / Replace Logo… and the file picker

_Kinds: form, interactive-control._ the outline button that opens a PNG, JPG or SVG picker inside the tap and turns the pick into a stored PNG of at most 1024 pixels.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | A cancelled picker leaves everything as it was: the input is emptied at once, the status line stays empty, the stored logo (or `No logo`) is untouched (§ 2). |
| Loading / in-flight | explicit | From the pick until the resized PNG is ready the status line reads `Getting your logo ready…` in muted ink and the previous logo (or the `No logo` box) stays on screen (§ 15, row 'reading a picture'). |
| Error / failure | explicit | Four refusals (not a picture, over 20 MB, couldn't be opened, too much detail) and one failed save each have their own warning-ink line in § 'The logo's status line'; the previous logo is kept and nothing is stored. |
| Partial / incomplete | explicit | The resize ladder (1024 → 768 → 512) either stores one complete PNG with its pixel size or refuses with the too-much-detail line; a half-stored logo cannot exist, and the lines and layout are untouched by a logo pick (§ 2, § 3). |
| Long text | explicit | The button carries only `Upload Logo…` / `Replace Logo…` (120 / 126px measured); no typed text reaches it. The file's own name is never shown. |

### E03 — The logo swatches

_Kinds: media._ the stored logo shown twice at 64px, on white paper and on the bay's wall colour, or the dashed `No logo` box.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | No logo stored: one 64px box, `rounded-md border border-dashed border-surf-line`, with `No logo` centred in 11px muted ink (§ 2). |
| Loading / in-flight | explicit | While a new picture is being read the swatches keep the old logo (or the `No logo` box) until the new PNG is ready; the swap is one frame, with no spinner inside a swatch (§ 15). |
| Error / failure | backstop | If a stored data URL ever fails to decode in the `<img>` (a damaged account value), the swatch shows the dashed `No logo` box and the section behaves as 'no logo' until Replace Logo… stores a new one — the planner wires the `<img>` `onError` to that state. |
| Populated | explicit | Two 64px swatches 8px apart, Paper on white and Wall on `--surf-3d-room-wall`, the logo `object-contain` inside a 4px inset, 11px muted captions 4px beneath (§ 2); the Paper swatch's `alt` is the typed name or `Your logo`, the Wall copy is `aria-hidden`. |

### E04 — Remove Logo… and its in-place confirmation

_Kinds: interactive-control._ the warning-ink text button that swaps the buttons for `Remove your logo?` with Keep Logo and Remove Logo.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | Removal is optimistic: on Remove Logo (confirm) the block shows `No logo` at once and focus goes to Upload Logo…; the account write runs behind through the preference write queue (§ 3, § What triggers what). |
| Error / failure | backstop | If the removal's write gives up after the retry ladder, the status line shows the save-failed line in warning ink and the logo comes back on the next load; the planner may word a removal-specific line (`Your logo couldn't be removed…`) rather than reuse the upload's. |
| Long text | explicit | Fixed copy only: `Remove your logo?`, one explanatory sentence, `Keep Logo` and `Remove Logo`; the two buttons sit in a `flex flex-wrap gap-2` row so they drop to two lines rather than overflow on any width (§ 2). |

### E05 — The logo's status line

_Kinds: static-content._ one polite live line for reading, four refusals, the small-logo note and a failed save.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | The status line is the logo row's last child at `basis-full`, so it wraps across the section's full width (296 / 352px) beneath the swatches and buttons and never widens the buttons column (§ 2). |
| Long text | explicit | Seven fixed strings (§ 'The logo's status line'); the longest (the small-logo note, 111 characters) wraps to three lines of 12px text on a 360 phone and two on a computer. |

### E06 — The five brand fields

_Kinds: form._ Company or Shaper Name, Phone, Address Line 1, Address Line 2 and Email or Website, free text with length caps, saved on blur, Enter or close.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | All five fields are optional (D-11); an empty field shows its placeholder on screen and draws nothing on paper — the next line moves up (§ 4, § 7). |
| Loading / in-flight | explicit | The saved values arrive with the page (the root layout's preference handoff), so the fields are filled on first paint with no spinner; while a save is in flight the field keeps what was typed (§ 3, § 4). |
| Error / failure | explicit | A line's save retries silently through the preference write queue like Units and the fit defaults; no error line is shown for a line (§ 3). The server refuses a non-premium write quietly (D-05). |
| Partial / incomplete | explicit | Any subset of the five lines prints: only non-empty lines are drawn, in their fixed order, with no blank band where a missing one would be (§ 6, § 7). |
| Long text | explicit | `maxLength` 60 / 30 / 60 / 60 / 80 caps what is stored; on paper a line wider than its room shrinks the whole block to fit, to a 5 pt floor, then ends in `…`; the preview's drawn-smaller and cut-line notes name it (§ 4, § 7). |

### E07 — The layout tiles

_Kinds: interactive-control, media._ two pressed-button tiles, Logo on Top and Logo at Left, each drawing the shaper's block in that layout.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Before a logo is uploaded both tiles draw their layout with a dashed placeholder rectangle where the logo goes (4:1 in Logo on Top, square in Logo at Left) and the typed lines if any (§ 5, § 8). |
| Loading / in-flight | explicit | While a picture is being read the tiles keep the previous logo; they redraw in one frame when the new PNG is ready (§ 15). |
| Error / failure | explicit | A refused upload leaves both tiles unchanged (§ 15, row 'upload refused'). |
| Populated | explicit | Each tile's picture is the real brand block drawn by `SheetPageSvg`: 173 × 86px on a computer, 145 × 72px on a 360 phone; the pressed one carries `ring-2 ring-surf-accent-ink` and the tick badge (§ 5). |
| Long text | explicit | Tile labels are fixed (`Logo on Top` 65.9px, `Logo at Left` 62.4px under a 145px tile); typed lines inside the picture follow the paper's shrink-then-cut rule, so no text can grow a tile (§ 5, § 7). |

### E08 — The order-form preview and its notes

_Kinds: media, static-content._ the chosen layout's box drawn by the sheet's own renderer at the section's width, with the drawn-smaller, cut-line, missing-character and no-logo notes.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | No logo: the placeholder rectangle with `Your logo` in placeholder grey, and the no-logo note beneath (§ 8, § Copywriting). |
| Loading / in-flight | explicit | The preview keeps the previous state while a picture is read; it redraws from the draft at every keystroke and tap (§ What triggers what). |
| Error / failure | explicit | A refused upload leaves the preview unchanged; a failed line save never shows in the preview (lines retry silently) (§ 3, § 15). |
| Populated | explicit | The chosen layout's box, 352 × 174px on a computer and 296 × 146px on a 360 phone, drawn by the same builder and renderer as the sheet so 7 pt reads at 12.6px (§ 8). |
| Overflow / truncation | explicit | The SVG is `width: 100%` inside an `overflow-hidden rounded-md` wrapper and scales to it; the box's contents are fitted by the paper rules, so nothing can overflow the preview (§ 8). |
| Long text | explicit | A block drawn smaller shows so in the preview with the drawn-smaller note beneath; a line cut at the 5 pt floor shows its `…` with the cut-line note; unprintable characters are stripped and named in a third note (§ 7, § 8). |

### E09 — Page 1's brand block, Logo on Top

_Kinds: media, static-content._ the shaper's logo above up to five centred lines inside today's logo box on the printed form and SUMMARY's page.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | No brand active (no logo, or not premium): page 1 prints today's wordmark byte for byte (§ 9). A logo with no lines fills the whole 61.168 × 26.241 mm room, centred (§ 6). |
| Loading / in-flight | explicit | The PDF waits for `loadSheetImages` like every sheet picture (`Preparing…` on SUMMARY); the on-screen SVG `<image>` reads the inline data URL, so there is no separate loading state for the box (§ 9). |
| Error / failure | backstop | A logo that cannot be fetched for the PDF falls under `loadSheetImages`' existing failure line on SUMMARY; the planner decides whether the PDF should then print with the lines alone or stop — the contract prefers stopping with the existing line, never a sheet with a silently missing logo. |
| Populated | explicit | Logo on Top with five lines: the logo at most 61.168 mm wide and 9.05 mm tall, a 1.588 mm gap, the name at 8 pt bold then four 7 pt lines, the whole block centred in the room (§ 6, measured table). |
| Overflow / truncation | explicit | The logo is fitted by proportion inside the room the lines leave (never stretched, never enlarged) and each line's room is the full 61.168 mm; the `logo-box` rect is unchanged, so nothing crosses it (§ 6). |
| Long text | explicit | A line wider than 61.168 mm shrinks the block to fit (5 pt floor, then `…`) — the 40-character address (49.41 mm) fits at full size, so shrinking is rare in this layout (§ 6, § 7). |

### E10 — Page 1's brand block, Logo at Left

_Kinds: media, static-content._ the shaper's logo at the box's left with up to five left-aligned lines beside it.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Same as Logo on Top: no brand → today's wordmark; a logo with no lines fills the room (§ 6, § 9). |
| Loading / in-flight | explicit | Same picture path as Logo on Top: `loadSheetImages` for the PDF, the inline data URL on screen (§ 9). |
| Error / failure | backstop | Same as Logo on Top: `loadSheetImages`' existing failure line; the planner decides stop-or-print-without, with the contract preferring the existing line. |
| Populated | explicit | The logo at most 22 mm wide and 26.241 mm tall at the room's left, the lines 2.117 mm right of its actual edge, left-aligned, the block centred vertically; 37.05 mm of line room beside a square logo (§ 6). |
| Overflow / truncation | explicit | The logo never exceeds 22 × 26.241 mm; the lines take only the room beside it, so the box's border is never crossed (§ 6). |
| Long text | explicit | Beside a square logo the 31-character name (46.01 mm) and the 40-character address (49.41 mm) shrink the block to a factor of 0.75 (lines at 5.25 pt, above the floor); the preview's note points to the other layout (§ 6, § 7). |

### E11 — The strip's brand logo

_Kinds: media._ the shaper's logo in the wordmark's 47.272 × 5.475 mm slot on page 2 and every bottom-contour page, the board's name moving left to follow it.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | No brand: the strip prints today's wordmark path (`strip-logo`) and the name at today's x (§ 10). |
| Loading / in-flight | explicit | The same data URL as page 1, loaded once by `loadSheetImages` for the PDF and inline on screen (§ 9, § 10). |
| Error / failure | backstop | Covered by the same `loadSheetImages` failure path as page 1's logo; one picture, one failure line. |
| Populated | explicit | The logo fills the wordmark's slot: 5.475 mm tall, at most 47.272 mm wide, fitted by proportion, on page 2 and every bottom page; the board's name starts 2.117 mm right of the logo's actual edge (§ 10). |

### E12 — The page mark's credit

_Kinds: static-content._ `Made with` before the site address at the foot of every page of a branded sheet.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | Measured room: page 1 about 135 of 190.29 mm, page 2 about 124 mm; `Made with` is a right-aligned text item ending one space left of the address, so the mark never crowds the title (§ 11). |
| Long text | explicit | Fixed copy (`Made with`, 57.05 mm with the address at 9 pt); no shaper text enters the page mark (§ 11). |

### E13 — The bay's four wall logos

_Kinds: media._ the shaper's one logo fitted by its proportions into the two side squares and the two end-wall places.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | No logo stored, or not premium: the bay loads today's two logo files, so the walls look exactly as today (§ 9, § 12). |
| Loading / in-flight | explicit | Each wall picture stays `visible: false` until its texture has loaded; `logosToCome = 2` and `data-bay-logos="ready"` fire exactly as today, since the brand loads through the same two `logo(…)` calls (§ 12). |
| Error / failure | explicit | A wall whose picture never arrives stays bare, the bay's existing rule (`board-scene.ts:644` comment); the room, lights and board are unaffected. |
| Populated | explicit | Side walls: inside the 800.4 mm square; end walls: `bayEndLogo(aspect)`'s width with height capped at 800.4 mm and the top at 2160 mm — the § 12 table gives every size for 8.63:1, 4:1, 2:1, 1:1 and 1:2. |

### E14 — The no-room view's back-wall logo

_Kinds: media._ the shaper's logo alone on the back wall when the Room icon hides the room.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | No logo: the founder's line logo on the −X back wall, as today (§ 13). |
| Loading / in-flight | explicit | The same texture load as the room's walls; the back-wall place is in the `logos` group and shows when its texture lands (§ 12, § 13). |
| Error / failure | explicit | A picture that never arrives leaves the back wall bare, as today; the no-room view is otherwise unchanged (§ 13). |
| Populated | explicit | The shaper's logo at its end-wall fit alone on the back wall when `setRoom("none")` hides the room; the other three places go with the room (§ 13). |

### E15 — The App Default Settings menu row

_Kinds: nav._ the gear menu's and ☰ sheet's row whose subtitle now names the brand.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | The row's subtitle is a static string in `settings-menu.tsx`; nothing loads (§ Copywriting, Elsewhere). |
| Error / failure | explicit | No data behind the row; it cannot fail. Opening the dialog is the existing menu action, unchanged. |
| Overflow / truncation | explicit | `Units, theme, makers, fit, tips, brand` measures 188.3px in the row's 202px of text room (today's subtitle is 202.3), so it stays on one line (§ Copywriting, Elsewhere). |
| Long text | explicit | Fixed copy, measured to fit; two specs pin it (`e2e/app-settings.spec.ts:36`, `e2e/fit-defaults.spec.ts:109`) and two comments quote it (`e2e/phone-sideways-top-bar.spec.ts:267`, `components/design/phone-menu.tsx:12`); all four are updated with it (§ Open items 8). |

### E16 — The privacy paragraph and Your data's settings line

_Kinds: static-content._ the new **Your brand.** paragraph in /privacy § 2 and the delete confirmation's settings line naming the brand.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | The privacy paragraph and the Your data line are prose in their pages' existing columns and wrap like the paragraphs around them; no fixed-width container (§ Copywriting, Elsewhere). |
| Long text | explicit | Fixed copy, one paragraph and one sentence; no shaper text enters either. |

**Surfaces to probe (as authored):**

- E01 — YOUR BRAND, locked — kinds: static-content — the section's heading and its one premium-feature line for a free, signed-out or lapsed shaper, and the unreadable line for a premium shaper whose brand could not be read.
- E02 — Upload Logo… / Replace Logo… and the file picker — kinds: form, interactive-control — the outline button that opens a PNG, JPG or SVG picker inside the tap and turns the pick into a stored PNG of at most 1024 pixels.
- E03 — The logo swatches — kinds: media — the stored logo shown twice at 64px, on white paper and on the bay's wall colour, or the dashed `No logo` box.
- E04 — Remove Logo… and its in-place confirmation — kinds: interactive-control — the warning-ink text button that swaps the buttons for `Remove your logo?` with Keep Logo and Remove Logo.
- E05 — The logo's status line — kinds: static-content — one polite live line for reading, four refusals, the small-logo note and a failed save.
- E06 — The five brand fields — kinds: form — Company or Shaper Name, Phone, Address Line 1, Address Line 2 and Email or Website, free text with length caps, saved on blur, Enter or close.
- E07 — The layout tiles — kinds: interactive-control, media — two pressed-button tiles, Logo on Top and Logo at Left, each drawing the shaper's block in that layout.
- E08 — The order-form preview and its notes — kinds: media, static-content — the chosen layout's box drawn by the sheet's own renderer at the section's width, with the drawn-smaller, cut-line, missing-character and no-logo notes.
- E09 — Page 1's brand block, Logo on Top — kinds: media, static-content — the shaper's logo above up to five centred lines inside today's logo box on the printed form and SUMMARY's page.
- E10 — Page 1's brand block, Logo at Left — kinds: media, static-content — the shaper's logo at the box's left with up to five left-aligned lines beside it.
- E11 — The strip's brand logo — kinds: media — the shaper's logo in the wordmark's 47.272 × 5.475 mm slot on page 2 and every bottom-contour page, the board's name moving left to follow it.
- E12 — The page mark's credit — kinds: static-content — `Made with` before the site address at the foot of every page of a branded sheet.
- E13 — The bay's four wall logos — kinds: media — the shaper's one logo fitted by its proportions into the two side squares and the two end-wall places.
- E14 — The no-room view's back-wall logo — kinds: media — the shaper's logo alone on the back wall when the Room icon hides the room.
- E15 — The App Default Settings menu row — kinds: nav — the gear menu's and ☰ sheet's row whose subtitle now names the brand.
- E16 — The privacy paragraph and Your data's settings line — kinds: static-content — the new **Your brand.** paragraph in /privacy § 2 and the delete confirmation's settings line naming the brand.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none new this phase (`Button`, `Input`, `Dialog` already installed) | not required |

`components.json` declares `"registries": {}`. There is no third-party registry, so the vetting gate has nothing to run on.
This phase adds no npm package.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-07 (checker: APPROVED, no BLOCKs; two non-blocking FLAGs on typography and spacing, both answered in their sections). The founder ruled on the four starred calls the same day: credit, lines-without-a-logo and the side walls as recommended; long lines shrink the block (row 11, § 7).

---

## Plain-English summary for the founder

- A new YOUR BRAND part at the bottom of App Default Settings; free shapers see one line saying it's premium.
- Premium shapers upload a logo (PNG, JPG or SVG), see it on white paper and on the bay's wall colour, and type up to five lines.
- Two picture tiles pick Logo on Top or Logo at Left; a picture under them shows the box exactly as it prints.
- On the form the box keeps its size and border; the logo grows into whatever room the lines leave.
- A line too long for the box makes the whole block a little smaller so it fits (down to 5 point, then it ends in "…"), and the settings say so.
- Their logo takes the wordmark's place in the strip on page 2 and the bottom pages; each page's foot reads "Made with www.ShaperAssistant.com".
- In the 3D bay their logo hangs where yours do, on all four walls, and stays on the back wall with the room hidden.
- Until a logo is uploaded, and for every free shaper, the sheet and the bay look exactly as they do today.
