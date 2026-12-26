---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
reviewed: 2026-12-26T22:13:07Z
depth: standard
scope: "git diff 92e17e6f d19184de -- app components lib e2e (plans 27-13 to 27-16)"
files_reviewed: 45
files_reviewed_list:
  - app/api/private-boards/route.ts
  - app/manifest.ts
  - components/account/import-designs-view.tsx
  - components/auth/sign-in-dialog.tsx
  - components/auth/sign-up-consent.tsx
  - components/design/board-name-tab.tsx
  - components/design/design-store.tsx
  - components/design/phone-top-bar.tsx
  - components/locks/lock-copy.ts
  - components/locks/plan-lock-dialog.tsx
  - components/locks/print-account-dialog.tsx
  - components/outline/outline-controls.tsx
  - components/outline/photo-guide-button.tsx
  - components/outline/photo-guide-copy.ts
  - components/print-sheets/order-form-bottom-pages.ts
  - components/print-sheets/order-form-foot.test.ts
  - components/print-sheets/order-form-input.ts
  - components/print-sheets/order-form-layout.ts
  - components/print-sheets/order-form-page-1.ts
  - components/print-sheets/order-form-page-2.ts
  - components/print-sheets/order-form-rail-instructions.ts
  - components/print-sheets/order-form-words.ts
  - components/rails/rail-band-editor.tsx
  - components/rails/view-full-sized-dialog.tsx
  - components/setup/board-name-prompt.tsx
  - components/setup/board-rack.tsx
  - components/setup/rack-caption.tsx
  - components/setup/rack-config.ts
  - components/setup/use-private-count.ts
  - components/shop/shop-mark.tsx
  - components/site-nav.tsx
  - components/summary/use-order-form-sheet-input.ts
  - components/template/export-preview-dialog.tsx
  - e2e/helpers/clerk.ts
  - e2e/save-box-lines.spec.ts
  - e2e/shop-mark-on-pages.spec.ts
  - lib/db/queries.ts
  - lib/entitlements/enforcement.ts
  - lib/entitlements/tier-table.ts
  - lib/models/open-board.ts
  - lib/pricing/pricing-copy.ts
  - lib/pricing/pricing-model.ts
  - lib/rack-stand-in-server.ts
  - lib/shop/shop-copy.ts
  - lib/shop/shop-mark.ts
findings:
  critical: 2
  warning: 1
  info: 4
  total: 7
status: issues_found
---

# Phase 27 (plans 27-13 to 27-16): Code Review Report

**Reviewed:** 2026-12-26T22:13:07Z
**Depth:** standard, with calls followed across files on the privacy and save paths
**Files Reviewed:** 45 read in full or by their whole diff; the other files of the 127-file diff were scanned by their changed lines and hold only renamed words in comments and tests
**Status:** issues_found

## Summary

Scope was the diff `92e17e6f..d19184de` over `app`, `components`, `lib` and `e2e`. Nothing was run: no server, no build, no suite. Everything below is from reading the code and following it into the files it calls (`app/design/actions.ts`, `components/setup/setup-screen.tsx`, `lib/models/rack-models.ts`, `lib/entitlements/reader.ts`, `proxy.ts`), which are outside the diff.

Three of the four plans are clean:

- **27-13 (order form foot, pricing row):** one foot everywhere, no reader of the removed feature left, the foot test builds real pages and measures every title. No finding.
- **27-16 (Trace a Photo, Full-Size):** words only. No old name is left in anything a shaper reads; what remains is file names, component names and test ids, as the plan asked. No finding.
- **27-15 (pricing link, save box, the count):** the count cannot hold up or break a save, the link leaves no window over the pricing page, and with the switch off or at interim both the card and the box read as before. No finding, one note for Phase 28.

**27-14 (the private mark) has two real problems, both the same kind: a design screen can say "Private. Only you can see this board." about a board that is in the Shop.** The Board Rack itself is right, because it draws from the server's rows. The design screens are not, because they draw from what this browser last remembered, and until this phase a remembered "private" drew nothing, so being out of date was harmless. Now it draws a promise. The private mark goes live for everyone on the push, in every state of the switch, so both should be fixed first.

Answers to the questions asked:

