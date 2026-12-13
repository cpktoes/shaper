---
phase: 21-community-board-shop
plan: 09
subsystem: go-live
tags: [go-live, gate, migration, deploy]
status: in-progress
started: 2026-12-12
summary: "Go-live, Task 1: the gate on the merged branch at 466d5ad6. Unit, type, lint, build and the production-build browser specs are green; the Shop page is on the local production build and not on the live site; the three migrations only add; exports and dependencies untouched. The full browser suite ran once on all three profiles: 2,557 passed, 1,551 skipped, 5 failed, and every one of the five passed run alone (four load flakes, one TEMPLATE picture that differed only because the control-points switch read off under load); no desktop picture changed. The code review found 0 critical and 16 warnings, all fixed and merged as 480ea3bd; the Shop's browser specs are green on the merged tree. The founder's three steps follow."
requirements: [R1, R2, R3, R4, R5, R6, R7, R8]
requires: [21-01, 21-02, 21-03, 21-04, 21-05, 21-06, 21-07, 21-08, 21-10, 21-11]
provides: [phase 21 live on https://www.shaperassistant.com]
affects: [main, production database, both Clerk instances]
key-files:
  created: [.planning/phases/21-community-board-shop/21-09-SUMMARY.md]
  modified: []
decisions: []
---

# Phase 21 Plan 09: Go live — the gate, the founder's three steps, the push

## What changes for the shaper

*(Filled in when the Shop is live.)* Nothing yet: everything below has been proven on the finished branch on this computer, and
the live site still answers `/shop` with "not found".

## Task 1 — the gate on the merged branch (2026-12-12, main checkout, `premium-branding` at 466d5ad6)

**In plain English:** every automatic check was run on the finished Phase 21 branch, the way it will be served to shapers.

### Where the branch stands

- `git fetch origin`: `origin/main` is 4c240cce (quick 261210-iuj's records), an ancestor of `premium-branding` — nothing to merge
  in. The branch carries 126 commits over it; the whole diff is 377 files, 24,007 additions, 230 deletions.
- Picture approvals, each found in its SUMMARY:
  - **21-01** — `## Founder's look: approved 2026-12-11 (second look, rounds 8–19 built)`: "His answer: **"approved"**." (A stale
    line further down that file, "The founder's answer to these is still to come", was written before that heading and is
    superseded by it.)
  - **21-03** — `## Founder's look: approved 2026-12-12`: "**"Approve the others."** Nothing to change on this plan."
  - **21-04** — `## Founder's answer: approved 2026-12-12`: "he answered **"Approved."** Nothing changes on this plan."
  - **21-05** — `## Founder's look`: "**Approved 2026-12-12**, with one change" ("makers" → "defaults" in the gear menu's second
    line, commit `0e8577ce`).
  - **21-06** — `## Founder's look: approved 2026-12-12`: "**"Approve the others."** Nothing to change on this plan."
  - **21-10** — `## Founder's look: approved 2026-12-12`: "> "Approved"".
  - **21-11** — `## Founder's look: approved 2026-12-12`: "His word, on the five pictures and every word listed above:
    **"Approved"**."

### The commands, each EXIT read in its own call

| Step | Result |
|---|---|
| `npm test` (machine busy: the orchestrator's code review running alongside) | **EXIT 1**: 16,105 passed, 2 skipped, 1 failed of 16,108 (305 files, 720 s). The one failure, `lib/geometry/brd-fit.test.ts` "the fit's own lines and figures › finishes the Longboard well inside a second", is a timing test: it took 1,366 ms against its 1,000 ms limit. Re-run alone (`npx vitest run lib/geometry/brd-fit.test.ts -t "finishes the Longboard well inside a second"`): **EXIT 0, 1 passed**. A load flake; this phase did not touch the .brd fit. |
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors; the one old warning, an unused `_calls` in `lib/db/import-designs-action.test.ts`, is in a file this phase did not touch) |
| `npm run build` | EXIT 0 |
| `npm run test:e2e:prod` (builds again, then port 3107) | **EXIT 0**: 51 passed, 3 skipped (1.9 min). Includes `e2e/prod/shop-stand-in.spec.ts` on all three profiles (the cookies `many`, `error`, `founder` and `free` change nothing in a production build: no stand-in boards, no made-up failure, no founder's Hide for a visitor, no COMMUNITY group in App Default Settings; a page number past the end lands on a page that exists), beside the Phase 19 and 20 proofs. |
| Full browser suite `PW_PORT=3120 npx playwright test` (all three profiles, one worker, 14:06:39–17:53:29) | **EXIT 1** after 3.8 h: **2,557 passed, 1,551 skipped, 5 failed** (4,113 tests). All five passed run alone; they are listed next. |

### The five full-suite failures, by name — each passed alone

All five failed on time, not on what the page shows, while the machine was carrying the orchestrator's code review and, at
the end, another project's own unit tests (`tonewizard`'s vitest, load average about 19 at 17:55).

1. **`e2e/brd-fit-preview.spec.ts:1122` "b31. on a phone the rounded line holds a no-break space…" (iPhone)** — the .brd's
   closest-fit preview did not open within its 5-second wait. Re-run alone: **passed**.
2. **`e2e/brd-fit-preview.spec.ts:1214` "b23. the RAILS block: three cross-sections…" (iPhone)** — the same 5-second wait on
   the fit preview. Re-run alone: **passed** (`PW_PORT=3120 npx playwright test e2e/brd-fit-preview.spec.ts:1122
   e2e/brd-fit-preview.spec.ts:1214 e2e/wings.spec.ts:1348 --project=iphone` — EXIT 0, 4 passed; `wings.spec.ts:1348` is two
   tests, default and Longboard).
3. **`e2e/wings.spec.ts:1348` "Longboard, placement B: the close-up whole and larger…" (iPhone)** — the tap on the Longboard
   card had not reached TEMPLATE within the helper's 30-second retry. Re-run alone: **passed** (same run as 2).
4. **`e2e/brd-fit-preview.spec.ts:827` "b15. Open as a Board carries the fitted bottom…" (Android)** — the fit preview did not
   open within 5 seconds; the page read "Reading the file…" (the fit still working in the background). Re-run alone the
   first time, while the other project's unit tests were running: **failed the same way, same line**. Re-run again once that
   run had finished (load average 7): `PW_PORT=3120 npx playwright test e2e/brd-fit-preview.spec.ts:827 --project=android` —
   **EXIT 0, 1 passed** (12.7 s). A load flake: nothing in this phase touches the .brd reader or its fit.
5. **`e2e/desktop-baseline.spec.ts:442` "TEMPLATE (/design/outline)" (computer) — a desktop picture that differed, NOT a
   changed baseline.** 4,104 pixels (ratio 0.01) differed. The three pictures were looked at (copied to
   `/private/tmp/claude-501/s/877293803707/scratchpad/base/`): the only difference is that in the new picture the viewer's
   control-points switch (the target button) is off, so the curve's handles and the long guide line on the left are hidden,
   and the labels sit a few dots to the right; in the saved picture it is on. Nothing from the Shop is in the picture. Re-run
   alone (`PW_PORT=3120 npx playwright test e2e/desktop-baseline.spec.ts:442 --project=desktop`): **EXIT 0, 1 passed** against
   the unchanged saved picture. Nothing was re-recorded; no file under `e2e/*-snapshots/` changed.

### The deploy marker

- `npx next start -p 3121` on the freshly built checkout: `curl -s -o /dev/null -w '%{http_code}' http://localhost:3121/shop`
  printed **200**; `curl -s http://localhost:3121/shop | grep -c "Community Board Shop"` printed **1**. The server was stopped
  (only the process this plan started); 3121 is free.
- Live, `https://www.shaperassistant.com/shop`: **404** and **0** — the live site does not have the Shop yet.

### The migrations (additive only)

- `ls drizzle/0016_*.sql drizzle/0017_*.sql drizzle/0018_*.sql` names three files: `0016_community_board_shop.sql`,
  `0017_brand_in_shop.sql`, `0018_display_name_unique.sql`.
- `cat … | grep -ciE 'drop|rename|set not null'` printed **0**.
- Read in full: 0016 creates `model_ratings` (with its foreign key to `models`, cascading on delete) and adds five columns to
  `models` — `is_public` and `copy_count` are NOT NULL **with** defaults (`false`, `0`), so every existing board gets a value;
  `hidden_at`, `started_from_id`, `started_from_name` are nullable — plus `user_preferences.display_name` (nullable) and the
  `models_shop_idx` index. 0017 adds the nullable `user_preferences.brand_in_shop`. 0018 creates the unique index
  `user_preferences_display_name_key_idx` on the tidied, lower-cased name, only where a name is set. Nothing is dropped, renamed
  or tightened; the live code never reads anything these change.

### Exports and dependencies

- `git diff --stat $(git merge-base origin/main HEAD)..HEAD -- lib/export package-lock.json` printed nothing: the `.brd`, STEP,
  DXF, STL and XYZ writers are untouched and no package was added.

## The code review

**In plain English:** two reviewers read every file the phase changed, looking for anything that could let one shaper's
board or name be misused, or a page misbehave. They found nothing serious and sixteen smaller things. Every one of the
sixteen, and two of the seven notes, was fixed before any of this goes near the live site.

- **The review:** `/gsd-code-review 21`, run by the orchestrator alongside the gate (two Fable reviewers). The report is
  `.planning/phases/21-community-board-shop/21-REVIEW.md`, committed `5059c2f4` and marked up by the fixer in `f6341c6e`.
  It covered 150 files and found **0 critical, 16 warnings, 7 info** (status `issues_found`). There were no blockers.
- **Fixed** by a sonnet `gsd-code-fixer` in its own worktree, 18 fix commits `4809b760..a60cd256` plus the record `f6341c6e`,
  merged on `premium-branding` as **`480ea3bd`** (26 files, +484/−137):
  - **WR-01:** a public board renamed through the save path now gets the same blocked-name check as a new one.
  - **WR-02:** the "made from this board" counter no longer takes the browser's word for which board a copy started from.
  - **WR-03:** a no-break space in a display name now folds the same way in the app and in the database's one-name rule.
  - **WR-04:** Report Board looks the board up before it uses one of the reporter's rate-limit turns.
  - **WR-05:** `/shop?page=N` past the end redirects before it runs the page's query.
  - **WT-01..WT-11** (test warnings: the card-opening helper now waits for the page to come alive; the production stand-in
    proof and the page-clamp proof made honest; and other tightened pins), plus **IN-01** and **IN-05** (deleting a board
    now also refreshes `/shop`).
- **Left on purpose** (the orchestrator's choice, marked in the report): IN-02 (full error objects in server logs), IN-03
  (unused exports), IN-04 (two single-column reads of the same preferences row), IN-06 (drawing formulas in components
  rather than `lib/geometry/`), IN-07 (the page-thread fallback's `afterPaint` waits on a frame). These are notes, not faults.
- **The gate on the merged tree.** The gate above ran at **466d5ad6**; the tree going live is **480ea3bd**. The fixes change
  no geometry, no print surface and no export, so the full browser suite, the whole unit suite and the local marker were not
  re-run. Re-proven at 480ea3bd:
  - *By the orchestrator*, each EXIT read on its own: `npx next typegen` 0, `npx tsc --noEmit` 0, `npm run lint` 0 (only the
    old `_calls` warning), `npx vitest run` over the 15 touched test files 0 (29 files, 469 tests), `npm run build` 0,
    `npm run test:e2e:prod` 0 (51 passed, 3 skipped, including `e2e/prod/shop-stand-in.spec.ts` on all three profiles,
    which WT-02 and WT-03 changed).
  - *By the fixer*, in its worktree: tsc 0, lint 0, the full vitest green once its load timeouts were re-run alone. The
    seven Shop browser files on three profiles: 198 passed, 1 failed (desktop `board-rack` m17, a 30-second timeout under
    load that passed alone). No baseline touched.
  - *By this plan*, in the main checkout at 480ea3bd, `PW_PORT=3120`, all three profiles: the seven Shop files
    (`shop-display-name-choice`, `shop-display-name`, `shop-home`, `shop-logo`, `shop-make-public`, `shop-page`,
    `shop-preview`) plus `e2e/board-rack.spec.ts` (WT-01's hydration wait changed how the tests open a card) —
    **EXIT 0: 240 passed, 99 skipped, none failed, none flaky** (22.6 min).

## Task 2 — the founder's three steps (2026-12-12, relayed by the orchestrator)

**In plain English:** the founder marked his own account as the founder on both sign-in systems, grew the live database by
the Shop's new columns, its ratings table and its one-name-per-shaper rule, read it back, and then said go.

**(a) The founder mark.** `{"plan":"pro","role":"founder"}` saved in Public metadata on his own user in both Clerk instances,
Development first, then Production. He signed out and back in on the live site ("ok, live site logged out/in"). The local
development copy was not running, so that sign-in waits for his next local session.

**(b) The production migration**, typed by him in his own Terminal (tab 4), in order:

- The check BEFORE (exit non-zero, as expected):
  - `display_name missing, brand_in_shop missing (18 of 20 columns); extra_center_thickness_mm absent (expected absent); user_preferences_display_name_key_idx missing (expected present)`
  - `models: locked boolean, is_public missing, hidden_at missing, started_from_id missing, started_from_name missing, copy_count missing (1 of 6 columns)`
  - `user_blanks … (6 of 6 columns)`
  - `model_ratings missing (0 of 5 columns)`
  - `drizzle migrations recorded: 16`
- `npm run db:migrate:prod`: ran clean, no error (drizzle-kit silent, as on success).
- The check AFTER (green):
  - `… display_name text, brand_in_shop boolean (20 of 20 columns); extra_center_thickness_mm absent (expected absent); user_preferences_display_name_key_idx present (expected present)`
  - `models: locked boolean, is_public boolean, hidden_at timestamp with time zone, started_from_id uuid, started_from_name text, copy_count integer (6 of 6 columns)`
  - `user_blanks … (6 of 6)`
  - `model_ratings: model_id uuid, clerk_user_id text, stars smallint, created_at timestamp with time zone, updated_at timestamp with time zone (5 of 5 columns)`
  - `drizzle migrations recorded: 19` — three more (0016, 0017, 0018).

Production was migrated before the push, so the live code never ran against a database without the Shop's columns, and the
one-name rule was in place before any display name could be written (T-21-14).

**(c) His word:** `go`, typed 2026-12-12 at about 22:44 PST, after (a) and (b).

## Task 3 — the push and the deploy marker

- **The push** (the orchestrator's, after his `go`): `git fetch origin` showed `origin/main` at 4c240cce, an ancestor of the
  branch (nothing to merge). Then `git push origin premium-branding:main` → `4c240cce..d962fa62  premium-branding -> main`
  at 22:45 PST, a fast-forward. `main` is **d962fa62**, which carries the review's fixes (480ea3bd) and Task 1's record.
- **The Vercel deploy:** Production deployment 8508528607 for `d962fa62c1ce8264aa904f4ce735e1ba5475d659`, Vercel status
  `success` at 2026-12-13T06:47:01Z (22:47:01 PST),
  https://vercel.com/cpktoes1/shaper/2jxe9QL5KTZSzyZMHounWDSmCtho.
- **The marker**, polled every 30 seconds from 22:46:01 PST: `https://www.shaperassistant.com/shop` answered `404`, `404`,
  then **`200` with `grep -c "Community Board Shop"` = 1 at 22:47:03 PST** (third try, about two minutes after the push).
  The plan's verify (200, and the heading found) exited 0.
