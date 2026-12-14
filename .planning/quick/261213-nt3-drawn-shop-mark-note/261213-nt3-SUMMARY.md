---
phase: quick-261213-nt3
plan: 01
subsystem: shop
tags: [shop, rack, caption, top-bar, tab-band, padlock, globe, eye-off, tooltip, base-ui, hover]
status: complete
requires:
  - phase: quick-261213-fah
    provides: the Shop's mark (globe or crossed eye) on the rack card, beside Save and in the tab band, and its four notes
  - phase: quick-261008-lsy
    provides: the padlock on the rack card and in the tab band, and its word Locked
provides:
  - a shared drawn note (components/ui/tooltip.tsx), shadcn on Base UI, in sketch 025's plate
  - NotedMark (components/noted-mark.tsx) — a small picture whose note the app draws on a mouse's 150 ms rest
  - one TooltipProvider at the app root, so neighbouring marks hand the note over at once
  - the Shop's mark and both padlocks drawn through NotedMark, with no native title carrying their words
affects: [shop-mark, rack-caption, board-name-tab, site-nav, phone-top-bar, root-layout]
actuals:
  tokens: 13300   # chars/4 over the realized diff (53,192 changed characters in 11 files)
  tasks: 4        # Task 5 is the orchestrator's look and the push
  commits: 3
tech-stack:
  added: []       # @base-ui/react 1.7.0 was already installed; its Tooltip is used for the first time
  patterns:
    - "a mark's note is drawn by the app on a mouse's rest; the mark keeps role img and its words as its name, with an empty native title"
    - "the note never takes the pointer, so React's portal bubbling can never reach the rename button or the hover rack"
key-files:
  created:
    - components/ui/tooltip.tsx
    - components/noted-mark.tsx
    - components/noted-mark.test.ts
  modified:
    - app/layout.tsx
    - components/shop/shop-mark.tsx
    - components/setup/rack-caption.tsx
    - components/design/board-name-tab.tsx
    - e2e/board-name-band.spec.ts
    - e2e/shop-mark-on-pages.spec.ts
    - e2e/shop-make-public.spec.ts
    - e2e/shop-unhide.spec.ts
key-decisions:
  - "One shared note part and one small NotedMark used by the Shop's mark and both padlocks, so all three behave alike"
  - "One bare TooltipProvider at the root, inside the design store, drawing no element; the 150 ms rest and the instant close live on each mark"
  - "Hover only: a mark is never a Tab stop and never a button; a screen reader reads its words as today"
  - "An empty native title on every mark, so neither the browser's slow note nor the band button's name note shows over it"
  - "A phone shows no note: Base UI opens a note for a mouse or a pen only; no media query is read"
  - "Sketch 025's plate: panel, faint line, 6-dot corners, 12px medium, at most 230 wide, 8 dots under; centred on the rack card, right-aligned in the top row and the band; the words in full ink as the sketch drew them"
  - "The note never takes the pointer (pointer-events-none, disableHoverablePopup)"
requirements-completed: [nt3-R1, nt3-R2, nt3-R3, nt3-R4, nt3-R5, nt3-R6]
duration: about 1 h 20 min
completed: 2026-12-13
---

# Quick 261213-nt3: The drawn hover note on the Shop's mark and the padlock — Summary

**On a computer, resting the pointer on the Shop's globe or crossed eye, or on the padlock — on the Board Rack's card,
beside Save on every design screen and after the name in the tab band — now shows its note in about a sixth of a second,
drawn by the app in sketch 025's small plate with the same words as before, instead of the browser's own note that waited
about a second and that the founder never saw on his Mac. A phone shows no note; a tap opens nothing.**

## What a shaper sees now

- **On a computer.** Rest the pointer on a mark and a small plate appears 8 dots under it: the page's panel colour, a thin
  faint line round it, rounded corners, the words in small medium type. It goes the moment the pointer leaves. On the rack
  card the plate sits centred under the mark; beside Save and in the band above the drawing it lines up with the mark's
  right edge, so it never runs off the window. Moving from the padlock to the globe beside it swaps the note straight away.
  The browser's own slow note never shows as well, and in the band the name's own note (the full name of a long board)
  never shows over a mark — it still shows when the pointer rests on the name itself.
