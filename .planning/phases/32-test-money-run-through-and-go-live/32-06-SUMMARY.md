---
phase: 32-test-money-run-through-and-go-live
plan: 06
subsystem: launch
status: complete
tags: [choose-a-plan, early-users, launch-day, email-question, window, phone, vitest, playwright]

requires:
  - phase: 32-test-money-run-through-and-go-live
    provides: "32-03 (the words, and where strips are mounted), 32-04 (plan_choices, email_answers and their writes), 32-10 (the EPIC plan is paid for the day it is bought)"
provides:
  - "The choose-a-plan window: asked once of every signed-in shaper on the home page or a design page, in an early user's form and everyone else's"
  - "Its own server setting, SHAPER_PLAN_CHOICE, on only when it is exactly 1"
  - "lib/plan-choice-server.ts: resolvePlanChoiceAsk(); lib/plan-choice-asked-server.ts: askedNow(), and the one reader of the switch; app/actions/plan-choice.ts: answerPlanChoice(pressed, saidYes)"
  - "lib/launch/plan-choice-rule.ts: who is asked and as what; lib/launch/plan-choice-visit.ts: what keeps the window shut for a visit"
  - "32-WINDOW-LOOK.md: the founder's ten-minute look"
affects: [32-07, 32-08, 32-09]

actuals:
  tokens: 27800   # chars/4 over the diff from the base commit to the last task commit
  tasks: 3
  commits: 5   # three task commits, one fix the whole unit suite asked for, and this summary

tech-stack:
  added: []
  patterns:
    - "A window that sells nothing itself: it draws the pricing page's own button and listens for the request that button makes, so the one payment window opens in its place."
    - "The page a load came in with is read from the browser's own record of the load, because the app takes Stripe's mark off the address before a late window is awake."

key-files:
  created:
    - lib/launch/plan-choice-rule.ts
    - lib/launch/plan-choice-rule.test.ts
    - lib/launch/plan-choice-visit.ts
    - lib/launch/plan-choice-action.test.ts
    - lib/plan-choice-server.ts
    - lib/plan-choice-asked-server.ts
    - app/actions/plan-choice.ts
    - components/launch/choose-plan-window.tsx
    - e2e/choose-plan-window.spec.ts
    - e2e/helpers/plan-choice.ts
    - .planning/phases/32-test-money-run-through-and-go-live/32-WINDOW-LOOK.md
  modified:
    - app/page.tsx
    - app/design/layout.tsx
    - lib/launch/choose-plan-copy.ts
    - lib/launch/words-page-32.test.ts
    - components/locks/locks-source.test.ts
    - lib/shop/shop-source.test.ts
    - lib/early-user-server.test.ts
    - e2e/prod/launch-day.spec.ts

decisions:
  - "The email box stands above every choice, because each press keeps the box as it is."
  - "One visit is asked once: after an answer, or a purchase left unfinished, the window stays shut until a new browser window or tab."
  - "Prices are by the month only; Compare the Plans has the yearly ones (the founder can say otherwise on 32-WINDOW-LOOK.md)."
  - "Where the page is being looked at through See the App As, a real account is never asked."
---

# Phase 32 Plan 06: The choose-a-plan window

From launch day every signed-in shaper is asked once which plan they want. An early user is thanked and keeps the GOOD plan free with one press. Everyone else starts on the FAIR plan or chooses a paid one. The answer is only a note: it opens nothing and changes no plan.

## Not run here: the built site

Two new checks are in `e2e/prod/launch-day.spec.ts` and have **not been run**, because this plan may not build. The orchestrator runs them with `npm run test:e2e:prod`:

- **pld6**: the suite's own cookie, sent to the built site, opens no window on the home page or a design page.
- **pld7**: no file a browser downloads holds the name of the window's switch, though the window itself is there.

## For the go-live page

1. **The switch** is the server setting `SHAPER_PLAN_CHOICE`. Its one value is `1`. Anything else is off.
2. **Set it for Production only**, beside the plans' own switch. It reaches only a deploy made after it.
3. **To turn the window off**, take the setting away and make one more deploy. Plans stay on.
4. **With it off** a shaper sees nothing new: the pricing page and the padlocks, as built. Nobody loses anything. An early user has the free month either way.

With plans off, or free for everybody, the window asks nobody, whatever its own switch says.

## What a shaper sees

- **An early user in the free month:** the thanks, their own last free day and their own day for half price, that they keep every board, the email box, **Keep GOOD Plan Free**, and the EPIC plan at half price.
- **Everyone else:** that designing stays free, the email box, **Start on the FAIR Plan**, then the GOOD and EPIC plans with their prices. An early user past the free month reads this one at their half prices.
- **There is no cross, and Escape does nothing.** One press on the free choice closes it at once, before the answer is even kept. The board underneath is exactly as it was.
- **A paid choice** hides this window and opens the payment window that was already built. Backing out brings nothing back in that visit. The next visit asks again.
- **If payment isn't open,** the window stays, with the pricing page's own line under the button and the free choice still there.
- **It never shows** on the order form's page, on the way back from Stripe, on paper, to the site's owner, or to an account with a paid or given plan.
- **If anything can't be read or kept,** the shaper goes on without the window for that visit. The server's log gets one fixed line with no account in it.

