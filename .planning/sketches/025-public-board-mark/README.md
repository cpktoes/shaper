---
sketch: 025
name: public-board-mark
question: "How should the Board Rack's caption say a board is public in the Community Board Shop (or hidden from it) — a globe (A) or a shop-front (B) right after the name with a hover note, a small mark at the start of the Last touched line with the words kept (C), or today's words at the end of that line (D)?"
winner: ""
builds_on: 21-11
tags: [rack, caption, shop, public, hidden, lock, icon, tooltip, truncation, phone, themes]
---

# Sketch 025: The public-board mark on the rack's caption

## The ask (the founder, 2026-12-13)
*"Should we add the public board icon with a 'board is public' note on hover next to saved/unlock or the board name?"*
and then: *"sketch public board icon options"*.

Today (Phase 21, D-24) the caption under a turned board says where the board stands with the Shop in words at the end
of its Last touched line: ` · In the Shop` for a public board, ` · Hidden from the Shop` for one the founder hid. On
a computer that line is 272 dots wide and a hidden board's reads `… · Hidden from the …`; a public copy's
` · Started from Fish` is cut too. This sketch asks only how the caption carries that mark. The boards above each
caption are a faint ghost (simple outlines, not the app's `buildOutline`) — they are not the question.

## How to View
open .planning/sketches/025-public-board-mark/index.html

The bar picks the variant (A, B, C, D), **Caption words** On / Off (A and B only — Off drops ` · In the Shop` and
` · Hidden from the Shop` from the line, On keeps them beside the icon), the theme (Daylight, Slate, Phosphor) and
the frame (Auto: below 820 dots wide the phone's layout; Phone: a 390 frame on a computer).
`?variant=B&words=on&theme=slate&frame=phone&bare=1` opens it that way with the bar hidden; `&tip=globe` (or `store`,
`eyeOff`) shows that mark's hover note without hovering. Hover or focus any mark to see its note.

Every frame shows the same four boards side by side so they compare — on the computer as each caption reads when its
board is the turned one (the hover rack shows one caption at a time), on the phone stacked as the swipe rack shows each:

| Board | State | Name | Card line |
|---|---|---|---|
| 1 | locked and public | Uncle Bob's Overhead Point Break Rhino Chaser | 8'0" × 20 1/4" × 3" · 52.1 L |
| 2 | public, a copy from the Shop | Summer Groveler (Started from Fish) | 5'10" × 21" × 2 1/2" · 33.8 L |
| 3 | hidden from the Shop by the founder | Step-Up Thruster | 6'8" × 19 1/4" × 2 3/4" · 36.2 L |
| 4 | private | Shortboard | 6'2" × 19 1/2" × 2 5/8" · 32.4 L |

The date reads `Last touched Dec 12, 2026`, as the app writes it (`formatRackDate`, en-US), not `12 Dec 2026`.
The ⋮ button at the row's right end is today's (lucide `MoreVertical`, 28 dots, 44 on a touch screen), as is
Open This Board under the lines.

## Variants
- **A — Globe after the name.** lucide `Globe`, 16 dots, muted ink, after the name; a hidden board gets `EyeOff`; a
  private board gets nothing. Hover note and screen-reader name: `In the Shop — anyone can see this board.` /
  `Hidden from the Shop — only you see this.` (a `role="img"` span with `title` and `aria-label`, as the padlock is
  today). **Order: padlock, then globe.** The padlock keeps the place a shaper already finds it, right after the name;
  the Shop mark is the newer, rarer one and sits next to the ⋮ menu where it is switched on and off. The globe is
  also the icon the ⋮ menu already puts beside its `In the Shop` row (`rack-card-menu.tsx`), so the caption and the
  menu would say it with the same picture.
- **B — Shop-front after the name.** As A with lucide `Store` for a public board; hidden stays `EyeOff`. It names the
  Shop literally, but at 16 dots its awning reads as a small house or a basket, and it does not match the menu's globe.
- **C — The mark on the caption line.** Nothing by the name. The 12px line starts with a 13-dot globe or eye-off
  and the words, then Last touched: `[globe] In the Shop · Last touched Dec 12, 2026 · Started from Fish`. The Shop
  state is first, so it is never the part that truncates — the date and Started from are cut instead.
- **D — Today.** Words only, as shipped, for comparison: `Last touched Dec 12, 2026 · Hidden from the …` on the
  computer.

## What to compare
- Whether a 16-dot mark by the name reads at a glance as "anyone can see this" (A's globe vs B's shop-front), and
  whether a shaper who never hovers still understands it — the words are what say it without a hover.
- A and B with Caption words Off: the line returns to `Last touched … · Started from …` and nothing truncates on the
  computer; with words On, the icon and the words say it twice and the line still truncates as today.
- C keeps the words, so it needs no hover to be understood, but its line is the longest of all and truncates on the
  computer for both the hidden board and the public copy (it gives up the date's end instead of the Shop words).
- The long name: A and B cost it 24 more dots on a locked public board (`Uncle Bob's Over…` against today's
  `Uncle Bob's Overhe…`).

## Measured (headless Chromium, Inter, the sketch's own DOM — `measure.cjs`, `shots.cjs`)
The caption line at 12px regular; the computer gives it 272 dots, the phone 358 (390 less 16 each side).

| Board | Today / A–B words On | A–B words Off | C (13-dot mark + 4 + words first) |
|---|---|---|---|
| private | 152 | 152 | 152 |
| public | 226 | 152 | 243 |
| public, a copy (Started from Fish) | **334 — cut on the computer** | 260 — fits | **351 — cut on the computer** |
| hidden | **286 — cut on the computer** | 152 | **303 — cut on the computer** |

Every line fits the phone's 358. The names at 20px semibold: Uncle Bob's Overhead Point Break Rhino Chaser 465,
Summer Groveler 169, Step-Up Thruster 169, Shortboard 109. On the computer a name gets 272 less the ⋮ (28) and an
8-dot gap — 236 — less 24 per mark after it: Uncle Bob's gets 212 today (padlock) and 188 in A/B (padlock + globe),
and is the only name that truncates, at 272 and on the phone (334 in A/B, 310 with the padlock alone). The three
short names fit everywhere in every variant.

## Pictures (`pictures/`)
- `desktop-A-1600.png` — A, words off: four captions, globe / eye-off after the names, no line cut.
- `desktop-A-1600-words.png` — A, words on: the icons and today's words; the copy's and hidden board's lines cut.
- `desktop-B-1600.png` — B, words off: the shop-front in place of the globe.
- `desktop-C-1600.png` — C: the mark and words at the start of the line; the date end cut on two boards.
- `desktop-D-1600.png` — D, today: `Hidden from the …` and `In the Shop · Star…`.
- `desktop-A-1600-slate.png` — A on Slate.
- `desktop-A-hover-note.png` — A with the Summer Groveler's globe hovered: `In the Shop — anyone can see this board.`
- `phone-A.png`, `phone-B.png`, `phone-C.png`, `phone-D.png` — the four swipe-rack captions stacked at 390 (Chromium,
  touch: the 44-dot ⋮ and Open This Board).
- `phone-A-webkit.png` — A in WebKit (Safari's engine), to check the inline icons on the founder's iPhone.

## What the build touches
- `components/setup/rack-caption.tsx` — the mark after the padlock (A/B) or at the start of the line (C), and
  `captionLine` dropping or moving the Shop words; the line's `title` keeps the whole sentence.
- `lib/shop/shop-copy.ts` — two hover notes (`rack.publicNote`, `rack.hiddenNote`), and `captionInShop` /
  `captionHidden` retired or reworded.
- The hover rack (`components/setup/hover-rack.tsx`) and the swipe rack (`components/setup/swipe-rack.tsx`) pass the
  shop state as today; nothing in their heights moves, because the caption keeps its lines.
- A tooltip, if a visible hover note is wanted beyond the browser's own `title` (the sketch draws one so a picture can
  show it); a touch screen has no hover, so on a phone the words (C, or A/B with words on) or the ⋮ menu's `In the
  Shop` row carry it.
- Tests: `e2e/shop-make-public.spec.ts` and `e2e/shop-unhide.spec.ts` read the caption's Shop words today;
  `lib/shop/shop-source.test.ts` checks the copy; `e2e/board-rack.spec.ts` covers the caption's shape (no
  current assertion on the Shop words found there). `components/setup/board-rack.tsx` also uses the words.

## Archive
`sketch-source.tar.gz` holds `shots.cjs` (the pictures), `measure.cjs` (the table) and `probe.cjs` (the phone heights).
