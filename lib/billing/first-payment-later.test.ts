import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS, earlyStanding, entitlementsFor, paidStanding, type AccountRecord } from "@/lib/entitlements/reader";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { priceText } from "@/lib/pricing/price-text";
import { fakeBilling, type FakeBilling, type FakeRow, type FakeSubscription } from "./__fixtures__/fake-billing";
import { BILLING_COPY, offeredPlanOf } from "./billing-copy";
import { MAX_CONSENTS_AN_HOUR, checkoutOfferFor, startCheckoutFor, type CheckoutInput } from "./checkout";
import { endPlanForOwner } from "./end-plan";
import { EARLY_COPY, earlyAgreementVersion } from "./early-copy";
import { EARLY_USER_COPY, cancelledNotChargedLine, firstPaymentLine } from "./early-user-copy";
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

describe("from the lower plan to the top one before the first payment (plan 30-12, D-24; plan 32-10, 32-CONTEXT D-14)", () => {
  /**
   * An early user bought the lower plan in the free month and was charged nothing. They change their mind and want
   * the top plan. The press makes a payment page for the top plan, to be charged that day, and ends nothing, so
   * backing out of Stripe's page loses nothing. Only once the top plan is paid for does the next read of Stripe end
   * the lower one, which never made a bill. One bill is ever paid: the top plan's, the day it is bought. The whole
   * road, with every way a payment can fail, is in `epic-paid-when-bought.test.ts`.
   */
  type Interval = "month" | "year";
  const TOP = (interval: Interval) => offeredPlanOf(`high_${interval}`)!;
  const HALF = { month: foundersCents("high", "month")!, year: foundersCents("high", "year")! };
  /** The two sentences, as the founder's page writes them, with each plan's name from the tier table. */
  const OPENS_NOW = EARLY_COPY.payTodayOpens(TIER_NAMES.high);
  const TAKES_ITS_PLACE = `This takes the place of your ${TIER_NAMES.low} plan. Nothing was charged for it.`;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** The offer the server makes this account now for the top plan. */
  const topOfferOf = (fake: FakeBilling, interval: Interval = "month") => checkoutOfferFor(TOP(interval), standingOf(fake), TERMS_DAY, { now: fake.clock.peek(), timeZone: ZONE })!;
  /** The same offer as the server would make it for a record that knows of no plan waiting: the words without the sentence. */
  const plainTopOfferOf = (fake: FakeBilling, interval: Interval = "month") =>
    checkoutOfferFor(TOP(interval), { ...standingOf(fake)!, firstPaymentAt: null, firstPaymentTier: null }, TERMS_DAY, { now: fake.clock.peek(), timeZone: ZONE })!;
  /** A press for the top plan, in the words the server shows this account now. */
  const pressTop = (fake: FakeBilling, interval: Interval = "month", overrides: Partial<CheckoutInput> = {}) =>
    press(fake, { lookupKey: TOP(interval).lookupKey, wordsVersion: topOfferOf(fake, interval).version, ...overrides });

  const cancels = (fake: FakeBilling) => fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow").length;
  const livePlans = (fake: FakeBilling) => fake.stripe.subscriptions.filter((plan) => plan.status !== "canceled" && plan.status !== "incomplete_expired");
  const opens = (fake: FakeBilling, at: Date = fake.clock.peek()) => entitlementsFor({ record: fake.store.recordOf(USER), mode: "on", signedIn: true, view: null, now: at }).tier;

  /** The lower plan bought and read back, then the top plan pressed for and finished on Stripe's page. Not yet read back. */
  async function boughtTheTop(interval: Interval = "month") {
    const held = await bought();
    const { fake } = held;
    fake.notes.length = 0;
    const outcome = await startCheckoutFor(fake.deps, pressTop(fake, interval));
    if (outcome.kind !== "go") throw new Error(`the press was answered ${outcome.kind}`);
    const session = fake.stripe.sessions.at(-1)!;
    const top = fake.stripe.pay(session.id);
    return { ...held, top, session };
  }

  describe("what the record says", () => {
    it("the early standing names the stored plan the first payment is for, and names none without one", async () => {
      expect(standingOf(earlyUserOnTheFreeMonth())?.firstPaymentTier ?? null).toBeNull();
      const { fake } = await bought();
      expect(standingOf(fake)).toMatchObject({ firstPaymentAt: FREE_MONTH_ENDS, firstPaymentTier: "low" });
    });
  });

  describe("the press", () => {
    it("the window's words say the top plan opens now, and straight after that it takes the lower plan's place", async () => {
      const { fake } = await bought();
      const offer = topOfferOf(fake);
      expect(offer.words.lines).toContain(OPENS_NOW);
      expect(offer.words.lines.indexOf(TAKES_ITS_PLACE)).toBe(offer.words.lines.indexOf(OPENS_NOW) + 1);
      expect(offer.replacesLowerPlan).toBe(true);
      // A shaper with no plan waiting is never told so.
      const none = topOfferOf(earlyUserOnTheFreeMonth());
      expect(none.words.lines).not.toContain(TAKES_ITS_PLACE);
      expect(none.replacesLowerPlan).toBe(false);
      expect(none.version).not.toBe(offer.version);
    });

    it.each([
      ["month", 750],
      ["year", 6000],
    ] as const)("the top plan by the %s: a payment page at %i cents, charged that day, and the lower plan is not touched", async (interval, cents) => {
      const { fake, plan } = await bought();
      const offer = topOfferOf(fake, interval);
      expect(HALF[interval]).toBe(cents);
      expect(await startCheckoutFor(fake.deps, pressTop(fake, interval))).toEqual({ kind: "go", url: fake.stripe.sessions.at(-1)!.url });

      expect(fake.stripe.sessions).toHaveLength(2);
      const { params } = fake.stripe.sessions.at(-1)!;
      expect(params.line_items).toEqual([{ price: `price_fake_${lookupKeyFor("founders", "high", interval)}`, quantity: 1 }]);
      // Charged at the purchase: no first payment's moment is sent for the top plan.
      expect(Object.keys(params.subscription_data)).toEqual(["metadata"]);
      expect(JSON.stringify(params)).not.toMatch(/trial/i);

      const yes = fake.store.consents.at(-1)!;
      expect(yes).toMatchObject({ kind: "new", tier: "high", interval, amountCents: cents, wordsVersion: offer.version, words: offer.text });
      expect(yes.words).toContain(TAKES_ITS_PLACE);

      // Nothing was ended: the lower plan stands as it stood, and Stripe was asked to end nothing.
      expect(cancels(fake)).toBe(0);
      expect(plan).toMatchObject({ status: "active", canceled_at: null, ended_at: null, latest_invoice: null });
    });

    it("backing out of Stripe's page changes nothing: the lower plan is still theirs, with its first payment where it was", async () => {
      const { fake, plan, customerId } = await bought();
      await startCheckoutFor(fake.deps, pressTop(fake));
      fake.notes.length = 0;
      // They come back without paying, and the app reads Stripe as it does on every way back.
      await syncFromStripe(fake.deps, customerId);

      expect(cancels(fake)).toBe(0);
      expect(plan.status).toBe("active");
      const row = fake.store.rows.get(USER)!;
      expect(row).toMatchObject({ stripeSubscriptionId: plan.id, paidTier: "low", paidStatus: "active", paidAmountCents: 300, paidPlanCount: 1 });
      expect(opens(fake)).toBe("low");
      expect(firstPaymentLine(planViewOf(row, null, fake.clock.peek(), standingOf(fake)), ZONE)).toBe(FIRST_PAYMENT_ON);
      expect(fake.notes).toEqual([]);
    });

    it("two presses at once: two pages are made, and the later one closes the earlier", async () => {
      const { fake } = await bought();
      const [one, two] = await Promise.all([startCheckoutFor(fake.deps, pressTop(fake)), startCheckoutFor(fake.deps, pressTop(fake))]);
      expect([one.kind, two.kind]).toEqual(["go", "go"]);
      const made = fake.stripe.sessions.slice(1);
      expect(made).toHaveLength(2);
      expect(made.map((session) => session.status).sort()).toEqual(["expired", "open"]);
      expect(cancels(fake)).toBe(0);
    });
  });

  describe("the purchase finished", () => {
    it.each(["month", "year"] as const)("the top plan by the %s: one read ends the lower plan, which made no bill, and the record is on the top plan", async (interval) => {
      const { fake, plan, top, customerId } = await boughtTheTop(interval);
      const outcome = await syncFromStripe(fake.deps, customerId);

      expect(cancels(fake)).toBe(1);
      expect(plan.status).toBe("canceled");
      expect(plan.latest_invoice).toBeNull();
      expect(top.status).toBe("active");
      expect(outcome).toMatchObject({ kind: "synced", written: true, liveCount: 1 });

      const row = fake.store.rows.get(USER)!;
      expect(row).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidInterval: interval, paidStatus: "active", paidAmountCents: HALF[interval], paidPlanCount: 1, paidCancelAt: null });
      // Paid for that day: the paid time is the top plan's own period, counted from the purchase.
      expect(top.latest_invoice).toMatchObject({ status: "paid" });
      expect(row.paidPeriodEnd).toEqual(new Date(top.items.data[0].current_period_end * 1000));
      expect(opens(fake)).toBe("high");
      // No first payment is ahead any more, and Your plan names none.
      expect(firstPaymentLine(planViewOf(row, null, fake.clock.peek(), standingOf(fake)), ZONE)).toBeNull();
      expect(standingOf(fake)?.firstPaymentAt ?? null).toBeNull();
    });

    it("the founder is told once, of a move up, and never of a cancellation or of two plans", async () => {
      const { fake, customerId } = await boughtTheTop();
      await syncFromStripe(fake.deps, customerId);
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes.map((note) => note.change.kind)).toEqual(["moved-up"]);
      expect(fake.notes[0].change).toMatchObject({ tier: "high", interval: "month", amountCents: 750 });
      // The move up was paid for that day, so it names no first payment to come, and nothing is said of the lower plan ending.
      expect(fake.notes[0].change).toEqual({ kind: "moved-up", tier: "high", interval: "month", amountCents: 750 });
    });

    it("the lower plan cancelled first, then the top plan bought: still one note, of a move up", async () => {
      const held = await bought();
      held.plan.cancel_at_period_end = true;
      await syncFromStripe(held.fake.deps, held.customerId);
      held.fake.notes.length = 0;
      const outcome = await startCheckoutFor(held.fake.deps, pressTop(held.fake));
      if (outcome.kind !== "go") throw new Error(`the press was answered ${outcome.kind}`);
      held.fake.stripe.pay(held.fake.stripe.sessions.at(-1)!.id);
      await syncFromStripe(held.fake.deps, held.customerId);
      await syncFromStripe(held.fake.deps, held.customerId);
      expect(held.fake.notes.map((note) => note.change)).toEqual([{ kind: "moved-up", tier: "high", interval: "month", amountCents: 750 }]);
      expect(held.fake.store.rows.get(USER)!).toMatchObject({ paidTier: "high", paidPlanCount: 1, paidCancelAt: null });
    });

    it("one bill is ever paid, the top plan's on the day it was bought: nothing comes for the lower plan when the free month ends", async () => {
      const { fake, plan, top, customerId } = await boughtTheTop();
      await syncFromStripe(fake.deps, customerId);
      fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60_000));
      // The lower plan was ended before its first payment's moment, so there is nothing for Stripe to bill then.
      expect(() => fake.stripe.billFirstPayment(top.id, { paid: true })).toThrow();
      await syncFromStripe(fake.deps, customerId);

      expect(fake.stripe.subscriptions.filter((each) => each.latest_invoice !== null).map((each) => each.id)).toEqual([top.id]);
      expect(plan).toMatchObject({ status: "canceled", latest_invoice: null });
      expect(fake.store.rows.get(USER)!).toMatchObject({ paidTier: "high", paidStatus: "active", paidAmountCents: 750, paidPlanCount: 1 });
      expect(cancels(fake)).toBe(1);
    });

    it("two reads at once end the lower plan once, and tell the founder once", async () => {
      const { fake, plan, customerId } = await boughtTheTop();
      await Promise.all([syncFromStripe(fake.deps, customerId), syncFromStripe(fake.deps, customerId)]);
      expect(plan.status).toBe("canceled");
      expect(livePlans(fake)).toHaveLength(1);
      expect(fake.store.rows.get(USER)!).toMatchObject({ paidTier: "high", paidPlanCount: 1 });
      expect(fake.notes.map((note) => note.change.kind)).toEqual(["moved-up"]);
    });

    it("the ending fails: the top plan is held, two plans are counted and the founder is told; the next read ends it and tells nobody again", async () => {
      const { fake, plan, top, customerId } = await boughtTheTop();
      const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
      fake.stripe.failNext("cancelSubscriptionNow", new Error(`Stripe could not end ${plan.id} for ${customerId}`));
      const outcome = await syncFromStripe(fake.deps, customerId);

      expect(outcome).toMatchObject({ kind: "synced", written: true, liveCount: 2 });
      expect(plan.status).toBe("active");
      expect(fake.store.rows.get(USER)!).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidAmountCents: 750, paidPlanCount: 2 });
      expect(opens(fake)).toBe("high");
      expect(fake.notes.map((note) => note.change.kind)).toEqual(["moved-up", "two-plans"]);
      // What is logged is one fixed line: no customer, no plan, nothing Stripe said.
      expect(logged).toHaveBeenCalledTimes(1);
      const line = logged.mock.calls[0].map(String).join(" ");
      for (const never of [customerId, plan.id, top.id, USER, "Stripe could not end"]) expect(line).not.toContain(never);

      fake.notes.length = 0;
      await syncFromStripe(fake.deps, customerId);
      expect(plan.status).toBe("canceled");
      expect(fake.store.rows.get(USER)!).toMatchObject({ paidTier: "high", paidPlanCount: 1 });
      expect(fake.notes).toEqual([]);
      expect(logged).toHaveBeenCalledTimes(1);
    });

    it("a plan Stripe had already ended is no failure: nothing is logged and the read goes on", async () => {
      const { fake, plan, customerId } = await boughtTheTop();
      const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
      // Another read ends it between this read's list and its request.
      const { ending } = fake.deps;
      const deps = {
        ...fake.deps,
        ending: {
          cancelSubscriptionNow: async (id: string) => {
            Object.assign(plan, { status: "canceled", canceled_at: plan.created, ended_at: plan.created });
            return ending!.cancelSubscriptionNow(id);
          },
        },
      };
      expect(await syncFromStripe(deps, customerId)).toMatchObject({ kind: "synced", liveCount: 1 });
      expect(fake.store.rows.get(USER)!).toMatchObject({ paidTier: "high", paidPlanCount: 1 });
      expect(logged).not.toHaveBeenCalled();
    });
  });

  describe("the words decide which door a press reaches", () => {
    it("a press without the sentence, on a record that knows the lower plan is waiting, is turned away with the words that carry it, before Stripe is asked", async () => {
      const { fake } = await bought();
      const offer = topOfferOf(fake);
      const plain = plainTopOfferOf(fake);
      expect(plain.words.lines).not.toContain(TAKES_ITS_PLACE);
      const asked = fake.calls.length;
      expect(await startCheckoutFor(fake.deps, pressTop(fake, "month", { wordsVersion: plain.version }))).toEqual({
        kind: "words-changed",
        words: offer.words,
        version: offer.version,
        why: "words",
        halfPriceEndedAt: null,
      });
      expect(fake.calls.slice(asked)).toEqual([]);
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(fake.store.consents).toHaveLength(1);
    });

    it("a record that is behind: the press without the sentence is told they have a plan, after a read that mends the record", async () => {
      // The lower plan was bought and its news never arrived: the record knows of no plan.
      const fake = earlyUserOnTheFreeMonth();
      await startCheckoutFor(fake.deps, press(fake));
      const plan = fake.stripe.pay(fake.stripe.sessions[0].id);
      expect(standingOf(fake)?.firstPaymentAt ?? null).toBeNull();

      expect(await startCheckoutFor(fake.deps, pressTop(fake))).toEqual({ kind: "have-plan", unlocked: true });
      expect(fake.store.rows.get(USER)!).toMatchObject({ stripeSubscriptionId: plan.id, paidTier: "low", paidStatus: "active" });
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(fake.store.consents).toHaveLength(1);
      expect(cancels(fake)).toBe(0);
      // The next press reads the mended record, and is shown the sentence.
      expect(topOfferOf(fake).words.lines).toContain(TAKES_ITS_PLACE);
    });

    it("the sentence ticked, and Stripe holds no live plan: the words without it come back, the record is read again, and nothing is made", async () => {
      const { fake, plan } = await bought();
      // The lower plan ended at Stripe, and the record has not heard.
      Object.assign(plan, { status: "canceled", canceled_at: plan.created + 60, ended_at: plan.created + 60 });
      const sent = pressTop(fake);
      const outcome = await startCheckoutFor(fake.deps, sent);

      expect(outcome.kind).toBe("words-changed");
      if (outcome.kind !== "words-changed") return;
      expect(outcome.words.lines).not.toContain(TAKES_ITS_PLACE);
      expect(outcome.words.lines).toContain(OPENS_NOW);
      expect(outcome.why).toBe("words");
      expect(fake.store.rows.get(USER)!).toMatchObject({ paidStatus: "canceled" });
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(fake.store.consents).toHaveLength(1);
      // Those words are the mended record's own: a press with them goes on to Stripe's page.
      expect(outcome.version).toBe(topOfferOf(fake).version);
      expect((await startCheckoutFor(fake.deps, pressTop(fake))).kind).toBe("go");
    });

    it.each([
      ["its bill has been paid", (fake: FakeBilling, plan: FakeSubscription) => void (plan.latest_invoice = { status: "paid", created: plan.created })],
      ["a bill Stripe names only by its id", (fake: FakeBilling, plan: FakeSubscription) => void (plan.latest_invoice = "in_fake_unread")],
      ["it is at the usual price", (fake: FakeBilling, plan: FakeSubscription) => void (plan.items.data[0].price.unit_amount = PLAN.cents)],
      ["its card has failed", (fake: FakeBilling, plan: FakeSubscription) => void (plan.status = "past_due")],
      ["its first payment's moment is past the free month", (fake: FakeBilling, plan: FakeSubscription) => void (plan.billing_cycle_anchor = FREE_MONTH_ENDS.getTime() / 1000 + 3600)],
      ["a second plan stands beside it", (fake: FakeBilling, plan: FakeSubscription) => void fake.stripe.addSubscription(plan.customer, { lookupKey: "founders_low_year", billing_cycle_anchor: plan.billing_cycle_anchor, latest_invoice: null })],
      [
        "the one live plan is the top one",
        (fake: FakeBilling, plan: FakeSubscription) => {
          Object.assign(plan, { status: "canceled", ended_at: plan.created + 60 });
          fake.stripe.addSubscription(plan.customer, { lookupKey: "founders_high_month", billing_cycle_anchor: plan.billing_cycle_anchor, latest_invoice: null });
        },
      ],
    ])("the sentence ticked, but the lower plan at Stripe is not one bought in the free month with nothing paid (%s): they have a plan", async (_name, change) => {
      const { fake, plan } = await bought();
      const sent = pressTop(fake);
      change(fake, plan);
      const outcome = await startCheckoutFor(fake.deps, sent);
      expect(outcome.kind).toBe("have-plan");
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(fake.store.consents).toHaveLength(1);
      expect(cancels(fake)).toBe(0);
    });

    it("the sentence ticked on an account whose record holds no launch moment by the time Stripe is read: they have a plan", async () => {
      const { fake } = await bought();
      const sent = pressTop(fake);
      fake.store.rows.get(USER)!.foundingLaunchAt = null;
      expect((await startCheckoutFor(fake.deps, sent)).kind).toBe("have-plan");
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(fake.store.consents).toHaveLength(1);
    });

    it("an unticked box, no day for the Terms, too many starts and a price that is not Stripe's are each refused as they always were", async () => {
      const unticked = await bought();
      expect(await startCheckoutFor(unticked.fake.deps, pressTop(unticked.fake, "month", { agreed: false }))).toEqual({ kind: "not-agreed" });

      const noDay = await bought();
      expect(await startCheckoutFor(noDay.fake.deps, pressTop(noDay.fake, "month", { termsDay: null }))).toEqual({ kind: "no-terms-day" });

      const tooMany = await bought();
      const yes = tooMany.fake.store.consents[0];
      while (tooMany.fake.store.consents.length < MAX_CONSENTS_AN_HOUR) await tooMany.fake.deps.store.recordConsent({ ...yes });
      expect(await startCheckoutFor(tooMany.fake.deps, pressTop(tooMany.fake))).toEqual({ kind: "too-many" });

      const wrongPrice = await bought();
      wrongPrice.fake.stripe.prices.find((price) => price.lookupKey === "founders_high_month")!.unit_amount = 1;
      expect(await startCheckoutFor(wrongPrice.fake.deps, pressTop(wrongPrice.fake))).toEqual({ kind: "price-mismatch" });

      for (const { fake, plan } of [unticked, noDay, tooMany, wrongPrice]) {
        expect(fake.stripe.sessions).toHaveLength(1);
        expect(plan.status).toBe("active");
        expect(cancels(fake)).toBe(0);
      }
      expect(wrongPrice.fake.store.consents).toHaveLength(1);
    });
  });

  describe("every other press with a plan already held is told so, as it always was", () => {
    it("the lower plan again, while it waits for its first payment", async () => {
      const { fake } = await bought();
      expect(offerOf(fake).words.lines).not.toContain(TAKES_ITS_PLACE);
      expect(await startCheckoutFor(fake.deps, press(fake))).toEqual({ kind: "have-plan", unlocked: true });
      expect(fake.stripe.sessions).toHaveLength(1);
    });

    it("the lower plan, or the top one again, by a shaper who bought the top plan in the free month and paid for it that day", async () => {
      const fake = earlyUserOnTheFreeMonth();
      expect((await startCheckoutFor(fake.deps, pressTop(fake))).kind).toBe("go");
      const top = fake.stripe.pay(fake.stripe.sessions[0].id);
      await syncFromStripe(fake.deps, top.customer);
      expect(top.latest_invoice).toMatchObject({ status: "paid" });
      expect(standingOf(fake)?.firstPaymentTier ?? null).toBeNull();

      // Nothing takes the top plan's place: neither press is shown the sentence, and neither makes a page.
      expect(offerOf(fake).words.lines).not.toContain(TAKES_ITS_PLACE);
      expect(topOfferOf(fake).words.lines).not.toContain(TAKES_ITS_PLACE);
      expect(await startCheckoutFor(fake.deps, press(fake))).toEqual({ kind: "have-plan", unlocked: true });
      expect(await startCheckoutFor(fake.deps, pressTop(fake))).toEqual({ kind: "have-plan", unlocked: true });
      expect(fake.stripe.sessions).toHaveLength(1);
      expect(top.status).toBe("active");
      expect(cancels(fake)).toBe(0);
    });

    it("an account that is not an early user's, and an early user after the free month, each with a paid plan", async () => {
      const stranger = fakeBilling();
      const customer = stranger.stripe.addCustomer(USER);
      stranger.store.addRow(USER, { stripeCustomerId: customer });
      stranger.stripe.addSubscription(customer);
      await syncFromStripe(stranger.deps, customer);
      expect(topOfferOf(stranger).replacesLowerPlan).toBe(false);
      expect(await startCheckoutFor(stranger.deps, pressTop(stranger))).toEqual({ kind: "have-plan", unlocked: true });

      const { fake, plan, customerId } = await bought();
      fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60_000));
      fake.stripe.billFirstPayment(plan.id, { paid: true });
      await syncFromStripe(fake.deps, customerId);
      expect(topOfferOf(fake).replacesLowerPlan).toBe(false);
      expect(topOfferOf(fake).words.lines).not.toContain(TAKES_ITS_PLACE);
      expect(await startCheckoutFor(fake.deps, pressTop(fake))).toEqual({ kind: "have-plan", unlocked: true });

      for (const each of [stranger, fake]) expect(cancels(each)).toBe(0);
      expect(stranger.stripe.sessions).toHaveLength(0);
      expect(fake.stripe.sessions).toHaveLength(1);
    });
  });
});

