# Requirements: Shaper Assistant — v1.8 Turn on Pro

**Defined:** 2026-12-20
**Core Value:** The rail-band and fin-placement calculators produce numbers a shaper trusts enough to cut foam to — everything else supports that.
**The rule for this milestone:** planning is free; cutting and selling are paid (research/SUMMARY.md).

Decided by the founder on 2026-12-20 after the research: Stripe directly, with Stripe Managed Payments as the legal
seller handling sales tax and VAT (he sells from California; SB 122 taxes SaaS there from 2027-01-01); the research's
free tier; $6/mo · $48/yr and $15/mo · $120/yr; boards 3 / 25 / 100; founders get 1 free month (3 until his ruling of 2026-12-27), then half price;
hand-marked Pro accounts treated as founders (and, his ruling of 2026-12-29, exactly like every other: their free EPIC ends on launch day; only his own account keeps it); `.brd` export and Open as a Board move to the low tier, announced (his ruling of 2026-12-21; first the high tier);
photo tracing from the low tier; refunds within 14 days of a shaper's first payment, once per shaper. No lawyer on
retainer — the terms lean on simple, generous rules and Stripe's own seller terms.

## v1.8 Requirements

### Tiers

- [x] **TIER-01**: Shaper Assistant offers three tiers: FAIR (the free one, its price shown as "Free"), GOOD ($6 a month) and EPIC ($15 a month), named by the founder from a mocked-up pricing page (sketch 029, 2026-12-25)
- [x] **TIER-02**: A free shaper uses every design screen at no cost — TEMPLATE (with WINGS), ROCKER, BOTTOM, RAILS with its Advanced menus, VOLUME, FINS with every fin model, SUMMARY, the 3D view and every GUIDE
- [x] **TIER-03**: A free shaper prints the Overview Sheet and the whole order form, its Bottom Contours and Rail Band Instructions pages included; every order form, on every tier, reads "Made with www.ShaperAssistant.com" at its foot (the founder, 2026-12-26). Printing needs a free account; a visitor without one still sees every preview (the founder, 2026-12-25)
- [x] **TIER-04**: A low-tier shaper also prints the Full Sized Template, the Paper Saver and RAILS' full-size rail, traces a template over a photo, and gets Export `.brd` File and Open as a Board from a `.brd`
- [x] **TIER-05**: A high-tier shaper also gets the One Long Sheet, the STEP file, the 3D `.dxf`, and their own branding on the order form, the 3D bay's walls and beside their boards in the Shop
- [x] **TIER-06**: Every shaper, on any tier, can still save and open the app's own board file, see a `.brd` file's preview, and delete their account
- [x] **TIER-07**: One tier table decides every lock, every limit and the pricing page, so moving a feature between tiers is a one-line change

### Saved boards

- [x] **LIMIT-01**: A free shaper saves up to 3 boards, all public in the Shop; a low-tier shaper up to 25, of which up to 5 private; a high-tier shaper up to 100, private by default
- [x] **LIMIT-02**: A shaper at their limit is told plainly why a new board won't save and how to make room (upgrade, or delete a board); the limit is checked on the server on every path that creates a board (save, duplicate, Open as a Copy, Import my designs, Open as a Board)
- [x] **LIMIT-03**: Dropping a tier or cancelling never deletes, hides or publishes a board — boards over the new limit stay openable and editable, private boards stay private, and only new boards are blocked

### Locks on the server

- [x] **SRV-01**: The One Long Sheet, STEP, 3D `.dxf` and `.brd` export are built on the server and handed only to a shaper whose tier includes them, and the download still starts from the tap in Safari, on an iPhone and in the Home Screen app
- [x] **SRV-02**: Every server check reads one entitlements reader; the founder's hand-set `{"plan":"pro"}` mark is retired so it is no longer a way around billing
- [x] **SRV-03**: The locks that can only live in the page (full-size printing, photo tracing, opening a `.brd` as a board) are listed in one place, each tested, and none of them ever strips a value from a saved board

### Paying

