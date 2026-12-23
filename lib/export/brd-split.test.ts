import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as writer from "./brd";
import type { BrdCurve, BrdCurves, BrdKnotRole, BrdOptions, BrdRead, BrdReadKnot, BrdSection } from "./brd";
import * as notes from "./brd-notes";
import * as reader from "./brd-read-client";

/**
 * The board-file code is in three parts, and two of them never carry the third (Phase 26, D-03 groundwork).
 *
 * Until Phase 26 one file, `lib/export/brd.ts`, held the code that WRITES a `.brd`, the code that READS one back, and
 * the four small helpers behind the notes under the Export button. Once the server makes the file, the page must stop
 * carrying the writer, but it still reads a board file (the Board file preview, Open a board file…) and still writes
 * its notes (a swallow written square, channels left out). So the reader and the notes now live in two small files of
 * their own:
 *
 * - `lib/export/brd-read-client.ts`: reading a board file's text.
 * - `lib/export/brd-notes.ts`: the swallow, channels and stations notes.
 *
 * A source test in the house idiom (`lib/shop/shop-source.test.ts`): read the real files, strip comments, check one
 * structural property. Two properties:
 *
 * 1. Neither small file reaches the writer, however far its imports are followed.
 * 2. `lib/export/brd.ts` still hands out every name it handed out before the move, so none of the many files that
 *    import it (the tests under `lib/geometry/` among them) had to change.
 *
 * And a third, since plan 26-07: the two larger files the page keeps, `lib/export/brd-preview.ts` (what the Board file
 * preview draws) and `lib/export/brd-read.ts` (the forgiving reader behind Open a board file…), never reach the writer
 * either. Until then the preview's file held `brdFileWithPreview`, which calls the writer, so every page that drew a
 * preview, and the worker that opens a `.brd` from disk, carried the code that writes one. That function now lives in
 * `lib/export/brd-write-preview.ts`.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const WRITER = "lib/export/brd.ts";
const READER = "lib/export/brd-read-client.ts";
const NOTES = "lib/export/brd-notes.ts";
/** The Board file preview's drawing code, and the forgiving reader behind Open a board file… (plan 26-07). */
const PREVIEW = "lib/export/brd-preview.ts";
const ANY_READER = "lib/export/brd-read.ts";
/** The one file that writes a board file and previews it together: for the server and the tests only. */
const WRITE_AND_PREVIEW = "lib/export/brd-write-preview.ts";

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

const code = (relativePath: string) => stripComments(readFileSync(join(REPO_ROOT, relativePath), "utf8"));

/** Every module a file imports, re-exports from or imports on demand, as written. Type-only imports are followed too. */
function importsOf(source: string): string[] {
  const found: string[] = [];
  for (const m of source.matchAll(/(?:^|\n)\s*(?:import|export)(?:\s+type)?\s[^;]*?from\s+["']([^"']+)["']/g)) found.push(m[1]);
  for (const m of source.matchAll(/(?:^|\n)\s*import\s+["']([^"']+)["']/g)) found.push(m[1]);
  for (const m of source.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) found.push(m[1]);
  return found;
}

/**
 * The repository code file an import names (`@/…` or relative), or null for a package and for a data file (a `.json`
 * that is really there carries no code). A name that resolves to nothing is an error, so a mistyped path can never
 * pass as "reaches nothing".
 */
function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = specifier.slice(2);
  else if (specifier.startsWith(".")) base = normalize(join(dirname(from), specifier));
  else return null;
  for (const candidate of [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(join(REPO_ROOT, candidate))) return candidate.split("\\").join("/");
  }
  if (/\.json$/.test(base) && existsSync(join(REPO_ROOT, base))) return null;
  throw new Error(`${from} imports ${specifier}, which names no file`);
}

