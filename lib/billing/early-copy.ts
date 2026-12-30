/**
 * The early user's words in the agreement window (Phase 30, D-11, D-15): what a shaper who had an account before launch
 * day reads and ticks before Stripe's page, when the plan they are starting is at the early user's price.
 *
 * The window is the same window every buyer gets (`lib/billing/billing-copy.ts`), with two things said differently:
 * the price is the early user's, with the usual one beside it and that half price lasts as long as the plan keeps
 * running; and when the first payment is. Every other sentence (that the plan renews, where to cancel, the refund),
 * the line that names the Terms of Service by their date, the line on getting a copy by email (D-25) and both buttons
 * are the normal window's own, read from it and never typed a second time, so a change made there is made here too. That is how these words carry the terms line and
 * the renewing sentence beside the box (D-17, D-18): the day the Terms are dated arrives with the prices.
 *
 * **The GOOD plan bought in the free month is first paid for the day the free month ends (plan 30-11, D-24).** While
 * that day is far enough ahead for Stripe to be told it (`firstPaymentLaterAt` in `lib/billing/first-payment.ts`,
 * which the window and the server each ask with their own clock), the window for the plan the free month already gives
 * says that nothing is paid today and names the day. Nothing changes for the shaper until that day: the window says
 * the plan starts then, and the words beside the box ask for it to start on that day, not now. The day arrives already
 * written out for where the shaper is (`firstPaymentDay`), and only that plan's words can name one.
 *
 * **The EPIC plan is paid for the day it is bought (Phase 32, plan 32-10; 32-CONTEXT D-14).** In the free month,
 * while its end is that same lead away, the window for the plan above the free month's own says they pay today and
 * the plan opens right away (`paysToday`), and the words beside the box are the normal window's own, asking for it to
 * start now. No words here say that plan opens with nothing paid, and none can be built that name a first payment's
 * day for it.
 *
 * In the free month's last two hours neither is handed in, and the window says what it always said, for either plan:
 * they pay today, and the free month ends today. Without the free month, none of it is said.
 *
 * **The top plan in place of the lower one (plan 30-12).** A shaper who bought the lower plan in the free month and
 * has not been charged for it may buy the top plan before that first payment. Their window says one sentence more,
 * straight after the line that they pay today and the top plan opens right away: that it takes the lower plan's
 * place, and that nothing was charged for that plan (`replacesLowerPlan`). It can be said only of the top plan and
 * only with that pay-today line; asked of anything else, no words are built and nothing is sold. The sentence is in the stored text and in the
 * version, so the server knows from a yes whether it was shown.
 *
 * **Built from the normal window's parts, by name (D-23).** The early price is said with the normal window's own price
 * sentence (`priceWords`, `moveUpRenewalWords`), handed the early user's figure. The normal line it stands in for is
 * checked to be the very line that names the usual price before anything is built, so no sentence is ever looked
 * through for a price, and words that can't be built that way are not said and sell nothing.
 *
 * **These words are evidence, like the normal ones (D-15).** What is ticked is stored with the account: the words
 * themselves (`earlyAgreementText`), the price really charged, and the words' version. The version is worked out from
 * that very text (`earlyAgreementVersion`), so it is different for each plan, different with and without the free-month
 * sentence, different for each day a first payment is named for, and different from the normal window's. That makes
 * the version the proof of which offer was shown: the server only takes a yes whose version is the one it would show
 * this account now, so a press can never be charged a price, or on a day, it did not read (`lib/billing/checkout.ts`).
 *
 * The day the Terms of Service are dated is a text read from their own page and the same for everybody. The day of a
 * first payment is a calendar day where the shaper is, so the words that name one differ by time zone: the window
 * writes it for the browser's zone, and the server writes it again for the zone the browser named before it takes a
 * yes.
 *
 * **Moving up (plan 30-04, D-10).** An early user whose lower plan is at half price moves up through the same window
 * every move up uses, with one line more (`earlyMoveUpWords`). Inside the 60 days the higher plan is at half price too:
 * the renewal line names the half price, and the line after it says so with the usual price beside it. After them it
 * is at its usual price, and one line goes before the renewal line to say which day was the last for half price. Every
 * other sentence is the normal move's own, read from it. A move up's words name the plan's renewal day, as the normal
 * ones do, and the late move's name that last day, so these do differ by time zone; the server writes both days for
 * where the shaper is.
 *
 * **No price is known here.** This file is loaded by the browser (the window draws from it), so it imports no price
 * list: each price arrives as a number. The server hands an early user's own page what the plans cost that one account
 * (`lib/early-user-server.ts`), and the server works the same words out again from its own figures before it stores a
 * yes. On a screen the shaper is an "early user", never a founder.
 *
 * Two rules on what the words may say, as in the normal window: nothing promises that a price never changes (D-16), and
 * nothing suggests a board is ever taken away. What happens to the price of a plan that ends and is started again is
 * in the Terms of Service, not here (D-23).
 */

