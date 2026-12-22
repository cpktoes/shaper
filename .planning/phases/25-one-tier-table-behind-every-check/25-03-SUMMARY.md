---
phase: 25-one-tier-table-behind-every-check
plan: 03
subsystem: entitlements
tags: [tiers, entitlements, server-actions, clerk, branding, shop, vitest, playwright]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "plan 25-01: the tier table, the one reader, resolveEntitlements and TIER_UNREADABLE_MESSAGE, and the three-statement shape proven on Make private"
provides:
  - "saveModel (first save) and duplicateModel decide public or private from the one reader (private-by-default), and stop before the insert when the tier can't be read"
  - "importMyDesigns decides public or private from the one reader, after the request is validated, and stops before any insert when the tier can't be read"
  - "brandWriteAllowed({ userId, entitlements }): signed in and holding branding; the three brand saves ask the reader and throw on an unreadable tier"
  - "runtime tests for all six actions that drive the real reader with the go-live switch off and on, with a hand-set mark and with an unreadable record"
affects: [25-07, 25-08, 26, 27, 28, 29, 30, 32]

actuals:
  tokens: 15100
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "The house shape of a server check, repeated in six more places: const tier = await resolveEntitlements(); if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE); then a decision on tier.entitlements.has(\"<feature id>\")"
    - "An action that can refuse a request as it stands (import's 1-to-25-boards check) does that first, so a refused request still costs no database read"
    - "A gate that takes the reader's answer takes Pick<Entitlements, \"has\"> and imports the reader's types only, so it stays pure and never carries a tier check into a client bundle"

key-files:
  created: []
  modified:
    - app/design/actions.ts
    - app/actions/account.ts
    - app/actions/brand.ts
    - lib/brand/brand-write.ts
    - lib/brand/brand-write.test.ts
    - lib/db/ownership.test.ts
    - lib/db/import-designs-action.test.ts
    - lib/shop/public-board-needs-name.test.ts

key-decisions:
  - "Import my designs asks the tier after the request is known to be valid, so a refused request still costs no database read (the action's own promise)"
  - "The three brand saves got runtime tests, in lib/brand/brand-write.test.ts, because the threat model asks for an inverse runtime test on every path and none existed"
  - "An unreadable tier on a brand save is thrown, never answered as locked: the page's write queue then tries again by itself"

patterns-established:
  - "Action tests mock @/lib/entitlements-server with a resolveEntitlements built from the real entitlementsFor over a record the case names, and a switchOn option for the new tiers"
  - "Each action's test file has one case titled for a hand-set mark with no record and one titled for an unreadable tier writing nothing"

requirements-completed: [SRV-02]  # copied from the plan. SRV-02 is further along, not finished: the rack's Make public tick, the brand's read side and the Shop logo move in plans 25-04 and 25-05, and the test that forbids the old mark lands in 25-07.

coverage:
  - id: D1
    description: "A first save decides public or private from the one reader; high tier private, everyone else public; a hand-set mark with no record is public; switch on, low tier public; an unreadable tier throws before any statement; an update never asks"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/shop/public-board-needs-name.test.ts#saveModel's first save without a display name"
        status: pass
      - kind: unit
        ref: "lib/db/ownership.test.ts#a first save, a copy and an import stop before their first insert when the account's tier can't be read"
        status: pass
    human_judgment: false
  - id: D2
    description: "Duplicate decides the copy's visibility the same way, and an unreadable tier stops it before the insert"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/shop/public-board-needs-name.test.ts#duplicateModel without a display name"
        status: pass
    human_judgment: false
  - id: D3
    description: "Import my designs decides visibility from the one reader; a hand-set mark with no record imports public; switch on, low tier public and high tier private; an unreadable tier throws before any statement; a refused or signed-out request never asks the tier"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/db/import-designs-action.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The three brand saves ask the reader after await auth() and before any database call; without branding they answer locked; a hand-set mark unlocks nothing; an unreadable tier throws and writes nothing; signed out is untouched"
    requirement: SRV-02
    verification:
      - kind: unit
        ref: "lib/brand/brand-write.test.ts"
        status: pass
      - kind: unit
        ref: "lib/db/ownership.test.ts#each brand action hands the gate the one reader's answer"
        status: pass
    human_judgment: false
  - id: D5
    description: "The signed-out practice path for brand saves behaves as before in a browser"
    verification:
      - kind: e2e
        ref: "IS_WEBPACK_TEST=1 PW_PORT=3127 npx playwright test e2e/brand-upload.spec.ts e2e/brand-settings.spec.ts --project=desktop"
        status: pass
    human_judgment: false
    rationale: "39 of 44 passed in one run and 3 are skipped on the desktop project by design; the 2 that timed out under a load average near 880 passed when run alone. See Issues Encountered."
  - id: D6
    description: "An edit to a saved board still never changes whether it is public (SC1)"
    verification:
      - kind: unit
        ref: "lib/db/ownership.test.ts#saveModel's insert writes isPublic, and its update's .set never names it"
        status: pass
    human_judgment: false

