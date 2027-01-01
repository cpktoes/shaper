---
phase: 32
slug: test-money-run-through-and-go-live
status: draft
# The three rows that waited for sitting two (T-32-101, T-32-102, T-32-104) closed on January 1, 2027, when the walk passed.
# status stays draft until production has its three migrations (go-live steps 7 to 9).
threats_open: 0
threats_waiting: 0
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-31
# Audited at e6bf5367 on turn-on-pro, against the phase start 58dc551e. The tree was clean and the branch did not move.
---

# Phase 32: Security

> Every threat in the tables of 32-01-PLAN.md to 32-10-PLAN.md, checked against the code at `e6bf5367`: 53 ids
> (33 high, 15 medium, 5 low), with T-32-SC, which nine plans repeat, counted once. Six rows more cover what was
> merged after those plans. ASVS level 1, block at high.
> 32-11's own table (T-32-120 to T-32-126) is about the pushes and launch day, which have not happened. It is not here.
>
> Nothing was run against Stripe, Clerk, Resend, Neon or Vercel. No settings file was read, nothing was sent to port
> 3000, and no build or browser test was run. Unit tests were run on two workers, in two runs: 6,570 of 6,570 and 1,997 of
> 1,997 passed. The finished build in the folder (made at `6e8b929b`) was searched for names only.
>
> Short names: `billing.ts` is `app/actions/billing.ts`; `reader.ts` is `lib/entitlements/reader.ts`; "the window" is
> `components/launch/choose-plan-window.tsx`; "the page" is 32-GO-LIVE.md; "the catalogue command" is
> `scripts/stripe-catalog.ts`; "the walk sheet" and "the record" are 30-WALK.md and 30-SITTING.md in Phase 30's folder. A
> bare name such as `checkout.ts`, `sync.ts`, `webhook.ts`, `plan-state.ts`, `first-payment.ts`, `return-path.ts`,
> `dev-forward.ts`, `stripe-client.ts`, `stripe-catalog.ts` or `catalog-key-file.ts` is the file under `lib/billing/`.
> Names such as cw12, tn5 or pld7 are tests.
>
> In plain words: a browser can say which of four plans it wants and nothing else about it. The price, half price, the day of
> the first payment and who is an early user all come from the account's own record and the server's clock. The EPIC plan opens
> only on a paid bill, and a GOOD plan that is waiting ends only after that. The pretend shapers and the test-money
> setting do nothing on the live site. No safeguard the plans promised for the code is missing. Three rows are open because
> the second sitting has not happened yet, and two of them are high, so the push waits for it, as step 5 of the page
> already says.

## Trust boundaries

| Boundary | What is new in this phase | What crosses |
|---|---|---|
| Browser to the server | Two new actions: `answerPlanChoice` and `setEmailAnswer`, with their reads | One of three fixed words, and a yes, a no or nothing. No account, price, day, place or wording |
| Internet to `/api/webhooks/stripe` | A paid bill from a customer nobody here holds asks Stripe one question | A signed message in, one fixed sentence out |
| Server to Stripe | EPIC is paid for the day it is bought. A plan is not emptied on "no such customer" | A moment for a first payment goes with the GOOD plan only |
| The founder's Terminal to live Stripe | The catalogue command takes the live key from one small file | The key, never shown. The account's id is typed and must match |
| This Mac to Stripe's test account | The built app can be started for a sitting | A test key only, and a way back to `http://localhost` |
| The terms and privacy pages to the server | Their dated lines are read for the strip and the window | Days only |

## Threat register

