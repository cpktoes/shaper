---
phase: 32-test-money-run-through-and-go-live
plan: 03
subsystem: launch
tags: [terms, notice, strip, privacy, email-question, choose-a-plan, words, playwright]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "the launch strip, the terms page's dated line and its reader, the legal drafts and their fill command, the founder's approved email"
provides:
  - "components/launch/terms-notice-strip.tsx: the notice of the new terms, in the app, for everyone signed in"
  - "resolveTermsNotice in lib/launch-day-server.ts, termsNoticeAt in lib/launch/terms-notice.ts"
  - "lib/launch/choose-plan-copy.ts: CHOOSE_PLAN_COPY, EMAIL_QUESTION_VERSION, EMAIL_BOX_STARTS_TICKED"
  - "32-WORDS.md: every new sentence, held letter for letter by words-page-32.test.ts and drafts.test.ts"
  - "the new privacy page's four lines on what a shaper tells us"
affects: [32-04, 32-05, 32-06, 32-07, 32-09, 32-10, 32-11]

tech-stack:
  added: []
  patterns:
    - "A question whose answer is consent carries a version, and a test keeps every wording it has had"

key-files:
  created:
    - components/launch/terms-notice-strip.tsx
    - lib/launch/terms-notice.ts
    - lib/launch/terms-notice-copy.ts
    - lib/launch/terms-notice.test.ts
    - lib/launch/choose-plan-copy.ts
    - lib/launch/words-page-32.test.ts
    - lib/launch/__fixtures__/words-page-32.ts
    - e2e/terms-notice-strip.spec.ts
    - .planning/phases/32-test-money-run-through-and-go-live/32-WORDS.md
  modified:
    - lib/launch-day-server.ts
    - lib/launch/strip-dismissal.ts
    - lib/launch/strip-dismissal.test.ts
    - app/design/layout.tsx
    - app/page.tsx
    - content/legal/drafts/privacy.md
    - lib/legal/drafts.test.ts
    - e2e/helpers/terms.ts
    - e2e/prod/launch-day.spec.ts
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-WALK.md

key-decisions:
  - "The notice says the new terms also apply when an earlier account buys a plan, because they do"
  - "The privacy page's database row names what a shaper told us, a fourth line beyond the plan's three"
  - "The email box starts unticked (the founder, 2026-12-30)"

requirements-completed: []

actuals:
  tokens: 21840
  tasks: 3
  commits: 3

completed: 2026-12-30
status: complete
---

# Phase 32 Plan 03: The Notice of the New Terms, the Privacy Page and Every New Word Summary

**Signed-in shapers read one line in the app saying when the new terms apply, from the day the Terms page goes up until the day the terms reach them. The new privacy page says offers need a yes. Every new word for launch day is on one page for the founder.**

## Waiting for someone else

- **The built site's new check has never been run.** It is `pld5` in `e2e/prod/launch-day.spec.ts`. It type-checks and lints clean. The orchestrator runs `npm run test:e2e:prod`.
- **One sentence in the What Changes window is now wrong, and it goes up with the first push.** It is S10 on `31-WORDS.md` and `window.email` in `lib/launch/launch-copy.ts`: "Our new privacy page says we may email you news and offers. You can unsubscribe any time." The privacy page now says only if you said yes. Suggested: "Our new privacy page says we may email you news and offers if you say yes. You can unsubscribe any time." Both files are 32-10's, so nothing was changed here.
- **The full browser suite was not run**, only the specs under Checks.
- **Nobody has seen the notice with a real sign-in yet.** The browser tests are signed out and use a stand-in cookie, and unit tests cover the real session. On go-live day, sign in on the live site after the first push and look for the line.

## What a shaper sees

- **The notice**, on the home page and the design pages, under the launch strip when both stand. It fits two lines on a phone and one on a computer.
- It reads its two days from the Terms page itself. No days there, no line. It goes at midnight in California on the new-terms day.
- Its cross puts it away for one visit. It is never printed. Someone signed out doesn't see it.
- **The privacy page** changes only in its draft. The live terms and privacy pages are unchanged.
- The choose-a-plan window and the email question are words only. Plans 32-06 and 32-07 build them.

## Every new sentence

They are all on `32-WORDS.md`, in four parts: N1 to N3, C1 to C12, Q1 to Q8, V1 to V4.

## Checks

