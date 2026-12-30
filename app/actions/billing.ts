"use server";

/**
 * Server Actions for paying (Phase 29, BILL-02): starting a checkout, and reading the caller's own plan again on the
 * way back from Stripe's page. And for the Your plan page (plan 29-05, BILL-04 to BILL-06): what the caller's plan is,
 * and the address of Stripe's own page for their card, their bills or cancelling.
 *
 * **Who is always the session.** Each action awaits `auth()` first and takes no account, customer or plan id: the
 * account is the signed-in caller's own, and the Stripe customer is the one stored on that account's record
 * (`lib/db/ownership.test.ts` walks this file).
 *
 * **What the browser sends is checked, never trusted.** `startCheckout` takes which plan (a lookup key), the tick, the
 * version of the words that were shown and the page to come back to. Each arrives as `unknown`. The key is matched
 * against the four plans on offer, the tick must be exactly true, the version must be the one the server would show
 * this account now, and the page is matched against the app's own pages (`lib/billing/return-path.ts`). The site to
 * come back to is the browser's own Origin matched against a fixed list, never echoed. No price, amount or customer is
 * ever taken from the browser.
 *
 * **The server alone picks the price (Phase 30, D-03).** An early user inside the 60 days is sold a plan at the
 * founders' price, and everyone else at the normal one. Which it is comes from where the caller's own account record
 * stands, as the one reader answered it for this request (`resolveEntitlements().early`), and is handed to the checkout
 * by this file. The browser still sends one of the same four plan names and nothing about a price; a founders' key sent
 * as the plan is an unknown plan, as it always was. The words an early user is shown have a version of their own, so a
 * press that does not carry the version of the server's own offer is answered with the server's words, unticked.
 *
 * **The words name the Terms of Service by their date (Phase 30, D-17).** Every action that builds the window's words,
 * to show them or to check a yes against them, first reads the day on the Terms page's own Effective date line, on the
 * server (`readTermsDay`), and hands it to the code that builds them. The browser sends nothing about it: no action
 * gained a parameter. If the day cannot be read there are no words to agree to, so nothing is sold: the press is
 * answered "try again" before any yes is stored and before Stripe is asked for a page.
 *
 * **A plan bought in the free month (Phase 30, plan 30-11; D-24).** An early user who buys while their free month is
 * open gives a card that day and is first charged at the moment the free month ends. Whether a purchase is such a
 * purchase, and what that moment is, come from the caller's own record and the server's clock
 * (`lib/billing/checkout.ts`). `startCheckout` takes one thing more from the browser for it, as `unknown`: its time
 * zone, for writing the day of that first payment in the words as the shaper's own calendar reads it. It is cut down
 * to a zone's name (`zoneOf`) and handed to nothing but the day's formatter; a zone nobody knows is the server's own.
 * A different zone can only change the words, and words the server would not show are answered with the server's own.
 * `refreshMyPlan` answers the moment of that first payment beside the plan, read by the reader's own rule from the
 * caller's own record, so the note on the way back can say which day the plan starts.
 *
 * **Who is selling (Phase 30, D-19).** Both payment windows show every buyer the seller's legal name and full street
 * address before they pay. The two are the founder's own, kept in two server settings and read in one file
 * (`lib/seller-server.ts`); the address is his home, so it is sent to a browser only by `sellerLine`, as the answer to
 * a payment window a signed-in shaper has opened where payment is open, and is never part of a page. `sellerLine` takes
 * nothing, decides who may be answered by the same checks `startCheckout` makes before it sells (who is asking, that
 * payment is open, that there is a key, that the site is the app's own), reads the caller's own record once, asks
 * nothing of Stripe, writes nothing and is counted against no limit: the reads of a plan that a shaper coming back from
 * paying needs are theirs alone. A copy of the site whose settings are not there says so in development and goes on
 * working; a production build without them sells nothing: `startCheckout` and `startMoveUp` answer "try again" before
 * any yes is stored. The seller is no part of the stored words or their version, so a changed address asks nobody to
 * agree again.
 *
 * **Payment is open only where the new rules are on.** Each action asks the one reader (`requireEntitlements`) and
 * goes on only when its answer is live, so with the go-live switch off or at interim these actions do nothing at all.
 * They also need a Stripe key that may be used here (`lib/billing/stripe-client.ts`); without one, payment is not open.
 *
 * **Unlocking is not done here.** A checkout that is paid for unlocks nothing by itself: the plan is read from Stripe
 * on the server (`syncForOwner`) and the reader decides. `refreshMyPlan` is that read, for the page the shaper lands
 * on. Anyone can call it at any time; it can only ever write what Stripe says about the caller's own customer.
 *
 * **Reading a plan back is limited for each account.** `refreshMyPlan` asks Stripe on every call, so one account may
 * make it `PLAN_READ_LIMIT` times in `PLAN_READ_WINDOW_MS` and no more. A shaper coming back from paying uses five at
 * most, so nobody paying ever meets it. Once met, the answer comes from the account's own stored record instead: the
 * plan it holds, or "try again", and never that there is no plan. The count is kept in this server copy's memory, as
 * the Contact form's is (`lib/rate-limit/visitor-window.ts` says what that does and does not hold back).
 *
 * **The stamp, for other tabs and devices.** `myPlanStamp` answers a short text saying what plan the caller holds and
 * when that could change (`lib/billing/plan-return-rules.ts`). A tab that comes to the front asks for it and reads its
 * page again when it differs from the last one, so a plan bought on a phone shows on the computer without a reload. It
 * takes nothing from the browser, reads the caller's own record from the database, asks nothing of Stripe and writes
 * nothing.
 *
 * **Your plan (plan 29-05).** `readMyPlan` answers the one view the page draws (`lib/billing/plan-view.ts`), from the
 * caller's own row and nothing the browser sends. It asks Stripe first only when the stored copy is a minute old or
 * more, and only by `refreshMyPlan`'s own limited road, so a change it finds sends the founder's note like any other.
 * The view is also handed where the caller stands as an early user, as the one reader answered it for this request
 * (Phase 30, plan 30-04), so a shaper in the free month sees the free month with its two days and one past it sees the
 * last day half price can be started.
 * `openPortal` takes which of Stripe's pages is wanted and the page to come back to, both as `unknown`: the first is
 * matched against four words, the second against the app's own pages, and the site is the browser's Origin matched
 * against the fixed list. The customer and the plan are the caller's own row's and no other. The address it answers
 * lets its holder into that customer's card and bills for a few minutes, so it is made on the press, answered to the
 * caller alone and never stored or logged (`lib/billing/portal.ts`). Each account may ask for one `PORTAL_OPEN_LIMIT`
 * times in the same window as above.
 *
 * **Moving up (plan 29-06).** `moveUpOffer` answers what a press on the higher plan's button should open for the
 * caller: the move-up window with the server's own words, the first-purchase window, or Your plan. `startMoveUp` takes
 * the tick, the version of the words that were shown and the page to come back to, and answers the address of
 * Stripe's own page, opened straight on confirming the one change (`lib/billing/move-up.ts`). The browser names no
 * plan, no price and no amount in either: the plan is the caller's own at Stripe, the move is always to the higher
 * plan for the same period, and Stripe works out and shows the figure. Both also take the browser's time zone, as
 * `unknown`, for one thing only: writing the day the plan renews as the shaper's own calendar reads it, the way Your
 * plan does. A zone nobody knows is the server's own. The yes is stored before Stripe is asked for the page, and the
 * higher plan unlocks only when the one sync reads a paid bill. Each account may ask `MOVE_UP_ASK_LIMIT` times in the
 * same window as above.
 *
 * **An early user's move up (Phase 30, plan 30-04).** Both hand the move the two things the one reader answered for
 * this request and nothing from the browser: where the caller's own record stands as an early user, and whether the
 * account is held on the top plan for good. A lower plan at the early user's half price moves up at half price while
 * that account's 60 days are open and at the normal price once they are over, each in words that name the price
 * really charged; an account held for good is sold nothing. When the 60 days ended while the window stood open,
 * `startMoveUp` answers the normal-price words with `why: "price"` and the moment they ended, as `startCheckout` does.
 *
 * **The browser suite's stand-in for Stripe.** The suite runs signed out and must never send Stripe a request. Each
 * action hands a caller with NO session to its own stand-in function, and that function answers "sign in", exactly as
 * before, unless the suite's stand-in is in play (`lib/billing-stand-in-server.ts`: never in a production build, only
 * with the suite's flag, only for the suite's pretend shaper, only with its cookie). A signed-in caller never reaches
 * a stand-in. In play, a press is checked as a real one is (the plan, the tick, the words, the site and the page) and
 * is sent to the stand-in's own page in place of Stripe's, and a plan is read from the cookie's choice in place of
 * Stripe. A stand-in asks nothing of Stripe or the database and writes nothing (`lib/billing/billing-stand-in.test.ts`).
 *
 * Stripe, the database and the clock all come from `billingDepsForServer()`. A failure is logged as a fixed line and
 * the kind of error, never a message, a key or an id, and the caller is told to try again.
 */

