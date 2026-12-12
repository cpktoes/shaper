---
phase: 21-community-board-shop
plan: 10
subsystem: community-board-shop
status: complete
tags: [shop, brand, logo, premium, settings, migration, privacy, report]
requires:
  - 21-01 (the Shop preview and its board read)
  - 21-03 (Report Board's email)
  - 21-05 (App Default Settings' COMMUNITY group)
provides:
  - a Pro shaper's paper logo beside "Shaped by" on the Shop preview of their public boards (D-30, D-32, D-33)
  - "Show my logo in the Shop" in App Default Settings, kept on the account (D-31)
  - migration 0017, user_preferences.brand_in_shop (nullable boolean, null reads as on)
  - Report Board's email line "This board showed its maker's logo." (D-34)
  - one sentence on the privacy page's "Your brand" paragraph
affects:
  - 21-08 (its proofs pin the logo read)
  - 21-09 (the founder's one db:migrate:prod carries 0016 and 0017 together, before the deploy)
  - 21-11 (will change the display name's rules; nothing here anticipates it)
tech-stack:
  added: []
  patterns:
    - the first read of another account's brand columns, by the board's owner id on the server, behind parseStoredLogo's allow-list
    - Clerk asked about the owner only when the switch is on and a logo exists; React cache() dedupes within a request
    - a second preference write queue in the community provider; a declined save is final, a thrown one retries
key-files:
  created:
    - drizzle/0017_brand_in_shop.sql
    - drizzle/meta/0017_snapshot.json
    - lib/shop/shop-logo.ts
    - lib/shop/shop-logo.test.ts
    - lib/db/shop-logo-queries.ts
    - lib/db/shop-logo-queries.test.ts
    - lib/shop-logo-server.ts
    - lib/shop-logo-server.test.ts
    - app/actions/brand-in-shop.ts
    - lib/shop/brand-in-shop-action.test.ts
    - components/community/brand-in-shop-field.tsx
    - lib/shop/report-model.test.ts
    - e2e/shop-logo.spec.ts
  modified:
    - e2e/shop-preview.spec.ts
    - lib/db/schema.ts
    - drizzle/meta/_journal.json
    - scripts/check-preference-columns.ts
    - lib/shop/shop-board.ts
    - lib/shop/shop-board.test.ts
    - lib/shop/shop-stand-in.ts
    - lib/shop/shop-stand-in.test.ts
    - lib/shop/shop-copy.ts
    - app/actions/shop-board.ts
    - components/shop/shop-preview-dialog.tsx
    - lib/db/queries.ts
    - lib/community-server.ts
    - components/community-provider.tsx
    - components/community/display-name-field.tsx
    - lib/db/ownership.test.ts
    - lib/account/account-data.test.ts
    - lib/shop/report-notice.ts
    - lib/shop/report-notice.test.ts
    - app/actions/shop.ts
    - content/legal/privacy.md
    - lib/legal/shop-paragraphs.test.ts
decisions:
  - "brand_in_shop is an App Default Setting, not part of the brand: the account-data export carries it, and the brand-key filter test excludes it by name"
  - "A declined save of Show my logo in the Shop (saved: false) is final and shows the warning line at once; only a thrown save retries (1 s, 4 s, 15 s), as the brand's own refused saves do"
  - "The stand-in viewer's own board (stand-in-shop-11, My Daily Driver) follows the viewer's Shop and brand cookies and the community stand-in's switch, found through the row's own flag; no new id constant was needed"
metrics:
  duration: "about 1 h 05 m from the first task commit (17:24Z) to the pictures commit (18:28Z) on 2026-12-12; the run's start time was lost in a context reset"
  completed: 2026-12-12
  tasks_done: 6 of 6 (the founder approved 2026-12-12)
actuals:
  tokens: 25400
  tasks: 6
  commits: 10
---

# Phase 21 Plan 10: A Pro shaper's logo on the Shop preview, with a switch to turn it off. Summary

**A Pro shaper's order-form logo now sits on a white plate, 32 dots tall, beside "Shaped by …" when anyone opens the preview of one of their public boards. It is checked against the owner's plan on the server each time, and the shaper can untick "Show my logo in the Shop" in App Default Settings. Migration 0017 adds the one nullable column, the report email says when a board showed a logo, and the privacy page says where the logo appears.**

STATUS: **complete.** The founder approved the pictures and the two rulings below on 2026-12-12.

## Founder's look: approved 2026-12-12

After seeing all ten pictures (the first six, then the square, tall and very wide logos he asked about), the founder answered the checkpoint with one word:

> "Approved"

His approval covered the pictures and the orchestrator's recommendations for the two open questions, which stand as his rulings:

1. **A logo with no display name stays as built.** It shows alone in the credit row, with the alt text "The maker's logo". Plan 21-11 gives every shaper a name, so this case goes away.
2. **Option (a): accept the head that is 16 dots taller.** `e2e/shop-preview.spec.ts` v1's iPhone allowance went from 24 to 32 dots of scroll. A one-line comment beside it says why: the credit row is 32 dots with a logo and 16 with words, it measured 25 on a 390 × 664 iPhone on 2026-12-12, and this is the founder's ruling. That is commit 35691f53. A computer still has to fit the preview without scrolling.

## What changes for the shaper

- **A Pro shaper with a logo:** when someone opens the preview of one of their public boards, their logo shows small beside "Shaped by Salt Line", on a white plate so a dark logo reads on every look, Slate included. Nothing else in the Shop changes. The home page's shelf, the /shop cards and the Board Rack show no logo.
- **A free shaper, or a Pro shaper whose plan lapsed:** their previews look exactly as before. There is no empty box and no gap. A lapsed shaper's logo stops showing the moment their plan ends. Nothing is deleted, so it comes back if they renew.
- **App Default Settings, COMMUNITY group:** one new tick box under Display name, **Show my logo in the Shop**. It is ticked by default and saves on the press to the account, so it follows the shaper to any device. Only a signed-in Pro shaper who has a logo sees it.
- **Report Board:** support@'s email gains one line when the reported board's preview was showing a logo. The email still never names who reported it.
- **Privacy page:** the "Your brand" paragraph gains one sentence saying where the logo appears and how to turn it off.

### Every new word

| Where | Words |
|---|---|
| Settings label | `Show my logo in the Shop` |
| Settings help | `Your order form's logo, shown small on the preview of each of your public boards.` |
| Save failure line | `Your logo setting couldn't be saved. Check your connection and try again.` |
| Logo's alt text with no display name | `The maker's logo` (with a display name, the alt text is the name) |
| Report email line (after `Shaped by: …`) | `This board showed its maker's logo.` |
| Privacy sentence (appended to **Your brand.**) | `Your logo is the one exception: while you're on a paid plan, it's shown small on the preview of each of your public boards in the Community Board Shop, unless you turn off Show my logo in the Shop in App Default Settings.` |

## The two questions put to the founder (answered above)

1. **A logo with no display name shows alone.** On a Pro shaper's board with a logo and no display name (stand-in "Fish", the `alone` case), the credit row is the logo by itself with no "Shaped by" words. Its alt text reads "The maker's logo". The options are to keep it, or to show the logo only when there is a name beside it.
2. **The preview's head grows when the logo arrives.** The credit row is 16 dots tall with words alone and 32 dots tall with the logo, so the head is 16 dots taller. A name-less board gets a row it did not have before, so its head is 32 dots taller. On a computer the preview still fits without scrolling (e2e l6, green). On an iPhone with Safari's bar showing (390 × 664), the preview now scrolls 25 dots. 21-01's spec allows at most 24, so **`e2e/shop-preview.spec.ts` v1 fails on the iPhone for Shortboard 6'0" and Longboard 12'0"** (see the gate below). With the address bar gone (390 × 844) it scrolls 0. Measured with the logo shown, then hidden:

   | Board (case) | With logo | Logo hidden | Credit row |
   |---|---|---|---|
   | Shortboard 6'0" (shown) | 25 | 18 | 32 vs 16 |
   | Longboard 12'0" (widest) | 25 | 13 | 32 vs 16 |
   | Fish (alone) | 25 | 11 | 32 vs none |

   The three drawings shrink to make room. The opening fit scale drops from 0.62 to 0.55 on the Shortboard and from 1.00 to 0.95 on the Longboard, and the 3D stays at its 120-dot least height. These are the ways to settle it, and none of them has been taken:
   - **(a)** accept the extra dots, and widen v1's phone allowance to 32;
   - **(b)** draw the logo at about 16–20 dots tall on a phone, so the row stays the words' height;
   - **(c)** move the logo onto the board-name line, at its right end.

## Migration

`drizzle/0017_brand_in_shop.sql`, written by `npm run db:generate -- --name brand_in_shop`:

```sql
ALTER TABLE "user_preferences" ADD COLUMN "brand_in_shop" boolean;
```

It was applied to the **development** branch only (`npm run db:migrate`). Production gets 0016 and 0017 together in the founder's `npm run db:migrate:prod` at 21-09, **before** the deploy.

Column check (`scripts/check-preference-columns.ts`, development branch):

- **Before (EXIT 1):** `user_preferences: … display_name text, brand_in_shop missing (19 of 20 columns); extra_center_thickness_mm absent (expected absent)`, then models 6/6, user_blanks 6/6, model_ratings 5/5, `drizzle migrations recorded: 17`
- **After (EXIT 0):** `user_preferences: … display_name text, brand_in_shop boolean (20 of 20 columns); extra_center_thickness_mm absent (expected absent)`, then models 6/6, user_blanks 6/6, model_ratings 5/5, `drizzle migrations recorded: 18`

## The stand-in boards (dev only)

21-01's merged stand-in recipes, read from the code in id order:

| Id | Board |
|---|---|
| -01 | Shortboard 6'0" (Salt Line) |
| -02 | Fish |
| -03 | Longboard 12'0" (Salt Line Surfboards Santa Cruz!) |
| -04 | Grom Stick 4'0" |
| -05 | Winged Step-Up |
| -06 | Channel Bottom Thruster |
| -07 | STAND_IN_LONG_NAME |
| -08 | SIXTY_NAME |
| -09 | Mid-length |
| -10 | Keel Twin (started from Fish) |
| -11 | My Daily Driver (the viewer's own board) |
| stand-in-shop-flaky | Groveler Fish |
| -13 | Point Break Mid 7'8" |
| -14 | Log 9'4" |
| -15 | Egg 8'0" |
| -16 | Step-Up 6'6" |
| -17 | Summer Board 6'2" |
| -18 | Noserider 8'8" |
| -19 | Longboard |
| stand-in-shop-broken | Twin Fish 5'8" |

The logo cases in `SHOP_STAND_IN_LOGOS`:

| Case | Board | Owner | Logo | Switch |
|---|---|---|---|---|
| shown | -01 Shortboard 6'0" | Pro | wide | on |
| alone | -02 Fish (no name) | Pro | tall | on |
| widest | -03 Longboard 12'0" | Pro | veryWide | on |
| free | -05 Winged Step-Up | free | none | — |
| lapsed | -06 Channel Bottom Thruster | not Pro | wide | on |
| off | -09 Mid-length | Pro | wide | off |

Every other board is free. The viewer's own board (-11) follows the viewer's own cookies and switch.

## Commits

| Task | Commit | What it does |
|---|---|---|
| 1a | 572f998e | Adds a place on the account for "Show my logo in the Shop" (0017) and the rules for when a Pro shaper's logo shows |
| 1b | cdee2fc9 | A Pro shaper's logo sits beside "Shaped by" when anyone opens the preview of their public board (the tracer slice) |
| 2 | f267b748 | Proves the logo stays away wherever it should |
| 3 | 45c51048 | A Pro shaper can untick "Show my logo in the Shop" in App Default Settings |
| 4 | cda8945a | Report Board's email says when the board showed its maker's logo, and the privacy page says where the logo appears |
| 5 | c1111d89 | Six pictures for the founder's look, with the scratch tests that took them kept in an archive beside them |
| 5 (again) | 0d0adb5a | Four more pictures, square, tall and very wide logos, with zoomed head crops (the founder's question) |
| SUMMARY | 03c81454 | The summary at the checkpoint |
| Ruling 2 | 35691f53 | An iPhone's Shop preview may scroll 32 dots, now that a maker's logo can sit in its head (v1's allowance, the founder's answer to question 2) |

## Gate (scoped, run in the order the orchestrator set)

| Step | Result |
|---|---|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0. There is one warning, `'_calls' is defined but never used` in `lib/db/import-designs-action.test.ts`; that file was already there and this plan does not touch it. |
| vitest on this plan's unit files (17 files: shop-logo, account-data, shop-logo-queries, shop-logo-server, shop-board, shop-stand-in, brand-in-shop-action, ownership, report-notice, report-model, shop-writes, shop-paragraphs, display-name, shop-queries, components/brand) | EXIT 0: 208 passed |
| `PW_PORT=3110 npx playwright test e2e/shop-logo.spec.ts e2e/shop-preview.spec.ts e2e/shop-display-name.spec.ts e2e/legal-pages.spec.ts e2e/app-settings.spec.ts e2e/brand-settings.spec.ts e2e/fit-defaults.spec.ts` (iPhone, Android, desktop) | **EXIT 1: 224 passed, 20 skipped, 2 failed.** The two failures are `[iphone] shop-preview.spec.ts v1` for Shortboard 6'0" and Longboard 12'0": `expected <= 24, received 25` on the preview's scroll. This is a real layout effect of the logo row (open question 2), so it was not rerun as a timing failure and the test was not changed at the time. The founder's ruling 2 then widened v1's phone allowance; see the row below. |
| After the ruling: `PW_PORT=3110 npx playwright test e2e/shop-preview.spec.ts e2e/shop-logo.spec.ts` (iPhone, Android, desktop) | **EXIT 1: 76 passed, 13 skipped, 1 failed.** v1 passed on the iPhone for both Shortboard 6'0" and Longboard 12'0". The one failure was `[iphone] shop-logo.spec.ts l5`, `Navigation to /shop is interrupted by another navigation to /`: a load failure, the same one Task 3 saw. |
| l5 rerun alone once (iPhone) | **EXIT 0: 1 passed (6.3 s)** |

Earlier task runs:
- Task 3's run of shop-logo plus shop-display-name on three profiles had one failure, `[iphone] l5`. Its navigation was interrupted while the dev server reloaded, so it was a load failure; rerun alone, it passed in 5.3 s.
- legal-pages on three profiles: 12 passed.
- Task 4's vitest: 5 files, 41 passed.
- `grep -c "^## " content/legal/privacy.md` is still 11.

## Pictures

All six are in `/Users/kontoes/Code/shaper/.claude/worktrees/agent-ae7611af9ddbf0e9b/.planning/phases/21-community-board-shop/pictures/`:

| Picture | What it shows |
|---|---|
| 21-10-preview-logo-desktop.png | 1280 × 800: Shortboard 6'0", wide logo on its white plate beside "Shaped by Salt Line"; the preview fits without scrolling |
| 21-10-preview-logo-iphone.png | 390 × 844: the same board stacked on a phone; the credit row is 32 dots, and the preview does not scroll at this height |
| 21-10-preview-logo-slate-desktop.png | The Slate look: the white plate keeps the dark logo readable on the dark panel |
| 21-10-preview-free-desktop.png | Winged Step-Up (a free shaper): the head is exactly as 21-01 drew it, with no logo and no gap |
| 21-10-settings-switch-desktop.png | App Default Settings on a computer: COMMUNITY → Display name "Salt Line" → the ticked "Show my logo in the Shop" and its help line, above YOUR BRAND |
| 21-10-settings-switch-iphone.png | The same on an iPhone; the tick row is a 44-dot touch row |

### Square, tall and very wide logos (the founder's question, "What about square or tall logos vs horizontal ones?")

Every logo is drawn 32 dots tall at its own shape, unless that would make it wider than 160 dots. A logo wider than that is drawn 160 dots wide and shrinks in height to keep its shape (`shopLogoBox`). The boxes each fixture logo gets:

| Logo (fixture size) | Shape | Drawn box (width × height, dots) | Credit row's height |
|---|---|---|---|
| wide (1024 × 256), the first set's pictures | 4 : 1 | 128 × 32 | 32 |
| square (600 × 600) | 1 : 1 | 32 × 32 | 32 |
| tall (300 × 600) | 1 : 2 | 16 × 32 | 32 |
| very wide (1024 × 119) | about 8.6 : 1 | 160 × 18.6 (the 160-dot cap) | 18.6 |

So a square or tall logo is small, a 32-dot square or a 16-dot sliver, while a horizontal one gets up to 160 dots of width. A very wide logo hits the width cap and stands shorter than the 32-dot line, so it barely grows the head: its row is 18.6 dots against the words' 16. A square logo grows the head exactly as the wide one does. On an iPhone with Safari's bar (390 × 664), the square logo's preview scrolls 25 dots, the same as the wide one (open question 2).

**How these four were taken:**
- The board and name are the same as the wide picture's, Shortboard 6'0" "Shaped by Salt Line", so the shapes compare like for like.
- The scratch test swaps the preview's drawn logo for each fixture's PNG in the browser and gives it the box `shopLogoBox` computes. No app code was changed.
- A cross-check in the same test first proved the app's own path draws those exact boxes:
  - Fish, the `alone` case with the tall logo: 16 × 32
  - Longboard 12'0", the `widest` case with the very wide logo: 160 × 18.59
  - the viewer's own board with the brand stand-in's `square` logo: 32 × 32
- On a computer none of the four previews scrolls.

| Picture | What it shows |
|---|---|
| 21-10-preview-logo-square-desktop.png (zoomed head: -head.png) | 1280 × 800: the square logo, 32 × 32, beside "Shaped by Salt Line" |
| 21-10-preview-logo-tall-desktop.png (zoomed head: -head.png) | 1280 × 800: the tall logo, 16 × 32 |
| 21-10-preview-logo-very-wide-desktop.png (zoomed head: -head.png) | 1280 × 800: the very wide logo at the 160-dot cap, 160 × 18.6, with a visibly shorter credit row |
| 21-10-preview-logo-square-iphone.png (head crop: -head.png) | 390 × 844: the square logo on a phone |

The desktop head crops are at twice the screen's sharpness. The full pictures are at the screen's own size, like the first set.

The round "N" in the bottom-left corner of the preview pictures is the development server's own badge. It never appears on the live site.

The scratch tests are archived as `21-10-pictures-source.tar.gz`. It holds `shop-logo-pictures.spec.ts`, the scroll measurement `measure-scroll.spec.ts`, and `shop-logo-shapes.spec.ts` (the square, tall and very wide pictures and their cross-check); none is committed loose.

## Deviations from Plan

### Auto-fixed Issues

1. **[Rule 3 – Blocking] The account-data export test forbade every `brand*` key** (Task 1a, 572f998e). `brandInShop` is an App Default Setting, not part of the brand. The fixture row gained `brandInShop: null`, and the brand-key filter now excludes it by name, with a comment saying why.
2. **[Rule 3 – Blocking] The Shop stand-in importer pin** (`lib/shop/shop-stand-in.test.ts`) named only the old importers. It now lists `app/actions/brand-in-shop.ts`, `app/actions/shop.ts`, `lib/shop-logo-server.ts` and `lib/shop-server.ts` (1b, then Task 3).
3. **[Rule 3 – Blocking] The 51-row "no logo on any card" test** in `lib/shop/shop-board.test.ts` timed out at vitest's 5 s default under the machine's load (load averages 17–26). It has a 60 s timeout now (Task 3).
4. **[Rule 1 – Bug] The ownership test's function-body regex** in `lib/db/ownership.test.ts` broke on the `{` inside `Promise<{ saved: boolean }>`. The action now returns the named type `BrandInShopSaveResult` (Task 3).
5. **Test hook:** `data-brand-in-shop-field` carries the save status (`idle`, `saving` or `failed`), so the e2e can wait for a save to land before reloading.

### Process notes

- **Tracer gate:** 1b is the tracer. Its verify (e2e l1 on three profiles) passed end to end. The orchestrator placed the plan's one human checkpoint at Task 5, so no separate interactive stop was taken after 1b.
- **`npm --prefix … exec -- node -e`** tried to fetch a package named "node" into npx's own cache. The project was untouched, which was confirmed with `npm --prefix … exec -c 'pwd -P'`.
- No package was added, no Switch component was used, and no file the orchestrator ruled out was touched. Production was not touched.

## Known Stubs

None.

## Threat Flags

None. The one new surface, reading another account's brand columns by the board owner's id, is the plan's own threat-model entry (T-21-27 and after). It is pinned by the importer test: only `app/actions/shop-board.ts` and `app/actions/shop.ts` import `lib/shop-logo-server.ts`.

## Self-Check: PASSED

- Every file in key-files exists in the worktree.
- Commits 572f998e, cdee2fc9, f267b748, 45c51048, cda8945a and c1111d89 are on the branch.
- The six pictures and `21-10-pictures-source.tar.gz` are committed.
