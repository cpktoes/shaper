import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { FAKE_PRODUCT, fakeBilling, type FakeBilling, type FakeSubscription } from "./__fixtures__/fake-billing";
import { moveUpText, moveUpWords, moveUpWordsVersion } from "./billing-copy";
import { BILLING_STAND_IN_CHOICES, billingStandInFacts, type BillingStandInChoice } from "./billing-stand-in";
import { MAX_CONSENTS_AN_HOUR } from "./checkout";
import {
  CONSENT_KIND_MOVE_UP,
  MOVE_UP_STANDINGS,
  moveUpOfferFor,
  moveUpOfferOf,
  moveUpSessionParams,
  moveUpStanding,
  moveUpTarget,
  pretendMoveUpPlans,
  startMoveUpFor,
  type MoveUpDeps,
  type MoveUpPlanLike,
  type MoveUpSessionParams,
} from "./move-up";
import { planDayText } from "./plan-view";
import { PORTAL_MARK_KEY, type ObservedPortalSetup } from "./portal-configs";
import { STRIPE_CURRENCY, STRIPE_KEY_ENV } from "./stripe-catalog";
import { moveUpPlanLike, moveUpStripeForServer, moveUpStripeOn } from "./stripe-client";
import { syncFromStripe } from "./sync";

/**
 * Moving up from the lower paid plan to the higher one (Phase 29, plan 29-06; D-01, D-04), the way the sandbox proved
 * on 2026-12-28: Stripe's own page, opened straight on confirming the one change.
 *
 * Every rule is asked here with a pretend Stripe and a pretend record (`fakeBilling`), no network and no key. Every
 * plan's name and price is read from the tier table and the price list, never typed.
 */

const OWNER = "user_mover";
const ORIGIN = "https://www.shaperassistant.com";
const ZONE = "America/Los_Angeles";
const DAY_SECONDS = 24 * 60 * 60;

/** The fake's own id for the price under a lookup key. */
const priceId = (lookupKey: string) => `price_fake_${lookupKey}`;

/** Today's prices at Stripe, by lookup key, as the rule is handed them. */
const TODAY = new Map<string, string>([
  ["low_month", priceId("low_month")],
  ["low_year", priceId("low_year")],
  ["high_month", priceId("high_month")],
  ["high_year", priceId("high_year")],
]);

/** A plan as the rule reads one. With nothing said: the lower paid plan by the month, on today's price, paid up and renewing. */
function plan(overrides: Partial<Omit<MoveUpPlanLike, "items">> & { tier?: "low" | "high"; interval?: string; price?: string; items?: number; product?: string } = {}): MoveUpPlanLike {
  const { tier = "low", interval = "month", price, items = 1, product, ...rest } = overrides;
  const item = {
    id: "si_fake_one",
    current_period_end: 1_800_000_000,
    price: { id: price ?? priceId(`${tier}_${interval}`), product: product ?? FAKE_PRODUCT[tier], recurring: { interval } },
  };
  return {
    id: "sub_fake_one",
    status: "active",
    cancel_at: null,
    cancel_at_period_end: false,
    items: { data: Array.from({ length: items }, (_unused, index) => ({ ...item, id: `si_fake_${index}` })) },
    ...rest,
  };
}

describe("who may move up", () => {
  it("there are five standings, and only one of them moves up", () => {
    expect([...MOVE_UP_STANDINGS]).toEqual(["can", "not-good", "ending", "card-failed", "other-price"]);
  });

  it.each(["month", "year"])("the lower paid plan by the %s, live, on today's price, not cancelled and not past due: can", (interval) => {
    expect(moveUpStanding(plan({ interval }), TODAY)).toBe("can");
  });

  it("no plan at all, and the higher paid plan, have nothing to move up from", () => {
    expect(moveUpStanding(null, TODAY)).toBe("not-good");
    expect(moveUpStanding(plan({ tier: "high" }), TODAY)).toBe("not-good");
    expect(moveUpStanding(plan({ tier: "high", interval: "year" }), TODAY)).toBe("not-good");
  });

  it("a plan that has ended, and a plan on a product that is not one of the two, are no plan to move up from", () => {
    for (const status of ["canceled", "incomplete_expired", "paused"]) expect(moveUpStanding(plan({ status }), TODAY), status).toBe("not-good");
    expect(moveUpStanding(plan({ product: "prod_something_else" }), TODAY)).toBe("not-good");
  });

  it("a plan with a cancel time, by either of Stripe's two ways of saying so, is ending", () => {
    expect(moveUpStanding(plan({ cancel_at: 1_800_000_000 }), TODAY)).toBe("ending");
    expect(moveUpStanding(plan({ cancel_at_period_end: true }), TODAY)).toBe("ending");
  });

  it("a plan that is past due, or waiting on its first payment, has a card to fix first", () => {
    for (const status of ["past_due", "unpaid", "incomplete"]) expect(moveUpStanding(plan({ status }), TODAY), status).toBe("card-failed");
    // A failed card is said before a cancel time: the card is the thing to fix.
    expect(moveUpStanding(plan({ status: "past_due", cancel_at: 1_800_000_000 }), TODAY)).toBe("card-failed");
  });

  it("the lower paid plan on any price but today's is on another price: a founders' price, a price since replaced, or no price Stripe holds under the key", () => {
    expect(moveUpStanding(plan({ price: priceId("founders_low_month") }), TODAY)).toBe("other-price");
    expect(moveUpStanding(plan({ price: "price_replaced_last_year" }), TODAY)).toBe("other-price");
    expect(moveUpStanding(plan(), new Map())).toBe("other-price");
    // The other period's price is not this plan's own either.
    expect(moveUpStanding(plan({ interval: "year", price: priceId("low_month") }), TODAY)).toBe("other-price");
  });

  it("a plan the app never sells is not moved up from here: a trial, a period that is neither, more than one item", () => {
    expect(moveUpStanding(plan({ status: "trialing" }), TODAY)).toBe("other-price");
    expect(moveUpStanding(plan({ interval: "week" }), TODAY)).toBe("other-price");
    expect(moveUpStanding(plan({ items: 2 }), TODAY)).toBe("other-price");
  });

  it("the first and the last instant of a paid period move up alike: the standing never reads a clock", () => {
    for (const current_period_end of [1, 1_800_000_000, 4_000_000_000]) {
      const one = plan();
      const moved = { ...one, items: { data: [{ ...one.items.data[0], current_period_end }] } };
      expect(moveUpStanding(moved, TODAY)).toBe("can");
    }
  });
});

