---
phase: 21-community-board-shop
plan: 08
subsystem: community-board-shop
status: complete
tags: [shop, proofs, source-contract, production-build, ownership, rule-1, rule-2]
requires: ["21-01", "21-03", "21-04", "21-05", "21-06", "21-07", "21-10"]
provides:
  - e2e/prod/shop-stand-in.spec.ts: the Shop's test cookies proven dead in a production build (five tests; run by the orchestrator)
  - lib/shop/shop-source.test.ts: the Shop's source contract (22 cases) - Rules 1 and 2, server-only files, the word list, no owner in the public shape, the copy and the stars, no new package
  - lib/auth/open-access.test.ts: "the Shop page is a public route (Phase 21)"
  - lib/db/ownership.test.ts: app/actions/display-name.ts walked, and the five Shop files kept out of the walk named with their proofs
  - e2e/shop-preview.spec.ts: v6, the preview holds no table and only the contract's words
affects: [21-09, 21-11]
tech-stack:
  added: []
  patterns:
    - importer pins by resolving every import specifier to a repo file (a scratch script's rule, now a helper in the test)
    - the preview's words read as text nodes outside the SVGs, each held to an allow-list
key-files:
  created:
    - e2e/prod/shop-stand-in.spec.ts
    - lib/shop/shop-source.test.ts
  modified:
    - lib/auth/open-access.test.ts
    - lib/db/ownership.test.ts
    - e2e/shop-preview.spec.ts
decisions:
  - "The server-file pin allows exactly one component importer, components/shop/shop-shelf.tsx, because it is a Server Component (no use client) that reads lib/shop-server.ts on the server; every importer of every server file is also asserted not to be a client file."
  - "The glyph pin follows sketch 024, not the first draft: the pressable stars are the glyph in rating-row.tsx, the card's stars are drawn shapes, and the empty star lives in SHOP_COPY.notRated; no library star is imported anywhere."
  - "Two preview captions follow sketch 024 (Rocker · 2x height, and the 3D line) rather than the contract's SIDE VIEW row; pinned as the founder-approved words, flagged here."
  - "The ownership walk's kept-out list names five files, not four: lib/db/shop-logo-queries.ts (21-10) joins with its sibling test."
metrics:
  duration: "about 40 minutes of wall clock from the first task commit"
  completed: 2026-12-12
actuals:
  tokens: 11000   # chars/4 over the realized diff b4c2d289..HEAD (44,154 chars)
  tasks: 3
  commits: 3
---

# Phase 21 Plan 08: The Shop's promises, written down as tests - Summary

The rules the Shop promised are now tests that fail by name: the made-up boards cannot reach the live site, `/shop` is open to anyone and off the eight-screen row, no Shop screen does its own geometry or writes its own units, the blocked-word list and the founder's role stay on the server, nothing a browser receives names an owner, the preview stays a picture and a few words, and the owner-check walk knows about the display-name save. No code a shaper sees was changed.

## What changes for the shaper

Nothing visible. What is now guaranteed, and checked every time the tests run:

- A visitor to the live site never sees a made-up Shop board, a made-up Shop error, a made-up founder's Hide button or a made-up settings group, whatever test cookie their browser carries. (The check runs against a production build; the orchestrator runs it on the merged tree.)
- The Shop page opens for anyone, signed in or not. The only redirect it may carry sends a page number past the end to the last page.
- The Shop is not one of the eight screens: it is not in the top row or in the menu's eight tiles.
- A Shop screen cannot work out a measurement or write a unit of its own; every length, width and litre figure comes from the one place that owns it.
- The list of blocked words and the founder's mark never travel to a browser, and no board sent to a browser carries who made it, their account, or a logo (a maker's logo rides only on the opened preview).
- The preview holds no table and no facts line: only the name, the seven dimensions, who shaped it, the sentence, three captions, the rating and the buttons.
- No package was added.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (tracer) | The production-build spec (five tests) and the open-access case for `/shop` | `07e5d4e3` |
| 2 | The source contract (22 cases) and the preview's words case (v6, two viewers) | `103cc45b` |
| 3 | The ownership walk: `app/actions/display-name.ts` walked; five Shop files named as kept out, each with its proof | `46cac582` |

