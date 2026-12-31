/**
 * The founder's note for a plan change (Phase 29, plan 29-04, D-09). When a shaper starts a paid plan, moves up,
 * cancels, is refunded in full, has a charge disputed, or is found holding two plans at once, this file builds one
 * short plain-text email to support@shaperassistant.com and sends it through the Contact form's own Resend call
 * (`sendWithResend`), exactly as the sign-up note does (`sign-up-notice.ts`).
 *
 * **It goes to support@ and nobody else.** No email is ever addressed to a shaper: Stripe sends the receipts and the
 * failed-card emails, and the app sends the buyer nothing (D-08, D-10). The shaper's address appears only as the
 * address a reply would go to, so the founder can answer the note and reach them.
 *
 * **A note never holds up or fails a plan change.** `notifyFounderOfPlanChange` answers "sent", "skipped" or
 * "failed" and never throws. `planNotifier` is what a sync is handed: it comes back at once, hands the lookup and the
 * send on to run after the request is answered, and nothing it does can throw into the sync.
 *
 * **Where there is no mail key nothing is sent**, the same rule and the same key as the sign-up note: only the live
 * site holds Resend's key. On a computer, in a preview and under the browser suite a plan change sends no email.
 *
 * **A refund's or a dispute's note says what really became of the plan** (29-REVIEW CR-01): ended by this message,
 * already ended before it, or not found at all, in which case NO PLAN WAS ENDED and the note sends the founder to
 * Stripe to cancel whatever is still running.
 *
 * What a note carries: the kind of change, the plan's name and how often it is paid, the shaper's name and email
 * where they could be looked up, Stripe's own customer id (it is what the founder searches Stripe's dashboard by),
 * and when, in Pacific time. Never the account's own id here, a card or a key. This file logs nothing itself; the one
 * line a failed send writes is `sendWithResend`'s, with a status and Resend's error name only.
 *
 * **Since Phase 30 a note says what the plan really charges** (plan 30-03, D-15; this sentence used to say a note
 * never carries an amount). An early user's plan is charged half the normal price, so a note that named only the plan
 * would leave the founder reading the normal price into it. A change that carries a price gains one line under the
 * plan, "Price:" with the figure and how often, and "(the early user's price)" after it when it is below the tier
 * table's. It is the price on the plan, never what one charge came to and never anything about a card. A change that
 * carries no price gets no line, and its note is word for word what it was.
 *
 * **One more kind, also Phase 30** (T-30-22): a plan found at the early user's price on an account that is not an
 * early user's. Half price is sold by the server alone and only to an early user, so this should never happen; the
 * note is there in case a price is ever changed somewhere the app does not see. It says nothing was changed and sends
 * the founder to look at the plan in Stripe.
 *
 * **The lower plan bought in the free month (plan 30-12, D-24)** is charged nothing until the free month ends, so three
 * notes say so. (The top plan is paid for the day it is bought, plan 32-10, so its notes never carry such a moment.)
 * A new plan and a move up whose first payment is still ahead gain one line under the price: "First payment:"
 * with the moment, written as every time in a note is, and that nothing is charged until then. A cancellation that
 * came before that payment gains one line under the day it ends: that nothing was charged. And there is an eighth
 * kind, for a first payment that does not go through: the shaper keeps the plan while Stripe tries again, for as many
 * days as any failed card does (`CARD_GRACE_DAYS` in the reader; a test holds the sentence to it). The two lines are
 * fixed words and a time; nothing a shaper typed is in them.
 *
 * **Two plans because the lower plan could not be ended (30-REVIEW CR-01).** An early user who buys the top plan in
 * the free month has the lower plan ended by the read of Stripe. When it could not be ended, the two-plans change
 * carries the moment the lower plan will be charged, and the note's subject and first line say so in place of the
 * usual ones: that the top plan was paid for, that the lower plan could not be ended, the day it will be charged, and
 * to end it in Stripe before then.
 * Every line under the first is the two-plans note's own, so it carries nothing more about the customer.
 *
 * **A payment from a customer no account here holds (Phase 32, plan 32-02; 29-REVIEW IN-06)** is the ninth kind. The
 * plan, the name and the email are not known, so the note carries Stripe's customer id and says to look there.
 *
 * A plan's name is read from the tier table, never typed here (`lib/entitlements/names-source.test.ts`), and so is the
 * normal price a plan's own is held against. The figure is written by `priceText`, like every price on the site.
 *
 * No React, Next or Clerk import: lib/contact/ may not import @clerk/ (boundary (d) in delivery.test.ts). The lookup
 * of who a customer is, and Next's `after`, are handed in by `lib/billing/server-deps.ts`.
 */

