---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
reviewed: 2026-12-30T16:57:09Z
depth: deep
files_reviewed: 56
files_reviewed_list:
  - app/design/layout.tsx
  - app/faq/page.tsx
  - app/layout.tsx
  - app/page.tsx
  - app/pricing/page.tsx
  - components/account/your-plan-page.tsx
  - components/launch/launch-strip.tsx
  - components/launch/plans-open-provider.tsx
  - components/launch/what-changes-window.tsx
  - components/legal/legal-document.test.ts
  - components/pricing-footer-link.tsx
  - components/pricing/pricing-card.tsx
  - components/pricing/pricing-view.tsx
  - components/site-footer.test.ts
  - components/site-footer.tsx
  - content/legal/drafts/privacy.md
  - content/legal/drafts/terms.md
  - e2e/faq.spec.ts
  - e2e/footer-plan-links.spec.ts
  - e2e/helpers/launch-day.ts
  - e2e/launch-strip.spec.ts
  - e2e/pricing-view-only.spec.ts
  - e2e/pricing.spec.ts
  - e2e/prod/launch-day.spec.ts
  - lib/auth/open-access.test.ts
  - lib/faq/faq-copy.test.ts
  - lib/faq/faq-copy.ts
  - lib/faq/faq-links.ts
  - lib/launch-day-server.ts
  - lib/launch/__fixtures__/words-page.ts
  - lib/launch/account-list.test.ts
  - lib/launch/account-list.ts
  - lib/launch/calendar-day.test.ts
  - lib/launch/calendar-day.ts
  - lib/launch/closed-until-launch.test.ts
  - lib/launch/launch-copy.test.ts
  - lib/launch/launch-copy.ts
  - lib/launch/launch-day-source.test.ts
  - lib/launch/launch-day.test.ts
  - lib/launch/launch-day.ts
  - lib/launch/launch-email.test.ts
  - lib/launch/launch-email.ts
  - lib/launch/new-terms-day.test.ts
  - lib/launch/strip-dismissal.test.ts
  - lib/launch/strip-dismissal.ts
  - lib/launch/words-page.test.ts
  - lib/legal/__fixtures__/legal-state.ts
  - lib/legal/drafts.test.ts
  - lib/legal/fill-days.test.ts
  - lib/legal/fill-days.ts
  - lib/legal/pro-files-paragraph.test.ts
  - lib/legal/shop-paragraphs.test.ts
  - lib/legal/wiring.test.ts
  - scripts/build-launch-email.ts
  - scripts/fill-legal-days.ts
  - scripts/list-account-emails.ts
findings:
  critical: 1
  warning: 4
  info: 6
  total: 11
status: issues_found
---

# Phase 31: Code Review Report

**Reviewed:** 2026-12-30T16:57:09Z
**Depth:** deep
**Files Reviewed:** 56 (at `a99e0587`), read beside the code they lean on: `lib/entitlements/founding.ts`,
`lib/entitlements/reader.ts`, `lib/entitlements-server.ts`, `lib/entitlements/tier-table.ts`,
`lib/billing/first-payment.ts`, `lib/billing/early-copy.ts`, `lib/billing/checkout.ts`, `app/actions/billing.ts`,
`lib/legal/documents.ts`, `lib/legal/read-document.ts`, `lib/entitlements/move-plan.ts`, today's two live legal
pages, and the three go-live pages (`31-SEND-SHEET.md` and the two to-dos).
**Status:** issues_found

## Summary

The phase does what it says in the places where a mistake would cost the most. Nothing was found that lets a
plan be bought, or look bought, before the go-live switch is on, and nothing a browser sends can set a launch
day or a plan in a production build. The days the site and the email name agree with the early users' rule in
every lived-in time zone, as long as the switch is made inside the hours the go-live pages give. No address, key
or name is printed, logged or written inside the project by the list command.

One thing should be put right before the new terms go live, because after that day a changed sentence needs a
new notice: the Terms and the FAQ say flatly that a plan bought in the free month is not charged before the free
month ends, and the checkout charges at once in the free month's last two hours (CR-01). It is a small window
and the shaper is told before paying, but it is the one sentence in the new Terms the app does not keep.

The four warnings are all about a hand on a keyboard on a busy day: the command that dates the legal pages takes
any real day, last year's included (WR-01); the hours and days that keep the promised dates true are written on
a page and checked by nothing (WR-02); the list's "read whole or not at all" check stops working once the site
has more than 500 accounts (WR-03); and the new privacy page takes effect the same day its notice goes up, where
today's page promises notice first (WR-04, a ruling for the founder more than a code fix).

