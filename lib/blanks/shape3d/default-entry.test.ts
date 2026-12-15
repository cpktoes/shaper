import { describe, expect, it } from "vitest";
import type { BlankCurves, Knot } from "@/lib/geometry/blank";
import { chooseDefaultEntry, curvesIdentical, rockerRmsMm, type RockerEntry } from "./default-entry";

/** A synthetic blank 2000 mm long whose rocker rises `tail` at the tail and `nose` at the nose. */
function curves(tail: number, nose: number): BlankCurves {
  const rocker: Knot[] = [
    [0, tail],
    [500, tail / 4],
    [1000, 0],
    [1500, nose / 4],
    [2000, nose],
  ];
  return {
    rocker,
    thickness: [
      [0, 20],
      [1000, 70],
      [2000, 20],
    ],
    width: [
      [0, 300],
      [1000, 560],
      [2000, 0],
    ],
  };
}

const PRINTED = [
  { fromTailMm: 0, rockerMm: 60 },
  { fromTailMm: 500, rockerMm: 15 },
  { fromTailMm: 1000, rockerMm: 0 },
  { fromTailMm: 1500, rockerMm: 30 },
  { fromTailMm: 2000, rockerMm: 120 },
];

describe("chooseDefaultEntry (Phase 22, D-09, D-18)", () => {
  it("always picks the Natural entry when there is one", () => {
    const entries: RockerEntry[] = [
      { name: "MO6", curves: curves(60, 120) },
      { name: null, curves: curves(90, 160) },
      { name: "HG9", curves: curves(61, 121) },
    ];
    expect(chooseDefaultEntry(entries, PRINTED)).toBe(1);
  });

  it("picks the plug closest to the printed rocker when there is no Natural", () => {
    const entries: RockerEntry[] = [
      { name: "HG9", curves: curves(80, 150) },
      { name: "MO6", curves: curves(62, 118) },
      { name: "R3", curves: curves(40, 100) },
    ];
    expect(chooseDefaultEntry(entries, PRINTED)).toBe(1);
    expect(rockerRmsMm(entries[1].curves, PRINTED)).toBeLessThan(rockerRmsMm(entries[0].curves, PRINTED));
  });

  it("breaks a tie by the name first A to Z", () => {
    const entries: RockerEntry[] = [
      { name: "TP", curves: curves(60, 120) },
      { name: "FBC", curves: curves(60, 120) },
    ];
    expect(chooseDefaultEntry(entries, PRINTED)).toBe(1);
  });

  it("takes a single entry as its own default, and refuses none", () => {
    expect(chooseDefaultEntry([{ name: "HG9", curves: curves(60, 120) }], [])).toBe(0);
    expect(() => chooseDefaultEntry([], PRINTED)).toThrow();
  });
});

describe("curvesIdentical (the duplicates rule)", () => {
  it("finds two copies of the same curves identical", () => {
    expect(curvesIdentical(curves(60, 120), curves(60, 120))).toBe(true);
  });

  it("holds a 0.005 mm difference to be the same and a 0.02 mm difference not", () => {
    const a = curves(60, 120);
    const near = curves(60, 120);
    near.width[1] = [1000, 560.005];
    expect(curvesIdentical(a, near)).toBe(true);
    const off = curves(60, 120);
    off.thickness[1] = [1000, 70.02];
    expect(curvesIdentical(a, off)).toBe(false);
  });

  it("finds a different knot count different", () => {
    const a = curves(60, 120);
    const b = curves(60, 120);
    b.rocker = [...b.rocker.slice(0, 2), [750, 2], ...b.rocker.slice(2)];
    expect(curvesIdentical(a, b)).toBe(false);
  });
});