describe("cancelled before the first payment, a deleted account, and a first payment that fails (plan 30-12, D-24)", () => {
  const opens = (fake: FakeBilling, at: Date = fake.clock.peek()) => entitlementsFor({ record: fake.store.recordOf(USER), mode: "on", signedIn: true, view: null, now: at }).tier;
  const rowOf = (fake: FakeBilling) => fake.store.rows.get(USER)!;
  const viewOf = (fake: FakeBilling, at: Date = fake.clock.peek()) => planViewOf(rowOf(fake), null, at, standingOf(fake, at));
  const SECOND = 1000;

  /** The plan bought and read back, with the founder's note for it put aside and the clock a day on. */
  async function boughtAndQuiet() {
    const held = await bought();
    held.fake.notes.length = 0;
    held.fake.clock.advance(DAY);
    return held;
  }

  describe("cancelled", () => {
    /** The shaper cancels on Stripe's page: Stripe sets the plan to end with its period, and names no moment of its own. */
    async function cancelled() {
      const held = await boughtAndQuiet();
      held.plan.cancel_at_period_end = true;
      held.plan.canceled_at = Math.floor(held.fake.clock.peek().getTime() / SECOND);
      await syncFromStripe(held.fake.deps, held.customerId);
      return held;
    }

    it("the record's end is the first payment's moment, the same value as the paid time's end, and nothing is billed", async () => {
      const { fake, plan } = await cancelled();
      const row = rowOf(fake);
      expect(row).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: 300, pastDueSince: null });
      expect(row.paidCancelAt).toEqual(FREE_MONTH_ENDS);
      expect(row.paidPeriodEnd).toEqual(FREE_MONTH_ENDS);
      expect(plan.latest_invoice).toBeNull();
      expect(fake.stripe.charges).toEqual([]);
    });

    it("the account keeps what the plan opened until that moment, and not a second more", async () => {
      const { fake } = await cancelled();
      expect(opens(fake)).toBe("low");
      expect(opens(fake, new Date(FREE_MONTH_ENDS.getTime() - SECOND))).toBe("low");
      expect(opens(fake, FREE_MONTH_ENDS)).toBe("free");
      expect(opens(fake, new Date(FREE_MONTH_ENDS.getTime() + SECOND))).toBe("free");
    });

    it("Your plan reads it as a plan on its way out, with the first payment's moment still on it", async () => {
      const { fake } = await cancelled();
      expect(viewOf(fake)).toMatchObject({ kind: "ending", tier: "low", day: FREE_MONTH_ENDS.toISOString(), firstPaymentAt: FREE_MONTH_ENDS.toISOString(), canMoveUp: false });
    });

    it("Your plan says it is cancelled and nothing will be charged, with the last whole day before the free month's end", async () => {
      const { fake } = await cancelled();
      expect(cancelledNotChargedLine(viewOf(fake), ZONE)).toBe(
        `Your plan is cancelled, and you won't be charged. Its last day is Feb 4, 2027, then you're on the ${TIER_NAMES.free} plan. You keep every board.`,
      );
      // The day is the last one that is theirs from its first minute to its last: the plan stops during the next.
      expect(cancelledNotChargedLine(viewOf(fake), ZONE)).toBe(EARLY_USER_COPY.yourPlan.cancelledNotCharged(lastWholeDayText(FREE_MONTH_ENDS, ZONE)!));
    });

    it("a plan Stripe sets to stop after the first payment reads today's cancelled sentence on Your plan", async () => {
      const later = await boughtAndQuiet();
      later.plan.cancel_at = Math.floor(FREE_MONTH_ENDS.getTime() / SECOND) + 10 * 24 * 60 * 60;
      await syncFromStripe(later.fake.deps, later.customerId);
      expect(viewOf(later.fake)).toMatchObject({ kind: "ending", firstPaymentAt: FREE_MONTH_ENDS.toISOString() });
      expect(cancelledNotChargedLine(viewOf(later.fake), ZONE)).toBeNull();
    });

    it("the founder is told once, of a cancellation before the first payment", async () => {
      const { fake, customerId } = await cancelled();
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "cancelled", tier: "low", interval: "month", endsAt: FREE_MONTH_ENDS, amountCents: 300, beforeFirstPayment: true }]);
    });

    it("where Stripe names a moment of its own, that moment is stored as ever, and a later one promises nothing about a charge", async () => {
      const sooner = await boughtAndQuiet();
      const at = Math.floor(FREE_MONTH_ENDS.getTime() / SECOND) - 3 * 24 * 60 * 60;
      sooner.plan.cancel_at = at;
      await syncFromStripe(sooner.fake.deps, sooner.customerId);
      expect(rowOf(sooner.fake).paidCancelAt).toEqual(new Date(at * SECOND));
      expect(sooner.fake.notes.map((note) => note.change)).toEqual([expect.objectContaining({ kind: "cancelled", endsAt: new Date(at * SECOND), beforeFirstPayment: true })]);

      const later = await boughtAndQuiet();
      const after = Math.floor(FREE_MONTH_ENDS.getTime() / SECOND) + 10 * 24 * 60 * 60;
      later.plan.cancel_at = after;
      await syncFromStripe(later.fake.deps, later.customerId);
      expect(rowOf(later.fake).paidCancelAt).toEqual(new Date(after * SECOND));
      expect(later.fake.notes).toHaveLength(1);
      expect(later.fake.notes[0].change).toMatchObject({ kind: "cancelled", endsAt: new Date(after * SECOND) });
      expect(Object.keys(later.fake.notes[0].change)).not.toContain("beforeFirstPayment");
    });

    it("after it: the free plan, and the early user's prices again while the 60 days last (D-20)", async () => {
      const { fake, plan, customerId } = await cancelled();
      // Stripe ends the plan at its moment, with no bill.
      fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60 * SECOND));
      plan.status = "canceled";
      plan.ended_at = Math.floor(FREE_MONTH_ENDS.getTime() / SECOND);
      fake.notes.length = 0;
      await syncFromStripe(fake.deps, customerId);

      expect(rowOf(fake)).toMatchObject({ paidStatus: "canceled" });
      expect(opens(fake)).toBe("free");
      expect(plan.latest_invoice).toBeNull();
      expect(fake.stripe.charges).toEqual([]);
      expect(viewOf(fake)).toMatchObject({ kind: "none", ended: true });
      // A plan simply ending is not told again.
      expect(fake.notes).toEqual([]);
      // Half price is still theirs to start, and a plan started now is charged that day.
      const standing = standingOf(fake)!;
      expect(standing).toMatchObject({ freeUntil: null, halfPriceUntil: foundingDates(LAUNCH)!.halfPriceUntil, firstPaymentAt: null });
      const offer = checkoutOfferFor(PLAN, standing, TERMS_DAY, { now: fake.clock.peek(), timeZone: ZONE })!;
      expect(offer).toMatchObject({ cents: EARLY_CENTS, firstPaymentAt: null, replacesLowerPlan: false });
    });
  });

  describe("the account is deleted", () => {
    it("its one plan, not yet charged, is ended now with no bill and no charge", async () => {
      const { fake, plan } = await boughtAndQuiet();
      fake.calls.length = 0;
      expect(await endPlanForOwner({ ...fake.deps, ending: fake.ending, previewDeployment: false }, USER)).toEqual({ kind: "done", plansEnded: 1, checkoutsExpired: 0 });
      expect(plan.status).toBe("canceled");
      expect(plan.ended_at).not.toBeNull();
      expect(plan.latest_invoice).toBeNull();
      expect(fake.stripe.charges).toEqual([]);
      expect(fake.calls.filter((call) => /cancelSubscriptionNow/.test(call))).toHaveLength(1);
      expect(fake.calls.join(" ")).not.toMatch(/refund|invoice|charge/i);
    });
  });

  describe("the first payment fails", () => {
    const FIX_BY = new Date(FREE_MONTH_ENDS.getTime() + CARD_GRACE_DAYS * DAY);

    /** The free month ends, Stripe bills the plan and the card is refused; then the record is read. */
    async function failed() {
      const held = await boughtAndQuiet();
      held.fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60 * 60 * SECOND));
      held.fake.stripe.billFirstPayment(held.plan.id, { paid: false });
      await syncFromStripe(held.fake.deps, held.customerId);
      return held;
    }

    it("the record goes to the failed-card state at the bill's own time, and the plan stays open for fourteen days", async () => {
      const { fake } = await failed();
      const row = rowOf(fake);
      expect(row).toMatchObject({ paidTier: "low", paidStatus: "past_due", paidAmountCents: 300 });
      expect(row.pastDueSince).toEqual(FREE_MONTH_ENDS);
      expect(opens(fake)).toBe("low");
      expect(opens(fake, new Date(FIX_BY.getTime() - SECOND))).toBe("low");
      expect(opens(fake, FIX_BY)).toBe("free");
    });

    it("Your plan and the strip read exactly as for any failed card, with a fix-by day fourteen days on, and no new sentence", async () => {
      const { fake } = await failed();
      const view = viewOf(fake);
      expect(view).toMatchObject({ kind: "card-failed", tier: "low", fixBy: FIX_BY.toISOString(), firstPaymentAt: null, halfPrice: true });
      // The strip is drawn from the reader's own answer for the record.
      expect(paidStanding(fake.store.recordOf(USER)!, fake.clock.peek())).toEqual({ tier: "low", until: FIX_BY, fixBy: FIX_BY });
      // The same facts on an account that is nobody's early user read the very same way.
      const row = rowOf(fake);
      const plain = { paidTier: row.paidTier, paidInterval: row.paidInterval, paidStatus: row.paidStatus, paidPeriodEnd: row.paidPeriodEnd, paidCancelAt: row.paidCancelAt, pastDueSince: row.pastDueSince, paidAmountCents: row.paidAmountCents };
      expect(view).toEqual(planViewOf(plain, null, fake.clock.peek()));
      expect(firstPaymentLine(view, ZONE)).toBeNull();
    });

    it("the founder is told once, with the plan and the price, and a second read of the same failure tells nothing", async () => {
      const { fake, customerId } = await failed();
      expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "first-payment-failed", tier: "low", interval: "month", amountCents: 300 }]);
      await syncFromStripe(fake.deps, customerId);
      fake.clock.advance(3 * DAY);
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes).toHaveLength(1);
    });

    it("a read that lands between the free month's end and the failed bill does not lose the note", async () => {
      const { fake, plan, customerId } = await boughtAndQuiet();
      const anchor = Math.floor(FREE_MONTH_ENDS.getTime() / SECOND);
      // Stripe has opened the new period and made the bill, and has not yet tried the card.
      fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 10 * 60 * SECOND));
      const [item] = plan.items.data;
      item.current_period_start = anchor;
      item.current_period_end = anchor + 30 * 24 * 60 * 60;
      plan.latest_invoice = { status: "open", created: anchor };
      await syncFromStripe(fake.deps, customerId);
      // The record no longer reads as waiting: it shows the new period, and nothing has been told.
      expect(rowOf(fake)).toMatchObject({ paidStatus: "active", pastDueSince: null });
      expect(rowOf(fake).paidPeriodEnd).toEqual(new Date((anchor + 30 * 24 * 60 * 60) * SECOND));
      expect(standingOf(fake)?.firstPaymentAt ?? null).toBeNull();
      expect(fake.notes).toEqual([]);

      // The card is refused.
      fake.clock.advance(60 * 60 * SECOND);
      plan.status = "past_due";
      await syncFromStripe(fake.deps, customerId);
      expect(rowOf(fake).pastDueSince).toEqual(FREE_MONTH_ENDS);
      expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "first-payment-failed", tier: "low", interval: "month", amountCents: 300 }]);
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes).toHaveLength(1);
    });

    it("fixed in time, it renews as ever with the half price kept, and nothing more is told (D-04)", async () => {
      const { fake, plan, customerId } = await failed();
      fake.notes.length = 0;
      fake.clock.advance(2 * DAY);
      plan.status = "active";
      plan.latest_invoice = { status: "paid", created: Math.floor(fake.clock.peek().getTime() / SECOND) };
      await syncFromStripe(fake.deps, customerId);
      expect(rowOf(fake)).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: 300, pastDueSince: null });
      expect(viewOf(fake)).toMatchObject({ kind: "paid", halfPrice: true, firstPaymentAt: null });
      expect(fake.notes).toEqual([]);
    });

    it("a first payment that arrives is told like a renewal: not at all", async () => {
      const { fake, plan, customerId } = await boughtAndQuiet();
      fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60 * SECOND));
      fake.stripe.billFirstPayment(plan.id, { paid: true });
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes).toEqual([]);
    });

    it("a card that fails at a later renewal sends no such note", async () => {
      const { fake, plan, customerId } = await boughtAndQuiet();
      fake.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60 * SECOND));
      fake.stripe.billFirstPayment(plan.id, { paid: true });
      await syncFromStripe(fake.deps, customerId);
      // A month on, the renewal's bill is refused.
      const renewal = plan.items.data[0].current_period_end;
      fake.clock.set(new Date(renewal * SECOND + 60 * SECOND));
      plan.items.data[0].current_period_start = renewal;
      plan.items.data[0].current_period_end = renewal + 30 * 24 * 60 * 60;
      plan.status = "past_due";
      plan.latest_invoice = { status: "open", created: renewal };
      await syncFromStripe(fake.deps, customerId);
      expect(rowOf(fake)).toMatchObject({ paidStatus: "past_due" });
      expect(fake.notes).toEqual([]);
    });

    it("an account that is not an early user's, and a plan that began before the launch moment, send no such note", async () => {
      // The same failed bill at the same time, on an account whose record holds no launch moment.
      const stranger = fakeBilling();
      stranger.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60 * 60 * SECOND));
      const customer = stranger.stripe.addCustomer(USER);
      stranger.store.addRow(USER, { stripeCustomerId: customer });
      const theirs = stranger.stripe.addSubscription(customer);
      await syncFromStripe(stranger.deps, customer);
      stranger.notes.length = 0;
      theirs.status = "past_due";
      theirs.latest_invoice = { status: "open", created: Math.floor(FREE_MONTH_ENDS.getTime() / SECOND) };
      await syncFromStripe(stranger.deps, customer);
      expect(stranger.store.rows.get(USER)!).toMatchObject({ paidStatus: "past_due" });
      expect(stranger.notes).toEqual([]);

      // An early user whose plan Stripe made before the account's launch moment.
      const old = earlyUserOnTheFreeMonth();
      const oldCustomer = old.stripe.addCustomer(USER);
      old.store.rows.get(USER)!.stripeCustomerId = oldCustomer;
      const before = old.stripe.addSubscription(oldCustomer, { created: Math.floor(LAUNCH.getTime() / SECOND) - 60 });
      await syncFromStripe(old.deps, oldCustomer);
      old.notes.length = 0;
      old.clock.set(new Date(FREE_MONTH_ENDS.getTime() + 60 * 60 * SECOND));
      before.status = "past_due";
      before.latest_invoice = { status: "open", created: Math.floor(FREE_MONTH_ENDS.getTime() / SECOND) };
      await syncFromStripe(old.deps, oldCustomer);
      expect(old.store.rows.get(USER)!).toMatchObject({ paidStatus: "past_due" });
      expect(old.store.rows.get(USER)!.pastDueSince).toEqual(FREE_MONTH_ENDS);
      expect(old.notes).toEqual([]);
    });
  });
});
