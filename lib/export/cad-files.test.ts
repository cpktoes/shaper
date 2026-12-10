import { describe, expect, it, vi } from "vitest";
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
    if (!both.step.ok || !both.dxf.ok) throw new Error("both files should have been made");
    expect(both.step.file.name).toBe(`${stem}.step`);
    expect(both.dxf.file.name).toBe(`${stem}-3d.dxf`);
    expect(Buffer.from(both.step.file.data).equals(Buffer.from(cadStep(fish, FISH_NAME).data))).toBe(true);
    expect(Buffer.from(both.dxf.file.data).equals(Buffer.from(cadDxf(fish, FISH_NAME).data))).toBe(true);
    expect(both.dxf.file.sliceCount).toBe(boardSlices(fish).length);
  }, 180_000);
});

describe("one file failing never takes the other (quick 261210-iuj, WR-01)", () => {
  const quiet = () => vi.spyOn(console, "error").mockImplementation(() => {});

  it("a board the STEP writer refuses still yields its 3D .dxf, and the STEP reads as failed", () => {
    const logged = quiet();
    try {
      // a surface whose list of undrawn spans the STEP writer cannot read; the .dxf never looks at it
      const broken = { ...fish, undrawnSpans: 5 } as unknown as BoardSurface;
      expect(() => cadStep(broken, FISH_NAME)).toThrow();
      const both = cadFiles(broken, FISH_NAME);
      expect(both.step.ok).toBe(false);
      expect(both.dxf.ok).toBe(true);
      if (both.dxf.ok) {
        expect(both.dxf.file.name).toBe(`${boardFileStem(FISH_NAME)}-3d.dxf`);
        expect(both.dxf.file.data.length).toBeGreaterThan(0);
      }
      expect(logged).toHaveBeenCalled();
    } finally {
      logged.mockRestore();
    }
  }, 180_000);

  it("a board the .dxf cannot be made for still yields its STEP, and the .dxf reads as failed", () => {
    const logged = quiet();
    try {
      const broken = { ...fish, indices: null } as unknown as BoardSurface;
      const both = cadFiles(broken, FISH_NAME);
      expect(both.dxf.ok).toBe(false);
      expect(both.step.ok).toBe(true);
    } finally {
      logged.mockRestore();
    }
  }, 180_000);
});
