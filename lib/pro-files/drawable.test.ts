import { describe, expect, it } from "vitest";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { phase16SurfaceBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "@/lib/geometry/__fixtures__/phase17-channel-boards";
import { BOARD_LENGTH_RANGE_IN } from "@/lib/geometry/board";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { inchesToMm, mm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { ANY_VALUE_MAX, isDrawableBoard } from "./drawable";

/**
 * The route's "can a file be drawn from this board" check (Phase 26 code review, CR-01). Two promises, both held here:
 * every real board passes (every preset, the 151 fixture boards the byte-identity tests use, the size extremes), and
 * the numbers that made the .brd writer run for minutes (a Width of 1e12, 1e20, 1e300, a rocker height of 1e300) do not.
 */

/** A real board, as the page sends it. */
function board(presetIndex = 0, name = "Shortboard"): DesignSnapshotFields {
  return {
    ...presetDesignFields(BOARD_PRESETS[presetIndex]),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: name,
    finSystem: "fcs2",
  };
}

/** The board as the route hands it on: read through the save's own validator, as `serve.ts` does. */
function readAsTheRouteReadsIt(fields: DesignSnapshotFields): DesignSnapshotFields {
  return parseSnapshot(buildSnapshot(fields));
}

function withWidth(fields: DesignSnapshotFields, widePointWidth: number): DesignSnapshotFields {
  return { ...fields, outline: { ...fields.outline, widePointWidth: mm(widePointWidth) } };
}

function withLift(fields: DesignSnapshotFields, key: "noseTip" | "nose12" | "tail12" | "tailTip", value: number): DesignSnapshotFields {
  return { ...fields, rocker: { ...fields.rocker, [key]: mm(value) } };
}

describe("every real board passes", () => {
  it("each of the presets, as its card opens it", () => {
    for (const [index, preset] of BOARD_PRESETS.entries()) {
      expect(isDrawableBoard(readAsTheRouteReadsIt(board(index, preset.id))), preset.id).toBe(true);
    }
  });

  it("each of the 151 fixture boards the byte-identity tests use", () => {
    const boards = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];
    expect(boards).toHaveLength(151);
    for (const fixture of boards) {
      const sent = readAsTheRouteReadsIt({ ...fixture.fields, boardName: fixture.label } as DesignSnapshotFields);
      expect(isDrawableBoard(sent), fixture.label).toBe(true);
    }
  });

  it("the size extremes: 4'0" + '"' + " and 12'0" + '"' + ", the narrowest, and 31" + '"' + " wide from 7'0" + '"', () => {
    const shortest = inchesToMm(BOARD_LENGTH_RANGE_IN.min);
    const longest = inchesToMm(BOARD_LENGTH_RANGE_IN.max);
    expect(shortest).toBeCloseTo(inchesToMm(48), 6);
    expect(longest).toBeCloseTo(inchesToMm(144), 6);
    const cases: [string, number, number][] = [
      ['4\'0" x 16"', 48, 16],
      ['4\'0" x 25"', 48, 25],
      ['6\'11" x 25"', 83, 25],
      ['7\'0" x 31"', 84, 31],
      ['12\'0" x 16"', 144, 16],
      ['12\'0" x 31"', 144, 31],
    ];
    for (const [label, lengthIn, widthIn] of cases) {
      for (const [index, preset] of BOARD_PRESETS.entries()) {
        const base = board(index);
        const sized = {
          ...base,
          outline: { ...base.outline, length: inchesToMm(lengthIn), widePointWidth: inchesToMm(widthIn) },
        };
        expect(isDrawableBoard(readAsTheRouteReadsIt(sized)), `${preset.id} ${label}`).toBe(true);
      }
    }
  });

  it("a hand-set rocker of a few inches, and a flat one", () => {
    const base = readAsTheRouteReadsIt(board());
    expect(isDrawableBoard(withLift(withLift(base, "noseTip", inchesToMm(7)), "tailTip", inchesToMm(4)))).toBe(true);
    expect(isDrawableBoard(withLift(withLift(withLift(withLift(base, "noseTip", 0), "nose12", 0), "tail12", 0), "tailTip", 0))).toBe(true);
  });
});

describe("the numbers that held the server are refused", () => {
  const base = readAsTheRouteReadsIt(board());

  it.each([1e12, 1e20, 1e300])("a Width of %s is refused", (value) => {
    expect(isDrawableBoard(withWidth(base, value))).toBe(false);
  });

  it.each([1e12, 1e20, 1e300, -1e300])("a rocker height of %s is refused, on each of the four", (value) => {
    for (const key of ["noseTip", "nose12", "tail12", "tailTip"] as const) {
      expect(isDrawableBoard(withLift(base, key, value)), key).toBe(false);
    }
  });

  it("a Width past 31 inches, or on a short board past 25, is refused; a Width of nothing or less is too", () => {
    expect(isDrawableBoard(withWidth(base, inchesToMm(40)))).toBe(false);
    const short = { ...base, outline: { ...base.outline, length: inchesToMm(60), widePointWidth: inchesToMm(30) } };
    expect(isDrawableBoard(short)).toBe(false);
    expect(isDrawableBoard(withWidth(base, 0))).toBe(false);
    expect(isDrawableBoard(withWidth(base, -500))).toBe(false);
    expect(isDrawableBoard(withWidth(base, 1e-9))).toBe(false);
  });

  it("a number that is not a number, or any other number past the backstop, is refused", () => {
    expect(isDrawableBoard(withWidth(base, Number.NaN))).toBe(false);
    expect(isDrawableBoard(withWidth(base, Number.POSITIVE_INFINITY))).toBe(false);
    const nose = { ...base, outline: { ...base.outline, noseAngle: ANY_VALUE_MAX * 10 } } as DesignSnapshotFields;
    expect(isDrawableBoard(nose)).toBe(false);
    const deep = { ...base, fins: { ...base.fins, finBaseLength: 1e9 } } as unknown as DesignSnapshotFields;
    expect(isDrawableBoard(deep)).toBe(false);
  });
});
