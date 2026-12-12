/**
 * Server-side read of the shaper's own display name for App Default Settings' COMMUNITY group (Phase 21, D-04, D-22).
 *
 * `app/layout.tsx` awaits this beside the other account hand-offs and passes the result to `CommunityProvider`. The
 * browser receives `{ kind: "signed-in", displayName, premium }` or `{ kind: "signed-out" }` and never a claim: premium is
 * decided here by the one reader `isPremiumClaims` (`lib/premium.ts`), and the name is the session's own, read with the
 * session's own `userId`. A failed read (a database hiccup, or the column not there yet between a deploy and the
 * production migration) reads as no name — never a broken page, as `lib/units-server.ts` degrades.
 *
 * The stand-in (the browser suite only): the suite runs signed out under fake Clerk keys, so under the Shop stand-in's
 * `free`, `pro` or `founder` cookie (`lib/shop/shop-stand-in.ts`) a signed-out visitor plays a signed-in shaper of that
 * kind, and their display name lives in this dev server's memory, kept per `shaper-community-stand-in-session` cookie
 * (set on the first write) in one map on `globalThis` — so the Server Action and the layout share it across the bundler's
 * copies of this module and across a hot reload, as `lib/rack-stand-in-server.ts` keeps the practice rack's saves.
 * `process.env.NODE_ENV` and `process.env.SHAPER_SHOP_STAND_IN` are passed as literal property accesses, never through a
 * variable, because that literal form is what Next inlines at build time — so a production build reads `"production"`
 * and the stand-in is dead there. Nothing under `components/` imports this file.
 */

import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { readDisplayNamePreference } from "./db/queries";
import { isPremiumClaims } from "./premium";
import { SHOP_STAND_IN_COOKIE, shopStandInChoice, shopStandInEnabled, shopStandInViewer } from "./shop/shop-stand-in";

/** What the browser is told about the shaper's display name. Never a claim, never anyone else's name. */
export type CommunityHandoff =
  | { kind: "signed-out" }
  | { kind: "signed-in"; displayName: string | null; premium: boolean };

/** The stand-in's session cookie: which in-memory display name this browser plays. */
export const COMMUNITY_STAND_IN_SESSION_COOKIE = "shaper-community-stand-in-session";

const STORE_KEY = "__shaperCommunityDisplayNames";

/** Every stand-in session's display name, by session id. */
function standInDisplayNames(): Map<string, string> {
  const holder = globalThis as typeof globalThis & { [STORE_KEY]?: Map<string, string> };
  holder[STORE_KEY] ??= new Map();
  return holder[STORE_KEY];
}

/** A session id as the stand-in keeps it, or null for none (or anything unreadable). */
function standInSession(raw: string | undefined): string | null {
  return raw !== undefined && /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : null;
}

/**
 * The signed-in viewer the Shop stand-in's cookie plays (`free`, `pro` or `founder`), or null when the stand-in is off
 * (a production build, the flag unset) or the cookie plays nobody signed in.
 */
async function standInViewer(): Promise<{ premium: boolean } | null> {
  if (!shopStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_SHOP_STAND_IN })) return null;
  const viewer = shopStandInViewer(shopStandInChoice((await cookies()).get(SHOP_STAND_IN_COOKIE)?.value));
  return viewer.signedIn ? { premium: viewer.premium } : null;
}

export async function resolveCommunityHandoff(): Promise<CommunityHandoff> {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    const viewer = await standInViewer();
    if (viewer === null) return { kind: "signed-out" };
    const session = standInSession((await cookies()).get(COMMUNITY_STAND_IN_SESSION_COOKIE)?.value);
    const displayName = session === null ? null : (standInDisplayNames().get(session) ?? null);
    return { kind: "signed-in", displayName, premium: viewer.premium };
  }
  let displayName: string | null = null;
  try {
    displayName = await readDisplayNamePreference(userId);
  } catch (error) {
    console.error("Shaper: failed to read the display name", error);
    displayName = null;
  }
  return { kind: "signed-in", displayName, premium: isPremiumClaims(sessionClaims) };
}

/**
 * The stand-in's save for a signed-out caller: true when the stand-in took it (the name, already read and checked by the
 * Server Action, is now kept for this browser's session; `null` clears it); false when the stand-in is off or the cookie
 * plays nobody signed in, so nothing was stored anywhere.
 */
export async function saveStandInDisplayName(name: string | null): Promise<boolean> {
  if ((await standInViewer()) === null) return false;
  const cookieStore = await cookies();
  let session = standInSession(cookieStore.get(COMMUNITY_STAND_IN_SESSION_COOKIE)?.value);
  if (session === null) {
    session = randomUUID();
    cookieStore.set(COMMUNITY_STAND_IN_SESSION_COOKIE, session, { path: "/", httpOnly: true, sameSite: "lax" });
  }
  const names = standInDisplayNames();
  if (name === null) names.delete(session);
  else names.set(session, name);
  return true;
}
