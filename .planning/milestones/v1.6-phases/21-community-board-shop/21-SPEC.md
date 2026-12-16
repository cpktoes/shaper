# Phase 21 — Community Board Shop — SPEC

**Status:** the founder's brief, written from his words of 2026-12-09 and 2026-12-10; discussed 2026-12-10 (`21-CONTEXT.md`,
D-01–D-23); its design contract approved 2026-12-11 (`21-UI-SPEC.md`). Locked at planning, 2026-12-11.
**Branch:** `premium-branding`, the milestone's branch (Phases 19 and 20 shipped from it; `main` and the branch are kept equal
between go-lives).
**Milestone:** v1.6 — Premium: Your Brand and Pro Files.

## The founder's words

**2026-12-09 (the phase's goal, as recorded in ROADMAP.md):**

> Free shapers' boards are public, any public board can be rated 1–5 stars, the top 20 show as small cards under Start a Board
> on the home page, and a View all page (with Back) lists the top 50 at a time with a page turner, up to 10 small cards a row
> each showing the board's name, Length, Width, Volume and stars; a premium shaper's boards are private by default and can be
> made public.

**2026-12-10 (closing the discussion):**

> the preview of the community boards should be mostly visual. Outline, rocker profile, bottom contour etc similar to the
> import preview, but with way less words. Keep it simple, interesting and editorial. We want to promote sharing ideas and
> kindness to the community.

The earlier to-do `.planning/todos/pending/2026-11-15-community-board-rack.md` (a community rack of boards other shapers have
made public, 2026-11-15) folds into this phase; its privacy cautions stand.

## Requirements

Each requirement rests on the decisions named after it (`21-CONTEXT.md`).

1. **R1 — Free shapers' boards are public.** Every board a shaper without Pro saves after the Shop opens is public and cannot be
   made private (privacy is Pro's); the save box says so plainly. Boards saved before the Shop opened stay private until their
   shaper chooses **Make public**, which cannot be undone except by deleting the board. A Pro shaper who drops back to free keeps
   the boards they saved as private private. (D-01, D-02, D-05) *(Planning note, 2026-12-11: the research found `content/legal/terms.md` saying a lapsed plan's designs "become public again" — the opposite; the UI-SPEC § L paragraphs replace it.)*
2. **R2 — A premium shaper's boards are private by default and can be made public,** or private again, at any time. (D-03)
3. **R3 — Any public board can be rated 1 to 5 stars** by a signed-in shaper: one rating per account per board, changeable later,
   never on their own board. Signed-out visitors see the stars and are asked to sign in to rate. (D-06, D-07)
4. **R4 — The top 20 show as small cards under Start a Board on the home page,** each drawing the board's outline from above
   with its name, Length, Width, Volume and stars (`★ 4.8 (40)`); "top" is a weighted (Bayesian) average, then unrated boards
   newest first; an upright phone shows them as one row swiped sideways. Signed-out visitors see them too. (D-08, D-09, D-15,
   D-16, D-18)
5. **R5 — A View all page, with Back, lists the top 50 at a time** with a page turner for the next 50 and so on: up to 10 cards a
   row on a computer, 3 a row on a phone and 2 on the narrowest. (D-16, D-18)
6. **R6 — Tapping a card opens a mostly visual preview** — the outline from above, the rocker profile from the side and the bottom
   contour, as in the .brd import preview but with far fewer words, "simple, interesting and editorial" — where the stars are
   given and **Open as a copy** makes the board the shaper's own without touching the original. A signed-out visitor can open a
   copy too, kept in the browser like any signed-out board. The copy quietly remembers which Shop board it started from, and
   the original counts its copies; the maker never learns who copied it. (D-10, D-11, D-12, D-13, D-14; D-24 and D-27 from the planning research)
7. **R7 — No maker's name unless chosen.** A board in the Shop shows no maker by default; a shaper may set a display name in
   settings (a Pro shaper's brand name is offered). An account name, email or user id is never shown or sent to the page; the
   public read path returns only public, unhidden boards and only their design fields. (D-04, D-22)
8. **R8 — Bad names are kept out three ways:** a **Report** button in the preview for signed-in shapers, reaching support@ by
   email through the existing Resend path; a **Hide** control only the founder can use, taking a board out of the Shop at once and
   leaving it private for its owner; and a blocked-word filter checked when a board goes public, asking the shaper to rename a
   blocked name before it is shown. (D-17; D-25, D-26, D-27, D-28 from the planning research)

## What is already there

- `models` (`lib/db/schema.ts`) has `clerk_user_id`, `name`, `snapshot`, timestamps and the nullable `locked` — the model for an
  additive, per-board setting. No visibility, rating, display-name or origin columns exist; `user_preferences` holds the Phase 19
  brand fields and is upserted by server actions.
- Premium is one pure reader, `isPremiumClaims` (`lib/premium.ts`): Clerk public metadata `{"plan":"pro"}` in the session token.
  No founder or admin concept exists in code.
- The home page is a Server Component streaming the Board Rack behind `<Suspense>`; a failed read degrades to "no boards".
- The Start a Board cards (`preset-card.tsx`, `card-thumbnail.tsx`) and the TEMPLATE tile's lying outline (`screen-tiles.ts`) are the
  card's grammar; `applyBoardFile` and `board-file-copy.ts` already open someone else's board as a new unsaved board of one's own;
  the .brd import preview (`brd-preview-dialog.tsx`), the side view (`bottom-side-view.tsx`) and the board from below
  (`bottom-top-view.tsx`) are the preview's drawings; `swipe-rack.tsx` is the phone's sideways scroller.
- The Contact page's server action sends through Resend when `RESEND_API_KEY` is set, rate-limited, and the Clerk webhook reuses it.
- Privacy and Terms already promise public designs on a free account in words that are not true of the Shop as built (§ L of the
  UI-SPEC amends two paragraphs).

## Constraints

- **C1 — Additive, production first.** Every schema change is a nullable column or a new table; existing rows read as private;
  production is migrated before the deploy, by the founder typing `npm run db:migrate:prod` (D-01, D-21; CLAUDE.md § Database).
- **C2 — The public read path leaks nothing about the owner.** Never `clerk_user_id`, an email or a name — only the chosen display
  name; only public, unhidden boards; only design fields (D-22). Ratings are never shown with a name.
- **C3 — Pro is the hand-set mark.** `{"plan":"pro"}` read on the server by `isPremiumClaims`; nothing about billing or Clerk
  Billing is built here (D-20; M5 later).
- **C4 — Rule 2.** Length and width are dims, litres read `29.5 L` in both systems, every number through `lib/geometry/units.ts`;
  storage stays metric (CLAUDE.md Rule 2).
- **C5 — The three switches.** Width picks row-or-grid, pointer picks control size, height picks the short-screen rules; no fourth
  media query (CLAUDE.md § Layout; UI-SPEC § O).
- **C6 — No photos.** A card and a preview draw the saved board (D-15).
- **C7 — Legal pages change by paragraph, not by heading** (UI-SPEC § L; `e2e/legal-pages.spec.ts` pins the headings and the
  six-row table).
- **C8 — Nothing pushes without the founder's word.** Production steps — the migration, any Clerk claim he sets, the push — are his
  own hand at a blocking checkpoint, as in Phases 19 and 20.
- **C9 — Geometry stays pure.** Any new formula (the weighted score, the card's outline art) lives in `lib/` pure and tested
  (CLAUDE.md Rule 1).

## Out of scope

Comments or written reviews; a "most copied" order or badge (the count is kept for later); the founder's Featured picks; paid
tiers and billing (M5); photo uploads (closed 2026-11-15); building the CAD files on the server (its own to-do).

## Acceptance

- A signed-out visitor on the live site sees the Community Board Shop section under Open a board file… with up to twenty cards
  and `VIEW ALL`, opens `/shop` and turns its pages, opens a card's preview, sees its stars and is asked to sign in to rate, and
  can Open as a Copy into the design screens.
- A signed-in free shaper saving a new board reads the Shop line in the save box, and the board appears in the Shop; a blocked
  word is refused with the one refusal line before anything is shown.
- A free shaper's board saved before the Shop opened is not in the Shop until its ⋯ menu's **Make public…** is confirmed.
- A Pro shaper's new board is not in the Shop; the ⋯ menu's **Make public** tick puts it there and takes it out again.
- A signed-in shaper rates another's board from the preview; the card's `★ a.b (n)` follows; their own board's stars are not
  pressable; the Shop's order is the weighted score, then unrated newest first.
- Open as a Copy leaves the original untouched, the copy's rack card reads `Started from {name}`, and the original's copy count
  grows by one.
- `Report Board` reaches support@ (when Resend is configured) with the board id, name, display name, a link and the time — never the reporter's identity (D-28) — and nothing typed; the
  founder's **Hide from the Shop** removes a board at once and its owner's card reads `Hidden from the Shop`.
- No response from any public path carries a `clerk_user_id`, an email or an account name.
- The Privacy and Terms pages carry the two amended paragraphs; `e2e/legal-pages.spec.ts` still passes.
- Production was migrated before the deploy; every existing board read as private the moment the new code arrived.

## Edge Coverage

Filled by the planning research (21-RESEARCH.md § Edge Coverage (for the SPEC), 2026-12-11); the two edges the research left to the founder are settled by D-24 and D-25.

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Empty state | R4 | resolved | No public boards → the home row renders nothing (not an empty heading); `/shop` shows the UI-SPEC's empty line; `e2e/prod/shop-stand-in.spec.ts` sees this state in a production build. |
| Empty state | R5 | resolved | `?page=7` past the end → `redirect` to the last page (`clampPage`); `?page=0`, `?page=abc`, repeated `?page=` → 1 (`shopPageOf`). |
| Boundary | R5 | resolved | Exactly 50 boards → one page, no turner; 51 → two; the turner shows only the pages that exist. |
| Boundary | R3 | resolved | `stars` outside 1..5, non-integer, or a non-uuid id → zod refusal; a CHECK constraint backs it. |
| Boundary | R4 | resolved | Rating average shown to one decimal (`4.95` → `5.0`), count as an integer; `count 0` → `☆ Not rated`. |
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
| Data | R8 | resolved | Leet and punctuation (`Sh1t Stick`, `a$ hat`) are caught by the normaliser; `Classic`, `Scunthorpe`, `Spoon` are not false positives with word-boundary matching. |

## Prohibitions

Filled by the planning research (21-RESEARCH.md § Prohibitions (for the SPEC), 2026-12-11).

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
