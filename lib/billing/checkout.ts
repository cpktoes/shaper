/**
 * Starting a checkout (Phase 29, BILL-02): everything that happens on the server between a shaper pressing the
 * agreement window's button and their browser being sent to Stripe's page.
 *
 * The browser supplies four things and each is checked here, never trusted: which plan (a lookup key, matched against
 * the four on offer), a yes (must be exactly true), the version of the words it showed (must be the one the server
 * would show this account now), and the page to come back to (already cut down to one of the app's own by
 * `return-path.ts`). It never supplies a price, an amount, a customer or an account: the price is asked of Stripe by a
 * lookup key the server picks and checked against the server's own figure, and the account is the signed-in caller's
 * own.
 *
 * **The server alone picks the price (Phase 30, D-03).** `checkoutOfferFor` is the offer the server will stand behind
 * for one account at one moment: which of Stripe's prices, what that price must be in cents, and the words with their
 * version. It is worked out from the plan's name and from where the account stands as an early user, which the action
 * reads from the account's own record and never from the browser (`early`). An early user inside the 60 days is offered
 * the founders' price by the one rule for that (`foundersOfferAt` and `offeredLookupKey` in `founders-guard.ts`), with
 * the early user's words (`early-copy.ts`); everyone else is offered the normal price with the normal words. Nothing
 * about an earlier plan is asked, so a plan that ended inside the 60 days is started again at half price (D-20).
 *
 * **The words' version is the proof of which offer was shown.** The normal words and each plan's early words have
 * different versions, so a press whose version is not the offer's own is answered with the server's own words,
 * unticked, and nothing is stored or charged. A press that arrives after the 60 days, or from an account that is not an
 * early user, can therefore never be charged a price it was not shown, and nobody can be sold half price by sending an
 * early version: the price follows the record, the version only has to agree with it.
 *
 * **When the price is what changed, the answer says so.** A window left open across the end of the 60 days sends the
 * early version of a plan's words to a server whose offer for that account is now the normal price. That answer carries
 * `why: "price"` and the moment the 60 days ended, so the window can say that half price has passed, and on which day.
 * Every other mismatch (a word changed, the free month ended, a version nobody knows) is `why: "words"` with no day.
 *
 * **The GOOD plan bought in the free month is first paid for the day the free month ends (plan 30-11, D-24).** While
 * an early user's free month is open and its end is at least two hours ahead (`firstPaymentLaterAt` in
 * `first-payment.ts`, which takes the plan), the offer for the plan the free month already gives carries that moment: the words say that nothing is paid today and name the day, and
 * Stripe is told to take the first payment at that moment and to charge nothing for the time before it
 * (`billing_cycle_anchor` in whole seconds, rounded up, with `proration_behavior: "none"`). Never a trial: Stripe's
 * page would then say days free. The decision is made from the account's own record and the server's clock alone. The
 * browser's one part is to name its time zone, which the day in the words is written for; a different zone gives
 * different words and the same moment. In the free month's last two hours, and for everyone not in a free month,
 * nothing of this is sent and the plan is charged at the purchase, as it always was.
 *
 * **The EPIC plan is paid for the day it is bought, in the free month too (plan 32-10; 32-CONTEXT D-14).** Its offer
 * never carries a first payment's moment, so Stripe is sent none and charges that day; the plan opens when that bill
 * is paid (`plan-state.ts`), and its month or year counts from then. While the free month's end is at least two hours
 * ahead its words say so: they pay today, and the plan opens right away. Those words' version is not the version of
 * the words that once said nothing is paid today, so a window left open from before is answered with these, unticked.
 *
 * **The free month's last two hours are charged today.** Two hours is the shortest lead Stripe's sandbox was seen to
 * take for a first payment's moment (2026-12-29); a shorter one is unproven there, so none is sent. The words then say
 * the plan is paid for today and that the free month ends today. Nothing is lost by it: a plan started in those two
 * hours still starts on the day the free month ends.
 *
 * **A date Stripe would refuse is turned away first (`not-yet`).** Stripe takes a first payment's moment only inside
 * the plan's first billing period. By the month, an account launched on the 28th, 29th or 30th can, on a later day of
 * that same month and before the launch's own hour, be offered a moment a few hours past that period
 * (`anchorFitsFirstPeriod` in `first-payment.ts`). Such a press is answered `not-yet` once the words agree and before
 * anything else: no customer is made, no yes is stored and Stripe is asked for nothing. The check covers every moment
 * the plan could be made at: from the press, through the time the server takes to make the page
 * (`CHECKOUT_MAKING_MS`), to the page's own closing (`CHECKOUT_OPEN_MINUTES`). By the year the date always fits.
 *
 * **The top plan in place of a lower plan not yet charged (plan 30-12; plan 32-10, D-14).** An early user who bought
 * the lower plan in the free month and was charged nothing may buy the top plan before that first payment, and pays
 * for the top plan that day. The server's offer for such an account says so (`replacesLowerPlan`): its own record
 * holds the lower plan, that plan's first payment is ahead, and the free month's end is still at least two hours off
 * (inside them the lower plan's own payment is minutes away, and the press is told there is already a plan). The words then carry one sentence more, so a press without it on a
 * record that knows the plan is waiting is turned away by the version check, before Stripe is asked. At the list of
 * the customer's plans, a press whose words carried it goes on to the payment page only when Stripe's fresh list
 * holds exactly one live plan, on the lower plan, bought in the free month with its first payment still ahead (the
 * one rule, `opensBeforeFirstCharge`, with this account's own launch moment) and with nothing paid on its latest
 * bill. Every other list with a live plan ends as it always did: there is already a plan. A press whose words
 * carried it when Stripe holds no live plan was shown words that are no longer true: the record is read again and
 * the words without the sentence come back, unticked. **This file makes a payment page and ends nothing.** The
 * lower plan stands until the top plan is PAID FOR, so backing out of Stripe's page, a refused card and a bank's
 * check left half done each lose nothing; the read that sees the top plan's bill paid ends it (`sync.ts`). A top
 * plan's first payment left unfinished beside that lower plan is closed the way step 4 closes any unfinished one,
 * so the shaper can try again, and the lower plan is never touched by it.
 *
 * **An account held for good is never sold a plan (D-21).** The site owner's own account and the accounts marked by
 * hand hold the top tier by a grant with no end date, and are never to be charged. The action hands that fact in from
 * the server's own read of the record (`heldForGood`), and such a press is answered as already having the plan before
 * the yes is looked at, before anything is read or written, and before Stripe is asked for anything, whichever of the
 * four plans it names and whatever version it carries.
 *
 * **The words name the Terms of Service by their date (Phase 30, D-17).** Every offer's words carry one more line,
 * built from the day on the Terms page's own Effective date line. The action reads that day on the server
 * (`readTermsDay`) and hands it in (`termsDay`); the browser never sends it. The day is in the stored words and in
 * their version, so a version built with an older date is answered with the server's own words, like any other change
 * of words. With no day there are no words to agree to, and nothing is sold: `no-terms-day`, before anything is read,
 * written or asked of Stripe.
 *
 * The order matters, and `checkout.test.ts` pins it:
 *
 * 1. The plan must be one of the four on offer. A founders' price can never be asked for by name. Then an account held
 *    for good is told it has the plan, and nothing more happens.
 * 2. The yes, then the Terms' day, then the words' version against the offer's, then whether Stripe would take the
 *    first payment's date at all (`not-yet`).
 * 3. **One customer per account.** Find the account's Stripe customer or make it, and store it. A stored customer Stripe
 *    does not know is replaced by a new one only where the record holds no live plan. Over a live one the press is
 *    refused by throwing, and nothing is made or changed (29-SECURITY UF-10; Phase 32, plan 32-02): a key of the wrong
 *    kind or of another Stripe account gets that same answer, and swapping the customer would empty a paid plan and
 *    sell it a second time. `sync.ts` refuses the same answer the same way.
 * 4. **Never two plans.** Ask Stripe what plans the customer has. If one is live, write what Stripe says first
 *    (`syncFromStripe`) and only then answer that they have a plan. So a shaper who paid and whose news never arrived
 *    is unlocked by this very press, and nobody is ever charged twice. The one exception is the top plan bought in
 *    place of a lower plan not yet charged (see above).
 *
 *    **An unfinished first payment never locks Choose** (29-REVIEW WR-02). A card declined on Stripe's page, or a
 *    bank's check left half done, leaves a plan Stripe calls `incomplete` for up to 23 hours. Nothing was charged for
 *    it. While its checkout is open the app may not touch that plan or its bill, and Stripe's own way to cancel it is
 *    to expire the checkout. So when every live plan is `incomplete`, the customer's open checkouts are expired (one
 *    that can't be is left) and the plans are asked for again. None live: carry on to a new checkout, as for anyone.
 *    One that is not `incomplete` (it was paid that very second): they have a plan, as above. Still only `incomplete`:
 *    `unfinished`, which starts nothing and asks them to try again in a few minutes. An `incomplete` plan is NEVER
 *    cancelled here and its bill is never voided: it may have been paid that second. The same is done, for a press
 *    whose words said the top plan takes the lower one's place, when the unfinished plans stand beside that one lower
 *    plan not yet charged (plan 32-10): a refused card on the top plan must not lock the shaper out of trying again.
 * 5. No more than `MAX_CONSENTS_AN_HOUR` starts in an hour.
 * 6. Ask Stripe for the offer's price, and refuse unless it is exactly the offer's amount, in dollars, on the right
 *    product, charged as often as the plan says.
 * 7. **Write the consent row**, at the offer's cents and with the offer's words, and only then
 * 8. ask Stripe for the checkout, carrying the row's id. No row, no checkout.
 * 9. Note the checkout on the row, and close every older checkout still open for the customer, so two tabs can't both
 *    be paid.
 *
 * Stripe and the database are handed in (`SyncDeps`). This file imports neither the SDK nor a connection, never reads
 * the go-live switch, and writes no board.
 */

