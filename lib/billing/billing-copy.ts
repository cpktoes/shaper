/**
 * Every word a shaper reads about paying (Phase 29): the agreement window before Stripe's page, the note on the way
 * back, the lines shown when a plan can't be started, the Your plan page (plan 29-05) and the strip that says a card
 * has failed (plan 29-12). One file, so the founder marks up one page.
 *
 * A tier's name and a price are never typed here. The names and prices are `TIER_NAMES` and `TIER_PRICE_CENTS` in
 * `lib/entitlements/tier-table.ts`, and a price is written by `lib/pricing/price-text.ts`. These are only the words
 * around them.
 *
 * **The agreement window's words are evidence (D-01).** What a shaper ticks is stored with their account: the words
 * themselves (`agreementText`), which plan and price, when, and the words' version. So:
 *
 * - `agreementWordsVersion` is worked out from the words, every word of every plan's window. Change one letter, a
 *   price or a tier's name and the version changes with it; nobody has to remember to.
 * - The server refuses a yes given to an older version, so a page left open across a change of words can't agree to
 *   words it never showed.
 *
 * **Moving up has its own words (plan 29-06).** `moveUpWords` is what a shaper on the lower paid plan reads before
 * Stripe's page: that today they pay the difference and that Stripe's page shows the exact amount, the day and the
 * price the plan renews at, and the same renewal, cancel and refund words. They carry the plan's own renewal day, so
 * their version is worked out from that very text (`moveUpWordsVersion`) and the first purchase's version is not
 * touched by them.
 *
 * **Both windows say it in about half the words they had (Phase 30, D-23).** The founder, on seeing them: "i feel like
 * those are really long. Can we shorten to about 1/2 that?" What stays is what is charged, how often, that it renews
 * until cancelled, where to cancel, the refund and which Terms apply. What went is in the Terms of Service: the notice
 * of a change of price, keeping a cancelled plan to the end of the time paid for, a restarted plan's price and a move
 * up that does not go through. Each sentence that is left is built by a function with a name (`priceWords`,
 * `renewsWords`, `moveUpRenewalWords`), so the early user's words are put together from the same parts and never by
 * looking through a sentence for a price (`lib/billing/early-copy.ts`).
 *
 * **Both windows name the Terms of Service by their date (Phase 30, D-17).** One more line, for every buyer: "Our
 * Terms of Service, dated [day], apply." The day is the one on the Terms page's own Effective date line,
 * read from that page on the server (`lib/legal/read-document.ts`) and handed in here; it is typed nowhere else. The
 * line is part of the words that are stored with a yes and part of their version, so a yes always names the terms it
 * was given under, and changing the Terms' date changes every version, on purpose. It is held in three pieces
 * (`TermsLine`) so the window can draw its middle as a link to the Terms page without typing a word. With no day
 * there are no words, no version and nothing to agree to.
 *
 * **The words beside the box say that the plan renews (Phase 30, D-18),** in both windows.
 *
 * **Both windows say how to get a copy by email (Phase 30, D-25).** One fixed line, for every buyer, under the Terms
 * line and above the box: "Email [the support address] for a copy of this and our refund policy." It was drawn beside
 * who is selling until the founder took that off the windows (2026-12-30); this line he kept. It is now one of the
 * words a yes is stored with (`copyByEmail`, written into the stored text between the Terms line and the words beside
 * the box, where it is drawn), and so part of every version: a stored yes shows the buyer was told how to get a copy
 * of what they agreed to and of the refund policy. No window says who is selling, and
 * `lib/billing/no-seller-source.test.ts` holds that.
 *
 * Four rules on what the words may say. Nothing promises that a price will stay the same. Nothing suggests a board is
 * ever taken away, because none is (Phase 28). No sentence about a refund can be read as more money back than was paid
 * (the founder, 2026-12-29). And "plan" follows a plan's name.
 *
 * **Every sentence about a plan ending says every board is kept** (D-05, D-06): `KEPT_BOARDS_WORDS`, typed once, and
 * `KEPT_BOARDS_EITHER_WAY_WORDS` after the one sentence that gives a choice, a card that can still be fixed.
 *
 * **Your plan's sentences were cut the way the windows' were** (plan 30-10, the founder, 2026-12-29: "shorten the
 * pricing page and Your plan sentences too").
 *
 * **Where to change a card (29-SANDBOX.md, 2026-12-28).** A card is changed on the plan's own page at Stripe, under
 * Stripe's button "Change payment method", and saving a new card there also pays a missed bill. The app can only open
 * Stripe's front page, so the words beside Update Card say where to press, with Stripe's button spelled as Stripe
 * spells it (`stripeCardButton`). Whether paying a bill on its own page changes the card a plan uses is not known, so
 * no sentence about Pay Now says that it does.
 *
 * This file is loaded by the browser (the window draws from it), so it imports nothing that knows Stripe: not the SDK,
 * not the price list with the founders' prices, not the database (`lib/billing/stripe-isolation.test.ts` follows its
 * imports to the end and holds that). The plans on offer are worked out here from the tier table, and
 * `billing-copy.test.ts` holds them equal to the price list's own normal prices.
 */

