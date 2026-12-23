import { describe, expect, it } from "vitest";
import { DXF_MIME, STEP_MIME } from "@/components/download";
import { designSurface } from "@/lib/export/design-surface";
import { readStep } from "@/lib/export/step";
import { phase16SurfaceBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { DEFAULT_BOTTOM, pickCut, startingChannels, type BoardBottom } from "@/lib/geometry/bottom";
import { inchesToMm } from "@/lib/geometry/units";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { buildProFile } from "./builders";
import { dxfFile, stepFile, stepStamp } from "./cad-files";
import { PRO_FILE_BODY_MAX_BYTES, proFileName, type ProFile, type ProFileKind } from "./protocol";
import { serveProFile, type ProFileDeps } from "./serve";

/**
 * The largest board arrives whole (Phase 26, the input edge; T-26-17): a 12'0" by 31" board with a cut in every part of
 * its bottom and eight channels makes a STEP and a 3D .dxf of about 25 MB each. Vercel refuses an answer over 4.5 MB
 * unless it is streamed, so the route streams every file and names no length.
 *
 * This file sends that board through the route's own serving code and reads each answer to its end: the bytes that come
 * out are the writer's bytes, every one, in pieces, with no `Content-Length`. What it cannot prove is Vercel's side of
 * the stream; the founder's Preview look on a 12'0" board (D-18) is that proof.
 */

/** Vercel's limit on an answer that is not streamed: 4.5 MB. */
const VERCEL_UNSTREAMED_LIMIT_BYTES = 4.5 * 1024 * 1024;

/** The route's pieces are 64 KiB (`lib/pro-files/headers.ts`). */
const PIECE_BYTES = 64 * 1024;

const HERE = "https://www.shaperassistant.com/api/pro-files";
const TOKEN = "0123456789abcdef";
const NOW_MS = Date.UTC(2026, 11, 23, 10, 9, 34);

/**
 * The largest board the app makes: the Longboard, hand-set, 12'0" long and 31" wide, with a Teardrop Nose Concave, an
 * Early Double Concave, a Spiral Vee and eight channels, each on its starting numbers (the research's largest case).
 */
function largestBoard(): DesignSnapshotFields {
  const base = phase16SurfaceBoards().find((board) => board.label === "longboard|asis|hard");
  if (!base) throw new Error("no longboard fixture");
  const sized = {
    ...base.fields,
    blank: null,
    outline: { ...base.fields.outline, length: inchesToMm(144), widePointWidth: inchesToMm(31) },
  };
  const { board } = designSurface(sized);
  let bottom: BoardBottom = structuredClone(DEFAULT_BOTTOM);
  bottom = pickCut(bottom, "nose", "Teardrop Nose Concave", board);
  bottom = pickCut(bottom, "center", "Early Double Concave", board);
  bottom = pickCut(bottom, "tail", "Spiral Vee", board);
  bottom = { ...bottom, channels: startingChannels(8, board, bottom.channels) };
  // Through the save's own reader, as the route passes every board.
  return parseSnapshot(buildSnapshot({ ...sized, bottom, boardName: "Twelve Foot Log" } as DesignSnapshotFields));
}

const BOARD = largestBoard();

function ask(kind: ProFileKind): Request {
  const body = new URLSearchParams({ kind, system: "imperial", token: TOKEN, payload: JSON.stringify(BOARD) }).toString();
  return new Request(HERE, {
    method: "POST",
    body,
    headers: { "content-type": "application/x-www-form-urlencoded", "sec-fetch-site": "same-origin" },
  });
}

/**
 * The two CAD builders from the route's own list (`buildProFile`, the list its worker runs), called in this thread, with
 * every outside thing pretended. The worker itself is held to the same bytes in `build-limit.test.ts`.
 */
function deps(counted: string[]): ProFileDeps {
  return {
    // A tier that includes every file.
    resolveEntitlements: async () => ({ userId: "user_whole_file_test", unreadable: false, entitlements: { has: () => true } }),
    resolveBrand: async () => ({ kind: "locked" }),
    carryOverTipStyle: async () => "bottom",
    // A cap that allows.
    capStore: {
      read: async () => ({ used: 0, waitMinutes: null }),
      record: async (_userId, kind) => {
        counted.push(kind);
      },
    },
    visitorCap: { key: () => "unused", peek: () => ({ allowed: true }), record: () => undefined },
    failedBuilds: { allowed: () => true, record: () => undefined },
    builders: {
      step: (input) => buildProFile("step", input),
      dxf: (input) => buildProFile("dxf", input),
    },
    nowMs: () => NOW_MS,
    log: () => undefined,
  };
}

/** Reads an answer's body to its end, piece by piece. */
async function readToTheEnd(response: Response): Promise<{ bytes: Uint8Array; pieces: number[] }> {
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const bytes = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.byteLength, 0));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return { bytes, pieces: chunks.map((chunk) => chunk.byteLength) };
}

