import { describe, expect, it } from "vitest";
import { longSheetFileName } from "@/components/template/build-long-sheet-pdf";
import { FEATURES } from "@/lib/entitlements/tier-table";
import { boardFileStem } from "@/lib/models/board-file";
import {
  PRO_FILE_BODY_MAX_BYTES,
  PRO_FILE_CAP_PER_HOUR,
  PRO_FILE_ERROR_CODES,
  PRO_FILE_FEATURE,
  PRO_FILE_FIELDS,
  PRO_FILE_KINDS,
  PRO_FILE_POLL_MS,
  PRO_FILE_ROUTE,
  PRO_FILE_SYSTEMS,
  PRO_FILE_TIMEOUT_MS,
  PRO_FILE_TOKEN_PATTERN,
  parseProFileResult,
  proFileCookieName,
  proFileName,
  proFileResultValue,
  type ProFileResult,
} from "./protocol";

/**
 * The words the page and the server share about a Pro file (Phase 26). The names here are what plans 26-02 to 26-07 and
 * the live browser read, so each is pinned as written.
 */

describe("the shared names", () => {
  it("are the route, the four kinds, their features, the two systems, the four fields and the founder's 25", () => {
    expect(PRO_FILE_ROUTE).toBe("/api/pro-files");
    expect(PRO_FILE_KINDS).toEqual(["step", "dxf", "long-sheet", "brd"]);
    expect(PRO_FILE_FEATURE).toEqual({ step: "step-export", dxf: "dxf-export", "long-sheet": "long-sheet", brd: "brd-export" });
    expect(PRO_FILE_SYSTEMS).toEqual(["imperial", "metric"]);
    expect(PRO_FILE_FIELDS).toEqual({ kind: "kind", system: "system", token: "token", payload: "payload" });
    expect(PRO_FILE_ERROR_CODES).toEqual(["bad", "signin", "tier", "cap", "busy", "unreadable", "fail"]);
    expect(PRO_FILE_CAP_PER_HOUR).toBe(25);
    expect(PRO_FILE_BODY_MAX_BYTES).toBe(128 * 1024);
    expect(PRO_FILE_POLL_MS).toBe(250);
    expect(PRO_FILE_TIMEOUT_MS).toBe(45_000);
  });

  it("every kind's feature is a line of the one tier table", () => {
    for (const kind of PRO_FILE_KINDS) expect(Object.hasOwn(FEATURES, PRO_FILE_FEATURE[kind]), kind).toBe(true);
  });

  it("a token is 16 lowercase hex characters and names its cookie", () => {
    expect(PRO_FILE_TOKEN_PATTERN.test("0123456789abcdef")).toBe(true);
    for (const bad of ["", "0123456789abcde", "0123456789abcdef0", "0123456789ABCDEF", "0123456789abcdeg", "0123456789abcde;", " 0123456789abcdef"]) {
      expect(PRO_FILE_TOKEN_PATTERN.test(bad), bad).toBe(false);
    }
    expect(proFileCookieName("0123456789abcdef")).toBe("pro-file-0123456789abcdef");
  });
});