## Gate (each EXIT in its own call)

| Gate | Result |
|------|--------|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors, 1 existing warning in `lib/db/import-designs-action.test.ts`, not this plan's file) |
| `vitest run lib/auth/open-access.test.ts lib/shop/shop-source.test.ts lib/db/ownership.test.ts` | EXIT 0 - 3 files, 74 tests |
| `npx playwright test -c playwright.prod.config.ts --list e2e/prod/shop-stand-in.spec.ts` | EXIT 0 - five tests on each of the three projects (15 listed) |
| `PW_PORT=3109 npx playwright test e2e/shop-preview.spec.ts --project=desktop` | EXIT 0 - 17 passed (the two new v6 cases included) |
| same, `--project=iphone` | first run EXIT 1: 13 passed, 3 skipped, 1 failed - v1's 3D drag ("the wire view did not change within 5 s"), a pre-existing case that waits on the 3D worker under machine load; rerun alone once: EXIT 0 |
| same, `--project=android` | first run EXIT 1: 6 passed, 10 skipped, 1 failed - a8's shelf count did not reach 20 within 90 s (a load timeout in a pre-existing case); rerun alone once: EXIT 0 |

The browser runs used a `next dev --webpack` server on port 3109 (`IS_WEBPACK_TEST=1`, the config's own test-only values), because Turbopack cannot resolve `next` through a worktree's linked `node_modules`. It was stopped and the link removed afterwards.

**Not run here, the orchestrator's on the merged tree:** `e2e/prod/shop-stand-in.spec.ts` against `npm run build` and `npm run test:e2e:prod` (a build cannot run in a worktree); the full `npm test`. The spec parses and lists; its first real run is the orchestrator's.

**Red proof (Task 2 acceptance):** appending `export const redProof = (1).toFixed(1);` to `components/shop/shop-card.tsx` failed case 2 with `a Shop screen formats a unit itself: components/shop/shop-card.tsx: toFixed(`; the file was restored with `git checkout -- components/shop/shop-card.tsx` before the commit.

## Every pinned list (read from the tree on 2026-12-12 by a script that resolves each import specifier to a repo file)

**Importers of each server-only file** (non-test files under `app/`, `components/`, `lib/`, `e2e/`, `scripts/` and `proxy.ts`):

| Server file | Exact importers |
|---|---|
| `lib/founder.ts` | `app/actions/shop.ts`, `lib/shop-server.ts` |
| `lib/shop-server.ts` | `app/actions/shop-board.ts`, `app/shop/page.tsx`, `components/shop/shop-shelf.tsx` (a Server Component) |
| `lib/shop-stand-in-server.ts` | `app/actions/brand-in-shop.ts`, `app/actions/shop.ts`, `lib/shop-logo-server.ts`, `lib/shop-server.ts` |
| `lib/shop-report-server.ts` | `app/actions/shop.ts` |
| `lib/community-server.ts` | `app/actions/brand-in-shop.ts`, `app/actions/display-name.ts`, `app/layout.tsx`, `lib/shop-logo-server.ts` |
| `lib/db/shop-queries.ts` | `lib/shop-server.ts`, `lib/shop/shop-board.ts`, `lib/shop/shop-stand-in.ts` (the last two `import type`, asserted) |
| `lib/db/shop-writes.ts` | `app/actions/shop.ts` |
| `lib/shop-logo-server.ts` | `app/actions/shop-board.ts`, `app/actions/shop.ts` |
| `lib/db/shop-logo-queries.ts` | `lib/shop-logo-server.ts` |

**Importers of `lib/shop/blocked-words.ts`:** `app/actions/account.ts`, `app/design/actions.ts`, `lib/shop/display-name.ts`. **Importer of `lib/shop/blocked-words.list.ts`:** `lib/shop/blocked-words.ts`.

**`GEOMETRY_IMPORTS_ALLOWED`** (what `components/shop`, `components/community` and `app/shop` take from `lib/geometry/*`, filled from `components/shop`'s import lines):

- `bottom`: `BottomBoard`, `DEFAULT_BOTTOM`, `ResolvedBottom`, `resolveBottom`
- `bottom-side-view`: `SIDE_VIEW_ROOM_ABOVE`, `SIDE_VIEW_ROOM_BELOW`, `sideProfileRise`, `sideViewFrame`, `sideViewPaths`
- `bottom-tile-art`: `bottomTileLine`
- `design`: `DesignSummary`, `LIVE_DESIGN_RULES`, `designBottomBoard`, `designFinPlacement`, `designSideProfile`
- `fins`: `FinPlacementResult`
- `outline`: `OutlineGeometry`, `buildOutline`
- `screen-tiles`: `outlineTileArt`
- `side-profile`: `SideProfileLines`, `sideProfileLines`
- `summary-line`: `formatLengthByWidth`
- `units`: `formatLitres`
- `wire-view`: `WIRE_OPENING`, `WireModel`, `dragWireView`, `projectWire`

**Allowed `Math` calls** in those folders: `max`, `min`, `round`, `floor`, `ceil`, `abs` (the files today use `min`, `max`, `abs`, `ceil`, `round`).

**`package.json`:** both dependency maps equal `git show origin/main:package.json` read on 2026-12-12 (19 dependencies, 13 devDependencies, typed into the test as sorted `name@range` lists); the worktree's own file was identical.

**Ownership walk:** walked list gains `app/actions/display-name.ts` (export list `["saveDisplayName"]`, `await auth()` first, no owner parameter, the upsert names `clerkUserId:`). Kept out on purpose, each with its proof: `app/actions/shop.ts` and `lib/db/shop-writes.ts` (`lib/db/shop-writes.test.ts`, which names both files), `lib/db/shop-queries.ts` (`lib/db/shop-queries.test.ts`), `lib/db/shop-logo-queries.ts` (`lib/db/shop-logo-queries.test.ts`), and `lib/db/copy-count.ts` (no `clerkUserId`, exactly one `db.update(models)`, no insert, delete or select).

**Copy pin:** the ten strings the plan named (`heading`, `kicker`, `notRated`, `page.line`, `preview.sentence`, `blockedName`, `saveBox.lead`, `saveBox.link`, `settings.group`, `settings.menuSubtitle`), plus a second case (9b) covering the rest of the Copywriting Contract's strings. **`SHOP_COPY.settings.help` is deliberately not pinned:** plan 21-11 owns that string (D-36 shortens it to "Shown with your public boards."); the orchestrator adds its pin after both plans merge. `menuSubtitle` is pinned at `Units, theme, defaults, fit, name, brand` (D-37).

## Deviations from Plan

These are all where the plan's wording was written before sketch 024 or the Wave 3 files and no longer matched the tree; each pin follows what is built and what the founder approved.

**1. [Rule 1 - plan text overtaken] Server files are imported by one Server Component under `components/`**
- **Found during:** Task 2 (the importer grep).
- **Issue:** the truth says no file under `components/` imports `lib/shop-server.ts`, but `components/shop/shop-shelf.tsx` does. It has no `"use client"`: it is the home page's shelf, read on the server inside Suspense.
- **Fix:** the pin names that one server component as the only `components/` importer of `lib/shop-server.ts`, and every importer of every server file is asserted not to be a client file, which is the real boundary.
- **Files modified:** `lib/shop/shop-source.test.ts`. **Commit:** `103cc45b`.

**2. [Rule 1 - plan text overtaken] The star glyph pin**
- **Issue:** the truth wants `★` and `☆` in `rating-row.tsx`. Sketch 024 (round eight) drew the card's and preview line's stars as SVG shapes (`five-stars.tsx`); `rating-row.tsx` now holds only `★` (the pressable stars), and `☆` lives in `SHOP_COPY.notRated`.
- **Fix:** the test pins `★` in `rating-row.tsx`, `☆` at the start of `SHOP_COPY.notRated` and in `shop-copy.ts`, and no `Star`/`StarIcon` import from `lucide-react` in any Shop folder (the plan's intent: hand-built stars).

**3. [Rule 1 - plan text overtaken] The preview's captions are three, not four**
- **Issue:** the truth lists four captions with `THREE_D_COPY.previewTopView` and `SIDE VIEW · 2× HEIGHT`. The built preview (sketch 024, rounds nine and sixteen, founder-approved) has three: the 3D line, `BOTTOM · …` and `Rocker · 2× height`.
- **Fix:** v6 allows exactly those three. **This is a difference from the Copywriting Contract's `SIDE VIEW` row that the plan's ruling 8 says to report:** `SHOP_COPY.preview.rocker` and `.wire` are sketch 024's, not the contract's first draft. `lib/shop/shop-copy.ts` was not touched; case 9c pins the two sketch words by name so a change to either is a deliberate one. The UI-SPEC's contract row still reads `SIDE VIEW`; correcting that document is not this plan's.

**4. [Rule 1 - method] v6 reads text nodes, not a cloned node's `innerText`**
- **Issue:** the plan's `innerText` of a detached clone has no layout, so it comes back as one run of text with no line breaks.
- **Fix:** it walks the live dialog's text nodes (skipping anything inside an SVG) and reads each of the seven dimension cells as a caption and a value. It runs for a signed-out reader and for the founder (who also has Report Board and Hide from the Shop), and the text count is bounded (19 and 21).

**5. [Scope] Five Shop files are kept out of the walk, not four**
- 21-10's `lib/db/shop-logo-queries.ts` was added by its own truth in this plan; it is named with its sibling test.

## For 21-11 and the Wave 4 merge

- `lib/shop/shop-source.test.ts` case 9 **does not pin `SHOP_COPY.settings.help`** - add its pin (the new, shorter string) after both plans merge. Nothing else in the file touches 21-11's strings.
- `lib/db/ownership.test.ts` now walks `app/actions/display-name.ts`: every `db.select/update/delete` there must scope by `clerkUserId`, every `db.insert` must name `clerkUserId:`, and `await auth()` must come before the first database call. 21-11's action changes (the unique-name refusal, the Clerk read for the reserved name) must keep to that or this test fails by statement. The Clerk Backend read is not a `db.` call and is unaffected.
- Importer pins are written to survive 21-11: `lib/shop/display-name-choice.ts` imports nothing (so it cannot appear as an importer of anything pinned), `clerkClient` importers are not pinned anywhere, and `lib/community-server.ts` is pinned to its four current importers - 21-11's plan says no file gains an import of it. If the merged tree adds a fifth importer of any server file, the failing case prints its name.
- The prod spec asserts no `[data-display-name-group]` under the `free` cookie, which also covers the dialog 21-11 adds (the community hand-off is signed out in production).

## Known Stubs

None. Nothing here renders anything.

## Threat Flags

None. These are tests only.

## Self-Check: PASSED

- `e2e/prod/shop-stand-in.spec.ts`, `lib/shop/shop-source.test.ts`, the edited `lib/auth/open-access.test.ts`, `lib/db/ownership.test.ts` and `e2e/shop-preview.spec.ts`: all present.
- Commits `07e5d4e3`, `103cc45b`, `46cac582` exist on `worktree-agent-a804cd597793af758`.
- `git diff --stat` for this plan names nothing under `lib/export`, `lib/geometry`, `lib/shop/shop-copy.ts`, `package.json`, STATE.md or ROADMAP.md.