- **Nothing else moves.** The top row at 820 wide keeps exactly the room it had with a note open, the Board Rack's turned
  board never turns or un-turns because a note opened, a click on the band's globe or padlock still opens Rename once,
  and no mark became a stop on the keyboard's Tab path.
- **On a phone.** Nothing new: a tap on a mark opens nothing, on the iPhone and the Pixel. The marks stay pictures, and a
  screen reader reads their words exactly as before.

## The words (unchanged)

| Mark | Words | Where |
|---|---|---|
| `SHOP_COPY.mark.public` | `In the Shop — anyone can see this board.` | the rack card's globe |
| `SHOP_COPY.mark.hidden` | `Hidden from the Shop — only you see this.` | the rack card's crossed eye |
| `SHOP_COPY.mark.pagePublic` | `In the Shop — saving this board updates it there too.` | the design pages' globe (top row, phone bar, band) |
| `SHOP_COPY.mark.pageHidden` | `Hidden from the Shop — only you see this board.` | the design pages' crossed eye |
| `BOARD_LOCK_COPY.padlock` | `Locked` | the padlock, rack card and band |

## The planner's seven choices, as built

1. **One shared note part, one small mark.** `components/ui/tooltip.tsx` holds `TooltipProvider`, `Tooltip`,
   `TooltipTrigger` and `TooltipContent` in `select.tsx`'s idiom; `components/noted-mark.tsx` holds `NotedMark`, which the
   Shop's mark and both padlocks use. `site-nav.tsx` and `phone-top-bar.tsx` were not touched — `ShopMark` gained
   `noteAlign` (right-aligned by default; the rack card passes centred).
2. **One `TooltipProvider` at the root**, bare, inside the design store's `Provider`, around the layout-critical page
   column. It draws no element. Each mark carries its own 150 ms rest and instant close.
3. **Hover only.** No `tabindex` anywhere; the trigger is drawn as a `<span>`, so no button sits inside the band's rename
   button (no nesting warning in the console — e3b checks it). No console message named Base UI during e3b.
4. **An empty native title on every mark** (`title=""`). Measured in the page: at the band padlock's centre and the band
   globe's centre the nearest element with a title has an empty one; at the centre of the band's name text it is the band
   button, whose title is the board's name (`Shortboard`).
