/**
 * Every word a shaper reads about paying (Phase 29): the agreement window before Stripe's page, the note on the way
 * back, and the lines shown when a plan can't be started. One file, so the founder marks up one page.
 *
 * A tier's name and a price are never typed here. The names and prices are `TIER_NAMES` and `TIER_PRICE_CENTS` in
 * `lib/entitlements/tier-table.ts`, and a price is written by `lib/pricing/price-text.ts`. These are only the words
 * around them.
 *
 * **The agreement window's words are evidence (D-01).** What a shaper ticks is stored with their account: the words
 * themselves (`agreementText`), which plan and price, when, and the words' version. So:
 *
 * - `AGREEMENT_WORDS_VERSION` is worked out from the words, every word of every plan's window. Change one letter, a
 *   price or a tier's name and the version changes with it; nobody has to remember to.
 * - The server refuses a yes given to an older version, so a page left open across a change of words can't agree to
 *   words it never showed.
 *
 * Three rules on what the words may say. Nothing promises that a price will stay the same. Nothing suggests a board is
 * ever taken away, because none is (Phase 28). And "plan" follows a plan's name.
 *
 * This file is loaded by the browser (the window draws from it), so it imports nothing that knows Stripe: not the SDK,
 * not the price list with the founders' prices, not the database (`lib/billing/stripe-isolation.test.ts` follows its
 * imports to the end and holds that). The plans on offer are worked out here from the tier table, and
 * `billing-copy.test.ts` holds them equal to the price list's own normal prices.
 */

import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";

/** How often a plan is paid for. */
export type PlanInterval = "month" | "year";

/** One plan a shaper can choose: a tier, how often it is paid for, and the name its price goes by at Stripe. */
export interface OfferedPlan {
  lookupKey: string;
  tier: PaidTierId;
  interval: PlanInterval;
  /** The price in US cents, from the tier table. */
  cents: number;
}

const PAID_TIERS: readonly PaidTierId[] = ["low", "high"];
const INTERVALS: readonly PlanInterval[] = ["month", "year"];

/** The name a plan's price goes by at Stripe: `low_month`, `high_year`. */
export function offeredLookupKey(tier: PaidTierId, interval: PlanInterval): string {
  return `${tier}_${interval}`;
}

/** The four plans on offer: each paid tier by the month and by the year, at the tier table's price. */
export const OFFERED_PLANS: readonly OfferedPlan[] = Object.freeze(
  PAID_TIERS.flatMap((tier) =>
    INTERVALS.map((interval) => Object.freeze({ lookupKey: offeredLookupKey(tier, interval), tier, interval, cents: TIER_PRICE_CENTS[tier][interval] })),
  ),
);

/** The plan on offer under a lookup key, or null for anything else: an unknown key, a founders' key, a value that is not text. */
export function offeredPlanOf(lookupKey: unknown): OfferedPlan | null {
  return OFFERED_PLANS.find((plan) => plan.lookupKey === lookupKey) ?? null;
}

/** How many days after the first payment a shaper can ask for all their money back. */
export const REFUND_DAYS = 14;

/** The agreement window's words for one plan. */
export interface AgreementWords {
  title: string;
  /** The terms, one sentence to a line, in the order they are read. */
  lines: readonly string[];
  /** Beside the box to tick. */
  tick: string;
  /** The button on to Stripe's page. */
  go: string;
  /** The button that closes the window. */
  cancel: string;
}

const EVERY: Record<PlanInterval, string> = { month: "every month", year: "every year" };
const A: Record<PlanInterval, string> = { month: "a month", year: "a year" };

/** The agreement window's words for the plan under a lookup key, or null when no such plan is on offer. */
export function agreementWords(lookupKey: unknown): AgreementWords | null {
  const plan = offeredPlanOf(lookupKey);
  if (plan === null) return null;
  const name = TIER_NAMES[plan.tier];
  return {
    title: `Start your ${name} plan`,
    lines: [
      `The ${name} plan is ${priceText(plan.cents)} ${A[plan.interval]}, plus tax where it applies.`,
      `It renews ${EVERY[plan.interval]} at that price until you cancel.`,
      "You can cancel any time in Your plan, and you keep your plan to the end of the time you have paid for.",
      `Ask within ${REFUND_DAYS} days of your first payment and you get a full refund, or more where the law gives you more.`,
      "Your plan starts straight away.",
    ],
    tick: "I agree, and I ask for my plan to start now.",
    go: "Continue to Payment",
    cancel: "Cancel",
  };
}

/**
 * The words a shaper agreed to for one plan, as one text: the title, each line and the tick box's label, a line each.
 * This is what is stored with their yes. Null when no such plan is on offer.
 */
export function agreementText(lookupKey: unknown): string | null {
  const words = agreementWords(lookupKey);
  return words === null ? null : [words.title, ...words.lines, words.tick].join("\n");
}

/**
 * A short mark worked out from a text: the same text always gives the same mark, and a text that differs by one letter
 * gives another. Two plain sums over the letters, written in hex. Not a secret and not for security: it only tells two
 * sets of words apart.
 */
export function wordsMark(text: string): string {
  let first = 0x811c9dc5;
  let second = 5381;
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at);
    first = Math.imul(first ^ code, 0x01000193) >>> 0;
    second = (Math.imul(second, 33) + code) >>> 0;
  }
  return first.toString(16).padStart(8, "0") + second.toString(16).padStart(8, "0");
}

/** The version of a set of agreement words: the mark of every plan's words, in the order the plans are listed. */
export function agreementVersionOf(texts: readonly string[]): string {
  return wordsMark(texts.join("\n\n"));
}

/**
 * The version of the words in this build. It is worked out from the words of all four plans, so it changes whenever a
 * word, a price or a tier's name does.
 */
export const AGREEMENT_WORDS_VERSION: string = agreementVersionOf(OFFERED_PLANS.map((plan) => agreementText(plan.lookupKey) ?? ""));

export const BILLING_COPY = Object.freeze({
  /** The note on the way back from paying, once the plan is there. */
  onPlan: (name: string): string => `You're on the ${name} plan.`,
  /** The same note while Stripe has not yet said the payment went through. */
  stillChecking: "We're still checking your payment. Your plan will show as soon as it's through.",
  /** The cross that puts the note away. */
  dismissNote: "Dismiss",

  /** Under a Choose button, or in the agreement window, when a plan can't be started. */
  refusals: {
    /** Payment is not switched on here yet. The pricing page's own sentence, typed once there. */
    notOpen: PRICING_COPY.notOpen,
    /** The session ended while the window was open. */
    signedOut: "You've been signed out. Sign in and choose your plan again.",
    /** They already pay for a plan, and it is in force. */
    havePlan: "You already have a plan, and it's unlocked.",
    /** They already have a plan, and it is waiting on a payment. */
    planWaiting: "Your plan is waiting on a payment. Update your card in Your plan.",
    /** The window's words were older than the server's. The window now shows the server's, with the box unticked. */
    wordsChanged: "These terms have changed since this page was opened. Read them again, then tick the box to go on.",
    /** The box was not ticked. */
    notAgreed: "Tick the box to go on.",
    /** Too many starts in an hour. */
    tooMany: "That's a lot of tries. Wait a while and try again.",
    /** Anything else that went wrong on the way to Stripe's page. */
    tryAgain: "That didn't go through. Try again in a moment.",
  },
});