## New sentences

**None beyond `32-WORDS.md`.** The window uses C1 to C12, Q1 and Q2 exactly as they stand there, and the pricing page's own prices and button words. No word was changed.

## Checks

| Check | Result |
|---|---|
| `npm test -- --maxWorkers=2 --testTimeout=30000`, on the finished code | exit 1: 25380 passed, 2 skipped, 3 failed (below) |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (3 warnings, all in files this plan didn't touch) |
| The window's spec, terms strip, launch strip, phone chrome: desktop | exit 1: 49 passed, 35 skipped, 1 failed (a page load over 15 seconds; passed alone) |
| The same four: iphone | exit 1: 48 passed, 33 skipped, 4 failed (three page loads over 15 seconds, all passed alone; and ls8b, below) |
| The same four: android | exit 1: 45 passed, 39 skipped, 1 failed (ls8b, below) |
| The window's own spec in those three runs | every test passed on all three |
| `pricing`, `pricing-early`, `billing` specs: desktop | exit 0, 41 passed |

**The unit suite is red on three tests that this plan did not turn red**, all in `lib/db/account-entitlement-read.test.ts`: "the reader sees a first payment ahead", for the EPIC plan's two early prices, and the list over all prices. They still expect an EPIC plan bought in the free month to wait for its first payment. Plan 32-10 ended that, so the tests look out of date and not the code. This plan changed neither the tests nor the reader they test. Left for the orchestrator.

**ls8b is red on both phones, and not from this plan.** On an iPhone with Safari's bars showing, the **What Changes** window is 8 dots too tall, so it scrolls. Its line about email was made longer by commit `839fd8e6`, the one this plan started from. With the earlier wording put back for one run, the test passed; the wording was then restored. Someone has to choose: a shorter line, or a tighter window.

**One failure that did not come back.** In its first run on the iPhone, cw13 failed once: after a paid plan was left unbought, the email answer had not reached the server in 30 seconds. The Mac was very busy then (a load of about 220). It passed four times out of four alone afterwards. The cause was not found. If it ever happened to a shaper, they would be asked again at the next visit.

**The look sheet's lines** were each run on this plan's own server, in the sheet's order, and did what the sheet says.

**Pictures** of both forms, on a computer, an iPhone upright and sideways, and a small Android phone, were looked at one by one. Every line is whole and the box is unticked.

## Deviations from Plan

1. **[Rule 3] The action's tests** are in `lib/launch/plan-choice-action.test.ts`, not `app/actions/`: the unit suite doesn't read that folder, so they would never have run. They also hold the rule that the action takes no account from the browser.
2. **[Rule 3] `components/locks/locks-source.test.ts`** now allows this window to keep its dimmed ground off paper, as it already allowed one other.
3. **[Rule 2] `lib/launch/plan-choice-visit.ts`** is a new file. The app removes Stripe's mark from the address before this window wakes, so the mark is read from the browser's record of the load.
4. **[Rule 2] Words' version.** `PLAN_CHOICE_VERSION` was added with the same kind of test the email question has: change a word and the test asks for a new version.
5. **The site's owner** is also known by his sign-in's own mark, not only by the plan he holds.
6. **[Rule 1] The action could reach the price list.** The whole unit suite caught it after Task 2: the action shared a server file with the window's prices. Who is asked now has its own file, `lib/plan-choice-asked-server.ts`, which knows no price. Two lists of who may import a server file name the new files, with the reason (`lib/shop/shop-source.test.ts`, `lib/early-user-server.test.ts`). No guard was loosened, and nothing under `lib/billing` was touched.
7. **On a phone held sideways** the window is wider than other windows, so the free choice is on the screen before anything is scrolled.

## Known limits

- **Two shapers sharing one browser tab.** If one answers and signs out, and another signs in in the same tab, the second is asked at their next visit and not in that one.
- **An answer about email from an unfinished purchase is kept.** At the next visit the box starts as they left it.

## Threat Flags

None. The one new action is in the plan's threat model.

## For the founder

- The look: `32-WINDOW-LOOK.md`, ten minutes, before the second push.
- His to decide: any line he wants changed, and whether the window shows yearly prices too.

## Self-Check: NOT A FULL PASS

- Every file named above is there, and the four commits before this one are on the branch: `b32dd185`, `b79a901b`, `99244da9`, `05f0c892`.
- Every test of this plan's own passes.
- The plan asks for the whole unit suite and the four specs to be green, and they are not. Four tests are red: the three old ones about the EPIC plan's first payment, and ls8b on both phones. Neither comes from this plan.
- The two built-site checks have not been run.