describe("what a plan moves up to", () => {
  it("the lower paid plan by the month moves up to the higher by the month, and by the year to the higher by the year", () => {
    expect(moveUpTarget(plan({ interval: "month" }))).toBe("high_month");
    expect(moveUpTarget(plan({ interval: "year" }))).toBe("high_year");
  });

  it("nothing else has a target: no plan, the higher plan, another product, another period, more than one item", () => {
    expect(moveUpTarget(null)).toBeNull();
    expect(moveUpTarget(plan({ tier: "high" }))).toBeNull();
    expect(moveUpTarget(plan({ product: "prod_something_else" }))).toBeNull();
    expect(moveUpTarget(plan({ interval: "week" }))).toBeNull();
    expect(moveUpTarget(plan({ items: 2 }))).toBeNull();
  });

  it("the target is never a founders' price and never a move down or across", () => {
    for (const interval of ["month", "year"]) {
      const target = moveUpTarget(plan({ interval }))!;
      expect(target.startsWith("founders_")).toBe(false);
      expect(target).toBe(`high_${interval}`);
    }
  });
});

describe("what a shaper is offered, from the plans Stripe holds", () => {
  it("no live plan: they may buy, as anyone may", () => {
    expect(moveUpOfferOf([], TODAY, ZONE)).toEqual({ kind: "buy" });
    expect(moveUpOfferOf([plan({ status: "canceled" })], TODAY, ZONE)).toEqual({ kind: "buy" });
  });

  it.each(["month", "year"] as const)("a plan that can move up, by the %s: the words for its own period, with the day it renews where the shaper is", (interval) => {
    const one = plan({ interval });
    const offer = moveUpOfferOf([one], TODAY, ZONE);
    const day = planDayText(new Date(one.items.data[0].current_period_end * 1000), ZONE)!;
    expect(offer).toMatchObject({ kind: "move-up", interval, words: moveUpWords(interval, day), wordsVersion: moveUpWordsVersion(interval, day), text: moveUpText(interval, day) });
  });

  it("the day is the calendar day of the renewal where the shaper is, so it reads as Your plan's own", () => {
    // 2027-01-21 02:00 by the world clock is still the 20th in California.
    const end = Date.UTC(2027, 0, 21, 2) / 1000;
    const one = plan();
    const late = { ...one, items: { data: [{ ...one.items.data[0], current_period_end: end }] } };
    const here = moveUpOfferOf([late], TODAY, "America/Los_Angeles");
    const there = moveUpOfferOf([late], TODAY, "Europe/London");
    if (here.kind !== "move-up" || there.kind !== "move-up") throw new Error("no offer");
    expect(here.text).toContain("Jan 20, 2027");
    expect(there.text).toContain("Jan 21, 2027");
    expect(here.wordsVersion).not.toBe(there.wordsVersion);
  });

  it.each([
    ["the higher paid plan", plan({ tier: "high" }), "not-good"],
    ["a cancelled plan", plan({ cancel_at: 1_800_000_000 }), "ending"],
    ["a plan past due", plan({ status: "past_due" }), "card-failed"],
    ["a founders' price", plan({ price: priceId("founders_low_month") }), "other-price"],
  ] as const)("%s is sent to Your plan, and is shown no words to agree to", (_name, one, standing) => {
    expect(moveUpOfferOf([one], TODAY, ZONE)).toEqual({ kind: "your-plan", standing });
  });

  it("two live plans on one account are never moved: that is for the founder to sort out", () => {
    expect(moveUpOfferOf([plan(), plan({ id: "sub_fake_two" })], TODAY, ZONE)).toEqual({ kind: "your-plan", standing: "other-price" });
  });

  it("an ended plan beside a live one does not count: the live one is the plan", () => {
    expect(moveUpOfferOf([plan({ id: "sub_fake_old", status: "canceled" }), plan()], TODAY, ZONE).kind).toBe("move-up");
  });
});

