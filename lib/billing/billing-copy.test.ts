import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, SIGN_UP_CONSENT, TERMS_ROUTE, termsEffectiveDay } from "@/lib/legal/documents";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { priceText } from "@/lib/pricing/price-text";
import {
  BILLING_COPY,
  KEPT_BOARDS_EITHER_WAY_WORDS,
  KEPT_BOARDS_WORDS,
  OFFERED_PLANS,
  REFUND_DAYS,
  TERMS_LINE_ROUTE,
  agreementClosedWords,
  agreementText,
  agreementTextOf,
  agreementVersionOf,
  agreementWords,
  agreementWordsVersion,
  moveUpRenewalWords,
  moveUpText,
  moveUpWords,
  moveUpWordsVersion,
  offeredLookupKey,
  offeredPlanOf,
  priceWords,
  renewsWords,
  termsLineOf,
  termsLineText,
  wordsMark,
} from "./billing-copy";
import { PRICES, isFoundersLookupKey, lookupKeyFor } from "./stripe-catalog";

/**
 * The words about paying (Phase 29, D-01), pinned as what a shaper reads and what is stored with their yes.
 */

const KEYS = OFFERED_PLANS.map((plan) => plan.lookupKey);

/**
 * The day the Terms of Service are dated, read from the real Terms page: the words name the Terms by it (Phase 30,
 * D-17). Never typed here. Two made-up days stand in wherever a test needs the day to change or to be pinned.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;
const MADE_UP_DAY = "March 2, 2027";
const LATER_MADE_UP_DAY = "April 5, 2027";
/** Everything that is not a day as the Terms page writes one. */
const NOT_A_DAY = [null, undefined, "", " ", "soon", "March 2", "2027-03-02", "March 2, 2027.", "[NOTICE DAY]"] as const;

/** Every text in the copy, functions called with a stand-in name. */
function everyWord(): string[] {
  const found: string[] = [];
  const visit = (value: unknown) => {
    if (typeof value === "string") found.push(value);
    else if (typeof value === "function") visit((value as (name: string, day: string) => unknown)("NAME", "Jan 20, 2027"));
    else if (value && typeof value === "object") Object.values(value).forEach(visit);
  };
  visit(BILLING_COPY);
  for (const key of KEYS) {
    visit(agreementWords(key, TERMS_DAY));
    visit(agreementText(key, TERMS_DAY));
  }
  for (const interval of ["month", "year"] as const) {
    visit(moveUpWords(interval, "Jan 20, 2027", TERMS_DAY));
    visit(moveUpText(interval, "Jan 20, 2027", TERMS_DAY));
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
      expect(agreementWords(price.lookupKey, TERMS_DAY), price.lookupKey).toBeNull();
      expect(agreementText(price.lookupKey, TERMS_DAY), price.lookupKey).toBeNull();
    }
  });

  it.each([["free_month"], ["low"], ["low_week"], ["LOW_MONTH"], [" low_month"], ["low_month "], ["price_made_up"], [""], [null], [undefined], [7], [{}], [["low_month"]]])(
    "%s is no plan: no words and no text to store",
    (value) => {
      expect(offeredPlanOf(value)).toBeNull();
      expect(agreementWords(value, TERMS_DAY)).toBeNull();
      expect(agreementText(value, TERMS_DAY)).toBeNull();
    },
  );
});

