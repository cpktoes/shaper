/**
 * Saving a Pro file the server makes (Phase 26, D-01, D-02, D-04): the page asks the server for the file from inside
 * the tap, and the browser saves what comes back. There are two ways to do it, both built here, and one constant,
 * `PRO_FILE_DELIVERY`, picks the one that ships.
 *
 * **One tap (`"form"`, the way that ships).** Safari, an iPhone's above all, refuses a download that starts after the
 * tap has gone stale, so the page cannot first fetch the file and then save it: by the time a large file has arrived
 * the tap is long over. A plain HTML form posted inside the tap is the browser's own navigation, and the server's answer
 * says "this is a file to save", so the browser saves it itself however long the server took. The form is aimed at a
 * hidden frame, so the page the shaper is on never moves.
 *
 * **Two taps (`"blob"`, the founder's fallback, D-01).** The first tap fetches the file into the page; the button then
 * reads Save, and the second tap saves it from memory, the way Export .brd's Save already does. It works wherever a
 * download from a fresh tap works, at the cost of holding the whole file in the page until the second tap.
 *
 * **Switching what ships is changing the one constant below and deploying.** Nothing else changes: every screen asks
 * `startProFile` and reads what became of the tap. Outside a production build only, a session-storage value under
 * `PRO_FILE_DELIVERY_TEST_KEY` (`form` or `blob`) wins, so the browser tests prove both ways and the founder can try the
 * other way on his own machine; a production build drops that branch entirely and reads the constant alone.
 *
 * How the page learns what happened. A frame's answer cannot be read, so the server sets one short-lived cookie named
 * for this tap's own token (`lib/pro-files/protocol.ts`), and the page reads it: the one-tap way looks four times a
 * second, the two-tap way once its fetch has its answer. `ok` (with the writer's counts) is a file made; `err:<code>`
 * is nothing made, and why (and, beside the 25-an-hour cap, the minutes to wait). The cookie is removed as soon as it
 * has been read.
 *
 * An answer with no cookie. A refusal, or the host's own error page, is a page that loads in the hidden frame; a file
 * being saved loads no page there. So when a page has loaded in the frame and there is still no cookie a moment later,
 * no answer is coming: the one-tap way says the file could not be made straight away, rather than waiting out the whole
 * 45 seconds (code review IN-02).
 *
 * No connection (D-04): a tap the browser already knows is offline asks for nothing and says so at once; a wait that
 * runs out, or a fetch that fails, says so too when the browser by then knows it is offline. Anything else that ends
 * with nothing saved is a plain failure, and pressing again is the retry.
 *
 * What is sent: exactly four fields, the kind of file, the system on screen, the tap's token and the board's settings.
 * Never the shaper's logo, never a tier, never an account: the server reads those itself (D-06). Nothing here reads the
 * tier either: the screen decides whether its button is live, and the server decides again.
 *
 * `startProFile` must be called inside the tap, and nothing may be awaited before it. No file is ever asked for ahead
 * of a tap or when the board changes (D-01).
 */

import { download } from "@/components/download";
import { fileNameFromDisposition } from "@/components/pro-files/pro-file-copy";
import type { UnitsSystem } from "@/lib/geometry/units";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import {
  PRO_FILE_DOWNLOAD_MAX_MS,
  PRO_FILE_FIELDS,
  PRO_FILE_POLL_MS,
  PRO_FILE_ROUTE,
  PRO_FILE_TIMEOUT_MS,
  parseProFileResult,
  proFileCookieName,
  proFileName,
  type ProFileErrorCode,
  type ProFileKind,
} from "@/lib/pro-files/protocol";

/** The two ways a Pro file reaches the shaper: one tap through a hidden frame, or two taps from memory. */
export type ProFileDeliveryWay = "form" | "blob";

/** The way that ships. Changing this one line and deploying switches every Pro file on the site to the other way. */
export const PRO_FILE_DELIVERY: ProFileDeliveryWay = "form";

/** Outside a production build only: a session-storage key whose value, `form` or `blob`, picks the way instead. */
export const PRO_FILE_DELIVERY_TEST_KEY = "shaper-pro-file-delivery";

/**
 * The way this tap uses. A production build reads the constant alone: the literal `process.env.NODE_ENV` is what Next
 * replaces with "production" when it builds the live site, so the session-storage branch is dropped from it.
 */
export function proFileDeliveryWay(): ProFileDeliveryWay {
  if (process.env.NODE_ENV !== "production") {
    try {
      const chosen = window.sessionStorage.getItem(PRO_FILE_DELIVERY_TEST_KEY);
      if (chosen === "form" || chosen === "blob") return chosen;
    } catch {
      // No session storage (a locked-down browser): the constant.
    }
  }
  return PRO_FILE_DELIVERY;
}

