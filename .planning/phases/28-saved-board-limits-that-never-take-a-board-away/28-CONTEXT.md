# Phase 28: Saved-Board Limits That Never Take a Board Away - Context

**Gathered:** 2026-12-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Each tier saves up to its number of boards and private boards, decided by the server wherever a board is made or turned
private. A shaper at the limit is told plainly why, how to make room, and keeps their work. Dropping a tier never deletes,
hides or publishes a board; only new boards are blocked.

All of it sits behind the go-live switch. With the switch off or at `interim` the live site looks and behaves exactly as
today: no count out of a number, no strip, no refusal, no change to Import.

Not here: checkout, trials and granted tiers (Phase 29), the founders' reward and what a founder's older boards count for
(Phase 30), the terms (Phase 31), more than 100 boards (RACK-01).

"The low tier" is GOOD ($6) and "the high tier" is EPIC ($15). FAIR is free.

</domain>

<decisions>
## Implementation Decisions

### Carried forward, not reopened
- **The numbers:** FAIR 3 boards, all public; GOOD 25, up to 5 private; EPIC 100, all of which may be private. They live in `LIMITS` in the tier table and nowhere else. The founder may change EPIC's private count later (27-CONTEXT D-33).
- **How a new board starts:** FAIR and GOOD public, EPIC private (25-CONTEXT D-16). A GOOD shaper makes a board private from the rack.
- **An unreadable plan never reads as a lower one** (27-CONTEXT D-16): no limit is claimed and nothing is refused for a limit; a new save stops with "try again", as today.

### Reaching the limit
- **D-01: A shaper with no room can still open and shape any board.** Presets, Open as a Copy, Open a board file and Open as a Board all open as usual. A thin strip at the top of the design pages, in the manner of the sign-in strip visitors see, says the rack is full ("Your rack is full: 3 of 3 boards saved."), with See Plans, and can be dismissed. It shows for a board that has never been saved, never while a saved board is open, because saving over that one still works.
- **D-02: Pressing Save on a new board at the limit opens a window that explains it.** It says how many the plan saves, how many they have, and the two ways to make room: delete a board, or the next plan up and its number. It says the board stays open here. Buttons: See Plans, Go to My Boards, Save as a File, Not Now. EPIC has no plan above it, so its window has no See Plans. Duplicate at the limit opens the same window, worded for a copy.
- **D-03: The window offers Save as a File.** The never-saved board downloads as the app's own board file, the one Open a board file already reads. Today only a saved board can be kept that way. The founder accepted that extra boards can be kept as files for free.
- **D-04: Save over a saved board, Rename, Lock and Delete are never limit-checked**, whatever the count.

### Seeing the count
- **D-05: The Board Rack's heading counts against the plan.** FAIR and GOOD always: "2 of 3 boards", "12 of 25 boards". EPIC keeps the plain "37 boards" until it has 90, then "94 of 100 boards". GOOD's "2 of 5 private boards used" (27-CONTEXT D-29) stays beside it.
- **D-06: The box that names a new board says which one it will be, every time.** "This will be board 2 of 3." The founder chose every time over only the last one. It sits with the Shop line already there (27-CONTEXT D-31, D-32) and must not make the box jump when the number arrives. If the count can't be read, the line is left out rather than guessed.

### Private boards on GOOD
- **D-07: At 5 of 5 the menu row stays as it is, and pressing it opens a window.** "All 5 private boards are used", with both ways forward: make another public or delete one, or EPIC, where every board can be private. No padlock on the row, because GOOD does have private boards. Nothing changes on the board.
- **D-08: Making a board public asks first only when it couldn't be made private again.** That is a GOOD shaper holding more than 5 private boards, for example after dropping from EPIC: "You have 20 private boards and GOOD keeps 5. You won't be able to make this one private again until you're under 5." At 5 or fewer it switches at once, as now. FAIR keeps its own one-way box.

### Import my designs
- **D-09: When a file holds more new boards than fit, the shaper ticks which to add.** The preview says how many the file has and how much room there is, lists the new boards with the first ones that fit already ticked, and never lets more be ticked than fit. When everything fits, Import is as it is today. Boards already on the account and left alone take no room; a copy takes one.
- **D-10: Import never makes a private board the plan has no room for.** Today a board the Shop can't show (a name it can't show, or no display name on the account) comes in private. With the switch on, FAIR is asked for a display name first, as Save does, and a board with a name the Shop can't show is left out and named. GOOD does the same once its 5 private boards are used. EPIC is unchanged.

### After dropping a plan
- **D-11: Over the plan's number, the rack shows the plain count and one reassuring line.** "FAIR saves 3 boards. You keep all 12, and they open, edit and print as before. To save a new one, get under 3 or see plans." Never "12 of 3 boards". It prints at the tier's level, so "print as before" must stay true for that shaper or be reworded. *(Reworded by D-15.)*
- **D-12: Every board over the number behaves like any other.** It opens, edits, autosaves, renames, prints at the tier's level, saves as a file and can be deleted. Private boards stay private on any tier, and nothing in the database is written when a plan changes. — **Reversibility:** one-way — a board published or deleted by a plan change could never be taken back, so no code path may do it.

