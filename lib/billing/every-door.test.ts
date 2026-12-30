import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { lastWholeDayText } from "@/lib/entitlements/founding";
import { earlyStanding, heldForGood, type EarlyStanding } from "@/lib/entitlements/reader";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { fakeBilling, type FakeBilling, type FakeRow, type FakeSubscription } from "./__fixtures__/fake-billing";
import { agreementWordsVersion, agreementText, agreementWords, moveUpText, moveUpWords, moveUpWordsVersion, OFFERED_PLANS, type OfferedPlan } from "./billing-copy";
import { checkoutOfferFor, startCheckoutFor } from "./checkout";
import { EARLY_COPY, earlyAgreementText, earlyMoveUpText, earlyMoveUpVersion, earlyMoveUpWords, type EarlyMoveUpInput } from "./early-copy";
import { foundersCents } from "./founders-guard";
import { moveUpOfferFor, startMoveUpFor, type MoveUpDeps, type MoveUpPlanLike, type MoveUpSessionParams } from "./move-up";
import { planDayText } from "./plan-view";
import { PORTAL_SETUP_NAMES, type ObservedPortalSetup } from "./portal-configs";
import { isFoundersLookupKey, LOOKUP_KEYS, lookupKeyFor } from "./stripe-catalog";
import { syncFromStripe } from "./sync";

/**
 * EVERY DOOR ON ONE TABLE (Phase 30, plan 30-04; FOUND-02, FOUND-03, FOUND-04; D-02, D-10, D-20, D-21, D-22).
 *
 * A plan is sold at three doors and no others: a first purchase (`startCheckoutFor`), the question a press on the
 * higher plan's button asks (`moveUpOfferFor`) and the move up itself (`startMoveUpFor`). This file walks every kind
 * of account through all three, with the pretend Stripe and the pretend record and no network, and holds two things at
 * each: nobody is offered a price they are not owed, and nobody owed half price is asked for more.
 *
 * Each account is a record, as the database would hold it. Where it stands as an early user and whether it is held on
 * the top plan for good are worked out from that record by the reader's own two rules, exactly as the server works
 * them out for a real request (`resolveEntitlements` in `lib/entitlements-server.ts`), and handed to the door the way
 * the action hands them (`app/actions/billing.ts`). Nothing about an account is typed at a door.
 *
 * What was sold is read back from the pretend Stripe and the pretend record: the price Stripe was asked to sell, by
 * its lookup key, and the amount and the words stored with the shaper's yes. Every plan's name and price comes from
 * the tier table and the price list, never typed here.
 */

const USER = "user_at_the_door";
const ORIGIN = "https://www.shaperassistant.com";
const ZONE = "America/Los_Angeles";
const DAY = 24 * 60 * 60 * 1000;
const TOP_TIER = "high";

/**
 * The day the Terms of Service are dated, read from the real Terms page the way the server reads it and handed to each
 * door the way the action hands it (Phase 30, D-17). Never typed here.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;

// ---------------------------------------------------------------------------------------------------------------------------
// Who comes to the door
// ---------------------------------------------------------------------------------------------------------------------------

interface Who {
  /** The account in a few plain words, for a row's name. */
  says: string;
  /** The account's record at `now`, as the database would hold it. */
  row(now: Date): Partial<FakeRow>;
}

/** An early user whose launch moment was `days` ago (or is still to come, for a negative number). */
const launched =
  (days: number) =>
  (now: Date): Partial<FakeRow> => ({ foundingLaunchAt: new Date(now.getTime() - days * DAY) });

/**
 * A shaper who held the top plan as a gift before launch, as the marking run leaves them (D-22): the gift ended at
 * their launch moment, and from then on they are an early user like any other.
 */
const giftEndedAtLaunch =
  (days: number) =>
  (now: Date): Partial<FakeRow> => {
    const launch = new Date(now.getTime() - days * DAY);
    return { grantTier: TOP_TIER, grantEndsAt: launch, foundingLaunchAt: launch };
  };

const STRANGER: Who = { says: "a shaper who is not an early user", row: () => ({}) };
const FREE_MONTH: Who = { says: "an early user in the free month", row: launched(10) };
const INSIDE: Who = { says: "an early user past the free month and inside the 60 days", row: launched(40) };
const LATE: Who = { says: "an early user after the 60 days", row: launched(70) };
const NOT_YET: Who = { says: "an account whose launch moment is still to come", row: launched(-5) };
const GIFT_ENDED_FREE_MONTH: Who = { says: "a shaper whose gift of the top plan ended at launch, in the free month", row: giftEndedAtLaunch(10) };
const GIFT_ENDED_INSIDE: Who = { says: "a shaper whose gift of the top plan ended at launch, inside the 60 days", row: giftEndedAtLaunch(40) };
const GIFT_ENDED_LATE: Who = { says: "a shaper whose gift of the top plan ended at launch, after the 60 days", row: giftEndedAtLaunch(70) };
const OWNER: Who = {
  says: "the site owner, who holds the top plan with no end date and has a launch moment like everyone",
  row: (now) => ({ grantTier: TOP_TIER, grantEndsAt: null, foundingLaunchAt: new Date(now.getTime() - 10 * DAY) }),
};
const OWNER_LATE: Who = {
  says: "the site owner after the 60 days",
  row: (now) => ({ grantTier: TOP_TIER, grantEndsAt: null, foundingLaunchAt: new Date(now.getTime() - 70 * DAY) }),
};
const GIVEN_FOR_GOOD: Who = { says: "an account given the top plan with no end date, and no launch moment", row: () => ({ grantTier: TOP_TIER, grantEndsAt: null }) };

/** Owed half price today: an early user inside the 60 days, the free month included. */
const OWED: readonly Who[] = [FREE_MONTH, INSIDE, GIFT_ENDED_FREE_MONTH, GIFT_ENDED_INSIDE];
/** Not owed half price today, and sold the usual price. */
const NOT_OWED: readonly Who[] = [STRANGER, LATE, NOT_YET, GIFT_ENDED_LATE];
/** Held on the top plan for good, and sold nothing. */
const HELD: readonly Who[] = [OWNER, OWNER_LATE, GIVEN_FOR_GOOD];

// ---------------------------------------------------------------------------------------------------------------------------
// The doors
// ---------------------------------------------------------------------------------------------------------------------------

interface Door {
  billing: FakeBilling;
  deps: MoveUpDeps;
  customerId: string;
  /** Every page of Stripe's opened for a move up, with the key it carried. */
  pages: { params: MoveUpSessionParams; idempotencyKey: string }[];
  /** What the server itself reads about the account for a request made now, by the reader's own two rules. */
  onRecord(): { early: EarlyStanding | null; heldForGood: boolean };
}

/** One of the seven portal setups as the pretend Stripe holds it, under an id made from its own name. */
function setup(name: string): ObservedPortalSetup {
  return {
    id: `bpc_${name}`,
    active: true,
    isDefault: false,
    livemode: false,
    mark: name,
    name,
    headline: null,
    privacyUrl: null,
    termsUrl: null,
    returnUrl: null,
    loginPage: false,
    customerUpdate: false,
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [],
    prorationBehavior: "always_invoice",
    scheduleConditions: [],
    cancelEnabled: false,
    cancelMode: null,
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
    paymentMethodUpdate: false,
    invoiceHistory: false,
  };
}

