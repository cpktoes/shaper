---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
reviewed: 2026-12-26T02:50:19Z
depth: standard
files_reviewed: 52
files_reviewed_list:
  - app/globals.css
  - app/pricing/page.tsx
  - components/3d/three-d-controls.tsx
  - components/3d/three-d-screen.tsx
  - components/auth/sign-in-dialog.tsx
  - components/brand/your-brand-copy.ts
  - components/brand/your-brand.tsx
  - components/entitlements-provider.tsx
  - components/locks/lock-copy.ts
  - components/locks/padlock.tsx
  - components/locks/plan-lock-dialog.tsx
  - components/locks/print-account-dialog.tsx
  - components/locks/use-lock.ts
  - components/outline/photo-guide-button.tsx
  - components/pricing-footer-link.tsx
  - components/pricing/plan-button.tsx
  - components/pricing/pricing-card.tsx
  - components/pricing/pricing-table.tsx
  - components/pricing/pricing-view.tsx
  - components/print-sheets/order-form-bottom-pages.ts
  - components/print-sheets/order-form-input.ts
  - components/print-sheets/order-form-page-1.ts
  - components/print-sheets/order-form-page-2.ts
  - components/print-sheets/order-form-rail-instructions.ts
  - components/print-sheets/order-form-words.ts
  - components/rails/view-full-sized-dialog.tsx
  - components/setup/board-name-prompt.tsx
  - components/setup/board-rack.tsx
  - components/setup/brd-fit-dialog.tsx
  - components/setup/rack-caption.tsx
  - components/setup/rack-card-menu.tsx
  - components/setup/rack-config.ts
  - components/shop/shop-preview-dialog.tsx
  - components/site-footer.tsx
  - components/summary/order-form-pages.tsx
  - components/summary/use-order-form-sheet-input.ts
  - components/template/export-preview-dialog.tsx
  - components/tier-picker.tsx
  - components/ui/dialog.tsx
  - lib/billing/stripe-catalog.ts
  - lib/billing/test-checkout.ts
  - lib/entitlements-server.ts
  - lib/entitlements/enforcement.ts
  - lib/entitlements/lock.ts
  - lib/entitlements/reader.ts
  - lib/entitlements/tier-table.ts
  - lib/pricing/choose-plan.ts
  - lib/pricing/price-text.ts
  - lib/pricing/pricing-copy.ts
  - lib/pricing/pricing-model.ts
  - lib/pricing/pricing-route.ts
  - lib/shop/shop-copy.ts
findings:
  critical: 0
  warning: 2
  info: 6
  total: 8
status: issues_found
---

# Phase 27: Code Review Report

**Reviewed:** 2026-12-26T02:50:19Z
**Depth:** standard
**Files Reviewed:** 52 source files (`git diff 4d83a140 HEAD`), with the 44 test files skimmed
**Status:** issues_found

## Summary

Phase 27 gives the three plans their names (FAIR, GOOD, EPIC), adds the pricing page, and puts a padlock on every
control a plan lacks. All of it sits behind the go-live switch.

**Nothing found reaches the live site.** I traced every new branch with the switch off and at `interim` and found no
path where a new word, a padlock, the Pricing link, the account window at Print or the order form's new line can show. The only
things that change on the live site are the two button colours the founder asked for (D-22).

**Nothing found must be fixed before this merges.** Two things should be fixed before the switch is turned on, because
both leave a shaper stuck in front of something that looks broken:

- **WR-01.** See Plans, pressed from the Add Your Logo window, goes to the pricing page but leaves App Default Settings
  open on top of it. On a phone the settings cover the page, so the button looks as if it did nothing.
- **WR-02.** A paying shaper whose plan could not be read for a moment presses Download PDF on the One Long Sheet and
  reads "try again". Trying again can never work: the button never asks the server, and nothing reads the plan again
  until the page is reloaded.

Six more are recorded as information, the three known items among them.

### What I checked and found sound

- **The switch (item 1).** Every new branch is reached only through `lockOf(...) === "padlock"`,
  `printNeedsAccount(...)` or a plain `live` check, and all three are false whenever the switch is off or at `interim`.
  State by state, for what this phase added:

  | What | Off or `interim`: visitor | Off or `interim`: signed in | Off or `interim`: record unreadable |
  |---|---|---|---|
  | Any padlock, any lock window | never | never | never |
  | "Printing is free with an account" | never | never | never |
  | "Designed with Shaper Assistant" on the order form | never | never | never |
  | Pricing link in the footer, `/pricing` | no link, page not found | same | same |
  | Save box line, YOUR BRAND line, the greyed CAD pair, the greyed One Long Sheet card | today's words | today's words | today's words |

  There is no "loading" state to worry about: the plan arrives with the page, from the server, and the browser never
  works it out. A screen drawn with no provider gets `live: false`. The stylesheet change only adds colours for the
  pricing bands. `components/ui/dialog.tsx` spreads an undefined `overlay`, which changes nothing for a window that does
  not pass it. The sign-in card gains one data attribute and nothing a shaper can see.
