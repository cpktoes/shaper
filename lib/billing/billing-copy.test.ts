import { describe, expect, it } from "vitest";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { priceText } from "@/lib/pricing/price-text";
import {
  AGREEMENT_WORDS_VERSION,
  BILLING_COPY,
  OFFERED_PLANS,
  REFUND_DAYS,
  agreementText,
  agreementVersionOf,
  agreementWords,
  offeredLookupKey,
  offeredPlanOf,
  wordsMark,
} from "./billing-copy";
import { PRICES, isFoundersLookupKey, lookupKeyFor } from "./stripe-catalog";

/**
 * The words about paying (Phase 29, D-01), pinned as what a shaper reads and what is stored with their yes.
 */

const KEYS = OFFERED_PLANS.map((plan) => plan.lookupKey);

/** Every text in the copy, functions called with a stand-in name. */
function everyWord(): string[] {
  const found: string[] = [];
  const visit = (value: unknown) => {
    if (typeof value === "string") found.push(value);
    else if (typeof value === "function") visit((value as (name: string) => unknown)("NAME"));
    else if (value && typeof value === "object") Object.values(value).forEach(visit);
  };
  visit(BILLING_COPY);
  for (const key of KEYS) {
    visit(agreementWords(key));
    visit(agreementText(key));
  }
  return found;
}

describe("the plans on offer", () => {
  it("are the price list's four normal prices: the same lookup keys, tiers, intervals and cents", () => {
    const normal = PRICES.filter((price) => price.set === "normal");
    expect(OFFERED_PLANS.map((plan) => ({ ...plan }))).toEqual(
      normal.map((price) => ({ lookupKey: price.lookupKey, tier: price.tier, interval: price.interval, cents: price.cents })),
    );
    expect(KEYS).toEqual(["low_month", "low_year", "high_month", "high_year"]);
  });

  it("a plan's lookup key is the price list's own for the normal set", () => {
    for (const plan of OFFERED_PLANS) {
      expect(offeredLookupKey(plan.tier, plan.interval)).toBe(lookupKeyFor("normal", plan.tier, plan.interval));
      expect(plan.cents).toBe(TIER_PRICE_CENTS[plan.tier][plan.interval]);
    }
  });

  it("no founders' price is on offer, and none can be asked for by its key", () => {
    for (const key of KEYS) expect(isFoundersLookupKey(key), key).toBe(false);
    for (const price of PRICES.filter((one) => one.set === "founders")) {
      expect(offeredPlanOf(price.lookupKey), price.lookupKey).toBeNull();
      expect(agreementWords(price.lookupKey), price.lookupKey).toBeNull();
      expect(agreementText(price.lookupKey), price.lookupKey).toBeNull();
    }
  });

  it.each([["free_month"], ["low"], ["low_week"], ["LOW_MONTH"], [" low_month"], ["low_month "], ["price_made_up"], [""], [null], [undefined], [7], [{}], [["low_month"]]])(
    "%s is no plan: no words and no text to store",
    (value) => {
      expect(offeredPlanOf(value)).toBeNull();
      expect(agreementWords(value)).toBeNull();
      expect(agreementText(value)).toBeNull();
    },
  );
});

describe("the agreement window's words (D-01, BILL-08)", () => {
  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: the plan's name, its price and how often, from the tier table", (key, plan) => {
    const words = agreementWords(key)!;
    const name = TIER_NAMES[plan.tier];
    const price = priceText(plan.cents);
    expect(words.title).toBe(`Start your ${name} plan`);
    expect(words.lines[0]).toBe(`The ${name} plan is ${price} a ${plan.interval}, plus tax where it applies.`);
    expect(words.lines[1]).toBe(`It renews every ${plan.interval} at that price until you cancel.`);
    // The other tier's name and the other interval are nowhere in this plan's window.
    const other = TIER_NAMES[plan.tier === "low" ? "high" : "low"];
    const text = agreementText(key)!;
    expect(text).not.toContain(other);
    expect(text).not.toContain(plan.interval === "month" ? "year" : "month");
  });

  it("every plan's window says the same five things in the same order: the price, that it renews, cancelling, the refund, starting now", () => {
    for (const key of KEYS) {
      const { lines } = agreementWords(key)!;
      expect(lines).toHaveLength(5);
      expect(lines[0]).toMatch(/plus tax where it applies\.$/);
      expect(lines[1]).toMatch(/^It renews every (month|year) at that price until you cancel\.$/);
      expect(lines[2]).toBe("You can cancel any time in Your plan, and you keep your plan to the end of the time you have paid for.");
      expect(lines[3]).toBe("Ask within 14 days of your first payment and you get a full refund, or more where the law gives you more.");
      expect(lines[4]).toBe("Your plan starts straight away.");
    }
    expect(REFUND_DAYS).toBe(14);
  });

  it("the box to tick asks for the plan to start now, and the two buttons are the same on every plan", () => {
    for (const key of KEYS) {
      const words = agreementWords(key)!;
      expect(words.tick).toBe("I agree, and I ask for my plan to start now.");
      expect(words.go).toBe("Continue to Payment");
      expect(words.cancel).toBe("Cancel");
    }
  });

  it("the text stored with a yes is the title, the five lines and the tick box's label, a line each, and not the buttons", () => {
    for (const key of KEYS) {
      const words = agreementWords(key)!;
      const text = agreementText(key)!;
      expect(text.split("\n")).toEqual([words.title, ...words.lines, words.tick]);
      expect(text).not.toContain(words.go);
    }
    expect(agreementText("low_month")).toBe(
      [
        `Start your ${TIER_NAMES.low} plan`,
        `The ${TIER_NAMES.low} plan is ${priceText(TIER_PRICE_CENTS.low.month)} a month, plus tax where it applies.`,
        "It renews every month at that price until you cancel.",
        "You can cancel any time in Your plan, and you keep your plan to the end of the time you have paid for.",
        "Ask within 14 days of your first payment and you get a full refund, or more where the law gives you more.",
        "Your plan starts straight away.",
        "I agree, and I ask for my plan to start now.",
      ].join("\n"),
    );
  });

  it("the four plans' texts are four different texts", () => {
    expect(new Set(KEYS.map((key) => agreementText(key))).size).toBe(4);
  });
});

