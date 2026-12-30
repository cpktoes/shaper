import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { earlyStanding, type AccountRecord, type EarlyStanding } from "@/lib/entitlements/reader";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { priceText } from "@/lib/pricing/price-text";
import { FAKE_PRODUCT, fakeBilling, type FakeBilling, type FakeSubscription } from "./__fixtures__/fake-billing";
import { moveUpText, moveUpWords, moveUpWordsVersion } from "./billing-copy";
import { BILLING_STAND_IN_CHOICES, billingStandInFacts, billingStandInLaunch, type BillingStandInChoice } from "./billing-stand-in";
import { MAX_CONSENTS_AN_HOUR } from "./checkout";
import { EARLY_COPY, earlyMoveUpText, earlyMoveUpVersion, earlyMoveUpWords, type EarlyMoveUpInput } from "./early-copy";
import { foundersCents } from "./founders-guard";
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
import type { FirstChargeContext } from "./plan-state";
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
 *
 * Phase 30 (plan 30-04, D-10) added the early user's move: a lower plan at half price moves up at half price while the
 * account's 60 days are open and at the normal price once they are over, each in words that name the price charged.
 */

const OWNER = "user_mover";
const ORIGIN = "https://www.shaperassistant.com";
const ZONE = "America/Los_Angeles";
const DAY_SECONDS = 24 * 60 * 60;

/**
 * The day the Terms of Service are dated, read from the real Terms page as the server reads it: every move's words
 * name the Terms by it (Phase 30, D-17). Never typed here. Two made-up days stand in where the date has to change.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;
const MADE_UP_DAY = "March 2, 2027";
const LATER_MADE_UP_DAY = "April 5, 2027";

/** The fake's own id for the price under a lookup key. */
const priceId = (lookupKey: string) => `price_fake_${lookupKey}`;

/** Today's prices at Stripe, by lookup key, as the rule is handed them. */
const TODAY = new Map<string, string>([
  ["low_month", priceId("low_month")],
  ["low_year", priceId("low_year")],
  ["high_month", priceId("high_month")],
  ["high_year", priceId("high_year")],
]);

/** Today's prices with the early user's half prices beside them, as the rule is handed them for an early user's plan. */
const TODAY_WITH_HALF = new Map<string, string>([
  ...TODAY,
  ["founders_low_month", priceId("founders_low_month")],
  ["founders_low_year", priceId("founders_low_year")],
  ["founders_high_month", priceId("founders_high_month")],
  ["founders_high_year", priceId("founders_high_year")],
]);

/** When the pretend early user's 60 days end, or ended. */
const SIXTY_DAYS_END = new Date("2027-03-06T08:00:00.000Z");
/** An early user inside the 60 days, past the free month: half price can still be started. */
const EARLY_OPEN: EarlyStanding = { freeUntil: null, halfPriceUntil: SIXTY_DAYS_END, halfPriceEndedAt: null };
/** An early user in the free month, which is inside the 60 days too. */
const EARLY_FREE_MONTH: EarlyStanding = { freeUntil: new Date("2027-02-05T08:00:00.000Z"), halfPriceUntil: SIXTY_DAYS_END, halfPriceEndedAt: null };
/** An early user whose 60 days are over. */
const EARLY_LATE: EarlyStanding = { freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: SIXTY_DAYS_END };

/** What the higher plan costs an early user at half price, from the price list. */
const halfCents = (interval: "month" | "year") => foundersCents("high", interval)!;

/** What the half-price move's words are made from, for a plan that renews on `renewsOn`. */
const halfSaid = (interval: "month" | "year", renewsOn: string): EarlyMoveUpInput => ({
  interval,
  renewsOn,
  cents: halfCents(interval),
  usualCents: TIER_PRICE_CENTS.high[interval],
  halfPriceLastDay: null,
  termsDay: TERMS_DAY,
});

