import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS, paidStanding } from "@/lib/entitlements/reader";
import {
  LIVE_STATUSES,
  NO_PAID_FACTS,
  governingSubscription,
  hasLivePlan,
  hasNoPaidBill,
  isEarlyPrice,
  isLiveStatus,
  countedPlans,
  liveCount,
  opensBeforeFirstCharge,
  paidFactsFrom,
  storedTier,
  tierOfProduct,
  type FirstChargeContext,
  type StoredPlan,
  type StripeSubscriptionLike,
} from "./plan-state";
import { PRICES, PRODUCTS } from "./stripe-catalog";

/**
 * Stripe's answer turned into the facts the account record keeps (Phase 29, plan 29-01), pinned as sentences about a
 * shaper's plan. Every subscription here is made up in this file: no Stripe account and no network.
 */

const LOW_PRODUCT = PRODUCTS.find((product) => product.tier === "low")!.id;
const HIGH_PRODUCT = PRODUCTS.find((product) => product.tier === "high")!.id;

/** Seconds, as Stripe counts time. */
const T0 = Date.UTC(2027, 0, 10, 12, 0, 0) / 1000;
const DAY = 24 * 60 * 60;
const at = (seconds: number) => new Date(seconds * 1000);

function plan(
  overrides: Partial<Omit<StripeSubscriptionLike, "items">> & { product?: string; interval?: string; periodStart?: number; periodEnd?: number; noItems?: boolean; amount?: unknown } = {},
): StripeSubscriptionLike {
  const { product = LOW_PRODUCT, interval = "month", periodStart = T0, periodEnd = T0 + 30 * DAY, noItems = false, amount, ...rest } = overrides;
  // A plan made with an `amount` carries its price's own id and figure, as Stripe's list does (Phase 30). One made
  // with none carries neither, as every plan in this file did before.
  const priced = "amount" in overrides ? { id: "price_made_up", unit_amount: amount as number | null } : {};
  return {
    id: "sub_made_up_one",
    status: "active",
    created: T0,
    cancel_at: null,
    cancel_at_period_end: false,
    canceled_at: null,
    ended_at: null,
    latest_invoice: { status: "paid", created: T0 },
    items: { data: noItems ? [] : [{ current_period_start: periodStart, current_period_end: periodEnd, price: { ...priced, product, recurring: { interval } } }] },
    ...rest,
  };
}

const NOTHING_STORED: StoredPlan = { subscriptionId: null, paidTier: null, paidStatus: null, pastDueSince: null };

describe("which of Stripe's statuses is a live plan", () => {
  it("the five that still exist and may yet be paid for, and no other", () => {
    expect([...LIVE_STATUSES]).toEqual(["active", "past_due", "trialing", "incomplete", "unpaid"]);
    for (const status of LIVE_STATUSES) expect(isLiveStatus(status), status).toBe(true);
    for (const status of ["canceled", "incomplete_expired", "paused", "", "ACTIVE", " active", null, undefined, 1, {}]) {
      expect(isLiveStatus(status), String(status)).toBe(false);
    }
  });

  it("counts a customer's live plans, and says whether there is any", () => {
    expect(liveCount([])).toBe(0);
    expect(hasLivePlan([])).toBe(false);
    expect(liveCount([plan({ status: "canceled" }), plan({ status: "incomplete_expired" })])).toBe(0);
    expect(hasLivePlan([plan({ status: "canceled" })])).toBe(false);
    for (const status of LIVE_STATUSES) expect(hasLivePlan([plan({ status: "canceled" }), plan({ status })]), status).toBe(true);
    expect(liveCount([plan(), plan({ id: "sub_made_up_two", status: "past_due" }), plan({ status: "canceled" })])).toBe(2);
  });

  // 29-REVIEW WR-03: the founder's "two plans" note is not for a paid plan beside a first payment never finished.
  it("the two-plans count leaves an unfinished first payment out beside a plan that got further, and only then", () => {
    expect(countedPlans([])).toBe(0);
    expect(countedPlans([plan({ status: "canceled" })])).toBe(0);
    for (const status of LIVE_STATUSES) expect(countedPlans([plan({ status })]), status).toBe(1);
    for (const status of LIVE_STATUSES.filter((live) => live !== "incomplete")) {
      expect(countedPlans([plan({ status }), plan({ status: "incomplete" })]), status).toBe(1);
      expect(countedPlans([plan({ status }), plan({ status: "incomplete" }), plan({ status: "incomplete" })]), status).toBe(1);
      expect(countedPlans([plan({ status }), plan({ status: "active" }), plan({ status: "incomplete" })]), status).toBe(2);
    }
    // Two live plans that both got further are two, as they always were.
    expect(countedPlans([plan(), plan({ status: "past_due" }), plan({ status: "canceled" })])).toBe(2);
    expect(countedPlans([plan(), plan({ status: "unpaid" })])).toBe(2);
    // Nothing but unfinished ones: counted as before.
    expect(countedPlans([plan({ status: "incomplete" }), plan({ status: "incomplete" })])).toBe(2);
    // Selling a second plan is another question, and an unfinished one still stands in its way there.
    expect(liveCount([plan(), plan({ status: "incomplete" })])).toBe(2);
  });

  it("a live plan on a product that is not ours still counts: nobody with one is sold a second", () => {
    expect(hasLivePlan([plan({ product: "prod_someone_elses" })])).toBe(true);
  });
});

describe("a plan's tier comes from its product, never from a lookup key (24-REVIEW WR-02)", () => {
  it("the two products are the two tiers", () => {
    expect(tierOfProduct(LOW_PRODUCT)).toBe("low");
    expect(tierOfProduct(HIGH_PRODUCT)).toBe("high");
  });

  it("anything else is no tier: a lookup key, a price id, another product, nothing", () => {
    for (const value of ["low_month", "high_year", "low", "high", "price_made_up", "prod_someone_elses", "", null, undefined, 7, {}]) {
      expect(tierOfProduct(value), String(value)).toBeNull();
    }
  });

  it("a product Stripe sent along whole is read by its id", () => {
    const whole = plan();
    const expanded: StripeSubscriptionLike = { ...whole, items: { data: [{ ...whole.items.data[0], price: { product: { id: HIGH_PRODUCT }, recurring: { interval: "year" } } }] } };
    expect(paidFactsFrom(expanded, NOTHING_STORED)).toMatchObject({ tier: "high", interval: "year" });
  });
});