describe("the answer's cookie value", () => {
  const shapes: [string, ProFileResult][] = [
    ["ok", { ok: true, counts: [] }],
    ["ok:350", { ok: true, counts: [350] }],
    ["ok:120:146506", { ok: true, counts: [120, 146506] }],
    ["ok:0", { ok: true, counts: [0] }],
    ["ok:999999999", { ok: true, counts: [999_999_999] }],
    ["err:cap:1", { ok: false, code: "cap", minutes: 1 }],
    ["err:cap:12", { ok: false, code: "cap", minutes: 12 }],
    ["err:cap:60", { ok: false, code: "cap", minutes: 60 }],
    ["err:cap", { ok: false, code: "cap", minutes: null }],
    ...PRO_FILE_ERROR_CODES.filter((code) => code !== "cap").map(
      (code): [string, ProFileResult] => [`err:${code}`, { ok: false, code, minutes: null }],
    ),
  ];

  it.each(shapes)("%s goes there and back unchanged", (text, result) => {
    expect(proFileResultValue(result)).toBe(text);
    expect(parseProFileResult(text)).toEqual(result);
  });

  it.each([
    ["an empty text", ""],
    ["nothing at all", null],
    ["undefined", undefined],
    ["a word that is neither", "yes"],
    ["a code outside the list", "err:nope"],
    ["an error with no code", "err"],
    ["an error with an empty code", "err:"],
    ["a negative count", "ok:-1"],
    ["a fractional count", "ok:1.5"],
    ["a count of ten digits", "ok:1234567890"],
    ["a count that is not a number", "ok:many"],
    ["an empty count", "ok:"],
    ["three counts", "ok:1:2:3"],
    ["a wait of zero minutes", "err:cap:0"],
    ["a wait over an hour", "err:cap:61"],
    ["a fractional wait", "err:cap:1.5"],
    ["a wait with a leading zero", "err:cap:05"],
    ["minutes beside another code", "err:tier:5"],
    ["too many parts", "err:cap:5:5"],
    ["a capital", "OK"],
    ["text after a good value", "ok;x=1"],
  ])("%s reads as null", (_name, raw) => {
    expect(parseProFileResult(raw)).toBeNull();
  });

  it("a wait is written as whole minutes from 1 to 60, whatever it is handed", () => {
    expect(proFileResultValue({ ok: false, code: "cap", minutes: 0 })).toBe("err:cap:1");
    expect(proFileResultValue({ ok: false, code: "cap", minutes: 11.2 })).toBe("err:cap:12");
    expect(proFileResultValue({ ok: false, code: "cap", minutes: 600 })).toBe("err:cap:60");
    // Minutes beside any other code are never written.
    expect(proFileResultValue({ ok: false, code: "tier", minutes: 5 })).toBe("err:tier");
  });

  it("a count that is not a whole number of at most nine digits is never written", () => {
    expect(() => proFileResultValue({ ok: true, counts: [1.5] })).toThrow();
    expect(() => proFileResultValue({ ok: true, counts: [-1] })).toThrow();
    expect(() => proFileResultValue({ ok: true, counts: [1_000_000_000] })).toThrow();
  });

  it("holds no character a cookie's value may not", () => {
    for (const [text] of shapes) expect(text).toMatch(/^[a-z0-9:]+$/);
  });
});

describe("proFileName, the one rule for a saved file's name", () => {
  it("is the board's safe stem and the kind's own ending", () => {
    expect(proFileName("step", "Fish")).toBe("Fish.step");
    expect(proFileName("dxf", "Fish")).toBe("Fish-3d.dxf");
    expect(proFileName("long-sheet", "Fish")).toBe("Fish-long-sheet.pdf");
    expect(proFileName("brd", "Fish")).toBe("Fish.brd");
  });

  it.each([
    ["a plain name", "Shortboard"],
    ["an unnamed board", ""],
    ["a name with a slash and a quote", `Fish 5'10" / twin`],
    ["a name of only dots", "..."],
    ["a name over 80 characters", "L".repeat(200)],
  ])("for the long sheet it is the builder's own name: %s", (_name, boardName) => {
    expect(proFileName("long-sheet", boardName)).toBe(longSheetFileName(boardName));
    expect(proFileName("long-sheet", boardName)).toBe(`${boardFileStem(boardName)}-long-sheet.pdf`);
  });

  it("a name can never climb out of a folder or name one", () => {
    for (const kind of PRO_FILE_KINDS) {
      const name = proFileName(kind, "../../etc/passwd\u0000");
      expect(name).not.toMatch(/[/\\\u0000]/);
      expect(name.startsWith(".")).toBe(false);
    }
  });
});
