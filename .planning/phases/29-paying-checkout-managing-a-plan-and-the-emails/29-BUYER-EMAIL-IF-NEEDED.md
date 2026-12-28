# Parked: one confirmation email to the buyer

Not a plan of this phase. The founder ruled it out on 2026-12-28 (D-10). It is kept in case a real receipt turns out to be missing the renewal terms, the cancellation policy or how to cancel. What follows is the old plan 29-10 as written.

```yaml
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 10
type: execute
wave: 6  # WAITS FOR THE FOUNDER'S ANSWER (OPEN-1). Built only on his yes; dropped whole on his no. No other plan depends on it.
depends_on: ["29-08"]
files_modified:
  - lib/contact/buyer-confirmation.ts
  - lib/contact/buyer-confirmation.test.ts
  - lib/contact/plan-notice.ts
  - lib/contact/plan-notice.test.ts
  - lib/db/billing-writes.ts
  - lib/db/billing-writes.test.ts
  - lib/billing/server-deps.ts
  - lib/billing/sync.test.ts
  - components/billing/phase29-words.test.ts
  - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
autonomous: false
requirements: [BILL-06, BILL-08]
executor_model: fable

estimate:
  tokens: 90000
  raw_tokens: 90000
  tasks: 2
  confidence: low
security:
  asvs_level: 1
  block_on: high

must_haves:
  truths:
    - "This plan waits for the founder's answer to OPEN-1 and builds nothing without his yes; on his no it is dropped whole and no other plan changes."
    - "On his yes, D-08 changes by exactly one email: after a first purchase and after a move up the app sends the buyer one plain confirmation they can keep, holding the words they agreed to, the plan and its price, that it renews until cancelled, how to cancel (Your plan, in the account window), and the refund rule (D-01, BILL-08)."
    - "It is sent once per purchase or move up, decided by the same guarded write that decides the founder's note, whichever read of Stripe makes the change: the shaper's return or Stripe's message. Whichever comes first sends it and the other sends nothing."
    - "It goes only to the email of the account that bought, read from Clerk by the account's id; a message from Stripe never supplies the address."
    - "It is sent through the same Resend call as the Contact form, skipped where its key is not set, and a failure never holds up or fails the plan change; the founder's own note says whether the buyer's confirmation was sent, so he can send one by hand."
    - "Stripe still sends the receipt and the failed-card notice; the app writes no other email to a shaper (D-08, as changed)."
    - "With the switch off or at interim no confirmation can be sent, because no purchase can be made."
  artifacts:
    - path: "lib/contact/buyer-confirmation.ts"
      provides: "the buyer's confirmation: its words, its builder and its sender"
  key_links:
    - from: "lib/billing/server-deps.ts"
      to: "lib/contact/buyer-confirmation.ts"
      via: "the factory's notify, handed to every caller of the sync, sends the buyer's confirmation for a new plan and a move up, then the founder's note"
      pattern: "notifyBuyerOfPlan\\("
    - from: "lib/contact/buyer-confirmation.ts"
      to: "lib/db/billing-writes.ts"
      via: "the words in the email are the stored words of the account's latest consent row, not rebuilt"
      pattern: "latestConsentOf\\("
  prohibitions:
    - statement: "The confirmation must not be addressed from anything in Stripe's message: the address comes only from Clerk, by the account id the app's own row holds."
      status: resolved
      verification: judgment
    - statement: "The confirmation must not carry a link that signs anyone in, a card number, or anything beyond the plan, the price, the dates and the agreed words."
      status: resolved
      verification: judgment
    - statement: "A confirmation that fails to send must not fail the message from Stripe or undo the plan change."
      status: resolved
      verification: judgment
    - statement: "No other email to a shaper may be added under this plan: no reminder, no marketing, no cancellation email."
      status: resolved
      verification: judgment
```

<objective>
**Waits for the founder's answer.** OPEN-1 was asked on 2026-12-28 and again at the first sitting: should the app send the buyer one confirmation email of its own after a purchase or a move up? It was recommended because California asks for a confirmation the buyer can keep, with the renewal terms and how to cancel, and EU law asks for one on a lasting medium; Stripe's receipt may not carry all of it. A yes changes D-08 by one email. A no drops this plan whole.

Suggested model: `fable` (it adds one call to the note every read of Stripe can send).

This plan can be dropped or changed without touching another plan: nothing depends on it. If the answer is yes before the second sitting, run it before that sitting; the sitting does not wait for it.

