---
phase: 21-community-board-shop
verified: 2026-12-13T10:30:00Z
status: passed
score: 14/14 must-haves verified — 10 in code, 4 database behaviours settled by the founder on the live site 2026-12-14 (21-UAT.md: 5 passes)
behavior_unverified: 0
overrides_applied: 0
re_verification: false
gaps: []
behavior_unverified_items:
  - truth: "The Shop's order is the weighted score for rated boards, then unrated boards newest first, one total order so fifty-a-page paging never repeats or drops a board (D-08, D-09)"
    test: "On the development branch (or live with a few real boards), have three or four accounts give board A one 5-star rating and board B five 4-star ratings, and leave board C unrated. Open the home shelf and /shop."
    expected: "B stands above A (one perfect vote does not beat several good ones, because the score leans on the Shop mean); both stand above unrated C; two unrated boards stand newest-saved first; page 1 and page 2 of /shop together show every board once."
    why_human: "The ORDER BY lives in SQL (lib/db/shop-queries.ts). The unit suite pins it by source regexes and by the TypeScript oracle orderForShop; no test runs the SQL against a database (21-REVIEW.md says so itself). The live site has only a handful of boards and one rating."
  - truth: "A copy remembers the Shop board it started from and the original's copy count goes up by exactly one when the copy is first saved (D-12)"
    test: "Signed in on a second account, Open as a Copy of a public board, name it and save. Check the rack caption and the original's copy_count on the development branch."
    expected: "The copy's rack caption reads 'Last touched … · Started from {name}'; the original's copy_count is exactly +1; saving the copy again does not add another; an original that is private, hidden or deleted still lets the copy save and counts nothing."
    why_human: "saveModel's db.batch([insert, copyCountIncrement]) is pinned by source reads and the ownership walk, never executed against Postgres. The founder's live walk opened a copy signed out but did not save one."
  - truth: "Hide from the Shop takes the board out at once and blanks 'Started from' on every copy made from it, leaving the copies and their count (D-26, D-27)"
    test: "As the founder on the development branch, hide a board that already has a saved copy; open the copy owner's rack."
    expected: "The hidden board is gone from the shelf and /shop and from the by-id read; its owner's caption reads 'Hidden from the Shop'; the copy's caption no longer names it; the copy and the original's copy_count are unchanged."
    why_human: "hideModelById's two updates are pinned by source regexes. The founder's live hide confirmed the board left the shelf, but no copy existed, so the blanking was never observed."
  - truth: "No two accounts can hold the same display name (case, spacing folded) and a clash answers 'That name is taken — pick another.' (D-38)"
    test: "Two real accounts on the development branch: the first saves 'Salt Line'; the second tries 'salt  line' and 'SALT LINE' in the Pick a display name box and in App Default Settings; then the first re-saves 'SALT LINE' as their own."
    expected: "The second account is refused with the taken sentence each time and the box stays open with the typed text; the first account's own re-save is allowed; a no-break-space spelling folds to the same name."
    why_human: "Migration 0018's unique index is proven present in production (the founder's read-back) and the 23505 reader is unit-tested, but the real insert-and-refuse round trip, and the index's folding of whitespace, have never run with two accounts. The live check used one account."
human_verification:
  - test: "The four behaviour checks listed in behavior_unverified_items, run once on the development branch with two or three throwaway accounts"
    expected: "Each reads as written above"
    why_human: "They are database behaviours that the project's test arrangement (no database in the suite) cannot execute"
  - test: "A Pro account that has a paper logo and a public board: open its preview from a signed-out browser, then switch 'Show my logo in the Shop' off in App Default Settings and open it again"
    expected: "The logo shows at 32 dots beside 'Shaped by …' on the first look and is gone on the second; the card on the shelf never carries it; Report Board's email says when a logo showed"
    why_human: "The read goes through one live Clerk Backend call (users.getUser) that no test can make. The founder's live walk recorded his Pro account's box, rating, Make public, report and hide, but not the logo on a preview."
---

# Phase 21: Community Board Shop Verification Report

