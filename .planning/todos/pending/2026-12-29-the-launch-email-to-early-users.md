---
created: 2026-12-29T17:00:00.000Z
title: The launch email to everyone who already has an account
area: billing
severity: major
phase: 31 (words, the page and the test send), 32 (the founder sends it)
requirement: LAUNCH-03
files:
  - lib/contact/plan-notice.ts
  - components/pricing/
---

## What the founder asked for (2026-12-29, his words)

"at go live, we also need to send everyone currently signed up a message that pricing will go into effect and that we're
providing them a free upgrade for being early users, and rewarding them by 1/2 price for as long as they stay signed up on a
paid tier. They can upgrade for 1/2 price too to the EPIC tier if they prefer. The email should send info about the 3 tiers
with the table, etc. Basically the pricing page."

## What it holds

- [ ] Pricing is starting, and the day.
- [ ] The thank-you for early users: the free month of GOOD with no card (FOUND-02), then half price for as long as they stay on
      a paid plan (FOUND-04): GOOD $3 a month or $24 a year.
- [ ] EPIC at half price instead: $7.50 a month or $60 a year (FOUND-03).
- [ ] The three plans side by side, FAIR, GOOD and EPIC, as on the pricing page. Built from the same tier table, so the email and
      the page can't disagree, and readable in Gmail and on a phone.
- [ ] What changes on FAIR, that every saved board is kept (FOUND-05), and that .brd export and Open as a Board need GOOD.
- [ ] One button to the pricing page.

## Drafted 2026-12-29, nothing sent

`.planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/launch-email/`: the full email (`launch-email.html` and
`.txt`), a plain notice with no offer (`notice-only.txt`), and what the rules ask (`rules.md`, research and not legal advice).
What it found that shapes the launch:

- **The terms promise 14 days' notice before a meaningful change to them** (`content/legal/terms.md`, section 13). So the new terms
  and the notice come first. The terms already say some features may need a paid plan and may change at any time (sections 3 and 8), so launch day itself may not need the 14 days; the changed terms do. Put to the founder 2026-12-29: about a week's notice, with the new terms reaching existing accounts 14 days after the notice and a buyer agreeing to them on buying. **He agreed the same day**; the payment window names the terms first (Phase 30, D-17).
- **The privacy page promises no marketing email unless a shaper opts in** (line 37), and nobody has been asked. The full email is
  partly an advert. So the plain notice goes out (his ruling, below).
- /pricing is "not found" until the switch is on, so a link to it is dead before launch day.
- **Overturned 2026-12-29 (the founder): the accounts he marked Pro by hand are early users like everyone else** ("Everybody who is signed up
  before launch gets the same deal"). They get the same notice. Their free EPIC ends on launch day.
- As a Resend broadcast all 260 can go at once on the free plan. Resend asks that people opted in, and for a valid address.

## To settle with him (Phase 30 and 31)

- Settled 2026-12-29 ("keep the 60 days, send it asap as i want go live asap"): EPIC at half price stays open to early users for
  60 days from launch, and the email names the day. The email goes out as soon as the launch day is certain, ahead of it.
- Settled 2026-12-29 ("launch day for everyone, same 60 days for GOOD"): the free month starts on launch day for everyone, and an
  early user can start GOOD or EPIC at half price until the same day, 60 days after launch. After that, full price. For Phase 30.
- **Settled 2026-12-29 ("plain notice, home address"): the plain notice goes to everyone, with his home address at its foot.** The
  offer is shown in the app and on /pricing. He types the address into the sending service himself; it is never kept in this
  repository or a chat. Every reader will see it, and it can't be taken back once sent.
- Roughly 260 accounts on 2026-12-29.

## To check before it is sent

- [ ] An email with an offer needs a postal address and a way to stop such emails in the US, and may need more for the UK and
      EU. Look the rules up; do not go by memory.
- [ ] Resend's daily limit on the free plan against the number of accounts.
- [ ] It goes to each shaper on their own, never with the others' addresses in it, once each, and a stopped run can carry on.
- [ ] He reads a test copy in his own inbox first (and sees that it isn't in spam). **He presses send. No agent does.**

## Beside it

- The agreement words now promise at least 30 days' notice of a price change (quick 261229-bwb). Nothing in the app sends one:
  the same way of writing to everyone serves for it.
