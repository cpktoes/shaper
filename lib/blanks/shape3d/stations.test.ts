import { describe, expect, it } from "vitest";
import { printedBlankStations } from "@/lib/geometry/board-profile";
import type { BlankRecord } from "@/lib/geometry/blank";
import { inchesToMm, mm } from "@/lib/geometry/units";
import { BLANK_LENGTH_MAX_MM, BLANK_STATIONS_MAX } from "../catalog";
import { sixInchStations, type StationSampler } from "./stations";

const SAMPLE: StationSampler = {
  rocker: (x) => 0.00001 * (x - 900) ** 2,
  thickness: (x) => 60 + x / 1000,
  width: (x) => 500 - Math.abs(x - 900) * 0.1,
};

describe("sixInchStations", () => {
  it("lists a 72-inch blank as T0 … T30, C, N30 … N0", () => {
    const stations = sixInchStations(inchesToMm(72), SAMPLE);
    expect(stations.map((s) => s.label)).toEqual([
      "T0", "T6", "T12", "T18", "T24", "T30", "C", "N30", "N24", "N18", "N12", "N6", "N0",
    ]);
  });

  it("puts every station in order, the centre at exactly half, the nose marks measured from the nose", () => {
    const length = mm(1880.4);
    const stations = sixInchStations(length, SAMPLE);
    stations.forEach((s, i) => {
      if (i > 0) expect(s.fromTailMm).toBeGreaterThan(stations[i - 1].fromTailMm);
    });
    expect(stations.find((s) => s.label === "C")?.fromTailMm).toBe(940.2);
    expect(stations[0].fromTailMm).toBe(0);
    expect(stations[stations.length - 1].fromTailMm).toBe(1880.4);
    expect(stations.find((s) => s.label === "N12")?.fromTailMm).toBeCloseTo(1880.4 - inchesToMm(12), 3);
    // No mark within three inches of the centre.
    for (const s of stations) {
      if (s.label !== "C") expect(Math.abs(s.fromTailMm - 940.2)).toBeGreaterThanOrEqual(inchesToMm(3) - 1e-9);
    }
  });

  it("samples every figure at its station, to the hundredth, with no gap and no note", () => {
    for (const s of sixInchStations(mm(2000), SAMPLE)) {
      expect(s.rockerMm).toBeCloseTo(SAMPLE.rocker(s.fromTailMm), 2);
      expect(s.thicknessMm).toBeCloseTo(SAMPLE.thickness(s.fromTailMm), 2);
      expect(s.widthMm).toBeCloseTo(SAMPLE.width(s.fromTailMm), 2);
      expect(s.flag).toBeNull();
    }
  });

  it("names the stations the DATASHEET reads on every blank 30 inches or longer", () => {
    for (let inches = 30; inches <= 156; inches += 1.5) {
      const record = { stations: sixInchStations(inchesToMm(inches), SAMPLE) } as BlankRecord;
      const printed = printedBlankStations(record);
      for (const key of ["tailTip", "tail12", "center", "nose12", "noseTip"] as const) {
        expect(printed[key].thickness, `${inches}" ${key}`).not.toBeNull();
      }
    }
  });

  it("keeps to the catalogue's station limit up to about 15'6\", and refuses a list past it", () => {
    // 33 stations first at 186" (k = 15 marks each side); every maker's blank is far shorter.
    for (let inches = 30; inches < 186; inches += 0.5) {
      expect(sixInchStations(inchesToMm(inches), SAMPLE).length).toBeLessThanOrEqual(BLANK_STATIONS_MAX);
    }
    expect(() => sixInchStations(mm(BLANK_LENGTH_MAX_MM), SAMPLE)).toThrow(/over 32/);
  });
});
