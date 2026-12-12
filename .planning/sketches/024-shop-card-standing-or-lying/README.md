---
sketch: 024
name: shop-card-standing-or-lying
question: "How should a Community Board Shop card carry its board and its four lines — lying in a card a little bigger (A), standing nose up with the name running up the card's side (B), or standing at one true scale on one floor like the Board Rack (C) — and should a rating read as five filled stars?"
winner: "F — the Start a Board card's stack without its inner inset line, the board standing at 250 with its fins, name · dims · litres · five stars beneath; two a row on the phone's /shop; the preview on a computer as the spinnable 3D wire in a faint-line window on the left with the bottom drawing (fins) and the rocker (no fins) standing on the right, stacked and lying below 820 and Rate This Board as a pill button in the accent, the Open as a Copy button's colour, on every theme, solid white stars with a black edge that turn black when pressed, a soft green instead of white on Phosphor"
builds_on: 21-01
tags: [shop, card, shelf, preview, dialog, fit, phone, stars, rack, themes, units]
---

# Sketch 024: The Shop card, standing or lying

## The ask (the founder, 2026-12-11, at 21-01's checkpoint)
*"I think I want vertical cards. can we do a /gsd-sketch of a few options?"* and then: *"maybe horizontal but a little big
would be good to handle longer names, or vertical with the name vertical on the side of the card with the other data
below. And maybe showing filled 5 stars rather the a 5 then a single star icon."*

21-01 built the card the UI spec drew: the board lying nose left in a 36-dot box over four lines (name, length by width,
litres, `★ 4.8 (40)`), 142 dots wide, ten a row at 1600, one swiped row on an upright phone, three a row on /shop at 390.
This sketch keeps everything but the card and asks only how the card should stand.

## How to View
open .planning/sketches/024-shop-card-standing-or-lying/index.html

The bar picks the variant (A, B, C), the page (the home shelf or /shop), the stars (five or today's one), the theme,
Imperial / Metric and Auto / Phone frame. `?variant=B&page=shop&stars=one&theme=slate&units=metric&bare=1` opens the
sketch that way with the bar hidden; the pictures use `bare=1`. The boards are the twenty stand-in boards the browser
suite uses, in the Shop's own order, drawn through the app's outline maths (`buildOutline` + `outlineTileArt`, lying and
standing) and worded by its own formatters (`formatLengthByWidth`, `formatLitres`, `formatRatingLine`); the reader is in
`sketch-source.tar.gz`. The preset cards above the shelf are a grey ghost — they are not this sketch's question.

## Variants
- **A — Lying, a little bigger.** Today's pose in a card at least 180 dots wide instead of 142: eight a row at 1600
  (181.5 each), two a row on /shop at 390 (173 each), a 188-dot card in the phone's swipe row (two in view). The board's
  box grows from 36 to 52 dots, the name from 13 to 14 and may run to two lines (two are always reserved, so every card
  is the same height, 164 dots), the number lines from 11 to 12. Of the twenty names only the sixty-character one still
  truncates; `Uncle Bob's Overhead Point Break Rhino Chaser` fits on two lines.
- **B — Standing, the name up the side.** The card stays 142 wide (ten a row, three a row on /shop at 390), 238 tall.
  The board stands nose up, fitted to a 170-dot box, and the name runs up the card's left side reading tail to nose, as
  the rack's words do; length by width, litres and the stars sit below. A name gets 170 dots: `Channel Bottom Thruster`
  fits, `Uncle Bob's Overhead P…` truncates.
- **C — Standing at one true scale.** B's card with the Board Rack's rule: every board at one scale on one floor line,
  the 12'0" filling the box and the 4'0" standing 57 dots tall beside it, so lengths compare across the row at a glance.
  The name starts at the floor. The cost is plain in the pictures: most boards are small in a mostly empty box.

**Stars, on every variant.** Five star glyphs, filled to the rating (4.8 fills four and four-fifths of the fifth), then
the number and the count: `★★★★★ 4.8 (40)`; an unrated board shows five empty stars and `Not rated`. On the phone's
/shop grid (B and C, 92 dots of text in a 111-dot card) the count and the words are dropped and the stars and the
number stand alone — `★★★★★ 4.8`, five empty stars for an unrated board — because `5.0 (1,234)` after five stars does
not fit 92. The bar's **One** restores today's `★ 4.8 (40)` for comparison.

## Round two: the opened card's preview, fitted to the screen
The founder, the same hour: *"can we get the opened card preview to fit on screens without scrolling?"* Press any card
in the sketch and its preview opens, drawn as 21-01 draws it: the header (COMMUNITY BOARD SHOP, the name, who shaped it,
what it started from, the dims line), the stars row, the one sentence, TOP VIEW with the fins, SIDE VIEW · 2× HEIGHT (the
deck and the bottom at the stringer, the rail dashed where it parts — the Channel Bottom Thruster shows it) and BOTTOM
with the wide point and the fins, then Close and Open as a Copy. The bar's **Preview** picks:

- **Today.** 21-01's stack: 12-dot gaps, 44-dot star boxes on a phone, the 14px sentence, each drawing at the column's
  full width (760 on a computer), the body scrolling when it must.
- **Fitted.** The band above the drawings tightens — 32-dot star boxes on a phone too, the sentence at 12px muted, 8-dot
  gaps — and the three drawings share what is left: if their natural heights at the column's width add up to more than
  the room under the band, all three are drawn narrower by the same factor, centred, so the stack ends above the footer.
  Never under 35% (a floor; below it the body scrolls as today).

Measured in headless Chromium (`preview-shots.cjs`), the Shortboard 6'0" (the widest board for its length, so the tallest
stack) and the Longboard 12'0":

