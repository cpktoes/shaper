---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 04
subsystem: payments
tags: [stripe, webhook, billing, refunds, disputes, resend, founder-note, vitest]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plan 29-01: syncFromStripe, the guarded write of a plan's copy, billingDepsForServer, the pretend Stripe and record, and the source checks that hold every caller to the one factory"
  - phase: 13-public-launch
    provides: "the sign-up note and the Contact form's Resend call, which the plan note copies"
provides:
  - "The public address /api/webhooks/stripe: only a message Stripe signed is read, and each one makes the app ask Stripe again"
  - "The founder's note at support@ for a new plan, a move up, a cancellation, two plans on one account, a full refund and a disputed charge, each sent once"
  - "A write of a plan's copy that answers the plan as it was and as it is, in one statement"
  - "endPlanOfCharge (the one plan a charge paid for) and endPlanForOwner (everything an account has at Stripe)"
  - "noteRefund: the one statement that keeps the time of an account's latest refund"
affects: ["29-07 account deletion (endPlanForOwner is ready for it)", "29-09 the sitting with Stripe's real messages", "29-11 (its stand-in must supply notify and the new store answers, see below)", "phase 30 founders"]

# Actuals (#2632): chars/4 over the realized diff (222,795 characters of diff across 21 files)
actuals:
  tokens: 55699
  tasks: 3
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Lock, read, write and answer both in one statement: update ... from (select ... for update) \"was\" ... returning the new values and the old ones. Neon's HTTP driver has no transactions, and this needs none"
    - "A note is decided by what one guarded write changed, never by a read made before it, so two reads at the same moment cannot both tell the founder"
    - "A message from Stripe is a pointer, not a fact: the handler takes a customer's id (or a charge's) from it and asks Stripe for everything else"
    - "What must run after the answer (a lookup at Clerk, a send through Resend) is handed to Next's after(), by a notifier that never throws"

key-files:
  created:
    - lib/billing/webhook.ts
    - lib/billing/webhook.test.ts
    - app/api/webhooks/stripe/route.ts
    - lib/billing/plan-change.ts
    - lib/billing/plan-change.test.ts
    - lib/billing/end-plan.ts
    - lib/billing/end-plan.test.ts
    - lib/contact/plan-notice.ts
    - lib/contact/plan-notice.test.ts
  modified:
    - lib/billing/sync.ts
    - lib/billing/sync.test.ts
    - lib/billing/server-deps.ts
    - lib/billing/stripe-client.ts
    - lib/billing/__fixtures__/fake-billing.ts
    - lib/billing/purchase-path.test.ts
    - lib/billing/stripe-isolation.test.ts
    - lib/db/billing-writes.ts
    - lib/db/billing-writes.test.ts
    - lib/auth/open-access.test.ts
    - lib/db/ownership.test.ts
    - lib/entitlements/server-trust.test.ts

key-decisions:
  - "The founder's note is sent by the sync itself, from what its own write changed, so it does not matter whether the shaper's return, a press on Choose or Stripe's message gets there first"
  - "The write of a plan's copy became one statement that locks the record and answers the plan as it was and as it is; the note is decided from that answer"
  - "A refund's note is sent only by the delivery that newly keeps the refund's time, after the plan is ended and before Stripe is read again; a dispute's note only by the delivery that ended the plan"
  - "The plan a refund or dispute ends is found from Stripe's own record of the charge (charge, then the bill it paid, then the bill's plan), never from the message"
  - "The verifier, the signing secret's name and the four plan-ending requests live in lib/billing/stripe-client.ts, the one file allowed to hold Stripe's SDK objects, although the plan did not list that file"
  - "The webhook does not ask the go-live switch: reading a plan from Stripe unlocks nothing by itself, and the one reader still decides what a stored plan is worth"

patterns-established:
  - "notify is a required member of SyncDeps, built once in billingDepsForServer(); a source check fails any other file that builds one"
  - "A new public route is added in the open to SERVER_ENTRY_POINTS, to the open-access test and to the server-trust test"

requirements-completed: [BILL-03, BILL-06, BILL-09]

