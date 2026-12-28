---
phase: 28-saved-board-limits-that-never-take-a-board-away
reviewed: 2026-12-28T03:37:14Z
depth: standard
diff_base: 06c197c31ec3737fb4d48e22b1445d35dc676d4d
diff_head: 85ea3cbf
files_reviewed: 43
files_reviewed_list:
  - app/actions/account.ts
  - app/api/private-boards/route.ts
  - app/design/actions.ts
  - app/design/layout.tsx
  - app/layout.tsx
  - app/page.tsx
  - app/test-rack/page.tsx
  - components/account/import-designs-section.tsx
  - components/account/import-designs-view.tsx
  - components/account/your-data-copy.ts
  - components/design/board-name-tab.tsx
  - components/design/design-store.tsx
  - components/design/rack-full-strip.tsx
  - components/design/save-button.tsx
  - components/design/use-rack-full-check.ts
  - components/limits/ask-first-dialog.tsx
  - components/limits/board-count.ts
  - components/limits/board-limit-provider.tsx
  - components/limits/board-limit-window.tsx
  - components/limits/limit-copy.ts
  - components/setup/board-name-prompt.tsx
  - components/setup/board-rack.tsx
  - components/setup/rack-config.ts
  - components/setup/setup-screen.tsx
  - components/setup/use-rack-boards.ts
  - components/tier-picker.tsx
  - e2e/helpers/limits.ts
  - e2e/helpers/plan.ts
  - lib/account/import-designs.ts
  - lib/db/board-limit-check.ts
  - lib/db/board-writes.ts
  - lib/db/queries.ts
  - lib/entitlements-server.ts
  - lib/entitlements/board-limits.ts
  - lib/entitlements/reader.ts
  - lib/models/banner-dismissal.ts
  - lib/models/rack-measure.ts
  - lib/models/rack-models.ts
  - lib/models/rack-stand-in.ts
  - lib/rack-stand-in-server.ts
  - lib/shop/shop-refusal.ts
  - scripts/check-board-limits.ts
  - scripts/measure-rack.ts
findings:
  critical: 0
  warning: 2
  info: 6
  total: 8
status: issues_found
---

# Phase 28: Code Review Report

**Reviewed:** 2026-12-28T03:37:14Z (2026-12-27 evening, Pacific)
**Depth:** standard, with every limit, count and board write traced across files
**Files Reviewed:** 43 source files (the 45 changed test files were read only for what they would catch)
**Status:** issues_found (no critical finding; two warnings; six notes)

## Summary

The phase holds a shaper to the plan's numbers (FAIR 3 saved, GOOD 25 saved and 5 private, EPIC 100) without ever
taking a board away. I went looking for a way past the numbers, a way an existing board could be touched because of
a plan, any change on the live site while the switch is at `interim`, and any way to lose or misname a design.

**I found no way past the numbers and no path that touches an existing board because of a plan.** The two warnings
are both about what the page does in a narrow sequence of presses; neither writes a wrong board to the account and
neither loses a design. Wording was not reviewed (plan 28-12), and no ruling D-01 to D-24 is reported as a fault.

What each of the seven questions came to:

1. **Past the plan's numbers: none found.** Every place a board is written was found by search: the first save, the
   rack's Duplicate, both writes of Import my designs, and the development-only check script. With a limit in force
   each one goes through `guardedBoardInsert` behind the owner's lock in one `db.batch`, and Make Private goes through
   `guardedGoPrivate` the same way. The page sends no count, no plan and no visibility: the server works out the plan
   from the account's own record and whether a board is public from the plan. An import split over several calls
   re-counts at the start of each call and every single write is still guarded, so nothing can be added past the
   number by splitting, by a retry or by two tabs.
2. **Existing boards: untouched.** Saving over a board, renaming, locking, unlocking and deleting never read the plan
   or a count (checked in the code-only diff of `app/design/actions.ts`). Nothing in the phase deletes, hides or
   publishes a board. A plan that can't be read stops a NEW board or a Make Private with today's try-again answer and
   never changes a board. A save over a board whose row has gone still fails as before and never turns into a new,
   limit-checked board (`components/design/design-store.tsx:2200-2262`).