duration: 3h (about 30min of work; the rest waiting on an overloaded machine)
completed: 2026-12-22
status: complete
---

# Phase 25 Plan 03: A new board, a copy, an import and a brand save ask the tier table Summary

**Whether a new board, a copy or an imported board starts private, and whether a brand may be saved at all, is now decided by the one tier table over the app's own account record; a Pro mark set by hand decides none of it, and a failed read saves nothing.**

## Performance

- **Duration:** about 3 hours, of which the work itself was about 30 minutes. The rest was waiting on a machine whose load average sat between 200 and 1,000 for most of the run (see Issues Encountered)
- **Started:** about 2026-12-22T06:15Z
- **Completed:** 2026-12-22T09:20Z
- **Tasks:** 2
- **Files modified:** 8 (3 action files, 1 gate, 4 test files), plus this summary

## Accomplishments

- **A new board, a copy and an imported board ask the tier table.** A first save, Duplicate and Import my designs used to
  read the Pro mark set by hand in Clerk to decide whether the board starts in the Shop or stays private. They now ask
  the account's own record through the one reader. An account whose tier starts boards private gets a private board;
  every other account gets a public one.
- **A hand-set Pro mark no longer makes a board private.** With the mark on the session and no account record, a first
  save, a copy and an import all come out public. There is one test for each that says so in its title.
- **On the low tier new boards start public (D-16).** With the new tiers switched on, only the high tier's boards start
  private. The tests drive the real tier table with the switch on, for all three paths.
- **A failed read never publishes a board.** If the account's record can't be read, a first save, a copy and an import
  each stop before anything is written. A Pro shaper's private design is never put in the Shop by a guess.
- **Saving a brand asks the tier table.** The logo, the wall logo and the layout and lines are saved only for a signed-in
  account whose tier has branding. A hand-set mark unlocks nothing, and a failed read saves nothing.
- **An edit still can't change who sees a board.** Saving over a board that already has a home never asks for the tier
  at all, even when the tier can't be read.
