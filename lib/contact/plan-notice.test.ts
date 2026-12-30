import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanChange } from "@/lib/billing/plan-change";
import { CARD_GRACE_DAYS } from "@/lib/entitlements/reader";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { RESEND_SEND_URL } from "./delivery";
import { CONTACT_LIMITS, CONTACT_RECIPIENT, CONTACT_SENDER } from "./message";
import {
  PLAN_NOTICE_COPY,
  buildPlanNotice,
  notifyFounderOfPlanChange,
  planNoticeDeliveryForServer,
  planNotifier,
  type PlanNoticeWho,
} from "./plan-notice";

/**
 * The founder's note for a plan change (Phase 29, plan 29-04, D-09): one short plain-text email to support@ for each
 * new plan, move up, cancellation, refund, disputed charge and doubled plan. The Pacific-time strings are literals, as
 * in sign-up-notice.test.ts, never worked out again inside the test. A plan's name is read from the tier table.
 *
 * Phase 30 (plan 30-03): a note says what the plan really charges when the change carries a price, and there is a
 * seventh kind, for a plan found at the early user's price on an account that is not an early user's. Every note built
 * with no price is word for word what it was, and the older cases here still say so. No price is typed in this file:
 * each is read from the tier table, halved for the early user's, and written by `priceText`.
 */

const NOW_WINTER = Date.UTC(2026, 11, 1, 20, 0);
const WHEN_WINTER = "Tuesday, December 1, 2026 at 12:00 PM PST (Pacific time)";
const ENDS = new Date(Date.UTC(2026, 9, 10, 21, 15));
const ENDS_TEXT = "Saturday, October 10, 2026 at 2:15 PM PDT (Pacific time)";
const USER_ID = "user_test_2abc";
const CUSTOMER = "cus_test_shaper";

const JANE: PlanNoticeWho = { name: "Jane Shaper", email: "jane@example.com", stripeCustomerId: CUSTOMER };
const NOBODY: PlanNoticeWho = { name: null, email: null, stripeCustomerId: null };

const NEW_PLAN: PlanChange = { kind: "new-plan", tier: "low", interval: "month" };

