import { describe, expect, it } from "vitest";
import {
  formatRatingFigures,
  formatRatingLine,
  orderForShop,
  SHOP_PRIOR_MEAN,
  SHOP_PRIOR_VOTES,
  starFills,
  weightedRating,
} from "./rating";
import { SHOP_COPY } from "./shop-copy";

describe("weightedRating — the Shop's order, never shown (D-08)", () => {
  it("uses five votes and a fixed 3.5", () => {
    expect(SHOP_PRIOR_VOTES).toBe(5);
    expect(SHOP_PRIOR_MEAN).toBe(3.5);
  });

  it("with no ratings it is the middling 3.5", () => {
    expect(weightedRating(5, 0)).toBe(SHOP_PRIOR_MEAN);
    expect(weightedRating(1, 0)).toBe(SHOP_PRIOR_MEAN);
  });

  it("a second 4-star rating lifts a board above one with a single 4 (quick 261214-kh3)", () => {
    expect(weightedRating(4, 2)).toBeGreaterThan(weightedRating(4, 1));
  });

  it("at m ratings the board's own mean counts for exactly half", () => {
    const mean = 4.6;
    expect(weightedRating(mean, SHOP_PRIOR_VOTES)).toBeCloseTo((mean + SHOP_PRIOR_MEAN) / 2, 12);
  });

  it("with many ratings it approaches the board's own mean", () => {
    expect(weightedRating(4.8, 100_000)).toBeCloseTo(4.8, 3);
  });

  it("one perfect vote scores what the research measured and loses to forty 4.8s", () => {
    const one = weightedRating(5, 1);
    const forty = weightedRating(4.8, 40);
    // The research's own figures with these constants (m = 5, C = 3.5): pinned by their consequence, not by retyping the
    // formula — a change to either constant moves these two numbers and fails here (review WT-10).
    expect(one).toBeCloseTo(3.75, 2);
    expect(forty).toBeCloseTo(4.6556, 3);
    expect(one).toBeLessThan(forty);
  });

  it("finds by loop the first count of perfect votes that beats forty 4.8s, and it is the formula's own crossing", () => {
    const c = SHOP_PRIOR_MEAN;
    const m = SHOP_PRIOR_VOTES;
    const target = weightedRating(4.8, 40);
    let n = 1;
    while (weightedRating(5, n) <= target) n += 1;
    // Solve (n/(n+m))·5 + (m/(n+m))·c > target  ⇔  n > m·(target − c) / (5 − target).
    const crossing = Math.floor((m * (target - c)) / (5 - target)) + 1;
    expect(n).toBe(crossing);
    // Seventeen perfect votes are the first to pass forty 4.8s, as the research measured (21-RESEARCH.md § C).
    expect(n).toBe(17);
    expect(weightedRating(5, n - 1)).toBeLessThanOrEqual(target);
  });

  it("one 1-star vote sits under the middling 3.5", () => {
    expect(weightedRating(1, 1)).toBeLessThan(SHOP_PRIOR_MEAN);
  });
});

