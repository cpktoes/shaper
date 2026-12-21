---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
plan: 01
subsystem: payments
tags: [stripe, billing, catalogue, lookup-keys, customer-portal, tsx-script, vitest]
status: complete

requires:
  - phase: 24 planning (24-CONTEXT.md, 24-RESEARCH.md)
    provides: the rulings D-08, D-13, D-14, D-16, D-18, D-19, D-20 and the eight lookup keys
provides:
  - stripe pinned at exactly 23.4.0 (Stripe API 2026-12-16.endive)
  - lib/billing/stripe-catalog.ts (2 products, 8 prices, lookup keys, key guard, option reader, key scrubber, planCatalogue)
  - lib/billing/portal-configs.ts (2 Customer Portal setups as data, their Stripe parameters, planPortalSetups)
  - lib/billing/stripe-isolation.test.ts (who may import stripe; the pure billing modules import nothing outside)
  - scripts/stripe-catalog.ts (--describe, --check, make or repair, --live refused unless given)
affects: [24-03, 24-04, 24-05, 24-06, phase-25, phase-27, phase-29, phase-30, phase-32]

actuals:
  tokens: 29980
  tasks: 3
  commits: 5

tech-stack:
  added: ["stripe 23.4.0 (exact pin, dependencies)"]
  patterns:
    - "Pure plan-of-work: the script turns Stripe's objects into plain observed shapes; a pure function decides what to make, repair or leave alone; the script only carries the plan out"
    - "Every writing run ends in the same read-back as --check"
    - "Key guard before the SDK is loaded: classify, then keyUse, then import"

key-files:
  created:
    - lib/billing/stripe-catalog.ts
    - lib/billing/stripe-catalog.test.ts
    - lib/billing/portal-configs.ts
    - lib/billing/portal-configs.test.ts
    - lib/billing/stripe-isolation.test.ts
    - scripts/stripe-catalog.ts
  modified:
    - package.json
    - package-lock.json
    - lib/shop/shop-source.test.ts

key-decisions:
  - "The lockfile carries two label changes beside the new stripe entry (dev to devOptional on @types/node and undici-types); accepted by the orchestrator's ruling"
  - "The option reader refuses every unknown argument, not only ones that start with a dash"
  - "A pure billing module may import only from another pure billing module (stricter than 'anything in lib/billing/')"
  - "Portal parameters are written out name by name in the script, so the type check proves each name"
  - "Task 2 was committed test-first as two commits (tests, then code)"

patterns-established:
  - "scripts/stripe-*.ts and lib/billing/ are the only places that may import stripe; a test walks the source to hold it"
  - "A wrong Stripe price is replaced with a lookup-key transfer and the old one switched off; nothing is deleted or edited"

requirements-completed: []

coverage:
  - id: D1
    description: "The price list as data: two products, eight prices at 600, 4800, 1500, 12000, 300, 2400, 750, 6000 cents, founders' prices exactly half on the same products"
    verification:
      - kind: unit
        ref: "lib/billing/stripe-catalog.test.ts#the catalogue: two products and eight prices"
        status: pass
  - id: D2
    description: "The script refuses a missing key, a value that is not a key, a live key without --live, --live with a test key, and a mistyped option, each with one plain line and exit 1, before any request"
    verification:
      - kind: unit
        ref: "lib/billing/stripe-catalog.test.ts#classifyStripeKey, keyUse, readCatalogOptions"
        status: pass
      - kind: other
        ref: "STRIPE_SECRET_KEY=... npx --no-install tsx scripts/stripe-catalog.ts --check (five refusals run by hand, all exit 1)"
        status: pass
  - id: D3
    description: "Running twice changes nothing; a wrong price is replaced, never edited; extras are reported and left alone"
    verification:
      - kind: unit
        ref: "lib/billing/stripe-catalog.test.ts#planCatalogue"
        status: pass
  - id: D4
    description: "Two Customer Portal setups that never share a price, and their plan of work"
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts"
        status: pass
  - id: D5
    description: "No page, component or root file imports stripe; the pure billing modules import nothing from outside"
    verification:
      - kind: unit
        ref: "lib/billing/stripe-isolation.test.ts"
        status: pass
  - id: D6
    description: "--describe prints the catalogue with no key, directly and through `vercel env run`"
    verification:
      - kind: other
        ref: "npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --describe"
        status: pass
  - id: D7
    description: "The script makes, repairs and reads back against a real Stripe sandbox"
    verification:
      - kind: manual_procedural
        ref: "plan 24-04, once the founder's sandbox key exists"
        status: unknown

