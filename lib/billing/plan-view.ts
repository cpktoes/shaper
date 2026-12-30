/**
 * What the Your plan page says (Phase 29, plan 29-05; D-03, D-05, D-06): the facts the account record keeps about a
 * shaper's plan, turned into one view for the page to draw.
 *
 * **One view at a time.** Whatever the record holds, the page shows exactly one of these:
 *
 * - `paid`: a plan that renews. Its name, its price and the day it renews. On the lower paid plan it also says the
 *   plan can move up to the higher one (plan 29-06).
 * - `ending`: a plan that was cancelled and is still in force. The day it stops.
 * - `card-failed`: a plan whose card failed inside the fourteen days it is kept for (D-06). The day to fix it by.
 * - `stopped`: a plan whose card was not fixed in those days, which Stripe has not yet cancelled. Paying brings it back.
 * - `none`: no paid plan. `ended` says whether there was one that has ended, and then `name` is that plan's.
 * - `granted`: a tier given by Shaper Assistant, with no plan paid for. Its end day, or none.
 * - `free-month`: an early user's free month (Phase 30, D-05): the lower paid plan for nothing, with no plan at
 *   Stripe, the day it ends and the last day a plan can be started at half price.
 * - `unreadable`: the copy of the plan can't be trusted just now, so nothing is claimed either way.
 * - `not-open`: payment is not switched on here.
 *
 * **Whether a plan is in force is not decided here.** That is `paidStanding` in `lib/entitlements/reader.ts`, the one
 * rule the whole app unlocks by, and this file asks it. So the page can never say a plan is on while the app has it
 * off, or the other way round (`plan-view.test.ts` holds the two equal across every state and every day).
 *
 * **A paid plan is shown before a grant.** An account with both sees the plan it pays for, since that is the one with
 * a card, a renewal day and a cancel button. A plan that has ended gives way to a grant that is still in force.
 *
 * **The price is the one the plan really charges** (Phase 30, D-15). The record holds the figure on the plan's own
 * price at Stripe, and the price line is that figure: an early user on a half-price plan reads half, never the tier
 * table's. A record synced before the figure was stored holds none, and then the tier table's price is shown, as it
 * always was. `halfPrice` says the plan is charged less than the table's price for its own tier and period.
 *
 * **The free month** (Phase 30, D-05, D-12). `planViewOf` may be handed where an early user stands (`earlyStanding`,
 * the reader's own rule) as a fourth thing. It is optional, and with none every view is exactly what it was. With one,
 * an early user on no paid plan and no grant sees the free month while it runs, with its end and the last day of half
 * price, and after it the free plan's view goes on carrying the last day of half price until that day has passed. A
 * plan that is paid for, a plan with a payment owed and a grant in force are each shown as they always were, and carry
 * neither day. Each day is checked against the view's own clock, so a day that has passed is never shown.
 *
 * **A plan bought in the free month** (plan 30-11, D-24) is a paid plan from the day it is bought, though its first
 * payment waits for the free month's end. Its view is `paid` (or `ending`, where it was cancelled first), and it
 * carries that payment's moment (`firstPaymentAt`) for as long as it is ahead, read from where the early user stands
 * and never worked out here. The page then says when the first payment is where it would have said when the plan
 * renews. Once the moment has come the view carries none, and the page says the renewal's day as for any plan.
 *
 * **Days.** A view carries instants, as text, and never a day already written out: the page writes the day in the
 * shaper's own time zone (`planDayText`). A last day (an ending plan's, a grant's, a fix-by day) is the day of the
 * last instant the plan still stands, so the day shown is never later than the day it really stops
 * (`planLastDayText`).
 *
 * Pure and loaded by the browser: no React, no database, no Stripe, no clock of its own.
 */

import { paidStanding, type EarlyStanding } from "@/lib/entitlements/reader";
import { GRANT_TIERS, TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId, type TierId } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import type { PlanInterval } from "./billing-copy";
import { firstPaymentLaterAt } from "./first-payment";

/** Every view the page can draw. See the header. */
export const PLAN_VIEW_KINDS = ["not-open", "unreadable", "none", "paid", "ending", "card-failed", "stopped", "granted", "free-month"] as const;

export type PlanViewKind = (typeof PLAN_VIEW_KINDS)[number];

