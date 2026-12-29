# Rules for the launch email

All sources read 2026-12-29. This is research, not legal advice. Where a point matters to you, a lawyer should confirm it.

## 1. The short answer

- The full email (`launch-email`) is part account notice, part advert. **Treat it as an advert.** Give it an unsubscribe link, a postal address and a line saying it is an advertisement. It has all three.
- **The biggest obstacle is our own Privacy Policy.** Section 3 says: "We won't send marketing email unless you opt in." I found no opt-in anywhere in the app's code or pages. Section 6 allows "account and legal notices" to everyone.
- **Resend's rules are stricter than US law.** They want recipients who "explicitly opted in", and a valid address in any bulk email.

## 2. Can it go out with no postal address?

**The full email: no.** US law requires a valid physical postal address in every commercial email ([15 USC 7704(a)(5)](https://www.law.cornell.edu/uscode/text/15/7704), [FTC guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business)). The FTC guide puts the penalty at up to $53,088 per email.

**A plain notice (`notice-only.txt`): probably, under US law.**

What supports it:
- A "transactional or relationship" message needs neither an address nor an unsubscribe link, only truthful sender details. One listed kind is notice of a change in the terms or features of an account ([15 USC 7702(17)](https://www.law.cornell.edu/uscode/text/15/7702)).
- The FTC accepts that emails from a free online service to its registered members can count ([2008 rule notice, 73 FR 29654, part d](https://www.ftc.gov/sites/default/files/documents/federal_register_notices/definitions-and-implementation-under-can-spam-act-16-cfr-part-316/080521canspamact.pdf)). It was discussing two neighbouring kinds of message there, not the "change in features" kind.
- A link to a commercial website doesn't by itself make an email commercial (15 USC 7702(2)(D)).

What makes it uncertain:
- The FTC says it reads these categories narrowly, and decides case by case.
- The link goes to a page that sells plans and holds an offer. I found no FTC ruling on that exact case.

**How a mixed email is judged** ([16 CFR 316.3](https://www.law.cornell.edu/cfr/text/16/316.3)): it is commercial if the subject line reads like an advert, OR if the account news isn't mainly at the start. The full email opens with account news under a neutral subject line, so it might pass. But a price table, a half-price deadline and a button are a lot of selling, so I would not rely on it.

**The practical block: neither of our mail services allows it.**
- Resend: "For any bulk sending, you are also required to: Include a valid address and company name in the email" ([policy](https://resend.com/legal/acceptable-use)). It doesn't say "postal", but that is the natural reading. Only Resend can confirm.
- Zoho Mail: bulk sending isn't permitted ([limits page](https://www.zoho.com/mail/help/adminconsole/rates-and-limits.html), read through a search summary).

**The honest way with no address is to not use email.** Put the notice on the site for signed-in shapers. Our Terms (section 13) allow "a notice in the Service or email". The cost: anyone who doesn't visit won't see it.

**Does Stripe being the seller change anything? No, as far as I can tell.** Stripe is the seller of record at checkout and emails receipts ([Stripe](https://docs.stripe.com/payments/managed-payments/how-it-works)). This email is from us, about our product, so we are the sender. Stripe's address can't stand in for ours.

### Addresses that count and aren't your home

[16 CFR 316.2(p)](https://www.law.cornell.edu/cfr/text/16/316.2) accepts exactly three: your current street address, a PO box accurately registered with USPS, or a private mailbox accurately registered with a commercial mail agency.

| Option | Rough cost | Notes |
|---|---|---|
| USPS PO box, smallest | $31 to $81 for 6 months at most offices; $80 to $170 at the "competitive" ones. 3 months: $21 to $98 | [USPS 2026 price file](https://www.usps.com/business/prices/2026/po-boxes.csv). Price depends on the office. Needs two forms of ID |
| Online private mailbox | from about $10 a month | [PostScan Mail](https://www.postscanmail.com/pricing.html). Needs USPS Form 1583, signed before the agent or a notary |
| The UPS Store mailbox | about $20 to $35 a month, small | Set by each store; from search summaries of [store pages](https://locations.theupsstore.com/ca/fresno/7726-n-1st-st/mailbox-services), some old. Ask the local store. Same Form 1583 |
| A business address | whatever you pay already | Only if it is truly your current street address |

USPS doesn't give a box holder's details to the general public; it can to government agencies, for court papers and under court order ([39 CFR 265.14](https://www.law.cornell.edu/cfr/text/39/265.14)).

**My pick: the smallest PO box.** It is the cheapest and clearly valid.

## 3. United States, the rest of the list

Certain, for a commercial email ([FTC guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business)):
- True From, Reply-To and subject line.
- Say it is an advertisement.
- A clear opt-out that works for at least 30 days, honoured within 10 business days (Resend's policy says 7 days).
- No prior consent needed under US law. Our Privacy Policy promises more than the law does.

## 4. United Kingdom

- Marketing email to individuals needs consent, or the existing-customer exception ([PECR reg. 22](https://www.legislation.gov.uk/uksi/2003/2426/regulation/22)). The exception needs all of: details collected in a sale or talks about one; similar products; a simple way to refuse **when the details were collected** and in every message.
- The sender must not be hidden, and there must be a valid address for opting out ([reg. 23](https://www.legislation.gov.uk/uksi/2003/2426/regulation/23)). It doesn't say a postal one.
- The regulator (ICO) says a service message with any promotion in it counts as marketing ([ICO](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/direct-marketing-guidance/identify-direct-marketing/)). I could only read ICO pages through search summaries; the site refused direct reading.
- **So the full email is marketing in the UK, and the exception looks weak for us:** I found no way to refuse at sign-up. Whether a free account counts as "talks about a sale" is also unsettled in what I read.

## 5. European Union

- Same shape: consent, or the existing-customer exception ([ePrivacy Directive, art. 13](https://www.legislation.gov.uk/eudr/2002/58/article/13)). Each country has its own version.
- The EU's top court ruled on 13 November 2025 (Inteligo Media, C-654/23) that opening a **free account** can count as a "sale", where paid content was also on offer. If the exception's conditions are met, no separate GDPR basis is needed ([judgment, Danish text](https://forbrugerombudsmanden.dk/media/v5aa0ljr/2025-sag-c-654-23-inteligo-media.pdf)).
- **Two doubts for us:** we sold nothing when these people signed up, and I found no way to refuse at sign-up.

## 6. Resend, for about 260 accounts

| How it's sent | Free plan | Paid |
|---|---|---|
| **Broadcast** (its mailing-list tool) | Up to 1,000 contacts, unlimited sends. **All 260 in one go, $0** | from $40 a month for 5,000 contacts; not needed |
| **Ordinary sends** (what the site uses now) | 100 a day, 3,000 a month. 260 takes 3 days at the very least | $20 a month: 50,000 emails, no daily limit |

- Ordinary sends share the 100 a day with the Contact form, new-account notes and plan notes. Past the limit Resend refuses an email and doesn't hold it for later, so a Contact message could be lost. Sending 70 a day leaves room and takes 4 days. The day resets at midnight UTC.
- Broadcasts count contacts, not emails, so they leave that allowance alone.
- Broadcasts handle unsubscribes themselves once `{{{RESEND_UNSUBSCRIBE_URL}}}` is in the email (it is), and skip anyone who has unsubscribed. With ordinary sends we would have to build that.
- Keep spam complaints under 0.08% and bounces under 4%. With 260 people, one complaint is 0.38%.
- Larger tiers: ordinary $35 (100,000 a month), $90 to $1,150 (100,000 to 2,500,000); broadcasts $80 (10,000 contacts) to $650 (150,000).

Sources: [pricing](https://resend.com/pricing), [limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [unsubscribes](https://resend.com/docs/knowledge-base/should-i-add-an-unsubscribe-link), [who is skipped](https://resend.com/docs/dashboard/segments/introduction).

## 7. What needs you

1. A postal address (a PO box is enough), or the on-site notice instead of an email.
2. The Privacy Policy's opt-in promise: the full email sits badly with it. Safest for that promise: send the plain notice to everyone, with the address, and put the offer on the pricing page and on the site.
3. Ask Resend whether a one-time account notice to all account holders meets its "explicitly opted in" rule, and what "valid address" means.
4. The Privacy Policy lists Resend as delivering email "to us". Update it before loading 260 addresses there.

Not looked into: Canada, Australia and other countries, which have their own email laws.