describe("buildPlanNotice", () => {
  it("builds the exact email for a new plan", () => {
    const body = buildPlanNotice(NEW_PLAN, JANE, NOW_WINTER);
    expect(body).toEqual({
      from: CONTACT_SENDER,
      to: [CONTACT_RECIPIENT],
      subject: `Shaper Assistant plan: new plan (${TIER_NAMES.low} plan, monthly)`,
      text: [
        "A shaper just started a paid plan on Shaper Assistant.",
        "",
        `Plan: ${TIER_NAMES.low} plan, monthly`,
        "Name: Jane Shaper",
        "Email: jane@example.com",
        `Stripe customer: ${CUSTOMER}`,
        `When: ${WHEN_WINTER}`,
        "",
        "--",
        "Sent automatically by shaperassistant.com when a plan changes.",
      ].join("\n"),
      reply_to: "jane@example.com",
    });
  });

  it("goes to support@ and nobody else, from the site's own sender, as text only", () => {
    for (const kind of ["new-plan", "moved-up", "cancelled", "two-plans", "refunded", "disputed", "unearned-price", "first-payment-failed", "unknown-customer"] as const) {
      const body = buildPlanNotice({ kind, tier: "high", interval: "year" }, JANE, NOW_WINTER);
      expect(body.to, kind).toEqual([CONTACT_RECIPIENT]);
      expect(body.from, kind).toBe(CONTACT_SENDER);
      expect("html" in body, kind).toBe(false);
      expect(Object.keys(body).sort(), kind).toEqual(["from", "reply_to", "subject", "text", "to"]);
    }
  });

  it("no email is ever addressed to the shaper: their address is only where a reply would go (D-08)", () => {
    const body = buildPlanNotice(NEW_PLAN, JANE, NOW_WINTER);
    expect(body.to).not.toContain("jane@example.com");
    expect(JSON.stringify({ to: body.to, from: body.from })).not.toContain("jane@example.com");
  });

  it.each([
    ["moved-up", "moved up", "A shaper just moved up to a higher plan on Shaper Assistant."],
    ["cancelled", "cancelled", "A shaper just cancelled their plan on Shaper Assistant."],
    ["disputed", "charge disputed", "A shaper's bank has disputed the charge for a plan, so that plan has been ended. The dispute is in Stripe's dashboard."],
  ] as const)("%s: the subject names the kind and the plan, and the body says what happened", (kind, word, intro) => {
    // A dispute's note says the plan was ended only when the message ended it (29-REVIEW CR-01), so the test says so.
    const body = buildPlanNotice({ kind, tier: "high", interval: "year", planFate: "ended" }, JANE, NOW_WINTER);
    expect(body.subject).toBe(`Shaper Assistant plan: ${word} (${TIER_NAMES.high} plan, yearly)`);
    expect(body.text.split("\n")[0]).toBe(intro);
    expect(body.text).toContain(`Plan: ${TIER_NAMES.high} plan, yearly`);
    expect(body.text).toContain(`When: ${WHEN_WINTER}`);
  });

  it("a cancellation says the day the plan ends, in Pacific time", () => {
    const body = buildPlanNotice({ kind: "cancelled", tier: "low", interval: "month", endsAt: ENDS }, JANE, NOW_WINTER);
    expect(body.text).toContain(`Ends: ${ENDS_TEXT}`);
    expect(buildPlanNotice({ kind: "cancelled", tier: "low", interval: "month" }, JANE, NOW_WINTER).text).not.toContain("Ends:");
  });

  it("two plans on one account: it says to look at the account in Stripe", () => {
    const body = buildPlanNotice({ kind: "two-plans", tier: "high", interval: "month" }, JANE, NOW_WINTER);
    expect(body.subject).toBe(`Shaper Assistant plan: two plans on one account (${TIER_NAMES.high} plan, monthly)`);
    expect(body.text.split("\n")[0]).toBe(
      "An account on Shaper Assistant now holds two plans at once at Stripe. Look at the account in Stripe: one of the two should be cancelled, and may need refunding.",
    );
    expect(body.text).toContain(`Stripe customer: ${CUSTOMER}`);
  });

  // 30-REVIEW CR-01: the top plan was bought in the free month and the lower plan it takes the place of is still live.
  describe("two plans, because the lower plan could not be ended", () => {
    const NOT_ENDED: PlanChange = { kind: "two-plans", tier: "high", interval: "month", lowerPlanChargesAt: ENDS };

    it("says the top plan was paid for, the lower plan could not be ended, the day it will be charged, and to end it in Stripe (plan 32-10, 32-CONTEXT D-14)", () => {
      const body = buildPlanNotice(NOT_ENDED, JANE, NOW_WINTER);
      expect(body.subject).toBe(`Shaper Assistant plan: two plans on one account, the ${TIER_NAMES.low} plan could not be ended (${TIER_NAMES.high} plan, monthly)`);
      expect(body.text.split("\n")[0]).toBe(
        `A shaper bought the ${TIER_NAMES.high} plan in their free month and paid for it. Their ${TIER_NAMES.low} plan could not be ended. It will be charged on ${ENDS_TEXT}. End the ${TIER_NAMES.low} plan in Stripe before then.`,
      );
    });

    it("carries nothing more about the customer than the two-plans note always did: the same lines under the first", () => {
      const rest = (change: PlanChange) => buildPlanNotice(change, JANE, NOW_WINTER).text.split("\n").slice(1);
      expect(rest(NOT_ENDED)).toEqual(rest({ kind: "two-plans", tier: "high", interval: "month" }));
    });

    it.each([[null], [undefined], [new Date(Number.NaN)], ["2027-02-05T17:00:00Z"], [1_800_000_000]])("a day that is not a real time (%s) gives the two-plans note as it always was", (lowerPlanChargesAt) => {
      const plain = buildPlanNotice({ kind: "two-plans", tier: "high", interval: "month" }, JANE, NOW_WINTER);
      expect(buildPlanNotice({ kind: "two-plans", tier: "high", interval: "month", lowerPlanChargesAt } as unknown as PlanChange, JANE, NOW_WINTER)).toEqual(plain);
    });

    it("only a two-plans note says it: the day on any other kind of change changes nothing", () => {
      for (const kind of ["new-plan", "moved-up", "cancelled", "refunded", "disputed", "unearned-price", "first-payment-failed", "unknown-customer"] as const) {
        const change: PlanChange = { kind, tier: "high", interval: "month", planFate: "ended" };
        expect(buildPlanNotice({ ...change, lowerPlanChargesAt: ENDS }, JANE, NOW_WINTER), kind).toEqual(buildPlanNotice(change, JANE, NOW_WINTER));
      }
    });
  });

  it("a refund says whether this account was refunded before, either way", () => {
    const first = buildPlanNotice({ kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "ended" }, JANE, NOW_WINTER);
    const again = buildPlanNotice({ kind: "refunded", tier: "low", interval: "month", refundedBefore: true, planFate: "ended" }, JANE, NOW_WINTER);
    expect(first.subject).toBe(`Shaper Assistant plan: refunded (${TIER_NAMES.low} plan, monthly)`);
    expect(first.text.split("\n")[0]).toBe("A charge was refunded in full on Shaper Assistant, and the plan it paid for is ended.");
    expect(first.text).toContain("Refunded before: no. This is the first refund on this account.");
    expect(again.text).toContain("Refunded before: YES. This account has been refunded before.");
    expect(first.text).not.toContain("Refunded before: YES");
    // Only a refund's note carries the line.
    expect(buildPlanNotice(NEW_PLAN, JANE, NOW_WINTER).text).not.toContain("Refunded before");
  });

  // 29-REVIEW CR-01. These used to be absent: one first line served every refund, and it said the plan was ended.
  it("a refund's note says the plan was ended only when it was: three first lines, never one", () => {
    const of = (planFate: PlanChange["planFate"]) => buildPlanNotice({ kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate }, JANE, NOW_WINTER);
    expect(of("ended").text.split("\n")[0]).toBe("A charge was refunded in full on Shaper Assistant, and the plan it paid for is ended.");
    expect(of("already-ended").text.split("\n")[0]).toBe("A charge was refunded in full on Shaper Assistant. The plan it paid for had already ended.");
    expect(of("already-ended").subject).toBe(`Shaper Assistant plan: refunded (${TIER_NAMES.low} plan, monthly)`);
    expect(of("not-found").text.split("\n")[0]).toBe(
      "A charge was refunded in full on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running.",
    );
    expect(of("not-found").subject).toBe(`Shaper Assistant plan: refunded, NO PLAN WAS ENDED (${TIER_NAMES.low} plan, monthly)`);
    for (const fate of ["already-ended", "not-found"] as const) expect(of(fate).text).not.toMatch(/is ended|has been ended/);
  });

  it("a dispute's note the same: ended, already ended, or NO PLAN WAS ENDED with where to look", () => {
    const of = (planFate: PlanChange["planFate"]) => buildPlanNotice({ kind: "disputed", tier: null, interval: null, planFate }, JANE, NOW_WINTER);
    expect(of("not-found").subject).toBe("Shaper Assistant plan: charge disputed, NO PLAN WAS ENDED");
    expect(of("not-found").text.split("\n")[0]).toBe(
      "A shaper's bank has disputed a charge on Shaper Assistant. NO PLAN WAS ENDED. Look at this customer in Stripe and cancel any plan still running. The dispute is in Stripe's dashboard.",
    );
    expect(of("not-found").text).toContain(`Stripe customer: ${CUSTOMER}`);
    expect(of("already-ended").text.split("\n")[0]).toBe("A shaper's bank has disputed the charge for a plan. That plan had already ended. The dispute is in Stripe's dashboard.");
    for (const fate of ["already-ended", "not-found"] as const) expect(of(fate).text).not.toMatch(/is ended|has been ended/);
  });

  it("a refund or a dispute that does not say what became of the plan never claims an ending: it sends the founder to look", () => {
    for (const kind of ["refunded", "disputed"] as const) {
      const body = buildPlanNotice({ kind, tier: "low", interval: "month" }, JANE, NOW_WINTER);
      expect(body.subject, kind).toContain("NO PLAN WAS ENDED");
      expect(body.text, kind).not.toMatch(/is ended|has been ended/);
    }
  });

  it("a plan that is not known is said to be not known, and no name is made up for it", () => {
    // The wrong words this test pinned (29-REVIEW CR-01): a refund with no plan known read "refunded", with a first
    // line saying its plan was ended. With no plan found it now says so in the subject.
    const body = buildPlanNotice({ kind: "refunded", tier: null, interval: null, refundedBefore: false, planFate: "not-found" }, JANE, NOW_WINTER);
    expect(body.subject).toBe("Shaper Assistant plan: refunded, NO PLAN WAS ENDED");
    expect(body.text).toContain("Plan: (not known)");
    const half = buildPlanNotice({ kind: "new-plan", tier: "high", interval: null }, JANE, NOW_WINTER);
    expect(half.text).toContain(`Plan: ${TIER_NAMES.high} plan\n`);
  });

  it("a shaper who could not be looked up: the note goes without them, and replies come back to support@", () => {
    const body = buildPlanNotice(NEW_PLAN, NOBODY, NOW_WINTER);
    expect(body.text).toContain("Name: (not known)");
    expect(body.text).toContain("Email: (not known)");
    expect(body.text).not.toContain("Stripe customer:");
    expect(body.reply_to).toBe(CONTACT_RECIPIENT);
  });

  it("replies to support@ itself when the account's email is not a usable address", () => {
    expect(buildPlanNotice(NEW_PLAN, { ...JANE, email: "not an email" }, NOW_WINTER).reply_to).toBe(CONTACT_RECIPIENT);
  });

  it("a name with line breaks in it cannot add a header or a line of its own, and is cut to length", () => {
    const body = buildPlanNotice(NEW_PLAN, { ...JANE, name: `Jane\r\nBcc: evil@example.com ${"z".repeat(300)}` }, NOW_WINTER);
    expect(body.subject).not.toMatch(/[\r\n]/);
    const nameLine = body.text.split("\n").find((line) => line.startsWith("Name: "))!;
    expect(nameLine.length).toBeLessThanOrEqual("Name: ".length + CONTACT_LIMITS.nameMax);
    expect(body.text.split("\n").filter((line) => line.startsWith("Bcc:"))).toEqual([]);
  });

  it("a customer id that is not a plain id is left out rather than printed", () => {
    const body = buildPlanNotice(NEW_PLAN, { ...JANE, stripeCustomerId: "cus_x\nBcc: evil@example.com" }, NOW_WINTER);
    expect(body.text).not.toContain("Stripe customer:");
    expect(body.text).not.toContain("evil@example.com");
  });

  it("never carries the account's own id", () => {
    const body = buildPlanNotice(NEW_PLAN, { ...JANE, clerkUserId: USER_ID } as PlanNoticeWho, NOW_WINTER);
    expect(JSON.stringify(body)).not.toContain(USER_ID);
  });

  it("every plan name in a note is read from the tier table", () => {
    for (const tier of ["low", "high"] as const) {
      expect(buildPlanNotice({ kind: "new-plan", tier, interval: "month" }, JANE, NOW_WINTER).text).toContain(`Plan: ${TIER_NAMES[tier]} plan, monthly`);
    }
  });

  // Changed in the open by Phase 30 (plan 30-03): six kinds became seven, the new one being a plan found at the early
  // user's price on an account that is not an early user's. And again by plan 30-12 (D-24): an eighth, for the first
  // payment of a plan bought in the free month that does not go through. And by Phase 32 (plan 32-02, D-08): a ninth,
  // for a payment from a customer no account here holds.
  it("has words for all nine kinds", () => {
    expect(Object.keys(PLAN_NOTICE_COPY.kinds).sort()).toEqual(["cancelled", "disputed", "first-payment-failed", "moved-up", "new-plan", "refunded", "two-plans", "unearned-price", "unknown-customer"]);
  });
});

