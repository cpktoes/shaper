---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 01
subsystem: entitlements
status: complete
tags: [tiers, locks, pricing, entitlements, sign-in, base-ui-dialog, vitest, playwright]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "the tier table (features, limits, tierHas), the one reader (entitlementsFor, toHandoff), the server's resolveEntitlements and its hand-off, the page's useEntitlements(), the founder's See the App As picker and the browser suite's brand stand-in"
  - phase: 26-pro-files-built-on-the-server
    provides: "the go-live switch's interim state, and the rule that off and interim must stay exactly as the live site is"
provides:
  - "TIER_NAMES (FAIR, GOOD, EPIC) and TIER_PRICE_CENTS beside the tier table: the one place a tier's name and a normal price are typed"
  - "lib/entitlements/lock.ts: lockOf (open, today or padlock), lockTierOf (the lowest tier that has a feature) and printNeedsAccount, all pure"
  - "components/locks/: useLock, usePrintNeedsAccount, PadlockInline, PadlockBadge, LockedNote, PlanLockDialog, PrintAccountDialog, and lock-copy.ts with the words for all eleven lock subjects, the visitor's line, the print window and the four refusal lines (lockRefusal)"
  - "signedIn on the server's hand-off and on useEntitlements(): the page can tell a visitor from a signed-in shaper on FAIR"
  - "lib/pricing/: PRICING_ROUTE, priceText, monthOfYearText and PRICING_COPY; app/pricing/page.tsx, a first plain pricing page that is not found unless the new rules are in force"
  - "SignInDialog takes an optional start (sign-in or sign-up) and marks its popup data-sign-in-start"
  - "e2e/helpers/plan.ts: asVisitor and asShaper, the suite's two players once charging has started"
  - "components/locks/locks-source.test.ts: no lock part can import the board's state, a photo, a Server Action or the billing code"
affects: [27-02, 27-03, 27-04, 27-05, 27-06, 27-07, 27-08, 27-09]

actuals:
  tokens: 32700   # chars/4 over the realized diff (about 130,900 characters of added and removed lines in 26 files)
  tasks: 4
  commits: 5      # four task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "A screen asks one hook for one of three answers (open, today, padlock) and keeps today's code untouched in the today branch; the padlock branch is drawn beside it, never in place of it"
    - "A lock window is rendered by whoever opens it, inside that opener's own part of the page (a window inside a window), never once for the whole app"
    - "A tier's name and a price are never typed outside the tier table: words files build them from TIER_NAMES[lockTierOf(feature)] and TIER_PRICE_CENTS through priceText"
    - "Whether a shaper is signed in is read from the server's hand-off (useEntitlements().signedIn), never asked of Clerk in a lock part"
    - "A browser test that needs the new rules plays a plan through e2e/helpers/plan.ts; the suite's switch stays pinned off"

key-files:
  created:
    - lib/entitlements/lock.ts
    - lib/entitlements/lock.test.ts
    - lib/pricing/pricing-route.ts
    - lib/pricing/price-text.ts
    - lib/pricing/price-text.test.ts
    - lib/pricing/pricing-copy.ts
    - components/locks/lock-copy.ts
    - components/locks/lock-copy.test.ts
    - components/locks/locks-source.test.ts
    - components/locks/use-lock.ts
    - components/locks/padlock.tsx
    - components/locks/plan-lock-dialog.tsx
    - components/locks/print-account-dialog.tsx
    - app/pricing/page.tsx
    - e2e/helpers/plan.ts
    - e2e/locks-tracer.spec.ts
  modified:
    - lib/entitlements/tier-table.ts
    - lib/entitlements/tier-table.test.ts
    - lib/entitlements/reader.ts
    - lib/entitlements/reader.test.ts
    - lib/entitlements-server.ts
    - lib/entitlements-server.test.ts
    - lib/entitlements/handoffs.test.ts
    - components/entitlements-provider.tsx
    - components/auth/sign-in-dialog.tsx
    - components/setup/brd-fit-dialog.tsx

