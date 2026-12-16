---
phase: 22
slug: high-res-blanks-from-the-makers-shape3d-files
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-14
---

# Phase 22 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (unit, `lib/**/*.test.ts` + `components/**/*.test.ts`, node environment) + Playwright (three projects: iphone, android, desktop; `e2e/prod` against a production build) |
| **Config file** | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| **Quick run command** | `npx vitest run lib/blanks lib/geometry/blank-fit.test.ts lib/geometry/custom-rocker.test.ts lib/geometry/blank-top-view.test.ts` (measured 2026-12-14 before the phase: 10 files, 471 tests, 19.84 s; the phase adds about ten files under `lib/blanks/`) |
| **Full suite command** | `npx vitest run` (measured 2026-12-14: 316 files, 16,476 tests, 661 s — 11 min 3 s wall); browser: `PW_PORT=<assigned> IS_WEBPACK_TEST=1 npx playwright test e2e/blank-rockers.spec.ts e2e/blank-picker.spec.ts` per wave, the FULL `npm run test:e2e` once in 22-07 before the push |
| **Estimated runtime** | ~22 seconds (quick run) · ~11 minutes (whole unit suite) · hours (full browser suite, 22-07 only) |

---

## Sampling Rate

- **After every task commit:** Run the task's own `<automated>` command (each is a scoped `npx vitest run …`, under 60 s, or one Playwright spec)
- **After every plan wave:** Run `npx vitest run` (whole unit suite) and the phase's browser specs on the merged branch (`e2e/blank-rockers.spec.ts`, `e2e/blank-picker.spec.ts`, `e2e/rocker-top-view.spec.ts`)
- **Before `/gsd-verify-work`:** `npm run lint`, `npx tsc --noEmit`, `npx vitest run`, `npm run test:e2e` (full, once), `npm run test:e2e:prod` — all green in 22-07-GATE.md
- **Max feedback latency:** 22 seconds (quick run)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 22-01-01 | 01 | 1 | D-02, D-05, D-07, D-17 | T-22-01 / T-22-03 | the scanner never reads Name/Author/License/Comment (four canaries never emitted); non-increasing knots throw; every generated string allow-listed | unit (synthetic XML) | `npx vitest run lib/blanks/shape3d lib/geometry/units.test.ts lib/geometry/blank-fit.test.ts lib/units-isolation.test.ts` | ❌ W0 (22-01 creates `lib/blanks/shape3d/{scan,bezier,thin,stations,match-us-blanks,gate}.test.ts`) | ⬜ pending |
| 22-01-02 | 01 | 1 | D-01, D-02, D-05, D-06, D-07, D-19, D-20 | T-22-01 / T-22-02 / T-22-05 | the generated file holds figures only (key walk: no author/license/comment/file/path/source); `10'6"AX` absent; `git status` names nothing under `3D_blank_files`; oracle re-derivation per variant | unit (CI-safe, reads committed JSON + fixtures) | `npx vitest run lib/blanks/shape3d-generated.test.ts lib/blanks/catalog.test.ts lib/blanks/shape3d` | ❌ W0 (22-01 creates `lib/blanks/shape3d-generated.test.ts`; `catalog.test.ts` exists) | ⬜ pending |
| 22-01-03 | 01 | 1 | D-03, D-05, D-16, D-20 | T-22-04 | `readShippedCatalog` throws on a malformed merged record; `prepareBlank` curve branch only when `curves` present; `readSeedCatalog` untouched (diff empty) | unit + e2e (tracer) | `npx vitest run lib/blanks/shipped-catalog.test.ts lib/geometry/blank-fit.test.ts lib/geometry && PW_PORT=3131 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-rockers.spec.ts` | ❌ W0 (22-01 creates `lib/blanks/shipped-catalog.test.ts`, `e2e/blank-rockers.spec.ts`) | ⬜ pending |
| 22-02-01 | 02 | 2 | D-13, D-17, D-18 | T-22-06 / T-22-08 | every plug name under `PLUG_NAME_RULE` (≤ 20 ASCII); unknown remainder or key throws instead of shipping; Marko table exhaustive; D-18 rms default | unit (file NAMES only) | `npx vitest run lib/blanks/shape3d` | ❌ W0 (22-02 creates `match-arctic`, `match-marko`, `plug-names`, `new-blanks`, `default-entry` tests) | ⬜ pending |
| 22-02-02 | 02 | 2 | D-04, D-09, D-13, D-14, D-18, D-20 | T-22-06 / T-22-07 / T-22-09 | the report built from figures and file names only (`grep -ci "author\|license"` → 0); ≤ 8 entries per blank; protected/OLD skipped; 230 records through the overlay | unit + report grep | `npx vitest run lib/blanks/shape3d-generated.test.ts lib/blanks/shipped-catalog.test.ts lib/blanks/shape3d` | ✅ (both test files from 22-01, extended) | ⬜ pending |
| 22-02-03 | 02 | 2 | D-13, D-17 | — | the DATASHEET names no file or curve source; the page-less line only when `pdfPage` is 0 | unit (source contract) | `npx vitest run components/rocker/rocker-datasheet.test.ts && npm run lint` | ✅ (exists) | ⬜ pending |
| 22-03-01 | 03 | 2 | D-09, D-20 | T-22-11 | migration 0020 additive only (two nullable jsonb ADD COLUMN); development migrated by `npm run db:migrate` with no `.env*` named; the column check asks the database | migration grep + db check | `npx --no-install tsx scripts/check-preference-columns.ts` (→ `blanks: curves jsonb, rockers jsonb (2 of 2 columns)`, exit 0) | ✅ (script exists, gains a line) | ⬜ pending |
| 22-03-02 | 03 | 2 | D-05, D-07, D-20 | T-22-12 | `isUsableRow` validates through `blankRecordShapeSchema`; byte-equal round trip over 230 blanks; `readBlankRows` selects by name | unit | `npx vitest run lib/db/blanks.test.ts` | ✅ (exists, rewritten to the overlay) | ⬜ pending |
| 22-03-03 | 03 | 2 | D-01, D-02, D-05 | T-22-10 / T-22-11 | read-back equality on every row; 230 / 142 counts; no `--prune`; production recipe rewritten with no connection string | script run on development + grep | `npx --no-install tsx scripts/seed-blanks.ts --check` | ✅ (script exists) | ⬜ pending |
| 22-04-01 | 04 | 2 | D-09, D-12, D-18, D-20 | T-22-15 | the plug name only from `rockerName` (allow-listed); `blankStarIdentity` unchanged; `entryRecord` never carries `rockers` | unit | `npx vitest run lib/geometry/blank-rockers.test.ts lib/geometry/custom-rocker.test.ts lib/geometry/custom-rocker-text.test.ts lib/geometry/screen-tiles.test.ts` | ❌ W0 (22-04 creates `lib/geometry/blank-rockers.test.ts`; the other three exist) | ⬜ pending |
| 22-04-02 | 04 | 2 | D-08, D-10 | T-22-14 / T-22-16 | `applyCustomRocker` swaps and bends in one setState; refused when locked; `blankCopySchema` strips `rockers` and bounds curves | unit (store contract + schema) | `npx vitest run components/design/design-store.test.ts lib/models/design-snapshot.test.ts` | ✅ (both exist) | ⬜ pending |
| 22-04-03 | 04 | 2 | D-12 | — | every blank × every rocker entry × widest note fits the 159.5 mm field | unit (measured widths) | `npx vitest run components/print-sheets/order-form-page-2.test.ts` | ✅ (exists) | ⬜ pending |
| 22-05-01 | 05 | 3 | D-09, D-11, D-12, D-15, D-18 | T-22-17 / T-22-18 / T-22-19 | the chooser a sibling band, never inside the pick button (click propagation stopped); every pill `data-lock-exempt` (lock inventory); strings only from text modules | unit + e2e | `npx vitest run lib/geometry/blank-card-text.test.ts lib/geometry/blank-browse.test.ts components/design/board-lock-scope.test.ts && PW_PORT=3134 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-picker.spec.ts` | ✅ (all exist) | ⬜ pending |
| 22-05-02 | 05 | 3 | D-08, D-10, D-12 | T-22-17 / T-22-20 | `USE IT` `disabled={locked}`; the dialog's footer calls only `applyCustomRocker`; no inline strings | unit + e2e | `npx vitest run lib/geometry/blank-card-text.test.ts lib/geometry/custom-rocker-text.test.ts components/design/board-lock-scope.test.ts && PW_PORT=3134 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-picker.spec.ts e2e/rocker-custom-rocker.spec.ts` | ✅ (exist; the custom-rocker spec's real name found with `ls e2e`) | ⬜ pending |
| 22-05-03 | 05 | 3 | D-08, D-09, D-10, D-11, D-12, D-15 | T-22-18 / T-22-20 | a pill tap never picks the card; 44-dot touch boxes; a locked board disables the offer | e2e (three projects) | `PW_PORT=3134 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-rockers.spec.ts e2e/blank-picker.spec.ts e2e/rocker-top-view.spec.ts` | ✅ (`e2e/blank-rockers.spec.ts` from 22-01, grown here) | ⬜ pending |
| 22-05-04 | 05 | 3 | D-11, D-13, D-15, D-16, D-17 | T-22-17 | the founder's look: no word on screen names a file or a designer | manual (checkpoint, 16 pictures) | — (blocking human-verify) | n/a | ⬜ pending |
| 22-06-01 | 06 | 4 | D-05, D-06, D-21 | T-22-21 | the before/after table from the app's own maths; the generated presets module from the overlay | unit + script | `npx vitest run lib/blanks/preset-blanks.test.ts` | ✅ (exists) | ⬜ pending |
| 22-06-02 | 06 | 4 | D-21 | T-22-21 | re-pins only by the fixture's own script; the frozen Phase 14 record and Phase 16 pins byte-identical | whole unit suite | `npx vitest run` | ✅ | ⬜ pending |
| 22-06-03 | 06 | 4 | D-21 | T-22-22 | two named baselines only, after the diff is described | e2e (desktop) + manual | `PW_PORT=3135 IS_WEBPACK_TEST=1 npx playwright test e2e/desktop-baseline.spec.ts --project=desktop` then the checkpoint | ✅ | ⬜ pending |
| 22-07-01 | 07 | 5 | D-01, D-02 | T-22-23 / T-22-26 | every EXIT line recorded; `3D_blank_files` absent from the pushed range and from app/public/components/lib/export | gate | `npm run lint`; `npx tsc --noEmit -p tsconfig.json`; `npx vitest run`; `npm run build`; `npm run test:e2e`; `npm run test:e2e:prod` — each in its own call | ✅ | ⬜ pending |
| 22-07-02 | 07 | 5 | D-01, D-02 | T-22-24 / T-22-25 | the founder's production migration from his hand-written connection file; read back by the column check | manual (checkpoint) | — | n/a | ⬜ pending |
| 22-07-03 | 07 | 5 | — | T-22-25 | the deploy READY for the pushed sha before any seed | watch | `npx --no-install vercel ls --prod --yes` | ✅ | ⬜ pending |
| 22-07-04 | 07 | 5 | D-03, D-05, D-13, D-14, D-15 | T-22-10 / T-22-24 | the founder's production seed + `--check` (230 / 142), his file deleted, his live checks | manual (checkpoint) | — | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Created inside the plans that need them (no separate Wave 0 plan — the tracer plan 22-01 writes its own tests first, synthetic-XML and CI-safe):

