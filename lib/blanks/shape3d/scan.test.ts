import { describe, expect, it } from "vitest";
import { isDesignFileName, isOldFileName, scanShape3d, type P3 } from "./scan";

/*
 * Every file here is hand-written synthetic XML with invented round numbers — never a slice of a
 * maker's file (22-01 ruling 3). The four text tags each carry a canary that must never reach the scan.
 */
const CANARIES = [
  "CANARY-NAME-7731",
  "CANARY-AUTHOR-4410",
  "CANARY-LICENSE-9902",
  "CANARY-COMMENT-5518",
];

type Layout = "inline" | "lines";

function point([x, y, z]: P3, layout: Layout): string {
  const sep = layout === "inline" ? "" : "\r\n\t\t";
  return `<Point3d>${sep}<x>${x}</x>${sep}<y>${y}</y>${sep}<z>${z}</z>${sep}<u>-1.000000</u><color>0</color>\r\n</Point3d>`;
}

function polygon(points: P3[], layout: Layout): string {
  return (
    `<Polygone3d><Nb_of_points>${points.length}</Nb_of_points><Open>1</Open><Symmetry>6</Symmetry>` +
    `<Symmetry_center>${point([999, 999, 999], layout)}</Symmetry_center><Plan>1</Plan>` +
    points.map((p) => point(p, layout)).join("\n") +
    `</Polygone3d>`
  );
}

interface Curve {
  points: P3[];
  tangents1: P3[];
  tangents2: P3[];
}

function bezier(tag: string, curve: Curve, layout: Layout, degree = 3): string {
  return (
    `<${tag}><Bezier3d><Name>${CANARIES[0]}</Name><Degree>${degree}</Degree><Open>0</Open><Symmetry>6</Symmetry>` +
    `<Control_points>${polygon(curve.points, layout)}</Control_points>` +
    `<Tangents_1>${polygon(curve.tangents1, layout)}</Tangents_1>` +
    `<Tangents_2>${polygon(curve.tangents2, layout)}</Tangents_2>` +
    `</Bezier3d></${tag}>`
  );
}

const OUTLINE: Curve = {
  points: [[0, 10, 0], [100, 25, 0], [200, 5, 0]],
  tangents1: [[0, 10, 0], [60, 25, 0], [190, 8, 0]],
  tangents2: [[5, 15, 0], [140, 25, 0], [200, 5, 0]],
};
const BOTTOM: Curve = {
  points: [[0, 0, 5], [100, 0, 0], [200, 0, 12]],
  tangents1: [[0, 0, 5], [60, 0, 0], [180, 0, 8]],
  tangents2: [[20, 0, 3], [140, 0, 0], [200, 0, 12]],
};
const DECK: Curve = {
  points: [[0, 0, 7], [100, 0, 7.5], [200, 0, 13]],
  tangents1: [[0, 0, 7], [60, 0, 7.5], [180, 0, 11]],
  tangents2: [[20, 0, 6], [140, 0, 7.5], [200, 0, 13]],
};

interface FileOptions {
  version?: string;
  volume?: string | null;
  tags?: [string, string, string];
  layout?: Layout;
  preamble?: string;
  comment?: string;
  protectedBody?: boolean;
  degree?: number;
}

function file(options: FileOptions = {}): string {
  const {
    version = "9",
    volume = "560.5",
    tags = ["Otl", "StrBot", "StrDeck"],
    layout = "inline",
    preamble = "",
    comment = CANARIES[3],
    protectedBody = false,
    degree = 3,
  } = options;
  const textTags =
    `<Name>${CANARIES[0]}</Name><Author>${CANARIES[1]}</Author>` +
    `<Comment>${comment}</Comment><License>${CANARIES[2]}</License>`;
  if (protectedBody) {
    return `<?xml version="1.0"?><Shape3d_design>${preamble}<Board><Protection>2</Protection>QWxsIGVuY3J5cHRlZA==</Board></Shape3d_design>`;
  }
  return (
    `<?xml version="1.0"?>\r\n<Shape3d_design>${preamble}<Board><Version>${version}</Version>${textTags}` +
    `<Length>200.000</Length><Width>50.000</Width><Thickness>7.500</Thickness>` +
    `<Tail_rocker>5.000</Tail_rocker><Nose_rocker>12.000</Nose_rocker>` +
    (volume === null ? "" : `<Volume>${volume}</Volume>`) +
    `<Symmetry>6</Symmetry>` +
    bezier(tags[0], OUTLINE, layout, degree) +
    bezier(tags[1], BOTTOM, layout) +
    bezier(tags[2], DECK, layout) +
    `</Board></Shape3d_design>`
  );
}

