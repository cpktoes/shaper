---
phase: quick-261214-kh3
plan: 01
subsystem: shop
tags: [community-board-shop, rating, weighted-score, postgres, drizzle]

requires:
  - phase: 21-community-board-shop
    provides: the weighted "top" score (D-08), the Shop's order and tie-break (D-09), the browser stand-in shelf
provides:
  - the Shop's score anchored at a fixed 3.5 (SHOP_PRIOR_MEAN) in the TypeScript oracle, the SQL ORDER BY and the stand-in
  - the score written with one division, in the same order in TypeScript and SQL, so true ties come out exactly level
  - D-08's promises and the founder's walk pinned in unit tests; the twenty-board practice shelf pinned by name
affects: [community-board-shop, shop-order]

actuals:
  tokens: 6500    # chars/4 over the realised diff of the eight touched files (25,911 chars)
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "One formula, one operation order, in both the TypeScript oracle and the SQL ORDER BY, pinned by a source-text test"

key-files:
  created: []
  modified:
    - lib/shop/rating.ts
    - lib/shop/rating.test.ts
    - lib/db/shop-queries.ts
    - lib/db/shop-queries.test.ts
    - lib/shop/shop-stand-in.ts
    - lib/shop/shop-stand-in.test.ts
    - .planning/phases/21-community-board-shop/21-CONTEXT.md

key-decisions:
  - "The Shop's score leans on a fixed middling 3.5 board, never on the Shop's live average (the founder, 2026-12-14)"
  - "The score is written (v·R + m·C) / (v + m) with one division, in the same order in TypeScript and SQL, so true ties are exact (the planner's call)"

patterns-established:
  - "The SQL score template is pinned whitespace-collapsed against the exact expression, so the oracle and the database cannot drift apart"

requirements-completed: [KH3-R1, KH3-R2, KH3-R3, KH3-R4]

coverage:
  - id: D1
    description: "The founder's walk: his 5, then two 4s, then one 4"
    requirement: KH3-R1
    verification:
      - kind: unit
        ref: "lib/shop/rating.test.ts#the founder's walk, 2026-12-14: one 4 no longer stands above two 4s (quick 261214-kh3)"
        status: pass
    human_judgment: false
  - id: D2
    description: "D-08's promises against the fixed anchor: one 5 above two 4s, five 4s level and first on count, six 4s above, seventeen 5s to pass forty 4.8s"
    requirement: KH3-R2
    verification:
      - kind: unit
        ref: "lib/shop/rating.test.ts#the fixed 3.5 anchor (the founder, 2026-12-14, quick 261214-kh3)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Exact ties: 3.5 at every count 1–200; strict lift above 3.5 and strict sink below at every whole/half-star average"
    requirement: KH3-R3
    verification:
      - kind: unit
        ref: "lib/shop/rating.test.ts#a board averaging exactly 3.5 scores exactly 3.5 at every count, so more ratings win the tie"
        status: pass
    human_judgment: false
  - id: D4
    description: "SQL score is the exact one-division expression on the two constants; only a per-board avg( remains; practice shelf order pinned; all Shop browser specs and the production real read green"
    requirement: KH3-R4
    verification:
      - kind: unit
        ref: "lib/db/shop-queries.test.ts#writes the score as rating.ts's weightedRating, one division, in the same order (quick 261214-kh3)"
        status: pass
      - kind: unit
        ref: "lib/shop/shop-stand-in.test.ts#the shelf reads as the live Shop would"
        status: pass
      - kind: e2e
        ref: "PW_PROD_PORT=3138 npm run test:e2e:prod (shop-stand-in.spec.ts: the real read ran)"
        status: pass
    human_judgment: false
  - id: D5
    description: "On the live Shop after the next deploy, a board with two 4s stands above a board with one"
    verification: []
    human_judgment: true
    rationale: "Only the live site, with the founder's real ratings, shows the order he complained about; it ships with the next deploy"

duration: 42min
completed: 2026-12-14
status: complete
---

# Quick 261214-kh3: The Shop's Score Leans on a Fixed 3.5 Summary

**In the Community Board Shop, every board's place now leans on a fixed middling 3.5-star board instead of the Shop's own average, so a second 4-star rating lifts a board instead of dropping it — his 5 stays on top, two 4s come next, one 4 last.**

## Performance

- **Duration:** about 42 min (14:59 to 15:41, most of it waiting on a heavily loaded machine)
- **Tasks:** 3
- **Files changed:** 7 (plus this SUMMARY)

