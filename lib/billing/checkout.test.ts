import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { HALF_PRICE_DAYS, foundingDates } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS, earlyStanding, type AccountRecord, type EarlyStanding } from "@/lib/entitlements/reader";
import { FAKE_START, fakeBilling, type FakeBilling } from "./__fixtures__/fake-billing";
import { OFFERED_PLANS, agreementText, agreementWords, agreementWordsVersion, termsLineText, type OfferedPlan } from "./billing-copy";
import {
  CHECKOUT_MAKING_MS,
  CHECKOUT_OPEN_MINUTES,
  CONSENT_ID_KEY,
  MAX_CONSENTS_AN_HOUR,
  OFFERED_LOOKUP_KEYS,
  OWNER_ID_KEY,
  buildCheckoutParams,
  checkoutOfferFor,
  onlyUnfinishedPlans,
  priceForPlan,
  startCheckoutFor,
  type CheckoutInput,
} from "./checkout";
import { EARLY_COPY, earlyAgreementText, earlyAgreementVersion, earlyAgreementWords } from "./early-copy";
import { FIRST_PAYMENT_LEAD_MS, firstPaymentSeconds } from "./first-payment";
import { foundersCents } from "./founders-guard";
import { LIVE_STATUSES } from "./plan-state";
import { planDayText } from "./plan-view";
import { PRICES, STRIPE_CURRENCY, lookupKeyFor } from "./stripe-catalog";
import { MANAGED_PAYMENTS_UNSUPPORTED_PARAMS, refusedParamsIn } from "./test-checkout";

/**
 * Starting a checkout (Phase 29, BILL-02), pinned as what happens on the server between the agreement window's button
 * and Stripe's page. Stripe and the record are the stand-ins in `__fixtures__/fake-billing.ts`.
 */

const USER = "user_test_shaper";
const ORIGIN = "http://localhost:3000";
const DAY = 24 * 60 * 60 * 1000;
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

/**
 * The day the Terms of Service are dated, read from the real Terms page as the server reads it: every offer's words
 * name the Terms by it (Phase 30, D-17). Never typed here. Two made-up days stand in where the date has to change.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;
const MADE_UP_DAY = "March 2, 2027";
const LATER_MADE_UP_DAY = "April 5, 2027";
/** The version of the normal words for the real Terms' day: what a press by somebody who is not an early user carries. */
const NORMAL_VERSION = agreementWordsVersion(TERMS_DAY)!;

/** Where the shaper is, as the browser names it with a press: the zone a first payment's day is written for (D-24). */
const ZONE = "America/Los_Angeles";
/** The moment the server makes its own offer at in these tests, and that zone: the pretend clock starts at `FAKE_START`. */
const AT = { now: FAKE_START, timeZone: ZONE } as const;

function press(overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return { clerkUserId: USER, lookupKey: "low_month", agreed: true, wordsVersion: NORMAL_VERSION, origin: ORIGIN, returnPath: "/pricing", termsDay: TERMS_DAY, timeZone: ZONE, ...overrides };
}

/** Nothing was asked of Stripe and nothing was written. */
function expectUntouched(fake: FakeBilling) {
  expect(fake.calls).toEqual([]);
  expect(fake.store.consents).toEqual([]);
  expect(fake.stripe.sessions).toEqual([]);
  expect(fake.stripe.customers).toEqual([]);
}

describe("the plans that can be bought", () => {
  it("are the four normal prices, by their lookup keys", () => {
    expect(OFFERED_LOOKUP_KEYS).toEqual(["low_month", "low_year", "high_month", "high_year"]);
    expect(OFFERED_LOOKUP_KEYS).toEqual((["low", "high"] as const).flatMap((tier) => (["month", "year"] as const).map((interval) => lookupKeyFor("normal", tier, interval))));
  });

  it.each(PRICES.filter((price) => price.set === "founders").map((price) => [price.lookupKey]))("a founders' price (%s) is refused before anything is asked or written", async (lookupKey) => {
    const fake = fakeBilling();
    expect(await startCheckoutFor(fake.deps, press({ lookupKey }))).toEqual({ kind: "unknown-plan" });
    expectUntouched(fake);
  });

  it.each([["price_fake_low_month"], ["low"], ["free_month"], ["LOW_MONTH"], ["low_month "], [""], [null], [undefined], [600], [{ lookupKey: "low_month" }], [["low_month"]]])(
    "an unknown plan (%s) is refused before anything is asked or written",
    async (lookupKey) => {
      const fake = fakeBilling();
      expect(await startCheckoutFor(fake.deps, press({ lookupKey }))).toEqual({ kind: "unknown-plan" });
      expectUntouched(fake);
    },
  );
});

describe("the yes and the words", () => {
  it.each([[false], ["true"], [1], [null], [undefined], [{}], [[true]]])("a tick of %s is not a yes: nothing is asked or written", async (agreed) => {
    const fake = fakeBilling();
    expect(await startCheckoutFor(fake.deps, press({ agreed }))).toEqual({ kind: "not-agreed" });
    expectUntouched(fake);
  });

  it.each([["an-older-version"], [""], [null], [undefined], [NORMAL_VERSION.toUpperCase() + "x"], [[NORMAL_VERSION]]])(
    "a yes to words of version %s is refused: nothing is asked or written",
    async (wordsVersion) => {
      const fake = fakeBilling();
      // Plan 30-02: the answer now carries the words and the version of the server's own offer, to be shown unticked.
      // and why: here a word, never the price, so there is no day half price ended to name.
      expect(await startCheckoutFor(fake.deps, press({ wordsVersion }))).toEqual({
        kind: "words-changed",
        words: agreementWords("low_month", TERMS_DAY),
        version: NORMAL_VERSION,
        why: "words",
        halfPriceEndedAt: null,
      });
      expectUntouched(fake);
    },
  );
});

describe("the words name the Terms of Service by their date (Phase 30, D-17, T-30-30, T-30-31, T-30-32)", () => {
  const LAUNCH = new Date(FAKE_START.getTime() - 10 * DAY);
  const record = (over: Partial<AccountRecord> = {}): AccountRecord => ({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, ...over });
  const standingAt = (days: number) => earlyStanding(record(), new Date(LAUNCH.getTime() + days * DAY));
  const NO_DAY = [null, undefined, "", " ", "soon", "March 2", "2027-03-02", "[NOTICE DAY]", 20270302] as const;

  it.each(NO_DAY.map((day) => [JSON.stringify(day) ?? "undefined", day] as const))(
    "with %s for the day there are no words to agree to: no consent, no checkout, nothing asked of Stripe",
    async (_name, day) => {
      for (const early of [null, standingAt(10), standingAt(40), standingAt(70)]) {
        for (const plan of OFFERED_PLANS) {
          const fake = fakeBilling();
          fake.store.failNext("recordConsent", new Error("no yes must ever be stored without a day to name the Terms by"));
          fake.stripe.failNext("createCheckoutSession", new Error("no checkout must ever be made without a day to name the Terms by"));
          const termsDay = day as unknown as string | null;
          // Whatever version the press carries: the normal one, or an early user's own.
          for (const wordsVersion of [NORMAL_VERSION, checkoutOfferFor(plan, standingAt(10), TERMS_DAY)!.version, "an-older-version"]) {
            expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion, early, termsDay }))).toEqual({ kind: "no-terms-day" });
          }
          expectUntouched(fake);
          expect(checkoutOfferFor(plan, early, termsDay)).toBeNull();
        }
      }
    },
  );

  it("the checks that need no words still come first: an unknown plan, an account held for good, an unticked box", async () => {
    const fake = fakeBilling();
    expect(await startCheckoutFor(fake.deps, press({ lookupKey: "low_week", termsDay: null }))).toEqual({ kind: "unknown-plan" });
    expect(await startCheckoutFor(fake.deps, press({ heldForGood: true, termsDay: null }))).toEqual({ kind: "have-plan", unlocked: true });
    expect(await startCheckoutFor(fake.deps, press({ agreed: false, termsDay: null }))).toEqual({ kind: "not-agreed" });
    expectUntouched(fake);
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: the yes is stored with the terms line and the renewing sentence, under a version built with that day", async (_key, plan) => {
    for (const day of [TERMS_DAY, MADE_UP_DAY]) {
      const fake = fakeBilling();
      const offer = checkoutOfferFor(plan, null, day)!;
      expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: offer.version, termsDay: day }))).kind).toBe("go");
      expect(fake.store.consents).toHaveLength(1);
      const stored = fake.store.consents[0];
      expect(stored.wordsVersion).toBe(agreementWordsVersion(day));
      expect(stored.words).toBe(agreementText(plan.lookupKey, day));
      const lines = stored.words.split("\n");
      expect(lines).toContain(`Our Terms of Service, dated ${day}, apply.`);
      // The Terms line, then how to get a copy by email (D-25), then the words beside the box.
      expect(lines.at(-3)).toBe(termsLineText(offer.words.terms));
      expect(lines.at(-2)).toBe("Email support@shaperassistant.com for a copy of this and our refund policy.");
      expect(lines.at(-1)).toBe("I agree that my plan renews until I cancel, and I ask for it to start now.");
    }
  });

  it("an early user's yes carries the same line, and its version follows the day too", async () => {
    for (const plan of OFFERED_PLANS) {
      const early = standingAt(10);
      const versions = [TERMS_DAY, MADE_UP_DAY, LATER_MADE_UP_DAY].map((day) => checkoutOfferFor(plan, early, day, AT)!.version);
      expect(new Set(versions).size).toBe(3);
      const fake = fakeBilling();
      const offer = checkoutOfferFor(plan, early, MADE_UP_DAY, AT)!;
      expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: offer.version, early, termsDay: MADE_UP_DAY }))).kind).toBe("go");
      expect(fake.store.consents[0].words.split("\n")).toContain(`Our Terms of Service, dated ${MADE_UP_DAY}, apply.`);
      expect(fake.store.consents[0].wordsVersion).toBe(offer.version);
    }
  });

  it("a version built with yesterday's date, sent after the Terms' date changed, is answered with the server's own words: a change of words, with nothing stored", async () => {
    for (const plan of OFFERED_PLANS) {
      const fake = fakeBilling();
      const yesterday = agreementWordsVersion(MADE_UP_DAY);
      expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: yesterday, termsDay: LATER_MADE_UP_DAY }))).toEqual({
        kind: "words-changed",
        words: agreementWords(plan.lookupKey, LATER_MADE_UP_DAY),
        version: agreementWordsVersion(LATER_MADE_UP_DAY),
        why: "words",
        halfPriceEndedAt: null,
      });
      expectUntouched(fake);
      // The words that come back name the Terms by today's date, and the same press with their version goes through.
      expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: agreementWordsVersion(LATER_MADE_UP_DAY), termsDay: LATER_MADE_UP_DAY }))).kind).toBe("go");
    }
  });

  it("the same for an early user, inside the 60 days and after them: an early version built with yesterday's date is a change of words, never of price", async () => {
    for (const plan of OFFERED_PLANS) {
      for (const days of [10, 40, 70]) {
        const fake = fakeBilling();
        const early = standingAt(days);
        const yesterday = checkoutOfferFor(plan, standingAt(40), MADE_UP_DAY)!.version;
        const now = checkoutOfferFor(plan, early, LATER_MADE_UP_DAY, AT)!;
        expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: yesterday, early, termsDay: LATER_MADE_UP_DAY })), `${days} days`).toEqual({
          kind: "words-changed",
          words: now.words,
          version: now.version,
          why: "words",
          halfPriceEndedAt: null,
        });
        expectUntouched(fake);
      }
    }
  });
});

