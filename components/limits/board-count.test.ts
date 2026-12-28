import { describe, expect, it } from "vitest";
import { boardCountOf, looksFull } from "./board-count";

/**
 * The two numbers out of the count route's answer (Phase 28, plan 28-08). They only ever choose words, so anything that
 * is not two whole numbers of boards reads as "not known" and the page says nothing.
 */

describe("boardCountOf", () => {
  it("reads both numbers: `saved` is every board, `used` is the private ones", () => {
    expect(boardCountOf({ used: 0, saved: 3 })).toEqual({ saved: 3, private: 0 });
    expect(boardCountOf({ used: 5, saved: 25 })).toEqual({ saved: 25, private: 5 });
    expect(boardCountOf({ used: 0, saved: 0 })).toEqual({ saved: 0, private: 0 });
  });

  it("is not known when either number is missing, null, negative or a fraction, or there is no answer at all", () => {
    for (const odd of [
      { used: null, saved: null },
      { used: 0, saved: null },
      { used: null, saved: 3 },
      { saved: 3 },
      { used: 0 },
      { used: -1, saved: 3 },
      { used: 0, saved: -1 },
      { used: 0, saved: 2.5 },
      { used: 0.5, saved: 3 },
      { used: 0, saved: "3" },
      { used: 0, saved: Number.NaN },
      { used: 0, saved: Number.POSITIVE_INFINITY },
      {},
      [],
      null,
      undefined,
      "3",
      3,
    ]) {
      expect(boardCountOf(odd), JSON.stringify(odd)).toBeNull();
    }
  });
});

describe("looksFull", () => {
  const limits = { savedBoards: 3, privateBoards: 0 };
  const counts = (saved: number) => ({ saved, private: 0 });

  it("is true at the plan's number and over it, and false one under", () => {
    expect(looksFull(limits, counts(2))).toBe(false);
    expect(looksFull(limits, counts(3))).toBe(true);
    expect(looksFull(limits, counts(12))).toBe(true);
  });

  it("is never true with no limit in force or no count known", () => {
    expect(looksFull(null, counts(12))).toBe(false);
    expect(looksFull(limits, null)).toBe(false);
    expect(looksFull(null, null)).toBe(false);
  });

  it("reads the saved number alone: used-up private boards don't make a rack full", () => {
    expect(looksFull({ savedBoards: 25, privateBoards: 5 }, { saved: 10, private: 5 })).toBe(false);
  });
});
