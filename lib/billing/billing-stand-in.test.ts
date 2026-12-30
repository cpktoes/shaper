import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FREE_MONTH_STRIP_DAYS, foundingDates, launchForFreeMonthEnd } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS, PAID_SLACK_DAYS, earlyStanding, entitlementsFor, paidStanding } from "@/lib/entitlements/reader";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { fakeBilling } from "./__fixtures__/fake-billing";
import { OFFERED_PLANS, agreementWords, agreementWordsVersion } from "./billing-copy";
import {
  BILLING_STAND_IN_CHOICES,
  BILLING_STAND_IN_COOKIE,
  BILLING_STAND_IN_ENV,
  BILLING_STAND_IN_ROUTE,
  BILLING_STAND_IN_TO,
  billingStandInAddress,
  billingStandInCheckout,
  billingStandInChoice,
  billingStandInEnabled,
  billingStandInFacts,
  billingStandInLastHoursEnd,
  billingStandInLastHoursLaunch,
  billingStandInLastHoursNext,
  billingStandInLaunch,
  billingStandInLinks,
  billingStandInPaymentOpen,
  billingStandInPortalAddress,
  billingStandInStanding,
  type BillingStandInChoice,
} from "./billing-stand-in";
import { checkoutOfferFor, startCheckoutFor } from "./checkout";
import { EARLY_COPY } from "./early-copy";
import { cancelledNotChargedLine, firstPaymentLine, moveUpHowLine } from "./early-user-copy";
import { FIRST_PAYMENT_LEAD_MS, freeMonthEndAhead } from "./first-payment";
import { planViewOf } from "./plan-view";
import { PLAN_MARK, PLAN_MARK_CHANGED, PLAN_MARK_WELCOME, RETURN_PATHS } from "./return-path";
import { PRICES } from "./stripe-catalog";

/**
 * The browser suite's stand-in for Stripe (Phase 29, plan 29-11, threat T-29-09).
 *
 * The suite runs signed out with no Stripe key, and it must never send Stripe a request. So a test picks, with one
 * cookie, what Stripe would say about its pretend shaper, and the two billing actions answer from that. A door like
 * that must not exist where money moves, so this file holds three things:
 *
 * 1. The rules themselves: when the stand-in is allowed at all, what each choice stands for, and that the reader's own
 *    rule (`paidStanding`) turns each choice's facts into the plan its name says.
 * 2. That the stand-in's checks on a press are the real ones, in the real order, asked of the real code beside it.
 * 3. The source of the three files that carry it: each reads the build's own word for where it is running, the
 *    actions take the stand-in only for a caller with no session, and nothing a browser loads can reach it.
 */

/**
 * The day the Terms of Service are dated, read from the real Terms page as the server reads it, and the version of the
 * normal words built with it: what the action hands the stand-in for a shaper who is not an early user (Phase 30,
 * D-17). The day is never typed here.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;
const NORMAL_VERSION = agreementWordsVersion(TERMS_DAY)!;
/** The stand-in's checks for a shaper who is not an early user: the version the server stands behind is the normal one. */
const standIn = (press: Omit<Parameters<typeof billingStandInCheckout>[0], "offerVersion">) => billingStandInCheckout({ ...press, offerVersion: NORMAL_VERSION });

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}
const code = (path: string) => stripComments(read(path));

const DAY = 24 * 60 * 60 * 1000;
const CHOICES = Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[];

/** Moments across a day and across a year's end, so no choice depends on what time a test happens to run. */
const MOMENTS = [
  new Date("2026-12-28T00:00:00.000Z"),
  new Date("2026-12-28T12:34:56.000Z"),
  new Date("2026-12-28T23:59:59.999Z"),
  new Date("2026-12-31T23:59:59.999Z"),
  new Date("2027-01-01T00:00:00.000Z"),
  new Date("2027-02-28T08:00:00.000Z"),
];

describe("when the stand-in is allowed at all", () => {
  it.each([
    ["development", "1", true],
    ["test", "1", true],
    [undefined, "1", true],
    ["production", "1", false],
    ["production", undefined, false],
    ["development", undefined, false],
    ["development", "", false],
    ["development", "0", false],
    ["development", "true", false],
    ["development", "yes", false],
    ["development", " 1", false],
    ["development", "1 ", false],
    ["development", "11", false],
  ] as const)("a %s build with the flag %s: %s", (nodeEnv, flag, expected) => {
    expect(billingStandInEnabled({ nodeEnv, flag })).toBe(expected);
  });

  it("a production build is off whatever the flag says", () => {
    for (const flag of ["1", "0", "", "true", undefined]) expect(billingStandInEnabled({ nodeEnv: "production", flag })).toBe(false);
  });

  it("the flag and the cookie go by the names the suite sets", () => {
    expect(BILLING_STAND_IN_ENV).toBe("SHAPER_BILLING_STAND_IN");
    expect(BILLING_STAND_IN_COOKIE).toBe("shaper-billing-stand-in");
    expect(BILLING_STAND_IN_ROUTE).toBe("/test-stripe");
  });
});

describe("the choices", () => {
  it("are the nineteen a test can ask for, and no others", () => {
    // Plan 29-05 added `stopped`, for the Your plan page's view of a plan whose card was never fixed.
    // 29-REVIEW WR-02 added `unfinished`, on purpose: a first payment that was never finished, so the browser suite
    // can show the words a press is answered with. The list was eight.
    // Plan 30-02 added the six early users, on purpose: each also names when its pretend shaper's launch moment was.
    // The list was nine.
    // Plan 30-11 (D-24) added a seventh early user, on purpose: one who bought in the free month and is not yet
    // charged, so the browser suite can show the note and the Your plan line such a plan reads. The list was fifteen.
    // Plan 30-13 (D-24) added three more, on purpose, so that every screen such a purchase leads to can be shown: the
    // top plan bought in the free month, the lower one cancelled before its first payment, and an early user in the
    // free month's last two hours, whose purchase is paid for that day. The list was sixteen.
    expect(CHOICES).toEqual([
      "none",
      "good-month",
      "good-year",
      "epic-month",
      "cancelling",
      "card-failed",
      "stopped",
      "unfinished",
      "no-key",
      "early-free",
      "early-last-week",
      "early-after-free",
      "early-after-60",
      "early-good-month",
      "early-good-late",
      "early-waiting-good",
      "early-paid-epic",
      "early-waiting-cancelled",
      "early-last-hours",
    ]);
  });

  it("a cookie names a choice only by exactly its name", () => {
    for (const choice of CHOICES) expect(billingStandInChoice(choice)).toBe(choice);
    for (const raw of [undefined, "", "paid", "good-month".toUpperCase(), "good-month ", "good_month", "epic-year", "constructor", "__proto__", "toString", "hasOwnProperty"]) {
      expect(billingStandInChoice(raw), String(raw)).toBeNull();
    }
  });

  it("only no-key says payment is not open", () => {
    for (const choice of CHOICES) expect(billingStandInPaymentOpen(choice), choice).toBe(choice !== "no-key");
  });
});