describe("the request sent to Stripe", () => {
  const input = { customerId: "cus_test", clerkUserId: USER, priceId: "price_test", consentId: "consent-test-id", origin: ORIGIN, returnPath: "/design/rails" as const, now: FAKE_START };

  it("is a subscription with Stripe as the seller, for the account's own customer, one price, carrying the consent row's id", () => {
    expect(buildCheckoutParams(input)).toEqual({
      mode: "subscription",
      managed_payments: { enabled: true },
      customer: "cus_test",
      client_reference_id: USER,
      line_items: [{ price: "price_test", quantity: 1 }],
      metadata: { consent_id: "consent-test-id", clerk_user_id: USER },
      subscription_data: { metadata: { consent_id: "consent-test-id", clerk_user_id: USER } },
      success_url: "http://localhost:3000/design/rails?plan=welcome",
      cancel_url: "http://localhost:3000/design/rails",
      expires_at: seconds(FAKE_START) + 31 * 60,
    });
    expect(CONSENT_ID_KEY).toBe("consent_id");
    expect(OWNER_ID_KEY).toBe("clerk_user_id");
  });

  it("sends none of the sixteen parameters Stripe refuses when it is the seller", () => {
    expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).toHaveLength(16);
    expect(refusedParamsIn(buildCheckoutParams(input))).toEqual([]);
    // The check can fail: one of the sixteen added by hand is found.
    expect(refusedParamsIn({ ...buildCheckoutParams(input), automatic_tax: { enabled: true } })).toEqual(["automatic_tax"]);
  });

  it("carries no amount, no currency and no email: the price is Stripe's own, by its id", () => {
    const sent = JSON.stringify(buildCheckoutParams(input));
    expect(sent).not.toMatch(/unit_amount|price_data|currency|customer_email|amount/);
  });

  it("stays open 31 minutes, a minute over the shortest Stripe allows", () => {
    expect(CHECKOUT_OPEN_MINUTES).toBe(31);
    expect(buildCheckoutParams(input).expires_at - seconds(FAKE_START)).toBe(31 * 60);
  });

  it("the way back after backing out carries no mark, and the way back after paying carries only the welcome mark", () => {
    const params = buildCheckoutParams({ ...input, returnPath: "/" });
    expect(params.cancel_url).toBe("http://localhost:3000/");
    expect(params.success_url).toBe("http://localhost:3000/?plan=welcome");
  });
});

describe("a first purchase", () => {
  it("answers the address of Stripe's page", async () => {
    const fake = fakeBilling();
    const outcome = await startCheckoutFor(fake.deps, press());
    expect(outcome).toEqual({ kind: "go", url: fake.stripe.sessions[0].url });
    expect(fake.stripe.sessions).toHaveLength(1);
  });

  it("writes the consent row before Stripe is asked for a checkout, and notes the checkout on the row after", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press());
    const consent = fake.calls.indexOf("store.recordConsent");
    const session = fake.calls.indexOf("stripe.createCheckoutSession");
    const attach = fake.calls.indexOf("store.attachCheckoutSession");
    expect(consent).toBeGreaterThan(-1);
    expect(consent).toBeLessThan(session);
    expect(session).toBeLessThan(attach);
    expect(fake.store.consents[0].checkoutSessionId).toBe(fake.stripe.sessions[0].id);
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: the consent row holds who, the plan, the tier table's price, and the very words shown", async (lookupKey, plan) => {
    const fake = fakeBilling();
    const at = fake.clock.peek();
    await startCheckoutFor(fake.deps, press({ lookupKey }));
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.store.consents[0]).toMatchObject({
      clerkUserId: USER,
      kind: "new",
      tier: plan.tier,
      interval: plan.interval,
      amountCents: TIER_PRICE_CENTS[plan.tier][plan.interval],
      currency: "usd",
      wordsVersion: NORMAL_VERSION,
      words: agreementText(lookupKey, TERMS_DAY),
    });
    expect(fake.store.consents[0].createdAt.getTime()).toBeGreaterThanOrEqual(at.getTime());
  });

  it("the checkout carries the consent row's id twice, the account's id, the plan's own price and the row's id as its idempotency key", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press({ lookupKey: "high_year", returnPath: "/design/fins" }));
    const [session] = fake.stripe.sessions;
    const [consent] = fake.store.consents;
    expect(session.params.metadata).toEqual({ consent_id: consent.id, clerk_user_id: USER });
    expect(session.params.subscription_data.metadata).toEqual({ consent_id: consent.id, clerk_user_id: USER });
    expect(session.params.client_reference_id).toBe(USER);
    expect(session.params.line_items).toEqual([{ price: "price_fake_high_year", quantity: 1 }]);
    expect(session.idempotencyKey).toBe(`checkout:${consent.id}`);
    expect(session.params.success_url).toBe("http://localhost:3000/design/fins?plan=welcome");
    expect(refusedParamsIn(session.params)).toEqual([]);
  });

  it("no checkout without a consent id: when the row can't be written, Stripe is never asked for one", async () => {
    const fake = fakeBilling();
    fake.store.failNext("recordConsent", new Error("the consent row was not written"));
    await expect(startCheckoutFor(fake.deps, press())).rejects.toThrow("the consent row was not written");
    expect(fake.calls).not.toContain("stripe.createCheckoutSession");
    expect(fake.stripe.sessions).toEqual([]);
  });

  it("every checkout ever made names a consent row that exists", async () => {
    const fake = fakeBilling();
    for (const lookupKey of OFFERED_LOOKUP_KEYS) await startCheckoutFor(fake.deps, press({ lookupKey }));
    expect(fake.stripe.sessions).toHaveLength(4);
    for (const session of fake.stripe.sessions) {
      const consent = fake.store.consents.find((row) => row.id === session.params.metadata.consent_id);
      expect(consent, session.id).toBeDefined();
      expect(consent!.checkoutSessionId).toBe(session.id);
    }
  });

  it("when Stripe fails to make the checkout, the yes that was given stays on record with no checkout noted", async () => {
    const fake = fakeBilling();
    fake.stripe.failNext("createCheckoutSession", new Error("Stripe is down"));
    await expect(startCheckoutFor(fake.deps, press())).rejects.toThrow("Stripe is down");
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.store.consents[0].checkoutSessionId).toBeNull();
  });

  it("a checkout Stripe gives no address for is not a place to send anyone", async () => {
    const fake = fakeBilling();
    const real = fake.deps.stripe.createCheckoutSession;
    fake.deps.stripe.createCheckoutSession = async (params, key) => ({ ...(await real(params, key)), url: null });
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "no-address" });
  });
});

describe("one customer per account", () => {
  it("the first press makes the customer, by a key made of the account's id, and stores it", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press());
    expect(fake.stripe.customers).toHaveLength(1);
    expect(fake.stripe.customers[0]).toMatchObject({ clerkUserId: USER, idempotencyKey: `customer:${USER}` });
    expect(fake.store.rows.get(USER)!.stripeCustomerId).toBe(fake.stripe.customers[0].id);
    expect(fake.stripe.sessions[0].customer).toBe(fake.stripe.customers[0].id);
  });

  it("a second press uses the stored customer and makes no other", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press());
    await startCheckoutFor(fake.deps, press({ lookupKey: "high_month" }));
    expect(fake.stripe.customers).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "stripe.createCustomer")).toHaveLength(1);
    expect(new Set(fake.stripe.sessions.map((session) => session.customer)).size).toBe(1);
  });

  it("an account that already has a record (a grant) keeps it, and gains the customer beside it", async () => {
    const fake = fakeBilling();
    fake.store.addRow(USER, { grantTier: "low" });
    await startCheckoutFor(fake.deps, press({ lookupKey: "high_month" }));
    expect(fake.store.rows.get(USER)).toMatchObject({ grantTier: "low", stripeCustomerId: fake.stripe.customers[0].id });
  });

  it("two tabs at once: the customer stored first is the one both use", async () => {
    const fake = fakeBilling();
    const theOtherTabs = fake.stripe.addCustomer(USER);
    fake.store.raceCustomer(USER, theOtherTabs);
    await startCheckoutFor(fake.deps, press());
    expect(fake.store.rows.get(USER)!.stripeCustomerId).toBe(theOtherTabs);
    expect(fake.stripe.sessions[0].customer).toBe(theOtherTabs);
  });

  // Changed in the open by Phase 32 (plan 32-02, D-08): the record here used to hold a LIVE plan. Now only a record
  // with no live plan has its customer replaced; over a live one the press is refused (the cases after this one).
  it.each([[null], ["canceled"]])("a stored customer Stripe no longer has, on a record with no live plan (%s), is replaced by a new one, under a new key, and the old plan's copy is emptied", async (paidStatus) => {
    const fake = fakeBilling();
    const gone = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: gone, paidTier: "high", paidStatus, stripeSubscriptionId: "sub_of_the_gone_customer" });
    fake.stripe.loseCustomer(gone);

    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("go");
    const made = fake.stripe.customers.at(-1)!;
    expect(made.id).not.toBe(gone);
    expect(made.idempotencyKey).toBe(`customer:${USER}:after:${gone}`);
    expect(fake.store.rows.get(USER)).toMatchObject({ stripeCustomerId: made.id, paidTier: null, paidStatus: null, stripeSubscriptionId: null });
    expect(fake.stripe.sessions[0].customer).toBe(made.id);
  });

  // 29-SECURITY UF-10. "No such customer" is also what Stripe answers a key of the wrong kind or of another account.
  it.each(LIVE_STATUSES)("a stored customer Stripe does not know, on a record that holds a live plan (%s): the press is refused, nothing is made at Stripe and the record is as it was", async (paidStatus) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const lookupKey of ["low_month", "high_year"]) {
      const fake = fakeBilling();
      const unseen = fake.stripe.addCustomer(USER);
      fake.store.addRow(USER, { stripeCustomerId: unseen, paidTier: "low", paidInterval: "month", paidStatus, paidPlanCount: 1, stripeSubscriptionId: "sub_this_key_cannot_see" });
      fake.stripe.loseCustomer(unseen);
      const before = structuredClone(fake.store.rows.get(USER));

      await expect(startCheckoutFor(fake.deps, press({ lookupKey }))).rejects.toThrow(
        new Error("checkout not started: Stripe does not know this customer, and the record holds a live plan"),
      );
      expect(fake.store.rows.get(USER)).toEqual(before);
      expect(fake.calls).toEqual(["store.rowOfOwner", "stripe.customerExists"]);
      expect(fake.stripe.customers).toHaveLength(1);
      expect(fake.stripe.sessions).toEqual([]);
      expect(fake.store.consents).toEqual([]);
      expect(fake.notes).toEqual([]);
    }
    const line = "billing: a checkout was not started, because Stripe does not know this customer and the record holds a live plan; nothing was changed";
    expect(logged.mock.calls).toEqual([[line], [line]]);
    logged.mockRestore();
  });

  it("a stored customer Stripe still has is not made again", async () => {
    const fake = fakeBilling();
    const stored = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: stored });
    await startCheckoutFor(fake.deps, press());
    expect(fake.calls).not.toContain("stripe.createCustomer");
    expect(fake.stripe.sessions[0].customer).toBe(stored);
  });
});

