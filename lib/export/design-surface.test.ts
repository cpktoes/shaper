import { describe, expect, it } from "vitest";
import { buildBoardSurface, type BoardSurface } from "../geometry/board-surface";
import { DEFAULT_BOTTOM } from "../geometry/bottom";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
  type DesignSummaryFields,
} from "../geometry/design";
import { buildOutline } from "../geometry/outline";
import { phase16SurfaceBoards } from "../geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "../geometry/__fixtures__/phase17-channel-boards";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "../models/design-snapshot";
import { designSurface } from "./design-surface";

/**
 * The one chain from a board's settings to its surface (Phase 26, D-05): `designSurface` is what the server writes
 * every Pro file from and what the Community Board Shop draws its wire board from. This file holds it to the surface
 * the 3D page's own chain gives, on every fixture board, so the server's files and the screen can never describe two
 * different boards.
 *
 * `surfaceOfThePage` below is the chain written out a second time, on its own, in the shape `surfaceOf` has in
 * `lib/export/cad-files.test.ts`. It never calls `designSurface`. Two copies, held to one answer.
 */

/** A board's surface, built exactly as the 3D screen builds `built.surface`. Written out here; never `designSurface`. */
function surfaceOfThePage(fields: DesignSummaryFields): BoardSurface {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const board = designBottomBoard(fields.outline, geometry, profile, designFinPlacement(fields));
  const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, {
    bottom: fields.bottom ?? DEFAULT_BOTTOM,
    board,
  });
  return buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
}

/** Two runs of numbers are the same run, bit for bit (so 0 and -0 differ, as `Object.is` has them). */
function sameBits(a: Float64Array | Uint32Array | Uint8Array, b: Float64Array | Uint32Array | Uint8Array): boolean {
  return Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
}

/** What differs between two surfaces, by name; empty when they are the same surface. */
function differences(mine: BoardSurface, theirs: BoardSurface): string[] {
  const found: string[] = [];
  if (!sameBits(mine.positions, theirs.positions)) found.push("positions");
  if (!sameBits(mine.indices, theirs.indices)) found.push("indices");
  if (!sameBits(mine.faceKinds, theirs.faceKinds)) found.push("faceKinds");
  if (JSON.stringify(mine.rings) !== JSON.stringify(theirs.rings)) found.push("rings");
  if (!Object.is(mine.length, theirs.length)) found.push("length");
  if (!Object.is(mine.width, theirs.width)) found.push("width");
  if (mine.triangleCount !== theirs.triangleCount) found.push("triangleCount");
  if (JSON.stringify(mine.channelWallRows) !== JSON.stringify(theirs.channelWallRows)) found.push("channelWallRows");
  if (JSON.stringify(mine.undrawnSpans) !== JSON.stringify(theirs.undrawnSpans)) found.push("undrawnSpans");
  return found;
}

const BOARDS = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];

describe("designSurface: the one chain from a board's settings to its surface (D-05)", () => {
  it("the fixture set is all 151 boards, so a fixture that shrinks cannot pass quietly", () => {
    expect(BOARDS).toHaveLength(151);
    expect(new Set(BOARDS.map((board) => board.label)).size).toBe(151);
  });

  it("all 151 boards: its surface is the surface the 3D page's own chain gives, to the last bit", () => {
    const differing: string[] = [];
    let compared = 0;
    for (const { label, fields } of BOARDS) {
      const found = differences(designSurface(fields).surface, surfaceOfThePage(fields));
      if (found.length > 0) differing.push(`${label}: ${found.join(", ")}`);
      compared += 1;
    }
    expect(compared).toBe(151);
    expect(differing).toEqual([]);
  }, 600_000);

  it("a board as the page sends it (through the save's own reader) gives the same surface as its fixture fields", () => {
    for (const label of ["fish|asis|hard", "longboard|hard|rolled-vee|8"]) {
      const found = BOARDS.find((board) => board.label === label);
      expect(found, label).toBeDefined();
      const sent = parseSnapshot(buildSnapshot({ ...found!.fields, boardName: label } as DesignSnapshotFields));
      expect(differences(designSurface(sent).surface, surfaceOfThePage(found!.fields)), label).toEqual([]);
    }
  }, 120_000);

  it("hands back all six results, each the chain's own", () => {
    const fields = BOARDS.find((board) => board.label === "fish|hard|rolled-vee|8|off-stringer-3in")!.fields;
    const built = designSurface(fields);
    expect(Object.keys(built).sort()).toEqual(["board", "geometry", "placement", "profile", "rails", "surface"]);

    const geometry = buildOutline(fields.outline);
    const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
    const placement = designFinPlacement(fields);
    expect(built.geometry.widePointStation).toBe(geometry.widePointStation);
    expect(built.geometry.tailWidthAt12in).toBe(geometry.tailWidthAt12in);
    expect(built.profile.effectiveFoil).toEqual(profile.effectiveFoil);
    expect(built.placement.marks).toEqual(placement.marks);
    expect(built.rails).toEqual(deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness));
    const board = designBottomBoard(fields.outline, geometry, profile, placement);
    expect(built.board.length).toBe(board.length);
    expect(built.board.widePoint).toBe(board.widePoint);
    // The surface carries the board's own bottom: eight channels stand as walls in it.
    expect(built.surface.channelWallRows.length).toBeGreaterThan(0);
  });

  it("a board with no bottom of its own is read as the opening, flat one", () => {
    const fields = BOARDS.find((board) => board.label === "shortboard|asis|hard")!.fields;
    expect(fields.bottom).toBeUndefined();
    const flat = designSurface({ ...fields, bottom: structuredClone(DEFAULT_BOTTOM) });
    expect(differences(designSurface(fields).surface, flat.surface)).toEqual([]);
  });
});
