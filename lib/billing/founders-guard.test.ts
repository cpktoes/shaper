import { describe, expect, it } from "vitest";
import {
  type BillingInterval,
  type Tier,
  FOUNDERS_KEY_PREFIX,
  isCatalogueLookupKey,
  isFoundersLookupKey,
  LOOKUP_KEYS,
  PRICES,
  PRODUCTS,
} from "./stripe-catalog";
import { HALF_PRICE_DAYS, foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding } from "@/lib/entitlements/reader";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { type FoundersOffer, FOUNDERS_OFFERS, foundersCents, foundersOfferAt, offeredLookupKey, portalSetForLookupKey } from "./founders-guard";

/**
 * Phase 24, D-09: a founding shaper is never offered a normal price for a tier their offer covers, and nobody else can
 * reach a founders' price. The rule under test is the one place a lookup key is chosen, so these tests are the half of
 * that proof that needs no Stripe account.
 *
 * The tier and period lists below are read from the catalogue, never typed here, so a tier or a billing period added to
 * the catalogue is walked the day it appears.
 */

const TIERS: Tier[] = PRODUCTS.map((product) => product.tier);
const INTERVALS: BillingInterval[] = [...new Set(PRICES.map((price) => price.interval))];

/** Every combination of offer, tier and billing period. */
const COMBINATIONS = FOUNDERS_OFFERS.flatMap((foundersOffer) =>
  TIERS.flatMap((tier) => INTERVALS.map((interval) => ({ foundersOffer, tier, interval }))),
);

/** The tiers each offer covers, written out here on purpose: this is the ruling (FOUND-02, FOUND-03) the code is held to. */
const COVERED: Record<FoundersOffer, Tier[]> = {
  none: [],
  "low-only": ["low"],
  "low-and-high": ["low", "high"],
};

/** The key the rule gave, or a failure that shows the reason when it refused. */
function keyOf(input: { foundersOffer: unknown; tier: unknown; interval: unknown }): string {
  const answer = offeredLookupKey(input);
  if (answer.status !== "ok") throw new Error(`refused: ${answer.reason}`);
  return answer.lookupKey;
}

describe("the three founders' offers", () => {
  it("are none, low-only and low-and-high, in that order", () => {
    expect(FOUNDERS_OFFERS).toEqual(["none", "low-only", "low-and-high"]);
  });

  it("the walk below covers twelve combinations: three offers, two tiers, two billing periods", () => {
    expect(TIERS).toEqual(["low", "high"]);
    expect(INTERVALS).toEqual(["month", "year"]);
    expect(COMBINATIONS).toHaveLength(12);
  });
});

