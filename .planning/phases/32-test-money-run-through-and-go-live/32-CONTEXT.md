# Phase 32: Test Money Run-Through and Go-Live - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning

<domain>
The last phase of v1.8. The paying path is proven with Stripe's test money on a production build, the live Stripe account and the live site are set up, the
new pages go up, the email goes out, and plans are switched on for every shaper on **Monday, January 4, 2027**. LAUNCH-01 and LAUNCH-02.
</domain>

<decisions>
## Decisions the founder made
- **D-01: Launch day is Monday, January 4, 2027** (2026-12-30: "I'd prefer Jan 4th for launch day"). It replaces the suggested January 12, and 31-CONTEXT D-06's
  "about a week" between the notice and launch: the notice is now two or three days.
- **D-02: The new sentences, the payment windows, the pricing page and the pictures are approved** (2026-12-30: "all seemed good to me").
- **D-03: The connection file he wrote by hand is gone from the project folder** (2026-12-30). He writes a new one for the production steps.
- **D-04: He types every production command, sets every setting in Vercel, Stripe, Clerk and Resend, types every test card, presses send on the email and
  gives the word for the push.** No agent does any of these.
- **D-05: His own account holds EPIC for nothing and is never charged.** The first real purchase is made from a separate new account, then refunded in full.

### Defaults he was not asked about
- **D-06: The days, worked back from January 4.** Thursday Dec 31: both test-money sittings (the first can start at 12:40 PM Pacific) and the Phase 31 walk.
  Friday Jan 1: migrations 0023 and 0024, then the push with the new pages (the notice day). Monday Jan 4, between 4 in the morning
  and 4 in the afternoon Pacific: mark the early users, switch on, the real purchase and the refund. One day of slack: the pages on Jan 2 and the email on Jan 3
  still keep January 4. The new-terms day leaves room for that: January 17.
- **D-07: Nothing public names January 4 until the pages go up.** Until then a slip costs nothing. After the email it can't be moved quietly. So the pages go up
  only when the sittings, the built-site run and the reruns are clean.
- **D-08: Only what charging needs is built.** The two safeguards on the live catalogue run (WR-02, WR-03), IN-06 (a payment that names nobody we know tells the
  founder) and UF-10 (a wrong key must not empty a shaper's plan). IN-07, AFTER-01 to AFTER-07, the newsletter and the postal address stay after launch.
- **D-09: As few sittings for him as can be.** What Phase 29's sittings and Phase 30's two already prove is not walked again. What LAUNCH-01 still needs is folded
  into Phase 30's sittings, or into one more short one.
- **D-10: No launch email; the thank-you goes in the app (his word, 2026-12-30: "yes to both").** Resend's support answered the founder the
  same day: signing up without being asked about email isn't consent to a promotional email, an unsubscribe link doesn't change that, and nothing is approved
  in advance. Sending anyway could pause the account that also carries the Contact page. So after launch a signed-in early user sees the thank-you, their free
  month and their half-price day in the app, and the notice of the new terms stands there until those terms apply. The cost: a shaper who doesn't open the
  app before March 4 misses the half price. The email's builder and send sheet stay in the repo, unused.
- **D-11: From launch day, everybody signed in chooses a plan** (2026-12-30: "every user from that point forward needs to choose a plan. Good is free for
  people already subscribed, but they need to choose it, or upgrade to epic"). A window on the first signed-in visit once plans are on, asked once. It carries
  the thank-you of D-10. An early user: the GOOD plan free until their last free day with no card, or the EPIC plan. Everyone else: FAIR free, GOOD or EPIC.
  Orchestrator's defaults: the choice is recorded but decides nothing by itself, so an early user who never chooses still has the free month; a choice that
  can't be saved lets the shaper through; choosing a paid plan goes on to the payment window that is already built; the site owner and anyone who
  already has a paid plan are not asked.
- **D-12: The same window asks to email them** ("contacted by email, newsletter, or other marketing emails"). He asked for the box to be ticked already.
  **It starts unticked** (his word, 2026-12-30: "Unticked is fine"), because a ticked-already box isn't consent in the EU, the UK or Canada, where we sell, and
  Resend wants people who "clearly and specifically agreed". The yes is kept with its day and the words that were shown, it can be taken back in
  App Default Settings, and the privacy page says so.
- **D-13: Both sittings are Thursday, December 31, about 12:40 PM and 5:15 PM Pacific** (2026-12-30: "yes to both").
- **D-14: The EPIC plan is paid for when it is bought, in the free month too** (2026-12-30: "it opens right away at half price but requires a first payment to
  activate it. The plan start date is the date payment goes through"). This takes the place of the EPIC half of 30-CONTEXT D-24. EPIC opens when the first
  payment goes through, and its month or year counts from that day; a payment that fails opens nothing. The GOOD plan stays as D-24 has it: bought in the
  free month, it is first charged the day the free month ends. Someone who bought GOOD in the free month and then moves up pays for EPIC that day, and the
  GOOD plan ends with nothing charged for it. Every word that says otherwise changes: the windows, the pricing page, Your plan, the notes, the terms, the FAQ.
- **D-15: The site is already on Vercel's paid plan** (2026-12-30: "I'm already on Vercel Pro"). That half of LAUNCH-02 is met.
  **Corrected the same day:** sitting one can start at any time on Thursday. Only the END of the pretend free month can't come before 4 PM Pacific that day, so
  the agent types more minutes than 200 and it ends at 4:10 PM. Sitting two stays at about 5:15 PM.
- **D-16: Plans can start without the window** (2026-12-30: "1 yes"). If the choose-a-plan window isn't ready by Sunday noon, plans start on Monday without it and it follows a few days later.
- **D-17: He switches on at about 7 AM Pacific on Monday, January 4** (2026-12-30: "about 7am pacific").
</decisions>

<canonical_refs>
- `.planning/ROADMAP.md` Phase 32; `.planning/REQUIREMENTS.md` LAUNCH-01, LAUNCH-02
- `.planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md`
- `.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`
- `.planning/todos/pending/2026-12-30-what-the-words-phase-leaves-for-go-live.md`
- `.planning/todos/pending/2026-12-21-safeguards-before-the-live-stripe-catalogue-run.md`
- `.planning/todos/pending/2026-12-21-switch-off-the-hand-made-live-stripe-product-at-go-live.md`
- `.planning/todos/pending/2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md`
- `.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WALK.md`, `29-SANDBOX.md`, `29-REVIEW.md` (IN-06), `29-SECURITY.md` (UF-10)
- `.planning/phases/30-the-founders-reward/30-WALK.md`; Phase 31's `31-WALK.md` and `31-SEND-SHEET.md`
- `.planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md`
</canonical_refs>