describe("never two plans", () => {
  /** An account whose customer has one plan in this state, which the record has never heard of. */
  function withAPlan(status: string, since: Date | null = null) {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId });
    const paid = status === "active" || status === "trialing";
    const invoice = { status: paid ? "paid" : "open", created: seconds(since ?? fake.clock.peek()) };
    fake.stripe.addSubscription(customerId, { status, latest_invoice: invoice });
    return fake;
  }

  it("the five live statuses are the ones checked", () => {
    expect([...LIVE_STATUSES]).toEqual(["active", "past_due", "trialing", "incomplete", "unpaid"]);
    expect(CARD_GRACE_DAYS).toBe(14);
  });

  it.each([
    ["active", null, true],
    ["trialing", null, true],
    ["past_due", 2, true],
    ["past_due", 14, false],
    ["unpaid", null, false],
    // `incomplete` stood here, answered "they have a plan, waiting on a payment". 29-REVIEW WR-02 changed that on
    // purpose: an unfinished first payment is no plan to wait on, and it has its own tests further down.
  ] as const)("a plan that is %s (first failed %s days ago): they have a plan, and unlocked is %s", async (status, daysAgo, unlocked) => {
    const base = fakeBilling().clock.peek();
    const fake = withAPlan(status, daysAgo === null ? null : new Date(base.getTime() - daysAgo * DAY));
    // A stored plan that was paid for and then failed: the record holds its tier, so only the 14 days decide.
    if (status === "past_due") Object.assign(fake.store.rows.get(USER)!, { paidTier: "low", paidStatus: "active", stripeSubscriptionId: fake.stripe.subscriptions[0].id });

    expect(await startCheckoutFor(fake.deps, press({ lookupKey: "high_year" }))).toEqual({ kind: "have-plan", unlocked });
    // Nothing was agreed to and nothing was sold.
    expect(fake.store.consents).toEqual([]);
    expect(fake.stripe.sessions).toEqual([]);
    expect(fake.calls).not.toContain("stripe.createCheckoutSession");
  });

  it.each(LIVE_STATUSES.map((status) => [status]))("for a plan that is %s, what Stripe says is written before the answer is given", async (status) => {
    const fake = withAPlan(status);
    await startCheckoutFor(fake.deps, press());
    expect(fake.calls).toContain("store.writePaidFacts");
    expect(fake.store.rows.get(USER)).toMatchObject({ paidStatus: status, paidPlanCount: 1 });
    expect(fake.store.rows.get(USER)!.billingSyncedAt).not.toBeNull();
  });

  it("a shaper who paid and whose news never arrived is unlocked by the press itself", async () => {
    const fake = withAPlan("active");
    expect(fake.store.rows.get(USER)!.paidTier).toBeNull();
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "have-plan", unlocked: true });
    expect(fake.store.rows.get(USER)).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("a plan that ended does not stand in the way of buying again", async () => {
    const fake = withAPlan("canceled");
    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("go");
    expect(fake.stripe.sessions).toHaveLength(1);
  });

  it("a second tab's press closes the first tab's open checkout, so only one can be paid", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press());
    fake.clock.advance(5000);
    await startCheckoutFor(fake.deps, press());
    expect(fake.stripe.sessions.map((session) => session.status)).toEqual(["expired", "open"]);
  });

  it("only older checkouts are closed: a newer one, from a tab that pressed a moment later, is left alone", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press());
    const [first] = fake.stripe.sessions;
    // A tab that pressed a moment later already has its checkout by the time this one looks.
    const real = fake.deps.stripe.openCheckoutSessions;
    fake.deps.stripe.openCheckoutSessions = async (customerId) => [...(await real(customerId)), { id: "cs_fake_9999", url: "https://checkout.stripe.example/later", created: first.created + 3600 }];
    fake.clock.advance(5000);
    await startCheckoutFor(fake.deps, press());
    expect(fake.calls.filter((call) => call === "stripe.expireCheckoutSession")).toHaveLength(1);
    expect(first.status).toBe("expired");
  });

  it("of two made in the same second, exactly one survives: the one with the higher id", async () => {
    const fake = fakeBilling();
    const twin = { id: "", created: 0 };
    const real = fake.deps.stripe.openCheckoutSessions;
    const expired: string[] = [];
    fake.deps.stripe.expireCheckoutSession = async (id) => void expired.push(id);

    // Seen from the lower id: the twin is newer, and is left alone.
    fake.deps.stripe.openCheckoutSessions = async (customerId) => {
      const mine = (await real(customerId)).at(-1)!;
      Object.assign(twin, { id: `${mine.id}_z`, created: mine.created });
      return [mine, { ...twin, url: null }];
    };
    await startCheckoutFor(fake.deps, press());
    expect(expired).toEqual([]);

    // Seen from the higher id: the twin is older, and is closed.
    fake.deps.stripe.openCheckoutSessions = async (customerId) => {
      const mine = (await real(customerId)).at(-1)!;
      return [mine, { id: mine.id.slice(0, -1), url: null, created: mine.created }];
    };
    await startCheckoutFor(fake.deps, press());
    expect(expired).toHaveLength(1);
  });

  it("an older checkout that can't be closed (it was paid or closed a moment ago) does not stop this one", async () => {
    const fake = fakeBilling();
    await startCheckoutFor(fake.deps, press());
    fake.clock.advance(5000);
    fake.stripe.failNext("expireCheckoutSession", new Error("only an open checkout can be expired"));
    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("go");
  });
});

describe("an unfinished first payment never locks Choose (29-REVIEW WR-02)", () => {
  /** A shaper whose card was declined on Stripe's page a moment ago: the checkout is still open, its plan waits. */
  async function declined(options: { closesSlowly?: boolean } = {}) {
    const fake = fakeBilling();
    const first = await startCheckoutFor(fake.deps, press());
    expect(first.kind).toBe("go");
    const session = fake.stripe.sessions[0];
    const waiting = fake.stripe.declineFirstPayment(session.id, options);
    fake.calls.length = 0;
    return { fake, session, waiting };
  }
  const row = (fake: FakeBilling) => fake.store.rows.get(USER)!;

  it("only an account whose every live plan is incomplete counts as unfinished", () => {
    const plan = (status: string) => ({ ...fakeBilling().stripe.addSubscription("cus_made-up", { status }) });
    expect(onlyUnfinishedPlans([])).toBe(false);
    expect(onlyUnfinishedPlans([plan("incomplete")])).toBe(true);
    expect(onlyUnfinishedPlans([plan("incomplete"), plan("incomplete")])).toBe(true);
    expect(onlyUnfinishedPlans([plan("incomplete"), plan("canceled"), plan("incomplete_expired")])).toBe(true);
    expect(onlyUnfinishedPlans([plan("canceled")])).toBe(false);
    for (const status of LIVE_STATUSES.filter((live) => live !== "incomplete")) {
      expect(onlyUnfinishedPlans([plan(status)]), status).toBe(false);
      expect(onlyUnfinishedPlans([plan("incomplete"), plan(status)]), status).toBe(false);
    }
  });

  it("a declined card with its checkout still open: the checkout is expired, Stripe drops the plan, and the press starts a new checkout", async () => {
    const { fake, session, waiting } = await declined();
    const answer = await startCheckoutFor(fake.deps, press({ lookupKey: "high_year" }));
    expect(answer.kind).toBe("go");
    expect(session.status).toBe("expired");
    expect(waiting.status).toBe("incomplete_expired");
    expect(fake.stripe.sessions).toHaveLength(2);
    expect(fake.stripe.sessions[1]).toMatchObject({ status: "open" });
    expect(fake.store.consents).toHaveLength(2);
  });

  it("in this order: the plans, the open checkouts, the expiry, the plans again; then the limit, the price, the yes, and only then the checkout", async () => {
    const { fake } = await declined();
    await startCheckoutFor(fake.deps, press());
    const order = fake.calls.filter((call) => /listSubscriptions|openCheckoutSessions|expireCheckoutSession|recentConsentCount|activePrices|recordConsent|createCheckoutSession/.test(call));
    expect(order).toEqual([
      "stripe.listSubscriptions",
      "stripe.openCheckoutSessions",
      "stripe.expireCheckoutSession",
      "stripe.listSubscriptions",
      "store.recentConsentCount",
      "stripe.activePrices",
      "store.recordConsent",
      "stripe.createCheckoutSession",
      // The checkouts older than the new one are closed, as on every press: there are none left.
      "stripe.openCheckoutSessions",
    ]);
  });

  it("Stripe is still closing it: unfinished, which starts nothing and stores no yes", async () => {
    const { fake, session, waiting } = await declined({ closesSlowly: true });
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "unfinished" });
    expect(session.status).toBe("expired");
    expect(waiting.status).toBe("incomplete");
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.stripe.sessions).toHaveLength(1);
    expect(fake.calls).not.toContain("stripe.createCheckoutSession");
    expect(fake.calls).not.toContain("store.recordConsent");
    // What Stripe says is written all the same, and it unlocks nothing.
    expect(row(fake)).toMatchObject({ paidStatus: "incomplete", paidTier: null, paidPlanCount: 1 });
    expect(fake.notes).toEqual([]);
  });

  it("a few minutes later Stripe has closed it, and the same press goes through", async () => {
    const { fake, waiting } = await declined({ closesSlowly: true });
    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("unfinished");
    Object.assign(waiting, { status: "incomplete_expired" });
    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("go");
  });

  it("an unfinished plan with no checkout left open (it ran out on its own): unfinished, and nothing is expired", async () => {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId });
    fake.stripe.addSubscription(customerId, { status: "incomplete", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "unfinished" });
    expect(fake.calls).not.toContain("stripe.expireCheckoutSession");
    expect(fake.store.consents).toEqual([]);
  });

  it("paid that very second, so the checkout can't be expired: they have a plan, it is unlocked, and nothing more is sold", async () => {
    const { fake, session, waiting } = await declined();
    const expire = fake.deps.stripe.expireCheckoutSession;
    fake.deps.stripe.expireCheckoutSession = async (id) => {
      // The bank's check came through as the press arrived: the checkout is complete and its plan is paid.
      session.status = "complete";
      Object.assign(waiting, { status: "active", latest_invoice: { status: "paid", created: seconds(fake.clock.peek()) } });
      return expire(id);
    };
    expect(await startCheckoutFor(fake.deps, press({ lookupKey: "high_year" }))).toEqual({ kind: "have-plan", unlocked: true });
    expect(waiting.status).toBe("active");
    expect(fake.stripe.sessions).toHaveLength(1);
    expect(row(fake)).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("a paid plan beside an unfinished one: they have a plan, as before, and no checkout of theirs is expired by this", async () => {
    const { fake, session } = await declined();
    fake.stripe.addSubscription(session.customer, { lookupKey: "low_month" });
    // Unlocked: the paid plan governs over the unfinished one (29-REVIEW WR-03).
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "have-plan", unlocked: true });
    expect(session.status).toBe("open");
    expect(fake.calls).not.toContain("stripe.expireCheckoutSession");
  });

  it("the limit of starts in an hour still holds after an unfinished payment is cleared, and unfinished itself uses none up", async () => {
    const { fake } = await declined({ closesSlowly: true });
    for (let press_ = 0; press_ < 5; press_ += 1) expect((await startCheckoutFor(fake.deps, press())).kind).toBe("unfinished");
    expect(fake.store.consents).toHaveLength(1);

    const cleared = await declined();
    for (let more = 1; more < MAX_CONSENTS_AN_HOUR; more += 1) {
      cleared.fake.store.consents.push({ ...cleared.fake.store.consents[0], id: `consent_made-up_${more}` });
    }
    expect(await startCheckoutFor(cleared.fake.deps, press())).toEqual({ kind: "too-many" });
    expect(cleared.fake.stripe.sessions.filter((one) => one.status === "open")).toEqual([]);
  });

  it("the unfinished plan is never cancelled and its bill never voided here: the file holds no way to do either", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const code = readFileSync(resolve(process.cwd(), "lib/billing/checkout.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    expect(code).not.toMatch(/cancelSubscription|subscriptions\.cancel|voidInvoice|invoices?\.void|\bending\b/);
    const { fake, waiting } = await declined({ closesSlowly: true });
    await startCheckoutFor(fake.deps, press());
    expect(waiting).toMatchObject({ status: "incomplete", canceled_at: null, ended_at: null });
  });
});

