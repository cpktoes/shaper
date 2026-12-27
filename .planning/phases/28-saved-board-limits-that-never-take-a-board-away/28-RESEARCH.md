# Phase 28: Saved-Board Limits That Never Take a Board Away - Research

**Researched:** 2026-12-27
**Domain:** Per-account row limits on Neon HTTP + Drizzle, refusal paths through Server Actions to Base UI windows, rack performance
**Confidence:** HIGH on the code facts and the measurements; MEDIUM on the counting design (reasoned from Postgres docs and built with a fake client, not yet run against a real database)

How to read the tags: `[VERIFIED: path:lines]` the file was opened this session; `[MEASURED]` a number taken this session; `[CITED: url]` official documentation; `[ASSUMED]` not proven.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Carried forward, not reopened
- **The numbers:** FAIR 3 boards, all public; GOOD 25, up to 5 private; EPIC 100, all of which may be private. They live in `LIMITS` in the tier table and nowhere else. The founder may change EPIC's private count later (27-CONTEXT D-33).
- **How a new board starts:** FAIR and GOOD public, EPIC private (25-CONTEXT D-16). A GOOD shaper makes a board private from the rack.
- **An unreadable plan never reads as a lower one** (27-CONTEXT D-16): no limit is claimed and nothing is refused for a limit; a new save stops with "try again", as today.

#### Reaching the limit
- **D-01: A shaper with no room can still open and shape any board.** Presets, Open as a Copy, Open a board file and Open as a Board all open as usual. A thin strip at the top of the design pages, in the manner of the sign-in strip visitors see, says the rack is full ("Your rack is full: 3 of 3 boards saved."), with See Plans, and can be dismissed. It shows for a board that has never been saved, never while a saved board is open, because saving over that one still works.
- **D-02: Pressing Save on a new board at the limit opens a window that explains it.** It says how many the plan saves, how many they have, and the two ways to make room: delete a board, or the next plan up and its number. It says the board stays open here. Buttons: See Plans, Go to My Boards, Save as a File, Not Now. EPIC has no plan above it, so its window has no See Plans. Duplicate at the limit opens the same window, worded for a copy.
- **D-03: The window offers Save as a File.** The never-saved board downloads as the app's own board file, the one Open a board file already reads. Today only a saved board can be kept that way. The founder accepted that extra boards can be kept as files for free.
- **D-04: Save over a saved board, Rename, Lock and Delete are never limit-checked**, whatever the count.

#### Seeing the count
- **D-05: The Board Rack's heading counts against the plan.** FAIR and GOOD always: "2 of 3 boards", "12 of 25 boards". EPIC keeps the plain "37 boards" until it has 90, then "94 of 100 boards". GOOD's "2 of 5 private boards used" (27-CONTEXT D-29) stays beside it.
- **D-06: The box that names a new board says which one it will be, every time.** "This will be board 2 of 3." The founder chose every time over only the last one. It sits with the Shop line already there (27-CONTEXT D-31, D-32) and must not make the box jump when the number arrives. If the count can't be read, the line is left out rather than guessed.

#### Private boards on GOOD
- **D-07: At 5 of 5 the menu row stays as it is, and pressing it opens a window.** "All 5 private boards are used", with both ways forward: make another public or delete one, or EPIC, where every board can be private. No padlock on the row, because GOOD does have private boards. Nothing changes on the board.
- **D-08: Making a board public asks first only when it couldn't be made private again.** That is a GOOD shaper holding more than 5 private boards, for example after dropping from EPIC: "You have 20 private boards and GOOD keeps 5. You won't be able to make this one private again until you're under 5." At 5 or fewer it switches at once, as now. FAIR keeps its own one-way box.

#### Import my designs
- **D-09: When a file holds more new boards than fit, the shaper ticks which to add.** The preview says how many the file has and how much room there is, lists the new boards with the first ones that fit already ticked, and never lets more be ticked than fit. When everything fits, Import is as it is today. Boards already on the account and left alone take no room; a copy takes one.
- **D-10: Import never makes a private board the plan has no room for.** Today a board the Shop can't show (a name it can't show, or no display name on the account) comes in private. With the switch on, FAIR is asked for a display name first, as Save does, and a board with a name the Shop can't show is left out and named. GOOD does the same once its 5 private boards are used. EPIC is unchanged.

#### After dropping a plan
- **D-11: Over the plan's number, the rack shows the plain count and one reassuring line.** "FAIR saves 3 boards. You keep all 12, and they open, edit and print as before. To save a new one, get under 3 or see plans." Never "12 of 3 boards". It prints at the tier's level, so "print as before" must stay true for that shaper or be reworded.
- **D-12: Every board over the number behaves like any other.** It opens, edits, autosaves, renames, prints at the tier's level, saves as a file and can be deleted. Private boards stay private on any tier, and nothing in the database is written when a plan changes. — **Reversibility:** one-way — a board published or deleted by a plan change could never be taken back, so no code path may do it.

#### Folded Todos
- **Count private boards inside the write** (`2026-12-26-count-private-boards-inside-the-write.md`): the limit is the server's own count, never the figure the page shows. Its third item is already done.
- **Play "your plan could not be read" in a browser test** (`2026-12-25-play-an-unreadable-plan-in-a-browser-test.md`): a sixth, development-only stand-in, proven dead in a production build, then one walk of the locked screens and this phase's limits as that shaper.
- **Late answers about a board no longer open** (`2026-12-26-late-answers-about-a-board-no-longer-open.md`): a late Delete, a remembered name, and "Saving…" on the wrong board. All in the Save and Delete paths this phase changes.

### Claude's Discretion
- The exact words, which the founder sees at the look. Plain and short, tier names from the tier table. Wording above is a first draft except where quoted from an earlier decision.
- The server's rule in one pure, tested function, and the count taken inside the write itself, so nothing the page sends decides it. Two devices saving at the same instant may pass the limit by one; accept it or close it, and say which.
- What counts: every row the shaper owns, a board the founder hid included. Private means not public, so a private board that is also hidden counts as private.
- How a shaper gets a board in when D-10 leaves it out for its name. Renaming inside the file isn't practical, so give a real way: a name box in the list, or opening that board on its own.
- Locked boards: the way to make room must work when every board is locked (unlock, then delete).
- The strip's dismissal and how it shares its place with the sign-in strip.
- Success criterion 4: measure an account of 100 boards opening the home page on a phone, on a production build, and set the limit it must meet at plan time. If it fails, the fix is in this phase.

### Deferred Ideas (OUT OF SCOPE)
- **Do the boards a founder saved before launch use up their spaces?** FOUND-05 says a founder keeps them all, even over the number. As this phase builds it, a shaper with 12 older boards on FAIR keeps all 12 but can't save a new one until they are under 3. Whether those older boards should not count is for Phase 30 to ask the founder. Keep the counting rule in one place so it can change there.
- **More than 100 boards** — RACK-01.

### Reviewed Todos (not folded)
Twelve others matched on shared words only. The billing ones stay with Phases 29, 30 and 32; the `.brd`, testing and blank ones stay as quick tasks.
</user_constraints>

