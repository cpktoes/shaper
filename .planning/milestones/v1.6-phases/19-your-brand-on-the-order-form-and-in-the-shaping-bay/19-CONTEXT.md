# Phase 19: Your Brand on the Order Form and in the Shaping Bay - Context

**Gathered:** 2026-12-07
**Status:** Ready for planning (the project's habit for a screen phase: `/gsd-ui-phase 19` first, then `/gsd-plan-phase 19`; no code before the founder approves a plan)
**Branch:** `premium-branding` (from main `dab0ab6c`; live main is `9e5b2a5b`)

<domain>
## Phase Boundary

A premium shaper's own brand on the two things that leave the app. They upload a logo and type a company or shaper
name, a phone number, an address and an email or website once, on their account. The printed order form (SUMMARY's
PDF) carries the logo and those lines in the header box where the SHAPER wordmark sits today, in one of two layouts
the shaper picks (a wide logo above the lines; a tall or square logo at the left with the lines beside it), and the
logo takes the wordmark's slot in the identification strip on page 2 and the bottom-contour pages. The logo hangs on
all four walls of the 3D shaping bay in the places the founder's two logos have today, and on the back wall in the
no-room view. An account is premium by a flag the founder sets by hand in Clerk until billing (M5) exists. A free
shaper sees exactly today's sheet and room, and a locked Your Brand section in settings.

Not in this phase: billing itself (M5), the file outputs (Phase 20, `20-SPEC.md`), any change to a number on the
form, any new wall, light or view in the bay.

</domain>

<spec_lock>
## Requirements (locked via SPEC.md)

**5 requirements are locked.** See `19-SPEC.md` for the founder's words, the requirements, the carried constraints
and the ambiguity report (every row of which is answered by a decision below).

Downstream agents MUST read `19-SPEC.md` before planning or implementing. Requirements are not duplicated here.

**In scope (from SPEC.md):** the brand entered once on the account; the logo and lines on the order form; two
layouts by the logo's shape; the logo on all four bay walls; premium only, free shapers unchanged.
**Out of scope (from SPEC.md):** Phase 20's files (one long sheet, 3D `.dxf` / STEP); billing; Rule 2 is untouched
(identity, not measurement).

</spec_lock>

<decisions>
## Implementation Decisions

### The premium mark (ambiguity rows A and F)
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

### The logo file (ambiguity rows B and C)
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

### The form's brand block (ambiguity rows D, E and I)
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

### The bay walls and the Your Brand section (ambiguity rows G and H)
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

### Project habits carried into this phase (not asked; standing rules)
- **D-17:** No code before the founder approves the plan; pictures of every screen and sheet before each merge;
  the founder's go before any push; one go-live unless the planner proposes two at approval.
- **D-18:** `/privacy` names the new stored data (a logo and business contact details, on the account, deleted with
  it) in one sentence, as the saved-board file work did.

### Rulings from planning research (2026-12-07)
- **D-19:** A phone photo picked as a logo is refused rather than stored soft — the size ladder stays 1024 → 768 → 512 pixels with the 500,000-character cap (UI-SPEC § 2), and a picture still over the cap at 512 gets the "too much detail" line. The founder declined a 384-pixel rung (research Open Question 1). — **Reversibility:** two-way (one constant).
- **D-20:** The premium mark is Clerk public metadata `{"plan": "pro"}`, carried into the session token as a `metadata` claim and read on the server by one pure function (`isPremiumClaims` in `lib/premium.ts`); the founder adds the session-token claim once per Clerk instance and marks accounts by hand in the dashboard (research Pattern 1). Chosen over a `premium: true` flag so the later Clerk Billing switch changes that one function's body. — **Reversibility:** two-way (one function).
- **D-21:** The privacy page's services table names the brand in Neon's row — "Your designs, your brand, account ID" — beside the new "Your brand." paragraph (D-18). — **Reversibility:** two-way (copy).
- **D-22:** On a branded sheet the page mark's credit reads `Made with www.ShaperAssistant.com`; a free shaper's page mark is byte-for-byte today's (ruled on the UI-SPEC's starred call 1, 2026-12-07). — **Reversibility:** two-way (copy).
- **D-23:** The brand is active only when the account is premium AND a logo is stored — typed lines with no logo print nothing, and the bay keeps the founder's logos until a logo arrives (UI-SPEC call 3, 2026-12-07). — **Reversibility:** two-way.
- **D-24:** On the bay's side walls a logo is fitted inside today's 800.4 mm square, so a wide logo is smaller there than on the end walls, where it takes `bayEndLogo`'s width with its height capped at 800.4 mm (UI-SPEC call 4, 2026-12-07). — **Reversibility:** two-way (two pure fits).
- **D-25:** A line too wide for the logo box shrinks the whole brand block to fit — one factor on every line's size and pitch, the name kept at 8:7 to the lines — down to a 5 pt floor for the lines; only past the floor is the overflow cut with "…" (the founder overruled cut-never-shrink, UI-SPEC call 11, 2026-12-07; the cut must never fire at a factor the block was fitted to — research Pitfall 1). — **Reversibility:** two-way (one pure rule).
- **D-26 (at 19-07's look, 2026-12-08):** A premium shaper may upload a **second, optional logo for the walls** — the founder's words: "we should allow two logos (white one for the wall, etc)". The paper logo stays the one the order form prints. In the 3D bay the wall logo hangs on all four walls (and alone on the back wall with the room hidden) whenever one is stored; with none, the paper logo hangs as D-14/D-15/D-24 built, and with neither the founder's logos stay (D-23). It is kept beside the paper logo on the account (three more nullable columns, the same PNG rules, written as one piece with its size — D-06), uploaded, replaced and removed under the **Wall** swatch with the same controls and lines as the paper logo (D-07, D-16, D-19), and removing it sends the walls back to the paper logo. Ruled into a new plan 19-09 **before go-live**, so one deploy and one production migration carry both logos (the founder chose "New plan in this phase" over "After go-live"). — **Reversibility:** two-way for the controls and the bay; the columns are additive and nullable like 0014's.
- **D-27 (at 19-07's look, 2026-12-08):** A **note under the five fields** says the lines are optional. The founder asked that it also say fewer, shorter lines print larger; told that the fit rule only ever shrinks (name 8 pt, lines 7 pt, down to the 5 pt floor — D-25) and that fewer lines give room to the *logo* in Logo on Top, he chose **"Note only"** over changing the rule. The note reads what is true: `All five lines are optional. Lines that fit the box print at full size; with Logo on Top, fewer lines leave more room for the logo.` In plan 19-09 with D-26. — **Reversibility:** two-way (copy).
- **D-28 (approving plan 19-09, 2026-12-08):** The Wall row carries its own **hint line**: `A simple white logo on a see-through background looks best on the walls.` — the founder: "add a note to wall logo that a transparent background and simple white logo work well". Grey, 12 px, under the Wall row's buttons and status line, shown to every premium shaper in every wall-logo state, never on the locked section. At the same approval he ruled: a shaper with **only a wall logo** gets it on the walls while the order form stays today's free page (D-23 as built — "Yes, walls only"); the planner's new wording (the two wall-removal lines, the paper-removal line while a wall logo is stored, the small-picture line) stands as written; and go-live's live checks gain **uploading a wall logo on the live site and seeing it in the bay**. The Wall row sits under the Paper row with its buttons beside the Wall swatch (two button columns do not fit a 360-dot phone). — **Reversibility:** two-way (copy and layout).

### Claude's Discretion
- The Clerk metadata key and value, and the reader's name and home (one file).
- The resize bound and byte cap; the data-URL vs base64 storage detail; the upload's error wording when a file is
  too big or not a picture.
- Type sizes and the logo's room inside the box in both layouts (measured, shown in pictures).
- Whether the footer credit is the page mark's site address as it stands or a reworded line (D-12).
- How the strip's name column takes the width a tall logo frees (D-13).
- Which layout tile is pre-selected before the shaper picks (D-10).

### Folded Todos
- **Brand the order form with a shaper's own logo and contact details (paid tier)** —
  `.planning/todos/completed/2026-09-06-brand-the-order-form-for-paid-shapers.md` (captured 2026-09-06, moved to
  completed when the phase opened). Its problem statement is this phase's; its four open questions (storage, print
  fidelity, downgrade, units interaction) are answered by D-06, D-09, D-03 and the SPEC's carried constraints.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The brief
- `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/19-SPEC.md` — Locked requirements, the
  founder's words, carried constraints, ambiguity report — MUST read before planning.
- `.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/20-SPEC.md` — The sibling phase that shares the
  premium reader (D-01); read so the reader is built once for both.
- `.planning/todos/completed/2026-09-06-brand-the-order-form-for-paid-shapers.md` — The folded to-do's original
  reasoning.

### The order form
- `CLAUDE.md` §Rule 2 (the order-form paragraph) and §Layout (`components/print-sheets/`) — one page description in
  millimetres drawn by jsPDF and as SVG; every paper measure in `order-form-layout.ts`; `lib/units-isolation.test.ts`
  walks the print surfaces.
- `.planning/quick/261202-v6c-summary-s-order-form-prints-as-a-pdf-and/261202-v6c-CONTEXT.md` and `BRIEF.md` — the
  founder's rulings on the PDF sheets (one size, white paper, "Name this board" kept, the site's font) and his
  reformat-later list, which this phase must not pre-empt.
