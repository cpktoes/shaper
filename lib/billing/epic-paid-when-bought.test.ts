import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FREE_MONTH_TIER, foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding, entitlementsFor, type AccountRecord, type EarlyStanding } from "@/lib/entitlements/reader";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { FAKE_PRODUCT, fakeBilling, type FakeBilling, type FakeSubscription } from "./__fixtures__/fake-billing";
import { offeredPlanOf } from "./billing-copy";
import { buildCheckoutParams, checkoutOfferFor, startCheckoutFor, type CheckoutInput } from "./checkout";
import { EARLY_COPY, earlyAgreementWords } from "./early-copy";
import { cancelledNotChargedLine, firstPaymentLine, freeMonthLines } from "./early-user-copy";
import { firstPaymentLaterAt, firstPaymentSeconds, freeMonthEndAhead } from "./first-payment";
import { foundersCents } from "./founders-guard";
import { storedFirstPayment } from "./plan-change";
import { WAITING_TIER, opensBeforeFirstCharge, paidFactsFrom, type StripeInvoiceLike, type StripeSubscriptionLike } from "./plan-state";
import { planViewOf } from "./plan-view";
import { lookupKeyFor } from "./stripe-catalog";
import { standingOf as paidStandingOf, syncFromStripe } from "./sync";

/**
 * The EPIC plan is paid for when it is bought, in the free month too (Phase 32, plan 32-10; the founder's ruling
 * 32-CONTEXT D-14, which takes the place of the EPIC half of 30-CONTEXT D-24).
 *
 * - Only the plan the free month already gives (GOOD) waits for the free month's end. EPIC is charged the day it is
 *   bought, opens when that payment goes through and never before, and its month or year counts from that day.
 * - A shaper whose GOOD plan is bought and not yet charged can buy EPIC and pays for it that day. The GOOD plan is
 *   ended only after EPIC's bill is paid, and nothing is ever charged for it. An EPIC payment that fails, or is left
 *   half done, leaves the GOOD plan as it was.
 * - No words say EPIC opens with nothing paid, and a press from a window that still said so is turned away.
 *
 * Stripe and the record are the stand-ins in `__fixtures__/fake-billing.ts`.
 */

const USER = "user_test_early_shaper";
const ORIGIN = "http://localhost:3000";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ZONE = "America/Los_Angeles";

/** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The free month ends Feb 5, 2027 at the same hour. */
const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
const FREE_MONTH_ENDS = foundingDates(LAUNCH)!.freeUntil;
const FREE_MONTH_DAY = "Feb 5, 2027";

/** The three times a plan can be bought at: with the free month's end well ahead, in its last two hours, and after it. */
const MOMENTS = {
  open: new Date(LAUNCH.getTime() + 10 * DAY),
  "last two hours": new Date(FREE_MONTH_ENDS.getTime() - HOUR),
  over: new Date(FREE_MONTH_ENDS.getTime() + DAY),
} as const;
type Moment = keyof typeof MOMENTS;
const NOW = MOMENTS.open;

const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;

type Tier = "low" | "high";
type Interval = "month" | "year";
const TIERS: readonly Tier[] = ["low", "high"];
const INTERVALS: readonly Interval[] = ["month", "year"];
const TOP: Tier = "high";

/** The sentences, as the founder's page writes them. */
const PAY_TODAY = `You pay today, and the ${TIER_NAMES.high} plan opens right away.`;
const TAKES_ITS_PLACE = `This takes the place of your ${TIER_NAMES.low} plan. Nothing was charged for it.`;
const PAY_NOTHING_TODAY = `You pay nothing today. Your plan starts ${FREE_MONTH_DAY}, when your free month ends.`;
/** The versions of the two EPIC windows as they read before this ruling ("You pay nothing today. The EPIC plan opens now. ..."). */
const OLD_EPIC_VERSIONS = { month: "63fc94380bda5f16", year: "763b5951639a2715" } as const;

const planOf = (tier: Tier, interval: Interval) => offeredPlanOf(`${tier}_${interval}`)!;

/** An account record as the reader is handed one, for an early user with nothing bought. */
const BARE: AccountRecord = { grantTier: null, grantEndsAt: null, paidTier: null, paidStatus: null, paidPeriodEnd: null, paidCancelAt: null, pastDueSince: null, foundingLaunchAt: LAUNCH, paidAmountCents: null };
/** The same with the GOOD plan bought in the free month and not yet charged. */
const WAITING_GOOD: AccountRecord = { ...BARE, paidTier: "low", paidStatus: "active", paidPeriodEnd: FREE_MONTH_ENDS, paidAmountCents: foundersCents("low", "month") };

