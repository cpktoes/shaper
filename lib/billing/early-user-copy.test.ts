import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { BILLING_COPY, KEPT_BOARDS_WORDS } from "./billing-copy";
import { EARLY_USER_COPY, cancelledNotChargedLine, firstPaymentLine, freeMonthEndedAt, freeMonthLines, moveUpHowLine, noPlanLines, planStartsNote } from "./early-user-copy";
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

describe("a plan bought in the free month and not yet charged (plan 30-11, D-24)", () => {
  const ZONE = "America/Los_Angeles";
  /** The moment the free month ends for a launch on Jan 5, 2027 at 9:00 AM Pacific, as a page is handed it. */
  const FIRST_PAYMENT = foundingDates(new Date("2027-01-05T17:00:00Z"))!.freeUntil.toISOString();
  const { note } = EARLY_USER_COPY;

  it("W11, on Your plan: when the first payment is, in place of the renewal's day", () => {
    expect(yourPlan.firstPayment("Feb 5, 2027")).toBe("First payment on Feb 5, 2027, when your free month ends.");
    expect(yourPlan.firstPayment("Feb 5, 2027")).not.toBe(BILLING_COPY.yourPlan.renews("Feb 5, 2027"));
  });

  it("W8, the note for the plan the free month gives: the day it starts, and that nothing is paid until then", () => {
    expect(note.startsOn(GOOD, "Feb 5, 2027")).toBe(`Your ${GOOD} plan starts Feb 5, 2027. You pay nothing until then.`);
  });

  it("W9 is gone: the plan above it is paid for when it is bought, so no note says it is open with a payment still to come (plan 32-10, 32-CONTEXT D-14)", () => {
    expect(Object.keys(note)).toEqual(["startsOn"]);
    expect(JSON.stringify(Object.values(note).map((say) => say(EPIC, DAY)))).not.toMatch(/is open|first payment is/i);
  });

  it("the two are functions of what they are handed: they type no day and no plan's name", () => {
    for (const line of [yourPlan.firstPayment(""), note.startsOn("", "")]) {
      expect(line).not.toMatch(/\b20\d\d\b|\$[1-9]/);
      for (const name of Object.values(TIER_NAMES)) expect(line).not.toContain(name);
    }
    for (const line of [yourPlan.firstPayment(DAY), note.startsOn(GOOD, DAY)]) {
      expect(line).not.toMatch(/guarantee|locked[ -]in|for life|never go(?:es)? up|same price|price lock|forever|never change/i);
      expect(line).not.toMatch(/founder/i);
      expect(line).not.toMatch(/\u2014|\u2013/);
    }
  });

  it("the note is for the lower plan alone: it starts on the day, in the shaper's own time zone, and the top plan never has one", () => {
    expect(planStartsNote("low", FIRST_PAYMENT, ZONE)).toBe(note.startsOn(GOOD, "Feb 5, 2027"));
    // The same moment is the next day in Sydney.
    expect(planStartsNote("low", FIRST_PAYMENT, "Australia/Sydney")).toBe(note.startsOn(GOOD, "Feb 6, 2027"));
    // The top plan is paid for when it is bought: handed a moment or not, it reads the note every buyer reads.
    expect(planStartsNote("high", FIRST_PAYMENT, ZONE)).toBeNull();
    expect(planStartsNote("high", FIRST_PAYMENT, "Australia/Sydney")).toBeNull();
  });

  it("with no first payment ahead there is no such note, and the page says what every buyer reads", () => {
    for (const tier of ["low", "high"] as const) {
      for (const moment of [null, undefined, "", "soon"]) expect(planStartsNote(tier, moment, ZONE), `${tier} ${String(moment)}`).toBeNull();
    }
  });

  it("Your plan's line is said only for a paid plan with a first payment ahead", () => {
    expect(firstPaymentLine({ kind: "paid", firstPaymentAt: FIRST_PAYMENT }, ZONE)).toBe(yourPlan.firstPayment("Feb 5, 2027"));
    expect(firstPaymentLine({ kind: "paid", firstPaymentAt: FIRST_PAYMENT }, "Australia/Sydney")).toBe(yourPlan.firstPayment("Feb 6, 2027"));
    expect(firstPaymentLine({ kind: "paid", firstPaymentAt: null }, ZONE)).toBeNull();
    expect(firstPaymentLine({ kind: "paid", firstPaymentAt: "soon" }, ZONE)).toBeNull();
    for (const kind of ["ending", "card-failed", "stopped", "granted", "none", "free-month", "unreadable", "not-open"] as const) {
      expect(firstPaymentLine({ kind, firstPaymentAt: FIRST_PAYMENT }, ZONE), kind).toBeNull();
    }
  });
});