import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { billingStandInForRequest } from "@/lib/billing-stand-in-server";
import { offeredPlanOf, type AgreementWords } from "@/lib/billing/billing-copy";
import {
  billingStandInAddress,
  billingStandInCheckout,
  billingStandInFacts,
  billingStandInLaunch,
  billingStandInPaymentOpen,
  billingStandInPortalAddress,
  billingStandInStanding,
  type BillingStandInChoice,
} from "@/lib/billing/billing-stand-in";
import { checkoutOfferFor, startCheckoutFor, wordsChangedFor, type WordsChanged } from "@/lib/billing/checkout";
import { moveUpOfferFor, moveUpOfferOf, pretendMoveUpPlans, startMoveUpFor } from "@/lib/billing/move-up";
import { planStamp } from "@/lib/billing/plan-return-rules";
import { fixedPlanView, planReadDue, planViewOf, portalPageOf, type PlanView } from "@/lib/billing/plan-view";
import { payPageFor, portalAddressFor, portalSessionParams } from "@/lib/billing/portal";
import { allowedOrigin, safeReturnPath } from "@/lib/billing/return-path";
import { billingDepsForServer } from "@/lib/billing/server-deps";
import { describeStripeError, moveUpStripeForServer, portalStripeForServer } from "@/lib/billing/stripe-client";
import { syncForOwner } from "@/lib/billing/sync";
import { readAccountEntitlement } from "@/lib/db/queries";
import { standInEarlyStanding, standInHeldForGood, standInPlanFacts } from "@/lib/early-user-server";
import { entitlementsOrThrow, requireEntitlements, resolveEntitlements } from "@/lib/entitlements-server";
import { foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding, paidStanding, type AccountRecord, type EarlyStanding } from "@/lib/entitlements/reader";
import type { PaidTierId, TierId } from "@/lib/entitlements/tier-table";
import { readTermsDay } from "@/lib/legal/read-document";
import { peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "@/lib/rate-limit/visitor-window";
import { sellerAnswer, type SellerAnswer } from "@/lib/seller-server";

/** What starting a checkout answers. Only `go` sends the browser anywhere. */
export type StartCheckoutResult =
  /** Send the browser to Stripe's page at this address. */
  | { kind: "go"; url: string }
  | { kind: "sign-in" }
  /** Payment is not open here: the new rules are not on, there is no usable key, or this is not the app's own site. */
  | { kind: "not-open" }
  /** They already have a plan. `unlocked` is false when it is waiting on a payment. */
  | { kind: "have-plan"; unlocked: boolean }
  /** Their last payment was never finished and Stripe has not closed it yet. Nothing was charged; try again in a few minutes. */
  | { kind: "unfinished" }
  /**
   * The words the window showed are not the ones the server would show this account now: a word changed, or the offer
   * did (Phase 30: the early user's price and the normal one have different words). The server's own words for its own
   * offer come back with their version, so the window can show them, unticked, and the shaper agrees to what the
   * server will store.
   *
   * `why` is `price` when what changed is the price: the 60 days in which an early user could start at half price ended
   * while the window stood open. `halfPriceEndedAt` is then the moment they ended, for the window to name the day in
   * the shaper's own time zone. Otherwise `why` is `words` and there is no moment.
   */
  | { kind: "words-changed"; words: AgreementWords | null; version: string; why: "price" | "words"; halfPriceEndedAt: string | null }
  | { kind: "not-agreed" }
  | { kind: "too-many" }
  /**
   * An early user's plan by the month, bought in the free month, whose first payment's date Stripe would refuse on
   * this one day (plan 30-11, D-24). Nothing was agreed to or charged; the window says to try again in a few hours or
   * choose by the year.
   */
  | { kind: "not-yet" }
  | { kind: "try-again" };

/** What reading the caller's plan again answers. */
export type RefreshPlanResult =
  | { kind: "sign-in" }
  | { kind: "not-open" }
  /**
   * A paid plan is in force, on this tier. `firstPaymentAt` is an instant, as text, only for a plan bought in the free
   * month whose first payment is still ahead (D-24): the moment it is taken. Null for every other plan.
   */
  | { kind: "plan"; tier: PaidTierId; firstPaymentAt: string | null }
  /** No paid plan is in force yet. On the way back from paying, the page asks again in a moment. */
  | { kind: "no-plan" }
  | { kind: "try-again" };

/** What asking for the stamp answers. Only `stamp` says anything about a plan. */
export type PlanStampResult =
  | { kind: "stamp"; stamp: string }
  | { kind: "sign-in" }
  /** The new rules are not on here, so there is no plan to watch. */
  | { kind: "not-open" }
  | { kind: "try-again" };

/** What reading the caller's plan for the Your plan page answers: the one view to draw, or that nobody is signed in. */
export type MyPlanResult = { kind: "sign-in" } | PlanView;

/** What a press on one of Your plan's buttons answers. Only `go` sends the browser anywhere. */
export type OpenPortalResult =
  /** Send the browser to Stripe's page at this address. */
  | { kind: "go"; url: string }
  | { kind: "sign-in" }
  | { kind: "not-open" }
  /** The account has no customer at Stripe, or no plan that can be cancelled. */
  | { kind: "no-plan" }
  | { kind: "try-again" };

/** What asking about a move up answers. Only `move-up` carries words to agree to. */
export type MoveUpOfferResult =
  /** The caller's plan can move up. The window shows these words, and sends this version back with the yes. */
  | { kind: "move-up"; words: AgreementWords; wordsVersion: string }
  /**
   * No plan is paid for, so the higher plan is bought as any plan is. `beforeFirstCharge` is set, and only then, when
   * the caller holds the lower plan, bought in their free month and not yet charged (plan 30-12): the higher plan is
   * bought in its place, and a window that only wanted to look opens Your plan.
   */
  | { kind: "buy"; beforeFirstCharge?: true }
  /** A plan is paid for and can't move up from here. Your plan says how it stands. */
  | { kind: "your-plan" }
  | { kind: "sign-in" }
  | { kind: "not-open" }
  | { kind: "try-again" };

/** What starting a move up answers. Only `go` sends the browser anywhere. */
export type StartMoveUpResult =
  /** Send the browser to Stripe's page at this address, opened on confirming the change. */
  | { kind: "go"; url: string }
  /** The plan can't move up (any more). Your plan says how it stands. */
  | { kind: "your-plan" }
  /**
   * The words the window showed are not the ones the server would show now. Its own come back, to be agreed to.
   * `why` is `price` only when the press was for the half-price move and the caller's 60 days have since ended;
   * `halfPriceEndedAt` is then the moment they ended, as text, for the window to name the day.
   */
  | { kind: "words-changed"; words: AgreementWords; wordsVersion: string; why: "price" | "words"; halfPriceEndedAt: string | null }
  | { kind: "not-agreed" }
  | { kind: "too-many" }
  | { kind: "sign-in" }
  | { kind: "not-open" }
  | { kind: "try-again" };

/**
 * What a payment window is told about who is selling. Only `seller` carries a name or an address; `not-set` is a
 * development copy with no settings, and `missing` is a built site with none, which sells nothing.
 */
export type SellerLineResult = SellerAnswer | { kind: "sign-in" } | { kind: "not-open" };

/** True when the caller's plan could be read and the new rules are on. False for off and interim; a throw for unreadable. */
async function paymentIsOpen(): Promise<boolean> {
  return (await requireEntitlements()).live;
}

/**
 * What the server itself read about the caller, for a purchase: whether payment is open (as `paymentIsOpen` says it),
 * where their own account record stands as an early user, and whether the account is held on the top tier for good
 * (the site owner's own, and any account given a plan with no end date, which are never sold a plan: D-21). A throw
 * when the record could not be read, exactly as `requireEntitlements` throws. All of it is the one reader's answer for
 * this request; nothing here comes from the browser.
 */
async function buyerOnRecord(): Promise<{ open: boolean; early: EarlyStanding | null; heldForGood: boolean }> {
  const resolved = await resolveEntitlements();
  return { open: entitlementsOrThrow(resolved).live, early: resolved.early ?? null, heldForGood: resolved.heldForGood === true };
}

/** How many times one account may have its plan read from Stripe inside the window below. See the header. */
const PLAN_READ_LIMIT = 30;
/** Ten minutes. */
const PLAN_READ_WINDOW_MS = 10 * 60 * 1000;
/** Each account's counted reads still inside the window. Held in this server copy's memory alone. */
const planReads: VisitorWindowStore = new Map();

/** How many times one account may ask for one of Stripe's own pages inside the same window. See the header. */
const PORTAL_OPEN_LIMIT = 20;
/** Each account's counted asks for a page still inside the window. */
const portalOpens: VisitorWindowStore = new Map();
/** Each account's counted looks for a bill to pay still inside the window, under the limit on reading a plan. */
const billLooks: VisitorWindowStore = new Map();

/** Counts one more for an account inside the window, and answers true; or answers false, counting nothing, at the limit. */
function countedFor(store: VisitorWindowStore, userId: string, limit: number): boolean {
  const nowMs = Date.now();
  if (!peekVisitorWindow({ store, key: userId, nowMs, limit, windowMs: PLAN_READ_WINDOW_MS }).allowed) return false;
  recordVisitorHit({ store, key: userId, nowMs, windowMs: PLAN_READ_WINDOW_MS });
  return true;
}

/** How many times one account may ask about, or start, a move up inside the same window. See the header. */
const MOVE_UP_ASK_LIMIT = 20;
/** Each account's counted asks about a move up still inside the window. */
const moveUpAsks: VisitorWindowStore = new Map();

/**
 * The time zone a browser named, for writing a day, or undefined for anything that is not shaped like one. It is only
 * ever handed to the day's formatter, which falls back to the server's own zone for a name it does not know.
 */
function zoneOf(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9_+\-/]{1,64}$/.test(value) ? value : undefined;
}