### Rulings from planning research (2026-12-27)
The founder answered D-13 and D-14. D-15 to D-21 are planning defaults he is told of and sees at the look.
- **D-13: Duplicating a private board asks first when the copy would be public.** The founder's ruling. On GOOD and FAIR, a short box: "This board is private. The copy will be in the Shop." with Duplicate and Cancel. A copy of a public board goes straight through, and EPIC's copies stay private as now. Switch off or `interim`: as today.
- **D-14: A full rack shows the window at once, before any name is asked.** The founder's ruling. Save on a never-saved board opens D-02's window straight away; Save as a File then names the file "Untitled Board" when the board has no name. A count that looks full is asked afresh at the press, so a board deleted elsewhere is not still counted. When the page did not know, the name box opens as usual and the server's refusal opens the window.
- **D-15: The over-the-number line says "open, edit and save as before".** FAIR does not print full size, so "print as before" (D-11) is untrue: "FAIR saves 3 boards. You keep all 12, and they open, edit and save as before. To save a new one, get under 3 or see plans."
- **D-16: The rack's heading counts saved boards only.** A board not yet saved may stand on the rack and is not in the number.
- **D-17: The window for a refused copy has See Plans and Not Now.** It opens on My Boards already, and the board's own menu saves it as a file.
- **D-18: The race is closed, and nothing changes when no limit applies.** Two devices saving at once can never pass the limit: a per-owner lock and a guarded write in one batch, proven by a script on the development database. No migration. Off and `interim` run today's statements.
- **D-19: The speed to meet.** On the research's emulated phone and a production build, 100 boards are drawn no more than 2.0 s after 3 boards are, and the longest freeze is under 1.0 s. Today it is 3.3 s and 2.1 s; sending the server's own litres with each board gave 1.0 s and 0.48 s, and is this phase's fix.
- **D-20: No surface ever says "12 of 3" or "board 4 of 3".** Over the number the strip and the window say what the plan saves and how many they have.
- **D-21: A board Import leaves out for its name gets a name box on its row.** Typing a name the Shop can show makes it tickable. A shaper with no display name gives one in the import section itself, not in the app's pop-up.

- **D-22: Importing two or more new boards always shows the tick list.** The founder, 2026-12-27, on reading the plan check: "i dont mind a tick list for multi board imports". With the switch on and the plan readable, a file with two or more new boards (copies included) shows the list; when they all fit, all start ticked and Import can be pressed at once. One new board that fits comes in as today. A board with a name the Shop can't show that fits as private starts ticked, with a plain word that it comes in private, and has no name box. Switch off, `interim` or an unreadable plan: Import exactly as today. This widens D-09's "when everything fits, Import is as it is today".
- **D-23: A plan's name is followed by "plan" wherever a sentence names it.** The founder, 2026-12-27, on seeing the first pictures: "Let's call it the 'EPIC plan' and 'good plan' etc.", then "So when referring to an upgrade follow the plan name with plan." So "comes with the GOOD plan", "or the EPIC plan saves 100", "The GOOD plan is $6 a month", and a hover note reads "Trace a Photo: GOOD plan". It covers Phase 27's words as well as this phase's. Bare names stay where the name is itself a heading: the pricing cards' titles, the comparison table's columns, the founder's own picker, and Stripe's product names, which already say Plan. Built by plan 28-12.
- **D-24: The rack's private count keeps saying it as it is over the number: "6 of 5 private boards used".** The founder, 2026-12-27, offered a plain "6 private boards" instead: "No keep 6 of 5." So Phase 27's D-29 stands, and it is the one exception to D-20, which goes on holding for the saved-board count, the strip and every window.
- **D-25: Import says a board will be in the Shop, for one board too.** The final check found an imported copy of a private board went into the Shop unannounced on FAIR and GOOD. The founder, 2026-12-27: "Yes even one board gets a note." Said over Import whenever a board that fits would be public. This narrows D-22's "one new board that fits comes in as today" by that one line.

### Claude's Discretion
- The exact words, which the founder sees at the look. Plain and short, tier names from the tier table. Wording above is a first draft except where quoted from an earlier decision.
- The server's rule in one pure, tested function, and the count taken inside the write itself, so nothing the page sends decides it. Two devices saving at the same instant may pass the limit by one; accept it or close it, and say which.
- What counts: every row the shaper owns, a board the founder hid included. Private means not public, so a private board that is also hidden counts as private.
- How a shaper gets a board in when D-10 leaves it out for its name. Renaming inside the file isn't practical, so give a real way: a name box in the list, or opening that board on its own.
- Locked boards: the way to make room must work when every board is locked (unlock, then delete).
- The strip's dismissal and how it shares its place with the sign-in strip.
- Success criterion 4: measure an account of 100 boards opening the home page on a phone, on a production build, and set the limit it must meet at plan time. If it fails, the fix is in this phase.

