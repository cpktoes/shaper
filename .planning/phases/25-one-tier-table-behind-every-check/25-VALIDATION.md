---
phase: 25
slug: one-tier-table-behind-every-check
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-21
---

# Phase 25 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.11 (unit and source-contract tests, node environment); Playwright 1.63 (browser: dev server and a production build) |
| **Config file** | `vitest.config.ts` (only `lib/**/*.test.ts` and `components/**/*.test.ts` run; nothing under `scripts/`, `app/` or `.tsx`); `playwright.config.ts`; `playwright.prod.config.ts` |
| **Quick run command** | `npx vitest run lib/entitlements lib/entitlements-server.test.ts lib/db/account-deletion.test.ts lib/db/ownership.test.ts lib/clerk-webhook.test.ts lib/brand lib/shop components/brand components/setup` |
| **Full suite command** | `npm test` (351 files, 17,592 tests before this phase, about nine minutes); browser: `PW_PORT=<own> npm run test:e2e` (about two hours, once, in plan 25-08) and `PW_PROD_PORT=<own> npm run test:e2e:prod` |
| **Estimated runtime** | quick run: under 25 seconds; a touched Playwright spec on one project: one to three minutes |

Both Playwright configs pin `SHAPER_TIERS_LIVE: "0"` from plan 25-01 on, so every browser run proves today's site (D-04). The picker's own spec sets a tier with `e2e/helpers/tier.ts`.

---

## Sampling Rate

