---
phase: 26-pro-files-built-on-the-server
plan: 01
subsystem: pro-files
status: complete
tags: [pro-files, long-sheet, route-handler, jspdf, rate-limit, drizzle, neon, entitlements, vitest, playwright]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "resolveEntitlements (the one way to ask what an account may do), the tier table's feature ids, the server-trust scan this plan extends, the brand stand-in the browser suite plays a Pro shaper with"
  - phase: 20-premium-branding
    provides: "buildLongSheetPdf and longSheetFileName, imported on the server unchanged"
provides:
  - "POST /api/pro-files: the one route every Pro file is made by (nodejs runtime, 120 s); today it has one builder, the One Long Sheet"
  - "lib/pro-files/serve.ts: serveProFile(request, deps), the ordered steps (same-site, size and allow-lists, tier, one-at-a-time, cap, validator, brand, builder, count, streamed answer)"
  - "lib/pro-files/protocol.ts: the words both sides share (route address, four kinds and their features, four form fields, result cookie name and values, the ProFile shape, the limits)"
  - "lib/pro-files/cap.ts + cap-store.ts + visitor-cap.ts and lib/rate-limit/visitor-window.ts: 25 files an hour, per account in Postgres and per connection in memory"
  - "components/pro-files/pro-file-delivery.ts: startProFile, the one-tap save (a form posted inside the tap into a hidden frame, the answer read back from a cookie)"
  - "the pro_file_events table, migration 0022, applied to the development database; account deletion clears it"
  - "the server-trust scan now reads every route handler; lib/pro-files/route-source.test.ts; the route in the open-access test; a production-build spec"
  - "lib/pro-files/__fixtures__/browser-file-digests.json and the script that writes it: what the browser's own way made, for the server's files to be held to"
affects: [26-02, 26-03, 26-04, 26-05, 26-06, 26-07, 26-08, 26-09]

actuals:
  tokens: 54700   # chars/4 over the hand-written diff (about 219,000 characters); the generated migration snapshot and the digest fixture are left out
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A route handler is a thin file: runtime, maxDuration and one exported async function that hands the real reader, stores and builders to a function under lib/ which takes everything outside as an argument and is tested with plain objects"
    - "A refusal on an unreadable tier is written `if (tier.unreadable) return refusal(...)` before the first read of tier.entitlements, the shape the scan looks for"
    - "A file's bytes are checked against the browser's by a digest recorded from a separately written road (scripts/extract-phase26-file-digests.ts), the PDF's date and id lines removed"
    - "A cap is two halves: a peek that records nothing, and a record made only after the file exists"

key-files:
  created:
    - app/api/pro-files/route.ts
    - lib/pro-files/protocol.ts
    - lib/pro-files/request.ts
    - lib/pro-files/headers.ts
    - lib/pro-files/cap.ts
    - lib/pro-files/cap-store.ts
    - lib/pro-files/visitor-cap.ts
    - lib/pro-files/long-sheet.ts
    - lib/pro-files/serve.ts
    - lib/rate-limit/visitor-window.ts
    - components/pro-files/pro-file-delivery.ts
    - scripts/extract-phase26-file-digests.ts
    - scripts/check-pro-file-cap.ts
    - lib/pro-files/__fixtures__/browser-file-digests.json
    - drizzle/0022_pro_file_events.sql
    - drizzle/meta/0022_snapshot.json
    - lib/pro-files/protocol.test.ts
    - lib/pro-files/request.test.ts
    - lib/pro-files/headers.test.ts
    - lib/pro-files/cap.test.ts
    - lib/pro-files/long-sheet.test.ts
    - lib/pro-files/serve.test.ts
    - lib/pro-files/route-source.test.ts
    - lib/rate-limit/visitor-window.test.ts
    - e2e/helpers/pro-files.ts
    - e2e/pro-file-route.spec.ts
    - e2e/prod/pro-file-route.spec.ts
  modified:
    - components/template/export-preview-dialog.tsx
    - lib/db/schema.ts
    - lib/db/account-deletion.ts
    - lib/db/account-deletion.test.ts
    - lib/clerk-webhook.ts
    - lib/clerk-webhook.test.ts
    - lib/clerk-webhook-route.test.ts
    - lib/export/pro-files-source.test.ts
    - lib/entitlements/server-trust.test.ts
    - lib/auth/open-access.test.ts
    - scripts/check-preference-columns.ts
    - drizzle/meta/_journal.json
    - e2e/long-sheet.spec.ts
    - .planning/WINDOWS.md

