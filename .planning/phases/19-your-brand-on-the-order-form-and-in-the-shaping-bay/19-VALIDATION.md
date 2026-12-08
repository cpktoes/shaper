---
phase: 19
slug: your-brand-on-the-order-form-and-in-the-shaping-bay
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-07
---

# Phase 19 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.11 (node environment) + Playwright 1.63.0 (projects `iphone` = iPhone 14, `android` = Pixel 7, `desktop` = Desktop Chrome 1280×800) |
| **Config file** | `vitest.config.ts` (`lib/**/*.test.ts`, `components/**/*.test.ts`); `playwright.config.ts` (own dev server, `PW_PORT` per executor, `SHAPER_BRAND_STAND_IN: "1"` added by 19-01); `playwright.prod.config.ts` (`e2e/prod/`, `next start` on 3107, the stand-in flag stripped) |
| **Quick run command** | `npx vitest run lib/premium.test.ts lib/brand-preference.test.ts lib/brand/ components/print-sheets/ lib/geometry/shaping-bay.test.ts lib/account/ lib/db/ownership.test.ts lib/preference-handoff.test.ts lib/units-isolation.test.ts components/brand/` |
| **Full suite command** | `npm test` + the touched browser specs on all three projects (`PW_PORT=<plan's port> IS_WEBPACK_TEST=1 npx playwright test …`) + `npm run test:e2e:prod` (main checkout only, by the orchestrator) |
| **Estimated runtime** | ~20 seconds quick (estimated; the suites are new); `npm test` about a minute; the touched browser specs several minutes per project |

---

## Sampling Rate

