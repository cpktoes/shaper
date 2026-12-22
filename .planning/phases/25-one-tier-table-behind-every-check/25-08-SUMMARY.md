---
phase: 25-one-tier-table-behind-every-check
plan: 08
subsystem: entitlements
tags: [tiers, go-live, checklist, gate, playwright, vitest]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: "plans 25-01 to 25-07: the tier table and reader, the move script, the moved checks, the picker, the old-mark scan"
provides:
  - "25-GO-LIVE-CHECKLIST.md: the founder's one-page steps for the Phase 26 go-live (check, migrate, check again, move, read back, repeat the move right before the push, delete the file, push on his word, live look), with what each printed count means, how to take Pro back, and the rollback story"
  - "the record of the phase gate on development, inside the checklist"
affects: [26, 30, 32]

actuals:
  tokens: 14000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md
  modified: []

key-decisions:
  - "Gate failures were reported, never patched: 17 iPhone-only browser failures reproduce identically on the code from before the phase, so they are named as pre-existing and nothing was edited"

requirements-completed: [TIER-07, SRV-02]

coverage:
  - id: D1
    description: "The founder can take Phase 25 to production at the Phase 26 go-live from one page, in D-12's order, with the move and its check repeated immediately before the push"
    requirement: SRV-02
    verification:
      - kind: other
        ref: "line order in 25-GO-LIVE-CHECKLIST.md: check-preference-columns.ts (59) < drizzle-kit migrate (69) < move-hand-marks.ts (89); every _ENV_FILE= assignment uses <file> (0 others)"
        status: pass
    human_judgment: true
  - id: D2
    description: "With the go-live switch pinned off, the site is today's site: every unit test and every production-build spec passes, and no existing browser spec or baseline picture changed"
    requirement: TIER-07
    verification:
      - kind: unit
        ref: "npm test: 18,208 passed, 2 skipped, 1 timed out under load and passed alone (1,258 of 1,258)"
        status: pass
      - kind: e2e
        ref: "PW_PROD_PORT=3182 npm run test:e2e:prod: 65 passed, 7 skipped, exit 0"
        status: pass
      - kind: other
        ref: "git diff --stat fe7d608d -- package.json package-lock.json; the three founder-mark test files; e2e (minus the three picker files): all print nothing"
        status: pass
      - kind: e2e
        ref: "whole browser suite: see 'The browser suite' below; 17 iPhone-only failures also fail on the pre-phase code, 2 load flakes pass alone"
        status: partial
    human_judgment: false

duration: 11h
completed: 2026-12-22
status: complete
---

# Phase 25 Plan 08: The go-live checklist and the phase gate Summary

**The founder's one-page go-live checklist for Phase 26 is written and committed, and the phase's gate has run: unit tests, both development read-backs and the production-build specs are green, and the whole browser suite is green except 17 iPhone-only tests that fail identically on the code from before the phase.**

## Read this first

1. **The whole browser suite did not finish green, and the cause is not this phase.** 17 tests on the iPhone profile
   fail every time on this machine, and fail the same way, with the same messages, on the code from before Phase 25
   (`fe7d608d`, run in a separate scratch copy that was removed afterwards): 14 in `e2e/brd-fit-preview.spec.ts`, `e2e/shop-logo.spec.ts:119` (l5) and `e2e/tip-below-center.spec.ts:35`.
   Per the plan I report them and changed nothing. This needs the orchestrator's call: accept as pre-existing for this machine's iPhone test browser, or have someone look at them on a quiet machine.
2. **The first full browser run was cut short by the test server running out of memory** about three-quarters
   through (a Node heap of 6.7 GB after hours up, with another project loading the machine to a load of 250 to 400). Every test after that failed with "connection refused". The 1,119 tests that had failed were run again on a fresh server, then the 58 still failing a third time. That is how "the whole suite" was covered.
3. **No production command was run, nothing was pushed, and no file holding a secret was read, made or named.** The
   checklist writes every production command with `<file>`.