describe("the agreement window's words (D-01, BILL-08; in about half the words since D-23)", () => {
  it.each(OFFERED_PLANS.map((plan) => [plan.lookupKey, plan] as const))("%s: the plan's name, its price and how often, from the tier table", (key, plan) => {
    const words = agreementWords(key, TERMS_DAY)!;
    const name = TIER_NAMES[plan.tier];
    const price = priceText(plan.cents);
    expect(words.title).toBe(`Start your ${name} plan`);
    expect(words.lines[0]).toBe(`${price} a ${plan.interval}, plus tax where it applies.`);
    expect(words.lines[1]).toBe(`Renews every ${plan.interval} until you cancel. Cancel any time in Your plan.`);
    // Each of the two is the named part the early user's words are built from too.
    expect(words.lines[0]).toBe(priceWords(plan.cents, plan.interval));
    expect(words.lines[1]).toBe(renewsWords(plan.interval));
    // The other tier's name and the other interval are nowhere in this plan's window.
    const other = TIER_NAMES[plan.tier === "low" ? "high" : "low"];
    const text = agreementText(key, TERMS_DAY)!;
    expect(text).not.toContain(other);
    expect(text).not.toContain(plan.interval === "month" ? "year" : "month");
  });

  it("every plan's window says the same three things in the same order: the price, that it renews and where to cancel, the refund", () => {
    for (const key of KEYS) {
      const { lines } = agreementWords(key, TERMS_DAY)!;
      expect(lines).toHaveLength(3);
      expect(lines[0]).toMatch(/^\$[\d.,]+ a (month|year), plus tax where it applies\.$/);
      expect(lines[1]).toMatch(/^Renews every (month|year) until you cancel\. Cancel any time in Your plan\.$/);
      expect(lines[2]).toBe("Full refund within 14 days of your first payment. Email support@shaperassistant.com.");
    }
    expect(REFUND_DAYS).toBe(14);
  });

  it("each of the four windows, word for word, by the month and by the year (D-23)", () => {
    const low = TIER_NAMES.low;
    const high = TIER_NAMES.high;
    const said = (name: string, cents: number, interval: "month" | "year") =>
      [
        `Start your ${name} plan`,
        `${priceText(cents)} a ${interval}, plus tax where it applies.`,
        `Renews every ${interval} until you cancel. Cancel any time in Your plan.`,
        "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
        `Our Terms of Service, dated ${TERMS_DAY}, apply.`,
        "Email support@shaperassistant.com for a copy of this and our refund policy.",
        "I agree that my plan renews until I cancel, and I ask for it to start now.",
      ].join("\n");
    expect(agreementText("low_month", TERMS_DAY)).toBe(said(low, TIER_PRICE_CENTS.low.month, "month"));
    expect(agreementText("low_year", TERMS_DAY)).toBe(said(low, TIER_PRICE_CENTS.low.year, "year"));
    expect(agreementText("high_month", TERMS_DAY)).toBe(said(high, TIER_PRICE_CENTS.high.month, "month"));
    expect(agreementText("high_year", TERMS_DAY)).toBe(said(high, TIER_PRICE_CENTS.high.year, "year"));
  });

  it("the box to tick says the plan renews and asks for it to start now (D-18), and the two buttons are the same on every plan", () => {
    for (const key of KEYS) {
      const words = agreementWords(key, TERMS_DAY)!;
      expect(words.tick).toBe("I agree that my plan renews until I cancel, and I ask for it to start now.");
      expect(words.go).toBe("Continue to Payment");
      expect(words.cancel).toBe("Cancel");
    }
  });

  it("the text stored with a yes is the title, the three lines, the terms line, how to get a copy by email (D-25) and the tick box's label, a line each, and not the buttons", () => {
    for (const key of KEYS) {
      const words = agreementWords(key, TERMS_DAY)!;
      const text = agreementText(key, TERMS_DAY)!;
      expect(words.copyByEmail).toBe("Email support@shaperassistant.com for a copy of this and our refund policy.");
      expect(text.split("\n")).toEqual([words.title, ...words.lines, termsLineText(words.terms), words.copyByEmail, words.tick]);
      expect(text).toBe(agreementTextOf(words));
      expect(text).not.toContain(words.go);
    }
    expect(agreementText("low_month", TERMS_DAY)).toBe(
      [
        `Start your ${TIER_NAMES.low} plan`,
        `${priceText(TIER_PRICE_CENTS.low.month)} a month, plus tax where it applies.`,
        "Renews every month until you cancel. Cancel any time in Your plan.",
        "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
        `Our Terms of Service, dated ${TERMS_DAY}, apply.`,
        "Email support@shaperassistant.com for a copy of this and our refund policy.",
        "I agree that my plan renews until I cancel, and I ask for it to start now.",
      ].join("\n"),
    );
  });

  it("every window carries the terms line in three pieces: what comes before the link, the Terms' own name, and what comes after (D-17)", () => {
    const windows = [...KEYS.map((key) => agreementWords(key, TERMS_DAY)!), moveUpWords("month", "Jan 20, 2027", TERMS_DAY), moveUpWords("year", "Jan 20, 2027", TERMS_DAY)];
    expect(windows).toHaveLength(6);
    for (const words of windows) {
      expect(words.terms).toEqual({ before: "Our ", link: "Terms of Service", after: `, dated ${TERMS_DAY}, apply.` });
      expect(words.terms).toEqual(termsLineOf(TERMS_DAY));
      expect(termsLineText(words.terms)).toBe(`Our Terms of Service, dated ${TERMS_DAY}, apply.`);
      // The link's words are the Terms' own name as the sign-up line spells it, and the line is none of the sentences above it.
      expect(words.terms.link).toBe(SIGN_UP_CONSENT.terms);
      expect(words.lines).not.toContain(termsLineText(words.terms));
    }
    // Where the window's link leads is the Terms page's own address, typed once in the legal pages' file.
    expect(TERMS_LINE_ROUTE).toBe(TERMS_ROUTE);
  });

  it("the line names the day it is handed, so another date on the Terms page is another line in every window", () => {
    for (const key of KEYS) {
      expect(termsLineText(agreementWords(key, MADE_UP_DAY)!.terms)).toBe(`Our Terms of Service, dated ${MADE_UP_DAY}, apply.`);
      expect(agreementText(key, MADE_UP_DAY)).not.toBe(agreementText(key, LATER_MADE_UP_DAY));
      // Nothing else in the window follows the day.
      expect({ ...agreementWords(key, MADE_UP_DAY)!, terms: null }).toEqual({ ...agreementWords(key, LATER_MADE_UP_DAY)!, terms: null });
    }
  });

  it.each(NOT_A_DAY.map((day) => [JSON.stringify(day) ?? "undefined", day] as const))("with %s for the Terms' day there are no words, no text and no version", (_name, day) => {
    for (const key of KEYS) {
      expect(agreementWords(key, day)).toBeNull();
      expect(agreementText(key, day)).toBeNull();
    }
    expect(agreementWordsVersion(day)).toBeNull();
  });

  it("a window whose words can't be built still has the plan's title and the button that closes it, and nothing to agree to", () => {
    for (const key of KEYS) {
      const words = agreementWords(key, TERMS_DAY)!;
      expect(agreementClosedWords(key)).toEqual({ title: words.title, cancel: words.cancel });
    }
    for (const not of ["low_week", "founders_low_month", "", null, undefined, 7]) expect(agreementClosedWords(not)).toBeNull();
  });

  // Changed in the open by plan 30-10 (D-23). The windows used to say how many days before a renewal a shaper is told
  // of a change of price, and this test held that number to the Terms' own. The founder cut the windows to about half
  // their words, so that sentence and four more are now said by the Terms of Service alone, and are not to come back.
  it("what the founder cut is in the Terms of Service and in neither window: the notice of a price change, keeping a cancelled plan, more refund where the law gives more, starting straight away, a move that does not go through (D-23)", () => {
    const texts = [...KEYS.map((key) => agreementText(key, TERMS_DAY)!), moveUpText("month", "Jan 20, 2027", TERMS_DAY), moveUpText("year", "Jan 20, 2027", TERMS_DAY)];
    for (const text of texts) {
      expect(text).not.toMatch(/price is going to change|days before you renew|notice/i);
      expect(text).not.toMatch(/to the end of the time you have paid for/);
      expect(text).not.toMatch(/straight away|goes through|does not go through|you stay on/);
      expect(text).not.toMatch(/renewal day stays|rest of the (month|year)/);
      // The one number of days in a window is the refund's.
      expect(text.match(/\d+ days/g)).toEqual([`${REFUND_DAYS} days`]);
    }
    // The notice of a price change is still promised, by the Terms' own section on paid plans: in the sentence the
    // Terms have today, or in the one the new Terms' draft has (`content/legal/drafts/terms.md`), whichever of the two
    // is the page that day. Asked as yes or no, so a failure never prints the page.
    const promised = (page: string): boolean =>
      /We may change prices with at least \d+ days' notice before your next renewal\./.test(page) ||
      /Prices may change\. If you pay for a plan, we email you at least \d+ days before the renewal the new price starts at\./.test(page);
    const terms = readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8");
    expect(promised(terms)).toBe(true);
    // The draft, for as long as there is one, promises it too, so the day it becomes the page this still holds.
    const draft = fileURLToPath(new URL("../../content/legal/drafts/terms.md", import.meta.url));
    if (existsSync(draft)) expect(promised(readFileSync(draft, "utf8"))).toBe(true);
    expect(promised("We may change prices.")).toBe(false);
  });

  it("no sentence about the refund can be read as more money back than was paid (the founder, 2026-12-29)", () => {
    const texts = [...KEYS.map((key) => agreementText(key, TERMS_DAY)!), moveUpText("month", "Jan 20, 2027", TERMS_DAY), moveUpText("year", "Jan 20, 2027", TERMS_DAY)];
    for (const text of texts) {
      expect(text).not.toMatch(/\bmore\b/i);
      expect(text).toContain(`Full refund within ${REFUND_DAYS} days of your first payment.`);
    }
  });

  it("nothing in either window can be read as a promise about the price, and both say whom to write to for the refund", () => {
    const texts = [...KEYS.map((key) => agreementText(key, TERMS_DAY)!), moveUpText("month", "Jan 20, 2027", TERMS_DAY), moveUpText("year", "Jan 20, 2027", TERMS_DAY)];
    for (const text of texts) {
      expect(text).not.toMatch(/at that price/);
      expect(text).toContain(`Full refund within ${REFUND_DAYS} days of your first payment. Email ${CONTACT_ADDRESS}.`);
    }
  });

  it("the four plans' texts are four different texts", () => {
    expect(new Set(KEYS.map((key) => agreementText(key, TERMS_DAY))).size).toBe(4);
  });
});

