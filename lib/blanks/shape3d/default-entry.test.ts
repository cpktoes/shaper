import { describe, expect, it } from "vitest";
import type { BlankCurves, Knot } from "@/lib/geometry/blank";
import {
  chooseDefaultEntry,
  curvesIdentical,
  printedRockerOnFile,
  rockerRmsMm,
  stationOnFileMm,
  type RockerEntry,
} from "./default-entry";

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
  { label: "T0", fromTailMm: 0, rockerMm: 60 },
  { label: "T12", fromTailMm: 500, rockerMm: 15 },
  { label: "C", fromTailMm: 1000, rockerMm: 0 },
  { label: "N12", fromTailMm: 1500, rockerMm: 30 },
  { label: "N0", fromTailMm: 2000, rockerMm: 120 },
];
const PRINTED_LENGTH = 2000;

describe("chooseDefaultEntry (Phase 22, D-09, D-18)", () => {
  it("always picks the Natural entry when there is one", () => {
    const entries: RockerEntry[] = [
      { name: "MO6", lengthMm: 2000, curves: curves(60, 120) },
      { name: null, lengthMm: 2000, curves: curves(90, 160) },
      { name: "HG9", lengthMm: 2000, curves: curves(61, 121) },
    ];
    expect(chooseDefaultEntry(entries, PRINTED, PRINTED_LENGTH)).toBe(1);
  });

  it("picks the plug closest to the printed rocker when there is no Natural", () => {
    const entries: RockerEntry[] = [
      { name: "HG9", lengthMm: 2000, curves: curves(80, 150) },
      { name: "MO6", lengthMm: 2000, curves: curves(62, 118) },
      { name: "R3", lengthMm: 2000, curves: curves(40, 100) },
    ];
    expect(chooseDefaultEntry(entries, PRINTED, PRINTED_LENGTH)).toBe(1);
    expect(rockerRmsMm(entries[1].curves, PRINTED)).toBeLessThan(rockerRmsMm(entries[0].curves, PRINTED));
  });

  it("breaks a tie by the name first A to Z", () => {
    const entries: RockerEntry[] = [
      { name: "TP", lengthMm: 2000, curves: curves(60, 120) },
      { name: "FBC", lengthMm: 2000, curves: curves(60, 120) },
    ];
    expect(chooseDefaultEntry(entries, PRINTED, PRINTED_LENGTH)).toBe(1);
  });

  it("takes a single entry as its own default, and refuses none", () => {
    expect(chooseDefaultEntry([{ name: "HG9", lengthMm: 2000, curves: curves(60, 120) }], [], PRINTED_LENGTH)).toBe(0);
    expect(() => chooseDefaultEntry([], PRINTED, PRINTED_LENGTH)).toThrow();
  });
});

describe("stationOnFileMm — printed stations placed on a file's own length (Phase 22 review WR-02)", () => {
  // A print 2000 mm long and a file 18 mm shorter.
  const FILE = 1982;

  it("leaves a tail station where it is printed", () => {
    expect(stationOnFileMm("T0", 0, PRINTED_LENGTH, FILE)).toBe(0);
    expect(stationOnFileMm("T12", 500, PRINTED_LENGTH, FILE)).toBe(500);
  });

  it("puts a nose station as far in from the file's nose as it is printed, 18 mm closer to the tail", () => {
    expect(stationOnFileMm("N12", 1500, PRINTED_LENGTH, FILE)).toBe(1482);
    expect(stationOnFileMm("N0", 2000, PRINTED_LENGTH, FILE)).toBe(FILE);
  });

  it("scales the centre to the same fraction of the length", () => {
    expect(stationOnFileMm("C", 1000, PRINTED_LENGTH, FILE)).toBe(991);
  });

  it("keeps a station inside the file", () => {
    expect(stationOnFileMm("N0", 1990, PRINTED_LENGTH, FILE)).toBe(1972);
    expect(stationOnFileMm("N12", 5, PRINTED_LENGTH, 100)).toBe(0);
  });

  it("is the same on a file as long as its print", () => {
    for (const station of PRINTED) {
      expect(stationOnFileMm(station.label, station.fromTailMm, PRINTED_LENGTH, PRINTED_LENGTH)).toBe(station.fromTailMm);
    }
  });

  it("places every printed rocker station and keeps the heights", () => {
    expect(printedRockerOnFile(PRINTED, PRINTED_LENGTH, FILE)).toEqual([
      { fromTailMm: 0, rockerMm: 60 },
      { fromTailMm: 500, rockerMm: 15 },
      { fromTailMm: 991, rockerMm: 0 },
      { fromTailMm: 1482, rockerMm: 30 },
      { fromTailMm: 1982, rockerMm: 120 },
    ]);
  });

  it("reads each entry on its own length when choosing the default", () => {
    const flat = (length: number): Pick<BlankCurves, "thickness" | "width"> => ({
      thickness: [
        [0, 20],
        [length / 2, 70],
        [length, 20],
      ],
      width: [
        [0, 300],
        [length / 2, 560],
        [length, 0],
      ],
    });
    // The long entry sits half a millimetre off the printed rocker at every printed station; the short one, 18 mm
    // shorter, has the printed rocker exactly at the places its own length puts the printed stations.
    const long: BlankCurves = {
      ...flat(2000),
      rocker: [
        [0, 60.5],
        [500, 15.5],
        [1000, 0.5],
        [1500, 30.5],
        [2000, 120.5],
      ],
    };
    const short: BlankCurves = {
      ...flat(FILE),
      rocker: [
        [0, 60],
        [500, 15],
        [991, 0],
        [1482, 30],
        [1982, 120],
      ],
    };
    const entries: RockerEntry[] = [
      { name: "AA", lengthMm: 2000, curves: long },
      { name: "BB", lengthMm: FILE, curves: short },
    ];
    expect(rockerRmsMm(short, printedRockerOnFile(PRINTED, PRINTED_LENGTH, FILE))).toBeCloseTo(0, 9);
    // Read at the printed places instead (the old way), the short entry's nose stations land 18 mm out
    // and the long entry would have stood first.
    expect(rockerRmsMm(short, PRINTED)).toBeGreaterThan(0.5);
    expect(chooseDefaultEntry(entries, PRINTED, PRINTED_LENGTH)).toBe(1);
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