describe("the one rule: only the plan the free month already gives waits for the free month's end", () => {
  it("that plan is the GOOD plan", () => {
    expect(FREE_MONTH_TIER).toBe("low");
    // The file that reads Stripe's plans may import nothing but the price list, so it holds its own copy of the rule.
    expect(WAITING_TIER).toBe(FREE_MONTH_TIER);
    expect(TIER_NAMES[FREE_MONTH_TIER]).toBe("GOOD");
  });

  const rows = TIERS.flatMap((tier) => (Object.keys(MOMENTS) as Moment[]).map((moment) => [tier, moment] as const));

  it.each(rows)("the %s tier bought with the free month %s", (tier, moment) => {
    const waits = tier === FREE_MONTH_TIER && moment === "open";
    const at = MOMENTS[moment].getTime();
    expect(firstPaymentLaterAt(tier, FREE_MONTH_ENDS, at)).toEqual(waits ? FREE_MONTH_ENDS : null);
    expect(firstPaymentLaterAt(tier, FREE_MONTH_ENDS.toISOString(), at)).toEqual(waits ? FREE_MONTH_ENDS : null);
    // Whether the free month's end is far enough ahead is the same question for either plan.
    expect(freeMonthEndAhead(FREE_MONTH_ENDS, at)).toEqual(moment === "open" ? FREE_MONTH_ENDS : null);
  });

  it("no free month, a plan nobody knows and a time that is not one each wait for nothing", () => {
    expect(firstPaymentLaterAt("low", null, NOW.getTime())).toBeNull();
    expect(firstPaymentLaterAt("low", undefined, NOW.getTime())).toBeNull();
    expect(firstPaymentLaterAt("low", "not a time", NOW.getTime())).toBeNull();
    expect(firstPaymentLaterAt("low", FREE_MONTH_ENDS, Number.NaN)).toBeNull();
    for (const tier of ["free", "", null, undefined, "LOW", 1]) expect(firstPaymentLaterAt(tier as never, FREE_MONTH_ENDS, NOW.getTime())).toBeNull();
  });
});

describe("the server's offer, for every plan, period and moment, with and without a GOOD plan waiting", () => {
  const table = TIERS.flatMap((tier) =>
    INTERVALS.flatMap((interval) => (Object.keys(MOMENTS) as Moment[]).flatMap((moment) => [false, true].map((waitingGood) => ({ tier, interval, moment, waitingGood })))),
  ).filter((row) => !(row.waitingGood && row.moment === "over"));

  it.each(table)("$tier by the $interval, the free month $moment, a GOOD plan waiting: $waitingGood", ({ tier, interval, moment, waitingGood }) => {
    const now = MOMENTS[moment];
    const standing = earlyStanding(waitingGood ? WAITING_GOOD : BARE, now)!;
    expect(standing.firstPaymentAt ?? null).toEqual(waitingGood ? FREE_MONTH_ENDS : null);
    const offer = checkoutOfferFor(planOf(tier, interval), standing, TERMS_DAY, { now, timeZone: ZONE })!;
    expect(offer).not.toBeNull();

    const waits = tier === FREE_MONTH_TIER && moment === "open";
    const paysTodayInTheMonth = tier === TOP && moment === "open";
    const replaces = paysTodayInTheMonth && waitingGood;

    // Half price, whatever else.
    expect(offer.cents).toBe(foundersCents(tier, interval));
    expect(offer.lookupKey).toBe(lookupKeyFor("founders", tier, interval));
    expect(offer.firstPaymentAt).toEqual(waits ? FREE_MONTH_ENDS : null);
    expect(offer.replacesLowerPlan).toBe(replaces);

    expect(offer.words.lines.includes(PAY_NOTHING_TODAY)).toBe(waits);
    expect(offer.words.lines.includes(PAY_TODAY)).toBe(paysTodayInTheMonth);
    expect(offer.words.lines.includes(TAKES_ITS_PLACE)).toBe(replaces);
    if (replaces) expect(offer.words.lines.indexOf(TAKES_ITS_PLACE)).toBe(offer.words.lines.indexOf(PAY_TODAY) + 1);
    // The last two hours read what they always did, for either plan, for a shaper on the free month.
    expect(offer.words.lines.includes(EARLY_COPY.chargedToday)).toBe(moment === "last two hours" && !waitingGood);
    // No words say the EPIC plan opens, or anything is had, with nothing paid.
    if (tier === TOP) {
      expect(offer.text).not.toMatch(/nothing today/i);
      expect(offer.text).not.toMatch(/first payment is/i);
      expect(offer.text).not.toContain(FREE_MONTH_DAY);
      expect(offer.words.tick).toMatch(/start now\.$/);
    }

    // What Stripe is asked for: a first payment's moment only for the plan that waits.
    const params = buildCheckoutParams({ customerId: "cus_x", clerkUserId: USER, priceId: "price_x", consentId: "consent_x", origin: ORIGIN, returnPath: "/pricing", now, firstPaymentAt: offer.firstPaymentAt });
    expect(params.subscription_data.billing_cycle_anchor).toBe(waits ? firstPaymentSeconds(FREE_MONTH_ENDS) : undefined);
    expect(params.subscription_data.proration_behavior).toBe(waits ? "none" : undefined);
  });

  it("words that name a first payment's day can be built for the GOOD plan only", () => {
    for (const interval of INTERVALS) {
      const said = (tier: Tier) => ({ lookupKey: `${tier}_${interval}`, earlyCents: foundersCents(tier, interval)!, usualCents: planOf(tier, interval).cents, freeMonth: true, termsDay: TERMS_DAY });
      expect(earlyAgreementWords({ ...said("low"), firstPaymentDay: FREE_MONTH_DAY })).not.toBeNull();
      expect(earlyAgreementWords({ ...said("high"), firstPaymentDay: FREE_MONTH_DAY })).toBeNull();
      // And the pay-today line, with or without the line that the GOOD plan gives way, for the EPIC plan only.
      expect(earlyAgreementWords({ ...said("high"), paysToday: true })?.lines).toContain(PAY_TODAY);
      expect(earlyAgreementWords({ ...said("high"), paysToday: true, replacesLowerPlan: true })?.lines).toContain(TAKES_ITS_PLACE);
      expect(earlyAgreementWords({ ...said("low"), paysToday: true })).toBeNull();
      expect(earlyAgreementWords({ ...said("high"), replacesLowerPlan: true })).toBeNull();
      expect(earlyAgreementWords({ ...said("low"), firstPaymentDay: FREE_MONTH_DAY, replacesLowerPlan: true })).toBeNull();
    }
  });
});

