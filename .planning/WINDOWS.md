---
schema_version: 1
open_count: 0
waived_count: 1
fixed_count: 5
total_count: 6
last_updated: 2026-12-23T11:45:56.374Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01 | unmet-truth | .planning/phases/01-foundation-port-deploy-the-design-tool/01-04-PLAN.md |  | Task 2 Part B walkthrough narrowed to numbers/units dimension only per user instruction; fin-config-switching, rail-band-recalculation, and per-screen units (steps 5-8) not re-confirmed step-by-step against production this session | fixed |  | 2026-08-21T16:08:14.451Z | 2026-09-28T01:50:04.759Z |
| 2 | 260830-2dy | unrun-verify | components/rocker/rocker-viewer.tsx |  | Task 3 browser pass (both orientations, Summary sheet check) deferred — executor cannot run npm run dev / a browser inside a worktree; requires human verification | waived | superseded: the founder looked at this change nose-up in the browser and caught the title overlap that 260830-31h fixed; the ROCKER drawing and the Summary's on-screen order form were then walked upright and sideways on a real iPhone in the phone sweep (10-SWEEP-2 rows 6 and 9), and ROCKER on a real iPhone and Android phone in Phase 11 (11-UAT test 4). | 2026-08-30T09:04:59.766Z | 2026-09-28T01:50:13.020Z |
| 3 | 05 | unrun-verify | .planning/phases/05-the-units-chooser/05-02-PLAN.md |  | Manual signed-in verification (pick Metric, reload, sign out, sign in on a second browser profile against the Neon development branch) was not performed in this automated worktree run — no live browser/Clerk session available; all automated verification (unit tests, tsc, lint, double db:migrate) passed. | fixed |  | 2026-09-05T01:26:44.720Z | 2026-09-05T01:31:45.663Z |
| 4 | 25 | unrun-verify | drizzle/0021_account_entitlements.sql |  | Plan 25-01 Task 2: migration 0021 (account_entitlements) is written but NOT applied to the development database, because Neon refused every read (HTTP 402, quota exceeded). Still to run from the phase checkout: the column check before (expect missing, exit 1), db:migrate twice, the column check after (6 of 6 columns, primary key present, one more migration recorded), and the app's own readAccountEntitlement read on the real table. | fixed |  | 2026-12-22T05:47:51.043Z | 2026-12-22T06:13:46.407Z |
| 5 | 26 | skipped-test | e2e/long-sheet.spec.ts | 290 | Plan 26-01 set aside 'premium with a brand that failed to load: the card is still live' (test.fixme): since the server makes the long sheet it refuses when it cannot read the brand, where the old in-browser build saved a sheet with no logo. Plan 26-04 rewrites this spec. | fixed |  | 2026-12-23T10:57:07.502Z | 2026-12-23T11:45:56.166Z |
| 6 | 26 | skipped-test | e2e/long-sheet.spec.ts | 305 | Plan 26-01 set aside 'premium: a builder that fails to arrive says so, and the next press fetches it again' (test.fixme): a press now asks the server, no longer the page's own builder. Plan 26-04 rewrites this spec. | fixed |  | 2026-12-23T10:57:07.677Z | 2026-12-23T11:45:56.374Z |

````json
[
  {
    "id": 1,
    "kind": "unmet-truth",
    "phase": "01",
    "file": ".planning/phases/01-foundation-port-deploy-the-design-tool/01-04-PLAN.md",
    "line": null,
    "description": "Task 2 Part B walkthrough narrowed to numbers/units dimension only per user instruction; fin-config-switching, rail-band-recalculation, and per-screen units (steps 5-8) not re-confirmed step-by-step against production this session",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-21T16:08:14.451Z",
    "resolved_at": "2026-09-28T01:50:04.759Z"
  },
  {
    "id": 2,
    "kind": "unrun-verify",
    "phase": "260830-2dy",
    "file": "components/rocker/rocker-viewer.tsx",
    "line": null,
    "description": "Task 3 browser pass (both orientations, Summary sheet check) deferred — executor cannot run npm run dev / a browser inside a worktree; requires human verification",
    "status": "waived",
    "reason": "superseded: the founder looked at this change nose-up in the browser and caught the title overlap that 260830-31h fixed; the ROCKER drawing and the Summary's on-screen order form were then walked upright and sideways on a real iPhone in the phone sweep (10-SWEEP-2 rows 6 and 9), and ROCKER on a real iPhone and Android phone in Phase 11 (11-UAT test 4).",
    "recorded_at": "2026-08-30T09:04:59.766Z",
    "resolved_at": "2026-09-28T01:50:13.020Z"
  },
  {
    "id": 3,
    "kind": "unrun-verify",
    "phase": "05",
    "file": ".planning/phases/05-the-units-chooser/05-02-PLAN.md",
    "line": null,
    "description": "Manual signed-in verification (pick Metric, reload, sign out, sign in on a second browser profile against the Neon development branch) was not performed in this automated worktree run — no live browser/Clerk session available; all automated verification (unit tests, tsc, lint, double db:migrate) passed.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-05T01:26:44.720Z",
    "resolved_at": "2026-09-05T01:31:45.663Z"
  },
  {
    "id": 4,
    "kind": "unrun-verify",
    "phase": "25",
    "file": "drizzle/0021_account_entitlements.sql",
    "line": null,
    "description": "Plan 25-01 Task 2: migration 0021 (account_entitlements) is written but NOT applied to the development database, because Neon refused every read (HTTP 402, quota exceeded). Still to run from the phase checkout: the column check before (expect missing, exit 1), db:migrate twice, the column check after (6 of 6 columns, primary key present, one more migration recorded), and the app's own readAccountEntitlement read on the real table.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-22T05:47:51.043Z",
    "resolved_at": "2026-12-22T06:13:46.407Z"
  },
  {
    "id": 5,
    "kind": "skipped-test",
    "phase": "26",
    "file": "e2e/long-sheet.spec.ts",
    "line": 290,
    "description": "Plan 26-01 set aside 'premium with a brand that failed to load: the card is still live' (test.fixme): since the server makes the long sheet it refuses when it cannot read the brand, where the old in-browser build saved a sheet with no logo. Plan 26-04 rewrites this spec.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-23T10:57:07.502Z",
    "resolved_at": "2026-12-23T11:45:56.166Z"
  },
  {
    "id": 6,
    "kind": "skipped-test",
    "phase": "26",
    "file": "e2e/long-sheet.spec.ts",
    "line": 305,
    "description": "Plan 26-01 set aside 'premium: a builder that fails to arrive says so, and the next press fetches it again' (test.fixme): a press now asks the server, no longer the page's own builder. Plan 26-04 rewrites this spec.",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-12-23T10:57:07.677Z",
    "resolved_at": "2026-12-23T11:45:56.374Z"
  }
]
````
