import { expect, test, type APIResponse, type Page } from "@playwright/test";
import { DXF_MIME, STEP_MIME } from "../components/download";
import { unscrambleBrd } from "../lib/export/brd-scramble";
import { readBrdText } from "../lib/export/brd-read-client";
import { CNC_LAYERS } from "../lib/export/cnc-files";
import { designSurface } from "../lib/export/design-surface";
import { DXF_MILLIMETRES, readDxf } from "../lib/export/dxf";
import { readStep, STEP_SCHEMA } from "../lib/export/step";
import { DEFAULT_BOTTOM, pickCut, startingChannels, type BoardBottom } from "../lib/geometry/bottom";
import { inchesToMm } from "../lib/geometry/units";
import { boardFileStem } from "../lib/models/board-file";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "../lib/models/design-snapshot";
import { BRD_MIME, brdProFile } from "../lib/pro-files/brd-file";
import { PRO_FILE_ROUTE, proFileName, type ProFileKind } from "../lib/pro-files/protocol";
import { brandStandIn } from "./helpers/brand";
import { becomeNewVisitor, freshToken, presetBoard, proFileForm, resultCookieOf } from "./helpers/pro-files";

/**
 * Every Pro file, asked of the route itself (Phase 26, SRV-01): the STEP file, the 3D .dxf and the .brd join the One
 * Long Sheet behind `POST /api/pro-files`, each made by the server from the board the request carries.
 *
 * No screen is involved: the 3D page still makes its own files until plan 26-05 moves its buttons over. Each test
 * speaks to the route directly, as its own fresh visitor, so no test's files count against another's 25 an hour. The
 * boards are the presets' own fields, shaped the way the page sends a board.
 *
 * A Pro shaper is played with the dev-only brand stand-in (`brandStandIn`: `wide` is a Pro shaper; no cookie is a
 * signed-out visitor on the free app). Every file that comes back is read with the writer's own reader, so nothing
 * here is typed twice.
 *
 * Desktop only: a request sent from outside the page is the same on every project.
 */

/** Vercel's limit on an answer that is not streamed: 4.5 MB. */
const VERCEL_UNSTREAMED_LIMIT_BYTES = 4.5 * 1024 * 1024;

/** How long one answer may take on the suite's development server: it compiles the route on the first ask. */
const ANSWER_MS = 180_000;

/** Asks the route for one file as the visitor at `address`. A refusal is an answer to read, never a failure. */
function ask(page: Page, address: string, kind: ProFileKind, token: string, board: DesignSnapshotFields): Promise<APIResponse> {
  return page.request.post(PRO_FILE_ROUTE, {
    data: proFileForm({ kind, token, payload: board }),
    headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": address },
    failOnStatusCode: false,
    timeout: ANSWER_MS,
  });
}

/**
 * The largest board the app makes: the Longboard, hand-set, 12'0" long and 31" wide, with a Teardrop Nose Concave, an
 * Early Double Concave, a Spiral Vee and eight channels, each on its starting numbers.
 */
function largestBoard(): DesignSnapshotFields {
  const base = presetBoard("Longboard", "Twelve Foot Log");
  const sized: DesignSnapshotFields = {
    ...base,
    blank: null,
    outline: { ...base.outline, length: inchesToMm(144), widePointWidth: inchesToMm(31) },
  };
  const { board } = designSurface(sized);
  let bottom: BoardBottom = structuredClone(DEFAULT_BOTTOM);
  bottom = pickCut(bottom, "nose", "Teardrop Nose Concave", board);
  bottom = pickCut(bottom, "center", "Early Double Concave", board);
  bottom = pickCut(bottom, "tail", "Spiral Vee", board);
  return { ...sized, bottom: { ...bottom, channels: startingChannels(8, board, bottom.channels) } };
}

/** A saved STEP, held to the checks `e2e/pro-files.spec.ts` makes on the file the 3D page saves today. */
function checkStep(bytes: Buffer) {
  const back = readStep(new TextDecoder().decode(bytes));
  expect(back.solids).toBe(1);
  expect(back.shells).toBe(1);
  expect(back.unitMm).toBe(true);
  expect(back.schema).toBe(STEP_SCHEMA);
  expect(back.sectionCount).not.toBeNull();
  // Every edge tells a CAD program where it sits on its two faces: its two pcurves, one on each face.
  expect(back.edgePcurves.edges).toBeGreaterThan(0);
  expect(back.edgePcurves.otherwise).toBe(0);
  return back;
}

