import { describe, expect, it } from "vitest";
import { phase16SurfaceBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "@/lib/geometry/__fixtures__/phase17-channel-boards";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { PRO_FILE_BODY_MAX_BYTES, PRO_FILE_FIELDS } from "./protocol";
import { isSameSiteRequest, readProFileRequest } from "./request";

/**
 * Reading a tap's request (Phase 26, D-05, D-06; T-26-02, T-26-04, T-26-12). Every row is a real `Request`, read the way
 * the route reads one.
 */

const URL_HERE = "https://www.shaperassistant.com/api/pro-files";
const TOKEN = "0123456789abcdef";
const FORM = "application/x-www-form-urlencoded";

function formBody(fields: Record<string, string>): string {
  return new URLSearchParams(fields).toString();
}

const GOOD = { kind: "long-sheet", system: "imperial", token: TOKEN, payload: JSON.stringify({ boardName: "Fish" }) };

function post(body: string, headers: Record<string, string> = { "content-type": FORM }): Request {
  return new Request(URL_HERE, { method: "POST", body, headers });
}

/** A request whose body arrives in pieces and names no length. */
function streamed(body: string, pieceBytes = 1024): Request {
  const bytes = new TextEncoder().encode(body);
  let at = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (at >= bytes.byteLength) return controller.close();
      controller.enqueue(bytes.subarray(at, Math.min(at + pieceBytes, bytes.byteLength)));
      at += pieceBytes;
    },
  });
  return new Request(URL_HERE, {
    method: "POST",
    body: stream,
    headers: { "content-type": FORM },
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}

describe("readProFileRequest", () => {
  it("a good body gives the four values", async () => {
    const read = await readProFileRequest(post(formBody(GOOD)));
    expect(read).toEqual({ ok: true, fields: { kind: "long-sheet", system: "imperial", token: TOKEN, payload: { boardName: "Fish" } } });
  });

  it("a good body with the charset named in its content type is read the same", async () => {
    const read = await readProFileRequest(post(formBody(GOOD), { "content-type": `${FORM}; charset=UTF-8` }));
    expect(read.ok).toBe(true);
  });

  it("extra fields are never read: logo, brandLogo and tier change nothing (D-06)", async () => {
    const plain = await readProFileRequest(post(formBody(GOOD)));
    const loaded = await readProFileRequest(
      post(formBody({ ...GOOD, logo: "data:image/png;base64,AAAA", brandLogo: "data:image/png;base64,BBBB", tier: "high", userId: "user_someone" })),
    );
    expect(loaded).toEqual(plain);
    expect(loaded.ok && Object.keys(loaded.fields).sort()).toEqual(["kind", "payload", "system", "token"]);
  });

  it("a body one byte over the limit by its own Content-Length is refused 413 before it is read", async () => {
    const request = post(formBody(GOOD), { "content-type": FORM, "content-length": String(PRO_FILE_BODY_MAX_BYTES + 1) });
    expect(await readProFileRequest(request)).toEqual({ ok: false, status: 413, token: null });
    // Nothing was read: the body is still there.
    expect(request.bodyUsed).toBe(false);
  });

  it("a body exactly at the limit by its Content-Length is read", async () => {
    const read = await readProFileRequest(post(formBody(GOOD), { "content-type": FORM, "content-length": String(PRO_FILE_BODY_MAX_BYTES) }));
    expect(read.ok).toBe(true);
  });

  it("a streamed body with no length is refused 413 the moment it passes the limit", async () => {
    const pad = "x".repeat(PRO_FILE_BODY_MAX_BYTES);
    const body = formBody({ ...GOOD, payload: JSON.stringify({ boardName: pad }) });
    expect(new TextEncoder().encode(body).byteLength).toBeGreaterThan(PRO_FILE_BODY_MAX_BYTES);
    expect(await readProFileRequest(streamed(body))).toEqual({ ok: false, status: 413, token: null });
  });

  it("a streamed body exactly at the limit is read, and one byte more is not", async () => {
    const base = formBody({ ...GOOD, payload: JSON.stringify({ boardName: "" }) });
    const room = PRO_FILE_BODY_MAX_BYTES - new TextEncoder().encode(base).byteLength;
    const atLimit = formBody({ ...GOOD, payload: JSON.stringify({ boardName: "x".repeat(room) }) });
    expect(new TextEncoder().encode(atLimit).byteLength).toBe(PRO_FILE_BODY_MAX_BYTES);
    expect((await readProFileRequest(streamed(atLimit))).ok).toBe(true);
    const over = formBody({ ...GOOD, payload: JSON.stringify({ boardName: "x".repeat(room + 1) }) });
    expect(await readProFileRequest(streamed(over))).toEqual({ ok: false, status: 413, token: null });
  });

  it.each([
    ["JSON", "application/json"],
    ["a multipart form", "multipart/form-data; boundary=x"],
    ["plain text", "text/plain"],
  ])("a body sent as %s is refused 400", async (_name, contentType) => {
    expect(await readProFileRequest(post(formBody(GOOD), { "content-type": contentType }))).toEqual({ ok: false, status: 400, token: null });
  });

  it("a body with no content type is refused 400", async () => {
    const request = new Request(URL_HERE, { method: "POST", body: new TextEncoder().encode(formBody(GOOD)) });
    expect(await readProFileRequest(request)).toEqual({ ok: false, status: 400, token: null });
  });

  it.each([
    ["no token", { ...GOOD, token: "" }],
    ["a token of the wrong length", { ...GOOD, token: "0123" }],
    ["a token in capitals", { ...GOOD, token: "0123456789ABCDEF" }],
    ["a token that tries to write a second cookie", { ...GOOD, token: "0123456789abcde;" }],
  ])("%s is refused 400, and no cookie can be named for it", async (_name, fields) => {
    expect(await readProFileRequest(post(formBody(fields)))).toEqual({ ok: false, status: 400, token: null });
  });

  it("a missing token is refused 400", async () => {
    const { kind, system, payload } = GOOD;
    expect(await readProFileRequest(post(formBody({ kind, system, payload })))).toEqual({ ok: false, status: 400, token: null });
  });

  it.each([
    ["an unknown kind", { ...GOOD, kind: "zip" }],
    ["a kind in capitals", { ...GOOD, kind: "STEP" }],
    ["an empty kind", { ...GOOD, kind: "" }],
    ["a bad system", { ...GOOD, system: "furlongs" }],
    ["an empty system", { ...GOOD, system: "" }],
    ["settings that are not JSON", { ...GOOD, payload: "{not json" }],
    ["empty settings", { ...GOOD, payload: "" }],
  ])("%s is refused 400, with the token so the page can be told", async (_name, fields) => {
    expect(await readProFileRequest(post(formBody(fields)))).toEqual({ ok: false, status: 400, token: TOKEN });
  });

  it("missing settings are refused 400", async () => {
    const { kind, system, token } = GOOD;
    expect(await readProFileRequest(post(formBody({ kind, system, token })))).toEqual({ ok: false, status: 400, token: TOKEN });
  });

  it("the kind and the system are checked before the settings are parsed", async () => {
    // Settings that would throw on parse are never reached when the kind is wrong: the answer is the kind's refusal.
    const read = await readProFileRequest(post(formBody({ ...GOOD, kind: "zip", payload: "{not json" })));
    expect(read).toEqual({ ok: false, status: 400, token: TOKEN });
  });

  it("an empty body is refused 400", async () => {
    expect(await readProFileRequest(post(""))).toEqual({ ok: false, status: 400, token: null });
  });

  it("reads the four names of PRO_FILE_FIELDS", async () => {
    const read = await readProFileRequest(
      post(
        formBody({
          [PRO_FILE_FIELDS.kind]: "brd",
          [PRO_FILE_FIELDS.system]: "metric",
          [PRO_FILE_FIELDS.token]: TOKEN,
          [PRO_FILE_FIELDS.payload]: "[1,2]",
        }),
      ),
    );
    expect(read).toEqual({ ok: true, fields: { kind: "brd", system: "metric", token: TOKEN, payload: [1, 2] } });
  });
});

describe("the size limit against real boards", () => {
  it("every fixture board's request is under half of the limit", () => {
    const boards = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];
    expect(boards).toHaveLength(151);
    let largest = 0;
    for (const { label, fields } of boards) {
      // What the page sends: the whole board as a save holds it, named.
      const sent = parseSnapshot(buildSnapshot({ ...fields, boardName: label } as DesignSnapshotFields));
      const body = formBody({ kind: "long-sheet", system: "imperial", token: TOKEN, payload: JSON.stringify(sent) });
      const bytes = new TextEncoder().encode(body).byteLength;
      largest = Math.max(largest, bytes);
      expect(bytes, label).toBeLessThan(PRO_FILE_BODY_MAX_BYTES / 2);
    }
    // A real board is far from empty: the row above is not passing on nothing.
    expect(largest).toBeGreaterThan(4_000);
  });
});

