---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 06
subsystem: launch
tags: [footer, faq, pricing, your-plan, launch-day, playwright]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "resolveLaunchNotice, the FAQ page, FAQ_ROUTE and FAQ_LINKS, and the launchDay browser helper (plan 31-03)"
  - phase: 30-the-founders-reward
    provides: "the Your plan page and the root layout as plans 30-11 to 30-13 left them"
  - phase: 27-the-plans-page-and-locks
    provides: "the foot's Pricing link and the entitlements handoff"
provides:
  - "components/launch/plans-open-provider.tsx: PlansOpenProvider and usePlansPagesOpen, one yes or no: can the pricing page and the FAQ be opened"
  - "The foot of every page: Pricing, FAQ, Terms, Privacy while those pages open; Terms and Privacy otherwise"
  - "One quiet link to the FAQ as the last line of Your plan"
affects: [31-05, 31-07, 32]

actuals:
  tokens: 7502
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A link to a page that is sometimes not found asks usePlansPagesOpen, never whether plans are on"

key-files:
  created:
    - components/launch/plans-open-provider.tsx
    - e2e/footer-plan-links.spec.ts
  modified:
    - app/layout.tsx
    - components/pricing-footer-link.tsx
    - components/site-footer.tsx
    - components/site-footer.test.ts
    - components/account/your-plan-page.tsx

key-decisions:
  - "The FAQ link on Your plan is drawn by the same rule as the foot's, because the server can answer that page while plans are off"
  - "That link appears once the page knows the plan, so it never moves down under a press"
  - "e2e/pricing.spec.ts case p10 was left alone and is reported: it pins the foot at three links and this plan makes it four"

patterns-established:
  - "usePlansPagesOpen decides whether a link is drawn and nothing else: a yes does not mean plans are on"

requirements-completed: [LEGAL-03, LAUNCH-03]

coverage:
  - id: D1
    description: "The foot of every page links to Pricing and the FAQ exactly while they can be opened, in the order Pricing, FAQ, Terms, Privacy"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "components/site-footer.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/footer-plan-links.spec.ts fl1 to fl4 on desktop, iphone and android"
        status: pass
      - kind: e2e
        ref: "e2e/pricing.spec.ts#p10"
        status: fail
    human_judgment: true
    rationale: "The founder looks at the foot of the home page and a design page on his phone. p10 still pins the old three links."
  - id: D2
    description: "On a phone 360 dots wide the four links fit in one row, each with a 44-dot touch box"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/footer-plan-links.spec.ts#fl5 on iphone and android"
        status: pass
    human_judgment: false
  - id: D3
    description: "Your plan ends with one link to the FAQ, and nothing else on it moved"
    requirement: "LEGAL-03"
    verification:
      - kind: e2e
        ref: "e2e/footer-plan-links.spec.ts#fl6, fl7; e2e/your-plan.spec.ts and e2e/your-plan-early.spec.ts, unchanged, on desktop"
        status: pass
    human_judgment: false

duration: 93min
completed: 2026-12-30
status: complete
---

# Phase 31 Plan 06: Pricing and the FAQ at the Foot of Every Page Summary

**The foot of every page now offers Pricing and the FAQ exactly while those pages can be opened, by one yes or no the server hands down, and Your plan ends with a link to the FAQ**

## One test needs a two-line edit

**`e2e/pricing.spec.ts` case p10 fails until it is edited.** It was run on desktop only; the phones will fail the same way. It says that with plans on the foot reads Pricing, Terms, Privacy. This plan's own case fl4 says Pricing, FAQ, Terms, Privacy, so both cannot pass. The plan does not list that file or say to edit the case, so it was left as it is. The fix is to add the FAQ's words after Pricing's in the two lists (lines 483 and 496) and import `FAQ_LINKS`:

```ts
import { FAQ_LINKS } from "../lib/faq/faq-links";
...toHaveText([PRICING_COPY.footerLink, FAQ_LINKS.footerLink, "Terms", "Privacy"]);
```

