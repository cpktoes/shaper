---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 02
subsystem: billing
status: complete
tags: [tiers, stripe, catalogue, receipts, prices, source-test, vitest]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "plan 27-01: TIER_NAMES (FAIR, GOOD, EPIC) and TIER_PRICE_CENTS beside the tier table, priceText, the two files of words (lock-copy.ts, pricing-copy.ts)"
  - phase: 24-stripe-account-and-catalogue
    provides: "the Stripe price list (two products, eight prices by lookup key), planCatalogue, the catalogue script the founder runs, the four test checkouts, and the test that keeps the pure billing files pure"
provides:
  - "lib/billing/stripe-catalog.ts: the two product names read Shaper Assistant Plan: GOOD and Shaper Assistant Plan: EPIC, each built from TIER_NAMES; the four normal prices are read from TIER_PRICE_CENTS; ids, lookup keys and the four founders' prices are unchanged"
  - "lib/billing/test-checkout.ts: the four test-checkout labels are built from the tier table's names and the price list's amounts, with nothing typed"
  - "lib/billing/stripe-isolation.test.ts: a pure billing file may import one file from outside lib/billing, the tier table (TIER_TABLE_IMPORT), and nothing else"
  - "lib/entitlements/names-source.test.ts: the source test that keeps every tier name and every normal price in the tier table, and the Stripe price list out of every page and component"
affects: [27-03, 27-04, 27-05, 27-06, 27-07, 27-08, 27-09, 29, 32]

actuals:
  tokens: 14000   # chars/4 over the realized diff (about 56,000 characters of added and removed lines in 6 files)
  tasks: 2
  commits: 3      # two task commits and this summary's

tech-stack:
  added: []
  patterns:
    - "The Stripe price list is still pure, and reads exactly one file from outside its folder: the tier table, by the project's alias"
    - "A normal price is cents in the tier table; the price list reads it, the page writes it with priceText, and nobody types it"
    - "The founders' half prices are typed in the price list and nowhere else, so no page can carry them"
    - "A source test never types what it guards: every pattern and every invented offender is built from TIER_NAMES and TIER_PRICE_CENTS"

key-files:
  created:
    - lib/entitlements/names-source.test.ts
  modified:
    - lib/billing/stripe-catalog.ts
    - lib/billing/stripe-catalog.test.ts
    - lib/billing/stripe-isolation.test.ts
    - lib/billing/test-checkout.ts
    - lib/billing/test-checkout.test.ts

key-decisions:
  - "The tier table is let into the pure billing files by one spelling only, the project's alias, so a relative path to it is refused and there is one line to look for"
  - "The founding shaper's test-checkout line quotes its $3.00 from the price list too, so a founders' price is typed in one file"
  - "The price rule lets through the same dollars with other cents and a longer figure that only starts the same, so an honest number is never failed"
  - "The page-and-component rule sees a direct import of the price list only, as the plan asks; it does not follow a file that hands the price list on"

patterns-established:
  - "Plans 27-03 to 27-09 keep lib/entitlements/names-source.test.ts green: read a name from TIER_NAMES and a price from TIER_PRICE_CENTS through priceText, and never import lib/billing/stripe-catalog from app/ or components/"
  - "A test that must quote the founder's wording does it once, in one test, and every other test reads the code's own value"

requirements-completed: [TIER-01]

coverage:
  - id: D1
    description: "Stripe's two products are named Shaper Assistant Plan: GOOD and Shaper Assistant Plan: EPIC, built from the tier table's names, with the ids they have always had"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "lib/billing/stripe-catalog.test.ts (the two products carry the founder's words for a card receipt)"
        status: pass
    human_judgment: false
  - id: D2
    description: "An account still under the old names gets exactly two changes, one name each, and no price is touched; an account already under the new names gets nothing to change; a check run names each product and its new name in full"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "lib/billing/stripe-catalog.test.ts (planCatalogue: the rename to the founder's words changes two names and nothing else)"
        status: pass
      - kind: manual_procedural
        ref: "the founder's two commands below, in Stripe's test mode; never run by an agent"
        status: unknown
    human_judgment: true
    rationale: "The rename reaches Stripe only when the founder runs the catalogue command himself. The unit tests prove what the command would do; they cannot prove it was done"
  - id: D3
    description: "The four normal prices are read from the tier table and typed nowhere else; the four founders' prices are still 300, 2400, 750 and 6000 cents, typed in the price list only"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "lib/billing/stripe-catalog.test.ts, lib/entitlements/names-source.test.ts (a normal price is typed once)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The founder's four test-checkout labels read GOOD monthly, $6.00; GOOD yearly, $48.00; EPIC monthly, $15.00; Founders' GOOD monthly, $3.00, each built from the table and the price list"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "No file outside the tier table types a tier's name or a normal price, no library or script string holds an old stand-in name, no page or component imports the Stripe price list, and no file of words writes a tier's name in lower or mixed case"
    requirement: TIER-01
    verification:
      - kind: unit
        ref: "lib/entitlements/names-source.test.ts (54 tests)"
        status: pass
    human_judgment: false
