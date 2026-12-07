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