key-decisions:
  - "The ProFile shape lives in lib/pro-files/protocol.ts (the browser's delivery code needs no part of it, but every builder and the serving code do); long-sheet.ts and serve.ts re-export the type"
  - "A builder is handed one object ({ fields, system, brandLogo, nowMs }) and may answer a ProFile or a promise of one, so plan 26-02's three builders need no change to serveProFile"
  - "The body limit stays 128 KB: the largest fixture board's request is 7,851 bytes, the largest shipped catalogue blank makes 11,684, and the save validator's own ceiling (three 200-knot curves) about 32,000"
  - "next.config.ts is unchanged: jsPDF bundles into the server under webpack (dev and production) and under Turbopack with no serverExternalPackages line"
  - "When the shaper's brand cannot be read the long sheet is refused (503), as the plan rules; before this plan the in-browser build saved a sheet with our wordmark instead"

patterns-established:
  - "Rule 4 of the server-trust scan: every route.ts under app/api/ and every file under lib/pro-files/ (protocol.ts apart) stops on an unreadable tier before it reads what the tier includes, and reads no tier from the request"
  - "A browser test that makes Pro files is its own visitor (becomeNewVisitor), so one test's files never count against another's 25"

requirements-completed: [SRV-01]  # copied from the plan. SRV-01 is begun, not finished: one of the four Pro files (the One Long Sheet) is made on the server; the other three move in 26-02 and the browser's builders leave in 26-05.