---

# Phase 27 Plan 02: Receipt Names in the Stripe Price List, and One Home for Names and Prices Summary

**A card receipt will read "Shaper Assistant Plan: GOOD" or "Shaper Assistant Plan: EPIC" once the founder runs the catalogue command, the four normal prices now live in one place, and a test fails the day any file types a plan's name or price of its own.**

## Performance

- **Duration:** about 20 minutes
- **Started:** 2026-12-25T17:30:00Z
- **Completed:** 2026-12-25T17:50:00Z
- **Tasks:** 2 of 2
- **Files changed:** 6 (1 new, 5 edited), every one on the plan's own list

## What each person sees

### A shaper, a visitor, the live site

Nothing changes on any screen, any printout or any word, with the plans switched off, at interim or switched on. No page reads the Stripe price list, and a test now holds that.

### A paying shaper's card receipt

Not changed yet. Stripe still calls the two paid plans "Low tier" and "High tier" until the founder runs the catalogue command below. After that a receipt reads "Shaper Assistant Plan: GOOD" or "Shaper Assistant Plan: EPIC". The prices, and the keys the app finds them by, do not change.

### The founder, at his test checkouts

The four test-checkout labels the tool prints now read: GOOD monthly, $6.00; GOOD yearly, $48.00; EPIC monthly, $15.00; Founders' GOOD monthly, $3.00.

## The founder's two commands (Stripe test mode)

These are for the founder to type. No agent ran them, and no agent runs them.

Rename the two products in the Stripe sandbox, then read everything back:

```
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
```

Then check, changing nothing:

```
npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check
```

What the script's own code prints (read from the script, not seen in a run):

- The first command prints `renamed product shaper_low to Shaper Assistant Plan: GOOD` and `renamed product shaper_high to Shaper Assistant Plan: EPIC`, then the read-back, ending in `catalogue as expected: 2 products, 8 prices, 2 portal setups; livemode false on every object`.
- The second prints the same read-back and the `catalogue as expected` line, and exits 0.
- If the check is run before the first command, it reports exactly two lines, `differs: product shaper_low needs its name set to "Shaper Assistant Plan: GOOD"` and the same for `shaper_high`, and exits 1. That is the expected state of the sandbox between this plan and the founder's run.

The live rename is Phase 32, with `--live`, by the founder.

## Accomplishments

- **Receipts will carry the founder's words.** The price list builds each product's name as "Shaper Assistant Plan: " and the tier's name from the tier table. Rename a tier there and its product follows. The product ids, the price ids and the lookup keys never change with a name.
- **A normal price is typed once.** The price list no longer types 600, 4800, 1500 or 12000. It reads them from the tier table, the same figures the pricing page and the lock windows read, so the page and Stripe cannot show two prices.
- **The founders' half prices stay out of every page.** They are typed in the price list and nowhere else. A page or component that imports the price list fails a test.
- **A guard for the rest of the phase.** `lib/entitlements/names-source.test.ts` reads every file of the app, its components, its library and its scripts (about 650 files) and names, in one plain sentence, the file that typed a name or a price and what to do instead.

## Task Commits

1. **Task 1: receipts read the founder's words, and the normal prices live in one place** - `1eb90c87` (feat)
2. **Task 2: the source test that holds every tier name and normal price to the tier table** - `3a7d80e5` (test)

## Checks run

