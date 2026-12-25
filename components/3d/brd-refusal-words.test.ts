import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lockRefusal } from "@/components/locks/lock-copy";
import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { THREE_D_COPY } from "./three-d-copy";

/**
 * Export .brd File's refusal words (Phase 26 code review, WR-04). Once the go-live switch is on the server refuses the board
 * file to a signed-out visitor and to a free account, and the line under the button must say it is a premium feature, never
 * "try again" (which would never work). The screen is a large client component with no test harness of its own, so this reads
 * its source: the .brd's own `proFileLine` call hands in the locked words, not the failed words.
 */
describe("Export .brd File's refusal line", () => {
  const source = readFileSync(new URL("./three-d-screen.tsx", import.meta.url), "utf8");

  it("has words of its own for a locked board file, different from the failed words", () => {
    expect(THREE_D_COPY.exportBrdLocked).toMatch(/premium/);
    expect(THREE_D_COPY.exportBrdLocked).not.toBe(THREE_D_COPY.exportFailed);
  });

  it("reads the locked words when the server refuses the board file", () => {
    expect(source).toContain("locked: THREE_D_COPY.exportBrdLocked");
    expect(source).not.toMatch(/locked: THREE_D_COPY\.exportFailed/);
  });

  // Phase 27: once charging is on the line names the plan that has the file, from the tier table.
  it("hands proFileLine the plan's own refusal once charging is on, and those words name the plan", () => {
    expect(source).toMatch(
      /entitlements\.live\s*\? \{ failed: THREE_D_COPY\.exportFailed, locked: lockRefusal\("brd-export"\)[^}]*\}\s*: \{ failed: THREE_D_COPY\.exportFailed, locked: THREE_D_COPY\.exportBrdLocked \}/,
    );
    expect(source).toMatch(/proFileLine\(result, words\)/);
    expect(lockRefusal("brd-export")).toContain(TIER_NAMES[lockTierOf("brd-export")]);
    expect(lockRefusal("brd-export")).not.toBe(THREE_D_COPY.exportFailed);
    expect(lockRefusal("brd-export")).not.toBe(THREE_D_COPY.exportBrdLocked);
  });
});