describe("each choice is a set of paid facts, and the reader's own rule turns it into the plan its name says", () => {
  /** What the reader makes of a choice's facts: asked of `paidStanding` here, not of the stand-in's own helper. */
  const readerSays = (choice: BillingStandInChoice, now: Date) => paidStanding({ grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now) }, now);

  it.each(MOMENTS)("at %s", (now) => {
    expect(readerSays("none", now)).toBeNull();
    expect(readerSays("no-key", now)).toBeNull();
    expect(readerSays("stopped", now)).toBeNull();
    expect(readerSays("unfinished", now)).toBeNull();

    expect(readerSays("good-month", now)?.tier).toBe("low");
    expect(readerSays("good-year", now)?.tier).toBe("low");
    expect(readerSays("epic-month", now)?.tier).toBe("high");
    expect(readerSays("cancelling", now)?.tier).toBe("low");
    expect(readerSays("card-failed", now)?.tier).toBe("low");

    // Phase 30: four early users with no plan at Stripe, and three with the lower plan by the month in force: two who
    // pay for it, and one who bought it in the free month and is not yet charged (plan 30-11).
    for (const choice of ["early-free", "early-last-week", "early-after-free", "early-after-60", "early-last-hours"] as const) expect(readerSays(choice, now), choice).toBeNull();
    // Plan 30-13: the top plan by the year bought in the free month, and the lower one cancelled before its first payment.
    expect(readerSays("early-paid-epic", now)).toMatchObject({ tier: "high", fixBy: null });
    expect(billingStandInFacts("early-paid-epic", now)).toMatchObject({ paidInterval: "year", paidStatus: "active", paidCancelAt: null });
    expect(readerSays("early-waiting-cancelled", now)).toMatchObject({ tier: "low", fixBy: null });
    expect(billingStandInFacts("early-waiting-cancelled", now)).toMatchObject({ paidInterval: "month", paidStatus: "active" });
    for (const choice of ["early-good-month", "early-good-late", "early-waiting-good"] as const) {
      expect(readerSays(choice, now), choice).toMatchObject({ tier: "low", fixBy: null });
      expect(billingStandInFacts(choice, now).paidCancelAt, choice).toBeNull();
      expect(billingStandInFacts(choice, now), choice).toMatchObject({ paidInterval: "month", paidStatus: "active" });
    }
  });

  it.each(MOMENTS)("the three plans that renew are paid up, by the month or the year their name says, with no end and no failed card (at %s)", (now) => {
    for (const [choice, interval] of [
      ["good-month", "month"],
      ["good-year", "year"],
      ["epic-month", "month"],
    ] as const) {
      const facts = billingStandInFacts(choice, now);
      expect(facts.paidInterval, choice).toBe(interval);
      expect(facts.paidStatus, choice).toBe("active");
      expect(facts.paidCancelAt, choice).toBeNull();
      expect(facts.pastDueSince, choice).toBeNull();
      const standing = readerSays(choice, now)!;
      expect(standing.fixBy, choice).toBeNull();
      // Paid to the end of its period, plus the reader's own few days of room.
      expect(standing.until.getTime(), choice).toBe(facts.paidPeriodEnd!.getTime() + PAID_SLACK_DAYS * DAY);
      expect(facts.paidPeriodEnd!.getTime(), choice).toBeGreaterThan(now.getTime() + 7 * DAY);
    }
    // A year's plan runs longer than a month's.
    expect(billingStandInFacts("good-year", now).paidPeriodEnd!.getTime()).toBeGreaterThan(billingStandInFacts("good-month", now).paidPeriodEnd!.getTime());
  });

  it.each(MOMENTS)("cancelling is a plan still in force that stops on a day to come, with no extra days (at %s)", (now) => {
    const facts = billingStandInFacts("cancelling", now);
    expect(facts.paidStatus).toBe("active");
    expect(facts.paidCancelAt).not.toBeNull();
    const standing = readerSays("cancelling", now)!;
    expect(standing.until.getTime()).toBe(facts.paidCancelAt!.getTime());
    expect(standing.fixBy).toBeNull();
    expect(standing.until.getTime()).toBeGreaterThan(now.getTime() + 2 * DAY);
  });

  it.each(MOMENTS)("card-failed is a plan kept for now, with the day by which the card must be fixed still to come (at %s)", (now) => {
    const facts = billingStandInFacts("card-failed", now);
    expect(facts.paidStatus).toBe("past_due");
    expect(facts.pastDueSince).not.toBeNull();
    expect(facts.pastDueSince!.getTime()).toBeLessThan(now.getTime());
    const standing = readerSays("card-failed", now)!;
    expect(standing.fixBy).not.toBeNull();
    expect(standing.fixBy!.getTime()).toBe(facts.pastDueSince!.getTime() + CARD_GRACE_DAYS * DAY);
    expect(standing.until.getTime()).toBe(standing.fixBy!.getTime());
    expect(standing.fixBy!.getTime()).toBeGreaterThan(now.getTime() + 2 * DAY);
  });

  it.each(MOMENTS)("stopped is a plan whose card failed more than the fourteen days ago, that Stripe has not yet cancelled: nothing is in force (at %s)", (now) => {
    const facts = billingStandInFacts("stopped", now);
    expect(facts.paidTier).toBe("low");
    expect(facts.paidInterval).toBe("month");
    expect(facts.paidStatus).toBe("past_due");
    expect(facts.paidCancelAt).toBeNull();
    expect(facts.pastDueSince!.getTime() + CARD_GRACE_DAYS * DAY).toBeLessThan(now.getTime() - DAY);
    expect(readerSays("stopped", now)).toBeNull();
  });

  it.each(MOMENTS)("each choice is the Your plan view its name says (at %s)", (now) => {
    const viewOf = (choice: BillingStandInChoice) => planViewOf(billingStandInFacts(choice, now), null, now).kind;
    expect(viewOf("none")).toBe("none");
    expect(viewOf("good-month")).toBe("paid");
    expect(viewOf("good-year")).toBe("paid");
    expect(viewOf("epic-month")).toBe("paid");
    expect(viewOf("cancelling")).toBe("ending");
    expect(viewOf("card-failed")).toBe("card-failed");
    expect(viewOf("stopped")).toBe("stopped");
  });

  it.each(MOMENTS)("unfinished is Stripe's incomplete with no tier ever paid for: Your plan goes on showing the free plan, with nothing ended (at %s)", (now) => {
    expect(billingStandInFacts("unfinished", now)).toEqual({ paidTier: null, paidInterval: null, paidStatus: "incomplete", paidPeriodEnd: null, paidCancelAt: null, pastDueSince: null });
    expect(planViewOf(billingStandInFacts("unfinished", now), null, now)).toMatchObject({ kind: "none", tier: "free", ended: false });
  });

  it("none and no-key carry no paid fact at all", () => {
    for (const choice of ["none", "no-key"] as const) {
      expect(billingStandInFacts(choice, MOMENTS[1])).toEqual({
        paidTier: null,
        paidInterval: null,
        paidStatus: null,
        paidPeriodEnd: null,
        paidCancelAt: null,
        pastDueSince: null,
      });
    }
  });

  it("a choice's facts are the same all day, so a day read off one page is the day read off the next", () => {
    for (const choice of CHOICES) {
      expect(billingStandInFacts(choice, MOMENTS[0]), choice).toEqual(billingStandInFacts(choice, MOMENTS[2]));
    }
    // And they move on with the calendar, so a plan never runs out however long the suite is kept.
    expect(billingStandInFacts("good-month", MOMENTS[0]).paidPeriodEnd!.getTime()).toBeLessThan(billingStandInFacts("good-month", MOMENTS[5]).paidPeriodEnd!.getTime());
  });

  it("the stand-in's own answer is the reader's, for every choice at every moment", () => {
    for (const now of MOMENTS) for (const choice of CHOICES) expect(billingStandInStanding(choice, now), `${choice} at ${now.toISOString()}`).toEqual(readerSays(choice, now));
  });
});

