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
| (filled by the planner) | | | | | | | | | |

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

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
