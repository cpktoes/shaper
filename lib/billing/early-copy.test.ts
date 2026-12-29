import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { AGREEMENT_WORDS_VERSION, OFFERED_PLANS, agreementText, agreementWords, moveUpWordsVersion, wordsMark, type OfferedPlan } from "./billing-copy";
import { EARLY_COPY, earlyAgreementText, earlyAgreementVersion, earlyAgreementWords, type EarlyAgreementInput } from "./early-copy";
import { PRICES } from "./stripe-catalog";

/**
 * The early user's words in the agreement window (Phase 30, plan 30-02; D-11, D-15, D-16). The words are evidence: what
 * is shown is what is stored, and their version is how the server knows which offer a yes was given to.
 *
 * No plan's name and no price is typed in this file: names come from the tier table, prices from the two price lists,
 * and each is written out by the one function that writes a price.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The founders' price for a plan, from the price list: what the server hands an early user's page. */
const earlyCentsOf = (plan: OfferedPlan) => PRICES.find((price) => price.set === "founders" && price.tier === plan.tier && price.interval === plan.interval)!.cents;
const input = (plan: OfferedPlan, freeMonth: boolean, over: Partial<EarlyAgreementInput> = {}): EarlyAgreementInput => ({
  lookupKey: plan.lookupKey,
  earlyCents: earlyCentsOf(plan),
  usualCents: plan.cents,
  freeMonth,
  ...over,
});
const LOW_MONTH = OFFERED_PLANS.find((plan) => plan.tier === "low" && plan.interval === "month")!;
const ALL = OFFERED_PLANS.flatMap((plan) => [input(plan, true), input(plan, false)]);

describe("the lower plan by the month, for an early user in the free month", () => {
  const words = earlyAgreementWords(input(LOW_MONTH, true))!;
  const normal = agreementWords(LOW_MONTH.lookupKey)!;
  const name = TIER_NAMES.low;
  const early = priceText(earlyCentsOf(LOW_MONTH));
  const usual = priceText(TIER_PRICE_CENTS.low.month);

  it("is titled as the normal window is", () => {
    expect(words.title).toBe(`Start your ${name} plan`);
    expect(words.title).toBe(normal.title);
  });

  it("says, in order: the early price beside the usual one, that it renews, that half price lasts while the plan runs, that the charge and the end of the free month are today, then how to cancel, the refund and when it starts", () => {
    expect(words.lines).toEqual([
      `The ${name} plan is ${early} a month for you, plus tax where it applies. That is the early user's price, half the usual ${usual}.`,
      normal.lines[1],
      "You keep half price for as long as your plan keeps running. A plan that ends and is started again later may be at the usual price.",
      "You are charged today, and your free month ends today.",
      ...normal.lines.slice(2),
    ]);
    expect(words.lines).toHaveLength(normal.lines.length + 2);
  });

  it("the early price really is half the usual one, and the two are different sums on the screen", () => {
    expect(earlyCentsOf(LOW_MONTH) * 2).toBe(TIER_PRICE_CENTS.low.month);
    expect(early).not.toBe(usual);
    expect(words.lines[0]).toContain(early);
    expect(words.lines[0]).toContain(usual);
  });

  it("the box and both buttons are the normal window's own", () => {
    expect(words.tick).toBe(normal.tick);
    expect(words.go).toBe(normal.go);
    expect(words.cancel).toBe(normal.cancel);
  });
});

