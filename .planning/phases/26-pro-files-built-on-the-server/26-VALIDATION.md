---
phase: 26
slug: pro-files-built-on-the-server
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-22
---

# Phase 26 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from `26-RESEARCH.md` § M.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (node env) and Playwright (`e2e/`, signed out under fake Clerk keys; `e2e/prod/` against a production build) |
| **Config file** | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| **Quick run command** | `npx vitest run lib/export lib/entitlements lib/pro-files lib/db` |
| **Full suite command** | `npm test`, then `IS_WEBPACK_TEST=1 npm run test:e2e:prod` (via `npx --no-install vercel env run --`); the full browser suite once per phase before the push |
| **Estimated runtime** | quick ~60 s; full unit ~8 min on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the quick command plus the touched spec
- **After every plan wave:** `npm test` and the phone projects of the touched specs (scoped gate: typegen, tsc, lint, unit, touched specs, e2e:prod)
- **Before `/gsd-verify-work`:** full unit suite green, e2e:prod green, the full browser suite's EXIT line read
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

Filled in by the planner from the nine plans (2026-12-22), one row per task. The first column leads with the plan and
task (`26-01 T1` is plan 26-01, task 1). Every task has an automated command; the browser commands are the task's own
acceptance runs and always carry `IS_WEBPACK_TEST=1` and the plan's own port. "created" in the File Exists column
means the task itself writes the test file (the phase is tracer-first, so there is no separate Wave 0 plan).

