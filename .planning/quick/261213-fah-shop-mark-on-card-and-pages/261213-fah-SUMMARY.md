---
phase: quick-261213-fah
plan: 01
subsystem: shop
tags: [shop, rack, caption, top-bar, tab-band, save, globe, eye-off, lucide, open-board, tooltip]
status: complete
requires:
  - phase: quick-261213-363
    provides: the founder's Unhide on the rack (handleUnhide) and its words
  - phase: 21-community-board-shop
    provides: rackShopState, the rack's Make public / tick (setModelPublic), the first save's public-or-private rule (D-02, D-03, D-20)
provides:
  - the Shop's mark on the rack card (globe or crossed eye after the name, padlock first), the Last touched line free of Shop words
  - the same mark beside Save in the computer's top row and the phone's compact bar, on the eight design screens only
  - the same mark at 12 dots after the name in the tab band, where the strip has 66 dots of room
  - the open board's Shop state in the design store, kept in the browser, set at open, at the first save (the server's answer) and by the rack
affects: [rack-caption, site-nav, phone-top-bar, board-name-tab, design-store, open-board, save-model]
actuals:
  tokens: 17600   # chars/4 over the realized diff (70,372 changed characters in 19 files)
  tasks: 4        # Task 5 is the orchestrator's look and the push
  commits: 4
tech-stack:
  added: []
  patterns:
    - "one pure rule (lib/shop/shop-mark.ts) decides which mark and which words; one component draws it everywhere"
    - "a mark inside the band's size container gives way at its own width (@max-[66px]:hidden), before the name does"
key-files:
  created:
    - lib/shop/shop-mark.ts
    - lib/shop/shop-mark.test.ts
    - components/shop/shop-mark.tsx
    - e2e/shop-mark-on-pages.spec.ts
  modified:
    - lib/shop/shop-copy.ts
    - lib/shop/shop-source.test.ts
    - lib/models/open-board.ts
    - lib/models/open-board.test.ts
    - app/design/actions.ts
    - components/design/design-store.tsx
    - components/design/design-store.test.ts
    - components/setup/setup-screen.tsx
    - components/setup/board-rack.tsx
    - components/setup/rack-caption.tsx
    - components/site-nav.tsx
    - components/design/phone-top-bar.tsx
    - components/design/board-name-tab.tsx
    - e2e/shop-make-public.spec.ts
    - e2e/shop-unhide.spec.ts
key-decisions:
  - "The 820 window: link gaps 6 → 4 below 1024, only while the mark draws (13 dots inside the window; a locked public board 10.3)"
  - "The phone's logo makes room (window − 229) only while the mark draws; Save keeps its 20 dots of clear air"
  - "The band's mark gives way at 66 dots of room, before the name; the top bar carries the reminder there"
  - "Design screens only: no page mark on /, /shop or the legal pages"
  - "The first save takes the server's word: saveModel's insert answers isPublic"
  - "Opening the open board again from the rack refreshes its Shop state; nothing polls the server"
  - "The note is the browser's own tooltip plus the screen-reader name; the mark is a picture, not a button"
  - "The band's rename button keeps its screen-reader name; the top bar's mark carries the words"
requirements-completed: [fah-R1, fah-R2, fah-R3, fah-R4, fah-R5, fah-R6]
duration: about 1 h 10 min
completed: 2026-12-13
---

# Quick 261213-fah: The Shop's mark on the rack card and the design pages — Summary

**A board in the Community Board Shop now shows a small muted globe — after its name on the Board Rack, beside Save on
every design screen, and after its name in the tab band — and a board the founder hid shows a crossed-out eye, as the
founder chose in sketch 025 ("P3 looks nice since the lock is at both also").**

## What a shaper sees

- **The rack card.** A public board's caption has a small muted globe right after its name; on a locked board it comes
  after the padlock. A board the founder hid has a crossed-out eye there. A private board has neither. The Last touched
  line no longer says ` · In the Shop` or ` · Hidden from the Shop`: it reads `Last touched Oct 4, 2026`, or
  `Last touched Oct 3, 2026 · Started from Fish` on a copy, and is no longer cut off on a computer. On a computer,
  resting the pointer on the mark shows its note; a screen reader reads the same words.