duration: 40min
completed: 2026-12-21
---

# Phase 24 Plan 01: The Stripe catalogue in code Summary

**The whole price list (two tiers, eight prices, two Customer Portal setups) now lives in the code with tests, and one re-runnable script will put it into Stripe and check it, refusing any wrong or live key. Nothing on the live site changes and no Stripe account was needed.**

## Performance

- **Duration:** 40 min of work after the lockfile ruling (two whole-suite runs of about 12 and 9 minutes included); the first session, which ended at the lockfile checkpoint, was a few minutes more
- **Completed:** 2026-12-21
- **Tasks:** 3 of 3
- **Files:** 6 created, 3 modified

## What was built, in plain English

- **The price list as data.** Low tier and High tier, each with a monthly and a yearly price ($6 / $48 and $15 / $120), and the founders' prices at exactly half ($3 / $24 and $7.50 / $60) on the same two tiers. Each price has a fixed name the app will look it up by: `low_month`, `low_year`, `high_month`, `high_year`, and the same four with `founders_` in front. Tax is added on top of every price.
- **The script, `scripts/stripe-catalog.ts`.** Three ways to run it:
  - `--describe` prints the price list and the two portal setups. It needs no key and sends nothing.
  - `--check` reads what Stripe holds and says, line by line, anything that is missing, different or extra. It changes nothing.
  - With no option it makes whatever is missing, repairs whatever differs, then does the same read-back and only ends well if Stripe matches exactly. A second run prints `nothing to change`.
- **What it will never do.** Delete anything. Edit a price's amount (Stripe does not allow that anyway: a wrong price is replaced by a new one that takes over the name, and the old one is switched off). Run on a live key unless `--live` is typed. Print the key.
- **The two Customer Portal setups.** The Customer Portal is Stripe's own page where a paying shaper changes plan, updates a card or cancels. One setup lists the four normal prices and the other the four founders' prices, so a shaper on a founders' price is only ever offered founders' prices.
- **A guard on the rest of the app.** A test reads the whole source on every run and fails if any page, component or other file outside `lib/billing/` and `scripts/stripe-*.ts` imports Stripe's package.

## The lockfile's diff in one line

One package added (`node_modules/stripe` 23.4.0, integrity `sha512-9TCSxe0M1pQheiq1CwF0at7AOLZn3FWQma5KOk3k239jNZRMbknTsMeNPQO2xCxXEzDAoYn9LNznScfroZq91A==`), none removed, and two existing entries relabelled from `"dev": true` to `"devOptional": true` (`@types/node` 20.19.43 and `undici-types` 6.21.0, versions and integrity unchanged); `package.json` gains the one line `"stripe": "23.4.0"` under `dependencies`.

## What `--describe` printed (exit 0, the same directly and through `vercel env run`)

