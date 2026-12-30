---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 05
subsystem: pricing
tags: [pricing, launch-day, early-users, billing-refusal, vitest, playwright]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "resolveLaunchNotice, launchNoticeAt, LAUNCH_COPY.pricing, FAQ_ROUTE and FAQ_LINKS, and the browser helper launchDay (plan 31-03)"
  - phase: 30-the-founders-reward
    provides: "the pricing page's parts and the billing actions as plans 30-11 to 30-13 left them"
  - phase: 27-the-plans-page-and-locks
    provides: "buildPricingModel, the tier table, and a pricing page that is not found until its day"
provides:
  - "/pricing in three roads, picked by the server: the page to be read (plans not on, a launch day set), not found, the ordinary page"
  - "PricingView's two new props: toRead (the three lines, optional) and faq (the link under the tax line, required)"
  - "PricingCard's startsLine: a paid card draws it in place of its button"
  - "lib/launch/closed-until-launch.test.ts: the two lists of billing actions, the refusal pinned per door, the launch day kept away from the money files"
  - "e2e/pricing-view-only.spec.ts: the page in every state on a computer, an iPhone and an Android phone"
affects: [31-06, 31-07, 32]

actuals:
  tokens: 20993
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A page with a form that can only be read hands its extra words down as one optional prop; the view decides nothing about who is looking"
    - "A billing action is read as TypeScript and held to refuse before it calls anything but who is asking and whether plans are on"
    - "The actions are also called in a unit test with fakes for the request, so the refusal is seen to happen and Stripe's client is seen not to be asked for"

key-files:
  created:
    - lib/launch/closed-until-launch.test.ts
    - e2e/pricing-view-only.spec.ts
  modified:
    - app/pricing/page.tsx
    - components/pricing/pricing-view.tsx
    - components/pricing/pricing-card.tsx

key-decisions:
  - "The page's roads are asked in this order: the page to be read, then not found, then the ordinary page. The not-found line still asks only whether plans are on."
  - "moveUpOffer is on the buying list though it only reads: it is the first step of a move up, and the stricter rule costs nothing."
  - "The three doors that cannot buy are held closed while plans are not on as well, because they are today."
  - "The start line is a quiet box as tall as the button it stands for, the look the Your plan mark already has, so a card keeps its shape."

patterns-established:
  - "A new billing action must be put on one of two lists in lib/launch/closed-until-launch.test.ts, and given a call in its last block"

requirements-completed: [LAUNCH-03]

coverage:
  - id: D1
    description: "With a launch day set and plans not on, the pricing page opens to be read: the ordinary page's plans, prices, board numbers and table, the day plans start, the early users' offer, and the start day where each buying button will be"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/pricing-view-only.spec.ts vo0, vo2 on desktop, iphone and android"
        status: pass
    human_judgment: true
    rationale: "The founder reads the page on his phone and his computer at his end-of-phase look."
  - id: D2
    description: "Nothing on the page to be read can buy, signed in or not: no plan chooser, no button in the cards, no window on any press, nobody's plan marked"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/pricing-view-only.spec.ts vo3, vo10, vo11 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D3
    description: "The server refuses as well: every billing action answers that payment is not open while plans are off, at interim or on a Preview, whatever the launch day holds, before anything is asked of Stripe; a new action on neither list fails by name"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/closed-until-launch.test.ts blocks 1, 2, 3 and 6"
        status: pass
    human_judgment: false
  - id: D4
    description: "The launch day shows words and opens no door: no billing or plan file reaches its reader or names its setting"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/closed-until-launch.test.ts blocks 4 and 5"
        status: pass
    human_judgment: false
  - id: D5
    description: "No launch day or a mistyped one is 'not found'; a day past with plans off is undated and never says plans have started; plans on is the ordinary page by itself; none of the four half prices is on the page"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/pricing-view-only.spec.ts vo1, vo4, vo5, vo6 on desktop, iphone and android"
        status: pass
    human_judgment: false
  - id: D6
    description: "A link to the plan questions and answers under the tax line, on the page to be read and on the ordinary page"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/pricing-view-only.spec.ts vo7, vo8 on desktop, iphone and android"
        status: pass
    human_judgment: false

duration: 83min
completed: 2026-12-30
status: complete
---

# Phase 31 Plan 05: The Pricing Page Opens to Be Read, and the Server's Refusal Is Pinned Summary

**Before plans start, anyone can open the pricing page and read everything on it, with the start day where each buying button will be and the early users' offer above the plans; nothing on it can buy, and a test now holds that the server would refuse even a hand-made request.**

## Performance

- **Duration:** about 83 min, 37 of them two runs of the whole unit suite beside the other builder's
- **Started:** 2026-12-30T12:25:32Z
- **Completed:** 2026-12-30T13:50:00Z
- **Tasks:** 3 of 3
- **Files:** 2 created, 3 changed, all on the plan's list

## What a shaper sees

