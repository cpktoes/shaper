import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { lockOf } from "../entitlements/lock";

/**
 * The Pro files' rules, pinned on the source (Phase 20, R3, R4; Phase 26, SRV-01). Source-contract tests in the idiom of
 * `components/brand/brand-source.test.ts` and `lib/entitlements/server-trust.test.ts`: read the real files, strip
 * comments (so a doc line can never trip an assertion), and check a structural property.
 *
 * - SRV-01 (Phase 26, D-01 to D-03): the free app no longer carries the code that builds a Pro file. Since Phase 26 the
 *   server makes the STEP file, the 3D .dxf, the .brd and the One Long Sheet, and no file a browser loads may reach the
 *   code that writes one: not by a plain import, not through other files, not by a lazy `import()`, and not through a
 *   background worker started by its address. The first describe WALKS the browser's whole import graph, from every file
 *   marked for the browser and every worker, to the end, and fails on any path to a builder, printing the path. (Until
 *   Phase 26 the rule was narrower, D-15 of Phase 20: a premium page could reach the builders through `import()` or its
 *   worker. That road is closed now, so the walk follows both.)
 * - The other half of the same rule: the free prints, the app's own board file and opening a `.brd` STAY in the browser,
 *   and the walk must reach each of them by name. That proves the walk really follows imports, and it means a later
 *   change cannot forbid a free print by accident.
 * - D-17: every number in the CAD files is the surface's own millimetre — the writers carry no inch factor and call
 *   none of the app's inch converters or display formatters. The forbidden words are named only here.
 *
 * The two lists a later phase edits are `SERVER_ONLY_BUILDERS` and `STAYS_IN_THE_BROWSER`, just below.
 */

/**
 * The modules no file a browser loads may reach (repository paths, no extension). The writers of the four Pro files and
 * everything they are made of: the STEP writer; the 3D .dxf's writer and the wireframe and number formatting behind it
 * (`dxf` takes its line ends and its number format from `xyz`, `cad-files` its layers from `cnc-files`, which also holds
 * the old DXF, STL and text set and its zip); the board-file writer and the one function that writes a file and previews
 * it together; and the long sheet's builder. Every file under `lib/pro-files/` is server-only too, except the few words
 * the page and the server share (`SERVER_ONLY_FOLDERS`).
 */
const SERVER_ONLY_BUILDERS = [
  "lib/export/step",
  "lib/export/dxf",
  "lib/export/cad-files",
  "lib/export/cnc-files",
  "lib/export/stl",
  "lib/export/xyz",
  "lib/export/zip",
  "lib/export/brd",
  "lib/export/brd-write-preview",
  "components/template/build-long-sheet-pdf",
] as const;

/** Whole folders that are server-only, and the modules inside each that the browser may load. */
const SERVER_ONLY_FOLDERS = [{ folder: "lib/pro-files/", except: ["lib/pro-files/protocol"] }] as const;

/**
 * The modules the walk MUST still reach: what stays free and in the browser. The Full Sized Template's, the Overview
 * Sheet's and the Paper Saver's builders, the imported board's Overview, the order form's PDF, the app's own board file
 * (Save board as file…), reading a `.brd` (the Board file preview and Open a board file…), the notes under Export .brd
 * File, the chain from a board to its surface (the Community Board Shop's wire drawing), and the few words the page and
 * the server share about a Pro file.
 */
const STAYS_IN_THE_BROWSER = [
  "components/template/build-template-pdf",
  "components/template/build-overview-pdf",
  "components/template/build-strip-pdf",
  "components/template/build-brd-overview-pdf",
  "components/print-sheets/sheet-pdf",
  "lib/models/board-file",
  "lib/export/brd-read",
  "lib/export/brd-read-client",
  "lib/export/brd-notes",
  "lib/export/brd-preview",
  "lib/export/design-surface",
  "lib/pro-files/protocol",
] as const;

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Strips block comments and `//` comments that start a line or follow a space (so a web address survives). */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8");
}

/** Every static `import … from` / `export … from` / bare `import "…"` in a file: its module and whether it is type-only. */
function staticImportsOf(source: string): { module: string; typeOnly: boolean }[] {
  const stripped = stripComments(source);
  const fromImports = [...stripped.matchAll(/^\s*(import|export)\s+(type\s+)?[^;]*?\bfrom\s+["']([^"']+)["']/gm)].map((m) => ({
    module: m[3],
    typeOnly: m[2] !== undefined,
  }));
  const bare = [...stripped.matchAll(/^\s*import\s+["']([^"']+)["']/gm)].map((m) => ({ module: m[1], typeOnly: false }));
  return [...fromImports, ...bare];
}

// ---------------------------------------------------------------------------------------------------------------------
// The walk: every file a browser can come to load, found by following imports from the files marked for it.
// ---------------------------------------------------------------------------------------------------------------------

const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** Where a regular expression literal that starts at `at` ends, or `at` itself when the slash there is a division. */
function regexEnd(source: string, at: number): number {
  let before = at - 1;
  while (before >= 0 && /\s/.test(source[before])) before--;
  const afterOperator = before < 0 || "(,=:[!&|?{};+-*%~^".includes(source[before]);
  const afterWord = /\b(?:return|typeof|case|void|else)$/.test(source.slice(Math.max(0, before - 9), before + 1));
  if (!afterOperator && !afterWord) return at;
  let inClass = false;
  for (let i = at + 1; i < source.length; i++) {
    const c = source[i];
    if (c === "\n") return at;
    if (c === "\\") i++;
    else if (c === "[") inClass = true;
    else if (c === "]") inClass = false;
    else if (c === "/" && !inClass) {
      let end = i + 1;
      while (end < source.length && /[a-z]/.test(source[end])) end++;
      return end;
    }
  }
  return at;
}

/**
 * The source with every comment blanked out, in place, so every character keeps its position. With `blankStrings` the
 * insides of strings, template literals and regular expressions are blanked too (their quotes and `${ }` stay), which
 * leaves only code: an `import(` written inside a string can then never be mistaken for one in the code. The same reader
 * as `lib/entitlements/server-trust.test.ts` (the house copies these helpers and does not share them between test files).
 */
