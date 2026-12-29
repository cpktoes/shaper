/**
 * Moving up from the lower paid plan to the higher one (Phase 29, plan 29-06; BILL-04, BILL-08; D-01, D-04).
 *
 * **How it is done.** The test-money sitting of 2026-12-28 settled it (`29-SANDBOX.md`, `MOVE_UP_MECHANISM:
 * portal-confirm`): the shaper is sent to Stripe's own page, opened straight on confirming one change, their plan's one
 * item to the higher plan's price for the same period. Stripe's page shows the difference due today, charges it once
 * however many tabs are open, keeps the old plan on a declined card and while a bank is being asked, and moves the plan
 * up only when the money is paid. The renewal day does not move. So this file works out no amount at all: it names the
 * one price and Stripe does the sum and shows it before anything is charged.
 *
 * **Who may move up.** `moveUpStanding` answers one of five words for a plan Stripe holds. Only `can` moves up: the
 * lower paid plan, paid up and renewing, on today's own price for its period. A plan that is ending, a card that has
 * failed, the higher plan, a founders' price and anything else the app never sold are each their own word, and each is
 * sent to Your plan, where the page says how things stand.
 *
 * **The one move.** `moveUpTarget` answers the higher plan for the same period, and nothing else: there is no move
 * down, no change of month for year, and no founders' price that can be named here. Stripe's page is opened in the
 * move-up setup for that period (`lib/billing/portal-configs.ts`), which lists that one price and no other.
 *
 * **The yes is kept first.** `startMoveUpFor` writes the shaper's agreement (the words they were shown, their version,
 * and the price the plan will renew at) before the one request that can lead to a charge, and that request carries a
 * key made from the agreement's own id, so a press sent twice opens one page.
 *
 * **Unlocking is not done here.** Nothing in this file raises a plan or tells the founder anything. The higher plan
 * unlocks when the one sync reads a paid bill from Stripe (`lib/billing/sync.ts`, `paidFactsFrom`), and the founder's
 * note is sent by that same sync, once.
 *
 * Pure apart from what it is handed: no Stripe library, no database connection, no setting, no clock of its own.
 */

import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { moveUpText, moveUpWords, moveUpWordsVersion, offeredPlanOf, type AgreementWords, type PlanInterval } from "./billing-copy";
import type { BillingStandInFacts } from "./billing-stand-in";
import { MAX_CONSENTS_AN_HOUR, priceForPlan } from "./checkout";
import { isLiveStatus, tierOfProduct } from "./plan-state";
import { planDayText } from "./plan-view";
import { findPortalSetupId, moveUpSetupFor, type ObservedPortalSetup } from "./portal-configs";
import { PLAN_MARK_CHANGED, PLAN_MARK_WELCOME, withPlanMark, type ReturnPath } from "./return-path";
import { PRODUCTS, STRIPE_CURRENCY, lookupKeyFor } from "./stripe-catalog";
import type { SyncDeps } from "./sync";

/** What a plan's standing is, for moving up. Only `can` moves up. */
export const MOVE_UP_STANDINGS = ["can", "not-good", "ending", "card-failed", "other-price"] as const;
export type MoveUpStanding = (typeof MOVE_UP_STANDINGS)[number];

/** The kind a move up's agreement is stored under, beside a first purchase's `new`. */
export const CONSENT_KIND_MOVE_UP = "move-up";

/** One of Stripe's plans, cut down to what moving up reads: its state, and each item with its own id and price. */
export interface MoveUpPlanLike {
  id: string;
  /** Stripe's own word for the plan's state. */
  status: string;
  cancel_at: number | null;
  cancel_at_period_end: boolean;
  items: {
    data: {
      /** The item's own id: the thing whose price is changed. */
      id: string;
      /** When the paid time ends, in seconds: the day the plan renews. */
      current_period_end: number;
      price: { id: string; product: string; recurring: { interval: string } | null };
    }[];
  };
}

/** The request that opens Stripe's page straight on confirming the one change. */
export interface MoveUpSessionParams {
  customer: string;
  /** The move-up setup for the plan's own period. */
  configuration: string;
  /** Where Stripe's own back link leads. */
  return_url: string;
  flow_data: {
    type: "subscription_update_confirm";
    subscription_update_confirm: { subscription: string; items: [{ id: string; price: string; quantity: 1 }] };
    after_completion: { type: "redirect"; redirect: { return_url: string } };
  };
}