describe("offeredLookupKey: which price a person is offered (D-09, T-24-11)", () => {
  it.each([
    ["low", "month", "low_month"],
    ["low", "year", "low_year"],
    ["high", "month", "high_month"],
    ["high", "year", "high_year"],
  ])("an account with no founders' offer is given the normal %s tier %s price", (tier, interval, expected) => {
    expect(offeredLookupKey({ foundersOffer: "none", tier, interval })).toEqual({ status: "ok", lookupKey: expected });
  });

  it("an account with no founders' offer is never given a key beginning founders_, for any tier and period", () => {
    for (const tier of TIERS) {
      for (const interval of INTERVALS) {
        const key = keyOf({ foundersOffer: "none", tier, interval });
        expect(key.startsWith(FOUNDERS_KEY_PREFIX)).toBe(false);
        expect(isFoundersLookupKey(key)).toBe(false);
      }
    }
  });

  it.each([
    ["low", "month", "founders_low_month"],
    ["low", "year", "founders_low_year"],
    ["high", "month", "founders_high_month"],
    ["high", "year", "founders_high_year"],
  ])("a founding shaper inside the 60 days (low-and-high) is given the founders' %s tier %s price", (tier, interval, expected) => {
    expect(offeredLookupKey({ foundersOffer: "low-and-high", tier, interval })).toEqual({ status: "ok", lookupKey: expected });
  });

  it.each([
    ["low", "month", "founders_low_month"],
    ["low", "year", "founders_low_year"],
  ])("a founding shaper after the 60 days (low-only) is still given the founders' %s tier %s price", (tier, interval, expected) => {
    expect(offeredLookupKey({ foundersOffer: "low-only", tier, interval })).toEqual({ status: "ok", lookupKey: expected });
  });

  it.each([
    ["high", "month", "high_month"],
    ["high", "year", "high_year"],
  ])("a founding shaper after the 60 days (low-only) is given the normal %s tier %s price (FOUND-03)", (tier, interval, expected) => {
    expect(offeredLookupKey({ foundersOffer: "low-only", tier, interval })).toEqual({ status: "ok", lookupKey: expected });
  });

  it.each(COMBINATIONS)(
    "offer $foundersOffer, $tier tier, per $interval: a catalogue key, a founders' key only when the offer covers the tier",
    ({ foundersOffer, tier, interval }) => {
      const key = keyOf({ foundersOffer, tier, interval });
      expect(isCatalogueLookupKey(key)).toBe(true);
      const covered = COVERED[foundersOffer].includes(tier);
      expect(isFoundersLookupKey(key)).toBe(covered);
      expect(key.startsWith(FOUNDERS_KEY_PREFIX)).toBe(covered);
      // The key is for the tier and period asked for, and no other.
      const price = PRICES.find((entry) => entry.lookupKey === key);
      expect(price?.tier).toBe(tier);
      expect(price?.interval).toBe(interval);
      expect(price?.set).toBe(covered ? "founders" : "normal");
    },
  );

  it("a founding shaper inside their offer is never given a normal key for a tier the offer covers", () => {
    for (const foundersOffer of FOUNDERS_OFFERS) {
      for (const tier of COVERED[foundersOffer]) {
        for (const interval of INTERVALS) {
          expect(isFoundersLookupKey(keyOf({ foundersOffer, tier, interval }))).toBe(true);
        }
      }
    }
  });

  it("the twelve answers are the eight catalogue keys and nothing else", () => {
    const answers = new Set(COMBINATIONS.map(keyOf));
    expect([...answers].sort()).toEqual([...LOOKUP_KEYS].sort());
  });

  const BAD_TIERS: [string, unknown][] = [
    ["the old plan name pro", "pro"],
    ["a capitalised tier", "LOW"],
    ["a tier with a space after it", "low "],
    ["an empty string", ""],
    ["a number", 1],
    ["null", null],
    ["nothing at all", undefined],
    ["an object", { tier: "low" }],
    ["a tier in a list", ["low"]],
    ["true", true],
    ["a price id", "price_123"],
    ["a founders' lookup key", "founders_high_year"],
    ["a normal lookup key", "low_month"],
    ["a product id", "shaper_low"],
    ["a tier with the founders' prefix in front", "founders_low"],
  ];

  it.each(BAD_TIERS)("refuses %s handed in as the tier, for every offer", (_name, tier) => {
    for (const foundersOffer of FOUNDERS_OFFERS) {
      const answer = offeredLookupKey({ foundersOffer, tier, interval: "month" });
      expect(answer.status).toBe("refused");
    }
  });

  it("refuses a price id and a lookup key handed in as the tier (nothing a browser sends can name a price)", () => {
    expect(offeredLookupKey({ foundersOffer: "none", tier: "price_123", interval: "month" }).status).toBe("refused");
    expect(offeredLookupKey({ foundersOffer: "none", tier: "founders_high_year", interval: "year" }).status).toBe("refused");
    expect(offeredLookupKey({ foundersOffer: "low-and-high", tier: "price_123", interval: "month" }).status).toBe("refused");
  });

  const BAD_INTERVALS: [string, unknown][] = [
    ["a week", "week"],
    ["a day", "day"],
    ["the word monthly", "monthly"],
    ["a capitalised period", "Month"],
    ["an empty string", ""],
    ["a number", 12],
    ["null", null],
    ["nothing at all", undefined],
    ["an object", { interval: "month" }],
    ["a price id", "price_123"],
    ["a lookup key", "founders_low_month"],
  ];

  it.each(BAD_INTERVALS)("refuses %s handed in as the billing period, for every offer", (_name, interval) => {
    for (const foundersOffer of FOUNDERS_OFFERS) {
      expect(offeredLookupKey({ foundersOffer, tier: "low", interval }).status).toBe("refused");
    }
  });

  const BAD_OFFERS: [string, unknown][] = [
    ["the word founders", "founders"],
    ["true", true],
    ["a capitalised offer", "Low-And-High"],
    ["an empty string", ""],
    ["null", null],
    ["nothing at all", undefined],
    ["a number", 1],
    ["an object", { offer: "low-and-high" }],
    ["an offer in a list", ["low-and-high"]],
    ["a founders' lookup key", "founders_low_month"],
    ["the set name normal", "normal"],
  ];

  it.each(BAD_OFFERS)("refuses %s handed in as the offer: an unknown offer is never read as any offer", (_name, foundersOffer) => {
    for (const tier of TIERS) {
      for (const interval of INTERVALS) {
        expect(offeredLookupKey({ foundersOffer, tier, interval }).status).toBe("refused");
      }
    }
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a string", "low_month"],
    ["a list", ["none", "low", "month"]],
  ])("refuses when handed %s in place of the three fields", (_name, input) => {
    // The function is typed, but the day it is called with a request's body it must still refuse rather than throw.
    const answer = (offeredLookupKey as (value: unknown) => ReturnType<typeof offeredLookupKey>)(input);
    expect(answer.status).toBe("refused");
  });

  it("every refusal carries a plain reason that does not echo the value handed in", () => {
    const planted = "price_1PLANTEDvalue";
    const answers = [
      offeredLookupKey({ foundersOffer: planted, tier: "low", interval: "month" }),
      offeredLookupKey({ foundersOffer: "none", tier: planted, interval: "month" }),
      offeredLookupKey({ foundersOffer: "none", tier: "low", interval: planted }),
    ];
    for (const answer of answers) {
      expect(answer.status).toBe("refused");
      if (answer.status !== "refused") continue;
      expect(answer.reason.length).toBeGreaterThan(20);
      expect(answer.reason).not.toContain(planted);
      expect(answer.reason).not.toContain("PLANTED");
    }
  });

  it("a refusal for the tier names the tiers it does accept", () => {
    const answer = offeredLookupKey({ foundersOffer: "none", tier: "pro", interval: "month" });
    expect(answer).toEqual({ status: "refused", reason: expect.stringContaining("low, high") });
  });
});