- **With a launch day set and plans not yet on,** `/pricing` opens for anyone. It is the ordinary page: the headline, the Monthly and Yearly switch, the three plans with their prices and board numbers, the tax line, the three promises and the side-by-side table.
- **Above the plans,** two lines: the day plans start and that nothing can be bought before then, and who is an early user and what they get (the lower paid plan free through the last free day, half price on a plan started by the half-price day).
- **On each paid plan's card,** where its button will be, a quiet box that says the day it starts. It is words only. The free plan's card keeps Start Designing.
- **Under the tax line,** a link to the plan questions and answers. It is on the ordinary page too.
- **A signed-in shaper sees exactly what a visitor sees.** No card says Your plan and there is no Manage Your Plan line.
- **Once the day has passed and plans are still off,** the page stays open and every line says "soon". No day is written anywhere on it.
- **With no launch day, or a mistyped one,** the page is "not found", as before.
- **The day plans are switched on** the page is the ordinary one by itself: the buttons are back and the added lines are gone, with nothing to remove.

## Task Commits

1. **Task 1 (tracer): the page to be read, on one path** - `2db4d8aa` (feat)
2. **Task 2: every state, nobody's own plan, the FAQ link** - `58a2d2ed` (feat)
3. **Task 3: the server's refusal pinned, and the setting kept away from every door** - `3a5f60f8` (test)

In tasks 2 and 3 the cases were written first. Task 2's link case was run and seen to fail for want of the link, then committed with it, as the plan asks for one commit a task. Task 3 changes no code, so its tests passed from the start; each detector was tried on made-up offenders, and on the real file with a refusal taken out.

## Every billing action, the list it is on, and where it refuses

