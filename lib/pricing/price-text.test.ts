import { describe, expect, it } from "vitest";
import { TIER_PRICE_CENTS } from "../entitlements/tier-table";
import { monthOfYearText, priceText } from "./price-text";

/**
 * Prices as words (Phase 27, D-02, D-04). The figures are the tier table's; what is pinned here is how a figure reads.
 */

describe("priceText", () => {
  it("writes whole dollars with no decimals", () => {
    expect(priceText(600)).toBe("$6");
    expect(priceText(1500)).toBe("$15");
    expect(priceText(4800)).toBe("$48");
    expect(priceText(12000)).toBe("$120");
  });

  it("writes anything else with two decimals", () => {
    expect(priceText(750)).toBe("$7.50");
    expect(priceText(305)).toBe("$3.05");
    expect(priceText(99)).toBe("$0.99");
  });

  it("writes nothing as $0 and rounds a part of a cent to the nearest cent", () => {
    expect(priceText(0)).toBe("$0");
    expect(priceText(749.6)).toBe("$7.50");
    expect(priceText(599.6)).toBe("$6");
  });

  it("reads the tier table's four normal prices as $6, $48, $15 and $120", () => {
    expect(priceText(TIER_PRICE_CENTS.low.month)).toBe("$6");
    expect(priceText(TIER_PRICE_CENTS.low.year)).toBe("$48");
    expect(priceText(TIER_PRICE_CENTS.high.month)).toBe("$15");
    expect(priceText(TIER_PRICE_CENTS.high.year)).toBe("$120");
  });
});

describe("monthOfYearText", () => {
  it("is a twelfth of the year's price, written the same way", () => {
    expect(monthOfYearText(4800)).toBe("$4");
    expect(monthOfYearText(12000)).toBe("$10");
  });

  it("a year that does not divide evenly reads to the cent", () => {
    expect(monthOfYearText(5000)).toBe("$4.17");
  });

  it("a year at either paid tier comes to less each month than paying by the month", () => {
    for (const tier of ["low", "high"] as const) {
      expect(TIER_PRICE_CENTS[tier].year / 12, tier).toBeLessThan(TIER_PRICE_CENTS[tier].month);
    }
    expect(monthOfYearText(TIER_PRICE_CENTS.low.year)).toBe("$4");
    expect(monthOfYearText(TIER_PRICE_CENTS.high.year)).toBe("$10");
  });
});