describe("the price a plan really charges, in the founder's note (Phase 30)", () => {
  const NORMAL = TIER_PRICE_CENTS.low.month;
  const HALF = NORMAL / 2;
  const priceLines = (text: string) => text.split("\n").filter((line) => line.startsWith("Price:"));

  it("builds the exact email for a new plan at the early user's price: one more line, straight under the plan", () => {
    const body = buildPlanNotice({ ...NEW_PLAN, amountCents: HALF }, JANE, NOW_WINTER);
    expect(body).toEqual({
      from: CONTACT_SENDER,
      to: [CONTACT_RECIPIENT],
      subject: `Shaper Assistant plan: new plan (${TIER_NAMES.low} plan, monthly)`,
      text: [
        "A shaper just started a paid plan on Shaper Assistant.",
        "",
        `Plan: ${TIER_NAMES.low} plan, monthly`,
        `Price: ${priceText(HALF)} a month (the early user's price)`,
        "Name: Jane Shaper",
        "Email: jane@example.com",
        `Stripe customer: ${CUSTOMER}`,
        `When: ${WHEN_WINTER}`,
        "",
        "--",
        "Sent automatically by shaperassistant.com when a plan changes.",
      ].join("\n"),
      reply_to: "jane@example.com",
    });
  });

  it("at the normal price the line says the price and nothing after it", () => {
    const body = buildPlanNotice({ ...NEW_PLAN, amountCents: NORMAL }, JANE, NOW_WINTER);
    expect(priceLines(body.text)).toEqual([`Price: ${priceText(NORMAL)} a month`]);
    expect(body.text).not.toContain("early user");
  });

  it.each([
    ["low", "month", "a month"],
    ["low", "year", "a year"],
    ["high", "month", "a month"],
    ["high", "year", "a year"],
  ] as const)("the %s plan by the %s: the tier table's price reads plain, half of it reads as the early user's", (tier, interval, words) => {
    const normal = TIER_PRICE_CENTS[tier][interval];
    const at = (amountCents: number) => priceLines(buildPlanNotice({ kind: "new-plan", tier, interval, amountCents }, JANE, NOW_WINTER).text);
    expect(at(normal)).toEqual([`Price: ${priceText(normal)} ${words}`]);
    expect(at(normal / 2)).toEqual([`Price: ${priceText(normal / 2)} ${words} (the early user's price)`]);
    expect(at(normal + 100)).toEqual([`Price: ${priceText(normal + 100)} ${words}`]);
  });

  it("a move up and a cancellation carry it too, and a cancellation's sits above the day it ends", () => {
    const high = TIER_PRICE_CENTS.high.year / 2;
    const moved = buildPlanNotice({ kind: "moved-up", tier: "high", interval: "year", amountCents: high }, JANE, NOW_WINTER);
    expect(priceLines(moved.text)).toEqual([`Price: ${priceText(high)} a year (the early user's price)`]);

    const cancelled = buildPlanNotice({ kind: "cancelled", tier: "low", interval: "month", endsAt: ENDS, amountCents: HALF }, JANE, NOW_WINTER);
    const lines = cancelled.text.split("\n");
    expect(lines.slice(2, 5)).toEqual([`Plan: ${TIER_NAMES.low} plan, monthly`, `Price: ${priceText(HALF)} a month (the early user's price)`, `Ends: ${ENDS_TEXT}`]);
  });

  it("a note built with no price has no Price line and is word for word what it was, for every kind", () => {
    for (const kind of Object.keys(PLAN_NOTICE_COPY.kinds) as PlanChange["kind"][]) {
      const without = buildPlanNotice({ kind, tier: "low", interval: "month", planFate: "ended" }, JANE, NOW_WINTER);
      expect(priceLines(without.text), kind).toEqual([]);
      expect(without.text, kind).not.toContain("early user's price)");
      // The same change with a price differs by that one line and nothing else.
      const withPrice = buildPlanNotice({ kind, tier: "low", interval: "month", planFate: "ended", amountCents: NORMAL }, JANE, NOW_WINTER);
      expect(withPrice.subject, kind).toBe(without.subject);
      expect(withPrice.text.split("\n").filter((line) => !line.startsWith("Price:")), kind).toEqual(without.text.split("\n"));
      expect(priceLines(withPrice.text), kind).toHaveLength(1);
    }
  });

  it.each([[0], [-300], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY], [null], ["300"]])("a price that is not a whole number of cents above zero (%s) is left out, never printed", (amountCents) => {
    const body = buildPlanNotice({ ...NEW_PLAN, amountCents } as unknown as PlanChange, JANE, NOW_WINTER);
    expect(body).toEqual(buildPlanNotice(NEW_PLAN, JANE, NOW_WINTER));
  });

  it("a price on a plan or a period that is not known is said as it is, and never called the early user's", () => {
    const noPlan = buildPlanNotice({ kind: "new-plan", tier: null, interval: "month", amountCents: HALF }, JANE, NOW_WINTER);
    expect(priceLines(noPlan.text)).toEqual([`Price: ${priceText(HALF)} a month`]);
    const noPeriod = buildPlanNotice({ kind: "new-plan", tier: "low", interval: null, amountCents: HALF }, JANE, NOW_WINTER);
    expect(priceLines(noPeriod.text)).toEqual([`Price: ${priceText(HALF)}`]);
  });

  it("the line adds a price and nothing else about the account (T-30-23)", () => {
    const body = buildPlanNotice({ ...NEW_PLAN, amountCents: HALF }, { ...JANE, clerkUserId: USER_ID } as PlanNoticeWho, NOW_WINTER);
    expect(JSON.stringify(body)).not.toContain(USER_ID);
    expect(Object.keys(body).sort()).toEqual(["from", "reply_to", "subject", "text", "to"]);
    expect(body.subject).toBe(buildPlanNotice(NEW_PLAN, JANE, NOW_WINTER).subject);
  });
});