import { CONSENT_KIND_NEW } from "@/lib/db/billing-writes";
import { FREE_MONTH_TIER, HALF_PRICE_DAYS, foundingDates } from "@/lib/entitlements/founding";
import type { EarlyStanding } from "@/lib/entitlements/reader";
import { isTermsDay } from "@/lib/legal/documents";
import { OFFERED_PLANS, agreementText, agreementWords, agreementWordsVersion, offeredPlanOf, type AgreementWords, type OfferedPlan } from "./billing-copy";
import { earlyAgreementText, earlyAgreementVersion, earlyAgreementWords, paysTodayOf, replacesLowerPlanOf, type EarlyAgreementInput } from "./early-copy";
import { anchorFitsFirstPeriod, firstPaymentLaterAt, firstPaymentSeconds, freeMonthEndAhead } from "./first-payment";
import { foundersCents, foundersOfferAt, offeredLookupKey } from "./founders-guard";
import { hasNoPaidBill, isLiveStatus, opensBeforeFirstCharge, tierOfProduct, tierOfSubscription, type StripeSubscriptionLike } from "./plan-state";
import { planDayText } from "./plan-view";
import { PLAN_MARK_WELCOME, withPlanMark, type ReturnPath } from "./return-path";
import { STRIPE_CURRENCY, isFoundersLookupKey } from "./stripe-catalog";
import { syncFromStripe, type CheckoutParams, type StripePriceLike, type SyncDeps } from "./sync";