describe("the one request that opens Stripe's page", () => {
  const params = moveUpSessionParams({
    customerId: "cus_fake_1",
    setupId: "bpc_fake_month",
    subscriptionId: "sub_fake_1",
    itemId: "si_fake_1",
    targetPriceId: priceId("high_month"),
    origin: ORIGIN,
    returnPath: "/design/rails",
  });

  it("opens straight on confirming the change of the plan's one item to the one price, and names nothing else", () => {
    expect(params).toEqual<MoveUpSessionParams>({
      customer: "cus_fake_1",
      configuration: "bpc_fake_month",
      return_url: `${ORIGIN}/design/rails?plan=changed`,
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: { subscription: "sub_fake_1", items: [{ id: "si_fake_1", price: priceId("high_month"), quantity: 1 }] },
        after_completion: { type: "redirect", redirect: { return_url: `${ORIGIN}/design/rails?plan=welcome` } },
      },
    });
  });

  it("once confirmed and paid, Stripe sends the shaper back where they were with the welcome mark; backing out, with the mark that only reads the plan again", () => {
    expect(params.flow_data.after_completion.redirect.return_url).toBe(`${ORIGIN}/design/rails?plan=welcome`);
    expect(params.return_url).toBe(`${ORIGIN}/design/rails?plan=changed`);
  });

  it("carries no amount, no proration setting and no card: Stripe's page works the figure out and shows it", () => {
    const sent = JSON.stringify(params);
    for (const never of ["amount", "proration", "payment_method", "discount", "trial", "coupon"]) expect(sent, never).not.toContain(never);
  });
});

// -----------------------------------------------------------------------------------------------------------------------------
// With the pretend Stripe and the pretend record
// -----------------------------------------------------------------------------------------------------------------------------

interface Bench {
  billing: FakeBilling;
  deps: MoveUpDeps;
  customerId: string;
  /** Every request made to open Stripe's page, with the idempotency key it carried. */
  sessions: { params: MoveUpSessionParams; idempotencyKey: string }[];
  /** The switched-on portal setups the pretend Stripe holds. A test may change it. */
  setups: ObservedPortalSetup[];
  /** Puts a plan on a price the fake does not hold under any of today's keys. */
  priceOverride: Map<string, string>;
}

function setup(name: string, id: string): ObservedPortalSetup {
  return {
    id,
    active: true,
    isDefault: false,
    livemode: false,
    mark: name,
    name,
    headline: null,
    privacyUrl: null,
    termsUrl: null,
    returnUrl: null,
    loginPage: false,
    customerUpdate: false,
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [],
    prorationBehavior: "always_invoice",
    scheduleConditions: [],
    cancelEnabled: false,
    cancelMode: null,
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
    paymentMethodUpdate: false,
    invoiceHistory: false,
  };
}

/** An account with a customer at the pretend Stripe, and the four move-up parts wired over the same pretend plans. */
function bench(): Bench {
  const billing = fakeBilling();
  const customerId = billing.stripe.addCustomer(OWNER);
  billing.store.addRow(OWNER, { stripeCustomerId: customerId });
  const sessions: Bench["sessions"] = [];
  const setups = [setup("manage", "bpc_fake_manage"), setup("move-up-month", "bpc_fake_month"), setup("move-up-year", "bpc_fake_year"), setup("founders", "bpc_fake_founders")];
  const priceOverride = new Map<string, string>();

  const moveUp: MoveUpDeps["moveUp"] = {
    async plansOf(asked) {
      billing.calls.push("moveUp.plansOf");
      return billing.stripe.subscriptions
        .filter((subscription) => subscription.customer === asked)
        .map((subscription): MoveUpPlanLike => {
          const item = subscription.items.data[0];
          const product = typeof item.price.product === "string" ? item.price.product : item.price.product.id;
          const price = billing.stripe.prices.find((one) => one.product === product && one.interval === item.price.recurring?.interval && !one.lookupKey.startsWith("founders_"));
          return {
            id: subscription.id,
            status: subscription.status,
            cancel_at: subscription.cancel_at,
            cancel_at_period_end: subscription.cancel_at_period_end,
            items: {
              data: [
                {
                  id: `si_${subscription.id}`,
                  current_period_end: item.current_period_end,
                  price: { id: priceOverride.get(subscription.id) ?? price?.id ?? "price_fake_unknown", product, recurring: item.price.recurring },
                },
              ],
            },
          };
        });
    },
    async portalSetups() {
      billing.calls.push("moveUp.portalSetups");
      return setups;
    },
    async createMoveUpSession(params, idempotencyKey) {
      billing.calls.push("moveUp.createMoveUpSession");
      const before = sessions.find((session) => session.idempotencyKey === idempotencyKey);
      if (!before) sessions.push({ params: structuredClone(params), idempotencyKey });
      return `https://billing.stripe.example/p/session/${idempotencyKey}`;
    },
  };

  return { billing, deps: { billing: billing.deps, moveUp }, customerId, sessions, setups, priceOverride };
}

