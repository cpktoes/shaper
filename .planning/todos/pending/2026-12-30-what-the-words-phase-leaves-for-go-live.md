---
created: 2026-12-30T00:00:00.000Z
title: What the words phase leaves for go-live
area: legal
severity: major
files:
  - content/legal/drafts/terms.md
  - content/legal/drafts/privacy.md
  - scripts/fill-legal-days.ts
  - lib/legal/fill-days.ts
  - lib/legal/drafts.test.ts
  - lib/launch-day-server.ts
  - scripts/build-launch-email.ts
  - scripts/list-account-emails.ts
  - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-SEND-SHEET.md
  - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-WALK.md
  - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md
  - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
source: Phase 31, plan 31-02 (that phase's D-05, D-06, D-11, D-14). The setting is plan 31-03's, the email's sheet plan 31-04's, the pages and the note plans 31-05 to 31-07's. Finished by plan 31-07 on 2026-12-30, with every name checked against the code.
---

# What the words phase leaves for go-live

**This list is overtaken (2026-12-30). Follow only `.planning/phases/32-test-money-run-through-and-go-live/32-GO-LIVE.md`. What follows is kept as a record: type nothing from it.**

This page says which days are filled in, by whom and when. **Go-live day** is the day the new terms, the new privacy page
and the note on the site go live, with plans still off. **Launch day** is a few days later, when plans start.

## The days

Launch day is Monday, January 4, 2027 (your word, 2026-12-30). The other days are planned from it, in
`.planning/phases/32-test-money-run-through-and-go-live/32-CONTEXT.md` (D-06). The day the pages go up is the day they really do.

| Day | Where it goes | Who fills it in | How it is worked out | Your day |
|---|---|---|---|---|
| Launch day | One setting on Vercel, `SHAPER_LAUNCH_DAY`, written `YYYY-MM-DD` | You, for Production, on go-live day | You pick it: about a week after go-live day, and on the 1st to the 27th of a month | Jan 4, 2027 |
| Notice day | The top of the terms | An agent, with the command below, on go-live day | It is go-live day itself | Jan 1, 2027 (planned) |
| New privacy day | The top of the privacy page | The same command | The day after the notice day. Nobody types it | Jan 2, 2027 (planned) |
| New-terms day | The top of the terms, and the note on the site | The same command | The notice day plus 15, or later | Jan 17, 2027 (planned) |
| Email day | Your own calendar | You | From the notice day plus 1, to the new-terms day minus 14, and before launch day | Jan 2, 2027 (planned; Jan 3 at the latest) |
| Last free day | Nowhere: the app works it out | Nobody types it | The day before launch day's date in the next month | Feb 3, 2027 |
| Half-price day | Nowhere: the app works it out | Nobody types it | Launch day plus 59 | Mar 4, 2027 |

With no launch day set, the pricing page and the FAQ stay "not found" and there is no note on the site. A day that is not
written right counts as none, and leaves a line in the server's log. A day that has passed counts as one: the pages then say
"soon", with no date. So look for the date.

**A Preview shows it first.** Give a Preview the same setting and it shows all of this with plans off, so you can look
before production. While you are there, open the pricing page and press where a button will be: nothing opens. Never set it for Development: the browser tests on this Mac prove the site with no launch day.

**Why 15 days.** The pages are live for a day before the email goes. The email then gives 14 days' notice of the new
terms. So the new-terms day is never sooner than the notice day plus 15, and the command refuses anything sooner.

**What else the command refuses.** A notice day that is not today or tomorrow in California, so last year can't be typed by
mistake. A new-terms day more than 60 days after the notice day. And, once the new terms are live, an earlier new-terms day
than they already carry, because the email may have named it. If the email has not gone, add `--the-email-has-not-gone`.

An example: with launch day Jan 12, 2027, the last free day is Feb 11, 2027 and the half-price day is Mar 12, 2027. If the
pages go live on Jan 5, 2027, the new-terms day can be Jan 20, 2027 or later, and the email can go from Jan 6, 2027.

**Why the privacy page is dated a day later.** Today's page says a change is posted before it takes effect. The note on the
site is that post, and it goes up on go-live day. The new page then applies from the next day, which is also the first day
the email may go. (An agent's default of 2026-12-30. Say so if you would rather date both pages the same day.)

**Pick the new-terms day with the email in mind.** With the earliest one, the email can go on one day only: the day after
go-live day. Each day later gives you one more day to choose from.

**Why the 1st to the 27th.** The early users' page says why, under "First, choose the launch day". The command
that makes the email refuses a launch day after the 27th.

## Before go-live day

- [ ] **Yours: Resend's rule on who may be written to.** Resend says: "All mail must be sent to recipients who have
      explicitly opted in to receive communications from you." Nobody was asked at sign-up. It can pause an account it
      thinks breaks its rules, and the Contact page's messages go through the same account. Ask Resend's support first, or
      go on. An answer can take days, so decide before go-live day. It is step 1 of `31-SEND-SHEET.md`.
- [x] The tests that would have failed once the new terms are live. The rehearsal of 2026-12-30 found two, in
      `lib/billing/billing-copy.test.ts` and `components/billing/phase30-words.test.ts`. Both are mended, and any go-live
      day will do.

## Go-live day, in order

The first four are an agent's, on your word. Do them on the day the branch is pushed, not before.

- [ ] Look first. This writes nothing:
      `npx --no-install tsx scripts/fill-legal-days.ts --notice-day <YYYY-MM-DD> --new-terms-day <YYYY-MM-DD> --check`
      It says the three days in words, and the days the email can go. You read them.
- [ ] The same line without `--check`. It writes the live terms and the live privacy page from the drafts.
- [ ] Write the two older words pages again. Each quotes the terms' date:
      ```
      WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts
      WRITE_PHASE30_WORDS=1 npx vitest run components/billing/phase30-words.test.ts
      ```
- [ ] `npm test`, all green. Then one commit with the two pages and the two words pages in it.
- [ ] **Yours:** in Vercel, add the setting `SHAPER_LAUNCH_DAY` for **Production**, with launch day written `YYYY-MM-DD`.
      A setting reaches only a deploy made after it, so save it before the push.
- [ ] The push, on your word. The database steps on the early users' page (its step 1) come before the push. The pricing page,
      the FAQ and the note go live together, in this one push. The FAQ and the note both link to the pricing page, and all
      three open with the one setting.
- [ ] Look at the live site:
      - the terms show the new date, and the day they reach existing accounts
      - the privacy page shows the day after that, and says the policy of December 24, 2026 applies until then
      - the pricing page opens to be read, shows a date and not "soon", and has no button to buy. The date is launch day
      - the FAQ opens, and its last link opens the pricing page
      - the foot of every page links to Pricing and FAQ, beside Terms and Privacy
      - signed in: the note stands on the home page and on a design page, and What Changes opens its window. The window
        names the day the new terms apply, the same day the terms show
      - signed out: the home page says "Designing stays free" and links to the plans

## At least a day later: the email

- [ ] Yours. The steps are on `31-SEND-SHEET.md`, in the Phase 31 folder.
- It can be sent from the day after go-live day until the new-terms day minus 14, and before launch day. The command that
  makes the email refuses any other day.
- The note on the site is the notice in the app that the terms and the privacy page promise. It is up from go-live day.
- **The email is what gives the 14 days' notice of the new terms.** The note stands only while a launch day is set and plans
  are off, and a shaper may not open the site in that time. So don't leave the email out.

## If a day moves

- **Launch day moves:** change `SHAPER_LAUNCH_DAY` and deploy again. Nothing else: the terms hold no launch date. The note comes
  back for everyone who had put it away. If the email has gone out, it named the old day, so shapers need telling.
- **Launch day passes and plans are still off:** nothing breaks. The pages and the note say plans start soon, and name no
  launch day. The note comes back once for a shaper who had put it away.
- **The email slips past its last day:** run the command again with the same notice day, which it still takes, and a later new-terms day. Write the
  two words pages again, `npm test`, commit and push. Then send.

## On launch day (Phase 32)

- [ ] Switch plans on **at or after 4 in the morning in California**. Then the days the email and the site named hold for
      every shaper from Hawaii to Europe. Switched on earlier, a shaper west of California would get one day less than was
      said. The early users' page adds: before 4 in the afternoon.
- [ ] The line that marks the early users carries `--promised-launch-day` and the day `SHAPER_LAUNCH_DAY` holds. It stops if
      the days it would write are not the ones the email named. **If it refuses, stop: nothing was written.** The whole line,
      and what to do then, are on the early users' page, step 4.
- The note goes by itself, and the pricing page becomes the ordinary one. Nothing to switch off. The setting can stay or go.

## Afterwards

An agent's, any time after the new pages are live:

- [ ] Delete the test cases that only run while today's pages are live, and the two pinned checksums with them. Look for
      `liveLegalState` in `lib/legal/` and `components/legal/`.
- [ ] After that, a change to either page is made in its draft and filled in again with the command, so the live page and
      the draft stay the same words.
