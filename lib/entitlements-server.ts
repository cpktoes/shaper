/**
 * The server's one way to ask what an account may do (Phase 25, SRV-02). Every server check that used to read the Pro
 * mark set by hand in Clerk asks here instead, and gets the answer of the one reader over the one tier table
 * (`lib/entitlements/reader.ts`, `lib/entitlements/tier-table.ts`).
 *
 * Where the answer comes from:
 *
 * - **Who is asking** is the session's user id, and nothing else from the session. The token's claims are never read
 *   here, so a mark someone sets by hand in Clerk's dashboard turns nothing on.
 * - **Signed in:** the account's own record (`readAccountEntitlement`), read once per request however many checks ask.
 *   An account with no record is a free account. A read that fails is reported as `unreadable`, never as a quiet free
 *   answer: a check that writes asks `requireEntitlements()`, which throws `TIER_UNREADABLE_MESSAGE` instead of
 *   guessing, and a page that only draws asks `resolveEntitlements()` and gets the free answer beside the fact that
 *   it could not check.
 * - **Signed out:** never a database read. A visitor is free. In the browser suite alone, the brand stand-in's cookie
 *   (`lib/brand/brand-stand-in.ts`) hands the reader a pretend high-tier record, so a signed-out test can see what a Pro
 *   shaper sees; the reader still decides under the real switch, exactly as it would for a real account.
 * - **The go-live switch** is the server setting `SHAPER_TIERS_LIVE` (D-01): on only when it is exactly `1`, and never
 *   on a Preview deployment (D-17). Off means exactly today's site (D-04).
 * - **The dev picker** (D-05, D-07, D-18): outside a production build and with `SHAPER_TIER_PICKER` exactly `1`, the
 *   `shaper-tier-view` cookie picks a view. A picked tier overrides a signed-in account's own record without reading
 *   it; no cookie is My own account, and the record (or a signed-out visitor) decides as usual. The picker is a view
 *   and never a grant: this file imports no database client and writes nothing (`lib/entitlements/purity.test.ts`).
 *
 * `process.env.NODE_ENV` and the four settings are read as literal property accesses, never through a variable,
 * because that literal form is what Next inlines at build time: a production build reads `"production"`, so the picker
 * and the stand-in are dead there and the request's cookies are never even opened for them.
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { cache } from "react";
import { BRAND_STAND_IN_COOKIE, brandStandInChoice, brandStandInEnabled } from "./brand/brand-stand-in";
import { readAccountEntitlement } from "./db/queries";
import {
  PRETEND_HIGH_RECORD,
  TIER_VIEW_COOKIE,
  entitlementsFor,
  switchIsOn,
  tierViewChoice,
  tierViewEnabled,
  toHandoff,
  type AccountRecord,
  type Entitlements,
  type EntitlementsHandoff,
  type TierView,
} from "./entitlements/reader";

/** What a check that writes says when the account's tier could not be read: it refuses instead of guessing. */
export const TIER_UNREADABLE_MESSAGE = "Couldn't check your account just now. Try again.";

/** One request's answer: who asked, whether their record could be read, the dev view in force, and what they may do. */
export interface ResolvedEntitlements {
  /** The signed-in account's id, or null for a signed-out visitor. */
  userId: string | null;
  /** True when a signed-in account's record could not be read. `entitlements` is then the free answer. */
  unreadable: boolean;
  /** The dev picker's view, or null (always null in a production build). */
  view: TierView | null;
  entitlements: Entitlements;
}

/** Is the go-live switch on for this server? */
function tiersLive(): boolean {
  return switchIsOn(process.env.SHAPER_TIERS_LIVE, process.env.VERCEL_ENV);
}

/** May the dev picker's cookie be read on this server? Never in a production build. */
function pickerEnabled(): boolean {
  return tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER });
}

/** The dev picker's view for this request, or null. Answers null before the request's cookies are ever opened unless the picker is enabled. */
async function devTierView(): Promise<TierView | null> {
  if (!pickerEnabled()) return null;
  return tierViewChoice((await cookies()).get(TIER_VIEW_COOKIE)?.value);
}