- **After every task commit:** the task's own `<automated>` command (each is listed below), which is always a scoped vitest run plus, where a server check or a screen changed, the one or two Playwright specs that exercise it
- **After every plan:** `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, then `npm test` once as a background task
- **After every plan wave:** the orchestrator's scoped gate on the merged wave (typegen, tsc, lint, `npm test`, the wave's touched specs, `npm run test:e2e:prod`)
- **Before `/gsd-verify-work`:** plan 25-08's gate: `npm test`, the whole browser suite once, every production-build spec
- **Max feedback latency:** 25 seconds for the unit half of any task's command

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 25-01-01 | 01 | 1 | SRV-02, TIER-07 | T-25-01, T-25-02, T-25-04, T-25-07 | Make private asks the one reader; a hand-set Pro claim with no record is refused; a failed read throws and writes nothing; the account's record is deleted with the account | unit + e2e (dev) | `npx vitest run lib/entitlements-server.test.ts lib/db/ownership.test.ts lib/db/account-deletion.test.ts lib/clerk-webhook.test.ts lib/clerk-webhook-route.test.ts && npx next typegen && npx tsc --noEmit && PW_PORT=3125 npx playwright test e2e/shop-make-public.spec.ts --project=desktop -g "mp1\.\|mp3\."` | ❌ created by the task (`lib/entitlements-server.test.ts`); the rest ✅ | ⬜ pending |
| 25-01-02 | 01 | 1 | SRV-02 | T-25-07 | The record's table and its primary key exist on the development branch only; applied twice, read back | script read-back (development) | `npx --no-install vercel env run -- npx --no-install tsx scripts/check-preference-columns.ts \| grep -c "account_entitlements: .*(6 of 6 columns), primary key present"` | ✅ (script extended by the task) | ⬜ pending |
| 25-01-03 | 01 | 1 | TIER-07, SRV-02 | T-25-03, T-25-09, T-25-13 | The switch is on only for the exact text 1 and never in Preview; unknown tier text is free; the pure files import nothing they should not; the server file cannot write | unit + source-scan | `npx vitest run lib/entitlements lib/entitlements-server.test.ts` | ❌ created by the task (`tier-table.test.ts`, `reader.test.ts`, `purity.test.ts`) | ⬜ pending |
| 25-02-01 | 02 | 2 | SRV-02 | T-25-06, T-25-10, T-25-11, T-25-15 | The move never overwrites, never removes without the extra flag, prints counts only, and refuses the wrong Clerk instance | unit | `npx vitest run lib/entitlements/hand-mark.test.ts lib/entitlements/move-plan.test.ts && npx tsc --noEmit` | ❌ created by the task | ⬜ pending |
| 25-02-02 | 02 | 2 | SRV-02 | T-25-06, T-25-10, T-25-12 | The script holds no update, one guarded delete, no write to Clerk, no identity in its output; run twice on development, the second run moves nothing | source-scan + script run (development) | `npx vitest run lib/entitlements/move-script-source.test.ts lib/entitlements/move-plan.test.ts && npx tsc --noEmit && npx --no-install vercel env run -- npx --no-install tsx scripts/move-hand-marks.ts --check` | ❌ created by the task | ⬜ pending |
| 25-03-01 | 03 | 2 | SRV-02 | T-25-01, T-25-04, T-25-08 | A first save, a copy and an import decide public or private from the record; a hand-set claim grants nothing; an unreadable tier stores nothing | unit + source-scan | `npx vitest run lib/db/ownership.test.ts lib/db/import-designs-action.test.ts lib/shop/public-board-needs-name.test.ts lib/entitlements && npx next typegen && npx tsc --noEmit` | ✅ (updated by the task) | ⬜ pending |
| 25-03-02 | 03 | 2 | SRV-02 | T-25-01, T-25-04 | A brand is saved only for an account whose tier has branding; an unreadable tier saves nothing | unit + e2e (dev) | `npx vitest run lib/brand lib/db/ownership.test.ts && npx tsc --noEmit && PW_PORT=3127 npx playwright test e2e/brand-upload.spec.ts e2e/brand-settings.spec.ts --project=desktop` | ✅ (updated by the task) | ⬜ pending |
| 25-04-01 | 04 | 2 | SRV-02 | T-25-18, T-25-19 | The Shop logo is decided from the owner's own record; Clerk is never called; the viewer's picker never changes an owner's tier | unit + e2e (dev) | `npx vitest run lib/shop-logo-server.test.ts lib/shop/shop-logo.test.ts lib/db/shop-logo-queries.test.ts lib/db/ownership.test.ts lib/shop/shop-source.test.ts && npx tsc --noEmit && PW_PORT=3128 npx playwright test e2e/shop-logo.spec.ts --project=desktop` | ✅ (updated by the task) | ⬜ pending |
| 25-04-02 | 04 | 2 | SRV-02 | T-25-01, T-25-02, T-25-20 | The brand and community handoffs ask the reader; no stand-in cookie decides Pro on its own; every cookie is dead under production | unit + source-scan + e2e (dev) | `npx vitest run lib/entitlements lib/shop lib/brand components/brand && npx next typegen && npx tsc --noEmit && PW_PORT=3128 npx playwright test e2e/brand-settings.spec.ts e2e/brand-summary.spec.ts e2e/shop-display-name.spec.ts e2e/pro-files.spec.ts --project=desktop` | ❌ created by the task (`handoffs.test.ts`, `stand-in-source.test.ts`) | ⬜ pending |
| 25-05-01 | 05 | 2 | SRV-02, TIER-07 | T-25-22 | The page is handed plain data about the viewer's own tier and keeps none of it in the browser | source-scan | `npx vitest run components/entitlements-provider-source.test.ts components/brand lib/preference-handoff.test.ts && npx next typegen && npx tsc --noEmit` | ❌ created by the task | ⬜ pending |
| 25-05-02 | 05 | 2 | SRV-02, TIER-07 | T-25-08, T-25-21 | Screens only draw from the handoff; the brand context can no longer unlock a file | source-scan + e2e (dev) | `npx vitest run components lib/export/pro-files-source.test.ts && npx next typegen && npx tsc --noEmit && PW_PORT=3129 npx playwright test e2e/pro-files.spec.ts e2e/long-sheet.spec.ts e2e/shop-make-public.spec.ts --project=desktop --project=iphone` | ✅ | ⬜ pending |
| 25-06-01 | 06 | 3 | SRV-02 | T-25-14, T-25-24 | The dev row sets or clears one session cookie and refreshes; My own account is picked whenever no cookie is set and clears it when pressed (D-18); the suite's pinned switch is asserted off | e2e (dev) | `npx vitest run components/brand components/entitlements-provider-source.test.ts && npx next typegen && npx tsc --noEmit && PW_PORT=3130 npx playwright test e2e/tier-picker.spec.ts --project=desktop --project=iphone` | ❌ created by the task | ⬜ pending |
| 25-06-02 | 06 | 3 | SRV-02 | T-25-02, T-25-23 | A production build draws no row, ignores the cookie and ships none of the row's code | e2e (production build) + built-file scan | `PW_PROD_PORT=3180 npm run test:e2e:prod` | ❌ created by the task | ⬜ pending |
| 25-07-01 | 07 | 3 | SRV-02 | T-25-01, T-25-25, T-25-26 | Nothing but the move script names the old mark; the deleted reader is asserted absent; the founder's role mark is untouched | source-scan | `npx vitest run lib/entitlements components/brand lib/founder.test.ts lib/shop/shop-hidden-read.test.ts lib/shop/unhide-action.test.ts lib/billing && npx next typegen && npx tsc --noEmit` | ❌ created by the task (`old-mark.test.ts`) | ⬜ pending |
| 25-07-02 | 07 | 3 | SRV-02 | T-25-04, T-25-08 | No Server Action takes a tier from the browser; no write guesses on an unreadable tier | source-scan | `npx vitest run lib/entitlements lib/db/ownership.test.ts && npx tsc --noEmit` | ❌ created by the task (`server-trust.test.ts`) | ⬜ pending |
| 25-08-01 | 08 | 4 | SRV-02, TIER-07 | T-25-12, T-25-27, T-25-29 | The founder's checklist is in D-12's order and names no real file | document checks | `F=.planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md; test -f "$F" && grep -c "MIGRATE_ENV_FILE=<file>" "$F" && grep -c "MOVE_ENV_FILE=<file>" "$F" && grep -c -- "--remove-unmarked" "$F" && grep -c "SHAPER_TIERS_LIVE" "$F"` | ❌ created by the task | ⬜ pending |
| 25-08-02 | 08 | 4 | SRV-02, TIER-07 | T-25-28 | The gate is run and reported, never repaired; no existing spec, baseline, package or founder-mark test changed | full gate | `npx tsc --noEmit && npm run lint && npx vitest run lib/entitlements lib/entitlements-server.test.ts lib/db lib/brand lib/shop components` then, in the background, `npm test`, `PW_PORT=3132 npm run test:e2e`, `PW_PROD_PORT=3182 npm run test:e2e:prod` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements: no framework is installed and no shared fixture is needed. There is no separate Wave 0. Each new test file is written by the task whose behaviour it proves (tests first where the task is marked `tdd`), so no task's command points at a file that does not exist yet when it runs.

Two things the research listed as Wave 0 gaps, and where they went:

- [x] The Playwright pins (`SHAPER_TIERS_LIVE: "0"` in both configs, `SHAPER_TIER_PICKER: "1"` in the dev config): plan 25-01, Task 1.
- [x] Assumption A3 (a setting in the dev server's process beats an env file): confirmed at plan time from Next 16's own guide (`node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`, Environment Variable Load Order: `process.env` first) and its loader (`@next/env` takes a key from a file only when the process does not already hold it); the existing suite has always depended on the same rule for its fake Clerk keys and database address. No spec's outcome depends on the pin until a screen reads a new lock or limit, which nothing does before plan 25-06; from then on `e2e/tier-picker.spec.ts` asserts `data-tier-switch="off"` on every run.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The See the app as row on the founder's own machine, signed in (D-05, D-07, D-18) | SRV-02 | The browser suite runs with fake Clerk keys and cannot sign in; the signed-in rule is unit-tested, the real look is his | After setting `SHAPER_TIERS_LIVE=1` and `SHAPER_TIER_PICKER=1` in Vercel for Development only and pulling the settings again: sign in to the dev account, open App Default Settings from the gear menu and from the ☰ menu, see My own account picked to begin with, pick each of the other four choices and see YOUR BRAND and the 3D page's CAD buttons follow the pick, then pick My own account and see the app go back to what the dev account itself gets |
| The three pictures (the row on a computer, on a phone, and the production dialog without it) | SRV-02 | A look, not a measurement | Open the three files in the phase folder's `pictures` directory |
| The two Vercel settings exist in Development only (D-01, D-02, D-03) | SRV-02 | A dashboard setting no agent may read | In Vercel's Environment Variables, each of the two names shows Development alone, with nothing under Production or Preview |
| The production migration, the move and its read-back (D-12), and the live look after the deploy | SRV-02 | By D-14 they happen at the Phase 26 go-live, by the founder's hand; agents never type them | `25-GO-LIVE-CHECKLIST.md`, top to bottom |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (17 tasks, 17 automated commands)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references (none: every new test file is created by its own task)
- [x] No watch-mode flags (`vitest run` and `playwright test` only)
- [x] Feedback latency < 25s for the unit half of every task's command
- [ ] `nyquist_compliant: true` set in frontmatter (left for the plan checker)

**Approval:** pending
