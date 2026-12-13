import { describe, expect, it } from "vitest";
import { designFinPlacement } from "@/lib/geometry/design";
import { turnAngle } from "@/lib/geometry/view-3d";
import { dragWireTurn, projectWire, wireFrame, wireScreenOf, wireTurnAt, WIRE_OPENING, type WireLine, type WireModel } from "@/lib/geometry/wire-view";
import { inchesToMm } from "@/lib/geometry/units";
import { parseSnapshot } from "@/lib/models/design-snapshot";
import { shopWireModel } from "./shop-wire";
import { standInShopRows } from "./shop-stand-in";

const rows = standInShopRows(20);
const fieldsOf = (name: string) => {
  const row = rows.find((r) => r.name === name);
  if (!row) throw new Error(`no stand-in ${name}`);
  return parseSnapshot(row.snapshot);
};

describe("shopWireModel — the 3D page's own surface and fins, thinned for the Shop's preview (sketch 024)", () => {
  const fields = fieldsOf(`Shortboard 6'0"`);
  const model = shopWireModel(fields);

  it("carries the board's length, a fin for every FINS mark, rings and lines on the deck and the bottom, each point with its facing", () => {
    expect(model.length).toBe(fields.outline.length);
    expect(model.fins).toHaveLength(designFinPlacement(fields).marks.length);
    expect(model.rings.length).toBeGreaterThan(10);
    expect(model.deck.length).toBeGreaterThan(10);
    expect(model.bottom.length).toBeGreaterThan(10);
    expect(model.outline.length).toBeGreaterThan(20);
    for (const line of [...model.rings, ...model.deck, ...model.bottom]) {
      expect(line.normals).toHaveLength(line.points.length);
      expect(line.hollow).toHaveLength(line.points.length);
    }
  });

  it("is centred on the board's middle along its length, and the deck stands above the bottom", () => {
    const xs = model.outline.map((p) => p[0]);
    // The rail's apex stops a little short of each tip, so within an inch.
    expect(Math.abs(Math.min(...xs) + fields.outline.length / 2)).toBeLessThan(inchesToMm(1));
    expect(Math.abs(Math.max(...xs) - fields.outline.length / 2)).toBeLessThan(inchesToMm(1));
    const meanZ = (lines: readonly WireLine[]) => {
      const zs = lines.flatMap((line) => line.points).map((p) => p[2]);
      return zs.reduce((a, b) => a + b, 0) / zs.length;
    };
    expect(meanZ(model.deck)).toBeGreaterThan(meanZ(model.bottom));
  });

  it("hangs every fin below the bottom, in the tail half", () => {
    for (const fin of model.fins) {
      const lowest = Math.min(...fin.map((p) => p[2]));
      const bottomLow = Math.min(...model.bottom.flatMap((line) => line.points).map((p) => p[2]));
      expect(lowest).toBeLessThan(bottomLow);
      for (const p of fin) expect(p[0]).toBeLessThan(0);
    }
  });

  it("builds for every stand-in board", () => {
    for (const row of rows) expect(() => shopWireModel(parseSnapshot(row.snapshot))).not.toThrow();
  }, 60_000); // twenty surfaces: about two seconds on a quiet machine

  it("finds no hollow on a flat bottom", () => {
    expect([...model.rings, ...model.deck, ...model.bottom].flatMap((line) => line.hollow).filter((h) => h !== 0)).toHaveLength(0);
  });
});

/** Every point of the model's lines with its hollow. */
const hollowPoints = (model: WireModel) =>
  [...model.rings, ...model.deck, ...model.bottom].flatMap((line) => line.points.map((p, i) => ({ p, hollow: line.hollow[i] })));

describe("projectWire and dragWireTurn — the drawing turned in the hand", () => {
  const model = shopWireModel(fieldsOf("Channel Bottom Thruster"));

  it("finds the channels' hollows on the bottom's side, away from the tips", () => {
    const hollow = hollowPoints(model).filter(({ hollow }) => hollow !== 0);
    expect(hollow.length).toBeGreaterThan(0);
    const away = hollow.filter(({ p }) => Math.abs(p[0]) < model.length / 2 - inchesToMm(6));
    expect(away.length).toBeGreaterThan(0);
    for (const { hollow: h } of away) expect(h).toBe(-1);
  });

  it("from above, draws the fins behind the fill; from below, in front", () => {
    const above = projectWire(model, WIRE_OPENING);
    expect(above.finsBehind).toBe(true);
    const below = projectWire(model, wireTurnAt(-0.5, -0.6));
    expect(below.finsBehind).toBe(false);
    expect(above.outline.endsWith("Z")).toBe(true);
    expect(above.fins).toHaveLength(model.fins.length);
  });

  it("looked at side-on with no turn, the screen x is the board's own x; the frame holds the whole made-up board as it opens", () => {
    const madeUp: WireModel = { ...model, rings: [], deck: [], bottom: [], fins: [], outline: [[-900, 0, 0], [900, 0, 30]] };
    expect(projectWire(madeUp, wireTurnAt(0, 0)).outline).toBe("M-900 0L900 -30Z");
    const [x, , w] = wireFrame(madeUp).split(" ").map(Number);
    const xs = madeUp.outline.map((p) => wireScreenOf(WIRE_OPENING)(p)[0]);
    expect(x).toBeLessThanOrEqual(Math.min(...xs));
    expect(x + w).toBeGreaterThanOrEqual(Math.max(...xs));
  });

  it("a drag of the drawing's shorter side turns the board half a turn, and the same drag back lands where it began", () => {
    const short = 380;
    const turned = dragWireTurn(WIRE_OPENING, short, 0, short);
    expect(Math.abs(turnAngle(turned, WIRE_OPENING) - Math.PI)).toBeLessThanOrEqual(1e-12);
    const back = dragWireTurn(turned, -short, 0, short);
    // Read number by number: an angle this small is lost in acos's rounding.
    back.forEach((v, i) => expect(Math.abs(v - WIRE_OPENING[i])).toBeLessThanOrEqual(1e-12));
  });
});