/** A saved 3D .dxf, held to the same checks: millimetres, the four curve layers and MESH, and a mesh. */
function checkDxf(bytes: Buffer) {
  const back = readDxf(new TextDecoder().decode(bytes));
  expect(back.header.$INSUNITS).toBe(String(DXF_MILLIMETRES));
  const layers = new Set([...back.polylines.map((p) => p.layer), ...back.faces.map((f) => f.layer)]);
  expect([...layers].sort()).toEqual(
    [CNC_LAYERS.outline, CNC_LAYERS.deck, CNC_LAYERS.bottom, CNC_LAYERS.slices, CNC_LAYERS.mesh].sort(),
  );
  expect(back.faces.length).toBeGreaterThan(0);
  const slices = new Set(back.polylines.filter((p) => p.layer === CNC_LAYERS.slices).map((p) => p.points[0][0].toFixed(3))).size;
  return { slices, faces: back.faces.length };
}

/** What every made file's answer carries: 200, its type, its name as an attachment, never cached, and no length. */
function expectFile(response: APIResponse, mime: string, fileName: string) {
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers["content-type"]).toBe(mime);
  expect(headers["content-disposition"]).toContain(`filename="${fileName}"`);
  expect(headers["cache-control"]).toBe("no-store");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  // Streamed: the answer names no length, which is what lets a file past 4.5 MB through Vercel.
  expect(headers["content-length"]).toBeUndefined();
}

test.beforeEach(async ({}, info) => {
  test.skip(info.project.name !== "desktop", "the route is asked directly, with no screen: one project is enough");
  test.setTimeout(420_000);
});