/**
 * True when the account's latest bill is open and has a page of its own to pay it on. Stripe is asked, under the
 * account's own limit; past it, and on any failure, the answer is no and the page offers the card alone.
 */
async function billToPay(userId: string, stripeCustomerId: string | null): Promise<boolean> {
  const portal = portalStripeForServer();
  if (portal === null || stripeCustomerId === null) return false;
  if (!countedFor(billLooks, userId, PLAN_READ_LIMIT)) return false;
  try {
    return (await payPageFor({ portal }, stripeCustomerId)) !== null;
  } catch (error) {
    console.error("billing: a bill to pay could not be looked for:", describeStripeError(error));
    return false;
  }
}

/**
 * The answer that tells the window the words have changed: the words and the version of the server's own offer, and
 * whether it is the price that changed, with the moment half price ended when it is.
 */
function wordsChanged(answer: WordsChanged): StartCheckoutResult {
  return { kind: "words-changed", words: answer.words, version: answer.version, why: answer.why, halfPriceEndedAt: answer.halfPriceEndedAt };
}

/**
 * When a plan bought in the free month is first paid for, as a text instant, while that is still ahead: the reader's
 * own answer for one record at `now` (D-24). Null for every other plan and for no record.
 */
function firstPaymentIn(record: AccountRecord | null, now: Date): string | null {
  return earlyStanding(record, now)?.firstPaymentAt?.toISOString() ?? null;
}