| Question | Answer |
|---|---|
| Can a board read PRIVATE while it is public? | **Yes, on the design screens, two ways (CR-01, CR-02).** Never on the Board Rack, apart from the moment between a tick and the server's answer. |
| The reverse (globe on a private board)? | Yes, by the same staleness (made private on another device). Harmless by comparison; the fix for CR-01 covers it. |
| After a first save, a copy, a sign-out, a second account? | All right. A first save takes the server's own answer; a copy from the Shop or a file is unsaved and unmarked until saved; signing out keeps the mark of the board still on screen, which is true; a second account drops the saved-board link, so no mark. |
| Do the rack's count and the save box's count follow one rule? | Yes, one rule (`rackShopState(row) === "private"`), over two lists that differ only as the code says: the server also counts a stored board too damaged to draw, and the rack counts a tick the moment it is pressed. |
| Can the count hold up or break a save? | No. It is a plain read beside the save, dropped when the box closes; any failure reads as "not known" and the sentence stops short. |
| Does the pricing link leave a window over the pricing page, or lose the board? | No. Every window that lives from page to page (top bar, phone menu, the gear menu's lock window) is closed by the press; every other window belongs to the page being left and goes with it. The board is kept, as for See Plans. |
| Switch off or interim: anything changed beyond the four things? | Two more, both meant: the Import button's colour (D-25), and the top row's spacing below 1024 wide for a public board (IN-01). |

## Critical Issues

### CR-01: A design screen keeps saying PRIVATE after the board was made public somewhere else, and nothing ever checks

**File:** `components/design/design-store.tsx:2202` (the kept board comes back with its remembered Shop state), `components/design/design-store.tsx:2114-2141` (a save never brings the state back), `lib/models/open-board.ts:159`

**What a shaper would see:** A shaper has a private board open on the computer. On the phone, or in a second tab, they open the Board Rack and make it public. The computer's top bar goes on reading the crossed-out globe and PRIVATE, with the note "Private. Only you can see this board.", through every reload, while each edit they make there is saved straight into the Shop's copy. It stays wrong until they go back to the rack on that computer and open the board again from its card. Two tabs of one browser show it every time: the tab that made the change learns of it, the other never does, and whichever tab wrote last decides what a reload shows.

**Why:** The design screens' mark reads `state.shop`, which is set only when a board is opened from the rack, first saved, or ticked on the rack in this same tab. It is then kept in this browser's storage and trusted on every load. `saveModel`'s answer for an existing board carries no Shop state, so the hundreds of autosaves that follow never correct it. `setup-screen.tsx:94-98` already says a mark can go "stale elsewhere (another tab, another device, the founder's Hide on /shop)"; that was accepted when a stale "private" drew nothing. Since D-28 it draws a statement about who can see the board.

A second, smaller group is caught the same way. From 2026-12-13 until this change, a kept board with no word of its Shop state was read as "private" and then written back as "private" (`open-board.ts` before this diff, lines 128 and 158). 27-14 now reads a missing word as "not known", but a copy the old code already filled in says "private" in so many words and is believed. A board first saved or made public on 12 or 13 December and worked on since without being opened from the rack reads PRIVATE the day this ships.

**Fix:** Let every save bring the truth back, and do not believe a remembered "private" that no server has confirmed.

```ts
// app/design/actions.ts, the update of an existing board (line 249-252)
const [row] = await db.update(models)
  .set({ name: trimmed, snapshot: envelope, updatedAt: new Date() })
  .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId), sql`${models.locked} is not true`))
  .returning({ id: models.id, isPublic: models.isPublic, hiddenAt: models.hiddenAt });
// ...
return { ok: true, id: row.id, shop: rackShopState(row) };

// components/design/design-store.tsx, performSave's success (line 2137)
setState((prev) => ({
  ...prev,
  shop: result.shop ?? prev.shop,
  dirty: designSnapshotFieldsRef.current !== snapshotAtSaveTime,
  saveStatus: nextStatusAfter(settled),
}));
```

And in `lib/models/open-board.ts`, write a marker with the copy from now on (for instance `shopSeen: 2`) and read `"private"` from a copy without it as `null`, so the old copies show no mark until a save or the rack says what is true. The locked-board answer (`{ locked: true }`) can carry `shop` the same way. With that, the mark is right from the first save after any change, on any device.

### CR-02: A board opened while "make private" is still on its way keeps PRIVATE when the server says no

