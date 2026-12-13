---
quick_id: 261213-fah
slug: shop-mark-on-card-and-pages
date: 2026-12-13
type: quick
status: planned
phase: quick-261213-fah
plan: 01
wave: 1
depends_on: []
files_modified:
  - lib/shop/shop-copy.ts
  - lib/shop/shop-mark.ts
  - lib/shop/shop-mark.test.ts
  - lib/shop/shop-source.test.ts
  - components/shop/shop-mark.tsx
  - components/design/design-store.tsx
  - components/design/design-store.test.ts
  - components/setup/setup-screen.tsx
  - components/setup/board-rack.tsx
  - components/setup/rack-caption.tsx
  - components/site-nav.tsx
  - components/design/phone-top-bar.tsx
  - components/design/board-name-tab.tsx
  - lib/models/open-board.ts
  - lib/models/open-board.test.ts
  - app/design/actions.ts
  - e2e/shop-mark-on-pages.spec.ts
  - e2e/shop-make-public.spec.ts
  - e2e/shop-unhide.spec.ts
  - .planning/quick/261213-fah-shop-mark-on-card-and-pages/pictures/
  - .planning/quick/261213-fah-shop-mark-on-card-and-pages/261213-fah-SUMMARY.md
autonomous: false
requirements: [fah-R1, fah-R2, fah-R3, fah-R4, fah-R5, fah-R6]

estimate:
  tokens: 300000
  raw_tokens: 300000
  tasks: 5
  confidence: low
  # estimate-calibration: factor 1, 0 samples (min 3). Task 1 (about 95k): the words, the pure helper and its test, the
  # Shop state in the design store, the shared mark, the computer's top row and its 820 rule, the first browser cases.
  # Task 2 (about 70k): the keep in the browser, the first save's answer, the rack telling the open board, their tests.
  # Task 3 (about 65k): the rack card, the tab band, the phone's bar, the two Shop specs reworded, the phone cases.
  # Task 4 (about 65k): the gate on three profiles and the production build, the pictures read one by one, the SUMMARY.
  # Task 5 (about 5k): the orchestrator's look and the push. In the house's usual range for a five-task quick task.

must_haves:
  truths:
    - "fah-R1: On the Board Rack, a public board's caption shows a small muted globe right after its name (after the padlock when the board is locked too), a board the founder hid shows a crossed-out eye there, and a private board shows neither; the Last touched line no longer carries ` · In the Shop` or ` · Hidden from the Shop` (it keeps Last touched and ` · Started from …`); on a computer, resting the pointer on the mark shows `In the Shop — anyone can see this board.` or `Hidden from the Shop — only you see this.`, and a screen reader reads the same words"
    - "fah-R2: On every design screen, with a saved public board open, a 16-dot muted globe stands immediately left of Save — in the computer's top row and in the phone's compact bar — with the note `In the Shop — saving this board updates it there too.`; a hidden board shows the crossed-out eye with `Hidden from the Shop — only you see this board.`; a private board, a never-saved board, the home page and every page outside the eight design screens show no mark"
    - "fah-R3: In the tab band above the drawing, the same mark at 12 dots stands after the board's name and its padlock, with the page's note, wherever the strip has room for the name and the mark; where the strip has room only for the name (or none, as on ROCKER on an upright phone), the name keeps its whole room and the top bar's mark carries the reminder"
    - "fah-R4: The mark is right from the moment a board opens from the rack; it follows Make public, a premium shaper's tick and the founder's Unhide done on the rack while that board is open; a board's first save takes the server's own answer (public for a shaper without the premium mark, private with it); a reload brings it back with the board; when the board's Shop state is changed somewhere else (another tab, another device, the founder's Hide on /shop), it is put right the next time the board is opened from the rack"
    - "fah-R5: Nothing gets pushed off a screen: at 820 dots wide the computer's row fits with no sideways scroll (its link gaps narrow from 6 to 4 below 1024 only while the mark draws); the phone's bar keeps Save's 20 dots of clear air with the mark (17.3 with Unlock, above its 8-dot floor) by shrinking the logo only while the mark draws; the sideways phone's bar is unchanged; every page without a mark draws exactly as today"
    - "fah-R6: Every new word lives in SHOP_COPY and is pinned by a test; the two retired caption words are gone from the code; width, pointer and height are each read only for their own question; the orchestrator sees the pictures before anything is pushed"
  artifacts:
    - path: "lib/shop/shop-mark.ts"
      provides: "rackShopMark and pageShopMark — the one rule for which mark, if any, and which words, by the board's Shop state (pure, unit-tested)"
      contains: "pageShopMark"
    - path: "components/shop/shop-mark.tsx"
      provides: "ShopMark (the muted globe or crossed eye with its title and screen-reader name) and usePageShopMark (the design store plus the address, through pageShopMark)"
      contains: "usePageShopMark"
    - path: "components/design/design-store.tsx"
      provides: "shop — the open board's Shop state beside locked: set at open, at the first save from the server's answer, by setOpenBoardShop, kept in the browser, dropped with the saved-board link"
      contains: "setOpenBoardShop"
    - path: "lib/models/open-board.ts"
      provides: "the kept copy carries the Shop state; an older or unreadable one reads private"
      contains: "shop"
    - path: "app/design/actions.ts"
      provides: "saveModel's insert answer carries isPublic — the server's own decision"
      contains: "isPublic }"
    - path: "e2e/shop-mark-on-pages.spec.ts"
      provides: "the browser proof on desktop, iPhone and Android: the top row, the band, the phone bar, the 820 fit, Save's clear air, the open board following the rack, the keep, private and unsaved boards showing nothing, the rack card's four states"
      contains: "pagePublic"
  key_links:
    - from: "components/setup/setup-screen.tsx"
      to: "components/design/design-store.tsx"
      via: "applyModel(model.id, model.snapshot, model.locked, model.shop) — the row's Shop state at open"
      pattern: "model\\.locked, model\\.shop"
    - from: "components/setup/board-rack.tsx"
      to: "components/design/design-store.tsx"
      via: "setOpenBoardShop( after Make public, the tick or Unhide lands on the board that is open"
      pattern: "setOpenBoardShop\\("
    - from: "components/design/design-store.tsx"
      to: "app/design/actions.ts"
      via: "saveForFirstTime hands result.isPublic to markSaved"
      pattern: "result\\.isPublic"
    - from: "components/site-nav.tsx"
      to: "components/shop/shop-mark.tsx"
      via: "usePageShopMark() — the mark before SaveButton, and the narrower link gap below 1024 while it draws"
      pattern: "usePageShopMark\\(\\)"
    - from: "components/design/phone-top-bar.tsx"
      to: "components/shop/shop-mark.tsx"
      via: "usePageShopMark() — the mark before SaveButton, and the logo's 229-dot reservation while it draws"
      pattern: "usePageShopMark\\(\\)"
    - from: "components/setup/rack-caption.tsx"
      to: "lib/shop/shop-mark.ts"
      via: "rackShopMark(shop) after the padlock"
      pattern: "rackShopMark\\(shop\\)"