/** What the late move's words are made from: the usual price, and the last whole day half price could be started. */
const lateSaid = (interval: "month" | "year", renewsOn: string, ended: Date = SIXTY_DAYS_END, zone: string = ZONE): EarlyMoveUpInput => ({
  interval,
  renewsOn,
  cents: TIER_PRICE_CENTS.high[interval],
  usualCents: TIER_PRICE_CENTS.high[interval],
  halfPriceLastDay: lastWholeDayText(ended, zone)!,
  termsDay: TERMS_DAY,
});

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
  // Plan 30-12 added `not-charged` on purpose: a plan bought in the free month whose first payment is still ahead.
  // The list was five. Still only one of them moves up.
  it("there are six standings, and only one of them moves up", () => {
    expect([...MOVE_UP_STANDINGS]).toEqual(["can", "not-good", "not-charged", "ending", "card-failed", "other-price"]);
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

  it.each(["month", "year"])("the lower plan at the early user's half price, by the %s, can move up on an early user's own account: in the free month, inside the 60 days and after them", (interval) => {
    const held = plan({ interval, price: priceId(`founders_low_${interval}`) });
    for (const early of [EARLY_FREE_MONTH, EARLY_OPEN, EARLY_LATE]) expect(moveUpStanding(held, TODAY_WITH_HALF, early)).toBe("can");
  });

  it("the same half-price plan on an account that is not an early user's is on another price: the app never sold it", () => {
    const held = plan({ price: priceId("founders_low_month") });
    expect(moveUpStanding(held, TODAY_WITH_HALF)).toBe("other-price");
    expect(moveUpStanding(held, TODAY_WITH_HALF, null)).toBe("other-price");
    // And an early user's plan on a half price Stripe does not hold today is on another price too.
    expect(moveUpStanding(held, TODAY, EARLY_OPEN)).toBe("other-price");
    expect(moveUpStanding(plan({ price: "price_replaced_last_year" }), TODAY_WITH_HALF, EARLY_OPEN)).toBe("other-price");
    // The other period's half price is not this plan's own.
    expect(moveUpStanding(plan({ interval: "year", price: priceId("founders_low_month") }), TODAY_WITH_HALF, EARLY_OPEN)).toBe("other-price");
  });

  it("being an early user changes nothing else: a failed card, an ending plan and the higher plan answer as they always did", () => {
    const half = priceId("founders_low_month");
    expect(moveUpStanding(plan({ price: half, status: "past_due" }), TODAY_WITH_HALF, EARLY_OPEN)).toBe("card-failed");
    expect(moveUpStanding(plan({ price: half, cancel_at: 1_800_000_000 }), TODAY_WITH_HALF, EARLY_OPEN)).toBe("ending");
    expect(moveUpStanding(plan({ tier: "high", price: priceId("founders_high_month") }), TODAY_WITH_HALF, EARLY_OPEN)).toBe("not-good");
    expect(moveUpStanding(plan(), TODAY_WITH_HALF, EARLY_OPEN)).toBe("can");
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

  it("from the normal price the target is never a founders' price and never a move down or across, whoever the account is", () => {
    for (const interval of ["month", "year"]) {
      for (const early of [undefined, null, EARLY_FREE_MONTH, EARLY_OPEN, EARLY_LATE]) {
        const target = moveUpTarget(plan({ interval }), early, TODAY_WITH_HALF)!;
        expect(target.startsWith("founders_")).toBe(false);
        expect(target).toBe(`high_${interval}`);
      }
    }
  });

  it.each(["month", "year"])("from the early user's half price, by the %s: the higher plan at half price while the 60 days are open, and at its normal price after", (interval) => {
    const held = plan({ interval, price: priceId(`founders_low_${interval}`) });
    expect(moveUpTarget(held, EARLY_FREE_MONTH, TODAY_WITH_HALF)).toBe(`founders_high_${interval}`);
    expect(moveUpTarget(held, EARLY_OPEN, TODAY_WITH_HALF)).toBe(`founders_high_${interval}`);
    expect(moveUpTarget(held, EARLY_LATE, TODAY_WITH_HALF)).toBe(`high_${interval}`);
  });

  it("the 60 days count to the second: one second before their end the target is half price, and at their end it is not", () => {
    const launch = new Date("2027-01-05T08:00:00.000Z");
    const record = { grantTier: null, grantEndsAt: null, ...billingStandInFacts("none", launch), foundingLaunchAt: launch };
    const held = plan({ price: priceId("founders_low_month") });
    const ends = earlyStanding(record, launch)!.halfPriceUntil!;
    expect(moveUpTarget(held, earlyStanding(record, new Date(ends.getTime() - 1000)), TODAY_WITH_HALF)).toBe("founders_high_month");
    expect(moveUpTarget(held, earlyStanding(record, ends), TODAY_WITH_HALF)).toBe("high_month");
    // Before the launch moment there is no standing at all, so no half price is ever named.
    expect(earlyStanding(record, new Date(launch.getTime() - 1000))).toBeNull();
    expect(moveUpStanding(held, TODAY_WITH_HALF, earlyStanding(record, new Date(launch.getTime() - 1000)))).toBe("other-price");
  });

  it("a half price is named only for a plan that is on one, on an early user's account, by the id Stripe has today", () => {
    const held = plan({ price: priceId("founders_low_month") });
    // No standing, or no price known: the normal price, and the standing says such a plan does not move at all.
    expect(moveUpTarget(held)).toBe("high_month");
    expect(moveUpTarget(held, null, TODAY_WITH_HALF)).toBe("high_month");
    expect(moveUpTarget(held, EARLY_OPEN, TODAY)).toBe("high_month");
    // A standing whose date is not a time is no open 60 days.
    expect(moveUpTarget(held, { ...EARLY_OPEN, halfPriceUntil: new Date(Number.NaN) }, TODAY_WITH_HALF)).toBe("high_month");
  });
});

describe("what a shaper is offered, from the plans Stripe holds", () => {
  it("no live plan: they may buy, as anyone may", () => {
    expect(moveUpOfferOf([], TODAY, TERMS_DAY, ZONE)).toEqual({ kind: "buy" });
    expect(moveUpOfferOf([plan({ status: "canceled" })], TODAY, TERMS_DAY, ZONE)).toEqual({ kind: "buy" });
  });

  it.each(["month", "year"] as const)("a plan that can move up, by the %s: the words for its own period, with the day it renews where the shaper is", (interval) => {
    const one = plan({ interval });
    const offer = moveUpOfferOf([one], TODAY, TERMS_DAY, ZONE);
    const day = planDayText(new Date(one.items.data[0].current_period_end * 1000), ZONE)!;
    expect(offer).toMatchObject({ kind: "move-up", interval, words: moveUpWords(interval, day, TERMS_DAY), wordsVersion: moveUpWordsVersion(interval, day, TERMS_DAY), text: moveUpText(interval, day, TERMS_DAY) });
  });

  it("the words name the Terms of Service by the day handed in, and the version follows that day (D-17)", () => {
    for (const interval of ["month", "year"] as const) {
      const one = plan({ interval });
      const offers = [TERMS_DAY, MADE_UP_DAY, LATER_MADE_UP_DAY].map((day) => {
        const offer = moveUpOfferOf([one], TODAY, day, ZONE);
        if (offer.kind !== "move-up") throw new Error("no offer");
        expect(offer.text.split("\n")).toContain(`Our Terms of Service, dated ${day}, apply.`);
        expect(offer.text.split("\n").at(-1)).toBe(`I agree that my ${TIER_NAMES.high} plan renews until I cancel, and I ask for it to start now.`);
        return offer;
      });
      expect(new Set(offers.map((offer) => offer.wordsVersion)).size).toBe(3);
      // The same for an early user's plan, at half price and after the 60 days.
      const half = plan({ interval, price: priceId(`founders_low_${interval}`) });
      for (const early of [EARLY_OPEN, EARLY_LATE]) {
        const versions = [TERMS_DAY, MADE_UP_DAY, LATER_MADE_UP_DAY].map((day) => {
          const offer = moveUpOfferOf([half], TODAY_WITH_HALF, day, ZONE, early);
          if (offer.kind !== "move-up") throw new Error("no offer");
          expect(offer.text.split("\n")).toContain(`Our Terms of Service, dated ${day}, apply.`);
          return offer.wordsVersion;
        });
        expect(new Set(versions).size).toBe(3);
      }
    }
  });

  it.each([[null], [undefined], [""], ["soon"], ["March 2"], ["2027-03-02"], ["[NOTICE DAY]"], [20270302]])(
    "with %s for the day the Terms are dated, a plan that could move is offered nothing to agree to",
    (day) => {
      const termsDay = day as unknown as string | null;
      expect(moveUpOfferOf([plan()], TODAY, termsDay, ZONE)).toEqual({ kind: "no-terms-day" });
      expect(moveUpOfferOf([plan({ interval: "year" })], TODAY, termsDay, ZONE)).toEqual({ kind: "no-terms-day" });
      for (const early of [EARLY_OPEN, EARLY_LATE]) {
        expect(moveUpOfferOf([plan({ price: priceId("founders_low_month") })], TODAY_WITH_HALF, termsDay, ZONE, early)).toEqual({ kind: "no-terms-day" });
      }
      // A plan that could not move anyway is answered as it always was: the day is asked for only when words are needed.
      expect(moveUpOfferOf([], TODAY, termsDay, ZONE)).toEqual({ kind: "buy" });
      expect(moveUpOfferOf([plan({ tier: "high" })], TODAY, termsDay, ZONE)).toEqual({ kind: "your-plan", standing: "not-good" });
      expect(moveUpOfferOf([plan({ status: "past_due" })], TODAY, termsDay, ZONE)).toEqual({ kind: "your-plan", standing: "card-failed" });
    },
  );

  it("the day is the calendar day of the renewal where the shaper is, so it reads as Your plan's own", () => {
    // 2027-01-21 02:00 by the world clock is still the 20th in California.
    const end = Date.UTC(2027, 0, 21, 2) / 1000;
    const one = plan();
    const late = { ...one, items: { data: [{ ...one.items.data[0], current_period_end: end }] } };
    const here = moveUpOfferOf([late], TODAY, TERMS_DAY, "America/Los_Angeles");
    const there = moveUpOfferOf([late], TODAY, TERMS_DAY, "Europe/London");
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
    expect(moveUpOfferOf([one], TODAY, TERMS_DAY, ZONE)).toEqual({ kind: "your-plan", standing });
  });

  it("a move from the normal price says which two prices it is between and what the yes is stored at, and an early user's is the same move", () => {
    for (const early of [undefined, null, EARLY_OPEN, EARLY_LATE]) {
      const one = plan();
      const day = planDayText(new Date(one.items.data[0].current_period_end * 1000), ZONE)!;
      expect(moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, ZONE, early)).toEqual({
        kind: "move-up",
        plan: one,
        interval: "month",
        from: "low_month",
        target: "high_month",
        cents: TIER_PRICE_CENTS.high.month,
        renewsOn: day,
        words: moveUpWords("month", day, TERMS_DAY),
        wordsVersion: moveUpWordsVersion("month", day, TERMS_DAY),
        text: moveUpText("month", day, TERMS_DAY),
      });
    }
  });

  it.each(["month", "year"] as const)("an early user's half-price plan, by the %s, inside the 60 days: the higher plan at half price, in words that say so", (interval) => {
    const one = plan({ interval, price: priceId(`founders_low_${interval}`) });
    const day = planDayText(new Date(one.items.data[0].current_period_end * 1000), ZONE)!;
    const said = halfSaid(interval, day);
    const offer = moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, ZONE, EARLY_OPEN);
    expect(offer).toEqual({
      kind: "move-up",
      plan: one,
      interval,
      from: `founders_low_${interval}`,
      target: `founders_high_${interval}`,
      cents: halfCents(interval),
      renewsOn: day,
      words: earlyMoveUpWords(said),
      wordsVersion: earlyMoveUpVersion(said),
      text: earlyMoveUpText(said),
    });
    if (offer.kind !== "move-up") throw new Error("no offer");
    // The price named is the one charged, with the usual one beside it.
    expect(offer.text).toContain(`From ${day} it is ${priceText(halfCents(interval))} ${interval === "month" ? "a month" : "a year"}, plus tax where it applies.`);
    expect(offer.text).toContain(EARLY_COPY.halfTheUsual(priceText(TIER_PRICE_CENTS.high[interval])));
    expect(offer.wordsVersion).not.toBe(moveUpWordsVersion(interval, day, TERMS_DAY));
  });

  it.each(["month", "year"] as const)("the same plan, by the %s, after the 60 days: the higher plan at its normal price, with the day half price could last be started", (interval) => {
    const one = plan({ interval, price: priceId(`founders_low_${interval}`) });
    const day = planDayText(new Date(one.items.data[0].current_period_end * 1000), ZONE)!;
    const said = lateSaid(interval, day);
    const offer = moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, ZONE, EARLY_LATE);
    expect(offer).toEqual({
      kind: "move-up",
      plan: one,
      interval,
      from: `founders_low_${interval}`,
      target: `high_${interval}`,
      cents: TIER_PRICE_CENTS.high[interval],
      renewsOn: day,
      words: earlyMoveUpWords(said),
      wordsVersion: earlyMoveUpVersion(said),
      text: earlyMoveUpText(said),
    });
    if (offer.kind !== "move-up") throw new Error("no offer");
    expect(offer.text).toContain(EARLY_COPY.halfPriceEnded(lastWholeDayText(SIXTY_DAYS_END, ZONE)!));
    // Every line of the normal move is still there, the price line among them, and no half price is named.
    for (const line of moveUpWords(interval, day, TERMS_DAY).lines) expect(offer.words.lines).toContain(line);
    expect(offer.text).not.toContain(priceText(halfCents(interval)));
    expect(offer.wordsVersion).not.toBe(moveUpWordsVersion(interval, day, TERMS_DAY));
    expect(offer.wordsVersion).not.toBe(earlyMoveUpVersion(halfSaid(interval, day)));
  });

  it("the day half price could last be started is the last day that was the shaper's whole, where the shaper is", () => {
    // The 60 days ended at 08:00 by the world clock on Mar 6: midnight in California, so Mar 5 was the last whole day
    // there, and in London Mar 5 as well (Mar 6 was already eight hours old).
    const one = plan({ price: priceId("founders_low_month") });
    const here = moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, "America/Los_Angeles", EARLY_LATE);
    const tokyo = moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, "Asia/Tokyo", EARLY_LATE);
    if (here.kind !== "move-up" || tokyo.kind !== "move-up") throw new Error("no offer");
    expect(here.text.split("\n")).toContain(`The last day for half price was ${lastWholeDayText(SIXTY_DAYS_END, "America/Los_Angeles")}.`);
    expect(tokyo.text.split("\n")).toContain(`The last day for half price was ${lastWholeDayText(SIXTY_DAYS_END, "Asia/Tokyo")}.`);
    expect(lastWholeDayText(SIXTY_DAYS_END, "America/Los_Angeles")).toBe("Mar 5, 2027");
  });

  it("a half-price plan on an account that is not an early user's is sent to Your plan, with every price known", () => {
    const one = plan({ price: priceId("founders_low_month") });
    expect(moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, ZONE)).toEqual({ kind: "your-plan", standing: "other-price" });
    expect(moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, ZONE, null)).toEqual({ kind: "your-plan", standing: "other-price" });
  });

  it("a late move on a record with no day to name still names the true price: the normal words stand", () => {
    const one = plan({ price: priceId("founders_low_month") });
    const day = planDayText(new Date(one.items.data[0].current_period_end * 1000), ZONE)!;
    const noDay: EarlyStanding = { freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: null };
    expect(moveUpOfferOf([one], TODAY_WITH_HALF, TERMS_DAY, ZONE, noDay)).toMatchObject({
      kind: "move-up",
      from: "founders_low_month",
      target: "high_month",
      cents: TIER_PRICE_CENTS.high.month,
      wordsVersion: moveUpWordsVersion("month", day, TERMS_DAY),
    });
  });

  it("two live plans on one account are never moved: that is for the founder to sort out", () => {
    expect(moveUpOfferOf([plan(), plan({ id: "sub_fake_two" })], TODAY, TERMS_DAY, ZONE)).toEqual({ kind: "your-plan", standing: "other-price" });
    const half = priceId("founders_low_month");
    expect(moveUpOfferOf([plan({ price: half }), plan({ id: "sub_fake_two", price: half })], TODAY_WITH_HALF, TERMS_DAY, ZONE, EARLY_OPEN)).toEqual({ kind: "your-plan", standing: "other-price" });
  });

  it("an ended plan beside a live one does not count: the live one is the plan", () => {
    expect(moveUpOfferOf([plan({ id: "sub_fake_old", status: "canceled" }), plan()], TODAY, TERMS_DAY, ZONE).kind).toBe("move-up");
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
  // The seven setups the catalogue keeps, and the retired free-choice one, switched off at Stripe and so never listed.
  const setups = [
    setup("manage", "bpc_fake_manage"),
    setup("move-up-month", "bpc_fake_month"),
    setup("move-up-year", "bpc_fake_year"),
    setup("founders-move-up-month", "bpc_fake_half_month"),
    setup("founders-move-up-year", "bpc_fake_half_year"),
    setup("founders-late-move-up-month", "bpc_fake_late_month"),
    setup("founders-late-move-up-year", "bpc_fake_late_year"),
  ];
  const priceOverride = new Map<string, string>();

  const moveUp: MoveUpDeps["moveUp"] = {
    async plansOf(asked) {
      billing.calls.push("moveUp.plansOf");
      return billing.stripe.subscriptions
        .filter((subscription) => subscription.customer === asked)
        .map((subscription): MoveUpPlanLike => {
          const item = subscription.items.data[0];
          const product = typeof item.price.product === "string" ? item.price.product : item.price.product.id;
          return {
            id: subscription.id,
            status: subscription.status,
            cancel_at: subscription.cancel_at,
            cancel_at_period_end: subscription.cancel_at_period_end,
            // The moment its billing is counted from, and its price's own figure: what the one rule for a plan not
            // yet charged reads (plan 30-12), as the server's own cut of a plan carries them.
            billing_cycle_anchor: subscription.billing_cycle_anchor ?? null,
            items: {
              data: [
                {
                  id: `si_${subscription.id}`,
                  current_period_end: item.current_period_end,
                  // The plan's own price, as Stripe holds it: a normal one or an early user's half price.
                  price: { id: priceOverride.get(subscription.id) ?? item.price.id ?? "price_fake_unknown", product, recurring: item.price.recurring, unit_amount: item.price.unit_amount ?? null },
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
  return moveUpWordsVersion(interval, planDayText(new Date(subscription.items.data[0].current_period_end * 1000), ZONE)!, TERMS_DAY);
}

const press = (overrides: Partial<Parameters<typeof startMoveUpFor>[1]> = {}): Parameters<typeof startMoveUpFor>[1] => ({
  clerkUserId: OWNER,
  agreed: true,
  wordsVersion: "",
  origin: ORIGIN,
  returnPath: "/",
  timeZone: ZONE,
  termsDay: TERMS_DAY,
  ...overrides,
});

/** The renewal day of a pretend plan as the words write it, where the shaper is. */
const renewalDay = (subscription: FakeSubscription) => planDayText(new Date(subscription.items.data[0].current_period_end * 1000), ZONE)!;

describe("asking the server what a press on the higher plan's button should open", () => {
  it("an account that has never started a checkout may buy: Stripe is not even asked", async () => {
    const billing = fakeBilling();
    billing.store.addRow("user_new");
    const { deps } = bench();
    expect(await moveUpOfferFor({ ...deps, billing: billing.deps }, { clerkUserId: "user_new", timeZone: ZONE, termsDay: TERMS_DAY })).toEqual({ kind: "buy" });
    expect(await moveUpOfferFor({ ...deps, billing: billing.deps }, { clerkUserId: "user_nobody", timeZone: ZONE, termsDay: TERMS_DAY })).toEqual({ kind: "buy" });
    expect(billing.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
  });

  it("a customer with no live plan may buy: a tier held by a gift alone never stands in the way", async () => {
    const { billing, deps } = bench();
    billing.store.rows.get(OWNER)!.grantTier = "low";
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY })).toEqual({ kind: "buy" });
  });

  it("a live plan on today's lower price is offered the move, in the words for its own period", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "low_year" });
    const offer = await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY });
    const day = planDayText(new Date(held.items.data[0].current_period_end * 1000), ZONE)!;
    expect(offer).toMatchObject({ kind: "move-up", interval: "year", words: moveUpWords("year", day, TERMS_DAY), wordsVersion: moveUpWordsVersion("year", day, TERMS_DAY) });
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
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY })).toEqual({ kind: "your-plan", standing });
  });

  it("a plan on a founders' price, or any price but today's, is sent to Your plan", async () => {
    const { billing, deps, customerId, priceOverride } = bench();
    const held = billing.stripe.addSubscription(customerId);
    priceOverride.set(held.id, priceId("founders_low_month"));
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY })).toEqual({ kind: "your-plan", standing: "other-price" });
  });

  it("a price at Stripe that is not the tier table's stops the offer: nothing is shown on a wrong figure", async () => {
    for (const wrong of ["low_month", "high_month"]) {
      const { billing, deps, customerId } = bench();
      billing.stripe.addSubscription(customerId);
      billing.stripe.prices.find((price) => price.lookupKey === wrong)!.unit_amount = 1;
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY }), wrong).toEqual({ kind: "price-mismatch" });
    }
  });

  it("a plan Stripe holds on the early user's half price, on an account that is not an early user's, is sent to Your plan: the half prices are not even asked for", async () => {
    const { billing, deps, customerId } = bench();
    billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY })).toEqual({ kind: "your-plan", standing: "other-price" });
    expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early: null })).toEqual({ kind: "your-plan", standing: "other-price" });
    expect(billing.stripe.activePricesAsked.some((key) => key.startsWith("founders_"))).toBe(false);
  });

  it.each(["month", "year"] as const)("an early user's half-price plan, by the %s, inside the 60 days, is offered the higher plan at half price", async (interval) => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: `founders_low_${interval}` });
    const offer = await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early: EARLY_OPEN });
    const said = halfSaid(interval, renewalDay(held));
    expect(offer).toMatchObject({
      kind: "move-up",
      interval,
      from: `founders_low_${interval}`,
      target: `founders_high_${interval}`,
      cents: halfCents(interval),
      words: earlyMoveUpWords(said),
      wordsVersion: earlyMoveUpVersion(said),
      text: earlyMoveUpText(said),
    });
    expect(billing.calls.filter((call) => /recordConsent|createMoveUpSession|writePaidFacts/.test(call))).toEqual([]);
  });

  it.each(["month", "year"] as const)("the same plan, by the %s, after the 60 days, is offered the higher plan at its normal price, and told when half price ended", async (interval) => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: `founders_low_${interval}` });
    const offer = await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early: EARLY_LATE });
    const said = lateSaid(interval, renewalDay(held));
    expect(offer).toMatchObject({
      kind: "move-up",
      interval,
      from: `founders_low_${interval}`,
      target: `high_${interval}`,
      cents: TIER_PRICE_CENTS.high[interval],
      words: earlyMoveUpWords(said),
      wordsVersion: earlyMoveUpVersion(said),
    });
    // The half price of the higher plan is never asked of Stripe once the 60 days are over.
    expect(billing.stripe.activePricesAsked).not.toContain(`founders_high_${interval}`);
  });

  it("an early user who pays the normal price moves up at the normal price, in the normal words: no setup takes a plan from a normal price to a half one", async () => {
    const { billing, deps, customerId } = bench();
    const held = billing.stripe.addSubscription(customerId);
    for (const early of [EARLY_FREE_MONTH, EARLY_OPEN, EARLY_LATE]) {
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early })).toMatchObject({
        kind: "move-up",
        from: "low_month",
        target: "high_month",
        cents: TIER_PRICE_CENTS.high.month,
        wordsVersion: moveUpWordsVersion("month", renewalDay(held), TERMS_DAY),
      });
    }
    expect(billing.stripe.activePricesAsked.some((key) => key.startsWith("founders_"))).toBe(false);
  });

  it("an early user's price at Stripe that is not the price list's stops the offer, for the price left and the price moved to alike", async () => {
    for (const [wrong, early] of [
      ["founders_low_month", EARLY_OPEN],
      ["founders_high_month", EARLY_OPEN],
      ["founders_low_month", EARLY_LATE],
      ["high_month", EARLY_LATE],
      ["low_month", EARLY_OPEN],
    ] as const) {
      const { billing, deps, customerId } = bench();
      billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      billing.stripe.prices.find((price) => price.lookupKey === wrong)!.unit_amount = 1;
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early }), wrong).toEqual({ kind: "price-mismatch" });
    }
  });

  it("an early user's plan that is ending, or whose card failed, is sent to Your plan as anyone's is", async () => {
    for (const [overrides, standing] of [
      [{ cancel_at: 1_900_000_000 }, "ending"],
      [{ status: "past_due" }, "card-failed"],
    ] as const) {
      const { billing, deps, customerId } = bench();
      billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month", ...overrides });
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early: EARLY_OPEN })).toEqual({ kind: "your-plan", standing });
      expect(billing.stripe.activePricesAsked).toEqual([]);
    }
  });

  it("an account held on the top plan for good is sold nothing: a plan it pays for is never moved, at either price, and no price is asked for (D-21)", async () => {
    for (const lookupKey of ["low_month", "low_year", "founders_low_month", "founders_low_year"]) {
      const { billing, deps, customerId } = bench();
      billing.stripe.addSubscription(customerId, { lookupKey });
      for (const early of [null, EARLY_OPEN, EARLY_LATE]) {
        expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early, heldForGood: true }), lookupKey).toEqual({ kind: "your-plan", standing: "not-good" });
      }
      expect(billing.stripe.activePricesAsked).toEqual([]);
    }
  });

  it("an account held on the top plan for good with no plan is answered as anyone with no plan is: there is nothing to move", async () => {
    const { billing, deps } = bench();
    for (const early of [null, EARLY_OPEN, EARLY_LATE]) {
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early, heldForGood: true })).toEqual({ kind: "buy" });
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early })).toEqual({ kind: "buy" });
    }
    expect(billing.stripe.activePricesAsked).toEqual([]);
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
      wordsVersion: moveUpWordsVersion("month", day, TERMS_DAY),
      words: moveUpText("month", day, TERMS_DAY),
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
    // Plan 30-04 added the last two fields on purpose: why the words differ, and the day the 60 days ended when the
    // price is what changed. For a plan on the normal price it is only ever the words. The half-price move's own
    // version is among what is sent: it is a stranger's on this plan, and is told nothing about a day.
    for (const wordsVersion of ["", "an-older-version", 7, null, versionFor(held, "year"), earlyMoveUpVersion(halfSaid("month", day))]) {
      for (const early of [undefined, null, EARLY_OPEN, EARLY_LATE]) {
        expect(await startMoveUpFor(deps, press({ wordsVersion, early }))).toEqual({
          kind: "words-changed",
          words: moveUpWords("month", day, TERMS_DAY),
          wordsVersion: moveUpWordsVersion("month", day, TERMS_DAY),
          why: "words",
          halfPriceEndedAt: null,
        });
      }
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

  it("a half-price plan on an account that is not an early user's cannot start one, whatever version is sent (T-30-28)", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    const day = renewalDay(held);
    for (const wordsVersion of [versionFor(held), earlyMoveUpVersion(halfSaid("month", day)), earlyMoveUpVersion(lateSaid("month", day))]) {
      expect(await startMoveUpFor(deps, press({ wordsVersion }))).toEqual({ kind: "your-plan", standing: "other-price" });
    }
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it.each([
    ["month", "bpc_fake_half_month"],
    ["year", "bpc_fake_half_year"],
  ] as const)("an early user's half-price plan, by the %s, inside the 60 days: the yes is kept at half price, and Stripe's page opens in the setup for that one move", async (interval, setupId) => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: `founders_low_${interval}` });
    const said = halfSaid(interval, renewalDay(held));
    const outcome = await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(said), early: EARLY_OPEN, returnPath: "/design/rails" }));

    expect(outcome.kind).toBe("go");
    expect(billing.store.consents).toHaveLength(1);
    // The yes, as it is kept: the price the plan will renew at is the half price, in the words that named it.
    expect(billing.store.consents[0]).toMatchObject({
      clerkUserId: OWNER,
      kind: CONSENT_KIND_MOVE_UP,
      tier: "high",
      interval,
      amountCents: halfCents(interval),
      currency: STRIPE_CURRENCY,
      wordsVersion: earlyMoveUpVersion(said),
      words: earlyMoveUpText(said),
    });
    expect(halfCents(interval) * 2).toBe(TIER_PRICE_CENTS.high[interval]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].params).toEqual(
      moveUpSessionParams({
        customerId,
        setupId,
        subscriptionId: held.id,
        itemId: `si_${held.id}`,
        targetPriceId: priceId(`founders_high_${interval}`),
        origin: ORIGIN,
        returnPath: "/design/rails",
      }),
    );
    expect(sessions[0].idempotencyKey).toBe(`move-up:${billing.store.consents[0].id}`);
  });

  it.each([
    ["month", "bpc_fake_late_month"],
    ["year", "bpc_fake_late_year"],
  ] as const)("the same plan, by the %s, after the 60 days: the yes is kept at the normal price, and the page opens in the late setup", async (interval, setupId) => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: `founders_low_${interval}` });
    const said = lateSaid(interval, renewalDay(held));
    const outcome = await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(said), early: EARLY_LATE }));

    expect(outcome.kind).toBe("go");
    expect(billing.store.consents[0]).toMatchObject({
      kind: CONSENT_KIND_MOVE_UP,
      tier: "high",
      interval,
      amountCents: TIER_PRICE_CENTS.high[interval],
      wordsVersion: earlyMoveUpVersion(said),
      words: earlyMoveUpText(said),
    });
    expect(billing.store.consents[0].words).toContain(EARLY_COPY.halfPriceEnded(lastWholeDayText(SIXTY_DAYS_END, ZONE)!));
    expect(sessions[0].params.configuration).toBe(setupId);
    expect(sessions[0].params.flow_data.subscription_update_confirm.items).toEqual([{ id: `si_${held.id}`, price: priceId(`high_${interval}`), quantity: 1 }]);
  });

  it("the 60 days ended while the window stood open: the half-price yes opens nothing, the normal-price words come back, and the price is said to be what changed", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    const day = renewalDay(held);
    const late = lateSaid("month", day);
    // The window was opened inside the 60 days and showed the half-price words; the press arrives after them.
    const answer = await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(halfSaid("month", day)), early: EARLY_LATE }));
    expect(answer).toEqual({
      kind: "words-changed",
      words: earlyMoveUpWords(late),
      wordsVersion: earlyMoveUpVersion(late),
      why: "price",
      halfPriceEndedAt: SIXTY_DAYS_END.toISOString(),
    });
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
    // Agreed to as they now stand, the same press goes through at the normal price.
    expect((await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(late), early: EARLY_LATE }))).kind).toBe("go");
    expect(billing.store.consents).toHaveLength(1);
    expect(billing.store.consents[0].amountCents).toBe(TIER_PRICE_CENTS.high.month);
  });

  it("any other version on an early user's plan is a change of words, with no day: an old one, the other period's, the normal move's, the late one inside the 60 days", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    const day = renewalDay(held);
    const half = halfSaid("month", day);
    const late = lateSaid("month", day);

    for (const wordsVersion of ["", "an-older-version", 7, null, versionFor(held), earlyMoveUpVersion(halfSaid("year", day)), earlyMoveUpVersion(halfSaid("month", "Jan 1, 2031"))]) {
      expect(await startMoveUpFor(deps, press({ wordsVersion, early: EARLY_LATE }))).toEqual({
        kind: "words-changed",
        words: earlyMoveUpWords(late),
        wordsVersion: earlyMoveUpVersion(late),
        why: "words",
        halfPriceEndedAt: null,
      });
    }
    // Inside the 60 days nothing has ended, so nothing is ever said about a price that changed.
    for (const wordsVersion of ["", versionFor(held), earlyMoveUpVersion(late)]) {
      expect(await startMoveUpFor(deps, press({ wordsVersion, early: EARLY_OPEN }))).toEqual({
        kind: "words-changed",
        words: earlyMoveUpWords(half),
        wordsVersion: earlyMoveUpVersion(half),
        why: "words",
        halfPriceEndedAt: null,
      });
    }
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it("the half-price yes is never taken for the normal-price move, nor the other way round: each move's words are its own", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    const day = renewalDay(held);
    expect((await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(halfSaid("month", day)), early: EARLY_LATE }))).kind).toBe("words-changed");
    expect((await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(lateSaid("month", day)), early: EARLY_OPEN }))).kind).toBe("words-changed");
    expect((await startMoveUpFor(deps, press({ wordsVersion: versionFor(held), early: EARLY_OPEN }))).kind).toBe("words-changed");
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
  });

  it("the setup for an early user's move is that move's own: with it missing, or with only the old free-choice setup at Stripe, nothing is agreed and no page is opened", async () => {
    for (const [early, own] of [
      [EARLY_OPEN, "founders-move-up-month"],
      [EARLY_LATE, "founders-late-move-up-month"],
    ] as const) {
      const { billing, deps, customerId, sessions, setups } = bench();
      const held = billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      const day = renewalDay(held);
      const wordsVersion = earlyMoveUpVersion(early === EARLY_OPEN ? halfSaid("month", day) : lateSaid("month", day));
      setups.splice(setups.findIndex((one) => one.mark === own), 1);
      // The retired setup that listed all four half prices, were it still switched on, is never the one opened.
      setups.push(setup("founders", "bpc_fake_retired"));
      expect(await startMoveUpFor(deps, press({ wordsVersion, early })), own).toEqual({ kind: "no-setup" });
      expect(billing.store.consents).toEqual([]);
      expect(sessions).toEqual([]);
    }
  });

  it("an account held on the top plan for good starts nothing: no price asked for, no consent row, no page (D-21)", async () => {
    for (const lookupKey of ["low_month", "founders_low_month"]) {
      const { billing, deps, customerId, sessions } = bench();
      const held = billing.stripe.addSubscription(customerId, { lookupKey });
      const day = renewalDay(held);
      for (const wordsVersion of [versionFor(held), moveUpWordsVersion("month", day, TERMS_DAY), earlyMoveUpVersion(halfSaid("month", day)), earlyMoveUpVersion(lateSaid("month", day))]) {
        for (const early of [null, EARLY_OPEN, EARLY_LATE]) {
          expect(await startMoveUpFor(deps, press({ wordsVersion, early, heldForGood: true })), lookupKey).toEqual({ kind: "your-plan", standing: "not-good" });
        }
      }
      expect(billing.stripe.activePricesAsked).toEqual([]);
      expect(billing.store.consents).toEqual([]);
      expect(sessions).toEqual([]);
    }
  });

  it("with no day to name the Terms by, nothing is agreed: no consent row, no page of Stripe's, whatever version is sent (D-17, T-30-31)", async () => {
    for (const lookupKey of ["low_month", "low_year", "founders_low_month", "founders_low_year"]) {
      const interval = lookupKey.endsWith("year") ? "year" : "month";
      for (const early of lookupKey.startsWith("founders") ? [EARLY_OPEN, EARLY_LATE] : [null, EARLY_OPEN, EARLY_LATE]) {
        const { billing, deps, customerId, sessions } = bench();
        const held = billing.stripe.addSubscription(customerId, { lookupKey });
        const day = renewalDay(held);
        billing.store.failNext("recordConsent", new Error("no yes must ever be stored without a day to name the Terms by"));
        for (const termsDay of [null, "", "soon", "[NOTICE DAY]"]) {
          for (const wordsVersion of [versionFor(held, interval), earlyMoveUpVersion(halfSaid(interval, day)), earlyMoveUpVersion(lateSaid(interval, day)), "an-older-version"]) {
            expect(await startMoveUpFor(deps, press({ wordsVersion, early, termsDay })), lookupKey).toEqual({ kind: "no-terms-day" });
          }
          expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay, early }), lookupKey).toEqual({ kind: "no-terms-day" });
        }
        expect(billing.store.consents).toEqual([]);
        expect(sessions).toEqual([]);
        expect(billing.calls.filter((call) => /recordConsent|createMoveUpSession|portalSetups|recentConsentCount/.test(call))).toEqual([]);
      }
    }
  });

  it("with no day, an unticked box is still an unticked box and an account with no plan is still told to buy", async () => {
    const { billing, deps, customerId } = bench();
    expect(await startMoveUpFor(deps, press({ termsDay: null }))).toEqual({ kind: "buy" });
    const held = billing.stripe.addSubscription(customerId);
    expect(await startMoveUpFor(deps, press({ agreed: false, wordsVersion: versionFor(held), termsDay: null }))).toEqual({ kind: "not-agreed" });
    expect(await startMoveUpFor(deps, press({ wordsVersion: versionFor(held), termsDay: null, heldForGood: true }))).toEqual({ kind: "your-plan", standing: "not-good" });
    expect(billing.store.consents).toEqual([]);
  });

  it("a version built with yesterday's date, sent after the Terms' date changed, is answered with the server's own words: a change of words, nothing stored (D-17, T-30-30)", async () => {
    const { billing, deps, customerId, sessions } = bench();
    const held = billing.stripe.addSubscription(customerId);
    const day = renewalDay(held);
    const yesterday = moveUpWordsVersion("month", day, MADE_UP_DAY);
    expect(await startMoveUpFor(deps, press({ wordsVersion: yesterday, termsDay: LATER_MADE_UP_DAY }))).toEqual({
      kind: "words-changed",
      words: moveUpWords("month", day, LATER_MADE_UP_DAY),
      wordsVersion: moveUpWordsVersion("month", day, LATER_MADE_UP_DAY),
      why: "words",
      halfPriceEndedAt: null,
    });
    expect(billing.store.consents).toEqual([]);
    expect(sessions).toEqual([]);
    // Agreed to as they now stand, the press goes through, and the yes is kept with today's date in it.
    expect((await startMoveUpFor(deps, press({ wordsVersion: moveUpWordsVersion("month", day, LATER_MADE_UP_DAY), termsDay: LATER_MADE_UP_DAY }))).kind).toBe("go");
    expect(billing.store.consents).toHaveLength(1);
    expect(billing.store.consents[0].words.split("\n")).toContain(`Our Terms of Service, dated ${LATER_MADE_UP_DAY}, apply.`);
    expect(billing.store.consents[0].wordsVersion).toBe(moveUpWordsVersion("month", day, LATER_MADE_UP_DAY));
  });

  it("the same for an early user's plan: a half-price version built with yesterday's date is a change of words, inside the 60 days and after them", async () => {
    for (const early of [EARLY_OPEN, EARLY_LATE]) {
      const { billing, deps, customerId, sessions } = bench();
      const held = billing.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      const day = renewalDay(held);
      const yesterday = earlyMoveUpVersion({ ...halfSaid("month", day), termsDay: MADE_UP_DAY });
      const now = { ...(early === EARLY_OPEN ? halfSaid("month", day) : lateSaid("month", day)), termsDay: LATER_MADE_UP_DAY };
      expect(await startMoveUpFor(deps, press({ wordsVersion: yesterday, early, termsDay: LATER_MADE_UP_DAY }))).toEqual({
        kind: "words-changed",
        words: earlyMoveUpWords(now),
        wordsVersion: earlyMoveUpVersion(now),
        why: "words",
        halfPriceEndedAt: null,
      });
      expect(billing.store.consents).toEqual([]);
      expect(sessions).toEqual([]);
    }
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

describe("a plan bought in the free month and not yet charged never moves up through Stripe's page (plan 30-12, D-24)", () => {
  /** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The free month ends Feb 5, 2027 at the same hour. */
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCH)!.freeUntil;
  const ANCHOR = ENDS.getTime() / 1000;
  /** Ten days into the free month: where the pretend clock starts. */
  const NOW = new Date("2027-01-10T12:00:00.000Z");
  const HOUR = 60 * 60 * 1000;
  const CONTEXT: FirstChargeContext = { launchAt: LAUNCH, freeMonthEnds: ENDS, now: NOW };
  /** Where the account's own record stands at a moment, holding the lower plan bought in the free month. */
  const standingAt = (now: Date, over: Partial<AccountRecord> = {}): EarlyStanding =>
    earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, paidTier: "low", paidStatus: "active", paidPeriodEnd: ENDS, ...over }, now)!;
  const EARLY = standingAt(NOW);
  const NONE: ReadonlyMap<string, string> = new Map();

  /** The lower plan at the early user's price, as Stripe is expected to hold it before its first payment. */
  function waiting(interval: "month" | "year" = "month", over: Parameters<typeof plan>[0] = {}): MoveUpPlanLike {
    const one = plan({ interval, price: priceId(`founders_low_${interval}`), billing_cycle_anchor: ANCHOR, ...over });
    return { ...one, items: { data: one.items.data.map((item) => ({ ...item, current_period_end: ANCHOR, price: { ...item.price, unit_amount: foundersCents("low", interval) } })) } };
  }

  describe("its standing", () => {
    it.each(["month", "year"] as const)("the lower plan by the %s, in force with its first payment ahead: not charged, whatever prices are known", (interval) => {
      expect(moveUpStanding(waiting(interval), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("not-charged");
      expect(moveUpStanding(waiting(interval), TODAY, EARLY, CONTEXT)).toBe("not-charged");
      expect(moveUpStanding(waiting(interval), NONE, EARLY, CONTEXT)).toBe("not-charged");
    });

    it("cancelled for its first payment's day and still live: not charged, said before that it is ending", () => {
      expect(moveUpStanding(waiting("month", { cancel_at: ANCHOR }), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("not-charged");
      expect(moveUpStanding(waiting("month", { cancel_at_period_end: true }), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("not-charged");
    });

    it("the same plan once its first payment's moment has come is a plan like any other: it can move up", () => {
      for (const now of [ENDS, new Date(ENDS.getTime() + HOUR)]) {
        expect(moveUpStanding(waiting(), TODAY_WITH_HALF, EARLY_OPEN, { ...CONTEXT, now })).toBe("can");
      }
      // One second before it, it is still not charged.
      expect(moveUpStanding(waiting(), TODAY_WITH_HALF, EARLY, { ...CONTEXT, now: new Date(ENDS.getTime() - 1000) })).toBe("not-charged");
    });

    it("with nothing said of the account's launch moment, or on an account that is not an early user's, it is judged as it always was", () => {
      expect(moveUpStanding(waiting(), TODAY_WITH_HALF, EARLY)).toBe("can");
      expect(moveUpStanding(waiting(), TODAY_WITH_HALF, EARLY, null)).toBe("can");
      expect(moveUpStanding(waiting(), TODAY_WITH_HALF, null, { launchAt: null, freeMonthEnds: null, now: NOW })).toBe("other-price");
    });

    it("a plan that was paid for the day it was bought, a failed card and the top plan answer as they always did", () => {
      // Its billing is counted from the day it was bought, which is behind.
      expect(moveUpStanding(waiting("month", { billing_cycle_anchor: NOW.getTime() / 1000 - 3600 }), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("can");
      expect(moveUpStanding(waiting("month", { status: "past_due" }), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("card-failed");
      expect(moveUpStanding(waiting("month", { tier: "high", price: priceId("founders_high_month") }), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("not-good");
      expect(moveUpStanding(plan(), TODAY_WITH_HALF, EARLY, CONTEXT)).toBe("can");
    });
  });

  describe("what a press on the top plan's button is offered", () => {
    it.each(["month", "year"] as const)("the lower plan by the %s, not yet charged: they buy the top plan, and no move up is offered", (interval) => {
      expect(moveUpOfferOf([waiting(interval)], TODAY_WITH_HALF, TERMS_DAY, ZONE, EARLY, CONTEXT)).toEqual({ kind: "buy", beforeFirstCharge: true });
      expect(moveUpOfferOf([waiting(interval)], NONE, TERMS_DAY, ZONE, EARLY, CONTEXT)).toEqual({ kind: "buy", beforeFirstCharge: true });
      // With no day for the Terms the answer is the same: buying has its own check for that.
      expect(moveUpOfferOf([waiting(interval)], NONE, null, ZONE, EARLY, CONTEXT)).toEqual({ kind: "buy", beforeFirstCharge: true });
    });

    it("cancelled and still live: they buy the top plan too", () => {
      const early = standingAt(NOW, { paidCancelAt: ENDS });
      expect(moveUpOfferOf([waiting("month", { cancel_at: ANCHOR })], NONE, TERMS_DAY, ZONE, early, CONTEXT)).toEqual({ kind: "buy", beforeFirstCharge: true });
    });

    it("two hours before the free month ends they still buy; a second later they are sent to Your plan", () => {
      const atTwoHours = new Date(ENDS.getTime() - 2 * HOUR);
      expect(moveUpOfferOf([waiting()], NONE, TERMS_DAY, ZONE, standingAt(atTwoHours), { ...CONTEXT, now: atTwoHours })).toEqual({ kind: "buy", beforeFirstCharge: true });
      const inside = new Date(atTwoHours.getTime() + 1000);
      expect(moveUpOfferOf([waiting()], NONE, TERMS_DAY, ZONE, standingAt(inside), { ...CONTEXT, now: inside })).toEqual({ kind: "your-plan", standing: "not-charged" });
      const lastSecond = new Date(ENDS.getTime() - 1000);
      expect(moveUpOfferOf([waiting()], NONE, TERMS_DAY, ZONE, standingAt(lastSecond), { ...CONTEXT, now: lastSecond })).toEqual({ kind: "your-plan", standing: "not-charged" });
    });
  });

  describe("asked of the server", () => {
    /** The bench's account as an early user, holding the lower plan bought in the free month at the pretend Stripe. */
    function held(interval: "month" | "year" = "month", over: Partial<Omit<FakeSubscription, "items" | "customer">> = {}) {
      const made = bench();
      made.billing.store.rows.get(OWNER)!.foundingLaunchAt = LAUNCH;
      const lower = made.billing.stripe.addSubscription(made.customerId, { lookupKey: `founders_low_${interval}`, billing_cycle_anchor: ANCHOR, latest_invoice: null, ...over });
      lower.items.data[0].current_period_end = ANCHOR;
      const onRecord = () => ({ early: earlyStanding(made.billing.store.recordOf(OWNER), made.billing.clock.peek()) });
      return { ...made, lower, onRecord };
    }

    it.each(["month", "year"] as const)("the lower plan by the %s, not yet charged: the answer is to buy, and no price is asked for", async (interval) => {
      const { billing, deps, onRecord } = held(interval);
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, ...onRecord() })).toEqual({ kind: "buy", beforeFirstCharge: true });
      expect(billing.stripe.activePricesAsked).toEqual([]);
      expect(billing.calls.filter((call) => /recordConsent|createMoveUpSession|writePaidFacts|portalSetups/.test(call))).toEqual([]);
    });

    it("the same when it is cancelled and still live, and when the record has read Stripe since", async () => {
      const { billing, deps, customerId, onRecord } = held("month", { cancel_at: ANCHOR });
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, ...onRecord() })).toEqual({ kind: "buy", beforeFirstCharge: true });
      await syncFromStripe(billing.deps, customerId);
      expect(onRecord().early).toMatchObject({ firstPaymentTier: "low" });
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, ...onRecord() })).toEqual({ kind: "buy", beforeFirstCharge: true });
    });

    it("in the free month's last two hours it is sent to Your plan", async () => {
      const { billing, deps, onRecord } = held();
      billing.clock.set(new Date(ENDS.getTime() - HOUR));
      expect(await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, ...onRecord() })).toEqual({ kind: "your-plan", standing: "not-charged" });
    });

    it("the launch moment that decides it is the account's own record's, read by the server: a record with none is judged as any plan is", async () => {
      const { billing, deps, onRecord } = held();
      const early = onRecord().early;
      billing.store.rows.get(OWNER)!.foundingLaunchAt = null;
      const offer = await moveUpOfferFor(deps, { clerkUserId: OWNER, timeZone: ZONE, termsDay: TERMS_DAY, early });
      expect(offer.kind).toBe("move-up");
    });

    it("a press to move it up is refused: nothing is stored and no page of Stripe's is asked for", async () => {
      for (const interval of ["month", "year"] as const) {
        const { billing, deps, sessions, onRecord } = held(interval);
        const outcome = await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(halfSaid(interval, planDayText(ENDS, ZONE)!)), ...onRecord() }));
        expect(outcome).toEqual({ kind: "buy", beforeFirstCharge: true });
        expect(sessions).toEqual([]);
        expect(billing.store.consents).toEqual([]);
        expect(billing.calls.filter((call) => /recordConsent|createMoveUpSession|portalSetups/.test(call))).toEqual([]);
      }
    });

    it("in the last two hours a press to move it up is refused too, with Your plan", async () => {
      const { billing, deps, sessions, onRecord } = held();
      billing.clock.set(new Date(ENDS.getTime() - HOUR));
      expect(await startMoveUpFor(deps, press({ wordsVersion: earlyMoveUpVersion(halfSaid("month", planDayText(ENDS, ZONE)!)), ...onRecord() }))).toEqual({ kind: "your-plan", standing: "not-charged" });
      expect(sessions).toEqual([]);
      expect(billing.store.consents).toEqual([]);
    });
  });
});