- `components/print-sheets/order-form-layout.ts` — `P1.share.header` 0.12, `P1.header.logoPadXMm`, `L.strip`,
  `L.pageMark`: the measures the brand block lives inside.
- `components/print-sheets/order-form-page-1.ts` (`page1Frame`, `headerItems`) and `order-form-page-2.ts` (the
  strip) — where the wordmark is drawn today.

### The bay
- `lib/geometry/shaping-bay.ts` — `BAY.sideLogoShare`, `endLogoWidthShare`, `endLogoDropShare`, `baySideLogo`,
  `bayEndLogo`, `BayLook` and `nextBayLook`: the four places and the no-room rule.
- `components/3d/board-scene.ts` — `CIRCLE_LOGO_URL`, `LINE_LOGO_URL`, the `logo(...)` calls and the `logos` group
  kept beside the room for the no-room view; textures through `TextureLoader`.
- `brand/README.md` — how the founder's wall logos were made (white on nothing), for the contrast with D-08.

### Accounts and preferences
- `CLAUDE.md` §Database — additive migrations go to production BEFORE the deploy; the development branch first.
- `lib/db/schema.ts` (`userPreferences`) and the one-preference-per-file pattern: `lib/units-preference.ts`,
  `lib/fit-defaults-preference.ts`, `lib/starred-blanks-preference.ts` with their `app/actions/*.ts` server actions
  (`await auth()` first, never a client-supplied id) and `lib/preference-handoff.ts`.
