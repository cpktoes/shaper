/**
 * Back where they were, and other tabs and devices (Phase 29, plan 29-11; BILL-03, BILL-08).
 *
 * The small rules a browser follows around a purchase, kept apart from the screens that use them
 * (`components/billing/plan-return.tsx`, `components/billing/agreement-window.tsx`) and from the server's answer
 * (`myPlanStamp` in `app/actions/billing.ts`), so each can be checked on its own.
 *
 * **The page to come back to.** A shaper who goes to pay is usually in the middle of a board. On every move between
 * pages the browser remembers the page it is on, unless nobody works there (the plans page itself, Terms, Privacy and
 * Contact), and the agreement window sends that page to the server with the press. It is kept in this tab's own
 * memory for the visit and nowhere else. The browser never goes to it, links to it or judges it: the server matches it
 * against its own list of the app's pages (`safeReturnPath`), and anything else is the home page (threat T-29-47).
 *
 * **The stamp.** A short text that says what plan an account holds and when that could change: the plan, the moment a
 * paid plan stops counting, and the end of a gift. It names no account, no customer and no price. Two stamps are the
 * same text exactly when nothing a page draws has changed, so a tab can tell a change from no change without being
 * handed the plan itself.
 *
 * **The quiet check.** A tab that comes to the front asks for the stamp, at once the first time and then no more than
 * once in thirty seconds, and reads its page again when the answer shows a change. The first answer is held against the
 * plan the page was drawn for; every later one against the answer before it.
 *
 * **Back from Stripe's tab.** Your plan opens Stripe's page in a tab of its own (`components/billing/stripe-tab.ts`), so a
 * shaper comes back by changing tabs, often in under thirty seconds, and Stripe's own message about what they did there
 * may not have arrived. So the first return after such a press, however late, and every return for ten minutes after it
 * reads the plan from Stripe itself, whatever the quiet check's thirty seconds say. More than the first, because the words
 * on where to press at Stripe stand in the app: a shaper may come back to read them before anything is changed. Never
 * twice within two seconds, though, unless Stripe has been opened again in between: a window hears of one return more than
 * once, and gets the keyboard back for other reasons too.
 *
 * **The channel.** A tab that has just found the shaper's new plan says so on one named channel, and this browser's
 * other tabs read their pages again. The message says nothing: each tab asks the server for itself.
 *
 * Pure: no React, browser, database, request or Stripe.
 */

import { paidStanding, type AccountRecord } from "@/lib/entitlements/reader";
import type { TierId } from "@/lib/entitlements/tier-table";

/** Where the page to come back to is kept: this tab's own memory, for the visit. */
export const PLAN_RETURN_PATH_KEY = "shaper-plan-return-path";

/** The channel on which one tab tells this browser's other tabs that the shaper's plan has changed. */
export const PLAN_CHANNEL = "shaper-plan";

/** A tab that comes to the front asks for the stamp no more often than this. */
export const PLAN_CHECK_EVERY_MS = 30_000;

/** For this long after Stripe's page was opened in a tab of its own, every return to the app reads the plan from Stripe. */
export const STRIPE_VISIT_MS = 10 * 60_000;

/** Two returns closer together than this are one return. */
export const STRIPE_READ_APART_MS = 2_000;

/**
 * Pages nobody is working on a board at, so none is a place to come back to: the plans page, Terms, Privacy and
 * Contact, and the page the browser tests see where Stripe's own would be (never served on the live site;
 * `plan-return-rules.test.ts` holds its address equal to the stand-in's).
 */
const NEVER_REMEMBERED: readonly string[] = ["/pricing", "/terms", "/privacy", "/contact", "/test-stripe"];

/** The page to remember for this address's path, or null for a page that is never remembered. */
export function pathToRemember(pathname: string | null): string | null {
  if (pathname === null || pathname === "") return null;
  return NEVER_REMEMBERED.includes(pathname) ? null : pathname;
}

const when = (moment: Date | null | undefined): string => (moment ? moment.toISOString() : "");

/**
 * The stamp for an account: the plan in force, the moment its paid plan stops counting (by the reader's own rule), and
 * the end of its gift. `tier` is the plan the server would draw the page for; `record` is the account's own record.
 */
export function planStamp(tier: TierId, record: AccountRecord | null, now: Date): string {
  return [tier, when(paidStanding(record, now)?.until), when(record?.grantEndsAt)].join("|");
}

/** The plan a stamp names: the text before its first bar. */
export function stampTier(stamp: string): string {
  const bar = stamp.indexOf("|");
  return bar === -1 ? stamp : stamp.slice(0, bar);
}

/** Whether a tab that has just come to the front may ask now. `lastMs` is when it last asked, or null for never. */
export function planCheckDue(nowMs: number, lastMs: number | null): boolean {
  if (lastMs === null) return true;
  // A clock that was set back must not shut the tab out for good.
  if (nowMs < lastMs) return true;
  return nowMs - lastMs >= PLAN_CHECK_EVERY_MS;
}

/**
 * Whether a tab that has just come to the front reads the plan from Stripe itself. `openedMs` is when it last opened
 * Stripe's page in a tab of its own, and `readMs` when it last read the plan for a return; null for never.
 */
export function stripeReadDue(nowMs: number, openedMs: number | null, readMs: number | null): boolean {
  if (openedMs === null) return false;
  if (readMs === null || readMs < openedMs) return true;
  if (nowMs - readMs < STRIPE_READ_APART_MS) return false;
  return nowMs - openedMs < STRIPE_VISIT_MS;
}

/**
 * Whether an answer means the page should be read again. The first answer is held against the plan the page was drawn
 * for; every later one against the answer before it, the page having been drawn again for that one already.
 */
export function planChanged(input: { stamp: string; lastStamp: string | null; pageTier: TierId }): boolean {
  if (input.lastStamp === null) return stampTier(input.stamp) !== input.pageTier;
  return input.stamp !== input.lastStamp;
}
