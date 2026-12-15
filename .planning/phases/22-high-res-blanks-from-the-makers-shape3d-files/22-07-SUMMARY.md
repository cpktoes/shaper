---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
plan: 07
subsystem: go-live
status: complete
tags: [go-live, gate, migration, deploy, seed]
requires: [22-01, 22-02, 22-03, 22-04, 22-05, 22-06]
provides: [phase 22 live on https://www.shaperassistant.com]
affects: [main, production database, CLAUDE.md]
requirements: [D-01, D-02, D-03, D-05, D-13, D-14, D-15]
key-files:
  created:
    - .planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/22-07-GATE.md
    - .planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/22-07-SUMMARY.md
  modified:
    - CLAUDE.md
decisions:
  - "Production's connection string comes from a file the founder writes by hand from Neon's console; `npm run db:migrate:prod` no longer reaches production (Vercel marks every Postgres URL Secret, so `vercel env pull` writes `[SENSITIVE]`) — recorded in CLAUDE.md's Database section"
  - "A production connection file named `.env.production*` is also read by Next.js in any local production build and outranks `.env.local`, so it is deleted the moment the last command is done — recorded in the same paragraph"
metrics:
  started: 2026-12-15T14:11:36Z
  completed: 2026-12-15
actuals:
  tokens: 2500   # chars/4 over the two hand-written changes (the CLAUDE.md paragraph and the gate record); the summary adds about 1,500 more
  tasks: 4
  commits: 2     # the gate record, then this record (the spec fix f00e4ad2 was the orchestrator's)
---

# Phase 22 Plan 07: Go live — the gate, the founder's migration, the push, the seed

## What changes for the shaper

**The makers' own curves are live on www.shaperassistant.com (2026-12-15).** ROCKER's Pick a Blank now offers 230 blanks
(US Blanks 104, Arctic Foam 34, Marko Foam 31, Millennium Foam 61), and 142 of them carry the maker's own curve read from
the maker's Shape3D file, so a file-backed blank's card shows six-inch figures instead of reading `From the printed
catalog`. Seven new blanks (such as the `7'3"AX`) are in the list. The four preset boards open in their makers' file-backed
blanks. The founder walked the live checks on the site and typed **"live"**.

## Task 1 — the gate (main checkout, 2026-12-15)

**In plain English:** every automatic check was run on the finished branch the way it is served to shapers. The one red
was real: the Longboard's PLANING tables changed by a sixteenth when the Longboard moved onto its maker's file blank, and
three desktop-only browser checks still held the old printed figures. They were fixed (spec-only, `f00e4ad2`) and the
whole desktop project was rerun clean.

| # | Command | HEAD | EXIT | Duration | Result |
|---|---|---|---|---|---|
| 1 | `npm run lint` | ee665c3a | 0 | 41 s | 0 errors, 1 old warning |
| 2 | `npx tsc --noEmit -p tsconfig.json` | ee665c3a | 0 | 10 s | clean |
| 3 | `npx vitest run` | ee665c3a | 0 | 558 s | 333 files, 16,638 passed, 2 skipped |
| 4 | `npm run build` | ee665c3a | 0 | 47 s | built |
| 5 | `npm run test:e2e` (full, 4,323 tests) | ee665c3a | 1 | 2 h 28 min | 2,711 passed, 1,607 skipped, 5 failed (all `[desktop]`, the Longboard's PLANING figures) |
| 5b | `npx playwright test --last-failed` | ee665c3a | 1 | 35 s | the same five failed again: not flakes |
| 5c | `npx playwright test --project=desktop` | f00e4ad2 | 0 | 58 min | 1,093 passed, 348 skipped, 0 failed |
| 6 | `npm run test:e2e:prod` | ee665c3a | 0 | 135 s | 54 passed, 3 skipped |

Rows 1–4 and 6 stand at the pushed HEAD: the two commits since `ee665c3a` (`1d78afce`, a todo file; `f00e4ad2`, three
browser specs) touch nothing the unit suite, lint, types or the production build read. The three D-01/D-02 checks, at
`f00e4ad2`: `grep -c 3D_blank_files` over `origin/main..premium-branding` printed `0`; `git check-ignore -v
db/seed/blanks/3D_blank_files/` answered `.gitignore:72:/db/seed/blanks/3D_blank_files/`; nothing under `app/`, `public/`,
`components/` or `lib/export/` mentions the folder. Full detail: `22-07-GATE.md` (committed `e7494d95`).

## Task 2 — the migration, by the founder's hand (before the push)

He ran it himself from a production connection file he had written by hand for migration 0019 (2026-12-14) and reused;
it held the production string and is now deleted. Migration 0020 adds three nullable columns to `blanks`.

- Before: `blanks: curves missing, rocker_name missing, rockers missing (0 of 3 columns)` and `drizzle migrations recorded: 20`.
- After: `blanks: curves jsonb, rocker_name text, rockers jsonb (3 of 3 columns)` and `drizzle migrations recorded: 21`;
  every other table unchanged.
- He answered **"go"**.

## Task 3 — the push and the deploy

- Push by the orchestrator: `4f8c1818..e7494d95  premium-branding -> main` (full sha
  `e7494d953cbb9609ef688b4497cc7be763a83dda`).
- Deploy watched every 30 s with `gh api repos/cpktoes/shaper/commits/<full sha>/status`: `pending` at 20:36:10, 20:36:40
  and 20:37:11 UTC, then **`success` (Vercel: "Deployment has completed", 20:37:24Z; seen 20:37:41Z)**, under two minutes
  from the first read. The marker string in the plan (`From the printed catalog`) is client markup, so the sha's status
  was the proof used.
- From outside: `https://www.shaperassistant.com/api/blank-catalog` answered `200`, a fresh `MISS`, `status: ok`, 219
  pickable blanks and none carrying curves yet (the seed had not run, as intended). That proves the new code and the
  migrated columns agree; no executor command touched production.

## Task 4 — the seed, by the founder's hand (after the deploy)

His terminal's seed output, and the same three lines again from `--check`:

```
blanks: 230 (US Blanks 104, Arctic Foam 34, Marko Foam 31, Millennium Foam 61); pickable: 230
file-backed: 142 of 230 carry curves
matching the shipped catalogue exactly: 230 of 230
```

He then deleted his production connection file (`rm` returned cleanly), walked the live checks on
www.shaperassistant.com and typed **"live"**.

## The record

CLAUDE.md's Database section now has the paragraph "Production's connection string comes from a file the founder writes
by hand": the hand-written file route (named for the one command that needs it through `MIGRATE_ENV_FILE`,
`CHECK_ENV_FILE`, `SEED_ENV_FILE`), why `npm run db:migrate:prod` no longer reaches production (Vercel marks every
Postgres URL Secret, so `vercel env pull` writes `[SENSITIVE]`), the read-backs that are the proof, the order kept
(additive migration, deploy, seed), and the warning that a file named `.env.production*` is read by Next.js itself in
any local production build and outranks `.env.local`, so it must not stay in the folder.

## Deviations from Plan

**1. [Gate red, fixed outside this plan] Five Longboard PLANING browser checks failed in the full run.** Found during
Task 1. Cause: 22-06 moved the Longboard onto its maker's file blank and updated `e2e/new-board.spec.ts` but not
`rocker-cut`, `rocker-planing` and `summary-planing`. Fix: commit `f00e4ad2` (the orchestrator's, spec-only, the three
specs now work the figures out from the app's own maths); rerun of the whole desktop project green (5c). No product code
changed.

**2. [Recipe] The founder reused his existing production connection file** rather than writing a new `.env.production.hand`
as the plan said; it is deleted. The written recipe in CLAUDE.md now warns not to leave any `.env.production*` file in
the folder.

Otherwise the plan executed as written.

## Known Stubs

None.

## Self-Check: PASSED

The gate record exists and is committed (`e7494d95`), the push and the deploy status name the same full sha, and
CLAUDE.md carries the new paragraph.
