# Shaper Assistant

## What This Is

A web app that helps surfboard shapers — hobbyist, professional, and curious surfers — design custom boards. Users set overall dimensions, then shape an outline curve, rocker profile, rail contour, and foil, and place fins, with rail-band dimensions, fin placement, and board volume *calculated* from real shaping formulas rather than just hand-drawn. Designs are saved as named models and can be exported as printable full-size templates. Since v1.6 shapers share boards in the Community Board Shop and the first Pro features exist, behind a mark the founder sets by hand; since v1.7 a shaper can trace a new template over a photo of a real board. Paid tiers come next (v1.8).

## Core Value

The rail-band and fin-placement calculators produce numbers a shaper trusts enough to cut foam to — everything else (visualization, templates, saving) supports that.

## Business Context

- **Customer**: Hobbyist/backyard shapers, professional shapers, and surfers who want to understand board design or brief a shaper for a custom build
- **Revenue model**: Free tier (core design tools) at launch; paid tier (billing/gating) introduced in a later milestone once free-tier usage with real shapers validates what's worth paying for
- **Success metric**: Not yet defined — revisit once free/paid split is scoped
- **Strategy notes**: See `M1`–`M6` build order in Context below

## Current State

**Shipped: v1.7 — Photo Tracing** (2026-12-20, Phase 23: 6 plans, with 8 quick tasks and 1 fast task between v1.6's close and this one)

One feature, built on its own branch before the paywall. On TEMPLATE a Camera button takes a photo of a board shot
from above; the shaper marks its nose and tail in a full-screen Pick the Tips view — zoom, a level line through each
tip, a ×6 loupe — and the photo sits behind the outline, turned straight and scaled so those tips land on the design's
tips, as a see-through guide to trace a new template over. It stays lined up through every zoom, turn and length
change, shows under the WINGS tab too, and can be hidden, faded, cropped to the picked board (with a Crop Width slider
for a busy product shot) or removed. The photo stays on the shaper's device for the visit and is never saved, shared,
exported or printed; /privacy says so. Free for everyone for now; whether it becomes Pro is decided in v1.8. Alongside
on `main`: Millennium Foam's own Shape3D files for 58 of its 61 blanks, Arctic's default rockers, and Safari on a Mac
printing every PDF through its own tab.

Underneath: 16,915 unit tests and 58 production-build browser tests at the last go-live, and the full browser suite
overnight before the first (2,734 passed; every failure passed alone or was explained); no new package; no database
change. Live as main `14dcf49f`.

**Shipped: v1.6 — Premium: Your Brand and Pro Files** (2026-12-15, Phases 19–22: 32 plans, with 37 quick tasks and 18 fast tasks between v1.5's close and this one)

The first features worth paying for, built before anyone can pay, and two more phases the founder added on the way.
A Pro shaper's own logo, name, phone and address print on the order form, in a layout chosen by the logo's shape, and
the logo hangs on the four walls of the 3D shaping bay (Phase 19). Their template comes out as one long sheet for a
24" roll printer, and their board as a STEP solid and a 3D `.dxf` for CAD programs (Phase 20). Every shaper gained the
Community Board Shop: a free shaper's boards are public and a Pro's private until made public, any public board takes
1–5 stars, the twenty best stand under Start a Board, `/shop` lists fifty a page, a card opens a preview with Open as a
Copy, and every signed-in shaper picks a unique display name (Phase 21, tuned by thirteen quick tasks after the
founder's walk). The blank catalogue now reads US Blanks', Marko's and Arctic's own Shape3D files, so 142 of the 230
blanks show the true rocker, deck and outline along their whole length, with Arctic's plug rockers in a chooser on the
Pick a Blank card (Phase 22). Between and around the phases: every slider speaks its name to a screen reader, the
`.brd` import fits bottoms and nose concaves closer, a centre-to-nose rail blend, the order form as a PDF that prints
from the Home Screen app, the Board Rack only as wide as its boards, the app and tab icons, catalogue links on 216
blanks, and the account panel following the app's theme.

Underneath: 16,638 unit tests and the full browser suite (4,323 tests on a computer and two phones) at Phase 22's
go-live gate, with its five desktop failures fixed and the desktop re-run green; eight database migrations
(0013–0020), each applied to production with the founder; no new package. Pro is still a mark the founder
sets by hand on a shaper's account, and the Pro files are made in the shaper's own browser; both change in v1.8. Live
as main `4f9ce6c7`.

**Shipped: v1.5 — Ready for the Shapers** (2026-11-14, Phases 13–18: Phase 13's thirteen items, 82 plans in Phases 14–18, and about 85 quick tasks between and after them)

The app the founder showed to a room of shapers on 2026-10-10, and what was asked of it afterwards. A shaper designs a
whole board in the order it is shaped — TEMPLATE, ROCKER, BOTTOM, RAILS, VOLUME, FINS, SUMMARY, 3D — on curves drawn
by the rule that follows real foam most closely, with a steady taper into each tip; keeps a quiver on the Board Rack;
maps, measures and prints bottom contours; reads a GUIDE card for every control; sees the board as a solid in a
shaping room; and carries it out as files a CNC program opens (DXF, XYZ, STL and an AkuShaper / Shape3D `.brd`).
Since 2026-11-14 a `.brd` also comes in: Open a board file… lays the closest board the app's own controls can make
over the file — outline, rocker, thickness, bottom contours, wings, rails and fins — prints an overview, suggests a
blank from each maker and opens the fit as a new board. Boards run from 4'0" to 12'0" and up to 31" wide from 8'0".
Around the design tool: a Contact page and support@shaperassistant.com, account deletion, a privacy page with
cookie-free visit counts, a friendly error screen, and a phone layout with every band around the drawing cut down.

Underneath: 13,687 unit tests and the full browser suite (1,989 passed on a computer and two phones) green on the
live code (main `ce73ff35`); every calculator change pinned by a record taken from the live commit before it moved;
no database change since the blank picker's stars (migration 0012). The paragraphs below are the milestone's later
phases as they landed.

**Live since 2026-11-10, closed 2026-11-11: Phase 17, BOTTOM.** Between ROCKER and RAILS a shaper now picks a named cut for the nose, center and tail (flat, belly, vee, single or double concave) and 4, 6 or 8 channels on the tail, sees the bottom from above shaded and lined at every 1/16" of depth, slides a cross-section with gauge readings, reads DATA every 6" and a GUIDE card per cut, and prints a BOTTOM CONTOURS page. One foam-off number feeds the litres, the 3D board, the export files and RAILS. The founder walked it on the live site; his two findings were fixed and re-checked the next day: VOLUME says its litres count the finished rail and the bottom contours, channels keep straight walls under the finished rail everywhere, RAILS draws channels on any tail and every concave, and rail lift means the vee or belly alone on RAILS, DATA and the section gauge. The CNC-files check was set aside, not tested, while that export is replaced by a .brd file.

**Live since 2026-11-06: Phase 16, the 3D board and Export 3D Files.** Every board has a 3D screen, last after SUMMARY, a solid in a shaping room, and a zip of DXF, XYZ and STL files for a CNC program. The litres now count that same surface. Shape3D has not opened the files yet, so the export says it is experimental.

**Shipped: v1.4 — Foil the Way a Shaper Cuts It** (2026-09-27, Phase 12, 10 plans)

The foil is now cut the way a planer works. With a blank picked, a constant deck skin comes off
first, parallel to the blank's deck (a Fit & Tip Default, 1/8" out of the box, and a per-board value
on ROCKER); the centre thickness sets the board's bottom under that deck, and the foam down to the
blank's bottom reads as a depth and as planer passes against a Planer Max Depth setting that replaced
Extra Center Thickness; the board's bottom parallels the blank's rocker, so the four rocker numbers
are the blank's own and each 12" station's thickness falls out of it; the tips are thinned last,
inside the last 12", with the deck pinned or the bottom pinned (Tip Style, a saved default and a
per-board choice), and a Fine-tune off choice says which surface a 12" tweak moves. The DATASHEET
shows the foam off the deck and off the bottom at every station and the drawing shades both bands.
A blank fits only if one deck pass and one bottom pass come off at the centre and nothing runs under
1/8" thick. Every board saved under Phase 11 reopens with its five station numbers kept exactly, the
two 12" fine-tunes absorbing the residual.

Underneath: Phase 11's foil pinned in a golden file before anything changed, six named geometry tests
green before any screen moved, saved boards at version 5 with the carry-over decided by the blank's
shape rather than its version stamp, and production migrated (0006) before the merge under the
amended database rule. Verified 11/11, walked 8/8 by the founder on real phones and the live site,
35/35 threats closed. Five verifier questions (the 1/8" floor at thin tips, the carried-over
fine-tune greying, a reason line's wording, the loose saved Deck Skin bound, a stale-tab edge) wait
on the founder and are listed in [12-UAT.md](milestones/v1.4-phases/12-foil-the-way-a-shaper-cuts-it/12-UAT.md), and carried forward below.

Before that, **v1.3 — Rocker from Real Blanks** (2026-09-26, Phase 11, 13 plans): the ROCKER screen
stopped being a hand-drawn curve. A shaper sets a target centre thickness, picks a real foam blank that
fits from three vendor catalogues (162 blanks, 158 pickable), slides the board along it and reads the
rocker, thickness and foil off where it sits in that foam, with five Fit & Tip Defaults on the account and
every older board reopening hand-set. Its full narrative is folded below.

<details>
<summary>Earlier narrative — v1.3 phase 11 and v1.2 phases 8–10 as they landed</summary>

**Shipped: v1.3 — Rocker from Real Blanks** (2026-09-26, Phase 11, 13 plans)

The ROCKER screen stopped being a hand-drawn curve. A shaper sets a target centre thickness, picks a
real foam blank that fits from the US Blanks, Arctic Foam and Marko Foam catalogues (162 blanks in the
database, 158 pickable), slides the board along it, and reads the board's rocker, thickness and foil
off where it sits in that foam: the four rocker numbers and the foam to remove live on every move,
every blank that won't fit listed with a plain reason and the closest blank that fits offered, tip
thicknesses as settings with 12" fine-tunes, and the board drawn inside its blank with the foam to be
planed shaded. Five Fit & Tip Defaults live in the gear menu and follow the shaper's account. Saved
boards moved to version 4 with the blank travelling with the board; every board saved before the phase
reopens hand-set with four rocker sliders; presets start in real (provisional) blanks.

Underneath: PCHIP interpolation with SciPy parity (no overshoot near the nose), levelling to exactly 0,
a fit check at every point, and the brief's four named geometry tests green before any UI. Production
was migrated and seeded BEFORE the deploy, under the database rule the phase's code review amended
(Drizzle names every column on insert). Verified 16/16 with no gaps, walked 7/7 by the founder,
43/43 threats closed, six live checks on www.shaperassistant.com.

**Phase 10 complete (2026-09-12, 11 plans): the whole app on a phone.** The rack’s dialogs, the account controls and the home screen were sized for a thumb, then the app was put in the founder’s hands on a real iPhone — twice. The first walk found what no emulator could: a phone held sideways is ~844 dots wide, not the emulator’s 750, so it crossed the 820px layout switch. A round of fixes tried to make a sideways phone stay a phone; the founder, phone in hand, said it was better as a normal browser, and that stands (D-10). The second walk passed all ten steps on the iPhone and found one thing — the drawing column didn’t scroll on a short screen — fixed the same day and pinned by a test that measures a real scroll. The board card’s picture now has a floor it can never fall below; the RAILS instructions page dropped its sliders on an upright phone; three code-review rounds fixed every finding that could reach a shaper. The Android phone was not walked, by the founder’s explicit call, so PHON-10 closes on the iPhone’s evidence alone.

**In progress: v1.2 — Rails Finished, Phone Ready.** Phase 9 complete (2026-09-09, 9 plans): the
five design screens work on a phone. One shared shell stacks each screen — the drawing pinned at
the top, the controls scrolling beneath, a slim top bar and a six-tab bottom bar — below an 820px
width switch, while a separate pointer switch sizes every control for a thumb on any touch device.
The outline's five points and the rocker's four handles drag under a finger with a readout card
beside it, a tap picks a point so it can be shaped from the edge of the screen, and the card keeps
off the curve. Playwright now runs the phone layouts on iPhone and Android profiles plus a desktop
pass with five reference screenshots that prove nothing moved for a mouse, and a production-build
suite that catches what the dev server's StrictMode hides. The founder's UAT passed 7/7 after two
gap plans (visible keyboard focus everywhere; a plain note in place of a Print button that iOS will
not honour from a Home-Screen app), security verified 47/47, and the same day's quick tasks pulled
part of Phase 10 forward (phone home screen, the Summary previewed and printed true from a phone,
the app renamed Shaper Assistant at shaperassistant.com). Phase 10, the whole app on a phone, is
next.

Before that, Phase 8 (2026-09-08, 9 plans): the
rails screen is finished. It has the INSTRUCTIONS tab the prototype always had — a live example
rail a shaper can flip between Flat and Domed, every mark named beside it, and a plan-and-side
view of the whole board showing where the nose, centre and tail sections sit — plus "View Full
Sized", the rail cross-section at 1:1 on screen and on a landscape printed page with a 2 in /
50.8 mm check bar, and an "Include Rail Band Instructions in Print" preference that folds the
reference sheet into the order form as a third page in either system. The shaper's own UAT passed
seven of ten tests; the three failures (the full-sized print sat half off the page, Metric axis
numbers collided on the small example rail, US Letter printed blank pages around the order form)
were closed by three gap plans and re-measured with headless Chrome. Phase 9, the design screens
on a phone, is next.

</details>

**Shipped: v1.1 — Imperial vs Metric** (2026-09-06, Phases 5–7, 21 plans)

A shaper picks Imperial or Metric from the gear menu and the whole app follows: the setup screen's
preset and rack cards, all five design screens, and everything that comes out of a printer — the
Summary order form, the Overview Sheet, the Full Sized Template and the Paper Saver. Metric is
all-metric, split into two families of number: dims (length, widths, headline thickness) in
centimetres to one decimal, and marks (rail bands, rocker heights, foil stations, every fin
placement figure) in whole millimetres. Litres are litres in both. The choice is saved on the
shaper's account and follows them across devices; signed out, the browser remembers it alone.

Underneath, nothing changed: every board is still stored in metric millimetres, and the preference
lives outside a saved board's own data, so switching systems can never rewrite a design. A shaper
who never opens the chooser gets byte-for-byte the app they had before — proven by rebuilding every
Imperial PDF from the pre-milestone commit and finding all 68 pages identical.

Before that, **v1.0 — the design tool, in inches** (2026-08-29, Phases 1–4): the Claude Design
prototype ported into a real Next.js app and live on Vercel, with accounts and saved designs,
verified geometry math, live volume, printable full-size templates, and the rocker and foil editors.

Archives: [v1.7](milestones/v1.7-ROADMAP.md) · [v1.6](milestones/v1.6-ROADMAP.md) · [v1.5](milestones/v1.5-ROADMAP.md) · [v1.4](milestones/v1.4-ROADMAP.md) · [v1.3](milestones/v1.3-ROADMAP.md) · [v1.2](milestones/v1.2-ROADMAP.md) · [v1.1](milestones/v1.1-ROADMAP.md) · [v1.0 phases](milestones/v1.0-phases/)

## Current Milestone: v1.8 Turn on Pro

Opened 2026-12-20 on branch `turn-on-pro` at the founder's word ("let's start v1.7 Turn on Pro using GSD there's a lot to
discuss here" — renumbered v1.8, since photo tracing took v1.7). The build guide's M5. Phases are numbered from 24.

**So far (2026-12-24):** Phases 24–26 of nine are done. Stripe is set up in test mode; one tier table and one reader decide
every lock, and Pro is held in the app's own account record instead of a mark in Clerk; the STEP file, the 3D .dxf, the
One Long Sheet and the .brd are made on the server. Live as main `469dacb6` in the interim state: every signed-in shaper
has every Pro feature until charging starts.

**Since then (2026-12-28):** Phase 27 (the names FAIR, GOOD and EPIC, the pricing page and the padlocks) went live on
2026-12-26. Phase 28 (saved-board limits: 3, 25 and 100 boards, checked on the server wherever a board is made, and no board
ever deleted, hidden or published by a change of plan) is done and walked by the founder, and goes live together with
paying. Phase 29 (paying) is being built.

**Goal:** Let shapers pay for Shaper Assistant through a simple three-tier plan — a free tier plus a low-volume and a
high-volume paid tier — that feels like great value: cheap enough that people leave auto-pay on, priced so the app is
profitable and never looks cheap.

**Research first** (the founder asked for it, 2026-12-20; builds on `research/pricing-tiers-2026-11-15.md`):
- Which model fits — subscription (his leaning) against a one-time fee, donations, or a short pass for the backyard shaper
  who plans one board and is done for a year; monthly as standard with an annual discount
- What Shape3D, AkuShaper and similar apps charge, against his $5–7 and $10–15 a month idea
- The free tier — a 7-day trial of most features, or basic features with no time limit (no Advanced menus, no full-size
  template or order form printing — the Overview Sheet allowed — and 3 saved boards that stay public)
- The low-volume tier (most or all printing, perhaps the Advanced menus, X boards with Y private) and the high-volume
  tier (every 3D file export and import, branding, all printing, private boards — a number or realistically unlimited);
  smaller lines to weigh, such as one fin model per setup on Free and no BOTTOM contours on Free
- How many saved boards per tier the database carries safely, and friendlier, fun tier names that say "a few boards" and
  "a lot of boards" in place of Backyard and Pro
- What running it costs (Vercel's paid plan, Neon, Clerk, card fees) — the floor under a profitable price

**Target features** (scope settled after the research):
- A pricing page, checkout through Clerk Billing and Stripe, monthly with an annual discount, managing and cancelling a plan
- Every tier limit enforced on the server, including the Pro files built on the server (to-do 2026-12-10)
- What happens to a shaper's boards beyond the limit, their private boards and their logo when they drop a tier or cancel
- A founders' reward for everyone with an account before billing goes live: their choice of free months on the
  low-volume tier or a big discount on the high-volume tier, a founders' price kept as long as the account never lapses,
  and every board they have already saved kept
- The accounts the founder marked Pro by hand carried onto the new tiers
- Terms and privacy pages rewritten; the terms say plainly that prices and which features sit in which tier may change
  at any time
- A full run-through with Stripe's test money (buy, unlock, cancel, re-lock) before real cards are taken

**Progress:**
- **Phase 24, complete 2026-12-21 (Stripe confirmed and set up in test mode; verified 4/4, not yet merged to main):** the
  founder made the Shaper Assistant Stripe account (a US sole proprietor); Managed Payments showed "Ready to use" on the
  live account and in the sandbox the same day, and Stripe's support answered all twelve questions
  (`24-STRIPE-ANSWERS.md`). The sandbox holds both tiers' eight prices (normal and founders' half price, monthly and
  yearly, tax added on top, made by `scripts/stripe-catalog.ts`) and two plan-changing setups; four test checkouts read
  back 20% UK VAT, 19% German VAT and $0.00 for California until 2027-01-01, with the bank's extra check passed; a
  founding shaper stayed on founders' prices through three changes of plan. The test key lives only in Vercel's
  Development environment; the live site is untouched. First new package since v1.5: `stripe` 23.4.0, used only by the
  two scripts. Found and carried as to-dos: a change of plan bills nothing on the day; the founders' choices after day
  60; two safeguards before the live run; free accounts and discount codes (the founder's ask). Two decisions before any
  live price: tax inside the price for UK and EU buyers, and one product or two for US tax.

**Key context:** Shaper Assistant is marketed as a planning tool a surfer can also use to show a shaper what they want
from a custom order, not only a tool for people who shape. A white-label copy for shops (their blank models, logo and
colours) is researched as a future offer — most likely its own later milestone.

<details>
<summary>How v1.7 opened and grew — Phase 23 as it landed</summary>

Opened 2026-12-18 on its own branch, `photo-trace`, at the founder's word: "Lets start this on it's own branch, before I
add a paywall", then "make it a full phase" and, for Turn on Pro, "Own small milestone" — so billing moved to v1.8. The
design was settled the same day in sketch 028 (winner C, with A's full-screen pick view).

- **Phase 23, complete 2026-12-19, live 2026-12-20 (main `945f5888`):** the Camera button, the Photo Guide menu, Pick the
  Tips, the photo fitted to the tips under TEMPLATE and WINGS, its lifetime and the walk that proves it goes nowhere
  else. Verified 9/9; the founder approved it at his look with one change — Crop to This Board a hard band with its soft
  edge wholly outside the board ("it just shouldnt' bleed softness onto the board"). Merged with the live Millennium
  blanks before the push.
- **After his look on the live site, 2026-12-20 (main `14dcf49f`):** the arrow keys move the last tip touched (quick
  261220-j91); a Crop Width slider, a loupe a quarter bigger and the arrow-keys tip ringed on a computer (quick
  261220-k0m) — "works great". He set aside a crop worked out from the template's width ("the photo could be of
  anything") and dropped background removal ("drop background removal").

</details>

<details>
<summary>Carried forward — what v1.7 leaves for later milestones</summary>

- **Billing (v1.8, Turn on Pro):** Clerk Billing; until then Pro is the founder's hand-set mark.
- **The Pro files on the server** before paid tiers launch (to-do 2026-12-10, major).
- **Photo tracing: free or Pro** — the founder decides in v1.8 (D-14). Photo tracing for ROCKER from the side view in
  the same photos stays an idea, not asked for.
- **The four other to-dos carried from v1.6** — quad and five-fin setups in a `.brd`, belly bottoms and Symmetrical rails
  in the `.brd` import, the iPhone board-file preview tests that stall under one build tool, and Phase 22's leftovers.

</details>

<details>
<summary>How v1.6 opened and grew — Phases 19–22 as they landed</summary>

Opened 2026-12-07 on branch `premium-branding` at the founder's word: "Let's start a GSD phase on its own branch for a
user uploading their own logo and contact info for personalized branding. This will be a premium feature." The first
paid features, built before billing (M5) so there is something worth paying for when it switches on.

- **Phase 19, live 2026-12-08 (main `927851ea`):** a Pro shaper's logo, company or shaper name, phone and address,
  entered once on the account, printed on the order form in one of two layouts (a wide logo above the lines, a tall or
  square one beside them) and hung on all four walls of the 3D shaping bay, with an optional second logo for the walls;
  a free shaper's sheet and room unchanged. Production carried migrations 0014 and 0015 before the deploy.
- **Phase 20, live 2026-12-10 (main `263eb37f`):** the Full Sized Template as one long sheet for a 24" roll, Export
  STEP File and Export 3D .dxf File, all three Pro. Fusion 360 measured a channelled board's STEP wrong; fixed the same
  day (quick 261210-iuj).
- **Phase 21, added 2026-12-10 at the founder's choice over a new milestone, live 2026-12-12 (main `d962fa62`):** the
  Community Board Shop, folding in the community-rack to-do of 2026-11-15. A display name for every signed-in shaper
  came in during the build ("Let's not allow anonymous actually.", 2026-12-12); the founder's live walk with a second
  account passed on 2026-12-14, and thirteen quick tasks tuned the preview, the score and the marks through 2026-12-15.
- **Phase 22, added 2026-12-14 ("I would like to do an update to the high res blank info first"), live 2026-12-15
  (main `e7494d95`):** the makers' own Shape3D curves for 142 of the 230 blanks, the files git-ignored and never
  shared; production migrated (0020) and seeded by the founder from a connection file of his own, since Vercel now
  hides the Postgres URLs.

</details>

<details>
<summary>Carried forward — what v1.6 leaves for later milestones</summary>

- **Billing (v1.8, Turn on Pro — planned as v1.7 until photo tracing took that number):** Clerk Billing; until then Pro is the founder's hand-set mark (`{"plan":"pro"}` in
  Clerk public metadata).
- **The Pro files on the server** before paid tiers launch (to-do 2026-12-10, major).
- **More blanks from the makers' files** — Millennium's when they arrive, and the 88 blanks that still read as printed;
  the seven new blanks' store links (Phase 22 leftovers to-do).
- **The `.brd` import and export** — quad and five-fin setups (waits on a quad file saved from a licensed AkuShaper),
  belly bottoms and Symmetrical rails.
- **The iPhone board-file preview browser tests** that stall under the webpack dev server (to-do 2026-12-15).

</details>

<details>
<summary>Carried forward — what v1.5 left for later milestones</summary>

- **Free/paid tier gating** (Clerk Billing): the build guide's M5, after the Oct 10 showing (M4) tells the founder what's worth paying for. The first candidate feature is branding the order form with a shaper's own logo and contact details (todo, 2026-09-06). The full M5 list is at the foot of 13-SPEC.md.
- **Public sharing / model gallery** — build-guide milestone M6
- **A realistic surfboard flow for the foil and rocker curves** (todo 2026-09-28, major): never a hump near a tip, no kinks, no overshoot at the nose. It is its own phase after the Oct 10 showing, by the founder's decision, and it may revisit the PCHIP lock on the founder's call. It folds in the 2026-09-26 smoother-rocker todo. The blank-maker tick boxes shipped as quick task 260926-wmf on 2026-09-27
- **Pages and prints still open** — the Summary should carry the tip thicknesses and the deck and bottom passes, a Contacts page, and a link from a picked blank to its maker's catalogue page (todos 2026-09-26 and 2026-09-27) — now Phase 13 items 8, 10 and 9
- **Five founder questions from Phase 12** — answered 2026-09-28 as Phase 13 item 4: the floor is raised to 1/4" (and the lowest tip setting with it), the Phase 11 carry-over is accepted, the floor's reason line is reworded by cause, the Deck Skin control opens to none–1" (the founder's cap; saved boards keep accepting 0–50 mm), and the stale-tab edge is accepted. The curves' realistic flow is its own phase after Oct 10
- **Drop the retired `extra_center_thickness_mm` column** — its own quick task now that v1.4 is deployed: remove it from the schema, deploy, then generate and run the DROP on production (D-19; the expand-first rule in CLAUDE.md) — done 2026-09-27 as Phase 13 item 3 (quick 260927-qrn, migration 0008 on both databases)
- **The four presets' provisional blank picks** — chosen by rule in v1.3 and still marked provisional; their litres moved again under v1.4's parallel foil (D-17: Shortboard 30.2 L, Fish 35.4 L, Midlength 51.5 L, Longboard 75.3 L); done 2026-09-28 as Phase 13 item 5: the founder's own US Blanks picks (Shortboard 6'3"RP — first 6'3"EA, changed the same day —, Fish 5'10"RP, Mid-length 7'4"SP, Longboard 9'3"Y), their litres checked against item 7's real boards
- **Retroactive coverage on v1.1** — a security pass for Phase 5 (it added a database table and a server action) and Nyquist validation for Phases 5–7, none of which was run — folded into the full security review before M5's live keys

</details>

## Requirements

### Validated

- [x] User can set overall board dimensions (length, width, thickness) as the starting point for a design — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] User can shape an outline curve within those dimension bounds — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] App calculates rail band dimensions (thickness/apex/tuck at each station) derived from outline + rocker — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] User can place fins using compiled placement formulas (rule-of-thumb and derived equations) per fin system/configuration (single, thruster, quad, twin/2+1) — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] App calculates board volume (litres) live from the shaped geometry — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] User can view a 2D visualization of outline, rocker, rail, and fin placement — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] UI displays measurements in inches and litres while data is stored in metric internally — Validated in Phase 1: Foundation — Port & Deploy the Design Tool
- [x] User can sign up, log in, and reset their password (email/password and Google via Clerk) — Validated in Phase 2: Accounts & Saved Designs
- [x] User can save a design as a named model, reopen it, and see their list of saved models (plus rename, duplicate, delete from the rack) — Validated in Phase 2: Accounts & Saved Designs
- [x] User can export/print a full-size template of the board design, tiled across pages — Validated in Phase 3: Volume, Templates & Verified Math (ruler-verified 1:1 scale, alignment-box tiling, shaper marks, plus a one-page Overview Sheet; geometry suites gate every push via GitHub Actions)
- [x] User can define a rocker curve (nose/tail rocker profile) — Validated in Phase 4: Rocker & Foil Editors (five-station rocker on a fold-back-proof monotone spline; adjustable by slider, typed imperial fractions, or dragging the curve; per-preset rocker character; survives save/reopen)
- [x] User can define a foil (thickness distribution along the board) — Validated in Phase 4: Rocker & Foil Editors (five-station foil drives the rail-band thickness through a default-on link and feeds a Simpson-integrated cross-section volume validated within 1.01% of a published blank; one litres figure quoted on every screen)
- [x] User can choose Imperial or Metric from the settings menu; the choice is saved on their account and remembered per browser when signed out — Validated in Phase 5: The Units Chooser (gear-menu chooser, account column with per-browser fallback, setup screen's preset and rack cards follow)
- [x] Every measurement on the five design screens (sliders, typed entry, callouts, tables) reads in the chosen system — cm for length and widths, mm for rail band, rocker and foil values, litres for volume either way — Validated in Phase 6: The Design Screens in Metric (one display boundary in lib/geometry/measure-display.ts; every design-screen file pinned converted by the units-isolation ledger; fin placement numbers read as whole-millimetre marks after the shaper's UAT decision; UAT 18/18, security 34/34)
- [x] Everything a shaper prints — the Summary order form, the Overview Sheet, the Full Sized Template and the Paper Saver — reads in the chosen system, with 1:1 templates still measuring dead true against a ruler — Validated in Phase 7: Metric on Paper (all four print surfaces pinned converted by the units-isolation ledger; the scale-check square stays exactly two inches in both systems but is captioned 50.8 mm in Metric; every Imperial page byte-identical to the pre-milestone build; UAT 9/9)
- [x] User can read the rails screen's INSTRUCTIONS page — a live example rail with every mark named — and fold that sheet into what they print — Validated in Phase 8: The Rails Screen, Finished (INSTRUCTIONS tab with a Flat/Domed example rail and its callouts; "Include Rail Band Instructions in Print" saved on the account with a per-browser fallback; the sheet prints as the order form's third page in either system, and unticked output is byte-identical; UAT 7/10, the three gaps closed and re-measured)
- [x] User can view the rail cross-section at actual size on screen, and see where each rail section sits along the board outline — Validated in Phase 8: The Rails Screen, Finished (View Full Sized dialog with a 2 in / 50.8 mm check bar, true size on screen and on a landscape printed page; plan-and-side reference figure with a nine-item legend)

- [x] User can shape a board on the five design screens from a phone — stacked layout, thumb-sized controls, outline and rocker points that drag under a finger, drawings that use the full width — with desktop mouse and keyboard behaviour unchanged, all proven by Playwright on iPhone and Android profiles — Validated in Phase 9: The Design Screens on a Phone (PHON-01…06, TEST-01; UAT 7/7 after two gap plans; security 47/47)
- [x] User can see the board as a 3D surface in a shaping room and export it as files for a CNC program — Validated in Phase 16: 3D Board and CNC Export (Shape3D import not yet tested)
- [x] User can map, measure and cut the bottom of the board: a named cut for the nose, center and tail and 4, 6 or 8 channels, drawn from above and in section, tabled every 6", printed, and counted in the litres, the 3D board and RAILS — Validated in Phase 17: BOTTOM (walk-through 10 of 11 passed; the CNC-files check set aside, not tested)
- ✓ User can do everything else the app does from a phone — sign-in, the rack, the summary — with the whole trip proven in a shaper's hand on a real iPhone (Android walk skipped by founder decision D-12) — v1.2, Phase 10: The Whole App on a Phone (2026-09-12)

- ✓ User can set a target centre thickness, pick a real blank that fits, slide the board along it and read the board's rocker, thickness and foil off the foam — every blank that won't fit shown with why, five Fit & Tip Defaults saved on the account, older boards reopening hand-set — v1.3, Phase 11: Rocker from Real Blanks (2026-09-26; the spec's sixteen requirements R1–R16 verified 16/16, UAT 7/7, security 43/43, six live checks)

- ✓ User can cut a board from its blank the way a planer works — a constant deck skin off the deck, the bottom planed down to centre thickness with the foam to remove shown as planer passes, the bottom parallel to the blank's rocker so the four rocker numbers are the blank's own, tips thinned last inside the last 12" with a pin-deck or bottom choice, Deck Skin, Planer Max Depth and Tip Style as saved defaults, and every Phase 11 board reopening with its five station numbers kept — v1.4, Phase 12: Foil the Way a Shaper Cuts It (2026-09-27; R1–R11 verified 11/11, UAT 8/8, security 35/35, production migrated before the deploy)

- ✓ User can see the app is safe, tidy and ready to listen: a patched framework, a contact page and support address, account deletion, a privacy page with cookie-free visit counts, a friendly error screen — and an order form that carries the planer passes — v1.5, Phase 13: Ready for the Shapers (2026-09-27 → 2026-10-10; closed 2026-11-14)

- ✓ User can trust every curve to flow the way a real board does: blank and hand-set curves drawn by the square-root rule, and a steady taper into each tip from a Thinning Start that is automatic or set by hand — v1.5, Phase 14: Realistic Surfboard Flow (2026-10-02)

- ✓ User can keep a quiver on the Board Rack: boards standing sideways at one true scale, turning their real turn, in the order the shaper sets — v1.5, Phase 15: The Board Rack (2026-10-06)

- ✓ User can see the board as a solid in a shaping room and export it for a CNC program (DXF, XYZ, STL and an AkuShaper / Shape3D `.brd`) — v1.5, Phase 16: 3D Board and CNC Export (2026-11-06) and the `.brd` export (2026-11-12)

- ✓ User can map, measure and cut bottom contours: a named cut for nose, centre and tail and 4, 6 or 8 channels, one foam-off number read by the litres, the 3D board, the files and RAILS, on screen and on paper — v1.5, Phase 17: BOTTOM (2026-11-11)

- ✓ User can read a GUIDE card for every control on TEMPLATE, ROCKER, RAILS, VOLUME and FINS — the board's own drawing with one setting pushed, two sentences and a How to shape note — v1.5, Phase 18: A GUIDE on Every Page (2026-11-10)

- ✓ User can open an AkuShaper or Shape3D `.brd` as a board (the closest fit of the app's own controls, with a printed overview), and design boards from 4'0" to 12'0" and up to 31" wide — v1.5, quick tasks 261113-d9b … 261114-118 (2026-11-14)

- ✓ A Pro shaper can put their own logo, name, phone and address on the order form, in a layout chosen by the logo's shape, and their logo on all four walls of the 3D shaping bay, while a free shaper's sheet and room stay as they were — v1.6, Phase 19: Your Brand on the Order Form and in the Shaping Bay (2026-12-08; R1–R5, the lapse of a real Pro account accepted untried at the founder's word)

- ✓ A Pro shaper can print the full-size template as one long sheet for a roll printer and export the board as a STEP solid and a 3D `.dxf` for CAD programs — v1.6, Phase 20: Pro Files (2026-12-10; Fusion 360 does not draw the `.dxf`'s mesh, accepted)

- ✓ User can share boards in the Community Board Shop: free boards public and Pro boards private until made public, 1–5 stars, the twenty best on the home page, fifty a page on `/shop`, a preview with Open as a Copy, Report and the founder's Hide, and a unique display name for every signed-in shaper — v1.6, Phase 21: Community Board Shop (2026-12-12; verified 14/14, the founder's five live checks passed 2026-12-14)

- ✓ User can pick a blank whose rocker, deck and outline are the maker's own curves along the whole length — 142 of the 230 blanks, with Arctic's plug rockers in a chooser — v1.6, Phase 22: High-Res Blanks from the Makers' Shape3D Files (2026-12-15; verified 5/5, 27/27 rulings)

- ✓ User can trace a new template over a photo of a real board: a photo shot from above, its nose and tail marked in a full-screen Pick the Tips view, shown see-through behind TEMPLATE's outline and under WINGS with its tips on the design's tips, hidden, faded, cropped or removed — and never leaving the device — v1.7, Phase 23: Trace a Template from a Board Photo (2026-12-19, live 2026-12-20; verified 9/9; the arrow keys and Crop Width added by quicks 261220-j91 and 261220-k0m)

### Active

_(v1.8 Turn on Pro — requirements to be defined in REQUIREMENTS.md after the research)_

### Out of Scope

- CNC file export — this tool is explicitly for hand shapers working foam by hand, not CNC-cut boards
- 3D visualization — good v2 idea, not needed to prove out the core calculators
- Brand-specific fin box geometry (e.g. exact FCS2/Futures cutout templates) — v1 fin placement calculates *where* fins go by system/configuration, not brand-specific box cutting geometry
- Free/paid tier gating (Clerk Billing) — deferred until real shapers have used the free version and it's clear what's worth paying for (build guide milestones M4–M5) — no longer out of scope: the Pro features were built in v1.6 and billing is v1.8, Turn on Pro
- Public sharing / model gallery — deferred alongside billing (build guide milestone M6) — built early, at the founder's choice, as v1.6's Community Board Shop (Phase 21)
- Keeping, sharing or printing a traced photo — a template photo stays on the shaper's device for the visit and is never saved, sent, exported or printed (v1.7, Phase 23 D-16, D-18)
- Background removal for a traced photo — dropped by the founder on 2026-12-20 after trying Crop Width ("drop background removal"); Crop to This Board and its Crop Width slider do that job
- A crop band worked out from the template's width — set aside by the founder on 2026-12-20 ("the photo could be of anything"); the shaper sets Crop Width by hand

## Context

**After v1.7 (2026-12-20):** 16,915 unit tests (Vitest, 344 files) and 58 production-build browser tests at the last go-live; the full browser suite overnight before Phase 23 went live (Playwright, on a computer and two phones: 2,734 passed; of 80 failures 61 passed alone and the rest were explained — the known iPhone `.brd` preview stall under one build tool and two slow or cold iPhone tests); photo tracing on TEMPLATE and WINGS, free for everyone and held in the browser alone; 61 Millennium blanks, 58 of them from the maker's own files; no new package; no database change; live at shaperassistant.com as main `14dcf49f`.

**After v1.6 (2026-12-15):** 16,638 unit tests (Vitest, 333 files) and the full browser suite (Playwright, 4,323 tests on a computer and two phones; its five desktop failures fixed and the desktop project re-run green, 1,093 passed) at Phase 22's go-live gate, and 54 production-build browser tests; Pro features behind a mark the founder sets by hand in Clerk; the Community Board Shop at `/shop`; 230 blanks, 142 of them from the makers' own files; eight new database migrations (0013–0020); no new package; live at shaperassistant.com as main `4f9ce6c7`.

**After v1.5 (2026-11-14):** 13,687 unit tests (Vitest, 232 files) and the full browser suite (Playwright: 1,989 passed on a computer and two phones, run on the branch at the close) green; eight design screens (TEMPLATE, ROCKER, BOTTOM, RAILS, VOLUME, FINS, SUMMARY, 3D); four blank makers in the catalogue; boards 4'0" to 12'0"; a `.brd` opens as a board and the `.brd` export carries the fins; runtime packages added this milestone: `three` (the 3D board), `@vercel/analytics`, `react-markdown` and `remark-gfm`; one new public read-only address, `/api/blank-catalog`, cached for an hour; live at shaperassistant.com as main `ce73ff35`.

**After v1.4 (2026-09-27):** 3,043 unit tests (Vitest, 76 files) and 360 browser tests (Playwright, the full suite run on `main` at the close) green; the foil is cut the way a planer works, with Deck Skin, Planer Max Depth and Tip Style on the account (seven Fit & Tip Defaults) and saved boards at version 5; no new runtime dependency (R11); live at shaperassistant.com. Three todos filed during the milestone and still pending (a picked blank's catalogue page; the Summary's tip thicknesses and deck/bottom passes; a Contacts page); the bare-fraction parser bug 12-02 found was fixed by quick task 260927-ef8 the next morning, and the blank-maker tick boxes shipped as 260926-wmf.

**After v1.3 (2026-09-26):** 2,865 unit tests (Vitest) and 293 browser tests (Playwright) green; 162 real blanks (158 pickable) in the database, seeded from three vendor CSVs; the ROCKER screen reads rocker, thickness and foil off a real blank; no new runtime dependency (D-20); live at shaperassistant.com. Three todos filed at close (manufacturer tick-boxes; a smoother drawn curve without changing the numbers; the foil-from-real-shaping model).

**After v1.2 (2026-09-12):** 2,463 unit tests (Vitest) and 225 browser tests (Playwright: iPhone, Android, desktop projects, five desktop screenshot baselines) green; the whole app usable on a phone; live at shaperassistant.com. Open backlog and deferred bookkeeping are listed in STATE.md's Deferred Items.

**Current state (Phase 2 complete, 2026-08-28):** The app is live at
https://www.shaperassistant.com, auto-deploying from `main`, with accounts and saved designs
working end to end. A shaper can sign in (email/password or Google via Clerk), design a board,
and have it autosave to their own rack — named models they can reopen, rename, duplicate, and
delete. Sign-in is a nudge, never a gate: every design tool works signed out. Data lives in
Neon Postgres (two branches — production for the live site, a copy-on-write development branch
for local work), every read and write ownership-scoped, with a 20-threat STRIDE register fully
closed (02-SECURITY.md). Rail-band and fin-placement math remains pure TypeScript under `lib/`
pinned against golden fixtures. Next: Phase 3 — tested geometry, live volume, printable
templates ("the math is right").

- Originated from the founder shaping a board with his son and hitting a wall: no good resource for where to start on templates, or how to place fins and shape rail contours for what they were picturing.
- The founder has already compiled a library of fin-placement formulas — some rule-of-thumb, some complex equations derived from tables — sourced from semi-published shaping resources, organized per fin system/configuration.
- Existing competitor **iShaper** already handles printable templates reasonably well. This app's differentiation is the *calculators* (rail band from outline+rocker, fin placement from compiled formulas) — not competing on template drawing alone.
- The founder already built a working prototype of the design tool in Claude Design (a single self-contained page) that includes the rail-band and fin-placement calculators — the "secret sauce." It will be ported into this repo as reference/ and rebuilt as a proper Next.js app; the geometry logic is expected to transfer, not be re-derived from scratch.
- The founder is following a written field guide ("Shaping Bay to Production") for taking the prototype to a real, deployed app. It prescribes a milestone order: **M1** live+saving (port prototype, deploy, accounts, persistence) → **M2** the math is right (tested geometry, volume, templates) → **M3** shaper features (rocker/foil editors, fin placement UI, saved-model rack) → **M4** invite real shapers, free for everyone → **M5** turn on Pro (billing/gating) → **M6** depth (exports, sharing, gallery). This roadmap covers M1–M3; M4–M6 are future milestones.
- Repo was empty at project init — this is a greenfield build from GSD's perspective, even though a working prototype exists outside the repo and will be ported in during Phase 1.

## Constraints

- **Geometry math**: All geometry math (outline, rocker, rail band, foil, fin placement, volume) must live in pure TypeScript files under `lib/`, with unit tests — the calculators are the core value proposition, so their correctness must be verifiable in isolation from UI code
- **Units**: UI displays the shaper's chosen system — Imperial (feet-inches and fractions) by default, or Metric (cm and mm) from milestone v1.1 — with litres for volume either way; all data is stored in metric internally and every conversion goes through `lib/geometry/units.ts` — for internal precision/consistency while matching how each shaper reads a tape measure
- **Audience**: Users are shapers and surfers, not developers — UI must be approachable to non-technical users, and changes/explanations should be communicated in plain English
- **Tech stack**: Prescribed by the founder's build guide — Next.js (latest, App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui; Neon Postgres via Drizzle ORM; Clerk for auth (Clerk Billing later for subscriptions); hosted on Vercel; Vitest for unit tests, Playwright for e2e; domain email on Zoho Mail (support@shaperassistant.com), chosen by the founder 2026-09-29 — not to be substituted without discussion

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Differentiate on calculators (rail band + fin placement), not template drawing | iShaper already covers templates well; the real gap is trustworthy calculation | — Pending |
| v1 fin placement is system/configuration-based (single, thruster, quad, twin/2+1) using compiled formulas, not brand-specific box geometry | Founder already has formulas ready to encode; box-specific geometry is a larger scope for later | — Pending |
| Rail contour calculator included in v1, not deferred | Rail contour was one of the two original pain points alongside fin placement | — Pending |
| Free/paid tier gating and public sharing deferred to v2 (post M3) | Founder's build guide recommends validating the free tier with real shapers before building billing and sharing infrastructure | — Pending |
| Geometry math in pure TypeScript under `lib/` with unit tests | Calculation correctness is the core value; must be testable independent of UI | — Pending |
| UI in inches/litres, internal storage in metric | Match shaper mental model in the UI while keeping consistent internal precision | — Pending |
| Adopt prescribed stack (Next.js/TypeScript/Tailwind/shadcn, Neon+Drizzle, Clerk, Vercel, Vitest+Playwright) | Founder's build guide specifies this exact stack with rationale (Vercel+Next.js integration, Claude Code's familiarity with these tools) | — Pending |
| Existing Claude Design prototype ported into repo during Phase 1, not rebuilt from scratch | Prototype already implements the rail-band and fin-placement "secret sauce" calculators | — Pending |
| Sign-in is a nudge, never a gate — all design tools work signed out | Shapers should feel the tool's value before being asked for an account; enforced mechanically by `lib/auth/open-access.test.ts`, which fails if any route guard appears | Working (Phase 2) |
| Autosave (debounced, with failure backoff) instead of manual-save-first | A shaper mid-design shouldn't lose work to a forgotten button; save state shown in the nav, dirty only clears when the server confirms the latest snapshot | Working (Phase 2) |
| Delete has no trash/undo — a typed-name confirm is the safety (D-13) | Keeps v1 simple; recorded as an accepted risk (AR-02-02) so a later phase revisits it deliberately | Accepted (Phase 2) |
| Two Neon branches: production + copy-on-write development; code deploys before production migrates | Local work can never touch a real shaper's boards, and the live site always understands the schema it reads | Working (Phase 2) |
| Units chooser reads Imperial vs Metric, not inches vs cm | The choice is a measuring system, not a pair of units: feet-inches and fractions on one side, cm and mm on the other (founder, v1.1 kickoff) | Validated (Phase 5) |
| Metric is all-metric, length included: cm for length and widths, whole mm for rail band, rocker and foil values | One rule, the way Shape3d and BoardCAD switch; mm is what a metric tape measure reads at small sizes | Validated (Phase 6) — amended: fin placement numbers (off-tail, off-rail, toe-in, base length, toe-aim distances) are whole-mm marks too |
| Units preference lives on the account, with a per-browser fallback when signed out | Follows the shaper across devices; sign-in stays a nudge, never a gate | Validated (Phase 5) |
| Fin placement numbers are millimetre marks, board dims stay centimetres | Shaper decision during Phase 6 UAT: a fin's distance off the tail, off the rail, its toe-in and base length are read off a rule on the blank, so they read in whole mm like every other mark; board length and tail width stay the cm dims they are everywhere else (supersedes Phase 6 D-01) | Validated (Phase 6, plan 06-08) |
| The Summary order form stays part-metric until Phase 7 | Its own dims block, thickness, size line and fin rows are the same component on screen and on paper; Phase 7 (PRNT-01) converts every printed output together rather than splitting the order form across two phases | Accepted (Phase 6 UAT, deferred follow-up) |
| The printed scale-check square stays two inches in both systems | It is a calibration reference measured with a ruler, so it must agree with what is actually drawn; only its caption changes, making `50.8 mm` the app's one millimetre value that carries a decimal | Validated (Phase 7, plan 07-01) |
| A unit is carried once per line of running text; a value alone in its own box carries its own | The Full Sized Template's wrapped dims row takes `cm` once at the end while the order form's seven bordered cells each take their own — the same numbers, formatted two ways, on purpose | Validated (Phase 7, plans 07-01 and 07-04) |
| A phone gets three independent switches, never conflated: width picks the layout (820px), pointer picks control size and whether the rotate button exists at all, height picks whether FINS' key sits beside or beneath the plot | A touch laptop at 1280px must not get the phone stack, a narrow desktop window must not get finger-sized controls, and a phone held sideways lands on both sides of the width switch while being short on both | Validated (Phase 9, quick tasks 260909-h3g and -hmn) |
| Tap to pick a point, then shape it from anywhere on the drawing; the readout card follows the finger and stays off the board | The founder's thumb and its card covered the very curve being shaped; the drag solver stays board-millimetre only and a pinned angle (diamond tail) is never written back | Validated (2026-09-09 quick tasks 260909-ktq, -oge, -ok2) |
| The Home-Screen print note fires only on iOS (`-webkit-touch-callout` guard), and printing itself is never changed | iOS 26 opens Home-Screen sites as standalone apps where `window.print()` is a silent no-op; desktop Chrome app windows and Android can print, so the plain media feature alone hid a working button — caught in code review | Validated (Phase 9 gap plan 09-09 + review fix) |
| Verify phone bugs against a production build, not the dev server | React StrictMode's double effects hid a Base UI slider bug for a whole phase (folded sliders never got their dot); `npm run test:e2e:prod` now exists for exactly this class | Validated (quick task 260909-nvw) |

| A phone on its side is a normal browser, not a phone (D-10, 2026-09-11) | The desktop shell's 820px floor is 340px of controls beside a 480px drawing, and a sideways phone at 844–863px fits it; the founder found the phone-stack sideways unusable in the hand. Reversed a fix shipped six hours earlier | ✓ Good — confirmed on the iPhone at the second sweep |
| The board card's picture caps at max(220 dots, three-quarters of the screen), gated on the touch pointer rather than the layout | A fixed subtraction let the picture reach zero on a short screen; gating on the pointer keeps the cap correct on both sides of D-10. The same gate reaches touch tablets in the desktop-shell band (WR-02) | ✓ Good for phones; ⚠️ Revisit the tablet case if one ever matters |
| Height, not width, decides whether a short screen scrolls and where the FINS key sits (500px, written inline) | A sideways phone is wide and short; a real desktop window never is. One meaning of "short screen" in the codebase | ✓ Good |
| Real-device sweeps are the only evidence a phone requirement gets; automated tests are never allowed to stand in for them | Emulators missed the 844px sideways width, the iOS long-press callout and Safari's toolbar; the founder's hands found every real defect in phase 10 | ✓ Good |
| PHON-10 closed on one phone by explicit founder decision (D-12), recorded in the requirement row, the summary and the verification | The consequence was stated at the moment of choosing; nothing claims the Android walk happened | ⚠️ Revisit — walk Android if a future milestone touches the phone |
| Code review runs between the last code wave and the human checkpoint, and each review's findings are fixed in the same round | Three rounds in phase 10 each caught a real defect in the round's own fixes (one a same-wave gate dependency the orchestrator introduced) | ✓ Good |
| Additive database changes migrate production BEFORE the deploy; removals wait for it | Drizzle names every column on insert, so deploying a new nullable column ahead of its migration breaks every existing save on that table (code review CR-01, 2026-09-26) — supersedes the v1.0 "code deploys before production migrates" row above for additive changes | ✓ Good — exercised at the v1.3 production step |
| Rocker and thickness curves interpolate with PCHIP, never a plain cubic spline, and the interpolation is never changed to prettify a drawing | Nose rocker jumps hard near the tip; a cubic spline overshoots there and prints numbers a shaper cannot trust (R10, R15, D-13) | ✓ Good for the numbers; ⚠️ Revisit the drawn curve only — the founder finds it a little sharp (todo 2026-09-26) |
| The foil scales the blank's thickness profile to the centre thickness with tips eased into the tip settings; the blank's ratio is read under the board's centre | Fits inside the foam and matches the shaper's centre and tips (D-17, D-18) | Superseded (v1.4, Phase 12) — replaced by the planer model in the rows below |
| Presets open in real blanks chosen by rule and marked provisional | Real blanks carry fuller foil than the old typed numbers (preset litres rose 2–5 L); the founder replaces the picks through the preset-copy workflow | ⚠️ Revisit — the founder's own picks pending |
| The production step runs with the founder present, in his own terminal, with a read-only proof before and after the seed | drizzle prints success without naming what it applied; the founder's production credentials never enter the assistant's sandbox | ✓ Good |
| A board is cut from its blank the way a planer works: a constant deck skin first, the bottom planed to centre thickness, the tips thinned last inside 12" with the deck or the bottom pinned | The founder's own brief (Phase 12 D-01–D-06, D-10); the foam to remove reads as planer passes, so the DATASHEET's numbers are the numbers a shaper works to | ✓ Working — walked 8/8 on the live site (v1.4) |
| A board saved under Phase 11 keeps its five station numbers exactly on reopen; the two 12" fine-tunes absorb the residual, and the carry-over is decided by the blank's shape, never the version stamp | Nothing a shaper already cut to may move (R9, D-07, D-14); about nine in ten carried boards open with a fine-tune bigger than the skin, and the flag says so and offers Reset Fine-Tune | ✓ Working — 10 of 10 production boards open; ⚠️ the D-14 greying is a founder question still open |
| A blank fits only if one deck pass and one bottom pass come off at the centre, and no point runs under 1/8" thick | "One on deck and one on bottom as a minimum" (D-10, D-15, D-18); the too-thin case is reachable only at centres of 1 1/2" or less | ✓ Working; ⚠️ the 1/8" floor at thin tips is a founder question still open |
| Planer Max Depth replaces Extra Center Thickness as a saved default; the retired column stays declared until its own later DROP | Passes are counted from the printed numbers (D-03); a DROP cannot ride in the same migration run as an additive change (D-19, the CR-01 rule) | ✓ Good — 0006 on production before the deploy; the DROP is its own quick task |
| A replaced calculator is pinned first by a golden generated from the last release tag, and the old maths survives only inside the carry-over reader | Nothing a shaper already cut to may move (R7, R9): the fixture made that promise a test over 39 Phase 11 boards, and the same read-only script proved it on production | ✓ Good — named test (f) green, 10 of 10 production boards open (v1.4) |
| A calculator's default may change for boards that never set it; what they were cut to is kept by name | The tail rail's blend (12" to the centre, 2026-11-13): "saved boards following the new default is fine"; the old rule stays callable by name so every record taken before reads its own figures | ✓ Working — v1.5 |
| A board from another program opens as the closest board the app's own controls can make, never as free curves | "Let's go with the editable board" (2026-11-13): a `.brd` is fitted — outline, rocker, thickness, bottom, wings, rails, fins — and what the fit cannot follow is said in the preview | ✓ Working — v1.5 |
| A go-live is gated on the whole suite AND a code review of the whole branch, the review first | The 2026-11-14 review found the home page loading the fitting code for every visitor and an uncached public address after the long suite had started, forcing a restart | ✓ Working — v1.5 |
| Pro is a mark the founder sets by hand on the account (`{"plan":"pro"}` in Clerk, carried in the session token), read by one check on the server for every write — built before billing | There had to be something worth paying for before billing switches on (Phase 19, D-20) | ✓ Working — v1.6; ⚠️ billing is v1.8 |
| A free shaper's sheet, room and files never change, and a free page never shows, loads or runs the Pro file builders | Free stays the app it was; reworded at the 2026-12-10 code review from "never receives a way to make the file" (Phase 20, D-26) | ⚠️ Revisit — the Pro files move to the server before paid tiers (to-do 2026-12-10) |
| A free shaper's boards are public and a Pro's private by default; every signed-in shaper picks a unique display name, and no board reaches the Shop without one | Privacy is part of what Pro buys; "Let's not allow anonymous actually." (2026-12-12, Phase 21 D-36) | ✓ Working — v1.6 |
| The makers' own design files never leave the founder's machine; only a figures-only file generated from them is committed | The files are the makers', and a public repository cannot unpublish (Phase 22, D-01 and D-02) | ✓ Working — v1.6 |
| Production's database string is written by the founder into a short-lived file of his own, and every production step is proven by reading it back | Vercel marks the Postgres URLs Secret since 2026-12-14, so the old pull quietly connected to nothing | ✓ Working — Phase 22's go-live |
| Photo tracing built on its own branch and closed as its own small milestone before the paywall | "Lets start this on it's own branch, before I add a paywall"; "Own small milestone" (2026-12-18) — so billing became v1.8 | ✓ Good — live in three days (v1.7) |
| A shorter road to charging: free trials, a screen for giving a tier away, refunds by the app, moving down or switching monthly and yearly, the yearly renewal reminder, the Founder mark and the 30 days to come back wait until just after launch; founders get 1 free month, not 3 | "I want this done right but quickly as I need to recoup costs"; "Shorter plan and 1 month free" (2026-12-27) | — Pending |
| A traced photo never leaves the shaper's device: held outside the board, dropped with the board, never saved, sent, exported or printed, and a test that walks the code fails if it can | Someone else's board photo is not the app's to keep; the founder's rulings of 2026-12-18 (Phase 23, D-16, D-18, D-19) | ✓ Working — v1.7; the code review caught a browser Print carrying it, fixed before the look |
| Crop to This Board never fades the picked board's own rails — a hard band at full See-through, its soft edge wholly outside — and its width is a slider the shaper sets, not worked out from the template | "That is the job of see-through" (2026-12-19); "the photo could be of anything" (2026-12-20) | ✓ Working — v1.7 (quick 261220-k0m) |
| Background removal for a traced photo dropped | The founder, after trying Crop Width: "drop background removal" (2026-12-20) | — Dropped; not a to-do |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-24 after Phase 26, live with Phase 25*
