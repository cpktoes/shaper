import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DISPLAY_NAME_MAX, readDisplayNameInput } from "./display-name";
import { displayNameKey } from "./display-name-choice";
import { DISPLAY_NAME_MAX as LIMIT_FILE_MAX } from "./display-name-limit";

describe("readDisplayNameInput (Phase 21, D-04, D-25)", () => {
  it("refuses anything that is not text", () => {
    expect(readDisplayNameInput(42)).toEqual({ ok: false, reason: "not-text" });
    expect(readDisplayNameInput(null)).toEqual({ ok: false, reason: "not-text" });
    expect(readDisplayNameInput(undefined)).toEqual({ ok: false, reason: "not-text" });
    expect(readDisplayNameInput({ name: "Chris" })).toEqual({ ok: false, reason: "not-text" });
  });

  it("refuses blank text: every shaper has a name, so it can never be cleared (D-36)", () => {
    expect(readDisplayNameInput("   ")).toEqual({ ok: false, reason: "empty" });
    expect(readDisplayNameInput("")).toEqual({ ok: false, reason: "empty" });
  });

  it("trims", () => {
    expect(readDisplayNameInput(" Chris K ")).toEqual({ ok: true, name: "Chris K" });
    expect(readDisplayNameInput(" Salt Line ")).toEqual({ ok: true, name: "Salt Line" });
  });

  it("folds every kind of space to one ASCII space, so a look-alike name is the same name (review WR-03)", () => {
    // A no-break space (Option-Space on a Mac, or a paste from a web page), an ideographic space, a thin space.
    expect(readDisplayNameInput("Chris K")).toEqual({ ok: true, name: "Chris K" });
    expect(readDisplayNameInput("Chris　K")).toEqual({ ok: true, name: "Chris K" });
    expect(readDisplayNameInput("Chris   K")).toEqual({ ok: true, name: "Chris K" });
    // A leading or trailing no-break space is trimmed like any other space, and a name of nothing else is empty.
    expect(readDisplayNameInput(" Chris K ")).toEqual({ ok: true, name: "Chris K" });
    expect(readDisplayNameInput("  ")).toEqual({ ok: false, reason: "empty" });
    // The folded name is what the blocked-word filter and the index's key see: the look-alike is the same name.
    const folded = readDisplayNameInput("Chris K");
    const plain = readDisplayNameInput("Chris K");
    expect(folded).toEqual(plain);
    expect(folded.ok && displayNameKey(folded.name)).toBe("chris k");
    // Counted after the fold.
    expect(readDisplayNameInput(`${"W".repeat(15)}  ${"W".repeat(16)}`)).toEqual({
      ok: true,
      name: `${"W".repeat(15)} ${"W".repeat(16)}`,
    });
  });

  it("keeps exactly 32 characters and refuses 33", () => {
    expect(DISPLAY_NAME_MAX).toBe(32);
    expect(LIMIT_FILE_MAX).toBe(32);
    const thirtyTwo = "W".repeat(32);
    expect(readDisplayNameInput(thirtyTwo)).toEqual({ ok: true, name: thirtyTwo });
    expect(readDisplayNameInput("W".repeat(33))).toEqual({ ok: false, reason: "too-long" });
    // Counted after the trim: spaces round a 32-character name are not part of it.
    expect(readDisplayNameInput(`  ${thirtyTwo}  `)).toEqual({ ok: true, name: thirtyTwo });
  });

  it("refuses a blocked word, disguised or not", () => {
    expect(readDisplayNameInput("Sh1t")).toEqual({ ok: false, reason: "blocked-name" });
    expect(readDisplayNameInput("shit")).toEqual({ ok: false, reason: "blocked-name" });
  });

  it("keeps a real name the pruned list lets through", () => {
    expect(readDisplayNameInput("Dick Brewer")).toEqual({ ok: true, name: "Dick Brewer" });
  });

  it("refuses a control character, which no keyboard types into a one-line field", () => {
    expect(readDisplayNameInput("Chris\nK")).toEqual({ ok: false, reason: "not-text" });
  });
});

describe("boundary: the reader and its word list stay on the server (T-21-12)", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const SKIP_DIRS = new Set(["node_modules", ".next", "test-results", "playwright-report"]);

  function sourceFiles(folder: string): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (!SKIP_DIRS.has(name)) walk(path);
        } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          out.push(relative(REPO_ROOT, path).split(sep).join("/"));
        }
      }
    };
    walk(join(REPO_ROOT, folder));
    return out;
  }

  /** `lib/shop/display-name` by any path (the alias, a relative climb, or `./display-name` beside it). */
  const IMPORTS_READER = /(?:from|import)\s*\(?\s*["'](?:[^"']*\/shop|\.)\/display-name["']/;

  it("only the display-name Server Action imports the reader", () => {
    const importers = [...sourceFiles("app"), ...sourceFiles("components"), ...sourceFiles("lib")].filter((file) =>
      IMPORTS_READER.test(readFileSync(join(REPO_ROOT, file), "utf8")),
    );
    expect(importers).toEqual(["app/actions/display-name.ts"]);
  });

  it("the limit file brings nothing in, so the field can read the 32 without the list", () => {
    const source = readFileSync(join(REPO_ROOT, "lib/shop/display-name-limit.ts"), "utf8");
    expect(source).not.toMatch(/^\s*import\s/m);
  });

  it("nothing under components/community reaches the list, the server hand-off or the database", () => {
    for (const file of sourceFiles("components/community")) {
      const source = readFileSync(join(REPO_ROOT, file), "utf8");
      expect(source, file).not.toMatch(/blocked-words|community-server|lib\/db|shop\/display-name["']/);
    }
  });

  it("nothing under components/ imports the community stand-in's server file", () => {
    const importers = sourceFiles("components").filter((file) =>
      /from\s+["'][^"']*community-server["']/.test(readFileSync(join(REPO_ROOT, file), "utf8")),
    );
    expect(importers).toEqual([]);
  });
});
