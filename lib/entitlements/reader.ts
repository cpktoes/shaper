/**
 * The one reader (Phase 25, SRV-02): what an account may do, worked out from the tier table and five plain inputs.
 * Every server check asks this, through `lib/entitlements-server.ts`, and nothing else.
 *
 * `entitlementsFor` takes exactly five things: the account's own record (or none), which of its three states the
 * go-live switch is in, whether the caller is signed in, a dev-only view (or none), and the time. It takes no session
 * claims, no metadata and no cookie value, so a Pro mark set by hand in Clerk has nowhere to enter: that is what makes
 * "a hand-set mark turns nothing on" a fact about the code and not a habit.
 *
 * The switch (D-01, D-04). With it off the answer is exactly today's site: an account whose record holds the high tier
 * keeps today's seven Pro features (`TODAY_PRO_FEATURES`), every other account is today's free account, and nothing
 * new is locked or limited for anyone. With it on, the tier table decides.
 *
 * The switch's third state, interim (Phase 26, D-11). Phases 25 and 26 go live before anyone can pay, and the founder
 * ruled that until charging starts nobody should lose a feature: "allow everyone to use the high tier, rather than the
 * 'pro' people missing features for a little while". So in the interim state every signed-in shaper has every feature
 * in the table (the STEP, the 3D .dxf, the long sheet and the .brd, private boards as a choice per board, their logo
 * and lines on prints, their logo in the Shop) with no board count, and a signed-out visitor has exactly what a
 * signed-out visitor has with the switch off. There is one exception, and it is the founder's too ("keep all new boards
 * start public"): a NEW board starts private only for an account whose record grants the high tier, as today. Were
 * that not held back, every shaper's next board would start private the day this went live and the Shop would stop
 * filling. It is one state of the one switch, so two settings can never disagree, and whether the caller is signed in
 * is the one thing it needs that the other two states do not.
 *
 * The dev view (D-05, D-06, D-07, D-18). On the founder's own machine a "See the app as" picker can ask for Free, the
 * low tier, the high tier, the live site as it is today, or the live site as it will be until charging starts. A view
 * never writes anything: it only changes the answer for the browser that carries the picker's cookie. The picker's
 * other choice, My own account, is not a view at all: it is the absence of the cookie.
 *
 * The sixth view (Phase 28): a signed-in shaper whose plan can't be read for a moment. Here it is answered as the
 * lowest tier with the new rules on, which is what an account whose record could not be read is answered once
 * charging has started. This file does not say "unreadable": the server's seam does, beside the answer, exactly as it
 * does when a real read fails (`lib/entitlements-server.ts`).
 *
 * A paid plan (Phase 29). The record also carries what the app last read from Stripe about the account's plan, and
 * `paidStanding` below is the one rule that turns those facts into paid time: a plan that renews is paid to the end of
 * its period and three days more, a cancelled one to its end time exactly, and one whose card failed for 14 days from
 * the first failure (D-06). The rule is asked with the time passed in, so a plan ends when a page next asks and no job
 * has to run. It joins the grant in one place only, where the switch is on and no view is picked: there the better of
 * the grant and the paid plan applies. With the switch off or at interim, and under the two live views, the grant
 * alone decides exactly as before, so a paid plan changes nothing until charging starts.
 *
 * The early users' free month (Phase 30, D-01, D-05). The record can also hold the launch moment, and holding one is
 * what makes an account an early user. For one calendar month from that moment an early user with no grant in force
 * and no paid plan is on the low tier for nothing: no checkout, no card and nothing at Stripe, because the answer is
 * worked out here from the record alone. It joins in the same one place a paid plan does, the switch on with no view
 * picked, and only ever as the better of three, so it can raise an answer and can never lower or end a grant or a paid
 * plan (D-21). Off, interim and the two live views never look at the moment. The dates themselves are not this file's:
 * `founding.ts` is the one rule for them, and `earlyStanding` below says where a record stands by asking it.
 * `heldForGood` says whether a record holds the top tier by a grant with no end date, which is how the site owner's
 * own account is recorded, and any account given the plan with no end date: such an account is never sold a plan. A
 * plan from the old Pro tag is not one of them from launch day: it ends at the launch moment (Phase 30, D-22).
 *
 * Pure on purpose: it imports only the tier table and the early users' dates (`lib/entitlements/purity.test.ts`), so it
 * never reaches a database, Clerk, React or Stripe.
 */