describe("the words' version changes whenever a word does", () => {
  const texts = KEYS.map((key) => agreementText(key, TERMS_DAY)!);

  it("is worked out from every plan's words, so nobody has to remember to change it", () => {
    expect(agreementWordsVersion(TERMS_DAY)).toBe(agreementVersionOf(texts));
    expect(agreementWordsVersion(TERMS_DAY)).toMatch(/^[0-9a-f]{16}$/);
  });

  it("the same words give the same version every time", () => {
    expect(agreementVersionOf(texts)).toBe(agreementVersionOf([...texts]));
    expect(wordsMark("the same")).toBe(wordsMark("the same"));
  });

  it("one letter changed, added or taken away in any one plan's words gives another version", () => {
    const seen = new Set([agreementWordsVersion(TERMS_DAY)]);
    for (let plan = 0; plan < texts.length; plan += 1) {
      const text = texts[plan];
      for (let at = 0; at < text.length; at += 1) {
        const changed = text.slice(0, at) + (text[at] === "x" ? "y" : "x") + text.slice(at + 1);
        const removed = text.slice(0, at) + text.slice(at + 1);
        const added = text.slice(0, at) + "x" + text.slice(at);
        for (const edit of [changed, removed, added]) {
          const version = agreementVersionOf(texts.map((one, index) => (index === plan ? edit : one)));
          expect(version, `${KEYS[plan]} at letter ${at}`).not.toBe(agreementWordsVersion(TERMS_DAY));
          seen.add(version);
        }
      }
    }
    // Thousands of one-letter edits, and no two of them share a version either.
    expect(seen.size).toBeGreaterThan(texts.join("").length * 2);
  });

  // Changed in the open by plan 30-10 (D-23): the notice of a price change is no longer in the words, so the one
  // number of days left to change is the refund's.
  it("a figure that changes changes the version: another number of days for the refund, a dollar more, a new name", () => {
    const seen = new Set([agreementWordsVersion(TERMS_DAY)]);
    const edits: [string, string][] = [["14 days", "30 days"], [priceText(TIER_PRICE_CENTS.low.month), priceText(TIER_PRICE_CENTS.low.month + 100)], [TIER_NAMES.high, "BEST"]];
    for (const [from, to] of edits) {
      expect(texts.some((text) => text.includes(from)), from).toBe(true);
      const version = agreementVersionOf(texts.map((text) => text.replaceAll(from, to)));
      expect(version, from).not.toBe(agreementWordsVersion(TERMS_DAY));
      seen.add(version);
    }
    // And each change gives a version of its own.
    expect(seen.size).toBe(edits.length + 1);
  });

  it("two plans' words swapped is another version: which plan the words belong to is part of it", () => {
    expect(agreementVersionOf([texts[1], texts[0], texts[2], texts[3]])).not.toBe(agreementWordsVersion(TERMS_DAY));
  });

  it("the version changes with the day the Terms are dated, so a yes always names the terms it was given under (D-17)", () => {
    const today = agreementWordsVersion(TERMS_DAY);
    const one = agreementWordsVersion(MADE_UP_DAY);
    const other = agreementWordsVersion(LATER_MADE_UP_DAY);
    expect(new Set([today, one, other]).size).toBe(3);
    for (const version of [today, one, other]) expect(version).toMatch(/^[0-9a-f]{16}$/);
    // The same day gives the same version, every time.
    expect(agreementWordsVersion(MADE_UP_DAY)).toBe(one);
  });

  it("the version of the words as they stand today, pinned so that a change of words shows up here as a line to change on purpose", () => {
    // Pinned for a made-up day, so that changing the date on the Terms page changes no line here: only a word does.
    // Changed on purpose by D-25 (2026-12-30): the line on getting a copy by email is stored with every yes.
    expect(agreementWordsVersion(MADE_UP_DAY)).toBe("1ee8ed84bcd00404");
  });
});