import { FREE_MONTH_TIER } from "@/lib/entitlements/founding";
import { priceText } from "@/lib/pricing/price-text";
import { isTermsDay } from "@/lib/legal/documents";
import {
  START_NOW,
  agreementTextOf,
  agreementWords,
  moveUpRenewalWords,
  moveUpWords,
  offeredPlanOf,
  planNameOf,
  priceWords,
  tickWords,
  wordsMark,
  type AgreementWords,
  type OfferedPlan,
  type PlanInterval,
} from "./billing-copy";

/** What the early user's words for one plan are made from. One object, so a later line needs no new parameter. */
export interface EarlyAgreementInput {
  /** Which plan: the name its normal price goes by, one of the four a browser may send. Never a founders' key. */
  lookupKey: unknown;
  /** What the plan costs this early user each period, in US cents. */
  earlyCents: number;
  /** What the plan usually costs each period, in US cents. */
  usualCents: number;
  /** True only while the free month is what the shaper is on. Anything but exactly true leaves the sentence out. */
  freeMonth: boolean;
  /** The day the Terms of Service are dated, as their own page writes it. Not a day, and nothing can be said. */
  termsDay: string | null | undefined;
  /**
   * For a plan bought in the free month whose first payment waits for the month's end (D-24): that day, already written
   * out for where the shaper is. Left out or null, the plan is charged at the purchase and nothing here changes. Given
   * and not a day that can be written, nothing can be said.
   */
  firstPaymentDay?: string | null;
  /**
   * True for the plan above the one the free month gives, bought while the free month's end is still at least the lead
   * away (plan 32-10, D-14): it is paid for today and opens right away, and the words say so. Only exactly true says
   * so, and only of that plan with no first payment's day: anything else builds no words.
   */
  paysToday?: boolean;
  /**
   * True when this plan takes the place of the lower plan, bought in the free month and not yet charged (plan 30-12).
   * Only exactly true says so, and only of the top plan with the pay-today line: anything else builds no words.
   */
  replacesLowerPlan?: boolean;
}

/** The last whole day half price could be started. `day` is already written out in the shaper's own time zone. */
const halfPriceEnded = (day: string): string => `The last day for half price was ${day}.`;

