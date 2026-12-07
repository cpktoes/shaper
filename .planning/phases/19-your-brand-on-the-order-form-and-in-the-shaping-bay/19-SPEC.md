# Phase 19 — Your Brand on the Order Form and in the Shaping Bay — SPEC

**Status:** the founder's brief, written from his message of 2026-12-07, to be locked in the discussion's first question.
**Branch:** `premium-branding` (from main `dab0ab6c`, which is live main `9e5b2a5b` plus one docs commit). No code before the founder approves a plan.
**Milestone:** v1.6 — Premium: Your Brand and Pro Files. Phase 20 (Pro Files) follows on the same premium mark.

## The founder's words (2026-12-07)

> Let's start a GSD phase on its own branch for a user uploading their own logo and contact info for personalized
> branding. This will be a premium feature. I'd like the user logo to get added to the order form along with an
> optional line for company/shaper name, and lines for phone number and address. I think we need two templates:
> one for horizontal logos where the logo would go up top followed by the other lines, and the other for vertical
> or square logos where the logo would go in the left of the box and text to the right of it. Also, their logo
> should display on all 4 walls of the 3D shaping bay.

The rest of the same message — "additional file format outputs … a file that allows printing on a long single
sheet of paper … 3D files in .dxf and .shp files for CAD programs [.shp was a slip: "i meant STEP file." — the founder, 2026-12-07]" — is Phase 20's brief (`20-SPEC.md`).

## Requirements

1. **A shaper's brand, entered once.** A premium shaper uploads their own logo and types their contact details on
   their account, not per board: an optional company or shaper name, a phone number, and an address. Like the units
   choice, it describes the shaper, not the design, so it lives beside the account's other preferences and follows
   them to any device.
2. **The logo and lines on the order form.** The printed order form (SUMMARY's PDF, `components/print-sheets/`)
   carries the logo with the name, phone and address lines.
3. **Two layouts, by the logo's shape.** A horizontal (wide) logo sits at the top with the lines under it. A vertical
   or square logo sits at the left of the box with the lines to its right.
4. **The logo on all four walls of the 3D shaping bay.** Today the founder's circle logo hangs on the two side walls
   and his line logo on the two end walls (`components/3d/board-scene.ts`, `lib/geometry/shaping-bay.ts`); a premium
   shaper sees their own logo on all four.
5. **Premium only.** Branding is the first paid feature. A free shaper keeps exactly today's sheet and room.

## Carried constraints

- **Rule 2 is untouched.** Branding is identity, not measurement: no number on the form moves, the seven bordered
  dimension cells and page 2's tables keep their places, and nothing here goes through `lib/geometry/units.ts`.
- **One page description, drawn twice.** The order form is one description in millimetres drawn by jsPDF for the
  printer and as SVG on the screen (quick 261202-v6c). The brand block is described once in that same grammar, so
  what SUMMARY shows is what prints, and its sizes live in `order-form-layout.ts` like every other paper measure.
- **The database rule.** A new table or nullable column migrates production BEFORE the code that reads it deploys
  (CLAUDE.md, Database); the development branch is migrated during the work.
- **Privacy.** A logo and an address are a shaper's own business details: served only to their account, deleted
  with the account, and named in `/privacy` if stored anywhere new.
- **Phones.** Whatever screen takes the upload and the lines works on an upright phone and a computer under the
  three screen switches as they stand (width → layout, pointer → size, height → short screen).

## Folded to-do

- `todos/pending/2026-09-06-brand-the-order-form-for-paid-shapers.md` (captured 2026-09-06; moved to
  `todos/completed/` when this phase opened). Its open questions are rows A, B, E and F below.

## Ambiguity report — to settle in the discussion, not here

| # | Open point | Why it matters |
|---|------------|----------------|
| A | **What marks an account premium before billing exists?** A column the founder sets by hand, a Clerk metadata flag, or a plan name the later Clerk Billing work will read. | Everything in this phase and Phase 20 hangs off one check; it should be the check M5 inherits. |
| B | **Where the logo file lives.** The app has never stored a file. A small image as text in the preferences table (a size cap), or Vercel Blob (a new service, also wanted by the photo-uploads to-do). | Storage choice decides the migration, the privacy page and the cost. |
| C | **What a logo may be.** PNG, JPG, SVG; a size cap; and how a dark or coloured logo reads on the bay's blue walls (today's logos are white on nothing) and on white paper. | A logo that prints as a black square or vanishes on a dark wall is worse than none. |
| D | **Who decides wide vs tall.** Read from the image's own proportions (a threshold), or chosen by the shaper, or read with an override. | Decides whether the shaper sees a picker and what a near-square logo does. |
| E | **Where on the form, and what happens to SHAPER's own mark.** Page 1's header band (the logo block beside the Rider Info spine) and page 2's identification strip; whether a small "Made with Shaper Assistant" line stays. | The band's height is fixed by the page; the strip is one line tall. |
| F | **Downgrade.** When premium lapses: the sheet reverts to today's, or the stored brand stays read-only until it is removed. | A customer-facing sheet should not change identity mid-order without the shaper knowing. |
| G | **Where the shaper enters it.** A new section in App Default Settings (the gear menu / ☰), or its own page. | The gear menu is where the account's other preferences live. |
| H | **The bay's "no room" view.** Today the back wall's line logo stays when the room is hidden; with a shaper's logo, which one stays. | One line in `board-scene.ts`, but it is the founder's call. |
| I | **The address and lines.** How many address lines; whether an email or website line joins phone and address; what an empty optional line does to the layout. | Decides the box's height in both layouts. |