import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "@/lib/entitlements/tier-table";
import { SIGN_UP_CONSENT, TERMS_ROUTE, isTermsDay } from "@/lib/legal/documents";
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

/**
 * The line that names the Terms of Service by their date, in the three pieces the window draws: what comes before the
 * link, the link's own words, and what comes after. Read end to end they are one sentence (`termsLineText`).
 */
export interface TermsLine {
  before: string;
  /** The words that are the link to the Terms page. */
  link: string;
  after: string;
}

/** The agreement window's words for one plan. */
export interface AgreementWords {
  title: string;
  /** The terms, one sentence to a line, in the order they are read. */
  lines: readonly string[];
  /** Under those lines: the Terms of Service, by their date. */
  terms: TermsLine;
  /** Under the Terms line and above the box: how to get a copy of these words and of the refund policy by email. */
  copyByEmail: string;
  /** Beside the box to tick. */
  tick: string;
  /** The button on to Stripe's page. */
  go: string;
  /** The button that closes the window. */
  cancel: string;
}

const EVERY: Record<PlanInterval, string> = { month: "every month", year: "every year" };
const A: Record<PlanInterval, string> = { month: "a month", year: "a year" };

/**
 * A price and how often it is paid, as every window says it: "[price] a month, plus tax where it applies." `cents` is
 * the price in US cents. The early user's words say their own price with this very sentence.
 */
export function priceWords(cents: number, interval: PlanInterval): string {
  return `${priceText(cents)} ${A[interval]}, plus tax where it applies.`;
}

/**
 * Words a first purchase and a move up both carry, typed once so they can never drift apart: that the plan renews
 * until it is cancelled and where to cancel it, and the refund.
 */
export function renewsWords(interval: PlanInterval): string {
  return `Renews ${EVERY[interval]} until you cancel. Cancel any time in Your plan.`;
}
const REFUND_WORDS = `Full refund within ${REFUND_DAYS} days of your first payment. Email ${CONTACT_ADDRESS}.`;

/**
 * How to get a copy of a window's words and of the refund policy: by email, at the support address the rest of the app
 * uses. Every window carries it, and it is stored with every yes (D-25).
 */
export const COPY_BY_EMAIL_WORDS = `Email ${CONTACT_ADDRESS} for a copy of this and our refund policy.`;

/** Where the terms line's link leads: the Terms of Service's own page. The window draws its link to here. */
export const TERMS_LINE_ROUTE: string = TERMS_ROUTE;

/**
 * The terms line for one day (D-17). `termsDay` is the day on the Terms page's Effective date line, as that page writes
 * it. The link's words are the Terms' own name, as the sign-up line already spells it.
 */
export function termsLineOf(termsDay: string): TermsLine {
  return { before: "Our ", link: SIGN_UP_CONSENT.terms, after: `, dated ${termsDay}, apply.` };
}

/** The terms line as the one sentence it reads as: what is stored with a yes. */
export function termsLineText(line: TermsLine): string {
  return `${line.before}${line.link}${line.after}`;
}

/** The buttons every agreement window has: on to Stripe's page, and the one that closes the window. */
const GO_WORDS = "Continue to Payment";
const CANCEL_BUTTON = "Cancel";

/** A paid plan's name as every window writes it, from the tier table. */
export const planNameOf = (tier: PaidTierId): string => TIER_NAMES[tier];

/** A first plan's title. */
const startTitle = (plan: OfferedPlan): string => `Start your ${planNameOf(plan.tier)} plan`;


/**
 * The words beside the box: that the plan renews, and when the shaper asks for it to start. `start` is the end of the
 * sentence, less its full stop. A first purchase starts now; an early user who buys in their free month asks for it to
 * start on the day that month ends (`lib/billing/early-copy.ts`, Phase 30, D-24).
 */
export const tickWords = (start: string): string => `I agree that my plan renews until I cancel, and I ask for it to start ${start}.`;

/** When a first purchase starts, as the words beside the box say it. */
export const START_NOW = "now";

