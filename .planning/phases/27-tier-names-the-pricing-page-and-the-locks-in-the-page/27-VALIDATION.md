---
phase: 27
slug: tier-names-the-pricing-page-and-the-locks-in-the-page
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-25
---

# Phase 27 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from `27-RESEARCH.md` § Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (node env) and Playwright (`e2e/`, signed out under fake Clerk keys, switch `"0"`; `e2e/prod/` against a production build) |
| **Config file** | `vitest.config.ts`, `playwright.config.ts` (3100), `playwright.prod.config.ts` (3107) |
| **Quick run command** | `npx vitest run lib/entitlements lib/pricing lib/billing components/locks components/print-sheets` |
| **Full suite command** | `npm test`, `npm run lint`, `npx --no-install tsc --noEmit`, the touched browser specs, then `npm run test:e2e:prod`; the full browser suite once per phase before the push |
| **Estimated runtime** | quick ~60 s; full unit ~8 min on a quiet machine |

Switch-on browser tests use `tierView(page, …)` for a visitor and add `brandStandIn(page, …)` for a signed-in shaper. The config's switch stays `"0"`.

---

## Sampling Rate

- **After every task commit:** the quick command, scoped to what the task touched
- **After every plan wave:** unit suite, typecheck, lint, build, touched specs, `test:e2e:prod`
- **Before `/gsd-verify-work`:** the full suite green
- **Max feedback latency:** 90 seconds for the quick command

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 27-01-01 | 01 | 1 | TIER-01, TIER-04, TIER-06, BILL-01, BILL-07 | T-27-02, T-27-03, T-27-05 | The one lock rule answers open, today or padlock from the server's hand-off and never padlock at off or interim or for an unreadable record; a lock window never writes; /pricing is not there unless live | unit + e2e | `npx vitest run lib/entitlements lib/pricing components/locks components/entitlements-provider-source.test.ts components/design/board-lock-scope.test.ts lib/photo-isolation.test.ts`, then `e2e/locks-tracer.spec.ts` | ❌ W0 (`lock.test.ts`, `lock-copy.test.ts`, `e2e/helpers/plan.ts` and the spec are made in the task) | ⬜ pending |
| 27-01-02 | 01 | 1 | TIER-04, BILL-07 | T-27-02 | Every lock's words read the tier and price from the table; no lock part imports the board, a photo, a write or the billing folder | unit + source | `npx vitest run components/locks lib/photo-isolation.test.ts lib/entitlements lib/pricing` | ❌ W0 (`locks-source.test.ts` is made in the task) | ⬜ pending |
| 27-01-03 | 01 | 1 | TIER-03, TIER-06 | T-27-01, T-27-04 | signedIn is set by the server alone; the account rule is never true at off or interim or for an unreadable record | unit | `npx vitest run lib/entitlements components/entitlements-provider-source.test.ts components/locks` | ✅ (the test files exist or were made in 27-01-01) | ⬜ pending |
| 27-01-04 | 01 | 1 | TIER-03, BILL-07 | T-27-01, T-27-04 | A visitor is asked for a free account before any print opens; signing in from a window prints nothing by itself | source + e2e | `npx vitest run components/locks lib/legal components/print-sheets/print-paths.test.ts`, then `e2e/locks-tracer.spec.ts` | ✅ (made in 27-01-01 and 27-01-02) | ⬜ pending |
| 27-02-01 | 02 | 2 | TIER-01 | T-27-06, T-27-08 | The catalogue plans only the two product renames; founders' prices stay in the catalogue; no agent runs the script | unit | `npx vitest run lib/billing lib/entitlements` | ✅ `lib/billing/stripe-catalog.test.ts` | ⬜ pending |
| 27-02-02 | 02 | 2 | TIER-01 | T-27-07 | No file a browser loads imports the catalogue; a tier's name or a normal price is typed once | source | `npx vitest run lib/entitlements/names-source.test.ts lib/entitlements/switch-source.test.ts` | ❌ W0 (`names-source.test.ts` is made in the task) | ⬜ pending |
| 27-03-01 | 03 | 2 | BILL-01, TIER-01 | T-27-11, T-27-12 | The page's cards and table are worked out from the tier table, so the page cannot promise what the table does not give | unit | `npx vitest run lib/pricing lib/entitlements` | ❌ W0 (`pricing-model.test.ts`, `pricing-copy.test.ts` are made in the task) | ⬜ pending |
| 27-03-02 | 03 | 2 | BILL-01 | T-27-10, T-27-13 | The page is not there until charging is on; a plan button starts no payment | source + e2e | `npx vitest run lib/pricing components/pricing`, then `e2e/pricing.spec.ts` | ❌ W0 (`pricing-source.test.ts` and the spec are made in the task) | ⬜ pending |
| 27-03-03 | 03 | 2 | BILL-01 | T-27-09 | A production build at off or interim has neither the link nor the page | unit + e2e (prod) | `npx vitest run components/site-footer.test.ts lib/auth/open-access.test.ts components/entitlements-provider-source.test.ts`, then `e2e/prod/pricing.spec.ts` | ✅ unit; ❌ W0 the prod spec | ⬜ pending |
| 27-04-01 | 04 | 2 | TIER-02, BILL-07 | T-27-14, T-27-17 | The foot line is added by the page and never removes a brand's own details; off and interim print as today | unit + e2e | `npx vitest run components/print-sheets components/summary lib/units-isolation.test.ts`, then `e2e/locks-paper.spec.ts` | ❌ W0 (`order-form-foot.test.ts` and the spec are made in the task) | ⬜ pending |
| 27-04-02 | 04 | 2 | TIER-03, TIER-04, BILL-07 | T-27-14, T-27-15, T-27-16 | The paid lock is asked before the account rule, both before a print tab opens | source + e2e | `npx vitest run components/print-sheets/print-paths.test.ts components/design/board-lock-scope.test.ts components/locks`, then `e2e/locks-paper.spec.ts` | ✅ | ⬜ pending |
| 27-05-01 | 05 | 2 | TIER-03, TIER-04, BILL-07 | T-27-19, T-27-21 | Print for a true-size sheet is padlocked in the page; previewing stays open; a visitor needs an account | source + e2e | `npx vitest run lib/export/pro-files-source.test.ts components/entitlements-provider-source.test.ts components/print-sheets/print-paths.test.ts components/locks`, then `e2e/locks-template.spec.ts` | ✅ unit; ❌ W0 the spec | ⬜ pending |
| 27-05-02 | 05 | 2 | TIER-05, BILL-07 | T-27-18, T-27-20 | The long sheet is still refused by the server; the page's padlock only explains it; an unreadable record sees a pickable card and the try-again line, never the premium line | source + e2e | `npx vitest run lib/export/pro-files-source.test.ts components/entitlements-provider-source.test.ts components/pro-files components/locks`, then `e2e/locks-template.spec.ts`, `e2e/long-sheet.spec.ts` | ✅ | ⬜ pending |
| 27-06-01 | 06 | 2 | TIER-02, TIER-04, BILL-07 | T-27-23, T-27-24 | A locked Camera never drops a photo already traced; nothing else on a design screen is locked | source + e2e | `npx vitest run components/outline lib/photo-isolation.test.ts components/design/board-lock-scope.test.ts components/locks`, then `e2e/locks-design.spec.ts` | ❌ W0 (`photo-lock-source.test.ts` and the spec are made in the task) | ⬜ pending |
| 27-06-02 | 06 | 2 | TIER-05, BILL-07 | T-27-22, T-27-25, T-27-26 | The three files are still refused by the server; a lapse mid-visit reads the right line; an unreadable record sees three live buttons and no premium line | source + e2e | `npx vitest run components/3d components/entitlements-provider-source.test.ts components/design/board-lock-scope.test.ts components/pro-files components/locks`, then `e2e/locks-design.spec.ts`, `e2e/three-d-export.spec.ts` | ❌ W0 (`three-d-locks-source.test.ts` is made in the task) | ⬜ pending |
| 27-07-01 | 07 | 2 | TIER-01, TIER-05, BILL-07 | T-27-29, T-27-30 | A kept logo is never shown or hinted at below EPIC; an unreadable record reads the couldn't-be-loaded line, never a tier line; the picker's labels come from the table | unit + source + e2e + e2e (prod) | `npx vitest run components/brand components/locks components/tier-picker-labels.test.ts lib/entitlements/switch-source.test.ts`, then `e2e/locks-account.spec.ts`, `e2e/tier-picker.spec.ts`, `e2e/brand-settings.spec.ts`, `npm run test:e2e:prod` | ✅ unit; ❌ W0 `tier-picker-labels.test.ts` and `e2e/locks-account.spec.ts` | ⬜ pending |
| 27-07-02 | 07 | 2 | TIER-04, BILL-07 | T-27-27, T-27-28, T-27-30 | The Make Private row never writes; its window lives outside the menu; an unreadable record gets no padlocked row | unit + source + e2e | `npx vitest run components/setup components/entitlements-provider-source.test.ts lib/shop`, then `e2e/locks-account.spec.ts`, `e2e/tier-picker.spec.ts`, `e2e/shop-make-public.spec.ts` | ❌ W0 (`rack-lock-source.test.ts` is made in the task) | ⬜ pending |
| 27-07-03 | 07 | 2 | TIER-04, BILL-07 | T-27-30 | The save box names a plan only when charging is on and the record was read; the live site's line is unchanged | unit + source (no browser case: saving needs a real sign-in; the founder's walk covers it) | `npx vitest run lib/shop components/setup components/entitlements-provider-source.test.ts` | ❌ W0 (`lib/shop/save-box-lead.test.ts` is made in the task) | ⬜ pending |
| 27-08-01 | 08 | 3 | SRV-03, TIER-06 | T-27-31, T-27-32, T-27-33 | Every feature is server-enforced or on the page-only list of four, each gate is found in place, and the files behind a shaper's own data never reach for a lock | source | `npx vitest run lib/entitlements` | ❌ W0 (`enforcement.test.ts` is made in the task) | ⬜ pending |
| 27-08-02 | 08 | 3 | SRV-03, TIER-02, TIER-06 | T-27-34 | No lock changes a board, a photo or a private flag; own files, export, import and account deletion carry no lock | e2e | `npx vitest run lib/entitlements components/locks lib/photo-isolation.test.ts`, then `e2e/locks-never-strip.spec.ts` | ❌ W0 (the spec is made in the task) | ⬜ pending |
| 27-09-01 | 09 | 4 | BILL-07 | T-27-38 | Every lock window fits and can be dismissed on a small phone, upright and sideways, in Chromium and WebKit | e2e | `npx vitest run components/locks`, then `e2e/locks-phone.spec.ts` on `iphone`, `android`, `desktop` | ❌ W0 (the spec is made in the task) | ⬜ pending |
| 27-09-02 | 09 | 4 | TIER-01, BILL-01, BILL-07 | T-27-37 | Every new word is on the founder's page, and the page and the code cannot drift apart | source | `npx vitest run components/locks lib/entitlements/names-source.test.ts lib/pricing` | ❌ W0 (`phase27-words.test.ts` is made in the task) | ⬜ pending |
| 27-09-03 | 09 | 4 | TIER-01, TIER-03, BILL-01, BILL-07 | T-27-35, T-27-36 | The finished branch changes nothing at off or interim; nothing is pushed, deployed or run against Stripe | unit + e2e + e2e (prod) + the founder's walk | `npm test`, `npx tsc --noEmit`, `npm run lint`, the phase's eight specs, the regression set, `npm run test:e2e:prod` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `lib/entitlements/lock.test.ts` — the off / interim / on matrix
- [ ] `lib/entitlements/enforcement.test.ts` — every feature is server-enforced or on the page-only list
- [ ] `lib/pricing/pricing-model.test.ts`, `lib/pricing/price-text.test.ts`
- [ ] `e2e/pricing.spec.ts`, `e2e/prod/pricing.spec.ts`, `e2e/locks-*.spec.ts`
- [ ] an e2e helper that plays a signed-in FAIR, GOOD or EPIC shaper

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The words, the pricing page and the locks read right to the founder | BILL-01, BILL-07 | taste | the picker on his own machine: FAIR, GOOD, EPIC, and signed out |
| The lock window over Print Template on a real iPhone | BILL-07 | real Safari | open Print Template, press the locked Print, Not Now, then See Plans |
| Sign Up from the print window keeps the board | TIER-03 | Clerk does not run under the suite's keys | signed out, change a board, Print, Sign Up; the board is as it was |
| The two Stripe products are renamed in test mode | TIER-01 | founder's step | run the catalogue script, then `--check` |
| The save box's line as FAIR, GOOD and EPIC | TIER-04, BILL-07 (D-14) | Save opens the sign-in card unless Clerk itself is signed in; the suite is not | signed in on his own machine, pick each tier, press Save on a new board and read the line |
| Export my designs and Import my designs as FAIR | TIER-06 | both need a real account | signed in with FAIR picked: export, then import the file; no padlock on either |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