### Plan 32-01: the live catalogue command

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-01 | The prices made in another business's Stripe account | high | The account is read before anything else, and a live run stops unless its id was typed and is the same: `scripts/stripe-catalog.ts:519-526`, `stripe-catalog.ts:282-297`. If the key and the id both come from the wrong dashboard, only the name on the screen tells: page line 190 says to stop | closed |
| T-32-02 | A live price replaced under shapers who pay it | high | With a live key a difference is a stop, never a change: `stripe-catalog.ts:485-488`, `:508`; the run ends before any write, `scripts/stripe-catalog.ts:535-542`. There is no option past it | closed |
| T-32-03 | The live key in shell history, a build or git | high | `--live` without the key file is refused before any key is read: `scripts/stripe-catalog.ts:442-453`. A file inside the project is refused: `catalog-key-file.ts:42-44`. It is deleted after a clean run: `scripts/stripe-catalog.ts:459-474`. See N-1 | closed |
| T-32-04 | The command pointed at the database file, or deleting the wrong file | medium | One line, the key's own name, or refused: `catalog-key-file.ts:62-76`. A link or a folder is refused: `:46`. The text is compared again before the file is deleted: `scripts/stripe-catalog.ts:466-467` | closed |
| T-32-05 | An account's name that plays tricks on the Terminal | low | Plain characters only, 80 at most: `stripe-catalog.ts:261-275` | closed |
| T-32-06 | An agent running the live command | high | A live key needs `--live` and the founder's file: `stripe-catalog.ts:176-188`, `catalog-key-file.ts:24`. No npm script passes it. 32-01-SUMMARY says no request went to Stripe. The page gives the lines to the founder alone (steps 19 to 21) | closed |

### Plan 32-02: a payment nobody can place, and "no such customer"

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-10 | A wrong key makes the app store "no plan" over a paying shaper | high | The read stops, and nothing is written, when Stripe doesn't know the customer and the record holds a live plan: `sync.ts:299-302`. The same before a new customer is made: `checkout.ts:489-494` | closed |
| T-32-11 | Money taken for a plan nobody here can see, and nobody told | medium | A paid bill from an unknown customer with a live plan sends the founder's note: `webhook.ts:382-396`, `:425-427`; its words, `lib/contact/plan-notice.ts:133-137`; page line 306 says what to do | closed |
| T-32-12 | A flood of messages that makes the app ask Stripe each time | low | The signature comes first: `webhook.ts:199-219`. Only a paid bill asks: `:426`. It asks once: `sync.ts:402-404` | closed |
| T-32-13 | A customer's id or email in a log | medium | Fixed lines, never the error: `webhook.ts:387-394`, `:420-421`, `sync.ts:300`, `checkout.ts:492`. The note goes to support@ only: `lib/contact/plan-notice.ts:255` | closed |
| T-32-14 | A read that is refused for ever keeps a shaper on a plan | low | Accepted: AR-32-01. A paid plan stops at its paid-for time plus three days, a failed card at fourteen: `reader.ts:192-210` | closed (accepted) |
| T-32-15 | The new note or question unlocks something | high | Neither writes to a record: `webhook.ts:382-396`, `sync.ts:398-404`. A test holds that nothing is stored: `webhook.test.ts:352`, `:409-414` | closed |

### Plan 32-03: the notice of the new terms

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-20 | Shapers not given the notice the terms promise | high | Everyone signed in sees the line until the day comes: `lib/launch-day-server.ts:119-126`, `lib/launch/terms-notice.ts:30-36`. It is drawn on the home page and the design pages: `app/page.tsx`, `app/design/layout.tsx`. The cross lasts one visit: `lib/launch/strip-dismissal.ts:50-65`. tn4, tn5 | closed |
| T-32-21 | The line names a day the terms page does not carry | high | Both days come from that page's own dated line, or there is no line: `lib/launch-day-server.ts:77-85`, `lib/launch/terms-notice.ts:31-34`. tn1, tn2 | closed |
| T-32-22 | A visitor's cookie shows the line on the live site | medium | The cookie is opened only with the picker on and never in a built app: `lib/launch-day-server.ts:54-57`, `reader.ts:456-458`. pld5 sends it and sees no line | closed |
| T-32-23 | A new line in every other browser test | medium | A real session or the test's own cookie only: `lib/launch-day-server.ts:121-124`. tn2 | closed |
| T-32-24 | The privacy page promises a way back that isn't there | medium | It names App Default Settings and support@: `content/legal/drafts/privacy.md:44`, `:72`. The switch is built and goes up in the same push: `components/app-settings-dialog.tsx:166-224` | closed |
| T-32-25 | A name or an address copied onto a sheet | medium | Every page of this phase, the record and the four legal pages were searched for keys, ids, connection strings, emails and street addresses. Only support@ and the commit line's address were found | closed |

