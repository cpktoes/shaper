import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import {
  OFFERED_PLANS,
  agreementText,
  agreementTextOf,
  agreementWords,
  agreementWordsVersion,
  moveUpRenewalWords,
  moveUpText,
  moveUpWords,
  moveUpWordsVersion,
  priceWords,
  termsLineText,
  wordsMark,
  type OfferedPlan,
  type PlanInterval,
} from "./billing-copy";
import {
  EARLY_COPY,
  earlyAgreementText,
  earlyAgreementVersion,
  earlyAgreementWords,
  earlyMoveUpText,
  earlyMoveUpVersion,
  earlyMoveUpWords,
  replacesLowerPlanOf,
  type EarlyAgreementInput,
  type EarlyMoveUpInput,
} from "./early-copy";
import { PRICES } from "./stripe-catalog";

/**
 * The early user's words in the agreement window (Phase 30, plan 30-02; D-11, D-15, D-16). The words are evidence: what
 * is shown is what is stored, and their version is how the server knows which offer a yes was given to.
 *
 * No plan's name and no price is typed in this file: names come from the tier table, prices from the two price lists,
 * and each is written out by the one function that writes a price.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * The day the Terms of Service are dated, read from the real Terms page: every window names the Terms by it (Phase 30,
 * D-17). Never typed here. Two made-up days stand in where a test needs the day to change.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(join(REPO_ROOT, LEGAL_DOCUMENTS.terms.file), "utf8"))!;
const MADE_UP_DAY = "March 2, 2027";
const LATER_MADE_UP_DAY = "April 5, 2027";
/** Everything that is not a day as the Terms page writes one. */
const NOT_A_DAY = [null, undefined, "", "  ", "soon", "Mar 2, 2027", "[NOTICE DAY]"] as const;

/** The founders' price for a plan, from the price list: what the server hands an early user's page. */
const earlyCentsOf = (plan: OfferedPlan) => PRICES.find((price) => price.set === "founders" && price.tier === plan.tier && price.interval === plan.interval)!.cents;
const input = (plan: OfferedPlan, freeMonth: boolean, over: Partial<EarlyAgreementInput> = {}): EarlyAgreementInput => ({
  lookupKey: plan.lookupKey,
  earlyCents: earlyCentsOf(plan),
  usualCents: plan.cents,
  freeMonth,
  termsDay: TERMS_DAY,
  ...over,
});
const LOW_MONTH = OFFERED_PLANS.find((plan) => plan.tier === "low" && plan.interval === "month")!;
const ALL = OFFERED_PLANS.flatMap((plan) => [input(plan, true), input(plan, false)]);

describe("the lower plan by the month, for an early user in the free month", () => {
  const words = earlyAgreementWords(input(LOW_MONTH, true))!;
  const normal = agreementWords(LOW_MONTH.lookupKey, TERMS_DAY)!;
  const name = TIER_NAMES.low;
  const early = priceText(earlyCentsOf(LOW_MONTH));
  const usual = priceText(TIER_PRICE_CENTS.low.month);

  it("is titled as the normal window is", () => {
    expect(words.title).toBe(`Start your ${name} plan`);
    expect(words.title).toBe(normal.title);
  });

  it("says, in order: the early price beside the usual one and how long it lasts, that they pay today and the free month ends today, then that it renews and where to cancel, and the refund (D-23)", () => {
    expect(words.lines).toEqual([
      `${early} a month, plus tax where it applies. Half the usual ${usual}, for as long as your plan keeps running.`,
      "You pay today, and your free month ends today.",
      "Renews every month until you cancel. Cancel any time in Your plan.",
      "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
    ]);
    expect(words.lines.slice(2)).toEqual(normal.lines.slice(1));
    expect(words.lines).toHaveLength(normal.lines.length + 1);
  });

  it("the whole text that is stored, word for word (D-23)", () => {
    expect(earlyAgreementText(input(LOW_MONTH, true))).toBe(
      [
        `Start your ${name} plan`,
        `${early} a month, plus tax where it applies. Half the usual ${usual}, for as long as your plan keeps running.`,
        "You pay today, and your free month ends today.",
        "Renews every month until you cancel. Cancel any time in Your plan.",
        "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
        `Our Terms of Service, dated ${TERMS_DAY}, apply.`,
        "Email support@shaperassistant.com for a copy of this and our refund policy.",
        "I agree that my plan renews until I cancel, and I ask for it to start now.",
      ].join("\n"),
    );
    // After the free month the same text, without the one line about today.
    expect(earlyAgreementText(input(LOW_MONTH, false))).toBe(
      earlyAgreementText(input(LOW_MONTH, true))!
        .split("\n")
        .filter((line) => line !== "You pay today, and your free month ends today.")
        .join("\n"),
    );
  });

  it("by the year, the whole text that is stored, word for word (D-23)", () => {
    const LOW_YEAR = OFFERED_PLANS.find((plan) => plan.tier === "low" && plan.interval === "year")!;
    expect(earlyAgreementText(input(LOW_YEAR, true))).toBe(
      [
        `Start your ${name} plan`,
        `${priceText(earlyCentsOf(LOW_YEAR))} a year, plus tax where it applies. Half the usual ${priceText(TIER_PRICE_CENTS.low.year)}, for as long as your plan keeps running.`,
        "You pay today, and your free month ends today.",
        "Renews every year until you cancel. Cancel any time in Your plan.",
        "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
        `Our Terms of Service, dated ${TERMS_DAY}, apply.`,
        "Email support@shaperassistant.com for a copy of this and our refund policy.",
        "I agree that my plan renews until I cancel, and I ask for it to start now.",
      ].join("\n"),
    );
  });

  it("the free-month window is stored in at most six tenths of the words it had before the founder cut it (D-23)", () => {
    // 169 is the number of words that were stored for this very window before plan 30-10 (the lower plan by the month,
    // in the free month, as the code stood at commit be66c297), counted the same way: split at white space.
    const WORDS_BEFORE = 169;
    const count = (text: string) => text.split(/\s+/).filter((word) => word !== "").length;
    const now = count(earlyAgreementText(input(LOW_MONTH, true))!);
    // Eleven of them are the line on getting a copy by email, stored with a yes since D-25.
    expect(now).toBe(93);
    expect(now).toBeLessThanOrEqual(WORDS_BEFORE * 0.6);
    // Every plan's free-month window is the same length: only a price and "month" or "year" differ.
    for (const plan of OFFERED_PLANS) expect(count(earlyAgreementText(input(plan, true))!), plan.lookupKey).toBe(now);
  });

  it("the early price really is half the usual one, and the two are different sums on the screen", () => {
    expect(earlyCentsOf(LOW_MONTH) * 2).toBe(TIER_PRICE_CENTS.low.month);
    expect(early).not.toBe(usual);
    expect(words.lines[0]).toContain(early);
    expect(words.lines[0]).toContain(usual);
  });

  it("the line that names the Terms by their date is the normal window's own, under the sentences and not among them (D-17)", () => {
    expect(words.terms).toEqual(normal.terms);
    expect(termsLineText(words.terms)).toBe(`Our Terms of Service, dated ${TERMS_DAY}, apply.`);
    expect(words.lines).not.toContain(termsLineText(words.terms));
  });

  it("the box and both buttons are the normal window's own", () => {
    expect(words.tick).toBe("I agree that my plan renews until I cancel, and I ask for it to start now.");
    expect(words.tick).toBe(normal.tick);
    expect(words.go).toBe(normal.go);
    expect(words.cancel).toBe(normal.cancel);
  });
});

