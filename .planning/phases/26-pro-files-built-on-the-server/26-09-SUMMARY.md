---
phase: 26-pro-files-built-on-the-server
plan: 09
subsystem: go-live
status: complete
tags: [go-live-checklist, gate, preview-look, interim, e2e]

requires:
  - phase: 26-pro-files-built-on-the-server
    provides: "plans 26-01 to 26-08: the server's Pro files, the two tables, the interim setting, the iPhone write-up"
provides:
  - "25-GO-LIVE-CHECKLIST.md extended for both phases: ten steps in the only safe order, the Preview look, the interim setting, the live look, the four 'On your iPhone' checks, the two-tap and interim-off fixes"
  - "'Proven on development (Phase 26)': the whole phase's gate run once, with real totals"
affects: [27, 32]

actuals:
  tokens: 9500   # chars/4 over the changed lines of the two commits (about 38,000 characters)
  tasks: 2
  commits: 2

key-files:
  modified:
    - .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md

requirements-completed: [SRV-01]
---

# Phase 26 Plan 09: The go-live page for Phases 25 and 26, and the phase's gate

**The founder's go-live checklist now carries both phases in the only safe order (two tables added, checked and read back, then the move, a Preview look, the move once more, the file deleted, the setting `interim`, his push, a live look on his own devices), and the whole phase's gate ran once on development: nothing failed that is not either an already-written-up iPhone failure or a load flake that passed on a fresh server.**

## Read this first

- Nothing was run against production, no env file was read, named, listed or created, and nothing was pushed, merged or deployed. No Vercel setting was changed. `SHAPER_TIERS_LIVE` was never set (the gate ran with it pinned off).
- Only one file changed in the whole plan: the checklist. No source file, spec, helper or baseline picture was edited to make a gate pass.
- Two browser failures remain, and both are the known iPhone-only ones from `26-IPHONE-TESTS.md`. The full suite therefore exits 1 on this machine; that is expected and explained, not new.

## What the checklist now says