| Screen | Today | Fitted |
|---|---|---|
| iPhone 390 × 844 | fits, no scroll (the sketch's band is 115 dots; the app's wraps SIGN IN TO RATE and measures about 140) | fits at full width |
| iPhone 390 × 664 (Safari's bar showing) | the Shortboard scrolls by a few dots in the sketch and by about a bottom drawing in 21-01's own picture | fits at full width, the band 94 dots |
| Computer 1280 × 800 (dialog inset 32, column 760) | the Shortboard scrolls 208 dots; the Longboard fits | fits, drawings at 68% of the column (top and bottom 162 tall, side 78) |
| Phone held sideways 844 × 390 | scrolls 412 | the floor: 35%, still scrolls 144 — a short screen has no room for three drawings and must scroll |

So: on an upright phone the tightened band alone makes it fit; on a computer the fit rule does the work for wide boards;
a phone held sideways keeps scrolling, which the app's own short-screen rule already allows.

**Not the app's exact drawings.** Four boards (Shortboard 6'0", Fish, Longboard 12'0", Channel Bottom Thruster) carry
their full design from the app's maths (`preview-data.ts` in the archive: `designSideProfile`, `sideProfileLines`,
`designFinPlacement`); the other sixteen open with their own outline and the Shortboard's side profile stretched to their
length, and no fins. The bottom view draws no contour lines (the Channel Bottom Thruster's caption says 2 cuts · 6
channels but its bottom is drawn plain). None of that changes the fit question.