/** The doors as one account finds them: a customer at the pretend Stripe, the account's own record, the seven setups. */
function door(who: Who): Door {
  const billing = fakeBilling();
  const customerId = billing.stripe.addCustomer(USER);
  billing.store.addRow(USER, { stripeCustomerId: customerId, ...who.row(billing.clock.peek()) });
  const pages: Door["pages"] = [];
  const setups = PORTAL_SETUP_NAMES.map(setup);

  const moveUp: MoveUpDeps["moveUp"] = {
    async plansOf(asked) {
      return billing.stripe.subscriptions
        .filter((subscription) => subscription.customer === asked)
        .map((subscription): MoveUpPlanLike => {
          const item = subscription.items.data[0];
          const product = typeof item.price.product === "string" ? item.price.product : item.price.product.id;
          return {
            id: subscription.id,
            status: subscription.status,
            cancel_at: subscription.cancel_at,
            cancel_at_period_end: subscription.cancel_at_period_end,
            // As the server's own cut of a plan carries them (plan 30-12): the moment its billing is counted from, and
            // its price's own figure.
            billing_cycle_anchor: subscription.billing_cycle_anchor ?? null,
            items: {
              data: [
                {
                  id: `si_${subscription.id}`,
                  current_period_end: item.current_period_end,
                  price: { id: item.price.id ?? "price_fake_unknown", product, recurring: item.price.recurring, unit_amount: item.price.unit_amount ?? null },
                },
              ],
            },
          };
        });
    },
    async portalSetups() {
      return setups;
    },
    async createMoveUpSession(params, idempotencyKey) {
      pages.push({ params: structuredClone(params), idempotencyKey });
      return `https://billing.stripe.example/p/session/${idempotencyKey}`;
    },
  };

  return {
    billing,
    deps: { billing: billing.deps, moveUp },
    customerId,
    pages,
    onRecord: () => {
      const record = billing.store.recordOf(USER);
      const now = billing.clock.peek();
      return { early: earlyStanding(record, now), heldForGood: heldForGood(record, now) };
    },
  };
}

/** Stripe holds a plan for the account on this price, and the app has read Stripe since, as it does on every way back. */
async function holds(at: Door, lookupKey: string, overrides: Partial<Omit<FakeSubscription, "items" | "customer">> = {}): Promise<FakeSubscription> {
  const plan = at.billing.stripe.addSubscription(at.customerId, { lookupKey, ...overrides });
  await syncFromStripe(at.billing.deps, at.customerId);
  return plan;
}

/** The lookup key of a price the pretend Stripe holds, from its id. */
function keyOfPrice(at: Door, priceId: string | null | undefined): string | null {
  return at.billing.stripe.prices.find((price) => price.id === priceId)?.lookupKey ?? null;
}

/** What has been sold at this account's doors so far, read back from the pretend Stripe and the pretend record. */
function sold(at: Door) {
  const consents = at.billing.store.consents;
  const checkouts = at.billing.stripe.sessions;
  const consent = consents.length > 0 ? consents[consents.length - 1] : null;
  const checkout = checkouts.length > 0 ? checkouts[checkouts.length - 1] : null;
  const page = at.pages.length > 0 ? at.pages[at.pages.length - 1] : null;
  return {
    /** The price Stripe was asked to sell, by its lookup key: a new plan's, or the one a plan is moved to. */
    price: keyOfPrice(at, checkout?.params.line_items[0].price ?? page?.params.flow_data.subscription_update_confirm.items[0].price),
    /** The portal setup a move up was opened in. */
    setup: page?.params.configuration ?? null,
    /** What the yes was stored at, in cents, and the words stored with it. */
    cents: consent?.amountCents ?? null,
    words: consent?.words ?? null,
    yeses: consents.length,
    checkouts: checkouts.length,
    pages: at.pages.length,
  };
}

/** Nothing at all was sold: no yes stored, no checkout made, no page of Stripe's opened. */
const NOTHING = { price: null, setup: null, cents: null, words: null, yeses: 0, checkouts: 0, pages: 0 };

/**
 * The offer the server itself makes this account for a plan right now: from the account's own record, the server's
 * clock, and the zone the browser names (plan 30-11, D-24). It is what an honest window shows.
 */
function offered(at: Door, plan: OfferedPlan) {
  return checkoutOfferFor(plan, at.onRecord().early, TERMS_DAY, { now: at.billing.clock.peek(), timeZone: ZONE });
}

/** The day this account's free month ends, as the words write it where the shaper is. Null once the month is over. */
const freeMonthEndDay = (at: Door) => planDayText(at.onRecord().early?.freeMonthEnds ?? null, ZONE);

/**
 * A press on Continue to Payment for a plan. With nothing else said, the browser sends what an honest window sends:
 * the plan's own name, a yes, the version of the words the server showed this account, and where it is.
 */
async function buys(at: Door, plan: OfferedPlan, sent: { lookupKey?: unknown; wordsVersion?: unknown; termsDay?: string | null } = {}) {
  const onRecord = at.onRecord();
  const termsDay = "termsDay" in sent ? (sent.termsDay ?? null) : TERMS_DAY;
  const answer = await startCheckoutFor(at.billing.deps, {
    clerkUserId: USER,
    lookupKey: "lookupKey" in sent ? sent.lookupKey : plan.lookupKey,
    agreed: true,
    wordsVersion: "wordsVersion" in sent ? sent.wordsVersion : offered(at, plan)?.version,
    origin: ORIGIN,
    returnPath: "/pricing",
    termsDay,
    timeZone: ZONE,
    ...onRecord,
  });
  return { answer, ...sold(at) };
}

/**
 * A press on the higher plan's button, then on the move-up window's own. With nothing else said, the browser sends
 * back the version of the words the server showed.
 */
async function movesUp(at: Door, sent: { wordsVersion?: unknown; termsDay?: string | null } = {}) {
  const onRecord = at.onRecord();
  const termsDay = "termsDay" in sent ? (sent.termsDay ?? null) : TERMS_DAY;
  const offer = await moveUpOfferFor(at.deps, { clerkUserId: USER, timeZone: ZONE, termsDay, ...onRecord });
  const answer = await startMoveUpFor(at.deps, {
    clerkUserId: USER,
    agreed: true,
    wordsVersion: "wordsVersion" in sent ? sent.wordsVersion : offer.kind === "move-up" ? offer.wordsVersion : "",
    origin: ORIGIN,
    returnPath: "/",
    timeZone: ZONE,
    termsDay,
    ...onRecord,
  });
  return { offer, answer, ...sold(at) };
}

// ---------------------------------------------------------------------------------------------------------------------------
// What each plan costs, from the two price lists
// ---------------------------------------------------------------------------------------------------------------------------

const planSays = (plan: Pick<OfferedPlan, "tier" | "interval">) => `the ${TIER_NAMES[plan.tier]} plan by the ${plan.interval}`;
const halfKey = (plan: OfferedPlan) => lookupKeyFor("founders", plan.tier, plan.interval);
const halfCents = (plan: Pick<OfferedPlan, "tier" | "interval">) => foundersCents(plan.tier, plan.interval)!;
const usualCents = (plan: Pick<OfferedPlan, "tier" | "interval">) => TIER_PRICE_CENTS[plan.tier][plan.interval];
const INTERVALS = ["month", "year"] as const;
const HIGHER = (interval: (typeof INTERVALS)[number]) => ({ tier: "high" as const, interval });

/** The day a pretend plan renews, as the words write it where the shaper is. */
const renewalDay = (plan: FakeSubscription) => planDayText(new Date(plan.items.data[0].current_period_end * 1000), ZONE)!;

/** What the half-price move's words are made from. */
const halfMove = (interval: (typeof INTERVALS)[number], renewsOn: string): EarlyMoveUpInput => ({
  interval,
  renewsOn,
  cents: halfCents(HIGHER(interval)),
  usualCents: usualCents(HIGHER(interval)),
  halfPriceLastDay: null,
  termsDay: TERMS_DAY,
});

/** What the late move's words are made from: the usual price, and the last whole day half price could be started. */
const lateMove = (interval: (typeof INTERVALS)[number], renewsOn: string, ended: Date | null): EarlyMoveUpInput => ({
  interval,
  renewsOn,
  cents: usualCents(HIGHER(interval)),
  usualCents: usualCents(HIGHER(interval)),
  halfPriceLastDay: lastWholeDayText(ended, ZONE),
  termsDay: TERMS_DAY,
});

/** Every pairing of an account with one of the four plans a browser may name. */
const withEachPlan = (accounts: readonly Who[]) => accounts.flatMap((who) => OFFERED_PLANS.map((plan) => [`${who.says} buys ${planSays(plan)}`, who, plan] as const));

// ---------------------------------------------------------------------------------------------------------------------------
// The table
// ---------------------------------------------------------------------------------------------------------------------------

