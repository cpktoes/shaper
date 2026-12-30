/**
 * The FAQ's twelve questions and answers (Phase 31, LEGAL-03, D-08, D-13), in the order of the founder's words page,
 * `31-WORDS.md` F1 to F12. `faq-copy.test.ts` holds each to its entry letter for letter: change the page first.
 *
 * Every plan's name, price and board number is the tier table's, and every count of days is the constant the app itself
 * keeps to, so a changed price or limit changes the answer. Your plan and its cancel button are named by their own
 * labels. The one number typed here is the 30 days' notice of a new price: it is a promise in the Terms, and no code
 * keeps a number for it.
 *
 * The page's heading, its top line and the links to it are in `faq-links.ts`, apart, because this file reads the billing
 * words and that one may not.
 *
 * No React, Next, browser API or network import in this file.
 */

import { BILLING_COPY, REFUND_DAYS } from "@/lib/billing/billing-copy";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { HALF_PRICE_DAYS } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS } from "@/lib/entitlements/reader";
import { LIMITS, TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId, type TierId } from "@/lib/entitlements/tier-table";
import { EARLY_USER_SENTENCE } from "@/lib/launch/launch-copy";
import { priceText } from "@/lib/pricing/price-text";

/** One question, and its answer as the paragraphs it is drawn in. */
export interface FaqEntry {
  question: string;
  answer: readonly string[];
}

/** Every name and number an answer can hold. */
export interface FaqFacts {
  names: Readonly<Record<TierId, string>>;
  cents: Readonly<Record<PaidTierId, Readonly<{ month: number; year: number }>>>;
  limits: Readonly<Record<TierId, Readonly<{ savedBoards: number; privateBoards: number }>>>;
  /** For how many days after the first payment a full refund is given. */
  refundDays: number;
  /** For how many days a plan is kept once a card has failed. */
  cardGraceDays: number;
  /** For how many days after plans start a plan can be started at half price. */
  halfPriceDays: number;
}

/** The app's own. */
export const FAQ_FACTS: FaqFacts = Object.freeze({
  names: TIER_NAMES,
  cents: TIER_PRICE_CENTS,
  limits: LIMITS,
  refundDays: REFUND_DAYS,
  cardGraceDays: CARD_GRACE_DAYS,
  halfPriceDays: HALF_PRICE_DAYS,
});

/** The twelve, in order. A test hands in other facts; the page hands in none. */
export function faqEntries({ names, cents, limits, refundDays, cardGraceDays, halfPriceDays }: FaqFacts = FAQ_FACTS): readonly FaqEntry[] {
  const { label: yourPlan, buttons } = BILLING_COPY.yourPlan;
  const price = (tier: PaidTierId) => `${priceText(cents[tier].month)} a month or ${priceText(cents[tier].year)} a year`;

  return [
    {
      question: "What does each plan include?",
      answer: [
        `The ${names.free} plan is free: every design screen, every GUIDE, the 3D view, every blank and fin model, the Overview Sheet and the order form. It saves up to ${limits.free.savedBoards} boards.`,
        `The ${names.low} plan adds full-size printing (the Full-Size Template, the Paper Saver and the full-size rail), tracing a template from a photo, and .brd files, both exporting one and opening one as a board. It saves up to ${limits.low.savedBoards} boards.`,
        `The ${names.high} plan adds STEP and 3D .dxf files, the One Long Sheet, and your logo on order forms, in the 3D bay and in the Shop. It saves up to ${limits.high.savedBoards} boards.`,
      ],
    },
    {
      question: "What does it cost?",
      answer: [
        `The ${names.low} plan is ${price("low")}. The ${names.high} plan is ${price("high")}. Prices are in US dollars, and tax is added at checkout where it applies. Your plan renews by itself until you cancel.`,
      ],
    },
    {
      question: "How do I cancel?",
      answer: [
        `Open ${yourPlan} from your account menu and press ${buttons.cancel}. That takes you to Stripe's page, where you confirm. You keep your plan to the end of the time you've paid for, and you aren't charged again.`,
      ],
    },
    {
      question: "What happens to my boards if my plan ends?",
      answer: [
        `You keep every one. They open and edit as before, and private boards stay private. If you have more than the ${names.free} plan's ${limits.free.savedBoards}, you can't save a new one until you're under the number.`,
      ],
    },
    {
      question: "Can I get my money back?",
      answer: [
        `Yes. Email ${CONTACT_ADDRESS} within ${refundDays} days of your first payment and you get a full refund, once for each shaper. If you moved up in those ${refundDays} days, you get both payments back. Your plan ends when you're refunded. Renewals aren't refunded. If the law where you live gives you other refund rights, you keep them.`,
      ],
    },
    {
      question: "Can I change plans?",
      answer: [
        `You can move up from the ${names.low} plan to the ${names.high} plan any time and pay only the difference for the rest of the time you've paid for. In your free month, you pay for the ${names.high} plan the day you move up, and nothing is charged for the ${names.low} plan. To move down, or to switch between monthly and yearly, cancel first, then choose again when your plan ends. If you're on half price, you can start again at half price in the first ${halfPriceDays} days after plans start. After that, letting your plan end gives up the half price.`,
      ],
    },
    {
      question: "What if my card fails?",
      answer: [
        `You keep your plan for ${cardGraceDays} days while Stripe tries again. Stripe emails you, and the app shows you the day to fix it by. After that your account goes to the ${names.free} plan, with every board kept.`,
      ],
    },
    {
      question: "What do early users get?",
      answer: [
        `${EARLY_USER_SENTENCE} You get the ${names.low} plan free for a month from the day plans start, with no card. Start a paid plan in the first ${halfPriceDays} days and you pay half the normal price, for as long as your plan never lapses. Buy the ${names.low} plan during your free month and nothing is charged before your free month ends, unless you buy in its last two hours. Cancel before that first payment and you're never charged. Buy the ${names.high} plan and you pay that day, and it opens right away. Moving up to the ${names.high} plan at half price has to happen in the same ${halfPriceDays} days. Your own days are on the pricing page.`,
      ],
    },
    {
      question: "Can prices or plans change?",
      answer: [
        "Yes. If you're paying, we email you at least 30 days before a new price starts, and it only starts when you renew. The same goes for anything taken off your plan. You can cancel before then.",
      ],
    },
    {
      question: "Which boards are private?",
      answer: [
        `On the ${names.free} and ${names.low} plans, new boards join the Community Board Shop. The ${names.low} plan lets you make up to ${limits.low.privateBoards} private. On the ${names.high} plan, new boards start private.`,
      ],
    },
    {
      question: "Why does my card statement say Link?",
      answer: [
        "Link is Stripe's service, and Stripe takes our payments. You'll also see \"Sold through Link\" at checkout and get your receipts from Link. We never get your card number.",
      ],
    },
    {
      question: "What if I delete my account?",
      answer: [
        `Your plan ends at once and you aren't charged again. Ask within ${refundDays} days of your first payment for a full refund. Your boards are deleted, so export any you want first.`,
      ],
    },
  ];
}
