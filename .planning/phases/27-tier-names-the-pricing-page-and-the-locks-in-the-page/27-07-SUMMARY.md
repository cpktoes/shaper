---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 07
subsystem: entitlements
status: complete
tags: [tiers, locks, your-brand, board-rack, save-box, tier-picker, base-ui-menu, vitest, playwright]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01's lock parts: useLock, lockTierOf, PadlockInline, PadlockBadge, LockedNote, PlanLockDialog, lock-copy.ts, TIER_NAMES, signedIn on useEntitlements(), and e2e/helpers/plan.ts"
  - phase: 25-one-tier-table-behind-every-check
    provides: "the server's own refusals for private boards and branding, the brand hand-off, and the founder's See the App As picker"
provides:
  - "YOUR BRAND's padlock branch: a line naming the plan that has a logo, and a padlocked Add Your Logo that opens the lock window inside App Default Settings"
  - "YOUR_BRAND_COPY.locked.comesWith(tierName) and .addLogo; marker data-brand-add-logo"
  - "The founder's picker reads its three tier labels from TIER_NAMES"
  - "rackShopRowOf's new answer locked-private and its optional privateLocked; the rack's padlocked Make Private row (data-rack-make-private) and its lock window beside the rack"
  - "SHOP_COPY.rack.makePrivate, SHOP_COPY.saveBox.leadComesWith, leadFromRack and leadPlain, and saveBoxLead, the pure rule that picks the save box's line"
  - "e2e/locks-account.spec.ts: YOUR BRAND and the rack's menu walked as a visitor and on each plan"
affects: [27-08, 27-09, 28]

actuals:
  tokens: 11100   # chars/4 over the realized diff (about 44,300 characters of added and removed lines in 17 files)
  tasks: 3
  commits: 4      # three task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "A row in a menu only sets one piece of state; its lock window is mounted beside the rack, outside every menu, and a source test holds that"
    - "Where charging is on and the record could not be read, a place that speaks about a plan says only what is true for everyone and names no plan"
    - "Words a browser test cannot reach are picked by a pure function in the copy file and held word for word by a unit test"

key-files:
  created:
    - components/tier-picker-labels.test.ts
    - components/setup/rack-lock-source.test.ts
    - lib/shop/save-box-lead.test.ts
    - e2e/locks-account.spec.ts
  modified:
    - components/brand/your-brand.tsx
    - components/brand/your-brand-copy.ts
    - components/brand/your-brand-copy.test.ts
    - components/tier-picker.tsx
    - components/setup/rack-config.ts
    - components/setup/rack-config.test.ts
    - components/setup/rack-card-menu.tsx
    - components/setup/rack-caption.tsx
    - components/setup/board-rack.tsx
    - components/setup/board-name-prompt.tsx
    - components/setup/board-name-prompt.test.ts
    - lib/shop/shop-copy.ts
    - e2e/tier-picker.spec.ts

key-decisions:
  - "YOUR BRAND's own hand-off decides first: an open brand is never drawn with a padlock beside it, even if the two answers ever disagreed"
  - "The rack holds still while the lock window is open, as it does under its other dialogs"
  - "Both lock windows are closed for good when their reason goes (the plan now has the feature), the same rule 27-01 set"

patterns-established:
  - "The paid padlock in a menu row is PadlockBadge in the row's flow at its right end, so it never reads as the board lock's muted padlock"

requirements-completed: [TIER-01, TIER-04, TIER-05, BILL-07]  # copied from the plan. The requirements span the whole phase: this plan finishes the branding, private-boards, save-box and picker parts of them.

coverage:
  - id: D1
    description: "With charging on, a visitor, a FAIR and a GOOD shaper read in YOUR BRAND that a logo comes with EPIC, with one padlocked Add Your Logo button that opens the lock window; Escape closes it alone; an EPIC shaper has the form"
    requirement: TIER-05
    verification:
      - kind: e2e
        ref: "e2e/locks-account.spec.ts a1, a2 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "components/brand/your-brand-copy.test.ts"
        status: pass
    human_judgment: true
    rationale: "The line and the button's words are first drafts for the founder to mark up in components/brand/your-brand-copy.ts"
  - id: D2
    description: "An EPIC plan that ends mid-visit turns YOUR BRAND into the line and the padlocked button, with nothing of the kept brand shown"
    requirement: TIER-05
    verification:
      - kind: e2e
        ref: "e2e/locks-account.spec.ts a2 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The founder's See the App As row reads FAIR, GOOD and EPIC from the tier table; its six values, order and cookie are unchanged"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "components/tier-picker-labels.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/tier-picker.spec.ts (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A signed-in FAIR shaper's public board offers a padlocked Make Private; it opens the window naming GOOD beside the rack, sends nothing to the server and leaves the board public; a visitor and the live site have no such row; a GOOD shaper keeps the tick"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-account.spec.ts a4, a5, a6 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "components/setup/rack-config.test.ts, components/setup/rack-lock-source.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "The save box's line reads by plan once charging has started, and is the live site's word for word until then"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "lib/shop/save-box-lead.test.ts, components/setup/board-name-prompt.test.ts"
        status: pass
    human_judgment: true
    rationale: "The browser suite has no signed-in account and cannot open the save box. The founder reads the line on each plan on the walk in plan 27-09"
  - id: D6
    description: "A shaper whose record could not be read is told nothing about plans in any of the three places"
    requirement: TIER-04
    verification:
      - kind: unit
        ref: "lib/shop/save-box-lead.test.ts, components/setup/rack-config.test.ts, lib/entitlements/lock.test.ts"
        status: pass
    human_judgment: true
    rationale: "The state cannot be played in the browser. For YOUR BRAND the order of the four answers is read in the source, not exercised by a test"
  - id: D7
    description: "With the switch off or at interim, YOUR BRAND, the rack's menu and the save box are exactly as on the live site"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-account.spec.ts a3, a6; e2e/brand-settings.spec.ts; e2e/shop-make-public.spec.ts; e2e/interim.spec.ts; npm run test:e2e:prod"
        status: pass
    human_judgment: false