## Round three: B, the board bigger and the name on two lines
The founder, after clicking through (2026-12-11): *"I'm liking B but think the board need to be a little bigger and the
vertical name could be two lines, seems like plenty of room for a long name."* Variant B now does both. The bar's
**Board** switch sets the standing box: **170** (today's B), **210** or **250** dots tall; the card stays 142 wide, so the
shelf keeps ten a row at 1600 and the card grows from 238 tall to 278 or 318. The name may run to two lines up the
card's side, 31 dots for the two (two are always reserved, so every board stands in the same place whatever its name's
length; a one-line name sits at the card's edge). Measured on the shelf's 142-dot card, the drawn board itself (the
app's standing tile art keeps a margin round the board, so the board is narrower than its box):

| Board box | 6'0" Shortboard | 12'0" Longboard | 4'0" Grom Stick | Card |
|---|---|---|---|---|
| 170 (today) | 41 wide | 25 wide | 61 wide | 238 tall |
| 210 | 51 wide | 30 wide | 71 wide (the box's width) | 278 tall |
| 250 | 60 wide | 36 wide | 71 wide (the box's width) | 318 tall |

Of the twenty names only the fifty-nine-character `Big Wave Gun for the Biggest Day of the Long Winter Swell 9'` runs
past two lines at 170; at 210 and 250 all twenty fit. `Uncle Bob's Overhead Point Break Rhino Chaser` takes two lines
at every size.

**The phone's /shop grid is the catch.** Three a row at 390 is a 111-dot card, and the two-line name leaves 56 dots
for the board: the Shortboard draws 41 wide there at every box height, no bigger than today, and only a long board
grows (the 12'0" to 30 and 36 wide). The bar's **Phone /shop** switch offers **Two a row** instead (173-dot cards, 118
dots for the board): the Shortboard then draws 51 and 60 wide, as on the shelf. The home shelf's swipe row is
untouched either way — its cards are 142 wide, as on a computer. The pictures: `desktop-B-home-1600-210`, `-250`,
`phone-B-home-210`, `-250`, `phone-B-shop-210`, `-250`, `phone-B-shop-210-two-a-row` and `desktop-B-shop-1280-210`.

A build note, learned on the founder's phone: **never clamp lines with `-webkit-box` inside a vertical writing mode.**
The first cut of this round did (`display: -webkit-box; -webkit-line-clamp: 2` on the `writing-mode: vertical-rl` name),
and Chromium drew it as the pictures show, but WebKit — Safari, every iPhone — lays the clamped lines out horizontally
and the 180° turn then stands every name on its head (*"B names are upside down."*). The name now wraps plainly along
the box's height in a 2.4em-wide block with `overflow: hidden`; a third line is cut without an ellipsis, and the card's
`title` and screen-reader label carry the whole name. `sketch-source.tar.gz`'s `wk.cjs` screenshots B in both engines;
the build's own check should too (the browser suite already runs WebKit).

## Round four: D, the name across on one line, the stars up the side
The founder, after round three (2026-12-11): *"Still B but how about one line of name horizontal, stars vertical."*
**D** is that card: the board stands nose up in the same box as B (the **Board** switch still sets 170, 210 or 250),
the five stars stand in a column up the card's left side, 12-dot glyphs filled from the top with the number under them
and the count under that (`4.8` over `40`; an unrated board shows five empty stars and nothing else), and the name sits
under the board on one horizontal line, then length by width, then litres. The card is 142 wide as B is (ten a row at
1600, three a row on /shop at 390, the **Phone /shop** switch's two a row too) and 282 tall at 210, 322 at 250. The
column is 31 dots, the width the two-line name took, so the boards draw at the sizes measured in round three.

The cost is the name on one line. In 126 dots at 13px semibold four of the twenty shelf names end in an ellipsis
(`Uncle Bob's Over…`, `Channel Bottom T…`, `Big Wave Gun for …`, `Point Break Mid 7…`), and on the phone's /shop at
three a row (95 dots) ten do, `Shortboard …` among them; at two a row (157 dots) three do. The card's `title` and
its screen-reader label carry the whole name, and the preview shows it. With **One** the column holds today's single
star over the number and the count. The pictures: `desktop-D-home-1600-210`, `-250`, `-210-one-star`,
`phone-D-home-210`, `phone-D-shop-210` and `phone-D-shop-210-two-a-row`.

## Round five: fins on the cards, and rails or a 3D board you can spin in the preview
The founder (2026-12-11): *"Cards need fins. Preview should show fins on the contour plot. We also need to show rails.
Or should we show a lightweight (don't want this to be an intensive process) isometric 3D board you can spin?"*

**Every card's board now carries its fins**, on every variant: each fin is FINS' own line from its trailing dot to
its leading dot (`designFinPlacement`'s marks, signed laterals, mapped into the tile's standing or lying frame), drawn
at 1.6 dots in ink on the board's fill. A thruster, a quad, a twin, a 2+1 and a single all read at the shelf's size.

**The preview's bottom drawing** already carried the fins in this sketch (its stand-in bottom view draws them); the
build's own bottom view (`ShopBottomView`, 21-01) draws the contour lines without them, and the ruling is that it
should: the fins' footprints on the contour drawing, as FINS' tail tile draws them.

**Rails, two ways.** The bar's Preview switch gained three options beside Today and Fitted:

- **Fitted + rails** adds a fourth drawing under the bottom: three cross-sections side by side at one scale, 12" off
  the tail, the centre and 12" off the nose (`boardSlices` of the board's own surface — deck, rail and bottom, cuts
  included). Honest but small: four drawings fitted to a 1280×800 window draw at 0.57 of the column, and the
  sections are the flattest of them.
- **3D wire** replaces the three drawings with the board's surface as lines — the rings every 1.5" and the long
  lines every inch of width that the 3D page's own wire view draws (`buildBoardSurface` + `wireLines`, the very
  builder, with the fins stood on the bottom by `placedFins`) — projected to SVG with a yaw and a pitch, spun by
  dragging (a finger or a mouse; pitch past level shows the bottom). The deck is a filled polygon between the far
  face's lines and the near face's, so the board reads solid from above and the fins hang below the rail; from the
  side the rocker and the fins' rake are plain. No WebGL, no three.js: the drawing is about 6,000 line points in one
  path, redrawn on each drag frame (the Longboard about twice that). The surface costs 55–180 ms to build in Node
  (`time-surface.ts`, all twenty boards: `buildBoardSurface` 55–182 ms, `wireLines` 14–42 ms) — once per opened card,
  in the same background worker the .brd fit uses, is not intensive.
- **3D + bottom** keeps the bottom contour drawing above the wire. The reason: the bottom's cuts are 1/8"-deep
  kinks in the rings and cannot be read in a wire at this size (`preview-wire-channel-below-desktop` shows the
  Channel Bottom Thruster from below: the channels do not show), while the outline, rocker, rails and fins all do.

Only the four boards the preview knows in full (Shortboard 6'0", Fish, Longboard 12'0", Channel Bottom Thruster)
spin their own surface; every other card spins the Shortboard's stretched to its length and width, the sketch's
stand-in. The pictures: `desktop-D-home-1600-210-fins`, `desktop-B-home-1600-210-fins`, `phone-D-shop-210-fins`,
`preview-rails-shortboard-desktop`, `preview-rails-channel-iphone`, `preview-wire-{shortboard,channel}-desktop`,
`preview-wire-channel-{below,side}-desktop`, `preview-wire-{fish,longboard}-iphone`, `preview-wirebot-channel-desktop`
and `preview-wirebot-shortboard-iphone`.

**Recommendation.** The wire 3D in place of the top and side views, with the bottom contour drawing (fins on it)
kept beneath: the shaper gets outline, rocker, rails and fins in one drawing they can turn, the cuts in the one
drawing that can show them, and the preview fits the screen with two drawings instead of four.

## Round six: the founder's rulings, and the litres on the dimension line
The founder (2026-12-11): *"I'm liking the vertical outlines best for the cards. 250 and 2 per row for view all on
phone. Can L fit on dimension line?"* Three rulings taken as the sketch's defaults — the board standing, the 250 box,
two a row on the phone's /shop — and the answer to the question is **yes**: `6'0" × 18 3/4" · 27.9 L` on one line.
Measured with the app's own words for all twenty boards in both systems (`measure-dims.cjs`, Inter 600): every
Imperial line fits the card's 126 dots at 11px (the widest 117), but eight Metric lines run to 129
(`243.8 × 54.0 cm · 52.2 L`), so the merged line is set at 10.5px, where the widest is 123 and every line fits. The
bar's **Litres** switch shows it beside the two-line form. On the phone's /shop at two a row (157 dots of text) it
fits with room to spare. The card loses a line: D is 306 tall at 250, B 302.

Still open between the two standing cards: **B** (the name on two lines up the side, the stars under the board) or
**D** (the stars up the side, the name across on one line — four of the twenty shelf names end in an ellipsis). The
pictures: `desktop-D-home-1600-250-litres`, `-metric`, `desktop-B-home-1600-250-litres`, `phone-D-home-250-litres`,
`phone-D-shop-250-two-a-row-litres` and `phone-B-shop-250-two-a-row-litres`.

## Round seven: E, the board centred with the least border, everything beneath it
The founder (2026-12-11): *"Let's try B but now horizontal name, 1 line. Board centered with minimal border around it
allowing the board to be as large as possible but card to be as small as possible. 5 stars. 250 size. Two to a row in
the shop."* **E** is that card, and the sketch's default: the board stands centred in a 250-dot box with a 6-dot
border (the card's padding, down from 8) and nothing beside it, its fins on it; beneath, the name across on one line,
then length by width with the litres, then the five stars with the number and count. The card is 142 wide — the
dimension line sets the floor (`243.8 × 54.0 cm · 52.2 L` is 123 dots at 10.5px) and 142 keeps ten a row at 1600 —
and 318 tall, 3 dots between the lines. A 6'0" draws 60 wide in it, a 12'0" 36, the Grom Stick 71; the box's height is
the one lever on the board's size, since every board but the Grom Stick is far narrower than the card. On the phone
the shelf's swipe row keeps the 142 card and /shop draws two a row (173 wide), where the count sits after the number
again (`★★★★★ 5.0 (1,234)`). Three of the twenty names end in an ellipsis on one line (`Uncle Bob's Over…`,
`Channel Bottom T…`, `Big Wave Gun for t…`); at two a row on the phone, two. The pictures: `desktop-E-home-1600-250`,
`-metric-slate`, `desktop-E-shop-1280-250`, `phone-E-home-250` and `phone-E-shop-250-two-a-row`.

## Round eight: F, the Start a Board card's own stack without its inner inset line
The founder (2026-12-11): *"The cards should look more like the start a board cards, but without the extra inset
line. The board should sit in a panel with just a thin border around it and the text frame below it."* The live
preset card, measured on www.shaperassistant.com: a sand frame (`--surf-canvas`, 12-dot padding, 14-dot corners)
holding a white window with a 1-dot `--surf-line` border and 10-dot corners, and inside that a second white well with
a 1-dot `--surf-line-faint` border — the inset line he means — with the board in it, and the name, dims line,
descriptor and START SHAPING on the sand beneath. **F** is that stack with the well left out: the sand frame (8-dot
padding, so the card stays 142 wide and the dimension line fits; 14-dot corners), one white panel with a thin
`--surf-line` border and 10-dot corners round the standing board at 250, and the name, length by width with the
litres, and the five stars on the sand beneath. The card is 325 tall. In Slate the panel is the page's own dark and
the line is the theme's `--surf-line`, as the preset card's window is. The sketch's default; the pictures:
`desktop-F-home-1600-250`, `-metric-slate`, `desktop-F-shop-1280-250`, `phone-F-home-250` and
`phone-F-shop-250-two-a-row`.

## Round nine: F for sure; the rocker under the bottom with fins; Rate This Board in the warning colour
The founder (2026-12-11): *"F for sure. Preview needs a rocker profile under the bottom contour plot with fin marks.
Rate this board need to stand out very strongly. Maybe use a warning color so it's a clear call to action."*

**F is the card.** Marked ★ on the bar and in this README's frontmatter.

**The rocker profile sits under the bottom drawing, with the fins on it.** In every preview but Today the side view
moves beneath the bottom, captioned `Rocker · 2× height · fins`, and carries each fin in profile: the board's own
placed fins (`placedFins`, the 3D page's) where the sketch has the surface, else a thruster's outline stood on the
bottom at each FINS mark's station. The fins are stretched with the board's 2× height, so the drawing stays one
picture; the drawing's box grows by the deepest fin so they are never cut. The order is now: 3D (when shown), top
(when shown), bottom, rocker, rails (when shown). Today keeps 21-01's order for comparison.

**Rate This Board as a call to action.** The band is a box with a 2-dot border in the app's warning colour
(`--surf-warning`, `#ff5722` in Daylight, Chalk and Slate; Phosphor's green) on a 10% tint of it, `RATE THIS BOARD`
in the warning ink (`--surf-warning-ink`) at 13px tracked caps, the five big stars in the warning colour at 24px, the
present rating beside them and SIGN IN TO RATE in the warning ink. The bar's **Rate** switch shows it beside the band
as built. A note for the build: CLAUDE.md's rule that the warning colour is never used for anything informational
holds — this is an action, the founder's call, and the one place in the Shop the colour appears.

Measured (`r9-shots.cjs`): 3D + bottom + rocker fits a 1280×800 window with the two flat drawings at 0.44 and the
wire taking the rest; on an iPhone with Safari's bar (390×664) it scrolls 8 dots; the fitted stack (top, bottom,
rocker) fits both. The pictures: `preview-r9-wirebot-shortboard-desktop`, `preview-r9-wirebot-channel-iphone`,
`preview-r9-wirebot-shortboard-iphone-safari`, `preview-r9-fitted-fish-desktop`,
`preview-r9-fitted-shortboard-iphone-safari` and `preview-r9-rate-plain-shortboard-desktop`.

## Round ten: the rating stars in a yellow button
The founder (2026-12-11): *"Or put the rating stars in a yellow background button."* The bar's **Rate** switch gained
**Yellow button**: one pill in a warm yellow of its own (`#ffd43b` — the palette has no yellow; Phosphor keeps its
green) holding `RATE THIS BOARD` and the five big stars, both in ink on the yellow, with the present rating
(`★★★★★ 4.8 (40)`) and SIGN IN TO RATE beside it in the band's usual colours. On the phone the pill takes the first
line (label 12px, 28-dot star boxes) and the rating and sign-in wrap under it. Beside it on the switch: **Warning
call**, the two-dot orange box of round nine. Open between the two. The pictures:
`preview-r10-rate-yellow-shortboard-desktop`, `-slate-desktop`, `preview-r10-rate-yellow-channel-iphone` and
`preview-r10-rate-warning-channel-iphone`.

## Round eleven: the button in the dark accent on the light themes, white stars that fill black
The founder (2026-12-11): *"Dark themes look great. Light themes should use the dark accent color with unfilled
white stars. Filled black."* The yellow button is now the default **Rate** setting. On Daylight and Chalk the pill is
the theme's dark accent (`--surf-accent-ink`, `#48605c` / `#2b424c`) with the label and the empty stars in white; Slate
keeps the yellow pill with ink on it; Phosphor its green. Everywhere a pressed star fills black (`#000`), and the big
stars now take a press in the sketch so the filled state can be seen (`?my=4` opens with four filled; a second press on
the same star clears it). The present rating and SIGN IN TO RATE stay beside the pill as before. The pictures:
`preview-r11-rate-daylight-desktop` (4 filled), `-chalk-desktop` (3), `-slate-desktop` (4) and
`preview-r11-rate-daylight-iphone` (5).

## Round twelve: the pill in the Open as a Copy button's colour, every theme
The founder (2026-12-11): *"On the yellow button match the open copy button color. For all themes."* The pill is
now the accent (`--surf-accent`, the Open as a Copy button's own fill) on every theme, with the label and the empty
stars in the theme's ink, as the button's words are; a pressed star still fills black. The yellow is gone. On Slate
that is the deep blue accent with black filled stars on it — they read, but only just; a ruling to watch. The
pictures: `preview-r12-rate-daylight-desktop` (4 filled), `-chalk-desktop` (3), `-slate-desktop` (4) and
`preview-r12-rate-daylight-iphone` (5).

## Round thirteen: solid white stars, not outlines
The founder (2026-12-11): *"Empty white stars. Not outlines."* Every star on the pill is the solid glyph: white until
pressed, black once pressed. The outline glyph is gone from the pill. The pictures: `preview-r13-rate-daylight-desktop`
(4 pressed), `-chalk-desktop` (3), `-slate-desktop` (4) and `preview-r13-rate-daylight-iphone` (5).

## Round fourteen: a black outline on the white stars
The founder (2026-12-11): *"Use sonnet for adding black outline on the white stars."* Done by a sonnet agent as asked:
the empty white stars carry a 1-dot black edge (`-webkit-text-stroke: 1px #000; paint-order: stroke fill`), checked in
Chromium and WebKit at 4× (WebKit's edge a touch crisper, the same shape). The pressed black stars are unchanged. The
pictures: `preview-r14-rate-daylight-desktop` (and `-webkit`), `-chalk-desktop`, `-slate-desktop` and
`preview-r14-rate-daylight-iphone`.

## Round fifteen: Phosphor's label and empty stars in a soft green
The founder (2026-12-11): *"Stay sonnet. Phosphor can't be white. Use a really soft green for the stars and rate this
board on that theme."* Done by the same sonnet agent: on Phosphor only, the pill's label and the empty stars are a pale
mint (`#c8ffc8`), still with the black edge; the pressed stars stay black and every other theme is unchanged (the
Daylight picture proves it). The next step greener, if it still reads white on his screen, is `#b0ffb0`. The pictures:
`preview-r15-rate-phosphor-desktop` (4 pressed), `-none-desktop` (none), `preview-r15-rate-phosphor-iphone` (5) and
`preview-r15-rate-daylight-desktop`.

## Round sixteen: decided — 3D with the bottom and the rocker, no fins on the rocker
The founder (2026-12-11): *"I like it. 3D with bottom and rocker (no fins on rocker) and we're good."* The preview is
the spinnable 3D wire (round five's recommendation, now ruled in), the bottom drawing with the fins' footprints beneath
it, and the rocker profile at 2× height beneath that, with no fins on it. The sketch's rocker lost its fins and the
caption reads `Rocker · 2× height`; the **3D + bottom + rocker** preview is starred on the bar. The pictures:
`preview-r16-final-shortboard-desktop` and `preview-r16-final-channel-iphone`. The sketch is closed; every ruling
went to plan 21-01's executor for the build.

## Round seventeen: on a computer, the drawings standing beside a larger 3D
The founder (2026-12-11), after the close: *"On a computer screen (not phone) the preview could have a vertical
bottom/template and rocker outline on the left, then a larger 3D window on the right. Or 3D on left and allow them to
stack so it naturally collapses to a stacked view on narrow screens (and rotates the board horizontal when it does)."*
The bar's **Computer layout** switch holds both, and Stacked for comparison. At 820 dots and up (the app's own layout
line) the preview is one row under the rating band: the bottom drawing and the rocker stood on end, nose up, taking the
row's full height, and the 3D taking every dot of width that is left — **Drawings left · 3D right** (his first) or
**3D left · drawings right** (his second). Below 820 the preview stacks exactly as decided in round sixteen, the boards
lying. A standing drawing is the lying one turned a quarter turn (`rotate(90)`, nose up, the rocker's deck to the
right), so nothing is drawn twice. Measured (`r17-shots.cjs`): at 1280×800 the drawings stand 446 tall and the 3D gets
922 dots of width; at 1600×900, 563 tall and 878 to 929 wide; a 900×700 window still fits with the 3D at 601 wide; the
iPhone stacks. Open between the two. The pictures: `preview-r17-drawleft-shortboard-1280`,
`preview-r17-wireleft-shortboard-1280`, `preview-r17-drawleft-channel-1600`, `preview-r17-wireleft-longboard-1600-slate`,
`preview-r17-drawleft-fish-900` and `preview-r17-stacked-channel-iphone`.

## Round eighteen: decided — 3D on the left, in a faint-line window
The founder (2026-12-11): *"3D on left and a faint line window around the 3D viewer."* **3D left · drawings right** is
starred on the Computer layout switch and is the sketch's default. The 3D sits in a window drawn with the faint line
(the app's `--surf-line-faint`; the sketch mixes its line at 45% because its own `--faint` is the line colour on the
light themes), 10-dot corners, 8 to 10 dots of padding, its caption inside at the top; the window stands the row's full
height and the 3D is sized within it so the row never scrolls. The bottom drawing and the rocker stand to the right of
it, nose up. Below 820 the preview stacks with the boards lying and no window. The pictures:
`preview-r18-wireleft-window-shortboard-1280`, `-channel-1600`, `-longboard-1600-slate` and `-fish-900`. This closes
the sketch for the second time; the ruling went to plan 21-01's executor.

## Round nineteen: the seven standard dimensions on the preview
The founder (2026-12-11): *"On the preview also show the full set of standard dimensions (L N WP C T thickness V)."*
The preview's head now carries the order form's own dimensions row (`dimensionsRow` in
`components/print-sheets/order-form-words.ts`, the seven cells the Full Sized Template prints): Length, Nose (12" in
from the tip), Widepoint (the widest width), Offset (the widest point's signed distance from centre), Tail (12" in),
Thickness and Volume — each as a tracked caption over its value, every value with its own unit as the order form's
cells carry theirs (`6'0" · 11 7/16" · 18 3/4" · -1" · 14 5/16" · 2 1/4" · 27.9 L`; Metric `284.5 cm · 46.5 cm ·
57.2 cm · +8.9 cm · 39.0 cm · 7.6 cm · 70.6 L`). It replaces the four-number summary line under the name. One row on a
computer; on an iPhone it wraps to two (five cells, then Thickness and Volume) in both systems. The values come
through the app's formatters, so a figure here is the figure the order form prints. The pictures:
`preview-r19-dims-shortboard-1280`, `preview-r19-dims-longboard-1600-slate-metric`, `preview-r19-dims-channel-iphone`
and `-metric`.

## What to Look For
- Which pose reads as a board at a glance in a row of ten — the lying one (A) or the standing one (B, C)?
- Does a name reading up the card's side (B, C) feel natural, or does a shaper want it horizontal (A)? (B, round three: the founder is liking B.)
- The preview: four fitted drawings (top, side, bottom, rails), or the 3D wire with the bottom drawing beneath it?
- B or D: the name up the side on two lines, or across on one line with the stars up the side? (Ruled 2026-12-11: standing, the 250 box, two a row on the phone's /shop, the litres on the dimension line.)
- C: is the honest scale worth the empty room, or should every board fill its box (B)?
- The five stars: do they read better than `★ 4.8`? On the phone's /shop, is `★★★★★ 4.8` without the count enough?
- A: eight a row at 1600 instead of ten; two a row on the phone's /shop instead of three. Worth it for the names?
- The 12'0" Longboard beside the 4'0" Grom Stick in each variant.
- Slate and Metric (`desktop-B-home-1600-slate-metric.png`): the standing board is read by its line alone, as the house
  rule says.

## Pictures
`pictures/preview-{today,fitted}-{shortboard,longboard}-iphone.png` (390 × 844), `…-iphone-safari.png` (390 × 664), `preview-{today,fitted}-channel-iphone.png`, `preview-{today,fitted}-shortboard-desktop.png` (1280 × 800) and `preview-{today,fitted}-longboard-sideways.png` (844 × 390).

`pictures/desktop-{A,B,C}-home-1600.png` (the shelf, 1600 × 1000), `pictures/phone-{A,B,C}-home.png` (the swipe row on a
390 iPhone), `pictures/phone-{A,B,C}-shop.png` (/shop at 390), plus `desktop-A-home-1600-one-star.png`,
`desktop-B-home-1600-slate-metric.png` and `desktop-C-shop-1280.png` (seven a row). Taken with headless Chromium by
`shots.cjs` in the archive, which also measured: cards per row, cards in view, and which lines truncate (only the two
sixty-character names, on every variant).

## Where it lives
Published as a claude.ai Artifact to click through on a phone or a computer (the bar's Phone frame shows the phone layout on
a computer): https://claude.ai/artifact/PjXNnr8F1je7S6DMW7hk6v

## Things to carry into the build
- B and C set the vertical name with CSS `writing-mode: vertical-rl` turned 180°; the app's rack draws its vertical words
  as SVG text. Either works in the Safari the app supports; the build should follow the rack.
- The five stars are five small SVGs with a clip on the filled one; the app's single star is Inter's own glyph. If the
  founder picks five, the build draws them once as a component and the rating row in the preview (21-03) uses the same.
- The one-true-scale rule (C) needs the longest board in the Shop to set the scale — a number the server already has
  (`max(length)` over the public boards), or a fixed 12'0" as the app's longest board.
