# Project Research Summary

**Project:** Shaper Assistant — milestone v1.8 "Turn on Pro"
**Domain:** Paid tiers and billing for a shipped surfboard-design web app (Next.js 16, Clerk, Neon, Vercel)
**Researched:** 2026-12-20
**Confidence:** MEDIUM overall (vendor facts HIGH; prices, law and tax MEDIUM). Not legal or tax advice.

> Written by the orchestrator from the synthesizer's returned content (GSD #222 self-heal: the synthesizer's Write call
> was refused). Built on STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md and `pricing-tiers-2026-11-15.md`.

## Executive Summary

The rule that fits this audience is **planning is free; cutting and selling are paid**. Every design screen, the
calculators, GUIDE, the 3D view and the app's own board file stay free; what a shaper pays for is what they cut from and
sell with: full-size printing, the CAD files, branding, private boards and more saved boards.

The model is a **monthly subscription with a yearly plan about a third cheaper**, and a free tier with **no time limit**
(a trial suits buyers who decide in two weeks; these shapers come back once a season, and the Community Board Shop needs
free boards to stay public). No day pass, lifetime deal or donations at launch: a monthly plan cancellable any time, with
every board kept, already is the "one board a year" pass. Working prices: Free (3 boards), low tier $6/mo or $48/yr,
high tier $15/mo or $120/yr. Running costs are about $21–40 a month, so about 8 low-tier subscribers cover them.

The main risks are trust and law, not code: boards must never be deleted, hidden or auto-published on a downgrade; the
founders' reward is fragile unless the app keeps its own founder record; California taxes SaaS from 2027-01-01; the
current terms already promise 30 days' notice of price changes; and only some limits can be enforced on the server.

## The decision the founder must make first: the billing rail

| | Stripe directly | Clerk Billing |
|---|---|---|
| 3D Secure (UK/EU cards) | handled | fails those payments, renewals included |
| Tax | Stripe Tax (0.5%) or Managed Payments (+3.5%, merchant of record) | none |
| Currencies | many | USD only |
| Maturity | GA | still public beta in the SDK (`@experimental`) |
| Founders' price, free months | applied by our server through the API | dashboard only, by hand, one account at a time; a discount vanishes on a plan change |
| Fees | ~3.6% + 30¢ | ~3.6% + 30¢ (2.9% + 30¢ + 0.7%) |
| Build effort | about a day more (webhook sync) | less |
| Where the tier lives | our own DB table written by a Stripe webhook, plus a small `billing` mark in Clerk metadata so the no-network token read works | Clerk's `pla`/`fea` session claims merged with the hand mark |

The evidence leans **Stripe directly**; it is the founder's call, and it changes the build guide's "Clerk Billing +
Stripe". Either way billing gets its own webhook route, never the account-deletion one.

## Key Findings

### Recommended Stack

Add only the `stripe` SDK (^23.4.0, API version pinned), hosted Checkout in subscription mode, the Customer Portal, one
signed webhook route and an event-id table. Keep Clerk (7.8.2) for login. Upgrade Vercel to Pro ($20/mo) before live
keys. Neon Free (now 1 GB) carries test mode; Launch is pay-as-you-go.

**Do not add:** Clerk Billing (if Stripe is chosen), Payment Links, Paddle, Polar. Lemon Squeezy shuts down 2027-03-31.

### Expected Features (working tier table — every line a founder decision)

> **Superseded 2026-12-21:** the founder moved `.brd` export and Open as a Board to the **low** tier
> and raised the prices to $8/$64 and $19/$150 (founders $4/$32 and $9.50/$75). REQUIREMENTS.md rules.

| | Free $0 | Low tier ("Garage") $6/mo · $48/yr | High tier ("Shaping Room") $15/mo · $120/yr |
|---|---|---|---|
| Design screens, calculators, GUIDE, 3D view, BOTTOM, Advanced menus, all fin models | ✓ | ✓ | ✓ |
| Saved boards | 3, all public | 25, 5 private | unlimited (fair-use 1,000; practical ceiling ~100 until the rack is lightened), private by default |
| Overview Sheet | ✓ | ✓ | ✓ |
| Order form | ✓ with a small "Designed with Shaper Assistant" line | ✓ without the line | ✓ with own logo and contact |
| Full Sized Template, Paper Saver, rail and bottom printouts | — | ✓ | ✓ |
| Photo tracing | — | ✓ | ✓ |
| Long sheet, STEP, 3D .dxf, `.brd` export, `.brd` Open as a Board | — | — | ✓ |
| Branding (order form, 3D bay walls, Shop logo) | — | — | ✓ |
| The app's own board file, account deletion | always | always | always |