key-decisions:
  - "Sign Up opens the same one sign-in card as Sign In, under its own heading (Create a free account): Clerk 7.8.2 has no supported way to open the combined card on its create-account step"
  - "The pricing address answers 404 with the app's not-found screen when the new rules are not in force, and its metadata is an empty object as the plan rules, so the tab then reads the site's own name rather than Page not found"
  - "The print window keeps the dialog's own close button, so a phone has a visible way out besides its two buttons"
  - "A lock window or print window whose reason has gone (the visitor signed in, or the plan now has the feature) is closed for good by the screen that opened it, so it can never reopen on its own"
  - "lockRefusal takes only the four features the server makes a file for (the .brd, STEP, the 3D .dxf, the One Long Sheet), so a screen cannot ask it for a line that does not exist"

patterns-established:
  - "lockOf's three answers: open (the tier has it), today (lacks it and the new rules are not in force: do exactly what the live site does), padlock (lacks it and the new rules are in force). An unreadable record is open, never a padlock"
  - "A padlocked control keeps its place, size and colour, is never disabled or dimmed, takes its spoken name from lockedName and its hover note from lockedNote, and its press opens PlanLockDialog and nothing else"
  - "A print handler asks usePrintNeedsAccount() first, before it starts anything or opens a tab; locks-source.test.ts compares the positions in the source"

requirements-completed: [TIER-01, TIER-03, TIER-04, TIER-06, BILL-01, BILL-07]  # copied from the plan. All but TIER-01 are begun here, not finished: this plan is the tracer (one control, a first pricing page). The other ten locks are plans 27-04 to 27-07 and the full pricing page is 27-03.

coverage:
  - id: D1
    description: "The three tiers are named FAIR, GOOD and EPIC in capitals and their four normal prices sit beside the tier table; the ids free, low and high are unchanged"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "lib/entitlements/tier-table.test.ts, lib/pricing/price-text.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "One lock rule with three answers; with the switch off or at interim no feature is ever a padlock and nobody is asked for an account, for every feature, signed in or out, with no record, a GOOD record or an EPIC record; an unreadable record is never locked"
    requirement: TIER-06
    verification:
      - kind: unit
        ref: "lib/entitlements/lock.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The tracer: a FAIR shaper's .brd preview is free; Open as a Board has a padlock, is not greyed and can be pressed; its window names GOOD and its price; Escape and Not Now close the window alone; See Plans lands on the pricing page; a GOOD shaper has no padlock and opens the board"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t1, t2 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A first pricing page shows the three plans by name with monthly and yearly prices from the table, and is the not-found page (404, no pricing title) with the switch off, at interim and as the live site today"
    requirement: BILL-01
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t1, t3, t4 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Every lock window's words for all eleven lock subjects, the visitor's line, the print window and the four refusal lines sit in one file, with each tier's name and price read from the table and no em dash"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "components/locks/lock-copy.test.ts"
        status: pass
    human_judgment: true
    rationale: "The words are first drafts for the founder to mark up in components/locks/lock-copy.ts; the tests hold their shape, not whether he likes them"
  - id: D6
    description: "No lock part can import the board's state, a photo module, a Server Action or the billing code, and the lock window reaches the pricing page by a link, never a push"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "components/locks/locks-source.test.ts"
        status: pass
    human_judgment: false
  - id: D7
    description: "The server tells the page whether the shaper is signed in, from the session alone; nothing a browser sends can set it; it is true beside unreadable when a signed-in account's record cannot be read"
    requirement: TIER-03
    verification:
      - kind: unit
        ref: "lib/entitlements/reader.test.ts, lib/entitlements-server.test.ts, lib/entitlements/handoffs.test.ts"
        status: pass
    human_judgment: false
  - id: D8
    description: "A visitor, once charging has started, presses Print Overview and gets Printing is free with an account with Sign In and Sign Up; no tab opens and nothing prints; a signed-in FAIR shaper prints as today; with the switch off or at interim a visitor prints as today"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t5, t7, t8, t9 (desktop, iphone)"
        status: pass
      - kind: unit
        ref: "components/locks/locks-source.test.ts (the account check sits before openPrintTab in handlePrint)"
        status: pass
    human_judgment: false
  - id: D9
    description: "A visitor's lock window carries Already have a plan? Sign in; that line and the print window's two buttons each open the one sign-in card inside the window that asked, and Escape closes the card alone"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/locks-tracer.spec.ts t5, t6 (desktop, iphone)"
        status: pass
    human_judgment: true
    rationale: "The suite runs on fake Clerk keys, so the card's own form never loads there. A real sign-in inside each window, and both windows closing themselves once signed in, need the founder's walk in plan 27-09"