/** What the page draws. Plain values only, so it can be sent from the server as it is. */
export interface PlanView {
  kind: PlanViewKind;
  /** The tier the view is about: the plan's, the grant's, the free tier for no plan, or null where none is known. */
  tier: TierId | null;
  /** That tier's name from the tier table, to be followed by the word plan. */
  name: string | null;
  /**
   * The plan's price, written out, for a paid plan whose period is known: what the plan really charges, or the tier
   * table's price where the record holds no figure. Tax is not in it.
   */
  priceText: string | null;
  interval: PlanInterval | null;
  /** An instant: when a paid plan renews, when an ending plan stops, or when a grant ends. Null where there is none. */
  day: string | null;
  /** An instant, for a failed card alone: when the plan stops unless the payment goes through. */
  fixBy: string | null;
  /** For `none` alone: true when there was a paid plan and it has ended. */
  ended: boolean;
  /** For a failed card and a stopped plan: true when there is a bill of the plan's that can be paid on its own page. */
  payPage: boolean;
  /**
   * True for the lower paid plan, paid up and renewing: the page offers moving up to the higher one (plan 29-06). Only
   * a hint for what to draw. Whether the plan really can move up is decided on the server at the press, from Stripe.
   *
   * A lower plan bought in the free month and not yet charged is offered the higher one too, while a first payment
   * can still wait for the free month's end (plan 30-12, D-24): the higher plan is then bought in its place, with
   * nothing charged until that day. In the free month's last two hours it is not offered, until its payment is taken.
   */
  canMoveUp: boolean;
  /** An instant, for the free month alone: when an early user's free month ends. Null on every other view. */
  freeUntil: string | null;
  /**
   * An instant: until when an early user can still start a plan at half price. Set on the free month's view and on the
   * view of no plan while that day is ahead, and null on every other view.
   */
  halfPriceUntil: string | null;
  /** True when the plan shown is charged less than the tier table's price for its own tier and period. */
  halfPrice: boolean;
  /**
   * An instant, on a paid or an ending plan alone: when a plan bought in the free month is first paid for, while that
   * is still ahead. Null on every other view, and once the moment has come.
   */
  firstPaymentAt: string | null;
}

/** The facts about a paid plan, under the account record's own names. */
export interface PlanFacts {
  paidTier: string | null;
  paidInterval: string | null;
  paidStatus: string | null;
  paidPeriodEnd: Date | null;
  paidCancelAt: Date | null;
  pastDueSince: Date | null;
  /** What the plan really charges each period, in cents. Optional: facts with none are a record synced before it was stored. */
  paidAmountCents?: number | null;
}

/** The grant on an account's record. */
export interface GrantFacts {
  grantTier: string | null;
  grantEndsAt: Date | null;
}

const BLANK: Omit<PlanView, "kind"> = Object.freeze({
  tier: null,
  name: null,
  priceText: null,
  interval: null,
  day: null,
  fixBy: null,
  ended: false,
  payPage: false,
  canMoveUp: false,
  freeUntil: null,
  halfPriceUntil: null,
  halfPrice: false,
  firstPaymentAt: null,
});

/** A view that says one thing and carries nothing else: payment not open, or a plan that can't be read. */
export function fixedPlanView(kind: "not-open" | "unreadable"): PlanView {
  return { kind, ...BLANK };
}

const PAID_TIERS: readonly PaidTierId[] = ["low", "high"];
const INTERVALS: readonly PlanInterval[] = ["month", "year"];

/** A time that can be compared, or null: a missing date and a date that is not a date are both no date. */
function timeOf(date: Date | null | undefined): number | null {
  if (!(date instanceof Date)) return null;
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
}

/** The tier a grant gives right now, by the reader's own rule: exactly one of the two tiers, with its end unset or ahead. */
function liveGrantTier(grant: GrantFacts | null, now: Date): PaidTierId | null {
  if (grant === null) return null;
  const tier = GRANT_TIERS.find((candidate) => candidate === grant.grantTier);
  if (tier === undefined) return null;
  if (grant.grantEndsAt === null || grant.grantEndsAt === undefined) return tier;
  const ends = timeOf(grant.grantEndsAt);
  return ends !== null && ends > now.getTime() ? tier : null;
}

