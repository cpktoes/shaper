# Sketch Manifest

## Design Direction

The board viewers should read as **technical drawings a shaper already knows how to read**, not as
app UI with numbers floating on it. The reference point is a real shaping template: light extension
lines, ticked dimension lines, values sitting in a break in the line, a centreline that announces
itself as the board's axis. Restraint is the whole point — one ink for dimensions, one dash for
stations, one dash for the stringer, and no colour doing decorative work. The palette is the app's
existing `--outline-*` tokens, not a new one; these sketches deliberately introduce no new hues.

The organising idea is that **arbitrary placement is the enemy**. Every defect measured in the
current fins viewer traces back to labels positioned by per-label pixel arithmetic. So the system
these sketches land on is one where offsets are structurally constrained: dimension lines snap to a
small fixed set of rails, and a new label must join a rail or define one, never land wherever it
happens to fit.

### Phone chrome (sketches 007–008, 2026-10-03)

The founder's rule for phones — "phone real estate is expensive, we need to save all of it" (Phase 13 item
9e) — applied to the six-screen tab bar: move the screens into the ☰ menu the way a sideways phone already
works, and let each screen end with a step-by-step "next screen" button so the usual walk through a board
needs no menu ("almost wizard like"). These two sketches use the app's own slate and daylight palettes
(`themes/app-slate.css`, `themes/app-daylight.css`), not the drafting palette above.

### Board rack (sketches 009–010, 2026-10-05)

The founder's idea: hold Your Boards sideways, like a shop rack. Skinny cards with the name and dims in one
line of vertical text and the board's rocker profile, and only the board you're on turns to its outline.
The founder wants all three of *see the whole quiver*, *compare rockers* (every board at one scale on one
floor line) and *fun to browse*. Show both a clean-drawing look and a real shop-rack look. Phones and
iPads swipe along the rack with the middle board turned (009, sketched first at the founder's request);
computers turn the board under the cursor (010). The turn is the board's real turn: each station's
cross-section projected at the turn angle, from the app's own rocker, thickness and outline.

Two requirements from the founder while 010 was being built (2026-10-05): the section is called **Board
Rack** ("rename it Board Rack rather than Your Boards"), and **"the user must be able to reorder the board
rack."** On a computer that is a drag along the rack (010). On a phone a sideways drag already swipes the
rack, so a board is held until it lifts and then slid along (011).

### A nose printed 0 wide (sketch 012, 2026-10-07)

The founder: "For blanks with a 0 N0 value, the nose should have maximum roundness. i.e. The spline control
point would be perpendicular to the stringer, so that the spline essentially starts totally perpendicular to
the stringer before curving through the next data points." Today ROCKER's top view runs the square-root width
curve straight into the 0 at the tip, so 43 of the catalogue's 162 blanks draw a pointed nose where the foam is
round. The sketch draws the live curve (A), the founder's control point across the stringer (B, with the handle
length to feel) and a parabola from the tip fixed by the printed numbers alone (C), on five real blanks — one
each for the catalogue's 3", 6" and 12" last printed segments — in the app's own top-view strokes.

### Wings on the outline (sketch 013, 2026-10-14)

The founder: up to two wings, each 1/16" to 1" deep toward the stringer, an offset of 0 to 1" along the stringer, and
"a sharp wing to a smooth bump" — a smoothing slider spreading the step over 0 to 3" of curve; a wing may be locked to
the front fin's position with an offset; adding a wing turns on a "Show fins" setting on the TEMPLATE page (marks, no
dims) and pops up "Dial in your wing placement. Edit fin placement on the fins page, then return to the template to
fine tune the wing." Before the sketch, a read-only audit of the outline maths (2026-10-14) found the two-span cubic
Bézier sound enough to carry wings — never wider than the widepoint, smooth through the 12" stations, nose and tail
shape already controllable — so the wing is drawn as a break applied after today's curve, not a new curve family. The
sketch draws three constructions on five real boards with the real fin placement: the tail re-drawn to the block you
set (A), the tail moved in (B), and a flyer that adds width ahead of the wing (C), every number on a live slider.

### The WINGS tab (sketch 014, 2026-10-14)

The founder, on seeing 013: "maybe we need an 'add wings' tab on the template page, which provides this zoomed in section
of the tail. Then go back to viewer for the full board. That simplifies the controls too, since the add wings tab would
only have the wing controls and the regular viewer doesn't need them at all." The sketch mocks today's TEMPLATE page with
that tab beside VIEWER (ADD WINGS until there is one, then WINGS · 1 or · 2), the tail close-up inside it, and three homes
for the controls: the sidebar swapping to them (A), a column inside the tab (B), and A with grab points on the drawing (C).
The founder chose A ("A, sidebar swaps") and added: a wing may slide up to the board's centre for a stinger, so the view
must scale once it passes 24" ("maybe >24" we jump to full board view"); no board length or other template control on the
tab; and smoothing is "more of a radius rounder on the wing's outer and inner points rather than also adjusting along the
stringer appearance". Round two draws three ways the view scales (jump to the whole board, grow the window, follow the
wing) with the corner radius and the grab points as a toggle.

### Picking a blank by sight (sketch 015, 2026-10-15)

