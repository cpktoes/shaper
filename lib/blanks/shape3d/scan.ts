/**
 * Reads a maker's Shape3D design file (Phase 22, D-01, D-02, D-05) — the text of a `.s3dx` (Shape3D 9)
 * or `.s3d` (Shape3D 8) — down to the three curves the app needs and the handful of headline figures
 * the generator cross-checks: the half outline, the bottom along the stringer and the deck along the
 * stringer, each a cubic Bézier in centimetres measured from the tail tip.
 *
 * A TAG SCANNER, never an XML parser: some of the makers' files carry an unescaped `&` inside a text
 * tag, which a strict parser refuses, and nothing here needs more than a handful of tags. The four
 * free-text tags a file carries about its author and its terms are cut out of the text before anything
 * else is read, so no word of them can reach a returned field (D-02, D-17): only numbers leave here.
 *
 * Rules, proven over every readable file in the research (22-RESEARCH.md §Q1):
 * - the curves come from the first `<Board>` block, after any `<BoardInfo>` preamble;
 * - Shape3D 9 names them `Otl` / `StrBot` / `StrDeck`; Shape3D 8 names them `Outline` / `Bottom` /
 *   `Deck`; two files name them `OutlineDef` / `curveDefSide0` / `curveDefSide3` — the first name
 *   present in each set wins;
 * - each curve lists its anchors (`Control_points`) and the incoming (`Tangents_1`) and outgoing
 *   (`Tangents_2`) handle of every anchor; a curve's symmetry centre is not one of its points;
 * - a point's `x`, `y` and `z` may sit on one line or on three;
 * - a `<Protection>` file's body is ciphertext: it is reported protected and never decoded (D-04);
 * - a file written by Shape3D 8 has no `Volume`.
 *
 * Pure: no file system, no React, browser or database import. The caller reads the file as latin-1.
 */

/** One point as the file writes it: x along the board, y across it, z up — centimetres. */
export type P3 = [x: number, y: number, z: number];

/** A cubic Bézier curve as Shape3D stores it: every anchor with its incoming and outgoing handle. */
export interface Bezier3d {
  /** The anchors, tail to nose. */
  points: P3[];
  /** Each anchor's incoming handle (Shape3D's `Tangents_1`). */
  tangents1: P3[];
  /** Each anchor's outgoing handle (Shape3D's `Tangents_2`). */
  tangents2: P3[];
}

/** The headline figures a file states about its own board, in centimetres (and decilitres). */
export interface Shape3dHeader {
  lengthCm: number;
  widthCm: number;
  thicknessCm: number;
  tailRockerCm: number;
  noseRockerCm: number;
  /** Shape3D's `Volume`, in decilitres; null in a Shape3D 8 file, which writes none. */
  volumeDl: number | null;
}

/** A readable file: its version, its header and its three curves. */
export interface Shape3dReadable {
  version: 8 | 9;
  protected: false;
  header: Shape3dHeader;
  outline: Bezier3d | null;
  bottom: Bezier3d | null;
  deck: Bezier3d | null;
}

/** A protected file: nothing in it is read (D-04). */
export interface Shape3dProtected {
  version: 8 | 9 | null;
  protected: true;
  header: null;
  outline: null;
  bottom: null;
  deck: null;
}

export type Shape3dScan = Shape3dReadable | Shape3dProtected;

/** The free-text tags removed before any reading (D-02, D-17). */
const TEXT_TAG_BLOCK = /<(Name|Author|License|Comment)>[\s\S]*?<\/\1>/g;

/** The curve tag names, first present wins, in the order each set is tried. */
const OUTLINE_TAGS = ["Otl", "Outline", "OutlineDef"] as const;
const BOTTOM_TAGS = ["StrBot", "Bottom", "curveDefSide0"] as const;
const DECK_TAGS = ["StrDeck", "Deck", "curveDefSide3"] as const;
const CURVE_TAGS = [...OUTLINE_TAGS, ...BOTTOM_TAGS, ...DECK_TAGS];

const POINT = /<Point3d>\s*<x>([^<]*)<\/x>\s*<y>([^<]*)<\/y>\s*<z>([^<]*)<\/z>/g;

/** The text between `<tag>` and its `</tag>`, from `from` on, or null. */
function block(text: string, tag: string, from = 0): string | null {
  const open = `<${tag}>`;
  const start = text.indexOf(open, from);
  if (start < 0) return null;
  const end = text.indexOf(`</${tag}>`, start);
  if (end < 0) return null;
  return text.slice(start + open.length, end);
}