duration: 1h 47min
completed: 2026-12-25
---

# Phase 27 Plan 07: YOUR BRAND's Lock, the Rack's Make Private, the Save Box and the Picker's Names Summary

**Once charging has started, the three places that speak about a shaper's own account (YOUR BRAND, a board's menu on the Board Rack and the save box) each say which plan a feature comes with, and the founder's picker reads FAIR, GOOD and EPIC. The live site does not change.**

## Performance

- **Duration:** 1 hour 47 minutes, much of it waiting on a machine shared with two other executors
- **Started:** 2026-12-25T17:26:53Z
- **Completed:** 2026-12-25T19:13:18Z
- **Tasks:** 3 of 3
- **Files changed:** 17 (4 new, 13 edited), every one on the plan's own list

## What each person sees

### The live site today (the plans switched off), and the time before charging starts (interim)

Nothing changes. YOUR BRAND reads its one line, with no button. The rack's menu has the rows it always had. The save box says "Private boards are a premium feature", as the founder ruled.

### A visitor, once the plans are switched on

- YOUR BRAND, in App Default Settings, reads "Your logo on order forms, in the 3D bay and in the Shop comes with EPIC." Under it is one button with a padlock, Add Your Logo. It opens the small lock window inside the settings, with the "Already have a plan? Sign in" line. Escape closes that window alone.
- No Make Private row: a visitor has no saved boards.

### A signed-in shaper on FAIR

- YOUR BRAND is the same as for a visitor, without the sign-in line.
- A public board's menu on the Board Rack has a new row, Make Private, with the padlock in its accent circle at the right. Choosing it closes the menu and opens the window "Private boards come with GOOD". Nothing is saved and the board stays public.
- A private board keeps today's one-way "Make public…".
- The save box reads "Saved boards join the Community Board Shop. Private boards come with GOOD."

### A shaper on GOOD

- YOUR BRAND still says a logo comes with EPIC.
- The rack's menu has today's tick, both ways, and no padlock.
- The save box reads "Saved boards join the Community Board Shop. You can make one private from your rack."

### A shaper on EPIC

The brand form, the tick, and no line in the save box. If the plan ends while the page is open, YOUR BRAND turns to the line and the padlocked button. The kept logo is neither shown nor deleted.

### A shaper whose plan could not be read for a moment

No plan is named anywhere. YOUR BRAND says the brand couldn't be loaded. The rack's menu is today's, with no padlock. The save box says only that saved boards join the Shop.

### The founder's own picker

See the App As reads FAIR, GOOD and EPIC. Its six choices, their order and what they do are the same.

## Task Commits

1. **Task 1: YOUR BRAND's lock and the picker's names** - `7a766dbc` (feat)
2. **Task 2: the padlocked Make Private on the Board Rack** - `0a6fd9be` (feat)
3. **Task 3: the save box's line by plan** - `208b46e4` (feat)

## Checks run

| Check | Result |
|-------|--------|
| `npx next typegen`, `npx tsc --noEmit`, `npm run lint` | exit 0 each (lint: 3 warnings in test files this plan did not touch) |
| `components/brand`, `components/setup`, `lib/shop`, `components/locks`, `lib/entitlements`, `lib/pricing`, the picker's labels test and the provider's source test | 48 files, 1,497 tests, all passing |
| Every `*-source.test.ts` in the repo | 15 files, 411 tests, all passing |
| Task 1's browser gate (`locks-account`, `tier-picker`, `brand-settings` on desktop, iPhone and Android) | 97 passed, 17 skipped by their own rules |
| `npm run test:e2e:prod`, on Task 1's code | 78 passed, 9 skipped by their own rules |
| Task 2's browser gate (`locks-account`, `tier-picker`, `shop-make-public` on desktop and iPhone) | exit 1: 47 passed, 3 ran out of time; all 3 pass on a re-run, see below |
| Closing run (`interim`, `locks-account`, `tier-picker` on desktop, iPhone and Android) | 56 passed, 19 skipped by their own rules |
| `e2e/interim.spec.ts`, `e2e/prod`, `e2e/brand-settings.spec.ts`, `e2e/shop-make-public.spec.ts`, both Playwright configs, `package.json`, the lockfile, `lib/geometry`, every Server Action file | unchanged |

