# Roadmap: Shaper

## Overview

Shaper started from a working prototype (built in Claude Design) that already proved out the two "secret sauce" calculators — rail band and fin placement — but lived outside the codebase as a single self-contained page. **Milestone v1.0 (Phases 1–4, complete 2026-08-29)** ported that prototype into a real Next.js app and got it live with accounts and saving, proved the geometry math trustworthy and extended it to volume and printable templates, then built the rocker and foil editors as first-class interactive tools. A shaper can now log in, shape a full board design (outline, rocker, rail, foil, fins), see live-calculated rail band dimensions, fin placement and volume, save it as a named model, and print a full-size template to cut foam from — all of it in inches and litres.

**Milestone v1.1 (Phases 5–7, complete 2026-09-06)** gives the shaper a choice. Every board is already stored in millimetres, so this is presentation work: a units chooser in the settings menu, one set of metric formatters and parsers beside the imperial ones in `lib/geometry/units.ts`, and then every place a number is shown — roughly 300 of them across about 25 files — reading the shaper's chosen system instead of assuming inches. It lands in three passes a shaper can see and try one at a time: the chooser itself proving out on the setup screen, then the five design screens, then everything that comes out of a printer.

**Milestone v1.2 (Phases 8–10, complete 2026-09-12)** finishes what the prototype started and takes the app off the desk. The rails screen has always been missing its third tab — the INSTRUCTIONS page that names every mark on a rail cross-section and lets a shaper flip the example between Flat and Domed — along with a 1:1 on-screen view to hold against the foam, a plan and side reference showing where each section sits on the board, and an option to fold that instructions sheet into what gets printed. None of it needs new geometry: the prototype's `halveDeckMark1` flag turned out to be dead code, so the rail-band calculator already in `lib/` draws the example rail exactly as the reference did. The second half is phone work, and it is not polish — the five design screens carry zero responsive breakpoints today, so the phone layout is built from scratch and touch-first: one shared screen shell instead of five copies of the same sidebar-and-canvas layout, drawings that fill the screen, and drag handles on the outline, rocker and foil curves sized for a thumb. It lands in three passes: rails first (the smaller, self-contained port), then the design screens on a phone (where touch drag lives), then everything around them — sign-in, presets, the rack and the summary — walked end to end on a real iPhone and a real Android phone.

**Milestone v1.3 (Phase 11, complete 2026-09-26)** takes the rocker off the drawing board and puts it in real foam. The ROCKER screen stopped being a hand-drawn curve: a shaper sets a target centre thickness, picks a real blank that fits from the US Blanks, Arctic Foam and Marko Foam catalogues (162 blanks seeded from `db/seed/blanks/`, 158 pickable), slides the board along it, and the board's rocker, thickness and foil are read off where it sits in that foam — the four rocker numbers and the foam to remove live, every blank that won't fit listed with why, five Fit & Tip Defaults on the account, and older saved boards reopening hand-set. One phase of thirteen plans, planned, executed, reviewed, verified, walked by the founder and shipped to production in a day and a half.

**Milestone v1.4 (Phase 12, complete 2026-09-27)** models the foil the way a shaper actually cuts it. Phase 11 scaled the blank's thickness profile down to the centre thickness; a shaper does something else with a planer: skins the deck by a roughly constant amount, planes the bottom down to thickness, and only then thins the tips. The founder's brief put that on the screen — a deck skin taken off parallel to the blank's deck, the bottom planed down to centre thickness with the foam to remove shown as planer passes, a bottom curve parallel to the blank's rocker, and tip thinning in the last 12" with a pin-deck or bottom choice — so the DATASHEET's numbers became the numbers a shaper works to. One phase of ten plans, opened on branch `foil-real-shaping` the afternoon v1.3 shipped and live the next morning: production carried migration 0006 before the merge (`125a90f`), the founder passed all eight UAT checks on real phones and the live site, and every one of the phase's 35 declared threats is closed.

