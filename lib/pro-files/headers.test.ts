import { describe, expect, it } from "vitest";
import { PRO_FILE_STATUS, contentDisposition, fileResponse, proFileSetCookie, refusal, streamOf } from "./headers";
import { PRO_FILE_ERROR_CODES, proFileName } from "./protocol";

/**
 * The answer's headers (Phase 26; T-26-07, T-26-11): a board's name in a header never breaks the answer, the cookie
 * says only what happened, and a file leaves whole in pieces with no length named.
 */

const TOKEN = "0123456789abcdef";

/** The percent-encoded name out of a disposition header, decoded. */
function decodedName(header: string): string {
  const match = header.match(/filename\*=UTF-8''([^;]+)$/);
  if (!match) throw new Error(`no filename* in ${header}`);
  return decodeURIComponent(match[1]);
}

/** The plain ASCII copy out of a disposition header. */
function asciiName(header: string): string {
  const match = header.match(/filename="([^"]*)"/);
  if (!match) throw new Error(`no filename in ${header}`);
  return match[1];
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<{ bytes: Uint8Array; pieces: number[] }> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return { bytes, pieces: chunks.map((chunk) => chunk.byteLength) };
}

describe("contentDisposition", () => {
  it.each([
    ["an apostrophe", "Fish 5'10-long-sheet.pdf"],
    ["accents", "Planche à Éric-long-sheet.pdf"],
    ["an emoji", "Twin 🏄 fish-long-sheet.pdf"],
    ["200 characters", `${"L".repeat(200)}-long-sheet.pdf`],
    ["parentheses and an asterisk", "Fish (v2)*-long-sheet.pdf"],
    ["a percent sign and a semicolon", "50% rocker; more-long-sheet.pdf"],
    ["Japanese", "サーフボード-long-sheet.pdf"],
  ])("a name with %s gives a header a real Headers accepts, and its encoded part decodes back to the name", (_name, fileName) => {
    const header = contentDisposition(fileName);
    const headers = new Headers();
    expect(() => headers.set("Content-Disposition", header)).not.toThrow();
    expect(headers.get("Content-Disposition")).toBe(header);
    expect(decodedName(header)).toBe(fileName);
    // The whole header is plain printable ASCII.
    expect(header).toMatch(/^[\x20-\x7e]+$/);
    expect(header.startsWith('attachment; filename="')).toBe(true);
  });

  it("the ASCII copy turns every character outside printable ASCII, and the quote and the backslash, into an underscore", () => {
    expect(asciiName(contentDisposition("Fish 5'10.pdf"))).toBe("Fish 5'10.pdf");
    expect(asciiName(contentDisposition("Planche à Éric.pdf"))).toBe("Planche _ _ric.pdf");
    // One underscore per character, an emoji included.
    expect(asciiName(contentDisposition("Twin 🏄 fish.pdf"))).toBe("Twin _ fish.pdf");
    expect(asciiName(contentDisposition('a"b\\c.pdf'))).toBe("a_b_c.pdf");
    expect(asciiName(contentDisposition("line\r\nbreak\t.pdf"))).toBe("line__break_.pdf");
  });

  it("the encoded name leaves no apostrophe, parenthesis or asterisk bare", () => {
    const header = contentDisposition("Fish 5'10 (v2)*.pdf");
    const encoded = header.slice(header.indexOf("filename*=UTF-8''") + "filename*=UTF-8''".length);
    expect(encoded).toBe("Fish%205%2710%20%28v2%29%2A.pdf");
  });

  it("a line break in a name can never start a second header", () => {
    const header = contentDisposition("x\r\nSet-Cookie: a=b.pdf");
    expect(header).not.toMatch(/[\r\n]/);
    expect(() => new Headers().set("Content-Disposition", header)).not.toThrow();
  });

  it("half an emoji never makes it throw", () => {
    const half = "Fish \ud83c.pdf";
    expect(() => contentDisposition(half)).not.toThrow();
    expect(() => new Headers().set("Content-Disposition", contentDisposition(half))).not.toThrow();
    expect(() => contentDisposition("\udfc4 tail")).not.toThrow();
  });

  it("the names the server really sends pass: every kind, for a name with everything in it", () => {
    for (const kind of ["step", "dxf", "long-sheet", "brd"] as const) {
      const fileName = proFileName(kind, `Éric's 🏄 "Fish" 5'10"`);
      const header = contentDisposition(fileName);
      expect(() => new Headers().set("Content-Disposition", header)).not.toThrow();
      expect(decodedName(header)).toBe(fileName);
    }
  });
});