## What changed on the shelf

The founder walked the live Shop on 2026-12-14 with three rated boards: his own 5, a board with one 4, and a board with
two 4s. The Shop's live average was 4.25, so every further 4 pulled a board *down*, and the Shop read his 5 (4.375),
then one 4 (4.208), then two 4s (4.179) — "a board with 1 4star is before a board with 2 4star ratings".

Now every board leans on a fixed middling 3.5. The same three boards read his 5 (3.750), two 4s (3.643), one 4 (3.583).
Any rating above 3.5 lifts its board; any below sinks it; rating one board never moves another.

| Board | Score | Note |
|---|---|---|
| one 4 | 3.583333 | |
| two 4s | 3.642857 | above one 4: the founder's case |
| one 5 | 3.75 exactly | above two 4s |
| five 4s | 3.75 exactly | level with one 5; the tie-break (more ratings first) puts five 4s above |
| six 4s | 3.772727 | beats one 5 outright |
| forty 4.8s | 4.655556 | beats one 5; seventeen 5s (4.659091) are the first to pass it, sixteen (4.642857) do not |
| one 1 | 3.083333 | under the anchor |
| any count at exactly 3.5 | 3.5 exactly | in the one-division form only |

**The tie case, measured:** five 4s and one 5 both score exactly 3.75. In the test, the one 5 is the newer board and
has the larger id, so date and id both favour it — and the five 4s still come first, on their count alone.

## The one-division form, and why (the planner's call)

The score is now written `(v · R + m · C) / (v + m)`: the same number as the old `v/(v+m) · R + m/(v+m) · C`, but with
one division, done in the same order in the app and in the database. The old two-part form rounded differently from
count to count: a board averaging exactly 3.5 came out a hair above 3.5 at 7, 8 and 20 ratings and a hair *below* at
10 (checked again here: 3.4999999999999996), so a ten-rating 3.5 board would have stood under a two-rating one — the
founder's complaint again, right at the anchor. In the one-division form every count at 3.5 is exactly 3.5 (pinned for
counts 1 to 200), so real ties stay ties and the "more ratings first" rule decides them.

## The practice shelf (the browser tests' stand-in), before and after

After, rated boards top to bottom: Uncle Bob's Overhead Point Break Rhino Chaser (5 × 1,234), Mid-length (4.95 × 20),
Channel Bottom Thruster (4.9 × 22), Shortboard 6'0" (4.75 × 40), Noserider 8'8" (4.7 × 30), Fish (4.6 × 12),
**Log 9'4" (4.4 × 15), Longboard 12'0" (4.2 × 7), Groveler Fish (3.9 × 9), Winged Step-Up (4 × 3), Twin Fish 5'8"
(3.8 × 5), My Daily Driver (3.5 × 2), Step-Up 6'6" (1 × 1), Egg 8'0" (2.5 × 4)**. Then the unrated boards, newest
first: Grom Stick 4'0", Big Wave Gun for the Biggest Day of the Long Winter Swell 9', Keel Twin, Point Break Mid 7'8",
Summer Board 6'2", Longboard. Measured by running `standInShopRows(20)` after the change — identical to the plan's list.

Before (live average 4.94 over these rows), places 7–13 read Winged Step-Up, Log 9'4", My Daily Driver,
Longboard 12'0", Twin Fish 5'8", Step-Up 6'6", Groveler Fish. The new test pins all twenty names, so it fails if a
Shop-wide average ever comes back into the order.

## Readers of the Shop's old average: what changed, and what was left alone

Changed:
- `lib/shop/rating.ts` — the 3.5 constant is now `SHOP_PRIOR_MEAN`; `weightedRating(mean, count)` and
  `orderForShop(boards)` take no outside average; the header says the anchor is fixed and why.
- `lib/db/shop-queries.ts` — the subquery that averaged every rating in the Shop is gone, along with the line that
  called it; the score is the one-division expression on `SHOP_PRIOR_VOTES` and `SHOP_PRIOR_MEAN`. The `ORDER BY` list,
  the public and unhidden filters, the selects, the joins and the three exported reads are as they were.
- `lib/shop/shop-stand-in.ts` — its own Shop-wide average helper is gone; `standInShopRows(count)` and
  `applyStandInState(rows, state, count)` order with `orderForShop(rows)` / `orderForShop(kept)`.