import type { PlanChange, PlanChangeKind } from "@/lib/billing/plan-change";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { resolveContactDelivery, sendWithResend, type ContactDelivery } from "./delivery";
import { CONTACT_EMAIL_PATTERN, CONTACT_LIMITS, CONTACT_RECIPIENT, CONTACT_SENDER, oneLine, type ResendSendBody } from "./message";
import { formatSignUpTime } from "./sign-up-notice";

export type PlanNoticeOutcome = "sent" | "skipped" | "failed";

/** Who a note is about, as far as it is known. Each is null when it could not be found. */
export interface PlanNoticeWho {
  name: string | null;
  email: string | null;
  /** Stripe's id for the customer: what the founder looks the account up by in Stripe's dashboard. */
  stripeCustomerId: string | null;
}

export const PLAN_NOTICE_COPY = {
  subjectLead: "Shaper Assistant plan:",
  planWord: "plan",
  intervals: { month: "monthly", year: "yearly" },
  planUnknown: "(not known)",
  /** The line that says what the plan really charges (Phase 30): "Price: <figure> a month", and the words after it at half price. */
  priceLead: "Price:",
  priceIntervals: { month: "a month", year: "a year" },
  earlyPrice: "(the early user's price)",
  /** For a plan bought in the free month: "First payment: <when>. Nothing is charged until then." under the price. */
  firstPaymentLead: "First payment:",
  firstPaymentAfter: "Nothing is charged until then.",
  /** Under the day a plan ends, when it was cancelled before its first payment. */
  cancelledBeforeFirstPayment: "Cancelled before its first payment. Nothing was charged.",
  /**
   * Two plans, in the one case where the lower plan could not be ended for the top plan bought in the free month
   * (30-REVIEW CR-01). The subject's words follow the two-plans subject; the first line is these four sentences, with
   * the two plans' names from the tier table and the moment the lower plan will be charged. The top plan was paid for
   * the day it was bought (plan 32-10, 32-CONTEXT D-14), so only the lower one has a payment still to come.
   */
  lowerPlanNotEnded: {
    subject: (lower: string) => `two plans on one account, the ${lower} plan could not be ended`,
    intro: (lower: string, top: string, when: string) =>
      `A shaper bought the ${top} plan in their free month and paid for it. Their ${lower} plan could not be ended. It will be charged on ${when}. End the ${lower} plan in Stripe before then.`,
  },
  whoUnknown: "(not known)",
  refundedBefore: "Refunded before: YES. This account has been refunded before.",
  refundedFirst: "Refunded before: no. This is the first refund on this account.",
  signOff: "Sent automatically by shaperassistant.com when a plan changes.",
  kinds: {
    "new-plan": { subject: "new plan", intro: "A shaper just started a paid plan on Shaper Assistant." },
    "moved-up": { subject: "moved up", intro: "A shaper just moved up to a higher plan on Shaper Assistant." },
    cancelled: { subject: "cancelled", intro: "A shaper just cancelled their plan on Shaper Assistant." },
    "two-plans": {
      subject: "two plans on one account",
      intro:
        "An account on Shaper Assistant now holds two plans at once at Stripe. Look at the account in Stripe: one of the two should be cancelled, and may need refunding.",
    },
    refunded: { subject: "refunded", intro: "A charge was refunded in full on Shaper Assistant, and the plan it paid for is ended." },
    disputed: {
      subject: "charge disputed",
      intro: "A shaper's bank has disputed the charge for a plan, so that plan has been ended. The dispute is in Stripe's dashboard.",
    },
    "unearned-price": {
      subject: "a plan is at the early user's price on an account that is not an early user's",
      intro: "A plan is at the early user's price on an account that is not an early user's. Nothing was changed. Look at this plan in Stripe.",
    },
    "first-payment-failed": {
      subject: "first payment failed",
      intro: "A shaper's first payment didn't go through on Shaper Assistant. They bought the plan in their free month. They keep it for 14 days while Stripe tries again.",
    },
    "unknown-customer": {
      subject: "payment taken for a plan, but no account holds this customer",
      intro:
        "A payment was taken for a plan, from a customer no account on Shaper Assistant holds. Nothing was unlocked for anyone. Look at this customer in Stripe: the plan may need to be cancelled and the payment refunded.",
    },
  },
  /**
   * A refund's and a dispute's words when the plan was NOT ended by the message (29-REVIEW CR-01). The words above are
   * true only when it was. "already-ended": the plan was found and had ended before. "not-found": no plan could be
   * found for the charge, nothing was ended, and the founder must look: it is said in the subject too.
   */
  planFates: {
    refunded: {
      "already-ended": { subject: "refunded", intro: "A charge was refunded in full on Shaper Assistant. The plan it paid for had already ended." },
      "not-found": {
        subject: "refunded, NO PLAN WAS ENDED",
        intro: "A charge was refunded in full on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running.",
      },
    },
    disputed: {
      "already-ended": {
        subject: "charge disputed",
        intro: "A shaper's bank has disputed the charge for a plan. That plan had already ended. The dispute is in Stripe's dashboard.",
      },
      "not-found": {
        subject: "charge disputed, NO PLAN WAS ENDED",
        intro:
          "A shaper's bank has disputed a charge on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running. The dispute is in Stripe's dashboard.",
      },
    },
  },
} as const satisfies { kinds: Record<PlanChangeKind, { subject: string; intro: string }>; [other: string]: unknown };