| Req / Decision | Behavior | Test Type | Automated Command | File Exists | Status |
|----------------|----------|-----------|-------------------|-------------|--------|
| 26-01 T1 · SRV-01, D-02, D-05, D-06, D-08, D-09, D-16, D-17 | Tracer: the One Long Sheet is made by the server and saved in one tap. Per kind: who is refused (signed out, wrong tier, tier unreadable); body over the size limit, unknown kind, bad settings; the 26th file refused with the wait in minutes, refusals and failures not counted, a cap read failure lets the file through; safe file names in the header; the logo only from the caller's own brand; the long sheet's bytes equal the browser's; account deletion removes cap rows | unit, then e2e | `npx vitest run lib/pro-files lib/rate-limit lib/db/account-deletion.test.ts lib/clerk-webhook.test.ts lib/export/pro-files-source.test.ts lib/contact && npx tsc --noEmit`; then `IS_WEBPACK_TEST=1 PW_PORT=3141 npx playwright test e2e/pro-file-route.spec.ts --project=desktop --project=iphone` and `IS_WEBPACK_TEST=1 PW_PORT=3141 npx playwright test e2e/long-sheet.spec.ts --project=desktop` | created (`lib/pro-files/*.test.ts`, `lib/rate-limit/visitor-window.test.ts`, `e2e/pro-file-route.spec.ts`); `e2e/long-sheet.spec.ts` exists | ⬜ pending |
| 26-01 T2 · SRV-01, D-10, D-16 | Migration 0022 (`pro_file_events`) generated, applied to development twice, read back by the column check (four of four columns, index present); the cap's statements proven against the development database | migration + dev read-back | `test -f drizzle/0022_pro_file_events.sql && grep -c "pro_file_events_user_time_idx" drizzle/0022_pro_file_events.sql && npx vitest run lib/db && npx tsc --noEmit`; then the column check and `scripts/check-pro-file-cap.ts` through `npx --no-install vercel env run --` | created (`scripts/check-pro-file-cap.ts`); the column check exists, extended | ⬜ pending |
| 26-01 T3 · SRV-01 | The route is covered by the unreadable-tier scan and by the open-access rule; its source takes the tier only from the reader; a production build loads the route and refuses a signed-out STEP | unit (source scan), then e2e prod | `npx vitest run lib/entitlements/server-trust.test.ts lib/auth/open-access.test.ts lib/pro-files/route-source.test.ts && npx tsc --noEmit && npm run lint`; then `IS_WEBPACK_TEST=1 PW_PROD_PORT=3191 npx --no-install vercel env run -- npm run test:e2e:prod` | exists, extended; `lib/pro-files/route-source.test.ts` and `e2e/prod/pro-file-route.spec.ts` created | ⬜ pending |
| 26-02 T1 · SRV-01, D-05 | One chain from a board's settings to its surface, the same on the server, on the page and in the Shop, on 151 boards; the STEP and 3D .dxf made from it; bytes equal the browser's for every eighth board; a 12'0" board's files whole and over 4.5 MB | unit | `npx vitest run lib/export/design-surface.test.ts lib/pro-files lib/shop lib/export/cad-files.test.ts && npx tsc --noEmit` | created (`lib/export/design-surface.test.ts`, `lib/pro-files/bytes-identity.test.ts`, `lib/pro-files/whole-file.test.ts`) | ⬜ pending |
| 26-02 T2 · SRV-01, D-03, D-07 | The .brd made on the server, byte for byte the page's file; the reader and the notes split out so the page can keep them without the writer | unit | `npx vitest run lib/export lib/pro-files lib/models && npx tsc --noEmit` | created (`lib/export/brd-split.test.ts`); the writer's tests exist | ⬜ pending |
| 26-02 T3 · SRV-01 | Every kind asked of the route in a browser run: each file whole, named and typed right | e2e | `npx tsc --noEmit && npm run lint && npx vitest run lib/pro-files lib/export/design-surface.test.ts`; then `IS_WEBPACK_TEST=1 PW_PORT=3142 npx playwright test e2e/pro-file-kinds.spec.ts --project=desktop` | created (`e2e/pro-file-kinds.spec.ts`) | ⬜ pending |
| 26-03 T1 · SRV-01, D-07, D-11, D-12 | The switch's third state: off, interim, on, read on the server only; interim gives a signed-in shaper everything except private-by-default without a high grant; signed-out is today's answer; Preview is forced off; a board owner counts as signed in for the Shop's logo | unit | `npx vitest run lib/entitlements lib/entitlements-server.test.ts lib/brand lib/shop lib/db lib/shop-logo-server.test.ts lib/pro-files && npx tsc --noEmit` | exists, extended | ⬜ pending |
| 26-03 T2 · SRV-01, D-11 | Each kind × tier × state × sign-in answer pinned (96 rows); the setting never reaches the browser | unit (table + source scan) | `npx vitest run lib/pro-files/tier-matrix.test.ts lib/entitlements && npx tsc --noEmit && npm run lint` | created (`lib/pro-files/tier-matrix.test.ts`, `lib/entitlements/switch-source.test.ts`) | ⬜ pending |
| 26-04 T1 · SRV-01, D-01, D-04, D-09 | Both ways to save behind one constant (one tap; Preparing… then Save); the no-connection line; the cap line with its minutes | unit | `npx vitest run components/pro-files lib/pro-files/protocol.test.ts && npx tsc --noEmit && npm run lint` | created (`components/pro-files/*.test.ts`) | ⬜ pending |
| 26-04 T2 · SRV-01, D-02 | The One Long Sheet's Download PDF on the server's road: nothing fetched ahead, Preparing… on the button, the tier checked before the tap goes out | unit (source) | `npx vitest run lib/export/pro-files-source.test.ts components && npx tsc --noEmit && npm run lint` | exists, extended | ⬜ pending |
| 26-04 T3 · SRV-01, D-01, D-02, D-04, D-09 | The print window in three browsers: one tap and two taps, offline, the cap, a failure, never before the tap; a production build keeps the card locked for a free visitor | e2e, e2e prod | `npx tsc --noEmit && npm run lint && npx vitest run components/pro-files lib/export/pro-files-source.test.ts`; then `IS_WEBPACK_TEST=1 PW_PORT=3144 npx playwright test e2e/long-sheet.spec.ts --project=desktop --project=iphone --project=android` | exists, rewritten | ⬜ pending |
| 26-05 T1 · SRV-01, D-01 | Export STEP File and Export 3D .dxf File: no build ahead, Preparing… on the pressed button only, the server's file and counts | unit (source tests still green) | `npx tsc --noEmit && npm run lint && npx vitest run components lib/export/pro-files-source.test.ts` | exists | ⬜ pending |
| 26-05 T2 · SRV-01, D-03, D-07 | Export .brd File asks the server; the Board file preview is drawn from the server's bytes; Save saves those bytes | unit | `npx tsc --noEmit && npm run lint && npx vitest run components lib/export` | exists | ⬜ pending |
| 26-05 T3 · SRV-01, D-01, D-03, D-04, D-07, D-09 | The 3D page in three browsers: one tap and two taps, never before the tap or on a board change, a 12'0" board whole, offline, the cap, a failure, the saved .brd equal to the writer's bytes, signed-out still gets the .brd | e2e | `npx tsc --noEmit && npm run lint && npx vitest run components lib/export lib/pro-files`; then `IS_WEBPACK_TEST=1 PW_PORT=3145 npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts --project=desktop --project=iphone --project=android` | exists, rewritten | ⬜ pending |
| 26-06 T1 · SRV-01, D-11 | The picker's sixth choice, on its own line, readable at 360 dots; six choices walked | e2e | `npx tsc --noEmit && npm run lint && grep -c "live-interim" components/tier-picker.tsx`; then `IS_WEBPACK_TEST=1 PW_PORT=3146 npx playwright test e2e/tier-picker.spec.ts --project=desktop --project=iphone --project=android` | exists, extended | ⬜ pending |
| 26-06 T2 · SRV-01, D-07, D-11 | The app seen as it will be until charging starts, signed out: the .brd 200, the other three 401; both screens' locks; a production build has no picker | e2e, e2e prod | `npx tsc --noEmit && npm run lint`; then `IS_WEBPACK_TEST=1 PW_PORT=3146 npx playwright test e2e/interim.spec.ts --project=desktop --project=iphone` | created (`e2e/interim.spec.ts`) | ⬜ pending |
| 26-07 T1 · SRV-01, D-15 | No browser file or worker reaches a builder by a plain import, a lazy import or a worker's address (graph walk, five invented paths); the free prints and the board-file reader stay reachable | unit (graph walk) | `npx vitest run lib/export lib/pro-files components && npx tsc --noEmit && npm run lint` | exists, rewritten (`lib/export/pro-files-source.test.ts`) | ⬜ pending |
| 26-07 T2 · SRV-01 | The built browser files hold none of the builders' own text (found in the server's files); a production build hands a signed-out visitor a whole .brd equal to the writer's bytes and answers his STEP 401 | e2e prod (built files searched) | `npx tsc --noEmit && npm run lint && npx vitest run lib/export/pro-files-source.test.ts`; then `IS_WEBPACK_TEST=1 PW_PROD_PORT=3197 npx --no-install vercel env run -- npm run test:e2e:prod` | created (`e2e/prod/pro-files-chunks.spec.ts`) | ⬜ pending |
| 26-08 T1 · D-13 | Why the 17 fail on the emulated iPhone, measured: b1's timings on iPhone and Android, each test sorted slow, race or neither | measurement (e2e runs, written record) | `test -f .planning/phases/26-pro-files-built-on-the-server/26-IPHONE-TESTS.md`, then a count of the page's table lines (the task's own verify command; at least 19 with the header) | created (`26-IPHONE-TESTS.md`) | ⬜ pending |
| 26-08 T2 · D-13 | Each of the 17 passes on the iPhone project or carries a written reason and the founder's real-iPhone check; nothing weakened; the three specs still pass elsewhere | e2e | `npx tsc --noEmit && npm run lint && grep -c "On your iPhone" .planning/phases/26-pro-files-built-on-the-server/26-IPHONE-TESTS.md`; then `IS_WEBPACK_TEST=1 PW_PORT=3148 npx playwright test e2e/brd-fit-preview.spec.ts e2e/shop-logo.spec.ts e2e/tip-below-center.spec.ts --project=desktop --project=android` and the same three on `--project=iphone` | exists | ⬜ pending |
| 26-09 T1 · D-10, D-12, D-13, D-14, D-15, D-18 | The founder's go-live page: both tables, the three settings, the Preview look, the setting step, the live look on his own devices | document check | `grep -c "pro_file_events" .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md && grep -c "interim" .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md && grep -c "Preview look" .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md` | exists, extended | ⬜ pending |
| 26-09 T2 · SRV-01, D-15 | The phase's gate once: types, lint, the unit suite, the whole browser suite, the production-build specs, the development read-backs; no package added and no board maths changed since the phase's first code | full gate | `npx tsc --noEmit && npm run lint && npx vitest run lib/pro-files lib/entitlements lib/export/pro-files-source.test.ts && grep -c "Proven on development (Phase 26)" .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md`; then `npm test`, `IS_WEBPACK_TEST=1 PW_PORT=3149 npm run test:e2e`, `IS_WEBPACK_TEST=1 PW_PROD_PORT=3199 npx --no-install vercel env run -- npm run test:e2e:prod` | exists | ⬜ pending |

Two of the research's seeded rows are restated by the plans:

- **"A production build serves a 12'0" STEP whole."** A production build cannot play a signed-in shaper (the test
  stand-ins are dead there), so it cannot be asked for a STEP. The plans prove the same thing in three places: the unit
  suite builds a 12'0" board's STEP and 3D .dxf whole, each over 4.5 MB (26-02 T1); the dev-server browser run saves
  both through the route with the stand-in shaper (26-05 T3); and a production build serves a signed-out visitor's
  .brd whole and refuses his STEP (26-07 T2). Vercel's own streaming past 4.5 MB stays the founder's Preview look (D-18).
