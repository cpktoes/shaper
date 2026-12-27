import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The limit's window stays away from the board (Phase 28, D-02, D-12), pinned on the source in the idiom of
 * `components/locks/locks-source.test.ts`: read the real files, strip comments (so a sentence in a comment can never trip
 * an assertion), check a structural property, and try each detector on an invented offender before trusting it.
 *
 * Why it matters: a full rack only ever opens a small window over a board that is exactly as it was. The window must
 * never change, save, delete or publish a board. The surest way to hold that is that no file under
 * `components/limits/` can even reach the design's state or a Server Action. What the window shows, and the fields
 * Save as a File writes, are handed to it by whoever asks for it.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LIMITS_FOLDER = "components/limits";

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

/** Every non-test `.ts`/`.tsx` file under `components/limits/`, however deep, as repository-relative paths. */
function limitFiles(folder: string = LIMITS_FOLDER): string[] {
  return readdirSync(join(REPO_ROOT, folder), { withFileTypes: true })
    .flatMap((entry) => {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) return limitFiles(path);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts") ? [path] : [];
    })
    .sort();
}

/**
 * Every module a file reaches, as written: `import … from`, `export … from`, a bare `import "…"`, a dynamic
 * `import("…")` and a `require("…")`, in single, double or back-tick quotes. Handed code with comments stripped.
 */
function importsOf(stripped: string): string[] {
  return [
    ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...stripped.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => m[1]);
}

/** Why a module may not be reached from the limit's files, or null when it may. */
function refused(module: string): string | null {
  if (/(?:^|\/)design-store(?:\.tsx?)?$/.test(module)) return "the design's own state";
  if (/(?:^|\/)app\/design\/actions(?:\.ts)?$/.test(module)) return "the design's Server Actions";
  if (/(?:^|\/)app\/actions(?:\/|$)/.test(module)) return "a Server Action";
  if (/(?:^|\/)actions(?:\.ts)?$/.test(module)) return "a Server Action file";
  return null;
}

/** Every refused import in a piece of code, as "module: why". */
function offences(stripped: string): string[] {
  return importsOf(stripped).flatMap((module) => {
    const why = refused(module);
    return why === null ? [] : [`${module}: ${why}`];
  });
}

describe("components/limits/: the window can't reach the board or the server", () => {
  it("the folder is read: the provider, the window and the words are all in it", () => {
    expect(limitFiles()).toEqual(
      expect.arrayContaining([
        `${LIMITS_FOLDER}/board-limit-provider.tsx`,
        `${LIMITS_FOLDER}/board-limit-window.tsx`,
        `${LIMITS_FOLDER}/limit-copy.ts`,
      ]),
    );
    expect(limitFiles().some((path) => /\.test\./.test(path))).toBe(false);
  });

  it("the detector refuses an invented offender written each way a module can be reached", () => {
    expect(offences('import { useDesign } from "@/components/design/design-store";')).toHaveLength(1);
    expect(offences("import { useDesign } from '../design/design-store';")).toHaveLength(1);
    expect(offences('import { saveModel } from "@/app/design/actions";')).toHaveLength(1);
    expect(offences('export { saveModel } from "@/app/design/actions";')).toHaveLength(1);
    expect(offences('const actions = await import("@/app/design/actions");')).toHaveLength(1);
    expect(offences('const actions = require("../../app/design/actions");')).toHaveLength(1);
    expect(offences('import { setModelPublic } from "@/app/actions/shop";')).toHaveLength(1);
    expect(offences('import "@/app/actions/preferences";')).toHaveLength(1);
    expect(offences('import { something } from "./actions";')).toHaveLength(1);
  });

  it("the detector lets through what the window really uses, and ignores a module named only in a comment", () => {
    expect(offences('import { downloadBoardFile } from "@/components/setup/board-file-download";')).toEqual([]);
    expect(offences('import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";')).toEqual([]);
    expect(offences('import { nextTierOf } from "@/lib/entitlements/board-limits";')).toEqual([]);
    expect(offences(stripComments('// import { saveModel } from "@/app/design/actions";\nconst x = 1;'))).toEqual([]);
    expect(offences(stripComments('/* import { useDesign } from "@/components/design/design-store"; */'))).toEqual([]);
  });

  it.each(limitFiles())("%s imports neither the design's state nor any Server Action", (path) => {
    const stripped = stripComments(readFileSync(join(REPO_ROOT, path), "utf8"));
    expect(importsOf(stripped).length, "the file's imports were read").toBeGreaterThan(0);
    expect(offences(stripped)).toEqual([]);
  });

  it.each(limitFiles())("%s calls no save, copy, rename, delete or visibility action by name", (path) => {
    const stripped = stripComments(readFileSync(join(REPO_ROOT, path), "utf8"));
    expect(stripped).not.toMatch(/\b(?:saveModel|duplicateModel|renameModel|deleteModel|setModelLocked|setModelPublic)\b/);
    expect(stripped).not.toMatch(/["'`]use server["'`]/);
  });
});
