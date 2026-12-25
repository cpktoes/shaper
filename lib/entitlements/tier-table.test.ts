import { describe, expect, it } from "vitest";
import {
  FEATURES,
  FEATURE_IDS,
  GRANT_SOURCES,
  GRANT_TIERS,
  LIMITS,
  TIER_IDS,
  TIER_NAMES,
  TIER_PRICE_CENTS,
  TODAY_PRO_FEATURES,
  tierHas,
  type FeatureId,
  type TierId,
} from "./tier-table";

/**
 * The one tier table (Phase 25, TIER-07), pinned where the founder ruled and left free where he may change his mind.
 *
 * - The six board counts are pinned to his numbers. Changing one is a money decision, so it is meant to need two edits:
 *   the table and this file.
 * - Which tier a feature sits on is NOT pinned feature by feature: moving one is a single word on a single line of
 *   `FEATURES`, and nothing here fails. The two exceptions are his own rulings about private boards (D-16).
 */

describe("the tiers", () => {
  it("are free, low and high, lowest first", () => {
    expect(TIER_IDS).toEqual(["free", "low", "high"]);
  });
});

describe("the tiers' names (Phase 27, D-01, D-02)", () => {
  it("are FAIR, GOOD and EPIC, behind the unchanged ids free, low and high", () => {
    expect(TIER_NAMES).toEqual({ free: "FAIR", low: "GOOD", high: "EPIC" });
    expect(Object.keys(TIER_NAMES)).toEqual([...TIER_IDS]);
  });

  it("every name is stored in capitals, so nothing depends on a text style", () => {
    for (const tier of TIER_IDS) {
      expect(TIER_NAMES[tier], tier).toBe(TIER_NAMES[tier].toUpperCase());
      expect(TIER_NAMES[tier], tier).toMatch(/^[A-Z]+$/);
    }
  });

  it("no two tiers share a name", () => {
    expect(new Set(Object.values(TIER_NAMES)).size).toBe(TIER_IDS.length);
  });
});

describe("the four normal prices (REQUIREMENTS.md: $6 and $15 a month, $48 and $120 a year)", () => {
  // A change to any of these four numbers is a money decision, and is meant to need two edits: the table and this test.
  it("GOOD is 600 cents a month and 4800 a year; EPIC is 1500 a month and 12000 a year", () => {
    expect(TIER_PRICE_CENTS).toEqual({ low: { month: 600, year: 4800 }, high: { month: 1500, year: 12000 } });
  });

  it("only the two paid tiers have a price: FAIR is free", () => {
    expect(Object.keys(TIER_PRICE_CENTS)).toEqual(TIER_IDS.filter((tier) => tier !== "free"));
  });

  it("each yearly price is exactly eight monthly prices, so save a third can never go false", () => {
    for (const tier of ["low", "high"] as const) {
      expect(TIER_PRICE_CENTS[tier].year, tier).toBe(TIER_PRICE_CENTS[tier].month * 8);
    }
  });

  it("the higher tier costs more, by the month and by the year", () => {
    expect(TIER_PRICE_CENTS.high.month).toBeGreaterThan(TIER_PRICE_CENTS.low.month);
    expect(TIER_PRICE_CENTS.high.year).toBeGreaterThan(TIER_PRICE_CENTS.low.year);
  });
});

describe("the features", () => {
  it("FEATURE_IDS is exactly the keys of FEATURES, so a new feature is one new line", () => {
    expect(FEATURE_IDS).toEqual(Object.keys(FEATURES));
    expect(new Set(FEATURE_IDS).size).toBe(FEATURE_IDS.length);
  });

  it("every feature's lowest tier is a real tier", () => {
    for (const feature of FEATURE_IDS) expect(TIER_IDS, feature).toContain(FEATURES[feature]);
  });

  it("the twelve feature ids later phases read are all there, under these exact names", () => {
    expect(FEATURE_IDS).toEqual(
      expect.arrayContaining([
        "private-boards",
        "private-by-default",
        "full-size-printing",
        "order-form-clean",
        "photo-trace",
        "brd-export",
        "brd-open",
        "long-sheet",
        "step-export",
        "dxf-export",
        "branding",
        "shop-logo",
      ]),
    );
  });

  it("a low-tier shaper may make boards private, but only the high tier's new boards start private (D-16)", () => {
    expect(FEATURES["private-boards"]).toBe("low");
    expect(FEATURES["private-by-default"]).toBe("high");
    expect(tierHas("low", "private-boards")).toBe(true);
    expect(tierHas("low", "private-by-default")).toBe(false);
    expect(tierHas("high", "private-by-default")).toBe(true);
    expect(tierHas("free", "private-boards")).toBe(false);
  });
});