The case's title should also say four links. Plan 31-05 runs this spec too: its own checkout still has the old foot, so p10 passes there and fails once the two are merged.

## What a shaper sees

- **A launch day is set, or plans are on:** the foot reads Pricing, FAQ, Terms, Privacy on every page. On a phone the four stand in one row under the notice.
- **No launch day and plans off, as the live site is now:** the foot is today's, Terms and Privacy.
- **Your plan:** the last line is "Plan questions and answers", which opens the FAQ. In the app's own window it stands above Close.

## Task Commits

1. **Task 1: the server's yes or no, and the Pricing link** - `92814af1` (feat)
2. **Task 2: the FAQ link at the foot and on Your plan, in every state** - `bd308570` (feat)

In task 2 the foot's unit test was written first and seen to fail (4 of 9 cases), then committed with the code, as the plan asks for one commit a task.

## Checks

| Check | Result |
|---|---|
| `npm test`, before any change | exit 0: 463 files, 24,855 passed, 2 skipped |
| `npm test`, task 1 | exit 0: 463 files, 24,855 passed, 2 skipped |
| `npm test`, finished tree | exit 0: 463 files, 24,858 passed, 2 skipped |
| `npx tsc --noEmit`, `npm run lint` | exit 0 both; three old warnings in other files |
| Task 1: the new spec and `pricing.spec.ts`, desktop | exit 0: 16 passed, 2 skipped |
| `footer-plan-links.spec.ts`, desktop | exit 0: 7 passed, the phone-width case skipped |
| `footer-plan-links.spec.ts`, iphone | exit 0: 8 passed (second run, see below) |
| `footer-plan-links.spec.ts` and `phone-chrome.spec.ts`, android | exit 0: 22 passed, 38 skipped |
| `legal-pages.spec.ts`, desktop | exit 0 |
| `pricing`, `your-plan`, `your-plan-early`, `phone-chrome`, `site-footer`, `error-pages`, desktop | exit 1: 97 passed, 36 skipped, 2 failed: p10 above, and one slow first page (below) |
| `phone-chrome.spec.ts`, iphone, twice over | exit 1: 39 passed, 64 skipped, 1 failed: a slow first page (below) |

`lib/legal/wiring.test.ts` and `lib/entitlements/handoffs.test.ts` pass unchanged.

**Two failures come from the development server building a page for the first time.** Each case is the first to ask for its page on a fresh server, each has a short fixed wait, and each failed on the first pass and passed on the second of the same run:

- `error-pages.spec.ts`, "Home screen takes a shaper home", desktop: 5 seconds for the home page.
- `phone-chrome.spec.ts`, ROCKER upright, iphone: 15 seconds for ROCKER.

Neither was tried on the code from before this plan.

**The first iPhone run of the new spec had two failures of its own.** The development server loaded the last page again just as the next one was asked for, which cuts the visit off in WebKit. The spec now tries a cut-off visit again, as `phone-chrome.spec.ts` does. It then passed on all three.

## Deviations from Plan

- **The browser port was 3294,** as the brief says, not the plan's 3325.
- **Your plan's link has a condition the plan left open.** The plan says the FAQ is open whenever the link is, if that page is drawn only while plans are on. The server can answer the page with plans off, so the link asks the same yes or no as the foot. Case fl7 holds it.
- **Two cases were added:** fl2b (at interim, as the live site is) and fl7.

No file outside the plan's list was changed.

## For the plans after this one

- **31-05:** fl2 reads the foot at the pricing page's address whether that page is open or "not found", so it holds before and after the merge. It does not press the Pricing link before launch, since the page is not open there yet in this checkout.
- **31-07:** the strip may need the notice itself. This provider carries only the yes or no, on purpose.

## Known Stubs

None.

## Threat Flags

None. T-31-50 and T-31-53: one yes or no goes down, and three links are all that read it. T-31-51: fl1 to fl4 and fl7. T-31-52: the read is one more entry in the same `Promise.all`. No package was added (T-31-SC).

## User Setup Required

None.

## Next Phase Readiness

Ready for 31-07 once p10 is edited.

## Self-Check: PASSED
