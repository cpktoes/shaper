# Phase 21: Community Board Shop - Research

**Researched:** 2026-12-11
**Domain:** A public, rated gallery of saved boards inside an existing Next.js 16 / Drizzle-on-Neon / Clerk app — additive schema, a public read path that never leaks an owner, Server Actions with ownership and premium checks, pure geometry re-used for small cards and a mostly visual preview, and the browser-test seams that prove it all signed out.
**Confidence:** HIGH on everything read from this repository and measured this session; MEDIUM on the Next 16 caching advice (read from the shipped docs, not exercised); LOW only where marked `[ASSUMED]` (the Assumptions Log lists each one).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### Who is public, and boards saved before
- **D-01:** Boards saved before the Shop opens stay private. Each gets a **Make public** switch, so a shaper opts in, and nothing is published without their knowing. — **Reversibility:** one-way — once a board has been shown publicly it cannot be un-shown, so the default for existing rows must be private from the first migration.
- **D-02:** After the Shop opens, every board a free shaper saves is public. **A free shaper cannot make a board private: privacy is the Pro perk.** The save box says so plainly, with one line pointing to Pro for private boards. A free shaper can still take a board out of the Shop by deleting it.
- **D-03:** A Pro shaper's boards are private by default, and each can be made public, or private again, at any time.
- **D-04:** A board in the Shop shows no maker by default. A shaper may choose a **display name** in settings to take credit; a Pro shaper's Phase 19 brand name is offered as theirs. An account name, email or user id is never shown or sent to the page.
- **D-05:** A Pro shaper who drops back to free keeps the boards they saved as private private. Only boards saved from then on follow the free rule (D-02).

### Stars: who rates, and what "top" means
- **D-06:** Only signed-in shapers can rate: one rating per account per board, changeable later. Signed-out visitors see the stars and are asked to sign in to rate.
- **D-07:** A shaper cannot rate their own board.
- **D-08:** **"Top" is a weighted average** (a Bayesian or IMDb-style score), pulled toward the Shop's overall average until a board has enough ratings, so one 5-star vote cannot beat forty 4.8s. The card shows the plain average and the count, for example `★ 4.8 (40)`. The researcher proposes the constants.
- **D-09:** The order is rated boards by weighted score, then unrated boards, newest first.

