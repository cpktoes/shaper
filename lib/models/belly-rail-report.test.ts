import { describe, expect, it } from "vitest";
import {
  boardInReach,
  boardParts,
  liftPreset,
  symmetricalLiftBoards,
  symmetricalSections,
  withCuts,
} from "@/lib/geometry/__fixtures__/symmetrical-lift-boards";
import { bottomHasLift } from "@/lib/geometry/bottom";
import { LIVE_DESIGN_RULES, summarizeDesign, summarizeDesignWith, type DesignSummaryFields } from "@/lib/geometry/design";
import { DEFAULT_FIN_PLACEMENT_SPEC } from "@/lib/geometry/fins";
import { formatBottomDepth } from "@/lib/geometry/measure-display";
import { DEFAULT_FALLBACK_ROCKER } from "@/lib/geometry/rocker";
import { inchesToMm, mm } from "@/lib/geometry/units";
import { LIFTS_ADDED_FADE } from "@/lib/geometry/volume";
import {
  BELLY_RAIL_LITRES,
  bellyRailReportLines,
  bellyRailReportStops,
  liftingCutNames,
  symmetricalRailNames,
  type BellyRailReportLitres,
} from "./belly-rail-report";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "./design-snapshot";

/**
 * The founder's read-only report of which saved boards the once-only rule moves (quick 261226-skr, D-04). Every expected
 * figure is worked out here by the app's own functions, never typed.
 */

const SECRET_NAME = "Chris's Secret Log";

/** A board as the site stores it, under a name the report must never print, read back the way the check reads each one. */
function saved(fields: DesignSummaryFields): DesignSnapshotFields {
  const stored: DesignSnapshotFields = {
    ...fields,
    rocker: fields.rocker ?? DEFAULT_FALLBACK_ROCKER,
    blank: fields.blank ?? null,
    fins: DEFAULT_FIN_PLACEMENT_SPEC,
    finsImportTemplate: true,
    boardName: SECRET_NAME,
    finSystem: "fcs2",
  };
  return parseSnapshot(Object.freeze(JSON.parse(JSON.stringify(buildSnapshot(stored)))));
}

const before = (fields: DesignSummaryFields): number =>
  summarizeDesignWith(fields, { ...LIVE_DESIGN_RULES, hardEdge: LIFTS_ADDED_FADE }).volumeLitres;
const after = (fields: DesignSummaryFields): number => summarizeDesign(fields).volumeLitres;
const depth = (inches: number) => formatBottomDepth(inchesToMm(inches), "imperial");

const LONGBOARD = liftPreset("longboard");
const BELLY = saved(withCuts(LONGBOARD, { center: "Continuous Belly / Rolled Mid", depthIn: 3 / 8 }));
const SMALL_BELLY = saved(withCuts(LONGBOARD, { center: "Continuous Belly / Rolled Mid", depthIn: 1 / 8 }));
/** A board with a lift at one end and a Symmetrical rail at the other, so the two never meet. */
const STILL = "sweep|longboard|nose|Rolled Vee";
const TRI_PLANE = saved(withCuts(LONGBOARD, { center: "Tri-Plane Hull Center" }));
const FLAT = saved(LONGBOARD);

const ALL_CLEAR = "boards that moved but should not have: 0 — every saved board was checked";
const stop = (movedWrongly: number, unchecked: number) =>
  `STOP — boards that moved but should not have: ${movedWrongly}; boards that could not be checked: ${unchecked}`;