/** The number held by `<tag>` in `text`, or null when the tag is absent. Throws on a non-number. */
function tagNumber(text: string, tag: string): number | null {
  const match = text.match(new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`));
  if (!match) return null;
  const value = Number(match[1]);
  if (match[1] === "" || !Number.isFinite(value)) {
    throw new Error(`Shape3D <${tag}> does not hold a number`);
  }
  return value;
}

function requiredNumber(text: string, tag: string): number {
  const value = tagNumber(text, tag);
  if (value === null) throw new Error(`Shape3D header has no <${tag}>`);
  return value;
}

/** Every point of one point list, its symmetry centre cut out first. */
function pointList(text: string): P3[] {
  const points: P3[] = [];
  for (const match of text.replace(/<Symmetry_center>[\s\S]*?<\/Symmetry_center>/g, "").matchAll(POINT)) {
    const point: P3 = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (!point.every(Number.isFinite)) throw new Error("Shape3D point is not three numbers");
    points.push(point);
  }
  return points;
}

/** The first curve of a tag set present in `board`, read and checked, or null when none is present. */
function curveOf(board: string, tags: readonly string[]): Bezier3d | null {
  for (const tag of tags) {
    const text = block(board, tag);
    if (text === null) continue;
    const degree = tagNumber(text, "Degree");
    if (degree !== 3) throw new Error(`Shape3D <${tag}> is degree ${degree}, not a cubic`);
    const list = (name: string) => {
      const inner = block(text, name);
      if (inner === null) throw new Error(`Shape3D <${tag}> has no <${name}>`);
      return pointList(inner);
    };
    const curve: Bezier3d = {
      points: list("Control_points"),
      tangents1: list("Tangents_1"),
      tangents2: list("Tangents_2"),
    };
    const count = curve.points.length;
    if (count < 2 || curve.tangents1.length !== count || curve.tangents2.length !== count) {
      throw new Error(`Shape3D <${tag}> has unequal or too few points`);
    }
    return curve;
  }
  return null;
}

/** The board block's header: everything before its first curve. */
function headerOf(board: string): string {
  let end = board.length;
  for (const tag of CURVE_TAGS) {
    const at = board.indexOf(`<${tag}>`);
    if (at >= 0 && at < end) end = at;
  }
  return board.slice(0, end);
}

function versionOf(header: string): 8 | 9 | null {
  const value = tagNumber(header, "Version");
  if (value === null) return null;
  const major = Math.floor(value);
  if (major !== 8 && major !== 9) throw new Error(`Shape3D version ${value} is not 8 or 9`);
  return major;
}

/**
 * Scans one Shape3D file's text (already decoded as latin-1). Throws on a file it cannot read
 * honestly — a curve that is not cubic, unequal point lists, a header number missing — so the
 * generator fails loudly rather than writing a wrong blank.
 */
export function scanShape3d(text: string): Shape3dScan {
  const clean = text.replace(TEXT_TAG_BLOCK, "");
  const infoEnd = clean.indexOf("</BoardInfo>");
  const boardStart = clean.indexOf("<Board>", infoEnd < 0 ? 0 : infoEnd);
  if (boardStart < 0) throw new Error("Shape3D file has no <Board>");
  const boardEnd = clean.indexOf("</Board>", boardStart);
  const board = clean.slice(boardStart + "<Board>".length, boardEnd < 0 ? clean.length : boardEnd);

  const header = headerOf(board);
  if (header.includes("<Protection>")) {
    return {
      version: versionOf(header),
      protected: true,
      header: null,
      outline: null,
      bottom: null,
      deck: null,
    };
  }
  const version = versionOf(header);
  if (version === null) throw new Error("Shape3D header has no <Version>");
  return {
    version,
    protected: false,
    header: {
      lengthCm: requiredNumber(header, "Length"),
      widthCm: requiredNumber(header, "Width"),
      thicknessCm: requiredNumber(header, "Thickness"),
      tailRockerCm: requiredNumber(header, "Tail_rocker"),
      noseRockerCm: requiredNumber(header, "Nose_rocker"),
      volumeDl: tagNumber(header, "Volume"),
    },
    outline: curveOf(board, OUTLINE_TAGS),
    bottom: curveOf(board, BOTTOM_TAGS),
    deck: curveOf(board, DECK_TAGS),
  };
}

/** A file whose name says it is an old version (D-04: skipped). */
export function isOldFileName(name: string): boolean {
  return baseName(name).includes("OLD");
}

/** A Shape3D design file, by its extension: `.s3dx` (Shape3D 9) or `.s3d` (Shape3D 8). */
export function isDesignFileName(name: string): boolean {
  return /\.s3dx?$/i.test(name);
}

function baseName(name: string): string {
  const slash = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  return name.slice(slash + 1);
}