describe("the ten early users: when each one's launch moment was (Phase 30, plans 30-02, 30-11 and 30-13)", () => {
  const EARLY = CHOICES.filter((choice) => choice.startsWith("early-"));
  /** Where the reader's own rule puts a choice's pretend shaper, with no grant: asked here, not of any helper. */
  const stands = (choice: BillingStandInChoice, now: Date) =>
    earlyStanding({ grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now), foundingLaunchAt: billingStandInLaunch(choice, now) }, now);
  /** Every day of two years, at an odd time of day. */
  const EVERY_DAY = Array.from({ length: 731 }, (_, day) => new Date(Date.UTC(2026, 11, 1 + day, 7, 13, 5)));

  it("there are ten, and every older choice has no launch moment: it is not an early user", () => {
    expect(EARLY).toHaveLength(10);
    for (const now of MOMENTS) {
      for (const choice of CHOICES.filter((one) => !EARLY.includes(one))) {
        expect(billingStandInLaunch(choice, now), choice).toBeNull();
        expect(stands(choice, now), choice).toBeNull();
      }
    }
  });

  it.each([
    ["early-free", 10],
    // Ten until plan 30-11: a plan paid up to a day inside the free month now reads as one not yet charged (D-24),
    // and this choice is a plan that has been paid for.
    ["early-good-month", 40],
    ["early-after-free", 40],
    ["early-after-60", 70],
    ["early-good-late", 70],
  ] as const)("%s launched %i days before the start of today", (choice, days) => {
    for (const now of MOMENTS) {
      const today = Math.floor(now.getTime() / DAY) * DAY;
      expect(billingStandInLaunch(choice, now)?.getTime(), now.toISOString()).toBe(today - days * DAY);
    }
  });

  it("a launch moment is the same all day, so a day read off one page is the day read off the next", () => {
    // All but the one whose free month must end within two hours: that one is the same all hour, below.
    for (const choice of EARLY.filter((one) => one !== "early-last-hours")) {
      expect(billingStandInLaunch(choice, MOMENTS[0]), choice).toEqual(billingStandInLaunch(choice, MOMENTS[2]));
      expect(billingStandInLaunch(choice, MOMENTS[0])!.getTime() % DAY, choice).toBe(0);
    }
  });

  it("early-free is on the free month with most of it left, and can start at half price", () => {
    for (const now of EVERY_DAY) {
      const standing = stands("early-free", now)!;
      expect(standing.freeUntil!.getTime() - now.getTime(), now.toISOString()).toBeGreaterThan(FREE_MONTH_STRIP_DAYS * DAY);
      expect(standing.halfPriceUntil, now.toISOString()).not.toBeNull();
    }
  });

  it("early-last-week is on the free month, inside its last week, with three days left wherever a month can end then", () => {
    let exact = 0;
    for (const now of EVERY_DAY) {
      const today = Math.floor(now.getTime() / DAY) * DAY;
      const standing = stands("early-last-week", now)!;
      const left = (standing.freeUntil!.getTime() - today) / DAY;
      expect(left, now.toISOString()).toBeGreaterThanOrEqual(3);
      expect(left, now.toISOString()).toBeLessThan(FREE_MONTH_STRIP_DAYS);
      expect(standing.halfPriceUntil, now.toISOString()).not.toBeNull();
      // And it is the free month the one rule for dates gives that launch moment, not one worked out here.
      expect(standing.freeUntil).toEqual(foundingDates(billingStandInLaunch("early-last-week", now))!.freeUntil);
      if (left === 3) exact += 1;
    }
    // Three days exactly on all but the seven days a year no free month can end on (Mar 29 to 31, and the 31st that
    // follows a month of thirty days): fourteen or so in these two years.
    expect(EVERY_DAY.length - exact).toBeLessThanOrEqual(15);
    expect(EVERY_DAY.length - exact).toBeGreaterThan(0);
  });

  it("early-after-free is past the free month and can still start at half price", () => {
    for (const now of EVERY_DAY) {
      const standing = stands("early-after-free", now)!;
      expect(standing.freeUntil, now.toISOString()).toBeNull();
      expect(standing.halfPriceUntil, now.toISOString()).not.toBeNull();
      expect(standing.halfPriceEndedAt, now.toISOString()).toBeNull();
    }
  });

  it("early-after-60 is past both: no free month, no half price, and the day half price ended is still known", () => {
    for (const now of EVERY_DAY) {
      const standing = stands("early-after-60", now)!;
      expect(standing).toMatchObject({ freeUntil: null, halfPriceUntil: null });
      expect(standing.halfPriceEndedAt!.getTime(), now.toISOString()).toBeLessThan(now.getTime());
    }
  });

  it("the two who pay are on their paid plan, never on the free month: one inside the 60 days, one after", () => {
    for (const now of EVERY_DAY) {
      expect(stands("early-good-month", now), now.toISOString()).toMatchObject({ freeUntil: null, halfPriceEndedAt: null });
      expect(stands("early-good-month", now)!.halfPriceUntil, now.toISOString()).not.toBeNull();
      expect(stands("early-good-late", now), now.toISOString()).toMatchObject({ freeUntil: null, halfPriceUntil: null });
    }
  });

  it("the two who pay have no first payment ahead, on any day: each has been charged (D-24)", () => {
    for (const now of EVERY_DAY) {
      for (const choice of ["early-good-month", "early-good-late"] as const) {
        expect(stands(choice, now)!.firstPaymentAt, `${choice} ${now.toISOString()}`).toBeNull();
        expect(stands(choice, now)!.freeMonthEnds, `${choice} ${now.toISOString()}`).toBeNull();
      }
    }
  });

  it("early-waiting-good bought in the free month and is not yet charged: its first payment is the moment the free month ends, three days off or a little more", () => {
    for (const now of EVERY_DAY) {
      const today = Math.floor(now.getTime() / DAY) * DAY;
      const launch = billingStandInLaunch("early-waiting-good", now);
      // The same launch moment as the early user in the free month's last week.
      expect(launch, now.toISOString()).toEqual(billingStandInLaunch("early-last-week", now));
      const ends = foundingDates(launch)!.freeUntil;
      const facts = billingStandInFacts("early-waiting-good", now);
      expect(facts, now.toISOString()).toMatchObject({ paidTier: "low", paidInterval: "month", paidStatus: "active", paidCancelAt: null, pastDueSince: null });
      expect(facts.paidPeriodEnd, now.toISOString()).toEqual(ends);

      const standing = stands("early-waiting-good", now)!;
      // On a plan of their own, so not "on the free month"; the month is still open by the calendar, and the first
      // payment is its end, by the reader's rule.
      expect(standing.freeUntil, now.toISOString()).toBeNull();
      expect(standing.freeMonthEnds, now.toISOString()).toEqual(ends);
      expect(standing.firstPaymentAt, now.toISOString()).toEqual(ends);
      expect(standing.halfPriceUntil, now.toISOString()).not.toBeNull();
      const left = (ends.getTime() - today) / DAY;
      expect(left, now.toISOString()).toBeGreaterThanOrEqual(3);
      expect(left, now.toISOString()).toBeLessThan(FREE_MONTH_STRIP_DAYS);
      // The plan is in force today by the reader's rule for a paid plan, which reads neither of the two new facts.
      expect(paidStanding({ grantTier: null, grantEndsAt: null, ...facts }, now), now.toISOString()).toMatchObject({ tier: "low", fixBy: null });
    }
  });

  /** What a choice's pretend record opens at a moment, with no grant: asked of the reader's own rule for an account. */
  const opens = (choice: BillingStandInChoice, now: Date) =>
    entitlementsFor({
      record: { grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now), foundingLaunchAt: billingStandInLaunch(choice, now) },
      mode: "on",
      signedIn: true,
      view: null,
      now,
    }).tier;
  /** Your plan's view of a choice's pretend record at a moment, by the page's own rule. */
  const viewOf = (choice: BillingStandInChoice, now: Date) => planViewOf(billingStandInFacts(choice, now), null, now, stands(choice, now));

  it("early-waiting-good opens the lower plan, and Your plan says when its first payment is and offers the top plan in its place", () => {
    for (const now of EVERY_DAY) {
      const ends = foundingDates(billingStandInLaunch("early-waiting-good", now))!.freeUntil;
      expect(opens("early-waiting-good", now), now.toISOString()).toBe("low");
      const view = viewOf("early-waiting-good", now);
      expect(view, now.toISOString()).toMatchObject({ kind: "paid", tier: "low", interval: "month", canMoveUp: true, firstPaymentAt: ends.toISOString() });
      expect(firstPaymentLine(view, "UTC"), now.toISOString()).not.toBeNull();
      expect(moveUpHowLine(view, "UTC"), now.toISOString()).not.toBeNull();
    }
  });

  it("early-paid-epic bought the top plan by the year in the free month and paid for it that day: it is open, its year counts from today, and no first payment is ahead (plan 32-10, 32-CONTEXT D-14)", () => {
    for (const now of EVERY_DAY) {
      const launch = billingStandInLaunch("early-paid-epic", now);
      // The same launch moment as the early user in the free month's last week: the start of a day.
      expect(launch, now.toISOString()).toEqual(billingStandInLaunch("early-last-week", now));
      const ends = foundingDates(launch)!.freeUntil;
      const facts = billingStandInFacts("early-paid-epic", now);
      const paidTo = new Date(Math.floor(now.getTime() / DAY) * DAY + 365 * DAY);
      expect(facts, now.toISOString()).toEqual({ paidTier: "high", paidInterval: "year", paidStatus: "active", paidPeriodEnd: paidTo, paidCancelAt: null, pastDueSince: null, paidAmountCents: TIER_PRICE_CENTS.high.year / 2 });
      expect(paidTo.getTime(), now.toISOString()).toBeGreaterThan(ends.getTime());

      // What the account opens: the top plan, today, by the reader's rule for a paid plan.
      expect(opens("early-paid-epic", now), now.toISOString()).toBe("high");
      // Where the early user stands: on a plan of their own, the month still open, and no first payment ahead.
      const standing = stands("early-paid-epic", now)!;
      expect(standing.freeUntil, now.toISOString()).toBeNull();
      expect(standing, now.toISOString()).toMatchObject({ freeMonthEnds: ends, firstPaymentAt: null });
      expect(standing.firstPaymentTier ?? null, now.toISOString()).toBeNull();
      expect(standing.halfPriceUntil, now.toISOString()).not.toBeNull();
      // Your plan: the top plan by the year, renewing a year on like any paid plan, and nothing above it to move to.
      const view = viewOf("early-paid-epic", now);
      expect(view, now.toISOString()).toMatchObject({ kind: "paid", tier: "high", interval: "year", canMoveUp: false, firstPaymentAt: null, day: paidTo.toISOString() });
      expect(firstPaymentLine(view, "UTC"), now.toISOString()).toBeNull();
      expect(moveUpHowLine(view, "UTC"), now.toISOString()).toBeNull();
    }
  });

  it("early-waiting-cancelled bought the lower plan in the free month and cancelled before its first payment: it stops at that moment, and nothing is charged", () => {
    for (const now of EVERY_DAY) {
      const launch = billingStandInLaunch("early-waiting-cancelled", now);
      expect(launch, now.toISOString()).toEqual(billingStandInLaunch("early-last-week", now));
      const ends = foundingDates(launch)!.freeUntil;
      const facts = billingStandInFacts("early-waiting-cancelled", now);
      // Stripe's word is still `active`, with a cancel time: the moment the first payment would have been taken.
      expect(facts, now.toISOString()).toEqual({ paidTier: "low", paidInterval: "month", paidStatus: "active", paidPeriodEnd: ends, paidCancelAt: ends, pastDueSince: null, paidAmountCents: TIER_PRICE_CENTS.low.month / 2 });

      // What the account opens: the lower plan, until that moment and not a day longer.
      expect(opens("early-waiting-cancelled", now), now.toISOString()).toBe("low");
      expect(paidStanding({ grantTier: null, grantEndsAt: null, ...facts }, now), now.toISOString()).toEqual({ tier: "low", until: ends, fixBy: null });
      // Where the early user stands: the payment's moment is still named, cancelled or not.
      const standing = stands("early-waiting-cancelled", now)!;
      expect(standing.freeUntil, now.toISOString()).toBeNull();
      expect(standing, now.toISOString()).toMatchObject({ freeMonthEnds: ends, firstPaymentAt: ends, firstPaymentTier: "low" });
      // Your plan: a plan that is ending, on the day it stops, and told it won't be charged since it stops no later than that payment.
      const view = viewOf("early-waiting-cancelled", now);
      expect(view, now.toISOString()).toMatchObject({ kind: "ending", tier: "low", day: ends.toISOString(), firstPaymentAt: ends.toISOString(), canMoveUp: false });
      expect(cancelledNotChargedLine(view, "UTC"), now.toISOString()).not.toBeNull();
      expect(firstPaymentLine(view, "UTC"), now.toISOString()).toBeNull();
    }
  });

  describe("early-last-hours: no plan, and under two hours of the free month left (plan 30-13)", () => {
    const HOUR = 60 * 60 * 1000;
    const MINUTE = 60 * 1000;
    /** Every hour of 2027, at its first instant, at an odd time inside it, and at its last instant. */
    const HOURS_OF_2027 = Array.from({ length: 365 * 24 }, (_, hour) => Date.UTC(2027, 0, 1) + hour * HOUR);
    const INSIDE = [0, 17 * MINUTE + 3_000, HOUR - 1];
    /** The day of the year an instant falls on by the world clock, as `03-29`. */
    const dayOf = (moment: Date) => moment.toISOString().slice(5, 10);
    /** The seven days of a year on which no free month ends: no launch moment gives them. */
    const NO_SUCH_END = ["03-29", "03-30", "03-31", "05-31", "07-31", "10-31", "12-31"];

    it("its free month's end is 59 minutes past the next whole hour: between 59 and 119 minutes ahead, the same all hour, and never the two hours at which a first payment is set later", () => {
      for (const hour of HOURS_OF_2027.filter((_, at) => at % 97 === 0)) {
        const ends = INSIDE.map((into) => billingStandInLastHoursEnd(new Date(hour + into)));
        for (const end of ends) expect(end.getTime()).toBe(hour + HOUR + 59 * MINUTE);
        for (const into of INSIDE) {
          const left = ends[0].getTime() - (hour + into);
          expect(left).toBeGreaterThanOrEqual(59 * MINUTE);
          expect(left).toBeLessThanOrEqual(119 * MINUTE);
          expect(left).toBeLessThan(FIRST_PAYMENT_LEAD_MS);
        }
      }
    });

    it("at every hour of 2027 for which a launch moment exists, the pretend shaper is in the free month's last two hours with no plan, and a plan bought then is paid for then", () => {
      let played = 0;
      const fellBack = new Set<string>();
      for (const hour of HOURS_OF_2027) {
        for (const into of INSIDE) {
          const now = new Date(hour + into);
          const at = now.toISOString();
          const end = billingStandInLastHoursEnd(now);
          const launch = billingStandInLaunch("early-last-hours", now)!;
          // No plan at Stripe, at any hour.
          expect(billingStandInFacts("early-last-hours", now), at).toEqual(billingStandInFacts("none", now));

          if (launchForFreeMonthEnd(end) === null) {
            // No launch moment's free month ends then: the stand-in says so, and falls back to the last-week choice's.
            fellBack.add(dayOf(end));
            expect(billingStandInLastHoursLaunch(now), at).toBeNull();
            expect(launch, at).toEqual(billingStandInLaunch("early-last-week", now));
            continue;
          }
          played += 1;
          // The launch moment is the month rule run backwards from that end, and running it forwards gives the end back.
          expect(launch, at).toEqual(launchForFreeMonthEnd(end));
          expect(billingStandInLastHoursLaunch(now), at).toEqual(launch);
          expect(foundingDates(launch)!.freeUntil, at).toEqual(end);
          expect(launch, at).not.toEqual(billingStandInLaunch("early-last-week", now));

          // Where the early user stands: on the free month, which ends at that moment, with nothing bought in it.
          const standing = stands("early-last-hours", now)!;
          expect(standing.freeUntil, at).toEqual(end);
          expect(standing.freeMonthEnds, at).toEqual(end);
          expect(standing.firstPaymentAt ?? null, at).toBeNull();
          expect(standing.halfPriceUntil, at).not.toBeNull();
          // Under two hours: by the one rule for it, a plan bought now is not first paid for later.
          expect(freeMonthEndAhead(standing.freeMonthEnds, now.getTime()), at).toBeNull();
          // What the account opens: the plan the free month gives.
          if (into === INSIDE[1]) expect(opens("early-last-hours", now), at).toBe("low");
        }
      }
      // Exactly the seven days, and every hour of every other day was played.
      expect([...fellBack].sort()).toEqual(NO_SUCH_END);
      expect(played).toBe((365 - NO_SUCH_END.length) * 24 * INSIDE.length);
      // A year of hours, three instants each: a few seconds alone, and more beside other work on the same machine.
    }, 60_000);

    it("the window it is shown says the plan is paid for today, for both plans, and Your plan is the free month's", () => {
      const now = new Date("2027-02-01T18:20:00.000Z");
      const standing = stands("early-last-hours", now)!;
      for (const plan of OFFERED_PLANS) {
        const offer = checkoutOfferFor(plan, standing, TERMS_DAY, { now, timeZone: "America/Los_Angeles" })!;
        expect(offer.words.lines, plan.lookupKey).toContain(EARLY_COPY.chargedToday);
        expect(offer.words.tick, plan.lookupKey).toBe(agreementWords(plan.lookupKey, TERMS_DAY)!.tick);
      }
      expect(viewOf("early-last-hours", now)).toMatchObject({ kind: "free-month", tier: "low", freeUntil: billingStandInLastHoursEnd(now).toISOString() });
    });

    it("the next hour it can be played in is this one wherever a launch moment exists, and the first after the days when none does", () => {
      for (const hour of HOURS_OF_2027) {
        const now = new Date(hour + INSIDE[1]);
        const next = billingStandInLastHoursNext(now);
        expect(next.getTime() % HOUR, now.toISOString()).toBe(0);
        expect(next.getTime(), now.toISOString()).toBeGreaterThanOrEqual(hour);
        expect(billingStandInLastHoursLaunch(next), now.toISOString()).not.toBeNull();
        if (billingStandInLastHoursLaunch(now) !== null) expect(next.getTime(), now.toISOString()).toBe(hour);
        // Never further off than the longest run of such days, Mar 29 to 31, and an hour.
        expect(next.getTime() - hour, now.toISOString()).toBeLessThanOrEqual(73 * HOUR);
      }
      // The end is 59 minutes past the next hour, so the days with no launch are entered an hour before midnight and
      // left an hour before the next: on the last day of 2026 that is from 23:00 on Dec 30 until 23:00 on Dec 31.
      expect(billingStandInLastHoursNext(new Date("2026-12-30T22:59:59.999Z"))).toEqual(new Date("2026-12-30T22:00:00.000Z"));
      expect(billingStandInLastHoursNext(new Date("2026-12-30T23:00:00.000Z"))).toEqual(new Date("2026-12-31T23:00:00.000Z"));
      expect(billingStandInLastHoursNext(new Date("2026-12-31T22:59:59.999Z"))).toEqual(new Date("2026-12-31T23:00:00.000Z"));
    });
  });

  it("the stand-in's file still knows no price: it imports no price list and types no founders' key", () => {
    const source = readFileSync(join(REPO_ROOT, "lib/billing/billing-stand-in.ts"), "utf8");
    expect(source).not.toMatch(/stripe-catalog|founders-guard|early-copy/);
    expect(source).not.toMatch(/founders_/);
  });
});

