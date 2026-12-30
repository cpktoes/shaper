import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BILLING_COPY, REFUND_DAYS } from "@/lib/billing/billing-copy";
import { FIRST_PAYMENT_LEAD_MS } from "@/lib/billing/first-payment";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { FREE_MONTHS, HALF_PRICE_DAYS } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS } from "@/lib/entitlements/reader";
import { FEATURES, LIMITS, TIER_NAMES, TIER_PRICE_CENTS, type FeatureId } from "@/lib/entitlements/tier-table";
import { SLOTS, forbiddenPhrasesIn, planNameRuleBreaks, wordsOf } from "@/lib/launch/__fixtures__/words-page";
import { EARLY_USER_SENTENCE } from "@/lib/launch/launch-copy";
import { NO_LAUNCH_NOTICE } from "@/lib/launch/launch-day";
import { priceText } from "@/lib/pricing/price-text";
import { FAQ_FACTS, faqEntries, type FaqFacts } from "./faq-copy";
import { FAQ_LINKS, FAQ_ROUTE, faqTopLine } from "./faq-links";

/**
 * The FAQ page's words (Phase 31, LEGAL-03; T-31-25): each question and answer is the words page's own, and every
 * price, board number and count of days in it is the app's own.
 */

const ENTRIES = faqEntries();
/** One answer, by its number on the page, as one text. */
const answer = (number: number, facts?: FaqFacts) => faqEntries(facts)[number - 1].answer.join("\n");
const TWELVE = Array.from({ length: 12 }, (_, at) => at + 1);

describe("the twelve questions", () => {
  it("there are twelve", () => {
    expect(ENTRIES).toHaveLength(12);
  });

  it.each(TWELVE)("question %i and its answer are the words page's", (number) => {
    const { question, answer: lines } = ENTRIES[number - 1];
    expect([question, ...lines].join("\n")).toBe(wordsOf(`F${number}`));
  });

  it("no answer names a plan without the word plan, or holds the old rule for a plan bought in the free month", () => {
    for (const { question, answer: lines } of ENTRIES) {
      const text = [question, ...lines].join("\n");
      expect(planNameRuleBreaks(text), question).toEqual([]);
      expect(forbiddenPhrasesIn(text), question).toEqual([]);
    }
  });
});

describe("the numbers in the answers are the app's own", () => {
  it("answer 2 has the four normal prices, and no other price", () => {
    const { low, high } = TIER_PRICE_CENTS;
    expect(answer(2).match(/\$[\d.]*\d/g)).toEqual([low.month, low.year, high.month, high.year].map(priceText));
  });

  it("a changed table changes the answers with it", () => {
    const other: FaqFacts = {
      names: { free: "Alpha", low: "Bravo", high: "Charlie" },
      cents: { low: { month: 701, year: 7100 }, high: { month: 7200, year: 7300 } },
      limits: {
        free: { savedBoards: 74, privateBoards: 0 },
        low: { savedBoards: 75, privateBoards: 76 },
        high: { savedBoards: 77, privateBoards: 77 },
      },
      refundDays: 78,
      cardGraceDays: 79,
      halfPriceDays: 80,
    };
    expect(answer(1, other)).toContain("saves up to 74 boards");
    expect(answer(1, other)).toContain("saves up to 75 boards");
    expect(answer(1, other)).toContain("saves up to 77 boards");
    expect(answer(2, other).match(/\$[\d.]*\d/g)).toEqual(["$7.01", "$71", "$72", "$73"]);
    expect(answer(4, other)).toContain("the Alpha plan's 74");
    expect(answer(5, other)).toContain("within 78 days");
    expect(answer(5, other)).toContain("in those 78 days");
    expect(answer(6, other)).toContain("the first 80 days");
    expect(answer(7, other)).toContain("for 79 days");
    expect(answer(8, other)).toContain("the first 80 days");
    expect(answer(8, other)).toContain("the same 80 days");
    expect(answer(10, other)).toContain("up to 76 private");
    expect(answer(12, other)).toContain("within 78 days");
    // Nothing of the real table is left behind in any answer but the one that has a number of its own.
    const all = TWELVE.filter((number) => number !== 9).map((number) => answer(number, other)).join("\n");
    for (const name of Object.values(TIER_NAMES)) expect(all).not.toMatch(new RegExp(`\\b${name}\\b`));
    // The one digit no table holds is in a file type's own name.
    expect((all.replaceAll("3D", "").match(/\d[\d.]*/g) ?? []).filter((figure) => !figure.startsWith("7") && !figure.startsWith("80"))).toEqual([]);
  });

  it("the real ones are the app's constants", () => {
    expect(FAQ_FACTS).toEqual({
      names: TIER_NAMES,
      cents: TIER_PRICE_CENTS,
      limits: LIMITS,
      refundDays: REFUND_DAYS,
      cardGraceDays: CARD_GRACE_DAYS,
      halfPriceDays: HALF_PRICE_DAYS,
    });
    // "free for a month" and "your free month" are true only while this is 1.
    expect(FREE_MONTHS).toBe(1);
  });

  it("answers 1 and 10 give each plan only what the tier table gives it", () => {
    const [, low, high] = ENTRIES[0].answer;
    const named = (line: string, tier: "low" | "high", said: Record<string, FeatureId[]>) => {
      for (const [words, features] of Object.entries(said)) {
        expect(line).toContain(words);
        for (const feature of features) expect(FEATURES[feature], feature).toBe(tier);
      }
    };
    named(low, "low", { "full-size printing": ["full-size-printing"], "from a photo": ["photo-trace"], ".brd files, both exporting one and opening one": ["brd-export", "brd-open"] });
    named(high, "high", { "STEP and 3D .dxf": ["step-export", "dxf-export"], "One Long Sheet": ["long-sheet"], "your logo on order forms, in the 3D bay and in the Shop": ["branding", "shop-logo"] });
    expect(FEATURES["private-by-default"]).toBe("high");
    expect(LIMITS.free.privateBoards).toBe(0);
  });
});