5. **A phone: nothing.** Base UI opens a note for a mouse or a pen only. On the iPhone (Safari's engine) a tap opened no
   note, so the touch guard the plan held in reserve was **not needed** and `NotedMark` has none.
6. **Sketch 025's look.** `w-max max-w-[230px] rounded-sm border border-surf-line-faint bg-surf-panel px-[9px] py-1.5
   text-left text-xs leading-[1.4] font-medium text-surf-ink shadow-md`, 8 dots under the mark, no arrow, no fade.
   **The words are in full ink (`text-surf-ink`), as the sketch drew them; the brief said "muted ink".** One class to flip
   (`text-surf-ink` → `text-surf-ink-muted` in `components/ui/tooltip.tsx`) if the founder prefers the muted ink.
7. **The note never takes the pointer** (`pointer-events-none`, `disableHoverablePopup`), so it can't catch a click on
   the drawing below it, can't open Rename by React's portal bubbling, and never feeds the hover rack.

## Measured (desktop, Chromium, in the page)

| What | Figure |
|---|---|
| The band's padlock, a first note (e3b) | **166.9 ms** after the pointer arrived |
| The top row's globe, a first note (pm11) | **164.8 ms**, then **168.6 ms** on the rerun |
| The band's globe, a first note (pm11, after the group's 400 ms window lapsed) | **162.4 ms** |
| The rack card's padlock, a first note (pm12) | **166.1 ms** |
| Padlock → globe hand-over on the rack card (pm12) | **17.9 ms** |
| Top row → band globe within the group's window (pm11's first run, before the wait was added) | 12.3 ms |
| The top row's note | 230.0 × 47.6 dots (two lines), its right edge 0.0 from the globe's, 8.0 dots under it |
| The rack padlock's note, centring | 0.22 dots off the padlock's centre |
| The top row at 820 × 800 | the cluster ends **12.97** dots inside the window before the note and **12.97** with it open; scroll width 820 → 820 |
| The rack's note | outside `[data-rack-kind]`, its positioner at z-index 50, wholly inside the window |

## Task commits

1. **Task 1 (tracer): resting the pointer on the tab band's padlock shows "Locked" at once, drawn by the app** — `db80d63d`
2. **Task 2: the Shop's globe and crossed eye, and the rack card's padlock, show their notes at once on a computer** — `b0637a33`
3. **Task 3 (test): a tap on a phone opens no note, and pictures of every note for the look** — `d89ebd62`

The pictures and this SUMMARY are left uncommitted for the orchestrator's docs commit. Nothing was pushed.

## The gate

Each command was run on its own, from the main checkout, at HEAD `d89ebd62`.

| Command | Result |
|---|---|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors, 1 warning already there: an unused `_calls` in `lib/db/import-designs-action.test.ts`, not touched) |
| `npm test` | EXIT 1 under a load average of about 60 (another project's vitest ran beside it): 303 of 316 files passed; 16,399 tests passed, 2 skipped, **17 failed, every one on time alone** — 13 hit the 5 s test timeout, 3 hit 120 s / 180 s timeouts, and `brd-fit.test.ts` "finishes the Longboard well inside a second" took 1,145 ms. No assertion about a value failed. |
| Rerun 1: the 13 failed files alone | EXIT 1, load still high: 8 of 13 files passed; 2,293 tests passed, 13 failed — 12 on the 5 s timeout, and `brd-fit`'s one-second case at 1,722 ms |
| Rerun 2: the 5 still-failing files alone, load about 7 at the start and 35 by the end | EXIT 1: 3 of 5 files passed (`brd-fit`, `order-form-bottom-pages`, `rack-stand-in` now green); 337 passed, 6 failed, all on the 5 s timeout, in `blank-fit.test.ts` (5) and `finished-rail.test.ts` (1) |
| `npx vitest run lib/geometry/blank-fit.test.ts lib/geometry/finished-rail.test.ts --testTimeout=120000` | EXIT 0: 2 files, 114 tests passed — every answer right, only slow. `lib/` is untouched by this change (`git diff --stat b9524a7c -- lib/` is empty) and neither file imports from `components/`. |
| `PW_PORT=3137 npx playwright test` over the 15 specs (shop-mark-on-pages, shop-make-public, shop-unhide, board-name-band, board-lock, board-lock-screens, board-file, board-rack, board-rack-phone, site-nav-width, phone-layout, phone-sideways-top-bar, phone-chrome, open-board-reload, desktop-baseline), all three profiles, without LOOK_SHOTS | **EXIT 0: 384 passed, 408 skipped** (cases that belong to another profile), 0 failed, 0 flaky (24.5 min). No baseline picture moved (`git status` shows no changed PNG). |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | **EXIT 0: 54 passed, 3 skipped** (2.0 min) |
| `npx vitest run components/noted-mark.test.ts` | EXIT 0: 17 passed |

## Pictures (`pictures/`, each opened and looked at against `desktop-A-hover-note.png` and `desktop-P2-hover-note.png`)

| Picture | What it shows |
|---|---|
| `note-rack-locked-public-padlock-desktop.png` | the hover rack, `Shortboard 🔒 🌐`: a small `Locked` plate centred under the padlock, over the dims line |
| `note-rack-locked-public-globe-desktop.png` | the same card, the pointer on the globe: `In the Shop — anyone can see this board.` on two lines, centred under the globe, as sketch A drew it |
| `note-rack-hidden-desktop.png` | `Summer Board 6'2"` with the crossed eye: `Hidden from the Shop — only you see this.` centred under the eye |
| `note-rack-public-desktop.png` | `Cruiser 8'4" 🌐`: `In the Shop — anyone can see this board.` centred under its globe |
| `note-template-top-1280-desktop.png` | TEMPLATE at 1280, a locked public board: the plate under the top row's globe, right edge lined up with it, as sketch P2 drew it |
| `note-template-band-globe-1280-desktop.png` | the band's globe after `Shortboard 🔒`: the same words, right-aligned under it, lying over the top of the drawing's toolbar while the pointer rests (it takes no clicks); the name is underlined because the pointer is inside the rename button, as before |
| `note-template-band-padlock-1280-desktop.png` | the band's padlock: `Locked`, right-aligned under it |
| `note-template-top-820-desktop.png` | TEMPLATE at 820: the plate under the top row's globe, inside the window; the row exactly as without it |
| `note-template-top-1280-slate-desktop.png` | Slate, the dark theme: the plate on the dark panel with light words and a faint line, legible |
| `no-note-after-tap-iphone.png` | the iPhone's swipe rack after a tap on `Shortboard 🌐`'s globe: no note anywhere |

Against the sketch: the rack card's plate matches `desktop-A-hover-note.png` (centred, two lines, the faint line, a soft
shadow). The top row's matches `desktop-P2-hover-note.png` except that the sketch's plate reaches 10 dots past the
globe's right edge (`right: -10px`) and ours ends flush with it — `alignOffset` on `NotedMark` would match the sketch if
the founder wants it.

