---
phase: 28
slug: saved-board-limits-that-never-take-a-board-away
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-27
# Two passes: plans 28-01 to 28-10 and 28-12 at 426cfcb6, then plan 28-11 at d8e9efeb.
---

# Phase 28 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited by gsd-security-auditor (Fable) at source `426cfcb6` against the phase start `06c197c3` (73 commits). The
> register was written at plan time, in the twelve plans' own threat models; nothing was added to it here. Paths are
> relative to the repo root. Audited at ASVS level 1 with the block set at high. Short names used below: `actions.ts`
> is `app/design/actions.ts`, `account.ts` is `app/actions/account.ts`, `board-writes.ts` is `lib/db/board-writes.ts`,
> `stand-in-server.ts` is `lib/rack-stand-in-server.ts`.
>
> In plain words: once charging starts, each plan saves up to its number of boards (FAIR 3, GOOD 25 with 5 private,
> EPIC 100). The server counts for itself, inside the same step that writes the board, and holds a lock on that one
> shaper while it does, so two phones saving at the same moment cannot both squeeze past. The page sends no count, no
> plan and no "make it public": a page edited by hand gets the same answer as an honest one. Nothing in the phase
> deletes, hides or publishes a board, and saving over, renaming, locking and deleting are never counted. The test-only
> stand-ins that play a full rack, and the picker's new "plan can't be read" view, answer nothing in a production
> build. With the switch off or at `interim`, which is the live site today, none of it runs. Every safeguard the
> twelve plans promised is in the code. Nothing here blocks the phase.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser to the board actions (`saveModel`, `duplicateModel`, `setModelPublic`) | A board id, a name, a design and a wish arrive. The plan, the count and whether a new board is public are the server's own | nothing new in; a refusal carries the caller's own counts and plan out |
| Browser to `importMyDesigns` and `listMyBoardIds` | Up to 25 boards a call, and up to 500 names to judge. The page may have been bypassed | boards and names in; the caller's own room and one yes or no per name out |
| Anyone to `/api/private-boards` | Anyone can ask; the answer is the caller's own two counts or nothing | nothing in; `{ used, saved }` or nulls out |
| Actions to Postgres | The count and the write are one transaction behind a lock on the owner | bound parameters only |
| Dev cookies to server | The picker's sixth view and the practice counts cookie are cookies any browser can send, to the live site too | honoured only outside a production build |
| A developer's shell to a database | `scripts/check-board-limits.ts` writes and removes rows | the development database only; refused before the database client loads |
| The measuring script to the machine | It copies source, builds and serves on this Mac | nothing outside; the copy is removed |
| Server render to the rack | Each board's card numbers now travel with it | the owner's own boards |
| A file the shaper chose to the page | Board names from a file are listed and typed over | drawn as text |
| A late answer to the page | An answer about a board that has left the screen | dropped by board |
| Branch to the live site | Nothing was pushed, merged to main or deployed by the phase | at `interim` no limit is in force |

---

