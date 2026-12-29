---
phase: quick-261229-bwb
plan: 01
type: execute
autonomous: true
files_modified:
  - lib/billing/billing-copy.ts
  - lib/billing/billing-copy.test.ts
  - components/account/your-data-copy.ts
  - components/account/your-data-copy.test.ts
  - components/billing/phase29-words.test.ts
  - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
must_haves:
  truths:
    - "W-01 (item g): a first plan's second line reads: It renews every month until you cancel. If the price is going to change, we tell you at least 30 days before you renew. (every year on a yearly plan)"
    - "W-02 (item g, move up): the price line ends: and it renews every month until you cancel. If the price is going to change, we tell you at least 30 days before you renew. (every year on a yearly plan)"
    - "W-03 (item h): in both windows: Email support@shaperassistant.com within 14 days of your first payment and you get a full refund, or more where the law gives you more."
    - "W-04 (item c): Pay Now opens the unpaid bill. To change the card your plan uses, press Update Card."
    - "W-05 (item e): Your GOOD plan ends as soon as your account is deleted, and you aren't charged again. There's no refund ... (the second sentence as it is; the same with EPIC, and with no name: Your plan ends as soon as ...)"
    - "W-06: items a, d and f stay as they are, and no other word changes"
---

<objective>
The founder read the suggested words for paying and said, on 2026-12-29: "use all suggested words". Four sentences change.
Purpose: the agreement words are stored with every yes, so they have to be right before the first real one.
</objective>

<context>
@CLAUDE.md
@lib/billing/billing-copy.ts
@components/account/your-data-copy.ts
@components/billing/phase29-words.test.ts

- The address is `CONTACT_ADDRESS` (your-data-copy.ts already uses it). Import it, never type it again. If importing it into
  billing-copy.ts would make a circle or break the module's purity, stop and report.
- The renewal words stand in two places. Type the shared part once, beside CANCEL_WORDS and REFUND_WORDS, so they can't drift.
- The 30 days must match the terms (`content/legal/terms.md`): read the sentence there and hold the two together in a test if a
  test already reads the terms; otherwise a named constant is enough. Do not change the terms.
- `AGREEMENT_WORDS_VERSION` is worked out from the words; its pinned value in billing-copy.test.ts changes on purpose. A yes
  already stored keeps its own words. Nothing in the database moves.
- The version test that swaps "14 days" for "30 days" must still prove what it says now that "30 days" is in the words.
- Look for every other place that repeats or matches these sentences (e2e specs and helpers included) and for comments that would
  become untrue. your-data-plan.spec.ts has a test named "the box says the plan ends now".
</context>

<tasks>
<task type="auto" tdd="true">
  <name>Task 1: The four sentences</name>
  <action>Change the expected words in the tests, see them fail, change the words. In 29-WORDS.md replace the items under "Words worth a
  second look" with one short paragraph: all settled by the founder on 2026-12-29 ("use all suggested words"): c, e, g and h changed
  as suggested, a, d and f left as they are, b done the same day. No item may stay in the "- (a)" form, and SECOND_LOOK goes empty
  the tidy way: if that leaves a test with nothing to check, keep the check working for a future item and say so. Then regenerate the tables with
  WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts and read the diff: only rows holding these
  sentences may move. No em dash on that page.</action>
  <verify>npx vitest run lib/billing components/billing components/account lib/legal --maxWorkers=2; npx tsc --noEmit; npm run lint</verify>
</task>
<task type="auto">
  <name>Task 2: The longer words still fit</name>
  <action>With the browser tests' own stand-ins, look at the first-plan window, the move-up window, Your plan with a failed card, and the delete
  box, in light and dark, on the iPhone and the desktop, and on a phone held sideways for the two windows. The tick box and the button must be reachable, no word cut off, nothing
  wider than the window, the address not broken in an ugly way. Mend only what the longer words broke. Save the pictures to the scratchpad, not the repo.</action>
  <verify>PW_PORT=3299 IS_WEBPACK_TEST=1 npx playwright test e2e/billing.spec.ts e2e/your-plan.spec.ts e2e/card-failed-strip.spec.ts e2e/your-data-plan.spec.ts e2e/install-hint.spec.ts --workers=1, one device at a time</verify>
</task>
</tasks>

<output>
261229-bwb-SUMMARY.md beside this plan, in plain English, committed alone.
</output>