describe("the board counts (REQUIREMENTS.md LIMIT-01)", () => {
  // A change to any of these six numbers is a money decision, and is meant to need two edits: the table and this test.
  it("a free shaper saves 3 boards and none private", () => {
    expect(LIMITS.free).toEqual({ savedBoards: 3, privateBoards: 0 });
  });

  it("a low-tier shaper saves 25 boards, 5 of them private", () => {
    expect(LIMITS.low).toEqual({ savedBoards: 25, privateBoards: 5 });
  });

  it("a high-tier shaper saves 100 boards, and all 100 may be private", () => {
    expect(LIMITS.high).toEqual({ savedBoards: 100, privateBoards: 100 });
  });

  it("every tier has both counts, and no other tier has any", () => {
    expect(Object.keys(LIMITS)).toEqual([...TIER_IDS]);
    expect(LIMITS).toEqual({
      free: { savedBoards: 3, privateBoards: 0 },
      low: { savedBoards: 25, privateBoards: 5 },
      high: { savedBoards: 100, privateBoards: 100 },
    });
  });

  it("no tier may keep more boards private than it may save", () => {
    for (const tier of TIER_IDS) expect(LIMITS[tier].privateBoards, tier).toBeLessThanOrEqual(LIMITS[tier].savedBoards);
  });
});

describe("today's Pro bundle", () => {
  it("is the seven things an account marked Pro by hand has today", () => {
    expect([...TODAY_PRO_FEATURES].sort()).toEqual(
      ["branding", "dxf-export", "long-sheet", "private-boards", "private-by-default", "shop-logo", "step-export"].sort(),
    );
  });

  it("names only features the table holds, each once", () => {
    for (const feature of TODAY_PRO_FEATURES) expect(FEATURE_IDS, feature).toContain(feature);
    expect(new Set(TODAY_PRO_FEATURES).size).toBe(TODAY_PRO_FEATURES.length);
  });

  it("leaves the .brd file, photo tracing, full-size printing and the clean order form out: they are free today", () => {
    const today: readonly string[] = TODAY_PRO_FEATURES;
    for (const feature of ["brd-export", "brd-open", "photo-trace", "full-size-printing", "order-form-clean"]) {
      expect(today, feature).not.toContain(feature);
    }
  });
});

describe("what an account record may hold", () => {
  it("a grant is the low tier or the high tier, never free", () => {
    expect(GRANT_TIERS).toEqual(["low", "high"]);
  });

  it("a grant came from a hand mark or belongs to the site owner", () => {
    expect(GRANT_SOURCES).toEqual(["hand-mark", "site-owner"]);
  });
});

describe("tierHas", () => {
  it("a feature's own lowest tier has it, and the tier below does not", () => {
    for (const feature of FEATURE_IDS) {
      const lowest = FEATURES[feature];
      expect(tierHas(lowest, feature), `${lowest} has ${feature}`).toBe(true);
      const below = TIER_IDS[TIER_IDS.indexOf(lowest) - 1];
      if (below !== undefined) expect(tierHas(below, feature), `${below} has ${feature}`).toBe(false);
    }
  });

  it("rises with the tier: whatever a tier has, every tier above it has too", () => {
    for (const feature of FEATURE_IDS) {
      TIER_IDS.forEach((tier, at) => {
        if (!tierHas(tier, feature)) return;
        for (const higher of TIER_IDS.slice(at + 1)) expect(tierHas(higher, feature), `${higher} has ${feature}`).toBe(true);
      });
    }
  });

  it("the high tier has every feature", () => {
    for (const feature of FEATURE_IDS) expect(tierHas("high", feature), feature).toBe(true);
  });

  it("a text that is no feature, or no tier, is never included", () => {
    for (const tier of TIER_IDS) {
      expect(tierHas(tier, "not-a-feature" as FeatureId)).toBe(false);
      expect(tierHas(tier, "toString" as FeatureId)).toBe(false);
      expect(tierHas(tier, "__proto__" as FeatureId)).toBe(false);
    }
    expect(tierHas("pro" as TierId, "branding")).toBe(false);
  });
});