/** The version of the words the server would show this account for a plan, as the window would send it back. */
function versionFor(subscription: FakeSubscription, interval: "month" | "year" = "month"): string {
  return moveUpWordsVersion(interval, planDayText(new Date(subscription.items.data[0].current_period_end * 1000), ZONE)!);
}

const press = (overrides: Partial<Parameters<typeof startMoveUpFor>[1]> = {}): Parameters<typeof startMoveUpFor>[1] => ({
  clerkUserId: OWNER,
  agreed: true,
  wordsVersion: "",
  origin: ORIGIN,
  returnPath: "/",
  timeZone: ZONE,
  ...overrides,
});

describe("asking the server what a press on the higher plan's button should open", () => {
  it("an account that has never started a checkout may buy: Stripe is not even asked", async () => {
    const billing = fakeBilling();
    billing.store.addRow("user_new");
    const { deps } = bench();
    expect(await moveUpOfferFor({ ...deps, billing: billing.deps }, { clerkUserId: "user_new", timeZone: ZONE })).toEqual({ kind: "buy" });
    expect(await moveUpOfferFor({ ...deps, billing: billing.deps }, { clerkUserId: "user_nobody", timeZone: ZONE })).toEqual({ kind: "buy" });
    expect(billing.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
  });

  it("a customer with no live plan may buy: a tier held by a gift alone never stands in the way", async () => {
    const { billing, deps } = bench();
    billing.store.rows.get(OWNER)!.grantTier = "low";
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE })).toEqual({ kind: "buy" });
  });

  it("a live plan on today's lower price is offered the move, in the words for its own period", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "low_year" });
    const offer = await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE });
    const day = planDayText(new Date(held.items.data[0].current_period_end * 1000), ZONE)!;
    expect(offer).toMatchObject({ kind: "move-up", interval: "year", words: moveUpWords("year", day), wordsVersion: moveUpWordsVersion("year", day) });
    // Reading only: nothing is written and no page of Stripe's is opened by asking.
    expect(billing.calls.filter((call) => /recordConsent|createMoveUpSession|writePaidFacts/.test(call))).toEqual([]);
  });

  it.each([
    ["the higher paid plan", { lookupKey: "high_month" }, "not-good"],
    ["a cancelled plan", { cancel_at: 1_900_000_000 }, "ending"],
    ["a plan past due", { status: "past_due" }, "card-failed"],
  ] as const)("%s is sent to Your plan", async (_name, overrides, standing) => {
    const { billing, deps, customerId } = bench();
    billing.stripe.addSubscription(customerId, overrides);
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE })).toEqual({ kind: "your-plan", standing });
  });

  it("a plan on a founders' price, or any price but today's, is sent to Your plan", async () => {
    const { billing, deps, customerId, priceOverride } = bench();
    const held = billing.stripe.addSubscription(customerId);
    priceOverride.set(held.id, priceId("founders_low_month"));
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE })).toEqual({ kind: "your-plan", standing: "other-price" });
  });

  it("a price at Stripe that is not the tier table's stops the offer: nothing is shown on a wrong figure", async () => {
    for (const wrong of ["low_month", "high_month"]) {
      const { billing, deps, customerId } = bench();
      billing.stripe.addSubscription(customerId);
      billing.stripe.prices.find((price) => price.lookupKey === wrong)!.unit_amount = 1;
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE }), wrong).toEqual({ kind: "price-mismatch" });
    }
  });
});