| Check | Exit | Result |
|---|---|---|
| `npm test -- --maxWorkers=2` | 0 | 468 files, 25,032 passed, 2 skipped |
| `npx tsc --noEmit` | 0 | clean |
| `npm run lint` | 0 | no errors |
| `terms-notice-strip`, desktop | 0 | 6 passed |
| `terms-notice-strip`, iphone | 0 | 6 passed |
| `terms-notice-strip`, android | 1 | 5 passed, tn4 ran out of time opening FINS. Alone: exit 0, passed |
| `phone-chrome`, desktop | 0 | 18 passed, 34 skipped |
| `phone-chrome`, iphone | 1 | 19 passed, 32 skipped, the run's first page (ROCKER) ran out of its 15 seconds. Alone: exit 0, passed |
| `phone-chrome`, android | 0 | 14 passed, 38 skipped |
| `launch-strip`, desktop | 0 | 11 passed, 1 skipped |
| `card-failed-strip`, desktop | 0 | 10 passed |
| `early-user-strip`, desktop | 0 | 7 passed |
| `board-limits-strip`, desktop | 0 | 26 passed, 6 skipped |
| tn8 with the Terms page filled in, desktop | 0 | passed. Both live pages were put back |
| `fill-legal-days.ts ... --check` | 0 | printed the days, wrote nothing |

The two failures came while the Mac was very busy (load up to 350). The unit suite and types were run before the Task 3 commit, on the same files. The words' version test was seen to fail when the label was changed without a new version.

## Deviations from Plan

1. **[Rule 1 - a sentence that was not true] The notice's words.** The plan's line said new terms apply from the new-terms day to accounts made before the notice day. An earlier account that buys a plan before that day accepts them then. The line now ends "or when you buy a plan", and asks "Joined before ...?" so it is true for every reader.
2. **[Rule 2 - an honest privacy page] A fourth privacy line.** The table of who holds what now names a shaper's answers in the database's row.
3. **C7's wording.** The first two tries were "You pay half price today", which can be read as half price for one day only, and "You pay today", which a shared list of forbidden phrases stops. That list is older than the ruling that the EPIC plan is paid from the first day. It was left alone, and the line says "The first payment is today, at half price".
4. **The switch in App Default Settings has a line of its own** (Q3). The box's line tells the shaper to go to App Default Settings, which makes no sense once there.
5. **Task 1 was committed after its desktop and iPhone runs.** Android and the neighbouring specs ran after it, with the last gates.

## For the plans that follow

- **32-04 and 32-06:** `plan_choices` keeps a version of the words shown. This plan names a version for the email question only. The window's builder needs one for the choice.
- **32-06 and 32-07:** the label and lines are in `CHOOSE_PLAN_COPY.email`. A changed word there needs a new `EMAIL_QUESTION_VERSION` and a new entry in `words-page-32.test.ts`.
- **Until 32-07 ships its switch,** the privacy page's "in App Default Settings" is true only from launch day. Emailing support works from the first day.

## The founder's to change

These are defaults. Nobody waits on them.

- The notice comes back at every visit until the new-terms day, because it is the only notice.
- It is shown to every signed-in shaper, including ones who joined after the notice day.
- The words of all four parts.

## Every line that spoke of the launch email

| Where | What became of it |
|---|---|
| `31-WALK.md`, steps 3 and 16, the two open questions, the line under Go-live | Changed: each says the launch email is not sent. Steps 3 and 16 are now the new words and the notice |
| `content/legal/drafts/privacy.md`, sections 3 and 6 | Changed: offers need a yes |
| `31-WORDS.md` S10 and `launch-copy.ts` | Not changed, 32-10's. Needed before the first push (see the top) |
| `2026-12-30-what-the-words-phase-leaves-for-go-live.md` (the Email day row, the "At least a day later: the email" section, "don't leave the email out") | Not changed. `32-GO-LIVE.md` takes its place, and says there is no email |
| `2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`, "the days the email named" | Not changed. The same |
| `2026-12-29-the-launch-email-to-early-users.md` and `2026-12-30-a-postal-address-for-email-and-payment.md` | Not changed. The first can be closed. The second still matters for a later newsletter |
| `32-CONTEXT.md` line 8 and D-04, D-06, D-07; Phase 31 in `ROADMAP.md` | Not changed, not this plan's. D-10 already overrules them |
| `31-WORDS.md` part 6, `31-EMAIL-SAMPLE.*`, `31-SEND-SHEET.md` | Left as a record. The walk sheet says to skip part 6 |
| `lib/launch/launch-email.ts`, `account-list.ts`, `scripts/build-launch-email.ts`, `scripts/list-account-emails.ts` | Left, unused. No page or shaper reaches them |
| `scripts/fill-legal-days.ts` prints "The email can be sent from ... to ..." | Left. Only the agent on go-live day sees it, and should ignore it |
| `scripts/mark-early-users.ts`, "the days the site and the email named" | Left. The site still names the day |
| FAQ, pricing page and terms | None of them says a launch email is coming |

## Self-Check: PASSED