3. **Switch off or at `interim`: the same statements as before.** `limitsInForce` answers null, the server runs the
   old insert and update, and the page asks for no count and draws no strip, line or window. The only differences I
   could find are in IN-06 below, and neither is a count, a word or a refusal.
4. **Lost work: two narrow cases, WR-01 and WR-02.** Otherwise sound: a refused first save changes nothing in the
   store, a late answer for a board no longer on screen is dropped by the store's board counter, and Save's own
   wait is guarded against another board taking the screen.
5. **Practice rack and test-only plan views: unreachable on the live site.** Every new helper begins with the literal
   `process.env.NODE_ENV !== "production"` check plus a flag that must be exactly `1`.
   `scripts/measure-rack.ts` opens the practice rack in a production build only inside a throwaway copy under the
   system's temporary folder, with made-up keys and a database address that leads nowhere, and it skips every file
   whose name starts with `.env`.
6. **Database reasoning: holds.** `db.batch` on the Neon HTTP driver is one `client.transaction(...)` with no
   isolation level named, which is read committed, so the guarded statement takes its own fresh look at the table
   after the lock is granted. That is what the design needs. Every count, the insert and the Make Private update name
   the owner. `guardedCopyBump` is the one statement not scoped to the owner, on purpose: it raises the copy count on
   someone else's Shop board, only where the new copy's own row exists. After each batch "no row back" is read as a
   refusal and the counts are read again for the answer; a thrown batch in the import is caught per board and the
   next board still goes in. The 28-04 summary records the race script passing five rounds on the development
   database; I did not run it.
7. **React: sound apart from WR-01.** The count provider numbers its requests so a slow old answer never replaces a
   newer one, `askCount` can't reject, the import's rows are memoised with one stable handler, and the name box is
   keyed by the board on screen.

**What I ran:** six unit-test files on one worker (`lib/db/board-writes`, `lib/entitlements/board-limits`,
`lib/db/board-limit-actions`, `lib/db/board-limit-copy-private`, `lib/db/import-designs-action`,
`lib/account/import-designs`): 201 of 201 passed. **What I did not run:** no browser test, no build, no type check,
no server and nothing against a database, as instructed. Both warnings below are therefore proved by reading the
code line by line, not by watching them happen.

**What I did not read in full:** the bodies of most test files and browser specs (case names and the SQL pinned in
`lib/db/board-writes.test.ts` were read), and `scripts/measure-rack.ts` beyond how it builds and cleans up its copy.

## Warnings

### WR-01: A "rack is full" window can open for a board the shaper has already left, with the old board's name on the new board's file

**File:** `components/design/use-rack-full-check.ts:76-92` (also `components/design/board-name-tab.tsx:107-109`)

**Issue:** When the rack looks full, a press of Save (or of "Untitled" in the tab band) waits up to five seconds for
a fresh count. When the answer lands, the hook checks only that no SAVED board has taken the screen
(`modelIdRef.current !== null`, line 80). If the shaper has meanwhile opened another board that has never been saved
(a preset from the home page, or a board file), that check passes, and the window opens with:

- `name`: the first board's name, read at the press, and
- `fields: { ...snapshotFields(), boardName: name }` (line 87): the design on screen NOW, because `snapshotFields`
  reads the store's live copy (`components/design/design-store.tsx:2194`).

So the window's Save as a File writes the second board's design under the first board's name.

Steps: FAIR plan with 3 saved boards; open a preset and name it "Fish" on SUMMARY; press Save on a slow connection;
within the wait go Home and open another preset; the count comes back still full. The window opens, and its file is
the second preset called "Fish".

A second, smaller form of the same gap: the hook's own record of the board on screen stops being kept up once the
tab band has left the page, so when the press came from "Untitled" and the shaper then opens a SAVED board, the same
window can still open over it.