import { FREE_MONTH_TIER, foundingWindow } from "./founding";
import {
  FEATURES,
  FEATURE_IDS,
  GRANT_TIERS,
  LIMITS,
  TIER_IDS,
  TIER_PRICE_CENTS,
  TODAY_PRO_FEATURES,
  tierHas,
  type FeatureId,
  type PaidTierId,
  type TierId,
} from "./tier-table";

/** The server setting that is the go-live switch (D-01). Never a `NEXT_PUBLIC_` setting: the browser never reads it. */
export const TIERS_LIVE_ENV = "SHAPER_TIERS_LIVE";

/** The server setting that lets the dev picker's cookie be read. Honoured only outside a production build. */
export const TIER_PICKER_ENV = "SHAPER_TIER_PICKER";

/** The dev picker's cookie. */
export const TIER_VIEW_COOKIE = "shaper-tier-view";

/** The exact text of the setting that puts the switch in its interim state (Phase 26, D-11). */
export const TIERS_INTERIM_VALUE = "interim";

/**
 * The go-live switch's three states: `off` is today's site (D-04), `interim` is from go-live until charging starts
 * (Phase 26, D-11), and `on` is the tier table enforced.
 */
export const SWITCH_MODES = ["off", "interim", "on"] as const;

export type SwitchMode = (typeof SWITCH_MODES)[number];

/**
 * The picker's six views: the three tiers with the new rules on (D-06), the live site as it is today, the live site as
 * it will be until charging starts (Phase 26, D-11), and a signed-in shaper whose plan can't be read (Phase 28). My own
 * account (D-18) is deliberately not one of them: it is no cookie at all.
 */
export const TIER_VIEWS = ["free", "low", "high", "live-today", "live-interim", "unreadable"] as const;

export type TierView = (typeof TIER_VIEWS)[number];

/**
 * What the account record holds. About a grant: the tier's text and when it ends (null means no end date). About a paid
 * plan (Phase 29), each as last read from Stripe and each optional, so a record with no paid facts is a record with no
 * paid plan: the plan's tier text, Stripe's own word for its state, when the paid time ends, when a cancelled plan
 * stops, and when a card first failed. What they mean is `paidStanding`'s decision alone. About an early user (Phase
 * 30): the launch moment, optional too, so a record with none is not an early user's. What it means is `earlyStanding`'s
 * decision alone.
 *
 * `paidAmountCents` (30-REVIEW WR-01) is what the stored plan really charges each period, in cents, as last read from
 * Stripe. Only `earlyStanding` reads it, for one thing: whether a first payment is still ahead. Nothing that decides
 * what an account may open looks at it. Optional like the rest: a record with none holds no price.
 */
export interface AccountRecord {
  grantTier: string | null;
  grantEndsAt: Date | null;
  paidTier?: string | null;
  paidStatus?: string | null;
  paidPeriodEnd?: Date | null;
  paidCancelAt?: Date | null;
  pastDueSince?: Date | null;
  foundingLaunchAt?: Date | null;
  paidAmountCents?: number | null;
}

/** A pretend record on the high tier with no end date, for the browser suite's signed-out stand-ins. Never stored. */
export const PRETEND_HIGH_RECORD: AccountRecord = { grantTier: "high", grantEndsAt: null };

/** The reader's answer. In `limits`, null means no limit. */
export interface Entitlements {
  /** The tier whose contents apply (`free` for a free account on today's site). */
  tier: TierId;
  /** True when the new tier rules apply; false for today's site (the switch off) and for the interim state. */
  live: boolean;
  has(feature: FeatureId): boolean;
  limits: { savedBoards: number | null; privateBoards: number | null };
}

