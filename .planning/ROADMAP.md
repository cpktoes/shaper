# Roadmap: Shaper

## Overview

Shaper started from a working prototype (built in Claude Design) that already proved out the two "secret sauce" calculators — rail band and fin placement — but lived outside the codebase as a single self-contained page. **Milestone v1.0 (Phases 1–4, complete 2026-08-29)** ported that prototype into a real Next.js app and got it live with accounts and saving, proved the geometry math trustworthy and extended it to volume and printable templates, then built the rocker and foil editors as first-class interactive tools. A shaper can now log in, shape a full board design (outline, rocker, rail, foil, fins), see live-calculated rail band dimensions, fin placement and volume, save it as a named model, and print a full-size template to cut foam from — all of it in inches and litres.

**Milestone v1.1 (Phases 5–7, complete 2026-09-06)** gives the shaper a choice. Every board is already stored in millimetres, so this is presentation work: a units chooser in the settings menu, one set of metric formatters and parsers beside the imperial ones in `lib/geometry/units.ts`, and then every place a number is shown — roughly 300 of them across about 25 files — reading the shaper's chosen system instead of assuming inches. It lands in three passes a shaper can see and try one at a time: the chooser itself proving out on the setup screen, then the five design screens, then everything that comes out of a printer.

**Milestone v1.2 (Phases 8–10, complete 2026-09-12)** finishes what the prototype started and takes the app off the desk. The rails screen has always been missing its third tab — the INSTRUCTIONS page that names every mark on a rail cross-section and lets a shaper flip the example between Flat and Domed — along with a 1:1 on-screen view to hold against the foam, a plan and side reference showing where each section sits on the board, and an option to fold that instructions sheet into what gets printed. None of it needs new geometry: the prototype's `halveDeckMark1` flag turned out to be dead code, so the rail-band calculator already in `lib/` draws the example rail exactly as the reference did. The second half is phone work, and it is not polish — the five design screens carry zero responsive breakpoints today, so the phone layout is built from scratch and touch-first: one shared screen shell instead of five copies of the same sidebar-and-canvas layout, drawings that fill the screen, and drag handles on the outline, rocker and foil curves sized for a thumb. It lands in three passes: rails first (the smaller, self-contained port), then the design screens on a phone (where touch drag lives), then everything around them — sign-in, presets, the rack and the summary — walked end to end on a real iPhone and a real Android phone.

**Milestone v1.3 (Phase 11, complete 2026-09-26)** takes the rocker off the drawing board and puts it in real foam. The ROCKER screen stopped being a hand-drawn curve: a shaper sets a target centre thickness, picks a real blank that fits from the US Blanks, Arctic Foam and Marko Foam catalogues (162 blanks seeded from `db/seed/blanks/`, 158 pickable), slides the board along it, and the board's rocker, thickness and foil are read off where it sits in that foam — the four rocker numbers and the foam to remove live, every blank that won't fit listed with why, five Fit & Tip Defaults on the account, and older saved boards reopening hand-set. One phase of thirteen plans, planned, executed, reviewed, verified, walked by the founder and shipped to production in a day and a half.

**Milestone v1.4 (Phase 12, complete 2026-09-27)** models the foil the way a shaper actually cuts it. Phase 11 scaled the blank's thickness profile down to the centre thickness; a shaper does something else with a planer: skins the deck by a roughly constant amount, planes the bottom down to thickness, and only then thins the tips. The founder's brief put that on the screen — a deck skin taken off parallel to the blank's deck, the bottom planed down to centre thickness with the foam to remove shown as planer passes, a bottom curve parallel to the blank's rocker, and tip thinning in the last 12" with a pin-deck or bottom choice — so the DATASHEET's numbers became the numbers a shaper works to. One phase of ten plans, opened on branch `foil-real-shaping` the afternoon v1.3 shipped and live the next morning: production carried migration 0006 before the merge (`125a90f`), the founder passed all eight UAT checks on real phones and the live site, and every one of the phase's 35 declared threats is closed.

**Milestone v1.5 (Phases 13–18, complete 2026-11-14)** got the app ready for a room of shapers and then built what the room asked for. Phase 13 made it safe, tidy and credible for the founder's showing on Saturday 2026-10-10: the security patch, the founder's open decisions, the order form's planer table, a contact page, a privacy page and a link preview. Phase 14 redrew every curve by the rule that follows real foam most closely and ran each tip down in a steady taper. Phase 15 turned "Your Boards" into the Board Rack. Phase 16 drew the board as a solid in a shaping room and exported it for a CNC program. Phase 17 added BOTTOM, where a shaper maps, measures and cuts bottom contours. Phase 18 put a GUIDE on every page. Between and after the phases, quick tasks added Rails v2, wings, the blank picker with a fourth maker and custom rocker, board files both ways, the AkuShaper / Shape3D `.brd` export, and in the last two days opening a `.brd` as a board and boards from 4'0" to 12'0". Going public with tiered subscriptions (the build guide's M5) is the next milestone.

**Milestone v1.6 (Phases 19–22, complete 2026-12-15)** built the first premium features ahead of billing, and the founder added two more phases along the way. Phase 19 put a Pro shaper's own brand on the two things that leave the app: their logo, name, phone and address on the printed order form (one layout for a wide logo, one for a tall or square one) and their logo on all four walls of the 3D shaping bay. Phase 20 added the files a working shaper had asked for: the full-size template as one long sheet for a roll printer, and the board as a STEP solid and a 3D `.dxf` for CAD programs. Phase 21 opened the Community Board Shop: free shapers' boards public, 1–5 stars, the twenty best on the home page, a preview and Open as a Copy. Phase 22 read the blank catalogue's curves from the makers' own Shape3D files. A free shaper's sheet, room and files did not change. Pro is still a mark the founder sets by hand; turning on billing (the build guide's M5) follows as v1.8 — Turn on Pro.