- **After every task commit:** Run the quick run command (each task's own `<verify><automated>` names the subset it needs).
- **After every plan wave:** `npm test`, `npx tsc --noEmit`, `npm run lint`, and the touched browser specs on iphone, android and desktop; the orchestrator adds `npm run test:e2e:prod` from the main checkout at each wave merge.
- **Before `/gsd-verify-work`:** plan 19-08's gate — full unit suite, `tsc`, `lint`, `npm run build`, `npm run test:e2e:prod`, and the touched specs (listed in 19-08's working rules) on all three projects — must be green.
- **Max feedback latency:** about 20 seconds for the quick run; browser specs run per task only where the task changes a screen.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 19-01-01 | 01 | 1 | R2, R3, R5 | T-19-01..07 | the free path stays the same (a golden is committed before any print-sheets edit); the stand-in works only for a signed-out caller outside a production build; a locked handoff carries no brand | tracer (unit + e2e) | `npx vitest run components/print-sheets/phase19-free-sheet-golden.test.ts lib/premium.test.ts lib/brand-preference.test.ts lib/brand/ components/print-sheets/` then `PW_PORT=3101 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-summary.spec.ts e2e/summary-logo.spec.ts e2e/summary-print-pdf.spec.ts` | ❌ W0 (golden, fixtures, specs created in the task) | ⬜ pending |
| 19-01-02 | 01 | 1 | R5 | T-19-03, T-19-04 | the stand-in is dead in production; no client file decides premium; no web storage, no Clerk metadata write | unit (source contract) + e2e:prod list | `npx vitest run components/brand/brand-source.test.ts && npx playwright test --config playwright.prod.config.ts --list e2e/prod/brand-stand-in.spec.ts && npm test` | ❌ W0 | ⬜ pending |
| 19-01-03 | 01 | 1 | R2, R3 | — | N/A | manual (pictures) | the founder's look at `pictures/19-01-*` | — | ⬜ pending |
| 19-02-01 | 02 | 2 | R1 | T-19-08..10 | additive nullable migration on development only; Export my designs carries no brand | unit + DB check | `npx --no-install tsx scripts/check-preference-columns.ts && npx vitest run lib/account/ lib/brand-preference.test.ts lib/db/ownership.test.ts && npm test` | ✅ extend | ⬜ pending |
| 19-02-02 | 02 | 2 | R1, R5 | T-19-11..13 | a stored logo is re-validated on read (PNG prefix, alphabet, signature, IHDR = claimed, ≤ 1024 px, ≤ 500,000 chars); an unreadable brand is never treated as empty | unit (TDD) + e2e | `npx vitest run lib/brand-preference.test.ts lib/account/ components/account/ lib/db/ownership.test.ts && npm test && PW_PORT=3102 IS_WEBPACK_TEST=1 npx playwright test e2e/privacy.spec.ts` | ❌ W0 | ⬜ pending |
| 19-02-03 | 02 | 2 | R1 | — | N/A | manual (pictures) | the founder's look at `pictures/19-02-*` | — | ⬜ pending |
| 19-03-01 | 03 | 2 | R2, R3 | T-19-14, T-19-15 | glyphs outside Inter stripped before measuring; the cut fires only below the 5/7 floor | unit (TDD) | `npx vitest run components/print-sheets/order-form-brand.test.ts components/print-sheets/phase19-free-sheet-golden.test.ts components/brand/brand-source.test.ts lib/units-isolation.test.ts` | ❌ W0 | ⬜ pending |
| 19-03-02 | 03 | 2 | R2, R5 | T-19-16, T-19-17 | a free sheet's strip and page mark unchanged; one logo image across the PDF's pages | unit + e2e | `npx vitest run components/print-sheets/ lib/units-isolation.test.ts components/brand/brand-source.test.ts && npm test && PW_PORT=3103 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-summary.spec.ts e2e/summary-logo.spec.ts e2e/summary-print-pdf.spec.ts` | ✅ extend | ⬜ pending |
| 19-03-03 | 03 | 2 | R2, R3 | — | N/A | manual (pictures) | the founder's look at `pictures/19-03-*` | — | ⬜ pending |
| 19-04-01 | 04 | 3 | R1, R5 | T-19-21, T-19-23, T-19-24, T-19-26 | premium re-checked on every write; whole-or-nothing patches; only a valid PNG logo written; the stand-in can only make a save fail | unit (TDD) | `npx vitest run lib/brand-preference.test.ts lib/brand/ lib/preference-handoff.test.ts` | ✅ extend / ❌ W0 | ⬜ pending |
| 19-04-02 | 04 | 3 | R1, R5 | T-19-21, T-19-22, T-19-25 | `await auth()` before any database call; no owner parameter; exactly two exported actions | unit (source contract) + e2e | `npx vitest run lib/db/ownership.test.ts components/brand/brand-source.test.ts && npm test && PW_PORT=3104 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-summary.spec.ts e2e/brand-bay.spec.ts e2e/app-settings.spec.ts` | ✅ extend | ⬜ pending |
| 19-05-01 | 05 | 2 | R4 | — | `lib/geometry` stays pure (no `three`) | unit (TDD) | `npx vitest run lib/geometry/shaping-bay.test.ts components/3d/three-source.test.ts` | ✅ extend | ⬜ pending |
| 19-05-02 | 05 | 2 | R4, R5 | T-19-18..20 | the bay hangs a brand only from `activeBrand`; stale loads dropped; free bay unchanged | e2e | `npm test && PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-bay.spec.ts e2e/three-d-bay.spec.ts e2e/three-d-screen.spec.ts` | ❌ W0 (brand-bay) / ✅ | ⬜ pending |
| 19-05-03 | 05 | 2 | R4 | — | N/A | manual (pictures) | the founder's look at `pictures/19-05-*` | — | ⬜ pending |
| 19-06-01 | 06 | 4 | R1, R3 | T-19-28 | the preview is page 1's own box (deep-equal), notes from the builder's factor, cut and missing characters | unit (TDD) | `npx vitest run components/brand/ components/print-sheets/order-form-brand.test.ts` | ❌ W0 | ⬜ pending |
| 19-06-02 | 06 | 4 | R1, R3, R5 | T-19-27, T-19-29, T-19-30 | the section is premium only from the server's handoff; the always-mounted dialog imports no sheet builder | unit (source contract) + e2e + e2e:prod list | `npx vitest run components/brand/brand-source.test.ts && npm test && npx playwright test --config playwright.prod.config.ts --list e2e/prod/brand-stand-in.spec.ts && PW_PORT=3106 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts e2e/app-settings.spec.ts e2e/fit-defaults.spec.ts` | ❌ W0 (brand-settings) | ⬜ pending |
| 19-06-03 | 06 | 4 | R1 | — | N/A | e2e | `PW_PORT=3106 IS_WEBPACK_TEST=1 npx playwright test e2e/app-settings.spec.ts e2e/fit-defaults.spec.ts e2e/phone-sideways-top-bar.spec.ts` | ✅ extend | ⬜ pending |
| 19-06-04 | 06 | 4 | R1, R3, R5 | — | N/A | manual (pictures) | the founder's look at `pictures/19-06-*` | — | ⬜ pending |
| 19-07-01 | 07 | 5 | R1 | T-19-32 | 20 MB cap before reading; at most 1024 px; the first rung within 500,000 characters or a refusal | unit (TDD) | `npx vitest run lib/brand/logo-size.test.ts` | ❌ W0 | ⬜ pending |
| 19-07-02 | 07 | 5 | R1, R3 | T-19-31, T-19-33, T-19-34 | an SVG only ever drawn through `<img>` to a PNG; metadata dropped by the re-encode; server re-validates | unit (source contract) + e2e | `npx vitest run components/brand/brand-source.test.ts && npm test && PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts e2e/app-settings.spec.ts` | ✅ | ⬜ pending |
| 19-07-03 | 07 | 5 | R1, R3, R4 | T-19-35 | a failed save is said out loud; every refusal leaves the previous logo | e2e | `PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-upload.spec.ts e2e/brand-settings.spec.ts e2e/brand-bay.spec.ts e2e/brand-summary.spec.ts` | ❌ W0 (brand-upload) | ⬜ pending |
| 19-07-04 | 07 | 5 | R1, R3 | — | N/A | manual (pictures) | the founder's look at `pictures/19-07-*` | — | ⬜ pending |
| 19-09-01 | 09 | 6 | R3, R5 | T-19-48 | the walls hang a wall logo only for a premium shaper; the order form keeps the paper logo (D-26, D-23) | unit (TDD) + e2e (tracer) | `npx vitest run lib/brand-preference.test.ts lib/brand/brand-stand-in.test.ts components/brand/brand-preview.test.ts && PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-bay.spec.ts e2e/brand-summary.spec.ts` | ✅ | ⬜ pending |
| 19-09-02 | 09 | 6 | R1 | T-19-42, T-19-44, T-19-45 | the wall column holds a bounded PNG or nothing; Export leaves it out; development migrated to 0015 and proven `(18 of 18 columns)` | unit (TDD) + DB check | `npx vitest run lib/brand-preference.test.ts lib/account/account-data.test.ts`, and the column check by 19-09's ruling 4 route | ✅ | ⬜ pending |
| 19-09-03 | 09 | 6 | R1, R5 | T-19-43, T-19-47 | the wall save re-checks premium on the server; the two logos save apart; a failed wall save is said | unit (TDD) + source contract | `npx vitest run lib/brand/logo-saves.test.ts lib/db/ownership.test.ts && npm test` | ❌ W0 (logo-saves.test) | ⬜ pending |
| 19-09-04 | 09 | 6 | R1, R3 | T-19-46, T-19-49 | an SVG wall logo is drawn to a PNG; every refusal keeps the previous logo; the D-27 note shows for premium only | e2e | `PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-wall-logo.spec.ts e2e/brand-settings.spec.ts e2e/brand-upload.spec.ts e2e/app-settings.spec.ts e2e/brand-bay.spec.ts e2e/brand-summary.spec.ts` | ❌ W0 (brand-wall-logo) | ⬜ pending |
| 19-09-05 | 09 | 6 | R1, R3, R5 | — | N/A | manual (pictures) | the founder's look at `pictures/19-09-*` | — | ⬜ pending |
| 19-08-01 | 08 | 7 | R1–R5 | T-19-37, T-19-38 | the stand-in dead in production; the marker proven locally | gate | `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run test:e2e:prod`, the touched specs with `PW_PORT=3120`, `curl -s http://localhost:3121/privacy \| grep -c "Your brand."` | ✅ | ⬜ pending |
| 19-08-02 | 08 | 7 | R1, R5 | T-19-36, T-19-39, T-19-40 | production migrated (0014 and 0015) before the push; claims hold `plan` only | manual (founder) | the production column check reads `(18 of 18 columns)` | — | ⬜ pending |
| 19-08-03 | 08 | 7 | R1–R5 | T-19-36, T-19-37 | no push without the migration and the founder's go | live marker | `curl -s https://www.shaperassistant.com/privacy \| grep -c "Your brand."` | — | ⬜ pending |
| 19-08-04 | 08 | 7 | R1–R5 | — | N/A | manual (founder, live + real devices) | the seven checks in 19-08 Task 4 | — | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Wave 0 is folded into the plans that need it (each task writes its tests first); nothing is installed.