/** The answer to a press whose words are not the server's own offer's. See `CheckoutOutcome`. */
export interface WordsChanged {
  kind: "words-changed";
  words: AgreementWords;
  version: string;
  why: "price" | "words";
  halfPriceEndedAt: string | null;
}

/** The lookup keys of the four plans on offer. A browser can name nothing else. */
export const OFFERED_LOOKUP_KEYS: readonly string[] = OFFERED_PLANS.map((plan) => plan.lookupKey);

/** How long Stripe keeps a checkout open, in minutes. Stripe allows 30 minutes to 24 hours. */
export const CHECKOUT_OPEN_MINUTES = 31;

/**
 * The longest the server is taken to need between reading the clock for a press and Stripe making the payment page:
 * two minutes, far longer than a request may run. Added to the page's own open time when asking whether Stripe would
 * take a first payment's date (`not-yet`), so the last moment a plan could be made at is never judged too early.
 */
export const CHECKOUT_MAKING_MS = 2 * 60 * 1000;

/** How many times an account may start a checkout in an hour. */
export const MAX_CONSENTS_AN_HOUR = 10;

/** The names the consent row's id and the account's id travel under, on Stripe's checkout and on the plan it makes. */
export const CONSENT_ID_KEY = "consent_id";
export const OWNER_ID_KEY = "clerk_user_id";

export interface CheckoutInput {
  /** The signed-in caller's own id, from the session. Never from the browser's request. */
  clerkUserId: string;
  /** From the browser: which plan. */
  lookupKey: unknown;
  /** From the browser: the tick. Only exactly true is a yes. */
  agreed: unknown;
  /** From the browser: the version of the words it showed. */
  wordsVersion: unknown;
  /** The site to come back to, already matched against the fixed list. */
  origin: string;
  /** The page to come back to, already matched against the fixed list. */
  returnPath: ReturnPath;
  /**
   * Where the account stands as an early user, from the server's own read of its record (`resolveEntitlements().early`).
   * Never from the browser's request. Left out or null, the account is not an early user and is offered the normal
   * price: that is the answer for every account until the go-live switch is on.
   */
  early?: EarlyStanding | null;
  /**
   * True when the account holds the top tier by a grant with no end date, from the server's own read of its record
   * (`resolveEntitlements().heldForGood`). Never from the browser's request. Only exactly true counts.
   */
  heldForGood?: boolean;
  /**
   * The day the Terms of Service are dated, from the server's own read of their page (`readTermsDay`). Never from the
   * browser's request. Null, or anything that is not a day as that page writes one, and nothing is sold.
   */
  termsDay: string | null;
  /**
   * From the browser, already cut down to a time zone's name by the action: where the shaper is. Read for one thing
   * only, the calendar day a first payment is written as in the words. Left out, the server's own zone.
   */
  timeZone?: string;
}

