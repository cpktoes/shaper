"use server";

/**
 * Server Actions for saving a premium shaper's own brand to their account (Phase 19): the logo with its size, the
 * optional wall logo for the 3D bay with its size (plan 19-09, D-26), and the layout and five lines. Copies `app/actions/fit-defaults.ts`'s shape: `await auth()` runs before any database
 * statement, and the parameter list never accepts a user id, owner id or Clerk id from the client — the writing identity
 * always comes from the session. Mechanically enforced by `lib/db/ownership.test.ts`.
 *
 * D-05: premium is decided on the server, on every write. Right after `await auth()` each action asks the one reader
 * what the account may do (`resolveEntitlements`, over the app's own account record through the tier table; Phase 25,
 * SRV-02) and then `brandWriteAllowed` (signed in AND a tier with branding); a signed-out, free or lapsed caller is
 * refused and nothing is written. The session's claims are never read, so a Pro mark set by hand in Clerk unlocks
 * nothing. The refusal is an answer, never a thrown error and never the stored data: each action returns
 * `{ saved: true }` or `{ saved: false, reason }` (`lib/brand/brand-save-result.ts`), so the provider can tell a save that
 * landed from one the server declined and say so (Phase 19 code review, WR-01).
 *
 * The one thing that IS thrown: an account record that could not be read. That is not an answer about the account, so
 * it is never reported as locked (a paying shaper would be told their brand is no longer theirs) and never guessed as
 * allowed. The action throws before any database statement, the page's write queue tries again on its usual ladder, and
 * if it still can't the row's own "couldn't be saved" line shows, with the shaper's change kept on screen.
 *
 * D-06: the logo, its width and its height are written in one statement (or all three cleared), so they can never
 * disagree, and no line or layout save ever re-sends the logo. The wall logo is the same, in its own three columns: a
 * wall-logo save never names the paper logo's columns, and a paper-logo save never names the wall logo's (D-26).
 *
 * No path or cache revalidation of any kind: the brand provider already shows the change, and a refresh would only send
 * the logo back down in the page (research Pitfall 8).
 *
 * The dev-only stand-in's save switch: with the stand-in on (never in a production build — `process.env.NODE_ENV` is
 * read as a literal property access, which Next inlines), a signed-out caller whose `shaper-brand-stand-in-save` cookie
 * is `fail` gets an error, so the browser suite can watch the write queue retry and give up, and `refuse` gets a declined
 * save, so it can watch the terminal path. It can only make a save fail; nothing is ever written for a signed-out caller.
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { BRAND_SAVED, brandRefused, type BrandSaveResult } from "@/lib/brand/brand-save-result";
import { brandStandInEnabled, brandStandInSaveMode, BRAND_STAND_IN_SAVE_COOKIE } from "@/lib/brand/brand-stand-in";
import { brandWriteAllowed } from "@/lib/brand/brand-write";
import {
  brandUpdateSet,
  parseBrandLogoUpload,
  parseBrandPatch,
  parseBrandWallLogoUpload,
  type BrandPatch,
} from "@/lib/brand-preference";
import { db } from "@/lib/db/client";
import { userPreferences } from "@/lib/db/schema";
import { TIER_UNREADABLE_MESSAGE, resolveEntitlements } from "@/lib/entitlements-server";

/**
 * A signed-out save writes nothing and says so: `{ saved: false, reason: "signed-out" }`. Only the dev-only stand-in
 * answers otherwise (never in a production build): its `fail` cookie throws, its `refuse` cookie answers a declined save,
 * and with neither the save "lands" — nothing is written, but the premium stand-in shaper's own saves read as saved.
 * It never asks the account's tier: there is no account, and it writes nothing whatever the answer would be.
 */
async function signedOutBrandSave(): Promise<BrandSaveResult> {
  if (!brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })) {
    return brandRefused("signed-out");
  }
  const mode = brandStandInSaveMode((await cookies()).get(BRAND_STAND_IN_SAVE_COOKIE)?.value);
  if (mode === "fail") throw new Error("Shaper: the stand-in's brand save failed on purpose");
  if (mode === "refuse") return brandRefused("locked");
  return BRAND_SAVED;
}

/**
 * Saves the shaper's logo with its width and height, or removes it (`null`). `logo` arrives over the wire, so it is
 * checked whole (`parseBrandLogoUpload`): only a PNG data URL of at most 500,000 characters whose header says the same
 * width and height, each at most 1024 pixels, is ever written (T-19-23); anything else writes nothing.
 */
export async function saveBrandLogo(
  logo: { dataUrl: string; width: number; height: number } | null,
): Promise<BrandSaveResult> {
  const { userId } = await auth();
  if (!userId) return signedOutBrandSave();
  const tier = await resolveEntitlements();
  if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);
  if (!brandWriteAllowed({ userId, entitlements: tier.entitlements })) return brandRefused("locked");

  const columns = parseBrandLogoUpload(logo);
  if (columns === null) return brandRefused("refused");

  await db.insert(userPreferences)
    .values({ clerkUserId: userId, ...columns })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: brandUpdateSet(columns, new Date()),
    });
  return BRAND_SAVED;
}

/**
 * Saves the shaper's optional wall logo for the 3D bay (D-26) with its width and height, or removes it (`null`) so the
 * walls go back to the paper logo. The same gate in the same order as `saveBrandLogo`: `await auth()`, a signed-out
 * caller refused quietly (the stand-in's fail cookie fails it too), then the account's tier asked of the one reader and
 * branding re-checked on the server before any database call (T-19-43). `logo` arrives over the wire, so it is checked whole by `parseBrandWallLogoUpload` — the paper
 * logo's very rules, a PNG data URL of at most 500,000 characters whose header says the same size, each side at most
 * 1024 pixels (T-19-42) — and written to the three wall columns alone, in one statement; anything else writes nothing.
 */
export async function saveBrandWallLogo(
  logo: { dataUrl: string; width: number; height: number } | null,
): Promise<BrandSaveResult> {
  const { userId } = await auth();
  if (!userId) return signedOutBrandSave();
  const tier = await resolveEntitlements();
  if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);
  if (!brandWriteAllowed({ userId, entitlements: tier.entitlements })) return brandRefused("locked");

  const columns = parseBrandWallLogoUpload(logo);
  if (columns === null) return brandRefused("refused");

  await db.insert(userPreferences)
    .values({ clerkUserId: userId, ...columns })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: brandUpdateSet(columns, new Date()),
    });
  return BRAND_SAVED;
}

/**
 * Saves a CHANGE to the shaper's layout and lines: only the fields `patch` carries are written, so a phone changing the
 * phone line can't wipe an address another device just typed (WR-02). `patch` arrives over the wire, so it is checked
 * whole (`parseBrandPatch`, T-19-24): an unknown key, a layout that is not top or left, or a line that is not text or is
 * over its cap writes nothing at all. A line cleared to nothing clears its column.
 */
export async function saveBrandPreference(patch: BrandPatch): Promise<BrandSaveResult> {
  const { userId } = await auth();
  if (!userId) return signedOutBrandSave();
  const tier = await resolveEntitlements();
  if (tier.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);
  if (!brandWriteAllowed({ userId, entitlements: tier.entitlements })) return brandRefused("locked");

  const columns = parseBrandPatch(patch);
  if (columns === null || Object.keys(columns).length === 0) return brandRefused("refused");

  await db.insert(userPreferences)
    .values({ clerkUserId: userId, ...columns })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: brandUpdateSet(columns, new Date()),
    });
  return BRAND_SAVED;
}
