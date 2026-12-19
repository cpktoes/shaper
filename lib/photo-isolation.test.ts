import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { buildBoardFile, boardFileText } from "@/lib/models/board-file";
import { buildSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { openBoardCopyJson } from "@/lib/models/open-board";

/**
 * Phase 23, D-16 and D-18 — the founder's promise to a shaper: "The photo stays on this device only and is never saved with
 * the board." A promise like that is kept by a test that reads the code, not by care.
 *
 * Every rule below walks the real source fresh on every run (the same idiom as lib/units-isolation.test.ts), so a file added
 * next month is caught the day it appears. Comments are stripped before any match, so a doc comment that talks about the
 * photo can never trip a rule. Each rule is a small pure function over a file's path and source, so the last case can hand
 * one an invented offender and see it fail: a walk that cannot fail proves nothing.
 *
 * The importer rule is written as a boundary (the photo's own folder, plus the design store's one drop) and never as a list of
 * today's files, so the plans that add more photo files never need to edit this test.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The folders walked: everything that is code. Anything that saves, exports, prints, shares or runs on the server is in one. */
const WALKED_FOLDERS = ["app", "components", "lib", "db", "scripts"];

/** The one folder a photo module may be imported from. */
const PHOTO_FOLDER = "components/outline/";

/** The design store, which may import one function from the photo store: the one that drops the picture. */
const DESIGN_STORE = "components/design/design-store.tsx";

/** The three actions that open or start a board, each of which must drop the picture. */
const BOARD_OPENING_ACTIONS = ["applyPreset", "applyModel", "applyBoardFile"] as const;

/** The only two files that may hand a drawing a picture. */
const PHOTO_CALLERS = ["components/outline/outline-editor.tsx", "components/outline/wings-panel.tsx"];

/** The drawings that take a picture as a prop. */
const PHOTO_DRAWINGS = ["OutlineViewer", "WingCloseUp"];

/** The pure photo modules: maths and sizes with no React, no framework, no database. */
const PURE_PHOTO_MODULES = ["lib/geometry/photo-guide.ts", "lib/geometry/photo-guide-text.ts", "lib/photo/photo-size.ts"];

/** A module specifier that names a photo module: its last path part, or (for the pick view) its start. */
const PHOTO_MODULE_NAMES = [
  "photo-guide-store",
  "photo-load",
  "photo-layer",
  "photo-guide-host",
  "photo-guide-button",
  "photo-chip",
  "photo-guide-copy",
];

/** What a photo module may never mention: a browser storage, or a way to the network. */
const FORBIDDEN_IN_PHOTO_MODULES: { name: string; pattern: RegExp }[] = [
  { name: "localStorage", pattern: /\blocalStorage\b/ },
  { name: "sessionStorage", pattern: /\bsessionStorage\b/ },
  { name: "indexedDB", pattern: /\bindexedDB\b/i },
  { name: "document.cookie", pattern: /\bdocument\s*\.\s*cookie\b/ },
  { name: "fetch(", pattern: /\bfetch\s*\(/ },
  { name: "XMLHttpRequest", pattern: /\bXMLHttpRequest\b/ },
  { name: "sendBeacon", pattern: /\bsendBeacon\b/ },
  { name: "WebSocket", pattern: /\bWebSocket\b/ },
  { name: "a server action's use server", pattern: /["']use server["']/ },
];

/** Strips `//` line comments and block comments (the idiom the other source-contract tests copy). A `//` inside a string such as
 * a web address is left alone: it is only a comment where it follows whitespace or starts the line. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

interface SourceFile {
  /** Path from the repository root, always with forward slashes. */
  path: string;
  /** The source, comments stripped. */
  source: string;
}

/** Every non-test `.ts` and `.tsx` file under the walked folders, read fresh. */
function walkSource(): SourceFile[] {
  const found: SourceFile[] = [];
  const visit = (directory: string) => {
    for (const name of readdirSync(directory)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const full = join(directory, name);
      if (statSync(full).isDirectory()) {
        visit(full);
        continue;
      }
      if (!/\.(ts|tsx)$/.test(name) || /\.test\.(ts|tsx)$/.test(name) || name.endsWith(".d.ts")) continue;
      found.push({
        path: relative(REPO_ROOT, full).split(sep).join("/"),
        source: stripComments(readFileSync(full, "utf8")),
      });
    }
  };
  for (const folder of WALKED_FOLDERS) visit(join(REPO_ROOT, folder));
  return found;
}

/** Every module specifier a source imports, exports from, dynamically imports or requires. */
function specifiersOf(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) for (const match of source.matchAll(pattern)) found.push(match[1]);
  return found;
}

/** True when a specifier names a photo module: the last path part, minus an extension, or the pick view's own prefix. */
function namesPhotoModule(specifier: string): boolean {
  const last = (specifier.split("/").pop() ?? "").replace(/\.(ts|tsx)$/, "");
  return PHOTO_MODULE_NAMES.includes(last) || last.startsWith("pick-tips-");
}

/** Importer rule: who may import a photo module. Answers the plain sentence the failure shows, or null when the file is fine. */
function importerViolation(path: string, source: string): string | null {
  const photoImports = specifiersOf(source).filter(namesPhotoModule);
  if (photoImports.length === 0) return null;
  if (path.startsWith(PHOTO_FOLDER) || path === DESIGN_STORE) return null;
  return (
    `${path} imports the photo (${photoImports.join(", ")}). The picture stays on the shaper's device (D-18): only the files ` +
    `under ${PHOTO_FOLDER} may touch it, so nothing that saves, exports, prints, shares or runs on the server can ever carry it.`
  );
}

/** The whole opening tag starting at `start` (a `<`): up to the `>` that closes it, skipping `{...}` so an arrow's `>` does not end it. */
function openingTag(source: string, start: number): string {
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === ">" && depth === 0 && source[i - 1] !== "=") return source.slice(start, i + 1);
  }
  return source.slice(start);
}

