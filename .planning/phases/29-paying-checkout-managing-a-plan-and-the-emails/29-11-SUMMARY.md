---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 11
subsystem: payments
tags: [stripe, checkout, billing, stand-in, playwright, server-actions, broadcastchannel, vitest]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-01: the agreement window, startCheckout and refreshMyPlan, the return note, safeReturnPath and the words; plan 29-04 (merged in here as 6ef3867a): the founder's note and the new record types"
  - phase: 27-turn-on-pro
    provides: "the pricing page, the tier view and asShaper, which is how the signed-out browser tests play a signed-in shaper"
provides:
  - "A stand-in for Stripe for the browser tests: one cookie picks what Stripe would say (none, good-month, good-year, epic-month, cancelling, card-failed, no-key), and /test-stripe stands where Stripe's payment page would be"
  - "e2e/helpers/billing.ts: billingStandIn, standInNowHolds (what paying does, played), builtOnce, and the stand-in page's two ways out"
  - "myPlanStamp(): a short text of the caller's own plan and when it could change, read from their own record"
  - "lib/billing/plan-return-rules.ts: which page is remembered, the stamp, when a tab may ask again, when a page is redrawn"
  - "A limit on reading a plan back from Stripe: 30 times in ten minutes for each account"
  - "The words-changed answer now carries the server's own words and their version"
affects: ["29-05 and 29-06 (Your plan, cancel, move up or down: walk them through billingStandIn's choices)", "29-07 account deletion", "29-09 the sitting with real Stripe", "29-12", "phase 30 founders"]

# Actuals (#2632): chars/4 over the realized diff (135,513 characters of added and removed lines across 16 files; the merge of 29-04 is not counted)
actuals:
  tokens: 33878
  tasks: 2
  commits: 4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A Server Action hands a caller with no session to its own stand-in function, which answers sign-in unless the browser tests' stand-in is in play; a signed-in caller never reaches it"
    - "A stand-in is a set of facts under the record's own names, and the reader's own rule (paidStanding) decides what they are worth"
    - "A page that leaves for another site writes down what its window did in the tab's own memory, and the next page reads it: a locator cannot be asked while a page is on its way out"
    - "A browser walk that moves between pages by a plain link asks the dev server for each page once first (builtOnce)"

key-files:
  created:
    - lib/billing/billing-stand-in.ts
    - lib/billing/billing-stand-in.test.ts
    - lib/billing-stand-in-server.ts
    - lib/billing/plan-return-rules.ts
    - lib/billing/plan-return-rules.test.ts
    - app/test-stripe/page.tsx
    - e2e/helpers/billing.ts
    - e2e/billing.spec.ts
    - e2e/prod/billing-stand-in.spec.ts
  modified:
    - app/actions/billing.ts
    - components/billing/agreement-window.tsx
    - components/billing/plan-return.tsx
    - components/pricing/plan-button.tsx
    - lib/billing/billing-copy.ts
    - playwright.config.ts
    - e2e/pricing.spec.ts

key-decisions:
  - "The stand-in answers only the browser tests' pretend shaper: not in a production build, only with the tests' flag, never for anyone signed in, never for a plain visitor, and only with its cookie"
  - "The stand-in builds none of the real road's parts (no Stripe client, no record store, no founder's note), so plan 29-04's new types never reach it and it can never send the founder a note"
  - "When the terms changed while the page was open, the server sends its own words back and the window shows them unticked, in place of asking the shaper to reload"
  - "Reading a plan back from Stripe is limited to 30 times in ten minutes for each account; past that the account's own record answers, and never with no plan"
  - "A tab's first quiet check is held against the plan the page was drawn for, so a plan bought on a phone shows on a computer tab the first time that tab comes to the front"
  - "The page to come back to is kept in the tab's memory for the visit and only ever sent to the server, which matches it against its own list"
  - "The Choose button reads the page again itself when the sign-in card reports a session, because the sign-in card may be asked to do that only by the two lock windows"

patterns-established:
  - "billingStandIn(page, choice) after asShaper is how every later screen in this phase is walked; standInNowHolds sets Stripe's answer and the app's own record together"
  - "frontOnlyWhenTold and heardAtTheFront for any test of a tab that comes to the front"

requirements-completed: [BILL-02, BILL-03, BILL-08]