describe("no more than ten starts in an hour", () => {
  it("the tenth press in an hour is the last one answered with a checkout", async () => {
    const fake = fakeBilling();
    expect(MAX_CONSENTS_AN_HOUR).toBe(10);
    for (let at = 0; at < 10; at += 1) expect((await startCheckoutFor(fake.deps, press())).kind, `press ${at + 1}`).toBe("go");
    const calls = fake.calls.length;
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "too-many" });
    expect(fake.store.consents).toHaveLength(10);
    expect(fake.stripe.sessions).toHaveLength(10);
    expect(fake.calls.slice(calls)).not.toContain("stripe.createCheckoutSession");
    expect(fake.calls.slice(calls)).not.toContain("store.recordConsent");
  });

  it("an hour later they can start again", async () => {
    const fake = fakeBilling();
    for (let at = 0; at < 10; at += 1) await startCheckoutFor(fake.deps, press());
    fake.clock.advance(60 * 60 * 1000);
    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("go");
  });

  it("another account's starts are not counted against this one", async () => {
    const fake = fakeBilling();
    for (let at = 0; at < 10; at += 1) await startCheckoutFor(fake.deps, press({ clerkUserId: "user_someone_else" }));
    expect((await startCheckoutFor(fake.deps, press())).kind).toBe("go");
  });
});

describe("the price is Stripe's, checked against the tier table", () => {
  const plan = OFFERED_PLANS[0];
  const right = { id: "price_test", active: true, currency: STRIPE_CURRENCY, unit_amount: plan.cents, product: "shaper_low", interval: "month" };

  it("the one active price with the plan's own amount, in dollars, on the plan's product, by the plan's interval, is the price", () => {
    expect(priceForPlan([right], plan)).toEqual(right);
  });

  it.each([
    ["an amount a cent off", { unit_amount: plan.cents + 1 }],
    ["the founders' half amount", { unit_amount: plan.cents / 2 }],
    ["no amount", { unit_amount: null }],
    ["another currency", { currency: "eur" }],
    ["the other tier's product", { product: "shaper_high" }],
    ["a product that is not ours", { product: "prod_someone_elses" }],
    ["the other interval", { interval: "year" }],
    ["a price charged once", { interval: null }],
    ["a price that is not active", { active: false }],
  ])("%s is not the price", (_name, change) => {
    expect(priceForPlan([{ ...right, ...change }], plan)).toBeNull();
  });

  it("no price, or two active prices under the one key, is not a price", () => {
    expect(priceForPlan([], plan)).toBeNull();
    expect(priceForPlan([right, { ...right, id: "price_another" }], plan)).toBeNull();
  });

  it.each([
    ["an amount that differs from the tier table", { unit_amount: 599 }],
    ["another currency", { currency: "eur" }],
    ["the other tier's product", { product: "shaper_high" }],
  ])("Stripe's price with %s: nothing is agreed to on record and nothing is sold", async (_name, change) => {
    const fake = fakeBilling();
    Object.assign(fake.stripe.prices.find((price) => price.lookupKey === "low_month")!, change);
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "price-mismatch" });
    expect(fake.store.consents).toEqual([]);
    expect(fake.stripe.sessions).toEqual([]);
  });

  it("Stripe has no active price under the key: nothing is sold", async () => {
    const fake = fakeBilling();
    fake.stripe.prices.find((price) => price.lookupKey === "low_month")!.active = false;
    expect(await startCheckoutFor(fake.deps, press())).toEqual({ kind: "price-mismatch" });
    expect(fake.stripe.sessions).toEqual([]);
  });
});