test.describe("every Pro file through the route", () => {
  test("a Pro shaper's Shortboard: the STEP file is one whole solid, named for the board, its count the file's own", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    await brandStandIn(page, "wide");
    const board = presetBoard("Shortboard", "Shortboard");

    const token = freshToken();
    const response = await ask(page, address, "step", token, board);
    expectFile(response, STEP_MIME, "Shortboard.step");
    expect(proFileName("step", board.boardName)).toBe("Shortboard.step");
    const back = checkStep(await response.body());
    // The answer's one count is the number of cross-sections read back from the file itself.
    expect(resultCookieOf(response, token)).toBe(`ok:${back.sectionCount}`);
  });

  test("a Pro shaper's Shortboard: the 3D .dxf carries the wireframe and the mesh, its two counts the file's own", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    await brandStandIn(page, "wide");
    const board = presetBoard("Shortboard", "Shortboard");

    const token = freshToken();
    const response = await ask(page, address, "dxf", token, board);
    expectFile(response, DXF_MIME, "Shortboard-3d.dxf");
    expect(proFileName("dxf", board.boardName)).toBe("Shortboard-3d.dxf");
    const { slices, faces } = checkDxf(await response.body());
    // Slices, then faces: both counted from the file that arrived.
    expect(resultCookieOf(response, token)).toBe(`ok:${slices}:${faces}`);
  });

  test("a Pro shaper's Shortboard: the .brd is byte for byte the file the server's own builder makes", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    await brandStandIn(page, "wide");
    const board = presetBoard("Shortboard", "Shortboard");

    const token = freshToken();
    const response = await ask(page, address, "brd", token, board);
    expectFile(response, BRD_MIME, "Shortboard.brd");
    const body = await response.body();
    // The builder, run here in the test's own process on the board as the route checks it (the save's own reader).
    const own = brdProFile(parseSnapshot(buildSnapshot(board)));
    expect(own.fileName).toBe("Shortboard.brd");
    expect(body.byteLength).toBe(own.bytes.byteLength);
    expect(body.equals(Buffer.from(own.bytes))).toBe(true);
    expect(resultCookieOf(response, token)).toBe(`ok:${own.counts[0]}`);
    // And it is a board file a program can open: it unlocks and reads back, with its two empty ends.
    const read = readBrdText(unscrambleBrd(new Uint8Array(body)));
    expect(read.sections.length).toBe(own.counts[0] + 2);
  });

  test("the largest board, 12'0\" by 31\" with every bottom cut and eight channels: its STEP and its 3D .dxf each arrive whole, past 4.5 MB", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    await brandStandIn(page, "wide");
    const board = largestBoard();
    expect(board.outline.length).toBe(inchesToMm(144));
    expect(board.outline.widePointWidth).toBe(inchesToMm(31));
    expect(board.bottom?.channels.count).toBe(8);

    const stepToken = freshToken();
    const step = await ask(page, address, "step", stepToken, board);
    expectFile(step, STEP_MIME, "Twelve Foot Log.step");
    const stepBody = await step.body();
    expect(stepBody.byteLength).toBeGreaterThan(VERCEL_UNSTREAMED_LIMIT_BYTES);
    // It reads to its end and parses: the last line is the file's own closing line.
    expect(stepBody.subarray(stepBody.byteLength - 18).toString("latin1")).toBe("END-ISO-10303-21;\n");
    const solid = checkStep(stepBody);
    expect(resultCookieOf(step, stepToken)).toBe(`ok:${solid.sectionCount}`);

    const dxfToken = freshToken();
    const dxf = await ask(page, address, "dxf", dxfToken, board);
    expectFile(dxf, DXF_MIME, "Twelve Foot Log-3d.dxf");
    const dxfBody = await dxf.body();
    expect(dxfBody.byteLength).toBeGreaterThan(VERCEL_UNSTREAMED_LIMIT_BYTES);
    expect(dxfBody.subarray(dxfBody.byteLength - 16).toString("latin1")).toMatch(/EOF\s*$/);
    const mesh = checkDxf(dxfBody);
    expect(mesh.faces).toBeGreaterThan(100_000);
    expect(resultCookieOf(dxf, dxfToken)).toBe(`ok:${mesh.slices}:${mesh.faces}`);
  });

  test("a signed-out visitor gets the .brd and nothing else: the STEP, the 3D .dxf and the long sheet each ask them to sign in (D-07)", async ({ page }) => {
    // No stand-in: a signed-out visitor on the free app, with the go-live switch off, as the site is today.
    const address = await becomeNewVisitor(page);
    const board = presetBoard("Fish", "Fish");

    const brdToken = freshToken();
    const brd = await ask(page, address, "brd", brdToken, board);
    expectFile(brd, BRD_MIME, "Fish.brd");
    const brdBody = await brd.body();
    const read = readBrdText(unscrambleBrd(new Uint8Array(brdBody)));
    expect(read.sections.length).toBeGreaterThan(10);
    expect(resultCookieOf(brd, brdToken)).toBe(`ok:${read.sections.length - 2}`);

    for (const kind of ["step", "dxf", "long-sheet"] as const) {
      const token = freshToken();
      const refused = await ask(page, address, kind, token, board);
      expect(refused.status(), kind).toBe(401);
      expect(resultCookieOf(refused, token), kind).toBe("err:signin");
      // No file came with the refusal: no attachment, and a body of a few plain words.
      expect(refused.headers()["content-disposition"], kind).toBeUndefined();
      expect((await refused.body()).byteLength, kind).toBeLessThan(200);
    }
  });

  test("a board named with an apostrophe, an accent and an emoji: the answer names the file twice, plainly and in full", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    const name = "Kai's Niño 🤙";
    const board = presetBoard("Shortboard", name);

    const token = freshToken();
    const response = await ask(page, address, "brd", token, board);
    expect(response.status()).toBe(200);
    expect(resultCookieOf(response, token)).toMatch(/^ok:\d+$/);

    const disposition = response.headers()["content-disposition"];
    expect(disposition).toBeDefined();
    // The whole header is plain ASCII: a header that held anything else would have made the server throw.
    expect(disposition).toMatch(/^[\x20-\x7e]+$/);
    const plain = /filename="([^"]*)"/.exec(disposition);
    const encoded = /filename\*=UTF-8''(\S+)$/.exec(disposition);
    expect(plain).not.toBeNull();
    expect(encoded).not.toBeNull();
    // The plain copy keeps the apostrophe and puts an underscore where a letter is not plain ASCII.
    expect(plain![1]).toMatch(/^Kai's Ni_o _+\.brd$/);
    // The encoded one decodes to the board's own name with its ending, apostrophe, accent and emoji intact.
    expect(encoded![1]).not.toContain("'");
    expect(decodeURIComponent(encoded![1])).toBe(`${boardFileStem(name)}.brd`);
    expect(decodeURIComponent(encoded![1])).toBe("Kai's Niño 🤙.brd");
    expect(decodeURIComponent(encoded![1])).toBe(proFileName("brd", name));
  });
});