describe("a press under the stand-in by an early user is checked as a real one is (Phase 30)", () => {
  /** Where the pretend shaper is: the day of a first payment that waits is written for it, on both roads (D-24). */
  const ZONE = "America/Los_Angeles";
  const ASKED = { clerkUserId: "user_test_early", origin: "http://localhost:3292", returnPath: "/", termsDay: TERMS_DAY, timeZone: ZONE } as const;
  const NOW = new Date("2027-01-10T12:00:00.000Z");
  /** The pretend shaper's standing, with no grant, and the offer the real road's own rule makes them for a plan. */
  const standingOf = (choice: BillingStandInChoice) =>
    earlyStanding({ grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, NOW), foundingLaunchAt: billingStandInLaunch(choice, NOW) }, NOW);

  it("inside the 60 days the early words' version goes on, and the normal words' version is sent back, on both roads", async () => {
    for (const choice of ["early-free", "early-last-week", "early-after-free"] as const) {
      for (const plan of OFFERED_PLANS) {
        const early = standingOf(choice);
        // The offer as the action makes it: at the moment of the press, for the browser's zone. In the free month the
        // words name the day of the first payment; after it there is none to name.
        const offer = checkoutOfferFor(plan, early, TERMS_DAY, { now: NOW, timeZone: ZONE })!;
        expect(offer.version, `${choice} ${plan.lookupKey}`).not.toBe(NORMAL_VERSION);
        // Only the lower plan's first payment waits for the free month's end; the top plan is paid for that day.
        expect(offer.firstPaymentAt, `${choice} ${plan.lookupKey}`).toEqual(choice === "early-after-free" || plan.tier === "high" ? null : early!.freeMonthEnds);

        const yes = { lookupKey: plan.lookupKey, agreed: true, wordsVersion: offer.version };
        expect(billingStandInCheckout({ ...yes, choice, offerVersion: offer.version })).toBe("go");
        expect((await startCheckoutFor(fakeBilling().deps, { ...ASKED, ...yes, early })).kind).toBe("go");

        const stale = { ...yes, wordsVersion: NORMAL_VERSION };
        expect(billingStandInCheckout({ ...stale, choice, offerVersion: offer.version })).toBe("words-changed");
        expect((await startCheckoutFor(fakeBilling().deps, { ...ASKED, ...stale, early })).kind).toBe("words-changed");
      }
    }
  });

  it("past the 60 days the normal words go on and an early version is sent back, on both roads", async () => {
    const inside = standingOf("early-free");
    for (const plan of OFFERED_PLANS) {
      const early = standingOf("early-after-60");
      const offer = checkoutOfferFor(plan, early, TERMS_DAY)!;
      expect(offer.version).toBe(NORMAL_VERSION);
      expect(offer.lookupKey).toBe(plan.lookupKey);

      const yes = { lookupKey: plan.lookupKey, agreed: true, wordsVersion: NORMAL_VERSION };
      expect(billingStandInCheckout({ ...yes, choice: "early-after-60", offerVersion: offer.version })).toBe("go");
      expect((await startCheckoutFor(fakeBilling().deps, { ...ASKED, ...yes, early })).kind).toBe("go");

      const earlyVersion = checkoutOfferFor(plan, inside, TERMS_DAY)!.version;
      const late = { ...yes, wordsVersion: earlyVersion };
      expect(billingStandInCheckout({ ...late, choice: "early-after-60", offerVersion: offer.version })).toBe("words-changed");
      expect((await startCheckoutFor(fakeBilling().deps, { ...ASKED, ...late, early })).kind).toBe("words-changed");
    }
  });

  it("the plan and the tick are still said first, whatever version is expected", () => {
    const offerVersion = checkoutOfferFor(OFFERED_PLANS[0], standingOf("early-free"), TERMS_DAY)!.version;
    expect(billingStandInCheckout({ lookupKey: "nothing", agreed: true, wordsVersion: offerVersion, choice: "early-free", offerVersion })).toBe("unknown-plan");
    expect(billingStandInCheckout({ lookupKey: PRICES.find((price) => price.set === "founders")!.lookupKey, agreed: true, wordsVersion: offerVersion, choice: "early-free", offerVersion })).toBe(
      "unknown-plan",
    );
    expect(billingStandInCheckout({ lookupKey: OFFERED_PLANS[0].lookupKey, agreed: false, wordsVersion: offerVersion, choice: "early-free", offerVersion })).toBe("not-agreed");
  });
});

