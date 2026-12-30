import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding, entitlementsFor, type AccountRecord } from "@/lib/entitlements/reader";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { priceText } from "@/lib/pricing/price-text";
import { fakeBilling, type FakeBilling, type FakeRow, type FakeSubscription } from "./__fixtures__/fake-billing";
import { BILLING_COPY, offeredPlanOf } from "./billing-copy";
import { checkoutOfferFor, startCheckoutFor, type CheckoutInput } from "./checkout";
import { EARLY_COPY, earlyAgreementVersion } from "./early-copy";
import { EARLY_USER_COPY, firstPaymentLine } from "./early-user-copy";
import { firstPaymentSeconds } from "./first-payment";
import { foundersCents } from "./founders-guard";
import { planViewDayText, planViewOf } from "./plan-view";
import { lookupKeyFor } from "./stripe-catalog";
import { syncFromStripe } from "./sync";

/**
 * A plan bought in the free month, the whole road (Phase 30, plan 30-11; D-24): the press, the checkout Stripe is asked
 * for, the purchase finished with nothing charged, the record, what the account may open, and what Your plan says.
 *
 * One path only, for keeps: an early user on the free month buys the lower paid plan by the month. The card is taken
 * that day and nothing is charged; Stripe is told to take the first payment at the moment the free month ends.
 *
 * Stripe and the record are the stand-ins in `__fixtures__/fake-billing.ts`. The pretend Stripe finishes the purchase
 * the way Stripe's own documents say it will (the plan in force, no bill, the first payment's moment kept). What the
 * real Stripe reports before that first payment has not been seen: the founder's sitting reads it back.
 */

const USER = "user_test_early_shaper";
const ORIGIN = "http://localhost:3000";
const DAY = 24 * 60 * 60 * 1000;
const ZONE = "America/Los_Angeles";

/** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The free month ends Feb 5, 2027 at the same hour. */
const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
const FREE_MONTH_ENDS = foundingDates(LAUNCH)!.freeUntil;
/** Ten days into the free month. */
const NOW = new Date(LAUNCH.getTime() + 10 * DAY);

/** The day the Terms of Service are dated, read from the real Terms page as the server reads it. Never typed here. */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;

const PLAN = offeredPlanOf("low_month")!;
const EARLY_CENTS = foundersCents("low", "month")!;

/** The two sentences the window carries for this purchase, as the founder's page writes them, for a shaper in California. */
const PAY_NOTHING_TODAY = "You pay nothing today. Your plan starts Feb 5, 2027, when your free month ends.";
const START_ON_THE_DAY = "I agree that my plan renews until I cancel, and I ask for it to start on Feb 5, 2027.";
/** And Your plan's line for a plan bought and not yet charged. */
const FIRST_PAYMENT_ON = "First payment on Feb 5, 2027, when your free month ends.";

/** A pretend Stripe and record holding one early user on the free month, with the clock at ten days in. */
function earlyUserOnTheFreeMonth(): FakeBilling {
  const fake = fakeBilling();
  fake.clock.set(NOW);
  fake.store.addRow(USER, { foundingLaunchAt: LAUNCH });
  return fake;
}

/** Where the account's own record stands as an early user, as the server reads it. */
const standingOf = (fake: FakeBilling, at: Date = fake.clock.peek()) => earlyStanding(fake.store.recordOf(USER), at);

/** The offer the server makes this account now, with its day written for a time zone. */
const offerOf = (fake: FakeBilling, timeZone: string = ZONE) => checkoutOfferFor(PLAN, standingOf(fake), TERMS_DAY, { now: fake.clock.peek(), timeZone })!;

function press(fake: FakeBilling, overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    clerkUserId: USER,
    lookupKey: PLAN.lookupKey,
    agreed: true,
    wordsVersion: offerOf(fake).version,
    origin: ORIGIN,
    returnPath: "/pricing",
    termsDay: TERMS_DAY,
    early: standingOf(fake),
    timeZone: ZONE,
    ...overrides,
  };
}

/** The purchase, pressed and finished on Stripe's page with nothing charged, then read back once. */
async function bought(): Promise<{ fake: FakeBilling; plan: FakeSubscription; customerId: string; row: FakeRow; record: AccountRecord }> {
  const fake = earlyUserOnTheFreeMonth();
  const outcome = await startCheckoutFor(fake.deps, press(fake));
  if (outcome.kind !== "go") throw new Error(`the press was answered ${outcome.kind}`);
  const [session] = fake.stripe.sessions;
  const plan = fake.stripe.pay(session.id);
  await syncFromStripe(fake.deps, session.customer);
  return { fake, plan, customerId: session.customer, row: fake.store.rows.get(USER)!, record: fake.store.recordOf(USER)! };
}