- [x] **BILL-01**: Anyone can open a pricing page comparing the three tiers, monthly and yearly — $6 a month or $48 a year, and $15 a month or $120 a year — with tax added at checkout where it applies
- [x] **BILL-02**: A signed-in shaper subscribes monthly or yearly through Stripe's hosted checkout, with Stripe Managed Payments as the seller collecting and filing sales tax and VAT
- [x] **BILL-03**: Paying unlocks the tier within seconds on every device the shaper is signed in on, without signing out and back in
- [x] **BILL-04**: A shaper upgrades from GOOD to EPIC, updates their card and cancels online in the app, without contacting anyone. *(Moving down, and switching between monthly and yearly, wait for AFTER-02; until then a shaper cancels and buys again.)*
- [x] **BILL-05**: Cancelling keeps the tier to the end of the paid period, then the account drops to Free under LIMIT-03
- [x] **BILL-06**: A shaper is emailed a receipt for every charge and a notice when a card fails; a failed card keeps the tier for a grace window before the account drops to Free. *(The reminder before a yearly renewal is AFTER-03.)*
- [x] **BILL-07**: Every locked control says which tier unlocks it and leads to the pricing page
- [x] **BILL-08**: The app shows the renewal terms with one tick box just before Stripe's checkout and keeps a record of the shaper's consent, including the immediate-access agreement EU and UK buyers give
- [x] **BILL-09**: A shaper who asks within 14 days of their first payment is refunded in full, once per shaper; renewals are not refunded; anyone can cancel any time. *(At launch they ask by email and the founder refunds them in Stripe's dashboard; the app must still notice a refund and drop the account to Free.)*

### Free accounts and trials

Added by the founder on 2026-12-21, from the "Free accounts and discount codes" to-do (discount codes stay a to-do).

- [x] **GRANT-03**: An early user in their free month sees that they have the GOOD plan and the day it ends

### Founders

- [x] **FOUND-01**: Every account made before launch day is recorded as an early user automatically. Accounts once marked Pro by hand get the same deal as everybody else, and their hand-given EPIC ends at launch; the site owner's own plan is untouched. *(Reworded to the founder's rulings of 2026-12-29 and 30. The real run is Phase 32's.)*
- [x] **FOUND-02**: An early user gets 1 month of the GOOD plan free with no card needed, then can start it at half price ($3 a month or $24 a year) until 60 days after launch. Bought in the free month, it is first charged when the month ends
- [x] **FOUND-03**: Within 60 days of launch an early user can take the EPIC plan at half price instead ($7.50 a month or $60 a year). It is paid, and opens, the day it is bought
- [x] **FOUND-04**: An early user keeps the half price as long as their plan never lapses; a plan that lapses inside the 60 days can be started again at half price. *(The 30 days to come back at that price are AFTER-06.)*
- [x] **FOUND-05**: An early user keeps every board saved before launch, even beyond their plan's limit

### Terms and privacy

- [x] **LEGAL-01**: The terms say that prices and which features sit in which tier may change; a change reaches a paying shaper only at their next renewal, with at least 30 days' emailed notice and the right to cancel
- [x] **LEGAL-02**: The terms and privacy pages say that Stripe charges and collects every payment for us and set out renewal, cancelling and the refund rule; the `[PAYMENT PROVIDER]` placeholder is gone
- [x] **LEGAL-03**: A plain-English billing FAQ answers what each tier includes, what happens to boards on a downgrade, refunds and the early users' price

### Go-live

- [ ] **LAUNCH-01**: Before any real card, the whole path runs with Stripe's test money: buy, unlock, cancel, re-lock, a declined renewal, a card needing the bank's extra check, a refund, an early user's expired card, and deleting an account with a live plan
- [ ] **LAUNCH-02**: The site is on Vercel's paid plan before the first real charge, and test keys and live keys can never be mixed up
- [ ] **LAUNCH-03**: Shapers are told what is changing — the plans, the early users' deal and `.brd` moving to the GOOD plan — before launch day. *(Ticked when the pages are up: 32-GO-LIVE step 16.)*

## Just after launch

The founder chose a shorter road to charging on 2026-12-27 ("Shorter plan and 1 month free"). These were in v1.8 and are
put off, not dropped. Each has the latest moment it can wait to.

- **AFTER-01**: (was GRANT-01) The founder gives any shaper the low or the high tier for free, until a date or for good, and takes it back, from inside the app
- **AFTER-02**: (was part of BILL-04) A shaper moves down a tier, or switches between monthly and yearly, without cancelling. Stripe's own page undercharged for this in the sandbox (to-do 2026-12-21), so its page must not offer it until this is built
- **AFTER-03**: (was part of BILL-06) An emailed reminder before a yearly renewal. **Must be live before the first yearly plan renews, a year after launch**. Stripe says it always sends one itself before the 12-month mark (24-STRIPE-ANSWERS.md, question 4), so this may need confirming, not building
- **AFTER-04**: (was part of BILL-09) A refund inside the 14 days without the founder doing it by hand
- **AFTER-05**: (was GRANT-02) A free trial of a paid tier with no card
- **AFTER-06**: (was part of FOUND-04) 30 days for a lapsed founder to come back at the founders' price. **Wanted before the first founder can lapse, about two months after launch**
- **AFTER-07**: (was FOUND-06) A Founder mark on a founder's boards in the Shop

## Future Requirements

### Later milestones

- **WHITE-01**: A white-label copy of the app for a surf shop — their blank models imported, their logo and colours (setup fee plus a monthly price, to test with a real shop)
- **RACK-01**: More than 100 boards per account, once the home page no longer loads every saved board at once
- **ORDER-01**: A high-tier "your order link" a shaper sends customers — the stepping stone to white-label

## Out of Scope

| Feature | Reason |
|---------|--------|
| Clerk Billing | Still beta: no tax, US dollars only, no extra card check for UK/EU banks, founders' prices only by hand — the founder chose Stripe directly (2026-12-20) |
| A time-limited free trial | A season-to-season audience and the Shop's public boards suit a free tier with no time limit |
| One-time purchase, lifetime deal, day pass, donations | A monthly plan cancellable any time, every board kept, already serves the one-board-a-year shaper; lifetime deals bring support forever and no upgrades |
| Locking design screens (BOTTOM, Advanced menus, fin models) | Planning is free; locking them would break Shop copies and fitted `.brd` boards and could only be a lock in the page |
| Deleting, hiding or publishing boards on a downgrade | Withholding a shaper's own work drives the worst backlash in design software |
| Unlimited boards | The home page loads every saved board at once; 100 is the ceiling until that is reworked (RACK-01) |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| TIER-01 | Phase 27 | Complete |
| TIER-02 | Phase 27 | Complete |
| TIER-03 | Phase 27 | Complete |
| TIER-04 | Phase 27 | Complete |
| TIER-05 | Phase 27 | Complete |
| TIER-06 | Phase 27 | Complete |
| TIER-07 | Phase 25 | Complete |
| LIMIT-01 | Phase 28 | Complete |
| LIMIT-02 | Phase 28 | Complete |
| LIMIT-03 | Phase 28 | Complete |
| SRV-01 | Phase 26 | Complete |
| SRV-02 | Phase 25 | Complete |
| SRV-03 | Phase 27 | Complete |
| BILL-01 | Phase 27 | Complete |
| BILL-02 | Phase 29 | Complete |
| BILL-03 | Phase 29 | Complete |
| BILL-04 | Phase 29 | Complete |
| BILL-05 | Phase 29 | Complete |
| BILL-06 | Phase 29 | Complete |
| BILL-07 | Phase 27 | Complete |
| BILL-08 | Phase 29 | Complete |
| BILL-09 | Phase 29 | Complete |
| GRANT-03 | Phase 30 | Complete |
| FOUND-01 | Phase 30 | Complete |
| FOUND-02 | Phase 30 | Complete |
| FOUND-03 | Phase 30 | Complete |
| FOUND-04 | Phase 30 | Complete |
| FOUND-05 | Phase 30 | Complete |
| LEGAL-01 | Phase 31 | Complete |
| LEGAL-02 | Phase 31 | Complete |
| LEGAL-03 | Phase 31 | Complete |
| LAUNCH-01 | Phase 32 | Pending |
| LAUNCH-02 | Phase 32 | Pending |
| LAUNCH-03 | Phase 31 | Pending |

Phase 24 (Stripe Confirmed and Set Up in Test Mode) carries no requirement of its own: it is the groundwork Phases 29
and 30 stand on — whether Stripe Managed Payments will sell for the founder, how a founder's price lives in Stripe, and
every price in Stripe's test mode.

**Coverage:**

- v1.8 requirements: 34 total (GRANT-01, GRANT-02 and FOUND-06 put off until after launch, 2026-12-27)
- Mapped to phases: 34
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-20*
*Last updated: 2026-12-27 — the shorter road to charging and the 1 free month (the founder); 2026-12-25 — Phase 27's rulings on what Free prints (TIER-03, TIER-04); 2026-12-21 — `.brd` export and Open as a Board moved from the high tier to the low tier (the founder)*