---

# Phase 27 Plan 01: The Tracer for the Tier Names, the Lock Rule and the Pricing Page Summary

**The plans get their names (FAIR, GOOD, EPIC) and prices in one place, one rule decides every lock, and one real control (Open as a Board on a .brd preview) carries it from the server to a padlock, a small window and a first pricing page; a visitor is asked for a free account before printing.**

## Performance

- **Duration:** about 1 hour 50 minutes
- **Started:** 2026-12-25T09:55:07Z
- **Completed:** 2026-12-25T11:46:00Z
- **Tasks:** 4 of 4
- **Files changed:** 26 (16 new, 10 edited), every one on the plan's own list

## What each person sees

### The live site today (the plans switched off), and the time before charging starts (interim)

Nothing changes. Open as a Board has no padlock and opens the board as it always has. Print Overview prints as it always has, for a visitor too. No small window appears anywhere. The pricing address answers as a page that is not there (the app's own not-found screen, a 404). This is proven for every feature in the tier table, signed in and signed out, with no plan record, a GOOD record and an EPIC record, and again in a browser on a computer and an iPhone.

### A signed-in shaper on FAIR, once the plans are switched on

- Looking at a .brd file is still free: the whole preview, every drawing and table, Print Overview and Close.
- Open as a Board stays in its place and its colour, with a small padlock in front of its words. It is not greyed out and it can be pressed. A mouse held over it reads "Open as a Board: GOOD".
- Pressing it opens a small window: "Open as a Board comes with GOOD", then "Opens a .brd file as a board you can edit. GOOD is $6 a month or $48 a year." Two buttons: Not Now and See Plans.
- Not Now, or Escape, closes the small window and leaves the preview open under it. No board is opened.
- See Plans goes to the pricing page without reloading the app, so a board on the screen is still there afterwards.
- Print Overview prints as it does today. It has no padlock on any plan.

### A shaper on GOOD or EPIC

No padlock. Open as a Board opens the board, as today.

### A visitor (nobody signed in), once the plans are switched on

- A visitor sees a FAIR shaper's locks. Open as a Board has the padlock and opens the same window, with one more line: "Already have a plan? Sign in". Sign in opens the app's sign-in card inside that window.
- Print Overview opens a small window instead of printing: "Printing is free with an account", "It takes a minute, and your board stays as it is.", and two buttons, Sign In and Sign Up. No browser tab opens and nothing prints.
- Sign In opens the sign-in card under the heading "Sign in to print". Sign Up opens it under "Create a free account".
- Once the visitor is signed in, both windows close on their own. Nothing prints by itself, because a phone blocks a tab that a tap did not open. The shaper presses Print again.

### The pricing page (only once the plans are switched on)

A first plain version: the headline "Design free. Pay when you cut.", one line under it, and the three plans by name: FAIR, Free; GOOD, $6 a month or $48 a year; EPIC, $15 a month or $120 a year. Plan 27-03 builds the full page on top of it.

### Does Sign Up open the card on its create-account side?

No. Sign Up opens the same one card as Sign In, under its own heading, because the sign-in service the app uses (Clerk 7.8.2) has no supported way to open that card straight on its create-account step. The card's first step takes an email either way, and an email with no account carries on into creating one, so "Create a free account" over it reads true.

## Accomplishments

- **The names and prices live once.** `TIER_NAMES` and `TIER_PRICE_CENTS` sit beside the tier table. Every word a shaper reads builds a name or a price from them. Moving a feature to another plan, or changing a price, changes every window with no word retyped.
- **One rule decides every lock.** `lockOf` answers open, today or padlock. "Today" means: do exactly what the live site does now. That third answer is what keeps the live site untouched until the switch is turned on. A plan that cannot be read for a moment locks nothing.
- **The lock parts are ready for the next plans.** The padlock, the hover note, the lock window, the print window and the words for all eleven locks are built once. Plans 27-04 to 27-07 only use them.
- **The page knows a visitor from a signed-in shaper.** The server now says which, worked out from the sign-in itself. Nothing a browser sends can change it.
- **A test keeps the locks away from the board.** No lock part can reach a board's values, a traced photo, a save to the server or the billing code. A lock can only open a small window.

## Task Commits

1. **Task 1 (tracer): the names, the lock rule, Open as a Board's padlock and window, a first pricing page** - `77265a5b` (feat)
2. **Task 2: the words for all eleven locks, and the test that keeps the lock parts away from the board** - `016e1700` (feat)
3. **Task 3: signed in on the server's hand-off, and the rule for asking a visitor for an account before printing** - `2b2acef7` (feat)
4. **Task 4: the print window, the visitor's sign-in line, and the sign-in card inside either window** - `db14bd17` (feat)

After Task 1 its checks were run again from end to end before anything else was built on it: the unit tests and the tracer's browser spec on a computer and an iPhone, all passing.

## Checks run

| Check | Result |
|-------|--------|
| `npx next typegen` | exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 warnings in test files this plan did not touch) |
| The plan's unit files (`lib/entitlements`, `lib/pricing`, `components/locks`, `lib/legal`, the provider's source test, the board-lock scope test, the photo isolation test, `lib/auth`, the print paths test) | 26 files, 1,020 tests, all passing |
| `e2e/locks-tracer.spec.ts` (9 tests) on desktop and iPhone | 18 of 18 passing |
| The plan's browser gate (`locks-tracer`, `brd-fit-preview`, `interim`, desktop and iPhone) | 81 passed, 24 skipped by their own rules, 1 failed: b10 on the iPhone, see below |
| `e2e/locks-tracer.spec.ts`, `e2e/interim.spec.ts`, `e2e/tier-picker.spec.ts` on desktop (Task 3) | 18 passed, 2 skipped by their own rules |
| `npm test`, run once | exit 1: 19,054 passed, 2 skipped, 28 timed out in 16 files this plan did not touch; every one of the 16 files passes when run again, see below |
| `package.json`, `package-lock.json`, `lib/geometry`, both Playwright configs, `e2e/interim.spec.ts`, `e2e/brd-fit-preview.spec.ts`, `e2e/tier-picker.spec.ts` | unchanged |

