---
phase: 21-community-board-shop
reviewed: 2026-12-12T22:04:00Z
depth: standard
files_reviewed: 150
files_reviewed_list:
  - components/setup/board-name-prompt.test.ts
  - components/ui/input.css.test.ts
  - e2e/app-settings.spec.ts
  - e2e/board-file.spec.ts
  - e2e/board-rack-phone.spec.ts
  - e2e/board-rack.spec.ts
  - e2e/fit-defaults.spec.ts
  - e2e/helpers/display-name.ts
  - e2e/helpers/shop.ts
  - e2e/legal-pages.spec.ts
  - e2e/prod/shop-stand-in.spec.ts
  - e2e/shop-display-name-choice.spec.ts
  - e2e/shop-display-name.spec.ts
  - e2e/shop-home.spec.ts
  - e2e/shop-logo.spec.ts
  - e2e/shop-make-public.spec.ts
  - e2e/shop-page.spec.ts
  - e2e/shop-preview.spec.ts
  - lib/account/account-data.test.ts
  - lib/account/import-designs.test.ts
  - lib/auth/open-access.test.ts
  - lib/clerk-webhook-route.test.ts
  - lib/db/account-deletion.test.ts
  - lib/db/import-designs-action.test.ts
  - lib/db/ownership.test.ts
  - lib/db/shop-logo-queries.test.ts
  - lib/db/shop-queries.test.ts
  - lib/db/shop-writes.test.ts
  - lib/founder.test.ts
  - lib/geometry/units.test.ts
  - lib/geometry/wire-view.test.ts
  - lib/legal/shop-paragraphs.test.ts
  - lib/models/board-file.test.ts
  - lib/models/open-board.test.ts
  - lib/models/rack-models.test.ts
  - lib/models/rack-stand-in.test.ts
  - lib/shop-logo-server.test.ts
  - lib/shop/blocked-words.test.ts
  - lib/shop/brand-in-shop-action.test.ts
  - lib/shop/display-name-action.test.ts
  - lib/shop/display-name-choice.test.ts
  - lib/shop/display-name.test.ts
  - lib/shop/paging.test.ts
  - lib/shop/preview-fit.test.ts
  - lib/shop/rating.test.ts
  - lib/shop/report-model.test.ts
  - lib/shop/report-notice.test.ts
  - lib/shop/shop-board.test.ts
  - lib/shop/shop-logo.test.ts
  - lib/shop/shop-source.test.ts
  - lib/shop/shop-stand-in.test.ts
  - lib/shop/shop-wire.test.ts
  - lib/units-isolation.test.ts
  - scripts/check-preference-columns.ts
  - app/actions/account.ts
  - app/actions/brand-in-shop.ts
  - app/actions/display-name.ts
  - app/actions/shop-board.ts
  - app/actions/shop.ts
  - app/design/actions.ts
  - app/globals.css
  - app/layout.tsx
  - app/page.tsx
  - app/shop/page.tsx
  - app/test-rack/page.tsx
  - components/app-settings-dialog.tsx
  - components/app-settings-styles.ts
  - components/auth/sign-in-dialog.tsx
  - components/bottom/bottom-top-view.tsx
  - components/bottom/top-view-art.ts
  - components/brand-provider.tsx
  - components/brand/your-brand-section.tsx
  - components/community-provider.tsx
  - components/community/brand-in-shop-field.tsx
  - components/community/display-name-dialog.tsx
  - components/community/display-name-field.tsx
  - components/community/display-name-sign-out.tsx
  - components/design/board-name-tab.tsx
  - components/design/design-store.tsx
  - components/design/save-button.tsx
  - components/print-sheets/order-form-words.ts
  - components/settings-menu.tsx
  - components/setup/board-name-prompt.tsx
  - components/setup/board-rack.tsx
  - components/setup/make-public-dialog.tsx
  - components/setup/rack-caption.tsx
  - components/setup/rack-card-menu.tsx
  - components/setup/rename-dialog.tsx
  - components/setup/replace-board-dialog.tsx
  - components/setup/setup-screen.tsx
  - components/shop/five-stars.tsx
  - components/shop/hide-dialog.tsx
  - components/shop/rating-row.tsx
  - components/shop/report-dialog.tsx
  - components/shop/shop-boards.tsx
  - components/shop/shop-card.tsx
  - components/shop/shop-preview-dialog.tsx
  - components/shop/shop-preview-drawings.tsx
  - components/shop/shop-shelf.tsx
  - components/shop/shop-wire-view.tsx
  - components/shop/shop-wire.worker.ts
  - components/template/build-template-pdf.ts
  - content/legal/privacy.md
  - content/legal/terms.md
  - drizzle/0016_community_board_shop.sql
  - drizzle/0017_brand_in_shop.sql
  - drizzle/0018_display_name_unique.sql
  - drizzle/meta/0016_snapshot.json
  - drizzle/meta/0017_snapshot.json
  - drizzle/meta/0018_snapshot.json
  - drizzle/meta/_journal.json
  - lib/community-server.ts
  - lib/contact/delivery.ts
  - lib/db/account-deletion.ts
  - lib/db/copy-count.ts
  - lib/db/queries.ts
  - lib/db/schema.ts
  - lib/db/shop-logo-queries.ts
  - lib/db/shop-queries.ts
  - lib/db/shop-writes.ts
  - lib/founder.ts
  - lib/geometry/blank-reasons.ts
  - lib/geometry/guide-volume.ts
  - lib/geometry/summary-line.ts
  - lib/geometry/units.ts
  - lib/geometry/wire-view.ts
  - lib/models/open-board.ts
  - lib/models/rack-models.ts
  - lib/models/rack-stand-in.ts
  - lib/rack-stand-in-server.ts
  - lib/shop-logo-server.ts
  - lib/shop-report-server.ts
  - lib/shop-server.ts
  - lib/shop-stand-in-server.ts
  - lib/shop/blocked-words.list.ts
  - lib/shop/blocked-words.ts
  - lib/shop/display-name-choice.ts
  - lib/shop/display-name-limit.ts
  - lib/shop/display-name.ts
  - lib/shop/paging.ts
  - lib/shop/preview-fit.ts
  - lib/shop/rating.ts
  - lib/shop/report-notice.ts
  - lib/shop/shop-board.ts
  - lib/shop/shop-copy.ts
  - lib/shop/shop-logo.ts
  - lib/shop/shop-refusal.ts
  - lib/shop/shop-stand-in.ts
  - lib/shop/shop-wire.ts
  - playwright.config.ts