describe("who comes to the door, as the server reads each account's own record", () => {
  it("the two price lists are what the table expects: half price is half the usual, for every plan", () => {
    for (const plan of OFFERED_PLANS) {
      expect(halfCents(plan) * 2, planSays(plan)).toBe(usualCents(plan));
      expect(isFoundersLookupKey(halfKey(plan))).toBe(true);
      expect(isFoundersLookupKey(plan.lookupKey)).toBe(false);
    }
  });

  it.each(OWED.map((who) => [who.says, who] as const))("%s: the 60 days are open, and the account is not held for good", (_says, who) => {
    const { early, heldForGood: held } = door(who).onRecord();
    expect(early?.halfPriceUntil).toBeInstanceOf(Date);
    expect(early?.halfPriceEndedAt).toBeNull();
    expect(held).toBe(false);
  });

  it("in the free month the free month's end is read; past it, it is not", () => {
    for (const who of [FREE_MONTH, GIFT_ENDED_FREE_MONTH]) expect(door(who).onRecord().early?.freeUntil, who.says).toBeInstanceOf(Date);
    for (const who of [INSIDE, GIFT_ENDED_INSIDE]) expect(door(who).onRecord().early?.freeUntil, who.says).toBeNull();
  });

  it("after the 60 days their end is read as passed; with no launch moment, or one still to come, the account stands nowhere", () => {
    for (const who of [LATE, GIFT_ENDED_LATE]) {
      const { early, heldForGood: held } = door(who).onRecord();
      expect(early, who.says).toMatchObject({ freeUntil: null, halfPriceUntil: null });
      expect(early?.halfPriceEndedAt, who.says).toBeInstanceOf(Date);
      expect(held).toBe(false);
    }
    for (const who of [STRANGER, NOT_YET]) expect(door(who).onRecord(), who.says).toEqual({ early: null, heldForGood: false });
  });

  it("the site owner is held for good, and inside the 60 days the record still reads them as open: only being held for good keeps a plan from being sold", () => {
    for (const who of HELD) expect(door(who).onRecord().heldForGood, who.says).toBe(true);
    expect(door(OWNER).onRecord().early?.halfPriceUntil).toBeInstanceOf(Date);
    expect(door(OWNER_LATE).onRecord().early?.halfPriceUntil).toBeNull();
    expect(door(GIVEN_FOR_GOOD).onRecord().early).toBeNull();
  });
});

describe("a first purchase (FOUND-02, D-02)", () => {
  it.each(withEachPlan([INSIDE, GIFT_ENDED_INSIDE]))("%s: half price, in the early user's words, and the yes is stored at half price", async (_says, who, plan) => {
    const at = door(who);
    const bought = await buys(at, plan);
    expect(bought).toEqual({
      answer: { kind: "go", url: expect.any(String) },
      price: halfKey(plan),
      setup: null,
      cents: halfCents(plan),
      words: earlyAgreementText({ lookupKey: plan.lookupKey, earlyCents: halfCents(plan), usualCents: usualCents(plan), freeMonth: false, termsDay: TERMS_DAY }),
      yeses: 1,
      checkouts: 1,
      pages: 0,
    });
    // Past the free month there is nothing to give up by paying, so the words say nothing about a charge today.
    expect(bought.words).not.toContain(EARLY_COPY.chargedToday);
    // Stripe was asked about that one price and no other.
    expect(at.billing.stripe.activePricesAsked).toEqual([halfKey(plan)]);
  });

  it.each(withEachPlan(NOT_OWED))("%s: the usual price, in the usual words, and no half price is even asked about", async (_says, who, plan) => {
    const at = door(who);
    expect(await buys(at, plan)).toEqual({
      answer: { kind: "go", url: expect.any(String) },
      price: plan.lookupKey,
      setup: null,
      cents: usualCents(plan),
      words: agreementText(plan.lookupKey, TERMS_DAY),
      yeses: 1,
      checkouts: 1,
      pages: 0,
    });
    expect(at.billing.stripe.activePricesAsked).toEqual([plan.lookupKey]);
  });
});

describe("start paying now, in the free month (D-06, D-24)", () => {
  it.each(withEachPlan([FREE_MONTH, GIFT_ENDED_FREE_MONTH]))("%s: half price, and the words say when it is paid for: nothing today for the plan the free month gives, with the day named, and today for the plan above it", async (_says, who, plan) => {
    const at = door(who);
    const day = freeMonthEndDay(at)!;
    const bought = await buys(at, plan);
    expect(bought).toEqual({
      answer: { kind: "go", url: expect.any(String) },
      price: halfKey(plan),
      setup: null,
      cents: halfCents(plan),
      words: earlyAgreementText({
        lookupKey: plan.lookupKey,
        earlyCents: halfCents(plan),
        usualCents: usualCents(plan),
        freeMonth: true,
        termsDay: TERMS_DAY,
        ...(plan.tier === TOP_TIER ? { paysToday: true } : { firstPaymentDay: day }),
      }),
      yeses: 1,
      checkouts: 1,
      pages: 0,
    });
    // Ten days in, the free month's end is far enough ahead for the first payment to wait for it (D-24). The lower plan
    // is the one the free month already gives, so it starts that day. The top plan is paid for today and opens right
    // away (32-CONTEXT D-14): its words never say nothing is paid today.
    expect(bought.words).toContain(plan.tier === TOP_TIER ? EARLY_COPY.payTodayOpens(TIER_NAMES[plan.tier]) : EARLY_COPY.payNothingToday(day));
    if (plan.tier === TOP_TIER) expect(bought.words).not.toMatch(/nothing today/i);
    expect(bought.words).not.toContain(EARLY_COPY.chargedToday);
  });

  /** What Stripe was told about when to charge, on the last checkout made at this door. */
  const charging = (at: Door) => at.billing.stripe.sessions[at.billing.stripe.sessions.length - 1].params.subscription_data;
  /** The moment an account's free month ends, read from its own record the way the server reads it. */
  const freeMonthEnds = (at: Door) => at.onRecord().early!.freeMonthEnds!;

  it.each(withEachPlan([FREE_MONTH, GIFT_ENDED_FREE_MONTH]))(
    "%s: Stripe is asked for the early user's price, told to take the lower plan's first payment at the moment the free month ends and nothing before it, and the top plan's today, and the yes is stored at that price",
    async (_says, who, plan) => {
      const at = door(who);
      const ends = freeMonthEnds(at);
      const bought = await buys(at, plan);
      expect(bought).toMatchObject({ answer: { kind: "go" }, price: halfKey(plan), cents: halfCents(plan), yeses: 1, checkouts: 1, pages: 0 });
      if (plan.tier === TOP_TIER) {
        // Charged at the purchase (32-CONTEXT D-14): no first payment's moment is sent.
        expect(Object.keys(charging(at))).toEqual(["metadata"]);
      } else {
        expect(charging(at).billing_cycle_anchor).toBe(Math.ceil(ends.getTime() / 1000));
        expect(charging(at).proration_behavior).toBe("none");
        // Never a trial: Stripe refuses one this short, and a trial would say "free trial" on its page.
        expect(Object.keys(charging(at)).sort()).toEqual(["billing_cycle_anchor", "metadata", "proration_behavior"]);
      }
      // The figure stored with the yes is the price list's own for that plan, and half the usual.
      expect(bought.cents! * 2).toBe(usualCents(plan));
      expect(at.billing.stripe.activePricesAsked).toEqual([halfKey(plan)]);
    },
  );

  it("the four early prices are the four figures a yes is stored at: no two plans share one", () => {
    expect(OFFERED_PLANS.map(halfCents).sort((a, b) => a - b)).toEqual([300, 750, 2400, 6000]);
  });

  it.each(withEachPlan([FREE_MONTH]))("%s in the last two hours of the free month: charged today at the early user's price, with no first payment's moment sent", async (_says, who, plan) => {
    const at = door(who);
    at.billing.clock.set(new Date(freeMonthEnds(at).getTime() - 60 * 60 * 1000));
    const bought = await buys(at, plan);
    expect(bought).toMatchObject({ answer: { kind: "go" }, price: halfKey(plan), cents: halfCents(plan), yeses: 1, checkouts: 1 });
    expect(bought.words).toBe(earlyAgreementText({ lookupKey: plan.lookupKey, earlyCents: halfCents(plan), usualCents: usualCents(plan), freeMonth: true, termsDay: TERMS_DAY }));
    expect(bought.words).toContain(EARLY_COPY.chargedToday);
    expect(Object.keys(charging(at))).toEqual(["metadata"]);
  });

  it("the words agreed to and what Stripe is told always go together: a first payment's moment is sent exactly when the stored words say nothing is paid today", async () => {
    for (const hoursLeft of [24 * 20, 3, 2.01, 1.99, 1, 0.02]) {
      for (const plan of OFFERED_PLANS) {
        const at = door(FREE_MONTH);
        at.billing.clock.set(new Date(freeMonthEnds(at).getTime() - hoursLeft * 60 * 60 * 1000));
        const bought = await buys(at, plan);
        expect(bought.answer, `${hoursLeft} hours left`).toMatchObject({ kind: "go" });
        const waits = "billing_cycle_anchor" in charging(at);
        // Only the plan the free month gives ever waits, and only with more than two hours left.
        expect(waits, `${hoursLeft} hours left`).toBe(hoursLeft > 2 && plan.tier !== TOP_TIER);
        expect(bought.words!.includes("You pay nothing today."), `${hoursLeft} hours left`).toBe(waits);
        expect(bought.words!.includes(EARLY_COPY.chargedToday), `${hoursLeft} hours left`).toBe(hoursLeft <= 2);
        expect(bought.words!.includes(EARLY_COPY.payTodayOpens(TIER_NAMES.high)), `${hoursLeft} hours left`).toBe(hoursLeft > 2 && plan.tier === TOP_TIER);
      }
    }
  });

});

