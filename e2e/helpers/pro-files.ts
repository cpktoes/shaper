import { randomUUID } from "node:crypto";
import type { APIResponse, Page, Request } from "@playwright/test";
import { presetDesignFields } from "../../lib/blanks/preset-blanks";
import { BOARD_PRESETS } from "../../lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "../../lib/geometry/volume";
import type { DesignSnapshotFields } from "../../lib/models/design-snapshot";
import { PRO_FILE_FIELDS, PRO_FILE_ROUTE, proFileCookieName } from "../../lib/pro-files/protocol";

/**
 * Helpers for the Pro files made on the server (Phase 26): a visitor of the test's own, so one test's files never count
 * against another's 25 an hour; a request written the way the page writes it; and a watch on every request the page
 * sends to the route.
 */

/** A fresh visitor address in the IPv6 documentation range (RFC 3849): never a real visitor's. */
function freshVisitorAddress(): string {
  const hex = randomUUID().replace(/-/g, "").slice(0, 8);
  return `2001:db8::${hex.slice(0, 4)}:${hex.slice(4, 8)}`;
}

/**
 * Makes every request this page sends from now on arrive as a brand-new visitor (the idiom of `e2e/contact.spec.ts`):
 * the suite's projects share one dev server, and a reused server keeps its count between runs. Answers the address, for
 * a request sent by `page.request`, which does not carry the page's own extra headers.
 */
export async function becomeNewVisitor(page: Page): Promise<string> {
  const address = freshVisitorAddress();
  await page.setExtraHTTPHeaders({ "x-forwarded-for": address });
  return address;
}

/** A token as the page makes one: sixteen hex characters. */
export function freshToken(): string {
  return randomUUID().replace(/-/g, "").slice(0, 16);
}

/** A preset as its card opens it, named: a whole board, as the page sends one. */
export function presetBoard(presetName: string, boardName: string): DesignSnapshotFields {
  const preset = BOARD_PRESETS.find((p) => p.name === presetName);
  if (!preset) throw new Error(`no ${presetName} preset`);
  return {
    ...presetDesignFields(preset),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName,
    finSystem: "fcs2",
  };
}

export interface ProFileFormFields {
  kind: string;
  system?: string;
  token: string;
  /** The board, or any text to send in its place. */
  payload: DesignSnapshotFields | string;
}

/** The request's body, written the way the page's form writes it: the four fields, urlencoded. */
export function proFileForm(fields: ProFileFormFields): string {
  return new URLSearchParams({
    [PRO_FILE_FIELDS.kind]: fields.kind,
    [PRO_FILE_FIELDS.system]: fields.system ?? "imperial",
    [PRO_FILE_FIELDS.token]: fields.token,
    [PRO_FILE_FIELDS.payload]: typeof fields.payload === "string" ? fields.payload : JSON.stringify(fields.payload),
  }).toString();
}

/** Sends one request to the route from outside the page (no browser headers), as the visitor at `address`. */
export function postProFile(page: Page, address: string, body: string, headers: Record<string, string> = {}): Promise<APIResponse> {
  return page.request.post(PRO_FILE_ROUTE, {
    data: body,
    headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": address, ...headers },
    // A refusal is an answer to read, never a failure of the test's own.
    failOnStatusCode: false,
    timeout: 60_000,
  });
}

/** What the answer told the page through the token's cookie, or null when it set none. */
export function resultCookieOf(response: APIResponse, token: string): string | null {
  const prefix = `${proFileCookieName(token)}=`;
  for (const header of response.headersArray()) {
    if (header.name.toLowerCase() !== "set-cookie") continue;
    // One header per cookie, or several joined by a line break, depending on the transport.
    for (const line of header.value.split("\n")) {
      if (line.startsWith(prefix)) return line.slice(prefix.length).split(";")[0];
    }
  }
  return null;
}

/** Every request the page sends to the route from now on, in the order sent. Call it before the first `goto`. */
export function routeRequestsOf(page: Page): Request[] {
  const requests: Request[] = [];
  page.context().on("request", (request: Request) => {
    if (new URL(request.url()).pathname === PRO_FILE_ROUTE) requests.push(request);
  });
  return requests;
}