describe("starting a move up", () => {
  it("a paid-up plan on today's lower price, agreed to in the server's own words: the consent row, then Stripe's page", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    const outcome = await startMoveUpFor(deps, press({ wordsVersion: versionFor(held), returnPath: "/design/rails" }));

    expect(outcome.kind).toBe("go");
    expect(sessions).toHaveLength(1);
    const consent = billing.store.consents[0];
    const day = planDayText(new Date(held.items.data[0].current_period_end * 1000), ZONE)!;
    // The yes, as it is kept: a move up, to the higher plan at the plan's own period, at the price it will renew at.
    expect(consent).toMatchObject({
      clerkUserId: OWNER,
      kind: CONSENT_KIND_MOVE_UP,
      tier: "high",
      interval: "month",
      amountCents: TIER_PRICE_CENTS.high.month,
      currency: STRIPE_CURRENCY,
      wordsVersion: moveUpWordsVersion("month", day),
      words: moveUpText("month", day),
    });
    expect(CONSENT_KIND_MOVE_UP).toBe("move-up");

    // The request's exact parameters: the account's own customer and plan, the monthly move-up setup, the one price.
    expect(sessions[0].params).toEqual(
      moveUpSessionParams({
        customerId,
        setupId: "bpc_fake_month",
        subscriptionId: held.id,
        itemId: `si_${held.id}`,
        targetPriceId: priceId("high_month"),
        origin: ORIGIN,
        returnPath: "/design/rails",
      }),
    );
    // The idempotency key is made from the consent row's id.
    expect(sessions[0].idempotencyKey).toBe(`move-up:${consent.id}`);
    if (outcome.kind === "go") expect(outcome.url).toContain(consent.id);
  });

  it("the consent row is written before the one request that can lead to a charge, and after every read", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId);
    await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }));
    const consentAt = billing.calls.indexOf("store.recordConsent");
    const sessionAt = billing.calls.indexOf("moveUp.createMoveUpSession");
    expect(consentAt).toBeGreaterThan(0);
    expect(consentAt).toBeLessThan(sessionAt);
    for (const read of ["store.rowOfOwner", "moveUp.plansOf", "stripe.activePrices", "store.recentConsentCount", "moveUp.portalSetups"]) {
      expect(billing.calls.indexOf(read), read).toBeGreaterThanOrEqual(0);
      expect(billing.calls.lastIndexOf(read), read).toBeLessThan(consentAt);
    }
    expect(billing.calls.filter((call) => call === "moveUp.createMoveUpSession")).toHaveLength(1);
  });

  it("a yearly plan is moved in the yearly setup, to the higher plan by the year", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "low_year" });
    expect((await startMoveUpFor(deps, press({ wordsVersion: versionFor(held, "year") }))).kind).toBe("go");
    expect(sessions[0].params.configuration).toBe("bpc_fake_year");
    expect(sessions[0].params.flow_data.subscription_update_confirm.items).toEqual([{ id: `si_${held.id}`, price: priceId("high_year"), quantity: 1 }]);
    expect(billing.store.consents[0]).toMatchObject({ kind: "move-up", tier: "high", interval: "year", amountCents: TIER_PRICE_CENTS.high.year });
  });

  it("a second press is a second yes with its own key, and each key opens one page however often it is sent", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }));
    await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }));
    expect(billing.store.consents).toHaveLength(2);
    expect(sessions.map((session) => session.idempotencyKey)).toEqual(billing.store.consents.map((consent) => `move-up:${consent.id}`));
    // Both name the same one change, so whichever is confirmed, Stripe is asked for one move and no more.
    expect(sessions[0].params).toEqual(sessions[1].params);
  });

  it("without the tick nothing is read and nothing is written", async () => {
    const { billing, deps, customerId } = bench();
    billing.stripe.addSubscription(customerId);
    for (const agreed of [false, "true", 1, null, undefined]) {
      expect(await startMoveUpFor(deps, press({ agreed }))).toEqual({ kind: "not-agreed" });
    }
    expect(billing.calls).toEqual([]);
  });

  it("a yes given to words the server would not show now is refused, and the server's own words come back", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    const day = planDayText(new Date(held.items.data[0].current_period_end * 1000), ZONE)!;
    for (const wordsVersion of ["", "an-older-version", 7, null, versionFor(held, "year")]) {
      expect(await startMoveUpFor(deps, press({ wordsVersion }))).toEqual({ kind: "words-changed", words: moveUpWords("month", day), wordsVersion: moveUpWordsVersion("month", day) });
    }
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it.each([
    ["the higher paid plan", { lookupKey: "high_month" }, "not-good"],
    ["a cancelled plan", { cancel_at: 1_900_000_000 }, "ending"],
    ["a plan past due", { status: "past_due" }, "card-failed"],
  ] as const)("%s cannot start a move up: no consent row, no page", async (_name, overrides, standing) => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, overrides);
    expect(await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).toEqual({ kind: "your-plan", standing });
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it("a plan on a founders' price cannot start one either", async () => {
    const { billing, deps, customerId, sessions, priceOverride } = bench();
    const held = billing.stripe.addSubscription(customerId);
    priceOverride.set(held.id, priceId("founders_low_month"));
    expect(await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).toEqual({ kind: "your-plan", standing: "other-price" });
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it("an account with no plan has nothing to move up: it is told to buy, and nothing is written", async () => {
    const { billing, deps, sessions } = bench();
    expect(await startMoveUpFor(deps, press())).toEqual({ kind: "buy" });
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it("the customer and the plan are the account's own row's and Stripe's own answer: another account's plan is never touched", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const mine = billing.stripe.addSubscription(customerId);
    const theirs = billing.stripe.addCustomer("user_other");
    billing.store.addRow("user_other", { stripeCustomerId: theirs });
    const other = billing.stripe.addSubscription(theirs);
    await startMoveUpFor(deps, press({ wordsVersion: versionFor(mine) }));
    expect(sessions[0].params.customer).toBe(customerId);
    expect(sessions[0].params.flow_data.subscription_update_confirm.subscription).toBe(mine.id);
    expect(JSON.stringify(sessions[0].params)).not.toContain(other.id);
    expect(JSON.stringify(sessions[0].params)).not.toContain(theirs);
  });

  it("no more starts in an hour than a checkout is allowed: past that nothing is written and no page is opened", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    for (let count = 0; count < MAX_CONSENTS_AN_HOUR; count += 1) {
      expect((await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).kind).toBe("go");
    }
    expect(await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).toEqual({ kind: "too-many" });
    expect(billing.store.consents).toHaveLength(MAX_CONSENTS_AN_HOUR);
    expect(sessions).toHaveLength(MAX_CONSENTS_AN_HOUR);
  });

  it("with the move-up setup missing, or claimed by two, nothing is agreed and no page is opened", async () => {
    for (const change of ["missing", "doubled"]) {
      const { billing, deps, customerId, sessions, setups } = bench();
      const held = billing.stripe.addSubscription(customerId);
      if (change === "missing") setups.splice(1, 1);
      else setups.push(setup("move-up-month", "bpc_fake_month_again"));
      expect(await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) })), change).toEqual({ kind: "no-setup" });
      expect(billing.store.consents).toEqual([]);
      expect(sessions).toEqual([]);
    }
  });

  it("the setup opened is always the plan's own period's, never the other period's or the manage one", async () => {
    const { billing, deps, customerId, sessions, setups } = bench();
    const held = billing.stripe.addSubscription(customerId);
    // The yearly setup alone is not enough for a monthly plan.
    setups.splice(1, 1);
    expect((await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).kind).toBe("no-setup");
    expect(sessions).toEqual([]);
    expect(setups.map((one) => one.mark)).toContain("move-up-year");
    expect(PORTAL_MARK_KEY).toBe("shaper_catalogue");
  });

  it("a price at Stripe that is not the tier table's stops the move before anything is agreed", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    billing.stripe.prices.find((price) => price.lookupKey === "high_month")!.unit_amount = TIER_PRICE_CENTS.high.month + 100;
    expect(await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).toEqual({ kind: "price-mismatch" });
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it("a failure of Stripe's or the record's is the caller's to answer, and a consent row that could not be written opens no page", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    billing.store.failNext("recordConsent", new Error("the database is away"));
    await expect(startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).rejects.toThrow("the database is away");
    expect(sessions).toEqual([]);
  });
});