- [ ] `lib/blanks/shape3d/scan.test.ts`, `bezier.test.ts`, `thin.test.ts`, `stations.test.ts`, `match-us-blanks.test.ts`, `gate.test.ts` — 22-01 Task 1 (D-02, D-05, D-07, D-17)
- [ ] `lib/blanks/shape3d-generated.test.ts` + `lib/blanks/__fixtures__/shape3d-oracle.json` + `shape3d-thinning-oracle.json` — 22-01 Task 2 (D-05, D-06, D-19); fixtures written by the generator, never by hand
- [ ] `lib/blanks/shipped-catalog.test.ts`, `e2e/blank-rockers.spec.ts` (+ helpers in `e2e/helpers/blank-picker.ts`) — 22-01 Task 3 (D-03, D-16)
- [ ] `lib/blanks/shape3d/match-arctic.test.ts`, `match-marko.test.ts`, `plug-names.test.ts`, `new-blanks.test.ts`, `default-entry.test.ts`, `review-report.test.ts` — 22-02 (D-13, D-14, D-17, D-18)
- [ ] `lib/geometry/blank-rockers.test.ts` — 22-04 Task 1 (D-09, D-12, D-20)
- [ ] `scripts/report-preset-litres.ts` — 22-06 Task 1 (D-21; the before/after table producer)