The founder wants to pick a foam blank on ROCKER by seeing it — outline from above, rocker from the side, at true
proportion, with its name and printed dims — and to star blanks so starred ones always come first; undecided "whether
that's a tab like wings, or a popup window." Mid-sketch the founder added a third option (today's list with a tiny
drawing on every row), asked that the tab and the popup "read very similar to a blanks catalog page with dims and all",
with the blank "horizontal rather than upright (maybe upright on the phone only?)", and pasted an earlier spec (a blank
button with a thumbnail; every blank long enough listed, too-thin and won't-fit ones greyed with the reason; sorted by
length; filters for maker, length range and nose rocker range; picking closes the popup; a full-screen sheet on a
phone). The sketch draws all three placements on all 219 real blanks with the app's own curves and fit verdicts.

### The finished rail (sketch 018, 2026-10-20)

The founder: "what the rails plots would look like if we added a spline showing what the finished rail is intended to
look like" — a super fast sketch. The curve is the cut section (the board's block with every band sliced off) with each
corner blended by a parabola that touches every band at its middle: never outside a cut, a hard edge left sharp. Drawn on
the app's own nose, center and tail sections with the RAILS sidebar live (the app's rail maths bundled in), three ways: an ink line over today's bands, the
finished foam shaded, and the foam the blend takes off each band edge with its depth.

### Bottom contours (sketch 019, 2026-11-06)

The founder, planning while go-live 2 of the 3D board ran: a page of its own, BOTTOM, between ROCKER and RAILS — his shop
order — with two views, *"looking down on the template to mark out the shapes and locations, and a cross section view that
moves up and down the board, showing the blend and depth"*, the panel *"very similar to RAILS"* (Nose, Center, Tail, each
with its own contour type and controls), and the chat widget's look *"so long as its aesthetic fits in with the other
aspects of the app"*. Rulings: thickness is the planed number; depth to 1/2" in 1/16" steps; no printed contours; presets
stay Flat; Channels and Bonzer out, which leaves 18 names, six per section, behind five cuts that stack and only take foam
away. The sketch draws the page on all four presets' real outlines, thickness and fin placement, in the app's drafting
grammar — the section's cutting line as the drawing convention's dash-dot, the planed bottom as a straightedge, a broken
slab, gauge-style dimensions — with DATA, live litres, both layouts, all four themes and both units, and puts one
question as variants: how depth reads on the top view (a faint shade, contour lines, or both), against sketch 004's rule.
The founder picked **C** — the shade with the lines, at every 1/16" of depth rather than 1/8" — kept Start and End taped
from the nearest tip, kept the height multiples, left the readouts' home open, and asked for a reminder to set the
starting numbers from the shop (a todo of 2026-11-06).

### Bottom channels and layout marks (sketch 020, 2026-11-06)