coverage:
  - id: D1
    description: "Stripe's messages reach one public address that reads only what Stripe signed; anything else is turned away with the same words before it is read"
    requirement: BILL-03
    verification:
      - kind: unit
        ref: "lib/billing/webhook.test.ts (no signature, another secret, a changed body, a stale signature, the other kind of key, a server with no key or secret); lib/auth/open-access.test.ts (one POST, no sign-in gate)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A message never decides a plan by what it says: it names a customer and the app asks Stripe"
    requirement: BILL-03
    verification:
      - kind: unit
        ref: "lib/billing/webhook.test.ts (the sync is called with the customer's id and nothing else; a made-up status and tier ride nowhere); lib/entitlements/server-trust.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A failed renewal and a payment that restores a plan each only set off a fresh read, in the order they came; a failed read answers 500 so Stripe sends the message again"
    requirement: BILL-06
    verification:
      - kind: unit
        ref: "lib/billing/webhook.test.ts (a failed bill after a paid one or the reverse; the sync throws: 500); the 14 days themselves are plan 29-01's, in lib/billing/plan-state.test.ts and sync.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The founder gets one note for each new plan, move up, cancellation and doubled plan, from whichever read made the change, and a note that fails changes nothing else"
    verification:
      - kind: unit
        ref: "lib/billing/sync.test.ts (return then message, message then return, two at once in both orders, a note that throws); lib/billing/plan-change.test.ts; lib/contact/plan-notice.test.ts; lib/billing/purchase-path.test.ts (built in the factory and nowhere else)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A full refund or a disputed charge ends only the plan it paid for, the account follows the plan that is left, and the founder gets one note that says whether this account was refunded before"
    requirement: BILL-09
    verification:
      - kind: unit
        ref: "lib/billing/end-plan.test.ts (two live plans, one refunded); lib/billing/webhook.test.ts (one note for two deliveries, refundedBefore false then true, a part refund calls nothing, one dispute note for two deliveries); lib/db/billing-writes.test.ts (noteRefund's SQL)"
        status: pass
    human_judgment: false
  - id: D6
    description: "No email is addressed to a shaper"
    verification:
      - kind: unit
        ref: "lib/contact/plan-notice.test.ts (to is exactly support@ for all six kinds; the shaper's address is only where a reply would go)"
        status: pass
    human_judgment: false
  - id: D7
    description: "All of the above behaves the same with Stripe's real messages"
    verification: []
    human_judgment: true
    rationale: "Nothing in this plan was sent to or received from Stripe, by design. Plan 29-09's sitting is where real messages are delivered. Two things in particular are unproven until then: that Stripe sends charge.refunded and charge.dispute.created for a plan sold through managed payments, and that the bill a charge paid is found the way the SDK's types describe."

# Metrics
duration: about 65 min
completed: 2026-12-28
---

# Phase 29 Plan 04: Stripe's Messages, the Founder's Notes, and Refunds Summary

**Stripe can now tell the app that a plan changed while the shaper was away; the founder gets one short note at support@ for each new plan, move up, cancellation, doubled plan, refund and dispute; and a full refund or a disputed charge ends the one plan it paid for.**

## Four things to read first

1. **Plan 29-11 will not type-check against this until its stand-in is brought up to date.** Three shapes changed that a hand-built stand-in has to follow: `SyncDeps` now requires `notify`; `BillingStore.writePaidFacts` answers the plan as it was and as it is (or nothing) where it used to answer yes or no; and `BillingStore` gained `noteRefund`. `fakeBilling()` in `lib/billing/__fixtures__/fake-billing.ts` already does all three and is the pattern to copy. `billingDepsForServer()` now answers `BillingServerDeps`, which is `SyncDeps` plus `mode` and `ending`.
2. **One file was edited that the plan did not list: `lib/billing/stripe-client.ts`.** See "Deviations" for what and why. Its own test, `stripe-client.test.ts`, was not edited and passes.
3. **Nothing here has met Stripe.** No Stripe call, no key, no database command and no env file was touched. Every rule is proved against stand-ins and against Stripe's own signature maker with a made-up secret. The proof with real messages is plan 29-09's sitting.
4. **Production needs two things before a real message can arrive**, both the founder's: the setting `STRIPE_WEBHOOK_SECRET` in Vercel, and an endpoint in Stripe pointing at `/api/webhooks/stripe` with the eight kinds of message in `STRIPE_EVENTS`. Until then the address turns every message away, which is safe. No migration is needed: the refund's column already exists.