coverage:
  - id: D1
    description: "A free shaper chooses a paid plan: the window in its own words, the button dimmed until the tick, one press only, the payment page, then home with the note and a clean address"
    requirement: BILL-02
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts b1 on desktop, iphone and android; e2e/pricing.spec.ts p4 on desktop"
        status: pass
    human_judgment: false
  - id: D2
    description: "The button stays dimmed from the press until the browser has left, and a second press starts nothing"
    requirement: BILL-02
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts b1 (two presses, one call to the server; the page's own record of the window on the way out)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Terms that changed while the page was open are shown again in the server's words with the box unticked, and a second yes goes on"
    requirement: BILL-02
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts b4 on all three"
        status: pass
    human_judgment: false
  - id: D4
    description: "Backing out shows no note; a server where payment is not open says so; with the plans switched off there is no plans page, no window and no note"
    requirement: BILL-02
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts b2, b3, b5, b6 on all three"
        status: pass
    human_judgment: false
  - id: D5
    description: "The stand-in for Stripe is dead in a real build, answers nobody who is signed in, and can reach neither Stripe, the database nor the founder's notes"
    requirement: BILL-02
    verification:
      - kind: unit
        ref: "lib/billing/billing-stand-in.test.ts (82 tests)"
        status: pass
      - kind: e2e
        ref: "e2e/prod/billing-stand-in.spec.ts, written and not run here: it needs a production build, which the orchestrator runs after the merge"
        status: not-run
    human_judgment: false
  - id: D6
    description: "A shaper who goes to pay from a design screen comes back to that screen with the board as they left it, unsaved work included"
    requirement: BILL-03
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts r1 and r2 on all three (a RAILS slider moved, the purchase or the back-out, the slider where it was)"
        status: pass
      - kind: unit
        ref: "lib/billing/plan-return-rules.test.ts (which page is remembered; the remembered page is only ever sent to the server)"
        status: pass
    human_judgment: false
  - id: D7
    description: "A visitor who presses Choose signs in and the same plan's window opens by itself, once"
    requirement: BILL-02
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts r7 on all three, with the sign-in itself played by the tests' pretend shaper"
        status: pass
    human_judgment: true
    rationale: "The browser tests cannot sign in through Clerk. What they prove is everything after the page learns of a sign-in. The moment Clerk's own card reports a session is the founder's to walk once on a preview."
  - id: D8
    description: "Another tab of the same browser draws itself for the new plan after a purchase, with no reload"
    requirement: BILL-08
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts r3 on all three"
        status: pass
    human_judgment: false
  - id: D9
    description: "A tab that comes to the front asks what plan the shaper holds, no more than once in thirty seconds, and draws the page again on a change; a visitor and the switched-off site never ask"
    requirement: BILL-08
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts r4, r5, r6 on all three"
        status: pass
      - kind: unit
        ref: "lib/billing/plan-return-rules.test.ts (the stamp, the thirty seconds, when a page is redrawn; myPlanStamp reads the caller's own record and writes nothing)"
        status: pass
    human_judgment: false
  - id: D10
    description: "The window fits a 360-dot phone with a finger-sized tick row and buttons, in a light and a dark theme"
    requirement: BILL-02
    verification:
      - kind: e2e
        ref: "e2e/billing.spec.ts b7 on all three; 16 pictures saved"
        status: pass
    human_judgment: true
    rationale: "The measurements pass. Whether the window looks right is the founder's look at the pictures."

# Metrics
duration: about 1 h 50 min of work, over 3 h 36 min on the clock (a network drop stopped the run for about 1 h 45 min)
completed: 2026-12-28
---

# Phase 29 Plan 11: The Purchase Made Whole Summary

**A purchase can now be walked from start to finish in a browser on a computer and both phones, with a stand-in where Stripe's page would be; a visitor signs in and carries on; a shaper comes back to the very screen they left with their board as it was; and other tabs and devices catch up by themselves.**

## Five things to read first

1. **One older test is red because of this plan, and it is not edited here.** `lib/db/ownership.test.ts`, the case "app/actions/billing.ts exports exactly the expected actions and no others, and each awaits auth() before anything else". It pins two things the plan itself changes. See "For the orchestrator" for the two lines and the words that would make it true again. The plan's own acceptance line said this file would "pass unedited"; it cannot, and the file was plan 29-04's to own.
2. **Plan 29-04 is merged into this branch** (`6ef3867a`, merge commit `201692cd`), as the coordinator asked. The stand-in needed no change to follow it: it builds none of the real road's parts, so the new record types and the founder's note never reach it. A test now holds that.
3. **Nothing here has met Stripe.** No Stripe call, no key, no database command and no env file was touched. No package was added.
4. **Three files were touched that the plan did not list.** One sentence in `lib/billing/billing-copy.ts`, and one new pure file with its test, `lib/billing/plan-return-rules.ts`. See "Deviations".
5. **The production-build proof is written and not run.** `e2e/prod/billing-stand-in.spec.ts` needs a production build, which a worktree cannot make. It is the orchestrator's to run after the merge.

## Performance

- **Duration:** about 1 h 50 min of work, over 3 h 36 min on the clock
- **Started:** 2026-12-28T17:56Z
- **Completed:** 2026-12-28T21:32Z
- **Tasks:** 2
- **Files:** 16 (9 new, 7 changed)

## What a shaper sees

- **Choose, signed out.** The sign-in card opens. Once they are signed in, the agreement window for the plan they pressed opens by itself, paid the way they chose (by the month or the year), with nothing ticked for them. It happens once. If they close the sign-in card without signing in, nothing is chosen for them later.
- **The window's button.** Dimmed until the box is ticked, and dimmed again from the press until the browser has left for the payment page. A second press does nothing.
- **Terms that changed.** If the terms changed while the page sat open, the window now shows the new ones with the box unticked and says: "These terms have changed since this page was opened. Read them again, then tick the box to go on." Before, it told them to reload the page.
- **Back where they were.** A shaper who went to the plans page from RAILS (or any design screen, the Shop or the home page) lands back on that same screen after paying, with their board exactly as they left it and a line saying which plan they are on. Backing out of the payment page lands them there too, with no line. From the plans page alone they land on the home page.
- **Other tabs.** A second tab of the same browser draws itself for the new plan a moment after the purchase. Nobody has to reload.
- **Other devices.** A tab that comes to the front checks, quietly and no more than once in thirty seconds, whether the plan has changed, and draws the page again if it has. A plan bought on a phone shows on the computer that way.

## What was built

- **The stand-in for Stripe** (`lib/billing/billing-stand-in.ts`, `lib/billing-stand-in-server.ts`, `app/test-stripe/page.tsx`). The browser tests run signed out with no Stripe key and must never send Stripe a request. One cookie now picks what Stripe would say about the tests' pretend shaper: no plan, a plan by the month, by the year, the higher plan, one cancelled, one whose card failed, or a server where payment is not open. Each choice is a small set of facts under the record's own names, and the reader's own rule decides what they are worth. A press on Continue to Payment is checked as a real one is (the plan, the tick, the words, the site, the page) and lands on a plain page with two ways out, Paid and Back.
- **Where it is allowed.** Only outside a production build, only with the tests' flag set to exactly 1 (set in `playwright.config.ts` and nowhere else), only for a caller with no session, only when the server already counts that caller as the tests' pretend shaper, and only with the cookie. It charges nothing, stores nothing, and cannot reach Stripe, the database or the founder's notes.
- **Reading a plan back is limited.** `refreshMyPlan` asks Stripe every time it is called and had no limit. It now allows 30 reads in ten minutes for each account. A shaper coming back from paying uses five at most. Past the limit the answer comes from the account's own record: the plan it holds, or "try again", and never "no plan".
- **`myPlanStamp()`**. Answers one short text: the plan in force, the moment a paid plan stops counting, and the end of a gift. It finds out who is asking first, takes nothing from the browser, reads that account's own record, asks nothing of Stripe and writes nothing.
- **The return note's three quiet jobs** (`components/billing/plan-return.tsx`): remember the page being worked on, tell this browser's other tabs when a plan is found, and check when a tab comes to the front.
- **The walk** (`e2e/billing.spec.ts`, 14 tests on each of a computer, an iPhone and an Android phone), and the pricing walk's p4 finished with the press on to payment.

## Task Commits

1. **Task 1: Stripe stood in for, and the purchase walked** - `d98069ae` feat(29-11): the purchase can be walked in a browser, with a stand-in where Stripe's page would be
2. **Task 2: sign in then carry on, back where they were, other tabs and devices** - `523ba4bf` feat(29-11): sign in then carry on, back to the page they left with their work, and other tabs and devices catch up
3. **The merge the coordinator asked for** - `201692cd` merge: 29-04 into 29-11, so the stand-in for Stripe follows the new billing types
4. **After the merge** - `ad360d25` test(29-11): the walk on the merged tree: steadier front-of-tab checks, and the stand-in can never send the founder a note

## Checks Run

Every check below was run on the final tree, with plan 29-04 merged in.

| Check | Result |
| --- | --- |
| `npx vitest run lib/billing lib/pricing lib/entitlements lib/db/ownership.test.ts --maxWorkers=2` (the plan's own verification) | 37 files, 2,716 passed, 2 failed. Both failures are the two named below |
| `npx vitest run --maxWorkers=2` (every unit test, once) | 433 files, 21,485 passed, 2 skipped, 2 failed. The same two, and nothing else. The 2 skipped were skipped before this plan |
| Red test 1, counted apart | `lib/entitlements/move-script-source.test.ts`, "the account record has exactly the six columns". Red in the base, belongs to plan 29-07, not touched |
| Red test 2, counted apart | `lib/db/ownership.test.ts`, the billing actions case. Red because of this plan, not edited. See "For the orchestrator" |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, 3 warnings, all in files this plan did not touch |
| `e2e/billing.spec.ts` + `e2e/pricing.spec.ts`, desktop, port 3292, webpack, one worker | 28 passed, 2 skipped (the two pricing tests that only run on a phone or for pictures), exit 0 |
| `e2e/billing.spec.ts`, iphone, its own call | 14 passed, exit 0 |
| `e2e/billing.spec.ts`, android, its own call | 14 passed, exit 0 |
| `e2e/prod/billing-stand-in.spec.ts` | **not run**: it needs a production build. The orchestrator's, after the merge |
| `lib/billing/stripe-isolation.test.ts`, `lib/entitlements/server-trust.test.ts`, `lib/billing/purchase-path.test.ts`, `components/pricing/pricing-source.test.ts`, `components/locks/locks-source.test.ts`, `lib/db/board-limits-source.test.ts`, `lib/entitlements/names-source.test.ts` | pass, unedited by this plan |
| `package.json` and `package-lock.json` | unchanged |

New unit tests: 82 in `lib/billing/billing-stand-in.test.ts` and 32 in `lib/billing/plan-return-rules.test.ts`. The stand-in's tests were run and seen to fail before its code existed. The return rules' tests were written first but first run together with the code.

**Browser runs that failed on the way, and why.** Said in full so nothing is hidden behind the last green run:

- *iPhone, first run:* b1 and b2 failed. The dev server builds a page the first time it is asked for, and while it builds, the page being left loads itself again; on the iPhone that drops the move under way. A probe showed the pricing page reloading itself 650 ms after the press. A production build has no live reload. The walks now ask the dev server for each page once before moving between them (`builtOnce`). Nothing in the app was changed for this.
- *Desktop, r5, once:* the tab's first telling that it had come to the front was lost. A page only starts listening a moment after it is drawn. The checks now tell the page again until it has heard; the page still asks the server only once, which the walk counts.
- *Desktop, one whole run:* three tests timed out in a run that took 1.8 hours, during the network drop. Run again afterwards: 28 passed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A limit on reading a plan back from Stripe**
- **Found during:** Task 1, from the coordinator's ruling in the brief
- **Issue:** `refreshMyPlan` reads Stripe on every call and had no limit.
- **Fix:** 30 reads in ten minutes for each account, counted with the repo's own sliding window. Past it, the account's own record answers.
- **Files modified:** app/actions/billing.ts, lib/billing/billing-stand-in.test.ts
- **Commit:** d98069ae

**2. [Rule 1 - Bug] The "terms changed" sentence told the shaper to reload**
- **Found during:** Task 1
- **Issue:** The plan has the window show the new words unticked. The sentence still said "Reload the page and choose your plan again."
- **Fix:** One sentence changed in `lib/billing/billing-copy.ts`, a file the plan did not list. Its own test did not pin it.
- **Commit:** d98069ae

**3. [Rule 3 - Blocking] `refreshOnSignIn` could not be handed to the sign-in card**
- **Found during:** Task 2
- **Issue:** The plan says the visitor's Choose opens the sign-in card with `refreshOnSignIn`. `components/locks/locks-source.test.ts` allows only the two lock windows to hand the card that.
- **Fix:** The Choose button reads the page again itself the moment the sign-in card reports a session. The test is untouched and passes.
- **Files modified:** components/pricing/plan-button.tsx
- **Commit:** 523ba4bf

**4. [Rule 2 - Missing critical] A new pure file for the return rules**
- **Found during:** Task 2
- **Issue:** Which page is remembered, the stamp, and when a tab may ask again are rules, and the plan gave them no home outside a screen.
- **Fix:** `lib/billing/plan-return-rules.ts` and its test, two files the plan did not list. No formula sits in a component.
- **Commit:** 523ba4bf

**5. [Rule 1 - Bug] A tab's first quiet check would have missed the commonest case**
- **Found during:** Task 2
- **Issue:** As written, a tab "refreshes when the stamp differs from the last one seen". A tab opened before a purchase on another device has seen none, so its first check would only have recorded the answer, and the new plan would not have shown.
- **Fix:** The first answer is held against the plan the page was drawn for; every later one against the answer before it.
- **Files modified:** lib/billing/plan-return-rules.ts, components/billing/plan-return.tsx
- **Commit:** 523ba4bf

### Other differences

- **The stand-in also needs the tests' signed-in shaper.** `billingStandInForRequest()` answers nothing for a plain visitor. A later plan's test calls `asShaper` (or `asUnreadable`) before `billingStandIn`.
- **"Unlocked" in the tests is two cookies.** On the live site paying is one event: Stripe's message is written to the account. In the tests Stripe's answer and the app's own record are two cookies, so `standInNowHolds` sets both. The tests do not prove that a real purchase updates the record; plan 29-04's unit tests and plan 29-09's sitting do.
- **The plan's stand-in page is not remembered as a page to come back to**, so the tests behave as the live site does, where Stripe's page is on another site.
- **A computer-sized picture of the window** was added to the phone ones.
- **`.planning/WINDOWS.md` was not written to.** Two entries belong there and are the orchestrator's to add: the production-build proof not yet run, and the red ownership case.

## For the orchestrator

**The red case in `lib/db/ownership.test.ts`** (line numbers as of this branch, with 29-04 merged):

- **Line 224** pins the list of actions as exactly `["refreshMyPlan", "startCheckout"]`. This plan adds a third, as the plan itself asks. It would read:
  `expect(fns.map((fn) => fn.name).sort()).toEqual(["myPlanStamp", "refreshMyPlan", "startCheckout"]);`
- **Line 233** pins the line after `await auth()` as `if (!userId) return { kind: "sign-in" };`. Each action now hands a caller with no session to its stand-in function instead. It would read:
  `expect(fn.body.slice(authIndex, authIndex + 120), fn.name).toMatch(/await auth\(\);\s*if \(!userId\) return standIn\w+\([^;]*\);/);`
- One more line would complete it: `expect(fns.find((fn) => fn.name === "myPlanStamp")!.params.trim()).toBe("");`

What that loosened line would no longer hold is held in `lib/billing/billing-stand-in.test.ts`: every stand-in function begins by asking whether the stand-in is in play and answers `{ kind: "sign-in" }` when it is not; the real road never names the stand-in again; and the server's glue answers nothing for a signed-in caller.

**To run after the merge:** `npm run test:e2e:prod` (or its one file, `e2e/prod/billing-stand-in.spec.ts`).

**Pictures for the founder's look**, 16 of them, light (daylight) and dark (slate), unticked and ticked, on the iPhone, the Android phone, a 360-dot phone window on the computer's browser, and a computer window: `/private/tmp/claude-501/s/331965065238/scratchpad/29-11-look/`. That folder is cleared by a reboot. `LOOK_SHOTS=<folder>` on `e2e/billing.spec.ts -g "b7"` makes them again.

## Known limits

- **The limit on reading Stripe is kept in one server copy's memory**, as the Contact form's is. Vercel runs several copies, so the true ceiling is 30 for each copy. It holds a script back; it is not an exact count.
- **The quiet check reads the database once each time a tab comes to the front**, at most every thirty seconds for each tab, and only for a signed-in shaper with the plans live.
- **A change that keeps the same plan** (a cancellation made on another device) is not seen by a tab's first check, only by its later ones. Nothing a page draws today depends on it. Your plan's own page (a later plan) should read its dates fresh.
- **A tab told by another tab reads its page again whatever the message says.** The message carries nothing, and each tab asks the server for itself.

## Known Stubs

None. `/test-stripe` is a test-only page by design, and is not found in a production build.

## Threat Flags

None beyond the plan's own register. T-29-09, T-29-47, T-29-48 and T-29-SC are each held by a test named above. The new address `/test-stripe` and the new action `myPlanStamp` are both in the plan.

## Words to settle

One sentence is new and is the founder's to mark up: "These terms have changed since this page was opened. Read them again, then tick the box to go on."

## Next Phase Readiness

- Every later screen in this phase can be walked through the stand-in: `asShaper(page, tier)`, then `billingStandIn(page, choice)`. `cancelling` and `card-failed` are ready for Your plan's screens.
- The ownership case above should be settled before the next wave starts from this branch, or that wave's executors will meet a red test in their base.
- The founder's one walk on a preview: sign in through Clerk's own card from a Choose press, and see the window open by itself.

## Self-Check: PASSED

- Files: all 9 created files and the SUMMARY exist on disk.
- Commits: `d98069ae`, `523ba4bf`, `201692cd` and `ad360d25` are all in this branch's history.