### Plan 32-04: the two new tables

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-30 | A deploy that names a column production lacks | high | Two new tables and one index, nothing on an old table: `drizzle/0025_plan_choices.sql:1-19` | closed |
| T-32-31 | Deleting an account fails because the tables are missing | high | The delete names both: `lib/db/account-deletion.ts:59-60`. The read-back names both: `scripts/check-preference-columns.ts:563-589`. The page adds them and reads them back (steps 7 to 9) before any push. The founder's steps, not yet done | closed |
| T-32-32 | A yes to email that can't be shown, or a no with no trace | medium | Each change is a new row with its day, place, version and words: `lib/db/plan-choice-writes.ts:107-113`, `lib/db/schema.ts:439-454`. Nothing there changes or removes one | closed |
| T-32-33 | Answers left behind after an account is deleted | medium | Both are in the one all-or-nothing delete: `lib/db/account-deletion.ts:57-60`, `:69`. A test fails if a table is ever left out | closed |
| T-32-34 | A choice read as a plan | high | Nothing that decides access or payment knows of the tables: searched, none. Held by `lib/launch/plan-choice-rule.test.ts:295-299` | closed |

### Plan 32-05: the built app for the sittings

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-40 | The signing value shown or put on a command line | high | Asked for, kept in memory and struck out of every line: `dev-forward.ts:111-130`, `:145-176`, `:499`, `:522-524`; `scripts/stripe-dev.ts:192-220` | closed |
| T-32-41 | The start line run with a live key | high | A live word or a live key in any setting is refused, with `--built` too: `dev-forward.ts:293-295`, `:307-312`, `:435-439`; `dev-forward.test.ts:301-347`, `:500-508` | closed |
| T-32-42 | A build here picks up the real site's settings | high | The rule is on the walk sheet (line 178) and the page (line 25). The record says the build named only this Mac's practice settings. The catalogue command refuses a key file inside a project | closed |

### Plan 32-06: the choose-a-plan window

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-50 | A window nobody can answer locks every shaper out | high | The free choice closes it before anything is kept: `choose-plan-window.tsx:149-152`. A read that fails is no window: `lib/plan-choice-server.ts:61-75`. It has a switch of its own: `lib/plan-choice-asked-server.ts:37-38`. cw5, cw7, cw18 | closed |
| T-32-51 | A choice, or a forged call, gives somebody a plan | high | The action writes the two answer tables and nothing else: `app/actions/plan-choice.ts:60-80`. It asks again who may answer: `:67-70`. And T-32-34 | closed |
| T-32-52 | A browser sends another account, or a choice it was not offered | medium | The account is the session's: `plan-choice.ts:61`, `:65`, `:68`. One of the form's own words or refused: `lib/launch/plan-choice-rule.ts:59-62`. The wording, version and place are the server's. cw6 | closed |
| T-32-53 | A visitor's cookie opens or closes the window on the live site | medium | `lib/plan-choice-asked-server.ts:29-32`. pld6 sends the cookie and sees no window | closed |
| T-32-54 | A yes to email the shaper did not give | high | The box starts unticked: `lib/launch/choose-plan-copy.ts:95`, `choose-plan-window.tsx:143`. It is kept only at a press, with the words: `plan-choice.ts:48`, `:72`. cw12, and M-3 below | closed |
| T-32-55 | The window over a print, the order form or the way back from paying | medium | `choose-plan-window.tsx:63`, `:139`, `:155-163`; `lib/launch/plan-choice-visit.ts:49-58`. cw13, cw15, cw16 | closed |
| T-32-56 | The switch's name in a file a browser downloads | low | Read in one server file. pld7 looks. The finished build was searched here too: none | closed |

### Plan 32-07: the email switch in App Default Settings

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-60 | One shaper reads or changes another's answer | high | Each action asks the session first and takes no account: `app/actions/email-answer.ts:35-38`, `:46-49`, `:57-66`. `lib/db/ownership.test.ts` walks them | closed |
| T-32-61 | A yes with no press, or a no that doesn't stick | high | Only a press saves, and it goes back if it wasn't saved: `components/app-settings-dialog.tsx:189-199`. What is shown is read from the record: `:172-185`. A row for each change: `lib/db/plan-choice-writes.ts:107-113`. ea3, ea4 | closed |
| T-32-62 | The switch pressed in a loop | low | Twenty in ten minutes: `email-answer.ts:25-29`, `:60-64`. The same answer adds no row. The count is kept by each copy of the server, as everywhere in the app, so it is a brake and not an exact number | closed |
| T-32-63 | A visitor's cookie shows or changes an answer on the live site | medium | Only with the picker on, never in a built app, and only with no session: `lib/email-answer-server.ts:41-44`, `:48-49`, `:55`, `:67`. ea7 | closed |
| T-32-64 | The privacy page's promise of a switch not kept | medium | As T-32-24. The switch is in the same push as the page | closed |