Purpose: a kept record in the buyer's own inbox of what they agreed to.
Output: `lib/contact/buyer-confirmation.ts`, one call in the factory's notify, one line in the founder's note, and the email's words on `29-WORDS.md`.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-CONTEXT.md
@.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-RESEARCH.md
@.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md
@.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-04-SUMMARY.md
@.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-08-SUMMARY.md
</context>

<executor_environment>
**Executor model:** fable. No browser run and no port: this plan draws nothing.

The orchestrator's rules, binding on every task:
- **Your checkout only.** Paths are relative to the root of the checkout you were started in; in Bash use absolute paths and `git -C <root>`. Never `cd` into a subfolder. Never touch the main checkout or port 3000. No `npm run build` in a worktree.
- **Env files and keys.** Never read, print, list, write or name any env file, and never ask for a key. Nothing here needs the Stripe key, the Resend key or the database: each is handed in by the tests.
- **No production, no go-live, no new package.** Delete nothing.
- **The decision is the founder's.** Never touch 29-CONTEXT.md: the orchestrator records his answer there. Never touch STATE.md, ROADMAP.md or REQUIREMENTS.md.
- **Gates.** `npx next typegen` once in a fresh worktree. Per task: `npx tsc --noEmit`, `npm run lint`, the vitest files the task names with `--maxWorkers=2`. Each in its own Bash call, exit line read.
- **Commits.** One per task, plain-English subject, `git -C <root> commit -F <scratch file>`, files staged by name. Never `git add -A`, never `git stash`, never push. Trailer: `Co-Authored-By:` your own model's name `<noreply@anthropic.com>`.
- **Next.js 16.** Read `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md` before touching the factory's notify. The webhook route and `app/actions/billing.ts` are not edited: both already send through `billingDepsForServer()`.
- **Words.** The email's words live in `lib/contact/buyer-confirmation.ts`, the way the founder's note's live in its own file. Plain English for surfers, no em dashes, "plan" after a plan's name, text only.
</executor_environment>

<artifacts_this_phase_produces>
## Artifacts this phase produces

- `lib/contact/buyer-confirmation.ts`: `BUYER_CONFIRMATION_COPY`, `buildBuyerConfirmation(change, agreed, to, nowMs)`, `notifyBuyerOfPlan(change, agreed, to, deps)` answering `"sent" | "skipped" | "failed"`.
- `lib/db/billing-writes.ts`: `latestConsentOf(database, clerkUserId)` answering the newest consent row's kind, words and time, or nothing.
- `lib/contact/plan-notice.ts`: `buildPlanNotice` takes the buyer's confirmation outcome and adds one line for it.
</artifacts_this_phase_produces>

<tasks>

<task type="checkpoint:decision" gate="blocking">
  <name>Task 1: The founder's answer to OPEN-1: one confirmation email from the app to the buyer</name>
  <decision>Should the app send the buyer one confirmation email of its own after a purchase or a move up?</decision>
  <context>If `29-SANDBOX.md` already holds `OPEN_1: yes` or `OPEN_1: no`, or 29-CONTEXT.md records his answer, that is his answer: do not ask again. Otherwise ask. You ruled (D-08) that Stripe sends the receipts and the app writes no emails to shapers. California asks a seller of a renewing plan to give the buyer a confirmation they can keep, holding the renewal terms, the cancellation policy and how to cancel; EU law asks for a confirmation on a lasting medium. Stripe's receipt may not carry all of that, and its words are not ours to change. The record the app keeps of the tick box (D-01) proves what was agreed, but the buyer does not hold a copy.</context>
  <options>
    <option id="yes">
      <name>Yes: one plain email after a purchase and after a move up</name>
      <pros>The buyer keeps a copy of what they agreed to, that it renews and how to cancel. Closes the gap with California's rule and the EU's. About one more task of work.</pros>
      <cons>Changes D-08: the app writes one email to shapers. It is sent through Resend, so it goes only from the live site.</cons>
    </option>
    <option id="no">
      <name>No: Stripe's receipt is the only email</name>
      <pros>D-08 stands as ruled. Nothing more to build.</pros>
      <cons>The gap stays open and is written into the go-live list for Phase 31 to answer in the terms.</cons>
    </option>
  </options>
  <resume-signal>Say `yes` or `no`. On `no` this plan ends here: write a SUMMARY that says so and change nothing.</resume-signal>
</task>