describe("which plan governs when Stripe lists more than one", () => {
  it("none listed: none governs", () => {
    expect(governingSubscription([])).toBeNull();
  });

  // 29-REVIEW WR-03: every live status used to stand on one level, so an unpaid higher plan governed over a paid one.
  it.each([
    ["incomplete", "a first payment never finished"],
    ["unpaid", "a plan Stripe gave up charging"],
    ["past_due", "a plan whose card failed"],
  ])("a paid-up plan governs over a higher, newer plan that is %s (%s)", (status) => {
    for (const paidUp of ["active", "trialing"]) {
      const paying = plan({ id: "sub_paying", status: paidUp, product: LOW_PRODUCT, created: T0 });
      const other = plan({ id: "sub_other", status, product: HIGH_PRODUCT, created: T0 + 9 * DAY, latest_invoice: { status: "open", created: T0 + 9 * DAY } });
      expect(governingSubscription([other, paying])?.id, paidUp).toBe("sub_paying");
      expect(governingSubscription([paying, other])?.id, paidUp).toBe("sub_paying");
      // What is stored is the plan they pay for: its own tier, in force.
      expect(paidFactsFrom(governingSubscription([other, paying]), NOTHING_STORED)).toMatchObject({ subscriptionId: "sub_paying", tier: "low", status: paidUp });
    }
  });

  it.each(["incomplete", "unpaid"])("a failed card that may yet be fixed governs over a higher, newer plan that is %s", (status) => {
    const failing = plan({ id: "sub_failing", status: "past_due", product: LOW_PRODUCT, created: T0 });
    const other = plan({ id: "sub_other", status, product: HIGH_PRODUCT, created: T0 + 9 * DAY });
    expect(governingSubscription([other, failing])?.id).toBe("sub_failing");
    expect(governingSubscription([failing, other])?.id).toBe("sub_failing");
  });

  it("the whole order: paid up, then a failed card, then the other live ones, then ended; tier and age only within one level", () => {
    const order = ["active", "past_due", "unpaid", "canceled"];
    const plans = order.map((status, index) => plan({ id: `sub_${status}`, status, product: index === 0 ? LOW_PRODUCT : HIGH_PRODUCT, created: T0 + index * DAY }));
    for (let from = 0; from < plans.length; from += 1) expect(governingSubscription([...plans.slice(from)].reverse())?.id).toBe(`sub_${order[from]}`);
    // Active and trialing stand together, and so do incomplete and unpaid: there the higher tier decides.
    expect(governingSubscription([plan({ id: "sub_a", status: "active" }), plan({ id: "sub_t", status: "trialing", product: HIGH_PRODUCT })])?.id).toBe("sub_t");
    expect(governingSubscription([plan({ id: "sub_i", status: "incomplete", product: HIGH_PRODUCT }), plan({ id: "sub_u", status: "unpaid" })])?.id).toBe("sub_i");
  });

  it("a live plan before an ended one, whichever is newer or higher", () => {
    const ended = plan({ id: "sub_ended", status: "canceled", product: HIGH_PRODUCT, created: T0 + 9 * DAY });
    const live = plan({ id: "sub_live", status: "active", product: LOW_PRODUCT, created: T0 });
    expect(governingSubscription([ended, live])?.id).toBe("sub_live");
    expect(governingSubscription([live, ended])?.id).toBe("sub_live");
  });

  it("of two live plans, the higher tier, whichever is newer", () => {
    const low = plan({ id: "sub_low", product: LOW_PRODUCT, created: T0 + 5 * DAY });
    const high = plan({ id: "sub_high", product: HIGH_PRODUCT, created: T0 });
    expect(governingSubscription([low, high])?.id).toBe("sub_high");
    expect(governingSubscription([high, low])?.id).toBe("sub_high");
  });

  it("of two alike, the newest", () => {
    const older = plan({ id: "sub_older", created: T0 });
    const newer = plan({ id: "sub_newer", created: T0 + DAY });
    expect(governingSubscription([older, newer])?.id).toBe("sub_newer");
    expect(governingSubscription([newer, older])?.id).toBe("sub_newer");
  });

  it("of ended plans only, the higher tier and then the newest, so the last plan held is the one remembered", () => {
    const first = plan({ id: "sub_first", status: "canceled", created: T0 });
    const last = plan({ id: "sub_last", status: "canceled", created: T0 + 40 * DAY });
    expect(governingSubscription([first, last])?.id).toBe("sub_last");
  });

  it("leaves the list it was handed as it was", () => {
    const list = [plan({ id: "sub_b", status: "canceled" }), plan({ id: "sub_a" })];
    governingSubscription(list);
    expect(list.map((one) => one.id)).toEqual(["sub_b", "sub_a"]);
  });
});

describe("the tier the record held that still counts", () => {
  // 29-REVIEW IN-05 gave `storedTier` a second thing to be told, which plan is being read, so these three tests now
  // say it: the stored plan and the plan being read are the same one.
  const SAME = "sub_made_up_one";
  const STORED: StoredPlan = { ...NOTHING_STORED, subscriptionId: SAME };

  it.each(LIVE_STATUSES.map((status) => [status]))("a stored plan that is %s still holds its tier", (status) => {
    expect(storedTier({ ...STORED, paidTier: "high", paidStatus: status }, SAME)).toBe("high");
  });

  it.each([["canceled"], ["incomplete_expired"], ["paused"], [null], [""]])("a stored plan whose status is %s is no tier at all", (status) => {
    expect(storedTier({ ...STORED, paidTier: "high", paidStatus: status }, SAME)).toBeNull();
  });

  it("a tier text that is neither tier is no tier, and so is no record", () => {
    expect(storedTier({ ...STORED, paidTier: "HIGH", paidStatus: "active" }, SAME)).toBeNull();
    expect(storedTier({ ...STORED, paidTier: "pro", paidStatus: "active" }, SAME)).toBeNull();
    expect(storedTier(null, SAME)).toBeNull();
  });

  it("a tier stored for another plan is no tier for this one: it counts only for the same plan, by its id (29-REVIEW IN-05)", () => {
    const stored: StoredPlan = { ...STORED, paidTier: "high", paidStatus: "active" };
    expect(storedTier(stored, SAME)).toBe("high");
    expect(storedTier(stored, "sub_another")).toBeNull();
    expect(storedTier(stored, null)).toBeNull();
    // A record that names no plan lends its tier to nobody.
    expect(storedTier({ ...stored, subscriptionId: null }, SAME)).toBeNull();
    expect(storedTier({ ...stored, subscriptionId: null }, null)).toBeNull();
  });
});

describe("the facts stored for a plan", () => {
  it("Stripe lists no plan: every fact is empty", () => {
    expect(paidFactsFrom(null, null)).toEqual(NO_PAID_FACTS);
    expect(paidFactsFrom(null, { subscriptionId: "sub_made_up_one", paidTier: "high", paidStatus: "active", pastDueSince: null })).toEqual(NO_PAID_FACTS);
  });

  it("a first purchase that was paid: the tier, monthly, active, and the period's end from the plan's item", () => {
    expect(paidFactsFrom(plan(), null)).toEqual({
      subscriptionId: "sub_made_up_one",
      tier: "low",
      interval: "month",
      status: "active",
      periodEnd: at(T0 + 30 * DAY),
      cancelAt: null,
      pastDueSince: null,
      // Phase 30 (plan 30-03) added what the plan charges to the facts, in the open. This plan's price carries no
      // figure, so there is none to store.
      amountCents: null,
    });
  });

  it("a yearly plan on the higher tier", () => {
    expect(paidFactsFrom(plan({ product: HIGH_PRODUCT, interval: "year", periodEnd: T0 + 365 * DAY }), NOTHING_STORED)).toMatchObject({
      tier: "high",
      interval: "year",
      periodEnd: at(T0 + 365 * DAY),
    });
  });

  it("a billing period that is neither a month nor a year is stored as none", () => {
    expect(paidFactsFrom(plan({ interval: "week" }), null).interval).toBeNull();
  });

  it("a plan with no item at all: no tier, no period end, and the reader gives nothing for it", () => {
    const facts = paidFactsFrom(plan({ noItems: true }), null);
    expect(facts).toMatchObject({ tier: null, interval: null, periodEnd: null, status: "active" });
  });
});