describe("every plan, in the free month and after it", () => {
  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: its own name, its own two prices and how often it is paid", (_key, plan) => {
    for (const freeMonth of [true, false]) {
      const words = earlyAgreementWords(input(plan, freeMonth))!;
      const normal = agreementWords(plan.lookupKey)!;
      const period = plan.interval === "year" ? PRICING_COPY.aYear : PRICING_COPY.aMonth;
      expect(words.title).toBe(normal.title);
      expect(words.lines[0]).toBe(EARLY_COPY.price(TIER_NAMES[plan.tier], priceText(earlyCentsOf(plan)), period, priceText(plan.cents)));
      expect(words.lines[0]).toContain(`${priceText(earlyCentsOf(plan))} ${period} for you`);
      // The renewing sentence is the normal window's for this plan's own period, never typed again.
      expect(words.lines[1]).toBe(normal.lines[1]);
      expect(words.lines[2]).toBe(EARLY_COPY.keepingIt);
      expect(words.lines.slice(freeMonth ? 4 : 3)).toEqual(normal.lines.slice(2));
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
    for (const said of ALL) expect(earlyAgreementWords(said)!.lines).not.toContain(agreementWords(said.lookupKey)!.lines[0]);
  });

  it("no sentence carries a date, so the words are the same in every time zone", () => {
    const months = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d|\b20\d\d\b|\d{1,2}\/\d{1,2}/;
    for (const said of ALL) expect(earlyAgreementText(said)!).not.toMatch(months);
  });

  it("no sentence promises a price that never changes, suggests a board is taken away, or calls the shaper a founder (D-16)", () => {
    for (const said of ALL) {
      const text = earlyAgreementText(said)!;
      expect(text).not.toMatch(/guarantee|locked in|for life|never go up|price lock|forever|always be|will never/i);
      expect(text).not.toMatch(/delet|remov|taken away|lose your|lost/i);
      expect(text).not.toMatch(/found(er|ing)/i);
      expect(text).not.toMatch(/\u2014/);
      expect(text).toMatch(/early user's price/);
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
  ])("%s: no words, no text and no version", (_name, over) => {
    for (const freeMonth of [true, false]) {
      const said = input(LOW_MONTH, freeMonth, over);
      expect(earlyAgreementWords(said)).toBeNull();
      expect(earlyAgreementText(said)).toBeNull();
      expect(earlyAgreementVersion(said)).toBeNull();
    }
  });
});

describe("the version is the proof of which words were shown (D-15, T-30-06)", () => {
  it("the stored text is the title, each line and the box's label, a line each, and the version is that text's own mark", () => {
    for (const said of ALL) {
      const words = earlyAgreementWords(said)!;
      expect(earlyAgreementText(said)).toBe([words.title, ...words.lines, words.tick].join("\n"));
      expect(earlyAgreementVersion(said)).toBe(wordsMark(earlyAgreementText(said)!));
      expect(earlyAgreementVersion(said)).toMatch(/^[0-9a-f]{16}$/);
    }
  });

  it("the eight early versions are eight different ones, none is the normal words' and none is a move up's", () => {
    const versions = ALL.map((said) => earlyAgreementVersion(said)!);
    expect(new Set(versions).size).toBe(8);
    expect(versions).not.toContain(AGREEMENT_WORDS_VERSION);
    for (const plan of OFFERED_PLANS) expect(versions).not.toContain(wordsMark(agreementText(plan.lookupKey)!));
    for (const interval of ["month", "year"] as const) expect(versions).not.toContain(moveUpWordsVersion(interval, "Jan 20, 2027"));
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
      for (const changed of [text.replace("half price", "half-price"), text.replace("early user", "early-user"), `${text}.`, text.replace(priceText(said.earlyCents), priceText(said.earlyCents + 1)), text.toUpperCase()]) {
        expect(changed).not.toBe(text);
        expect(wordsMark(changed)).not.toBe(version);
      }
    }
  });
});

describe("the sentence for a price that changed under an open window", () => {
  it("names the day it is handed and says the plan is now at its usual price, in plain words", () => {
    expect(EARLY_COPY.priceChanged("Mar 5, 2027")).toBe(
      "Half price could be started until Mar 5, 2027, and that day has passed. This plan is now at its usual price. Read the new price, then tick the box to go on.",
    );
    expect(EARLY_COPY.priceChanged("THE-DAY")).toBe(
      "Half price could be started until THE-DAY, and that day has passed. This plan is now at its usual price. Read the new price, then tick the box to go on.",
    );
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
    for (const said of ALL) expect(earlyAgreementText(said)!).not.toContain("could be started until");
  });
});

describe("the file a browser loads", () => {
  /** The file's code with its comments taken out, so a sentence in a comment can never trip a rule. */
  const code = readFileSync(join(REPO_ROOT, "lib/billing/early-copy.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

  it("imports no price list and no file that knows one: an early user's prices arrive as numbers", () => {
    const imports = [...code.matchAll(/from "([^"]+)"/g)].map((found) => found[1]).sort();
    expect(imports).toEqual(["./billing-copy", "@/lib/entitlements/tier-table", "@/lib/pricing/price-text", "@/lib/pricing/pricing-copy"]);
    expect(code).not.toMatch(/stripe-catalog|founders-guard|TIER_PRICE_CENTS/);
  });

  it("types no price, no founders' key and no plan's name", () => {
    expect(code).not.toMatch(/\$\s?\d/);
    expect(code).not.toMatch(/founders_/);
    for (const name of Object.values(TIER_NAMES)) expect(code).not.toMatch(new RegExp(`\\b${name}\\b`));
  });
});
