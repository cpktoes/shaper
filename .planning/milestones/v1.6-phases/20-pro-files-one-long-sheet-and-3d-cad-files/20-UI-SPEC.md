---
phase: 20
slug: pro-files-one-long-sheet-and-3d-cad-files
status: approved
reviewed_at: 2026-12-08
shadcn_initialized: true
preset: base-nova (components.json — baseColor neutral, cssVariables true, iconLibrary lucide, registries {})
created: 2026-12-08
---

# Phase 20 — UI Design Contract

> The visual and interaction contract for **Pro Files**: a fourth card in TEMPLATE's Print Template picker that downloads
> the full-size half outline as ONE PDF page the board's own length for a 24" roll, and two download buttons — Export STEP
> File and Export 3D .dxf File — under Export .brd File on the 3D page. A premium shaper uses all three; a free,
> signed-out or lapsed shaper sees the card and the two buttons locked and labelled. It takes four things as given and
> never re-asks them:
>
> 1. **`20-SPEC.md`** (four locked requirements) and **`20-CONTEXT.md`** (D-01 to D-18, locked). Where CONTEXT left a
>    choice to Claude, this contract makes it and marks it `(Claude's discretion — founder may overrule)`; every such call
>    is listed once in § Discretion calls.
> 2. **The sketch findings** (`.claude/skills/sketch-findings-shaper/SKILL.md`): the app's own palettes only, no new hue,
>    the accent marks interaction, the warning colour never informational, uppercase tracked group labels.
> 3. **The approved contracts before this one**: Phase 19's `19-UI-SPEC.md` (the house form, the premium mark, the locked
>    treatment D-15 carries to the files) and Phase 16's `16-UI-SPEC.md` § 7 (an export button, its done line, its failed
>    line, its disabled state), plus quick 261202-v6c (`261202-v6c-CONTEXT.md`) for what the founder ruled on PDF sheets.
> 4. **A delta contract.** The dialog, the 3D panel, the tiled template and its placements exist. Only what this phase adds
>    or changes is contracted; inherited roles are documented with their `path:line`, not restated as new. **The founder's
>    reformat-later list for the order form (261202-v6c) is not touched**: nothing here changes any order-form page.
>
> Every claim about existing code was read from the file on 2026-12-08 (branch `premium-branding` at `e051adb0`) and is
> cited `path:line`. Screen widths were measured with the sheet's own Inter advance table (`textWidthMm`,
> `components/print-sheets/sheet-text.ts:49`) at the CSS size (px = pt ÷ 0.75), run from a scratch script; paper widths with
> jsPDF's own `getTextWidth` in Helvetica, the face the tiled template prints in, reproducing the tiled template's known
> `48.9 mm` and `67.7 mm` caption widths before any new figure was trusted. Contrast ratios were computed from the four
> theme ramps (`app/globals.css:256-391`) and reproduce Phase 19's table to the hundredth. No dev server was started and no
> page was loaded. Product strings use the product's own spelling (`Center`, `Wide point`); prose here is British.
>
> **This phase adds no shadcn component, no icon, no colour token, no hue and no screen type size.** It adds one **paper**
> text block (the shop line, § 3) in a face and size the tiled template already prints (9 pt Helvetica regular). Everything
> a shaper reads on a screen is an existing control in an existing place. **Rule 2 (CLAUDE.md) is untouched and obeyed:** every
> paper label goes through `lib/geometry/measure-display.ts`, every number in the CAD files is the board's own millimetres,
> and nothing here converts with 25.4.
>
> **Plain English, for the founder:** open TEMPLATE's Print Template window and there are now four cards. The new one, last,
> is the whole half-board template on one long sheet for a plotter, and with it picked the button says Download PDF instead
> of Print. On the 3D page, under Export .brd File, sit Export STEP File and Export 3D .dxf File; each downloads at once
> and says what it saved. A free shaper sees the card and the two buttons greyed, each with one line saying it is a premium
> feature; nothing else on any screen or printout changes for anyone.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (already initialized — `components.json`) |
| Preset | `base-nova`, baseColor `neutral`, cssVariables `true`, `"registries": {}` (the shadcn gate is answered by the file; nothing asked, `npx shadcn` not run) |
| Component library | Base UI (`@base-ui/react`) through shadcn's Base UI preset, not Radix (`components/ui/button.tsx:1-2`) |
| Icon library | lucide-react. **No new icon.** The dialog's download button drops its `PrinterIcon` and carries none (§ 1); the locked controls carry none (`LockIcon` exists in the app but means a locked *board*, so it is not reused for premium). |
| Font (screen) | Inter (`--font-display` / `--font-body`, `app/globals.css:745-746`); tracking `--tracking-architectural` 0.15em |
| Font (paper) | jsPDF's built-in **Helvetica**, black ink, exactly as the tiled Full Sized Template and Paper Saver print (`components/template/build-template-pdf.ts:387`, `:1062-1063`). Not the order form's embedded Inter — § 13 weighs the two and chooses. |

**What this phase builds from, all of it existing:**

- **`ExportPreviewDialog`** (`components/template/export-preview-dialog.tsx`): `artifactCards` (`:85`), `ARTIFACT_CARD_CLASS`
  (`:110-111`), the card list `role="group" aria-label="What to print"` (`:335`), the preview cells (`PreviewPage`, `:186-200`,
  the `DIAGRAM_*` budget `:116-122`), the one accent footer button (`:444-452`), the failure line (`:437-439`).
- **`ThreeDControls`' `ExportSection`** (`components/3d/three-d-controls.tsx:306-355`), `ExportStatus` (`:358-380`),
  `ThreeDSectionHeading` (`:103-109`), the dimmed `aria-disabled` idiom on View Side (`:284-285`), `THREE_D_COPY`
  (`components/3d/three-d-copy.ts`, whose rule is that every word of the screen lives there, `:1-8`).
- **`Button`** (`components/ui/button.tsx:7`, `:26`): `variant="outline"`, default size `h-8 … coarse:h-11`, and its
  `disabled:pointer-events-none disabled:opacity-50` look.
- **The tiled template's whole drawing** (`build-template-pdf.ts`) and the placements in `lib/geometry/template.ts`
  (`markPlacements :314`, `markLineSegments :549`, `computeTailClosure :637`, `nameBlockPlacement :821`,
  `howToBoxPlacement :944`, `scaleSquarePlacement :1069`). D-08: the long sheet draws these once, on one page.
- **The Phase 19 premium path**: `BrandProvider` / `useBrand()` (`components/brand-provider.tsx:86`, `:257`), the root-layout
  hand-off (`app/layout.tsx:77-84`, `:155`) and `isPremiumClaims` (`lib/premium.ts:16`).

**Not used, on purpose:** a new dialog or a preview for the CAD files (D-14), the sheet grammar and the embedded Inter files
(§ 13), a paper-size chooser or a roll-width chooser (D-09), any third-party registry, any new package.

---

## Spacing Scale

Declared values for this phase's new screen surfaces. All multiples of 4.

| Token | Value | Usage in this phase |
|-------|-------|-------|
| xs | 4px | Inside a card, title → description (`gap-1`, `ARTIFACT_CARD_CLASS`, inherited) |
| sm | 8px | Between the two CAD buttons' blocks (`gap-2`); a button → its status line (`mt-2`); the pair's premium line → the second button (`gap-2`); between the picker's cards (`gap-2`, `:335`, inherited); between the .brd block and the pair (`gap-2`) |
| md | 16px | The dialog body's `gap-4` between its direct children (`:334`, inherited) |
| lg / xl / 2xl / 3xl | 24 / 32 / 48 / 64px | Not used by this phase |

**Inherited, reused exactly, never "corrected" to the table:** the dialog's `p-4` and `sm:max-w-sm`
(`components/ui/dialog.tsx:56`); the card's `p-3` (12px) and `rounded-lg` (`ARTIFACT_CARD_CLASS`); the 3D column's `p-10`
(40px) on a computer and `max-shell:p-4` (16px) on a phone (`components/design/design-screen-shell.tsx:154`).

**Touch.** Every new control takes the app's existing pointer rule and adds none: the two CAD buttons and the dialog's
download button are `Button` at default size, which is `h-8` and `coarse:h-11` (44 dots, `button.tsx:26`); the fourth card is a
plain button as tall as the other three (about 82 px, § 7). No control is under 44 on a coarse pointer.

**Paper measures** live as named millimetre constants (§ 2), never in this table.

---

## Typography

**Screen: nothing new.** This phase adds no screen type role; every size and weight it uses is an existing one, cited:

| Role | Size / weight | Source |
|------|---------------|--------|
| A card's title (all four) | 14px / 600 (`text-sm font-semibold`), ink | `export-preview-dialog.tsx:344` |
| A card's description, and the locked card's premium line | 12px / 400 (`text-xs`), muted | `export-preview-dialog.tsx:345` |
| The dialog's preview caption | 14px / 400 (`text-sm`), muted | `export-preview-dialog.tsx:392-394` |
| The dialog's failure line | 14px / 400 (`text-sm`), warning ink | `export-preview-dialog.tsx:437-439` |
| The dialog's download button, the two CAD buttons | 14px / 500 (`text-sm font-medium`) | `components/ui/button.tsx:7` |
| The CAD buttons' done, failed and locked lines | 12px / 400 (`text-xs font-normal`), muted / warning ink | `three-d-controls.tsx:344-352` |
| The preview cell's number | 10px / 500 (`text-[10px] font-medium`) | `export-preview-dialog.tsx:191` |

**Paper: no new size or face; one new text block.** Every type size on the long sheet is one the tiled template already
prints, in the same face (Helvetica), the same ink (pure black, `doc.setTextColor(0)`, `build-template-pdf.ts:1063`):