- **The lock rule (item 2).** `lockOf` gives `open` for an unreadable record in every state. I read every direct
  `has(...)` in the pages and components: four remain (`three-d-screen.tsx:574`, `export-preview-dialog.tsx:335`,
  `board-rack.tsx:148`, `board-name-prompt.tsx:76`). The first two and the last are guarded for the unreadable case;
  the rack's is the known item (IN-03). The server is untouched and still decides the four Pro files.
- **What a paying shaper sees when their record can't be read, switch on.** No padlock anywhere; printing works; the
  order form has no line; 3D's three buttons are live and ask the server; YOUR BRAND says it couldn't be loaded; the
  save box names no plan; the pricing page shows no "Your plan" mark. The two exceptions are WR-02 and IN-03.
- **No lock changes a board (item 3).** No file under `components/locks/` imports the design store, a photo setter or a
  Server Action. No Server Action changed in this phase. Saving an existing board never rewrites whether it is private.
  The app's own board file, Export my designs, Import my designs and deleting an account import no lock part.
- **Prices and names (item 4).** I ran the pricing model, the lock words and Stripe's catalogue from the code. One
  source: `$6 / $48` and `$15 / $120`, FAIR, GOOD and EPIC, and "Shaper Assistant Plan: GOOD / EPIC". Every bullet and
  tick on the pricing page agrees with `FEATURES` and `LIMITS` in the tier table. The founders' half prices are typed
  only in `lib/billing/stripe-catalog.ts`, which no page imports.
- **`tabIndex={0}` on the padlock's note (item 5).** It wraps seven controls: six shared `Button`s and TEMPLATE's
  Camera. None is in a menu or a group that moves focus with the arrow keys, and none is ever disabled while padlocked,
  so it is right for all seven. The rack's Make Private row is a menu item and correctly does not use it.
- **Windows inside windows (item 5).** Each lock window and print window is drawn inside the window that opened it;
  the rack's is beside the rack and outside its menu. A window whose reason has gone is closed for good in every caller.
- **The two recoloured buttons (D-22).** Both now sit on the shared button's plain look, so the dark themes no longer
  paint them grey. One small extra, also wanted: in the light themes their words no longer change colour under a mouse.

The changed source files lint clean. `lib/entitlements/lock.test.ts` and `lib/entitlements/enforcement.test.ts` pass
(130 tests).

### What I did not check

- Nothing was run in a browser. A real sign-in from a lock window, Safari on a real device and the founder's walk are
  still his.
- The whole unit suite and the browser suite (another job runs them).
- The 44 test files were skimmed, not read line by line. I read `lock.test.ts`, `enforcement.test.ts`, the Print
  Template part of `pro-files-source.test.ts`, the helpers of `locks-source.test.ts`, `tier-picker.spec.ts` around tp2c,
  and the heads of `locks-never-strip.spec.ts` and `locks-account.spec.ts`.
- Two long files were read through this phase's changes and their surroundings rather than whole:
  `components/3d/three-d-screen.tsx` and `components/template/export-preview-dialog.tsx`.

### Two notes that are not findings

- **The pricing page quotes board counts that nothing counts yet.** "Save up to 3 boards", "25 saved boards, 5 of them
  private" and "100 saved boards" come straight from the tier table, so the page and the table agree. Counting is
  Phase 28. The switch must not be turned on before then.
- **The browser suites pin the switch off, never at `interim`.** The live site's own state is played through the dev
  picker's "As the live site will be until charging starts" view in a few specs and through Phase 26's
  `e2e/interim.spec.ts`. That, the unit matrix on `lockOf` and my own reading are what stand behind "unchanged at
  `interim`".

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: See Plans from Add Your Logo leaves App Default Settings open over the pricing page (WARNING)

**File:** `components/brand/your-brand.tsx:102`, with `components/locks/plan-lock-dialog.tsx:113-120` and
`components/app-settings-provider.tsx:31,46`

**Issue:** The lock window's See Plans closes the lock window and follows a link to `/pricing`. Everywhere else that is
enough, because the window underneath (Print Template, View Full Sized, a `.brd` preview) belongs to the page being
left and goes with it. App Default Settings does not: it is mounted once for the whole app, in the root layout, and its
`open` state is kept across pages. Nothing closes it when the address changes.

What a shaper on FAIR or GOOD (or a visitor) gets, switch on:

1. Opens App Default Settings, presses Add Your Logo, reads "Your Logo comes with EPIC", presses See Plans.
2. The address changes to `/pricing`. The lock window closes. App Default Settings is still open, with its own dimmed
   ground, on top of the pricing page.