describe("what a plan at Stripe is worth before any bill is paid (T-32-90)", () => {
  const STATUSES = ["active", "trialing", "incomplete", "past_due", "unpaid", "canceled", "incomplete_expired", "paused"] as const;
  const BILLS: readonly (readonly [string, string | StripeInvoiceLike | null])[] = [
    ["no bill", null],
    ["an open bill", { status: "open", created: NOW.getTime() / 1000 }],
    ["a bill named only by its id", "in_fake_unread"],
  ];
  const CONTEXT = { launchAt: LAUNCH, freeMonthEnds: FREE_MONTH_ENDS, now: NOW };

  /** A plan at the early user's price whose first payment was set for the free month's end, as plans were once sold. */
  function planAt(tier: Tier, interval: Interval, status: string, bill: string | StripeInvoiceLike | null): StripeSubscriptionLike {
    const start = NOW.getTime() / 1000 - 60;
    const anchor = FREE_MONTH_ENDS.getTime() / 1000;
    return {
      id: `sub_${tier}_${interval}`,
      status,
      created: start,
      cancel_at: null,
      cancel_at_period_end: false,
      canceled_at: null,
      ended_at: null,
      billing_cycle_anchor: anchor,
      latest_invoice: bill,
      items: { data: [{ current_period_start: start, current_period_end: anchor, price: { id: "price_x", unit_amount: foundersCents(tier, interval), product: FAKE_PRODUCT[tier], recurring: { interval } } }] },
    };
  }

  const rows = TIERS.flatMap((tier) => INTERVALS.flatMap((interval) => STATUSES.map((status) => [tier, interval, status] as const)));

  it.each(rows)("%s by the %s, %s: stored before its first payment only when it is the GOOD plan in force", (tier, interval, status) => {
    const inForce = status === "active" || status === "trialing";
    expect(opensBeforeFirstCharge(planAt(tier, interval, status, null), CONTEXT)).toBe(tier === FREE_MONTH_TIER && inForce);
  });

  it.each(INTERVALS.flatMap((interval) => STATUSES.flatMap((status) => BILLS.map(([name, bill]) => [interval, status, name, bill] as const))))(
    "the EPIC plan by the %s, %s, with %s, opens nothing",
    (interval, status, _name, bill) => {
      const facts = paidFactsFrom(planAt("high", interval, status, bill), null, CONTEXT);
      expect(facts.tier).toBeNull();
      expect(facts.amountCents).toBeNull();
      expect(paidStandingOf(facts, NOW)).toBeNull();
      // Nor beside a GOOD plan the record already holds: that plan's tier is never lent to this one.
      const beside = paidFactsFrom(planAt("high", interval, status, bill), { subscriptionId: "sub_the_good_one", paidTier: "low", paidStatus: "active", pastDueSince: null, amountCents: 300 }, CONTEXT);
      expect(beside.tier).toBeNull();
    },
  );

  it.each(INTERVALS)("the EPIC plan by the %s opens on a paid bill, and is paid up to the end of the period Stripe gives", (interval) => {
    const paid = planAt("high", interval, "active", { status: "paid", created: NOW.getTime() / 1000 });
    paid.items.data[0].current_period_end = NOW.getTime() / 1000 + 30 * 24 * 3600;
    const facts = paidFactsFrom(paid, null, CONTEXT);
    expect(facts.tier).toBe("high");
    expect(facts.amountCents).toBe(foundersCents("high", interval));
    expect(facts.periodEnd).toEqual(new Date(NOW.getTime() + 30 * DAY));
    expect(paidStandingOf(facts, NOW)?.tier).toBe("high");
  });

  it("the record of an EPIC plan paid up to a day inside the free month names no first payment ahead: only a GOOD plan's does", () => {
    for (const interval of INTERVALS) {
      const epic: AccountRecord = { ...BARE, paidTier: "high", paidStatus: "active", paidPeriodEnd: FREE_MONTH_ENDS, paidAmountCents: foundersCents("high", interval) };
      expect(earlyStanding(epic, NOW)?.firstPaymentAt ?? null).toBeNull();
      expect(earlyStanding(epic, NOW)?.firstPaymentTier ?? null).toBeNull();
      const copy = (tier: Tier) => ({ status: "active", periodEnd: FREE_MONTH_ENDS, tier, interval, amountCents: foundersCents(tier, interval) });
      expect(storedFirstPayment(copy("high"), { launchAt: LAUNCH, freeUntil: FREE_MONTH_ENDS })).toBeNull();
      expect(storedFirstPayment(copy("low"), { launchAt: LAUNCH, freeUntil: FREE_MONTH_ENDS })).toEqual(FREE_MONTH_ENDS);
    }
    expect(earlyStanding(WAITING_GOOD, NOW)).toMatchObject({ firstPaymentAt: FREE_MONTH_ENDS, firstPaymentTier: "low" });
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The road, on the pretend Stripe.
// ---------------------------------------------------------------------------------------------------------------------

function earlyUserOnTheFreeMonth(at: Date = NOW): FakeBilling {
  const fake = fakeBilling();
  fake.clock.set(at);
  fake.store.addRow(USER, { foundingLaunchAt: LAUNCH });
  return fake;
}

const standingOf = (fake: FakeBilling, at: Date = fake.clock.peek()): EarlyStanding | null => earlyStanding(fake.store.recordOf(USER), at);
const offerOf = (fake: FakeBilling, tier: Tier, interval: Interval) => checkoutOfferFor(planOf(tier, interval), standingOf(fake), TERMS_DAY, { now: fake.clock.peek(), timeZone: ZONE })!;
const rowOf = (fake: FakeBilling) => fake.store.rows.get(USER)!;
const opens = (fake: FakeBilling, at: Date = fake.clock.peek()) => entitlementsFor({ record: fake.store.recordOf(USER), mode: "on", signedIn: true, view: null, now: at }).tier;
const viewOf = (fake: FakeBilling, at: Date = fake.clock.peek()) => planViewOf(rowOf(fake), null, at, standingOf(fake, at));
const cancels = (fake: FakeBilling) => fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow").length;
const kinds = (fake: FakeBilling) => fake.notes.map((note) => note.change.kind);
const secondsOf = (date: Date) => Math.floor(date.getTime() / 1000);

function press(fake: FakeBilling, tier: Tier, interval: Interval, overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    clerkUserId: USER,
    lookupKey: planOf(tier, interval).lookupKey,
    agreed: true,
    wordsVersion: offerOf(fake, tier, interval).version,
    origin: ORIGIN,
    returnPath: "/pricing",
    termsDay: TERMS_DAY,
    early: standingOf(fake),
    timeZone: ZONE,
    ...overrides,
  };
}

/** A press that must go on to Stripe's page: answers the page's checkout. */
async function pressed(fake: FakeBilling, tier: Tier, interval: Interval) {
  const outcome = await startCheckoutFor(fake.deps, press(fake, tier, interval));
  if (outcome.kind !== "go") throw new Error(`the press was answered ${outcome.kind}`);
  return fake.stripe.sessions.at(-1)!;
}

/** The GOOD plan bought in the free month with nothing charged, read back once, the founder's note put aside, an hour on. */
async function goodWaiting(interval: Interval = "month") {
  const fake = earlyUserOnTheFreeMonth();
  const session = await pressed(fake, "low", interval);
  const good = fake.stripe.pay(session.id);
  await syncFromStripe(fake.deps, session.customer);
  fake.notes.length = 0;
  fake.clock.advance(HOUR);
  return { fake, good, customerId: session.customer };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(INTERVALS)("the EPIC plan bought in the free month by the %s, with no plan held", (interval) => {
  it("the press goes to Stripe's page at half price, to be charged today: no first payment's moment and no trial are sent", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const offer = offerOf(fake, "high", interval);
    const session = await pressed(fake, "high", interval);
    expect(session.params.line_items).toEqual([{ price: `price_fake_${lookupKeyFor("founders", "high", interval)}`, quantity: 1 }]);
    expect(session.params.subscription_data).not.toHaveProperty("billing_cycle_anchor");
    expect(session.params.subscription_data).not.toHaveProperty("proration_behavior");
    expect(JSON.stringify(session.params)).not.toMatch(/trial/i);
    expect(fake.store.consents).toHaveLength(1);
    expect(fake.store.consents[0]).toMatchObject({ tier: "high", interval, amountCents: foundersCents("high", interval), wordsVersion: offer.version, words: offer.text });
    expect(fake.store.consents[0].words).toContain(PAY_TODAY);
    expect(fake.store.consents[0].words).not.toMatch(/nothing today/i);
  });

  it("nothing opens while Stripe's page stands open, or when it is closed halfway: the account is on its free month", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const session = await pressed(fake, "high", interval);
    await syncFromStripe(fake.deps, session.customer);
    expect(opens(fake)).toBe("low");
    expect(rowOf(fake).paidTier).toBeNull();
    expect(standingOf(fake)?.freeUntil).toEqual(FREE_MONTH_ENDS);
    expect(fake.notes).toHaveLength(0);
  });

  it("a card that is refused opens nothing and charges nothing: still the free month, and the plan can be pressed for again", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const session = await pressed(fake, "high", interval);
    fake.stripe.declineFirstPayment(session.id);
    await syncFromStripe(fake.deps, session.customer);
    expect(opens(fake)).toBe("low");
    expect(rowOf(fake).paidTier).toBeNull();
    expect(viewOf(fake).kind).toBe("free-month");
    expect(fake.notes).toHaveLength(0);
    fake.clock.advance(60_000);
    expect((await startCheckoutFor(fake.deps, press(fake, "high", interval))).kind).toBe("go");
  });

  it("paid: the EPIC plan opens on that read, and its period counts from the day it was paid for", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const session = await pressed(fake, "high", interval);
    const paidAt = fake.clock.peek();
    const epic = fake.stripe.pay(session.id);
    expect(epic.latest_invoice).toMatchObject({ status: "paid" });
    await syncFromStripe(fake.deps, session.customer);

    const row = rowOf(fake);
    expect(row).toMatchObject({ stripeSubscriptionId: epic.id, paidTier: "high", paidInterval: interval, paidStatus: "active", paidAmountCents: foundersCents("high", interval), paidCancelAt: null });
    expect(row.paidPeriodEnd).toEqual(new Date(epic.items.data[0].current_period_end * 1000));
    expect(epic.items.data[0].current_period_start).toBe(secondsOf(paidAt));
    expect(row.paidPeriodEnd!.getTime()).toBeGreaterThan(FREE_MONTH_ENDS.getTime());
    expect(opens(fake)).toBe("high");

    // Nothing about it waits: no first payment ahead on the record, on Your plan or in the founder's note.
    expect(standingOf(fake)?.firstPaymentAt ?? null).toBeNull();
    const view = viewOf(fake);
    expect(view).toMatchObject({ kind: "paid", tier: "high", halfPrice: true, canMoveUp: false, day: row.paidPeriodEnd!.toISOString() });
    expect(view.firstPaymentAt ?? null).toBeNull();
    expect(firstPaymentLine(view, ZONE)).toBeNull();
    expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "new-plan", tier: "high", interval, amountCents: foundersCents("high", interval) }]);
  });

  it("a press from a window that still said nothing is paid today is turned away with today's words, and nothing is stored or asked of Stripe (T-32-92)", async () => {
    const fake = earlyUserOnTheFreeMonth();
    const outcome = await startCheckoutFor(fake.deps, press(fake, "high", interval, { wordsVersion: OLD_EPIC_VERSIONS[interval] }));
    expect(outcome).toMatchObject({ kind: "words-changed", why: "words", version: offerOf(fake, "high", interval).version });
    if (outcome.kind !== "words-changed") throw new Error("unreachable");
    expect(outcome.words.lines).toContain(PAY_TODAY);
    expect(outcome.version).not.toBe(OLD_EPIC_VERSIONS[interval]);
    expect(fake.store.consents).toHaveLength(0);
    expect(fake.stripe.sessions).toHaveLength(0);
    expect(fake.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
  });
});