describe("portalSetForLookupKey: which portal setup a plan opens (D-19, T-24-12)", () => {
  const foundersKeys = LOOKUP_KEYS.filter((key) => key.startsWith(FOUNDERS_KEY_PREFIX));
  const normalKeys = LOOKUP_KEYS.filter((key) => !key.startsWith(FOUNDERS_KEY_PREFIX));

  it("the catalogue holds four founders' keys and four normal keys", () => {
    expect(foundersKeys).toEqual(["founders_low_month", "founders_low_year", "founders_high_month", "founders_high_year"]);
    expect(normalKeys).toEqual(["low_month", "low_year", "high_month", "high_year"]);
  });

  it.each(foundersKeys.map((key) => [key]))("a plan on %s opens the founders' setup", (key) => {
    expect(portalSetForLookupKey(key)).toBe("founders");
  });

  it.each(normalKeys.map((key) => [key]))("a plan on %s opens the normal setup", (key) => {
    expect(portalSetForLookupKey(key)).toBe("normal");
  });

  it.each([
    ["a made-up key that only starts with founders_", "founders_low_week"],
    ["the founders' prefix alone", "founders_"],
    ["a founders' key with a space after it", "founders_low_month "],
    ["a capitalised key", "Low_Month"],
    ["a made-up normal key", "mid_month"],
    ["a price id", "price_123"],
    ["a product id", "shaper_low"],
    ["the set name founders", "founders"],
    ["the set name normal", "normal"],
    ["an empty string", ""],
    ["null (a price with no lookup key)", null],
    ["nothing at all", undefined],
    ["a number", 300],
    ["true", true],
    ["a key in a list", ["founders_low_month"]],
    ["an object", { lookupKey: "founders_low_month" }],
  ])("%s opens no setup", (_name, value) => {
    expect(portalSetForLookupKey(value)).toBeNull();
  });

  it("the setup follows the price offered: every key the rule offers opens the setup of its own set", () => {
    for (const combination of COMBINATIONS) {
      const key = keyOf(combination);
      const covered = COVERED[combination.foundersOffer].includes(combination.tier);
      expect(portalSetForLookupKey(key)).toBe(covered ? "founders" : "normal");
    }
  });
});