Market check (seller pages read 2026-12-20): the low tier sits beside Shape3D Design (€5/mo); the high tier is about a
third of AkuShaper Heavyweight ($49.50/mo) or Shape3D's 3D-export tier; competitors give ~17–19% off yearly. Avoid
names in use: Backyarder, Up and Comer, Heavyweight (AkuShaper), Lite, Design (Shape3D), anything with Quiver, Shaping
Bay. Five more name pairs are in FEATURES.md.

**Founders' reward (proposal):** automatic for every account created before go-live: 6 free months of the low tier,
then the low tier at half price; within 60 days they may switch to the high tier at half price ($7.50/mo or $60/yr);
the half price lasts while they stay subscribed, with a 30-day return window after a cancel or an expired card; every
board kept; a Founder mark in the Shop. Hand-marked Pro accounts move to the high tier free for 12 months.

**White-label for shops:** a later milestone. Shape3D Board Builder is the only near precedent ("contact us"); setup fee
+ $99–199/mo is a guess to test with a shop. A high-tier "your order link" is the stepping stone.

### Architecture Approach

- **Which gates can be real.** Server gates: saved-board count, private-board count, branding, Shop logo, STEP, 3D .dxf,
  long sheet, `.brd` export. Browser-only locks (the calculators and PDF builders already ship in the page): Advanced
  menus, BOTTOM, fin models, full-size template and order-form PDFs, `.brd` import, photo tracing. Locks never strip
  stored values. Requirements must not promise "every limit on the server".
- One pure `lib/entitlements/` reader replaces `isPremiumClaims` (kept as a shim for one phase).
- New additive `account_entitlements` table (migration 0021, production first, founder-run), in the account-deletion batch.
- Limits checked at insert only (`saveModel` first save, `duplicateModel`, `importMyDesigns`) with one conditional
  INSERT; a downgrade touches no board (keep everything, block only new ones).
- Pro files move to `/api/pro-files/[kind]`, answering a native form POST so Safari counts the tap, streamed past
  Vercel's 4.5 MB response cap. Needs a jsPDF-in-server-bundle spike and a real-iPhone check.
- Founders found by a cutoff timestamp, a webhook branch for sign-ups, and a founder-run backfill script with `--check`.
- A board is ~8–12 KB stored; disk is not the limit — the home page ships every snapshot on each load, so ~100 boards
  per account is the current ceiling.

### Critical Pitfalls

1. **Rail gaps** — Clerk Billing: no 3D Secure, no tax, USD only, beta. Decide the rail first.
2. **California SaaS sales tax from 2027-01-01** (SB 122, signed 2026-06-29; confirmed by the orchestrator in PwC,
   Holland & Knight and RSM alerts). Applies if the founder sells from California — **ASSUMED, UNCONFIRMED**. Needs a
   rail that adds tax, CDTFA registration, a CPA.
3. **"Prices may change at any time"** — terms §8 already promises 30 days' notice and §5 that boards stay; an
   unlimited clause is weak against paying subscribers. Change prospectively at next renewal with emailed notice.
4. **Entitlement drift** — answer webhooks with an error after signature checks so the sender retries; record event
   ids; revoke on `ended`, not `canceled`; run a reconcile script; every hand `plan:"pro"` mark is a free backdoor until
   retired.
5. **Founders' price dies at the first expired card** unless the app keeps its own founder record and a written grace
   rule (30 days). Promise "equivalent or better" if the rail changes.
6. **Data hostage** — never delete, hide or auto-publish boards on a downgrade.
7. **Pro files are client-only today** — fix before charging.
8. **Auto-renewal law** — disclosures beside the button, a consent record, an annual-renewal reminder, in-app cancel, a
   refund rule, the EU withdrawal button. Click-to-Cancel was vacated (2025-07-08); state laws still apply.
9. **Operations** — Vercel Hobby cannot carry a site that takes payment; previews read the production database, so keep
   live keys out of them; `privacy.md` still has a literal `[PAYMENT PROVIDER]` placeholder.

## Implications for Roadmap

Phases numbered from 24.

### Phase 24: Rail decision and compliance groundwork
Spike, no UI: 3D Secure test card, a CPA call, Clerk answers if Clerk stays in play. **Needs research.**

