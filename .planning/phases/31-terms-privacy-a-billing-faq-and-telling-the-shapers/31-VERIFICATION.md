---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
verified: 2026-12-31T19:00:35Z
status: passed
score: 5/5 must-haves verified
behavior_unverified: 0
overrides_applied: 0
deferred: # True only once the pages are pushed. Each is a named Phase 32 step, not a gap.
  - truth: "The live terms and privacy pages are the new ones, and [PAYMENT PROVIDER] is gone from the site"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 13 to 16)"
    evidence: "32-11-PLAN.md: the fill command, first with its check option then without; 32-GO-LIVE.md step 16 looks at both pages"
  - truth: "Shapers are told on the live site before launch day (LAUNCH-03)"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 12, 15, 16)"
    evidence: "32-GO-LIVE.md: SHAPER_LAUNCH_DAY=2027-01-04, the push, then the strip, window, new-terms line, pricing and FAQ looked at"
  - truth: "The pricing page becomes the ordinary one when plans start, and the note goes"
    addressed_in: "Phase 32, plan 32-11 (go-live steps 29 and 30)"
    evidence: "32-GO-LIVE.md: SHAPER_TIERS_LIVE=1, then Pricing shows the buying buttons and no start day"
---

# Phase 31: Terms, Privacy, a Billing FAQ and Telling the Shapers. Verification Report

**Phase goal:** The terms, the privacy page and a plain-English billing FAQ describe the paid tiers honestly, and every shaper hears what is changing before launch day.
**Verified:** 2026-12-31, on branch `turn-on-pro` at `cf2bdbbc`.
**Status:** passed
**Re-verification:** No, first verification.

The code and the drafts deliver the goal. Nothing is live yet: the live terms and privacy page are still the old ones, and go up with the push on 2027-01-01.

Later rulings applied, so these are not counted as gaps: no launch email is sent (2026-12-30); launch day is Monday 2027-01-04; early users are everyone signed up until launch day; one push on Friday 2027-01-01.

## Goal Achievement

### Observable truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | Terms say prices and tier contents may change; a change reaches a paying shaper only at renewal, with 30 days' email and the right to cancel | VERIFIED (draft) | `content/legal/drafts/terms.md:64` (price changes) and `:65` (what a plan includes). `lib/legal/drafts.test.ts` passes |
| 2 | Terms and privacy name Stripe, set out renewal, cancelling and the 14-day refund; `[PAYMENT PROVIDER]` gone; only EPIC starts boards private and shows the logo | VERIFIED (draft) | `drafts/terms.md:59-63`; `drafts/privacy.md:26` and the services table; section 5 and "Your designs" / "Your brand" corrected. No slot but the day slots in the drafts. Stripe is deliberately not called "the seller" (see note 3) |
| 3 | A plain FAQ answers what each tier includes, downgrades, refunds and the founders' price | VERIFIED | `lib/faq/faq-copy.ts`: twelve answers built from the tier table and the app's own day counts; `app/faq/page.tsx` serves them when a launch day is set or plans are on. The free-month sentences agree with `lib/billing/first-payment.ts` (GOOD waits, EPIC is paid that day, last two hours charged) |
| 4 | Before launch day shapers are told on the site about the tiers, the early users' reward, `.brd` needing GOOD, and the date (email dropped by ruling) | VERIFIED (code) | `components/launch/launch-strip.tsx` mounted at `app/page.tsx:125` and `app/design/layout.tsx:80`; window lines in `lib/launch/launch-copy.ts` (free month, EPIC list, GOOD list including ".brd files", half price, new-terms day, links). Visitors get one line on the home page with a link to the plans, whose table lists exporting and opening `.brd` |
| 5 | `/pricing` opens to be read: plans, prices, limits, table, start day in place of every buying button, early users' offer; nothing can be bought, no plan marked; ordinary page at launch; "not found" without the setting | VERIFIED | `app/pricing/page.tsx:93-105` (three roads); `components/pricing/pricing-view.tsx` (no own plan, no Manage line when reading only); `pricing-card.tsx` draws the start line instead of `PlanButton`; `lib/launch/closed-until-launch.test.ts` holds every billing action to refuse, and passes |

**Score:** 5/5 truths verified (0 present, behavior-unverified)

"On launch day" in truth 5 means when the switch is turned on (step 29), not at midnight. Until then the page stays read-only, and after the day passes it says "soon".

### Required artifacts

| Artifact | Status | Details |
|---|---|---|
| `content/legal/drafts/terms.md`, `privacy.md` | VERIFIED | Substantive; held by `drafts.test.ts`; served by no page until filled |
| `lib/legal/fill-days.ts`, `scripts/fill-legal-days.ts` | VERIFIED | Both pages filled in memory before either is written; refuses bad days and leftover slots |
| `lib/launch/launch-day.ts`, `lib/launch-day-server.ts` | VERIFIED | One reader of `SHAPER_LAUNCH_DAY`; days from the early users' own rule; a mistyped day shows nothing |
| `lib/faq/`, `app/faq/page.tsx` | VERIFIED | See truth 3 |
| `components/launch/launch-strip.tsx`, `what-changes-window.tsx` | VERIFIED, wired | Mounted on the home page (both signed-in and signed-out returns) and the design layout |
| `components/pricing/pricing-view.tsx`, `pricing-card.tsx` | VERIFIED, wired | See truth 5 |
| `lib/launch/launch-email.ts`, `account-list.ts` and their scripts | Present, unused | Kept by ruling (32-CONTEXT D-10) |