describe("a press under the stand-in is checked as a real press is", () => {
  const ASKED = { clerkUserId: "user_test_shaper", origin: "http://localhost:3292", returnPath: "/", termsDay: TERMS_DAY } as const;
  const good = { lookupKey: "low_month", agreed: true, wordsVersion: NORMAL_VERSION };

  it("each of the four plans on offer, ticked, under this build's words, goes on", async () => {
    for (const plan of OFFERED_PLANS) {
      const press = { ...good, lookupKey: plan.lookupKey };
      expect(standIn(press), plan.lookupKey).toBe("go");
      expect((await startCheckoutFor(fakeBilling().deps, { ...ASKED, ...press })).kind, plan.lookupKey).toBe("go");
    }
  });

  it.each([
    ["a founders' price", { ...good, lookupKey: PRICES.find((price) => price.set === "founders")!.lookupKey }],
    ["a price's own id", { ...good, lookupKey: "price_fake_low_month" }],
    ["no plan", { ...good, lookupKey: undefined }],
    ["a plan that is not text", { ...good, lookupKey: { lookupKey: "low_month" } }],
    ["no tick", { ...good, agreed: false }],
    ["a tick that is only truthy", { ...good, agreed: "true" }],
    ["a tick of one", { ...good, agreed: 1 }],
    ["older words", { ...good, wordsVersion: "0000000000000000" }],
    ["no words", { ...good, wordsVersion: undefined }],
    ["an unknown plan with no tick: the plan is said first", { ...good, lookupKey: "nothing", agreed: false }],
    ["no tick under older words: the tick is said first", { ...good, agreed: false, wordsVersion: "old" }],
  ])("%s is refused, with the real code's own answer", async (_name, press) => {
    const fake = fakeBilling();
    const real = await startCheckoutFor(fake.deps, { ...ASKED, ...press });
    expect(real.kind).not.toBe("go");
    expect(standIn(press)).toBe(real.kind);
    // The real code refused before it asked Stripe for anything, so there is nothing more for a stand-in to copy.
    expect(fake.calls).toEqual([]);
  });

  it("with no version the server stands behind there is nothing to agree to: no press goes on, whatever version it carries (Phase 30, D-17)", () => {
    for (const offerVersion of [null, undefined, 7 as unknown as string]) {
      for (const wordsVersion of [NORMAL_VERSION, undefined, null, "", "old"]) {
        expect(billingStandInCheckout({ ...good, wordsVersion, offerVersion })).toBe("words-changed");
        expect(billingStandInCheckout({ ...good, wordsVersion, offerVersion, choice: "unfinished" })).toBe("words-changed");
      }
      // The plan and the tick are still said first.
      expect(billingStandInCheckout({ ...good, lookupKey: "nothing", offerVersion })).toBe("unknown-plan");
      expect(billingStandInCheckout({ ...good, agreed: false, offerVersion })).toBe("not-agreed");
    }
  });

  it("a version built with another day's Terms is older words, on both roads (Phase 30, D-17)", async () => {
    const yesterday = agreementWordsVersion("March 2, 2027");
    expect(yesterday).not.toBe(NORMAL_VERSION);
    const press = { ...good, wordsVersion: yesterday };
    expect(standIn(press)).toBe("words-changed");
    expect((await startCheckoutFor(fakeBilling().deps, { ...ASKED, ...press })).kind).toBe("words-changed");
  });
});

