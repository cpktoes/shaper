---
phase: 22
slug: high-res-blanks-from-the-makers-shape3d-files
status: approved
reviewed_at: 2026-12-14
shadcn_initialized: true
preset: base-nova (style base-nova, baseColor neutral, cssVariables true, iconLibrary lucide — components.json)
created: 2026-12-14
---

# Phase 22 — UI Design Contract: High-Res Blanks from the Makers' Shape3D Files

> **Given, not decided here:** (1) the founder's twenty-one rulings in `22-CONTEXT.md` (D-01..D-21) are the
> answer sheet — nothing below re-asks one; (2) this phase is a **delta on screens that already ship** (Pick a
> Blank's cards, ROCKER's BLANK button and Customize Rocker, the DATASHEET's blank row, the order form's Blank line,
> the blank seen from above); (3) the three screen switches (`CLAUDE.md` § Layout — width picks the layout, the
> pointer picks control size, height picks the short screen) and the three-layer palette (`app/globals.css`) are
> inherited whole; (4) the house copy rules (`19-UI-SPEC.md` § Copywriting, quoted in `21-UI-SPEC.md:161-163`: labels
> and buttons Title Case with articles and prepositions lower, lines sentence case) govern every new string.
>
> **Measurements.** Every width below was measured in headless Chromium with the app's own Inter files
> (`public/fonts/sheet/Inter-*.woff2`, loaded over `file://`), not estimated; the order form's widths come from
> `textWidthMm` (jsPDF Helvetica, `components/print-sheets/sheet-text.ts`) run over the real catalogue and layout;
> every contrast ratio is computed from the four ramps at `app/globals.css:256-392`. Plug-name widths use the file
> **names** in the git-ignored folder (never a byte of a file's contents, D-02) as stand-ins for the generator's
> allow-list, which does not exist yet. Nothing was loaded from a dev server.
>
> **In plain English.** On the ~25 Arctic blanks (and US Blanks' `5'0"W`) that have more than one maker's rocker,
> the blank's card in Pick a Blank gains a small row of buttons — Natural first, then the maker's own rockers
> (MO6, HG9, R-Fish …) — and tapping one redraws that card for it. The rocker you pick is named on the BLANK
> button, the phone's ROCKER tile, the DATASHEET and the order form. A blank with no maker's file says so on its
> card, in one quiet line. A board you saved before this phase gets one line under Customize Rocker offering the
> maker's real curve, and changes only if you tap it. Customize Rocker always bends the Natural rocker. The blank
> seen from above is drawn from the maker's real outline. No colour, font, switch or component is new.

---

## Design System

| Field | Value | Source |
|-------|-------|--------|
| Tool | shadcn (Base UI build) | `components.json` present, `style: "base-nova"`; gate pre-answered by the brief — no `npx shadcn` was run |
| Preset | `base-nova`, `baseColor: neutral`, `cssVariables: true` | `components.json` |
| Component library | shadcn/ui on `@base-ui/react`; wrappers present in `components/ui/`: alert-dialog, button, card, checkbox, dialog, input, label, select, separator, slider, tooltip | `ls components/ui` |
| Icon library | lucide-react — **none new** (the printed-catalog note carries no icon, D-15; the pills carry none) | `components.json` |
| Font | Inter for display and body alike | `app/fonts.ts:21-24` |
| Registries | shadcn official only — `"registries": {}`; nothing added | `components.json` |

**What this phase builds from (already in the app):**

- The card: `BlankCard` (`components/rocker/blank-card.tsx:368-529`) — its rocker line (`:408-415`), maker line (`:416-426`),
  `Currently selected` mark (`:427-431`), the star and the pick button laid over it as siblings (`:518-527`), and `RemoveSaved`'s
  `relative z-10` sibling row (`:274-321`) — the chooser is built as the star and `RemoveSaved` are.
- The pill look: `CHIP_CLASS`, `CHIP_ON`, `CHIP_OFF` (`components/rocker/blank-filter-bar.tsx:60-65`) — the maker chips in the same popup.
- A radiogroup with a roving tab stop: `components/shop/rating-row.tsx:36-70` (`role="radiogroup"`, `role="radio"`, `aria-checked`, arrow keys).
- A 44-dot touch box on a smaller drawn control: `components/viewer/tabbed-panel.tsx:196-198` (`coarse:after:h-11 … -translate-y-1/2`).
- The accent text button: `cn(TEXT_LINK_CLASS, "text-surf-accent-ink")` (`components/rocker/blank-picker-dialog.tsx:85-86, 376`; `blank-picker.tsx:69-70`).
- The Customize Rocker dialog (`customize-rocker-dialog.tsx:81-257`) and its rows (`custom-rocker-rows.tsx:87-206`).
- The one Suspense fallback that already stands for the catalogue streaming in (`blank-picker.tsx:315-330`).

---

## Spacing Scale

Inherited, reused exactly (the scale `21-UI-SPEC.md:70-76` restates; all multiples of 4):

| Token | Value | Where this phase uses it |
|-------|-------|--------------------------|
| xs | 4px | row gap between wrapped pill rows on a fine pointer (`gap-y-1`); offer line's row gap (`gap-y-1`) |
| sm | 8px | pill-to-pill gap (`gap-x-2`); pill side padding (`px-2`); chooser band above (`mt-2`); offer line's text-to-button gap (`gap-x-2`) |
| md | 16px | row gap between wrapped pill rows on a finger (`coarse:gap-y-4`, so two 44-dot boxes meet and never overlap) |
| lg | 24px | — |
| 28px (pill height) | 28px (`h-7`) | the drawn pill; a multiple of 4 |
| 44px | 44px | the touch box (`coarse:after:h-11`, `coarse:min-w-11`) |

**Exceptions:** none new. Inherited, unchanged: the card's `gap-1.5` (6px) column and `p-2.5` padding (`blank-card.tsx:452, 483`), the maker and rocker lines' `-mt-1` tightening (`:411, :417`) — the printed-catalog note takes the same `-mt-1`.

---

## Typography

**Declared this phase (new roles): none.** Every line this phase writes reuses a role the blank screens already carry (Phase 10's declared-vs-documented split: a contract declares only the roles it introduces; inherited roles are documented, not counted). **Documented (inherited, used unchanged):**

| Role | Size / weight / line height | Class (cite) | Used for |
|------|-----------------------------|--------------|----------|
| Card name | 15px / 700 (600 greyed) / 1.25 | `nameClass`, `blank-card.tsx:402-405` | the blank's plain name — never carries a rocker (D-12) |
| Rocker line | 12px / 400 / 1.25, `tabular-nums`, ink (muted when greyed) | `blank-card.tsx:408-415` | B — the chosen rocker's name, or `Natural` |
| Maker line | 11px / 700 / tracked 0.08em, caps, muted | `blank-card.tsx:416-418` | unchanged |
| Card figures, compact line, printed-catalog note | 12px / 400 / muted | `blank-card.tsx:488, 503` | C — the note takes the figures' role |
| Rocker pill | 11px / 700 / `leading-none` | the 11px/700 text-link idiom, `blank-card.tsx:248-249` (`REMOVE_LINK_CLASS`); `CHIP_CLASS` is the same pill at 12px (`blank-filter-bar.tsx:60-61`) | A — each option |
| Offer line | 12px / 400 / muted | `text-xs text-surf-ink-muted` as `custom-rocker-rows.tsx:202` | D |
| Offer button | 11px / 700 / tracked caps, accent ink | `GO_CLASS`, `blank-picker.tsx:73` (the BLANK button's CATALOG PAGE idiom) | D — `Use It`, drawn `USE IT` |
| BLANK button's rocker line | 12px / 400 / 1.25 ink | `blank-picker.tsx:133` | E |
| Tile's rocker line | 11px / 400 / 1.25 muted, `line-clamp-2`, centred | `components/design/screen-tiles.tsx:349-354` | E — the phone's ROCKER tile |
| Customize note | 12px / 400 / muted | as the offer line | F |

Sizes in play: 11, 12, 15 (all inherited). The new elements use two weights, 400 and 700. (No caption above the pills — the founder's ruling of 2026-12-14 from the mock-up: the row reads on its own, Natural filled first.)

**Measured widths that fix the layout** (Inter, headless Chromium; a pill is its text + 18 = `px-2` ×2 + 1px border ×2):

| String | Size / weight | Width (dots) | Pill |
|--------|---------------|--------------|------|
| `Natural` | 11 / 700 | 39.3 | 57.3 |
| `MO6` · `MO7` · `HG9` · `TP` · `TIF` | 11 / 700 | 25.9 · 25.1 · 23.6 · 14.5 · 16.9 | 43.9 · 43.1 · 41.6 · 32.5 · 34.9 (a finger grows each to 44 wide) |
| `R-Fish` · `Lost Driver` · `ROR-3` · `Banzaii` | 11 / 700 | 34.8 · 58.7 · 35.1 · 39.2 | 52.8 · 76.7 · 53.1 · 57.2 |
| `Retro 2021` · `MINIMAL 84` · `R-64 Rocker` | 11 / 700 | 57.3 · 66.7 · 67.0 | 75.3 · 84.7 · 85.0 |
| `Noserider 2021` · `Planner Rocker` · `Reverse Rocker` (the three longest) | 11 / 700 | 82.0 · 81.3 · 83.7 | 100.0 · 99.3 · 101.7 |
| `Reverse Rocker` as a rocker line | 12 / 400 | 88.3 | — |
| `From the printed catalog` | 12 / 400 | 138.9 | — |
| `This blank's maker's curve is now available.` | 12 / 400 | 245 | — |
| `Use It` (drawn `USE IT`, tracked) | 11 / 700 | 48 | — |
| `Bends the Natural rocker. Reverse Rocker is set aside.` | 12 / 400 | 305.9 (`… R-Fish …` 262) | — |

---

## Color

Inherited whole: the four ramps (Daylight, Chalk, Slate, Phosphor; `app/globals.css:256-392`) through the `--surf-*` contract (`:429-455`). **No new token.**

| Role | Share | Token | Used for |
|------|-------|-------|----------|
| Dominant | 60% | `--surf-panel` (card surface `blank-card.tsx:452`, dialog `blank-picker-dialog.tsx:102`), `--surf-sidebar` (the offer line's ground, an unselected pill's fill) | every card, the Pick a Blank popup, ROCKER's sidebar |
| Secondary | 30% | `--surf-well` (the board's own card, `blank-card.tsx:454`), `--surf-line` (an unselected pill's border), `--outline-*` drawing tokens | the `Currently selected` card, pill borders, every blank drawing |
| Accent | 10% | `--surf-accent`, `--surf-on-accent`, `--surf-accent-ink` | see the reserved list |
| Destructive | — | none in this phase | the greyed card's reason line keeps `--surf-warning-ink` (`blank-card.tsx:433-435`), unchanged |

**Accent is reserved for** (nothing else in this phase wears it):

1. The **checked rocker pill** — `CHIP_ON` (`border-surf-on-accent bg-surf-accent text-surf-on-accent`): one pill per card, the one that is true now.
2. `Use It` — accent ink on text, as `Clear Search` (`blank-picker-dialog.tsx:376`).
3. The focus ring on a pill (`.focus-ring-accent`, `globals.css:1162`).
4. Unchanged and not new: the `Currently selected` mark and border (`blank-card.tsx:428, 454`).

The printed-catalog note, the offer line's words and the Customize note are muted ink — information, never accent.

**Legibility (WCAG ratio, Daylight / Chalk / Slate / Phosphor — computed with a script from the ramp hexes, not asserted):**

| Pairing | Ratios | Verdict |
|---------|--------|---------|
| muted on panel (printed-catalog note, offer line, Customize note) | 6.28 / 6.28 / 7.69 / 6.32 | AA+ at 12px/400 |
| muted on well (the same note on the board's own card) | 4.58 / 4.58 / 6.91 / 6.32 | AA at 12px/400 (≥ 4.5 everywhere) |
| ink on panel (rocker line, unselected pill text) | 14.46 / 14.46 / 16.71 / 9.71 | AAA |
| ink on well (rocker line on the board's card) | 10.54 / 10.54 / 15.00 / 9.71 | AAA |
| on-accent on accent (checked pill text) | 7.21 / 5.40 / 7.73 / 6.32 | AA+ |
| unselected pill border, line on panel (non-text) | 4.13 / 4.13 / 3.70 / 3.80 | ≥ 3:1 |
| unselected pill border, line on well (non-text) | 3.01 / 3.01 / 3.32 / 3.80 | ≥ 3:1 (Daylight and Chalk by a hair) |
| checked pill fill vs panel (non-text) | 2.01 / 3.58 / 2.16 / 6.32 | Daylight and Slate fall short on fill alone — the checked pill's own border (`on-accent` against the panel: 14.46 / 19.34 / 16.71) and its text carry the state there; in Phosphor the border equals the ground (`#050805`) and the 6.32 fill carries it. The state is never colour alone: it is also `aria-checked` and the rocker line's words |
| checked pill fill vs well (non-text) | 1.46 / 2.61 / 1.94 / 6.32 | same rule; border `on-accent` against the well 10.54 / 14.10 / 15.00 |
| focus ring, accent-ink on panel / on well | 6.77 / 10.57 / 5.14 / 7.00 and 4.94 / 7.71 / 4.61 / 7.00 | ≥ 3:1 everywhere |
| `Use It`, accent-ink on sidebar | 6.77 / 10.57 / 5.14 / 7.00 | AA+ |

---

## Copywriting Contract

**Case:** labels and buttons Title Case with articles and prepositions lower (`Use It`, as `Move to Where It Fits`, `Switch to This Blank`, `Change Blank`); lines sentence case with a full stop where they are sentences; a pill is the maker's own name for the rocker, verbatim from the generator's reviewed allow-list (D-17, research Pitfall 7). The printed-catalog note is a card fragment like `Saved by you` and `Currently selected` (`blank-card.tsx:422, 429`) — no full stop. **Spelling is the product's:** `catalog` (`blank-picker.tsx:183`, `rocker-datasheet.tsx:272`, `vendors.ts:32`), `Center`, never `catalogue` / `Centre`.

| Element | Copy |
|---------|------|
| Primary CTA | `Use It` — the offer line's button (D). The card's own pick button keeps `Use {maker} {name} {rocker}` (`blank-card.tsx:397`) |
| Empty state heading / body | not applicable — this phase adds no list that can be empty. Pick a Blank's own empty and no-match words are unchanged (`blank-picker-dialog.tsx:337-381`) |
| Error state | none new. A catalogue that did not load keeps `The blank catalog didn't load.` (`blank-picker.tsx:183`) and the offer line is simply absent |
| Destructive confirmation | none — `Use It` and a Customize swap are one Undo step each (D, F) |

**Every string by surface:**

| Surface | Where | Copy |
|---------|-------|------|
| | radiogroup `aria-label` | `Rocker for {maker} {name}` — e.g. `Rocker for Arctic Foam 6'4" MF` |
| | first option on a blank with a Natural file | `Natural` |
| | first option on a blank with no Natural file (D-18) | the closest file's own name, e.g. `MO6`; no pill is ever called `Natural` there |
| | other options | the maker's name, as the allow-list spells it: `MO6`, `HG9`, `R-Fish`, `TIF`, `Lost Driver`, `Retro 2021` … |
| Card | rocker line (B) | the chosen option's name — `R-Fish`; `Natural` when Natural is chosen (`blank-card.tsx:413`, the one-line `blankDisplayLines(...)[1]`, `custom-rocker.ts:637-641`) |
| | card name (D-12) | the blank's plain name, `6'4" MF` — never with a rocker |
| | pick button `aria-label` | `Use Arctic Foam 6'4" MF R-Fish` / `Use Arctic Foam 6'4" MF Natural` |
| | printed-only note (C) | `From the printed catalog` |
| ROCKER sidebar | offer line (D) | `This blank's maker's curve is now available.` |
| | its button | `Use It` — `aria-label` `Use the maker's curve for {maker} {name}` |
| | BLANK button's second line (E) | `R-Fish` (`blank-picker.tsx:133-135`); its first line stays the plain name (`:125-127`) |
| | the phone's ROCKER tile (E) | `R-Fish` as the tile's second line (`screen-tiles.ts:288-294`) |
| DATASHEET | blank row's second line (E) | `R-Fish` (`rocker-datasheet.tsx:301-303`); first line `BLANK — ARCTIC FOAM 6'4" MF` unchanged |
| Order form | Blank line (E) | `Arctic Foam 6'4" MF R-Fish — centered` (a Natural blank prints `Arctic Foam 6'4" MF Natural — centered` exactly as today, `order-form-words.ts:151-157`) |
| Customize Rocker | note, only when the board carries a rocker that is not the blank's Natural (F) | `Bends the Natural rocker. R-Fish is set aside.` |
| Spoken names | viewer, top view, Customize drawing | the same `{maker} {name} {rocker}` the lines above use (`rocker-viewer.tsx:774-780`, `rocker-top-view.tsx:212`, `custom-rocker-text.ts:173`) |

---

## UI Considerations

**Probe (Step 9.5, 2026-12-14):** 8 surfaces, 44 considerations — 42 covered explicitly by this contract, 2 left to a test backstop, none dismissed.

Method: the eight `Surfaces to probe` bullets were given their element kinds by the orchestrator, the engine proposed the state categories per kind, and every row was resolved from the contract's own sections (explicit) or named the test that proves it (backstop) — the `--auto` convention; the founder can revisit any row.

### E01 — Rocker chooser on a Pick a Blank card
_Kinds: form, list-collection, interactive-control_

| State | How it resolves | |
|---|---|---|
| Empty / no data | A blank with one rocker draws no chooser at all (a one-pill radiogroup is noise); a saved-blank card draws none. | ✅ covered |
| Loading / in-flight | The chooser is part of the card and arrives with the catalogue; while `Loading blanks…` the BLANK button is disabled and no card exists (E08). | ✅ covered |
| Error / failure | If the catalogue fails to load no card draws; a plug that does not fit shows its reason in place on the card and stays pickable. | ✅ covered |
| Populated / happy path | Two to five pills, Natural (or the D-18 default) first and checked; the card's drawing, figures and rocker line redraw for the checked entry. | ✅ covered |
| Partial / incomplete | Choices are popup state, cleared on close; the board's own card opens on the board's rocker, every other card on its default. | ✅ covered |
| Overflow / truncation | `flex-wrap`: the longest set wraps to two rows on a computer or upright phone and three held sideways (116 dots on a coarse pointer); the card's grid cell grows, nothing else reflows. | ✅ covered |
| Zero / one / many | Zero or one entry: no chooser. Two to five: the row. The allow-list caps names at 20 ASCII characters so a pill never exceeds the card's width. | ✅ covered |
| Long text | Pill text is `whitespace-nowrap` at 11px/700; names come from the reviewed allow-list, at most 20 characters, so no pill truncates. | ✅ covered |

### E02 — Pick a Blank card for the chosen rocker (drawing, figures, rocker line, reason, printed-catalog note)
_Kinds: list-collection, media, static-content_

| State | How it resolves | |
|---|---|---|
| Empty / no data | A blank with no maker's file keeps today's card and gains the one-line `From the printed catalog` note under the maker; nothing else differs. | ✅ covered |
| Loading / in-flight | Cards exist only once the catalogue has streamed in (E08); there is no per-card loading state. | ✅ covered |
| Error / failure | A plug entry that does not fit the board shows the card's existing reason line for that entry and the pick button stays live. | ✅ covered |
| Populated / happy path | The card redraws its drawing, five-station figures, litres and rocker line for the checked entry; its group, sort place and filter result stay those of the default entry. | ✅ covered |
| Partial / incomplete | A printed-only blank's stations are the maker's printed ones (dashes where unprinted, as today); a file-backed blank's are the generated six-inch list, so no dashes. | ✅ covered |
| Overflow / truncation | The rocker line is one line at 12px like today's `Natural`; names are capped at 20 characters by the allow-list; the note is a fixed 25-character fragment. | ✅ covered |
| Zero / one / many | One card per blank regardless of how many rockers it carries (the catalogue stays the same size, D-09); the chooser is the only thing that varies. | ✅ covered |
| Long text | The card's name, maker and figures are unchanged; the rocker line and the note are short fixed-width fragments (measured in § Typography). | ✅ covered |

### E03 — Curve offer line on ROCKER
_Kinds: interactive-control, static-content_

| State | How it resolves | |
|---|---|---|
| Loading / in-flight | The offer line waits for the streamed catalogue and appears when `Loading blanks…` resolves — a one-time shift of what sits below it; no height is reserved (discretion 15). | ✅ covered |
| Error / failure | Absent when the catalogue did not load; `USE IT` is `disabled={locked}` on a locked board with the lock's usual 40% opacity. | ✅ covered |
| Overflow / truncation | `flex-wrap items-baseline`: in the computer's 260-dot column the button wraps under the 245-dot sentence; on a phone they share a line; on a finger the button's row is 44 tall. | ✅ covered |
| Long text | The sentence is fixed copy (`This blank's maker's curve is now available.`, 245 dots at 12px); the button is two words. | ✅ covered |

### E04 — Rocker name on the BLANK button, the phone ROCKER tile and the DATASHEET blank row
_Kinds: static-content, nav_

| State | How it resolves | |
|---|---|---|
| Loading / in-flight | While the catalogue loads the BLANK button reads `Loading blanks…` as today; the rocker name is read from the board's own blank copy, so it never waits. | ✅ covered |
| Error / failure | No failure state: the name is a stored string on the board's blank copy; a missing name reads `Natural`, exactly as today. | ✅ covered |
| Overflow / truncation | The second line wraps inside the BLANK button and the phone ROCKER tile as the custom-rocker note already does; the DATASHEET row's blank cell wraps the same way. | ✅ covered |
| Long text | Names are at most 20 characters (the allow-list); the longest, `Reverse Rocker`, was measured in Inter at the button's 11px and fits one line on a computer. | ✅ covered |

### E05 — Order form Blank line
_Kinds: static-content_

| State | How it resolves | |
|---|---|---|
| Overflow / truncation | The field is 159.5 mm; the widest maker name plus `Reverse Rocker` plus the widest placement note measures 144.6 mm in jsPDF Helvetica, 15 mm to spare; the existing ellipsis rule stays as the backstop and the every-blank width test is extended over plug names. | ✅ covered |
| Long text | A custom rocker note wins over a plug name (a bent board is on Natural), so the line never carries both. | ✅ covered |

### E06 — Customize Rocker note and plug swap
_Kinds: form, static-content, interactive-control_

| State | How it resolves | |
|---|---|---|
| Empty / no data | On a Natural board, or a D-18 board on its default entry, no note is drawn and the dialog is exactly today's. | ✅ covered |
| Loading / in-flight | The dialog needs no catalogue fetch: the Natural entry comes from the catalogue already held by the ROCKER host; if it is not there yet the Customize button stays disabled as today. | ✅ covered |
| Error / failure | Cancel leaves the board on its plug; nothing is written until Apply. | ✅ covered |
| Partial / incomplete | The dialog opens ON the Natural at once (drawing, rows and floor), so there is no half-state where the plug is drawn and then jumps to Natural. | ✅ covered |
| Overflow / truncation | The note is one line in the computer's 336-dot column and two in the held-sideways 300-dot one (306 dots with `Reverse Rocker`); it sits above the rows and pushes them down. | ✅ covered |
| Long text | `Bends the Natural rocker. {Name} is set aside.` with the name capped at 20 characters; measured at 262 dots with `R-Fish`. | ✅ covered |

### E07 — The blank seen from above
_Kinds: media_

| State | How it resolves | |
|---|---|---|
| Empty / no data | A blank with no file keeps today's parabola-from-the-tip drawing; nothing on screen says which kind it is. | ✅ covered |
| Loading / in-flight | The top view reads the board's own blank copy, so it draws at once; no loading state. | ✅ covered |
| Error / failure | A curve with non-increasing knots must be rejected by the generator (research Pitfall 2) — proven by the generator's unit test, not by a screen state. | 🧪 backstop |
| Populated / happy path | The maker's real outline, nose and tail included, in the same strokes, dashes and ink as today; the board's outline laid on it; a shaper may notice a squarer tail block and a true nose. | ✅ covered |

### E08 — Pick a Blank loading
_Kinds: list-collection, interactive-control_

| State | How it resolves | |
|---|---|---|
| Empty / no data | Signed out, the stand-in catalogue loads the same way; an empty catalogue leaves the BLANK button on `Loading blanks…` as today. | ✅ covered |
| Loading / in-flight | `Loading blanks…` on the disabled BLANK button, no spinner; the payload grows to about 1.1 MB compact / ~190 KB gzip — splitting it is a planner call if it passes ~250 KB gzip (discretion 11). | ✅ covered |
| Error / failure | A failed fetch leaves the button disabled and the offer line absent, as today. | ✅ covered |
| Populated / happy path | When the catalogue arrives the BLANK button enables, the offer line appears if due, and Pick a Blank's cards carry their choosers. | ✅ covered |
| Partial / incomplete | A catalogue split into two payloads (default entries first) is only proven in a browser if the planner takes it — a Playwright check on the pre-fill state. | 🧪 backstop |
| Overflow / truncation | The popup's card grid is unchanged (one card per row on a 375 phone, three or four held sideways); taller cards only lengthen the scroll. | ✅ covered |
| Zero / one / many | 230 blanks instead of 223 — the same grid, groups and sort; no new zero state. | ✅ covered |
| Long text | No new text here beyond the cards' own (E02). | ✅ covered |

---

## Interaction & Layout

### What draws the eye first

| Surface | First | Then |
|---------|-------|------|
| Pick a Blank card with a chooser | the blank's drawing (foam shade, ink edge — `blank-card.tsx:97-141`) | the name and figures, then the checked pill (the one accent fill on the card), the rocker line under the name, the maker line |
| Pick a Blank card without a chooser | the drawing | the name; on a printed-only card the note is the quietest line on it, below the maker |
| ROCKER sidebar | the BLANK button's drawing and name (unchanged) | the Customize Rocker button, then — only when it exists — the offer line, a 12px muted sentence whose only accent is `Use It` |
| BLANK button / tile / DATASHEET / order form | the blank's plain name | the rocker's name on the line under it, where `Natural` stood |
| Customize Rocker | the drawing and the rows (unchanged) | the muted note above the rows, when it exists |
| Blank seen from above | the board's outline over the blank (unchanged) | the blank's outline, now the maker's real one |

### What triggers what

| The shaper does | What happens |
|-----------------|--------------|
| Opens Pick a Blank | Each card with two or more rockers draws its chooser, Natural (or the D-18 default) checked; on the board's own blank the board's rocker is checked instead (discretion 6); nothing is picked |
| Taps or arrows to a pill | That pill checks; the card's drawing, figures, station table and reason line redraw for that rocker; the board does not change; the popup stays open |
| Taps a card (anywhere but the star or the pills) | `pickBlank` with the chosen rocker's record and that rocker's placement; the popup closes (`blank-picker-dialog.tsx:261-265`) |
| Taps the gap between two pills | nothing — the chooser band absorbs the tap, so a near-miss never picks the card (A) |
| Closes and reopens Pick a Blank | every card's chooser is back on its default (the choice is popup state, cleared on close) |
| Opens a saved board whose blank now has a maker's file | ROCKER draws exactly what it drew; one muted line under Customize Rocker offers the curve (D) |
| Taps `Use It` | the board's blank copy becomes the catalogue's default rocker for that blank, keeping the board's placement, cut, thinning starts and any custom bend; one Undo step; the line goes; focus goes to the BLANK button |
| Opens Customize Rocker on a board carrying a plug | the dialog opens ON the Natural rocker at once — its drawing, rows and floor are the Natural's from the first frame, never the plug's (the founder, 2026-12-14: "it should never bend a plug rocker"); the note says the plug is set aside; Cancel leaves the board on its plug; on Apply the board takes the Natural-based bend and drops the plug name — one Undo step |
| Picks a different blank, or Remove This Blank | the offer line is gone |

### A. The rocker chooser on a Pick a Blank card (D-09, D-11, D-18, D-20)

**Form: a row of small pills — a `role="radiogroup"`.** A compact select (`components/ui/select.tsx`) was weighed and rejected: the whole point is that a shaper sees "Natural, MO6, HG9, R-Fish" at a glance and changes the drawing in one tap; a select hides the options behind a second popup that opens over the Pick a Blank dialog, and costs two taps on a finger. Counted from the Arctic file names (never their contents), the largest chooser is **five entries** (Natural + four, or five plugs on a blank with no Natural), not the research's "six plus Natural"; a typical one is three or four.

**Which cards draw it.** Only a catalogue card whose blank has **two or more** entries (about 25 Arctic blanks and US Blanks' `5'0"W`, Natural + Wake Surf). A blank with one entry draws nothing — a one-pill radiogroup is noise. A saved-blank card (`saved !== null`, `blank-card.tsx:329`) draws none: it is a copy plus a bend, not a catalogue entry.

**Where, and how it is wired.** A sibling band **after** the card's content wrapper and **before** the star, so it sits above the stretched pick button, outside the `locked && "opacity-60"` wrapper (`blank-card.tsx:458, 483`) exactly as `RemoveSaved` does (`:275`) — and for the same reason: choosing a rocker only browses, so it stays live on a locked board (`data-lock-exempt`, as the star at `:231`). DOM order gives the tab order: pills (one tab stop), star, pick button.

```
<div data-rocker-chooser data-lock-exempt className="relative z-10 mt-2">      // absorbs near-miss taps
  <div role="radiogroup" aria-label={`Rocker for ${vendor} ${name}`}
       className="flex flex-wrap gap-x-2 gap-y-1 coarse:gap-y-4">
    <button type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-rocker-option={name}
      className={cn("focus-ring-accent relative inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2 text-[11px] leading-none font-bold whitespace-nowrap",
        "coarse:min-w-11 coarse:justify-center",
        "coarse:after:absolute coarse:after:top-1/2 coarse:after:-inset-x-1 coarse:after:h-11 coarse:after:-translate-y-1/2 coarse:after:content-['']",
        on ? CHIP_ON : CHIP_OFF)}>{name}</button>
```

**Size and touch.** Drawn 28 dots tall on every pointer; on a coarse pointer each option keeps its 28 drawn dots but gains a 44 × 44 touch box by the `::after` pattern at `tabbed-panel.tsx:198`, widened 4 dots each side so neighbouring boxes meet across the 8-dot gap (no dead strip for a thumb to fall through into the pick button), and `coarse:gap-y-4` so a wrapped second row's box meets the first's rather than overlapping it (28 + 16 = 44 pitch). `coarse:min-w-11` grows `TP`, `TIF`, `HG9` to 44 wide.

**Arithmetic.** Grid: `minmax(290px, 1fr)` flat, `minmax(300px, 1fr)` upright, `minmax(190px, 1fr)` / `minmax(260px, 1fr)` on a short screen (`blank-picker-dialog.tsx:106-110`); scroller `px-4`, `max-shell:px-3` (`:333`); card `border` + `p-2.5` = 22 off. So **on a 375-dot phone the cards stand one to a row, not two**: 375 − 24 = 351 → card 351 → inner **329**. At 820 (two columns): 724 → card 357 → inner **335**. At 1180 (three columns): card 376 → inner **354**. A card at its flat minimum: inner 268. A phone held sideways (three or four columns of ≥ 190): inner **168–211**. Rows the greedy wrap makes, from the measured pill widths (one-row width / rows at 354 · 335 · 329 · 268 · 211 · 175 · 168):

| Blank (entries) | One row | Rows at 354 / 335 / 329 | at 268 | at 211 / 175 | at 168 |
|-----------------|---------|-------------------------|--------|--------------|--------|
| `5'8" SB` — Natural, HG9, Lost Driver, MO6, TP (5) | 284 | 1 / 1 / 1 | 2 | 2 / 2 | 3 |
| `6'4" SBM` — R3, Banzaii, R-64 Rocker, MO6, MO7 (5, no Natural) | 293 | 1 / 1 / 1 | 2 | 2 / 3 | 3 |
| `9'9" LB` family — Natural, Reverse Rocker, Planner Rocker, Noserider 2021 (4) | 382 | **2 / 2 / 2** | 2 | 2 / 3 | 3 |
| `8'8"` Egg — Natural, ROR-3, MINIMAL 84, Retro (4) | 266 | 1 / 1 / 1 | 1 | 2 / 2 | 2 |

So the worst is two rows on a computer or an upright phone and three on a held-sideways phone; a coarse pointer makes three rows 28 + 16 + 28 + 16 + 28 = 116 dots tall. A card grows by the chooser's height (`mt-2` 8 + one row 28, or more); nothing else reflows, and the card's grid cell grows with it.

**Order and default.** Natural first and the default always (D-09). On a blank with no Natural file (D-18) the closest file's own name stands first, checked, and no entry is called `Natural`. After the first, the generator's allow-list order (A to Z).

**What picking a pill does.** The choice is **popup state keyed by the card's key** (`rowKey`, `blank-picker-dialog.tsx:132-134`), held in `BlankPickerDialog` and cleared in `openChangeComplete` (`:181-187`); not stored on the board and not remembered. The card then draws as the chosen entry — its own `record` and its own `verdict` (`prepareBlank` + `judgeBlank`, memoised per entry) — so: the drawing (`cachedCardArt`, `blank-card.tsx:387`) and the dashed board on it (`boardOnBlankArt` with that entry's placement, `:388-391`), `cardFigures` and the litres, `StationTable`/`compactLine`/`uprightFacts` (`:489-505, 475`), the reason line (`blankReason` for that entry, `blank-picker-dialog.tsx:396`), `data-length-mm` / `data-nose-rocker-mm` / `data-center-mm` / `data-volume-l` (`blank-card.tsx:447-450`), and `Currently selected` (true only when the checked entry is the board's own, `isSameBlank` extended with the rocker name, `:122-129`). The card's **group, sort position, filters and search stay on the default entry** — a card never jumps between FITS and WON'T FIT under a finger; a plug that does not fit shows its reason in warning ink in place and stays pickable, as a WON'T FIT card is today (`:524`, only `locked` disables it). `onPick` carries the chosen entry's record and placement: `pickBlank(entryRecord, entryVerdict.placement)`, which clears any custom rocker as every maker's card does (`:259-265`).

**Keyboard and screen reader.** `role="radiogroup"` with the `aria-label` above; roving tab stop (the checked pill `tabIndex 0`, the rest `-1`, `rating-row.tsx:36-70`); ArrowRight/ArrowDown and ArrowLeft/ArrowUp move focus **and** check, wrapping at the ends (the radio pattern; `rating-row.tsx` clamps because stars are a scale, these are not), Home and End to the ends; Space checks; Enter on a radio does not pick the card. Each radio's name is its visible text. No live region: the checked state is announced by the radio, and the pick button's name (`Use … R-Fish`) is the result. `.focus-ring-accent` shows on the focused pill.

### B. The card's rocker line (D-12)

The second line under the name keeps its place and role — `data-blank-card-rocker`, `-mt-1 text-xs leading-tight tabular-nums`, ink, muted when greyed (`blank-card.tsx:408-415`) — and reads the chosen entry's name instead of the constant `Natural`: `blankDisplayLines(record, rocker)[1]` becomes the custom note, else the record's rocker name, else `Natural` (`custom-rocker.ts:637-641`; research Q5). The name line above stays the plain `record.name` (`:464, 485`). Natural (no rocker name) prints exactly what it prints today, so every existing test and board reads unchanged.

### C. The printed-only note (D-15)

`From the printed catalog` — one line, **12px / 400 / `leading-tight`, muted** (the figures' role, `blank-card.tsx:488`), **no icon, no full stop, no italics**. Its own line **directly under the maker line**, with the maker line's `-mt-1` (`:416-426`), in the flat and the upright card alike (inside `data-upright-facts` after `maker`, `:462-474`). The test is `record.curves === undefined`; it is drawn on every card whose blank has no maker's file — maker cards and saved copies of such blanks alike (88 blanks of 230: 24 US Blanks, 3 Marko, 61 Millennium). It is never sorted or filtered by and never hidden by a view (D-15); a greyed card keeps it muted like its figures. 138.9 dots wide: one line at every card width down to the 168-dot sideways card. The maker line was weighed as its host (`US BLANKS · FROM THE PRINTED CATALOG` is 282.6 dots at 11/700 tracked caps — wider than a 268-dot card, and a saved card already writes `· Saved by you` there, `:419-424`).

### D. The offer line on ROCKER (D-08)

**Where.** Directly under the full-width Customize Rocker button, in `BlankPickerHost` right after `<CustomizeRockerSection />` (`blank-picker.tsx:224`), inside the sidebar column's `flex flex-col gap-2` (`:314`) — on a computer and a phone alike; before the fit flag and Remove This Blank. It is **not** inside `CustomizeRockerSection`'s button and is never drawn in the viewer.

**What.** A muted sentence and an accent text button, wrapping:

```
<div data-blank-curve-offer className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
  <p className="text-xs text-surf-ink-muted">This blank's maker's curve is now available.</p>
  <button type="button" data-blank-curve-offer-use disabled={locked}
    className="focus-ring-accent cursor-pointer text-left text-[11px] font-bold tracking-architectural uppercase text-surf-accent-ink disabled:cursor-default disabled:opacity-40 coarse:flex coarse:min-h-11 coarse:items-center">Use It</button>
</div>
```

The sentence is 245 dots; the button about 48 (tracked caps, as CATALOG PAGE on the BLANK button — the founder approved the mock-up drawn that way, 2026-12-14). In the computer sidebar's content column (340 basis − `p-10` = 260) the button wraps beneath the sentence; on a phone (375 − `p-4` = 343) they share a line; on a finger the button's row is 44 tall. `disabled={locked}` — it changes the board (the lock inventory test must name the new file, as `customize-rocker.tsx:43` does).

**When.** Shown when the board's blank copy has no maker's curve and the catalogue holds a file-backed blank with the same maker and name. It waits for the streamed catalogue (it appears when `Loading blanks…` resolves — a one-time shift of what sits below it; discretion 15). Gone when taken, when the blank is swapped or removed, and absent when the catalogue did not load.

**Taking it.** `pickBlank(defaultEntry, board.blank.placement, board.blank.rocker)` — the board keeps its placement, cut, thinning starts and any custom bend (an order already placed), and takes the maker's curve under them; **one Undo step**; focus moves to the BLANK button (`buttonRef`, `blank-picker.tsx:295`), which now reads the new figures — as Remove This Blank's close does (`:305-307`). If the file's length is shorter (US Blanks' files read about 0.7" under the printed developed length) the fit flag speaks as it always does (`blank-flag.tsx`); Undo reverts. Nothing is announced in a live region: the line leaving and the button's text changing are the signal.

### E. Where the rocker's name prints (D-12)

One helper decides every site: the line is the custom note when the blank carries one, else the rocker's name, else `Natural` (`custom-rocker.ts:637-654`). **The custom note wins**, and a bent board is on Natural anyway (D-10), so the two never appear together on a maker's blank.

| Site | Today | With a plug |
|------|-------|-------------|
| BLANK button, line 2 (`blank-picker.tsx:133-135`) | `Natural` | `R-Fish` — 12/400 in the button's text column (about 136 at the narrowest computer sidebar and up to about 196: a 340–400 sidebar less `p-10`, the button's `px-2.5` and border, the 92-dot thumbnail and its gap, `design-screen-shell.tsx:154`); `Reverse Rocker` is 88 dots, and the existing custom note already wraps there |
| Phone ☰ ROCKER tile, line 2 (`screen-tiles.ts:288-294`, `screen-tiles.tsx:349-354`) | `Natural` | `R-Fish`; `line-clamp-2` already wraps `Noserider 2021` to two lines in a tile four across a phone (`grid-cols-4 gap-2`, `screen-tiles.tsx:320`) |
| DATASHEET blank row, line 2 (`rocker-datasheet.tsx:299-303`) | `Natural`, `font-bold normal-case` | the plug's name in that same span |
| Order form Blank line (`order-form-words.ts:151-157`, drawn at `order-form-page-2-tables.ts:473-488`) | `US Blanks 9'4"B Natural — centered` | `Arctic Foam 6'4" MF R-Fish — centered` — **the plug's name replaces the word `Natural`; today's line prints `Natural` (the brief's `US Blanks 9'4"B — centered` is not what the code writes)** |
| Spoken names | `…on the {vendor} {name} Natural blank` | the plug's name. **A trap:** the viewer builds a fresh two-field identity (`rocker-viewer.tsx:774-780`) that would drop the rocker name; it must carry it |

**Order-form width (jsPDF Helvetica, `textWidthMm`).** The field's room is **159.5 mm** (the `shaper-blank-rule`), the value at 11.827 pt bold. The widest catalogue name today is `Marko Foam 10'0" MK-SUP-STD Natural` at 82.1 mm; the widest Arctic is `Arctic Foam 6'4" SBM Natural` at 61.2 mm. The widest placement note any board can carry (the shortest board the app allows on the longest catalogue blank, 151.5") is `— center 44 13/16" toward nose` at 66.3 mm (Metric `— center 1044 mm toward nose` 65.6) — an upper bound, since a 6'4" blank cannot slide that far. With the three longest plug names on the widest Arctic blank: `Reverse Rocker` **144.6 mm**, `Noserider 2021` 143.5, `Planner Rocker` 143.5 (Metric 143.9 / 142.8 / 142.8) — **15.0 mm to spare at the tightest, no ellipsis**. The generator's allow-list therefore holds plug names to plain ASCII letters, digits, spaces and hyphens, **at most 20 characters** (Helvetica has no glyph guarantee beyond it), and the existing every-blank test (`order-form-page-2.test.ts:648`) is extended over every plug name × the widest note so the budget is a test, not a promise.

### F. Customize Rocker from a plug-picked board (D-10)

The dialog bends the Natural rocker from the moment it opens (not after the first slider move, when the drawing would otherwise jump from the plug to Natural): its `copy` is the catalogue's Natural entry for that blank and the rows, floor and drawing read it. A one-sentence note stands **above the rows, at the top of the rows column** (`customize-rocker-dialog.tsx:206-211`; on a phone the first thing under the pinned drawing), 12px muted:

> `Bends the Natural rocker. R-Fish is set aside.`

(`{name}` is the board's rocker; 262 dots with `R-Fish`, 306 with `Reverse Rocker` — one line in the computer's 336-dot column, two in the held-sideways 300-dot one.) It is drawn only when the board carries a rocker that is not the blank's Natural; never on a Natural board, never on a D-18 board still on its default entry. The header description keeps reading `{maker} {name} · Natural` (`:187-189`) — true, since Natural is what is being bent. **On Apply** (any footer action — `Use and save as a new blank`, `Use and edit current blank`, or `Use the natural rocker`, `custom-rocker-text.ts:178-183`) the board swaps its blank copy to the Natural entry, drops the rocker name, and sets the bend in **one `setState` — one Undo step**; the save writes the Natural-based copy. So on an untouched draft the primary button, `Use the natural rocker`, is not a no-op on a plug board: it puts the board on Natural. Picking a plug in Pick a Blank clears any custom bend, as a plain pick does.

### G. The blank seen from above (D-16)

**No visual rule changes.** The strokes, dashes, fills and ink are the ones the drawing already uses: foam `--outline-foam-shade`, blank line `--outline-blank-line` at 1px (`BLANK_LINE_PX`, `rocker-view-frame.ts:882`), board `--outline-board-fill` / `--outline-ink`, stringer and `C` mark `16 4 4 4`, 12" marks `5 4`, dots `KNOT_DOT_PX` 3 (`:877`) — `rocker-top-view.tsx:96-196`; the Pick a Blank card's art and the BLANK button's thumbnail the same, `blank-card.tsx:97-151`. What changes is the outline's source: a file-backed blank's half-widths come from the maker's own curve, tail and nose included; a blank with no file keeps the parabola-from-the-tip nose (`blank-top-view.ts:112-150`, sketch 012). **What a shaper may notice:** a squarer or more rounded tail block than the old closing line (a tip wider than zero still closes square, `blank-top-view.ts:23-24`); a true nose in place of the parabola; the widths at N0 and T0 that the card and DATASHEET quote now being the file's; and **more measuring dots** — one pair per six inches on every file-backed blank, where Arctic and Marko printed about five (the cards always draw them, `blank-card.tsx:121-125`; the top view only when ROCKER's measuring-points toggle is on, `rocker-editor.tsx:240`).

### H. Stations every six inches (D-07)

**DATASHEET.** The blank row prints only T0, T12, C, N12, N0 (`rocker-datasheet.tsx:293-326`, the five foil keys). Nothing changes there but that the dashes disappear on a file-backed blank — `hasDash` (`:264-266`) goes false and the footnote `A dash (—) means the catalog prints no number there.` (`:423-425`) with it — and that the `flagged` footnotes (`:262, 426-428`) disappear too, because a generated station carries no flag. The numbers become the file's (D-05). **Card.** `stationTable` reads the same five (`blank-card-text.ts:88-114`); no extra column. **Customize Rocker.** Its rows read no station list: `draftFloor`, `bendStartRange(L, …)` and the sliders take only the length and the natural curve (`custom-rocker-rows.tsx:92-102`); the drawing draws no station marks. The six-inch stations enter only as exact knots in the bent curve (`custom-rocker.ts:251-253`) and the floor scan (`:296-298`), where they sit among the 1/16" knots already there — **no row, label, slider range or drawing changes**; a floor can move by one slider step on a blank whose true curve differs from the old interpolation.

### I. Metric (Rule 2)

A plug's name is a name — no unit, no conversion. The chooser carries no numbers (`Retro 2021` is a model name), the printed-catalog note carries none, the offer line carries none, the Customize note carries none. The card's re-drawn figures use the existing formatters (`cardFigures`, `stationTable`, `uprightFacts`, through `units.ts`); `formatRockerNote` remains the only place an inch is shown to a Metric shaper, and a plug's name is never that note. **Nothing new is formatted.**

### J. Loading

Pick a Blank already has a loading state, and this contract keeps it: while the streamed catalogue is on its way the BLANK button reads `Loading blanks…` and is disabled, with the Customize Rocker button drawn but waiting, so the sidebar never jumps (`blank-picker.tsx:315-328`; `customize-rocker.tsx:33-51`). `use-blank-list.ts` holds no loading state of its own. The catalogue grows from about 339 KB to about 1.1 MB compact (≈ 190–260 KB gzip, research Q3) — a second or two on a phone over cellular, and the popup cannot open until it lands. **Recommendation, a planner call:** no new spinner or skeleton (the house never draws one); instead, measure at plan time and, if the gzip payload passes about 250 KB, stream only each blank's default entry first and the other rockers with the popup's first open — the chooser would then appear a beat after the cards, which is the one new state that choice costs. A saved board opens at once either way: it carries its own blank copy by value.

### K. The four themes

Tokens: pill unchecked `border-surf-line bg-surf-sidebar text-surf-ink`; checked `border-surf-on-accent bg-surf-accent text-surf-on-accent`; printed-catalog note, offer sentence and Customize note `text-surf-ink-muted`; `Use It` `text-surf-accent-ink`; rocker line `text-surf-ink` (muted when greyed). Ratios are in § Color. Every text pairing is AA or better in all four; the one place a non-text edge is thin — the checked pill's fill against the panel in Daylight and Slate (2.0 – 2.2) — is carried by its `on-accent` border and its text, and in Phosphor, where the border equals the ground, by a 6.32 fill. Daylight and Chalk's unchecked pill border on the board's own (well) card is 3.01, the lowest in the table and still at the 3:1 line.

### L. What does not change

- **The Community Board Shop and the Board Rack** show the plain blank name or none; no rocker name is added to a Shop card, its preview, a rack card or the rack's caption (D-12). Their blank is read by value from the board, unchanged.
- The Pick a Blank card's **name** and its **star** — a star is per blank, keyed on maker and name (`blankStarIdentity`, `custom-rocker.ts:660-663`), never per rocker.
- The Catalog Page link, `catalog_url` and the BLANK button's link (D-03; `blank-picker.tsx:159`).
- The maker chips, the filters, the sort, Flat / Upright, Show my board, and `{n} of {m} blanks` — a blank is one card and one count however many rockers it has (`blank-picker-dialog.tsx:307-310`).
- The fit flag's offer (`Closest blank that fits: {maker} {name}, {length}`, `blank-reasons.ts:717`) and `Switch to This Blank` (`blank-flag.tsx`) — both name and pick a blank's default entry.
- The words `Blank dimensions are from manufacturers' published catalogs…` (`vendors.ts:31-32`), the DATASHEET's `From the {maker} catalog, page N.` line (`rocker-datasheet.tsx:410-417`) and its intro (`:270-274`) — D-17 forbids any word saying a file exists; they stay (discretion 12).
- ROCKER's GUIDE intro, the .brd fit's suggestions and the GUIDE cards, which name the blank plainly (`rocker-guide.tsx:39`, `brd-blank-words.ts`).
- Every drawing token, dash, ink, fill and stroke weight; every switch; the dialog sizes (`LARGE_DIALOG_CLASS` / `FULL_SCREEN_CLASS`, `blank-picker-dialog.tsx:92-102`).

### M. The three switches

Width alone still picks the layout (the popup fills the screen below 820, `max-shell:`); the pointer alone sizes the pills and the offer button (`coarse:`); height alone swaps the table for the compact line (`[@media(max-height:500px)]`, `blank-card.tsx:499-503`) and narrows the grid to 190 — the chooser wraps to the width it is given and reads none of the three.

---

## Discretion calls

| # | Call | Made | Alternative |
|---|------|------|-------------|
| 1 | The chooser is a row of pills (radiogroup) — **ruled: A, a row of buttons, the founder from the mock-up 2026-12-14** | § A | A select; or pills on a computer and a select on a phone |
| 2 | A chooser is drawn only on a blank with two or more rockers, and never on a saved card | § A | Always draw it (a lone `Natural` pill) |
| 3 | The note reads `From the printed catalog` (the product's American spelling), on its own line under the maker, no full stop | § C | The founder's `…catalogue`; beside the maker line; with a full stop |
| 4 | Button `Use It` in the source, drawn `USE IT` in the BLANK button's tracked-caps call-to-action idiom; the offer sentence ends with a full stop. **The founder approved the mock-up with these words and that style, 2026-12-14** | § Copywriting | `Use it` / no full stop |
| 5 | `Use It` keeps the board's custom bend, placement and cut; one Undo step | § D | Taking the curve clears a bend, as a plain pick does |
| 6 | The board's own card opens with the board's rocker checked; every choice is popup state, cleared on close; a card never changes group, sort place or filter result by its choice | § A | Always open on the default; re-group live |
| 7 | The radiogroup's name is `Rocker for {maker} {name}` | § A | The brief's bare `Rocker` (twenty-five identical groups to a screen reader) |
| 8 | ~~A visible `ROCKER` caption above the pills~~ **Ruled 2026-12-14: no caption, as the mock-up showed** | § A | — |
| 9 | The Customize note is `Bends the Natural rocker. {Name} is set aside.` — **the founder approved the words 2026-12-14 and ruled the dialog opens on the Natural immediately**; Apply swaps the board in one step; `Use the natural rocker` on an untouched plug draft puts the board on Natural | § F | The brief's `Bends the Natural rocker; the R-Fish rocker is set aside` (316 dots, two lines for long names) |
| 10 | The plug's name replaces the word `Natural` on every line (the code prints `Natural` today); the custom note wins over a plug name | § E | Print both (`R-Fish -1/4"N18"`) |
| 11 | No spinner; keep `Loading blanks…`; split the payload only if it passes about 250 KB gzip | § J | Always split; a skeleton |
| 12 | The DATASHEET's intro and `From the {maker} catalog, page N.` stay as they are for file-backed blanks | § L | Reword for blanks drawn from a maker's own data (founder's call; D-17 forbids saying a file exists) |
| 13 | The generator's plug-name allow-list: plain ASCII, ≤ 20 characters, founder-reviewed, default first then A–Z | § E | Free text from the file names (breaks D-17 and the order-form budget) |
| 14 | The checked pill is the accent fill (`CHIP_ON`), as the maker chips | § Color | An outlined pill with an accent ring |
| 15 | The offer line appears when the catalogue arrives; the controls below it move once | § D | Reserve a line of height on every older board |
| 16 | Chooser keys: arrows wrap and check, Home/End, Space | § A | Clamp like the stars |

---

## Contradictions and corrections found

- **D-12's sample and the brief's.** `US Blanks 9'4"B — centered` is not what prints: the code writes `US Blanks 9'4"B Natural — centered` (`order-form-words.ts:144-157`, `custom-rocker.ts:637-654`). D-12's "Natural prints nothing extra" is read as "nothing beyond today's `Natural`"; a plug's name takes its place.
- **D-10 on the eight Arctic blanks with no Natural file (D-18).** "Always bends the Natural" has no Natural there; read as **the blank's default entry** (the closest file). Customize's header on those boards should read that entry's name instead of `Natural` (`customize-rocker-dialog.tsx:187-189`), and a bent board there prints only the maker's note (the note wins); the planner and founder should confirm.
- **The brief's "cards stand two to a row" on a 375-dot phone** — the grid gives one (`blank-picker-dialog.tsx:106-110`: 351 inner, 290 minimum); a held-sideways phone gets three or four at 190.
- **The brief's and the research's chooser size** — "up to about six plus Natural" — the file names give five entries at most (§ A).
- **D-15's word `catalogue`** — the product writes `catalog` everywhere a shaper reads it.
- **D-15's "no file" count of 19** — the research corrected it to 24 US Blanks, 3 Marko, 61 Millennium (88 of 230); § C uses the corrected count.
- **Names the brief omitted**: the phone's ROCKER tile (`screen-tiles.ts:288-294`) and four spoken names (§ E) also call `blankDisplayLines` / `blankDisplayName`; the viewer's builds a two-field object that drops the rocker.

---

## Open items for the planner

1. **The data shape (research Q3/Q5):** a catalogue blank holds an ordered list of entries (Natural or the D-18 default first); a board's blank copy carries its own entry and its rocker name; a Natural copy carries none so every saved board and test reads unchanged. `blankDisplayLines`'s `BlankIdentity` gains the optional name; `blankRecordShapeSchema` must name it or zod strips it from a saved board.
2. **`BlankCard` props:** the card takes its entries, the checked one and `onChoose`; its `record` / `verdict` are the checked entry's (memoise `judgeBlank` per entry). Add `data-rocker-chooser`, `data-rocker-option`, `data-blank-curve-offer`, `data-blank-curve-offer-use`, `data-customize-rocker-plug-note` for the browser tests.
3. **Lock inventory:** `Use It` and the Customize swap change the board — name the new file in the lock-inventory test; the chooser is `data-lock-exempt`.
4. **Tests that walk the blank's name:** the every-blank order-form width test (`order-form-page-2.test.ts:648`) extends over every plug name; the card, button and tile tests that read `Natural` keep passing for Natural entries.
5. **Pictures before the build (CONTEXT § Discretion):** a card with one row and with two rows of pills in all four themes on a computer, a 375 phone and a held-sideways phone; the offer line on a computer and a phone; the Customize note on a plug board; the order form's Blank line with `Reverse Rocker`.
6. **Payload:** § J; measure at plan time.
7. **Focus return** after `Use It` (BLANK button) and after Customize's swap (Customize button, as today `customize-rocker-dialog.tsx:89`).

---

## Registry Safety

| Registry | Blocks used | Safety Gate |
|----------|-------------|-------------|
| shadcn official (`components.json` `"registries": {}`) | none added; existing `Button`, `Dialog` only | not applicable — official registry only, 2026-12-14 |

No third-party registry declared; no `npx shadcn view` was needed.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS (FLAG: `Use It` has no noun — the sentence beside it carries the object; the founder approved the words from the mock-up)
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS (FLAG: 28 and 44 are component and touch sizes, not spacing; `gap-1.5`/`p-2.5` are inherited, cited)
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-14 (gsd-ui-checker on sonnet, 6 of 6, two FLAGs recorded above; the founder ruled the chooser form, the offer line's words and style, no caption, the Customize note and `catalog` from mock-up pictures the same day)

---

## Plain-English summary for the founder

- On the Arctic blanks that come with more than one rocker, the blank's card in Pick a Blank gets a row of rocker buttons with no caption — `Natural` first and filled, then the maker's own names (`MO6`, `HG9`, `R-Fish` …). Tapping one redraws that card; picking the card puts that rocker on your board. About 25 cards get one; the rest look as they do now. On a 375 phone the cards are one to a row, so a row of buttons fits on one line almost always and on two for the longest sets.
- The line under a card's name says which rocker is showing. A blank with no maker's file says `From the printed catalog` in small muted type under the maker (I spelled it `catalog`, as the rest of the app does).
- The BLANK button, the ROCKER tile on the phone, the DATASHEET and the order form name the rocker where they say `Natural` today: `Arctic Foam 6'4" MF R-Fish — centered`. It fits the order form's line with 15 mm to spare even in the worst case.
- A board you saved earlier gets one quiet line under Customize Rocker — `This blank's maker's curve is now available.` and `Use It` — and changes only when you tap it, keeping your placement and any bend; Undo takes it back.
- Customize Rocker always bends the Natural rocker and opens on it straight away — it never shows or bends a plug like R-Fish. On a board carrying a plug it says `Bends the Natural rocker. R-Fish is set aside.`; the board itself changes when you apply, and Cancel leaves it as it was.
- The blank seen from above uses the maker's real outline; no drawing rule changes. You may see a squarer tail and a true nose, and more measuring dots.
- Nothing in the Shop, the Board Rack, the colours, the fonts or the three screen switches changes. Pick a Blank already says `Loading blanks…` while the larger catalogue arrives; no spinner is added.

---

**Surfaces to probe:**

- E01 — Rocker chooser on a Pick a Blank card — kinds: form, list-collection, interactive-control — a radiogroup of two to five pills (Natural or the default first) that redraws the card, wraps to one to three rows, and is drawn only on blanks with two or more rockers.
- E02 — Pick a Blank card for the chosen rocker (drawing, figures, rocker line, reason, printed-catalog note) — kinds: list-collection, media, static-content — the card redrawn per entry, its group and sort fixed on the default, plus the one-line `From the printed catalog` note on blanks with no file.
- E03 — Curve offer line on ROCKER — kinds: interactive-control, static-content — one muted sentence and a `Use It` button under Customize Rocker, shown only for an older board whose blank now has a maker's file, gone when taken, swapped or removed.
- E04 — Rocker name on the BLANK button, the phone ROCKER tile and the DATASHEET blank row — kinds: static-content, nav — the chosen rocker's name replacing `Natural` on the second line, wrapping in a narrow button or tile.
- E05 — Order form Blank line — kinds: static-content — `{maker} {name} {rocker} — centered` in a 159.5 mm field, with the widest placement note and the longest plug name, ellipsis if it ever overflows.
- E06 — Customize Rocker note and plug swap — kinds: form, static-content, interactive-control — the dialog opening on the Natural at once on a plug-picked board, a one-sentence note above the rows, and the board's swap to Natural on Apply, one Undo step.
- E07 — The blank seen from above — kinds: media — the maker's real outline replacing the parabola nose, with more measuring dots, in the ROCKER corner drawing and TOP VIEW tab.
- E08 — Pick a Blank loading — kinds: list-collection, interactive-control — the existing `Loading blanks…` disabled BLANK button while the larger catalogue streams in, and the offer line and chooser that appear after it.