describe("the move-up window's words (plan 29-06; D-01, D-04)", () => {
  const DAY = "Jan 20, 2027";
  const LOW = TIER_NAMES.low;
  const HIGH = TIER_NAMES.high;

  it.each(["month", "year"] as const)("by the %s, word for word: the difference today and that Stripe shows the amount, the renewal day with its price, renewing and cancelling, and the refund (D-23)", (interval) => {
    const words = moveUpWords(interval, DAY, TERMS_DAY);
    const price = priceText(TIER_PRICE_CENTS.high[interval]);
    expect(words.title).toBe(`Move up to the ${HIGH} plan`);
    expect(words.lines).toEqual([
      "You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.",
      `From ${DAY} it is ${price} a ${interval}, plus tax where it applies. Renews every ${interval} until you cancel. Cancel any time in Your plan.`,
      "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
    ]);
    expect(words.tick).toBe(`I agree that my ${HIGH} plan renews until I cancel, and I ask for it to start now.`);
    expect(words.go).toBe("Continue to Payment");
    expect(words.cancel).toBe("Cancel");
    expect(moveUpText(interval, DAY, TERMS_DAY)).toBe(
      [
        `Move up to the ${HIGH} plan`,
        "You pay the difference today, plus tax where it applies. Stripe's next page shows the exact amount.",
        `From ${DAY} it is ${price} a ${interval}, plus tax where it applies. Renews every ${interval} until you cancel. Cancel any time in Your plan.`,
        "Full refund within 14 days of your first payment. Email support@shaperassistant.com.",
        `Our Terms of Service, dated ${TERMS_DAY}, apply.`,
        "Email support@shaperassistant.com for a copy of this and our refund policy.",
        `I agree that my ${HIGH} plan renews until I cancel, and I ask for it to start now.`,
      ].join("\n"),
    );
    // The lower plan is named nowhere in it: the plan a shaper is on is not what they are agreeing to.
    expect(moveUpText(interval, DAY, TERMS_DAY)).not.toContain(LOW);
  });

  it("the price, renewal, cancel and refund words are the first purchase's own, word for word, and the buttons are the same two", () => {
    for (const interval of ["month", "year"] as const) {
      const first = agreementWords(offeredLookupKey("high", interval), TERMS_DAY)!;
      const words = moveUpWords(interval, DAY, TERMS_DAY);
      // The renewal line is the day, then the first window's price line and its renewing line, whole.
      expect(words.lines[1]).toBe(`From ${DAY} it is ${first.lines[0]} ${first.lines[1]}`);
      expect(words.lines[1]).toBe(moveUpRenewalWords(interval, DAY, TIER_PRICE_CENTS.high[interval]));
      expect(words.lines[2]).toBe(first.lines[2]);
      expect([words.go, words.cancel]).toEqual([first.go, first.cancel]);
    }
  });

  it("no amount to pay today is in them: the only figure is the price the plan renews at, from the tier table", () => {
    for (const interval of ["month", "year"] as const) {
      const text = moveUpText(interval, DAY, TERMS_DAY);
      const figures = text.match(/\$[\d.,]+/g) ?? [];
      expect(figures).toEqual([priceText(TIER_PRICE_CENTS.high[interval])]);
      // The lower plan's price is never set beside it for anyone to subtract.
      expect(text).not.toContain(priceText(TIER_PRICE_CENTS.low[interval]));
    }
  });

  it("wherever money is named it says tax is added where it applies", () => {
    for (const interval of ["month", "year"] as const) {
      const { lines } = moveUpWords(interval, DAY, TERMS_DAY);
      expect(lines[0]).toMatch(/^You pay the difference today, plus tax where it applies\./);
      expect(lines[1]).toContain(", plus tax where it applies.");
    }
  });

  it("a monthly plan's words never say year, and a yearly plan's never say month", () => {
    expect(moveUpText("month", DAY, TERMS_DAY)).not.toMatch(/year/i);
    expect(moveUpText("year", DAY, TERMS_DAY)).not.toMatch(/month/i);
  });

  it("the text stored with a yes is the title, the three lines, the terms line, how to get a copy by email (D-25) and the tick box's label, a line each, and not the buttons", () => {
    for (const interval of ["month", "year"] as const) {
      const words = moveUpWords(interval, DAY, TERMS_DAY);
      const text = moveUpText(interval, DAY, TERMS_DAY);
      expect(words.copyByEmail).toBe("Email support@shaperassistant.com for a copy of this and our refund policy.");
      expect(text.split("\n")).toEqual([words.title, ...words.lines, `Our Terms of Service, dated ${TERMS_DAY}, apply.`, words.copyByEmail, words.tick]);
      expect(text).toBe(agreementTextOf(words));
      expect(words.lines).toHaveLength(3);
      expect(text).not.toContain(words.go);
    }
  });

  it("the version is the mark of that very text: another period, another day or another word is another version", () => {
    const version = moveUpWordsVersion("month", DAY, TERMS_DAY);
    expect(version).toBe(wordsMark(moveUpText("month", DAY, TERMS_DAY)));
    expect(moveUpWordsVersion("month", DAY, TERMS_DAY)).toBe(version);
    expect(moveUpWordsVersion("year", DAY, TERMS_DAY)).not.toBe(version);
    expect(moveUpWordsVersion("month", "Jan 21, 2027", TERMS_DAY)).not.toBe(version);
    expect(version).toMatch(/^[0-9a-f]{16}$/);
  });

  it("the version changes with the day the Terms are dated, for each period (D-17)", () => {
    for (const interval of ["month", "year"] as const) {
      const versions = [TERMS_DAY, MADE_UP_DAY, LATER_MADE_UP_DAY].map((day) => moveUpWordsVersion(interval, DAY, day));
      expect(new Set(versions).size, interval).toBe(3);
      expect(moveUpText(interval, DAY, MADE_UP_DAY)).toContain(`Our Terms of Service, dated ${MADE_UP_DAY}, apply.`);
    }
  });

  it("the first purchase's words and their version are untouched by them", () => {
    expect(agreementWordsVersion(TERMS_DAY)).toBe(agreementVersionOf(KEYS.map((key) => agreementText(key, TERMS_DAY)!)));
    for (const interval of ["month", "year"] as const) expect(moveUpWordsVersion(interval, DAY, TERMS_DAY)).not.toBe(agreementWordsVersion(TERMS_DAY));
  });

  it("Your plan's button names the plan to move up to, in the pricing page's own title case, with a line that names no figure", () => {
    expect(BILLING_COPY.moveUp.button(HIGH)).toBe(`Move Up to ${HIGH} Plan`);
    expect(PRICING_COPY.choose(HIGH)).toBe(`Choose ${HIGH} Plan`);
    expect(BILLING_COPY.moveUp.how(HIGH)).toBe(`Move up to the ${HIGH} plan any time. You pay only the difference.`);
    expect(BILLING_COPY.moveUp.how(HIGH)).not.toMatch(/\$|\d/);
  });
});

