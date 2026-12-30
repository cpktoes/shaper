import { describe, expect, it } from "vitest";
import { FEATURES, FEATURE_IDS, LIMITS, TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS, type FeatureId, type TierId } from "../entitlements/tier-table";
import { PRICING_COPY } from "./pricing-copy";
import {
  PRICING_BULLETS,
  PRICING_ROWS,
  buildPricingModel,
  type PaidPrice,
  type PricingCell,
  type PricingInterval,
  type PricingModel,
  type PricingShaper,
} from "./pricing-model";

/**
 * The pricing page's cards and table, worked out from the tier table (Phase 27, BILL-01, D-03). A feature moved in a
 * copy of the table must move its tick and its bullet with no word retyped, so the page can never promise what the
 * table does not give (T-27-11).
 */

const real = buildPricingModel();

/** A copy of the tier table with some features moved to other tiers. */
function moved(changes: Partial<Record<FeatureId, TierId>>): Record<FeatureId, TierId> {
  return { ...FEATURES, ...changes };
}

const bulletsOf = (model: PricingModel, tier: TierId) => model.cards.find((card) => card.tier === tier)!.bullets.map((b) => b.key);
const rowsOf = (model: PricingModel) => model.groups.flatMap((group) => group.rows);
function cellsOf(model: PricingModel, key: string): Record<TierId, PricingCell> {
  const row = rowsOf(model).find((candidate) => candidate.key === key);
  if (!row) throw new Error(`no row ${key}`);
  return row.cells;
}
const TICK: PricingCell = { kind: "tick" };
const BLANK: PricingCell = { kind: "blank" };

describe("the cards, from the real table", () => {
  it("are one per tier, lowest first, with the table's names and prices", () => {
    expect(real.cards.map((card) => card.tier)).toEqual([...TIER_IDS]);
    for (const card of real.cards) {
      expect(card.name).toBe(TIER_NAMES[card.tier]);
      expect(card.cents).toEqual(card.tier === "free" ? null : TIER_PRICE_CENTS[card.tier]);
    }
    expect(real.cards.map((card) => card.below)).toEqual([null, TIER_NAMES.free, TIER_NAMES.low]);
  });

  it("list what each tier gives, in the approved mock-up's order", () => {
    expect(bulletsOf(real, "free")).toEqual(["screens", "makers", "boards-free", "prints"]);
    expect(bulletsOf(real, "low")).toEqual(["full-size", "boards-low", "photo", "brd"]);
    expect(bulletsOf(real, "high")).toEqual(["cad", "long-sheet", "logo", "boards-high"]);
  });

  it("carry each tier's own board counts from the limits", () => {
    const counts = (tier: TierId) => real.cards.find((card) => card.tier === tier)!.bullets.find((b) => b.boards)!.boards;
    expect(counts("free")).toEqual({ saved: 3, private: 0, startPrivate: false });
    expect(counts("low")).toEqual({ saved: 25, private: 5, startPrivate: false });
    expect(counts("high")).toEqual({ saved: 100, private: 100, startPrivate: true });
  });
});