describe("every plan, in the free month and after it", () => {
  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: its own name, its own two prices and how often it is paid", (_key, plan) => {
    for (const freeMonth of [true, false]) {
      const words = earlyAgreementWords(input(plan, freeMonth))!;
      const normal = agreementWords(plan.lookupKey, TERMS_DAY)!;
      const period = plan.interval === "year" ? PRICING_COPY.aYear : PRICING_COPY.aMonth;
      expect(words.title).toBe(normal.title);
      expect(words.title).toBe(`Start your ${TIER_NAMES[plan.tier]} plan`);
      expect(words.lines[0]).toBe(`${priceText(earlyCentsOf(plan))} ${period}, plus tax where it applies. Half the usual ${priceText(plan.cents)}, for as long as your plan keeps running.`);
      // The price is said with the normal window's own price sentence, handed the early figure, and then the one early sentence.
      expect(words.lines[0]).toBe(`${priceWords(earlyCentsOf(plan), plan.interval)} ${EARLY_COPY.halfTheUsual(priceText(plan.cents))}`);
      // Every line after the price is the normal window's for this plan's own period, never typed again.
      expect(words.lines.slice(freeMonth ? 2 : 1)).toEqual(normal.lines.slice(1));
      expect(words.lines).toHaveLength(normal.lines.length + (freeMonth ? 1 : 0));
      if (freeMonth) expect(words.lines[1]).toBe(EARLY_COPY.chargedToday);
    }
  });

  it("the charged-today line is said only while the free month is in force, and only by exactly true", () => {
    for (const plan of OFFERED_PLANS) {
      expect(earlyAgreementWords(input(plan, true))!.lines).toContain(EARLY_COPY.chargedToday);
      expect(earlyAgreementWords(input(plan, false))!.lines).not.toContain(EARLY_COPY.chargedToday);
      for (const notTrue of [1, "true", {}, null, undefined]) {
        expect(earlyAgreementWords(input(plan, notTrue as never))!.lines, String(notTrue)).not.toContain(EARLY_COPY.chargedToday);
      }
    }
  });

  it("the normal window's price line is not among the words: nobody is shown two prices to agree to", () => {
    for (const said of ALL) expect(earlyAgreementWords(said)!.lines).not.toContain(agreementWords(said.lookupKey, TERMS_DAY)!.lines[0]);
  });

  // Changed in the open by plan 30-06 (D-17): the words now name the Terms of Service by their date. That one date is
  // the Terms' own, a text read from their page and the same for everybody, so the rule still holds for every other
  // sentence and the words are still the same in every time zone.
  it("the one date in the words is the day the Terms are dated, in its own line, so the words are the same in every time zone", () => {
    const months = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d|\b20\d\d\b|\d{1,2}\/\d{1,2}/;
    for (const said of ALL) {
      const words = earlyAgreementWords(said)!;
      for (const sentence of [words.title, ...words.lines, words.tick]) expect(sentence).not.toMatch(months);
      expect(earlyAgreementText(said)!.split("\n").filter((line) => months.test(line))).toEqual([`Our Terms of Service, dated ${TERMS_DAY}, apply.`]);
    }
  });

  it("no sentence promises a price that never changes, suggests a board is taken away, or calls the shaper a founder (D-16)", () => {
    for (const said of ALL) {
      const text = earlyAgreementText(said)!;
      expect(text).not.toMatch(/guarantee|locked in|for life|never go up|price lock|forever|always be|will never/i);
      expect(text).not.toMatch(/delet|remov|taken away|lose your|lost/i);
      expect(text).not.toMatch(/found(er|ing)/i);
      expect(text).not.toMatch(/\u2014/);
      // Changed in the open by plan 30-10 (D-23): the price line now says "Half the usual" in place of "the early user's price".
      expect(text).toMatch(/Half the usual \$[\d.,]+, for as long as your plan keeps running\./);
      // What a plan that ends and is started again costs is in the Terms of Service, not here.
      expect(text).not.toMatch(/started again|may be at the usual price/);
    }
  });
});