| Role | Size | Weight | Line pitch | Source |
|------|------|--------|-----------|--------|
| Mark labels (`Nose 12" — 15 3/4"`, `Wing 1 — 7 1/2" from tail`) | 9 pt | regular | one line (two when it won't fit before the curve) | `build-template-pdf.ts:517-518`, `:484-528` |
| Board name in the name block | 14 pt (`NAME_FONT_SIZE_PT`) | bold | 8 mm to the dims row | `:144`, `:784-785`, `:155` |
| Dims row and wing lines in the name block | 8 pt (`NAME_BOX_DIMS_FONT_SIZE_PT`) | regular | 4.2 mm | `:157`, `:886-887` |
| Scale-square caption | 9 pt, or 8 pt on two lines when wider than the square | bold | baselines 3.2 / 6.4 mm under the square | `:387-401`, `:129` |
| **The shop line (new block, § 3)** | **9 pt** | **regular** | **5 mm** (`HOWTO_BOX_LINE_HEIGHT_MM`, `:201`) | the how-to box's own type, `:651-652` |

The shop line is the one new paper element; its type is the tiled how-to box's (9 pt Helvetica regular, 5 mm pitch) with the
box's border and numbering left off (D-11: the how-to box "is not drawn").

**Measured widths (2026-12-08).** Screen, Inter at CSS size: `Export .brd File` 101.5 px, `Export STEP File` 110.1,
`Export 3D .dxf File` 123.1, `Download PDF` 98.2, `Preparing…` 78.0 (all 14/500; every button is at least 20 px of padding
wider, none near a column's width); `Full Sized Template - Paper Saver` 230.3 and `Full Sized Template - One Long Sheet`
255.4 (14/700, an upper bound for 600). Paper, Helvetica 9 pt: § 3.

---

## Color

**No new hue, no new token.** Every screen colour is a `--surf-*` token the picker or the 3D panel already uses; every paper
colour is pure black ink on white, as the tiled template prints (the sheet ignores themes, `build-template-pdf.ts:1062-1063`).
In every theme the 3D column (`bg-surf-sidebar`) and the dialog (`bg-surf-panel`) are the same value as `--surf-ground`
(`#ffffff`, `#ffffff`, `#12141a`, `#050805`, `app/globals.css:256-263`, `:300-307`, `:334-341`, `:369-376`), so Phase 19's panel
table applies to both unchanged.

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--surf-panel` (dialog), `--surf-sidebar` (3D column) | The two grounds |
| Secondary (30%) | `--surf-canvas` (the cards' own fill), `--surf-line` (card and button borders), `--surf-line-faint` (the section's rule), `--surf-ink-muted` (descriptions, captions, done and premium lines) | Everything that is not the accent |
| Accent (10%) | `--surf-accent` fill / `--surf-accent-ink` ring | Only the uses below |
| Destructive | `--surf-warning-ink` (the shadcn `--destructive` is the same token, `globals.css:845`) | Failure lines only |

**Accent reserved for** (and nothing else new in this phase):

1. **The pressed card's ring** (`aria-pressed:border-surf-accent-ink aria-pressed:ring-2 aria-pressed:ring-surf-accent-ink`,
   `ARTIFACT_CARD_CLASS`) — a locked card can never be pressed, so it never shows it.
2. **The dialog's one accent button** (`border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85`,
   `export-preview-dialog.tsx:448`) — it reads `Download PDF` for the fourth card; still the dialog's only accent fill.
3. **The preview cell's accent fill** for page 1 (`PreviewPage` index 0, `:192-194`) — the one cell of the long sheet.
4. **Export .brd File stays the 3D screen's one accent-filled button** (`three-d-controls.tsx:324-331`, header comment `:297-304`).
   The two new CAD buttons are **`variant="outline"`**, the View buttons' own look (`:265`), so the panel keeps exactly one
   accent fill and the two new buttons read as the secondary downloads they are. *(Claude's discretion — founder may overrule.)*
5. **Focus rings** (`--ring` = `--surf-accent-ink`, `globals.css:848`), unchanged.

**Legibility** (computed 2026-12-08 from the ramps; Daylight / Chalk / Slate / Phosphor). The first four rows are Phase 19's
figures, reproduced:

| Pairing | Ratio | Bar |
|---------|-------|-----|
| Ink on the ground (card titles, button labels) | 14.46 / 14.46 / 16.71 / 9.71 | 4.5 ✓ |
| Muted ink on the ground (descriptions, done lines, **the premium lines**) | 6.28 / 6.28 / 7.69 / 6.32 | 4.5 ✓ |
| Warning ink on the ground (failure lines) | 6.31 / 6.31 / 8.63 / 16.75 | 4.5 ✓ |
| On-accent on accent (`Download PDF`) | 7.21 / 5.40 / 7.73 / 6.32 | 4.5 ✓ |
| **A locked card's title, ink at 50% opacity** | **3.03 / 3.03 / 4.92 / 3.06** | exempt (inactive) but ≥ 3 ✓ — still a legible label |
| **A locked button's label, ink at 50% opacity** | **3.03 / 3.03 / 4.92 / 3.06** | exempt (inactive) but ≥ 3 ✓ |
| A locked button's border and focus ring | full strength (not dimmed, § 6) | as the live button's |

**The premium line is never dimmed.** Muted ink at 50% would be 2.18 / 2.18 / 2.83 / 2.32 — unreadable, and it is the one thing
a locked control must say — so the dimming is on the title (card) or the button (3D), and the premium line stays at full muted
(6.28 and up). A disabled control is exempt from 4.5, but each locked label still reads at 3.0 or better in all four themes.

---

## Copywriting Contract

**Case.** Buttons in Title Case (`Export .brd File`, `Print Order Form`, `Save .brd File` — `three-d-copy.ts:72`, `:104`); lines and
messages in sentence case with a full stop; card titles as the existing three (`Full Sized Template - Paper Saver`, hyphen
with spaces, not a dash). Nothing a shaper types reaches any new string except the board's name, which appears only inside a
file name made safe by `boardFileStem` (`lib/models/board-file.ts:104`).

**Numbers (Rule 2).** The only measurements in these strings are paper stock sizes (the roll, the page's width) and the
calibration square. They go through `lib/geometry/measure-display.ts` like every printed number: `formatMark` for the roll and
the page width (Imperial `24"` / `23"`, Metric `610 mm` / `584 mm` — whole millimetres, a tape-read figure, `measure-display.ts:105`),
`formatCalibrationMark` for the square (`2"` / `50.8 mm`, the calibration exception, `:346`). The counts in the CAD done lines
(slices, faces, cross-sections) are counts, not measurements.

### Headline elements (template rows)

| Element | Copy |
|---------|------|
| Primary CTA (the dialog, long sheet picked) | **Download PDF** (busy: `Preparing…`, the dialog's existing busy word, `export-preview-dialog.tsx:451`). One capability, one name: the button still means "give me this printout", and the verb says which way it leaves the app. |
| Primary CTA (the 3D page) | **Export STEP File** and **Export 3D .dxf File** — CONTEXT's words, in the pattern of `Export .brd File` (`three-d-copy.ts:72`) |
| Empty state heading | None. Both controls always exist; the locked state below is their only "empty" state. |
| Empty state body | The locked lines below. |
| Error state | `Couldn't make the sheet — try again.` (dialog); `Couldn't make the file — try again.` (3D page, the existing `exportFailed`, `three-d-copy.ts:136`) |
| Destructive confirmation | None. Nothing in this phase deletes or overwrites anything; a download is a copy. |

### The picker (question A, H)

| Place | Copy |
|-------|------|
| Existing, verbatim | `Overview Sheet` — `Every input value and the outline, one page.` · `Full Sized Template` — `True-size, full-length half board template.` · `Full Sized Template - Paper Saver` — `True-size, full-length landscape print. Great for boards ≤20.5" wide.` (Metric: `≤52.1 cm`) (`export-preview-dialog.tsx:88-100`, `template.ts:1175-1185`) |
| **Fourth card, title** | `Full Sized Template - One Long Sheet` |
| **Fourth card, description (premium)** | Imperial `True-size on one page, for a 24" roll. Downloads as a PDF for a print shop or plotter.` Metric `True-size on one page, for a 610 mm roll. Downloads as a PDF for a print shop or plotter.` Built by a new pure `longSheetCaption(system)` in `lib/geometry/template.ts` beside `paperSaverCaption` (`:1175`), roll through `formatMark`. |
| **Fourth card, description (locked)** | `One long sheet for a plotter is a premium feature.` (the card's description slot; muted, undimmed) |
| Dialog title, description | Unchanged: `Print Template`; `Choose what to print. To keep a file, pick Save as PDF in the print window.` (`:330-331`). The description is true of three of the four cards and the fourth card says its own way out, so it is left alone. |
| Paper size group | `Letter` / `A4` — unchanged, and **not shown while the long sheet is picked** (its one page is 23" wide whatever the home printer takes) |
| Preview, long sheet picked | One tall cell numbered `1`; `aria-label` `1 page, as long as the board, nose at the top`; caption Imperial `1 page — 23" wide, as long as the board.` Metric `1 page — 584 mm wide, as long as the board.` |
| Footer | `Cancel` (existing) · `Download PDF` / `Preparing…` |
| Failure line (long sheet picked) | `Couldn't make the sheet — try again.` — in the failure line's existing slot and classes (`:437-439`) |
| Done line | **None in the dialog.** On success the dialog closes, as it does after Print (`:315`); the browser's own download tray names the file. |
| File name | `{stem}-long-sheet.pdf`, `{stem}` from `boardFileStem` |

### The sheet itself (question C)

| Place | Copy |
|-------|------|
| Board name, dims row, wing lines | Exactly as the tiled template prints them: `templateNameBlockText` (`build-template-pdf.ts:776`), `templateNameBlockDimsText` (`:818`), `templateNameBlockWingItems` (`:839`) |
| Mark labels | Exactly as the tiled template: `templateMarkLabelText` (`:463`) — Imperial `Nose 12" — 15 3/4"`, Metric `Nose 30.5 cm — 40.0 cm`; a wing `Wing 1 — 7 1/2" from tail` (Metric `19.1 cm from tail`) |
| **Scale-square caption** | Imperial `2" x 2" — measure before cutting` · Metric `50.8 mm x 50.8 mm — measure before cutting`. Today's caption (`scaleSquareCaptionText`, `:351-354`) ends `measure before taping`, which is false on a sheet that is never taped; the figure part is the same call (`formatCalibrationMark`), only the last three words change. A new `longSheetSquareCaption(system)` beside it. |
| **Shop line, line 1** | Imperial `Print at 100% on a 24" roll — turn off "Fit to page."` · Metric `Print at 100% on a 610 mm roll — turn off "Fit to page."` (the tiled how-to's own first line, `templateHowToLines`, `:602`, with the roll named) |
| **Shop line, line 2** | Imperial `Check the 2" x 2" square with a ruler.` · Metric `Check the 50.8 mm square with a ruler.` |
| Page label, how-to box, "Page 1 of N" | **None.** One page; nothing is taped (D-11). |

### The 3D page (question E)

| Place | Copy |
|-------|------|
| Button 1 | `Export STEP File` |
| Button 2 | `Export 3D .dxf File` |
| STEP done line | `Downloaded {file}. One solid from {sections} cross-sections, in millimetres.` — `{file}` in ink, the rest muted, as `ExportStatus` splits it (`three-d-controls.tsx:358-379`); `{sections}` is what the STEP writer returns, never typed |
| .dxf done line | `Downloaded {file}. The curves, {slices} slices and {faces} faces, in millimetres.` — `{slices}` and `{faces}` returned by the writer, whole numbers with a thousands comma (`toLocaleString("en-US")`) |
| Failed (either) | `Couldn't make the file — try again.` (existing `exportFailed`, `three-d-copy.ts:136`; warning ink) |
| Can't be built | The existing `There's nothing to export until the board can be drawn.` (`:137`), said once, under Export .brd File, where it already is; the pair's buttons are `disabled` |
| **Locked, one line under the pair** | `CAD files are a premium feature.` |
| Under either button | **Nothing about anything left out** (D-04, D-06 — the opposite of the .brd's notes, `:74-78`) |
| File names | `{stem}.step` and `{stem}-3d.dxf` (§ 5) |

All of the above join `THREE_D_COPY` (`three-d-copy.ts`) under keys named for what the shaper reads — `exportStepButton`,
`exportDxfButton`, `exportStepDone(file, sections)`, `exportDxfDone(file, slices, faces)`, `exportCadLocked` — and the picker's
words and the sheet's words live in `lib/geometry/template.ts` as pure functions, where `lib/units-isolation.test.ts` walks them
(§ 11).

**Elsewhere: no change.** `/privacy` needs no new sentence (D-18, confirmed): the three files are made in the browser from the
board on screen, nothing is uploaded or stored, and the page counts the site's visitors by path only (`CLAUDE.md`, Visitor counts).
The Your data page's list of what is deleted (`components/account/your-data-copy.ts:110`) is untouched: nothing new is kept.

---

## Already done — read this before planning

- **Export .brd File, its preview dialog and its three notes are untouched** (`three-d-controls.tsx:306-355`,
  `components/3d/brd-preview-dialog.tsx`, `three-d-copy.ts:74-80`). The new pair is added *beside* them, never inside the
  `data-three-d-export` root, so `e2e/three-d-export.spec.ts:117-118`'s `[data-three-d-export] [role='status']` still matches
  exactly one element (§ 5).
- **The three tiled printouts and `print-pdf.ts` are untouched** (`print-pdf.ts:56-89`): the long sheet does NOT take its
  iframe / new-tab / Android paths (D-10), calls no `print()`, and so `components/print-sheets/print-paths.test.ts:50-68`
  (the one `.print(` caller) stays green unchanged.
- **The premium reader and hand-off exist.** `isPremiumClaims` (`lib/premium.ts:16`) is decided on the server once in the root
  layout (`app/layout.tsx:77-84`) and `BrandProvider` carries it to every page (`:155`); `useBrand()` hands it to any client
  component (`brand-provider.tsx:257`). Phase 19's `YourBrand` already reads it (`your-brand.tsx:34-35`). No new server hand-off.
- **`download` (the Safari inside-the-tap idiom) exists** but is private (`components/3d/export-cnc.ts:14`); `saveBrdExport`
  uses it (`:61-64`). The same idiom exists once more in `components/setup/board-file-download.ts`.
- **`boardFileStem`** (`lib/models/board-file.ts:104`) names every file; **the surface** (`buildBoardSurface`,
  `lib/geometry/board-surface.ts:294`) is what the 3D page draws and the litres count.
- **`template.ts`'s placements** place everything on the long sheet with no new maths once a one-page layout exists (§ 15).
- **The wireframe DXF writer** (`lib/export/dxf.ts:39`), its layer names (`CNC_LAYERS`, `lib/export/cnc-files.ts:39-44`) and
  `cncFiles` (`:58`) are Phase 16's and stay as they are (D-05); the `MESH` layer joins them.
- **No STEP writer and no `3DFACE` entity exist yet.** Their maths is the planner's (D-01, D-05); this contract fixes only what
  a shaper sees of them.

---

## Interaction & Layout Contract

### What triggers what

| The shaper does | What happens |
|-----------------|--------------|
| Opens Print Template (TEMPLATE's toolbar, or SUMMARY's Print Template button) | The dialog opens with four cards, **Full Sized Template** pressed as always (D-12). A premium shaper's browser starts fetching the long-sheet builder as the dialog opens; a free shaper's fetches nothing (§ 6). |
| Taps the fourth card (premium) | It becomes the pressed card (accent border and ring); the paper-size group goes away; the preview becomes one tall cell with its caption; the accent button reads `Download PDF`. |
| Taps the fourth card (free, signed out, lapsed) | Nothing. The card is `aria-disabled="true"`, takes no pointer events and its click handler returns at once; the pressed card stays Full Sized Template. |
| Taps another card after the fourth | Everything reverts to that card's own preview and the `Print` button with its printer icon; any failure line clears. |
| Taps `Download PDF` | The sheet is drawn and the file saved **inside the tap, nothing awaited** (§ 4); the dialog closes. |
| Taps `Export STEP File` or `Export 3D .dxf File` (premium) | The file is made from the surface the screen already holds and saved inside the tap; that button's own line reads its done line. The other lines are unchanged. |
| Taps either CAD button (free) | Nothing; keyboard focus can still reach it and a screen reader reads why (§ 9). |
| Presses a CAD button on a board that can't be drawn | The buttons are `disabled`; nothing happens; the existing line under Export .brd File says why. |

### What draws the eye first

In the picker: the pressed card's accent ring, then — once the long sheet is picked — the one accent-filled `1` cell, then the
accent `Download PDF` button. On the 3D panel: Export .brd File stays the one accent-filled button; the pair beneath it is quiet
outline buttons, so the eye still lands on the .brd, and for a free shaper the dimmed pair and its one muted line say "not yours
yet" without competing. On the sheet: the 0.5 mm outline curve first (`OUTLINE_LINE_WEIGHT_MM`, `build-template-pdf.ts:96`), then the
bold board name.

### 1. The fourth card (question A)

- **Title and words:** § Copywriting. The title begins `Full Sized Template - ` so it sorts in the same family as the Paper
  Saver and can never be mistaken for the base card. It is checked against both of the e2e regexes that name the cards
  (`e2e/board-lock-screens.spec.ts:765-769`): `/^Full Sized Template(?! - )/` does **not** match it (a ` - ` follows
  `Template`), `/^Full Sized Template - Paper Saver/` does not match it, `/^Overview Sheet/` does not match it. ✓
- **Place: last**, after Paper Saver. The three today run from the smallest printout to the most paper (one page; the
  tiled grid; the strip that saves paper); the long sheet is the one that is a different *kind* of output (a file, not a
  printout), so it closes the column and the default, Full Sized Template, keeps its place second.
- **Pictures:** the cards carry none today (`artifactCards` has no icon, `:85`) and the fourth carries none. The picture is the
  preview below the group, as for the others.
- **Markup.** Unlocked: exactly the existing card — `<button type="button" aria-pressed={artifact === "long"}
  onClick={() => setArtifact("long")} className={ARTIFACT_CARD_CLASS}>` with `ARTIFACT_CARD_CLASS` copied whole:
  `flex flex-col gap-1 rounded-lg border border-surf-line bg-surf-canvas p-3 text-left outline-none transition-colors
  hover:border-surf-accent-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink aria-pressed:border-surf-accent-ink
  aria-pressed:ring-2 aria-pressed:ring-surf-accent-ink` (`:110-111`), title span `text-sm font-semibold text-surf-ink`, description span
  `text-xs text-surf-ink-muted` (`:344-345`).
- **Download mode.** With the card picked: the paper-size group is not rendered; the preview and caption are § 14's; the
  footer button is the existing `Button` with the same class string (`border-surf-on-accent bg-surf-accent text-surf-on-accent
  hover:bg-surf-accent/85`, `:448`) reading `Download PDF`, **without the `PrinterIcon`**. An icon swap to a download glyph would
  be a new icon for one word; dropping the icon costs nothing the label doesn't say. *(Claude's discretion — founder may overrule.)*
- The line under the card that says it downloads (D-10) *is* the card's description slot; nothing is added under the group.

### 2. The long sheet's page (question B)

**What is drawn, in the tiled template's own frame** (`stationToY` / `halfWidthToX`, `build-template-pdf.ts:213-222`): the stringer
(half-width 0) at the page's left margin, station 0 (the tail) at the bottom, the **nose at the top of the page — the start of
the roll**, so a shop's first cut frees the tip and the page reads top-to-bottom nose to tail exactly as the tiled template's pages
do. The half outline runs stringer-to-rail; the station marks and their labels sit on the stringer side of each tick
(`drawMarks`, `:484-528`); wing marks, the tail closure (`drawTailClosure`, `:572`), the name-and-dims block, the two-inch square
and the shop line, all placed by `lib/geometry/template.ts`'s existing functions on a **one-page layout** (§ 15). No page box, no
tape-together how-to, no page label, no second half, no rocker, no rail sections (D-08, D-11). The stringer is the dashed
`16 4 4 4` line at 0.35 mm (`STRINGER_DASH_PATTERN`, `:98`; `STRINGER_LINE_WEIGHT_MM`, `:97`) down the page's left margin line for the board's whole length.

**Page measures**, each a named constant in `lib/geometry/template.ts` beside `PAPER_MM` and `TEMPLATE_MARGIN_MM` (`:46`, `:52`) —
the manner of `order-form-layout.ts` (named, built from `inchesToMm`, never a raw factor), in the file the tiled template's own
paper already lives in because this page is template geometry, not an order-form sheet:

| Constant | Value | Source |
|----------|-------|--------|
| `LONG_SHEET_ROLL_WIDTH_MM` | `inchesToMm(24)` = 609.6 mm | the roll the shop line quotes (D-09, D-11) |
| `LONG_SHEET_WIDTH_MM` | `inchesToMm(23)` = **584.2 mm** | the page (D-09): half an inch each side of the roll |
| `LONG_SHEET_MARGIN_MM` | `TEMPLATE_MARGIN_MM` = **10 mm**, all four sides | the tiled template's margin, reused (`:52`) |
| Page height | `geometry.length + 2 × LONG_SHEET_MARGIN_MM` | nose tip 10 mm below the top edge, tail 10 mm above the bottom |
| Furniture | `NAME_BOX_WIDTH_MM` 74, `NAME_BOX_CLEARANCE_MM` 4 (`:25`, `:37`); the square `inchesToMm(2)` + caption band (`build-template-pdf.ts:95`, `:112`, `:138`) | unchanged |
| Shop line's slot | 80 mm wide × 10 mm (two 5 mm lines) | the how-to box's slot, resized to the widest shop line (77.1 mm, § 3) |

**Where the furniture sits — the existing placements, at the nose end.** The name-and-dims block is placed by
`nameBlockPlacement` (`template.ts:821`) *inside the half outline*, scanning down from the nose tip until the board is wide enough
to hold it with 4 mm of daylight each side — the founder's "contained INSIDE the board outline" ruling (`template.ts:803`) — so
it stays with the template when the waste paper is cut away. The scale square sits in the **top-outward corner** (the nose end of the
roll, against the right margin), the tiled template's own spot (`scaleSquarePlacement`, `:1069`), and the shop line takes the slot under
it that the how-to box occupies on the tiled page (`howToBoxPlacement`, `:944`), so the three can never overlap — they come out of
the same chain the tiled template already proves. *(Claude's discretion — founder may overrule.)* This reads D-08 literally ("all from
`template.ts`'s existing placements") and argues against putting the furniture beside the tail: that would need new placement maths
for no gain, since the nose end is already the one end where the outline is narrow enough to leave the corner free for every board.

**Fit arithmetic** (printable width = 584.2 − 2 × 10 = **564.2 mm**; stringer at x = 10):

| Board | Half outline at its widest | Curve reaches x | Free paper to the right margin (574.2) | What must fit there |
|-------|---------------------------|-----------------|-----------------------------------------|---------------------|
| 25" wide (the widest the picker's own comment names) | 12.5" = 317.5 mm | 327.5 mm | 246.7 mm | square 50.8 mm and shop slot 80 mm + 2 × 4 mm clearance = 88 mm ✓ |
| **31" wide** (the widest the app allows, from 7'0", `template.ts:156`) | 15.5" = 393.7 mm | 403.7 mm | **170.5 mm** | 88 mm ✓ with 82 mm to spare |

CONTEXT's example is the 25" board; the app's true widest is 31", and it still fits.

**Page length and the PDF limit:**

| Board length | Page (mm) | Page (inches) |
|--------------|-----------|---------------|
| 4'0" | 584.2 × 1239.2 | 23 × 48.8 |
| 6'0" | 584.2 × 1848.8 | 23 × 72.8 |
| **12'0"** (the longest) | 584.2 × **3677.6** | 23 × 144.8 |

A PDF page is limited to 14,400 units (200 inches) in the readers that enforce it; 12'0" is 1,656 × **10,425 pt**, inside it with
room to spare, and jsPDF writes a custom `format: [width, height]` page as it writes the tiled one (`build-template-pdf.ts:1061`).
The planner's test reads the page's size back from the file (§ Open items 10).

### 3. The shop line and the scale square (question C)

- **The shop line is two lines of 9 pt Helvetica regular, 5 mm apart, left-aligned at the slot's left edge** (words in § Copywriting).
  Widths, Helvetica 9 pt (2026-12-08): Imperial 70.3 mm and 51.9 mm; Metric **77.1 mm** and 55.1 mm — so the slot is 80 mm wide and
  neither line ever wraps, which keeps `"Fit to page."` from being cut across two lines (at the how-to box's own 64 mm inner width
  it broke as `Fit to` / `page."`). It reads as D-11's "one print line" in two sentences; both are in both systems.
- **The scale square** is exactly `inchesToMm(2)` in both systems, drawn as `drawScaleSquare` draws it (`:356`); its caption follows the
  chosen system through `formatCalibrationMark` (`measure-display.ts:346`) — `2"` / `50.8 mm`, the Rule 2 calibration exception, the
  app's one millimetre figure with a decimal — and wraps at its dash onto two 8 pt lines when wider than the square, exactly as today
  (`scaleSquareCaptionLines`, `:386`; today's caption is made at `:351-354`). Widths with the new last words, Helvetica 9 pt bold:
  Imperial 49.9 mm (one line, under the square's 50.8), Metric 68.8 mm (two lines at 8 pt).
- **Dims and marks (Rule 2):** every label on the sheet is a **dim**, formatted by the function the tiled template already uses.
  The station names (`Nose 12"` / `Nose 30.5 cm`) are distances along the board (`stationLabel`, `measure-display.ts:325`); the figure
  after the dash is the board's full width at that station through `formatDim` (`build-template-pdf.ts:455-461`); a wing's figure is
  its distance from the tail through `formatDim` (`template.ts` `wingMarkDistanceText`); the name block's dims row carries `cm` once in
  Metric, on Thickness (`build-template-pdf.ts:818-831`); Volume is litres. The sheet has **no mark-family figure** except the roll and
  page widths in the card and the shop line (`formatMark`: `24"` / `610 mm`), which are paper stock sizes read with a tape.

### 4. The download from the dialog (question D)

- **The tap starts the download and nothing is awaited.** The Safari rule (`components/3d/export-cnc.ts:7-25`; the board file's
  idiom, `components/setup/board-file-download.ts`): the PDF is built synchronously in the click handler, its bytes
  (`doc.output("arraybuffer")`) become a Blob, a hidden `<a download>` is clicked and removed, the address is revoked a minute later.
  `application/pdf` is the Blob's type.
- **Why no font fetch.** The order form awaits its fonts *after* `openPrintTab()` has already opened a tab inside the tap
  (`print-order-form.ts:13-15`, `order-form-pages.tsx:56-58`): the tab is the thing held open across the wait. A download has no such
  thing to hold open, so it cannot await anything. The long sheet is therefore drawn in jsPDF's built-in Helvetica, which needs no file
  (§ 13), and the only thing not in hand at the tap is the builder's own code, which a premium shaper's browser has fetched when the
  dialog opened (§ 6). Until it has arrived, the button is `disabled` and reads `Preparing…`.
- **Not the one-tick deferral.** `handlePrint` defers its work one tick so `Preparing…` can paint (`export-preview-dialog.tsx:276-280`);
  a download must not (a `setTimeout` leaves the tap). The build of a vector page is a few hundred line segments and a few text runs
  and is expected to take well under a tenth of a second; the planner measures it on the founder's iPhone (§ Open items 9). If it
  is ever too slow, the fallback is to draw ahead of the tap (when the card is picked) and have the tap save the bytes — never to
  defer.
- **iPhone, iPad, Android:** the same `download` as `saveBrdExport` (`export-cnc.ts:61-64`), through the hidden link; no new tab, no
  `print-pdf.ts` path. The planner proves it on a real iPhone Safari, an iPad, the Home Screen app and an Android phone (§ Open items 8).
- **File name:** `{stem}-long-sheet.pdf`, `{stem}` = `boardFileStem(boardName)` (a fixed suffix, so a name can never shape a path).
  Not `-template.pdf`: the tiled template already prints as `{slug}-template.pdf` (`build-template-pdf.ts:1243-1251`), so a shaper
  who keeps both would otherwise have two files of the same name for two different things. The PDF's title property is the file name
  without its extension, as `printPdf` sets it (`print-pdf.ts:57`).
- **After the tap:** success closes the dialog (`setOpen(false)`, as `:315` does); a throw sets the failure line. There is no `generating`
  guard to hold since nothing is asynchronous, but the existing `generatingRef` double-press guard still covers the module-loading window.
- **Failure line** (`Couldn't make the sheet — try again.`): the dialog's existing failure `<p>` (`:437-439`, `text-sm text-destructive`),
  which is the same ink as `text-surf-warning-ink` (`globals.css:845`). The new words keep the line's own size so it sits with its
  siblings; the two sizes (the dialog's 14 px, the 3D panel's 12 px) are an existing difference the planner leaves alone. The error clears
  when a different card is picked, so `Couldn't get the pages ready to print` can never sit under the long sheet or the reverse.
- **Disabled state:** the dialog has no "board can't be drawn" state (its geometry always exists, `:227`); the button is disabled only
  while `Preparing…` (the builder not yet arrived).

### 5. The 3D page's two buttons (question E)

**Where.** In `ExportSection`, as a sibling *after* the `data-three-d-export` block, inside one new wrapper `<div className="flex
flex-col gap-2">` that holds both. The existing block's markup is not edited (`three-d-controls.tsx:320-353`): its heading, Export .brd
File, its three notes and its status line stay byte-for-byte, so `e2e/three-d-export.spec.ts:117-118` and the `-swallow` / `-channels`
hooks keep matching one element each. The pair is its own block, `data-three-d-cad-export`, with no heading of its own (it sits under
EXPORT's).

**Markup, unlocked (premium), per button** — Export .brd File's own is `<Button ref={buttonRef} type="button" data-lock-exempt
disabled={state.kind === "cant-build"} onClick={onExport} className="w-full border-surf-on-accent bg-surf-accent text-surf-on-accent
hover:bg-surf-accent/85">` (`three-d-controls.tsx:324-331`); the new ones are the same element in the outline variant:

```tsx
<div>
  <Button type="button" variant="outline" data-lock-exempt data-three-d-step
    disabled={state.kind === "cant-build" || !ready} onClick={onStep} className="w-full">
    {THREE_D_COPY.exportStepButton}
  </Button>
  <div role="status" aria-live="polite" data-three-d-step-status={stepState.kind}
    className={cn("mt-2 text-xs font-normal empty:mt-0", stepState.kind === "failed" ? "text-surf-warning-ink" : "text-surf-ink-muted")}>
    <CadStatus … />
  </div>
</div>
```

and the same for `.dxf` (`data-three-d-dxf`). The status line is the .brd's own class string
(`mt-2 text-xs font-normal` + `text-surf-warning-ink` / `text-surf-ink-muted`, `:344-352`) plus `empty:mt-0`, so an idle line, empty as
the .brd's is, costs no 8 px of air between the buttons. `data-lock-exempt` because exporting changes nothing (`:297-304`): the
buttons stay live on a locked board, as the .brd's does.

- **Order: STEP first, then .dxf.** The solid is the headline of the pair (the founder first asked for ".shp", meaning STEP, and CONTEXT
  names it first); the .dxf is the lighter companion. *(Claude's discretion — founder may overrule.)*
- **Labels:** CONTEXT's `Export STEP File` and `Export 3D .dxf File`, in the .brd's own pattern. A better pair was weighed (`Export STEP
  Solid`, `Export .dxf Mesh`) and rejected: the founder's words, and the format names a CAD user searches for, are the labels.
- **Stacked, full width**, not two-across: `Export 3D .dxf File` is 123.1 px at 14/500 and a button is 145 px with its padding, but the
  column's content is only 259 px at its narrowest (340 − 1 border − 80 padding) and two across would leave 125 px each.
- **Done lines** (§ Copywriting) are one per button, so a shaper who saves all three sees three file names; they stay until that
  button's next press or until the shaper leaves the screen, as the .brd's does (`three-d-screen.tsx:473` comment). The writer's
  return supplies every figure: STEP `{ fileName, sectionCount }`; .dxf `{ fileName, sliceCount, faceCount }`.
- **Failed line:** `Couldn't make the file — try again.` in warning ink, that button's own line; `console.error` as `onExport`'s catch does
  (`three-d-screen.tsx:477-505`); pressing again is the retry.
- **No preview** (D-14) and **nothing under either button about anything left out** (D-04, D-06): both files carry the notch, the
  wings and every BOTTOM cut including the channels, built from `built.surface` — the very surface the screen draws — **never from the
  `.brd`'s square-tail, no-channels surface** (`three-d-screen.tsx:484-492`).
- **File names:** `{stem}.step` and **`{stem}-3d.dxf`**. `.step`, not `.stp`: the standard's full extension, accepted by Fusion 360,
  Rhino and SolidWorks alike, and it matches the button's word. The .dxf carries `-3d` because a `.dxf` alone is ambiguous (CAD users
  receive flat ones all day) and it keeps Phase 16's `{stem}-3d.zip` convention (`cnc-files.ts:86`); the STEP is 3D by its nature and
  the .brd is `{stem}.brd` (`brd.ts:886-893`). Phase 16's zip held a flat `{stem}.dxf` wireframe, so reusing the bare name for a file
  that holds a wireframe *and* a mesh would hide the difference.
- **State.** Today's one `ExportState` (`three-d-controls.tsx:96-100`) becomes three of the same four kinds, one per button (.brd, STEP,
  .dxf); the `done` kind carries the file name and the writer's counts. The .brd's keeps its preview flow untouched.

### 6. The locked treatment (question F — D-15 for a free, signed-out or lapsed shaper)

Phase 19's locked YOUR BRAND drew a heading and one line and **no disabled control** (`19-UI-SPEC.md` § "The section, not premium",
`your-brand.tsx:47-55`). D-15 differs on purpose: the card and the two buttons are **drawn, greyed, not pressable, each answered by one
short line**. One reading for all three kinds of visitor, so the page never tells a lapsed shaper from one who never paid (as Phase 19).

**The card (locked).** The fourth card is in the picker, in its place, same size, same border (`border-surf-line`, not the accent), with its
title in the usual style but at **50% opacity** (`opacity-50` on the title span only — 3.03 / 3.03 / 4.92 / 3.06 against the ground) and
its description slot holding the premium line, **undimmed** (`text-xs text-surf-ink-muted`, 6.28+ against the ground). It is
`aria-disabled="true"` with `aria-pressed={false}`, its `onClick` returns at once, and it takes **`pointer-events-none`**, which also
silences `hover:border-surf-accent-ink`. It stays reachable by Tab, and because its premium line is *inside the button* it is part of the
button's accessible name (`Full Sized Template - One Long Sheet One long sheet for a plotter is a premium feature.`), so a screen
reader hears why with no extra wiring. Its dimmed element is the title, not the card, so the **focus ring (`focus-visible:ring-2
ring-surf-accent-ink`) stays at full strength**. Full Sized Template remains the default and the only way to be pressed.

**The buttons (locked).** Both are the same outline `Button` as the unlocked ones, plus
`aria-disabled="true" aria-describedby="three-d-cad-locked" aria-disabled:pointer-events-none` — shadcn's own `disabled:pointer-events-none`
(`button.tsx:7`) re-keyed to `aria-disabled:`, because a `disabled` button leaves the Tab order and a screen reader never lands on it to
find the line. `onClick` returns at once. **The dimming is on the label, not the control:** the button's text is wrapped in a
`<span className="opacity-50">` (3.03 / 3.03 / 4.92 / 3.06 against the ground, the card's own rule), so the outline border and the
`focus-visible` ring stay at full strength and a keyboard user can see where focus is. (The View Side button dims the whole control,
`three-d-controls.tsx:284-285`; that is a waiting state, not a locked one, and its ring is never the only cue.) *Amended 2026-12-08 on the
checker's recommendation; before it the whole button dimmed and the ring fell to about 2.2–2.7.*

**One line for the pair, not one each.** `CAD files are a premium feature.` (185 px at 12/400, one line at every column width), directly
under the second button, `<div id="three-d-cad-locked" data-three-d-cad-locked className="text-xs text-surf-ink-muted font-normal">`, which
is the .brd's note class (`:333`) without its `mt-2` (the block's `gap-2` spaces it). Two buttons need one reason; two identical lines
would be noise. A locked pair has **no status regions** (nothing to announce). *(Claude's discretion — founder may overrule.)*

**The server rule, plainly.** Premium is decided **on the server**, by `isPremiumClaims` (`lib/premium.ts:16`), once, where every page is
rendered (`app/layout.tsx:77-84`), and the browser is told only the answer (Phase 19 D-05). Phase 20 reuses that hand-off rather than
adding a second one: the picker and the 3D controls read it through `useBrand()` (`brand-provider.tsx:257`). The Phase 19 source test
that forbids any component importing `lib/premium` or `lib/brand-server` (`brand-source.test.ts:73-91`) holds unchanged.

**What "a free account's page never receives a way to make the file" means here.** The long-sheet builder, the STEP writer and the
mesh-DXF writer are not imported statically by any file a free page loads. A premium page loads each through a dynamic `import()`
started by an effect keyed on the premium answer — `YourBrand`'s own pattern (`your-brand.tsx:24-26`, the `useEffect` preload `:38-40`) —
and keeps the arrived module in a ref, so the tap calls it synchronously (§ 4). A source test in the spirit of
`brand-source.test.ts:130-155` pins it: no static import of those modules from the dialog, the 3D controls or the screen. This is a
product gate, not a security boundary — the files are made in the browser from the shaper's own board, nothing server-side is withheld,
and a static JavaScript file is publicly addressable, exactly as Phase 19 accepted for the logo section (D-05, "never receives").

**Which flag.** Add one derived boolean to `useBrand()`: `premium: boolean`, true for `handoff.kind === "premium"` **and**
`handoff.kind === "unreadable"`. **`"unreadable"` is not a not-premium state**: `brandHandoffFor` returns `{ kind: "locked" }` for every
non-premium account and reaches `"unreadable"` *only* for a premium one whose brand read failed
(`lib/brand-preference.ts:395-403`). A paying shaper whose database read hiccuped must not find their PDF and CAD files locked, and the
files never needed the brand. (`YourBrand` rightly shows its own unreadable line; that belongs to branding, not here.) A signed-out
visitor is `{ kind: "locked" }` (`lib/brand-server.ts:58`). Premium lapsing mid-visit takes effect at the next page load, when the layout
is re-rendered — the same lag Phase 19 accepted. The Playwright seam is `e2e/helpers/brand.ts`'s `brandStandIn(page, choice)`: every
`BRAND_STAND_IN_CHOICES` key makes the visitor premium (`lib/brand/brand-stand-in.ts:66-82`) and `unreadable` is how the suite proves
the files stay unlocked then; with no cookie the visitor is free; dead in production (`e2e/prod/brand-stand-in.spec.ts`).

### 7. Room (question G)

**The 3D panel scrolls today**, so nothing is clipped: the controls column is `min-h-0 flex-1 overflow-y-auto`
(`design-screen-shell.tsx:154`), with `p-10` on a computer and `max-shell:p-4` plus a 3.3125rem + safe-area end block on a phone, so the
last row clears the phone's Undo/Redo pair. Controls column: `basis-[340px] max-w-[400px]` (`:85`), so content is **259 px** at 340 and
**319 px** at 400 on a computer, **328 px** on a 360-dot phone.

| Block | Computer (mouse, `h-8`) | Phone / finger (`coarse:h-11`) |
|-------|------------------------|--------------------------------|
| Pair, idle | 32 + 8 + 32 = **72 px** (+ 8 px gap from the .brd block) = 80 | 44 + 8 + 44 = 96 (+ 8) = 104 |
| Pair, both done lines (each wraps to 2 lines of 16 px at 259 px; 3 for a long name) | 80 + 2 × (8 + 32) = **160** | 104 + 80 = **184** |
| Pair, locked (buttons + one 16 px line) | 32 + 8 + 32 + 8 + 16 = **96** (+ 8) = 104 | 44 + 8 + 44 + 8 + 16 = 120 (+ 8) = 128 |

The worst case adds about 160–184 px to a panel that already scrolls; the pair is the last row on the page, so the end block under it is
what `e2e/prod/phone-controls-clear-undo.spec.ts` must prove still clears the Undo/Redo pair (§ Open items 14).

Words at their type size (Inter, 2026-12-08): the longest button label `Export 3D .dxf File` 123.1 px ≪ 259. Done lines, 12/400, at 259 px:
`Downloaded Fish 5'10.step. One solid from 38 cross-sections, in millimetres.` 434 px → 2 lines; `Downloaded Fish 5'10-3d.dxf. The curves, 38
slices and 30,720 faces, in millimetres.` 483 px → 2 lines; both wrap inside the panel, the file name having been cut to 80 letters by
`boardFileStem`, so the longest line is bounded.

**The picker on a 360-dot phone.** The dialog is `max-w-[calc(100%-2rem)]` below 640 and `sm:max-w-sm` above (`dialog.tsx:56`): **328 px** at 360,
content 296, card text 270 (296 − 2 border − 24 padding). `Full Sized Template - One Long Sheet` is **255.4 px** at 14/700 (an upper
bound for 600), one line with 14.6 px spare; the description wraps to 2 lines (`479 px` Imperial, `503 px` Metric at 12/400 — 2 lines
at 326 px, possibly 3 at 270 px, which the scrolling column absorbs). A card is about 82 px (2 + 24 + 20 + 4 + 32) so four cards and
three gaps are about **352 px**, 90 px more than today's 262. The dialog is `max-h-[85dvh] overflow-y-auto` (`:328`), its footer inside the
scroll, so the extra card scrolls like the rest; the long sheet's own preview (a tall sliver, § 14) is *shorter* than the Overview and
Full Sized previews' 280 px budget on a short board, so choosing the fourth card never makes the dialog taller than the others do.

### 8. Nothing new on screen (question I)

No new icon, hue, token, screen type size or shadcn component. Each new control reuses: the card — `ARTIFACT_CARD_CLASS` (`:110-111`); the
dialog button — the existing accent `Button` (`:444-452`); the preview — `PreviewPage` (`:186-200`); the two 3D buttons — `Button
variant="outline"` as the View buttons use it (`three-d-controls.tsx:265`); their lines — the .brd's status line class (`:344-352`) and
its note class (`:333`); the locked look — shadcn's `disabled:pointer-events-none` re-keyed to `aria-disabled:` (`button.tsx:7`) with a 50%-opacity label span. Paper: § Typography.

### 9. Accessibility (question J)

- **`aria-disabled`, not `disabled`, on every locked control** (§ 6): a `disabled` button is skipped by Tab and a screen reader never finds
  its line; `aria-disabled="true"` + `aria-describedby` (buttons) or the line being part of the name (card) tells the shaper *why*, with
  the click ignored. The one `disabled` use is the can't-be-drawn state (Phase 16's own look, `three-d-controls.tsx:324-331`), whose reason is
  the existing line under Export .brd File.
- **Status lines** are `role="status" aria-live="polite"`, always in the DOM, empty until used — the .brd's own pattern (`:344-352`),
  one per CAD button so each result is announced where its button is.
- **The card list's semantics are the existing ones**: a `role="group"` named `What to print` of `<button aria-pressed>` (`:335-343`),
  not radios; the locked card is one more such button with `aria-disabled`. Playwright finds the dialog by role and name (`getByRole("dialog", { name: /export|print|template/i })`,
  `e2e/board-lock-screens.spec.ts:768-770`); no `data-testid` is added to the dialog, and a locked card is asserted by
  `toHaveAttribute("aria-disabled", "true")`, never by clicking it.
- **The preview cell** has `role="img"` and a spoken name (§ Copywriting), as the other two previews do (`:375`, `:400`, `:429`).
- **No keyboard trap, no motion, no timer.** Nothing here animates.

### 10. The three screen switches (question K)

Nothing here reads a new media query and none is added. The picker and the panel inherit **width → layout** (`shell:` is `width >= 820px`
and `max-shell:` is below it, `app/globals.css:134-144` — the 3D panel's padding and end block), **pointer → size** (`coarse:h-11` on
every new `Button` via `button.tsx:26`; the card is a plain button of fixed padding), and **height → short screen** only through the
dialog's existing `max-h-[85dvh]` scroll (`:328`) and the panel's existing scroll (`design-screen-shell.tsx:154`). The pointer variant
never moves a layout (CLAUDE.md § Layout), and none of the three is used for the other's job.

### 11. Rule 2 and the files (question L)

- **Every number in every file is the board's own millimetres from the surface** (D-17): the done lines say `in millimetres`, as Phase 16's
  did (`16-UI-SPEC.md` § 7), and the 3D copy file's own prose is British (`a centre fin`, `three-d-copy.ts:89`). The STEP's unit declaration is
  millimetres and the DXF header already says so (`$INSUNITS 4`, `$MEASUREMENT 1`, `lib/export/dxf.ts:27-31`) — a file-format matter the
  planner settles, never a display choice.
- **The sheet's labels follow the chosen system** through the functions in § 3.
- **`lib/units-isolation.test.ts` gains the new sheet file automatically**: `findPrintSurfaceFiles()` walks every non-test `.ts` / `.tsx` under
  `components/template` fresh on each run (`:191-225`) and checks each for the banned imperial formatters (`:654`, `:781`, `:806`); the planner
  also adds the file to the `PRINT_SURFACE_DISPLAY_FILES` ledger as `converted: true` (`:63-68`). `lib/geometry/template.ts`, which holds
  the new constants and words, is already on that ledger (`:67`). `components/3d` and `lib/export` are in neither walk list, so the planner adds
  a source test banning `25.4` and the inch / unit formatters in the two new writers, which is what D-17's "no conversion in `lib/export/`"
  needs to be enforceable.

### 12. States (question M)

| State | Fourth card | Dialog button (card picked) | The pair on 3D |
|-------|-------------|------------------------------|----------------|
| **Premium** | Live; description as § Copywriting | `Download PDF` | Both live; status lines empty |
| **Premium, brand unreadable** | As premium (§ 6) | As premium | As premium |
| **Premium, code still arriving** | Live | `Preparing…`, `disabled` | `disabled`, no line |
| **Free / signed out / lapsed** | Locked: title at 50%, premium line, `aria-disabled` | Never shown (the card cannot be picked) | Locked: both labels dimmed to 50%, borders and focus rings full, one line `CAD files are a premium feature.`, `aria-describedby` |
| **Board can't be drawn** | n/a (the dialog always has geometry) | n/a | `disabled`; the existing line under Export .brd File says why |
| **Build or download fails** | n/a | The dialog stays open, the failure line `Couldn't make the sheet — try again.` | That button's line, warning ink, `Couldn't make the file — try again.` |
| **Done** | n/a | The dialog closes; the browser shows the download | That button's line: `Downloaded {file}. …`, file name in ink |
| **Locked board** (a design lock) | Live (`data-lock-exempt` scope, like Print) | Live | Live (`data-lock-exempt`) |

**While a build runs:** all three builds are **synchronous inside the tap** (Phase 16's preference, `16-UI-SPEC.md` § 7), so there is
normally no working state. If the STEP's surface fitting turns out to take long on a phone, this contract still requires the single-tap,
nothing-awaited download — the planner must **prove it on the founder's real iPhone and bring any shortfall back to him** rather than
invent a two-tap flow or move the build off the tap. `THREE_D_COPY.exportWorking` (`Making the file…`, `three-d-copy.ts:135`, unused today)
is held in reserve for that case and is not used now.

### 13. The long sheet's typeface and build (question O — ★)

| | (a) A third jsPDF module beside `build-template-pdf.ts` | (b) One `SheetPage` in the sheet grammar |
|-|-----|-----|
| Face and ink | Helvetica, pure black — the very tiled template it stands beside in the picker | Embedded Inter, `palette.ink` — the order form's |
| Build | Synchronous; nothing to fetch | Needs `loadSheetFonts()` (`sheet-fonts.ts:28-37`) — a cached *promise* with no synchronous read, so a download would need a new accessor and the fonts fetched when the card is picked |
| Download inside the tap | Natural | Only if the fonts are already in hand; otherwise Safari may block it |
| Picture in the dialog | A numbered cell (the other cards have no better) | A free SVG of the sheet (`SheetPageSvg`) — at 584 × 1,850+ mm a sliver nobody can read |
| Reuse | All the tiled drawing and every placement, once exported | Every drawing item would be re-expressed as grammar items |
| The founder's rule | "the site's font" was ruled for the **order form** (261202-v6c); the three template printouts were left in Helvetica when he ruled it | Honours that ruling for a fourth printout |

**Chosen: (a).** The long sheet is the tiled template's drawing drawn once, in the same face and ink, and a download cannot await a font
fetch. The founder's "site's font" ruling covers the order form's pages, which he said he would reformat later; he has not asked for the
templates to change face, and a fourth template in a different face from its three siblings in the same picker would be the odd one out.
The picture a grammar page would give is worth nothing at this size. The build is therefore **one synchronous function, called in the tap**:
`buildLongSheetPdf(options): jsPDF`, taking the same `geometry`, `marks`, `boardName`, `dims`, `system` the tiled builder takes. The
tiled builder's private drawing helpers (`drawOutlineCurve :243`, `drawMarks :484`, `drawTailClosure :572`, `drawScaleSquare :356`,
`drawNameBlock :1021`, `stationToY :213`, `halfWidthToX :220`) are exported or lifted into one shared module so the two builders cannot
drift — with the tiled output **byte-identical** (its frozen digests, `template.test.ts`, stay green). *(Claude's discretion — founder may
overrule; the founder-visible cost is that this sheet does not match the order form's Inter.)*

### 14. The picker's preview for the long sheet (question P)

The diagram's budget is 260 × 280 px with cells between 14 and 56 px wide (`DIAGRAM_*`, `:116-122`). **One tall `PreviewPage` cell**, index 0
(the accent-filled `1`), at the page's own proportions — 584.2 : (board + 20) mm — fitted by the same width bound: cell width =
`min(56, 280 ÷ aspect)`, never under 14, centred like the others (`flex justify-center`). So a 4'0" board draws 56 × 119 px, a 6'0" board
56 × 177, a 12'0" board 44 × 280: a true-proportion sliver, honest about being long and narrow, costing one `div`. It is `role="img"` with the
spoken name `1 page, as long as the board, nose at the top`, and the caption under it is the dialog's usual `text-sm text-surf-ink-muted` line
(§ Copywriting). The aspect comes from the same pure page-size function the PDF uses (§ 15), so the picture can never disagree with the file.
No Paper Saver or tile-grid logic applies to the card: `computeDiagramSizing` and `computeStripDiagramSizing` are not called for it, and the
paper pick does not feed it.

### 15. The pure functions this contract implies (Rule 1; the planner writes the tests)

- In **`lib/geometry/template.ts`**: `computeLongSheetLayout(geometry)` returning the page size (`LONG_SHEET_WIDTH_MM`, `geometry.length + 2 ×
  LONG_SHEET_MARGIN_MM`) **and a one-page `TemplateLayout`** (one `TemplatePage`, station range `[0, length]`, half-width range `[0, 564.2]`, margin
  10 mm) — so every existing placement function (`markPlacements`, `markLineSegments`, `tailClosureSegments`, `nameBlockPlacement`,
  `howToBoxPlacement`, `scaleSquarePlacement`) works unchanged on the long page; plus `longSheetCaption(system)`, `longSheetSquareCaption(system)`
  and `longSheetShopLines(system)`. Tested against the numbers in § 2 and § 3 (page sizes for 4'0", 6'0", 12'0"; furniture inside the page and off
  the curve for the preset boards at both extremes of width; both systems' strings).
- In **`components/template/`**: `buildLongSheetPdf(options): jsPDF` and `longSheetFileName(boardName)` (`boardFileStem` + `-long-sheet.pdf`),
  tested for page count 1, page size read back, and the label text.
- In **`lib/export/`** (writers, planner's design): the STEP writer and reader and the mesh `3DFACE` entity, each returning the counts the done lines
  quote, read back in their own tests the way `readDxf` is (D-01, D-05).
- A source test that no free-path file statically imports the three builders (§ 6).

---

## Where this contract reads CONTEXT one way of two

None of these changes a locked decision; each is a reading the founder can reverse.

| Decision | Reading here | The other reading |
|----------|--------------|-------------------|
| D-15 "greyed, nothing pressable" | Greyed and **inert to every pointer and click**, but still reachable by Tab (`aria-disabled`) so a screen reader hears why | Truly `disabled`, out of the Tab order |
| D-15 "locked … premium" for a premium shaper whose brand read failed | **Unlocked** (`"unreadable"` exists only for premium accounts, `brand-preference.ts:395-403`) | Locked with the free state |
| D-08 "from `template.ts`'s existing placements" | The name block inside the outline near the nose, the square in the nose-end corner, the shop line in the how-to slot — all by the existing functions | The three together beside the tail, which needs new placement maths |
| D-10 "named for the board through `boardFileStem`, as every file does" | `{stem}-long-sheet.pdf` through `boardFileStem`; note the three tiled PDFs are named by a lowercase slug instead (`build-template-pdf.ts:1243-1251`), so "as every file does" is true of the .brd, the board file and the CNC files, not the tiled templates | The slug |
| D-10 "fonts and the drawing prepared the way `print-order-form.ts` prepares its PDF" | The same *aim* (everything in hand before the file is made) reached by using a face that needs no fetch | Fetch Inter ahead and build from the cache (§ 13) |
| D-11 "one print line" | One sentence group of two printed lines, both systems | A single wrapped line |
| D-12 "a fourth card in TEMPLATE's picker" | One dialog, so the card also appears behind SUMMARY's Print Template button (`components/summary/order-form-pages.tsx:98-104`) | A card only when opened from TEMPLATE |
| D-14 "the done line names the file saved" | Names the file and quotes the counts the writer returns | The file name alone |
| D-09 "Every half outline … fits (a 25"-wide board's 12.5" half …)" | The app's widest board is 31" (half 15.5"), and it still fits with 170.5 mm spare (§ 2) | — (CONTEXT's example understates, the claim holds) |

---

## Discretion calls

Every call this contract made where CONTEXT left the choice to Claude. ★ marks the ones the founder would most likely want to
see on one card.

| # | Call | Made | Alternative |
|---|------|------|-------------|
| 1 ★ | The long sheet's typeface and build | Helvetica jsPDF module, synchronous, in the tap (§ 13) | Inter through the sheet grammar, fonts fetched ahead |
| 2 ★ | Which end of the roll is the nose, and where the furniture sits | Nose at the start of the roll (top of the page); name block inside the outline near the nose, square in the nose-end corner, shop line below it — all existing placements (§ 2) | Everything beside the tail's narrow end |
| 3 ★ | The fourth card's title and place | `Full Sized Template - One Long Sheet`, last | `Long Sheet`, or second |
| 4 ★ | Locked look | Card: title at 50%, premium line undimmed; buttons: label at 50%, border and focus ring full; all `aria-disabled`, inert to pointer; one line under the pair (§ 6) | `disabled`; whole control dimmed; one line each |
| 5 ★ | Premium lines' words | Card `One long sheet for a plotter is a premium feature.`; pair `CAD files are a premium feature.` | Longer lines naming each button |
| 6 ★ | An unreadable brand | Unlocks the files (premium by construction) | Locks them |
| 7 ★ | The CAD buttons' look and order | Outline variant (the .brd stays the one accent fill); STEP first, then .dxf | Accent fill on all three; .dxf first |
| 8 ★ | The dialog in download mode | `Download PDF`, no icon; the paper-size group hidden; the dialog closes on success with no done line | A download icon; the group dimmed; a done line in the dialog |
| 9 | Done-line words and counts | `One solid from {n} cross-sections`; `The curves, {n} slices and {n} faces`; thousands comma | Longer lists of what each file holds |
| 10 | File names | `{stem}-long-sheet.pdf`, `{stem}.step`, `{stem}-3d.dxf` | `-template.pdf`, `.stp`, `{stem}.dxf` |
| 11 | The preview | One tall cell at page proportions, caption without a length | Words only; a caption with the page length |
| 12 | Margins, page box, page label | 10 mm all round (the tiled template's), no box, no label | A box and a label |
| 13 | The roll and page widths in Metric | `610 mm` and `584 mm` through `formatMark` | `24"` kept in both systems as a trade name |
| 14 | The square's caption | `… — measure before cutting` | Today's `… before taping` |
| 15 | One status line per CAD button | Each button's own, `empty:mt-0` when idle | One shared line naming the last file |
| 16 | The failure line's size | The dialog's own 14 px; the 3D page's 12 px; the same ink (`--destructive` is `--surf-warning-ink`) | Unify both |

---

## Open items for the planner

None blocks the plan; each needs a code decision.

1. **A one-page `TemplateLayout`.** `TemplateLayout.paper` is a `PaperSize` (`template.ts:43`, `:77-84`); the long page is neither. Widen the field (e.g.
   `PaperSize | "long-sheet"`) or return a layout-shaped object beside it, without changing any tiled call site, `computeTemplateLayout` or its frozen
   digests (`template.test.ts`).
2. **Export the tiled builder's drawing helpers** (§ 13) or lift them to a shared module; keep `buildTemplatePdf`'s output byte-identical.
   `templateScaleSquarePlacement` (`build-template-pdf.ts:1166`) and `templateHowToBoxPlacement` (`:1150`) hard-code page-0 and paper geometry; they need a
   long-page counterpart or a parameter.
3. **One `download`.** `download` is private to `export-cnc.ts:14` and duplicated in `board-file-download.ts`. Lift one to a shared file, export it, and
   have the three new callers and `saveBrdExport` use it. `print-paths.test.ts` is unaffected (no `print()`).
4. **The premium flag and its seam.** Add `premium` to `useBrand()` (§ 6); add the source test (no static import of the three builders from a free path;
   the arrived modules held in refs); look once in the picture at a locked button with keyboard focus (its ring is full strength, its label at 50%, § 6).
5. **The code fetch's three states** (arriving / ready / failed) for the dialog and for the 3D controls: the buttons `disabled` while arriving; on a failed
   fetch the existing failure lines, and a retry on the next press.
6. **Generalise `ExportState`** to one per button (§ 5) and `ExportSection` to the wrapper-plus-sibling structure, leaving the `data-three-d-export`
   block untouched.
7. **Tests.** Unit: the layout, the strings in both systems, the three writers' read-backs. e2e (use `brandStandIn`, `e2e/helpers/brand.ts:11-15`): a free
   visitor sees the card and both buttons with `aria-disabled="true"` and their lines; a premium one downloads all three (a `download` event on desktop and
   Android); `unreadable` stays unlocked; `printEveryArtifact` (`board-lock-screens.spec.ts:758-808`) skips the locked card for a free visitor and covers the
   download for a premium one; the regexes `:765-769` are unchanged; no spec may look for the `Print` button (`{ name: "Print", exact: true }`, `:770`) while
   the long sheet is picked.
8. **Real-device checks** (the founder's phone and the planner's list): the PDF download on iPhone Safari, iPad, the Home Screen app and Android; the
   `download` of `application/pdf` rather than opening in a viewer on iOS; Fusion 360 opening the STEP and the .dxf (D-02, D-07).
9. **Speed.** Measure the long sheet's build and the STEP's fit on an iPhone-class device. The contract's line is a single tap with nothing awaited (§ 12).
10. **Page size read back.** A test reads the PDF's page box (`/MediaBox`) for 4'0", 6'0" and 12'0" boards and asserts one page.
11. **The units ledger and the writers' source test** (§ 11).
12. **`/privacy`.** D-18 is confirmed (no change); the planner records that in the plan.
13. **The dialog's two error sizes** (`text-sm text-destructive` vs the 3D panel's `text-xs text-surf-warning-ink`): left as found; unify later if the founder wants.
14. **`e2e/prod/phone-controls-clear-undo.spec.ts`**: the pair is now the last row of the 3D column; extend the spec to it.
15. **Counts.** The STEP writer returns the cross-sections it fitted through; the .dxf writer returns slices and faces; the done lines quote only those.

## Amended by the planning research (2026-12-09)

Read with `20-RESEARCH.md` and CONTEXT's D-19–D-24. Where a line below differs from the sections above, this block wins.

1. **§ 12 "While a build runs" is superseded by D-19.** The CAD files are built ahead in a module Worker when the premium 3D page has its surface
   (a 12'0" board: STEP about 0.5 s, DXF about 0.9 s in Node; an estimated 1.5–3 s on an iPhone), and the tap only downloads cached bytes,
   synchronously, inside the gesture. The "Premium, code still arriving" row of § 12 extends to **"Premium, file still being made"**: both
   buttons `disabled` with the label `Preparing…` (the dialog's own word), no status line; `THREE_D_COPY.exportWorking` stays unused. The
   long sheet is unchanged: synchronous inside its tap (under 6 ms measured). § 5's "makes and saves" for the pair becomes "saves what the Worker
   made"; the done lines and counts are unchanged (the Worker returns them with the bytes).
2. **§ 6's flag is named `proFiles`, not `premium`** (D-23): `premium` is already a local in `components/brand-provider.tsx:106` meaning the
   premium hand-off alone. `proFiles` is true for `handoff.kind === "premium"` and `"unreadable"`, as § 6 defines it.
3. **Paths corrected:** `YourBrand` and its dynamic-import pattern live at `components/brand/your-brand.tsx` (not `components/settings/`);
   the premium source test is `components/brand/brand-source.test.ts`; `useBrand` is in `components/brand-provider.tsx`.
4. **Downloads are provable on all three Playwright profiles**, the iPhone (WebKit) one included: `e2e/three-d-export.spec.ts:36` and `:150-153`
   already await `page.waitForEvent("download")` there. Open item 7's "desktop and Android" reads "all three profiles".
5. **File sizes are accepted as measured** (D-20): STEP 9–21 MB, 3D .dxf 11–24 MB, every ring and every screen triangle. Nothing on screen
   quotes a size.
6. **The Fusion 360 volume tolerance is 0.5%** (D-21); the founder's first Fusion look happens on the research's sample files at his
   convenience (D-22), the plan's go-live checkpoint repeats it on the built files.

---

## UI Considerations

> Populated by the ui-phase UI-consideration probe (Step 9.5) and lifted by plan-phase's
> `## UI Considerations` lift rule via the identical rule as SPEC `## Edge Coverage`. Shape-rooted UI *state*
> coverage (empty / loading / error / populated / partial / overflow / zero-one-many / long-text).
> Empty-state and error-state COPY live in `## Copywriting Contract` above — this section covers
> state coverage and REFERENCES those rows rather than restating the copy (de-dup).

Probed 2026-12-08 with `ui-consideration-probe.cjs` over the 13 surfaces below (authored kinds, no heuristic classification). Coverage: 50 applicable considerations, 50 resolved (47 explicit, 3 backstop), 0 unresolved, none dismissed. **Explicit** = the contract states a rule the planner can test; **backstop** = the contract implies one and the planner makes the call named in the row. Resolved by the orchestrator under the workflow's `--auto` convention (no dismissals); the founder may revisit any row.

### E01 — The picker column with four cards

_Kinds: list-collection._ the stacked `role="group"` of four cards in the Print Template dialog, Full Sized Template pressed by default, scrolling inside the dialog on a short or narrow screen.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Never empty: `artifactCards` always returns four cards (the three today plus the long sheet) — the count is fixed by code, not by data (§ 1). |
| Loading / in-flight | explicit | Nothing loads to show the cards; they are built synchronously from `system` on render. The only in-flight state in the dialog is the long-sheet builder's code arriving, shown on the Download PDF button as `Preparing…` (§ 4), never on the cards. |
| Error / failure | explicit | The list itself cannot fail; a build failure is the dialog's existing failure line under the preview (E06, § 4), and the cards stay as they were. |
| Populated / happy path | explicit | Four stacked cards in the existing `grid grid-cols-1 gap-2` group, Full Sized Template pressed by default (D-12); about 352 px tall on a 360-dot phone inside the dialog's `max-h-[85dvh] overflow-y-auto` (§ 7). |
| Partial / incomplete | explicit | No partial list: the fourth card is drawn for every visitor, live or locked (D-15); the list never has three cards. |
| Overflow / truncation | explicit | The dialog scrolls (`max-h-[85dvh] overflow-y-auto`, `export-preview-dialog.tsx:328`) with its footer inside the scroll, so the fourth card adds about 90 px that scrolls like the rest (§ 7). |
| Zero / one / many | explicit | Always exactly four; no singular or plural copy depends on the count. |

### E02 — The fourth card, unlocked

_Kinds: interactive-control, static-content._ `Full Sized Template - One Long Sheet` with its download-for-a-print-shop description, pressable by a premium shaper.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | The card is live from the first paint and a press never waits on the builder: picking it only switches the preview, hides the paper-size group and relabels the button; `Preparing…` belongs to the button (§ 4). |
| Error / failure | explicit | A card press cannot fail; the download's failure is the dialog's failure line (E06). |
| Overflow / truncation | explicit | Title `Full Sized Template - One Long Sheet` is 255.4 px, one line in the card's 270 px at 360 dots; the description wraps to two or three lines, the card grows and the dialog scrolls (§ 7). |
| Long text | explicit | Fixed copy: the title and `longSheetCaption(system)` in both systems (479 px Imperial, 503 px Metric at 12/400); no shaper text reaches the card (§ Copywriting, § 7). |

### E03 — The fourth card, locked

_Kinds: interactive-control, static-content._ the same card for a free, signed-out or lapsed shaper: title dimmed, its one premium line, `aria-disabled`, never pressed.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | The locked state is known at the first paint from the server's hand-off (`useBrand().handoff`), so a free shaper never sees a live card flash to locked (§ 6). |
| Error / failure | explicit | None: the locked card has no action to fail, and an `unreadable` hand-off unlocks the card rather than showing an error here (§ 6). |
| Overflow / truncation | explicit | The same card geometry as E02; its premium line `One long sheet for a plotter is a premium feature.` is shorter than the live description and wraps to at most two lines; the title at 50% opacity stays one line (§ 6, § 7). |
| Long text | explicit | Fixed copy, one sentence, in the description slot (§ Copywriting). |

### E04 — The long sheet's preview cell and caption

_Kinds: media, static-content._ one tall accent-filled numbered cell at the page's proportions with the `1 page — 23" wide, as long as the board.` line, replacing the paper-size group.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Never empty while the long sheet is picked: one cell always draws, its aspect from `computeLongSheetLayout(geometry)`, and the dialog always has geometry (`export-preview-dialog.tsx:227`) (§ 14). |
| Loading / in-flight | explicit | None: the cell is one `div` sized from geometry already in hand; nothing is fetched to draw it. |
| Error / failure | explicit | None for the picture; a failed build is the dialog's failure line (E06). |
| Populated / happy path | explicit | One accent-filled `1` cell at the page's proportions — 56 × 119 px for a 4'0" board, 56 × 177 for 6'0", 44 × 280 for 12'0" — centred, `role="img"` named `1 page, as long as the board, nose at the top`, with the caption `1 page — 23" wide, as long as the board.` (`584 mm` in Metric) under it (§ 14). |
| Overflow / truncation | explicit | Height is capped at the 280 px budget by `min(56, 280 ÷ aspect)` and width never falls under 14 px; the caption wraps inside the dialog's width (§ 14). |
| Long text | explicit | A fixed caption with one system-formatted figure (`23"` / `584 mm` through `formatMark`); nothing typed reaches it. |

### E05 — The dialog's button in download mode

_Kinds: interactive-control._ the one accent button reading `Download PDF` (no icon) and `Preparing…` while the code arrives, closing the dialog on success.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `Preparing…` and `disabled` only while the builder's module is arriving (fetched when the dialog opens for a premium shaper); once it is in hand the tap builds and saves synchronously with nothing awaited, so there is normally no working state (§ 4, § 12). |
| Error / failure | explicit | A throw leaves the dialog open and sets `Couldn't make the sheet — try again.` in the existing failure slot; pressing Download PDF again is the retry; a failed module fetch shows the same line and the next press retries (§ 4, Open items 5). |
| Long text | explicit | Fixed labels: `Download PDF` 98.2 px and `Preparing…` 78.0 px at 14/500 on a `whitespace-nowrap` Button (`button.tsx:7`); neither can wrap. |

### E06 — The dialog's failure line

_Kinds: static-content._ `Couldn't make the sheet — try again.` in the existing failure slot, cleared when another card is picked.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | One `<p>` in the dialog body's flex column; it wraps inside the 296 px content width at 360 dots and the dialog scrolls (§ 4, § 7). |
| Long text | explicit | Fixed copy (`Couldn't make the sheet — try again.`, 14 px, warning ink); it clears when another card is picked so it can never sit under the wrong card (§ 4). |

### E07 — The long sheet's drawing

_Kinds: media._ one 23"-wide page as long as the board plus margins: the half outline, stringer, station marks and labels, wing marks and tail closure, nose at the top.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Never empty: a board always has an outline, and the dialog only opens with geometry in hand (`:227`); the half outline, stringer, marks and tail closure are always drawn (D-08). |
| Loading / in-flight | explicit | None on paper: the page is built synchronously inside the tap from the geometry already on screen (§ 4, § 13). |
| Error / failure | explicit | A throw during the build saves no file and shows the dialog's failure line (E06); there is no half-drawn sheet. |
| Populated / happy path | backstop | A 584.2 × (length + 20) mm page, nose at the top, the half outline stringer-to-rail with its station marks, wing marks and tail closure placed by the existing `template.ts` functions (§ 2). Backstop: the planner's test reads the PDF's `/MediaBox` back for 4'0", 6'0" and 12'0" boards and asserts one page with the furniture inside it and off the curve for the preset boards (§ 15, Open items 10), and the founder looks at the PDF before go-live (D-16). |

### E08 — The long sheet's name-and-dims block

_Kinds: static-content._ the board's name, dims row and wing lines inside the outline near the nose, in the system the shaper chose.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | `nameBlockPlacement` scans down from the nose until the outline holds the 74 mm box with 4 mm clearance each side, as on the tiled page (`template.ts:821`, `:803`); the dims row and wing lines wrap inside the box by the tiled builder's own `wrapItemsToWidth` (`build-template-pdf.ts:852`) (§ 2, § 3). |
| Long text | backstop | A board name of up to 80 letters at 14 pt bold in the 74 mm box follows today's `templateNameBlockText` rule unchanged (`build-template-pdf.ts:776`). Backstop: the long-sheet builder's test includes the longest allowed name and a Metric board and asserts the block's text as the tiled test does (§ 15). |

### E09 — The long sheet's scale square and shop line

_Kinds: static-content, media._ the exact two-inch square with its system-aware caption and the two-line print-at-100% instruction under it.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Always drawn: the square and the two shop lines are fixed furniture on every long sheet (D-11, § 3). |
| Loading / in-flight | explicit | None; drawn in the same synchronous build as the outline (§ 4). |
| Error / failure | explicit | None of its own; a build throw is the dialog's failure line (E06). |
| Populated / happy path | explicit | The exact `inchesToMm(2)` square in the nose-end corner, its caption `2" x 2" — measure before cutting` on one 9 pt bold line (49.9 mm) or, in Metric, `50.8 mm x 50.8 mm — measure before cutting` on two 8 pt lines; under it the two shop lines at 9 pt regular, 5 mm apart (§ 3). |
| Overflow / truncation | explicit | The shop line's slot is 80 mm and its widest line is 77.1 mm (Metric line 1), so no line wraps; the caption wraps at its dash onto two 8 pt lines exactly as today (`scaleSquareCaptionLines`, `build-template-pdf.ts:386`); the corner fits every board, the widest 31" leaving 82 mm spare (§ 2). |
| Long text | explicit | Fixed copy in both systems with measured widths (Imperial 70.3 / 51.9 mm, Metric 77.1 / 55.1 mm) (§ 3). |

### E10 — Export STEP File

_Kinds: interactive-control._ the outline download button under Export .brd File that saves the board as one solid at once, disabled when the board can't be drawn.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | backstop | `disabled` while the writer's module is arriving, no label change; the build is one synchronous call inside the tap with nothing awaited (§ 5, § 12). Backstop: the planner measures the STEP surface fitting on an iPhone-class device and, if a single tap cannot carry it, brings the shortfall to the founder rather than deferring the build (§ 12, Open items 9); `exportWorking` is held in reserve. |
| Error / failure | explicit | Its own status line reads `Couldn't make the file — try again.` in warning ink with `console.error`, and pressing again is the retry; on a board that can't be drawn the button is `disabled` and the existing line under Export .brd File says why (§ 5, § 12). |
| Long text | explicit | Fixed label `Export STEP File`, 110.1 px at 14/500 on a `whitespace-nowrap` full-width Button in a column of at least 259 px (§ 7). |

### E11 — Export 3D .dxf File

_Kinds: interactive-control._ the outline download button beneath it that saves the curves and the surface as one DXF at once.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `disabled` while the writer's module is arriving; the mesh is the screen's own triangles, so the build is synchronous inside the tap with no fitting to wait for (§ 5, § 12). |
| Error / failure | explicit | Its own status line reads `Couldn't make the file — try again.` in warning ink; pressing again retries; can't-build → `disabled` with the existing line under Export .brd File (§ 5, § 12). |
| Long text | explicit | Fixed label `Export 3D .dxf File`, 123.1 px at 14/500, nowrap, in a column of at least 259 px (§ 7). |

### E12 — The two buttons' status lines

_Kinds: static-content._ one polite live line per button holding the done line with its counts, or the failed line.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | Each line wraps inside the column (434 and 483 px of text at 12/400 become two lines at 259 px); an idle line is empty with `empty:mt-0` so it costs no air; the panel scrolls (`design-screen-shell.tsx:154`) (§ 5, § 7). |
| Long text | explicit | The file stem is cut at 80 letters by `boardFileStem` and the counts are the writers' whole numbers with a thousands comma, so the longest line is bounded; the file name alone is in ink, the rest muted (§ 5, § 7). |

### E13 — The locked pair and its premium line

_Kinds: interactive-control, static-content._ both buttons' labels dimmed to 50%, `aria-disabled`, with `CAD files are a premium feature.` under them, described by that line.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | The locked state is known at the first paint from the server's hand-off, so a free shaper never sees live buttons flash to locked (§ 6). |
| Error / failure | explicit | None: nothing can be pressed, and a locked pair has no status regions (§ 6). |
| Overflow / truncation | explicit | `CAD files are a premium feature.` is 185 px at 12/400, one line in a column of at least 259 px; the two buttons are full width and stacked (§ 6, § 7). |
| Long text | explicit | Fixed copy, one sentence, linked to both buttons by `aria-describedby` (§ 6, § 9). |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none new this phase (`Button`, `Dialog` already installed) | not required |

`components.json` declares `"registries": {}`. There is no third-party registry, so the vetting gate has nothing to run on. This phase
adds no npm package and installs nothing.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-08 (checker: APPROVED, no BLOCKs; three non-blocking recommendations — the locked button's focus ring now stays full with only its label dimmed (§ 6), the Metric roll figure stays discretion call 13, the 12' preview sliver is checked in the planner's browser look)

---

## Plain-English summary for the founder

- TEMPLATE's Print Template window gets a fourth card, last: Full Sized Template - One Long Sheet — the half board on one long page for a 24" roll, 23" wide, as long as the board.
- Pick it and the Print button becomes Download PDF; the paper-size buttons go away (the sheet has only one size), and the picture is one tall page marked 1.
- The sheet is the same drawing as today's tiled template, once: stringer to rail, the station marks and their labels, the wing marks and the tail edge, the name-and-measurements box and the two-inch square — in the same plain black print, nose at the top.
- Two lines near the square tell the print shop to print at 100% on a 24" roll with Fit to page off, and to check the square with a ruler; in Metric the roll reads 610 mm and the square 50.8 mm.
- It downloads at once as `Your Board Name-long-sheet.pdf`; nothing opens a print window, and the browser's own download shows it saved.
- On the 3D page, under Export .brd File, two quieter buttons: Export STEP File and Export 3D .dxf File. Each saves at once and says what it saved and in millimetres; nothing is said about anything left out, because nothing is.
- A free, signed-out or lapsed shaper sees the card and both buttons with their words greyed and pressing nothing, each with one line saying it is a premium feature; a screen reader still reads why.
- A paying shaper whose logo happened to fail to load is not locked out — only an account that is not premium is.
- Nothing else changes for anyone: Export .brd File and its preview, the order form, the Overview Sheet, the tiled Full Sized Template and the Paper Saver look and print exactly as before.
- No new colour, icon, type size or screen setting; the sheet's words follow Imperial or Metric exactly like every printout, and `/privacy` needs no new sentence.