**From 28-SPEC.md (binds every task):** "With the switch off or at `interim`, every screen, word, save and import is exactly what it is today." [VERIFIED: 28-SPEC.md:17] No UI-SPEC by the founder's choice; existing looks are the pattern.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LIMIT-01 | FAIR up to 3 (all public); GOOD up to 25, up to 5 private; EPIC up to 100, private by default | Findings B, C: pure rule plus count inside the write under a per-owner lock; numbers stay in `LIMITS` |
| LIMIT-02 | Told plainly why and how to make room; server checks every path that creates a board | Findings A (three insert sites, all paths converge), D, E, F |
| LIMIT-03 | Dropping a plan never deletes, hides or publishes; only new boards blocked | Finding G: no code writes boards on a plan change; updates never re-insert and never write visibility |
| Criterion 4 | 100 boards opens home + Board Rack on a phone without a long wait, measured | Finding H: measured on a production build; today +3.3 s over 3 boards, a tried fix brings it to +1.0 s |
</phase_requirements>

## Summary

Boards are born in exactly three places (four `insert` statements) and turn private in exactly one later place. No plan change writes anything. So the phase is: one pure rule, one guarded write used by those sites, a refusal value that travels the path `blocked-name` already travels, and some words.

The count must be taken under a lock, not just "inside the statement". A lone conditional `INSERT ... WHERE (SELECT count(*)) < n` lets two devices both pass at READ COMMITTED. Send one `db.batch`: take a per-owner transaction advisory lock, then the conditional insert, then the copy-count bump guarded on the new row existing. No migration. The batch builds correctly with the installed Drizzle (checked with a fake client); the race itself still has to be proven on the development database, and the repo already has a script pattern for that.

Criterion 4: with 100 boards on an emulated mid-range phone the rack draws 3.3 s later than with 3, and the page freezes for 2.1 s. 95% of the per-board work is the litres sum, which the server already does and throws away. Passing the server's summary down with each board was tried in a scratch copy: the gap falls to 1.0 s and the freeze to 0.48 s.

**Primary recommendation:** Build `lib/entitlements/board-limits.ts` (pure) plus a lock-and-guarded-insert helper; keep today's plain statements for the no-limit case so off/interim cannot change; carry the refusal's numbers back from the server; send each rack board's summary with its snapshot.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| The limit rule | Pure module (`lib/entitlements/`) | -- | Testable like geometry; read by server and page |
| Enforcing the limit | API (Server Actions) | Database (lock + condition) | Only the server's own count may decide |
| Refusal window, strip, lines | Browser | API (numbers) | Words only; never decides |
| Counts for words | API (read route) and server page props | Browser | A route runs beside a save; a Server Action would queue |
| Import tick list | Browser | API (room, blocked names, per-row guard) | Blocked-word list is server only |
| Rack figures for 100 boards | Frontend server (SSR) | Browser (art only) | The expensive litres sum is done once |

## Project Constraints (from CLAUDE.md / AGENTS.md)

- This Next.js differs from training data: read `node_modules/next/dist/docs/` before writing code.
- Explain every change in plain English (commits, summaries).
- Geometry and formulas live in `lib/`, pure and tested; no inline formulas in components.
- Imperial/Metric is display only; no board data rewritten.
- Database: additive migrations go to production before the deploy. This phase needs **no migration**. Production is the founder's alone; agents never read, name or type the production connection file.
- Width picks the layout, pointer the control size, height the short-screen rules. Never conflate. Phone chrome is tightened under both the width and short-screen rules.
- 44-dot touch boxes on a coarse pointer.
- Desktop screenshot baselines are local only.
- `.claude/CLAUDE.md`: file changes go through a GSD workflow; stack is fixed (no substitutions).
- Tier names FAIR / GOOD / EPIC from `TIER_NAMES`, always caps.

## Standard Stack

No new packages. Everything needed is installed.

| Library | Version | Purpose here |
|---------|---------|--------------|
| next | 16.3.6 | Server Actions, the count route |
| drizzle-orm (neon-http) | 0.45.2 | `db.batch`, `db.execute(sql...)` |
| @neondatabase/serverless | 1.1.0 | HTTP transaction behind `db.batch` |
| @base-ui/react | installed | Dialog for the windows |
| vitest / @playwright/test | installed (Playwright 1.63.0) | tests |

### Alternatives Considered (for the counting write)

| Way | Holds with two devices at once? | Migration | Verdict |
|-----|--------------------------------|-----------|---------|
| Conditional `INSERT ... SELECT ... WHERE count < n` alone | No: both statements snapshot before either commits, so both pass (one over per extra racer) | none | Not enough on its own |
| Lock taken in a CTE of the same statement | No: the statement's snapshot is taken before the lock is granted | none | Reject |
| `db.batch`: check, then insert | No: nothing serialises the two | none | Reject |
| `db.batch`: per-owner advisory xact lock, then conditional insert | Yes: the insert is a new statement, so it takes a new snapshot after the lock is granted | none | **Use this** |
| `db.batch`: `SELECT ... FOR UPDATE` on the owner's `user_preferences` row | Yes, but the row is optional, so it must be upserted first | none | Works, more writes |
| Unique "slot" column | Yes | column + backfill; breaks accounts already over | Reject |
| SERIALIZABLE | Yes, with retries; drizzle's `batch` passes no isolation option | none | Reject |

## Package Legitimacy Audit

This phase installs no packages. **Removed:** none. **Flagged:** none.

## Architecture Patterns

### System Architecture Diagram

```
 Save button / name box / tab band      Rack: Duplicate, Make private       Import my designs
          |  (design-store)                        |                               |
          v                                        v                               v
     saveModel(null)                  duplicateModel / setModelPublic        importMyDesigns (25 a call)
          |                                        |                               |
          +--------- requireEntitlements() --------+-------------------------------+
                          | unreadable -> throw "try again" (nothing written)
                          v
                 limits in force? --- no (off / interim) ---> today's plain statement, unchanged
                          | yes
                          v
            [ early owner-scoped count ] --- full ---> { ok:false, reason, numbers }
                          |
                          v
        one db.batch:  lock(owner) -> guarded insert/update -> guarded copy_count + 1
                          |
              no row -----+----- row
                 |                |
      refusal value + numbers     ok
                 |
                 v
   store / rack -> one limit window (See Plans, Go to My Boards, Save as a File, Not Now)

 Read side (words only):  home page -> savedCount prop -> rack heading
                          design pages, name box -> GET count route -> strip, "board N of L"
```

### Recommended Project Structure

```
lib/entitlements/board-limits.ts      pure rule (imports ./tier-table only)     + test
lib/db/board-writes.ts                statements built from a `database` param  + exact-SQL test
components/limits/limit-copy.ts       all words                                  + test
components/limits/board-limit-*.tsx   provider (holds the refusal), window, window body view
components/limits/rack-full-strip.tsx mounted in app/design/layout.tsx after SignInBanner
scripts/check-board-limits.ts         the race proof on the development database
```

### Pattern 1: keep today's statement for "no limit"

When `limitsInForce(...)` is null, run the existing `db.insert(...)` / `db.update(...)` exactly as now. Only the limited branch calls `db.batch(...)`. This makes "off and interim are unchanged" true by construction, keeps the existing source pins in `lib/db/ownership.test.ts` passing, and keeps the fake db in `import-designs-action.test.ts` valid.

Keep the `db.batch(` call itself in the action body, with the statements built by the helper. `server-trust.test.ts` recognises a write only as `db.insert|update|delete|batch|execute(` in the action file or a call to a function in the same file that writes [VERIFIED: lib/entitlements/server-trust.test.ts:362 `const DATABASE_WRITE = /\bdb\s*\.\s*(?:insert|update|delete|batch|execute)\s*\(/;`]; moving the write wholly into `lib/db/` makes `saveModel` look like it writes nothing.

### Pattern 2: a refusal is a value carrying the server's numbers