The top bar's Save already guards its own next step against this (`components/design/save-button.tsx:143`), and the
browser test `la4` in `e2e/late-answers.spec.ts:182` proves that, but only for a fresh count that has ROOM. With the
count still full the window is opened inside the hook, before Save's guard is reached, and no test covers it. In the
tab band (`board-name-tab.tsx:107-109`) there is no guard at all after the wait, so with room the name box can open
for a board that was not the one pressed (harmless by itself: whatever is typed names the board on screen).

How likely: low. It needs a full rack, a slow answer and a change of board inside five seconds. Nothing is written to
the account and no design is lost; the harm is a misnamed file if the shaper presses Save as a File. I have not seen
it happen, only read it.

**Fix:** Stop on any change of board, not only on a saved one. Give the store a reader for its board counter that
never goes stale (the same shape as `snapshotFields`) and compare it across the wait:

```ts
// design-store.tsx, beside snapshotFields
const boardOnScreenNow = useCallback(() => boardOnScreenRef.current, []);

// use-rack-full-check.ts
const { snapshotFields, boardOnScreenNow } = useDesign();
...
checking = true;
const boardAtPress = boardOnScreenNow();
return (async () => {
  try {
    const fresh = await withinTheWait(askCount());
    // Another board has taken the screen since the press, saved or not: the press was about the last one.
    if (boardOnScreenNow() !== boardAtPress) return true;
    ...
```

That one check replaces the `modelIdRef` test, covers both the Save button and the tab band, and makes Save's own
guard at `save-button.tsx:143` a second line of defence. Add the missing case to `la4` (count still full after the
switch: no window).

### WR-02: Import can say a board will be added, let Import be pressed, and then add nothing

**File:** `components/account/import-designs-section.tsx:336-346` with
`components/account/import-designs-view.tsx:192-199` and `:629-630`

**Issue:** With a limit in force, only the ticked boards are sent (`handleImport`, lines 339-342). But when the file
comes down to ONE board that fits, the tick list is not drawn (`importShowsList`, view line 159) and Import is
offered whenever the preview has something to add (`canImport = list === null ? !writesNothing : ...`, view line
630), whatever the hidden ticks hold. The hidden ticks can be empty, because `ticksAfterRefit` deliberately never
re-ticks a board the shaper unticked or one there was no room for (view lines 194-197).

Steps (FAIR or GOOD with room for two): choose a file holding one new board and one board already on the account.
Tick "add copies": a list of two appears, both ticked. Untick the new board. Untick "add copies". The list
disappears, the preview again says the one board will be added, and Import can be pressed. Press it: nothing is
sent, and the section ends with "Nothing was added. 1 already on your account was left as it was." The board is not
listed as left out either, because it could have been ticked.

A second route to the same state needs no unticking: the rack is full when the file is chosen (the one new board is
shown unticked, "no room"); a board is deleted on another device; the shaper ticks and then unticks "add copies",
which asks the server again and learns of the free place. The new board's old reason was "no room", so it is not
re-ticked; the list collapses to one board that fits, and Import sends nothing.