- [ ] `components/print-sheets/__fixtures__/phase19-free-sheet-golden.json` + `scripts/extract-phase19-free-sheet-golden.ts` + `components/print-sheets/phase19-free-sheet-golden.test.ts` — the free path captured from today's code and committed alone BEFORE any print-sheets edit (19-01 Task 1, step 1; research Pitfall 6)
- [ ] `lib/brand/__fixtures__/png-bytes.ts`, the four fixture logo PNGs and `scripts/make-brand-fixture-logos.ts` (19-01)
- [ ] `lib/premium.test.ts`, `lib/brand-preference.test.ts`, `lib/brand/brand-stand-in.test.ts` (19-01; extended by 19-02 and 19-04)
- [ ] `components/print-sheets/order-form-brand.test.ts` (19-01; extended by 19-03) and `components/print-sheets/order-form-branded-sheet.test.ts` (19-03)
- [ ] `components/print-sheets/__fixtures__/sheet-images-from-disk.ts` `data:` branch; `__fixtures__/order-form-inputs.ts` `brand: null` default (19-01)
- [ ] `playwright.config.ts` `SHAPER_BRAND_STAND_IN: "1"` and `e2e/helpers/brand.ts` (19-01); `e2e/prod/brand-stand-in.spec.ts` (19-01; extended by 19-06)
- [ ] `components/brand/brand-source.test.ts` (19-01; extended by 19-06)
- [ ] `lib/brand/brand-write.test.ts` and the `onGiveUp` cases in `lib/preference-handoff.test.ts` (19-04)
- [ ] the "shaper's own logo on the walls" describe in `lib/geometry/shaping-bay.test.ts` (19-05)
- [ ] `components/brand/brand-preview.test.ts` (19-06)
- [ ] `lib/brand/logo-size.test.ts` and `e2e/helpers/brand-pictures.ts` (19-07)
- [ ] `lib/brand/logo-saves.test.ts`, the white wall logo `lib/brand/__fixtures__/logo-wall-white.png` (drawn by `scripts/make-brand-fixture-logos.ts`) and `e2e/brand-wall-logo.spec.ts` (19-09)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The founder approves each plan's pictures before its merge (D-17) | R1–R5 | a shaper's eye on the look, by project rule | each plan's last task: the `pictures/19-0N-*` files and the plan's how-to-verify list |
| Clerk session-token claim and `{"plan": "pro"}` on each Clerk instance (D-20) | R5 | only the founder has the Clerk dashboard | 19-08 Task 2, step 1 (research Pattern 1) |
| `npm run db:migrate:prod` (migrations 0014 and 0015) and the production column check `(18 of 18 columns)` before the push | R1 | production is the founder's terminal only (CLAUDE.md Database) | 19-08 Task 2, step 2 |
| A real premium round trip through the database (upload, reload, still there) | R1 | the browser suite runs on fake Clerk keys, so every request is signed out | optional in 19-07 Task 4 on the Development instance; required live in 19-08 Task 4 |
| An iPhone Photo Library pick arrives upright as a JPEG; the picker opens from the dialog in iPhone Safari and the Home Screen app | R1 | cannot be measured headless (WebKit's HEIC transcoding is device behaviour) | 19-08 Task 4, step 4 |
| A 1024-pixel logo prints crisp on the founder's printer | R2 | paper | 19-08 Task 4, step 5 |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (checkpoints carry pictures and the founder's word)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags (`vitest run`, `playwright test`)
- [ ] Feedback latency < 20s (to be measured once the new suites exist)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