describe("moving up from a plan bought in the free month and not yet charged (plan 30-12, D-24; plan 32-10, 32-CONTEXT D-14)", () => {
  const ZONE = "America/Los_Angeles";
  const FIRST_PAYMENT = foundingDates(new Date("2027-01-05T17:00:00Z"))!.freeUntil.toISOString();
  const HIGHER = TIER_NAMES.high;

  it("W12: they pay today, and the top plan opens right away", () => {
    expect(yourPlan.moveUpPaysToday(HIGHER)).toBe(`Move up to the ${HIGHER} plan and you pay today. It opens right away.`);
    // It is not the sentence a plan that has been charged reads, which speaks of paying the difference.
    expect(yourPlan.moveUpPaysToday(HIGHER)).not.toBe(BILLING_COPY.moveUp.how(HIGHER));
    // The old sentence, that it opens now with the first payment still to come, is gone.
    expect(Object.keys(yourPlan)).not.toContain("moveUpOpensNow");
    expect(yourPlan.moveUpPaysToday(HIGHER)).not.toMatch(/opens now|first payment/i);
  });

  it("it types no day and no plan's name, and promises nothing nobody may promise", () => {
    const bare = yourPlan.moveUpPaysToday("");
    expect(bare).not.toMatch(/\b20\d\d\b|\$[1-9]/);
    for (const name of Object.values(TIER_NAMES)) expect(bare).not.toContain(name);
    const line = yourPlan.moveUpPaysToday(HIGHER);
    expect(line).not.toMatch(/guarantee|locked[ -]in|for life|never go(?:es)? up|same price|price lock|forever|never change/i);
    expect(line).not.toMatch(/founder/i);
    expect(line).not.toMatch(/\u2014|\u2013/);
  });

  it("Your plan says it above the button only for a plan that can move up with its first payment still ahead, and names no day", () => {
    const waiting = { kind: "paid", canMoveUp: true, firstPaymentAt: FIRST_PAYMENT } as const;
    expect(moveUpHowLine(waiting, ZONE)).toBe(yourPlan.moveUpPaysToday(HIGHER));
    expect(moveUpHowLine(waiting, "Australia/Sydney")).toBe(yourPlan.moveUpPaysToday(HIGHER));
    // A plan that has been charged reads the sentence it always did, and so the page is handed nothing here.
    expect(moveUpHowLine({ ...waiting, firstPaymentAt: null }, ZONE)).toBeNull();
    expect(moveUpHowLine({ ...waiting, firstPaymentAt: "soon" }, ZONE)).toBeNull();
    // A plan that can't move up is offered nothing, whatever else it carries.
    expect(moveUpHowLine({ ...waiting, canMoveUp: false }, ZONE)).toBeNull();
    for (const kind of ["ending", "card-failed", "stopped", "granted", "none", "free-month", "unreadable", "not-open"] as const) {
      expect(moveUpHowLine({ ...waiting, kind }, ZONE), kind).toBeNull();
    }
  });
});