describe("a press while the last payment was never finished (29-REVIEW WR-02)", () => {
  const ASKED = { clerkUserId: "user_test_shaper", origin: "http://localhost:3292", returnPath: "/", termsDay: TERMS_DAY } as const;
  const good = { lookupKey: "low_month", agreed: true, wordsVersion: NORMAL_VERSION };

  it("the unfinished choice answers a good press as the real code answers one whose only plan Stripe has not closed", async () => {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(ASKED.clerkUserId);
    fake.store.addRow(ASKED.clerkUserId, { stripeCustomerId: customerId });
    fake.stripe.addSubscription(customerId, { status: "incomplete", latest_invoice: { status: "open", created: 0 } });
    const real = await startCheckoutFor(fake.deps, { ...ASKED, ...good });
    expect(real.kind).toBe("unfinished");
    expect(standIn({ ...good, choice: "unfinished" })).toBe(real.kind);
  });

  it("the plan, the tick and the words are still said first, in the real order", () => {
    expect(standIn({ ...good, lookupKey: "nothing", choice: "unfinished" })).toBe("unknown-plan");
    expect(standIn({ ...good, agreed: false, choice: "unfinished" })).toBe("not-agreed");
    expect(standIn({ ...good, wordsVersion: "old", choice: "unfinished" })).toBe("words-changed");
  });

  it("every other choice that can press goes on as it always did", () => {
    for (const choice of CHOICES.filter((one) => one !== "unfinished")) expect(standIn({ ...good, choice }), choice).toBe("go");
  });
});

describe("where the stand-in sends the browser, and where its page sends it back", () => {
  it("the address is the stand-in's own page on the same site, carrying one of the app's own pages and nothing else", () => {
    for (const path of RETURN_PATHS) {
      const address = new URL(billingStandInAddress("http://localhost:3292", path));
      expect(address.origin).toBe("http://localhost:3292");
      expect(address.pathname).toBe(BILLING_STAND_IN_ROUTE);
      expect([...address.searchParams.keys()]).toEqual([BILLING_STAND_IN_TO]);
      expect(address.searchParams.get(BILLING_STAND_IN_TO)).toBe(path);
      expect(address.hash).toBe("");
    }
  });

  it("paid goes back to the page with the mark that makes it ask the server, and back goes to the page alone", () => {
    for (const path of RETURN_PATHS) {
      expect(billingStandInLinks(path)).toEqual({ paid: `${path}?${PLAN_MARK}=${PLAN_MARK_WELCOME}`, back: path });
    }
  });

  it.each([
    ["nothing", undefined],
    ["another site", "https://evil.example/design/rails"],
    ["another site with no scheme", "//evil.example"],
    ["a backslash dressed as a path", "/\\evil.example"],
    ["a script", "javascript:alert(1)"],
    ["a page that is not on the list", "/test-rack"],
    ["a page with a dot-dot in it", "/design/../pricing"],
    ["an encoded page", "%2Fdesign%2Frails"],
    ["the same key twice", ["/design/rails", "/design/fins"]],
    ["a number", 7],
  ])("%s lands on the home page, whatever the address said", (_name, to) => {
    expect(billingStandInLinks(to)).toEqual({ paid: `/?${PLAN_MARK}=${PLAN_MARK_WELCOME}`, back: "/" });
  });

  it("anything typed after a page is dropped", () => {
    expect(billingStandInLinks("/design/rails?next=https://evil.example#x")).toEqual({ paid: `/design/rails?${PLAN_MARK}=${PLAN_MARK_WELCOME}`, back: "/design/rails" });
  });
});

