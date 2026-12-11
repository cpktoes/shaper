---
sketch: 024
name: shop-card-standing-or-lying
question: "How should a Community Board Shop card carry its board and its four lines — lying in a card a little bigger (A), standing nose up with the name running up the card's side (B), or standing at one true scale on one floor like the Board Rack (C) — and should a rating read as five filled stars?"
winner: null
builds_on: 21-01
tags: [shop, card, shelf, phone, stars, rack, themes, units]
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

## What to Look For
- Which pose reads as a board at a glance in a row of ten — the lying one (A) or the standing one (B, C)?
- Does a name reading up the card's side (B, C) feel natural, or does a shaper want it horizontal (A)?
- C: is the honest scale worth the empty room, or should every board fill its box (B)?
- The five stars: do they read better than `★ 4.8`? On the phone's /shop, is `★★★★★ 4.8` without the count enough?
- A: eight a row at 1600 instead of ten; two a row on the phone's /shop instead of three. Worth it for the names?
- The 12'0" Longboard beside the 4'0" Grom Stick in each variant.
- Slate and Metric (`desktop-B-home-1600-slate-metric.png`): the standing board is read by its line alone, as the house
  rule says.

## Pictures
`pictures/desktop-{A,B,C}-home-1600.png` (the shelf, 1600 × 1000), `pictures/phone-{A,B,C}-home.png` (the swipe row on a
390 iPhone), `pictures/phone-{A,B,C}-shop.png` (/shop at 390), plus `desktop-A-home-1600-one-star.png`,
`desktop-B-home-1600-slate-metric.png` and `desktop-C-shop-1280.png` (seven a row). Taken with headless Chromium by
`shots.cjs` in the archive, which also measured: cards per row, cards in view, and which lines truncate (only the two
sixty-character names, on every variant).

## Things to carry into the build
- B and C set the vertical name with CSS `writing-mode: vertical-rl` turned 180°; the app's rack draws its vertical words
  as SVG text. Either works in the Safari the app supports; the build should follow the rack.
- The five stars are five small SVGs with a clip on the filled one; the app's single star is Inter's own glyph. If the
  founder picks five, the build draws them once as a component and the rating row in the preview (21-03) uses the same.
- The one-true-scale rule (C) needs the longest board in the Shop to set the scale — a number the server already has
  (`max(length)` over the public boards), or a fixed 12'0" as the app's longest board.
