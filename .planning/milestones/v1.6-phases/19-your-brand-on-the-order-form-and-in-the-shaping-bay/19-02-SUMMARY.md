---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 02
subsystem: database, premium, brand, privacy
status: complete
tags: [premium, brand, migration, privacy, export]
requires:
  - "19-01: lib/brand-preference.ts types and brandHandoffFor; lib/brand-server.ts resolveBrandHandoff; lib/brand/__fixtures__ (pngBytes, brandFixtureLogo)"
provides:
  - "user_preferences.brand_logo, brand_logo_width, brand_logo_height, brand_layout, brand_name, brand_phone, brand_address_1, brand_address_2, brand_contact (migration 0014, development branch only)"
  - "lib/brand-preference.ts: BRAND_PREFERENCE_KEYS, BrandRow, BRAND_LINE_COLUMN, BRAND_LOGO_PREFIX, BRAND_LOGO_MAX_CHARS, BRAND_LOGO_MAX_PX, parseStoredLogo, EMPTY_STORED_BRAND, brandFromRow, readBrandOrUnreadable"
  - "lib/db/queries.ts: readBrandPreference"
  - "lib/brand-server.ts: the premium branch reads the real brand"
  - "scripts/check-preference-columns.ts: 15 of 15 columns"
affects: [19-03, 19-04, 19-05, 19-06, 19-07, 19-08]
tech-stack:
  added: []
  patterns:
    - "an allow-list reader that lets only a real PNG of the stored size out of the database (prefix, base64 alphabet, signature, IHDR size)"
    - "a failed premium read answers unreadable, never an empty brand (the starred-blanks P-3 rule)"
key-files:
  created:
    - drizzle/0014_brand_preferences.sql
    - drizzle/meta/0014_snapshot.json
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-02-privacy-your-brand-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-02-privacy-your-brand-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-02-pictures-source.tar.gz
  modified:
    - lib/db/schema.ts
    - drizzle/meta/_journal.json
    - scripts/check-preference-columns.ts
    - lib/brand-preference.ts
    - lib/brand-preference.test.ts
    - lib/db/queries.ts
    - lib/brand-server.ts
    - lib/account/account-data.ts
    - lib/account/account-data.test.ts
    - content/legal/privacy.md
    - components/account/your-data-copy.ts
decisions:
  - "The development migration ran by the orchestrator's fallback route (MIGRATE_ENV_FILE / CHECK_ENV_FILE naming the main checkout's own local settings file), because this worktree has no Vercel project link; the check proves it before and after."
  - "parseStoredLogo decodes only the first 32 base64 characters (the 24 bytes holding the signature, the IHDR name and the size) with atob, so the module stays pure and works the same in the browser and on the server."
  - "EMPTY_STORED_BRAND is frozen and brandFromRow always hands out a fresh object, so no caller can change the shared empty brand."
metrics:
  duration: "not measured"
  completed: 2026-12-07
actuals:
  tokens: 6800
  tasks: 2
  commits: 6
---

# Phase 19 Plan 02: The brand kept on the account Summary

Nine empty, nullable places for a shaper's logo, layout and five contact lines on every account (migration 0014,
applied to the development database and proven 15 of 15); a premium account's brand read back through an allow-list
that only ever lets a real PNG out; a free account's never read; Export my designs leaves the brand out; and the
privacy page and the delete confirmation say what is kept.

## What changes for the founder

- **Every account now has room for a brand, empty to start.** Beside the shaper's other saved settings there are nine
  new places: their logo (kept as a picture in text form) and its size in pixels, whether it sits on top or at the left
  of the order form's logo box, and the five lines (name, phone, two address lines, email or website). Nobody's account
  has anything in them yet; plans 19-04 to 19-07 add the place to upload and type them.
- **Only on the development database so far.** The live site's database does not have these places yet. That is your
  step, in plan 19-08, before the push: the same three commands as earlier go-lives (check, `npm run db:migrate:prod`,
  check again), expecting `6 of 15 columns` first and `15 of 15 columns` after.
- **A premium shaper's brand now comes back from their account.** Signed in and marked `{"plan": "pro"}` in Clerk, the
  app reads their stored brand on every page. A free or lapsed account's brand is never read, and a lapse never deletes
  it: mark the account premium again and the same brand comes back.
- **Only a real PNG logo can ever come out.** A logo is let through only when it is a PNG, at most 1024 pixels a side
  and 500,000 characters, and its own header agrees with the size stored beside it. Anything else (a JPEG, an SVG, a
  damaged picture) reads as "no logo", and the lines and layout still come back.
