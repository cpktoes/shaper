import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS } from "./documents";

/**
 * The one sentence the Privacy page says about a traced photo (Phase 23, D-19). It is a DRAFT for the founder's own words:
 * when he rewords it, this test's strings are the one other place to change. What it pins is the place the paragraph stands
 * (in What we collect, between Your brand and Usage information) and that it says the photo stays on the device and names
 * uploading, saving, exporting and printing. The page's headings are pinned by `shop-paragraphs.test.ts` ("no heading moved"),
 * so no second pin is added here.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LEAD = "**Photos you trace.**";

const lines = readFileSync(join(REPO_ROOT, LEGAL_DOCUMENTS.privacy.file), "utf8").split(/\r?\n/);
const opening = (lead: string) => lines.filter((line) => line.startsWith(lead));

describe("the Privacy page's Photos you trace paragraph (Phase 23, D-19)", () => {
  it("exactly one paragraph opens with Photos you trace, on one line", () => {
    expect(opening(LEAD)).toHaveLength(1);
  });

  it("stands between Your brand and Usage information, a blank line either side", () => {
    const at = lines.findIndex((line) => line.startsWith(LEAD));
    expect(lines[at - 1]).toBe("");
    expect(lines[at - 2].startsWith("**Your brand.**")).toBe(true);
    expect(lines[at + 1]).toBe("");
    expect(lines[at + 2].startsWith("**Usage information.**")).toBe(true);
  });

  it("says the photo stays on the device and names uploading, saving, exporting and printing", () => {
    const [paragraph] = opening(LEAD);
    expect(paragraph).toContain("stays on your device");
    for (const word of ["uploaded", "saved with a board", "exported", "printed"]) expect(paragraph).toContain(word);
  });

  it("is one sentence after its lead", () => {
    const [paragraph] = opening(LEAD);
    const body = paragraph.slice(LEAD.length).trim();
    // One colon-joined sentence: the only full stop is the last character.
    expect(body.indexOf(".")).toBe(body.length - 1);
  });
});
