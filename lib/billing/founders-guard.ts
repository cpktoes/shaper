/**
 * Who is offered which price, and which Customer Portal setup a plan opens.
 *
 * Stripe holds a founding shaper's half price as four prices of its own, beside the four normal ones on the same two tiers
 * (Phase 24, D-08). Stripe does not know who is a founding shaper: it will sell any price to anyone who is sent to a checkout
 * for it. So the whole guard against the wrong person getting the wrong price is which lookup key our server asks Stripe
 * for, and this file is the one place that choice is made (D-09).
 *
 * The rule never accepts a price from outside. It is handed a tier and a billing period, each checked against its own short
 * fixed list, and what the app already knows about the account. A price id, a lookup key or anything else a browser might
 * send in their place is refused, so nothing a browser sends can name a price.
 *
 * "Founders" here means the founders' price: the half price for accounts that existed before paid tiers went live (founding
 * shapers). It never means the site's owner, whose mark lives in `lib/founder.ts`; that file is not imported here, and a
 * test holds this file to that.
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
 * - `none`: not a founding shaper, or one whose founders' price has lapsed (FOUND-04: a cancelled plan or a failed card,
 *   and the 30 days to come back have passed).
 * - `low-only`: a founding shaper after the first 60 days. The founders' price covers the low tier alone (FOUND-03).
 * - `low-and-high`: a founding shaper inside the first 60 days, who may take either tier at half price.
 *
 * Working out which of the three applies to an account, from its dates and its record, is Phase 25 and Phase 30 work and is
 * not built here. This file only says what each of the three is offered.
 */
export type FoundersOffer = "none" | "low-only" | "low-and-high";

/** The three offers. Anything else handed in as an offer is refused, never read as one of these. */
export const FOUNDERS_OFFERS: readonly FoundersOffer[] = ["none", "low-only", "low-and-high"];

/** The tiers each offer covers at the founders' price. Every other tier is offered at the normal price. */
const TIERS_AT_FOUNDERS_PRICE: Readonly<Record<FoundersOffer, readonly Tier[]>> = {
  none: [],
  "low-only": ["low"],
  "low-and-high": ["low", "high"],
};

/** The tiers that can be asked for: the catalogue's own, one per product. */
const TIERS: readonly Tier[] = PRODUCTS.map((product) => product.tier);

/** The billing periods that can be asked for: the catalogue's own. */
const INTERVALS: readonly BillingInterval[] = [...new Set(PRICES.map((price) => price.interval))];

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
 * is always given a normal key. A founding shaper is given the founders' key for a tier their offer covers and the normal
 * key for any other tier.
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

/**
 * Which Customer Portal setup a plan opens, from the lookup key of the price the plan is on: `founders` for a founders'
 * price, `normal` for a normal one, and null for anything that is not one of the eight catalogue keys.
 *
 * The setup follows the price the plan is on, never a mark on the account: a plan on a founders' price must always open the
 * founders' setup, which lists founders' prices only, so a founding shaper changing plan is never shown a normal price and
 * nobody on a normal price is ever shown a founders' one (D-19). A made-up key that merely starts with `founders_` opens
 * nothing.
 */
export function portalSetForLookupKey(lookupKey: unknown): CatalogueSet | null {
  if (!isCatalogueLookupKey(lookupKey)) return null;
  return isFoundersLookupKey(lookupKey) ? "founders" : "normal";
}
