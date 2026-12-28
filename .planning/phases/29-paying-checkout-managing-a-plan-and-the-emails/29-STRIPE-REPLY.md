# Stripe support's reply to the four questions, 2026-12-28

Pasted by the founder from Stripe's support chat. "Docs" is what Stripe's own pages said the same day.

| # | Question | Stripe's reply | Docs | Where it leaves us |
|---|---|---|---|---|
| 1 | Does Link's receipt carry the renewal terms and how to cancel? | Yes. "Receipts display the cancellation policy and subscription terms", and customers cancel at app.link.com. | Receipts always go out, with a PDF. Silent on what they say. | Probably enough for the "copy to keep" duty. Not proven until a real receipt is read. |
| 2 | The EU's online withdrawal function? | Can't confirm. Only "regional cooling off periods where required", in general terms. | The same sentence, nothing more. | Unanswered. |
| 3 | The UK's reminders and cooling-off from 1 January 2027? | Can't confirm, nor whether Link or the seller sends them. | Silent. | Unanswered. |
| 4 | Can UK and EU buyers be blocked at checkout? | Not on the restricted list. Stripe can block countries where Managed Payments doesn't cover tax, on request, or a custom Radar rule on `billing_address_country`. An EU-based business must mind the Geo-blocking Regulation. | Custom rules need Radar Plus (from $14 a month) or Pro, or pay as you go. Silent on whether a seller's own rules run on Managed Payments. | No free, confirmed way on Stripe's side. |

## What follows

- **OPEN-1:** the recommendation changes to no email from the app (D-08 stands). Read a real receipt before opening; build plan 29-10 only if the renewal terms, the cancellation policy or how to cancel is missing. A sandbox often sends no receipt, so this may wait for the first live purchase (Phase 32), before selling is opened to anybody else.
- **OPEN-2:** the recommendation to open without the UK and the EU is firmer: Stripe can't say who carries their duties.
- **How to keep them out, proposed:** the app itself, by the country the visitor is in (Vercel's `x-vercel-ip-country` header), checked on the server before a checkout is made. Free, and does not lean on Radar. A VPN or a trip abroad gets past it. A shaper there keeps FAIR, but once charging is on they meet the padlocks with no way to buy; the pricing page would say plans aren't sold there yet. Not planned: it waits for his answer.