describe("an early user's offer: the server alone picks the price (Phase 30, D-03, T-30-06)", () => {
  /** The launch moment, ten days before the fake's clock starts: the free month and the 60 days are both open. */
  const LAUNCH = new Date(FAKE_START.getTime() - 10 * DAY);
  const record = (over: Partial<AccountRecord> = {}): AccountRecord => ({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, ...over });
  /** Where an early user with nothing else on their record stands `days` after launch, by the reader's own rule. */
  const standingAt = (days: number, over: Partial<AccountRecord> = {}) => earlyStanding(record(over), new Date(LAUNCH.getTime() + days * DAY));
  const IN_FREE_MONTH = standingAt(10)!;
  const AFTER_FREE_MONTH = standingAt(40)!;
  const AFTER_60 = standingAt(70)!;
  const founders = (plan: OfferedPlan) => PRICES.find((price) => price.set === "founders" && price.tier === plan.tier && price.interval === plan.interval)!;
  /** The day the free month ends, where the shaper is: the day a plan bought in it is first paid for (D-24). */
  const FIRST_PAYMENT_DAY = planDayText(IN_FREE_MONTH.freeMonthEnds!, ZONE)!;
  /**
   * What the early user's words are made from. In the free month, ten days in, the first payment waits for the month's
   * end, so the words name that day (D-24); after it they name no day.
   */
  const said = (plan: OfferedPlan, freeMonth: boolean) => ({
    lookupKey: plan.lookupKey,
    earlyCents: founders(plan).cents,
    usualCents: plan.cents,
    freeMonth,
    termsDay: TERMS_DAY,
    // Only the plan the free month gives waits; the plan above it is paid for today and opens then (32-CONTEXT D-14).
    firstPaymentDay: freeMonth && plan.tier === "low" ? FIRST_PAYMENT_DAY : null,
    paysToday: freeMonth && plan.tier === "high",
  });

  it("the three standings are what their names say", () => {
    expect(IN_FREE_MONTH.freeUntil).not.toBeNull();
    expect(IN_FREE_MONTH.freeMonthEnds).toEqual(IN_FREE_MONTH.freeUntil);
    expect(AFTER_FREE_MONTH.freeMonthEnds).toBeNull();
    expect(IN_FREE_MONTH.halfPriceUntil).not.toBeNull();
    expect(AFTER_FREE_MONTH).toMatchObject({ freeUntil: null, halfPriceEndedAt: null });
    expect(AFTER_FREE_MONTH.halfPriceUntil).not.toBeNull();
    expect(AFTER_60).toMatchObject({ freeUntil: null, halfPriceUntil: null });
    expect(AFTER_60.halfPriceEndedAt).toEqual(new Date(LAUNCH.getTime() + HALF_PRICE_DAYS * DAY));
  });

  describe.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s", (_lookupKey, plan) => {
    it("inside the 60 days: the founders' price by the guard's key, the price list's cents, the early user's words and their version", () => {
      for (const [standing, freeMonth] of [
        [IN_FREE_MONTH, true],
        [AFTER_FREE_MONTH, false],
      ] as const) {
        const offer = checkoutOfferFor(plan, standing, TERMS_DAY, AT)!;
        expect(offer.lookupKey).toBe(founders(plan).lookupKey);
        expect(offer.cents).toBe(founders(plan).cents);
        expect(offer.cents).toBe(foundersCents(plan.tier, plan.interval));
        expect(offer.cents * 2).toBe(plan.cents);
        expect(offer.words).toEqual(earlyAgreementWords(said(plan, freeMonth)));
        expect(offer.text).toBe(earlyAgreementText(said(plan, freeMonth)));
        expect(offer.version).toBe(earlyAgreementVersion(said(plan, freeMonth)));
        // In the free month, with its end ten days off or more: for the plan the free month gives, nothing is paid
        // today and the day is named (D-24); the plan above it is paid for today and opens right away (D-14).
        // The charged-today line is left for the free month's last two hours.
        const whenPaid = plan.tier === "low" ? EARLY_COPY.payNothingToday(FIRST_PAYMENT_DAY) : EARLY_COPY.payTodayOpens(TIER_NAMES[plan.tier]);
        expect(offer.words.lines.includes(whenPaid)).toBe(freeMonth);
        expect(offer.words.lines).not.toContain(EARLY_COPY.chargedToday);
        expect(offer.firstPaymentAt).toEqual(freeMonth && plan.tier === "low" ? IN_FREE_MONTH.freeMonthEnds : null);
      }
    });

    it("everyone else: the plan's own key, the tier table's cents, the normal words and this build's version", () => {
      for (const standing of [null, undefined, AFTER_60, standingAt(-1), standingAt(HALF_PRICE_DAYS)]) {
        expect(checkoutOfferFor(plan, standing, TERMS_DAY)).toEqual({
          lookupKey: plan.lookupKey,
          cents: TIER_PRICE_CENTS[plan.tier][plan.interval],
          words: agreementWords(plan.lookupKey, TERMS_DAY),
          text: agreementText(plan.lookupKey, TERMS_DAY),
          version: NORMAL_VERSION,
          firstPaymentAt: null,
          // Plan 30-12 added this on purpose: the normal offer never takes the place of a plan.
          replacesLowerPlan: false,
        });
      }
    });

    it("a standing that is not the reader's own shape earns the normal price, never the half one", () => {
      for (const wrong of [{}, { halfPriceUntil: "2027-03-01T00:00:00.000Z" }, { halfPriceUntil: true }, { halfPriceUntil: new Date("never") }, "low-and-high", 1, true]) {
        expect(checkoutOfferFor(plan, wrong as unknown as EarlyStanding, TERMS_DAY)?.lookupKey, JSON.stringify(wrong)).toBe(plan.lookupKey);
      }
    });

    it("an early user's yes to the early words: Stripe is asked for the founders' price, and the yes is stored at its cents with its words", async () => {
      const fake = fakeBilling();
      const offer = checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY, AT)!;
      const outcome = await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: offer.version, early: IN_FREE_MONTH }));
      expect(outcome).toEqual({ kind: "go", url: fake.stripe.sessions[0].url });
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: `price_fake_${founders(plan).lookupKey}`, quantity: 1 }]);
      expect(fake.store.consents).toHaveLength(1);
      expect(fake.store.consents[0]).toMatchObject({
        clerkUserId: USER,
        kind: "new",
        tier: plan.tier,
        interval: plan.interval,
        amountCents: founders(plan).cents,
        currency: "usd",
        wordsVersion: offer.version,
        words: earlyAgreementText(said(plan, true)),
      });
      // The order of the steps is the one every purchase keeps: the yes is on record before Stripe is asked to sell.
      expect(fake.calls.indexOf("store.recordConsent")).toBeLessThan(fake.calls.indexOf("stripe.createCheckoutSession"));
      expect(refusedParamsIn(fake.stripe.sessions[0].params)).toEqual([]);
    });

    it("an early user's yes to the normal words is sent back the early words, unticked: nothing is asked or written", async () => {
      const fake = fakeBilling();
      const offer = checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY, AT)!;
      expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, early: IN_FREE_MONTH }))).toEqual({
        kind: "words-changed",
        words: offer.words,
        version: offer.version,
        why: "words",
        halfPriceEndedAt: null,
      });
      expectUntouched(fake);
    });

    it("the free month's words are not the words after it: a yes to either is sent back by an account that stands at the other", async () => {
      const inMonth = checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY, AT)!;
      const after = checkoutOfferFor(plan, AFTER_FREE_MONTH, TERMS_DAY)!;
      expect(inMonth.version).not.toBe(after.version);
      for (const [standing, sent, own] of [
        [AFTER_FREE_MONTH, inMonth, after],
        [IN_FREE_MONTH, after, inMonth],
      ] as const) {
        const fake = fakeBilling();
        // The free month ending under an open window changes a sentence, not the price: half price is still on offer.
        expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: sent.version, early: standing }))).toEqual({
          kind: "words-changed",
          words: own.words,
          version: own.version,
          why: "words",
          halfPriceEndedAt: null,
        });
        expectUntouched(fake);
      }
    });

    it("nobody is sold half price by sending an early version: not a stranger, not an early user past the 60 days, not one whose launch is still to come", async () => {
      // Every version an early user's words for this plan can have: nothing paid today with the day named (D-24), paid
      // today in the free month's last two hours, and after the free month.
      const earlyVersions = [
        checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY, AT)!.version,
        checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY)!.version,
        checkoutOfferFor(plan, AFTER_FREE_MONTH, TERMS_DAY)!.version,
      ];
      expect(new Set(earlyVersions).size).toBe(3);
      for (const early of [undefined, null, AFTER_60, standingAt(-1)]) {
        for (const wordsVersion of earlyVersions) {
          const fake = fakeBilling();
          // Only the early user whose 60 days have ended is told the price changed, with the day they ended. The others
          // were never offered half price, so there is no such day to tell them.
          const ended = early?.halfPriceEndedAt ?? null;
          expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion, early }))).toEqual({
            kind: "words-changed",
            words: agreementWords(plan.lookupKey, TERMS_DAY),
            version: NORMAL_VERSION,
            why: ended === null ? "words" : "price",
            halfPriceEndedAt: ended === null ? null : ended.toISOString(),
          });
          expectUntouched(fake);
        }
        // And their yes to the normal words is sold the normal price, at the tier table's cents.
        const fake = fakeBilling();
        expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, early }))).kind).toBe("go");
        expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: `price_fake_${plan.lookupKey}`, quantity: 1 }]);
        expect(fake.store.consents[0]).toMatchObject({ amountCents: plan.cents, wordsVersion: NORMAL_VERSION, words: agreementText(plan.lookupKey, TERMS_DAY) });
      }
    });

    it("an early user can still name only the four plans: a founders' key as the plan is an unknown plan", async () => {
      const fake = fakeBilling();
      const offer = checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY, AT)!;
      expect(await startCheckoutFor(fake.deps, press({ lookupKey: founders(plan).lookupKey, wordsVersion: offer.version, early: IN_FREE_MONTH }))).toEqual({ kind: "unknown-plan" });
      expectUntouched(fake);
    });

    it.each([
      ["a cent off", (cents: number) => cents + 1],
      ["the normal amount", (cents: number) => cents * 2],
      ["nothing", () => null],
    ])("Stripe's founders' price reads %s: nothing is agreed to on record and nothing is sold", async (_name, wrong) => {
      const fake = fakeBilling();
      const offer = checkoutOfferFor(plan, IN_FREE_MONTH, TERMS_DAY, AT)!;
      const price = fake.stripe.prices.find((one) => one.lookupKey === founders(plan).lookupKey)!;
      price.unit_amount = wrong(founders(plan).cents);
      expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion: offer.version, early: IN_FREE_MONTH }))).toEqual({ kind: "price-mismatch" });
      expect(fake.store.consents).toEqual([]);
      expect(fake.stripe.sessions).toEqual([]);
    });
  });

  it("an early user who already has a plan is told so, as anyone is: no second plan at any price", async () => {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId });
    fake.stripe.addSubscription(customerId);
    const offer = checkoutOfferFor(OFFERED_PLANS[0], AFTER_FREE_MONTH, TERMS_DAY)!;
    expect(await startCheckoutFor(fake.deps, press({ wordsVersion: offer.version, early: AFTER_FREE_MONTH }))).toEqual({ kind: "have-plan", unlocked: true });
    expect(fake.store.consents).toEqual([]);
    expect(fake.stripe.sessions).toEqual([]);
  });

  it("the limit of starts in an hour counts an early user's starts too", async () => {
    const fake = fakeBilling();
    const offer = checkoutOfferFor(OFFERED_PLANS[0], IN_FREE_MONTH, TERMS_DAY, AT)!;
    const go = () => startCheckoutFor(fake.deps, press({ wordsVersion: offer.version, early: IN_FREE_MONTH }));
    for (let n = 0; n < MAX_CONSENTS_AN_HOUR; n += 1) expect((await go()).kind, `press ${n + 1}`).toBe("go");
    expect(await go()).toEqual({ kind: "too-many" });
  });
});

describe("a price that changed under an open window is said to be the price (Phase 30, plan 30-02)", () => {
  const LAUNCH = new Date(FAKE_START.getTime() - 70 * DAY);
  const record = (over: Partial<AccountRecord> = {}): AccountRecord => ({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, ...over });
  /** Where an early user stands `days` after their launch moment. */
  const standingAt = (days: number) => earlyStanding(record(), new Date(LAUNCH.getTime() + days * DAY));
  const ENDED_AT = new Date(LAUNCH.getTime() + HALF_PRICE_DAYS * DAY);
  /** The two early versions of a plan's words: in the free month, and after it. */
  const earlyVersions = (plan: OfferedPlan) => [checkoutOfferFor(plan, standingAt(10), TERMS_DAY)!.version, checkoutOfferFor(plan, standingAt(40), TERMS_DAY)!.version];

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))(
    "%s: the early words sent after the 60 days ended are answered with why set to price, the day they ended, the normal words, and nothing stored or asked",
    async (_key, plan) => {
      for (const days of [HALF_PRICE_DAYS, 61, 70, 400]) {
        for (const wordsVersion of earlyVersions(plan)) {
          const fake = fakeBilling();
          expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion, early: standingAt(days) })), `${days} days`).toEqual({
            kind: "words-changed",
            words: agreementWords(plan.lookupKey, TERMS_DAY),
            version: NORMAL_VERSION,
            why: "price",
            halfPriceEndedAt: ENDED_AT.toISOString(),
          });
          expectUntouched(fake);
        }
      }
    },
  );

  it("one second before the 60 days end the same press is still sold half price; at their end it is told the price changed", async () => {
    const plan = OFFERED_PLANS[0];
    const justBefore = earlyStanding(record(), new Date(ENDED_AT.getTime() - 1000))!;
    const before = fakeBilling();
    const offer = checkoutOfferFor(plan, justBefore, TERMS_DAY)!;
    expect((await startCheckoutFor(before.deps, press({ wordsVersion: offer.version, early: justBefore }))).kind).toBe("go");
    expect(before.store.consents[0].amountCents).toBe(foundersCents(plan.tier, plan.interval));

    const after = fakeBilling();
    expect(await startCheckoutFor(after.deps, press({ wordsVersion: offer.version, early: earlyStanding(record(), ENDED_AT) }))).toMatchObject({ kind: "words-changed", why: "price" });
    expectUntouched(after);
  });

  it.each([
    ["an older build's version", () => "an-older-version"],
    ["no version", () => undefined],
    ["another plan's early version", () => earlyVersions(OFFERED_PLANS[3])[0]],
    ["a version in another shape", () => [earlyVersions(OFFERED_PLANS[0])[0]]],
  ])("past the 60 days, %s is a change of words, not of price: no day is named", async (_name, version) => {
    const fake = fakeBilling();
    expect(await startCheckoutFor(fake.deps, press({ lookupKey: OFFERED_PLANS[0].lookupKey, wordsVersion: version(), early: standingAt(70) }))).toEqual({
      kind: "words-changed",
      words: agreementWords(OFFERED_PLANS[0].lookupKey, TERMS_DAY),
      version: NORMAL_VERSION,
      why: "words",
      halfPriceEndedAt: null,
    });
    expectUntouched(fake);
  });

  it("the answer never carries a price, a founders' name for one, or anything but the words, their version, why and one day", async () => {
    const fake = fakeBilling();
    const answer = await startCheckoutFor(fake.deps, press({ wordsVersion: earlyVersions(OFFERED_PLANS[0])[0], early: standingAt(70) }));
    expect(Object.keys(answer).sort()).toEqual(["halfPriceEndedAt", "kind", "version", "why", "words"]);
    expect(JSON.stringify(answer)).not.toMatch(/founders|price_|cents/);
  });
});