describe("a plan cancelled before its first payment (plan 30-12, D-24)", () => {
  const ZONE = "America/Los_Angeles";
  const FIRST_PAYMENT = foundingDates(new Date("2027-01-05T17:00:00Z"))!.freeUntil;
  const FREE = TIER_NAMES.free;
  const ending = (day: Date | null, firstPaymentAt: Date | null = FIRST_PAYMENT) => ({ kind: "ending", day: day?.toISOString() ?? null, firstPaymentAt: firstPaymentAt?.toISOString() ?? null }) as const;

  it("W13: it is cancelled, nothing will be charged, its last day, the free plan after it, and every board kept", () => {
    expect(yourPlan.cancelledNotCharged("Feb 4, 2027")).toBe(`Your plan is cancelled, and you won't be charged. Its last day is Feb 4, 2027, then you're on the ${FREE} plan. You keep every board.`);
    // The sentence every cancelled plan reads, with the one promise added and nothing else changed.
    expect(yourPlan.cancelledNotCharged("Feb 4, 2027")).toBe(BILLING_COPY.yourPlan.ending("Feb 4, 2027").replace("Your plan is cancelled.", "Your plan is cancelled, and you won't be charged."));
    expect(yourPlan.cancelledNotCharged("Feb 4, 2027").endsWith(KEPT_BOARDS_WORDS)).toBe(true);
  });

  it("it types no day, promises nothing nobody may promise, and takes no board away", () => {
    expect(yourPlan.cancelledNotCharged("")).not.toMatch(/\b20\d\d\b|\$[1-9]/);
    const line = yourPlan.cancelledNotCharged(DAY);
    expect(line).not.toMatch(/guarantee|locked[ -]in|for life|never go(?:es)? up|same price|price lock|forever|never change/i);
    expect(line).not.toMatch(/founder/i);
    expect(line).not.toMatch(/\u2014|\u2013/);
    expect(line).not.toMatch(/delete|remove|lose|hidden/i);
  });

  it("Your plan says it with the last whole day before the plan stops, in the shaper's own time zone", () => {
    expect(cancelledNotChargedLine(ending(FIRST_PAYMENT), ZONE)).toBe(yourPlan.cancelledNotCharged("Feb 4, 2027"));
    expect(cancelledNotChargedLine(ending(FIRST_PAYMENT), "Australia/Sydney")).toBe(yourPlan.cancelledNotCharged("Feb 5, 2027"));
    // Stripe named a sooner moment: nothing is charged either, and the last day is that moment's.
    const sooner = new Date(FIRST_PAYMENT.getTime() - 3 * 24 * 60 * 60 * 1000);
    expect(cancelledNotChargedLine(ending(sooner), ZONE)).toBe(yourPlan.cancelledNotCharged("Feb 1, 2027"));
  });

  it("it is said only when the plan stops no later than its first payment: a later end reads today's sentence, which promises nothing about a charge", () => {
    expect(cancelledNotChargedLine(ending(new Date(FIRST_PAYMENT.getTime() + 1)), ZONE)).toBeNull();
    expect(cancelledNotChargedLine(ending(new Date(FIRST_PAYMENT.getTime() + 30 * 24 * 60 * 60 * 1000)), ZONE)).toBeNull();
    // A cancelled plan that has been charged carries no first payment.
    expect(cancelledNotChargedLine(ending(FIRST_PAYMENT, null), ZONE)).toBeNull();
    expect(cancelledNotChargedLine(ending(null), ZONE)).toBeNull();
    expect(cancelledNotChargedLine({ kind: "ending", day: "soon", firstPaymentAt: FIRST_PAYMENT.toISOString() }, ZONE)).toBeNull();
    expect(cancelledNotChargedLine({ kind: "ending", day: FIRST_PAYMENT.toISOString(), firstPaymentAt: "soon" }, ZONE)).toBeNull();
    for (const kind of ["paid", "card-failed", "stopped", "granted", "none", "free-month", "unreadable", "not-open"] as const) {
      expect(cancelledNotChargedLine({ ...ending(FIRST_PAYMENT), kind }, ZONE), kind).toBeNull();
    }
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
