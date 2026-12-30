/**
 * The early user's words in the agreement window (Phase 30, D-11, D-15): what a shaper who had an account before launch
 * day reads and ticks before Stripe's page, when the plan they are starting is at the early user's price.
 *
 * The window is the same window every buyer gets (`lib/billing/billing-copy.ts`), with three things said differently:
 * the price is the early user's, with the usual one beside it; half price lasts as long as the plan keeps running; and,
 * only while the free month is still what the shaper is on, that paying starts the charge today and ends the free month
 * today. Every other sentence (that the plan renews, how to cancel, the refund, when it starts), the line that names
 * the Terms of Service by their date, the words beside the box and both buttons are the normal window's own, read from
 * it and never typed a second time, so a change made there is made here too. That is how these words carry the terms
 * line and the renewing sentence beside the box (D-17, D-18): the day the Terms are dated arrives with the prices.
 *
 * **These words are evidence, like the normal ones (D-15).** What is ticked is stored with the account: the words
 * themselves (`earlyAgreementText`), the price really charged, and the words' version. The version is worked out from
 * that very text (`earlyAgreementVersion`), so it is different for each plan, different with and without the free-month
 * sentence, and different from the normal window's. That makes the version the proof of which offer was shown: the
 * server only takes a yes whose version is the one it would show this account now, so a press can never be charged a
 * price it did not read (`lib/billing/checkout.ts`).
 *
 * The one date a first purchase's words carry is the day the Terms of Service are dated, a text read from their own
 * page and the same for everybody, so those words and their version are the same in every time zone.
 *
 * **Moving up (plan 30-04, D-10).** An early user whose lower plan is at half price moves up through the same window
 * every move up uses, with one line said differently (`earlyMoveUpWords`). Inside the 60 days the higher plan is at
 * half price too, and its price line says so with the usual price beside it. After them it is at its usual price, and
 * one sentence goes before the price to say on which day half price could last be started. Every other sentence is the
 * normal move's own, read from it. A move up's words name the plan's renewal day, as the normal ones do, and the late
 * move's name that last day, so these do differ by time zone; the server writes both days for where the shaper is.
 *
 * **No price is known here.** This file is loaded by the browser (the window draws from it), so it imports no price
 * list: each price arrives as a number. The server hands an early user's own page what the plans cost that one account
 * (`lib/early-user-server.ts`), and the server works the same words out again from its own figures before it stores a
 * yes. On a screen the shaper is an "early user", never a founder.
 *
 * Two rules on what the words may say, as in the normal window: nothing promises that a price never changes (D-16), and
 * nothing suggests a board is ever taken away.
 */

import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { isTermsDay } from "@/lib/legal/documents";
import { agreementTextOf, agreementWords, moveUpWords, offeredPlanOf, wordsMark, type AgreementWords, type PlanInterval } from "./billing-copy";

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
}

/** After a price: how often it is paid. The pricing page's own two words, typed once there. */
const A: Record<PlanInterval, string> = { month: PRICING_COPY.aMonth, year: PRICING_COPY.aYear };

/** After a price that is the early user's: how it stands beside the usual one. `usual` is already written out. */
const halfTheUsual = (usual: string): string => `That is the early user's price, half the usual ${usual}.`;

/** The sentences only an early user reads. Each is a function of what it is handed, or a plain sentence. */
export const EARLY_COPY = Object.freeze({
  /** The price line. `price` and `usual` are already written out; `period` is "a month" or "a year". */
  price: (name: string, price: string, period: string, usual: string): string =>
    `The ${name} plan is ${price} ${period} for you, plus tax where it applies. ${halfTheUsual(usual)}`,
  /** In a move up at half price, after the sentence that names the price. `usual` is already written out. */
  moveUpHalf: halfTheUsual,
  /**
   * In a move up after the 60 days, before the sentence that names the price. `name` is the plan moved up to; `day` is
   * the last whole day half price could be started, already written out in the shaper's own time zone.
   */
  moveUpLate: (name: string, day: string): string =>
    `Half price for the ${name} plan could be started until ${day}. That day has passed, so the ${name} plan is at its usual price.`,
  /** How long half price lasts. It promises nothing about what the usual price will be. */
  keepingIt: "You keep half price for as long as your plan keeps running. A plan that ends and is started again later may be at the usual price.",
  /** Only while the free month is in force (D-11). */
  chargedToday: "You are charged today, and your free month ends today.",
  /**
   * Said in the window, above its button, when the 60 days ended while the window stood open: the price is what
   * changed, and the shaper is told so plainly, never just that the terms changed. `day` is the last whole day half
   * price could be started, already written out in the shaper's own time zone. It is not one of the words agreed to:
   * the normal words take the early ones' place under it, unticked.
   */
  priceChanged: (day: string): string =>
    `Half price could be started until ${day}, and that day has passed. This plan is now at its usual price. Read the new price, then tick the box to go on.`,
});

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
 * In order: the title, the price, that it renews, that half price lasts while the plan runs, the charged-today line (the
 * free month only), then how to cancel, the refund and when it starts; under them the normal window's own terms line.
 */