/** What a tap asks for: which file, in which system, of which board. */
export interface ProFileRequest {
  kind: ProFileKind;
  system: UnitsSystem;
  /** The board on screen, unsaved changes included: the store's `designSnapshotFields`. */
  snapshot: DesignSnapshotFields;
}

/** What became of a tap. */
export type ProFileOutcome =
  /** The file was made and the browser is saving it (one tap). `counts` are the writer's own. */
  | { kind: "saved"; counts: readonly number[] }
  /** The file is held in the page (two taps): `save()` must be called inside the second tap. */
  | { kind: "ready"; counts: readonly number[]; fileName: string; save: () => void }
  /** The server said no, and why; `minutes` is the wait beside the cap's code. */
  | { kind: "refused"; code: ProFileErrorCode; minutes: number | null }
  /** The browser has no connection. */
  | { kind: "offline" }
  /** The file could not be made, or no answer came in time. */
  | { kind: "failed" };

/** What a fetch of a Pro file into the page came to: the file itself, or why not. */
export type ProFileFetchResult =
  | { kind: "file"; bytes: Uint8Array; fileName: string; mime: string; counts: readonly number[] }
  | { kind: "refused"; code: ProFileErrorCode; minutes: number | null }
  | { kind: "offline" }
  | { kind: "failed" };

/**
 * How long the hidden frame stays after an answer: the browser's save may still be running through it, and the route
 * lets a download run for two minutes (a slow phone, a 26 MB file). So the frame stays as long as the route allows a
 * download, never less (code review IN-06). An empty hidden frame costs the page nothing while it waits.
 */
export const PRO_FILE_FRAME_LINGER_MS = PRO_FILE_DOWNLOAD_MAX_MS;

/**
 * How long after an answer's page has loaded in the hidden frame the page looks one last time for the cookie. When the
 * server sets the cookie it arrives with the answer's first bytes, before the page has loaded, so one second is room to
 * spare; no cookie by then means the answer carried none.
 */
const NO_COOKIE_GRACE_MS = 1_000;

/** True when the browser itself says it has no connection. */
function browserOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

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

/** Reads the tap's answer from its cookie and removes the cookie; null when the server set none. */
function takeResult(token: string) {
  const name = proFileCookieName(token);
  const raw = readCookie(name);
  if (raw === null) return null;
  removeCookie(name);
  return parseProFileResult(raw);
}

/** The four fields, and only those (D-06). */
function formFields(request: ProFileRequest, token: string): [string, string][] {
  return [
    [PRO_FILE_FIELDS.kind, request.kind],
    [PRO_FILE_FIELDS.system, request.system],
    [PRO_FILE_FIELDS.token, token],
    [PRO_FILE_FIELDS.payload, JSON.stringify(request.snapshot)],
  ];
}

/**
 * Fetches a Pro file's bytes into the page (the two-tap way's first tap; D-03's Export .brd reads its preview from
 * this too). Offline at the call: answers `offline` at once and sends nothing. Otherwise it posts the four fields and
 * gives up after `PRO_FILE_TIMEOUT_MS` if no answer has begun. A made file is read to its end and answered with its
 * bytes, its name from the answer, its content type and the writer's counts; a refusal with the server's code; a fetch
 * that fails with `offline` when the browser now says so, `failed` otherwise. Aborting `signal` ends it as `failed`.
 */
