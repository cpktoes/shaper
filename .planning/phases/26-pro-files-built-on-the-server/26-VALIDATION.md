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

Filled in by the planner from the plans; requirement → test map from research:

| Req / Decision | Behavior | Test Type | Automated Command | File Exists | Status |
|----------------|----------|-----------|-------------------|-------------|--------|
| SRV-01 | no client file or worker reaches a builder | unit (graph walk) | `npx vitest run lib/export/pro-files-source.test.ts` | exists, rewritten | ⬜ pending |
| SRV-01 | built client chunks contain no builder strings | build proof | built-chunk grep script after a production build | ❌ W0 | ⬜ pending |
| SRV-01, D-11 | each kind × tier × mode answer (free/low/high, off/interim/on, signed in/out, unreadable) | unit | `npx vitest run lib/pro-files` | ❌ W0 | ⬜ pending |
| SRV-01, D-05 | server surface == page surface on 151 boards | unit | `npx vitest run lib/export/design-surface.test.ts` | ❌ W0 | ⬜ pending |
| SRV-01 | file bytes equal the earlier browser builders' output | unit | `npx vitest run lib/pro-files/bytes-identity.test.ts` | ❌ W0 | ⬜ pending |
| D-08, D-09, D-16, D-17 | cap: 25th passes, 26th refused with the right minutes; refusals not counted; read failure fails open | unit (store passed in) | `npx vitest run lib/pro-files/cap.test.ts` | ❌ W0 | ⬜ pending |
| SRV-01 | Content-Disposition for apostrophes, non-ASCII, emoji, 80+ chars | unit | `npx vitest run lib/pro-files/headers.test.ts` | ❌ W0 | ⬜ pending |
| SRV-01 | route handler covered by the unreadable-tier scan | unit (source scan) | `npx vitest run lib/entitlements/server-trust.test.ts` | exists, extended | ⬜ pending |
| D-01..D-04 | one-tap and two-tap, "Preparing…", failed and offline lines | e2e | `PW_PORT=<n> npx playwright test e2e/pro-files.spec.ts` | rewritten | ⬜ pending |
| SRV-01 | a production build serves a 12'0" STEP whole (> 4.5 MB) | e2e prod | `npm run test:e2e:prod` | ❌ W0 | ⬜ pending |
| D-13 | the 17 iPhone tests pass or carry a written reason | e2e | `PW_PORT=<n> npx playwright test --project=iphone e2e/brd-fit-preview.spec.ts e2e/shop-logo.spec.ts e2e/tip-below-center.spec.ts` | exists | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `lib/export/design-surface.ts` + its identity test
- [ ] `lib/pro-files/*` (parse, headers, cap, errors) and their tests; a fake cap store
- [ ] the jsPDF server-bundle spike (research § G)
- [ ] migration 0022 + schema + `accountDeletionStatements` entry
- [ ] the route-handler scan extension of `server-trust.test.ts`
- [ ] a built-chunk grep script for the production build

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Files save from Chrome + Safari on a computer, Safari on a real iPhone, and the Home Screen app; "Preparing…" and the failed line read right | SRV-01, D-14 | an emulated phone does not count (PROJECT.md Key Decisions) | the founder, at the phase's human checkpoint |
| A 12'0" board's STEP and 3D .dxf stream past 4.5 MB on Vercel | SRV-01, D-18 | only Vercel itself proves the streaming | the founder, on a Preview of the branch before go-live |
| iPhone tests left failing are this machine's test browser, not the app | D-13 | needs his real iPhone | the founder, against each written reason |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