### Key links

| From | To | Status |
|---|---|---|
| Root layout | footer Pricing and FAQ links (`app/layout.tsx:213`, `components/pricing-footer-link.tsx`, `site-footer.tsx`) | WIRED |
| Your plan | FAQ (`components/account/your-plan-page.tsx:241`) | WIRED |
| Pricing | FAQ link under the tax line; FAQ back to pricing | WIRED |
| Strip | window, and window to pricing, terms, privacy | WIRED |
| Terms page's dated line | new-terms day in the window and the standing notice (`lib/launch-day-server.ts`; `next.config.ts` packs the terms with every route) | WIRED |

### Data flow

The pages' prices, board numbers and day counts come from `lib/entitlements/tier-table.ts` and the billing constants; the dates come from the one launch-day setting through `foundingDates`, and the new-terms day from the terms page itself. No typed-in stand-ins found.

### Checks run

| Check | Result |
|---|---|
| `npx --no-install vitest run lib/launch lib/legal lib/faq components/site-footer.test.ts components/legal lib/auth/open-access.test.ts components/billing/phase29-words.test.ts components/billing/phase30-words.test.ts lib/billing/billing-copy.test.ts` | exit 0: 30 files, 850 passed |
| Search of the phase's source folders for `TBD`, `FIXME`, `XXX` | none |

Not run, by the brief: no build, no browser test, no script, nothing against a service. The browser and built-site results in the summaries and `31-SECURITY.md` are taken as recorded, not re-proven. No probes are declared.

### Requirements coverage

| Requirement | Status | Evidence |
|---|---|---|
| LEGAL-01 | SATISFIED in the draft; live after 32-11 | truth 1 |
| LEGAL-02 | SATISFIED in the drafts; live after 32-11 | truth 2. `content/legal/privacy.md:50` still holds the slot today |
| LEGAL-03 | SATISFIED | truth 3 |
| LAUNCH-03 | SATISFIED in the code; live after 32-11 | truths 4 and 5 |

No requirement mapped to Phase 31 is unclaimed. The rows in REQUIREMENTS.md still read Pending; they were not edited here.

### Review and security

`31-REVIEW.md`: 1 critical, 4 warnings, 6 notes, all recorded as mended; the critical one (the last two hours of the free month) was checked here against the FAQ and the code. `31-SECURITY.md`: no open threat at the blocking level.

### Human verification

None open for this phase. The founder walked the pages on 2026-12-31 and found nothing wrong (`31-WALK.md`, steps 4 to 16).

## Notes for the founder before the push (none blocks)

1. **The reading half of the walk sheet is not ticked.** `31-WALK.md` items 1 to 3 (the words page, the two drafts, the newer words) are unchecked. The sheet records "all seemed good to me" on 2026-12-30, and some sentences changed later that day (EPIC paid when bought, the privacy page's "What you told us"). Once the terms are live, changing one takes another 14 days' notice.
2. **No notice in the app says the privacy page is changing.** The window and the new-terms line speak of plans and terms; the window only links to the privacy page. Today's live page (`content/legal/privacy.md:83`) says a meaningful change is posted or emailed before it takes effect, and no email is sent. The new page applies from January 2. One line in the window or the standing notice would cover it, if wanted.
3. **Wording of the requirement.** ROADMAP criterion 2 and LEGAL-02 say "Stripe as the seller". The pages say the plan comes from us and Stripe charges and collects (`drafts/terms.md:59`). This is on purpose (31-CONTEXT D-02; `words/CHANGES.md`, item 2). Reword the requirement at close.
4. **The thank-you after launch depends on the window.** With no email, the note goes when plans start. If `SHAPER_PLAN_CHOICE` is left off (step 33, allowed by D-16), no thank-you is shown until it is added.

## What 32-11 must confirm

1. Step 13: the fill command ran for both pages with the real notice day; the two older words pages were written again; unit and built-site runs are green on the filled copy.
2. Step 14: the private copy shows the new terms day in the home page's and a design page's source.
3. Step 12 and 15: `SHAPER_LAUNCH_DAY=2027-01-04` for Production only, saved before the push deploys.
4. Step 16 on the live site: terms dated January 1 with January 17 for older accounts; privacy dated January 2 naming the December 24 policy; `[PAYMENT PROVIDER]` gone; pricing shows "Jan 4" (not "soon") and no buying button; FAQ opens; footer links to Pricing and FAQ; strip, window and new-terms line show signed in; the visitor's line shows signed out.
5. Steps 29 and 30: with plans on, pricing has its buttons, no start day, and the strip is gone.
6. LAUNCH-03 is ticked only after step 16.

---

_Verified: 2026-12-31_
_Verifier: Claude (gsd-verifier)_
