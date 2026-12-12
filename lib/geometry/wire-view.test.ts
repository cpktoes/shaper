import { describe, expect, it } from "vitest";
import { dragWireView, projectWire, WIRE_OPENING, WIRE_PITCH_MOST, type WireModel } from "./wire-view";

/** A made-up board: a deck line above a bottom line, a closed outline and one fin. */
const model: WireModel = {
  length: 1800,
  deck: [
    [
      [-900, 0, 20],
      [900, 0, 20],
    ],
  ],
  bottom: [
    [
      [-900, 0, -20],
      [900, 0, -20],
    ],
  ],
  outline: [
    [-900, 0, 0],
    [0, 250, 0],
    [900, 0, 0],
    [0, -250, 0],
  ],
  fins: [
    [
      [-800, 0, -20],
      [-700, 0, -20],
      [-780, 0, -130],
    ],
  ],
};

describe("projectWire — the wire drawing seen at a yaw and a pitch", () => {
  it("side-on with no turn, screen x is the board's own x and screen y is minus its height", () => {
    const side = projectWire(model, 0, 0);
    expect(side.near).toBe("M-900 -20L900 -20");
    expect(side.far).toBe("M-900 20L900 20");
    expect(side.outline).toBe("M-900 0L0 0L900 0L0 0Z");
    expect(side.fins).toEqual(["M-800 20L-700 20L-780 130Z"]);
  });

  it("from above the bottom is the far face and the fins lie behind the fill; from below the other way round", () => {
    const above = projectWire(model, 0, 0.6);
    expect(above.finsBehind).toBe(true);
    expect(above.far).toBe(projectWire({ ...model, deck: [] }, 0, 0.6).far);
    const below = projectWire(model, 0, -0.6);
    expect(below.finsBehind).toBe(false);
    expect(below.far).toBe(projectWire({ ...model, bottom: [] }, 0, -0.6).far);
  });

  it("the box holds every point with a margin, and an empty model gets a unit box", () => {
    const side = projectWire(model, 0, 0).viewBox.split(" ").map(Number);
    expect(side[0]).toBeLessThan(-900);
    expect(side[0] + side[2]).toBeGreaterThan(900);
    const turned = projectWire(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch).viewBox.split(" ").map(Number);
    expect(turned.every(Number.isFinite)).toBe(true);
    expect(turned[2]).toBeGreaterThan(0);
    expect(turned[3]).toBeGreaterThan(0);
    expect(projectWire({ length: 0, deck: [], bottom: [], outline: [], fins: [] }, 0, 0).viewBox).toBe("0 0 1 1");
  });
});

describe("dragWireView — a drag turns the board", () => {
  it("turns 0.01 a dot across, tips 0.006 a dot, and stops tipping at ±1.25", () => {
    expect(dragWireView(WIRE_OPENING, 100, 0).yaw).toBeCloseTo(WIRE_OPENING.yaw + 1, 9);
    expect(dragWireView(WIRE_OPENING, 0, -50).pitch).toBeCloseTo(WIRE_OPENING.pitch + 0.3, 9);
    expect(dragWireView(WIRE_OPENING, 0, -10_000).pitch).toBe(WIRE_PITCH_MOST);
    expect(dragWireView(WIRE_OPENING, 0, 10_000).pitch).toBe(-WIRE_PITCH_MOST);
  });
});