describe("scanShape3d", () => {
  it("reads the header and the three curves of a Shape3D 9 file exactly", () => {
    const scan = scanShape3d(file());
    expect(scan.protected).toBe(false);
    if (scan.protected) return;
    expect(scan.version).toBe(9);
    expect(scan.header).toEqual({
      lengthCm: 200,
      widthCm: 50,
      thicknessCm: 7.5,
      tailRockerCm: 5,
      noseRockerCm: 12,
      volumeDl: 560.5,
    });
    expect(scan.outline).toEqual(OUTLINE);
    expect(scan.bottom).toEqual(BOTTOM);
    expect(scan.deck).toEqual(DECK);
  });

  it("reads Shape3D 8's tag names the same, with no Volume", () => {
    const v9 = scanShape3d(file());
    const v8 = scanShape3d(file({ version: "8.00", volume: null, tags: ["Outline", "Bottom", "Deck"] }));
    expect(v8.version).toBe(8);
    expect(v8.header?.volumeDl).toBeNull();
    expect(v8.outline).toEqual(v9.outline);
    expect(v8.bottom).toEqual(v9.bottom);
    expect(v8.deck).toEqual(v9.deck);
  });

  it("reads the OutlineDef / curveDefSide0 / curveDefSide3 names the same", () => {
    const v9 = scanShape3d(file());
    const def = scanShape3d(file({ tags: ["OutlineDef", "curveDefSide0", "curveDefSide3"] }));
    expect(def.outline).toEqual(v9.outline);
    expect(def.bottom).toEqual(v9.bottom);
    expect(def.deck).toEqual(v9.deck);
  });

  it("reads points written on one line and on separate lines the same", () => {
    expect(scanShape3d(file({ layout: "lines" }))).toEqual(scanShape3d(file({ layout: "inline" })));
  });

  it("is not broken by an unescaped & inside the comment", () => {
    const scan = scanShape3d(file({ comment: `${CANARIES[3]} rocker & foil <3` }));
    expect(scan.outline).toEqual(OUTLINE);
  });

  it("skips a BoardInfo preamble and reads the Board after it", () => {
    const preamble =
      `<BoardInfo><Name>${CANARIES[0]}</Name><Author>${CANARIES[1]}</Author>` +
      `<Length>999</Length><Width>999</Width></BoardInfo>`;
    const scan = scanShape3d(file({ preamble }));
    expect(scan.header?.lengthCm).toBe(200);
    expect(scan.outline).toEqual(OUTLINE);
  });

  it("reports a protected file and reads none of it", () => {
    const preamble = `<BoardInfo><Name>${CANARIES[0]}</Name><Length>300</Length></BoardInfo>`;
    const scan = scanShape3d(file({ protectedBody: true, preamble }));
    expect(scan).toEqual({ version: null, protected: true, header: null, outline: null, bottom: null, deck: null });
  });

  it("refuses a curve that is not a cubic", () => {
    expect(() => scanShape3d(file({ degree: 2 }))).toThrow(/not a cubic/);
  });

  it("lets no word of the four text tags reach the scan", () => {
    for (const options of [{}, { layout: "lines" as const }, { comment: `${CANARIES[3]} & more` }]) {
      const json = JSON.stringify(scanShape3d(file(options)));
      for (const canary of CANARIES) expect(json).not.toContain(canary);
    }
  });
});

describe("file names", () => {
  it("knows a design file by its extension", () => {
    expect(isDesignFileName("6'2 A Natural.s3dx")).toBe(true);
    expect(isDesignFileName("94_Gun.s3d")).toBe(true);
    expect(isDesignFileName("catalogue.pdf")).toBe(false);
    expect(isDesignFileName("blanks.zip")).toBe(false);
  });

  it("knows an old file by OLD in its name", () => {
    expect(isOldFileName("Arctic/94_Gun OLDNAT.s3dx")).toBe(true);
    expect(isOldFileName("6'2 A Natural.s3dx")).toBe(false);
  });
});