## Edge Coverage

Filled by the planning research (2026-12-07); every row is resolved.

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| No logo stored (premium) | R2, R4 | resolved | Sheet prints today's wordmark, strip and page mark; bay shows the founder's logos (UI-SPEC § 9, § 15); the section shows `No logo`, the fields, tiles and preview with a placeholder |
| Lines typed, no logo | R2 | resolved | Nothing prints (the founder agreed 2026-12-07); the lines stay stored for when a logo arrives |
| Logo, no lines | R3 | resolved | The logo fills the whole 61.168 × 26.241 mm room, centred, in both layouts |
| Five empty lines / some empty | R1, R3 | resolved | An empty or all-space line draws nothing and takes no pitch (D-11); measured block heights for 1–5 lines |
| Lapsed premium | R5 | resolved | Claims say free within ~60 s; handoff `locked` sends no brand; sheet and bay revert; the stored brand stays (D-03) and returns when marked again |
| Signed out | R5 | resolved | `isPremiumClaims` false; locked line only |
| Premium but brand unreadable (DB down / column missing) | R1, R5 | resolved | Handoff `unreadable`: the section says so, sheet and bay draw today's (starred-blanks P-3 rule) |
| Upload refused: not PNG/JPG/SVG | R1 | resolved | Type check, then decode-by-content; the not-a-picture line; previous logo kept |
| Oversize file (> 20 MB) | R1 | resolved | Refused by `file.size` before reading; too-big line |
| Damaged file | R1 | resolved | `createImageBitmap` throws `InvalidStateError` in Chromium and WebKit (measured); couldn't-be-opened line |
| Too much detail at the last rung (e.g. a phone photo at 512 px = 568,038–637,490 chars) | R1 | resolved | Too-much-detail line, nothing stored; a 384 rung is the founder's open call |
| Small logo (< 512 px) | R1, R2 | resolved | Stored; muted small-logo note |
| SVG with no `viewBox` and no size | R1 | resolved | Decodes as 300×150 (measured) → refused with the couldn't-be-opened line; an SVG with a `viewBox` is drawn at the rung, crisp |
| iPhone HEIC photo | R1 | resolved | `accept` lists JPEG first; iOS transcodes to an accepted type [CITED WebKit 258467, 267277]; real-device check in the plan |
| EXIF-rotated JPG | R1 | resolved | Both engines apply orientation by default (measured 400×200 → 200×400) |
| A 60-character line | R3 | resolved | The block shrinks to fit (one factor), floor 5 pt (5.714 pt name), then `…`; the preview's notes say so; the exact-fit float overshoot is guarded (Pitfall 1) |
| Characters Inter lacks (☎, emoji, CJK) | R2 | resolved | Stripped before measuring; named in a preview note; stored as typed |
| A logo narrower than tall (1:2) | R3, R4 | resolved | Left: 13.12 × 26.24 mm, lines get 45.93 mm; Top: height-bound; strip: 2.74 × 5.475 mm, name moves left; bay: 400.2 × 800.4 mm on every wall |
| A very wide logo (8.63:1) | R3, R4 | resolved | Top 61.17 × 7.08 mm with five lines; strip width-bound at 47.272 mm and centred; end walls 2304 × 266.8 mm |
| The no-room view | R4 | resolved | The −X back wall's end place (in `logos`) holds the shaper's logo; the other three go with the room (D-15) |
| Logo replaced or removed while on 3D | R4 | resolved | `setBrandLogo` rebuilds the planes for the new aspect; `data-bay-logos` clears then returns to `ready` |
| Free shaper's sheet | R5 | resolved | `brand: null` → description deep-equal to a golden captured before the change; `e2e/summary-logo.spec.ts` unchanged |
| Free shaper's bay | R5 | resolved | Today's two URLs; `e2e/three-d-bay.spec.ts` unchanged |
| Esc during Remove Logo's confirmation | R1 | resolved | `details.cancel()` keeps the dialog open and closes the confirmation (proven headless) |
| Save fails after the retry ladder | R1 | resolved | `onGiveUp` shows the logo's save-failed line; lines retry silently as today |
| Two devices editing different lines | R1 | resolved | Per-field patch columns (WR-02), not a whole-object JSON |
| Account deleted | R1 | resolved | The whole `user_preferences` row is deleted (no code change) |
| Deploy before the production migration | R1 | resolved | Forbidden by the go-live order; production migrates first |