/** Does the browser suite's brand stand-in say this signed-out visitor plays a Pro shaper? Never in a production build. */
async function brandStandInPlaysPro(): Promise<boolean> {
  if (!brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })) return false;
  return brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value) !== null;
}

/** True for a view that names a tier outright, which needs no record at all. */
function namesATier(view: TierView | null): boolean {
  return view === "free" || view === "low" || view === "high";
}

/**
 * Works out this request's answer. `resolveEntitlements` below is the same thing remembered for the length of one
 * request, and is what checks call.
 */
export async function resolveEntitlementsNow(): Promise<ResolvedEntitlements> {
  const { userId } = await auth();
  const view = await devTierView();

  let record: AccountRecord | null = null;
  let unreadable = false;
  if (userId) {
    // A picked tier answers on its own, so the account's record is not read at all (D-07).
    if (!namesATier(view)) {
      try {
        record = await readAccountEntitlement(userId);
      } catch {
        // Never the id and never the caught error: the database's own message can carry the account's id.
        unreadable = true;
        console.error("Shaper: an account's tier could not be read");
      }
    }
  } else if (await brandStandInPlaysPro()) {
    record = PRETEND_HIGH_RECORD;
  }

  return {
    userId: userId ?? null,
    unreadable,
    view,
    entitlements: entitlementsFor({ record, switchOn: tiersLive(), view, now: new Date() }),
  };
}

/** What the caller of this request may do. One record read per request, however many checks ask. */
export const resolveEntitlements = cache(resolveEntitlementsNow);

/**
 * An answer's entitlements, or a throw of `TIER_UNREADABLE_MESSAGE` when the account's record could not be read. The
 * one place the "could not read" case turns into a stop, so a check that writes never sees the ready-made free answer
 * that travels beside it.
 */
export function entitlementsOrThrow(resolved: Pick<ResolvedEntitlements, "unreadable" | "entitlements">): Entitlements {
  if (resolved.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);
  return resolved.entitlements;
}

/**
 * What the caller may do, for a check that WRITES: the answer, or a throw when the account's record could not be read.
 * A record that could not be read is not a free account, and guessing free would publish a Pro shaper's private board.
 * Use `resolveEntitlements` only on a path that merely draws; every Server Action that writes asks here, and
 * `lib/entitlements/server-trust.test.ts` holds that line (review WR-04).
 */
export async function requireEntitlements(): Promise<Entitlements> {
  return entitlementsOrThrow(await resolveEntitlements());
}

/**
 * What ANOTHER account may do, from its record (the Shop's logo beside a board: the question is about the board's
 * owner, not the visitor). No view is ever applied and no cookie is read, so the dev picker can never change someone
 * else's tier.
 */
export function ownerEntitlements(record: AccountRecord | null): Entitlements {
  return entitlementsFor({ record, switchOn: tiersLive(), view: null, now: new Date() });
}

/**
 * What a stand-in's pretend viewer may do (the browser suite's signed-out stand-ins): the dev picker's view when one
 * is in force, otherwise the reader over a pretend high-tier record (`pretendPro`) or no record, under the real switch.
 */
export async function standInEntitlements(pretendPro: boolean): Promise<Entitlements> {
  return entitlementsFor({
    record: pretendPro ? PRETEND_HIGH_RECORD : null,
    switchOn: tiersLive(),
    view: await devTierView(),
    now: new Date(),
  });
}

/**
 * This request's answer as plain JSON for the page. `picker` is null wherever the dev picker is not shown (every
 * production build); otherwise it carries the picked view (null for My own account, D-18) and the real switch.
 */
export async function resolveEntitlementsHandoff(): Promise<EntitlementsHandoff> {
  const resolved = await resolveEntitlements();
  return toHandoff(resolved.entitlements, {
    unreadable: resolved.unreadable,
    picker: pickerEnabled() ? { choice: resolved.view, switchOn: tiersLive() } : null,
  });
}