- **Beside Save.** With a saved public board open, every design screen (TEMPLATE, ROCKER, BOTTOM, RAILS, VOLUME, FINS,
  SUMMARY, 3D) shows a 16-dot muted globe just left of Saved — in the computer's top row and in the phone's compact bar,
  upright or sideways. A locked public board reads globe, then Unlock. A hidden board shows the crossed eye.
- **In the tab band.** The same mark, 12 dots like the band's padlock, stands after the board's name (and its padlock)
  wherever the strip has room for the name and the mark. Where it has room for the name alone (ROCKER on the Pixel's 412)
  or none (ROCKER on an upright iPhone, ROCKER at 820 on a computer), the name keeps its room and the top bar's mark
  carries the reminder.
- **Nothing else moves.** A private board, a board never saved, the home page, /shop and every other page show no mark,
  and their top bars draw exactly as before.

## The four notes, word for word (all in `SHOP_COPY.mark`)

| Key | Words | Where |
|---|---|---|
| `public` | `In the Shop — anyone can see this board.` | the rack card's globe |
| `hidden` | `Hidden from the Shop — only you see this.` | the rack card's crossed eye |
| `pagePublic` | `In the Shop — saving this board updates it there too.` | the design pages' globe (top bar and band) |
| `pageHidden` | `Hidden from the Shop — only you see this board.` | the design pages' crossed eye |

Retired: `SHOP_COPY.rack.captionInShop` and `SHOP_COPY.rack.captionHidden` (a test checks they are gone).
`captionStartedFrom` stays.

## The planner's eight choices, as built

1. **The 820 window.** The gaps between the eight screen links narrow from 6 to 4 dots below 1024 wide, and only while
   the mark draws. Measured by the browser test: at 820 the row ends **13.0 dots inside the window** (logo at its
   100.2-dot floor), a locked public board's row **10.3**; at 1024 the row ends 24.0 inside with the logo at **157.1**
   (175.4 without the mark). Without the mark the row is exactly as before (`site-nav-width.spec.ts` unchanged).
2. **The phone's logo makes room only while the mark draws** (window − 229 instead of − 201). Measured: iPhone (390)
   logo **161.0**, air before the mark **20.0**; at 375 and 360 the logo is **146.0** and **131.0**; a locked public
   board's air is **17.3** at 390, 375 and 360 (Unlock's floor is 8). The Pixel (412) keeps its full 175.4 logo with
   **27.6** dots of air (24.9 locked). Sideways (844 × 390 and 863 × 360) the logo is **175.4**, air 459.6 and 478.6.
3. **The band's mark gives way at 66 dots of room**, before the name (the strip's own size container — never the
   window's width, the pointer or the height).
4. **Design screens only** (`/design/…`).
5. **The first save takes the server's word:** `saveModel`'s insert answers `{ ok: true, id, isPublic }`; the browser
   never guesses.
6. **Opening the open board again from the rack** copies that row's Shop state into the editor; the lock is left as it
   is.
7. **The note is the browser's own tooltip** plus the screen-reader name; the mark is a picture, not a button.
8. **The band's screen-reader name is unchanged;** the top bar's mark carries the words for a screen reader.

## How the editor keeps the mark right

- Opening a board from the rack hands over its Shop state as the rack shows it — including a Make public pressed a
  moment before, before the server's redraw of the rack has landed.
- Make public…, a premium shaper's tick (both ways) and the founder's Unhide on the rack, once the server says yes,
  change the open board's mark at once if it is the board open in the editor.
- A board's first save shows the mark the server decided (public for a shaper without the premium mark, none for a
  premium shaper's private board).
- The board kept in this browser remembers its Shop state, so a reload brings the mark back. A board kept before this
  change, or one whose kept state can't be read, comes back private (no mark) and never loses the board.
- A different account signing in on the same browser, or the open board being deleted from the rack, drops the mark
  with the saved-board link.

## Task commits

1. **Task 1 (tracer): a public board shows a small globe beside Save on every design page** — `6f97e21e`
2. **Task 2: the Shop's mark stays right after a reload, a first save and a change on the rack** — `c7a9c8ff`
3. **Task 3: the Shop's mark on the rack card, after the name in the tab band and in the phone's bar** — `e907d3f6`
4. **Task 4 (test): a picture of a hidden board's crossed eye on TEMPLATE for the look** — `ce3aadf8`