## Performance

- **Duration:** about 65 min
- **Started:** 2026-12-28T17:50Z
- **Completed:** 2026-12-28T18:55Z
- **Tasks:** 3
- **Files:** 21 (9 new, 12 changed)

## What the founder sees

Once the signing secret is set and Stripe is pointed at the address, a note arrives at support@ when:

- a shaper starts a paid plan;
- a shaper moves up, once the difference has been paid;
- a shaper cancels, with the day the plan ends;
- an account is found holding two plans at once, with the advice to look at it in Stripe;
- a charge is refunded in full, saying whether this account was refunded before;
- a charge is disputed with the buyer's bank.

Each note is plain text. It names the kind of change, the plan and whether it is monthly or yearly, the shaper's name and email where they could be looked up, Stripe's customer id, and the time in Pacific time. Replying to a note writes to the shaper. Nothing is sent for a renewal, a failed card, a payment that restores a plan, or a plan simply running to its end.

On a computer, in a preview and under the browser tests no note is sent, the same rule as the sign-up note: only the live site holds the mail key.

## What a shaper sees

Nothing new on any screen, and no email from the app. What changes is that their plan stays true while they are away: a renewal, a failed card, a cancellation made on Stripe's own page and a refund all reach the app without the shaper opening it. With the go-live switch off or at interim, nothing a shaper sees changes at all.

## What was built

- **The address** (`app/api/webhooks/stripe/route.ts`, `lib/billing/webhook.ts`). One POST, no sign-in gate, because Stripe's server is never signed in. Stripe's signature over the request's exact text is the only guard. A message with no signature, a wrong one, a changed body, a signature older than five minutes, or one meant for the other kind of key (sandbox on the live site, or the reverse) is turned away with the same words every time. So is every message on a server with no usable key or no signing secret.
- **A message is a pointer.** A plan message is read for one thing, which customer it is about. The app then asks Stripe what that customer has now and writes that. So a message that is old, repeated or out of order does no harm. If the read or the write fails the answer is 500, and Stripe sends the message again for days.
- **The note comes from the write.** The write of a plan's copy is now one statement that locks the record, reads the plan as it stood, writes the new one and answers both. `planChangesOf` turns that pair into what is worth telling. Two reads of Stripe at the same moment cannot both find "no plan before": the second waits for the first and then finds the plan already there.
- **The note itself** (`lib/contact/plan-notice.ts`) copies the sign-up note: its own words, the same Pacific time, the same Resend call, the same three outcomes. The lookup of the shaper's name and email and the send both run after the request has been answered, so nobody waits on an email and no plan change can fail because of one.
- **Refunds and disputes** (`lib/billing/end-plan.ts`). For a charge refunded in full or disputed, the app follows Stripe's own record from the charge to the bill it paid and from the bill to its plan, and cancels that plan at once with no part bill and no final bill. An account holding two plans keeps the other. A part refund ends nothing. The account keeps the time of its latest refund, which is how the note can say "refunded before".
- **Ending everything an account has** (`endPlanForOwner`). Closes the account's open checkouts, then cancels every plan that has not already ended. Nothing calls it yet; it is here for the account-deletion plan.

## Task Commits

1. **Task 1: the address and the handler** - `538c517a` feat(29-04): Stripe's signed messages now reach the app, and each one makes it ask Stripe again
2. **Task 2: the founder's note** - `a9764d35` feat(29-04): the founder gets one note for each new plan, move up, cancellation and doubled plan
3. **Task 3: refunds and disputes** - `58e89070` feat(29-04): a full refund or a disputed charge ends the plan it paid for, and the founder is told once

## Checks Run