/** The tier a record grants right now, or null: only the exact texts `low` and `high`, and only before the end date. */
function liveGrantTier(record: AccountRecord | null, now: Date): TierId | null {
  if (record === null) return null;
  const tier = GRANT_TIERS.find((candidate) => candidate === record.grantTier);
  if (tier === undefined) return null;
  if (record.grantEndsAt !== null && !(record.grantEndsAt.getTime() > now.getTime())) return null;
  return tier;
}

/** The two tiers a paid plan can be on, lowest first. Any other text in a record's paid tier is no plan. */
const PAID_TIERS: readonly PaidTierId[] = ["low", "high"];

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How many days past the end of its paid period a plan that renews still counts as paid. Stripe takes the renewal
 * payment at the period's end and the app hears a little later; without this room a shaper who is paying would be
 * dropped at the renewal second.
 */
export const PAID_SLACK_DAYS = 3;

/** How many days a plan is kept after its card first fails (D-06). */
export const CARD_GRACE_DAYS = 14;

/**
 * A paid plan that counts right now: its tier, the moment it stops counting unless something changes, and, only while a
 * card is failing, the day by which the card must be fixed (the same moment).
 */
export interface PaidStanding {
  tier: PaidTierId;
  until: Date;
  fixBy: Date | null;
}