coverage:
  - id: D1
    description: "A Pro shaper taps Download PDF once and the server makes the long sheet; nothing asks the route before the tap; the page sends four fields and no logo"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/pro-file-route.spec.ts (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A caller without the tier, an unreadable tier, a bad or oversized request, a cross-site request: each refused in order, nothing built, nothing counted"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/pro-files/serve.test.ts, lib/pro-files/request.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pro-file-route.spec.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "25 files an hour; the 26th waits; only a made file is counted; the count fails open"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/pro-files/cap.test.ts, lib/rate-limit/visitor-window.test.ts, lib/pro-files/serve.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pro-file-route.spec.ts (25 pass, the 26th is 429 with minutes)"
        status: pass
      - kind: script
        ref: "scripts/check-pro-file-cap.ts against the development database"
        status: pass
    human_judgment: false
  - id: D4
    description: "The server's long sheet equals the browser's for 151 boards (163 sheets), date and id lines apart"
    requirement: SRV-01
    verification:
      - kind: unit
        ref: "lib/pro-files/long-sheet.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "The route loads and refuses in a production build; the dev stand-in is dead there"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/prod/pro-file-route.spec.ts (iphone, android, desktop)"
        status: pass
    human_judgment: false
  - id: D6
    description: "A real iPhone saves the sheet in one tap (Safari and the Home Screen app), and Vercel's own Preview build serves the route"
    requirement: SRV-01
    verification:
      - kind: backstop
        ref: "the founder's real-iPhone check (D-14) and his Preview look (D-18), end of phase"
        status: pending
    human_judgment: true
---

# Phase 26 Plan 01: The One Long Sheet, made on the server

**A shaper whose plan includes the One Long Sheet taps Download PDF exactly as before, and the PDF that saves is now made by the server: the page sends the board's settings and nothing else, the server checks the plan, makes the sheet with the shaper's own saved logo, counts it against 25 an hour, and streams it back.**

## Read this first

- **Nothing a shaper sees has changed.** One tap, "Preparing…" for a moment, the sheet saves under the board's name, the window closes. The sheet is the same sheet: for 151 test boards (163 sheets with the Metric and logo variants) the server's PDF matches the browser's old one byte for byte, apart from the date and id stamped inside the file.
- **Nothing touched production.** No push, no merge, no deploy, no production command. Migration 0022 is on the **development** database only. It is additive, so at go-live it runs on production **before** the code ships (CLAUDE.md, Database).
- **One behaviour did change, on purpose (the plan's ruling):** when the server cannot read a Pro shaper's brand, it now refuses the sheet and the window says "Couldn't make the sheet — try again." Before, the browser saved the sheet with our wordmark in the logo's place. One of the two set-aside browser tests below is that old behaviour.
- **Two browser tests are set aside for plan 26-04** (below), and recorded in `.planning/WINDOWS.md` so they cannot be forgotten at ship time.
- **Still for the founder, at the end of the phase:** a real iPhone (Safari and the Home Screen app) saving the sheet in one tap, and a look at Vercel's Preview. Automation proved the iPhone path only in Playwright's WebKit.

## Performance

- **Duration:** about 48 minutes
- **Started:** 2026-12-23T10:09:34Z
- **Completed:** 2026-12-23T10:58:00Z
- **Tasks:** 3 of 3
- **Files:** 27 created, 14 modified

## Accomplishments

- One route, `POST /api/pro-files`, makes a Pro file end to end: it refuses a request from another site, reads at most 128 KB and exactly four fields, asks the one place that knows a shaper's plan, refuses when that cannot be read, holds each shaper to one file at a time and 25 an hour, checks the board exactly as a save does, reads the shaper's logo itself, builds, counts, and streams the file back.
- TEMPLATE's Download PDF for the One Long Sheet now goes through it, in one tap, on a computer and on an iPhone (Playwright's WebKit).
- The count has a table (`pro_file_events`), a migration (0022), a proof against the real development database, and it is cleared when an account is deleted.
- The scan that guards every save now guards every route handler too, and was shown to catch made-up bad routes before it was trusted with the real one.

## What plan 26-02 needs: the shapes as built

All in `lib/pro-files/`. These are the exact declarations.

```ts
// protocol.ts (shared with the browser; types and plain values only)
export interface ProFile {
  fileName: string;
  mime: string;
  bytes: Uint8Array;
  counts: readonly number[]; // the writer's own counts, at most two; [] for the long sheet
}
export const PRO_FILE_KINDS = ["step", "dxf", "long-sheet", "brd"] as const;
export type ProFileKind = (typeof PRO_FILE_KINDS)[number];
// PRO_FILE_FEATURE: step -> "step-export", dxf -> "dxf-export", long-sheet -> "long-sheet", brd -> "brd-export"
export function proFileName(kind: ProFileKind, boardName: string): string; // stem + ".step" | "-3d.dxf" | "-long-sheet.pdf" | ".brd"

// serve.ts
export interface ProFileBuildInput {
  fields: DesignSnapshotFields; // already through buildSnapshot + parseSnapshot
  system: UnitsSystem;
  brandLogo: BrandLogo | null;  // read on the server, for the long sheet only; null for every other kind
  nowMs: number;
}
export type ProFileBuilder = (input: ProFileBuildInput) => ProFile | Promise<ProFile>;
export type ProFileBuilders = Partial<Record<ProFileKind, ProFileBuilder>>;
export async function serveProFile(request: Request, deps: ProFileDeps): Promise<Response>;
// ProFileDeps: { resolveEntitlements, resolveBrand, carryOverTipStyle, capStore, visitorCap, builders, nowMs: () => number, log }
```

To add a kind, 26-02 writes a builder file under `lib/pro-files/` that answers a `ProFile`, and adds one line to the `builders` object in `app/api/pro-files/route.ts`. A kind with no builder is refused 400 after the tier says yes; nothing else in `serve.ts` needs to change. The route today:

```ts
builders: { "long-sheet": ({ fields, system, brandLogo }) => longSheetFile(fields, system, brandLogo) },
```

Other names 26-02 to 26-05 will reach for:

- `headers.ts`: `contentDisposition(fileName)`, `proFileSetCookie(token, value, secure)`, `streamOf(bytes)`, `fileResponse(file, token, secure)`, `refusal(code, token, secure, minutes?, status?)`, `PRO_FILE_STATUS`.
- `protocol.ts`: `PRO_FILE_ROUTE` (`/api/pro-files`), `PRO_FILE_FIELDS` (`kind`, `system`, `token`, `payload`), `proFileCookieName(token)` (`pro-file-<token>`), `proFileResultValue` / `parseProFileResult` (`ok`, `ok:<n>`, `ok:<n>:<n>`, `err:<code>`, `err:cap:<minutes>`), `PRO_FILE_ERROR_CODES` (`bad`, `signin`, `tier`, `cap`, `busy`, `unreadable`, `fail`), `PRO_FILE_CAP_PER_HOUR` (25), `PRO_FILE_BODY_MAX_BYTES` (131,072), `PRO_FILE_POLL_MS` (250), `PRO_FILE_TIMEOUT_MS` (45,000).
- `components/pro-files/pro-file-delivery.ts`: `startProFile({ kind, system, snapshot }): { done: Promise<ProFileOutcome>; cancel: () => void }`. The outcome is `saved` (with counts), `refused` (with the code and, beside `cap`, the minutes), `failed`, and two kinds declared for plan 26-04 and not yet produced: `ready` (the two-tap way) and `offline`. `PRO_FILE_DELIVERY` is `"form"`.
- `e2e/helpers/pro-files.ts`: `becomeNewVisitor(page)` (answers the address), `proFileForm(fields)`, `routeRequestsOf(page)`, and also `postProFile`, `resultCookieOf`, `freshToken`, `presetBoard`.
- The digest fixture is keyed by kind. The script keeps any kind it does not record itself, so 26-02 adds `step`, `dxf` and `brd` beside `long-sheet`.

**Two corrections the plan's own text already carried, confirmed in the build:** the result cookie is `Path=/` (the page that reads it is not under the route's path), and a production build cannot play a signed-in shaper, so the production spec proves only that the route loads and refuses.