findings:
  critical: 0
  warning: 16
  info: 7
  total: 23
status: issues_found
scope: source files (96) by one reviewer; tests, Playwright specs and scripts (54) by a second, folded in below as WT-01..WT-11
---

# Phase 21: Code Review Report

**Reviewed:** 2026-12-12T22:04:00Z
**Depth:** standard
**Files Reviewed:** 150 (96 source + 54 tests)
**Status:** issues_found — 0 BLOCKER, 16 WARNING (5 source WR-01..05, 11 tests WT-01..11), 7 INFO

## Summary

Every source file the Community Board Shop added or changed since `4c240cce` was read in full (the phase's test and
e2e files were left to the separate reviewer, and `marketing/` and `brand/` were not opened). The focus areas named by
the orchestrator were each traced end to end:

- **Every server action calls `auth()` first** and scopes its own-row writes by the signed-in Clerk user
  (`saveModel`, `renameModel`, `duplicateModel`, `setModelPublic`, `deleteModel`, `saveDisplayName`,
  `saveBrandInShop`, `importMyDesigns`, `deleteMyAccount`). The deliberately cross-owner statements (`rateModel`,
  `hideModel`, the public reads, the copy counter) are the five files the ownership walk names on purpose.
- **Stand-in gating** (`lib/shop-stand-in-server.ts`, `lib/rack-stand-in-server.ts`, `lib/community-server.ts`,
  `lib/shop-logo-server.ts`) passes the literal `process.env.NODE_ENV` and the `SHAPER_*_STAND_IN` flag on every entry;
  the flags are set only in `playwright.config.ts`. Nothing test-only can run in a production build.
- **23505 → "taken"** (`lib/shop/display-name-choice.ts` `isDisplayNameTaken`) walks the Drizzle `cause` chain, matches
  the code and either the index name or an absent constraint, and `saveDisplayName` re-throws anything else. The
  **reserved-name check** fails closed: a Clerk lookup failure, an unverified primary email, or any domain other than
  exactly `shaperassistant.com` refuses the name.
- **Ratings** are one row per (board, shaper) through the composite primary key and `onConflictDoUpdate`; the SQL
  score and order in `lib/db/shop-queries.ts` match the `orderForShop` oracle in `lib/shop/rating.ts`. **Reports**
  write nothing and never name the reporter (D-28).
- **Paging arithmetic** (`shopPageOf`, `pageCount`) and **preview-fit maths** (`previewFitScale` clamped to
  0.35..1, `previewWireFit`) are pure and tested. **The wire worker** ignores stale answers by reference, falls back to
  the page thread when `Worker` is missing, and terminates on unmount.
- **Rule 1 / Rule 2:** `lib/geometry/wire-view.ts` is pure and has its own test; the litres inlines in
  `summary-line.ts`, `guide-volume.ts` and `blank-reasons.ts` now go through the new `formatLitres`; no raw 25.4 or 10
  appears outside `lib/geometry/units.ts` in the reviewed files.
- **Make public is one-way** server-side: a free shaper's `setModelPublic(id, false)` answers `not-premium`, and no
  write ever clears `hidden_at`. **Account deletion** gained the `model_ratings` delete, with own-board ratings covered
  by the table's `ON DELETE CASCADE`.

What remains are two server-side gaps where a crafted request (never the shipped UI) gets past a check that the UI
path enforces, and a handful of smaller robustness and hygiene points. No finding rises to BLOCKER: none loses data,
exposes another shaper's private board or breaks the live site. The two WARNINGs that matter most (WR-01, WR-02) are
both a one-line WHERE/IF away from closed.

## Narrative Findings (AI reviewer)

No `<structural_findings>` block was supplied, so there is no fallow section.

## Warnings

### WR-01: `saveModel`'s update path renames a public board without the blocked-name check — WARNING

**Fixed:** 4809b760 (2026-12-12, gsd-code-fixer)

**File:** `app/design/actions.ts:192-195`
**Issue:** The first-save branch (line 160) and `renameModel` (around line 264) both refuse a blocked name on a board
that is or will be public (D-17). The update branch does not: it writes `name: trimmed` on any owned, unlocked row.
Every shipped UI path renames a saved board through `renameModel` (`components/design/board-name-tab.tsx:75`,
`components/setup/board-rack.tsx`), so no shaper meets this by clicking — but a server action is a public POST
endpoint. Failure scenario: a signed-in free shaper (whose boards are public by D-02) copies the `saveModel` action id
from the network tab and posts `saveModel("<own public board id>", "<blocked word>", <any snapshot>)`. The row is
updated, `revalidatePath("/")` runs, and the Shop's shelf and `/shop` show the blocked word as a board name until the
founder hides it. The filter is meant to be the server's rule, not the browser's.
**Fix:** Read the row's visibility in the same statement and refuse before writing, mirroring `renameModel`:

```ts
if (isBlockedName(trimmed)) {
  const [current] = await db.select({ isPublic: models.isPublic })
    .from(models).where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
  if (current?.isPublic) return { ok: false, reason: "blocked-name" };
}
```

(`SaveModelResult` already carries `{ ok: false; reason: "blocked-name" }`, so the client's refusal branch in
`save-button.tsx:163` lights up for free.) Add the case to `lib/db/ownership.test.ts`'s regex over `saveModel` only if
that test fences the update's shape.

### WR-02: The copy counter trusts a browser-supplied board id — any board's `copy_count` can be bumped — WARNING

**Fixed:** 18f99c7d (2026-12-12, gsd-code-fixer)

**File:** `lib/db/copy-count.ts:19-23`, `app/design/actions.ts:96-103,161-167`
**Issue:** `validStartedFrom` validates only that `startedFromBoard.id` is shaped like a uuid and that the name is
at most 60 characters. `copyCountIncrement(originalId)` then runs `update models set copy_count = copy_count + 1 where
id = $1` with no `is_public`/`hidden_at` condition. The comment above it says "An original deleted or hidden in the
meantime matches no row", which is true for a deleted row but false for a hidden or private one. Failure scenario: a
signed-in shaper posts a first save with `startedFromBoard: { id: "<another shaper's private board id>", name: "x" }`
(ids are visible in the Shop's URLs and in exported board files). The private board's `copy_count` rises by one per
request, the attacker's row stores an arbitrary `started_from_name` of their choosing (shown on their own rack caption
and, if they are a free shaper, in the Shop), and the Shop's "Started from" line can be made to name a board that was
never public. The ownership test (`lib/db/ownership.test.ts:597`) fences the statement to one update with no owner
named — a public/unhidden condition breaks neither rule.
**Fix:** Scope the counter to boards that are actually in the Shop, and drop the stored name when the id matches no
such row:

```ts
// lib/db/copy-count.ts
export function copyCountIncrement(originalId: string) {
  return db.update(models)
    .set({ copyCount: sql`${models.copyCount} + 1` })
    .where(and(eq(models.id, originalId), eq(models.isPublic, true), isNull(models.hiddenAt)))
    .returning({ id: models.id });
}
```

In `saveModel`, when the batch's second result is empty, follow up with `update models set started_from_id = null,
started_from_name = null where id = row.id` (or run the public check with `publicBoardById` before the batch and pass
`startedFromName` only when it resolves). Either way the browser can no longer manufacture a provenance line.

### WR-03: Display-name uniqueness folds whitespace differently in JS and in Postgres — WARNING

**Fixed:** 7328d602 (2026-12-12, gsd-code-fixer)

**File:** `lib/shop/display-name-choice.ts:24-26`, `lib/shop/display-name.ts:26`, `drizzle/0018_display_name_unique.sql`
**Issue:** The migration's index key is `lower(regexp_replace(btrim(display_name), '\s+', ' ', 'g'))`. Postgres
`btrim` with no character list strips ASCII spaces only, and its `\s` class does not include U+00A0 (no-break space) or
the other Unicode spaces. `readDisplayNameInput` rejects only `[\u0000-\u001f\u007f]`, so a no-break space passes.
Failure scenario: shaper A holds `Chris K`. Shaper B types `Chris K` (what macOS produces with Option-Space, or any
paste from a web page). JS `displayNameKey` folds both to `chris k`, but the index sees two different keys, so the insert
succeeds and the Shop now shows two visually identical makers — exactly what D-38 exists to prevent. The reverse case
also holds: a leading no-break space survives `btrim`, so ` Chris` and `Chris` are both accepted.
**Fix:** Normalise the input to ASCII spaces before any check or write, in one place:

```ts
// lib/shop/display-name.ts, before the length and blocked checks
const name = value.replace(/\s+/g, " ").trim(); // JS \s covers NBSP and the Unicode space class
```

and store `name` (not the raw value), so the database only ever sees ASCII spaces and the index's expression and
`displayNameKey` agree. Add `"Chris K"` vs `"Chris K"` to `display-name-choice.test.ts` as a collision case.

### WR-04: A report burns a rate-limit slot before the board is checked — WARNING

**Fixed:** 2da91043 (2026-12-12, gsd-code-fixer)

**File:** `app/actions/shop.ts:88-90`
**Issue:** `takeShopReportSlotForRequest(userId)` runs before `reportTargetOf(id.data)`, so a request for a private,
hidden or non-existent board (any well-formed uuid) consumes one of the shaper's five-an-hour report slots and
answers `NOT_PUBLIC`. Failure scenario: the Shop card a shaper is looking at goes private under them (the owner is
Pro and unticks it); they press Report, get the "not public" refusal, and have one fewer report for the hour even
though nothing was sent. Five such stale cards and a genuine report that follows is refused with
`too-many-reports`. The ordering also means a bogus-id loop can be used to exhaust a shaper's own budget, though only
their own.
**Fix:** Resolve the target first, then take the slot:

```ts
const board = await reportTargetOf(id.data);
if (board === null) return NOT_PUBLIC;
if (!takeShopReportSlotForRequest(userId)) return { ok: false, reason: "too-many-reports" };
```

The database read is one indexed select on a public board; the limiter still bounds the emails that actually go out,
which is what it is for.

### WR-05: `/shop?page=N` past the end runs the page query at an out-of-range offset before redirecting — WARNING

**Fixed:** 70b3d240 (2026-12-12, gsd-code-fixer)

**File:** `app/shop/page.tsx:35-38`, `lib/shop-server.ts:59-84`
**Issue:** `readShopPage(page)` computes `offset = (page - 1) * SHOP_PAGE_SIZE` from the raw page number and runs the
limit/offset query and the count before `app/shop/page.tsx` compares `page > read.pages` and redirects. `shopPageOf`
accepts any whole number, so `?page=1000000000` issues a real `OFFSET 19999999980` select (Postgres accepts it and
returns nothing) and then redirects to the last page, which runs the query again. Two round trips and an empty page
render per hit, and `clampPage` in `lib/shop/paging.ts:29` — written for exactly this — is unused by any app code.
Failure scenario: nothing a shaper sees is wrong, but a crawler or a bored visitor can double the Shop's database load
with page numbers, and the empty first result silently disagrees with the `pages` it is returned alongside.
**Fix:** Count first, clamp, then read:

```ts
// lib/shop-server.ts readShopPage
const total = await countPublicBoards();
const pages = pageCount(total);
const landed = clampPage(page, total);
if (landed !== page) return { ok: true, redirectTo: landed, ... };   // or let the page component clamp
const rows = await listPublicBoards({ limit: SHOP_PAGE_SIZE, offset: (landed - 1) * SHOP_PAGE_SIZE, viewerId });
```

or, smaller, `const landed = clampPage(page, total)` in `app/shop/page.tsx` before calling `readShopPage` using a
cheap count read. Either way `clampPage` stops being dead code.

## Info

### IN-01: `accountDeletionStatements`'s comment and `deleteAccountData`'s result still count three deletes — INFO

**Fixed:** 272bc664 (2026-12-12, gsd-code-fixer)

**File:** `lib/db/account-deletion.ts:27-34,55-58`
**Issue:** The doc comment opens "The three owner-scoped deletes" and `deleteAccountData` destructures three results,
discarding the fourth (the ratings delete). The statement itself is correct; the words and the returned
`AccountDataDeleted` are stale, so the Delete-account log line undercounts what was removed.
**Fix:** "The four owner-scoped deletes…", destructure `deletedRatings`, and add `ratings: deletedRatings.length` to the
result type.

### IN-02: Full error objects logged on the Shop's server paths — INFO

**Not fixed (orchestrator's choice)**

**File:** `app/actions/shop-board.ts:38`, `lib/shop-server.ts:49,82`, `lib/community-server.ts:130,135`
**Issue:** These log the whole error, while `lib/shop-logo-server.ts:91` in the same phase logs only `error.name` and
documents why. A `DrizzleQueryError` carries the full query text and its parameters (`Failed query: ... params: ...`),
which for the Shop reads includes the viewer's Clerk user id. Older code in the repo also logs whole errors, so this is
a consistency point rather than a new leak.
**Fix:** Pick one rule for the phase (the logo reader's `error instanceof Error ? error.name : typeof error`) and apply
it to the four new sites.

### IN-03: Unused exports — INFO

**Not fixed (orchestrator's choice)**

**File:** `lib/shop/blocked-words.ts` (`normaliseName`, `BLOCKED_WORD_SOURCE`), `lib/shop/paging.ts:29` (`clampPage`)
**Issue:** Exported but imported by no app code (tests only). `clampPage` is the fix for WR-05; the other two can be
unexported or kept as test seams, but should say so.
**Fix:** Wire `clampPage` in (WR-05); mark the blocked-words helpers `/** test seam */` or drop the export.

### IN-04: Two single-column selects of the same `user_preferences` row — INFO

**Not fixed (orchestrator's choice)**

**File:** `lib/community-server.ts:127-137`, `lib/db/queries.ts` (`readDisplayNamePreference`, `readBrandInShopPreference`)
**Issue:** The hand-off reads `display_name` and `brand_in_shop` from the same row in two queries. The separate
`.catch` handlers (a failed name read must not open the dialog, a failed brand read defaults to on) are the reason
given, but one select returning both columns can feed both outcomes.
**Fix:** One `readCommunityPreferences(userId)` returning `{ displayName, brandInShop }`; on failure set both the
`nameRead: false` and `brandInShop: null` outcomes from the single catch.

### IN-05: `deleteModel` revalidates `/` but not `/shop` — INFO

**Fixed:** 4d8795e2 (2026-12-12, gsd-code-fixer)

**File:** `app/design/actions.ts:349-362`
**Issue:** Every other visibility-changing action (`saveModel` first save, `renameModel`, `setModelPublic`,
`hideModel`) revalidates both paths; `deleteModel` only `/`. `/shop` renders dynamically (it awaits `searchParams` and
the session), so nothing stale is actually served today — but the asymmetry will bite the day the page is cached.
**Fix:** `.returning({ isPublic: models.isPublic })` and `if (row?.isPublic) revalidatePath("/shop")`.

### IN-06: Drawing formulas living in components rather than `lib/geometry` — INFO

**Not fixed (orchestrator's choice)**

**File:** `components/shop/shop-preview-drawings.tsx:38,66`, `components/bottom/top-view-art.ts` (`topViewKDots`,
`topViewBoxHeight`, `sideViewBoxHeight`)
**Issue:** `RISE_GUESS_PER_THICKNESS = 2.4` (a stand-in rocker rise when no side profile is at hand) and the
dot-scale/box-height formulas are arithmetic about the drawing, not the board, so Rule 1 does not strictly cover them,
and `top-view-art.ts` has no unit test of its own. The 2.4 is an unexplained magic number: a reader cannot tell whether
it is a measured ratio or a guess.
**Fix:** A one-line comment on where 2.4 comes from (or derive it from the preset's rocker), and a small test for
`top-view-art.ts` so a future change to the TOP VIEW's scale is caught.

### IN-07: Page-thread fallback's `afterPaint` waits on `requestAnimationFrame` — INFO

**Not fixed (orchestrator's choice)**

**File:** `components/shop/shop-wire-view.tsx:11`
**Issue:** When no `Worker` is available the wire is built on the page after `afterPaint()`, which resolves only when
a frame is painted. A preview opened in a background tab (or a tab the shaper switches away from before the fallback
runs) never paints, so the drawing waits until the tab is foregrounded. Harmless in practice — the shaper is not
looking — but worth a note since the worker path has no such dependency.
**Fix:** Race the rAF with a short `setTimeout` (say 100 ms) so the build always starts.

## Verified sound (no finding)

- `auth()` first in every action, including the stand-in branches, which only run when `!userId` and the flag gate passes.
- `isFounderClaims` checked before any parsing in `hideModel`; `canHide` is server-computed, never read from the browser.
- `isDisplayNameTaken` follows the `cause` chain up to five links; a 23505 on any other constraint is re-thrown, so a
  future unique index cannot be mislabelled "taken".
- `reservedNameAllowed` requires the primary email, `verification.status === "verified"` and an exact domain match;
  a Clerk failure logs `error.name` only and refuses.
- One rating per (board, shaper) through the composite PK; `ratingSummaryOf` recomputes from the table, never from the
  browser's optimistic figure. Own boards cannot be rated (`shopWriteTargetOf` refuses the owner).
- `hideModelById` batches the hide and the D-27 blanking of copies' `started_from_name` in one round trip.
- `importMyDesigns` saves a blocked-named import private rather than refusing it — a defensible choice (the shaper's
  own file is kept) and consistent with the "never lose a board" rule.
- Migrations 0016–0018 are additive and match `lib/db/schema.ts`; the FK on `model_ratings.model_id` cascades.
- No raw `25.4` or `10` conversion outside `lib/geometry/units.ts`; `formatLitres` is the single litres formatter.

---

_Reviewed: 2026-12-12T22:04:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Test-suite review (second reviewer, 54 files)

### Summary (tests)

The 54 files are the unit tests, the Playwright specs and helpers, and `scripts/check-preference-columns.ts` of the Community Board Shop. For every source-walking test I read the source it walks (`lib/db/shop-queries.ts`, `lib/db/shop-writes.ts`, `lib/db/shop-logo-queries.ts`, `app/actions/shop.ts`, `app/actions/shop-board.ts`, `app/actions/display-name.ts`, `lib/shop-stand-in-server.ts`, `lib/community-server.ts`, `lib/shop-server.ts`, `lib/shop-logo-server.ts`, `lib/founder.ts`, `lib/shop/rating.ts`, `lib/shop/paging.ts`, `lib/shop/blocked-words.ts`, `lib/shop/display-name-choice.ts`, `drizzle/0018_display_name_unique.sql`, both Playwright configs) and checked that each regex matches what it claims to pin and would fail on the shape it claims to forbid.

What holds up:

- No `.only`, no unconditional `.skip`, no `todo`/`fixme` in any reviewed file (the two `test.skip(!PHONE_MOVE_VIA_MENU, …)` in `board-rack-phone.spec.ts` are pre-existing and conditional on the D-11 switch).
- The owner walk (`ownership.test.ts`) does catch what it says: `app/actions/display-name.ts`'s upsert names `clerkUserId: userId`, `saveModel`'s `db.batch([insert, copyCountIncrement(startedFromId)])` matches the pinned regex exactly, `setModelPublic` is constrained on `models.id` AND `models.clerkUserId`, and the five Shop files kept out of the walk each have the named sibling proof.
- `shop-queries.test.ts` would fail on a typed `5`/`3.5` in the SQL, on a select shape naming `clerkUserId:`, on a third line mentioning `models.clerkUserId`, and on any `db.insert/update/delete/execute` in the public reads. `shop-writes.test.ts` pins `await auth()` as the FIRST await of every action, the zod check before `shopWriteTargetOf`, the report slot before the board read, the upsert's composite key, and the hide's exact two `.set` clauses.
- `display-name-action.test.ts`'s fake unique-violation error (`{ cause: { code: "23505", constraint } }`) is the real shape: Drizzle's `DrizzleQueryError` sets `this.cause`, and `NeonDbError` carries `code` and `constraint` (checked in `node_modules/@neondatabase/serverless/index.d.ts:809`). The `taken` path is therefore proven against the shape production will throw, not an invented one.
- `report-model.test.ts` fakes every neighbour but runs the real `reportModel`, so the D-34 logo line and the "no reader id in the email" rule are proven on the action itself. `shop-logo-server.test.ts` proves the Phase 19 D-05 order (Clerk asked only when switch on + logo exists; logo columns read only after Clerk says premium).
- The stand-in cannot leak into a real session: `app/actions/shop.ts`, `app/actions/display-name.ts` and `app/actions/brand-in-shop.ts` take the stand-in path only when `auth()` returns no `userId`; the e2e cookies are scoped to the suite's own `baseURL`; `shopStandInEnabled` is exhaustively tabled including `production + "1" → false`.
- `scripts/check-preference-columns.ts` is clean: every option is validated before any database work (exit 1 on an unknown one); the index is read from `pg_indexes` with a bound parameter; the five printed lines match the header's documented read-backs word for word, including the pre-migration `display_name missing, brand_in_shop missing (18 of 20 columns)` / `user_preferences_display_name_key_idx missing (expected present)` / `(1 of 6 columns)` / `model_ratings missing (0 of 5 columns)` → exit 1, and the post-migration `(20 of 20)` / `present (expected present)` / `(6 of 6)` / `(5 of 5)` → exit 0; nothing but column names, types and counts is ever printed; a thrown failure prints the error's kind and code only. No finding.
- The two `components/**` tests are run: `vitest.config.ts` includes `components/**/*.test.ts` (CLAUDE.md's "lib/**/*.test.ts" wording is out of date, not the tests).

What the suite cannot prove, said once so nobody reads the green run as more than it is: no test runs the Shop's SQL against a database. The weighted `ORDER BY`, the `count(*)`, the unique index's folding (`lower(regexp_replace(btrim(…)))`) and the real `taken` round-trip are pinned by source regexes and by `orderForShop` as a hand oracle, never by executing them. That is the project's established arrangement (no database in the suite) and not a defect of these files, but WR-02 below is where that limit matters most.

### Warnings (tests)

#### WT-01: `openShopCard` clicks a server-rendered card with no hydration guard and no retry — a pre-hydration click is a 30-second timeout, not a retry

**Fixed:** 3ddff711 (2026-12-12, gsd-code-fixer)

**File:** `e2e/helpers/shop.ts:61-68` (used by every `shop-*.spec.ts`; e.g. `e2e/shop-home.spec.ts:149`, `e2e/shop-preview.spec.ts:32`, `e2e/shop-logo.spec.ts:38`)
**Severity:** WARNING
**Issue:** The cards are server-rendered HTML (`components/shop/shop-shelf.tsx` is a Server Component) and the preview opens from a client `onClick`. Every caller first waits for `shopCards(page).toHaveCount(20)`, which is satisfied the moment the server HTML lands — before React has attached the handler. `openShopCard` then does one `card.click()` and `preview.waitFor({ state: "visible" })`. If the click lands in the hydration gap, nothing opens and the helper waits out its full timeout and fails; there is no second attempt. The project already knows this race: `e2e/helpers/settings.ts:39-60` (`openSettingsMenu`) waits for a `__reactFiber` key on the button and wraps the tap in `expect(...).toPass()` for exactly this reason, and the memory note on the RAILS sideways cliff records a spec that "raced hydration". On the busy dev server the Shop specs themselves budget 90–240 s per test, so the gap is real.
**Failure scenario:** `npm run test:e2e` on a loaded machine; `s5`/`v1`/`l1` click a card ~200 ms after the HTML paints; the preview never opens; the test fails with "waiting for locator('[data-shop-preview]') to be visible" and passes on retry — a flake that will be blamed on load.
**Fix:** Mirror `openSettingsMenu`'s pattern — gate on hydration and retry the tap until the preview appears:
```ts
export async function openShopCard(page: Page, name: string): Promise<Locator> {
  const card = shopCard(page, name);
  const preview = page.locator("[data-shop-preview]");
  await card.scrollIntoViewIfNeeded();
  await expect(async () => {
    if (await preview.isVisible()) return;
    await card.evaluate((el) => {
      if (!Object.keys(el).some((k) => k.startsWith("__reactFiber"))) throw new Error("not hydrated yet");
    });
    await card.click();
    await expect(preview).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return preview;
}
```

#### WT-02: The production spec proves "the flag is unset", not "the `NODE_ENV` guard works" — and its header claims both

**Fixed:** 19e92e6e (2026-12-12, gsd-code-fixer)

**File:** `e2e/prod/shop-stand-in.spec.ts:11-17` (header), `36-98` (every case)
**Severity:** WARNING
**Issue:** The header says the stand-in is dead in production because `playwright.prod.config.ts` strips `SHAPER_SHOP_STAND_IN` AND because the server files read the literal `process.env.NODE_ENV`. The spec can only ever observe the first: `playwright.prod.config.ts:31-35` drops the whole dev `env` block, so under `next start` the flag is simply absent and `shopStandInEnabled({ nodeEnv, flag: undefined })` is false for any `nodeEnv`. Every assertion in the file would pass identically if the `nodeEnv !== "production"` half of the guard were deleted. The `NODE_ENV` half is what protects the live site if the flag is ever set in Vercel by mistake, and it is covered only by the unit table in `shop-stand-in.test.ts:50-61` plus the source pin in WT-04 — not by this "production-build proof".
**Failure scenario:** Someone later adds `SHAPER_SHOP_STAND_IN=1` to a Vercel environment to debug a preview deployment; the only thing stopping twenty made-up boards from standing on www.shaperassistant.com is the `nodeEnv` comparison, which this spec never exercised.
**Fix:** Either (a) state plainly in the header that this spec proves the stripped-flag path and point at the unit table for the `NODE_ENV` path, or (b) add one case that runs the production server WITH the flag — a second `webServer` entry or a one-off `SHAPER_SHOP_STAND_IN=1 npx next start` step in the go-live recipe — and asserts `[data-shop-card-id^="stand-in-shop-"]` has count 0. (b) is the only thing that proves the sentence the header currently makes.

#### WT-03: The page-clamp proof assumes the dev branch holds 50 or fewer public boards

**Fixed:** b6078e78 (2026-12-12, gsd-code-fixer)

**File:** `e2e/prod/shop-stand-in.spec.ts:90-97`
**Severity:** WARNING
**Issue:** `/shop?page=999` is asserted to land on `/\/shop(\?page=1)?$/`. The real read runs against the Neon development branch (a copy of production). The header promises every case "holds whether the Shop is empty or not", but this one holds only while the Shop has at most one page: with 51+ public boards the clamp correctly redirects to `?page=2` and the spec fails. After go-live, a `Reset from parent` of the development branch brings production's public boards across, so this is a matter of time, not of a mistake. It also fails if the read errors (`read.ok === false` skips the redirect), which is a correct product behaviour the spec would report as a regression.
**Failure scenario:** The founder resets the development branch some weeks after launch; `npm run test:e2e:prod` fails on this one case; the gate is read as broken on the eve of a push.
**Fix:** Assert the clamp, not the page number: read `[data-shop-page-of]` (or the pager's absence) and check the URL's `page` equals the "of N" figure, e.g.
```ts
await expect(page).toHaveURL(/\/shop(\?page=\d+)?$/);
const pages = await page.locator("[data-shop-page-of]").textContent(); // "Page 2 of 2" or absent
const landed = Number(new URL(page.url()).searchParams.get("page") ?? "1");
expect(landed).toBe(pages ? Number(/of (\d+)/.exec(pages)![1]) : 1);
```

#### WT-04: The "literal `process.env`" pin covers one of the three files that read the Shop flag, and the "only playwright.config.ts sets the flag" walk skips the places a flag is actually set

**Fixed:** 27081155 (2026-12-12, gsd-code-fixer)

**File:** `lib/shop/shop-stand-in.test.ts:300-305`, `330-336`
**Severity:** WARNING
**Issue:** The literal-form pin reads `lib/shop-stand-in-server.ts` alone. `lib/community-server.ts:98` and `lib/shop-logo-server.ts:47` read `process.env.NODE_ENV` / the stand-in flags the same way and carry the same header promise, but no test holds them to it — a refactor to `const env = process.env` there would pass every unit test. The setter walk at 330-336 scans `app`, `lib` and `components` for `SHAPER_SHOP_STAND_IN: "1"` — none of which is where an environment variable would be set: `next.config.ts` (`env: {}`), `vercel.json`, `package.json` scripts and `scripts/` are all outside the walk. The practice-rack sibling (`rack-stand-in.test.ts:318-322`) has the same single-file pin, so this is an inherited gap, now wider because the Shop's flag is read in three files.
**Failure scenario:** A later "tidy" in `lib/community-server.ts` hoists `const { NODE_ENV, SHAPER_SHOP_STAND_IN } = process.env` to module scope; Next can no longer inline it in a client-reachable bundle; the test suite stays green.
**Fix:** Loop the pin over all three files and extend the setter walk to the root configs:
```ts
for (const file of ["lib/shop-stand-in-server.ts", "lib/community-server.ts", "lib/shop-logo-server.ts"]) {
  const source = readFileSync(join(REPO_ROOT, file), "utf8");
  expect(source, file).toContain("nodeEnv: process.env.NODE_ENV");
  expect(source, file).not.toMatch(/=\s*process\.env\b(?!\.)/);
}
const setters = [...sourceFiles("app"), ...sourceFiles("lib"), ...sourceFiles("components"), ...sourceFiles("scripts"),
  join(REPO_ROOT, "next.config.ts"), join(REPO_ROOT, "package.json"), join(REPO_ROOT, "vercel.json")]
  .filter(existsSync).filter((f) => /SHAPER_SHOP_STAND_IN\s*[:=]\s*["']1["']/.test(readFileSync(f, "utf8")));
```

#### WT-05: "The public shape carries no owner" is proven on the stand-in's fixture rows, and the real guard has a same-line loophole

**Fixed:** 3f24ce11 (2026-12-12, gsd-code-fixer)

**File:** `lib/shop/shop-source.test.ts:261-278` (test 7); `lib/db/shop-queries.test.ts:71-80`
**Severity:** WARNING
**Issue:** Test 7 JSON-stringifies `standInShopRows(51)` and `shopCardsFromRows(...)` and asserts no `user_`, `clerk`, `@`, `data:image`, `"logo"`. Those are the stand-in author's own strings; the stand-in's one owner id is `SHOP_STAND_IN_USER = "stand-in-shop-user"`, which matches none of the patterns. If `ShopRow` gained `ownerId: string` tomorrow, the fixture would fill it with that string and test 7 would still pass while the real query handed every owner id to the browser. The real protection is `shop-queries.test.ts:71-80` (exactly two lines mention `models.clerkUserId`, each the join or the `own` flag) — but that check is per LINE: `own: viewerId === null ? sql\`false\` : sql\`(${models.clerkUserId} = ${viewerId})\`, ownerId: models.clerkUserId,` on one line passes the `/\bown\s*:/` test and the count of 2.
**Failure scenario:** A debugging aid `ownerId: models.clerkUserId` added to `publicBoards`' select on the `own:` line; `shop-queries.test.ts` passes (two lines, the second has `own:`), test 7 passes (fixture), and D-22 is broken on the live Shop.
**Fix:** In `shop-queries.test.ts`, count OCCURRENCES rather than lines and assert the select shapes carry exactly one `models.clerkUserId` (inside the `own` sql):
```ts
const uses = source.match(/models\.clerkUserId/g) ?? [];
expect(uses).toHaveLength(2); // the join and the own flag
for (const shape of selectShapes(source)) {
  const inShape = shape.match(/models\.clerkUserId/g) ?? [];
  expect(inShape.length, shape.slice(0, 80)).toBeLessThanOrEqual(1);
  if (inShape.length === 1) expect(shape).toMatch(/own:\s*viewerId === null[^\n]*models\.clerkUserId[^\n]*\}\)`\s*,?\s*\n/);
}
```
And rename test 7 to say what it proves ("the stand-in's rows and cards carry no owner"), or drop its "public shape" claim.

#### WT-06: The `package.json` pin is a phase gate that outlives the phase

**Fixed:** 1a376dd0 (2026-12-12, gsd-code-fixer)

**File:** `lib/shop/shop-source.test.ts:375-414` (test 10)
**Severity:** WARNING
**Issue:** The test asserts both dependency maps equal a typed snapshot "of origin/main's of 2026-12-12". That proves Phase 21 added no package — a legitimate review question for this phase's go-live — but it ships as a permanent unit test. Every future `npm install x`, every Dependabot bump of a caret range (`next@16.3.6` → `16.3.7`, `@clerk/nextjs@^7.8.2` → `^7.9.0`) fails `npm test` with a 30-line diff and no sentence saying "update this list". `npm test` is the first gate in every go-live recipe in the project's memory, so the first unrelated bump after launch breaks it.
**Failure scenario:** A Clerk security advisory asks for `@clerk/nextjs@^7.9`; `npm install` + `npm test` fails in `shop-source.test.ts` test 10; the fixer has to work out that a Shop test owns the dependency list.
**Fix:** Either delete test 10 now that the phase's own review has confirmed it, or narrow it to the one rule the Shop actually promised — no new RUNTIME package for the Shop — by asserting a short deny-list rather than the whole map:
```ts
it("10. the Shop added no runtime package", () => {
  const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
  for (const name of Object.keys(pkg.dependencies)) expect(name).not.toMatch(/star|rating|profan|bad-?words|moderat/i);
});
```

#### WT-07: `importMyDesigns`' visibility check passes trivially if an insert has no `.returning(`

**Fixed:** 1778e092 (2026-12-12, gsd-code-fixer)

**File:** `lib/db/ownership.test.ts:546-553`
**Severity:** WARNING
**Issue:** `insert.slice(0, insert.indexOf(".returning("))` — when a `db.insert(` statement has no `.returning(`, `indexOf` is `-1` and `slice(0, -1)` is the whole remaining body minus one character, which almost certainly contains `isPublic` somewhere later (the next insert's values, say). The assertion then passes for a statement that never wrote `isPublic`. Today both inserts in `app/actions/account.ts:174,180` carry `.returning(`, so the test is right by luck of the current source, not by construction. The same idiom at `lib/db/ownership.test.ts:466` (`valuesOf`) has the same `-1` hole.
**Failure scenario:** A third insert is added to `importMyDesigns` without `.returning(` and without `isPublic` (defaulting the column) — the Phase 21 rule "visibility is written at the insert from the session's premium mark" is broken for imported boards, and this test keeps passing.
**Fix:** Bound each statement to its own text (up to the next `db.` call) before looking for the key:
```ts
const inserts = importer.split(/(?=\bdb\.(?:select|insert|update|delete)\s*\()/).filter((s) => s.startsWith("db.insert("));
expect(inserts.length).toBeGreaterThan(0);
for (const insert of inserts) {
  const values = insert.slice(insert.indexOf(".values("), insert.indexOf(")", insert.indexOf(".values(")) + 1);
  expect(values, insert.slice(0, 60)).toMatch(/\bisPublic\b/);
}
```

#### WT-08: The logo-column count's comment contradicts its own assertion

**Fixed:** 257d71d1 (2026-12-12, gsd-code-fixer)

**File:** `lib/db/shop-logo-queries.test.ts:103-104`
**Severity:** WARNING
**Issue:** The comment says "Every mention of the logo column: the three in the second select, and the one `is not null` test in the first" (four), and the assertion is `toHaveLength(2)`. The assertion is right — `/userPreferences\.brandLogo\b/` does not match `brandLogoWidth`/`brandLogoHeight` because `\b` fails before `W`/`H`, so the two matches are `brandLogo,` (line 46) and `${userPreferences.brandLogo} is not null` (line 30). The comment is wrong, and it is the comment a maintainer reads when the count changes. Anyone "fixing" the assertion to 4 to match the comment would make the test pass for a source that reads the logo column twice more (e.g. once in `shopLogoOwnerOf`, defeating Phase 19 D-05).
**Failure scenario:** `shopLogoOwnerOf` is changed to select `src: userPreferences.brandLogo` "to save a round trip"; the count becomes 3; the maintainer reads the comment, believes 4 was always intended, raises the expectation, and a free owner's 500 KB logo is read on every preview.
**Fix:** Correct the comment to match the regex: "the `is not null` test in the first select and the `src:` column in the second — `brandLogoWidth`/`Height` are not matched by `\b`."

#### WT-09: The webhook's batch mock returns three result arrays for four statements

**Fixed:** 05ea881e (2026-12-12, gsd-code-fixer)

**File:** `lib/clerk-webhook-route.test.ts:291-304`; the same shape in `lib/db/account-deletion.test.ts:68-78`
**Severity:** WARNING
**Issue:** R1 asserts the batch now carries FOUR statements (the `model_ratings` delete added) but `batchSpy.mockResolvedValue([...])` still answers THREE arrays. It passes only because `lib/db/account-deletion.ts:55` destructures three of the four results and never looks at `[3]`. The fixture no longer describes what the driver returns, so the test is no longer a faithful double: if `deleteAccountData` is later taught to report `ratings: deletedRatings.length` (the obvious next step for the "Deleted: …" line), reading `undefined.length` throws in the test and looks like a product bug when it is the mock.
**Fix:** Return four arrays in both files (`[[{ id: "a" }], [{ clerkUserId: ROUTE_USER_ID }], [{ id: "b" }, { id: "c" }], [{ modelId: "m1" }]]`) and, in `account-deletion.test.ts` 11, assert the fourth is passed through or deliberately ignored.

#### WT-10: Two assertions restate the formula under test

**Fixed:** a60cd256 (2026-12-12, gsd-code-fixer)

**File:** `lib/shop/rating.test.ts:39-40`
**Severity:** WARNING
**Issue:** `expect(one).toBeCloseTo((1 / (1 + m)) * 5 + (m / (1 + m)) * c)` and the `forty` line are the implementation of `weightedRating` typed out a second time with the same constants; they can only fail if the function stops being that expression, which is what line 24-28 and the crossing test at 45-55 already prove. The comment beside them says "The research measured 3.75 and 4.6556 … recomputed here, never transcribed" — the numbers the research actually measured are the one thing these lines do NOT check. CLAUDE.md Rule 1 is about geometry fixtures, and the Shop's score is not geometry, so this is not a Rule 1 breach; it is two lines of a test that cannot fail independently of the two lines above it.
**Fix:** Keep the `toBeLessThan` (the real property) and either delete lines 39-40 or make them the research's figures with a tolerance, so the constants are pinned by their consequence rather than their formula: `expect(one).toBeCloseTo(3.75, 2); expect(forty).toBeCloseTo(4.6556, 3);`.

#### WT-11: The hand-written-litres guard is narrower than its title

**Fixed:** bfb7ddec (2026-12-12, gsd-code-fixer)

**File:** `lib/units-isolation.test.ts:829`, `857-860`
**Severity:** WARNING
**Issue:** The test "no file other than lib/geometry/units.ts writes a litres figure by hand" matches only `toFixed(1)` followed by optional `}`/`+`/quote and then whitespace and `L`. It deliberately skips `toFixed(1)}L` (SVG `L` commands) — but with it goes a hand-written `` `${litres.toFixed(1)}L` `` (no space) that a Shop card could easily ship, and it never sees `toFixed(0)`, `Math.round(x * 10) / 10`, `${Math.round(litres)} L`, `toPrecision(`, or `Intl.NumberFormat`. The two-spelling self-check at 850-855 documents this scope honestly; the test's title does not.
**Failure scenario:** A card writes `${Math.round(card.summary.volume * 10) / 10} L`; Rule 2's one litres formatter is bypassed; this guard, and `shop-source.test.ts` test 2 (which checks only `25.4`, `toFixed(`, `toLocaleString(`), both stay green.
**Fix:** Widen the needle to any digit-producing call before ` L` and keep the SVG carve-out explicit:
```ts
const HAND_WRITTEN_LITRES = /(?:toFixed\(\d\)|toPrecision\(\d\)|Math\.round\([^)]*\)(?:\s*\/\s*10)?)\s*\}?\s*(\+\s*)?["'`]?\s*L\b(?![a-zA-Z]|-?\d)/;
```
and add `Math.round(` to the Rule 2 check in `shop-source.test.ts` test 2 so a Shop screen rounding a litre itself is named.

---

### What was looked for and not found (tests)

For the orchestrator's record, these were checked and came up clean:

- Tests that cannot fail: none beyond WT-05 (fixture-only) and WT-10 (restated formula). Every source-walk assertion was tried against the shape it forbids by reading the source it walks.
- `expect` inside an untaken branch: `e2e/prod/shop-stand-in.spec.ts:72-78` branches on card count but asserts in both arms. None elsewhere.
- Cookies or helpers that could reach a real session: the stand-in cookies are set with `url: baseURL` (the suite's own port); every action takes the stand-in only when `auth()` has no `userId`; `COMMUNITY_STAND_IN_NO_NAME_COOKIE` is read only after `standInViewer()` has already required the flag. Nothing leaks.
- Test-order dependence: every spec that writes starts its own `shaper-shop-stand-in-session` (random UUID) and the display-name specs use `projectName`'s random tag; the report limiter is keyed by that session. `shop-display-name.spec.ts` saves fixed names (`Chris K`) but those sessions are not in the no-name state, so the stand-in's index is not consulted for them — consistent with `lib/community-server.ts:68-74`.
- Hard-coded expected numbers: `formatLitres`' three values in `units.test.ts:700-706` are display-format checks (`34 → "34.0 L"`), not geometry results; `rack-stand-in.test.ts` and `shop-stand-in.test.ts` derive lengths through `inchesToMm`. No transcribed golden figure.
- `scripts/check-preference-columns.ts`: options validated first, read-only, bound parameters, exit code 1 on any shortfall including the missing index, documented read-back lines match the code's output exactly.
- The reserved-name and taken-name refusals: `display-name-action.test.ts` proves the Clerk read happens only for a reserved-pattern name, only about the session's own id, and that no `@` or session id reaches the answer or the console on any refusal.

---

_Reviewed: 2026-12-12_
_Reviewer: Claude (gsd-code-reviewer, Fable 5.1)_
_Depth: standard_


---

## Fixer's notes (gsd-code-fixer, 2026-12-12)

Where a fix differs from the report's own suggestion, and why:

- **WR-01**: the update path refuses only when the name CHANGES (`existing.name !== trimmed`) on a public board, so a board that already carries a name (an autosave of the same name) is never locked out of saving. The row is read only when the new name is blocked.
- **WR-02**: besides the counter's `is_public` / `hidden_at` condition, the first save asks `shopWriteTargetOf` (the Shop's own "is this board in the Shop?" read) BEFORE the batch and drops both the id and the name of an original that is not in the Shop, instead of a follow-up update on the new row (which would have added a second `db.update` to `saveModel` and broken the ownership walk's first-update pin). `app/design/actions.ts` joined the pinned importers of `lib/db/shop-writes.ts`.
- **WR-04**: `lib/db/shop-writes.test.ts` used to pin the slot BEFORE the board read; it now pins the board read first and the slot before the logo read, the delivery and the send.
- **WR-05**: the read answers the page it actually read (`page` is the clamped page) and `/shop` redirects when that is below the requested one; the stand-in path clamps the same way.
- **WT-11**: `toFixed(2)` is left outside the litres guard on purpose: the VOLUME calculation card and the dev-only reports under `lib/models/` show litres to two places as a measurement of the calculation. The guard now catches `toFixed(0|1)`, `toPrecision`, `Math.round(...)` and the no-space `L`, with the SVG path carve-out explicit.
- **IN-01**: the webhook's answer body and log line also gained `, ratings N` (support-facing, never shown to a shaper).