describe("foundersOfferAt: who is offered the founders' prices (Phase 30, D-02, D-20, T-30-06)", () => {
  const LAUNCH = new Date("2027-01-20T17:00:00.000Z");
  const DAY = 24 * 60 * 60 * 1000;
  const at = (days: number, ms = 0) => new Date(LAUNCH.getTime() + days * DAY + ms);
  /** Where a record with this launch moment stands at a moment, by the reader's own rule. */
  const standingAt = (now: Date) => earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH }, now);

  it("while the 60 days are open the offer is both tiers, from the launch moment to one second before their end", () => {
    for (const now of [at(0), at(10), at(31), at(45), at(HALF_PRICE_DAYS, -1000)]) {
      expect(foundersOfferAt(standingAt(now)), now.toISOString()).toBe("low-and-high");
    }
  });

  it("at the end of the 60 days and after, there is no offer", () => {
    for (const now of [at(HALF_PRICE_DAYS), at(HALF_PRICE_DAYS, 1000), at(70), at(400)]) {
      expect(standingAt(now)?.halfPriceEndedAt, now.toISOString()).toEqual(foundingDates(LAUNCH)!.halfPriceUntil);
      expect(foundersOfferAt(standingAt(now)), now.toISOString()).toBe("none");
    }
  });

  it("an account that is not an early user, or whose launch moment is still to come, has no standing and no offer", () => {
    expect(earlyStanding({ grantTier: null, grantEndsAt: null }, at(10))).toBeNull();
    expect(standingAt(at(-1))).toBeNull();
    expect(foundersOfferAt(standingAt(at(-1)))).toBe("none");
    expect(foundersOfferAt(null)).toBe("none");
    expect(foundersOfferAt(undefined)).toBe("none");
  });

  it.each([
    ["a text where the date should be", { halfPriceUntil: "2027-03-21T17:00:00.000Z" }],
    ["a number", { halfPriceUntil: 1_800_000_000_000 }],
    ["a date that is not a time", { halfPriceUntil: new Date("never") }],
    ["true", { halfPriceUntil: true }],
    ["nothing in it", {}],
    ["a word", "low-and-high"],
    ["a founders' key", "founders_low_month"],
  ])("a standing that holds %s is no offer: a wrong value never earns half price", (_name, standing) => {
    expect(foundersOfferAt(standing as never)).toBe("none");
  });

  it("a paid plan that has ended changes nothing: half price again until the same date, and none after (D-20)", () => {
    const ended = { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, paidTier: "low", paidStatus: "canceled", paidPeriodEnd: at(20), paidCancelAt: at(20), pastDueSince: null } as const;
    for (const days of [21, 45, 59]) expect(foundersOfferAt(earlyStanding(ended, at(days))), `${days} days`).toBe("low-and-high");
    for (const days of [HALF_PRICE_DAYS, 61, 200]) expect(foundersOfferAt(earlyStanding(ended, at(days))), `${days} days`).toBe("none");
    // And it is the same answer, day for day, as for an early user who never had a plan.
    for (const days of [21, 45, 59, HALF_PRICE_DAYS, 61]) expect(foundersOfferAt(earlyStanding(ended, at(days)))).toBe(foundersOfferAt(standingAt(at(days))));
  });

  it("it never answers low-only: one date ends half price for both tiers (D-02)", () => {
    const answers = new Set([at(0), at(31), at(59), at(60), at(61), at(-5)].map((now) => foundersOfferAt(standingAt(now))));
    expect([...answers].sort()).toEqual(["low-and-high", "none"]);
  });

  it("the offer it answers is exactly what the price rule needs: the founders' key inside the 60 days, the normal key after", () => {
    for (const tier of TIERS) {
      for (const interval of INTERVALS) {
        expect(keyOf({ foundersOffer: foundersOfferAt(standingAt(at(10))), tier, interval })).toBe(`${FOUNDERS_KEY_PREFIX}${tier}_${interval}`);
        expect(keyOf({ foundersOffer: foundersOfferAt(standingAt(at(70))), tier, interval })).toBe(`${tier}_${interval}`);
        expect(keyOf({ foundersOffer: foundersOfferAt(null), tier, interval })).toBe(`${tier}_${interval}`);
      }
    }
  });
});

describe("foundersCents: what each founders' price is (Phase 30, D-03)", () => {
  it("is the price list's own figure for each tier and billing period, and exactly half the tier table's", () => {
    for (const tier of TIERS) {
      for (const interval of INTERVALS) {
        const listed = PRICES.find((price) => price.set === "founders" && price.tier === tier && price.interval === interval)!;
        expect(foundersCents(tier, interval), `${tier} ${interval}`).toBe(listed.cents);
        expect(foundersCents(tier, interval)! * 2, `${tier} ${interval}`).toBe(TIER_PRICE_CENTS[tier][interval]);
      }
    }
  });

  it.each([
    ["the free tier", "free", "month"],
    ["a founders' key as the tier", "founders_low_month", "month"],
    ["a period the list does not have", "low", "week"],
    ["nothing", undefined, undefined],
    ["a number where the tier should be", 2, "month"],
  ])("%s has no founders' price: nothing is made up", (_name, tier, interval) => {
    expect(foundersCents(tier, interval)).toBeNull();
  });
});