describe("a plan started again by an early user (Phase 30, D-20)", () => {
  const LAUNCH = new Date(FAKE_START.getTime() - 40 * DAY);
  const founders = (plan: OfferedPlan) => PRICES.find((price) => price.set === "founders" && price.tier === plan.tier && price.interval === plan.interval)!;
  /** How a plan that has ended is kept on the record: by the status Stripe gave it as it ended. */
  const ENDED: [string, Partial<AccountRecord>][] = [
    ["cancelled and run out", { paidTier: "low", paidStatus: "canceled", paidPeriodEnd: new Date(FAKE_START.getTime() - 2 * DAY), paidCancelAt: new Date(FAKE_START.getTime() - 2 * DAY) }],
    ["ended after a failed card", { paidTier: "low", paidStatus: "unpaid", paidPeriodEnd: new Date(FAKE_START.getTime() - 20 * DAY), pastDueSince: new Date(FAKE_START.getTime() - 20 * DAY) }],
    ["refunded", { paidTier: "high", paidStatus: "canceled", paidPeriodEnd: new Date(FAKE_START.getTime() - 5 * DAY), refundedAt: new Date(FAKE_START.getTime() - 5 * DAY) } as Partial<AccountRecord>],
  ];
  const standing = (over: Partial<AccountRecord>, now: Date) => earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, ...over }, now);

  it.each(ENDED)("a plan %s inside the 60 days: the founders' key and its cents again, as at a first purchase", async (_how, over) => {
    const early = standing(over, FAKE_START)!;
    expect(early.halfPriceUntil).not.toBeNull();
    for (const plan of OFFERED_PLANS) {
      const offer = checkoutOfferFor(plan, early, TERMS_DAY)!;
      expect(offer.lookupKey).toBe(founders(plan).lookupKey);
      expect(offer.cents).toBe(founders(plan).cents);
      // And it is exactly the offer an early user who never had a plan is made on the same day.
      expect(offer).toEqual(checkoutOfferFor(plan, standing({}, FAKE_START), TERMS_DAY));
    }

    // The press itself: Stripe still holds the ended plan, which does not stand in the way, and the price is the founders'.
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId });
    fake.stripe.addSubscription(customerId, { status: "canceled" });
    const offer = checkoutOfferFor(OFFERED_PLANS[0], early, TERMS_DAY)!;
    expect((await startCheckoutFor(fake.deps, press({ wordsVersion: offer.version, early }))).kind).toBe("go");
    expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: `price_fake_${founders(OFFERED_PLANS[0]).lookupKey}`, quantity: 1 }]);
    expect(fake.store.consents[0]).toMatchObject({ amountCents: founders(OFFERED_PLANS[0]).cents, wordsVersion: offer.version });
  });

  it.each(ENDED)("the same record (a plan %s) after the 60 days: the normal key and the tier table's cents", async (_how, over) => {
    const late = new Date(LAUNCH.getTime() + (HALF_PRICE_DAYS + 1) * DAY);
    const early = standing(over, late)!;
    expect(early.halfPriceUntil).toBeNull();
    for (const plan of OFFERED_PLANS) {
      expect(checkoutOfferFor(plan, early, TERMS_DAY)).toMatchObject({ lookupKey: plan.lookupKey, cents: TIER_PRICE_CENTS[plan.tier][plan.interval], version: NORMAL_VERSION });
    }
    const fake = fakeBilling();
    expect((await startCheckoutFor(fake.deps, press({ early }))).kind).toBe("go");
    expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: "price_fake_low_month", quantity: 1 }]);
    expect(fake.store.consents[0]).toMatchObject({ amountCents: TIER_PRICE_CENTS.low.month, wordsVersion: NORMAL_VERSION });
  });
});

describe("an account held for good is never sold a plan (Phase 30, D-21, T-30-08)", () => {
  const LAUNCH = new Date(FAKE_START.getTime() - 10 * DAY);
  /** The site owner's own record: the top tier by a grant with no end date, and an early user's launch moment. */
  const OWNER: AccountRecord = { grantTier: "high", grantEndsAt: null, foundingLaunchAt: LAUNCH };
  const early = earlyStanding(OWNER, FAKE_START);
  const inside = earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH }, FAKE_START)!;

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: answered as already having the plan, whatever version is sent, with no yes stored and no checkout made", async (_key, plan) => {
    const versions = [NORMAL_VERSION, checkoutOfferFor(plan, inside, TERMS_DAY)!.version, checkoutOfferFor(plan, { ...inside, freeUntil: null }, TERMS_DAY)!.version, "an-older-version", undefined, null];
    for (const wordsVersion of versions) {
      for (const standing of [early, inside, null, undefined]) {
        const fake = fakeBilling();
        expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, wordsVersion, early: standing, heldForGood: true })), String(wordsVersion)).toEqual({ kind: "have-plan", unlocked: true });
        expectUntouched(fake);
      }
    }
  });

  it("with the box unticked too: nothing is sold to them, so nothing is asked of them", async () => {
    for (const agreed of [false, undefined, "true"]) {
      const fake = fakeBilling();
      expect(await startCheckoutFor(fake.deps, press({ agreed, heldForGood: true }))).toEqual({ kind: "have-plan", unlocked: true });
      expectUntouched(fake);
    }
  });

  it("a plan nobody offers is still an unknown plan, and a founders' key is still refused by name", async () => {
    for (const lookupKey of ["nothing", PRICES.find((price) => price.set === "founders")!.lookupKey, undefined]) {
      const fake = fakeBilling();
      expect(await startCheckoutFor(fake.deps, press({ lookupKey, heldForGood: true }))).toEqual({ kind: "unknown-plan" });
      expectUntouched(fake);
    }
  });

  it("only exactly true holds an account for good: anything else is sold a plan as before", async () => {
    for (const heldForGood of [false, undefined, null, "true", 1, {}]) {
      const fake = fakeBilling();
      expect((await startCheckoutFor(fake.deps, press({ heldForGood: heldForGood as unknown as boolean }))).kind, String(heldForGood)).toBe("go");
      expect(fake.store.consents).toHaveLength(1);
    }
  });

  it("the check comes before the yes is looked at and before anything is read: the file's own order", async () => {
    const fake = fakeBilling();
    fake.store.failNext("recordConsent", new Error("the consent row must never be written for this account"));
    fake.stripe.failNext("createCheckoutSession", new Error("no checkout must ever be made for this account"));
    expect(await startCheckoutFor(fake.deps, press({ heldForGood: true }))).toEqual({ kind: "have-plan", unlocked: true });
    expect(fake.calls).toEqual([]);
  });
});

