/**
 * The Community Board Shop's stand-in, on the server (Phase 21, D-21): whether this request takes the stand-in path,
 * which choice its cookie asks for, and — since 21-03 — this browser session's stand-in ratings (and, since quick
 * 261213-34o, their removal), reports, hides and, since quick 261213-363, the founder's Unhide. The
 * rules are `lib/shop/shop-stand-in.ts`'s; this file only reads the request and keeps the session's writes.
 *
 * It passes the literal `process.env.NODE_ENV` and `process.env.SHAPER_SHOP_STAND_IN` property accesses, never through
 * a variable, because that literal form is what Next inlines at build time — so a production build reads
 * `"production"` and the stand-in is dead there (T-21-03). Nothing under `components/` imports this file; its importers
 * are `lib/shop-server.ts` (the reads) and `app/actions/shop.ts` (the five writes), and a few readers of the founder's
 * cookie pinned in `lib/shop/shop-source.test.ts`.
 *
 * The writes live in memory on the dev server (never a database — the browser suite has none), in maps hung on
 * `globalThis` keyed by the `shaper-shop-stand-in-session` cookie, so the Server Action and the page share them even
 * where the bundler gives them separate copies of this module, and so they survive a hot reload (the practice rack's
 * pattern, `lib/rack-stand-in-server.ts`).
 */

import { cookies } from "next/headers";
import { takeContactSendSlot, type ContactSendStore } from "./contact/rate-limit";
import type { ShopRefusal } from "./shop/shop-refusal";
import {
  SHOP_STAND_IN_COOKIE,
  SHOP_STAND_IN_FLAKY_ID,
  SHOP_STAND_IN_SESSION_COOKIE,
  shopStandInChoice,
  shopStandInEnabled,
  shopStandInIdOf,
  shopStandInSession,
  shopStandInViewer,
  standInRowsFor,
  type ShopStandInChoice,
  type ShopStandInState,
} from "./shop/shop-stand-in";

const RATINGS_KEY = "__shaperShopStandInRatings";
const HIDDEN_KEY = "__shaperShopStandInHidden";
const BLANKED_KEY = "__shaperShopStandInBlanked";
const REPORTS_KEY = "__shaperShopStandInReports";

type Holder = typeof globalThis & {
  [RATINGS_KEY]?: Map<string, Map<string, number>>;
  [HIDDEN_KEY]?: Map<string, Set<string>>;
  [BLANKED_KEY]?: Map<string, Set<string>>;
  [REPORTS_KEY]?: ContactSendStore;
};

/** Every session's stand-in stars, by session then board. */
function standInRatings(session: string): Map<string, number> {
  const holder = globalThis as Holder;
  holder[RATINGS_KEY] ??= new Map();
  let ratings = holder[RATINGS_KEY].get(session);
  if (!ratings) {
    ratings = new Map();
    holder[RATINGS_KEY].set(session, ratings);
  }
  return ratings;
}

/** Every session's hidden stand-in boards. */
function standInHidden(session: string): Set<string> {
  const holder = globalThis as Holder;
  holder[HIDDEN_KEY] ??= new Map();
  let hidden = holder[HIDDEN_KEY].get(session);
  if (!hidden) {
    hidden = new Set();
    holder[HIDDEN_KEY].set(session, hidden);
  }
  return hidden;
}

/** Every session's boards whose hide blanked their copies' lines (D-27): kept after an Unhide, because that is one-way. */
function standInBlanked(session: string): Set<string> {
  const holder = globalThis as Holder;
  holder[BLANKED_KEY] ??= new Map();
  let blanked = holder[BLANKED_KEY].get(session);
  if (!blanked) {
    blanked = new Set();
    holder[BLANKED_KEY].set(session, blanked);
  }
  return blanked;
}

/** Every session's recent stand-in reports, limited as the real ones are (five an hour). */
function standInReports(): ContactSendStore {
  const holder = globalThis as Holder;
  holder[REPORTS_KEY] ??= new Map();
  return holder[REPORTS_KEY];
}

/** Null when the stand-in is off; else the cookie's choice (null for no cookie — twenty boards, signed out) and the
 * session's own writes. */
export async function shopStandInForRequest(): Promise<{ choice: ShopStandInChoice | null; state: ShopStandInState; session: string } | null> {
  if (!shopStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_SHOP_STAND_IN })) return null;
  const cookieStore = await cookies();
  const session = shopStandInSession(cookieStore.get(SHOP_STAND_IN_SESSION_COOKIE)?.value);
  return {
    choice: shopStandInChoice(cookieStore.get(SHOP_STAND_IN_COOKIE)?.value),
    state: { ratings: standInRatings(session), hidden: standInHidden(session), blanked: standInBlanked(session) },
    session,
  };
}

/** The stand-in in play for a signed-in cookie, or null (the stand-in is off, or the cookie plays a signed-out reader). */
async function signedInStandIn() {
  const standIn = await shopStandInForRequest();
  if (!standIn || !shopStandInViewer(standIn.choice).signedIn) return null;
  return standIn;
}

const NOT_PUBLIC: ShopRefusal = { ok: false, reason: "not-public" };