### Phase 25: Entitlements foundation (no money yet)
Reader, shim, callers moved, stand-in tier, migration 0021. Standard patterns.

### Phase 26: Server-built Pro files
**Needs research:** jsPDF in Next's server bundle; Safari form-POST download on a real iPhone and the Home Screen app.

### Phase 27: Board limits and downgrade behaviour
Keep everything, block only new boards; measure the home page at 50 and 100 boards.

### Phase 28: Browser locks for the gated controls
Plus a source-contract list of every browser-only gate. Can overlap 27.

### Phase 29: Billing
Pricing page generated from the one tier table, checkout, manage and cancel, webhook, consent record, reminder and
failed-card emails. **Needs research.**

### Phase 30: Founders' reward and hand-marked accounts
**Needs research:** how a locked founders' price is expressed on the chosen rail.

### Phase 31: Terms, privacy, billing FAQ
Needs a human lawyer's read.

### Phase 32: Test-money run-through and go-live
Buy, unlock, cancel, re-lock, declined renewal, 3D Secure card, refund, expired founder card, deleted account with an
active plan; Vercel Pro; live-key smoke test with the founder's own card; full browser suite and code review first.

### Phase Ordering Rationale
Nothing can be charged for until entitlements exist and the Pro files can't be reached free; limits and locks before
checkout; founders after billing (they need the rail's price objects); law and the test-money run last, before go-live.
If "a lot of boards" must exceed ~100, insert a rack-summary phase between 27 and 29.

### Research Flags
Phases 24, 26, 29, 30 need research during planning; 25, 27, 28 follow standard patterns; 31 needs a lawyer.

## Open Questions for the Founder
1. Stripe directly or Clerk Billing?
2. Do you sell from California (ASSUMED)? If yes: tax handled for you (Managed Payments, +3.5%) or register yourself?
3. Which countries at launch?
4. Prices and yearly discount: $6/$48 and $15/$120; or $5/$45 and $12/$108; or "two months free" at $60/$150.
5. Tier names.
6. Order form printing: free with an app line (research) or paid with only the Overview Sheet free (his draft)?
7. BOTTOM, Advanced menus, fin models: free (research) or gated (his draft)?
8. Photo tracing: low tier or free?
9. `.brd` export and import: free today; research puts them in the high tier — announce before launch.
10. Board caps (3 / 25 / unlimited; private 0 / 5 / all); is ~100 acceptable for "unlimited"?
11. Founders' reward shape (above).
12. Lapse grace (30 days); hand-marked Pro accounts (12 months free on the high tier, then the founders' price).
13. Price-change wording: prospective, at next renewal, 30 days' emailed notice.
14. A 14-day refund rule for everyone?

## Confidence Assessment

| Area | Confidence | Notes |
|---|---|---|
| Stack | HIGH | vendor facts; combined fee totals MEDIUM |
| Features | MEDIUM | a few competitor prices UNVERIFIED |
| Architecture | HIGH | repo facts; Clerk specifics and capacity MEDIUM |
| Pitfalls | MEDIUM | not legal or tax advice |

**Overall confidence:** MEDIUM

### Gaps to Address
- The rail decision and the founder's California status; the tax route, and whether Managed Payments approves a US
  sole proprietor.
- How a locked founders' price is expressed on each rail.
- Real-device checks: Safari downloads; jsPDF in the server bundle.
- Home-page cost at 50 and 100 boards.
- Whether UK and EU subscription rules reach an overseas seller.
- The 0.5 GB Neon free figure in the 2026-11-15 note is stale (1 GB now).

## Sources

### Primary (HIGH confidence)
- Stripe, Clerk, Vercel and Neon official docs and pricing pages, read 2026-12-20 (cited line by line in STACK.md)
- The repo itself (file:line citations in ARCHITECTURE.md)

### Secondary (MEDIUM confidence)
- Law-firm and Big Four alerts on California SB 122 (PwC, Holland & Knight, RSM, KPMG); CDTFA pages (PITFALLS.md)
- Seller pages for Shape3D and AkuShaper, read 2026-12-20 (FEATURES.md)
- `pricing-tiers-2026-11-15.md` (prior research)

### Tertiary (LOW confidence)
- Single-vendor guides on EU VAT thresholds for non-EU sellers; Board Designer and Quiver prices (UNVERIFIED)

---
*Research completed: 2026-12-20*
*Ready for roadmap: yes, after the founder's decisions above*
