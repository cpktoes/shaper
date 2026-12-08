---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 09
subsystem: brand (YOUR BRAND settings, 3D shaping bay, account preferences)
status: complete
tags: [brand, wall-logo, 3d-bay, migration-0015, settings, premium]
requires:
  - 19-05 (the bay hangs the paper logo on its walls)
  - 19-07 (YOUR BRAND's Paper row, prepareLogo, the logo save queue)
provides:
  - a second, optional wall logo (D-26) kept on the account, saved on its own, hung on the bay's walls
  - the note under the five lines (D-27) and the Wall row's hint (D-28)
  - migration 0015 (three nullable columns) and the column check at 18 of 18
affects:
  - 19-08 (migrates 0014 and 0015 together on production before the push; needs `(18 of 18 columns)`)
tech-stack:
  added: []
  patterns:
    - one pure "which logo hangs" rule (bayLogoOf) shared by the bay and the settings swatch
    - two independent save queues behind one pure module (createBrandLogoSaves), each with its own give-up flag
    - one shared BrandLogoRow component drawn twice (Paper, Wall) with per-kind words and data hooks
key-files:
  created:
    - components/brand/brand-logo-row.tsx
    - lib/brand/logo-saves.ts
    - lib/brand/logo-saves.test.ts
    - components/brand/your-brand-copy.test.ts
    - drizzle/0015_brand_wall_logo.sql
    - drizzle/meta/0015_snapshot.json
    - lib/brand/__fixtures__/logo-wall-white.png
    - e2e/brand-wall-logo.spec.ts
  modified:
    - lib/brand-preference.ts
    - lib/brand-server.ts
    - lib/brand/brand-stand-in.ts
    - lib/db/schema.ts
    - lib/db/queries.ts
    - app/actions/brand.ts
    - components/brand-provider.tsx
    - components/brand/your-brand-section.tsx
    - components/brand/your-brand-copy.ts
    - components/brand/brand-preview.ts
    - components/3d/board-scene.ts
    - components/3d/three-d-screen.tsx
    - scripts/check-preference-columns.ts
    - scripts/make-brand-fixture-logos.ts
    - drizzle/meta/_journal.json
    - e2e/brand-bay.spec.ts
    - e2e/brand-settings.spec.ts
    - e2e/brand-summary.spec.ts
    - e2e/helpers/brand-pictures.ts
decisions:
  - "The walls hang the wall logo, else the paper logo, else the founder's; the order form only ever prints the paper logo (bayLogoOf, premium-only)"
  - "The paper and wall logos save through two separate queues so one failing never blocks or retries the other"
  - "The Paper and Wall rows are one BrandLogoRow component; the Wall row's hint rides in its note slot"
  - "With only a wall logo stored, the walls hang it and SUMMARY's page 1 stays today's free page (the founder to confirm at the look)"
metrics:
  duration: not measured
  completed: 2026-12-08
actuals:
  tokens: 38800
  tasks: 4
  commits: 16
---

# Phase 19 Plan 09: A Second Logo for the Bay's Walls Summary

A premium shaper can now store a second, optional logo just for the 3D bay's walls. It sits on its own Wall row in YOUR BRAND, with its own Upload, Replace and Remove. The bay hangs it on every wall at once. The order form keeps printing the paper logo. A grey note under the five brand lines says they are optional.

## What changes for the founder

- **Two logos instead of one.** YOUR BRAND's Logo block now has two rows:
  - **Paper** is the logo the order form prints. It is unchanged from 19-07.
  - **Wall** is new. Its swatch is drawn on the bay's dark wall colour. It shows your wall logo, or your paper logo while you have no wall logo. Its button reads **Upload Wall Logo…**, then **Replace Wall Logo…** and **Remove Wall Logo…** once one is stored. A hint under the rows says a simple white logo on a see-through background looks best on the walls.
- **Removing the wall logo asks first.** The question reads "Remove your wall logo?" The Keep button comes first. Its line says the 3D bay's walls go back to your paper logo and your order forms don't change.
- **The bay's walls.** A stored wall logo hangs on the back wall, on both side walls, and alone on the back wall when the room is hidden. Otherwise the walls hang the paper logo, as in 19-05. Otherwise they hang the founder's logo. Nothing changes on the printed order form.
- **Only a wall logo stored.** The walls carry it, and SUMMARY's page 1 is today's free page with the shaperassistant.com logo. **Please say whether that is what you want.**
- **The note under the five lines.** It sits under Email or Website and above Layout, on a computer and on a phone: "All five lines are optional. Lines that fit the box print at full size; with Logo on Top, fewer lines leave more room for the logo."
- **Saving.** The wall logo is kept on your account and saved on its own. If its save fails after the retries, only the Wall row says so; the paper logo's save is not affected.
- **Export my designs** still leaves the brand out, wall logo included.

**Stored size of the white test wall logo** (1024 × 512 on every browser):

| Browser | Characters stored |
|---|---|
| iPhone (WebKit) | 21,022 |
| Android (Chromium) | 23,450 |
| Desktop (Chromium) | 23,450 |

All three are well under the 500,000-character cap.

## Column check

**Run by the orchestrator from the main checkout after the merge (2026-12-08), with no settings file named** — the
scripts read `.env.local` (the Neon development branch) on their own. The executor's sandbox had refused the
route-D command (ruling 4), so it stopped and reported.

- `npx --no-install tsx scripts/check-preference-columns.ts` before: `drizzle migrations recorded: 15` (the before
  reading of `user_preferences` was cut from the captured output by the orchestrator's own `tail`; the migration count
  is the proof it had not run).
- `npm run db:migrate`: `[✓] migrations applied successfully!`, then `drizzle migrations recorded: 16`.
- The check after, run twice: `user_preferences: … brand_contact text, brand_wall_logo text, brand_wall_logo_width integer,
  brand_wall_logo_height integer (18 of 18 columns); extra_center_thickness_mm absent (expected absent)`.
- The script itself is updated: it lists the three new columns, and its go-live text names `(18 of 18 columns)`.
  Production's migration is 19-08's and the founder's.

Plan 19-08 must not push without this line.

## Pictures

All fifteen are under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`. I looked at each one before committing it.

| Picture | What it shows |
|---|---|
| `19-09-wall-before-desktop.png` | `wide`, before a wall pick: the Wall swatch shows the paper logo on the wall colour, with Upload Wall Logo… |
| `19-09-wall-after-desktop.png` | after picking the white wall logo through the real picker: the white logo on the dark swatch, Replace Wall Logo… and Remove Wall Logo…, Paper row unchanged |
| `19-09-wall-after-iphone.png` | the same on an iPhone |
| `19-09-wall-remove-confirm-desktop.png` | `wide-white-wall`, the question open: Keep Wall Logo, then Remove Wall Logo |
| `19-09-wall-remove-confirm-iphone.png` | the same on an iPhone; the two buttons stack under the question |
| `19-09-wall-only-settings-desktop.png` | `wall-only`: Paper reads "No logo", Wall shows the white logo, and the preview shows the "Your logo" dashed box |
| `19-09-lines-note-desktop.png` | the note under Email or Website, above Layout |
| `19-09-lines-note-iphone.png` | the same on an iPhone |
| `19-09-bay-wall-back-desktop.png` | the white logo on the back wall |
| `19-09-bay-wall-side-desktop.png` | the white logo on a side wall (19-05's side-wall camera) |
| `19-09-bay-wall-no-room-desktop.png` | the room hidden: the white logo alone, high on the back |
| `19-09-bay-wall-iphone.png` | the white logo on the back wall on an iPhone |
| `19-09-bay-paper-only-desktop.png` | `wide`, no wall logo: the teal paper logo, as 19-05 showed |
| `19-09-bay-wall-only-desktop.png` | `wall-only`: the walls hang the white logo |
| `19-09-summary-wall-only-desktop.png` | `wall-only`: SUMMARY's page 1 is the free page with the shaperassistant.com logo |

The two iPhone settings pictures also show Next.js's dev-only "Rendering…" / "N" badge in the bottom-left corner. That badge is the development server's own, not the app's, and no shaper sees it.

The picture script and its edit helper are archived in `pictures/19-09-pictures-source.tar.gz`. The scratch copy under `e2e/` was deleted and never committed.

## Founder's look: Approved (2026-12-08)

The founder saw the fifteen pictures (the Wall row before and after a white logo on a computer and an iPhone, the
remove question with Keep Wall Logo first, only a wall logo stored, the note under the fifth line on both widths, the
white logo on the back wall, a side wall, alone with no room and on an iPhone, the paper-only bay unchanged, and the
wall-only pair: the walls carrying the logo while the order form prints the plain page) and answered **"Approved"**.
On step 4 he had already ruled at the plan's approval ("Yes, walls only", D-28): the paper logo alone decides what
prints. The optional round trip on his own computer is his after the merge. The development database's column check
and migration (the `18 of 18` line) were run by the orchestrator from the main checkout after the merge (see "Column check"). Merged to `premium-branding` as 1af12129.

## Tasks and commits

| Task | What | Commits |
|---|---|---|
| 1 | Which logo hangs on the walls (bayLogoOf), the white wall fixture, two stand-in choices, the bay's `data-bay-brand-logo` | 881a5284 (RED), 85bc5c1b, 248aeb8f |
| 2 | Three nullable columns + migration 0015, read back only as a safe PNG, kept out of Export my designs, column check at 18 | ee03cef7, 6613e012 (RED), 5115d689 |
| 3 | `saveBrandWallLogo` behind the premium gate; paper and wall saves on separate queues; the provider's wall setter and flag | eb2a2f9a, a5aecb1a (RED), 9faf9bd8, fc72d386 |
| 4 | The wall words + the note (contract test), the shared BrandLogoRow, YOUR BRAND's Wall row, browser tests | 68fa88b9 (RED), 464b7889, 08c3f551, 0b339c50, 728c4e2f |
| 5 | The founder's look | checkpoint, pending |

## Verification

- **Unit tests.**
  - Every brand suite passes: 14 files, 420 tests.
  - Full `npm test`: 15,366 passed and 3 failed. All three failures were 5-second timeouts under load average ~40 (two in bottom-draw, one in shaping-bay), in files this plan does not touch.
  - Re-run alone with a long timeout, those two files pass: 494 of 494.
- **`npx tsc --noEmit`:** clean.
- **`npm run lint`:** 0 errors. One warning remains, pre-existing, in `lib/db/import-designs-action.test.ts`.
- **Browser tests**, all with `PW_PORT=3109 IS_WEBPACK_TEST=1` (each count covers the iPhone, Android and desktop projects together unless noted):

  | Specs | Passed | Skipped |
  |---|---|---|
  | brand-bay + brand-summary | 55 | 8 |
  | brand-upload (desktop only) | 18 | 2 |
  | brand-wall-logo + brand-settings | 92 | 7 |
  | brand-upload + app-settings + brand-bay + brand-summary | 137 | 16 |

  The skipped cases are by design: phone-only checks on the desktop, the desktop-only save-fail and side-wall runs on the phones.
- **What each browser project saw:**
  - **iPhone (WebKit):** the Wall row; the remove question with its buttons stacked; the note above Layout; the white wall logo on the bay's walls; and a stored white logo of 21,022 characters.
  - **Android (Chromium):** the same, with the stored logo at 23,450 characters.
  - **Desktop (Chromium):** all of the above, plus three more checks:
    - the side wall and the room-hidden case;
    - the save-failed line on the Wall row alone;
    - SUMMARY's page 1 staying free with only a wall logo.
- **Untouched areas:**
  - `git diff ae65e16d -- lib/geometry components/print-sheets content/legal marketing` is empty.
  - Under `drizzle/`, only the three 0015 files changed.
  - The four existing fixture PNGs are byte-identical.
- **Not run in a worktree, by the rules:** `npm run build` and `npm run test:e2e:prod`. `e2e:prod` runs at the wave merge.
- **Run by the orchestrator after the merge:** the development column check and `db:migrate`, 18 of 18. See "Column check" above.

## Deviations from Plan

1. **[Rule 3 - Blocking] The development database is not migrated.** The route-D column check and migration command was refused by the sandbox. I reported it rather than working around it (ruling 4). The orchestrator ran it from the main checkout after the merge: 18 of 18 (see "Column check").
2. **[Rule 3 - Blocking] I started my own dev server.** Playwright's built-in server start timed out at 120 s under heavy load. I started my own webpack dev server on 3109 with the non-secret test environment, and Playwright reused it. I stopped it (my own process ids only) before returning.
3. **[Rule 3] Load timeouts re-run alone.** Three unit tests in the full `npm test` timed out under load. I re-ran those two files alone with a long timeout and they passed. They are not this plan's files.
4. **[Rule 3] The picture script was split.** Its first run timed out opening the gear menu once and waited on a 3D board stuck at "loading" once. I split those two pictures, plus two others, into their own tests and re-ran them with retries. All fifteen pictures came from the script, none touched up.
5. **[Rule 2] BrandLogoRow takes a `note` prop.** The Wall row's hint (D-28) is drawn inside the shared row, so it wraps under the Wall row's controls on both widths.
6. **[Rule 1] brand-bay's existing cases.** The plan expected a `wide` case in `e2e/brand-bay.spec.ts`, but the spec had none. The new `data-bay-brand-logo="paper"` expectation went onto the square, tall and very-wide cases that were there.
7. **Commit signature.** Every commit before this one is signed `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`, per ruling A. The session's attribution instruction changed before this closing commit, so this commit is signed with the attribution line that instruction gives.

## Known Stubs

None.

## Threat Flags

None. Every new surface is already in the plan's register:
- the wall-logo column (T-19-42);
- the `saveBrandWallLogo` action (T-19-43);
- Export my designs (T-19-44);
- the deploy order (T-19-45);
- SVG picks (T-19-46);
- failed saves (T-19-47);
- lapsed accounts (T-19-48);
- huge pictures (T-19-49).

Each is mitigated as planned and covered by the unit and browser tests above.

## Self-Check: PASSED

- All eight created files exist.
- All fifteen pictures and `19-09-pictures-source.tar.gz` exist.
- All fifteen task commits (881a5284 … 728c4e2f) are in `git log`.
- `git status --porcelain e2e .planning | grep -E '\.(ts|js|cjs|mjs)$'` prints nothing.