describe("orderForShop — the oracle for the SQL ORDER BY (D-09)", () => {
  const board = (id: string, ratingAverage: number | null, ratingCount: number, updatedAt: string) => ({
    id,
    ratingAverage,
    ratingCount,
    updatedAt,
  });

  it("puts rated boards first by score, then unrated boards newest first", () => {
    const boards = [
      board("u-old", null, 0, "2026-01-01T00:00:00Z"),
      board("one-five", 5, 1, "2026-01-02T00:00:00Z"),
      board("forty", 4.8, 40, "2026-01-03T00:00:00Z"),
      board("u-new", null, 0, "2026-06-01T00:00:00Z"),
      board("low", 2, 10, "2026-01-04T00:00:00Z"),
    ];
    expect(orderForShop(boards).map((b) => b.id)).toEqual(["forty", "one-five", "low", "u-new", "u-old"]);
  });

  it("the founder's walk, 2026-12-14: one 4 no longer stands above two 4s (quick 261214-kh3)", () => {
    // His own 5, a board with one 4 (the newest, so the date tie-break alone would favour it) and a board with two 4s.
    // Against the Shop's old live average (4.25 here) this read his-five, one-four, two-fours — what he saw on the live
    // Shop. Against the fixed 3.5 every 4 lifts its board, so two 4s stand above one.
    const boards = [
      board("one-four", 4, 1, "2026-12-14T12:00:00Z"),
      board("his-five", 5, 1, "2026-12-14T10:00:00Z"),
      board("two-fours", 4, 2, "2026-12-14T09:00:00Z"),
    ];
    expect(orderForShop(boards).map((b) => b.id)).toEqual(["his-five", "two-fours", "one-four"]);
  });

  it("breaks a score tie by count, then by date, then by id", () => {
    const boards = [
      board("a", 3.5, 2, "2026-01-01T00:00:00Z"),
      board("b", 3.5, 4, "2026-01-01T00:00:00Z"),
      board("c", 3.5, 2, "2026-02-01T00:00:00Z"),
      board("d", 3.5, 2, "2026-02-01T00:00:00Z"),
    ];
    // Every board averages the anchor, so every score is exactly 3.5 — the tie-break decides alone.
    expect(orderForShop(boards).map((x) => x.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("does not change the list it was given", () => {
    const boards = [board("a", null, 0, "2026-01-01T00:00:00Z"), board("b", 5, 3, "2026-01-01T00:00:00Z")];
    const copy = [...boards];
    orderForShop(boards);
    expect(boards).toEqual(copy);
  });

  it("reads a Date as well as a string", () => {
    const boards = [
      { id: "a", ratingAverage: null, ratingCount: 0, updatedAt: new Date("2026-01-01T00:00:00Z") },
      { id: "b", ratingAverage: null, ratingCount: 0, updatedAt: new Date("2026-03-01T00:00:00Z") },
    ];
    expect(orderForShop(boards).map((x) => x.id)).toEqual(["b", "a"]);
  });
});

describe("the fixed 3.5 anchor (the founder, 2026-12-14, quick 261214-kh3)", () => {
  const board = (id: string, ratingAverage: number, ratingCount: number, updatedAt: string) => ({
    id,
    ratingAverage,
    ratingCount,
    updatedAt,
  });

  it("a board with two 4-star ratings stands above a board with one", () => {
    expect(weightedRating(4, 2)).toBeCloseTo(3.642857, 6);
    expect(weightedRating(4, 1)).toBeCloseTo(3.583333, 6);
    expect(weightedRating(4, 2)).toBeGreaterThan(weightedRating(4, 1));
  });

  it("one 5 still stands above two 4s", () => {
    expect(weightedRating(5, 1)).toBe(3.75);
    expect(weightedRating(5, 1)).toBeGreaterThan(weightedRating(4, 2));
  });

  it("five 4s draw level with one 5, and level scores go to the board with more ratings (D-09)", () => {
    expect(weightedRating(4, 5)).toBe(3.75);
    expect(weightedRating(5, 1)).toBe(3.75);
    // The one 5 is the newer board and has the larger id, so only the count tie-break can put the five 4s first.
    const boards = [
      board("z-one-five", 5, 1, "2026-12-14T12:00:00Z"),
      board("a-five-fours", 4, 5, "2026-12-01T12:00:00Z"),
    ];
    expect(orderForShop(boards).map((b) => b.id)).toEqual(["a-five-fours", "z-one-five"]);
  });

  it("six 4s beat one 5 outright", () => {
    expect(weightedRating(4, 6)).toBeCloseTo(3.772727, 6);
    expect(weightedRating(4, 6)).toBeGreaterThan(3.75);
    const boards = [
      board("one-five", 5, 1, "2026-12-14T12:00:00Z"),
      board("six-fours", 4, 6, "2026-12-01T12:00:00Z"),
    ];
    expect(orderForShop(boards).map((b) => b.id)).toEqual(["six-fours", "one-five"]);
  });

  it("a board averaging exactly 3.5 scores exactly 3.5 at every count, so more ratings win the tie", () => {
    for (let count = 1; count <= 200; count += 1) expect(weightedRating(3.5, count), `${count}`).toBe(SHOP_PRIOR_MEAN);
    // The old two-part form put ten ratings at 3.5 a hair under 3.5, below the same average at two.
    const boards = [
      board("two", 3.5, 2, "2026-12-14T12:00:00Z"),
      board("ten", 3.5, 10, "2026-12-01T12:00:00Z"),
    ];
    expect(orderForShop(boards).map((b) => b.id)).toEqual(["ten", "two"]);
  });

  it("at a whole- or half-star average, each further rating lifts a board above 3.5 and sinks one below it", () => {
    for (let half = 2; half <= 10; half += 1) {
      const average = half / 2;
      for (let count = 1; count <= 99; count += 1) {
        const before = weightedRating(average, count);
        const after = weightedRating(average, count + 1);
        const label = `${average} × ${count} → ${count + 1}`;
        if (average > SHOP_PRIOR_MEAN) expect(after, label).toBeGreaterThan(before);
        else if (average < SHOP_PRIOR_MEAN) expect(after, label).toBeLessThan(before);
        else {
          expect(before, label).toBe(SHOP_PRIOR_MEAN);
          expect(after, label).toBe(SHOP_PRIOR_MEAN);
        }
      }
    }
  });
});

describe("formatRatingLine — one decimal always, thousands separated", () => {
  it.each([
    [4.75, 40, "★ 4.8 (40)"],
    [5, 1234, "★ 5.0 (1,234)"],
    [4.95, 3, "★ 5.0 (3)"],
    [3, 1, "★ 3.0 (1)"],
  ])("%s from %s ratings reads %s", (average, count, line) => {
    expect(formatRatingLine(average, count)).toBe(line);
  });

  it("reads Not rated when nobody has rated the board", () => {
    expect(formatRatingLine(null, 0)).toBe(SHOP_COPY.notRated);
    expect(SHOP_COPY.notRated).toBe("☆ Not rated");
  });
});

describe("formatRatingFigures — the card's figures after its five stars (sketch 024, round eight)", () => {
  it.each([
    [4.75, 40, "4.8 (40)"],
    [5, 1234, "5.0 (1,234)"],
    [3, 1, "3.0 (1)"],
  ])("%s from %s ratings reads %s", (average, count, figures) => {
    expect(formatRatingFigures(average, count)).toBe(figures);
    expect(formatRatingLine(average, count)).toBe(`★ ${figures}`);
  });

  it("is null when nobody has rated the board", () => {
    expect(formatRatingFigures(null, 0)).toBeNull();
    expect(formatRatingFigures(4, 0)).toBeNull();
  });
});

describe("starFills — five stars filled to the rating as it reads", () => {
  it("4.75 reads 4.8 and fills four stars and four-fifths of the fifth", () => {
    const fills = starFills(4.75, 40);
    expect(fills.slice(0, 4)).toEqual([1, 1, 1, 1]);
    expect(fills[4]).toBeCloseTo(0.8, 9);
  });

  it("a whole number fills whole stars and leaves the rest empty", () => {
    expect(starFills(3, 1)).toEqual([1, 1, 1, 0, 0]);
    expect(starFills(5, 1234)).toEqual([1, 1, 1, 1, 1]);
  });

  it("an unrated board's five stars are empty", () => {
    expect(starFills(null, 0)).toEqual([0, 0, 0, 0, 0]);
    expect(starFills(4.2, 0)).toEqual([0, 0, 0, 0, 0]);
  });
});