## Threat Register

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|------------|--------|
| T-28-01 | 01 | Elevation of privilege | high | mitigate | The cap: `actions.ts:259`, `:266` (the one reader, then `limitsInForce`). The count: `:268`, and again inside the write, `:307-311` with `board-writes.ts:95-99`. The action takes the same four things it took at the phase start (`:210-215`). Tests `lib/db/board-limit-actions.test.ts:236-277`, `:279-337`; `lib/entitlements/server-trust.test.ts:606-611`. See UF-6 | closed |
| T-28-02 | 01 | Tampering (race) | high | mitigate | `board-writes.ts:68-70` (the lock on the owner), `:90-101` (the insert that writes only under the number), sent as one batch at `actions.ts:307-311`; a lost race is answered at `:312-319`. Exact SQL `lib/db/board-writes.test.ts:90-135`; `board-limit-actions.test.ts:340-360`. Real database: `scripts/check-board-limits.ts:177-187`, the orchestrator's run on record in 28-04-SUMMARY. Not re-run by the auditor | closed |
| T-28-03 | 01 | Tampering | low | mitigate | `board-writes.ts:112-124`, in the same batch at `actions.ts:310`; tests `board-writes.test.ts:150-156`, `board-limit-actions.test.ts:326`, `:351`; script step 7 at `:219-253` | closed |
| T-28-04 | 01 | Elevation of privilege | medium | mitigate | `stand-in-server.ts:331-334` (the build check, then the cookie), `:386-391`; `lib/models/rack-stand-in.ts:42-44`, `:285-293`. It can only refuse: `actions.ts:221-225`. Tests `lib/models/rack-stand-in.test.ts:594-607` (a production build answers nothing before a cookie is opened), `:678-687`; `board-limit-actions.test.ts:382-413`. Production build `e2e/prod/board-limits.spec.ts:60-100` (see UF-4) | closed |
| T-28-05 | 01 | Information disclosure | low | accept | AR-28-01. As built: `actions.ts:270`, `:313-318` (counted with the session's own id) | closed |
| T-28-06 | 01 | Denial of service | low | accept | AR-28-02. As built: `board-writes.ts:68-70` (keyed on the owner alone); no other advisory lock anywhere in the app (searched) | closed |
| T-28-07 | 01 | Tampering | medium | mitigate | `lib/entitlements/board-limits.ts:58-60`; `lib/entitlements-server.ts:173-176`, `:184-186`, asked before any count at `actions.ts:259`. Tests `lib/entitlements/board-limits.test.ts:46`, `board-limit-actions.test.ts:373` | closed |
| T-28-SC | 01 to 11 | Tampering | high | mitigate | `package.json` and `package-lock.json` are identical between `06c197c3` and `d8e9efeb` (the comparison prints nothing). Plan 11's source test uses the TypeScript compiler, already a dependency (`package.json:58`) | closed |
| T-28-08 | 02 | Elevation of privilege | medium | mitigate | `lib/entitlements-server.ts:89-97`, `lib/entitlements/reader.ts:194-196`; the view only marks the answer unreadable, `:129-138`. Tests `lib/entitlements-server.test.ts:613-645`. Production build `e2e/prod/tier-picker.spec.ts:123-159` (see UF-4) | closed |
| T-28-09 | 02 | Spoofing | high | mitigate | `lib/entitlements-server.ts:136-138`, `:152-153` (no pretend record is handed over in the view), `reader.ts:170`. Tests `lib/entitlements-server.test.ts:512`, `:566`, `:646`. `lib/entitlements/stand-in-source.test.ts` has no commit in the phase and ran green | closed |
| T-28-10 | 02 | Denial of service | low | accept | AR-28-03. As built: `reader.ts:209-211`; the picker is mounted only outside a production build, `components/app-settings-dialog.tsx:82`, `:402` | closed |
| T-28-11 | 03 | Elevation of privilege | high | mitigate | `actions.ts:508`, `:514-519`, `:530-535`. Tests `lib/db/board-limit-copy-private.test.ts:266-378`, `:636-639` | closed |
| T-28-12 | 03 | Elevation of privilege | high | mitigate | `actions.ts:703-714`, `board-writes.ts:133-145`; signature `actions.ts:673`. Tests `board-limit-copy-private.test.ts:380-475`, `:620-627`; `board-writes.test.ts:159-178`. Real database: script step 6 at `:203-217`, the orchestrator's run | closed |
| T-28-13 | 03 | Information disclosure | medium | mitigate | `actions.ts:490-493` (the owner-scoped read comes before any count), `:720-723` (no row: today's answer and no numbers). Tests `board-limit-copy-private.test.ts:513-537` | closed |
| T-28-14 | 03 | Information disclosure | low | mitigate | `app/api/private-boards/route.ts:30` (takes nothing), `:33-36`, `:43-46`. Tests `lib/private-boards-route.test.ts:92-176` | closed |
| T-28-15 | 03 | Tampering | medium | mitigate | `actions.ts:509`, `:534` (decided by the plan and passed through unchanged); `board-writes.ts:136-142` (a refused Make Private writes nothing). Tests `board-limit-copy-private.test.ts:348-367`, `:381`, `:641-647` | closed |
| T-28-16 | 03 | Elevation of privilege | medium | mitigate | `stand-in-server.ts:319`, `:386`, `:400`; they only refuse: `actions.ts:485-486`, `:688-691`. Tests `rack-stand-in.test.ts:594-607`, `:631-687`; `board-limit-copy-private.test.ts:539-600`. Production build `e2e/prod/test-rack.spec.ts:43-53` (see UF-4) | closed |
| T-28-17 | 04 | Tampering | high | mitigate | `scripts/check-board-limits.ts:113-125` (the guard, then the database client); `lib/pro-files/cap-check-guard.ts:36-57`. Tests `lib/db/board-limit-check-source.test.ts:72-86`, `lib/pro-files/cap-check-guard.test.ts:18-59` | closed |
| T-28-18 | 04 | Tampering | medium | mitigate | `lib/db/board-limit-check.ts:10`, `:19-21`; script `:127`, `:130`, `:258-269`. Tests `lib/db/board-limit-check.test.ts:20-33`, `board-limit-check-source.test.ts:111-155` | closed |
| T-28-19 | 04 | Information disclosure | medium | mitigate | `board-limit-check.ts:34-57`; script `:256`, `:275`. Tests `board-limit-check.test.ts:68-100`, `board-limit-check-source.test.ts:157-172` | closed |
| T-28-20 | 04 | Information disclosure | low | mitigate | Script `:142` (private rows), `:208` (public and hidden), `:222` with `:81-93` (the one listed row, a real preset, removed at `:260`). No test pins the hidden mark | closed |
| T-28-21 | 05 | Elevation of privilege | high | mitigate | `account.ts:284-287`, `:323-356` (each board its own batch: the lock, then the guarded insert); signature `:266`. Tests `lib/db/import-designs-action.test.ts:725-727`, `:743`, `:957`, `:1008` | closed |
| T-28-22 | 05 | Tampering | high | mitigate | `account.ts:322` (decided first), `:327-329` (left out with no write), `board-writes.ts:96`. Tests `import-designs-action.test.ts:836`, `:852`, `:868`; `lib/account/import-designs.test.ts:332-449` | closed |
| T-28-23 | 05 | Denial of service | medium | mitigate | `lib/account/import-designs.ts:395-408`; `account.ts:195`, `:222`. Test `import-designs-action.test.ts:695` | closed |
| T-28-24 | 05 | Denial of service | low | accept | AR-28-02. As built: `import-designs.ts:46`, `:210-216` | closed |
| T-28-25 | 05 | Information disclosure | low | accept | AR-28-01. As built: `account.ts:217-221` | closed |
| T-28-26 | 05 | Elevation of privilege | medium | mitigate | `account.ts:184-198`, `:268-274`, `:116-144` (no database, nothing written); `stand-in-server.ts:354-357`. Tests `import-designs-action.test.ts:1038-1159`, `rack-stand-in.test.ts:594-607`. Production build `e2e/prod/your-data-stand-in.spec.ts:56-76` (see UF-4) | closed |
| T-28-27 | 06 | Tampering | medium | mitigate | `lib/models/rack-models.ts:108`, `:150-162` (worked out from the stored row on every request; nothing cached). Tests `lib/models/rack-models.test.ts:400`, `:422` | closed |
| T-28-28 | 06 | Information disclosure | low | accept | AR-28-04 | closed |
| T-28-29 | 06 | Elevation of privilege | high | mitigate | `lib/models/rack-measure.ts:89-112`; `scripts/measure-rack.ts:150-151` (the scratch copy's file only), `:143` (no env file copied), `:119-133` (made-up keys). The real switch is unchanged, `lib/models/rack-stand-in.ts:42-44`; `?heavy=1` is read behind it, `app/test-rack/page.tsx:53-62`. Tests `lib/models/rack-measure.test.ts:100-124`, `rack-stand-in.test.ts:58`. Production build `e2e/prod/test-rack.spec.ts:28-35` | closed |
| T-28-30 | 06 | Tampering | low | mitigate | `scripts/measure-rack.ts:200-205` (stops what it started, by its own handle), `:393-417` (removes its folder, after Ctrl-C too). No automated test of the clean-up; exercised by the orchestrator's run (28-06-SUMMARY) | closed |
| T-28-31 | 07 | Tampering | medium | mitigate | The rack's only calls send a board id and a yes or no: `components/setup/board-rack.tsx:435`, `:592`, `:671`. The heading is words: `components/setup/rack-config.ts:100-101`. Tests `board-limit-copy-private.test.ts:620-627`; browser `e2e/board-limits-heading.spec.ts:167` | closed |
| T-28-32 | 07 | Information disclosure | medium | mitigate | `board-rack.tsx:424-427`; the server's own rules for a public board, `actions.ts:520-523`. Browser `e2e/board-limits-heading.spec.ts:282-349` | closed |
| T-28-33 | 07 | Repudiation | low | mitigate | `rack-config.ts:64-66`, `:100`; `app/page.tsx:103`. Test `components/setup/rack-config.test.ts:117-118` | closed |
| T-28-34 | 07 | Spoofing | low | accept | AR-28-05 | closed |
| T-28-35 | 08 | Tampering | medium | mitigate | No action receives a count. Every caller: `components/design/design-store.tsx:2163`, `:2214`; `board-rack.tsx:435`, `:592`, `:671`; `components/account/import-designs-section.tsx:103`, `:354`. Tests `components/limits/limits-source.test.ts:101-110`, `import-designs-action.test.ts:725-727` | closed |
| T-28-36 | 08 | Information disclosure | low | mitigate | The route as T-28-14; `components/design/rack-full-strip.tsx:53`, `:58-62`; `lib/models/banner-dismissal.ts:90-92`; `components/limits/board-limit-provider.tsx:66-74`. Tests `lib/models/banner-dismissal.test.ts:93-105`; browser `e2e/board-limits-strip.spec.ts:267` | closed |
| T-28-37 | 08 | Denial of service | low | mitigate | `rack-full-strip.tsx:53-57`; `board-limit-provider.tsx:86-105` (one request, never retried or polled). Browser `e2e/board-limits-strip.spec.ts:175`, `:267`, `:373` | closed |
| T-28-38 | 08 | Repudiation | low | mitigate | `components/design/use-rack-full-check.ts:82-92`; `board-limit-provider.tsx:107-113`; `design-store.tsx:2171-2174`. Tests `components/design/rack-full-check.test.ts:85`; browser `e2e/board-limits-strip.spec.ts:483` | closed |
| T-28-39 | 09 | Tampering | medium | mitigate | `components/account/import-designs-view.tsx:366`, `:597` (text), `:297` (a label, nothing that runs). No raw HTML anywhere under `components/account`, `components/limits`, `components/setup` or `components/design` (searched). No test feeds a name with markup in it | closed |
| T-28-40 | 09 | Elevation of privilege | low | mitigate | `lib/account/import-designs.ts:369-384`, used at `import-designs-view.tsx:134`, `:458`; the server decides every row again, `account.ts:323-356`. Tests `lib/account/import-designs.test.ts:451`, `import-designs-action.test.ts:743` | closed |
| T-28-41 | 09 | Information disclosure | medium | mitigate | `account.ts:195`, `:222` (one yes or no per name); `lib/shop/shop-source.test.ts:249-254` (the list's only importer is the checker, and the checker's importers are pinned). See UF-2 | closed |
| T-28-42 | 09 | Denial of service | low | mitigate | `import-designs-view.tsx:304-308` (asked when the box is left), `:338` (rows memoised), `:392` (rows off screen not laid out); `import-designs.ts:43`, `:395-408` | closed |
| T-28-43 | 10 | Tampering | medium | mitigate | `design-store.tsx:1403-1406`. Test `components/design/design-store.test.ts:834-886` | closed |
| T-28-44 | 10 | Tampering | low | mitigate | `components/design/save-button.tsx:82-83`, `:186-190`. Test `components/design/save-button-source.test.ts:44` | closed |
| T-28-45 | 10 | Denial of service | low | mitigate | `save-button.tsx:59-74`. Browser `e2e/late-answers.spec.ts:138`, `:168` | closed |
| T-28-46 | 11 | Tampering | high | mitigate | `lib/db/board-limits-source.test.ts`. The list of every statement that writes the boards table is at `:306-467`: 20 statements, the same 20 my own search of the code finds. It is held both ways at `:704-711`; only the seven listed files may write, `:713-718`; the table handed to anything unknown fails, `:720-722`; who may call each writer is listed at `:473-492` and held at `:735-744`. Files that react to a plan (everything under `app/api/webhooks/`, `lib/billing/`, `lib/entitlements/`, and five named files, `:556-563`) may reach no file that writes a board, `:755-757`. The one exception is at `:579`: the account webhook reaches the account-deletion file. That delete runs only for Clerk's "user deleted" message: `lib/clerk-webhook.ts:118-121` returns before it for every other message, and the case at `:759-780` holds five plan messages to no delete. No database rule deletes a board when another row goes (`lib/db/schema.ts:155` is the only cascade and it runs from a board to its ratings). The detectors are tried on made-up offenders, `:840-906`. 22 cases, green. What it would not catch is UF-7 | closed |
| T-28-47 | 11 | Tampering | high | mitigate | Checked by the auditor: nothing differs from the phase start `06c197c3` in `package.json`, `package-lock.json`, `drizzle/`, `lib/db/schema.ts`, either Playwright config, `vitest.config.ts`, `next.config.ts`, `proxy.ts`, `e2e/interim.spec.ts`, `lib/geometry`, or any `__fixtures__` or `-snapshots` folder. The runs are the plan's own, on record in 28-11-SUMMARY ("Nothing reaches the live site", "The gate, line by line"): `e2e/interim.spec.ts` passed unedited, and the eleven older specs gave 111 passed, 13 skipped. Two of those eleven (`e2e/save-box-lines.spec.ts`, `e2e/tier-picker.spec.ts`) had been edited by plans 28-08 and 28-02, for cases with the plans on, and the summary says so. No browser spec was run by the auditor | closed |
| T-28-48 | 11 | Elevation of privilege | high | mitigate | Same test. The Server Actions that insert a board or can set one private are found from their writes and must be exactly four, `:608-627`, `:786-795`. Each must ask the one reader, hand its answer unchanged to `limitsInForce`, write through a guarded statement behind the owner's lock, and keep today's plain statements after a limited branch that leaves, `:667-691`, `:797-799`. Rename, lock, delete and saving over name no part of the limit, `:801-815`. A made-up action that skips the limit is caught, `:887-906`. In the code: `app/design/actions.ts:261`, `:268`, `:308-314` (save), `:512`, `:518`, `:534-539` (copy), `:708`, `:714-719` (Make Private); `app/actions/account.ts:284-287`, `:323-362` (Import). The check's limits are in UF-7 | closed |
| T-28-49 | 11 | Repudiation | medium | mitigate | `28-WORDS.md` is in the phase folder: 11 screens, 120 rows, each with who sees it and what stood there before. `components/limits/phase28-words.test.ts:423-446` compares the page and the code both ways (a row missing, a row extra, or a word, a "who", a "before" or a note that differs), held at `:462-466`; every plain string of the limit's own copy file must be on the page, `:529-534`. Every key the phase added to the Import copy is on the list (checked by the auditor). Green. The list of what counts as a new word is written by hand in the test, and whether the founder has read the page is his walk (28-WALK.md, "The words") | closed |
| T-28-50 | 11 | Tampering | high | mitigate | `28-WALK.md:144-166` holds both proofs as text, with their commands and the orchestrator's results of 2026-12-27. 28-11-SUMMARY ("What the orchestrator still has to run") says the plan ran neither. The race script and its guard (T-28-17) are unchanged since the first audit. That the plan ran neither is its own statement; the repository cannot show it either way | closed |
| T-28-60 | 12 | Information disclosure | none given | mitigate | `e2e/interim.spec.ts` is identical to the phase start. Since the code review the only server file changed is `lib/db/queries.ts` (one unused function removed); 28-12 changed words files. The spec's run is on record in 28-12-SUMMARY; not run by the auditor | closed |
| T-28-61 | 12 | Tampering | none given | mitigate | `lib/entitlements/names-source.test.ts` is identical to the phase start and ran green at HEAD | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

53 threats (T-28-SC counted once): 46 mitigate, 7 accept, 0 transfer. 46 mitigations closed, 7 accepted, none
pending, none open. Two threats (plan 12) were written without a severity; both are closed, and either would have counted
as critical had it been open.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-28-01 | T-28-05, T-28-25 (plans 01, 05) | A refusal and the import preview carry numbers: how many boards the caller has, how many are private, and their plan's two numbers. They are the caller's own, counted with the session's own id, and a board that is not theirs never gets them (T-28-13) | planned at 28-01 and 28-05. Not in the founder's own words | 2026-12-27 |
| AR-28-02 | T-28-06, T-28-24 (plans 01, 05) | The lock is per shaper and lasts one short write. A shaper who floods saves or imports slows only their own; an import call is held to 25 boards | planned at 28-01 and 28-05, under the discretion 28-CONTEXT left ("accept it or close it, and say which"). Not in the founder's own words | 2026-12-27 |
| AR-28-03 | T-28-10 (plan 02) | The "plan can't be read" view can leave the founder's own browser stuck in it. It exists only outside a production build, and My own account clears it | planned at 28-02. Not in the founder's own words | 2026-12-27 |
| AR-28-04 | T-28-28 (plan 06) | Each board's size and litres now travel to the page with the rack. They are the owner's own board's numbers, already printed on its card | planned at 28-06. Not in the founder's own words | 2026-12-27 |
| AR-28-05 | T-28-34 (plan 07) | The two ask-first boxes (a private board's copy will be public; a board made public can't go private again) live in the page. A shaper who edits the page to skip one changes only their own board's visibility, in a way the server already allows them | planned at 28-07; the box itself is the founder's ruling D-13, skipping it was not put to him | 2026-12-27 |

*Accepted risks do not resurface in future audit runs.*

---

## Beyond the register: the eight questions asked of this audit

| Question | Answer | Where |
|----------|--------|-------|
| Can a new board, a copy or an import get past the plan's number? | No way found. Every place a board is written with a limit in force goes through the same lock and guarded insert, one transaction each. The early count only saves a wasted step; the write decides. With no limit in force the old statements run unchanged | `actions.ts:305-324`, `:530-548`; `account.ts:323-362`; `board-writes.ts:90-101` |
| Can a board go private past the private number? | No way found. FAIR is refused before any statement. GOOD and EPIC go through the lock and an update that changes the board only while it is private already or the count is under the number. Import never makes a private board there is no private room for | `actions.ts:703-731`; `board-writes.ts:133-145`; `account.ts:322`, `:327-329` |
| Is every statement scoped to the caller? | Yes, with one deliberate exception. Both counts, the insert and the Make Private update name the session's own id. The copy-count bump lands on someone else's Shop board by design, only where the new copy's row exists (UF-5) | `board-writes.ts:38-45`, `:99`, `:139-141`, `:112-124` |
| Do forged arguments do anything? | No. No action takes a count, a plan or a visibility for a new board. A board id that is not the caller's reads nothing. A file's board id is checked for its form and an id already taken writes nothing. Import's request is checked before any statement; the names list is capped | `actions.ts:210-215`, `:478`, `:673`, `:697-699`; `account.ts:277-278`; `lib/account/import-designs.ts:72-77`, `:208-225`, `:404-408` |
| Two requests at once? | Closed by the lock, for saves, copies, imports and Make Private alike, since all four take the same lock on the same owner. Proven on the development database by the orchestrator, not by the auditor. Two imports of one file at once can still add a board twice, each counted (the review's IN-02): the number is never passed | `board-writes.ts:68-70`; 28-04-SUMMARY |
| Do error messages give anything away? | Not to a browser. A refusal carries the caller's own numbers. Someone else's board gets the answer it always got, the same whether or not it exists, and no numbers. The count route logs one fixed line. Two new log lines on the server are less careful (UF-3) | `actions.ts:493`, `:723`; `app/api/private-boards/route.ts:43-45` |
| Is the raw SQL safe? | Yes. Every value is a bound parameter, the page's name and design included; column names come from the schema, never from a request; nothing in the phase's files uses `sql.raw`. A test sends a name that tries to end the statement | `board-writes.ts:35`, `:39`, `:44`, `:69`, `:99`, `:121`; `lib/db/board-writes.test.ts:137-142` |
| Are the practice rack, the Your data stand-in and the plan picker reachable on the live site? | No. Every practice helper's first line is the build check, read in the literal form Next.js replaces with "production" at build time, and returns before a cookie is opened. Both practice pages answer not found. The picker's file is left out of a production build. The production-build specs that prove it on a real build are written; their run is not on record (UF-4) | `stand-in-server.ts:319`, `:331`, `:355`, `:386`, `:400`; `app/test-rack/page.tsx:53-60`; `app/test-your-data/page.tsx:32-38`; `components/app-settings-dialog.tsx:82` |

---

## New surface with no threat id (unregistered flags)

None of these blocks. Every plan's SUMMARY lists no threat flag of its own (28-12-SUMMARY has no such section); these
are what the audit found beyond them.

| Flag | What it is | Suggested |
|------|------------|-----------|
| UF-1 | **No limit is in force on a Preview deployment, which reads production's boards.** A Preview always answers as today's site (`lib/entitlements/reader.ts:186-191`, a Phase 25 ruling), so the saved number is not held there. Someone who can open a Preview address and sign in could save past their number. Private boards are not exposed this way for GOOD. Whether a shaper can reach and sign into a Preview could not be seen from the repository. Low | Confirm in Vercel's dashboard that Preview addresses sit behind Vercel's own sign-in, or accept by name |
| UF-2 | **`listMyBoardIds` answers for up to 500 names a call which ones the Shop's word rule blocks** (the review's IN-04, left as it is). Only with a limit in force. A signed-in shaper could map the pruned list in a few dozen calls. Saving and renaming already told this one name at a time. Low | Accept by name, or lower the cap for this one read |
| UF-3 | **Two new server log lines carry the caught database error whole** (`app/design/actions.ts:158`, `:174`), which can hold the account id and the statement's values. Three older lines in the same file do the same (`:293`, `:340`, `:563`); `app/actions/account.ts` and the count route do not. Low | Drop the `error` argument |
| UF-4 | **The production-build cases written for this phase have no recorded run**: `e2e/prod/board-limits.spec.ts`, `tier-picker.spec.ts` tpp4 and tpp5, `test-rack.spec.ts:43-53`, `your-data-stand-in.spec.ts:56-76`. The guards are in the code and their unit tests are green. Low | Run `npm run test:e2e:prod` at the push gate and record it |
| UF-5 | **The copy-count bump does not name the owner of the new row** (`lib/db/board-writes.ts:121`). Safe today because the id is made on the server in the same batch. Low | Name the owner in the `exists`, or pin the one caller in 28-11's source test |
| UF-6 | **`saveModel`'s parameter list is pinned by no test**, and rule 1 of `server-trust.test.ts` knows plan words, not count words. The other three limited actions are pinned. Low | One line beside `lib/db/board-limit-copy-private.test.ts:620-627`, or in 28-11's source test |
| UF-7 | **Plan 11's source test had blind spots** (second pass; nothing wrong in the code): a second use of the account delete in the webhook, a board-making action that deletes to make room, an exported arrow function, and one more condition on a limited branch all passed it. Low | Pin each of the four, before billing messages reach that webhook |

### What was done about them (the orchestrator, 2026-12-27)

- **UF-1:** for the founder to confirm in Vercel's dashboard, on his walk list. No code.
- **UF-2:** left as it is. It exists only with a limit in force, and saving or renaming has always told a shaper this one name at a time.
- **UF-3:** closed. All five log lines in `app/design/actions.ts`, the three older ones too, now write their message alone.
- **UF-4:** closed. The production-build run passed on `426cfcb6`: 105 passed, 9 skipped by their own rules, exit 0. blp1, blp2, tpp4, tpp5 and both signed-out practice cases are in it.
- **UF-7:** closed. `lib/db/board-limits-source.test.ts` now pins all four, each tried on a made-up offender. Odd spellings of the table's name are left, since nobody writes one by accident.
- **UF-5 and UF-6:** closed by two cases in `lib/db/board-limit-copy-private.test.ts`: a copy count is raised only for an id the server made, and a first save takes the same four things it always did.

## Carried notes (no threat id)

1. **Two passes.** Plan 28-11 was checked at `d8e9efeb`, the rest at `426cfcb6`. Line numbers in `app/design/actions.ts`
   are as each pass read them: the log-line edits of `43a00380` moved everything from line 159 down by 1 to 5 lines.
2. **Two proofs are the orchestrator's runs, not the auditor's.** The race proof on the development database
   (28-04-SUMMARY) and the 100-board speed measurement (28-06-SUMMARY). Neither can be run without a database or a build.
3. **The browser specs were not run by the auditor.** They are cited as present, with the runs recorded in the plans'
   summaries.
4. **What the limit does not do, by the founder's rulings.** Boards made before charging starts stay (D-12); whether a
   founder's older boards count is Phase 30's question (FOUND-05). At `interim` every signed-in shaper has private
   boards with no count, and whatever they hold on the day charging starts stays private and counts. Extra boards can
   be kept as files for free (D-03). The count is per account.
5. **The review's IN-02 to IN-06 were left as they are.** None is a safeguard. IN-05: a board written with a limit in
   force has an empty lock where the old insert wrote "not locked", so every later check must stay on "is not true".
6. **The accepted-risks log above is new with this file.** None of its five entries is in the founder's own words.
7. **The check script's guard echoes the first 24 characters of anything typed after its name** (Phase 26's
   `lib/pro-files/cap-check-guard.ts:37-41`, reused here). A database address pasted there by mistake would print its
   scheme and user name to the developer's own terminal. Its host is held out by a test.
8. **Since the code review** (`85ea3cbf`) the only server file changed is `lib/db/queries.ts`, where an unused count
   was removed. The review's two fixes and plan 28-12 are page and words changes.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-27 | 53 (46 mitigate, 7 accept, 0 transfer), plans 28-01 to 28-12; 5 pending 28-11 | 48 (41 mitigations, 7 accepted) | 0 | gsd-security-auditor (Fable), source `426cfcb6`, phase start `06c197c3`; 14 unit test files / 609 tests run on one worker and green; package files, migrations, schema, Playwright configs, `e2e/interim.spec.ts`, `lib/geometry` and the pinned source tests compared against the phase start. No build, server, browser test or database run by the auditor; no env file read |
| 2026-12-27, second pass | the six rows that waited for 28-11 | 53 in all (46 mitigations, 7 accepted) | 0 | gsd-security-auditor (Fable), source `d8e9efeb`; 9 unit test files / 249 tests on one worker, green. No build, server, browser test or database; no env file read |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** all twelve plans checked 2026-12-27.