/** The tier an early user is on during the free month: the lower paid plan, as the reader has it. */
const FREE_MONTH_TIER: PaidTierId = "low";

/** A stored price in cents, or null: only a whole number above zero is one. Anything else reads as none stored. */
function storedCents(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

/** An instant still ahead of `now`, as text, or null: a day that has passed or is not a time is never handed on. */
function aheadOf(date: Date | null | undefined, now: Date): string | null {
  const time = timeOf(date);
  return time !== null && time > now.getTime() ? new Date(time).toISOString() : null;
}

/**
 * The view for an account: its stored plan (or none), its grant (or none), the time, and, where the caller has it,
 * where an early user stands (Phase 30). The fourth is optional, and with none the answer is what it always was.
 */
export function planViewOf(row: PlanFacts | null, grant: GrantFacts | null, now: Date, early?: EarlyStanding | null): PlanView {
  const tier = row === null ? null : (PAID_TIERS.find((candidate) => candidate === row.paidTier) ?? null);
  const status = row?.paidStatus ?? null;
  const cancelAt = timeOf(row?.paidCancelAt);
  const renewing = status === "active" || status === "trialing";

  if (row !== null && tier !== null) {
    const interval = INTERVALS.find((candidate) => candidate === row.paidInterval) ?? null;
    // What the plan really charges, where the record holds it; the tier table's price for a record that holds none.
    const listed = interval === null ? null : TIER_PRICE_CENTS[tier][interval];
    const charged = storedCents(row.paidAmountCents);
    const plan = {
      ...BLANK,
      tier,
      name: TIER_NAMES[tier],
      interval,
      priceText: listed === null ? null : priceText(charged ?? listed),
      halfPrice: listed !== null && charged !== null && charged < listed,
    };
    const standing = paidStanding({ grantTier: null, grantEndsAt: null, ...row }, now);

    if (standing !== null) {
      // The reader's own end is the day to fix it by: the fourteenth day, or a cancel time that comes sooner.
      if (status === "past_due") return { ...plan, kind: "card-failed", fixBy: standing.until.toISOString() };
      // A plan bought in the free month: when its first payment is, while that is ahead. The reader's own answer.
      const firstPaymentAt = aheadOf(early?.firstPaymentAt, now);
      if (cancelAt !== null) return { ...plan, kind: "ending", day: standing.until.toISOString(), firstPaymentAt };
      const renews = timeOf(row.paidPeriodEnd);
      // The lower paid plan, paid up, by the month or the year: the one plan that can move up. One that was bought in
      // the free month and not yet charged moves up by buying the higher plan in its place, which only a first
      // payment that can still wait allows: the rule the checkout uses, with the free month's end from the reader.
      const waits = firstPaymentAt === null || firstPaymentLaterAt(early?.freeMonthEnds, now.getTime()) !== null;
      const canMoveUp = tier === "low" && status === "active" && interval !== null && waits;
      return { ...plan, kind: "paid", day: renews === null ? null : new Date(renews).toISOString(), canMoveUp, firstPaymentAt };
    }
    if (status === "past_due") return { ...plan, kind: "stopped" };
    // Stripe's word is still "active", with no cancel time, and the paid time ran out days ago: the copy is out of
    // date, and nothing can be said from it.
    if (renewing && cancelAt === null) return fixedPlanView("unreadable");
  }

  const grantTier = liveGrantTier(grant, now);
  if (grantTier !== null) {
    const ends = timeOf(grant?.grantEndsAt);
    return { ...BLANK, kind: "granted", tier: grantTier, name: TIER_NAMES[grantTier], day: ends === null ? null : new Date(ends).toISOString() };
  }

  // No paid plan in view and no grant in force. An early user's two days, each only while it is still ahead.
  const freeUntil = aheadOf(early?.freeUntil, now);
  const halfPriceUntil = aheadOf(early?.halfPriceUntil, now);

  // The free month: the lower paid plan for nothing. A plan that ended inside the month leaves this, as the reader does.
  if (freeUntil !== null) return { ...BLANK, kind: "free-month", tier: FREE_MONTH_TIER, name: TIER_NAMES[FREE_MONTH_TIER], freeUntil, halfPriceUntil };

  // A plan Stripe has ended, or a cancelled one whose time has passed before Stripe's word for it arrived.
  const ended = status === "canceled" || status === "unpaid" || (renewing && tier !== null && cancelAt !== null);
  if (ended) return { ...BLANK, kind: "none", ended: true, tier, name: tier === null ? null : TIER_NAMES[tier], halfPriceUntil };
  return { ...BLANK, kind: "none", tier: "free", name: TIER_NAMES.free, halfPriceUntil };
}

/** A button on the page. `pay` is the bill's own pay page; the rest are named for what they open. */
export type PlanButton = "card" | "pay" | "bills" | "cancel" | "see-plans";

/**
 * The buttons a view offers, in the order they are drawn, and no others. Wherever the card is offered it comes first,
 * and the pay page after it: changing the card on Stripe's page also pays what is owed (29-SANDBOX.md).
 */
export function planButtonsOf(view: PlanView): PlanButton[] {
  switch (view.kind) {
    case "paid":
      return ["card", "bills", "cancel"];
    case "ending":
      // Stripe's own page holds the button that keeps the plan.
      return ["bills"];
    case "card-failed":
    case "stopped":
      return view.payPage ? ["card", "pay", "bills", "cancel"] : ["card", "bills", "cancel"];
    case "none":
      return view.ended ? ["see-plans", "bills"] : ["see-plans"];
    case "free-month":
      // The free month is the app's own record: there is no plan at Stripe, so nothing here opens one of its pages.
      return ["see-plans"];
    case "granted":
    case "unreadable":
    case "not-open":
      return [];
  }
}

/** The pages of Stripe's a button can ask the server for. Anything else is refused. */
export const PORTAL_PAGES = ["card", "cancel", "bills", "pay"] as const;

export type PortalPage = (typeof PORTAL_PAGES)[number];

/** The page a value names, or null for anything that is not exactly one of the four. */
export function portalPageOf(value: unknown): PortalPage | null {
  return PORTAL_PAGES.find((page) => page === value) ?? null;
}

/** How old the stored copy of a plan may be before Your plan asks Stripe again: one minute (threat T-29-29). */
export const PLAN_READ_EVERY_MS = 60_000;

/**
 * True when the stored copy should be read from Stripe again before the page is drawn: it was never read, it was read
 * a minute ago or more, or its time is ahead of the clock (a clock that was set back).
 */
export function planReadDue(syncedAt: Date | null, now: Date): boolean {
  const read = timeOf(syncedAt);
  if (read === null) return true;
  const age = now.getTime() - read;
  return age < 0 || age >= PLAN_READ_EVERY_MS;
}

function dayFormat(timeZone: string | undefined): Intl.DateTimeFormat {
  const how = { month: "short", day: "numeric", year: "numeric" } as const;
  try {
    return new Intl.DateTimeFormat("en-US", { ...how, timeZone });
  } catch {
    // A time zone this browser does not know: its own.
    return new Intl.DateTimeFormat("en-US", how);
  }
}

/**
 * The calendar day of an instant in a time zone, written as `Jan 20, 2027`. Null for nothing and for a text that is
 * not a time. With no time zone, the browser's own.
 */
export function planDayText(instant: string | Date | null, timeZone?: string): string | null {
  if (instant === null) return null;
  const time = timeOf(instant instanceof Date ? instant : new Date(instant));
  return time === null ? null : dayFormat(timeZone).format(new Date(time));
}

/**
 * The last day something stands when it stops at `instant`: the day of the instant just before. A plan that stops as
 * a day begins reads as the day before, so the day a shaper is told is never later than the day it really stops.
 */
export function planLastDayText(instant: string | Date | null, timeZone?: string): string | null {
  if (instant === null) return null;
  const time = timeOf(instant instanceof Date ? instant : new Date(instant));
  return time === null ? null : planDayText(new Date(time - 1), timeZone);
}

/**
 * The one day a view's sentence names, written out: the day a paid plan renews, or the last day of an ending plan, of
 * a grant, or to fix a failed card. Null for a view whose sentence names no day.
 */
export function planViewDayText(view: PlanView, timeZone?: string): string | null {
  switch (view.kind) {
    case "paid":
      return planDayText(view.day, timeZone);
    case "ending":
    case "granted":
      return planLastDayText(view.day, timeZone);
    case "card-failed":
      return planLastDayText(view.fixBy, timeZone);
    default:
      return null;
  }
}
