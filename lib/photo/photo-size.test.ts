import { describe, expect, it } from "vitest";
import { PHOTO_JPEG_QUALITY, PHOTO_LONG_EDGE_MAX_PX, photoFileProblem, photoNeedsDownscale, photoStoredSize } from "./photo-size";

/** The size a traced photo is kept at, and the files refused before reading (Phase 23, ruling 5). Worked by hand. */

describe("photoStoredSize", () => {
  it("keeps the cap and the quality the ruling set", () => {
    expect(PHOTO_LONG_EDGE_MAX_PX).toBe(3072);
    expect(PHOTO_JPEG_QUALITY).toBe(0.9);
  });

  it("scales a 6000 × 4000 picture to 3072 × 2048", () => {
    expect(photoStoredSize(6000, 4000)).toEqual({ width: 3072, height: 2048 });
  });

  it("scales a 4000 × 6000 picture to 2048 × 3072", () => {
    expect(photoStoredSize(4000, 6000)).toEqual({ width: 2048, height: 3072 });
  });

  it("never enlarges a 1200 × 1600 picture", () => {
    expect(photoStoredSize(1200, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("keeps a 1 × 9000 sliver at least one pixel wide", () => {
    expect(photoStoredSize(1, 9000)).toEqual({ width: 1, height: 3072 });
  });

  it("leaves a picture exactly at the cap as it is", () => {
    expect(photoStoredSize(3072, 100)).toEqual({ width: 3072, height: 100 });
  });
});

describe("photoFileProblem", () => {
  it("refuses a PDF", () => {
    expect(photoFileProblem({ type: "application/pdf", name: "board.pdf" })).toBe("not-a-picture");
  });

  it("refuses an SVG by its type", () => {
    expect(photoFileProblem({ type: "image/svg+xml", name: "board.svg" })).toBe("not-a-picture");
  });

  it("refuses an SVG by its name when the type is empty", () => {
    expect(photoFileProblem({ type: "", name: "Board.SVG" })).toBe("not-a-picture");
  });

  it("lets a HEIC with an empty type through for the browser to judge", () => {
    expect(photoFileProblem({ type: "", name: "IMG_0001.HEIC" })).toBeNull();
  });

  it("lets a JPEG and a PNG through", () => {
    expect(photoFileProblem({ type: "image/jpeg", name: "board.jpg" })).toBeNull();
    expect(photoFileProblem({ type: "image/png", name: "board.png" })).toBeNull();
  });
});

describe("photoNeedsDownscale", () => {
  it("is false at and under the cap on the long edge, either way up", () => {
    expect(photoNeedsDownscale(3072, 100)).toBe(false);
    expect(photoNeedsDownscale(100, 3072)).toBe(false);
    expect(photoNeedsDownscale(1200, 1600)).toBe(false);
  });

  it("is true as soon as the long edge is over the cap, however narrow the picture", () => {
    expect(photoNeedsDownscale(3073, 10)).toBe(true);
    expect(photoNeedsDownscale(12240, 16320)).toBe(true);
    expect(photoNeedsDownscale(1, 9000)).toBe(true);
  });
});