describe("a plan at the early user's price on an account that is not an early user's (Phase 30, T-30-22)", () => {
  const HALF = TIER_PRICE_CENTS.low.month / 2;
  const FOUND = "a plan is at the early user's price on an account that is not an early user's";

  it("builds the exact email: what was found, that nothing was changed, and where to look", () => {
    const body = buildPlanNotice({ kind: "unearned-price", tier: "low", interval: "month", amountCents: HALF }, JANE, NOW_WINTER);
    expect(body).toEqual({
      from: CONTACT_SENDER,
      to: [CONTACT_RECIPIENT],
      subject: `Shaper Assistant plan: ${FOUND} (${TIER_NAMES.low} plan, monthly)`,
      text: [
        "A plan is at the early user's price on an account that is not an early user's. Nothing was changed. Look at this plan in Stripe.",
        "",
        `Plan: ${TIER_NAMES.low} plan, monthly`,
        `Price: ${priceText(HALF)} a month (the early user's price)`,
        "Name: Jane Shaper",
        "Email: jane@example.com",
        `Stripe customer: ${CUSTOMER}`,
        `When: ${WHEN_WINTER}`,
        "",
        "--",
        "Sent automatically by shaperassistant.com when a plan changes.",
      ].join("\n"),
      reply_to: "jane@example.com",
    });
  });

  it("the subject is whole for every plan: nothing is cut off its end", () => {
    for (const tier of ["low", "high"] as const) {
      for (const interval of ["month", "year"] as const) {
        const { subject } = buildPlanNotice({ kind: "unearned-price", tier, interval, amountCents: 1 }, JANE, NOW_WINTER);
        expect(subject.length).toBeLessThan(CONTACT_LIMITS.subjectMax);
        expect(subject.endsWith(")")).toBe(true);
      }
    }
  });

  it("it carries Stripe's customer id, which is how the founder finds the plan", () => {
    const body = buildPlanNotice({ kind: "unearned-price", tier: "high", interval: "year", amountCents: TIER_PRICE_CENTS.high.year / 2 }, JANE, NOW_WINTER);
    expect(body.text).toContain(`Stripe customer: ${CUSTOMER}`);
    expect(body.text).toContain(`Price: ${priceText(TIER_PRICE_CENTS.high.year / 2)} a year (the early user's price)`);
  });

  it("it never says the plan was ended, cancelled or refunded: nothing was done to it", () => {
    const { subject, text } = buildPlanNotice({ kind: "unearned-price", tier: "low", interval: "month", amountCents: HALF }, JANE, NOW_WINTER);
    for (const said of [subject, text]) expect(said).not.toMatch(/ended|cancelled|refunded/i);
    expect(text).toContain("Nothing was changed.");
  });
});

