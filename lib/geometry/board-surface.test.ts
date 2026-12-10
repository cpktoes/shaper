import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  boardFileOutlineLoop,
  boardOutlineLoop,
  boardProfileLines,
  boardSlices,
  buildBoardSurface,
  enclosedVolumeMm3,
  meshCheck,
  placedHalfSection,
  SURFACE_FACE,
  SURFACE_POINTS,
  SURFACE_STATION_STEP_IN,
  surfaceStations,
  WIRE_LINE_SPACING_IN,
  WIRE_RING_STEP_IN,
  wireLines,
  wireSegments,
  type BoardSurface,
  type BoardSurfaceInput,
  type SurfaceRing,
} from "./board-surface";
import {
  BOTTOM_CUT_NAMES,
  BOTTOM_SECTIONS,
  cutHalfWidth,
  cutKind,
  DEFAULT_BOTTOM,
  foamOff,
  resolveBottom,
  startingChannels,
  startingCut,
  type BoardBottom,
  type BottomBoard,
  type BottomCutName,
  type BottomSectionKey,
} from "./bottom";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
  type DesignSummaryFields,
} from "./design";
import { HALF_SECTION_POINT_COUNT, openedFinishedRail, railReach, sampledFinishedRail } from "./finished-rail";
import { foilStationPoints } from "./foil";
import type { Vec3 } from "./board-surface";
import { buildOutline, foamHalfWidth, sampleOutline, tailCutStation } from "./outline";
import { hardEdgeBlendsFrom, hardEdgeEndsAt, noseBlendsFrom, noseBlendStations, noseEndsAt } from "./rail-bands";
import { frontFinStation } from "./fins";
import { BOARD_PRESETS } from "./presets";
import { inchesToMm, mm, type Mm } from "./units";
import {
  boardSectionEnds,
  boardSections,
  BOTTOM_WALL_SLOTS,
  computeCrossSectionVolume,
  crossSectionStations,
  railCharacterDifferences,
  TAIL_ROLL_RUN_IN,
  tailRollDrop,
} from "./volume";
import { outlineWithoutWings, WING_HAIR_MM, wingFootprint, wingShareSpan, wingStepShape } from "./wings";
import {
  asD30Read,
  phase16Boards,
  phase16RailCharacterBoards,
  phase16SurfaceBoards,
  phase16WingBoards,
} from "./__fixtures__/phase16-boards";
import { renderMesh, stringerLines } from "./board-surface-render";

/**
 * The 3D board's surface (Phase 16, D-05): the litres' own sections lofted along the rocker. Every expected
 * figure here is the app's own — VOLUME's litres, the side profile's rocker and deck, the litres' stations,
 * the outline's widths, or a vertex of the same mesh — never a typed number (Rule 1).
 */

/** A board's surface input, built exactly as the litres build theirs, and its side profile. */
function surfaceInputOf(fields: DesignSummaryFields) {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length);
  const input: BoardSurfaceInput = { sections, geometry, rockerAt: profile.rockerAt };
  return { input, profile, geometry };
}

/** A ring's vertices (every piece), as [x, y, z]. */
function ringPoints(positions: Float64Array, ring: { pieces: { first: number; count: number }[] }) {
  const out: [number, number, number][] = [];
  for (const piece of ring.pieces) {
    for (let k = 0; k < piece.count; k++) {
      const v = piece.first + k;
      out.push([positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]]);
    }
  }
  return out;
}

/** Every vertex of a mesh as an exact "x,y,z" key — a point is a vertex only if it is the very numbers. */
function vertexKeys(surface: BoardSurface): Set<string> {
  const keys = new Set<string>();
  const p = surface.positions;
  for (let v = 0; v < p.length / 3; v++) keys.add(`${p[3 * v]},${p[3 * v + 1]},${p[3 * v + 2]}`);
  return keys;
}
const keyOf = (p: readonly number[]) => `${p[0]},${p[1]},${p[2]}`;

/** A station's two end sections under the live rule (D-32) — the base alone and the tip alone. */
function endSections(input: BoardSurfaceInput, station: number) {
  const { base, tip } = boardSectionEnds(input.sections, mm(station));
  return [base, tip] as const;
}

/** Whether a station's section blends two rails (D-32): its tip weight strictly between 0 and 1. */
function isBlending(input: BoardSurfaceInput, station: number): boolean {
  const [section] = boardSections(input.sections, [mm(station)]);
  return section.tipWeight > 0 && section.tipWeight < 1;
}

/** The foam a ring's right half and its mirror enclose (the half closed along the stringer), worked out afresh. */
function halfArea(half: readonly (readonly [number, number])[]): number {
  let sum = 0;
  for (let i = 0; i < half.length; i++) {
    const [a, b] = half[i];
    const [c, d] = half[(i + 1) % half.length];
    sum += a * d - c * b;
  }
  return Math.abs(sum);
}

const BOARDS = phase16Boards();
const boardOf = (label: string) => BOARDS.find((board) => board.label === label)!.fields;

/** A board built once, with what the tests compare it against. */
function built(board: { label: string; fields: DesignSummaryFields }) {
  const { input, profile, geometry } = surfaceInputOf(board.fields);
  const surface = buildBoardSurface(input);
  return { label: board.label, fields: board.fields, input, profile, geometry, surface };
}
/** Each of the forty boards built once. */
const BUILT = BOARDS.map(built);
/** All 74 (D-32): the forty, then the 34 whose rail character the second pin records. */
const BUILT_LIVE = [...BUILT, ...phase16RailCharacterBoards().map(built)];
/** The 28 winged boards (D-37). */
const BUILT_WINGED = phase16WingBoards().map(built);
/** All 102 (D-34, D-37): the 74, then the winged boards. */
const BUILT_SURFACE = [...BUILT_LIVE, ...BUILT_WINGED];
const isSwallow = (geometry: ReturnType<typeof buildOutline>) => geometry.centreCloseStation > geometry.points[0].station;
const isDiamond = (geometry: ReturnType<typeof buildOutline>) => geometry.centreCloseStation < geometry.points[0].station;