describe("the notes and the refusals", () => {
  it("the note on the way back names the plan, with plan after its name", () => {
    expect(BILLING_COPY.onPlan(TIER_NAMES.low)).toBe(`You're on the ${TIER_NAMES.low} plan.`);
    expect(BILLING_COPY.stillChecking).toBe("We're still checking with Stripe. Your plan will show as soon as it's through.");
  });

  it("payment not being open reads the same here as it always has on the pricing page", () => {
    expect(BILLING_COPY.refusals.notOpen).toBe(PRICING_COPY.notOpen);
  });

  it("a plan that is waiting on a payment says where to fix the card, and one in force says it is unlocked", () => {
    expect(BILLING_COPY.refusals.planWaiting).toBe("Your plan is waiting on a payment. Update your card in Your plan.");
    expect(BILLING_COPY.refusals.havePlan).toBe("You already have a plan, and it's unlocked.");
  });

  it("a first payment that was never finished says nothing was charged and when to try again (29-REVIEW WR-02)", () => {
    expect(BILLING_COPY.refusals.unfinished).toBe("Your last payment wasn't finished, so you weren't charged. Stripe is still closing it. Please try again in a few minutes.");
    // It sends nobody to Your plan: that page has nothing to fix for a payment that was never finished.
    expect(BILLING_COPY.refusals.unfinished).not.toMatch(/Your plan|Update/);
  });

  it("a session that ended while the window was open says to sign in again", () => {
    expect(BILLING_COPY.refusals.signedOut).toBe("You've been signed out. Sign in and choose your plan again.");
  });

  it("a first payment's date Stripe would refuse says when to try again, and that by the year can be chosen (Phase 30, plan 30-11; D-24)", () => {
    expect(BILLING_COPY.refusals.notYet).toBe("By the month can't be started right now. Try again in a few hours, or choose by the year.");
    // Nothing was charged and nothing was agreed to, so it says neither; and it names no plan and no price.
    expect(BILLING_COPY.refusals.notYet).not.toMatch(/charged|agree|\$|\d/);
    for (const name of Object.values(TIER_NAMES)) expect(BILLING_COPY.refusals.notYet).not.toContain(name);
  });

  it("every refusal is its own sentence", () => {
    const refusals = Object.values(BILLING_COPY.refusals);
    expect(new Set(refusals).size).toBe(refusals.length);
    for (const line of refusals) expect(line).toMatch(/^[A-Z].*\.$/);
  });
});

