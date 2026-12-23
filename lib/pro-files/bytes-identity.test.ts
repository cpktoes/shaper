import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DXF_MIME, STEP_MIME } from "@/components/download";
import { cadDxf, cadStep } from "@/lib/export/cad-files";
import { designSurface } from "@/lib/export/design-surface";
import { phase16SurfaceBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "@/lib/geometry/__fixtures__/phase17-channel-boards";
import { boardFileStem } from "@/lib/models/board-file";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { dxfFile, stepFile, stepStamp } from "./cad-files";
import { proFileName } from "./protocol";

/**
 * The server's files are the browser's files (Phase 26, the consistency edge; T-26-16): a shop may already have cut a
 * board from a file the browser made, so the file the server makes for the same board must be that file, to the byte.
 *
 * The browser's digests were recorded by `scripts/extract-phase26-file-digests.ts` before the browser's own way is
 * removed. That script writes the design store's and the 3D page's derivation out line for line and calls the writers
 * as the page called them; it never calls a builder under `lib/pro-files/` nor the shared chain. The server reaches the
 * same surface through `designSurface`. Two roads, written separately, held to one answer here.
 *
 * If a row fails, the server's file is not the browser's file: find which road is wrong. The fixture is never edited
 * by hand and never regenerated to make a row pass.
 */

interface StepDigest {
  label: string;
  name: string;
  stamp: string;
  bytes: number;
  sha256: string;
  sections: number;
}

interface DxfDigest {
  label: string;
  name: string;
  bytes: number;
  sha256: string;
  slices: number;
  faces: number;
}

const RECORDED = JSON.parse(readFileSync(new URL("./__fixtures__/browser-file-digests.json", import.meta.url), "utf8")) as {
  step: StepDigest[];
  dxf: DxfDigest[];
};

const BOARDS = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];

/** Every eighth board of the 151, in fixture order: the 19 the STEP and the 3D .dxf are recorded for. */
const EVERY_EIGHTH = BOARDS.filter((_, index) => index % 8 === 0).map((board) => board.label);