describe("the higher plan unlocks only once Stripe says the bill is paid, and the founder is told once (D-04, D-09)", () => {
  /** What Stripe holds once the shaper has confirmed on its page: the same plan, now on the higher product. */
  function confirmedAtStripe(billing: FakeBilling, held: FakeSubscription, invoiceStatus: string): void {
    const item = held.items.data[0];
    // The whole price moves with the plan, as at Stripe: its product, its id and what it charges.
    const price = billing.stripe.prices.find((one) => one.lookupKey === "high_month")!;
    held.items = { data: [{ ...item, price: { ...item.price, id: price.id, unit_amount: price.unit_amount, product: FAKE_PRODUCT.high } }] };
    held.latest_invoice = { status: invoiceStatus, created: Math.floor(billing.clock.peek().getTime() / 1000) };
  }

  it("a paid move up: the first read that finds it tells the founder once, the next read tells nothing, and the renewal day has not moved", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId);
    await syncFromStripe(billing.deps, customerId);
    billing.notes.length = 0;
    const renewsBefore = billing.store.rows.get(OWNER)!.paidPeriodEnd!.getTime();

    expect((await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }))).kind).toBe("go");
    // Opening Stripe's page changes nothing by itself: the plan is still the lower one, and nobody is told anything.
    expect((await syncFromStripe(billing.deps, customerId)).kind).toBe("synced");
    expect(billing.store.rows.get(OWNER)!.paidTier).toBe("low");
    expect(billing.notes).toEqual([]);

    confirmedAtStripe(billing, held, "paid");
    const first = await syncFromStripe(billing.deps, customerId);
    const second = await syncFromStripe(billing.deps, customerId);
    if (first.kind !== "synced" || second.kind !== "synced") throw new Error("not synced");
    expect(first.changes.map((change) => change.kind)).toEqual(["moved-up"]);
    expect(second.changes).toEqual([]);
    expect(billing.notes.map((note) => note.change.kind)).toEqual(["moved-up"]);
    expect(billing.notes[0]).toMatchObject({ stripeCustomerId: customerId, change: { tier: "high", interval: "month" } });
    expect(first.standing?.tier).toBe("high");
    expect(billing.store.rows.get(OWNER)!.paidPeriodEnd!.getTime()).toBe(renewsBefore);
  });

  it("this file sends no note of its own: starting a move up never calls the founder's note", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId);
    await syncFromStripe(billing.deps, customerId);
    billing.notes.length = 0;
    await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }));
    expect(billing.notes).toEqual([]);
    const source = readFileSync(join(fileURLToPath(new URL(".", import.meta.url)), "move-up.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(source).not.toMatch(/notify|planNotifier|syncFromStripe|syncForOwner/);
  });

  it("a declined card or an unfinished bank check: Stripe keeps the old plan, so nothing unlocks and nobody is told", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId);
    await syncFromStripe(billing.deps, customerId);
    billing.notes.length = 0;
    await startMoveUpFor(deps, press({ wordsVersion: versionFor(held) }));

    // As the sandbox showed: the plan stays on the lower price and active, with the declined bill open and the move waiting.
    held.latest_invoice = { status: "open", created: Math.floor(billing.clock.peek().getTime() / 1000) };
    const declined = await syncFromStripe(billing.deps, customerId);
    if (declined.kind !== "synced") throw new Error("not synced");
    expect(declined.standing?.tier).toBe("low");
    expect(declined.facts.status).toBe("active");
    expect(billing.notes).toEqual([]);
  });

  it("even if Stripe ever showed the higher plan with its bill unpaid, the tier would not rise until it is paid", async () => {
    const { billing, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId);
    await syncFromStripe(billing.deps, customerId);
    billing.notes.length = 0;

    confirmedAtStripe(billing, held, "open");
    const unpaid = await syncFromStripe(billing.deps, customerId);
    if (unpaid.kind !== "synced") throw new Error("not synced");
    expect(unpaid.standing?.tier).toBe("low");
    expect(billing.notes).toEqual([]);

    confirmedAtStripe(billing, held, "paid");
    const paid = await syncFromStripe(billing.deps, customerId);
    if (paid.kind !== "synced") throw new Error("not synced");
    expect(paid.standing?.tier).toBe("high");
    expect(billing.notes.map((note) => note.change.kind)).toEqual(["moved-up"]);
  });
});