export type CheckoutOutcome =
  /** Send the browser to this address: Stripe's page. */
  | { kind: "go"; url: string }
  /** The lookup key is not one of the four on offer. */
  | { kind: "unknown-plan" }
  | { kind: "not-agreed" }
  /**
   * The day the Terms of Service are dated could not be read, so the words a yes is stored with can't be built.
   * Nothing was stored or asked of Stripe, and nothing is sold.
   */
  | { kind: "no-terms-day" }
  /**
   * The version sent is not the version of the offer the server would make this account now. Nothing was stored or
   * asked of Stripe. The offer's own words and their version come back, to be shown unticked.
   *
   * `why` is `price` only when what was sent is the early version of this same plan's words and the offer is now the
   * normal price because the account's 60 days have ended; `halfPriceEndedAt` is then the moment they ended, as text.
   * For every other mismatch `why` is `words` and there is no moment.
   */
  | WordsChanged
  /** They have a live plan already. `unlocked`: the reader gives its tier right now; false means it waits on a payment. */
  | { kind: "have-plan"; unlocked: boolean }
  /**
   * Their only plan is one whose first payment was never finished, and Stripe has not closed it yet. Nothing was
   * charged, nothing is started, and they can try again in a few minutes.
   */
  | { kind: "unfinished" }
  | { kind: "too-many" }
  /**
   * The offer carries a first payment's moment that Stripe would refuse for a plan made now or while its page stood
   * open: by the month, on a few days of the year (see the header). Nothing was stored or asked of Stripe. The same
   * plan can be started a few hours later, and by the year at once.
   */
  | { kind: "not-yet" }
  /**
   * Stripe's price is not the offer's own figure, Stripe has no one active price under the key, or the price list
   * could not stand behind an offer at all. Nothing is sold.
   */
  | { kind: "price-mismatch" }
  /** Stripe made the checkout and gave no address for it. */
  | { kind: "no-address" };

/** What `buildCheckoutParams` needs: all of it worked out on the server. */
export interface CheckoutParamsInput {
  customerId: string;
  clerkUserId: string;
  priceId: string;
  consentId: string;
  origin: string;
  returnPath: ReturnPath;
  now: Date;
  /**
   * For a plan bought in the free month: the moment of its first payment, from the server's own offer. Left out or
   * null, the plan is charged at the purchase.
   */
  firstPaymentAt?: Date | null;
}

/**
 * The request for one checkout. Stripe is the seller (Managed Payments), so none of the parameters it refuses there
 * is sent (`refusedParamsIn` in `test-checkout.ts` lists the sixteen, and the test holds this against it).
 *
 * With a first payment that waits (`firstPaymentAt`), the plan carries that moment in whole seconds, rounded up, and
 * no part-charge for the time before it. Without one it carries neither. It never carries a trial.
 */
export function buildCheckoutParams(input: CheckoutParamsInput): CheckoutParams {
  const marks = { [CONSENT_ID_KEY]: input.consentId, [OWNER_ID_KEY]: input.clerkUserId };
  const later = input.firstPaymentAt instanceof Date && !Number.isNaN(input.firstPaymentAt.getTime()) ? input.firstPaymentAt : null;
  return {
    mode: "subscription",
    managed_payments: { enabled: true },
    customer: input.customerId,
    client_reference_id: input.clerkUserId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    metadata: { ...marks },
    subscription_data: {
      metadata: { ...marks },
      ...(later === null ? {} : { billing_cycle_anchor: firstPaymentSeconds(later), proration_behavior: "none" as const }),
    },
    // Paid: back where they were, with the mark that makes the page ask the server what their plan is.
    success_url: `${input.origin}${withPlanMark(input.returnPath, PLAN_MARK_WELCOME)}`,
    // Backed out: back where they were, and nothing else.
    cancel_url: `${input.origin}${input.returnPath}`,
    expires_at: Math.floor(input.now.getTime() / 1000) + CHECKOUT_OPEN_MINUTES * 60,
  };
}

/**
 * The offer the server will stand behind for one account at one moment (Phase 30): which of Stripe's prices, what that
 * price must be, and the words a yes to it is stored with.
 */