/** The board as the route hands it to a builder: read through the save's own validator, named after its label. */
function sent(label: string): DesignSnapshotFields {
  const found = BOARDS.find((candidate) => candidate.label === label);
  if (!found) throw new Error(`no fixture board ${label}`);
  return parseSnapshot(buildSnapshot({ ...found.fields, boardName: label } as DesignSnapshotFields));
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

describe("what was recorded from the browser", () => {
  it("is every eighth of the 151 fixture boards, 19 in all, for the STEP and for the 3D .dxf", () => {
    expect(BOARDS).toHaveLength(151);
    expect(EVERY_EIGHTH).toHaveLength(19);
    expect(RECORDED.step.map((row) => row.label)).toEqual(EVERY_EIGHTH);
    expect(RECORDED.dxf.map((row) => row.label)).toEqual(EVERY_EIGHTH);
  });

  it("every digest is a real SHA-256 of a real file: megabytes long, with the writer's counts beside it", () => {
    for (const row of RECORDED.step) {
      expect(row.sha256, row.label).toMatch(/^[0-9a-f]{64}$/);
      expect(row.bytes, row.label).toBeGreaterThan(5_000_000);
      expect(row.sections, row.label).toBeGreaterThan(100);
    }
    for (const row of RECORDED.dxf) {
      expect(row.sha256, row.label).toMatch(/^[0-9a-f]{64}$/);
      expect(row.bytes, row.label).toBeGreaterThan(5_000_000);
      expect(row.slices, row.label).toBeGreaterThan(10);
      expect(row.faces, row.label).toBeGreaterThan(10_000);
    }
    // No two boards were recorded as one file by accident.
    expect(new Set(RECORDED.step.map((row) => row.sha256)).size).toBe(19);
    expect(new Set(RECORDED.dxf.map((row) => row.sha256)).size).toBe(19);
  });

  it("every STEP was recorded with the one fixed time", () => {
    const stamps = new Set(RECORDED.step.map((row) => row.stamp));
    expect(stamps.size).toBe(1);
    expect([...stamps][0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  });
});

describe("the server's STEP file is the browser's", () => {
  it("all 19 boards: the same bytes, the same name, the same count of cross-sections", () => {
    const differing: string[] = [];
    for (const row of RECORDED.step) {
      const file = stepFile(sent(row.label), row.stamp);
      if (file.bytes.byteLength !== row.bytes || sha256(file.bytes) !== row.sha256) differing.push(`${row.label}: bytes`);
      // One name, three ways: the builder's, the writer's own (recorded), and the one rule the page reads.
      if (file.fileName !== row.name) differing.push(`${row.label}: named ${file.fileName}, the writer named it ${row.name}`);
      if (file.fileName !== proFileName("step", row.label)) differing.push(`${row.label}: proFileName gives ${proFileName("step", row.label)}`);
      if (file.counts.length !== 1 || file.counts[0] !== row.sections) differing.push(`${row.label}: counts ${file.counts.join(",")}`);
      if (file.mime !== STEP_MIME) differing.push(`${row.label}: type ${file.mime}`);
    }
    expect(differing).toEqual([]);
  }, 600_000);
});

describe("the server's 3D .dxf is the browser's", () => {
  it("all 19 boards: the same bytes, the same name, the same counts of slices and faces", () => {
    const differing: string[] = [];
    for (const row of RECORDED.dxf) {
      const file = dxfFile(sent(row.label));
      if (file.bytes.byteLength !== row.bytes || sha256(file.bytes) !== row.sha256) differing.push(`${row.label}: bytes`);
      if (file.fileName !== row.name) differing.push(`${row.label}: named ${file.fileName}, the writer named it ${row.name}`);
      if (file.fileName !== proFileName("dxf", row.label)) differing.push(`${row.label}: proFileName gives ${proFileName("dxf", row.label)}`);
      if (file.counts.length !== 2 || file.counts[0] !== row.slices || file.counts[1] !== row.faces) differing.push(`${row.label}: counts ${file.counts.join(",")}`);
      if (file.mime !== DXF_MIME) differing.push(`${row.label}: type ${file.mime}`);
    }
    expect(differing).toEqual([]);
  }, 600_000);
});

describe("the two CAD builders", () => {
  const fields = sent("fish|pin|hard");
  const named = { ...fields, boardName: `Fish 5'10"` };

  it("name each file as the writer names it and as the page expects it", () => {
    const surface = designSurface(named).surface;
    const step = stepFile(named, "2026-12-23T10:09:34");
    expect(step.fileName).toBe("Fish 5'10.step");
    expect(step.fileName).toBe(cadStep(surface, named.boardName).name);
    expect(step.fileName).toBe(proFileName("step", named.boardName));
    expect(step.fileName).toBe(`${boardFileStem(named.boardName)}.step`);

    const dxf = dxfFile(named);
    expect(dxf.fileName).toBe("Fish 5'10-3d.dxf");
    expect(dxf.fileName).toBe(cadDxf(surface, named.boardName).name);
    expect(dxf.fileName).toBe(proFileName("dxf", named.boardName));
  }, 120_000);

  it("the server's STEP differs from the one the browser saved in one thing only: the time in its header", () => {
    const stamp = "2031-04-05T06:07:08";
    const server = new TextDecoder().decode(stepFile(named, stamp).bytes);
    // The browser's own call: the writer with no time handed to it, which writes its fixed one.
    const browser = new TextDecoder().decode(cadStep(designSurface(named).surface, named.boardName).data);
    expect(server).not.toBe(browser);
    const serverLines = server.split("\n");
    const browserLines = browser.split("\n");
    expect(serverLines).toHaveLength(browserLines.length);
    const changed = serverLines.flatMap((line, index) => (line === browserLines[index] ? [] : [index]));
    expect(changed).toHaveLength(1);
    expect(serverLines[changed[0]]).toMatch(/^FILE_NAME\(/);
    expect(serverLines[changed[0]]).toContain(`'${stamp}'`);
    expect(serverLines[changed[0]].replace(stamp, "")).toBe(browserLines[changed[0]].replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, ""));
  }, 120_000);

  it("the same board at the same time is the same bytes", () => {
    const once = stepFile(fields, "2026-12-23T10:09:34");
    const again = stepFile(fields, "2026-12-23T10:09:34");
    expect(Buffer.from(once.bytes).equals(Buffer.from(again.bytes))).toBe(true);
    expect(Buffer.from(dxfFile(fields).bytes).equals(Buffer.from(dxfFile(fields).bytes))).toBe(true);
  }, 120_000);

  it("a request's time is written as a date and a time of day to the second", () => {
    expect(stepStamp(Date.UTC(2026, 11, 23, 10, 9, 34, 567))).toBe("2026-12-23T10:09:34");
    expect(stepStamp(0)).toBe("1970-01-01T00:00:00");
  });

  it("anything that is not a plain time is refused before a file is written", () => {
    for (const bad of ["", "now", "2026-12-23", "2026-12-23T10:09:34Z", "2026-12-23T10:09:34'),('x"]) {
      expect(() => stepFile(fields, bad), JSON.stringify(bad)).toThrow();
    }
  });

  it("an unnamed board still gets a file name", () => {
    const unnamed = { ...fields, boardName: "" };
    expect(dxfFile(unnamed).fileName).toBe(proFileName("dxf", ""));
    expect(dxfFile(unnamed).fileName).toMatch(/-3d\.dxf$/);
    expect(stepFile(unnamed, "2026-12-23T10:09:34").fileName).toBe(proFileName("step", ""));
  }, 120_000);
});
