/**
 * Server-side read of the shaper's own display name for App Default Settings' COMMUNITY group (Phase 21, D-04, D-22).
 *
 * `app/layout.tsx` awaits this beside the other account hand-offs and passes the result to `CommunityProvider`. The
 * browser receives `{ kind: "signed-in", displayName, premium }` or `{ kind: "signed-out" }` and never a claim. `premium`
 * is the one reader's answer to "does this account have branding?" (`resolveEntitlements` in
 * `lib/entitlements-server.ts`, Phase 25, SRV-02): the account's own record over the one tier table, the same answer
 * the brand handoff gives. The session gives this file the account's id and nothing else; its claims are never read,
 * so a Pro mark set by hand in Clerk turns nothing on. An account whose tier could not be read is answered as one with
 * no record (free with the go-live switch off or on, and in its interim state what every signed-in shaper has), which
 * is right for a path that only draws. The name is the session's own, read with the session's own `userId`. A
 * failed read (a database hiccup, or the column not there yet between a deploy and the production migration) reads as
 * no name — never a broken page, as `lib/units-server.ts` degrades.
 *
 * The stand-in (the browser suite only): the suite runs signed out under fake Clerk keys, so under the Shop stand-in's
 * `free`, `pro` or `founder` cookie (`lib/shop/shop-stand-in.ts`) a signed-out visitor plays a signed-in shaper of that
 * kind. The cookie only says whose part the visitor plays. Whether that pretend shaper has branding is still the
 * reader's answer (`standInEntitlements`: a pretend high-tier record for `pro` and `founder`, no record for `free`,
 * under the real go-live switch, and the dev picker wins when it is in force, D-07), and the brand stand-in's cookie
 * plays no part in it. Their display name lives in this dev server's memory, kept per `shaper-community-stand-in-session` cookie
 * (set on the first write) in one map on `globalThis` — so the Server Action and the layout share it across the bundler's
 * copies of this module and across a hot reload, as `lib/rack-stand-in-server.ts` keeps the practice rack's saves.
 * `process.env.NODE_ENV` and `process.env.SHAPER_SHOP_STAND_IN` are passed as literal property accesses, never through a
 * variable, because that literal form is what Next inlines at build time — so a production build reads `"production"`
 * and the stand-in is dead there. Nothing under `components/` imports this file.
 *
 * Since 21-10 (D-31) the hand-off also carries the shaper's `Show my logo in the Shop` switch (`brandInShop`, on unless
 * they turned it off), read beside the display name; the stand-in keeps it per the same session cookie.
 *
 * Since 21-11 (D-36) the signed-in hand-off also says whether the name was read without error (`nameRead`): the dialog
 * that asks for a name opens only on a clean read of none, never on a database hiccup, because it cannot be dismissed.
 * The stand-in gives every session a name to start with (`COMMUNITY_STAND_IN_DEFAULT_NAME`), unless the request carries
 * the no-name cookie, and refuses a name another stand-in shaper holds (D-38) or the reserved name (D-40) as the real
 * database and the real action do.
 */

import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { readBrandInShopPreference, readDisplayNamePreference } from "./db/queries";
import { resolveEntitlements, standInEntitlements } from "./entitlements-server";
import { displayNameKey, isReservedName, standInNameIsTaken } from "./shop/display-name-choice";
import { brandInShopOf } from "./shop/shop-logo";
import {
  COMMUNITY_STAND_IN_DEFAULT_NAME,
  COMMUNITY_STAND_IN_NO_NAME_COOKIE,
  SHOP_STAND_IN_COOKIE,
  SHOP_STAND_IN_DISPLAY_NAMES,
  shopStandInChoice,
  shopStandInEnabled,
  shopStandInViewer,
  type ShopStandInChoice,
} from "./shop/shop-stand-in";

/** What the browser is told about the shaper's display name. Never a claim, never anyone else's name. */
export type CommunityHandoff =
  | { kind: "signed-out" }
  | { kind: "signed-in"; nameRead: boolean; displayName: string | null; premium: boolean; brandInShop: boolean };

