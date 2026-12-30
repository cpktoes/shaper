/**
 * Where a shaper lands when Stripe's page sends them back (Phase 29, threat T-29-03).
 *
 * The app tells Stripe two addresses when it makes a checkout: where to send the buyer when they have paid, and where
 * when they back out. Both are built from two things a browser supplies, the site it is on and the page it came from,
 * and neither is trusted:
 *
 * - **The site** is matched against a fixed list, the live site and this machine's own dev servers, and the address
 *   used is the list's own spelling, never the text that was sent (`allowedOrigin`). Anything else is no site at all.
 *   A dev server's address is on the list only outside a production build (29-REVIEW IN-03): the live site is a
 *   production build, and there `localhost` is no site at all. The one exception is a sitting with test money on the
 *   built app, on the founder's own Mac (Phase 32, `localSittingOpen`). It is closed unless the start line opened it.
 * - **The page** is matched against a fixed list of the app's own pages (`safeReturnPath`). Anything else, however it
 *   is dressed up, is the home page. A question mark, a hash and everything after either are dropped.
 *
 * So no return address can point anywhere but the app's own pages on the app's own site, and nothing typed into an
 * address can ride along.
 *
 * **The mark says where the shaper has been, never what they have.** `?plan=welcome` on an address means "this browser
 * has just come back from paying", and all it does is make the page ask the server what the shaper's plan is. Anyone
 * can type it, and typing it unlocks nothing: the plan is read from Stripe on the server every time.
 *
 * Pure on purpose: no framework, no database, no Stripe (`lib/billing/stripe-isolation.test.ts` holds that).
 */

/** The live site, spelled once. */
export const LIVE_ORIGIN = "https://www.shaperassistant.com";

/** The name of the mark in an address: `?plan=...`. */
export const PLAN_MARK = "plan";
/** The mark's value on the way back from paying for a plan. */
export const PLAN_MARK_WELCOME = "welcome";
/** The mark's value on the way back from changing a plan. */
export const PLAN_MARK_CHANGED = "changed";

export type PlanMarkValue = typeof PLAN_MARK_WELCOME | typeof PLAN_MARK_CHANGED;

/** Every page of the app a shaper can be sent back to. Anything not on this list is answered with the home page. */
export const RETURN_PATHS = [
  "/",
  "/pricing",
  "/shop",
  "/design/outline",
  "/design/rocker",
  "/design/bottom",
  "/design/rails",
  "/design/volume",
  "/design/fins",
  "/design/summary",
  "/design/3d",
] as const;

export type ReturnPath = (typeof RETURN_PATHS)[number];

/** The page to fall back on. */
export const HOME_PATH: ReturnPath = "/";

/**
 * The page to send a shaper back to: `value` itself when it is one of the app's own pages (with anything after a `?`
 * or `#` dropped), else the home page. Never throws, whatever it is handed.
 */
export function safeReturnPath(value: unknown): ReturnPath {
  if (typeof value !== "string") return HOME_PATH;
  const cut = value.search(/[?#]/);
  const path = cut === -1 ? value : value.slice(0, cut);
  // An exact match against the list, with no decoding and no tidying: a path that needs either is not on the list.
  return RETURN_PATHS.find((known) => known === path) ?? HOME_PATH;
}

/**
 * True only for a sitting with test money on the built app (Phase 32, plan 32-05): `scripts/stripe-dev.ts --built` hands
 * the app the setting, in memory, as exactly `1`, and Vercel's own word for the place is missing, empty or
 * `development`. Anything else is closed. So on Vercel, live or Preview, the setting does nothing even if somebody sets
 * it there by mistake.
 *
 * In every place this can be open, the app has no use for a live key either: `keyPlace` (`stripe-client.ts`) takes one
 * only where Vercel's word is `production`. A test holds the two rules together, so no key is asked about here.
 */
export function localSittingOpen(setting: string | undefined, vercelEnv: string | undefined): boolean {
  return setting === "1" && (vercelEnv === undefined || vercelEnv === "" || vercelEnv === "development");
}

/**
 * The site to send a shaper back to, or null when the browser's own account of where it is cannot be used. The answer
 * is always the list's own spelling: the live site, or `http://localhost:` and a port number.
 *
 * `productionBuild` is true in a production build, where only the live site is a site. Left out, it is read from the
 * literal `process.env.NODE_ENV`, the form Next writes in as "production" when it builds. A test hands it in.
 *
 * `localSitting` is the one way past that, and is closed on the live site (`localSittingOpen`). Its two settings are not
 * written in by a build: the server looks them up on each press, so the same build takes `localhost` in a sitting and
 * refuses it anywhere else.
 */
export function allowedOrigin(
  origin: unknown,
  productionBuild: boolean = process.env.NODE_ENV === "production",
  localSitting: boolean = localSittingOpen(process.env.SHAPER_LOCAL_SITTING, process.env.VERCEL_ENV),
): string | null {
  if (typeof origin !== "string") return null;
  if (origin === LIVE_ORIGIN) return LIVE_ORIGIN;
  if (productionBuild && !localSitting) return null;
  const local = /^http:\/\/localhost:([1-9][0-9]{0,4})$/.exec(origin);
  if (local === null) return null;
  const port = Number(local[1]);
  return port <= 65535 ? `http://localhost:${port}` : null;
}

/** A page's address with the mark set: `/pricing?plan=welcome`. */
export function withPlanMark(path: ReturnPath, value: PlanMarkValue): string {
  return `${path}?${PLAN_MARK}=${value}`;
}

/** The mark an address carries, or null for no mark and for any value that is not one of the two. */
export function planMarkOf(value: unknown): PlanMarkValue | null {
  return value === PLAN_MARK_WELCOME || value === PLAN_MARK_CHANGED ? value : null;
}
