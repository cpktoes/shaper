import { describe, expect, it } from "vitest";
import { boardSlices, buildBoardSurface, type BoardSurface } from "../geometry/board-surface";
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
import { phase16Boards } from "../geometry/__fixtures__/phase16-boards";
import { boardFileStem } from "../models/board-file";
import { cadDxf, cadFiles, cadStep } from "./cad-files";
import { readStep } from "./step";

/**
 * The CAD files' layer (Phase 20, R2, R3; D-17, T-16-10): every file named through `boardFileStem` with a fixed suffix, its
 * count the writer's own, its bytes a file the writer's reader reads as one solid.
 */

/** A board's surface, built exactly as the 3D screen builds `built.surface`. */
function surfaceOf(fields: DesignSummaryFields): BoardSurface {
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

const fishFields = phase16Boards().find((b) => b.label === "fish|asis|hard")!.fields;
const fish = surfaceOf(fishFields);
const FISH_NAME = `Fish 5'10"`;

describe("the STEP file (cadStep)", () => {
  const file = cadStep(fish, FISH_NAME);

  it("is named through boardFileStem: Fish 5'10\" saves as Fish 5'10.step", () => {
    expect(file.name).toBe("Fish 5'10.step");
    expect(file.name).toBe(`${boardFileStem(FISH_NAME)}.step`);
  });

  it("an empty name saves as Untitled Board.step", () => {
    expect(cadStep(fish, "").name).toBe(`${boardFileStem("")}.step`);
  });

  it("its bytes are one solid, and its count is the file's own", () => {
    const read = readStep(new TextDecoder().decode(file.data));
    expect(read.solids).toBe(1);
    expect(read.shells).toBe(1);
    expect(read.unitMm).toBe(true);
    expect(file.sectionCount).toBe(read.sectionCount);
    expect(file.sectionCount).toBe(fish.rings.length);
  });

  it("the same board is the same bytes", () => {
    expect(Buffer.from(cadStep(fish, FISH_NAME).data).equals(Buffer.from(file.data))).toBe(true);
  });
});

describe("the STEP file's name never names a folder (T-16-10)", () => {
  it.each([["../../etc/passwd"], ["a/b"], ["C:\\x"], [".hidden"]])("%j", (name) => {
    const { name: fileName } = cadStep(fish, name);
    expect(fileName).not.toMatch(/[/\\:]/);
    expect(fileName.startsWith(".")).toBe(false);
    expect(fileName).toBe(`${boardFileStem(name)}.step`);
  });
});

describe("the 3D .dxf (cadDxf)", () => {
  const file = cadDxf(fish, FISH_NAME);

  it("is named through boardFileStem: Fish 5'10\" saves as Fish 5'10-3d.dxf", () => {
    expect(file.name).toBe("Fish 5'10-3d.dxf");
    expect(file.name).toBe(`${boardFileStem(FISH_NAME)}-3d.dxf`);
  });

  it("an empty name saves as Untitled Board-3d.dxf", () => {
    expect(cadDxf(fish, "").name).toBe("Untitled Board-3d.dxf");
  });

  it("its counts are the surface's own: the litres' slices and every screen triangle", () => {
    expect(file.sliceCount).toBe(boardSlices(fish).length);
    expect(file.faceCount).toBe(fish.indices.length / 3);
  });
});

describe("the 3D .dxf's name never names a folder (T-16-10)", () => {
  it.each([["../../etc/passwd"], ["a/b"], ["C:\\x"], [".hidden"]])("%j", (name) => {
    const { name: fileName } = cadDxf(fish, name);
    expect(fileName).not.toMatch(/[/\\:]/);
    expect(fileName.startsWith(".")).toBe(false);
    expect(fileName).toBe(`${boardFileStem(name)}-3d.dxf`);
  });
});

describe("both CAD files for one board (cadFiles)", () => {
  it("makes the STEP and the 3D .dxf, named {stem}.step and {stem}-3d.dxf, each the same as made alone", () => {
    const both = cadFiles(fish, FISH_NAME);
    const stem = boardFileStem(FISH_NAME);
    expect(both.step.name).toBe(`${stem}.step`);
    expect(both.dxf.name).toBe(`${stem}-3d.dxf`);
    expect(Buffer.from(both.step.data).equals(Buffer.from(cadStep(fish, FISH_NAME).data))).toBe(true);
    expect(Buffer.from(both.dxf.data).equals(Buffer.from(cadDxf(fish, FISH_NAME).data))).toBe(true);
    expect(both.dxf.sliceCount).toBe(boardSlices(fish).length);
  }, 180_000);
});
