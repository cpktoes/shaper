import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { logoLoadFailure } from "./bay-logo-fallback";

/** What the bay does when a logo's picture will not load (Phase 19 code review, IN-06). */
describe("logoLoadFailure — a picture that fails to load never leaves bare walls", () => {
  it("a shaper's picture that fails in the current hanging falls back to the founder's two logos", () => {
    expect(logoLoadFailure({ gone: false, current: true, shapers: true })).toBe("founders");
  });

  it("a founder's own picture that fails has nothing to fall back to: it settles, so the bay still reports ready", () => {
    expect(logoLoadFailure({ gone: false, current: true, shapers: false })).toBe("settle");
  });

  it("a failure after a newer hanging has begun, or after the scene is gone, is ignored", () => {
    for (const shapers of [true, false]) {
      expect(logoLoadFailure({ gone: false, current: false, shapers })).toBe("ignore");
      expect(logoLoadFailure({ gone: true, current: true, shapers })).toBe("ignore");
      expect(logoLoadFailure({ gone: true, current: false, shapers })).toBe("ignore");
    }
  });

  it("the scene hands every loader an error callback that asks this rule", () => {
    const source = readFileSync(fileURLToPath(new URL("./board-scene.ts", import.meta.url)), "utf8");
    expect(source).toMatch(/loader\.load\([\s\S]*?logoLoadFailure\(/);
  });
});

/** The scene's source with its block and line comments taken out, so only code is counted. */
function codeOf(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

describe("one load per picture (code review IN-09)", () => {
  it("the scene loads each picture once: one loader.load, and a shaper's logo named once for all four places", () => {
    const code = codeOf(readFileSync(fileURLToPath(new URL("./board-scene.ts", import.meta.url)), "utf8"));
    expect(code.match(/loader\.load\(/g)).toHaveLength(1);
    expect(code.match(/brand\.src/g)).toHaveLength(1);
  });
});