function fakeFetch(response: { ok: boolean; status: number; json: () => Promise<unknown> }) {
  return vi.fn().mockResolvedValue(response);
}

describe("a payment for a plan from a customer no account here holds (Phase 32, plan 32-02; D-08, 29-REVIEW IN-06)", () => {
  const NOTE: PlanChange = { kind: "unknown-customer", tier: null, interval: null };
  const STRANGER: PlanNoticeWho = { name: null, email: null, stripeCustomerId: CUSTOMER };

  it("builds the exact email: what was taken, that nothing was unlocked, and what to do in Stripe", () => {
    expect(buildPlanNotice(NOTE, STRANGER, NOW_WINTER)).toEqual({
      from: CONTACT_SENDER,
      to: [CONTACT_RECIPIENT],
      subject: "Shaper Assistant plan: payment taken for a plan, but no account holds this customer",
      text: [
        "A payment was taken for a plan, from a customer no account on Shaper Assistant holds. Nothing was unlocked for anyone. Look at this customer in Stripe: the plan may need to be cancelled and the payment refunded.",
        "",
        "Plan: (not known)",
        "Name: (not known)",
        "Email: (not known)",
        `Stripe customer: ${CUSTOMER}`,
        `When: ${WHEN_WINTER}`,
        "",
        "--",
        "Sent automatically by shaperassistant.com when a plan changes.",
      ].join("\n"),
      reply_to: CONTACT_RECIPIENT,
    });
  });

  it("the subject is whole: nothing is cut off its end", () => {
    expect(buildPlanNotice(NOTE, STRANGER, NOW_WINTER).subject.length).toBeLessThan(CONTACT_LIMITS.subjectMax);
  });
});