describe("the words' version changes whenever a word does", () => {
  const texts = KEYS.map((key) => agreementText(key)!);

  it("is worked out from every plan's words, so nobody has to remember to change it", () => {
    expect(AGREEMENT_WORDS_VERSION).toBe(agreementVersionOf(texts));
    expect(AGREEMENT_WORDS_VERSION).toMatch(/^[0-9a-f]{16}$/);
  });

  it("the same words give the same version every time", () => {
    expect(agreementVersionOf(texts)).toBe(agreementVersionOf([...texts]));
    expect(wordsMark("the same")).toBe(wordsMark("the same"));
  });

  it("one letter changed, added or taken away in any one plan's words gives another version", () => {
    const seen = new Set([AGREEMENT_WORDS_VERSION]);
    for (let plan = 0; plan < texts.length; plan += 1) {
      const text = texts[plan];
      for (let at = 0; at < text.length; at += 1) {
        const changed = text.slice(0, at) + (text[at] === "x" ? "y" : "x") + text.slice(at + 1);
        const removed = text.slice(0, at) + text.slice(at + 1);
        const added = text.slice(0, at) + "x" + text.slice(at);
        for (const edit of [changed, removed, added]) {
          const version = agreementVersionOf(texts.map((one, index) => (index === plan ? edit : one)));
          expect(version, `${KEYS[plan]} at letter ${at}`).not.toBe(AGREEMENT_WORDS_VERSION);
          seen.add(version);
        }
      }
    }
    // Thousands of one-letter edits, and no two of them share a version either.
    expect(seen.size).toBeGreaterThan(texts.join("").length * 2);
  });

  it("a price that changes changes the version: 14 days to 30, a dollar more, a new name", () => {
    const edits: [string, string][] = [["14 days", "30 days"], [priceText(TIER_PRICE_CENTS.low.month), priceText(TIER_PRICE_CENTS.low.month + 100)], [TIER_NAMES.high, "BEST"]];
    for (const [from, to] of edits) {
      expect(texts.some((text) => text.includes(from)), from).toBe(true);
      expect(agreementVersionOf(texts.map((text) => text.replaceAll(from, to))), from).not.toBe(AGREEMENT_WORDS_VERSION);
    }
  });

  it("two plans' words swapped is another version: which plan the words belong to is part of it", () => {
    expect(agreementVersionOf([texts[1], texts[0], texts[2], texts[3]])).not.toBe(AGREEMENT_WORDS_VERSION);
  });

  it("the version of the words as they stand today, pinned so that a change of words shows up here as a line to change on purpose", () => {
    expect(AGREEMENT_WORDS_VERSION).toBe("a937a3980f4a5bd8");
  });
});

describe("the notes and the refusals", () => {
  it("the note on the way back names the plan, with plan after its name", () => {
    expect(BILLING_COPY.onPlan(TIER_NAMES.low)).toBe(`You're on the ${TIER_NAMES.low} plan.`);
    expect(BILLING_COPY.stillChecking).toBe("We're still checking your payment. Your plan will show as soon as it's through.");
  });

  it("payment not being open reads the same here as it always has on the pricing page", () => {
    expect(BILLING_COPY.refusals.notOpen).toBe(PRICING_COPY.notOpen);
  });

  it("a plan that is waiting on a payment says where to fix the card, and one in force says it is unlocked", () => {
    expect(BILLING_COPY.refusals.planWaiting).toBe("Your plan is waiting on a payment. Update your card in Your plan.");
    expect(BILLING_COPY.refusals.havePlan).toBe("You already have a plan, and it's unlocked.");
  });

  it("a session that ended while the window was open says to sign in again", () => {
    expect(BILLING_COPY.refusals.signedOut).toBe("You've been signed out. Sign in and choose your plan again.");
  });

  it("every refusal is its own sentence", () => {
    const refusals = Object.values(BILLING_COPY.refusals);
    expect(new Set(refusals).size).toBe(refusals.length);
    for (const line of refusals) expect(line).toMatch(/^[A-Z].*\.$/);
  });
});

describe("the house rules for every word about paying", () => {
  const words = everyWord();

  it("there are words to check", () => {
    expect(words.length).toBeGreaterThan(40);
  });

  it("no em dash, no en dash and no three dots", () => {
    for (const word of words) expect(word, word).not.toMatch(/[\u2014\u2013\u2026]|\.\.\./);
  });

  it("nothing suggests a board is ever taken away, locked or lost", () => {
    for (const word of words) expect(word, word).not.toMatch(/\b(delete[sd]?|remove[sd]?|lose|lost|taken away|locked out)\b/i);
  });

  it("nothing promises a price will stay the same", () => {
    for (const word of words) expect(word, word).not.toMatch(/\b(forever|for life|never (go up|change|rise)|guarantee[sd]?|locked in)\b/i);
  });

  it("a plan's name is always followed by the word plan", () => {
    for (const name of Object.values(TIER_NAMES)) {
      for (const word of words.filter((one) => one.includes(name))) {
        for (const found of word.matchAll(new RegExp(`${name}(\\s+\\w+)?`, "g"))) expect(found[0], word).toBe(`${name} plan`);
      }
    }
  });
});
