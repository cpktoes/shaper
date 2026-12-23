import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The premium files' rules, pinned on the source (Phase 20, R3, R4; D-15, D-17). Source-contract tests in the idiom of
 * `components/brand/brand-source.test.ts`: read the real files, strip comments (so a doc line can never trip an
 * assertion), and check a structural property.
 *
 * - D-15: a free page never receives a way to make a premium file. No file a page can load imports the STEP writer, the
 *   CAD files' layer or the long sheet's builder by name: a premium page reaches them only through a dynamic `import()`
 *   or the CAD worker, which only a premium page starts. (A type-only import is erased from the page and is allowed.)
 * - D-17: every number in the CAD files is the surface's own millimetre — the writers carry no inch factor and call
 *   none of the app's inch converters or display formatters. The forbidden words are named only here.
 */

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

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);

/** Every `.ts`/`.tsx` source file under these folders, test files left out, as repository-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path);
      } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out;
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

/** The three builders a free page must never load, as the ends of an import's module path. */
const BUILDERS = ["lib/export/step", "lib/export/cad-files", "components/template/build-long-sheet-pdf"];

/** An import's module as a repository path, no extension: `@/` read from the root, `./` and `../` from the importing file. */
function moduleAsPath(module: string, file: string): string {
  const bare = module.replace(/\.tsx?$/, "");
  if (bare.startsWith("@/")) return bare.slice(2);
  if (!bare.startsWith(".")) return bare;
  const parts = file.split("/").slice(0, -1);
  for (const part of bare.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return parts.join("/");
}

/** True when an import in `file` names one of the builders. */
const namesABuilder = (module: string, file: string) => BUILDERS.includes(moduleAsPath(module, file));

const WORKER = "components/3d/cad-files.worker.ts";

describe("a free page never loads a premium builder (D-15)", () => {
  it("no page file imports the STEP writer, the CAD files or the long sheet's builder by name — only import() and the worker", () => {
    const files = sourceFiles("components", "app").filter((file) => file !== WORKER);
    expect(files.length).toBeGreaterThan(50);
    const offenders: string[] = [];
    for (const file of files)
      for (const { module, typeOnly } of staticImportsOf(read(file)))
        if (!typeOnly && namesABuilder(module, file)) offenders.push(`${file} imports ${module}`);
    expect(offenders).toEqual([]);
  });

  it("the check sees a static import when there is one", () => {
    const file = "components/3d/three-d-screen.tsx";
    const imports = staticImportsOf(`import { cadStep } from "@/lib/export/cad-files";\nimport type { CadStepFile } from "@/lib/export/cad-files";\nimport { x } from "../../lib/export/step";`);
    expect(imports.filter((i) => !i.typeOnly && namesABuilder(i.module, file)).map((i) => i.module)).toEqual([
      "@/lib/export/cad-files",
      "../../lib/export/step",
    ]);
    expect(staticImportsOf(`const m = await import("@/lib/export/cad-files");`)).toEqual([]);
  });

  it("the CAD worker imports the CAD files and nothing from the page's components", () => {
    const imports = staticImportsOf(read(WORKER));
    expect(imports.map((i) => i.module)).toContain("@/lib/export/cad-files");
    expect(imports.filter((i) => /^@\/components\/|^\.\.?\//.test(i.module))).toEqual([]);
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

describe("a CAD worker that fails is never answered by a rebuild on the page (Phase 20 code review, WR-04)", () => {
  const hook = stripComments(read("components/3d/use-cad-files.ts"));

  /** The text of one worker handler: from its assignment to the closing of its arrow function. */
  const handler = (name: string) => {
    const start = hook.indexOf(`worker.${name} = `);
    expect(start, name).toBeGreaterThan(-1);
    return hook.slice(start, hook.indexOf("};", start));
  };

  it("the page's own build starts from one place only: where no worker can be made", () => {
    expect(hook.match(/\bonPage\(\)/g)).toHaveLength(1);
    const call = hook.indexOf("onPage()");
    const construct = hook.indexOf("new Worker(");
    const afterNoWorker = hook.indexOf("if (!worker)");
    expect(call).toBeGreaterThan(afterNoWorker);
    expect(afterNoWorker).toBeGreaterThan(construct);
    // That call sits inside the `if (!worker)` branch, which returns before any handler is attached.
    expect(hook.indexOf("worker.onmessage")).toBeGreaterThan(call);
  });

  it.each(["onerror", "onmessageerror"])("worker.%s reads as failed, not as a rebuild", (name) => {
    const text = handler(name);
    expect(text).toContain('finish({ kind: "failed" })');
    expect(text).not.toContain("onPage");
  });

  it("a board the worker cannot be sent reads as failed, and a failed result does too", () => {
    const send = hook.slice(hook.indexOf("worker.postMessage(request)"), hook.indexOf("return () => {", hook.indexOf("worker.postMessage(request)")));
    expect(send).toContain('finish({ kind: "failed" })');
    expect(send).not.toContain("onPage");
    expect(handler("onmessage")).toContain('finish({ kind: "failed" })');
  });
});
