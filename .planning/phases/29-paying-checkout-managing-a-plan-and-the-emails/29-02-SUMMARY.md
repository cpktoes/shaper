---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 02
subsystem: payments
tags: [stripe, customer-portal, billing, sandbox-tool, vitest]

# Dependency graph
requires:
  - phase: 24-stripe-catalogue-and-managed-payments
    provides: the two products, eight prices, the founders' portal setup, the catalogue script and the sandbox test tool
provides:
  - Four portal setups as tested data (manage, move-up-month, move-up-year, founders) and the rule for which one a plan's price moves up in (moveUpSetupFor)
  - The old "normal" portal setup planned for switch-off (never a delete), and a read-back that fails while one is still switched on
  - The catalogue script making, repairing and switching off portal setups from that plan
  - The sandbox tool's portal command for every setup and flow, a renew command, and a fuller read-back of a plan, its last bill and that bill's charges
affects: [29-03 sandbox sitting, 29-04 and later plans that open Stripe's pages from the app, phase 30 founders]

# Actuals (#2632): chars/4 over the realized diff (189,033 characters of diff across the six files)
actuals:
  tokens: 47258
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A portal setup is data first: what Stripe is sent is built by a pure function and pinned by unit tests on the parameters, and the script only carries the plan out"
    - "A retired setup is switched off by an update to inactive, planned after everything that replaces it, and counted as a difference by the read-back"
    - "The sandbox tool's printed lines for a plan come from a pure function (subscriptionLines), so what a sitting reads is tested without a network"

key-files:
  created: []
  modified:
    - lib/billing/portal-configs.ts
    - lib/billing/portal-configs.test.ts
    - lib/billing/test-checkout.ts
    - lib/billing/test-checkout.test.ts
    - scripts/stripe-catalog.ts
    - scripts/stripe-test-checkout.ts

key-decisions:
  - "The manage setup sends plan change as switched off and nothing else; each move-up setup lists exactly two prices at one period, charges the difference that day (always_invoice) and offers no cancelling"
  - "The founders' setup is sent byte for byte as Phase 24 made it, including create_prorations and no cancellation question"
  - "The old normal setup is switched off (active false) wherever it is found switched on, after the four are made, and is never compared, repaired or deleted"
  - "The tool takes --to only with a move-up setup and refuses unless the plan's own price moves up in the setup named; --flow only with manage or founders"
  - "A plan's charges are read from its latest bill's own payments, never from the customer's whole list of charges"
  - "renew moves the billing date with billing_cycle_anchor { type: now }, the shape this release of Stripe's SDK types, with proration none"

patterns-established:
  - "Names typed twice are held equal by a test: test-checkout.ts may not import portal-configs.ts, so its list of setup names is typed there and its test compares the two lists"
  - "Source pins in the billing tests hold the scripts to no delete call, to the exact switch-off call, and to one subscription update in the whole tool"

requirements-completed: [BILL-04, BILL-05]

coverage:
  - id: D1
    description: "Stripe's page for managing a normal plan offers a new card, the bills and cancelling at the end of the paid time with one optional question asking why, and no change of plan"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts (the manage setup's parameters; no plan change, no price list, the cancellation question)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Moving up has two setups, one monthly and one yearly, each listing only the lower and the higher paid tier at that one period and charging the difference on the day"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts (move-up parameters: two prices, always_invoice, no schedule, no cancelling; moveUpSetupFor)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The old normal setup is switched off by the catalogue script and never deleted, and a check fails while one is still switched on"
    requirement: BILL-04
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts (planPortalSetups switch-off cases) and lib/billing/test-checkout.test.ts (the two scripts never delete; the switch-off call)"
        status: pass
      - kind: other
        ref: "npx --no-install tsx scripts/stripe-catalog.ts --describe (exit 0, names the four setups and the old one)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The sandbox tool opens each setup for a test customer (its own page, a new card, cancelling, or confirming a move up), bills a renewal today and reads back a plan, its last bill and that bill's charges"
    requirement: BILL-05
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts (readTestCommand, summariseSubscription, subscriptionLines, money, onePlanOf, script pins)"
        status: pass
      - kind: other
        ref: "npx --no-install tsx scripts/stripe-test-checkout.ts cases (exit 0)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The same setups and commands behave as described against Stripe's sandbox"
    verification: []
    human_judgment: true
    rationale: "Nothing in this plan was sent to Stripe, by design. Plan 29-03's sandbox sitting is where the setups are put in the sandbox and each link is opened."

# Metrics
duration: 22min
completed: 2026-12-28
status: complete
---

# Phase 29 Plan 02: What Stripe's Own Pages May Offer, and the Sandbox Tool for the First Sitting Summary

**Three portal setups for a normal plan (manage, move up monthly, move up yearly) as tested data beside the untouched founders' one, the old "normal" setup planned for switch-off, and a sandbox tool that opens each, bills a renewal today and reads a plan back with its last bill and charges**

## Performance

- **Duration:** 22 min
- **Started:** 2026-12-28T16:39:18Z
- **Completed:** 2026-12-28T17:01:22Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- A shaper who opens Stripe's page to look after a plan will be offered a new card, the bills and cancelling at the end of the paid time, with one optional question asking why. That page offers no change of plan at all: no move down and no switch between monthly and yearly.
- Moving up has its own two setups, one for monthly plans and one for yearly. Each lists only the lower and the higher paid tier at that one period, charges the difference on the day, and offers no cancelling.
- The founders' setup is what Phase 24 made, unchanged, and a test holds it to that.
- The old "normal" setup, which let a plan be moved to any price and charged nothing on the day of a move up, is switched off by the catalogue script wherever it is still on. It is never deleted, and the script's check fails while one is still on.
- The sandbox tool can open any of the four setups for a test customer: on the portal's own page, straight on a new card, straight on cancelling, or straight on confirming a move up. It can make Stripe bill a plan's next period today (how a renewal, or a renewal on a failing card, is seen without waiting a month). It reads a plan back with its status, when the paid period ends, whether and when it is set to end, the reason given for cancelling, the last bill, each charge tried for that bill, and the pay-now link while the bill is unpaid.

## Task Commits

1. **Task 1: The three setups for a normal plan, as tested data** - `9f719720` (feat)
2. **Task 2: The catalogue script keeps the four setups, and the sandbox tool opens them, forces a renewal and reads a plan back** - `4847e30c` (feat)

## Checks Run

| Check | Result |
| --- | --- |
| Task 1 tests before the code (`npx vitest run lib/billing/portal-configs.test.ts`) | failed as expected (exit 1) |
| Task 2 tests before the code (`npx vitest run lib/billing/test-checkout.test.ts`) | failed as expected (exit 1) |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 unused-variable warnings in two test files this plan did not touch, there before) |
| `npx vitest run lib/billing --maxWorkers=2` | 5 files, 816 tests passed (726 after Task 1) |
| the same with `lib/entitlements/names-source.test.ts` and `lib/db/board-limits-source.test.ts` | 7 files, 896 tests passed |
| `npx --no-install tsx scripts/stripe-catalog.ts --describe` | exit 0, names the four setups and the old one |
| `npx --no-install tsx scripts/stripe-test-checkout.ts cases` | exit 0 |
| `package.json`, `package-lock.json`, `lib/billing/stripe-isolation.test.ts`, `lib/db/board-limits-source.test.ts` | unchanged |

No request was sent to Stripe, no key was read, and no browser test belongs to this plan.

## Files Created/Modified

- `lib/billing/portal-configs.ts` - the four setups, what each sends to Stripe, `moveUpSetupFor`, the plan that makes, repairs and switches off, and the reader of what Stripe holds (now including the cancellation question and how a move is charged)
- `lib/billing/portal-configs.test.ts` - every earlier case moved to the four names, plus cases for each setup's behaviour, the switch-off and the prohibitions
- `lib/billing/test-checkout.ts` - eight commands instead of seven, the portal command's setup, `--flow` and `--to` rules, `renew`, the fuller plan summary, `subscriptionLines`, `money`, `onePlanOf`
- `lib/billing/test-checkout.test.ts` - accepted and refused command lines, the summary and its printed lines, and pins on the two scripts' text
- `scripts/stripe-catalog.ts` - sends each setup's own parameters, switches an old setup off, describes all of it, header updated to four setups
- `scripts/stripe-test-checkout.ts` - the portal command for every setup and flow, `renew`, the fuller `subscription` read-back, header's command list updated

## Decisions Made

- **The tool refuses `--to` on the founders' setup.** That is the plan's rule ("`--to` with a setup that is not a move-up one" is refused). Phase 24's `portal <customer> founders --to <key>` probe is therefore gone from the tool; Phase 30 can bring it back if it needs it.
- **`--flow home` is accepted and means the same as no `--flow`** on manage and founders. Any `--flow`, even `home`, is refused with a move-up setup.
- **One running plan, or nothing.** `portal --flow cancel`, `portal --to` and `renew` act on the customer's one plan that is still running. A cancelled or never-paid plan is passed by; a plan with a failed card still counts. With two running plans the tool names them and does nothing.
- **`renew` exits 1 when Stripe made no new bill**, so a sitting cannot mistake a no-op for a renewal.
- **A setup's parameters leave out what Stripe should keep.** The founders' cancel question and the move-up setups' scheduling conditions are not sent and not compared, so an existing founders' setup is never reported as different for something Phase 24 never set.
- **Helpers beyond the plan's list of artifacts** in `portal-configs.ts`: `manageSetupFor`, `portalSetupLists`, `describePortalSetup`, `CANCEL_REASON_OPTIONS`, `MoveUpSetupName`, `RETIRED_PORTAL_MARKS`. Each is used by a script or a test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Task 1's commit also carries part of the two scripts**
- **Found during:** Task 1
- **Issue:** The type check covers `scripts/`, so changing the setups' names and parameter shapes in `portal-configs.ts` broke both scripts' compile, and Task 1's own gate (`npx tsc --noEmit`) could not pass without them.
- **Fix:** Task 1's commit includes the catalogue script's new parameter and switch-off code and a one-line bridge in the test tool. Task 2 then replaced the bridge with the real portal command. Both files are in the plan's `files_modified`; only the task they were committed under differs.
- **Files modified:** scripts/stripe-catalog.ts, scripts/stripe-test-checkout.ts
- **Commit:** 9f719720

**2. [Rule 1 - Bug] The billing date is sent as `{ type: "now" }`, not the bare word `"now"`**
- **Found during:** Task 2
- **Issue:** The plan and the research write the renewal as `billing_cycle_anchor: "now"`. The installed Stripe SDK (23.4.0, API 2026-12-16.endive) types that parameter on a plan update as an object with a `type`, and the type check refused the bare word.
- **Fix:** `renew` sends `billing_cycle_anchor: { type: "now" }` with `proration_behavior: "none"`, and a test pins that exact call and that it is the tool's only plan update.
- **Files modified:** scripts/stripe-test-checkout.ts, lib/billing/test-checkout.test.ts
- **Commit:** 4847e30c

### Other differences from the plan's wording

- **"Recent charges" are the latest bill's own charges.** The plan says the read-back prints "each recent charge". An existing pinned test forbids the tool from listing a customer's charges, so the charges are read from the latest bill's own payments instead (the bill, its payments, each payment's charge). That is also the tighter answer to "was this bill paid, refunded or disputed".
- **Failing tests were seen but not committed on their own.** Both tasks were written tests first and each test file was run and seen to fail before its code existed. The plan says one commit per task, so tests and code share a commit and there is no separate `test(...)` commit.
- **Two existing parser tests were rewritten, as the plan requires**, because the portal command's setup names changed from `normal|founders` to the four names and its result now carries `setup` and `flow`. No other existing test was changed or weakened.

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). **Impact:** none on scope; both were needed for the type check to pass.

