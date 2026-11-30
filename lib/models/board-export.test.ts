import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import { DEFAULT_BLANK_CUT } from "@/lib/geometry/blank";
import { DEFAULT_BOARD_SPEC } from "@/lib/geometry/board";
import { DEFAULT_FIN_PLACEMENT_SPEC } from "@/lib/geometry/fins";
import { DEFAULT_FOIL_SPEC } from "@/lib/geometry/foil";
import { DEFAULT_RAIL_BAND_SPEC } from "@/lib/geometry/rail-bands";
import { DEFAULT_FALLBACK_ROCKER } from "@/lib/geometry/rocker";
import { mm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "./design-snapshot";
import { rackBoardFigures } from "./rack-models";
import {
  BOARD_EXPORT_DIR,
  boardExportFile,
  boardExportRecord,
  defaultExportFileName,
  type BoardExportRow,
} from "./board-export";
import { readDesignsFileText } from "@/lib/account/import-designs";

/** Quick 261130-iq0 (D-07): the shape of the saved-boards export file, pinned without a database. */

const MARKO = readSeedCatalog().find((blank) => blank.vendor === "Marko Foam" && blank.name === `6'0" M-Regular`)!;

const FIELDS: DesignSnapshotFields = {
  outline: DEFAULT_BOARD_SPEC.outline,
  rocker: DEFAULT_FALLBACK_ROCKER,
  foil: DEFAULT_FOIL_SPEC,
  rails: DEFAULT_RAIL_BAND_SPEC,
  fins: DEFAULT_FIN_PLACEMENT_SPEC,
  volume: DEFAULT_VOLUME_SPEC,
  finsImportTemplate: true,
  railsImportFoilThickness: true,
  boardName: "export test",
  finSystem: "fcs2",
  blank: { copy: MARKO, placement: mm(0), nose12Offset: mm(0), tail12Offset: mm(0), ...DEFAULT_BLANK_CUT },
};

const CREATED = new Date(Date.UTC(2026, 9, 1, 8, 30, 0));
const UPDATED = new Date(Date.UTC(2026, 10, 2, 17, 45, 30));

function stored(fields: DesignSnapshotFields): unknown {
  return JSON.parse(JSON.stringify(buildSnapshot(fields)));
}

function row(id: string, snapshot: unknown, locked: boolean | null = null): BoardExportRow {
  return { id, clerkUserId: "user_test_owner", name: `Board ${id}`, snapshot, createdAt: CREATED, updatedAt: UPDATED, locked };
}

describe("boardExportRecord", () => {
  it("gives a board that opens its readable fields first, then its summary and its design", () => {
    const snapshot = stored(FIELDS);
    const record = boardExportRecord(row("a", snapshot));
    expect(Object.keys(record)).toEqual([
      "id",
      "clerkUserId",
      "name",
      "locked",
      "createdAt",
      "updatedAt",
      "opens",
      "summary",
      "design",
    ]);
    expect(record.id).toBe("a");
    expect(record.clerkUserId).toBe("user_test_owner");
    expect(record.name).toBe("Board a");
    expect(record.locked).toBe(false);
    expect(record.createdAt).toBe(CREATED.toISOString());
    expect(record.updatedAt).toBe(UPDATED.toISOString());
    expect(record.opens).toBe(true);
    const expected = rackBoardFigures(parseSnapshot(snapshot)).summary;
    expect(record.summary).toEqual({
      lengthMm: expected.length,
      widthMm: expected.widePointWidth,
      centerThicknessMm: expected.centerThickness,
      litres: expected.volumeLitres,
    });
    expect(record.summary!.lengthMm).toBe(FIELDS.outline.length);
    for (const value of Object.values(record.summary!)) expect(Number.isFinite(value)).toBe(true);
    expect(record.summary!.litres).toBeGreaterThan(0);
  });

  it("opens a hand-set board (no blank) with its own summary", () => {
    const snapshot = stored({ ...FIELDS, blank: null });
    const record = boardExportRecord(row("hand", snapshot));
    expect(record.opens).toBe(true);
    const expected = rackBoardFigures(parseSnapshot(snapshot)).summary;
    expect(record.summary!.litres).toBe(expected.volumeLitres);
    expect(record.summary!.lengthMm).toBe(expected.length);
  });

  it("keeps a board that does not open, with opens false and no summary", () => {
    const wrong = { version: 5, design: "not a board" };
    const crafted = stored({ ...FIELDS, outline: { ...FIELDS.outline, length: mm(500) } });
    for (const snapshot of [wrong, crafted]) {
      const record = boardExportRecord(row("bad", snapshot, true));
      expect(record.opens).toBe(false);
      expect(record.summary).toBeNull();
      expect(record.id).toBe("bad");
      expect(record.clerkUserId).toBe("user_test_owner");
      expect(record.name).toBe("Board bad");
      expect(record.createdAt).toBe(CREATED.toISOString());
      expect(record.updatedAt).toBe(UPDATED.toISOString());
      expect(record.locked).toBe(true);
      expect(record.design).toBe(snapshot);
    }
  });

  it("exports the stored design itself, as `design`, and leaves it unchanged", () => {
    const snapshot = stored(FIELDS);
    const before = structuredClone(snapshot);
    const record = boardExportRecord(row("a", snapshot));
    expect(record.design).toBe(snapshot);
    expect(snapshot).toEqual(before);
  });

  it("reads locked true as true, and locked false or null as false", () => {
    const snapshot = stored(FIELDS);
    expect(boardExportRecord(row("a", snapshot, true)).locked).toBe(true);
    expect(boardExportRecord(row("a", snapshot, false)).locked).toBe(false);
    expect(boardExportRecord(row("a", snapshot, null)).locked).toBe(false);
  });
});

describe("boardExportFile", () => {
  const exportedAt = new Date(Date.UTC(2026, 10, 30, 12, 0, 0));

  it("counts every board and the ones that open, in the rows' order", () => {
    const good = stored(FIELDS);
    const file = boardExportFile(
      [row("first", good), row("second", { version: 5, design: "not a board" }), row("third", good)],
      exportedAt,
    );
    expect(file.boardCount).toBe(3);
    expect(file.openCount).toBe(2);
    expect(file.boards.map((board) => board.id)).toEqual(["first", "second", "third"]);
    expect(file.exportedAt).toBe(exportedAt.toISOString());
    expect(file.about.length).toBeGreaterThan(0);
    expect(file.about).toContain("millimetres");
    expect(file.about).toContain("litres");
  });

  it("is an empty list with zero counts when there are no boards", () => {
    const file = boardExportFile([], exportedAt);
    expect(file.boardCount).toBe(0);
    expect(file.openCount).toBe(0);
    expect(file.boards).toEqual([]);
  });

  it("is a file Import my designs accepts: the boards that open are read, the one that does not is listed (fast 223)", () => {
    const good = stored(FIELDS);
    const ids = ["0b9c3f7e-1d2a-4c5b-8e6f-7a8b9c0d1e2f", "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f", "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a"];
    const file = boardExportFile(
      [row(ids[0], good), row(ids[1], { version: 5, design: "not a board" }), row(ids[2], good)],
      exportedAt,
    );
    expect(file.fileVersion).toBe(1);
    const read = readDesignsFileText(`${JSON.stringify(file, null, 2)}\n`, {});
    if (!read.ok) throw new Error(`refused: ${read.problem}`);
    expect(read.boards.map((board) => board.id)).toEqual([ids[0], ids[2]]);
    expect(read.boards.map((board) => board.name)).toEqual([`Board ${ids[0]}`, `Board ${ids[2]}`]);
    expect(read.unreadable).toHaveLength(1);
  });

  it("loses nothing when written out as JSON", () => {
    const good = stored(FIELDS);
    const file = boardExportFile([row("a", good, true), row("b", { version: 5, design: "x" })], exportedAt);
    expect(JSON.parse(JSON.stringify(file))).toEqual(file);
  });
});

describe("the export's private default location", () => {
  it("names the file with the Mac's local date and time, zero-padded", () => {
    expect(defaultExportFileName(new Date(2026, 10, 30, 14, 5))).toBe("saved-boards-2026-11-30-1405.json");
    expect(defaultExportFileName(new Date(2027, 0, 2, 9, 7))).toBe("saved-boards-2027-01-02-0907.json");
  });

  it("goes in a folder git ignores", () => {
    expect(BOARD_EXPORT_DIR).toBe("board-exports");
    const lines = readFileSync(path.join(process.cwd(), ".gitignore"), "utf8").split(/\r?\n/);
    expect(lines).toContain("/board-exports/");
  });
});