function strip(source: string, blankStrings: boolean): string {
  const n = source.length;
  const plainRun = /[^"'`/{}]+/y;
  /** One entry per `${` still open inside a template literal: how many `{` are open inside it. */
  const holes: number[] = [];
  let inTemplate = false;
  let out = "";
  let i = 0;
  while (i < n) {
    if (inTemplate) {
      const start = i;
      let closedBy = "";
      while (i < n) {
        if (source[i] === "\\") i += 2;
        else if (source[i] === "`") {
          i++;
          inTemplate = false;
          closedBy = "`";
          break;
        } else if (source[i] === "$" && source[i + 1] === "{") {
          i += 2;
          holes.push(0);
          inTemplate = false;
          closedBy = "${";
          break;
        } else i++;
      }
      i = Math.min(i, n);
      const text = source.slice(start, i);
      out += blankStrings ? blank(text.slice(0, text.length - closedBy.length)) + closedBy : text;
      continue;
    }
    const c = source[i];
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      out += " ".repeat(stop - i);
      i = stop;
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      out += blank(source.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'") {
      const start = i;
      i++;
      while (i < n && source[i] !== c && source[i] !== "\n") i += source[i] === "\\" ? 2 : 1;
      const closed = source[i] === c;
      if (closed) i++;
      i = Math.min(i, n);
      const text = source.slice(start, i);
      out += blankStrings ? c + blank(text.slice(1, closed ? -1 : undefined)) + (closed ? c : "") : text;
    } else if (c === "`") {
      out += c;
      i++;
      inTemplate = true;
    } else if (c === "{") {
      if (holes.length > 0) holes[holes.length - 1]++;
      out += c;
      i++;
    } else if (c === "}") {
      if (holes.length > 0) {
        if (holes[holes.length - 1] === 0) {
          holes.pop();
          inTemplate = true;
        } else holes[holes.length - 1]--;
      }
      out += c;
      i++;
    } else if (c === "/") {
      const end = regexEnd(source, i);
      if (end > i) {
        const text = source.slice(i, end);
        const lastSlash = text.lastIndexOf("/");
        out += blankStrings ? "/" + blank(text.slice(1, lastSlash)) + text.slice(lastSlash) : text;
        i = end;
      } else {
        out += c;
        i++;
      }
    } else {
      plainRun.lastIndex = i;
      const run = plainRun.exec(source);
      const text = run ? run[0] : c;
      out += text;
      i += text.length;
    }
  }
  return out;
}

/** How one file comes to load another. */
type Road = "import" | "export from" | "import()" | "require()" | "new URL(…, import.meta.url)";

interface Edge {
  /** The module as written: `@/lib/x`, `./x`, a package's name. */
  specifier: string;
  road: Road;
}

/** A name, a namespace or a `{ … }` list: what stands between `import` and `from`. */
const CLAUSE_PART = String.raw`(?:[\w$]+|\*\s*as\s+[\w$]+|\{[^}]*\})`;
const IMPORT_FROM = new RegExp(
  String.raw`(?:^|[\n;])\s*import\s+(type\s+)?(${CLAUSE_PART}(?:\s*,\s*${CLAUSE_PART})?)\s*from\s*(["'\`])([^"'\`\n]+)\3`,
  "g",
);
const EXPORT_FROM = /(?:^|[\n;])\s*export\s+(type\s+)?(\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*(["'`])([^"'`\n]+)\3/g;
const BARE_IMPORT = /(?:^|[\n;])\s*import\s*(["'`])([^"'`\n]+)\1/g;
/** Anything that looks like an import or re-export statement, read loosely: the strict readers above must account for every one. */
const ANY_FROM = /(?:^|[\n;])\s*(?:import|export)\b[^;'"`]*?\bfrom\s*["'`][^"'`\n]+["'`]/g;

/** True when a `{ … }` list brings in only types: every named piece is marked `type`, and there is at least one. */
function namesOnlyTypes(clause: string): boolean {
  const list = /^\{([^}]*)\}$/.exec(clause.trim());
  if (!list) return false;
  const pieces = list[1].split(",").map((piece) => piece.trim()).filter((piece) => piece !== "");
  return pieces.length > 0 && pieces.every((piece) => /^type\s/.test(piece));
}

/** Where the call that opens at `open` (the index of its `(`) closes, in code with strings blanked; -1 when it never does. */
function callEnd(code: string, open: number): number {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === "(") depth++;
    else if (code[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/**
 * Every road out of one file, and anything in it this walk cannot read. An import that brings in only types is erased
 * from the page before it is built, so it is no road (the whole statement marked `type`, or every named piece marked so).
 * Whatever cannot be read (a lazy import of a computed name, a worker started from an address worked out at run time, an
 * import statement the strict readers do not recognise) is reported and fails the suite: a road this walk cannot follow
 * must never pass as no road at all.
 */
function roadsOf(source: string): { edges: Edge[]; unreadable: string[] } {
  const text = strip(source, false);
  const code = strip(source, true);
  const edges: Edge[] = [];
  const unreadable: string[] = [];

  let statements = 0;
  for (const m of text.matchAll(IMPORT_FROM)) {
    statements++;
    if (m[1] === undefined && !namesOnlyTypes(m[2])) edges.push({ specifier: m[4], road: "import" });
  }
  for (const m of text.matchAll(EXPORT_FROM)) {
    statements++;
    if (m[1] === undefined && !namesOnlyTypes(m[2])) edges.push({ specifier: m[4], road: "export from" });
  }
  for (const m of text.matchAll(BARE_IMPORT)) edges.push({ specifier: m[2], road: "import" });
  const loose = [...text.matchAll(ANY_FROM)].length;
  if (loose !== statements) unreadable.push(`${loose - statements} import or export statement(s) the walk cannot read`);

  // The three calls are found in code with strings blanked (so one written inside a string is not a call), and their
  // literal argument is then read at the same place in the text with strings kept: blanking keeps every position.
  const literalAt = (pattern: RegExp, at: number) => {
    pattern.lastIndex = at;
    return pattern.exec(text);
  };
  for (const m of code.matchAll(/\bimport\s*\(/g)) {
    const literal = literalAt(/import\s*\(\s*(["'`])([^"'`\n$]+)\1\s*[,)]/y, m.index);
    if (literal) edges.push({ specifier: literal[2], road: "import()" });
    else unreadable.push("an import() of a name worked out at run time");
  }
  for (const m of code.matchAll(/\brequire\s*\(/g)) {
    const literal = literalAt(/require\s*\(\s*(["'`])([^"'`\n$]+)\1\s*\)/y, m.index);
    if (literal) edges.push({ specifier: literal[2], road: "require()" });
    else unreadable.push("a require() of a name worked out at run time");
  }
  for (const m of code.matchAll(/\bnew\s+URL\s*\(/g)) {
    const literal = literalAt(/new\s+URL\s*\(\s*(["'`])([^"'`\n$]+)\1\s*,\s*import\.meta\.url\s*\)/y, m.index);
    if (literal) {
      edges.push({ specifier: literal[2], road: "new URL(…, import.meta.url)" });
      continue;
    }
    // An address that does not start from this file (`new URL(request.url)`) is a web address, not a road to a file.
    const open = m.index + m[0].length - 1;
    const close = callEnd(code, open);
    if (close === -1 || /\bimport\s*\.\s*meta\b/.test(code.slice(open, close))) {
      unreadable.push("a new URL(…, import.meta.url) whose file is worked out at run time");
    }
  }
  // A worker is started from a file's address: the address must be written out where the worker is made.
  for (const m of code.matchAll(/\bnew\s+(?:Shared)?Worker\s*\(/g)) {
    const made = /\s*new\s+URL\s*\(/y;
    made.lastIndex = m.index + m[0].length;
    if (!made.test(code)) unreadable.push("a worker started from an address not written out beside it");
  }
  return { edges, unreadable };
}

/** A set of source files to walk: the real repository, or a few invented files in a test. */
interface Tree {
  /** Repository path to source, for every code file that may be walked. */
  code: ReadonlyMap<string, string>;
  /** True when a path that is not in `code` is still really there (a data file, a picture, a test, a fixture, a folder). */
  exists: (path: string) => boolean;
}

const CODE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;
const NEVER_FOLLOWED = (path: string) => TEST_FILE.test(path) || path.split("/").includes("__fixtures__");

/**
 * The repository file an import names, or null when it leads to no code this walk follows: a package, a data file or a
 * picture, and a test file or a fixture (never roots and never followed). A name that resolves to nothing, or to a code
 * file outside the walked folders, is an error: a mistyped path or an unwalked folder can never pass as "reaches nothing".
 */
function resolveRoad(tree: Tree, from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = specifier.slice(2);
  else if (specifier.startsWith(".")) {
    const parts = from.split("/").slice(0, -1);
    for (const part of specifier.split("/")) {
      if (part === "..") parts.pop();
      else if (part !== "." && part !== "") parts.push(part);
    }
    base = parts.join("/");
  } else return null;
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`];
  for (const candidate of candidates) {
    if (!CODE_FILE.test(candidate)) continue;
    if (NEVER_FOLLOWED(candidate)) {
      if (tree.exists(candidate)) return null;
      continue;
    }
    if (tree.code.has(candidate)) return candidate;
    if (tree.exists(candidate)) throw new Error(`${from} reaches ${candidate}, a code file outside the walked folders`);
  }
  if (tree.exists(base)) return null;
  throw new Error(`${from} imports ${specifier}, which names no file`);
}

/** True when a file's first statement is this directive. */
function startsWithDirective(source: string, directive: "use client" | "use server"): boolean {
  return new RegExp(`^\\s*["']${directive}["']`).test(strip(source, false));
}

const isWorker = (path: string) => /\.worker\.tsx?$/.test(path);

interface Walked {
  /** Where the walk starts: every file marked for the browser, and every worker. */
  roots: string[];
  workers: string[];
  /** Every file reached, with the file it was first reached from and by which road (null for a root). */
  reached: Map<string, { from: string; road: Road } | null>;
  /** Everything the walk could not read, as `file: what`. */
  unreadable: string[];
}

/**
 * Follows every road from the roots to the end. The roots are every file whose first statement is the browser directive
 * and every worker; `startFrom` replaces them (the tests use it to show the walk does find the builders from the server).
 *
 * One kind of file is reached but not walked through: a file of Server Actions (its first statement is `"use server"`).
 * A page that imports one receives only the actions' addresses to call; the framework keeps the file's own code, and
 * everything that file imports, on the server.
 */
function walk(tree: Tree, startFrom?: readonly string[]): Walked {
  const paths = [...tree.code.keys()].sort();
  const workers = paths.filter(isWorker);
  const roots = startFrom ? [...startFrom] : paths.filter((path) => isWorker(path) || startsWithDirective(tree.code.get(path)!, "use client"));
  const reached: Walked["reached"] = new Map(roots.map((root) => [root, null]));
  const unreadable: string[] = [];
  const queue = [...roots];
  for (let at = 0; at < queue.length; at++) {
    const file = queue[at];
    const source = tree.code.get(file);
    if (source === undefined) throw new Error(`${file} is not a walked file`);
    if (reached.get(file) !== null && startsWithDirective(source, "use server")) continue;
    const { edges, unreadable: unread } = roadsOf(source);
    for (const what of unread) unreadable.push(`${file}: ${what}`);
    for (const edge of edges) {
      const target = resolveRoad(tree, file, edge.specifier);
      if (target !== null && !reached.has(target)) {
        reached.set(target, { from: file, road: edge.road });
        queue.push(target);
      }
    }
  }
  return { roots, workers, reached, unreadable };
}

const moduleOf = (path: string) => path.replace(CODE_FILE, "");

/** True for a file no browser may load: a named builder, or anything in a server-only folder that is not excepted. */
function isServerOnlyBuilder(path: string): boolean {
  const name = moduleOf(path);
  if ((SERVER_ONLY_BUILDERS as readonly string[]).includes(name)) return true;
  return SERVER_ONLY_FOLDERS.some(({ folder, except }) => path.startsWith(folder) && !(except as readonly string[]).includes(name));
}

/** The road the walk took to a file, from its root, one file to a line: what a failure prints. */
function roadTo(walked: Walked, path: string): string {
  const steps = [path];
  for (let step = walked.reached.get(path); step; step = walked.reached.get(step.from)) steps.unshift(`${step.from}  —${step.road}→`);
  return steps.join("\n    ");
}

/** Every server-only builder the walk reached, each with the road that leads to it. Empty is the rule. */
function builderRoads(walked: Walked): string[] {
  return [...walked.reached.keys()].filter(isServerOnlyBuilder).sort().map((path) => roadTo(walked, path));
}

const WALKED_FOLDERS = ["app", "components", "lib"];
const SKIPPED_FOLDERS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);

/** The real repository: every source file under `app/`, `components/` and `lib/`, test files and fixtures left out. */
function repositoryTree(): Tree {
  const code = new Map<string, string>();
  const visit = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (!SKIPPED_FOLDERS.has(name)) visit(full);
      } else if (CODE_FILE.test(name) && !TEST_FILE.test(name) && !name.endsWith(".d.ts")) {
        code.set(relative(REPO_ROOT, full).split("\\").join("/"), readFileSync(full, "utf8"));
      }
    }
  };
  for (const folder of WALKED_FOLDERS) visit(join(REPO_ROOT, folder));
  return { code, exists: (path) => existsSync(join(REPO_ROOT, path)) };
}

/** A few invented files, as a tree: nothing exists but what is written. */
function inventedTree(files: Record<string, string>): Tree {
  return { code: new Map(Object.entries(files)), exists: () => false };
}

// Read and walked once while the file loads, not inside a test, so a busy machine cannot time one test out.
const REPOSITORY = repositoryTree();
const BROWSER = walk(REPOSITORY);

describe("no file a browser loads can reach the code that builds a Pro file (SRV-01)", () => {
  it("the walk starts from every file marked for the browser and every worker: more than fifty, and at least one worker", () => {
    expect(BROWSER.roots.length).toBeGreaterThan(50);
    expect(BROWSER.workers.length).toBeGreaterThanOrEqual(1);
    for (const worker of BROWSER.workers) expect(BROWSER.roots, worker).toContain(worker);
    // Far more files are reached than started from: the walk goes on past its roots.
    expect(BROWSER.reached.size).toBeGreaterThan(BROWSER.roots.length + 50);
  });

  it("the walk reads every road it meets: no computed import, no worker from an unwritten address", () => {
    expect(BROWSER.unreadable).toEqual([]);
  });

  it("no browser file and no worker reaches a server-only builder, by any road", () => {
    // A failure prints the road: the root, every file between, and the builder, with how each loads the next.
    expect(builderRoads(BROWSER)).toEqual([]);
  });

  it("every name in SERVER_ONLY_BUILDERS is a real file, and lib/pro-files/ holds builders beside the one excepted file", () => {
    for (const name of SERVER_ONLY_BUILDERS) expect(REPOSITORY.code.has(`${name}.ts`), name).toBe(true);
    for (const { folder, except } of SERVER_ONLY_FOLDERS) {
      const inFolder = [...REPOSITORY.code.keys()].filter((path) => path.startsWith(folder));
      expect(inFolder.filter(isServerOnlyBuilder).length, folder).toBeGreaterThan(3);
      for (const name of except) expect(REPOSITORY.code.has(`${name}.ts`), name).toBe(true);
    }
  });

  it("the very same walk, started from the server's route, does reach the builders: the rule above is able to see them", () => {
    const server = walk(REPOSITORY, ["app/api/pro-files/route.ts"]);
    const reached = [...server.reached.keys()].map(moduleOf);
    // Every named builder but one: the route writes a board file with the writer itself and needs no preview of it.
    const routeNeeds = SERVER_ONLY_BUILDERS.filter((name) => name !== "lib/export/brd-write-preview");
    expect(reached).toEqual(expect.arrayContaining([...routeNeeds]));
    expect(reached).toEqual(expect.arrayContaining(["lib/pro-files/serve", "lib/pro-files/cad-files", "lib/pro-files/brd-file", "lib/pro-files/long-sheet"]));
    // And the one the route does not need has the writer behind it.
    const together = walk(REPOSITORY, ["lib/export/brd-write-preview.ts"]);
    expect([...together.reached.keys()]).toContain("lib/export/brd.ts");
  });
});

describe("the free prints, the app's own board file and opening a .brd stay in the browser", () => {
  it.each(STAYS_IN_THE_BROWSER)("the walk reaches %s", (name) => {
    const path = [`${name}.ts`, `${name}.tsx`].find((candidate) => REPOSITORY.code.has(candidate));
    expect(path, `${name} names no file`).toBeDefined();
    expect(BROWSER.reached.has(path!), `${name} is no longer loaded by any browser file`).toBe(true);
  });

  it("no module is on both lists", () => {
    for (const name of STAYS_IN_THE_BROWSER) expect(isServerOnlyBuilder(`${name}.ts`), name).toBe(false);
  });

  it("opening a .brd from disk still runs in its background worker, which reads the file and never writes one", () => {
    const worker = "components/setup/brd-look.worker.ts";
    expect(BROWSER.workers).toContain(worker);
    const fromWorker = walk(REPOSITORY, [worker]);
    expect([...fromWorker.reached.keys()]).toEqual(expect.arrayContaining(["lib/export/brd-look.ts", "lib/export/brd-read.ts"]));
    expect(builderRoads(fromWorker)).toEqual([]);
  });
});

describe("the walk sees every kind of road (invented files)", () => {
  const CLIENT = `"use client";\n`;
  const STEP = `export function writeStep() { return "ISO-10303-21;"; }\nexport type StepFile = { text: string };\n`;

  it("a browser file that imports a builder by name is reported, with the road", () => {
    const walked = walk(
      inventedTree({
        "components/3d/screen.tsx": `${CLIENT}import { writeStep } from "@/lib/export/step";\nexport const made = writeStep();\n`,
        "lib/export/step.ts": STEP,
      }),
    );
    expect(builderRoads(walked)).toEqual(["components/3d/screen.tsx  —import→\n    lib/export/step.ts"]);
  });

  it("one that reaches a builder through two other files is reported, every file on the road named", () => {
    const walked = walk(
      inventedTree({
        "app/design/3d/page-client.tsx": `${CLIENT}import { save } from "../../../components/3d/save";\nexport default save;\n`,
        "components/3d/save.ts": `export { made as save } from "./made";\n`,
        "components/3d/made.ts": `import * as cad from "@/lib/export/cad-files";\nexport const made = cad;\n`,
        "lib/export/cad-files.ts": `export const cadStep = 1;\n`,
      }),
    );
    expect(builderRoads(walked)).toEqual([
      "app/design/3d/page-client.tsx  —import→\n    components/3d/save.ts  —export from→\n    components/3d/made.ts  —import→\n    lib/export/cad-files.ts",
    ]);
  });

  it("one that reaches it by a lazy import() is reported", () => {
    const walked = walk(
      inventedTree({
        "components/template/dialog.tsx": `${CLIENT}export async function sheet() {\n  const { build } = await import(\n    "./build-long-sheet-pdf"\n  );\n  return build();\n}\n`,
        "components/template/build-long-sheet-pdf.ts": `export const build = () => 1;\n`,
      }),
    );
    expect(builderRoads(walked)).toEqual(["components/template/dialog.tsx  —import()→\n    components/template/build-long-sheet-pdf.ts"]);
  });

  it("one that starts a worker by its address, where the worker imports a builder, is reported", () => {
    const files = {
      "components/3d/use-files.ts": `${CLIENT}export const start = () => new Worker(new URL("./files.worker.ts", import.meta.url), { type: "module" });\n`,
      "components/3d/files.worker.ts": `import { writeDxf } from "@/lib/export/dxf";\nself.onmessage = () => self.postMessage(writeDxf());\n`,
      "lib/export/dxf.ts": `export const writeDxf = () => "0\\nSECTION";\n`,
    };
    const walked = walk(inventedTree(files));
    // The worker is a root in its own right, so the builder is found even if nothing starts it.
    expect(walked.workers).toEqual(["components/3d/files.worker.ts"]);
    expect(builderRoads(walked)).toEqual(["components/3d/files.worker.ts  —import→\n    lib/export/dxf.ts"]);
    // And the address is a road too: started from the page alone, the walk goes through the worker to the builder.
    expect(builderRoads(walk(inventedTree(files), ["components/3d/use-files.ts"]))).toEqual([
      "components/3d/use-files.ts  —new URL(…, import.meta.url)→\n    components/3d/files.worker.ts  —import→\n    lib/export/dxf.ts",
    ]);
  });

  it("one that imports only a type from a builder passes: all three ways of marking it", () => {
    const walked = walk(
      inventedTree({
        "components/3d/screen.tsx":
          `${CLIENT}import type { StepFile } from "@/lib/export/step";\n` +
          `import { type BrdOptions, type BrdCurve } from "@/lib/export/brd";\n` +
          `export type { ProFile } from "@/lib/pro-files/serve";\n` +
          `export const held: StepFile | BrdOptions | BrdCurve | null = null;\n`,
        "lib/export/step.ts": STEP,
        "lib/export/brd.ts": `export type BrdOptions = object;\nexport type BrdCurve = object;\nexport const brdFile = 1;\n`,
        "lib/pro-files/serve.ts": `export type ProFile = object;\n`,
      }),
    );
    expect(builderRoads(walked)).toEqual([]);
    expect([...walked.reached.keys()]).toEqual(["components/3d/screen.tsx"]);
  });

  it("but one real name beside the types is a real import, and so is a default or a whole-module import", () => {
    const reaches = (line: string) =>
      builderRoads(walk(inventedTree({ "components/x.tsx": `${CLIENT}${line}\n`, "lib/export/brd.ts": `export const brdFile = 1;\nexport default 1;\n` }))).length;
    expect(reaches(`import { type BrdOptions, brdFile } from "@/lib/export/brd";`)).toBe(1);
    expect(reaches(`import brd, { type BrdOptions } from "@/lib/export/brd";`)).toBe(1);
    expect(reaches(`import * as brd from "@/lib/export/brd";`)).toBe(1);
    expect(reaches(`import "@/lib/export/brd";`)).toBe(1);
    expect(reaches(`export * from "@/lib/export/brd";`)).toBe(1);
    expect(reaches(`import {} from "@/lib/export/brd";`)).toBe(1);
    expect(reaches(`const brd = require("@/lib/export/brd");`)).toBe(1);
    expect(reaches(`export const lazy = () => import("../lib/export/brd");`)).toBe(1);
    // A doc line or a string that only mentions the writer is no import.
    expect(reaches(`// import { brdFile } from "@/lib/export/brd";\nexport const words = 'import("@/lib/export/brd")';`)).toBe(0);
  });

  it("everything under lib/pro-files/ is a builder except the shared words", () => {
    const walked = walk(
      inventedTree({
        "components/pro-files/delivery.ts": `${CLIENT}import { PRO_FILE_ROUTE } from "@/lib/pro-files/protocol";\nimport { checkCap } from "@/lib/pro-files/cap";\nexport const x = [PRO_FILE_ROUTE, checkCap];\n`,
        "lib/pro-files/protocol.ts": `export const PRO_FILE_ROUTE = "/api/pro-files";\n`,
        "lib/pro-files/cap.ts": `export const checkCap = 1;\n`,
      }),
    );
    expect(builderRoads(walked)).toEqual(["components/pro-files/delivery.ts  —import→\n    lib/pro-files/cap.ts"]);
  });

  it("a file of Server Actions is reached but not walked through: the page gets its address, not its code", () => {
    const files = {
      "components/shop/rate.tsx": `${CLIENT}import { rate } from "@/app/shop/actions";\nexport const press = rate;\n`,
      "app/shop/actions.ts": `"use server";\nimport { stepFile } from "@/lib/pro-files/cad-files";\nexport async function rate() { return stepFile; }\n`,
      "lib/pro-files/cad-files.ts": `export const stepFile = 1;\n`,
    };
    const walked = walk(inventedTree(files));
    expect([...walked.reached.keys()]).toEqual(["components/shop/rate.tsx", "app/shop/actions.ts"]);
    expect(builderRoads(walked)).toEqual([]);
    // A builder that was itself marked as Server Actions would still be reported: it is reached, only not walked through.
    const marked = walk(inventedTree({ "components/x.tsx": `${CLIENT}import { a } from "@/lib/pro-files/serve";\nexport const b = a;\n`, "lib/pro-files/serve.ts": `"use server";\nexport async function a() {}\n` }));
    expect(builderRoads(marked)).toHaveLength(1);
  });

  it("a road the walk cannot read is reported, never passed over", () => {
    const unreadableIn = (line: string) => walk(inventedTree({ "components/x.tsx": `${CLIENT}${line}\n` })).unreadable;
    expect(unreadableIn(`export const load = (name: string) => import(name);`)).toEqual(["components/x.tsx: an import() of a name worked out at run time"]);
    expect(unreadableIn("export const load = (name: string) => import(`@/lib/export/${name}`);")).toHaveLength(1);
    expect(unreadableIn(`export const start = (name: string) => new Worker(new URL(name, import.meta.url));`)).toEqual([
      "components/x.tsx: a new URL(…, import.meta.url) whose file is worked out at run time",
    ]);
    expect(unreadableIn(`export const start = (address: URL) => new Worker(address);`)).toEqual([
      "components/x.tsx: a worker started from an address not written out beside it",
    ]);
    expect(unreadableIn(`export const load = (name: string) => require(name);`)).toHaveLength(1);
    // A web address is not a road to a file.
    expect(unreadableIn(`export const origin = (request: Request) => new URL(request.url).origin;`)).toEqual([]);
  });

  it("an import that names no file is an error, not an empty road", () => {
    expect(() => walk(inventedTree({ "components/x.tsx": `${CLIENT}import { a } from "@/lib/export/stepp";\n` }))).toThrow(/names no file/);
  });

  it("a file not marked for the browser is no root, and a test file or a fixture is never followed", () => {
    const tree: Tree = {
      code: new Map([
        ["app/api/pro-files/route.ts", `import { writeStep } from "@/lib/export/step";\nexport const POST = writeStep;\n`],
        ["components/x.tsx", `${CLIENT}import { boards } from "@/lib/geometry/__fixtures__/boards";\nexport const b = boards;\n`],
        ["lib/export/step.ts", STEP],
      ]),
      exists: (path) => path === "lib/geometry/__fixtures__/boards.ts",
    };
    const walked = walk(tree);
    expect(walked.roots).toEqual(["components/x.tsx"]);
    expect([...walked.reached.keys()]).toEqual(["components/x.tsx"]);
  });
});

describe("the CAD writers carry no conversion (D-17)", () => {
  /** The inch factor as a number, and the inch converters and display formatters of `units.ts` and `measure-display.ts`. */
  const FORBIDDEN = [/\b25\.4\b/, /\binchesToMm\b/, /\bmmToInches\b/, /\bformatMark\b/, /\bformatDim\b/];
  it.each([["lib/export/step.ts"], ["lib/export/cad-files.ts"], ["lib/export/dxf.ts"]])("%s", (file) => {
    const code = stripComments(read(file));
    for (const word of FORBIDDEN) expect(code, `${file} ${word}`).not.toMatch(word);
  });

  it("the STEP writer has exactly one import, and it is the board surface", () => {
    const imports = staticImportsOf(read("lib/export/step.ts"));
    expect(imports.map((i) => i.module)).toEqual(["../geometry/board-surface"]);
  });
});

describe("a premium surface re-checks the server's answer where it saves (Phase 20 code review, WR-03)", () => {
  const dialog = stripComments(read("components/template/export-preview-dialog.tsx"));

  it("the long sheet counts as picked only while proFiles is true", () => {
    expect(dialog).toMatch(/const longSheetPicked\s*=\s*artifact === "long-sheet"\s*&&\s*proFiles;/);
  });

  it("Download PDF returns before it asks for anything whenever proFiles is false", () => {
    const start = dialog.indexOf("function handleDownloadLongSheet()");
    expect(start).toBeGreaterThan(-1);
    const body = dialog.slice(start);
    const guard = body.indexOf("if (!proFiles) return;");
    expect(guard).toBeGreaterThan(-1);
    // Since Phase 26 the sheet is made on the server: the guard comes before the server is asked for it.
    const asked = body.indexOf("startProFile(");
    expect(asked).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(asked);
  });

  it("Save PDF (the two-tap way's second tap) returns before it saves whenever proFiles is false", () => {
    const start = dialog.indexOf("function handleSaveLongSheet()");
    expect(start).toBeGreaterThan(-1);
    const body = dialog.slice(start, dialog.indexOf("\n  }\n", start));
    const guard = body.indexOf("if (!proFiles) return;");
    const saved = body.indexOf(".save()");
    expect(guard).toBeGreaterThan(-1);
    expect(saved).toBeGreaterThan(guard);
  });

  it("a picked long sheet goes back to the Full Sized Template when proFiles turns false", () => {
    expect(dialog).toMatch(/if \(!proFiles && artifact === "long-sheet"\) \{\s*setArtifact\("full"\);/);
  });

  it("and the tap's wait is stopped and a held sheet dropped, so nothing saves (Phase 26)", () => {
    expect(dialog).toMatch(/if \(!proFiles && longSheet\.phase !== "idle"\) setLongSheet\(LONG_SHEET_IDLE\);/);
    expect(dialog).toMatch(/useEffect\(\(\) => \{\s*if \(proFiles\) return;\s*longSheetJob\.current\?\.cancel\(\);/);
  });

  it("the window carries no way to make the sheet itself: no import of its builder, static or dynamic (Phase 26)", () => {
    expect(dialog).not.toMatch(/build-long-sheet-pdf/);
    expect(dialog).not.toMatch(/\bimport\(/);
  });
});

describe("the page's own background build of the CAD files is gone (Phase 26)", () => {
  // Until Phase 26 a premium 3D page built the STEP file and the 3D .dxf ahead, in a background worker
  // (`components/3d/cad-files.worker.ts`, started by `components/3d/use-cad-files.ts`), and Phase 20's code review
  // (WR-04) held that a worker that failed was never answered by a rebuild on the page. The background build ended in
  // Phase 26: the server makes both files at the press. So the rule's subject is gone, and this holds it gone.
  it.each([["components/3d/use-cad-files.ts"], ["components/3d/cad-files.worker.ts"]])("%s does not exist", (file) => {
    expect(existsSync(join(REPO_ROOT, file))).toBe(false);
  });

  it("the page's Save for a board file carries no writer: its one import from lib/export is a type", () => {
    const imports = staticImportsOf(read("components/3d/export-cnc.ts"));
    expect(imports).toEqual([
      { module: "@/lib/export/brd-preview", typeOnly: true },
      { module: "@/components/download", typeOnly: false },
    ]);
    expect(stripComments(read("components/3d/export-cnc.ts"))).not.toMatch(/\b(?:makeBrdExport|exportForCnc|cncZip|brdFileWithPreview)\b/);
  });
});

describe("the Print Template window's locks (Phase 27)", () => {
  // Once charging starts, only the button at the window's foot locks: Print for the Full Sized Template and the Paper
  // Saver, Download PDF for the One Long Sheet. A visitor is asked for a free account before anything prints or downloads.
  const dialog = stripComments(read("components/template/export-preview-dialog.tsx"));

  /** The body of a `function name(…) { … }` declared inside the window, up to its own closing brace. */
  const bodyOf = (name: string): string => {
    const start = dialog.indexOf(`function ${name}(`);
    expect(start, `the window has a function ${name}`).toBeGreaterThan(-1);
    return dialog.slice(start, dialog.indexOf("\n  }\n", start));
  };

  it("full-size printing is asked of the one lock rule, once, and so is the visitor's account", () => {
    expect(dialog.match(/useLock\("full-size-printing"\)/g) ?? []).toHaveLength(1);
    expect(dialog).toMatch(/const fullSizeLock = useLock\("full-size-printing"\);/);
    expect(dialog).toMatch(/const needsAccount = usePrintNeedsAccount\(\);/);
  });

  it("Print checks the paid lock, then the account, and each returns before anything starts or a tab opens", () => {
    const body = bodyOf("handlePrint");
    const lock = body.search(/fullSizeLock === "padlock"/);
    const account = body.search(/if \(needsAccount\)/);
    const started = body.indexOf("generatingRef.current = true");
    const tab = body.indexOf("openPrintTab(");
    expect(lock).toBeGreaterThan(-1);
    expect(account).toBeGreaterThan(lock);
    expect(started).toBeGreaterThan(account);
    expect(tab).toBeGreaterThan(started);
    expect(body.slice(lock, account)).toMatch(/setLockSubject\([\s\S]*?\breturn;/);
    expect(body.slice(account, started)).toMatch(/setAccountWindowOpen\(true\);\s*return;/);
    expect(dialog.match(/openPrintTab\(/g) ?? []).toHaveLength(1);
  });

  it("the paid lock is only ever asked about the two true-size printouts: the Overview Sheet is free", () => {
    expect(bodyOf("handlePrint")).toMatch(/if \(\(artifact === "full" \|\| artifact === "strip"\) && fullSizeLock === "padlock"\)/);
    expect(dialog).toMatch(/overview: null,/);
  });

  it("a small window whose reason has gone is closed for good", () => {
    expect(dialog).toMatch(/if \(accountWindowOpen && !needsAccount\) setAccountWindowOpen\(false\);/);
    expect(dialog).toMatch(/if \(lockSubject !== null && [\s\S]{0,80}?!== "padlock"\) setLockSubject\(null\);/);
  });

  it("both small windows are drawn inside this window's own content, so Escape closes the top one alone", () => {
    const inside = dialog.slice(dialog.indexOf("<DialogContent"), dialog.indexOf("</DialogContent>"));
    expect(inside).toContain("<PlanLockDialog");
    expect(inside).toContain("<PrintAccountDialog");
    expect(dialog.match(/<PlanLockDialog\b/g) ?? []).toHaveLength(1);
    expect(dialog.match(/<PrintAccountDialog\b/g) ?? []).toHaveLength(1);
  });

  it("the window still loads nothing on the side: no dynamic import", () => {
    expect(dialog).not.toMatch(/\bimport\(/);
  });

  it("the long sheet is asked of the one lock rule too, and an unreadable record is worked out from the hand-off", () => {
    expect(dialog.match(/useLock\("long-sheet"\)/g) ?? []).toHaveLength(1);
    expect(dialog).toMatch(/const sheetLock = useLock\("long-sheet"\);/);
    expect(dialog).toMatch(/const \{ live, unreadable \} = useEntitlements\(\);/);
    expect(dialog).toMatch(/const sheetUnread = live && unreadable;/);
    expect(dialog).toMatch(/const sheetPreviewFree = sheetLock === "padlock" \|\| sheetUnread;/);
  });

  it("the greyed card and its premium line are only ever drawn when the preview is not free (D-08, D-16)", () => {
    expect(dialog).toMatch(/artifactCards\(system, proFiles, sheetPreviewFree\)/);
    const cards = dialog.slice(dialog.indexOf("function artifactCards("), dialog.indexOf("function computeLongSheetCell("));
    expect(cards).toMatch(/const longSheetOpen = proFiles \|\| sheetPreviewFree;/);
    expect(cards).toMatch(/description: longSheetOpen \? longSheetCaption\(system\) : LONG_SHEET_LOCKED_CAPTION,/);
    expect(cards).toMatch(/locked: !longSheetOpen,/);
    expect(cards.match(/LONG_SHEET_LOCKED_CAPTION/g) ?? []).toHaveLength(1);
    // Nothing else in the window draws the premium line from proFiles: its one other use is the refusal's words.
    const rest = dialog.replace(cards, "");
    expect(rest.match(/LONG_SHEET_LOCKED_CAPTION/g) ?? []).toHaveLength(2);
    expect(rest).toMatch(/const locked = live \? lockRefusal\("long-sheet"\) : LONG_SHEET_LOCKED_CAPTION;/);
  });

  it("the pick is thrown away only while the preview is not free: today's reset, unchanged, inside one wrap", () => {
    expect(dialog).toMatch(/if \(!sheetPreviewFree\) \{\s*if \(!proFiles && artifact === "long-sheet"\) \{\s*setArtifact\("full"\);\s*setError\(null\);\s*\}\s*\}/);
  });

  it("what is drawn follows the free preview, and what may be saved still follows the server's answer alone", () => {
    expect(dialog).toMatch(/const longSheetShown = artifact === "long-sheet" && \(proFiles \|\| sheetPreviewFree\);/);
    const footer = dialog.slice(dialog.indexOf("<DialogFooter>"), dialog.indexOf("</DialogFooter>"));
    const branches = [
      footer.indexOf('longSheetPicked && longSheet.phase === "ready" ?'),
      footer.indexOf(") : longSheetPicked ?"),
      footer.indexOf(') : longSheetShown && sheetLock === "padlock" ?'),
      footer.indexOf(") : longSheetShown ?"),
    ];
    for (const at of branches) expect(at).toBeGreaterThan(-1);
    expect([...branches].sort((a, b) => a - b)).toEqual(branches);
    // The live button's handler is drawn once, for longSheetPicked; the only other way to ask is the unreadable button below.
    expect(footer.match(/onClick=\{handleDownloadLongSheet\}/g) ?? []).toHaveLength(1);
    expect(footer.slice(branches[1], branches[2])).toContain("onClick={handleDownloadLongSheet}");
    expect(footer.slice(branches[2], branches[3])).toContain("onClick={handleLockedLongSheet}");
    const unread = footer.slice(branches[3], footer.indexOf(") : (artifact === ", branches[3]));
    expect(unread).toContain("onClick={handleUnreadLongSheet}");
    expect(unread).not.toMatch(/Padlock|lockedName|LockedNote/);
  });

  it("the padlocked button's handler opens the lock window and can never reach the server", () => {
    const body = bodyOf("handleLockedLongSheet");
    expect(body).toMatch(/setLockSubject\("long-sheet"\);/);
    expect(body).not.toMatch(/startProFile\(|handleDownloadLongSheet/);
    expect(dialog.match(/startProFile\(/g) ?? []).toHaveLength(1);
  });

  it("an unreadable record's press asks the server, so try again is true, and never a word about a plan (D-16, WR-02)", () => {
    const body = bodyOf("handleUnreadLongSheet");
    expect(body).toMatch(/handleDownloadLongSheet\(\);/);
    expect(body).not.toMatch(/setError\(|startProFile\(|lockRefusal\(|setLockSubject\(|setAccountWindowOpen\(|LOCKED/);
  });

  it("a padlock still never asks: only the unreadable state gets past the held guards (T-27-18, T-27-20)", () => {
    // Both guards on the server's answer are skipped by one thing alone, and it is never true beside a padlock.
    for (const name of ["handleDownloadLongSheet", "handleSaveLongSheet"]) {
      expect(bodyOf(name), name).toMatch(/if \(!sheetUnread\) \{\s*if \(!proFiles\) return;\s*\}/);
    }
    expect(dialog.match(/const sheetUnread\b/g) ?? []).toHaveLength(1);
    for (const live of [true, false]) {
      for (const unreadable of [true, false]) {
        const lock = lockOf({ live, unreadable, has: () => false }, "long-sheet");
        expect(lock === "padlock" && live && unreadable, `live ${live}, unreadable ${unreadable}`).toBe(false);
      }
    }
    // The ask has two callers and no third: the live button (the tier's yes) and the unreadable record's own.
    expect(dialog.match(/\bhandleDownloadLongSheet\b/g) ?? []).toHaveLength(3);
    expect(dialog.match(/\bhandleUnreadLongSheet\b/g) ?? []).toHaveLength(2);
  });

  it("an unreadable record's wait is kept, and still dropped the turn the tier's yes goes away", () => {
    expect(dialog).toMatch(
      /if \(!sheetUnread \|\| \(hadProFiles && !proFiles\)\) \{\s*if \(!proFiles && longSheet\.phase !== "idle"\) setLongSheet\(LONG_SHEET_IDLE\);\s*\}/,
    );
    expect(dialog).toMatch(/longSheetBusyRef\.current = false;\s*\}, \[proFiles, sheetUnread\]\);/);
  });

  it("Download PDF and Save PDF ask the visitor's account after the held guard and before anything is asked or saved (D-15)", () => {
    for (const [name, act] of [["handleDownloadLongSheet", "startProFile("], ["handleSaveLongSheet", ".save()"]] as const) {
      const body = bodyOf(name);
      const guard = body.indexOf("if (!proFiles) return;");
      const account = body.search(/if \(needsAccount\) \{\s*setAccountWindowOpen\(true\);\s*return;/);
      expect(guard, name).toBeGreaterThan(-1);
      expect(account, name).toBeGreaterThan(guard);
      expect(body.indexOf(act), name).toBeGreaterThan(account);
    }
    expect(bodyOf("handleDownloadLongSheet").search(/if \(needsAccount\)/)).toBeLessThan(
      bodyOf("handleDownloadLongSheet").indexOf("longSheetBusyRef.current"),
    );
  });

  it("the refusal's words are the plan's name once charging has started, and today's line until then", () => {
    const line = dialog.match(/proFileLine\(outcome, \{[^}]*\}\)/);
    expect(line).not.toBeNull();
    expect(line![0]).toMatch(/failed: LONG_SHEET_FAILED, locked, signedIn: true/);
  });
});