describe("the answers a shaper leans on", () => {
  it("answer 3 names Your plan and its button by the app's own labels", () => {
    expect(answer(3)).toContain(`Open ${BILLING_COPY.yourPlan.label} from your account menu and press ${BILLING_COPY.yourPlan.buttons.cancel}.`);
  });

  it("answer 5 gives the site's own address", () => {
    expect(answer(5)).toContain(`Email ${CONTACT_ADDRESS} within`);
  });

  it("answer 8 opens with the one early-user sentence and names no price", () => {
    expect(answer(8).startsWith(`${EARLY_USER_SENTENCE} `)).toBe(true);
    expect(answer(8)).not.toContain("$");
  });

  it("answer 8 says nothing is charged for the lower plan before the free month ends, but for the last two hours the checkout charges at once in (D-08)", () => {
    expect(FIRST_PAYMENT_LEAD_MS).toBe(2 * 60 * 60 * 1000);
    expect(answer(8)).toContain(`Buy the ${TIER_NAMES.low} plan during your free month and nothing is charged before your free month ends, unless you buy in its last two hours.`);
    expect(answer(8)).toContain("Cancel before that first payment and you're never charged.");
  });

  it("answers 6 and 8 say the top plan is paid for the day it is bought or moved up to, and never that it opens with nothing paid (32-CONTEXT D-14)", () => {
    expect(answer(6)).toContain(`In your free month, you pay for the ${TIER_NAMES.high} plan the day you move up, and nothing is charged for the ${TIER_NAMES.low} plan.`);
    expect(answer(8)).toContain(`Buy the ${TIER_NAMES.high} plan and you pay that day, and it opens right away.`);
    for (const number of [6, 8]) expect(answer(number), String(number)).not.toMatch(/nothing to pay until|Buy during your free month|If it's the/);
  });
});

describe("the page's own lines and the links to it", () => {
  it.each([
    ["F0", FAQ_LINKS.heading],
    ["F0-TAB", FAQ_LINKS.pageTitle],
    ["PR4", FAQ_LINKS.link],
    ["PR5", FAQ_LINKS.footerLink],
    ["F-END", FAQ_LINKS.toPricing],
  ])("%s is the words page's", (key, line) => {
    expect(line).toBe(wordsOf(key));
  });

  it("the top line is F-TOP with the day, F-TOP-LATE once it has passed, and nothing with no notice", () => {
    const dates = { launchDay: SLOTS.launchDay, lastFreeDay: SLOTS.lastFreeDay, halfPriceDay: SLOTS.halfPriceDay };
    expect(faqTopLine({ kind: "dated", day: "2027-01-12", dates })).toBe(wordsOf("F-TOP"));
    expect(faqTopLine({ kind: "soon", day: "2027-01-12" })).toBe(wordsOf("F-TOP-LATE"));
    expect(faqTopLine(NO_LAUNCH_NOTICE)).toBeNull();
  });

  it("the page's address is /faq", () => {
    expect(FAQ_ROUTE).toBe("/faq");
  });
});

describe("what the two files import", () => {
  const importsOf = (file: string) =>
    [...readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8").matchAll(/^(import[\s\S]*?)from "([^"]+)";$/gm)].map((match) => match[2]);

  it("the links file takes the launch notice's type and nothing else, so nothing of the billing code follows it", () => {
    expect(importsOf("./faq-links.ts")).toEqual(["@/lib/launch/launch-day"]);
    expect(readFileSync(fileURLToPath(new URL("./faq-links.ts", import.meta.url)), "utf8")).toContain("import type { LaunchNotice }");
  });

  it("the answers file takes words and numbers a browser may load, never the server's files or Stripe's price list", () => {
    const imports = importsOf("./faq-copy.ts");
    expect(imports).toContain("@/lib/billing/billing-copy");
    expect(imports.filter((path) => /-server$|stripe|\/db\/|^next|^@clerk/.test(path))).toEqual([]);
  });
});