The pictures and this SUMMARY are left uncommitted for the orchestrator's docs commit.

## The gate

Each command was run on its own, from the main checkout, at HEAD `ce3aadf8`.

| Command | Result |
|---|---|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors, 1 warning, already there before: an unused `_calls` in a file this change did not touch) |
| `npm test` | EXIT 1 under a machine load of about 24: 313 of 315 files passed, 16,397 tests passed, 2 skipped, and 2 failed on time alone. `brd-fit.test.ts` "finishes the Longboard well inside a second" took 1,030 ms against its 1,000 ms limit, and `finished-rail.test.ts` hit its 5 s test timeout. Neither file was touched here. |
| `npx vitest run lib/geometry/brd-fit.test.ts lib/geometry/finished-rail.test.ts` (those two, rerun alone once) | EXIT 0: 2 files, 193 tests passed |
| `PW_PORT=3137 npx playwright test` over the 15 specs (shop-mark-on-pages, shop-make-public, shop-unhide, phone-layout, phone-sideways-top-bar, board-lock, board-lock-screens, board-name-band, site-nav-width, phone-chrome, wordmark, open-board-reload, board-rack, board-rack-phone, desktop-baseline), without LOOK_SHOTS | EXIT 0: 402 passed, 426 skipped (cases that belong to another profile), 0 failed, 0 flaky (23.3 min). No baseline picture moved. |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | EXIT 0: 54 passed, 3 skipped (2.0 min) |

## Pictures (`pictures/`, each opened and looked at)

| Picture | What it shows |
|---|---|
| `template-public-1280-desktop.png` | TEMPLATE at 1280: the muted globe just left of `✓ Saved`, level with it; `Shortboard 🌐` at the band's right end; the logo whole |
| `rocker-public-1280-desktop.png` | ROCKER at 1280: the globe beside Saved; the band reads `Shortboard 🌐` after DATASHEET and GUIDE |
| `template-public-820-desktop.png` | TEMPLATE at 820: the row with the narrower link gaps, globe then `✓ Saved` inside the window; the band's `Shortboard 🌐` |
| `rocker-public-820-desktop.png` | ROCKER at 820: the band has no room for the name, so no name and no band mark; the top row's globe carries it |
| `template-locked-public-1280-desktop.png` | a locked public board: the top row reads globe, then `Unlock`; the band reads `Shortboard 🔒 🌐` |
| `template-locked-public-820-desktop.png` | the same at 820: home house gone as always below 1024, globe and Unlock fit inside the window |
| `template-hidden-desktop.png` | the founder's hidden board on TEMPLATE: the crossed eye beside Saved and after `Summer Board 6'2"` in the band |
| `rack-locked-public-desktop.png` | the hover rack: `Shortboard 🔒 🌐` then the ⋯; the Last touched line plain |
| `rack-globe-hover-desktop.png` | the pointer resting on that globe; headless Chromium draws neither the pointer nor the browser's own note, so it looks the same as the one before — the note's words are pinned by the tests |
| `rack-hidden-desktop.png` | `Summer Board 6'2"` with the crossed eye; `Last touched Oct 3, 2026` alone, uncut |
| `rack-copy-public-desktop.png` | `Cruiser 8'4" 🌐`; `Last touched Oct 3, 2026 · Started from Fish`, whole on one line |
| `rack-private-desktop.png` | `Fish`, private: no mark after the name |
| `rack-locked-public-iphone.png` | the swipe rack: `Shortboard 🔒 🌐`, the 44-dot ⋯ |
| `rack-hidden-iphone.png` | `Summer Board 6'2"` with the crossed eye |
| `rack-copy-public-iphone.png` | `Cruiser 8'4" 🌐`, `Last touched Oct 3, 2026 · Started from Fish` |
| `rack-private-iphone.png` | `Fish`, no mark |
| `template-public-phone-iphone.png` | the iPhone's bar: logo, globe, `✓ Saved`, |, ☰ — the logo whole at 161 dots; `Shortboard 🌐` in the band |
| `rocker-public-phone-iphone.png` | iPhone ROCKER: VIEWER · TOP · PLANING · DATA · GUIDE and no name or band mark; the bar's globe still there |
| `template-locked-public-phone-iphone.png` | iPhone, locked public: logo, globe, the 44-dot `Unlock`, ☰; the band `Shortboard 🔒 🌐` |
| `rocker-public-sideways-iphone.png` | iPhone sideways (844 × 390): the compact bar with the logo at full size, globe, Saved, ☰ over the desktop shell |
| `template-public-phone-android.png` | Pixel upright: logo at full size, globe, Saved; `Shortboard 🌐` in the band |
| `rocker-public-phone-android.png` | Pixel ROCKER: the band has room for the name alone (`Sh…`, as before this change) and no band mark; the bar's globe |
| `template-locked-public-phone-android.png` | Pixel, locked public: logo, globe, Unlock, ☰ |
| `rocker-public-sideways-android.png` | Pixel sideways (863 × 360): the compact bar, globe and Saved; the band `Sh…` with no mark |

