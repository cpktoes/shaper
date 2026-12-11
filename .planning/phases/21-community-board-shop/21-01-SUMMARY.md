---
phase: 21-community-board-shop
plan: 01
subsystem: community-board-shop
status: checkpoint
tags: [shop, database, migration, home-page, preview, stand-in]
requires: []
provides:
  - migration 0016 (models' public/hidden/started-from/copy-count columns, model_ratings, user_preferences.display_name) applied to the development branch
  - lib/db/shop-queries.ts public reads (listPublicBoards, countPublicBoards, publicBoardById) with the weighted-rating order
  - lib/shop/* (copy, refusal, rating, paging, card records, dev-only stand-in)
  - lib/shop-server.ts (readShopShelf, readShopPage, readShopBoard) and app/actions/shop-board.ts openShopBoard
  - the home page's COMMUNITY BOARD SHOP shelf, /shop, the preview dialog with three drawings, Open as a Copy
  - design-store startedFromBoard (in the browser copy), ReplaceBoardDialog open-copy mode, SignInDialog title prop
  - components/bottom/top-view-art.ts and the exported TopViewDrawing
affects: [21-02, 21-03, 21-04, 21-05, 21-06, 21-07, 21-08, 21-09]
tech-stack:
  added: []
  patterns:
    - dev-only cookie stand-in for the Shop (SHAPER_SHOP_STAND_IN, set only in playwright.config.ts)
    - weighted rating (IMDb form) written once in SQL and once in TypeScript, pinned against each other
    - lazy() preview dialog behind Suspense fallback={null}
key-files:
  created:
    - drizzle/0016_community_board_shop.sql
    - lib/db/shop-queries.ts
    - lib/shop-server.ts
    - lib/shop/shop-stand-in.ts
    - components/shop/shop-shelf.tsx
    - components/shop/shop-boards.tsx
    - components/shop/shop-card.tsx
    - components/shop/shop-preview-dialog.tsx
    - components/shop/shop-preview-drawings.tsx
    - components/shop/rating-row.tsx
    - components/bottom/top-view-art.ts
    - app/shop/page.tsx
    - app/actions/shop-board.ts
    - e2e/shop-home.spec.ts
    - e2e/shop-page.spec.ts
    - e2e/shop-preview.spec.ts
  modified:
    - lib/db/schema.ts
    - lib/db/account-deletion.ts
    - components/design/design-store.tsx
    - components/bottom/bottom-top-view.tsx
    - app/page.tsx
    - components/setup/setup-screen.tsx
decisions:
  - "A Shop copy opens as a new unsaved board, so the tab band reads Untitled until its first save (the existing band rule); the board itself carries the original's name, ready for that save."
  - "Account deletion also deletes the stars the shaper gave other boards (model_ratings by clerk_user_id) in the same batch."
  - "The side view's box is reserved from a first guess (2.4 x the centre thickness) until the design lands, then takes the board's own rise."
metrics:
  duration: "about 3 hours (including two full unit-suite runs and three long browser runs)"
  completed: 2026-12-11
actuals:
  tokens: 62000
  tasks: 3
  commits: 4
---

# Phase 21 Plan 01: Community Board Shop tracer — Summary

Shared boards now stand in a COMMUNITY BOARD SHOP shelf on the home page and on a /shop page. Pressing one opens a preview with three drawings, and Open as a Copy puts it on the TEMPLATE page. All of it runs on twenty made-up boards in development and on the new database columns (applied to the development branch only).

## What changes for the shaper

- **On the home page,** below the preset cards and Open a board file…, a new COMMUNITY BOARD SHOP section appears for everyone, signed in or not.
  - On a computer the cards stand in rows: ten a row on a wide screen, seven at 1280 dots.
  - On an upright phone they form one row you swipe sideways. Two cards and part of a third show, which is the hint to swipe.
  - Each card has the board lying across the top, then four lines: its name, its length by width (`6'0" × 18 3/4"`), its litres (`27.9 L`) and its rating (`★ 4.8 (40)` or `☆ Not rated`).
- **VIEW ALL** shows when the Shop holds more than twenty boards and opens **/shop**.
  - /shop shows fifty boards a page: three a row on a phone, two on the narrowest, ten on a big screen.
  - A Home button sits above the heading, and Previous · Page 1 of 2 · Next sits under the cards.
  - A nonsense page number opens page 1, and one past the end opens the last page.
- **Pressing a card** opens a preview:
  - the board's name, who shaped it, and what it started from (when it is a copy), then its dims
  - five drawn stars, which can't be pressed yet; rating arrives in 21-03
  - "Sign in to rate" when signed out
  - one sentence, then TOP VIEW (the board from above, with its fins), SIDE VIEW · 2× HEIGHT, and BOTTOM, whose caption names the cuts (`BOTTOM · 2 cuts · 6 channels`, `BOTTOM · All flat`)
- **Open as a Copy** puts that board on the TEMPLATE page as a new, unsaved board under the same name. It asks first if a board is already in progress. The copy remembers which Shop board it came from, even across a reload. The original is never touched.
- **Closing an account** now also removes any stars that shaper gave other shapers' boards.
- **Nothing on BOTTOM looks or behaves differently.** Its drawing from below now shares its line-making with the Shop's preview.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (tracer) | Database through to a copy on TEMPLATE: schema + migration 0016, public reads, stand-in, shelf, cards, preview first slice, Open as a Copy, `startedFromBoard` | `5f1730ff` |
| 2 | `/shop`, fifty a page, the page turner, Home, the clamp | `74d92e96` |
| 3 | SIDE VIEW · 2× HEIGHT and BOTTOM drawings, fins on TOP VIEW, `top-view-art.ts`, `SignInDialog title`, Sign in to rate | `ddf68775` |
| (deviation) | Account deletion also clears `model_ratings` | `7d4f44cc` |
| 4 | Gate + pictures + this SUMMARY | (this commit) |

## The migration (applied to the development branch only)

`drizzle/0016_community_board_shop.sql`, quoted whole:

```sql
CREATE TABLE "model_ratings" (
	"model_id" uuid NOT NULL,
	"clerk_user_id" text NOT NULL,
	"stars" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_ratings_model_id_clerk_user_id_pk" PRIMARY KEY("model_id","clerk_user_id"),
	CONSTRAINT "model_ratings_stars_check" CHECK ("model_ratings"."stars" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "started_from_id" uuid;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "started_from_name" text;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "copy_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "model_ratings" ADD CONSTRAINT "model_ratings_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "models_shop_idx" ON "models" USING btree ("is_public","hidden_at","updated_at");
```

`grep -ciE 'drop|rename|alter column' drizzle/0016_community_board_shop.sql` → `0`. Every existing board reads `is_public = false`, so boards saved before the Shop stay private.

**Production is not migrated.** The founder runs `npm run db:migrate:prod` himself at 21-09, before the deploy. The change is additive, so production goes first.

### Column check (`scripts/check-preference-columns.ts`, development branch)

Before the migration (EXIT 1):

```
user_preferences: … display_name missing (18 of 19 columns)
models: locked boolean, is_public missing, … (1 of 6 columns)
model_ratings missing (0 of 5 columns)
drizzle migrations recorded: 16
```

After (EXIT 0):

```
user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text, brand_wall_logo text, brand_wall_logo_width integer, brand_wall_logo_height integer, display_name text (19 of 19 columns); extra_center_thickness_mm absent (expected absent)
models: locked boolean, is_public boolean, hidden_at timestamp with time zone, started_from_id uuid, started_from_name text, copy_count integer (6 of 6 columns)
user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
model_ratings: model_id uuid, clerk_user_id text, stars smallint, created_at timestamp with time zone, updated_at timestamp with time zone (5 of 5 columns)
drizzle migrations recorded: 17
```

The real read path (`listPublicBoards`) ran against the development branch: no error, 0 public boards. Postgres evaluated the weighted score as follows, all matching the research:

| Ratings | Score |
|---|---|
| one 5-star vote | 3.75 |
| forty 4.8s | 4.6556 |
| seventeen 5s | 4.659 |
| sixteen 5s | 4.643 |

## Measured columns per width (browser tests)

| Where | Width | Cards a row |
|---|---|---|
| Home shelf (desktop) | 1600 | 10 (`s2`) |
| Home shelf (desktop) | 1280 | 7 (`s2`), never scrolling sideways |
| Home shelf (iPhone, Pixel 7) | upright | one swiped row, each card 142 wide, the first at the 16-dot gutter; a part-card push comes to rest on a snap point (`s3`) |
| /shop (iPhone) | 390 | 3 (`p4`) |
| /shop (iPhone) | 320 | 2 (`p4`) |
| /shop (desktop) | 1600 | 10 (`p4`) |

## Founder's look: Pending

### The gate (each EXIT read in its own call)

| Command | EXIT |
|---|---|
| `npx next typegen && npx tsc --noEmit` | 0 |
| `npm run lint` | 0 (one pre-existing warning in `lib/db/import-designs-action.test.ts:42`, `_calls` unused) |
| `npm test` (run 1) | 1. 2 failures: `lib/db/account-deletion.test.ts` was a real gap, fixed in `7d4f44cc`; `lib/geometry/blank-fit.test.ts` timed out under load |
| `npm test` (run 2, after the fix) | 1. 2 failures, both `Test timed out in 5000ms` under load in files this plan never touches: `lib/geometry/blank-fit.test.ts` and `lib/geometry/rack-art.test.ts`. Run alone they pass: 2 files, 591 tests. 15,842 of the 15,846 tests passed. |
| `PW_PORT=3101 npx playwright test e2e/shop-home.spec.ts e2e/shop-page.spec.ts e2e/shop-preview.spec.ts e2e/phone-home.spec.ts e2e/board-rack.spec.ts` (three profiles) | **0** (109 passed, 107 skipped by design) |
| `PW_PORT=3101 npx playwright test e2e/bottom-belly-panel e2e/bottom-panel e2e/bottom-metric e2e/bottom-screen e2e/bottom-wings e2e/bottom-trough e2e/bottom-viewer e2e/bottom-side-view e2e/phone-bottom` (three profiles, every BOTTOM spec that draws the board from below; there is no `bottom-top-view.spec.ts`) | **0** (96 passed, 66 skipped) |

Browser runs used `IS_WEBPACK_TEST=1`, because Turbopack can't resolve `next` from this worktree's symlinked node_modules. `npm run build` and `npm run test:e2e:prod` can't run in a worktree, so they are the orchestrator's after the merge.

### The pictures (`.planning/phases/21-community-board-shop/pictures/`)

1. `21-01-home-shelf-desktop-1600.png`: the shelf at 1600, two rows of ten
2. `21-01-home-shelf-iphone.png`: the shelf on an iPhone, 2.3 cards in the swiped row
3. `21-01-shop-page-iphone.png`: /shop at 390, three a row
4. `21-01-shop-page-desktop-1600.png`: /shop at 1600 with 51 boards, ten a row, and the turner under fifty cards
5. `21-01-preview-shortboard-desktop.png`
6. `21-01-preview-shortboard-iphone.png`
7. `21-01-preview-longboard-desktop.png`
8. `21-01-preview-longboard-iphone.png`
9. `21-01-pictures-source.tar.gz`: the scratch spec that made them, archived; no loose `.ts` is left under `e2e/` or `.planning/`

The founder's answer is still to come. Approved, or the changes he asks for, will be recorded here.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Test fixtures building saved-board and settings rows lacked the new columns**
- **Found during:** Task 1 (tsc)
- **Fix:** Added the five new board columns (all at their defaults) to every hand-built row, and `displayName: null` to the settings row.
- **Files modified:** `e2e/board-file.spec.ts`, `lib/account/account-data.test.ts`, `lib/account/import-designs.test.ts`, `lib/db/import-designs-action.test.ts`, `lib/models/board-file.test.ts`
- **Commit:** `5f1730ff`

**2. [Rule 2 - Privacy] Closing an account left the stars that shaper had given other boards**
- **Found during:** Task 4 (`npm test`). The account-deletion schema scan named `model_ratings` as a new table holding an account's data.
- **Fix:** Added a fourth delete in the same single batch, so the stars go with the account. Ratings on the shaper's own boards already cascade with those boards. The webhook's spoken counts are unchanged.
- **Files modified:** `lib/db/account-deletion.ts`, `lib/db/account-deletion.test.ts`, `lib/clerk-webhook-route.test.ts`
- **Commit:** `7d4f44cc`

**3. [Rule 1 - Test expectation] The copy's tab band reads Untitled, not the board's name**
- **Issue:** The plan's proof expected the board's name in the TEMPLATE tab band. The band shows "Untitled" for every never-saved board (`bandBoardName`), and a Shop copy is a new, unsaved board.
- **Fix:** `s5` checks the band reads Untitled, and that the kept copy carries the original's name and `startedFromBoard`.
- **Commit:** `5f1730ff`

**4. [Rule 1] A source test over-reached on the shelf**
- **Issue:** `shop-stand-in.test.ts` forbade any `components/` file importing `lib/shop-server.ts`. The plan has the shelf, a Server Component, read through it.
- **Fix:** The test now forbids `shop-stand-in-server` and `shop-queries` everywhere under `components/`, and `shop-server` in browser components only.
- **Commit:** `5f1730ff`

**5. The commit trailer**
- **Issue:** Ruling 10 names `Co-Authored-By: Claude Fable 5.1`, but this plan was executed by Claude Opus 5.5.
- **What I did:** The four commits carry `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` so the history is accurate.

### Other notes

- The side view's box is reserved from a first guess at the board's rise (2.4 × its centre thickness). When the design lands (about half a second) it takes the board's real rise, so on some boards the side box can change height a little once. The top and bottom boxes are reserved exactly.
- `components/bottom/top-view-art.ts` also holds three small box-size helpers (`topViewKDots`, `topViewBoxHeight`, `sideViewBoxHeight`). They are layout in dots, not shaping maths, and they live beside the frame code they size.
- One iPhone run of `s5` hit the dev server's first compile of the lazy preview and showed the error screen. It passed alone, and in the full gate run.

## Self-Check: PASSED

- The commits exist on `worktree-agent-a25d80ef26ece53e6`: `5f1730ff`, `74d92e96`, `ddf68775`, `7d4f44cc`.
- The eight pictures and `21-01-pictures-source.tar.gz` exist in `pictures/`.
- `STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md` were not touched.