describe.each(INTERVALS)("the EPIC plan by the %s, bought over a GOOD plan that waits for its first payment", (interval) => {
  /** The GOOD plan waiting, then the EPIC plan pressed for. Stripe's page stands open, and nothing has been paid. */
  async function pageOpen() {
    const held = await goodWaiting();
    const session = await pressed(held.fake, "high", interval);
    return { ...held, session };
  }
  /** The same, paid for on Stripe's page. Not yet read back. */
  async function paid() {
    const held = await pageOpen();
    const paidAt = held.fake.clock.peek();
    const epic = held.fake.stripe.pay(held.session.id);
    return { ...held, epic, paidAt };
  }
  const goodIsAsItWas = (fake: FakeBilling, good: FakeSubscription) => {
    expect(cancels(fake)).toBe(0);
    expect(good).toMatchObject({ status: "active", latest_invoice: null, ended_at: null, billing_cycle_anchor: secondsOf(FREE_MONTH_ENDS) });
    expect(rowOf(fake)).toMatchObject({ stripeSubscriptionId: good.id, paidTier: "low", paidStatus: "active", paidAmountCents: 300, paidCancelAt: null });
    expect(rowOf(fake).paidPeriodEnd).toEqual(FREE_MONTH_ENDS);
    expect(standingOf(fake)).toMatchObject({ firstPaymentAt: FREE_MONTH_ENDS, firstPaymentTier: "low" });
    expect(opens(fake)).toBe("low");
  };

  it("the window says they pay today, that EPIC opens right away, and that it takes the GOOD plan's place with nothing charged for it", async () => {
    const { fake } = await goodWaiting();
    const offer = offerOf(fake, "high", interval);
    expect(offer.replacesLowerPlan).toBe(true);
    expect(offer.firstPaymentAt).toBeNull();
    expect(offer.words.lines.slice(1, 3)).toEqual([PAY_TODAY, TAKES_ITS_PLACE]);
  });

  it("the press makes a page to be charged today and ends nothing", async () => {
    const { fake, good, session } = await pageOpen();
    expect(session.params.subscription_data).not.toHaveProperty("billing_cycle_anchor");
    expect(session.params.subscription_data).not.toHaveProperty("proration_behavior");
    expect(fake.store.consents.at(-1)).toMatchObject({ tier: "high", interval, amountCents: foundersCents("high", interval) });
    expect(fake.store.consents.at(-1)!.words).toContain(PAY_TODAY);
    expect(fake.store.consents.at(-1)!.words).toContain(TAKES_ITS_PLACE);
    goodIsAsItWas(fake, good);
  });

  it("Stripe's page closed halfway: the GOOD plan is as it was, however often Stripe is read", async () => {
    const { fake, good, customerId } = await pageOpen();
    for (let read = 0; read < 3; read += 1) await syncFromStripe(fake.deps, customerId);
    goodIsAsItWas(fake, good);
    expect(fake.notes).toHaveLength(0);
  });

  it("the card is refused: nothing is charged, the GOOD plan is as it was, and EPIC opens nothing", async () => {
    const { fake, good, session, customerId } = await pageOpen();
    const refused = fake.stripe.declineFirstPayment(session.id);
    expect(refused.status).toBe("incomplete");
    for (let read = 0; read < 2; read += 1) await syncFromStripe(fake.deps, customerId);
    goodIsAsItWas(fake, good);
    expect(fake.notes).toHaveLength(0);
  });

  it("refused, then pressed again: the unfinished try is closed, a new page is made, and paying it ends the GOOD plan", async () => {
    const { fake, good, session, customerId } = await pageOpen();
    const refused = fake.stripe.declineFirstPayment(session.id);
    await syncFromStripe(fake.deps, customerId);
    fake.clock.advance(60_000);

    const again = await pressed(fake, "high", interval);
    expect(again.id).not.toBe(session.id);
    expect(session.status).toBe("expired");
    expect(refused.status).toBe("incomplete_expired");
    goodIsAsItWas(fake, good);

    const epic = fake.stripe.pay(again.id);
    await syncFromStripe(fake.deps, customerId);
    expect(cancels(fake)).toBe(1);
    expect(good.status).toBe("canceled");
    expect(rowOf(fake)).toMatchObject({ stripeSubscriptionId: epic.id, paidTier: "high" });
  });

  it("refused, and Stripe is slow to close the unfinished try: the press starts nothing and the GOOD plan is as it was", async () => {
    const { fake, good, session } = await pageOpen();
    fake.stripe.declineFirstPayment(session.id, { closesSlowly: true });
    fake.clock.advance(60_000);
    const made = fake.stripe.sessions.length;
    const consents = fake.store.consents.length;
    expect(await startCheckoutFor(fake.deps, press(fake, "high", interval))).toEqual({ kind: "unfinished" });
    expect(fake.stripe.sessions).toHaveLength(made);
    expect(fake.store.consents).toHaveLength(consents);
    goodIsAsItWas(fake, good);
  });

  it("paid: one read ends the GOOD plan, after the EPIC plan's bill is seen paid, and the record is on EPIC from the day it was paid for", async () => {
    const { fake, good, epic, customerId, paidAt } = await paid();
    // Until Stripe is read, nothing has changed.
    expect(cancels(fake)).toBe(0);
    fake.calls.length = 0;
    await syncFromStripe(fake.deps, customerId);

    expect(cancels(fake)).toBe(1);
    expect(fake.calls.indexOf("stripe.listSubscriptions")).toBeLessThan(fake.calls.indexOf("stripe.cancelSubscriptionNow"));
    expect(fake.calls.indexOf("stripe.cancelSubscriptionNow")).toBeLessThan(fake.calls.indexOf("store.writePaidFacts"));
    // The GOOD plan made no bill, and was never charged.
    expect(good).toMatchObject({ status: "canceled", latest_invoice: null });
    expect(fake.stripe.charges).toHaveLength(0);

    const row = rowOf(fake);
    expect(row).toMatchObject({ stripeSubscriptionId: epic.id, paidTier: "high", paidInterval: interval, paidStatus: "active", paidAmountCents: foundersCents("high", interval), paidCancelAt: null });
    expect(epic.items.data[0].current_period_start).toBe(secondsOf(paidAt));
    expect(row.paidPeriodEnd).toEqual(new Date(epic.items.data[0].current_period_end * 1000));
    expect(opens(fake)).toBe("high");
    expect(standingOf(fake)?.firstPaymentAt ?? null).toBeNull();
    expect(viewOf(fake)).toMatchObject({ kind: "paid", tier: "high", canMoveUp: false });
    expect(firstPaymentLine(viewOf(fake), ZONE)).toBeNull();
  });

  it("the founder is told once, of a move up at the price paid, with no first payment to come, and never of a cancellation or of two plans", async () => {
    const { fake, customerId } = await paid();
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "moved-up", tier: "high", interval, amountCents: foundersCents("high", interval) }]);
  });

  it("reads that come twice, or before the payment: the GOOD plan is ended once, and only after the payment", async () => {
    const { fake, good, session, customerId } = await pageOpen();
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    goodIsAsItWas(fake, good);
    fake.stripe.pay(session.id);
    await Promise.all([syncFromStripe(fake.deps, customerId), syncFromStripe(fake.deps, customerId)]);
    await syncFromStripe(fake.deps, customerId);
    expect(good.status).toBe("canceled");
    expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow").length).toBeLessThanOrEqual(2);
    expect(kinds(fake)).toEqual(["moved-up"]);
    expect(rowOf(fake).paidTier).toBe("high");
  });

  it("an earlier try left unfinished beside the paid EPIC plan does not keep the GOOD plan alive to be charged", async () => {
    const { fake, good, customerId } = await paid();
    fake.stripe.addSubscription(customerId, { lookupKey: lookupKeyFor("founders", "high", interval), status: "incomplete", latest_invoice: { status: "open", created: secondsOf(fake.clock.peek()) } });
    await syncFromStripe(fake.deps, customerId);
    expect(cancels(fake)).toBe(1);
    expect(good.status).toBe("canceled");
    expect(rowOf(fake).paidTier).toBe("high");
  });

  it.each([
    ["an unfinished first payment", { status: "incomplete", latest_invoice: { status: "open", created: 0 } }],
    ["a failed card", { status: "past_due", latest_invoice: { status: "open", created: 0 } }],
    ["a plan Stripe calls unpaid", { status: "unpaid", latest_invoice: { status: "open", created: 0 } }],
    ["in force with an open bill", { status: "active", latest_invoice: { status: "open", created: 0 } }],
    ["in force with a bill named only by its id", { status: "active", latest_invoice: "in_fake_unread" }],
    ["in force with no bill and a first payment set for the free month's end, as EPIC was once sold", { status: "active", latest_invoice: null, billing_cycle_anchor: secondsOf(FREE_MONTH_ENDS) }],
  ] as const)("an EPIC plan that is not known to be paid (%s) never ends the GOOD plan and never opens EPIC", async (_name, state) => {
    const { fake, good, customerId } = await goodWaiting();
    fake.stripe.addSubscription(customerId, { lookupKey: lookupKeyFor("founders", "high", interval), ...state } as never);
    for (let read = 0; read < 2; read += 1) await syncFromStripe(fake.deps, customerId);
    expect(cancels(fake)).toBe(0);
    expect(good).toMatchObject({ status: "active", latest_invoice: null });
    expect(opens(fake)).not.toBe("high");
  });

  it("the ending fails: EPIC is held, the answer says so and the founder is told of two plans; the next read ends the GOOD plan", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { fake, good, customerId } = await paid();
    fake.stripe.failNext("cancelSubscriptionNow", new Error("Stripe is down"));
    const first = await syncFromStripe(fake.deps, customerId);
    expect(first).toMatchObject({ kind: "synced", liveCount: 2, lowerPlanNotEnded: true });
    expect(good.status).toBe("active");
    expect(opens(fake)).toBe("high");
    expect(kinds(fake)).toContain("two-plans");
    expect(fake.notes.find((note) => note.change.kind === "two-plans")?.change).toMatchObject({ lowerPlanChargesAt: FREE_MONTH_ENDS });

    const second = await syncFromStripe(fake.deps, customerId);
    expect(second).not.toHaveProperty("lowerPlanNotEnded");
    expect(good).toMatchObject({ status: "canceled", latest_invoice: null });
  });

  it("a press from a window that still said nothing is paid today is turned away, and the GOOD plan is as it was (T-32-92)", async () => {
    const { fake, good } = await goodWaiting();
    const made = fake.stripe.sessions.length;
    const outcome = await startCheckoutFor(fake.deps, press(fake, "high", interval, { wordsVersion: OLD_EPIC_VERSIONS[interval] }));
    expect(outcome).toMatchObject({ kind: "words-changed", why: "words" });
    if (outcome.kind !== "words-changed") throw new Error("unreachable");
    expect(outcome.words.lines).toEqual(expect.arrayContaining([PAY_TODAY, TAKES_ITS_PLACE]));
    expect(fake.stripe.sessions).toHaveLength(made);
    expect(fake.store.consents).toHaveLength(1);
    goodIsAsItWas(fake, good);
  });

  it("in the free month's last two hours the GOOD plan's own payment is minutes away: the press is told there is already a plan", async () => {
    const { fake, good } = await goodWaiting();
    fake.clock.set(MOMENTS["last two hours"]);
    const offer = offerOf(fake, "high", interval);
    expect(offer.replacesLowerPlan).toBe(false);
    expect(offer.words.lines).not.toContain(TAKES_ITS_PLACE);
    const made = fake.stripe.sessions.length;
    expect((await startCheckoutFor(fake.deps, press(fake, "high", interval))).kind).toBe("have-plan");
    expect(fake.stripe.sessions).toHaveLength(made);
    expect(cancels(fake)).toBe(0);
    expect(good.status).toBe("active");
  });
});