/**
 * The plan the account's own stored record holds, for a caller who has met the limit on reading Stripe. Never "no
 * plan": the record can be a moment behind Stripe, so with no plan in it the answer is to try again.
 */
async function storedPlan(userId: string): Promise<RefreshPlanResult> {
  try {
    const now = new Date();
    const record = await readAccountEntitlement(userId);
    const standing = paidStanding(record, now);
    return standing === null ? { kind: "try-again" } : { kind: "plan", tier: standing.tier, firstPaymentAt: firstPaymentIn(record, now) };
  } catch {
    return { kind: "try-again" };
  }
}

/**
 * `startCheckout` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * press is checked as a real one is and sent to the stand-in's own page in place of Stripe's. See the header.
 *
 * The words it must carry are the ones of the offer the real road's own rule (`checkoutOfferFor`) makes the pretend
 * shaper: the early user's words where the launch moment the cookie names leaves the 60 days open, and the normal
 * words otherwise (Phase 30). In the pretend shaper's free month those words name the day of the first payment, for
 * the zone the browser named (plan 30-11).
 *
 * One answer of the real road is never given here: `not-yet`, for a first payment's date Stripe would refuse. It is a
 * question about Stripe, which this road never asks, and it turns on the calendar day, so asking it here would make
 * the browser suite pass or fail by the date it is run on. `lib/billing/checkout.test.ts` holds it on the real road.
 */
async function standInCheckout(lookupKey: unknown, agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown): Promise<StartCheckoutResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let held: Awaited<ReturnType<typeof requireEntitlements>>;
  try {
    held = await requireEntitlements();
  } catch {
    return { kind: "try-again" };
  }
  if (!held.live || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  // The offer the server would make this pretend shaper now, for the plan pressed, in words that name the Terms by the
  // day read from their own page. Null for a plan nobody offers, and with no day.
  const now = new Date();
  const plan = offeredPlanOf(lookupKey);
  const early = standInEarlyStanding(choice, held.tier, now);
  const termsDay = await readTermsDay();
  const offer = plan === null ? null : checkoutOfferFor(plan, early, termsDay, { now, timeZone: zoneOf(timeZone) });

  const said = billingStandInCheckout({ lookupKey, agreed, wordsVersion, choice, offerVersion: offer?.version });
  if (said === "unknown-plan" || plan === null) return { kind: "not-open" };
  // A pretend shaper held on the top tier plays an account held for good, which is never sold a plan: answered as the
  // real road answers one, right after the plan is known and before the yes is looked at (D-21).
  if (standInHeldForGood(choice, held.tier, now)) return { kind: "have-plan", unlocked: true };
  if (said === "not-agreed") return { kind: "not-agreed" };
  // No day to name the Terms by, or a price list that could not stand behind an offer: nothing is sold, as on the real
  // road.
  if (offer === null) return { kind: "try-again" };
  switch (said) {
    case "unfinished":
      return { kind: "unfinished" };
    case "words-changed":
      return wordsChanged(wordsChangedFor(plan, offer, early, wordsVersion, termsDay, zoneOf(timeZone)));
    case "go":
      return { kind: "go", url: billingStandInAddress(origin, safeReturnPath(returnTo)) };
  }
}