- `components/app-settings-dialog.tsx` — the dialog Your Brand joins (sections, apply-as-you-go, no Save button).
- `app/actions/account.ts`, `lib/db/account-deletion.ts` — deletion must take the brand with the account.
- `app/privacy/page.tsx` — the sentence D-18 adds.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **The sheet grammar already draws pictures:** `SheetItem` has an `image` kind — `sheet-pdf.ts` draws it with
  `pdf.addImage(... "PNG" ...)` from a base64 file keyed by `item.src`, and `sheet-page-svg.tsx` as an SVG `<image>`.
  The stored logo (a PNG, D-07) slots in as one more image file passed to `renderSheetDoc` / `loadSheetImages`; no new
  item kind is needed.
- **`wordmarkItem`** (`components/print-sheets/drawings/wordmark.ts`) is the thing the brand block replaces on page 1
  and in the strip; its callers are the two places to change.
- **Text items and `sheet-flex.ts` / `browser-text-line.ts`** measure Inter text in millimetres, so the five lines
  can be fitted and ellipsised the way the strip's board name is today.
- **The bay's `logo(url, w, h, ...)` helper** in `board-scene.ts` already places a textured plane at a standoff on a
  wall; a data URL loads through `TextureLoader` the same as a `/public` path.
- **Preference plumbing:** each preference is one small `lib/*-preference.ts` reader with an allow-list and tests, one
  server action, one column. The brand (logo text, layout pick, five lines) follows the same shape — the planner
  decides one JSON column or several columns.

### Established Patterns
- **Identity from `await auth()`** at the top of every server action; the client never names an account.
- **Preferences apply as they are made** in the settings dialog (a tap, a blur, Enter) — no Save/Cancel.
- **Pictures before merges, the founder's go before pushes;** the full gate (unit, tsc, lint, touched browser specs,
  e2e:prod) before a push.
- **Three screen switches** (width → layout, pointer → size, height → short screen) and no fourth; the dialog is
  already phone-sized under them.
- **The print surfaces walk** (`lib/units-isolation.test.ts`) and `print-paths.test.ts` (one `print()` caller) must
  stay green; the brand adds no conversion factor and no print path.

### Integration Points
- `components/summary/use-order-form-sheet-input.ts` (or its neighbour) is where the brand joins the sheet input,
  only when the server said it is active (D-05).
- `components/3d/three-d-screen.tsx` / `board-scene.ts` take the active brand's picture in place of the two URLs.
- `app/design/summary` and `app/design/3d` pages read the account's premium state and brand on the server.
- `app/api/webhooks/clerk/route.ts` is not involved (metadata is read from the session, not a webhook) unless M5 later
  wants it.
- Playwright: a premium account in the suite needs a sign-in or a test seam the planner designs (the e2e helpers
  under `e2e/helpers/` have none for premium today); the SVG sheet pages carry `data-sheet-part` names, so a
  `brand-logo` part is testable.

</code_context>

<specifics>
## Specific Ideas

- The founder's own words for the two layouts: "one for horizontal logos where the logo would go up top followed by
  the other lines, and the other for vertical or square logos where the logo would go in the left of the box and text
  to the right of it."
- "Their logo should display on all 4 walls of the 3D shaping bay."
- The founder chose the shaper's own pick of layout over an automatic read, and an email/website line over the
  recommended four lines — both are his calls, not defaults to revisit.

</specifics>

<deferred>
## Deferred Ideas

- **Phase 20 — Pro Files** (one long sheet; 3D `.dxf` and STEP (`.step` / `.stp`)): its own SPEC, its own discussion once the premium
  reader (D-01) exists.
- **Billing (M5):** Clerk Billing replaces the hand-set flag inside the one reader; the Your Brand lock line can then
  link to the upgrade.
- **Vercel Blob / photo uploads** (to-do 2026-08-19): not needed for a resized logo in the database; revisit if large
  originals or many files are wanted.

### Reviewed Todos (not folded)
- *Read and write quad and five-fin setups in a .brd* — export, unrelated (matcher score 0.2).
- *A community Board Rack of boards other shapers have made public* — its own milestone (0.2).
- *Belly bottoms and Symmetrical rails in the .brd import* — import, unrelated (0.2).

</deferred>

---

*Phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay*
*Context gathered: 2026-12-07*
