---
phase: 21
slug: community-board-shop
status: approved
reviewed_at: 2026-12-11
shadcn_initialized: true
preset: base-nova (style base-nova, baseColor neutral, cssVariables true, iconLibrary lucide — components.json)
created: 2026-12-11
---

# Phase 21 — UI Design Contract: Community Board Shop

> **Given, not decided here:** (1) the founder's twenty-three rulings in `21-CONTEXT.md` (D-01..D-23) are the
> answer sheet — nothing below re-asks one; (2) the app's three screen switches (width, pointer, height —
> `CLAUDE.md` § Layout) and its three-layer palette (`app/globals.css`) are inherited whole; (3) the dialog
> family of Phases 16–20 (`LARGE_DIALOG_CLASS` + `FULL_SCREEN_CLASS`, `BAND_PAD`, `CAPTION_CLASS`, `PRIMARY_CLASS`)
> is the skeleton of the one new dialog; (4) the house copy rules (`marketing/COPY.md`: never the word "free";
> `19-UI-SPEC.md` § Copywriting: section headings tracked caps, labels and buttons Title Case, lines sentence
> case with a full stop) govern every new string.
>
> **Measurements.** Every width quoted below was measured in headless Chromium with the app's own Inter files
> (`public/fonts/sheet/Inter-*.woff2`, loaded over `file://` into `page.setContent`), never estimated; every
> contrast ratio is computed from the four ramps at `app/globals.css:256-392`. Drawing heights in the preview are
> worked out from the boards' own aspect ratios (length over width, rise over length) — not rendered — and say so
> where they appear. Nothing was loaded from a dev server.
>
> **In plain English.** This contract says how the Community Board Shop looks and behaves: a shelf of small
> board cards at the bottom of the home page, a View all page with a page turner, a mostly-pictures preview of
> one board with stars to rate it, Open as a Copy, Report and the founder's Hide, the Make public row on a rack
> card's ⋯ menu, the one line in the save box that says a board will be public, a Display name field in App
> Default Settings, and the privacy and terms paragraphs that have to change. Where the founder's notes left a
> choice open, this contract makes the call and marks it `(Claude's discretion — founder may overrule)`; every
> such call is listed once in § Discretion calls, with ★ on the ones he will see on screen.

---

## Design System

| Field | Value | Source |
|-------|-------|--------|
| Tool | shadcn (Base UI build) | `components.json` present; `style: "base-nova"` |
| Preset | `base-nova`, `baseColor: neutral`, `cssVariables: true` | `components.json` (read, not re-initialised — no `npx shadcn` was run) |
| Component library | shadcn/ui on `@base-ui/react` 1.7.0 — wrappers present: alert-dialog, button, card, checkbox, dialog, input, label, select, separator, slider (`components/ui/`) | `facts.md` § UI primitives |
| Icon library | lucide-react (`iconLibrary: "lucide"`) | `components.json` |
| Font | Inter for display and body alike (`app/fonts.ts:21-24`; `--font-display`/`--font-body` both resolve to it, `--tracking-architectural` 0.15em) | `app/fonts.ts`, `app/globals.css` `@theme` |
| Registries | shadcn official only — `"registries": {}` | `components.json` |

**What this phase builds from (already in the app):**

- The preset card's button class and type stack (`components/setup/preset-card.tsx:70-84`) — the Shop card is its small cousin.
- The ☰ menu's TEMPLATE tile art, a board lying nose-left as one closed path (`lib/geometry/screen-tiles.ts:106-115`, drawn at `components/design/screen-tiles.tsx:136-144` with `vectorEffect="non-scaling-stroke"`).
- The .brd preview dialogs' skeleton: `LARGE_DIALOG_CLASS` and `FULL_SCREEN_CLASS` (`components/rocker/blank-picker-dialog.tsx:92-102`), `BAND_PAD`, `CAPTION_CLASS`, `PRIMARY_CLASS`, `FOOTER_BUTTON_CLASS` (`components/3d/brd-preview-dialog.tsx:27-34`), header/body/footer bands (`components/setup/brd-fit-dialog.tsx:133-143, 303-337`).
- The side view from `lib/geometry/side-profile.ts:85` (`sideProfileLines`) framed by `lib/geometry/bottom-side-view.ts:160-207` (`sideViewFrame`, `sideViewPaths`), drawn as `components/bottom/bottom-side-view.tsx:101-109` draws it.
- The board from below: `topViewFrame`/`topViewMap`, `bottomShadeBands`, `bottomContourLines`, `bottomPencilLines`, `bottomFinLines` (`lib/geometry/bottom-draw.ts:162-454`), drawn as `components/bottom/bottom-top-view.tsx:231-311` draws them.
- The rack card's ⋯ menu rows (`components/setup/rack-card-menu.tsx:36-147`), the Lock board `Menu.CheckboxItem` grammar (`:132-140`).
- `ReplaceBoardDialog` and its three modes (`components/setup/replace-board-dialog.tsx:29-63`); `applyBoardFile` (`components/design/design-store.tsx:1037-1047`).
- The save box (`components/setup/board-name-prompt.tsx:79-109`) and `RenameDialog` (`components/setup/rename-dialog.tsx:71-104`).
- App Default Settings' field grammar (`components/brand/your-brand-section.tsx:72-73, 302-325`) and `GROUP_LABEL_CLASS` (`components/app-settings-styles.ts:5`).
- `SignInDialog` (`components/auth/sign-in-dialog.tsx:59-78`), mounted beside — never inside — a `Menu.Root` (`components/phone-menu.tsx:67-70, 139`).
- The `role="status" aria-live="polite"` inline line (fourteen sites in `components/`; e.g. `components/setup/open-board-file.tsx:244-272`). No toast exists and none is added.

**Not used, on purpose:**

- lucide's `StarIcon` — it already means "favourite blank" (`components/rocker/blank-card.tsx:213-240`). The Shop's stars are Inter's own glyphs ★ U+2605 and ☆ U+2606 (both in `Inter-Regular.ttf`, advance 1.045 em — verified with fontTools).
- Any new `@custom-variant`, any new palette token, any new drafting token.
- `components/ui/switch`, `badge`, `tooltip`, `pagination`, `toast`, `skeleton` — none present; none needed (§ Open items 9 notes the one case the planner may add).

---

## Spacing Scale

Inherited, reused exactly (`02-UI-SPEC.md`, all multiples of 4):