/** The stand-in's session cookie: which in-memory display name this browser plays. */
export const COMMUNITY_STAND_IN_SESSION_COOKIE = "shaper-community-stand-in-session";

const STORE_KEY = "__shaperCommunityDisplayNames";

const BRAND_IN_SHOP_KEY = "__shaperCommunityBrandInShop";

/** Every stand-in session's `Show my logo in the Shop` switch, by session id; a missing entry reads as on. */
function standInBrandInShopStore(): Map<string, boolean> {
  const holder = globalThis as typeof globalThis & { [BRAND_IN_SHOP_KEY]?: Map<string, boolean> };
  holder[BRAND_IN_SHOP_KEY] ??= new Map();
  return holder[BRAND_IN_SHOP_KEY];
}

const NAME_KEYS_KEY = "__shaperCommunityDisplayNameKeys";

/**
 * The stand-in's index (D-38) for sessions in the no-name state: each saved name's key, and the session holding it.
 *
 * Only no-name sessions share it. The three Playwright projects run one after another on one server (`workers: 1`), and
 * 21-05's specs save the same fixed names, such as the brand stand-in's, once per project; sharing across every session
 * would refuse the second project its own test. The dialog's specs therefore give each project its own names.
 */
function standInDisplayNameKeys(): Map<string, string> {
  const holder = globalThis as typeof globalThis & { [NAME_KEYS_KEY]?: Map<string, string> };
  holder[NAME_KEYS_KEY] ??= new Map();
  return holder[NAME_KEYS_KEY];
}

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
 * (a production build, the flag unset) or the cookie plays nobody signed in. It says WHO is played and nothing about
 * what they may do: that is asked of the reader, where it is needed.
 */
async function standInViewer(): Promise<{ choice: ShopStandInChoice | null } | null> {
  if (!shopStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_SHOP_STAND_IN })) return null;
  const choice = shopStandInChoice((await cookies()).get(SHOP_STAND_IN_COOKIE)?.value);
  return shopStandInViewer(choice).signedIn ? { choice } : null;
}

/**
 * A stand-in session's current name: the one it saved, else none when the request carries the no-name cookie, else
 * `COMMUNITY_STAND_IN_DEFAULT_NAME`. The default exists so that no browser test written before the dialog (D-36) ever
 * meets it; only the dialog's own specs set the no-name cookie.
 */
async function standInCurrentName(session: string | null): Promise<string | null> {
  const stored = session === null ? undefined : standInDisplayNames().get(session);
  if (stored !== undefined) return stored;
  const noName = (await cookies()).get(COMMUNITY_STAND_IN_NO_NAME_COOKIE)?.value === "1";
  return noName ? null : COMMUNITY_STAND_IN_DEFAULT_NAME;
}

export async function resolveCommunityHandoff(): Promise<CommunityHandoff> {
  const { userId } = await auth();
  if (!userId) {
    const viewer = await standInViewer();
    if (viewer === null) return { kind: "signed-out" };
    const session = standInSession((await cookies()).get(COMMUNITY_STAND_IN_SESSION_COOKIE)?.value);
    const displayName = await standInCurrentName(session);
    // The part the cookie plays goes to the reader as a pretend record; the reader says whether it has branding.
    const premium = (await standInEntitlements(shopStandInViewer(viewer.choice).premium)).has("branding");
    return { kind: "signed-in", nameRead: true, displayName, premium, brandInShop: await standInBrandInShop() };
  }
  // A failed read shows no name and never opens the dialog that asks for one (D-36): `nameRead` says which it was.
  let nameRead = true;
  const [displayName, brandInShop, tier] = await Promise.all([
    readDisplayNamePreference(userId).catch((error: unknown) => {
      nameRead = false;
      console.error("Shaper: failed to read the display name", error);
      return null;
    }),
    // A failed read (or the column not there yet between a deploy and the production migration) reads as on, the default.
    readBrandInShopPreference(userId).catch((error: unknown) => {
      console.error("Shaper: failed to read the Show my logo in the Shop setting", error);
      return null;
    }),
    // The account's own record, through the one reader (one read per request, shared with the brand handoff). A tier
    // that could not be read comes back as the answer of an account with no record, never as a thrown error.
    resolveEntitlements(),
  ]);
  const premium = tier.entitlements.has("branding");
  return { kind: "signed-in", nameRead, displayName, premium, brandInShop: brandInShopOf(brandInShop) };
}