**Milestone v1.7 (Phase 23, complete 2026-12-20)** was one feature built before the paywall, on its own branch `photo-trace`: on TEMPLATE a shaper uploads a photo of a board taken from above, marks its nose and tail tips, and the photo is straightened and scaled so those tips land on the design's tips, then shown see-through behind the outline as a guide to trace a new template over. The photo stays on the shaper's device for the visit and is never saved, shared, exported or printed. The design was settled in sketch 028 (winner C with A's full-screen pick view). Turn on Pro moved to v1.8 at the founder's word ("Own small milestone"). Photo tracing went live on 2026-12-20 as main `945f5888`, and the same evening the arrow keys, a Crop Width slider and a bigger loupe as main `14dcf49f`. Turning on billing (the build guide's M5) is next, as v1.8 — Turn on Pro.

**Milestone v1.8 (Phases 24–32, opened 2026-12-20)** turns on Pro — the build guide's M5 — by one rule: planning is free; cutting and selling are paid. Every design screen, calculator, GUIDE and the 3D view stays free. What a shaper pays for is what they cut from and sell with — full-size printing, photo tracing, the CAD and `.brd` files, their own branding, private boards and more saved boards — in three tiers: Free (3 boards, all public), a low tier at $6 a month or $48 a year (25 boards, 5 of them private) and a high tier at $15 a month or $120 a year (100 boards, private by default), their names picked by the founder from a mocked-up pricing page. Stripe sells them, with Stripe Managed Payments as the legal seller collecting sales tax and VAT. Everyone with an account before go-live becomes a founder: 1 free month of the low tier, then half price for as long as the plan never lapses. It lands in nine steps, each safe to ship on its own: Stripe confirmed and set up in test mode; one tier table behind every check, with the hand-set Pro mark retired; the Pro files built on the server; the tier names, the pricing page and the locks in the page; saved-board limits that never take a board away; paying, managing a plan and the emails; the founders' reward; the terms, the privacy page, a billing FAQ and the announcement; and a full run-through with Stripe's test money before go-live. Until that last step a switch keeps the live site exactly as it is, and nothing is charged for.

## Milestones

- ✅ **v1.0 — the design tool, in inches** — Phases 1–4 (shipped 2026-08-29)
- ✅ **v1.1 — Imperial vs Metric** — Phases 5–7 (shipped 2026-09-06)
- ✅ **v1.2 — Rails Finished, Phone Ready** — Phases 8–10 (shipped 2026-09-12)
- ✅ **v1.3 — Rocker from Real Blanks** — Phase 11 (shipped 2026-09-26)
- ✅ **v1.4 — Foil the Way a Shaper Cuts It** — Phase 12 (shipped 2026-09-27)
- ✅ **v1.5 — Ready for the Shapers** — Phases 13–18 (shipped 2026-11-14)
- ✅ **v1.6 — Premium: Your Brand and Pro Files** — Phases 19–22 (shipped 2026-12-15)
- ✅ **v1.7 — Photo Tracing** — Phase 23 (shipped 2026-12-20)
- 🚧 **v1.8 — Turn on Pro** — Phases 24–32 (opened 2026-12-20)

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

**Milestone v1.6 — Premium: Your Brand and Pro Files (complete)**

- [x] **Phase 19: Your Brand on the Order Form and in the Shaping Bay** - A premium shaper uploads their logo and enters a company or shaper name, phone number and address once on their account; the order form carries them in one of two layouts (a wide logo above the lines, a tall or square logo beside them) and the logo hangs on all four walls of the 3D shaping bay; a free shaper's sheet and room stay as they are (opened 2026-12-07 on branch `premium-branding`) (completed 2026-12-08)
- [x] **Phase 20: Pro Files — One Long Sheet and 3D CAD Files** - Premium file outputs: the full-size template as one long single sheet for a roll printer or print shop, and 3D files in `.dxf` and STEP (`.step` / `.stp`) for CAD programs (completed 2026-12-10 — live as main 263eb37f)
- [x] **Phase 21: Community Board Shop** - Free shapers' boards are public, any public board can be rated 1–5 stars, the top 20 show as small cards under Start a Board on the home page, and a View all page (with Back) lists the top 50 at a time with a page turner, up to 10 small cards a row each showing the board's name, Length, Width, Volume and stars; a premium shaper's boards are private by default and can be made public (added 2026-12-10) (completed 2026-12-12 — live as main d962fa62)
- [x] **Phase 22: High-Res Blanks from the Makers' Shape3D Files** - The blank catalogue's rocker, deck and outline curves read from US Blanks', Marko's and Arctic's own Shape3D files (Millennium when its files arrive), the originals git-ignored and never shared, one generated file only; catalogue links unchanged; PDFs and OLD files skipped (added 2026-12-14) (completed 2026-12-15 — live as main e7494d95)

**Milestone v1.7 — Photo Tracing (complete)**

- [x] **Phase 23: Trace a Template from a Board Photo** - A camera button on TEMPLATE uploads a photo of a board from above; the shaper marks the nose and tail tips in a full-screen zoomable pick view with a level line and a ×6 loupe; the photo is turned straight and scaled so the tips land on the design's tips and shows see-through behind the outline, with a see-through slider, crop to the picked board, hide and remove; kept on the device for the visit only, never saved, exported or printed (opened 2026-12-18 on branch `photo-trace` from sketch 028) (completed 2026-12-19 — live 2026-12-20 as main 945f5888)

**Milestone v1.8 — Turn on Pro (in progress)**

- [ ] **Phase 24: Stripe Confirmed and Set Up in Test Mode** - Before any code leans on it: Stripe Managed Payments confirmed as the legal seller for a US sole proprietor in California, both paid tiers priced in Stripe's test mode, and the founders' free months and half price tried there; nothing on the live site changes
- [x] **Phase 25: One Tier Table Behind Every Check** (completed 2026-12-22, live 2026-12-24) - One tier table and one reader decide every lock and limit, the hand-set `{"plan":"pro"}` mark is retired into the app's own account record, and a switch keeps the live site exactly as it is until go-live
- [x] **Phase 26: Pro Files Built on the Server** (completed and live 2026-12-24) - The One Long Sheet, STEP, 3D `.dxf` and `.brd` export made on the server and handed only to a shaper whose tier includes them, still saving from the tap in Safari, on an iPhone and from the Home Screen app
- [x] **Phase 27: Tier Names, the Pricing Page and the Locks in the Page** - The founder names the tiers from a mocked-up pricing page; the pricing page is built from the tier table; every screen gives each tier exactly what it includes, each lock naming the tier that unlocks it — behind the switch (completed 2026-12-26)
- [x] **Phase 28: Saved-Board Limits That Never Take a Board Away** - 3 / 25 / 100 boards (none / 5 / all private), checked on the server wherever a board is made, a plain message at the limit, and a downgrade that never deletes, hides or publishes a board — behind the switch
- [x] **Phase 29: Paying — Checkout, Managing a Plan and the Emails** - Stripe's hosted checkout, the tier unlocking within seconds on every device, moving up to EPIC, card and cancel in the app, receipts and failed-card notices, the consent record, and the 14-day refund done by hand — all with Stripe's test money
- [x] **Phase 30: The Founders' Reward** - Every account made before launch day is an early user: 1 free month of the GOOD plan with no card, then half price, if started within 60 days, kept while the plan never lapses, and every board kept (completed 2027-01-01)
- [x] **Phase 31: Terms, Privacy, a Billing FAQ and Telling the Shapers** - The terms and privacy page rewritten for Stripe, renewals, cancelling, refunds and price changes; a plain-English billing FAQ; and every shaper told what is changing before launch day
- [ ] **Phase 32: Test Money Run-Through and Go-Live** - The whole paying path proven with Stripe's test money, the site on Vercel's paid plan with live and test keys kept apart, the switch turned on, and the founder's own first real purchase refunded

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

### Milestone v1.6: Premium: Your Brand and Pro Files (Phases 19–22, complete 2026-12-15)

Shipped — 32 plans across four phases (2026-12-07 → 2026-12-15), with 37 quick tasks and 18 fast tasks run between
v1.5's close and this one. Opened on branch `premium-branding` at the founder's word: "Let's start a GSD phase on its
own branch for a user uploading their own logo and contact info for personalized branding. This will be a premium
feature." Phase 19 (Your Brand on the Order Form and in the Shaping Bay): a Pro shaper's logo, name, phone and
address on the order form in one of two layouts, and the logo on the 3D bay's four walls, live 2026-12-08 as main
`927851ea`. Phase 20 (Pro Files): the Full Sized Template as one long sheet for a 24" roll, Export STEP File and
Export 3D .dxf File, live 2026-12-10 as main `263eb37f`. Phase 21 (Community Board Shop, added 2026-12-10): public
boards, 1–5 stars, the top twenty under Start a Board, `/shop` fifty a page, a preview and Open as a Copy, Report,
Hide and a display name for every signed-in shaper, live 2026-12-12 as main `d962fa62` and tuned by thirteen quick
tasks after the founder's walk. Phase 22 (High-Res Blanks from the Makers' Shape3D Files, added 2026-12-14): 142 of
the 230 blanks read from US Blanks', Marko's and Arctic's own files, Arctic's plug rockers in a chooser, the files
never leaving the founder's machine, live 2026-12-15 as main `e7494d95`. Outside the phases: every slider speaking its
name, the `.brd` import's closer bottom and nose-concave fits, a centre-to-nose rail blend, the order form as a PDF,
the Board Rack's row rule, the app and tab icons and the account panel following the theme — the last of it live as
main `4f9ce6c7`. No milestone audit was run; each phase closed on its own verification, all four passed, with five
overrides recorded at the founder's word in Phases 19 and 20. Pro is a mark set by hand; billing is v1.8. Full phase
detail archived in
[`.planning/milestones/v1.6-ROADMAP.md`](milestones/v1.6-ROADMAP.md); requirements in
[`.planning/milestones/v1.6-REQUIREMENTS.md`](milestones/v1.6-REQUIREMENTS.md); phase artifacts in
[`.planning/milestones/v1.6-phases/`](milestones/v1.6-phases/).

### Milestone v1.7: Photo Tracing (Phase 23, complete 2026-12-20)

Shipped — 6 plans in one phase (2026-12-18 → 2026-12-20), with 8 quick tasks and 1 fast task run between v1.6's close
and this one. Opened on branch `photo-trace` at the founder's word: "Lets start this on it's own branch, before I add a
paywall", and kept as its own small milestone, with Turn on Pro moved to v1.8 ("Own small milestone"). Phase 23 (Trace
a Template from a Board Photo), designed in sketch 028 (winner C with A's full-screen pick view): a Camera button on
TEMPLATE takes a photo of a board shot from above, the shaper marks its nose and tail in a full-screen Pick the Tips
view with a level line through each tip and a ×6 loupe, and the photo sits behind the outline turned straight and
scaled so those tips land on the design's tips — under the WINGS tab too, lined up through every zoom, turn and length
change. The photo stays on the shaper's device for the visit and is never saved, shared, exported or printed. Verified
9/9 and approved at the founder's look on 2026-12-19 with one change (Crop to This Board a hard band with its soft edge
wholly outside the board); live 2026-12-20 as main `945f5888`. The same evening the arrow keys, a Crop Width slider and
a bigger loupe went live as main `14dcf49f` (quicks 261220-j91, 261220-k0m); background removal was dropped at his
word. Alongside on `main`: Millennium's own Shape3D files for 58 of its 61 blanks, Arctic's default rockers, and Safari
on a Mac printing through its own tab. No milestone audit was run; the phase closed on its own verification. Full phase
detail archived in
[`.planning/milestones/v1.7-ROADMAP.md`](milestones/v1.7-ROADMAP.md); requirements in
[`.planning/milestones/v1.7-REQUIREMENTS.md`](milestones/v1.7-REQUIREMENTS.md); phase artifacts in
[`.planning/milestones/v1.7-phases/`](milestones/v1.7-phases/).