**Phase Goal:** Free shapers' boards are public, any public board can be rated 1–5 stars, the top 20 show as small cards under Start a Board on the home page, and a View all page (with Back) lists the top 50 at a time with a page turner, up to 10 small cards a row each showing the board's name, Length, Width, Volume and stars; a premium shaper's boards are private by default and can be made public.
**Verified:** 2026-12-13T10:30:00Z (branch `premium-branding` at 09787859; live as main d962fa62, 0fd1ecfe)
**Status:** passed (human_needed on 2026-12-13; the founder's five live checks passed 2026-12-14, see Close-out)
**Re-verification:** No — initial verification

Nothing failed. Every promise in the roadmap goal exists in the code, is wired to a real database read or write, and carries no stub. Four truths are database behaviours that only SQL executes, and no test in the project runs SQL against a database. They are listed for a human check, not as gaps. The founder's own live walk on 2026-12-12/13 already covers the main paths.

## Goal Achievement

### Observable Truths

The roadmap has no separate success-criteria list; the contract is the goal sentence, `21-SPEC.md` R1–R8 and the later rulings D-30–D-40.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | R1 — A free shaper's new board is public and cannot be made private; older boards stay private until Make public (D-01, D-02, D-05) | VERIFIED | `app/design/actions.ts` `saveModel` insert: `isPublic = !isPremiumClaims(sessionClaims)`, from the session only; no update path writes `isPublic` except `setModelPublic`, which refuses `isPublic:false` without the mark (`not-premium`). Migration 0016 `is_public boolean DEFAULT false NOT NULL`, so every existing row reads private; production read-back 19 migrations, 6/6 `models` columns (21-09). `duplicateModel` and the import path follow the same rule. Blocked names refused before insert (`isBlockedName`). Save box line `data-save-box-shop-line` shown `!premium`, links `/privacy`. |
| 2 | R2 — A Pro shaper's boards are private by default, public or private again at will (D-03) | VERIFIED | Same insert gives `false` with the mark; `setModelPublic` allows both directions for `isPremiumClaims`; `rack-card-menu.tsx` offers the tick-box row to premium and `Make public…` (one-way confirm) to free. Founder live: "ticked Make public, caption says In the Shop, board's on the shelf" (21-09). |
| 3 | R3 — Signed-in shapers rate 1–5, one rating per account per board, changeable, never on their own board; signed out sees stars and is asked to sign in (D-06, D-07) | VERIFIED | `rateModel`: `auth()` first, zod `int 1..5` + uuid, `shopWriteTargetOf` (public, unhidden) → `own-board` refusal decided in SQL, `upsertRating` on the composite primary key; migration CHECK `stars between 1 and 5`; `RatingRow` + `Sign in to rate` nested `SignInDialog`. Founder live: star saved, "Your rating 4" after reload, own board not rateable. |
| 4 | R4 — The top 20 show as small cards under Start a Board on the home page, for signed-out visitors too, each with name, Length × Width, litres and stars (D-15, D-16, D-18) | VERIFIED | `app/page.tsx` hands `<ShopShelf/>` (own Suspense, no `auth()` gate) to `SetupScreen`, rendered after the preset grid and Open a board file. `readShopShelf` → `listPublicBoards({limit: SHOP_SHELF_SIZE=20})`; `ShopCard` draws the stored outline and fins, `formatLengthByWidth`, `formatLitres`, `formatRatingFigures` (Rule 2 route; `lib/units-isolation.test.ts` green). One swiped row below 820 dots, grid at or above. Failure degrades to a line, never a broken page. Founder live signed out. |
| 5 | The Shop's order: rated boards by weighted score, then unrated newest first, one total order (D-08, D-09) | PRESENT_BEHAVIOR_UNVERIFIED | Present and wired: `publicBoards()` in `lib/db/shop-queries.ts` orders by `(count > 0) desc`, the weighted score `(v/(v+5))·R + (5/(v+5))·C` written from `SHOP_PRIOR_VOTES` and `SHOP_PRIOR_MEAN_FALLBACK`, then count, `updatedAt`, `id`. The TypeScript oracle `orderForShop` and source regex pins pass (`lib/shop/rating.test.ts`, `shop-queries.test.ts`, run here: green). No test executes the SQL; see human item 1. |
| 6 | R5 — `/shop` lists 50 a page with Back and a page turner, up to 10 cards a row on a computer, open to everyone (D-16, D-18) | VERIFIED | `app/shop/page.tsx`: no auth gate; `shopPageOf` (bad input → 1), `readShopPage` clamps before reading (WR-05), `redirect` to the last page; `PageTurner` with dimmed dead ends; `Back` link to `/`. Grid `repeat(auto-fill, minmax(142px,1fr))` gives 10 across at 1,600 dots (10×142 + 9×12 ≤ 1,536). Pager and clamp tests in `lib/shop/paging.test.ts` green. Phone shows two a row, not three: see Notes. |
| 7 | R6 — A card opens a mostly visual preview (rocker, bottom, the board in 3D, few words) with stars and Open as a Copy that leaves the original untouched, signed-out included (D-10, D-13, D-14) | VERIFIED | `shop-preview-dialog.tsx`: header name, dims row, `Shaped by`, one sentence, 3D wire, `ShopBottomView`, `ShopRockerView` (true height since 0fd1ecfe); `openShopBoard` is read-only and answers only public, unhidden boards; `Open as a Copy` waits for the full board, then `applyBoardFile(fields, startedFrom)` makes a new unsaved board (`startedFromBoard` in `open-board.ts`, persisted in `shaper-open-board` for signed-out). Founder live signed out: three drawings, sentence, `Sign in to rate`, Open as a Copy walked. |
| 8 | A copy remembers its Shop board and the original's copy count rises by one on the copy's first save; the maker never learns who copied (D-12) | PRESENT_BEHAVIOR_UNVERIFIED | Present and wired: `saveModel` verifies the named original is in the Shop (WR-02), stores `started_from_id`/`started_from_name`, and batches `copyCountIncrement` (`copy_count + 1`, only where public and unhidden) with the insert; rack caption `rack-caption.tsx` adds `· Started from {name}`; nothing names the copier. Executed only through source pins; see human item 2. |
| 9 | R7 — A board shows no account name, email or user id; only the chosen display name; the public read path returns only public, unhidden boards and design fields (D-22) | VERIFIED | `shop-queries.ts` selects named columns only; `clerkUserId` appears solely in join predicates and in the `own` boolean; every statement carries `eq(models.isPublic,true)` and `isNull(models.hiddenAt)`; `shopCardsFromRows` drops the snapshot and owner; `ShopViewer` is two booleans. `shop-logo-queries.ts` is the one owner-id select and never leaves `shop-logo-server.ts`. Source-contract tests pin all of it (run here: `shop-queries`, `shop-writes`, `shop-logo-queries`, `ownership`: green). |
| 10 | R8 — Bad names are kept out: Report Board to support@ without the reporter, a blocked-word filter at publish time, a founder-only Hide that takes the board out at once (D-17, D-25, D-26, D-28) | VERIFIED | `reportModel`: signed-in only, board looked up before the 5/hour slot (WR-04), `buildReportNotice` carries id, name, display name, link, time and whether a logo showed, never a user id; `delivered:false` when Resend is unset. `hideModel` re-checks `isFounderClaims(sessionClaims)` on every call and sets `hidden_at`; all reads, ratings, reports, counts and logo reads exclude hidden boards. Blocked list server-only (`blocked-words.ts`, tree-walk test green). Founder live: report `Thanks — we'll have a look.` and one email at support@; hide removed the board from the shelf. |
| 11 | Hide also blanks the hidden name from every copy, leaving the copies and their count (D-27) | PRESENT_BEHAVIOR_UNVERIFIED | Present: `hideModelById` is one `db.batch` of `hidden_at = now()` (once) and `started_from_name = null where started_from_id = id`. Source-pinned only; the live hide had no copy; see human item 3. |
| 12 | Every signed-in shaper picks a display name once in a dialog that cannot be dismissed; never empty; Pro's brand name pre-filled; "Shaper Assistant" reserved to shaperassistant.com accounts (D-36, D-40) | VERIFIED | `app/layout.tsx` mounts `DisplayNameDialog` beside the nav, outside any menu; `shouldAskDisplayName` asks only a signed-in account whose name was read cleanly and is null; `disablePointerDismissal`, no close button, `onOpenChange` ignores everything. `saveDisplayName`: `auth()` first, `readDisplayNameInput` (trim, ≤32, blocked words, no-break space folded, `empty` refused), reserved check via one Clerk read of the session's own user, exact domain match. Founder live: "box greeted me, brand name filled in, closed on Save". |
| 13 | No two accounts share a display name, compared with case and spacing folded; a clash reads "That name is taken — pick another." (D-38) | PRESENT_BEHAVIOR_UNVERIFIED | Present: migration 0018 `CREATE UNIQUE INDEX user_preferences_display_name_key_idx … lower(regexp_replace(btrim(display_name),'\s+',' ','g')) WHERE display_name is not null`, in production per the founder's read-back; the action writes and reads `isDisplayNameTaken` (code 23505 and constraint name). Never run with two accounts; see human item 4. |
| 14 | A Pro shaper's logo shows on the preview of their public boards, only on the opened preview, off by switch, gone on lapse, covered in the report (D-30–D-35) | VERIFIED | `readShopLogo`: owner, switch and has-logo first, Clerk `users.getUser` premium check second, logo columns third and only then; `parseStoredLogo` allow-list via `shopLogoFor`; rides only in `openShopBoard`'s payload and never in `ShopCard`; `reportModel` recomputes `showedLogo` on the server. `brand-in-shop` action and `BrandInShopField` exist; migration 0017 nullable. `shop-logo-server.test.ts`, `shop-logo.test.ts`, `brand-in-shop-action.test.ts` green. The Clerk path itself is a human check (item 5). |

**Score:** 10/14 truths verified (4 present, behavior-unverified)

### Deferred Items

None. No later phase of the milestone covers any of the above.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `app/shop/page.tsx` | View all page, Back, turner | VERIFIED | 109 lines, wired to `readShopPage`, `ShopBoards`, `shopPageOf`; no `auth()` gate |
| `app/actions/shop.ts` | rate, report, hide | VERIFIED | `auth()` first in all three, zod on every argument, no `db.` call (statements in `lib/db/shop-writes.ts`) |
| `app/actions/shop-board.ts` | preview fetch | VERIFIED | read-only; logo rides here only |
| `app/actions/display-name.ts` | display-name save | VERIFIED | reader, reserved check, index-answered `taken` |
| `lib/db/shop-queries.ts`, `shop-writes.ts`, `shop-logo-queries.ts`, `copy-count.ts` | public reads and cross-owner writes | VERIFIED | explicit columns; every statement filtered public and unhidden |
| `lib/db/schema.ts` + `drizzle/0016`, `0017`, `0018` | additive columns, ratings table, unique index | VERIFIED | no drop, rename or set-not-null; Drizzle schema carries the index; production migrated 16 → 19 before the push |
| `lib/shop/*` (rating, paging, blocked-words, display-name, report-notice, shop-board, stand-in) | pure, tested | VERIFIED | 23 test files (401 tests) pass in this run |
| `components/shop/*` | cards, preview, rating, report, hide | VERIFIED | all imported and used; no TODO, FIXME, XXX or HACK in any file the phase changed |
| `components/community/*` | display-name dialog, field, logo switch | VERIFIED | dialog mounted once in the layout |
| `components/setup/board-rack.tsx`, `rack-card-menu.tsx`, `make-public-dialog.tsx`, `rack-caption.tsx`, `board-name-prompt.tsx` | Make public row, caption marks, save line | VERIFIED | wired to `setModelPublic` and the rack models' `isPublic`/`hiddenAt`/`startedFromName` |
| `content/legal/privacy.md`, `terms.md` | the Shop's truth | VERIFIED | the old "designs become public again" sentence is gone from `content/`, `app/` and `components/` |
| `e2e/shop-*.spec.ts` (7 files), `e2e/prod/shop-stand-in.spec.ts` | browser proofs | VERIFIED | present; not re-run here, per the brief (full suite at 466d5ad6, fixes at 480ea3bd, e2e:prod at 0fd1ecfe and 0e2b871c) |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `app/page.tsx` | `ShopShelf` → `readShopShelf` → `listPublicBoards` | own Suspense, request-cached | WIRED | no sign-in dependence |
| `ShopBoards` (client) | `openShopBoard` / `rateModel` / `reportModel` / `hideModel` | lazy `ShopPreviewDialog` | WIRED | |
| Open as a Copy | `applyBoardFile(fields, startedFrom)` → `saveModel(…, startedFromBoard)` | design store → open-board memory | WIRED | the server re-checks the named original is in the Shop |
| `saveModel` insert | `isPremiumClaims(sessionClaims)` → `is_public` | session claims only | WIRED | no browser-sent visibility |
| Make public row | `setModelPublic` | premium tick / free confirm | WIRED | |
| `DisplayNameDialog` | `CommunityProvider.save` → `saveDisplayName` | write queue, terminal refusals | WIRED | |
| `proxy.ts` | `/shop` | `clerkMiddleware()` with no `.protect()` | WIRED | `lib/auth/open-access.test.ts` guards it |
| Account deletion | `deleteAccountData` | ratings given are deleted too | WIRED | ratings on a deleted shaper's boards go by the table's cascade |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `ShopShelf` / `/shop` cards | `cards` | `listPublicBoards` (Drizzle select, public + unhidden) → `shopCardsFromRows` (`parseSnapshot`, `rackBoardFigures`, `designFinPlacement`) | Yes | FLOWING (live: boards on the shelf) |
| Card rating | `ratingAverage`, `ratingCount` | grouped `avg/count` over `model_ratings` joined to public boards | Yes | FLOWING (live: rating persisted) |
| Preview | `full.request.fields`, `logo` | `openShopBoard` → `readShopBoard` + `readShopLogo` | Yes | FLOWING |
| Shaped by | `card.displayName` | `user_preferences.display_name` via left join | Yes | FLOWING |
| Rack caption | `startedFromName`, `isPublic`, `hiddenAt` | `lib/db/queries.ts` rack read | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Shop units, reads, writes, ownership walk, logo, stand-in gate, founder reader, units ledger | `vitest run lib/shop lib/db/shop-queries.test.ts lib/db/shop-writes.test.ts lib/db/shop-logo-queries.test.ts lib/db/ownership.test.ts lib/shop-logo-server.test.ts lib/shop-stand-in-server.test.ts lib/founder.test.ts lib/units-isolation.test.ts` | 23 files, 401 tests passed | PASS |
| Debt markers in files the phase changed | `grep -E "TBD\|FIXME\|XXX\|TODO\|HACK"` over the 167 changed source, test, e2e and content files since 4c240cce | none found | PASS |
| Stand-in dead in production | read `lib/shop-stand-in-server.ts`, `playwright.config.ts` | literal `process.env.NODE_ENV` and `SHAPER_SHOP_STAND_IN` read; flag set only in `playwright.config.ts` | PASS |
| Browser suites | not run, per the brief | recorded green at 466d5ad6 / 480ea3bd / 0fd1ecfe / 0e2b871c in 21-09 | SKIPPED |

### Probe Execution

No probe scripts are declared by this phase. SKIPPED.

### Requirements Coverage

`.planning/REQUIREMENTS.md` does not exist in this repository; the phase's requirements are R1–R8 in `21-SPEC.md` (named in ROADMAP.md and in 21-09's `requirements:` list). No orphaned requirements.

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| R1 | 21-01, 21-04 | Free boards public; old boards private until Make public | SATISFIED | Truth 1 |
| R2 | 21-04 | Pro private by default, togglable | SATISFIED | Truth 2 |
| R3 | 21-03 | 1–5 stars, one per account, not own board | SATISFIED | Truth 3 |
| R4 | 21-01 | Top 20 cards under Start a Board | SATISFIED (order: human item 1) | Truths 4, 5 |
| R5 | 21-01 | View all, fifty a page, turner, Back | SATISFIED | Truth 6 |
| R6 | 21-01, 21-04 | Visual preview, Open as a Copy, remembers origin | SATISFIED (count: human item 2) | Truths 7, 8 |
| R7 | 21-05, 21-11 | Only a chosen display name ever shown; read path leaks nothing | SATISFIED | Truths 9, 12, 13 |
| R8 | 21-02, 21-03 | Report, Hide, blocked words | SATISFIED (blanking: human item 3) | Truths 10, 11 |
| D-30–D-35 | 21-10 | Pro logo on the preview | SATISFIED | Truth 14 |
| D-36–D-40 | 21-11 | Display name once, unique, reserved | SATISFIED (uniqueness: human item 4) | Truths 12, 13 |

