import { describe, expect, it } from "vitest";
import { lockTierOf } from "../../lib/entitlements/lock";
import { TIER_NAMES, TIER_PRICE_CENTS } from "../../lib/entitlements/tier-table";
import { priceText } from "../../lib/pricing/price-text";
import { LOCK_COPY, LOCK_SUBJECT_FEATURE, lockWindowWords, lockedName, lockedNote } from "./lock-copy";

/**
 * Every lock's words (Phase 27, D-06, D-07; BILL-07). What is held here is that a tier's name and a price always come
 * from the tier table: every expected name and figure below is read from `TIER_NAMES` and `TIER_PRICE_CENTS`, never
 * typed, so moving a feature or changing a price moves the words with no edit here.
 */

/** A roll's width as text, the way `formatMark` would hand it over. Only the One Long Sheet's sentence uses it. */
const ROLL = '24"';

describe("Open as a Board's lock window", () => {
  const feature = LOCK_SUBJECT_FEATURE["brd-open"];
  const tier = lockTierOf(feature);
  const name = TIER_NAMES[tier];
  const words = lockWindowWords("brd-open", ROLL);

  it("its title names the tier that has it, from the table, in capitals", () => {
    expect(words.title).toContain(name);
    expect(name).toBe(name.toUpperCase());
    expect(words.title).toBe(`Open as a Board comes with ${name}`);
    expect(words.tier).toBe(name);
  });

  it("its body says in one sentence what the control does, then the tier's price from the table's own cents", () => {
    if (tier === "free") throw new Error("Open as a Board is free in the table, so it has no lock to word");
    const price = TIER_PRICE_CENTS[tier];
    const line = `${name} is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`;
    expect(LOCK_COPY.priceLine(tier)).toBe(line);
    expect(words.body).toBe(`Opens a .brd file as a board you can edit. ${line}`);
  });

  it("offers See Plans and Not Now", () => {
    expect(LOCK_COPY.seePlans).toBe("See Plans");
    expect(LOCK_COPY.notNow).toBe("Not Now");
  });
});

describe("a locked control's spoken name and hover note", () => {
  const name = TIER_NAMES[lockTierOf("brd-open")];

  it("the spoken name is the label, a comma, then the tier's name from the table", () => {
    expect(lockedName("Open as a Board", "brd-open")).toBe(`Open as a Board, ${name}`);
    expect(lockedName("Open as a Board", "brd-open").endsWith(name)).toBe(true);
  });

  it("the hover note is the label, a colon, then the tier's name from the table", () => {
    expect(lockedNote("Open as a Board", "brd-open")).toBe(`Open as a Board: ${name}`);
  });
});

describe("the price line", () => {
  it("is built from the table's cents for each paid tier, and the free tier has none", () => {
    for (const tier of ["low", "high"] as const) {
      const price = TIER_PRICE_CENTS[tier];
      expect(LOCK_COPY.priceLine(tier)).toBe(`${TIER_NAMES[tier]} is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`);
    }
    expect(LOCK_COPY.priceLine("free")).toBeNull();
  });
});
