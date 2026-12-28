---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 05
subsystem: entitlements
tags: [saved-board-limits, import-my-designs, server-actions, drizzle, advisory-lock, vitest, playwright]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away
    provides: "28-01: limitsInForce, roomOf, boardCounts, ownerLock, guardedBoardInsert with keepId, standInLimitsForRequest and the practice counts; 28-04: the lock and the guarded insert proven on the development database; 28-06: its finished cases in lib/models/rack-stand-in.test.ts"
provides:
  - "importFit, tickableKeys, canTickMore and displayNameNeeded in lib/account/import-designs.ts: the one pure rule for which of a file's new boards fit and why the others do not"
  - "importMyDesigns writes every board under the owner's lock and the guarded insert, and answers leftOut and the no-display-name stop"
  - "listMyBoardIds(names) answers the room and one unshowable flag per name when a limit is in force"
  - "a practice answer for both actions, for a signed-out caller on a test server only"
  - "e2e/prod/your-data-stand-in.spec.ts: a second production case, written and listed, not run"
affects: [28-09, 28-11, 28-12, the phase's verification]

actuals:
  tokens: 22777
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A page's list and the server's write read one pure fit rule; the server asks it one board at a time against the room as it stands, then lets the guarded insert decide."
    - "A practice answer for a Server Action lives in module-private helpers and is reached only through standInLimitsForRequest, so the action's body never names the reader for it."

key-files:
  created: []
  modified:
    - app/actions/account.ts
    - lib/account/import-designs.ts
    - lib/account/import-designs.test.ts
    - lib/db/import-designs-action.test.ts
    - components/account/import-designs-section.tsx
    - components/account/import-designs-view.tsx
    - components/account/import-designs-view.test.ts
    - e2e/prod/your-data-stand-in.spec.ts
    - lib/models/rack-stand-in.test.ts

key-decisions:
  - "With no limit in force listMyBoardIds answers exactly what it always has, with no room and no unshowable key at all, because an existing case pins that exact answer and may not be edited. Read them as answer.room ?? null and answer.unshowable ?? []."
  - "A board's reason is always the pure rule's, on the early count and after a lost race alike: a name the Shop can't show is said ahead of no room, so a row that can be cured by a new name is never hidden behind a full rack."
  - "The display-name stop is answered only when the call would write something; a file whose boards are all on the account already is answered as today."
  - "ImportTotals.leftOut is optional (missing means none), because a test outside this plan's files builds totals without it."

patterns-established:
  - "importFit(candidates, room) for the first ticks; tickableKeys(candidates, ticked, room) once per draw for which rows may still be ticked."

requirements-completed: [LIMIT-01, LIMIT-02, LIMIT-03]

coverage:
  - id: D1
    description: "One pure rule says which of a file's new boards fit the plan and why the others do not: first come, two budgets, never a private board without private room"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/account/import-designs.test.ts#importFit (15 cases, the kept-out-twice case among them)"
        status: pass
    human_judgment: false
  - id: D2
    description: "With a limit in force every board Import adds is written by one batch of the owner's lock and the guarded insert, so an import can never pass the saved number or the private number"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/db/import-designs-action.test.ts#Import my designs with a saved-board limit in force"
        status: pass
      - kind: integration
        ref: "plan 28-04's script on the development database (the lock and the guard themselves), run by the orchestrator"
        status: pass
    human_judgment: false
  - id: D3
    description: "A board there is no room for is left out and named with its reason; a board is never made public, or private past the number, to fit; a shaper with no display name and no private board left is told so before any write"
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/db/import-designs-action.test.ts#the free plan, a name the Shop can't show; the low tier cases; the no-display-name cases"
        status: pass
    human_judgment: false
  - id: D4
    description: "The preview's read says how much room there is and which names the Shop can't show; a huge or malformed list of names is ignored"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/db/import-designs-action.test.ts#listMyBoardIds: the preview's one read"
        status: pass
    human_judgment: false
  - id: D5
    description: "Switch off, interim and an unreadable plan: Import's statements, answer and preview are today's; an unreadable plan stops Import with the try-again words"
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "lib/db/import-designs-action.test.ts (every case from before this plan, unedited; the off and interim cases; the unreadable cases); lib/db/ownership.test.ts unedited"
        status: pass
      - kind: e2e
        ref: "e2e/account-your-data-theme.spec.ts and e2e/board-file.spec.ts on desktop, unedited"
        status: pass
    human_judgment: false
  - id: D6
    description: "An import that leaves boards out names them in the line that ends it, until plan 28-09 draws its own list"
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "components/account/import-designs-view.test.ts#the done line when a limit left boards out"
        status: pass
    human_judgment: true
    rationale: "A stopgap whose words are not right yet (see Findings 1); plan 28-09 replaces it and the founder reads the real list at the end of the phase."
  - id: D7
    description: "On a test server a signed-out caller with the practice counts is answered as a shaper with a limited import; nothing is read or written"
    verification:
      - kind: unit
        ref: "lib/db/import-designs-action.test.ts#the practice answer for a signed-out caller"
        status: pass
    human_judgment: false
  - id: D8
    description: "A production build ignores the practice cookies: the practice page is not found and nothing answers as signed in"
    verification:
      - kind: e2e
        ref: "e2e/prod/your-data-stand-in.spec.ts (written and listed, not run: the orchestrator's)"
        status: unknown
    human_judgment: false

duration: 26min
completed: 2026-12-28
status: complete
---

# Phase 28 Plan 05: Import My Designs Is Held to the Plan's Numbers Summary

**With the new plans switched on, Import my designs now writes every board under the same lock and guarded step a save uses, leaves out and names any board the plan has no room for, and never makes a board public or private to make it fit; with the plans off or at interim it runs exactly as before.**

## Performance

- **Duration:** 26 min
- **Started:** 2026-12-28T01:30:02Z
- **Completed:** 2026-12-28T01:55:58Z
- **Tasks:** 3 of 3
- **Files:** 9 changed (none created), 1,360 lines added, 21 removed

## What a shaper sees

- On a plan with room for two more boards, importing a file of five adds the first two and names the other three as not added. Nothing passes the plan's number, however many boards the file holds and however many devices are importing at once.
- A board whose name the Shop can't show still comes in as a private board while the plan has a private board left. When none is left it is left out and named. It is never put in the Shop to make it fit.
- A shaper with no display name, on a plan with no private board left, is stopped before anything is written. For now that shows the import's ordinary couldn't-import line; plan 28-09 draws the name field.
- Importing the same file again adds nothing twice.
- With the new plans off, or in the time before charging starts, every screen and every answer of Import my designs is exactly what it was. A plan that can't be read still stops Import with the try-again words, and its preview still shows.

## What was built

- **The fit rule** (`lib/account/import-designs.ts`): `importFit` walks a file's new boards in order and gives each the places it needs: one saved place for a board that would be in the Shop, a saved place and a private place for a private one. A board that does not fit gets one reason, the one more room would not cure: its name, then a missing display name, then plain room. `tickableKeys` and `canTickMore` answer which boards may still be ticked as the ticks stand.
- **The limited import** (`app/actions/account.ts`): with a limit in force each board is its own batch of the owner's lock and the guarded insert, first keeping the file's id and then, when that writes nothing, once more under an id made on the server. Nothing back from both means no room: the numbers are read again and the board is named with its reason. Today's inserts stay where they were and run when no limit is in force.
- **The preview's read** (`listMyBoardIds`): still one select of the owner's board ids. With a limit in force it also answers the room and, for each name handed over, whether the Shop can't show it.
- **The practice answer**: on a test server only, a signed-out caller with the practice counts is answered by both actions as a shaper with those counts and no boards. No database is read and nothing is written.
- **The stopgap on the page**: the section carries the left-out boards through its totals and names them in the line that ends the import.

## Task Commits

1. **Task 1: the fit rule** - `d55b7833` feat(28-05): one rule says which boards of an imported file fit the plan, and why the others do not
2. **Task 2: the server's guard and the preview's read** - `f8c83be1` feat(28-05): Import my designs can no longer pass the plan's saved-board numbers
3. **Task 3: the section and the practice answer** - `50eeb3d1` feat(28-05): an import that leaves boards out names them, and the practice page can play it signed out

## Checks run

| Check | Result |
| --- | --- |
| Task 1: `npx vitest run lib/account/import-designs.test.ts --maxWorkers=2` | 34 passed (15 of them new; seen failing before the rule was written) |
| Task 2: its five named vitest files | 5 files, 310 passed |
| Task 3: its named vitest list (`components/account` and seven files) | 9 files, 468 passed |
| The plan's own set once on the finished code, with `lib/shop` and the stand-in test added (`npx vitest run lib/account lib/db components/account lib/entitlements lib/models/rack-stand-in.test.ts lib/shop --maxWorkers=2`) | 59 files, 1,882 passed |
| `npx tsc --noEmit` (after each task) | clean |
| `npm run lint` (after each task) | 0 errors, 3 warnings, all on lines older than this plan |
| `IS_WEBPACK_TEST=1 PW_PORT=3255 npx playwright test e2e/account-your-data-theme.spec.ts e2e/board-file.spec.ts --project=desktop --workers=1` | 14 passed, neither file edited |
| `npx playwright test -c playwright.prod.config.ts --list` | names the new production case on all three projects |
| `lib/db/ownership.test.ts`, `lib/entitlements/server-trust.test.ts`, `lib/entitlements/enforcement.test.ts`, `lib/shop/shop-source.test.ts`, `e2e/interim.spec.ts` | pass, and none is in the diff |
| `grep -c "guardedBoardInsert(" app/actions/account.ts` / `grep -c "limitsInForce(" app/actions/account.ts` | 2 / 2 |
| `grep -cE "from \"(react\|next\|@clerk\|drizzle)" lib/account/import-designs.ts` | 0 |

**One more check, not in the plan and not committed.** Neither named browser spec ever presses Import on the practice page, so a throwaway walk was written, run on desktop and deleted: a free shaper played with 1 saved board imported a file of 5 and the page ended with 2 added and the other 3 named; a shaper with no display name got the couldn't-import line; with no practice counts, and with a plan that can't be read, the page said what it says today to a signed-out visitor. 3 passed.

**Not run, and the orchestrator's:** the production build's browser tests (`vercel env run -- npm run test:e2e:prod`), which include the new case in `e2e/prod/your-data-stand-in.spec.ts`. It needs keys.

## For plan 28-09

**`listMyBoardIds(names?)`** takes one optional argument, the names to judge.

- Signed out: `{ signedIn: false }`, as today.
- Signed in, no limit in force (plans off, interim, or a plan that can't be read): `{ signedIn: true, ids }` and nothing else. **`room` and `unshowable` are absent, not null and empty.** Read them as `answer.room ?? null` and `answer.unshowable ?? []`.
- Signed in, a limit in force: `{ signedIn: true, ids, room, unshowable }`.
  - `room` is an `ImportRoom`: `{ tier, saved, savedLimit, private, privateLimit, named, startsPrivate }`. `named` is always true on a plan whose boards start private (the name is not read there), so show the display-name field only when `room.named` is false.
  - `unshowable` has one answer per name, in the order sent. Names are ignored altogether (an empty list back) when there are more than `IMPORT_NAMES_MAX` (500), any is over `IMPORT_NAME_MAX_CHARS` (200) characters, or it is not a list of strings.
  - **Send the name each row would take.** A copy's row is named by `boardCopyName` ("Copy of …"), and that is the name the server judges and the name it puts in `leftOut`.

**`importMyDesigns(boards, includeCopies)`** keeps its two parameters.

- No limit in force: today's answer, with no `leftOut` key.
- A limit in force: `{ imported: true, added, alreadyThere, copies, failed, leftOut }`. `leftOut` is always there (empty when everything came in). Each entry is `{ name, reason }` with reason `room`, `name` or `private-room`, in the order the boards were refused.
- `{ imported: false, reason: "no-display-name" }`: nothing was written. It is answered only when the call had something to write.
- Only the ticked boards need be sent; the server decides every row again whatever the page sends.

**The pure rule** (`lib/account/import-designs.ts`):

- `importFit(candidates, room)` answers `{ rows, maxTicked, allFit, needsDisplayName }`. Each row is `{ key, name, fits, reason, isPublic }`; `reason` is null exactly when it fits. A row comes in private when `fits && !isPublic`.
- `canTickMore(candidates, ticked, room)` answers one yes or no for the whole list: can any unticked board still be ticked? `ticked` is a set of keys.
- **`tickableKeys(candidates, ticked, room)`** is the per-row answer and the one to call once per draw: the set of unticked keys that would still fit after the ticked ones have taken their places. A row may be ticked exactly when its key is in that set.
- A row's reason "as the ticks stood" is `importFit([...tickedCandidates, row], room).rows.at(-1).reason`.
- `displayNameNeeded(room)` is the server's own test for the display-name stop.
- `ImportTotals.leftOut` is optional; `addImportTotals` always fills it.

**The practice branch.** With `asShaper(page, tier)` and `practiceCounts(page, …)` on `/test-your-data`:

- `listMyBoardIds(names)` answers `{ signedIn: true, ids: [], room, unshowable }`: a shaper with no boards, the cookie's counts, the plan's numbers, and `named` from the cookie's third part.
- `importMyDesigns` answers what `importFit` says for the boards sent: `added`, `leftOut`, `failed` for a board that can't be read, `alreadyThere: 0`, `copies: 0`, or the `no-display-name` stop. Nothing is written.
- **It keeps no memory.** Every call is answered against the cookie's counts afresh, so a file sent in more than one call (over 25 boards) is answered call by call as if none had landed. A walk that needs totals to add up should stay within one call, or change the counts between presses.
- With no practice counts, as `asVisitor`, as `asUnreadable`, at `live-interim` and at `live-today` both actions answer as signed out, so the page says what it says today to a signed-out visitor. It does not show a preview there.

**A file's order is not the order its rows were handed to the writer.** `buildDesignsExport` puts the boards in its own order. Read the expected order back with `readDesignsFileText`, as the throwaway walk had to.

**The stopgap to remove** is `doneLineTotals` in `import-designs-view.tsx`, its use in the section, and its describe block in `import-designs-view.test.ts` ("the done line when a limit left boards out", four cases, not the one the plan's wording expects).

## Deviations from Plan

### Auto-fixed Issues

None. No bug, missing check or blocker was found in code this plan did not write.

### Where the plan's wording and what was built differ

**1. `listMyBoardIds` with no limit answers no `room` and no `unshowable` at all.** The plan says `room` is null and `unshowable` is empty. An existing case pins the answer as exactly `{ signedIn: true, ids }`, the plan says existing cases pass unedited, and the brief forbids editing it. So with no limit in force the answer is today's, key for key. The type says both are optional.

**2. `ImportTotals.leftOut` is optional.** `components/account/your-data-copy.test.ts` builds totals without it and is not in this plan's files. Missing means none.

**3. The reason after a lost race is the pure rule's.** The plan words that one case as room first, then name, then private-room. The code asks `importFit` against the freshly read numbers, so a board that would be private for its name with no private board left is told `name` even when the saved boards are used up too. That is the order Task 1 sets and the plan's next sentence asks for. The plan's own case (another device saves first) is left out for `room`, as it says.

**4. A board with plainly no room is left out without a write.** The plan names that only for a private board with no private room. The early count is also used for plain room, as `saveModel` uses it: a full rack with a file of 25 would otherwise cost three round trips a board. The guarded insert still decides every board that is tried, and the count is read again after any lost race.

**5. The display-name stop needs something to write.** A call whose boards are all on the account already is answered as today.

### Changes to existing tests

**6. `lib/db/import-designs-action.test.ts`: the fake and one helper, no case.** The fake database gained `execute` and `batch`, as the plan directs. The `boardWrites` helper now also reads a guarded insert's board. Without that, the existing case "with the new tiers switched on, a low-tier shaper's imported boards start public" would have read nothing, because with the plans on those boards now go through the guarded insert. The case itself is unchanged and still proves what it proved. No hunk of the diff falls inside any earlier case.

**7. `lib/models/rack-stand-in.test.ts`: the importer list's one case**, as the plan directs: `app/actions/account.ts` added in its sorted place and to the title. The list holds six files.

### Smaller differences

- **Extra exports beyond the plan's names:** `ImportFit`, `ImportFitRow`, `tickableKeys`, `displayNameNeeded`, `parseImportNames`. `IMPORT_NAMES_MAX` is the file cap itself (`IMPORT_MAX_BOARDS`, 500).
- **`canTickMore` answers for the whole list**, as its three arguments allow; the per-row answer is `tickableKeys`.
- **The new test's type is named without an import line**, because the importer list counts any file under `lib/` with an import of the stand-in's server file, tests included.
- **Test order.** Tasks 1 and 3 were seen failing before their code. Task 2's cases were written first but first run after the code; switching the limited write off then failed 12 of them. One commit per task, as the plan's rules say.
- **D-23** (a tier inside a sentence is "the … plan") arrived mid-plan. This plan wrote no sentence that names a tier, and its tests type none: they compare with the copy's own answer.
- **The defect ledger (`.planning/WINDOWS.md`) was not written to**, as in 28-01: it is not in this plan's files and a parallel worktree appending to it risks a merge conflict. Its one entry would be the production case written and not run.

## Findings, not fixed

**1. The stopgap's words are not true of a left-out board.** The line reads "3 couldn't be read and were skipped: …" for boards that were read and left out for room. The plan asked for no new words here, and plan 28-09 replaces the line in this phase. It must not go live before 28-09 does.

**2. `lib/rack-stand-in-server.ts`'s opening comment lists who reaches it** and does not name Import my designs. That file is not mine to edit; the test's list is right.

**3. A count that can't be read fails the whole call.** With a limit in force `importMyDesigns` counts the account's boards once before writing; if that read throws, the call rejects and the page shows its couldn't-import line (or "added so far"). Nothing is written first.

## Known Stubs

None.

## Threat Flags

None beyond the plan's threat model. The practice answers (T-28-26) are reached only signed out and only through `standInLimitsForRequest`, whose first line is the literal production guard.

## Next Phase Readiness

- Every path that makes a board (save, copy, import) is now limited by the server inside its write.
- Plan 28-09 has the names it reads; see "For plan 28-09".
- Open for the orchestrator: the production browser run with the new case.

## Self-Check: PASSED

- All nine changed files exist on disk.
- Commits d55b7833, f8c83be1 and 50eeb3d1 are on `worktree-agent-a27a2cd3a720cbe03`.
- The working tree was clean before this file was written, the throwaway walk is deleted, and nothing listens on port 3255.