## Prohibitions

Filled by the planning research (2026-12-07); every row is resolved.

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| A free, signed-out or lapsed shaper's order form must NOT change by a single item | R5 | resolved | Unit golden: every fixture with `brand: null` deep-equals today's description; `e2e/summary-logo.spec.ts` unchanged |
| A free shaper's bay must NOT show anything but today's two logos | R5 | resolved | `e2e/three-d-bay.spec.ts` unchanged; `setBrandLogo(null)` is the founder's URLs |
| The brand must NOT be sent to a page whose account is not premium | R5 | resolved | Handoff `locked` carries no brand fields (unit test on `resolveBrandHandoff`'s pure decision) |
| The client must NOT decide premium | R5 | resolved | Only `lib/premium.ts`'s reader, called on the server; no `publicMetadata` read in a client file (source-contract test) |
| A brand write must NOT succeed for a non-premium session | R1, R5 | resolved | Each action checks `isPremiumClaims` after `await auth()`; ownership test + unit test of the action's decision |
| A brand action must NOT accept a user id from the client | R1 | resolved | `lib/db/ownership.test.ts` no-owner-param loop includes `app/actions/brand.ts` |
| The logo column must NOT hold anything but a PNG data URL ≤ 500,000 chars, ≤ 1024 px | R1 | resolved | Pure validator unit-tested (prefix, alphabet, PNG signature, IHDR = claimed size) |
| The brand must NOT appear in Export my designs | R1 | resolved | `lib/account/account-data.test.ts`: no `brand*` key, no `data:` string in the file |
| The brand must NOT be kept in the browser (localStorage, cookie) | R1 | resolved | No mirror in `BrandProvider`; grep-style source test |
| The brand must NOT be put in Clerk metadata | R1 | resolved | The 1.2 KB claims budget would break the session cookie [CITED Clerk]; metadata holds `plan` only |
| No `.env*` file, secret or real Clerk key may be added, read or committed | R5 | resolved | `SHAPER_BRAND_STAND_IN` lives only in `playwright.config.ts`'s non-secret env; review of the diff |
| The dev stand-in must NOT work in a production build | R5 | resolved | Literal `process.env.NODE_ENV` gate; `e2e/prod/brand-stand-in.spec.ts` |
| No `25.4` / `2.54` may appear outside `lib/geometry/units.ts` | R2 | resolved | `lib/units-isolation.test.ts` walks every print-sheets file |
| Nothing in `lib/geometry/` may import React, `three`, a browser API or the database | R4 | resolved | Rule 1; `components/3d/three-source.test.ts` ("nothing in lib/ imports the package"); the fits take an aspect number only |
| No number on the form may move (Rule 2 untouched) | R2 | resolved | Only the logo box's contents, the strip's logo slot and the page mark's credit change; the golden test covers the rest of a branded sheet too |
| The always-mounted dialog must NOT import the page-1 or page-2 builders | R1 | resolved | Light `order-form-brand.ts` + `next/dynamic`; a source test on its imports |
| Production code must NOT ship before `npm run db:migrate:prod` | R1 | resolved | Go-live order (§ L); `scripts/check-preference-columns.ts` proof |