- **With the tiers switched off (today's site) nothing a shaper sees changes**, as long as the hand-marked accounts have
  been moved into the account record first (D-12; see Next Phase Readiness).

## The line that asks the reader, in each of the six actions

All six are the same three statements, in this order: ask, refuse on an unreadable record, decide.

| Action | File and line | The ask | The decision |
|--------|---------------|---------|--------------|
| `saveModel` (first save only) | `app/design/actions.ts:181` | `const tier = await resolveEntitlements();` | `const isPublic = !tier.entitlements.has("private-by-default");` |
| `duplicateModel` | `app/design/actions.ts:377` | the same | the same |
| `importMyDesigns` | `app/actions/account.ts:161` | the same | `const premium = tier.entitlements.has("private-by-default");` |
| `saveBrandLogo` | `app/actions/brand.ts:77` | the same | `if (!brandWriteAllowed({ userId, entitlements: tier.entitlements })) return brandRefused("locked");` |
| `saveBrandWallLogo` | `app/actions/brand.ts:106` | the same | the same |
| `saveBrandPreference` | `app/actions/brand.ts:131` | the same | the same |

Between the ask and the decision each has `if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);`.
`brandWriteAllowed` itself is `input.userId !== null && input.entitlements.has("branding")`.

None of the six takes a new parameter, and none destructures `sessionClaims` any more. Neither `app/design/actions.ts`,
`app/actions/account.ts`, `app/actions/brand.ts` nor `lib/brand/brand-write.ts` imports `lib/premium.ts`.

## What a shaper sees when the tier cannot be read

Nothing is written in any of these cases. The server's own sentence, "Couldn't check your account just now. Try again.",
is not what the shaper reads: each screen shows its own line, and a production build hides a thrown action's message
anyway. **No caller shows nothing at all**, so there is no silent-failure finding. The one thing worth the orchestrator's
eye is the wording, noted after the table.

| What the shaper did | What they see | Where it comes from |
|---------------------|---------------|---------------------|
| Pressed **Save** in the top bar on a board that already has a name | The Save button turns into **Not saved** in warning ink. Pressing it tries the save again. The board stays open on screen exactly as it was. | `settleFirstSaveFailure` in `components/design/save-button.tsx` |
| Typed a name in the **name box** (Save on an untitled board, or the "Untitled" tab) | The name box stays open with the typed name kept, and its error line reads **"Couldn't save — check your connection and try again."** | `handleSubmit` in `components/setup/board-name-prompt.tsx` (`SAVE_FAILED`) |
| Pressed **Duplicate** on a rack card | Under that card's Open This Board: **"Couldn't duplicate — try again."**, also spoken to a screen reader. No copy appears. | `handleDuplicate` in `components/setup/board-rack.tsx` (`RACK_COPY.duplicateFailed`) |
| Pressed **Import** on the Your data page | **"Couldn't import your designs. Try again, or email support@shaperassistant.com."** If earlier batches of a big file had already gone in, it says how many boards were added before it stopped and to choose the same file again. | `handleImport` in `components/account/import-designs-section.tsx` (`COPY.failed`, `COPY.partial`) |
| Picked or removed a **logo** or **wall logo** | Nothing at first: the page tries again by itself after 1, 4 and 15 seconds, so a short blip heals unseen. If all four tries fail: **"Your logo couldn't be saved. Check your connection and try again."** (or "Your wall logo…"). The logo stays on screen. | `components/brand-provider.tsx` through `lib/brand/logo-saves.ts` and the write queue in `lib/preference-handoff.ts` |
| Typed a **brand line** or changed the **layout** | The same: three quiet retries, then **"Your lines couldn't be saved. Check your connection and try again."** The typed lines stay on screen and are sent again with the next change. | `components/brand-provider.tsx` through `lib/brand/lines-saves.ts` |
| Saved over a board that already has a home (autosave, or Save on a saved board) | Nothing different. That save never asks for the tier. | `saveModel`'s update branch |

Confirmed from `components/brand-provider.tsx` as the plan asked: a brand save that throws ends in exactly the
failed-save line the stand-in's `fail` cookie exercises (`e2e/brand-upload.spec.ts` "a logo that can't be saved says so"
and its twin in `e2e/brand-settings.spec.ts`, both green). A thrown save climbs the retry ladder; a declined one
(`{ saved: false }`) shows the line at once. That is why an unreadable tier is thrown and not answered as "locked": a
paying shaper is never told their brand is no longer theirs because of a database blip, and the page recovers by itself.

**A note on the words, not a fault.** Three of these lines say "check your connection", which is not quite the cause when
the account's record is what failed to read. They are the screens' existing lines for any failed save and this plan
changes no client file. If the founder wants a different sentence for this case, it is a small copy change for a later
plan.

## Task Commits

1. **Task 1: A new board, a copy and an imported board ask the tier table whether they start private** - `a4890311` (feat)
2. **Task 2: Saving a brand asks the tier table** - `21404584` (feat)

Each task's tests were written first and seen failing against the old code (16 failures for Task 1, 15 for Task 2,
including both "hand-set mark" cases and every "unreadable" case), then passing after the change. The plan's own rule is
one commit per task, so the failing tests and the code share a commit.

## Files Created/Modified

- `app/design/actions.ts` - `saveModel`'s first save and `duplicateModel` ask the reader; the header comment now says who decides
- `app/actions/account.ts` - `importMyDesigns` asks the reader, after the request is validated
- `app/actions/brand.ts` - the three brand saves ask the reader between `await auth()` and the gate
- `lib/brand/brand-write.ts` - `brandWriteAllowed({ userId, entitlements })`: signed in and holding branding; imports the reader's types only
- `lib/brand/brand-write.test.ts` - rewritten over records, plus 24 runtime cases across the three brand saves (28 tests)
- `lib/db/ownership.test.ts` - the source assertions retargeted to the reader, plus unreadable-before-insert for the three board paths and the ask-unreadable-gate-write order for the three brand saves (49 tests)
- `lib/db/import-designs-action.test.ts` - Pro cases moved to a record; three new cases (21 tests)
- `lib/shop/public-board-needs-name.test.ts` - the saveModel and duplicateModel cases moved off the old claim onto the reader mock; seven new cases (26 tests)

## What changed in the tests beyond swapping the claim for a record

- **`lib/shop/public-board-needs-name.test.ts`** (the cases plan 25-01 left for this plan). The import from the old
  premium file is gone. `accountRecordIs` now takes `{ unreadable, switchOn }` so a case can turn the new tiers on. New
  for each of first save and copy: a hand-set mark with no record gives a public board; switch on, low tier public and
  high tier private; an unreadable tier writes nothing. New for first save alone: saving over a board that already has a
  home never asks for the tier, even when it can't be read.