/**
 * `refreshMyPlan` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * plan is what the stand-in's cookie says Stripe holds, by the reader's own rule, and the moment of a first payment
 * still ahead is the reader's own answer for the pretend record. See the header.
 */
async function standInPlan(): Promise<RefreshPlanResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let held: Awaited<ReturnType<typeof requireEntitlements>>;
  try {
    held = await requireEntitlements();
  } catch {
    return { kind: "try-again" };
  }
  if (!held.live || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  const now = new Date();
  const standing = billingStandInStanding(choice, now);
  if (standing === null) return { kind: "no-plan" };
  return { kind: "plan", tier: standing.tier, firstPaymentAt: standInEarlyStanding(choice, held.tier, now)?.firstPaymentAt?.toISOString() ?? null };
}

/**
 * `myPlanStamp` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * stamp is made from what the stand-in's cookie says Stripe holds. See the header.
 */
async function standInStamp(): Promise<PlanStampResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    return { kind: "try-again" };
  }
  if (!open || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  const now = new Date();
  const tier = billingStandInStanding(choice, now)?.tier ?? "free";
  return { kind: "stamp", stamp: planStamp(tier, { grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now) }, now) };
}

/**
 * `readMyPlan` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * view is made from what the stand-in's cookie says Stripe holds, by the page's own rule. For a choice that is not an
 * early user, the tier the suite's pretend shaper is drawn as stands for the account's grant, so a tier held with no
 * plan paid for reads as a given one. For an early user the grant is only ever the top tier held for good, and the
 * view is handed where that pretend shaper stands, so a free month reads as a free month (`standInPlanFacts`). A failed
 * card and a stopped plan are played as having a bill to pay. See the header.
 */
async function standInMyPlan(): Promise<MyPlanResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let held: Awaited<ReturnType<typeof requireEntitlements>>;
  try {
    held = await requireEntitlements();
  } catch {
    return fixedPlanView("unreadable");
  }
  if (!held.live || !billingStandInPaymentOpen(choice)) return fixedPlanView("not-open");

  const now = new Date();
  const facts = standInPlanFacts(choice, held.tier, now);
  const view = planViewOf(facts.row, facts.grant, now, facts.early);
  return view.kind === "card-failed" || view.kind === "stopped" ? { ...view, payPage: true } : view;
}

/**
 * `openPortal` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * press is checked as a real one is (which page, the site, the page to come back to, and whether the plan the cookie
 * names has such a page at all) and sent to the stand-in's own page in place of Stripe's. See the header.
 */