/** Stripe's customer ids are `cus_` and plain letters and digits. Anything else is left out of a note rather than printed. */
const PLAIN_CUSTOMER_ID = /^cus_[A-Za-z0-9_]{1,80}$/;

function capped(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) : text;
}

/** "<name> plan, monthly", or null when the plan is not known. The name is the tier table's. */
function planText(change: PlanChange): string | null {
  const copy = PLAN_NOTICE_COPY;
  if (change.tier !== "low" && change.tier !== "high") return null;
  const named = `${TIER_NAMES[change.tier]} ${copy.planWord}`;
  const interval = change.interval === "month" || change.interval === "year" ? copy.intervals[change.interval] : null;
  return interval === null ? named : `${named}, ${interval}`;
}

/**
 * "Price: <figure> a month", or null when the change carries no price. The figure is the one handed in, written by
 * `priceText`. "(the early user's price)" follows it when the plan and how often it is paid are both known and the
 * figure is below the tier table's for them. Anything that is not a whole number of cents above zero is left out.
 */
function priceLine(change: PlanChange): string | null {
  const copy = PLAN_NOTICE_COPY;
  const cents = change.amountCents;
  if (typeof cents !== "number" || !Number.isInteger(cents) || cents <= 0) return null;
  const interval = change.interval === "month" || change.interval === "year" ? change.interval : null;
  const tier = change.tier === "low" || change.tier === "high" ? change.tier : null;
  const said = interval === null ? `${copy.priceLead} ${priceText(cents)}` : `${copy.priceLead} ${priceText(cents)} ${copy.priceIntervals[interval]}`;
  const early = tier !== null && interval !== null && cents < TIER_PRICE_CENTS[tier][interval];
  return early ? `${said} ${copy.earlyPrice}` : said;
}