## Issues Encountered

None beyond the two above.

## For Plan 29-03's Sandbox Sitting

Nothing here was sent to Stripe, so these are still open and are that sitting's to prove:

1. **Does Stripe accept the manage setup with plan change switched off and nothing else?** It is sent as `subscription_update: { enabled: false }`.
2. **Does Stripe let the old "normal" setup be switched off?** Stripe refuses to switch off an account's default portal setup. If the sandbox's `normal` setup is the default, the catalogue run will print Stripe's refusal, and another setup has to be made the default first (a dashboard step, or a small addition to the script).
3. **Is moving the billing date to now allowed under Managed Payments?** If Stripe refuses `renew`, the renewal and failed-card cases need a test clock instead.
4. **Can a bill's charges be read under Managed Payments?** Where Stripe refuses, the tool prints "charges on the last bill: not readable here" and Stripe's own words, which is itself the finding.
5. **Does the cancel link show the one optional question, and does the move-up confirm page show the difference due today?** The parameters are pinned; what Stripe draws from them is not.

## Known Stubs

None.

## User Setup Required

None in this plan. The orchestrator's sandbox commands (the catalogue run and each tool command, which need the test key) belong to plan 29-03.

## Next Phase Readiness

- The app-side plans can choose a setup by name: `manageSetupFor` and `moveUpSetupFor` in `lib/billing/portal-configs.ts` answer for any price's lookup key, and `findPortalSetupId` finds the setup's id among what Stripe holds.
- Plan 29-01's files were not touched.

## Self-Check: PASSED

- All six files exist at the paths above, and both task commits (`9f719720`, `4847e30c`) are on branch `worktree-agent-ab78c9bbd8f92cc2f`.
