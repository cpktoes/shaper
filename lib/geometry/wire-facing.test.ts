import { describe, expect, it } from "vitest";
import { buildBoardSurface, wireLines, type BoardSurface, type Vec3 } from "./board-surface";
import { DEFAULT_BOTTOM } from "./bottom";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
  type DesignSummaryFields,
} from "./design";
import { SECTION_POINTS } from "./finished-rail";
import { buildOutline } from "./outline";
import { inchesToMm } from "./units";
import { surfaceFacing } from "./wire-facing";
import { phase16Boards } from "./__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "./__fixtures__/phase17-channel-boards";

/** A board's surface, built exactly as the 3D screen (and the Shop's worker) builds it, its bottom included. */
function surfaceOf(fields: DesignSummaryFields): BoardSurface {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const board = designBottomBoard(fields.outline, geometry, profile, designFinPlacement(fields));
  const bottom = fields.bottom ?? DEFAULT_BOTTOM;
  const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom, board });
  return buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
}

const fieldsOf = (boards: { label: string; fields: DesignSummaryFields }[], label: string): DesignSummaryFields => {
  const board = boards.find((b) => b.label === label);
  if (!board) throw new Error(`no board ${label}`);
  return board.fields;
};

const vertex = (surface: BoardSurface, v: number): Vec3 => [surface.positions[3 * v], surface.positions[3 * v + 1], surface.positions[3 * v + 2]];

describe("surfaceFacing — which way the board's skin faces at a wire line's point (quick 261212-w0v)", { timeout: 60_000 }, () => {
  const surface = surfaceOf(fieldsOf(phase16Boards(), "shortboard|asis|hard"));
  const facing = surfaceFacing(surface);
  const lines = wireLines(surface);
  const everyPoint = [...lines.rings, ...lines.deck, ...lines.bottom, lines.outline].flat();

  it("points out of the foam: the deck up, the bottom down, each rail out to its own side", () => {
    const ring = surface.rings[Math.floor(surface.rings.length / 2)];
    const apex = SECTION_POINTS.deck - 1;
    expect(facing(vertex(surface, ring.right[0])).normal[2]).toBeGreaterThan(0.9);
    expect(facing(vertex(surface, ring.right[ring.right.length - 1])).normal[2]).toBeLessThan(-0.9);
    expect(facing(vertex(surface, ring.right[apex])).normal[1]).toBeGreaterThan(0.8);
    expect(facing(vertex(surface, ring.left[apex])).normal[1]).toBeLessThan(-0.8);
  });

  it("answers a unit normal at every point of the wire lines", () => {
    for (const p of everyPoint) expect(Math.abs(Math.hypot(...facing(p).normal) - 1)).toBeLessThanOrEqual(0.02);
  });

  it("finds no hollow on a flat-bottomed board", () => {
    expect(everyPoint.filter((p) => facing(p).hollow !== 0)).toHaveLength(0);
  });

  it("finds a channelled bottom's hollows on the bottom's side, and none on the deck", () => {
    const fish = surfaceOf(fieldsOf(phase17ChannelBoards(), "fish|hard|rolled-vee|8"));
    const fishFacing = surfaceFacing(fish);
    const fishLines = wireLines(fish);
    expect(fishLines.bottom.flat().some((p) => fishFacing(p).hollow === -1)).toBe(true);
    expect(fishLines.deck.flat().filter((p) => fishFacing(p).hollow !== 0)).toHaveLength(0);
    const six = inchesToMm(6);
    const away = [...fishLines.rings, ...fishLines.deck, ...fishLines.bottom, fishLines.outline]
      .flat()
      .filter((p) => p[0] > six && p[0] < fish.length - six && fishFacing(p).hollow !== 0);
    expect(away.length).toBeGreaterThan(0);
    for (const p of away) expect(fishFacing(p).hollow).toBe(-1);
  });
});