- **`lib/db/import-designs-action.test.ts`** now mocks `@/lib/entitlements-server` the same way. New: the hand-set mark,
  the switch-on pair, the unreadable case, and two added lines proving a signed-out caller and a refused request never
  ask the tier.
- **`lib/brand/brand-write.test.ts`** had only the pure gate's cases. It now also drives the three actions against a fake
  session and database: saves for the high tier (switch off and on), locked for no record, locked with the hand-set
  mark, locked for the low tier with the switch on, throws on an unreadable tier, signed out untouched, and the browser
  suite's practice path (land, refuse, fail by its cookie alone) untouched. In every refusing case the test checks that
  no statement at all reached the database.
- **`lib/db/ownership.test.ts`** gained two assertions beyond the retargeting: one that the three board paths ask, refuse
  and decide in that order ahead of their first insert and read no session claims; one that the three brand saves turn a
  signed-out caller away first, then ask, refuse on unreadable, ask the gate and only then write. The exported-action
  lists and the "no caller-supplied owner parameter" test are unchanged and pass.
- **The unreadable cases use the real shape of a failed read**: the free answer marked unreadable. Code that ignored
  `unreadable` would therefore go on to save a public board, which is exactly the fault the tests exist to catch.

## Decisions Made

- **Import asks the tier after the request is validated.** The plan gave the three statements for `importMyDesigns`
  without fixing their place. The action promises that a request that is not a list of 1 to 25 boards is refused before
  any statement, and the reader's ask is a database read. So the ask sits after that refusal and before everything else
  (the display-name read, the account's ids, every insert). Two test lines hold it.
- **Runtime tests for the brand saves, inside `lib/brand/brand-write.test.ts`.** The plan's threat model asks for "an
  inverse runtime test per path (claim present, no record, public board or locked brand)", and no test drove the brand
  actions at all. The cases went into the one brand test file the plan lists, so no file was added.
- **An unreadable tier on a brand save is thrown.** As the plan says. Recorded here because it differs on purpose from
  the file's rule that a refusal is an answer: an unreadable record is not an answer about the account.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] The brand saves had no runtime test**
- **Found during:** Task 2
- **Issue:** The threat register (T-25-01, T-25-04) calls for a runtime test per path. The brand actions were covered only by source assertions and the pure gate's cases.
- **Fix:** 24 runtime cases in `lib/brand/brand-write.test.ts`, and one ordering assertion in `lib/db/ownership.test.ts`.
- **Files modified:** `lib/brand/brand-write.test.ts`, `lib/db/ownership.test.ts`
- **Committed in:** `21404584`

### Other differences

- **`lib/db/ownership.test.ts` was changed in Task 2 as well as Task 1.** The plan lists it under Task 1 only. Task 2's
  brand-order assertion belongs with Task 2's code, so it is in Task 2's commit.
- **The browser run needed the dev server started by hand.** Three runs of the plan's Playwright command timed out at
  the config's 120-second limit while the dev server was still compiling its first page. The fourth run used a small
  scratch script that starts exactly the server `playwright.config.ts` describes (its own command and its own settings,
  read from the config) with no time limit, and Playwright then reused that server on port 3127. No config file and no
  e2e file changed. The server was stopped afterwards.
- **The full `npm test` exited 1**, from timeouts in files this plan does not touch, so the plan's "`npm test` is green" was not met in one run. See Issues Encountered. It is not recorded in `.planning/WINDOWS.md`: four executors appending to that one file at once would collide when their work is merged, so it is reported to the orchestrator instead.
- **No file outside the plan's `files_modified` was changed.**

---

**Total deviations:** 1 auto-fixed (missing critical). One criterion not met as written: the full unit suite was not seen green in a single run.
**Impact on plan:** The code and tests are complete as planned, with more runtime proof on the brand saves than the plan spelled out.

## Issues Encountered

- **The machine was heavily loaded throughout** (three other executors, plus test runs in other checkouts and another
  project). The load average ran from about 60 to nearly 1,000 on this machine.
- **Browser specs.** `e2e/brand-upload.spec.ts` and `e2e/brand-settings.spec.ts` on the desktop project, webpack dev
  server on port 3127: one full run gave **39 passed, 3 skipped, 2 failed** in 15.2 minutes at a load average near 880.
  The 3 skipped are skipped on the desktop project by the specs themselves (two touch-size tests and one phone-width
  test). The 2 failures were both timeouts before any brand code ran: `brand-settings.spec.ts:198` (the page did not load
  within 30 seconds) and `brand-upload.spec.ts:396` (App Default Settings did not open within 5 seconds). Run alone
  straight after: `brand-upload.spec.ts:396` passed; `brand-settings.spec.ts:198` timed out once more opening the gear
  menu, then passed on the next run alone (34 seconds). So all 41 tests that run on the desktop project have passed.
- **The full unit run.** `npm test`, once: **not green in one go.** 323 of 355 files passed and 32 failed; 17,604 tests
  passed, 209 failed, 2 skipped; exit 1, in 3,282 seconds (about 55 minutes, where a normal run is about 10) with the load
  average between 120 and 1,000. Every failure was a timeout or a stopwatch comparison: 95 "Test timed out" blocks and
  one "expected 3574 ms to be less than 1000". All 32 files are geometry, export, print-sheet, blank and model files this
  plan does not touch, plus one Shop source test (`lib/shop/shop-source.test.ts`, test 7, a 5-second timeout on the
  practice rack's rows). None of this plan's four test files failed, and no entitlements, database or brand test failed.
  None of the 32 files imports anything this plan changed.
- **Those 32 files run again, without the rest of the suite, as the load fell:** 24 of 32 failed again (122 tests; load
  250 to 900), then 14 of those 24 (26 tests; load 40 to 130), then 5 of those 14 (11 tests; load about 35, with the main
  checkout running its own test suite beside it). Those last five then passed on their own: `lib/models/design-snapshot.test.ts`,
  `lib/models/surface-report.test.ts` and `lib/export/brd.test.ts` (440 of 440), and `lib/geometry/blank-fit.test.ts` and
  `components/summary/bottom-sheet-fit.test.ts` (461 of 461). Every failure in every re-run was again a timeout or a
  stopwatch comparison, and the count fell each time the load did. So each of the 32 files has passed in a later run,
  but **the whole suite was not seen green in a single run**, and the plan's criterion "`npm test` is green" is not met
  as written. The orchestrator's full run after the wave is the place to see it green.
- **The folders this plan lives in, on their own:** `lib/db`, `lib/brand`, `lib/shop`, `lib/entitlements` and
  `lib/entitlements-server.test.ts`, 42 files, 864 of 864 (this includes `lib/shop/shop-source.test.ts`). The plan's
  closing set, `lib/db lib/brand lib/shop/public-board-needs-name.test.ts lib/entitlements`: 21 files, 522 of 522.
- **Gates that passed:** `npx next typegen`, `npx tsc --noEmit` and `npm run lint` exit 0 after each task (lint: 0
  errors, the same 3 warnings as before). The plan's named test files: `lib/db/ownership.test.ts`,
  `lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts` and the four entitlements files,
  276 of 276; `lib/brand` and `lib/db/ownership.test.ts`, 213 of 213. `package.json`, `package-lock.json`, `e2e/` and
  `components/` are unchanged.

## Known Stubs

None.

## Threat Flags

None. No new endpoint, parameter, table or file access. The one trust-boundary change is the intended one: six server
checks stopped trusting a session claim and read the app's own account record instead.

## User Setup Required

None.

## Next Phase Readiness

- **Every write that decides public or private, and every brand save, now asks the one reader.** With plan 25-01's Make
  private that is seven checks moved.
- **Still reading the old mark** (other plans in this wave and the next): `lib/brand-server.ts`, `lib/community-server.ts`,
  `lib/shop/shop-logo.ts` and `lib/brand-preference.ts`. `lib/premium.ts` stays on disk until plan 25-07 deletes it; none
  of this plan's files imports it.
- **The order at go-live matters more after this plan (D-12).** Once this code is live, an account that carries only the
  hand-set mark and has no account record saves its new boards public and is told its brand is locked. That is the
  intended end of the back door, and it is why the founder's move script must run and be read back before this code
  ships (the Phase 26 go-live, D-14). Nothing in this plan ran against production, and nothing was pushed.
- **For the founder to decide, if he wishes:** whether a failed account check deserves its own sentence instead of
  "check your connection" (see the note above).

## Self-Check: PASSED

- Files found: the eight modified files listed above, and this summary.
- Commits found: `a4890311`, `21404584`.
- Only the plan's eight files differ from the starting commit `1ced8f6f`. STATE.md, ROADMAP.md and REQUIREMENTS.md are
  untouched, as are `package.json`, `package-lock.json`, `e2e/` and `components/`.
- The dev server started for the browser run was stopped, and nothing is listening on port 3127.

---
*Phase: 25-one-tier-table-behind-every-check*
*Completed: 2026-12-22*