/**
 * The stand-in's rating (21-03): null when this request is not a signed-in stand-in (the action then answers
 * `signed-out`); else the same refusals the real path gives — a board not in the Shop (or the flaky one) is `not-public`,
 * the reader's own is `own-board` — or the board's figures with the session's stars folded in.
 */
export async function standInRateForRequest(
  modelId: unknown,
  stars: unknown,
): Promise<{ ok: true; average: number | null; count: number } | ShopRefusal | null> {
  const standIn = await signedInStandIn();
  if (!standIn) return null;
  const id = shopStandInIdOf(modelId);
  if (id === null || typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5) return NOT_PUBLIC;
  const row = standInRowsFor(standIn.choice, standIn.state).find((r) => r.id === id);
  if (!row || id === SHOP_STAND_IN_FLAKY_ID) return NOT_PUBLIC;
  if (row.own) return { ok: false, reason: "own-board" };
  standInRatings(standIn.session).set(id, stars);
  const rated = standInRowsFor(standIn.choice, standIn.state).find((r) => r.id === id);
  return { ok: true, average: rated?.ratingAverage ?? null, count: rated?.ratingCount ?? 0 };
}

/**
 * The stand-in's removal of a rating (quick 261213-34o): null when this request is not a signed-in stand-in; else the
 * rating's own refusals in the same order — `not-public` for a board not in the Shop or the flaky one, `own-board` for
 * the reader's own — then this session's stars on the board are forgotten (a board never rated is a quiet ok) and the
 * board's figures are answered as the Shop now reads them.
 */
export async function standInRemoveRatingForRequest(
  modelId: unknown,
): Promise<{ ok: true; average: number | null; count: number } | ShopRefusal | null> {
  const standIn = await signedInStandIn();
  if (!standIn) return null;
  const id = shopStandInIdOf(modelId);
  if (id === null) return NOT_PUBLIC;
  const row = standInRowsFor(standIn.choice, standIn.state).find((r) => r.id === id);
  if (!row || id === SHOP_STAND_IN_FLAKY_ID) return NOT_PUBLIC;
  if (row.own) return { ok: false, reason: "own-board" };
  standInRatings(standIn.session).delete(id);
  const unrated = standInRowsFor(standIn.choice, standIn.state).find((r) => r.id === id);
  return { ok: true, average: unrated?.ratingAverage ?? null, count: unrated?.ratingCount ?? 0 };
}

/**
 * The stand-in's report (21-03): null when this request is not a signed-in stand-in; else five an hour per session, as
 * the real reports are per account — the sixth is `too-many-reports`. A board not in the Shop is `not-public`; the flaky
 * board's report "fails to send" (`delivered: false`); every other is delivered. Nothing is sent anywhere.
 */
export async function standInReportForRequest(modelId: unknown): Promise<{ ok: true; delivered: boolean } | ShopRefusal | null> {
  const standIn = await signedInStandIn();
  if (!standIn) return null;
  const id = shopStandInIdOf(modelId);
  if (id === null) return NOT_PUBLIC;
  if (!takeContactSendSlot({ store: standInReports(), key: standIn.session, nowMs: Date.now() })) {
    return { ok: false, reason: "too-many-reports" };
  }
  const row = standInRowsFor(standIn.choice, standIn.state).find((r) => r.id === id);
  if (!row) return NOT_PUBLIC;
  return { ok: true, delivered: id !== SHOP_STAND_IN_FLAKY_ID };
}

/**
 * The stand-in's hide (21-03): null when this request is not a signed-in stand-in; else only the `founder` cookie may
 * hide (`not-founder` for `free` and `pro`). A board not in the Shop, and the flaky one, are `not-public`; any other leaves
 * this session's Shop, and its copies' `Started from` lines go blank (`applyStandInState`, D-27).
 */
export async function standInHideForRequest(modelId: unknown): Promise<{ ok: true } | ShopRefusal | null> {
  const standIn = await signedInStandIn();
  if (!standIn) return null;
  if (!shopStandInViewer(standIn.choice).canHide) return { ok: false, reason: "not-founder" };
  const id = shopStandInIdOf(modelId);
  if (id === null) return NOT_PUBLIC;
  const row = standInRowsFor(standIn.choice, standIn.state).find((r) => r.id === id);
  if (!row || id === SHOP_STAND_IN_FLAKY_ID) return NOT_PUBLIC;
  standInHidden(standIn.session).add(id);
  standInBlanked(standIn.session).add(id);
  return { ok: true };
}

/**
 * The stand-in's Unhide (quick 261213-363): null when this request is not a signed-in stand-in; else only the `founder`
 * cookie may unhide (`not-founder` for `free` and `pro`). An id that is no stand-in board, or is not hidden in this session,
 * is `not-public`; otherwise the board leaves the session's hidden set alone — its copies' lines stay blank (D-27).
 */
export async function standInUnhideForRequest(modelId: unknown): Promise<{ ok: true } | ShopRefusal | null> {
  const standIn = await signedInStandIn();
  if (!standIn) return null;
  if (!shopStandInViewer(standIn.choice).canHide) return { ok: false, reason: "not-founder" };
  const id = shopStandInIdOf(modelId);
  const hidden = standInHidden(standIn.session);
  if (id === null || !hidden.has(id)) return NOT_PUBLIC;
  hidden.delete(id);
  return { ok: true };
}