**File:** `components/setup/board-rack.tsx:471` and `:476` (the two failure paths), with `components/setup/board-rack.tsx:552` (the board is opened with the rack's not-yet-confirmed choice)

**What a shaper would see:** On the rack a shaper unticks In the Shop on a public board. The PRIVATE tag appears at once, as planned, before the server has answered. They tap the board to open it. If the server then refuses or the request fails (a weak connection in the shaping bay, a plan that could not be read, and from Phase 28 the ordinary case of a sixth private board on GOOD), the rack puts its own tag back and says so in its status pill, but the shaper is already on TEMPLATE, where the top bar says "Private. Only you can see this board." and goes on saying it through every reload. The board never left the Shop.

**Why:** `openBoard` hands the board to the editor with `shop: shopOf(board.model)`, the choice just made. On success `handleTogglePublic` tells the editor (`setOpenBoardShop`, line 468). On failure it only calls `chooseShop(model, null)`: the rack goes back and the editor is never told. The lock beside it handles exactly this case (line 418, "Opened with the choice in that moment, the board goes back to what the server still holds"); the Shop state does not. Before D-28 the leftover "private" drew nothing.

**Fix:** Put the open board back in both failure paths, as the lock does, and in Unhide's for the same reason.

```ts
// components/setup/board-rack.tsx, handleTogglePublic
      chooseShop(model, null);
      if (model.id === openId.current) setOpenBoardShop(model.shop);
      if (result.reason === "blocked-name") renameAfterRefusal(model);
      // ...
    } catch {
      chooseShop(model, null);
      if (model.id === openId.current) setOpenBoardShop(model.shop);
      announce(SHOP_COPY.rack.toggleFailed);
    }

// handleUnhide, after its try/catch (line 500)
    chooseShop(model, null);
    if (model.id === openId.current) setOpenBoardShop(model.shop);
```

A browser test for it: tick a public board private with the action's request held, open the board, fail the request, and expect no private mark on the design screen.

## Warnings

### WR-01: "private" is still the stand-in for "no saved board" and for "the server did not say"

**File:** `components/design/design-store.tsx:353` (the starting state), `:1328` (`setModelId(null)`), `:2230` (a second account's drop), `:2092` (`markSaved(..., result.isPublic === true ? "public" : "private")`), `lib/models/open-board.ts:162`

**Issue:** 27-14 added `null` to mean "not known" because "calling it private could be untrue", but five places still write `"private"` where the meaning is "there is no saved board" or "the answer had no word of it". Nothing wrong is drawn today, only because every one of those leaves the board with no saved-board link and the mark checks the link first. It is one edit away from CR-01's fault: any later path that gives a board a saved-board link without also setting its Shop state would draw PRIVATE from the default. `markSaved` is the nearest: `SaveModelResult.isPublic` is optional by its type, and an answer without it is drawn as PRIVATE.

**Fix:** Use `null` for all five (`DEFAULT_DESIGN_STATE.shop`, the two drops, the untrusted copy, and `result.isPublic === undefined ? null : ...` with `markSaved` taking `RackShopState | null`). "private" is then written only where a server row said so.

## Info

### IN-01: One change beyond the four reaches the live site: the top row's spacing for a public board

**File:** `components/site-nav.tsx:79` and `:88`

**Issue:** Below 1024 wide, the logo now stands 24 dots from the screen links instead of 40 whenever any Shop mark draws, public boards included, in every state of the switch. The comment gives the reason (an upright iPad's row ran 7 dots past the window for every saved board), so this is a repair, and it is measured in `e2e/shop-mark-on-pages.spec.ts`. It is named here only because the brief lists four things that go live at once; this is a fifth, with the Import button's colour (D-25) a sixth.

**Fix:** None. Say it in the go-live note.

### IN-02: The EPIC save-box line is a promise made from what the page knew when it loaded

**File:** `components/setup/board-name-prompt.tsx:83-94`, `lib/shop/shop-copy.ts:160-162`

**Issue:** "On the EPIC plan, all boards are saved private" is drawn from the plan the page was handed when it loaded; the server decides again at the save from the account's record. Today the two cannot disagree for long, since nobody's plan changes on its own. Once plans can lapse (Phase 28 onward), a tab left open across a lapse would promise private and save public. The mark after the save tells the truth, but the board is already in the Shop.

**Fix:** For Phase 28: when a plan ends, either refresh open pages or have the first save say when its answer differs from the box's line.

### IN-03: The count leaves out a private board the founder hid

**File:** `lib/db/queries.ts:79-84`, `components/setup/board-rack.tsx:442`

**Issue:** By D-29 a hidden board is "a public board he hid", and both counts follow that. `setModelPublic(id, false)` never clears the hidden mark, so a row can be private and hidden at once (not through the menu, which offers a hidden board no Shop row, but the action accepts it). Such a row reads "hidden" and is not counted. Harmless while the number is only shown.

**Fix:** For Phase 28: enforce the allowance on `isPublic` itself, not on `countPrivateBoards`.

### IN-04: The browser suite's Clerk stand-in leans on Clerk's own private names

**File:** `e2e/helpers/clerk.ts:16-47`

**Issue:** `standInClerk` plants a `window.Clerk` built from fields such as `__internal_lastEmittedResources` and answers every unknown call with nothing. A Clerk update can change those names. The risk is a spec that fails for no reason of the app's, not one that passes wrongly: every spec that uses it asserts on the app's own words.

**Fix:** None now. Note beside the pinned Clerk version that `e2e/save-box-lines.spec.ts` and `e2e/sign-in-pricing-link.spec.ts` depend on it.

---

_Reviewed: 2026-12-26T22:13:07Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