async function standInPortal(page: unknown, returnTo: unknown): Promise<OpenPortalResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    return { kind: "try-again" };
  }
  if (!open || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  const wanted = portalPageOf(page);
  if (wanted === null) return { kind: "try-again" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  // The real road's own rule for whether there is anything to open, asked of the plan the cookie names.
  const facts = billingStandInFacts(choice, new Date());
  const pretend = facts.paidStatus === null ? null : "stand-in";
  const row = { stripeCustomerId: pretend, stripeSubscriptionId: pretend, paidStatus: facts.paidStatus, paidCancelAt: facts.paidCancelAt };
  if (portalSessionParams({ page: wanted, row, setupId: "stand-in", returnUrl: origin }) === null) return { kind: "no-plan" };

  return { kind: "go", url: billingStandInPortalAddress(origin, safeReturnPath(returnTo)) };
}

/**
 * What the stand-in's pretend shaper is offered for a move up at `now`, by the real road's own rule
 * (`moveUpOfferOf`). A choice with a launch moment is a pretend early user: its paid plan is on the early user's half
 * price, and where it stands is the reader's own answer for the pretend record (`standInEarlyStanding`). Every other
 * choice is on the normal prices with no standing, exactly as before there were early users. A pretend shaper held on
 * the top plan plays an account held for good, which is sold nothing: a plan it pays for is never moved (D-21).
 * `termsDay` is the day the Terms are dated, read by the caller from their own page: the move's words name them by it.
 */
function standInMoveUpOfferAt(
  choice: BillingStandInChoice,
  heldTier: TierId,
  timeZone: unknown,
  now: Date,
  termsDay: string | null,
): ReturnType<typeof moveUpOfferOf> {
  const launch = billingStandInLaunch(choice, now);
  const early = standInEarlyStanding(choice, heldTier, now);
  // A pretend plan bought in the free month and not yet charged carries its first payment's moment, and is judged by
  // the same one rule as a real one (plan 30-12): the pretend launch moment, its free month's end and this moment.
  const pretend = pretendMoveUpPlans(billingStandInFacts(choice, now), launch === null ? "normal" : "founders", early?.firstPaymentAt ?? null);
  const offer = moveUpOfferOf(pretend.plans, pretend.prices, termsDay, zoneOf(timeZone), early, {
    launchAt: launch,
    freeMonthEnds: foundingDates(launch)?.freeUntil ?? null,
    now,
  });
  // Held on the top plan for good: a plan the pretend shaper pays for is never moved, and with no plan there is
  // nothing to move, exactly as on the real road.
  if (offer.kind !== "buy" && standInHeldForGood(choice, heldTier, now)) return { kind: "your-plan", standing: "not-good" };
  return offer;
}

/**
 * `moveUpOffer` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * plan the cookie names is judged by the real road's own rule: the paid-up choices on the lower plan are offered the
 * move (an early user's at the price that account is owed), no plan may buy, and every other choice is sent to Your
 * plan. See the header.
 */
async function standInMoveUpOffer(timeZone: unknown): Promise<MoveUpOfferResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let held: Awaited<ReturnType<typeof requireEntitlements>>;
  try {
    held = await requireEntitlements();
  } catch {
    return { kind: "try-again" };
  }
  if (!held.live || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  const offer = standInMoveUpOfferAt(choice, held.tier, timeZone, new Date(), await readTermsDay());
  if (offer.kind === "move-up") return { kind: "move-up", words: offer.words, wordsVersion: offer.wordsVersion };
  // The plan could move, and there is no day to name the Terms by: no words, so nothing is offered.
  if (offer.kind === "no-terms-day") return { kind: "try-again" };
  if (offer.kind === "buy" && offer.beforeFirstCharge === true) return { kind: "buy", beforeFirstCharge: true };
  return { kind: offer.kind };
}

/**
 * `startMoveUp` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * press is checked as a real one is (the tick, whether the plan the cookie names can move up, the words, the site and
 * the page) and sent to the stand-in's own page in place of Stripe's. See the header.
 */
async function standInMoveUp(agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown): Promise<StartMoveUpResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let held: Awaited<ReturnType<typeof requireEntitlements>>;
  try {
    held = await requireEntitlements();
  } catch {
    return { kind: "try-again" };
  }
  if (!held.live || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  if (agreed !== true) return { kind: "not-agreed" };
  const offer = standInMoveUpOfferAt(choice, held.tier, timeZone, new Date(), await readTermsDay());
  // No day to name the Terms by: there are no words to agree to, so nothing is started, as on the real road.
  if (offer.kind === "no-terms-day") return { kind: "try-again" };
  if (offer.kind !== "move-up") return { kind: "your-plan" };
  // A stand-in's words only ever differ as words: the suite cannot make the 60 days end under an open window.
  if (wordsVersion !== offer.wordsVersion) {
    return { kind: "words-changed", words: offer.words, wordsVersion: offer.wordsVersion, why: "words", halfPriceEndedAt: null };
  }

  return { kind: "go", url: billingStandInAddress(origin, safeReturnPath(returnTo)) };
}

/**
 * `sellerLine` for a caller with no session: "sign in", unless the browser suite's stand-in is in play. In play, the
 * pretend shaper is answered as a signed-in one is: not open where payment is not open, and otherwise what this
 * server's own two settings hold, through the same reader. The suite's server is given made-up values of its own
 * (`playwright.config.ts`), so nothing a run draws or saves can be a real name or address. See the header.
 */
async function standInSellerLine(): Promise<SellerLineResult> {
  const choice = await billingStandInForRequest();
  if (choice === null) return { kind: "sign-in" };

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    // The pretend shaper's plan can't be read: a window that can't show the seller sells nothing.
    return { kind: "missing" };
  }
  if (!open || !billingStandInPaymentOpen(choice)) return { kind: "not-open" };

  return sellerAnswer();
}