export interface CheckoutOffer {
  /** The name of the price asked of Stripe. A founders' key only for an account whose own record earns it. */
  lookupKey: string;
  /** What that price must be at Stripe, in US cents, and what the yes is stored at. */
  cents: number;
  /** The window's words for exactly this offer. */
  words: AgreementWords;
  /** The same words as one text: what is stored with the yes. */
  text: string;
  /** The version a press must send to agree to this offer. */
  version: string;
  /**
   * For the GOOD plan bought in the free month: the moment of its first payment, the free month's end. Null for a
   * plan charged at the purchase, which the EPIC plan always is (D-14). The words say which, so the version does too.
   */
  firstPaymentAt: Date | null;
  /**
   * True when the offer is the top plan in place of the lower plan this account's own record holds, bought in the
   * free month and not yet charged (plan 30-12). The top plan is paid for today; the lower one ends only once that
   * payment has gone through. The words say so, and so the version does too.
   */
  replacesLowerPlan: boolean;
}

/** The moment an offer is made at, and where the shaper is. Both are the server's to supply: its clock, and the zone the action cleaned. */
export interface OfferMoment {
  now: Date;
  timeZone?: string;
}

/**
 * The server's own offer for a plan, from where the account stands as an early user (see the header). `plan` is one of
 * the four a browser may name; `early` is the reader's answer for the account's own record, or null; `termsDay` is the
 * day the Terms of Service are dated, from the server's own read of their page.
 *
 * The price's name comes from the guard's one rule (`offeredLookupKey`) for the offer `foundersOfferAt` answers: the
 * founders' key while the account's 60 days are open, and the normal key for everyone else. A founders' key carries the
 * price list's own cents and the early user's words. A normal key carries the tier table's cents and the normal words.
 *
 * `at` is the moment of the offer and where the shaper is. With it, an early user whose free month is open by the
 * calendar, with its end at least the lead away, is offered, for the plan the free month already gives, a first
 * payment at that end (D-24): the words name its day in that zone, and the offer carries the moment. For the plan
 * above it the offer carries no such moment (D-14): it is charged at the purchase, and the words say they pay today
 * and the plan opens right away. The free month's end is read from `early`, the server's own answer for the account's
 * record, and from nothing else. Otherwise, and whenever `at` is left out, the plan is charged at the purchase: the
 * words carry the charged-today line while the free month is what the account is on, and nothing about a day.
 *
 * The offer is the top plan in place of the lower one (plan 30-12) only when all of these hold, each from the server's
 * own answer for the account's record: the plan pressed for is above the one the free month gives, the stored plan is
 * that lower plan with its first payment ahead, and the free month's end is still at least the lead away.
 *
 * Null when the price list could not stand behind an offer (no key, no figure, or words that can't be said, which
 * includes a Terms' day that is not a day): nothing is then sold at any price.
 */
export function checkoutOfferFor(plan: OfferedPlan, early: EarlyStanding | null | undefined, termsDay: string | null, at?: OfferMoment | null): CheckoutOffer | null {
  const standing = early ?? null;
  const offered = offeredLookupKey({ foundersOffer: foundersOfferAt(standing), tier: plan.tier, interval: plan.interval });
  if (offered.status !== "ok") return null;

  if (!isFoundersLookupKey(offered.lookupKey)) {
    // The normal price is the plan's own key and nothing else.
    if (offered.lookupKey !== plan.lookupKey) return null;
    const words = agreementWords(plan.lookupKey, termsDay);
    const text = agreementText(plan.lookupKey, termsDay);
    const version = agreementWordsVersion(termsDay);
    if (words === null || text === null || version === null) return null;
    return { lookupKey: plan.lookupKey, cents: plan.cents, words, text, version, firstPaymentAt: null, replacesLowerPlan: false };
  }

  const cents = foundersCents(plan.tier, plan.interval);
  if (cents === null) return null;
  // The first payment waits for the free month's end only when the server's own clock and the account's own record
  // say that end is far enough ahead. Its day is written for where the shaper is.
  // Only the plan the free month already gives waits (D-14): the rule takes the plan, and answers null for any other.
  const firstPaymentAt = at === null || at === undefined ? null : firstPaymentLaterAt(plan.tier, standing?.freeMonthEnds, at.now.getTime());
  const firstPaymentDay = firstPaymentAt === null ? null : planDayText(firstPaymentAt, at?.timeZone);
  if (firstPaymentAt !== null && firstPaymentDay === null) return null;
  // Is the free month's end still at least the lead away? The same question for either plan.
  const monthEndAhead = at !== null && at !== undefined && freeMonthEndAhead(standing?.freeMonthEnds, at.now.getTime()) !== null;
  // The plan above the free month's own is paid for today and opens then, and the words say so.
  const paysToday = paysTodayOf(plan.tier, monthEndAhead);
  // The top plan in place of the lower plan the record holds, bought in the free month and not yet charged.
  const replacesLowerPlan = replacesLowerPlanOf(plan.tier, monthEndAhead, standing !== null && standing.firstPaymentAt instanceof Date ? standing.firstPaymentTier : null);
  const said: EarlyAgreementInput = {
    lookupKey: plan.lookupKey,
    earlyCents: cents,
    usualCents: plan.cents,
    freeMonth: standing !== null && standing.freeUntil !== null,
    termsDay,
    firstPaymentDay,
    paysToday,
    replacesLowerPlan,
  };
  const words = earlyAgreementWords(said);
  const text = earlyAgreementText(said);
  const version = earlyAgreementVersion(said);
  if (words === null || text === null || version === null) return null;
  return { lookupKey: offered.lookupKey, cents, words, text, version, firstPaymentAt, replacesLowerPlan };
}