/** Caller rule: a file that hands a drawing a `photo` prop must be one of the two named callers. */
function callerViolation(path: string, source: string): string | null {
  const handed: string[] = [];
  for (const drawing of PHOTO_DRAWINGS) {
    for (const match of source.matchAll(new RegExp(`<${drawing}(?=[\\s/>])`, "g"))) {
      if (/\sphoto\s*=/.test(openingTag(source, match.index))) handed.push(drawing);
    }
  }
  if (handed.length === 0 || PHOTO_CALLERS.includes(path)) return null;
  return `${path} hands ${handed.join(" and ")} a photo, and only ${PHOTO_CALLERS.join(" and ")} may (D-18).`;
}

/** Storage-and-network rule: a photo module that names a browser storage or a way to the network. */
function storageViolation(path: string, source: string): string | null {
  const named = FORBIDDEN_IN_PHOTO_MODULES.filter(({ pattern }) => pattern.test(source)).map(({ name }) => name);
  if (named.length === 0) return null;
  return `${path} is a photo module and names ${named.join(", ")}. The picture stays in the page's memory and nowhere else (D-16, D-18).`;
}

/** A photo module by its path: the photo's own files in components/outline, and the three pure ones. */
function isPhotoModule(path: string): boolean {
  if (PURE_PHOTO_MODULES.includes(path)) return true;
  if (path.startsWith("lib/photo/")) return true;
  if (!path.startsWith(PHOTO_FOLDER)) return false;
  const base = (path.split("/").pop() ?? "").replace(/\.(ts|tsx)$/, "");
  return base.startsWith("photo-") || base.startsWith("pick-tips-");
}

/** A function's body inside the design store: from its own `const name =` to the next top-level `const` of the provider. */
function bodyOf(source: string, name: string): string {
  const start = source.search(new RegExp(`\\n  const ${name} = `));
  expect(start, `${name} is not found in the design store`).toBeGreaterThanOrEqual(0);
  const rest = source.slice(start + 1);
  const next = rest.slice(1).search(/\n  const \w+ = /);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

/** Every key at every depth of a parsed JSON value, with its value beside it; a list's own items have no key. */
function entriesOf(value: unknown, found: { key: string; value: unknown }[] = []): { key: string; value: unknown }[] {
  const isContainer = (v: unknown) => v !== null && typeof v === "object";
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isContainer(item)) entriesOf(item, found);
      else found.push({ key: "", value: item });
    }
  } else if (isContainer(value)) {
    for (const [name, inner] of Object.entries(value as object)) {
      found.push({ key: name, value: inner });
      if (isContainer(inner)) entriesOf(inner, found);
    }
  }
  return found;
}