describe("a tier only goes up on a paid invoice", () => {
  const UNPAID = [["open"], ["draft"], ["uncollectible"], ["void"], [null]] as const;

  it.each(UNPAID)("a first purchase whose invoice is %s stores no tier: a declined card unlocks nothing", (status) => {
    const facts = paidFactsFrom(plan({ status: "incomplete", latest_invoice: { status, created: T0 } }), null);
    expect(facts.tier).toBeNull();
    expect(facts.status).toBe("incomplete");
  });

  it("an invoice Stripe did not send along counts as not paid", () => {
    expect(paidFactsFrom(plan({ latest_invoice: "in_made_up" }), null).tier).toBeNull();
    expect(paidFactsFrom(plan({ latest_invoice: null }), null).tier).toBeNull();
  });

  it.each(UNPAID)("a move up whose invoice is %s keeps the tier the record held", (status) => {
    const stored: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus: "active", pastDueSince: null };
    expect(paidFactsFrom(plan({ product: HIGH_PRODUCT, latest_invoice: { status, created: T0 } }), stored).tier).toBe("low");
  });

  it.each(UNPAID)("another plan's stored tier is never lent to a new plan whose own invoice is %s (29-REVIEW IN-05)", (status) => {
    const stored: StoredPlan = { subscriptionId: "sub_the_old_one", paidTier: "low", paidStatus: "active", pastDueSince: null };
    const other = plan({ id: "sub_the_new_one", product: HIGH_PRODUCT, latest_invoice: { status, created: T0 } });
    // Before, this read "low": the old plan's tier, on a plan nobody had paid for.
    expect(paidFactsFrom(other, stored).tier).toBeNull();
    // Paid, the new plan holds its own tier.
    expect(paidFactsFrom({ ...other, latest_invoice: { status: "paid", created: T0 } }, stored).tier).toBe("high");
  });

  it("a move up that was paid stores the higher tier", () => {
    const stored: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus: "active", pastDueSince: null };
    expect(paidFactsFrom(plan({ product: HIGH_PRODUCT }), stored).tier).toBe("high");
  });

  it("the same tier with an unpaid renewal invoice stays as it is: a renewal on its way is not a raise", () => {
    const stored: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "high", paidStatus: "active", pastDueSince: null };
    expect(paidFactsFrom(plan({ product: HIGH_PRODUCT, latest_invoice: { status: "open", created: T0 + 30 * DAY } }), stored).tier).toBe("high");
  });

  it("a lower tier at Stripe is written whether or not its invoice is paid: a tier may always come down", () => {
    const stored: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "high", paidStatus: "active", pastDueSince: null };
    expect(paidFactsFrom(plan({ product: LOW_PRODUCT, latest_invoice: { status: "open", created: T0 } }), stored).tier).toBe("low");
  });

  it.each([["canceled"], ["incomplete_expired"], [null]])(
    "buying again after a stored plan whose status is %s is a first purchase: unpaid, it stores no tier",
    (endedStatus) => {
      const stored: StoredPlan = { subscriptionId: "sub_the_old_one", paidTier: "high", paidStatus: endedStatus, pastDueSince: null };
      const again = plan({ id: "sub_the_new_one", product: HIGH_PRODUCT, status: "incomplete", latest_invoice: { status: "open", created: T0 } });
      expect(paidFactsFrom(again, stored).tier).toBeNull();
      expect(paidFactsFrom({ ...again, status: "active", latest_invoice: { status: "paid", created: T0 } }, stored).tier).toBe("high");
    },
  );
});

describe("when a plan ends", () => {
  it("a plan that renews has no end time", () => {
    expect(paidFactsFrom(plan(), null).cancelAt).toBeNull();
  });

  it("cancelled in Stripe's portal: cancel_at is set and cancel_at_period_end stays false", () => {
    const facts = paidFactsFrom(plan({ cancel_at: T0 + 30 * DAY, cancel_at_period_end: false }), null);
    expect(facts.cancelAt).toEqual(at(T0 + 30 * DAY));
    expect(facts.status).toBe("active");
  });

  it("cancelled the older way: cancel_at_period_end with no cancel_at ends at the period's end", () => {
    expect(paidFactsFrom(plan({ cancel_at_period_end: true, periodEnd: T0 + 12 * DAY }), null).cancelAt).toEqual(at(T0 + 12 * DAY));
  });

  it("both set: cancel_at is the time", () => {
    expect(paidFactsFrom(plan({ cancel_at: T0 + 5 * DAY, cancel_at_period_end: true }), null).cancelAt).toEqual(at(T0 + 5 * DAY));
  });

  it("an ended plan is stored as Stripe gives it: its status, and when it ended", () => {
    const ended = plan({ status: "canceled", ended_at: T0 + 31 * DAY, canceled_at: T0 + 3 * DAY, cancel_at: T0 + 30 * DAY });
    const facts = paidFactsFrom(ended, { subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus: "active", pastDueSince: null });
    expect(facts).toMatchObject({ status: "canceled", tier: "low", cancelAt: at(T0 + 31 * DAY), pastDueSince: null });
  });

  it("an ended plan with no end time of its own falls back to when it was to end, then to when it was cancelled", () => {
    expect(paidFactsFrom(plan({ status: "canceled", cancel_at: T0 + 30 * DAY, canceled_at: T0 + 3 * DAY }), null).cancelAt).toEqual(at(T0 + 30 * DAY));
    expect(paidFactsFrom(plan({ status: "canceled", canceled_at: T0 + 3 * DAY }), null).cancelAt).toEqual(at(T0 + 3 * DAY));
  });

  it("the reader gives an ended plan nothing, whatever tier and dates are stored for it", () => {
    const facts = paidFactsFrom(plan({ status: "canceled", ended_at: T0 + 31 * DAY }), null);
    const record = { grantTier: null, grantEndsAt: null, paidTier: facts.tier, paidStatus: facts.status, paidPeriodEnd: facts.periodEnd, paidCancelAt: facts.cancelAt, pastDueSince: facts.pastDueSince };
    expect(paidStanding(record, at(T0))).toBeNull();
  });
});

describe("the first failed charge is remembered once (D-06)", () => {
  const stored = (pastDueSince: Date | null, paidStatus = "past_due"): StoredPlan => ({ subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus, pastDueSince });
  const failing = (invoiceCreated: number) => plan({ status: "past_due", latest_invoice: { status: "open", created: invoiceCreated }, periodStart: T0 + 30 * DAY, periodEnd: T0 + 60 * DAY });

  it("the first time a plan is seen past due, the time is the unpaid invoice's own", () => {
    const facts = paidFactsFrom(failing(T0 + 30 * DAY), stored(null, "active"));
    expect(facts.status).toBe("past_due");
    expect(facts.pastDueSince).toEqual(at(T0 + 30 * DAY));
    expect(facts.tier).toBe("low");
  });

  it("a second failed charge never moves it: the stored time is kept", () => {
    const first = at(T0 + 30 * DAY);
    expect(paidFactsFrom(failing(T0 + 33 * DAY), stored(first)).pastDueSince).toEqual(first);
    expect(paidFactsFrom(failing(T0 + 38 * DAY), stored(first)).pastDueSince).toEqual(first);
  });

  it("failed then paid: the time is cleared as soon as the plan is no longer past due", () => {
    const paidAgain = plan({ status: "active", latest_invoice: { status: "paid", created: T0 + 30 * DAY } });
    expect(paidFactsFrom(paidAgain, stored(at(T0 + 30 * DAY))).pastDueSince).toBeNull();
  });

  it("paid then failed again a month later: a new first failure, counted from the new unpaid invoice", () => {
    const afterPaying = paidFactsFrom(plan({ status: "active" }), stored(at(T0 + 30 * DAY)));
    expect(afterPaying.pastDueSince).toBeNull();
    const next = paidFactsFrom(failing(T0 + 60 * DAY), { subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus: afterPaying.status, pastDueSince: afterPaying.pastDueSince });
    expect(next.pastDueSince).toEqual(at(T0 + 60 * DAY));
  });

  it("the stored time belongs to the stored plan: another plan past due starts its own count", () => {
    const other = { ...failing(T0 + 90 * DAY), id: "sub_another_plan" };
    expect(paidFactsFrom(other, stored(at(T0 + 30 * DAY))).pastDueSince).toEqual(at(T0 + 90 * DAY));
  });

  it.each([
    ["Stripe did not send the invoice along", "in_made_up"],
    ["there is no invoice", null],
  ] as const)("past due is never stored without a time: when %s, it counts from when the unpaid period began", (_name, invoice) => {
    const facts = paidFactsFrom({ ...failing(T0), latest_invoice: invoice }, stored(null, "active"));
    expect(facts.pastDueSince).toEqual(at(T0 + 30 * DAY));
  });

  it("past due with no invoice and no item still gets a time: when the plan was made", () => {
    const facts = paidFactsFrom(plan({ status: "past_due", latest_invoice: null, noItems: true, created: T0 + 2 * DAY }), null);
    expect(facts.pastDueSince).toEqual(at(T0 + 2 * DAY));
  });

  it.each(LIVE_STATUSES.filter((status) => status !== "past_due").map((status) => [status]))("a plan that is %s stores no first-failure time", (status) => {
    expect(paidFactsFrom(plan({ status }), stored(at(T0))).pastDueSince).toBeNull();
  });
});