/** The sentences only an early user reads. Each is a function of what it is handed, or a plain sentence. */
export const EARLY_COPY = Object.freeze({
  /**
   * After a price that is the early user's: how it stands beside the usual one, and how long it lasts. `usual` is
   * already written out. It promises nothing about what the usual price will be.
   */
  halfTheUsual: (usual: string): string => `Half the usual ${usual}, for as long as your plan keeps running.`,
  /**
   * Only while the free month is in force, and only when its end is too near for the first payment to wait for it: the
   * free month's last two hours (D-11, D-24).
   */
  chargedToday: "You pay today, and your free month ends today.",
  /**
   * In the free month, in the pay-today line's place, when the first payment waits for the month's end (D-24), for the
   * plan the free month already gives. `day` is the day the free month ends, already written out in the shaper's own
   * time zone.
   */
  payNothingToday: (day: string): string => `You pay nothing today. Your plan starts ${day}, when your free month ends.`,
  /**
   * In the free month, in that line's place, for the plan above the one the free month gives (plan 32-10, D-14): it is
   * paid for the day it is bought, and opens when that payment goes through. `name` is the plan's, from the tier table.
   */
  payTodayOpens: (name: string): string => `You pay today, and the ${name} plan opens right away.`,
  /**
   * Straight after that line, for a shaper whose lower plan was bought in the free month and not yet charged (plan
   * 30-12): the plan being bought takes its place. `lower` is the lower plan's name, from the tier table.
   */
  takesPlaceOf: (lower: string): string => `This takes the place of your ${lower} plan. Nothing was charged for it.`,
  /**
   * Beside the box, for the plan the free month already gives: the normal window's own sentence, asking for the plan
   * to start on that day. The plan above it is asked to start now, in the normal window's own words.
   */
  startOnDay: (day: string): string => tickWords(`on ${day}`),
  /** In a move up after the 60 days, before the line that names the price: why it is the usual one. */
  halfPriceEnded,
  /**
   * Said in the window, above its button, when the 60 days ended while the window stood open: the price is what
   * changed, and the shaper is told so plainly, never just that the terms changed. `day` is the last whole day half
   * price could be started, already written out in the shaper's own time zone. It is not one of the words agreed to:
   * the normal words take the early ones' place under it, unticked.
   */
  priceChanged: (day: string): string => `${halfPriceEnded(day)} Read the new price, then tick the box to go on.`,
});

/**
 * True when a plan bought now, in the free month, is paid for today and opens right away (plan 32-10, D-14): the plan
 * above the one the free month gives, while the free month's end is still at least the lead away (`monthEndAhead`,
 * `freeMonthEndAhead` in `first-payment.ts`). The server asks it with its own clock and record, and the window with
 * its own clock and what the page was handed.
 */
export function paysTodayOf(tier: OfferedPlan["tier"], monthEndAhead: boolean): boolean {
  return monthEndAhead === true && tier !== FREE_MONTH_TIER;
}

/**
 * True when a plan bought now takes the place of a lower plan that was bought in the free month and not yet charged
 * (plan 30-12): the press is for the plan above the one the free month gives, the free month's end is still at least
 * the lead away (inside it the lower plan's own payment is minutes off, and nothing is bought in its place), and the
 * first payment this shaper already has ahead is for the lower plan. The server asks it of its own record and the
 * window of what the page was handed, so the two can only differ where the page is out of date, and then the server's
 * words come back unticked.
 */
export function replacesLowerPlanOf(tier: OfferedPlan["tier"], monthEndAhead: boolean, heldFirstPaymentTier: unknown): boolean {
  return paysTodayOf(tier, monthEndAhead) && heldFirstPaymentTier === FREE_MONTH_TIER;
}

/** A price in cents that can be written: a whole number of cents above nothing. */
function isPrice(cents: unknown): cents is number {
  return typeof cents === "number" && Number.isInteger(cents) && cents > 0;
}

/**
 * The agreement window's words for an early user starting one plan, in the shape the normal window's are, or null when
 * they can't be said truthfully: no such plan is on offer, the Terms' day is not a day, a price is not a whole number
 * of cents, or the early price is not exactly half the usual one (the price line says "half", so it is only ever
 * written when that is so).
 *
 * In order: the title, the early price with the usual one beside it, when the first payment is (for the plan the free
 * month gives, that nothing is paid today, with the day; for the plan above it, that they pay today and it opens right
 * away, and then that it takes the lower plan's place where it does; the charged-today line in the free month's last
 * two hours; nothing without the free month), then that it renews and where to cancel, and the refund; under them the
 * normal window's own terms line. The words beside the box are the normal window's own, except that the plan the free
 * month already gives, when its first payment waits, is asked to start on that day.
 */
