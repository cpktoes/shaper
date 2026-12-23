/**
 * Saving a Pro file in one tap (Phase 26, D-01, D-02): the page asks the server to make the file, and the browser saves
 * what comes back, all started inside the tap.
 *
 * Why a form and a hidden frame. Safari, an iPhone's above all, refuses a download that starts after the tap has gone
 * stale, so the page cannot first fetch the file and then save it: by the time a large file has arrived the tap is long
 * over. A plain HTML form posted inside the tap is the browser's own navigation, and the server's answer says "this is
 * a file to save", so the browser saves it itself however long the server took. The form is aimed at a hidden frame,
 * so the page the shaper is on never moves.
 *
 * How the page learns what happened. It cannot read a frame's answer, so the server sets one short-lived cookie named
 * for this tap's own token (`lib/pro-files/protocol.ts`), and this file looks for it four times a second:
 *
 * - `ok` (with the writer's counts): the file was made and is on its way.
 * - `err:<code>`: nothing was made, and why (and, for the 25-an-hour cap, the minutes to wait).
 * - nothing after 45 seconds: the file could not be made.
 *
 * The cookie is removed as soon as it has been read.
 *
 * What is sent: exactly four fields, the kind of file, the system on screen, the tap's token and the board's settings.
 * Never the shaper's logo, never a tier, never an account: the server reads those itself (D-06).
 *
 * `startProFile` must be called inside the tap, and nothing may be awaited before it. No file is ever asked for ahead
 * of a tap or when the board changes (D-01).
 *
 * The outcome also names `ready` (a file held in the page for a second tap) and `offline`. Plan 26-04 fills those in
 * together with the second way to save; this file builds the one-tap way only.
 */

import type { UnitsSystem } from "@/lib/geometry/units";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import {
  PRO_FILE_FIELDS,
  PRO_FILE_POLL_MS,
  PRO_FILE_ROUTE,
  PRO_FILE_TIMEOUT_MS,
  parseProFileResult,
  proFileCookieName,
  type ProFileErrorCode,
  type ProFileKind,
} from "@/lib/pro-files/protocol";

/** How a Pro file reaches the shaper: `"form"` is the one-tap way built here. (`"blob"`, two taps, arrives in plan 26-04.) */
export const PRO_FILE_DELIVERY = "form" as const;

/** What a tap asks for: which file, in which system, of which board. */
export interface ProFileRequest {
  kind: ProFileKind;
  system: UnitsSystem;
  /** The board on screen, unsaved changes included: the store's `designSnapshotFields`. */
  snapshot: DesignSnapshotFields;
}

/** What became of a tap. */
export type ProFileOutcome =
  /** The file was made and the browser is saving it. `counts` are the writer's own. */
  | { kind: "saved"; counts: readonly number[] }
  /** The file is held in the page; `save()` must be called inside a second tap (plan 26-04's two-tap way). */
  | { kind: "ready"; counts: readonly number[]; fileName: string; save: () => void }
  /** The server said no, and why; `minutes` is the wait beside the cap's code. */
  | { kind: "refused"; code: ProFileErrorCode; minutes: number | null }
  /** The browser has no connection (plan 26-04). */
  | { kind: "offline" }
  /** No answer came in time. */
  | { kind: "failed" };

/** How long the hidden frame stays after an answer: the browser's save is still running through it. */
const FRAME_LINGER_MS = 60_000;

/** A tap's token: 16 lowercase hex characters from the browser's own random source. */
function newToken(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** A cookie's value by name, or null. */
function readCookie(name: string): string | null {
  for (const part of document.cookie.split(";")) {
    const at = part.indexOf("=");
    if (at !== -1 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/** Removes the answer's cookie: the same name and path, already expired. */
function removeCookie(name: string): void {
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Asks the server for a Pro file and lets the browser save it. Call it inside the tap. `done` settles once with what
 * happened; `cancel()` stops waiting and tidies up (after it, `done` never settles), and calling it twice is harmless.
 */
export function startProFile(request: ProFileRequest): { done: Promise<ProFileOutcome>; cancel: () => void } {
  const token = newToken();
  const cookieName = proFileCookieName(token);

  const frame = document.createElement("iframe");
  frame.name = `pro-file-${token}`;
  frame.hidden = true;
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  document.body.appendChild(frame);

  const form = document.createElement("form");
  form.method = "post";
  form.action = PRO_FILE_ROUTE;
  form.target = frame.name;
  form.hidden = true;
  const fields: [string, string][] = [
    [PRO_FILE_FIELDS.kind, request.kind],
    [PRO_FILE_FIELDS.system, request.system],
    [PRO_FILE_FIELDS.token, token],
    [PRO_FILE_FIELDS.payload, JSON.stringify(request.snapshot)],
  ];
  for (const [name, value] of fields) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  // Inside the tap: the browser starts the request now, and saves the answer itself when it comes.
  form.submit();

  let timer: number | null = null;
  let frameRemoval: number | null = null;
  const stopWaiting = () => {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
    form.remove();
  };

  const done = new Promise<ProFileOutcome>((resolve) => {
    const startedAt = Date.now();
    timer = window.setInterval(() => {
      const raw = readCookie(cookieName);
      if (raw !== null) {
        removeCookie(cookieName);
        stopWaiting();
        // The save is still running through the frame, so it stays a minute longer.
        frameRemoval = window.setTimeout(() => frame.remove(), FRAME_LINGER_MS);
        const result = parseProFileResult(raw);
        if (result === null) resolve({ kind: "failed" });
        else if (result.ok) resolve({ kind: "saved", counts: result.counts });
        else resolve({ kind: "refused", code: result.code, minutes: result.minutes });
        return;
      }
      if (Date.now() - startedAt >= PRO_FILE_TIMEOUT_MS) {
        stopWaiting();
        frame.remove();
        resolve({ kind: "failed" });
      }
    }, PRO_FILE_POLL_MS);
  });

  const cancel = () => {
    stopWaiting();
    if (frameRemoval !== null) window.clearTimeout(frameRemoval);
    frameRemoval = null;
    frame.remove();
  };

  return { done, cancel };
}
