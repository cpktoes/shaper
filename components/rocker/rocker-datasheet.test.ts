import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// The DATASHEET's module reaches the database client through its imports; the sentence helper
// needs none of it, so the client is a stand-in here (no connection is ever made).
vi.mock("@/lib/db/client", () => ({ db: {} }));

const { catalogSourceLine } = await import("./rocker-datasheet");

const sentence = (vendor: string, pdfPage: number) => {
  const line = catalogSourceLine(vendor, pdfPage);
  return `${line.lead}${line.page ?? ""}${line.end}`;
};

describe("the DATASHEET's catalogue line (Phase 22, D-13, D-17)", () => {
  it("names the page of a printed blank, the page being the link", () => {
    expect(sentence("US Blanks", 12)).toBe("From the US Blanks catalog, page 12.");
    expect(catalogSourceLine("Arctic Foam", 3)).toEqual({ lead: "From the Arctic Foam catalog, ", page: "page 3", end: "." });
  });

  it("names no page for a new blank the catalogue has no page for", () => {
    expect(sentence("Marko Foam", 0)).toBe("From the Marko Foam catalog.");
    expect(catalogSourceLine("Marko Foam", 0).page).toBeNull();
  });

  it("never says a file exists or where the curve came from", () => {
    const source = readFileSync(join(__dirname, "rocker-datasheet.tsx"), "utf8");
    expect(source).not.toMatch(/Shape3D|\.s3dx?|design file|maker's file/i);
    // The note renders the helper's parts: the page link only when there is a page.
    expect(source).toMatch(/\{source\.page !== null && \(/);
  });
});