/**
 * "First payment: <when>. Nothing is charged until then.", or null: only for a new plan or a move up that carries a
 * first payment's moment as a real time.
 */
function firstPaymentLineOf(change: PlanChange): string | null {
  const copy = PLAN_NOTICE_COPY;
  if (change.kind !== "new-plan" && change.kind !== "moved-up") return null;
  const at = change.firstPaymentAt;
  if (!(at instanceof Date) || Number.isNaN(at.getTime())) return null;
  return `${copy.firstPaymentLead} ${formatSignUpTime(at.getTime())}. ${copy.firstPaymentAfter}`;
}

/**
 * The subject word and first line for a change. Two plans whose lower plan could not be ended say so, with the day
 * both will be charged. A refund or a dispute says the plan was ended only when the message ended it. Any other answer, and a change that does not say, gets the words that claim no ending: for one that does
 * not say, the cautious ones that send the founder to look.
 */
function wordsFor(change: PlanChange): { subject: string; intro: string } {
  const copy = PLAN_NOTICE_COPY;
  if (change.kind === "two-plans") {
    // Only with a real moment both plans will be charged at: anything else is the two-plans note as it always was.
    const charged = change.lowerPlanChargesAt;
    if (!(charged instanceof Date) || Number.isNaN(charged.getTime())) return copy.kinds[change.kind];
    const { low: lower, high: top } = TIER_NAMES;
    return { subject: copy.lowerPlanNotEnded.subject(lower), intro: copy.lowerPlanNotEnded.intro(lower, top, formatSignUpTime(charged.getTime())) };
  }
  if (change.kind !== "refunded" && change.kind !== "disputed") return copy.kinds[change.kind];
  if (change.planFate === "ended") return copy.kinds[change.kind];
  return copy.planFates[change.kind][change.planFate === "already-ended" ? "already-ended" : "not-found"];
}

/** The exact Resend request: text only (never an `html` key), to support@, reply_to the shaper when their address is usable. */
export function buildPlanNotice(change: PlanChange, who: PlanNoticeWho, nowMs: number): ResendSendBody {
  const copy = PLAN_NOTICE_COPY;
  if (!Object.hasOwn(copy.kinds, change.kind)) throw new Error("plan note: a kind of change with no words");
  const words = wordsFor(change);

  const plan = planText(change);
  const name = capped(oneLine(who.name ?? ""), CONTACT_LIMITS.nameMax);
  const email = capped(oneLine(who.email ?? ""), CONTACT_LIMITS.emailMax);
  const customer = who.stripeCustomerId !== null && PLAIN_CUSTOMER_ID.test(who.stripeCustomerId) ? who.stripeCustomerId : null;

  const subject = capped(oneLine(`${copy.subjectLead} ${words.subject}${plan === null ? "" : ` (${plan})`}`), CONTACT_LIMITS.subjectMax);

  const lines: string[] = [words.intro, "", `Plan: ${plan ?? copy.planUnknown}`];
  const price = priceLine(change);
  if (price !== null) lines.push(price);
  const firstPayment = firstPaymentLineOf(change);
  if (firstPayment !== null) lines.push(firstPayment);
  if (change.kind === "cancelled" && change.endsAt instanceof Date) lines.push(`Ends: ${formatSignUpTime(change.endsAt.getTime())}`);
  if (change.kind === "cancelled" && change.beforeFirstPayment === true) lines.push(copy.cancelledBeforeFirstPayment);
  if (change.kind === "refunded") lines.push(change.refundedBefore === true ? copy.refundedBefore : copy.refundedFirst);
  lines.push(`Name: ${name !== "" ? name : copy.whoUnknown}`, `Email: ${email !== "" ? email : copy.whoUnknown}`);
  if (customer !== null) lines.push(`Stripe customer: ${customer}`);
  lines.push(`When: ${formatSignUpTime(nowMs)}`, "", "--", copy.signOff);

  const replyTo = email !== "" && CONTACT_EMAIL_PATTERN.test(email) ? email : CONTACT_RECIPIENT;
  return { from: CONTACT_SENDER, to: [CONTACT_RECIPIENT], subject, text: lines.join("\n"), reply_to: replyTo };
}