/** The three requests moving up makes of Stripe. Kept apart from a sync's or a checkout's, as Your plan's are. */
export interface MoveUpStripe {
  /** Every plan of a customer, with each item's own id and price id. */
  plansOf(customerId: string): Promise<MoveUpPlanLike[]>;
  /** The switched-on portal setups, as observed. */
  portalSetups(): Promise<ObservedPortalSetup[]>;
  /** Makes the page and answers its address, or null when Stripe gave none. The same key answers the same page. */
  createMoveUpSession(params: MoveUpSessionParams, idempotencyKey: string): Promise<string | null>;
}

/** What a move up is handed: what every sync and checkout is handed, and the three requests above. */
export interface MoveUpDeps {
  billing: SyncDeps;
  moveUp: MoveUpStripe;
}

const INTERVALS: readonly PlanInterval[] = ["month", "year"];

const intervalOf = (value: unknown): PlanInterval | null => INTERVALS.find((interval) => interval === value) ?? null;

/**
 * A plan's standing for moving up. `priceIdByLookupKey` holds the id Stripe has today for each lookup key that was
 * asked for; a plan on any other price is on another price.
 */
export function moveUpStanding(subscription: MoveUpPlanLike | null, priceIdByLookupKey: ReadonlyMap<string, string>): MoveUpStanding {
  if (subscription === null) return "not-good";
  const item = subscription.items.data[0];
  if (item === undefined || !isLiveStatus(subscription.status) || tierOfProduct(item.price.product) !== "low") return "not-good";

  // A card to fix comes before everything else about the plan: it is the thing to do first.
  if (subscription.status === "past_due" || subscription.status === "unpaid" || subscription.status === "incomplete") return "card-failed";
  if (subscription.cancel_at !== null || subscription.cancel_at_period_end) return "ending";

  // What is left is the lower paid plan, renewing. Only the plan the app sells today moves up from here.
  if (subscription.status !== "active" || subscription.items.data.length !== 1) return "other-price";
  const interval = intervalOf(item.price.recurring?.interval);
  if (interval === null) return "other-price";
  const today = priceIdByLookupKey.get(lookupKeyFor("normal", "low", interval));
  return today !== undefined && today === item.price.id ? "can" : "other-price";
}

/**
 * The lookup key of the price a plan moves up to: the higher plan for the same period. Null for anything that is not
 * the lower paid plan with one item by the month or the year.
 */
export function moveUpTarget(subscription: MoveUpPlanLike | null): string | null {
  if (subscription === null || subscription.items.data.length !== 1) return null;
  const item = subscription.items.data[0];
  if (tierOfProduct(item.price.product) !== "low") return null;
  const interval = intervalOf(item.price.recurring?.interval);
  return interval === null ? null : lookupKeyFor("normal", "high", interval);
}

/** What a shaper who presses the higher plan's button is offered. */
export type MoveUpOffer =
  /** No live plan: they buy, as anyone does. */
  | { kind: "buy" }
  /** A live plan that cannot move up. Your plan says how it stands. */
  | { kind: "your-plan"; standing: Exclude<MoveUpStanding, "can"> }
  /** The move, with the words to agree to. `text` is what is stored with the yes. */
  | { kind: "move-up"; plan: MoveUpPlanLike; interval: PlanInterval; target: string; words: AgreementWords; wordsVersion: string; text: string };

/**
 * What the plans Stripe holds for one customer come to. `timeZone` is where the shaper is, for the calendar day their
 * plan renews; with none, or one nobody knows, the server's own.
 */
export function moveUpOfferOf(plans: readonly MoveUpPlanLike[], priceIdByLookupKey: ReadonlyMap<string, string>, timeZone?: string): MoveUpOffer {
  const live = plans.filter((plan) => isLiveStatus(plan.status));
  if (live.length === 0) return { kind: "buy" };
  // Two live plans on one account is the founder's to sort out, never a thing to move.
  if (live.length > 1) return { kind: "your-plan", standing: "other-price" };

  const [plan] = live;
  const standing = moveUpStanding(plan, priceIdByLookupKey);
  if (standing !== "can") return { kind: "your-plan", standing };

  const item = plan.items.data[0];
  const interval = intervalOf(item.price.recurring?.interval);
  const target = moveUpTarget(plan);
  const renewsOn = planDayText(new Date(item.current_period_end * 1000), timeZone);
  if (interval === null || target === null || renewsOn === null) return { kind: "your-plan", standing: "other-price" };

  return {
    kind: "move-up",
    plan,
    interval,
    target,
    words: moveUpWords(interval, renewsOn),
    wordsVersion: moveUpWordsVersion(interval, renewsOn),
    text: moveUpText(interval, renewsOn),
  };
}