Findings marked **confirmed** were reproduced by calling the code's own functions from throwaway files in the
scratchpad. Nothing in the project was changed, no setting file was read, and no command reached a service.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: The Terms and the FAQ promise no charge before the free month ends; the checkout charges at once in its last two hours

**Files:**
- `content/legal/drafts/terms.md:70` (the Early users paragraph, words page T3)
- `lib/faq/faq-copy.ts:94` (answer 6) and `lib/faq/faq-copy.ts:106` (answer 8)
- against `lib/billing/first-payment.ts:32` and `:49-53`, `lib/billing/checkout.ts:354`, `lib/billing/early-copy.ts:122`

**Issue (confirmed in the code).** The new Terms say: "If you buy a plan during your free month, nothing is
charged before your free month ends", "If you cancel before your free month ends, you're never charged", and "If
you move up to the EPIC plan during your free month, there's nothing to pay until it ends". The FAQ says the same
three things in answers 6 and 8.

The checkout does not keep that for the whole month. `firstPaymentLaterAt` lets the first payment wait only while
the free month's end is at least two hours away (`FIRST_PAYMENT_LEAD_MS`). Inside the last two hours no later
moment is sent to Stripe, the card is charged at the purchase, and the payment window says so in Phase 30's own
approved words: "You pay today, and your free month ends today." (`EARLY_COPY.chargedToday`; `30-WORDS.md` has a
row for each plan "in the free month's last two hours").

Who, when, what they see: an early user who buys in the two hours before their free month ends. With a launch at
noon Pacific on Jan 12, that is Feb 12 between 10 and noon Pacific. The window tells them they pay today, they
agree, and the card is charged up to two hours before the month ends. If they cancel an hour later, still inside
the free month, they have been charged, where the Terms say "you're never charged". The 14-day refund rule would
give the money back, so nobody is out of pocket for good, and the window is honest at the moment of buying. But
the Terms are the contract, and this sentence in them is not what the app does.

Phase 31 did not see it. `lib/launch/__fixtures__/words-page.ts:122-136` lists "you pay today" among the words of
"the old rule" no Phase 31 text may hold, and `lib/faq/faq-copy.test.ts:126-130` and
`lib/launch/words-page.test.ts:133-137` pin the flat sentence. Nothing compares it with the two-hour rule.

Why it is first: once the Terms are live and the email has gone, changing a sentence in them means another
14 days' notice. Today it is a one-line change to a draft.

**Fix.** A words change, so the founder's to rule. Either of these makes the pages true:

1. Say the exception, in T3 and F8 (and F6's one sentence), on `31-WORDS.md` first so the tests follow:
   ```
   If you buy a plan during your free month, nothing is charged before your free month ends, except in its last
   two hours, when the payment window says you pay that day.
   ```
2. Or say the day, not the moment: "nothing is charged before the day your free month ends", and "If you cancel
   before that day, you're never charged." A purchase in the last two hours is charged on that day in almost
   every time zone, so check the wording against `lastWholeDayText` before choosing this one.

Then add one test that holds the sentence to `FIRST_PAYMENT_LEAD_MS`, so the two can't drift apart again.
(Closing the gap in code instead, by making the first payment wait inside the two hours too, is not open:
Phase 30 found Stripe's sandbox takes no shorter lead.)

## Warnings

### WR-01: The command that dates the legal pages takes any real day, last year's included

**Files:** `lib/legal/fill-days.ts:61-79`, `scripts/fill-legal-days.ts:74-88`, `lib/legal/__fixtures__/legal-state.ts:69-98`

**Issue (confirmed).** `fillLegalDays` checks that each day is a real one and that the new-terms day is at least
15 days after the notice day. It checks nothing else, and the command reads no clock. Go-live is planned for the
first days of January, which is when a year is most often typed wrong. Called on the real drafts:

| Typed | Result |
|---|---|
| `--notice-day 2026-01-05 --new-terms-day 2027-01-20` | accepted: "Effective date: January 5, 2026" on both pages |
| `--notice-day 2026-09-01 --new-terms-day 2027-01-20` | accepted: dated before the Terms it replaces (October 6, 2026) |
| `--notice-day 2027-01-05 --new-terms-day 2028-01-20` | accepted: the new Terms reach nobody for a year |
| `--notice-day 2027-06-05 --new-terms-day 2027-06-20` | accepted in January: pages "in force" from a day five months off |

The first row is the harmful one. The Terms would read "Effective date: January 5, 2026. If you had an account
before that day, these Terms apply to you from January 20, 2027". Nobody had an account before January 2026, so
by their own words the new Terms bind every existing shaper at once, with no notice. The guard on the live pages
(`filledPagesFault`) passes it, because it asks the same rule. The email rule passes it too:
`launchEmailRefusal` with that notice day and a send day of 2027-01-06 answers null. The payment windows would
then name "the Terms dated January 5, 2026", and that date is stored with each yes.

The only catch is a person reading the `--check` line ("The new pages go live on January 5, 2026").

A second run can also move a day the wrong way without a word: after the email has gone out naming Jan 27, a run
with `--new-terms-day 2027-01-20` is accepted (still 15 days after the notice day) and the site then names a day
earlier than the email did, and less than 14 days after it.

**Fix.** In the command, where a clock is allowed (keep the rule pure and hand the day in):
```ts
// scripts/fill-legal-days.ts, before either page is written
const today = pacificDayAt(new Date());
if (days.noticeDay < today || days.noticeDay > addDays(today, 1))
  throw new CommandRefusal(`The notice day is the day the pages go live. Today is ${longDayText(today)}.`);
```
In the rule: refuse a notice day that is not after the older Terms' own day (the draft's dated line names it),
and refuse a new-terms day more than, say, 60 days after the notice day. In the command: when the live Terms
already carry a new-terms day for the same notice day, refuse an earlier one unless a flag says the email has not
gone yet.

### WR-02: The hours and days that keep the promised dates true are on a page, and nothing checks them

**Files:** `lib/launch/launch-day.ts:47-69`, `lib/launch/launch-email.ts:184-203`, `scripts/build-launch-email.ts:63-72`

**Issue (confirmed by a run over every day of 2027, at eleven times of day, in twelve time zones).** The site and the email
work the last free day and the half-price day out at noon UTC of the launch day. The account records get theirs
from the instant the founder runs `mark-early-users.ts --launch-at now`. The two agree only when that instant
falls where the go-live pages say: on the launch day, from 4 in the morning to 4 in the afternoon Pacific.

Inside those hours the run found every promise kept, on every day of the year, from American Samoa to Kiribati.
(The one miss is the UTC-12 zone in summer time, where nobody lives.) Outside them it found promises broken:

- **In the first hours after midnight Pacific:** at midnight and at 1 am, a shaper in Hawaii loses a day on every
  date of the year, and one in Alaska on most. The email says "free through Feb 11"; the account's own page says
  Feb 10. By 3 am only American Samoa is short, and only in summer time. A switch made the evening before is a
  day short for all of the Americas.
- **From 4 in the afternoon Pacific on Jan 28, 29 or 30** (and from 5 pm on Mar 30, May 30, Aug 30 and Oct 30):
  with `SHAPER_LAUNCH_DAY=2027-01-29`, the site and the email say "free through Feb 27, 2027", and a switch at
  5 pm gives Feb 26 in California and everywhere west of it, and in New York too.

Nothing in code holds either rule. `parseCalendarDay` takes `2027-01-29` as a launch day, `launchEmailRefusal`
builds the email for it, `mark-early-users` has no check of the hour or of the launch day, and no step on either
go-live page says to compare the three days the marking command prints with the days the email named. It is one
hand-run step on the busiest day, and the email cannot be recalled.

**Fix.** Put the check where a promise becomes fixed, and where it is kept:
- `launchEmailRefusal`: refuse a launch day after the 27th, in one sentence. Consider having `launchNoticeAt`
  answer `soon` (no dates) for such a day, so the site never prints them either.
- The marking command (Phase 30's file, so a follow-up): with `--launch-at now`, refuse or warn outside 4 am to
  4 pm Pacific, and take an optional `--promised-launch-day <YYYY-MM-DD>` that refuses when its two days differ
  from `launchDatesOf` of that day.
- Until then, one line on the early users' page at step 4: "The last free day and the half-price day it shows
  must be the two in the email. If either is earlier, stop."

### WR-03: The list's "read whole or not at all" check does not hold once there are more than 500 accounts

**Files:** `lib/launch/account-list.ts:41-53` (and the header's promise at `:9-10`), `lib/launch/account-list.test.ts:98-102`

**Issue (confirmed with a made-up client).** Accounts are read 500 to a page by offset, and the read is accepted
when the number collected equals Clerk's total on the last page. If somebody deletes their account between two
pages, every later account moves up one place: the next page skips one live account, and the collected set still
holds the deleted one. One too many and one too few, so the count matches the new total and the list is written.
In the run, with 600 accounts and one deletion after the first page: accepted, 599 addresses, the deleted
account's address on the list and a live shaper's left off. That is the exact case the header says is refused,
and it breaks D-14 ("Whoever deleted an account is not on the list").

Today it cannot happen: about 260 accounts is one page, and there the check is sound (Clerk's list and its count
are asked for together, and a difference is refused). It starts to matter at account 501, and the send sheet tells
the founder to use this command again "before any later email".

**Fix.** Compare more than the end count. The simplest that closes it:
```ts
// keep the first page's total, and refuse when any page's total differs from it or from what was read
let total: number | undefined;
...
if (totalCount === undefined || (total !== undefined && totalCount !== total)) throw new AccountListRefusal(CHANGED);
total = totalCount;
```
That still misses one deletion and one sign-up in the same gap. To close that too, read the pages twice and
refuse unless both passes hold the same set of ids. Add the case to the test: a client whose accounts change
between page 1 and page 2.

### WR-04: The new privacy page takes effect the day its notice first appears; today's page promises notice first

**Files:** `content/legal/drafts/privacy.md:4` and `:42`, `lib/legal/fill-days.ts:63`, against today's `content/legal/privacy.md:37` and `:83`

**Issue (confirmed in the files; a ruling for the founder, not a code bug).** Today's live privacy page says two
things to everyone who has signed up so far: "We won't send marketing email unless you opt in" (line 37), and "If
the changes are meaningful we'll post a notice in the Service or email you before they take effect" (line 83).

The new page drops the first promise (D-05) and is dated the notice day itself: the fill command writes the same
day on both pages, and the strip, which is the notice, goes up in that same push. So the change is posted and in
force on the same day, with no day of notice before it. The Terms give existing accounts a later day
(`[NEW TERMS DAY]`); the privacy page has no such line. The email with half off in it then goes the next day to
about 260 people who signed up under the old sentence.

D-05 is the founder's ruling and "at least a day before the email" is kept. What may not have been seen is that
the old page's own words ask for notice before the change takes effect, not on the day.

**Fix.** His choice:
1. Date the privacy page a day after it is posted, which is also the first day the email may go. In
   `fillLegalDays` that is `addDays(noticeDay, PAGES_LIVE_BEFORE_EMAIL_DAYS)` for a page with no new-terms slot,
   with `noticeDayOf(privacy)` and `filledPagesFault` following it. Then the strip is a day's notice, and the
   email is sent on or after the page's own date.
2. Or leave it, as a ruling written into `31-CONTEXT.md`, so the next reviewer does not raise it again.

## Info

### IN-01: The email's launch day and send day are typed, and nothing ties them to the site or the clock

**Files:** `scripts/build-launch-email.ts:63-72` and `:93`, `lib/launch/launch-email.ts:193-201`

**Issue (confirmed).** Three of the email's four days come from `--launch-day`, typed at the keyboard; the site's
come from the setting on Vercel. `--launch-day 2027-01-21` on a site set to Jan 12 builds an email that promises
Feb 20 and Mar 21 without complaint. The send day is typed too, so the two rules it guards (a day after the pages,
14 days before the new terms) are checked against what was typed, not against the day it is. The guards are the
last printed line and two ticks on the send sheet (steps 2 and 6). Also: a refused second run leaves the first
run's two files in the folder, with the old days in them, and says only "Nothing was written."

**Fix.** Compare `--send-day` with `pacificDayAt(new Date())` and refuse a difference. On a refusal, say when older
files are still in the folder. On the sheet, make step 2 read the launch day off the live pricing page before
typing it (it does), and keep step 6's tick.

### IN-02: A real day in the wrong year is not "no day", and a mistyped setting leaves no trace

**Files:** `lib/launch/calendar-day.ts:34-40`, `lib/launch/launch-day.ts:62-69`, `lib/launch-day-server.ts:52-56`

**Issue (confirmed).** The go-live page says "a mistyped day counts as none". That is true of `2027-1-12`. It is
not true of `2026-01-12` typed for 2027: that is a real day in the past, so the pricing page and the FAQ open and
every line says "Plans start soon", with no date anywhere. And when the setting is there but is not a day (a
space or a line break pasted after it), the site shows nothing and the server's log says nothing, so the only
sign is a pricing page that is not found, which is also the email's main link.

**Fix.** One fixed log line from `resolveLaunchNoticeNow` when the setting is not empty and is not a day (no value
in it). On the go-live page, add "the pricing page shows a date, not 'soon'" to the look at the live site.

### IN-03: The Terms say the pricing page shows the launch date; in the "soon" state it shows none

**Files:** `content/legal/drafts/terms.md:57` (T2), `lib/launch/launch-copy.ts:45-46`

**Issue.** T2: "Until then, our pricing page (shaperassistant.com/pricing) shows the date." If launch day passes
with plans still off, the page says "Plans start soon. Nothing can be bought yet." and names no day, by design.
For as long as that lasts the Terms' sentence is not true. With the setting missing the page is not found at all.

**Fix.** "shows when they start" in place of "shows the date" covers both states. A words change, on
`31-WORDS.md` first.

### IN-04: Two small things about how long the note lasts

**Files:** `components/launch/launch-strip.tsx:65` and `:88-95`, `lib/launch/strip-dismissal.ts:16-22`, `app/design/layout.tsx:70`

**Issue.**
- The put-away mark is the launch day. When that day passes with plans off, the strip's words change to "Paid
  plans start soon", but the day in the mark is the same, so a shaper who closed the dated strip is never shown
  that the day has slipped.
- The strip and its window are the only notice in the app of the new Terms, and they exist only while a launch
  day is set and plans are off. With the setting missing there is none, though the Terms' clock is running. And
  it goes at the switch even when the new-terms day is still days ahead. The email covers both, so the Terms'
  promise ("post a notice in the Service or email you") is kept as long as the email is sent.

**Fix.** Mark the strip closed with the notice's kind as well as its day (`dated:2027-01-12`), so the "soon"
strip shows once. The second is worth one line on the go-live page: the email is what gives the 14 days.

### IN-05: Two tests prove less than their names say

**Files:** `e2e/launch-strip.spec.ts:235-259` (ls3), `e2e/prod/launch-day.spec.ts:76-88`

**Issue.**
- ls3 is named for both halves ("none while that page is today's, and its own day once it carries one") and runs
  only the half the checkout is in: today that is "no line". The other half is covered by the unit test
  `lib/launch/new-terms-day.test.ts`, not in a browser, until the pages are filled in.
- No automated test ever runs a production build with a launch day set. The built-site spec proves the day
  cannot be set from outside; that the page to be read then opens with no way to buy is proved on the dev server
  (with the stand-in cookie) and by unit tests. The founder's look at a Preview is the only run of the real thing.

**Fix.** After go-live day, ls3 runs the other half by itself; say so in its name or split it. For the second, the
Preview look on the go-live page is the right place: add "press where a button will be; nothing opens".

### IN-06: `sentenceOf` would stick the launch day on the end of a sentence that does not hold it

**File:** `components/launch/launch-strip.tsx:73-85`

**Issue.** It splits the strip's sentence at the written launch day and draws the day between the two halves. If
a later edit to the words page gives a dated sentence with no day in it, `split` hands back one piece and the day
is drawn after the full stop. Both sentences hold the day today, so nothing shows.

**Fix.** `if (!sentence.includes(notice.dates.launchDay)) return sentence;` as the first line of the dated case.

## What was checked and found sound

**Plans on early.**
- Every buying door in `app/actions/billing.ts` refuses on the server's own "are plans on" before anything else,
  and `closed-until-launch.test.ts` reads the file as TypeScript, tries each detector on a made-up offender, and
  calls the doors. Plans are on only when the switch is exactly on and the site is not a Preview
  (`switchMode`), and the notice is asked only when they are not, so there is no state where the page to be read
  is drawn with a door open.
- The launch-day cookie and the tier cookie are both behind `tierViewEnabled`, which is false whenever
  `NODE_ENV` is `production`, read as the literal Next writes in. The reader's test shows the cookie jar is never
  opened in a production build. The setting's name stands in one file and has no public twin.
- The page to be read is built for nobody: no early price, no own-plan mark, no Manage Your Plan line, and a paid
  card draws words where its button would be.

**Dates.** `calendar-day.ts` refuses everything but an exact real day and does its arithmetic at noon UTC.
`launchDatesOf` uses `foundingDates` and `lastWholeDayText`, the account records' own rule. The run described in
WR-02 found the site's and the email's days kept everywhere inside the given hours. The fill rule's 15 days and
the email rule's 1 + 14 are the same two constants and were checked against each other for 41 gaps. Prices,
board numbers, the 14 refund days, the 14 card days and the 60 days all come from the app's tables, and the tests
change the tables to prove the words follow.

**The list.** Primary address only, lower case, each once, anything that could break the file left out and
counted. The file is written owner-only, never over a file that is there, never inside a checkout (through a
link too). A production key needs `--production`, and a development key refuses it. A failure prints its kind and
never its words. The command and its test hold no real address or key.

**The fill command.** Both pages are filled in memory before either is written, any square-bracket slot left in
refuses the run, the drafts keep their slots so a second run starts clean, and the days are read back from the
filled text before writing. As a rehearsal, a scratch copy of the sources was filled for Jan 5 and Jan 20, the
two older words pages were written again, and 55 test files (4,006 tests) across `lib/legal`, `lib/launch`,
`lib/faq`, `lib/billing`, `lib/privacy`, `lib/auth`, `components/billing` and `components/legal` were run on it:
all green but for four cases that only miss the scratch copy's own `.git` folder and lock file. The whole unit
suite and the browser suites were not run on the filled copy.

**States in between.** No launch day: both pages not found, no strip, the foot as today. Launch day passed:
every line undated, never "plans have started". Plans on: the notice is gone whatever the setting holds. Storage
blocked: the strip shows and its cross works for the page. The strip is drawn after the page wakes, so it never
flashes for someone who put it away.

**Also run here.** The phase's 21 unit test files as they stand (550 tests, green), and ESLint on its 47 source
and test files outside `e2e/` (clean). `tsc`, the build and every browser spec were not run, by the brief.

**Could not confirm.** Whether Resend swaps its unsubscribe marker in a pasted message and in the text part (the
send sheet has the founder set that link by hand and test it). Whether the production Clerk instance holds test
or banned accounts, which the list would include. Whether `"/*"` in `next.config.ts` packs the Terms file with
every design page on Vercel (Phase 30's Preview look covers it; if it did not, the window would only lose its
line about the new terms).

---

_Reviewed: 2026-12-30T16:57:09Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

---

## Fixes

Made on 2026-12-30, each as the fix brief decided it.

| Finding | What was done | Commit |
|---|---|---|
| CR-01 | Words, not code. The terms' trial paragraph and two FAQ answers say that a plan bought in the free month's last two hours is paid for that day. A test holds "two hours" to `FIRST_PAYMENT_LEAD_MS`. The email, the strip's window and the pricing page say nothing false there, so they are as they were. | `0a8563ee` |
| WR-01 | The command takes a notice day that is today or tomorrow in California, after the older terms' day, and a new-terms day at most 60 days on. Once the live terms carry a new-terms day, an earlier one needs `--the-email-has-not-gone`. One addition: the notice day the live new terms already carry is still taken, or the go-live page's own late-email step could not run. | `63bdd21f` |
| WR-02 | (a) No email is made for a launch day after the 27th. (b) `scripts/mark-early-users.ts` takes `--promised-launch-day`, and stops before writing if the free month's last day or the half-price day would differ from that day's, in California or in Hawaii. Without it nothing changes. (c) The production lines on the go-live pages carry it, and say what to do if it refuses. | `bb10ef90`, `701adbfa` |
| WR-03 | Every page must give the first one's total, and two readings must hold the same accounts. | `a8ac0632` |
| WR-04 | The new privacy page is dated the day after it goes live, and one short sentence names the policy that applies until then. Written in `31-CONTEXT.md` as D-05a, a default the founder may overturn. | `e27657b5` |
| IN-01 | No email is made for a day that has passed in California. A refusal says when the folder still holds an earlier run's email. The launch day is still typed: the sheet has the founder read it off the pricing page. | `2d5c7362` |
| IN-02 | One fixed line in the server's log when the setting is there and is not a day. The go-live look asks for a date and not "soon". | `1b12ccc7` |
| IN-03 | "shows when they start". | `e1573595` |
| IN-04 | The put-away mark holds the notice's kind and its day, so the "soon" strip shows once. The go-live page says the email is what gives the 14 days. | `ebee8bb8` |
| IN-05 | ls3's name says which half it runs. The Preview look says to press where a button will be. | `5962b5fa` |
| IN-06 | A sentence without the launch day in it is drawn as it stands. | `ebee8bb8` |
| Seen on a phone | The What Changes window stood 27 dots too tall on an upright iPhone, 390 by 664. Its parts stand closer together on a narrow screen, and it now fits whole. Test ls8b holds it. | `5962b5fa` |