/** Every repository file reached from `start` by following imports to the end, `start` included. */
function reachedFrom(start: string): string[] {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const file = queue.pop()!;
    for (const specifier of importsOf(code(file))) {
      const target = resolveImport(file, specifier);
      if (target !== null && !seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }
  return [...seen].sort();
}

describe("the two small files never carry the writer", () => {
  it("the walk works: from the writer it reaches the scramble, the two small files and the geometry", () => {
    const reached = reachedFrom(WRITER);
    expect(reached).toEqual(expect.arrayContaining([WRITER, READER, NOTES, "lib/export/brd-scramble.ts", "lib/geometry/bezier-fit.ts"]));
  });

  it("the walk catches a file that does reach the writer", () => {
    // The server's own builder takes the notes file and the writer: the walk must find the writer behind it.
    expect(reachedFrom("lib/pro-files/brd-file.ts")).toContain(WRITER);
  });

  it.each([READER, NOTES])("%s reaches lib/export/brd.ts by no road", (file) => {
    const reached = reachedFrom(file);
    expect(reached).not.toContain(WRITER);
    // Nor any other file that writes one: the scramble and the Bézier fitter are the writer's tools.
    expect(reached.filter((path) => path.startsWith("lib/export/") && path !== file)).toEqual([]);
    expect(reached).not.toContain("lib/geometry/bezier-fit.ts");
  });

  it("the reader imports nothing at all; the notes import only the board's own maths", () => {
    expect(importsOf(code(READER))).toEqual([]);
    const notesImports = importsOf(code(NOTES)).map((specifier) => resolveImport(NOTES, specifier));
    expect(notesImports.length).toBeGreaterThan(0);
    expect(notesImports.every((path) => path !== null && path.startsWith("lib/geometry/"))).toBe(true);
  });

  it("the dependency points one way: the writer takes from the two small files, never the other way", () => {
    const writerImports = importsOf(code(WRITER)).map((specifier) => resolveImport(WRITER, specifier));
    expect(writerImports).toContain(READER);
    expect(writerImports).toContain(NOTES);
  });
});

describe("the preview and the forgiving reader never carry the writer (plan 26-07)", () => {
  it.each([PREVIEW, ANY_READER])("%s reaches lib/export/brd.ts by no road, type imports followed too", (file) => {
    const reached = reachedFrom(file);
    expect(reached).not.toContain(WRITER);
    expect(reached).not.toContain(WRITE_AND_PREVIEW);
    // Nor the Bézier fitter's fitting half through the writer: what they reach in lib/export is reading and drawing only.
    const others = reached.filter((path) => path.startsWith("lib/export/") && path !== file);
    for (const path of others) expect(importsOf(code(path)).map((specifier) => resolveImport(path, specifier)), path).not.toContain(WRITER);
  });

  it("the preview takes the reader's types from the reader's own file, and names the writer's file nowhere", () => {
    const previewImports = importsOf(code(PREVIEW)).map((specifier) => resolveImport(PREVIEW, specifier));
    expect(previewImports).toContain(READER);
    expect(previewImports).not.toContain(WRITER);
    expect(code(PREVIEW)).not.toMatch(/["']\.\/brd["']/);
    expect(code(ANY_READER)).not.toMatch(/["']\.\/brd["']/);
    expect(importsOf(code(ANY_READER)).map((specifier) => resolveImport(ANY_READER, specifier))).toContain(READER);
  });

  it("the preview still reads what the forgiving reader needs from it, and the reader what the preview needs", () => {
    // The forgiving reader samples curves with the preview's own sampler; neither needs the writer for it.
    expect(reachedFrom(ANY_READER)).toEqual(expect.arrayContaining([PREVIEW, READER, "lib/export/brd-scramble.ts"]));
  });

  it("the writer and the preview meet in one file only, and that file does reach the writer", () => {
    const reached = reachedFrom(WRITE_AND_PREVIEW);
    expect(reached).toEqual(expect.arrayContaining([WRITER, PREVIEW, READER, "lib/export/brd-scramble.ts"]));
    // The dependency points one way: neither the writer nor the preview takes anything back from it.
    expect(reachedFrom(WRITER)).not.toContain(WRITE_AND_PREVIEW);
    expect(reachedFrom(PREVIEW)).not.toContain(WRITE_AND_PREVIEW);
  });

  it("the preview's file no longer holds the function that writes", () => {
    expect(code(PREVIEW)).not.toMatch(/\bfunction\s+brdFileWithPreview\b/);
    expect(code(PREVIEW)).not.toMatch(/\bbrdFile\s*\(/);
    expect(code(WRITE_AND_PREVIEW)).toMatch(/\bexport\s+function\s+brdFileWithPreview\b/);
  });
});

/** Every value `lib/export/brd.ts` exported before the move (read from the file as it stood at commit 71d5442f). */
const WRITER_VALUES = [
  "BRD_ADDED_KNOTS_MAX",
  "BRD_BLEND_TARGET_MM",
  "BRD_KNOT_GAP_MM",
  "BRD_MACHINE_FIELDS",
  "BRD_SECTIONS_MAX",
  "BRD_SECTION_SPACING_IN",
  "BRD_SECTION_TARGET_MM",
  "BRD_SHOULDER_SLOT",
  "BRD_TIP_SECTION_IN",
  "BRD_TOLERANCE_MM",
  "BRD_WALL_LEAN_MM",
  "BRD_WALL_LEAN_PER_HEIGHT",
  "BRD_WALL_LEAN_ROOM",
  "BRD_WALL_SECTION_SPACING_IN",
  "brdBlendStray",
  "brdBottomStations",
  "brdCurves",
  "brdFile",
  "brdFileBottom",
  "brdFinHeaderFields",
  "brdLeavesChannelsOut",
  "brdOutlineCurve",
  "brdTailWrittenSquare",
  "brdText",
  "formatBrdNumber",
  "readBrdText",
] as const;

/** Every type it exported before the move. */
const WRITER_TYPES = ["BrdCurve", "BrdCurves", "BrdKnotRole", "BrdOptions", "BrdRead", "BrdReadKnot", "BrdSection"] as const;

describe("lib/export/brd.ts still hands out every name it did", () => {
  it("every value, and no fewer", () => {
    expect(Object.keys(writer).sort()).toEqual([...WRITER_VALUES].sort());
    for (const name of WRITER_VALUES) expect(writer[name], name).toBeDefined();
  });

  it("every type, by name in the file's own text", () => {
    const text = code(WRITER);
    for (const name of WRITER_TYPES) {
      const declared = new RegExp(`\\bexport\\s+(?:interface|type)\\s+${name}\\b`).test(text);
      const handedOn = [...text.matchAll(/\bexport\s+(type\s+)?\{([^}]*)\}\s*from\s*["'][^"']+["']/g)].some((m) =>
        m[2]
          .split(",")
          .map((part) => part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop())
          .includes(name),
      );
      expect(declared || handedOn, name).toBe(true);
    }
    // And the compiler agrees: these lines only type-check while brd.ts exports each type.
    const types: [BrdCurve?, BrdCurves?, BrdKnotRole?, BrdOptions?, BrdRead?, BrdReadKnot?, BrdSection?] = [];
    expect(types).toHaveLength(0);
  });

  it("the moved names are handed on, not written twice: each is the very function of its new file", () => {
    expect(writer.readBrdText).toBe(reader.readBrdText);
    expect(writer.brdBottomStations).toBe(notes.brdBottomStations);
    expect(writer.brdFileBottom).toBe(notes.brdFileBottom);
    expect(writer.brdLeavesChannelsOut).toBe(notes.brdLeavesChannelsOut);
    expect(writer.brdTailWrittenSquare).toBe(notes.brdTailWrittenSquare);
    expect(Object.keys(reader).sort()).toEqual(["readBrdText"]);
    expect(Object.keys(notes).sort()).toEqual(["brdBottomStations", "brdFileBottom", "brdLeavesChannelsOut", "brdTailWrittenSquare"]);
  });

  it("the writer's text no longer holds the moved code", () => {
    const text = code(WRITER);
    for (const name of ["readBrdText", "brdBottomStations", "brdFileBottom", "brdLeavesChannelsOut", "brdTailWrittenSquare"]) {
      expect(text, name).not.toMatch(new RegExp(`\\bfunction\\s+${name}\\b`));
    }
  });
});

describe("each small file says why it exists", () => {
  it.each([READER, NOTES])("%s: so the page can do its part without the code that writes a board file", (file) => {
    const header = readFileSync(join(REPO_ROOT, file), "utf8").split("*/")[0];
    expect(header).toMatch(/without carrying the code that writes one/);
  });
});