export function earlyAgreementWords(input: EarlyAgreementInput): AgreementWords | null {
  const plan = offeredPlanOf(input.lookupKey);
  if (plan === null) return null;
  const normal = agreementWords(plan.lookupKey, input.termsDay);
  if (normal === null) return null;
  if (!isPrice(input.earlyCents) || !isPrice(input.usualCents) || input.earlyCents * 2 !== input.usualCents) return null;
  // A first payment that waits is named by its day. A day that can't be written, and nothing is said.
  const later = input.firstPaymentDay ?? null;
  if (later !== null && !isDayText(later)) return null;

  // The normal window's first line is its price and nothing else. It is the one line replaced, and only when it is
  // that very sentence; every line after it is carried over as it stands.
  const [usualPrice, ...rest] = normal.lines;
  if (usualPrice !== priceWords(plan.cents, plan.interval) || rest.length === 0) return null;
  // Only the plan the free month already gives waits for a first payment, and starts when it is taken (D-14). A
  // day handed in for any other plan, and nothing is said.
  const startsLater = later !== null;
  if (startsLater && plan.tier !== FREE_MONTH_TIER) return null;
  // The plan above it is paid for today and opens right away. Said only of that plan, and never beside a day.
  const paysToday = input.paysToday === true;
  if (paysToday && (startsLater || plan.tier === FREE_MONTH_TIER)) return null;
  // Taking the lower plan's place is said only straight after that line.
  const replaces = input.replacesLowerPlan === true;
  if (replaces && !paysToday) return null;
  // The words beside the box are replaced only when they are the normal window's own sentence that the plan starts now.
  if (startsLater && normal.tick !== tickWords(START_NOW)) return null;
  const whenPaid = startsLater
    ? [EARLY_COPY.payNothingToday(later)]
    : paysToday
      ? [EARLY_COPY.payTodayOpens(planNameOf(plan.tier)), ...(replaces ? [EARLY_COPY.takesPlaceOf(planNameOf(FREE_MONTH_TIER))] : [])]
      : input.freeMonth === true
        ? [EARLY_COPY.chargedToday]
        : [];
  return {
    title: normal.title,
    lines: [`${priceWords(input.earlyCents, plan.interval)} ${EARLY_COPY.halfTheUsual(priceText(input.usualCents))}`, ...whenPaid, ...rest],
    terms: normal.terms,
    copyByEmail: normal.copyByEmail,
    tick: startsLater ? EARLY_COPY.startOnDay(later) : normal.tick,
    go: normal.go,
    cancel: normal.cancel,
  };
}

/**
 * The words an early user agreed to for one plan, as one text: the title, each line, the terms line, the copy-by-email
 * line and the tick box's label, a line each, put together as every window's are. This is what is stored with their yes. Null when the words
 * can't be said (see `earlyAgreementWords`).
 */
export function earlyAgreementText(input: EarlyAgreementInput): string | null {
  const words = earlyAgreementWords(input);
  return words === null ? null : agreementTextOf(words);
}

/**
 * The version of one set of early words: the mark of that very text, worked out as the normal words' version is. It
 * changes with a word, either price, the plan, the free-month sentence, the day of a first payment that waits and the
 * day the Terms are dated, so a yes can only ever be given to the words the server would show that account at that
 * moment. Null when the words can't be said.
 */
export function earlyAgreementVersion(input: EarlyAgreementInput): string | null {
  const text = earlyAgreementText(input);
  return text === null ? null : wordsMark(text);
}

/** What an early user's words for a move up are made from. One object, so a later line needs no new parameter. */
export interface EarlyMoveUpInput {
  /** The plan's own period, which a move up never changes. */
  interval: PlanInterval;
  /** The day the plan renews, already written out for where the shaper is. */
  renewsOn: string;
  /** What the higher plan costs this early user each period from that day, in US cents. */
  cents: number;
  /** What the higher plan usually costs each period, in US cents. */
  usualCents: number;
  /**
   * Null for a move inside the 60 days, at half price. For a move after them, at the usual price: the last whole day
   * half price could be started, already written out in the shaper's own time zone.
   */
  halfPriceLastDay: string | null;
  /** The day the Terms of Service are dated, as their own page writes it. Not a day, and nothing can be said. */
  termsDay: string | null | undefined;
}