describe("words that can't be said truthfully are not said", () => {
  it.each([
    ["a founders' key as the plan", { lookupKey: "founders_low_month" }],
    ["a plan that is not on offer", { lookupKey: "low_week" }],
    ["no plan", { lookupKey: undefined }],
    ["an early price that is not half the usual one", { earlyCents: earlyCentsOf(LOW_MONTH) + 1 }],
    ["an early price equal to the usual one", { earlyCents: LOW_MONTH.cents }],
    ["an early price of nothing", { earlyCents: 0, usualCents: 0 }],
    ["a price that is not a whole number of cents", { earlyCents: 1.5, usualCents: 3 }],
    ["a price that is text", { earlyCents: "300" as unknown as number }],
    ["no usual price", { usualCents: Number.NaN }],
    ...NOT_A_DAY.map((day) => [`${JSON.stringify(day) ?? "undefined"} for the day the Terms are dated`, { termsDay: day }] as [string, Partial<EarlyAgreementInput>]),
  ] as [string, Partial<EarlyAgreementInput>][])("%s: no words, no text and no version", (_name, over) => {
    for (const freeMonth of [true, false]) {
      const said = input(LOW_MONTH, freeMonth, over);
      expect(earlyAgreementWords(said)).toBeNull();
      expect(earlyAgreementText(said)).toBeNull();
      expect(earlyAgreementVersion(said)).toBeNull();
    }
  });
});

describe("the version is the proof of which words were shown (D-15, T-30-06)", () => {
  it("the stored text is the title, each line, the terms line, how to get a copy by email and the box's label, a line each, and the version is that text's own mark", () => {
    for (const said of ALL) {
      const words = earlyAgreementWords(said)!;
      expect(earlyAgreementText(said)).toBe([words.title, ...words.lines, `Our Terms of Service, dated ${TERMS_DAY}, apply.`, "Email support@shaperassistant.com for a copy of this and our refund policy.", words.tick].join("\n"));
      expect(earlyAgreementText(said)).toBe(agreementTextOf(words));
      expect(earlyAgreementVersion(said)).toBe(wordsMark(earlyAgreementText(said)!));
      expect(earlyAgreementVersion(said)).toMatch(/^[0-9a-f]{16}$/);
    }
  });

  it("the eight early versions are eight different ones, none is the normal words' and none is a move up's", () => {
    const versions = ALL.map((said) => earlyAgreementVersion(said)!);
    expect(new Set(versions).size).toBe(8);
    expect(versions).not.toContain(agreementWordsVersion(TERMS_DAY));
    for (const plan of OFFERED_PLANS) expect(versions).not.toContain(wordsMark(agreementText(plan.lookupKey, TERMS_DAY)!));
    for (const interval of ["month", "year"] as const) expect(versions).not.toContain(moveUpWordsVersion(interval, "Jan 20, 2027", TERMS_DAY));
  });

  it("it changes with the day the Terms are dated, for every plan, with and without the free-month sentence (D-17)", () => {
    for (const said of ALL) {
      const versions = [TERMS_DAY, MADE_UP_DAY, LATER_MADE_UP_DAY].map((termsDay) => earlyAgreementVersion({ ...said, termsDay }));
      expect(new Set(versions).size).toBe(3);
      expect(earlyAgreementText({ ...said, termsDay: MADE_UP_DAY })!.split("\n")).toContain(`Our Terms of Service, dated ${MADE_UP_DAY}, apply.`);
      // Nothing but the terms line follows the day.
      expect({ ...earlyAgreementWords({ ...said, termsDay: MADE_UP_DAY })!, terms: null }).toEqual({ ...earlyAgreementWords({ ...said, termsDay: LATER_MADE_UP_DAY })!, terms: null });
    }
  });

  it("it differs with and without the free-month sentence, for every plan", () => {
    for (const plan of OFFERED_PLANS) expect(earlyAgreementVersion(input(plan, true))).not.toBe(earlyAgreementVersion(input(plan, false)));
  });

  it("it is the same every time it is worked out from the same words", () => {
    for (const said of ALL) expect(earlyAgreementVersion({ ...said })).toBe(earlyAgreementVersion(said));
  });

  it("it changes when a word does: a letter, a price, a full stop", () => {
    for (const said of ALL) {
      const text = earlyAgreementText(said)!;
      const version = earlyAgreementVersion(said)!;
      for (const changed of [text.replace("Half the usual", "Half of the usual"), text.replace("keeps running", "keeps on running"), `${text}.`, text.replace(priceText(said.earlyCents), priceText(said.earlyCents + 1)), text.toUpperCase()]) {
        expect(changed).not.toBe(text);
        expect(wordsMark(changed)).not.toBe(version);
      }
    }
  });
});

describe("the sentence for a price that changed under an open window", () => {
  it("names the day it is handed as the last day for half price and says to read the new price, in plain words (D-23)", () => {
    expect(EARLY_COPY.priceChanged("Mar 5, 2027")).toBe("The last day for half price was Mar 5, 2027. Read the new price, then tick the box to go on.");
    expect(EARLY_COPY.priceChanged("THE-DAY")).toBe("The last day for half price was THE-DAY. Read the new price, then tick the box to go on.");
    // It opens with the very sentence a late move up carries, typed once.
    expect(EARLY_COPY.priceChanged("THE-DAY").startsWith(`${EARLY_COPY.halfPriceEnded("THE-DAY")} `)).toBe(true);
  });

  it("is a function of what it is handed: it types no day, no price and no plan's name", () => {
    const bare = EARLY_COPY.priceChanged("");
    expect(bare).not.toMatch(/\d/);
    expect(bare).not.toMatch(/\$/);
    for (const name of Object.values(TIER_NAMES)) expect(bare).not.toMatch(new RegExp(`\\b${name}\\b`));
  });

  it("promises nothing about what a price will be, and calls nobody a founder", () => {
    const said = EARLY_COPY.priceChanged("THE-DAY");
    expect(said).not.toMatch(/guarantee|locked in|for life|never go up|price lock|forever|always be|will never/i);
    expect(said).not.toMatch(/found(er|ing)/i);
    expect(said).not.toMatch(/\u2014/);
  });

  it("is not one of the words a shaper agrees to: it changes no version", () => {
    for (const said of ALL) {
      expect(earlyAgreementText(said)!).not.toContain("The last day for half price");
      expect(earlyAgreementText(said)!).not.toContain("Read the new price");
    }
  });
});

