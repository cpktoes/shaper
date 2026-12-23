/**
 * The answer to a tap for a Pro file (Phase 26): the file itself, streamed, or a short refusal, each with the one
 * cookie that tells the page what happened (`lib/pro-files/protocol.ts`).
 *
 * - **The file's name in a header.** A board can be named with an apostrophe, accents or an emoji, and a header that
 *   holds anything outside plain ASCII makes the server throw instead of answering (T-26-07). So the name is sent
 *   twice, the standard way: a plain ASCII copy every browser understands, and the real name percent-encoded beside it
 *   (RFC 5987), which a current browser prefers.
 * - **Streamed, with no length.** A STEP or a 3D .dxf of a long board is 12 to 26 MB. Vercel refuses an answer over
 *   4.5 MB unless it is streamed, so every file leaves in 64 KiB pieces and the answer names no `Content-Length`.
 * - **The cookie.** `Path=/`, so a page at `/design/outline` or `/design/3d` can read it (a cookie scoped to the
 *   route's own address would never be seen by the page that asked). It lives 60 seconds, the page removes it as soon as
 *   it has read it, and it is never `HttpOnly`, because reading it is its whole job. It carries a code or counts,
 *   never anything about the account (T-26-11).
 */

import {
  proFileCookieName,
  proFileResultValue,
  type ProFile,
  type ProFileErrorCode,
} from "./protocol";

/** How big each piece of a streamed file is: 64 KiB. */
const STREAM_PIECE_BYTES = 64 * 1024;

/** A high surrogate with no low one after it, or a low one with no high one before it. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/**
 * `attachment; filename="<ASCII copy>"; filename*=UTF-8''<percent-encoded name>`. In the ASCII copy every character
 * outside printable ASCII, and the double quote and the backslash, becomes an underscore. The encoded name is
 * `encodeURIComponent` with the apostrophe, both parentheses and the asterisk encoded too, which RFC 5987 needs. It
 * never throws, whatever the name holds.
 */
export function contentDisposition(fileName: string): string {
  const wellFormed = fileName.replace(LONE_SURROGATE, "\uFFFD");
  const ascii = Array.from(wellFormed, (char) => (/^[\x20-\x7e]$/.test(char) && char !== '"' && char !== "\\" ? char : "_")).join("");
  const encoded = encodeURIComponent(wellFormed).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** The answer's cookie for one tap: its value, readable by any page of the site for 60 seconds. `Secure` over https. */
export function proFileSetCookie(token: string, value: string, secure: boolean): string {
  return `${proFileCookieName(token)}=${value}; Path=/; Max-Age=60; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** The bytes as a stream that hands out 64 KiB pieces, one each time the reader asks. */
export function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  let at = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (at >= bytes.byteLength) {
        controller.close();
        return;
      }
      const end = Math.min(at + STREAM_PIECE_BYTES, bytes.byteLength);
      controller.enqueue(bytes.subarray(at, end));
      at = end;
    },
  });
}

/**
 * The made file, on its way: 200, its content type, its name as an attachment, never cached, never sniffed as another
 * type, the cookie saying `ok` with the writer's counts, and the bytes streamed with no length named.
 */
export function fileResponse(file: ProFile, token: string, secure: boolean): Response {
  const headers = new Headers();
  headers.set("Content-Type", file.mime);
  headers.set("Content-Disposition", contentDisposition(file.fileName));
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.append("Set-Cookie", proFileSetCookie(token, proFileResultValue({ ok: true, counts: file.counts }), secure));
  return new Response(streamOf(file.bytes) as ReadableStream, { status: 200, headers });
}

/** The HTTP status each refusal answers with. */
export const PRO_FILE_STATUS: Record<ProFileErrorCode, number> = {
  bad: 400,
  signin: 401,
  tier: 403,
  cap: 429,
  busy: 429,
  unreadable: 503,
  fail: 500,
};

/** The refusal's few plain words. Fixed lines: none names an account, a board or an error. */
const REFUSAL_BODY: Record<ProFileErrorCode, string> = {
  bad: "That request could not be read.",
  signin: "Sign in to make this file.",
  tier: "Your plan does not include this file.",
  cap: "Too many files in the last hour. Try again later.",
  busy: "One file at a time. Try again in a moment.",
  unreadable: "Couldn't check your account just now. Try again.",
  fail: "The file could not be made. Try again.",
};

/**
 * A refusal: a short plain-text answer with the code's status and, when the tap's token was good, the cookie carrying
 * the code (and the wait in minutes beside `cap`). `status` overrides the code's own for the refusals that share a
 * code: beside `bad`, a body over the size limit (413) and a request from another site (403); beside `fail`, a caller
 * whose builds have failed too often in the last hour (429).
 */
export function refusal(
  code: ProFileErrorCode,
  token: string | null,
  secure: boolean,
  minutes?: number | null,
  status?: number,
): Response {
  const headers = new Headers();
  headers.set("Content-Type", "text/plain; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  if (token !== null) {
    headers.append("Set-Cookie", proFileSetCookie(token, proFileResultValue({ ok: false, code, minutes: minutes ?? null }), secure));
  }
  return new Response(REFUSAL_BODY[code], { status: status ?? PRO_FILE_STATUS[code], headers });
}