## What was built

`25-GO-LIVE-CHECKLIST.md` in the phase folder, in plain English:

- what Phase 25 is and why it is held for Phase 26 (D-14), and that until then marking a new Pro account works exactly as it always has;
- the Vercel settings: `SHAPER_TIERS_LIVE` unset in Production and Preview, `1` in Development; `SHAPER_TIER_PICKER` `1` in Development only;
- the founder's own hand-written file: `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `CLERK_SECRET_KEY`, named so git ignores it but Next never reads it (it must not start `.env.production`, `.env.local`, `.env.development` or `.env.test`), deleted when the last command is done;
- eight steps in D-12's one-way order, the move and its read-back repeated **immediately before the push** so an account marked in between is not left behind, then the live look;
- a table of what each printed line means and what to do when it is not as expected;
- taking Pro back with `--remove-unmarked` (D-15), including the script's refusal when the Clerk key and the database do not belong together;
- the rollback story (D-09): the old marks stay in Clerk, Vercel's rollback is safe, clearing marks is Phase 32's;
- "Proven on development", with the real numbers below.

Sentences quoted from the scripts were taken from 25-01's and 25-02's recorded output and from the script's own header, not guessed.

## The gate, line by line

BASE for the comparisons: `fe7d608dd7e6c6bf67547dc3b5c35c9dcbf8c071` ("docs(phase-25): start executing Phase 25"), the parent of the commit that added `lib/entitlements/tier-table.ts` (`eaf10e87`).

| Gate | Result |
|---|---|
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | 0 errors, the same 3 warnings in 2 test files (unused `_calls` / `_clerkId`) |
| `npm test` | 362 files, 18,211 tests: 18,208 passed, 2 skipped, 1 failed (a 5 s timeout in `lib/geometry/board-surface.test.ts` at a load of about 30). The file alone: 1,258 of 1,258 passed. |
| `git diff --stat BASE -- package.json package-lock.json` | prints nothing |
| `git diff --stat BASE` on the three founder-mark test files | prints nothing |
| `git diff --stat BASE -- e2e` minus the three picker files | prints nothing; `--name-status` shows only `A e2e/helpers/tier.ts`, `A e2e/prod/tier-picker.spec.ts`, `A e2e/tier-picker.spec.ts` |
| Column check on development (`npx --no-install vercel env run -- ...check-preference-columns.ts`) | `account_entitlements: clerk_user_id text, grant_tier text, grant_source text, grant_ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone (6 of 6 columns), primary key present`; `drizzle migrations recorded: 22`; exit 0 |
| Move script `--check` on development | `Clerk instance: development`, `marked in Clerk and held in the record: 2 of 2`, `missing from the record: 0`, gone 0, differ 0, other 0; exit 0 |
| `PW_PROD_PORT=3182 npm run test:e2e:prod` (through `vercel env run`, `IS_WEBPACK_TEST=1`) | 65 passed, 7 skipped, exit 0 |

### The browser suite (`IS_WEBPACK_TEST=1 PW_PORT=3132 npm run test:e2e`)