/** This browser's stand-in session, set on its first write. */
async function standInSessionForWrite(): Promise<string> {
  const cookieStore = await cookies();
  let session = standInSession(cookieStore.get(COMMUNITY_STAND_IN_SESSION_COOKIE)?.value);
  if (session === null) {
    session = randomUUID();
    cookieStore.set(COMMUNITY_STAND_IN_SESSION_COOKIE, session, { path: "/", httpOnly: true, sameSite: "lax" });
  }
  return session;
}

/**
 * The stand-in's save for a signed-out caller, of a name the Server Action has already read and checked:
 *
 * - `"off"` — the stand-in is off or the cookie plays nobody signed in; nothing was stored anywhere;
 * - `"reserved"` — the name holds "Shaper Assistant" and the cookie is not `founder`, the stand-in's shaperassistant.com
 *   account (D-40);
 * - `"taken"` — a stand-in board's maker, the default name or, for a session in the no-name state, another such session
 *   already holds it (D-38's index, played in memory); this session's own name in new capitals is never taken;
 * - `"saved"` — kept for this browser's session, which is created on the first write.
 */
export async function saveStandInDisplayName(name: string): Promise<"saved" | "taken" | "reserved" | "off"> {
  const viewer = await standInViewer();
  if (viewer === null) return "off";
  if (isReservedName(name) && viewer.choice !== "founder") return "reserved";

  const cookieStore = await cookies();
  const noName = cookieStore.get(COMMUNITY_STAND_IN_NO_NAME_COOKIE)?.value === "1";
  const existing = standInSession(cookieStore.get(COMMUNITY_STAND_IN_SESSION_COOKIE)?.value);
  const current = await standInCurrentName(existing);
  const ownKey = current === null ? null : displayNameKey(current);
  const key = displayNameKey(name);
  const keys = standInDisplayNameKeys();
  const fixedKeys = new Set([...SHOP_STAND_IN_DISPLAY_NAMES, COMMUNITY_STAND_IN_DEFAULT_NAME].map(displayNameKey));
  const holder = noName ? keys.get(key) : undefined;
  if (standInNameIsTaken({ key, ownKey, fixedKeys, holder, session: existing ?? "" })) return "taken";

  const session = await standInSessionForWrite();
  standInDisplayNames().set(session, name);
  if (noName) {
    if (ownKey !== null && keys.get(ownKey) === session) keys.delete(ownKey);
    keys.set(key, session);
  }
  return "saved";
}

/**
 * The stand-in's `Show my logo in the Shop` for this browser's session (21-10): on unless this session turned it off, and on
 * for a request with no stand-in session at all. Only meaningful under the stand-in; the logo read asks it for the
 * viewer's own board.
 */
export async function standInBrandInShop(): Promise<boolean> {
  const session = standInSession((await cookies()).get(COMMUNITY_STAND_IN_SESSION_COOKIE)?.value);
  return session === null ? true : (standInBrandInShopStore().get(session) ?? true);
}

/**
 * The stand-in's save of `Show my logo in the Shop` for a signed-out caller: true when the stand-in took it (kept for this
 * browser's session), false when the stand-in is off or the cookie plays nobody signed in, so nothing was stored.
 */
export async function saveStandInBrandInShop(value: boolean): Promise<boolean> {
  if ((await standInViewer()) === null) return false;
  const session = await standInSessionForWrite();
  standInBrandInShopStore().set(session, value);
  return true;
}
