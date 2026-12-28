---
phase: quick-261228-gjg
plan: 01
subsystem: payments
tags: [stripe, customer-portal, catalogue-script, billing]

requires:
  - phase: 29
    provides: "the four portal setups and the catalogue script that makes and checks them"
provides:
  - "An old setup that is Stripe's default stays switched on, with only its plan changes turned off"
  - "`--check` can pass in that state, and says in one information line why the old page is still on"
affects: [29-09]

actuals:
  tokens: 6900
  tasks: 2
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Information lines in the read-back are printed apart from the list that decides the exit code"

key-files:
  created: []
  modified:
    - lib/billing/portal-configs.ts
    - lib/billing/portal-configs.test.ts
    - scripts/stripe-catalog.ts

key-decisions:
  - "Followed D-01 to D-05 as written; no new decisions"

requirements-completed:
  - GJG-01-an-old-default-setup-stays-on-with-its-plan-changes-turned-off
  - GJG-02-check-passes-once-that-is-so

coverage:
  - id: D1
    description: "An old setup that is Stripe's default has its plan changes turned off; any other old setup is switched off as before; a second plan has nothing to do"
    requirement: "GJG-01-an-old-default-setup-stays-on-with-its-plan-changes-turned-off"
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts#planPortalSetups: an old setup that is Stripe's default stays on, and only its plan changes are turned off (D-02)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The read-back passes once no plan can be moved from the old default setup, with one information line, and fails until then"
    requirement: "GJG-02-check-passes-once-that-is-so"
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts#retiredSetupNotes: one plain line for an old setup that is rightly still on (D-03)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stripe accepts the one request on the real sandbox account and `--check` then exits 0"
    requirement: "GJG-02-check-passes-once-that-is-so"
    verification: []
    human_judgment: true
    rationale: "Only the founder runs the tool against Stripe; the tests use stand-ins and pin the script's text"

duration: 4min
completed: 2026-12-28
status: complete
---

# Quick 261228-gjg: the Stripe setup tool copes with an old page Stripe won't switch off

**The setup tool now leaves the old Stripe customer page switched on when it is the account's default, takes the plan moves out of it, and its check can then pass.**

## What happens to the old page now

- If the old page is Stripe's default: it stays on, and the tool sends one request that turns off plan changes. Nobody can move a plan from it. A new card and cancelling stay as they were, and nothing else about the page is touched.
- If the old page is not the default: it is switched off, exactly as before.
- Nothing is deleted, and no other page is made the default.
- The check fails while the default old page still lets a plan be changed. Once it does not, the check passes and says why that page is still on.

## The four exact lines

The check, while there is still something to do:

```
to turn off: plan changes in portal setup normal (<its id>), the old setup that stays on because it is Stripe's default
```

The check, once it is done (information only, not a problem):

```
left switched on: portal setup normal (<its id>), Stripe's default setup, which can't be switched off; no plan can be changed in it
```

The run, after making the change:

```
turned off plan changes in portal setup normal (<its id>), which stays on because it is Stripe's default
```

`--describe`:

```
old portal setup normal: switched off wherever it is still switched on, never deleted; where it is Stripe's default it can't be switched off, so its plan changes are turned off instead
```

## Performance

- **Duration:** about 4 minutes
- **Started:** 2026-12-28T19:02:45Z
- **Completed:** 2026-12-28T19:06:29Z
- **Tasks:** 2
- **Files modified:** 3 code files

## Task Commits

1. **Task 1, tests:** `a79a1563` - what should happen to an old Stripe page that can't be switched off
2. **Task 1, the rule:** `f6593cd0` - an old Stripe page that can't be switched off keeps on, with no way to move a plan
3. **Task 2, tests:** `ff79af45` - what the Stripe setup tool should send and say about the old page
4. **Task 2, the script:** `4abe118f` - the Stripe setup tool finishes its run and its check can pass

## Gates

| Gate | Result |
|---|---|
| Task 1 tests before the change | 19 failed, 155 passed (the number the plan predicted) |
| `lib/billing` after Task 1 | 15 files, 1426 passed |
| Task 2 tests before the change | exactly the 3 new ones failed, 174 passed |
| `lib/billing` after Task 2 | 15 files, 1429 passed, `test-checkout.test.ts` untouched |
| Type check | clean, after both tasks |
| Lint | 0 errors; the 3 old warnings in two other files |
| `--describe` | exit 0, prints the new old-page line |

No browser, build, database or push. Stripe was never called; `--describe` was the only form of the script run.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## Threat Flags

None - no new attack surface. The one new request is the one the plan registered (T-gjg-01 to T-gjg-03): it names plan changes alone, and no new line prints anything but a mark and a setup's id.

## Still to come: the founder's one run

After the merge, one run without options in the sandbox:

```
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
```

It should print the "turned off plan changes" line, the three counts, the "left switched on" line and "catalogue as expected", and finish without an error. A second run should say "nothing to change". Until then it is not proven that Stripe accepts the request: the rule is tested on stand-ins only.

## Self-Check: PASSED

The three code files are present with the changes, and commits `a79a1563`, `f6593cd0`, `ff79af45` and `4abe118f` are on this worktree's branch.

---
*Quick task: 261228-gjg*
*Completed: 2026-12-28*