/** A day that can be written into a sentence: some text, not only spaces. */
function isDayText(day: unknown): day is string {
  return typeof day === "string" && day.trim() !== "";
}

/**
 * The move-up window's words for an early user whose lower plan is at half price, in the shape every move up's are, or
 * null when they can't be said truthfully. Two moves can be said, and nothing else:
 *
 * - inside the 60 days (`halfPriceLastDay` null, and `cents` exactly half of `usualCents`): the normal move's renewal
 *   line with the half price in it, then a line that says it is half the usual price and how long it lasts;
 * - after them (`halfPriceLastDay` a day, and `cents` exactly `usualCents`): the normal move's words whole, with one
 *   line before the renewal line that says which day was the last for half price.
 *
 * Every other line, the title, the terms line, the copy-by-email line, the words beside the box and both buttons are the normal move's own
 * (`moveUpWords`), read from it. The normal move's second line must be the renewal line for `usualCents`, word for
 * word, so `usualCents` must be the price the normal move names for that period: with any other figure nothing is said.
 */
export function earlyMoveUpWords(input: EarlyMoveUpInput): AgreementWords | null {
  if (!isDayText(input.renewsOn) || !isPrice(input.cents) || !isPrice(input.usualCents) || !isTermsDay(input.termsDay)) return null;
  if (input.interval !== "month" && input.interval !== "year") return null;

  const normal = moveUpWords(input.interval, input.renewsOn, input.termsDay);
  // The normal move's lines are what is paid today, then the renewal day with its price, then the rest.
  const [today, usualRenewal, ...rest] = normal.lines;
  if (today === undefined || usualRenewal !== moveUpRenewalWords(input.interval, input.renewsOn, input.usualCents) || rest.length === 0) return null;
  const said = { title: normal.title, terms: normal.terms, copyByEmail: normal.copyByEmail, tick: normal.tick, go: normal.go, cancel: normal.cancel };

  if (input.halfPriceLastDay !== null) {
    // After the 60 days: the usual price is the price, and the day half price ended is said first.
    if (!isDayText(input.halfPriceLastDay) || input.cents !== input.usualCents) return null;
    return { ...said, lines: [today, EARLY_COPY.halfPriceEnded(input.halfPriceLastDay), usualRenewal, ...rest] };
  }

  // Inside the 60 days: the line after the price says "half", so it is only ever written when that is so.
  if (input.cents * 2 !== input.usualCents) return null;
  return {
    ...said,
    lines: [today, moveUpRenewalWords(input.interval, input.renewsOn, input.cents), EARLY_COPY.halfTheUsual(priceText(input.usualCents)), ...rest],
  };
}

/**
 * The words an early user agreed to for a move up, as one text: the title, each line, the terms line, the
 * copy-by-email line and the tick box's label, a line each. This is what is stored with their yes. Null when the words can't be said (see `earlyMoveUpWords`).
 */
export function earlyMoveUpText(input: EarlyMoveUpInput): string | null {
  const words = earlyMoveUpWords(input);
  return words === null ? null : agreementTextOf(words);
}

/**
 * The version of one set of an early user's move-up words: the mark of that very text, worked out as the normal move's
 * version is. It changes with a word, either price, the period, the renewal day, the day half price ended and the day
 * the Terms are dated, so a yes can only ever be given to the words the server would show that account at that moment.
 * Null when the words can't be said.
 */
export function earlyMoveUpVersion(input: EarlyMoveUpInput): string | null {
  const text = earlyMoveUpText(input);
  return text === null ? null : wordsMark(text);
}