describe("a plan bought in the free month: when Stripe is told to take the first payment (plan 30-11, D-24)", () => {
  const SECOND = 1000;
  const MINUTE = 60 * SECOND;
  const HOUR = 60 * MINUTE;
  /** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The free month ends Feb 5, 2027 at the same hour. */
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCH)!.freeUntil;
  const TEN_DAYS_IN = new Date(LAUNCH.getTime() + 10 * DAY);
  const { high: TOP } = TIER_NAMES;
  /** The sentences as the founder's page writes them, for a shaper in California. */
  const W1 = "You pay nothing today. Your plan starts Feb 5, 2027, when your free month ends.";
  const W2 = `You pay today, and the ${TOP} plan opens right away.`;
  const W3 = "I agree that my plan renews until I cancel, and I ask for it to start on Feb 5, 2027.";
  const W4 = "I agree that my plan renews until I cancel, and I ask for it to start now.";
  const W5 = "You pay today, and your free month ends today.";

  const planOf = (tier: "low" | "high", interval: "month" | "year") => OFFERED_PLANS.find((plan) => plan.tier === tier && plan.interval === interval)!;
  /** Where an early user stands at a moment, by the reader's own rule, for a launch moment and anything else on the record. */
  const standing = (now: Date, launch: Date = LAUNCH, over: Partial<AccountRecord> = {}) => earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: launch, ...over }, now);
  /** A pretend Stripe and record with the clock at `now`, holding one early user's row. */
  function at(now: Date, launch: Date = LAUNCH): FakeBilling {
    const fake = fakeBilling();
    fake.clock.set(now);
    fake.store.addRow(USER, { foundingLaunchAt: launch });
    return fake;
  }
  /** The offer the server makes this account at a moment, with its day written for a zone. */
  const offerAt = (plan: OfferedPlan, now: Date, launch: Date = LAUNCH, timeZone: string = ZONE) => checkoutOfferFor(plan, standing(now, launch), TERMS_DAY, { now, timeZone })!;
  /** A press at a moment, with the version of the words the server would show at that moment. */
  const pressAt = (plan: OfferedPlan, now: Date, launch: Date = LAUNCH, over: Partial<CheckoutInput> = {}) =>
    press({ lookupKey: plan.lookupKey, early: standing(now, launch), wordsVersion: offerAt(plan, now, launch).version, ...over });
  const sentPlan = (fake: FakeBilling) => fake.stripe.sessions[0].params.subscription_data;

  it.each([
    ["by the month", "month", 750],
    ["by the year", "year", 6000],
  ] as const)("the top plan %s: paid for today and open right away in the stored words, start-now beside the box, %i cents, and no first payment's moment sent to Stripe (32-CONTEXT D-14)", async (_name, interval, cents) => {
    const plan = planOf("high", interval);
    const fake = at(TEN_DAYS_IN);
    const offer = offerAt(plan, TEN_DAYS_IN);
    expect(offer.words.lines).toContain(W2);
    expect(offer.words.lines).not.toContain(W1);
    expect(offer.words.tick).toBe(W4);
    expect(offer.cents).toBe(cents);
    expect(offer.firstPaymentAt).toBeNull();
    expect(offer.text).not.toMatch(/nothing today/i);

    expect((await startCheckoutFor(fake.deps, pressAt(plan, TEN_DAYS_IN))).kind).toBe("go");
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.store.consents[0]).toMatchObject({ tier: "high", interval, amountCents: cents, wordsVersion: offer.version, words: offer.text });
    expect(fake.store.consents[0].words.split("\n")).toContain(W2);
    expect(fake.store.consents[0].words.split("\n").at(-1)).toBe(W4);
    expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: `price_fake_${lookupKeyFor("founders", "high", interval)}`, quantity: 1 }]);
    // Charged at the purchase: no first payment's moment, and nothing about part-charges.
    expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
    expect(JSON.stringify(fake.stripe.sessions[0].params)).not.toMatch(/trial/i);
  });

  it("the lower plan by the year: nothing paid today and the plan starts on the day, start-on-the-day beside the box, 2400 cents, and the first payment at the free month's end", async () => {
    const plan = planOf("low", "year");
    const fake = at(TEN_DAYS_IN);
    const offer = offerAt(plan, TEN_DAYS_IN);
    expect(offer.words.lines).toContain(W1);
    expect(offer.words.tick).toBe(W3);
    expect(offer.cents).toBe(2400);

    expect((await startCheckoutFor(fake.deps, pressAt(plan, TEN_DAYS_IN))).kind).toBe("go");
    expect(fake.store.consents[0]).toMatchObject({ tier: "low", interval: "year", amountCents: 2400, words: offer.text });
    expect(fake.store.consents[0].words.split("\n")).toContain(W1);
    expect(fake.store.consents[0].words.split("\n").at(-1)).toBe(W3);
    expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: `price_fake_${lookupKeyFor("founders", "low", "year")}`, quantity: 1 }]);
    expect(sentPlan(fake).billing_cycle_anchor).toBe(ENDS.getTime() / SECOND);
    expect(sentPlan(fake).proration_behavior).toBe("none");
  });

  it("every one of the four plans' checkouts, with or without a first payment that waits, sends none of the parameters Stripe refuses as the seller", async () => {
    for (const plan of OFFERED_PLANS) {
      for (const now of [TEN_DAYS_IN, new Date(ENDS.getTime() - MINUTE), new Date(ENDS.getTime() + DAY)]) {
        const fake = at(now);
        expect((await startCheckoutFor(fake.deps, pressAt(plan, now))).kind, `${plan.lookupKey} ${now.toISOString()}`).toBe("go");
        expect(refusedParamsIn(fake.stripe.sessions[0].params)).toEqual([]);
      }
    }
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s, two hours and one second before the free month's end: the lower plan's first payment waits for it, and the top plan is charged today in its own words", async (_key, plan) => {
    const now = new Date(ENDS.getTime() - 2 * HOUR - SECOND);
    const fake = at(now);
    const waits = plan.tier === "low";
    expect(offerAt(plan, now).firstPaymentAt).toEqual(waits ? ENDS : null);
    expect((await startCheckoutFor(fake.deps, pressAt(plan, now))).kind).toBe("go");
    if (waits) {
      expect(sentPlan(fake).billing_cycle_anchor).toBe(ENDS.getTime() / SECOND);
      expect(sentPlan(fake).proration_behavior).toBe("none");
    } else {
      expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
      expect(fake.store.consents[0].words.split("\n")).toContain(W2);
    }
    expect(fake.store.consents[0].words).not.toContain(W5);
  });

  describe.each([
    ["one second under two hours before the free month's end", ENDS.getTime() - 2 * HOUR + SECOND],
    ["one minute before the free month's end", ENDS.getTime() - MINUTE],
  ] as const)("%s", (_name, nowMs) => {
    const now = new Date(nowMs);

    it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: no first payment is set and no proration; the words say they pay today, and the plan is charged today at the early price", async (_key, plan) => {
      const fake = at(now);
      const offer = offerAt(plan, now);
      expect(offer.firstPaymentAt).toBeNull();
      expect(offer.words.lines).toContain(W5);
      expect(offer.words.lines.join(" ")).not.toMatch(/You pay nothing today/);
      expect(offer.words.tick).toBe(W4);
      expect(offer.cents).toBe(foundersCents(plan.tier, plan.interval));

      expect((await startCheckoutFor(fake.deps, pressAt(plan, now))).kind).toBe("go");
      expect(sentPlan(fake)).not.toHaveProperty("billing_cycle_anchor");
      expect(sentPlan(fake)).not.toHaveProperty("proration_behavior");
      expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
      expect(fake.store.consents[0]).toMatchObject({ amountCents: foundersCents(plan.tier, plan.interval), words: offer.text });
      expect(fake.store.consents[0].words.split("\n")).toContain(W5);
    });
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))(
    "%s: a window opened before the last two hours and pressed inside them is turned away as words that changed, with the pay-today words, and nothing is made at Stripe",
    async (_key, plan) => {
      const opened = new Date(ENDS.getTime() - 2 * HOUR - SECOND);
      const pressed = new Date(ENDS.getTime() - 2 * HOUR + SECOND);
      const shown = offerAt(plan, opened);
      const now = offerAt(plan, pressed);
      expect(shown.version).not.toBe(now.version);
      expect(now.words.lines).toContain(W5);

      const fake = at(pressed);
      expect(await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, early: standing(pressed), wordsVersion: shown.version }))).toEqual({
        kind: "words-changed",
        words: now.words,
        version: now.version,
        why: "words",
        halfPriceEndedAt: null,
      });
      expect(fake.calls).toEqual([]);
      expect(fake.store.consents).toEqual([]);
      expect(fake.stripe.sessions).toEqual([]);
      expect(fake.stripe.customers).toEqual([]);
    },
  );

  it("and the other way round: the pay-today words sent while the first payment still waits are turned away the same", async () => {
    const plan = planOf("low", "month");
    const fake = at(TEN_DAYS_IN);
    const stale = offerAt(plan, new Date(ENDS.getTime() - MINUTE));
    expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, early: standing(TEN_DAYS_IN), wordsVersion: stale.version }))).kind).toBe("words-changed");
    expect(fake.calls).toEqual([]);
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s after the free month, inside the 60 days: no first payment is set, and the words say nothing of today or of a free month", async (_key, plan) => {
    const now = new Date(ENDS.getTime() + DAY);
    const fake = at(now);
    const offer = offerAt(plan, now);
    expect(offer.firstPaymentAt).toBeNull();
    expect(offer.cents).toBe(foundersCents(plan.tier, plan.interval));
    expect(offer.text).not.toMatch(/You pay nothing today|You pay today|free month/);
    expect((await startCheckoutFor(fake.deps, pressAt(plan, now))).kind).toBe("go");
    expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s for an account that is not an early user's: no first payment is set, the normal words, the usual price", async (_key, plan) => {
    const fake = fakeBilling();
    fake.clock.set(TEN_DAYS_IN);
    for (const early of [null, undefined]) {
      const offer = checkoutOfferFor(plan, early, TERMS_DAY, { now: TEN_DAYS_IN, timeZone: ZONE })!;
      expect(offer).toMatchObject({ firstPaymentAt: null, version: NORMAL_VERSION, cents: plan.cents, lookupKey: plan.lookupKey });
    }
    expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey }))).kind).toBe("go");
    expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
    expect(fake.store.consents[0].amountCents).toBe(plan.cents);
  });

  it("an early user with a plan given to them that is still running in the free month: the first payment waits, like anyone's", async () => {
    const plan = planOf("low", "month");
    const given = standing(TEN_DAYS_IN, LAUNCH, { grantTier: "high", grantEndsAt: new Date(TEN_DAYS_IN.getTime() + 5 * DAY) })!;
    expect(given.freeMonthEnds).toEqual(ENDS);
    const offer = checkoutOfferFor(plan, given, TERMS_DAY, { now: TEN_DAYS_IN, timeZone: ZONE })!;
    expect(offer.firstPaymentAt).toEqual(ENDS);
    expect(offer.words.lines).toContain(W1);

    const fake = at(TEN_DAYS_IN);
    expect((await startCheckoutFor(fake.deps, press({ lookupKey: plan.lookupKey, early: given, wordsVersion: offer.version }))).kind).toBe("go");
    expect(sentPlan(fake).billing_cycle_anchor).toBe(ENDS.getTime() / SECOND);
  });

  it("the moment is rounded up: a free month ending 400 milliseconds past a second is sent as the next second, never the one before", async () => {
    const launch = new Date(LAUNCH.getTime() + 400);
    const ends = foundingDates(launch)!.freeUntil;
    expect(ends.getTime() % SECOND).toBe(400);
    const now = new Date(launch.getTime() + 10 * DAY);
    const plan = planOf("low", "month");
    const fake = at(now, launch);
    expect((await startCheckoutFor(fake.deps, pressAt(plan, now, launch))).kind).toBe("go");
    expect(sentPlan(fake).billing_cycle_anchor).toBe(Math.floor(ends.getTime() / SECOND) + 1);
    expect(sentPlan(fake).billing_cycle_anchor).toBe(firstPaymentSeconds(ends));
    expect(sentPlan(fake).billing_cycle_anchor! * SECOND).toBeGreaterThanOrEqual(ends.getTime());
  });

  it("the request itself: a first payment that waits adds its moment and no proration, and nothing else changes", () => {
    const input = { customerId: "cus_test", clerkUserId: USER, priceId: "price_test", consentId: "consent-test-id", origin: ORIGIN, returnPath: "/" as const, now: TEN_DAYS_IN };
    const today = buildCheckoutParams(input);
    const later = buildCheckoutParams({ ...input, firstPaymentAt: ENDS });
    expect(later).toEqual({ ...today, subscription_data: { ...today.subscription_data, billing_cycle_anchor: ENDS.getTime() / SECOND, proration_behavior: "none" } });
    expect(buildCheckoutParams({ ...input, firstPaymentAt: null })).toEqual(today);
    expect(refusedParamsIn(later)).toEqual([]);
    expect(JSON.stringify(later)).not.toMatch(/trial|unit_amount|price_data|currency|amount/);
  });

  it("a payment page stays open less long than the lead, with the moment the server takes to make it: the first payment's moment is never past while its page is open", () => {
    expect(CHECKOUT_OPEN_MINUTES * MINUTE + CHECKOUT_MAKING_MS).toBeLessThan(FIRST_PAYMENT_LEAD_MS);
    // The last moment a first payment still waits: the page made then closes well before the free month's end.
    const input = { customerId: "cus_test", clerkUserId: USER, priceId: "price_test", consentId: "consent-test-id", origin: ORIGIN, returnPath: "/" as const };
    const params = buildCheckoutParams({ ...input, now: new Date(ENDS.getTime() - FIRST_PAYMENT_LEAD_MS), firstPaymentAt: ENDS });
    expect(params.expires_at).toBeLessThan(params.subscription_data.billing_cycle_anchor!);
  });

  it("an offer made without a moment is charged at the purchase, and says so: the words and the charge always agree", () => {
    for (const plan of OFFERED_PLANS) {
      const offer = checkoutOfferFor(plan, standing(TEN_DAYS_IN), TERMS_DAY)!;
      expect(offer.firstPaymentAt, plan.lookupKey).toBeNull();
      expect(offer.words.lines, plan.lookupKey).toContain(W5);
      expect(offer.text).not.toMatch(/You pay nothing today/);
    }
  });

  it("the zone the browser names only writes the day: an invented one changes nothing that is sent to Stripe", async () => {
    const plan = planOf("low", "month");
    const fake = at(TEN_DAYS_IN);
    const invented = "Mars/Olympus_Mons";
    const offer = offerAt(plan, TEN_DAYS_IN, LAUNCH, invented);
    expect((await startCheckoutFor(fake.deps, pressAt(plan, TEN_DAYS_IN, LAUNCH, { timeZone: invented, wordsVersion: offer.version }))).kind).toBe("go");
    expect(sentPlan(fake).billing_cycle_anchor).toBe(ENDS.getTime() / SECOND);
    expect(fake.store.consents[0].amountCents).toBe(300);
  });

  describe("a date Stripe would refuse is answered not-yet, before any yes is stored and before anything is asked of Stripe", () => {
    // Only the plan that waits has a date to refuse. The top plan is charged at the purchase (32-CONTEXT D-14).
    const MONTHLY = [planOf("low", "month")];
    const YEARLY = [planOf("low", "year")];
    const NEVER_WAITS = [planOf("high", "month"), planOf("high", "year")];
    const launchOn = (day: number) => new Date(Date.UTC(2027, 0, day, 17, 0, 0));
    /** A later day of January, at an hour of the day in UTC. */
    const january = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2027, 0, day, hour, minute, 0));

    it.each([
      [28, [29, 30, 31]],
      [29, [30, 31]],
      [30, [31]],
    ] as const)("launched Jan %i at 9:00 AM Pacific: by the month on a later day of January before that hour is not yet; one minute after the hour it goes through", async (launchDay, laterDays) => {
      const launch = launchOn(launchDay);
      const ends = foundingDates(launch)!.freeUntil;
      expect(ends.toISOString()).toBe("2027-02-28T17:00:00.000Z");
      for (const day of laterDays) {
        for (const plan of MONTHLY) {
          for (const before of [january(day, 0), january(day, 9), january(day, 16, 59)]) {
            const fake = at(before, launch);
            expect(await startCheckoutFor(fake.deps, pressAt(plan, before, launch)), `${plan.lookupKey} ${before.toISOString()}`).toEqual({ kind: "not-yet" });
            expect(fake.calls).toEqual([]);
            expect(fake.store.consents).toEqual([]);
            expect(fake.stripe.sessions).toEqual([]);
            expect(fake.stripe.customers).toEqual([]);
          }
          const after = january(day, 17, 1);
          const fake = at(after, launch);
          expect((await startCheckoutFor(fake.deps, pressAt(plan, after, launch))).kind, `${plan.lookupKey} ${after.toISOString()}`).toBe("go");
          expect(sentPlan(fake).billing_cycle_anchor).toBe(ends.getTime() / SECOND);
        }
        // The top plan has no first payment's moment, so the same press goes through, charged that day.
        for (const plan of NEVER_WAITS) {
          const before = january(day, 9);
          const fake = at(before, launch);
          expect((await startCheckoutFor(fake.deps, pressAt(plan, before, launch))).kind, `${plan.lookupKey} ${before.toISOString()}`).toBe("go");
          expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
        }
        // By the year the same press goes through: a year on always reaches the free month's end.
        for (const plan of YEARLY) {
          const before = january(day, 9);
          const fake = at(before, launch);
          expect((await startCheckoutFor(fake.deps, pressAt(plan, before, launch))).kind, `${plan.lookupKey} ${before.toISOString()}`).toBe("go");
          expect(sentPlan(fake).billing_cycle_anchor).toBe(ends.getTime() / SECOND);
        }
      }
    });

    it.each([27, 31])("launched Jan %i at 9:00 AM Pacific: every purchase by the month goes through, at each hour of the free month", async (launchDay) => {
      const launch = launchOn(launchDay);
      const ends = foundingDates(launch)!.freeUntil;
      for (const plan of MONTHLY) {
        for (let ms = launch.getTime(); ms <= ends.getTime() - FIRST_PAYMENT_LEAD_MS; ms += 7 * HOUR) {
          const now = new Date(ms);
          const fake = at(now, launch);
          expect((await startCheckoutFor(fake.deps, pressAt(plan, now, launch))).kind, `${plan.lookupKey} ${now.toISOString()}`).toBe("go");
          expect(sentPlan(fake).billing_cycle_anchor).toBe(ends.getTime() / SECOND);
        }
      }
    });

    it("the answer comes after the words are checked and before the customer is looked up: a yes to other words is still turned away first", async () => {
      const launch = launchOn(28);
      const before = january(29, 9);
      const plan = planOf("low", "month");
      const fake = at(before, launch);
      expect((await startCheckoutFor(fake.deps, pressAt(plan, before, launch, { wordsVersion: NORMAL_VERSION }))).kind).toBe("words-changed");
      expect((await startCheckoutFor(fake.deps, pressAt(plan, before, launch, { agreed: false }))).kind).toBe("not-agreed");
      expect(fake.calls).toEqual([]);
    });

    it("in the free month's last two hours no first payment waits, so there is no date to refuse: the plan is charged that day", async () => {
      const launch = launchOn(28);
      const ends = foundingDates(launch)!.freeUntil;
      const now = new Date(ends.getTime() - MINUTE);
      const fake = at(now, launch);
      expect((await startCheckoutFor(fake.deps, pressAt(planOf("low", "month"), now, launch))).kind).toBe("go");
      expect(Object.keys(sentPlan(fake))).toEqual(["metadata"]);
    });
  });

  describe("the top plan in place of a lower plan not yet charged: what the server offers (plan 30-12)", () => {
    const W6 = EARLY_COPY.takesPlaceOf(TIER_NAMES.low);
    /** The record of an early user who bought a plan in the free month: in force, paid up to the month's end. */
    const holding = (paidTier: "low" | "high", over: Partial<AccountRecord> = {}): Partial<AccountRecord> => ({ paidTier, paidStatus: "active", paidPeriodEnd: ENDS, paidAmountCents: foundersCents(paidTier, "month"), ...over });
    const offerHolding = (plan: OfferedPlan, now: Date, record: Partial<AccountRecord>) => checkoutOfferFor(plan, standing(now, LAUNCH, record), TERMS_DAY, { now, timeZone: ZONE })!;

    it.each(["month", "year"] as const)("the top plan by the %s, for a record that holds the lower plan with its first payment ahead: the offer says it takes that plan's place, straight after saying they pay today and it opens right away", (interval) => {
      const offer = offerHolding(planOf("high", interval), TEN_DAYS_IN, holding("low"));
      expect(offer.replacesLowerPlan).toBe(true);
      expect(offer.words.lines.indexOf(W6)).toBe(offer.words.lines.indexOf(W2) + 1);
      expect(offer.text.split("\n")).toContain(W6);
      expect(offer.firstPaymentAt).toBeNull();
      expect(offer.cents).toBe(foundersCents("high", interval));
      // The same record with nothing held is offered the same plan without the sentence, under another version.
      const plain = offerAt(planOf("high", interval), TEN_DAYS_IN);
      expect(plain.replacesLowerPlan).toBe(false);
      expect(plain.words.lines).not.toContain(W6);
      expect(plain.version).not.toBe(offer.version);
    });

    it("a cancelled lower plan that is still live is taken the place of too", () => {
      expect(offerHolding(planOf("high", "month"), TEN_DAYS_IN, holding("low", { paidCancelAt: ENDS })).replacesLowerPlan).toBe(true);
    });

    it.each([
      ["the lower plan is the one pressed for", () => offerHolding(planOf("low", "month"), TEN_DAYS_IN, holding("low"))],
      ["the lower plan by the year is the one pressed for", () => offerHolding(planOf("low", "year"), TEN_DAYS_IN, holding("low"))],
      ["the record holds the top plan", () => offerHolding(planOf("high", "month"), TEN_DAYS_IN, holding("high"))],
      ["the record holds a plan that was charged", () => offerHolding(planOf("high", "month"), TEN_DAYS_IN, holding("low", { paidPeriodEnd: new Date(ENDS.getTime() + 30 * DAY) }))],
      ["the record's plan has a failed card", () => offerHolding(planOf("high", "month"), TEN_DAYS_IN, holding("low", { paidStatus: "past_due" }))],
      ["the free month's last two hours", () => offerHolding(planOf("high", "month"), new Date(ENDS.getTime() - HOUR), holding("low"))],
      ["the free month is over", () => offerHolding(planOf("high", "month"), new Date(ENDS.getTime() + DAY), holding("low", { paidPeriodEnd: new Date(ENDS.getTime() + 30 * DAY) }))],
      ["no moment is handed in", () => checkoutOfferFor(planOf("high", "month"), standing(TEN_DAYS_IN, LAUNCH, holding("low")), TERMS_DAY)!],
      ["the account is not an early user's", () => checkoutOfferFor(planOf("high", "month"), null, TERMS_DAY, { now: TEN_DAYS_IN, timeZone: ZONE })!],
    ] as const)("never when %s", (_name, offer) => {
      expect(offer().replacesLowerPlan).toBe(false);
      expect(offer().words.lines).not.toContain(W6);
    });

    it("the checkout's file holds no request that ends a plan: it makes a payment page and ends nothing", async () => {
      const { resolve } = await import("node:path");
      const code = readFileSync(resolve(process.cwd(), "lib/billing/checkout.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
      expect(code).not.toMatch(/cancelSubscription|subscriptions\.cancel|voidInvoice|invoices?\.void|\bending\b/);
    });
  });
});