/** The length of the 60 days, as a time. */
const HALF_PRICE_MS = HALF_PRICE_DAYS * 24 * 60 * 60 * 1000;

/**
 * The day an account's free month ended, written for where the shaper is, worked out from the moment its 60 days
 * ended: that moment is the launch moment and the 60 days, and the free month's end is counted from the same launch
 * moment (`foundingDates`). Null where there is no such moment.
 */
function freeMonthEndDayOf(halfPriceEndedAt: Date | null | undefined, timeZone: string | undefined): string | null {
  if (!(halfPriceEndedAt instanceof Date) || Number.isNaN(halfPriceEndedAt.getTime())) return null;
  const dates = foundingDates(new Date(halfPriceEndedAt.getTime() - HALF_PRICE_MS));
  return dates === null ? null : planDayText(dates.freeUntil, timeZone);
}

/**
 * The versions the early user's words for one plan can have, each for the day the Terms are dated now: with the
 * charged-today line, without it, (with `firstPaymentDay`) the words that name the day a first payment waits for, and
 * the words that say the plan is paid for today and opens right away. A set of words that can't be said for the plan
 * has no version, and is left out.
 */
function earlyVersionsOf(plan: OfferedPlan, termsDay: string | null, firstPaymentDay: string | null): string[] {
  const cents = foundersCents(plan.tier, plan.interval);
  if (cents === null) return [];
  const said = { lookupKey: plan.lookupKey, earlyCents: cents, usualCents: plan.cents, termsDay };
  return [
    earlyAgreementVersion({ ...said, freeMonth: true }),
    earlyAgreementVersion({ ...said, freeMonth: false }),
    // Named for a day, the words are the same with and without the free month being what the account is on.
    firstPaymentDay === null ? null : earlyAgreementVersion({ ...said, freeMonth: true, firstPaymentDay }),
    earlyAgreementVersion({ ...said, freeMonth: true, paysToday: true }),
  ].filter((version): version is string => version !== null);
}

/**
 * The answer to a press whose version is not the offer's: the offer's own words and version, and why they differ.
 *
 * The price is what changed only when all three hold: the server's offer is the normal price, the account's own record
 * says its 60 days have ended, and what was sent is the early version of this same plan's words as they read for the
 * Terms' day now (`termsDay`). Then the moment they ended rides along, for the window to name the day. A stranger who
 * sends an early version was never offered half price, so nothing is said to them about a day it ended: theirs is a
 * change of words, like any other. So is a version built with an older date of the Terms.
 *
 * The early words that name a first payment's day (D-24) are among the versions recognised, for the day that account's
 * own free month ended, written for `timeZone`: where the shaper is, as the press named it.
 */
export function wordsChangedFor(
  plan: OfferedPlan,
  offer: CheckoutOffer,
  early: EarlyStanding | null | undefined,
  sentVersion: unknown,
  termsDay: string | null,
  timeZone?: string,
): WordsChanged {
  const ended = early?.halfPriceEndedAt;
  const endedAt = ended instanceof Date && !Number.isNaN(ended.getTime()) ? ended.toISOString() : null;
  const priceChanged =
    endedAt !== null &&
    !isFoundersLookupKey(offer.lookupKey) &&
    typeof sentVersion === "string" &&
    earlyVersionsOf(plan, termsDay, freeMonthEndDayOf(ended, timeZone)).includes(sentVersion);
  return {
    kind: "words-changed",
    words: offer.words,
    version: offer.version,
    why: priceChanged ? "price" : "words",
    halfPriceEndedAt: priceChanged ? endedAt : null,
  };
}

/**
 * The one active price that is exactly the plan's own, or null. `plan.cents` is what the price must be: the tier
 * table's figure for a normal price, the price list's own for a founders' one.
 */
