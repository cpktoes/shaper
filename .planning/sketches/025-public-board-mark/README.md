---
sketch: 025
name: public-board-mark
question: "How should the Board Rack's caption say a board is public in the Community Board Shop (or hidden from it) — a globe (A) or a shop-front (B) right after the name with a hover note, a small mark at the start of the Last touched line with the words kept (C), or today's words at the end of that line (D)?"
winner: "A, words off, on the rack card; P3 on the design pages — the globe (crossed eye when hidden) after the name in the tab band AND beside Save in the top bar, wherever the padlock goes (the founder, 2026-12-13: \"P3 looks nice since the lock is at both also\")"
builds_on: 21-11
tags: [rack, caption, shop, public, hidden, lock, icon, tooltip, truncation, phone, themes, top-bar, save, tab-band, design-page]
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

## Round two: the reminder on a design page
The founder chose **A with the caption words off** for the rack, and added (2026-12-13): *"I also want it during a run,
like on the template and fins pages etc, like a little reminder that editing this board will edit what's in the shop
too."* The bar's **Page** switch now has **Design page** beside **Rack**. The rack frame is unchanged.

The design page is a mock of TEMPLATE or ROCKER (**Screen**): the computer's top row (`site-nav.tsx`: wordmark, the
eight screen links, then home · settings · | · Save · account), or the phone's compact bar (`phone-top-bar.tsx`:
wordmark, Save, | ☰) below 820 dots wide or on a screen 500 tall or less; the sidebar as grey bars; the drawing column
with its tab strip and the board's name at the strip's right end (`board-name-tab.tsx`, drawn only when the strip has
50 dots after its last tab), and the drawing as a faint ghost. The board is `Summer Groveler`; **Board** makes it
public, locked and public, hidden or private. The page knows the board's Shop state the way it knows its lock
(`useDesign().locked`), so the mark can stand anywhere the padlock can. Hover notes, worded for the page:
`In the Shop — saving this board updates it there too.` and, for a hidden board, `Hidden from the Shop — only you see
this board.` (`&tip=globe&tipAt=topmark` or `tipAt=bandmark` shows one without hovering).

- **P1 — In the tab band.** The globe after the name and the padlock. It is drawn at **12 dots**, not 16: the band's
  padlock is `size-3` on 12px text, and a 16-dot globe beside it would stand taller than the name and the padlock it
  sits with. Where the strip has no room for the name — ROCKER on an upright phone, RAILS below about 400 — there is
  no mark either (`phone-P1-rocker.png`).
- **P2 — Beside Save.** A 16-dot muted globe just left of Save, in the computer's row and in the phone's compact bar
  (wordmark, globe, Save, |, ☰), on every page whatever the strip shows. A locked public board reads globe, then the
  Unlock button.
- **P3 — Both.** The band and the top bar.
- **Save's own face** (Save face: *Saved · In the Shop*, P2 only, one picture): `✓ Saved · In the Shop` in the Saved
  state instead of a globe, for the founder to take or reject. Save's other faces (Saving…, Not saved, Unlock) would
  have to decide whether to carry the words too, and it is 66 dots wider than Saved on its own.

### Measured (headless Chromium, the mock's own DOM — `r2-measure.cjs`)
The computer's row (signed in; the mock's account circle is 28 dots):