function expectWhole(response: Response, read: { bytes: Uint8Array; pieces: number[] }, own: ProFile) {
  expect(response.status).toBe(200);
  // Streamed: no length is named, which is what lets an answer past 4.5 MB through.
  expect(response.headers.get("content-length")).toBeNull();
  expect(read.bytes.byteLength).toBeGreaterThan(VERCEL_UNSTREAMED_LIMIT_BYTES);
  // In pieces of 64 KiB, the last one whatever is left.
  expect(read.pieces.length).toBe(Math.ceil(own.bytes.byteLength / PIECE_BYTES));
  expect(Math.max(...read.pieces)).toBe(PIECE_BYTES);
  // Byte for byte the writer's own output.
  expect(read.bytes.byteLength).toBe(own.bytes.byteLength);
  expect(Buffer.from(read.bytes).equals(Buffer.from(own.bytes))).toBe(true);
}

describe("a 12'0\" by 31\" board with every bottom cut and eight channels", () => {
  it("is the board it says it is, and its request is far under the route's limit", () => {
    expect(BOARD.outline.length).toBe(inchesToMm(144));
    expect(BOARD.outline.widePointWidth).toBe(inchesToMm(31));
    expect(BOARD.blank).toBeNull();
    expect(BOARD.bottom?.nose.name).toBe("Teardrop Nose Concave");
    expect(BOARD.bottom?.center.name).toBe("Early Double Concave");
    expect(BOARD.bottom?.tail.name).toBe("Spiral Vee");
    expect(BOARD.bottom?.channels.count).toBe(8);
    const body = new URLSearchParams({ kind: "dxf", system: "imperial", token: TOKEN, payload: JSON.stringify(BOARD) }).toString();
    expect(Buffer.byteLength(body)).toBeLessThan(PRO_FILE_BODY_MAX_BYTES / 4);
  });

  it("its 3D .dxf, over 4.5 MB, reads back through the route's stream byte for byte, with no Content-Length and both counts in the cookie", async () => {
    const counted: string[] = [];
    const response = await serveProFile(ask("dxf"), deps(counted));
    const read = await readToTheEnd(response);
    const own = dxfFile(BOARD);
    expectWhole(response, read, own);
    expect(response.headers.get("content-type")).toBe(DXF_MIME);
    expect(response.headers.get("content-disposition")).toContain(`filename="${proFileName("dxf", BOARD.boardName)}"`);
    // ok, then the wireframe's slices, then the mesh's faces: the writer's own two counts.
    expect(own.counts).toHaveLength(2);
    expect(own.counts[1]).toBeGreaterThan(100_000);
    expect(response.headers.getSetCookie()).toEqual([
      `pro-file-${TOKEN}=ok:${own.counts[0]}:${own.counts[1]}; Path=/; Max-Age=60; SameSite=Lax; Secure`,
    ]);
    // The file ends as a .dxf ends: nothing was cut off.
    expect(new TextDecoder().decode(read.bytes.subarray(read.bytes.byteLength - 16))).toMatch(/EOF\s*$/);
    expect(counted).toEqual(["dxf"]);
  }, 300_000);

  it("its STEP, over 4.5 MB, reads back through the route's stream byte for byte, stamped with the request's time, with its one count in the cookie", async () => {
    const counted: string[] = [];
    const response = await serveProFile(ask("step"), deps(counted));
    const read = await readToTheEnd(response);
    const own = stepFile(BOARD, stepStamp(NOW_MS));
    expectWhole(response, read, own);
    expect(response.headers.get("content-type")).toBe(STEP_MIME);
    expect(response.headers.get("content-disposition")).toContain(`filename="${proFileName("step", BOARD.boardName)}"`);
    expect(own.counts).toHaveLength(1);
    expect(response.headers.getSetCookie()).toEqual([`pro-file-${TOKEN}=ok:${own.counts[0]}; Path=/; Max-Age=60; SameSite=Lax; Secure`]);
    // What arrived is one whole solid, and its count is the file's own.
    const text = new TextDecoder().decode(read.bytes);
    expect(text).toContain("'2026-12-23T10:09:34'");
    expect(text.endsWith("END-ISO-10303-21;\n")).toBe(true);
    const solid = readStep(text);
    expect(solid.solids).toBe(1);
    expect(solid.shells).toBe(1);
    expect(solid.sectionCount).toBe(own.counts[0]);
    expect(counted).toEqual(["step"]);
  }, 300_000);
});