Nothing in this plan needed the development database or Clerk's development instance, so `vercel env run` was never used.

## Deviations from Plan

### Two gates did not exit 0, and why

**1. The browser gate exits 1 on one test that was already failing before this plan.**
- **Which:** `e2e/brd-fit-preview.spec.ts` b10, on the emulated iPhone only. It measures how long the suggested blanks take to show after a .brd is picked and asks for under 5 seconds; it took 13 to 18 seconds in six runs here, alone and in the full gate. It passes on the desktop.
- **Why it is not this plan's:** `26-IPHONE-TESTS.md` in the Phase 26 folder records the same test failing the same way before this phase began (the blanks showed 12.9 seconds after the pick). This plan changes nothing on the path it measures.
- **What was done:** nothing. It is outside this plan's files. The spec is unedited.

**2. `npm test` exits 1 in a single run, on timeouts.**
- **What happened:** the one full run took 24 minutes with the machine's load near 19. 28 tests in 16 files failed, every one on a time limit: 27 stopped with "Test timed out", and one that asks a fit to finish inside a second took 1.9 seconds. All 16 files are board maths, export, print-sheet and model tests this plan did not touch.
- **Re-run:** all 16 files pass when run again: seven in a smaller run, the other nine one at a time. Example: `lib/geometry/guide-rails.test.ts` took 10.7 seconds and failed in the crowded run, and 2.7 seconds and passed alone.
- **What was done:** nothing in the code. The orchestrator may want one clean `npm test` on a quiet machine before the push.

### Auto-fixed Issues