| Token | Value | Where this phase uses it |
|-------|-------|--------------------------|
| xs | 4px | gap between a card's text lines (`gap-1`) |
| sm | 8px | card padding (`p-2`); gap between a preview block's caption and drawing (`mb-1` = 4 inherits from `brd-fit-dialog.tsx:145`; the block gap is `gap-3`) |
| — | 12px | grid gap (`gap-3`) — the app's own `gap-3` at `brd-fit-dialog.tsx:143` |
| md | 16px | phone gutter (`max-shell:px-4`, `setup-screen.tsx:156-158`); section → grid on a phone (`max-shell:mt-4`) |
| lg | 24px | section heading → grid on a computer (`mt-6`, the rack's own at `board-rack.tsx:482`) |
| xl | 32px | computer gutter (`px-8`); section gap on a phone (`max-shell:mt-8`) |
| 2xl | 48px | gap above the Shop section on a computer (`mt-12`, the rack's `mb-12` at `board-rack.tsx:438`) |

**Exceptions:** the 12-dot `gap-3` is not one of the scale's tokens but is the app's own grid gap (the preset grid's and the fit dialog's), kept on purpose so the Shop's shelf sits in the same rhythm as the rack and the preset cards above it; the Shop card's art box is 36 dots tall (`h-9`) — a tile-sized drawing, between 32 and 40 so a 12' board (30 dots tall at 142 wide) and a 5'6" × 22" board (47 before the cap) both sit in one box; every touch box is 44 (`coarse:min-h-11` / `coarse:size-11`, as `rack-card-menu.tsx:91-98` and `brd-preview-dialog.tsx:214-242`).

---

## Typography

Inter throughout. **Declared this phase (new roles, said honestly):**

| Role | Size | Weight | Line height | Class | Why new |
|------|------|--------|-------------|-------|---------|
| Shop card name | 13px | 600 | 1.45 | `text-[13px] leading-[1.45] font-semibold text-foreground truncate` | 13px exists only at weight 400 (`components/guide/guide-card.tsx`, `text-[13px] leading-[1.45]`); a 20px name (the preset card's, `preset-card.tsx:79`) cannot fit a 95-dot column |
| Shop card line | 11px | 600 | 1.4 | `text-[11px] leading-[1.4] font-semibold text-surf-ink-muted` | 11px exists only at weight 400 (`components/settings-menu.tsx:93`); 12px/600 (`card-metadata-line.tsx:18-24`) puts `Length 365.8 cm` at 94.0 dots in a 95-dot column — no room |

**Documented (inherited, used unchanged):** section heading `text-xl max-shell:text-base … font-bold uppercase tracking-architectural` (`board-rack.tsx:471`); page h1 `text-3xl max-shell:text-xl … font-extrabold` (`setup-screen.tsx:170-172`); name headline 20px/600/1.2 (`preset-card.tsx:79`); body 14px/400/1.5 (`text-sm`, `app/contact/page.tsx:52`); muted line 12px/400 and 12px/600/1.4 (`rack-caption.tsx:130-132`, `card-metadata-line.tsx:18-24`); eyebrow link 12px/600 tracked caps accent (`preset-card.tsx:82-84`); caption `CAPTION_CLASS` 10px/700 tracked caps muted (`brd-preview-dialog.tsx:34`); dialog title 14px/800 tracked caps and description 12px muted (`brd-fit-dialog.tsx:137-138`); group label `GROUP_LABEL_CLASS` 10px/700 (`app-settings-styles.ts:5`).

**Measured widths that fix the sizes above** (Inter, headless Chromium):

| String | 13/600* | 11/600* | 12/600 | Fits 95 (card at 3/row on a 390 phone)? | Fits 126 (card at 10/row on 1600)? |
|--------|---------|---------|--------|---|---|
| `Mid-length` (longest preset name) | 65.7 | — | — | yes | yes |
| `Winter Step-Up Round Pin` (24 chars) | 162.4 | — | — | truncates (one line, ellipsis) | truncates |
| `12'0" × 31"` | — | 56.2 | 61.3 | yes | yes |
| `365.8 × 78.7 cm` | — | 80.4 | 87.8 | yes | yes |
| `120.5 L` | — | 37.3 | 40.7 | yes | yes |
| `★ 5.0 (1,234)` | — | 67.3 | 73.4 | yes | yes |
| `☆ Not rated` | — | 62 | 68.0 | yes | yes |

\* Inter ships no SemiBold file under `public/fonts/sheet/`; the 600 figures are the Bold file's (700) — the upper bound. Weight 600 renders narrower, so every "yes" holds.

The one-line form `12'0" · 31" · 120.5 L` (99.3 at 11/700) and the Metric `365.8 × 78.7 cm · 120.5 L` (126.9) do **not** fit 95 — which is why the card carries two lines of numbers, not one (§ B).

---

## Color

Inherited whole: the four ramps (Daylight, Chalk, Slate, Phosphor; `app/globals.css:256-392`) through the `--surf-*` contract (`:421-455`) and the drafting tokens (`:901-954`). No new token.

| Role | Share | Token | Used for |
|------|-------|-------|----------|
| Dominant | 60% | `--surf-ground` (page), `--surf-panel` (dialog) | The home page under the Shop section, the `/shop` page, the preview dialog's body |
| Secondary | 30% | `--surf-canvas` (card surface, as `preset-card.tsx:71` `bg-surf-canvas`), `--surf-board-fill` via `--outline-board-fill` (`:901`), `--surf-line-faint` hairlines | Every Shop card, every board drawing's foam, the dialog's header and footer rules |
| Accent | 10% | `--surf-accent` / `--surf-accent-ink` / `--surf-on-accent` | See the reserved list |
| Destructive | — | `--surf-warning-ink` (= shadcn `--destructive`, `:845`) | `Hide from the Shop` text, the `Hide Board` confirm action, the `Couldn't …` failure lines |

**Accent is reserved for** (nothing else in this phase wears it):

1. The `VIEW ALL` eyebrow link on the home section — the preset card's own `Start Shaping` string (`preset-card.tsx:82-84`).
2. A Shop card's hover border + ring and focus-visible ring (`preset-card.tsx:70-77` string, reused whole).
3. `Open as a Copy` — the one `PRIMARY_CLASS` button in the preview's footer (`brd-preview-dialog.tsx:27`).
4. The shaper's **own** stars in the rating row, and the hover preview of a rating on a fine pointer — their act, not the board's number.
5. The `Sign in to rate` text link under the stars when signed out (eyebrow string, same as 1).
6. The `Make Public` confirm action (`PRIMARY_CLASS` on `AlertDialogAction`) and the `Use my brand name` text button (`text-[11px] font-bold text-surf-accent-ink`, the `Restore Fit & Tip Defaults` string at `app-settings-dialog.tsx:375-384`).
7. `Back` on `/shop` and the page turner are **outline**, not accent — moving between pages is not the page's one action.

The community's average stars are `--surf-ink`, never accent: a number about the board, like its litres.

**Legibility (WCAG ratio, Daylight / Chalk / Slate / Phosphor):**

| Pairing | Ratios | Verdict |
|---------|--------|---------|
| ink on canvas (card name) | 10.54 / 10.54 / 15.29 / 7.84 | AAA |
| muted on canvas (card lines, `☆ Not rated`) | 4.58 / 4.58 / 7.04 / 5.11 | AA at 11px/600 (≥ 4.5 everywhere) |
| accent-ink on canvas (card ring) | 4.94 / 7.71 / 4.70 / 5.65 | ≥ 3:1 for a focus indicator, everywhere |
| ink on panel (preview name, average stars) | 14.46 / 14.46 / 16.71 / 9.71 | AAA |
| muted on panel (dims line, empty ☆, `Page 2 of 7`) | 6.28 / 6.28 / 7.69 / 6.32 | AA+ |
| accent-ink on panel (own stars, `Sign in to rate`) | 6.77 / 10.57 / 5.14 / 7.00 | AA+ |
| warning ink on panel (`Hide from the Shop`, failure lines) | 6.31 / 6.31 / 8.63 / 16.75 | AA+ |
| on-accent on accent (`Open as a Copy`, `Make Public`) | 7.21 / 5.40 / 7.73 / 6.32 | AA+ |
| ink edge on board fill (every drawing) | 12.30 / 11.76 / 13.81 / 7.84 | the edge carries the board |
| board fill vs canvas (card art, no frame) | 1.17 / 1.12 / 1.11 / **1.00** | in Phosphor fill = canvas (`#142414` both, `:376-392`): the small board reads by its 7.84 edge alone — the house's own drafting rule (`sketch-findings-shaper`: a board reads by its line). No frame stack on the small card (§ B) |
| board fill vs panel (preview drawings) | 1.17 / 1.23 / 1.21 / 1.24 | as every .brd preview today |
| stringer 36% muted over fill | 1.65 / 1.64 / 2.01 / 1.79 | decorative; dropped from the small card, kept in the preview as the .brd preview keeps it |
| accent-ink fins on fill (bottom view) | 5.76 / 8.60 / 4.25 / 5.65 | as BOTTOM's own `data-bottom-fins` (`bottom-top-view.tsx:311`) |
| muted at 50% on panel (disabled page-turner text) | 2.18 / 2.18 / 2.83 / 2.31 | disabled — exempt; the control's outline border stays at `--surf-line` 4.13 / 4.13 / 3.70 / 3.80 |

---

## Copywriting Contract

**Case:** section headings and captions tracked caps (`COMMUNITY BOARD SHOP`, `SIDE VIEW · 2× HEIGHT`); labels and buttons Title Case with articles and prepositions lower — `Open as a Copy`, `Hide from the Shop`, `Send Report` — the form of the house's own footer buttons `Open as a Board`, `Save .brd File`, `Print Order Form` (`brd-fit-dialog.tsx:303-337`, `three-d-copy.ts:104`); menu rows sentence case like the rows beside them (`Rename`, `Lock board`, `Save board as file…` — `board-lock-copy.ts:10`, `rack-config.ts:60-107`), and a row that opens a box ends in an ellipsis (`Make public…`, as `Save board as file…`); lines sentence case with a full stop. **Numbers:** dims through `lib/geometry/units.ts`' formatters as the cards already do; litres `toFixed(1)` + ` L` in both systems (`summary-line.ts:28`); a rating `★ 4.8` to one decimal always (`5.0`, never `5`); a count in parentheses with an en-US thousands separator (`(1,234)` — the app's one other thousands-separated number is Phase 20's done lines, `toLocaleString("en-US")`). **Never:** the word "free"; a disclaimer in the preview; a spinner.

Template rows:

| Element | Copy |
|---------|------|
| Primary CTA | `Open as a Copy` (preview footer); `VIEW ALL` (home section link) |
| Empty state heading | `COMMUNITY BOARD SHOP` (the section heading stays) |
| Empty state body | `Nothing on the racks yet — the first boards shapers share will stand here.` |
| Error state | `The Shop couldn't be reached just now — try again in a moment.` (home section and `/shop`, in the empty line's place; logged server-side) |
| Destructive confirmation | `Hide "{name}" from the Shop?` → `It leaves the Shop at once and stays private for its owner.` → `Cancel` / `Hide Board` |

Every string by surface:

**Home section**

| Where | Copy |
|-------|------|
| Heading (h2, rack grammar) | `Community Board Shop` (rendered caps) |
| Kicker (one sentence under the heading, `text-xs leading-[1.4] text-surf-ink-muted`) | `Boards shared by other shapers — open one to look closer, rate it, or make it your own.` (two lines at 328, one at ≥ 480) |
| Link, right of the heading | `VIEW ALL` + `ArrowRightIcon` (eyebrow string); `aria-label="View all boards in the Community Board Shop"` |
| Empty | heading + kicker + `Nothing on the racks yet — the first boards shapers share will stand here.` (12/400 muted, two lines at 328) |
| Error | heading + kicker + `The Shop couldn't be reached just now — try again in a moment.` |

**Shop card** (one `<button>`)

| Line | Copy / composer |
|------|-----------------|
| 1 | board name, one line, ellipsis |
| 2 | `formatLengthByWidth(length, widePointWidth, system)` (`summary-line.ts:72-75`): `6'2" × 18 3/4"` / `188.0 × 47.6 cm` |
| 3 | `formatLitres(volumeLitres)` → `29.5 L` (§ Pure functions; falls back to `` `${toFixed(1)} L` `` as `summary-line.ts:28`) |
| 4 | `formatRatingLine(average, count)` → `★ 4.8 (40)`; unrated → `☆ Not rated` |
| Accessible name | `{name}, {line 2}, {line 3}, {line 4}` e.g. `Fish, 5'10" × 21", 34.6 L, ★ 4.8 (40)` — via `aria-label` on the button, so the visible lines are `aria-hidden` |

**View all page (`/shop`)**

| Where | Copy |
|-------|------|
| Document title | `Shaper Assistant — Community Board Shop` (the home's pattern, `app/page.tsx:10`) |
| Back (outline Link to `/`) | `ArrowLeftIcon` + `Home`; `aria-label="Back to the home page"` |
| h1 | `Community Board Shop` |
| Line under h1 (`text-sm leading-relaxed text-surf-ink`, `app/contact/page.tsx:52` grammar) | `The fifty boards shapers rate highest, fifty to a page.` — one sentence, no count (the top 50 is the whole Shop by D-15) |
| Page turner | `Previous` · `Page 2 of 7` · `Next`; `aria-label="Previous page"` / `"Next page"`; `<nav aria-label="Pages">` |
| Empty | h1 + `Nothing on the racks yet — the first boards shapers share will stand here.` |
| Error | h1 + `The Shop couldn't be reached just now — try again in a moment.` |
| Page past the end | the server clamps to the last page (`redirect`), so the words are never seen |

**Preview dialog**

| Where | Copy |
|-------|------|
| `DialogTitle` (visually the kicker, `CAPTION_CLASS` grammar at the title's 14px/800) | `COMMUNITY BOARD SHOP` |
| Name (`text-[20px] leading-[1.2] font-semibold`) | the board's name, wraps to two lines at most, then clamps (`line-clamp-2`) |
| Credit (only when a display name is set; `text-xs text-surf-ink-muted`) | `Shaped by {display name}` |
| Dims (`DialogDescription`, `text-xs text-surf-ink-muted`) | `formatSummaryLine(summary, system)` unchanged: `6'0" · 19 1/4" · 2 3/4" · 29.5 L` |
| Stars row | the five-star radiogroup + `★ 4.8 (40)`; see the rating states below |
| Editorial sentence (one, `text-sm leading-relaxed text-surf-ink`) | `Shared by a shaper like you. Take what works, change what doesn't, and pass it on.` (one line at 760; two on a phone). Candidates not chosen: `Someone shaped this and let it go. Look closely, borrow freely, say thanks with a star.` and `A board another shaper was glad to show you.` |
| Captions (`CAPTION_CLASS`) | `TOP VIEW` (`three-d-copy.ts:100`) · `SIDE VIEW · 2× HEIGHT` · `BOTTOM · {bottomTileLine}` e.g. `BOTTOM · 2 CUTS · 6 CHANNELS`, `BOTTOM · ALL FLAT` (`lib/geometry/bottom-tile-art.ts:62-67`) |
| Captions as built (sketch 024, closed 2026-12-11; recorded 2026-12-12 at 21-08's pin) | three captions, not four: `3D · drag to spin · outline, rocker, rails, bottom and fins at once` (`SHOP_COPY.preview.wire`, the 3D wire that replaced TOP VIEW) · `BOTTOM · {bottomTileLine}` · `Rocker · 2× height` (`SHOP_COPY.preview.rocker`, the side view under the bottom; drawn in caps by its class). The row above is the contract as first written; the built words are the approved ones and `lib/shop/shop-source.test.ts` pins them. On 2026-12-13 the founder changed the rocker to true height ("For rocker, just show 1x please", quick 261212-w0v): it is drawn at ×1 and captioned `Rocker · true height`. |
| Loading the rest | nothing written; the SIDE VIEW and BOTTOM boxes stand empty at their heights with their captions until the fetch lands |
| Fetch failed (`role="status"`, `text-xs text-surf-ink-muted`) | `Couldn't load the rest of this board — try again.` |
| Footer | `Report Board` (ghost, left) · `Hide from the Shop` (ghost, warning ink, founder only, beside Report) · `Close` (outline) · `Open as a Copy` (primary) |
| Started from (when the board itself is a copy; one muted line under the credit) | `Started from {original name}` — plain text |

**Rating states** (the row under the dims)

| Who | Stars | Line beside |
|-----|-------|-------------|
| Signed out | five glyphs drawn, not pressable (`aria-disabled="true"`, no pointer events) | `★ 4.8 (40)` then the eyebrow link `Sign in to rate` → opens `SignInDialog` with title `Sign in to rate boards` (§ Open items 4) |
| Signed in, not rated | five pressable ☆ | `★ 4.8 (40) · Rate this board` (148 at 12/400) |
| Signed in, rated 4 | four ★ accent-ink, one ☆ | `★ 4.8 (40) · Your rating 4` — any star changes it at once, no confirm |
| Own board | five glyphs drawn, not pressable | `★ 4.8 (40) · Your board` |
| Save failed | stars fall back to the previous state | `Couldn't save your rating — try again.` (`role="status"`, muted) |
| Unrated board | — | `☆ Not rated` in the average's place |

**Open as a Copy**

| Where | Copy |
|-------|------|
| `ReplaceBoardDialog` fourth mode `open-copy` (`replace-board-dialog.tsx:29-35` COPY table) | `{ title: "Open a copy of this board?", action: "Discard & Open", verb: "opening this copy" }` → description renders `This replaces your board in progress. It hasn't been saved — opening this copy will lose it.` (two lines at 296) |
| Copy's name | unchanged — the original's name, no `Copy of` |
| Copy's rack card | `Last touched {date} · Started from {original name}` — folded into the Last touched line, truncating (§ F; D-24, 2026-12-11) |

**Report**

| Where | Copy |
|-------|------|
| Confirm (default `Dialog`, `sm:max-w-sm`) title | `Report this board?` |
| Body (`text-sm`) | `Its name and number go to Shaper Assistant, and we'll have a look.` (two lines at 352; amended 2026-12-11 by D-28 — the report never names the reporter) |
| Buttons | `Cancel` (outline) · `Send Report` (primary) |
| Done (`role="status"`, muted, in the footer's status slot) | `Thanks — we'll have a look.`; the `Report Board` button is `disabled` for this board for the rest of the session |
| Failed | `Couldn't send the report — try again.` (warning ink) |
| Too many (server says no, 5 an hour like Contact) | `You've sent a few reports already — try again in an hour.` (muted) |

**Hide (founder only)**

| Where | Copy |
|-------|------|
| Button | `Hide from the Shop` — ghost, `text-surf-warning-ink` (the Delete row's ink, `rack-card-menu.tsx:145-147`) |
| `AlertDialog` title | `Hide "{name}" from the Shop?` |
| Body | `It leaves the Shop at once and stays private for its owner.` |
| Buttons | `Cancel` · `Hide Board` (`variant="destructive"`) |
| After | the preview closes; the card is gone from the shelf on the next render |

**Rack card ⋯ menu** (`rack-card-menu.tsx`)

| Shaper · board | Row | Copy |
|----------------|-----|------|
| Pro · any unhidden board | `Menu.CheckboxItem` (Lock grammar `:132-140`, `GlobeIcon ml-auto size-4 text-surf-ink-muted`) | unchecked `Make public`, checked `In the Shop` — one label per state, as the Lock row's `Lock board` ↔ `Board Locked` (`board-lock-copy.ts:10-12`); ticking `In the Shop` off makes the board private again |
| Not Pro · old private board | `Menu.Item` → `AlertDialog` | row `Make public…`; title `Make "{name}" public?`; body `It joins the Community Board Shop, where any shaper can see it, rate it and open a copy. It can't be made private again — only deleted.` (three lines at 352); `Keep Private` / `Make Public` (`PRIMARY_CLASS`) |
| Not Pro · public board | no row | the caption says `In the Shop` (below) |
| Any · hidden by the founder | no row | the caption says `Hidden from the Shop` |
| Blocked name on Make public | `RenameDialog` opens | its error slot (`rename-dialog.tsx` `text-sm text-destructive`) reads `Pick another name — this one can't be shown in the Shop.` |

**Rack caption** (`rack-caption.tsx:130-132`, the `Last touched` line)

| State | Line |
|-------|------|
| Public | `Last touched Oct 4, 2026 · In the Shop` (205.5 at 12/400; fits the hover caption's 272) |
| Hidden | `Last touched Oct 4, 2026 · Hidden from the Shop` (260.8; one line at 272 — measured) |
| Private | unchanged |
| A copy | `· Started from {name}` appended to the Last touched line, no extra line (§ F; D-24, 2026-12-11) |

**Save box** (`board-name-prompt.tsx:83-104`, under the field, signed in, not Pro, a NEW board only)

| Copy |
|------|
| `Saved boards join the Community Board Shop. Private boards are a premium feature. How the Shop works` — the last four words a link (`LINK` grammar, `components/legal/legal-document.tsx:36`) to `/privacy` (§ Open items 7 for the anchor); `text-xs text-surf-ink-muted`; two lines at 296 (measured, 290.8 of 296 on the longer line) and at 352 |
| Blocked name on Save: the existing error slot (`:103`, `text-sm text-destructive`) reads `Pick another name — this one can't be shown in the Shop.` (311 at 12 → one line at 352, two at 296) |

"Premium feature" is the house's phrase (`three-d-copy.ts:157` `CAD files are a premium feature.`, `your-brand-copy.ts:40` `Branding is a premium feature.`) — not "Pro", which the UI never says, and not "free".

**App Default Settings**

| Where | Copy |
|-------|------|
| Group label (`GROUP_LABEL_CLASS`) | `COMMUNITY` |
| Field label (`BLOCK_LABEL_CLASS`) | `Display name` |
| Help (`mt-1 text-xs text-surf-ink-muted`) | `Shown with your public boards. Leave it empty and no name is shown.` (two lines at 352) |
| Pro offer (text button, `Restore…` string, only when Pro, brand name set, field empty) | `Use my brand name` |
| Blocked word (field error, `text-sm text-destructive`) | `Pick another name — this one can't be shown in the Shop.` |
| Menu row subtitle (`settings-menu.tsx:93`) | `Units, theme, defaults, fit, name, brand` (186.5 at 11/400 of the row's 202; the current `…fit, tips, brand` is 192.1 of 202 per `19-UI-SPEC.md`; with `tips` kept the line is 209.7 — too wide) |

**Privacy and terms** — § L, verbatim.

---

## UI Considerations

> Populated by the ui-phase UI-consideration probe (Step 9.5) and lifted by plan-phase's
> `## UI Considerations` lift rule via the identical rule as SPEC `## Edge Coverage`. Shape-rooted UI *state*
> coverage (empty / loading / error / populated / partial / overflow / zero-one-many / long-text).
> Empty-state and error-state COPY live in `## Copywriting Contract` above — this section covers
> state coverage and REFERENCES those rows rather than restating the copy (de-dup).

Probed 2026-12-11 with `ui-consideration-probe.cjs` over the 20 surfaces below (authored kinds, no heuristic classification). Coverage: 80 applicable considerations, 80 resolved (77 explicit, 3 backstop), 0 unresolved, none dismissed. **Explicit** = the contract states a rule the planner can test; **backstop** = the contract implies one and the planner makes the call named in the row. Resolved by the orchestrator under the workflow's `--auto` convention (no dismissals); the founder may revisit any row.

### E01 — Home Shop section

_Kinds: list-collection, nav._ The shelf of up to twenty cards under Open a board file…, with its heading, kicker and VIEW ALL link.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Day one, by D-01: heading, kicker and the empty line `Nothing on the racks yet — the first boards shapers share will stand here.` in the grid's place; no `VIEW ALL` (§ A States, § Copywriting Home section). |
| Loading / in-flight | explicit | `<Suspense fallback={null}>`: the section is absent while the public read streams, and it sits below everything else so nothing above it moves (§ A States, discretion 18). |
| Error / failure | explicit | A failed public read renders heading, kicker and `The Shop couldn't be reached just now — try again in a moment.` with `console.error` on the server — never a broken page, the home's own rule (`app/page.tsx:16-30`) (§ A States). |
| Populated / happy path | explicit | Twenty cards in `grid gap-3 grid-cols-[repeat(auto-fill,minmax(142px,1fr))]` inside the 100rem box: 10 × 142.8 at ≥ 1600, 7 × 165 at 1280, 4 × 183 at 820 — measured in headless Chromium — under the rack-grammar heading row with `VIEW ALL` at its right (§ A). |
| Partial / incomplete | explicit | Fewer than twenty: that many cards, no filler, no `VIEW ALL`; the link shows only when more than the twenty drawn exist (§ A States, discretion 14). |
| Overflow / truncation | explicit | The auto-fill grid wraps rows (two at ≥ 1600, three at 1280, five at 820) and never scrolls sideways on a computer; the shelf is left-aligned like the preset grid (§ A Grid). |
| Zero / one / many | explicit | Zero → the empty line; one → one card in the grid's first cell; many → the grid; the kicker and heading never change with the count (§ A States, § Copywriting). |
| Long text | explicit | The heading `Community Board Shop` is 324.1 at 20/700 tracked and 259.3 at 16/700, fitting 328 on a 360 phone; the kicker wraps to two lines at 328 and one at ≥ 480 (§ A Heading row, § Copywriting). |

### E02 — Shop card

_Kinds: interactive-control, media._ One board as a button: the lying outline above four short lines.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Never empty: a public board always has an outline, a name, two dims and litres; a board with no ratings reads `☆ Not rated` in the fourth line (§ B Unrated, discretion 4). |
| Loading / in-flight | explicit | None: the card is server-rendered from the public read's record (outline points + summary + rating), nothing fetched on the client (§ D Data). |
| Error / failure | explicit | A card has no action that can fail; it opens the preview (E06). A row whose outline or summary cannot be worked out is dropped and logged by the read, as the rack does (`use-rack-boards.ts:51-59`) (§ Already done). |
| Populated / happy path | explicit | A 142-dot (computer) or 108–183-dot (grid) `<button>` in the preset card's string with `gap-1 rounded-lg p-2`: the 36-dot art box with one `vectorEffect="non-scaling-stroke"` path (fill `--outline-board-fill`, stroke `--outline-ink` 1.1), then name 13/600, `formatLengthByWidth` 11/600 muted, `formatLitres` 11/600 muted, `formatRatingLine` 11/600 ink; ≈ 134 dots tall, every card the same (§ B Box, Art box, Text column). |
| Long text | explicit | Each of the four lines is `truncate` (one line, ellipsis) in a `min-w-0` column; measured: `Winter Step-Up Round Pin` truncates at 95, `365.8 × 78.7 cm` (80.4) and `★ 5.0 (1,234)` (67.3) fit 95; the accessible name carries the full strings (§ Typography measured widths, § B). |

### E03 — Phone swipe row

_Kinds: list-collection._ The home shelf below 820 dots: one row scrolled sideways with snap.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Below 820 the empty Shop shows heading, kicker and the empty line — the row element is not rendered without cards (§ A States). |
| Loading / in-flight | explicit | Same Suspense rule as E01: the whole section is absent until the read lands (§ A States). |
| Error / failure | explicit | Same as E01: heading, kicker and `The Shop couldn't be reached just now — try again in a moment.` (§ A States). |
| Populated / happy path | backstop | One row of fixed 142-dot cards (`w-[142px] shrink-0`, `gap-3`, `scroll-snap-align: start`) in the swipe rack's scroller string bled to the screen edges with `-mx-4` and padded back `px-4`: 2.3 cards visible at 360, 2.1 at 320, 2.8 at 430 (§ A Phone). Backstop: the planner's phone spec (iPhone and Android projects) asserts the row scrolls sideways, snaps, and the third card peeks — the arithmetic is measured, the touch behaviour only a browser proves. |
| Partial / incomplete | explicit | Fewer than twenty cards: the row holds that many and ends; a row shorter than the screen does not scroll and shows no `VIEW ALL` (§ A States). |
| Overflow / truncation | explicit | Sideways overflow IS the design: `overflow-x-auto overflow-y-hidden [scroll-snap-type:x_mandatory]` with the scrollbar hidden and `touchAction: "pan-x pan-y"` (`swipe-rack.tsx:1156-1162`); nothing clips vertically because every card is the same 134 dots (§ A Phone). |
| Zero / one / many | explicit | Zero → the empty line; one → one card at the row's start; many → the row; the row-versus-grid choice reads width alone (`max-shell:`), not the count (§ A Why width). |

### E04 — View all page `/shop`

_Kinds: list-collection, nav._ Fifty cards a page under a Back link and an h1.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | `/shop` with nothing public: h1 `Community Board Shop`, the one-sentence line, then the empty line; no page turner (§ C States, § Copywriting View all). |
| Loading / in-flight | explicit | Server-rendered from `?page=n` in one pass; there is no client loading state — the page arrives whole (§ C Page, § Copywriting). |
| Error / failure | explicit | A failed read renders the h1 and `The Shop couldn't be reached just now — try again in a moment.`, logged on the server, never a 500 page (§ C States). |
| Populated / happy path | explicit | Fifty cards in `grid gap-3 grid-cols-[repeat(auto-fill,minmax(108px,1fr))] shell:grid-cols-[repeat(auto-fill,minmax(142px,1fr))]`: 2 × 164 at 360, 3 × 111 at 390, 6 × 152 at 1024, 10 × 142.8 at ≥ 1600 — measured — under the `Home` back link and the h1, with the page turner below (§ C Grid). |
| Partial / incomplete | explicit | A last page with fewer than fifty shows that many; one page in all shows no turner; a `?page` past the end redirects to the last page so a partial page is always the true last one (§ C Fifty a page, § Copywriting). |
| Overflow / truncation | explicit | The page's own `main` scrolls (`min-h-0 flex-1 overflow-y-auto`); the grid wraps rows and never scrolls sideways; a `?page=` navigation remounts the scroller at the top (§ C Page, § C Fifty a page). |
| Zero / one / many | explicit | Zero → h1 + empty line; one → one card, no turner; many → the grid, and the turner only when there is more than one page (§ C States). |
| Long text | explicit | Card text truncates as on the home (E02); the h1 is the home's string (`text-3xl max-shell:text-xl`) and the one line under it is fixed copy at `text-sm` (§ C h1, § Copywriting). |

### E05 — Page turner

_Kinds: nav, interactive-control._ Previous · Page n of m · Next under the grid, URL-driven.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `Previous`/`Next` are plain `Link`s to `?page=n±1`; the server renders the next page whole, so the turner has no in-flight state of its own (§ C Fifty a page). |
| Error / failure | explicit | A link cannot fail on the client; a bad or out-of-range `?page` is clamped by the server (`shopPageOf`, `clampPage`) and never shows an error (§ C Page, § Pure functions). |
| Overflow / truncation | explicit | Three elements in `nav.mt-8.flex.items-center.justify-center.gap-3`; the words `Page 2 of 7` are short and the two outline links are `coarse:min-h-11`; nothing wraps at 288 dots (§ C Fifty a page). |
| Long text | explicit | Fixed copy only: `Previous`, `Next`, `Page {n} of {m}` at `text-xs font-semibold`; counts are whole numbers (§ Copywriting View all). |

### E06 — Preview dialog

_Kinds: media, static-content._ The large dialog: name, credit, dims, stars, one sentence, three drawings.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Never opened empty: a card always carries its outline and summary, so the header and the TOP VIEW draw at once from the card's record (§ D Data). |
| Loading / in-flight | explicit | The TOP VIEW is drawn at once from the card's outline; the SIDE VIEW and BOTTOM boxes stand at their aspect-worked heights with their captions in place and nothing inside (no spinner, no words) until the full snapshot lands; `Open as a Copy` is `disabled` until then (§ D Data, § Copywriting Preview). |
| Error / failure | explicit | A failed snapshot fetch collapses the two empty boxes and writes `Couldn't load the rest of this board — try again.` in the footer's `role="status"` slot; `Open as a Copy` stays `disabled`; the top view, name and stars remain (§ D Data). |
| Populated / happy path | backstop | Header (kicker, name, credit, dims), rating row, one sentence, then TOP VIEW · SIDE VIEW · 2× HEIGHT · BOTTOM · {line} in the 760-dot column; ≈ 406 dots above the fold on a computer, ≈ 560 in all on a 390 × 844 phone (§ D Above the fold). Backstop: those heights are worked from board aspect ratios, not rendered — the planner renders the preview for a 6'0" shortboard and a 12'0" longboard on the iPhone and desktop projects and the founder sees the picture before go-live. |
| Overflow / truncation | explicit | The body `min-h-0 flex-1 overflow-y-auto` scrolls between the pinned header and footer bands (`brd-fit-dialog.tsx:142-143`); full screen below 820 and on a short screen (`FULL_SCREEN_CLASS`), inset 32 and at most 1,180 wide on a computer (§ D Skeleton). |
| Long text | explicit | The name wraps to two lines at 20px then clamps (`line-clamp-2`); a 32-character `Shaped by …` credit wraps to two lines at 352 and one at 760; the dims line is `formatSummaryLine`'s fixed form; the editorial sentence is one line at 760 and two on a phone (§ Copywriting Preview, § K). |

### E07 — Rating row

_Kinds: interactive-control._ Five-star radiogroup with the average beside it, in four states.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | Optimistic: the pressed star checks at once and the line reads `Your rating n` while the save goes out; no spinner and no disabled state during the save (§ E Behaviour). |
| Error / failure | explicit | On a failed save the stars fall back to the previous state and the footer status slot reads `Couldn't save your rating — try again.` in muted ink (§ Copywriting Rating states). |
| Long text | explicit | Fixed strings: `★ 4.8 (40)` from `formatRatingLine` (one decimal, en-US thousands) plus `· Rate this board` / `· Your rating 4` / `· Your board` (148 at 12/400 for the longest); the row is `flex-wrap` so the link `Sign in to rate` drops to a second line on a narrow phone (§ E Row). |

### E08 — Open as a Copy

_Kinds: interactive-control._ The primary footer button and the fourth ReplaceBoardDialog mode.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `disabled` until the full snapshot is in hand (the fit dialog's `Preparing…` idiom without the word); once pressed, `applyBoardFile(snapshot)` is synchronous and the TEMPLATE page opens as `Open a board file…` does (§ D Data, § F). |
| Error / failure | explicit | The only failure is the snapshot fetch (E06's status line); with the snapshot in hand the open cannot fail — `applyBoardFile` writes local state (`design-store.tsx:1037-1047`) (§ F). |
| Long text | explicit | Fixed label `Open as a Copy` on a `whitespace-nowrap` Button; the fourth `ReplaceBoardDialog` mode's description wraps to two lines at 296 (§ Copywriting Open as a Copy). |

### E09 — Report

_Kinds: interactive-control, static-content._ Confirm dialog, status line, disabled button.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `Send Report` posts the server action; the confirm closes on success and the footer status slot reads `Thanks — we'll have a look.`; `Report Board` becomes `disabled` for this board for the session (§ G). |
| Error / failure | explicit | A failed send writes `Couldn't send the report — try again.` in warning ink; over the 5-an-hour limit the slot reads `You've sent a few reports already — try again in an hour.` in muted ink (§ Copywriting Report). |
| Overflow / truncation | explicit | The confirm is the default `Dialog` at `sm:max-w-sm`; its two-line body wraps at 352 and the two buttons sit in `DialogFooter`'s row (§ G, § Copywriting Report). |
| Long text | explicit | Fixed copy only: title `Report this board?`, a two-line body, `Cancel` / `Send Report`; no typed message is collected (§ G). |

### E10 — Hide from the Shop

_Kinds: interactive-control._ Founder-only ghost button and its AlertDialog.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `Hide Board` runs the server action; on success the `AlertDialog` and the preview close and the card is gone on the next render (§ Copywriting Hide). |
| Error / failure | explicit | A failed hide keeps the `AlertDialog` open with `Couldn't hide this board — try again.` in its error slot (`text-sm text-destructive`, the delete confirm's grammar); the server re-checks the founder claim and refuses anyone else (§ H, Open items 1). |
| Long text | explicit | Fixed copy: `Hide from the Shop` (ghost, warning ink), title `Hide "{name}" from the Shop?` — the name is the one variable and the dialog title wraps at `sm:max-w-sm` (§ Copywriting Hide). |

### E11 — Make public (not Pro)

_Kinds: interactive-control._ Menu row with the one-way confirm.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `Make Public` in the `AlertDialog` runs the server action; on success the confirm closes and the caption gains `· In the Shop`; the row disappears from the ⋯ menu (§ I, § Copywriting Rack card ⋯ menu). |
| Error / failure | explicit | A blocked name opens `RenameDialog` with `Pick another name — this one can't be shown in the Shop.` in its error slot and the field selected; any other failure keeps the confirm open with `Couldn't make this board public — try again.` in its error slot (§ I). |
| Long text | explicit | Row `Make public…` in `ROW_CLASS` at `text-sm`; the confirm's three-line body wraps at 352; `Keep Private` / `Make Public` are fixed labels (§ Copywriting Rack card ⋯ menu). |

### E12 — Make public / In the Shop (Pro)

_Kinds: interactive-control._ The checkbox menu row in the Lock board grammar.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | `Menu.CheckboxItem` with `closeOnClick`: the tick moves at once and the server action saves; the caption's `· In the Shop` follows the saved state on the next render (§ I). |
| Error / failure | explicit | A blocked name on ticking opens `RenameDialog` with the refusal line; a failed save leaves the row as it was and the rack's status pill reads `Couldn't save — try again.` (the rack's `saveFailed` grammar, `rack-config.ts:60-107`) (§ I). |
| Long text | explicit | Two fixed labels, `Make public` ↔ `In the Shop`, with `GlobeIcon ml-auto size-4 text-surf-ink-muted`; the popup is `min-w-64` (§ I). |

### E13 — Save box Shop line

_Kinds: static-content, nav._ The one muted line with its How the Shop works link.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | The line is static markup under the field, present from the first paint for a signed-in non-Pro shaper saving a new board; it does not wait on anything (§ J). |
| Error / failure | explicit | The line has no action to fail; its link is a plain `Link` to `/privacy` (the anchor is Open item 7) (§ J, § L). |
| Overflow / truncation | explicit | Two lines at 296 (290.8 of 296 on the longer, measured) and at 352 in `text-xs text-surf-ink-muted`; the save box is `sm:max-w-sm` (§ Copywriting Save box). |
| Long text | explicit | Fixed copy: `Saved boards join the Community Board Shop. Private boards are a premium feature. How the Shop works` — the last four words the link, in the legal pages' `LINK` grammar (§ Copywriting Save box). |

### E14 — Blocked-name refusal

_Kinds: static-content._ The error line in the save box, the rename box and the Display name field.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | `Pick another name — this one can't be shown in the Shop.` is 311 dots at 12px: one line at 352, two at 296, in the existing error slot (`board-name-prompt.tsx:103`, `rename-dialog.tsx`) and under the Display name field (§ Copywriting). |
| Long text | explicit | One fixed sentence in every place it appears; the shaper's own name is never echoed back into the line (§ Copywriting Save box, App Default Settings). |

### E15 — Display name field

_Kinds: form, interactive-control._ The COMMUNITY group in App Default Settings with the Pro brand-name offer.

| Consideration | Tier | Resolution |
|---|---|---|
| Empty / no data | explicit | Empty by default and allowed empty: the help line says `Leave it empty and no name is shown.`; an empty field shows no credit anywhere (§ K, D-04). |
| Loading / in-flight | explicit | Commits on blur / Enter through the brand-field grammar (`your-brand-section.tsx:302-325`) with no Save button; the preference write queue retries (`lib/preference-handoff.ts`) and the field keeps the typed value meanwhile (§ K). |
| Error / failure | explicit | A blocked word is refused with `Pick another name — this one can't be shown in the Shop.` under the field (`text-sm text-destructive`); a failed save shows the brand section's status line grammar (`text-xs text-surf-warning-ink`) (§ K, § Copywriting App Default Settings). |
| Partial / incomplete | explicit | One field, so no partial form; the `Use my brand name` offer shows only when Pro, the brand name is set and the field is empty — any other combination hides it (§ K). |
| Long text | explicit | `maxLength={32}`: `Shaped by ` + 32 W's is 422.8 at 14/400 — two lines in the preview at 352, one at 760; longer input is cut by the field (§ K). |

### E16 — Rack caption marks

_Kinds: static-content._ In the Shop, Hidden from the Shop and Started from lines on a rack card.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | `Last touched Oct 4, 2026 · Hidden from the Shop` is 260.8 at 12/400 — one line in the hover caption's 272 (measured); `Started from {name}` rides on that same line (D-24, 2026-12-11), truncating with an ellipsis, so the caption stays 117.6 dots (measured by the research) and the pinned 118/306 budgets do not move (§ F). |
| Long text | explicit | `· In the Shop` and `· Hidden from the Shop` are fixed suffixes on the `Last touched` line; `Started from {name}` truncates with an ellipsis in the caption's width (§ F). |

### E17 — Sign in to rate

_Kinds: nav, interactive-control._ The eyebrow link under the stars opening SignInDialog from inside the preview.

| Consideration | Tier | Resolution |
|---|---|---|
| Loading / in-flight | explicit | The link opens `SignInDialog` over the preview (Base UI dialogs nest); Clerk's card loads inside it as everywhere else; on sign-in the dialog closes itself and the stars become pressable with no reload (§ E, § What triggers what). |
| Error / failure | explicit | Sign-in failures are Clerk's own, inside its card; the preview and the stars are untouched behind it (§ E). |
| Overflow / truncation | explicit | The eyebrow link sits last in the `flex-wrap` rating row and drops to its own line on a narrow phone; the nested dialog is `sm:max-w-md` with `max-h-[calc(100vh-4rem)] overflow-y-auto` (`sign-in-dialog.tsx:59-78`) (§ E Row). |
| Long text | explicit | Fixed label `Sign in to rate`; the dialog's title becomes `Sign in to rate boards` through the title prop of Open item 4 (§ Copywriting Rating states). |

### E18 — Empty and error lines

_Kinds: static-content._ The home section and /shop with nothing to show or a failed read.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | Each line is one `<p>` at 12/400 muted in the grid's place; the empty line wraps to two lines at 328 and one at ≥ 480; the error line is shorter (§ Copywriting Home section, View all). |
| Long text | explicit | Two fixed sentences, shared by the home section and `/shop`: `Nothing on the racks yet — the first boards shapers share will stand here.` and `The Shop couldn't be reached just now — try again in a moment.` (§ Copywriting template rows). |

### E19 — Legal amendments

_Kinds: static-content._ The rewritten Your designs paragraph and terms §5.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | Markdown paragraphs rendered by `legal-document.tsx:25-36` (`mt-3 text-sm leading-relaxed … whitespace-pre-line`) in the `max-w-xl` column; no new `##` heading and the privacy table keeps six rows, so `legal-pages.spec.ts:47-68` holds (§ L). |
| Long text | explicit | The two replacement paragraphs are given verbatim in § L (privacy `**Your designs.**`, terms `**Public and private boards.**`), wrapping as running text; the planner confirms the D-05 lapse wording before they land (Open item 10). |

### E20 — Settings menu subtitle

_Kinds: static-content._ The gear menu's second line gaining `name`.

| Consideration | Tier | Resolution |
|---|---|---|
| Overflow / truncation | explicit | `Units, theme, defaults, fit, name, brand` is 186.5 dots at 11/400 in the row's 202 (the current line is 192.1; with `tips` kept it would be 209.7 and wrap) — one line (§ Copywriting App Default Settings, discretion 12). |
| Long text | explicit | Fixed copy on the `AppSettingsMenuItem`'s second line (`settings-menu.tsx:93`); nothing typed reaches it (§ Copywriting). |

---

## Already done — read this before planning

- **The home page's order is** rack → h1 `Shape a New Board` → preset grid → `Open a board file…` → footer (`components/setup/setup-screen.tsx:160-190`). CONTEXT's "under Start a Board" means after `<OpenBoardFile>` (`:182`), before the footer wrapper (`:188-190`). There is no heading reading "Start a Board".
- **Two width boxes exist:** `data-setup-content` at `max-w-[100rem]` with `px-8 max-shell:px-4` (`:156-158`) and, inside it, `data-setup-column` at `max-w-[60rem]` (`:166`). Ten cards cannot fit the 60rem column (960 dots less gutters: six at most, § A). The rack already steps outside the column (`board-rack.tsx:454-462`).
- **The home is a Server Component** that renders `<SetupScreen models={[]} />` straight away for a signed-out visitor and streams the rack behind `<Suspense>` for a signed-in one (`app/page.tsx:31-42`). The Shop's public read is a second boundary, for everyone.
- **The TEMPLATE tile art already draws a board lying nose-left as one path** with `vectorEffect="non-scaling-stroke"` at stroke 1.4 (`screen-tiles.ts:106-115`, `screen-tiles.tsx:136-144`). Wings, swallow and diamond tails and a round nose all come through `OutlineGeometry.points`, the same points TEMPLATE draws (`screen-tiles.ts:88-98`).
- **The .brd preview's top view** (`brd-preview-dialog.tsx:195-204`) is the grammar for the preview's TOP VIEW: polygon `fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1}`, stringer `var(--outline-station-line)` with `var(--outline-stringer-dash)`.
- **The side view and the board from below exist as pure geometry + one component each** (`bottom-side-view.tsx`, `bottom-top-view.tsx`); both read `useDesign()` today. The preview needs them fed a board that is not the open design (§ Open items 3).
- **`formatLengthByWidth`** (`summary-line.ts:72-75`) is already the two-number composer the card needs — no new dims composer.
- **`ReplaceBoardDialog` already has three modes** with one description template (`replace-board-dialog.tsx:29-59`); a fourth is three strings.
- **`applyBoardFile`** (`design-store.tsx:1037-1047`) already opens a snapshot as a new unsaved board (`modelId: null, locked: false, boardStarted: true, dirty: true`) — Open as a Copy is that call with the Shop's snapshot.
- **The ⋯ menu's row order is pinned** by `e2e/board-rack-phone.spec.ts:852-860` (`["Rename","Duplicate",RACK_COPY.saveAsFile,"Delete"]` menuitems, `["Lock board"]` menuitemcheckbox) and `e2e/board-file.spec.ts:88-94`; a new row changes those lists (§ R).
- **Privacy and terms already promise public designs** on a "free account" (`content/legal/privacy.md:16`, `terms.md:33-35`) — in words that are not true of the Shop as built. § L is an amendment, not a new section.
- **No founder/admin concept exists in code**; premium is `isPremiumClaims` reading Clerk public metadata `{"plan":"pro"}` (`lib/premium.ts:13-21`), and the client sees only `BrandHandoff` `locked | unreadable | premium` (`lib/brand-preference.ts:213`).
- **`models` has no visibility, ratings or display-name columns** (`lib/db/schema.ts:78-92`); `user_preferences` is upserted by server actions (`app/actions/units.ts:30-42`).
- **Base UI dialogs nest** (`DialogPopup.d.ts:46-52` `nested`, `nestedDialogOpen`; `data-nested` attribute) — a `SignInDialog` and the Report confirm can open over the preview.
- **`@base-ui/react` ships `radio-group`, `switch`, `toast`, `tooltip`** but the app wraps none of them; the stars are hand-built (§ E).

---

## Interaction & Layout

### What draws the eye first

| Surface | First | Then |
|---------|-------|------|
| Home section | the row of small boards (foam fill + ink edge, twenty of them) | the heading, then `VIEW ALL` |
| `/shop` | the grid of boards | the h1, then the page turner |
| Preview | the TOP VIEW — full width, the biggest shape on screen | the name above it, the stars, then the side and bottom views as the shaper scrolls |
| Rating row | the five stars (ink), the average beside them | the shaper's own stars turn accent when they act |

### What triggers what

| The shaper does | What happens |
|-----------------|--------------|
| Taps a Shop card (home or `/shop`) | The preview opens; focus lands on `Close`; the top view is drawn at once from the card's own outline; the side and bottom views fill when the full design arrives |
| Taps `VIEW ALL` | `/shop?page=1` (plain `Link`) |
| Taps `Home` on `/shop` | `/` — always, never `router.back()` |
| Taps `Next` / `Previous` | `/shop?page=n±1`; the page's scroller remounts at the top |
| Taps a star (signed in, not own board) | Their stars turn accent at once (optimistic), the line reads `Your rating n`, the save goes out; on failure the stars fall back and the status line says so |
| Taps `Sign in to rate` | `SignInDialog` opens over the preview; on sign-in it closes and the stars become pressable |
| Taps `Open as a Copy` | If a board is in progress and dirty: `ReplaceBoardDialog` mode `open-copy`; else `applyBoardFile(snapshot)` with `startedFrom` set, the preview closes, the TEMPLATE page opens as `Open a board file…` does (`setup-screen.tsx:103-124`) |
| Taps `Report Board` | The small confirm; `Send Report` posts; the footer status line reads `Thanks — we'll have a look.`; `Report Board` is `disabled` |
| Taps `Hide from the Shop` (founder) | `AlertDialog`; `Hide Board` hides; the preview closes |
| Opens a rack card's ⋯ (not Pro, old private board) | `Make public…` row; confirm; the caption gains `· In the Shop` |
| Opens ⋯ (Pro) | `Make public` checkbox row toggles both ways; the caption follows |
| Saves a new board (not Pro) with a blocked word | The save box refuses, the error slot reads the refusal line, the field keeps focus |
| Types a Display name | Saved on blur / Enter (the brand-field grammar, `your-brand-section.tsx:302-325`); a blocked word is refused the same way |

### A. The home page's Shop section

**Placement.** A new `<section aria-labelledby>` as a sibling **after** `data-setup-column` (`setup-screen.tsx:166`) and before the footer wrapper (`:188`), inside `data-setup-content`'s 100rem box (`:156-158`), spaced `mt-12 max-shell:mt-8` — the rack's own gap (`board-rack.tsx:438`). It takes the box's full inner width: 1536 dots at ≥ 1600, the window less 64 (≥ 820) or less 32 (< 820) below that. **Why not the 60rem column** (one line): at 960 less gutters the grid holds six 142-dot cards a row, so twenty cards stand four rows deep and "up to ten a row" is impossible. ★ (Claude's discretion — founder may overrule: the alternative is the column with six a row.)

**Heading row** — the rack's own grammar (`board-rack.tsx:465-479`): `flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2`; h2 `text-xl max-shell:text-base leading-[1.2] font-display text-surf-ink uppercase tracking-architectural font-bold` reading `Community Board Shop` (324.1 at 20/700 tracked; 259.3 at 16/700 — fits 328 on a 360 phone); right slot: the `VIEW ALL` link in the `Start Shaping` eyebrow string (`preset-card.tsx:82-84`) plus `focus-ring-accent rounded-sm coarse:min-h-11 inline-flex items-center gap-1` and `ArrowRightIcon className="size-4" aria-hidden` (71.3 + 16 + 4 ≈ 92 dots). Under the row: the kicker, `mt-1 text-xs leading-[1.4] text-surf-ink-muted`. The link is shown only when the Shop holds more than the twenty drawn (the query asks for 21, or a count) — a `VIEW ALL` over five boards says nothing. (Claude's discretion.)

**Grid (≥ 820 dots, `shell:`).** `mt-6 grid gap-3 grid-cols-[repeat(auto-fill,minmax(142px,1fr))]`. Measured columns (box inner width → columns × card width): 820 → 4 × 183; 1024 → 6 × 152; 1280 → 7 × 165; 1440 → 9 × 143; 1600 → **10 × 142.8**; 1920 → 10 × 142.8 (the box caps at 1600). Twenty cards: two rows at ≥ 1600, three at 1280 (7 + 7 + 6), five at 820. The auto-fill leaves the last row short on the right; the shelf is left-aligned like the preset grid.

**Phone (< 820, `max-shell:`).** One row, scrolled sideways: the swipe rack's scroller classes borrowed whole and nothing else (`swipe-rack.tsx:1156-1162`): `relative overflow-x-auto overflow-y-hidden overscroll-x-contain select-none [scroll-snap-type:x_mandatory] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`, bled to the screen's edges with the outer `-mx-4` (`:1120`) and padded back `px-4` on the row so the first card lines up with the heading; `scroll-snap-align: start` on each card; `touchAction: "pan-x pan-y"`. No drag-to-turn, no `onTurn`, no `role="group"` beyond the list's own. Cards are a **fixed 142 dots** wide (`w-[142px] shrink-0`) — the same card a 1600 computer draws — with `gap-3`: on a 360 phone 16 + 142 + 12 + 142 = 312, so two cards and 48 dots of a third show (2.3 cards); on 320, 2.1; on 430, 2.8. More than "a card and a half" because the card is small; the peeking third card is what says "swipe". ★ (Claude's discretion: the alternative is a wider 213-dot card showing one and a half.)

**Why width, not pointer.** D-16 says "upright phone" — a width — so the row-versus-grid switch is `max-shell:`/`shell:`, the layout switch, and reads the window's width alone, whereas the rack picks hover-versus-swipe by pointer (`useCoarsePointer`, `board-rack.tsx:484`). A sideways phone at 844 dots gets the grid, as it gets the desktop shell. One sentence, no third rule.

**States.**

| State | What shows |
|-------|------------|
| Empty (day one) | heading, kicker, then the empty line in the grid's place — no `VIEW ALL` |
| Loading (`<Suspense fallback={null}>`) | the section is **absent**; it sits below everything else so nothing above moves, and a section appearing at the page's foot is not a layout shift anyone is reading through. The alternative — heading alone, then cards — was weighed and rejected: a heading over nothing for a second looks like the empty state and then changes its mind. (Claude's discretion.) |
| Error | heading, kicker, `The Shop couldn't be reached just now — try again in a moment.`; `console.error` on the server |
| Fewer than 20 | that many cards, one row or grid, no filler, no `VIEW ALL` |
| 20 of more | twenty cards and `VIEW ALL` |

### B. The small card

**Layout: the board lies across the top; the words stack under it.** CONTEXT D-14/D-15 say "beside name". Measured against the founder's own phone figure (three a row at 390 → a 111-dot card, 95 inside), "beside" leaves 47 dots for words once a 40-dot standing board and gaps are paid — nothing fits. So the board lies **above** the name, nose left, the ☰ TEMPLATE tile's pose (`screen-tiles.ts:104-115` `"lying"`), and one card serves every width. ★ (Claude's discretion — founder may overrule; the alternative is a standing board beside the words, which forces two a row on every phone.)

**Box.** `<button type="button">` with the preset card's string, padding and gap tightened: `flex w-full flex-col gap-1 rounded-lg border border-transparent bg-surf-canvas p-2 text-left outline-none transition-colors hover:border-surf-accent-ink hover:ring-2 hover:ring-surf-accent-ink focus-visible:border-surf-accent-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink` (`preset-card.tsx:70-77` with `gap-2 rounded-xl p-3` → `gap-1 rounded-lg p-2`). Single surface, no sand frame stack: at 111–183 dots the preset card's three nested frames (`card-thumbnail.tsx:85-87`) would be more border than board. Height: 8 + 36 + 4 + 19 + 4 + 15.4 + 4 + 15.4 + 4 + 15.4 + 8 ≈ **134 dots**, every card the same (the art box is fixed; the name truncates). 44-dot touch minimum exceeded.

**Art box.** `<svg aria-hidden className="block h-9 w-full" viewBox={art.viewBox} preserveAspectRatio="xMidYMid meet">` with one `<path d={art.board} fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />` — `outlineTileArt(geometry, "lying")` (`screen-tiles.ts:106`) or, from the public read path's stored points, the same `polylinePath`. No stringer (1.65 contrast and 30 dots tall: noise). Wings, swallow, diamond, round nose: all in the points. A 6'0" × 19 1/4" board at 142 wide draws 38 tall → meets at 36 (134 wide); a 12' × 31" draws 30 tall at full width; a 5'6" × 22" meets at 108 wide.

**Text column** — `min-w-0`, four lines, each `truncate`: name (13/600, § Typography), `formatLengthByWidth` (11/600 muted), `formatLitres` (11/600 muted), rating (11/600 **ink** — `text-surf-ink`, the glyph and number; `☆ Not rated` in muted). No display name on the card (the preview carries it; a 95-dot column cannot). (Claude's discretion.)

**Separator.** The card's `×` between length and width is `formatLengthByWidth`'s own; the preview's dims line is `formatSummaryLine`'s `·`/`×`. They are one family already — the rack card and the preset card use both today (`card-metadata-line.tsx`, `screen-tiles.ts` TEMPLATE tile line).

**Unrated.** `☆ Not rated` (62 at 11/700). Alternatives weighed: `No ratings yet` (73.4, loses the glyph column), `☆ —` (reads as a bug), five outlined stars (60, no words). ★

**Accessibility.** `aria-label` = the four lines joined by `, `; the visible lines `aria-hidden`. `data-shop-card`. Never contains `Start Shaping`.

### C. The View all page

**Route `/shop`.** Short, the founder's own word, and a URL a shaper can say aloud. Not `/community` (vaguer, and the heading already carries the word) and not `/boards` (that is what the rack means — your boards). ★

**Page.** `app/shop/page.tsx`, a Server Component, public (no `auth()` gate), `searchParams.page` parsed: not a whole number ≥ 1 → page 1; past the last → `redirect` to the last. `<main data-shop-page className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">` (the contact page's scroller, `app/contact/page.tsx:33`) > `mx-auto max-w-[100rem] px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6 max-shell:pb-8 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-8` (`setup-screen.tsx:156-158`'s string). Then the footer in `PAGE_FOOTER_FRAME` as Contact has it.

**Back.** No non-design page has one; `StepNav` returns null off the eight screens (`step-nav.tsx:38-39`). So: one `Link href="/"` above the h1, `mb-6`, in `StepNav`'s Back string — `cn(buttonVariants({ variant: "outline" }), "inline-flex coarse:min-h-11")` with `<ArrowLeftIcon aria-hidden />` and the word `Home` (`aria-label="Back to the home page"`). Always `/`, never history. The top bar's wordmark also goes home; this one is the page's own.

**h1** — the home's string (`setup-screen.tsx:170-172`) reading `Community Board Shop`; under it the one `text-sm` line.

**Grid** — the same grid as the home section with the phone's rule changed from a swipe row to a grid: `mt-6 max-shell:mt-4 grid gap-3 grid-cols-[repeat(auto-fill,minmax(108px,1fr))] shell:grid-cols-[repeat(auto-fill,minmax(142px,1fr))]`. Measured columns: 320 → 2 × 138; 360 → 2 × 164; 390 → **3 × 111**; 430 → 3 × 125; 768 → 6 × 113; 820 → 4 × 183; 1024 → 6 × 152; 1280 → 7 × 165; 1440 → 9 × 143; 1600 and 1920 → **10 × 142.8**. That is the founder's "3 a row on phone (2 narrowest), up to 10 on a computer" exactly; the 820 line is the layout switch and the 108/142 minimums are the only numbers.

**Fifty a page.** Server-rendered from `?page=n`; the page turner is three elements in `<nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-3">`: `Previous` and `Next` as outline `Link`s (`buttonVariants({ variant: "outline" })`, `coarse:min-h-11`, `ArrowLeftIcon`/`ArrowRightIcon`), the words `Page 2 of 7` between in `text-xs font-semibold text-surf-ink-muted` (`aria-current="page"` on nothing — the words are plain). At the first or last page the dead end renders as a `<span>` in the same string with `aria-disabled="true"` and `opacity-50 pointer-events-none` — Phase 20's dimmed `aria-disabled` idiom for a control that is not a `<button>` (`20-UI-SPEC.md:70, :297`). Scroll-to-top costs nothing: the page's `main` is its own scroller and navigation remounts it. One page only → no turner.

**States**: as § Copywriting. `/shop` with the Shop empty shows the h1 and the empty line; an error shows the error line.

### D. The preview

**Skeleton.** `DialogContent className={cn(LARGE_DIALOG_CLASS, FULL_SCREEN_CLASS)}` with `showCloseButton={false}`, `initialFocus` on the `Close` button (`data-shop-preview-close`), `finalFocus` back to the card (`brd-fit-dialog.tsx:66-81`'s props). Column `flex min-h-0 flex-1 flex-col` (`:133`):

1. **Header band** `cn("flex-none border-b border-surf-line-faint", BAND_PAD)`: `DialogTitle` in the title string (`:137`) reading `COMMUNITY BOARD SHOP`; beneath it the name `text-[20px] leading-[1.2] font-semibold text-surf-ink line-clamp-2`; `Shaped by {name}` (12 muted, when set); `Started from {name}` (12 muted, when a copy); `DialogDescription` = the dims line (12 muted). Accessible title: `aria-labelledby` the `DialogTitle` plus the name — simplest: `DialogTitle` renders `<span className="sr-only">{name} — </span>COMMUNITY BOARD SHOP` so the dialog is announced by the board's name first.
2. **Body** `cn("min-h-0 flex-1 overflow-y-auto", BAND_PAD)` > `mx-auto flex w-full max-w-[760px] flex-col gap-3 [@media(max-height:500px)]:max-w-[560px]` (`:142-143`): the rating row; the one sentence; `TOP VIEW` caption + drawing; `SIDE VIEW · 2× HEIGHT` + drawing; `BOTTOM · …` + drawing.
3. **Footer** `cn("flex flex-none flex-col gap-1 border-t border-surf-line-faint", BAND_PAD)` (`:303`): status line slot (`role="status" aria-live="polite" text-xs`), then `flex flex-wrap items-center justify-end gap-2`: `Report Board` ghost with `mr-auto` (`brd-preview-dialog.tsx:343-352`'s Cancel slot), `Hide from the Shop` ghost warning (founder), `Close` as `DialogClose render={<Button variant="outline" />}`, `Open as a Copy` `cn(FOOTER_BUTTON_CLASS, PRIMARY_CLASS)`. All `data-lock-exempt`.

**Above the fold:** header (≈ 120 dots with the credit), rating row (44), sentence (21), caption (18) and the top view (203 at 760) ≈ 406 — inside an 800-tall window's dialog (`inset-8` → 736) with room; on a 390 × 844 phone (full screen, 366 wide inside `px-3`) the whole dialog — header ≈ 150, rating 44, sentence 42 (two lines), three captioned drawings 98 + 82 + 98 + 54 + 24 gaps, footer 68 — totals ≈ 560 and fits without scrolling. These heights are from aspect (6'0" × 19 1/4": 203 at 760, 98 at 366; a side view at ×2 with a 145 mm rise: 120 + 24 room at 760, 58 + 24 at 366), not rendered.

**Drawing 1 — TOP VIEW**, full column width, nose left, the .brd preview's polygon and stringer dash (`brd-preview-dialog.tsx:195-204`), plus the fins as the fit preview draws them — short lines from `computeFinPlacement` (`lib/geometry/fins.ts:1665`) in `var(--outline-ink)` at `strokeWidth 2.5`, not the fit preview's accent ink — the Shop's accent is reserved (§ Color), and the fit preview's accent-ink fins are an "ours versus theirs" mark that has no meaning here. The fins are drawn: a board without its fins reads as a blank. Height = width × width/length of the board.

**Drawing 2 — SIDE VIEW · 2× HEIGHT.** `sideProfileLines(resolved, board, profile)` (`side-profile.ts:85`) framed by `sideViewFrame(lines, { kDots, length }, box, 2)` (`bottom-side-view.ts:160-191`) and drawn as `bottom-side-view.tsx:101-109` draws: the board path `fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1 * frame.px}`, the rail's bottom dashed with `railLineProps(frame.px)` (`side-profile-key.tsx:17-23`) when it parts from the stringer's. Fixed ×2, no Height picker: the preview is for looking, not measuring, and ×2 is the factor at which a shortboard's rocker reads as a curve and a longboard's still fits (`sideViewFrame` fits the factor down when the box is short, `:173`). Caption `SIDE VIEW · 2× HEIGHT` (143.5 at 10/700 tracked). ★ (Claude's discretion — the alternative is BOTTOM's picker.)

**Drawing 3 — BOTTOM · {line}**: the board from below in BOTTOM's VIEWER grammar — `topViewFrame`/`topViewMap` (`bottom-draw.ts:433-454`) with the board path, the shade bands at `SHADE_OPACITY` 0.04 in `var(--outline-bottom-shade)`, the contour lines in `var(--outline-station-line)`, the pencil lines in `var(--outline-pencil-line)`, the fins in `var(--outline-ink)` (not accent, as above) — no labels, no grab handle, no live section. **Not** three cross-sections: one picture of the whole bottom shows where the concaves start and end, which three slices cannot; and it shares the top view's scale so the two read as one board turned over. A flat bottom shows the plain outline under its caption `BOTTOM · ALL FLAT` — honest, and the caption says why nothing is drawn. ★ (Claude's discretion.)

**Data.** The card record carries the outline points, the summary, the rating and the copy count. On open the dialog **draws the top view at once** from the card's outline and fetches the full snapshot for the side and bottom views; their boxes are reserved at the aspect-worked heights with their captions in place, empty (no spinner, no words) until it lands — a half-second at most. Failure: the two boxes collapse and the status slot reads `Couldn't load the rest of this board — try again.` `Open as a Copy` is `disabled` until the snapshot is in hand (the fit dialog's `Preparing…` idiom without the word — the button simply waits).

### E. Stars

**Component.** One small hand-built `RatingStars`: `<div role="radiogroup" aria-label="Your rating">` holding five `<button type="button" role="radio" aria-checked aria-label="{n} star(s)">`, each a 20px ★/☆ glyph (`text-[20px] leading-none`) in a `coarse:size-11 size-8 inline-flex items-center justify-center rounded-sm focus-ring-accent` box. Roving `tabIndex` (checked one 0, others −1) and Left/Right/Up/Down moving the check — the WAI-ARIA radiogroup pattern, one `onKeyDown`. No half stars. (`@base-ui/react/radio-group` exists in the package and would do the same; a wrapper would be a new `components/ui` file for one use — the planner may choose it, § Open items 9.)

**Colours.** Average stars (the glyph in the `★ 4.8 (40)` line): `text-surf-ink`. The shaper's own filled stars: `text-surf-accent-ink`; empty: `text-surf-ink-muted` ☆ (6.28+ on panel). Hover preview (fine pointer only, `[@media(hover:hover)]`): the hovered star and those before it in accent-ink, restored on leave. Not pressable (signed out, own board): glyphs in `text-surf-ink-muted`, `aria-disabled="true"`, `pointer-events-none`.

**Row.** `flex flex-wrap items-center gap-x-3 gap-y-1`: the radiogroup, then `<p className="text-xs font-semibold text-surf-ink">{formatRatingLine(average, count)}</p>` followed by the muted suffix (`· Rate this board` / `· Your rating 4` / `· Your board`) in `font-normal text-surf-ink-muted`, then (signed out) the `Sign in to rate` eyebrow link. Status line for a failed save: the footer slot.

**Behaviour.** Optimistic: the check moves at once; the server action saves `{ boardId, stars }`; failure restores and writes the status line. Changeable any time, no confirm. Keyboard via radio semantics; Tab enters the group once.

### F. Open as a Copy

Case `Open as a Copy` — the three footer buttons today are Title Case (`Open as a Board`, `Save .brd File`, `Print Order Form`). Runs `applyBoardFile(snapshot)` through the setup screen's `ReplaceBoardDialog` guard (`setup-screen.tsx:103-124, 191-196`) with mode `open-copy`. Signed-out shapers open a copy too (D-13) — the copy lives in the browser as any unsaved board. The copy's name is the original's, unchanged — `Copy of` (`lib/account/import-designs.ts:80-82`) is for a shaper's own duplicate; a Shop copy is a new board that happens to start from someone's. ★

**`Started from {name}`.** Stored with the copy (`startedFrom: { modelId, name }` beside, not inside, the design snapshot — a fact about the record, as `locked` is, `schema.ts:87-90`), shown as one muted line on the copy's rack card after `Last touched` (`rack-caption.tsx:130-132` string, `mt-1 text-xs leading-[1.4] text-surf-ink-muted truncate`) and in the preview header if the copy is itself public. **Amended 2026-12-11 (D-24):** the line rides on the `Last touched` line instead — `Last touched Oct 4, 2026 · Started from Fish`, one truncating line — so the swipe rack's 118 caption budget and the 306 phone-chrome guard do not move; the preview header keeps `Started from {name}` as its own line; a hidden original's name is blanked from the copies (D-27). Plain text, not a link: the original may since be hidden or deleted, and the memory stays either way. The line costs one 12/1.4 row (16.8 dots): the swipe rack's caption budget is `118` inside `--rack-swipe-h` (`globals.css:212-222`) and the 306 phone-chrome figure is pinned by `e2e/board-rack-phone.spec.ts:190-215` — § Open items 8 carries the number. The original's record counts its copies (D-12) — a number the Shop holds for later; nothing in this phase shows it.

### G. Report

Signed in only. `Report Board` ghost button → the small default `Dialog` (`board-name-prompt.tsx:79`'s `border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-sm`) with the title, two-line body and `Cancel` / `Send Report`. The server action sends one email to support@ through the Contact form's Resend call (`CLAUDE.md` § Stack): board id and name, reporter's Clerk user id, the time; nothing else, no typed message. Limited like Contact (5 an hour per account); over the limit the footer status reads the `You've sent a few reports already…` line. Success: `Thanks — we'll have a look.` in the footer status slot and `Report Board` `disabled` for this board for the session. The shaper is told only that: no promise of an outcome.

### H. Hide

Founder only; the gate is server-decided and arrives as one boolean on the page (§ Open items 1). Ghost button in `text-surf-warning-ink` — the Delete row's ink (`rack-card-menu.tsx:145-147`), the house's one destructive ghost — not outline, which would make it the footer's loudest shape. `AlertDialog` with the name; `Hide Board` is `variant="destructive"`. After: the board is hidden and private; the owner's caption reads `· Hidden from the Shop`; their ⋯ menu shows no Make public row. ★ (ghost warning versus outline.)

### I. Make public on the rack

Rows in the order Rename · Duplicate · Save board as file… · **Make public** · Lock board · Delete — the new row above the checkbox rows' separator-less run, with the Lock grammar: `Menu.CheckboxItem` (Pro) or `Menu.Item` (not Pro, old private board) in `ROW_CLASS` (`rack-card-menu.tsx:36-37`) with `GlobeIcon ml-auto size-4 text-surf-ink-muted` (lucide `Globe`; no icon conflict in the app). Labels: Pro `Make public` ↔ `In the Shop` (checked); not-Pro `Make public…` (the ellipsis says a box follows, as `Save board as file…` does). Not-Pro public board and any hidden board: no row — the caption carries the state. The blocked-word check runs on the server too; a refused Make public opens `RenameDialog` with the refusal line in its error slot and the field selected (`rename-dialog.tsx` `onFocus select()`).

### J. The save box

One line under the name field, `mt-1 text-xs text-surf-ink-muted`, only for a signed-in non-Pro shaper saving a **new** board (a rename of a public board already says `In the Shop` on its card). Two lines at 296 and 352 (measured). Pro: no line. Signed out: unchanged (`SignInDialog`). `Save` unchanged. The line's noun for the plan: none — it names what Pro adds (`Private boards are a premium feature.`), the house's own form. ★

### K. Display name

A `COMMUNITY` group (`GROUP_LABEL_CLASS`) placed after the fit groups' hairline (`app-settings-dialog.tsx:367`) and before `<YourBrand>` (`:369-373`) — the two account-ish groups together at the foot. Field in the brand-field grammar (`your-brand-section.tsx:302-325`): `label.flex.flex-col.gap-1` > `BLOCK_LABEL_CLASS` `Display name` > `<Input maxLength={32} autoComplete="nickname" autoCapitalize="words" data-display-name-field>` committing on blur and Enter; the help line under it. Max 32: `Shaped by ` + 32 W's is 422.8 at 14/400 — two lines in the preview at 352, one at 760; a longer name would push the header to three. Blocked words refused with the refusal line. Pro offer: `Use my brand name` text button (`text-[11px] font-bold text-surf-accent-ink`) under the field when Pro, the brand's name is set and the field is empty — one tap copies it. Saved as a `user_preferences` upsert (`app/actions/units.ts:30-42`'s shape). The phone's ☰ opens the same dialog. ★ (placement; the alternative is a group after UNITS.)

**Amended 2026-12-12 (D-36, D-38, D-39, D-40, D-04): the display name dialog, the unique name, never empty, the reserved name**

Under D-36, every signed-in shaper has a display name. Under D-38, no two accounts share one. Under D-39, nothing new is stored: a null `display_name` means not chosen yet. Under D-40, "Shaper Assistant" is the founder's alone. Plan 21-11 builds this. The rows above stand as written except where this note says otherwise.

- **The dialog.** `components/community/display-name-dialog.tsx`, mounted once in `app/layout.tsx` as a sibling of `<SiteNav />` under `CommunityProvider` — never inside a menu or another dialog (a `Menu.Popup` takes its keys).
  - **When it opens.** On any page, when the community hand-off says signed in, read cleanly (`nameRead`) and no name stored. Never from the browser's own sign-in state, because Clerk's refresh after sign-in lands a moment later; never on a failed read; never for a signed-out visitor.
  - **It cannot be dismissed.** The house `Dialog`, held open by `open`, with `disablePointerDismissal` and `showCloseButton={false}`: Escape and a tap outside do nothing, and it closes when a name is saved.
  - **Contents, in order:**
    - `DialogTitle` `Pick a display name`;
    - `DialogDescription` `Every shaper in the Community Board Shop has one. It's shown with your public boards, and you can change it any time in App Default Settings.`;
    - the field in § K's grammar (`BLOCK_LABEL_CLASS` `Display name` > `<Input maxLength={32} autoComplete="nickname" autoCapitalize="words">`). A Pro whose brand has a name finds it already in the box. No help line under the field: the description carries it;
    - one error slot under the field: refusals in `text-sm text-destructive`, the failed save (`Couldn't save — try again.`) in `text-xs text-surf-warning-ink`;
    - `DialogFooter` with one button, `Save`, in the primary colour (`border-surf-on-accent bg-surf-accent text-surf-on-accent`, as `make-public-dialog.tsx`), off while the box holds nothing but spaces. Enter in the box is Save.
  - **Nothing else.** No Cancel, no ×, no Stay Anonymous.
- **The unique name (D-38).** Names are compared with case folded and runs of spaces collapsed, so `Salt Line`, `salt line` and `Salt  Line` are one. The unique index `user_preferences_display_name_key_idx` (migration 0018, no column) enforces this. The refusal, in the dialog and in Settings: `That name is taken — pick another.` It names nobody. A shaper's own name in new capitals is never taken for them.
- **The reserved name (D-40).** A name whose key, with spaces, dots, hyphens and underscores removed, contains `shaperassistant` is refused with `That name is reserved.` The one exception is an account whose primary, verified sign-in email is at exactly `shaperassistant.com`. The check is made on the server and the email is never shown.
- **Never empty (D-36).** Settings keep § K's box. Clearing it and leaving it (blur or Enter) is refused under the box with `Every shaper in the Shop has a display name — this can't be left empty.`; the stored name stays. `Use my brand name` now reads the box: it shows when a Pro with a brand name empties the box, since the stored name is never empty again.
- **The help line.** § Copywriting's App Default Settings help row reads `Shown with your public boards.` from 21-11 on. Its second sentence (`Leave it empty and no name is shown.`) stopped being true under D-36.
- **D-04 amended.** Every board in the Shop shows its maker's chosen name. The preview's `Shaped by {name}` line (§ D) keeps its no-name branch for a board whose maker has not been asked yet.
- **§ L's privacy sentence.** The last sentence of § L's `**Your designs.**` quote calls a display name optional, which stopped being true under D-36 and the D-04 amendment. 21-11's Task 4 replaces it with `Every shaper picks a display name, and yours is the one name shown with your public boards — your account name and email are never shown.`, in § L's quote and on the Privacy page in one commit, because `lib/legal/shop-paragraphs.test.ts` holds the page to § L word for word. Until that commit, § L's quote stands as 21-06 installed it.
- **Hooks.** In the dialog: `data-display-name-dialog` (the popup), `data-display-name-dialog-field`, `data-display-name-dialog-error` (with `data-reason`: `blocked-name | taken | empty | reserved | failed`) and `data-display-name-dialog-save`. In Settings, § K's `data-display-name-error` gains `data-reason` (`blocked-name | taken | empty | reserved`).
- **Copy.** `SHOP_COPY.displayNameChoice` holds `dialogTitle`, `dialogLead`, `taken`, `empty`, `reserved` and `save`. `settings.help` is the one existing string that changes.

### L. Privacy and terms — amendments

A new `##` heading breaks `e2e/legal-pages.spec.ts:50-51` (level-2 headings asserted exactly); a paragraph does not. The renderer emits no heading ids (`legal-document.tsx:43-92`) — the save box links to `/privacy` until § Open items 7 is settled. The table stays six rows (`:52-56`).

**`content/legal/privacy.md:16`** — replace the `**Your designs.**` paragraph with:

> **Your designs.** The boards you design — dimensions, rocker, bottom, blank choices, names and notes — are stored so you can come back to them. Boards you saved before the Community Board Shop opened stay private unless you choose Make public on one, and that choice can't be undone except by deleting the board. New boards you save join the Shop, where anyone using the Service can see them, rate them and open a copy; on a paid plan a board is private by default and can be made public or private at any time. Your email address and account are never shown. Ratings you give are tied to your account and never shown with your name. A copy another shaper opens remembers which board it started from, by name, even if yours is later hidden or deleted. We may hide a board from the Shop at any time. Every shaper picks a display name, and yours is the one name shown with your public boards — your account name and email are never shown.

Placed where `:16` stands, before `**Your brand.**` (`:18`, which begins "If you add a logo and business contact details for your order forms — a company or shaper name, phone number, address, and email or website — we store them on your account…").

**`content/legal/terms.md:29-37`** — keep `## 5. Your designs` and `**You own them.**` (`:31`); replace `:33` and `:35` with:

> **Public and private boards.** Boards saved before the Community Board Shop opened are private unless you make one public, which can't be undone except by deleting it. New boards saved without a paid plan are public: anyone using the Service may view them, rate them and make their own copy, and by saving one you give them permission to. On a paid plan a board is private by default and can be made public or private at any time; if a paid plan ends, your boards stay as they are — the ones you made public stay public and your private ones stay private. Copies that others have already made stay with them even if you later hide, delete or make private the original. We may hide any board from the Shop. Names that can't be shown in the Shop are refused when you save.

Keep `:37` `**Don't save what you can't share.**` as it stands (still true). (The D-05 lapse rule as CONTEXT states it — the planner confirms the exact wording of "stay as they are" against D-05 before the amendment lands; § Open items 10.)

### M. Who sees what

| Surface | Signed out | Signed in, not Pro | Pro | Founder |
|---------|-----------|--------------------|-----|---------|
| Home section, `/shop`, cards | yes | yes | yes | yes |
| Preview: name, credit, dims, drawings, sentence | yes | yes | yes | yes |
| Stars | drawn, not pressable + `Sign in to rate` | pressable (not own board) | pressable (not own board) | pressable |
| `Open as a Copy` | yes (in browser) | yes | yes | yes |
| `Report Board` | no | yes | yes | yes |
| `Hide from the Shop` | no | no | no | yes |
| Save box Shop line | — (SignInDialog) | yes, new board | no | as their plan |
| ⋯ `Make public…` (one-way) | — | old private boards | — | as their plan |
| ⋯ `Make public` ↔ `In the Shop` | — | — | yes | as their plan |
| Caption `In the Shop` / `Hidden from the Shop` | — | yes | yes | yes |
| `Display name` field | — | yes | yes + `Use my brand name` | as their plan |

### N. Rule 2 and the numbers

Length and width through `formatLengthByWidth` (dims: feet-and-inches or cm to one decimal); the preview's four numbers through `formatSummaryLine` unchanged; litres `toFixed(1) L` in both systems. `★ 4.8` one decimal always; `(1,234)` en-US thousands. The weighted score orders the Shop and is **never shown**: `score = (v / (v + m)) · R + (m / (v + m)) · C`, m = 5, R the board's mean, v its count, C the Shop's mean over all ratings (3.5 when there are none); rated boards by score descending, then unrated boards newest first (D-09). Litres: `formatLitres(litres): string` in `units.ts` is proposed to replace the inline `toFixed(1)` + ` L` at `summary-line.ts:28`, `blank-reasons.ts:708`, `guide-volume.ts:127`, `order-form-words.ts:43`, `build-template-pdf.ts:866` (§ Open items 6).

### O. The three switches

| Question | Switch | Where | This phase |
|----------|--------|-------|-----------|
| Row or grid; 108 or 142 minimum card | width — `max-shell` `(width < 820px)` / `shell` `(width >= 820px)` (`globals.css:134-144`) | home section, `/shop` grid | nothing new |
| Star boxes, page turner, menu rows, card menu trigger at 44 | pointer — `coarse` (`globals.css:82`) | `coarse:size-11`, `coarse:min-h-11` | nothing new |
| Dialog edge to edge, bands tightened | height — `[@media(max-height:500px)]` inline inside `FULL_SCREEN_CLASS` and `BAND_PAD` | the preview | nothing new |

The 2-versus-3-column phone line is the grid's own arithmetic (108 + 12 against the width), not a media query. No new named variant.

### P. Accessibility

Card: one `<button>` with the four-line `aria-label`. Preview: `DialogTitle` names the board, `DialogDescription` the dims; focus starts on `Close`, returns to the card. Stars: `role="radiogroup"` / `role="radio"` / `aria-checked`, roving tab stop, arrows move, Enter/Space select. Status lines `role="status" aria-live="polite"`. Page turner: `<nav aria-label="Pages">`, `aria-label="Previous page"` / `"Next page"`, dead ends `aria-disabled`. Swipe row: Tab walks the cards in order (no arrow handling of our own). Shape, not colour: a rated star is ★ and an empty one ☆ regardless of ink; a public board says `In the Shop` in words.

### Q. States

| Surface | Empty | Loading | Error | Populated | Partial / overflow |
|---------|-------|---------|-------|-----------|--------------------|
| Home section | heading, kicker, empty line | absent | error line | row / grid | < 20: no `VIEW ALL`; a 60-char name truncates to one line; `(1,234)` fits (67.3 ≤ 95); a 12' board draws 30 tall; a 5'6" × 22" meets at 108 wide |
| `/shop` | h1 + empty line | server-rendered, none | error line | grid + turner | one page → no turner; past the end → redirect to last |
| Preview | — | top view at once; two empty captioned boxes | status line, `Open as a Copy` disabled | all three drawings | two-line name clamps; a 32-char credit wraps to two at 352; a flat bottom reads `BOTTOM · ALL FLAT` over the plain outline |
| Stars | `☆ Not rated` | — | status line, stars fall back | `★ 4.8 (40)` | zero / one / many: `(1)`, `(40)`, `(1,234)` |
| Rack caption | — | — | — | `· In the Shop` | hidden line is one row at 272 (260.8) |

### R. Browser-test seams

- A Shop card never contains `Start Shaping`, so `phone-home.spec.ts:438-443` (`toHaveCount(4)`) holds; the section stands **after** the preset grid in the DOM, so `.filter({ hasText: /Start Shaping|\d\.\d L/ }).first()` (`bottom-rail-roll.spec.ts:37-41`) still lands on a preset even though a Shop card's `29.5 L` matches the pattern.
- The section heading is neither `Board Rack` nor `Shape a New Board` (`board-rack.spec.ts:1041-1042`).
- `NAV_LINKS` stays eight (`site-nav.tsx:33-42`; `helpers/screens.ts:75-80`); `/shop` is not a design screen and never a tile.
- The ⋯ menu's pinned row lists (`board-rack-phone.spec.ts:852-860`, `board-file.spec.ts:88-94`) change by one row — the planner updates them in the same plan.
- Seed seam: a `/test-shop` page or a `SHOP_STAND_IN_COOKIE` like `brandStandIn` (`e2e/helpers/brand.ts:11-15`, `lib/rack-stand-in-server.ts`) so a test can see twenty boards, an empty Shop and an error without the database — § Open items 5.
- `legal-pages.spec.ts:47-68`: no new level-2 heading; the privacy table stays six rows.

### S. Nothing new unless it must be

Declared: two type roles (§ Typography); the lucide `Globe` icon for the Make public row; `ArrowRightIcon` already imported (`step-nav.tsx`). Not added: palette tokens, drafting tokens, variants, toasts, a Switch, a Pagination component.

---

## Where this contract reads CONTEXT one way of two

| CONTEXT | The two readings | This contract | Why |
|---------|------------------|---------------|-----|
| D-01 one-way Make public vs D-03 Pro private "either way" | Is one-way for everyone, or only for shapers without Pro? | One-way only without Pro; Pro toggles both ways (§ I) | D-03 is explicit for Pro; D-01's "cannot go back" is the no-private-option consequence of D-02 |
| D-14/D-15 "beside name" | Board beside the words, or above them? | Above (§ B) | Three a row on a 390 phone leaves 47 dots beside a standing board |
| D-14 "Length, Width, Volume" | One line or three? | Two lines: `L × W` and litres (§ B) | The one-line form does not fit 95 dots; thickness is not on the card (he did not name it) |
| D-16 "up to 10 a row" | The 60rem column or the 100rem box? | The box (§ A) | Six is the column's most |
| D-05 lapse | "stay as they are" | Written into § L as the founder's words read; the planner confirms (§ Open items 10) | — |
| D-11 stars "given here only" | Does the card show a pressable star? | No — the card's stars are text (§ B); rating happens in the preview | — |

## The pure functions this contract implies

| Function | Lives in | Does | Test |
|----------|----------|------|------|
| `formatRatingLine(average: number \| null, count: number): string` | `lib/shop/rating.ts` | `★ 4.8 (40)`, `★ 5.0 (1,234)` (en-US), `☆ Not rated` when `count === 0` | one decimal always; thousands; zero |
| `weightedRating(mean, count, shopMean, m = 5): number` and `orderForShop(boards, shopMean)` | `lib/shop/rating.ts` | the IMDb form; rated by score desc, unrated newest first | the formula at v = 0, v = m, v ≫ m; ties; the unrated tail |
| `formatLitres(litres: Litres): string` | `lib/geometry/units.ts` | `29.5 L` | both systems identical (§ Open items 6) |
| `shopCardArt(points): { viewBox; board }` | `lib/geometry/screen-tiles.ts` (reuse `outlineTileArt(geometry, "lying")`) | the card's path | a swallow, a diamond, a wing, a round nose each close |
| `isBlockedName(name): boolean` | `lib/shop/blocked-words.ts` (server-only list) | the refusal | case, spacing and leet variants (§ Open items 2) |
| `shopPageOf(param): number` | `lib/shop/paging.ts` | `?page` → whole number ≥ 1, else 1; `clampPage(n, total)` | garbage, 0, negatives, past the end |

## Discretion calls

| # | Call | Made | Alternative |
|---|------|------|-------------|
| ★ 1 | Shop section in the 100rem box, not the 60rem column | § A | Column, six a row, four rows of twenty |
| ★ 2 | Board lies above the words on the card | § B | Standing board beside the words; two a row on every phone |
| ★ 3 | Fixed 142-dot card on the phone's swipe row (2.3 cards visible) | § A | A 213-dot card showing one and a half |
| ★ 4 | `☆ Not rated` for an unrated board | § B | `No ratings yet` / five outlined stars |
| ★ 5 | Route `/shop` | § C | `/community`, `/boards` |
| ★ 6 | Side view fixed at ×2, no picker | § D | BOTTOM's Height buttons |
| ★ 7 | Bottom shown as the board from below, not three slices | § D | Three cross-sections |
| ★ 8 | Copy keeps the original's name | § F | `Copy of {name}` |
| ★ 9 | `Hide from the Shop` as a ghost in warning ink | § H | Outline button |
| ★ 10 | Save-box line names what Pro adds: `Private boards are a premium feature.` | § J | A line naming the shaper's plan (needs a plan name the UI does not have) |
| ★ 11 | `COMMUNITY` group placed after the fit groups, before YOUR BRAND | § K | After UNITS |
| ★ 12 | Menu subtitle drops `tips` to gain `name` | § Copywriting | Keep both and let the row widen |
| ★ 13 | The editorial sentence: `Shared by a shaper like you. Take what works, change what doesn't, and pass it on.` | § D | Two candidates listed there |
| ★ 14 | `VIEW ALL` shown only when more than twenty boards exist | § A | Always shown |
| ★ 15 | `Started from` folded into the `Last touched` line (the founder's ruling D-24, 2026-12-11, overruling the drafted separate line) | § F | Its own caption line (costs 20.8 dots on the swipe rack) |
| 16 | Stars are Inter glyphs, not lucide `Star` | § Design System | lucide `Star` with fill |
| 17 | No display name on the card | § B | A fifth line |
| 18 | Suspense fallback: section absent | § A | Heading alone |
| 19 | Fins on the top and bottom views in ink, not accent | § D | The fit preview's accent-ink fins |
| 20 | Page-turner dead ends as `aria-disabled` spans | § C | Real disabled buttons |
| 21 | Back on `/shop` reads `Home` with the arrow | § C | `Back` |
| 22 | Report confirm is a default `Dialog`, not an `AlertDialog` | § G | AlertDialog (it is not destructive) |
| 23 | Display name max 32, committed on blur/Enter | § K | 24 / 40; a Save button |

## Open items for the planner

1. **Founder identity.** No founder/admin concept exists in code. Proposal: a sibling Clerk public-metadata claim `{"role":"founder"}` read server-side only (`lib/premium.ts:16-21`'s pattern), handed to the client as one boolean (`canHide`) on the Shop's page props — never a client-side check. The Hide action re-checks on the server. — **Settled 2026-12-11 (D-26)**: exactly this; the founder sets `{"plan":"pro","role":"founder"}` on both Clerk instances at go-live.
2. **Blocked-word list.** A server-only module `lib/shop/blocked-words.ts` with the list and `isBlockedName`; the list itself is the founder's to seed (CONTEXT says a filter, not which words). Checked on save, rename, Make public and the display name; the client never receives the list. — **Settled 2026-12-11 (D-25)**: the LDNOOBW English list (CC-BY-4.0) pruned of ordinary first names and mild words, word-boundary matching, the 82-name sample pinned.
3. **Public read path.** One query returning, for public unhidden boards only, `{ id, name, displayName | null, outlinePoints, summary, ratingAverage, ratingCount, startedFromName | null, updatedAt }` — never `clerk_user_id` or an email (D-22) — and a second, by id, returning the snapshot for the preview. The side and bottom views are drawn from a `BottomBoard`/`BoardSideProfile` built by `designBottomBoard`/`designSideProfile` (`lib/geometry/design.ts:137-150, 560`) from that snapshot, so `bottom-side-view.tsx` and `bottom-top-view.tsx`'s drawing bodies need a props-fed variant (they read `useDesign()` today).
4. **`SignInDialog` title prop.** It reads `Sign in to save your boards` (`sign-in-dialog.tsx:59-78`); the Shop needs `Sign in to rate boards`. Add an optional `title` prop; default unchanged.
5. **Stand-in seam for browser tests.** A cookie-gated stand-in like `brandStandIn` (`e2e/helpers/brand.ts:11-15`, `lib/rack-stand-in-server.ts`) that makes the Shop read twenty fixture boards, none, or throw — and a founder stand-in for Hide.
6. **`formatLitres`.** Add to `units.ts` and point the five inline sites at it (§ N) — or, at the planner's call, leave the five and add only the one the card needs.
7. **Privacy anchor.** `legal-document.tsx:43-92` emits no heading ids. Either add `id`s to `h2` from their text (`rehype-slug`-style, in the renderer) so the save box can link `/privacy#…`, or link to `/privacy` plain. The contract links plain until this is settled. — **Settled 2026-12-11 (D-29)**: plain `/privacy`; the paragraph sits under "2. What we collect", so a heading id would not land on it.
8. **The copy's extra caption line and the 306 figure.** `Started from {name}` adds 16.8 dots to a copy's caption on the swipe rack; `--rack-swipe-h`'s `118` (`globals.css:212-222`) and the 306 guard (`e2e/board-rack-phone.spec.ts:190-215`) must be re-measured with the line present on at least one card — or the line is shown on the hover rack and the preview only. — **Settled 2026-12-11 (D-24)**: folded into the Last touched line; measured 117.6 today, 138.4 with a separate line; the budgets stay 118/306.
9. **Stars primitive.** Hand-built `role="radio"` buttons (§ E) or a `components/ui/radio-group.tsx` wrapper over `@base-ui/react/radio-group` (`npx shadcn add radio-group`). Either satisfies the contract.
10. **D-05 wording in § L.** The terms amendment writes the lapse rule as "boards stay as they are"; confirm against D-05's exact words in `21-CONTEXT.md` before it lands. — **Settled 2026-12-11**: confirmed; the standing `terms.md` sentence "If a paid plan ends, your designs become public again" is the opposite of D-05 and is replaced by the § L paragraph as written.
11. **Report e-mail content.** Board id, name, reporter user id, time — through the Contact form's Resend path, skipped when `RESEND_API_KEY` is unset (then the action still answers success to the shaper, as the Clerk webhook does). — **Settled 2026-12-11 (D-28)**: the email carries the board's id, name and display name, a link and the time — never the reporter's id or email.
12. **Migrations.** `models`: `visibility` (or `is_public boolean`), `hidden boolean`, `started_from_id uuid`, `started_from_name text`; a `ratings` table `(model_id, clerk_user_id, stars, created_at)` unique on the pair; `user_preferences.display_name text`. All nullable/additive — production first (D-21, `CLAUDE.md` § Database).

---

## Amended by the planning research (2026-12-11)

The research (`21-RESEARCH.md`) and the founder's rulings D-24–D-29 (`21-CONTEXT.md` § Rulings from planning research) change this contract in these places and nowhere else:

- **§ F, E16, ★ 15, the Copywriting rows, the summary:** `Started from {name}` rides on the copy's `Last touched` line (D-24); the preview header keeps its own line; the 118/306 budgets stand.
- **Open items 1, 2, 7, 8, 10, 11** are settled in place (D-26, D-25, D-29, D-24, the D-05 wording, D-28).
- **§ H and E10 (Hide):** Hide also nulls `started_from_name` on every copy of the hidden board (D-27).
- **§ G (Report):** the email never names the reporter (D-28).
- **§ L:** the research found the standing terms sentence promises a lapsed plan's designs "become public again" — the § L paragraphs replace it; no heading ids are added to the legal renderer (D-29).
- **Data facts for the planner (research § A, § B):** `is_public boolean NOT NULL DEFAULT false`, `hidden_at`, `started_from_id`, `started_from_name`, `copy_count` on `models`; a `model_ratings` table keyed (model_id, clerk_user_id); `user_preferences.display_name`; the card record carries the stored `OutlineSpec` (225 B) and the four numbers, not points; the public reads live in `lib/db/shop-queries.ts` / `shop-writes.ts` outside the ownership test's walk; `bottom-side-view.tsx` is already props-fed and only `bottom-top-view.tsx` needs its drawing split out.

## Registry Safety

| Registry | Blocks used | Safety Gate |
|----------|-------------|-------------|
| shadcn official (`components.json` `"registries": {}`) | none added by this contract; the planner may add `radio-group` (§ Open items 9) | not applicable — official registry only, 2026-12-11 |

No third-party registry declared; no `npx shadcn view` was needed.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-11 (4 FLAGs, all cheap ones applied: the Shop's error line now ends in 'try again in a moment', the preview's footer button reads 'Report Board', the 12-dot grid gap is declared as the app's inherited gap, and § D Drawing 1's draft question-and-answer became a plain statement; the two new type roles (13/600, 11/600) kept as drafted with their measured widths)

---

## Plain-English summary for the founder

- The Shop sits at the bottom of the home page, under Open a board file…, as a shelf of small cards — twenty of them, up to ten across on a wide screen, one row you swipe on a phone. Nothing above it moves while it loads. ★ It uses the page's full width (like the rack does), because ten boards don't fit the narrower column the preset cards use.
- ★ Each card is a small board lying nose-left **above** four short lines — name, length × width, litres, `★ 4.8 (40)` — rather than beside them. Beside leaves no room for the words once three cards share a phone's width (your "3 a row").
- ★ A board nobody has rated reads `☆ Not rated`.
- ★ The View all page is `/shop`: fifty a page, a `Home` button with an arrow at the top, `Previous · Page 2 of 7 · Next` at the bottom. Three across on a 390-dot phone, two on narrower ones (a 360-dot Android included), ten on a wide computer — measured.
- The preview is the .brd preview's shape: the name, `Shaped by …` if they chose a name, the dims line, the stars, one sentence — ★ *Shared by a shaper like you. Take what works, change what doesn't, and pass it on.* — then the board from above (fins on), ★ the side view fixed at twice its height (no buttons), and ★ the bottom seen from below with its concaves shaded, captioned `BOTTOM · 2 CUTS · 6 CHANNELS` or `BOTTOM · ALL FLAT`.
- Stars: five you can press, your own in the accent colour, the community's average in ink beside them. Signed out, they're drawn but not pressable and `Sign in to rate` sits beside them. Changing your rating is one tap, no confirm.
- ★ `Open as a Copy` keeps the original's name (no "Copy of") and the copy's rack card's Last touched line gains `· Started from {name}` (D-24). Report asks once, then says `Thanks — we'll have a look.` ★ Your Hide is a quiet red-ink button in the footer with a confirm.
- On the rack's ⋯ menu: Pro shapers get `Make public` that switches both ways; everyone else gets `Make public…` on their old private boards with a box saying it can't be undone except by deleting. The card's `Last touched` line gains `· In the Shop` or `· Hidden from the Shop`.
- ★ The save box gets one small line: *Saved boards join the Community Board Shop. Private boards are a premium feature.* with a link to how the Shop works — "premium feature" is how the app already words paid things, and it never says "free".
- ★ `Display name` is a field in App Default Settings in a new COMMUNITY group just above Your Brand; empty by default, 32 letters at most, Pro shapers get a `Use my brand name` button. ★ The gear menu's second line becomes `Units, theme, defaults, fit, name, brand` — `tips` goes, or the line no longer fits.
- The Privacy and Terms pages already promise public designs in words that aren't right any more; the two paragraphs are rewritten (text in § L) — no new headings, so nothing else on those pages changes.
- Nothing new in colours, fonts or switches: the width line at 820 still picks the layout, a finger still gets 44-dot buttons, a short screen still gets the full-screen dialog.