## Deviations from Plan

1. **pm15 makes no founder or premium stand-in.** The plan said board 15 would be shown "as the founder, `shopStandIn`
   and `brandStandIn` before `openRack`, as pm6 does". A premium shaper's rack offers a tick instead of `Make public…`,
   so the spec's `makePublic` for boards 1 and 16 would not work with those stand-ins. Board 15 shows the crossed eye on
   the rack without them (pm10 already proves it), so pm15 follows pm10's set-up. Same pictures.
2. **pm15's Slate picture turns the system dark in place, not on a fresh page.** A full reload drops the practice rack's
   open board (it came back as a new unsaved board with no mark), so the test switches `colorScheme` to dark on the open
   board and waits until the page's ground colour changes. The app follows the system through CSS, so this is the same
   Slate a fresh page draws.
3. **pm11 waits 600 ms before timing the band's globe**, past the group's 400 ms window, so the figure is a first note of
   its own. Its first run timed a hand-over from the top row's note (12.3 ms) instead.
4. **pm11 and pm12 also time the band's and the rack's first notes**, and pm11 adds an `expectInsideWindow` helper — the
   SUMMARY asks for those figures.
5. **The tracer's checkpoint was not returned.** This run is interactive, which would stop after Task 1 for a look at the
   slice; the orchestrator's brief said to run to Task 5. The tracer's verify was run again before Task 2
   (e3 and e3b passed, 166.9 ms) and the look is folded into Task 5.
6. **The unit suite needed two reruns and a long-limit check**, recorded above — another project's tests held the machine
   at a load of 35–66 for most of the gate.

## Still open

- **The founder's own Mac.** A headless browser never draws its own note, so the one place to confirm the browser's slow
  note is truly gone is a real computer: on his Mac (Safari and Chrome), rest the pointer for two seconds each on a rack
  card's globe and padlock, the globe beside Save, and the band's padlock and globe — one note, drawn by the app,
  straight away, never the browser's own beside it. Then a tap on a globe on his iPhone — nothing opens.
- **The words' ink**: full ink as the sketch drew it; the brief said muted. One class to flip.
- **The top row's plate is flush with the globe's right edge**; the sketch's reaches 10 dots past it.
- **The band's note lies over the top of the drawing's toolbar** while the pointer rests on the band's mark. It takes no
  clicks and goes the moment the pointer moves away.
- fah's "Still open: the hover note is the browser's own tooltip" is **closed by this task**.

## Threat model

T-nt3-01 (mitigate): the trigger is a span with no tab index, and the note takes no pointer; e3b and pm11 click the mark
and see exactly one Rename dialog, no note and no nesting warning. T-nt3-02 (mitigate): pm12 proves the turned board stays
turned through two notes and after the pointer leaves. T-nt3-04 (mitigate): `components/noted-mark.test.ts` fails on any
accent, warning, inverted or hex colour, or an arrow. No new endpoint, auth path, file access or schema change; nothing
reaches the server.

## Self-Check: PASSED

- The new files exist: `components/ui/tooltip.tsx`, `components/noted-mark.tsx`, `components/noted-mark.test.ts`.
- All three commits exist: `db80d63d`, `b0637a33`, `d89ebd62`.
- All 10 pictures are in `pictures/`, only this task's, and each one was opened and looked at.
- The only tracked change git still shows is the founder's own `marketing/README.md`, which this task left alone; his
  `marketing/email/` and `brand/inter/dtf-shirt/` were not staged. Nothing was pushed.