- **"Built-chunk grep script."** It is a production-build spec, `e2e/prod/pro-files-chunks.spec.ts` (26-07 T2), in the
  idiom of the picker's own production-build proof, so it runs with every `npm run test:e2e:prod`.

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

The phase is tracer-first, so there is no separate Wave 0 plan: each item below is written by the task named beside
it, before or with the code it tests.

- [ ] `lib/export/design-surface.ts` + its identity test — 26-02 T1
- [ ] `lib/pro-files/*` (parse, headers, cap, errors) and their tests; a fake cap store — 26-01 T1
- [ ] the jsPDF server-bundle spike (research § G) — 26-01 T1 is that spike (the tracer is the long sheet, the one kind
  that asks it), on the webpack dev server; 26-01 T3 makes one Turbopack build attempt; Vercel's own build is the
  founder's Preview look (D-18)
- [ ] migration 0022 + schema + `accountDeletionStatements` entry — 26-01 T1 (schema, deletion) and 26-01 T2 (migration)
- [ ] the route-handler scan extension of `server-trust.test.ts` — 26-01 T3
- [ ] a built-chunk search of the production build — 26-07 T2 (`e2e/prod/pro-files-chunks.spec.ts`)
- [ ] the browser path's own files recorded as digests before that code is removed — 26-01 T1 (long sheet) and
  26-02 T1, T2 (STEP, 3D .dxf, .brd), `lib/pro-files/__fixtures__/browser-file-digests.json`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Files save from Chrome + Safari on a computer, Safari on a real iPhone, and the Home Screen app; "Preparing…" and the failed line read right | SRV-01, D-14 | an emulated phone does not count (PROJECT.md Key Decisions) | the founder, after the deploy: the checklist's live look (26-09 T1's second human check) |
| A 12'0" board's STEP and 3D .dxf stream past 4.5 MB on Vercel; one long sheet saves and opens (the PDF maker inside Vercel's own build) | SRV-01, D-18 | only Vercel itself proves the streaming and its own build | the founder, on a Preview of the branch before go-live: the checklist's Preview look (26-09 T1's first human check) |
| One tap saves on a real iPhone's Safari and in the Home Screen app; if it does not, the two-tap way ships | SRV-01, D-01, D-14 | a hidden-frame save is the browser's own behaviour, not the page's | the founder, on the Preview and the live look; the change is one word, `PRO_FILE_DELIVERY` (26-04, 26-05 human checks) |
| iPhone tests left failing are this machine's test browser, not the app | D-13 | needs his real iPhone | the founder, the "On your iPhone" list of `26-IPHONE-TESTS.md`, copied onto the live look (26-08 T2's human check) |
| A signed-in shaper with no Pro mark, in the interim state, gets the four files and Make private, and his new boards start public | SRV-01, D-11 | the browser suite runs signed out; a signed-in interim shaper is held by unit tables | the founder, on his own machine with the picker's sixth choice (26-06 T2's human check), then on the live look |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