describe("a plan bought in the free month and not yet charged, at all three doors (plan 30-12, D-24)", () => {
  const planOf = (tier: "low" | "high", interval: (typeof INTERVALS)[number]) => OFFERED_PLANS.find((plan) => plan.tier === tier && plan.interval === interval)!;
  const LOWER_PLANS = INTERVALS.map((interval) => planOf("low", interval));
  const TOP_PLANS = INTERVALS.map((interval) => planOf("high", interval));
  /** The sentence that the top plan takes the lower one's place, with the lower plan's name from the tier table. */
  const TAKES_ITS_PLACE = EARLY_COPY.takesPlaceOf(TIER_NAMES.low);
  const HOUR = 60 * 60 * 1000;

  interface Held {
    at: Door;
    plan: FakeSubscription;
  }

  /** An early user in the free month buys a plan on Stripe's page, is charged nothing, and the app reads Stripe. */
  async function boughtInTheFreeMonth(tier: "low" | "high", interval: (typeof INTERVALS)[number] = "month"): Promise<Held> {
    const at = door(FREE_MONTH);
    const first = await buys(at, planOf(tier, interval));
    if (first.answer.kind !== "go") throw new Error(`the first purchase was answered ${first.answer.kind}`);
    const plan = at.billing.stripe.pay(at.billing.stripe.sessions[0].id);
    await syncFromStripe(at.billing.deps, at.customerId);
    return { at, plan };
  }
  /** The same, then cancelled in Stripe's pages: it stops at its first payment's moment, and is still live until then. */
  async function thenCancelled(held: Promise<Held>): Promise<Held> {
    const { at, plan } = await held;
    plan.cancel_at = plan.billing_cycle_anchor ?? null;
    await syncFromStripe(at.billing.deps, at.customerId);
    return { at, plan };
  }
  /** The same, with the clock moved into the free month's last two hours. */
  async function thenLastTwoHours(held: Promise<Held>): Promise<Held> {
    const { at, plan } = await held;
    at.billing.clock.set(new Date(at.onRecord().early!.freeMonthEnds!.getTime() - HOUR));
    return { at, plan };
  }

  /** What was sold by the one purchase that set the account up: the row every refusal is held against. */
  const ONLY_THE_FIRST = { yeses: 1, checkouts: 1, pages: 0 };
  const cancels = (at: Door) => at.billing.calls.filter((call) => call === "stripe.cancelSubscriptionNow").length;

  const LOWER_WAITING: [string, () => Promise<Held>][] = [
    ["the lower plan by the month, bought and not yet charged", () => boughtInTheFreeMonth("low", "month")],
    ["the lower plan by the year, bought and not yet charged", () => boughtInTheFreeMonth("low", "year")],
    ["the lower plan, bought, not yet charged, then cancelled and still live", () => thenCancelled(boughtInTheFreeMonth("low", "month"))],
  ];

  describe.each(LOWER_WAITING)("%s", (_says, account) => {
    it("the record knows it: a first payment ahead, for the lower plan, and the 60 days open", async () => {
      const { at, plan } = await account();
      expect(at.onRecord()).toMatchObject({ heldForGood: false, early: { freeUntil: null, firstPaymentTier: "low", firstPaymentAt: new Date(plan.billing_cycle_anchor! * 1000) } });
      expect(at.onRecord().early!.halfPriceUntil).not.toBeNull();
    });

    it.each(TOP_PLANS.map((plan) => [planSays(plan), plan] as const))("the first door, %s: a payment page at the early user's price, in words that say it takes the lower plan's place, and the lower plan is not touched", async (_plan, plan) => {
      const { at, plan: lower } = await account();
      const bought = await buys(at, plan);
      expect(bought.answer).toMatchObject({ kind: "go" });
      expect(bought).toMatchObject({ price: halfKey(plan), cents: halfCents(plan), yeses: 2, checkouts: 2, pages: 0 });
      expect(bought.words!.split("\n")).toContain(TAKES_ITS_PLACE);
      expect(bought.words).toBe(offered(at, plan)!.text);
      // The top plan is paid for today (32-CONTEXT D-14): its words say so, and no first payment's moment is sent.
      expect(bought.words!.split("\n")).toContain(EARLY_COPY.payTodayOpens(TIER_NAMES.high));
      expect(bought.words!.split("\n").indexOf(TAKES_ITS_PLACE)).toBe(bought.words!.split("\n").indexOf(EARLY_COPY.payTodayOpens(TIER_NAMES.high)) + 1);
      expect(Object.keys(at.billing.stripe.sessions[1].params.subscription_data)).toEqual(["metadata"]);
      expect(lower.status).toBe("active");
      expect(cancels(at)).toBe(0);
    });

    it.each(TOP_PLANS.map((plan) => [planSays(plan), plan] as const))("the first door, %s, in words without that sentence: the server's own words back, and nothing is sold", async (_plan, plan) => {
      const { at } = await account();
      const plain = checkoutOfferFor(plan, { ...at.onRecord().early!, firstPaymentAt: null, firstPaymentTier: null }, TERMS_DAY, { now: at.billing.clock.peek(), timeZone: ZONE })!;
      const again = await buys(at, plan, { wordsVersion: plain.version });
      expect(again.answer).toMatchObject({ kind: "words-changed", version: offered(at, plan)!.version });
      expect(again).toMatchObject(ONLY_THE_FIRST);
    });

    it.each(LOWER_PLANS.map((plan) => [planSays(plan), plan] as const))("the first door, %s: they have a plan already, and nothing is sold", async (_plan, plan) => {
      const { at, plan: lower } = await account();
      expect(await buys(at, plan)).toMatchObject({ answer: { kind: "have-plan", unlocked: true }, ...ONLY_THE_FIRST });
      expect(lower.status).toBe("active");
    });

    it("the second and third doors: a press on the top plan's button is told to buy, and a move up is refused with no page of Stripe's asked for", async () => {
      const { at, plan: lower } = await account();
      expect(await movesUp(at)).toEqual({ offer: { kind: "buy", beforeFirstCharge: true }, answer: { kind: "buy", beforeFirstCharge: true }, ...sold(at) });
      expect(sold(at)).toMatchObject(ONLY_THE_FIRST);
      expect(lower.status).toBe("active");
      expect(cancels(at)).toBe(0);
    });
  });

  describe.each(INTERVALS.map((interval) => [interval] as const))("the top plan by the %s, bought in the free month and paid for that day", (interval) => {
    it.each(OFFERED_PLANS.map((plan) => [planSays(plan), plan] as const))("the first door, %s: they have a plan already, in words that never say a plan gives way", async (_plan, plan) => {
      const { at, plan: top } = await boughtInTheFreeMonth("high", interval);
      // It was charged when it was bought, so no first payment is ahead, and no plan is named for one.
      expect(top.latest_invoice).toMatchObject({ status: "paid" });
      expect(at.onRecord().early!.firstPaymentAt ?? null).toBeNull();
      expect(at.onRecord().early!.firstPaymentTier ?? null).toBeNull();
      expect(offered(at, plan)!.text.split("\n")).not.toContain(TAKES_ITS_PLACE);
      expect(await buys(at, plan)).toMatchObject({ answer: { kind: "have-plan", unlocked: true }, ...ONLY_THE_FIRST });
      expect(top.status).toBe("active");
      expect(cancels(at)).toBe(0);
    });

    it("the second and third doors: sent to Your plan, and nothing is sold", async () => {
      const { at } = await boughtInTheFreeMonth("high", interval);
      expect(await movesUp(at)).toEqual({ offer: { kind: "your-plan", standing: "not-good" }, answer: { kind: "your-plan", standing: "not-good" }, ...sold(at) });
      expect(sold(at)).toMatchObject(ONLY_THE_FIRST);
    });
  });

  describe("the lower plan, bought and not yet charged, in the free month's last two hours", () => {
    const account = () => thenLastTwoHours(boughtInTheFreeMonth("low", "month"));

    it.each(OFFERED_PLANS.map((plan) => [planSays(plan), plan] as const))("the first door, %s: they have a plan already, the words never say a plan gives way, and nothing is sold", async (_plan, plan) => {
      const { at, plan: lower } = await account();
      const offer = offered(at, plan)!;
      expect(offer.firstPaymentAt).toBeNull();
      expect(offer.text.split("\n")).not.toContain(TAKES_ITS_PLACE);
      expect(await buys(at, plan)).toMatchObject({ answer: { kind: "have-plan", unlocked: true }, ...ONLY_THE_FIRST });
      expect(lower.status).toBe("active");
      expect(cancels(at)).toBe(0);
    });

    it("the second and third doors: sent to Your plan, and no page of Stripe's is asked for", async () => {
      const { at } = await account();
      expect(await movesUp(at)).toEqual({ offer: { kind: "your-plan", standing: "not-charged" }, answer: { kind: "your-plan", standing: "not-charged" }, ...sold(at) });
      expect(sold(at)).toMatchObject(ONLY_THE_FIRST);
    });
  });
});