`{ ok: false, reason: "board-limit", room: { saved, limit, tier } }`. The window then needs no fetch and no client hand-off (which can be stale right after a sign-in).

### Anti-Patterns to Avoid
- Reading the count, deciding in JavaScript, then inserting with no guard.
- Gating a limit on `privateBoards` alone: today's answer for a non-Pro is `limits: { savedBoards: null, privateBoards: pro ? null : 0 }` [VERIFIED: lib/entitlements/reader.ts:115]. Gate on `savedBoards !== null`.
- Claiming limits for an unreadable plan: the reader still returns free's numbers with `unreadable: true`.
- A dialog inside `Menu.Popup` (keys are eaten by typeahead).

## Findings by question

### A. Every way a row is made or turned private

Search of `app`, `lib`, `components` for writes on `models` [VERIFIED: grep + each file opened]:

| Site | What | Returns today | Caller | Stand-in twin |
|------|------|---------------|--------|---------------|
| `app/design/actions.ts:215-218` `saveModel` first save | insert (in a batch with `copyCountIncrement` for a Shop copy) | `{ok:true,id,isPublic}`; `{ok:false,reason:"blocked-name"\|"no-display-name"}`; throws signed out | `design-store.tsx:2110-2140` `saveForFirstTime` | **none** |
| `app/design/actions.ts:388` `duplicateModel` | insert | `{id,saved:true}` / `{saved:false,reason}`; throws signed out | `board-rack.tsx` `handleDuplicate` | **none** |
| `app/actions/account.ts:189` `importMyDesigns` keep-id | insert, `onConflictDoNothing` | counted in `{imported,added,alreadyThere,copies,failed}` | `import-designs-section.tsx` `handleImport` | **none** |
| `app/actions/account.ts:196` `importMyDesigns` fresh | insert | same | same | **none** |
| `app/design/actions.ts:535` `setModelPublic` | update `.set({ isPublic })`, the only later turn to private | `{ok:true}` / `ShopRefusal` | `board-rack.tsx` `handleTogglePublic`, `handleMakePublicConfirm` | `standInPublicContext` / `saveStandInPublic` |

Other writes (`:92` preferences, `:254` save over, `:323` rename, `:424` delete, `:465` lock, `lib/db/shop-writes.ts` hide/unhide, `lib/db/copy-count.ts`, `lib/db/account-deletion.ts`) create no board and set none private.

- **No update path re-inserts.** A save over a board deleted on another device throws "Couldn't find that board."; rename the same.
- **A first save whose answer is lost:** `modelId` stays null, so pressing Save again inserts a second row. `firstSaveRef` only joins a save still in flight [VERIFIED: design-store.tsx:2108-2142]. It uses a second space; at the limit the retry is refused and the window says full although the board is saved (the rack shows it). Pre-existing; fixing needs a client-chosen id and an ownership check on conflict. Recommend: leave, and note it.
- Every other "way in" (preset, Open as a Copy, Open a board file, Open as a Board, a board unlinked because another account signed in) ends in `saveModel`'s first save.

### B. Counting inside the write

**Recommendation: close the race (do not accept one over).** One batch, for inserts:

```sql
-- 1
select pg_advisory_xact_lock(hashtextextended($owner, 0));
-- 2  (the private line only when the new board is private)
insert into "models" (id, clerk_user_id, name, snapshot, is_public, started_from_id, started_from_name)
select $newId::uuid, $owner, $name, $snapshot::jsonb, $isPublic, $fromId, $fromName
where (select count(*) from "models" where clerk_user_id = $owner) < $savedCap
  and (select count(*) from "models" where clerk_user_id = $owner and not is_public) < $privateCap
returning id;
-- 3  only for a Shop copy
update "models" set copy_count = copy_count + 1
where id = $originalId and is_public and hidden_at is null
  and exists (select 1 from "models" as made where made.id = $newId::uuid);
```

- `$newId` is `crypto.randomUUID()` on the server, so statement 3 can name the row. Omitted columns have defaults (`created_at`, `updated_at` `defaultNow()`, `copy_count` default 0) [VERIFIED: lib/db/schema.ts:100-134].
- Why it holds: "Read Committed mode starts each command with a new snapshot" and a command sees its own transaction's earlier writes [CITED: https://www.postgresql.org/docs/current/transaction-iso.html]. Transaction-level advisory locks are released at commit or rollback [CITED: https://www.postgresql.org/docs/current/explicit-locking.html].
- The driver: `db.batch` calls `client.transaction(builtQueries, {arrayMode, fullResults})`, no isolation option [VERIFIED: node_modules/drizzle-orm/neon-http/session.js], so the database default applies. That it is READ COMMITTED here is `[ASSUMED]`; the race script should print `show transaction_isolation`.
- Drizzle: `db.execute(sql...)` returns a `PgRaw`, which `db.batch` accepts. **Checked** with a fake Neon client: the three statements went out as one transaction with the parameters shown; no database was touched. The query-builder form `insert().select(sql)` also works but names every column in order, so `db.execute` with the named columns above is the sturdier one.
- **Going private** (`setModelPublic(id,false)`), same lock, then:

```sql
update "models" set is_public = false
where id = $id and clerk_user_id = $owner
  and (is_public = false or (select count(*) from "models" as mine
                              where mine.clerk_user_id = $owner and not mine.is_public) < $privateCap)
returning id;
```

  An already-private board passes (no false refusal on a double press). No row back: add an owner-scoped read (third statement) to tell `private-limit` from `not-public`. Put this in its own branch above the existing `db.update(`; an ownership test pins the existing update's `where` as exactly id and owner [VERIFIED: lib/db/ownership.test.ts:580-587].
- **Telling "limit reached" from other empties:** errors throw, so an empty conditional insert means only "no room". In import's keep-id insert an empty answer is ambiguous (id clash or no room): fall through to the fresh insert as today; if that one is empty too, it is room.
- Also do an **early count** before the display-name and blocked-name checks, so a full shaper is never asked for a name and then refused. The guard in the batch remains the only thing that decides.
- **No migration.** `models_clerk_user_id_idx` already serves the counts.
- **Ownership tests:** `db.execute` is not scanned by `ownership.test.ts` (it matches `db.(select|insert|update|delete)`), so the helper needs its own exact-SQL test that every statement carries the owner (the idiom of `lib/pro-files/cap-store.ts`, which takes `database` and never imports the client).
- No local Postgres, `pg_ctl`, Docker or embedded Postgres was found on this machine, so the race was **not** run. Prove it with `scripts/check-board-limits.ts`, copying `scripts/check-pro-file-cap.ts`: run with `npx --no-install vercel env run -- npx --no-install tsx scripts/...`, development only, invented owner id, fire many pairs of guarded inserts at cap-1, assert exactly one of each pair lands, delete the rows, read back zero. A control run without the lock shows the script can see the race.

### C. The rule as one pure function

Location `lib/entitlements/board-limits.ts`, importing only `./tier-table` (add it to `purity.test.ts`).

```ts
/** Null means "claim and refuse nothing": switch off or interim, signed out, or the record unread. */
export function limitsInForce(e: {
  limits: { savedBoards: number | null; privateBoards: number | null };
  unreadable: boolean; signedIn: boolean;
}): { savedBoards: number; privateBoards: number } | null;

export type BoardRefusal = "board-limit" | "private-limit";
export function newBoardRefusal(limits, counts: { saved: number; private: number }, isPublic: boolean): BoardRefusal | null;
export function goingPrivateRefusal(limits, otherPrivates: number): "private-limit" | null;
export function asksBeforePublic(limits, privates: number): boolean;   // privates > privateBoards > 0
export function headingCount(limits, tier, saved): "plain" | "of-limit" | "over";
export function nextTierOf(tier: TierId): TierId | null;               // null for EPIC
```

