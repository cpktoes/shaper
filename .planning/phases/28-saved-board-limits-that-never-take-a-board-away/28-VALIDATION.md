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
| 28-01-01 | 01 | 1 | LIMIT-01, LIMIT-02 | T-28-01, T-28-02, T-28-04, T-28-07 | The cap comes from the one reader and the count from the database; the rule is in force for the plain answer an action holds (a unit case hands it a bare `Entitlements`); lock and guarded insert are one batch; no limit at off, interim or for an unreadable record; the practice cookie can only refuse | unit + exact SQL + action + e2e | `npx vitest run lib/entitlements/board-limits.test.ts lib/db/board-writes.test.ts lib/db/board-limit-actions.test.ts lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts lib/shop/public-board-needs-name.test.ts --maxWorkers=2`, then `e2e/board-limits.spec.ts` on desktop | ❌ W0 (the four new test files and the spec are made in the task) | ⬜ pending |
| 28-01-02 | 01 | 1 | LIMIT-01, LIMIT-03 | T-28-02, T-28-03 | The whole rule table holds; the going-private update is guarded; no word function ever writes a larger number in front of a smaller one | unit + exact SQL | `npx vitest run lib/entitlements/board-limits.test.ts lib/db/board-writes.test.ts components/limits/limit-copy.test.ts lib/entitlements/names-source.test.ts --maxWorkers=2` | ✅ (made in 28-01-01) | ⬜ pending |
| 28-01-03 | 01 | 1 | LIMIT-02, LIMIT-03 | T-28-04, T-28-05 | The window can never write a board; rename, lock, delete and save over read no count; off and interim open no window and ask no count | source + e2e | `npx vitest run components/limits lib/db/board-limit-actions.test.ts lib/entitlements/enforcement.test.ts --maxWorkers=2`, then `e2e/board-limits.spec.ts` on desktop, iphone, android | ❌ W0 (`limits-source.test.ts` and `e2e/prod/board-limits.spec.ts` are made in the task) | ⬜ pending |
| 28-02-01 | 02 | 1 | LIMIT-01, LIMIT-02 | T-28-08, T-28-09 | The unreadable view arrives only through the dev picker's gate, never plays a paid record, and makes every write stop with try again | unit | `npx vitest run lib/entitlements lib/entitlements-server.test.ts components/tier-picker-labels.test.ts --maxWorkers=2` | ✅ | ⬜ pending |
| 28-02-02 | 02 | 1 | LIMIT-02 | T-28-08 | Walked in a browser: no padlock, no plan named, no limit; a production build ignores the view | e2e (+ prod spec for the orchestrator) | `e2e/unreadable.spec.ts e2e/tier-picker.spec.ts` on desktop, iphone | ❌ W0 (`e2e/unreadable.spec.ts` is made in the task) | ⬜ pending |
| 28-03-01 | 03 | 2 | LIMIT-01 | T-28-14, T-28-16 | The route answers only the caller's own counts, reads nothing from the request, and counts a hidden private board as private, as the rack's own figure does | unit + e2e | `npx vitest run lib/private-boards-route.test.ts lib/models/rack-models.test.ts components/setup/rack-config.test.ts lib/entitlements/server-trust.test.ts --maxWorkers=2`, then `e2e/save-box-lines.spec.ts` on desktop | ✅ | ⬜ pending |
| 28-03-02 | 03 | 2 | LIMIT-01, LIMIT-03 | T-28-11, T-28-12, T-28-13, T-28-15 | A copy and a Make Private are each guarded inside their own batch; another shaper's board never gets a limit answer; nothing is made public for want of private room | action + source | `npx vitest run lib/db/board-limit-copy-private.test.ts lib/db/board-limit-actions.test.ts lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts lib/shop/public-board-needs-name.test.ts --maxWorkers=2` | ❌ W0 (`board-limit-copy-private.test.ts` is made in the task) | ⬜ pending |
| 28-03-03 | 03 | 2 | LIMIT-02 | T-28-16 | A refusal opens its window and leaves the rack and the board as they were; no window for an unreadable record or at interim; walked on a rack of 4 and on a public board, so plan 28-07's ask-first boxes cannot open in these walks | e2e | `e2e/board-limits-rack.spec.ts e2e/shop-make-public.spec.ts` on desktop, iphone, android | ❌ W0 (`e2e/board-limits-rack.spec.ts` is made in the task) | ⬜ pending |
| 28-04-01 | 04 | 2 | LIMIT-01 | T-28-18, T-28-19 | The proof's rows belong to an invented owner; a failure never quotes the database's own message | unit | `npx vitest run lib/db/board-limit-check.test.ts --maxWorkers=2` | ❌ W0 (made in the task) | ⬜ pending |
| 28-04-02 | 04 | 2 | LIMIT-01 | T-28-17, T-28-18, T-28-20 | The script stops before it connects unless it holds the Development settings, runs the app's own statements, and removes what it wrote | source (+ the orchestrator's run on the development database) | `npx vitest run lib/db/board-limit-check.test.ts lib/db/board-limit-check-source.test.ts lib/pro-files/cap-check-guard.test.ts --maxWorkers=2` | ❌ W0 (the script and its source test are made in the task) | ⬜ pending |
| 28-05-01 | 05 | 4 | LIMIT-01, LIMIT-02 | T-28-22 | A private board never fits without private room; a board with an unshowable name comes in private while there is private room and is otherwise left out, never published; `allFit` says when nothing is left out; a board kept out twice over is told `name` ahead of `room`, so its name box is never hidden | unit | `npx vitest run lib/account/import-designs.test.ts --maxWorkers=2` | ✅ | ⬜ pending |
| 28-05-02 | 05 | 4 | LIMIT-01, LIMIT-02, LIMIT-03 | T-28-21, T-28-22, T-28-23 | Every imported board is one guarded batch; the names handed in are capped and never trusted for room; off, interim and unreadable import as today | action + source | `npx vitest run lib/db/import-designs-action.test.ts lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts lib/entitlements/enforcement.test.ts --maxWorkers=2` | ✅ (`batch` and `execute` are added to the fake database in the task) | ⬜ pending |
| 28-05-03 | 05 | 4 | LIMIT-02 | T-28-26 | The practice branches read no database, write nothing and are dead in a production build; the import files use no lock part; the practice file's pinned importer list gains app/actions/account.ts in this same plan | unit + e2e (+ prod spec for the orchestrator) | `npx vitest run components/account lib/db/import-designs-action.test.ts lib/entitlements/enforcement.test.ts lib/models/rack-stand-in.test.ts lib/shop/shop-source.test.ts --maxWorkers=2`, then `e2e/account-your-data-theme.spec.ts e2e/board-file.spec.ts` on desktop | ✅ | ⬜ pending |
| 28-06-01 | 06 | 3 | LIMIT-01 | T-28-27, T-28-28 | The numbers the server sends equal the numbers the page used to work out, for every preset; nothing is cached or stored | unit + e2e | `npx vitest run lib/models/rack-models.test.ts components/setup --maxWorkers=2`, then `e2e/board-rack.spec.ts e2e/test-rack.spec.ts` on desktop | ✅ | ⬜ pending |
| 28-06-02 | 06 | 3 | LIMIT-01 | T-28-29, T-28-30 | The practice rack is switched on only in the script's own scratch copy; the script stops only what it started and leaves nothing behind | unit (+ the orchestrator's measurement on a production build) | `npx vitest run lib/models/rack-measure.test.ts lib/models/rack-stand-in.test.ts --maxWorkers=2` | ❌ W0 (`rack-measure.test.ts` and the script are made in the task) | ⬜ pending |
| 28-07-01 | 07 | 4 | LIMIT-02, LIMIT-03 | T-28-31, T-28-33 | The heading only shows; a failed read claims no count; no count above its limit is written as N of M | unit + e2e | `npx vitest run components/setup components/limits --maxWorkers=2`, then `e2e/board-limits-heading.spec.ts e2e/board-rack.spec.ts` on desktop | ❌ W0 (`e2e/board-limits-heading.spec.ts` is made in the task) | ⬜ pending |
| 28-07-02 | 07 | 4 | LIMIT-03 | T-28-32, T-28-34 | A private board's copy is announced before it is asked for, and at a full rack the server still refuses it; Make Public asks first only when it could not be undone | e2e | `e2e/board-limits-heading.spec.ts e2e/shop-make-public.spec.ts e2e/board-limits-rack.spec.ts` on desktop | ✅ (made in 28-07-01) | ⬜ pending |
| 28-07-03 | 07 | 4 | LIMIT-02, LIMIT-03 | T-28-31 | The heading, the over line and both boxes fit a phone; a locked board can be unlocked and deleted at a full rack | e2e | `e2e/board-limits-heading.spec.ts e2e/board-rack-phone.spec.ts` on desktop, iphone, android | ✅ | ⬜ pending |
| 28-08-01 | 08 | 3 | LIMIT-02 | T-28-35, T-28-36, T-28-37 | The page's count chooses words only and is never sent to an action; no count is asked at off, interim or for an unreadable record | unit + e2e | `npx vitest run components/limits lib/models/banner-dismissal.test.ts --maxWorkers=2`, then `e2e/board-limits-strip.spec.ts` on desktop | ❌ W0 (`board-count.test.ts` and `e2e/board-limits-strip.spec.ts` are made in the task) | ⬜ pending |
| 28-08-02 | 08 | 3 | LIMIT-02, LIMIT-03 | T-28-35, T-28-38 | The check runs before any name is asked, from Save and from the name in the tab band, with the count asked afresh at the press; the server still decides; a closed window leaves the board as it was; plan 28-01's walks move to this path, with one count-unknown walk kept on the server's own path | unit + source + e2e | `npx vitest run components/design/rack-full-check.test.ts components/design/design-store.test.ts components/design/board-name-tab.test.ts --maxWorkers=2`, then `e2e/board-limits-strip.spec.ts` on desktop and `e2e/board-limits.spec.ts` (edited in this task) on desktop, iphone, android | ❌ W0 (`rack-full-check.test.ts` is made in the task; `e2e/board-limits.spec.ts` is plan 28-01's, edited here) | ⬜ pending |
| 28-08-03 | 08 | 3 | LIMIT-02 | T-28-37 | The name box's line is left out when the count is unknown or there is no room; nothing on a phone is pushed out of reach; in `e2e/save-box-lines.spec.ts` sb1, sb5 and sb6 are edited for the new count requests and sb7 (off and interim: no request) is untouched | unit + e2e | `npx vitest run components/setup/board-name-prompt.test.ts components/limits --maxWorkers=2`, then `e2e/board-limits-strip.spec.ts e2e/save-box-lines.spec.ts e2e/phone-chrome.spec.ts` on desktop, iphone, android | ✅ | ⬜ pending |
| 28-09-01 | 09 | 5 | LIMIT-02 | T-28-40 | Two or more new boards always show the list, every row ticked when they all fit (D-22); a reason and a name box come only from importFit's answer, never from the unshowable mark alone; the ticks never exceed the room; only ticked boards are sent; the import files use no lock part | unit + source | `npx vitest run components/account lib/account/import-designs.test.ts lib/entitlements/enforcement.test.ts --maxWorkers=2` | ✅ | ⬜ pending |
| 28-09-02 | 09 | 5 | LIMIT-02 | T-28-39, T-28-41, T-28-42 | A file's names are drawn as text; the blocked-word list never reaches the browser; the server is asked again only when a name box is left; after Import every board that could not come in is named once with its reason, whether the page left it unticked or the server left it out | unit | `npx vitest run components/account lib/entitlements/enforcement.test.ts --maxWorkers=2` | ✅ | ⬜ pending |
| 28-09-03 | 09 | 5 | LIMIT-02 | T-28-40 | A limited import walked end to end; a list of 500 rows stays in reach on a phone; today's Import at interim and for an unreadable record | e2e | `e2e/board-limits-import.spec.ts e2e/account-your-data-theme.spec.ts e2e/board-file.spec.ts` on desktop, iphone, android | ❌ W0 (`e2e/board-limits-import.spec.ts` is made in the task) | ⬜ pending |
| 28-10-01 | 10 | 5 | LIMIT-02 | T-28-43 | A late Delete or Rename answer changes only the board it was about; a rename keeps today's two calls (a locked board's name is noted, an unlocked board's is set) | source + e2e | `npx vitest run components/design/design-store.test.ts components/setup --maxWorkers=2`, then `e2e/board-rack.spec.ts e2e/board-lock.spec.ts` on desktop | ✅ | ⬜ pending |
| 28-10-02 | 10 | 5 | LIMIT-02 | T-28-44, T-28-45 | The Save button's waiting states and its remembered name belong to the board they were about | source + e2e | `npx vitest run components/design --maxWorkers=2`, then `e2e/late-answers.spec.ts e2e/board-limits.spec.ts e2e/open-board-reload.spec.ts` on desktop | ❌ W0 (`save-button-source.test.ts` and `e2e/late-answers.spec.ts` are made in the task) | ⬜ pending |
| 28-11-01 | 11 | 6 | LIMIT-01, LIMIT-03 | T-28-46, T-28-48 | Every write to the boards table is listed; nothing that reacts to a plan writes one; every board-making function asks the limit | source | `npx vitest run lib/db/board-limits-source.test.ts lib/db/ownership.test.ts lib/entitlements/server-trust.test.ts --maxWorkers=2` | ❌ W0 (made in the task) | ⬜ pending |
| 28-11-02 | 11 | 6 | LIMIT-02, LIMIT-03 | T-28-49 | Every new word is on the founder's page and the page cannot drift from the code | unit | `npx vitest run components/limits components/account lib/entitlements/names-source.test.ts --maxWorkers=2` | ❌ W0 (`phase28-words.test.ts` is made in the task) | ⬜ pending |
| 28-11-03 | 11 | 6 | LIMIT-01, LIMIT-02, LIMIT-03 | T-28-47, T-28-50 | The finished branch changes nothing at off or interim; no proof is run by an agent against a database | gate | `npx tsc --noEmit && npm run lint && npx vitest run --maxWorkers=2`, then this phase's seven walks and the regression set | ✅ | ⬜ pending |

Browser commands are run as `IS_WEBPACK_TEST=1 PW_PORT=<the plan's port> npx playwright test <specs> --project=<name> --workers=1`. Ports: 28-01 3251, 28-02 3252, 28-03 3253, 28-04 3254, 28-05 3255, 28-06 3256, 28-07 3257, 28-08 3258, 28-09 3259, 28-10 3260, 28-11 3261. Executors run vitest with `--maxWorkers=2`; the `--maxWorkers=4` in the tables above this one is the orchestrator's, alone on the machine.

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] New test files named in 28-RESEARCH.md § Validation Architecture (each made by the plan that owns the code; the map above says which task makes which)
- [ ] The unreadable view (plan 28-02) and the opt-in practice counts cookie with its helper `e2e/helpers/limits.ts` (plan 28-01). One cookie plays the counts; the server's own rule turns them into a refusal, so there is no separate refusal cookie
- [ ] `scripts/check-board-limits.ts` (plan 28-04), `scripts/measure-rack.ts` (plan 28-06)
- [ ] `batch` and `execute` in the fake database (plan 28-01 for the design actions, plan 28-05 for the import's)

*If none: "Existing infrastructure covers all phase requirements."*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Two saves at once cannot pass the limit, on a real database (D-18) | LIMIT-01 | Only a database can say whether two batches for one owner wait for each other; the unit tests pin the text | The orchestrator, after wave 2, from the repository root: `npx --no-install vercel env run -- npx --no-install tsx scripts/check-board-limits.ts`. Pass: exit 0, every step `ok:`, the isolation level printed as read committed. Never against production |
| 100 boards open on a phone without a long wait (D-19, ROADMAP criterion 4) | LIMIT-01 | Needs a production build and an emulated phone; a worktree cannot build | The orchestrator, after wave 3, alone on the machine: `npx --no-install tsx scripts/measure-rack.ts`. Pass: exit 0; 100 boards drawn no more than 2.0 s after 3; longest freeze under 1.0 s |
| The same on a real phone | LIMIT-01 | The emulated phone is a stand-in (research assumption A4) | The founder opens a rack of 100 boards on his own phone, as EPIC, on the development copy (28-WALK.md) and says whether the wait is acceptable |
| The practice stand-ins and the unreadable view are dead in a production build | LIMIT-01, LIMIT-02 | Needs `npm run build`, which a worktree cannot run | The orchestrator, after the last wave: `IS_WEBPACK_TEST=1 PW_PROD_PORT=3281 npx --no-install vercel env run -- npm run test:e2e:prod`. Pass: green, including `e2e/prod/board-limits.spec.ts`, `test-rack.spec.ts`, `tier-picker.spec.ts`, `your-data-stand-in.spec.ts` |
| Every new word reads right to the founder | LIMIT-02, LIMIT-03 | Wording is his; all but D-13's and D-15's sentences are first drafts | He reads `28-WORDS.md` and marks up any row |
| The strip, the windows, the name box, the tick list and the rack's heading on his own Mac and phone | LIMIT-02, LIMIT-03 | A real signed-in account with real boards cannot be played by the signed-out suite; a real phone held sideways is not an emulator | He walks `28-WALK.md` with the dev picker as FAIR, GOOD, EPIC, after a drop, with a plan that can't be read, and as the live site will be until charging starts |
| A signed-out shaper at a full rack signs in and saves | LIMIT-02 | The suite cannot sign in | On his Mac: sign out with a full rack as FAIR, shape a board, press Save, sign in; the full-rack window opens with the account's own numbers |
| The whole browser suite | all | Two and a half hours; it runs once per phase | The orchestrator, once, after the last wave and before any push |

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