describe("a move up from the lower plan (D-10)", () => {
  it.each(INTERVALS.flatMap((interval) => [INSIDE, GIFT_ENDED_INSIDE].map((who) => [who.says, interval, who] as const)))(
    "%s, paying half price for the lower plan by the %s: the higher plan at half price, on a page that lists those two prices and no other",
    async (_says, interval, who) => {
      const at = door(who);
      const plan = await holds(at, lookupKeyFor("founders", "low", interval));
      const moved = await movesUp(at);
      const said = halfMove(interval, renewalDay(plan));
      expect(moved.offer).toMatchObject({ kind: "move-up", words: earlyMoveUpWords(said), wordsVersion: earlyMoveUpVersion(said) });
      expect(moved).toMatchObject({
        answer: { kind: "go", url: expect.any(String) },
        price: lookupKeyFor("founders", "high", interval),
        setup: `bpc_founders-move-up-${interval}`,
        cents: halfCents(HIGHER(interval)),
        words: earlyMoveUpText(said),
        yeses: 1,
        checkouts: 0,
        pages: 1,
      });
    },
  );

  it.each(INTERVALS.flatMap((interval) => [LATE, GIFT_ENDED_LATE].map((who) => [who.says, interval, who] as const)))(
    "%s, still paying half price for the lower plan by the %s: the higher plan at its usual price, and the words say the last day half price could be started",
    async (_says, interval, who) => {
      const at = door(who);
      const plan = await holds(at, lookupKeyFor("founders", "low", interval));
      const moved = await movesUp(at);
      const said = lateMove(interval, renewalDay(plan), at.onRecord().early?.halfPriceEndedAt ?? null);
      expect(said.halfPriceLastDay).not.toBeNull();
      expect(moved.offer).toMatchObject({ kind: "move-up", words: earlyMoveUpWords(said), wordsVersion: earlyMoveUpVersion(said) });
      expect(moved).toMatchObject({
        answer: { kind: "go", url: expect.any(String) },
        price: lookupKeyFor("normal", "high", interval),
        setup: `bpc_founders-late-move-up-${interval}`,
        cents: usualCents(HIGHER(interval)),
        words: earlyMoveUpText(said),
        yeses: 1,
        checkouts: 0,
        pages: 1,
      });
      // The half price of the higher plan is not even asked about.
      expect(at.billing.stripe.activePricesAsked).not.toContain(lookupKeyFor("founders", "high", interval));
    },
  );

  it.each(INTERVALS.flatMap((interval) => [STRANGER, NOT_YET, LATE, INSIDE].map((who) => [who.says, interval, who] as const)))(
    "%s, paying the usual price for the lower plan by the %s: the higher plan at its usual price, as before there were early users",
    async (_says, interval, who) => {
      const at = door(who);
      const plan = await holds(at, lookupKeyFor("normal", "low", interval));
      const moved = await movesUp(at);
      expect(moved.offer).toMatchObject({ kind: "move-up", words: moveUpWords(interval, renewalDay(plan), TERMS_DAY), wordsVersion: moveUpWordsVersion(interval, renewalDay(plan), TERMS_DAY) });
      expect(moved).toMatchObject({
        answer: { kind: "go", url: expect.any(String) },
        price: lookupKeyFor("normal", "high", interval),
        setup: `bpc_move-up-${interval}`,
        cents: usualCents(HIGHER(interval)),
        words: moveUpText(interval, renewalDay(plan), TERMS_DAY),
        yeses: 1,
        checkouts: 0,
        pages: 1,
      });
      expect(at.billing.stripe.activePricesAsked.filter((key) => isFoundersLookupKey(key) && key.includes("high"))).toEqual([]);
    },
  );

  it.each(INTERVALS.flatMap((interval) => [STRANGER, NOT_YET].map((who) => [who.says, interval, who] as const)))(
    "%s, on a half price for the lower plan by the %s that the account is not owed: no move up from the app at any price",
    async (_says, interval, who) => {
      const at = door(who);
      await holds(at, lookupKeyFor("founders", "low", interval));
      expect(await movesUp(at)).toEqual({ offer: { kind: "your-plan", standing: "other-price" }, answer: { kind: "your-plan", standing: "other-price" }, ...NOTHING });
      expect(at.billing.stripe.activePricesAsked.filter(isFoundersLookupKey)).toEqual([]);
    },
  );

  it("on the higher plan there is nothing to move up to, at either price", async () => {
    for (const who of [STRANGER, INSIDE, LATE]) {
      for (const set of ["normal", "founders"] as const) {
        const at = door(who);
        await holds(at, lookupKeyFor(set, "high", "month"));
        expect(await movesUp(at), `${who.says}, ${set}`).toEqual({ offer: { kind: "your-plan", standing: "not-good" }, answer: { kind: "your-plan", standing: "not-good" }, ...NOTHING });
      }
    }
  });
});

