/**
 * The words a shaper reads about a Pro file the server makes (Phase 26), in one file so the founder can change any of
 * them in one place, and the one rule that turns what became of a tap into the line under the button.
 *
 * - **No connection (D-04).** The file can only be made by the server, so with no connection the line says so plainly
 *   instead of a vague failure. Everything else on the screen keeps working.
 * - **The cap (D-09).** 25 files an hour; the 26th is told how many minutes to wait, with the server's own number.
 * - **The second tap (D-01's fallback).** When the file is fetched into the page first, the button then reads Save, the
 *   way the Board file preview's "Save .brd File" does, and the second tap saves it from memory.
 *
 * Every screen keeps its own failed and locked words (the long sheet's "Couldn't make the sheet — try again." among
 * them) and hands them in, so those read exactly as they always have. These lines are first drafts for the founder.
 *
 * Pure: no React, no browser. Importable anywhere, tested in `pro-file-copy.test.ts`.
 */

import type { ProFileOutcome } from "./pro-file-delivery";

export const PRO_FILE_COPY = {
  /** D-04: the tap found no connection, at the tap or when the wait ran out. */
  offline: "Needs a connection, try again when you're online.",
  /** D-09: the server's 25 an hour is reached; `minutes` is the route's own wait (1 to 60). */
  cap: (minutes: number) =>
    `You've made a lot of files in the last hour, try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
  /** WR-01: the server makes one file at a time per shaper, and another is still being made (two tabs; the page itself waits). */
  busy: "One file at a time, try again in a moment.",
  /** The second tap's labels: the file is in the page, and this tap saves it. */
  saveStep: "Save STEP File",
  saveDxf: "Save 3D .dxf File",
  savePdf: "Save PDF",
} as const;

/** A screen's own words for the two ways a tap ends with nothing saved. */
export interface ProFileLineWords {
  /** The file could not be made (a failed route, a busy or unreadable account, a bad request, no answer in time). */
  failed: string;
  /** The shaper has to sign in, or their plan does not include the file: the screen's own locked line. */
  locked: string;
  /**
   * True when the screen only draws this file's button live for a signed-in shaper (a CAD file, the long sheet). A
   * `signin` answer is then a sign-in that has just gone stale, never a locked plan, and reads the failed words.
   */
  signedIn?: boolean;
}

/**
 * The line a shaper reads after a tap, or null when there is none (the file saved, or is ready for the second tap).
 * No connection, the cap and "one file at a time" have their own lines; signing in and a plan without the file read the
 * screen's locked words (a signed-in screen reads a sign-in answer as a failure, see `signedIn`); everything else reads
 * its failed words, and pressing again is the retry.
 */
export function proFileLine(outcome: ProFileOutcome, words: ProFileLineWords): string | null {
  switch (outcome.kind) {
    case "saved":
    case "ready":
      return null;
    case "offline":
      return PRO_FILE_COPY.offline;
    case "refused":
      if (outcome.code === "cap" && outcome.minutes !== null) return PRO_FILE_COPY.cap(outcome.minutes);
      if (outcome.code === "busy") return PRO_FILE_COPY.busy;
      if (outcome.code === "tier") return words.locked;
      // WR-02: a screen that only draws the button live for a signed-in shaper reads `signin` as a stale sign-in (Clerk
      // answers a POST with an expired cookie "signed out"), not as a locked plan: the failed words, and a retry works.
      if (outcome.code === "signin") return words.signedIn ? words.failed : words.locked;
      return words.failed;
    case "failed":
      return words.failed;
  }
}

/**
 * True when the server answered "sign in". On a screen that only draws its button live for a signed-in shaper that is a
 * sign-in that has just gone stale, and the page asks Clerk for a fresh one at once
 * (`components/pro-files/use-refresh-sign-in.ts`), so the retry the failed words invite works.
 */
export function isStaleSignIn(outcome: ProFileOutcome): boolean {
  return outcome.kind === "refused" && outcome.code === "signin";
}

/** `filename*=UTF-8''<percent-encoded>`: the real name, which a current browser prefers. */
const ENCODED_NAME = /filename\*\s*=\s*UTF-8''([^;]+)/i;
/** `filename="<plain copy>"` or `filename=<token>`. */
const PLAIN_NAME = /filename\s*=\s*(?:"([^"]*)"|([^;\s]+))/i;

/**
 * The saved file's name as the route's answer names it (`lib/pro-files/headers.ts`, `contentDisposition`): the encoded
 * name, decoded, when there is one; otherwise the plain copy; otherwise null.
 */
export function fileNameFromDisposition(header: string | null | undefined): string | null {
  if (typeof header !== "string" || header === "") return null;
  const encoded = header.match(ENCODED_NAME);
  if (encoded) {
    try {
      const name = decodeURIComponent(encoded[1].trim());
      if (name !== "") return name;
    } catch {
      // A malformed encoding: fall back to the plain copy.
    }
  }
  const plain = header.match(PLAIN_NAME);
  const name = plain ? (plain[1] ?? plain[2] ?? "") : "";
  return name === "" ? null : name;
}