export async function fetchProFile(request: ProFileRequest, signal?: AbortSignal): Promise<ProFileFetchResult> {
  if (browserOffline()) return { kind: "offline" };
  if (signal?.aborted) return { kind: "failed" };

  const token = newToken();
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  // Only until the answer begins: a large file may take longer than this to arrive once it is on its way.
  const timer = window.setTimeout(abort, PRO_FILE_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetch(PRO_FILE_ROUTE, {
        method: "POST",
        body: new URLSearchParams(formFields(request, token)),
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
    } finally {
      window.clearTimeout(timer);
    }
    const result = takeResult(token);
    if (!response.ok) {
      if (result !== null && !result.ok) return { kind: "refused", code: result.code, minutes: result.minutes };
      return { kind: "failed" };
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return {
      kind: "file",
      bytes,
      fileName:
        fileNameFromDisposition(response.headers.get("content-disposition")) ??
        proFileName(request.kind, request.snapshot.boardName),
      mime: response.headers.get("content-type") ?? "application/octet-stream",
      counts: result !== null && result.ok ? result.counts : [],
    };
  } catch {
    // Its token's cookie, if the server got as far as setting one, is no longer wanted.
    takeResult(token);
    if (signal?.aborted) return { kind: "failed" };
    return browserOffline() ? { kind: "offline" } : { kind: "failed" };
  } finally {
    signal?.removeEventListener("abort", abort);
  }
}

/** True while the hidden frame still holds the empty page it was made with: no answer's page has loaded in it. */
function frameStillEmpty(frame: HTMLIFrameElement): boolean {
  try {
    return frame.contentWindow?.location.href === "about:blank";
  } catch {
    // A page the browser will not let this one read (its own error page, say) is a page all the same.
    return false;
  }
}

/** One tap: a form posted into a hidden frame inside the tap; the answer read back from the token's cookie. */
function startOneTap(request: ProFileRequest): { done: Promise<ProFileOutcome>; cancel: () => void } {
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
  for (const [name, value] of formFields(request, token)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  // Inside the tap: the browser starts the request now, and saves the answer itself when it comes.
  form.submit();

  /** The four-times-a-second look for the cookie; null once the tap has its answer or was cancelled. */
  let timer: number | null = null;
  let frameRemoval: number | null = null;
  let lastLook: number | null = null;
  let onFrameLoad: (() => void) | null = null;
  const stopWaiting = () => {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
    if (lastLook !== null) window.clearTimeout(lastLook);
    lastLook = null;
    if (onFrameLoad !== null) frame.removeEventListener("load", onFrameLoad);
    onFrameLoad = null;
    form.remove();
  };

  const done = new Promise<ProFileOutcome>((resolve) => {
    const startedAt = Date.now();

    /** Reads the answer's cookie. True when it was there: the tap has its answer. */
    const answeredByCookie = (): boolean => {
      const raw = readCookie(cookieName);
      if (raw === null) return false;
      removeCookie(cookieName);
      stopWaiting();
      // The save may still be running through the frame, so it stays for as long as the route allows a download.
      frameRemoval = window.setTimeout(() => frame.remove(), PRO_FILE_FRAME_LINGER_MS);
      const result = parseProFileResult(raw);
      if (result === null) resolve({ kind: "failed" });
      else if (result.ok) resolve({ kind: "saved", counts: result.counts });
      else resolve({ kind: "refused", code: result.code, minutes: result.minutes });
      return true;
    };

    /** No answer is coming: no connection, if the browser now knows it has none; otherwise the file could not be made. */
    const giveUp = () => {
      stopWaiting();
      frame.remove();
      resolve(browserOffline() ? { kind: "offline" } : { kind: "failed" });
    };

    timer = window.setInterval(() => {
      if (answeredByCookie()) return;
      if (Date.now() - startedAt >= PRO_FILE_TIMEOUT_MS) giveUp();
    }, PRO_FILE_POLL_MS);

    // A page has loaded in the frame: a refusal or an error page, since a file being saved loads none. One last look
    // for the cookie a moment later, and with none the wait ends there instead of running the whole 45 seconds.
    onFrameLoad = () => {
      if (timer === null || lastLook !== null || frameStillEmpty(frame)) return;
      lastLook = window.setTimeout(() => {
        lastLook = null;
        if (timer === null) return;
        if (!answeredByCookie()) giveUp();
      }, NO_COOKIE_GRACE_MS);
    };
    frame.addEventListener("load", onFrameLoad);
  });

  const cancel = () => {
    stopWaiting();
    if (frameRemoval !== null) window.clearTimeout(frameRemoval);
    frameRemoval = null;
    frame.remove();
  };

  return { done, cancel };
}

/** Two taps: the file fetched into the page; `ready` carries a `save()` for the second tap. */
function startTwoTaps(request: ProFileRequest): { done: Promise<ProFileOutcome>; cancel: () => void } {
  const controller = new AbortController();
  let cancelled = false;
  let held: { bytes: Uint8Array; fileName: string; mime: string } | null = null;

  const done = new Promise<ProFileOutcome>((resolve) => {
    void fetchProFile(request, controller.signal).then((result) => {
      if (cancelled) return;
      if (result.kind !== "file") {
        resolve(result);
        return;
      }
      held = { bytes: result.bytes, fileName: result.fileName, mime: result.mime };
      resolve({
        kind: "ready",
        counts: result.counts,
        fileName: result.fileName,
        // Called inside the second tap: nothing is awaited between the tap and the save.
        save: () => {
          if (held !== null) download(held.fileName, held.bytes, held.mime);
        },
      });
    });
  });

  const cancel = () => {
    cancelled = true;
    held = null;
    controller.abort();
  };

  return { done, cancel };
}

/**
 * Asks the server for a Pro file, one tap or two by `proFileDeliveryWay()`. Call it inside the tap. `done` settles once
 * with what happened; `cancel()` stops the wait or the fetch and drops any file held in the page (after it, `done`
 * never settles), and calling it twice is harmless. Offline at the tap, nothing is sent and `done` is `offline`.
 */
export function startProFile(request: ProFileRequest): { done: Promise<ProFileOutcome>; cancel: () => void } {
  if (browserOffline()) return { done: Promise.resolve({ kind: "offline" }), cancel: () => {} };
  return proFileDeliveryWay() === "blob" ? startTwoTaps(request) : startOneTap(request);
}