- **Title and "What this is"**: names both phases; one paragraph on Phase 26 (the four files made by the server, the second table counting files per account per hour, 25 an hour); both phases in one go-live (D-10); every signed-in shaper gets the Pro features free of charge on the day (D-12).
- **Settings**: `SHAPER_TIERS_LIVE` in Production is `interim`, set at step 9 and not before; Preview unset; Development `1`. One bullet per value (unset/0/anything else is today's site, exactly `interim`, exactly `1` is charging and Phase 32's step), a Preview ignores it, a changed setting reaches only a later deployment.
- **Steps 1 to 3**: nine lines, the `account_entitlements` and `pro_file_events` lines both `missing` first (exit 1), one migrate command adding both (migrations 0021 and 0022), then both lines as they read when present, the recorded count two higher.
- **Step 6, the Preview look (D-18)**: push the branch `turn-on-pro`, open the private link, sign in with his own account; on his computer with a 12'0" board the STEP and 3D .dxf each read "Preparing…", save, and are over 4.5 MB; one long sheet saves and opens; the .brd previews and saves; the same on his real iPhone on Wi-Fi, and the STEP again on mobile data. Stop if any file fails, arrives short or needs a second tap.
- **Steps 7 and 8**: the move once more and the read-back, then the file deleted (Phase 25's two steps, renumbered).
- **Step 9**: set `SHAPER_TIERS_LIVE` to `interim` for Production only.
- **Step 10, the push and the live look (D-14, D-13)**: Chrome and Safari on a computer, Safari on his real iPhone and the Home Screen app; each of the four files; "Preparing…"; the no-connection line quoted from the copy file (`Needs a connection, try again when you're online.`); an unmarked signed-in account (four files, Make private works, a new board starts public); signed out (.brd only); Phase 25's three checks kept; the four "On your iPhone" checks copied from `26-IPHONE-TESTS.md` under their own heading.
- **If something goes wrong**: (a) the two-tap fix is one word, `PRO_FILE_DELIVERY` in `components/pro-files/pro-file-delivery.ts`; (b) taking the interim back; (c) Vercel rollback. Phase 25's paragraph on the old marks is kept.
- **Notes for later**: charging is a later, separate change of the setting to `1`; the belly and 50/50 rail fix is its own task after go-live (D-15).
- Phase 25's "Proven on development" section is kept word for word, with `(Phase 25)` added to its heading so the two records can be told apart.

Acceptance counts: `pro_file_events` 3 (plus the new record), `interim` 8, `Preview look` 2, `On your iPhone` 1, `PRO_FILE_DELIVERY` 1; the migrate command appears once and the move command three times; no real file name stands in for `<file>`; the page holds no key, address or connection string.

## The gate (BASE `5910f8af`, the last commit before the phase's first code)

| Gate | Result |
|---|---|
| `npx next typegen`, `npx tsc --noEmit` | exit 0, no errors |
| `npm run lint` | 0 errors, the same 3 old warnings in two test files |
| `npm test` | EXIT 0: 377 files, 18,835 tests, 18,833 passed, 2 skipped, 514 s |
| Comparison of `package.json` and `package-lock.json` against BASE | printed nothing |
| Comparison of `lib/geometry/` against BASE | printed nothing |
| Comparison of every `e2e/**/*-snapshots/**` against BASE | printed nothing |
| Column check on development | exit 0; nine lines; `account_entitlements ... (6 of 6 columns), primary key present`; `pro_file_events: id bigint, clerk_user_id text, kind text, made_at timestamp with time zone (4 of 4 columns), index present`; `drizzle migrations recorded: 23` |
| `scripts/check-pro-file-cap.ts` | exit 0; file 25 allowed, file 26 refused with a wait of 60 minutes; last line `ok: every row this check wrote was removed (0 left)` |
| Move script `--check`, development | exit 0; `marked in Clerk and held in the record: 2 of 2`; `marked in Clerk but missing from the record: 0`; 0 on the other three |
| Whole browser suite, `IS_WEBPACK_TEST=1 PW_PORT=3149 npm run test:e2e` | EXIT 1 after 5.2 h: 2,911 passed, 1,773 skipped, 11 failed (details below) |
| `--last-failed` rerun on a fresh server | 8 passed, 3 failed again (details below) |
| `IS_WEBPACK_TEST=1 PW_PROD_PORT=3199 npx --no-install vercel env run -- npm run test:e2e:prod` | EXIT 0: 78 passed, 9 skipped, 0 failed |

### The 11 browser failures, by name, with both results

Expected iPhone failures from `26-IPHONE-TESTS.md` (failed in the long run and again on the fresh server, same way; not loosened, not skipped):

1. `e2e/brd-fit-preview.spec.ts:603` b10 (iPhone): blanks showed 17,765 ms after the pick against the 5,000 ms limit (rerun: failed again, same message).
2. `e2e/tip-below-center.spec.ts:35` (iPhone): 30 s timeout waiting on the Bottom press (rerun: failed again, same way).

Load flake that failed in the batch rerun and passed alone (3 of 3):

3. `e2e/viewer-toolbar.spec.ts:155` (Android), "visible toolbar button is missing a bounding box": failed in the long run, failed in the batch of 11, then passed alone in 23.4 s, 22.7 s and 20.1 s.

Load flakes that failed in the long run (several with "connection refused" or a 90-second page load, i.e. the test server starved) and passed on the fresh server:

4. `e2e/open-board-reload.spec.ts:101` (iPhone)
5. `e2e/phone-sideways-top-bar.spec.ts:328` (iPhone)
6. `e2e/shop-make-public.spec.ts:213` (iPhone)
7. `e2e/board-lock.spec.ts:279` (Android)
8. `e2e/phone-screen-tiles.spec.ts:450` (Android)
9. `e2e/privacy.spec.ts:118`, the `/contact` link (Android)
10. `e2e/privacy.spec.ts:118`, the `/contact` link (desktop)
11. `e2e/board-size-walk.spec.ts:239` (desktop)

Every other failure passed in the batch rerun, so the plan's stop condition (a failure that also fails alone and is not on the iPhone list) was not met. The viewer-toolbar test is the only one that failed twice in batches, and it passed three times alone, so it is recorded as a flake with both results; if the founder wants it watched, it fits the pattern in memory of "null boundingBox after a resize, poll it", but that is app-test work for later and was not touched here.

## Deviations from Plan

None - the plan was executed as written. Two small notes, neither a deviation:

- The checklist's step numbers differ from the plan's prose by one: the plan's settings-table text said "set at step 8", but the plan's own order (Preview look, move again, file deleted, setting, push) makes the setting step 9 and the push step 10, so the page says 9 and 10 throughout.
- Phase 25's record heading gained `(Phase 25)`; its body is unchanged.

## Known Stubs

None. This plan wrote a document and ran gates.

## Threat Flags

None. No file under `app/`, `lib/` or `components/` was touched.

## Left open for the founder

Everything the gate cannot prove is named on the checklist with the step that proves it: Vercel sending a 25 MB file whole, the PDF maker inside Vercel's own build, one tap on a real iPhone (Safari and the Home Screen app), a very slow connection mid-download (steps 6 and 10, mobile data), and the real four-second freeze on pressing Bottom after Pin tips to (the fourth "On your iPhone" check).

## Self-Check: PASSED

- `25-GO-LIVE-CHECKLIST.md` exists and carries "Proven on development (Phase 26)" (1), "Preview look" (2), `pro_file_events` (4 with the new record), `interim`, `PRO_FILE_DELIVERY`, "On your iPhone".
- Commits `1dd83d86` (the checklist) and `8ef0f084` (the gate record) exist on this branch.
- Nothing listens on ports 3149 or 3199; `git status` showed only the checklist changed before this summary.