### Plan 32-08: the two sittings with test money

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-100 | A real charge, or a write to the real database | high | No line may carry `--live` or `--production` (walk sheet, line 156). The start line refuses a live key (T-32-41). The record: practice settings only, and Stripe says every object is a test one. Sitting two uses the same running app | closed |
| T-32-101 | Something bought or deleted on the founder's own account | high | Six new test accounts, and his plan's line written down before. The same line after the sittings, January 1, 1:54 AM: EPIC, no end date, on 2 accounts | closed |
| T-32-102 | A fault seen in a sitting and not carried to the launch | high | What should happen was written before anything was bought, and all six accounts agree after sitting one. The record ends `WALK: passed`, with no open item | closed |
| T-32-103 | A key, a link or a person's details on a page | high | The record was searched: prices, days and times, no id. Searched again on January 1 when it was finished: none | closed |
| T-32-104 | The app stops between the sittings and Stripe's messages are missed | medium | It was up at 1 PM on December 31, after almost fourteen hours. Up again at 1:42 AM on January 1, with the first GOOD payments read from Stripe before he sat down | closed |

### Plan 32-09: the go-live page

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-110 | Code pushed before the database is ready | high | Steps 7 to 9 stand before 14 and 15. Line 113: nothing may be pushed until it reads right, a private copy included | closed |
| T-32-111 | A real key typed, shown, committed or built in | high | From the clipboard to a file outside the project, a check that shows a number, and the file deleted: lines 25 to 63, 130 to 134, 178 to 182, 255 to 259. See N-1 | closed |
| T-32-112 | A wrong command run on the real database | high | Every line was held against the code (32-09-SUMMARY, the proof table). `drizzle.config.ts:18-26` reads the named file and drops anything left in the shell. A look comes before each run that writes | closed |
| T-32-113 | A live key on a private copy or on this Mac | high | A live key is used only where Vercel says production: `stripe-client.ts:51-53`, `:358-364`. Page line 65: Production only | closed |
| T-32-114 | Plans on with no signing secret | high | Step 25 reads the good answer, which the code gives only with both settings there: `webhook.ts:199-208`. Steps 37 and 38 look at Stripe's own deliveries, with the repair at line 278 | closed |
| T-32-115 | Plans turned off while Stripe goes on charging somebody | high | Page lines 291 to 299: cancel and refund by hand the same day | closed |

### Plan 32-10: the EPIC plan is paid for the day it is bought

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-90 | EPIC opens with nothing paid | high | No later payment day is ever sent for EPIC: `first-payment.ts:66-68`, `checkout.ts:372`. The one plan stored before its first payment is GOOD: `plan-state.ts:151-156`, `:343`. Any other rises only on a paid bill. `epic-paid-when-bought.test.ts` walks every state | closed |
| T-32-91 | A shaper pays for both, or loses GOOD to an unpaid EPIC | high | GOOD ends only when EPIC is in force and its bill is paid: `sync.ts:250-262`, `:310-335`. A press makes a page and ends nothing: `checkout.ts:573-587`. If GOOD can't be ended, Stripe is asked again and the founder is told the day. Seen in sitting one (step 6). See N-2 | closed |
| T-32-92 | Charged today after reading "you pay nothing today" | high | The pay-today line is part of the words and so of their version: `checkout.ts:378-396`. A press with older words is sent back unticked: `:541`. Two tests named for this threat | closed |

### Every plan

| ID | Threat | Severity | What answers it | Status |
|---|---|---|---|---|
| T-32-SC | A bad package installed | high | None was. `package.json`, `package-lock.json` and `vercel.json` are as they were at `58dc551e` | closed |

## Merged after the plans

No threat table covers these, so the ids and severities are this check's own.