describe("isSameSiteRequest", () => {
  const request = (headers: Record<string, string>) => new Request(URL_HERE, { method: "POST", headers });

  it("a browser request from this site's own page passes", () => {
    expect(isSameSiteRequest(request({ "sec-fetch-site": "same-origin" }))).toBe(true);
  });

  it.each(["cross-site", "same-site", "none", ""])("a browser request marked %s is refused", (site) => {
    expect(isSameSiteRequest(request({ "sec-fetch-site": site }))).toBe(false);
  });

  it("Sec-Fetch-Site decides when both headers are there", () => {
    expect(isSameSiteRequest(request({ "sec-fetch-site": "cross-site", origin: "https://www.shaperassistant.com" }))).toBe(false);
    expect(isSameSiteRequest(request({ "sec-fetch-site": "same-origin", origin: "https://elsewhere.example" }))).toBe(true);
  });

  it("with no Sec-Fetch-Site, the Origin must be this server's own", () => {
    expect(isSameSiteRequest(request({ origin: "https://www.shaperassistant.com" }))).toBe(true);
    expect(isSameSiteRequest(request({ origin: "https://elsewhere.example" }))).toBe(false);
    expect(isSameSiteRequest(request({ origin: "http://www.shaperassistant.com" }))).toBe(false);
    expect(isSameSiteRequest(request({ origin: "https://www.shaperassistant.com:8443" }))).toBe(false);
    expect(isSameSiteRequest(request({ origin: "null" }))).toBe(false);
  });

  it("a request with neither header is a script outside a browser, and passes", () => {
    expect(isSameSiteRequest(request({}))).toBe(true);
  });
});
