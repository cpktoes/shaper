import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contentDisposition } from "@/lib/pro-files/headers";
import { PRO_FILE_ERROR_CODES } from "@/lib/pro-files/protocol";
import { fileNameFromDisposition, isStaleSignIn, PRO_FILE_COPY, proFileLine } from "./pro-file-copy";
import type { ProFileOutcome } from "./pro-file-delivery";

const WORDS = { failed: "Couldn't make the sheet — try again.", locked: "One long sheet for a plotter is a premium feature." };

describe("the words a shaper reads about a Pro file", () => {
  it("D-04: no connection reads the founder's own line", () => {
    expect(PRO_FILE_COPY.offline).toBe("Needs a connection, try again when you're online.");
  });

  it("D-09: the cap reads the wait in minutes, and one minute in the singular", () => {
    expect(PRO_FILE_COPY.cap(12)).toBe("You've made a lot of files in the last hour, try again in 12 minutes.");
    expect(PRO_FILE_COPY.cap(60)).toBe("You've made a lot of files in the last hour, try again in 60 minutes.");
    expect(PRO_FILE_COPY.cap(1)).toBe("You've made a lot of files in the last hour, try again in 1 minute.");
    expect(PRO_FILE_COPY.cap(1).endsWith("in 1 minute.")).toBe(true);
  });

  it("the second tap's three labels", () => {
    expect(PRO_FILE_COPY.saveStep).toBe("Save STEP File");
    expect(PRO_FILE_COPY.saveDxf).toBe("Save 3D .dxf File");
    expect(PRO_FILE_COPY.savePdf).toBe("Save PDF");
  });
});

describe("proFileLine: from what became of a tap to the line under the button", () => {
  const refused = (code: (typeof PRO_FILE_ERROR_CODES)[number], minutes: number | null = null): ProFileOutcome => ({
    kind: "refused",
    code,
    minutes,
  });

  it("a saved file and a file ready for the second tap have no line", () => {
    expect(proFileLine({ kind: "saved", counts: [] }, WORDS)).toBeNull();
    expect(proFileLine({ kind: "ready", counts: [], fileName: "a.pdf", save: () => {} }, WORDS)).toBeNull();
  });

  it("no connection gives the offline line", () => {
    expect(proFileLine({ kind: "offline" }, WORDS)).toBe(PRO_FILE_COPY.offline);
  });

  it("the cap gives the cap line with the route's own minutes", () => {
    expect(proFileLine(refused("cap", 12), WORDS)).toBe("You've made a lot of files in the last hour, try again in 12 minutes.");
    expect(proFileLine(refused("cap", 1), WORDS)).toBe("You've made a lot of files in the last hour, try again in 1 minute.");
  });

  it("a cap with no minutes (a malformed answer) reads the failed words", () => {
    expect(proFileLine(refused("cap", null), WORDS)).toBe(WORDS.failed);
  });

  it("sign-in and a plan without the file read the screen's own locked words", () => {
    expect(proFileLine(refused("signin"), WORDS)).toBe(WORDS.locked);
    expect(proFileLine(refused("tier"), WORDS)).toBe(WORDS.locked);
  });

  it("busy reads its own line, never the failed words (the file is fine, another is still being made)", () => {
    expect(proFileLine(refused("busy"), WORDS)).toBe(PRO_FILE_COPY.busy);
    expect(PRO_FILE_COPY.busy).not.toBe(WORDS.failed);
  });

  it("a signed-in screen reads a sign-in answer as a stale sign-in: the failed words, never the locked ones (WR-02)", () => {
    expect(proFileLine(refused("signin"), { ...WORDS, signedIn: true })).toBe(WORDS.failed);
    // A plan that does not include the file is still locked, and a screen that is not signed in is unchanged.
    expect(proFileLine(refused("tier"), { ...WORDS, signedIn: true })).toBe(WORDS.locked);
    expect(proFileLine(refused("signin"), { ...WORDS, signedIn: false })).toBe(WORDS.locked);
  });

  it("unreadable, bad, fail and a plain failure read the screen's own failed words", () => {
    for (const code of ["unreadable", "bad", "fail"] as const) {
      expect(proFileLine(refused(code), WORDS), code).toBe(WORDS.failed);
    }
    expect(proFileLine({ kind: "failed" }, WORDS)).toBe(WORDS.failed);
  });

  it("every refusal code the route can send has a line", () => {
    for (const code of PRO_FILE_ERROR_CODES) {
      expect(proFileLine(refused(code, code === "cap" ? 5 : null), WORDS)).toEqual(expect.any(String));
    }
  });
});