describe("proFileSetCookie", () => {
  it("is the exact text, without https and with it", () => {
    expect(proFileSetCookie(TOKEN, "ok", false)).toBe("pro-file-0123456789abcdef=ok; Path=/; Max-Age=60; SameSite=Lax");
    expect(proFileSetCookie(TOKEN, "err:cap:12", true)).toBe("pro-file-0123456789abcdef=err:cap:12; Path=/; Max-Age=60; SameSite=Lax; Secure");
  });

  it("is never HttpOnly, because the page reads it", () => {
    expect(proFileSetCookie(TOKEN, "ok", true)).not.toMatch(/httponly/i);
  });
});

describe("streamOf", () => {
  it("a 300 KB buffer read back equals itself, in 64 KiB pieces", async () => {
    const bytes = new Uint8Array(300_000);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = (i * 31 + 7) % 251;
    const { bytes: back, pieces } = await readAll(streamOf(bytes));
    expect(back.byteLength).toBe(300_000);
    expect(Buffer.from(back).equals(Buffer.from(bytes))).toBe(true);
    expect(pieces).toEqual([65_536, 65_536, 65_536, 65_536, 300_000 - 4 * 65_536]);
  });

  it("an empty file is an empty stream", async () => {
    const { bytes, pieces } = await readAll(streamOf(new Uint8Array(0)));
    expect(bytes.byteLength).toBe(0);
    expect(pieces).toEqual([]);
  });
});

describe("fileResponse", () => {
  const file = { fileName: "Fish 5'10-long-sheet.pdf", mime: "application/pdf", bytes: new TextEncoder().encode("%PDF-1.3 pretend"), counts: [] };

  it("is 200 with the file's type and name, never cached, never sniffed, the ok cookie, and no length", async () => {
    const response = fileResponse(file, TOKEN, false);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(contentDisposition(file.fileName));
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.getSetCookie()).toEqual(["pro-file-0123456789abcdef=ok; Path=/; Max-Age=60; SameSite=Lax"]);
    expect(response.headers.has("Content-Length")).toBe(false);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(file.bytes);
  });

  it("carries the writer's counts in the cookie, and Secure over https", () => {
    const response = fileResponse({ ...file, counts: [120, 146506] }, TOKEN, true);
    expect(response.headers.getSetCookie()).toEqual(["pro-file-0123456789abcdef=ok:120:146506; Path=/; Max-Age=60; SameSite=Lax; Secure"]);
  });
});

describe("refusal", () => {
  it("each code answers with its own status", () => {
    expect(PRO_FILE_STATUS).toEqual({ bad: 400, signin: 401, tier: 403, cap: 429, busy: 429, unreadable: 503, fail: 500 });
    for (const code of PRO_FILE_ERROR_CODES) {
      const response = refusal(code, TOKEN, false);
      expect(response.status, code).toBe(PRO_FILE_STATUS[code]);
      expect(response.headers.getSetCookie(), code).toEqual([`pro-file-0123456789abcdef=err:${code}; Path=/; Max-Age=60; SameSite=Lax`]);
      expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }
  });

  it("the cap's refusal carries the wait", () => {
    expect(refusal("cap", TOKEN, false, 12).headers.getSetCookie()).toEqual(["pro-file-0123456789abcdef=err:cap:12; Path=/; Max-Age=60; SameSite=Lax"]);
  });

  it("a body over the size limit is the code bad with 413, and a request from another site is bad with 403", () => {
    expect(refusal("bad", null, false, null, 413).status).toBe(413);
    expect(refusal("bad", null, false, null, 403).status).toBe(403);
  });

  it("with no token there is no cookie", () => {
    expect(refusal("bad", null, false).headers.getSetCookie()).toEqual([]);
  });

  it("the few words it answers with name no account and no board", async () => {
    for (const code of PRO_FILE_ERROR_CODES) {
      const text = await refusal(code, TOKEN, false, 5).text();
      expect(text.length, code).toBeGreaterThan(0);
      expect(text.length, code).toBeLessThan(80);
      expect(text, code).not.toMatch(/user_|pro-file-/);
    }
  });
});