describe("a plan bought in the free month, before its first payment (plan 30-12, D-24)", () => {
  const HALF = TIER_PRICE_CENTS.low.month / 2;
  const FIRST_PAYMENT_LINE = `First payment: ${ENDS_TEXT}. Nothing is charged until then.`;
  const NOT_CHARGED_LINE = "Cancelled before its first payment. Nothing was charged.";
  const linesOf = (change: PlanChange, who: PlanNoticeWho = JANE) => buildPlanNotice(change, who, NOW_WINTER).text.split("\n");

  it("builds the exact email for a new plan whose first payment is ahead: today's note and one line more, under the price", () => {
    const body = buildPlanNotice({ ...NEW_PLAN, amountCents: HALF, firstPaymentAt: ENDS }, JANE, NOW_WINTER);
    expect(body).toEqual({
      from: CONTACT_SENDER,
      to: [CONTACT_RECIPIENT],
      subject: `Shaper Assistant plan: new plan (${TIER_NAMES.low} plan, monthly)`,
      text: [
        "A shaper just started a paid plan on Shaper Assistant.",
        "",
        `Plan: ${TIER_NAMES.low} plan, monthly`,
        `Price: ${priceText(HALF)} a month (the early user's price)`,
        FIRST_PAYMENT_LINE,
        "Name: Jane Shaper",
        "Email: jane@example.com",
        `Stripe customer: ${CUSTOMER}`,
        `When: ${WHEN_WINTER}`,
        "",
        "--",
        "Sent automatically by shaperassistant.com when a plan changes.",
      ].join("\n"),
      reply_to: "jane@example.com",
    });
  });

  it("a move up before the first payment carries the same line, and nothing about a cancellation", () => {
    const high = TIER_PRICE_CENTS.high.month / 2;
    const change: PlanChange = { kind: "moved-up", tier: "high", interval: "month", amountCents: high, firstPaymentAt: ENDS };
    const without = linesOf({ ...change, firstPaymentAt: undefined });
    expect(linesOf(change).filter((line) => !without.includes(line))).toEqual([FIRST_PAYMENT_LINE]);
    expect(linesOf(change).indexOf(FIRST_PAYMENT_LINE)).toBe(linesOf(change).findIndex((line) => line.startsWith("Price:")) + 1);
    expect(linesOf(change).join("\n")).not.toMatch(/cancel/i);
  });

  it("a cancellation before the first payment: today's note and one line more, under the day it ends", () => {
    const change: PlanChange = { kind: "cancelled", tier: "low", interval: "month", endsAt: ENDS, amountCents: HALF, beforeFirstPayment: true };
    const lines = linesOf(change);
    expect(lines.slice(0, 6)).toEqual([
      "A shaper just cancelled their plan on Shaper Assistant.",
      "",
      `Plan: ${TIER_NAMES.low} plan, monthly`,
      `Price: ${priceText(HALF)} a month (the early user's price)`,
      `Ends: ${ENDS_TEXT}`,
      NOT_CHARGED_LINE,
    ]);
    expect(lines.filter((line) => !linesOf({ ...change, beforeFirstPayment: undefined }).includes(line))).toEqual([NOT_CHARGED_LINE]);
    expect(buildPlanNotice(change, JANE, NOW_WINTER).subject).toBe(buildPlanNotice({ ...change, beforeFirstPayment: undefined }, JANE, NOW_WINTER).subject);
  });

  it("each line is written only where it belongs, and only from what it is: a real time, and exactly true", () => {
    // The first payment's line is a new plan's and a move up's. No other kind of note writes one.
    for (const kind of Object.keys(PLAN_NOTICE_COPY.kinds) as PlanChange["kind"][]) {
      const said = linesOf({ kind, tier: "low", interval: "month", planFate: "ended", firstPaymentAt: ENDS, beforeFirstPayment: true });
      expect(said.includes(FIRST_PAYMENT_LINE), kind).toBe(kind === "new-plan" || kind === "moved-up");
      expect(said.includes(NOT_CHARGED_LINE), kind).toBe(kind === "cancelled");
    }
    for (const firstPaymentAt of [null, undefined, new Date(Number.NaN), "2027-02-05T17:00:00Z", 1_800_000_000]) {
      expect(buildPlanNotice({ ...NEW_PLAN, firstPaymentAt } as unknown as PlanChange, JANE, NOW_WINTER), String(firstPaymentAt)).toEqual(buildPlanNotice(NEW_PLAN, JANE, NOW_WINTER));
    }
    for (const beforeFirstPayment of [false, null, undefined, "yes", 1]) {
      const cancelled = { kind: "cancelled", tier: "low", interval: "month", endsAt: ENDS } as const;
      expect(buildPlanNotice({ ...cancelled, beforeFirstPayment } as unknown as PlanChange, JANE, NOW_WINTER), String(beforeFirstPayment)).toEqual(buildPlanNotice(cancelled, JANE, NOW_WINTER));
    }
  });

  it("builds the exact email for a first payment that fails: what happened, that they keep the plan, the plan and its price", () => {
    const body = buildPlanNotice({ kind: "first-payment-failed", tier: "low", interval: "month", amountCents: HALF }, JANE, NOW_WINTER);
    expect(body).toEqual({
      from: CONTACT_SENDER,
      to: [CONTACT_RECIPIENT],
      subject: `Shaper Assistant plan: first payment failed (${TIER_NAMES.low} plan, monthly)`,
      text: [
        "A shaper's first payment didn't go through on Shaper Assistant. They bought the plan in their free month. They keep it for 14 days while Stripe tries again.",
        "",
        `Plan: ${TIER_NAMES.low} plan, monthly`,
        `Price: ${priceText(HALF)} a month (the early user's price)`,
        "Name: Jane Shaper",
        "Email: jane@example.com",
        `Stripe customer: ${CUSTOMER}`,
        `When: ${WHEN_WINTER}`,
        "",
        "--",
        "Sent automatically by shaperassistant.com when a plan changes.",
      ].join("\n"),
      reply_to: "jane@example.com",
    });
  });

  it("the days it names are the days a failed card really keeps a plan open", () => {
    expect(PLAN_NOTICE_COPY.kinds["first-payment-failed"].intro).toContain(`for ${CARD_GRACE_DAYS} days`);
  });

  it("the new note and both new lines are cleaned and capped like every other, and name no card", () => {
    const long = { name: `Jane\r\nBcc: someone@example.com ${"x".repeat(500)}`, email: "jane@example.com", stripeCustomerId: "cus_test\nInjected: yes" };
    for (const change of [
      { kind: "first-payment-failed", tier: "high", interval: "year", amountCents: TIER_PRICE_CENTS.high.year / 2 },
      { ...NEW_PLAN, amountCents: HALF, firstPaymentAt: ENDS },
      { kind: "cancelled", tier: "low", interval: "month", endsAt: ENDS, beforeFirstPayment: true },
    ] as PlanChange[]) {
      const body = buildPlanNotice(change, long, NOW_WINTER);
      expect(body.subject.length, change.kind).toBeLessThanOrEqual(CONTACT_LIMITS.subjectMax);
      expect(body.subject, change.kind).not.toMatch(/[\r\n]/);
      expect(body.text, change.kind).not.toContain("\nBcc:");
      expect(body.text, change.kind).not.toContain("Injected");
      const name = body.text.split("\n").find((line) => line.startsWith("Name: "))!;
      expect(name.length, change.kind).toBeLessThanOrEqual("Name: ".length + CONTACT_LIMITS.nameMax);
      expect(body.text, change.kind).not.toMatch(/card number|\bvisa\b|mastercard|\blast ?4\b|\bcvc\b|expir/i);
      expect(Object.keys(body).sort(), change.kind).toEqual(["from", "reply_to", "subject", "text", "to"]);
    }
  });
});

