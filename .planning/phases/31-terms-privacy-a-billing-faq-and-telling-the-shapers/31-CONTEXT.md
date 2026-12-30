# Phase 31: Terms, Privacy, a Billing FAQ and Telling the Shapers - Context

**Gathered:** 2026-12-29, from the founder's own rulings that day and the evening before. Not a fresh discussion: he asked for speed
("send it asap as i want go live asap") and had already ruled on nearly all of it. Requirements: LEGAL-01, LEGAL-02, LEGAL-03, LAUNCH-03, and
ROADMAP's six points for this phase. Not here: switching plans on and live Stripe (Phase 32).

<domain>
## What this phase delivers

The words that must be true and public before anyone is charged, and the ways every shaper is told: the new terms and privacy pages, a short
billing FAQ, a view-only pricing page, a note on the site, and a thank-you email the founder sends himself. All of it can go live while plans are
still off (`SHAPER_TIERS_LIVE=interim`), about a week before launch day.
</domain>

<decisions>
## Decisions the founder made
- **D-01: Every sentence is "simple direct and short".** Plain English for shapers. FAIR, GOOD and EPIC always in caps, "plan" after the name.
  "Early user", never "founder". No sentence may read as a refund of more than was paid.
- **D-02: The terms and privacy drafts in `words/` are the starting text.** No lawyer reads them (his ruling). `words/CHANGES.md` says why each
  line changed. Stripe takes the payment as merchant of record; the plan comes from us.
- **D-03: The refund rule.** a full refund within 14 days of the first payment, once for each shaper. No refund after, except where the law gives one.
- **D-04: The email is a thank-you that feels like a reward,** `words/notice-draft.txt`, with half off in it, an unsubscribe link and a link to the
  pricing page's side-by-side table. It goes to everyone with an account, about 260. He presses send; no agent does. A test
  copy reaches him first.
- **D-05: The privacy page no longer promises "no marketing email unless you opt in".** He will want a newsletter. The new page and the note on the
  site are live at least a day before the email.
  - **D-05a, an orchestrator default of 2026-12-30 he can overturn** (the review's WR-04): the new privacy page is dated the day after it goes live,
    which is the first day the email may go. Today's page says a change is posted before it takes effect, so the note on the site is a day's notice.
    One short sentence on the page's dated line names the policy that applies until then. The command works the day out; nobody types it.
- **D-06: About a week between the notice and launch.** The new terms reach an existing account 14 days after the notice, or on buying if sooner.
  **Changed by him 2026-12-30: launch day is Monday, January 4, 2027,** so the notice is two or three days (32-CONTEXT D-01).
- **D-07: The pricing page opens to be read before launch,** so the email can link to it (ROADMAP point 5): plans, prices, board limits, the side-by-side
  table, the day plans start where the buying buttons will be, and the early user's offer. Nothing can be bought. One server setting holds the day; with
  none, the page stays "not found". On launch day it becomes the ordinary page by itself.
- **D-08: A plan bought in the free month is first charged the day the free month ends; EPIC opens right away, GOOD they already have**
  (30-CONTEXT D-24). Cancelled before that day, nothing is charged. A card that fails has 14 days. The terms and the FAQ must say this and not the old rule
  (paying ended the free month at once). Look for the old rule in every draft.
- **D-09: The address on the email is "Oceanside, CA 92054 USA" and nothing more** (2026-12-30: "we'll use just Oceanside, CA 92054 USA as the address
  on the email"). His street address and legal name are never asked for and never appear in the repository, a test, a picture, a log or a chat. US law
  asks for a street address, PO box or registered mailbox in an email with an offer (`launch-email/rules.md`); he is told so, and the step sheet leaves
  one place where a PO box can be added if he gets one. The payment windows show no name or address either (30-CONTEXT D-25).
- **D-13: Early users include everyone who signs up until launch day** (2026-12-29: "yes, early users include signups until launch day").
  The view-only pricing page says so in one line.

### Defaults he was not asked about
He sees them at his look and may overturn any.
- **D-10:** The FAQ is one short page of its own, linked from the pricing page, Your plan and the foot of the site beside Terms and Privacy. It is public
  whenever the view-only pricing page is.
- **D-11:** The dates come from one setting, the launch day. The last free day, the half-price day and the words that name them are worked out from it by the
  same rule the early-user record uses (`lib/entitlements`), never typed twice. The new-terms day is a dated line in the terms themselves.
- **D-12:** The note on the site is the strip and small window written in `words/notice-draft.txt`, put away once closed, gone by itself on launch day.
- **D-14:** The email is sent as a Resend broadcast from the founder's own Resend page. The app sends nothing. The phase leaves him the finished email, how
  to load the list, and a short sheet of steps. Whoever deleted an account is not on the list.
</decisions>

<order>
## The order on the days, for the plans to respect
1. The code of Phases 29 to 31 goes live with plans still off: new terms, new privacy page, the site note, the FAQ and the view-only pricing page.
2. At least a day later he sends the email.
3. About a week later, launch day (Phase 32).
</order>

<canonical_refs>
- `words/` (all five files), `launch-email/rules.md` (research, not legal advice; the other files there are superseded)
- `.planning/ROADMAP.md`, Phase 31; `.planning/REQUIREMENTS.md`, LEGAL-01 to 03 and LAUNCH-03
- `.planning/todos/pending/2026-12-29-the-launch-email-to-early-users.md`, `2026-12-29-a-newsletter-for-shapers.md`,
  `2026-12-28-what-the-paying-phase-leaves-for-go-live.md`, `2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`
- `30-CONTEXT.md` (D-01 to D-24), `30-WORDS.md`
</canonical_refs>