describe("an early user's move up (plan 30-04, D-10)", () => {
  const RENEWS = "Jan 20, 2027";
  const LAST_DAY = "Mar 5, 2027";
  const INTERVALS: readonly PlanInterval[] = ["month", "year"];
  const name = TIER_NAMES.high;
  /** The higher plan at half price, from the price list, and at its usual price, from the tier table. */
  const halfOf = (interval: PlanInterval) => PRICES.find((price) => price.set === "founders" && price.tier === "high" && price.interval === interval)!.cents;
  const usualOf = (interval: PlanInterval) => TIER_PRICE_CENTS.high[interval];
  const half = (interval: PlanInterval, over: Partial<EarlyMoveUpInput> = {}): EarlyMoveUpInput => ({
    interval,
    renewsOn: RENEWS,
    cents: halfOf(interval),
    usualCents: usualOf(interval),
    halfPriceLastDay: null,
    termsDay: TERMS_DAY,
    ...over,
  });
  const late = (interval: PlanInterval, over: Partial<EarlyMoveUpInput> = {}): EarlyMoveUpInput => ({
    interval,
    renewsOn: RENEWS,
    cents: usualOf(interval),
    usualCents: usualOf(interval),
    halfPriceLastDay: LAST_DAY,
    termsDay: TERMS_DAY,
    ...over,
  });
  const PERIOD: Record<PlanInterval, string> = { month: PRICING_COPY.aMonth, year: PRICING_COPY.aYear };
  const EVERY: Record<PlanInterval, string> = { month: "every month", year: "every year" };

  it.each(INTERVALS)("inside the 60 days, by the %s, word for word: the renewal line names the half price, and the line straight after it says it is half the usual one (D-23)", (interval) => {
    const words = earlyMoveUpWords(half(interval))!;
    const normal = moveUpWords(interval, RENEWS, TERMS_DAY);
    expect(words.lines).toEqual([
      "You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.",
      `From ${RENEWS} it is ${priceText(halfOf(interval))} ${PERIOD[interval]}, plus tax where it applies. Renews ${EVERY[interval]} until you cancel. Cancel any time in Your plan.`,
      `Half the usual ${priceText(usualOf(interval))}, for as long as your plan keeps running.`,
      "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
    ]);
    expect(earlyMoveUpText(half(interval))).toBe(
      [`Move up to the ${name} plan`, ...words.lines, `Our Terms of Service, dated ${TERMS_DAY}, apply.`, "Email support@shaperassistant.com for a copy of this and our refund policy.", `I agree that my ${name} plan renews until I cancel, and I ask for it to start now.`].join("\n"),
    );
    // The renewal line is the normal move's own, handed the half price; every other line, the title, the box and both
    // buttons are the normal move's own, with the one early sentence added straight after the price.
    expect(words.lines[1]).toBe(moveUpRenewalWords(interval, RENEWS, halfOf(interval)));
    expect(words.lines[2]).toBe(EARLY_COPY.halfTheUsual(priceText(usualOf(interval))));
    expect([words.lines[0], ...words.lines.slice(3)]).toEqual([normal.lines[0], ...normal.lines.slice(2)]);
    expect(words.lines).toHaveLength(normal.lines.length + 1);
    expect({ title: words.title, tick: words.tick, go: words.go, cancel: words.cancel }).toEqual({ title: normal.title, tick: normal.tick, go: normal.go, cancel: normal.cancel });
    // Nobody is shown two prices to agree to: the usual one is named only as what the half price is half of.
    expect(words.lines).not.toContain(normal.lines[1]);
    expect(halfOf(interval) * 2).toBe(usualOf(interval));
  });

  it.each(INTERVALS)("after the 60 days, by the %s, word for word: the normal move's words whole, with the last day for half price said straight before the price (D-23)", (interval) => {
    const words = earlyMoveUpWords(late(interval))!;
    const normal = moveUpWords(interval, RENEWS, TERMS_DAY);
    expect(words.lines).toEqual([
      "You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.",
      `The last day for half price was ${LAST_DAY}.`,
      `From ${RENEWS} it is ${priceText(usualOf(interval))} ${PERIOD[interval]}, plus tax where it applies. Renews ${EVERY[interval]} until you cancel. Cancel any time in Your plan.`,
      "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
    ]);
    expect(earlyMoveUpText(late(interval))).toBe(
      [`Move up to the ${name} plan`, ...words.lines, `Our Terms of Service, dated ${TERMS_DAY}, apply.`, "Email support@shaperassistant.com for a copy of this and our refund policy.", `I agree that my ${name} plan renews until I cancel, and I ask for it to start now.`].join("\n"),
    );
    expect(words.lines).toEqual([normal.lines[0], EARLY_COPY.halfPriceEnded(LAST_DAY), ...normal.lines.slice(1)]);
    expect({ title: words.title, tick: words.tick, go: words.go, cancel: words.cancel }).toEqual({ title: normal.title, tick: normal.tick, go: normal.go, cancel: normal.cancel });
    // No half price is named anywhere: it is not what is charged.
    expect(earlyMoveUpText(late(interval))!).not.toContain(priceText(halfOf(interval)));
    expect(earlyMoveUpText(late(interval))!).not.toMatch(/Half the usual/);
  });

  it("the renewal day and the last day are written as they are handed in, so the server writes both for where the shaper is", () => {
    expect(earlyMoveUpText(half("month", { renewsOn: "Feb 2, 2031" }))!).toContain("From Feb 2, 2031 it is ");
    expect(earlyMoveUpText(late("month", { halfPriceLastDay: "Apr 9, 2031" }))!).toContain("The last day for half price was Apr 9, 2031.");
  });

  it.each([
    ["a half price that is not half the usual one", half("month", { cents: halfOf("month") + 1 })],
    ["the usual price handed in as the half one", half("month", { cents: usualOf("month") })],
    ["a late move at a price that is not the usual one", late("month", { cents: halfOf("month") })],
    ["a late move with no day to name", late("month", { halfPriceLastDay: "  " })],
    ["a usual price the normal move does not name", half("month", { cents: 100, usualCents: 200 })],
    ["the lower plan's two prices", half("month", { cents: TIER_PRICE_CENTS.low.month / 2, usualCents: TIER_PRICE_CENTS.low.month })],
    ["the other period's prices", half("month", { cents: halfOf("year"), usualCents: usualOf("year") })],
    ["a price that is not a whole number of cents", half("month", { cents: 7.5, usualCents: 15 })],
    ["no price at all", half("month", { cents: 0, usualCents: 0 })],
    ["no renewal day", half("month", { renewsOn: "" })],
    ["a period that is neither", half("month", { interval: "week" as PlanInterval })],
    ...NOT_A_DAY.flatMap((day) => [
      [`a half-price move with ${JSON.stringify(day) ?? "undefined"} for the day the Terms are dated`, half("month", { termsDay: day })] as [string, EarlyMoveUpInput],
      [`a late move with ${JSON.stringify(day) ?? "undefined"} for the day the Terms are dated`, late("year", { termsDay: day })] as [string, EarlyMoveUpInput],
    ]),
  ] as [string, EarlyMoveUpInput][])("words that can't be said truthfully are not said: %s", (_name, said) => {
    expect(earlyMoveUpWords(said)).toBeNull();
    expect(earlyMoveUpText(said)).toBeNull();
    expect(earlyMoveUpVersion(said)).toBeNull();
  });

  it("the terms line and the words beside the box are the normal move's own, and the version changes with the day the Terms are dated (D-17, D-18)", () => {
    for (const said of [...INTERVALS.map((interval) => half(interval)), ...INTERVALS.map((interval) => late(interval))]) {
      const words = earlyMoveUpWords(said)!;
      const normal = moveUpWords(said.interval, RENEWS, TERMS_DAY);
      expect(words.terms).toEqual(normal.terms);
      expect(termsLineText(words.terms)).toBe(`Our Terms of Service, dated ${TERMS_DAY}, apply.`);
      expect(words.tick).toBe(`I agree that my ${name} plan renews until I cancel, and I ask for it to start now.`);
      const versions = [TERMS_DAY, MADE_UP_DAY, LATER_MADE_UP_DAY].map((termsDay) => earlyMoveUpVersion({ ...said, termsDay }));
      expect(new Set(versions).size).toBe(3);
    }
  });

  it("the stored text is the title, each line, the terms line, how to get a copy by email and the box's label, a line each, and the version is that text's own mark", () => {
    for (const said of [...INTERVALS.map((interval) => half(interval)), ...INTERVALS.map((interval) => late(interval))]) {
      const words = earlyMoveUpWords(said)!;
      expect(earlyMoveUpText(said)).toBe([words.title, ...words.lines, `Our Terms of Service, dated ${TERMS_DAY}, apply.`, "Email support@shaperassistant.com for a copy of this and our refund policy.", words.tick].join("\n"));
      expect(earlyMoveUpText(said)).toBe(agreementTextOf(words));
      expect(earlyMoveUpVersion(said)).toBe(wordsMark(earlyMoveUpText(said)!));
    }
  });

  it("each move's version is its own: the half-price one, the late one and the normal one differ, by the month and by the year, and none is a first purchase's", () => {
    const versions = [
      ...INTERVALS.map((interval) => earlyMoveUpVersion(half(interval))!),
      ...INTERVALS.map((interval) => earlyMoveUpVersion(late(interval))!),
      ...INTERVALS.map((interval) => moveUpWordsVersion(interval, RENEWS, TERMS_DAY)),
    ];
    expect(new Set(versions).size).toBe(6);
    expect(versions).not.toContain(agreementWordsVersion(TERMS_DAY));
    for (const said of ALL) expect(versions).not.toContain(earlyAgreementVersion(said));
    // It changes with the renewal day and with the day half price ended, and with nothing else left the same.
    expect(earlyMoveUpVersion(half("month", { renewsOn: "Jan 21, 2027" }))).not.toBe(earlyMoveUpVersion(half("month")));
    expect(earlyMoveUpVersion(late("month", { halfPriceLastDay: "Mar 6, 2027" }))).not.toBe(earlyMoveUpVersion(late("month")));
    expect(earlyMoveUpVersion(half("month"))).toBe(earlyMoveUpVersion(half("month")));
    expect(moveUpText("month", RENEWS, TERMS_DAY)).not.toBe(earlyMoveUpText(half("month")));
  });

  it("no sentence promises a price that never changes, suggests a board is taken away, or calls the shaper a founder (D-16)", () => {
    for (const said of [...INTERVALS.map((interval) => half(interval)), ...INTERVALS.map((interval) => late(interval))]) {
      const text = earlyMoveUpText(said)!;
      expect(text).not.toMatch(/guarantee|locked in|for life|never go up|price lock|forever|always be|will never/i);
      expect(text).not.toMatch(/delet|remov|taken away|lose your|lost/i);
      expect(text).not.toMatch(/found(er|ing)/i);
      expect(text).not.toMatch(/\u2014/);
    }
  });

  it("the two sentences are functions of what they are handed: they type no day, no price and no plan's name", () => {
    const bare = `${EARLY_COPY.halfTheUsual("")} ${EARLY_COPY.halfPriceEnded("")}`;
    expect(bare).not.toMatch(/\$\s?\d|\b20\d\d\b/);
    for (const tier of Object.values(TIER_NAMES)) expect(bare).not.toMatch(new RegExp(`\\b${tier}\\b`));
    // The first purchase's price line ends in the very same sentence, typed once.
    for (const plan of OFFERED_PLANS) expect(earlyAgreementWords(input(plan, false))!.lines[0].endsWith(` ${EARLY_COPY.halfTheUsual(priceText(plan.cents))}`)).toBe(true);
  });
});