- The three test files, moved to the new shapes and extended (below).
- `21-CONTEXT.md` — D-08 ends with a dated note of the founder's ruling; D-08's own words and every other line unchanged.

Read and left alone (as the planner checked): `shop-board.test.ts`, `shop-hidden-read.test.ts`, `shop-source.test.ts`,
`shop-wire.test.ts`, `display-name-choice.test.ts`, `e2e/shop-logo.spec.ts`, `lib/shop-server.ts`,
`lib/shop-stand-in-server.ts`, `lib/shop-logo-server.ts`. Shaper-facing words (`shop-copy.ts`, privacy and terms,
`app/shop/page.tsx`) say nothing about the average and stay true. The negative search for the four old names over
`lib`, `app`, `components` and `e2e` (leaving out the one test that names them in its own regex) finds nothing.

## Gate

| Command | EXIT | Duration | Result |
|---|---|---|---|
| `npx tsc --noEmit` | 0 | 12 s | clean |
| `npm run lint` | 0 | 45 s | 0 errors, 1 warning — pre-existing, `lib/db/import-designs-action.test.ts` `_calls` unused, not this plan's |
| `npm test` | 1 | 852 s | 313 of 316 files, 16,452 passed, 4 failed, 2 skipped — all four were time limits under a load average of about 150 (three 5 s timeouts and one "under a second" timing), in `blank-fit.test.ts`, `board-surface.test.ts`, `brd-fit.test.ts`, none touched here |
| `npx vitest run` the three files alone | 0 | 172 s | 3 files, 1,509 passed — load flakes, not real |
| `PW_PORT=3137 npx playwright test` the ten Shop specs, three projects | 0 | 1,084 s | 290 passed, 58 skipped (each spec's own project skips), 0 failed, 0 flaky |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | 0 | 147 s | 54 passed, 3 skipped; "the real read ran" passed on iPhone, Android and desktop, so the new `ORDER BY` ran on the development branch's Postgres without error |

During the task runs: Task 1's three suites (78 passed), `tsc` (EXIT 0), the negative search (EXIT 0) and
`e2e/shop-home.spec.ts` on desktop (5 passed, 1 skipped, EXIT 0); Task 2's three suites (85 passed, EXIT 0) and the
negative search (EXIT 0). The RED run before the change failed 13 tests, as it should.

The production log carries three "The destination stream closed early" server lines; each follows a
`phone-controls-clear-undo` case (a page still streaming as the test moves on), not the Shop read.

## Two quirks for the founder (unchanged by this fix, from D-08's own pull)

- A board with a single 1-star rating (3.083) stands above a board with four ratings averaging 2.5 (3.056): the one
  rating hasn't yet pulled its board far from the middling 3.5.
- A board with nine ratings averaging 3.9 (3.757) stands above one with three ratings averaging 4.0 (3.688): more
  ratings make the 3.9 count for more.

Both are how the weighted score is meant to behave; if either reads wrong to him, it is the m = 5 weight to revisit,
not the anchor.

## Task Commits

1. **Task 1 (tracer): the fixed anchor through the score, the SQL order and the stand-in** — `acde1b79` (fix)
2. **Task 2: D-08's promises and the practice shelf pinned** — `49200670` (test)
3. **Task 2: D-08's dated note** — `9b4dbf3d` (docs)

## Deviations from Plan

None in what was built. Two small additions inside the plan's own tests: case f also checks the 3.5 board at each count
through the shared `weightedRating` (as planned), and Task 1's RED step added a one-line test that `weightedRating(4, 2)`
beats `weightedRating(4, 1)` in the weightedRating describe, as the behaviour list asked. The tracer's interactive
checkpoint was not raised: the plan and the orchestrator both say there is no checkpoint (the founder ruled the fix),
and the tracer's own verify was re-run green before Task 2.

## Going live

No database change and nothing to run against production first. It ships with the next deploy. On the live site, a
board with two 4s will stand above a board with one, and his own 5 stays on top. This branch was not pushed.

## Self-Check: PASSED

- FOUND: lib/shop/rating.ts (contains `export const SHOP_PRIOR_MEAN = 3.5;`)
- FOUND: lib/db/shop-queries.ts (contains `${SHOP_PRIOR_MEAN}::float`)
- FOUND: lib/shop/shop-stand-in.ts (contains `orderForShop(rows)`)
- FOUND: commits acde1b79, 49200670, 9b4dbf3d
