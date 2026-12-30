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
 * **Who may move up.** `moveUpStanding` answers one of six words for a plan Stripe holds. Only `can` moves up: the
 * lower paid plan, paid up and renewing, on today's own price for its period, or, for an early user alone, on the
 * early user's half price for it (Phase 30). A plan that is ending, a card that has failed, the higher plan, a half
 * price on an account that is not an early user's and anything else the app never sold are each their own word, and
 * each is sent to Your plan, where the page says how things stand. An account held on the top plan for good (the site
 * owner's own, or a plan given with no end date) is sold nothing here either: it is answered with Your plan before
 * anything is read (Phase 30, D-21).
 *
 * **A plan not yet charged never moves up here (plan 30-12, D-24).** A lower plan an early user bought in their free
 * month has had nothing charged, and Stripe's page for a move charges the difference that day. So such a plan is
 * `not-charged`, by the one rule for it (`opensBeforeFirstCharge`, handed the account's own launch moment and the
 * server's clock), whether or not it has been cancelled, and before any price is asked for. A press on the top plan's
 * button is then answered `buy`, marked so the window knows why: the top plan is bought as a plan of its own, first
 * paid for the day the free month ends, and the lower plan gives way once it is bought (`checkout.ts`, `sync.ts`). In
 * the free month's last two hours no first payment can wait, so the answer is Your plan. A press to move such a plan
 * up is refused the same way: nothing is stored and no page of Stripe's is asked for.
 *
 * **The one move, at the price the account is owed (Phase 30, D-10).** `moveUpTarget` answers the higher plan for the
 * same period, and nothing else: there is no move down and no change of month for year. Which of the higher plan's
 * two prices it is follows the price the plan is on and where the account's own record stands, never anything a
 * browser sends:
 *
 * - from the normal price of the lower plan: the normal price of the higher one;
 * - from the early user's half price, while that account's 60 days are open: the higher plan at half price too;
 * - from the early user's half price, once the 60 days are over: the higher plan at its normal price.
 *
 * Stripe's page is opened in the one setup that lists exactly the price left and the price moved to
 * (`moveUpSetupForMove` in `lib/billing/portal-configs.ts`), so the page can make that one move and no other.
 *
 * **The words name the price really charged.** A move from the normal price reads the words every such move reads. A
 * move at half price says so, with the usual price beside it; a move after the 60 days names the usual price and says
 * on which day half price could last be started (`lib/billing/early-copy.ts`). Each set of words has a version of its
 * own, and the server takes a yes only to the version it would show that account at that moment. A press whose words
 * were the half-price ones, on a plan whose 60 days have since ended, is answered with the normal-price words and with
 * `why: "price"` and the moment the 60 days ended, so the window can say that it is the price that changed.
 *
 * **The words name the Terms of Service by their date (Phase 30, D-17).** Every move's words carry one more line,
 * built from the day on the Terms page's own Effective date line, which the action reads on the server and hands in
 * (`termsDay`). The day is in the stored words and in their version. With no day there are no words to show or agree
 * to: a plan that could move is answered `no-terms-day`, nothing is stored and no page of Stripe's is opened. A plan
 * that can't move, or no plan at all, needs no words and is answered as it always was.
 *
 * **The yes is kept first.** `startMoveUpFor` writes the shaper's agreement (the words they were shown, their version,
 * and the price the plan will renew at, which is the target's own) before the one request that can lead to a charge,
 * and that request carries a key made from the agreement's own id, so a press sent twice opens one page.
 *
 * **Unlocking is not done here.** Nothing in this file raises a plan or tells the founder anything. The higher plan
 * unlocks when the one sync reads a paid bill from Stripe (`lib/billing/sync.ts`, `paidFactsFrom`), and the founder's
 * note is sent by that same sync, once.
 *
 * Pure apart from what it is handed: no Stripe library, no database connection, no setting, no clock of its own.
 */

import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import type { EarlyStanding } from "@/lib/entitlements/reader";
import { isTermsDay } from "@/lib/legal/documents";
import { moveUpText, moveUpWords, moveUpWordsVersion, offeredPlanOf, type AgreementWords, type OfferedPlan, type PlanInterval } from "./billing-copy";
import type { BillingStandInFacts } from "./billing-stand-in";
import { MAX_CONSENTS_AN_HOUR, priceForPlan } from "./checkout";
import { earlyMoveUpText, earlyMoveUpVersion, earlyMoveUpWords, type EarlyMoveUpInput } from "./early-copy";
import { firstPaymentLaterAt } from "./first-payment";
import { foundersCents, foundersOfferAt, offeredLookupKey } from "./founders-guard";
import { isLiveStatus, opensBeforeFirstCharge, tierOfProduct, type FirstChargeContext } from "./plan-state";
import { planDayText } from "./plan-view";
import { findPortalSetupId, moveUpSetupForMove, type ObservedPortalSetup } from "./portal-configs";
import { PLAN_MARK_CHANGED, PLAN_MARK_WELCOME, withPlanMark, type ReturnPath } from "./return-path";
import { PRICES, PRODUCTS, STRIPE_CURRENCY, isFoundersLookupKey, lookupKeyFor, type CatalogueSet } from "./stripe-catalog";
import type { SyncDeps } from "./sync";

/** What a plan's standing is, for moving up. Only `can` moves up. */
export const MOVE_UP_STANDINGS = ["can", "not-good", "not-charged", "ending", "card-failed", "other-price"] as const;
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
  /**
   * The moment the plan's billing is counted from, in seconds: for a plan bought in the free month, the moment of its
   * first payment (plan 30-12). Read by the one rule for a plan not yet charged, and by nothing else here.
   */
  billing_cycle_anchor?: number | null;
  items: {
    data: {
      /** The item's own id: the thing whose price is changed. */
      id: string;
      /** When the paid time ends, in seconds: the day the plan renews. */
      current_period_end: number;
      /**
       * `unit_amount` is the price's own figure at Stripe, in cents. It is handed to the same one rule as it stands
       * and is never worked on here: this file still works out no amount.
       */
      price: { id: string; product: string; recurring: { interval: string } | null; unit_amount?: number | null };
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

/** No price is known: what a question that needs none is asked with. */
const NO_PRICES: ReadonlyMap<string, string> = new Map();

/**
 * Is this the id Stripe has today for the early user's half price of the lower plan, on an early user's own account?
 * `early` is where the account's own record stands, and null for an account that is not an early user's: a half-price
 * plan on such an account was never sold by the app, and is never this.
 */
function onEarlyPrice(priceId: string, interval: PlanInterval, early: EarlyStanding | null | undefined, priceIdByLookupKey: ReadonlyMap<string, string>): boolean {
  if (early === null || early === undefined) return false;
  const today = priceIdByLookupKey.get(lookupKeyFor("founders", "low", interval));
  return today !== undefined && today === priceId;
}

/**
 * A plan's standing for moving up. `priceIdByLookupKey` holds the id Stripe has today for each lookup key that was
 * asked for; a plan on any other price is on another price. `early` is where the account's own record stands as an
 * early user, or null: only an early user's plan moves up from the early user's half price.
 *
 * `firstCharge` is what the rule for a plan bought in the free month needs: the account's own launch moment, its free
 * month's end and the time of the question, all the server's. With it, a lower plan whose first payment is still
 * ahead is `not-charged`, cancelled or not, and whatever prices are known. Left out, no plan is ever taken for one.
 */
export function moveUpStanding(
  subscription: MoveUpPlanLike | null,
  priceIdByLookupKey: ReadonlyMap<string, string>,
  early: EarlyStanding | null = null,
  firstCharge: FirstChargeContext | null = null,
): MoveUpStanding {
  if (subscription === null) return "not-good";
  const item = subscription.items.data[0];
  if (item === undefined || !isLiveStatus(subscription.status) || tierOfProduct(item.price.product) !== "low") return "not-good";

  // A card to fix comes before everything else about the plan: it is the thing to do first.
  if (subscription.status === "past_due" || subscription.status === "unpaid" || subscription.status === "incomplete") return "card-failed";
  // Nothing has been charged for it yet, so Stripe's page for a move, which charges that day, is never opened on it.
  if (opensBeforeFirstCharge(subscription, firstCharge)) return "not-charged";
  if (subscription.cancel_at !== null || subscription.cancel_at_period_end) return "ending";

  // What is left is the lower paid plan, renewing. Only the plan the app sells today moves up from here.
  if (subscription.status !== "active" || subscription.items.data.length !== 1) return "other-price";
  const interval = intervalOf(item.price.recurring?.interval);
  if (interval === null) return "other-price";
  const today = priceIdByLookupKey.get(lookupKeyFor("normal", "low", interval));
  if (today !== undefined && today === item.price.id) return "can";
  // The early user's half price moves up too, on an early user's own account and on no other.
  return onEarlyPrice(item.price.id, interval, early, priceIdByLookupKey) ? "can" : "other-price";
}

/**
 * The lookup key of the price a plan moves up to: the higher plan for the same period. Null for anything that is not
 * the lower paid plan with one item by the month or the year.
 *
 * Which of the higher plan's two prices it is (Phase 30, D-10): the normal one from the normal price of the lower plan;
 * from an early user's half price, the guard's one rule for that account's own standing (`offeredLookupKey` for what
 * `foundersOfferAt` answers), which is half price while the 60 days are open and the normal price once they are over.
 * A plan is known to be on the half price only by the id Stripe has for it today, in `priceIdByLookupKey`; with no
 * standing or no such id, the answer is the normal price.
 *
 * The target alone does not say a plan may move: `moveUpStanding` says that.
 */
export function moveUpTarget(
  subscription: MoveUpPlanLike | null,
  early: EarlyStanding | null = null,
  priceIdByLookupKey: ReadonlyMap<string, string> = NO_PRICES,
): string | null {
  if (subscription === null || subscription.items.data.length !== 1) return null;
  const item = subscription.items.data[0];
  if (tierOfProduct(item.price.product) !== "low") return null;
  const interval = intervalOf(item.price.recurring?.interval);
  if (interval === null) return null;
  if (!onEarlyPrice(item.price.id, interval, early, priceIdByLookupKey)) return lookupKeyFor("normal", "high", interval);
  const offered = offeredLookupKey({ foundersOffer: foundersOfferAt(early), tier: "high", interval });
  return offered.status === "ok" ? offered.lookupKey : null;
}

/**
 * The plan a catalogue price stands for, with what that price must be at Stripe: the tier table's figure for a normal
 * price, the price list's own for an early user's half price. Null for a key that is neither.
 */
function pricedPlanOf(lookupKey: string): Pick<OfferedPlan, "tier" | "interval" | "cents"> | null {
  const normal = offeredPlanOf(lookupKey);
  if (normal !== null) return { tier: normal.tier, interval: normal.interval, cents: normal.cents };
  const price = PRICES.find((one) => one.set === "founders" && one.lookupKey === lookupKey);
  if (price === undefined) return null;
  const cents = foundersCents(price.tier, price.interval);
  return cents === null ? null : { tier: price.tier, interval: price.interval, cents };
}

/** The words of one move, the text stored with a yes to them, and their version. */
interface MoveUpSaid {
  words: AgreementWords;
  text: string;
  version: string;
}

/** The words every move from the normal price reads. `termsDay` is the day the Terms are dated, already known to be one. */
function normalSaid(interval: PlanInterval, renewsOn: string, termsDay: string): MoveUpSaid {
  return {
    words: moveUpWords(interval, renewsOn, termsDay),
    text: moveUpText(interval, renewsOn, termsDay),
    version: moveUpWordsVersion(interval, renewsOn, termsDay),
  };
}

/** An early user's words for one move, or null when they can't be said truthfully. */
function earlySaid(input: EarlyMoveUpInput): MoveUpSaid | null {
  const words = earlyMoveUpWords(input);
  const text = earlyMoveUpText(input);
  const version = earlyMoveUpVersion(input);
  return words === null || text === null || version === null ? null : { words, text, version };
}

/** What the higher plan usually costs for a period, from the tier table by way of the plans on offer. Null for none. */
function usualHighCents(interval: PlanInterval): number | null {
  return offeredPlanOf(lookupKeyFor("normal", "high", interval))?.cents ?? null;
}

/** What a shaper who presses the higher plan's button is offered. */
export type MoveUpOffer =
  /**
   * No live plan: they buy, as anyone does. `beforeFirstCharge` is set, and only then, when there IS a live plan: the
   * lower one, bought in the free month and not yet charged, which the top plan may be bought in the place of (plan
   * 30-12).
   */
  | { kind: "buy"; beforeFirstCharge?: true }
  /** A live plan that cannot move up. Your plan says how it stands. */
  | { kind: "your-plan"; standing: Exclude<MoveUpStanding, "can"> }
  /**
   * The plan could move, and the day the Terms of Service are dated could not be read, so the words can't be built.
   * Nothing is shown to agree to and nothing is sold.
   */
  | { kind: "no-terms-day" }
  /**
   * The move, with the words to agree to. `text` is what is stored with the yes. `from` and `target` are the names of
   * the price the plan is on and the price it moves to; `cents` is what the target must be at Stripe and what the yes
   * is stored at; `renewsOn` is the renewal day as the words write it.
   */
  | {
      kind: "move-up";
      plan: MoveUpPlanLike;
      interval: PlanInterval;
      from: string;
      target: string;
      cents: number;
      renewsOn: string;
      words: AgreementWords;
      wordsVersion: string;
      text: string;
    };

/**
 * What the plans Stripe holds for one customer come to. `termsDay` is the day the Terms of Service are dated, from the
 * server's own read of their page, or null: the words of a move are built with it, so a plan that could move is
 * answered `no-terms-day` without one. `timeZone` is where the shaper is, for the calendar day their plan renews and
 * the day half price could last be started; with none, or one nobody knows, the server's own. `early` is where the
 * account's own record stands as an early user, or null. `firstCharge` is what the rule for a plan not yet charged
 * needs (see `moveUpStanding`): such a plan is answered `buy` while a first payment can still wait for the free
 * month's end, and Your plan in the month's last two hours.
 */
export function moveUpOfferOf(
  plans: readonly MoveUpPlanLike[],
  priceIdByLookupKey: ReadonlyMap<string, string>,
  termsDay: string | null,
  timeZone?: string,
  early: EarlyStanding | null = null,
  firstCharge: FirstChargeContext | null = null,
): MoveUpOffer {
  const live = plans.filter((plan) => isLiveStatus(plan.status));
  if (live.length === 0) return { kind: "buy" };
  // Two live plans on one account is the founder's to sort out, never a thing to move.
  if (live.length > 1) return { kind: "your-plan", standing: "other-price" };

  const [plan] = live;
  const standing = moveUpStanding(plan, priceIdByLookupKey, early, firstCharge);
  if (standing === "not-charged" && firstCharge !== null && firstPaymentLaterAt(early?.freeMonthEnds, firstCharge.now.getTime()) !== null) {
    // The top plan is bought as a plan of its own, first paid for when the free month ends.
    return { kind: "buy", beforeFirstCharge: true };
  }
  if (standing !== "can") return { kind: "your-plan", standing };

  const item = plan.items.data[0];
  const interval = intervalOf(item.price.recurring?.interval);
  const target = moveUpTarget(plan, early, priceIdByLookupKey);
  const renewsOn = planDayText(new Date(item.current_period_end * 1000), timeZone);
  const priced = target === null ? null : pricedPlanOf(target);
  if (interval === null || target === null || renewsOn === null || priced === null) return { kind: "your-plan", standing: "other-price" };

  // The plan can move. Its words name the Terms by their date, so with no day there is nothing to show or agree to.
  if (!isTermsDay(termsDay)) return { kind: "no-terms-day" };

  const atHalfPrice = onEarlyPrice(item.price.id, interval, early, priceIdByLookupKey);
  const from = lookupKeyFor(atHalfPrice ? "founders" : "normal", "low", interval);

  let said: MoveUpSaid | null = normalSaid(interval, renewsOn, termsDay);
  if (atHalfPrice) {
    const usualCents = usualHighCents(interval);
    if (usualCents === null) return { kind: "your-plan", standing: "other-price" };
    if (isFoundersLookupKey(target)) {
      // Inside the 60 days: the higher plan at half price, said so, with the usual price beside it.
      said = earlySaid({ interval, renewsOn, cents: priced.cents, usualCents, halfPriceLastDay: null, termsDay });
    } else {
      // After them: the usual price, and the day half price could last be started. With no such day on the record the
      // normal words stand as they are: they name the same price, which is the one charged.
      const lastDay = lastWholeDayText(early?.halfPriceEndedAt ?? null, timeZone);
      if (lastDay !== null) said = earlySaid({ interval, renewsOn, cents: priced.cents, usualCents, halfPriceLastDay: lastDay, termsDay });
    }
  }
  // Words that can't be said truthfully are never shown, and nothing is sold without words.
  if (said === null) return { kind: "your-plan", standing: "other-price" };

  return { kind: "move-up", plan, interval, from, target, cents: priced.cents, renewsOn, words: said.words, wordsVersion: said.version, text: said.text };
}

/**
 * Why a press's words are not the server's own, for a move up (Phase 30). The price is what changed only when all of
 * these hold: the plan is on the early user's half price, the server's offer is now the higher plan's normal price,
 * the account's own record says its 60 days have ended, and what was sent is the version of the half-price words for
 * this same move as they read for the Terms' day now. Then the moment they ended rides along, for the window to name
 * the day. Everything else (a word changed, a renewal day moved, the Terms' date changed, a version nobody knows) is a
 * change of words, with no day.
 */
function whyWordsChanged(
  offer: Extract<MoveUpOffer, { kind: "move-up" }>,
  early: EarlyStanding | null,
  sentVersion: unknown,
  termsDay: string | null,
): { why: "price" | "words"; halfPriceEndedAt: string | null } {
  const words = { why: "words", halfPriceEndedAt: null } as const;
  const ended = early?.halfPriceEndedAt;
  if (!(ended instanceof Date) || Number.isNaN(ended.getTime())) return words;
  if (!isFoundersLookupKey(offer.from) || isFoundersLookupKey(offer.target) || typeof sentVersion !== "string") return words;

  const halfCents = foundersCents("high", offer.interval);
  const usualCents = usualHighCents(offer.interval);
  if (halfCents === null || usualCents === null) return words;
  const halfVersion = earlyMoveUpVersion({ interval: offer.interval, renewsOn: offer.renewsOn, cents: halfCents, usualCents, halfPriceLastDay: null, termsDay });
  return halfVersion !== null && halfVersion === sentVersion ? { why: "price", halfPriceEndedAt: ended.toISOString() } : words;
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

/** What asking the server for the offer answers: the offer, or that Stripe's price is not the app's own figure for it. */
export type MoveUpOfferOutcome = MoveUpOffer | { kind: "price-mismatch" };

/** What the server itself read, for a move up. Never from the browser's request. */
export interface MoveUpOnRecord {
  /**
   * The day the Terms of Service are dated, from the server's own read of their page (`readTermsDay`), or null. The
   * words of a move name the Terms by it, so with no day no move is offered or started.
   */
  termsDay: string | null;
  /**
   * Where the account's own record stands as an early user (`resolveEntitlements().early`), or null. Decides whether
   * a plan on the early user's half price may move up, and to which of the higher plan's two prices.
   */
  early?: EarlyStanding | null;
  /**
   * True when the account is held on the top plan for good (`resolveEntitlements().heldForGood`): the site owner's
   * own, or a plan given with no end date. Such an account is sold nothing (D-21): a plan it pays for is never moved
   * up. Only exactly true counts.
   */
  heldForGood?: boolean;
}

/** The offer as read from Stripe, with the two ids only a request needs: the customer, and the higher plan's price. */
interface ReadOffer {
  outcome: MoveUpOfferOutcome;
  customerId: string | null;
  targetPriceId: string | null;
}

/**
 * Reads the account's own stored customer, that customer's plans, and today's prices for the plan's period (the one
 * the plan is on and the one it moves to), each held against the app's own figure before anything is shown: the tier
 * table's for a normal price, the price list's for an early user's half price.
 */
async function readOffer(deps: MoveUpDeps, input: { clerkUserId: string; timeZone?: string } & MoveUpOnRecord): Promise<ReadOffer> {
  const early = input.early ?? null;

  const row = await deps.billing.store.rowOfOwner(input.clerkUserId);
  const customerId = row?.stripeCustomerId ?? null;
  const answer = (outcome: MoveUpOfferOutcome, targetPriceId: string | null = null): ReadOffer => ({ outcome, customerId, targetPriceId });
  if (customerId === null) return answer({ kind: "buy" });

  const live = (await deps.moveUp.plansOf(customerId)).filter((plan) => isLiveStatus(plan.status));
  // An account held on the top plan for good is sold nothing (D-21): a plan Stripe holds for it is never moved, and no
  // price is asked for. With no plan there is nothing to move, and it is answered as anyone with no plan is.
  if (input.heldForGood === true && live.length > 0) return answer({ kind: "your-plan", standing: "not-good" });
  if (live.length !== 1) return answer(moveUpOfferOf(live, NO_PRICES, input.termsDay, input.timeZone, early));
  const [plan] = live;

  // What the rule for a plan bought in the free month needs: the launch moment on the account's own record, its free
  // month's end, and the server's clock.
  const dates = foundingDates(row?.foundingLaunchAt ?? null);
  const firstCharge: FirstChargeContext = { launchAt: dates?.launchAt ?? null, freeMonthEnds: dates?.freeUntil ?? null, now: deps.billing.now() };

  // Everything that needs no price is answered before a price is asked for.
  const needsNoPrice = moveUpStanding(plan, NO_PRICES, early, firstCharge);
  if (needsNoPrice === "not-charged") return answer(moveUpOfferOf([plan], NO_PRICES, input.termsDay, input.timeZone, early, firstCharge));
  if (needsNoPrice === "not-good" || needsNoPrice === "ending" || needsNoPrice === "card-failed") {
    return answer({ kind: "your-plan", standing: needsNoPrice });
  }
  const item = plan.items.data[0];
  const interval = intervalOf(item?.price.recurring?.interval);
  if (item === undefined || interval === null || moveUpTarget(plan) === null) return answer({ kind: "your-plan", standing: "other-price" });

  // Each price is asked for by name and must be exactly the app's own figure for it, or nothing is offered.
  const prices = new Map<string, string>();
  const held = async (lookupKey: string): Promise<boolean> => {
    const priced = pricedPlanOf(lookupKey);
    const price = priced === null ? null : priceForPlan(await deps.billing.stripe.activePrices(lookupKey), priced);
    if (price === null) return false;
    prices.set(lookupKey, price.id);
    return true;
  };

  const normalLow = lookupKeyFor("normal", "low", interval);
  if (!(await held(normalLow))) return answer({ kind: "price-mismatch" });
  // The early user's half price for the lower plan is asked for only where it could be this plan's: on an early user's
  // own account, for a plan that is not on the normal price.
  if (early !== null && prices.get(normalLow) !== item.price.id && !(await held(lookupKeyFor("founders", "low", interval)))) {
    return answer({ kind: "price-mismatch" });
  }

  // The target follows the price the plan is on, as Stripe holds it at this moment, and the account's own standing.
  const target = moveUpTarget(plan, early, prices);
  if (target === null) return answer({ kind: "your-plan", standing: "other-price" });
  if (!(await held(target))) return answer({ kind: "price-mismatch" });

  return answer(moveUpOfferOf([plan], prices, input.termsDay, input.timeZone, early, firstCharge), prices.get(target) ?? null);
}

/** The offer for an account, read from Stripe. Nothing is written and no page is opened by asking. */
export async function moveUpOfferFor(deps: MoveUpDeps, input: { clerkUserId: string; timeZone?: string } & MoveUpOnRecord): Promise<MoveUpOfferOutcome> {
  return (await readOffer(deps, input)).outcome;
}

/** What the shaper's press on the window's button brings, all of it checked on the server, and what the server read. */
export interface MoveUpInput extends MoveUpOnRecord {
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
  /**
   * The words the window showed are not the ones the server would show now. Its own come back, to be agreed to.
   * `why` is `price` only when the press was for the half-price move and the 60 days have since ended;
   * `halfPriceEndedAt` is then the moment they ended, as text.
   */
  | { kind: "words-changed"; words: AgreementWords; wordsVersion: string; why: "price" | "words"; halfPriceEndedAt: string | null }
  /** No live plan to move, or (`beforeFirstCharge`) a lower plan not yet charged, which is never moved: the top plan is bought. */
  | { kind: "buy"; beforeFirstCharge?: true }
  | { kind: "your-plan"; standing: Exclude<MoveUpStanding, "can"> }
  /** The Terms' day could not be read, so there are no words to agree to. Nothing was stored and no page was opened. */
  | { kind: "no-terms-day" }
  | { kind: "too-many" }
  | { kind: "price-mismatch" }
  /** The setup for this one move is not at Stripe, or two claim to be it. */
  | { kind: "no-setup" }
  /** Stripe made the page and gave no address for it. */
  | { kind: "no-address" };

/**
 * Starts a move up. In order: the tick, the account's own plan and its standing (and, for a plan that can move, that
 * the Terms' day is known), the words, the hourly limit, the setup to open, then the agreement is written, and only
 * then is Stripe asked for the page.
 */
export async function startMoveUpFor(deps: MoveUpDeps, input: MoveUpInput): Promise<MoveUpOutcome> {
  if (input.agreed !== true) return { kind: "not-agreed" };

  const { outcome: offer, customerId, targetPriceId } = await readOffer(deps, {
    clerkUserId: input.clerkUserId,
    timeZone: input.timeZone,
    early: input.early,
    heldForGood: input.heldForGood,
    termsDay: input.termsDay,
  });
  if (offer.kind !== "move-up") return offer;
  if (input.wordsVersion !== offer.wordsVersion) {
    return {
      kind: "words-changed",
      words: offer.words,
      wordsVersion: offer.wordsVersion,
      ...whyWordsChanged(offer, input.early ?? null, input.wordsVersion, input.termsDay),
    };
  }

  const targetPlan = pricedPlanOf(offer.target);
  if (customerId === null || targetPriceId === null || targetPlan === null || targetPlan.cents !== offer.cents) return { kind: "price-mismatch" };

  if ((await deps.billing.store.recentConsentCount(input.clerkUserId, deps.billing.now())) >= MAX_CONSENTS_AN_HOUR) return { kind: "too-many" };

  // The setup is the one for this very move: the price the plan is on as Stripe holds it at this moment, and the price
  // the server chose. It lists those two and no other.
  const setupName = moveUpSetupForMove(offer.from, offer.target);
  const setupId = setupName === null ? null : findPortalSetupId(await deps.moveUp.portalSetups(), setupName);
  if (setupId === null) return { kind: "no-setup" };

  // The yes is written before the request that can lead to a charge: the words shown and the price it will renew at,
  // which is the target's own (the tier table's for a normal price, the price list's for an early user's half price).
  const consentId = await deps.billing.store.recordConsent({
    clerkUserId: input.clerkUserId,
    kind: CONSENT_KIND_MOVE_UP,
    tier: targetPlan.tier,
    interval: targetPlan.interval,
    amountCents: targetPlan.cents,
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
 *
 * `priceSet` is the price list the pretend plan is on: the normal one, or the early user's half prices for a pretend
 * early user who pays. The prices held are the ones a move from that plan can land on: the normal four always, and
 * the four half prices beside them for a plan on a half price. Left out, everything is exactly as it was before there
 * were early users.
 *
 * `firstPaymentAt` is the moment the pretend plan is first paid for, for one bought in the free month and not yet
 * charged (plan 30-12): the plan then carries that moment as Stripe's own plan would. Every pretend plan carries its
 * price's own figure from the price list, as Stripe's does.
 */
export function pretendMoveUpPlans(
  facts: BillingStandInFacts,
  priceSet: CatalogueSet = "normal",
  firstPaymentAt: Date | null = null,
): { plans: MoveUpPlanLike[]; prices: Map<string, string> } {
  const prices = new Map<string, string>();
  const sets: readonly CatalogueSet[] = priceSet === "founders" ? ["normal", "founders"] : ["normal"];
  for (const set of sets) {
    for (const interval of INTERVALS) {
      for (const tier of ["low", "high"] as const) {
        const lookupKey = lookupKeyFor(set, tier, interval);
        prices.set(lookupKey, `stand-in-price-${lookupKey}`);
      }
    }
  }
  if (facts.paidTier === null || facts.paidInterval === null || facts.paidStatus === null || facts.paidPeriodEnd === null) return { plans: [], prices };

  const product = PRODUCTS.find((one) => one.tier === facts.paidTier)?.id ?? "";
  const lookupKey = lookupKeyFor(priceSet === "founders" ? "founders" : "normal", facts.paidTier, facts.paidInterval);
  const plan: MoveUpPlanLike = {
    id: "stand-in-plan",
    status: facts.paidStatus,
    cancel_at: facts.paidCancelAt === null ? null : facts.paidCancelAt.getTime() / 1000,
    cancel_at_period_end: false,
    billing_cycle_anchor: firstPaymentAt === null ? null : firstPaymentAt.getTime() / 1000,
    items: {
      data: [
        {
          id: "stand-in-item",
          current_period_end: facts.paidPeriodEnd.getTime() / 1000,
          price: {
            id: prices.get(lookupKey) ?? "",
            product,
            recurring: { interval: facts.paidInterval },
            unit_amount: PRICES.find((one) => one.lookupKey === lookupKey)?.cents ?? null,
          },
        },
      ],
    },
  };
  return { plans: [plan], prices };
}