describe("when the first payment is, by plan: a plan bought in the free month (plan 30-11, D-24; plan 32-10, 32-CONTEXT D-14)", () => {
  const { low: LOWER, high: TOP } = TIER_NAMES;
  const FIRST_DAY = "Feb 5, 2027";
  const OTHER_DAY = "Feb 6, 2027";
  const LOWER_PLANS = OFFERED_PLANS.filter((plan) => plan.tier === "low");
  const TOP_PLANS = OFFERED_PLANS.filter((plan) => plan.tier === "high");
  /** The words beside the box in the normal window: that the plan starts now. */
  const START_NOW_TICK = "I agree that my plan renews until I cancel, and I ask for it to start now.";
  /**
   * Bought in the free month with its end well ahead; in the free month's last two hours; after it. Well ahead, the
   * plan the free month gives waits for that end and its words name the day; the plan above it is paid for today and
   * its words name no day (32-CONTEXT D-14).
   */
  const waiting = (plan: OfferedPlan, day: string = FIRST_DAY) => (plan.tier === "low" ? input(plan, true, { firstPaymentDay: day }) : input(plan, true, { paysToday: true }));
  const lastHours = (plan: OfferedPlan) => input(plan, true);
  const after = (plan: OfferedPlan) => input(plan, false);

  it("there are two plans of each kind, by the month and by the year", () => {
    expect(LOWER_PLANS.map((plan) => plan.interval).sort()).toEqual(["month", "year"]);
    expect(TOP_PLANS.map((plan) => plan.interval).sort()).toEqual(["month", "year"]);
  });

  it.each(LOWER_PLANS.map((plan) => [plan.lookupKey, plan] as const))("W1 and W3, %s: nothing is paid today, the plan starts on the day, and the box asks for it to start on that day", (_key, plan) => {
    const words = earlyAgreementWords(waiting(plan))!;
    expect(words.lines[1]).toBe("You pay nothing today. Your plan starts Feb 5, 2027, when your free month ends.");
    expect(words.lines[1]).toBe(EARLY_COPY.payNothingToday(FIRST_DAY));
    expect(words.tick).toBe("I agree that my plan renews until I cancel, and I ask for it to start on Feb 5, 2027.");
    expect(words.tick).toBe(EARLY_COPY.startOnDay(FIRST_DAY));
    // Nothing else moved: the price line before it, and every line after it, are the last two hours' own.
    const today = earlyAgreementWords(lastHours(plan))!;
    expect([words.lines[0], ...words.lines.slice(2)]).toEqual([today.lines[0], ...today.lines.slice(2)]);
    expect({ ...words, lines: [], tick: "" }).toEqual({ ...today, lines: [], tick: "" });
    expect(words.lines).not.toContain(EARLY_COPY.chargedToday);
  });

  it.each(TOP_PLANS.map((plan) => [plan.lookupKey, plan] as const))("W2 and W4, %s: they pay today, the plan opens right away, no day is named, and the box still asks for it to start now", (_key, plan) => {
    const words = earlyAgreementWords(waiting(plan))!;
    expect(words.lines[1]).toBe(`You pay today, and the ${TOP} plan opens right away.`);
    expect(words.lines[1]).toBe(EARLY_COPY.payTodayOpens(TOP));
    expect(agreementTextOf(words)).not.toMatch(/nothing today|first payment is|Feb 5, 2027/i);
    // A day can't be handed in for this plan: it never waits, so no words are built at all.
    for (const freeMonth of [true, false]) expect(earlyAgreementWords(input(plan, freeMonth, { firstPaymentDay: FIRST_DAY }))).toBeNull();
    // Only exactly true says it.
    for (const paysToday of [false, undefined, "yes", 1]) expect(earlyAgreementWords(input(plan, true, { paysToday: paysToday as never }))).toEqual(earlyAgreementWords(lastHours(plan)));
    expect(words.tick).toBe(START_NOW_TICK);
    expect(words.tick).toBe(agreementWords(plan.lookupKey, TERMS_DAY)!.tick);
    const today = earlyAgreementWords(lastHours(plan))!;
    expect([words.lines[0], ...words.lines.slice(2)]).toEqual([today.lines[0], ...today.lines.slice(2)]);
    expect({ ...words, lines: [] }).toEqual({ ...today, lines: [] });
    // Never the lower plan's line: this plan is not the one the free month gives, so it does not "start" later.
    expect(words.lines).not.toContain(EARLY_COPY.payNothingToday(FIRST_DAY));
    expect(words.lines).not.toContain(EARLY_COPY.chargedToday);
    expect(words.lines[1]).not.toContain(LOWER);
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("W5, %s in the free month's last two hours: they pay today and the free month ends today, and the box asks for it to start now", (_key, plan) => {
    const words = earlyAgreementWords(lastHours(plan))!;
    expect(words.lines[1]).toBe("You pay today, and your free month ends today.");
    expect(words.tick).toBe(START_NOW_TICK);
    expect(words.lines.join(" ")).not.toMatch(/You pay nothing today/);
  });

  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s after the free month says none of the three, and the box asks for it to start now", (_key, plan) => {
    const words = earlyAgreementWords(after(plan))!;
    expect(words.lines.join(" ")).not.toMatch(/You pay nothing today|You pay today|free month/);
    expect(words.tick).toBe(START_NOW_TICK);
  });

  it("the two sentences are functions of what they are handed: they type no day and no plan's name", () => {
    expect(EARLY_COPY.payNothingToday("the day")).toBe("You pay nothing today. Your plan starts the day, when your free month ends.");
    expect(EARLY_COPY.payTodayOpens("Any")).toBe("You pay today, and the Any plan opens right away.");
    expect(EARLY_COPY.startOnDay("the day")).toBe("I agree that my plan renews until I cancel, and I ask for it to start on the day.");
    for (const line of [EARLY_COPY.payNothingToday(""), EARLY_COPY.payTodayOpens(""), EARLY_COPY.startOnDay("")]) {
      expect(line).not.toMatch(/\b20\d\d\b/);
      for (const name of Object.values(TIER_NAMES)) expect(line).not.toContain(name);
    }
  });

  it("the day is written as it is handed in, so the server writes it for where the shaper is", () => {
    for (const plan of LOWER_PLANS) {
      const words = earlyAgreementWords(waiting(plan, OTHER_DAY))!;
      expect(words.lines[1]).toContain(OTHER_DAY);
      expect(agreementTextOf(words)).not.toContain(FIRST_DAY);
    }
  });

  it("a day handed in is the only thing that says the first payment waits: with one, the pay-today line is never said", () => {
    for (const plan of OFFERED_PLANS) {
      if (plan.tier === "low") for (const freeMonth of [true, false]) expect(earlyAgreementWords(input(plan, freeMonth, { firstPaymentDay: FIRST_DAY }))!.lines, plan.lookupKey).not.toContain(EARLY_COPY.chargedToday);
      // The pay-today line of the plan above it stands in the charged-today line's place too.
      else for (const freeMonth of [true, false]) expect(earlyAgreementWords(input(plan, freeMonth, { paysToday: true }))!.lines, plan.lookupKey).not.toContain(EARLY_COPY.chargedToday);
      // Left out and null are the same: no first payment waits.
      expect(earlyAgreementWords(input(plan, true, { firstPaymentDay: null }))).toEqual(earlyAgreementWords(lastHours(plan)));
      expect(earlyAgreementWords(input(plan, true, { firstPaymentDay: undefined }))).toEqual(earlyAgreementWords(lastHours(plan)));
    }
  });

  it.each(["", " ", "\n", 5, {}, false])("the words cannot be built for a day that is empty or is not a text (%j): nothing is said, stored or sold", (day) => {
    for (const plan of OFFERED_PLANS) {
      const said = input(plan, true, { firstPaymentDay: day as never });
      expect(earlyAgreementWords(said), plan.lookupKey).toBeNull();
      expect(earlyAgreementText(said), plan.lookupKey).toBeNull();
      expect(earlyAgreementVersion(said), plan.lookupKey).toBeNull();
    }
  });

  it("the version differs between every pair of states: after the free month, its last two hours, and in the month (a first payment on one day and on another for the lower plan; paid today, with and without taking a lower plan's place, for the top one), for each of the four plans", () => {
    const states = OFFERED_PLANS.flatMap((plan) => [
      after(plan),
      lastHours(plan),
      waiting(plan),
      plan.tier === "low" ? waiting(plan, OTHER_DAY) : input(plan, true, { paysToday: true, replacesLowerPlan: true }),
    ]);
    const versions = states.map((said) => earlyAgreementVersion(said)!);
    expect(versions).toHaveLength(16);
    expect(new Set(versions).size).toBe(16);
    for (const version of versions) expect(version).toMatch(/^[0-9a-f]{16}$/);
    // None is the normal words' version, so a yes to the normal words is never taken for any of these.
    expect(versions).not.toContain(agreementWordsVersion(TERMS_DAY));
    for (const plan of OFFERED_PLANS) expect(versions).not.toContain(wordsMark(agreementText(plan.lookupKey, TERMS_DAY)!));
  });

  it("what is stored is what was shown: the text carries the line and the words beside the box, and the version is that text's mark", () => {
    for (const plan of OFFERED_PLANS) {
      const said = waiting(plan);
      const words = earlyAgreementWords(said)!;
      expect(earlyAgreementText(said)).toBe(agreementTextOf(words));
      expect(earlyAgreementText(said)!.split("\n")).toContain(words.lines[1]);
      expect(earlyAgreementText(said)!.split("\n").at(-1)).toBe(words.tick);
      expect(earlyAgreementVersion(said)).toBe(wordsMark(earlyAgreementText(said)!));
    }
  });

  it("no sentence promises a price that never changes or calls the shaper a founder, and a plan's name is followed by the word plan", () => {
    for (const plan of OFFERED_PLANS) {
      const text = earlyAgreementText(waiting(plan))!;
      expect(text).not.toMatch(/guarantee|locked[ -]in|for life|never go(?:es)? up|same price|price lock|forever|never change/i);
      expect(text).not.toMatch(/founder/i);
      expect(text).not.toMatch(/\u2014|\u2013/);
      for (const name of Object.values(TIER_NAMES)) expect(text).not.toMatch(new RegExp(`\\b${name}\\b(?! [Pp]lan\\b)`));
    }
  });
});

