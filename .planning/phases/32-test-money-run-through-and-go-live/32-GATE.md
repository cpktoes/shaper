# The gate before Friday's push

## The night run, December 30, 2026

All on commit 6e8b929b (the app's code; only planning pages may come after it).

| Run | Result |
|---|---|
| Unit tests | exit 0: 25,487 passed, 2 skipped |
| Types | exit 0 |
| Lint | exit 0 |
| The built site (`test:e2e:prod`) | exit 0: 134 passed, 19 skipped |
| Browser tests, all 76 groups (desktop, iPhone, Android, desktop Safari) | 70 groups clean, 6 groups with one failure each |

The six failures, each run again alone three times on the quiet Mac: 18 of 18 passed. They came while the Mac was at a load of 50 to 80.

- desktop: board-lock-screens x-summary ("Failed to fetch"), shop-home s2 (cards had no size yet)
- iPhone: rocker-top-view 820 × 1180 (no box yet), rocker-cut "switching to another blank keeps a start" (30-second limit), shop-unhide h1 (a star not yet pressed)
- Android: three-d-export 16

The rows that only run in the last two hours of a free month's day (early-window w1b, w1e, p4; pricing-early pe1b) were skipped in the night. They ran the next afternoon: see below.

## Thursday afternoon, December 31, 2026

On commit e6bf5367: the night's code with the two changes from the founder's look (the privacy line in What Changes, the price on the early user's GOOD button). Planning pages only came after it.

**Friday rehearsed on spare copies,** with the pages dated January 1, 2 and 17. The spare copies were put back; the branch still carries the old pages.

| Run | Result |
|---|---|
| The fill command, look and write | exit 0, both pages dated |
| Unit tests, before the two older words pages were written again | exit 1: 25,495 passed, 9 skipped, 2 failed. The two are the older words pages, as the command says |
| The same tests after writing them again | all passed |
| The built site (`test:e2e:prod`), dated pages | exit 0: 134 passed, 19 skipped |
| The built home, design and pricing pages carry both the terms and the privacy file | yes, all three |

**The browser tests 32-11 names,** with choose-plan-window, email-answer, late-answers and pricing-view-only: 18 groups on desktop, iPhone and Android, every one exit 0, no failure. The rows for the last two hours of a day were skipped, as before 3 PM they always are.

**The last-two-hours rows,** run from 3:01 to 3:06 PM Pacific with the whole of early-window and pricing-early: desktop, iPhone and Android all exit 0, 111 passed, none skipped, none failed. w1b, w1e, p4 and pe1b each ran and passed on all three.

## Thursday night, December 31, 2026

The whole browser suite on the final code, e6bf5367, from 8 PM to 10:43 PM, with the practice app for the sitting left running.

| Run | Result |
|---|---|
| Browser tests, all 76 groups (desktop, iPhone, Android, desktop Safari) | 75 groups clean, 1 group with one failure |
| Types | exit 0 |
| Lint | exit 0 (3 warnings about unused names in tests) |

**The one failure:** iPhone, shop-unhide h1, a star not yet pressed: the same one as the night before. Alone it passed three of three. Because it came twice, it was repeated 30 times under load and failed 3, with recordings. The cause is in the app, not the Mac: the maker's logo arrives a moment after the Shop's preview opens and pushes the stars down, so a tap in that moment is missed and a second tap works. It is already live, it touches no payment, and it is left for after launch (`.planning/todos/pending/2026-12-31-shop-preview-logo-moves-the-stars.md`). On Friday this one test may fail again for the same reason; any other failure is new.

## Friday, January 1, 2027: what the gate waited for

- **The sittings:** both passed, with no open item (30-SITTING.md, `WALK: passed`).
- **The last look at the payment code,** on Fable: everything committed on the payment path after 839fd8e6, which is seven commits. Nothing critical, no warning, two notes (32-REVIEW-LAST.md). 3,793 payment tests passed.
  - Note 1, a record that mixes test money with real money: it can't be there. The real database has no columns for Stripe until Friday's step 8 adds them empty, and step 28 counts who already pays. The page now says that count must be 0.
  - Note 2, a "still checking" line that can outstay its use when Stripe is slow for over a minute: a to-do for after launch. Money and plan are right all the same.
- **The security check:** 59 rows, none open (32-SECURITY.md).
- **The code:** nothing in the app has changed since e6bf5367, the commit of Thursday's runs. Only planning pages came after it.

| The five runs and the full suite, on e6bf5367 | Result |
|---|---|
| Unit tests | exit 0: 25,504 passed, 2 skipped |
| Types | exit 0 |
| Lint | exit 0 |
| The built site | exit 0: 134 passed, 19 skipped, with the dated pages of the rehearsal |
| The scoped browser specs | 18 groups, all exit 0; the last-two-hours rows too |
| The full browser suite | 75 of 76 groups clean; the one failure is explained above and is not new |

Step 13 dates the Terms and the privacy page, and the unit tests and the built site run once more on that.

GATE ONE: passed

## The dated version, tested ahead, January 1, 2027, 2:14 to 2:29 AM

On spare copies of 0ad612e8, with the four pages step 13 writes: notice day January 1, new-terms day January 17. It holds for a push on Friday, January 1.

| Run | Result |
|---|---|
| The fill command and the two words pages | exit 0 |
| Unit tests | exit 0: 25,497 passed, 9 skipped |
| The built site | exit 0: 134 passed, 19 skipped |

At step 13 the four pages are written here for real and compared with the tested ones. If they are the same and no app code has changed since, these runs stand. If the push slips past Friday, or anything differs, both runs are made again.

## Friday's steps, January 1, 2027

- **Steps 6 to 9, about 11:30 AM:** before, 6 of 19 columns, three tables missing, 23 migrations. After the founder's run, 19 of 19, 11 of 11, 5 of 5 and 7 of 7 columns, and 26. drizzle's own success line never showed; the read-back is the proof.
- **Step 10, 11:41 AM, a look:** 275 accounts, none marked yet, none paying, 11 EPIC plans from the old Pro tag, and the site owner's own plan EPIC with no end date on 1 account. Nothing was written.
- **The Clerk key:** Clerk shows a secret key only once now, so a second one named `launch` was made for these steps. The live site keeps its own.
- **Step 13:** the four pages were written here and are the same, byte for byte, as the ones tested at 2:14 AM. No app code has changed since, so those runs stand.