- **If the brand can't be read, nothing breaks.** A database hiccup, or the live site running the new code before the
  migration, makes the page say "could not be read" and print today's order form, never an empty brand.
- **Export my designs leaves the brand out.** The file still carries every other App Default Setting; a test proves
  it has no brand field and no picture in it.
- **The privacy page and Delete my account say so.** `/privacy` has a new "Your brand." paragraph straight after
  "Your designs.", the Neon row now reads "Your designs, your brand, account ID", and Delete my account's confirmation
  now ends "…starred blanks, your rack order and your brand."
- **The privacy page's date is left for you.** It still says "Effective date: October 10, 2026". Say whether it
  should change when this goes live.
- **Account deletion already covers the brand.** Deleting an account deletes the whole settings row
  (`lib/db/account-deletion.ts`), so the nine new places go with it; no change was needed.

## The migration (drizzle/0014_brand_preferences.sql)

```sql
ALTER TABLE "user_preferences" ADD COLUMN "brand_logo" text;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_logo_width" integer;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_logo_height" integer;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_layout" text;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_name" text;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_phone" text;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_address_1" text;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_address_2" text;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "brand_contact" text;
```

Nine additions, seven `text` and two `integer`, no default, no `NOT NULL`, no index, nothing dropped. The journal's
new entry is `idx 14`, tag `0014_brand_preferences`, later than idx 13. Generated by `npm run db:generate` and renamed
from `0014_jazzy_lily_hollister` (the file and its journal tag only).

## The column check on the development database

Run from this worktree with `CHECK_ENV_FILE` naming the main checkout's own local settings file (the orchestrator's
route D; this worktree has no Vercel link), and the migration with `MIGRATE_ENV_FILE` the same way. Only names, types
and counts were printed.

**1. Before the migration (exit 1):**
```
user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo missing, brand_logo_width missing, brand_logo_height missing, brand_layout missing, brand_name missing, brand_phone missing, brand_address_1 missing, brand_address_2 missing, brand_contact missing (6 of 15 columns); extra_center_thickness_mm absent (expected absent)
models: locked boolean (1 of 1 columns)
user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
drizzle migrations recorded: 14
EXIT 1
```

**2. After `drizzle-kit migrate` (exit 0, one more migration recorded):**
```
user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text (15 of 15 columns); extra_center_thickness_mm absent (expected absent)
models: locked boolean (1 of 1 columns)
user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
drizzle migrations recorded: 15
EXIT 0
```

**3. After a second `drizzle-kit migrate`, which applied nothing (exit 0, still 15 recorded):**
```
user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text (15 of 15 columns); extra_center_thickness_mm absent (expected absent)
models: locked boolean (1 of 1 columns)
user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
drizzle migrations recorded: 15
EXIT 0
```

Production was not touched.

## Pictures for the founder's look (Task 3)