## The five things the plan asked this page to say

1. **`next.config.ts` did not need the jsPDF line.** It is unchanged. The route bundles jsPDF with no `serverExternalPackages` entry on webpack's dev server (the browser tests saved real sheets through it), in a webpack production build, and in a Turbopack production build.
2. **The Turbopack attempt built.** One run of `npx --no-install vercel env run -- npx next build`, quoted:

   ```
   ▲ Next.js 16.3.6 (Turbopack)
   ✓ Compiled successfully in 14.9s
   ├ ƒ /api/pro-files
   EXIT 0
   ```

   The plan expected Turbopack to fail to resolve `next` in a worktree. It did not here, because this worktree's `node_modules` is a real cloned folder and not a link. One step further than the plan asked: the production spec's two questions were put to that Turbopack-built server (`next start` on port 3191) and both passed (`2 passed`, signed out is 401 with `err:signin`, an unknown kind is 400), so the route loads jsPDF under Turbopack too. Vercel's own build of the founder's Preview is still where Turbopack's answer is finally seen (D-18).
3. **Two tests in `e2e/long-sheet.spec.ts` are marked `fixme` for plan 26-04**, each with a one-line reason above it:
   - "premium with a brand that failed to load: the card is still live": it expects the sheet to save without a logo; the server now refuses when it cannot read the brand.
   - "premium: a builder that fails to arrive says so, and the next press fetches it again": it tests the page's own builder failing to load; a press now asks the server.
   The other seven pass unchanged, with `becomeNewVisitor` added to the `beforeEach` and nothing else touched.
4. **The body limit is 128 KB** (131,072 bytes), as planned. Every fixture board's request is under half of it; the largest is 7,851 bytes.
5. **The column check's nine lines**, read back from the development database after the migration (exit 0):

   ```
   user_preferences: planer_max_depth_mm double precision, deck_skin_mm double precision, tip_style text, hidden_blank_makers text, rack_order text, starred_blanks text, brand_logo text, brand_logo_width integer, brand_logo_height integer, brand_layout text, brand_name text, brand_phone text, brand_address_1 text, brand_address_2 text, brand_contact text, brand_wall_logo text, brand_wall_logo_width integer, brand_wall_logo_height integer, display_name text, brand_in_shop boolean (20 of 20 columns); extra_center_thickness_mm absent (expected absent); user_preferences_display_name_key_idx present, every space ignored (expected present, every space ignored)
   models: locked boolean, is_public boolean, hidden_at timestamp with time zone, started_from_id uuid, started_from_name text, copy_count integer (6 of 6 columns)
   user_blanks: id uuid, clerk_user_id text, copy jsonb, rocker jsonb, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns)
   model_ratings: model_id uuid, clerk_user_id text, stars smallint, created_at timestamp with time zone, updated_at timestamp with time zone (5 of 5 columns)
   blanks: curves jsonb, rocker_name text, rockers jsonb (3 of 3 columns)
   display name key: 7 of 7 spellings of Salt Line fold to saltline here, as the app folds them; this database's \s alone takes out a no-break space: yes
   account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns), primary key present
   pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present
   drizzle migrations recorded: 23
   ```

## The database, step by step (development only)