describe("fileNameFromDisposition: the saved file's name from the route's answer", () => {
  it("reads the encoded name and decodes it", () => {
    expect(fileNameFromDisposition(`attachment; filename="Fish 5'10-long-sheet.pdf"; filename*=UTF-8''Fish%205%2710-long-sheet.pdf`)).toBe(
      "Fish 5'10-long-sheet.pdf",
    );
  });

  it("agrees with the route's own header for names with accents, quotes and an emoji", () => {
    for (const name of ["Shortboard-long-sheet.pdf", "Fish 5'10-long-sheet.pdf", "Café (Ñ) 🏄-long-sheet.pdf", "a*b.step"]) {
      expect(fileNameFromDisposition(contentDisposition(name)), name).toBe(name);
    }
  });

  it("a header with only the plain name gives that", () => {
    expect(fileNameFromDisposition(`attachment; filename="Shortboard.step"`)).toBe("Shortboard.step");
    expect(fileNameFromDisposition(`attachment; filename=Shortboard.brd`)).toBe("Shortboard.brd");
  });

  it("a malformed encoded name falls back to the plain copy", () => {
    expect(fileNameFromDisposition(`attachment; filename="Plain.pdf"; filename*=UTF-8''%E0%A4%A`)).toBe("Plain.pdf");
  });

  it("a header with neither gives null", () => {
    expect(fileNameFromDisposition("attachment")).toBeNull();
    expect(fileNameFromDisposition("")).toBeNull();
    expect(fileNameFromDisposition(null)).toBeNull();
    expect(fileNameFromDisposition(undefined)).toBeNull();
  });
});

// WR-02: on a screen whose button is only live for a signed-in shaper, a "sign in" answer is a sign-in gone stale.
describe("a stale sign-in is renewed at once", () => {
  it("only a sign-in answer is one: every other outcome is left alone", () => {
    expect(isStaleSignIn({ kind: "refused", code: "signin", minutes: null })).toBe(true);
    for (const code of PRO_FILE_ERROR_CODES.filter((c) => c !== "signin")) {
      expect(isStaleSignIn({ kind: "refused", code, minutes: code === "cap" ? 5 : null }), code).toBe(false);
    }
    expect(isStaleSignIn({ kind: "failed" })).toBe(false);
    expect(isStaleSignIn({ kind: "offline" })).toBe(false);
    expect(isStaleSignIn({ kind: "saved", counts: [] })).toBe(false);
  });

  const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

  it("the hook asks Clerk for a fresh token, skipping its cache, and only for that answer", () => {
    const hook = source("./use-refresh-sign-in.ts");
    expect(hook).toMatch(/if \(!isStaleSignIn\(outcome\)\) return;/);
    expect(hook).toMatch(/getToken\(\{ skipCache: true \}\)/);
    // It decides nothing and shows nothing: no state, no tier, no words.
    expect(hook).not.toMatch(/useState|useEntitlements|setError|setState/);
  });

  it("the two signed-in screens hand it their refusals: the CAD files' and the long sheet's, and never the board file's", () => {
    const threeD = source("../3d/three-d-screen.tsx");
    const template = source("../template/export-preview-dialog.tsx");
    for (const screen of [threeD, template]) {
      expect(screen).toMatch(/const refreshSignIn = useRefreshSignIn\(\);/);
      // Straight after the line that reads a sign-in answer as the failed words.
      expect(screen).toMatch(/signedIn: true \}\)\)?;\n\s*\/\/[^\n]*\n\s*refreshSignIn\(outcome\);/);
      expect(screen.match(/refreshSignIn\(/g) ?? []).toHaveLength(1);
    }
    // A signed-out visitor may ask for a .brd, so a sign-in answer there is a real one: nothing is renewed.
    expect(threeD).not.toMatch(/refreshSignIn\(result\)/);
  });
});