3. On a phone the settings fill most of the screen, so the pricing page is not seen at all: the button looks as if it
   did nothing. On a computer the plans sit dimmed behind a window the shaper did not ask to keep.

No test follows See Plans from this window. `e2e/locks-account.spec.ts` a1 reads the button's words and presses Escape;
`e2e/locks-tracer.spec.ts` t1 follows the link from the `.brd` preview, which is not affected.

**How sure:** high. It follows from where the settings are mounted and from the link's own handler. Not run in a
browser.

**Fix:** close App Default Settings when the page changes. In `AppSettingsProvider`:

```tsx
const pathname = usePathname();
const [seenPath, setSeenPath] = useState(pathname);
if (seenPath !== pathname) {
  setSeenPath(pathname);
  if (open) setOpen(false);
}
```

The dev picker's refresh and the sign-in card's `#` steps do not change the path, so neither closes it. Add one step to
`locks-account.spec.ts`: press See Plans and expect the settings to be gone and the pricing page to be showing.

### WR-02: With the plan unreadable, the One Long Sheet's Download PDF says "try again" and can never work (WARNING)

**File:** `components/template/export-preview-dialog.tsx:636-640` and `:822-831`, with `:344-346` and `:570`

**Issue:** When charging is on and the shaper's record could not be read as the page was drawn, the One Long Sheet's
card can be picked and Download PDF is drawn as a plain button (correctly: no padlock, no plan named). But its handler,
`handleUnreadLongSheet`, only writes "Couldn't make the sheet — try again." It never asks the server. And the page's
answer about the plan is fixed until the layout is drawn again, which nothing here does.

So an EPIC shaper who opened the page during a short database hiccup presses Download PDF, reads "try again", presses
again, and reads it again, for as long as the page stays open, though their record has been readable for minutes. Only
a reload gets them the sheet, and nothing says so.

The 3D page does this the other way and gets it right (`components/3d/three-d-screen.tsx:575-583`): with the record
unreadable its three buttons are live, the press asks the server, the server reads the record again, and "try again"
is true.

**How sure:** high for the behaviour (read from the code; `lib/export/pro-files-source.test.ts:859-863` pins it as
written). It needs the switch on and a failed read at the moment the page was drawn, so it will be rare.

**Fix:** either of these makes the words true.

- Smallest: have `handleUnreadLongSheet` also call `router.refresh()`, so the layout reads the plan again. Once it can
  be read the button becomes the real Download PDF (or its padlock), and the next press works.
- Or let the press ask the server, as 3D does: treat "may ask" as `proFiles || sheetUnread` in
  `handleDownloadLongSheet` (`:570`), in the footer's branch for the live button, and in the two places that drop a
  wait when `proFiles` is false. The server answers `unreadable` with the same try-again line, or sends the sheet.

Either way the source test at `pro-files-source.test.ts:859` changes with it.

## Info

### IN-01: The sign-in card over a lock window has no dimming of its own and a faint edge (known)

**File:** `components/auth/sign-in-dialog.tsx:91-94`, opened from `components/locks/plan-lock-dialog.tsx:122` and
`components/locks/print-account-dialog.tsx:82-87`

**Issue:** A window opened inside another draws no ground of its own unless it asks (`forceRender`). Plan 27-10 made
the two lock windows ask; the sign-in card they open does not, and its edge is the faint one.

**How serious:** cosmetic. The card is wider and taller than either small window, so with Clerk's form in it the window
underneath is covered, and the page behind is already dimmed by the lock window's own ground. Nothing is unreadable and
nothing is blocked. It shows only with the switch on. The same card opened from the Shop's preview looks the same on
the live site today. It would show more if Clerk's form failed to load, because the empty card is short.

**Fix:** give `SignInDialog` two optional props, the ground and the edge, and pass the lock windows' own from the two
callers (`overlay={LOCK_OVERLAY}`, `LOCK_EDGE`). Pass them as props rather than importing them, because
`plan-lock-dialog.tsx` already imports the card. Callers that pass nothing are unchanged, and the source test that says
"only the two lock windows ask for a ground" then names three.

### IN-02: tp2c's lost press: no race found in the picker; most likely the row moves under the press (known)

**File:** `e2e/tier-picker.spec.ts:63-68` and `:181-193`, with `components/brand/your-brand.tsx:38-40` and
`components/tier-picker.tsx:62-67`

**Issue:** `components/tier-picker.tsx` keeps no state of its own. What is picked comes from the server, the cookie is
written before the refresh is asked for, and refreshes are answered in order. The one thing that drops a press,
`if (next === picked) return` (`:64`), cannot fire in tp2c, because the test waits for each choice to show as picked
before pressing the next. I found no way for the component to lose a press.