describe("notifyFounderOfPlanChange", () => {
  const nowMs = NOW_WINTER;

  it("with no delivery it is 'skipped' and the network is never touched", async () => {
    const fetchImpl = vi.fn();
    expect(await notifyFounderOfPlanChange(NEW_PLAN, JANE, { delivery: { kind: "none" }, nowMs, fetchImpl })).toBe("skipped");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("the stand-in answers as it is told and never touches the network", async () => {
    const fetchImpl = vi.fn();
    expect(await notifyFounderOfPlanChange(NEW_PLAN, JANE, { delivery: { kind: "stand-in", outcome: "sent" }, nowMs, fetchImpl })).toBe("sent");
    expect(await notifyFounderOfPlanChange(NEW_PLAN, JANE, { delivery: { kind: "stand-in", outcome: "failed" }, nowMs, fetchImpl })).toBe("failed");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("with Resend's key and a 200 { id } it is 'sent', with one request to Resend's address carrying the note", async () => {
    const fetchImpl = fakeFetch({ ok: true, status: 200, json: async () => ({ id: "re_1" }) });
    const outcome = await notifyFounderOfPlanChange(NEW_PLAN, JANE, { delivery: { kind: "resend", apiKey: "re-made-up-for-a-unit-test" }, nowMs, fetchImpl });
    expect(outcome).toBe("sent");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe(RESEND_SEND_URL);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual(buildPlanNotice(NEW_PLAN, JANE, nowMs));
  });

  it("a 500 is 'failed', with one log line that names the plan note and carries nothing about the shaper", async () => {
    const fetchImpl = fakeFetch({ ok: false, status: 500, json: async () => ({ name: "application_error", message: "jane@example.com" }) });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const outcome = await notifyFounderOfPlanChange(NEW_PLAN, JANE, { delivery: { kind: "resend", apiKey: "re-made-up-for-a-unit-test" }, nowMs, fetchImpl });
    expect(outcome).toBe("failed");
    expect(spy).toHaveBeenCalledExactlyOnceWith("Shaper: plan note did not send", { status: 500, errorName: "application_error" });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("jane@example.com");
    expect(JSON.stringify(spy.mock.calls)).not.toContain(CUSTOMER);
    spy.mockRestore();
  });

  it("a fetch that throws is 'failed', and nothing is thrown", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("network down"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifyFounderOfPlanChange(NEW_PLAN, JANE, { delivery: { kind: "resend", apiKey: "re-made-up-for-a-unit-test" }, nowMs, fetchImpl })).resolves.toBe("failed");
    spy.mockRestore();
  });

  it("a change it cannot put into words is 'failed', and nothing is thrown", async () => {
    const fetchImpl = vi.fn();
    const odd = { kind: "something-else", tier: "low", interval: "month" } as unknown as PlanChange;
    await expect(notifyFounderOfPlanChange(odd, JANE, { delivery: { kind: "resend", apiKey: "re-made-up-for-a-unit-test" }, nowMs, fetchImpl })).resolves.toBe("failed");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("planNoticeDeliveryForServer: the same switch and the same key as the sign-up note", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("no key on this server: nothing is sent", () => {
    vi.stubEnv("SHAPER_CONTACT_STAND_IN", "");
    vi.stubEnv("RESEND_API_KEY", "");
    expect(planNoticeDeliveryForServer()).toEqual({ kind: "none" });
  });

  it("with Resend's key it is sent through Resend", () => {
    vi.stubEnv("SHAPER_CONTACT_STAND_IN", "");
    vi.stubEnv("RESEND_API_KEY", "  re-made-up-for-a-unit-test  ");
    expect(planNoticeDeliveryForServer()).toEqual({ kind: "resend", apiKey: "re-made-up-for-a-unit-test" });
  });

  it("with the browser suite's stand-in switched on the real key is never read: a note has no cookie, so it is skipped", () => {
    vi.stubEnv("SHAPER_CONTACT_STAND_IN", "1");
    vi.stubEnv("RESEND_API_KEY", "re-made-up-for-a-unit-test");
    expect(planNoticeDeliveryForServer()).toEqual({ kind: "none" });
  });

  it("is written as the Clerk route writes it: the literal reads, and no stand-in choice", () => {
    const source = readFileSync(new URL("./plan-notice.ts", import.meta.url), "utf8");
    expect(source).toContain("nodeEnv: process.env.NODE_ENV");
    expect(source).toContain("standInFlag: process.env.SHAPER_CONTACT_STAND_IN");
    expect(source).toContain("standInChoice: undefined");
    expect(source).toContain("apiKey: process.env.RESEND_API_KEY");
  });
});

describe("planNotifier: what every sync is handed", () => {
  const RESEND = { kind: "resend", apiKey: "re-made-up-for-a-unit-test" } as const;

  function setUp(overrides: Partial<Parameters<typeof planNotifier>[0]> = {}) {
    const tasks: (() => Promise<void>)[] = [];
    const whoIs = vi.fn(async () => ({ name: "Jane Shaper", email: "jane@example.com" }));
    const send = vi.fn(async () => "sent" as const);
    const notify = planNotifier({ later: (task) => void tasks.push(task), delivery: () => RESEND, whoIs, nowMs: () => NOW_WINTER, send, ...overrides });
    return { notify, tasks, whoIs, send };
  }

  it("nothing is looked up and nothing is sent while the request is being answered: the work is handed on for afterwards", async () => {
    const { notify, tasks, whoIs, send } = setUp();
    expect(notify(NEW_PLAN, CUSTOMER)).toBeUndefined();
    expect(tasks).toHaveLength(1);
    expect(whoIs).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();

    await tasks[0]();
    expect(whoIs).toHaveBeenCalledExactlyOnceWith(CUSTOMER);
    expect(send).toHaveBeenCalledExactlyOnceWith(NEW_PLAN, { name: "Jane Shaper", email: "jane@example.com", stripeCustomerId: CUSTOMER }, { delivery: RESEND, nowMs: NOW_WINTER });
  });

  it("where no mail key is set nobody is looked up and nothing is sent", async () => {
    const { notify, tasks, whoIs, send } = setUp({ delivery: () => ({ kind: "none" }) });
    notify(NEW_PLAN, CUSTOMER);
    await tasks[0]();
    expect(whoIs).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("when the shaper cannot be looked up the note goes without their name and email", async () => {
    const { notify, tasks, send } = setUp({ whoIs: vi.fn(async () => Promise.reject(new Error("Clerk is down"))) });
    notify(NEW_PLAN, CUSTOMER);
    await tasks[0]();
    expect(send).toHaveBeenCalledExactlyOnceWith(NEW_PLAN, { name: null, email: null, stripeCustomerId: CUSTOMER }, { delivery: RESEND, nowMs: NOW_WINTER });
  });

  it("a send that throws, a delivery that cannot be read or a clock that fails: nothing is thrown, now or afterwards", async () => {
    const failing = [
      setUp({ send: vi.fn(async () => Promise.reject(new Error("the mail is down"))) }),
      setUp({
        delivery: () => {
          throw new Error("no settings");
        },
      }),
      setUp({
        nowMs: () => {
          throw new Error("no clock");
        },
      }),
    ];
    for (const { notify, tasks } of failing) {
      expect(() => notify(NEW_PLAN, CUSTOMER)).not.toThrow();
      await expect(tasks[0]()).resolves.toBeUndefined();
    }
  });

  it("where the work cannot be handed on for afterwards it is done straight away, and still nothing is thrown", async () => {
    const whoIs = vi.fn(async () => ({ name: null, email: null }));
    const send = vi.fn(async () => "sent" as const);
    const notify = planNotifier({
      later: () => {
        throw new Error("not inside a request");
      },
      delivery: () => RESEND,
      whoIs,
      nowMs: () => NOW_WINTER,
      send,
    });
    expect(() => notify(NEW_PLAN, CUSTOMER)).not.toThrow();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it("each change is its own note", async () => {
    const { notify, tasks, send } = setUp();
    notify(NEW_PLAN, CUSTOMER);
    notify({ kind: "cancelled", tier: "low", interval: "month", endsAt: ENDS }, CUSTOMER);
    for (const task of tasks) await task();
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("boundary: the plan note keeps to what lib/contact/ allows", () => {
  it("imports nothing from react, next or @clerk/, and nothing that reaches Stripe", () => {
    const source = readFileSync(new URL("./plan-notice.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/from\s+["'](react|next|@clerk\/)/);
    const imports = [...source.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    // Changed in the open by Phase 30 (plan 30-03): the price a note says is written by the one function that writes
    // every price on the site, so that file joins the list. It imports nothing itself.
    expect(imports.sort()).toEqual(
      ["./delivery", "./message", "./sign-up-notice", "@/lib/billing/plan-change", "@/lib/entitlements/tier-table", "@/lib/pricing/price-text"].sort(),
    );
  });

  it("logs nothing itself: the one line a failure writes is the sender's, with a status and an error's name", () => {
    const source = readFileSync(new URL("./plan-notice.ts", import.meta.url), "utf8");
    expect(source.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/console\./);
  });
});