Read from `app/actions/billing.ts` as it stands (Phase 30's, unchanged by this plan). The file exports seven actions.

**Can start or change a purchase.** Each answers `not-open` before it calls anything but who is asking and whether plans are on.

| Action | What it does | Its refusal | The first line that reaches for Stripe |
|---|---|---|---|
| `startCheckout` | starts a first purchase | line 599, `if (!buyer.open)` | line 601 |
| `moveUpOffer` | the first step of a move up: asks Stripe what the plan can change to | line 810, `if (!buyer.open)` | line 812 |
| `startMoveUp` | starts the change to the higher plan | line 861, `if (!buyer.open)` | line 863 |
| `openPortal` | opens Stripe's page for cancelling, the card and an owed bill | line 769, `if (!open)` | line 771 |

**Cannot.** Each is closed while plans are not on as well, and the test holds that too.

| Action | Why it cannot | Its refusal |
|---|---|---|
| `refreshMyPlan` | reads back what Stripe already holds for the caller's own customer; takes no plan, price or yes | line 664 |
| `myPlanStamp` | answers a short text from the caller's own record; asks nothing of Stripe, writes nothing | line 710 |
| `readMyPlan` | answers the view Your plan draws, from the caller's own record | line 735, as the page's own "not open" view |

No door was found without its refusal, and none reaches Stripe before it. Nothing was reported or patched.

**What "closed" asks.** `paymentIsOpen` is `(await requireEntitlements()).live`, and the buyer's record says `open` by `entitlementsOrThrow(resolved).live`. Both come from `lib/entitlements-server.ts`, which decides by `SHAPER_TIERS_LIVE` and Vercel's environment. Neither names anything of a launch, and no file among the billing action, `lib/billing`, `lib/entitlements`, `lib/entitlements-server.ts` and `lib/early-user-server.ts` reaches `lib/launch-day-server.ts` or any file under `lib/launch`, through 81 files followed.

**The doors were called, not only read.** The house's fixtures (`fake-billing.ts`) work one level below the actions, where the switch is not asked, so they cannot call a door with the switch off. The test calls the seven real actions itself, with fakes for Clerk's session, the request, the account record's read and the three places the actions get anything of Stripe's from. With the switch unset, off, at interim, mistyped, and on but on a Preview, across four kinds of launch day and four kinds of account, every action answers `not-open` and nothing asks for Stripe's client. With plans on, the same calls do ask for it, so the comparison is not empty.

## Checks

| Check | Result |
|---|---|
| Before any change: `components/pricing`, `lib/pricing` | exit 0: 4 files, 74 passed |
| `npm test`'s whole suite, two workers, on the finished tree | exit 0: 464 files, 24,894 passed, 2 skipped |
| `lib/launch/closed-until-launch.test.ts` alone | exit 0: 39 passed |
| Task 3's list (`lib/launch`, `every-door`, `purchase-path`, `lib/entitlements`, with `stripe-isolation` and `lib/auth`) | exit 0: 32 files, 2,605 passed |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, three old warnings in two files this plan did not touch |
| `e2e/pricing-view-only.spec.ts`, desktop | exit 0: 10 passed, 2 skipped (the phone-width case and the pictures) |
| `e2e/pricing-view-only.spec.ts`, iphone | exit 0: 11 passed, 1 skipped (the pictures) |
| `e2e/pricing-view-only.spec.ts`, android | exit 0: 11 passed, 1 skipped (the pictures) |
| `pricing`, `locks-tracer`, `sign-in-pricing-link`, `pricing-early` specs, desktop, unchanged, on the finished tree | exit 0: 50 passed, 4 skipped |

No browser test timed out or was run again. `npm run test:e2e:prod` was not run: no build in a worktree, so it is the orchestrator's.

## Deviations from Plan

### One finding that wants the orchestrator's word

**A pinned test this plan does not name, `lib/auth/open-access.test.ts`, was not edited, and its comment is now out of date.**

- **Found during:** Task 2, by the whole unit suite. That run exited 1 with this one failure.
- **What it holds:** the pricing page's source must contain `if (!entitlements.live) notFound()` and call `notFound` once. Its comment says "until charging starts the page does not exist for anyone".
- **What happened:** my first form of the page put the not-found line inside the plans-not-on block, behind the launch day, so the text was gone.
- **What I did:** I did not touch the test. I wrote the page's roads in another order with the same behaviour: the page to be read first (asked only when plans are not on), then `if (!entitlements.live) notFound()`, then the ordinary page. The test passes as it stands, and what it guards is still true: the page redirects nobody, asks nobody to sign in, has one not-found line, and that line asks only whether plans are on.
- **What is left:** the comment's sentence is no longer the whole truth, since the page now exists before charging starts when a launch day is set. The new truth is held by `e2e/pricing-view-only.spec.ts` vo1 and vo2 and by `closed-until-launch.test.ts`. If the pin should say the three roads in words, as the FAQ's case beside it does, that is a small edit to a file outside this plan.
- **Files:** `app/pricing/page.tsx`. **Commit:** `58a2d2ed`.

### Smaller notes

- **The browser port was 3295,** as the brief says, not the plan's 3324.
- **Task 2's whole-suite run exited 1,** on the finding above and nothing else. After the fix the failing file and its neighbours were run again (15 files, 442 passed), and the whole suite was run once more on the finished tree, which is the exit 0 in the table. It was not run a third time in between.
- **`moveUpOffer` is on the buying list** though it only reads. The stricter rule holds for it today.
- **Added beyond the plan, in the new test:** the three doors that cannot buy are held closed while plans are not on; each door's stand-in for a signed-out caller is held to refuse first; a record that can't be read sells nothing; and the pricing page is held to ask about the reader's price and reward only after the page to be read has been sent (T-31-43). A later plan that wants one of the three reading doors open before plans are on will have to change that test on purpose.
- **Added beyond the plan, in the browser spec:** a pictures case (vo12), taken only when `PRICING_PICTURES_DIR` names a folder, in the manner of the ordinary page's p12.
- **A made-up file in the new test first named Stripe's package in a string,** and the house's Stripe rule read that as an import. The made-up file names another package now. Found before the commit.
- **The link sits under the tax line and above Manage Your Plan.** On a touch screen it is a row 44 dots tall of its own, so it cannot cover that button.

## For the plans after this one

- **31-06:** `PricingView` now needs a `faq` prop. On the page to be read the site's foot shows Terms and Privacy only, because the Pricing link in the foot is drawn only once plans are on. That link, and the FAQ's, are 31-06's.
- **31-07 and the go-live:** the FAQ's last link and the email's link both land on a page that is open from the moment a launch day is set. Nothing has to be done on launch day for this page.
- **The built site has no launch day,** so `e2e/prod`'s pricing page is still "not found".
- **Pictures for the founder's look:** `PRICING_PICTURES_DIR=<folder> IS_WEBPACK_TEST=1 PW_PORT=<port> npx playwright test e2e/pricing-view-only.spec.ts -g vo12 --project=desktop --workers=1` (and `--project=iphone`). Eight were taken in this run and looked at, the dated and the "soon" page on a computer and an iPhone; they were in a temporary folder and are not in the repository.

## Known Stubs

None.

## Threat Flags

None. No new address, action or setting. `/pricing` was already public; it now also opens before plans are on, which is the plan. T-31-40 to T-31-45 are held by the tests above. No package was added (T-31-SC).

## User Setup Required

None now. The launch day is typed on the server on go-live day; never in a settings file on a machine that runs the browser suite.

## Next Phase Readiness

The email can link to the pricing page from the day the launch day is set. 31-06 and 31-07 can build on it.

## Self-Check: PASSED

- Found: `app/pricing/page.tsx`, `components/pricing/pricing-view.tsx`, `components/pricing/pricing-card.tsx`, `lib/launch/closed-until-launch.test.ts`, `e2e/pricing-view-only.spec.ts`.
- Found in the log: `2db4d8aa`, `58a2d2ed`, `3a5f60f8`.
- No change under `app/actions`, `lib/billing`, `lib/entitlements`, `components/billing`, `components/account`, `components/pricing/plan-button.tsx` or either Playwright config since the base.