| Check | Result |
|-------|--------|
| `npx next typegen` | exit 0 |
| `npx tsc --noEmit` (after each task) | exit 0 |
| `npm run lint` (after each task) | exit 0 (no errors; the same 3 warnings in test files this plan did not touch) |
| `npx vitest run lib/billing lib/entitlements` (Task 1's gate) | 18 files, 1,427 tests, all passing |
| `npx vitest run lib/entitlements/names-source.test.ts lib/entitlements/switch-source.test.ts` (Task 2's gate) | 2 files, 88 tests, all passing |
| `npx vitest run lib/entitlements lib/billing components/locks lib/pricing` | 22 files, 1,578 tests, all passing |
| Every `*-source.test.ts` in the repository | 15 files, 457 tests, all passing |
| The two pure billing files loaded under tsx from a scratch file (no Stripe, no network) | the two names, the eight prices and the four labels print as above |
| `scripts/`, `package.json`, `package-lock.json`, `components/tier-picker.tsx`, `e2e/`, both Playwright configs, `lib/geometry/` | unchanged |
| The whole `npm test` | not run here, by the orchestrator's ruling: three executors share this machine. The orchestrator runs it on the merged branch |

Every vitest run used `--maxWorkers=2`. No browser spec is named by this plan and none was run. Nothing needed the development database, so `vercel env run` was never used.

## Deviations from Plan

### One gate left to the orchestrator

**1. The whole `npm test` was not run.** The plan asks for it once at the end. The orchestrator ruled it out for this wave (it takes about 25 minutes under load and fails on time limits alone) and runs it on the merged branch. Everything this plan touches was run: the billing, tier, lock and pricing folders, and every source test in the repository.

### Small things beyond the plan's words

**2. The founding shaper's test-checkout line quotes its price from the price list.** The plan asks for the four labels to be built. The same case's "what to expect" line also typed `$3.00`. The plan's own rule is that a founders' price is typed in the price list and nowhere else, so that line now reads the figure from there. The words the founder sees are the same, letter for letter.
- **Files modified:** `lib/billing/test-checkout.ts`, `lib/billing/test-checkout.test.ts`
- **Commit:** `1eb90c87`

**3. The tier table is let in by one spelling.** The plan says "by its alias path". The isolation test takes that strictly: `@/lib/entitlements/tier-table` (with or without `.ts`) is allowed, and the same file reached by a relative path is refused, with a test that says so. Six invented imports of other outside files are still caught.

**4. The price rule is a little kinder than the plan's sentence.** The plan says a typed price is the amount "not followed by another digit". Read strictly that would fail "$6.50", which is not one of the four prices. The rule lets through the same dollars with other cents, and a longer figure such as "$120,000". "$6", "$6.00" and "$6." at a sentence's end are all still caught.

**5. Three extra checks in the new test.** The tier table types each name once and each normal price once; the price list really imports the table and reads all four prices from it; and the walk is proved able to see an import of the price list (it finds the billing files that read it).

No file outside the plan's `files_modified` list was edited.

### What the new test does not see

- **A file that hands the price list on.** The rule refuses a page or component that imports the price list itself. A library file outside `app/` and `components/` that imported it and passed its prices to a page would get past. Nothing does that today: the only files that import it are in `lib/billing/` and `scripts/`.
- **A year's price written by the month.** The pricing page shows "$4" and "$10" (a twelfth of a year). The plan builds the rule from the four prices in the table, so a typed "$4" is not caught.
- **A stand-in name in `components/` or `app/`.** Left out on purpose until plan 27-07 moves the picker's labels, as the plan rules.

### For later plans to know

- **Phase 29 (checkout).** A server route under `app/` that imports the price list directly will fail the new test. It should read it through a file under `lib/billing/`, or the test's rule should then be narrowed to files a browser loads.
- **A comment in the catalogue script is now a word out of date.** `scripts/stripe-catalog.ts` line 45 calls the price list "pure and import-free". It is still pure, and now takes one import, the tier table. The script is not this plan's to edit, so the comment stands.

## TDD Gate Compliance

Each task's tests were written and seen failing before its code. Task 1: nine new cases failed against the old names and labels, and nothing else did. Task 2 is a test file, so its proof ran the other way: two scratch files that typed a name, a price and a stand-in name, and imported the price list, were put in the real folders; five of the test's checks failed, each naming the file; the two files were then removed. The brief orders one commit per task, so there is no separate `test(...)` commit before Task 1's `feat(...)`.

## Known Stubs

None.

## Threat Flags

None. The plan's four threats are handled as planned: no Stripe command was run (T-27-06), a page or component that imports the price list fails a test (T-27-07), the normal cents exist once and a typed copy fails a test (T-27-08), and no package was installed (T-27-SC).

## Issues Encountered

None. The shared defect ledger (`.planning/WINDOWS.md`) was left alone, so that three executors do not all add to the end of one file; the one unrun gate is deviation 1 above.

## User Setup Required

The founder's two commands above, in Stripe's test mode, when he is ready. Plan 27-09's walk list carries them. Nothing else: no setting, no key, no database change.

## Next Phase Readiness

- Plans 27-03 to 27-09 must keep `lib/entitlements/names-source.test.ts` green. A failure names the file and says what to read instead.
- Plan 27-07 moves the picker's three labels to `TIER_NAMES`. When it has, the stand-in rule could take in `components/` too, as a one-word change in `NO_STAND_IN_FOLDERS`.
- The founder's run of the catalogue command is the only step between this plan and receipts that read his words in the sandbox.

## Self-Check: PASSED

- `lib/entitlements/names-source.test.ts` and this summary exist on disk.
- Commits `1eb90c87` and `3a7d80e5` are in `git log`.
- `git diff --name-status` from the plan's base to its last task commit lists 6 files, the same 6 as the plan's `files_modified`.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*
