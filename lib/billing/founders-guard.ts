/**
 * Who is offered which price.
 *
 * Stripe holds an early user's half price as four prices of its own, beside the four normal ones on the same two tiers
 * (Phase 24, D-08). Stripe does not know who is an early user: it will sell any price to anyone who is sent to a checkout
 * for it. So the whole guard against the wrong person getting the wrong price is which lookup key our server asks Stripe
 * for, and this file is the one place that choice is made (D-09).
 *
 * The rule never accepts a price from outside. It is handed a tier and a billing period, each checked against its own short
 * fixed list, and what the app already knows about the account. A price id, a lookup key or anything else a browser might
 * send in their place is refused, so nothing a browser sends can name a price.
 *
 * "Founders" here means the founders' price: the half price for accounts that existed before paid tiers went live (early
 * users). It never means the site's owner, whose mark lives in `lib/founder.ts`; that file is not imported here, and a
 * test holds this file to that.
 *
 * The rule as it stands (Phase 30, D-02, D-20, the founder, 2026-12-29). One date ends half price for both paid tiers:
 * the end of the 60 days after the account's launch moment. An early user inside those 60 days is offered the founders'
 * price for either tier, at every door: a first purchase, a new start after a plan ended, and a move up from the lower
 * tier to the higher. After the 60 days nobody is offered a founders' price for anything; a plan started at one before
 * then keeps it for as long as it runs. `foundersOfferAt` is that rule. It is handed where the account stands, which the
 * reader worked out from the account's own record (`earlyStanding` in `lib/entitlements/reader.ts`), and it asks nothing
 * about an earlier plan: a first purchase and a new start are the same question. `foundersCents` is what each of those
 * prices is, read from the price list, for the server to hand an early user's own page and to check Stripe's price
 * against.
 *
 * Two things Phase 24 built here are gone (plan 30-04). There was a third offer, for an early user after the 60 days who
 * kept half price on the lower tier alone: it was built for a rule the founder has since changed, and no account was
 * ever given it. And there was a function that named a Customer Portal setup from the price a plan was on: a plan's
 * card, bills and cancelling are all looked after in one setup now, and the setup a plan is moved up in is chosen for
 * the one move being made (`moveUpSetupForMove` in `portal-configs.ts`), from the price it is on and the price the
 * server chose.
 *
 * Pure on purpose: it imports only the price list beside it, so the rule is tested with no Stripe account and no network.
 */

import {
  type BillingInterval,
  type CatalogueSet,
  type Tier,
  isCatalogueLookupKey,
  isFoundersLookupKey,
  lookupKeyFor,
  PRICES,
  PRODUCTS,
} from "./stripe-catalog";

/**
 * What the app, not Stripe, knows about an account at the moment it asks for a price:
 *
 * - `none`: not an early user, an early user whose 60 days are over, or one whose launch moment is still to come.
 * - `low-and-high`: an early user inside the 60 days, who may take either tier at half price.
 *
 * `foundersOfferAt` below says which of the two an account stands at.
 */
export type FoundersOffer = "none" | "low-and-high";

/** The two offers. Anything else handed in as an offer is refused, never read as one of these. */
export const FOUNDERS_OFFERS: readonly FoundersOffer[] = ["none", "low-and-high"];

/** The tiers each offer covers at the founders' price. Every other tier is offered at the normal price. */
const TIERS_AT_FOUNDERS_PRICE: Readonly<Record<FoundersOffer, readonly Tier[]>> = {
  none: [],
  "low-and-high": ["low", "high"],
};

/** The tiers that can be asked for: the catalogue's own, one per product. */
const TIERS: readonly Tier[] = PRODUCTS.map((product) => product.tier);

/** The billing periods that can be asked for: the catalogue's own. */
const INTERVALS: readonly BillingInterval[] = [...new Set(PRICES.map((price) => price.interval))];