export async function startCheckout(lookupKey: unknown, agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown): Promise<StartCheckoutResult> {
  const { userId } = await auth();
  if (!userId) return standInCheckout(lookupKey, agreed, wordsVersion, returnTo, timeZone);

  let buyer: Awaited<ReturnType<typeof buyerOnRecord>>;
  try {
    buyer = await buyerOnRecord();
  } catch {
    // Their plan could not be read. Nothing is sold on a guess.
    return { kind: "try-again" };
  }
  if (!buyer.open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  if (deps === null) return { kind: "not-open" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  // A built site that has no seller to show sells nothing (D-19): its window says try again where the box would be,
  // and a press that reaches here anyway is refused before any yes is stored and before Stripe is asked for a page.
  if (sellerAnswer().kind === "missing") {
    console.error("billing: the seller's name and address are not set on this site, so nothing was sold");
    return { kind: "try-again" };
  }

  try {
    const outcome = await startCheckoutFor(deps, {
      clerkUserId: userId,
      lookupKey,
      agreed,
      wordsVersion,
      origin,
      returnPath: safeReturnPath(returnTo),
      // Where the account's own record stands as an early user, and whether it is held on the top tier for good, as
      // the server read them. Never the browser's word.
      early: buyer.early,
      heldForGood: buyer.heldForGood,
      // The day the Terms of Service are dated, read on the server from their own page: the words name them by it.
      termsDay: await readTermsDay(),
      // Where the shaper is, for writing the day of a first payment that waits (D-24). Nothing else reads it.
      timeZone: zoneOf(timeZone),
    });
    switch (outcome.kind) {
      case "go":
        return { kind: "go", url: outcome.url };
      case "have-plan":
        return { kind: "have-plan", unlocked: outcome.unlocked };
      case "no-terms-day":
        console.error("billing: the Terms' day could not be read, so there were no words to agree to and nothing was sold");
        return { kind: "try-again" };
      case "not-agreed":
      case "too-many":
      case "unfinished":
      case "not-yet":
        return { kind: outcome.kind };
      case "words-changed":
        return wordsChanged(outcome);
      case "unknown-plan":
        return { kind: "not-open" };
      case "price-mismatch":
        console.error("billing: Stripe's price for a plan is not the one the server offers, so nothing was sold");
        return { kind: "try-again" };
      case "no-address":
        console.error("billing: Stripe made a checkout and gave no address for it");
        return { kind: "try-again" };
    }
  } catch (error) {
    console.error("billing: a checkout could not be started:", describeStripeError(error));
    return { kind: "try-again" };
  }
}

export async function refreshMyPlan(): Promise<RefreshPlanResult> {
  const { userId } = await auth();
  if (!userId) return standInPlan();

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    return { kind: "try-again" };
  }
  if (!open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  if (deps === null) return { kind: "not-open" };

  // One account, so many reads of Stripe in a while: past that, the account's own record answers.
  const nowMs = Date.now();
  if (!peekVisitorWindow({ store: planReads, key: userId, nowMs, limit: PLAN_READ_LIMIT, windowMs: PLAN_READ_WINDOW_MS }).allowed) return storedPlan(userId);
  recordVisitorHit({ store: planReads, key: userId, nowMs, windowMs: PLAN_READ_WINDOW_MS });

  try {
    const synced = await syncForOwner(deps, userId);
    if (synced.kind !== "synced" || synced.standing === null) return { kind: "no-plan" };
    return { kind: "plan", tier: synced.standing.tier, firstPaymentAt: await firstPaymentOf(userId) };
  } catch (error) {
    console.error("billing: a plan could not be read from Stripe:", describeStripeError(error));
    return { kind: "try-again" };
  }
}

/**
 * When the caller's own plan is first paid for, read from their own record just after Stripe was (D-24). A record
 * that can't be read answers none: the plan is in force either way, and the note then says what every buyer reads.
 */
async function firstPaymentOf(userId: string): Promise<string | null> {
  try {
    return firstPaymentIn(await readAccountEntitlement(userId), new Date());
  } catch {
    return null;
  }
}

/**
 * The stamp of the caller's own plan: what they hold and when that could change, as one short text. Read from their
 * own record and nothing else; nothing is asked of Stripe and nothing is written. See the header.
 */
export async function myPlanStamp(): Promise<PlanStampResult> {
  const { userId } = await auth();
  if (!userId) return standInStamp();

  let entitlements: Awaited<ReturnType<typeof requireEntitlements>>;
  try {
    entitlements = await requireEntitlements();
  } catch {
    return { kind: "try-again" };
  }
  if (!entitlements.live) return { kind: "not-open" };

  try {
    return { kind: "stamp", stamp: planStamp(entitlements.tier, await readAccountEntitlement(userId), new Date()) };
  } catch {
    return { kind: "try-again" };
  }
}

/**
 * The caller's own plan, as the one view the Your plan page draws. Stripe is asked first only when the stored copy is
 * a minute old or more, by `refreshMyPlan`'s own limited road; whatever that answers, the view is made from the
 * caller's own record. See the header.
 */
export async function readMyPlan(): Promise<MyPlanResult> {
  const { userId } = await auth();
  if (!userId) return standInMyPlan();

  // Whether payment is open, and where the caller's own record stands as an early user: the one reader's answer.
  let onRecord: Awaited<ReturnType<typeof buyerOnRecord>>;
  try {
    onRecord = await buyerOnRecord();
  } catch {
    return fixedPlanView("unreadable");
  }
  if (!onRecord.open) return fixedPlanView("not-open");

  const deps = billingDepsForServer();
  if (deps === null) return fixedPlanView("not-open");

  try {
    let row = await deps.store.rowOfOwner(userId);
    if (row !== null && row.stripeCustomerId !== null && planReadDue(row.billingSyncedAt, deps.now())) {
      await refreshMyPlan();
      row = await deps.store.rowOfOwner(userId);
    }
    const view = planViewOf(row, await readAccountEntitlement(userId), deps.now(), onRecord.early);
    if (view.kind !== "card-failed" && view.kind !== "stopped") return view;
    return { ...view, payPage: await billToPay(userId, row?.stripeCustomerId ?? null) };
  } catch (error) {
    console.error("billing: a plan could not be read for Your plan:", describeStripeError(error));
    return fixedPlanView("unreadable");
  }
}

/**
 * The address of one of Stripe's own pages for the caller's own plan: the card, the bills, cancelling, or paying what
 * is owed. Made on the press and answered to the caller alone. See the header.
 */
export async function openPortal(page: unknown, returnTo: unknown): Promise<OpenPortalResult> {
  const { userId } = await auth();
  if (!userId) return standInPortal(page, returnTo);

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    return { kind: "try-again" };
  }
  if (!open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  const portal = portalStripeForServer();
  if (deps === null || portal === null) return { kind: "not-open" };

  const wanted = portalPageOf(page);
  if (wanted === null) return { kind: "try-again" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  // One account, so many of Stripe's pages asked for in a while.
  if (!countedFor(portalOpens, userId, PORTAL_OPEN_LIMIT)) return { kind: "try-again" };

  try {
    const row = await deps.store.rowOfOwner(userId);
    return await portalAddressFor({ portal }, { page: wanted, row, origin, returnPath: safeReturnPath(returnTo) });
  } catch (error) {
    console.error("billing: one of Stripe's pages could not be opened:", describeStripeError(error));
    return { kind: "try-again" };
  }
}

/**
 * What a press on the higher plan's button should open for the caller: the move-up window with the server's own
 * words, the first-purchase window, or Your plan. Read from Stripe for the caller's own customer; nothing is written
 * and no page of Stripe's is opened. See the header.
 */
export async function moveUpOffer(timeZone: unknown): Promise<MoveUpOfferResult> {
  const { userId } = await auth();
  if (!userId) return standInMoveUpOffer(timeZone);

  // What the server itself read about the caller: whether payment is open, where they stand as an early user, and
  // whether the account is held on the top plan for good. A record that could not be read offers nothing.
  let buyer: Awaited<ReturnType<typeof buyerOnRecord>>;
  try {
    buyer = await buyerOnRecord();
  } catch {
    return { kind: "try-again" };
  }
  if (!buyer.open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  const moveUp = moveUpStripeForServer();
  if (deps === null || moveUp === null) return { kind: "not-open" };

  // One account, so many asks of Stripe in a while.
  if (!countedFor(moveUpAsks, userId, MOVE_UP_ASK_LIMIT)) return { kind: "try-again" };

  try {
    const offer = await moveUpOfferFor(
      { billing: deps, moveUp },
      { clerkUserId: userId, timeZone: zoneOf(timeZone), early: buyer.early, heldForGood: buyer.heldForGood, termsDay: await readTermsDay() },
    );
    switch (offer.kind) {
      case "move-up":
        return { kind: "move-up", words: offer.words, wordsVersion: offer.wordsVersion };
      case "buy":
        // The lower plan, bought in the free month and not yet charged: the higher plan is bought in its place.
        return offer.beforeFirstCharge === true ? { kind: "buy", beforeFirstCharge: true } : { kind: "buy" };
      case "your-plan":
        return { kind: offer.kind };
      case "no-terms-day":
        console.error("billing: the Terms' day could not be read, so there were no words to show and no move up was offered");
        return { kind: "try-again" };
      case "price-mismatch":
        console.error("billing: Stripe's price for a plan is not the app's own figure for it, so no move up was offered");
        return { kind: "try-again" };
    }
  } catch (error) {
    console.error("billing: a move up could not be looked into:", describeStripeError(error));
    return { kind: "try-again" };
  }
}

/**
 * Starts the caller's own plan moving up to the higher plan for the same period: stores their yes, then answers the
 * address of Stripe's own page, opened on confirming that one change. Nothing is charged until they confirm there, and
 * the higher plan unlocks only once Stripe says the bill is paid. See the header.
 */
export async function startMoveUp(agreed: unknown, wordsVersion: unknown, returnTo: unknown, timeZone: unknown): Promise<StartMoveUpResult> {
  const { userId } = await auth();
  if (!userId) return standInMoveUp(agreed, wordsVersion, returnTo, timeZone);

  let buyer: Awaited<ReturnType<typeof buyerOnRecord>>;
  try {
    buyer = await buyerOnRecord();
  } catch {
    // Their plan could not be read. Nothing is sold on a guess.
    return { kind: "try-again" };
  }
  if (!buyer.open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  const moveUp = moveUpStripeForServer();
  if (deps === null || moveUp === null) return { kind: "not-open" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  // A built site that has no seller to show sells nothing (D-19), as at a first purchase: refused before any yes is
  // stored, before Stripe is asked for a page, and before the press is counted.
  if (sellerAnswer().kind === "missing") {
    console.error("billing: the seller's name and address are not set on this site, so no move up was started");
    return { kind: "try-again" };
  }

  // One account, so many asks of Stripe in a while.
  if (!countedFor(moveUpAsks, userId, MOVE_UP_ASK_LIMIT)) return { kind: "too-many" };

  try {
    const outcome = await startMoveUpFor(
      { billing: deps, moveUp },
      {
        clerkUserId: userId,
        agreed,
        wordsVersion,
        origin,
        returnPath: safeReturnPath(returnTo),
        timeZone: zoneOf(timeZone),
        // The server's own read of the caller's record for this request, never anything the browser sent.
        early: buyer.early,
        heldForGood: buyer.heldForGood,
        // The day the Terms of Service are dated, read on the server from their own page.
        termsDay: await readTermsDay(),
      },
    );
    switch (outcome.kind) {
      case "go":
        return { kind: "go", url: outcome.url };
      case "words-changed":
        return { kind: "words-changed", words: outcome.words, wordsVersion: outcome.wordsVersion, why: outcome.why, halfPriceEndedAt: outcome.halfPriceEndedAt };
      case "not-agreed":
      case "too-many":
        return { kind: outcome.kind };
      case "buy":
      case "your-plan":
        // No plan to move, or one that can't move from here: Your plan says how things stand.
        return { kind: "your-plan" };
      case "no-terms-day":
        console.error("billing: the Terms' day could not be read, so there were no words to agree to and no move up was started");
        return { kind: "try-again" };
      case "price-mismatch":
        console.error("billing: Stripe's price for a plan is not the app's own figure for it, so no move up was started");
        return { kind: "try-again" };
      case "no-setup":
        console.error("billing: Stripe has no one setup for this plan's move up, so no move up was started");
        return { kind: "try-again" };
      case "no-address":
        console.error("billing: Stripe made a move-up page and gave no address for it");
        return { kind: "try-again" };
    }
  } catch (error) {
    console.error("billing: a move up could not be started:", describeStripeError(error));
    return { kind: "try-again" };
  }
}

/**
 * Who is selling, for a payment window the caller has open: the seller's legal name and full street address as this
 * server's two settings hold them (D-19). Answered only to a signed-in caller where payment is open, by the same checks
 * `startCheckout` makes before it sells; everyone else is told to sign in or that payment is not open, and is handed
 * no name and no address. It takes nothing from the browser, reads the caller's own record once, asks nothing of
 * Stripe, writes nothing and is counted against no limit. Anything that goes wrong is answered as missing, so the
 * window sells nothing. See the header.
 */
export async function sellerLine(): Promise<SellerLineResult> {
  const { userId } = await auth();
  if (!userId) return standInSellerLine();

  try {
    if (!(await paymentIsOpen())) return { kind: "not-open" };

    const deps = billingDepsForServer();
    if (deps === null) return { kind: "not-open" };

    const origin = allowedOrigin((await headers()).get("origin"));
    if (origin === null) return { kind: "not-open" };

    return sellerAnswer();
  } catch {
    // One fixed sentence: never the error, which could carry the account's id, and never a setting's value.
    console.error("billing: the seller's line could not be answered, so the window was told to try again");
    return { kind: "missing" };
  }
}