### Milestone v1.8: Turn on Pro (Phases 24–32, opened 2026-12-20)

Opened at the founder's word on 2026-12-20 on branch `turn-on-pro` ("let's start v1.7 Turn on Pro using GSD there's a
lot to discuss here" — renumbered v1.8 once photo tracing took v1.7). Built on the research of the same day
(`research/SUMMARY.md`) and his decisions on it (REQUIREMENTS.md): Stripe directly, with Stripe Managed Payments as the
seller; the research's free tier; $6 / $48 and $15 / $120; boards 3 / 25 / 100; founders 1 free month (3 until 2026-12-27), then half
price, the hand-marked Pro accounts among them; `.brd` export and Open as a Board to the low tier (moved
from the high tier on 2026-12-21), announced; photo tracing from the low tier; a 14-day refund on the first payment, once per shaper; no lawyer on retainer. Nothing is
charged for until Phase 32 goes live. Every earlier phase ships on its own, with the new locks, limits and pricing page
behind a switch that keeps the live site as it is. Each new database table goes into production by the founder's hand
before the code that uses it (CLAUDE.md, Database). Phases 24, 26, 29 and 30 need research during planning.

### Phase 24: Stripe Confirmed and Set Up in Test Mode

**Goal**: Before any code leans on it, the founder knows Stripe Managed Payments will sell Shaper Assistant for him and how a founder's price lives in Stripe, and Stripe's test mode holds every price — with nothing on the live site changed
**Depends on**: Nothing (first phase of v1.8)
**Requirements**: None of its own — the groundwork the paying and founders' phases stand on
**Success Criteria** (what must be TRUE):

  1. The founder has a written answer on whether Stripe Managed Payments will be the legal seller for a US sole proprietor selling from California — its fee, the countries it sells to, which receipts and reminders it emails itself, and whether it allows the 14-day refund rule — and the fallback (Stripe Tax, with him registering for California sales tax) is written out in case it says no.
  2. Stripe's test mode holds both paid tiers, monthly and yearly, at $6 / $48 and $15 / $120, and a throwaway test checkout adds the right tax for a California, a UK and an EU address and passes a test card that asks for the bank's extra check. *(Planning note 2026-12-21: California does not tax this software until 2027-01-01, so $0 is right before then; the check is repeated after, D-17.)*
  3. The founders' offer is tried in test mode — 3 months of the low tier with no card, then $3 a month or $24 a year, or the high tier at $7.50 a month or $60 a year — and the recipe, including how the half price survives a change of plan, is written down for the founders' phase. *(Planning note 2026-12-21 (Phase 24): the app grants the 3 months itself, so what is tried in Stripe is "start paying now", D-10/D-11.)*
  4. Stripe's test keys stay on the founder's machine and the development database; the live site has no Stripe key and behaves exactly as before.

