import { describe, expect, it } from "vitest";
import type { BlankCurves, Knot } from "@/lib/geometry/blank";
import { chooseDefaultEntry, printedRockerOnFile, rockerRmsMm, type RockerEntry } from "./default-entry";
import { MAKER_DEFAULT_ROCKERS, chooseMakerDefault, rockerAtPrintedStations } from "./maker-defaults";
import { PLUG_NAMES } from "./plug-names";

// Invented curves throughout: these entries prove the choice's rules, not any maker's figures.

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

/** Shaped like Arctic's 5'8" SB: a flat Natural and four plugs, in the generator's kept order. */
const WITH_NATURAL: RockerEntry[] = [
  { name: null, lengthMm: 2000, curves: curves(30, 80) },
  { name: "HG9", lengthMm: 2000, curves: curves(58, 118) },
  { name: "Lost Driver", lengthMm: 2000, curves: curves(70, 140) },
  { name: "MO6", lengthMm: 2000, curves: curves(66, 130) },
  { name: "TP", lengthMm: 2000, curves: curves(50, 100) },
];

/** Shaped like a no-Natural blank (6'0" SB): COLE66 lies closest to the print, so the old rule picks it. */
const NO_NATURAL: RockerEntry[] = [
  { name: "COLE66", lengthMm: 2000, curves: curves(61, 121) },
  { name: "HG9", lengthMm: 2000, curves: curves(80, 150) },
  { name: "MO6", lengthMm: 2000, curves: curves(45, 100) },
];

describe("chooseMakerDefault — a maker's own default rocker (Arctic Foam, 2026-12-18)", () => {
  it("leads with the maker's plug on a blank that has a Natural, the old rule still pointing at the Natural", () => {
    const choice = chooseMakerDefault("Arctic Foam", `5'8" SB`, WITH_NATURAL, PRINTED, PRINTED_LENGTH);
    expect(choice).toEqual({ index: 1, ruleIndex: 0, asked: "HG9", fellBack: false });
    expect(WITH_NATURAL[choice.ruleIndex].name).toBeNull();
  });

  it("leads with the maker's plug on a blank with no Natural, where the old rule picks the closest plug", () => {
    const choice = chooseMakerDefault("Arctic Foam", `6'0" SB`, NO_NATURAL, PRINTED, PRINTED_LENGTH);
    expect(NO_NATURAL[choice.index].name).toBe("MO6");
    expect(NO_NATURAL[choice.ruleIndex].name).toBe("COLE66");
    expect(choice.ruleIndex).toBe(chooseDefaultEntry(NO_NATURAL, PRINTED, PRINTED_LENGTH));
    expect(choice).toMatchObject({ asked: "MO6", fellBack: false });
  });

  it("answers exactly as the old rule on any blank the table does not list", () => {
    for (const [vendor, name, entries] of [
      ["Arctic Foam", `8'0" X`, WITH_NATURAL],
      ["US Blanks", `5'8" SB`, WITH_NATURAL],
      ["Arctic Foam", `9'9" Q`, NO_NATURAL],
      ["Marko Foam", `6'0" M`, [{ name: null, lengthMm: 2000, curves: curves(30, 80) }]],
    ] as const) {
      const choice = chooseMakerDefault(vendor, name, entries, PRINTED, PRINTED_LENGTH);
      const rule = chooseDefaultEntry(entries, PRINTED, PRINTED_LENGTH);
      expect(choice, `${vendor} ${name}`).toEqual({ index: rule, ruleIndex: rule, asked: null, fellBack: false });
    }
  });

  it("falls back to the old rule, and says so, when the maker's plug has no file on this blank", () => {
    const table = { "Test Foam": { [`6'6" T`]: "Retro" } };
    const choice = chooseMakerDefault("Test Foam", `6'6" T`, NO_NATURAL, PRINTED, PRINTED_LENGTH, table);
    const rule = chooseDefaultEntry(NO_NATURAL, PRINTED, PRINTED_LENGTH);
    expect(choice).toEqual({ index: rule, ruleIndex: rule, asked: "Retro", fellBack: true });
  });

  it("is still the plug's index when the maker's pick is the one the old rule would pick anyway", () => {
    const entries: RockerEntry[] = [
      { name: "HG9", lengthMm: 2000, curves: curves(80, 150) },
      { name: "MO6", lengthMm: 2000, curves: curves(61, 121) },
    ];
    const choice = chooseMakerDefault("Arctic Foam", `6'1" SBP`, entries, PRINTED, PRINTED_LENGTH);
    expect(choice).toEqual({ index: 1, ruleIndex: 1, asked: "MO6", fellBack: false });
  });
});

describe("MAKER_DEFAULT_ROCKERS — the founder's table", () => {
  it("lists exactly Arctic Foam's seven blanks", () => {
    expect(Object.keys(MAKER_DEFAULT_ROCKERS)).toEqual(["Arctic Foam"]);
    expect(MAKER_DEFAULT_ROCKERS["Arctic Foam"]).toEqual({
      [`5'8" SB`]: "HG9",
      [`6'0" SB`]: "MO6",
      [`6'1" SBP`]: "MO6",
      [`6'4" SBM`]: "MO6",
      [`6'8" SBM`]: "MO6",
      [`7'0" SB`]: "HG9",
      [`7'4" SB`]: "HG9",
    });
  });

  it("names only allow-listed plug rockers, never the Natural", () => {
    const plugs = new Set(Object.values(PLUG_NAMES));
    for (const row of Object.values(MAKER_DEFAULT_ROCKERS)) {
      for (const [blank, plug] of Object.entries(row)) {
        expect(plugs.has(plug), blank).toBe(true);
        expect(plug, blank).not.toBe("Natural");
      }
    }
  });
});

describe("rockerAtPrintedStations — a rocker read at the printed stations", () => {
  it("reads the rocker where each printed station falls on the entry's own length", () => {
    // On its printed length the knots are read exactly where printed.
    expect(rockerAtPrintedStations(curves(60, 120), 2000, PRINTED, PRINTED_LENGTH)).toEqual([
      { label: "T0", printedMm: 60, fileMm: 60 },
      { label: "T12", printedMm: 15, fileMm: 15 },
      { label: "C", printedMm: 0, fileMm: 0 },
      { label: "N12", printedMm: 30, fileMm: 30 },
      { label: "N0", printedMm: 120, fileMm: 120 },
    ]);
  });

  it("reads a nose station as far in from the nose as printed on a shorter file, and agrees with the RMS", () => {
    const shorter: BlankCurves = {
      ...curves(0, 0),
      rocker: [
        [0, 50],
        [1000, 0],
        [1980, 100],
      ],
    };
    const read = rockerAtPrintedStations(shorter, 1980, PRINTED, PRINTED_LENGTH);
    expect(read.map((station) => station.label)).toEqual(["T0", "T12", "C", "N12", "N0"]);
    expect(read[4].fileMm).toBeCloseTo(100, 6);
    const rms = Math.sqrt(read.reduce((sum, s) => sum + (s.fileMm - s.printedMm) ** 2, 0) / read.length);
    expect(rms).toBeCloseTo(rockerRmsMm(shorter, printedRockerOnFile(PRINTED, PRINTED_LENGTH, 1980)), 9);
  });
});