Under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`:

1. `19-02-privacy-your-brand-desktop.png`: `/privacy` on a computer. At the top, section 2's "Your designs." paragraph
   with the new "Your brand." paragraph straight after it; below the grey band, the services table with the Neon row
   reading "Your designs, your brand, account ID".
2. `19-02-privacy-your-brand-iphone.png`: the same two parts on an upright iPhone.

Both were looked at before committing: the paragraph sits right after "Your designs." and wraps like its neighbours,
and the Neon row reads as ruled. The scratch picture spec and the stitching script are in
`19-02-pictures-source.tar.gz`; the spec was in `e2e/` only for the run and has been removed.

## Founder's look: Approved (2026-12-07)

The founder saw the two pictures (the privacy page's "Your brand." paragraph after "Your designs.", and the Neon row
reading "Your designs, your brand, account ID", on a computer and an iPhone) and answered **"Approved"**. On the
effective date he chose **"Leave it"**: the privacy page keeps "Effective date: October 10, 2026", and plan 19-08
does not touch it. The 15 of 15 column check above stands as the development-database proof; production's migration
is his own step at 19-08. Merged to `premium-branding` as d4ce9359.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (1)-(2) | Nine empty places on every account: schema and migration 0014 | e6b3f2e6 |
| 1 (3)-(5) | The column check reads 15 of 15; Export my designs leaves the brand out | 8cd505ef |
| 2 RED | Failing tests for the logo allow-list, the row reader and the unreadable rule | f5361b0b |
| 2 GREEN | `parseStoredLogo`, `brandFromRow`, `readBrandOrUnreadable`, `readBrandPreference`, the resolver's real read | a2b11c28 |
| 2 (4) | The privacy paragraph, the Neon row and the delete line | ef32d422 |
| 3 | Checkpoint: pictures and this SUMMARY | (this commit) |

## Verification

- `npx tsc --noEmit` clean; `npm run lint` 0 errors (the one existing warning in `lib/db/import-designs-action.test.ts`).
- `npx vitest run lib/brand-preference.test.ts lib/account/ components/account/ lib/db/ownership.test.ts components/brand/ lib/brand/`:
  8 files, 121 tests passed (`lib/brand-preference.test.ts` 28, of which 18 are new and were seen failing first).
- The whole unit suite (`npx vitest run --testTimeout=120000`), on a machine with load averages of 50 to 316 from other
  suites: 263 of 266 files and 15,081 of 15,086 tests passed, 2 skipped. The 3 failures were timeouts in heavy suites
  this plan does not touch. Re-run alone: `components/summary/bottom-sheet-fit.test.ts` and
  `lib/models/rack-stand-in.test.ts` passed; `lib/geometry/shaping-bay.test.ts` timed out again at 120 s, this time on
  a different board (longboard, not mid-length). That file is pure geometry, which a sibling plan is working on, so this is
  load. The orchestrator's suite on the main checkout after the merge is the gate.
- `PW_PORT=3102 IS_WEBPACK_TEST=1 npx playwright test e2e/privacy.spec.ts e2e/brand-summary.spec.ts`: every
  brand-summary test passed on iPhone, Android and desktop (the PDF test skips on the phones by design). The privacy
  footer-link tests that failed under load ("the address had not changed within 5 s") all passed when re-run with
  `--last-failed --workers=1`. One iPhone-only test, "the visit counter is on every page, exactly once", fails each time:
  WebKit's second page load (`/design/rails`) never reaches its "load" event within 30 s. It passes on Android and
  desktop, and nothing in this plan touches RAILS, the analytics script or a signed-out page's server read. A
  pre-existing iPhone privacy.spec failure was already noted before this phase; logged under Deferred Issues.
- Acceptance greps: 9 `ADD COLUMN`, 0 `drop|not null|default`; journal `14 0014_brand_preferences true`;
  `parseStoredLogo`, `readBrandPreference` and `readBrandPreference(userId)` each 1; the privacy paragraph, the Neon row
  and `Effective date: October 10, 2026` each 1; the delete line 1; `delete(userPreferences)` 1, and
  `lib/db/account-deletion.ts` unchanged since 09a9ccb9. `git diff --stat 09a9ccb9 HEAD -- drizzle` lists only the three
  0014 files (the journal, the SQL, the snapshot).

## Deviations from Plan

### Route taken

**1. [Rule 3 - Blocking] The development migration ran by the fallback route**
- **Found during:** Task 1 step (4)
- **Issue:** this worktree has no Vercel project link, so `vercel env pull` cannot run here.
- **Fix:** the orchestrator's ruling D: `MIGRATE_ENV_FILE=<main checkout's local settings file> npx drizzle-kit migrate`
  and `CHECK_ENV_FILE=…` for the check, both from this worktree so its own `drizzle/` folder was applied. The file was
  named in those commands only and never read, printed or copied.

**2. [Picture tooling] Pictures stitched from two parts**
- Section 2 and the services table are far apart on the page, so each picture is the two parts one above the other
  (a grey band between), made with the Python imaging library from the macOS user install. No package was added.

No file outside `files_modified` was changed. STATE.md, ROADMAP.md, `marketing/` and production were not touched.

## Deferred Issues

- `e2e/privacy.spec.ts` "the visit counter is on every page, exactly once" fails on the iPhone profile only (the
  second `page.goto('/design/rails')` times out waiting for "load"). This was already seen before this plan and is
  outside its files; for the orchestrator's full suite to confirm.

## Known Stubs

None. 19-01's stub (a premium account always read as unreadable) is replaced by the real read.

## Threat Flags

None beyond the plan's register. T-19-08 (only a real PNG of the stored size), T-19-09 (the session's own `userId`,
`where clerk_user_id =`), T-19-10 (export excludes the nine keys) and T-19-11 (a failed read answers unreadable) are
mitigated and tested; T-19-12 (production migrated before the push) waits for plan 19-08.

## Self-Check: PASSED

- FOUND: drizzle/0014_brand_preferences.sql, drizzle/meta/0014_snapshot.json, both 19-02 pictures and the source archive.
- FOUND commits: e6b3f2e6, 8cd505ef, f5361b0b, a2b11c28, ef32d422.