### Folded Todos
- **Count private boards inside the write** (`2026-12-26-count-private-boards-inside-the-write.md`): the limit is the server's own count, never the figure the page shows. Its third item is already done.
- **Play "your plan could not be read" in a browser test** (`2026-12-25-play-an-unreadable-plan-in-a-browser-test.md`): a sixth, development-only stand-in, proven dead in a production build, then one walk of the locked screens and this phase's limits as that shaper.
- **Late answers about a board no longer open** (`2026-12-26-late-answers-about-a-board-no-longer-open.md`): a late Delete, a remembered name, and "Saving…" on the wrong board. All in the Save and Delete paths this phase changes.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### What this phase must deliver
- `.planning/ROADMAP.md` § Phase 28 — the goal and four success criteria
- `.planning/REQUIREMENTS.md` — LIMIT-01..03, and FOUND-05 for what comes next
- `.planning/todos/pending/2026-12-26-count-private-boards-inside-the-write.md`
- `.planning/todos/pending/2026-12-25-play-an-unreadable-plan-in-a-browser-test.md`
- `.planning/todos/pending/2026-12-26-late-answers-about-a-board-no-longer-open.md`

### Decisions this phase stands on
- `.planning/phases/25-one-tier-table-behind-every-check/25-CONTEXT.md` — D-01..D-04 (the switch), D-05..D-07 and D-18 (the dev picker), D-16 (GOOD starts public)
- `.planning/phases/26-pro-files-built-on-the-server/26-CONTEXT.md` — D-11 (the `interim` state)
- `.planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-CONTEXT.md` — D-07 (the lock window), D-13, D-16, D-24, D-28..D-33
- `.planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/` — the rack menu's words, live since 2026-12-27

### Research
- `.planning/research/ARCHITECTURE.md` §4 and §5 — where boards are inserted, the decision function, the counting insert, option A for a downgrade, the home page's cost. Superseded: §4.2 has GOOD's new boards starting private and a "save this one public" choice; D-16 of Phase 25 replaced that.
- `.planning/research/FEATURES.md` § "What happens when a shaper is over a limit"

### Design
- `.claude/skills/sketch-findings-shaper/SKILL.md` — the app's visual direction
- `CLAUDE.md` § Layout — width picks the layout, pointer the control size, height the short-screen rules

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/entitlements/tier-table.ts` `LIMITS`, and `useEntitlements().limits` (null means no limit: the switch off or `interim`).
- `components/setup/rack-config.ts` — `rackHeadingLine`, `countedPrivateAllowance`, `rackPrivateCountText`: the count's words and the rule for when it applies.
- `components/auth/sign-in-banner.tsx` and `lib/models/banner-dismissal.ts` — the pattern for D-01's strip.
- `components/locks/lock-copy.ts` and its window — the look for D-02 and D-07.
- `components/setup/board-file-download.ts` `downloadBoardFile` — D-03, today called for a saved board only.
- `app/api/private-boards/route.ts` and `components/setup/use-private-count.ts` — a count read beside a save without delaying it; D-06 needs the total the same way.

### Established Patterns
- A refusal is a value (`blocked-name`, `no-display-name` in `SaveModelResult`), turned into a thrown class in the store and words in the prompt. The limits join that path.
- `requireEntitlements()` throws when the record can't be read, before anything is written.
- Every statement is scoped to the owner, held by `lib/db/ownership.test.ts`. The Neon HTTP driver has no interactive transactions; `db.batch` and single statements only.
- Copy lives in `*-copy.ts` files held by tests.

### Integration Points
- Rows are made in three places only: `saveModel`'s first save and `duplicateModel` (`app/design/actions.ts`), and `importMyDesigns` (`app/actions/account.ts`), which has two inserts and is called in batches of up to 25, so the room left must be counted per batch.
- `saveModel`'s insert may run in a batch with `copyCountIncrement` for a Shop copy: a refused copy must not raise the original's count.
- Going private: `setModelPublic` (`app/design/actions.ts`), and its practice-rack stand-in (`lib/rack-stand-in-server.ts`).
- The rack: `components/setup/board-rack.tsx`, `rack-card-menu.tsx`. The save box: `components/setup/board-name-prompt.tsx`, `components/design/save-button.tsx`, `board-name-tab.tsx`. Import: `components/account/import-designs-section.tsx`, `lib/account/import-designs.ts`.

</code_context>

<specifics>
## Specific Ideas

- The founder picked from drawn examples of the strip, the "Your rack is full" window, the rack headings, the 5-of-5 window, the import list and the over-limit line. The wording and button order in the decisions above follow those pictures.

</specifics>

<deferred>
## Deferred Ideas

- **Do the boards a founder saved before launch use up their spaces?** FOUND-05 says a founder keeps them all, even over the number. As this phase builds it, a shaper with 12 older boards on FAIR keeps all 12 but can't save a new one until they are under 3. Whether those older boards should not count is for Phase 30 to ask the founder. Keep the counting rule in one place so it can change there.
- **More than 100 boards** — RACK-01.

### Reviewed Todos (not folded)
Twelve others matched on shared words only. The billing ones stay with Phases 29, 30 and 32; the `.brd`, testing and blank ones stay as quick tasks.

</deferred>

---

*Phase: 28-Saved-Board Limits That Never Take a Board Away*
*Context gathered: 2026-12-27*