describe("a plan that has ended is started again (FOUND-04, D-20)", () => {
  /** The three ways a plan ends, each as Stripe holds the plan afterwards and as the record is left. */
  const ENDINGS: readonly (readonly [string, (endedAt: number) => Partial<Omit<FakeSubscription, "items" | "customer">>, (endedAt: number) => Partial<FakeRow>])[] = [
    ["ran out after it was cancelled", (endedAt) => ({ status: "canceled", cancel_at: endedAt, canceled_at: endedAt - 20 * 24 * 60 * 60, ended_at: endedAt }), () => ({})],
    [
      "was ended by Stripe after its card kept failing",
      (endedAt) => ({ status: "canceled", canceled_at: endedAt, ended_at: endedAt, latest_invoice: { status: "uncollectible", created: endedAt - 14 * 24 * 60 * 60 } }),
      () => ({}),
    ],
    ["was refunded", (endedAt) => ({ status: "canceled", canceled_at: endedAt, ended_at: endedAt }), (endedAt) => ({ refundedAt: new Date(endedAt * 1000) })],
  ];

  /** The account with a plan that ended an hour ago, read by the app since. */
  async function withEndedPlan(who: Who, ending: (typeof ENDINGS)[number]): Promise<Door> {
    const at = door(who);
    const endedAt = Math.floor(at.billing.clock.peek().getTime() / 1000) - 60 * 60;
    await holds(at, lookupKeyFor("founders", "low", "month"), ending[1](endedAt));
    Object.assign(at.billing.store.rows.get(USER)!, ending[2](endedAt));
    return at;
  }

  const rows = (accounts: readonly Who[]) =>
    accounts.flatMap((who) => ENDINGS.flatMap((ending) => OFFERED_PLANS.map((plan) => [`${who.says}, whose plan ${ending[0]}, buys ${planSays(plan)}`, who, ending, plan] as const)));

  it.each(rows([INSIDE, GIFT_ENDED_INSIDE]))("%s: half price again, until the same date", async (_says, who, ending, plan) => {
    const at = await withEndedPlan(who, ending);
    expect(at.onRecord().early?.halfPriceUntil).toBeInstanceOf(Date);
    expect(await buys(at, plan)).toMatchObject({ answer: { kind: "go" }, price: halfKey(plan), cents: halfCents(plan), yeses: 1, checkouts: 1 });
  });

  it.each(rows([LATE, GIFT_ENDED_LATE]))("%s: the usual price, for either plan", async (_says, who, ending, plan) => {
    const at = await withEndedPlan(who, ending);
    expect(at.onRecord().early?.halfPriceUntil).toBeNull();
    expect(await buys(at, plan)).toMatchObject({ answer: { kind: "go" }, price: plan.lookupKey, cents: usualCents(plan), words: agreementText(plan.lookupKey, TERMS_DAY), yeses: 1, checkouts: 1 });
    expect(at.billing.stripe.activePricesAsked.filter(isFoundersLookupKey)).toEqual([]);
  });

  it("a plan that ended inside the free month is started again at half price, and the new start is first paid for the day the free month ends (D-24)", async () => {
    const at = await withEndedPlan(FREE_MONTH, ENDINGS[0]);
    const plan = OFFERED_PLANS[0];
    const day = freeMonthEndDay(at)!;
    const bought = await buys(at, plan);
    expect(bought).toMatchObject({ answer: { kind: "go" }, price: halfKey(plan), cents: halfCents(plan) });
    expect(bought.words).toContain(EARLY_COPY.payNothingToday(day));
  });

  it("an ended plan has nothing to move up from: the account is told to buy, and nothing is opened", async () => {
    for (const who of [INSIDE, LATE]) {
      const at = await withEndedPlan(who, ENDINGS[0]);
      expect(await movesUp(at), who.says).toEqual({ offer: { kind: "buy" }, answer: { kind: "buy" }, ...NOTHING });
    }
  });
});

describe("a plan cancelled and still running, and a plan whose card is failing: no second plan and no move up", () => {
  const STATES: readonly (readonly [string, Partial<Omit<FakeSubscription, "items" | "customer">>, "ending" | "card-failed"])[] = [
    ["is cancelled and still running", { cancel_at: 1_900_000_000 }, "ending"],
    ["has a card that is failing", { status: "past_due" }, "card-failed"],
  ];

  it.each(
    STATES.flatMap((state) =>
      [
        [STRANGER, "normal"],
        [INSIDE, "founders"],
        [LATE, "founders"],
        [INSIDE, "normal"],
      ].map(([who, set]) => [`${(who as Who).says}, whose lower plan at the ${set as string} price ${state[0]}`, who as Who, set as "normal" | "founders", state] as const),
    ),
  )("%s: sent to Your plan at every door, and nothing is sold", async (_says, who, set, state) => {
    for (const plan of OFFERED_PLANS) {
      const at = door(who);
      await holds(at, lookupKeyFor(set, "low", "month"), state[1]);
      expect(await buys(at, plan), planSays(plan)).toMatchObject({ answer: { kind: "have-plan" }, ...NOTHING });
      expect(await movesUp(at), planSays(plan)).toEqual({ offer: { kind: "your-plan", standing: state[2] }, answer: { kind: "your-plan", standing: state[2] }, ...NOTHING });
    }
  });
});

describe("a second purchase with any live plan (T-30-35)", () => {
  it.each(LOOKUP_KEYS.map((held) => [held] as const))("with a live plan on %s, buying any of the four plans is refused as having a plan, for anyone", async (held) => {
    for (const who of [STRANGER, FREE_MONTH, INSIDE, LATE, GIFT_ENDED_INSIDE]) {
      for (const plan of OFFERED_PLANS) {
        const at = door(who);
        await holds(at, held);
        // With the words the server showed this account, the answer is that they have a plan already.
        expect(await buys(at, plan), `${who.says}, ${planSays(plan)}`).toEqual({ answer: { kind: "have-plan", unlocked: true }, ...NOTHING });
        // With any other words it is the server's own words back. Either way no second plan is sold, at either price.
        for (const wordsVersion of [agreementWordsVersion(TERMS_DAY), checkoutOfferFor(plan, door(INSIDE).onRecord().early, TERMS_DAY)?.version, "an-older-version"]) {
          const again = await buys(at, plan, { wordsVersion });
          expect(["have-plan", "words-changed"], `${who.says}, ${planSays(plan)}`).toContain(again.answer.kind);
          expect(again).toMatchObject(NOTHING);
        }
      }
    }
  });
});

describe("an account held on the top plan for good is sold nothing at any door (D-21)", () => {
  it.each(withEachPlan(HELD))("%s: answered as already having the plan, whatever words are sent, and nothing exists afterwards", async (_says, who, plan) => {
    const versions = [agreementWordsVersion(TERMS_DAY), checkoutOfferFor(plan, door(INSIDE).onRecord().early, TERMS_DAY)?.version, checkoutOfferFor(plan, door(FREE_MONTH).onRecord().early, TERMS_DAY)?.version, undefined];
    for (const wordsVersion of versions) {
      const at = door(who);
      expect(await buys(at, plan, { wordsVersion })).toEqual({ answer: { kind: "have-plan", unlocked: true }, ...NOTHING });
      expect(at.billing.stripe.activePricesAsked).toEqual([]);
      expect(at.billing.calls).toEqual([]);
    }
  });

  it.each(HELD.flatMap((who) => (["normal", "founders"] as const).flatMap((set) => INTERVALS.map((interval) => [`${who.says}, paying for the lower plan by the ${interval} at the ${set} price`, who, set, interval] as const))))(
    "%s: no move up is offered or started, and no price is asked about",
    async (_says, who, set, interval) => {
      const at = door(who);
      const plan = await holds(at, lookupKeyFor(set, "low", interval));
      const day = renewalDay(plan);
      const ended = at.onRecord().early?.halfPriceEndedAt ?? new Date(at.billing.clock.peek().getTime() - DAY);
      for (const wordsVersion of [undefined, moveUpWordsVersion(interval, day, TERMS_DAY), earlyMoveUpVersion(halfMove(interval, day)), earlyMoveUpVersion(lateMove(interval, day, ended))]) {
        const sent = wordsVersion === undefined ? {} : { wordsVersion };
        expect(await movesUp(at, sent)).toEqual({ offer: { kind: "your-plan", standing: "not-good" }, answer: { kind: "your-plan", standing: "not-good" }, ...NOTHING });
      }
      expect(at.billing.stripe.activePricesAsked).toEqual([]);
    },
  );

  it("with no plan of their own there is nothing to move, and the purchase the answer points to is refused at its own door", async () => {
    for (const who of HELD) {
      const at = door(who);
      expect(await movesUp(at), who.says).toEqual({ offer: { kind: "buy" }, answer: { kind: "buy" }, ...NOTHING });
      for (const plan of OFFERED_PLANS) expect(await buys(at, plan), who.says).toEqual({ answer: { kind: "have-plan", unlocked: true }, ...NOTHING });
    }
  });
});