/** Saved-data rule: the keys and values in a piece of saved data that name or carry a photo. */
function savedDataOffenders(json: string): string[] {
  return entriesOf(JSON.parse(json)).flatMap(({ key, value }) => {
    const found: string[] = [];
    if (/photo|picks|blob/i.test(key)) found.push(`the key "${key}"`);
    if (typeof value === "string" && (value.startsWith("blob:") || value.startsWith("data:image"))) found.push(`a value starting "${value.slice(0, 11)}"`);
    return found;
  });
}

const SOURCE = walkSource();
const fileNamed = (path: string): SourceFile => {
  const file = SOURCE.find((candidate) => candidate.path === path);
  if (!file) throw new Error(`${path} is not in the walked source`);
  return file;
};

describe("photo isolation: who may reach the picture (D-18)", () => {
  it("the walk really reads the code: hundreds of files, and the photo's own modules among them", () => {
    expect(SOURCE.length).toBeGreaterThan(300);
    const photoModules = SOURCE.filter((file) => isPhotoModule(file.path));
    expect(photoModules.length, `photo modules found: ${photoModules.map((f) => f.path).join(", ")}`).toBeGreaterThanOrEqual(8);
    expect(photoModules.map((f) => f.path)).toEqual(
      expect.arrayContaining(["components/outline/photo-guide-store.ts", "lib/geometry/photo-guide.ts", "lib/photo/photo-size.ts"]),
    );
  });

  it("importer rule: only files under components/outline/, and the design store's one drop, import a photo module", () => {
    const offenders = SOURCE.map((file) => importerViolation(file.path, file.source)).filter((message) => message !== null);
    expect(offenders).toEqual([]);
  });

  it("the importer rule can fail: an invented server action that imports the photo store is reported", () => {
    const invented = `"use server";\nimport { getPhotoGuide } from "@/components/outline/photo-guide-store";\nexport async function save() { return getPhotoGuide(); }\n`;
    const message = importerViolation("app/design/actions.ts", stripComments(invented));
    expect(message).not.toBeNull();
    expect(message).toContain("app/design/actions.ts");
    expect(message).toContain("photo-guide-store");
    // The pick view is caught by its prefix, and an import inside the photo's own folder is fine.
    expect(importerViolation("lib/models/board-file.ts", `import { x } from "@/components/outline/pick-tips-dialog";`)).not.toBeNull();
    expect(importerViolation("components/outline/outline-editor.tsx", `import { x } from "./photo-guide-host";`)).toBeNull();
  });

  it("the design store imports one thing from the photo store, the function that drops the picture, and nothing else photo", () => {
    const { source } = fileNamed(DESIGN_STORE);
    const photoSpecifiers = specifiersOf(source).filter(namesPhotoModule);
    expect(photoSpecifiers).toEqual(["@/components/outline/photo-guide-store"]);
    const named = source.match(/import\s*\{([^}]*)\}\s*from\s*["']@\/components\/outline\/photo-guide-store["']/);
    expect(named, "the import from the photo store must be a plain named import").not.toBeNull();
    expect(
      named![1]
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
    ).toEqual(["dropTemplatePhoto"]);
  });

  it("with comments stripped, the word photo appears in the design store only on that import and its three calls", () => {
    const { source } = fileNamed(DESIGN_STORE);
    const lines = source.split("\n").filter((line) => /photo/i.test(line));
    expect(lines.map((line) => line.trim())).toEqual([
      'import { dropTemplatePhoto } from "@/components/outline/photo-guide-store";',
      "dropTemplatePhoto();",
      "dropTemplatePhoto();",
      "dropTemplatePhoto();",
    ]);
  });

  it.each(BOARD_OPENING_ACTIONS)("%s drops the picture in its own body", (action) => {
    // Matched from each function's own opening line to the next top-level `const` of the provider, because the three
    // functions sit side by side in one component and cannot be pulled out by name.
    const body = bodyOf(fileNamed(DESIGN_STORE).source, action);
    expect(body, `${action} must call dropTemplatePhoto() so a picture never follows the shaper to another board (D-16)`).toMatch(
      /\bdropTemplatePhoto\s*\(\s*\)/,
    );
  });

  it("the pure photo modules import nothing from React, Next, components or the database", () => {
    for (const path of PURE_PHOTO_MODULES) {
      const specifiers = specifiersOf(fileNamed(path).source);
      const bad = specifiers.filter(
        (specifier) => /^(react|react-dom|next)(\/|$)/.test(specifier) || /components\//.test(specifier) || /(^|\/)db(\/|$)|drizzle|neon|@clerk/.test(specifier),
      );
      expect(bad, `${path} must stay pure`).toEqual([]);
    }
  });

  it("caller rule: only the editor and the wings panel hand a drawing a photo", () => {
    const offenders = SOURCE.map((file) => callerViolation(file.path, file.source)).filter((message) => message !== null);
    expect(offenders).toEqual([]);
    // The rule can fail: an invented caller is reported, an arrow function in another prop does not hide the photo prop.
    const invented = `<OutlineViewer onTap={() => go()} photo={thePhoto} />`;
    expect(callerViolation("components/summary/order-form-pages.tsx", invented)).not.toBeNull();
    expect(callerViolation("components/outline/outline-editor.tsx", invented)).toBeNull();
  });

  it("no photo module names a browser storage or a way to the network", () => {
    const modules = SOURCE.filter((file) => isPhotoModule(file.path));
    const offenders = modules.map((file) => storageViolation(file.path, file.source)).filter((message) => message !== null);
    expect(offenders).toEqual([]);
    // The rule can fail too.
    expect(storageViolation("components/outline/photo-load.ts", "await fetch(url); localStorage.setItem(a, b);")).not.toBeNull();
  });
});

describe("photo isolation: nothing saved carries a photo (D-18)", () => {
  const FISH = BOARD_PRESETS.find((preset) => preset.name === "Fish");
  if (!FISH) throw new Error("the Fish preset is missing");
  const FIELDS: DesignSnapshotFields = {
    ...presetDesignFields(FISH),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: "Photo isolation",
    finSystem: "futures",
  };

  it("a built snapshot has no key that names a photo and no value that is an object URL or an image data URL", () => {
    expect(savedDataOffenders(JSON.stringify(buildSnapshot(FIELDS)))).toEqual([]);
  });

  it("the open-board copy written to the browser carries none either", () => {
    const json = openBoardCopyJson(FIELDS, { modelId: null, ownerId: null, locked: false, dirty: true });
    expect(savedDataOffenders(json)).toEqual([]);
  });

  it("a board file carries none either", () => {
    const text = boardFileText(buildBoardFile("Photo isolation", FIELDS, new Date("2026-12-18T12:00:00Z")));
    expect(savedDataOffenders(text)).toEqual([]);
  });

  it("the saved-data rule can fail: a snapshot with a photo key, or an object URL, is reported", () => {
    expect(savedDataOffenders(JSON.stringify({ design: { photoUrl: "x" } }))).toHaveLength(1);
    expect(savedDataOffenders(JSON.stringify({ design: { note: "blob:http://localhost/1" } }))).toHaveLength(1);
    expect(savedDataOffenders(JSON.stringify({ design: { note: "data:image/png;base64,AAAA" } }))).toHaveLength(1);
  });

  it.each(["lib/models/design-snapshot.ts", "lib/models/open-board.ts", "lib/models/board-file.ts"])(
    "%s, comments stripped, does not hold the word photo",
    (path) => {
      expect(fileNamed(path).source).not.toMatch(/photo/i);
    },
  );
});
