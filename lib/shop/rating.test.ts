import { describe, expect, it } from "vitest";
import {
  formatRatingFigures,
  formatRatingLine,
  orderForShop,
  SHOP_PRIOR_MEAN_FALLBACK,
  SHOP_PRIOR_VOTES,
  starFills,
  weightedRating,
} from "./rating";
import { SHOP_COPY } from "./shop-copy";

describe("weightedRating — the Shop's order, never shown (D-08)", () => {
  it("uses five votes and a 3.5 fallback", () => {
    expect(SHOP_PRIOR_VOTES).toBe(5);
    expect(SHOP_PRIOR_MEAN_FALLBACK).toBe(3.5);
  });

  it("with no ratings is the Shop's mean", () => {
    expect(weightedRating(5, 0, 4.2)).toBe(4.2);
    expect(weightedRating(1, 0, SHOP_PRIOR_MEAN_FALLBACK)).toBe(SHOP_PRIOR_MEAN_FALLBACK);
  });

  it("at m ratings the board's own mean counts for exactly half", () => {
    const mean = 4.6;
    const shopMean = 3.5;
    expect(weightedRating(mean, SHOP_PRIOR_VOTES, shopMean)).toBeCloseTo((mean + shopMean) / 2, 12);
  });

  it("with many ratings it approaches the board's own mean", () => {
    expect(weightedRating(4.8, 100_000, 3.5)).toBeCloseTo(4.8, 3);
  });

  it("one perfect vote scores what the research measured and loses to forty 4.8s", () => {
    const c = SHOP_PRIOR_MEAN_FALLBACK;
    const one = weightedRating(5, 1, c);
    const forty = weightedRating(4.8, 40, c);
    // The research's own figures with these constants (m = 5, C = 3.5): pinned by their consequence, not by retyping the
    // formula — a change to either constant moves these two numbers and fails here (review WT-10).
    expect(one).toBeCloseTo(3.75, 2);
    expect(forty).toBeCloseTo(4.6556, 3);
    expect(one).toBeLessThan(forty);
  });

  it("finds by loop the first count of perfect votes that beats forty 4.8s, and it is the formula's own crossing", () => {
    const c = SHOP_PRIOR_MEAN_FALLBACK;
    const m = SHOP_PRIOR_VOTES;
    const target = weightedRating(4.8, 40, c);
    let n = 1;
    while (weightedRating(5, n, c) <= target) n += 1;
    // Solve (n/(n+m))·5 + (m/(n+m))·c > target  ⇔  n > m·(target − c) / (5 − target).
    const crossing = Math.floor((m * (target - c)) / (5 - target)) + 1;
    expect(n).toBe(crossing);
    expect(weightedRating(5, n - 1, c)).toBeLessThanOrEqual(target);
  });

  it("one 1-star vote against a 4.6 shop mean also sits under that mean", () => {
    expect(weightedRating(1, 1, 4.6)).toBeLessThan(4.6);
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
    expect(orderForShop(boards, 4.6).map((b) => b.id)).toEqual(["forty", "one-five", "low", "u-new", "u-old"]);
  });

  it("breaks a score tie by count, then by date, then by id", () => {
    const boards = [
      board("a", 4, 2, "2026-01-01T00:00:00Z"),
      board("b", 4, 4, "2026-01-01T00:00:00Z"),
      board("c", 4, 2, "2026-02-01T00:00:00Z"),
      board("d", 4, 2, "2026-02-01T00:00:00Z"),
    ];
    // With the shop mean equal to every board's mean, every score is 4 — the tie-break decides alone.
    expect(orderForShop(boards, 4).map((x) => x.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("does not change the list it was given", () => {
    const boards = [board("a", null, 0, "2026-01-01T00:00:00Z"), board("b", 5, 3, "2026-01-01T00:00:00Z")];
    const copy = [...boards];
    orderForShop(boards, 3.5);
    expect(boards).toEqual(copy);
  });

  it("reads a Date as well as a string", () => {
    const boards = [
      { id: "a", ratingAverage: null, ratingCount: 0, updatedAt: new Date("2026-01-01T00:00:00Z") },
      { id: "b", ratingAverage: null, ratingCount: 0, updatedAt: new Date("2026-03-01T00:00:00Z") },
    ];
    expect(orderForShop(boards, 3.5).map((x) => x.id)).toEqual(["b", "a"]);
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
