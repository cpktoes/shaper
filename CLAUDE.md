@AGENTS.md

# Shaper Assistant

A web app for designing surfboards. Users set overall dimensions, then shape an outline
curve, rail contour, foil and fin placement — with rail-band dimensions, fin placement and
volume **calculated** from real shaping formulas rather than hand-drawn. Designs are saved
as named models under a shaper's account.

**Users are shapers and surfers, not developers.** Explain every change in plain English:
what it does to the board or the screen, not which component re-renders. That applies to
answers, commit messages and summaries alike.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript (strict mode)
- Tailwind CSS v4, shadcn/ui components built on Base UI, lucide-react icons
- Vitest for unit tests — `lib/**/*.test.ts`, node environment
- Deployed on Vercel from `main` → https://www.shaperassistant.com (the old
  shaper-coral.vercel.app address still works — it redirects there)
- Domain email (the founder, 2026-09-29, Phase 13 item 10): Zoho Mail's free plan hosts
  `support@shaperassistant.com`, receiving and sending in Zoho's own apps. The Contact page's form sends
  through Resend's HTTP API (free plan) only when `RESEND_API_KEY` is set in Vercel — server-only, never
  in Development — and shows the address instead until then. The Clerk webhook
  (`app/api/webhooks/clerk/route.ts`) also emails support@ one note per new account (`user.created`,
  quick 261010-j2f, the founder's request 2026-10-10) through the same Resend call, skipped when
  `RESEND_API_KEY` is unset, always answering Clerk 200. All their DNS records live in Vercel beside
  Clerk's: Zoho's at the root, Resend's on the `send.` subdomain plus its `resend._domainkey` key.
- Visitor counts (Phase 13 item 11): Vercel Web Analytics, `@vercel/analytics` pinned to 2.0.1 and
  mounted once in the root layout — cookie-free, and every address is cut at its first `?` or `#` so
  only the page is counted. The founder switched it on in Vercel's dashboard; `/privacy` describes it.

Clerk auth and Neon Postgres via Drizzle are installed and in use (accounts and saved
designs, Phase 2). Playwright is installed and in use (Phase 9) — the browser-driven tests in
`e2e/` cover the phone layouts, touch-sized controls, a real thumb drag, and a desktop
regression pass that proves nothing changed for a mouse. The desktop baseline screenshots under
`e2e/*-snapshots/` are macOS-rendered and local only — nothing runs them in CI. Chromium and
WebKit are installed once with `npx playwright install chromium webkit`; the suite's own dev
server always starts on port 3100 (override with `PW_PORT=`) so it never collides with a
`npm run dev` already on 3000.

## Commands

```bash
npm run dev            # dev server on localhost:3000
npm test                # vitest run — all geometry suites must stay green
npm run build           # run from the main checkout; Turbopack won't resolve next in a worktree
npm run lint
npm run test:e2e        # every browser test: both phones and the desktop (plus one desktop-Safari print test, project desktop-safari, real WebKit), own dev server on port 3100
npm run test:e2e:phone  # just the two phone profiles (iPhone, Android) — faster while iterating
npm run test:e2e:prod   # the specs under e2e/prod/ against a production build (next start on 3107) — catches what StrictMode hides on the dev server
npm run golden          # regenerate geometry fixtures from the prototype in reference/
npm run db:generate     # write a new migration file from the schema
npm run db:migrate      # apply migrations to the development branch
npm run db:migrate:prod # apply migrations to production
```

## Database

The Neon project has two branches. **production** is what the live site and Vercel
previews read and write — a real shaper's saved boards live there. **development** is a
full copy-on-write copy of production that local work uses instead, so nothing you do on
your machine can touch a real board.

`.env.local` is pulled with `npx vercel env pull .env.local` and points at the development
branch — pull it, never hand-edit it to hold a production URL. If the development branch
ever gets messy from local experiments, Neon's "Reset from parent" brings it back to a
clean copy of production at any time.

**Additive changes migrate production first; removals wait for the deploy.** Two different
orders, and getting them the wrong way round breaks the live site both times:

- **Adding a table or a nullable column (the common case): run `npm run db:migrate:prod`
  BEFORE the code that uses it ships**, from the branch that carries the migration. The old,
  still-deployed code never mentions the new table or column, so it keeps working; the new
  code finds everything in place the moment it deploys. The reverse order is not safe here,
  because Drizzle names every column of a table on every insert — so a deploy that adds a
  nullable column to `user_preferences` would break the Imperial/Metric and print-option
  saves for every signed-in shaper until the migration ran, and the migration would then
  revert those picks. (Found by Phase 11's code review, 2026-09-26; rule amended by the founder.)
- **Removing or renaming a table or column: push to `main`, let Vercel finish deploying,
  and only then migrate** — the deployed code must have stopped reading the old shape
  before it disappears, or the live site reads a database it wasn't built for.

Either way the development branch is migrated during the work itself, so what production
receives has already been applied and re-applied at least once.

**Production's connection string comes from a file the founder writes by hand — since
2026-12-14 `npm run db:migrate:prod` no longer reaches production.** Vercel now marks
`DATABASE_URL` and every other Postgres URL as Secret, so `vercel env pull
--environment=production` writes the word `[SENSITIVE]` where each string used to be, and
the script that pulls that file quietly connects to nothing. So the founder opens the
production branch's connection details in Neon's console, writes the string into a small
file of his own at the repo root, and names it for the one command that needs it —
`MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate` to migrate,
`CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts` to read the
columns back, `SEED_ENV_FILE=<file> npx --no-install tsx scripts/seed-blanks.ts` (then
`--check`) to seed the blank catalogue. Drizzle's success line proves little on its own, so
the read-back is the proof: the column check names every column it expects and the
`drizzle migrations recorded:` count rises by one per migration, and the seed's `--check`
reads every row back against the shipped catalogue. Agents never type any of these, never
read or name the file, and never push; the order stays as above (additive migration first,
then the deploy, then the seed). Phase 22 went live this way on 2026-12-15 (migration
0020, then the 230-blank seed). The file is deleted when the last command is done, and it
must not sit in the folder in the meantime beyond those minutes: Next.js itself reads any
file named `.env.production*` whenever it builds or serves a production build on this
machine (`npm run build`, `next start`, `npm run test:e2e:prod`), and that file outranks
`.env.local`, so a forgotten one would quietly point a local production build at the real
shapers' boards instead of the development copy.

## Rule 1 — geometry math lives in `lib/geometry/`, pure and tested

The calculators *are* the product: a shaper has to trust these numbers enough to cut foam
to them. So every formula belongs in `lib/geometry/` — `board.ts` (types), `outline.ts`,
`rail-bands.ts`, `fins.ts`, `volume.ts`, `presets.ts`, `units.ts`.

- No React, browser API or database imports in those files, so the math can be verified in
  isolation from the UI.
- Every exported function gets unit tests. Never inline a formula in a component.
- Expected values come from `lib/geometry/__fixtures__/*-golden.json`, generated by
  `scripts/extract-prototype-*-golden.mjs` executing the original prototype's own
  functions. Never hand-transcribe an expected number — regenerate the fixture.

## Rule 2 — the shaper picks the system, metric in the data either way

A shaper picks **Imperial** or **Metric** in App Default Settings — the gear menu in the top
bar on a computer, the ☰ menu on a phone. Signed in, that choice is saved on their account and follows them to any device; signed out, the browser
remembers it on its own. Until someone touches the chooser, everyone sees Imperial exactly as
the app has always shown it.

**Metric means all-metric**, length included, and it splits into two families of number decided
by what the number *is*, not by which screen it's on. **Dims** — a board's length, widths and
headline thickness, the numbers a shaper quotes as a size — read in centimetres to one decimal
(`188.0 × 51.4 × 6.7 cm`). Where each tip's thinning starts (a **Thinning Start**, Phase 14) is a dim
too: it is a distance along the board, not a tape mark, so it reads in centimetres to one decimal
(`30.5 cm`) and a start at the 12" station prints the same digits as the station's own label, never
`305 mm`. It reads, and its slider sets it, through `lib/geometry/units.ts` like every dim. **Marks** — rail band marks, rocker heights, the five foil station
thicknesses, and every fin placement number (a fin's distance off the tail, its distance in from
the rail, its toe-in and its base length) — read in whole millimetres, because that's what a
metric tape actually reads for the small stuff. So a foil's centre thickness reads `6.7` on a
card's dimensions line and `67` in a datasheet column, and both are correct for what they show.
Litres read the same in both systems.

**Storage never changes.** Everything stored or computed is metric, using the branded `Mm` /
`Degrees` / `Litres` types, no matter which system a shaper has chosen to look at.

Every conversion of a *design value* — in from a control, out to a label — goes through
`lib/geometry/units.ts`, including imperial-fraction formatting and the cm/mm rules above.
Don't reach for 25.4 (or 10) anywhere else. (The one other place with paper in it is the printed
order form. SUMMARY shows and prints the order form as one PDF built in the browser, the way the
template prints: `components/print-sheets` describes every page once, in millimetres, and draws that
same description with jsPDF for the printer and as SVG on the screen, so what you see is what
prints. Every paper size and type size on those pages — a sheet of paper, not a surfboard — lives
in one file, `components/print-sheets/order-form-layout.ts`, built from the template's `PAPER_MM`
and `inchesToMm` with no raw conversion factor, and `lib/units-isolation.test.ts` walks the print
surfaces for a stray 25.4. The old HTML sheets and their `@media print` stylesheet are gone.)

**The preference is display-only.** Switching systems changes how numbers are shown and typed
and nothing else — no saved board is ever rewritten, and switching back reproduces every value
exactly. The preference lives outside the design state and outside a saved board's own data, so
there's no such thing as "per-board units."

**Where this applies today:** everywhere. The setup screen's preset and rack cards, the five
design screens, and everything that comes out of a printer — the Summary order form, the Overview
Sheet, the Full Sized Template and the Paper Saver — all read in the system the shaper picked.

Three printed-page specifics are worth recording here, because all three look like mistakes until you
know why:

- The printed scale-check square stays exactly two inches in both systems, and only its caption
  changes. In Metric it's captioned `50.8 mm` — the app's one millimetre value that carries a
  decimal — because it's a calibration reference a shaper measures with a ruler, not a shaping
  mark, and it has to agree with what's actually drawn rather than round to the whole-millimetre
  house rule above.
- A unit is carried once per line of running text, and a value standing alone in its own box
  carries its own. That's why the Full Sized Template's wrapped dims row takes `cm` once at the
  end (`Length 188.0 · Nose 40.0 · ... Thickness 6.7 cm · Volume 34.0 L`), while the order form's
  seven bordered cells each take their own (`188.0 cm`, `40.0 cm`, ...) — the same list of numbers,
  formatted two different ways, on purpose.
- A blank's custom rocker note (`-1/4"N18" +1/8"T36"`) is always written in inches, in Metric too —
  on the BLANK button, the Pick a Blank cards, the DATASHEET, the phone's ROCKER tile, the Customize
  Rocker card on ROCKER's GUIDE (the founder, 2026-11-10) and the order
  form's blank line (`US Blanks 9'4"B -1/4"N18" — centered`) — because it is the maker's order code,
  like the blank's name itself (the founder, 2026-10-16, quick 261016-mkb). `formatRockerNote` in
  `lib/geometry/custom-rocker.ts` is the one place an inch figure is shown to a Metric shaper; every
  custom-rocker figure that is drawn, tabled or slid follows the chosen system like any other (the
  amounts as marks, where a bend starts as a dim).

One more exception, on the screens rather than the paper: a BOTTOM depth (a cut's, the channels', and a nose concave's Rail Roll) reads to the nearest 1/64" as a
reduced fraction (`3/64"`, `1/8"`) and to 0.1 mm in Metric (`3.2 mm`), and its slider steps the same way (the founder, 2026-11-16,
quick 261116-tqs, D-09) — the one mark family finer than the whole-millimetre house rule. It goes through `formatBottomDepth` in
`lib/geometry/measure-display.ts`. BOTTOM's across marks stay 1/16" / 1 mm and its stations 1/2" / 10 mm, and a depth on a 1/16"
step reads in Imperial exactly as it always did.

## Layout

- `app/design/{outline,rocker,bottom,rails,volume,fins,summary,3d}/` — the eight design screens, in the order
  a board is shaped: TEMPLATE, ROCKER, BOTTOM, RAILS, VOLUME, FINS, SUMMARY and 3D. BOTTOM (Phase 17) is the
  third, between ROCKER and RAILS — the bottom's contours are cut before the rails are banded; its VIEWER draws the
  board from below, the cross-section and the side view (the deck and the bottom at the stringer and at the rail,
  opening at true height; quick 261112-ogx, the founder's "Bottom, crossection, side"). 3D (Phase 16) is
  the last, after SUMMARY — the finished board seen as a solid, and Export .brd File, one AkuShaper board file that
  AkuShaper and Shape3D open (`lib/export/brd.ts`; quick 261110-tvk and after) — so SUMMARY's Next goes
  there and 3D has only Back. The file carries the outline, the rocker and deck, and twenty to thirty-five
  cross-sections with BOTTOM's concaves, vees and bellies; a swallow is written as a square tail and channels are left
  out, both to be cut by hand and both said under the button (the founder, 2026-11-10 and 2026-11-12: neither program
  draws them well). Pressing the button opens a Board file preview drawn from the file's own bytes
  (`lib/export/brd-preview.ts`, quick 261112-dbi: the board from above, the picked slice, the side view, a line at
  every slice; the side view also draws the bottom at the rail before the rails are shaped, a dashed line worked out from
  the board in `lib/geometry/side-profile.ts` beside the file's own bottom at the stringer, stretched with BOTTOM's Height
  buttons opening at ×4, and its facts line quotes the file's thickness at the stringer and the side profile's maximum;
  quick 261112-lmr) and the file is saved from the preview's Save .brd File. The DXF, STL and XYZ writers stay in `lib/export/`, tested and no longer offered; since Phase 26 no page can reach them (the page function that zipped them is gone), and if the zip ever comes back the server makes it like the other Pro files. The STEP file, the 3D .dxf, the .brd and the One Long Sheet are all made by the server (`app/api/pro-files/route.ts`), and `lib/export/pro-files-source.test.ts` holds every file a browser loads away from the code that writes them. One list, `NAV_LINKS` in `components/site-nav.tsx`, feeds the top row, the
  ☰ sheet's tiles and Back + Next alike
- `components/design/design-store.tsx` — the shared board-design state
- `components/{outline,rocker,bottom,rails,volume,fins,summary,3d}/` — per-screen UI
- `components/print-sheets/` — the order form's pages (SUMMARY's screen and its Print Order Form): a pure page
  description built from the board (`order-form-sheets.ts`, one module per page, one layout file),
  drawn by `sheet-pdf.ts` for the PDF and `sheet-page-svg.tsx` for the screen
- `reference/project/` — the original Claude Design prototype; source of truth for formulas
- `brand/` — the founder's logo sources and the traced single-colour logo (not served; `brand/README.md` says how every derived file was made); `components/wordmark.tsx` draws the logo in whatever ink surrounds it
- `.planning/` — GSD roadmap, phase plans and quick-task log

Three switches live in `app/globals.css` and `components/fins/fin-viewer.tsx`, and each answers a
different question about the screen — never conflated with either of the others.

**Layout — width alone.** The `max-shell`/`shell` custom variants in `app/globals.css` decide
which LAYOUT a screen renders: stacked-and-pinned (drawing above, controls scrolling beneath,
under a compact top bar whose ☰ opens a sheet of eight screen tiles drawn from the current board — no
bottom tab bar since quick 261003-q2f) below 820 dots wide, the desktop sidebar-beside-canvas
shell at or above it. At exactly 820 the desktop side owns the boundary, by declaration rather
than by source order. For one wave (10-05, 2026-09-11 to 2026-09-11) this switch read width AND
height together, because a real iPhone held sideways — about 844 dots wide, a real Pixel 7 about
863, both over 820 — had been losing its own layout at the exact moment its screen got shortest.
That fix was tried and withdrawn the same day: walking a real phone sideways, the shaper's own
verdict was blunt — *"horizontal is useless, as there are no controls other than the drag. It was
honestly better when it was treated as a normal browser rather than a phone"* (D-10, 10-SWEEP-2.md).
The desktop shell needs 820 dots because that is 340 dots of controls beside a 480-dot drawing, and
a phone on its side, at 844-863 real dots, fits — controls beside the board beats a half-height
drawing stacked over controls with almost nothing left under them. So the switch reads width alone
again, and a phone held sideways gets the desktop shell, same as a touch laptop at 1280px or an
iPad held sideways. A narrow desktop browser window keeps the stacked layout by width alone, same
as always — width is the one question, on any device. The same 820-dot width line also shortens two of
ROCKER's tab words: below it TOP VIEW reads TOP and DATASHEET reads DATA, so VIEWER · TOP · PLANING · DATA and
the board's name fit across an upright phone, while every tab keeps its full name for screen readers (quick
261019-gqo, the founder, 2026-10-19). (An earlier version of this section quoted
750 dots for a sideways iPhone — that number came from a test tool's emulated device, never from
real hardware. The corrected figures above, about 844 on an iPhone and about 863 on a Pixel 7, are
measured, not emulated, and they survive this revert: what changed is the conclusion drawn from
them, not the numbers themselves.)

Two things that used to ride on this switch no longer do, on purpose: the setup screen's board-card
height cap and the Hide Toolbar tip both read the `coarse` pointer variant below instead, because
how big a picture draws and whether a browser has a toolbar worth hiding are both questions about
the device in hand, not about which layout a width selects. That is what lets both keep working
correctly on either side of this switch, including through the one wave it briefly read height too.

**GUIDE is the last tab on TEMPLATE, ROCKER, RAILS, VOLUME and FINS** (Phase 18). Each page's GUIDE is a list
of cards, one per control, each the shaper's own board drawn with that one setting pushed in muted dashes, two
sentences on what it does and a How to shape note. VOLUME's strip became two tappable tabs to hold it, and FINS'
MODEL INFO tab is gone — its words now sit on the GUIDE's cards. A GUIDE only reads the board and never writes
it: no card can be pressed and nothing on one changes a setting. Every word on every card lives on
`18-GUIDE-WORDS.md` (in the phase folder, moved to the archive when the phase closes), the founder's page to mark
up, and a test holds the code to it line for line. Adding a fifth tab crowded two strips, so a strip's board name
is now drawn only when the strip has 50 dots of room after its last tab (a 44-dot box for the name and its gap),
and otherwise not at all — never a two-letter stub, never a page pushed sideways. That is decided by the strip's
own trailing slot, a question about the room left on that one strip, and it is none of the three screen switches:
never the window's width, the pointer or the height. On an upright phone ROCKER loses the name below about 412 dots
and RAILS below about 400, and both lose it in an 820-dot computer window; TEMPLATE, VOLUME and FINS keep it
everywhere. This changes the founder's rule of 2026-10-08 ("Untitled whole at 360") on ROCKER and RAILS, and
he confirmed it after trying the live site on his phone (2026-11-10: "Leave it off"). Shorter phone tab words were
the other lever, not taken.

**Control size (and the Rotate button's presence) — pointer alone.** The `coarse` pointer variant
decides how BIG a control draws, on any width a touch device happens to be, and, for the viewer's
Rotate button alone, whether it draws at all — since turning a touch device already turns the
board. Pointer never decides a LAYOUT; the layout switch above reads width alone, and this variant
is never reached for to move one. Since Phase 15 (D-04) the pointer also decides which Board Rack the home page draws — a mouse or trackpad gets the hover rack and a finger gets the swipe rack, at any width — which changes how the rack behaves, never the page's layout, so width still picks the layout around it and height still picks the short-screen rules.

**Short screen — height alone.** How SHORT the screen is decides four separate things, all written
inline as `[@media(max-height:500px)]` rather than a named variant, and all deliberately not tied
to width or to the layout switch above: a phone held sideways is short regardless of which layout
it lands in. On FINS, `fin-viewer.tsx` uses it to decide whether the Base Length key sits beside
the tail drawing or beneath it. In `design-screen-shell.tsx`, the same query lets the drawing
column scroll instead of clipping unreachable content — added for a phone held sideways (about
390 dots tall on a real iPhone), which lands in the desktop shell above and, unlike a real desktop
window, is short enough to need it (10-SWEEP-2.md). That 390 is the screen; Safari's own bar leaves
the page about 340 dots, and `e2e/phone-rails.spec.ts` proves the scroll at both heights. And on a
short screen the RAILS plot fit follows that same scroll rule rather than competing with it: when
the drawing column may scroll, the three rail cross-sections take the column's width and the column
scrolls, with the coloured key under the last plot (the founder's decision, 2026-09-14, quick
260914-v2v, chosen from four measured fitting rules); on a taller screen they fit to height exactly
as they always have. The third thing is what puts that key row under the plots rather than over
them: on a short screen the RAILS viewer's own cards grow with their content instead of being
pinned to the column's height (`rail-band-editor.tsx`, and `tabbed-panel.tsx`'s `growOnShortScreen`
prop, which only RAILS passes) — still height alone, still written inline. A real desktop window
is never under 500 dots tall, so that rule can never reach a mouse. The fourth is which TOP BAR draws
(Phase 13 item 9d, 2026-09-30 — the founder's call after walking the live site sideways): on a short
screen the phone's compact bar — wordmark, Save, the hamburger menu — replaces the desktop row at any
width, because that row stood about 105 dots tall on a 390-dot screen with the wordmark wrapped onto
two lines. The layout beneath it is still the desktop shell, chosen by width alone; and on a short screen the
same ☰ sheet of eight screen tiles opens as on an upright phone — one row of eight at a desktop-shell
width, four by two below it (width alone). `site-nav.tsx`
and `phone-top-bar.tsx` own that rule, written inline the same way, and `e2e/phone-sideways-top-bar.spec.ts`
proves it on a sideways Pixel 7 and iPhone and proves a tall window of any width still gets the desktop row.

The fifth is ROCKER's top view (quick 261006-qfm, 2026-10-06 — the founder: "it can be a mini display, it's
really just for reference only"): the picked blank seen from above with the board's outline on it, a small
drawing on its own plate over the VIEWER panel's top-left corner on a computer, hidden and shown by a fourth
toolbar button. On a short screen it has no room beside the side view, so it becomes a third tab, TOP VIEW —
and on a narrow one too, by width alone, the same 820 line the layout reads. Both reads happen in JavaScript
(`use-viewer-media.ts`'s `useBelowShellWidth` and `useShortScreen`, written to the exact queries the CSS
rules ship with) because a tab list and an SVG cannot read a CSS variant; they decide React state, never a
layout, and the active tab is derived, so a window crossing the line while TOP VIEW is open lands on VIEWER.
`e2e/rocker-top-view.spec.ts` proves all of it on a computer, an upright phone and a sideways one.

**Phone chrome is tightened under both rules, never a third.** Phase 13 item 9e (2026-09-30, the founder's rule:
"phone real estate is expensive, we need to save all of it" — a computer has room to spare and is untouched)
shrinks every band and gutter around the drawing — the drawing column's paddings, the card frame, the
VIEWER/DATA tab strip (22 dots drawn, a 44-dot touch box on a coarse pointer), the 48-dot top bar — with the
SAME values under the `max-shell` width rule (an upright phone) and the inline short-screen height rule (a phone
held sideways). Two switches, each answering its own question; no "phone" variant exists, and the pointer is not
read for padding (an iPad or a touch laptop keeps its room). A real iPhone's notch is cleared with
`env(safe-area-inset-*)` on the drawing column's right edge and the top bar's ends. `e2e/phone-chrome.spec.ts`
pins the bands on all four phone sizes and the 44-dot touch boxes.

Width picks the layout, pointer picks the sizing, height picks whether a short screen scrolls and
which top bar it gets (and, on FINS only, beside-or-beneath; and, on ROCKER, whether the blank seen from above is a
corner drawing or its own TOP VIEW tab) — and none of the three is ever conflated with another.

## Design findings

- **Sketch findings for shaper** (design decisions, CSS patterns, visual direction) → `Skill("sketch-findings-shaper")`
  — the viewers' drafting grammar, rotating the board in place, the phone's screen tiles and Back + Next, and the
  Board Rack, wings on the TEMPLATE page and a blank's round nose (sketches 001–014, wrapped 2026-10-05 and
  2026-10-14; the sketches themselves are in `.planning/sketches/`).