/**
 * The request for Stripe's page. Once the change is confirmed and paid, Stripe sends the browser back where it was
 * with the mark that makes the page read the plan and say what the shaper is on; its own back link carries the mark
 * that only reads the plan again.
 */
export function moveUpSessionParams(input: {
  customerId: string;
  setupId: string;
  subscriptionId: string;
  itemId: string;
  targetPriceId: string;
  origin: string;
  returnPath: ReturnPath;
}): MoveUpSessionParams {
  return {
    customer: input.customerId,
    configuration: input.setupId,
    return_url: `${input.origin}${withPlanMark(input.returnPath, PLAN_MARK_CHANGED)}`,
    flow_data: {
      type: "subscription_update_confirm",
      subscription_update_confirm: { subscription: input.subscriptionId, items: [{ id: input.itemId, price: input.targetPriceId, quantity: 1 }] },
      after_completion: { type: "redirect", redirect: { return_url: `${input.origin}${withPlanMark(input.returnPath, PLAN_MARK_WELCOME)}` } },
    },
  };
}

/** What asking the server for the offer answers: the offer, or that Stripe's price is not the tier table's. */
export type MoveUpOfferOutcome = MoveUpOffer | { kind: "price-mismatch" };

/** The offer as read from Stripe, with the two ids only a request needs: the customer, and the higher plan's price. */
interface ReadOffer {
  outcome: MoveUpOfferOutcome;
  customerId: string | null;
  targetPriceId: string | null;
}

/**
 * Reads the account's own stored customer, that customer's plans, and today's two prices for the plan's period, each
 * held against the tier table before anything is shown.
 */
async function readOffer(deps: MoveUpDeps, input: { clerkUserId: string; timeZone?: string }): Promise<ReadOffer> {
  const customerId = (await deps.billing.store.rowOfOwner(input.clerkUserId))?.stripeCustomerId ?? null;
  const answer = (outcome: MoveUpOfferOutcome, targetPriceId: string | null = null): ReadOffer => ({ outcome, customerId, targetPriceId });
  if (customerId === null) return answer({ kind: "buy" });

  const live = (await deps.moveUp.plansOf(customerId)).filter((plan) => isLiveStatus(plan.status));
  if (live.length !== 1) return answer(moveUpOfferOf(live, new Map(), input.timeZone));
  const [plan] = live;

  // Everything that needs no price is answered before a price is asked for.
  const early = moveUpStanding(plan, new Map());
  if (early === "not-good" || early === "ending" || early === "card-failed") return answer({ kind: "your-plan", standing: early });
  const interval = intervalOf(plan.items.data[0]?.price.recurring?.interval);
  const target = moveUpTarget(plan);
  if (target === null || interval === null) return answer({ kind: "your-plan", standing: "other-price" });

  // Today's two prices, each exactly the tier table's own, or nothing is offered.
  const prices = new Map<string, string>();
  for (const lookupKey of [lookupKeyFor("normal", "low", interval), target]) {
    const offered = offeredPlanOf(lookupKey);
    const price = offered === null ? null : priceForPlan(await deps.billing.stripe.activePrices(lookupKey), offered);
    if (price === null) return answer({ kind: "price-mismatch" });
    prices.set(lookupKey, price.id);
  }

  return answer(moveUpOfferOf([plan], prices, input.timeZone), prices.get(target) ?? null);
}

/** The offer for an account, read from Stripe. Nothing is written and no page is opened by asking. */
export async function moveUpOfferFor(deps: MoveUpDeps, input: { clerkUserId: string; timeZone?: string }): Promise<MoveUpOfferOutcome> {
  return (await readOffer(deps, input)).outcome;
}

/** What the shaper's press on the window's button brings, all of it checked on the server. */
export interface MoveUpInput {
  /** The signed-in account. Always from the session, never from the browser. */
  clerkUserId: string;
  /** The tick, as the browser sent it. Only exactly `true` counts. */
  agreed: unknown;
  /** The version of the words the window showed, as the browser sent it. */
  wordsVersion: unknown;
  /** The site to come back to, already matched against the fixed list. */
  origin: string;
  /** The page to come back to, already matched against the fixed list. */
  returnPath: ReturnPath;
  /** Where the shaper is, for the day their plan renews. Changes the words' day and nothing else. */
  timeZone?: string;
}