/** A time that can be compared, or null: a missing date and a date that is not a date are both no date. */
function timeOf(date: Date | null | undefined): number | null {
  if (!(date instanceof Date)) return null;
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * The one rule for paid access (Phase 29): does this record hold a paid plan that counts at `now`, and until when?
 *
 * - The tier must be exactly `low` or `high`. Any other text is no plan.
 * - `active` (or `trialing`) with no cancel time: paid until the period's end plus `PAID_SLACK_DAYS`.
 * - `active` (or `trialing`) with a cancel time: paid until that time exactly. A cancelled plan gets no extra days.
 * - `past_due`: paid until the first-failure time plus `CARD_GRACE_DAYS` (D-06), or a cancel time if that comes first,
 *   and `fixBy` says that day. With no first-failure time recorded there is nothing to count from, so nothing is paid.
 * - Every other state (`canceled`, `unpaid`, `incomplete`, `incomplete_expired`, `paused`, anything unknown): nothing.
 *
 * The end counts the way a grant's end does: one second before it the plan stands, and at the end itself it is over.
 */
export function paidStanding(record: AccountRecord | null, now: Date): PaidStanding | null {
  if (record === null) return null;
  const tier = PAID_TIERS.find((candidate) => candidate === record.paidTier);
  if (tier === undefined) return null;
  const cancelAt = timeOf(record.paidCancelAt);
  let until: number | null = null;
  let fixBy: number | null = null;
  if (record.paidStatus === "active" || record.paidStatus === "trialing") {
    const periodEnd = timeOf(record.paidPeriodEnd);
    until = cancelAt ?? (periodEnd === null ? null : periodEnd + PAID_SLACK_DAYS * DAY_MS);
  } else if (record.paidStatus === "past_due") {
    const firstFailure = timeOf(record.pastDueSince);
    if (firstFailure === null) return null;
    fixBy = firstFailure + CARD_GRACE_DAYS * DAY_MS;
    until = cancelAt === null ? fixBy : Math.min(fixBy, cancelAt);
  }
  if (until === null || !(until > now.getTime())) return null;
  return { tier, until: new Date(until), fixBy: fixBy === null ? null : new Date(fixBy) };
}

/** The better of two tiers, either of which may be none: the one that stands higher in the table. */
function betterTier(a: TierId | null, b: TierId | null): TierId | null {
  if (a === null) return b;
  if (b === null) return a;
  return TIER_IDS.indexOf(a) >= TIER_IDS.indexOf(b) ? a : b;
}


/**
 * Where an early user stands right now (Phase 30). Each is a moment or null.
 *
 * The last two (plan 30-11, D-24) are for words and for the checkout alone: nothing that decides what an account may
 * open reads them (`paidStanding` and `entitlementsFor` never do, and a test holds that). Both are optional, so a
 * standing built by hand without them still reads, as a standing with neither.
 */
export interface EarlyStanding {
  /** The free month's end, only while the free month is what the shaper is on. */
  freeUntil: Date | null;
  /** The end of the 60 days, while a plan can still be started at half price. Null once they are over. */
  halfPriceUntil: Date | null;
  /** That same end once it has passed, so a sentence can still name the day. Null while the 60 days are open. */
  halfPriceEndedAt: Date | null;
  /**
   * The free month's end for as long as the month is open by the calendar, whatever the account holds: a grant, a plan
   * or nothing. A plan bought before this moment is first paid for at it.
   */
  freeMonthEnds?: Date | null;
  /**
   * When a plan bought in the free month is first paid for, while that payment is still ahead: the stored paid time's
   * end. Null for an account with no such plan, and once the payment's moment has come.
   */
  firstPaymentAt?: Date | null;
  /**
   * Which stored plan that first payment is for (plan 30-12). Named only beside a first payment's moment, and only
   * when the stored tier is one of the two paid plans. It is what lets the top plan be bought in the lower one's
   * place before anything is charged.
   */
  firstPaymentTier?: PaidTierId | null;
}

/**
 * The one rule for where an early user stands (Phase 30): null for a record that is not an early user's (no record, no
 * launch moment, or a moment that is not a time) and for one whose launch moment has not come. Otherwise:
 *
 * - `halfPriceUntil` is the end of the 60 days while they are open, and null after. A paid plan that has ended changes
 *   nothing here (D-20): an early user whose plan ended inside the 60 days is offered half price until that same date,
 *   so this answer keeps no fact about an ended plan.
 * - `halfPriceEndedAt` is that same end once it has passed, and null before.
 * - `freeUntil` is the free month's end only while the free month is what the shaper is on: the month is open, no
 *   grant is in force and no paid plan counts. A shaper on a grant or a paid plan is on that, not on the free month.
 *
 * - `freeMonthEnds` is the free month's end for as long as the month is open by the calendar, whatever the account
 *   holds. It is what a checkout sets a first payment by (plan 30-11, D-24).
 * - `firstPaymentAt` is the stored paid time's end while the GOOD plan bought in the free month waits for its first
 *   payment: the stored plan is the one the free month gives (the EPIC plan is paid for the day it is bought and
 *   never waits; Phase 32, D-14), the month is open, Stripe's word for the stored plan is `active` or `trialing`, that end is still ahead and no
 *   later than the free month's end, counted in the whole seconds Stripe counts in, and what the stored plan charges
 *   is an early user's price for that plan (`chargesEarlyPrice`). Cancelled or not. A plan that renews later than the free
 *   month ends was charged the day it was bought, and has no first payment ahead. Neither has a plan paid for before
 *   the launch moment, which renews inside the free month at the usual price (30-REVIEW WR-01): the dates alone
 *   cannot tell it from a plan bought in the month, and the price can.
 * - `firstPaymentTier` is the stored plan that payment is for, named only where there is such a payment (plan 30-12).
 *
 * The dates and both windows come from `foundingWindow`, the one rule for them. The ends count as every end here does:
 * one second before, the window is open, and at the end moment it is closed.
 */
export function earlyStanding(record: AccountRecord | null, now: Date): EarlyStanding | null {
  if (record === null) return null;
  const window = foundingWindow(record.foundingLaunchAt, now);
  if (!window.early || window.dates === null) return null;
  // A launch moment still to come gives nothing yet. Written so that a time that is not a time gives nothing either.
  if (!(now.getTime() >= window.dates.launchAt.getTime())) return null;
  const onTheFreeMonth = window.freeMonthOpen && liveGrantTier(record, now) === null && paidStanding(record, now) === null;
  const freeMonthEnds = window.freeMonthOpen ? window.dates.freeUntil : null;
  const firstPaymentAt = firstPaymentAhead(record, freeMonthEnds, now);
  const firstPaymentTier = firstPaymentAt === null ? null : (PAID_TIERS.find((tier) => tier === record.paidTier) ?? null);
  return {
    freeUntil: onTheFreeMonth ? window.dates.freeUntil : null,
    halfPriceUntil: window.halfPriceOpen ? window.dates.halfPriceUntil : null,
    halfPriceEndedAt: window.halfPriceOpen ? null : window.dates.halfPriceUntil,
    freeMonthEnds,
    firstPaymentAt,
    ...(firstPaymentTier === null ? {} : { firstPaymentTier }),
  };
}

/**
 * Does the stored plan charge an early user's price (30-REVIEW WR-01)? True only when the stored tier is one of the
 * two paid plans and the stored figure, a whole number of cents, is exactly half that plan's price in the tier table,
 * by the month or by the year.
 *
 * An early user's price is half the normal one (Phase 24, D-08). The four figures themselves are typed once, in the
 * price list (`lib/billing/stripe-catalog.ts`), which this file may never import: a browser loads the reader, and the
 * price list is kept from every browser. So the figure is worked out here from the tier table, never typed, and two
 * tests hold it to the price list: one holds every early price there to exactly half its normal one, and one holds
 * this answer to the price list's own rule (`isEarlyPrice`) for all eight prices.
 *
 * The record holds no billing period, so either of the plan's two half prices is taken. That is safe because no early
 * price of a plan equals a normal price of it (a test holds that too). No figure, a figure that is not a whole number
 * of cents, and a stored tier that is neither plan are each false.
 */
function chargesEarlyPrice(record: AccountRecord): boolean {
  const tier = PAID_TIERS.find((candidate) => candidate === record.paidTier);
  const cents = record.paidAmountCents;
  if (tier === undefined || typeof cents !== "number" || !Number.isInteger(cents) || cents <= 0) return false;
  return Object.values(TIER_PRICE_CENTS[tier]).some((normal) => cents * 2 === normal);
}

/**
 * The stored paid time's end, when it is the first payment of a plan bought in the free month and still ahead (see
 * `earlyStanding`). `freeMonthEnds` is the free month's end while the month is open, and null once it is not. A plan
 * that does not charge an early user's price has no first payment ahead: with no price stored, or at the usual price,
 * it is a plan that was charged in the ordinary way, such as one paid for before the launch moment.
 */
function firstPaymentAhead(record: AccountRecord, freeMonthEnds: Date | null, now: Date): Date | null {
  if (freeMonthEnds === null) return null;
  // Only the plan the free month already gives waits for its first payment (D-14).
  if (record.paidTier !== FREE_MONTH_TIER) return null;
  if (!chargesEarlyPrice(record)) return null;
  if (record.paidStatus !== "active" && record.paidStatus !== "trialing") return null;
  const paidUntil = timeOf(record.paidPeriodEnd);
  if (paidUntil === null || !(paidUntil > now.getTime())) return null;
  // Stripe is told the free month's end rounded up to the whole second, so that is the latest a first payment can be.
  const latest = Math.ceil(freeMonthEnds.getTime() / 1000) * 1000;
  return paidUntil <= latest ? new Date(paidUntil) : null;
}

/**
 * Is this record held on the top tier for good (Phase 30, D-21, D-22)? True only when the grant in force is the top
 * tier and has no end date, which is how the site owner's own account is recorded, and any account given the plan
 * with no end date. Such an account is never charged and never sold a plan, and nothing shortens what it holds. A plan
 * from the old Pro tag ends at the launch moment (Phase 30, D-22), so from then on it is not held for good. A grant
 * with an end date, a grant of the lower tier, a text that is no tier, and no grant are each not held for good.
 */
export function heldForGood(record: AccountRecord | null, now: Date): boolean {
  if (record === null) return false;
  return liveGrantTier(record, now) === TIER_IDS[TIER_IDS.length - 1] && record.grantEndsAt === null;
}

/** The answer under the new rules: the tier table decides, and the tier's own two counts are its limits. */
function tieredAnswer(tier: TierId): Entitlements {
  return {
    tier,
    live: true,
    has: (feature) => tierHas(tier, feature),
    limits: { savedBoards: LIMITS[tier].savedBoards, privateBoards: LIMITS[tier].privateBoards },
  };
}

/**
 * The answer for today's site (D-04): only a high-tier grant counts, and it turns on today's seven Pro features.
 * Everything else in the table is open to everyone, nobody has a saved-board limit, and only a Pro account may have
 * private boards (as many as it likes).
 */
function todayAnswer(grant: TierId | null): Entitlements {
  const pro = grant === "high";
  const todayPro: readonly FeatureId[] = TODAY_PRO_FEATURES;
  return {
    tier: pro ? "high" : "free",
    live: false,
    has: (feature) => Object.hasOwn(FEATURES, feature) && (todayPro.includes(feature) ? pro : true),
    limits: { savedBoards: null, privateBoards: pro ? null : 0 },
  };
}

/**
 * The answer for the interim state (Phase 26, D-11): from go-live until charging starts.
 *
 * A caller who is not signed in is today's visitor exactly, whatever record came with them: only an account can hold a
 * grant, and a visitor keeps Export .brd and gains none of the Pro features (D-07). A signed-in shaper has every
 * feature in the table with no board count, except that a new board starts private only when the account's own record
 * grants the high tier (the founder's "keep all new boards start public").
 *
 * `live` stays false: the tier rules are not in force yet, so nothing is counted or limited. The tier reads `high`
 * because that is whose features apply; who actually holds a grant is still only the record.
 */
function interimAnswer(grant: TierId | null, signedIn: boolean): Entitlements {
  if (!signedIn) return todayAnswer(null);
  const high = grant === "high";
  return {
    tier: "high",
    live: false,
    has: (feature) => Object.hasOwn(FEATURES, feature) && (feature === "private-by-default" ? high : true),
    limits: { savedBoards: null, privateBoards: null },
  };
}

/**
 * What an account may do. The rules, in order:
 *
 * 1. A record's grant counts only when its tier is exactly `low` or `high` and its end date is unset or still ahead.
 * 2. A view of `free`, `low` or `high` answers as that tier with the new rules on, whatever the record and switch say.
 * 3. A view of `live-today` answers from the real record as if the switch were off.
 * 4. A view of `live-interim` answers from the real record and the real sign-in as if the switch were at interim.
 * 5. A view of `unreadable` answers as the lowest tier with the new rules on, whatever the record and switch say: no
 *    record is trusted while one can't be read. The server marks that answer unreadable for a signed-in shaper.
 * 6. Otherwise the switch's state decides: `on` is the tier table, `interim` is the interim answer, and `off` (or
 *    anything that is none of the three) is today's site.
 * 7. A paid plan (Phase 29) counts in one of those cases only: the switch `on` with no view. There the tier is the
 *    better of the live grant and the paid plan `paidStanding` finds; where they are equal nothing changes, and when
 *    one ends the other still stands. Off, interim and both live views read the grant alone, as they always have.
 * 8. The early users' free month (Phase 30) counts in that same one case only. While `earlyStanding` says the free
 *    month is what the shaper is on, the low tier is joined as the better of three, so it can never answer below a
 *    grant or a paid plan. Off, interim, both live views and every picked tier never look at the launch moment.
 *
 * `signedIn` counts only when it is exactly `true`, and it changes the answer in the interim state alone: off and on
 * answer the same for a signed-in and a signed-out caller, as they always have.
 */
export function entitlementsFor(input: {
  record: AccountRecord | null;
  mode: SwitchMode;
  signedIn: boolean;
  view: TierView | null;
  now: Date;
}): Entitlements {
  const { record, mode, signedIn, view, now } = input;
  if (view === "free" || view === "low" || view === "high") return tieredAnswer(view);
  if (view === "unreadable") return tieredAnswer(TIER_IDS[0]);
  const grant = liveGrantTier(record, now);
  if (view === "live-today") return todayAnswer(grant);
  if (view === "live-interim") return interimAnswer(grant, signedIn === true);
  if (mode === "on") {
    const freeMonth = earlyStanding(record, now)?.freeUntil ? FREE_MONTH_TIER : null;
    return tieredAnswer(betterTier(betterTier(grant, paidStanding(record, now)?.tier ?? null), freeMonth) ?? "free");
  }
  if (mode === "interim") return interimAnswer(grant, signedIn === true);
  return todayAnswer(grant);
}

/**
 * Which state is the go-live switch in (D-01, D-02, D-17; Phase 26, D-11)? One setting, three exact values: exactly
 * `1` is on, exactly the word `interim` is interim, and anything else is off. Nothing is trimmed and no capital is
 * folded, so unset, empty, `0`, `true`, `INTERIM` and `interim` with a space beside it are all off: a value typed
 * wrong is today's site, never a state nobody chose. A Preview deployment is off whatever the setting says, because
 * previews read the real shapers' boards.
 */
export function switchMode(flag: string | undefined, vercelEnv: string | undefined): SwitchMode {
  if (vercelEnv === "preview") return "off";
  if (flag === "1") return "on";
  if (flag === TIERS_INTERIM_VALUE) return "interim";
  return "off";
}

/** May the dev picker's cookie be read? Only outside a production build, and only with its setting exactly `1`. */
export function tierViewEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}