describe("the press: nothing is charged today, and Stripe is told to take the first payment when the free month ends", () => {
  it("the window's words for this account say so, with the day in the shaper's own time zone", () => {
    const offer = offerOf(earlyUserOnTheFreeMonth());
    expect(offer.words.lines).toContain(PAY_NOTHING_TODAY);
    expect(offer.words.lines).not.toContain(EARLY_COPY.chargedToday);
    expect(offer.words.tick).toBe(START_ON_THE_DAY);
    expect(offer.text).toContain(PAY_NOTHING_TODAY);
    expect(offer.text).toContain(START_ON_THE_DAY);
    expect(offer.cents).toBe(300);
    expect(offer.cents).toBe(EARLY_CENTS);
  });

  it("a yes to those words goes on to Stripe's page, at the early user's monthly price", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const outcome = await startCheckoutFor(fake.deps, press(fake));
    expect(outcome).toEqual({ kind: "go", url: fake.stripe.sessions[0].url });
    expect(fake.stripe.sessions).toHaveLength(1);
    expect(fake.stripe.sessions[0].params.line_items).toEqual([{ price: `price_fake_${lookupKeyFor("founders", "low", "month")}`, quantity: 1 }]);
  });

  it("the checkout carries a first payment at exactly the free month's end, in whole seconds, and no proration", async () => {
    const fake = earlyUserOnTheFreeMonth();
    await startCheckoutFor(fake.deps, press(fake));
    const { subscription_data: plan } = fake.stripe.sessions[0].params;
    expect(plan.billing_cycle_anchor).toBe(FREE_MONTH_ENDS.getTime() / 1000);
    expect(plan.billing_cycle_anchor).toBe(firstPaymentSeconds(FREE_MONTH_ENDS));
    expect(Number.isInteger(plan.billing_cycle_anchor)).toBe(true);
    expect(plan.proration_behavior).toBe("none");
  });

  it("it carries no trial: Stripe's page would say days free", async () => {
    const fake = earlyUserOnTheFreeMonth();
    await startCheckoutFor(fake.deps, press(fake));
    expect(JSON.stringify(fake.stripe.sessions[0].params)).not.toMatch(/trial/i);
  });

  it("the yes is stored at 300 cents, with the very words that were ticked", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const offer = offerOf(fake);
    await startCheckoutFor(fake.deps, press(fake));
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.store.consents[0]).toMatchObject({ clerkUserId: USER, kind: "new", tier: "low", interval: "month", amountCents: 300, currency: "usd", wordsVersion: offer.version, words: offer.text });
    expect(fake.store.consents[0].words).toContain(PAY_NOTHING_TODAY);
    expect(fake.store.consents[0].words).toContain(START_ON_THE_DAY);
    // The yes is on record before Stripe is asked to sell, as for every purchase.
    expect(fake.calls.indexOf("store.recordConsent")).toBeLessThan(fake.calls.indexOf("stripe.createCheckoutSession"));
  });

  it("a purchase after the free month carries neither: it is charged that day, as it always was", async () => {
    const fake = earlyUserOnTheFreeMonth();
    fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + DAY));
    expect((await startCheckoutFor(fake.deps, press(fake))).kind).toBe("go");
    const { subscription_data: plan } = fake.stripe.sessions[0].params;
    expect(plan).not.toHaveProperty("billing_cycle_anchor");
    expect(plan).not.toHaveProperty("proration_behavior");
    expect(fake.store.consents[0].words).not.toContain("You pay nothing today.");
  });
});

describe("a yes to any other words is turned away, with the right ones", () => {
  /** The early user's words for this plan as they read before the founder's ruling: charged today. */
  const said = { lookupKey: PLAN.lookupKey, earlyCents: EARLY_CENTS, usualCents: PLAN.cents, freeMonth: true, termsDay: TERMS_DAY };

  it.each([
    ["the old words, that they pay today", () => earlyAgreementVersion(said)!],
    ["the new words written for another day", () => earlyAgreementVersion({ ...said, firstPaymentDay: "Feb 6, 2027" })!],
    ["the new words as a shaper in Tokyo reads them", () => offerOf(earlyUserOnTheFreeMonth(), "Asia/Tokyo").version],
  ])("%s", async (_name, version) => {
    const fake = earlyUserOnTheFreeMonth();
    const offer = offerOf(fake);
    expect(version()).not.toBe(offer.version);
    expect(await startCheckoutFor(fake.deps, press(fake, { wordsVersion: version() }))).toEqual({
      kind: "words-changed",
      words: offer.words,
      version: offer.version,
      why: "words",
      halfPriceEndedAt: null,
    });
    // Nothing was asked of Stripe and no yes was stored.
    expect(fake.calls).toEqual([]);
    expect(fake.store.consents).toEqual([]);
    expect(fake.stripe.sessions).toEqual([]);
  });

  it("the day is written for the zone the browser named, and that zone is all the browser's part in it", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const tokyo = offerOf(fake, "Asia/Tokyo");
    expect(tokyo.words.lines).toContain("You pay nothing today. Your plan starts Feb 6, 2027, when your free month ends.");
    // Pressed from Tokyo with Tokyo's words: the same moment is sent to Stripe as from anywhere.
    expect((await startCheckoutFor(fake.deps, press(fake, { wordsVersion: tokyo.version, timeZone: "Asia/Tokyo" }))).kind).toBe("go");
    expect(fake.stripe.sessions[0].params.subscription_data.billing_cycle_anchor).toBe(FREE_MONTH_ENDS.getTime() / 1000);
  });
});

