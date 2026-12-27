---
phase: 28
slug: saved-board-limits-that-never-take-a-board-away
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-27
---

# Phase 28 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (node) and Playwright |
| **Config file** | `vitest.config.ts`, `playwright.config.ts` (3100), `playwright.prod.config.ts` (3107) |
| **Quick run command** | `npx vitest run <files touched>` |
| **Full suite command** | `npx vitest run --maxWorkers=4 ; npm run test:e2e ; npm run test:e2e:prod` |
| **Estimated runtime** | ~600 seconds (unit, alone on the machine); the full browser suite runs once, before the push |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run <files touched>`
- **After every plan wave:** Run `npx vitest run --maxWorkers=4 plus the touched browser tests`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 600 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| (planner fills one row per task) |  |  |  |  |  |  |  |  | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] New test files named in 28-RESEARCH.md § Validation Architecture (each made by the plan that owns the code)
- [ ] The unreadable view, the stand-in count and the refusal cookies
- [ ] `scripts/check-board-limits.ts`, `scripts/measure-rack.ts`
- [ ] `batch` and `execute` in the fake database

*If none: "Existing infrastructure covers all phase requirements."*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (planner fills) |  |  |  |

*If none: "All phase behaviors have automated verification."*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 600s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** {pending / approved YYYY-MM-DD}