describe("a shaper whose gift of the top plan ended at launch is an early user like any other, row for row (D-22)", () => {
  const PAIRS = [
    ["in the free month", GIFT_ENDED_FREE_MONTH, FREE_MONTH],
    ["inside the 60 days", GIFT_ENDED_INSIDE, INSIDE],
    ["after the 60 days", GIFT_ENDED_LATE, LATE],
  ] as const;

  it.each(PAIRS)("%s: the two are read the same, and neither is held for good", (_when, gift, plain) => {
    expect(door(gift).onRecord()).toEqual(door(plain).onRecord());
    expect(door(gift).onRecord().heldForGood).toBe(false);
  });

  it.each(PAIRS)("%s: a first purchase of each plan comes to exactly the same price, words and stored yes", async (_when, gift, plain) => {
    for (const plan of OFFERED_PLANS) {
      expect(await buys(door(gift), plan), planSays(plan)).toEqual(await buys(door(plain), plan));
    }
  });

  it.each(PAIRS)("%s: a move up from the lower plan, at either price and either period, comes to exactly the same", async (_when, gift, plain) => {
    for (const set of ["normal", "founders"] as const) {
      for (const interval of INTERVALS) {
        const one = door(gift);
        const other = door(plain);
        await holds(one, lookupKeyFor(set, "low", interval));
        await holds(other, lookupKeyFor(set, "low", interval));
        expect(await movesUp(one), `${set} ${interval}`).toEqual(await movesUp(other));
      }
    }
  });

  it("the gift's own end date is what makes the difference: with no end date the same account is held for good and sold nothing", async () => {
    const at = door(GIFT_ENDED_INSIDE);
    at.billing.store.rows.get(USER)!.grantEndsAt = null;
    expect(at.onRecord().heldForGood).toBe(true);
    expect(await buys(at, OFFERED_PLANS[0])).toEqual({ answer: { kind: "have-plan", unlocked: true }, ...NOTHING });
  });
});

describe("anything a browser can send (D-03, T-30-25, T-30-27)", () => {
  const EVERYONE: readonly Who[] = [STRANGER, FREE_MONTH, INSIDE, LATE, NOT_YET, GIFT_ENDED_INSIDE, GIFT_ENDED_LATE];

  it.each([
    ["a half price's own name", () => halfKey(OFFERED_PLANS[0])],
    ["the higher plan's half price by the year, by name", () => halfKey(OFFERED_PLANS[3])],
    ["a price's id at Stripe", () => "price_fake_founders_low_month"],
    ["a half price's id at Stripe in place of the plan", () => "price_fake_founders_high_year"],
    ["an amount", () => halfCents(OFFERED_PLANS[0])],
    ["a plan with an amount beside it", () => ({ lookupKey: OFFERED_PLANS[0].lookupKey, amountCents: 1 })],
    ["two plans at once", () => [OFFERED_PLANS[0].lookupKey, halfKey(OFFERED_PLANS[0])]],
    ["nothing", () => undefined],
  ])("%s sent as the plan is no plan at all, for anyone: nothing is asked of Stripe and nothing is stored", async (_name, value) => {
    for (const who of EVERYONE) {
      const at = door(who);
      expect(await buys(at, OFFERED_PLANS[0], { lookupKey: value(), wordsVersion: agreementWordsVersion(TERMS_DAY) }), who.says).toEqual({ answer: { kind: "unknown-plan" }, ...NOTHING });
      expect(at.billing.calls).toEqual([]);
    }
  });

  it.each(withEachPlan(NOT_OWED))("%s and sends the early user's words' version: answered with the usual words, and sold nothing at half price", async (_says, who, plan) => {
    for (const early of [door(FREE_MONTH).onRecord().early, door(INSIDE).onRecord().early]) {
      const at = door(who);
      const answered = await buys(at, plan, { wordsVersion: checkoutOfferFor(plan, early, TERMS_DAY)!.version });
      expect(answered).toMatchObject({ answer: { kind: "words-changed", words: agreementWords(plan.lookupKey, TERMS_DAY), version: agreementWordsVersion(TERMS_DAY) }, ...NOTHING });
      expect(at.billing.stripe.activePricesAsked).toEqual([]);
    }
  });

  it("only an early user whose own 60 days have ended is told the price changed, with the moment they ended; a stranger is told nothing about a day", async () => {
    const plan = OFFERED_PLANS[0];
    const earlyVersion = checkoutOfferFor(plan, door(INSIDE).onRecord().early, TERMS_DAY)!.version;
    for (const who of [LATE, GIFT_ENDED_LATE]) {
      const at = door(who);
      expect((await buys(at, plan, { wordsVersion: earlyVersion })).answer, who.says).toMatchObject({
        kind: "words-changed",
        why: "price",
        halfPriceEndedAt: at.onRecord().early!.halfPriceEndedAt!.toISOString(),
      });
    }
    for (const who of [STRANGER, NOT_YET]) {
      expect((await buys(door(who), plan, { wordsVersion: earlyVersion })).answer, who.says).toMatchObject({ kind: "words-changed", why: "words", halfPriceEndedAt: null });
    }
  });

  it.each(withEachPlan(OWED))("%s and sends the usual words' version, or another plan's: answered with the words for the half price it is owed, and nothing is sold until those are agreed to", async (_says, who, plan) => {
    const other = OFFERED_PLANS.find((one) => one.lookupKey !== plan.lookupKey)!;
    for (const wordsVersion of [agreementWordsVersion(TERMS_DAY), offered(door(who), other)!.version, "", null, 7]) {
      const at = door(who);
      const offer = offered(at, plan)!;
      expect(await buys(at, plan, { wordsVersion })).toMatchObject({ answer: { kind: "words-changed", words: offer.words, version: offer.version, why: "words" }, ...NOTHING });
    }
  });

  it.each(INTERVALS.map((interval) => [interval] as const))(
    "a move up by the %s with the half-price move's version, sent by an account moving at the usual price: answered with the usual words, and the higher plan's half price is never asked about",
    async (interval) => {
      for (const [who, set] of [
        [STRANGER, "normal"],
        [NOT_YET, "normal"],
        [LATE, "founders"],
        [GIFT_ENDED_LATE, "founders"],
        [INSIDE, "normal"],
      ] as const) {
        const at = door(who);
        const plan = await holds(at, lookupKeyFor(set, "low", interval));
        const offer = await moveUpOfferFor(at.deps, { clerkUserId: USER, timeZone: ZONE, termsDay: TERMS_DAY, ...at.onRecord() });
        if (offer.kind !== "move-up") throw new Error(`${who.says} was offered no move up`);
        const answered = await movesUp(at, { wordsVersion: earlyMoveUpVersion(halfMove(interval, renewalDay(plan))) });
        expect(answered, who.says).toMatchObject({ answer: { kind: "words-changed", words: offer.words, wordsVersion: offer.wordsVersion }, ...NOTHING });
        // Told the price changed only where it did: a half-price plan whose 60 days have since ended.
        expect(answered.answer, who.says).toMatchObject(set === "founders" ? { why: "price", halfPriceEndedAt: at.onRecord().early!.halfPriceEndedAt!.toISOString() } : { why: "words", halfPriceEndedAt: null });
        expect(at.billing.stripe.activePricesAsked).not.toContain(lookupKeyFor("founders", "high", interval));
      }
    },
  );

  it("a move up with the usual words' version, sent by an early user owed the half-price move: answered with the half-price words, never charged the usual price under them", async () => {
    for (const interval of INTERVALS) {
      const at = door(INSIDE);
      const plan = await holds(at, lookupKeyFor("founders", "low", interval));
      const said = halfMove(interval, renewalDay(plan));
      expect(await movesUp(at, { wordsVersion: moveUpWordsVersion(interval, renewalDay(plan), TERMS_DAY) })).toMatchObject({
        answer: { kind: "words-changed", words: earlyMoveUpWords(said), wordsVersion: earlyMoveUpVersion(said), why: "words", halfPriceEndedAt: null },
        ...NOTHING,
      });
    }
  });

  it("across every row of this table, no account that is not owed half price was ever sold one", async () => {
    for (const who of [...NOT_OWED, ...HELD]) {
      for (const plan of OFFERED_PLANS) {
        const versions = [undefined, agreementWordsVersion(TERMS_DAY), checkoutOfferFor(plan, door(INSIDE).onRecord().early, TERMS_DAY)?.version, checkoutOfferFor(plan, door(FREE_MONTH).onRecord().early, TERMS_DAY)?.version];
        for (const wordsVersion of versions) {
          const at = door(who);
          const bought = await buys(at, plan, wordsVersion === undefined ? {} : { wordsVersion });
          expect(bought.price === null || !isFoundersLookupKey(bought.price), `${who.says}, ${planSays(plan)}`).toBe(true);
          expect(bought.cents === null || bought.cents === usualCents(plan), `${who.says}, ${planSays(plan)}`).toBe(true);
          expect(at.billing.stripe.activePricesAsked.filter(isFoundersLookupKey)).toEqual([]);
        }
      }
    }
  });
});

