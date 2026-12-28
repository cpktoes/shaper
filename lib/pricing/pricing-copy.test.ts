import { describe, expect, it } from "vitest";
import { FEATURES, FEATURE_IDS, TIER_IDS, TIER_NAMES, type FeatureId, type TierId } from "../entitlements/tier-table";
import { choosePlan } from "./choose-plan";
import { PRICING_COPY, boardsBullet, cellText, privateCountText } from "./pricing-copy";
import { buildPricingModel } from "./pricing-model";

/**
 * The pricing page's words (Phase 27, BILL-01, D-04, D-18): one file the founder marks up. What is held here is their
 * shape: every key the page draws has words, no name or price is typed, and nothing promises what the terms do not.
 */

const ROLL = "ROLL-WIDTH";
const NAME = "PLAN-NAME";

/** Every string in the copy, the functions called with stand-in words, each with where it sits. */
function everyString(): [string, string][] {
  const found: [string, string][] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === "string") found.push([path, value]);
    else if (typeof value === "function") {
      const written = (value as (text: string) => unknown)(path.includes("long-sheet") ? ROLL : NAME);
      expect(typeof written, path).toBe("string");
      found.push([path, written as string]);
    } else if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
  };
  walk(PRICING_COPY, "PRICING_COPY");
  for (const boards of [
    { saved: 3, private: 0, startPrivate: false },
    { saved: 25, private: 5, startPrivate: false },
    { saved: 100, private: 100, startPrivate: true },
    { saved: 100, private: 100, startPrivate: false },
  ]) {
    found.push([`boardsBullet ${JSON.stringify(boards)}`, boardsBullet(boards)]);
  }
  return found;
}

/** The words a price promise would use (D-18): the page never says a price will hold. */
const PRICE_PROMISE = /guarantee|locked[ -]in|for life|never go(?:es)? up|\bhold(?:s|ing)?\b|same price|price lock|forever/i;

describe("the pricing page's words", () => {
  it("cover every bullet, group, row and word the model can ask for, whatever tier a feature sits on", () => {
    const tables: Record<FeatureId, TierId>[] = [FEATURES];
    for (const id of FEATURE_IDS) for (const tier of TIER_IDS) tables.push({ ...FEATURES, [id]: tier });
    for (const table of tables) {
      const model = buildPricingModel(table);
      for (const card of model.cards) {
        expect(PRICING_COPY.cardLine[card.tier]).toBeTruthy();
        for (const bullet of card.bullets) if (!bullet.boards) expect(PRICING_COPY.bullets[bullet.key as keyof typeof PRICING_COPY.bullets], bullet.key).toBeTruthy();
      }
      for (const group of model.groups) {
        expect(PRICING_COPY.table.groups[group.key], group.key).toBeTruthy();
        for (const row of group.rows) {
          expect(PRICING_COPY.table.rows[row.key], row.key).toBeTruthy();
          for (const tier of TIER_IDS) {
            const cell = row.cells[tier];
            if (cell.kind !== "tick" && cell.kind !== "blank") expect(cellText(cell), `${row.key} ${tier}`).toBeTruthy();
          }
        }
      }
    }
  });

  it("hold no em dash", () => {
    for (const [path, text] of everyString()) expect(text, path).not.toContain("—");
  });

  it("type no tier name and no price: both arrive from the tier table", () => {
    for (const [path, text] of everyString()) {
      for (const tier of TIER_IDS) expect(text, path).not.toMatch(new RegExp(`\\b${TIER_NAMES[tier]}\\b`));
      expect(text, path).not.toMatch(/\$\s*\d/);
    }
  });

  it("never promise that a price will hold (D-18)", () => {
    for (const [path, text] of everyString()) expect(text, path).not.toMatch(PRICE_PROMISE);
    for (const offender of ["Your price is guaranteed", "locked in for life", "Prices never go up", "We hold your price"]) {
      expect(offender).toMatch(PRICE_PROMISE);
    }
  });

  it("never say a board is taken away", () => {
    expect(PRICING_COPY.promises.boards.body).toBe(
      "Dropping a plan never deletes, hides or makes public a board. You just can't save new ones past your plan's number.",
    );
  });

  it("put the name they are given into the sentence, with the word plan after it (Phase 28, D-23)", () => {
    expect(PRICING_COPY.everythingIn(NAME)).toBe(`Everything in the ${NAME} plan, plus`);
    expect(PRICING_COPY.choose(NAME)).toBe(`Choose ${NAME} Plan`);
    expect(PRICING_COPY.promises.oneBoard.body(NAME)).toBe(`Take one month, print your template, then go back to the ${NAME} plan. Your boards stay.`);
  });

  it("put the roll's width they are given into the One Long Sheet's bullet and row", () => {
    expect(PRICING_COPY.bullets["long-sheet"](ROLL)).toContain(ROLL);
    expect(PRICING_COPY.table.rows["long-sheet"](ROLL)).toContain(ROLL);
  });

  it("say the board counts they are given", () => {
    expect(boardsBullet({ saved: 3, private: 0, startPrivate: false })).toBe("Save up to 3 boards, shown in the Shop");
    expect(boardsBullet({ saved: 1, private: 0, startPrivate: false })).toBe("Save up to 1 board, shown in the Shop");
    expect(boardsBullet({ saved: 25, private: 5, startPrivate: false })).toBe("25 saved boards, 5 of them private");
    expect(boardsBullet({ saved: 100, private: 100, startPrivate: true })).toBe("100 saved boards, private from the start");
    expect(boardsBullet({ saved: 40, private: 40, startPrivate: false })).toBe("40 saved boards, private if you like");
    expect(privateCountText(0, 3)).toBe("None");
    expect(privateCountText(5, 25)).toBe("5");
    expect(privateCountText(100, 100)).toBe("All");
  });
});

describe("choosePlan, the one function Phase 29 changes", () => {
  it("answers that payment is not open, for both paid tiers, by the month or the year", () => {
    for (const tier of ["low", "high"] as const) {
      for (const interval of ["month", "year"] as const) expect(choosePlan(tier, interval)).toEqual({ kind: "not-open" });
    }
    expect(PRICING_COPY.notOpen).toBe("Payment isn't open yet.");
  });
});