describe("bellyRailReportLines", () => {
  it("lists a saved Longboard with a belly: short id, cut, Depth, its Symmetrical rails, both litres and the move, and never its name", () => {
    expect(BELLY.boardName).toBe(SECRET_NAME);
    const lines = bellyRailReportLines([{ id: "0123456789abcdef", fields: BELLY }]);
    const move = after(BELLY) - before(BELLY);
    expect(move).toBeGreaterThan(1);
    expect(lines).toEqual([
      "belly-rail report: 1 saved boards; 1 open; 1 with a cut that lifts a Symmetrical rail; 1 whose litres move",
      `01234567: Continuous Belly / Rolled Mid, Depth ${depth(3 / 8)} (center) · Symmetrical: nose, center, tail — ` +
        `${before(BELLY).toFixed(2)} → ${after(BELLY).toFixed(2)} L (+${move.toFixed(4)})`,
      `largest move: 01234567, +${move.toFixed(4)} L`,
      ALL_CLEAR,
    ]);
    const text = lines.join("\n");
    for (const secret of [SECRET_NAME, "Secret", "0123456789"]) expect(text).not.toContain(secret);
  });

  it("runs from the largest move to the smallest, the Longboard's Tri-Plane among them because its planes used to come off twice", () => {
    const longboard = after(LONGBOARD);
    const lines = bellyRailReportLines([
      { id: "triplane-1", fields: { ...TRI_PLANE } },
      { id: "small-belly", fields: SMALL_BELLY },
      { id: "deep-belly", fields: BELLY },
    ]);
    expect(lines[0]).toBe("belly-rail report: 3 saved boards; 3 open; 3 with a cut that lifts a Symmetrical rail; 3 whose litres move");
    expect(lines.slice(1, 4).map((line) => line.split(":")[0])).toEqual(["deep-bel", "small-be", "triplane"]);
    // the planes took foam twice before; now they take none, and the board reads as a flat one
    expect(after(TRI_PLANE)).toBeCloseTo(longboard, 9);
  });

  it("still lists a board whose cut and Symmetrical rail never meet, reading no change", () => {
    const { fields } = symmetricalLiftBoards().find((board) => board.label === STILL)!;
    expect(before(fields)).toBe(after(fields));
    const lines = bellyRailReportLines([{ id: "still", fields }]);
    expect(lines[0]).toMatch(/; 1 with a cut that lifts a Symmetrical rail; 0 whose litres move$/);
    expect(lines[1]).toMatch(/^still: .+ L \(no change\)$/);
    expect(lines[2]).toBe("largest move: none");
  });

  it("counts, and never lists, a flat board, a lift with no Symmetrical rail, and a Symmetrical tail whose Hard Edge is on", () => {
    const flat = saved(LONGBOARD);
    const plain = saved(withCuts(liftPreset("shortboard", "none"), { tail: "Panel Vee" }));
    const hard = liftPreset("longboard", "hard");
    const onlyTheTick: DesignSummaryFields = {
      ...hard,
      rails: { ...hard.rails, nose: { ...hard.rails.nose, symmetrical: false }, center: { ...hard.rails.center, symmetrical: false } },
    };
    expect(onlyTheTick.rails.tail.symmetrical && onlyTheTick.rails.tailHardEdge).toBe(true);
    const lines = bellyRailReportLines([
      { id: "flat", fields: flat },
      { id: "plain", fields: plain },
      { id: "hard", fields: saved(withCuts(onlyTheTick, { tail: "Rolled Vee" })) },
    ]);
    expect(lines).toEqual([
      "belly-rail report: 3 saved boards; 3 open; 0 with a cut that lifts a Symmetrical rail; 0 whose litres move",
      "largest move: none",
      ALL_CLEAR,
    ]);
  });

  it("names a Spiral Vee by its Vee Lift and a rolled nose concave by its Rail Roll", () => {
    const spiral = withCuts(LONGBOARD, { tail: "Spiral Vee" }).bottom!;
    expect(liftingCutNames(spiral)).toEqual([`Spiral Vee, Vee Lift ${formatBottomDepth(spiral.tail.veeLift, "imperial")} (tail)`]);
    const rolled = withCuts(LONGBOARD, { nose: "Teardrop Nose Concave", railRollIn: 1 / 4 }).bottom!;
    expect(liftingCutNames(rolled)).toEqual([`Teardrop Nose Concave, Rail Roll ${depth(1 / 4)} (nose)`]);
    expect(liftingCutNames({ ...spiral, tail: { ...spiral.tail, veeLift: mm(0) } })).toEqual([]);
    expect(liftingCutNames(undefined)).toEqual([]);
  });

  it("agrees with the maths on every recorded board: a cut is named exactly where the bottom has a lift, a rail where it is Symmetrical", () => {
    for (const { label, fields } of symmetricalLiftBoards()) {
      const cuts = liftingCutNames(fields.bottom);
      const rails = symmetricalRailNames(fields.rails);
      expect(cuts.length > 0, label).toBe(bottomHasLift(boardParts(fields).resolved));
      expect(rails, label).toEqual(symmetricalSections(fields));
      expect(cuts.length > 0 && rails.length > 0, label).toBe(boardInReach(fields));
    }
  }, 120_000);

  it("ends all clear, and does not stop, when every board was checked and none moved wrongly", () => {
    const lines = bellyRailReportLines([
      { id: "flat-one", fields: FLAT },
      { id: "good-one", fields: BELLY },
    ]);
    expect(lines.at(-1)).toBe(ALL_CLEAR);
    expect(bellyRailReportStops(lines)).toBe(false);
  });

  it("stops on a board that moved and should not have, and lists its short id and litres", () => {
    // The live litres but for the "before" of one flat board, as if the maths had reached a board the report reads as out of reach.
    const litres: BellyRailReportLitres = {
      before: (fields) => BELLY_RAIL_LITRES.before(fields) - (fields === FLAT ? 0.25 : 0),
      after: BELLY_RAIL_LITRES.after,
    };
    const lines = bellyRailReportLines(
      [
        { id: "moved-flat-board", fields: FLAT },
        { id: "good-one", fields: BELLY },
      ],
      litres,
    );
    expect(lines.at(-2)).toBe(
      `moved-fl: moved but should not have — ${(after(FLAT) - 0.25).toFixed(2)} → ${after(FLAT).toFixed(2)} L (+0.2500)`,
    );
    expect(lines.at(-1)).toBe(stop(1, 0));
    expect(bellyRailReportStops(lines)).toBe(true);
    expect(lines.join("\n")).not.toContain("moved-flat-board");
  });

  /** A board the injected litres read as not a number under both rules: no saved field was found that does it by itself. */
  const NO_NUMBER = saved(LONGBOARD);
  const noNumber: BellyRailReportLitres = {
    before: (fields) => (fields === NO_NUMBER ? NaN : BELLY_RAIL_LITRES.before(fields)),
    after: (fields) => (fields === NO_NUMBER ? NaN : BELLY_RAIL_LITRES.after(fields)),
  };
  /** Two rows the maths really does throw on: a length that is not a number, and no rails at all. */
  const NO_LENGTH = { ...BELLY, outline: { ...BELLY.outline, length: mm(NaN) } };
  const NO_RAILS = { ...FLAT, rails: undefined } as unknown as DesignSummaryFields;

  const unchecked: [string, DesignSummaryFields | null, BellyRailReportLitres?][] = [
    ["did not open", null],
    ["has litres that are not a number", NO_NUMBER, noNumber],
    ["has a length that is not a number, on which the maths throws", NO_LENGTH],
    ["has no rails, on which the maths throws", NO_RAILS],
  ];

  it.each(unchecked)("stops on a board that %s, counts it and never prints it", (_what, fields, litres) => {
    const lines = bellyRailReportLines(
      [
        { id: "left-out", fields },
        { id: "good-one", fields: BELLY },
      ],
      litres,
    );
    expect(lines[0]).toBe(
      "belly-rail report: 2 saved boards; 1 open, 1 could not be checked; 1 with a cut that lifts a Symmetrical rail; 1 whose litres move",
    );
    expect(lines.at(-1)).toBe(stop(0, 1));
    expect(bellyRailReportStops(lines)).toBe(true);
    expect(lines.join("\n")).not.toContain("left-out");
  });

  it("really does throw on the two broken boards", () => {
    expect(() => after(NO_LENGTH)).toThrow();
    expect(() => after(NO_RAILS)).toThrow();
  });

  it("counts litres under one rule only as could not be checked, and lists that board's short id", () => {
    const litres: BellyRailReportLitres = {
      before: BELLY_RAIL_LITRES.before,
      after: (fields) => (fields === BELLY ? NaN : BELLY_RAIL_LITRES.after(fields)),
    };
    const lines = bellyRailReportLines(
      [
        { id: "half-read-board", fields: BELLY },
        { id: "flat-one", fields: FLAT },
      ],
      litres,
    );
    expect(lines.at(-2)).toBe(`half-rea: could not be checked, litres under one rule only — ${before(BELLY).toFixed(2)} → NaN L`);
    expect(lines.at(-1)).toBe(stop(0, 1));
    expect(bellyRailReportStops(lines)).toBe(true);
  });

  it("counts both kinds together", () => {
    const litres: BellyRailReportLitres = {
      before: (fields) => BELLY_RAIL_LITRES.before(fields) - (fields === FLAT ? 0.25 : 0),
      after: BELLY_RAIL_LITRES.after,
    };
    const lines = bellyRailReportLines(
      [
        { id: "moved", fields: FLAT },
        { id: "shut", fields: null },
        { id: "shut-too", fields: null },
      ],
      litres,
    );
    expect(lines.at(-1)).toBe(stop(1, 2));
  });

  it("stops when no saved boards were read at all", () => {
    const lines = bellyRailReportLines([]);
    expect(lines.at(-1)).toBe("STOP — no saved boards were read");
    expect(bellyRailReportStops(lines)).toBe(true);
    expect(bellyRailReportStops([])).toBe(true);
  });
});
