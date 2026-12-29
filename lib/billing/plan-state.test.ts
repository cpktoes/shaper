import { describe, expect, it } from "vitest";
import { paidStanding } from "@/lib/entitlements/reader";
import {
  LIVE_STATUSES,
  NO_PAID_FACTS,
  governingSubscription,
  hasLivePlan,
  isLiveStatus,
  countedPlans,
  liveCount,
  paidFactsFrom,
  storedTier,
  tierOfProduct,
  type StoredPlan,
  type StripeSubscriptionLike,
} from "./plan-state";
import { PRODUCTS } from "./stripe-catalog";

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
