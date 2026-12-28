import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LIMITS, TIER_IDS } from "@/lib/entitlements/tier-table";
import {
  MEASURE_PROFILE,
  RACK_SPEED_MAX_FREEZE_MS,
  RACK_SPEED_MAX_LATER_MS,
  flipStandInGuard,
  median,
  rackSpeedVerdict,
} from "./rack-measure";
import { RACK_STAND_IN_MAX_COUNT } from "./rack-stand-in";

/** Phase 28 (D-19): the judgment `scripts/measure-rack.ts` prints is tested here, so the script only has to measure. */

describe("the pretend phone and the visits it makes", () => {
  it("is the planning research's, so its figures can be compared with the ones measured then", () => {
    expect(MEASURE_PROFILE).toEqual({
      device: "Pixel 7",
      cpuSlowdown: 4,
      downloadMbps: 1.6,
      latencyMs: 150,
      runs: 3,
      port: 3201,
      fewBoards: 3,
      manyBoards: 100,
    });
  });

  it("measures the most boards any plan saves, and the practice rack can hold them", () => {
    expect(MEASURE_PROFILE.manyBoards).toBe(Math.max(...TIER_IDS.map((id) => LIMITS[id].savedBoards)));
    expect(MEASURE_PROFILE.manyBoards).toBeLessThanOrEqual(RACK_STAND_IN_MAX_COUNT);
  });
});

describe("median", () => {
  it("is the middle value, whatever order they came in, and leaves the list alone", () => {
    const values = [3, 1, 2];
    expect(median(values)).toBe(2);
    expect(values).toEqual([3, 1, 2]);
    expect(median([1000, 9, 200])).toBe(200);
    expect(median([7])).toBe(7);
  });

  it("is the midpoint of the two middle values when the count is even", () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it("throws on an empty list", () => {
    expect(() => median([])).toThrow(/nothing was measured/);
  });
});

describe("rackSpeedVerdict: D-19's two numbers", () => {
  it("holds them: 2.0 s later at most, and no freeze of a second", () => {
    expect(RACK_SPEED_MAX_LATER_MS).toBe(2000);
    expect(RACK_SPEED_MAX_FREEZE_MS).toBe(1000);
  });

  it("passes the research's own figures with the fix, and quotes both", () => {
    const verdict = rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 5800, longestFreezeMs: 480 });
    expect(verdict.pass).toBe(true);
    expect(verdict.lines).toHaveLength(2);
    expect(verdict.lines[0]).toContain("1.0 s later");
    expect(verdict.lines[0]).toMatch(/: pass$/);
    expect(verdict.lines[1]).toContain("0.48 s");
    expect(verdict.lines[1]).toMatch(/: pass$/);
  });

  it("fails on the first number alone when a hundred boards come too late", () => {
    const verdict = rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 8200, longestFreezeMs: 480 });
    expect(verdict.pass).toBe(false);
    expect(verdict.lines[0]).toContain("3.4 s later");
    expect(verdict.lines[0]).toMatch(/: FAIL$/);
    expect(verdict.lines[1]).toMatch(/: pass$/);
  });

  it("fails on the second number alone at a freeze of exactly a second: under means under", () => {
    const verdict = rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 5800, longestFreezeMs: 1000 });
    expect(verdict.pass).toBe(false);
    expect(verdict.lines[0]).toMatch(/: pass$/);
    expect(verdict.lines[1]).toMatch(/: FAIL$/);
    expect(rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 5800, longestFreezeMs: 999 }).pass).toBe(true);
  });

  it("lets exactly two seconds later pass and one millisecond more fail, and the near miss shows its milliseconds", () => {
    expect(rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 6800, longestFreezeMs: 480 }).pass).toBe(true);
    const nearMiss = rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 6801, longestFreezeMs: 480 });
    expect(nearMiss.pass).toBe(false);
    expect(nearMiss.lines[0]).toContain("2001 ms");
  });

  it("never judges a figure that wasn't measured", () => {
    expect(() => rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: Number.NaN, longestFreezeMs: 480 })).toThrow(/manyDrawnMs/);
    expect(() => rackSpeedVerdict({ fewDrawnMs: 4800, manyDrawnMs: 5800, longestFreezeMs: Number.POSITIVE_INFINITY })).toThrow(/longestFreezeMs/);
  });
});

describe("flipStandInGuard: the one change to the scratch copy", () => {
  const REAL = readFileSync(fileURLToPath(new URL("./rack-stand-in.ts", import.meta.url)), "utf8");

  it("changes exactly one line of the repository's real file, and that line stops asking what kind of build it is", () => {
    const flipped = flipStandInGuard(REAL);
    const before = REAL.split("\n");
    const after = flipped.split("\n");
    expect(after).toHaveLength(before.length);
    const changed = before.flatMap((line, i) => (line === after[i] ? [] : [i]));
    expect(changed).toHaveLength(1);
    expect(before[changed[0]]).toContain('nodeEnv !== "production"');
    expect(after[changed[0]].trim()).toBe('return input.flag === "1";');
    // It is the practice rack's own switch that changed, not some other line of the file.
    const switchStart = before.findIndex((line) => line.startsWith("export function rackStandInRouteEnabled("));
    expect(switchStart).toBeGreaterThanOrEqual(0);
    expect(changed[0]).toBe(switchStart + 1);
  });

  it("throws on text without the switch, naming what it looked for", () => {
    expect(() => flipStandInGuard("export const nothing = 1;")).toThrow(/found 0 times.*input\.nodeEnv !== "production"/);
  });

  it("throws when the switch is there twice, and on a copy already changed", () => {
    expect(() => flipStandInGuard(REAL + REAL)).toThrow(/found 2 times/);
    expect(() => flipStandInGuard(flipStandInGuard(REAL))).toThrow(/found 0 times/);
  });
});