- **Run 1:** 4,596 tests, 1 worker. `EXIT=1`: 1,727 passed, 1,750 skipped (projects a spec is not for), 1,119 failed, 5.0 h. The development server died with `JavaScript heap out of memory` partway through the computer profile; everything after it failed with "connection refused" (or a navigation failing). The 27 iPhone failures and the few Android failures that came before that were counted in the 1,119.
- **Run 2** (`npx playwright test --last-failed`, fresh server, same port and settings): 1,119 tests, 1,061 passed, 58 failed, 3.4 h.
- **Run 3** (`--last-failed` again): 58 tests, 39 passed, 19 failed, 14 min.
- **The 19, one by one:**
  - 14 x `brd-fit-preview.spec.ts` (b1, b6, b7, b9, b10, b13, b14, b15, b18, b31, b23, b24, b38, b32, b33; iPhone): the .brd preview dialog is not visible within its 5 s. Fail the same way at BASE.
  - `shop-logo.spec.ts:119` l5 (iPhone): `page.goto("/shop")` "is interrupted by another navigation to /". Fails the same way at BASE.
  - `tip-below-center.spec.ts:35` (iPhone): the 30 s test timeout, the Pick a Blank dialog never reads hidden. Fails the same way at BASE (the founder's notes already say this one sits near its limit on an iPhone).
  - `viewer-toolbar.spec.ts:233` (iPhone): "visible toolbar button is missing a bounding box" (WebKit's null box after a resize). Failed in all three runs, passed 3 of 3 alone, and passed at BASE. A load flake: both results.
  - `open-board-reload.spec.ts:168` (computer): the preset press did not reach `/design/outline` in 30 s. Failed in all three runs, passed 3 of 3 alone. A load flake: both results.
- Other load flakes in run 1 and 2 that passed on a later run, for the record: `board-lock-screens.spec.ts:694`, `board-lock.spec.ts:320`, `bottom-wings.spec.ts:168`, `phone-screen-tiles.spec.ts:450` and `:459`, `phone-sideways-top-bar.spec.ts:203`, `:232` and `:328`, `step-nav.spec.ts:87` and `:312`, `phone-screen-tiles.spec.ts:237`, `wings.spec.ts:1348`, `brd-fit-preview.spec.ts:924` and `:1051` (computer), `old-safari-buttons.spec.ts:127` and `:147`, `outline-ghost.spec.ts:467`, `summary-blank.spec.ts:142`, `shop-unhide.spec.ts:129`, among others in the same two lists. None re-ran as a failure.
- Nothing was edited, no spec, helper or picture was touched, and `--update-snapshots` was never used.

The `<worktree path>/test-results` folder and logs stay on disk in the scratch folder and the worktree; none is committed.

## Deviations from Plan

### Other differences

- **The full browser suite was run in three passes, not one.** Reason above (a dev-server out-of-memory). The plan allows a re-run of each failing test alone; this applied it to all of them, in one `--last-failed` run per pass.
- **A scratch copy of the pre-phase code was made** (`git worktree add --detach` into the scratchpad, `node_modules` copied, run, then `git worktree remove --force`) to settle whether the 17 iPhone failures are new. It touched no committed file, and the main checkout and the phase worktree were not used for it.
- **`npm run lint` and the exit lines of the foreground calls**: the shell lost the pipe exit status once, so lint's exit was read from its 0-errors report instead.
- The development read-backs matched what 25-01 and 25-02 recorded, so nothing earlier plans left open stayed open: the 25-01 "apply migration 0021 and read it back" item is closed by the column check above (22 migrations recorded, six of six, primary key present).

## Auth gates

None. The two development read-backs used `npx --no-install vercel env run --` with no `-e`; no `*_ENV_FILE` variable was set and `--production` was never passed.

## Known Stubs

None.

## Threat Flags

None. This plan adds one document and runs tests.

## Self-Check: PASSED

- `25-GO-LIVE-CHECKLIST.md` found; `git log` shows `9232f398` (checklist) and `3f1952da` (what the gate proved).
- Task 1 acceptance, rechecked after the commit: `CHECK_ENV_FILE=<file>`, `MIGRATE_ENV_FILE=<file>`, `MOVE_ENV_FILE=<file>` present; `--remove-unmarked`, `--check`, `--production`, `SHAPER_TIERS_LIVE`, `SHAPER_TIER_PICKER` present; line order check-columns, then migrate, then move; "immediately before the push" present; no `_ENV_FILE=` assignment other than the placeholder.
- STATE.md, ROADMAP.md and REQUIREMENTS.md untouched; `package.json` and `package-lock.json` unchanged.
- Ports 3132 and 3182 are free; the scratch baseline worktree was removed.