| Window | Cluster today | With the globe | Saved · In the Shop | What gives |
|---|---|---|---|---|
| 1280 (gaps 20) | 855 | 891 (+36: 16 + a 20 gap) | 921 (+66) | nothing: 154 dots of air between the logo and the links becomes 118 |
| 1024 (gaps 12) | 751 | 779 (+28) | 817 (+66) | the logo shrinks from 175.4 to 157 (119 with Save's words) |
| 820 (gaps 6, no house) | 647 | 669 (+22) | 713 (+66) | **nothing can**: the logo is already at its 100.2 floor, so the row runs 22 dots past its padding edge (66 with Save's words) |

At 820 the mock's cluster already runs 15 dots past the edge without the globe (its account circle stands in for the
app's), where the app's ends exactly at it, so read the change: **+22**. To fit, the build needs one of: the gap
between the links 6 → 4 below 1024 (13 gaps × 2 = 26 dots, enough), or the globe shown from 1024 up only, as the home
house is (then P1's band carries the mark from 820 to 1023, i.e. P3 at that width).

The phone's bar: `WORDMARK_CLASS` sizes the logo as `min(175.4, window − 201)`, the 201 being two 16-dot sides, the
149-dot cluster and Save's 20 dots of clear air (`e2e/phone-layout.spec.ts`). The globe adds 28 to the cluster (16 and
the 12-dot gap), so the rule becomes `window − 229` and the air stays 20:

| Phone width | Logo today | Logo with the globe | Shrinks by |
|---|---|---|---|
| 390 (iPhone) | 175.4 | 161.0 | 14.4 |
| 375 | 174.0 | 146.0 | 28.0 |
| 360 | 159.0 | 131.0 | 28.0 |
| 844 × 390 (sideways) | 175.4 | 175.4 | 0 (460 dots spare) |

With Unlock showing the air is 17.3 at every width, above that button's own 8-dot floor (`e2e/board-lock.spec.ts`).

The strip's room for the name on an upright phone (the mock, `pt-[9px]`, tabs `px-2`): TEMPLATE 87 dots at 360, 117 at
390, so the name and P1's mark draw (the name ends `Summer Gr…`); ROCKER 0 at 360, 20 at 390, 42 at 412, 60 at 430, so
the name and P1's mark are gone below about 412 (the app measures 25.8 at 390 and 47.8 at 412: the same answer).

### Round-two pictures (`pictures/`)
- `desktop-P1-1280.png` — P1: `Summer Groveler 🌐` at the band's right end, nothing in the top row.
- `desktop-P2-1280.png` — P2: the globe just left of `✓ Saved` in the top row; the band shows the name only.
- `desktop-P2-1280-locked.png` — P2 on a locked public board: the globe, then the Unlock button; the band's padlock.
- `desktop-P3-1280.png` — P3: the globe in both places.
- `desktop-P2-1280-saved-face.png` — Save's face carrying it: `✓ Saved · In the Shop`, no globe.
- `desktop-P2-hover-note.png` — P2's note under the top-row globe.
- `phone-P1-template.png` — P1 on an upright iPhone, TEMPLATE: `Summer Gr… 🌐` in the slim band.
- `phone-P1-rocker.png` — P1 on ROCKER: five tabs, no name, so no mark anywhere.
- `phone-P2-template.png` — P2, TEMPLATE: wordmark, globe, Saved, ☰ (logo 161 wide).
- `phone-P2-rocker.png` — P2, ROCKER: the globe still in the bar though the band has no name.
- `phone-P2-sideways.png` — P2 on a phone held sideways (844 × 390): the compact bar over the desktop shell.

A touch screen has no hover: on a phone the globe's note is for a screen reader only unless the build makes the mark
tappable (a small popover), which the sketch does not draw.

### What round two would touch
- `components/design/design-store.tsx` — the board's Shop state (`public` / `hidden` / `private`) beside `locked`,
  read from the model row when a board is opened and kept in the `shaper-open-board` keep, and updated when Make
  public or the founder's Hide / Unhide changes it with the board open.
- `components/design/board-name-tab.tsx` (P1, P3) — the mark after the padlock, 12 dots.
- `components/site-nav.tsx` (P2, P3) — the globe before `SaveButton`, and the 820–1023 fit above.
- `components/design/phone-top-bar.tsx` (P2, P3) — the globe before `SaveButton`, and `WORDMARK_CLASS`'s 201 → 229
  with its comment's measured numbers.
- `lib/shop/shop-copy.ts` — the two page notes.
- Tests: `e2e/phone-layout.spec.ts` (Save's 20-dot clear air with the globe in the cluster),
  `e2e/phone-sideways-top-bar.spec.ts` (the compact bar sideways), `e2e/board-lock.spec.ts` (Unlock's air), and a
  check that a private board draws no mark.

## Archive
`sketch-source.tar.gz` holds `shots.cjs` (round one's pictures), `measure.cjs` (round one's table), `probe.cjs` (the phone heights), `r2-shots.cjs` and `r2-measure.cjs` (round two's pictures and tables).
