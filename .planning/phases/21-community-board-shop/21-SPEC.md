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
   the boards they saved as private private. (D-01, D-02, D-05)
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
   the original counts its copies; the maker never learns who copied it. (D-10, D-11, D-12, D-13, D-14)
7. **R7 — No maker's name unless chosen.** A board in the Shop shows no maker by default; a shaper may set a display name in
   settings (a Pro shaper's brand name is offered). An account name, email or user id is never shown or sent to the page; the
   public read path returns only public, unhidden boards and only their design fields. (D-04, D-22)
8. **R8 — Bad names are kept out three ways:** a **Report** button in the preview for signed-in shapers, reaching support@ by
   email through the existing Resend path; a **Hide** control only the founder can use, taking a board out of the Shop at once and
   leaving it private for its owner; and a blocked-word filter checked when a board goes public, asking the shaper to rename a
   blocked name before it is shown. (D-17)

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
- `Report Board` reaches support@ (when Resend is configured) with the board id, name, reporter id and time and nothing typed; the
  founder's **Hide from the Shop** removes a board at once and its owner's card reads `Hidden from the Shop`.
- No response from any public path carries a `clerk_user_id`, an email or an account name.
- The Privacy and Terms pages carry the two amended paragraphs; `e2e/legal-pages.spec.ts` still passes.
- Production was migrated before the deploy; every existing board read as private the moment the new code arrived.

## Edge Coverage

Filled by the planning research (21-RESEARCH.md). The row below is a placeholder the research replaces.

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| (filled by the planning research) | R1–R8 | pending | the researcher writes this table in `21-RESEARCH.md` § Edge Coverage (for the SPEC); the orchestrator pastes it here |

## Prohibitions

Filled by the planning research (21-RESEARCH.md). The row below is a placeholder the research replaces.

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| (filled by the planning research) | R1–R8 | pending | the researcher writes this table in `21-RESEARCH.md` § Prohibitions (for the SPEC); the orchestrator pastes it here |
