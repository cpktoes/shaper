---
phase: 30-the-founders-reward
plan: 08
subsystem: billing
status: complete
tags: [early-users, words, walk-sheet, go-live, production-build, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plans 30-01 to 30-07 and 30-10: the early user's dates, prices, windows, pricing page, Your plan, strip and founder's notes, as the code says them now"
  - phase: 30-the-founders-reward
    provides: "plans 30-05 and 30-06: the go-live page's steps for the marking run and for the seller's two settings"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the form of the words page held to the code, and of the walk sheet"
provides:
  - "30-WORDS.md: every new or changed word of the phase, screen by screen, held to the code by components/billing/phase30-words.test.ts"
  - "30-WALK.md: the founder's fifteen-minute sitting with test money, with the before-the-push migrations at its top"
  - "The go-live page in the order the steps are done, with the live catalogue run, the terms' date step and the notice added"
  - "e2e/prod/terms-day.spec.ts and e2e/prod/seller-line.spec.ts: two checks on the built site, for npm run test:e2e:prod"
affects: [30-09, 31, 32]

actuals:
  tokens: 24500   # chars/4 over the diff from the base commit to the last task commit
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A words page is written by its test from the app's own words. The hand-written part above the tables quotes words too, and those quotes are held as well."
    - "A check on built files has a control: it first finds a text that must be there, and only then says another is missing."

key-files:
  created:
    - components/billing/phase30-words.test.ts
    - .planning/phases/30-the-founders-reward/30-WORDS.md
    - .planning/phases/30-the-founders-reward/30-WALK.md
    - e2e/prod/terms-day.spec.ts
    - e2e/prod/seller-line.spec.ts
  modified:
    - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md
    - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md

key-decisions:
  - "Words worth a second look holds only the three things the founder has not seen or been asked about, each with one suggested answer."
  - "The go-live page's steps are numbered again in the order they are done. What was step 3a is step 1, and says so."
  - "The day the Terms are dated stands on the words page as the real Terms page has it, so the commit that changes it must write both words pages again. That is a step on the go-live page."

patterns-established:
  - "A new entry in PRICING_COPY.early, EARLY_COPY, EARLY_USER_COPY or SELLER_COPY with no row on the words page fails by its name."

requirements-completed: []   # the plan names GRANT-03, FOUND-02 and FOUND-03; they wait for the new free-month rule and the moved gate

coverage:
  - id: D1
    description: "Every new or changed word of the phase is on one page and can't drift from the code"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "components/billing/phase30-words.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "One sheet for the sitting, and one go-live list in the order it is done"
    requirement: GRANT-03
    verification:
      - kind: other
        ref: "the plan's searches of both pages; each pasted line read against its script's header (table below)"
        status: pass
    human_judgment: true
    rationale: "Whether a step is clear is the founder's to say, at the sitting."
  - id: D3
    description: "On the built site the Terms file travels with the pages a plan is sold from, and neither the Terms nor the seller's settings reach a browser's files"
    verification:
      - kind: e2e
        ref: "e2e/prod/terms-day.spec.ts, e2e/prod/seller-line.spec.ts (never run on a real build)"
        status: unknown
    human_judgment: false
  - id: D4
    description: "The phase-wide gate"
    requirement: FOUND-03
    verification:
      - kind: other
        ref: "moved to after the plan that builds the new free-month rule; what did run is listed under The gate"
        status: unknown
    human_judgment: false

duration: about 2h 15m
completed: 2026-12-29
---

# Phase 30 Plan 08: The Words Page, the Walk Sheet, the Go-live List and the Gate Summary

**Every new word of the early user's offer is on one page the founder can mark up, held to the code line for line. He has one short sheet for the test sitting and one go-live list in the order he does it. No app code changed.**

**The two new checks on the built site have not run against a real build.** A worktree can't build the site. The orchestrator runs them with `npm run test:e2e:prod`.

**The phase-wide gate was moved.** While this plan ran, the founder ruled that a plan bought in the free month starts, and is first charged, on the day the free month ends. A separate plan builds that, and the gate runs after it.

**So three pages are out of date until that plan revises them.** `30-WORDS.md`, `30-WALK.md` and the go-live page say what the code says today: paying ends the free month at once. Don't hand them to the founder yet. No word or code was changed for the new rule here.

## What was made

### 1. The words page (`30-WORDS.md`)

Ten tables, one for each place the words show: the pricing page, the payment windows, the price that changes while a window is open, who is selling, Your plan, the strip, the founder's own notes and what the two scripts print. The days come from one made-up launch day and the seller is made up.

Above the tables are the founder's own part: what the page is, room for his notes, and three things worth a second look, each with one suggested answer.

The check bites. I changed "Start Paying Now" to "Begin Paying Now" in the app's words. The test failed twice, naming the row on the page and the item under "Words worth a second look". I put it back and it passed.

### 2. The walk sheet (`30-WALK.md`)

Six short parts: get the test copy ready, two new accounts and launch day, A pays half price, A moves up at half price, B pays by the year and then day 61, and Link's own page. The migrations that must reach the real database before the next push stand at the top, apart from the sitting.

Each line he pastes, beside what it was checked against:

| Line on the sheet | Checked against |
|---|---|
| `CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-preference-columns.ts` | CLAUDE.md, Database; the go-live page's own line |
| `MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate` | CLAUDE.md, Database |
| `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts` | `scripts/stripe-catalog.ts` header, "make or repair the catalogue in the Stripe sandbox" |
| `SHAPER_TIERS_LIVE=1 npx vercel env run -- npx tsx scripts/stripe-dev.ts` | `scripts/stripe-dev.ts` header, the one line he types |
| `~/.stripe/bin/stripe login --new-session` | the same header, "the one line that mends it" |
| `npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now` | `scripts/mark-early-users.ts` header: its development line, with the option `--move-launch-to <moment>` and the word `now` |
| the same with `--move-launch-to "$(date -u -v-61d +%Y-%m-%dT%H:%M:%SZ)"` | the same header: a moment "written with its own offset". The date command was run on this Mac and prints that form, ending in Z. `INSTANT_FORM` in `lib/entitlements/early-users-plan.ts` takes it. |

None of these was run here but the date command. Each needs a key or the database.

### 3. The go-live page

Every step plans 30-05 and 30-06 wrote is still there, word for word but for the step numbers. They now stand in the order they are done: his name and address, migrations, the live catalogue run (new), the hand-marks script, the marking run, the switch, the move to now, the old Pro tags, the first real payment, Stripe's retry setting. Two things go with the list, both new: when the terms' date changes, and the notice to shapers.

The first preview deploy is named there as the last proof that the Terms file travels with the pages (T-30-53).

### 4. Two checks on the built site

- `e2e/prod/terms-day.spec.ts` reads the build's own list of files packed with the pricing page, the home page and a design page, and looks for the Terms file on each. It also proves no file a browser downloads carries the Terms.
- `e2e/prod/seller-line.spec.ts` proves neither of the seller's settings is named in a file a browser downloads, and that three pages' HTML holds no seller's block.

Both have a control, so neither can pass by finding nothing. Phones skip them: the built files are the same for every device.

## The gate

Moved to after the new plan. These are the checks that ran here, and what I saw.

**Ran and passed**

| Check | Result |
|---|---|
| Unit tests under `components/` | 123 files, 3,854 passed, 2 skipped, exit 0 |
| Unit tests under `lib/` | 328 of 329 files, 19,922 of 19,923 passed, exit 1. The one failure ran out of its 5 seconds in `lib/geometry/rail-lift.test.ts` while the Mac was very busy. That file alone: 12 of 12, exit 0 |
| Type check, whole project | exit 0, and again after the last edit |
| Lint, whole project | exit 0, no errors, 3 warnings in two test files this plan did not touch |
| The words pages, the seller's source rules and the plan names' rule, after the last edit | 4 files, 168 passed |
| Seven early-user browser specs, desktop | 57 passed, 1 skipped, exit 0 |
| The same seven, iPhone | 58 passed, exit 0 |
| The same seven, Android | 58 passed, exit 0 |
| Eight neighbouring browser specs, iPhone | 145 passed, 33 skipped, exit 0 |
| The same eight, desktop | 133 passed, 42 skipped, 3 failed, exit 1. All three were `phone-chrome.spec.ts` waiting more than 15 seconds for a page to open, while the unit suite ran beside it. Those three alone, twice each: 6 of 6, exit 0 |

The seven are early-user, early-window, seller-line, pricing-early, your-plan-early, early-user-strip and early-free-month-ends. The eight are billing, move-up, your-plan, pricing, card-failed-strip, board-limits-strip, your-data-plan and phone-chrome.

**Started and stopped, so not a pass**

- The eight neighbouring specs on Android: 132 passed and 39 skipped when I stopped the run. One test was cut off by the stop, and six never ran. All seven are at the end of `your-plan.spec.ts`.

**Did not run**

- `npm run test:e2e:prod` and any production build.
- The two new specs on a real build. Three of their four tests were tried on a small made-up build in scratch: they passed on a good one, failed on one with the Terms, a setting's name and a missing file put in, and the two searches failed when their control words were taken away. The fourth reads three pages' HTML from a running site and has never run.

The trial found one fault in `terms-day.spec.ts`, fixed before the commit: it asked for the window's words with a day that isn't a date, which the app refuses.

## Deviations from Plan

**0. The gate was not finished here**, on the orchestrator's word, because the free-month rule changed. See above.

**1. [Smallest change to a file not on the plan's list] The paying phase's go-live page.** `2026-12-28-what-the-paying-phase-leaves-for-go-live.md` pointed at the early users' page by its old step numbers, and said the live Stripe run makes four portal setups. It makes seven since plan 30-04. Two lines changed.

**2. "Words worth a second look" is shorter than the plan lists**, as the brief ruled: three items, and none he has already settled.

**3. The pricing page has two sentences above the cards, not three.** Plan 30-10 made the free month's sentence and the one after it the same. The page shows what the code says.

**4. The walk sheet leaves out the window's "five days".** Plan 30-10 took it off the screen. The go-live page keeps his duty to answer within five days.

**5. "No email address" on the go-live page.** Plan 30-06's step quotes the window's own line, which holds the public support address. I kept the step as it was. No other address is on either page.

## One thing to watch in the built-site run

`next.config.ts` packs the Terms file with every route by the key `"/*"`. In the packing code I could read and try (Next's own, written in JavaScript), that key matches `/pricing` and `/design/outline` and does **not** match the home page's bare `/`. The live site is built by Turbopack, whose matching I could not read. The home page should still get the file another way: the build follows the plain path in `lib/legal/read-document.ts`, as an older build in the main worktree shows it did for the terms page.

So the home page is the one to look at when `terms-day.spec.ts` first runs. If it fails there, the fix is one more line in `next.config.ts`, `"/": ["./content/legal/terms.md"]`, and the same in `lib/legal/wiring.test.ts`. Don't weaken the check.

## Known Stubs

None.

## Threat Flags

None. No app code, endpoint, or stored field was added.

## What is still the orchestrator's, before the sitting

- The plan for the new free-month rule. It must revise the words page (written again with `WRITE_PHASE30_WORDS=1`), parts 3 to 5 of the walk sheet, and any go-live step that rests on the old rule.
- The phase-wide gate, after that plan.
- The code review on fable, with its findings fixed.
- The security check.
- `npm run test:e2e:prod`, from a checkout that can build. The two new specs run there for the first time.

## Self-Check: PASSED

- Found: both words and walk pages, the unit test and the two built-site specs.
- Found: commits 0be7ffea, 8ee0f553 and a3dd97e3.
- No app code changed, and no file was deleted.