```
product shaper_low: Low tier, tax code txcd_10103000
product shaper_high: High tier, tax code txcd_10103000
price low_month: shaper_low, 600 usd per month, tax exclusive, normal
price low_year: shaper_low, 4800 usd per year, tax exclusive, normal
price high_month: shaper_high, 1500 usd per month, tax exclusive, normal
price high_year: shaper_high, 12000 usd per year, tax exclusive, normal
price founders_low_month: shaper_low, 300 usd per month, tax exclusive, founders
price founders_low_year: shaper_low, 2400 usd per year, tax exclusive, founders
price founders_high_month: shaper_high, 750 usd per month, tax exclusive, founders
price founders_high_year: shaper_high, 6000 usd per year, tax exclusive, founders
portal setup normal (Shaper Assistant - normal): low_month, low_year, high_month, high_year
portal setup founders (Shaper Assistant - founders): founders_low_month, founders_low_year, founders_high_month, founders_high_year
stripe sdk 23.4.0, api 2026-12-16.endive
```

## Each refusal's line and exit code

| Run | Line printed | Exit |
| --- | --- | --- |
| no key (`STRIPE_SECRET_KEY=` or unset), `--check` | `No STRIPE_SECRET_KEY reached this script. Run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts` | 1 |
| `sk_live_x`, with or without `--check` | `This is a live Stripe key. Nothing was read or changed. A live run needs --live, and only the founder runs it (Phase 32).` | 1 |
| `[SENSITIVE]`, `--check` | `STRIPE_SECRET_KEY is set but is not a Stripe secret key. If it was saved in Vercel as Sensitive, Vercel hands back a blank in its place: save it again with Sensitive off.` | 1 |
| `--chek` | `Unknown option --chek. This script knows only --check, --describe, --live. Nothing was read or changed.` | 1 |
| `sk_test_x` with `--live` | `--live was given but the key is a test key. Nothing was read or changed.` | 1 |

None of these loads Stripe's package or sends a request.

## Task Commits

1. **Task 1: the script reaches Stripe's door** - `662cb6c0` (feat): the SDK pinned, the price list, the key guard, the option reader, the isolation test, the script's first path
2. **Task 2: the plan of work, pinned** - `6009a86e` (test, written first and failing) then `5dbe611d` (feat): what to make, repair or leave alone, and the two portal setups
3. **Task 3: the script, whole** - `dab3572a` (feat): read Stripe, make or repair, read back
4. **A fix found by the whole suite** - `62beed30` (fix): the stripe package named in the older test that pins the package list

## Gates