### Tapping a board in the Shop
- **D-10:** Tapping a card opens a **preview** over the page. **Open as a copy** makes the board the shaper's own, and the original is never touched. The preview is modelled on the .brd Board file preview, but see D-14.
- **D-11:** Stars are given **in the preview only**. The small card only shows them.
- **D-12:** A copy quietly remembers which Shop board it came from: a small `Started from <name>` line on the copy, and the original keeps a count of its copies. The original's maker never learns who copied it.
- **D-13:** A signed-out visitor can open a Shop board as a copy, kept in their browser like any signed-out board. Signing in is needed only to save it or to rate.
- **D-14 (the founder's direction, 2026-12-10):** **The preview is mostly visual:**
  - the outline from above, the rocker profile from the side, the bottom contour, and so on, as in the .brd import preview;
  - far fewer words than that preview, kept "simple, interesting and editorial";
  - its tone promotes sharing ideas and kindness to the community.

  No data tables or dense facts lines: the board's name, its dims, its litres and its stars are enough words. This is a design brief for `/gsd-ui-phase 21`.

### The small cards and bad names
- **D-15:** Each small card draws the board's **outline from above**, small, beside its name, Length, Width, Volume and stars. It is drawn from the saved board, with no photos.
- **D-16:** On an upright phone the home page shows the top 20 as **one row swiped sideways**. View all shows **3 cards a row**, 2 on the narrowest phones, scrolling down, 50 to a page. A computer shows up to 10 a row.
- **D-17:** Bad names are handled three ways:
  - a **Report** button in the preview, for signed-in shapers, whose reports reach support@ by email through the existing Resend path;
  - a **Hide** control only the founder can use, which takes a board out of the Shop at once and leaves it private for its owner;
  - a **blocked-word filter** checked when a board goes public: a blocked name asks the shaper to rename it before it is shown.
- **D-18:** Signed-out visitors see the Shop: the top 20 on the home page and the View all page.

### Process
- **D-23:** Planning, research and the UI design contract for this phase run on **Fable**, once its pause ends after 4 am on Friday 2026-12-11 (the founder, 2026-12-10). Nothing for Phase 21 is planned before then.

### Folded Todos
- **`2026-11-15-community-board-rack.md`** (a community Board Rack of boards other shapers have made public).
  - Its two ways of filling the rack are both taken, as D-01 to D-03: free boards public from now on, plus opt-in.
  - Its open questions are answered: maker name (D-04), copy link (D-12), and where the rack lives (D-15, D-16, D-18).
  - Its moderation (D-17) and its public read path (D-22) are taken too.
  - Its "the same sideways rack" shape is replaced by small cards (D-15).

  Move it to completed when this phase closes.

### Claude's Discretion
These are the orchestrator's calls. The founder saw them listed and did not object; he can change them later.
- **D-19:** A new paragraph on the Privacy and Terms pages says that free boards are public and Pro boards private, what is shown (no account details), and how to take a board out (delete it, or upgrade). It is linked from the save box and shown before sign-up.
- **D-20:** Until paid tiers launch, "Pro" means the premium mark the founder sets by hand: Clerk public metadata `{"plan":"pro"}`, the one that unlocks the CAD files today.
- **D-21:** The ratings, the visibility column, the display name and the origin link are **additive** database changes. Production is migrated **before** the deploy (CLAUDE.md's rule), with the founder typing `db:migrate:prod`.
- **D-22:** The public read path returns only public, unhidden boards and only their design fields. It never returns an owner id, email or name, only the chosen display name.

### Deferred Ideas (OUT OF SCOPE)
- Comments or written reviews on a board: not asked for; a rating is stars only.
- A "most copied" order or badge. D-12 keeps the count so it is possible later.
- The founder's Featured picks, which lead the Shop. Not chosen (D-09 orders by score and then newest), but cheap to add later.

#### Reviewed Todos (not folded)
- `2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`: premium work, but about the CAD files; it belongs before M5's billing, not in the Shop.
- `2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`: .brd import work, unrelated.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (from 21-SPEC.md) | Research Support |
|----|-------------|------------------|
| R1 | Free shapers' boards are public; saved-before boards stay private until **Make public** (one-way for free); a lapsed Pro keeps private boards private. (D-01, D-02, D-05) | A §Data model (`is_public` default false on every existing row), E §Save path (the rule is decided at INSERT from the session's premium claim, never at UPDATE), M §Legal (terms.md:35 contradicts D-05 and must change). |
| R2 | A Pro shaper's boards are private by default and can be made public or private again. (D-03) | D §Actions (`setModelPublic` allows `false` only when `isPremiumClaims` is true), E. |
| R3 | 1–5 stars by a signed-in shaper, one per account per board, changeable, never on their own board; signed-out see stars and are asked to sign in. (D-06, D-07) | A (`model_ratings` keyed `(model_id, clerk_user_id)`), C §Weighted score, D (`rateModel` ownership check server-side), O (Base UI nested dialog for the sign-in ask). |
| R4 | Top 20 as small cards under Start a Board on the home page, outline from above, name, Length, Width, Volume, `★ 4.8 (40)`; Bayesian "top" then unrated newest; one swiped row on an upright phone; signed-out see them. (D-08, D-09, D-15, D-16, D-18) | B §Public read (what the list sends and what it costs), C (constants m=5, C=3.5 and the SQL order), J §Cards (`outlineTileArt` from the stored outline). |
| R5 | A View all page with Back, 50 a page with a page turner; 10 a row on a computer, 3 on a phone, 2 on the narrowest. (D-16, D-18) | B (async `searchParams`, `redirect` past the end), J (`/shop`, `shopPageOf`/`clampPage`), K (stand-in fixtures to fill two pages). |
| R6 | Tapping a card opens a mostly visual preview (outline, side profile, bottom), stars given there, **Open as a copy**, signed-out copies in the browser, `Started from`, copy count, the maker never learns who copied. (D-10 to D-14) | H §Preview drawings (proved from a snapshot with no React: 92 ms), I §Copies (store field, first save, `db.batch`), J. |
| R7 | No maker's name unless chosen; display name in settings (brand name offered to Pro); never an account name, email or id; the public read returns only public, unhidden boards and only design fields. (D-04, D-22) | B (explicit column lists, a source-contract test), L §Display name (`user_preferences.display_name`, the units upsert shape). |
| R8 | Report (signed-in, support@ by Resend), Hide (founder only), blocked-word filter at publish. (D-17) | D §Founder gate, F §Blocked words (LDNOOBW list, CC-BY-4.0, 0 false positives on 82 real names with word-boundary matching), G §Report emails (`sendWithResend`, 5 an hour). |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Directives this phase must honour; the planner should check each plan against them.

- **Rule 1 — geometry math lives in `lib/geometry/`, pure and tested.** No React, browser or database import in those files; every exported function has unit tests; expected values come from generated fixtures, never hand-typed. The Shop adds no geometry — it *reuses* `buildOutline`, `outlineTileArt`, `summarizeDesign`, `designSideProfile`, `designBottomBoard`, `resolveBottom`, `sideProfileLines`, `sideViewFrame`/`sideViewPaths`, `topViewFrame`/`topViewMap` and the `bottom-draw` path builders (all proved pure in §H).
- **Rule 2 — units through `lib/geometry/units.ts`; metric in the data.** Every card and preview number goes through `formatSummaryLine`/`formatLengthByWidth` (summary-line.ts) and the units module; litres read `x.x L` in both systems. §N recommends one `formatLitres` so five hand-written `toFixed(1) + " L"` sites become one.
- **Round only for display:** stored values are never rounded (memory rule, the founder 2026-11-05); the public read ships the stored `OutlineSpec`, not rounded points.
- **Database order:** additive changes (new nullable or defaulted columns, new tables) migrate **production first**, the founder typing `npm run db:migrate:prod` from the branch carrying the migration; the development branch is migrated during the work. Removals wait for the deploy (none here).
- **Never hand-edit `.env.local`;** never name an `.env*` file in a Bash command (sandbox rule, memory). The DB script in §How every number loads the file from inside Node exactly as `drizzle.config.ts` does.
- **Three screen switches, never conflated:** width alone picks the layout (`max-shell` 820), pointer alone picks control size and which Board Rack draws (`coarse`), height alone picks the short-screen rules. D-16's "one row swiped sideways on an upright phone" is a *width* question (the stacked layout) and the swipe-vs-hover rack kind is a *pointer* question — the Shop row should follow whichever the UI-SPEC chose and name the switch it reads.
- **Plain English for shapers** in every explanation, commit message and summary.
- **Phone chrome budget:** the swipe rack's `306` chrome and `118` caption (globals.css:204-221) are pinned by `e2e/board-rack-phone.spec.ts:206-215`; a `Started from` line changes them (§I).
- **Eight screen tiles:** `NAV_LINKS` (site-nav.tsx:33) feeds the ☰ sheet and `e2e/helpers/screens.ts:75` pins eight — `/shop` is not a design screen and must not join that list.
- **Deploy from `main` on the founder's typed word only;** nothing pushed without it (memory rule).

## Summary

The Shop is almost entirely plumbing around things the app already has. A saved board is a JSON snapshot (`models.snapshot`), and this session proved that one snapshot, parsed with `parseSnapshot`, yields the small card's outline, the four numbers and all three preview drawings (board from above with its bottom shading, the side profile, the outline) through the geometry library alone — no React, no browser — in about 92 ms for a cut bottom and 0.4 ms for just the card outline. So the cards and the preview are a question of *where* that code runs and *what* the server hands over, not of new maths. The recommendation is: the server reads only public, unhidden rows, selects explicit columns (never the owner), and for the list hands each card its stored `OutlineSpec` (225 bytes) and its four numbers (516 bytes a card, 26 KB for fifty), with the whole design (2.6 KB) fetched only when a preview opens. The ratings order is decided in SQL with the IMDb formula at `m = 5`, `C = 3.5`: one 5-star vote scores 3.75 against forty 4.8s' 4.66, and it takes seventeen perfect votes to pass them.

Four things need the founder or the planner to decide rather than discover. (1) The caption's `Started from` line costs 20.8 dots: the measured caption is 117.6 dots today (the pinned 118) and 138.4 with the line, so the swipe rack's budgets become 139 and 327, or the line is folded into the "Last touched" line. (2) The blocked-word seed list (Shutterstock's LDNOOBW English list, CC-BY-4.0, 403 entries) has zero false positives on 82 real board and blank names with word-boundary matching, but it blocks `dick` as a word, which blocks "Dick Brewer Gun" — the founder should prune the plain first names before it ships. (3) The founder's own account needs a `role: "founder"` mark in Clerk public metadata (beside `plan: "pro"`) before Hide works — a production step only he can take. (4) `terms.md:35` promises that a lapsed Pro's designs "become public again", the opposite of D-05, and must be rewritten with the Privacy paragraph.

Two repository facts shape the code more than any library choice. `lib/db/ownership.test.ts` pins the exact export list of every action file and demands that every Drizzle statement in those files scopes by `clerkUserId` — a public read by id cannot, so the Shop's reads and the two by-id writes (Hide, the copy count) live in new files `lib/db/shop-queries.ts` / `lib/db/shop-writes.ts` with their own source-contract test, and `app/actions/shop.ts` joins the pinned list. And the Neon HTTP driver has no interactive transactions, but `db.batch([...])` runs several statements as one, which is enough for "insert the copy and count it on the original" in one round trip.

**Primary recommendation:** Ship the Shop as additive columns on `models` plus one `model_ratings` table and one `display_name` column; read through explicit-column queries in `lib/db/shop-queries.ts` ordered by the SQL weighted score; draw cards from the stored `OutlineSpec` with `outlineTileArt`; build the preview from the props-fed `BottomSideView` and a props-fed `TopViewDrawing` split out of `bottom-top-view.tsx`; gate Hide on a `metadata.role === "founder"` claim read by a pure twin of `isPremiumClaims`; and prove every surface signed out through a `SHAPER_SHOP_STAND_IN` seam that `e2e/prod` shows dead.

## How every number here was produced

All scripts live under `/private/tmp/claude-501/s/886378505394/scratchpad/research21/` and were run from the repository root with `npx tsx --tsconfig ./tsconfig.json <absolute path>` (or `node` for the Playwright ones), importing repository modules by absolute path. Nothing was installed, no dev server was started, nothing in the repository changed.

| Number | Script | How |
|---|---|---|
| 9 saved boards, 2 locked, 3 owners, 3 `user_preferences` rows, newest board 2026-10-06, oldest 2026-08-27; lengths 5′:2 6′:3 7′:1 9′:1 10′:2; snapshot versions v1:4 v4:1 v5:4; snapshot 1,252 B average, 1,881 B max; longest name 52 characters; no quotes in any name | `db-counts.ts` | Loads the environment exactly as `drizzle.config.ts:18-24` does (`process.loadEnvFile` inside Node, the file never named on the command line), opens `@neondatabase/serverless`, runs read-only `SELECT`s on the development branch (host `ep-raspy-rai…`). |
| 50 boards: parse + `rackBoardFigures` 531 ms cold (10.6 ms/board), 370 ms warm; parse + `buildOutline` + `summarizeDesign` 348 ms; parse + `buildOutline` + `outlineTileArt` 21 ms; one snapshot → three drawings with a Double Concave Exit and a Rolled Belly Entry 92.4 ms; 323 silhouette points a board; React/Next modules loaded: 0 | `geometry-proof.ts` | `standInRackRows(50)` (the rack's own deterministic fixtures) → `parseSnapshot` → the live geometry functions, timed with `performance.now()`; `require.cache` searched for `node_modules/react|react-dom|next`. |
| Bytes for 50 cards: silhouette points 171,468 (3,429/board) at whole mm; path strings 285,837 (5,717/board); whole snapshots 129,849 (2,597/board); `OutlineSpec` alone 11,232 (225/board); a full card row with `OutlineSpec` + summary + rating fields 25,821 (516/board) | `geometry-proof.ts`, `sizes.ts` | `JSON.stringify(...).length` on the same 50 boards. |
| Weighted score: 1×5★ = 3.75; 40×4.8 = 4.6556; 17 perfect votes to pass forty 4.8s; alternatives for m ∈ {3,5,10}, C ∈ {3.0,3.5,4.0} | `rating.ts` | The IMDb form `v/(v+m)·R + m/(v+m)·C` evaluated directly. |
| Blocked words: 403 list entries (402 usable, 126 multi-word); 0 word-boundary false positives on 82 real names; 2 substring false positives ("Spoon", "Magic Board"); the tricky-name table in §F | `blocked-words.ts` over `ldnoobw/en` | The LDNOOBW English list fetched with `curl` into its own scratch folder; names from `BOARD_PRESETS`, `standInRackRows(16)`, `guideFixtureBoards()`, eight blank names and 42 shaper words. |
| Caption 117.6 dots without a `Started from` line, 138.4 with one | `caption-render.cjs` | Playwright `page.setContent` on the iPhone 14 profile with the caption's own class values as inline CSS (20px/1.2 name, 12px/1.4 lines, 4-dot and 8-dot gaps, a 44-dot touch button). A measurement on the founder's running dev server (`caption-measure.cjs`) timed out waiting for the home page to compile and was abandoned — this is a stand-in render, not the app's CSS. |
| Toolchain: Node v24.19.0, npm 11.17.0; `tsc`, `tsx`, `vitest`, `playwright`, `drizzle-kit`, `next`, `eslint` in `node_modules/.bin`; `next typegen` present (`node_modules/next/dist/cli/next-typegen.js`); dev server answers `HTTP 200` on `localhost:3481` in 1.7 s | shell probes | `command -v`, `ls`, `curl -w`. |
| The migration SQL in §A is **hand-written** | — | A `drizzle-kit generate` trial against a scratch schema was refused by the sandbox when creating the scratch `meta/` folder (EACCES on a path outside the repository). The planner's `npm run db:generate` writes the real file; the SQL below says what it will contain. |

Line numbers were each re-printed with `sed -n` this session before being written here.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Deciding a board's visibility at save | API / Server Action (`saveModel`) | — | The premium claim lives in the session (`auth().sessionClaims`), read server-side; a client flag could be forged. |
| Public list and by-id reads | Frontend Server (RSC, `app/page.tsx`, `app/shop/page.tsx`) | Database (SQL order, limit/offset) | The order is a SQL expression so 50-a-page paging is correct over any number of boards; the component only renders. |
| Card outline drawing | Browser (client component over `outlineTileArt`) | Frontend Server (builds `summary`) | 0.4 ms a board client-side from a 225-byte `OutlineSpec`; the litres (7 ms a board) are built once on the server. |
| Preview drawings | Browser (lazy-loaded dialog) | — | Needs pointer/resize and SVG sizing; all geometry is pure `lib/geometry`. |
| Rating, Report, Hide, Make public, display name | API / Server Actions | — | Every one re-checks `auth()` and premium/founder claims; Server Functions are reachable by direct POST (Next docs, mutating-data.md:32). |
| Copy bookkeeping (`Started from`, copy count) | Browser store (`design-store.tsx`) for the open copy; Server Action at first save | Database (`db.batch`) | Signed-out copies live in `localStorage` (`shaper-open-board`); the count is written only when a copy is actually saved. |
| Blocked-word check | API / Server Action (server-only module) | — | The list must not ship to the browser; the check runs wherever a name becomes public. |
| Report email | API (`sendWithResend`) | External (Resend) | Reuses the Contact form's delivery and rate-limit modules. |
| Legal paragraphs | CDN / Static (markdown read at request) | — | `content/legal/*.md` read by `legal-page.tsx`; anchor ids are a one-line change in `legal-document.tsx`. |

## Standard Stack

### Core (all already installed — versions read from `node_modules/*/package.json` this session)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| next | 16.3.6 `[VERIFIED: node_modules/next/package.json:3]` | App Router pages, Server Actions, `revalidatePath`, async `searchParams` | The app. |
| react | 19.2.8 `[VERIFIED: package.json]` | `<Suspense>` streaming of the Shop rows | Already in use on `app/page.tsx:36-41`. |
| drizzle-orm (`neon-http`) | 0.45.2 `[VERIFIED: node_modules/drizzle-orm/package.json:3]` | Schema, queries, `db.batch` | `lib/db/client.ts:8-14`. No interactive transactions (`neon-http/session.js:151-158` throws "No transactions support in neon-http driver"); `batch()` exists (`neon-http/driver.d.ts:27`). |
| @neondatabase/serverless | 1.1.0 `[VERIFIED: package.json:3]` | HTTP Postgres driver | Already the driver. |
| drizzle-kit | 0.31.10 `[VERIFIED]` | `npm run db:generate` / `db:migrate` | Journal's last entry is idx 15 `0015_brand_wall_logo` (`drizzle/meta/_journal.json:111-114`), so the new file is `0016_*`. |
| @clerk/nextjs | 7.8.2 `[VERIFIED]` | `auth()` → `userId`, `sessionClaims` | `lib/premium.ts:16-21` reads `metadata.plan`. |
| zod | 4.4.3 `[VERIFIED]` | Validate Server Action arguments (`stars` 1–5, page numbers, names) | Already used for the snapshot schema (`design-snapshot.ts`). |
| @base-ui/react | 1.7.0 `[VERIFIED]` | `Menu` (rack menu rows), `Dialog` (preview, nested sign-in), `RadioGroup` (five accessible stars) | `rack-card-menu.tsx:27` imports `Menu`; `node_modules/@base-ui/react/radio-group/` exists, so **no new package** is needed for a star radio group. |
| lucide-react | 1.32.0 `[VERIFIED]` | `StarIcon`, `GlobeIcon` (both present in `dist/lucide-react.d.ts`) | Icons everywhere already. |
| vitest / @playwright/test | 4.1.11 / 1.63.0 `[VERIFIED: package.json]` | Unit and browser tests | The house suites. |

### Supporting (existing in-repo modules the Shop reuses)

| Module | Purpose | When to Use |
|--------|---------|-------------|
| `lib/contact/delivery.ts` `sendWithResend(body, apiKey, fetchImpl, failureLabel)` (:80) and `resolveContactDelivery` (:44-60) | Email to support@ | The Report action. |
| `lib/contact/rate-limit.ts` `takeContactSendSlot({ store, key, nowMs, … })` (:80), `CONTACT_SEND_LIMIT = 5` (:46) | 5 sends an hour per key, in-memory | Report limit per account. |
| `lib/models/rack-stand-in.ts` `standInRackRows(count)`, `rackStandInRouteEnabled({ nodeEnv, flag })` (:42-44) | Deterministic fixture boards and the literal env gate | The Shop stand-in's boards. |
| `lib/rack-stand-in-server.ts` (`globalThis` maps, `cookies()` at :55/:78/:90/:115) | In-memory state shared by page and action | Stand-in ratings / public flags. |
| `lib/brand-server.ts:33` `brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value)` | Cookie picks a role in tests | Stand-in roles free / pro / founder. |
| `components/setup/open-board-file.tsx` (`<Suspense fallback={null}><BrdFitDialog …`) | Lazy dialog pattern | The preview dialog's load. |
| `components/3d/brd-preview-dialog.tsx:25-34` `BAND_PAD`, `CAPTION_CLASS`, `FOOTER_BUTTON_CLASS`; `components/rocker/blank-picker-dialog.tsx:92-102` `FULL_SCREEN_CLASS`, `LARGE_DIALOG_CLASS` | Dialog sizing grammar | The preview's frame. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| SQL weighted-score ordering | Order in TypeScript after reading all public rows | Simple, but wrong past one page: 50-a-page needs `LIMIT/OFFSET` over the *ordered* set. Keep a TS `orderForShop` only as the test oracle and for the stand-in. |
| Derived rating aggregates (`LEFT JOIN (SELECT model_id, sum, count … GROUP BY)`) | `rating_sum`/`rating_count` columns on `models` kept by the rate action | Counters drift without transactions; the grouped join over an indexed `model_ratings.model_id` is trivial at this scale (9 boards today). Keep `copy_count` as a counter only because D-12 asks for one and `UPDATE … SET copy_count = copy_count + 1` is atomic on its own. |
| Compute the four numbers at read (7 ms a board inside `<Suspense>`) | Store a `summary` at save time | Storing adds a write-path duty to every save and can drift from the live rules; the rack already computes at read (`rackModelsFromRows`). Revisit only if Vercel's measured time disappoints. |
| `metadata.role === "founder"` claim | `SHAPER_FOUNDER_USER_ID` env var; Clerk Organization roles (`has({ role })`) | Env var: a Clerk id in Vercel, two instances → two ids, no refresh without redeploy. Org roles: the app has no Organizations. The claim mirrors the premium mark exactly (D-20). |
| Base UI `RadioGroup` for stars | shadcn `radio-group` component (generated code over the same Base UI primitive) | shadcn's would add a generated file, not a dependency; the planner's call — the primitive is already installed either way. |

**Installation:** none. `npm view` was not needed: no package is added.

## Package Legitimacy Audit

No external package is added by this phase. Every library named above is already pinned in `package.json` and present in `node_modules` (versions read this session). The project's own recent pins (Next 16.3.6, Base UI 1.7.0) are not flagged for being recent — they are the app's current stack.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none new) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

The one *content* dependency — the LDNOOBW English word list — is data, not code: fetched once, pruned by the founder, committed under `lib/shop/` with its CC-BY-4.0 attribution in the file header (see §F).

## Architecture Patterns

### System Architecture Diagram

```
                       ┌───────────────────────── writes ──────────────────────────┐
  Save (first time) ──▶ saveModel(null, name, snapshot, startedFromBoard?)          │
                        │ auth() → premium? → is_public = !premium                  │
                        │ free & public → isBlockedName(name)? ─▶ { blocked } ──▶ dialog asks to rename
                        │ db.batch([ insert models … returning id,                  │
                        │            copyCountIncrement(startedFromBoard.id) ])    │
                        │ revalidatePath("/"), revalidatePath("/shop")             │
  Make public ────────▶ setModelPublic(id, next)  (free: next must be true; Pro: both ways; blocked name refused)
  Rate (preview) ─────▶ rateModel(id, stars 1..5)  (public & unhidden & not mine → upsert model_ratings)
  Report (preview) ───▶ reportModel(id)            (5/hour per account → sendWithResend → support@)
  Hide (founder) ─────▶ hideModel(id)              (isFounderClaims → hidden_at = now())
  Settings ───────────▶ saveDisplayName(name)      (≤32, blocked-word, upsert user_preferences)
                       └────────────────────────────────────────────────────────────┘
                                              │
                                              ▼  Neon Postgres (models, model_ratings, user_preferences)
                                              │
            ┌──────────────────── reads (lib/db/shop-queries.ts, explicit columns only) ───────────────────┐
            │ listPublicBoards({ limit, offset })  WHERE is_public AND hidden_at IS NULL                     │
            │   ORDER BY (count>0) DESC, score DESC, count DESC, updated_at DESC, id DESC                    │
            │   → server: parseSnapshot → { outline: OutlineSpec, summary } per row (7 ms/board)            │
            │ publicBoardById(id) → the design fields (2.6 KB) + rating + my own rating + display name       │
            └───────────────────────────────────────────────────────────────────────────────────────────────┘
                 │ app/page.tsx <Suspense> ShopRow (top 20)          │ app/shop/page.tsx (await searchParams → page)
                 ▼                                                    ▼
      Browser: ShopCard ── buildOutline(outline) → outlineTileArt → <svg>; formatSummaryLine; formatRatingLine
                 │ tap
                 ▼
      ShopPreviewDialog (lazy) ── by-id read → designSideProfile / designBottomBoard / resolveBottom
                 │                 → BottomSideView (props) + TopViewDrawing (props) + outline art
                 ├─ stars (RadioGroup) → rateModel | signed out → nested SignInDialog
                 ├─ Open as a copy → applyBoardFile(snapshot) + store.startedFromBoard = { id, name } → /design/outline
                 └─ Report / Hide (founder)
```

### Recommended Project Structure

```
lib/shop/
├── rating.ts              # weightedRating, orderForShop (TS oracle), formatRatingLine, SHOP_RATING_M / _C
├── rating.test.ts
├── paging.ts              # SHOP_PAGE_SIZE = 50, shopPageOf(searchParam), clampPage
├── paging.test.ts
├── blocked-words.ts       # server-only: normaliseName, isBlockedName; imports ./blocked-words.list
├── blocked-words.list.ts  # the pruned LDNOOBW entries + CC-BY-4.0 attribution comment
├── blocked-words.test.ts  # the real-name false-positive sample pinned
├── shop-copy.ts           # every string the UI-SPEC names (one place, like RACK_COPY / THREE_D_COPY)
└── shop-stand-in.ts       # shopStandInEnabled({ nodeEnv, flag }), 20 fixture boards, cookie choices
lib/db/
├── shop-queries.ts        # listPublicBoards, publicBoardById, myRatingOf — explicit columns, public+unhidden only
├── shop-writes.ts         # hideModelById, copyCountIncrement (by public id, touch one column each)
└── shop-queries.test.ts   # source contract: no `clerkUserId:` select key; every read filters isPublic + hiddenAt
lib/shop-stand-in-server.ts  # globalThis maps for stand-in ratings/public flags, cookies()
app/actions/shop.ts        # rateModel, reportModel, hideModel  (+ in ownership.test.ts's lists)
app/actions/display-name.ts# saveDisplayName (upsert like app/actions/units.ts:30-42)
app/design/actions.ts      # saveModel gains startedFrom + visibility; new setModelPublic (export list updated)
app/shop/page.tsx          # View all: await searchParams, redirect past the end, 50 a page
components/shop/
├── shop-row.tsx           # home: top 20 (swipe row on the stacked layout)
├── shop-grid.tsx          # /shop: 10 / 3 / 2 a row
├── shop-card.tsx          # outline tile + name + summary line + stars line
├── shop-preview-dialog.tsx# lazy; drawings, stars, Open as a copy, Report, Hide
├── star-rating.tsx        # Base UI RadioGroup, five radios, ★/☆
└── make-public-row.tsx    # the rack menu row(s) and the save box's one line
components/bottom/
├── bottom-top-view.tsx    # BottomTopView keeps useDesign(); TopViewDrawing + path memo take props
content/legal/privacy.md, terms.md   # UI-SPEC §L paragraphs
drizzle/0016_<name>.sql    # from npm run db:generate
e2e/shop-home.spec.ts, shop-page.spec.ts, shop-preview.spec.ts, e2e/prod/shop-stand-in.spec.ts
```

### Pattern 1: Premium and founder read from session claims, pure and twin

**What:** `lib/premium.ts:16-21` — `isPremiumClaims(claims)` returns true only when `claims.metadata.plan === "pro"` `[VERIFIED: lib/premium.ts:16-21]`. The founder mark is the same shape one key over.
**When to use:** every Server Action and every server read that must know "free / Pro / founder".
```ts
// lib/founder.ts — the twin of lib/premium.ts (same claim, one key over)
export const FOUNDER_ROLE = "founder";
export function isFounderClaims(claims: unknown): boolean {
  if (typeof claims !== "object" || claims === null) return false;
  const metadata = (claims as { metadata?: unknown }).metadata;
  if (typeof metadata !== "object" || metadata === null) return false;
  return (metadata as { role?: unknown }).role === FOUNDER_ROLE;
}
// Clerk dashboard (both instances, the founder's hand): Users → his account → Public metadata
//   {"plan":"pro","role":"founder"}
// Sessions → Customize session token already carries {"metadata": "{{user.public_metadata}}"} (Phase 19).
```
`canHide` is computed where the preview's data is read (`const { sessionClaims } = await auth(); canHide = isFounderClaims(sessionClaims)`) and handed to the client as a boolean prop; `hideModel` re-checks the claim itself. The session token refreshes about every 60 s, so the mark lands within a minute of being set `[CITED: 19-RESEARCH.md Pattern 1]`.

### Pattern 2: Ownership-scoped actions in the pinned files; public reads in their own files

**What:** `lib/db/ownership.test.ts` pins exact export lists (`:137` — `["deleteModel","duplicateModel","renameModel","saveModel","setModelLocked"]`) and walks eleven files (`:208-219`) asserting every `db.select|update|delete` carries `eq(<table>.clerkUserId, …)` and every `db.insert` sets `clerkUserId:` (`:220-247`) `[VERIFIED: lib/db/ownership.test.ts:137, 208-247]`.
**When to use:** any new Server Action. Add `app/actions/shop.ts` and `app/actions/display-name.ts` to the walked list with their export lists; keep every statement there owner-scoped (`model_ratings` and `user_preferences` rows are the caller's own). Put every read of *other people's* public rows and the two by-id writes in `lib/db/shop-queries.ts` / `lib/db/shop-writes.ts`, outside that walk, with a sibling contract test that pins what they may do instead.
```ts
// lib/db/shop-queries.ts — explicit columns, never the owner
export async function listPublicBoards(input: { limit: number; offset: number }) {
  const ratings = db
    .select({ modelId: modelRatings.modelId, sum: sql<number>`sum(${modelRatings.stars})`.as("sum"), count: sql<number>`count(*)`.as("count") })
    .from(modelRatings).groupBy(modelRatings.modelId).as("ratings");
  const count = sql<number>`coalesce(${ratings.count}, 0)`;
  const score = sql<number>`(${count}::float / (${count} + ${SHOP_RATING_M})) * coalesce(${ratings.sum}::float / nullif(${ratings.count}, 0), 0)
                          + (${SHOP_RATING_M}::float / (${count} + ${SHOP_RATING_M})) * ${SHOP_RATING_C}`;
  return db
    .select({ id: models.id, name: models.name, snapshot: models.snapshot, updatedAt: models.updatedAt,
              startedFromName: models.startedFromName, copyCount: models.copyCount,
              displayName: userPreferences.displayName, ratingSum: ratings.sum, ratingCount: ratings.count })
    .from(models)
    .leftJoin(ratings, eq(ratings.modelId, models.id))
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId)) // join key only; never selected
    .where(and(eq(models.isPublic, true), isNull(models.hiddenAt)))
    .orderBy(sql`(${count} > 0) desc`, sql`${score} desc`, sql`${count} desc`, desc(models.updatedAt), desc(models.id))
    .limit(input.limit).offset(input.offset);
}
```
The page then does `parseSnapshot(row.snapshot)` → `{ outline: fields.outline, summary: summarizeDesign(fields) }` and **drops the snapshot** before handing rows to the client (the by-id read ships it; the list never does).

### Pattern 3: Visibility decided once, at INSERT, from the session

**What:** `saveModel`'s insert (`app/design/actions.ts:124-126`) names `clerkUserId`, `name`, `snapshot`; its update (`:150-153`) sets only name/snapshot/updatedAt guarded by `locked is not true` `[VERIFIED]`. Add `isPublic: !isPremiumClaims(sessionClaims)` to the **insert only**; the update never mentions `isPublic` (D-05 falls out: a lapsed Pro's private boards stay private because nothing ever rewrites the flag on edit). `duplicateModel` (`:237-274`) and `importMyDesigns` are inserts too and take the same rule.
**When to use:** the four blocked-word call sites (first save of a free board, Make public, rename of a public board, display name) all run `isBlockedName` *before* the write and return a typed refusal rather than throwing.
```ts
export type NameRefusal = { ok: false; reason: "blocked-name" };
// saveModel: before db.batch, when the row will be public:
if (willBePublic && isBlockedName(trimmed)) return { ok: false, reason: "blocked-name" } as const;
```
`board-name-prompt.tsx:72` shows "Couldn't save — check your connection and try again." on a *throw*; a refusal must come back as a value so the dialog can show the UI-SPEC's rename line instead.

### Pattern 4: The copy's first save, counted in one round trip

**What:** `db.batch([...])` on the neon-http driver sends several statements as one non-interactive transaction (`neon-http/driver.d.ts:27`, `session.js:131`) `[VERIFIED]`.
```ts
// app/design/actions.ts (saveModel, modelId === null, startedFromBoard given)
const [rows] = await db.batch([
  db.insert(models).values({ clerkUserId: userId, name: trimmed, snapshot: envelope, isPublic,
                             startedFromId: startedFromBoard?.id ?? null, startedFromName: startedFromBoard?.name ?? null })
    .returning({ id: models.id }),
  copyCountIncrement(startedFromBoard.id), // lib/db/shop-writes.ts: update models set copy_count = copy_count + 1
                                           //   where id = $1 and is_public and hidden_at is null — touches one column
]);
```
`copyCountIncrement` lives outside `actions.ts` so the ownership walk (which inspects only `db.*(` calls in the walked file) keeps meaning "owned-table statements are owner-scoped" while the one legitimate by-id write is pinned by its own test to touch `copy_count` and nothing else.

### Pattern 5: Dev-only stand-in seam, proved dead in production

**What:** the literal gate `input.nodeEnv !== "production" && input.flag === "1"` (`lib/models/rack-stand-in.ts:42-44`), env set only in `playwright.config.ts`'s `webServer.env` (`:34-87`) and stripped by `playwright.prod.config.ts:31-35`, a cookie picking the behaviour (`lib/brand-server.ts:33`), state on `globalThis` (`lib/rack-stand-in-server.ts:36-43`), and an `e2e/prod/*.spec.ts` proving the route is a 404 in a production build (`e2e/prod/test-rack.spec.ts`) `[VERIFIED]`.
**When to use:** `SHAPER_SHOP_STAND_IN=1` + cookie `shaper-shop-stand-in` ∈ {`free`, `pro`, `founder`, unset = signed-out} feeding 20 fixture boards and in-memory ratings/public flags so every Shop surface runs signed out under the suite's fake Clerk keys.

### Anti-Patterns to Avoid
- **`db.select().from(models)` with no column list** on any Shop read — the whole row carries `clerk_user_id`. Always an explicit object.
- **Ordering in TypeScript then slicing 50** — wrong past page one. Order in SQL.
- **Deciding visibility client-side** or passing `isPublic` from the browser into `saveModel` — forgeable; derive from `sessionClaims`.
- **Letting the update path touch `is_public`** — breaks D-05 silently.
- **Re-splining or re-deriving geometry in a component** — `TopViewDrawing` and `BottomSideView` paint only; the preview feeds them `designBottomBoard`/`resolveBottom`/`sideProfileLines` output.
- **Putting a `Dialog` inside a `Menu.Popup`** — Base UI's menu typeahead swallows keystrokes (memory: `SignInDialog` inside the ☰ menu lost typing); lift any dialog beside the menu's root. A Dialog inside a Dialog is fine (`DialogPopup.d.ts:46-52` models `nested`/`nestedDialogOpen`).
- **Shipping the word list to the browser** — `lib/shop/blocked-words.ts` is imported only from Server Actions; a test greps that no client component imports it.
- **Adding `/shop` to `NAV_LINKS`** — the ☰ sheet's eight tiles are pinned (`e2e/helpers/screens.ts:75`).

## Don't Hand-Roll / Do Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Rate limiting Report | A new counter | `takeContactSendSlot` with a new `globalThis` map key (`lib/contact/rate-limit.ts:80`) | Already handles window, eviction cap, unknown keys; tested. |
| Sending the report | A new Resend call | `sendWithResend` (`lib/contact/delivery.ts:80`) + `resolveContactDeliveryForRequest` (`lib/contact-server.ts:68`) | Handles unset key, stand-in outcomes, the one log line. |
| The card outline | A new path builder | `outlineTileArt(buildOutline(outline), "lying")` (`lib/geometry/screen-tiles.ts:106-115`) | It is the ☰ tiles' own art; the viewBox pads itself. |
| The four numbers | New formatting | `summarizeDesign` → `formatSummaryLine` / `formatLengthByWidth` (`summary-line.ts:27, 72`) | Rule 2; the rack, presets and cards already agree through it. |
| Board-from-below, side view | New drawings | `bottom-draw.ts` builders + the two BOTTOM components fed by props | Phase 17's drawings, pinned by its tests. |
| A copy of a board | New reset logic | `applyBoardFile(snapshot)` (`design-store.tsx:1037-1047`) | Already clears `modelId`, `locked`, marks dirty and started. |
| Snapshot validation | Trusting JSON | `parseSnapshot` (`design-snapshot.ts:833`) | Zod-backed, versions 1–5 all read (the dev branch holds v1, v4, v5 rows). |
| Stars control | Five buttons with hand-rolled roving focus | Base UI `RadioGroup` (already installed) | Arrow keys, `radiogroup` role, one tab stop for free. |
| Accessible star glyphs | Unicode-only | `StarIcon` with `aria-label` from `formatRatingLine` | Lucide ships it; `★`/`☆` text stays for the card line as the UI-SPEC says. |

**Do hand-roll (small, pure, tested):** `weightedRating`, `orderForShop`, `formatRatingLine`, `shopPageOf`/`clampPage`, `normaliseName`/`isBlockedName`, `isFounderClaims`. Each is a few lines and a few fixtures — exactly Rule 1's shape.

**Key insight:** every hard piece of this phase (geometry, email, rate limit, snapshot parsing, dialog grammar, stand-in seams) already exists and is tested; the new code is the wiring between them plus five small pure functions.

## Answers by question

### A — Data model and migrations

**Today:** `models` (`lib/db/schema.ts:78-92`) has `id uuid`, `clerk_user_id text`, `name text`, `snapshot jsonb`, `created_at`, `updated_at`, `locked boolean` (nullable, `:90`), index `models_clerk_user_id_idx` `[VERIFIED: lib/db/schema.ts:78-92]`. `user_preferences` (`:97-154`) is keyed by `clerk_user_id` with many nullable columns including the brand's `brand_name text` (`:136`) `[VERIFIED]`. The driver is `lib/db/client.ts:8-14` (`drizzle(neon(DATABASE_URL), { schema })`) — the brief's `lib/db/index.ts` does not exist. The journal ends at idx 15 (`0015_brand_wall_logo`) `[VERIFIED: drizzle/meta/_journal.json:111-114]`.

**Add (all additive, D-21):**

| Table | Column / object | Type | Why |
|---|---|---|---|
| `models` | `is_public` | `boolean NOT NULL DEFAULT false` | D-01: every existing row private from the first migration. A default lets the old deployed code insert without naming it. |
| `models` | `hidden_at` | `timestamptz NULL` | D-17 Hide; sticky (a Pro toggling public again stays hidden); the founder un-hides by hand — no UI. |
| `models` | `started_from_id` | `uuid NULL` (no FK, or FK `ON DELETE SET NULL`) | D-12; the name below survives a deleted original. |
| `models` | `started_from_name` | `text NULL` | The `Started from <name>` line without a join. |
| `models` | `copy_count` | `integer NOT NULL DEFAULT 0` | D-12 counter; `SET copy_count = copy_count + 1` is atomic. |
| `models` | index `(is_public, hidden_at, updated_at)` | | The public read's filter + the unrated order. |
| `model_ratings` (new) | `model_id uuid REFERENCES models(id) ON DELETE CASCADE`, `clerk_user_id text`, `stars smallint CHECK 1..5`, `created_at`, `updated_at`; `PRIMARY KEY (model_id, clerk_user_id)` | | D-06 one per account per board; the PK is the upsert target; cascade on delete keeps no orphan ratings. |
| `user_preferences` | `display_name` | `text NULL` | D-04. |

Hand-written SQL the generator will produce in substance (`npm run db:generate` writes the real `drizzle/0016_*.sql` with Drizzle's own constraint names and `--> statement-breakpoint` lines):

```sql
ALTER TABLE "models" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;
ALTER TABLE "models" ADD COLUMN "hidden_at" timestamp with time zone;
ALTER TABLE "models" ADD COLUMN "started_from_id" uuid;
ALTER TABLE "models" ADD COLUMN "started_from_name" text;
ALTER TABLE "models" ADD COLUMN "copy_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "user_preferences" ADD COLUMN "display_name" text;
CREATE TABLE "model_ratings" (
  "model_id" uuid NOT NULL,
  "clerk_user_id" text NOT NULL,
  "stars" smallint NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "model_ratings_model_id_clerk_user_id_pk" PRIMARY KEY("model_id","clerk_user_id"),
  CONSTRAINT "model_ratings_stars_check" CHECK ("stars" BETWEEN 1 AND 5)
);
ALTER TABLE "model_ratings" ADD CONSTRAINT "model_ratings_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "models"("id") ON DELETE cascade;
CREATE INDEX "models_public_idx" ON "models" ("is_public","hidden_at","updated_at");
```

`[ASSUMED]` the exact generated text; `[VERIFIED]` that `0010_model_lock.sql` is one `ALTER TABLE "models" ADD COLUMN "locked" boolean;` — the same shape. The `NOT NULL DEFAULT` columns are safe under CLAUDE.md's "additive first" order for the same reason a nullable one is: the still-deployed code never names them, Postgres fills the default. The schema file must import `check`, `integer`, `primaryKey`, `smallint` from `drizzle-orm/pg-core` (it imports `uniqueIndex` at `:74` and `integer` is used at `:130`).

**Worktree flow (memory, verified pattern):** in the executor's worktree, pull the development env with `vercel env pull` (no filename on the command line), `npm run db:generate`, `npm run db:migrate` (development branch), run the suite; the founder types `npm run db:migrate:prod` from the branch **before** the merge deploys. Counts on the development branch today: **9 boards** (2 locked) from **3 owners**, 3 preference rows, snapshots v1×4, v4×1, v5×4 — every one must parse through `parseSnapshot` for the Shop (the rack already proves they do, since the rack reads the same rows).

### B — Public read path

**Two reads**, both in `lib/db/shop-queries.ts` (Pattern 2): `listPublicBoards({ limit, offset })` and `publicBoardById(id)`, plus `myRatingOf(modelId, userId)` for the preview's own star (owner-scoped, so it may live in `app/actions/shop.ts` or the same file).

**What the list sends** — measured: a card row of `{ id, name, displayName, outline: OutlineSpec, summary, ratingAverage, ratingCount, startedFromName, updatedAt }` is **516 bytes**; fifty are **25.8 KB**. Silhouette points would be 3.4 KB a board (171 KB for fifty) and path strings 5.7 KB (286 KB): **ship the `OutlineSpec` (225 bytes), build the outline in the browser** (`buildOutline` + `outlineTileArt`: 21 ms for fifty). The server's cost is `parseSnapshot` + `summarizeDesign`: **348 ms for fifty, ~140 ms for the home page's twenty**, cold, in Node 24 on this Mac — inside a `<Suspense>` so the shell streams first, as `BoardRackData` already does (`app/page.tsx:36-41`: `<Suspense fallback={<SetupScreen models={[]} />}>`) `[VERIFIED]`.

**No owner leaks:** the select object names columns; `clerk_user_id` appears only inside the `leftJoin` predicate. Prove it two ways: (1) `lib/db/shop-queries.test.ts` reads the source and asserts no `clerkUserId:` key (colon form) appears in any `select({…})`; (2) a vitest over the stand-in rows asserts `JSON.stringify(cards)` contains neither `user_` nor `clerk`.

**Caching — read from the shipped Next 16 docs:** `use cache` is a Cache Components feature and needs `cacheComponents: true` in `next.config.ts` (`use-cache.md:27-33`); this project's `next.config.ts` does not set it `[VERIFIED: next.config.ts]`. So: no `use cache`; the page is dynamic already (`auth()`), the Shop rows render per request inside `<Suspense>`, and writes call `revalidatePath("/")` (as `saveModel` does at `actions.ts:140`) **and** `revalidatePath("/shop")`. `connection()` is only for request-time code that reads no request API (`connection.md:1-20`); the Shop reads `auth()`/`cookies()` so it is not needed. `redirect()` throws `NEXT_REDIRECT` and must sit outside `try/catch` (`redirect.md:51-53, 62`). `searchParams` is a `Promise` to `await` (`page.md:67-77`). Server Functions are reachable by direct POST: validate and authorise inside every one (`mutating-data.md:32`) — zod the `stars`, the page number, the id (uuid regex as `boardIdOf`, `lib/account/import-designs.ts:68-70`).

### C — The weighted score

`score = v/(v+m)·R + m/(v+m)·C` with **m = 5, C = 3.5** (UI-SPEC §N agrees). Measured: 1×5★ → **3.75**; 40×4.8 → **4.6556**; it takes **17** perfect votes to pass forty 4.8s; 1×1★ → 3.08; two 5s → 3.93; ten 5s → 4.50. Alternatives (same script): m=3 → 13 votes to pass, m=10 → 23; C=3.0 → 21, C=4.0 → 13. m=5/C=3.5 sits in the middle and reads as "about five ratings before a board's own average counts for half".

**Define C as a constant**, not the live mean: a live mean moves every board's score whenever any rating lands, needs a subquery in the ORDER BY, and makes tests non-deterministic; 3.5 is the midpoint of 1–5 plus half a star — the Shop's expected mean until data says otherwise. Revisit when there are hundreds of ratings.

**Tie-break (D-09 extended):** `(count > 0) DESC, score DESC, count DESC, updated_at DESC, id DESC` — rated before unrated; more ratings win a tie; then newest; `id` makes it total so paging never repeats or drops a card.

**SQL vs TS:** order in **SQL** (Pattern 2) because 50-a-page paging must slice the ordered set. `lib/shop/rating.ts` exports `weightedRating(avg, count)` and `orderForShop(rows)` as the **oracle**: a vitest builds 120 random rows, orders them in TS, and asserts the SQL expression rendered through drizzle's `sql` gives the same order on the stand-in (and `rating.test.ts` pins the 3.75/4.6556/17 facts). Unrated in SQL: `coalesce(sum::float / nullif(count,0), 0)` avoids NULL×0.

`formatRatingLine(avg, count)` → `★ 4.8 (40)`; count 0 → `☆ Not yet rated` (the UI-SPEC's wording wins if it differs); one decimal, `toFixed(1)`.

### D — Server Actions and checks

| Action | File | Checks, in order |
|---|---|---|
| `saveModel(modelId, name, snapshot, startedFromBoard?)` | `app/design/actions.ts` | `auth()`; insert path: `isPublic = !isPremiumClaims(sessionClaims)`; if public → `isBlockedName` → refusal value; `db.batch` (Pattern 4). Update path unchanged (never `isPublic`). |
| `setModelPublic(modelId, next)` | `app/design/actions.ts` | `auth()`; `next === false` only when `isPremiumClaims`; `next === true` → `isBlockedName(models.name)` refusal; `update … where id & clerkUserId`; `revalidatePath("/")`, `("/shop")`. Export list at `ownership.test.ts:137` gains `"setModelPublic"`. |
| `rateModel(modelId, stars)` | `app/actions/shop.ts` | `auth()` → signed out returns `{ ok: false, reason: "signed-out" }`; zod `int 1..5`, uuid; `publicBoardById` says public+unhidden and `ownerIs(userId)` false (the owner id compared server-side, never returned); upsert `model_ratings` `onConflictDoUpdate({ target: [modelId, clerkUserId], set: { stars, updatedAt } })` — the shape of `app/actions/brand.ts:63-79` / `units.ts:30-42`. |
| `reportModel(modelId)` | `app/actions/shop.ts` | `auth()`; `takeContactSendSlot({ store: shopReportStore(), key: userId })` (5/hour); public check; `sendWithResend`. |
| `hideModel(modelId)` | `app/actions/shop.ts` | `auth()`; `isFounderClaims(sessionClaims)` else `{ ok: false, reason: "not-founder" }`; `hideModelById` (shop-writes). |
| `saveDisplayName(name)` | `app/actions/display-name.ts` | `auth()`; trim; ≤ 32; `isBlockedName`; upsert `user_preferences` (`units.ts:30-42` shape). |

**Founder gate:** the `role: "founder"` claim (Pattern 1). The alternatives and their costs are in Alternatives Considered. `canHide` reaches the page as a boolean computed in the server component that loads the preview's data; the client never decides.

### E — Save path and the free-is-public rule

Decided at INSERT (`actions.ts:124-126`) from `sessionClaims`; UPDATE (`:150-153`) never flips it (Pattern 3) → D-05 is structural. `duplicateModel` (`:237-274`, inserts with `locked: false`) and `importMyDesigns` (account.ts) follow the same insert rule — a free shaper's duplicate is public, a Pro's private; both get a pin in `ownership.test.ts`-style regexes (`:378-383` already pins `locked is not true`; add `is_public` never in any `.set({…})` of the update path).

**Four blocked-word call sites and their error shapes (one union):**

```ts
export type ShopRefusal =
  | { ok: false; reason: "blocked-name" }   // save (free, public), Make public, rename of a public board, display name
  | { ok: false; reason: "signed-out" }
  | { ok: false; reason: "not-founder" }
  | { ok: false; reason: "not-public" }      // rate/report/copy-count on a private or hidden board
  | { ok: false; reason: "own-board" }       // D-07
  | { ok: false; reason: "too-many-reports" };
```

The dialogs show the UI-SPEC's line for `blocked-name`; everything else is a quiet status line. `renameModel` (`:177-216`) gains the check only when the row is public (`select is_public … where id & clerkUserId` first).

### F — Blocked-word filter

**Seed list:** Shutterstock's LDNOOBW English list, **CC-BY-4.0** (README: "This work is licensed under a Creative Commons Attribution 4.0 International License"; LICENSE file "Attribution 4.0 International") `[VERIFIED: fetched this session]`; **403 entries, 126 multi-word**. Attribution goes in the file header of `lib/shop/blocked-words.list.ts`.

**Normalisation** (`normaliseName`): NFKD, strip combining marks, lowercase; leet map `0→o 1→i 3→e 4→a 5→s 7→t @→a $→s !→i`; everything not a–z becomes a space; three or more repeats collapse to two; split on spaces. **Match** (`isBlockedName`): an entry's token sequence must appear as **consecutive whole tokens** (word boundary), never as a substring.

**Measured on 82 real names** (4 presets, 16 stand-in rack boards, 12 GUIDE fixture boards, 8 blank names, 42 shaper words): **0 false positives** with word-boundary matching; substring matching would have hit "Spoon" and "Magic Board" and, among tricky names, Scunthorpe, Cockatoo, Assassin, Classic, Grasshopper, Bass, Titan, Cumbria, Analog, Penistone, Lightwater, Dickens, Hancock, Analysis, Essex, Sussex, Middlesex, Clitheroe, Matsushita, Mishit, Hot Water. Leet is caught both ways: "Sh1t Stick" and "a$$ hat" are blocked. **Known true-word collisions the founder must rule on:** "Dick Brewer Gun" (a real shaper's name) is blocked because `dick` is an entry; so are "Sexy Fish" (`sexy`) and "Butt Crack Swallow" (`butt`). Recommend pruning first names and mild words from the seed before it ships (Open Question 2) and pinning the 82-name sample in `blocked-words.test.ts`.

**Server-only:** imported only from `app/actions/*.ts`; a vitest greps `components/**` and `app/**/page.tsx` for the import and fails on any hit.

### G — Report emails

Reuse `sendWithResend(body, apiKey, fetch, "shop report")` (`delivery.ts:80`) with `resolveContactDeliveryForRequest()` (`contact-server.ts:68`), whose union is `{ kind: "resend"; apiKey } | { kind: "stand-in"; outcome: "sent" | "failed" } | { kind: "none" }` `[VERIFIED: lib/contact/delivery.ts:30-33]`. `kind: "none"` (RESEND_API_KEY unset, every non-production environment) → the action returns `{ ok: true, delivered: false }` and the preview's status line says the report could not be sent here — never a throw. Body: subject `Shop report: <board name>`; text: board name, board id, display name or "no display name", the `/shop` address, the time in Pacific as `sign-up-notice.ts` does — **no reporter identity** (the sign-up note's rule "never the Clerk user id", `sign-up-notice.ts:14-16`), the 5/hour limit standing in for traceability `[ASSUMED: the founder may want the reporter's email; see Assumptions]`. Rate limit: `takeContactSendSlot({ store, key: userId, nowMs: Date.now() })` with a new `globalThis.__shaperShopReports` map (`contact-server.ts:35-42` pattern) — per serverless instance, reset on cold start, exactly the Contact form's documented limitation.

### H — Preview drawings from a snapshot, no React

**Proved** (`geometry-proof.ts`): `parseSnapshot` → `buildOutline`, `designSideProfile(fields, LIVE_DESIGN_RULES)`, `designFinPlacement(fields)`, `designBottomBoard(outline, geometry, profile, placement)`, `resolveBottom(bottom, board)` → top view (`topViewFrame(board, 600, 300)`, `topViewMap`, `polylinesPathData` over `silhouette(geometry)`, `bottomShadeBands` 12 levels, `bottomContourLines` 5, `bottomPencilLines` 3, `bottomFinLines` 2), side view (`sideProfileLines(resolved, board, profile)`, `sideViewFrame(lines, { kDots: frame.k / frame.px, length }, { width: 600, height: 160 }, 4)`, `sideViewPaths` → board 6,262 B, rail 1,384 B), card art 5,691 B — **92 ms** with a Double Concave Exit and a Rolled Belly Entry; **zero** React/Next modules in `require.cache`.

**Smallest refactor:** `bottom-side-view.tsx` is **already props-fed** (`BottomSideViewProps` at `:25-35`: `lines`, `board`, `split`, `height`, `onHeight`, `boardName`); its only hooks are `useUnits()` (`:48`) and `useSectionStation()` inside `SideStationLine` (`:155`) — the preview renders it without the station line and with the shaper's system. `bottom-top-view.tsx` reads `useDesign()` at `:75` for `bottomBoard, resolvedBottom, outlineGeometry, finPlacement, outline`; `TopViewDrawing` (`:174`) is already a `memo` pure of hooks. Split: keep `BottomTopView` as the `useDesign()` wrapper and move the `useMemo` block (shade/contours/pencil/fins/frame/paths, `:81-100`) plus `TopViewDrawing` into a `TopViewFromProps({ board, resolved, outlineGeometry, finPlacement, live, system, … })` the wrapper calls with the store's own objects → **byte-identical BOTTOM output** (same inputs, same functions; `e2e/bottom-*.spec.ts` and the Phase 17 pins are the proof). **Bundle:** load `ShopPreviewDialog` lazily (`next/dynamic` or `lazy` + `<Suspense fallback={null}>`, the `BrdFitDialog` pattern in `open-board-file.tsx`) so `bottom-draw.ts` and `side-profile.ts` leave the home page's first load; the card needs only `screen-tiles.ts` + `outline.ts`.

### I — Open as a copy and `Started from`

- **Store:** `applyBoardFile(snapshot)` (`design-store.tsx:1037-1047`) already resets `modelId: null, locked: false, boardStarted: true, dirty: true` `[VERIFIED]`. Add a session field **`startedFromBoard: { id: string; name: string } | null`** — not `startedFrom`: `design-store.tsx:351` already has `function startedFrom(prev, liveTips)` (tips baking) `[VERIFIED]`. It is bookkeeping like `modelId`, so it is **not** in `designSnapshotFields`; it rides in `shaper-open-board` beside `modelId/ownerId/locked/dirty` (`open-board.ts:59-68`) so a signed-out copy survives a reload (D-13).
- **First save:** `saveForFirstTime` (`design-store.tsx:1973-1978`) calls `saveModel(null, name, {...})` → add the fourth argument; Pattern 4 writes `started_from_*` and increments the original's `copy_count` in one `db.batch`. `applyModel` (reopening a saved copy) reads `started_from_name` back for the rack caption and the top bar.
- **Deleted or hidden original:** `started_from_name` is text, so the line survives; `copyCountIncrement` is scoped `is_public AND hidden_at IS NULL`, so a hidden/private original is not counted (and the copy is still saved — the batch's second statement updating zero rows is not an error).
- **Caption budget:** the rack caption measures **117.6 dots** today — name 24 + 4 + line 16.8 + 4 + line 16.8 + 8 + a 44-dot touch button — the pinned **118** (`globals.css:221` `--rack-swipe-h: calc(var(--rack-swipe-r) + 16px + 24px + 118px)`); with a `mt-1 text-xs leading-[1.4]` `Started from` line it is **138.4** → budgets **139** and **327** (the `306` at `globals.css:204, 213` and the iPhone guard at `e2e/board-rack-phone.spec.ts:206-215`). The cost is 21 dots off the boards' drawn height on an upright phone. Alternative: fold it into the last-touched line (`Last touched Oct 4, 2026 · Started from Fish`, truncating) at no cost. Open Question 1.

### J — Cards, home row, `/shop`

- `outlineTileArt(buildOutline(outline), "lying")` (`screen-tiles.ts:106-115`) uses `silhouette` + `centreCloseStation`, so swallow/diamond/round-nose closure is already right (it is the ☰ tile art). 323 points a board; a 142-dot card draws it in one `<path>`.
- **Home placement:** `components/setup/setup-screen.tsx` — `<BoardRack …>` then `data-setup-column` (`:166`) with the `Shape a New Board` `<h1>`, the preset grid and `<OpenBoardFile>` (`:182`); the UI-SPEC's "under Start a Board" row goes inside that column after the presets and before `<OpenBoardFile>`, in the column's width (the rack's own `data-rack-block` is wider on a big screen). Cards must not contain the text "Start Shaping" (`e2e/phone-home.spec.ts:442` counts four).
- **`/shop`:** `app/shop/page.tsx` with `searchParams: Promise<{ page?: string | string[] }>`; `shopPageOf` reads the first value, whole number ≥ 1 else 1 (the `?boards=` rule at `rack-stand-in.ts:46-48`); if `offset >= total` and page > 1 → `redirect("/shop?page=<last>")` outside any `try`. Back = a `Link` to `/`, not `router.back()` (a fresh tab has no history). Not in `NAV_LINKS`; `lib/auth/open-access.test.ts` needs a case that `/shop` renders signed out (its pattern: route gating pinned by reading `proxy.ts`, which has no `.protect()` `[VERIFIED: proxy.ts]`).
- **Pinned things that change:** `e2e/board-rack-phone.spec.ts:856` menuitems `["Rename","Duplicate",RACK_COPY.saveAsFile,"Delete"]` and `:858` menuitemcheckbox `["Lock board"]`; `e2e/board-rack.spec.ts:471-475` reads the row list — a `Make public` row (a `Menu.Item` for free, one-way; a `Menu.CheckboxItem` for Pro) changes both pins. The UI-SPEC's row order Rename · Duplicate · Save board as file… · Make public · Lock board · Delete is a two-line change in `rack-card-menu.tsx:123-147`.

### K — The stand-in seam `SHAPER_SHOP_STAND_IN`

Pattern 5. `lib/shop/shop-stand-in.ts`: `shopStandInEnabled({ nodeEnv, flag })` (the literal at `rack-stand-in.ts:42-44`); `SHOP_STAND_IN_COOKIE = "shaper-shop-stand-in"`, choices `free | pro | founder` (unset = signed-out); **20 fixture boards** built like `standInRackRows` from `presetDesignFields(BOARD_PRESETS[i])` with lengths overridden, including a **4′0″** and a **12′0″**, a swallow (the Fish), a winged board (`nextWing` from `lib/geometry/wings.ts` as `phase16WingBoards` does), one cut bottom (`pickCut`), `STAND_IN_LONG_NAME` (45 chars) and a 60-character name, and names with `'` and `"` (`Grom Stick 5'2"` already). Ratings and public flags on `globalThis.__shaperShopRatings` etc. (`rack-stand-in-server.ts:36-43` shape); actions short-circuit to the stand-in when enabled exactly as `renameModel` does at `actions.ts:188` (`if (await saveStandInName(…)) return`). `playwright.config.ts:34-87` gains `SHAPER_SHOP_STAND_IN: "1"`; `playwright.prod.config.ts:31-35` already strips the env block; `e2e/prod/shop-stand-in.spec.ts` proves a production build shows **no Shop cards without a database** and no stand-in text (the `test-rack.spec.ts` shape). In-memory saves (`saveForFirstTime` signed out under the stand-in) go to a `globalThis` map so the "copy count rose" test can read it back through the stand-in list.

### L — Display name

`user_preferences.display_name text` (A). `saveDisplayName` upserts like `app/actions/units.ts:30-42` (`.onConflictDoUpdate({ target: userPreferences.clerkUserId, set: … })`) `[VERIFIED pattern: brand.ts:63-79]`. Field grammar: the brand section's (`your-brand-section.tsx:302` `flex flex-col gap-3`, commit on blur and Enter); a Pro shaper sees a `Use my brand name` button that copies `brand_name` (`schema.ts:136`) into the field — the brand name is itself only on a Pro account (`brandWriteAllowed`, `brand/brand-write.ts:12-14`). Max **32** characters, trimmed, `isBlockedName` refusal shown inline. The public read JOINs `user_preferences` on the owner id and selects **only** `display_name` (Pattern 2). Settings subtitle `components/settings-menu.tsx:93` `Units, theme, makers, fit, tips, brand` → add `name` (the UI-SPEC's words win). The section sits after the hairline at `app-settings-dialog.tsx:367` beside `<YourBrand` (`:369`).

### M — Legal pages

`legal-document.tsx:45` renders `h2: ({ children }) => <h2 className={SECTION}>{children}</h2>` — **no id** `[VERIFIED]`. Adding `id={slugify(childrenText)}` is safe: `e2e/legal-pages.spec.ts:50-51` compares heading *text* to `legalOutline` (`lib/legal/documents.ts:42-48`), and `:63` counts six table rows — neither reads ids. Then `/privacy#your-designs` works from the save box. **D-05 check:** `terms.md:33` "Free accounts: designs are public." and `:35` "Paid accounts: designs are private. … If a paid plan ends, your designs become public again" — the last clause contradicts D-05 and must be replaced with UI-SPEC §L's paragraphs (`privacy.md:16` too). The headings are read from the markdown, so a new `## ` heading changes the `legalOutline` the spec reads — fine, as long as the paragraphs are added under existing headings or the spec's expectations follow the file.

### N — Rule 2 and `formatLitres`

`formatSummaryLine` (`summary-line.ts:27-43`) and `formatLengthByWidth` (`:72-75`) are the card line; Rule 2 confirmed. **Five hand-written litres sites, each verified this session:** `lib/geometry/summary-line.ts:28` ``const litresPart = `${summary.volumeLitres.toFixed(1)} L`;``, `lib/geometry/blank-reasons.ts:708`, `lib/geometry/guide-volume.ts:127` (`quickLitres`), `components/print-sheets/order-form-words.ts:43` (`volumeLitresText`), `components/template/build-template-pdf.ts:866` (`Volume ${…toFixed(1)} L`). **Recommend** `export function formatLitres(litres: Litres): string { return `${litres.toFixed(1)} L`; }` in `lib/geometry/units.ts` and routing all five through it. **Digest risk: none** — the output string is identical, so the Phase 19/20 printed-sheet golden digests (`scripts/extract-phase19-free-sheet-golden.ts`, `extract-phase20-wireframe-digests.ts`) do not move; `lib/units-isolation.test.ts`'s `PRINT_SURFACE_DISPLAY_FILES` ledger must keep listing the two print files and will see the new import as a units import (its `importsUnitsModule` check). Do it in its own small plan so a digest surprise is isolated.

### O — Risks and pitfalls (see also Common Pitfalls below)

Next 16: `searchParams` is a Promise; `redirect` outside `try`; no `use cache` without `cacheComponents`; Server Functions are public POST endpoints. Drizzle/Neon: no interactive transactions, use `db.batch`; the upsert needs the composite PK as target. In-memory limits are per instance. Optimistic stars: React 19 `useOptimistic`/`useActionState` (mutating-data.md:337-377) — show the tapped star at once, roll back on a refusal. Clerk in actions: `await auth()` first, always (ownership test). XSS: board names render as text nodes (React escapes); `aria-label`s built from names are attribute values React also escapes — never `dangerouslySetInnerHTML`. Base UI: nested Dialog fine, Dialog-in-Menu not. `.brd` export: untouched — the Shop reads snapshots and never writes `lib/export/*` (pin: `lib/export/brd.test.ts` unchanged, and no Shop file imports `lib/export`).

### P — Environment and commands

| Step | Command (from the main checkout or the worktree, absolute paths, no `cd`) |
|---|---|
| Unit | `npm test` (vitest, `lib/**/*.test.ts`) — single file: `node_modules/.bin/vitest run lib/shop/rating.test.ts` |
| Types | `npx tsc --noEmit` (tsc 5.x in `node_modules/.bin`); in a fresh worktree first `npx next typegen` (present: `node_modules/next/dist/cli/next-typegen.js`) |
| Lint | `npm run lint` |
| Browser, scoped | `PW_PORT=31xx npx playwright test e2e/shop-home.spec.ts --project=iphone` (also `android`, `desktop`; projects at `playwright.config.ts:98-105`). `IS_WEBPACK_TEST=1` appears in earlier plans but **no file in the repository reads it** (grep this session) — harmless, optional. |
| Production build + dead seams | `npm run build && npm run test:e2e:prod` from the **main checkout** (`package.json:22`; Turbopack will not resolve `next` in a worktree — CLAUDE.md) |
| Dev DB migration in the worktree | `vercel env pull` (no filename on the command line) → `npm run db:generate` → `npm run db:migrate` |
| **Blocking checkpoints for the founder** | (1) `npm run db:migrate:prod` from the branch, before the merge; (2) Clerk dashboard, both instances: his account's public metadata `{"plan":"pro","role":"founder"}`; (3) his typed word before anything is pushed. |

One running dev server holds `.next/dev/lock` (pid 25149, `localhost:3481`, answers 200) — never a second one in this checkout; executors use worktrees with their own ports. `timeout(1)` does not exist on this Mac (`command not found`) — scripts must not rely on it.

## Common Pitfalls

### Pitfall 1: The ownership test rejects the public read
**What goes wrong:** a `db.select` of other people's public boards cannot carry `eq(models.clerkUserId, userId)`; put in any walked file it fails `ownership.test.ts:220-247`.
**How to avoid:** Pattern 2 — `lib/db/shop-queries.ts` / `shop-writes.ts` with their own contract test; `app/actions/shop.ts` added to the walked list with an exact export list.
**Warning signs:** `expected at least one db call` or `does not scope by clerkUserId` in `npm test`.

### Pitfall 2: Visibility flipped by an edit
**What goes wrong:** adding `isPublic` to the update `.set({…})` (or recomputing it on autosave) makes a lapsed Pro's private boards public on their next edit — D-05 broken silently.
**How to avoid:** `isPublic` only in inserts; a regex pin on the update path like `:378-383`.

### Pitfall 3: Paging over a TypeScript sort
**What goes wrong:** reading all public rows, sorting in TS and slicing 50 is fine on page 1 and wrong for page 2 the moment two reads disagree.
**How to avoid:** the SQL ORDER BY with a total tie-break (`id DESC`); TS `orderForShop` is the oracle only.

### Pitfall 4: The caption budget
**What goes wrong:** a new caption line overflows the pinned 118 and the iPhone guard at `board-rack-phone.spec.ts:206-215` fails, or the boards draw 21 dots shorter without anyone deciding so.
**How to avoid:** Open Question 1 decided first; one plan changes `globals.css:204/213/221` and the spec together.

### Pitfall 5: The word list in the client bundle
**What goes wrong:** importing `isBlockedName` into a client component for "instant feedback" ships 400 obscenities to every browser.
**How to avoid:** server-only module; the check runs in the action; a grep test.

### Pitfall 6: `"Start Shaping"` or an eighth-tile change
**What goes wrong:** card text containing "Start Shaping" breaks `phone-home.spec.ts:442`; adding `/shop` to `NAV_LINKS` breaks `screens.ts:75`.
**How to avoid:** the UI-SPEC's card words; `/shop` reached from the row's View all and Back only.

### Pitfall 7: Hidden name lives on in copies
**What goes wrong:** a board hidden for its name still shows that name in copies' `Started from` lines.
**How to avoid:** accept and document (the filter runs at publish; Hide is for what it missed), or have `hideModelById` also null `started_from_name` where `started_from_id` matches — the planner's call; cheap either way.

### Pitfall 8: The stand-in bleeds into production
**What goes wrong:** a non-literal gate (`process.env.NODE_ENV !== "production" || …`) or a stand-in branch reached without the env.
**How to avoid:** copy `rackStandInRouteEnabled` literally; `e2e/prod/shop-stand-in.spec.ts`.

## Code Examples

### Rating line and score (`lib/shop/rating.ts`)
```ts
// Source: this session's rating.ts, values measured
export const SHOP_RATING_M = 5;
export const SHOP_RATING_C = 3.5;
export function weightedRating(average: number, count: number): number {
  if (count === 0) return SHOP_RATING_C;
  return (count / (count + SHOP_RATING_M)) * average + (SHOP_RATING_M / (count + SHOP_RATING_M)) * SHOP_RATING_C;
}
export function formatRatingLine(average: number | null, count: number): string {
  return count === 0 || average === null ? "☆ Not yet rated" : `★ ${average.toFixed(1)} (${count})`;
}
// test pins: weightedRating(5,1) === 3.75; weightedRating(4.8,40) ≈ 4.6556; 17 is the first n with weightedRating(5,n) > weightedRating(4.8,40)
```

### Page number (`lib/shop/paging.ts`)
```ts
export const SHOP_PAGE_SIZE = 50;
export function shopPageOf(raw: string | string[] | undefined): number {
  const first = Array.isArray(raw) ? raw[0] : raw;
  return first !== undefined && /^\d+$/.test(first) && Number(first) >= 1 ? Number(first) : 1; // the ?boards= rule, rack-stand-in.ts:46-48
}
export function clampPage(page: number, total: number): number {
  return Math.min(page, Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE)));
}
```

### The View all page (`app/shop/page.tsx`)
```tsx
// Source: node_modules/next/dist/docs … page.md:67-77 (searchParams is a Promise), redirect.md:51-53 (outside try)
export default async function ShopPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const wanted = shopPageOf((await searchParams).page);
  const total = await countPublicBoards();
  const page = clampPage(wanted, total);
  if (page !== wanted) redirect(page === 1 ? "/shop" : `/shop?page=${page}`);
  const rows = await listPublicBoards({ limit: SHOP_PAGE_SIZE, offset: (page - 1) * SHOP_PAGE_SIZE });
  const cards = rows.map(toShopCard); // parseSnapshot → { outline, summary }; drops snapshot
  return <ShopGrid cards={cards} page={page} total={total} />;
}
```

### A card's drawing (client)
```tsx
// Source: lib/geometry/screen-tiles.ts:106-115
const art = useMemo(() => outlineTileArt(buildOutline(card.outline), "lying"), [card.outline]);
<svg viewBox={art.viewBox} aria-hidden><path d={art.board} fill="var(--outline-board-fill)" stroke="var(--outline-ink)" /></svg>
<span>{formatSummaryLine(card.summary, system)}</span>
<span aria-label={ratingLabel}>{formatRatingLine(card.ratingAverage, card.ratingCount)}</span>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `middleware.ts` | `proxy.ts` with `clerkMiddleware()` and no `.protect()` | Next 16 | `/shop` is open like every route; nothing to gate. |
| Sync `searchParams` | `await searchParams` (Promise) | Next 15/16 | `app/test-rack/page.tsx:49` already does it. |
| `unstable_cache` / fetch caching | `use cache` + `cacheComponents` (not enabled here) | Next 16 | Stay with per-request reads inside `<Suspense>` + `revalidatePath`. |
| `revalidateTag(tag)` | `revalidateTag(tag, 'max')` stale-while-revalidate | Next 16 | Only relevant if caching is adopted later. |
| Interactive transactions | `db.batch([...])` on neon-http | drizzle 0.45 | The copy's first save in one round trip. |

**Deprecated/outdated:** nothing in the Shop's path.

## Edge Coverage (for the SPEC)

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Empty state | R4 | resolved | No public boards → the home row renders nothing (not an empty heading); `/shop` shows the UI-SPEC's empty line; `e2e/prod/shop-stand-in.spec.ts` sees this state in a production build. |
| Empty state | R5 | resolved | `?page=7` past the end → `redirect` to the last page (`clampPage`); `?page=0`, `?page=abc`, repeated `?page=` → 1 (`shopPageOf`). |
| Boundary | R5 | resolved | Exactly 50 boards → one page, no turner; 51 → two; the turner shows only the pages that exist. |
| Boundary | R3 | resolved | `stars` outside 1..5, non-integer, or a non-uuid id → zod refusal; a CHECK constraint backs it. |
| Boundary | R4 | resolved | Rating average shown to one decimal (`4.95` → `5.0`), count as an integer; `count 0` → `☆ Not yet rated`. |
| Boundary | R7 | resolved | Display name trimmed, ≤ 32 chars, blocked-word checked; empty string clears it (NULL). |
| Boundary | R6 | resolved | A 4′0″ and a 12′0″ board in the stand-in fixtures prove the card art and the preview at both ends of the size range. |
| Boundary | R4 | resolved | A 60-character name truncates on the card with the full name in `title`/`aria-label`; the dev branch's longest real name is 52. |
| Boundary | R1 | resolved | Boards saved before the migration: `is_public` default false for every existing row (9 on the dev branch). |
| Concurrency | R3 | resolved | Two taps in flight → upsert on `(model_id, clerk_user_id)`; the last write wins; one row ever. |
| Concurrency | R6 | resolved | Copy count: `SET copy_count = copy_count + 1` is atomic without a transaction; `db.batch` ties it to the copy's insert. |
| Concurrency | R8 | resolved | Report limit 5/hour per account, per serverless instance (same limitation as the Contact form, documented). |
| Concurrency | R1 | resolved | Make public while an autosave is in flight: the update path never touches `is_public`, so order does not matter. |
| Auth | R3 | resolved | Signed out → the preview's stars open the nested `SignInDialog`; the action itself returns `signed-out` on a direct POST. |
| Auth | R3 | resolved | Own board → `own-board` refusal, decided server-side by comparing the owner id (never returned). |
| Auth | R8 | resolved | Hide: `isFounderClaims` on the session; a non-founder POST gets `not-founder`; `canHide` is a server-computed boolean prop. |
| Auth | R2 | resolved | A free shaper calling `setModelPublic(id, false)` → refused (`isPremiumClaims` false). |
| Auth | R1 | resolved | A lapsed Pro: their private rows stay private because visibility is set only at insert (D-05). |
| Auth | R6 | resolved | Signed-out Open as a copy → `applyBoardFile` + `startedFromBoard` in `shaper-open-board`; saving later asks to sign in (existing flow). |
| Privacy | R7 | resolved | Public reads select explicit columns; `clerk_user_id` only in the join predicate; a source-contract test + a stand-in JSON test pin it. |
| Privacy | R6 | resolved | The by-id read returns the design fields and the display name only; the copy's `started_from_id` points at a board, never a person. |
| Privacy | R8 | resolved | Report email carries board name, id, display name, link, time — no reporter identity, no Clerk ids. |
| Error | R1 | resolved | Blocked name on a free first save → `{ ok: false, reason: "blocked-name" }` → the name prompt shows the rename line, nothing saved. |
| Error | R1 | resolved | Make public with a blocked name → same refusal in the rack menu's status line. |
| Error | R7 | resolved | Blocked display name → inline refusal in settings; nothing saved. |
| Error | R8 | resolved | `RESEND_API_KEY` unset (`kind: "none"`) → `delivered: false`, the preview says so; never a throw. |
| Error | R8 | resolved | Resend HTTP failure → `sendWithResend` logs status + error name only; the preview shows the failed line. |
| Error | R6 | resolved | Original deleted or hidden before a copy's first save → the copy saves; the increment updates zero rows; `started_from_name` keeps the line. |
| Error | R4 | resolved | A row whose snapshot fails `parseSnapshot` → dropped from the list with `console.error`, as `rackModelsAndDrops` does; the page still renders. |
| Error | R5 | resolved | Database unreachable → the Suspense section renders the UI-SPEC's "couldn't load" line (the `BoardRackData` try/catch pattern at `app/page.tsx:44-83`). |
| Timing | R4 | resolved | Twenty cards cost ~140 ms of server work inside `<Suspense>`; the shell streams first. |
| Timing | R8 | resolved | The `role: "founder"` claim lands within about a minute of being set (session token refresh). |
| Timing | R6 | resolved | The preview dialog is lazy-loaded; the home page's first load does not carry `bottom-draw.ts`. |
| Device | R4 | resolved | Upright phone: one swiped row (width rule); computer: up to 10 a row; the UI-SPEC names the breakpoints. |
| Device | R5 | resolved | 3 a row on a phone, 2 on the narrowest — a width question answered in the grid's own CSS, never the pointer. |
| Device | R6 | resolved | The preview takes `FULL_SCREEN_CLASS` on a phone and `LARGE_DIALOG_CLASS` on a computer, like Pick a Blank. |
| Device | R6 | resolved | Settled by D-24: `Started from {name}` rides on the Last touched line, so the pinned 118/306 phone budgets do not move; the preview header keeps its own line |
| Data | R6 | resolved | Snapshot versions 1, 4 and 5 all exist on the dev branch; `parseSnapshot` reads each (the rack already proves it). |
| Data | R4 | resolved | Names with `'` and `"` render as text nodes and attribute values (React escapes both); fixtures include them. |
| Data | R8 | resolved | Settled by D-25: the seed list ships pruned of ordinary first names and mild words (`dick`, `butt`, `sexy`, the `hell` class), so "Dick Brewer Gun" passes; the 82-name sample is pinned in `blocked-words.test.ts` |
| Data | R8 | resolved | Leet and punctuation (`Sh1t Stick`, `a$$ hat`) are caught by the normaliser; `Classic`, `Scunthorpe`, `Spoon` are not false positives with word-boundary matching. |

## Prohibitions (for the SPEC)

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| The public read must NOT select `clerk_user_id` or any owner field. | R7 | resolved | `lib/db/shop-queries.test.ts` greps every `select({…})` for `clerkUserId:`; a stand-in JSON test asserts no `user_`/`clerk` substrings. |
| The public read must NOT return private or hidden boards. | R7 | resolved | Every read carries `eq(models.isPublic, true)` and `isNull(models.hiddenAt)`; the contract test pins both predicates per query. |
| The update path of `saveModel` must NOT set `is_public`. | R1 | resolved | Regex pin on the `.set({…})` text, like `ownership.test.ts:378-383`. |
| A free shaper must NOT be able to make a board private. | R1 | resolved | `setModelPublic(id, false)` refuses unless `isPremiumClaims`; browser test under the stand-in's `free` cookie. |
| The browser must NOT decide visibility, premium or founder. | R1, R2, R8 | resolved | Actions derive all three from `auth().sessionClaims`; no client argument carries them. |
| A shaper must NOT rate their own board. | R3 | resolved | Server-side owner comparison → `own-board`; the preview hides the stars on one's own board too. |
| An account must NOT hold two ratings on one board. | R3 | resolved | Composite primary key + upsert. |
| The word list must NOT reach the browser. | R8 | resolved | Server-only import; a grep test over `components/**` and client files. |
| The Report email must NOT carry a Clerk user id or the reporter's email. | R8 | resolved | Body builder tested like `sign-up-notice.ts`; the test asserts no `user_` in the text. |
| Hide must NOT delete or alter the board's design or name. | R8 | resolved | `hideModelById` sets `hidden_at` only (contract test on its `.set`). |
| The original's maker must NOT learn who copied. | R6 | resolved | Only `copy_count` is written on the original; no copier id is stored against it. |
| Open as a copy must NOT write to the original. | R6 | resolved | The copy is a new insert; the only write to the original is `copy_count + 1`. |
| `/shop` must NOT join `NAV_LINKS` or the ☰ sheet. | R5 | resolved | `e2e/helpers/screens.ts:75` keeps `toHaveCount(8)`. |
| Cards must NOT contain the words "Start Shaping". | R4 | resolved | `e2e/phone-home.spec.ts:442` keeps counting four preset buttons. |
| No Shop component may compute geometry of its own. | R4, R6 | resolved | Cards call `buildOutline`/`outlineTileArt`; the preview calls `lib/geometry` only; Rule 1 review. |
| No Shop surface may format a unit on its own. | R4, R6 | resolved | `formatSummaryLine`, `formatLengthByWidth`, `formatLitres` (N) only; `lib/units-isolation.test.ts` style grep for `25.4` and `toFixed(1)` in `components/shop`. |
| The stand-in must NOT be reachable in a production build. | all | resolved | Literal `NODE_ENV !== "production" && flag === "1"`; `e2e/prod/shop-stand-in.spec.ts`. |
| The migration must NOT drop, rename or make NOT NULL-without-default any existing column. | R1 | resolved | Additive SQL only (§A); reviewed before `db:migrate:prod`. |
| Nothing may be pushed or migrated on production without the founder's typed word. | all | resolved | Checkpoints in P; `db:migrate:prod` and the Clerk mark are his. |
| `.brd` export and `lib/export/*` must NOT change. | — | resolved | No Shop file imports `lib/export`; `brd.test.ts` untouched. |
| The preview must NOT show data tables or dense facts lines. | R6 | resolved | D-14; the UI-SPEC's word list; a browser test counts the preview's text nodes against the contract. |
| A Dialog must NOT be mounted inside a `Menu.Popup`. | R1 | resolved | The Make public confirmation (if any) lifts beside `Menu.Root` (memory: typing lost otherwise). |

## Open Questions (RESOLVED — the founder's rulings, 2026-12-11)

1. **Where does `Started from <name>` go on the rack caption?** Recommended: a separate `mt-1 text-xs` line and re-pin the swipe rack's budgets 118 → 139 and 306 → 327 (`globals.css:204, 213, 221`; `e2e/board-rack-phone.spec.ts:206-215`), accepting boards drawn 21 dots shorter on an upright phone. The alternative costs nothing on screen: fold it into the last-touched line (`Last touched Oct 4, 2026 · Started from Fish`), truncating long names. Measured: 117.6 dots today, 138.4 with the line.
2. **Which words stay on the blocked list?** Recommended: start from the LDNOOBW English list (403 entries, CC-BY-4.0), remove the entries that are also ordinary first names or mild words (`dick`, `butt`, `sexy`, `hell`-class), and commit the pruned list with the 82-name false-positive sample pinned. With the list as published, "Dick Brewer Gun" is refused; everything else real passed.
3. **Does a report name the reporter?** Recommended: no — the email carries the board, its id, its display name, the link and the time; the 5-an-hour limit per account stands in for traceability, matching the sign-up note's rule of never emailing a Clerk id. If the founder wants to answer reporters, add their email (it is in the Clerk session, not the database) as an opt-in line.
4. **Should Hide also blank the hidden name from copies' `Started from` lines?** Recommended: yes, cheaply — `hideModelById` nulls `started_from_name` where `started_from_id` matches — so a name hidden for being bad is not shown anywhere. Otherwise accept and document.
5. **Does the stand-in's `founder` role need a real Clerk metadata mark in the dev instance too?** Recommended: yes — the founder sets `{"plan":"pro","role":"founder"}` on his account in **both** Clerk instances so the local dev server and the live site agree; the browser suite never signs in and uses the cookie instead.

### Rulings (2026-12-11)

| # | Question | Ruling | Decision |
|---|---|---|---|
| 1 | Where `Started from` goes on the rack caption | Folded into the Last touched line (`Last touched Oct 4, 2026 · Started from Fish`, truncating); budgets 118/306 unchanged; the preview header keeps its own line | D-24 |
| 2 | Which words stay on the blocked list | LDNOOBW English pruned of ordinary first names and mild words; word-boundary matching; the 82-name sample pinned; the founder edits the file | D-25 |
| 3 | Does a report name the reporter | No (orchestrator's call, not objected to): board id, name, display name, link, time; the 5-an-hour limit stands in | D-28 |
| 4 | Does Hide blank the hidden name from copies | Yes: `hideModelById` nulls `started_from_name` where `started_from_id` matches | D-27 |
| 5 | The founder's role mark in both Clerk instances | Yes: `{"plan":"pro","role":"founder"}` on both, set by his hand at go-live; the browser suite uses the stand-in cookie | D-26 |
| — | The privacy anchor (UI-SPEC open item 7) | Link `/privacy` plain; the paragraph sits under "2. What we collect", so a heading id would not land on it | D-29 |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.11 (`lib/**/*.test.ts`, node) + Playwright 1.63.0 (`e2e/`, projects `iphone` iPhone 14, `android` Pixel 7, `desktop` 1280×800; `e2e/prod` against `next start`) |
| Config file | `vitest` via `package.json` `"test": "vitest run"`; `playwright.config.ts`; `playwright.prod.config.ts` |
| Quick run command | `node_modules/.bin/vitest run lib/shop/rating.test.ts` (or any one file) |
| Full suite command | `npm test`; `PW_PORT=31xx npx playwright test <spec>`; `npm run build && npm run test:e2e:prod` (main checkout) |

### Layers
1. **Pure** (vitest): `rating`, `paging`, `blocked-words`, `founder`, `shop-stand-in` fixtures parse through `rackModelsFromRows` for 1..20.
2. **Contracts** (vitest reading source): `ownership.test.ts` lists; `shop-queries.test.ts` (columns, predicates, one-column writes); word-list not imported client-side; no `lib/export` import in `components/shop`; `is_public` absent from the update path.
3. **Browser** (Playwright, signed out under the stand-in): home row, `/shop` paging and redirect, preview drawings + stars + copy + report + hide (cookie `founder`), Make public rows and refusals, display name in settings, legal anchors.
4. **Production** (`e2e/prod/shop-stand-in.spec.ts`): no Shop fixtures, no stand-in text, `/shop` renders its empty line.

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R1 | Free first save is public; blocked name refused; update never flips visibility | unit + contract | `node_modules/.bin/vitest run lib/db/ownership.test.ts lib/db/shop-queries.test.ts` | ❌ Wave 0 (extend `ownership.test.ts`; new `shop-queries.test.ts`) |
| R1 | Make public row (free, one-way) and save-box line | e2e | `PW_PORT=3121 npx playwright test e2e/shop-make-public.spec.ts` | ❌ Wave 0 |
| R2 | Pro toggles both ways (`pro` cookie) | e2e | same spec | ❌ Wave 0 |
| R3 | Score constants, tie-break, oracle vs SQL expression | unit | `vitest run lib/shop/rating.test.ts` | ❌ Wave 0 |
| R3 | Stars in the preview: signed-out ask, own-board hidden, change a rating | e2e | `npx playwright test e2e/shop-preview.spec.ts` | ❌ Wave 0 |
| R4 | Top 20 row, card words, outline art, no "Start Shaping" | e2e | `npx playwright test e2e/shop-home.spec.ts e2e/phone-home.spec.ts` | ❌ / ✅ |
| R5 | `/shop` pages, redirect past end, Back, 10/3/2 a row | unit + e2e | `vitest run lib/shop/paging.test.ts`; `npx playwright test e2e/shop-page.spec.ts` | ❌ Wave 0 |
| R6 | Drawings from a snapshot without React; preview; Open as a copy signed out; `Started from`; copy count | unit + e2e | `vitest run lib/shop/preview-geometry.test.ts`; `e2e/shop-preview.spec.ts` | ❌ Wave 0 |
| R6 | BOTTOM unchanged after the `TopViewDrawing` split | e2e (existing) | `npx playwright test e2e/bottom-*.spec.ts` | ✅ |
| R7 | No owner in any public read; display name saved, brand name offered, 32 max | contract + e2e | `vitest run lib/db/shop-queries.test.ts`; `e2e/shop-display-name.spec.ts` | ❌ Wave 0 |
| R8 | Blocked-word sample; report body; founder gate; hide | unit + e2e | `vitest run lib/shop/blocked-words.test.ts lib/founder.test.ts`; `e2e/shop-preview.spec.ts` (cookie `founder`) | ❌ Wave 0 |
| all | Stand-in dead in production | e2e prod | `npm run build && npm run test:e2e:prod` | ❌ Wave 0 (`e2e/prod/shop-stand-in.spec.ts`) |
| legal | Anchors + new paragraphs; headings still match the file | e2e (existing + 1 case) | `npx playwright test e2e/legal-pages.spec.ts` | ✅ (extend) |

### Sampling Rate
- **Per task commit:** the touched vitest files + `npx tsc --noEmit`.
- **Per wave merge:** `npm test` + the wave's Playwright specs on all three projects + `npm run build && npm run test:e2e:prod` from the main checkout.
- **Phase gate:** the full browser suite once before the push (memory policy: scoped gates per wave, the full suite once per phase).

### Wave 0 Gaps
- [ ] `lib/shop/rating.test.ts`, `paging.test.ts`, `blocked-words.test.ts` (with the 82-name sample), `lib/founder.test.ts`
- [ ] `lib/db/shop-queries.test.ts` (source contract) and `ownership.test.ts` list additions
- [ ] `lib/shop/preview-geometry.test.ts` (the §H proof as a test over the stand-in boards)
- [ ] `lib/shop/shop-stand-in.ts` + `lib/shop-stand-in-server.ts` + `playwright.config.ts` env line
- [ ] `e2e/shop-home.spec.ts`, `shop-page.spec.ts`, `shop-preview.spec.ts`, `shop-make-public.spec.ts`, `shop-display-name.spec.ts`, `e2e/prod/shop-stand-in.spec.ts`
- [ ] Framework install: none (Vitest and Playwright present; browsers installed)

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v24.19.0 | — |
| npm | scripts | ✓ | 11.17.0 | — |
| tsc / tsx / vitest / playwright / drizzle-kit / next / eslint | P | ✓ | in `node_modules/.bin` | — |
| `next typegen` | fresh worktrees | ✓ | `next-typegen.js` present | — |
| Neon development branch | A | ✓ (read this session) | 9 boards, 3 owners | — |
| Neon production branch | founder's `db:migrate:prod` | not touched | — | blocking checkpoint |
| Clerk dashboard (founder mark) | R8 Hide | founder only | — | blocking checkpoint |
| Resend (`RESEND_API_KEY`) | R8 Report | Production only | — | `kind: "none"` path shows the not-sent line |
| Running dev server | read-only probes | ✓ | pid 25149, `localhost:3481`, HTTP 200 | never start a second in this checkout |
| GNU `timeout` | scratch scripts | ✗ | — | none needed |

**Missing dependencies with no fallback:** none for development. **Blocking for go-live:** the founder's production migration and his Clerk `role: "founder"` mark.

## Security Domain

### Applicable ASVS Categories (L1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Clerk `auth()` in every action; `proxy.ts` establishes context, gates nothing. |
| V3 Session Management | yes | Premium/founder read from session claims; ~60 s refresh. |
| V4 Access Control | yes | Owner-scoped statements in walked files (ownership test); public reads filter `is_public AND hidden_at IS NULL`; founder claim for Hide; own-board check for rating. |
| V5 Input Validation | yes | zod for `stars`, ids (uuid), page, names (trim, length); `parseSnapshot` for stored JSON. |
| V6 Cryptography | no | None hand-rolled; Clerk signs sessions. |
| V8 Data Protection | yes | Explicit column lists; no owner id in any payload or email; names escaped by React. |
| V13 API | yes | Server Functions treated as public POST endpoints (Next docs); rate limit on Report. |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Owner id leak through `select()` without columns | Information disclosure | Explicit select objects; contract test. |
| Forged `isPublic`/premium from the client | Elevation | Derived from `sessionClaims` only. |
| Rating stuffing from many accounts | Tampering | Out of scope beyond one-per-account and the Bayesian pull; noted for M5. |
| Report spam | Denial of service | 5/hour per account (in-memory). |
| Direct POST to `hideModel` | Elevation | `isFounderClaims` server-side. |
| IDOR on `rateModel`/`publicBoardById` | Information disclosure | Reads refuse private/hidden ids (`not-public`). |
| Obscene content past the filter | Repudiation / abuse | Report + Hide; the filter is a first line, not the last. |
| XSS via board or display names | Tampering | Text nodes and attributes through React; no `dangerouslySetInnerHTML`. |
| Stand-in in production | Elevation | Literal env gate + `e2e/prod`. |

## Sources

### Primary (HIGH confidence)
- This repository, read and re-verified by line this session: `lib/db/schema.ts`, `lib/db/client.ts`, `lib/db/queries.ts`, `lib/db/ownership.test.ts`, `app/design/actions.ts`, `app/actions/{brand,units,rack-order}.ts`, `app/page.tsx`, `lib/premium.ts`, `lib/brand-server.ts`, `lib/brand/brand-write.ts`, `lib/contact/{delivery,rate-limit,message,sign-up-notice}.ts`, `lib/contact-server.ts`, `lib/models/{rack-stand-in,rack-models,design-snapshot,open-board}.ts`, `lib/rack-stand-in-server.ts`, `lib/geometry/{screen-tiles,summary-line,design,side-profile,bottom-side-view,bottom-draw,bottom,units,blank-reasons,guide-volume}.ts`, `components/bottom/{bottom-side-view,bottom-top-view}.tsx`, `components/setup/{setup-screen,rack-card-menu,rack-caption,open-board-file,board-name-prompt,rename-dialog}.tsx`, `components/design/design-store.tsx`, `components/legal/legal-document.tsx`, `content/legal/{privacy,terms}.md`, `components/print-sheets/order-form-words.ts`, `components/template/build-template-pdf.ts`, `playwright.config.ts`, `playwright.prod.config.ts`, `proxy.ts`, `next.config.ts`, `drizzle.config.ts`, `drizzle/meta/_journal.json`, `app/globals.css`, the pinned e2e specs named inline.
- Next 16.3.6 shipped docs: `01-getting-started/{06-fetching-data,07-mutating-data,08-caching,09-revalidating}.md`, `03-api-reference/03-file-conventions/page.md`, `03-api-reference/04-functions/{connection,redirect}.md`, `03-api-reference/01-directives/use-cache.md`.
- `node_modules/drizzle-orm/neon-http/{session.js,driver.d.ts}` (no transactions; `batch`), `node_modules/@base-ui/react/{dialog/popup/DialogPopup.d.ts,radio-group/}`, `node_modules/lucide-react/dist/lucide-react.d.ts`.
- Scratch measurements listed in "How every number here was produced".
- `21-CONTEXT.md`, `21-SPEC.md`, `21-UI-SPEC.md`, `19-RESEARCH.md` Patterns 1 and 8, `20-RESEARCH.md` (shape).

### Secondary (MEDIUM confidence)
- LDNOOBW repository page and raw `en` / `LICENSE` files (fetched this session): maintainer Shutterstock, CC-BY-4.0, 403 English entries.
- Clerk session-token refresh (~60 s) and the ~1.2 KB custom-claims budget: from `19-RESEARCH.md`, not re-fetched.

### Tertiary (LOW confidence)
- None.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The exact text `drizzle-kit generate` emits for the §A SQL (constraint names, breakpoints). | A | None — `npm run db:generate` writes the real file; the columns and types are the decision. |
| A2 | The founder is content for reports not to name the reporter. | G, Open Q 3 | He may want to reply; adding the reporter's email is one line. |
| A3 | ~140 ms of server work for twenty cards is acceptable on Vercel (measured on this Mac in Node 24). | B | If slow, store the four numbers at save time (Alternatives). |
| A4 | The 117.6-dot caption from a stand-in render equals the app's real caption (the app's classes were copied as pixel values; the real page could not be measured in time). | I | The pinned 118 agrees to within half a dot; re-measure in the plan's own browser test before changing budgets. |
| A5 | `role: "founder"` fits inside Clerk's custom-claims budget beside `plan`. | D | A few bytes; if the token rejects it, fall back to the env-var gate. |
| A6 | Base UI `RadioGroup` is accepted by the planner as the stars primitive without a shadcn generated wrapper. | Stack | Either way no dependency is added. |

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — nothing new; every version read from `node_modules`.
- Architecture: HIGH on the repository patterns (all verified by line) and the measurements; MEDIUM on Next 16 caching guidance (docs read, not exercised).
- Pitfalls: HIGH — each is tied to a pinned test or a measured number in this repository.

**Research date:** 2026-12-11
**Valid until:** 2027-01-10 for the repository facts (30 days; re-verify line numbers after any merge to `main`); the Next docs advice holds for 16.3.x.