describe("the top plan takes the lower plan's place, when the lower one was bought in the free month and not yet charged (plan 30-12; plan 32-10, D-14)", () => {
  const { low: LOWER, high: TOP } = TIER_NAMES;
  const FIRST_DAY = "Feb 5, 2027";
  const LOWER_PLANS = OFFERED_PLANS.filter((plan) => plan.tier === "low");
  const TOP_PLANS = OFFERED_PLANS.filter((plan) => plan.tier === "high");
  /** The sentence as the founder's page writes it. */
  const W6 = `This takes the place of your ${LOWER} plan. Nothing was charged for it.`;
  /** In the free month with its end well ahead: the top plan is paid for today, and the lower plan's first payment waits. */
  const waiting = (plan: OfferedPlan, over: Partial<EarlyAgreementInput> = {}) => input(plan, false, plan.tier === "high" ? { paysToday: true, ...over } : { firstPaymentDay: FIRST_DAY, ...over });

  it("the sentence is built from the lower plan's name, from the tier table", () => {
    expect(EARLY_COPY.takesPlaceOf(LOWER)).toBe(W6);
  });

  it.each(TOP_PLANS.map((plan) => [plan.lookupKey, plan] as const))("W6, %s: it goes straight after the line that says they pay today and the plan opens right away, and nothing else moves", (_key, plan) => {
    const without = earlyAgreementWords(waiting(plan))!;
    const words = earlyAgreementWords(waiting(plan, { replacesLowerPlan: true }))!;
    expect(words.lines[1]).toBe(EARLY_COPY.payTodayOpens(TOP));
    expect(words.lines[2]).toBe(W6);
    expect([...words.lines.slice(0, 2), ...words.lines.slice(3)]).toEqual(without.lines);
    expect({ ...words, lines: [] }).toEqual({ ...without, lines: [] });
    // The stored text carries it, and the version is its own.
    expect(earlyAgreementText(waiting(plan, { replacesLowerPlan: true }))!.split("\n")).toContain(W6);
    expect(earlyAgreementVersion(waiting(plan, { replacesLowerPlan: true }))).not.toBe(earlyAgreementVersion(waiting(plan)));
  });

  it.each(LOWER_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s can't be said to take the lower plan's place: no words are built", (_key, plan) => {
    expect(earlyAgreementWords(waiting(plan, { replacesLowerPlan: true }))).toBeNull();
    expect(earlyAgreementText(waiting(plan, { replacesLowerPlan: true }))).toBeNull();
    expect(earlyAgreementVersion(waiting(plan, { replacesLowerPlan: true }))).toBeNull();
  });

  it.each(TOP_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s without the line that they pay today and it opens right away (the free month's last two hours, or no free month): no words are built", (_key, plan) => {
    for (const freeMonth of [true, false]) {
      expect(earlyAgreementWords(input(plan, freeMonth, { replacesLowerPlan: true }))).toBeNull();
      expect(earlyAgreementWords(input(plan, freeMonth, { replacesLowerPlan: true, firstPaymentDay: null }))).toBeNull();
    }
  });

  it("who is told so: a press for the top plan, with a first payment that waits, by a shaper whose own first payment is for the lower plan", () => {
    // The server asks this of its own record and the window of what the page was handed: one rule for both.
    expect(replacesLowerPlanOf("high", true, "low")).toBe(true);
    // The lower plan again, a first payment that can no longer wait, or a shaper whose waiting plan is not the lower one.
    expect(replacesLowerPlanOf("low", true, "low")).toBe(false);
    expect(replacesLowerPlanOf("high", false, "low")).toBe(false);
    for (const held of ["high", null, undefined, "", "free", true, 1]) expect(replacesLowerPlanOf("high", true, held), String(held)).toBe(false);
  });

  it("only exactly true says it: left out, false or anything else, the words are the ones without it", () => {
    for (const plan of OFFERED_PLANS) {
      const without = earlyAgreementWords(waiting(plan));
      expect(earlyAgreementWords(waiting(plan, { replacesLowerPlan: false }))).toEqual(without);
      expect(earlyAgreementWords(waiting(plan, { replacesLowerPlan: undefined }))).toEqual(without);
      expect(earlyAgreementWords(waiting(plan, { replacesLowerPlan: "yes" as unknown as boolean }))).toEqual(without);
      expect(without!.lines).not.toContain(W6);
    }
  });
});

