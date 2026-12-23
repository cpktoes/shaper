/**
 * Reading a tap's request for a Pro file (Phase 26, D-05, D-06): who may ask, how much they may send, and the four
 * things the server reads from it.
 *
 * - **Only this site's own pages may ask.** A page on another site can post a form to this address from a signed-in
 *   shaper's browser and spend their 25 files an hour (T-26-12), so a browser request from anywhere else is refused
 *   before the tier is even asked.
 * - **128 KB at most, refused before it is read.** A request that says it is bigger is refused on its own word; one
 *   that does not say is read through a counter that stops the moment the limit is passed (T-26-04).
 * - **Four fields and no others.** The file's kind, the system, the tap's token and the board's settings. Nothing else
 *   in the body is ever read, so a logo, a tier or an account id sent along changes nothing (D-06, T-26-02).
 *
 * Nothing here trusts the board's settings: they come back as plain parsed JSON, and `lib/pro-files/serve.ts` puts them
 * through the same validator a save uses before any builder sees them.
 */

import type { UnitsSystem } from "@/lib/geometry/units";
import {
  PRO_FILE_BODY_MAX_BYTES,
  PRO_FILE_FIELDS,
  PRO_FILE_KINDS,
  PRO_FILE_SYSTEMS,
  PRO_FILE_TOKEN_PATTERN,
  type ProFileKind,
} from "./protocol";

/** The one content type both ways of asking send: a plain HTML form's own. */
const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded";

/**
 * True when the request comes from this site's own pages, or from no browser at all.
 *
 * A browser says where a request came from: `Sec-Fetch-Site` on every current browser, `Origin` on every form post. When
 * the first is there, only `same-origin` passes; otherwise, when the second is there, it must be this server's own
 * address. A request with neither is a script outside a browser, which carries no shaper's session to abuse.
 */
export function isSameSiteRequest(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null) return fetchSite === "same-origin";
  const origin = request.headers.get("origin");
  if (origin !== null) {
    try {
      return origin === new URL(request.url).origin;
    } catch {
      return false;
    }
  }
  return true;
}

/** What a tap asked for, once every field has been checked against its own list. */
export interface ProFileRequestFields {
  kind: ProFileKind;
  system: UnitsSystem;
  token: string;
  /** The board's settings as parsed JSON. Not yet validated: the caller runs the save's validator over it. */
  payload: unknown;
}

/**
 * A request that was read, or why it was refused. A refusal carries the token only when the request's own token was
 * good, because without one there is no cookie to tell the page through.
 */
export type ProFileRequestRead =
  | { ok: true; fields: ProFileRequestFields }
  | { ok: false; status: 400 | 413; token: string | null };

/** The request's body as text, or null the moment it passes `maxBytes`. */
async function readBodyUpTo(request: Request, maxBytes: number): Promise<string | null> {
  const body = request.body;
  if (!body) return "";
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const whole = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(whole);
}

/**
 * Reads the four fields of a tap's request. Refused with 413 when the body is over `PRO_FILE_BODY_MAX_BYTES`, and with
 * 400 for the wrong content type, a bad token, a kind or a system outside its list, or settings that are not JSON. The
 * token is checked first, then the kind and the system, and only then are the settings parsed.
 */
export async function readProFileRequest(request: Request): Promise<ProFileRequestRead> {
  const declared = request.headers.get("content-length");
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > PRO_FILE_BODY_MAX_BYTES) {
    return { ok: false, status: 413, token: null };
  }
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== FORM_CONTENT_TYPE) return { ok: false, status: 400, token: null };

  let text: string | null;
  try {
    text = await readBodyUpTo(request, PRO_FILE_BODY_MAX_BYTES);
  } catch {
    return { ok: false, status: 400, token: null };
  }
  if (text === null) return { ok: false, status: 413, token: null };

  const form = new URLSearchParams(text);
  const rawToken = form.get(PRO_FILE_FIELDS.token);
  if (rawToken === null || !PRO_FILE_TOKEN_PATTERN.test(rawToken)) return { ok: false, status: 400, token: null };
  const token = rawToken;

  const kind = PRO_FILE_KINDS.find((known) => known === form.get(PRO_FILE_FIELDS.kind));
  const system = PRO_FILE_SYSTEMS.find((known) => known === form.get(PRO_FILE_FIELDS.system));
  if (!kind || !system) return { ok: false, status: 400, token };

  const rawPayload = form.get(PRO_FILE_FIELDS.payload);
  if (rawPayload === null) return { ok: false, status: 400, token };
  let payload: unknown;
  try {
    payload = JSON.parse(rawPayload);
  } catch {
    return { ok: false, status: 400, token };
  }
  return { ok: true, fields: { kind, system, token, payload } };
}
