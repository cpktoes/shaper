---
phase: 24
slug: stripe-confirmed-and-set-up-in-test-mode
status: secured
threats_total: 37
threats_closed: 37
threats_open: 0
asvs_level: 1
block_on: high
audited: 2026-12-21
auditor: gsd-security-auditor (Fable)
---

# Phase 24: Security audit

**Verdict: SECURED.** All 37 threats in the six plans' registers are closed: 31 mitigated, with the evidence found in the
code or the phase records, and 6 accepted. No threat is open.

## What was checked

- **Live keys and `--live`.** The test tool has no live path and refuses `--live` and every live-class key before
  Stripe's library loads (`lib/billing/test-checkout.ts:406-408`, `scripts/stripe-test-checkout.ts:689-697`). The
  catalogue script has `--live` by design (D-13): a live key without it is refused, and `--live` with a test key is
  refused (`lib/billing/stripe-catalog.ts:143-155`). No recorded run used `--live`.
- **The key never printed, written or committed.** The phase's history holds one key-shaped string, a made-up
  14-character test fixture (`lib/billing/test-checkout.test.ts:676`). No commit message holds one. The scripts print
  only the key's class and read only `process.env.STRIPE_SECRET_KEY`.
- **The key in Vercel's Development environment only:** recorded names-only listings (`24-STRIPE-ANSWERS.md` sections 7
  and 12). Vercel lists it as type Secret, the stricter of the two.
- **Stripe's library** is loaded only by `scripts/stripe-catalog.ts` and `scripts/stripe-test-checkout.ts`, enforced by
  `lib/billing/stripe-isolation.test.ts`. No phase commit touches `app`, `components`, `public`, `proxy.ts` or
  `next.config.ts`.
- **The founders' price:** `offeredLookupKey` and `portalSetForLookupKey` (`lib/billing/founders-guard.ts`) and their
  tests; proven in the sandbox by plan 24-06.
- **Links:** no checkout or portal link on any page or in any commit.

## Accepted risks

| Threat | Plan | Severity | Accepted because |
|--------|------|----------|------------------|
| T-24-10 | 24-02 | low | The message to Stripe is sent by the founder from inside his own account, so a spoofed reply channel is not a concern; replies were pasted by him |
| T-24-SC | 24-02 | low | Documents only; no package change in this plan |
| T-24-SC | 24-03 | low | No package change; uses the stripe 23.4.0 pinned in 24-01 |
| T-24-SC | 24-04 | low | No package change |
| T-24-SC | 24-05 | low | No package change |
| T-24-SC | 24-06 | low | No package change |

## Risks with no threat id (flagged, carried forward)

1. **A change of plan charges nothing on the day,** and the portal's confirm screens promise a charge that is not taken.
   To-do: `.planning/todos/pending/2026-12-21-change-of-plan-bills-a-year-late-under-the-portal.md` (Phases 29–30).
2. **A throwaway read-only listing of bills was run with the sandbox key** outside the two audited scripts (24-06, on
   the orchestrator's instruction; GET only, never committed, deleted). If bills need reading again, add a `bills`
   command to the test tool so it runs under the same guard.
3. **Stripe's portal enforces neither price set:** it offers whatever setup the server opens it with. The server rule
   has no caller outside the test tool yet; Phase 29 must wire and test it.
4. **Two paths to a founders' price no threat covers:** after day 60 the founders' setup still lists the founders'
   High prices (section 11), and Link's own plan-changing page was never seen (no Link account for the test buyer).
5. **The catalogue script echoed an unknown argument back verbatim** (code review WR-04): a key typed as an argument
   would be printed.
6. **A hand-made $6 product in the live account.** To-do for go-live.
7. Smaller: the isolation walk skips `e2e/`, `marketing/`, `reference/` and root config files (none import stripe);
   `lookupKeyOf` reads a price without a livemode check (a test key cannot return live data).

## Not verified by the auditor

Vercel's listings, the sandbox's contents and any env file (rest on the recorded runs); that no agent opened a link
and that Stripe's replies are word for word (attested in the records); the lockfile's integrity against the registry.
