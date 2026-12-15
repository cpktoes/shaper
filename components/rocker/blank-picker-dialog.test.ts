import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Source-contract test for the Pick a Blank popup (the same idiom as components/design/design-store.test.ts):
 * the popup is a client component with no browser harness here, so this reads the real source and holds it
 * to one rule — a maker's card shown on its first rocker hands the board that entry with the catalogue's
 * other plug rockers left off (Phase 22 review WR-01).
 */
const SOURCE = readFileSync(new URL("./blank-picker-dialog.tsx", import.meta.url), "utf8");

describe("blank-picker-dialog.tsx — shownEntry on the first rocker", () => {
  it("returns the stripped default entry for a maker's card, and the saved record for a saved one", () => {
    expect(SOURCE).toMatch(
      /if \(chosen === 0 \|\| chosen >= row\.entries\.length\) \{\s*return \{ chosen: 0, record: row\.saved \? row\.record : preparedEntry\(row\.record, 0\)\.record, verdict: row\.verdict \};/,
    );
  });

  it("never hands the whole catalogue record (`row.record` alone) to pickBlank for a maker's card", () => {
    expect(SOURCE).toContain("pickBlank(shown.record, shown.verdict.placement)");
    expect(SOURCE).not.toMatch(/return \{ chosen: 0, record: row\.record, verdict/);
  });
});