describe("the table, from the real tier table", () => {
  it("has the five groups in order, each with rows", () => {
    expect(real.groups.map((group) => group.key)).toEqual(["designing", "boards", "printing", "files", "brand"]);
    for (const group of real.groups) expect(group.rows.length, group.key).toBeGreaterThan(0);
    const keys = rowsOf(real).map((row) => row.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("names every feature id in at least one row", () => {
    const named = new Set(rowsOf(real).flatMap((row) => row.features));
    expect(FEATURE_IDS).toHaveLength(11);
    for (const id of FEATURE_IDS) expect(named.has(id), id).toBe(true);
  });

  it("ticks the always-free rows for everyone", () => {
    for (const key of ["screens", "makers", "board-files", "brd-preview", "overview-sheet"]) {
      expect(cellsOf(real, key), key).toEqual({ free: TICK, low: TICK, high: TICK });
    }
  });

  it("ticks a paid row only from the tier that has it", () => {
    for (const key of ["photo", "full-size", "full-size-rail", "brd-export", "brd-open"]) {
      expect(cellsOf(real, key), key).toEqual({ free: BLANK, low: TICK, high: TICK });
    }
    for (const key of ["long-sheet", "cad", "logo-order-form", "logo-places"]) {
      expect(cellsOf(real, key), key).toEqual({ free: BLANK, low: BLANK, high: TICK });
    }
  });

  it("reads the board counts from the limits: 3, 25 and 100, of those private 0, 5 and 100", () => {
    expect(cellsOf(real, "saved-boards")).toEqual({
      free: { kind: "count", count: 3 },
      low: { kind: "count", count: 25 },
      high: { kind: "count", count: 100 },
    });
    expect(cellsOf(real, "private-boards")).toEqual({
      free: { kind: "private-count", count: 0, saved: 3 },
      low: { kind: "private-count", count: 5, saved: 25 },
      high: { kind: "private-count", count: 100, saved: 100 },
    });
  });

  it("says how a new board starts", () => {
    expect(cellsOf(real, "new-boards")).toEqual({
      free: { kind: "word", word: "public" },
      low: { kind: "word", word: "public" },
      high: { kind: "word", word: "private" },
    });
  });

  it("the order form's row reads tick, tick, Your Brand (D-27)", () => {
    expect(cellsOf(real, "order-form")).toEqual({ free: TICK, low: TICK, high: { kind: "word", word: "brand" } });
    expect(PRICING_COPY.table.words.brand).toBe("Your Brand");
  });
});

describe("a table with something moved", () => {
  it("photo tracing moved to the high tier: its row ticks the high tier alone and its bullet sits on that card", () => {
    const model = buildPricingModel(moved({ "photo-trace": "high" }));
    expect(cellsOf(model, "photo")).toEqual({ free: BLANK, low: BLANK, high: TICK });
    expect(bulletsOf(model, "high")).toContain("photo");
    expect(bulletsOf(model, "low")).not.toContain("photo");
    expect(bulletsOf(real, "low")).toContain("photo");
  });

  it("3D .dxf moved to the low tier: STEP and 3D .dxf become two rows, each ticking its own tiers", () => {
    expect(rowsOf(real).filter((row) => ["cad", "step", "dxf"].includes(row.key)).map((row) => row.key)).toEqual(["cad"]);
    const model = buildPricingModel(moved({ "dxf-export": "low" }));
    expect(rowsOf(model).filter((row) => ["cad", "step", "dxf"].includes(row.key)).map((row) => row.key)).toEqual(["step", "dxf"]);
    expect(cellsOf(model, "step")).toEqual({ free: BLANK, low: BLANK, high: TICK });
    expect(cellsOf(model, "dxf")).toEqual({ free: BLANK, low: TICK, high: TICK });
    // The one bullet names both files, so it stays on the lowest tier that has both.
    expect(bulletsOf(model, "high")).toContain("cad");
    expect(bulletsOf(model, "low")).not.toContain("cad");
  });

  it("the Shop's logo moved to the low tier: the logo's row parts in two the same way", () => {
    const model = buildPricingModel(moved({ "shop-logo": "low" }));
    expect(rowsOf(model).filter((row) => row.key.startsWith("logo-")).map((row) => row.key)).toEqual(["logo-order-form", "logo-bay", "logo-shop"]);
    expect(cellsOf(model, "logo-bay")).toEqual({ free: BLANK, low: BLANK, high: TICK });
    expect(cellsOf(model, "logo-shop")).toEqual({ free: BLANK, low: TICK, high: TICK });
  });

  it("private boards moved to the high tier: the low tier's count reads none, whatever the limits say", () => {
    const model = buildPricingModel(moved({ "private-boards": "high" }));
    expect(cellsOf(model, "private-boards").low).toEqual({ kind: "private-count", count: 0, saved: 25 });
    expect(model.cards[1].bullets.find((b) => b.boards)!.boards!.private).toBe(0);
  });

  it("branding moved to the low tier: the order form's row reads Your Brand there too", () => {
    const model = buildPricingModel(moved({ branding: "low" }));
    const brand: PricingCell = { kind: "word", word: "brand" };
    expect(cellsOf(model, "order-form")).toEqual({ free: TICK, low: brand, high: brand });
  });

  it("a changed board count changes the row and the card's bullet", () => {
    const model = buildPricingModel(FEATURES, { ...LIMITS, free: { savedBoards: 4, privateBoards: 0 } });
    expect(cellsOf(model, "saved-boards").free).toEqual({ kind: "count", count: 4 });
    expect(model.cards[0].bullets.find((b) => b.boards)!.boards!.saved).toBe(4);
  });

  it("a feature moved to any tier always keeps a row, and every bullet stands on exactly one card", () => {
    for (const id of FEATURE_IDS) {
      for (const tier of TIER_IDS) {
        const model = buildPricingModel(moved({ [id]: tier }));
        expect(rowsOf(model).some((row) => row.features.includes(id)), `${id} on ${tier}`).toBe(true);
        const bullets = model.cards.flatMap((card) => card.bullets.map((b) => b.key));
        expect(new Set(bullets).size, `${id} on ${tier}`).toBe(bullets.length);
      }
    }
  });
});

describe("the page's data", () => {
  it("is plain data the server can hand the page", () => {
    expect(JSON.parse(JSON.stringify(real))).toEqual(real);
  });

  it("lists each bullet and row once", () => {
    const bullets = PRICING_BULLETS.map((bullet) => bullet.key);
    expect(new Set(bullets).size).toBe(bullets.length);
    const rows = PRICING_ROWS.map((row) => row.key);
    expect(new Set(rows).size).toBe(rows.length);
  });
});

describe("yearly", () => {
  it("is eight months' price for both paid tiers, so save a third is true", () => {
    for (const tier of ["low", "high"] as const) {
      expect(TIER_PRICE_CENTS[tier].year, tier).toBe(TIER_PRICE_CENTS[tier].month * 8);
    }
  });
});

/**
 * One shaper's own page (Phase 30, plan 30-07; D-10, D-12, D-20, D-21). The early prices here are made up on purpose, so
 * a figure can only have come from what the model was handed. The real ones are held to the price list, and to what a
 * move up is sold at, in `lib/early-user-server.test.ts`.
 */
describe("the page for one shaper: every price is what the server would charge them", () => {
  const CENTS = { low: { month: 211, year: 1234 }, high: { month: 655, year: 5678 } };
  const FREE_UNTIL = "2027-02-05T17:00:00.000Z";
  const HALF_UNTIL = "2027-03-06T17:00:00.000Z";
  const inFreeMonth = { freeUntil: FREE_UNTIL, halfPriceUntil: HALF_UNTIL, cents: CENTS };
  const inSixtyDays = { freeUntil: null, halfPriceUntil: HALF_UNTIL, cents: CENTS };
  const forShaper = (shaper: PricingShaper) => buildPricingModel(FEATURES, LIMITS, shaper);
  const cardOf = (model: PricingModel, tier: TierId) => model.cards.find((card) => card.tier === tier)!;
  const pays = (tier: "low" | "high", interval: PricingInterval, early: boolean): PaidPrice => ({
    tier,
    interval,
    early,
    cents: early ? CENTS[tier][interval] : TIER_PRICE_CENTS[tier][interval],
  });

  it("nobody's own page, and a shaper who is owed nothing, is today's model exactly", () => {
    expect(forShaper({ early: null, paid: null })).toStrictEqual(real);
    // A shaper who is not an early user and pays the usual price: the figure they pay is the figure on the card.
    for (const tier of ["low", "high"] as const) {
      for (const interval of ["month", "year"] as const) expect(forShaper({ early: null, paid: pays(tier, interval, false) })).toStrictEqual(real);
    }
    expect(real).not.toHaveProperty("early");
    for (const card of real.cards) expect(card).not.toHaveProperty("usual");
  });

  it("in the free month: each paid card carries the early cents and the usual cents, and the line above says the free month", () => {
    const model = forShaper({ early: inFreeMonth, paid: null });
    for (const tier of ["low", "high"] as const) {
      expect(cardOf(model, tier).cents).toEqual(CENTS[tier]);
      expect(cardOf(model, tier).usual).toEqual(TIER_PRICE_CENTS[tier]);
    }
    expect(cardOf(model, "free")).toStrictEqual(cardOf(real, "free"));
    expect(model.early).toEqual({ line: "free-month", freeUntil: FREE_UNTIL, halfPriceUntil: HALF_UNTIL });
    // Nothing but the prices and the line moves: what each plan has is the tier table's.
    expect(model.groups).toEqual(real.groups);
    expect(JSON.parse(JSON.stringify(model))).toEqual(model);
  });

  it("after the free month, nothing paid for, a plan that ended included: the early prices, and the line that either plan can be started", () => {
    const model = forShaper({ early: inSixtyDays, paid: null });
    for (const tier of ["low", "high"] as const) expect(cardOf(model, tier)).toMatchObject({ cents: CENTS[tier], usual: TIER_PRICE_CENTS[tier] });
    expect(model.early).toEqual({ line: "start", freeUntil: null, halfPriceUntil: HALF_UNTIL });
  });

  it("paying for the lower plan at the early price, the 60 days open: their own price, the higher plan at the early price, and the line about moving up", () => {
    for (const interval of ["month", "year"] as const) {
      const model = forShaper({ early: inSixtyDays, paid: pays("low", interval, true) });
      expect(cardOf(model, "low").cents).toEqual(CENTS.low);
      expect(cardOf(model, "high")).toMatchObject({ cents: CENTS.high, usual: TIER_PRICE_CENTS.high });
      expect(model.early, interval).toEqual({ line: "move-up", freeUntil: null, halfPriceUntil: HALF_UNTIL });
    }
  });

  it("paying for the lower plan at the early price, the 60 days over: their own price on their plan's own period alone, and everything else as anyone sees it", () => {
    const monthly = forShaper({ early: null, paid: pays("low", "month", true) });
    expect(cardOf(monthly, "low").cents).toEqual({ month: CENTS.low.month, year: TIER_PRICE_CENTS.low.year });
    expect(cardOf(monthly, "low").usual).toEqual({ month: TIER_PRICE_CENTS.low.month });
    const yearly = forShaper({ early: null, paid: pays("low", "year", true) });
    expect(cardOf(yearly, "low").cents).toEqual({ month: TIER_PRICE_CENTS.low.month, year: CENTS.low.year });
    expect(cardOf(yearly, "low").usual).toEqual({ year: TIER_PRICE_CENTS.low.year });
    for (const model of [monthly, yearly]) {
      expect(cardOf(model, "high")).toStrictEqual(cardOf(real, "high"));
      expect(model).not.toHaveProperty("early");
    }
  });

  it("paying for the lower plan at its usual price: today's model exactly, the 60 days open or over", () => {
    for (const early of [inSixtyDays, null]) {
      for (const interval of ["month", "year"] as const) expect(forShaper({ early, paid: pays("low", interval, false) })).toStrictEqual(real);
    }
  });

  it("paying for the higher plan at the early price: that card at the price they pay, and no line above the cards", () => {
    for (const early of [inSixtyDays, null]) {
      const model = forShaper({ early, paid: pays("high", "month", true) });
      expect(cardOf(model, "high").cents!.month).toBe(CENTS.high.month);
      expect(cardOf(model, "high").usual!.month).toBe(TIER_PRICE_CENTS.high.month);
      expect(model).not.toHaveProperty("early");
    }
  });

  it("a price that is neither the usual one nor the early one is shown as it is, and is never called an early user's", () => {
    const model = forShaper({ early: null, paid: { tier: "low", interval: "month", cents: 499, early: false } });
    expect(cardOf(model, "low").cents).toEqual({ month: 499, year: TIER_PRICE_CENTS.low.year });
    expect(cardOf(model, "low")).not.toHaveProperty("usual");
    expect(cardOf(model, "high")).toStrictEqual(cardOf(real, "high"));
  });

  it("with no early prices handed down there is no promise of half price: a line needs both the prices and the day", () => {
    expect(forShaper({ early: { ...inSixtyDays, cents: null }, paid: null })).toStrictEqual(real);
    expect(forShaper({ early: { ...inSixtyDays, halfPriceUntil: null }, paid: null })).not.toHaveProperty("early");
    // The free month itself is still theirs, and is still said on its card.
    expect(forShaper({ early: { ...inFreeMonth, cents: null }, paid: null }).early).toEqual({ line: null, freeUntil: FREE_UNTIL, halfPriceUntil: HALF_UNTIL });
  });
});