describe("where the stand-in sends the browser from Your plan, and where its page sends it back (plan 29-05)", () => {
  it("the address is the stand-in's own page on the same site, carrying one of the app's own pages with the changed mark", () => {
    for (const path of RETURN_PATHS) {
      const address = new URL(billingStandInPortalAddress("http://localhost:3295", path));
      expect(address.origin).toBe("http://localhost:3295");
      expect(address.pathname).toBe(BILLING_STAND_IN_ROUTE);
      expect([...address.searchParams.keys()]).toEqual([BILLING_STAND_IN_TO]);
      expect(address.searchParams.get(BILLING_STAND_IN_TO)).toBe(`${path}?${PLAN_MARK}=${PLAN_MARK_CHANGED}`);
      expect(address.hash).toBe("");
    }
  });

  it("both ways out lead back to that page with the changed mark, as Stripe's own page has one way back", () => {
    for (const path of RETURN_PATHS) {
      const to = new URL(billingStandInPortalAddress("http://localhost:3295", path)).searchParams.get(BILLING_STAND_IN_TO);
      const marked = `${path}?${PLAN_MARK}=${PLAN_MARK_CHANGED}`;
      expect(billingStandInLinks(to)).toEqual({ paid: marked, back: marked });
    }
  });

  it.each([
    ["the welcome mark typed in", `/pricing?${PLAN_MARK}=${PLAN_MARK_WELCOME}`],
    ["the changed mark with more after it", `/pricing?${PLAN_MARK}=${PLAN_MARK_CHANGED}&next=https://evil.example`],
    ["the changed mark with a hash after it", `/pricing?${PLAN_MARK}=${PLAN_MARK_CHANGED}#x`],
    ["the changed mark in capitals", `/pricing?${PLAN_MARK}=CHANGED`],
    ["another mark's name", `/pricing?plans=${PLAN_MARK_CHANGED}`],
  ])("%s is a payment page's address like any other: the page alone, and the welcome mark for paid", (_name, to) => {
    expect(billingStandInLinks(to)).toEqual({ paid: `/pricing?${PLAN_MARK}=${PLAN_MARK_WELCOME}`, back: "/pricing" });
  });

  it.each([
    ["another site", `https://evil.example/pricing?${PLAN_MARK}=${PLAN_MARK_CHANGED}`],
    ["a page that is not on the list", `/test-rack?${PLAN_MARK}=${PLAN_MARK_CHANGED}`],
    ["a page with a dot-dot in it", `/design/../pricing?${PLAN_MARK}=${PLAN_MARK_CHANGED}`],
  ])("the changed mark on %s lands on the home page", (_name, to) => {
    expect(billingStandInLinks(to)).toEqual({ paid: `/?${PLAN_MARK}=${PLAN_MARK_WELCOME}`, back: "/" });
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The source of the files that carry the stand-in.

const SERVER_GLUE = "lib/billing-stand-in-server.ts";
const STAND_IN_PAGE = "app/test-stripe/page.tsx";
/** Plan 29-05: the address the suite sees the Your plan page at, since Clerk's own window never draws under its keys. */
const YOUR_PLAN_PAGE = "app/test-your-plan/page.tsx";
const ACTIONS = "app/actions/billing.ts";

/** Every code file under these folders, as repository-relative paths. */
function codeFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(ts|tsx|mts|mjs|js)$/.test(name) && !name.endsWith(".d.ts")) out.push(relative(REPO_ROOT, path).split(sep).join("/"));
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** The text of one function, from its name to the brace that closes it. */
function functionText(source: string, name: string): string {
  const start = source.search(new RegExp(`(?:export )?async function ${name}\\(`));
  if (start < 0) throw new Error(`no function ${name}`);
  const open = source.indexOf("{", source.indexOf("): Promise<", start));
  let depth = 0;
  for (let at = open; at < source.length; at += 1) {
    if (source[at] === "{") depth += 1;
    else if (source[at] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, at + 1);
    }
  }
  throw new Error(`${name} never closes`);
}

describe("the stand-in is dead in a real build, and only ever stands in for a caller with no session", () => {
  it("the server's glue and the stand-in's page each read the build's own word for where it runs, and the flag, as literals", () => {
    // That literal form is what Next writes in as "production" when it builds, which is what kills the stand-in there.
    const literal = /billingStandInEnabled\(\{\s*nodeEnv:\s*process\.env\.NODE_ENV,\s*flag:\s*process\.env\.SHAPER_BILLING_STAND_IN,?\s*\}\)/;
    for (const file of [SERVER_GLUE, STAND_IN_PAGE, YOUR_PLAN_PAGE]) {
      const source = code(file);
      expect(source, file).toMatch(literal);
      // Read nowhere else in the file, and never through a variable.
      expect(source.match(/process\.env\b/g), file).toHaveLength(2);
      expect(source, file).not.toMatch(/process\.env\s*\[/);
    }
  });

  it("the page is not found unless the stand-in is on, before it reads anything from its address", () => {
    const source = code(STAND_IN_PAGE);
    const guard = source.search(/if \(!enabled\)\s*\{?\s*notFound\(\)/);
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(source.indexOf("searchParams)"));
    // It reaches no Stripe code and no server-only code: the pure rules and nothing else of billing's.
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((found) => found[1]);
    expect(imports.sort()).toEqual(["@/lib/billing/billing-stand-in", "next", "next/navigation"]);
  });

  it("the Your plan stand-in's page is not found unless the stand-in is on, before it draws anything (plan 29-05)", () => {
    const source = code(YOUR_PLAN_PAGE);
    const guard = source.search(/if \(!enabled\)\s*\{?\s*notFound\(\)/);
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(source.indexOf("<YourPlanPage"));
    // It reads nothing from its address, and reaches the real page, the pure rules and nothing else of billing's.
    expect(source).not.toMatch(/searchParams|cookies\(|headers\(/);
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((found) => found[1]);
    expect(imports.sort()).toEqual(["@/components/account/your-plan-page", "@/lib/billing/billing-stand-in", "next", "next/navigation"]);
  });

  it("the server's glue answers nothing for a signed-in caller, and nothing for a visitor the server does not count as a shaper, before it opens a cookie", () => {
    const source = code(SERVER_GLUE);
    const body = functionText(source, "billingStandInForRequest");
    const steps = ["billingStandInEnabled(", "await auth()", "if (userId) return null;", "signedIn) return null;", "cookies()"].map((step) => body.indexOf(step));
    for (const at of steps) expect(at).toBeGreaterThanOrEqual(0);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(source.match(/cookies\(\)/g)).toHaveLength(1);
  });

  it("nothing a browser loads imports the server's glue: the actions alone do", () => {
    const importers = codeFiles("app", "components", "lib", "scripts")
      .filter((file) => !/\.test\.tsx?$/.test(file) && file !== SERVER_GLUE)
      .filter((file) => /billing-stand-in-server/.test(code(file)));
    for (const file of importers) expect(file.startsWith("components/"), file).toBe(false);
    for (const file of importers) expect(/^\s*["']use client["']/.test(read(file)), file).toBe(false);
    expect(importers).toContain(ACTIONS);
  });

  it("neither of the stand-in's own files can reach Stripe, the database or the founder's notes", () => {
    const importsOf = (file: string) => [...code(file).matchAll(/from "([^"]+)"/g)].map((found) => found[1]);
    // Plan 30-13 added the month rule's own file, which imports nothing: the last-hours shaper's launch moment is
    // worked out by the app's rule run backwards, never by a second copy of it here.
    expect(importsOf("lib/billing/billing-stand-in.ts").sort()).toEqual(
      ["./billing-copy", "./return-path", "@/lib/entitlements/founding", "@/lib/entitlements/reader", "@/lib/entitlements/tier-table"].sort(),
    );
    expect(importsOf("lib/entitlements/founding.ts")).toEqual([]);
    expect(importsOf(SERVER_GLUE).sort()).toEqual(["./billing/billing-stand-in", "./entitlements-server", "@clerk/nextjs/server", "next/headers"].sort());
  });

  it("the flag is set in the suite's own dev-server settings and named nowhere a real server reads its settings", () => {
    expect(code("playwright.config.ts")).toMatch(/SHAPER_BILLING_STAND_IN:\s*"1"/);
    expect(code("playwright.prod.config.ts")).not.toContain("SHAPER_BILLING_STAND_IN");
    const naming = codeFiles("app", "components", "lib", "scripts")
      .filter((file) => !/\.test\.tsx?$/.test(file))
      .filter((file) => /SHAPER_BILLING_STAND_IN/.test(code(file)));
    expect(naming).toEqual([STAND_IN_PAGE, YOUR_PLAN_PAGE, SERVER_GLUE, "lib/billing/billing-stand-in.ts"].sort());
  });

  describe("the billing actions", () => {
    const source = code(ACTIONS);
    const exported = [...source.matchAll(/export async function (\w+)\(/g)].map((found) => found[1]);

    it("every action finds out who is asking first, and hands a caller with no session to its stand-in and to nothing else", () => {
      expect(exported.length).toBeGreaterThanOrEqual(2);
      for (const name of exported) {
        const body = functionText(source, name);
        expect(body, name).toMatch(/\{\s*const \{ userId \} = await auth\(\);\s*if \(!userId\) return standIn\w+\([^;]*\);/);
        // The real road never asks the stand-in: past that line the stand-in is not named again.
        const afterGate = body.slice(body.indexOf("if (!userId) return standIn") + 1).replace(/^[^;]*;/, "");
        expect(afterGate, name).not.toMatch(/standIn|billingStandIn/);
      }
    });

    it("every stand-in asks whether it is in play before anything else, and answers as signed out when it is not", () => {
      const standIns = [...source.matchAll(/async function (standIn\w+)\(/g)].map((found) => found[1]);
      expect(standIns.length).toBe(exported.length);
      for (const name of standIns) {
        const body = functionText(source, name);
        expect(body, name).toMatch(/\{\s*const choice = await billingStandInForRequest\(\);\s*if \(choice === null\) return \{ kind: "sign-in" \};/);
        // A stand-in reaches neither Stripe nor the database nor the account's record.
        expect(body, name).not.toMatch(/billingDepsForServer|syncForOwner|startCheckoutFor|readAccountEntitlement|\bdb\b/);
        // And it never sends the founder a note about a plan: that is built with the real road's own parts alone.
        expect(body, name).not.toMatch(/notify|planNotifier|sendPlanNotice/i);
      }
      // And the stand-in is asked only from inside those functions.
      expect(source.match(/billingStandInForRequest\(\)/g)).toHaveLength(standIns.length);
    });

    it("a stand-in press never answers with an address that is not the stand-in's own page", () => {
      const body = functionText(source, "standInCheckout");
      expect(body).toMatch(/kind: "go", url: billingStandInAddress\(origin, safeReturnPath\(returnTo\)\)/);
      expect(body.match(/kind: "go"/g)).toHaveLength(1);
      expect(body).toContain("allowedOrigin(");
    });

    it("a stand-in press on a Your plan button never answers with an address that is not the stand-in's own page either (plan 29-05)", () => {
      const body = functionText(source, "standInPortal");
      expect(body).toMatch(/kind: "go", url: billingStandInPortalAddress\(origin, safeReturnPath\(returnTo\)\)/);
      expect(body.match(/kind: "go"/g)).toHaveLength(1);
      expect(body).toContain("allowedOrigin(");
      // Which page was asked for is matched against the four, as on the real road.
      expect(body).toContain("portalPageOf(page)");
    });
  });
});

describe("reading a plan back from Stripe is limited for each account", () => {
  const source = code(ACTIONS);
  const numberNamed = (text: string, name: string) => {
    const found = new RegExp(`const ${name} = ([0-9_* ]+);`).exec(text);
    if (!found) throw new Error(`no ${name}`);
    return found[1].split("*").reduce((product, part) => product * Number(part.replace(/_/g, "").trim()), 1);
  };

  it("the limit is counted for the account, before Stripe is asked", () => {
    const body = functionText(source, "refreshMyPlan");
    const peek = body.indexOf("peekVisitorWindow(");
    const count = body.indexOf("recordVisitorHit(");
    const ask = body.indexOf("syncForOwner(");
    expect(peek).toBeGreaterThan(0);
    expect(peek).toBeLessThan(count);
    expect(count).toBeLessThan(ask);
    expect(body).toMatch(/peekVisitorWindow\(\{[^}]*key: userId/);
    expect(body).toMatch(/recordVisitorHit\(\{[^}]*key: userId/);
  });

  it("a return's five tries, from several tabs at once, never meet it", () => {
    const limit = numberNamed(source, "PLAN_READ_LIMIT");
    const windowMs = numberNamed(source, "PLAN_READ_WINDOW_MS");
    const tries = numberNamed(code("components/billing/plan-return.tsx"), "PLAN_RETURN_TRIES");
    expect(tries).toBe(5);
    // Four returns inside one window, each using every try, is more than a shaper paying ever makes.
    expect(limit).toBeGreaterThanOrEqual(tries * 4);
    // And a script is still held to well under one read a second.
    expect(limit / (windowMs / 1000)).toBeLessThan(0.1);
  });

  it("Your plan asks Stripe only by that same limited road, and only when the stored copy is a minute old (plan 29-05, T-29-29)", () => {
    const body = functionText(source, "readMyPlan");
    const due = body.indexOf("planReadDue(");
    const ask = body.indexOf("await refreshMyPlan()");
    expect(due).toBeGreaterThan(0);
    expect(due).toBeLessThan(ask);
    // It never reaches the sync by a road of its own, which would be a road with no limit.
    expect(body).not.toMatch(/syncForOwner|syncFromStripe/);
    // And the whole file still asks Stripe for a plan in one place.
    expect(source.match(/\bsyncForOwner\(/g)).toHaveLength(1);
  });

  it("Your plan looks for a bill to pay only for a failed card or a stopped plan, under the account's own limit (plan 29-05)", () => {
    // An active plan can have an open bill too (a declined move up); that is not a failed renewal, and nothing is asked.
    const body = functionText(source, "readMyPlan");
    expect(body).toMatch(/if \(view\.kind !== "card-failed" && view\.kind !== "stopped"\) return view;\s*return \{ \.\.\.view, payPage: await billToPay\(/);
    expect(body.match(/billToPay\(/g)).toHaveLength(1);
    const helper = source.slice(source.indexOf("async function billToPay("), source.indexOf("async function storedPlan("));
    expect(helper.indexOf("countedFor(billLooks, userId, PLAN_READ_LIMIT)")).toBeGreaterThan(0);
    expect(helper.indexOf("countedFor(billLooks, userId, PLAN_READ_LIMIT)")).toBeLessThan(helper.indexOf("payPageFor("));
  });

  it("opening one of Stripe's pages is counted for the account too, before Stripe is asked for it (plan 29-05)", () => {
    const body = functionText(source, "openPortal");
    const count = body.indexOf("countedFor(portalOpens, userId, PORTAL_OPEN_LIMIT)");
    const ask = body.indexOf("portalAddressFor(");
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(ask);
    const limit = numberNamed(source, "PORTAL_OPEN_LIMIT");
    const windowMs = numberNamed(source, "PLAN_READ_WINDOW_MS");
    // A shaper pressing every button a few times never meets it, and a script is held to well under one a second.
    expect(limit).toBeGreaterThanOrEqual(10);
    expect(limit / (windowMs / 1000)).toBeLessThan(0.1);
    // The helper counts as the limit on reading a plan does: asked first, counted only when let through.
    const helper = source.slice(source.indexOf("function countedFor("));
    expect(helper.indexOf("peekVisitorWindow(")).toBeGreaterThan(0);
    expect(helper.indexOf("peekVisitorWindow(")).toBeLessThan(helper.indexOf("recordVisitorHit("));
  });

  it("Your plan's actions take the customer and the plan from the caller's own row, and nothing about either from the browser (T-29-24)", () => {
    const open = functionText(source, "openPortal");
    expect(open).toMatch(/^export async function openPortal\(page: unknown, returnTo: unknown\)/);
    expect(open).toContain("rowOfOwner(userId)");
    expect(open).toMatch(/portalPageOf\(page\)/);
    expect(open).toMatch(/safeReturnPath\(returnTo\)/);
    expect(open).toMatch(/allowedOrigin\(/);
    const read = functionText(source, "readMyPlan");
    expect(read).toMatch(/^export async function readMyPlan\(\)/);
    expect(read).toContain("rowOfOwner(userId)");
    expect(read).toContain("readAccountEntitlement(userId)");
    // Neither ever logs, stores or hands on a Stripe address: an address is answered to the caller and nothing else.
    for (const body of [open, read]) expect(body).not.toMatch(/console\.\w+\([^)]*\b(url|address)\b/);
  });

  it("once met, it answers from the account's own record or asks them to try again, and never that there is no plan", () => {
    const body = functionText(source, "storedPlan");
    expect(body).toContain("readAccountEntitlement(userId)");
    expect(body).toContain('kind: "try-again"');
    expect(body).not.toContain("no-plan");
    expect(body).not.toMatch(/syncForOwner|billingDepsForServer/);
  });
});