**3. [Rule 1 - Bug, in this plan's own new test] The tracer's spec raced the app's own move to a design screen on the iPhone**
- **Found during:** Task 1's browser gate
- **Issue:** right after Open as a Board, the spec's move to the pricing address was overtaken by the app's own move to TEMPLATE on the iPhone ("navigation interrupted"). In the same long run the spec also gave a closed window only 5 seconds to leave a busy page.
- **Fix:** the move is made again if it is overtaken, the same recipe plan 26-08 measured and wrote for `brd-fit-preview.spec.ts`; a closed window is given 30 seconds to leave. A window that never closes still fails.
- **Files modified:** `e2e/locks-tracer.spec.ts`
- **Commit:** `77265a5b`

**4. [Rule 2 - Missing critical] A window whose reason has gone could have come back on its own**
- **Found during:** Task 4
- **Issue:** if a visitor signed in with a window open and their plan turned out to include the feature, the window was removed while the preview still remembered it as open. A later change of plan with the same preview open would have reopened it with nobody pressing anything.
- **Fix:** the preview closes each window for good the moment its reason has gone. A source test holds both lines.
- **Files modified:** `components/setup/brd-fit-dialog.tsx`, `components/locks/locks-source.test.ts`
- **Commit:** `db14bd17`

### Choices the plan left open, for the founder to see

**5. The pricing address's tab title when the plans are off.** The page is not found and answers 404 as planned. Its tab then reads the site's own name ("Shaper Assistant — Surfboard Shaping and Design"), while an address that never existed reads "Page not found — Shaper Assistant". The plan rules an empty metadata object, so it was built that way; the test holds that the word Pricing never shows. Making the two read alike is a small change for plan 27-03 if wanted.

**6. The print window has a close button.** The plan names its two buttons, Sign In and Sign Up. The window also keeps the dialog's own ✕ in its corner, because on a phone there is no Escape key and the two buttons both lead further in.

**7. The heading over the sign-in card opened from "Already have a plan? Sign in".** The plan lists no heading for it, so it carries the app's usual one, "Sign in to save your boards". The founder may want its own line there; it would be one new word in `lock-copy.ts`.

**8. The branding lock's window.** Research section R drafted a line for YOUR BRAND but no window title. The window reads "Your Logo comes with EPIC" and "Puts your logo on order forms, in the 3D bay and in the Shop." Both are first drafts like the other ten.

**9. Three small additions to what the plan named.** `LOCK_REFUSAL_FEATURES` (the four files `lockRefusal` has a line for), the `SignInStart` type, and a `data-sign-in-start` marker on the sign-in card's popup so a test can see which way it was opened. Every existing caller of the sign-in card gets the marker and nothing else.

No file outside the plan's `files_modified` list was edited.

## TDD Gate Compliance

Each task's tests were written and seen failing before its code (Task 2: the words' test could not load its imports; Task 3: 28 new cases failed and nothing else; Task 4: 11 new source checks failed). The brief orders one commit per task, so there are no separate `test(...)` commits before the `feat(...)` ones.

## Known Stubs

None. The pricing page is deliberately plain, with real names and prices from the table; plan 27-03 builds the full page.

## Threat Flags

None. Everything built is inside the plan's own threat model: the new open address (`/pricing`), the signed-in answer on the hand-off, and a page-only lock on Open as a Board, which the plan accepts by name (T-27-02) and plan 27-08 lists.

## Issues Encountered

- The emulated iPhone is slow on this suite's development server, as earlier phases recorded. Two of this plan's own tests failed for that reason in the first long run and pass since the fix in deviation 3.
- The full unit run and the browser gate cannot share this machine without timeouts. They were run one after the other.

## Not checked here

- A real sign-in inside either window. The suite runs on fake Clerk keys, so the card's form never loads there. What is proven: the card opens inside the window that asked, under the right heading, and Escape closes it alone. A real sign-in, and both windows closing themselves afterwards, are for the founder's walk in plan 27-09.
- A production build. `npm run build` and `npm run test:e2e:prod` are not this plan's gates; plan 27-03 proves the pricing address on a production build.

## User Setup Required

None. No setting, key or database change.

## Next Phase Readiness

- Plans 27-04 to 27-07 can lock their controls with `useLock`, `usePrintNeedsAccount`, `PadlockInline` or `PadlockBadge`, `LockedNote`, `PlanLockDialog` and `PrintAccountDialog`, and read every word from `components/locks/lock-copy.ts`.
- Plan 27-02's names test will find no tier name or normal price typed in this plan's files outside the tier table.
- Plan 27-03 builds the full pricing page on `app/pricing/page.tsx`, `PRICING_ROUTE`, `priceText` and `PRICING_COPY`.
- The founder's page to mark up for every lock's words: `components/locks/lock-copy.ts`.

## Self-Check: PASSED

- All 16 new files and this summary exist on disk.
- Commits `77265a5b`, `016e1700`, `2b2acef7` and `db14bd17` are in `git log`.
- `git diff --name-status` from the plan's base to its last task commit lists 26 files, the same 26 as the plan's `files_modified`.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*