The numbers: `free: { savedBoards: 3, privateBoards: 0 }, low: { savedBoards: 25, privateBoards: 5 }, high: { savedBoards: 100, privateBoards: 100 }` [VERIFIED: lib/entitlements/tier-table.ts:93-95].

What counts (one place for Phase 30): **saved** = every row the owner has, hidden included; **private** = `is_public = false`, hidden included. Put both SQL predicates in one function in `lib/db/board-writes.ts` used by the guard and by the count read. Today's `countPrivateBoards` follows the rack's mark and skips a hidden-private board [VERIFIED: lib/db/queries.ts, `countPrivateBoards`]; change it.

Who gets numbers:

| Switch / view | Signed out | Readable record | Unreadable record |
|---|---|---|---|
| off, Preview (forced off), view live-today | no limit | no limit | no limit |
| interim, view live-interim | no limit | no limit | no limit |
| on, or view free/low/high | no limit claimed (`signedIn` false) | the tier's numbers | **no limit claimed**; writes throw |

The full table with the switch on:

| Tier | saved | private | New public | New private | Going private | Making public |
|---|---|---|---|---|---|---|
| FAIR | 0-2 | any | ok | n/a (never starts private) | `not-premium` as today | ok |
| FAIR | 3 or more | any | `board-limit` | n/a | `not-premium` | ok |
| GOOD | 0-24 | 0-4 | ok | (import only) ok | ok | ok |
| GOOD | 0-24 | 5 or more | ok | `private-limit` | `private-limit` | ok; asks first if >5 |
| GOOD | 25 or more | 0-4 | `board-limit` | `board-limit` | ok | ok |
| GOOD | 25 or more | 5 or more | `board-limit` | `board-limit` | `private-limit` | ok; asks first if >5 |
| EPIC | 0-99 | any below 100 | ok | ok | ok | ok |
| EPIC | 100 or more | any | `board-limit` | `board-limit` | ok unless 100 already private | ok |

Save over, rename, lock, delete: never checked (D-04).

Unreadable record (switch on): first save throws "Couldn't check your account just now. Try again." [VERIFIED: lib/entitlements-server.ts:56] and the Save UI shows its ordinary failure line; Duplicate shows "couldn't duplicate"; Import ends in its failed/partial line; going private throws and the rack shows its toggle-failed pill; making public is not tier-gated and still works (the rack hides the Shop row anyway, 27 D-24).

### D. Where the page learns the count