describe("the Shortboard as one closed surface from the litres' own sections (tracer)", () => {
  // The Shortboard as its card opens it: its own tail, Hard Edge on.
  const { input, profile } = surfaceInputOf(boardOf("shortboard|asis|hard"));
  const surface = buildBoardSurface(input);

  it("opens with Hard Edge on, so the fade is in the surface", () => {
    expect(input.sections.rails.tailHardEdge).toBe(true);
  });

  it("is closed, consistently wound and has no zero-area triangle", () => {
    expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
    expect(surface.triangleCount).toBe(surface.indices.length / 3);
    expect(surface.faceKinds.length).toBe(surface.triangleCount);
  });

  it("holds a hair less foam than VOLUME counts, never more (within 0.15%)", () => {
    const litres = computeCrossSectionVolume(input.sections).volumeLitres;
    const ratio = enclosedVolumeMm3(surface) / 1e6 / litres;
    expect(ratio).toBeGreaterThan(0.9985);
    expect(ratio).toBeLessThanOrEqual(1);
  });

  it("takes a ring at every one of the litres' own stations, the very numbers", () => {
    const ringStations = new Set(surface.rings.map((ring) => ring.station as number));
    const litresStations = crossSectionStations(input.sections.length, tailCutStation(input.geometry));
    for (const s of litresStations) expect(ringStations.has(s)).toBe(true);
    expect(surface.rings.filter((ring) => ring.isSlice).map((ring) => ring.station)).toEqual(litresStations);
    expect(surface.rings.map((ring) => ring.station)).toEqual(surfaceStations(input));
  });

  it("sits on the rocker, and between the 12-inch stations its top is the side profile's deck", () => {
    const anchors = foilStationPoints(input.sections.foil, input.sections.length);
    const tail12 = anchors[1].station;
    const nose12 = anchors[3].station;
    let checked = 0;
    for (const ring of surface.rings) {
      const zs = ringPoints(surface.positions, ring).map((p) => p[2]);
      const low = Math.min(...zs);
      const high = Math.max(...zs);
      // Never below the rocker anywhere.
      expect(low).toBeGreaterThanOrEqual(profile.rockerAt(ring.station) - 1e-6);
      if (ring.station >= tail12 && ring.station <= nose12) {
        expect(Math.abs(low - profile.rockerAt(ring.station))).toBeLessThan(1e-6);
        expect(Math.abs(high - profile.deckAt(ring.station))).toBeLessThan(1e-6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe("where the surface takes its rings", () => {
  for (const { label, input } of BUILT.filter((b) => b.label.endsWith("|asis|hard") || b.label.includes("swallow"))) {
    it(`${label}: never more than half an inch apart, with the 12-inch stations, the centre, the tail cut and the fade's end`, () => {
      const stations = surfaceStations(input);
      const step = inchesToMm(SURFACE_STATION_STEP_IN);
      expect(stations[0]).toBe(0);
      expect(stations[stations.length - 1]).toBe(input.sections.length);
      for (let i = 1; i < stations.length; i++) {
        expect(stations[i] - stations[i - 1]).toBeGreaterThan(1e-6);
        expect(stations[i] - stations[i - 1]).toBeLessThanOrEqual(step + 1e-9);
      }
      const anchors = foilStationPoints(input.sections.foil, input.sections.length);
      const wanted = [anchors[1].station, anchors[2].station, anchors[3].station];
      const cut = tailCutStation(input.geometry);
      if (cut > 0) wanted.push(cut);
      const { rails, length } = input.sections;
      if (railCharacterDifferences(rails, "tail").length > 0) {
        wanted.push(hardEdgeBlendsFrom(rails, length), hardEdgeEndsAt(rails, length));
      }
      for (const s of wanted) expect(stations).toContain(s);
    });
  }

  it("a fade set off the grid (blends from 20 1/2\", ends at 33\") gets a ring exactly at its start and its end", () => {
    const fields = boardOf("fish|asis|hard");
    const set: DesignSummaryFields = {
      ...fields,
      rails: { ...fields.rails, tailHardEdgeBlendsFrom: inchesToMm(20.5), tailHardEdgeEndsAt: inchesToMm(33) },
    };
    const { input } = surfaceInputOf(set);
    const { rails, length } = input.sections;
    // The board's own readers keep both settings as set.
    expect(hardEdgeBlendsFrom(rails, length)).toBe(inchesToMm(20.5));
    expect(hardEdgeEndsAt(rails, length)).toBe(inchesToMm(33));
    const surface = buildBoardSurface(input);
    const stations = surface.rings.map((ring) => ring.station as number);
    expect(stations).toContain(inchesToMm(20.5));
    expect(stations).toContain(inchesToMm(33));
    // Fully hard up to the start, fading between, gone at the end — as boardSections says.
    const at = (s: number) => surface.rings[stations.indexOf(s)];
    expect(at(inchesToMm(20.5)).sharpness).toBe(1);
    expect(at(inchesToMm(33)).sharpness).toBe(boardSections(input.sections, [inchesToMm(33)])[0].sharpness);
    expect(surface.rings.some((ring) => ring.station > inchesToMm(20.5) && ring.station < inchesToMm(33) && ring.sharpness > 0 && ring.sharpness < 1)).toBe(true);
    expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
    const litres = computeCrossSectionVolume(input.sections).volumeLitres;
    const gap = (enclosedVolumeMm3(surface) / 1e6 - litres) / litres;
    expect(gap).toBeLessThanOrEqual(0);
    expect(gap).toBeGreaterThan(-0.0015);
  });
});

describe("the nose rail's blend gets a ring at each end, and an untouched board's rings are where they were (quick 261127-kkw)", () => {
  /** The Shortboard with the nose's Symmetrical flipped: a nose rail that differs from the centre's. */
  const differing = (): DesignSummaryFields => {
    const fields = boardOf("shortboard|asis|hard");
    return { ...fields, rails: { ...fields.rails, nose: { ...fields.rails.nose, symmetrical: !fields.rails.nose.symmetrical } } };
  };

  it("a nose blend set off the grid (blends from 20 1/2\", ends at 33\" from the nose) gets a ring exactly at its start and its end", () => {
    const fields = differing();
    const set: DesignSummaryFields = {
      ...fields,
      rails: { ...fields.rails, noseRailBlendsFrom: inchesToMm(20.5), noseRailEndsAt: inchesToMm(33) },
    };
    const { input } = surfaceInputOf(set);
    const { rails, length } = input.sections;
    expect(railCharacterDifferences(rails, "nose").length).toBeGreaterThan(0);
    // The board's own readers keep both settings as set.
    expect(noseBlendsFrom(rails, length)).toBe(inchesToMm(20.5));
    expect(noseEndsAt(rails, length)).toBe(inchesToMm(33));
    const fullFrom = mm(length - inchesToMm(20.5));
    const goneAt = mm(length - inchesToMm(33));
    const anchors = foilStationPoints(input.sections.foil, length);
    expect(noseBlendStations(rails, length, anchors[2].station, anchors[3].station)).toEqual({ fullFrom, goneAt });
    const surface = buildBoardSurface(input);
    const stations = surface.rings.map((ring) => ring.station as number);
    expect(stations).toContain(fullFrom);
    expect(stations).toContain(goneAt);
    // The nose's rail ahead of the first, the centre's behind the second, a blend between: as boardSections says.
    const [atEnd, atStart] = boardSections(input.sections, [goneAt, fullFrom]);
    expect(atStart.tipWeight).toBe(1);
    expect(atEnd.tipWeight).toBe(0);
    expect(surface.rings.some((ring) => ring.station > goneAt && ring.station < fullFrom && isBlending(input, ring.station))).toBe(true);
    expect(surface.rings.filter((ring) => ring.station > fullFrom).every((ring) => !isBlending(input, ring.station))).toBe(true);
    expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
    const litres = computeCrossSectionVolume(input.sections).volumeLitres;
    const gap = (enclosedVolumeMm3(surface) / 1e6 - litres) / litres;
    expect(gap).toBeLessThanOrEqual(0);
    expect(gap).toBeGreaterThan(-0.0015);
  });

  it("a board that stores neither key takes the rings it took before: the two it would add are the centre and the nose 12\" station, already there", () => {
    const { input } = surfaceInputOf(differing());
    const { rails, length, foil } = input.sections;
    const anchors = foilStationPoints(foil, length);
    const { fullFrom, goneAt } = noseBlendStations(rails, length, anchors[2].station, anchors[3].station);
    expect(fullFrom).toBe(anchors[3].station);
    expect(goneAt).toBe(anchors[2].station);
    const stations = surfaceStations(input);
    expect(stations.filter((s) => s === fullFrom)).toHaveLength(1);
    expect(stations.filter((s) => s === goneAt)).toHaveLength(1);
  });
});

describe("a tucked tail with Hard Edge off still gets a ring at each end of its blend (D-32)", () => {
  for (const { label, input, surface } of BUILT_LIVE.filter((b) => /^tucked\|.*\|tail-(sbt|single)$/.test(b.label))) {
    it(`${label}: rings at Tail Rail Blends From and Ends At, the tail's rail behind, the centre's beyond`, () => {
      const { rails, length } = input.sections;
      expect(rails.tailHardEdge).toBe(false);
      expect(railCharacterDifferences(rails, "tail").length).toBeGreaterThan(0);
      const stations = surface.rings.map((ring) => ring.station as number);
      const [from, to] = [hardEdgeBlendsFrom(rails, length), hardEdgeEndsAt(rails, length)];
      expect(stations).toContain(from);
      expect(stations).toContain(to);
      const sections = boardSections(input.sections, [from, to]);
      expect(sections[0].tipWeight).toBe(1);
      expect(sections[1].tipWeight).toBe(0);
    });
  }
});

describe("the surface reads boardSections element for element, at the fade's new defaults (D-30, D-32)", () => {
  for (const { label, input, geometry, surface } of BUILT_LIVE) {
    it(`${label}: each ring is its boardSections section — station, width and sharpness`, () => {
      const sections = boardSections(input.sections, surfaceStations(input));
      expect(surface.rings.map((ring) => ring.station)).toEqual(sections.map((section) => section.station));
      const crotch = isSwallow(geometry) ? geometry.centreCloseStation : -1;
      surface.rings.forEach((ring, i) => {
        const section = sections[i];
        expect(ring.sharpness).toBe(section.sharpness);
        if (section.halfWidth > 0 && ring.station >= crotch) {
          const widest = Math.max(...ringPoints(surface.positions, ring).map((q) => q[1]));
          expect(Math.abs(widest - section.halfWidth)).toBeLessThan(1e-9);
        }
      });
    });
  }
});

describe("all 74 boards: closed, and a hair under VOLUME's litres (SPEC acceptance 3 and 5, D-32)", () => {
  it("checks every one of the 74", () => {
    expect(BUILT).toHaveLength(40);
    expect(BUILT_LIVE).toHaveLength(74);
  });
  for (const { label, input, surface } of BUILT_LIVE) {
    it(`${label}: watertight, consistently wound, no zero-area triangle; (mesh − litres)/litres in (−0.15%, 0]`, () => {
      expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
      const litres = computeCrossSectionVolume(input.sections).volumeLitres;
      const gap = (enclosedVolumeMm3(surface) / 1e6 - litres) / litres;
      expect(gap).toBeLessThanOrEqual(0);
      expect(gap).toBeGreaterThan(-0.0015);
    });
  }
});

describe("the 28 winged boards: the surface steps where TEMPLATE does and the deck runs through (D-37)", () => {
  const n = SURFACE_POINTS.deck + SURFACE_POINTS.rail + SURFACE_POINTS.bottom - 2;

  it("checks every one of the 28", () => {
    expect(BUILT_WINGED).toHaveLength(28);
  });

  for (const { label, fields, input, geometry, surface } of BUILT_WINGED) {
    it(`${label}: watertight, and its volume within 0.15% of VOLUME's litres`, () => {
      expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
      const litres = computeCrossSectionVolume(input.sections).volumeLitres;
      expect(Math.abs(enclosedVolumeMm3(surface) / 1e6 - litres) / litres).toBeLessThan(0.0015);
    });

    it(`${label}: every ring near a wing is its section's drawn half`, () => {
      const sections = boardSections(input.sections, surfaceStations(input));
      let drawn = 0;
      surface.rings.forEach((ring, i) => {
        const half = sections[i].drawn;
        if (!half) return;
        drawn++;
        const right = ringPoints(surface.positions, { pieces: [ring.pieces[0]] }).slice(0, n);
        right.forEach(([, y, z], j) => {
          expect(Math.abs(y - (ring.pieces[0].inner + half[j][0]))).toBeLessThan(1e-9);
          expect(Math.abs(z - input.rockerAt(ring.station) - half[j][1])).toBeLessThan(1e-9);
        });
      });
      expect(drawn).toBeGreaterThan(10);
    });

    it(`${label}: rings stand at each step point, a hair either side of a square step's station, through the shared stretch, and nowhere else new`, () => {
      const plain = surfaceInputOf({ ...fields, outline: outlineWithoutWings(fields.outline) }).input;
      const before = new Set<number>(surfaceStations(plain));
      const added = surfaceStations(input).filter((s) => !before.has(s));
      const stepPoints = geometry.wings!.flatMap((wing) => {
        const { points } = wingStepShape(wing);
        const { middle, reach } = wingShareSpan(wing);
        const shared = Array.from({ length: 25 }, (_, k) => middle + ((k - 12) * reach) / 12);
        return points
          .flatMap((point) => {
            const square = points.some((other) => other.station === point.station && other.inward !== point.inward);
            return square ? [point.station - WING_HAIR_MM, point.station + WING_HAIR_MM] : [point.station];
          })
          .concat(shared);
      });
      const stations = surfaceStations(input);
      for (const s of stepPoints) expect(stations.some((t) => Math.abs(t - s) < 1e-6)).toBe(true);
      for (const s of added) expect(stepPoints.some((t) => Math.abs(t - s) < 1e-6)).toBe(true);
    });

    it(`${label}: the 3D outline strays no more than 0.1 mm from TEMPLATE's around each wing`, () => {
      const loop = boardOutlineLoop(surface);
      const nose = loop.findIndex((q) => q[0] === surface.length);
      const right = loop.slice(0, nose + 1);
      for (const wing of geometry.wings!) {
        const { inner, stepStart, shape } = wingFootprint(wing);
        const square = shape.points.some((a, i) => shape.points.some((b, j) => i !== j && a.station === b.station && a.inward !== b.inward));
        const from = inner - inchesToMm(1);
        const to = stepStart + inchesToMm(1);
        let k = 0;
        for (let s = from; s <= to; s += 0.25) {
          if (square && Math.abs(s - wing.station) < 0.001) continue;
          while (right[k + 1][0] < s) k++;
          const [a, b] = [right[k], right[k + 1]];
          const y = a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]);
          expect(Math.abs(y - sampleOutline(geometry, mm(s)))).toBeLessThan(0.1);
        }
      }
    });
  }
});

describe("inside a blend the litres count the ring the 3D board draws (D-31, level variant; D-32)", () => {
  for (const { label, input, surface } of BUILT.filter((b) => b.input.sections.rails.tailHardEdge)) {
    it(`${label}: each blending station's area is its drawn ring's area plus the end rings' blended shortfalls`, () => {
      const fading = surface.rings.filter((ring) => isBlending(input, ring.station));
      expect(fading.length).toBeGreaterThan(5);
      for (const ring of fading) {
        const [section] = boardSections(input.sections, [ring.station]);
        const w = section.tipWeight;
        // The ring as drawn: the right half of the mesh's own ring, height above the rocker.
        const drawn = ringPoints(surface.positions, ring)
          .slice(0, SURFACE_POINTS.deck + SURFACE_POINTS.rail + SURFACE_POINTS.bottom - 2)
          .map(([, y, z]) => [y, z - input.rockerAt(ring.station)] as [number, number]);
        const [baseEnd, tipEnd] = endSections(input, ring.station);
        const shortfall = (end: typeof baseEnd) => end.area - halfArea(placedHalfSection(end, end.halfWidth, 0));
        const expected = halfArea(drawn) + (1 - w) * shortfall(baseEnd) + w * shortfall(tipEnd);
        expect(Math.abs(section.area - expected) / section.area).toBeLessThan(1e-9);
      }
    });
  }
});

describe("a long fade on any board sits in the same band as every other (D-30, D-31, D-32)", () => {
  const settings = [
    { name: "blends from 12\", ends at the centre", from: 12 },
    { name: "blends from 30\", ends at the centre", from: 30 },
  ];
  const tucked = phase16RailCharacterBoards().filter((b) => b.label.startsWith("tucked|"));
  for (const board of [...BOARDS.filter((b) => b.fields.rails.tailHardEdge), ...tucked]) {
    for (const { name, from } of settings) {
      it(`${board.label}, ${name}: watertight and (mesh − litres)/litres in (−0.15%, 0]`, () => {
        const fields: DesignSummaryFields = {
          ...board.fields,
          rails: { ...board.fields.rails, tailHardEdgeBlendsFrom: inchesToMm(from), tailHardEdgeEndsAt: mm(board.fields.outline.length / 2) },
        };
        const { input } = surfaceInputOf(fields);
        expect(hardEdgeEndsAt(input.sections.rails, input.sections.length)).toBe(input.sections.length / 2);
        const surface = buildBoardSurface(input);
        expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
        const litres = computeCrossSectionVolume(input.sections).volumeLitres;
        const gap = (enclosedVolumeMm3(surface) / 1e6 - litres) / litres;
        expect(gap).toBeLessThanOrEqual(0);
        expect(gap).toBeGreaterThan(-0.0015);
      });
    }
  }
});

describe("the spans the loft leaves undrawn are named by the surface (quick 261210-iuj, WR-02)", () => {
  it("every board of the set lists them in order, each a real span between two neighbouring rings", () => {
    for (const { label, surface } of BUILT) {
      const spans = surface.undrawnSpans;
      expect(Array.isArray(spans), label).toBe(true);
      spans.forEach((i, k) => {
        expect(Number.isInteger(i) && i >= 0 && i < surface.rings.length - 1, `${label} span ${i}`).toBe(true);
        if (k > 0) expect(i, label).toBeGreaterThan(spans[k - 1]);
      });
    }
  });
});

describe("a swallow's tail: two pieces from the notch wall to the rail, meeting at the crotch (D-05)", () => {
  const swallows = BUILT.filter((b) => isSwallow(b.geometry));
  it("checks every swallow of the set", () => {
    expect(swallows.length).toBe(BUILT.filter((b) => b.label.includes("swallow") || b.label.startsWith("fish|asis")).length);
  });
  for (const { label, geometry, surface } of swallows) {
    it(`${label}: no triangle crosses the notch's inner edge, and the pieces join only along the crotch`, () => {
      const crotch = geometry.centreCloseStation;
      const innerAt = new Map<number, number>();
      for (const ring of surface.rings) if (ring.station < crotch) innerAt.set(ring.station, ring.pieces[0].inner);
      const p = surface.positions;
      let checked = 0;
      for (let t = 0; t < surface.triangleCount; t++) {
        const vs = [0, 1, 2].map((e) => surface.indices[3 * t + e]);
        const xs = vs.map((v) => p[3 * v]);
        if (xs.some((x) => x > crotch)) continue;
        const ys = vs.map((v) => p[3 * v + 1]);
        // The two pieces never share a triangle.
        expect(ys.some((y) => y > 1e-9) && ys.some((y) => y < -1e-9)).toBe(false);
        if (xs.every((x) => x < crotch)) {
          for (let e = 0; e < 3; e++) {
            const inner = innerAt.get(xs[e]);
            if (inner === undefined) continue; // a tip's flat cap
            expect(Math.abs(ys[e])).toBeGreaterThanOrEqual(inner - 1e-9);
          }
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(0);
      // Every stringer-plane vertex behind the crotch is at the crotch itself.
      for (let v = 0; v < p.length / 3; v++) {
        if (p[3 * v] < crotch + 1e-9 && Math.abs(p[3 * v + 1]) <= 1e-9) expect(p[3 * v]).toBe(crotch);
      }
      // Inside the notch every ring is two pieces, each with its wall; at the crotch, one.
      for (const ring of surface.rings) {
        if (ring.station < crotch) {
          expect(ring.pieces).toHaveLength(2);
          expect(ring.pieces[0].inner).toBeGreaterThan(0);
        } else expect(ring.pieces).toHaveLength(1);
      }
      expect(Array.from(surface.faceKinds).filter((k) => k === SURFACE_FACE.wallRight).length).toBeGreaterThan(0);
      // The tail end has no foam (foamHalfWidth is 0 there): each piece is one edge at the outline's own point,
      // on the notch wall's heights, shared with the wall and with no cap (D-34).
      expect(foamHalfWidth(geometry, mm(0))).toBe(0);
      expect(surface.rings[0].pieces.map((piece) => piece.count)).toEqual([SURFACE_POINTS.wall + 2, SURFACE_POINTS.wall + 2]);
      const point = sampleOutline(geometry, mm(0));
      const [right, left] = surface.rings[0].pieces.map((piece) => ringPoints(surface.positions, { pieces: [piece] }));
      for (const q of right) expect(q[1]).toBe(point);
      for (const q of left) expect(q[1]).toBe(-point);
    });
  }
});

describe("the outline runs round a swallow's notch without climbing the edge (D-34, the file Shape3D reads)", () => {
  const swallows = BUILT_SURFACE.filter((b) => isSwallow(b.geometry));
  it("checks every swallow of the 102", () => {
    expect(swallows.length).toBeGreaterThanOrEqual(BUILT.filter((b) => isSwallow(b.geometry)).length);
  });
  for (const { label, surface } of swallows) {
    it(`${label}: no step straight up, about one wall height at most into each point, and the top view untouched`, () => {
      const loop = boardFileOutlineLoop(surface);
      // No point stands straight above or below its neighbour.
      loop.forEach((q, i) => {
        const next = loop[(i + 1) % loop.length];
        expect(Math.hypot(next[0] - q[0], next[1] - q[1])).toBeGreaterThan(1e-9);
      });

      // Each swallow point is one point of the loop, the rail's own, and the notch leaves it at the rail's height: within
      // about one of the wall's five heights (the next ring stands a little taller, and the two rails can stand one
      // height apart at their points), not the deck corner half the thickness above.
      const points = loop.flatMap((q, i) => (q[0] === 0 ? [i] : []));
      expect(points).toHaveLength(2);
      const [rightPoint, leftPoint] = points;
      expect(rightPoint).toBe(0);
      const next = surface.rings[1];
      const heights = ringPoints(surface.positions, next).map((q) => q[2]);
      const wallHeight = (Math.max(...heights) - Math.min(...heights)) / (SURFACE_POINTS.wall + 1);
      expect(Math.abs(loop[leftPoint + 1][2] - loop[leftPoint][2])).toBeLessThanOrEqual(1.25 * wallHeight);
      expect(Math.abs(loop[loop.length - 1][2] - loop[rightPoint][2])).toBeLessThanOrEqual(1.25 * wallHeight);

      // From above nothing moved: the rails are the wire view's to the last digit, and inside the notch every point
      // stands on its ring's wall, the crotch on the stringer.
      expect(loop.slice(0, leftPoint + 1)).toEqual(boardOutlineLoop(surface).slice(0, leftPoint + 1));
      const notch = loop.slice(leftPoint + 1);
      const crotch = notch.findIndex((q) => Math.abs(q[1]) < 1e-9);
      expect(notch[crotch][0]).toBe(surface.rings.find((ring) => ring.pieces.length === 1)!.station);
      notch.forEach((q, i) => {
        if (i === crotch) return;
        const ring = surface.rings.find((candidate) => candidate.station === q[0])!;
        expect(Math.abs(q[1])).toBeCloseTo(ring.pieces[0].inner, 9);
        expect(Math.sign(q[1])).toBe(i < crotch ? -1 : 1);
        // Strictly up the wall, never on its deck or bottom corner.
        const zs = ringPoints(surface.positions, ring).map((p) => p[2]);
        expect(q[2]).toBeLessThan(Math.max(...zs));
        expect(q[2]).toBeGreaterThan(Math.min(...zs));
      });
    });
  }
});

describe("a diamond's V is foam, narrowing to nothing at its tip — no wall", () => {
  const diamonds = BUILT.filter((b) => isDiamond(b.geometry));
  it("checks every diamond of the set", () => {
    expect(diamonds.length).toBe(BUILT.filter((b) => b.label.includes("diamond")).length);
  });
  for (const { label, geometry, surface } of diamonds) {
    it(`${label}: the tip ring is one edge on the stringer and every ring in the V is as wide as foamHalfWidth`, () => {
      expect(surface.rings[0].pieces).toEqual([
        { first: surface.rings[0].pieces[0].first, count: SURFACE_POINTS.wall + 2, inner: 0 },
      ]);
      for (const q of ringPoints(surface.positions, surface.rings[0])) expect(q[1]).toBe(0);
      let inV = 0;
      for (const ring of surface.rings) {
        expect(ring.pieces).toHaveLength(1);
        if (ring.station > geometry.centreCloseStation && ring.station < geometry.points[0].station) {
          const widest = Math.max(...ringPoints(surface.positions, ring).map((q) => q[1]));
          expect(Math.abs(widest - foamHalfWidth(geometry, ring.station))).toBeLessThan(1e-9);
          inV++;
        }
      }
      expect(inV).toBeGreaterThan(0);
      const kinds = new Set(surface.faceKinds);
      expect(kinds.has(SURFACE_FACE.wallRight) || kinds.has(SURFACE_FACE.wallLeft)).toBe(false);
    });
  }
});

/** The rail a board's tip reads, as (highest, lowest) of ring piece `k` (the last piece where a ring has fewer). */
function tipLine(surface: BoardSurface, ring: SurfaceRing, k: number) {
  const piece = ring.pieces[Math.min(k, ring.pieces.length - 1)];
  const zs = ringPoints(surface.positions, { pieces: [piece] }).map((q) => q[2]);
  return { station: ring.station as number, deck: Math.max(...zs), bottom: Math.min(...zs) };
}
const degrees = (a: number, b: number, run: number) => (Math.abs(Math.atan2(a, run) - Math.atan2(b, run)) * 180) / Math.PI;

describe("the nose ends on the side profile's own tip, the tail's rail is carried around its end, and neither flips (D-34, D-38)", () => {
  const TIP_REACH = inchesToMm(2);
  const ROLL_RUN = inchesToMm(TAIL_ROLL_RUN_IN);
  /** The rings within 2" of the tail end, walking in from it, read along a piece (a swallow's second point is 1). */
  const tailLine = ({ surface }: (typeof BUILT_SURFACE)[number], piece: number) =>
    surface.rings.filter((ring) => ring.station <= TIP_REACH).map((ring) => tipLine(surface, ring, piece));

  it("checks every one of the 102", () => {
    expect(BUILT_SURFACE).toHaveLength(102);
  });

  for (const board of BUILT_SURFACE) {
    const { label, input, geometry, profile, surface } = board;

    it(`${label}: over the last 2" into the nose the deck and the bottom lie on the side profile and turn with it`, () => {
      const line = surface.rings.filter((ring) => ring.station >= surface.length - TIP_REACH).map((ring) => tipLine(surface, ring, 0));
      for (const q of line) {
        expect(Math.abs(q.deck - profile.deckAt(mm(q.station)))).toBeLessThan(0.01);
        expect(Math.abs(q.bottom - profile.rockerAt(mm(q.station)))).toBeLessThan(0.01);
      }
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const run = b.station - a.station;
        expect(degrees(b.deck - a.deck, profile.deckAt(mm(b.station)) - profile.deckAt(mm(a.station)), run)).toBeLessThan(0.1);
        expect(degrees(b.bottom - a.bottom, profile.rockerAt(mm(b.station)) - profile.rockerAt(mm(a.station)), run)).toBeLessThan(0.1);
      }
    });

    it(`${label}: the tail's deck rolls over along its ellipse with no corner, and the bottom stays on the rocker`, () => {
      const tipThickness = profile.thicknessAt(mm(0));
      const lines = [tailLine(board, 0), ...(isSwallow(geometry) ? [tailLine(board, 1)] : [])];
      for (const line of lines) {
        for (const q of line) {
          const deck = profile.deckAt(mm(q.station)) - tailRollDrop(mm(q.station), tipThickness);
          expect(Math.abs(q.deck - deck)).toBeLessThan(0.01);
          expect(Math.abs(q.bottom - profile.rockerAt(mm(q.station)))).toBeLessThan(1e-6);
        }
        // Clear of the roll the deck turns with the side profile.
        const clear = line.filter((q) => q.station >= ROLL_RUN);
        for (let i = 1; i < clear.length; i++) {
          const [a, b] = [clear[i - 1], clear[i]];
          const run = b.station - a.station;
          expect(degrees(b.deck - a.deck, profile.deckAt(mm(b.station)) - profile.deckAt(mm(a.station)), run)).toBeLessThan(0.1);
        }
        // Through the roll the deck turns one way only, a little at a time: a curve, not a corner.
        const rolled = line.filter((q) => q.station <= ROLL_RUN);
        expect(rolled.length).toBeGreaterThan(10);
        const slopes = rolled.slice(1).map((q, i) => Math.atan2(q.deck - rolled[i].deck, q.station - rolled[i].station));
        for (let i = 1; i < slopes.length; i++) {
          expect(slopes[i]).toBeLessThanOrEqual(slopes[i - 1] + 1e-6);
          expect(((slopes[i - 1] - slopes[i]) * 180) / Math.PI).toBeLessThan(30);
        }
      }
    });

    it(`${label}: the check sees what it fixes — a cut rail sinks under the deck, and the old tip would dive`, () => {
      const sections = boardSections(input.sections, surfaceStations(input));
      const within = sections.filter(
        (section) => section.station <= TIP_REACH || section.station >= surface.length - TIP_REACH,
      );
      let narrow = 0;
      for (const section of within) {
        if (!section.result || section.drawn === undefined) continue;
        const reach = railReach(section.result, section.domed);
        // Well inside the reach, not a hair under it.
        if (section.halfWidth > 0.75 * reach) continue;
        narrow++;
        const cut = sampledFinishedRail(section.result, section.domed, section.halfWidth);
        expect(section.thickness - cut[0][1]).toBeGreaterThan(0.1);
      }
      if (sections[sections.length - 1].halfWidth === 0) {
        // The last panel into a tip with no width, had the tip stayed one point half its thickness up.
        const [before, tip] = sections.slice(-2).map((section) => section.station as number);
        const run = tip - before;
        const old = profile.rockerAt(mm(tip)) + profile.thicknessAt(mm(tip)) / 2 - profile.deckAt(mm(before));
        expect(degrees(old, profile.deckAt(mm(tip)) - profile.deckAt(mm(before)), run)).toBeGreaterThan(10);
      }
      if (label === "shortboard|asis|hard" || label === "fish|asis|hard") expect(narrow).toBeGreaterThan(0);
    });

    it(`${label}: a tip with no width is one edge with no cap, a tail end with width has its cap`, () => {
      const nose = surface.rings[surface.rings.length - 1];
      expect(nose.pieces.map((piece) => piece.count)).toEqual([SURFACE_POINTS.wall + 2]);
      const edge = ringPoints(surface.positions, nose);
      for (const q of edge) expect(q[1]).toBe(0);
      const heights = edge.map((q) => q[2]);
      expect(Math.abs(Math.min(...heights) - profile.rockerAt(nose.station))).toBeLessThan(1e-9);
      expect(Math.abs(Math.max(...heights) - profile.deckAt(nose.station))).toBeLessThan(1e-9);
      const kinds = Array.from(surface.faceKinds);
      expect(kinds).not.toContain(SURFACE_FACE.capNose);
      const tailWidth = foamHalfWidth(geometry, mm(0));
      if (tailWidth > 0) {
        expect(new Set(ringPoints(surface.positions, surface.rings[0]).map((q) => q[1])).size).toBeGreaterThan(2);
        expect(kinds).toContain(SURFACE_FACE.capTail);
      } else {
        expect(kinds).not.toContain(SURFACE_FACE.capTail);
        const tailEdge = ringPoints(surface.positions, surface.rings[0]);
        const rolledTop = profile.deckAt(mm(0)) - tailRollDrop(mm(0), profile.thicknessAt(mm(0)));
        expect(Math.abs(Math.min(...tailEdge.map((q) => q[2])) - profile.rockerAt(mm(0)))).toBeLessThan(1e-9);
        expect(Math.abs(Math.max(...tailEdge.map((q) => q[2])) - rolledTop)).toBeLessThan(1e-9);
      }
    });

    it(`${label}: watertight, one slice per litres station with foam, and the outline's tip between the tip's bottom and deck`, () => {
      expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
      const withFoam = boardSections(input.sections).filter((section) => section.halfWidth > 0);
      expect(boardSlices(surface).map((slice) => slice.station)).toEqual(withFoam.map((section) => section.station));
      const loop = boardOutlineLoop(surface);
      const noseTip = loop.filter((q) => q[0] === surface.length);
      expect(noseTip).toHaveLength(1);
      for (const q of noseTip) {
        expect(q[2]).toBeGreaterThan(profile.rockerAt(surface.length));
        expect(q[2]).toBeLessThan(profile.deckAt(surface.length));
      }
      if (foamHalfWidth(geometry, mm(0)) === 0) {
        // The rail's first point: on the stringer at a pin, a round or a diamond's tip, on a swallow's point.
        expect(loop[0][0]).toBe(0);
        expect(loop[0][2]).toBeGreaterThan(profile.rockerAt(mm(0)));
        expect(loop[0][2]).toBeLessThan(profile.deckAt(mm(0)) - tailRollDrop(mm(0), profile.thicknessAt(mm(0))));
      }
    });

    it(`${label}: the stringer lines run up and down each tip's edge`, () => {
      const { deck, bottom } = stringerLines(surface);
      const last = surface.rings[surface.rings.length - 1];
      const nose = ringPoints(surface.positions, last).map((q) => q[2]);
      expect(deck[deck.length - 2][2]).toBe(Math.max(...nose));
      expect(deck[deck.length - 1][2]).toBe(Math.min(...nose));
      expect(bottom[bottom.length - 1][2]).toBe(Math.min(...nose));
      if (isDiamond(geometry)) {
        const tail = ringPoints(surface.positions, surface.rings[0]).map((q) => q[2]);
        expect(deck[0][2]).toBe(Math.min(...tail));
        expect(deck[1][2]).toBe(Math.max(...tail));
      }
    });
  }
});

describe("a board the builder can't build is refused, naming the value", () => {
  const { input } = surfaceInputOf(boardOf("fish|asis|hard"));
  it("refuses a thickness that is not a number", () => {
    const bad: BoardSurfaceInput = { ...input, sections: { ...input.sections, thicknessAt: () => mm(Number.NaN) } };
    expect(() => buildBoardSurface(bad)).toThrow(/thickness .* is not a finite number/);
  });
  it("refuses a rocker or a width that is not a number", () => {
    expect(() => buildBoardSurface({ ...input, rockerAt: () => mm(Number.POSITIVE_INFINITY) })).toThrow(/rocker/);
    const noWidth: BoardSurfaceInput = { ...input, sections: { ...input.sections, halfWidthAt: () => mm(Number.NaN) } };
    expect(() => buildBoardSurface(noWidth)).toThrow(/width/);
  });
  it("refuses a length that is not a number, or outside 48\"–144\" (4'0\" to 12'0\", quick 261113-si7), naming the range", () => {
    for (const length of [Number.NaN, inchesToMm(47.875), inchesToMm(144.125), inchesToMm(40), inchesToMm(200)]) {
      const bad: BoardSurfaceInput = { ...input, sections: { ...input.sections, length: mm(length) } };
      expect(() => buildBoardSurface(bad)).toThrow(/length/);
    }
    const tooLong: BoardSurfaceInput = { ...input, sections: { ...input.sections, length: inchesToMm(144.125) } };
    expect(() => buildBoardSurface(tooLong)).toThrow(/outside 48"–144"/);
  });
  it("builds a 4'0\" board and a 12'0\" board (the ends of the range)", () => {
    for (const lengthIn of [48, 144]) {
      const fields = boardOf("fish|asis|hard");
      const outline = { ...fields.outline, length: inchesToMm(lengthIn) };
      const { input: sized } = surfaceInputOf({ ...fields, outline, blank: null });
      const surface = buildBoardSurface(sized);
      expect(surface.positions.length, `${lengthIn}"`).toBeGreaterThan(0);
      expect(Array.from(surface.positions).every(Number.isFinite), `${lengthIn}"`).toBe(true);
    }
  });
});

describe("a tip with no thickness at all (no slider reaches it, a crafted file can) still draws, and has an outline", () => {
  for (const label of ["fish|asis|hard", "shortboard|pin|hard"]) {
    for (const [end, zero] of [
      ["the nose", { noseTip: mm(0) }],
      ["the tail", { tailTip: mm(0) }],
      ["both tips", { noseTip: mm(0), tailTip: mm(0) }],
    ] as const) {
      it(`${label}, ${end} at 0`, () => {
        const fields = boardOf(label);
        const { input } = surfaceInputOf({ ...fields, foil: { ...fields.foil, ...zero } });
        const surface = buildBoardSurface(input);
        expect(boardOutlineLoop(surface).flat().every(Number.isFinite)).toBe(true);
        expect(boardFileOutlineLoop(surface).flat().every(Number.isFinite)).toBe(true);
        expect(Array.from(surface.positions).every(Number.isFinite)).toBe(true);
      });
    }
  }
});

describe("the rail fades smoothly along the board (D-20/D-27, D-32)", () => {
  for (const label of [
    "shortboard|asis|hard",
    "fish|asis|hard",
    "longboard|pin|hard",
    "tucked|shortboard|tail-sbt",
    "tucked|midlength|nose-sbt",
  ]) {
    it(`${label}: a blending ring lies point for point between its base and its tip half`, () => {
      const { input, surface } = BUILT_LIVE.find((b) => b.label === label)!;
      const fading = surface.rings.filter((ring) => isBlending(input, ring.station));
      expect(fading.length).toBeGreaterThan(5);
      for (const ring of fading) {
        const [section] = boardSections(input.sections, [ring.station]);
        expect(section.blended).toBeDefined();
        expect(ring.sharpness).toBe(section.sharpness);
        const [baseEnd, tipEnd] = endSections(input, ring.station);
        // A sharp end opens toward a round one (the founder, 2026-11-05), so the ring is the blend of those halves.
        const [baseHalf, tipHalf] = [placedHalfSection(baseEnd, baseEnd.halfWidth, 0), placedHalfSection(tipEnd, tipEnd.halfWidth, 0)];
        const w = section.tipWeight;
        const [baseSharp, tipSharp] = [baseEnd.sharpness === 1, tipEnd.sharpness === 1];
        const tucked = baseSharp && !tipSharp ? openedFinishedRail(baseHalf, tipHalf, w) : baseHalf;
        const hard = tipSharp && !baseSharp ? openedFinishedRail(tipHalf, baseHalf, 1 - w) : tipHalf;
        // The ring's loop starts with the right half, stringer deck point first — and it IS the section's ring.
        const right = ringPoints(surface.positions, ring).slice(0, tucked.length);
        right.forEach(([, y, z], i) => {
          const h = z - input.rockerAt(ring.station);
          expect(y).toBe(section.blended![i][0]);
          expect(Math.abs(h - section.blended![i][1])).toBeLessThan(1e-9);
          expect(Math.abs(y - ((1 - w) * tucked[i][0] + w * hard[i][0]))).toBeLessThan(1e-9);
          expect(Math.abs(h - ((1 - w) * tucked[i][1] + w * hard[i][1]))).toBeLessThan(1e-9);
        });
      }
    });
  }
});

describe("the slices, the outline and the profile come straight off the mesh (R8, D-24, D-26)", () => {
  for (const { label, input, geometry, profile, surface } of BUILT) {
    it(`${label}: one slice per litres station with foam, every point a vertex; outline and profile vertices too`, () => {
      const keys = vertexKeys(surface);
      const slices = boardSlices(surface);
      const withFoam = boardSections(input.sections).filter((section) => section.halfWidth > 0);
      expect(slices.map((slice) => slice.station)).toEqual(withFoam.map((section) => section.station));
      const crotch = isSwallow(geometry) ? geometry.centreCloseStation : -1;
      for (const slice of slices) {
        expect(slice.loops).toHaveLength(slice.station < crotch ? 2 : 1);
        for (const loop of slice.loops) {
          expect(loop.length).toBeGreaterThan(2);
          for (const q of loop) expect(keys.has(keyOf(q))).toBe(true);
        }
      }

      const outline = boardFileOutlineLoop(surface);
      for (const q of outline) expect(keys.has(keyOf(q))).toBe(true);
      // Clear of the tail cut, each rail's widest point is the outline's own half-width.
      const clear = Math.max(geometry.points[0].station, geometry.centreCloseStation);
      for (const q of outline) {
        if (q[0] > clear) expect(Math.abs(Math.abs(q[1]) - sampleOutline(geometry, mm(q[0])))).toBeLessThan(1e-9);
      }

      const anchors = foilStationPoints(input.sections.foil, input.sections.length);
      const { deck, bottom } = boardProfileLines(surface);
      expect(deck).toHaveLength(surface.rings.length);
      expect(bottom).toHaveLength(surface.rings.length);
      surface.rings.forEach((ring: SurfaceRing, i) => {
        for (const q of [deck[i], bottom[i]]) expect(keys.has(keyOf(q))).toBe(true);
        const zs = ringPoints(surface.positions, ring).map((q) => q[2]);
        expect(deck[i][2]).toBe(Math.max(...zs));
        expect(bottom[i][2]).toBe(Math.min(...zs));
        // Never above the side profile's deck, never below its rocker.
        expect(deck[i][2]).toBeLessThanOrEqual(profile.deckAt(ring.station) + 1e-6);
        expect(bottom[i][2]).toBeGreaterThanOrEqual(profile.rockerAt(ring.station) - 1e-6);
        if (ring.station >= anchors[1].station && ring.station <= anchors[3].station) {
          expect(Math.abs(bottom[i][2] - profile.rockerAt(ring.station))).toBeLessThan(1e-6);
          expect(deck[i][1]).toBe(0);
          expect(bottom[i][1]).toBe(0);
          // The deck IS the side profile's, at every ring (D-34: a rail is never cut off at the stringer now),
          // to the fineness of the finished rail's own samples where a station has barely room for it.
          expect(Math.abs(deck[i][2] - profile.deckAt(ring.station))).toBeLessThan(0.01);
        }
      });
    });
  }
});

describe("the surface file is pure arrangement (SPEC prohibitions, D-05, C5)", () => {
  const source = readFileSync(join(__dirname, "board-surface.ts"), "utf8");
  it("never makes a section of its own: it reads boardSections", () => {
    expect(source).not.toMatch(/computeRailSection|buildRailProfile/);
    expect(source).toMatch(/boardSections\(/);
  });
  it("imports no React, three or browser API", () => {
    expect(source).not.toMatch(/from ["'](react|three)/);
    expect(source).not.toMatch(/document\.|window\./);
  });
  it("draws at the one fineness for screen and files", () => {
    expect(SURFACE_POINTS).toEqual({ deck: 48, rail: 32, bottom: 24, wall: 4 });
  });
});

describe("the wire view's lines (D-42)", () => {
  const shortboard = BUILT.find((b) => b.label === "shortboard|asis|soft")!;
  const fish = BUILT.find((b) => b.label === "fish|asis|soft")!;
  const nearly = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol;

  /** A preset's board re-cut to `lengthIn` × `widthIn`. */
  function sized(lengthIn: number, widthIn: number) {
    const fields = shortboard.fields;
    const outline = { ...fields.outline, length: inchesToMm(lengthIn), widePointWidth: inchesToMm(widthIn) };
    return buildBoardSurface(surfaceInputOf({ ...fields, outline }).input);
  }

  it("draws at the founder's density: a ring every 1 1/2\", a long line per whole inch of width", () => {
    expect(WIRE_RING_STEP_IN).toBe(1.5);
    expect(WIRE_LINE_SPACING_IN).toBe(1);
  });

  it("gives a 6'0\" × 20\" board 48 rings and 20 long lines on each face, and a 20 1/2\" board still 20", () => {
    const wire = wireLines(sized(72, 20));
    expect(wire.ringStations).toHaveLength(Math.floor(72 / WIRE_RING_STEP_IN));
    expect(wire.deck).toHaveLength(20);
    expect(wire.bottom).toHaveLength(20);
    const half = wireLines(sized(72, 20.5));
    expect(half.deck).toHaveLength(20);
    expect(half.bottom).toHaveLength(20);
  });

  it("draws more on a longer or wider board", () => {
    const wire = wireLines(sized(78, 21));
    expect(wire.ringStations).toHaveLength(Math.floor(78 / WIRE_RING_STEP_IN));
    expect(wire.deck).toHaveLength(21);
    expect(wire.bottom).toHaveLength(21);
  });

  it("spaces the rings a step apart and keeps them on the board", () => {
    const { ringStations } = wireLines(sized(72, 20));
    ringStations.forEach((s, i) => {
      if (i > 0) expect(s - ringStations[i - 1]).toBeCloseTo(inchesToMm(WIRE_RING_STEP_IN), 9);
      expect(s).toBeGreaterThan(0);
      expect(s).toBeLessThan(inchesToMm(72));
    });
    expect(ringStations[0]).toBeCloseTo(inchesToMm(72) - ringStations.at(-1)!, 9);
  });

  it("holds each long line at one share of the half-width at every ring, so the lines fan into each tip", () => {
    const { surface } = shortboard;
    const wire = wireLines(surface);
    const p = surface.positions;
    const lastRight = SURFACE_POINTS.deck - 1;
    const apexAt = surface.rings.map((ring) => Math.abs(p[3 * ring.right[lastRight] + 1]));
    const wide = surface.rings.findIndex((ring) => ring.station > surface.length / 2);
    for (const face of [wire.deck, wire.bottom]) {
      for (const line of face) {
        expect(line).toHaveLength(surface.rings.length);
        const share = line[wide][1] / apexAt[wide];
        expect(Math.abs(share)).toBeLessThan(1);
        line.forEach((point, r) => {
          expect(point[0]).toBe(surface.rings[r].station);
          if (apexAt[r] > 1) expect(nearly(point[1] / apexAt[r], share, 1e-9)).toBe(true);
        });
      }
    }
    // One inch apart where the board is widest, spread evenly about the stringer.
    const across = wire.deck.map((line) => line[wide][1]).sort((a, b) => a - b);
    across.forEach((y, i) => expect(nearly(y, -across[across.length - 1 - i], 1e-9)).toBe(true));
  });

  // A heavy sweep: 3 to 4 seconds alone, past the 5-second default while the whole suite runs beside it.
  it("puts every end point on the surface, between its rings where a station falls between them", () => {
    for (const { surface } of [shortboard, fish]) {
      const wire = wireLines(surface);
      const near = trianglesByStation(surface);
      const points = [...wire.rings.flat(), ...wire.deck.flat(), ...wire.bottom.flat()];
      for (let i = 0; i < points.length; i += 11) {
        for (const v of points[i]) expect(Number.isFinite(v)).toBe(true);
        expect(distanceToMesh(surface, near, points[i])).toBeLessThan(1e-6);
      }
    }
  }, 30_000);

  it("carries the outline loop whole, in addition to the counts: the file's own, away from a swallow's notch", () => {
    for (const { surface } of [shortboard, fish]) expect(wireLines(surface).outline).toEqual(boardOutlineLoop(surface));
    expect(boardFileOutlineLoop(shortboard.surface)).toEqual(boardOutlineLoop(shortboard.surface));
  });

  it("gives a swallow's two pieces their own lines and their own ring loops", () => {
    const { surface, geometry } = fish;
    const wire = wireLines(surface);
    const crotch = geometry.centreCloseStation;
    const inNotch = wire.ringStations.filter((s) => s < crotch).length;
    expect(inNotch).toBeGreaterThan(0);
    expect(wire.rings).toHaveLength(wire.ringStations.length + inNotch);
    const notched = surface.rings.findIndex((ring) => ring.pieces.length === 2 && ring.pieces[0].inner > 1);
    const inner = surface.rings[notched].pieces[0].inner;
    for (const line of [...wire.deck, ...wire.bottom]) {
      // No line stands in the air between the two pieces.
      expect(Math.abs(line[notched][1])).toBeGreaterThanOrEqual(inner - 1e-9);
    }
    const right = wire.deck.filter((line) => line[notched][1] > 0).length;
    const left = wire.deck.filter((line) => line[notched][1] < 0).length;
    expect(right).toBe(left);
  });

  it("draws the same segments from the same surface, each a pair of ends", () => {
    const { surface } = shortboard;
    const segments = wireSegments(wireLines(surface));
    expect(wireSegments(wireLines(surface))).toEqual(segments);
    expect(segments.length % 6).toBe(0);
    expect(segments.every((v) => Number.isFinite(v))).toBe(true);
    const wire = wireLines(surface);
    const count =
      wire.rings.reduce((sum, loop) => sum + loop.length, 0) +
      [...wire.deck, ...wire.bottom].reduce((sum, line) => sum + line.length - 1, 0) +
      wire.outline.length;
    expect(segments.length).toBe(count * 6);
  });
});

/**
 * The outline's two sides (D-46, the founder, 2026-11-06): a hard edge's rail stands straight up, every point of that
 * wall equally wide, and the outline's right side ran along the top of it while its left ran along the bottom, then
 * jumped up to the rest of the rail where the rail starts to blend: 15.9 mm in half an inch on the Fish.
 */
describe("the outline's two sides", () => {
  for (const [name, outlineOf] of [
    ["the wire view's outline", boardOutlineLoop],
    ["the files' outline", boardFileOutlineLoop],
  ] as const) {
    it(`on all 102 boards ${name} has its left side the mirror of its right, station by station`, () => {
      for (const { label, surface } of BUILT_SURFACE) {
        const loop = outlineOf(surface);
        const nose = loop.reduce((best, v, i) => (v[0] > loop[best][0] ? i : best), 0);
        const right = loop.slice(0, nose + 1);
        // After the nose the loop runs down the left rail; a swallow's notch comes after that and isn't a rail.
        const left = loop.slice(nose, nose + right.length);
        left.forEach((point, k) => {
          const mirror = right[right.length - 1 - k];
          const gap = Math.max(Math.abs(point[0] - mirror[0]), Math.abs(point[1] + mirror[1]), Math.abs(point[2] - mirror[2]));
          expect(gap, `${label} point ${k}`).toBeLessThan(1e-9);
        });
      }
    }, 120_000);
  }
});

/**
 * The wire view on a winged board (the founder: "I'd like to use this to identify contours and this kind of messes with
 * the visual."): a long line holds its share of the outline WITHOUT the wing, so it runs straight across the wing's
 * station. Before this a line away from the rail jumped sideways by up to 3.9 mm there, and the foam has no such jump.
 */
describe("wireLines on a winged board: the lines ignore the wing", () => {
  /** How far a line away from the rail may stand off its share of the wing-free outline. */
  const STRAIGHT_LIMIT_MM = 0.05;
  const INCH = inchesToMm(1);

  /** The share of each long line, as `wireLines` lays them. */
  const sharesOf = (count: number) => Array.from({ length: count }, (_, k) => (2 * k + 1) / count - 1);

  it("on all 74 boards with no wing, wireLines' output is what it was before, bit for bit", () => {
    // SHA-256 of every coordinate as a 64-bit float, deck, bottom, rings and the outline's right side, board by board in
    // this order. Never re-record this to make it pass. It narrowed once, with the founder's yes (D-46, 2026-11-06): the
    // outline's left side moved to match its right, so the pin stops at the nose and "the outline's two sides" below
    // holds the left side. This figure was recorded from the code as it stood before that move, and passes after it.
    //
    // The 74 surfaces it hashes are built from boards read as D-30 read them: pinned before quick 261113-psx moved the
    // tail rail's default blend (the lines follow the rail's character, which that default decides).
    const pinned = [...phase16Boards(), ...phase16RailCharacterBoards()].map((board) =>
      built({ label: board.label, fields: asD30Read(board.fields) }),
    );
    const hash = createHash("sha256");
    for (const { surface } of pinned) {
      const wire = wireLines(surface);
      const nose = wire.outline.reduce((best, v, i) => (v[0] > wire.outline[best][0] ? i : best), 0);
      for (const lines of [wire.deck, wire.bottom, wire.rings, [wire.outline.slice(0, nose + 1)]]) {
        for (const line of lines) hash.update(Buffer.from(Float64Array.from(line.flat()).buffer));
      }
    }
    expect(hash.digest("hex").slice(0, 24)).toBe("b5a38be88f41b99e24480124");
  }, 120_000);

  it("a board with no wing carries no take on any ring", () => {
    for (const { surface } of BUILT_LIVE) for (const ring of surface.rings) expect(ring.wingTake).toBe(0);
  });

  for (const board of BUILT_WINGED) {
    describe(board.label, () => {
      const wire = wireLines(board.surface);
      const plain = buildOutline(outlineWithoutWings(board.fields.outline));
      const shares = sharesOf(wire.deck.length);
      const from = (isSwallow(board.geometry) ? board.geometry.centreCloseStation : 0) + 2 * INCH;
      const to = board.surface.length - 2 * INCH;

      it(`a line away from the rail stands within ${STRAIGHT_LIMIT_MM} mm of its share of the outline without the wing`, () => {
        for (const [name, lines] of [["deck", wire.deck], ["bottom", wire.bottom]] as const) {
          lines.forEach((line, k) => {
            const share = Math.abs(shares[k]);
            if (share > 0.7) return;
            for (const p of line) {
              if (p[0] < from || p[0] > to) continue;
              const want = share * sampleOutline(plain, mm(p[0]));
              expect(Math.abs(Math.abs(p[1]) - want), `${name} line ${k} at ${p[0]}`).toBeLessThanOrEqual(STRAIGHT_LIMIT_MM);
            }
          });
        }
      });

      it("no point stands past the real rail: an outer line stops there, on the surface, never in the step's air", () => {
        for (const lines of [wire.deck, wire.bottom]) {
          lines.forEach((line, k) => {
            line.forEach((p, i) => {
              const ring = board.surface.rings[i];
              const half = shares[k] < 0 ? ring.left : ring.right;
              const rail = Math.max(...half.map((v) => Math.abs(board.surface.positions[3 * v + 1])));
              expect(p[0]).toBe(ring.station);
              expect(Math.abs(p[1])).toBeLessThanOrEqual(rail + 1e-9);
            });
          });
        }
      });

      it("its wire still has a ring every 1 1/2\" and its one outline loop: the stroke and the rest stand", () => {
        expect(wire.outline).toEqual(boardOutlineLoop(board.surface));
        expect(wire.ringStations.length).toBe(Math.floor(board.surface.length / inchesToMm(WIRE_RING_STEP_IN)));
      });
    });
  }

  it("a real contour still reads: beside a deep wing the foam's blend bends a line near the rail, and leaves the middle alone", () => {
    const winged = BUILT_WINGED.find((b) => b.label === "wing|shortboard|deep");
    if (!winged) throw new Error("no deep wing");
    const plain = built({ label: "plain", fields: { ...winged.fields, outline: outlineWithoutWings(winged.fields.outline) } });
    const [wing] = winged.geometry.wings ?? [];
    const { middle, reach } = wingShareSpan(wing);
    const lines = wireLines(winged.surface).deck;
    const flat = wireLines(plain.surface).deck;
    const heightOf = (line: readonly Vec3[], x: number) => {
      const i = line.findIndex((p) => p[0] >= x);
      const [a, b] = [line[i - 1], line[i]];
      return a[2] + ((b[2] - a[2]) * (x - a[0])) / (b[0] - a[0]);
    };
    const bendOf = (k: number) => {
      let most = 0;
      for (const p of lines[k]) {
        if (Math.abs(p[0] - middle) <= reach) most = Math.max(most, Math.abs(p[2] - heightOf(flat[k], p[0])));
      }
      return most;
    };
    const outer = lines.length - 1;
    const centre = lines.length >> 1;
    expect(bendOf(outer)).toBeGreaterThan(0.5);
    expect(bendOf(centre)).toBeLessThan(0.05);
  });
});

/** The surface's triangles grouped by the inch of the board they touch, so a point is only tested against its own. */
function trianglesByStation(surface: BoardSurface): Map<number, number[]> {
  const buckets = new Map<number, number[]>();
  const inch = inchesToMm(1);
  for (let t = 0; t < surface.triangleCount; t++) {
    const xs = [0, 1, 2].map((e) => surface.positions[3 * surface.indices[3 * t + e]]);
    for (let b = Math.floor(Math.min(...xs) / inch); b <= Math.floor(Math.max(...xs) / inch); b++) {
      if (!buckets.has(b)) buckets.set(b, []);
      buckets.get(b)!.push(t);
    }
  }
  return buckets;
}

/** How far a point is from the nearest triangle of the surface. */
function distanceToMesh(surface: BoardSurface, buckets: Map<number, number[]>, point: readonly number[]): number {
  const corner = (v: number) => [0, 1, 2].map((k) => surface.positions[3 * v + k]);
  let best = Infinity;
  for (const t of buckets.get(Math.floor(point[0] / inchesToMm(1))) ?? []) {
    const [a, b, c] = [0, 1, 2].map((e) => corner(surface.indices[3 * t + e]));
    best = Math.min(best, distanceToTriangle(point, a, b, c));
  }
  return best;
}

/** The distance from `p` to the triangle a, b, c (the closest-point walk over its regions). */
function distanceToTriangle(p: readonly number[], a: number[], b: number[], c: number[]): number {
  const sub = (u: readonly number[], v: readonly number[]) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const along = (from: number[], d: number[], k: number) => [from[0] + d[0] * k, from[1] + d[1] * k, from[2] + d[2] * k];
  const ab = sub(b, a);
  const ac = sub(c, a);
  const ap = sub(p, a);
  const d1 = dot(ab, ap);
  const d2 = dot(ac, ap);
  const bp = sub(p, b);
  const d3 = dot(ab, bp);
  const d4 = dot(ac, bp);
  const cp = sub(p, c);
  const d5 = dot(ab, cp);
  const d6 = dot(ac, cp);
  const vc = d1 * d4 - d3 * d2;
  const vb = d5 * d2 - d1 * d6;
  const va = d3 * d6 - d5 * d4;
  let q: number[];
  if (d1 <= 0 && d2 <= 0) q = a;
  else if (d3 >= 0 && d4 <= d3) q = b;
  else if (d6 >= 0 && d5 <= d6) q = c;
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) q = along(a, ab, d1 / (d1 - d3));
  else if (vb <= 0 && d2 >= 0 && d6 <= 0) q = along(a, ac, d2 / (d2 - d6));
  else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) q = along(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  else {
    const denom = 1 / (va + vb + vc);
    q = [0, 1, 2].map((k) => a[k] + ab[k] * vb * denom + ac[k] * vc * denom);
  }
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

describe("Phase 17 D-21: the bottom in the surface — the cut drawn, closed and agreeing with the litres", () => {
  // the five boards bottom-golden.json was taken on, built as its script builds them, from the app
  const fiveBoards = (): { id: string; fields: DesignSummaryFields }[] => {
    const presets = BOARD_PRESETS.map((preset) => {
      const label = `${preset.id}|asis|${preset.rails.tailHardEdge ? "hard" : "soft"}`;
      return { id: preset.id, fields: boardOf(label) };
    });
    const fish = presets.find((p) => p.id === "fish")!.fields;
    const wing = {
      station: mm(frontFinStation(designFinPlacement(fish)) + inchesToMm(4)),
      depth: inchesToMm(1 / 4),
      run: inchesToMm(1),
      radius: mm(0),
      lock: null,
      finOffset: mm(0),
    };
    return [...presets, { id: "fishwing", fields: { ...fish, outline: { ...fish.outline, wings: [wing] } } }];
  };

  /** A board's surface input with a bottom: the cuts named, at their starting numbers (through `startingCut`), the
   * Depth of each set to `depth` when given; `change` adjusts the stored cuts before they are read. */
  function cutBoard(
    fields: DesignSummaryFields,
    names: Partial<Record<BottomSectionKey, string>>,
    depth?: Mm,
    change?: (bottom: BoardBottom, board: BottomBoard) => void,
  ) {
    const geometry = buildOutline(fields.outline);
    const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
    const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
    const board = designBottomBoard(fields.outline, geometry, profile, designFinPlacement(fields));
    const bottom = structuredClone(DEFAULT_BOTTOM);
    for (const section of BOTTOM_SECTIONS) {
      const name = names[section];
      if (!name) continue;
      bottom[section] = startingCut(section, name as BottomCutName, board);
      if (depth !== undefined) bottom[section].depth = depth;
    }
    change?.(bottom, board);
    const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom, board });
    const flat = designCrossSectionInput(geometry, profile, rails, fields.outline.length);
    const input: BoardSurfaceInput = { sections, geometry, rockerAt: profile.rockerAt };
    return { input, flat, board, bottom, geometry, profile };
  }

  /** Watertight, wound one way, no zero-area triangle, and the mesh a hair under the litres it was cut with. */
  function expectClosedAndAgreeing(input: BoardSurfaceInput) {
    const surface = buildBoardSurface(input);
    expect(meshCheck(surface)).toEqual({ openEdges: 0, nonManifoldEdges: 0, misWoundEdges: 0, zeroAreaTriangles: 0 });
    const litres = computeCrossSectionVolume(input.sections).volumeLitres;
    const gap = (enclosedVolumeMm3(surface) / 1e6 - litres) / litres;
    expect(gap).toBeLessThanOrEqual(0);
    expect(gap).toBeGreaterThan(-0.0015);
    return surface;
  }

  const TRIO = { nose: "Rolled Belly Entry", center: "Deep Single Concave", tail: "Rolled Vee" } as const;
  const HALF_INCH = inchesToMm(1 / 2);

  for (const { id, fields } of fiveBoards()) {
    for (const depth of [undefined, HALF_INCH]) {
      it(`${id}, a Rolled Belly Entry, a Deep Single and a Rolled Vee ${depth ? "every Depth at 1/2\"" : "at their starting numbers"}: closed, (mesh − litres)/litres in (−0.15%, 0], no column inverted`, () => {
        const { input, flat } = cutBoard(fields, TRIO, depth);
        expect(computeCrossSectionVolume(input.sections).volumeLitres).toBeLessThan(computeCrossSectionVolume(flat).volumeLitres);
        expectClosedAndAgreeing(input);
        const deckAt = (half: readonly (readonly [number, number])[], y: number) => {
          const deck = half.slice(0, SURFACE_POINTS.deck);
          for (let k = 0; k + 1 < deck.length; k++) {
            const [y0, h0] = deck[k];
            const [y1, h1] = deck[k + 1];
            if (y >= y0 && y <= y1) return y1 > y0 ? h0 + ((h1 - h0) * (y - y0)) / (y1 - y0) : Math.max(h0, h1);
          }
          return y <= deck[0][0] ? deck[0][1] : deck[deck.length - 1][1];
        };
        for (const section of boardSections(input.sections, surfaceStations(input))) {
          expect(Number.isFinite(section.area), `area at ${section.station}`).toBe(true);
          if (!section.drawn) continue;
          for (const [y, h] of section.drawn.slice(SURFACE_POINTS.deck)) {
            expect(h, `the bottom above the deck at ${section.station}`).toBeLessThanOrEqual(deckAt(section.drawn, y) + 1e-9);
          }
        }
      }, 120_000);
    }
  }

  it("on a swallow, a single whose edge falls inside the notch cuts nothing there — the notch is air — and the board stays closed", () => {
    const fields = boardOf("shortboard|swallow|hard");
    // the Extending Single run out to the tail, 3" off the rail, so near the tail its whole width lies in the notch
    const { input, flat, board, bottom } = cutBoard(fields, { tail: "Extending Single Concave" }, undefined, (b) => {
      b.tail = { ...b.tail, offRail: inchesToMm(3), end: mm(0) };
    });
    const resolved = resolveBottom(bottom, board);
    const stations = surfaceStations(input);
    const cut = boardSections(input.sections, stations);
    const plain = boardSections(flat, stations);
    const inNotch = stations
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => board.notchInner(s) > 0 && cutHalfWidth(resolved.tail, board, resolved.wingRule, s) <= board.notchInner(s));
    expect(inNotch.length).toBeGreaterThan(0);
    for (const { i } of inNotch) expect(Object.is(cut[i].area, plain[i].area), `station ${stations[i]}`).toBe(true);
    // ahead of the notch the same cut does take foam off
    expect(cut.some((section, i) => board.notchInner(section.station) === 0 && section.area < plain[i].area)).toBe(true);
    expectClosedAndAgreeing(input);
  });

  it("on a swallow, a Panel Vee is read at its true distance from the stringer and cuts both pieces; the board stays closed", () => {
    const fields = boardOf("shortboard|swallow|hard");
    const { input, flat, board } = cutBoard(fields, { tail: "Panel Vee" });
    const stations = surfaceStations(input).filter((s) => board.notchInner(s) > 0);
    const cut = boardSections(input.sections, stations);
    const plain = boardSections(flat, stations);
    expect(cut.some((section, i) => section.result && section.area < plain[i].area)).toBe(true);
    expectClosedAndAgreeing(input);
  });

  it("on a diamond, a Panel Vee cuts the V behind the tail block (D-38), and the board stays closed", () => {
    const diamond = phase16SurfaceBoards().find((b) => b.label === "fish|diamond|hard")!.fields;
    const { input, flat, geometry } = cutBoard(diamond, { tail: "Panel Vee" });
    expect(isDiamond(geometry)).toBe(true);
    const behindBlock = surfaceStations(input).filter((s) => sampleOutline(geometry, s) === 0 && foamHalfWidth(geometry, s) > 0);
    expect(behindBlock.length).toBeGreaterThan(0);
    const cut = boardSections(input.sections, behindBlock);
    const plain = boardSections(flat, behindBlock);
    expect(cut.some((section, i) => section.area < plain[i].area)).toBe(true);
    expectClosedAndAgreeing(input);
  });

  it("a hand-set board with no blank bottoms the same way: its litres fall and its surface stays closed", () => {
    const stock = phase16SurfaceBoards().find((b) => b.label === "stock|hard")!.fields;
    expect(stock.blank).toBeNull();
    const { input, flat } = cutBoard(stock, TRIO);
    expect(computeCrossSectionVolume(input.sections).volumeLitres).toBeLessThan(computeCrossSectionVolume(flat).volumeLitres);
    expectClosedAndAgreeing(input);
  });

  it("the surface draws each section's bottomed half: the very ring the litres count (placedHalfSection reads it first)", () => {
    const { input } = cutBoard(boardOf("shortboard|asis|hard"), { center: "Deep Single Concave" });
    const surface = buildBoardSurface(input);
    const sections = boardSections(input.sections, surfaceStations(input));
    const lifted = sections.findIndex((section) => section.drawn);
    expect(lifted).toBeGreaterThanOrEqual(0);
    const ring = surface.rings[lifted];
    const points = ring.right.map((v) => [surface.positions[3 * v + 1], surface.positions[3 * v + 2] - input.rockerAt(ring.station)]);
    const drawn = placedHalfSection(sections[lifted], sections[lifted].halfWidth, 0);
    points.forEach(([y, h], k) => {
      expect(y).toBeCloseTo(drawn[k][0], 9);
      expect(h).toBeCloseTo(drawn[k][1], 9);
    });
  });

  describe("Phase 17 D-10, D-21, R11: the channels' walls are real walls in the 3D board and the STL", () => {
    /** Eight channels on the board (D-11's numbers), `depth` deep when given, and the named sections cut. */
    const withChannels = (fields: DesignSummaryFields, names: Partial<Record<BottomSectionKey, string>>, depth?: Mm) =>
      cutBoard(fields, names, depth, (bottom, board) => {
        bottom.channels = { ...startingChannels(8, board, bottom.channels), ...(depth !== undefined ? { depth } : {}) };
      });
    const RING_WITH_WALLS = HALF_SECTION_POINT_COUNT + 2 * BOTTOM_WALL_SLOTS;

    for (const { id, fields } of fiveBoards()) {
      for (const depth of [undefined, HALF_INCH]) {
        it(`channels: ${id} with eight channels ${depth ? "and every section and the channels at 1/2\"" : "at their starting numbers"} — closed, (mesh − litres)/litres in (−0.15%, 0], every ring the board's own length, the walls drawn`, () => {
          const { input, flat } = withChannels(fields, depth ? TRIO : {}, depth);
          expect(input.sections.bottomWallsAt).toBeDefined();
          expect(computeCrossSectionVolume(input.sections).volumeLitres).toBeLessThan(computeCrossSectionVolume(flat).volumeLitres);
          const surface = expectClosedAndAgreeing(input);
          for (const ring of surface.rings) {
            expect(ring.right).toHaveLength(RING_WITH_WALLS);
            expect(ring.left).toHaveLength(RING_WITH_WALLS);
          }
          expect(Array.from(surface.faceKinds).filter((k) => k === SURFACE_FACE.channelWall).length).toBeGreaterThan(0);
          // no point of the bottom above the deck over it
          for (const section of boardSections(input.sections, surfaceStations(input))) {
            if (!section.drawn) continue;
            const deck = section.drawn.slice(0, SURFACE_POINTS.deck);
            const deckAt = (y: number) => {
              for (let k = 0; k + 1 < deck.length; k++) {
                const [y0, h0] = deck[k];
                const [y1, h1] = deck[k + 1];
                if (y >= y0 && y <= y1) return y1 > y0 ? h0 + ((h1 - h0) * (y - y0)) / (y1 - y0) : Math.max(h0, h1);
              }
              return y <= deck[0][0] ? deck[0][1] : deck[deck.length - 1][1];
            };
            for (const [y, h] of section.drawn.slice(SURFACE_POINTS.deck)) expect(h, `at ${section.station}`).toBeLessThanOrEqual(deckAt(y) + 1e-9);
          }
        }, 120_000);
      }
    }

    it("channels: a wall is a vertical face in the mesh — its two rows share their distance across at every ring, one the channel's depth above the other where it is deepest", () => {
      const { input, board } = withChannels(boardOf("shortboard|asis|hard"), {});
      const surface = buildBoardSurface(input);
      const sections = boardSections(input.sections, surfaceStations(input));
      const rows = sections.find((section) => section.wallRows)!.wallRows!;
      expect(rows).toHaveLength(4);
      const at = surface.rings.findIndex((ring) => ring.station >= board.frontFins);
      const ring = surface.rings[at];
      const y = (v: number) => surface.positions[3 * v + 1];
      const z = (v: number) => surface.positions[3 * v + 2];
      let standing = 0;
      surface.rings.forEach((r) => rows.forEach((row) => expect(y(r.right[row])).toBe(y(r.right[row + 1]))));
      for (const row of rows) {
        if (ring.right[row] === ring.right[row + 1]) continue;
        standing++;
        expect(z(ring.right[row + 1]) - z(ring.right[row])).toBeGreaterThan(inchesToMm(1 / 4));
      }
      // three walls stand on the bottom at the fins; the fourth runs out through the rail
      expect(standing).toBeGreaterThanOrEqual(3);
    });

    it("channels: the screen draws the walls sharp — a wall's normals point across the board, the channel floor's up", () => {
      const { input } = withChannels(boardOf("shortboard|asis|hard"), {});
      const surface = buildBoardSurface(input);
      const drawn = renderMesh(surface);
      // the points a wall touches: its top and foot rows
      const onWall = new Set<number>();
      for (let t = 0; t < surface.triangleCount; t++) {
        if (surface.faceKinds[t] === SURFACE_FACE.channelWall) for (let e = 0; e < 3; e++) onWall.add(surface.indices[3 * t + e]);
      }
      expect(onWall.size).toBeGreaterThan(0);
      let walls = 0;
      let floors = 0;
      for (let t = 0; t < surface.triangleCount; t++) {
        const kind = surface.faceKinds[t];
        for (let e = 0; e < 3; e++) {
          const v = surface.indices[3 * t + e];
          if (!onWall.has(v)) continue;
          const out = drawn.indices[3 * t + e];
          const [ny, nz] = [drawn.normals[3 * out + 1], drawn.normals[3 * out + 2]];
          if (kind === SURFACE_FACE.channelWall) {
            expect(Math.abs(ny)).toBeGreaterThan(Math.abs(nz));
            walls++;
          } else if (kind === SURFACE_FACE.bottom) {
            // the same point drawn for the floor beside the wall: its own normal, pointing down out of the bottom
            expect(Math.abs(nz)).toBeGreaterThan(Math.abs(ny));
            floors++;
          }
        }
      }
      expect(walls).toBeGreaterThan(0);
      expect(floors).toBeGreaterThan(0);
    });

    for (const [label, count] of [
      ["shortboard|asis|soft", 6],
      ["longboard|asis|soft", 6],
      ["longboard|asis|soft", 8],
    ] as const) {
      it(`channels under the rail's curve (G-17-6): ${label} with ${count} channels — closed, (mesh − litres)/litres in (−0.15%, 0], the sharp bottom edge at the true edge, the walls under the curve channel walls, the faces outboard of the edge the rail's`, () => {
        const { input } = cutBoard(boardOf(label), {}, undefined, (bottom, board) => {
          bottom.channels = startingChannels(count, board, bottom.channels);
        });
        const surface = expectClosedAndAgreeing(input);
        const sections = boardSections(input.sections, surfaceStations(input));
        const rows = new Set(sections.find((section) => section.wallRows)!.wallRows!);
        const edgeRowOf = new Map<number, number>();
        for (const section of sections) edgeRowOf.set(section.station, section.bottomEdgeRow ?? SURFACE_POINTS.deck + SURFACE_POINTS.rail - 2);
        const ringEdge = surface.rings.map((ring) => edgeRowOf.get(ring.station) ?? SURFACE_POINTS.deck + SURFACE_POINTS.rail - 2);
        // the sharp bottom edge is the true edge's own vertex on every ring
        let curveRings = 0;
        surface.rings.forEach((ring, i) => {
          const base = ring.pieces[0].first;
          expect(ring.bottomEdge, `ring at ${ring.station}`).toContain(ring.right[ringEdge[i]] - base);
          if (ringEdge[i] !== SURFACE_POINTS.deck + SURFACE_POINTS.rail - 2) curveRings++;
        });
        expect(curveRings).toBeGreaterThan(0);
        // each triangle of the right side whose three points are each one row of one ring: its kind by its strip's row
        const owner = new Map<number, { ring: number; row: number }[]>();
        surface.rings.forEach((ring, i) => ring.right.forEach((v, row) => owner.set(v, [...(owner.get(v) ?? []), { ring: i, row }])));
        let railFacesOutboard = 0;
        let wallFacesUnderCurve = 0;
        for (let t = 0; t < surface.triangleCount; t++) {
          const at = [0, 1, 2].map((e) => owner.get(surface.indices[3 * t + e]));
          if (at.some((o) => !o || o.length !== 1)) continue;
          const points = at.map((o) => o![0]);
          const ringsOf = [...new Set(points.map((p) => p.ring))].sort((a, b) => a - b);
          if (ringsOf.length !== 2 || ringsOf[1] !== ringsOf[0] + 1) continue;
          const j = Math.min(...points.map((p) => p.row));
          const lower = Math.min(ringEdge[ringsOf[0]], ringEdge[ringsOf[1]]);
          const kind = surface.faceKinds[t];
          if (rows.has(j)) {
            expect(kind).toBe(SURFACE_FACE.channelWall);
            if (j < Math.max(ringEdge[ringsOf[0]], ringEdge[ringsOf[1]])) wallFacesUnderCurve++;
          } else if (j < lower) {
            expect(kind).toBe(SURFACE_FACE.upper);
            if (j >= SURFACE_POINTS.deck + SURFACE_POINTS.rail - 2) railFacesOutboard++;
          } else {
            expect(kind).toBe(SURFACE_FACE.bottom);
          }
        }
        expect(railFacesOutboard).toBeGreaterThan(0);
        expect(wallFacesUnderCurve).toBeGreaterThan(0);
      }, 120_000);
    }

    it("a board without channels keeps its rings as they were: the usual length, no wall faces", () => {
      const { input } = cutBoard(boardOf("shortboard|asis|hard"), TRIO);
      expect("bottomWallsAt" in input.sections).toBe(false);
      const surface = expectClosedAndAgreeing(input);
      for (const ring of surface.rings) expect(ring.right).toHaveLength(HALF_SECTION_POINT_COUNT);
      expect(Array.from(surface.faceKinds)).not.toContain(SURFACE_FACE.channelWall);
    });

    it("channels on a swallow and a diamond, and on the board with no blank, stay closed", () => {
      for (const label of ["shortboard|swallow|hard", "fish|swallow|hard", "shortboard|diamond|hard"]) {
        expectClosedAndAgreeing(withChannels(boardOf(label), {}, HALF_INCH).input);
      }
      const stock = phase16SurfaceBoards().find((b) => b.label === "stock|hard")!.fields;
      expectClosedAndAgreeing(withChannels(stock, TRIO, HALF_INCH).input);
    }, 120_000);
  });

  describe("Phase 17 D-40: a vee or belly lifts and thins the rail — never the stringer, never a lip, never past the deck", () => {
    // The five boards the golden was taken on, every swallow and diamond of the Shortboard and the Fish, and the
    // hand-set board with no blank.
    const BOARDS_D40 = [
      ...BOARD_PRESETS.map((preset) => `${preset.id}|asis|${preset.rails.tailHardEdge ? "hard" : "soft"}`),
      "shortboard|swallow|hard",
      "shortboard|diamond|hard",
      "fish|swallow|hard",
      "fish|diamond|hard",
    ].map((label) => ({ label, fields: boardOf(label) }));
    const fish = boardOf("fish|asis|hard");
    BOARDS_D40.push({
      label: "fish, winged",
      fields: {
        ...fish,
        outline: {
          ...fish.outline,
          wings: [{ station: mm(frontFinStation(designFinPlacement(fish)) + inchesToMm(4)), depth: inchesToMm(1 / 4), run: inchesToMm(1), radius: mm(0), lock: null, finOffset: mm(0) }],
        },
      },
    });
    BOARDS_D40.push({ label: "stock|hard", fields: phase16SurfaceBoards().find((b) => b.label === "stock|hard")!.fields });
    const LIFTS = BOTTOM_SECTIONS.flatMap((section) =>
      BOTTOM_CUT_NAMES[section].filter((name) => ["vee", "belly"].includes(cutKind(name))).map((name) => ({ section, name })),
    );

    it("walks six lift cuts on ten boards (the Tri-Plane's planes joined them in 17-05)", () => {
      expect(LIFTS).toHaveLength(6);
      expect(BOARDS_D40).toHaveLength(10);
    });

    for (const { label, fields } of BOARDS_D40) {
      it(`${label}: every lift alone, at its starting numbers and at 1/2", every column of every section`, () => {
        let lifted = 0;
        let edges = 0;
        for (const { section, name } of LIFTS) {
          for (const depth of [undefined, inchesToMm(1 / 2)]) {
            const { input, flat, board, bottom } = cutBoard(fields, { [section]: name }, depth);
            const resolved = resolveBottom(bottom, board);
            const stations = surfaceStations(input);
            const cut = boardSections(input.sections, stations);
            const plain = boardSections(flat, stations);
            cut.forEach((sec, i) => {
              // the stringer is the lift's zero: no foam off there, and the planed thickness stands at the stringer
              expect(foamOff(resolved, board, sec.station, mm(0))).toBe(0);
              if (!sec.drawn) return;
              lifted++;
              if (sec.railEdgeAt !== undefined) edges++;
              const half = sec.drawn;
              const before = plain[i].drawn ?? plain[i].blended ?? sampledFinishedRail(plain[i].result!, plain[i].domed, plain[i].halfWidth);
              expect(half[0]).toEqual(before[0]);
              if (board.notchInner(sec.station) === 0) expect(half[half.length - 1]).toEqual(before[before.length - 1]);
              // the underside, walked out from the stringer to the rail edge, only rises, and never above the deck
              const deckAt = (y: number) => {
                for (let k = 0; k + 1 < SURFACE_POINTS.deck; k++) {
                  const [y0, h0] = half[k];
                  const [y1, h1] = half[k + 1];
                  if (y >= y0 && y <= y1) return y1 > y0 ? h0 + ((h1 - h0) * (y - y0)) / (y1 - y0) : Math.max(h0, h1);
                }
                return y <= half[0][0] ? half[0][1] : half[SURFACE_POINTS.deck - 1][1];
              };
              for (let k = half.length - 1; k >= SURFACE_POINTS.deck - 1; k--) {
                const [y, h] = half[k];
                expect(h, `${name} at ${sec.station}: above the deck`).toBeLessThanOrEqual(deckAt(y) + 1e-9);
                if (k < half.length - 1) expect(h, `${name} at ${sec.station}: a lip at point ${k}`).toBeGreaterThanOrEqual(half[k + 1][1] - 1e-9);
              }
            });
          }
        }
        expect(lifted).toBeGreaterThan(0);
        if (label !== "longboard|asis|soft" && label !== "longboard|asis|hard") expect(edges).toBeGreaterThan(0);
      }, 120_000);
    }

    it("at 1/2\" near the thin tips the lift reaches the deck and the foam ends in a knife edge — and the board is still one closed skin agreeing with the litres", () => {
      for (const label of ["shortboard|asis|hard", "fish|swallow|hard", "fish|diamond|hard"]) {
        const { input } = cutBoard(boardOf(label), { nose: "Rolled Belly Entry", tail: "Rolled Vee" }, inchesToMm(1 / 2));
        const sections = boardSections(input.sections, surfaceStations(input));
        expect(sections.some((section) => section.railEdgeAt !== undefined), label).toBe(true);
        expect(sections.some((section) => section.thinAt && section.thinAt.length > 0), label).toBe(true);
        expectClosedAndAgreeing(input);
      }
    }, 120_000);
  });
});
