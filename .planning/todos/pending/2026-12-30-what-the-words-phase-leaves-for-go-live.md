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
  - .planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md
  - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
source: Phase 31, plan 31-02 (that phase's D-05, D-06, D-11, D-14). The setting is plan 31-03's, the email's sheet plan 31-04's, the pages and the note plans 31-05 to 31-07's.
---

# What the words phase leaves for go-live

This page says which days are filled in, by whom and when. **Go-live day** is the day the new terms, the new privacy page
and the note on the site go live, with plans still off. **Launch day** is about a week later, when plans start.

## The days

| Day | Where it goes | Who fills it in | When | The rule |
|---|---|---|---|---|
| Launch day | One setting on Vercel, `SHAPER_LAUNCH_DAY`, written `YYYY-MM-DD` | You, for Production | Go-live day | The day plans start. With no setting, the pricing page stays "not found" and there is no note on the site |
| Notice day | The top of the terms and of the privacy page | An agent, with the command below | Go-live day | Go-live day itself |
| New-terms day | The top of the terms | The same command | Go-live day | The notice day plus 15, or later |
| Last free day | Nowhere: the app works it out | Nobody types it | | From launch day |
| Half-price day | Nowhere: the app works it out | Nobody types it | | From launch day |

**Why 15 days.** The pages are live for a day before the email goes. The email then gives 14 days' notice of the new
terms. So the new-terms day is never sooner than the notice day plus 15, and the command refuses anything sooner.

An example: with launch day Jan 12, 2027, the last free day is Feb 11, 2027 and the half-price day is Mar 12, 2027. If the
pages go live on Jan 5, 2027, the new-terms day can be Jan 20, 2027 or later.

**Pick the new-terms day with the email in mind.** With the earliest one, the email can go on one day only: the day after
go-live day. Each day later gives you one more day to choose from.

## Before go-live day: one test to bring up to date

- [ ] An agent's. The rehearsal of 2026-12-30 found one test that will fail once the new terms are live. In
      `lib/billing/billing-copy.test.ts`, the case that begins "what the founder cut is in the Terms of Service" looks for
      today's sentence about a price change ("We may change prices with at least 30 days' notice"). The new terms say it as
      "we email you at least 30 days before the renewal the new price starts at". Make the test take either one.

## Go-live day, in order

The first four are an agent's, on your word. Do them on the day the branch is pushed, not before.

- [ ] Look first. This writes nothing:
      `npx --no-install tsx scripts/fill-legal-days.ts --notice-day <YYYY-MM-DD> --new-terms-day <YYYY-MM-DD> --check`
      It says both days in words, and the days the email can go. You read them.
- [ ] The same line without `--check`. It writes the live terms and the live privacy page from the drafts.
- [ ] Write the two older words pages again. Each quotes the terms' date:
      ```
      WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts
      WRITE_PHASE30_WORDS=1 npx vitest run components/billing/phase30-words.test.ts
      ```
      If the go-live day is January 5, February 5 or March 6, 2027, one more case in that second test fails: it finds more
      lines than the 19 it expects. Those three days already stand on `30-WORDS.md` as made-up examples, and the test counts the lines
      that hold the terms' date. The page is right; an agent changes the test's example days.
- [ ] `npm test`, all green. Then one commit with the two pages and the two words pages in it.
- [ ] **Yours:** in Vercel, add the setting `SHAPER_LAUNCH_DAY` for **Production**, with launch day written `YYYY-MM-DD`.
      A setting reaches only a deploy made after it, so save it before the push.
- [ ] The push, on your word. The database steps on the early users' page (its step 1) come before the push.
- [ ] Look at the live site:
      - the terms show the new date, and the day they reach existing accounts
      - the privacy page shows the same new date
      - once plans 31-05 to 31-07 are built: the pricing page opens to be read, the FAQ opens, and the note shows

## At least a day later: the email

- [ ] Yours. The steps are on `31-SEND-SHEET.md`, in the Phase 31 folder.
- It can be sent from the day after go-live day until the new-terms day minus 14. The command that makes the email refuses
  any day outside those.

## If a day moves

- **Launch day moves:** change `SHAPER_LAUNCH_DAY` and deploy again. Nothing else: the terms hold no launch date. If the email
  has gone out, it named the old day, so shapers need telling.
- **The email slips past its last day:** run the command again with the same notice day and a later new-terms day. Write the
  two words pages again, `npm test`, commit and push. Then send.

## On launch day (Phase 32)

- [ ] Switch plans on **at or after 4 in the morning in California**. Then the days the email and the site named hold for
      every shaper from Hawaii to Europe. Switched on earlier, a shaper west of California would get one day less than was
      said.

## Afterwards

An agent's, any time after the new pages are live:

- [ ] Delete the test cases that only run while today's pages are live, and the two pinned checksums with them. Look for
      `liveLegalState` in `lib/legal/` and `components/legal/`.
- [ ] After that, a change to either page is made in its draft and filled in again with the command, so the live page and
      the draft stay the same words.