export type MoveUpOutcome =
  /** Send the browser to this address: Stripe's page, opened on confirming the change. */
  | { kind: "go"; url: string }
  | { kind: "not-agreed" }
  /** The words the window showed are not the ones the server would show now. Its own come back, to be agreed to. */
  | { kind: "words-changed"; words: AgreementWords; wordsVersion: string }
  /** No live plan to move. */
  | { kind: "buy" }
  | { kind: "your-plan"; standing: Exclude<MoveUpStanding, "can"> }
  | { kind: "too-many" }
  | { kind: "price-mismatch" }
  /** The move-up setup for the plan's period is not at Stripe, or two claim to be it. */
  | { kind: "no-setup" }
  /** Stripe made the page and gave no address for it. */
  | { kind: "no-address" };

/**
 * Starts a move up. In order: the tick, the account's own plan and its standing, the words, the hourly limit, the
 * setup to open, then the agreement is written, and only then is Stripe asked for the page.
 */
export async function startMoveUpFor(deps: MoveUpDeps, input: MoveUpInput): Promise<MoveUpOutcome> {
  if (input.agreed !== true) return { kind: "not-agreed" };

  const { outcome: offer, customerId, targetPriceId } = await readOffer(deps, { clerkUserId: input.clerkUserId, timeZone: input.timeZone });
  if (offer.kind !== "move-up") return offer;
  if (input.wordsVersion !== offer.wordsVersion) return { kind: "words-changed", words: offer.words, wordsVersion: offer.wordsVersion };

  const targetPlan = offeredPlanOf(offer.target);
  if (customerId === null || targetPriceId === null || targetPlan === null) return { kind: "price-mismatch" };

  if ((await deps.billing.store.recentConsentCount(input.clerkUserId, deps.billing.now())) >= MAX_CONSENTS_AN_HOUR) return { kind: "too-many" };

  // The setup follows the price the plan is on as Stripe holds it: the lower paid plan's own, for its own period.
  const setupName = moveUpSetupFor(lookupKeyFor("normal", "low", offer.interval));
  const setupId = setupName === null ? null : findPortalSetupId(await deps.moveUp.portalSetups(), setupName);
  if (setupId === null) return { kind: "no-setup" };

  // The yes is written before the request that can lead to a charge: the words shown and the price it will renew at.
  const consentId = await deps.billing.store.recordConsent({
    clerkUserId: input.clerkUserId,
    kind: CONSENT_KIND_MOVE_UP,
    tier: targetPlan.tier,
    interval: targetPlan.interval,
    amountCents: TIER_PRICE_CENTS[targetPlan.tier][targetPlan.interval],
    currency: STRIPE_CURRENCY,
    wordsVersion: offer.wordsVersion,
    words: offer.text,
  });

  const params = moveUpSessionParams({
    customerId,
    setupId,
    subscriptionId: offer.plan.id,
    itemId: offer.plan.items.data[0].id,
    targetPriceId,
    origin: input.origin,
    returnPath: input.returnPath,
  });
  const url = await deps.moveUp.createMoveUpSession(params, `${CONSENT_KIND_MOVE_UP}:${consentId}`);
  return url === null ? { kind: "no-address" } : { kind: "go", url };
}

/**
 * The plans and prices the browser suite's stand-in stands for, in the shapes the rules above read, so the stand-in is
 * judged by `moveUpOfferOf` itself and never by a second copy of the rule. A plan paid up at today's price; the ids
 * are made up and go nowhere.
 */
export function pretendMoveUpPlans(facts: BillingStandInFacts): { plans: MoveUpPlanLike[]; prices: Map<string, string> } {
  const prices = new Map<string, string>();
  for (const interval of INTERVALS) {
    for (const tier of ["low", "high"] as const) {
      const lookupKey = lookupKeyFor("normal", tier, interval);
      prices.set(lookupKey, `stand-in-price-${lookupKey}`);
    }
  }
  if (facts.paidTier === null || facts.paidInterval === null || facts.paidStatus === null || facts.paidPeriodEnd === null) return { plans: [], prices };

  const product = PRODUCTS.find((one) => one.tier === facts.paidTier)?.id ?? "";
  const lookupKey = lookupKeyFor("normal", facts.paidTier, facts.paidInterval);
  const plan: MoveUpPlanLike = {
    id: "stand-in-plan",
    status: facts.paidStatus,
    cancel_at: facts.paidCancelAt === null ? null : facts.paidCancelAt.getTime() / 1000,
    cancel_at_period_end: false,
    items: {
      data: [
        {
          id: "stand-in-item",
          current_period_end: facts.paidPeriodEnd.getTime() / 1000,
          price: { id: prices.get(lookupKey) ?? "", product, recurring: { interval: facts.paidInterval } },
        },
      ],
    },
  };
  return { plans: [plan], prices };
}