/** The view a cookie names, or null for no cookie or anything that is not exactly one of the six views. */
export function tierViewChoice(raw: string | undefined): TierView | null {
  return TIER_VIEWS.find((view) => view === raw) ?? null;
}

/** What the picker assigns to `document.cookie` to pick a view: a session cookie, gone when the browser closes. */
export function tierViewCookieString(choice: TierView): string {
  return `${TIER_VIEW_COOKIE}=${choice}; path=/; SameSite=Lax`;
}

/** What the picker assigns to `document.cookie` for My own account (D-18): it removes the picker's cookie. */
export function tierViewClearCookieString(): string {
  return `${TIER_VIEW_COOKIE}=; path=/; SameSite=Lax; max-age=0`;
}

/**
 * The reader's answer as plain JSON, for the server to hand the page: a list of feature ids, and null for no limit
 * (never a Set, never Infinity). `picker` is null wherever the dev picker is not shown; inside it, a `choice` of null
 * means no view is set, which the picker shows as My own account (D-18), and `mode` is the state the real switch is in
 * on this server (off, interim or on).
 *
 * `signedIn` (Phase 27, D-11) is the server's own word on whether this request came from a signed-in shaper. It rides
 * beside the answer because the tier alone cannot say: a visitor and a signed-in shaper on the free tier are answered
 * alike, yet only the visitor is asked for an account before printing and shown a way to sign in.
 */
export interface EntitlementsHandoff {
  tier: TierId;
  live: boolean;
  /** True when the account's record could not be read; the rest is then the free answer, for drawing only. */
  unreadable: boolean;
  /** True for a signed-in shaper, false for a visitor. Worked out by the server from the session, never by the page. */
  signedIn: boolean;
  features: FeatureId[];
  limits: { savedBoards: number | null; privateBoards: number | null };
  picker: { choice: TierView | null; mode: SwitchMode } | null;
}

export function toHandoff(
  entitlements: Entitlements,
  extra: { unreadable: boolean; signedIn: boolean; picker: { choice: TierView | null; mode: SwitchMode } | null },
): EntitlementsHandoff {
  return {
    tier: entitlements.tier,
    live: entitlements.live,
    unreadable: extra.unreadable,
    signedIn: extra.signedIn,
    features: FEATURE_IDS.filter((feature) => entitlements.has(feature)),
    limits: { savedBoards: entitlements.limits.savedBoards, privateBoards: entitlements.limits.privateBoards },
    picker: extra.picker === null ? null : { choice: extra.picker.choice, mode: extra.picker.mode },
  };
}
