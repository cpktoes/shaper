import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { longSheetFileName } from "@/components/template/build-long-sheet-pdf";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { phase16SurfaceBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "@/lib/geometry/__fixtures__/phase17-channel-boards";
import { computeLongSheetLayout, LONG_SHEET_WIDTH_MM } from "@/lib/geometry/template";
import { buildOutline } from "@/lib/geometry/outline";
import { mmToInches, type UnitsSystem } from "@/lib/geometry/units";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { longSheetFile } from "./long-sheet";
import { proFileName } from "./protocol";

/**
 * The server's long sheet is the browser's long sheet (Phase 26, the consistency edge): for every fixture board the PDF
 * `longSheetFile` makes equals the one the browser's own way made, its date and id lines apart.
 *
 * The browser's digests were recorded by `scripts/extract-phase26-file-digests.ts`, which writes the print window's and
 * the design store's own derivation out line for line and never calls `longSheetFile`. The server works the same
 * numbers out through `summarizeDesign`. Two roads, written separately, held to one answer here. If a row fails, one of
 * the two roads is wrong: find which. The fixture is never edited by hand.
 */

interface LongSheetDigest {
  label: string;
  system: UnitsSystem;
  logo: "none" | "wide";
  bytes: number;
  sha256: string;
}

const RECORDED = JSON.parse(readFileSync(new URL("./__fixtures__/browser-file-digests.json", import.meta.url), "utf8")) as {
  "long-sheet": LongSheetDigest[];
};

const BOARDS = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];

/** The board as the route hands it to the builder: read through the save's own validator, named after its label. */
function sent(label: string): DesignSnapshotFields {
  const found = BOARDS.find((candidate) => candidate.label === label);
  if (!found) throw new Error(`no fixture board ${label}`);
  return parseSnapshot(buildSnapshot({ ...found.fields, boardName: label } as DesignSnapshotFields));
}

/** A PDF's bytes as text with its creation date and id removed: everything that is drawn and written. */
function pdfContent(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("latin1")
    .replace(/\/CreationDate \(D:[^)]*\)/, "")
    .replace(/\/ID \[[^\]]*\]/, "");
}

const sha256 = (content: string) => createHash("sha256").update(content, "latin1").digest("hex");

describe("the server's long sheet equals the browser's", () => {
  const recorded = RECORDED["long-sheet"];

  it("the record holds all 151 boards in Imperial with no logo, and the first twelve again in Metric with the wide logo", () => {
    expect(BOARDS).toHaveLength(151);
    const plain = recorded.filter((row) => row.system === "imperial" && row.logo === "none");
    expect(plain.map((row) => row.label)).toEqual(BOARDS.map((board) => board.label));
    const dressed = recorded.filter((row) => row.system === "metric" && row.logo === "wide");
    expect(dressed.map((row) => row.label)).toEqual(BOARDS.slice(0, 12).map((board) => board.label));
    expect(recorded).toHaveLength(163);
    // Every digest is a real SHA-256, and no two boards with different labels were recorded as the same sheet by accident
    // of an empty file.
    for (const row of recorded) {
      expect(row.sha256, row.label).toMatch(/^[0-9a-f]{64}$/);
      expect(row.bytes, row.label).toBeGreaterThan(50_000);
    }
  });

  it("all 163 recorded sheets: the server's PDF hashes to the browser's, byte for byte apart from the date and the id", () => {
    const wide = brandFixtureLogo("wide");
    const differing: string[] = [];
    for (const row of recorded) {
      const file = longSheetFile(sent(row.label), row.system, row.logo === "wide" ? wide : null);
      const content = pdfContent(file.bytes);
      if (content.length !== row.bytes || sha256(content) !== row.sha256) differing.push(`${row.label} (${row.system}, logo ${row.logo})`);
    }
    expect(differing).toEqual([]);
  }, 120_000);
});

describe("longSheetFile", () => {
  const fields = sent("shortboard|asis|hard");

  it("is a one-page PDF, 23 inches wide and as long as the board's own sheet, named for the board, with no counts", () => {
    const file = longSheetFile({ ...fields, boardName: `Fish 5'10"` }, "imperial", null);
    expect(file.mime).toBe("application/pdf");
    expect(file.counts).toEqual([]);
    expect(file.fileName).toBe("Fish 5'10-long-sheet.pdf");
    expect(file.fileName).toBe(longSheetFileName(`Fish 5'10"`));
    expect(file.fileName).toBe(proFileName("long-sheet", `Fish 5'10"`));
    const pdf = Buffer.from(file.bytes).toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("/Count 1");
    const box = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
    expect(box).not.toBeNull();
    const layout = computeLongSheetLayout(buildOutline(fields.outline));
    expect(Math.abs(Number(box![1]) - mmToInches(LONG_SHEET_WIDTH_MM) * 72)).toBeLessThan(0.05);
    expect(Math.abs(Number(box![2]) - mmToInches(layout.heightMm) * 72)).toBeLessThan(0.05);
    // The PDF's own title is the file's name without its ending.
    expect(pdf).toContain("/Title (Fish 5'10-long-sheet)");
  });

  it("carries a picture only when it is handed a logo", () => {
    const without = Buffer.from(longSheetFile(fields, "imperial", null).bytes).toString("latin1");
    const withLogo = Buffer.from(longSheetFile(fields, "imperial", brandFixtureLogo("wide")).bytes).toString("latin1");
    expect(without).not.toMatch(/\/Subtype\s*\/Image/);
    expect(withLogo).toMatch(/\/Subtype\s*\/Image/);
    expect(without).toContain("(Designed and printed with www.ShaperAssistant.com) Tj");
    expect(withLogo).toContain("(Designed and printed with www.ShaperAssistant.com) Tj");
  });

  it("the system changes what is written, and nothing but the system does", () => {
    const imperial = pdfContent(longSheetFile(fields, "imperial", null).bytes);
    const metric = pdfContent(longSheetFile(fields, "metric", null).bytes);
    expect(metric).not.toBe(imperial);
    expect(pdfContent(longSheetFile(fields, "imperial", null).bytes)).toBe(imperial);
  });

  it("an unnamed board still gets a file name", () => {
    expect(longSheetFile({ ...fields, boardName: "" }, "imperial", null).fileName).toBe(proFileName("long-sheet", ""));
    expect(longSheetFile({ ...fields, boardName: "" }, "imperial", null).fileName).toMatch(/-long-sheet\.pdf$/);
  });
});