---

<objective>
Put the Shop's mark where a shaper looks, as the founder chose in sketch 025 on 2026-12-13 ("P3 looks nice since the lock
is at both also"):

1. **The rack card (variant A, words off).** A public board's caption gets lucide `Globe` right after its name — after
   the padlock when both — and a board the founder hid gets `EyeOff`; a private board gets nothing. The ` · In the Shop`
   and ` · Hidden from the Shop` words leave the Last touched line, which goes back to `Last touched … · Started from …`
   and stops being cut on a computer.
2. **The design pages (P3): the same mark wherever the padlock goes.** After the name in the tab band (12 dots, the
   band padlock's size) and just left of Save in the top bar (16 dots) — the computer's row and the phone's compact bar —
   as the founder's "little reminder that editing this board will edit what's in the shop too."

Purpose: a free shaper's saved boards join the Shop by default (D-02, D-22), so most boards a shaper edits are public; the
mark tells them so on the page where they edit, and frees the rack's caption line from words it kept cutting.

Output: the words in `SHOP_COPY`; one pure rule for the mark and its words; the open board's Shop state in the design
store, set at open, at the first save and by the rack, and kept in the browser; the mark on the rack card, in the band and
in both top bars; unit, source and browser proofs on three profiles plus the production build; pictures; the SUMMARY.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@AGENTS.md
@.planning/sketches/025-public-board-mark/README.md
@lib/shop/shop-copy.ts
@lib/shop/shop-source.test.ts
@lib/models/rack-models.ts
@lib/models/open-board.ts
@lib/models/open-board.test.ts
@lib/models/rack-stand-in.ts
@app/design/actions.ts
@components/design/design-store.tsx
@components/design/design-store.test.ts
@components/design/save-button.tsx
@components/design/board-name-tab.tsx
@components/design/board-name-copy.ts
@components/design/board-lock-copy.ts
@components/design/phone-top-bar.tsx
@components/site-nav.tsx
@components/viewer/tabbed-panel.tsx
@components/setup/setup-screen.tsx
@components/setup/board-rack.tsx
@components/setup/rack-caption.tsx
@components/setup/rack-card-menu.tsx
@components/setup/rack-source.test.ts
@e2e/shop-make-public.spec.ts
@e2e/shop-unhide.spec.ts
@e2e/board-lock.spec.ts
@e2e/phone-layout.spec.ts
@e2e/phone-sideways-top-bar.spec.ts
@e2e/site-nav-width.spec.ts
@e2e/open-board-reload.spec.ts
@e2e/helpers/practice-rack.ts
@e2e/helpers/shop.ts
@e2e/helpers/brand.ts
@e2e/helpers/open-board.ts

Look at these sketch pictures before Task 3 (all in `.planning/sketches/025-public-board-mark/pictures/`):
`desktop-A-1600.png`, `desktop-A-hover-note.png`, `phone-A.png`, `desktop-P3-1280.png`, `desktop-P2-1280-locked.png`,
`phone-P2-template.png`, `phone-P1-rocker.png`, `phone-P2-sideways.png`.

## Before anything: when and where

- Work on branch `premium-branding` in the main checkout, `/Users/kontoes/Code/shaper`. Never `cd` anywhere: use absolute
  paths and `git -C /Users/kontoes/Code/shaper`. Never read, print or name any environment file.
- Stage files by explicit path only. **Never stage `marketing/README.md`, `marketing/email/` or `brand/inter/dtf-shirt/`**
  (the founder's own work in progress). Commit each of Tasks 1, 2 and 3 on its own as `feat(quick-261213-fah): …`, and
  any test-only change in Task 4 as `test(quick-261213-fah): …`. Every subject in plain English about the shaper and
  the screen, for example `feat(quick-261213-fah): a public board shows a small globe beside Save on every design page`.
  Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Leave the pictures and the
  SUMMARY uncommitted — the orchestrator makes the docs commit. Nobody but the orchestrator pushes.
- Browser tests run with `PW_PORT=3137`; the production suite with `PW_PROD_PORT=3138`. Never use 3000, 3005, 3100, 3107
  or 3481 (3481 belongs to another project — never stop it, or anything else you did not start). If the suite's dev
  server will not start because another `next dev` already holds this checkout, stop and report to the orchestrator.
- Run `npx next typegen` once before the first `npx tsc --noEmit`.
- AGENTS.md: no new Next.js API is used here (`usePathname` is already used by `site-nav.tsx` and `phone-top-bar.tsx`).
  If anything Next-specific beyond that turns up, read its guide under `node_modules/next/dist/docs/` first.
- No database migration: `is_public` and `hidden_at` already exist on every row. Nothing in production's schema changes.

## Facts read from the code (2026-12-13, HEAD a2981bbb)

- `rackShopState(row)` (`lib/models/rack-models.ts`) gives `RackShopState` = `"private" | "public" | "hidden"`, hidden
  winning over public; every `RackModel` carries `shop`. The rack shows `shopOf(model)` — the choice just made, else the
  row's own (`board-rack.tsx`).
- The store's `locked` is the pattern to copy: in `DesignState` with a doc comment, default false, set by `applyModel`'s
  third argument (`setup-screen.tsx` calls it twice: `handleSelectModel` and `handleConfirm`), changed by
  `setOpenBoardLocked` (bookkeeping: no `noteEdit`, no `startedFrom`, no `dirty`), kept in the browser's copy
  (`openBoardCopyJson` / `parseOpenBoardCopy` in `lib/models/open-board.ts`, written by the effect near the end of
  `DesignProvider`, read back once by the restore microtask), and dropped by the owner effect when a different account
  signs in. `design-store.test.ts` is a source-reading test: its "no handler that sets state skips startedFrom" and "the
  bookkeeping handlers never mark the board dirty" cases name the bookkeeping handlers in two lists.
- `handleSelectModel` returns early for the board that is already open (`model.id === modelId` → just go to the
  editor, no `applyModel`). The rack's `openBoard` passes `{ ...board.model, locked: chosenLocks… }`.
- The rack's three Shop actions — `handleTogglePublic` (premium tick, both ways), `handleMakePublicConfirm` (the free
  shaper's one-way confirm) and `handleUnhide` (the founder) — set `chooseShop` for the caption but never tell the store.
  `openId.current` is the board open in the editor, read after an await (the lock's handler uses it the same way).
- A first save decides public or private on the server alone: `isPublic = !isPremiumClaims(sessionClaims)` in
  `saveModel`'s insert branch (D-02, D-03, D-20), which answers `{ ok: true, id: row.id }` today. The browser does not
  know the answer.
- The kept copy is trusted with its saved-board link only together with an owner id. In the browser suite Clerk never
  loads (fake key), so a board opened from the practice rack has no owner and comes back UNSAVED after a reload. A copy
  primed into storage with an owner id comes back saved, because the owner rule keeps the link while the account is not
  known yet (`reconcileOpenBoardOwner`).
- The band's name button (`board-name-tab.tsx`) holds the padlock as `role="img"` with `title` and `aria-label`, but the
  button's own `aria-label` is what a screen reader reads, and Playwright treats a button's children as presentational:
  `getByRole("img")` cannot find a picture inside the band. Find it by a data attribute instead.
- The band sits in the strip's trailing slot (`tabbed-panel.tsx`), a size container whose inner box is hidden under 50
  dots of room (`@max-[50px]:hidden`: the 6-dot gap and a 44-dot name box, Phase 18 D-21). The padlock already lives in
  that budget.
- Both top bars are always in the page; CSS decides which paints, so a test must filter to the visible one. Save draws
  on `/` and every other page too.
- The browser suite's account control is a 28-dot placeholder (Clerk never loads), the same size as a signed-in
  shaper's avatar on a computer.

## Measured at planning time (the real app on a dev server, headless Chromium, a practice-rack board open)

The planner opened a saved board from `/test-rack?boards=16` and put a 16-dot globe into the live top bar just left of
Save. Desktop Chrome with a mouse; iPhone 14 profile for the bar:

| Computer row | Today (Saved face) | + mark, gaps as today | + mark, link gaps 4 below 1024 |
|---|---|---|---|
| 820 | logo 100.2 (its floor); cluster 9 dots inside the window (15 into the 24-dot side margin) | **runs 13 past the window: the page scrolls sideways** | logo 100.2; cluster 13 dots inside the window |
| 820, a locked board (Unlock 82.7) | — | **runs 15.7 past the window** | 10.3 dots inside the window |
| 863 | logo 128.1 | logo 106.1 | logo 132.1 |
| 910 | logo 175.1 | logo 153.1 | logo 175.4 |
| 1024 (gaps 12, unchanged) | logo 175.4 | logo 157.1, fits | — |
| 1280 (gaps 20, unchanged) | cluster 854.9 | cluster 890.9, logo 175.4, fits | — |

| Phone bar (cluster gap 12) | Today | + mark, logo reserve 201 | + mark, logo reserve 229 |
|---|---|---|---|
| 390 | logo 175.4, air 33.6 | air 5.6 | logo 161.0, air 20.0 |
| 375 | logo 174.0, air 20.0 | air 0 | logo 146.0, air 20.0 |
| 360 | logo 159.0, air 20.0 | air 0 | logo 131.0, air 20.0 |
| 844 × 390 (sideways) | logo 175.4 | logo 175.4, air 459.6 | logo 175.4, air 459.6 |
| 360 / 375 / 390, locked (Unlock) | — | — | logo 131.0 / 146.0 / 161.0, air 17.3 at each |

"Air" is the logo's right edge to the first thing in the cluster (the mark, when drawn). The sketch's figures (161.0,
146.0, 131.0, 17.3) match the real bar exactly.

## Planner's choices (each shown to the founder at the look, each easy to change)

1. **The 820 window: the sketch's first fix — link gaps from 6 to 4 below 1024 — and only while the mark draws.** The
   second fix (the top-row mark from 1024 up only, the band carrying it below) was measured out: from 820 to about 900
   ROCKER and RAILS draw no name in the band, and SUMMARY has no band at all, so a shaper there would see no mark
   anywhere. With gaps of 4 the row with the mark sits 13 dots inside the window at 820 — 4 dots roomier than today's
   saved board without it (9) — and a locked public board 10.3. Without a mark (home, a private or unsaved board) the
   row is exactly today's, so `site-nav-width.spec.ts` and every baseline stand as they are. From 1024 up nothing
   changes but the logo giving 18 dots at 1024.
2. **The phone's logo makes room only while the mark draws**: its width rule is `window − 229` with the mark and
   `window − 201` (today's) without, so the home page, a private board and an unsaved board keep today's logo to the dot
   and Save keeps its 20 dots of clear air either way.
3. **The band's mark gives way before the name does.** It draws only when the strip's slot has 66 dots of room — the
   name's 50 plus the mark's 16 (12 and a 4-dot gap) — so where the slot fits the name alone, the name keeps its whole
   44-dot box (D-21's "never a stub") and the top bar carries the reminder. This is a question about the room left on
   that one strip, the same rule the name already follows — not the window's width, the pointer or the height.
4. **Design screens only.** The page mark draws on the eight `/design/…` screens and nowhere else: its note is about
   editing this board, and on `/`, `/shop` or the legal pages it would read as a stray globe next to Save.
5. **The first save takes the server's word.** `saveModel`'s insert answer gains `isPublic`; the browser never guesses
   from `useBrand().premium`, which is a page hint, not the session's mark.
6. **Opening the open board again refreshes its mark.** Pressing Open This Board on the board that is already open
   copies that row's Shop state into the store (the lock is left as it is today). A state changed somewhere else — in
   another tab, on another device, or by the founder's Hide on `/shop` — is stale until then; nothing polls the server
   for it. A board kept in this browser before this change comes back with no state and shows no mark until it is
   opened again from the rack.
7. **The note is the browser's own tooltip**, the padlock's way (`title` plus the screen-reader name). A phone has no
   hover, so there the mark is a picture with a screen-reader name; it is not a button and opens nothing (the sketch drew
   no popover). A native tooltip is drawn outside the page and never appears in a headless screenshot, so the hover
   picture shows the pointer resting on the mark and the SUMMARY quotes the note the browser shows.
8. **The band's screen-reader name is unchanged.** The band is a rename button whose own label a screen reader reads;
   the top bar's mark beside Save, on every design screen at every width, carries the words for a screen reader.

## The words (the founder's from sketch 025; all in `lib/shop/shop-copy.ts`)

| Key | Words | Where |
|-----|-------|-------|
| `SHOP_COPY.mark.public` | `In the Shop — anyone can see this board.` | The rack card's globe: hover note and screen-reader name |
| `SHOP_COPY.mark.hidden` | `Hidden from the Shop — only you see this.` | The rack card's crossed eye |
| `SHOP_COPY.mark.pagePublic` | `In the Shop — saving this board updates it there too.` | The design pages' globe (top bar and band) |
| `SHOP_COPY.mark.pageHidden` | `Hidden from the Shop — only you see this board.` | The design pages' crossed eye |

Retired: `SHOP_COPY.rack.captionInShop` and `SHOP_COPY.rack.captionHidden` (Task 3). `captionStartedFrom` stays.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: A board made public on the rack shows its globe beside Save on the computer's design pages</name>
  <files>lib/shop/shop-copy.ts, lib/shop/shop-mark.ts, lib/shop/shop-mark.test.ts, lib/shop/shop-source.test.ts, components/shop/shop-mark.tsx, components/design/design-store.tsx, components/design/design-store.test.ts, components/setup/setup-screen.tsx, components/site-nav.tsx, e2e/shop-mark-on-pages.spec.ts</files>
  <behavior>
    - `rackShopMark("public")` is `{ state: "public", icon: "globe", note: SHOP_COPY.mark.public }`; `rackShopMark("hidden")` is `{ state: "hidden", icon: "eye-off", note: SHOP_COPY.mark.hidden }`; `rackShopMark("private")` is null.
    - `pageShopMark({ modelId, shop, pathname })`: on `/design/outline`, `/design/rocker` and `/design/summary` with a model id, public gives the globe with `SHOP_COPY.mark.pagePublic` and hidden the crossed eye with `SHOP_COPY.mark.pageHidden`; private gives null; a null model id gives null whatever the state; `/`, `/shop`, `/privacy`, `/design` (no trailing screen) and a null pathname give null.
    - The four words read exactly as in the words table (pinned in `shop-source.test.ts`'s 9b block).
    - Store, source (`design-store.test.ts`): `shop` is in neither `designSnapshotFields` nor `historySnapshot`; `setOpenBoardShop` never marks the board dirty and never calls `startedFrom(`; `applyModel` writes `shop` from its fourth argument.
    - Browser, desktop: a board made public with Make public… and opened from the rack shows, in the computer's top row on TEMPLATE, ROCKER and SUMMARY, an image named `SHOP_COPY.mark.pagePublic` with that `title`, ending left of the Saved face; on `/` the row has none; a private board and a never-saved board show none; at 820 the row with the mark does not scroll sideways and its cluster ends inside the window.
  </behavior>
  <action>
1. **The words.** Add a `mark` group to `SHOP_COPY` in `lib/shop/shop-copy.ts`, after `rack`, holding the four keys of
   the words table exactly as written, each with a one-line doc comment saying where it shows (sketch 025, the founder's
   choice of 2026-12-13). Leave `rack.captionInShop` and `rack.captionHidden` in place for now (Task 3 retires them, so
   this task's rack still compiles). Pin the four words in `lib/shop/shop-source.test.ts`'s "9b" block.

2. **The rule, pure (`lib/shop/shop-mark.ts`, no React, no browser).** Export `ShopMarkIcon = "globe" | "eye-off"`,
   `ShopMarkFace = { state: "public" | "hidden"; icon: ShopMarkIcon; note: string }`, `rackShopMark(shop: RackShopState)`
   and `pageShopMark({ modelId, shop, pathname })` returning `ShopMarkFace | null` as the behaviour list says. The design
   screens are the addresses that start with `/design/` (doc comment: the reminder is about editing this board, so the
   home page, the Shop and every other page get none — planner's choice 4). Import the state's type from
   `lib/models/rack-models.ts` (type-only). Write `lib/shop/shop-mark.test.ts` covering every case in the behaviour list.

3. **The open board's Shop state in the store (`components/design/design-store.tsx`), the `locked` way.** Import the
   type. `DesignState` gains `shop: RackShopState` with a doc comment beside `locked`'s: where the open saved board stands
   with the Community Board Shop (quick 261213-fah, sketch 025) — read from its row when opened, given by the server at a
   board's first save, changed by the rack's Make public, tick and Unhide on the open board, put right when the open
   board is opened again from the rack; session bookkeeping like `modelId`, in neither `designSnapshotFields` nor the undo
   history; display only, never sent anywhere. `DEFAULT_DESIGN_STATE.shop` is `"private"`. `applyModel` takes a fourth
   argument `shop: RackShopState` and writes it beside `locked` (update the interface line and its doc). Add
   `setOpenBoardShop(next)` beside `setOpenBoardLocked`: one `setState((prev) => ({ ...prev, shop: next }))`, no
   `noteEdit`, no `startedFrom`, no `dirty`, with a comment that it is bookkeeping after the server stored the change.
   Expose `shop: state.shop` and `setOpenBoardShop` on the context value and the `DesignContextValue` interface (a value
   and an action — `components/guide/guide-source.test.ts` reads that interface's shape). In `design-store.test.ts` add
   `setOpenBoardShop` to the startedFrom exemption set and to "the bookkeeping handlers never mark the board dirty", and
   add a `describe` for the Shop state with the source checks of the behaviour list.

4. **At open.** In `components/setup/setup-screen.tsx` both `applyModel` calls pass the model's `shop` as the fourth
   argument (`model.shop`, `pending.model.shop`).

5. **The mark, drawn (`components/shop/shop-mark.tsx`, a client file).** `ShopMark({ face, iconClassName, className })`
   renders nothing for a null face; otherwise a `span` with `role="img"`, `aria-label` and `title` both `face.note`,
   `data-shop-mark={face.state}`, classes `flex shrink-0 items-center text-surf-ink-muted` plus `className`, holding
   lucide `GlobeIcon` or `EyeOffIcon` with `aria-hidden` and `iconClassName`. Muted ink, never the accent or the
   warning colour — the mark is information, like the padlock. Also export `usePageShopMark()`: reads `modelId` and
   `shop` from `useDesign()` and the address from `usePathname()`, and returns `pageShopMark(...)`. File header in
   plain English: what the mark tells a shaper and where it draws.

6. **The computer's top row (`components/site-nav.tsx`).** Call `usePageShopMark()` once in `SiteNav`. Draw
   `<ShopMark face={…} iconClassName="size-4" />` immediately before `<SaveButton />`, after the second divider. The
   cluster's gap below 1024 becomes 4 dots while the mark draws and stays 6 otherwise: keep both full class strings
   literal in the source (`gap-1 lg:gap-3 xl:gap-5` and `gap-1.5 lg:gap-3 xl:gap-5`) so Tailwind sees them, chosen by
   whether the face is null (planner's choice 1). Extend the comment over the cluster with the measured numbers from the
   table above (820: 13 dots inside the window with the mark at 4, 13 past it at 6; a locked board 10.3; 1024 logo
   157.1; 1280 nothing gives) and why the gap narrows only while the mark draws. Width alone picks this gap, as it
   always has; nothing here reads the pointer or the height.

7. **The first browser cases.** Create `e2e/shop-mark-on-pages.spec.ts`. Header in plain English: what it proves, that
   every board lives on the practice rack in the dev server's memory for this test's own session, and that the suite
   runs signed out (so a first save cannot be shown here — the source tests hold it). Helpers in the shape of
   `e2e/shop-make-public.spec.ts`'s (copy, do not share): quiet the banner and the toolbar tip, `hideDevBadge`,
   `freshPracticeRack`, a sixteen-board rack (`RACK_STAND_IN_ROUTE?boards=16`, `standInRackRows(16)`), `openMenu`,
   `makePublic(page, name)` (⋯ → `SHOP_COPY.rack.makePublicDots` → the confirm's `SHOP_COPY.rack.confirmAction`, waiting
   for the dialog to close with the 90-second server timeout), `openFromCaption(page, name)` (the caption's
   `RACK_COPY.open`, then the editor's address), and `topRowMark(page, words)` =
   `page.locator("nav:not([aria-label])").getByRole("img", { name: words })`. Desktop-only cases (skip the phones with a
   reason): pm1 — Make public on board 1, open it: the top-row mark is visible with `title` `SHOP_COPY.mark.pagePublic`,
   its right edge left of the visible `Saved` face's left edge; still there after the TEMPLATE → ROCKER → SUMMARY links;
   gone after the logo's link home. pm2 — board 1 opened without making it public shows no visible `[data-shop-mark]`;
   neither does a fresh `/design/outline` with no board opened. pm3 — the public board at 820 × 800 and at 1024 × 768:
   the mark visible, `document.scrollingElement.scrollWidth` equals the window width, and the cluster's right edge sits
   inside the window (assert at least 8 dots inside at 820; log the figure).
  </action>
  <verify>
    <automated>npx next typegen && npx tsc --noEmit && npx vitest run lib/shop/shop-mark.test.ts lib/shop/shop-source.test.ts components/design/design-store.test.ts components/guide/guide-source.test.ts && PW_PORT=3137 npx playwright test e2e/shop-mark-on-pages.spec.ts --project=desktop</automated>
  </verify>
  <done>On a computer, a board made public on the rack and opened shows a small muted globe just left of Saved on every design screen, with its note; the home page, a private board and an unsaved board show none; the 820 row still fits; the rule and the words are pinned by tests; one commit.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: The mark stays right — after a reload, after a first save, and when the rack changes the open board</name>
  <files>lib/models/open-board.ts, lib/models/open-board.test.ts, app/design/actions.ts, components/design/design-store.tsx, components/design/design-store.test.ts, components/setup/board-rack.tsx, components/setup/setup-screen.tsx, e2e/shop-mark-on-pages.spec.ts</files>
  <behavior>
    - The keep (`open-board.test.ts`): a copy written with `shop: "public"` and with `"hidden"` reads back the same; a copy with no `shop` key (written before this change) reads `"private"` and still brings the board back; a `shop` that is none of the three (`"famous"`, `3`) reads `"private"` and still brings the board back — never "no copy"; a copy whose saved-board link is not trusted (no owner) reads `"private"`.
    - Source (`design-store.test.ts`): the copy's write carries `shop: state.shop` and lists `state.shop` among its effect's dependencies; the restore writes `shop: copy.shop`; the owner effect's drop writes `shop: "private"` beside `locked: false`; `setModelId` writes `"private"` when the id goes null; `saveForFirstTime` hands `result.isPublic` to `markSaved`, whose body writes `shop`; `app/design/actions.ts`'s insert branch answers `isPublic`.
    - Browser, desktop: board 1 open and private (no mark), then Make public on the rack for that same board, then the TEMPLATE link — the globe is there without opening it again. With the premium stand-in, the tick on the open board brings the globe; the tick again takes it away. As the founder (premium + founder stand-ins), board 15 opened shows the crossed eye named `SHOP_COPY.mark.pageHidden` in the top row; Unhide on the rack, then TEMPLATE, shows the globe.
    - Browser, desktop and iPhone: a copy primed into the browser before the first load (a stand-in board's fields, `modelId: "stand-in-01"`, an owner id, `shop: "public"`) opens TEMPLATE with the globe in the visible top bar; the same copy without `shop` opens with no mark.
  </behavior>
  <action>
1. **The keep (`lib/models/open-board.ts`).** `OpenBoardBookkeeping` gains an optional `shop?: RackShopState` (type-only
   import) and `OpenBoardCopy` a required `shop`. The envelope schema reads `shop` as one of the three states, optional,
   with zod's `.catch(undefined)` so an unreadable value never costs the shaper their board (planner's choice 6: an older
   copy, or one the reader does not recognise, reads private). `openBoardCopyJson` writes `shop` (private when absent);
   `parseOpenBoardCopy` returns the stored state for a trusted copy and `"private"` for an untrusted one (the Shop state
   belongs to the saved board, like the lock). The copy's version number does not change. Update the header's "four
   things" sentence and the bookkeeping doc. Add the behaviour list's cases to `lib/models/open-board.test.ts`.

2. **The store follows (`components/design/design-store.tsx`).** The copy-writing effect passes `shop: state.shop` and
   lists `state.shop` in its dependencies; the restore microtask sets `shop: copy.shop`; the owner effect's drop sets
   `shop: "private"` written after `modelId: null, locked: false` (the existing pin reads those two side by side);
   `setModelId` sets `shop: "private"` when the new id is null (a deleted open
   board has no Shop state). `markSaved` takes a third argument `shop` and writes it (interface and doc too), and
   `saveForFirstTime` calls it with `result.isPublic === true ? "public" : "private"` (planner's choice 5). Add the
   behaviour list's source checks to `design-store.test.ts`.

3. **The server's answer (`app/design/actions.ts`).** `SaveModelResult`'s success shape gains `isPublic?: boolean`, with
   its doc saying it is present on a first save only: whether the new board joined the Shop, decided here from the
   session's premium mark (D-02, D-03, D-20) so the editor can show it. The insert branch returns
   `{ ok: true, id: row.id, isPublic }`; the update branch is unchanged. No parameter changes, so
   `lib/db/ownership.test.ts`'s pins hold as they are.

4. **The rack tells the open board (`components/setup/board-rack.tsx`).** Take `setOpenBoardShop` from `useDesign()`.
   After the server says yes — and only then, as the lock does — when `model.id === openId.current`: in
   `handleTogglePublic` call `setOpenBoardShop(next ? "public" : "private")`; in `handleMakePublicConfirm` and
   `handleUnhide`, `setOpenBoardShop("public")`. `openBoard` hands the setup screen
   `{ ...board.model, locked: …as today…, shop: shopOf(board.model) }`, so a choice made a moment ago wins over the row.
   Update the three handlers' doc comments in a sentence each.

5. **Opening the open board again (`components/setup/setup-screen.tsx`).** In `handleSelectModel`'s already-open branch,
   call `setOpenBoardShop(model.shop)` before going to the editor, with a comment: the rack's row is the server's latest
   word, so a mark gone stale elsewhere is put right here; the lock is left as it is today (planner's choice 6).

6. **Browser cases** in `e2e/shop-mark-on-pages.spec.ts` (pm4 to pm7, as the behaviour list says). Use
   `brandStandIn(page, "wide")` for the premium tick and add `shopStandIn(page, "founder")` for the Unhide, as
   `e2e/shop-unhide.spec.ts` does; reach the rack again with the logo's home link or `page.goBack()` (the store lives on
   across client-side moves). For pm7 build the copy with `openBoardCopyJson` from a stand-in row's own fields (read the
   design out of `standInRackRows(16)[0].snapshot` with `parseSnapshot`, or the preset fields as
   `e2e/open-board-reload.spec.ts` does) and put it in storage with an init script before the first `goto`, as that
   spec's `keepInBrowser` does; use an owner id with no `user_` in it. Run pm7 on desktop and the iPhone; the others on
   desktop.
  </action>
  <verify>
    <automated>npx tsc --noEmit && npx vitest run lib/models/open-board.test.ts components/design/design-store.test.ts lib/db/ownership.test.ts components/setup/rack-source.test.ts && PW_PORT=3137 npx playwright test e2e/shop-mark-on-pages.spec.ts e2e/open-board-reload.spec.ts --project=desktop --project=iphone</automated>
  </verify>
  <done>The mark is right after Make public, the tick or Unhide on the open board, comes back with the board after a reload, follows the server's answer at a first save, and an old or odd kept copy reads private without losing the board; one commit.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: The mark on the rack card, in the tab band and in the phone's bar</name>
  <files>components/setup/rack-caption.tsx, lib/shop/shop-copy.ts, lib/shop/shop-source.test.ts, components/design/board-name-tab.tsx, components/design/phone-top-bar.tsx, e2e/shop-make-public.spec.ts, e2e/shop-unhide.spec.ts, e2e/shop-mark-on-pages.spec.ts</files>
  <behavior>
    - The rack card, every profile: after Make public, board 1's caption holds an image named `SHOP_COPY.mark.public` with that `title`, and its Last touched line reads exactly `RACK_COPY.lastTouched(…)`; board 15's caption holds an image named `SHOP_COPY.mark.hidden` and its line reads Last touched alone; a private board's caption holds no `[data-shop-mark]`; the copy's line still reads Last touched plus `captionStartedFrom("Fish")`, with the same `title`; a locked public board shows the padlock first, then the globe.
    - The words: `SHOP_COPY.rack` no longer has the two retired keys (a key check in `shop-source.test.ts`), and `captionStartedFrom` still reads ` · Started from Fish`.
    - The band, desktop: on TEMPLATE with a public board open, `[data-board-name-band] [data-shop-mark="public"]` is visible, 12 dots tall (±0.5), `title` `SHOP_COPY.mark.pagePublic`, left edge right of the name's text; with the board also locked it stands after the padlock.
    - The phone bar, iPhone and Android: on TEMPLATE with a public board open, the visible banner holds an image named `SHOP_COPY.mark.pagePublic` between the logo and Saved; the logo's right edge to the mark's left edge is at least 20 dots, measured with Save's face held at its 80-dot minimum as `phone-layout.spec.ts` does; on ROCKER the band draws no name and no mark, and the banner's mark is still there; a locked public board shows the mark then Unlock, air at least 8 (log it: 17.3 expected); sideways (iPhone 844 × 390, Android 863 × 360) the compact bar holds the mark and the logo is 175.4 wide (±0.5).
  </behavior>
  <action>
1. **The rack card, variant A with the words off (`components/setup/rack-caption.tsx`).** `captionLine` drops the Shop
   words: it becomes Last touched plus ` · Started from {name}` when there is one, and the line's `title` stays the whole
   line. After the padlock, for a saved board, draw `<ShopMark face={rackShopMark(shop)} iconClassName="size-4" />` —
   order padlock, then the Shop mark (the sketch: the padlock keeps the place a shaper already finds it; the Shop mark
   sits next to the ⋯ menu where it is switched on and off, and it is the menu's own `In the Shop` globe). Muted ink, as
   the padlock (`rack-source.test.ts` pins the warning ink to the two error lines; keep it so). Rewrite the header's
   Phase 21 paragraph: the mark after the name carries the Shop state (sketch 025, the founder, 2026-12-13); the line
   keeps Last touched and Started from; the caption still never grows a line.

2. **Retire the two caption words (`lib/shop/shop-copy.ts`).** Remove `rack.captionInShop` and `rack.captionHidden`.
   In `lib/shop/shop-source.test.ts` replace their two pins with a check that `SHOP_COPY.rack` holds neither key name
   (`Object.keys`), keeping the `captionStartedFrom` pin. `npx tsc --noEmit` then names any reader left over.

3. **The two Shop specs.** In `e2e/shop-make-public.spec.ts` (mp1, mp2, mp3, mp4, mp5) and `e2e/shop-unhide.spec.ts`
   (u1, n3, n4, f1) every caption-line assertion that expected the retired words now expects Last touched alone AND the
   caption's image: `captionFor(page, name).getByRole("img", { name: SHOP_COPY.mark.public })` (or `.hidden`) visible
   with that `title`; where a board goes back to private (mp3's second tick, f1's failed Unhide) assert the right image
   or none. Update each spec's header sentence that describes the caption. Test names may keep their wording where it
   still reads true; fix any that no longer do.

4. **The band (`components/design/board-name-tab.tsx`).** Call `usePageShopMark()`; after the padlock inside the button,
   draw `<ShopMark face={…} iconClassName="size-3" className="@max-[66px]:hidden" />` — 12 dots, the band padlock's
   size, so it is never taller than the name (planner's choice 3: the strip's slot is the size container, so the mark
   gives way at 66 dots of room and the name keeps D-21's whole box). Its `title` shows the page's note on a computer.
   The button's `aria-label` is unchanged (planner's choice 8). Add a sentence to the header saying so.

5. **The phone's bar (`components/design/phone-top-bar.tsx`).** Call `usePageShopMark()`. Draw
   `<ShopMark face={…} iconClassName="size-4" />` first in the right-hand cluster, before `<SaveButton />`. Hoist a
   second literal class constant beside `WORDMARK_CLASS` for the logo while the mark draws:
   `block w-[min(10.9625rem,100vw_-_14.3125rem)] min-w-[5.37rem] text-surf-ink` (229 = today's 201 plus the mark's 16
   and the cluster's 12-dot gap), and pick between the two by whether the face is null — both branches of the logo (the
   home page's plain picture and the link) use the one chosen, so they still cannot drift. Extend the constant's comment
   with the measured figures (logo 161.0 / 146.0 / 131.0 at 390 / 375 / 360, air 20.0; with Unlock 17.3; sideways
   175.4 unchanged) and planner's choice 2. Width alone sizes the logo here; the short-screen rule that shows this bar
   is untouched.

6. **Browser cases** in `e2e/shop-mark-on-pages.spec.ts`: pm8 (the band, desktop) and pm9 (the phone bar on iPhone and
   Android, ROCKER, locked, sideways) as the behaviour list says; for sideways set the viewport on the phone projects
   the way `e2e/phone-sideways-top-bar.spec.ts` does. pm10 (desktop and iPhone): the rack card's four states on one
   sixteen-board rack — board 1 locked then made public (padlock, then globe), board 16 made public (globe; line Last
   touched · Started from Fish), board 15 (crossed eye), board 2 (nothing) — turning each board as
   `shop-make-public.spec.ts` does.
  </action>
  <verify>
    <automated>npx tsc --noEmit && npm run lint && npx vitest run lib/shop/shop-source.test.ts components/setup/rack-source.test.ts components/design/board-name-tab.test.ts && PW_PORT=3137 npx playwright test e2e/shop-mark-on-pages.spec.ts e2e/shop-make-public.spec.ts e2e/shop-unhide.spec.ts</automated>
  </verify>
  <done>The rack card shows the globe or the crossed eye after the name with its note and a Last touched line free of Shop words; the band shows the 12-dot mark after the name where there is room; the phone's bar shows the mark before Save with Save's clear air kept; the two Shop specs read the new card on all three profiles; one commit.</done>
</task>

<task type="auto">
  <name>Task 4: Proof — the gate on three profiles and the production build, the pictures, the SUMMARY</name>
  <files>e2e/shop-mark-on-pages.spec.ts, .planning/quick/261213-fah-shop-mark-on-card-and-pages/pictures/, .planning/quick/261213-fah-shop-mark-on-card-and-pages/261213-fah-SUMMARY.md</files>
  <action>
1. **Pictures.** Add a `look(page, name)` helper to `e2e/shop-mark-on-pages.spec.ts` in the shape of
   `e2e/shop-unhide.spec.ts`'s (writes only when `LOOK_SHOTS` is set, two animation frames first), and call it at the
   moments below. Run the spec with
   `LOOK_SHOTS=/Users/kontoes/Code/shaper/.planning/quick/261213-fah-shop-mark-on-card-and-pages/pictures` on all three
   profiles. Wanted: the rack card's four states on a computer and on the iPhone; the pointer resting on a rack globe
   (the native note itself never shows in a screenshot — planner's choice 7); TEMPLATE and ROCKER with a public board on
   a computer at 1280 and at 820, and on the iPhone; a locked public board's bar on a computer and on the iPhone (globe,
   then Unlock); a hidden board's crossed eye on TEMPLATE; the sideways iPhone. **Open and look at every picture
   yourself**: the mark muted and level with Saved, nothing cut or overlapping, the logo whole, the 820 row inside the
   window, the band's mark no taller than the name. Fix anything that is not, in its own commit, before going on.

2. **The gate**, each command in its own call, reading each exit line before the next:
   `npx next typegen`; `npx tsc --noEmit`; `npm run lint`; `npm test` (a load timeout is rerun alone and counts as
   passing only when it passes alone; say so in the SUMMARY); then on desktop, iPhone and Android with `PW_PORT=3137`:
   `e2e/shop-mark-on-pages.spec.ts`, `e2e/shop-make-public.spec.ts`, `e2e/shop-unhide.spec.ts`,
   `e2e/phone-layout.spec.ts`, `e2e/phone-sideways-top-bar.spec.ts`, `e2e/board-lock.spec.ts`,
   `e2e/board-lock-screens.spec.ts`, `e2e/board-name-band.spec.ts`, `e2e/site-nav-width.spec.ts`,
   `e2e/phone-chrome.spec.ts`, `e2e/wordmark.spec.ts`, `e2e/open-board-reload.spec.ts`, `e2e/board-rack.spec.ts`,
   `e2e/board-rack-phone.spec.ts` and `e2e/desktop-baseline.spec.ts` (no baseline should move: none of them opens a
   public board; if one does move, look at its diff picture and report rather than re-record); finally
   `PW_PROD_PORT=3138 npm run test:e2e:prod` (it builds first; run from this main checkout).

3. **The SUMMARY** (`261213-fah-SUMMARY.md`, from the summary template), in plain English for a shaper: what shows on
   the card, the band and the bars; the four notes word for word; planner's choices 1 to 8 and what was measured (the
   tables above, and the executor's own figures from the logged tests); every command of the gate with its result; the
   pictures by name with one line each; and what is still open: the stale case of choice 6, a signed-out visitor who kept
   a saved board open (the real `Sign in` words are wider than the suite's placeholder; the computer's row was measured
   with the 28-dot account circle), and the hover note seen only on a real computer.
  </action>
  <verify>
    <automated>PW_PORT=3137 npx playwright test e2e/shop-mark-on-pages.spec.ts e2e/shop-make-public.spec.ts e2e/shop-unhide.spec.ts e2e/phone-layout.spec.ts e2e/phone-sideways-top-bar.spec.ts e2e/board-lock.spec.ts e2e/board-name-band.spec.ts e2e/site-nav-width.spec.ts e2e/wordmark.spec.ts && PW_PROD_PORT=3138 npm run test:e2e:prod</automated>
  </verify>
  <done>Every gate command passes (load timeouts proved alone); the pictures are in the quick folder and each was looked at; the SUMMARY says what changed for a shaper, what was measured, what passed and what stays open.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 5: The orchestrator looks at the pictures, pushes, and the founder sees it live</name>
  <what-built>The Shop's mark on the rack card (globe or crossed eye after the name, the caption line free of Shop words),
  in the tab band (12 dots after the name) and beside Save in both top bars (16 dots), on the design screens only, for a
  saved public or hidden board; the open board's Shop state kept right through open, first save, the rack's actions and a
  reload.</what-built>
  <how-to-verify>
    1. Open every picture in `.planning/quick/261213-fah-shop-mark-on-card-and-pages/pictures/` against the sketch's
       `desktop-A-1600.png`, `phone-A.png`, `desktop-P3-1280.png`, `desktop-P2-1280-locked.png`, `phone-P2-template.png`,
       `phone-P1-rocker.png` and `phone-P2-sideways.png`.
    2. Read the SUMMARY's gate results and its open points; confirm the 820 choice (link gaps 4 only while the mark
       draws) and the band's 66-dot rule read sensibly.
    3. Make the docs commit for the pictures and the SUMMARY, push `premium-branding` as the house's go-live recipe says,
       and ask the founder to look at the live site: a public board's card, TEMPLATE and ROCKER on his computer and his
       iPhone, and one hover on a rack globe and a page globe on his Mac.
  </how-to-verify>
  <resume-signal>Type "approved", or describe what the founder wants changed</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| server → browser (`saveModel`'s answer) | The first save tells the owner's own browser whether their new board joined the Shop |
| browser storage → page (`shaper-open-board`) | The kept copy, now with the Shop state, is read back on load |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-fah-01 | Tampering | `lib/models/open-board.ts` `shop` in browser storage | low | accept | The Shop state in the store is display-only: no write path reads it, `is_public` changes only through `setModelPublic` / `unhideModel` on the server, so a hand-edited copy changes nothing but the mark on that one screen; an unreadable value reads private (Task 2) |
| T-fah-02 | Spoofing | first save's `isPublic` | low | mitigate | Public or private is still decided on the server from the session's premium mark alone (D-20); the answer only reports it, and no parameter is added that the browser could set (`lib/db/ownership.test.ts` unchanged and green) |
| T-fah-03 | Information disclosure | the page mark and the rack mark | low | accept | Each shows a board's own Shop state only to the shaper whose board is open or on their own rack — the same fact their ⋯ menu already shows |
</threat_model>

<verification>
- `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, `npm test` all pass.
- The touched and neighbouring browser specs pass on desktop, iPhone and Android with `PW_PORT=3137`;
  `PW_PROD_PORT=3138 npm run test:e2e:prod` passes.
- Without a public or hidden board open, every page draws exactly as before (site-nav-width, phone-layout, wordmark,
  phone-chrome and the desktop baselines unchanged).
- The pictures show the card, the band and both bars as the sketch's A and P3 drew them.
</verification>

<success_criteria>
- A shaper sees at a glance, on the rack and on every design screen, that the board they are editing is in the Shop (or
  hidden from it), with the founder's words on hover and for a screen reader, and nothing for a private or unsaved board.
- The rack's Last touched line no longer cuts off.
- No screen scrolls sideways or loses Save's clear air; screens without the mark are unchanged.
- All six fah requirements are covered by passing tests and pictures; three feature commits, the docs left to the
  orchestrator.
</success_criteria>

<output>
Create `.planning/quick/261213-fah-shop-mark-on-card-and-pages/261213-fah-SUMMARY.md` when done (Task 4).
</output>
