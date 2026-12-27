import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The founder's See the App As row names the tiers the way the app does (Phase 27, D-01): the three labels are read from
 * the tier table, never typed, and nothing else about the row moved. The values are what the picker's cookie holds and
 * what every browser test presses, so they are held in their order.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const picker = stripComments(readFileSync(join(REPO_ROOT, "components/tier-picker.tsx"), "utf8"));

describe("the founder's picker reads the tiers' real names", () => {
  it("takes TIER_NAMES from the tier table and labels each tier's choice with its own name", () => {
    expect(picker).toMatch(/import\s*\{[^}]*\bTIER_NAMES\b[^}]*\}\s*from\s*["']@\/lib\/entitlements\/tier-table["']/);
    for (const tier of ["free", "low", "high"]) {
      expect(picker, tier).toContain(`{ value: "${tier}", label: TIER_NAMES.${tier} }`);
    }
  });

  it("holds no stand-in label in a string", () => {
    // Case matters: `"free"` is the stored value and stays; the old label was `"Free"`.
    expect(picker).not.toMatch(/["'`](?:Free|Low tier|High tier)["'`]/);
  });

  it("keeps its seven values, in the order the founder ruled, with the plan that can't be read last", () => {
    const values = [...picker.matchAll(/\{\s*value:\s*"([^"]+)"/g)].map((match) => match[1]);
    expect(values).toEqual(["own", "free", "low", "high", "live-today", "live-interim", "unreadable"]);
  });

  it("the seventh choice reads When my plan can't be read, on a line of its own (Phase 28)", () => {
    expect(picker).toContain(`{ value: "unreadable", label: "When my plan can't be read", wide: true }`);
    // The three whole-line choices: My own account first, then the two long ones at the foot.
    const wide = [...picker.matchAll(/\{\s*value:\s*"([^"]+)"[^}]*\bwide:\s*true\s*\}/g)].map((match) => match[1]);
    expect(wide).toEqual(["own", "live-interim", "unreadable"]);
  });
});