- Before: the check printed `pro_file_events missing (0 of 4 columns)` and `drizzle migrations recorded: 22`, exit 1.
- `npm run db:generate -- --name pro_file_events` wrote `drizzle/0022_pro_file_events.sql`, its snapshot and journal entry 22. Nothing in it was edited by hand. It holds one `CREATE TABLE` and one `CREATE INDEX` and touches no other table:

  ```sql
  CREATE TABLE "pro_file_events" (
  	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pro_file_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
  	"clerk_user_id" text NOT NULL,
  	"kind" text NOT NULL,
  	"made_at" timestamp with time zone DEFAULT now() NOT NULL
  );
  --> statement-breakpoint
  CREATE INDEX "pro_file_events_user_time_idx" ON "pro_file_events" USING btree ("clerk_user_id","made_at" DESC NULLS LAST);
  ```
- `npx --no-install vercel env run -- npm run db:migrate`, twice. Both ended `[✓] migrations applied successfully!`, exit 0. The Vercel command said `Downloading development environment variables` each time.
- After: the nine lines above, exit 0, `drizzle migrations recorded: 23`. The second migrate changed nothing (22, then 23, still 23).
- `scripts/check-pro-file-cap.ts`, through the same Vercel command, exit 0:

  ```
  ok: an account that has made nothing reads as 0 used (read 0)
  ok: and its first file is allowed
  ok: after 24 files it reads as 24 used (read 24)
  ok: and file 25 is allowed
  ok: after 25 files it reads as 25 used (read 25)
  ok: and the database works out a wait of 1 to 60 whole minutes (read 60)
  ok: and file 26 is refused, told to wait 60 minutes
  ok: the table holds exactly 25 rows for the invented account
  ok: every row this check wrote was removed (0 left)
  ```