describe("the browser suite's stand-in is judged by the same rule", () => {
  const NOW = new Date("2027-01-10T12:00:00.000Z");
  /**
   * Where a choice's pretend shaper stands as an early user, by the reader's own rule over the record the server
   * builds for one who is not held on the top plan (`standInEarlyRecord` in `lib/early-user-server.ts`).
   */
  const standingFor = (choice: BillingStandInChoice): EarlyStanding | null =>
    earlyStanding({ grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, NOW), foundingLaunchAt: billingStandInLaunch(choice, NOW) }, NOW);
  /** The offer as the action works it out: a choice with a launch moment pays the early user's half prices. */
  const offerFor = (choice: BillingStandInChoice) => {
    const launch = billingStandInLaunch(choice, NOW);
    const standing = standingFor(choice);
    const pretend = pretendMoveUpPlans(billingStandInFacts(choice, NOW), launch === null ? "normal" : "founders", standing?.firstPaymentAt ?? null);
    return moveUpOfferOf(pretend.plans, pretend.prices, TERMS_DAY, ZONE, standing, { launchAt: launch, freeMonthEnds: foundingDates(launch)?.freeUntil ?? null, now: NOW });
  };

  it("every choice is answered", () => {
    // 29-REVIEW WR-02 added `unfinished` on purpose: a first payment that was never finished.
    // Plan 30-02 added the six early users on purpose. The list was nine.
    // Plan 30-11 added `early-waiting-good` on purpose: a plan bought in the free month and not yet charged (D-24).
    // Plan 30-13 added three more on purpose: the top plan bought in the free month, the lower one cancelled before
    // its first payment, and an early user with no plan in the free month's last two hours.
    // Plan 32-10 renamed `early-waiting-epic` to `early-paid-epic` on purpose: the top plan never waits (D-14).
    expect(Object.keys(BILLING_STAND_IN_CHOICES).sort()).toEqual([
      "cancelling",
      "card-failed",
      "early-after-60",
      "early-after-free",
      "early-free",
      "early-good-late",
      "early-good-month",
      "early-last-hours",
      "early-last-week",
      "early-paid-epic",
      "early-waiting-cancelled",
      "early-waiting-good",
      "epic-month",
      "good-month",
      "good-year",
      "no-key",
      "none",
      "stopped",
      "unfinished",
    ]);
  });

  // Plan 30-04 changed this case on purpose. Until then the two early users who pay were offered the normal move, in
  // the normal words, because the stand-in built only normal prices.
  it("the five early users who do not pay buy, as anyone with no plan does", () => {
    for (const choice of ["early-free", "early-last-week", "early-last-hours", "early-after-free", "early-after-60"] as const) {
      expect(offerFor(choice), choice).toEqual({ kind: "buy" });
    }
  });

  it("early-paid-epic already holds the top plan: it never moves up, and is sent to Your plan (plan 30-13)", () => {
    expect(standingFor("early-paid-epic")?.firstPaymentAt ?? null).toBeNull();
    expect(offerFor("early-paid-epic")).toEqual({ kind: "your-plan", standing: "not-good" });
  });

  // Plan 30-12's rule, which this stand-in is the first to show: a lower plan nobody was charged for is never moved,
  // cancelled or not. The top plan is bought in its place, and paid for the day it is bought (plan 32-10).
  it("early-waiting-cancelled, the lower plan cancelled before its first payment: the top plan is bought in its place, exactly as when it was not cancelled (plan 30-13)", () => {
    expect(standingFor("early-waiting-cancelled")).toMatchObject({ firstPaymentTier: "low" });
    expect(offerFor("early-waiting-cancelled")).toEqual({ kind: "buy", beforeFirstCharge: true });
    expect(offerFor("early-waiting-cancelled")).toEqual(offerFor("early-waiting-good"));
  });

  it("early-good-month: the pretend plan is on the half price of the lower plan by the month, and is offered the higher plan at half price", () => {
    const pretend = pretendMoveUpPlans(billingStandInFacts("early-good-month", NOW), "founders");
    expect(pretend.plans[0].items.data[0].price.id).toBe(pretend.prices.get("founders_low_month"));
    expect(pretend.prices.get("founders_high_month")).toBeDefined();
    expect(pretend.prices.get("high_month")).toBeDefined();

    const said = halfSaid("month", planDayText(billingStandInFacts("early-good-month", NOW).paidPeriodEnd, ZONE)!);
    expect(offerFor("early-good-month")).toMatchObject({
      kind: "move-up",
      interval: "month",
      from: "founders_low_month",
      target: "founders_high_month",
      cents: halfCents("month"),
      words: earlyMoveUpWords(said),
      wordsVersion: earlyMoveUpVersion(said),
    });
    // What the window reads: the higher plan at the early user's price by the month, half the usual one.
    expect(earlyMoveUpText(said)).toContain(` it is ${priceText(halfCents("month"))} a month, plus tax where it applies.`);
    expect(earlyMoveUpText(said)).toContain(`Half the usual ${priceText(TIER_PRICE_CENTS.high.month)}, for as long as your plan keeps running.`);
    expect(halfCents("month") * 2).toBe(TIER_PRICE_CENTS.high.month);
  });

  it("early-good-late: the same pretend plan, after its 60 days, is offered the higher plan at its usual price, with the day half price could last be started", () => {
    const pretend = pretendMoveUpPlans(billingStandInFacts("early-good-late", NOW), "founders");
    expect(pretend.plans[0].items.data[0].price.id).toBe(pretend.prices.get("founders_low_month"));

    const standing = standingFor("early-good-late")!;
    expect(standing.halfPriceUntil).toBeNull();
    const said = lateSaid("month", planDayText(billingStandInFacts("early-good-late", NOW).paidPeriodEnd, ZONE)!, standing.halfPriceEndedAt!);
    expect(offerFor("early-good-late")).toMatchObject({
      kind: "move-up",
      interval: "month",
      from: "founders_low_month",
      target: "high_month",
      cents: TIER_PRICE_CENTS.high.month,
      words: earlyMoveUpWords(said),
      wordsVersion: earlyMoveUpVersion(said),
    });
    const text = earlyMoveUpText(said)!;
    expect(text).toContain(` it is ${priceText(TIER_PRICE_CENTS.high.month)} a month, plus tax where it applies.`);
    expect(text).toContain(EARLY_COPY.halfPriceEnded(lastWholeDayText(standing.halfPriceEndedAt, ZONE)!));
  });

  it("the prices a pretend plan can land on: the normal four for a normal plan, exactly as before, and the half prices beside them for a plan on one", () => {
    for (const choice of Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]) {
      const facts = billingStandInFacts(choice, NOW);
      expect([...pretendMoveUpPlans(facts).prices.keys()], choice).toEqual(["low_month", "high_month", "low_year", "high_year"]);
      expect(pretendMoveUpPlans(facts, "normal"), choice).toEqual(pretendMoveUpPlans(facts));
    }
    expect([...pretendMoveUpPlans(billingStandInFacts("early-good-month", NOW), "founders").prices.keys()]).toEqual([
      "low_month",
      "high_month",
      "low_year",
      "high_year",
      "founders_low_month",
      "founders_high_month",
      "founders_low_year",
      "founders_high_year",
    ]);
  });

  it("the nine older choices answer exactly as they did before there were early users", () => {
    for (const choice of Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]) {
      if (billingStandInLaunch(choice, NOW) !== null) continue;
      const before = pretendMoveUpPlans(billingStandInFacts(choice, NOW));
      const asItWas = moveUpOfferOf(before.plans, before.prices, TERMS_DAY, ZONE);
      expect(standingFor(choice), choice).toBeNull();
      if (asItWas.kind === "move-up") expect(offerFor(choice), choice).toMatchObject({ kind: "move-up", words: asItWas.words, wordsVersion: asItWas.wordsVersion, text: asItWas.text });
      else expect(offerFor(choice), choice).toEqual(asItWas);
    }
  });

  it("the two paid-up choices on the lower plan are offered the move, each in its own period's words", () => {
    for (const [choice, interval] of [
      ["good-month", "month"],
      ["good-year", "year"],
    ] as const) {
      const day = planDayText(billingStandInFacts(choice, NOW).paidPeriodEnd, ZONE)!;
      expect(offerFor(choice)).toMatchObject({ kind: "move-up", interval, wordsVersion: moveUpWordsVersion(interval, day, TERMS_DAY) });
    }
  });

  it("early-waiting-good: the pretend plan was bought in the free month and is not yet charged, so it never moves up through Stripe's page: they buy the top plan", () => {
    const standing = standingFor("early-waiting-good")!;
    expect(standing).toMatchObject({ firstPaymentTier: "low" });
    const [pretend] = pretendMoveUpPlans(billingStandInFacts("early-waiting-good", NOW), "founders", standing.firstPaymentAt).plans;
    expect(pretend.billing_cycle_anchor).toBe(standing.firstPaymentAt!.getTime() / 1000);
    expect(pretend.items.data[0].price.unit_amount).toBe(foundersCents("low", "month"));
    expect(offerFor("early-waiting-good")).toEqual({ kind: "buy", beforeFirstCharge: true });
    // A pretend plan that was paid for carries no first payment ahead, and moves up as it always did.
    expect(pretendMoveUpPlans(billingStandInFacts("early-good-month", NOW), "founders", null).plans[0].billing_cycle_anchor ?? null).toBeNull();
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
      billing_cycle_anchor: 1_800_000_000,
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

  // Plan 30-12 changed the next two on purpose: the cut now carries the moment the plan's billing is counted from and
  // its price's own figure, which the one rule for a plan not yet charged reads. Nothing of the card or the bill.
  it("a customer's plans: every status, the moment billing is counted from, each item with its own id, its price's id, product and figure, and when its paid time ends", async () => {
    const { calls, stripe } = sdk();
    calls.subscriptionsList.mockResolvedValue({ data: [sdkSubscription()] });
    expect(await stripe.plansOf("cus_test")).toEqual([
      {
        id: "sub_test",
        status: "active",
        cancel_at: null,
        cancel_at_period_end: false,
        billing_cycle_anchor: 1_800_000_000,
        items: { data: [{ id: "si_test", current_period_end: 1_802_592_000, price: { id: "price_test", product: "shaper_low", recurring: { interval: "month" }, unit_amount: 600 } }] },
      },
    ]);
    expect(calls.subscriptionsList).toHaveBeenCalledWith({ customer: "cus_test", status: "all", limit: 100 });
  });

  it("nothing about the card or the bill rides along, and of amounts only the price's own figure", () => {
    const plan = moveUpPlanLike(sdkSubscription());
    const cut = JSON.stringify(plan);
    for (const never of ["pm_never_read", "in_never_read", "never read", "latest_invoice", "default_payment_method", "customer"]) expect(cut, never).not.toContain(never);
    expect(Object.keys(plan).sort()).toEqual(["billing_cycle_anchor", "cancel_at", "cancel_at_period_end", "id", "items", "status"]);
    expect(Object.keys(plan.items.data[0]).sort()).toEqual(["current_period_end", "id", "price"]);
    expect(Object.keys(plan.items.data[0].price).sort()).toEqual(["id", "product", "recurring", "unit_amount"]);
    expect(plan.items.data[0].price.unit_amount).toBe(600);
  });

  it("a plan with no such moment, or a price with no single figure, carries none", () => {
    const bare = { ...sdkSubscription(), billing_cycle_anchor: undefined } as unknown as Stripe.Subscription;
    bare.items.data[0].price.unit_amount = null;
    const plan = moveUpPlanLike(bare);
    expect(plan.billing_cycle_anchor).toBeNull();
    expect(plan.items.data[0].price.unit_amount).toBeNull();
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
