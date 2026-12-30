import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { BILLING_COPY, KEPT_BOARDS_WORDS } from "./billing-copy";
import { EARLY_USER_COPY, freeMonthEndedAt, freeMonthLines, noPlanLines } from "./early-user-copy";
import { planDayText, planViewOf } from "./plan-view";

/**
 * The early user's words on Your plan and on the strip (Phase 30, plan 30-07): each is made from the day or the price it
 * is handed, and none promises what nobody may promise.
 */

const { yourPlan, strip } = EARLY_USER_COPY;
const [GOOD, EPIC] = [TIER_NAMES.low, TIER_NAMES.high];
const DAY = "Feb 4, 2027";
const said = (day: string, cents: number): string[] => [
  yourPlan.freeThrough(day),
  yourPlan.startBy(day),
  yourPlan.freeMonthEnded(day),
  yourPlan.keptBoards,
  yourPlan.halfPrice,
  strip.sentence(day, cents),
  strip.seePlans,
  strip.dismiss,
];

describe("the words, each from what it is handed", () => {
  it("Your plan's five sentences", () => {
    expect(yourPlan.freeThrough(DAY)).toBe("Free through Feb 4, 2027. No card needed.");
    // The pricing card's own sentence, read from it and never typed a second time.
    expect(yourPlan.freeThrough(DAY)).toBe(PRICING_COPY.early.freeThrough(DAY));
    expect(yourPlan.startBy("Mar 5, 2027")).toBe(`Start the ${GOOD} or ${EPIC} plan by Mar 5, 2027 for half price.`);
    expect(yourPlan.freeMonthEnded("Feb 5, 2027")).toBe("Your free month ended on Feb 5, 2027.");
    expect(yourPlan.keptBoards).toBe(KEPT_BOARDS_WORDS);
    expect(yourPlan.keptBoards).toBe("You keep every board.");
    expect(yourPlan.halfPrice).toBe("Half price for as long as your plan keeps running.");
  });

  it("the strip's sentence, its link and its cross", () => {
    expect(strip.sentence(DAY, 211)).toBe(`Your free ${GOOD} plan runs through Feb 4, 2027. Keep it for ${priceText(211)} a month.`);
    expect(strip.seePlans).toBe(BILLING_COPY.yourPlan.buttons.seePlans);
    expect(strip.dismiss).toBe(BILLING_COPY.cardFailedStrip.dismiss);
  });

  it("no sentence types a day or a price of its own, promises that a price never changes, names a founder, or takes a board away", () => {
    for (const line of said("", 0)) expect(line).not.toMatch(/\b20\d\d\b|\$[1-9]/);
    for (const line of said(DAY, 211)) {
      expect(line).not.toMatch(/guarantee|locked[ -]in|for life|never go(?:es)? up|same price|price lock|forever|never change/i);
      expect(line).not.toMatch(/founder/i);
      expect(line).not.toMatch(/\u2014|\u2013/);
      expect(line).not.toMatch(/delete|remove|lose|hidden/i);
    }
  });

  it("is loaded by the browser, so it imports no price list", () => {
    const source = readFileSync(fileURLToPath(new URL("early-user-copy.ts", import.meta.url)), "utf8");
    expect([...source.matchAll(/ from "([^"]+)"/g)].map((match) => match[1]).sort()).toEqual([
      "./billing-copy",
      "./plan-view",
      "@/lib/entitlements/founding",
      "@/lib/entitlements/tier-table",
      "@/lib/pricing/price-text",
      "@/lib/pricing/pricing-copy",
    ]);
  });
});

describe("the day the free month ended, from the end of the 60 days", () => {
  it("is the founding rule's own, for a launch on any day of a year", () => {
    for (let day = 0; day < 366; day += 1) {
      const dates = foundingDates(new Date(Date.UTC(2027, 0, 5 + day, 17, 30)))!;
      expect(freeMonthEndedAt(dates.halfPriceUntil.toISOString()), dates.launchAt.toISOString()).toEqual(dates.freeUntil);
    }
  });

  it("is the day after the last whole day that was promised, in the shaper's own time zone", () => {
    const { freeUntil, halfPriceUntil } = foundingDates(new Date("2027-01-05T17:00:00Z"))!;
    for (const [zone, last, over] of [
      ["America/Los_Angeles", "Feb 4, 2027", "Feb 5, 2027"],
      ["Australia/Sydney", "Feb 5, 2027", "Feb 6, 2027"],
    ]) {
      expect(lastWholeDayText(freeUntil, zone)).toBe(last);
      expect(planDayText(freeMonthEndedAt(halfPriceUntil.toISOString()), zone)).toBe(over);
    }
  });

  it("is nothing for nothing, and for a text that is not a time", () => {
    expect(freeMonthEndedAt(null)).toBeNull();
    expect(freeMonthEndedAt("soon")).toBeNull();
  });
});

describe("which sentences Your plan draws, from the server's own view", () => {
  const ZONE = "America/Los_Angeles";
  const LAUNCH = new Date("2027-01-05T17:00:00Z");
  const { freeUntil, halfPriceUntil } = foundingDates(LAUNCH)!;
  const endedPlan = { paidTier: "low", paidInterval: "month", paidStatus: "canceled", paidPeriodEnd: null, paidCancelAt: null, pastDueSince: null };
  const usual = "What anyone reads.";
  const half = yourPlan.startBy("Mar 5, 2027");

  it("in the free month: free through its last whole day, then half price", () => {
    const view = planViewOf(null, null, new Date("2027-01-20T12:00:00Z"), { freeUntil, halfPriceUntil, halfPriceEndedAt: null });
    expect(view.kind).toBe("free-month");
    expect(freeMonthLines(view, ZONE)).toEqual([yourPlan.freeThrough("Feb 4, 2027"), half]);
  });

  it("after it, with nothing ever paid for: the day it ended, every board kept, then half price", () => {
    const view = planViewOf(null, null, new Date("2027-02-20T12:00:00Z"), { freeUntil: null, halfPriceUntil, halfPriceEndedAt: null });
    expect(noPlanLines(usual, view, ZONE)).toEqual([yourPlan.freeMonthEnded("Feb 5, 2027"), KEPT_BOARDS_WORDS, half]);
  });

  it("a plan that ended inside the 60 days: that plan's own words, then half price, and nothing of the free month (D-20)", () => {
    const view = planViewOf(endedPlan, null, new Date("2027-02-20T12:00:00Z"), { freeUntil: null, halfPriceUntil, halfPriceEndedAt: null });
    expect(view).toMatchObject({ kind: "none", ended: true });
    expect(noPlanLines(usual, view, ZONE)).toEqual([usual, half]);
  });

  it("after the 60 days, and for anyone who is not an early user: what anyone reads and nothing more", () => {
    const later = new Date("2027-03-20T12:00:00Z");
    for (const row of [null, endedPlan]) {
      expect(noPlanLines(usual, planViewOf(row, null, later, { freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: halfPriceUntil }), ZONE)).toEqual([usual]);
      expect(noPlanLines(usual, planViewOf(row, null, later), ZONE)).toEqual([usual]);
    }
  });
});