| ID | What changed, and what could go wrong | Severity | What answers it | Status |
|---|---|---|---|---|
| M-1 | WR-01's mend (`5370df1f`). The window over the name box or a first save | medium | It waits for both: `choose-plan-window.tsx:125-128`, `:137-138`, `:155`; `lib/launch/plan-choice-visit.ts:83-98`. cw19, cw20 | closed |
| M-2 | WR-02's mend (`610dd7db`). A page that asks for ever, or says a plan is there when it isn't | medium | Eight reads at most, under the limit of thirty: `components/billing/ask-for-plan.ts:12`, `:33-49`; `billing.ts:267`, `:682`. The plan is the server's answer, and an EPIC plan not yet paid is "ask again": `:686-690`. r6b, r6c | closed |
| M-3 | IN-02's mend (`ce4ee3e2`). An old tab turns a no back into a yes | medium | A box left alone sends no answer, and none is kept: `choose-plan-window.tsx:142-145`, `plan-choice.ts:62`, `:72`. cw21 | closed |
| M-4 | `e6bf5367`: the privacy line in What Changes. A day the privacy page doesn't carry | medium | Read from that page's own dated line, only while it says an older policy applies until then: `lib/launch-day-server.ts:96-116`, `lib/legal/fill-days.ts:137-140`. If it can't be read there is no line | closed |
| M-5 | `e6bf5367`: the price on the early user's GOOD button. A price a browser could choose, or a wrong one agreed to | high | It is the card's own figure from the server: `components/pricing/pricing-card.tsx:198`, `plan-button.tsx:215-229`. The press sends the plan and month or year, never the price: `plan-button.tsx:222`. The server works the price out again and stores the yes at that price: `checkout.ts:539-541`, `:592-604` | closed |
| M-6 | `e6bf5367`: one more file packed in `next.config.ts` | low | The public privacy page and nothing else: `next.config.ts:26-30`. The drafts are in no pack of the finished build. A visitor can't choose what is read: `lib/legal/read-document.ts:27-35` | closed |

## Where this check looked hardest

| Question | Answer |
|---|---|
| Who can be sold what, at which price? | A browser names one of four plans; an early user's price name is unknown to it: `checkout.ts:526`. An account held for good is refused first: `:530`. The price comes from the record and the server's clock: `:352-396`, `:539`. Stripe's own price must match to the cent: `:592-593`. The yes is stored at that price before the payment page is made: `:595-616` |
| Can a browser choose its price, launch moment or early-user standing? | No. `billing.ts:261-264` and `:619-634` take them from the reader, which gives a standing only with plans on, no pretend view and a record that was really read: `lib/entitlements-server.ts:187-198`. The launch moment is written by one script only, `scripts/mark-early-users.ts:299-323`, which this phase did not touch |
| Is the webhook signed, and safe when repeated? | The raw text is checked against Stripe's signature, with Stripe's five minutes, before anything is read: `webhook.ts:204-219`, `stripe-client.ts:330-334`. Test and live never mix: `webhook.ts:222`. A repeat only starts a fresh read of Stripe, and an older read never overwrites a newer |
| Is the test-money setting dead on the live site? | Yes. It needs exactly `1` and no word from Vercel but `development`: `return-path.ts:79-81`. All it allows is a way back to `http://localhost`: `:101-105`. One line hands it out, in memory: `dev-forward.ts:523` |
| Are the pretend cookies dead in a built app? | Yes. Every gate reads the literal `process.env.NODE_ENV`. In the finished build all forty found hold the word "production", so none can open. The logo and display-name stand-ins ask it too: `app/actions/brand-in-shop.ts:33-40`, `lib/community-server.ts:107` |
| Can a script write to production by mistake? | The marking script needs `--production`, the founder's file, and a live Clerk key and database that belong together: `scripts/mark-early-users.ts:128-168`, `:214-258`. The catalogue command: T-32-01 to T-32-06. The migration reads only the file named, and steps 7 and 9 prove which database it was |
| The window's and the switch's actions? | Signed in only, own account only: T-32-51, -52, -60 |
| Deleting an account? | The session's own account and the typed word: `app/actions/account.ts:456-462`. The plan is ended at Stripe first, or nothing is deleted: `:464-468`. Then eight tables in one go, the two new ones among them. Clerk's own message runs the same steps |
| Plans at interim with the live key in place? | Nothing is sold: `billing.ts:610`, `:675` |
| Names in what a browser downloads? | The finished build was searched for the server's setting names, both early-user price names and the shapes of keys: none |

## What was waiting, and what closed it (all done January 1, 2027)