**Not run: the whole `npm test`.** The plan asks for it once. The orchestrator ruled it out while three executors share the machine, and runs it on the merged branch.

**The production-build suite ran on Task 1's code only**, as the plan orders. Tasks 2 and 3 are not covered by it.

## Deviations from Plan

### One gate did not exit 0 in a single run

**1. Task 2's browser gate failed on three time limits.**
- **Which:** `shop-make-public.spec.ts` mp1 and mp2 on the iPhone, and `tier-picker.spec.ts` tp2b on the desktop. The machine's load was between 150 and 390 on 8 cores.
- **What was done:** tp2b was re-run alone and passed. `shop-make-public` was re-run on the iPhone: mp1, mp2 and also mp6 went over that spec's 30 seconds per test. Run again with a longer limit given on the command line (`--timeout=240000`), all 7 pass. The spec is unedited.
- **What it means:** the behaviour is proven; the 30-second limit was not met on this machine today. A quiet run would settle it.

### Auto-fixed Issues

**2. [Rule 1 - Bug, in this plan's own new test] The first test of a cold run opened the settings before the page was ready**
- **Found during:** Task 1's first browser run (the iPhone, first test)
- **Fix:** `locks-account.spec.ts` waits for the top bar to be live before it opens App Default Settings, the recipe `tier-picker.spec.ts` tp8 already uses.
- **Commit:** `7a766dbc`

### Small differences from the plan's wording

**3. The suite's server was started by hand for Task 2.** Playwright gives its server 120 seconds to answer, and twice the overloaded machine did not manage it. A scratch script started the same command with the same settings from `playwright.config.ts`, and the suite reused it. The script is not in the repo and the server is stopped.

**4. The rack holds still while the lock window is open.** The plan did not name this. The rack already does it under every other dialog.

**5. `board-name-prompt.tsx` has two import lines from the Shop's words file.** An existing test holds the first one word for word, so `saveBoxLead` has its own line.

No file outside the plan's `files_modified` list was edited, and 27-01's lock parts are untouched.

## For the founder

- **The one-way Make public box, when a plan could not be read.** A shaper with private boards whose record is unreadable for a moment gets the menu of a shaper without them. If they choose "Make public…", the box says the board "can't be made private again — only deleted". For that shaper it may not be true. The wording is today's and was left alone, as the plan says. Worth a ruling before charging starts.
- **Three first drafts to mark up:** YOUR BRAND's line and its button (`components/brand/your-brand-copy.ts`), and the save box's new lines (`lib/shop/shop-copy.ts`).
- **The lock window over App Default Settings has no dimming behind it.** On a phone it sits on the white settings with only a thin edge around it. It is readable, and it is how 27-01 built every lock window inside another window. Worth a look on the walk.

## TDD Gate Compliance

Tasks 2 and 3 were written tests first and seen failing (7 failing tests each) before their code. The brief orders one commit per task, so there are no separate `test(...)` commits.

## Known Stubs

None.

## Threat Flags

None - no new attack surface. The Make Private row and YOUR BRAND's button are in the plan's own threat model (T-27-27 to T-27-30). No Server Action, address, stored key or package was added.

## Issues Encountered

- The machine was heavily overloaded for most of Task 2, with swap nearly full.

## Not checked here

- The save box in a browser, on any plan. It opens only for a real signed-in shaper. It is on the founder's walk in plan 27-09.
- The unreadable record in a browser. No stand-in plays it. The save box and the rack hold it by unit tests; YOUR BRAND's line for it is held only by the order in its source.
- Plan 27-02's new names test runs only once the branches are merged. A search of this plan's nine app files for typed plan names and prices finds none.

## User Setup Required

None. No setting, key or database change.

## Next Phase Readiness

- Plan 27-08 can list YOUR BRAND, the rack's Make Private and the save box among the places a lock is drawn. The server's own refusals for both features are Phase 25's, unchanged.
- Plan 27-09's walk needs the save box read on each plan, signed in.

## Self-Check: PASSED

- The four new files and this summary exist on disk.
- Commits `7a766dbc`, `0a6fd9be` and `208b46e4` are in `git log`.
- `git diff --name-status` from the plan's base lists 17 files, the same 17 as the plan's `files_modified`.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*