The frameworks (vitest, Playwright with Chromium and WebKit) are installed; no new package in this phase.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The chooser, the printed-catalog note, the offer line, the Customize note and the plug's name read right in four themes on three devices; the real outline on card and top view | D-08, D-09, D-11, D-12, D-15, D-16, D-17 | taste and the founder's own words; the pictures are the evidence | 22-05 Task 4: open the sixteen `pictures/22-05-*.png`, compare with the four mock-ups ruled on 2026-12-14; rule on the seven new blanks' names and links and the held `80_SB` from `db/seed/blanks/shape3d-review.md` |
| The four presets' litres after the move, and ROCKER with a fresh Shortboard in its file-backed blank | D-21 | a shaper's judgement of the numbers under a new board | 22-06 Task 3: read `22-06-PRESET-LITRES.md`, open `pictures/22-06-board-rack-desktop.png` and `22-06-rocker-shortboard-desktop.png` |
| Production migration 0020 before the deploy, read back by `scripts/check-preference-columns.ts` | D-01, D-02 (storage) | production is the founder's hand; `vercel env pull` now writes `[SENSITIVE]` for Secret-marked URLs so the connection string comes from a file he writes from Neon's console and deletes after | 22-07 Task 2: `CHECK_ENV_FILE=<his file>` check → `MIGRATE_ENV_FILE=<his file> npx --no-install drizzle-kit migrate` → check again (`2 of 2 columns`) → `go` |
| Production seed after the deploy and the live checks | D-03, D-05, D-13, D-14, D-15 | same | 22-07 Task 4: `SEED_ENV_FILE=<his file> … seed-blanks.ts` then `--check` (230 / 142) → delete the file → walk the live site and his phone |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies (the four checkpoints are the founder's stops, by design: human_verify_mode is end-of-phase and the production steps are his)
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 22s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