/**
 * What a plan really charges (Phase 30, plan 30-03; D-15, T-30-20). An early user's plan is on a price of its own at
 * half the tier table's, so the figure to store is the one on the plan's own price at Stripe, never the table's. The
 * figures below are made up: what matters is that the one handed in is the one that comes out.
 */
describe("what a plan really charges is read from the price on the plan (Phase 30)", () => {
  const SAME: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus: "active", pastDueSince: null };

  it("the first item's own price, in cents, whatever the tier table says that plan costs", () => {
    expect(paidFactsFrom(plan({ amount: 311 }), null).amountCents).toBe(311);
    expect(paidFactsFrom(plan({ amount: 311, interval: "year" }), null).amountCents).toBe(311);
    expect(paidFactsFrom(plan({ amount: 777, product: HIGH_PRODUCT }), null).amountCents).toBe(777);
  });

  it("a plan with no item, or a price that carries no figure, stores none", () => {
    expect(paidFactsFrom(plan({ noItems: true }), null).amountCents).toBeNull();
    // As every plan in this file was made before Phase 30: a price with no figure on it at all.
    expect(paidFactsFrom(plan(), null).amountCents).toBeNull();
    expect(paidFactsFrom(plan({ amount: null }), null).amountCents).toBeNull();
  });

  it.each([[0], [-300], [2.5], [Number.NaN], [Number.POSITIVE_INFINITY], ["300"], [true], [{}], [2_147_483_648]])(
    "a figure that is not a whole number above zero that the record can hold (%s) is stored as none",
    (amount) => {
      expect(paidFactsFrom(plan({ amount }), null).amountCents).toBeNull();
    },
  );

  it("no plan at Stripe: no figure, with every other fact empty", () => {
    expect(paidFactsFrom(null, SAME).amountCents).toBeNull();
    expect(NO_PAID_FACTS.amountCents).toBeNull();
  });

  it("it is whatever Stripe has on the plan at each read: a renewal, a failed card and a cancellation leave it as it is", () => {
    const renewed = plan({ amount: 311, periodStart: T0 + 30 * DAY, periodEnd: T0 + 60 * DAY, latest_invoice: { status: "paid", created: T0 + 30 * DAY } });
    expect(paidFactsFrom(renewed, { ...SAME, amountCents: 311 }).amountCents).toBe(311);
    const failing = plan({ amount: 311, status: "past_due", latest_invoice: { status: "open", created: T0 + 30 * DAY } });
    expect(paidFactsFrom(failing, { ...SAME, amountCents: 311 })).toMatchObject({ status: "past_due", tier: "low", amountCents: 311 });
    const cancelled = plan({ amount: 311, cancel_at: T0 + 30 * DAY });
    expect(paidFactsFrom(cancelled, { ...SAME, amountCents: 311 })).toMatchObject({ cancelAt: at(T0 + 30 * DAY), amountCents: 311 });
  });

  it("an ended plan is stored as Stripe gives it, its price with it", () => {
    const ended = plan({ amount: 311, status: "canceled", ended_at: T0 + 31 * DAY });
    expect(paidFactsFrom(ended, { ...SAME, amountCents: 311 })).toMatchObject({ status: "canceled", tier: "low", amountCents: 311 });
  });

  // The price stored always belongs to the tier stored. A tier only goes up on a paid invoice, so while a higher
  // plan's bill is unpaid the record keeps the tier it held, and it keeps that tier's price with it: a shaper is never
  // shown the lower plan at the higher plan's price.
  it("a move up that has not been paid keeps the price the record held with the tier it held, and one that has been paid stores the new price", () => {
    const unpaid = plan({ amount: 777, product: HIGH_PRODUCT, latest_invoice: { status: "open", created: T0 } });
    expect(paidFactsFrom(unpaid, { ...SAME, amountCents: 311 })).toMatchObject({ tier: "low", amountCents: 311 });
    // A record that held the plan before any price was stored has none to keep.
    expect(paidFactsFrom(unpaid, SAME)).toMatchObject({ tier: "low", amountCents: null });
    expect(paidFactsFrom(unpaid, { ...SAME, amountCents: 2.5 })).toMatchObject({ tier: "low", amountCents: null });
    const paid = plan({ amount: 777, product: HIGH_PRODUCT });
    expect(paidFactsFrom(paid, { ...SAME, amountCents: 311 })).toMatchObject({ tier: "high", amountCents: 777 });
  });

  it("a first payment never finished stores no tier and no price: nothing was charged", () => {
    const unfinished = plan({ amount: 311, status: "incomplete", latest_invoice: { status: "open", created: T0 } });
    expect(paidFactsFrom(unfinished, NOTHING_STORED)).toMatchObject({ tier: null, amountCents: null });
    // Nor is a price lent from another plan the record held.
    expect(paidFactsFrom({ ...unfinished, id: "sub_another_plan" }, { ...SAME, amountCents: 311 })).toMatchObject({ tier: null, amountCents: null });
  });

  it("a plan on a product that is not ours stores no tier, and so no price", () => {
    expect(paidFactsFrom(plan({ amount: 311, product: "prod_someone_elses" }), SAME)).toMatchObject({ tier: null, amountCents: null });
  });

  it("a plan that moved down to a lower tier stores the lower plan's own price", () => {
    const stored: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "high", paidStatus: "active", pastDueSince: null, amountCents: 777 };
    expect(paidFactsFrom(plan({ amount: 311, latest_invoice: { status: "open", created: T0 } }), stored)).toMatchObject({ tier: "low", amountCents: 311 });
  });
});