**For go-live (the founder's, not done here):** `MIGRATE_ENV_FILE=<his file> npx --no-install drizzle-kit migrate`, then `CHECK_ENV_FILE=<his file> npx --no-install tsx scripts/check-preference-columns.ts`, expecting the `pro_file_events: … (4 of 4 columns), index present` line and one more migration recorded, before the deploy.

## The digest fixture

Written by `npx --no-install tsx scripts/extract-phase26-file-digests.ts` from the repository root (4.5 seconds; running it twice writes the same bytes). It recorded 163 long sheets: all 151 fixture boards in Imperial with no logo, and the first twelve again in Metric with the stand-in's `wide` logo. The script writes the print window's and the design store's own derivation out line for line and calls `buildLongSheetPdf` directly; the server reaches the same numbers through `summarizeDesign`. All 163 matched on the first comparison, so neither road needed a correction and the fixture was never touched by hand.

## Test results

| Gate | Result |
| --- | --- |
| `npx vitest run lib/pro-files lib/rate-limit lib/db/account-deletion.test.ts lib/clerk-webhook.test.ts lib/clerk-webhook-route.test.ts lib/export/pro-files-source.test.ts lib/contact` | exit 0, 15 files, 410 tests |
| `npx vitest run lib/entitlements/server-trust.test.ts lib/auth/open-access.test.ts lib/pro-files/route-source.test.ts` | exit 0, 3 files, 128 tests |
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (three warnings, all in two files this plan did not touch) |
| `e2e/pro-file-route.spec.ts`, desktop and iphone, webpack dev server on 3141 | exit 0, 8 passed |
| `e2e/long-sheet.spec.ts`, desktop | exit 0, 7 passed, 2 set aside |
| `IS_WEBPACK_TEST=1 PW_PROD_PORT=3191 npx --no-install vercel env run -- npm run test:e2e:prod` | `EXIT 0`, 71 passed, 7 skipped; the new spec ran on iphone, android and desktop |
| `npx --no-install vercel env run -- npx next build` (Turbopack) | `EXIT 0` |
| `npm test` | `EXIT 0`; `Test Files  370 passed (370)`; `Tests  18494 passed | 2 skipped (18496)` |

## Task Commits

1. **Task 1 (the tracer): the One Long Sheet is made on the server** - `0889666c` (feat)
2. **Task 2: the table that counts Pro files, on the development database** - `d43a071d` (feat)
3. **Task 3: the route held to the server's trust rules, proven in a production build** - `a978db02` (test)

The tracer's gate (an autonomous run): its checks were run again after the last edit of Task 1 and passed before Task 2 began.

## Decisions Made

- `ProFile` is declared in `protocol.ts` and re-exported as a type from `long-sheet.ts` and `serve.ts`, so a builder file and the serving code import one name from wherever is nearest.
- `ProFileBuilder` takes one object and may be async; `nowMs` in `ProFileDeps` is a function, so a test moves the clock between requests.
- `refusal` takes an optional fifth argument, a status, because a body over the limit (413) and a request from another site (403) both carry the code `bad`.
- The serving file is handed the reader by the route and imports no reader itself. `route-source.test.ts` pins that, so its tests can hand it a plain written answer.
- The unreadable stop is written in the exact shape Phase 25's scan already recognised, so the route passed the extended scan with no special case.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The webhook route's own test still expected five deletes**
- **Found during:** Task 1
- **Issue:** `lib/clerk-webhook-route.test.ts` is not in the plan's file list, but it pins the delete statements the real webhook route sends. With the sixth delete (the file counts) it answered 500 instead of 200.
- **Fix:** the test now expects six statements, pins the new one's SQL, and expects the note to Clerk to end `, file counts 3`.
- **Files modified:** lib/clerk-webhook-route.test.ts
- **Commit:** 0889666c

**2. [Rule 1 - Bug] Doubled brackets in the count's read**
- **Found during:** Task 1, the first run of `cap.test.ts`
- **Issue:** Drizzle wraps a sub-query in brackets itself; my own pair around it made `(((select …)))`. Harmless to Postgres, but not the text the test pinned.
- **Fix:** removed my pair. The statement then ran correctly against the development database (the cap check above).
- **Files modified:** lib/pro-files/cap-store.ts
- **Commit:** 0889666c

### Other differences

- **The Turbopack build ran.** The plan's must-have says an agent cannot run it in this worktree. It built (see above), and the route was also asked its two production questions on that build. Not a change to any file; reported because it differs from what the plan expected.
- **`retryLongSheet` was removed from the print window.** After the change nothing called it; the fetch-ahead it belonged to is kept, as the plan says, for 26-04 to remove.
- **`becomeNewVisitor` answers the address.** A request sent by `page.request` does not carry the page's extra headers, so the direct-request tests pass the address themselves. The helper file also holds `postProFile`, `resultCookieOf`, `freshToken` and `presetBoard`, beyond the three the plan names.
- **The scan has three guards the plan did not list**, each tried on a made-up offender: a route that exports a method as a constant or from a list, a tier read by a quoted field name, and a tier read in an arrow function at the top of a file are all refused, because the scan reads function declarations only and could not vouch for them otherwise.
- **`.planning/WINDOWS.md`** gained two `skipped-test` entries for the set-aside tests. STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.

## For plan 26-04 (not defects of this plan)

- The print window shows one line for every refusal ("Couldn't make the sheet — try again."). It does not yet say "sign in", "not on your plan" or "wait N minutes"; `startProFile` already hands those apart (`refused` with a code and the minutes).
- The page gives up waiting after 45 seconds (`PRO_FILE_TIMEOUT_MS`) while the route allows 120. A sheet takes under a second on the dev server; 26-04 should set the page's wait with the slower STEP file in mind.
- The long sheet's fetch-ahead of the browser builder (`fetchLongSheet`, `longSheetStatus`) is still in the window and now does nothing useful.

## Issues Encountered

- A first draft of the older-blank test used a Tip Style word that does not exist; the type check caught it and the test now deletes all three cut fields, as a real older blank has none, and checks the built board carries the looked-up style.
- One source test counted the word `form` and found it inside the content type's own text; the count now ignores a word between hyphens.

## Known Stubs

None. Two outcome kinds in `pro-file-delivery.ts` (`ready`, `offline`) are declared for plan 26-04 and never produced yet; nothing on screen depends on them.

## Threat Flags

None beyond the plan's own threat model: the new endpoint (`/api/pro-files`) and the new table (`pro_file_events`) are both in it (T-26-01 to T-26-13).

## User Setup Required

None now. At go-live the founder runs migration 0022 on production before the deploy (above).

## Next Phase Readiness

- 26-02 can add the STEP, DXF and .brd builders against the shapes above with no change to the route's steps.
- The development database has the table; production does not, by design, until go-live.

## Self-Check: PASSED

- Every file under key-files exists on disk (checked by name).
- Commits `0889666c`, `d43a071d` and `a978db02` are in `git log`.
- `git status --short -- package.json package-lock.json lib/geometry lib/contact next.config.ts` prints nothing; no commit deleted a file.