Nothing is lost (the file is still on the shaper's disk, and choosing it again works), and nothing wrong is written.
But the page promises a board and silently does not add it, in the phase whose point is that the shaper always knows
what came in and what did not. No test covers a list collapsing back to one board
(`components/account/import-designs-view.test.ts:377-392` covers the list growing, not shrinking).

**Fix:** Keep the rule "only ticked boards are sent" true by making the ticks right whenever no list is shown. In
`refitted` (`import-designs-section.tsx:122-133`), after working out the new ticks:

```ts
const rows = rowsOf(after);
// With no list to choose from, the one board that fits is going in, as the preview says.
if (!importShowsList(rows, after.room)) return { ...after, ticked: ticksFilledToRoom(rows, after.room, new Set()) };
return { ...after, ticked };
```

`handleTick`, `handleTickAll` and `handleUntickAll` can only be reached while the list is drawn, so `refitted` is the
only place that needs it. Add a case to the view's tests: two rows, one unticked, copies switched off, and the ticks
that come back hold the one board.

## Info

### IN-01: `countPrivateBoards` is no longer called by anything

**File:** `lib/db/queries.ts:80`
**Issue:** The private-boards route now asks `boardCounts` directly, so this export has no caller left; only
`lib/private-boards-route.test.ts:175` reads its text. Dead code beside the money path invites a second counting
rule later.
**Fix:** Delete the function and the test lines that slice the file on its name, or leave a one-line note that it is
kept on purpose.

### IN-02: Two imports of the same file running at once can add a board twice, and the second copy now takes a place

**File:** `app/actions/account.ts:332-343`
**Issue:** When the insert under the file's own id writes nothing, the code tries again under a fresh id without
asking why the first wrote nothing. If the id was taken a moment ago by the SAME shaper's other call (a phone's
connection drops mid-import, the shaper presses Import again while the server is still finishing the first call; or
two tabs), the board is written a second time under a new id. This is how the import behaved before the phase and
the plan's number is still never passed, but under a limit the duplicate now uses up one of three places. The shaper
can delete it.
**Fix:** After a kept-id insert writes nothing, look once for that id among the owner's own rows and, if it is there,
count the board as already there instead of writing a fresh one. Or accept it and write it down as known.

### IN-03: No busy face while Save waits for the fresh count, and further presses are swallowed

**File:** `components/design/use-rack-full-check.ts:42, 73-78`
**Issue:** On a rack that looks full, a press waits up to five seconds and every further press on the page answers
"stop" without a word (`if (checking) return Promise.resolve(true)`). On a slow phone connection Save looks dead for
those seconds. Not a correctness fault: after the wait the press goes on by itself.
**Fix:** Show Save's existing "Saving…" face (or disable it) while the check is out.

### IN-04: With a limit in force, `listMyBoardIds` answers whether up to 500 names are blocked in one call

**File:** `app/actions/account.ts:195, 222`
**Issue:** A signed-in caller can hand the action 500 names and learn which ones the Shop's word rule blocks. Saving
and renaming already told a shaper this one name at a time, so nothing new is revealed, only faster. Signed-in only,
and the names are capped at 500 of 200 letters by `parseImportNames`.
**Fix:** None needed; noted so it is a known choice. If the word list is ever meant to be hard to map, cap or
rate-limit this call.

### IN-05: The guarded insert leaves a new board's lock empty where the old insert wrote "not locked"

**File:** `lib/db/board-writes.ts:90-99` against `app/actions/account.ts:367` and `app/design/actions.ts:551`
**Issue:** The guarded insert does not name the `locked` column, so a board written with a limit in force holds an
empty lock, while the same board written with no limit holds `false`. Every reader I could find treats the two
alike (`is not true` in the writes, `=== true` in `lib/models/rack-models.ts:164` and
`lib/models/board-export.ts:98`), so nothing behaves differently today.
**Fix:** Add `locked` with `false` to the guarded insert so both paths write the same row, or leave it and keep
every future check on `is not true`.

### IN-06: At `interim`, two small things are not byte-for-byte as before

**File:** `app/actions/account.ts:206`; `lib/models/rack-models.ts:154-161`
**Issue:** Neither is a count, a new word or a refusal, so I read the "exactly as before" rule as kept, but they are
differences and the live site runs them:
- `listMyBoardIds` (the import preview's one read) now reads the account's plan record once through
  `resolveEntitlements()` even when no limit is in force. It cannot throw, and its answer is not used then.
- A saved board's card numbers (length, widths, litres) are now worked out on the server and travel with the rack
  instead of being worked out in the browser (D-19). Same function, same input, so the same numbers; a board whose
  numbers can't be worked out is now left off the rack on the server, where before the page did it.
**Fix:** None needed. If the first is unwanted, read the plan only after the cheap signed-in check and skip it when
the switch says no limit can apply.

---

_Reviewed: 2026-12-28T03:37:14Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
