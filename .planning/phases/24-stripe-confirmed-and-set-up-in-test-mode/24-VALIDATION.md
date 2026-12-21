---
phase: 24
slug: stripe-confirmed-and-set-up-in-test-mode
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-21
---

# Phase 24 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Phase 24 has no requirement ids of its own, so every row traces to a success criterion (SC1 to SC4 in ROADMAP.md) and to the decisions (D-01 to D-22 in `24-CONTEXT.md`) it serves.

This phase is proven three ways, and each row below says which:

1. **Unit tests, no Stripe account** (`lib/billing/*.test.ts`): the prices and lookup keys, the key guard, what the catalogue script would make or repair, the two portal setups, who is offered which price, and who may import `stripe`.
2. **Real runs in the founder's sandbox**, launched as `npx --no-install vercel env run -- npx --no-install tsx scripts/<name>.ts …`: the catalogue made and checked, checkouts read back, plans read back.
3. **The founder's own hands and eyes**: making the account, paying four test checkouts, reading four portal lists. Stripe blocks automated checkouts on purpose, so these cannot be tests.

No browser suite runs in this phase: nothing a browser can reach changes, and the closing check proves it.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (node environment), already installed |
| **Config file** | `vitest.config.ts` (already covers `lib/**/*.test.ts`); `tsconfig.json` includes every `.ts` file, so `tsc` checks both scripts against the Stripe SDK's own types |
| **Quick run command** | `npx vitest run lib/billing` |
| **Full suite command** | `npx tsc --noEmit -p tsconfig.json && npm run lint && npm test` |
| **Estimated runtime** | quick: a few seconds; `tsc` alone: 13 seconds (measured 2026-12-21); full: see the note under Sampling Rate |

---

## Sampling Rate

- **After every task commit:** `npx vitest run lib/billing` (and `npx tsc --noEmit -p tsconfig.json` whenever a script changed)
- **After every plan wave:** `npx tsc --noEmit -p tsconfig.json && npm run lint && npm test`
- **Before `/gsd-verify-work`:** the full suite green, plus the two closing proofs recorded on `24-STRIPE-ANSWERS.md` under `## 12. Closing checks`: the names-only Vercel listings, and `git log --oneline b628be4b..HEAD -- app components public proxy.ts next.config.ts` printing nothing
- **Max feedback latency:** about 30 seconds for the quick run with the type check

The starting point, measured while planning on 2026-12-21 at commit b628be4b: `npm test` was green, 346 test files, 16,985 tests passed and 2 skipped, in 10 minutes 55 seconds on a machine that was busy with other work at the time (load average about 30), so expect less on a quiet one. That is too long to run after every task, which is why each task's own check is the quick run and the full suite is kept for the end of a wave. Any failure in `npm test` during this phase is therefore new: nothing was red before it started.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Traces to | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-----------|------------|-----------------|-----------|-------------------|-------------|--------|
| 24-01-01 | 01 | 1 | SC2, SC4; D-08, D-13, D-14, D-16, D-18, D-20 | T-24-01, T-24-02, T-24-03, T-24-05, T-24-SC | a missing, wrong or live key is refused before any request; the key is never printed; no route imports stripe | unit + offline script run | `npx vitest run lib/billing/stripe-catalog.test.ts lib/billing/stripe-isolation.test.ts && npx --no-install tsx scripts/stripe-catalog.ts --describe` | ❌ made by this task | ⬜ pending |
| 24-01-02 | 01 | 1 | SC2, SC3; D-09, D-13, D-14, D-16, D-19, D-20 | T-24-04 | a price is replaced, never edited; two setups with one mark is a problem, never a guess | unit | `npx vitest run lib/billing` | ❌ made by this task | ⬜ pending |
| 24-01-03 | 01 | 1 | SC2; D-13 | T-24-01, T-24-02, T-24-04 | every writing run ends in the read-back; nothing is deleted | type check + lint + unit | `npx tsc --noEmit -p tsconfig.json && npm run lint && npx vitest run lib/billing` | ✅ after 24-01-01 | ⬜ pending |
| 24-02-01 | 02 | 1 | SC1; D-05, D-06, D-07, D-15, D-22 | T-24-07, T-24-09 | no personal detail and no key on the page; the no routes carry the not-advice line | document check (grep) | the `grep` loop in the task's `<verify>` | ❌ made by this task | ⬜ pending |
| 24-02-02 | 02 | 1 | SC1, SC2; D-01 to D-04, D-17, D-18 | T-24-06, T-24-08 | the checklist sends the key to Vercel's Development environment and nowhere else | document check (grep) | the `grep` loop in the task's `<verify>` | ❌ made by this task | ⬜ pending |
| 24-03-01 | 03 | 2 | SC3; D-08, D-09, D-19 | T-24-11, T-24-12 | an account with no founders' offer never gets a founders' key; nothing from outside can name a price | unit | `npx vitest run lib/billing/founders-guard.test.ts lib/billing/stripe-isolation.test.ts` | ❌ made by this task | ⬜ pending |
| 24-03-02 | 03 | 2 | SC2; D-10, D-11, D-17, D-21 | T-24-15 | the Managed Payments checkout carries nothing Managed Payments refuses; no trial; no `--live` | unit | `npx vitest run lib/billing` | ❌ made by this task | ⬜ pending |
| 24-03-03 | 03 | 2 | SC2, SC3; D-09, D-19, D-21 | T-24-13, T-24-14, T-24-16 | every live key is refused; only the key's class is printed | type check + lint + unit + offline script run | `npx tsc --noEmit -p tsconfig.json && npm run lint && npx vitest run lib/billing && npx --no-install tsx scripts/stripe-test-checkout.ts cases` | ✅ after 24-03-02 | ⬜ pending |
| 24-04-01 | 04 | 2 | SC1; D-01, D-02, D-04, D-05, D-18 | T-24-17, T-24-20 | the founder's own hands; the key goes from Stripe to Vercel only | manual (blocking pause) | none: see Manual-Only Verifications | n/a | ⬜ pending |
| 24-04-02 | 04 | 2 | SC2, SC4; D-03, D-13, D-18 | T-24-17, T-24-18, T-24-19, T-24-21 | names-only listings; no Stripe name in Preview or Production; livemode false | real sandbox run | `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check` | ✅ after 24-01 | ⬜ pending |
| 24-05-01 | 05 | 3 | SC2; D-21 | T-24-22, T-24-23 | the path is decided by Stripe's answer to a real request and written down | real sandbox run + document check | the `grep` in the task's `<verify>` | ✅ after 24-03 | ⬜ pending |
| 24-05-02 | 05 | 3 | SC2, SC3; D-11 | T-24-22, T-24-25 | Stripe's test cards only; the founder clicks | manual (blocking pause) | none: see Manual-Only Verifications | n/a | ⬜ pending |
| 24-05-03 | 05 | 3 | SC2; D-06, D-16, D-17, D-20, D-21, D-22 | T-24-23, T-24-26 | results labelled by path; California marked wiring only; figures copied as read | real sandbox run + document check | the `grep` in the task's `<verify>` | ✅ after 24-03 | ⬜ pending |
| 24-06-01 | 06 | 4 | SC3; D-09, D-19 | T-24-27, T-24-29 | links handed to the founder only; nothing changed before he looks | real sandbox run + document check | the `grep` in the task's `<verify>` | ✅ after 24-03 | ⬜ pending |
| 24-06-02 | 06 | 4 | SC1, SC3; D-05, D-09, D-19 | T-24-31 | the founder clicks | manual (blocking pause) | none: see Manual-Only Verifications | n/a | ⬜ pending |
| 24-06-03 | 06 | 4 | SC1, SC3, SC4; D-05 to D-12, D-15, D-19, D-21 | T-24-27, T-24-28, T-24-30 | SC1 and SC3 marked Met only on the evidence; replies word for word; the key in Development only | real sandbox run + document check + full suite | the task's `<verify>`, then `npx tsc --noEmit -p tsconfig.json && npm run lint && npm test` | ✅ after 24-03 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