Against the sketch: the rack card matches `desktop-A-1600.png` (padlock, then globe; eye-off; nothing; the copy's line
whole), the top row and band match `desktop-P3-1280.png` and `desktop-P2-1280-locked.png`, and the iPhone's bar matches
`phone-P2-template.png` to the dot (logo 161).

## Deviations from Plan

1. **[Rule 1 - Bug] The rack's own choice rides along when a board is opened — moved from Task 2 into Task 1.** The
   tracer's 820 test opened a board a moment after Make public, before the server's redraw of the rack had landed, and
   the board opened private (no mark). Task 2's `shop: shopOf(board.model)` in the rack's `openBoard` is what fixes it,
   so it went in with Task 1's commit (`6f97e21e`). No other change.
2. **pm7 on the iPhone could only pass after Task 3.** The plan put the kept-board case on the iPhone in Task 2, but the
   phone's bar gains its mark in Task 3. Task 2 was verified on the computer (pm7 and pm7b pass there); the iPhone case
   passes from Task 3 on.
3. **The browser case for ROCKER on a phone is split by phone.** On the Pixel (412 wide) ROCKER's strip has room for the
   name alone (it reads `Sh…`, as before this change), so the test checks there is no band *mark* on both phones and no
   band *name* only on the iPhone.
4. **The rack card's four states are walked 1 → 15 → 16 → 2** (the plan listed 1, 16, 15, 2): on the computer, a
   pointer moved from the turned board 16 straight onto board 15 does not turn it, because 15 sits in the shadow of 16's
   turn. The states proved are the same.
5. **The computer's `turnBoard` helper in the new spec lets go of focus and retries the hover** — a closing dialog hands
   focus back to the ⋯ button, and the rack turns the focused board.
6. **The pictures go further than asked:** ROCKER at 820, the Pixel's four, and a locked public board at 820.

## Still open

- **A stale mark (choice 6).** A board whose Shop state changes somewhere else — another tab, another device, the
  founder's Hide on /shop — keeps its old mark until it is opened again from the rack. Nothing polls the server.
- **A board kept before this change** comes back with no mark until it is opened again from the rack.
- **A signed-out visitor with a saved board kept open.** The real `Sign in` words are wider than the suite's account
  placeholder; the computer's row at 820 was measured with the 28-dot account circle (13.0 dots inside the window).
- **The hover note** is the browser's own tooltip, drawn outside the page: it shows only on a real computer, never in a
  headless picture. The founder should rest the pointer on a rack globe and a page globe on his Mac.
- **The Pixel's ROCKER band** reads `Sh…` at 412 dots, as it did before this change (D-21's box). Not touched here.

## Threat model

T-fah-02 (mitigate): public or private is still decided on the server from the session's premium mark alone; the answer
only reports it, no parameter was added, and `lib/db/ownership.test.ts` passes unchanged. No new network endpoint, auth
path or schema change.

## Self-Check: PASSED

- The new files exist: `lib/shop/shop-mark.ts`, `lib/shop/shop-mark.test.ts`, `components/shop/shop-mark.tsx` and `e2e/shop-mark-on-pages.spec.ts`.
- All four commits exist: `6f97e21e`, `c7a9c8ff`, `e907d3f6` and `ce3aadf8`.
- All 24 pictures are in `pictures/`, and each one was opened and looked at.
- The only change git still shows to a tracked file is the founder's `marketing/README.md`, which this task left alone. Nothing was pushed.
