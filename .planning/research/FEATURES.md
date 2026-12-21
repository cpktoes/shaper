# Feature Research — v1.8 Turn on Pro: pricing model, tiers and offers

**Domain:** Paid plans for a web surfboard-design tool whose users are hobby shapers, professional shapers and surfers
briefing a shaper
**Researched:** 2026-12-20 (builds on `pricing-tiers-2026-11-15.md`; every competitor price re-read on the seller's own
page today unless marked UNVERIFIED)
**Confidence:** MEDIUM overall. Competitor prices and card fees: read on the sellers' own pages today (the research seam
grades every web source LOW, so treat them as "correct on 2026-12-20", not permanent). Behaviour claims (trials, churn,
founders' deals): vendor reports and blogs, LOW to MEDIUM. Tier contents and prices: a recommendation, not a measured
fact. Billing technology is out of scope here (the stack researcher covers it); where a recommendation leans on it, it
says so.

---

## The recommendation in one screen

**Model:** a monthly subscription with a yearly plan at **about a third off**, a free tier with **no time limit**, and
**no separate pass, no lifetime deal, no donations**. The monthly plan, cancellable in two taps with every board kept,
*is* the "one board a year" pass — say so on the pricing page.

**Rule for what's paid:** *planning is free, cutting and selling are paid.* Every design screen and calculator stays free
(that's what earns a shaper's trust, and it keeps the Shop and the surfer-briefs-a-shaper story working). What's paid is
what you need to **cut foam** (full-size printouts, tracing a photo) and what a **business** needs (privacy at volume,
your own brand, CAD and board files).

| | **Free** | **Garage** (low volume) | **Shaping Room** (high volume) |
|---|---|---|---|
| Price | $0 | **$6 a month or $48 a year** | **$15 a month or $120 a year** |
| Who it's for | Surfers planning a board to show a shaper; anyone trying it | The backyard shaper making a board or a few a year | Shapers who build for customers, and shops |

(Names are working picks; five more sets are in section 5.)

---

> **Corrections, 2026-12-21** (both seller pages re-read; these win over the text below):
> - Shape3D's free **Lite** opens `.s3dx`, `.s3d`, `.brd`, `.srf`, `.kms` and `.pbd` files and sends boards to 450+ cutting
>   centres. Import is not only the €34/mo option. AkuShaper Backyarder ($12.95) exports Shape3D's format and gets boards
>   cut at a local factory.
> - Shape3D places fin plugs in **Design** (€5), not Design Pro (€18). Design Pro is for asymmetric designs, fins themselves
>   and foils.
> - On this, the founder moved `.brd` export and Open as a Board to the **low** tier (REQUIREMENTS.md TIER-04).

## 1. Which model

| Model | Fit for Shaper Assistant | Verdict |
|---|---|---|
| **Subscription, monthly + discounted yearly** | Matches every competitor (AkuShaper and Shape3D both sell monthly and yearly). Pays the running costs every month. Clerk Billing does monthly and yearly. | **Recommended** |
| One-time fee (buy it once) | Shape3D sells a perpetual Design licence at €170 (~$182) beside its subscriptions. But a web app has a monthly hosting bill forever; a one-time buyer is a cost forever. Clerk Billing cannot take one-time payments (prior research). | Not recommended |
| Lifetime deal | Quick cash, then buyers who never pay again and expect support for life (indie reports, prior research). | Avoid |
| Donations / tip jar | The founder already doubts it; nothing in this trade is funded that way except BoardCAD (free, open source, dormant feel) and iShaper (dormant since 2019). | Avoid as the model; a "Founder" badge does the goodwill job instead |
| Day / 30-day / season pass | Real precedent: Slopes sells day passes beside its yearly plan (passes never expire while unused). But it needs one-time payments (not in Clerk Billing), a second price list, and expiry logic. A cancel-any-time monthly plan does the same job for this audience at no extra build. | Not at launch. Revisit only if many people subscribe for exactly one month and leave. |
| Pay per print / per export (credits) | Shape3D does it: 1 credit (€0.80, ~$0.86) per full-scale print, 10 credits (€8, ~$8.56) per 3D export. Forum users liked it as "cheaper than a subscription". But it needs one-time payments and a credit ledger, and a 30¢ card fee on an 86¢ sale is a third of it gone. | Not at launch |

**Why subscription wins here, and how to live with the seasonal shaper.** The founder is right that many backyard shapers
plan one board and disappear for a year. Three things make that fine rather than a problem:

1. **They pay for the month they need**, $6. Today they pay nothing. Shape3D's cheapest printing tier is €5 (~$5.35) a month
   and AkuShaper's cheapest paid tier ($12.95) can't even print a full-size template.
2. **They come back next season**, because their boards are still there. Never deleting or hiding a board is what makes a
   one-month subscriber a returning one.
3. **The yearly plan is priced to be the obvious "just leave it on"**: $48 a year is $4 a month. RevenueCat's 2025 report
   (subscription apps, March 2025) found cheap yearly plans keep up to 36% of subscribers after a year against 6.7% for
   expensive monthly plans, and that nearly 30% of yearly plans are cancelled in the first month — so the yearly plan
   needs to feel like good value on day one, not only in month twelve.

**Annual discount size: about a third ("pay for 8 months, get 12").** Competitors give about 17–19% (Shape3D Design €49
a year against €60 of months; AkuShaper Backyarder saves $30 on $155). Go bigger because (a) this audience's natural
habit is to stop paying in the off-season, and the yearly plan is the only thing that carries them through it; (b) one
card fee a year instead of twelve (the 30¢ is 5% of a $6 charge); (c) the founder wants it to *feel* like great value.
Alternative: the market-standard "2 months free" (Garage $60/yr, Shaping Room $150/yr) — more money from people who'd
have stayed anyway, less pull for the ones who wouldn't.

---

## 2. The free tier: trial, freemium or reverse trial

**Recommend: feature-limited free tier, no time limit, no automatic trial at launch.**

| Option | Why not / why |
|---|---|
| **7-day trial of everything, then pay** | Wrong for this audience. A backyard shaper opens the app in March, designs on and off for weeks, and needs to print in May — the trial is long gone. A surfer briefing a shaper never needs to pay at all, and would just leave. And the **Shop needs free accounts that stay**: free shapers' boards are the Shop's public stock (Phase 21). Card-required trials convert best (25–35% in ChartMogul's benchmarks) but this audience openly resents "credit card schemes" (Swaylocks threads, prior research). |
| **Reverse trial** (everyone starts on the paid tier for 14 days, then drops to Free) | Benchmarks show no clear edge over plain freemium (4–6%, small sample). Same timing problem as above. **But** the founders' reward below *is* a reverse trial for every existing account — six free months of Garage — so the app gets that effect where it matters most, at no extra build. |
| **Freemium, no time limit (recommended)** | Fits rare, seasonal use; keeps the Shop stocked; keeps the "plan a board and take it to your shaper" story honest. Freemium converts fewer (good: 3–5%) but draws more sign-ups, and every surfer who walks into a shaper's bay with a Shaper Assistant order form is a free advert to the one customer who will pay the most. |

If conversion turns out low after a season, add a **shaper-started, card-free 7-day Garage trial** behind the first paid
button they press ("Print your full-size template — try Garage free for 7 days"). Started at the moment of need, not at
sign-up. That is a later lever, not a launch feature.

---

## 3. Feature-to-tier table (the recommended one)

### What goes where

| Feature (as it exists today) | Free | Garage | Shaping Room | Notes |
|---|---|---|---|---|
| **Design screens** — TEMPLATE + WINGS, ROCKER + blank picker (230 blanks) + custom rocker, BOTTOM (cuts and channels), RAILS incl. the Advanced menu, VOLUME, FINS (every setup, every fin model), GUIDE cards, 3D view | ✓ | ✓ | ✓ | All free. See "gates to avoid" below. |
| Designing signed out (one open board in the browser) | ✓ | — | — | Unchanged: sign-in stays a nudge for designing. Paid outputs need sign-in by nature. |
| Imperial / Metric, Fit & Tip Defaults | ✓ | ✓ | ✓ | |
| **Saved boards** | **3** | **25** | **Unlimited** (fair-use line of 1,000 in the terms) | Every board created any way counts: save, duplicate, Open as a Copy, Import my designs, .brd Open as a Board. |
| **Private boards** | **0** — all public in the Shop | **up to 5 private**; the rest public | **All private by default**; publish any | Matches Phase 21: free boards public, Pro private by default. |
| Community Board Shop — browse, rate, Open as a Copy, display name | ✓ | ✓ | ✓ | The copy counts toward the board cap. |
| Your logo beside your boards in the Shop | — | — | ✓ | Already Pro. |
| **Overview Sheet** (one page: every value + scaled drawing) | ✓ | ✓ | ✓ | Founder's own call. |
| **Order form PDF** (SUMMARY) with the rail-band instructions page | ✓ with a small "Designed with Shaper Assistant · shaperassistant.com" line | ✓ (no line) | ✓ with **your logo, name, phone, address** | **Differs from the founder's draft** — see below. |
| **Full Sized Template** (tiled) and **Paper Saver** | — | ✓ | ✓ | The thing you cut foam with. The heart of Garage. |
| RAILS **View Full Sized** printout (1:1 rail section) and the **BOTTOM CONTOURS** page | — | ✓ | ✓ | Cutting aids. If the contours page is woven into the order form, let it ride with the order form instead. |
| **Full Sized Template — One Long Sheet** (24" roll printer) | — | — | ✓ | Already Pro; a shop tool. |
| **Photo tracing** on TEMPLATE | — | ✓ | ✓ | Shape3D keeps its "ghost board / image" behind its paid Design tier, not in Lite. Costs nothing to run (on the device). Every existing account keeps it through the founders' reward. Alternative: leave it free as a showpiece. |
| Logo + contact on the order form and the 3D bay walls | — | — | ✓ | Phase 19. |
| **Export .brd File** (AkuShaper / Shape3D) | — | — | ✓ | Founder's draft. Shape3D charges €340/yr (~$364) à la carte for 3D export alone. |
| **Open a board file… with a .brd** | preview ✓, **Open as a Board** — | preview ✓, Open as a Board — | ✓ | Let everyone see the fitted preview (the "wow"); opening it as an editable board is paid. Shape3D sells Import à la carte at €34/mo. |
| **STEP** and **3D .dxf** exports | — | — | ✓ | Already Pro. |
| **Save board as file… / Open a board file… / Import my designs** (the app's own board file) | ✓ | ✓ | ✓ | **Always free.** It is the shaper's own work; never hold it hostage. Imports count toward the board cap. |
| Delete account, see and download own boards | ✓ | ✓ | ✓ | Always free. |

**Why Shaping Room is the "a lot of boards" tier, not only "the files tier":** unlimited saves and all-private-by-default
are what a shaper with customers needs (one board per customer, not shown to the world), and branding is what makes the
order form theirs. The CAD and `.brd` files are the same people's tools.

### Where the founder's draft and this table differ, and why

| Founder's draft | This table | Reason |
|---|---|---|
| No order form printing on Free (Overview Sheet ok) | Order form free, with a small Shaper Assistant line; Garage removes the line; Shaping Room puts the shaper's own brand on it | The founder wants to market the app as the way a surfer briefs a shaper for a custom order. The order form **is** that brief. Every free order form handed to a shaper advertises the app to the one person most likely to buy Shaping Room, and makes "put *your* logo here" the obvious upsell. What a free user can't do is cut: the full-size template stays paid. **Alternative (his draft):** Free prints the Overview Sheet only, which already carries every value; simpler, but weakens the briefing story. |
| No Advanced menus on Free | Advanced free | See "gates to avoid". |
| Maybe 1 fin model per setup on Free | All fin models free | See "gates to avoid". |
| Maybe no BOTTOM on Free | BOTTOM free | See "gates to avoid". |
| Garage: "X boards with Y private" | 25 saved, 5 private | Enough for a few boards a year plus their versions; privacy is mostly a Shaping Room need. |
| Shaping Room: private boards "X vs unlimited" | Unlimited, with a fair-use line (1,000) written in the terms | "Unlimited" sells; the fair-use line protects the database from a script. (How many rows the database carries safely is the stack/architecture researchers' question; at a few KB a board, thousands per shaper are not a concern at this size.) |
| Photo tracing: free or Pro, undecided | Garage | Direct precedent in Shape3D; a strong reason to buy Garage that costs nothing to run. |

### Gates to avoid (and the evidence)

| Gate | Why avoid |
|---|---|
| **Locking any design screen or calculator** (BOTTOM, the Advanced menus, a fin model per setup) | The calculators *are* the product's trust (PROJECT.md Core Value); a shaper has to see them work to believe them. Both market leaders give design away and charge for output (Shape3D Lite designs freely; AkuShaper's demo "includes all design and visualization features"). And it breaks things already built: a Shop board or a fitted `.brd` with concaves, Advanced rails or a chosen fin model would open on Free with settings the shaper can see but not touch. One fin model per setup reads as petty for a few dollars. |
| **Deleting, hiding or locking a shaper's saved boards** when they drop a tier or stop paying | "Data hostage" is the loudest complaint in tool pricing. Evernote's 2023 cut to 50 notes drew a storm — and even so, people over the limit kept viewing, editing, exporting and deleting; they just couldn't add new ones (Evernote help centre). Copy that exactly. |
| **Making a private board public** on downgrade | A privacy breach, not a pricing choice. Private boards stay private; the shaper just can't make *new* ones private beyond the allowance. |
| **Taking away an export people already use, overnight** | Autodesk had to back down in 2020 after removing STEP export from Fusion's free licence (Hackaday, Sept 2020). Here: `.brd` export and import are free today. Founders keep them through the reward; for everyone else, announce before launch. |
| **Locking the app's own board file** (Save board as file…) | The shaper's own work in portable form. Free forever. |
| **Card-required trial** | Converts well in general SaaS but this audience calls it a scheme. |
| **Watermarking a full-size template** | A watermark on a cutting template is a line on foam. Gate it cleanly instead (preview yes, print paid). |

### What happens when a shaper is over a limit (feature behaviour, not tech)

- **More boards than the tier allows:** every board stays on the rack, opens, edits, prints at the tier's level, exports
  as the app's own file and can be deleted. Saving a *new* board waits until they're under the cap or upgrade. The rack
  says so in one plain sentence.
- **More private boards than allowed:** they stay private. New boards follow the tier's rule.
- **Logo and contact:** kept on the account, simply not printed or hung, so they reappear the day the shaper resubscribes.
- **The Pro files** stop being offered; files already downloaded are the shaper's.

---

## 4. Prices, checked against the market and the running costs

### The market (read today unless marked)

| Product | Free tier | Cheapest paid | Top / pro tier | One-time? | Source, date checked |
|---|---|---|---|---|---|
| **AkuShaper** | Demo: all design features; saves unlock on paying | **Backyarder $12.95/mo** (~$125/yr): order cards only, no full-size printing | Up and Comer $29.95/mo (~$323/yr): full-size PDF, fin marking. **Heavyweight $49.50/mo (~$564/yr)**: OBJ/STL/IGES/DXF | No | akushaper.com/software, 2026-12-20 (yearly = 12 × monthly − the "save $X" shown) |
| **Shape3D X** | Lite: design, 3D view, send to cutting centres; no fins, no full-scale printing, no export | **Design €5/mo, €49/yr** (~$5.35 / $52): full-scale printing, ghost image | Design Pro €18/mo, €179/yr (~$19 / $192): fins, 2D export. Pro + 3D Export €52/mo, €519/yr (~$56 / $556). Pro + CNC €66/mo, €659/yr | **Yes**: Design €170, Pro €612, 3D Export €1,768 | shape3d.com/Order/OrderOptions.aspx, 2026-12-20; €1 = $1.0704 (ECB, 2026-12-18) |
| Shape3D credits | — | €0.80 a credit: 1 per full-scale print, 10 per 3D export | — | Pay per use | same page |
| Board Designer (web) | One-week trial | ~$2/mo "backyarder" | ~$4/mo "pro" | No | Swaylocks forum post — **UNVERIFIED** (forum blocked today; never confirmed on the site) |
| BoardCAD | Free, open source | — | — | — | prior research |
| Shaper Studio (Shaper Tools, CNC-router design — not surf, but a hobby design tool) | Full features, 3 exports a month | $60/yr | — | $300 perpetual | shapertools.com blog, 2024-11-12 |
| **Surfline Premium** (what surfers already pay for) | Free forecasts | **$15.99/mo**; $119.99 (likely yearly) | Premium+ $149.99 | No | US App Store listing, 2026-12-20 (the yearly label is inferred) |
| Quiver (surf forecast app) | Free | Quiver Pro $4.99/mo, $39.99/yr | — | No | third-party App Store listing — **UNVERIFIED** |
| ShaperBuddy (factory management) | — | from $49/mo, billed yearly | quote | No | shaperbuddy.com/home/price, 2026-12-20 |

**What the market says about the proposed prices:**
- **Garage at $6/$48** sits right on Shape3D Design (~$5.35/$52) and on Shaper Studio's $60/yr, and costs **less than half
  of AkuShaper Backyarder**, which doesn't even print a full-size template. It is "a few coffees" — accessible without
  looking cheap.
- **Shaping Room at $15/$120** buys what AkuShaper sells as Heavyweight ($49.50/mo) and Shape3D as Pro + 3D Export (~$56/mo):
  CAD export, `.brd`, branding, unlimited private boards. It is still under **a third** of those, and the same as one month
  of Surfline. To a shaper who charges hundreds for a custom board, it is one board's fin plugs.
- **Not underpriced:** $15 for the top tier is at the top of the founder's $10–15 range on purpose. The "cheap" signal comes
  from Garage; the "serious tool" signal from Shaping Room. Going lower (say $10) saves a pro shaper almost nothing they'd
  notice and costs a third of the revenue.

### Card fees and what's left per subscriber

Fees used: Stripe 2.9% + 30¢ (US card) plus Clerk Billing 0.7% = **3.6% + 30¢** (both seller pricing pages, 2026-12-20).
An international card adds about 1.5% more (prior research; Stripe's page did not show it today — UNVERIFIED). **Sales
tax / VAT is not deducted here** (the billing and pitfalls researchers own that; Stripe Tax would add 0.5%).

| Plan | Price | Kept per charge (US card) | International card | Per month |
|---|---|---|---|---|
| Garage monthly | $6 | $5.48 | $5.39 | $5.48 |
| Garage yearly | $48 | $45.97 | $45.25 | $3.83 |
| Shaping Room monthly | $15 | $14.16 | $13.93 | $14.16 |
| Shaping Room yearly | $120 | $115.38 | $113.58 | $9.62 |
| *(for comparison)* $5 monthly | $5 | $4.52 | $4.45 | — |
| Founders: Garage half price | $3 / $24 yr | $2.59 / $22.84 | — | $2.59 / $1.90 |
| Founders: Shaping Room half price | $7.50 / $60 yr | $6.93 / $57.54 | — | $6.93 / $4.80 |

The 30¢ is why $5 is the floor and $6 beats it: at $5 the fees take 9.6%; at $6, 8.6%; yearly, about 4%.

### Running costs and how many subscribers cover them

| Cost | Per month | Source |
|---|---|---|
| Vercel Pro (required once the site takes payment) | $20 (includes $20 of usage) | vercel.com/pricing, 2026-12-20; the "Hobby is non-commercial" rule is from prior research |
| Neon Postgres | $0 on Free (100 compute-hours, 1 GB) → pay-as-you-go Launch, no minimum ($0.106/compute-hour, $0.35/GB-month; Neon's own side-project example ~$16) | neon.com/pricing, 2026-12-20 |
| Clerk | $0 (Hobby free to 50,000 monthly retained users; Billing included at 0.7%) | clerk.com/pricing, 2026-12-20 |
| Zoho Mail, Resend, Vercel Analytics | $0 on today's free plans | CLAUDE.md |
| Domain | ~$1–2 | — |
| **Total floor** | **about $21–40 a month** | |

**Break-even at $40 a month:** 8 Garage monthly subscribers, **or** 3 Shaping Room monthly, **or** 11 Garage yearly, **or**
5 Shaping Room yearly. A realistic mix — 5 Garage monthly and 2 Shaping Room yearly — already covers it.

**What "profitable" looks like:** 100 Garage (half yearly) + 25 Shaping Room (half yearly) ≈ **$760 a month kept** after
card fees, ≈ $720 after hosting, ≈ $8,600 a year, before sales tax and the founder's time. Shaping Room is a fifth of the
subscribers and about 40% of the money — so the order form's branding upsell is worth building well.

### Alternative price sets

| Set | Garage | Shaping Room | When to choose |
|---|---|---|---|
| **Recommended** | $6/mo, $48/yr | $15/mo, $120/yr | Balanced: clear value, healthy net |
| "Five bucks" | $5/mo, $45/yr | $12/mo, $108/yr | If "five dollars" matters more than the ~20% less kept per subscriber |
| Market-standard discount | $6/mo, $60/yr | $15/mo, $150/yr | If he'd rather follow competitors' ~17% yearly discount |

---

## 5. Tier names

**Taken — avoid:** *Backyarder*, *Up and Comer*, *Heavyweight* (AkuShaper's three paid tiers; "backyarder" is also Board
Designer's word); *Lite*, *Design*, *Design Pro* (Shape3D); *Quiver Pro* (a surf forecast app called Quiver — UNVERIFIED
on its own site, but "Quiver" is crowded in surf apps); *Shaping Bay* (AkuShaper's "3D Shaping Bay" feature, a 2022 web
configurator called Web Shaping Bay, **and** this app's own 3D bay). *Pro* is fine as a word but says nothing about volume
and the founder wants to move off it.

Keep the free tier called **Free** — at $0, plain beats clever. The paid pairs:

| Set | Low volume | High volume | Says "a few vs a lot" because… | Watch out |
|---|---|---|---|---|
| **A. Where you shape** *(recommended)* | **Garage** | **Shaping Room** | Garage is literally where a backyard shaper works; a shaping room is a working shop's. | The 3D screen calls its scene a shaping room; fine, but if confusing use **Factory** for the high tier. |
| B. Swell height | **Head High** | **Double Overhead** | Every surfer knows which is bigger; fun to say. (Free could be *Knee High*.) | Says "bigger", slightly less "more boards". |
| C. The foam | **Short Stack** | **Full Rack** | Blanks come stacked; a full rack is a busy shop. A pancake joke in the name. | — |
| D. The session | **Weekend** | **Dawn to Dusk** | Occasional versus all-day; free could be *Paddle Out*. | "Weekend Warrior" is a generic phrase, not a product. |
| E. Fins | **Twin Fin** | **Quad** | More fins, more board. Free = *Single Fin*. | Clashes with FINS' own setup names ("I'm on Twin but picked a Quad setup"). Probably too confusing in this app. |
| F. The order book | **One-Off** | **Production** | Literal shaping-trade words: a one-off custom vs a production run. | Less playful. |

None of A–D turned up as surf-software plan names in today's searches (not an exhaustive trademark check).

---

## 6. Founders' reward

**How small apps do it** (vendor help pages, LOW–MEDIUM): a founders' rate is almost always "**for as long as you stay
subscribed**" (Viravesso, OpsGrip, Moves+). Moves+ loses it on cancel or downgrade but keeps it through a pause; Helpwire
carries it across plan changes, applied to the new plan's price; some cap the number of founders (Outliyr, Simbotix's
25) or close it by date. Typical size: 20–30% off (Membership.io, a vendor's own claim); bigger is used when the cohort
is small and the goal is goodwill. Shaper Tools, cutting its price in 2024, gave every existing yearly subscriber four
extra free months rather than a refund.

**Recommendation — automatic, with a choice:**

- **Who counts:** every account created before billing goes live (Clerk's own sign-up date), one reward per account.
  Signing up after the announcement but before go-live counts — that's marketing, not abuse.
- **At go-live, every founder automatically gets Option A**, no card, no action needed:
  - **Option A — "A free season":** **6 months of Garage free**, then **Garage at half price ($3/mo or $24/yr) for as long
    as they stay.** Six months covers one whole building season whenever it falls. If they don't add a card, they drop to
    Free at the end with every board kept. (This is a reverse trial for the existing base.)
- **Within 60 days they can switch to Option B instead:**
  - **Option B — "Founder's Shaping Room":** **Shaping Room at half price — $7.50/mo or $60/yr — for as long as they stay.**
- **Everyone, either option:** every board saved before go-live is kept, over any cap, and keeps its public/private state;
  `.brd` import/export and photo tracing keep working through the free months; a small **Founder** mark beside their
  display name in the Shop (costs nothing; the cheapest goodwill there is).
- **The accounts the founder marked Pro by hand:** move to Shaping Room, free for 12 months, then the founders' price —
  his call on the length; they are his testers.

**"As long as the account doesn't lapse" — the rules, in plain words:**
1. The founders' price holds while a paid plan keeps renewing.
2. Switching monthly ↔ yearly, or Garage ↔ Shaping Room, keeps it (half price of the new plan).
3. Cancelling keeps the paid time to its end; **coming back within 30 days keeps the founders' price** (this also covers an
   expired card — Clerk drops a failed renewal to free with no grace, per prior research, so the 30 days must be the app's
   own rule; the billing researcher should confirm it can be honoured, e.g. by a "forever" coupon).
4. After 30 days on Free, it's gone, and the regular price applies — but the boards never go anywhere.
5. Claim/switch window: 60 days after go-live; after that the choice is fixed.

Cost check: at half price a founder still clears fees (table in section 4). A founders' Garage monthly at $3 keeps only
$2.59 — acceptable for a small, closed cohort; nudge them toward the $24 yearly.

---

## 7. "Prices and tier features may change" — normal practice

The terms should say it (founder's requirement); product practice is to **promise more than the terms require**, because
the promise is what keeps auto-pay on. Common practice (Chargebee, Skio, Rework, Baremetrics guides; an Atlassian
developer forum thread — all vendor or community sources): **30 days' notice for monthly plans, 60–90 days before renewal for
yearly plans**; many small apps grandfather existing subscribers while they stay; larger guides prefer a time-limited
hold (a year or two) over forever.

**Recommended promise, written on the pricing page as well as in the terms:**
- If a price goes up, **your current price holds at least until your next renewal**, and you get an email **30 days ahead
  (60 for yearly plans)**.
- If a feature moves to a higher tier, **current subscribers keep it until their plan ends** (and founders keep it while
  they stay).
- **Your boards are never deleted or hidden because of a price or plan change.**
- Founders' price is the one "for as long as you stay" promise — so don't grandfather everyone forever, or it stops being
  special.
- When a price goes *down*, existing subscribers get the lower price at renewal (Shaper Tools went further: four free
  months).

(The legal wording and any consumer-law notice rules are the pitfalls researcher's.)

---

## 8. White-label for shops

**Does anyone in this trade do it?** Partly:
- **Shape3D Board Builder** — a web service a brand embeds on its own site: customers change length, width, thickness, fin
  system, logo position and artwork and see the board in 3D before ordering. Price: "contact us" (shape3d.com/Products/
  WebViewers.aspx, 2026-12-20). UK retailer Down the Line Surf runs a board builder "powered by Shape3D" with a £100 order
  deposit (their blog, Dec 2023 / Feb 2024).
- **Custom, in-house builders:** Firewire's ShapeLogic (built on Siemens NX, 2011), Haydenshapes' HSSTUDiO.
- **ShaperBuddy** — order and factory management (not design) from $49/mo billed yearly, priced by factory size, no setup
  fee unless they set it up for you.

**Typical pricing shape** (general white-label SaaS, LOW): a **setup fee** (from $0 self-serve to ~$500–2,000 for
branding and data import) **plus a monthly** that is a multiple of the top retail tier (examples run from ~$100 to $500+ a
month). For a surf shop, a reasonable opening hypothesis to *test* with one or two shops: **~$500–1,000 setup** (their blank
models imported, logo and colours) **+ $99–199 a month**, yearly contract. Treat these as starting points for a
conversation, not researched market prices.

**Which milestone:** **later, not v1.8.** It needs things v1.8 doesn't: a shop's own blank list as its own catalogue (the
blank picker already filters by maker, so it's a cousin of the fifth-maker work), a per-shop theme (the three-layer
palette in `globals.css` makes this plausible), a shop's domain, and an **orders inbox** so customers' designs reach the
shop. The natural stepping stone, inside the normal tiers, is a future Shaping Room feature: **"your order link"** — a
shaper shares a link, a customer designs on it, and the order form arrives branded with the shaper's logo. Build that
first, sell white-label once a shop asks for it.

---

## Feature Landscape (for the roadmap)

### Table Stakes (users expect these the day billing turns on)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| A pricing page with the three tiers side by side, monthly/yearly switch | Every competitor shows one; the decoy effect needs the three in one view | LOW | Clerk's `<PricingTable />` or own (stack researcher) |
| Every limit enforced on the server (board cap, private cap, prints, files, branding) | Paid features that can be had free undercut the payers | MEDIUM–HIGH | Depends on the Pro files moving to the server (to-do 2026-12-10). Full-size PDFs are built in the browser today — a soft gate unless moved (pitfalls researcher). |
| Upgrade, downgrade, switch to yearly, cancel — in two taps, with what happens said in plain words | Hobbyists resent hard-to-cancel subscriptions; easy cancel is what makes "take a month" honest | MEDIUM | |
| Over-the-limit behaviour that never deletes, hides or publishes a board | "Data hostage" backlash (Evernote) | MEDIUM | Every board-creating path checks the cap: save, duplicate, Open as a Copy, Import my designs, .brd Open as a Board |
| Clear paid moments: a locked print or export says what tier opens it and the price | Shaper sees value before the ask | LOW–MEDIUM | Preview stays free (Full Sized preview, .brd fit preview) |
| The terms' change clause plus the written promise in section 7 | Founder's requirement; trust | LOW | |
| Receipts and plan status on the account | Normal for any subscription | LOW | Billing provider does most |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Free order form as the "brief your shaper" tool, with a small Shaper Assistant line | Turns every free user into an advert in a shaper's bay; makes "your logo here" the Shaping Room upsell | LOW | Print-sheets footer line; Garage removes it |
| Full-size template at $6 | Competitors put full-size printing at €5 (Shape3D) or $29.95 (AkuShaper) | LOW (gate only) | |
| CAD + `.brd` + branding + unlimited private at $15 | A third of AkuShaper Heavyweight / Shape3D 3D Export | LOW (already built; gate only) | |
| Founders' reward, automatic, with a Founder mark in the Shop | Thanks the people who shaped the app; reverse-trials the whole existing base | MEDIUM | Needs the account's sign-up date and a lasting discount (billing researcher) |
| "Take a month" message on the pricing page | Answers the seasonal shaper directly | LOW | Words only |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Day / season pass, print credits | Fits the one-board-a-year shaper | One-time payments Clerk Billing can't take; a credit ledger; 30¢ fee on tiny sales | Cancel-any-time monthly plan; revisit after a season of data |
| Lifetime deal | Quick cash at launch | Hosting is forever; buyers never pay again | Founders' price "while you stay" |
| 7-day trial instead of a free tier | Pushes people to decide | Seasonal use outlasts it; kills the Shop's free stock and the briefing story | Freemium; user-started trial later if needed |
| Gating design (BOTTOM, Advanced, fin models) | Feels like more reasons to pay | Hides the calculators that earn trust; breaks Shop copies and `.brd` fits on Free | Gate outputs, privacy, branding |
| Auto-deleting or auto-publishing boards over a cap | Keeps the cap tidy | Breach of trust and of privacy | Keep everything; block only new ones |
| Watermarked full-size templates | A "free taste" of printing | A watermark is a line on foam | Free preview on screen; print is paid |
| White-label in v1.8 | A bigger customer | Needs catalogues per shop, theming, orders inbox | Later milestone; "your order link" first |

## Feature Dependencies

```
Server-side Pro files (to-do 2026-12-10)
    └──required by──> STEP / 3D .dxf / One Long Sheet gated for real (Shaping Room)

Board cap check on the server
    └──required by──> Free 3 / Garage 25 / Shaping Room unlimited
          └──must cover──> save, duplicate, Open as a Copy (Shop), Import my designs, .brd Open as a Board

Private-board allowance ──builds on──> Phase 21 visibility (free public, Pro private by default)
    └──conflicts with──> any downgrade rule that changes visibility (must never auto-publish)

Branding (Phase 19) ──enhances──> order form tiers (Free: app line · Garage: plain · Shaping Room: own logo)

Account sign-up date (Clerk) ──required by──> founders' reward
Lasting discount / coupon (billing) ──required by──> founders' price "while you stay"

Paid prints and files ──require──> sign-in (design stays open signed out: "sign-in is a nudge, never a gate")

Photo tracing gate ──client-side only──> (on-device feature; a soft gate is acceptable)
```

## MVP Definition (for v1.8)

### Launch With
- [ ] Three tiers (Free / Garage / Shaping Room), monthly + yearly, on a pricing page — the core ask
- [ ] The feature-to-tier table in section 3, enforced on the server — otherwise paying means nothing
- [ ] Over-the-limit behaviour: keep every board, block only new ones, never auto-publish — trust
- [ ] Founders' reward, applied automatically at go-live, Option B switch within 60 days — the founder's promise
- [ ] Hand-marked Pro accounts moved to Shaping Room — they exist today
- [ ] Terms + pricing-page promise on price changes — founder's requirement
- [ ] Free order form with the Shaper Assistant line — cheap, and it's the marketing

### Add After Validation
- [ ] A user-started, card-free 7-day Garage trial — if conversion is low after a season
- [ ] A month's pause, or a season pass — if many subscribe for exactly one month and leave
- [ ] Price review after 6–12 months of real numbers — under the section 7 promise

### Future Consideration
- [ ] "Your order link" for Shaping Room — the stepping stone to white-label
- [ ] White-label for shops — its own milestone, once a shop asks

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Tiers + pricing page + checkout | HIGH | MEDIUM | P1 |
| Server-side enforcement (incl. Pro files on the server) | HIGH | HIGH | P1 |
| Over-the-limit behaviour | HIGH | MEDIUM | P1 |
| Founders' reward | HIGH (for the existing base) | MEDIUM | P1 |
| Price-change promise in terms + page | MEDIUM | LOW | P1 |
| Free order-form line | MEDIUM | LOW | P1 |
| Founder mark in the Shop | LOW–MEDIUM | LOW | P2 |
| User-started trial | MEDIUM | LOW–MEDIUM | P2 |
| Pass / credits | LOW–MEDIUM | HIGH | P3 |
| White-label | HIGH (for shops) | HIGH | P3 (later milestone) |

## Competitor Feature Analysis

| What's paid | AkuShaper | Shape3D X | Shaper Assistant (recommended) |
|---------|--------------|--------------|--------------|
| Designing | Free demo (saves locked until paying) | Free (Lite) | Free, saves included (3) |
| Order card / form | Backyarder $12.95/mo | — | Free (with app line); own brand at $15 |
| Full-size printing | Up and Comer $29.95/mo | Design €5/mo (~$5.35) or €0.80 a print | Garage $6/mo |
| Photo / ghost image | — | Design €5/mo | Garage $6/mo |
| Fins | Up and Comer (fin marking) | Design Pro €18/mo | Free |
| 3D / CAD export | Heavyweight $49.50/mo | Pro + 3D Export €52/mo or €8 an export | Shaping Room $15/mo |
| Import other programs' files | Up and Comer (.s3dx, .srf) | Import à la carte €34/mo | Shaping Room $15/mo (preview free) |
| One-time option | None | Perpetual licences (€170 → €2,244) | None |
| Yearly discount | ~19% (Backyarder) | ~17–18% | ~33% |

## Sources

Read 2026-12-20 unless dated otherwise. The research seam grades all web sources LOW; prices read on the seller's own
page are the strongest evidence available and are labelled as such.

- AkuShaper plans — https://www.akushaper.com/software (seller page)
- Shape3D X editions, à la carte options and credits — https://www.shape3d.com/Order/OrderOptions.aspx (seller page)
- Shape3D Web 3D Viewers / Board Builder — https://shape3d.com/Products/WebViewers.aspx (seller page; no prices)
- Board Designer forum post — https://swaylocks.com/t/introducing-board-designer/83491 (blocked today; UNVERIFIED)
- ShaperBuddy pricing — https://shaperbuddy.com/home/price (seller page)
- Down the Line Surf, 3D board builder — https://downthelinesurf.co.uk/blogs/news/introducing-our-3d-board-builder (Dec 2023 / Feb 2024)
- Shaper Tools Studio price change — https://www.shapertools.com/blog/studio-price-changes (2024-11-12)
- Surfline, US App Store — https://apps.apple.com/us/app/393782096
- Quiver surf app — https://alternativeto.net/software/quiver-surf/about/ (third party; UNVERIFIED)
- Slopes passes vs plan — https://slopes.helpscoutdocs.com/article/200-difference-between-the-passes-and-the-plan
- RevenueCat, State of Subscription Apps 2025 — https://www.revenuecat.com/blog/company/the-state-of-subscription-apps-2025-launch/ (2025-03-14)
- Evernote free-plan limits — https://help.evernote.com/hc/en-us/articles/23565231682323 ; https://www.engadget.com/evernote-officially-limits-free-users-to-50-notes-and-one-measly-notebook-174436735.html (2023)
- Founders' rates — https://intercom.help/moves-app/en/articles/15656603-what-is-the-moves-founding-rate ; https://viravesso.outseta.com/support/kb/articles/7maZb2QE/the-founding-member-rate-explained ; https://opsgrip.helpscoutdocs.com/article/30-beta-founding-rates-explained ; https://www.helpwire.app/legal/founders-offer/ ; https://membership.io/blog/founding-member-pricing
- Grandfathering and notice — https://www.chargebee.com/blog/ask-us-grandfathering-prices-important-saas/ ; https://help.skio.com/docs/best-practices-for-grandfathering-pricing ; https://resources.rework.com/libraries/saas-growth/grandfathering-strategy
- White-label pricing shapes — https://www.livewebinar.com/faq/branding/what-is-the-cost-of-a-white-label-plan ; https://rebillia.com/pricing ; https://refgrow.com/blog/white-label-software-pricing
- Clerk pricing (Billing 0.7%, Hobby 50,000 MRU) — https://clerk.com/pricing
- Stripe pricing (2.9% + 30¢; Billing 0.7%; Tax 0.5%) — https://stripe.com/pricing
- Vercel pricing (Pro $20 with $20 credit) — https://vercel.com/pricing
- Neon pricing — https://neon.com/pricing
- EUR/USD 1.0704 (2026-12-18) — https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-usd.en.html
- Prior research (trial/freemium benchmarks, Fusion 360 STEP backlash, Onshape public-docs friction, Clerk Billing gaps, hobbyist forum sentiment) — `.planning/research/pricing-tiers-2026-11-15.md`

---
*Feature research for: v1.8 Turn on Pro — pricing model, tiers and offers*
*Researched: 2026-12-20*