export function priceForPlan(prices: readonly StripePriceLike[], plan: Pick<OfferedPlan, "tier" | "interval" | "cents">): StripePriceLike | null {
  const active = prices.filter((price) => price.active);
  if (active.length !== 1) return null;
  const [price] = active;
  const right =
    price.unit_amount === plan.cents && price.currency === STRIPE_CURRENCY && price.interval === plan.interval && tierOfProduct(price.product) === plan.tier;
  return right ? price : null;
}

/** The account's one Stripe customer: the stored one if Stripe still has it, else a new one, stored. Throws rather than replace one over a live plan. */
async function customerFor(deps: SyncDeps, clerkUserId: string): Promise<string> {
  const row = await deps.store.rowOfOwner(clerkUserId);
  const stored = row?.stripeCustomerId ?? null;
  if (stored === null) {
    const made = await deps.stripe.createCustomer(clerkUserId, `customer:${clerkUserId}`);
    // Another tab may have stored one a moment ago: the one stored is the one used.
    return deps.store.rememberCustomer(clerkUserId, made);
  }
  if (await deps.stripe.customerExists(stored)) return stored;
  if (isLiveStatus(row?.paidStatus)) {
    // More likely a wrong key than a deleted customer, and there is a live plan to lose. See the header, step 3.
    console.error("billing: a checkout was not started, because Stripe does not know this customer and the record holds a live plan; nothing was changed");
    throw new Error("checkout not started: Stripe does not know this customer, and the record holds a live plan");
  }
  // Stripe no longer has it (deleted there, or a development database copied from production). A new key, because
  // Stripe answers a key it has seen with the customer it made the first time.
  const made = await deps.stripe.createCustomer(clerkUserId, `customer:${clerkUserId}:after:${stored}`);
  return (await deps.store.replaceCustomer(clerkUserId, stored, made, deps.now())) ?? made;
}

/** Stripe's word for a plan whose first payment has not gone through. Nothing has been charged for it. */
const UNFINISHED_STATUS = "incomplete";

/** True when the customer has a live plan and every live plan is one whose first payment was never finished. */
export function onlyUnfinishedPlans(subscriptions: readonly StripeSubscriptionLike[]): boolean {
  const live = subscriptions.filter((subscription) => isLiveStatus(subscription.status));
  return live.length > 0 && live.every((subscription) => subscription.status === UNFINISHED_STATUS);
}

/**
 * Is the one live plan the lower plan, bought in the free month and not yet charged, that the top plan may take the
 * place of (plan 30-12)? True only for exactly one live plan, on the plan the free month gives, with nothing paid on
 * its latest bill, for which the one rule for such a plan holds with this account's own launch moment, read from its
 * record here and never from the press.
 */
async function waitingLowerPlanAlone(deps: SyncDeps, clerkUserId: string, live: readonly StripeSubscriptionLike[]): Promise<boolean> {
  if (live.length !== 1) return false;
  const [held] = live;
  if (tierOfSubscription(held) !== FREE_MONTH_TIER || !hasNoPaidBill(held)) return false;
  const dates = foundingDates((await deps.store.rowOfOwner(clerkUserId))?.foundingLaunchAt ?? null);
  return opensBeforeFirstCharge(held, { launchAt: dates?.launchAt ?? null, freeMonthEnds: dates?.freeUntil ?? null, now: deps.now() });
}