**Plans**: 6/6 plans executed in 4 waves (planned 2026-12-21; the checker's one finding, a check in 24-06 that could not pass, fixed). COMPLETE 2026-12-21: verified 4/4 (24-VERIFICATION.md), code review fixed 7 of 9 warnings with 3 deferred to to-dos, security secured 37/37. Managed Payments was "Ready to use" on the live account and the sandbox; Stripe's twelve replies filed. SC2's California half waits on a checkout on or after 2027-01-01 (to-do); the change-of-plan billing and the founders' day-60 portal choices are to-dos for Phases 29–30.

**Wave 1**

- [x] 24-01-PLAN.md — The two tiers' eight prices, their fixed names and the two portal setups as tested code, with a re-runnable script that makes and checks them and refuses a wrong or live key
- [x] 24-02-PLAN.md — The Stripe answers page (questions ready to send, what he keeps of all eight prices, the yes route and both no routes), the founder's checklist, and the January California to-do

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 24-03-PLAN.md — The tested rule for who is offered a founders' price, and the sandbox tool that opens test checkouts and the portal and reads the results back
- [x] 24-04-PLAN.md — *(the founder, sitting 1)* The founder makes the Stripe account, applies for Managed Payments, sends the questions and adds the test key; the script then makes the prices in the sandbox and shows the key is in Development only

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 24-05-PLAN.md — *(the founder, sitting 2)* Four test checkouts (California, UK, Germany, a founding shaper) paid by the founder and read back with their tax and the bank's extra check, labelled Managed Payments or stand-in

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 24-06-PLAN.md — *(the founder, sitting 2)* The founders' price proven through three changes of plan in the portal, the recipe for the founders' phase finished, Stripe's replies filed or marked awaited, and the closing checks

Cross-cutting constraints: no live key is ever accepted; no key is printed, or seen in chat or a file; no app page uses Stripe yet; agents never act as the founder with Stripe.
**UI hint**: no

### Phase 25: One Tier Table Behind Every Check

**Goal**: Every Pro check in the app asks one reader built on one tier table, the founder's hand-set Pro mark stops being a way around billing, and a switch keeps the live site exactly as it is until go-live
**Depends on**: Phase 24 (how Stripe holds a founder's price shapes the new account record)
**Requirements**: TIER-07, SRV-02
**Success Criteria** (what must be TRUE):

  1. Every shaper sees the live site exactly as before: a free shaper's boards are public, and the accounts the founder marked Pro keep their logo, private boards and Pro files.
  2. Setting `{"plan":"pro"}` on an account by hand in Clerk no longer turns anything on; the accounts that carried it are held in the app's own account record instead, and the founder reads their count back after the backfill.
  3. Moving a feature between tiers, or changing a tier's board count, is a one-line change in one tier table, and every server check — saving, making a board private, branding, the Shop logo, the Pro files — asks one reader; a test fails if anything still reads the old mark.
  4. The new account record went into production by the founder's hand before the code that uses it, and was read back; deleting an account deletes its record too.
  5. A switch keeps every new lock and limit off on the live site until go-live, while on his own machine the founder can try the app as Free, the low tier or the high tier.

**Plans**: 8/8 plans executed in 4 waves (planned 2026-12-21; research rulings D-14..D-17 — Phase 25 ships with Phase 26, not on its own; the checker passed it first look with three notes; 25-01's 22-file tracer accepted as one first slice). Executors: fable on the entitlement path, opus for the page and the picker, sonnet for the closing gate.

**Wave 1**

- [x] 25-01-PLAN.md — Build the one tier table and the one reader, put the account record into the development database, and prove the path on Make private

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 25-02-PLAN.md — The founder's re-runnable script that moves hand-marked Pro accounts, and his own, into the account record, run twice on development
- [x] 25-03-PLAN.md — A new board, a copy, an import and a brand save each ask the tier table; a failed read stores nothing
- [x] 25-04-PLAN.md — The Shop logo is decided from the owner's own record with no call to Clerk; the brand and community screens ask the reader
- [x] 25-05-PLAN.md — The page is handed the shaper's tier once, and the rack, name prompt, 3D page and export preview each ask about the feature they draw

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 25-06-PLAN.md — The dev-only "See the app as" row in App Default Settings, proven absent from a production build, with three pictures for the founder
- [x] 25-07-PLAN.md — Delete the old Pro-mark reader and land the tests that fail if the mark is read again or a check trusts the browser

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 25-08-PLAN.md — Write the founder's Phase 26 go-live checklist and run the phase's gate once: all unit tests, the whole browser suite, the production-build specs

**UI hint**: no

### Phase 26: Pro Files Built on the Server

**Goal**: The One Long Sheet, the STEP file, the 3D `.dxf` and the `.brd` export are made on the server and handed only to a shaper whose tier includes them, so none of them can be taken for free
**Depends on**: Phase 25
**Requirements**: SRV-01
**Success Criteria** (what must be TRUE):

  1. A shaper whose tier includes them (the low tier for `.brd`, the high tier for the rest; today, an account the founder marked Pro) taps Export STEP File, Export 3D .dxf File, One Long Sheet or Export .brd File and the file saves — in Chrome and Safari on a computer, and on a real iPhone in Safari and from the Home Screen app — with "Preparing…" and the failed line working as they do today.
  2. A shaper whose tier does not include a file cannot get it, even with the browser's developer tools: the server refuses, and the free app no longer carries the code that builds those files.
  3. Each file matches the one the browser made before for the same board — a 12'0" board's STEP and `.dxf` arrive whole — and opens in the programs it opened in before.
  4. Until go-live, Export .brd File and its Board file preview still work for every shaper, now made on the server, and the app's own board file stays free for everyone.

**Plans**: 9/9 plans executed

Plans:
**Wave 1**

- [x] 26-01-PLAN.md — The One Long Sheet is made by the server and saved in one tap; the server decides who may have each file; the 25-an-hour count gets its table

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 26-02-PLAN.md — The STEP, 3D .dxf and .brd are made on the server, byte for byte the files the page makes today
- [x] 26-03-PLAN.md — The go-live switch learns its third setting: every signed-in shaper gets Pro free until charging starts
- [x] 26-04-PLAN.md — Both ways to save (one tap, or Preparing… then Save), the no-connection and too-many-files lines, and TEMPLATE's Download PDF finished

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 26-05-PLAN.md — The 3D page: STEP and 3D .dxf save in one tap with Preparing…, and Export .brd File previews the server's own file
- [x] 26-06-PLAN.md — The founder's picker gains "As the live site will be until charging starts"

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 26-07-PLAN.md — The code that makes the Pro files is taken out of the free app, and proven gone in the built site

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 26-08-PLAN.md — The 17 iPhone-only test failures measured, fixed or given a written reason and a real-iPhone check

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 26-09-PLAN.md — The go-live page extended (both tables, Preview look, the interim setting, live look) and the whole phase's gate run once

**UI hint**: no

### Phase 27: Tier Names, the Pricing Page and the Locks in the Page

**Goal**: The founder names the tiers from a mocked-up pricing page, and every screen gives each tier exactly what it includes — every lock naming the tier that unlocks it and leading to the pricing page — all behind the switch until go-live
**Depends on**: Phase 25, Phase 26
**Requirements**: TIER-01, TIER-02, TIER-03, TIER-04, TIER-05, TIER-06, SRV-03, BILL-01, BILL-07
**Success Criteria** (what must be TRUE):

  1. The tiers are named FAIR (free), GOOD and EPIC, picked by the founder from a mocked-up pricing page (sketch 029), and the pricing page, built from the one tier table, compares Free and both paid tiers, monthly and yearly: $6 a month or $48 a year, $15 a month or $120 a year, with tax added at checkout where it applies.
  2. As Free, a shaper still uses every design screen — TEMPLATE with WINGS, ROCKER, BOTTOM, RAILS with its Advanced menus, VOLUME, FINS with every fin model, SUMMARY, 3D and every GUIDE — and, with a free account, prints the Overview Sheet and the whole order form, its foot reading "Made with www.ShaperAssistant.com" as on every tier.
  3. As the low tier, a shaper also prints the Full Sized Template, the Paper Saver and RAILS' full-size rail, traces over a photo, exports a `.brd` and opens one as a board; as the high tier, they also get the long sheet, STEP, 3D `.dxf` and their own branding on the order form, the 3D bay's walls and in the Shop — and every control a tier lacks says which tier unlocks it and leads to the pricing page.
  4. On every tier a shaper can still save and open the app's own board file, see a `.brd` file's preview and delete their account.
  5. The locks that can only live in the page are listed in one place, each with a test, and opening a board that uses a locked feature never changes or strips a value in it.

**Plans**: 12/12 plans executed in 5 waves

Plans:
**Wave 1**

- [x] 27-01-PLAN.md — The names FAIR, GOOD and EPIC and the prices beside the tier table, the one lock rule, and the first padlock end to end: Open as a Board, its lock window, See Plans, and the free-account window before a print

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 27-02-PLAN.md — Receipts read Shaper Assistant Plan: GOOD and Plan: EPIC, and a test holds every name and price to one place
- [x] 27-03-PLAN.md — The pricing page: three colour cards, Monthly and Yearly, the full table, and the footer's Pricing link
- [x] 27-04-PLAN.md — The order form's "Designed with Shaper Assistant" line for FAIR, and the padlock on RAILS' full-size Print
- [x] 27-05-PLAN.md — Print Template: padlocks on the Full Sized Template, the Paper Saver and the One Long Sheet, with every preview still open
- [x] 27-06-PLAN.md — The Camera's padlock on TEMPLATE and the 3D page's three export padlocks
- [x] 27-07-PLAN.md — YOUR BRAND, the Board Rack's padlocked Make Private, the save box's line by tier, and the real names in the founder's picker

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 27-08-PLAN.md — One tested list of the locks that live only in the page, and the proof that no lock ever changes a board
- [x] 27-10-PLAN.md — From looking at the built screens: the founder's band colours for EPIC in Slate and all three plans in Phosphor, the lock windows' accent buttons in the dark themes, and a dimmed ground behind a lock window

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 27-09-PLAN.md — Phone sizes, every new word on one page for the founder to mark up, the whole phase's gate, and his walk list
- [x] 27-11-PLAN.md — The founder's ask (D-22): Open as a Board and the Shop's Open as a Copy keep the accent colour in Slate and Phosphor

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 27-12-PLAN.md — The founder's two wording choices (D-23), and the sign-in card dims the window under it

**Wave 6** *(from the founder's walk, 2026-12-26)*

- [x] 27-13-PLAN.md — One foot on every order form, "Made with www.ShaperAssistant.com", and the pricing table's Order form row (D-26, D-27)
- [x] 27-14-PLAN.md — A plain mark on every private board, and GOOD's count of private boards used (D-28, D-29)
- [x] 27-16-PLAN.md — One name for the Camera, "Trace a Photo", and "Full-Size" everywhere (D-33)

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 27-15-PLAN.md — A pricing link on the sign-in card, and the save box's lines for GOOD and EPIC (D-30, D-31, D-32)

Cross-cutting constraints: with the switch off or at `interim` nothing a shaper sees or prints changes; every lock goes through the one lock rule; no lock writes to a board; a plan that could not be read never shows a padlock.
**UI hint**: yes

### Phase 28: Saved-Board Limits That Never Take a Board Away

**Goal**: Each tier saves up to its number of boards and private boards, checked on the server wherever a board is made, and dropping a tier or cancelling never deletes, hides or publishes a board — behind the switch until go-live
**Depends on**: Phase 27 (the pricing page a shaper at the limit is sent to)
**Requirements**: LIMIT-01, LIMIT-02, LIMIT-03
**Success Criteria** (what must be TRUE):

  1. As Free, a shaper saves up to 3 boards, all public in the Shop; as the low tier, up to 25, of which up to 5 private; as the high tier, up to 100, private by default.
  2. A shaper at their limit is told plainly why a new board won't save and how to make room — upgrade on the pricing page, or delete a board — whether the board came from Save, Duplicate, Open as a Copy, Import my designs or Open as a Board, and the server refuses it even when the page is bypassed.
  3. After dropping to a lower tier, every board over the new limit still opens, edits and prints, private boards stay private, nothing is deleted, hidden or published, and only new boards are blocked.
  4. An account holding 100 boards still opens the home page and its Board Rack on a phone without a long wait, measured.

**Plans**: 12/12 plans executed in 7 waves (planned 2026-12-27; research rulings D-13..D-22, three of them the founder's own words; no UI-SPEC on his word, the pictures he picked stand in; the checker found faults on three looks and passed the fourth; 28-01's 26-file tracer accepted as one first slice). Executors: fable on the server's limit path, opus for screens and words, sonnet for the race script and the closing gate.

**Wave 1**

- [x] 28-01-PLAN.md — The tracer: with charging on, a FAIR shaper with a full rack presses Save on a new board, the server refuses inside the write, a window opens and the work is kept
- [x] 28-02-PLAN.md — A sixth choice in See the App As, "When my plan can't be read", so this phase's screens can be walked with it

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 28-03-PLAN.md — Duplicate and Make Private are held to the limit on the server, and the rack and the server count private boards the same way
- [x] 28-04-PLAN.md — A script that proves, on the development database, that two saves at once cannot pass the limit

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 28-06-PLAN.md — The home page with 100 boards: the server sends each board's numbers, and a script measures the wait on a phone
- [x] 28-08-PLAN.md — The strip on the design pages, the full-rack window before the name box, and the name box's "board 3 of 3" line

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 28-05-PLAN.md — Import my designs is limited on the server, row by row, and names what it left out and why; the practice page can play it signed out
- [x] 28-07-PLAN.md — The Board Rack's heading count, the line after a drop, and the two ask-first boxes

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 28-09-PLAN.md — Import my designs shows a tick list for any file with two or more new boards: all ticked when they fit, the first that fit when they don't; a name box on a row left out for its name; the display name given in the section
- [x] 28-10-PLAN.md — Three leftovers when a shaper opens another board while an answer is on its way

**Wave 6** *(the founder's wording ruling D-23, 2026-12-27; blocked on Wave 5 completion)*

- [x] 28-12-PLAN.md — Wherever the app points at a plan it says "the GOOD plan", "the EPIC plan"

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 28-11-PLAN.md — One test listing every place a board is written, every new word on one page, the founder's walk list and the phase gate

Cross-cutting constraints: every limit goes through one function, `limitsInForce`, which answers nothing with the switch off, at `interim`, signed out or for a plan that could not be read, so the live site does not change; no plan change ever writes to a board; the orchestrator, never an executor, runs the race script (after wave 2), the phone measurement (after wave 3), the production tests and the full browser suite (after wave 6).
**UI hint**: yes

### Phase 29: Paying — Checkout, Managing a Plan and the Emails

**Goal**: A signed-in shaper can buy a plan, move up to EPIC, update a card and cancel entirely in the app, the tier unlocking within seconds — all with Stripe's test money, behind the switch, with no real card taken
**Depends on**: Phase 24, Phase 28
**Requirements**: BILL-02, BILL-03, BILL-04, BILL-05, BILL-06, BILL-08, BILL-09
**Success Criteria** (what must be TRUE):

  1. From the pricing page a signed-in shaper subscribes monthly or yearly in Stripe's hosted checkout, which adds tax with Stripe as the seller; the renewal terms and one tick box stand in the app's own window just before it (Stripe refuses our words beside its button; the founder's D-01, 2026-12-27), and the app keeps a record of the shaper's consent, including the immediate-access agreement EU and UK buyers give.
  2. Within seconds of paying, the tier is unlocked on every device the shaper is signed in on, without signing out and back in.
  3. In the app, without contacting anyone, a shaper moves up from GOOD to EPIC and is charged rightly on the day, updates their card and cancels; Stripe's own page offers no move down and no switch between monthly and yearly; a cancelled plan keeps its tier to the end of the paid period, then the account drops to Free with every board kept.
  4. The shaper is emailed a receipt for every charge and a notice when a card fails; a failed card keeps the tier for a grace window before the account drops to Free.
  5. A shaper who asks by email within 14 days of their first payment is refunded in full by the founder in Stripe's dashboard, once per shaper, and the app drops the account to Free by itself; a renewal is not refunded.

*Shortened by the founder on 2026-12-27: free trials, his own screen for giving a tier away, refunds by the app, moving down or switching monthly and yearly, and the yearly renewal reminder wait until just after launch (AFTER-01 to AFTER-05 in REQUIREMENTS.md).*

**Plans**: 11/11 plans executed, in 6 waves (planned 2026-12-28; the buyer's email dropped the same day, D-10; no UI-SPEC, as in 27 and 28; it stops twice for the founder's test-money sittings)

**Wave 1**

- [x] 29-01-PLAN.md — A shaper picks GOOD, ticks the box, pays on Stripe's page and has the plan
- [x] 29-02-PLAN.md — What Stripe's own pages may offer: card, cancel, move up; and the test tool's commands

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 29-03-PLAN.md — The founder's first sitting: Stripe's test settings, one test purchase, and how a move up is really charged
- [x] 29-04-PLAN.md — Stripe's messages reach the app; refunds and disputes end the plan they paid for; the founder's notes
- [x] 29-11-PLAN.md — Signing in on the way, coming back to the same page with the board as it was, other devices catching up

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 29-05-PLAN.md — Your plan in the account window

**Wave 4** *(blocked on Wave 3 completion; 29-06 also waits for the first sitting)*

- [x] 29-06-PLAN.md — Moving up from GOOD to EPIC, the difference paid that day
- [x] 29-07-PLAN.md — Deleting an account ends its plan first
- [x] 29-12-PLAN.md — The strip that says a card failed

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 29-08-PLAN.md — Every new word on one page, the walk sheet, the go-live list and the phase gate

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 29-09-PLAN.md — The founder's second sitting: the whole paying path with test money

**UI hint**: yes

### Phase 30: The Founders' Reward

**Goal**: Everyone with an account before launch day is an early user — 1 free month of the GOOD plan, then half price (started within 60 days) kept as long as their plan never lapses, and every board kept
**Depends on**: Phase 29 (the Stripe prices a founder's offer is built on)
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, FOUND-05, GRANT-03
**Success Criteria** (what must be TRUE):

  1. Every account made before the launch moment is recorded as an early user automatically, and one made after it is not. Accounts once marked Pro by hand are treated no differently, and their hand-given EPIC ends at launch; the site owner's own plan is untouched. (The run on production and its read-back are Phase 32's.)
  2. A signed-in early user sees their own deal on the pricing page: 1 month of the GOOD plan free with no card, the day it ends shown; then, started within 60 days of launch, GOOD at $3 a month or $24 a year, or EPIC at $7.50 a month or $60 a year. GOOD bought in the free month is first charged when the month ends; EPIC is paid, and opens, the day it is bought.
  3. An early user keeps the half price as long as the plan never lapses; a failed card keeps it for its 14 days; a plan that lapses inside the 60 days can be started again at half price.
  4. An early user keeps every board saved before launch, even beyond their plan's limit.

*Reworded 2027-01-01 to the founder's later rulings (30-CONTEXT, 32-CONTEXT D-14).*

*Shortened by the founder on 2026-12-27: 1 free month, not 3; the Founder mark and the 30 days to come back wait until just after launch (AFTER-06, AFTER-07). Settled 2026-12-29 by the founder: the free month starts on launch day for everyone, and either plan can be started at half price until the same day, 60 days after launch; after that, full price.*

**Plans**: 15 plans, in 11 waves (planned 2026-12-29, 30-10 added the same evening, revised the same day after the plan check; 30-11 to 30-15 added 2026-12-30 for two rulings the founder made after seeing the windows: a plan bought in the free month is first charged the day the free month ends, with the EPIC plan open right away, D-24, which overturns D-11 (the EPIC half was replaced by 32-CONTEXT D-14: EPIC is paid the day it is bought); and the seller's name and address come out of the payment windows, D-25, which overturns D-19; no migration for either; no UI-SPEC, as in 27, 28 and 29; never more than two plans at once, and one at a time from wave 6 on; it stops twice, at the end, for the founder's test-money sitting, now in two short parts four and a half hours apart so he sees the first payments arrive (30-09 and 30-12 to 30-15 revised 2026-12-30 after the plan check: the GOOD plan is kept until the EPIC purchase is finished, and the agent runs everything in the sittings but the sign-ups, the cards and Stripe's own pages); the window's terms line and the new words beside the box, D-17 and D-18, are built here for every buyer; his own account is never charged, D-21; everyone signed up before launch gets the same deal, so the plans from the old Pro tag end at the launch moment, D-22)

**Wave 1**

- [x] 30-01-PLAN.md — The record and the rule: one launch moment on each account, and the free month and the 60 days worked out from it in one place

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 30-02-PLAN.md — An early user has the GOOD plan free, sees the day it ends, starts paying at $3 a month and comes back on it
- [x] 30-03-PLAN.md — A half-price plan's real price stored, shown in Your plan and told to the founder; refunds, deleted accounts and renewals proved

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 30-04-PLAN.md — Moving up at the right price, Your plan handed its early facts, and who is offered which price at every door
- [x] 30-05-PLAN.md — The script the founder runs to mark the early users, with a look first and a read-back; the plans from the old Pro tag ended in the same write; his own plan untouched; what he does at go-live

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 30-06-PLAN.md — The window before payment, for every buyer: the Terms of Service line, the words that say the plan renews, and who is selling; every early user's window
- [x] 30-07-PLAN.md — The pricing page, Your plan and the last week's strip for an early user; the free month ending with every board kept
- [x] 30-10-PLAN.md — The payment windows in about half the words, as the founder asked when he saw them

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 30-08-PLAN.md — Every new word on one page, the walk sheet, the go-live list and the phase gate (the gate's Android run of the neighbouring specs and the built-site run were left for 30-14)

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 30-11-PLAN.md — A plan bought in the free month: the card taken, nothing charged, first paid the day the free month ends, and the EPIC plan open right away by one rule (D-24)

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 30-12-PLAN.md — A change of mind before the first payment at every door: from GOOD to EPIC right away with the GOOD plan kept until the EPIC purchase is finished, cancelling, a deleted account; what the founder is told; the two tools for his sitting

**Wave 8** *(blocked on Wave 7 completion)*

- [x] 30-13-PLAN.md — The seller's name and address out of both payment windows (D-25); the pricing page's buttons, the stand-ins and every early-user browser test for D-24

**Wave 9** *(blocked on Wave 8 completion)*

- [x] 30-14-PLAN.md — The walk sheet and the go-live list rewritten, then the phase gate: the whole unit suite, types, lint, every phase spec on three devices, a production build and the built-site specs

**Wave 10** *(blocked on Wave 9 completion, the code review, the security check and the built-site run after the last fix)*

- [x] 30-09-PLAN.md — The founder's first sitting: the GOOD and EPIC plans bought in the free month with test money, nothing charged, one with a card that will fail, and what Stripe holds for them read back

**Wave 11** *(blocked on Wave 10 completion and four and a half hours)*

- [x] 30-15-PLAN.md — The founder's second sitting, under ten minutes: the first payments arrive and one fails as meant, then a move up at half price and one after the 60 days

**UI hint**: yes

### Phase 31: Terms, Privacy, a Billing FAQ and Telling the Shapers

**Goal**: The terms, the privacy page and a plain-English billing FAQ describe the paid tiers honestly, and every shaper hears what is changing before launch day
**Depends on**: Phase 30 to finish; its words are drafted ahead of it, so the notice to shapers can start early (2026-12-27). The terms promise 14 days' notice before a meaningful change to them (section 13). The terms already say some features may need a paid plan and may change at any time (sections 3 and 8), so launch day itself may not need the 14 days; the changed terms do. Put to the founder 2026-12-29: about a week's notice, with the new terms reaching existing accounts 14 days after the notice and a buyer agreeing to them on buying. **He agreed the same day**; the payment window names the terms first (Phase 30, D-17)
**Requirements**: LEGAL-01, LEGAL-02, LEGAL-03, LAUNCH-03
**Success Criteria** (what must be TRUE):

  1. The terms say that prices and which features sit in which tier may change, and that a change reaches a paying shaper only at their next renewal, with at least 30 days' emailed notice and the right to cancel.
  2. The terms and privacy pages say that Stripe charges and collects every payment for us and set out renewal, cancelling and the 14-day refund rule; the `[PAYMENT PROVIDER]` placeholder is gone. *(Planning note, 2026-12-25: both pages also say every paid plan starts boards private and shows the logo in the Shop; only EPIC does, so those sentences are corrected here.)*
  3. A plain-English billing FAQ answers what each tier includes, what happens to boards on a downgrade, refunds and the early users' price.
  4. Before launch day shapers are told on the site (no email: 32-CONTEXT) about the plans, the early users' deal and `.brd` export and Open as a Board moving to the GOOD plan, with the date it all starts.
  5. From the day the notice goes out until launch day, `/pricing` opens to be read: the three plans, their prices, the board limits and the side-by-side table, the day plans start in place of every buying button, and the early users' free month and half price said plainly. Nothing can be bought, no plan is marked as the reader's own, and on launch day the page becomes the ordinary one by itself. The day is one server setting; without it the page stays "not found", as today. *(The founder, 2026-12-29, so the email can link to the tick list.)*

**Plans**: 7 plans in 4 waves (planned 2026-12-30; no UI-SPEC, as in 27 to 30; never more than two builders at once)

**Wave 1**

- [x] 31-01-PLAN.md — Every new word on one page for the founder, and one helper for calendar days

**Wave 2** *(blocked on Wave 1; shares no file with 30-11 to 30-13)*

- [x] 31-02-PLAN.md — The new terms and privacy page ready to go live in one command, with a guard against an unfilled day
- [x] 31-03-PLAN.md — The one launch-day setting, every date worked out from it, and the FAQ page

**Wave 3** *(blocked on Wave 2; 31-05 and 31-06 also wait for Phase 30's plans 30-11 to 30-13; two builders at a time)*

- [x] 31-04-PLAN.md — The thank-you email, the list of addresses and the founder's sheet for sending it
- [x] 31-05-PLAN.md — The pricing page opens to be read before launch, and the server's refusal to sell is pinned
- [x] 31-06-PLAN.md — The foot of every page links to Pricing and the FAQ, and Your plan links to the FAQ

**Wave 4** *(blocked on Wave 3)*

- [x] 31-07-PLAN.md — The note on the site until launch day, the go-live page, the founder's walk sheet and the phase's gate
**UI hint**: yes

### Phase 32: Test Money Run-Through and Go-Live

**Goal**: The whole paying path is proven with Stripe's test money, the site moves to Vercel's paid plan with live and test keys kept apart, and Pro is switched on for every shaper
**Depends on**: Phase 31 (and every phase before it)
**Requirements**: LAUNCH-01, LAUNCH-02
**Success Criteria** (what must be TRUE):

  1. Before any real card, the whole path runs on a production build with Stripe's test money: buy, unlock, cancel, re-lock, a declined renewal, a card needing the bank's extra check, a refund, an early user's expired card, and deleting an account with a live plan (which ends the plan).
  2. The site is on Vercel's paid plan before the first real charge; live keys sit only in production and test keys everywhere else, and the app refuses to take a payment if a key is in the wrong place.
  3. After the full browser suite and a code review of the whole branch, the switch is turned on: the pricing page, the locks and the limits are live for every shaper, and the early users are fixed at the launch moment.
  4. The founder buys a plan on the live site with real money, from a new account, sees the tier unlock, and refunds it.

**Plans**: 10/11 plans executed
Plans:

- [x] 32-10-PLAN.md — EPIC is paid for the day it is bought, in the free month too (his ruling of 2026-12-30)
- [x] 32-01-PLAN.md — Safeguards on the live Stripe setup: the right account, no price replaced, the key in a file that goes away
- [x] 32-04-PLAN.md — Migration 0025: where a plan choice and an email answer are kept
- [x] 32-05-PLAN.md — The test-money sittings can run on the built app
- [x] 32-03-PLAN.md — The standing notice of the new terms, the privacy words, and the words of the choose-a-plan window
- [x] 32-02-PLAN.md — A payment nobody here knows tells the founder, and a wrong key can't empty a shaper's plan
- [x] 32-06-PLAN.md — The choose-a-plan window
- [x] 32-07-PLAN.md — The email switch in App Default Settings, and what is kept on Your data
- [x] 32-08-PLAN.md — One sheet for Thursday's two sittings, walked (takes the place of 30-09 and 30-15)
- [x] 32-09-PLAN.md — His one go-live checklist, every line checked against the code
- [ ] 32-11-PLAN.md — The last checks, the two pushes and launch day
**UI hint**: no

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 (v1.0, complete) → 5 → 6 → 7 (v1.1, complete) → 8 → 9 → 10 (v1.2, complete) → 11 (v1.3, complete) → 12 (v1.4, complete) → 13 → 14 → 15 → 16 → 17 → 18 (v1.5, complete; 18 went live first, 2026-11-10, while 17 was still building on its branch) → 19 → 20 → 21 → 22 (v1.6, complete) → 23 (v1.7, complete) → 24 → 25 → 26 → 27 → 28 → 29 → 30 → 31 → 32 (v1.8)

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
| 22. High-Res Blanks from the Makers' Shape3D Files | 7/7 | Complete    | 2026-12-15 |
| 23. Trace a Template from a Board Photo | 6/6 | Complete    | 2026-12-19 |
| 24. Stripe Confirmed and Set Up in Test Mode | 6/6 | Complete    | 2026-12-21 |
| 25. One Tier Table Behind Every Check | 8/8 | Complete    | 2026-12-22 |
| 26. Pro Files Built on the Server | 9/9 | Complete    | 2026-12-24 |
| 27. Tier Names, the Pricing Page and the Locks in the Page | 16/16 | Complete    | 2026-12-26 |
| 28. Saved-Board Limits That Never Take a Board Away | 12/12 | Complete | 2026-12-28 |
| 29. Paying — Checkout, Managing a Plan and the Emails | 11/11 | Complete | 2026-12-29 |
| 30. The Founders' Reward | 15/15 | Complete | 2027-01-01 |
| 31. Terms, Privacy, a Billing FAQ and Telling the Shapers | 7/7 | Complete | 2026-12-31 |
| 32. Test Money Run-Through and Go-Live | 10/11 | In Progress | — |