| Check | Result |
| --- | --- |
| `npx vitest run lib/billing lib/contact lib/auth lib/db lib/entitlements --maxWorkers=2` (the plan's own verification) | 54 files, 3,094 passed, 1 failed. The one failure is the expected tripwire below |
| The one red test, counted apart | `lib/entitlements/move-script-source.test.ts`, "the account record has exactly the six columns". It was red in the base commit, belongs to plan 29-07, and was not touched |
| `npx vitest run --maxWorkers=2` (every unit test, once) | 431 files, 21,229 passed, 2 skipped, 1 failed. The same one failure, and nothing else. The 2 skipped were skipped before this plan |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, 3 warnings, all three in files this plan did not touch (`lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`) |
| Task gates, each run before its commit | Task 1: 17 files, 1,460 passed. Task 2: 23 files, 1,687 passed. Task 3: 18 files, 1,484 passed |
| `package.json` and `package-lock.json` | unchanged, byte for byte |
| `lib/db/board-limits-source.test.ts`, `lib/billing/stripe-client.test.ts`, `lib/contact/delivery.test.ts`, `lib/entitlements/names-source.test.ts` | pass, unedited |

No browser test was run: this plan changes no screen.

Tasks 2 and 3 had their new tests run and seen to fail before the code was written. Task 1's tests were written first but first run together with the code, so they were never seen red.

## Deviations from Plan

### Files outside the plan's list

**1. `lib/billing/stripe-client.ts` (not in the plan's list)**
- **Why:** The plan assumed the factory hands out Stripe's own client and that the signing secret's name was already defined. Plan 29-01 built neither: Stripe's SDK objects never leave `stripe-client.ts`, and its test pins exactly what `stripeForServer()` answers. That file is the one place allowed to hold them, so the new pieces went there.
- **Task 1 added:** `STRIPE_WEBHOOK_SECRET_ENV` (the name only; the file never reads the value) and `verifyStripeMessage`, which calls the SDK's own verifier and answers the message cut down to four fields.
- **Task 3 added:** `planEndingStripeOn` (the four requests: read a charge, find the plan whose bill it paid, read a plan, cancel a plan) and `planEndingStripeForServer`, under the same rule for which key may be used where. `stripeForServer` was split so both share one private function; what it answers is unchanged.
- **Proof:** `stripe-client.test.ts` passes unedited. The four requests are tested in `end-plan.test.ts` against a pretend SDK client, including that the cancel is sent with no part bill and no final bill and that the file holds no refund, charge or price-change call.

### Differences in shape, all inside the plan's files

- **`billingDepsForServer()` answers more.** `BillingServerDeps` is `SyncDeps` plus `mode` (which kind of key, for turning away a message of the other kind) and `ending` (the four plan-ending requests). The four are kept out of `SyncDeps` on purpose, so a sync or a checkout is never handed a way to cancel anything.
- **`endPlanOfCharge` answers more than a word.** It answers whether it ended a plan, which plan, and that plan's own tier and period read from Stripe, so a refund's note names the plan that was refunded even when the account holds two.
- **The handler asks "is this customer ours?"** (`knownCustomer`) rather than being handed the account. It needs nothing else about the account.
- **A cancellation's note carries the day the plan ends.** `PlanChange` gained `endsAt` for that.
- **`endPlanForOwner` cancels every plan that has not already ended**, which is the live ones and a paused one too. For an account being deleted, leaving a paused plan behind would be wrong.
- **The notifier is put together in `lib/contact/plan-notice.ts` (`planNotifier`) and handed its parts by the factory**, so the folder's rule against importing Clerk or Next holds and the "comes back at once, never throws" behaviour is unit-tested.
- **A refund message with no usable creation time is ignored** with its own log line. Stripe always sends one; this only keeps a bad date out of the record.

### Auto-fixed Issues

**1. [Rule 1 - Bug] A pattern in a source check I wrote in Task 2 could not pass a correct caller**
- **Found during:** Task 3, when the route first handed the factory's `notify` on.
- **Issue:** The rule "no caller of the sync writes a notify of its own" was written so that even `notify: deps.notify` tripped it. It had passed in Task 2 only because no caller named `notify` yet.
- **Fix:** The pattern was corrected, and two lines were added beside it that try it on an offender and on the allowed form.
- **Files modified:** `lib/billing/purchase-path.test.ts`
- **Commit:** `58e89070`

## Older tests amended in the open

Each was changed to admit the new address or the new behaviour, never to let something through quietly.

- `lib/billing/stripe-isolation.test.ts`: the webhook route added to `SERVER_ENTRY_POINTS`, and `plan-change.ts` added to the pure billing modules.
- `lib/auth/open-access.test.ts`: a case that the Stripe route is one POST with no sign-in gate, no redirect and no other method.
- `lib/db/ownership.test.ts`: `lib/db/billing-writes.ts` recorded as kept out of the owner walk on purpose, with the reason and its proof, and held to naming the customer or the account in every update and to no delete.
- `lib/entitlements/server-trust.test.ts`: the route added to the routes that read no tier from a request.
- `lib/billing/purchase-path.test.ts`: the route is walked and seen handing the sync the factory's answer; the note is built in the factory and nowhere else; the plan-ending builders are held to the same three files.
- `lib/db/billing-writes.test.ts`: the pins on the plan write rewritten as one statement that answers both sets of values, as the plan said; the store's list of functions gained `noteRefund`.
- `lib/billing/sync.test.ts`: additions only. The older case that lists what a sync asks, in order, is unchanged.

## Known limits

- **Two refunds whose messages arrive out of order.** If a later refund's message is handled before an earlier one's, the earlier one finds a later time already kept and sends no note. The plan it paid for is still ended.
- **A note is best effort.** It is sent after the answer, and a failure is dropped without a retry. If the server stops between ending a disputed plan and sending the note, that note is lost; the dispute still shows in Stripe's dashboard.
- **Changes are judged by tier, not by which plan.** On an account holding two plans at once, a cancellation or move-up note describes the plan that governs. The two-plans note has already gone out by then.
- **A refund message is taken at its word that the charge was refunded in full**, as the plan says, because it is signed and the money has already gone back. A dispute's charge is read from Stripe by its id.
- **Two SDK clients are made for each webhook request**, one for the sync's seven requests and one for the four that end a plan. Making one costs nothing on the network.

## For the orchestrator

- **Merge with 29-11:** see item 1 at the top. `npx tsc --noEmit` on the merged tree is the check.
- **Left for the founder, none of it done here:** set `STRIPE_WEBHOOK_SECRET` in Vercel; add the endpoint in Stripe with the eight kinds of message; the sitting of plan 29-09.
- **`STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md` were not touched**, as the brief said. `requirements-completed` above is for the orchestrator to apply.
- **`.planning/WINDOWS.md` was not written to.** There is no stub, skipped test or unrun check to record.

## Known Stubs

None. `endPlanForOwner` is finished and tested but has no caller yet; plan 29-07 is its caller.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: information-disclosure | lib/contact/plan-notice.ts | The note carries Stripe's customer id beside the name and email. The plan's threat model (T-29-21) covers the name and email going to support@; the customer id is an addition, there so the founder can find the account in Stripe. It goes only to support@ and is never logged |
| threat_flag: third-party-call | lib/billing/server-deps.ts | Building a note asks Clerk for one shaper's name and email, by the account's id, after the request is answered. Nothing from it is logged, and a failed lookup sends the note without them |
| threat_flag: destructive-call | lib/billing/stripe-client.ts | The app can now cancel a plan at Stripe. It is reachable only from the signed webhook for the charge's own plan, and from `endPlanForOwner`, which nothing calls yet. Covered by T-29-49 for the webhook; plan 29-07 owns the second road |

## Words to settle

All six notes' words are first drafts in `PLAN_NOTICE_COPY` in `lib/contact/plan-notice.ts`, one object, for the founder to mark up. A test pins each line, so a change of words is a change in two places.

## Next Phase Readiness

- Plan 29-07 can call `endPlanForOwner(deps, clerkUserId)` with what `billingDepsForServer()` answers.
- Plan 29-09's sitting has an address to point Stripe at and fixed log sentences to read back.
- Open until then: whether Stripe sends the refund and dispute messages for a plan sold through managed payments, and whether the bill a charge paid is found as the SDK's types describe.

## Self-Check: PASSED

- All nine new files and this summary exist on disk.
- The three task commits (`538c517a`, `a9764d35`, `58e89070`) are in the branch's history.
- No skipped or to-do test was added, and no file was deleted.