describe("the browser suite's stand-in is judged by the same rule", () => {
  const NOW = new Date("2027-01-10T12:00:00.000Z");
  const offerFor = (choice: BillingStandInChoice) => {
    const pretend = pretendMoveUpPlans(billingStandInFacts(choice, NOW));
    return moveUpOfferOf(pretend.plans, pretend.prices, ZONE);
  };

  it("every choice is answered", () => {
    // 29-REVIEW WR-02 added `unfinished` on purpose: a first payment that was never finished.
    // Plan 30-02 added the six early users on purpose. The list was nine.
    expect(Object.keys(BILLING_STAND_IN_CHOICES).sort()).toEqual([
      "cancelling",
      "card-failed",
      "early-after-60",
      "early-after-free",
      "early-free",
      "early-good-late",
      "early-good-month",
      "early-last-week",
      "epic-month",
      "good-month",
      "good-year",
      "no-key",
      "none",
      "stopped",
      "unfinished",
    ]);
  });

  it("an early user is judged by what Stripe holds, as anyone is: the two who pay are offered the move, the four who do not buy", () => {
    for (const choice of ["early-good-month", "early-good-late"] as const) {
      const day = planDayText(billingStandInFacts(choice, NOW).paidPeriodEnd, ZONE)!;
      expect(offerFor(choice), choice).toMatchObject({ kind: "move-up", interval: "month", wordsVersion: moveUpWordsVersion("month", day) });
    }
    for (const choice of ["early-free", "early-last-week", "early-after-free", "early-after-60"] as const) {
      expect(offerFor(choice), choice).toEqual({ kind: "buy" });
    }
  });

  it("the two paid-up choices on the lower plan are offered the move, each in its own period's words", () => {
    for (const [choice, interval] of [
      ["good-month", "month"],
      ["good-year", "year"],
    ] as const) {
      const day = planDayText(billingStandInFacts(choice, NOW).paidPeriodEnd, ZONE)!;
      expect(offerFor(choice)).toMatchObject({ kind: "move-up", interval, wordsVersion: moveUpWordsVersion(interval, day) });
    }
  });

  it("every other choice answers as its standing says", () => {
    expect(offerFor("none")).toEqual({ kind: "buy" });
    expect(offerFor("no-key")).toEqual({ kind: "buy" });
    // A payment that was never finished holds no plan to move up from: they buy, as anyone does.
    expect(offerFor("unfinished")).toEqual({ kind: "buy" });
    expect(offerFor("epic-month")).toEqual({ kind: "your-plan", standing: "not-good" });
    expect(offerFor("cancelling")).toEqual({ kind: "your-plan", standing: "ending" });
    expect(offerFor("card-failed")).toEqual({ kind: "your-plan", standing: "card-failed" });
    expect(offerFor("stopped")).toEqual({ kind: "your-plan", standing: "card-failed" });
  });

  it("a pretend plan's paid time ends when the stand-in's facts say, to the second", () => {
    const facts = billingStandInFacts("good-year", NOW);
    const [one] = pretendMoveUpPlans(facts).plans;
    expect(one.items.data[0].current_period_end * 1000).toBe(facts.paidPeriodEnd!.getTime());
    expect(one.items.data[0].current_period_end % DAY_SECONDS).toBe(0);
  });
});