- `npx vitest run lib/billing`: 3 files, 213 tests, all passing.
- `npm test` (the whole unit suite): the first run had one failure, the package-list test described under Deviations (348 of 349 files passing, 17,197 tests passing, 1 failing, 2 skipped). After the fix the whole suite was run again: exit 0, 349 files, 17,198 tests passing, 2 skipped (the two skips are not in this plan's files). That is the 346 files and 16,985 tests from before this phase, plus this plan's 3 files and 213 tests.
- `npx tsc --noEmit -p tsconfig.json`: exit 0.
- `npm run lint`: exit 0 (three warnings in files this plan did not touch, there before).
- `git status --short -- app components public proxy.ts next.config.ts`: prints nothing.
- The script holds no `.del(` call, no `as any`, no `@ts-ignore` and no `@ts-expect-error`.
- A throwaway file with five invented parameter names made the type check fail five times, naming each one, then was removed: the type check does catch an invented name.

## A dry run against a stand-in for Stripe (not in the plan, nothing committed)

No Stripe account exists yet, so the script's working half could not be run for real. To avoid finding its first bug with the founder watching in plan 24-04, a throwaway copy of the script (one line changed, to point the client at this machine) was run against a small in-memory stand-in for the handful of Stripe addresses it uses. It went through Stripe's real package, so the way settings are written on the wire was exercised. Both files lived in the scratch folder and the copy was deleted after.

| Step | Result |
| --- | --- |
| `--check` on an empty sandbox | 12 plain lines, exit 1, nothing sent |
| first run | 2 products, 8 prices, 2 portal setups made (12 writes), read-back `catalogue as expected`, exit 0 |
| second run | `nothing to change`, 0 writes, exit 0 |
| a price set to 500, a tier renamed, a tax code removed, a price switched off, a founders' setup listing a normal price, a stray price | `--check` names every one, exit 1, 0 writes |
| a run on that | renames, sets the tax code, replaces the price and switches the old one off, switches the other back on, repairs both setups (7 writes); the stray price is reported and the run exits 1 |
| the stray price switched off by hand, then a run | `nothing to change`, exit 0 |
| two setups carrying one mark | one plain line, `Nothing was changed.`, 0 writes, exit 1 |
| a price coming back as live data under a test key | `Could not finish: Stripe answered with live data for a test key`, 0 writes, exit 1 |
| Stripe refusing the key | `Stripe did not accept this key (it may have been rolled or copied short). Nothing was changed.`, exit 1 |

The stand-in was run both ways the research was unsure about (a plain price list returning switched-off prices or not): the outcome was identical. The script never sent a delete, and only ever sent `active` when updating a price. This is a rehearsal, not proof: the real sandbox run in plan 24-04 is still the proof.

## Names that differ from "Artifacts this phase produces"

None was renamed or dropped. These were added:

- `lib/billing/stripe-catalog.ts`: the result types `StripeKeyClass`, `StripeKeyVerdict`, `KeyUseVerdict`, `CatalogOptions`; `describeCatalogueAction(action)` (the one line `--check` prints for a step); on `CataloguePlan` an `asExpected: { products, prices }` count (it feeds the `<n> of 2 as expected` lines); on the `create-price` step a `differences: string[]` list saying how the old price was wrong.
- `lib/billing/portal-configs.ts`: `PortalSetupParams` (what `portalSetupParams` returns), `PortalPlan` (what `planPortalSetups` returns, with an `asExpected` count), `portalSetupProblems(observed, mode)` (the problems that stop a run before any change), `describePortalAction(action)`.

## What in the SDK did not match the research

- **Parameter names and the two statics all matched.** `PACKAGE_VERSION` is `23.4.0` and `API_VERSION` is `2026-12-16.endive`; every name the research listed (`lookup_keys`, `transfer_lookup_key`, `tax_behavior`, `tax_code`, the portal's `features.*`) is in the 23.4.0 types.
- **The package asks for `@types/node` as an optional companion.** The research called it "zero dependencies", which is true of what it installs, but this is why npm relabelled two lockfile entries.
- **The type check proves names, not values.** Every list of allowed words in the SDK's types also accepts any other text (so that new Stripe values do not break old code). A mistyped setting name fails the type check; a mistyped value such as `at_period_end` would not. Those values are pinned word for word by the unit tests and will be proven by the sandbox run in plan 24-04.
- **The update type for a portal setup is checked by shape, not name by name.** The script writes the parameters out once against the "create" type; the same object is sent on update. I read both type lists and every name is in both.
- **Under a coding agent the SDK prints one extra line on the error stream** when it loads (`<claude-code-hint ... />`, suggesting a Stripe plugin). It appears only when an agent runs the script, never in the founder's own terminal, carries no key, and does not change the exit code. Plan 24-04's checks should not expect the error stream to be empty. No plugin was installed.
- **The Vercel command is not in this project's packages.** `npx --no-install vercel` finds the copy installed on the Mac (60.1.3), which is what the plan expects.

## Deviations from Plan

### Auto-fixed Issues

**1. [Ruling, then Rule 3] The lockfile diff touched two other entries**
- **Found during:** Task 1, step 1
- **Issue:** The plan says to stop if the lockfile changes anything beside the stripe entry. npm relabelled `@types/node` and `undici-types` from `dev` to `devOptional`, because stripe lists `@types/node` as an optional companion.
- **What was done:** Restored both files, removed the package, and stopped to report, as the plan says. The orchestrator ruled Option A: accept exactly those two label changes with version and integrity unchanged. The install was re-run and a stricter check written for the accepted rule (one package added, none removed, only those two labels, nothing else anywhere in the file) passed.
- **Files:** package.json, package-lock.json
- **Commit:** 662cb6c0

**2. [Rule 3 - Blocking] This worktree came with no installed packages**
- **Found during:** Task 1, before the install
- **Issue:** The plan expected a real `node_modules` folder. The agent worktree had none, and a symbolic link to another checkout's would have sent the install there.
- **Fix:** Made a copy-on-write clone of the `turn-on-pro` checkout's `node_modules` (`cp -Rc`), after confirming both package files were byte-identical. Every file in the clone has a link count of 1, so it shares nothing with any other checkout. It is gitignored and goes when the worktree goes. Neither the main checkout nor the `turn-on-pro` checkout received stripe: whoever merges this must run `npm install` there (the lockfile is already right).
- **Commit:** none (nothing tracked changed)

**3. [Rule 3 - Blocking] The worktree was gone when the ruling arrived**
- **Found during:** resuming after the checkpoint
- **Issue:** After the first hand-back (no changes), the agent worktree and its branch had been removed, and the session sat in the shared `turn-on-pro` checkout, where an executor must not commit.
- **Fix:** Re-created the same worktree at the same path, on the same branch name, from the same starting commit (`a74b3263`), with `git worktree add`. Nothing existing was touched. The hand-back's worktree details are the same as before.
- **Commit:** none

**4. [Rule 3 - Blocking] The worktree was not linked to the Vercel project**
- **Found during:** Task 1, the `vercel env run` check
- **Fix:** Copied the one link file (`.vercel/project.json`, the project's id and nothing secret) from the `turn-on-pro` checkout. It is gitignored. No settings file was opened or named.

**5. [Rule 2 - Stricter than written] Four rules tightened**
- The option reader refuses every unknown argument, so `check` with no dashes is refused as well as `--chek`.
- The key guard also refuses a key with a space or line break in or after it, and a beginning with nothing after it.
- The key scrubber also covers organisation keys and keys with underscores in them.
- A pure billing module may import only from another pure billing module, and the importer walk also reads test files and `.js` / `.mjs` files.

**6. [Rule 3 - Blocking] An older test pins the project's package list**
- **Found during:** the whole unit suite at the end of Task 3 (the one failure of the first run)
- **Issue:** `lib/shop/shop-source.test.ts`, written for the Board Shop, holds the names of every package the project depends on and fails when a new one appears, until its name is written there beside the reason. Adding stripe tripped it, as it is meant to. The plan did not list this file.
- **Fix:** Added `"stripe"` to that list with its reason (the founder's ruling D-13). Nothing else in the file changed.
- **Files:** lib/shop/shop-source.test.ts
- **Commit:** 62beed30

**7. [Process] The first-slice stop was run as an automated re-check**
- The config is interactive, which would mean stopping for a human look after Task 1. The orchestrator ruled that this run goes straight through, since the project puts human checks at the end of the phase and every check here is automated. Task 1's checks were re-run after its commit and passed before Task 2 began.

## Deferred Issues

None from this plan. `npm run lint` shows three warnings in files this plan did not touch (`lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`); they were there before.

## Known Stubs

None.

## For the plans that follow

- **24-04 (the sandbox run):** run `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts` and then the same with `--check`. Things only the real Stripe can confirm: that it accepts the portal settings as sent (in particular the two "wait for the period's end" rules and the return link), that a price list by lookup key behaves as assumed, and that the key the founder makes has the rights the script needs (Products, Prices, Customer Portal: read and write).
- **Phase 27 (real tier names):** change the two `name` values in `PRODUCTS` and run the script; it renames the products and touches no price.
- **Phase 29:** `findPortalSetupId(observed, set)` gives the portal setup to open; `isFoundersLookupKey(key)` says which set a plan is on.
- **Whoever merges this branch:** run `npm install` in the checkout that receives it, since `node_modules` there has no stripe yet.

## Self-Check: PASSED

- All nine files named above exist in the worktree.
- All five commits (`662cb6c0`, `6009a86e`, `5dbe611d`, `dab3572a`, `62beed30`) are on the branch.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.