/**
 * The agreement window's words for the plan under a lookup key, or null when they can't be said: no such plan is on
 * offer, or `termsDay` is not a day as the Terms page writes one. `termsDay` is the server's own read of that page
 * (`readTermsDay`), handed to the window by the root layout.
 *
 * Three lines, in this order: the price (`priceWords`), that it renews and where to cancel (`renewsWords`), and the
 * refund. The plan's name is in the title above them. Under them, the Terms line and how to get a copy by email.
 */
export function agreementWords(lookupKey: unknown, termsDay: string | null | undefined): AgreementWords | null {
  const plan = offeredPlanOf(lookupKey);
  if (plan === null || !isTermsDay(termsDay)) return null;
  return {
    title: startTitle(plan),
    lines: [priceWords(plan.cents, plan.interval), renewsWords(plan.interval), REFUND_WORDS],
    terms: termsLineOf(termsDay),
    copyByEmail: COPY_BY_EMAIL_WORDS,
    tick: tickWords(START_NOW),
    go: GO_WORDS,
    cancel: CANCEL_BUTTON,
  };
}

/**
 * What a first plan's window still says when its words can't be built because the Terms' day could not be read: the
 * plan's title and the button that closes the window. Nothing in it can be agreed to. Null when no such plan is on offer.
 */
export function agreementClosedWords(lookupKey: unknown): Pick<AgreementWords, "title" | "cancel"> | null {
  const plan = offeredPlanOf(lookupKey);
  return plan === null ? null : { title: startTitle(plan), cancel: CANCEL_BUTTON };
}

/**
 * One window's words as one text: the title, each line, the terms line, the line on getting a copy by email and the
 * tick box's label, a line each, in the order they are drawn. This is what is stored with a yes, for every window: a
 * first plan's, a move up's and an early user's.
 */
export function agreementTextOf(words: AgreementWords): string {
  return [words.title, ...words.lines, termsLineText(words.terms), words.copyByEmail, words.tick].join("\n");
}

/**
 * The words a shaper agreed to for one plan, as one text. This is what is stored with their yes. Null when the words
 * can't be said (see `agreementWords`).
 */