The founder's next asks, the same evening (*"as real as possible and be simple to follow dims for shaping it"*): a stringer
clearance for the double concaves, and — reversing the morning's ruling, *"since you did such a nice job with this"* — 4, 6 or 8
channels. Built on 019's C with the lines at 1/16": every double gets Off Stringer (a flat at the stringer, its own pencil
line and mark), the Tri-Plane's panel reads as Off Stringer too, and the channels are one more cut, last in shop order, into
whatever the three sections leave — count, width (one number at every station), Off Stringer, Off Rail, Start, Deepest At,
End, Depth, Smoothness; the shape is his (*"a quick V that goes into a vertical wall ... the stringer is also a peak of a V
and each channel's peak is the new start of the next V"*): one sawtooth out from the stringer, each channel's floor
deepening outward to a vertical wall at the rail side whose top is the next channel's peak, the walls ruled at Width,
2 × Width, 3 × Width and the last wall's distance off the rail read out, not set; the wall always at the rail side (no Wall
control — the founder, 2026-11-07) and a length order, his ask the same day — Longest: the inner pair, the outer pair or all
the same, with a Stagger between neighbours, Start being the longest pair's and each wall ruled from its own channel's start;
three runs after his table of the classic
setups — With the rail (the set narrows with the outline, its last wall keeping its distance off the rail), Parallel to the
stringer (Merrick) or Toe-in at the front fins' angle from FINS (Biolos's splayed channels). For *"dims for shaping"* the
section carries a ruler of every layout mark of the live cut, off
the stringer, and DATA gets a second table of those marks every 6". The question put as variants is where the channels live
in the sidebar: their own card after TAIL (A, a fourth button on the phone's switch), inside the TAIL card (B), or as a seventh
tail cut that replaces a vee or concave (C). And his wing question, as a bar switch on a fifth board (the Fish with a 1/4"
wing read from the app's own wing maths): Off Rail measured from the narrowest outline carried forward through the wing
(never steps, the real rail behind it) or from the curve the shaper drew before the wing (sits outside the real rail behind it).

### The GUIDE tab, with the rulings built in (sketch 021, 2026-11-07)

The founder's rulings on 020 (*"Stagger looks good now. B: Inside Tail, Channel Default = none. Wings rule should have a
selector, narrowest outline by default. Run default is parallel to stringer."*) built in with the variants gone: the channels
inside the TAIL card under the tail's own cut, every board opening with none (picking 4, 6 or 8 brings that count's starting
width), Parallel the opening run, and the wing rule a WINGS row above the sections — *Measure Off Rail from*, Narrowest outline
or Natural outline — shown only on a board with a wing. And his ask the same day: *"a third tab that is informational and
teaches the user VERY briefly (like 1-2 sentences) and with a cartoon, what each contour type does, is, and looks like. With
so many Vee options, I think we need a clear idea how they differ."* GUIDE, after VIEWER and DATA: nineteen cards — the
eighteen names and the channels — each with a cartoon drawn by the VIEWER's own code on the board the shaper has open (from
above with that one cut's shade and pencil lines, and the section across it at its deepest point, Height ×8) and two sentences,
what it is and looks like, then what it does. The five vees draw five different sections. The cuts on the board now are
tagged. His second round the same day: *"The Guide looks awesome. Love everything about it."*; the three readouts under
the drawing go (*"the space is better used for visualization"*) and the litres move to DATA's first line; the starting
numbers go to research (findings and proposed numbers in the starting-numbers todo). His third round, 2026-11-08: BOTTOM
stays between ROCKER and RAILS with the fins read from the outline (three fin notes left for the phase), every card gets a
*How to shape* note, and *"every page needs a guide like this"* — the todo `2026-11-08-a-guide-tab-on-every-page.md`. Open:
the sentences and shop notes themselves (first drafts), the ruler (he could not find it — it draws only on a wide screen),
and the shop's own numbers — the researched set went into the sketch on his word (fourth round, 2026-11-08: *"Put the
proposed starting numbers into the sketch, and I think we're done here. Maybe don't show the finished rails from rails by
default."*), the rail ghost now off to start; and the section's one scale set so the wide point's section spans 95% of its
box, the rail-lift value reading under the straightedge there (fifth round). Sketch 021 is done.

### A GUIDE on every page (sketch 022, 2026-11-08)

The founder on 021's GUIDE (2026-11-08): *"I think every page needs a guide like this. Super useful on what each parameter
does to/for the board. Would also be nice to add a 'how to shape' note too."* Round one is ROCKER, to settle the shape of a
control's card against a cut's: GUIDE as the page's last tab (VIEWER · PLANING · DATASHEET · GUIDE on a computer, VIEWER · TOP ·
PLANING · DATA · GUIDE on a phone), fourteen cards in the sidebar's order under Inputs · Blank · Rocker · Foil, each named as
the page labels the control — Center Thickness, Nose Tip · Tail Tip, Blank, Placement, Deck Skin, Customize Rocker, Nose and
Tail Rocker, Pin tips to · Deck and · Bottom, Nose and Tail Thinning Starts, the two 12" fine-tunes, Fine tune from — with the
board's own value beside its name. The cartoon is the page's own drawing with the one setting pushed: the open board from the
side in its blank, then the part the control touches closer, with the setting pushed by a stated amount in muted dashes beside
the board as it is — every dashed profile built by the app's own `designSideProfile` with that field changed (the centre +1/2",
the board slid along its blank, a 1/2" skin, a start at 24", the blank bent +1" from the centre or `+1/2"N18"`), the number
dimensioned the way the VIEWER reads it. Two sentences and a *How to shape* note per card, first drafts for his pen. The
sidebar, VIEWER, TOP, PLANING and DATASHEET are pictures of today's page from the same real numbers. Round two, the same
day (*"Round two: do the other four pages the same way"*): TEMPLATE (22 cards — the length, nose and widepoint controls, the
five tails each drawn on the board, Tail Block, Depth, Tail Angle and Fullness, and the WINGS tab's six controls drawn with the
first wing the button would place), RAILS (17 — Import Rocker & Foil Values, the thickness, Deck Profile, Family, Ratio,
Symmetrical and Hard Edge, and the Advanced fold's ten, the cartoon the board from above with its three stations and the
cross-section at one in the page's own band colours), VOLUME (8 — Import Designed Board, the three quick-estimate sliders,
Board Type with the litres at its seven steps, and the three figures the ESTIMATE card reads) and FINS (22 — the five setups,
the four thruster and four quad models, the center fin, the three twin templates and the four Advanced sliders, every one
drawn on the board's own tail) — each page with its own sidebar picture and tabs, every pushed drawing through the app's own
maths (`buildOutline`, `computeRailSectionOutput` + `finishedRail`, `computeVolume`, `computeFinPlacement`). 83 cards of first
drafts for his pen. Round three (2026-11-09, the founder: *"Template Depth only used for Diamond and Swallow tails, say so.
FINS guide = reorganize the guide into Fin Setups along with their model info, and combine the model info tab into this new
guide page, we don't need both."*): the Depth card says it is a diamond's or a swallow's alone and, on any other tail, is
tagged so and draws the board as a swallow in dashes; FINS' GUIDE runs setup by setup — a Convention card first (MODEL INFO's
trailing-edge paragraph, drawn with its three measurements), then Single Fin, Twin, Thruster, 2+1 and Quad, each the setup's
own card and then its models or templates, with MODEL INFO's notes verbatim on the cards they describe — and the MODEL INFO
tab is gone (VIEWER · DATA · GUIDE). 84 cards. **Decided 2026-11-09** — the founder: *"Let's build this and go live"*; built as Phase 18.

### Public-board mark (sketch 025, 2026-12-13)

The founder (2026-12-13): *"Should we add the public board icon with a 'board is public' note on hover next to saved/unlock
or the board name?"* then *"sketch public board icon options"*. Today the rack's caption says ` · In the Shop` or
` · Hidden from the Shop` at the end of its Last touched line, and on the computer's 272-dot caption the hidden board's
reads `Hidden from the …`. Four ways, on four boards (locked + public, a public copy, hidden, private): a lucide globe after
the name, after the padlock, with eye-off for hidden and a hover note (A); the same with a shop-front (B); the mark and the
words moved to the start of the line so the Shop state is never what truncates (C); today's words (D). A and B can keep or
drop the words. Measured: dropping the words is the only option where no caption line truncates on the computer.
Round two, the same day — he chose A with the words off and added: *"I also want it during a run, like on the template
and fins pages etc, like a little reminder that editing this board will edit what's in the shop too."* Three places on
a design page: after the board's name in the tab band (P1, gone where the strip drops the name), beside Save in the top
bar on every page (P2; at 820 it runs the computer's row 22 dots past its edge, and on the phone the logo gives up 14 to
28 dots), or both (P3).

### The app icon (sketch 026, 2026-12-14)

The founder (2026-12-14), with a picture of his Mac's Launchpad: *"can we fix the icon to look more professional?"* The
installed Chrome app shows our `home-screen-icon-512.png` as it is, a white square with the ring logo edge to edge, among
rounded squares with room around them; Chrome on a Mac does not mask a manifest icon, so the picture has to carry the
Mac's shape (824 of 1024, a continuous corner, a soft shadow in the margin). Four candidates, each in Launchpad (110),
the Dock (64) and on iPhone (60) and Android (48) beside today's square: the ring logo in ink on white given room (A),
in white on an ink square (B), the sand-and-green logo on white (C), and the browser tab's board as a mark with no words
on ink (D, and D2 as a white line drawing). The words thin out at Dock size; the board reads the same at every size.

## Reference Points

- Traditional drafting / engineering-drawing conventions (extension lines, end ticks, value in a
  break, reference dimensions in parentheses, long-short-short centreline)
- Real full-size shaping templates, which the audience already reads
- The app's own `--outline-*` token palette in `app/globals.css`

## Sketches

| # | Name | Design Question | Winner | Tags |
|---|------|----------------|--------|------|
| 001 | viewer-callout-system | What grammar should dimension callouts use? | **D — Hybrid** (rails) | viewer, callouts, svg, drafting |
| 002 | input-output-distinction | How to distinguish computed values from user inputs? | **C — Dual system** (chips vs dimension lines) | viewer, information-design |
| 003 | stringer-and-station-lines | Should the stringer read differently from station lines? | **B — Distinct centreline** | viewer, reference-lines, consistency |
| 004 | clean-interior-svg | Where do values go once nothing may sit inside the outline? | **A — Aligned rail** | viewer, callouts, svg, refinement |
| 005 | horizontal-board-view | What does the Template screen look like with the board horizontal, nose left? | **C — Full-bleed** (layout premise superseded by 006) | viewer, layout, callouts, svg, post-mvp |
| 006 | orientation-switch | How does the shaper turn the board horizontal, without moving anything else? | **Rotate in place**, button in the viewer's upper-right | viewer, layout, icon, interaction, post-mvp |
| 007 | phone-screens-in-menu | With no tab bar at the bottom, how does an upright phone show which screen you're on and take you to another? | **C1 — Tiles from your board** (☰ sheet of six tiles, each drawn from the current board; no bottom tab bar) | phone, layout, navigation, chrome |
| 008 | next-screen-button | What does the step-by-step button under the last control look like? | **B — Back + Next** ("Together" tab: on 007-C1) | phone, navigation, wizard |
| 009 | phone-swipe-rack | On a phone or iPad, how does swiping along a sideways board rack feel, with the middle board turned to its outline? | **B — Turns as it passes** (in 010's Drawing look) | phone, home, board-rack, interaction, motion |
| 010 | sideways-board-rack | On a computer, what does the Board Rack look like, and how does a board turn and move under the cursor? | **A — Drawing rack**, turn follows the cursor | desktop, home, board-rack, interaction, motion, reorder |
| 011 | phone-rack-reorder | On a phone, where a sideways drag already swipes the rack, how does a shaper move a board to a new place? | **A — Hold and drag** (tried on a phone) | phone, home, board-rack, reorder, interaction |
| 012 | blank-round-nose | When a blank prints its nose tip 0 wide, how should its outline reach the tip on ROCKER's top view? | **C — Parabola from the tip** (nothing to set) | viewer, rocker, top-view, blank, geometry |
| 013 | wings-on-the-outline | How does a wing read on the TEMPLATE outline, and what happens to the tail behind it? | **A — Tail re-drawn to your block** (depth fades to nothing at the tail pod; two wings stack) | viewer, template, outline, wings, fins, geometry, controls |
| 014 | wings-tab | With wings on a WINGS tab of the TEMPLATE page, where do the wing controls live, and how does the view scale for a stinger? | **B — The window grows with the wing** (sidebar swaps to the wing controls; grab points with Show construction) | template, wings, tabs, controls, sidebar, phone, interaction |
| 015 | visual-blank-selector | Where does a picker that shows each blank live on ROCKER — a BLANKS tab, a popup window, or today's list with drawings — and do blanks lie flat or stand upright on a phone? | **B — A popup window** (flat by default, Flat / Upright and Show my board — on by default — in the filter bar, each blank fills its card) | rocker, blank, picker, catalogue, favourites, tabs, popup, phone |
| 016 | custom-rocker | With a blank picked on ROCKER, how does a shaper set the blank's rocker as ordered from the maker (nose and tail changes in the US Blanks notation, up to two per end), and how do the drawing, the name and the DATASHEET show it? | **D — Customize Rocker under the blank card, a popup** (the founder, 2026-10-16 after sixteen rounds: "This now looks perfect. Let's build it.") | rocker, blank, custom-rocker, sidebar, viewer, datasheet, phone, notation |
| 017 | imported-dims | How should the INPUTS block show the dimensions a screen imports, so they are noticeable and read cleanly — one line or one line each, in a card, in the accent colour? | **C — Readout card** (the founder, 2026-10-18: "Go with C readout card, figures in accent = off") | sidebar, inputs, imported, typography, phone |
| 018 | finished-rail-curve | What would the RAILS cross-sections look like with a curve showing the finished rail — the shape left once the bands are blended — drawn over today's bands? | **Blended halfway** (the founder, 2026-11-02: every corner blended halfway into the bands either side of it, so it always meets the rail at the Apex Center — picked over One even round; built into the RAILS screen with the Chris Rails v2 sheets by quick 261102-gec on branch rails-v2) | rails, viewer, cross-section, geometry, finished-rail |
| 019 | bottom-contours | What does the BOTTOM page look like — the top view and a moving cross-section linked, DATA, the three sections' cuts in the sidebar, live litres — and how should depth read on the top view: a faint shade, contour lines, or both? | C | bottom, contours, viewer, cross-section, sidebar, data, litres, phone, units, themes |
| 020 | bottom-channels | With depth settled as a shade and 1/16" contour lines, where do 4, 6 or 8 channels live in the BOTTOM sidebar — their own card after TAIL, inside the TAIL card, or as a seventh tail cut — and what does Off Rail measure from on a winged board? | **B — Inside Tail** (the founder, 2026-11-07, with: none to start, Parallel, the wing rule a selector on Narrowest) | bottom, channels, contours, cross-section, layout-marks, wings, sidebar, data, phone, units, themes |
| 021 | bottom-guide | With the founder's rulings of 2026-11-07 built in — channels inside TAIL, none to start, Parallel, the wing rule a selector — how does a third GUIDE tab teach what each of the 18 cuts and the channels is and does, a cartoon and a sentence or two each, so the five vees read apart? | — (with the founder) | bottom, guide, contours, channels, wings, cartoons, tabs, sidebar, phone, units, themes |
| 022 | page-guides | The founder on 021's GUIDE: "every page needs a guide like this." What is a control's card, against a cut's — one card per control or named choice, the board the shaper has open drawn the page's own way with that one setting pushed, two sentences and a How to shape note — on ROCKER first, then TEMPLATE, RAILS, VOLUME and FINS, and does GUIDE sit as each page's last tab, on a phone too? | the sketch as built, rounds 1–3 (the founder, 2026-11-09: "Let's build this and go live" → Phase 18) | guide, template, rocker, rails, volume, fins, cartoons, tabs, sidebar, phone, units, themes, blank, foil, wings |
| 023 | bottom-side-profile | Where does the side profile — the deck, the bottom at the stringer and the bottom at the rail before the rails are shaped, Height ×1/×2/×4/×8 opening at ×4 — sit on the BOTTOM page: a third drawing in VIEWER (A), its own SIDE VIEW tab (B), or swapped with the bottom view by a FROM BELOW / FROM THE SIDE toggle (C)? | A, re-ordered (below, section, side); side ×1 | bottom, side-profile, rocker, contours, viewer, tabs, toolbar, phone, units, themes |
| 024 | shop-card-standing-or-lying | How should a Community Board Shop card carry its board and its four lines — lying in a card a little bigger (A), standing nose up with the name up the card's side (B), or standing at one true scale on one floor like the Board Rack (C) — and should a rating read as five filled stars? And can the opened card's preview fit the screen without scrolling (today's stack vs the band tightened and the three drawings sharing the room)? Round three: B with the board bigger (210 or 250) and the name on two lines; round four: D, the name across on one line and the stars up the side; round five: fins on every card, and the preview with a rails drawing or a lightweight 3D wire board spun by dragging (SVG, the app's own surface builder); round six: ruled standing, 250, two a row on the phone, litres on the dimension line; round seven: E, the board centred with the least border, name · dims · stars beneath; round eight: F, the Start a Board card's stack without its inner inset line; round nine: the rocker (fins in profile) under the bottom drawing, Rate This Board in the warning colour; round ten: or the stars in a yellow button; round eleven: that button in the dark accent on light themes, white stars filling black; round twelve: the pill in the Open as a Copy button's colour on every theme; round thirteen: solid white stars, black once pressed; round fourteen: a black edge on the white stars; round fifteen: Phosphor's label and empty stars in a soft green; round sixteen: decided, 3D + bottom + rocker (no fins on the rocker); round seventeen: on a computer the drawings standing beside a larger 3D, either side; round eighteen: decided, 3D on the left in a faint-line window; round nineteen: the order form's seven dimensions in the preview's head. | F — the Start a Board card's stack without its inset line, standing board at 250 with fins, two a row on the phone's /shop; preview: on a computer the 3D wire in a faint window left, bottom (fins) + rocker (no fins) standing right; stacked and lying below 820, Rate This Board as a pill button in the accent on every theme, solid white stars with a black edge that turn black when pressed, soft green on Phosphor | shop, card, shelf, preview, dialog, fit, phone, stars, rack, themes, units |
| 025 | public-board-mark | How should the Board Rack's caption say a board is public in the Shop (or hidden from it) — a globe (A) or a shop-front (B) after the name with a hover note, a small mark at the start of the Last touched line with the words kept (C), or today's words at the line's end (D)? Round two: the same mark as a reminder on the design pages — after the board's name in the tab band (P1), beside Save in the top bar (P2), or both (P3), or Save's own face reading `Saved · In the Shop`. | A, words off, on the rack card; P3 on the design pages (the founder, 2026-12-13: "P3 looks nice since the lock is at both also") | rack, caption, shop, public, hidden, lock, icon, tooltip, truncation, phone, themes, top-bar, save, tab-band, design-page |
| 026 | app-icon | What should the installed app's icon look like so it sits among a Mac's apps as a rounded square with room around it — the ring logo in ink on white given room (A), in white on an ink square (B), the sand-and-green logo on white (C), or the browser tab's board as a mark with no words (D, D2 in one colour) — in Launchpad, the Dock and on phones? | A — today's ring logo in Daylight ink on white, given room inside the Mac's rounded square (the founder, 2026-12-14: "A") | icon, app-icon, pwa, manifest, launchpad, dock, macos, ios, android, maskable, logo, brand |
| 027 | tab-favicon | What should the browser tab's icon be instead of the cartoon board — the round logo's ring with just "sa" inside ("s" Inter 700, "a" Inter 300, as large as the ring allows): ink on a white disc (A), white on an ink disc (B), the letters alone at 16 with the ring from 32 up (C), ink on nothing (D), or round two's A on a white rounded square instead of the disc (E; E1 with a unit of air round the ring, E2 with tighter corners) — at 16 dots in light and dark tab bars? | E1 — the 2-unit ring and "sa" (s Inter 700, a Inter 300) in Daylight ink on a white rounded-corner tile, the ring with one unit of air inside the tile (the founder, 2026-12-14: "E1") | icon, favicon, tab, browser, chrome, safari, bookmarks, logo, brand, inter, small-sizes |
| 028 | photo-trace | Where does a photo of a board live on TEMPLATE so a shaper can trace over it — a camera in the viewer's corner toolbar with a menu and a full-frame pick view with zoom and a loupe (A), a Photo Guide row at the top of the sidebar with the tips tapped on the viewer and a snap (B), or the camera plus a `Photo · 35% · eye · ×` chip on the viewer (C)? The photo (a maker's product shot, several views in one picture) is turned and scaled from the two tips picked, softly cropped to the picked board, see-through behind the full outline, on this device only and never printed; on Slate it shows as it is. | **C — Toolbar + chip, with A's full-screen pick view** (the founder, 2026-12-18: "C with A's pick view. Dark = stay as is."); then the same day: Slate shows the photo as it is, and every tail gets the same level line, loupe and wording (*Slide 2 onto the end of the tail, on the stringer*); the camera stays at the toolbar row's left end | template, viewer, photo, trace, upload, toolbar, sidebar, popover, zoom, loupe, level-line, crop, privacy, phone, themes, units |
| 029 | pricing-page | What are the three tiers called, how do the pricing cards look, and how does a locked control read? | Fair (free) / Good / Epic, Colour cards, padlock only (2026-12-25) | pricing, tiers, names, locks |

## Decisions These Lock In

1. **Callout grammar** — drafting dimension lines, every one snapped to a fixed rail. Shortest
   dimension nearest the part. Short spans place their value outside the ticks.
2. **Inputs vs outputs** — distinguished by *system*: computed values get dimension lines, inputs
   get gutter chips under a labelled header. Not by colour, not by punctuation.
3. **Per-page content** — Fins shows outputs only (inputs are in the sidebar and were judged
   clutter). Template shows both, because its dimensions are the subject of the screen.
4. **Reference lines** — stringer `16 4 4 4`, station lines `5 4`, both faint and identical on
   every page. The mid-length **centreline is static too**, so it shares the stringer's dash.
5. **Nothing inside the outline but faint lines** — no text crosses the silhouette (sketch 004).
6. **Outputs right, inputs left** — derived widths on one aligned right rail; input chips in the
   left gutter, each naming its own value. Length centred above the nose.
7. **Widepoint is an input even at centre** — it gets its own station line in the widepoint colour
   on a dotted dash, plus rail dots. Centre width is a derived output on the static centreline. On
   the current board the two lines land 4px apart and both widths read 19", so **colour is what
   separates them** — a dash difference alone is not legible at that distance. (Revised 2026-08-22:
   originally dots only, which read as an absence rather than a station.)
8. **Labels are SVG `<text>`**, not absolutely-positioned HTML.

9. **Phone screens move into ☰ as tiles drawn from the current board** (sketch 007 C1, round 2,
   2026-10-03) — on an upright phone the six-screen tab bar goes; ☰ opens a sheet of six tiles (the
   current one ticked) above Home, Contact, Privacy, Units, Theme and the account. Each tile is its
   screen's own drawing of the board, labels left out; Volume shows the board's real litres (never a
   made-up number). The 56 freed dots go to the controls (122 → 178 on an iPhone 14).
10. **Each design screen ends with Back + Next** (sketch 008 B) — "← previous" and "next →" side by side
   under the last control, in the order Template, Rocker, Rails, Volume, Fins, Summary; the first screen
   has only Next, the last only Back. ☰ is for jumping around; Back + Next is the usual walk.
11. **On a phone or iPad, Your Boards is a sideways rack you swipe** (sketch 009 B, 2026-10-05) — boards stand
   on their tails at one true scale on one floor line, name and dims running up beside each; every board turns
   to its outline as it passes the middle, following your thumb, and the rack settles with one board fully turned
   and its name, dims, Open and ⋯ underneath. The turn is worked out from the board's own rocker, thickness and
   outline. Drawn in the Drawing look (sketch 010 A).
12. **It's called the Board Rack, and the shaper sets its order** (the founder, 2026-10-05) — "Board Rack"
   replaces "Your Boards" as the heading, and boards can be moved within the rack. Today's automatic order
   (unsaved board first, then most recently touched) becomes the starting order only. The unsaved board stays
   first and can't be moved until it's saved (confirmed by the founder, 2026-10-05).
13. **On a computer, the Board Rack is drawn and turns as the cursor passes** (sketch 010 A, 2026-10-05) — the
   app's drafting style (board fill, ink edge, faint dashed height lines every foot or 50 cm, a floor line), all
   boards at one scale on one floor. Boards turn as the cursor sweeps along, the rack opening around the turning
   board; when the cursor stops, the nearest finishes turning, its name, dims, Open and ⋯ under it, and it stays
   turned when the cursor leaves. A board is moved by pressing and dragging it (into another row too), or with
   ⋯ → Move left / Move right, or Alt + arrow. The same Drawing look is used on the phone (009 B).
14. **On a phone or iPad, a board is moved by holding it until it lifts, then sliding it** (sketch 011 A,
   2026-10-05, tried on the founder's phone) — a quick swipe still moves the rack; a held board turns blue and
   follows the thumb, the others slide over, a mark shows the gap, and near the screen's edge the rack scrolls
   along; the dropped board comes to the middle and turns. The heading reads "hold to move".

15. **A nose printed 0 wide is drawn round, by a parabola from the tip** (sketch 012 C; the founder, 2026-10-07:
   "C looks great and seems like the simplest update too") — inside the last printed width station the blank's
   half-width is a·√d + b·d, d the distance in from the tip, so the outline leaves the tip straight across the
   stringer and meets that station at its printed width and at the curve's own slope. The two numbers come from
   the printed widths alone: nothing is set, nothing is stored. Everything from that station back is today's
   square-root curve, exactly, and every printed station still reads its printed number. The same rule would
   apply to a 0-wide tail, though no catalogue blank prints one. The founder's control point (B) was not chosen:
   it needs a handle share to pick. The width curve is shared with the fit check, so a board flagged too wide
   inside the last printed station can come to fit once this is built. Built the same day in quick 261007-c3h
   (`lib/geometry/round-tip.ts`; merged locally on main, the push on the founder's word).

16. **A wing takes its depth out behind the step and the tail block keeps its number** (sketch 013 A; the founder,
   2026-10-14: "construction wise, we definitely want to go A"). A wing is a step applied after today's curve: ahead of
   the wing nearest the nose the outline is the curve the shaper drew; behind each wing its depth (1/16" to 1") is taken
   out and fades to nothing at the tail pod, so the tail block stays as set and two wings add up like a staircase. The
   step has a run along the stringer (0 to 1") and a corner radius that rounds its outer and inner corners, up to the
   largest radius whose two rounds fit the step (sketch 014 round two, the founder: "a radius rounder on the wing's outer
   and inner points rather than also adjusting along the stringer appearance"); its position is a station from the tail,
   up to the board's centre for a stinger, or the front fin's trailing or leading edge plus an offset. Boards without wings redraw
   identically. Adding a wing switches on a "Show fins" setting on the TEMPLATE page (marks only, no dims) and pops up
   "Dial in your wing placement. Edit fin placement on the fins page, then return to the template to fine tune the wing."

17. **Wings live on a WINGS tab of the TEMPLATE page, and the tail view grows with the wing** (sketch 014 B; the founder,
   2026-10-14). The tab reads ADD WINGS until the board has one, then WINGS · 1 or · 2; it shows the last 26" of the tail
   three times closer with the fins where the FINS page puts them, and the sidebar swaps to the wing controls alone, in
   the Template builder's own dress, with no board length or other template control ("A, sidebar swaps"). A wing's
   position runs from 2" to the board's centre (a stinger); once one passes 24" the window stretches to hold it with 3"
   of room, so the drawing shrinks gradually and the tail and fins never leave ("B, window grows with wing placement").
   Run along the stringer reaches 2"; every wing number moves in 1/16" steps (1 mm in Metric). Two grab points per wing
   (the outer slides it along the curve, the inner sets depth and run) appear with the viewer's Show construction
   setting, and the view holds still while one is held — a window that re-framed mid-drag carried the wing away. The
   VIEWER tab draws the whole board with the wings and their chips and no wing control.
   **Fins on a winged board** (the founder, 2026-10-14, during the build's planning): fins listen to the closest
   piece of physical rail next to them — placement reads the winged outline, the 12" width is the finished
   outline's, each fin's distance in from the rail is measured from the winged rail at its own station, and a
   wing locked to the front fin settles by iteration and follows the fin's edge exactly.
   **Settled at the first build's look** (the founder, 2026-10-15): position marks the apex of the wing, the outer
   rail break point; the popup opens every time a board goes from no wings to one; the radius slider stops at the
   largest round that fits; the return from FINS lands on VIEWER. Built in quick 261014-wii.

18. **A blank is picked by sight, in a popup window** (sketch 015 B; the founder, 2026-10-15: "B Popup, stars follow your
   recommendation, default laying flat on all devices but give a vertical/horizontal toggle in the filter. Scaling so
   each blank fills its card. Show my board on each blank should be an off/on toggle in the filter. Theme and units
   follow the apps setting."). The sidebar's BLANK section becomes one button — the blank's name, maker, dims and a
   thumbnail — that opens a window holding a catalogue page of every blank long enough for the board: each blank lying
   flat (outline over rocker, true proportion, filling its card) with the maker's printed station table; ★ Starred
   first, then Fits this board, then Won't fit this board greyed with the reason (too wide somewhere, or too thin at
   the center — no longer hidden); a search, the four makers (the Settings → Blank Makers setting itself), a length
   range, a nose-rocker range, ★ Starred only, a sort (length by default), and the Flat / Upright and Show my board
   switches (Show my board on by default — "show my board default = on."). Picking a blank closes the window and loads it; on a phone the window fills the screen. Theme and units
   follow the app's settings. A blank's nose and tail rocker are the catalogue's printed figures everywhere (the founder,
   2026-10-16: "yes, catalogue's printed number everywhere"). Built in quick 261015-ve9 (part 1, stars in the browser).
   Stars live on the shaper's account when signed in (a nullable `user_preferences` column,
   migrated on production before the deploy), in the browser when signed out, joined on signing in.

19. **A blank's rocker as ordered — the custom rocker** (sketch 016 D; the founder, 2026-10-16, after sixteen rounds:
   "This now looks perfect. Let's build it."). Written the US Blanks way (`-1/4"N18" +1/8"T36" +1/8"T18"`), in inches
   in both systems; every blank named the name then its rocker on its own line, `Natural` included; tables show
   Natural Rocker over Custom Rocker. One button right under the blank card — Customize Rocker › / Edit Custom
   Rocker › — opens a popup styled like PICK A BLANK and laid out like the ROCKER page (rows left and scrolling,
   the drawing in a card beside them; on a phone the drawing pinned on top, the rows beneath): NOSE and TAIL, each a
   Rocker slider (1/16", 1 mm) beside a Bend starts slider (1" steps, 3" in to the centre), a second change per end
   that must start nearer the tip and stacks on the first; no change below the floor that keeps the blank above its
   centre; the drawing with Show my board off by default (the blank's thickness and rocker as ordered at its five
   stations, the centre as the zero reference) or on (the surfboard's values), the natural rocker dashed, a mark at
   each bend, the first adjustment's outline red and the second's blue (US Blanks' catalogue page 11), the page's
   zoom; Cancel · Use and save as a new blank · Use and edit current blank. Every custom rocker in use is a saved
   blank of the shaper's own, starred on save, listed beside the natural one and picked like any blank; switching
   blanks clears it. On the page itself the bent blank draws as any blank. Research and build plan:
   `.planning/spikes/CUSTOM-ROCKER-PLAN.md`.

## Open Questions

- Blank picker (015): ~~which placement, flat or upright, where stars are saved?~~ Answered 2026-10-15 — decision 18.

- Custom rocker (016, 2026-10-16): A, B or C for the control; the tip close-ups; the note on its own line or run on
  as one name; the DATASHEET's BLANK Rocker row (custom with natural beneath, two rows, or a footnote). Decided so far
  (the founder, 2026-10-16): the US Blanks notation app-wide, typed changes first, the note in inches in Metric,
  steppers with room for a two-point change; a custom blank can be saved for later as the shaper's own blank, beside the natural one, starred on save (round two); the rocker text on its own line under every blank's name, `Natural` included, no tip close-ups, and a Natural Rocker row over a Custom Rocker row, the adjustment written once on the name line (rounds three and four). The control is D (rounds five and six): a Customize Rocker / Edit Custom Rocker button right under the blank card opening a large popup laid out like the ROCKER page (rows left, drawing right; drawing pinned on a phone), with Cancel · Use and save as a new blank (and Use and edit current blank when the board already uses a custom blank) — every custom rocker in use is a saved blank; no rocker value below the centre; switching blanks clears the custom rocker; Bend starts is a 1"-step slider beside the rocker slider, a second change starts nearer the tip than the first, and two changes stack (round seven); the deviation from natural drawn as US Blanks' catalogue page 11 draws it, the outline red over the first adjustment and blue over the second (round eight); a Show my board switch on the popup's drawing, off by default (round nine); the red and blue lines, the natural dashed line and the bend marks live only in the popup, a live aid while adjusting — the page's VIEWER draws a custom blank as any blank (rounds eleven and twelve); the popup's blank drawing reads all the blank's dimensions at its five stations — printed thickness, rocker as ordered, the centre as the zero reference — and the surfboard's values once Show my board is on (rounds thirteen and fourteen); the popup styled like the PICK A BLANK window, its drawing a card on the dialog's surface (round fifteen) with the page's zoom on it (round sixteen). **Decided 2026-10-16 — building.** Research: `.planning/spikes/CUSTOM-ROCKER-PLAN.md`.

- Phone chrome (007/008): ~~does a phone held sideways keep its screens list in ☰ or switch to the tiles
  too?~~ Answered: tiles too (the founder, 2026-10-03, "use on all screens that condense the top bar into a
  menu"; built in quick 261003-q2f, one row of six sideways). Do Back + Next also appear on a computer, at
  the foot of the sidebar? Does the freed height go to the
  controls (as sketched) or should the drawing's 66% cap grow?

- If the fins diagram is ever printed standalone, its inputs lose the sidebar. Reintroduce as chips,
  or use sketch 002 variant B's parenthesised reference dimensions for print only. Undecided.

## Affected Components

`components/outline/outline-viewer.tsx`, `components/fins/fin-viewer.tsx`, and their consumers
`outline-editor.tsx`, `fin-placement-editor.tsx`, `board-summary.tsx`, `preset-card.tsx`.
Sketch 012: `lib/geometry/root-curve.ts` / `blank-fit.ts` (the width curve the fit check and the top view
share), `lib/geometry/blank-top-view.ts`, `components/rocker/rocker-top-view.tsx`.
