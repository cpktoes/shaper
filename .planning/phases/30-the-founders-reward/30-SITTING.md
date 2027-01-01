# The test-money sittings: the record

**App:** built from 6e8b929b with plans on, started December 30, 2026 at 11:13 PM Pacific, process 10453, at http://localhost:3000. It stays up until sitting two is over.

**Before he sat down**
- The practice copy: 19 of 19, 11 of 11, 5 of 5 (`plan_choices`) and 7 of 7 (`email_answers`) columns; 26 migrations recorded.
- The site owner's own plan before the walk: EPIC, no end date, on 2 accounts of the practice copy. The launch moment before the walk: December 29, 2026, 3:20 PM Pacific.
- The build named only this Mac's own practice settings. The home page, the pricing page and the design pages are made fresh on every visit.
- Step 1, his run: `catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode false on every object`. The check after it exits 0.

## Sitting one

- **Step 2:** he signed up all six with the test code, the first sign-ins on a built app on this Mac. Launch moved to now marked 6 accounts. Then `--free-month-ends-in 1007` at 11:22 PM on December 30. The free month's last whole day: Dec 30, 2026. It ends Thursday, December 31, 2026 at 4:09 PM Pacific time (2027-01-01T00:09:49.765Z)
- Finish buying by 2:04 PM on December 31. Come back at 5:15 PM.
- **Step 3, A bought the GOOD plan by the month, 11:26 PM.** Stripe's own words: `status: active`, `billing anchor: Dec 31, 2026, 4:09 PM, still ahead`, `last bill: none`, price `founders_low_month` 300 cents, managed payments on. The checkout says `no_payment_required`. No $0 bill marked paid, so C can move up. Both messages from Stripe were answered 200. Answer: go on.
- The reading script's `read` line stops before the customer's id when a checkout took no money. The ids were read from the sandbox's list of customers instead.
- **Step 4, D:** at 11:31 PM D opened the payment page for the GOOD plan by the year and didn't finish it. At 11:30 PM B had opened the same page, unfinished too. Nothing charged. Asked him to buy as D.
- **Step 5, E bought the GOOD plan by the month, 11:32 PM:** active, first payment December 31 at 4:09 PM, no bill.
- **Step 6, C, before the payment that goes through (11:38 PM):** one GOOD plan, `active`, no bill. Beside it no `incomplete` EPIC plan at all: Stripe calls it an `open` checkout for $7.50, `unpaid`, no subscription, with one payment `requires_action`, received 0.
- **Step 4, D bought the GOOD plan by the year, 11:39 PM:** `founders_low_year` 2400 cents, active, first payment December 31 at 4:09 PM, no bill. Its first page closed itself (`expired`). He said the step never told him to finish the purchase: it stopped at Stripe's page.
- **Step 6, C moved up to the EPIC plan, 11:42 PM:** `founders_high_month`, one bill of $7.50 `paid`, paid to January 30, 2027. The GOOD plan is `canceled`, never billed. The page he walked away from is `expired` and its payment `canceled`, received 0. No plan is `incomplete`. No messages out of the ordinary in what the app printed.
- He asked where the news and offers box was. It is in the choose-a-plan window, which is off in this app.
- **Step 7, F bought the GOOD plan by the month at 11:45 PM and cancelled it at 11:47 PM:** still `active`, `set to end: Dec 31, 2026, 4:09 PM`, no bill.
- **Step 8, B bought the EPIC plan by the year, 11:50 PM:** `founders_high_year`, one bill of $60.00 `paid`, after the bank's question.
- **Step 9, refunded in full, 11:52 PM:** the charge says `refunded: in full`, the plan is `canceled` at the same minute. The app printed `charge.refunded, the plan the charge paid for was ended and the customer's plan was read from Stripe again`. He reported nothing different on the screens.
- **Step 10, B bought the EPIC plan by the month with the disputed card, December 31, 12:01 AM:** $7.50 `succeeded`, `disputed: yes`, and the plan `canceled` the same minute. Stripe did send `charge.dispute.created`, and the app ended the plan on it.

### All six read back, December 31, 12:02 AM

| Account | What Stripe holds | As it should be |
|---|---|---|
| A | GOOD by the month, $3.00, active, first payment December 31 at 4:09 PM, no bill | yes |
| B | both EPIC plans `canceled`: $60.00 refunded in full, $7.50 disputed | yes |
| C | EPIC by the month, $7.50 paid once, to January 30, 2027; the GOOD plan `canceled`, never billed | yes |
| D | GOOD by the year, $24.00, active, first payment December 31 at 4:09 PM, no bill | yes |
| E | GOOD by the month, $3.00, active, on the card that will fail, no bill | yes |
| F | GOOD by the month, set to end December 31 at 4:09 PM, no bill | yes |

- Every message from Stripe was answered 200. Neither of the two lines that mean "stop" was printed.
- `stripe-catalog.ts --check` exits 0.
- **Sitting one: passed.** The app stays up for 4:09 PM.

## Sitting two

- **The first bills came late.** The free month ended at 4:09 PM. Stripe ended F's plan at 4:30 PM, opened A's $3.00 bill at 4:41 PM, and D's $24.00 and E's $3.00 at 4:46 PM. Its own times for taking the money were 5:41 and 5:46 PM. At 6:22 PM all three were still `draft`, never tried, with no error on any of them. So the wait on the walk sheet, one hour and five minutes, is too short.
- **Nobody is locked out in that wait.** At 6:22 PM the practice copy still held A and E on GOOD by the month and D on GOOD by the year, all `active`.
- **F ended at 4:30 PM and was never charged:** `canceled`, no bill.
- **Steps 12 and 13, B, C and F, done by 6:20 PM.** B and C read as they should. C's day is January 30, because C paid on December 30.
- **F's page reads "Your plan has ended.", without GOOD. The walk sheet was wrong, not the app.** F never paid, so the record holds no plan's name once the plan is over, and the app uses the sentence on 29-WORDS for a plan whose name is not known. The line under it, with the day for half price, was there.
- **The first payments, read December 31 at 7:58 PM.** All three came long after Stripe's own times for them, with nothing changed by anybody: A's 1 hour 41 minutes late, D's and E's 2 hours 10 minutes late. Stripe's status page, which the founder opened, showed no trouble. Why is not known.

| Account | What Stripe did | What the practice copy holds |
|---|---|---|
| A | took $3.00 at 7:21 PM, one bill, `paid` | GOOD by the month, active, to January 31, 2027 |
| D | took $24.00 at 7:56 PM, one bill, `paid` | GOOD by the year, active, to December 31, 2027 |
| E | tried $3.00 at 7:56 PM, `failed`, bill `open`; tries again January 3 | GOOD by the month, `past_due` since the bill was made at 4:46 PM, so to be fixed by January 14 |

- None was charged before 4:09 PM. Every message was answered 200.
- **Steps 14 to 17 wait for the founder at the Mac:** the app opens only there, and this evening they were away from it.