export function agreementText(lookupKey: unknown, termsDay: string | null | undefined): string | null {
  const words = agreementWords(lookupKey, termsDay);
  return words === null ? null : agreementTextOf(words);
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
 * The version of a first plan's words in this build, for the day the Terms are dated. It is worked out from the words
 * of all four plans, so it changes whenever a word, a price or a tier's name does, and whenever the Terms' date does:
 * a yes always names the terms it was given under (D-17). Null when `termsDay` is not a day, because then there are no
 * words to have a version.
 */
export function agreementWordsVersion(termsDay: string | null | undefined): string | null {
  if (!isTermsDay(termsDay)) return null;
  return agreementVersionOf(OFFERED_PLANS.map((plan) => agreementText(plan.lookupKey, termsDay) ?? ""));
}

/** The plan a move up reaches. */
const MOVE_TO = TIER_NAMES.high;

/** A move up's first line: what is paid today. No amount is in it, because Stripe works the difference out. */
const MOVE_UP_TODAY_WORDS = "You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.";

/**
 * A move up's second line: what the plan costs from its renewal day on, that it renews and where to cancel.
 * `renewsOn` is that day, already written out; `cents` is the price from that day, in US cents. The early user's
 * words say their own price with this very line.
 */
export function moveUpRenewalWords(interval: PlanInterval, renewsOn: string, cents: number): string {
  return `From ${renewsOn} it is ${priceWords(cents, interval)} ${renewsWords(interval)}`;
}

/**
 * The agreement window's words for moving up from the lower paid plan to the higher one (plan 29-06; D-01, D-04).
 * `interval` is the plan's own period, which a move up never changes. `renewsOn` is the day the plan renews, already
 * written out for where the shaper is. `termsDay` is the day the Terms of Service are dated, as their page writes it:
 * the server checks that it is one before it builds these (`lib/billing/move-up.ts`).
 *
 * No amount is in them. Stripe works out the difference and its own page shows it before the shaper confirms, so the
 * words say that and name only the price the plan renews at, from the tier table.
 *
 * Three lines, in this order: what is paid today, the renewal day with its price (`moveUpRenewalWords`), and the refund.
 */
export function moveUpWords(interval: PlanInterval, renewsOn: string, termsDay: string): AgreementWords {
  return {
    title: `Move up to the ${MOVE_TO} plan`,
    lines: [MOVE_UP_TODAY_WORDS, moveUpRenewalWords(interval, renewsOn, TIER_PRICE_CENTS.high[interval]), REFUND_WORDS],
    terms: termsLineOf(termsDay),
    copyByEmail: COPY_BY_EMAIL_WORDS,
    tick: `I agree that my ${MOVE_TO} plan renews until I cancel, and I ask for it to start now.`,
    go: GO_WORDS,
    cancel: CANCEL_BUTTON,
  };
}

/** The words a shaper agreed to for a move up, as one text: the title, each line, the terms line, the copy-by-email line and the tick box's label. */
export function moveUpText(interval: PlanInterval, renewsOn: string, termsDay: string): string {
  return agreementTextOf(moveUpWords(interval, renewsOn, termsDay));
}

/**
 * The version of one set of move-up words: the mark of that very text. It changes with a word, the price, a tier's name,
 * the period, the renewal day and the day the Terms are dated, so a yes can only ever be given to the words the server
 * would show at that moment.
 */
export function moveUpWordsVersion(interval: PlanInterval, renewsOn: string, termsDay: string): string {
  return wordsMark(moveUpText(interval, renewsOn, termsDay));
}

/** What every sentence about a plan ending says, less its full stop: nothing is ever taken away when a plan ends (Phase 28). */
const KEEP_EVERY_BOARD = "You keep every board";

/** The words every sentence about a plan ending carries. */
export const KEPT_BOARDS_WORDS = `${KEEP_EVERY_BOARD}.`;

/** The same words after a sentence that gives a choice: the card is fixed or it is not, and every board stays. */
export const KEPT_BOARDS_EITHER_WAY_WORDS = `${KEEP_EVERY_BOARD} either way.`;

/** Stripe's own words for its button that changes the card a plan uses, spelled as Stripe spells it. */
const STRIPE_CARD_BUTTON = "Change payment method";

/** Where to press on Stripe's page to change the card, after Update Card has opened it. Stripe has no link straight to it. */
const THEN_ON_STRIPES_PAGE = `open your plan, then press ${STRIPE_CARD_BUTTON}.`;

const FREE_PLAN = `${TIER_NAMES.free} plan`;

export const BILLING_COPY = Object.freeze({
  /** The note on the way back from paying, once the plan is there. */
  onPlan: (name: string): string => `You're on the ${name} plan.`,
  /**
   * The same note while Stripe has not yet said the plan is there. It names no payment: a plan bought in an early
   * user's free month has none to check yet (Phase 30, D-24).
   */
  stillChecking: "We're still checking with Stripe. Your plan will show as soon as it's through.",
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
    /**
     * Their only plan is one whose first payment was never finished (a declined card, a bank's check left half done),
     * and Stripe has not closed it yet (29-REVIEW WR-02). Nothing was charged and nothing is started.
     */
    unfinished: "Your last payment wasn't finished, so you weren't charged. Stripe is still closing it. Please try again in a few minutes.",
    /** The window's words were older than the server's. The window now shows the server's, with the box unticked. */
    wordsChanged: "These terms have changed since this page was opened. Read them again, then tick the box to go on.",
    /** The box was not ticked. */
    notAgreed: "Tick the box to go on.",
    /** Too many starts in an hour. */
    tooMany: "That's a lot of tries. Wait a while and try again.",
    /**
     * An early user buying by the month in their free month, on one of the few days of the year when Stripe would
     * refuse the date of the first payment (Phase 30, plan 30-11; D-24). Nothing was agreed to or charged. A few hours
     * later the same plan can be started, and by the year it can be started at once.
     */
    notYet: "By the month can't be started right now. Try again in a few hours, or choose by the year.",
    /** Anything else that went wrong on the way to Stripe's page. */
    tryAgain: "That didn't go through. Try again in a moment.",
  },

  /** Moving up from the lower paid plan to the higher one (plan 29-06), on the Your plan page. */
  moveUp: {
    /** The button, in title case as the pricing page's own is. */
    button: (name: string): string => `Move Up to ${name} Plan`,
    /** Above the button: what moving up costs, with no figure. */
    how: (name: string): string => `Move up to the ${name} plan any time. You pay only the difference.`,
  },

  /**
   * The Your plan page (plan 29-05): in the account window beside Your data, and in the app's own window from the
   * pricing page. A day is handed in already written out (`planViewDayText` in `plan-view.ts`).
   */
  yourPlan: {
    /** The page's name: the account window's menu row, and the heading. */
    label: "Your plan",
    /** While the plan is being read. */
    checking: "Checking your plan.",
    /** A plan's name as the page's first line. */
    planName: (name: string): string => `${name} plan`,
    /** The price, as the agreement window says it. */
    price: {
      month: (price: string): string => `${price} ${A.month}, plus tax where it applies.`,
      year: (price: string): string => `${price} ${A.year}, plus tax where it applies.`,
    },
    /** A plan that renews. */
    renews: (day: string): string => `Renews on ${day}.`,
    /** A plan that was cancelled and is still in force. `day` is its last day. */
    ending: (day: string): string => `Your plan is cancelled. Its last day is ${day}, then you're on the ${FREE_PLAN}. ${KEPT_BOARDS_WORDS}`,
    /** Under an ending plan: Stripe's own page holds the button that takes it back, Reactivate plan (29-SANDBOX.md, 2026-12-28). */
    keepIt: "Changed your mind? Press Billing History, then reactivate your plan on Stripe's page.",
    /** A plan whose card failed, inside the days it is kept for. `day` is the last day to fix it. */
    cardFailed: (name: string, day: string): string =>
      `Your last payment didn't go through. Fix it by ${day} to keep your ${name} plan. ${KEPT_BOARDS_EITHER_WAY_WORDS}`,
    /** A plan whose card was not fixed in time, which Stripe is still trying to charge. */
    stopped: (name: string): string =>
      `Your ${name} plan has stopped because the payment didn't go through. Pay what you owe to get it back. ${KEPT_BOARDS_WORDS}`,
    /** A plan that has ended. The name is null where the record never held one. */
    ended: (name: string | null): string => `Your ${name === null ? "plan" : `${name} plan`} has ended. You're on the ${FREE_PLAN}. ${KEPT_BOARDS_WORDS}`,
    /** No paid plan. */
    free: `You're on the ${FREE_PLAN}, which is free.`,
    /** A tier given by Shaper Assistant, with no plan paid for. */
    granted: (name: string): string => `Your ${name} plan is a gift from Shaper Assistant. Nothing to pay.`,
    /** Under a granted plan that has an end. `day` is its last day. */
    grantedUntil: (day: string): string => `Its last day is ${day}.`,
    /** The plan could not be read just now. */
    unreadable: "We couldn't check your plan just now. Try again in a moment.",
    /** Payment is not switched on here. The pricing page's own sentence, typed once there. */
    notOpen: PRICING_COPY.notOpen,
    /** Nobody is signed in. */
    signIn: "Sign in to see your plan.",

    /** Stripe's own words for its button, for anything that needs them apart from the sentences below. */
    stripeCardButton: STRIPE_CARD_BUTTON,
    /** Beside Update Card on a plan that is paid up: where to press on Stripe's page. */
    cardHow: `To change your card, press Update Card, ${THEN_ON_STRIPES_PAGE}`,
    /** Beside Update Card on a plan with a payment owed: the same, and that a new card there pays it. */
    cardHowOwed: `To fix it, press Update Card, ${THEN_ON_STRIPES_PAGE} That also pays what you owe.`,
    /** Beside Pay Now. It says what the button opens, and that the other button is the one that changes the card. */
    payHow: "Pay Now opens the unpaid bill. Update Card changes your card.",

    /** The buttons, in title case. */
    buttons: {
      card: "Update Card",
      pay: "Pay Now",
      bills: "Billing History",
      cancel: "Cancel Plan",
      seePlans: "See Plans",
    },
    /** The pricing page's line, for a shaper on a paid plan, that opens this page in the app's own window. */
    manage: "Manage Your Plan",
    /** That window's own close button. */
    close: "Close",

    /** Under the buttons, when a press went nowhere. */
    refusals: {
      /** Stripe's page could not be opened. */
      tryAgain: "Stripe's page didn't open. Try again in a moment.",
      /** The account has no customer at Stripe, or no plan to cancel. The stored copy may be a moment behind. */
      noPlan: "We couldn't find a plan on your account. Try again in a moment.",
      notOpen: PRICING_COPY.notOpen,
      /** The session ended while the page was open. */
      signedOut: "You've been signed out. Sign in and open Your plan again.",
    },
  },

  /**
   * The thin strip that says a card has failed (plan 29-12, D-06). `day` is the last day to fix it, already written
   * out. One short line: the Your plan page says the rest.
   */
  cardFailedStrip: {
    sentence: (name: string, day: string): string => `Your card didn't go through. Fix it by ${day} to keep your ${name} plan.`,
    /** The strip's button, which opens Your plan: that page says what to press on Stripe's, before the press. */
    fix: "Fix Card",
    /** The cross that puts the strip away. */
    dismiss: "Dismiss",
  },
});