// 30-REVIEW WR-01: a plan paid for before the launch moment is at the usual price, and must never be taken for one
// bought in the free month. This is the one rule for "the early user's price", read from the price list.
describe("the early user's price of a plan, from the price list (30-REVIEW WR-01)", () => {
  const EARLY = PRICES.filter((price) => price.set === "founders");
  const USUAL = PRICES.filter((price) => price.set === "normal");

  it("the price list holds four of each, and no figure is in both", () => {
    expect(EARLY).toHaveLength(4);
    expect(USUAL).toHaveLength(4);
    expect(EARLY.map((price) => price.cents).filter((cents) => USUAL.some((usual) => usual.cents === cents))).toEqual([]);
  });

  it.each(EARLY.map((price) => [price.lookupKey, price] as const))("%s: its own figure for its own plan and period, and nothing else", (_key, price) => {
    expect(isEarlyPrice(price.tier, price.interval, price.cents)).toBe(true);
    expect(isEarlyPrice(price.tier, price.interval, price.cents + 1)).toBe(false);
    expect(isEarlyPrice(price.tier, price.interval, price.cents - 1)).toBe(false);
    // The same figure for the other plan, or the other period, is not that plan's early price.
    expect(isEarlyPrice(price.tier === "low" ? "high" : "low", price.interval, price.cents)).toBe(false);
    expect(isEarlyPrice(price.tier, price.interval === "month" ? "year" : "month", price.cents)).toBe(false);
  });

  it.each(USUAL.map((price) => [price.lookupKey, price] as const))("%s, the usual price, is never the early one", (_key, price) => {
    expect(isEarlyPrice(price.tier, price.interval, price.cents)).toBe(false);
  });

  it.each([
    ["no figure", "low", "month", null],
    ["no figure at all", "low", "month", undefined],
    ["a figure that is text", "low", "month", String(EARLY[0].cents)],
    ["nothing", "low", "month", 0],
    ["a figure that is not a number", "low", "month", Number.NaN],
    ["no plan", null, "month", EARLY[0].cents],
    ["a plan the app does not know", "pro", "month", EARLY[0].cents],
    ["no period", "low", null, EARLY[0].cents],
    ["a period the app does not know", "low", "week", EARLY[0].cents],
  ])("%s: not the early price", (_name, tier, interval, cents) => {
    expect(isEarlyPrice(tier, interval, cents)).toBe(false);
  });

  it("the rule for a plan that opens before its first payment asks this one, so the two can never disagree", () => {
    const source = readFileSync(fileURLToPath(new URL("./plan-state.ts", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const from = source.indexOf("export function opensBeforeFirstCharge(");
    const body = source.slice(from, source.indexOf("\n}\n", from));
    expect(body).toMatch(/\bisEarlyPrice\(/);
    expect(body).not.toMatch(/PRICES/);
  });
});

describe("the GOOD plan an early user bought in their free month is stored before its first payment, and nothing else is (plan 30-11, D-24, T-30-66; plan 32-10, D-14)", () => {
  /** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The free month ends Feb 5, 2027 at the same hour. */
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCH)!.freeUntil;
  /** The first payment's moment as Stripe holds it: the free month's end, in seconds. */
  const ANCHOR = ENDS.getTime() / 1000;
  /** Ten days into the free month: the time of the read. `T0` is Jan 10, 2027 at noon UTC. */
  const NOW = at(T0);
  const CONTEXT: FirstChargeContext = { launchAt: LAUNCH, freeMonthEnds: ENDS, now: NOW };

  const priceOf = (set: "normal" | "founders", tier: "low" | "high", interval: "month" | "year") => PRICES.find((price) => price.set === set && price.tier === tier && price.interval === interval)!.cents;
  const productOf = (tier: "low" | "high") => (tier === "low" ? LOW_PRODUCT : HIGH_PRODUCT);
  const TIERS = ["low", "high"] as const;
  const WAITS = ["low"] as const;
  const INTERVALS = ["month", "year"] as const;

  /** A plan bought in the free month as Stripe is expected to report it: in force, no bill, the first payment ahead. */
  function bought(tier: "low" | "high" = "low", interval: "month" | "year" = "month", overrides: Parameters<typeof plan>[0] = {}): StripeSubscriptionLike {
    return plan({
      product: productOf(tier),
      interval,
      amount: priceOf("founders", tier, interval),
      status: "active",
      latest_invoice: null,
      billing_cycle_anchor: ANCHOR,
      periodStart: T0,
      periodEnd: ANCHOR,
      ...overrides,
    });
  }
  /** A bill that was paid, made at a moment in Stripe's seconds. */
  const paid = (created: number) => ({ status: "paid", created });
  /** The record of an account that already holds the lower plan under this same plan's id. */
  const HOLDS_LOWER: StoredPlan = { subscriptionId: "sub_made_up_one", paidTier: "low", paidStatus: "active", pastDueSince: null, amountCents: priceOf("founders", "low", "month") };

  it("the prices this table is built from are the price list's own: the early user's is half the usual", () => {
    for (const tier of TIERS) for (const interval of INTERVALS) expect(priceOf("founders", tier, interval) * 2).toBe(priceOf("normal", tier, interval));
    expect([priceOf("founders", "low", "month"), priceOf("founders", "low", "year"), priceOf("founders", "high", "month"), priceOf("founders", "high", "year")]).toEqual([300, 2400, 750, 6000]);
  });

  describe("opens with no paid bill", () => {
    // Only the plan the free month already gives waits (32-CONTEXT D-14). The EPIC plan is in the table below.
    const CASES = WAITS.flatMap((tier) => INTERVALS.flatMap((interval) => (["active", "trialing"] as const).map((status) => [tier, interval, status] as const)));

    it.each(CASES)("the %s plan by the %s, %s: stored at the early user's price, paid up to the first payment's moment", (tier, interval, status) => {
      const sub = bought(tier, interval, { status });
      expect(opensBeforeFirstCharge(sub, CONTEXT)).toBe(true);
      expect(paidFactsFrom(sub, NOTHING_STORED, CONTEXT)).toEqual({
        subscriptionId: sub.id,
        tier,
        interval,
        status,
        periodEnd: ENDS,
        cancelAt: null,
        pastDueSince: null,
        amountCents: priceOf("founders", tier, interval),
      });
      // And the reader holds it: nothing has been paid, and the plan is in force.
      const facts = paidFactsFrom(sub, NOTHING_STORED, CONTEXT);
      const record = { grantTier: null, grantEndsAt: null, paidTier: facts.tier, paidStatus: facts.status, paidPeriodEnd: facts.periodEnd, paidCancelAt: facts.cancelAt, pastDueSince: facts.pastDueSince };
      expect(paidStanding(record, NOW)?.tier).toBe(tier);
    });

    it.each(CASES)("the %s plan by the %s, %s: the stored paid time ends at the first payment whether Stripe's period ends there, later, earlier or is missing", (tier, interval, status) => {
      for (const periodEnd of [ANCHOR, ANCHOR + 30 * DAY, T0 + DAY, T0 + 365 * DAY]) {
        expect(paidFactsFrom(bought(tier, interval, { status, periodEnd }), NOTHING_STORED, CONTEXT).periodEnd, String(periodEnd)).toEqual(ENDS);
      }
      const whole = bought(tier, interval, { status });
      const [item] = whole.items.data;
      const noPeriod = { ...whole, items: { data: [{ price: item.price } as (typeof whole.items.data)[number]] } };
      expect(opensBeforeFirstCharge(noPeriod, CONTEXT)).toBe(true);
      expect(paidFactsFrom(noPeriod, NOTHING_STORED, CONTEXT)).toMatchObject({ tier, periodEnd: ENDS });
    });

    it("whatever Stripe reports for the bill before the first payment: none, one not yet due, its id alone", () => {
      for (const latest_invoice of [null, { status: "draft", created: T0 }, { status: "open", created: T0 }, { status: "void", created: T0 }, "in_made_up", { status: "paid", created: T0 }]) {
        const sub = bought("low", "month", { latest_invoice });
        expect(opensBeforeFirstCharge(sub, CONTEXT), JSON.stringify(latest_invoice)).toBe(true);
        expect(paidFactsFrom(sub, NOTHING_STORED, CONTEXT), JSON.stringify(latest_invoice)).toMatchObject({ tier: "low", periodEnd: ENDS, amountCents: 300 });
      }
    });

    it("one second before the first payment it still holds; the top plan with no paid bill never goes on a record that held the lower one", () => {
      const justBefore: FirstChargeContext = { ...CONTEXT, now: new Date(ENDS.getTime() - 1000) };
      expect(opensBeforeFirstCharge(bought("low", "year"), justBefore)).toBe(true);
      expect(paidFactsFrom(bought("low", "year"), NOTHING_STORED, justBefore)).toMatchObject({ tier: "low", interval: "year", amountCents: 2400, periodEnd: ENDS });
      expect(opensBeforeFirstCharge(bought("high", "year"), justBefore)).toBe(false);
      expect(paidFactsFrom(bought("high", "year"), HOLDS_LOWER, justBefore)).toMatchObject({ tier: "low", amountCents: 300 });
      // Paid for, it does: the tier goes up on the paid bill, as for any plan.
      expect(paidFactsFrom(bought("high", "year", { latest_invoice: paid(T0) }), HOLDS_LOWER, justBefore)).toMatchObject({ tier: "high", interval: "year", amountCents: 6000 });
    });

    it("a free month that ends past a second: the moment Stripe was told, rounded up, is still that account's own", () => {
      const ends = new Date(ENDS.getTime() + 400);
      const context: FirstChargeContext = { ...CONTEXT, freeMonthEnds: ends };
      expect(opensBeforeFirstCharge(bought("low", "month", { billing_cycle_anchor: ANCHOR + 1 }), context)).toBe(true);
      // One second further on is past the free month's end as Stripe could have been told it.
      expect(opensBeforeFirstCharge(bought("low", "month", { billing_cycle_anchor: ANCHOR + 2 }), context)).toBe(false);
    });
  });

  describe("does not open, and the record keeps what it held", () => {
    /** Each row is a plan as Stripe might report it and the account as the sync knows it. None may open anything. */
    const ROWS: readonly (readonly [string, StripeSubscriptionLike, FirstChargeContext | null | undefined])[] = [
      ...["incomplete", "incomplete_expired", "past_due", "unpaid", "paused", "canceled", "", "ACTIVE"].map((status) => [`Stripe's word for it is "${status}"`, bought("low", "month", { status }), CONTEXT] as const),
      ["no first payment's moment at all", bought("low", "month", { billing_cycle_anchor: undefined }), CONTEXT],
      ["a first payment's moment of nothing", bought("low", "month", { billing_cycle_anchor: null }), CONTEXT],
      ["a first payment's moment that is not a whole number of seconds", bought("low", "month", { billing_cycle_anchor: ANCHOR - 0.5 }), CONTEXT],
      ["a first payment's moment that is a text", bought("low", "month", { billing_cycle_anchor: String(ANCHOR) as never }), CONTEXT],
      ["a first payment's moment already past", bought("low", "month"), { ...CONTEXT, now: new Date(ENDS.getTime() + 1000) }],
      ["a first payment's moment that is now", bought("low", "month"), { ...CONTEXT, now: ENDS }],
      ["a first payment one second after the free month's end", bought("low", "month", { billing_cycle_anchor: ANCHOR + 1 }), CONTEXT],
      ["a first payment a month after the free month's end", bought("low", "month", { billing_cycle_anchor: ANCHOR + 30 * DAY }), CONTEXT],
      ["a first payment before the launch moment", bought("low", "month", { billing_cycle_anchor: LAUNCH.getTime() / 1000 - DAY }), { ...CONTEXT, now: new Date(LAUNCH.getTime() - 2 * DAY * 1000) }],
      ["a first payment at the launch moment itself", bought("low", "month", { billing_cycle_anchor: LAUNCH.getTime() / 1000 }), { ...CONTEXT, now: new Date(LAUNCH.getTime() - DAY * 1000) }],
      ...TIERS.flatMap((tier) => INTERVALS.map((interval) => [`the normal price of the ${tier} plan by the ${interval}`, bought(tier, interval, { amount: priceOf("normal", tier, interval) }), CONTEXT] as const)),
      ...[1, 299, 301, 0, -300, 300.5, null, undefined, "300", Number.NaN].map((amount) => [`an amount that is neither price (${String(amount)})`, bought("low", "month", { amount }), CONTEXT] as const),
      ["the lower plan's early price on the top plan", bought("high", "month", { amount: priceOf("founders", "low", "month") }), CONTEXT],
      ["the early price by the month on a plan by the year", bought("low", "year", { amount: priceOf("founders", "low", "month") }), CONTEXT],
      // The EPIC plan with nothing else wrong: it is paid for the day it is bought, and never waits (32-CONTEXT D-14).
      ...INTERVALS.flatMap((interval) => (["active", "trialing"] as const).map((status) => [`the top plan by the ${interval}, ${status}, at its own early price`, bought("high", interval, { status }), CONTEXT] as const)),
      ["a plan with no price figure", plan({ product: HIGH_PRODUCT, status: "active", latest_invoice: null, billing_cycle_anchor: ANCHOR }), CONTEXT],
      ["two items", { ...bought("low", "month"), items: { data: [...bought("low", "month").items.data, ...bought("high", "month").items.data] } }, CONTEXT],
      ["no item", bought("low", "month", { noItems: true }), CONTEXT],
      ["a product that is not ours", bought("low", "month", { product: "prod_someone_elses" }), CONTEXT],
      ["a period that is neither a month nor a year", bought("low", "month", { interval: "week" }), CONTEXT],
      ["an account with no launch moment", bought("low", "month"), { ...CONTEXT, launchAt: null }],
      ["an account with no free month's end", bought("low", "month"), { ...CONTEXT, freeMonthEnds: null }],
      ["a launch moment that is not a time", bought("low", "month"), { ...CONTEXT, launchAt: new Date(Number.NaN) }],
      ["a free month's end that is a text", bought("low", "month"), { ...CONTEXT, freeMonthEnds: ENDS.toISOString() as never }],
      ["a read with no time", bought("low", "month"), { ...CONTEXT, now: new Date(Number.NaN) }],
      ["no context at all", bought("low", "month"), undefined],
      ["a context of nothing", bought("low", "month"), null],
    ];

    it.each(ROWS)("%s", (_name, sub, context) => {
      expect(opensBeforeFirstCharge(sub, context)).toBe(false);
      // With nothing held, nothing is stored as a plan: no tier and no price.
      expect(paidFactsFrom(sub, NOTHING_STORED, context)).toMatchObject({ tier: null, amountCents: null });
      // With the lower plan held under this plan's id, a plan above it stays the lower one, at the price it held.
      const kept = paidFactsFrom(sub, HOLDS_LOWER, context);
      expect(["low", null]).toContain(kept.tier);
      expect(kept.tier).not.toBe("high");
    });

    it("the table is not empty-handed: the same plan with nothing wrong does open", () => {
      expect(opensBeforeFirstCharge(bought("low", "month"), CONTEXT)).toBe(true);
      expect(ROWS.length).toBeGreaterThan(40);
    });

    it("no plan at all opens nothing", () => {
      expect(opensBeforeFirstCharge(null, CONTEXT)).toBe(false);
      expect(paidFactsFrom(null, HOLDS_LOWER, CONTEXT)).toEqual(NO_PAID_FACTS);
    });

    it("read without the account's own moments, as every caller before this plan read it, the same plan waits for a paid bill", () => {
      expect(paidFactsFrom(bought("high", "month"), NOTHING_STORED)).toMatchObject({ tier: null, amountCents: null, periodEnd: ENDS });
      expect(paidFactsFrom(bought("high", "month", { latest_invoice: paid(T0) }), NOTHING_STORED)).toMatchObject({ tier: "high", amountCents: 750 });
    });

    it("the paid time of a plan that does not open is Stripe's own period, never the first payment's moment", () => {
      const normalPrice = bought("high", "month", { amount: priceOf("normal", "high", "month"), periodEnd: T0 + 30 * DAY });
      expect(paidFactsFrom(normalPrice, NOTHING_STORED, CONTEXT).periodEnd).toEqual(at(T0 + 30 * DAY));
    });
  });

  describe("after the first payment's moment the plan is read like any other", () => {
    const AFTER: FirstChargeContext = { ...CONTEXT, now: new Date(ENDS.getTime() + 60_000) };
    /** The plan once Stripe has made its first bill: a period from the first payment's moment on. */
    const billed = (tier: "low" | "high", invoice: StripeSubscriptionLike["latest_invoice"], overrides: Parameters<typeof plan>[0] = {}) =>
      bought(tier, "month", { latest_invoice: invoice, periodStart: ANCHOR, periodEnd: ANCHOR + 30 * DAY, ...overrides });
    const stored = (tier: "low" | "high"): StoredPlan => ({ subscriptionId: "sub_made_up_one", paidTier: tier, paidStatus: "active", pastDueSince: null, amountCents: priceOf("founders", tier, "month") });

    it.each(TIERS)("a %s plan already stored keeps its plan while the first bill is open and unpaid", (tier) => {
      const sub = billed(tier, { status: "open", created: ANCHOR });
      expect(opensBeforeFirstCharge(sub, AFTER)).toBe(false);
      expect(paidFactsFrom(sub, stored(tier), AFTER)).toMatchObject({ tier, status: "active", periodEnd: at(ANCHOR + 30 * DAY), amountCents: priceOf("founders", tier, "month") });
    });

    it.each(TIERS)("a %s plan never stored gets nothing until the bill is paid", (tier) => {
      for (const invoice of [null, { status: "open", created: ANCHOR }, { status: "draft", created: ANCHOR }]) {
        expect(paidFactsFrom(billed(tier, invoice), NOTHING_STORED, AFTER), JSON.stringify(invoice)).toMatchObject({ tier: null, amountCents: null });
      }
    });

    it.each(TIERS)("a paid bill stores the %s plan as ever, with the period Stripe gives", (tier) => {
      for (const before of [NOTHING_STORED, stored(tier)]) {
        expect(paidFactsFrom(billed(tier, paid(ANCHOR)), before, AFTER)).toMatchObject({
          tier,
          status: "active",
          periodEnd: at(ANCHOR + 30 * DAY),
          amountCents: priceOf("founders", tier, "month"),
          pastDueSince: null,
        });
      }
    });

    it("a first bill that fails: past due from the failure's own time, kept at every later read, and held by the reader for 14 days from it and no longer", () => {
      const failedAt = ANCHOR + 3600;
      const failed = billed("high", { status: "open", created: failedAt }, { status: "past_due" });
      const facts = paidFactsFrom(failed, stored("high"), AFTER);
      expect(facts).toMatchObject({ tier: "high", status: "past_due", pastDueSince: at(failedAt), amountCents: 750 });

      // A second failure, days later, never moves the first one's time.
      const again = billed("high", { status: "open", created: failedAt + 3 * DAY }, { status: "past_due" });
      const later = paidFactsFrom(again, { ...stored("high"), paidStatus: "past_due", pastDueSince: at(failedAt) }, { ...AFTER, now: at(failedAt + 3 * DAY) });
      expect(later.pastDueSince).toEqual(at(failedAt));

      const record = { grantTier: null, grantEndsAt: null, paidTier: facts.tier, paidStatus: facts.status, paidPeriodEnd: facts.periodEnd, paidCancelAt: facts.cancelAt, pastDueSince: facts.pastDueSince };
      const lastSecond = at(failedAt + CARD_GRACE_DAYS * DAY - 1);
      expect(CARD_GRACE_DAYS).toBe(14);
      expect(paidStanding(record, lastSecond)).toMatchObject({ tier: "high", fixBy: at(failedAt + 14 * DAY) });
      expect(paidStanding(record, at(failedAt + 14 * DAY))).toBeNull();
    });

    it("a first bill that fails on a plan the record never held opens nothing", () => {
      const failed = billed("high", { status: "open", created: ANCHOR + 3600 }, { status: "past_due" });
      expect(paidFactsFrom(failed, NOTHING_STORED, AFTER)).toMatchObject({ tier: null, status: "past_due" });
    });
  });

  describe("cancelled before the first payment", () => {
    const record = (facts: ReturnType<typeof paidFactsFrom>) => ({
      grantTier: null,
      grantEndsAt: null,
      paidTier: facts.tier,
      paidStatus: facts.status,
      paidPeriodEnd: facts.periodEnd,
      paidCancelAt: facts.cancelAt,
      pastDueSince: facts.pastDueSince,
    });

    it.each([
      ["Stripe says it ends with the period, and reports a period that ends later", bought("low", "month", { cancel_at_period_end: true, periodEnd: ANCHOR + 30 * DAY })],
      ["Stripe says it ends with the period, and reports a period that ends at the first payment", bought("low", "month", { cancel_at_period_end: true })],
      ["Stripe names the moment it ends: the first payment's own", bought("low", "month", { cancel_at: ANCHOR })],
      ["the lower plan, ending with the period", bought("low", "year", { cancel_at_period_end: true, periodEnd: T0 + 365 * DAY })],
    ])("%s: the stored end is the first payment's moment, and the reader holds the plan until that moment exactly and not a second more", (_name, sub) => {
      expect(opensBeforeFirstCharge(sub, CONTEXT)).toBe(true);
      const facts = paidFactsFrom(sub, NOTHING_STORED, CONTEXT);
      expect(facts.cancelAt).toEqual(ENDS);
      expect(facts.periodEnd).toEqual(ENDS);
      expect(paidStanding(record(facts), new Date(ENDS.getTime() - 1000))?.tier).toBe(facts.tier);
      expect(paidStanding(record(facts), new Date(ENDS.getTime() - 1000))?.until).toEqual(ENDS);
      expect(paidStanding(record(facts), ENDS)).toBeNull();
      expect(paidStanding(record(facts), new Date(ENDS.getTime() + 1000))).toBeNull();
    });

    it("a moment Stripe names that is sooner than the first payment is kept: the plan stops then", () => {
      const sooner = T0 + 5 * DAY;
      const facts = paidFactsFrom(bought("low", "month", { cancel_at: sooner }), NOTHING_STORED, CONTEXT);
      expect(facts.cancelAt).toEqual(at(sooner));
      expect(paidStanding(record(facts), at(sooner))).toBeNull();
    });

    it("a moment Stripe names that is later than the first payment is stored as ever: the app never moves a moment Stripe named", () => {
      const later = ANCHOR + 10 * DAY;
      const facts = paidFactsFrom(bought("low", "month", { cancel_at: later }), NOTHING_STORED, CONTEXT);
      expect(facts.cancelAt).toEqual(at(later));
      // The paid time still ends at the first payment's moment: that is when Stripe takes it.
      expect(facts.periodEnd).toEqual(ENDS);
    });

    it("ended outright before the first payment: stored as ended, and it opens nothing", () => {
      const ended = bought("high", "month", { status: "canceled", canceled_at: T0 + DAY, ended_at: T0 + DAY });
      expect(opensBeforeFirstCharge(ended, CONTEXT)).toBe(false);
      const facts = paidFactsFrom(ended, HOLDS_LOWER, CONTEXT);
      expect(facts.status).toBe("canceled");
      expect(paidStanding(record(facts), NOW)).toBeNull();
    });
  });

  describe("the latest bill of a plan: paid, or not", () => {
    it("no bill at all, and a bill that is not paid, are not paid", () => {
      expect(hasNoPaidBill(bought())).toBe(true);
      for (const status of ["open", "draft", "void", "uncollectible", null]) expect(hasNoPaidBill(bought("low", "month", { latest_invoice: { status, created: T0 } })), String(status)).toBe(true);
    });

    it("a paid bill is paid, and a bill named only by its id is taken for paid: nothing is ended on a guess", () => {
      expect(hasNoPaidBill(bought("low", "month", { latest_invoice: paid(T0) }))).toBe(false);
      expect(hasNoPaidBill(bought("low", "month", { latest_invoice: "in_made_up" }))).toBe(false);
    });
  });

  describe("the rule reads a plan cut down to what it needs", () => {
    it("a plan as moving up reads one, carrying its first payment's moment and its price's figure, is judged the same", () => {
      const whole = bought("low", "year");
      const cut = { status: whole.status, billing_cycle_anchor: whole.billing_cycle_anchor, items: { data: whole.items.data.map((item) => ({ price: item.price })) } };
      expect(opensBeforeFirstCharge(cut, CONTEXT)).toBe(true);
      expect(opensBeforeFirstCharge({ ...cut, billing_cycle_anchor: undefined }, CONTEXT)).toBe(false);
      expect(opensBeforeFirstCharge({ ...cut, items: { data: cut.items.data.map((item) => ({ price: { ...item.price, unit_amount: undefined } })) } }, CONTEXT)).toBe(false);
    });
  });

  describe("the rule has four callers, each in its own file", () => {
    const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
    const RULE = "opensBeforeFirstCharge";
    const HOME = "lib/billing/plan-state.ts";
    /**
     * The files besides the rule's own that name it, and the one function in each that calls it (plan 30-12): the
     * three doors that must each know a plan bought in the free month and not yet charged when they see one.
     */
    const ALSO_NAMED_IN: Readonly<Record<string, string>> = {
      // The checkout's look at the one live plan: is it the lower plan, waiting, that the top plan may take the place of?
      "lib/billing/checkout.ts": "async function waitingLowerPlanAlone(",
      // The read's ending of the plan that gives way, once the top plan is bought.
      "lib/billing/sync.ts": "function planThatGivesWay(",
      // The move up's standing: a plan not yet charged never moves up through Stripe's page.
      "lib/billing/move-up.ts": "export function moveUpStanding(",
    };

    /** A file's code with its comments taken out, so a sentence about the rule is never taken for a call. */
    const codeOf = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

    function sourceFiles(dir: string): string[] {
      return readdirSync(join(REPO_ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) return entry.name === "__fixtures__" || entry.name === "node_modules" ? [] : sourceFiles(path);
        return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
      });
    }

    /**
     * What is wrong with where the rule is named: a file that may not name it, or a file naming it more often than its
     * one call needs. Its own file names it twice (where it is written, and the one call); each other file names it
     * twice too (where it is brought in, and the one call).
     */
    function complaints(files: ReadonlyMap<string, string>): string[] {
      const found: string[] = [];
      for (const [file, source] of files) {
        const named = codeOf(source).match(new RegExp(`\\b${RULE}\\b`, "g"))?.length ?? 0;
        if (named === 0) continue;
        if (file === HOME || file in ALSO_NAMED_IN) {
          if (named !== 2) found.push(`${file} names ${RULE} ${named} times`);
        } else {
          found.push(`${file} names ${RULE}`);
        }
      }
      return found;
    }

    /** One function of a file, from the line it starts on to the closing brace at the start of a line. */
    function bodyOf(code: string, start: string): string {
      const from = code.indexOf(start);
      if (from < 0) throw new Error(`no ${start} in the file`);
      return code.slice(from, code.indexOf("\n}\n", from));
    }

    const FILES = new Map(["lib", "app", "components"].flatMap((dir) => sourceFiles(dir)).map((file) => [file.split(sep).join("/"), readFileSync(join(REPO_ROOT, file), "utf8")] as const));

    it("the walk reads the app's own code: hundreds of files, the rule's home among them, and no test", () => {
      expect(FILES.size).toBeGreaterThan(300);
      expect(FILES.has(HOME)).toBe(true);
      expect(FILES.has("app/actions/billing.ts")).toBe(true);
      expect([...FILES.keys()].filter((file) => /\.test\.|__fixtures__/.test(file))).toEqual([]);
      expect(relative(REPO_ROOT, join(REPO_ROOT, HOME)).split(sep).join("/")).toBe(HOME);
    });

    it("it is called from paidFactsFrom, the checkout's look at the one live plan, the read's ending of the plan that gives way and the move up's standing, and from nowhere else under lib/, app/ and components/", () => {
      expect(complaints(FILES)).toEqual([]);
      const home = codeOf(FILES.get(HOME)!);
      expect(home).toContain(`export function ${RULE}(`);
      expect(bodyOf(home, "export function paidFactsFrom(").match(new RegExp(`\\b${RULE}\\(`, "g"))).toHaveLength(1);
      expect(Object.keys(ALSO_NAMED_IN).sort()).toEqual(["lib/billing/checkout.ts", "lib/billing/move-up.ts", "lib/billing/sync.ts"]);
      for (const [file, caller] of Object.entries(ALSO_NAMED_IN)) {
        expect(bodyOf(codeOf(FILES.get(file)!), caller).match(new RegExp(`\\b${RULE}\\(`, "g")), file).toHaveLength(1);
      }
    });

    it("a fifth caller is caught, by its file: another file, and a second call in a file that has its one", () => {
      const elsewhere = new Map(FILES).set("lib/billing/portal.ts", `${FILES.get("lib/billing/portal.ts") ?? ""}\nconst open = ${RULE}(plan, context);\n`);
      expect(complaints(elsewhere)).toEqual([`lib/billing/portal.ts names ${RULE}`]);
      const twice = new Map(FILES).set(HOME, `${FILES.get(HOME)}\nexport const alsoOpen = (plan: never) => ${RULE}(plan, null);\n`);
      expect(complaints(twice)).toEqual([`${HOME} names ${RULE} 3 times`]);
      const again = new Map(FILES).set("lib/billing/sync.ts", `${FILES.get("lib/billing/sync.ts")}\nconst alsoOpen = ${RULE}(null, null);\n`);
      expect(complaints(again)).toEqual([`lib/billing/sync.ts names ${RULE} 3 times`]);
      // A sentence about the rule in a comment is not a call.
      const said = new Map(FILES).set("lib/billing/portal.ts", `${FILES.get("lib/billing/portal.ts")}\n// ${RULE} decides this, in plan-state.ts.\n/** See ${RULE}. */\n`);
      expect(complaints(said)).toEqual([]);
    });
  });
});