- **Home page:** `app/page.tsx` already holds `rows` from `listModels`. Pass `savedCount={rows.length}` down (it includes a row too damaged to draw, which the server counts too). The heading today uses `boards.length`, which includes the never-saved board standing on the rack [VERIFIED: board-rack.tsx:694-695]; with limits in force use `savedCount`, otherwise leave `boards.length` alone. The private figure stays the rack's own `shopOf === "private"` count (it updates at once on a toggle).
- **Design pages and name box:** extend `/api/private-boards` to answer `{ used, saved }` (rows count and non-public count from one select of `isPublic`). It is a route on purpose: "Next.js sends a page's Server Actions one at a time" [VERIFIED: app/api/private-boards/route.ts header; CITED: node_modules/next/dist/docs/01-app/02-guides/server-actions.md]. Existing readers ignore the extra field. If the route ever reads the tier, `server-trust` rule 4 makes it stop on unreadable first.
- **When to ask:** only when `limitsInForce` (hand-off) is not null. Off and interim make no request. Name box: each time it opens (today's `usePrivateCount` pattern; widen its condition from "counted private allowance" to "limits in force"). Strip: when `modelId === null` and not dismissed; `app/design/layout.tsx` stays mounted across design screens, so this is about one request per visit, plus one whenever `modelId` returns to null, the hand-off's `signedIn` changes, or (optional) the tab becomes visible. A delete happens on `/`, so coming back remounts and re-asks.
- **"Never saved" across reload, copy, file, `.brd`, preset:** all are `modelId === null`. A reload restores a saved board in a microtask after first paint [VERIFIED: design-store.tsx:2225-2250]; because the strip renders only after its fetch answers, the restore has already happened. Render on `answer && modelId === null`, never on the answer alone.
- **Sharing the sign-in strip's place:** the sign-in strip needs signed out, this one needs signed in, so never both. The iPhone toolbar tip can stand with either. Copy the sign-in strip's markup (36 dots, `data-print-hide`, the overflowing 32/44 dismiss square) and `sessionStorage` dismissal. On a phone use `max-shell:px-3` and check one line at 360 and 390 dots; on a short screen it takes 36 of about 340 dots, so dismissal matters. Server render shows nothing (no flash).

### E. The refusal's path to the window

1. **Types that grow:** `SaveModelResult` (today `| { ok: false; reason: "blocked-name" | "no-display-name" }` [VERIFIED: app/design/actions.ts:116-118]); `DuplicateModelResult.reason`; `SetModelPublicResult` (= `{ ok: true } | ShopRefusal`; add `"private-limit"` to `ShopRefusalReason`, whose members are `"blocked-name" "no-display-name" "signed-out" "not-founder" "not-premium" "not-public" "own-board" "too-many-reports"` [VERIFIED: lib/shop/shop-refusal.ts:13-21]); `ImportMyDesignsResult` (left-out list).
2. **Classes:** add `BoardLimitError` beside `BlockedNameError` and `NoDisplayNameError`.
3. **Branches that would mislead if missed:**
   - `saveForFirstTime`: any refusal that is not `no-display-name` is thrown as `BlockedNameError` [VERIFIED: design-store.tsx:2120-2125]. A limit would read "that name can't be shown".
   - `handleDuplicate`: the same fall-through to `SHOP_COPY.blockedName` [VERIFIED: board-rack.tsx:350-359].
   - `handleTogglePublic`: add `private-limit`, else it shows toggle-failed.
   - `performSave` treats any `!ok` as failure; updates are never refused, so no change.
   - `SaveButton.settleFirstSaveFailure` and `BoardNamePrompt.handleSubmit`: treat `BoardLimitError` like `NoDisplayNameError` (close or stay quiet).
   Use an exhaustive `switch` with a `never` check at these sites.
4. **Who owns the window:** one small provider mounted in `app/layout.tsx` next to `DisplayNameDialog`, inside the design provider, holding `{ kind: "save" | "copy" | "private", numbers, name, fields } | null`. The store and the rack call `showLimit(...)`. It then serves Save, the tab band's name, the save after sign-in and the save after picking a name, Duplicate and the rack menu. It is never inside `Menu.Popup`; the name box closes as the window opens (the same hand-over `NoDisplayNameError` does today). Add it to the rack's `frozen` test. A refusal for a board no longer on screen is dropped by the existing `boardOnScreenRef` check; keep that.
5. **Save as a File:** carry the sent `fields` and `name` in the window's state and call `downloadBoardFile(name, fields)` synchronously in the button's `onClick`, so Safari keeps the tap. It needs only a name and `DesignSnapshotFields`: no id, dates, brand, photo or private flag [VERIFIED: components/setup/board-file-download.ts, lib/models/board-file.ts]. An empty name gives the file "Untitled Board". **[MEASURED]** all 100 stand-in boards plus one with no name came back through `readOneBoardFile` with every field identical. The one thing lost is the Shop memory `startedFromBoard`.
6. **Window buttons:** See Plans and Go to My Boards are client-side `Link`s that close the window first (the lock window's `leaveForPricing`), so the board stays in the store. EPIC: no See Plans (`nextTierOf` null). Focus starts on Not Now, as the lock window does.
7. **The name box line when full** must not say "board 4 of 3": say the rack is full, or leave the line out.

### F. Import

- **Today:** the page reads the file, asks `listMyBoardIds`, previews with `planImport` (add / already there / copies), then sends batches of up to 25 (`IMPORT_BATCH_MAX_BOARDS = 25`, 600,000 characters). A board with a blocked name or an account with no display name arrives private; an unreadable entry is named and skipped. The file may hold up to `RACK_ORDER_MAX_IDS = 500` boards [VERIFIED: lib/models/rack-order.ts:217].
- **Preview needs the server's word** (the blocked-word list is server only, held by `blocked-words.test.ts`). Extend `listMyBoardIds(names?)` to answer `{ ids, room: null | { saved, savedLimit, private, privateLimit, named, startsPrivate }, unshowable: boolean[] }`. Keep it one `select` (`id, isPublic`); a test pins exactly one [VERIFIED: lib/db/ownership.test.ts:509-513]. `room` is null when no limit is in force or the record is unread, and the preview is then today's. Cap `names` at 500 strings of 200 characters. No new exported action is needed (export lists are pinned).
- **First ones that fit** (pure, in `lib/account/import-designs.ts`): walk `plan.add` then copies in file order, keeping two budgets, total and private. A board goes public if the plan doesn't start private, a display name exists and the name is showable; otherwise it needs private room. Tick it if it fits both; skip (do not stop) if it only fails for privacy. Already-there boards cost nothing; a copy costs one. Everything fits and nothing unshowable: today's preview, unchanged.
- **Tick list on a phone:** a scrolling box (about half the screen) of checkbox rows at `coarse:min-h-11`, a count line above it ("7 of 40 chosen, room for 7"), unticked boxes disabled when the room is used. 200 to 500 plain rows need no virtualising. Send only the ticked entries; `importBatches` then works unchanged.
- **Server:** each write goes through the same guarded batch, so a half-finished import can never pass the limit, however many batches or devices. An empty answer is pushed to `leftOut: [{ name, reason: "room" | "name" | "private-room" }]`; `addImportTotals` and the done line grow it. Include `leftOut` only when limits are in force so today's result shape is unchanged. The one account select can read `isPublic` too, to label reasons.
- **D-10's way in for an unshowable name: a name box on that row.** The client sends the entry with the new `name`; the server already writes `write.name` into both the row and the design, so **no server change is needed for the rename**, and the server's own check still applies.
- **FAIR with no display name:** an inline field on the import section, saved through `useCommunity().save` (it returns the refusal reasons). Do not open `DisplayNameDialog`: the page lives inside Clerk's account panel, which keeps focus to itself [VERIFIED: import-designs-view.tsx header]. In practice every signed-in shaper with no name is already asked on page load, so this is a rare fallback; keep it small.
- Import files are on the never-locked list: they may not import `components/locks/*`, `lib/entitlements/lock`, `lockOf` or `useLock` [VERIFIED: lib/entitlements/enforcement.ts and enforcement.test.ts]. Use plain words and `board-limits.ts`.

### G. After a drop

No code writes boards when a plan changes: `account_entitlements` is written only by `scripts/move-hand-marks.ts`, and no statement on `models` is keyed to a plan.

A FAIR shaper with 12 boards, 4 private:

| Path | What happens | Limit check |
|---|---|---|
| Open, edit, autosave | works; the update never writes `isPublic` (pinned by test) | none |
| Rename, lock, unlock, delete | works; all boards locked: unlock from the rack menu, then delete | none |
| Save board as file, Export my designs | works | none |
| Print Overview Sheet and order form | works (FAIR) | none |
| Full Sized Template, Paper Saver, View Full-Size rail print | **padlocked** (`full-size-printing` is GOOD) | tier lock |
| One Long Sheet, STEP, 3D .dxf / `.brd` | EPIC / GOOD | server |
| Private board's menu | "one-way" Make public..., whose box says it can't be made private again | -- |
| Public board's menu | padlocked Make private (27 D-13) | tier |
| Shop page, copies by others | unchanged | none |
| Duplicate, save a new board, import | refused (`board-limit`) | yes |

**"Print as before" is false** for a former GOOD or EPIC shaper, and also for any free account that printed full size before charging began (interim gives it everything). Proposed: "FAIR saves 3 boards. You keep all 12, and they open, edit and save as before. To save a new one, get under 3 or see plans." (Open question 1.)

**A related edge:** a copy is public or private by the tier alone [VERIFIED: actions.ts `duplicateModel`, `const isPublic = !entitlements.has("private-by-default")`], so a GOOD or a FAIR-after-GOOD shaper duplicating a **private** board gets a **public** copy. Existing rule, but a drop makes it surprising (Open question 3).

Editing a private board as FAIR keeps it private on every save path: confirmed (first save is for new boards only; update, rename and lock never name `isPublic`).

### H. 100 boards on a phone

**What the home page does per board:** `listModels` reads every snapshot; `rackModelsFromRows` parses each and computes its figures (then throws them away); the page ships each whole parsed snapshot (about 5.5-7 K characters, 2.0-2.5 KB gzipped alone) to the browser; the client computes the figures again, in the server's render and again on the phone.

**[MEASURED] where the time goes** (tsx on this Mac, 100 boards): `parseSnapshot` 7-9 ms; `summarizeDesign` (the litres) **442 ms**; side profile + outline + rack art **21 ms**. The summary is 99 characters of JSON. Full figures including art are about 48 K characters per board, so do not ship art.

**Method.** No way exists to render a signed-in rack in a production build (stand-ins are dead there, by design). So: a scratch copy of the named source folders outside the repo, with one line changed (`rackStandInRouteEnabled` ignores `NODE_ENV`), fake keys, `npm run build`, `next start -p 3201`, Playwright Chromium as a Pixel 7, cache off, external requests blocked, three runs each, medians. "Phone" = CPU 4x slower, 1.6 Mbps down, 150 ms latency. "Heavy" = every board carries a maker's blank. "Drawn" = every board's outline path is on screen. The scratch copy was removed and the server stopped.

| Profile | Boards | HTML | Server first byte | Rack drawn | Longest freeze | Swipe frame |
|---|---|---|---|---|---|---|
| Phone, today, ordinary | 3 / 25 / 100 | 120 / 186 / 396 KB | 0.15 / 0.43 / 1.11 s | 4.9 / 5.6 / **7.8 s** | 0.26 / 0.55 / **1.96 s** | 17 / 17 / 33 ms |
| Phone, today, heavy | 3 / 25 / 100 | 120 / 268 / 770 KB | 0.16 / 0.45 / 1.20 s | 4.9 / 5.7 / **8.2 s** | 0.25 / 0.60 / **2.07 s** | 17 / 17 / 33 ms |
| Phone, **with the summary passed down**, heavy | 3 / 25 / 100 | 121 / 271 / 782 KB | 0.13 / 0.25 / 0.79 s | 4.8 / 5.0 / **5.8 s** | 0.25 / 0.31 / **0.48 s** | 17 / 17 / 33 ms |
| No throttling, today, heavy | 3 / 25 / 100 | as above | 0.11 / 0.34 / 1.09 s | 0.5 / 0.8 / 2.0 s | 0.06 / 0.13 / 0.46 s | 17 ms |
| No throttling, with the fix, heavy | 3 / 25 / 100 | | 0.11 / 0.24 / 0.56 s | 0.5 / 0.7 / 1.0 s | 0.06 / 0.07 / 0.11 s | 17 ms |

Machine-speed check (2e8-step Node loop, ms before/after each run): 751/722, 775/719, 736/719, 768/841 -- the Mac was at a steady speed during the page timings. A later figures-only timing ran at 1031.

**Not included:** the database read of 100 rows, Vercel's own server, Clerk's script, the Shop shelf, a real phone. The stand-ins are nearly identical, so their wire size (39 KB at 100) is far too kind; real boards could reach about 230 KB, roughly 1 s more at 1.6 Mbps.

**Number to set in the plan** (relative, so it survives a slower Mac): on this profile, production build, 100 heavy boards
1. rack drawn no more than **2.0 s later than with 3 boards** (today +3.3 s, fails; with the fix +1.0 s), and
2. longest freeze **under 1.0 s** (today 2.1 s, fails; with the fix 0.48 s).

**Fix, in order:**
1. **Send the summary** (in this phase). `RackModel` gains `summary: DesignSummary`, filled in `rackModelsAndDrops`; `use-rack-boards.ts` uses it for saved boards and computes only the art (apply the same `holdOutlineToLength` first: split `rackBoardFigures` into its two halves). The unsaved board stays live. Looks identical. It is not a cached picture: the server works it out from the stored board on every request. No test pins the hook to `rackBoardFigures`.
2. If still short: compute art only for boards near the view (little to gain, 21 ms).
3. Then: ship a smaller model and fetch a snapshot on open (that is RACK-01 territory).

The measurement is worth keeping as `scripts/measure-rack.ts` (copy, flip the guard, build, serve, measure), plus a cheap source pin that the hook never calls `summarizeDesign` for a saved board.

### I. The unreadable-plan stand-in

How the picker works [VERIFIED: components/tier-picker.tsx, lib/entitlements/reader.ts, lib/entitlements-server.ts]: the picker writes cookie `shaper-tier-view`; `devTierView()` reads it only when `tierViewEnabled` (`nodeEnv !== "production" && flag === "1"`); `tierViewChoice` accepts only members of `TIER_VIEWS = ["free", "low", "high", "live-today", "live-interim"]` [VERIFIED: reader.ts:61].

Sixth view `"unreadable"`:
- `entitlementsFor`: answer `tieredAnswer("free")` (what a real unread record resolves to once the switch is on), so it works with the suite's `SHAPER_TIERS_LIVE: "0"`.
- `resolveEntitlementsNow`: when the view is `unreadable` and signed in (real session or brand stand-in), skip the record read and set `unreadable = true`; never use the stand-in's high record.
- Dead on Preview and production: both are `NODE_ENV=production` builds.
- Changes with it: `tier-picker.tsx` (a seventh choice button, "When my plan can't be read"), `reader.test.ts` (lines 394-414 list the views), `tier-picker-labels.test.ts:39`, `e2e/tier-picker.spec.ts:43` and its layout checks; extend `e2e/prod/tier-picker.spec.ts` with the cookie set to `unreadable` (nothing changes).
- Walks: no padlock anywhere; YOUR BRAND's line; the save box; One Long Sheet; the rack's Shop row (words only); plain "N boards" heading; no strip, no over line, no "board N of L".

### J. The three late-answer leftovers

1. **Late Delete and Rename** -- confirmed. `handleDeleteConfirm` does `if (modelId === deleted.id) setModelId(null);` and `handleRenameConfirm` does `if (renamingModel.id === modelId)`, both comparing the id captured at press time [VERIFIED: board-rack.tsx:313-337]; `setModelId` is unconditional [VERIFIED: design-store.tsx:1347]. Fix: store methods that name the board and check `openModelIdRef.current`, as `setOpenBoardLocked` does (`unlinkDeletedBoard(id)`, `noteBoardRenamed(id, name, locked)`). Add them to the exempt list in `design-store.test.ts:553`. Test: source pins that the rack calls them and the store guards; no delete stand-in exists for a browser walk.
2. **Remembered name** -- confirmed: `resumeSaveAfterName` holds only the name [VERIFIED: save-button.tsx:62, effect below]. Fix: hold `{ name, board }` and drop it if another board has the screen. The store must expose a board number (today `boardOnScreenRef` is a ref).
3. **"Saving..." on the wrong board** -- confirmed: `firstSaveInFlight` is a local boolean [VERIFIED: save-button.tsx:52]. Fix: key it (and `firstSaveError`, line 56, same fault) by the board number, exposed as state bumped where the ref is. Test: with `standInClerk`, a slowed stand-in first save, open another preset, expect an enabled "Save".

### K. Tests and tools

- Practice rack `/test-rack?boards=1..100`, save cookies `fail`/`slow`; `e2e/helpers/plan.ts` `asShaper(page,tier)` = tier cookie + brand stand-in; `e2e/helpers/clerk.ts` `standInClerk` makes the browser think it is signed in (the server still is not); `standInPrivateCountForRequest` answers the count route.
- Action tests use a fake db: `lib/db/import-designs-action.test.ts` mocks select/insert/update/delete only; the limited path needs `batch` and `execute`.
- **To walk the windows** add dev-only signed-out branches, as `setModelPublic` has: in `duplicateModel` and in `saveModel`'s first save, gated on the practice rack and a new cookie, answering through the same pure rule. Make the window body a plain view component so a Vitest render can check each variant.
- **What will break:**
  - Many `locks-*.spec.ts` walks run as FAIR on design pages and on `/test-rack`. If the stand-in count answered "full" by default, a 36-dot strip and a new heading line would appear in them. Make the stand-in's saved count, and the practice page's `savedCount`, **opt-in by cookie or query**; absent, answer nothing.
  - `e2e/save-box-lines.spec.ts` walks the save box per tier: the new line must not break its no-jump checks.
  - `rack-config.test.ts` and `board-rack*.spec.ts` pin `rackHeadingLine` with a plain count: keep that signature and words for "no limit".
  - `ownership.test.ts` pins (`db.insert(` order, `listMyBoardIds` one select) stay green if Pattern 1 is followed.
  - `reader.test.ts`, `tier-picker-labels.test.ts`, `tier-picker.spec.ts` (sixth view).
  - `design-store.test.ts` exempt list (new handlers).

### L. Security

| Entry | An attacker posts | Answer |
|---|---|---|
| `saveModel` | replayed or parallel first saves | guard under lock; at most the cap |
| `duplicateModel` | another shaper's id | owner-scoped source read; "Couldn't find that board." |
| `setModelPublic` | another's id; private on a full plan; a non-boolean | owner in `where`; guard; existing type check |
| `importMyDesigns` | 10,000 boards, ids of others, a private flag | 25 per call, 600 K characters; fresh id on clash; no flag accepted, tier decides; guard per row |
| `listMyBoardIds(names)` | huge name list | cap count and length; answers only yes/no per name (no more than a rename already reveals) |
| count route | any query string | takes nothing from the request; session id only |

No action takes a count, cap, tier or visibility-by-plan from the page. The lock key is a hash of the owner id: a collision only makes two shapers wait a moment. No rate limit is needed for this phase: the caps bound rows, and the request caps bound work.

### M. Contradictions

1. D-11 "print as before" is untrue (Open question 1).
2. D-01's strip and D-02's window must not say "12 of 3" either: over the number, say "FAIR saves 3 boards. You have 12."
3. D-06 cannot say "board 4 of 3" when full.
4. D-02's "Go to My Boards" makes no sense in the Duplicate window, which opens on My Boards (Open question 5).
5. D-10's "asked for a display name first" cannot be the app's usual pop-up on the Your data page (inline field instead); it is also nearly unreachable.
6. D-33 (27): if EPIC's private number is ever lowered below 100, a new EPIC board at that number would be refused `private-limit` with room left for public ones. Never publish it silently; leave a comment in the tier table. Not reachable today.
7. The heading count and the boards standing on the rack differ by one while a never-saved board stands there (Open question 2).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Serialising two saves | retry loops, a counter column | `pg_advisory_xact_lock` in the batch |
| Limit numbers | literals in UI or SQL | `LIMITS` |
| Count beside a save | a Server Action | the existing GET route |
| Strip, window | new looks | `sign-in-banner.tsx`, `plan-lock-dialog.tsx` |
| Board download | a new writer | `downloadBoardFile` |
| Stand-in plumbing | new mechanism | `rack-stand-in-server.ts` pattern (literal `process.env.NODE_ENV`) |

## Common Pitfalls

1. **A limit shown as a blocked name** (the two `else` fall-throughs in E3).
2. **Off/interim behaviour changing** through `privateBoards: 0` on today's free answer. Gate on `savedBoards`.
3. **Unreadable plan showing "12 of 3".** Everything goes through `limitsInForce`.
4. **A refused copy raising the original's count.** Statement 3 is conditional on the new row.
5. **Believing the conditional insert alone is atomic.** It is not at READ COMMITTED.
6. **Existing FAIR walks changing** because a stand-in answers "full" by default (K).
7. **Server-trust scan losing a write** moved entirely into `lib/db/` (Pattern 1).
8. **Heading from `boards.length`** counting the unsaved board and missing dropped rows.
9. **Phone strip wrapping to two lines** and taking more of the drawing.
10. **Window behind another dialog:** close the name box, confirm or menu first.

## Code Examples

The guarded copy-count bump (extends `lib/db/copy-count.ts`, today `and(eq(models.id, originalId), eq(models.isPublic, true), isNull(models.hiddenAt))`):

```ts
export function copyCountIncrement(originalId: string, onlyIfMade?: string) {
  return db.update(models)
    .set({ copyCount: sql`${models.copyCount} + 1` })
    .where(and(eq(models.id, originalId), eq(models.isPublic, true), isNull(models.hiddenAt),
      onlyIfMade ? sql`exists (select 1 from ${models} as made where made.id = ${onlyIfMade}::uuid)` : undefined));
}
```

The action's limited branch:

```ts
const room = limitsInForce({ limits: entitlements.limits, unreadable: false, signedIn: true });
if (room === null) { /* today's insert, untouched */ }
else {
  const id = crypto.randomUUID();
  const [, made] = await db.batch([lockOwner(db, userId), insertWithinRoom(db, { id, userId, ...row }, room), ...bump]);
  if (made.rows.length === 0) return { ok: false, reason: "board-limit", room: await countsFor(userId) };
}
```

## Runtime State Inventory

Not a rename or migration phase. Omitted. No schema change and no stored data change.

## State of the Art

`.planning/research/ARCHITECTURE.md` section 4.3 suggested the lone conditional insert and accepting one over. Finding B replaces that: closing it costs one statement in the same request. Its section 4.2 (GOOD starting private) is already superseded by 25 D-16.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The database's default isolation is READ COMMITTED (not changed on Neon) | B | Under repeatable read the lock would not refresh the snapshot; the race script must print it |
| A2 | The lock-then-insert batch holds under a real race (reasoned from docs, built with a fake client, never run) | B | Limit passed by one; the script is the proof |
| A3 | `hashtextextended` is available on the Neon Postgres version | B | Use `hashtext` |
| A4 | The emulated profile stands for a mid-range phone | H | Real phones slower or faster; a look on a real phone is the check |
| A5 | Real boards compress worse than stand-ins (estimate 230 KB at 100) | H | Transfer time differs by about a second |
| A6 | Focus moves cleanly from the closing name box to the limit window | E | Small focus fix; check in the browser walk |

## Open Questions (RESOLVED 2026-12-27)

| Question | Ruling |
|---|---|
| 1, the over-the-number words | "open, edit and save as before" (D-15) |
| 2, a never-saved board in the heading | not counted (D-16) |
| 3, duplicating a private board | the founder: ask first (D-13) |
| 4, full rack and no name yet | the founder: **the window at once**, against the recommendation below (D-14). The name-first path in findings D and E is withdrawn for a rack known to be full |
| 5, the refused copy's buttons | See Plans, Not Now (D-17) |

The questions as they were asked:

For the founder, each with a recommended answer:

1. **The over-the-number line says boards "open, edit and print as before". On FAIR they no longer print full size.** Recommended: "...they open, edit and save as before."
2. **A board you haven't saved yet stands on the rack. Does it count in "3 of 3 boards"?** Recommended: no, only saved boards.
3. **A GOOD or FAIR shaper who duplicates a private board gets a copy that is in the Shop (today's rule). Keep it silent?** Recommended: ask first ("The copy will be in the Shop") when the original is private.
4. **Rack full, and you press Save on a board with no name: ask the name first, or show the full-rack window at once?** Recommended: name first (the box already says the rack is full, and the name goes on the saved file). One path, and the server's count decides.
5. **The full-rack window for Duplicate opens on My Boards. Which buttons?** Recommended: See Plans, Not Now (the board's own menu already has Save board as file).

For the planner (not his): set the speed number as in H; close the race; rename-on-the-row for D-10.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | yes | 24.19.0 | -- |
| Playwright (Chromium) | walks, measurement | yes | 1.63.0 | -- |
| Vercel CLI + linked folder | race proof on development | CLI 60.1.3, `.vercel` present; sign-in not tried | -- | founder runs the script |
| Local Postgres / Docker | local race proof | no | -- | the development database script |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (node, `lib/**` and component source tests); Playwright |
| Config | `vitest.config.ts`, `playwright.config.ts` (port 3100), `playwright.prod.config.ts` (port 3107) |
| Quick run | `npx vitest run <files touched>` |
| Full | `npm test` ; `npm run test:e2e` ; `npm run test:e2e:prod` |

### Phase Requirements to Test Map
| Req | Behaviour | Type | Command | Exists? |
|-----|-----------|------|---------|---------|
| LIMIT-01 | rule table of C, including n-1, n, over | unit | `npx vitest run lib/entitlements/board-limits.test.ts` | Wave 0 |
| LIMIT-01 | exact SQL: lock, owner-scoped counts, guarded bump | unit | `npx vitest run lib/db/board-writes.test.ts` | Wave 0 |
| LIMIT-01 | race holds on a real database | script | `vercel env run -- tsx scripts/check-board-limits.ts` | Wave 0 |
| LIMIT-02 | each action refuses with numbers; no-limit path runs today's statement | unit (fake db) | `npx vitest run lib/db/board-limit-actions.test.ts lib/db/import-designs-action.test.ts` | partly |
| LIMIT-02 | first ones that fit; left-out totals | unit | `npx vitest run lib/account/import-designs.test.ts` | extend |
| LIMIT-02 | window, strip, heading, name-box line, private window, D-08 ask | e2e | `npx playwright test e2e/board-limits.spec.ts` | Wave 0 |
| LIMIT-03 | every `models` write site is listed; updates never name `isPublic`; save over/rename/lock/delete never ask the limit | source test | `npx vitest run lib/db/ownership.test.ts` | extend |
| D-16/27 | unreadable shaper walk; dead in production | e2e + prod | `npx playwright test e2e/unreadable.spec.ts` ; `npm run test:e2e:prod` | Wave 0 |
| Off/interim | no count request, no strip, plain heading, Import as today | e2e | in `board-limits.spec.ts` with `live-interim` and `live-today` | Wave 0 |
| Criterion 4 | the two numbers of H | script | `tsx scripts/measure-rack.ts` | Wave 0 |
| J1-J3 | named-board guards, forgotten name, right "Saving..." | source + e2e | `npx vitest run components/design` | extend |

### Sampling Rate
- Per task: the touched Vitest files.
- Per wave: `npm test` plus touched e2e specs.
- Phase gate: full `npm run test:e2e` once, then `npm run test:e2e:prod`, before any push.

### Wave 0 Gaps
- [ ] The test files marked above
- [ ] Unreadable view; stand-in count and refusal cookies
- [ ] `scripts/check-board-limits.ts`, `scripts/measure-rack.ts`
- [ ] `batch`/`execute` in the fake db

## Security Domain

### Applicable ASVS Categories (level 1)

| Category | Applies | Control |
|----------|---------|---------|
| V2 Authentication | yes | Clerk session id only; signed out refused |
| V3 Session Management | no change | Clerk |
| V4 Access Control | yes | owner in every statement; limits decided server side from the account record |
| V5 Input Validation | yes | existing `parseSnapshot`, `parseImportRequest` (zod), caps on the new `names` input |
| V6 Cryptography | no | `crypto.randomUUID` for a row id only |
| V11 Business logic | yes | per-owner lock against racing past a paid limit |

### Threat Patterns

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Parallel requests past the cap | Elevation | advisory lock + conditional write |
| Client-claimed count or tier | Tampering | no such parameter; `server-trust.test.ts` |
| Another shaper's board id | Info disclosure / Tampering | owner-scoped statements |
| Refused copy inflating a count | Tampering | bump conditional on the new row |
| SQL through raw statements | Tampering | drizzle `sql` parameters only; exact-SQL test |
| Guess-free publishing when record unread | Info disclosure | `requireEntitlements()` throws first |
| Dev stand-ins reachable live | Elevation | literal `process.env.NODE_ENV`; prod specs |

## Sources

### Primary (HIGH)
- Repo files opened this session: `app/design/actions.ts`, `app/actions/account.ts`, `lib/db/{schema,queries,copy-count,shop-writes,account-deletion,client,ownership.test}.ts`, `lib/entitlements/{tier-table,reader,enforcement,server-trust.test}.ts`, `lib/entitlements-server.ts`, `lib/shop/shop-refusal.ts`, `lib/account/import-designs.ts`, `lib/models/{rack-models,board-file,rack-stand-in}.ts`, `components/design/{design-store,save-button}.tsx`, `components/setup/{board-rack,board-name-prompt,use-rack-boards,use-private-count,swipe-rack}.*`, `components/account/*`, `app/{page,layout,test-rack/page}.tsx`, `app/api/private-boards/route.ts`, `scripts/check-pro-file-cap.ts`, `node_modules/drizzle-orm/neon-http/session.js`
- https://www.postgresql.org/docs/current/transaction-iso.html
- https://www.postgresql.org/docs/current/explicit-locking.html
- `node_modules/next/dist/docs` (server actions dispatch one at a time)

### Secondary (MEDIUM)
- `.planning/research/ARCHITECTURE.md`, `FEATURES.md`, `PITFALLS.md`; 25, 26, 27 planning files (searched, key decisions read)

## Metadata

**Confidence breakdown:**
- Code facts (A, E, G, J): HIGH -- read this session
- Counting design (B): MEDIUM -- documented behaviour, statements built, race not run
- Performance (H): HIGH for the relative figures on this profile; MEDIUM as a stand-in for a real phone
- Pitfalls: HIGH

**Research date:** 2026-12-27
**Valid until:** 2027-01-26

## Edge Coverage (for the SPEC)

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Boundary: one under, at, over each cap | LIMIT-01 | resolved | Table in finding C; unit tests |
| Two devices or tabs saving at once | LIMIT-01 | resolved | Per-owner lock in the batch; proof is the development script (not yet run) |
| Two devices making a board private at once | LIMIT-01 | resolved | Same lock around the guarded update |
| Hidden board, hidden and private | LIMIT-01 | resolved | Counts as saved; counts as private |
| Switch off, interim, Preview | all | resolved | Today's statements; no request, strip or new words |
| Record unreadable | LIMIT-01, LIMIT-02 | resolved | Writes throw; nothing claimed (`limitsInForce` null) |
| Signed out at a full rack, then signs in | LIMIT-02 | resolved | Server refuses with its own numbers |
| Stale count in another tab | LIMIT-02 | resolved | Server decides; words may lag until re-asked |
| First save's answer lost, pressed again | LIMIT-02 | dismissed | Pre-existing second row; nothing lost; rack shows it |
| Refusal arrives after another board took the screen | LIMIT-02 | resolved | Dropped, as other late answers are |
| Import: more than fit, copies, over 100 entries, half-finished | LIMIT-02 | resolved | Tick list; guard per row; left-out list |
| Import: unshowable name, no private room | LIMIT-02 | resolved | Left out and named; name box on the row |
| Every board locked at the limit | LIMIT-02 | resolved | Unlock from the menu, then delete |
| Over the number: strip, window, name box, heading wording | LIMIT-03 | resolved | Never "12 of 3" or "board 4 of 3" |
| Over the number: "print as before" | LIMIT-03 | unresolved | Founder's words (question 1) |
| Duplicate of a private board publishes a copy | LIMIT-03 | unresolved | Founder (question 3) |
| Never-saved board on the rack and the heading count | LIMIT-02 | unresolved | Founder (question 2) |
| 100 boards on a phone | Criterion 4 | resolved | Measured; fix 1 meets the proposed number in the scratch build |
| EPIC private cap lowered below its saved cap | LIMIT-01 | dismissed | Not reachable with today's table |

## Prohibitions (for the SPEC)

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| A plan change must not delete, hide, publish or write any board | LIMIT-03 | resolved | No such code today; source test lists every write site on `models` |
| The page must not supply a count, cap, tier or visibility that decides | LIMIT-01 | resolved | No parameter; `server-trust.test.ts`; action tests |
| No path may leave an account over a cap by creating or making private | LIMIT-01 | resolved | Guarded writes under lock; exact-SQL test and race script |
| Save over, rename, lock and delete must not be limit-checked | LIMIT-03 | resolved | Source test (D-04) |
| An unreadable plan must not be refused for a limit or shown one | LIMIT-02 | resolved | Unit and unreadable walk |
| Off and interim must not change any screen, word, save or import | all | resolved | Null-limit branch is today's code; `live-today` and `live-interim` walks |
| A board must not be made public because private room is used up | LIMIT-03 | resolved | Import and toggle refuse instead; unit tests |
| A refused copy must not raise the original's copy count | LIMIT-02 | resolved | Conditional bump; SQL test |
| A refusal must not change or discard the board on screen | LIMIT-02 | resolved | Store state untouched; walk |
| The page must not say "12 of 3" or "board 4 of 3" | LIMIT-03 | resolved | Wording function tests |
| Import and board-file files must not use lock parts | LIMIT-02 | resolved | Existing `enforcement.test.ts` |
| A private board must not be copied into the Shop without saying so | LIMIT-03 | unresolved | Founder (question 3) |