### Anti-Patterns Found

None blocking. The code review (21-REVIEW.md) found 0 critical, 16 warnings and 7 info; the fixes are in the tree and were spot-checked here: WR-01 (rename check in `saveModel`'s update path), WR-02 (the original must be in the Shop), WR-03 (spaces folded to ASCII before the index sees them), WR-04 (board looked up before the report slot), WR-05 (clamp before the page query). The five notes left on purpose (IN-02, IN-03, IN-04, IN-06, IN-07) are notes, not faults.

### Human Verification Required

#### 1. The weighted order across several rated boards

**Test:** On the development branch, give one board a single 5-star rating, another five 4-star ratings, leave a third unrated, then read the shelf and both pages of `/shop`.
**Expected:** the five 4-star board above the one 5-star board, both above the unrated; unrated boards newest first; no board repeated or dropped across a page break.
**Why human:** the ORDER BY is SQL that no test executes.

#### 2. A saved copy and the original's copy count

**Test:** Open a public board as a copy on a second account, save it, then save it again.
**Expected:** the caption reads `· Started from {name}`; the original's `copy_count` is +1, not +2; a copy of a private, hidden or deleted original still saves and counts nothing.
**Why human:** `db.batch([insert, copy_count + 1])` is pinned by source reads only.

#### 3. Hide with a copy in existence

**Test:** As the founder on the development branch, hide a board that already has a saved copy.
**Expected:** gone from the shelf and `/shop`; the owner's caption reads `Hidden from the Shop`; the copy's caption no longer names it; the copy and the count remain.
**Why human:** the live hide had no copy to blank.

#### 4. Two accounts, one display name

**Test:** Account A saves `Salt Line`; account B tries `salt  line` and `SALT LINE`; A re-saves `SALT LINE`.
**Expected:** B is refused with `That name is taken — pick another.`, the box stays open with B's text; A's own re-save is allowed.
**Why human:** the unique index has only ever answered one account.

#### 5. A Pro maker's logo on a live preview

**Test:** Open a Pro account's public board preview signed out; turn `Show my logo in the Shop` off and open it again.
**Expected:** logo beside `Shaped by` first, gone second; never on a card.
**Why human:** one Clerk Backend call that no test can make; not among the founder's recorded live checks.

### Gaps Summary

No gaps. The goal is achieved in the code and was walked live by the founder. The status is `human_needed` only because four database behaviours (the weighted order, the copy count, Hide's blanking of copies, display-name uniqueness) are proven by source pins and a TypeScript oracle rather than by running them, and one Clerk-dependent path (the Pro logo) was not in the founder's recorded checks.

**Notes, not gaps (no action required, recorded so nobody rediscovers them):**

- **Phone grid reads two a row, not three.** `21-SPEC.md` R5 and D-16 say three a row on a phone and two on the narrowest. The built `/shop` is two a row on every phone and ten on a computer, by the founder's ruling in sketch 024 (2026-12-11, recorded in `21-01-SUMMARY.md` and the code comment in `shop-boards.tsx`). `21-SPEC.md`, D-16 and UI-SPEC § C still carry the old figure. The roadmap goal does not state a phone count.
- **The preview shows a 3D wire where the contract had a flat TOP VIEW**, and the rocker is drawn at true height (`Rocker · true height`, quick 261212-w0v), not 2×. Both are founder-approved and recorded in UI-SPEC line 221. If the 3D surface cannot be built the 3D box is left out, and the bottom view is then the only drawing of the outline.
- **Display name is enforced by the dialog, not by `saveModel`.** A free shaper cannot reach the app without answering the dialog, but a crafted or raced save could put a public board in the Shop with no maker; the card then simply omits `Shaped by`. D-36 says a Shop board "always shows its maker's display name".
- **Known and accepted, as briefed:** the remove-rating button (261213-34o), the founder-only Unhide (261213-363), the free-account save line not seen on the live site (covered by the production-build specs), and the stand-in boards gated by `NODE_ENV` and a flag set only in `playwright.config.ts` (confirmed here).
- **Housekeeping:** `21-VALIDATION.md` still reads `status: draft`, `nyquist_compliant: false` with every row `pending`, though the phase is complete and live.

---

_Verified: 2026-12-13T10:30:00Z_
_Verifier: Claude (gsd-verifier)_

## Close-out (the orchestrator, 2026-12-14)

The verifier returned human_needed with no gaps: four database behaviours and one live Clerk read that no test in the
project can execute. The founder walked all five on the live site (main 9dfe515f) with a second throwaway account on
2026-12-14, one step at a time, and every one read as written — 21-UAT.md holds his words. Two of them showed something
worth changing, neither a gap in the phase: the Shop's weighted score leans on the Shop's live mean, so with the mean
above 4 a board with one 4-star vote stood above a board with two (correct, but it reads wrong — the fix anchors the
prior at the fixed 3.5), and the rack caption cuts a copy's "Started from" name off on a computer (its own line). A
third tightening came out of check 1: a space inside a display name still makes a new name. All three are quick tasks
on his "do all three". The status above moved to passed on his checks.