describe("Your plan's words (plan 29-05; D-03, D-05, D-06)", () => {
  const words = BILLING_COPY.yourPlan;
  const DAY = "Jan 20, 2027";
  const FREE = TIER_NAMES.free;

  it("the page goes by one name, in the account window's menu and at its head", () => {
    expect(words.label).toBe("Your plan");
  });

  it("a plan is named with plan after its name, and its price reads as the agreement window's does", () => {
    expect(words.planName(TIER_NAMES.low)).toBe(`${TIER_NAMES.low} plan`);
    expect(words.price.month(priceText(TIER_PRICE_CENTS.low.month))).toBe(`${priceText(TIER_PRICE_CENTS.low.month)} a month, plus tax where it applies.`);
    expect(words.price.year(priceText(TIER_PRICE_CENTS.high.year))).toBe(`${priceText(TIER_PRICE_CENTS.high.year)} a year, plus tax where it applies.`);
    expect(words.renews(DAY)).toBe(`Renews on ${DAY}.`);
  });

  // California taxes online software from 2027-01-01, so a renewal there is charged more than the plain price. The
  // page says so in the agreement's own words, and never works out or shows an amount of tax.
  it("wherever a price is shown it says tax is added where it applies, in the agreement window's own words", () => {
    for (const plan of OFFERED_PLANS) {
      const price = priceText(plan.cents);
      const shown = words.price[plan.interval](price);
      const agreed = agreementWords(plan.lookupKey, TERMS_DAY)!.lines[0];
      expect(shown, plan.lookupKey).toMatch(/, plus tax where it applies\.$/);
      // The agreement's price line is exactly what the page shows (plan 30-10, D-23: it no longer opens with the plan's name).
      expect(agreed, plan.lookupKey).toBe(shown);
      // The one figure in it is the plan's own price: no amount of tax, no total and no percentage.
      expect(shown.replace(price, ""), plan.lookupKey).not.toMatch(/[0-9$%]/);
    }
  });

  it("the kept-boards words are one sentence, typed once, and once more after a sentence that gives a choice", () => {
    expect(KEPT_BOARDS_WORDS).toBe("You keep every board.");
    expect(KEPT_BOARDS_EITHER_WAY_WORDS).toBe("You keep every board either way.");
  });

  // Changed in the open by plan 30-10 (the founder, 2026-12-29: "shorten the pricing page and Your plan sentences
  // too"). Every one of these still says that every board is kept. Only the two about a plan that is over or about to
  // be still say where the account stands afterwards, by the free plan's own name: a card that failed and a plan that
  // has stopped now say how to keep the plan or get it back, and no longer name the free plan.
  it("every sentence about a plan ending says that every board is kept", () => {
    const endings = [
      words.ending(DAY),
      words.cardFailed(TIER_NAMES.low, DAY),
      words.stopped(TIER_NAMES.low),
      words.ended(TIER_NAMES.low),
      words.ended(null),
    ];
    for (const sentence of endings) expect(sentence.includes(KEPT_BOARDS_WORDS) || sentence.includes(KEPT_BOARDS_EITHER_WAY_WORDS), sentence).toBe(true);
    for (const sentence of [words.ending(DAY), words.ended(TIER_NAMES.low), words.ended(null)]) expect(sentence, sentence).toContain(`${FREE} plan`);
  });

  it("an ending plan says its last day, and a failed card the day to fix it by", () => {
    expect(words.ending(DAY)).toBe(`Your plan is cancelled. Its last day is ${DAY}, then you're on the ${FREE} plan. You keep every board.`);
    expect(words.cardFailed(TIER_NAMES.low, DAY)).toBe(`Your last payment didn't go through. Fix it by ${DAY} to keep your ${TIER_NAMES.low} plan. You keep every board either way.`);
  });

  it("a stopped plan says why, and that paying brings it back", () => {
    expect(words.stopped(TIER_NAMES.high)).toBe(`Your ${TIER_NAMES.high} plan has stopped because the payment didn't go through. Pay what you owe to get it back. You keep every board.`);
  });

  it("a plan that has ended says so with its name, or without one when the name was never stored", () => {
    expect(words.ended(TIER_NAMES.low)).toBe(`Your ${TIER_NAMES.low} plan has ended. You're on the ${FREE} plan. You keep every board.`);
    expect(words.ended(null)).toBe(`Your plan has ended. You're on the ${FREE} plan. You keep every board.`);
  });

  it("the free plan, a plan given by Shaper Assistant, and the three views with nothing to manage each have their sentence", () => {
    expect(words.free).toBe(`You're on the ${FREE} plan, which is free.`);
    expect(words.granted(TIER_NAMES.high)).toBe(`Your ${TIER_NAMES.high} plan is a gift from Shaper Assistant. Nothing to pay.`);
    expect(words.grantedUntil(DAY)).toBe(`Its last day is ${DAY}.`);
    expect(words.unreadable).toBe("We couldn't check your plan just now. Try again in a moment.");
    expect(words.notOpen).toBe(PRICING_COPY.notOpen);
    expect(words.signIn).toBe("Sign in to see your plan.");
  });

  it("the buttons are in title case, and each is its own word", () => {
    expect(words.buttons).toEqual({ card: "Update Card", pay: "Pay Now", bills: "Billing History", cancel: "Cancel Plan", seePlans: "See Plans" });
    expect(words.manage).toBe("Manage Your Plan");
    for (const button of [...Object.values(words.buttons), words.manage]) expect(button, button).toMatch(/^([A-Z][a-z]+)( [A-Z][a-z]+)*$/);
  });

  // Found in the founder's sandbox sitting, 2026-12-28 (29-SANDBOX.md): the card is changed on the plan's own page at
  // Stripe, under Stripe's button "Change payment method". The app can only open Stripe's front page, so the words
  // beside Update Card say where to press, and Stripe's button is spelled exactly as Stripe spells it.
  it("beside Update Card the page says where to press on Stripe's page, in Stripe's own words for its button", () => {
    expect(words.stripeCardButton).toBe("Change payment method");
    expect(words.cardHow).toBe("To change your card, press Update Card, open your plan, then press Change payment method.");
    expect(words.cardHowOwed).toBe("To fix it, press Update Card, open your plan, then press Change payment method. That also pays what you owe.");
    for (const sentence of [words.cardHow, words.cardHowOwed]) {
      expect(sentence).toContain(words.buttons.card);
      expect(sentence).toContain(`open your plan, then press ${words.stripeCardButton}.`);
    }
  });

  it("only the card's own words say that what is owed gets paid, and nothing says Pay Now changes the card a plan uses", () => {
    expect(words.cardHowOwed).toContain("also pays what you owe");
    expect(words.cardHow).not.toMatch(/owed?\b/);
    expect(words.payHow).toBe("Pay Now opens the unpaid bill. Update Card changes your card.");
    // Whether paying on the bill's own page moves the plan's card is not known, so no sentence about Pay Now says it
    // does. Changed in the open by plan 30-10: the second sentence now says "changes your card", and it is said of
    // Update Card. So the rule is held on the sentence about Pay Now, and the other must open with the other button.
    const [aboutPayNow, aboutUpdateCard] = words.payHow.split(". ");
    expect(aboutPayNow).toBe("Pay Now opens the unpaid bill");
    expect(aboutPayNow).not.toMatch(/\b(card|saves?|becomes?|updates?|changes?)\b/i);
    expect(aboutUpdateCard).toBe(`${words.buttons.card} changes your card.`);
    expect(words.payHow.match(/Pay Now/g)).toHaveLength(1);
  });

  it("a plan that is ending says where it can be taken back, in Stripe's own word for it", () => {
    expect(words.keepIt).toBe("Changed your mind? Press Billing History, then reactivate your plan on Stripe's page.");
  });

  it("a press that goes nowhere says so, each in its own sentence", () => {
    expect(words.refusals).toEqual({
      tryAgain: "Stripe's page didn't open. Try again in a moment.",
      noPlan: "We couldn't find a plan on your account. Try again in a moment.",
      notOpen: PRICING_COPY.notOpen,
      signedOut: "You've been signed out. Sign in and open Your plan again.",
    });
  });

  it("while the plan is being read the page says so, and its own window has a close button", () => {
    expect(words.checking).toBe("Checking your plan.");
    expect(words.close).toBe("Close");
  });
});

describe("the failed-card strip's words, for plan 29-12 (D-06)", () => {
  it("says the card failed and the day to fix it by, with the plan's name, on one short line", () => {
    const sentence = BILLING_COPY.cardFailedStrip.sentence(TIER_NAMES.low, "Jan 20, 2027");
    expect(sentence).toBe(`Your card didn't go through. Fix it by Jan 20, 2027 to keep your ${TIER_NAMES.low} plan.`);
    expect(sentence.length).toBeLessThan(90);
  });

  it("has its button and the cross's name", () => {
    expect(BILLING_COPY.cardFailedStrip.fix).toBe("Fix Card");
    expect(BILLING_COPY.cardFailedStrip.dismiss).toBe("Dismiss");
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
