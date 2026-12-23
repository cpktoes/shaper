import { randomUUID } from "node:crypto";
import { test, type APIResponse, type Page, type Request, type Route } from "@playwright/test";
import { PRO_FILE_DELIVERY_TEST_KEY, type ProFileDeliveryWay } from "../../components/pro-files/pro-file-delivery";
import { presetDesignFields } from "../../lib/blanks/preset-blanks";
import { BOARD_PRESETS } from "../../lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "../../lib/geometry/volume";
import type { DesignSnapshotFields } from "../../lib/models/design-snapshot";
import { PRO_FILE_FIELDS, PRO_FILE_ROUTE, proFileCookieName } from "../../lib/pro-files/protocol";

/**
 * Helpers for the Pro files made on the server (Phase 26): a visitor of the test's own, so one test's files never count
 * against another's 25 an hour; a request written the way the page writes it; a watch on every request the page sends
 * to the route; which of the two ways to save the page uses; and the route held, or answered without the server.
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

/** The route's address as a pattern for `page.route`, whatever the host and port. */
const ROUTE_PATTERN = `**${PRO_FILE_ROUTE}`;

/**
 * Picks which way this page saves a Pro file, one tap (`form`) or two (`blob`), through the session-storage key a
 * development build reads (`components/pro-files/pro-file-delivery.ts`). Call it before the first `goto`.
 */
export async function useDelivery(page: Page, way: ProFileDeliveryWay): Promise<void> {
  await page.addInitScript(([key, value]) => window.sessionStorage.setItem(key, value), [PRO_FILE_DELIVERY_TEST_KEY, way] as const);
}

/** A hold on the route: how many requests are waiting, and two ways to end the wait. */
export interface RouteHold {
  /** How many requests to the route are being held. */
  held(): number;
  /** Lets every held request through to the server, and every later one too. */
  release(): Promise<void>;
  /** Fails every held request as a dropped connection would, and lets every later one through. */
  drop(): Promise<void>;
}

/** Holds every request to the route until the test lets it go, so the page's "Preparing…" can be read. */
export async function holdRoute(page: Page): Promise<RouteHold> {
  const waiting: Route[] = [];
  let open = false;
  const handler = async (route: Route) => {
    if (open) await route.fallback();
    else waiting.push(route);
  };
  await page.route(ROUTE_PATTERN, handler);
  const end = async (each: (route: Route) => Promise<void>) => {
    open = true;
    await page.unroute(ROUTE_PATTERN, handler);
    for (const route of waiting.splice(0)) await each(route).catch(() => {});
  };
  return {
    held: () => waiting.length,
    release: () => end((route) => route.continue()),
    drop: () => end((route) => route.abort("connectionfailed")),
  };
}

/** What the route answers in a test's place: a status and the result value its cookie carries (`err:cap:12`, ...). */
export interface RouteAnswer {
  status: number;
  result: string;
}

/**
 * Answers every request to the route with `answer`, without reaching the server, until the returned function is called.
 * The answer carries the token's cookie the way the route sets it; and because a cookie set by an intercepted answer is
 * not kept by every browser, the cookie is also set on the browser itself before the answer goes, its name read from the
 * token in the request's posted body. Answers how many requests it has answered.
 */
export async function answerRoute(page: Page, answer: RouteAnswer): Promise<{ answered(): number; stop(): Promise<void> }> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  let answered = 0;
  const handler = async (route: Route) => {
    const token = new URLSearchParams(route.request().postData() ?? "").get(PRO_FILE_FIELDS.token);
    if (token === null) throw new Error("a request to the route carried no token");
    const name = proFileCookieName(token);
    await page.context().addCookies([{ name, value: answer.result, url: baseURL }]);
    answered += 1;
    await route.fulfill({
      status: answer.status,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "set-cookie": `${name}=${answer.result}; Path=/; Max-Age=60; SameSite=Lax`,
      },
      body: "Answered by the test.",
    });
  };
  await page.route(ROUTE_PATTERN, handler);
  return { answered: () => answered, stop: () => page.unroute(ROUTE_PATTERN, handler) };
}

/**
 * Answers every request to the route the way the host itself would when the route never got to answer (a timeout, a
 * body it refuses): a status and a short page, with no cookie for the token at all. Until the returned function is
 * called. Answers how many requests it has answered.
 */
export async function answerRouteWithoutCookie(page: Page, status: number): Promise<{ answered(): number; stop(): Promise<void> }> {
  let answered = 0;
  const handler = async (route: Route) => {
    answered += 1;
    await route.fulfill({
      status,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      body: "An error page of the host's own, answered by the test.",
    });
  };
  await page.route(ROUTE_PATTERN, handler);
  return { answered: () => answered, stop: () => page.unroute(ROUTE_PATTERN, handler) };
}