export function earlyAgreementWords(input: EarlyAgreementInput): AgreementWords | null {
  const plan = offeredPlanOf(input.lookupKey);
  if (plan === null) return null;
  const normal = agreementWords(plan.lookupKey, input.termsDay);
  if (normal === null) return null;
  if (!isPrice(input.earlyCents) || !isPrice(input.usualCents) || input.earlyCents * 2 !== input.usualCents) return null;

  // The normal window's lines are its price, then that it renews, then the rest. The price is the one line replaced.
  const [, renewing, ...rest] = normal.lines;
  if (renewing === undefined) return null;
  return {
    title: normal.title,
    lines: [
      EARLY_COPY.price(TIER_NAMES[plan.tier], priceText(input.earlyCents), A[plan.interval], priceText(input.usualCents)),
      renewing,
      EARLY_COPY.keepingIt,
      ...(input.freeMonth === true ? [EARLY_COPY.chargedToday] : []),
      ...rest,
    ],
    terms: normal.terms,
    tick: normal.tick,
    go: normal.go,
    cancel: normal.cancel,
  };
}

/**
 * The words an early user agreed to for one plan, as one text: the title, each line, the terms line and the tick box's
 * label, a line each, put together as every window's are. This is what is stored with their yes. Null when the words
 * can't be said (see `earlyAgreementWords`).
 */
export function earlyAgreementText(input: EarlyAgreementInput): string | null {
  const words = earlyAgreementWords(input);
  return words === null ? null : agreementTextOf(words);
}

/**
 * The version of one set of early words: the mark of that very text, worked out as the normal words' version is. It
 * changes with a word, either price, the plan, the free-month sentence and the day the Terms are dated, so a yes can
 * only ever be given to the words the server would show that account at that moment. Null when the words can't be said.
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
 * - inside the 60 days (`halfPriceLastDay` null, and `cents` exactly half of `usualCents`): the normal move's price
 *   sentence with the half price in it and "for you" after it, then that it is the early user's price beside the usual
 *   one, then the rest of that sentence as it stood;
 * - after them (`halfPriceLastDay` a day, and `cents` exactly `usualCents`): the normal move's words whole, with one
 *   sentence before the price that says on which day half price could last be started.
 *
 * Every other line, the title, the terms line, the words beside the box and both buttons are the normal move's own
 * (`moveUpWords`), read from it. The price sentence is found in those words by the usual price it names, so `usualCents` must be the
 * price the normal move names for that period: with any other figure there is no such sentence and nothing is said.
 */
export function earlyMoveUpWords(input: EarlyMoveUpInput): AgreementWords | null {
  if (!isDayText(input.renewsOn) || !isPrice(input.cents) || !isPrice(input.usualCents) || !isTermsDay(input.termsDay)) return null;
  const period = A[input.interval];
  if (period === undefined) return null;

  const normal = moveUpWords(input.interval, input.renewsOn, input.termsDay);
  // The one sentence that names what the plan costs from the renewal day on: "... is <usual> <period>, plus tax ...".
  const usualSaid = `${priceText(input.usualCents)} ${period},`;
  const priceLines = normal.lines.filter((line) => line.includes(usualSaid));
  if (priceLines.length !== 1 || priceLines[0].split(usualSaid).length !== 2) return null;
  const at = normal.lines.indexOf(priceLines[0]);
  const before = normal.lines.slice(0, at);
  const after = normal.lines.slice(at + 1);
  const said = { title: normal.title, terms: normal.terms, tick: normal.tick, go: normal.go, cancel: normal.cancel };

  if (input.halfPriceLastDay !== null) {
    // After the 60 days: the usual price is the price, and the day half price ended is said first.
    if (!isDayText(input.halfPriceLastDay) || input.cents !== input.usualCents) return null;
    return { ...said, lines: [...before, EARLY_COPY.moveUpLate(TIER_NAMES.high, input.halfPriceLastDay), priceLines[0], ...after] };
  }

  // Inside the 60 days: the price line says "half", so it is only ever written when that is so.
  if (input.cents * 2 !== input.usualCents) return null;
  const forYou = `${priceText(input.cents)} ${period} for you,`;
  const withHalfPrice = priceLines[0].replace(usualSaid, forYou);
  // The sentence that names the price ends at the first full stop after it; what follows it stands as it stood.
  const sentenceEnd = withHalfPrice.indexOf(". ", withHalfPrice.indexOf(forYou) + forYou.length);
  if (sentenceEnd === -1) return null;
  const priceSentence = withHalfPrice.slice(0, sentenceEnd + 1);
  const rest = withHalfPrice.slice(sentenceEnd + 2);
  return { ...said, lines: [...before, `${priceSentence} ${EARLY_COPY.moveUpHalf(priceText(input.usualCents))} ${rest}`, ...after] };
}

/**
 * The words an early user agreed to for a move up, as one text: the title, each line, the terms line and the tick box's
 * label, a line each. This is what is stored with their yes. Null when the words can't be said (see `earlyMoveUpWords`).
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