/**
 * Where an account stands on the 60 days, as far as a price goes: the end of the 60 days while they are open, and null
 * once they are over. The reader's own `EarlyStanding` fits this shape; it is written out here because this file imports
 * nothing but the price list.
 */
export interface FoundersStanding {
  halfPriceUntil: Date | null;
}

/**
 * The founders' offer an account stands at (Phase 30, D-02, D-20): both paid tiers at the founders' price while the 60
 * days are open, and none at all otherwise. No standing (not an early user, or a launch moment still to come), a
 * standing whose 60 days are over, and anything that is not a real time are each `none`, so a wrong value is offered the
 * normal price and never the half one. Nothing about an earlier plan is asked.
 */
export function foundersOfferAt(standing: FoundersStanding | null | undefined): FoundersOffer {
  if (standing === null || standing === undefined || typeof standing !== "object") return "none";
  const until = standing.halfPriceUntil;
  return until instanceof Date && !Number.isNaN(until.getTime()) ? "low-and-high" : "none";
}

/**
 * What a founders' price is, in US cents, for one tier and billing period: the price list's own figure, typed there and
 * nowhere else. Null for anything that is not exactly one of the list's tiers and periods, so nothing is ever made up.
 */
export function foundersCents(tier: unknown, interval: unknown): number | null {
  const price = PRICES.find((one) => one.set === "founders" && one.tier === tier && one.interval === interval);
  return price === undefined ? null : price.cents;
}

/** The lookup key to ask Stripe for, or why none is given. A reason never repeats the value that was refused. */
export type OfferedLookupKey = { status: "ok"; lookupKey: string } | { status: "refused"; reason: string };

function refused(reason: string): OfferedLookupKey {
  return { status: "refused", reason };
}

/**
 * The lookup key of the price a person is offered for one tier and billing period.
 *
 * All three fields are checked against their fixed lists before anything else, and each must be exactly one of the listed
 * words: no other spelling, no number, no list, and above all no price id or lookup key. An account with no founders' offer
 * is always given a normal key. An early user inside the 60 days is given the founders' key for either tier.
 */
export function offeredLookupKey(input: { foundersOffer: unknown; tier: unknown; interval: unknown }): OfferedLookupKey {
  if (typeof input !== "object" || input === null) {
    return refused("A price is chosen from three things: the account's founders' offer, a tier and a billing period. They were not given.");
  }
  const offered = input.foundersOffer;
  const askedTier = input.tier;
  const askedInterval = input.interval;

  const foundersOffer = FOUNDERS_OFFERS.find((known) => known === offered);
  if (foundersOffer === undefined) {
    return refused(`The founders' offer must be one of ${FOUNDERS_OFFERS.join(", ")}. What was given is none of them, so no price is offered.`);
  }
  const tier = TIERS.find((known) => known === askedTier);
  if (tier === undefined) {
    return refused(
      `The tier must be one of ${TIERS.join(", ")}. A price id, a lookup key or any other value is never accepted in its place.`,
    );
  }
  const interval = INTERVALS.find((known) => known === askedInterval);
  if (interval === undefined) {
    return refused(
      `The billing period must be one of ${INTERVALS.join(", ")}. A price id, a lookup key or any other value is never accepted in its place.`,
    );
  }

  const set: CatalogueSet = TIERS_AT_FOUNDERS_PRICE[foundersOffer].includes(tier) ? "founders" : "normal";
  const lookupKey = lookupKeyFor(set, tier, interval);

  // The answer is checked against the catalogue before it leaves: it must be one of the eight keys, and a founders' key
  // exactly when the offer covers the tier. If the catalogue were ever changed so that this did not hold, no price is
  // offered at all rather than the wrong one.
  if (!isCatalogueLookupKey(lookupKey) || isFoundersLookupKey(lookupKey) !== (set === "founders")) {
    return refused("The price list has no price for that tier and billing period, so no price is offered.");
  }
  return { status: "ok", lookupKey };
}