<task type="auto" tdd="true">
  <name>Task 2: The buyer's confirmation, sent once for a new plan and once for a move up</name>
  <files>lib/contact/buyer-confirmation.ts, lib/contact/buyer-confirmation.test.ts, lib/contact/plan-notice.ts, lib/contact/plan-notice.test.ts, lib/db/billing-writes.ts, lib/db/billing-writes.test.ts, lib/billing/server-deps.ts, lib/billing/sync.test.ts, components/billing/phase29-words.test.ts, .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md</files>
  <precondition>The founder's answer to OPEN-1 is yes.</precondition>
  <read_first>
    - lib/contact/plan-notice.ts and its test, lib/contact/delivery.ts, lib/contact/message.ts, as plan 29-04 left them
    - lib/billing/server-deps.ts (the one notify every caller of the sync is handed), lib/billing/sync.ts (when notify is called) and lib/billing/__fixtures__/fake-billing.ts
    - lib/db/billing-writes.ts (recordConsent, the consent table's columns) and lib/billing/billing-copy.ts (agreementText, moveUpText)
    - components/billing/phase29-words.test.ts and the "Emails a shaper gets" section of 29-WORDS.md
    - 29-RESEARCH.md "Legal Findings" (what the confirmation must hold)
  </read_first>
  <behavior>
    - buildBuyerConfirmation: a text-only email from the site's own sender, reply-to support@, to the one address given; the subject names the plan; the body holds the plan and price, the day it was bought or moved up, the stored agreed words exactly as stored, that it renews until cancelled, how to cancel, and the refund rule.
    - notifyBuyerOfPlan: sent for new-plan and moved-up only; skipped with no network when there is no delivery, no address or no consent row; failed when Resend refuses; never throws.
    - The factory's notify: for a change of kind new-plan or moved-up it sends the buyer's confirmation, then the founder's note carrying that outcome; for every other kind only the founder's note, as before.
    - The shaper's return first and then Stripe's message, and the message first and then the return: one confirmation each way. Two deliveries of one message: one confirmation.
    - latestConsentOf: the newest row for that account, by its own owner column; its SQL names no other table.
  </behavior>
  <action>
Tests first. `lib/contact/buyer-confirmation.ts` copies `plan-notice.ts`'s shape and uses the same `sendWithResend` with its own failure label. The agreed words come from the account's newest consent row as stored, never rebuilt, so the email always matches what was ticked. The address is the one the factory's notify already reads from Clerk for the founder's note; where that lookup fails the confirmation is skipped and the founder's note says so. Add the one line to the founder's note. Add the email's words to the words test's list and rewrite the page with its write switch; then change the page's hand-written "Emails a shaper gets" section to say the app now sends this one email, and nothing else.
  </action>
  <verify>
    <automated>npx vitest run lib/contact lib/billing lib/db/billing-writes.test.ts components/billing/phase29-words.test.ts lib/db/board-limits-source.test.ts --maxWorkers=2 && npx tsc --noEmit && npm run lint</automated>
    <human-check>Read the confirmation email's words on 29-WORDS.md.</human-check>
  </verify>
  <acceptance_criteria>
    - `lib/contact/buyer-confirmation.test.ts` holds each behaviour above and passes; the email carries no `html` key and exactly one recipient.
    - `lib/billing/sync.test.ts` shows one confirmation whichever of the return and the message comes first, and that a confirmation that fails changes neither the write nor the sync's answer.
    - `components/billing/phase29-words.test.ts` passes without its write switch.
    - `lib/billing/stripe-isolation.test.ts` and `lib/db/board-limits-source.test.ts` pass unedited.
    - `npx tsc --noEmit` and `npm run lint` exit 0.
  </acceptance_criteria>
  <done>A buyer gets one confirmation they can keep, once, and the founder knows whether it went. One commit.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Stripe's message to an outgoing email | a message must never choose who is emailed or what the email says |
| app to Resend | the email carries a shaper's address and their plan |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-29-44 | Spoofing | the recipient | high | mitigate | the address is read from Clerk by the account id on the app's own row; nothing from the message's body is used |
| T-29-45 | Denial of service | email sent in a loop | medium | mitigate | sent only when the one guarded write changed the plan to a new plan or a move up; a replayed message changes nothing |
| T-29-46 | Information disclosure | the email's contents | medium | mitigate | text only; the plan, price, dates and agreed words; no sign-in link, no card detail; fixed-string logs |
| T-29-SC | Tampering | npm installs | high | mitigate | no package is installed: `package.json` and the lock file do not change |
</threat_model>

<verification>
- `npx vitest run lib/contact lib/billing lib/db components/billing --maxWorkers=2`
- `npx tsc --noEmit`, `npm run lint`
</verification>

<success_criteria>
On the founder's yes, a buyer receives one confirmation of what they agreed to, once, from the live site; on his no, nothing changed.
</success_criteria>

<output>
Create `.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-10-SUMMARY.md` when done
</output>