describe("the purchase finished: the plan is stored and held, though nothing has been paid", () => {
  it("the pretend Stripe finishes it as Stripe's documents say: in force, no bill, the first payment's moment ahead", async () => {
    const { plan } = await bought();
    expect(plan.status).toBe("active");
    expect(plan.latest_invoice).toBeNull();
    expect(plan.billing_cycle_anchor).toBe(FREE_MONTH_ENDS.getTime() / 1000);
  });

  it("after one sync the record holds the plan at 300 cents, paid up to the free month's end", async () => {
    const { row, plan } = await bought();
    expect(row).toMatchObject({ stripeSubscriptionId: plan.id, paidTier: "low", paidInterval: "month", paidStatus: "active", paidAmountCents: 300, paidCancelAt: null, pastDueSince: null });
    expect(row.paidPeriodEnd).toEqual(FREE_MONTH_ENDS);
  });

  it("what the account may open is the plan that was bought", async () => {
    const { fake, record } = await bought();
    expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: fake.clock.peek() }).tier).toBe("low");
  });

  it("the early standing no longer says the free month is what they are on, and carries the first payment's moment", async () => {
    const { fake } = await bought();
    const standing = standingOf(fake)!;
    expect(standing.freeUntil).toBeNull();
    expect(standing.firstPaymentAt).toEqual(FREE_MONTH_ENDS);
    // The free month is still open by the calendar, and half price can still be started.
    expect(standing.freeMonthEnds).toEqual(FREE_MONTH_ENDS);
    expect(standing.halfPriceUntil).not.toBeNull();
  });

  it("the founder is told of the new plan once, at the price it will charge", async () => {
    const { fake } = await bought();
    expect(fake.notes.map((note) => note.change)).toEqual([expect.objectContaining({ kind: "new-plan", tier: "low", interval: "month", amountCents: 300 })]);
  });
});

describe("Your plan, for a plan bought and not yet charged", () => {
  it("is a paid plan with the first payment's moment on it", async () => {
    const { fake, row } = await bought();
    const view = planViewOf(row, null, fake.clock.peek(), standingOf(fake));
    expect(view.kind).toBe("paid");
    expect(view.firstPaymentAt).toBe(FREE_MONTH_ENDS.toISOString());
  });

  it("its lines are the price, the half-price line and the day of the first payment", async () => {
    const { fake, row } = await bought();
    const view = planViewOf(row, null, fake.clock.peek(), standingOf(fake));
    expect(view.priceText).toBe(priceText(300));
    expect(view.interval).toBe("month");
    expect(view.halfPrice).toBe(true);
    expect(firstPaymentLine(view, ZONE)).toBe(FIRST_PAYMENT_ON);
    expect(EARLY_USER_COPY.yourPlan.firstPayment("Feb 5, 2027")).toBe(FIRST_PAYMENT_ON);
  });
});

describe("the day the free month ends", () => {
  it("one second after it, with nothing new read from Stripe, the account still opens the plan", async () => {
    const { record } = await bought();
    const justAfter = new Date(FREE_MONTH_ENDS.getTime() + 1000);
    expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: justAfter }).tier).toBe("low");
    // With no plan bought, the same account would be on the free plan by then.
    const neverBought: AccountRecord = { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH };
    expect(entitlementsFor({ record: neverBought, mode: "on", signedIn: true, view: null, now: justAfter }).tier).toBe("free");
  });

  it("Stripe bills it and is paid: the plan goes on, with a period one month on, and Your plan says the renewal's day again", async () => {
    const { fake, plan, customerId } = await bought();
    fake.notes.length = 0;
    fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60_000));
    fake.stripe.billFirstPayment(plan.id, { paid: true });
    await syncFromStripe(fake.deps, customerId);

    const row = fake.store.rows.get(USER)!;
    const renews = new Date(FREE_MONTH_ENDS.getTime() + 30 * DAY);
    expect(row).toMatchObject({ paidTier: "low", paidInterval: "month", paidStatus: "active", paidAmountCents: 300, pastDueSince: null });
    expect(row.paidPeriodEnd).toEqual(renews);
    expect(entitlementsFor({ record: fake.store.recordOf(USER), mode: "on", signedIn: true, view: null, now: fake.clock.peek() }).tier).toBe("low");

    const view = planViewOf(row, null, fake.clock.peek(), standingOf(fake));
    expect(view.kind).toBe("paid");
    expect(view.firstPaymentAt).toBeNull();
    expect(firstPaymentLine(view, ZONE)).toBeNull();
    expect(BILLING_COPY.yourPlan.renews(planViewDayText(view, ZONE)!)).toBe("Renews on Mar 7, 2027.");
    // Nothing about the plan changed that the founder is told of: it was bought once, and it is the same plan.
    expect(fake.notes).toEqual([]);
  });
});