| Rows | What it takes |
|---|---|
| T-32-104 | Before sitting two, see that the app is still up (process 10453) and read the first GOOD payments from Stripe |
| T-32-101 | After sitting two, the marking script with its check option alone on the practice copy. The line for the site owner's own plan must read as it did before: EPIC, no end date, on 2 accounts of the practice copy |
| T-32-102 | The record ends with `WALK: passed`, or each open item has the founder's answer |
| T-32-103 (closed) | Search the finished record once more for an id, a key or a link |

No code has to change for any of them, unless the sitting finds a fault.

## Accepted risks log

| Risk ID | Threat | Why it is accepted | Accepted by | Date |
|---|---|---|---|---|
| AR-32-01 | T-32-14 | If a customer is deleted at Stripe while the record holds a live plan, the app refuses to believe it. The shaper keeps the plan until its paid-for time plus three days, then it ends by itself. The record goes on saying "live", so that shaper can't buy again until somebody mends it. The other choice, believing a wrong key, would empty paying shapers | plan 32-02's register | 2026-12-31 |

Phase 30's AR-30-04 (an early user could hold EPIC with nothing paid) is over: EPIC is now paid for the day it is bought (32-CONTEXT D-14, T-32-90).

## New surface with no threat id

None blocks. All are low.

| Flag | What it is | What would close it |
|---|---|---|
| N-1 | The page's part A (line 32) and step 19 (line 173) write the key files so that any other user of this Mac could read them, and the Downloads folder is open to them too. The command's own recipe (32-01-SUMMARY) shuts the file to others. The files are there for minutes | Put each of the two lines in brackets with `umask 077` first, as in 32-01-SUMMARY |
| N-2 | 32-REVIEW IN-01, still in the code (`checkout.ts:558-617`, `sync.ts:252`). A shaper whose payment goes through in the seconds while a second tab is making its own Stripe page, and who then pays there too, holds two paid EPIC plans. The app ends neither. If both are paid before the first is read, a waiting GOOD plan is charged on February 4 as well. The founder gets the two-plans note, but page line 305 speaks only of the GOOD plan | One sentence on the page now. After launch, the change 32-REVIEW describes |
| N-3 | 32-REVIEW-SCREENS IN-06, half done. "Never delete a customer" is under Turning it back and not under The month after, and the log line that means "wrong key" is not on the page | Two lines on the page |
| N-4 | 32-REVIEW-SCREENS IN-03. The words kept with an email answer are the server's, so a page opened before a rewording could keep the new words | Nothing now. Before the first rewording, send the version with the press and refuse an old one |
| N-5 | The new privacy page says we keep the plan chosen and the day. The row also holds whether they were asked as an early user, and which wording they saw | Half a sentence on the privacy page, whenever it next changes |

Carried from 30-SECURITY.md, in code this phase left alone: UF-4 (a far-off time zone can spell a day one off in the stored words, never move a charge) and UF-5 (a page made in the last minutes of the 60 days can be paid at half price for 31 minutes).

## Carried notes

- **The gate's runs are older than the code.** 32-GATE.md's night run was on `6e8b929b`. Today's merge came after it. 32-11 asks for the runs on the very commit that is pushed.
- **The payment path's last reading is still to come.** Two changes came after both reviews: `610dd7db` (asking again after paying) and `f792cb35` (the price on the GOOD button). They were read here for safety and nothing was found. 32-11 gives them to the payment reviewer.
- **The founder's own steps are not evidence yet.** Production has none of the three migrations, and no live key exists. Those rows are closed because the order and the proof are on the page and in the code.

## Security audit trail

| Audit date | Rows | Closed | Open | Run by |
|---|---|---|---|---|
| 2026-12-31 | 59 (53 ids and 6 later changes) | 56 | 3, all waiting for sitting two | gsd-security-auditor (Opus), at `e6bf5367` |
| 2027-01-01 | the 3 that waited | 3 | 0 | the orchestrator, from the finished record |

## Sign-off

- [x] Every threat has a disposition
- [x] The accepted risk is in the log
- [x] The three waiting rows settled, and `threats_open` set to 0
- [ ] Production has migrations 0023, 0024 and 0025, read back (steps 7 to 9)
- [ ] `status: verified` set in the frontmatter

## The count

| Severity | Closed | Open | Total |
|---|---|---|---|
| high | 34 | 0 | 34 |
| medium | 19 | 0 | 19 |
| low | 6 | 0 | 6 |
| **All** | **59** | **0** | **59** |

**Verdict: no safeguard is missing from the code, and no row is open.** The production migrations are still to come, on the go-live page.