**Milestone v1.5 (Phases 13–18, complete 2026-11-14)** got the app ready for a room of shapers and then built what the room asked for. Phase 13 made it safe, tidy and credible for the founder's showing on Saturday 2026-10-10: the security patch, the founder's open decisions, the order form's planer table, a contact page, a privacy page and a link preview. Phase 14 redrew every curve by the rule that follows real foam most closely and ran each tip down in a steady taper. Phase 15 turned "Your Boards" into the Board Rack. Phase 16 drew the board as a solid in a shaping room and exported it for a CNC program. Phase 17 added BOTTOM, where a shaper maps, measures and cuts bottom contours. Phase 18 put a GUIDE on every page. Between and after the phases, quick tasks added Rails v2, wings, the blank picker with a fourth maker and custom rocker, board files both ways, the AkuShaper / Shape3D `.brd` export, and in the last two days opening a `.brd` as a board and boards from 4'0" to 12'0". Going public with tiered subscriptions (the build guide's M5) is the next milestone.

**Milestone v1.6 (Phases 19–22, opened 2026-12-07)** builds the first premium features, ahead of billing. Phase 19 puts a shaper's own brand on the two things that leave the app: their logo, name, phone and address on the printed order form (one layout for a wide logo, one for a tall or square one) and their logo on all four walls of the 3D shaping bay. Phase 20 adds the files a working shaper has asked for: the full-size template as one long sheet for a roll printer, and 3D files in `.dxf` and STEP (`.step` / `.stp`) for CAD programs. Both are premium: a free shaper's sheet and room do not change.

## Milestones

- ✅ **v1.0 — the design tool, in inches** — Phases 1–4 (shipped 2026-08-29)
- ✅ **v1.1 — Imperial vs Metric** — Phases 5–7 (shipped 2026-09-06)
- ✅ **v1.2 — Rails Finished, Phone Ready** — Phases 8–10 (shipped 2026-09-12)
- ✅ **v1.3 — Rocker from Real Blanks** — Phase 11 (shipped 2026-09-26)
- ✅ **v1.4 — Foil the Way a Shaper Cuts It** — Phase 12 (shipped 2026-09-27)
- ✅ **v1.5 — Ready for the Shapers** — Phases 13–18 (shipped 2026-11-14)
- 🚧 **v1.6 — Premium: Your Brand and Pro Files** — Phases 19–20 (opened 2026-12-07 on branch `premium-branding`)

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

**Milestone v1.0 — the design tool, in inches (complete)**

- [x] **Phase 1: Foundation — Port & Deploy the Design Tool** - Port the Claude Design prototype into a real Next.js app, live on Vercel, with outline shaping, rail-band calc, and fin-placement calc working (completed 2026-08-21)
- [x] **Phase 2: Accounts & Saved Designs** - Users sign up/log in via Clerk and their designs persist in Neon Postgres across sessions (completed 2026-08-28)
- [x] **Phase 3: Volume, Templates & Verified Math** - Live volume calculation, printable full-size templates, and automated tests proving the geometry math correct (completed 2026-08-28)
- [x] **Phase 4: Rocker & Foil Editors** - Interactive rocker and foil editors complete the design surface, feeding rail band and volume live (completed 2026-08-29)

**Milestone v1.1 — Imperial vs Metric (complete)**

- [x] **Phase 5: The Units Chooser** - Imperial/Metric picker in the settings menu, saved on the account and remembered per browser, proving itself on the setup screen's preset and rack cards (completed 2026-09-05)
- [x] **Phase 6: The Design Screens in Metric** - Every slider, typed field, viewer callout and data table on the five design screens reads and accepts the chosen system (completed 2026-09-05)
- [x] **Phase 7: Metric on Paper** - The order form, Overview Sheet, Full Sized Template and Paper Saver all print in the chosen system, with 1:1 scale still true (completed 2026-09-06)

**Milestone v1.2 — Rails Finished, Phone Ready (complete)**

- [x] **Phase 8: The Rails Screen, Finished** - The INSTRUCTIONS tab with its named example rail and Flat/Domed toggle, "View Full Sized" at 1:1, the plan and side reference view, and an option to fold the instructions sheet into what gets printed (completed 2026-09-08)
- [x] **Phase 9: The Design Screens on a Phone** - One shared screen shell stacks the five design screens for a narrow screen, with finger-sized controls and outline, rocker and foil points a thumb can drag (completed 2026-09-09)
- [x] **Phase 10: The Whole App on a Phone** - Sign-in, presets, the rack and the summary reflowed and touch-sized, with the whole trip walked end to end on real phones (completed 2026-09-12)

**Milestone v1.3 — Rocker from Real Blanks (complete)**

- [x] **Phase 11: Rocker from Real Blanks** - The ROCKER screen sets rocker, thickness and foil from a real blank the shaper picks and slides the board along, with the fit checked at every point, the four rocker numbers live and every blank that won't fit shown with why; blank data seeded from the three vendor catalogues (completed 2026-09-26)

**Milestone v1.4 — Foil the Way a Shaper Cuts It (complete)**

- [x] **Phase 12: Foil the Way a Shaper Cuts It** - The foil modelled the way foam actually comes off: a deck skin taken off parallel to the blank's deck, the bottom planed down to centre thickness with the foam to remove shown as planer passes, a bottom curve parallel to the blank's rocker, and tip thinning in the last 12" with a pin-deck or bottom choice — the 12" stations still fine-tunable (completed 2026-09-27)

**Milestone v1.5 — Ready for the Shapers (complete)**

- [x] **Phase 13: Ready for the Shapers** - Safe, clean, credible and ready to listen by the founder's showing to many shapers on 2026-10-10: the security patch, housekeeping, the founder's open decisions, volume proven against real boards, the order form completed, a contact page, visitor analytics and a privacy page, a friendly error screen and link preview, and a real-device rehearsal before a freeze on Oct 7 (completed 2026-11-14 at the founder's word)
- [x] **Phase 14: Realistic Surfboard Flow** - A blank's bottom, thickness and width drawn between their printed stations by the square-root rule that redraws real blanks most closely, a hand-set board drawn the same way, and a steady taper into each tip from a start that is automatic and can be set by hand (6" to the board's centre) — built before the Oct 7 freeze (live 2026-10-02 in two go-lives; completed 2026-11-14 at the founder's word)
- [x] **Phase 15: The Board Rack** - "Your Boards" on the home page becomes the Board Rack: the shaper's boards stand sideways at one true scale like a shop rack, name and dims running up beside each, and the board under the cursor or in the middle of a phone's swipe turns its real turn to show its outline; the shaper sets the rack's order (drag on a computer, hold then slide on a phone) and the unsaved board stays first — live before the Oct 7 freeze
- [x] **Phase 16: 3D Board and CNC Export** - The board drawn as a realistic 3D surface on its own 3D screen, spun and moved in every direction under shaping-room lighting that shows its contours, built from the same cross-sections the litres count; and that surface exported as a file a CNC shaping program (Shape3D, AkuShaper) can take in as a 3D guide (completed 2026-11-06; opened 2026-11-03 on branch `board-3d`; the Shape3D test left open by the founder)
- [x] **Phase 17: BOTTOM — Bottom Contours a Shaper Can Map, Measure and Cut** - A BOTTOM screen between ROCKER and RAILS: Nose, Center and Tail each take one of six named cuts (flat, belly, vee, single or double concave) and the tail 4, 6 or 8 channels cut last; the bottom seen from above as a shade with a line every 1/16" of depth, a cross-section at a sliding station with gauge-style depths, DATA every 6" and a GUIDE card per cut; one foam-off number read by VOLUME, the 3D board, the CNC files and RAILS (opened 2026-11-08 from sketches 019–021) (completed 2026-11-11)
- [x] **Phase 18: A GUIDE on Every Page** - A GUIDE tab, last on each of TEMPLATE, ROCKER, RAILS, VOLUME and FINS: one card per control or named choice with the board's own value, a cartoon of the open board with that one setting pushed through the app's own maths, two sentences and a How to shape note; FINS by setup with the MODEL INFO notes on the cards and that tab gone (opened 2026-11-09 from sketch 022 on branch `page-guides`; live 2026-11-10 as main `79110e41`)

**Milestone v1.6 — Premium: Your Brand and Pro Files (open)**

- [x] **Phase 19: Your Brand on the Order Form and in the Shaping Bay** - A premium shaper uploads their logo and enters a company or shaper name, phone number and address once on their account; the order form carries them in one of two layouts (a wide logo above the lines, a tall or square logo beside them) and the logo hangs on all four walls of the 3D shaping bay; a free shaper's sheet and room stay as they are (opened 2026-12-07 on branch `premium-branding`) (completed 2026-12-08)
- [x] **Phase 20: Pro Files — One Long Sheet and 3D CAD Files** - Premium file outputs: the full-size template as one long single sheet for a roll printer or print shop, and 3D files in `.dxf` and STEP (`.step` / `.stp`) for CAD programs
- [x] **Phase 21: Community Board Shop** - Free shapers' boards are public, any public board can be rated 1–5 stars, the top 20 show as small cards under Start a Board on the home page, and a View all page (with Back) lists the top 50 at a time with a page turner, up to 10 small cards a row each showing the board's name, Length, Width, Volume and stars; a premium shaper's boards are private by default and can be made public (added 2026-12-10) (completed 2026-12-12 — live as main d962fa62)
- [x] **Phase 22: High-Res Blanks from the Makers' Shape3D Files** - The blank catalogue's rocker, deck and outline curves read from US Blanks', Marko's and Arctic's own Shape3D files (Millennium when its files arrive), the originals git-ignored and never shared, one generated file only; catalogue links unchanged; PDFs and OLD files skipped (added 2026-12-14) (completed 2026-12-15 — live as main e7494d95)

## Phase Details

Phases 1–4 below are the completed v1.0 record — goals, requirement IDs and completion dates. Their plan artifacts (PLAN.md, SUMMARY.md, VERIFICATION.md and the rest) are archived under `.planning/milestones/v1.0-phases/` and are not repeated here.

### Phase 1: Foundation — Port & Deploy the Design Tool

**Goal**: The ported prototype runs as a real Next.js/TypeScript/Tailwind v4/shadcn app, live on Vercel, letting a user set dimensions, shape an outline, and see rail-band and fin-placement numbers calculated from real formulas — with that math implemented as pure TypeScript functions under `lib/`, per the project's geometry constraint.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: SETUP-01, OUTL-01, RAIL-01, FIN-01, FIN-02, FIN-03, VIZ-01, UNIT-01
**Plans**: 4/4 executed
**Completed**: 2026-08-21 — artifacts archived under `.planning/milestones/v1.0-phases/01-foundation-port-deploy-the-design-tool/`

### Phase 2: Accounts & Saved Designs

**Goal**: Users have their own account and their designs persist across sessions, completing the "live + saving" milestone.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: ACCT-01, ACCT-02, ACCT-03, MODL-01, MODL-02, MODL-03
**Plans**: 6/6 executed
**Completed**: 2026-08-28 — artifacts archived under `.planning/milestones/v1.0-phases/02-accounts-saved-designs/`

### Phase 3: Volume, Templates & Verified Math

**Goal**: The core geometry math is proven correct by automated tests, board volume updates live as the design changes, and users can print a full-size template to cut foam from — completing the "the math is right" milestone.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: VOL-01, TMPL-01
**Plans**: 7/7 executed
**Completed**: 2026-08-28 — artifacts archived under `.planning/milestones/v1.0-phases/03-volume-templates-verified-math/`

### Phase 4: Rocker & Foil Editors

**Goal**: Users can shape a rocker curve and a foil profile as first-class, interactive parts of the design, with rail band and volume recalculating live as they adjust either — completing the "shaper features" milestone's editor work.
**Mode:** mvp
**Depends on**: Phase 1, Phase 3
**Requirements**: ROCK-01, FOIL-01
**Plans**: 5/5 executed
**Completed**: 2026-08-29 — artifacts archived under `.planning/milestones/v1.0-phases/04-rocker-foil-editors/`

---

### Milestone v1.1: Imperial vs Metric (Phases 5–7, complete 2026-09-06)

Shipped — 21 plans across 3 phases. A shaper picks Imperial or Metric from the gear menu and every
number in the app follows: the setup screen, all five design screens, and everything that comes out
of a printer. Full phase detail archived in
[`.planning/milestones/v1.1-ROADMAP.md`](milestones/v1.1-ROADMAP.md); audit in
[`.planning/v1.1-MILESTONE-AUDIT.md`](v1.1-MILESTONE-AUDIT.md).

---

### Milestone v1.2: Rails Finished, Phone Ready (Phases 8–10, complete 2026-09-12)

Shipped — 29 plans across 3 phases. The rails screen got the third tab the prototype always
promised (INSTRUCTIONS, Flat/Domed, View Full Sized at 1:1, a plan/side reference, the sheet folded
into the printed order form), and the whole app — sign-in, the rack, all five design screens,
saving, the summary — works in a shaper's hand on a real phone, with a desktop mouse seeing nothing
change. PHON-10 closed on a real iPhone alone; the Android walk was skipped by the founder's own
decision (D-12) and is recorded as such. Full phase detail archived in
[`.planning/milestones/v1.2-ROADMAP.md`](milestones/v1.2-ROADMAP.md); requirements in
[`.planning/milestones/v1.2-REQUIREMENTS.md`](milestones/v1.2-REQUIREMENTS.md); audit in
[`.planning/milestones/v1.2-MILESTONE-AUDIT.md`](milestones/v1.2-MILESTONE-AUDIT.md); phase
artifacts in [`.planning/milestones/v1.2-phases/`](milestones/v1.2-phases/).

### Milestone v1.3: Rocker from Real Blanks (Phase 11, complete 2026-09-26)

Shipped — 13 plans in one phase, in a day and a half on branch `rocker-blanks` (merged to `main` as
2d05668). The ROCKER screen stopped being a hand-drawn curve: a shaper sets a target centre thickness,
picks a real blank that fits from the US Blanks, Arctic Foam and Marko Foam catalogues (162 blanks
seeded, 158 pickable), slides the board along it, and reads the board's rocker, thickness and foil off
where it sits in that foam, with every blank that won't fit listed with why and five Fit & Tip Defaults
on the account. Production was migrated and seeded BEFORE the deploy under the amended expand-first
database rule. No milestone audit was run; the phase closed on its own verification (16/16, 0 gaps),
UAT (7/7 with the founder), security (43/43) and six live checks. Full phase detail archived in
[`.planning/milestones/v1.3-ROADMAP.md`](milestones/v1.3-ROADMAP.md); requirements in
[`.planning/milestones/v1.3-REQUIREMENTS.md`](milestones/v1.3-REQUIREMENTS.md); phase artifacts in
[`.planning/milestones/v1.3-phases/`](milestones/v1.3-phases/).

### Milestone v1.4: Foil the Way a Shaper Cuts It (Phase 12, complete 2026-09-27)

Shipped — 10 plans in one phase, in a day on branch `foil-real-shaping` (merged to `main` as 125a90f).
The foil is cut the way a planer works: a constant Deck Skin off the deck, the bottom planed parallel to
the blank's down to the centre thickness with the foam to remove read as a depth and as planer passes,
the four rocker numbers the blank's own, the tips thinned last inside the final 12" with the deck or the
bottom pinned, a per-board choice of which surface a 12" fine-tune moves, and the DATASHEET's FOAM OFF
rows for both surfaces. Fit & Tip Defaults holds Planer Max Depth, Deck Skin and Tip Style (Extra Center
Thickness retired, its column kept until a follow-up); saved boards moved to version 5 and every Phase 11
board reopens with its five station numbers kept. Production was migrated BEFORE the merge under the
expand-first database rule. No milestone audit was run; the phase closed on its own verification (11/11,
0 gaps), UAT (8/8 with the founder), security (35/35) and a code review with both warnings fixed. Five
founder questions stand open as decisions, not defects. Full phase detail archived in
[`.planning/milestones/v1.4-ROADMAP.md`](milestones/v1.4-ROADMAP.md); requirements in
[`.planning/milestones/v1.4-REQUIREMENTS.md`](milestones/v1.4-REQUIREMENTS.md); phase artifacts in
[`.planning/milestones/v1.4-phases/`](milestones/v1.4-phases/).

### Milestone v1.5: Ready for the Shapers (Phases 13–18, complete 2026-11-14)

Shipped — six phases over seven weeks: Phase 13's thirteen items run one at a time as quick tasks, then 82 plans
in Phases 14–18, with about 85 quick tasks and 80 fast tasks between and after them. The app was shown to a room
of shapers on 2026-10-10 (the build guide's M4) and kept growing from what was heard. Phase 13 (Ready for the
Shapers): the security patch, housekeeping, the founder's open decisions, the order form's PLANING table, the
Contact page and domain email, account deletion, a privacy page with cookie-free visit counts, a friendly error
screen, and the phone's chrome minimised; item 9 (catalogue links) closed unbuilt. Phase 14 (Realistic Surfboard
Flow): the square-root rule on every blank and hand-set curve and a steady taper into each tip from a Thinning
Start, live 2026-10-02 in two go-lives. Phase 15 (The Board Rack): boards standing sideways at one scale, turning
their real turn, reordered by the shaper, live 2026-10-06. Phase 16 (3D Board and CNC Export): the board as a
solid on its own 3D screen and a zip of DXF, XYZ and STL, live 2026-11-06. Phase 17 (BOTTOM): named cuts for
nose, centre and tail and 4, 6 or 8 channels, one foam-off number read everywhere, live 2026-11-10 with seven
walk-through fixes the next day. Phase 18 (A GUIDE on Every Page): 84 cards on five pages, live 2026-11-10.
Outside the phases: Rails v2, wings, the blank picker and custom rocker, board files both ways, the `.brd`
export, and on 2026-11-13/14 opening an AkuShaper or Shape3D `.brd` as a board, fins in the `.brd` export, the
tail rail's new default and boards from 4'0" to 12'0" — live as main `ce73ff35` after the full gate and a code
review. No milestone audit was run; each phase closed on its own record, and Phases 13 and 14 were closed at the
founder's word. Full phase detail archived in
[`.planning/milestones/v1.5-ROADMAP.md`](milestones/v1.5-ROADMAP.md); requirements in
[`.planning/milestones/v1.5-REQUIREMENTS.md`](milestones/v1.5-REQUIREMENTS.md); phase artifacts in
[`.planning/milestones/v1.5-phases/`](milestones/v1.5-phases/).

### Phase 22: High-Res Blanks from the Makers' Shape3D Files

**Goal:** The blank catalogue's curves come from the makers' own Shape3D design files — US Blanks, Marko and Arctic now, Millennium when its files arrive — so ROCKER's blank, the blank seen from above, the custom rocker and the fit maths read the true rocker, deck and outline along the whole length instead of straight runs between the catalogue's stations every 6 or 12 inches. The files themselves stay on the founder's machine: the folder is git-ignored, a script reads it and writes one generated file the app ships, and no file bytes, licence strings or shaper names from inside them ever leave it; the files are never served, downloadable or written into any export. The Pick a Blank cards' catalogue links keep going to each maker's own PDF or web page. The two Arctic PDFs and any file marked OLD are skipped. (The founder, 2026-12-14: "I would like to do an update to the high res blank info first", before v1.7 Turn on Pro; his rulings in the to-do `.planning/todos/pending/2026-12-14-high-res-blanks-from-the-makers-shape3d-files.md`.)
**Requirements**: D-01–D-27 in `22-CONTEXT.md` (D-22–D-27 added at the two looks) (the founder's rulings of 2026-12-14 — the files never leave his machine, one generated file, the curves win everywhere, stations every six inches, the file's length and litres, Arctic's plug rockers as a chooser with Natural first, no names from the files, the presets' move last after a look); the approved `22-UI-SPEC.md` (a row of rocker pills on the Pick a Blank card, `From the printed catalog`, the offer line with USE IT, the plug's name where Natural prints today)
**Depends on:** Phase 21 (the catalogue, the blank picker and the .brd fit's blank suggestion as they stand); quick 261114-vwo (catalogue links)
**Plans:** 7/7 plans executed — planned 2026-12-14; executed 2026-12-14/15; LIVE 2026-12-15 as main e7494d95 (production migrated 0020 and seeded by the founder); verified 2026-12-15

Plans:
**Wave 1** (main checkout only — the generator reads the git-ignored folder)

- [x] 22-01-PLAN.md — The tracer: the Shape3D decoder, thinning and six-inch stations on synthetic XML; the generator writes US Blanks into the committed figures-only file with two oracle fixtures; `readShippedCatalog`, `prepareBlank` from knots, the stand-in on the overlay, and one browser proof (opus)

**Wave 2** *(blocked on Wave 1)*

- [x] 22-02-PLAN.md — Every maker: Arctic's plug rockers under reviewed names (Natural first, the closest file first where no Natural exists), Marko's hand table, the seven new blanks, duplicates and holds, the review report, and the DATASHEET's page-less catalogue line (opus; main checkout only)
- [x] 22-03-PLAN.md — The database: migration 0020 (two nullable jsonb columns on `blanks`, development migrated here, production the founder's before the deploy), the row mapping over 230 blanks, the seed on the overlay, and the production recipe rewritten for a hand-written connection file (sonnet; main checkout only)
- [x] 22-04-PLAN.md — The plug's name and the offer in the maths and the store: one naming helper on every line, `rockerEntries`/`entryRecord`/`curveOfferFor`, `applyCustomRocker` swapping to Natural in one step, a saved board keeping its plug, the order form's width test over every plug name (opus)

**Wave 3** *(blocked on Wave 2)*

- [x] 22-05-PLAN.md — The screens: the rocker chooser on a Pick a Blank card, the printed-catalog note, the offer line with USE IT, Customize Rocker on a plug board opening on Natural with its note, browser proofs on three devices, sixteen pictures and the founder's look (opus; blocking checkpoint)

**Wave 4** *(blocked on Wave 3)*

- [x] 22-06-PLAN.md — The presets' move (D-21): the preset generator on the overlay, a before/after litres table, re-pins by each fixture's own script, two named desktop baselines, and the founder's look at the rack and ROCKER (opus; blocking checkpoint)

**Wave 5** *(blocked on Wave 4 and the code review)*

- [x] 22-07-PLAN.md — Go-live: the gate with every EXIT line, the founder's production migration from his own connection file read back by the column check, the push and deploy marker, his production seed and `--check`, his live checks, and the CLAUDE.md recipe paragraph (sonnet; two blocking checkpoints)

Cross-cutting constraints: nothing under `db/seed/blanks/3D_blank_files/` is ever staged; no name or text from inside a file anywhere in the repo; no 25.4 or bare 10 outside `lib/geometry/units.ts`; `readSeedCatalog` unchanged; goldens only from scripts.

---

### Milestone v1.6: Premium: Your Brand and Pro Files (Phases 19–22, open)

Opened 2026-12-07 on branch `premium-branding` at the founder's word: "Let's start a GSD phase on its own branch for a user uploading their own logo and contact info for personalized branding. This will be a premium feature." The first paid features, built before billing (the build guide's M5) so there is something worth paying for when it switches on.

### Phase 19: Your Brand on the Order Form and in the Shaping Bay

**Goal:** A premium shaper's order form and shaping bay carry their own brand. They upload a logo and type a company or shaper name (optional), a phone number and an address once, on their account; the printed order form shows the logo with those lines under it when the logo is wide, or the logo at the left of the box with the lines to its right when it is tall or square; and the logo hangs on all four walls of the 3D shaping bay. A free shaper sees exactly today's sheet and room.
**Requirements**: R1–R5 (`19-SPEC.md`, the founder's words of 2026-12-07, locked in the discussion; the to-do of 2026-09-06 folded in; decisions D-01–D-25 in `19-CONTEXT.md`; the approved `19-UI-SPEC.md`)
**Depends on:** Phase 18
**Plans:** 9/9 plans complete

Plans:
**Wave 1**

- [x] 19-01-PLAN.md — the first end-to-end slice: a premium shaper's logo and five lines print in the order form's top-left box, on SUMMARY's screen and in the PDF; a dev-only stand-in lets the browser tests play a premium shaper; a free shaper's form stays identical down to the last item

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 19-02-PLAN.md — the brand kept on the account: nine empty places beside the shaper's other settings (migrated on the development database only), read back safely, left out of Export my designs, and named on the privacy page
- [x] 19-03-PLAN.md — the rest of a branded form: any lines fit the box (the whole block shrinks together, a line is cut only past 5 pt), the shaper's logo takes the wordmark's place in the strip on page 2 and the bottom pages, and each page's foot reads "Made with www.ShaperAssistant.com"
- [x] 19-05-PLAN.md — the shaper's own logo on all four walls of the 3D bay, fitted by its shape, and alone on the back wall when the room is hidden

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 19-04-PLAN.md — saving the brand: the server re-checks premium on every write, each field saves on its own so two devices never wipe each other's lines, and a logo save that fails can say so

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 19-06-PLAN.md — YOUR BRAND in App Default Settings: a free shaper sees it locked with one line; a premium shaper gets the five lines, two layout tiles that draw their own block, and a live preview of the box as it prints; the menu row now names the brand

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 19-07-PLAN.md — Upload, Replace and Remove Logo: a PNG, JPG or SVG is resized in the browser to a bounded PNG or refused with a plain reason; Esc on the remove question keeps the settings open; the order form and the bay follow at once

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 19-09-PLAN.md — a second, optional wall logo (the founder's ask at 19-07's look, D-26): its own Upload, Replace and Remove Wall Logo row under the Paper row, the same picture rules; the bay's walls hang it when stored, else the paper logo; the order form always prints the paper logo; three more nullable columns (migration 0015, development only); and the note under the five lines that they are optional (D-27)

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 19-08-PLAN.md — go live: the gate first; then the founder's three hand steps as checkpoints (Clerk on both instances, the production migrations (0014 and 0015) read back as 18 of 18 columns, and his word); then the push, the deploy marker ("Your brand." on /privacy) and his checks on the live site, his iPhone and his printer

Cross-cutting constraints: the premium mark is Clerk public metadata `{"plan":"pro"}` carried in the session token (D-20), read by one pure check on the server for every write; nothing prints or hangs until a logo is stored (D-23); every production step — Clerk, `npm run db:migrate:prod`, the push — is the founder's own hand at a blocking checkpoint, never an executor's action; the stand-in that lets tests play a premium shaper is dead in a production build; nothing on `premium-branding` pushes without the founder's word.

### Phase 20: Pro Files — One Long Sheet and 3D CAD Files

**Goal:** Premium file outputs beside the ones every shaper has: the full-size template as one long single sheet of paper (a roll printer's or a print shop's), and 3D files in `.dxf` and STEP (`.step` / `.stp`) that CAD programs open.
**Requirements**: R1–R4 (`20-SPEC.md`, the founder's words of 2026-12-07, locked in the discussion; decisions D-01–D-24 in `20-CONTEXT.md`; the approved `20-UI-SPEC.md`)
**Depends on:** Phase 19 (the premium mark)
**Plans:** 5/5 plans complete in 3 waves (planned 2026-12-09; research 20-RESEARCH.md, rulings D-19–D-24); live 2026-12-10 as main 263eb37f

Plans:

**Wave 1** *(two plans that share no file — run side by side)*

- [x] **20-01:** The tracer — a premium shaper's 3D page gets Export STEP File: the board as one smooth closed STEP solid, built ahead in a Worker (`Preparing…`), saved by one tap; a free shaper sees it locked with one line; the `proFiles` flag and the one shared download behind it
- [x] **20-03:** The long sheet as pure code — one page 23" wide for a 24" roll, as long as the board, drawn with the tiled template's own helpers (the two-inch square recaptioned, a two-line note for the shop); the tiled templates byte-identical

**Wave 2** *(blocked on Wave 1)*

- [x] **20-02:** Export 3D .dxf File — Phase 16's wireframe byte for byte plus every screen triangle on a MESH layer, built in the same Worker, a second button and its done line; the pair locked together for a free shaper
- [x] **20-04:** The Print Template window's fourth card, Full Sized Template - One Long Sheet: a tall preview cell at the page's true proportions, Download PDF inside the tap, the card locked for a free shaper

**Wave 3** *(blocked on Wave 2)*

- [x] **20-05:** Go-live — the scoped-then-full gate and the code review on the merged branch, the founder's Fusion 360 checks (one solid, volume within 0.5%, the .dxf's layers and mesh), the sheet at true size, the downloads on his iPhone, iPad, Home Screen app and Android, his typed "go", the push and the deploy marker, his live look

Cross-cutting constraints: every file is the surface's own millimetres (D-17, Rule 2); the .brd, the tiled templates and the wireframe DXF layers are byte-identical to today; a free page never receives a way to make the files (D-15); nothing said under any button about omissions (D-04, D-06).

### Phase 21: Community Board Shop

**Goal:** Free shapers' boards are public, any public board can be rated 1–5 stars, the top 20 show as small cards under Start a Board on the home page, and a View all page (with Back) lists the top 50 at a time with a page turner, up to 10 small cards a row each showing the board's name, Length, Width, Volume and stars; a premium shaper's boards are private by default and can be made public. The founder's words of 2026-12-09; the earlier to-do `2026-11-15-community-board-rack.md` folds in.
**Requirements**: R1–R8 (`21-SPEC.md`, the founder's words of 2026-12-09 and 2026-12-10, locked at planning 2026-12-11; decisions D-01–D-40 in `21-CONTEXT.md` (D-30–D-35 added 2026-12-11 during execution: a Pro shaper's logo on the preview, with a switch; D-36–D-40 added 2026-12-12: every signed-in shaper picks a unique display name once, "Shaper Assistant" reserved); the approved `21-UI-SPEC.md`)
**Depends on:** Phase 20 (the premium mark decides private-by-default)
**Plans:** 11/11 plans executed in 5 waves — LIVE 2026-12-12 22:47 PST as main d962fa62, the preview fix from the live look as 0fd1ecfe (quick 261212-w0v); COMPLETE 2026-12-14, verified 14/14 after the founder's five live checks with a second account (21-UAT.md) (21-10 added 2026-12-11 during execution, planned on Opus, D-30–D-35; 21-11 added 2026-12-12 during execution, planned on Opus, D-36–D-40) (planned 2026-12-11 on Fable; research 21-RESEARCH.md, pattern map 21-PATTERNS.md, rulings D-24–D-29; the checker passed with two accepted size warnings on 21-01 and 21-04 — the executor commits per task)

Plans:

- [x] 21-01-PLAN.md
- [x] 21-02-PLAN.md
- [x] 21-03-PLAN.md
- [x] 21-04-PLAN.md
- [x] 21-05-PLAN.md
- [x] 21-06-PLAN.md
- [x] 21-07-PLAN.md
- [x] 21-08-PLAN.md
- [x] 21-09-PLAN.md
- [x] 21-10-PLAN.md
- [x] 21-11-PLAN.md

**Wave 1**

- [x] **21-01:** The tracer — the database learns about public boards (migration 0016: `is_public`, `hidden_at`, `started_from`, `copy_count`, the `model_ratings` table, `display_name`), the home page grows the Community Board Shop shelf of twenty cards, `/shop` lists fifty a page with Back and a page turner, a card opens the preview (TOP VIEW · SIDE VIEW · 2× HEIGHT · BOTTOM, the stars, Sign in to rate) and Open as a Copy puts the board on the TEMPLATE page — from stand-in boards dead in production, ending in the founder's first look at eight pictures
- [x] **21-02:** The blocked-word filter — the pruned LDNOOBW English list (CC-BY-4.0), the normaliser, word-boundary matching, 82 real shaper names pinned clean; server-only, for every plan that writes a name

**Wave 2** *(blocked on Wave 1)*

- [x] **21-03:** The preview's three actions — pressable stars for a signed-in shaper (one rating per account, changeable, never on your own board), Report Board sending one email to support@ that never names the reporter (D-28), and Hide from the Shop for the founder alone, which also blanks the hidden name from every copy (D-26, D-27)
- [x] **21-04:** What saving means now — a free shaper's new board is public and the save box says so with a plain link to /privacy (D-29), a Pro shaper's is private, every board gets its Make public row (one-way without Pro, both ways with it), the rack caption reads In the Shop / Hidden from the Shop / Started from on the Last touched line (D-24), and a copy's first save counts on the original
- [x] **21-05:** The maker's name — a COMMUNITY group in App Default Settings with one Display name field, empty by default, checked against the blocked words, a premium shaper offered their brand name; shown as "Shaped by …" on their public boards and nowhere else
- [x] **21-06:** The Privacy and Terms pages tell the truth about the Shop — one rewritten paragraph each, in the founder's approved words, replacing the standing sentence that promised the opposite
- [x] **21-07:** Housekeeping the Shop made due — the five places that wrote a litres figure by hand now call the one formatter the Shop card uses, and the units ledger forbids a sixth; no pixel changes

**Wave 3** *(blocked on Wave 2)*

- [x] **21-10:** A Pro shaper's logo on the preview of their public boards — the order form's logo beside "Shaped by" at 32 dots, read on the server by the board's owner (premium at read time, Phase 19's lapse rule), only on the opened preview's payload, never on the cards; a `Show my logo in the Shop` switch in the COMMUNITY group (on by default, one nullable column, migration 0017 applied with 0016 at go-live); the report email says when a logo showed; the founder's look at the checkpoint (D-30–D-35, the founder 2026-12-11: "Add it. But the user needs the option to turn it off if they want.")

**Wave 4** *(blocked on Wave 3)*

- [x] **21-08:** The proofs that hold the Shop to its rules — the stand-in dead in a production build, `/shop` open to everyone and off the eight-screen row, no Shop component doing its own maths or units, the word list and the founder's claim never in the browser, the public reads' owners pinned, the ownership walk covering the new action
- [x] **21-11:** Every signed-in shaper picks a display name once, in a box that can't be closed until a name is saved (a Pro's brand name ready in it); names are unique across accounts (migration 0018, an index alone), never empty, and "Shaper Assistant" is kept for shaperassistant.com accounts; the founder's look at the checkpoint (D-36, D-38–D-40, the founder 2026-12-12: "Let's not allow anonymous actually.")

**Wave 5**

- [x] **21-09:** Go-live — the gate on the merged branch in the main checkout, the code review, the founder's three hand steps in order (the founder mark in both Clerk instances, the production migration read back, his typed "go"), the push, the deploy marker polled live, his live checks, the to-do closed

Cross-cutting constraints: every number through `lib/geometry/units.ts` and every drawing from the geometry the design pages use (Rule 1, Rule 2); the three screen switches never conflated (width picks the layout, pointer the sizing, height the short screen); a public read never joins on the owner's account (D-11); the stand-in boards and the blocked-word list never reach a production bundle; nothing pushes without the founder's typed word.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 (v1.0, complete) → 5 → 6 → 7 (v1.1, complete) → 8 → 9 → 10 (v1.2, complete) → 11 (v1.3, complete) → 12 (v1.4, complete) → 13 → 14 → 15 → 16 → 17 → 18 (v1.5, complete; 18 went live first, 2026-11-10, while 17 was still building on its branch) → 19 → 20 → 21 (v1.6, open)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation — Port & Deploy the Design Tool | 4/4 | Complete    | 2026-08-21 |
| 2. Accounts & Saved Designs | 6/6 | Complete    | 2026-08-28 |
| 3. Volume, Templates & Verified Math | 7/7 | Complete    | 2026-08-28 |
| 4. Rocker & Foil Editors | 5/5 | Complete    | 2026-08-29 |
| 5. The Units Chooser | 7/7 | Complete    | 2026-09-05 |
| 6. The Design Screens in Metric | 9/9 | Complete    | 2026-09-05 |
| 7. Metric on Paper | 5/5 | Complete    | 2026-09-06 |
| 8. The Rails Screen, Finished | 9/9 | Complete    | 2026-09-08 |
| 9. The Design Screens on a Phone | 9/9 | Complete    | 2026-09-09 |
| 10. The Whole App on a Phone | 11/11 | Complete    | 2026-09-12 |
| 11. Rocker from Real Blanks | 13/13 | Complete    | 2026-09-26 |
| 12. Foil the Way a Shaper Cuts It | 10/10 | Complete    | 2026-09-27 |
| 13. Ready for the Shapers | 13/13 items | Complete    | 2026-11-14 |
| 14. Realistic Surfboard Flow | 18/18 | Complete    | 2026-11-14 |
| 15. The Board Rack | 13/13 | Complete    | 2026-10-06 |
| 16. 3D Board and CNC Export | 18/18 | Complete    | 2026-11-06 |
| 17. BOTTOM — Bottom Contours | 23/23 | Complete    | 2026-11-11 |
| 18. A GUIDE on Every Page | 10/10 | Complete    | 2026-11-10 |
| 19. Your Brand on the Order Form and in the Shaping Bay | 9/9 | Complete    | 2026-12-08 |
| 20. Pro Files — One Long Sheet and 3D CAD Files | 5/5 | Complete    | 2026-12-10 |
| 21. Community Board Shop | 11/11 | Complete    | 2026-12-12 |
