# Phase 30: The Early Users' Reward - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning
**Source:** the founder's rulings of 2026-12-20 to 2026-12-29 (REQUIREMENTS.md, 24-CONTEXT.md, his messages of 2026-12-29). No separate
discussion was held: he wants to charge as soon as it can be done right.

<domain>
## Phase Boundary

Everyone with an account before launch day is an early user (the code and these pages say "founding shaper" or "founders' price"; **the
screen says "early user"**, never "founder", which is also the site's owner). They get GOOD free for a month from launch day, with no
card, then half price for as long as their plan never lapses, and they keep every board. All of it is built behind the switch, with
Stripe's test money. Nothing goes live in this phase.

Requirements: FOUND-01 to FOUND-05 and GRANT-03. Not here: the notice email and the terms (Phase 31), the switch and live Stripe (Phase 32),
AFTER-06 (30 days to come back) and AFTER-07 (a mark on their boards).
</domain>

<decisions>
## Implementation Decisions

### Ruled by the founder
- **D-01: The free month starts on launch day for everyone** and ends on one date. (2026-12-29: "launch day for everyone")
- **D-02: GOOD or EPIC can be started at half price until 60 days after launch day,** one date for both. After it, an early user who has
  not started pays the normal price. (2026-12-29: "keep the 60 days", "same 60 days for GOOD"; this settles FOUND-03's and the
  roadmap's open question)
- **D-03: Half price is $3 a month or $24 a year for GOOD, $7.50 a month or $60 a year for EPIC,** as four prices of their own in Stripe,
  offered by the server alone and only to an early user. (24-CONTEXT D-08, D-09)
- **D-04: Half price lasts as long as the plan never lapses.** A failed card keeps it through the 14 days. (FOUND-04; "for as long as they
  stay signed up on a paid tier")
- **D-05: The free month is the app's own record, not a Stripe trial.** No checkout, no card, nothing to press. (24-CONTEXT D-10)
- **D-06: An early user can start paying before the free month ends.** (24-CONTEXT D-11, "Start paying now")
- **D-07: Every board saved before launch is kept, even past the plan's number.** Phase 28 built this for everybody; prove it holds here.
  (FOUND-05)
- **D-08: Overturned by the founder on 2026-12-29, and replaced by the last ruling in this list.** It read: the shapers he marked Pro by
  hand keep EPIC for nothing, with no end date (26-CONTEXT). What stands of it: they are early users too, like everyone signed up
  before launch. D-22 is the rule now.
- **D-09: He runs every step on production himself,** and the backfill reads its count back. No agent does.
- **D-17: Both windows before Stripe's page carry one more line, with a link, naming the Terms of Service by their date.** It reads "Our Terms
  of Service, dated [day], apply to your plan." For every buyer, not only early users, in the first plan's window and the move up's. It is
  part of the words that are stored and versioned. The day is read from the terms page itself (the Effective date line of
  `content/legal/terms.md`), never typed twice, and a test holds the two together. The link opens /terms in a new tab, so the window and a
  ticked box are not lost. Changing the terms' date then changes the words' version, on purpose. (2026-12-29: "yes to the first three";
  the notice to shapers waits for this line)
- **D-18: The words beside the box say that the plan renews.** For a first plan: "I agree that my plan renews until I cancel, and I ask for
  it to start now." For every buyer. The move-up window's box takes the matching sentence, proposed in plan 30-06 and his to mark up: "I
  agree that my EPIC plan renews until I cancel, and I ask for it to start now." (2026-12-29: "yes to the first three")
- **D-19 (overturned 2026-12-30, D-25): Both payment windows show every buyer the seller's legal name and full street address.** A line of its own above the box, no
  smaller than the price, with a line on how to get it by email (California's section 17538(d), as he read it; no lawyer). The name and
  the address come from two server settings he fills in himself: his home address at first and a private mailbox's later, so changing the
  settings must be all it takes, with no code change, no change to the words' version and nobody asked to agree again. That keeps the line
  outside the words that are stored and versioned. It is a home address, so: never in the repository, a test, a picture, a log or an
  error, and sent to a browser only for an open payment window, never in a public page's HTML or a file everyone downloads. With nothing
  set, a development copy says so and goes on working; a live site sells nothing until it is set. (2026-12-29: "home address at first.
  Need money then can add a mailbox and change the address later")
- **D-20: An early user whose plan ends inside the 60 days can start again at half price until the 60-day date.** A plan that has ended is
  a new purchase like any other, so after that date it is at the normal price, as D-02 says. (2026-12-29: "yes to half price restart")
- **D-21: His own account is never charged.** It holds EPIC with no end date as the site owner's grant (Phase 25). The marking script, the
  hand-marks script and the free month never touch or shorten that grant; no screen urges him to pay and the server sells that account
  nothing; and launch day's read-back shows his row is still EPIC with no end date. The real-money purchase on launch day is made from a
  separate new account at the normal price, and then refunded. (2026-12-29: "My own account should not be charged at all. i want to give
  myself a free slot")
- **D-22: Everyone signed up before launch gets the same deal, and the Pro tag he once set by hand counts for nothing from launch day.**
  This overturns D-08. On launch day the EPIC grants whose source is `hand-mark` end, in the same write that sets the launch moment, so
  nobody is ever left with neither, and those accounts are early users exactly like everyone else: GOOD free for the month, half price
  for 60 days, every board kept. Boards past GOOD's numbers stay theirs under Phase 28's rule; their logo, the long sheet and the other
  things only EPIC has need EPIC again. Until launch nothing changes for them. Only that source ends: never his own account's grant
  (D-21), never a paid plan, never a grant from anywhere else. The reader, `heldForGood` and the server's refusal to sell stay as built:
  they now protect his own account and any plan he gives away later. No screen, word, walk step or go-live check treats these accounts
  differently from any other early user. At launch, once the read-back shows no hand-mark grant left open, he clears the old tag in
  Clerk himself, by hand, on the dozen or so accounts that carry it, and never his own account's role; nothing depends on him having
  done it, because from launch day the hand-marks script gives no plan for a tag. A launch that moves takes the end of those grants
  with it, so the two are always one instant (the plan's choice, his to overturn). (2026-12-29: "Let's ignore the pro tag I gave people
  earlier, period. Everybody who is signed up before launch gets the same deal. They are all early users, period. I just gave a few.
  Some extra features to test out during the trial." and "In fact, at launch, we should just manually remove the pro tags.")
- **D-23: The payment windows say it in about half the words.**
  The founder, 2026-12-29, on seeing the first pictures: "i feel like those are really long. Can we shorten to about 1/2 that?" The price, how often
  it is charged, that it renews until cancelled, where to cancel, the refund, the Terms and the seller stay in the window. The rest is in the Terms.
  The words are in 30-10-PLAN.md. The seller's email sentence is shorter too: "Email support@shaperassistant.com for a copy of this and our refund policy."
  The same evening: no sentence may read as a refund of more than was paid, and every sentence a shaper reads is "simple direct and short". The delete-account
  box says only "Ask within 14 days of your first payment for a full refund." What the law adds is said in the Terms, not on the screens.
- **D-24: A plan bought during the free month starts, and is first charged, on the day the free month ends.** This overturns D-11.
  **Its EPIC half was overturned by the founder on 2026-12-30 (32-CONTEXT D-14): EPIC is paid for the day it is bought, and opens then. GOOD stays as below.**
  The founder, 2026-12-29: "these say "free month ends today" I want the paid subscription to start the day the free month ends, even if they
  pay for a plan early." The card is taken at the purchase and nothing is charged that day; nobody loses a free day. A GOOD plan
  bought early changes nothing until that day: the account is on free GOOD already. **EPIC opens right away** (the founder, 2026-12-29: "epic right
  away", told that someone could take the EPIC files and cancel without paying), and is still first charged on the day the free month ends.
  Two defaults put to him and confirmed the same evening ("both defaults are good"): a plan cancelled before that day keeps what it opened until that day and is never charged; a first charge that
  fails is treated like any failed card (D-04, the 14 days).
  Tried in Stripe's sandbox the same evening with Managed Payments on: `billing_cycle_anchor` at the free month's end with
  `proration_behavior: "none"` is accepted by the month and by the year, and even two hours ahead, and Stripe's page reads "$0.00 due today, Then
  $3.00 per month starting on January 18, 2027". `trial_end` is refused under 2 days ahead and its page reads "Try ... 19 days free", which would
  be untrue of EPIC. So the anchor is the way. Not yet seen: the plan's status and invoice before that day, which a finished test purchase shows.
- **D-25: The payment windows no longer show the seller's name and address.** This overturns D-19. The founder, 2026-12-30: "remove my name and
  address from the consent screens". The "Sold by" line goes, with the two seller settings and the rule that a site missing them sells nothing. The
  line "Email support@shaperassistant.com for a copy of this and our refund policy." stays (he named only the name and address). He is told that
  California's section 17538 asks online sellers for both before payment, and that the terms give his town and ZIP.

### Defaults he was not asked about
He is told of them, sees them at his look, and may overturn any.
- **D-10:** An early user on half-price GOOD who moves up inside the 60 days pays half price for EPIC; after the 60 days, moving up is at
  EPIC's normal price, and the window says so before they agree.
- **D-11:** Overturned by the founder on 2026-12-29; D-24 is the rule now. It read: paying during the free month starts the plan, and its charge, that
  day, and the rest of the free month is given up.
- **D-12:** The free month shows in Your plan ("free until" its day, and the half price with its own last day), on the pricing page, and as one
  dismissible strip in the last 7 days. After it ends, the pricing page and Your plan go on showing half price until the 60-day date. No email.
- **D-13:** The dates are worked out once from one launch moment, held in one place, and every screen reads them from there. Days are shown in the
  shaper's own time zone, as the renewal day already is.
- **D-14:** An account made after the launch moment is never an early user, and deleting an account and signing up again does not make one.
- **D-15:** The refund rule and the agreement window are the same for an early user, at the price they really pay.
- **D-16:** If prices rise later, what "half" means then is decided then, with 30 days' notice. No screen promises that a price never changes.

### Claude's Discretion
- How launch day is recorded (a setting, a row, or the backfill's own argument), so long as it is one moment, the founder sets it, and a wrong or
  missing value gives nobody anything by mistake and takes nothing away from a paying shaper.
- How "never lapsed" is worked out from what the account record already holds.

### Speed
Fewest plans that do it properly. Leave out nothing about money, security, tests or his look.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md`, FOUND-01 to FOUND-05, GRANT-03, AFTER-06, AFTER-07
- `.planning/ROADMAP.md`, Phase 30
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md`, section 9 (the recipe, "What Phase 30 must still decide") and section 11
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-CONTEXT.md`, D-08 to D-12, D-19
- `.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-CONTEXT.md`, `29-SANDBOX.md` (how Stripe's pages really behave: moving up
  through the confirm page, the card on the plan's own page), `29-REVIEW.md`, `29-SECURITY.md`
- `.planning/phases/25-one-tier-table-behind-every-check/25-CONTEXT.md` and `25-GO-LIVE-CHECKLIST.md` (the account record and the move script)
- To-dos: `2026-12-21-founders-portal-choices-after-day-60.md`, `2026-12-25-founders-price-list-follow-every-import.md`,
  `2026-12-28-what-the-paying-phase-leaves-for-go-live.md`, `2026-12-29-the-launch-email-to-early-users.md`
- `CLAUDE.md`, Database: additive changes migrate production first, and the founder runs it
</canonical_refs>

<code_context>
## Existing Code Insights

- `lib/billing/founders-guard.ts`: which price an early user is offered (`none`, `low-only`, `low-and-high`). Its `low-only` after day 60 predates
  D-02 and must change: after the 60 days a **new** start is at normal prices, while a plan already running at half price goes on.
- `lib/billing/portal-configs.ts`, `scripts/stripe-catalog.ts`: two portal setups for each price set. Since Phase 29 the app opens only the setups with
  plan changes off, and moving up goes through the app's own window and Stripe's confirm page (`lib/billing/move-up.ts`).
- `lib/billing/checkout.ts`, `billing-copy.ts` (`agreementWords`, the words' version), `app/actions/billing.ts`: buying. Today only normal prices.
- `lib/entitlements/reader.ts`: a grant with an end date already works (`grantTier`, `grantEndsAt`); a paid plan and a grant take the better.
- `account_entitlements` and `scripts/move-hand-marks.ts`: the record, and a script with `--check` to model the backfill on.
- `components/pricing/*`, `components/account/your-plan-page.tsx`, `components/design/card-failed-strip.tsx`: where the reward shows.
</code_context>

<deferred>
## Deferred Ideas

- AFTER-06, 30 days to come back at half price, wanted before the first early user can lapse. AFTER-07, a mark in the Shop.
- Discount codes (their own to-do).
</deferred>