describe("the three requests, as Stripe's library is asked them", () => {
  /** A stand-in for the library's client: each request is recorded and answers what the test hands it. */
  function sdk() {
    const calls = { subscriptionsList: vi.fn(), configurationsList: vi.fn(), portalSessionsCreate: vi.fn() };
    const client = {
      subscriptions: { list: calls.subscriptionsList },
      billingPortal: { configurations: { list: calls.configurationsList }, sessions: { create: calls.portalSessionsCreate } },
    };
    return { calls, stripe: moveUpStripeOn(client as unknown as Stripe) };
  }

  /** One of the library's subscriptions, with more on it than moving up reads. */
  const sdkSubscription = () =>
    ({
      id: "sub_test",
      status: "active",
      created: 1_800_000_000,
      cancel_at: null,
      cancel_at_period_end: false,
      customer: "cus_test",
      default_payment_method: "pm_never_read",
      latest_invoice: "in_never_read",
      items: {
        data: [
          {
            id: "si_test",
            current_period_start: 1_800_000_000,
            current_period_end: 1_802_592_000,
            price: { id: "price_test", product: { id: "shaper_low", name: "never read" }, recurring: { interval: "month", interval_count: 1 }, unit_amount: 600 },
          },
        ],
      },
    }) as unknown as Stripe.Subscription;

  it("a customer's plans: every status, each item with its own id, its price's id and product, and when its paid time ends", async () => {
    const { calls, stripe } = sdk();
    calls.subscriptionsList.mockResolvedValue({ data: [sdkSubscription()] });
    expect(await stripe.plansOf("cus_test")).toEqual([
      {
        id: "sub_test",
        status: "active",
        cancel_at: null,
        cancel_at_period_end: false,
        items: { data: [{ id: "si_test", current_period_end: 1_802_592_000, price: { id: "price_test", product: "shaper_low", recurring: { interval: "month" } } }] },
      },
    ]);
    expect(calls.subscriptionsList).toHaveBeenCalledWith({ customer: "cus_test", status: "all", limit: 100 });
  });

  it("nothing about the card, the bill or an amount rides along", () => {
    const cut = JSON.stringify(moveUpPlanLike(sdkSubscription()));
    for (const never of ["pm_never_read", "in_never_read", "unit_amount", "600", "never read"]) expect(cut, never).not.toContain(never);
  });

  it("a customer Stripe no longer has is a customer with no plans, and any other failure is the caller's", async () => {
    const { calls, stripe } = sdk();
    calls.subscriptionsList.mockRejectedValueOnce(Object.assign(new Error("No such customer"), { type: "StripeInvalidRequestError", code: "resource_missing" }));
    expect(await stripe.plansOf("cus_gone")).toEqual([]);
    calls.subscriptionsList.mockRejectedValueOnce(Object.assign(new Error("Stripe is down"), { type: "StripeAPIError" }));
    await expect(stripe.plansOf("cus_test")).rejects.toThrow("Stripe is down");
  });

  it("the switched-on portal setups are asked for with their price lists", async () => {
    const { calls, stripe } = sdk();
    calls.configurationsList.mockResolvedValue({ data: [] });
    expect(await stripe.portalSetups()).toEqual([]);
    expect(calls.configurationsList).toHaveBeenCalledWith({ active: true, limit: 100, expand: ["data.features.subscription_update.products"] });
  });

  it("the page is asked for with the request as built and the key handed in, and only its address comes back", async () => {
    const { calls, stripe } = sdk();
    const params = moveUpSessionParams({
      customerId: "cus_test",
      setupId: "bpc_test",
      subscriptionId: "sub_test",
      itemId: "si_test",
      targetPriceId: "price_high",
      origin: ORIGIN,
      returnPath: "/",
    });
    calls.portalSessionsCreate.mockResolvedValueOnce({ id: "bps_test", url: "https://billing.stripe.example/p/session/one", customer: "cus_test" });
    expect(await stripe.createMoveUpSession(params, "move-up:consent-one")).toBe("https://billing.stripe.example/p/session/one");
    expect(calls.portalSessionsCreate).toHaveBeenCalledWith(params, { idempotencyKey: "move-up:consent-one" });
    calls.portalSessionsCreate.mockResolvedValueOnce({ id: "bps_test" });
    expect(await stripe.createMoveUpSession(params, "move-up:consent-two")).toBeNull();
  });

  it("with no key that may be used here there are no requests at all", () => {
    expect(moveUpStripeForServer({})).toBeNull();
    expect(moveUpStripeForServer({ [STRIPE_KEY_ENV]: "not-a-stripe-key-at-all" })).toBeNull();
  });
});

describe("the file itself", () => {
  const source = readFileSync(join(fileURLToPath(new URL(".", import.meta.url)), "move-up.ts"), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

  it("works out no amount: no price is multiplied, divided or rounded, and no part-period figure is made", () => {
    expect(code).not.toMatch(/Math\.|toFixed|\/\s*(?:30|31|365|100)\b|\*\s*(?:30|31|365|100)\b|proration_date|unit_amount\s*[*/+-]/);
  });

  it("can open no page but the confirm page: no new-card form, no cancel, no browsing of plans", () => {
    expect(code).not.toMatch(/payment_method_update|subscription_cancel|"subscription_update"|subscription_pause/);
    // Once as the request's own type, and once where the request is built.
    expect(code.match(/type: "subscription_update_confirm";/g)).toHaveLength(1);
    expect(code.match(/type: "subscription_update_confirm",/g)).toHaveLength(1);
  });

  it("imports neither Stripe's library nor a database connection, and reads no setting", () => {
    const imports = [...code.matchAll(/from "([^"]+)"/g)].map((found) => found[1]);
    expect(imports).not.toContain("stripe");
    expect(imports.some((path) => /db\/client|stripe-client|server-deps/.test(path))).toBe(false);
    expect(code).not.toMatch(/process\.env/);
  });
});