describe("the Terms of Service are named by their date at every door, and with no date nothing is sold (Phase 30, D-17, D-18)", () => {
  const TERMS_LINE = `Our Terms of Service, dated ${TERMS_DAY}, apply.`;
  /** Under the Terms line in every stored yes since D-25: how to get a copy by email. */
  const COPY_LINE = "Email support@shaperassistant.com for a copy of this and our refund policy.";
  /** Each account that can move up from the lower plan, with the price list its plan is on. */
  const MOVERS = INTERVALS.flatMap((interval) => ([[STRANGER, "normal"], [INSIDE, "founders"], [LATE, "founders"]] as const).map(([who, set]) => [who.says, interval, who, set] as const));

  it.each(withEachPlan([...OWED, ...NOT_OWED]))("%s: the yes is kept with the line that names the Terms by their date, and with the sentence that the plan renews", async (_says, who, plan) => {
    const at = door(who);
    // In the free month the lower plan, the one the month already gives, is asked to start on the day the month ends
    // (D-24). The top plan opens the day it is bought, so it is asked to start now, as it is for everyone else.
    const day = freeMonthEndDay(at);
    const bought = await buys(at, plan);
    expect(bought.answer.kind).toBe("go");
    const lines = bought.words!.split("\n");
    expect(lines.at(-3)).toBe(TERMS_LINE);
    expect(lines.at(-2)).toBe(COPY_LINE);
    expect([FREE_MONTH, GIFT_ENDED_FREE_MONTH].includes(who)).toBe(day !== null);
    const startsLater = day !== null && plan.tier !== TOP_TIER;
    expect(lines.at(-1)).toBe(startsLater ? EARLY_COPY.startOnDay(day) : "I agree that my plan renews until I cancel, and I ask for it to start now.");
  });

  it.each(MOVERS)("%s, moving up from the lower plan by the %s: the same line, and the sentence names the higher plan", async (_says, interval, who, set) => {
    const at = door(who);
    await holds(at, lookupKeyFor(set, "low", interval));
    const moved = await movesUp(at);
    expect(moved.answer.kind).toBe("go");
    const lines = moved.words!.split("\n");
    expect(lines.at(-3)).toBe(TERMS_LINE);
    expect(lines.at(-2)).toBe(COPY_LINE);
    expect(lines.at(-1)).toBe(`I agree that my ${TIER_NAMES.high} plan renews until I cancel, and I ask for it to start now.`);
  });

  it.each(withEachPlan([...OWED, ...NOT_OWED]))("%s, with no date on the Terms page: nothing is agreed, nothing is asked of Stripe", async (_says, who, plan) => {
    for (const termsDay of [null, "", "[NOTICE DAY]"]) {
      // Whatever version the press carries, the honest one for the real day included.
      for (const wordsVersion of [checkoutOfferFor(plan, door(who).onRecord().early, TERMS_DAY)!.version, agreementWordsVersion(TERMS_DAY), "an-older-version"]) {
        expect(await buys(door(who), plan, { termsDay, wordsVersion })).toEqual({ answer: { kind: "no-terms-day" }, ...NOTHING });
      }
    }
  });

  it.each(MOVERS)("%s, moving up from the lower plan by the %s, with no date on the Terms page: no words are offered, nothing is agreed, no page is opened", async (_says, interval, who, set) => {
    for (const termsDay of [null, "", "[NOTICE DAY]"]) {
      const at = door(who);
      const plan = await holds(at, lookupKeyFor(set, "low", interval));
      for (const wordsVersion of [moveUpWordsVersion(interval, renewalDay(plan), TERMS_DAY), earlyMoveUpVersion(halfMove(interval, renewalDay(plan))), "an-older-version"]) {
        expect(await movesUp(at, { termsDay, wordsVersion })).toEqual({ offer: { kind: "no-terms-day" }, answer: { kind: "no-terms-day" }, ...NOTHING });
      }
    }
  });

  it.each(HELD.map((who) => [who.says, who] as const))("%s is still sold nothing, with a date or without one", async (_says, who) => {
    for (const termsDay of [TERMS_DAY, null]) {
      for (const plan of OFFERED_PLANS) expect((await buys(door(who), plan, { termsDay })).answer).toEqual({ kind: "have-plan", unlocked: true });
    }
  });
});

describe("a record that could not be read: nothing is sold, and the shaper is asked to try again", () => {
  const source = readFileSync(fileURLToPath(new URL("../../app/actions/billing.ts", import.meta.url)), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

  /** One exported action's own code, from its first line to the next exported action's. */
  function actionCode(name: string): string {
    const start = code.indexOf(`export async function ${name}(`);
    if (start < 0) throw new Error(`app/actions/billing.ts has no action named ${name}`);
    const next = code.indexOf("\nexport async function ", start + 1);
    return code.slice(start, next < 0 ? undefined : next);
  }

  const TRY_AGAIN = /try \{\s*(\w+) = await buyerOnRecord\(\);\s*\} catch \{\s*return \{ kind: "try-again" \};\s*\}/;

  it("the one read of the caller's record throws when the record could not be read, and answers nothing from a guess", () => {
    const start = code.indexOf("async function buyerOnRecord(");
    const reader = code.slice(start, code.indexOf("\n}\n", start));
    expect(reader).toContain("const resolved = await resolveEntitlements();");
    expect(reader).toContain("open: entitlementsOrThrow(resolved).live");
    expect(reader).toContain("early: resolved.early ?? null");
    expect(reader).toContain("heldForGood: resolved.heldForGood === true");
  });

  it.each([
    ["startCheckout", "startCheckoutFor("],
    ["moveUpOffer", "moveUpOfferFor("],
    ["startMoveUp", "startMoveUpFor("],
  ])("%s: a record that could not be read is answered try again, before the server's Stripe is reached for and before the door is opened", (name, doorCall) => {
    const action = actionCode(name);
    const caught = TRY_AGAIN.exec(action);
    expect(caught, `${name} does not answer try again when the record can't be read`).not.toBeNull();
    const at = caught!.index;
    expect(at).toBeGreaterThan(0);
    // The read comes first: before the dependencies are built and before the door itself.
    expect(at).toBeLessThan(action.indexOf("billingDepsForServer()"));
    expect(at).toBeLessThan(action.indexOf(doorCall));
    expect(action.indexOf(doorCall)).toBeGreaterThan(0);
    // And the door is handed what that one read answered, never anything from the browser.
    const buyer = caught![1];
    expect(action).toContain(`early: ${buyer}.early`);
    expect(action).toContain(`heldForGood: ${buyer}.heldForGood`);
    expect(action).toContain(`if (!${buyer}.open) return { kind: "not-open" };`);
  });

  it("no action takes a price, an amount or a standing from the browser: the three doors' own parameters are the plan's name, the yes, the words' version, a page and a time zone", () => {
    // Plan 30-11 (D-24): a first purchase sends its time zone too, as a move up always has. It only words a day.
    expect(/export async function startCheckout\(([^)]*)\)/.exec(code)?.[1]).toBe("lookupKey: unknown, agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown");
    expect(/export async function moveUpOffer\(([^)]*)\)/.exec(code)?.[1]).toBe("timeZone: unknown");
    expect(/export async function startMoveUp\(([^)]*)\)/.exec(code)?.[1]).toBe("agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown");
  });
});