/**
 * Sends one note through the Contact form's own Resend call. `none` (no key on this server, or the browser suite's
 * stand-in switch) is "skipped" with no network; the stand-in never touches the network either. Anything thrown while
 * building or sending is "failed". Never throws.
 */
export async function notifyFounderOfPlanChange(
  change: PlanChange,
  who: PlanNoticeWho,
  deps: { delivery: ContactDelivery; nowMs: number; fetchImpl?: typeof fetch },
): Promise<PlanNoticeOutcome> {
  const { delivery } = deps;
  if (delivery.kind === "none") return "skipped";
  if (delivery.kind === "stand-in") return delivery.outcome === "sent" ? "sent" : "failed";

  try {
    const body = buildPlanNotice(change, who, deps.nowMs);
    const result = await sendWithResend(body, delivery.apiKey, deps.fetchImpl, "plan note");
    return result.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/**
 * How a plan note is delivered on this server: the same switch and the same key as the sign-up note, written the way
 * the Clerk route writes it (`app/api/webhooks/clerk/route.ts`). A note has no browser behind it, so there is no
 * stand-in choice: with the browser suite's stand-in switched on the real key is never read and nothing is sent.
 */
export function planNoticeDeliveryForServer(): ContactDelivery {
  return resolveContactDelivery({
    nodeEnv: process.env.NODE_ENV,
    standInFlag: process.env.SHAPER_CONTACT_STAND_IN,
    standInChoice: undefined,
    apiKey: process.env.RESEND_API_KEY,
  });
}

/** What a notifier is built from. Each is handed in, so the note can be tested with no Clerk, no Next and no network. */
export interface PlanNotifierParts {
  /** Runs the work after the request has been answered. On the server this is Next's `after`. */
  later: (task: () => Promise<void>) => void;
  /** How a note is delivered on this server, asked once for each note. */
  delivery: () => ContactDelivery;
  /** The name and email of the shaper a Stripe customer belongs to. May throw, or answer nulls. */
  whoIs: (stripeCustomerId: string) => Promise<{ name: string | null; email: string | null }>;
  nowMs: () => number;
  /** The send itself. Left out, it is `notifyFounderOfPlanChange`. */
  send?: (change: PlanChange, who: PlanNoticeWho, deps: { delivery: ContactDelivery; nowMs: number }) => Promise<PlanNoticeOutcome>;
}

/**
 * What every sync is handed as its `notify` (`lib/billing/sync.ts`). It comes back at once: the lookup of who the
 * customer is and the send are handed to `later`, so neither a shaper's return from Stripe nor the answer to Stripe's
 * message waits on an email. Nothing is looked up where no note would be sent. A shaper who cannot be looked up is no
 * reason to lose the note: it goes without their name and email. Nothing here throws, now or afterwards.
 */
export function planNotifier(parts: PlanNotifierParts): (change: PlanChange, stripeCustomerId: string) => void {
  const send = parts.send ?? notifyFounderOfPlanChange;

  return (change, stripeCustomerId) => {
    const task = async (): Promise<void> => {
      try {
        const delivery = parts.delivery();
        if (delivery.kind === "none") return;
        const nowMs = parts.nowMs();
        let who: { name: string | null; email: string | null } = { name: null, email: null };
        try {
          who = await parts.whoIs(stripeCustomerId);
        } catch {
          // Clerk or the database could not be asked: the founder still hears of the change, by the customer's id.
        }
        await send(change, { name: who.name, email: who.email, stripeCustomerId }, { delivery, nowMs });
      } catch {
        // A note that cannot be sent is dropped. Nothing is logged: what was thrown could carry a shaper's email.
      }
    };

    try {
      parts.later(task);
    } catch {
      // Not inside a request that can run work afterwards: do it now, without waiting on it.
      void task();
    }
  };
}