describe("an EPIC plan bought in the free month and then cancelled or refunded: what the account has is what the record says", () => {
  async function epicPaid(overGood: boolean) {
    const held = overGood ? await goodWaiting() : { fake: earlyUserOnTheFreeMonth(), good: null, customerId: "" };
    const session = await pressed(held.fake, "high", "month");
    const epic = held.fake.stripe.pay(session.id);
    await syncFromStripe(held.fake.deps, session.customer);
    held.fake.notes.length = 0;
    held.fake.clock.advance(DAY);
    return { ...held, epic, customerId: session.customer };
  }

  it("cancelled in Your plan: EPIC stays until the end of the month that was paid for, and nothing says they won't be charged", async () => {
    const { fake, epic, customerId } = await epicPaid(false);
    epic.cancel_at_period_end = true;
    epic.canceled_at = secondsOf(fake.clock.peek());
    await syncFromStripe(fake.deps, customerId);
    const end = new Date(epic.items.data[0].current_period_end * 1000);
    expect(rowOf(fake).paidCancelAt).toEqual(end);
    expect(opens(fake)).toBe("high");
    expect(opens(fake, new Date(end.getTime() - 1000))).toBe("high");
    expect(opens(fake, end)).toBe("free");
    const view = viewOf(fake);
    expect(view).toMatchObject({ kind: "ending", tier: "high", day: end.toISOString() });
    expect(cancelledNotChargedLine(view, ZONE)).toBeNull();
    expect(fake.notes.map((note) => note.change)).toEqual([expect.not.objectContaining({ beforeFirstPayment: true })]);
  });

  it.each([false, true])("refunded and ended at once inside the free month (bought over a waiting GOOD plan: %s): GOOD, free, until the free month ends, then FAIR", async (overGood) => {
    const { fake, epic, good, customerId } = await epicPaid(overGood);
    Object.assign(epic, { status: "canceled", canceled_at: secondsOf(fake.clock.peek()), ended_at: secondsOf(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);

    expect(opens(fake)).toBe("low");
    expect(opens(fake, new Date(FREE_MONTH_ENDS.getTime() - 1000))).toBe("low");
    expect(opens(fake, FREE_MONTH_ENDS)).toBe("free");
    // The GOOD plan that gave way is gone for good: no plan waits, and nothing is charged when the free month ends.
    if (good !== null) expect(good).toMatchObject({ status: "canceled", latest_invoice: null });
    const standing = standingOf(fake)!;
    expect(standing.freeUntil).toEqual(FREE_MONTH_ENDS);
    expect(standing.firstPaymentAt ?? null).toBeNull();

    // Your plan says so: the free month's own sentences.
    const view = viewOf(fake);
    expect(view).toMatchObject({ kind: "free-month", tier: "low" });
    expect(freeMonthLines(view, ZONE)).toContain(PRICING_COPY.early.freeThrough("Feb 4, 2027"));

    // And either plan can be bought again at half price: GOOD to wait for the free month's end, EPIC to be paid today.
    expect(offerOf(fake, "low", "month").firstPaymentAt).toEqual(FREE_MONTH_ENDS);
    expect(offerOf(fake, "high", "month")).toMatchObject({ firstPaymentAt: null, replacesLowerPlan: false });
    expect((await startCheckoutFor(fake.deps, press(fake, "low", "month"))).kind).toBe("go");
  });
});