There is no separate Wave 0. The framework is installed and its config already covers `lib/**/*.test.ts`. Each test file is made by the task that first needs it, tests first:

- [ ] `lib/billing/stripe-catalog.test.ts` and `lib/billing/stripe-isolation.test.ts` (24-01 Task 1)
- [ ] `lib/billing/portal-configs.test.ts` (24-01 Task 2)
- [ ] `lib/billing/founders-guard.test.ts` (24-03 Task 1)
- [ ] `lib/billing/test-checkout.test.ts` (24-03 Task 2)
- [ ] `stripe` pinned at exactly 23.4.0, installed in this worktree only (24-01 Task 1)

---

## Manual-Only Verifications

| Behavior | Traces to | Why Manual | Test Instructions |
|----------|-----------|------------|-------------------|
| The founder makes Shaper Assistant's Stripe account as a US sole proprietor, applies for Managed Payments, sends the eleven questions, makes one sandbox and saves its test key in Vercel's Development environment | SC1, SC4; D-01 to D-05, D-18 | Only he can enter his own tax and bank details, accept Stripe's terms and press Get Started; agents never see the key | `24-FOUNDER-CHECKLIST.md`, Sitting 1 (nine steps, about 40 to 60 minutes). Proven afterwards without the key: 24-04 Task 2's names-only listings and the catalogue check |
| Four sandbox checkouts are paid with Stripe's test cards: California, UK, Germany and a founding shaper, with the bank's extra check on two | SC2, SC3; D-11, D-17, D-21, D-22 | Stripe's hosted checkout blocks automation by design | `24-FOUNDER-CHECKLIST.md`, Sitting 2 part A (about 15 minutes). Proven afterwards: 24-05 Task 3 reads each session back from Stripe |
| The portal lists only founders' prices to a founding shaper and only normal prices to a normal buyer; three changes of plan stay on founders' prices; what the wrong setup and Link's own page show | SC3; D-09, D-19 | Only a person can read what the hosted portal and Link display | `24-FOUNDER-CHECKLIST.md`, Sitting 2 part B (about 15 minutes). Proven afterwards: 24-06 Task 3 reads both plans and Stripe's events back |
| Stripe's written replies to the eleven questions are on the page | SC1; D-05, D-21 | Stripe support answers the founder, in its own time | He pastes the replies whole; 24-06 Task 3 files them word for word. If they have not come, SC1 stays open and a to-do holds the steps |
| The California checkout is repeated on or after 2027-01-01 and the real rate recorded | SC2; D-17 | The law it tests is not in force until that date | `.planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies (the three blocking pauses are manual by nature; each is followed at once by a task that reads the result back from Stripe)
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s for the quick run
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