What I think happens: YOUR BRAND sits directly above the picker row in the same window, and its height depends on the
view. When "EPIC" is picked the section's form is fetched only then (`loading: () => null`) and appears a moment
later, after the button already shows as picked, pushing the row down by the form's whole height, which is tall on a
phone. tp2c's next press ("As the live site is today") follows at once. Playwright checks what is under the pointer
only at the first event of a click; if the row moves between the press and the release, no click reaches the button.

**How sure:** moderate to low. It was not reproduced, and I do not know which press was lost. If it was the one after
"EPIC", this is it. Phase 27 did add height changes here (the Add Your Logo button for FAIR and GOOD), but those arrive
in the same draw as the pressed state, so they are not the likely cause.

**Fix (the test):** in `pickInRow`, press again if the choice has not taken, which is safe because the picker ignores a
press on the choice already shown:

```ts
await expect(async () => {
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
}).toPass(SERVER);
```

The row is only ever on the founder's machine, so nothing in the app needs to change.

### IN-03: The rack's Make public box says "can't be made private again" to a paying shaper whose record is unreadable (known, for the founder to rule)

**File:** `components/setup/board-rack.tsx:148` and `components/setup/rack-config.ts:84-88`, words at
`lib/shop/shop-copy.ts:97`

**Issue:** The rack decides its Shop row from `has("private-boards")` alone. With charging on and the record
unreadable that is false, so a paying shaper's private board offers the one-way "Make public…" in place of their tick,
and its box says the board "can't be made private again — only deleted". For them that is not true. The padlocked Make
Private is correctly held back in this state; this row is not.

Nothing happens unless the shaper presses Make Public in that box. If they do, the board does go public: going public
needs no plan, so the server allows it. They can make it private again once their record reads.

Recorded as information only, as asked: it is item 3 of "For you to decide" in `27-WORDS.md`.

**Fixed 2026-12-25 on his word (D-24),** in every state of the switch. As suggested then: when `live && unreadable`, offer no Shop row for a private board
(`rackShopRowOf` returns `null`), the same "say nothing rather than guess" rule the save box follows.

### IN-04: The sign-in card closes itself at once if Clerk is already signed in while the page still says visitor

**File:** `components/auth/sign-in-dialog.tsx:85-87`, with `components/locks/print-account-dialog.tsx:47-49` and
`components/locks/plan-lock-dialog.tsx:69-74`

**Issue:** The print window and the lock window read "signed in" from the server's answer on the page. The sign-in
card they open reads it from Clerk in the browser, and closes itself whenever Clerk says signed in. Normally the two
agree, because Clerk redraws the page after a sign-in. If they ever disagree (the redraw after a sign-in fails on a
bad connection, say), a shaper presses Print, reads "Printing is free with an account", presses Sign In, and the card
flashes shut, every time, until they reload.

**How sure:** the mechanism is certain from the code. How often the two can disagree is low and I could not prove a
common way into it. The Shop's preview already guards the same gap (`components/shop/shop-preview-dialog.tsx:174-177`).

**Fix:** do what the Shop's preview does. In `SignInDialog`'s effect, when it closes because Clerk is signed in, also
call `router.refresh()`, so the page's own answer catches up and the window behind closes.

### IN-05: What a shaper with an unreadable record sees is proven by reading the code, never by running it

**File:** `lib/export/pro-files-source.test.ts:807-863`, `components/brand/your-brand.tsx:64-73`,
`e2e/locks-account.spec.ts:27`, `e2e/locks-template.spec.ts:35`

**Issue:** The suite has no way to make the plan's read fail, so every screen's behaviour in that state (D-16) is held
by tests that match the source text, for example that the file contains the line
`const sheetUnread = live && unreadable;`. Such a test passes as long as the words are there, whether or not the screen
does the right thing: WR-02 is exactly a case where the pinned code is the fault. The rule itself (`lockOf`) is tested
properly; the screens around it are not.

**Fix:** add a way to play it outside a production build, the way the dev picker plays a plan: for instance a sixth
stand-in that makes `resolveEntitlementsNow` report `unreadable` for this browser. Then one browser test can walk the
screens as that shaper: no padlock anywhere, YOUR BRAND's line, the save box, the One Long Sheet, the rack.

### IN-06: Two small tidy-ups

**File:** `components/pricing/pricing-view.tsx:38`, `components/setup/board-name-prompt.tsx:39-40`

**Issue:**

- `const [interval, setInterval] = useState(...)` gives the state setter the same name as the browser's own timer
  function. It works, but anyone who later adds a timer in that component will call the wrong one without an error.
- `board-name-prompt.tsx` imports from `@/lib/shop/shop-copy` on two lines.

**Fix:** rename the pair to `billing` / `setBilling` (or `period` / `setPeriod`), and merge the two imports.

---

_Reviewed: 2026-12-26T02:50:19Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
