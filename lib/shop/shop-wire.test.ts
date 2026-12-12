import { describe, expect, it } from "vitest";
import { designFinPlacement } from "@/lib/geometry/design";
import { dragWireView, projectWire, WIRE_OPENING, WIRE_PITCH_MOST } from "@/lib/geometry/wire-view";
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

  it("carries the board's length, a fin for every FINS mark, and lines on the deck and the bottom", () => {
    expect(model.length).toBe(fields.outline.length);
    expect(model.fins).toHaveLength(designFinPlacement(fields).marks.length);
    expect(model.deck.length).toBeGreaterThan(10);
    expect(model.bottom.length).toBeGreaterThan(10);
    expect(model.outline.length).toBeGreaterThan(20);
  });

  it("is centred on the board's middle along its length, and the deck stands above the bottom", () => {
    const xs = model.outline.map((p) => p[0]);
    // The rail's apex stops a little short of each tip, so within an inch.
    expect(Math.abs(Math.min(...xs) + fields.outline.length / 2)).toBeLessThan(inchesToMm(1));
    expect(Math.abs(Math.max(...xs) - fields.outline.length / 2)).toBeLessThan(inchesToMm(1));
    const meanZ = (lines: readonly (readonly (readonly number[])[])[]) => {
      const zs = lines.flat().map((p) => p[2]);
      return zs.reduce((a, b) => a + b, 0) / zs.length;
    };
    expect(meanZ(model.deck)).toBeGreaterThan(meanZ(model.bottom));
  });

  it("hangs every fin below the bottom, in the tail half", () => {
    for (const fin of model.fins) {
      const lowest = Math.min(...fin.map((p) => p[2]));
      const bottomLow = Math.min(...model.bottom.flat().map((p) => p[2]));
      expect(lowest).toBeLessThan(bottomLow);
      for (const p of fin) expect(p[0]).toBeLessThan(0);
    }
  });

  it("builds for every stand-in board", () => {
    for (const row of rows) expect(() => shopWireModel(parseSnapshot(row.snapshot))).not.toThrow();
  }, 60_000); // twenty surfaces: about two seconds on a quiet machine

});

describe("projectWire and dragWireView — the drawing turned in the hand", () => {
  const model = shopWireModel(fieldsOf("Channel Bottom Thruster"));

  it("from above, draws the bottom's lines behind the deck and the fins behind the fill; from below, the other way round", () => {
    const above = projectWire(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch);
    expect(above.finsBehind).toBe(true);
    const below = projectWire(model, WIRE_OPENING.yaw, -0.6);
    expect(below.finsBehind).toBe(false);
    expect(above.far).toBe(projectWire({ ...model, deck: [] }, WIRE_OPENING.yaw, WIRE_OPENING.pitch).far);
    expect(below.near).toBe(projectWire({ ...model, deck: [] }, WIRE_OPENING.yaw, -0.6).near);
    expect(above.outline.endsWith("Z")).toBe(true);
    expect(above.fins).toHaveLength(model.fins.length);
  });

  it("looked at side-on with no turn, the screen x is the board's own x and the box holds the whole board", () => {
    const side = projectWire({ ...model, deck: [], bottom: [], fins: [], outline: [[-900, 0, 0], [900, 0, 30]] }, 0, 0);
    expect(side.outline).toBe("M-900 0L900 -30Z");
    const [x, , w] = side.viewBox.split(" ").map(Number);
    expect(x).toBeLessThanOrEqual(-900);
    expect(x + w).toBeGreaterThanOrEqual(900);
  });

  it("a drag turns freely across and stops tipping at ±1.25", () => {
    expect(dragWireView(WIRE_OPENING, 100, 0).yaw).toBeCloseTo(WIRE_OPENING.yaw + 1, 9);
    expect(dragWireView(WIRE_OPENING, 0, -10_000).pitch).toBe(WIRE_PITCH_MOST);
    expect(dragWireView(WIRE_OPENING, 0, 10_000).pitch).toBe(-WIRE_PITCH_MOST);
  });
});