describe("the file a browser loads", () => {
  /** The file's code with its comments taken out, so a sentence in a comment can never trip a rule. */
  const code = readFileSync(join(REPO_ROOT, "lib/billing/early-copy.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

  it("imports no price list and no file that knows one: an early user's prices arrive as numbers", () => {
    const imports = [...code.matchAll(/from "([^"]+)"/g)].map((found) => found[1]).sort();
    // Plan 30-06 added the legal pages' pure file, for the one question of whether a text is a day as the Terms page
    // writes one. It knows no price either. Plan 30-10 (D-23) took two away: the shorter words name no plan and say
    // "a month" through the normal window's own price sentence, so the tier table and the pricing page's words are
    // no longer read here.
    // Plan 30-11 (D-24) added the early users' dates file, for the one question of which plan the free month gives:
    // the words for that plan and for the one above it differ. It imports nothing at all and knows no price.
    expect(imports).toEqual(["./billing-copy", "@/lib/entitlements/founding", "@/lib/legal/documents", "@/lib/pricing/price-text"]);
    expect(code).not.toMatch(/stripe-catalog|founders-guard|TIER_PRICE_CENTS/);
  });

  it("types no price, no founders' key and no plan's name", () => {
    expect(code).not.toMatch(/\$\s?\d/);
    expect(code).not.toMatch(/founders_/);
    for (const name of Object.values(TIER_NAMES)) expect(code).not.toMatch(new RegExp(`\\b${name}\\b`));
  });
});