/** Starts a checkout for the signed-in caller. See the header for the order. Throws what Stripe or the database throws. */
export async function startCheckoutFor(deps: SyncDeps, input: CheckoutInput): Promise<CheckoutOutcome> {
  const plan = offeredPlanOf(input.lookupKey);
  if (plan === null) return { kind: "unknown-plan" };
  // Held on the top tier for good (D-21): never sold a plan. Said before the yes is looked at, so nothing is asked of
  // them, and before anything is read, written or asked of Stripe.
  if (input.heldForGood === true) return { kind: "have-plan", unlocked: true };
  if (input.agreed !== true) return { kind: "not-agreed" };
  // The words name the Terms of Service by their date. With no day they can't be built, so there is nothing to agree to
  // and nothing is sold: said before anything is read, written or asked of Stripe.
  const termsDay = isTermsDay(input.termsDay) ? input.termsDay : null;
  if (termsDay === null) return { kind: "no-terms-day" };
  // The offer for this account now, from the server's own read of its record and the server's own clock. The browser
  // named only the plan, and where it is.
  const pressedAt = deps.now();
  const offer = checkoutOfferFor(plan, input.early, termsDay, { now: pressedAt, timeZone: input.timeZone });
  if (offer === null) return { kind: "price-mismatch" };
  if (input.wordsVersion !== offer.version) return wordsChangedFor(plan, offer, input.early, input.wordsVersion, termsDay, input.timeZone);
  // A first payment's date Stripe would refuse: turned away here, before a customer is made, a yes is stored or
  // Stripe is asked for anything. Every moment the plan could be made at is covered, up to the page's closing.
  if (offer.firstPaymentAt !== null && !anchorFitsFirstPeriod(offer.firstPaymentAt, plan.interval, pressedAt.getTime(), CHECKOUT_OPEN_MINUTES * 60_000 + CHECKOUT_MAKING_MS)) {
    return { kind: "not-yet" };
  }

  const customerId = await customerFor(deps, input.clerkUserId);

  // An unfinished first payment is closed first when it is all the customer has, and when it stands beside the one
  // lower plan not yet charged that this press, by its own words, buys the top plan in the place of.
  const unfinishedToClose = async (list: readonly StripeSubscriptionLike[]): Promise<boolean> => {
    if (onlyUnfinishedPlans(list)) return true;
    if (!offer.replacesLowerPlan || !list.some((each) => each.status === UNFINISHED_STATUS)) return false;
    return waitingLowerPlanAlone(deps, input.clerkUserId, list.filter((each) => isLiveStatus(each.status) && each.status !== UNFINISHED_STATUS));
  };

  let plans = await deps.stripe.listSubscriptions(customerId);
  if (await unfinishedToClose(plans)) {
    // Expiring its checkout is Stripe's own way to cancel an unfinished plan. The plan itself is never cancelled here.
    for (const open of await deps.stripe.openCheckoutSessions(customerId)) {
      // One that was paid or closed a moment ago can't be closed again, and that is fine.
      await deps.stripe.expireCheckoutSession(open.id).catch(() => undefined);
    }
    plans = await deps.stripe.listSubscriptions(customerId);
    if (await unfinishedToClose(plans)) {
      // Stripe is still closing it. What Stripe says is written, and nothing is started.
      await syncFromStripe(deps, customerId);
      return { kind: "unfinished" };
    }
  }

  const live = plans.filter((each) => isLiveStatus(each.status));
  if (live.length > 0) {
    // The top plan may be bought in place of the lower plan, bought in the free month and not yet charged, and only
    // by a press whose words said so. Anything else with a live plan: they have a plan, after a read of Stripe.
    if (!(offer.replacesLowerPlan && (await waitingLowerPlanAlone(deps, input.clerkUserId, live)))) {
      const synced = await syncFromStripe(deps, customerId);
      return { kind: "have-plan", unlocked: synced.kind === "synced" && synced.standing !== null };
    }
  } else if (offer.replacesLowerPlan) {
    // The words said this takes the place of a plan, and Stripe holds no live plan: the record is behind. It is read
    // again, nothing is made, and the words for an account with no plan waiting come back, unticked.
    await syncFromStripe(deps, customerId);
    const plain = checkoutOfferFor(plan, input.early ? { ...input.early, firstPaymentAt: null, firstPaymentTier: null } : null, termsDay, { now: pressedAt, timeZone: input.timeZone });
    return plain === null ? { kind: "price-mismatch" } : wordsChangedFor(plan, plain, input.early, input.wordsVersion, termsDay, input.timeZone);
  }

  const now = deps.now();
  if ((await deps.store.recentConsentCount(input.clerkUserId, now)) >= MAX_CONSENTS_AN_HOUR) return { kind: "too-many" };

  const price = priceForPlan(await deps.stripe.activePrices(offer.lookupKey), { tier: plan.tier, interval: plan.interval, cents: offer.cents });
  if (price === null) return { kind: "price-mismatch" };

  const consentId = await deps.store.recordConsent({
    clerkUserId: input.clerkUserId,
    kind: CONSENT_KIND_NEW,
    tier: plan.tier,
    interval: plan.interval,
    amountCents: offer.cents,
    currency: STRIPE_CURRENCY,
    wordsVersion: offer.version,
    words: offer.text,
  });

  const params = buildCheckoutParams({
    customerId,
    clerkUserId: input.clerkUserId,
    priceId: price.id,
    consentId,
    origin: input.origin,
    returnPath: input.returnPath,
    now,
    firstPaymentAt: offer.firstPaymentAt,
  });
  const session = await deps.stripe.createCheckoutSession(params, `checkout:${consentId}`);
  await deps.store.attachCheckoutSession(consentId, session.id);

  // Older only, so two tabs racing can't close each other's: of two made in the same second, the lower id is the older.
  const open = await deps.stripe.openCheckoutSessions(customerId);
  const older = open.filter((other) => other.id !== session.id && (other.created < session.created || (other.created === session.created && other.id < session.id)));
  for (const other of older) {
    // One that was paid or closed a moment ago can't be closed again, and that is fine.
    await deps.stripe.expireCheckoutSession(other.id).catch(() => undefined);
  }

  return session.url === null ? { kind: "no-address" } : { kind: "go", url: session.url };
}
