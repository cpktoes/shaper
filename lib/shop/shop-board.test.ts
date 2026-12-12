import { describe, expect, it, vi } from "vitest";
import type { ShopRow } from "@/lib/db/shop-queries";
import { designFinPlacement } from "@/lib/geometry/design";
import { parseSnapshot } from "@/lib/models/design-snapshot";
import { rackBoardFigures } from "@/lib/models/rack-models";
import { shopCardsFromRows } from "./shop-board";
import { standInShopRows } from "./shop-stand-in";

describe("shopCardsFromRows — one bad board never takes the Shop down (Error R4)", () => {
  const [good, other] = standInShopRows(2);

  it("drops a row whose snapshot will not parse, logs its id only, and keeps the rest in order", () => {
    const junk: ShopRow = { ...good, id: "junk-board", snapshot: { version: 5, design: { outline: "nope" } } };
    const log = vi.fn();
    const cards = shopCardsFromRows([good, junk, other], log);
    expect(cards.map((card) => card.id)).toEqual([good.id, other.id]);
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toBe("Shaper: dropped unreadable Shop board junk-board");
  });

  it("a card's numbers are the rack's own figures, and its outline is the stored one", () => {
    const [card] = shopCardsFromRows([good], vi.fn());
    const fields = parseSnapshot(good.snapshot);
    expect(card.summary).toEqual(rackBoardFigures(fields).summary);
    expect(card.outline).toEqual(fields.outline);
    expect(card.name).toBe(good.name);
    expect(card.updatedAt).toBe(good.updatedAt.toISOString());
  });

  it("a card's fins are FINS' own marks, trailing dot to leading dot, and nothing more of them", () => {
    const [card] = shopCardsFromRows([good], vi.fn());
    const marks = designFinPlacement(parseSnapshot(good.snapshot)).marks;
    expect(card.fins.length).toBe(marks.length);
    expect(card.fins.length).toBeGreaterThan(0);
    card.fins.forEach((fin, i) => {
      expect(fin).toEqual({
        offTail: marks[i].offTail,
        lateral: marks[i].lateral,
        leadingOffTail: marks[i].leadingOffTail,
        leadingLateral: marks[i].leadingLateral,
      });
    });
  });

  it("never carries the snapshot to the browser", () => {
    const [card] = shopCardsFromRows([good], vi.fn());
    expect(Object.keys(card)).not.toContain("snapshot");
  });
});
