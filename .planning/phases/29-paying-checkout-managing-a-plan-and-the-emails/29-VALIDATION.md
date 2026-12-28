---
phase: 29
slug: paying-checkout-managing-a-plan-and-the-emails
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-28
---

# Phase 29 — Validation Strategy

> Per-phase validation contract, from 29-RESEARCH.md. The planner fills the per-task map.

### Test Framework
| Property | Value |
|---|---|
| Framework | Vitest (unit, node), Playwright (browser) |
| Config file | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| Quick run | `npx vitest run lib/billing lib/entitlements lib/db lib/pricing` |
| Full suite | `npm test`; touched e2e specs; `npm run test:e2e:prod` |

### Phase Requirements to Test Map
| Req | Behaviour | Type | Command | File exists? |
|---|---|---|---|---|
| BILL-02 | server picks price; no refused params; no second plan | unit | `npx vitest run lib/billing` | Wave 0 (`checkout.test.ts`) |
| BILL-03 | confirm checks owner; paid tier in reader | unit | `npx vitest run lib/entitlements lib/billing` | extend `reader.test.ts`; new `sync.test.ts` |
| BILL-04 | setups: no downgrade or interval change; move-up `always_invoice` | unit + sandbox | `npx vitest run lib/billing/portal-configs.test.ts` | extend |
| BILL-05 | access to `cancel_at`, then Free; no board write reachable | unit | `npx vitest run lib/entitlements lib/db/board-limits-source.test.ts` | extend |
| BILL-06 | 14-day boundary; strip shows date | unit + e2e | `npx playwright test e2e/billing.spec.ts` | Wave 0 |
| BILL-08 | no checkout without tick and current words; row holds words | unit + e2e | as above | Wave 0 |
| BILL-09 | full refund cancels; partial ignored; one note | unit | `npx vitest run lib/billing` | Wave 0 |
| delete | Stripe fails: nothing deleted (both roads) | unit | `npx vitest run lib/clerk-webhook.test.ts app` or the billing tests | Wave 0 |

### Sampling Rate
- Per task commit: the quick run. Per wave: `npm test` plus touched specs. Phase gate: unit, touched specs, `e2e:prod` (the full browser suite if wide), then the founder's walk. Run e2e with its own `PW_PORT`; at most two heavy jobs at once on this Mac.

### Wave 0 Gaps
- [ ] `lib/billing/{plan-state,checkout,sync,webhook,end-plan,return-path}.test.ts`
- [ ] `lib/db/billing-writes.test.ts`
- [ ] `e2e/billing.spec.ts`, `e2e/prod/billing-stand-in.spec.ts`
- [ ] Amend the isolation and deletion tests (above)

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|

## Manual-Only Verifications

The founder at Stripe's sandbox: (1) buy monthly and yearly, unlock on Mac and phone; (2) move up with good, declined and 3-D Secure cards; (3) cancel with a reason, then keep plan; (4) a failed renewal and card fix restoring it; (5) full refund in the dashboard drops to FAIR; (6) delete an account with a live plan; (7) read the actual Stripe/Link emails; (8) the California checkout repeat (on or after 2027-01-01).

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] No 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags

**Approval:** pending
