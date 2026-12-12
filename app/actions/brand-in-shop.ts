"use server";

/**
 * Server Action for saving `Show my logo in the Shop` (Phase 21, plan 21-10, D-31): whether a premium shaper's order-form
 * logo shows on the preview of their public boards. Follows `app/actions/print-instructions.ts`: `await auth()` runs before
 * any database statement, the value arrives over the wire as `unknown` and only a real boolean is kept, and the writing
 * identity always comes from the session (`lib/db/ownership.test.ts`'s walk).
 *
 * No premium check here: the write only changes the caller's own preference, and whether a logo shows is decided on the
 * server each time a preview opens (D-32). No `revalidatePath`: no server-rendered page shows this value.
 *
 * Answers `{ saved: true }` once stored, or `{ saved: false }` when declined (signed out, not a boolean) with nothing
 * written. A database failure throws, so the browser's write queue retries it (`lib/preference-handoff.ts`).
 *
 * The stand-in (the browser suite only): signed out under the Shop stand-in's `free`, `pro` or `founder` cookie, the value
 * is kept in the dev server's memory (`lib/community-server.ts`), and the brand stand-in's save cookie can make the save
 * fail (`fail` throws, so the queue retries and gives up) or be refused (`refuse`), as the brand's own saves can.
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { BRAND_STAND_IN_SAVE_COOKIE, brandStandInSaveMode } from "@/lib/brand/brand-stand-in";
import { saveStandInBrandInShop } from "@/lib/community-server";
import { db } from "@/lib/db/client";
import { userPreferences } from "@/lib/db/schema";
import { readBrandInShopInput } from "@/lib/shop/shop-logo";
import { shopStandInViewer } from "@/lib/shop/shop-stand-in";
import { shopStandInForRequest } from "@/lib/shop-stand-in-server";

/** What a save answers: stored, or declined with nothing written. */
export type BrandInShopSaveResult = { saved: boolean };

export async function saveBrandInShopPreference(value: unknown): Promise<BrandInShopSaveResult> {
  const { userId } = await auth();
  const brandInShop = readBrandInShopInput(value);

  if (!userId) {
    const standIn = await shopStandInForRequest();
    if (!standIn || !shopStandInViewer(standIn.choice).signedIn) return { saved: false };
    const mode = brandStandInSaveMode((await cookies()).get(BRAND_STAND_IN_SAVE_COOKIE)?.value);
    if (mode === "fail") throw new Error("Shaper: the stand-in's logo setting save failed on purpose");
    if (mode === "refuse" || brandInShop === null) return { saved: false };
    return { saved: await saveStandInBrandInShop(brandInShop) };
  }

  if (brandInShop === null) return { saved: false };

  await db.insert(userPreferences)
    .values({ clerkUserId: userId, brandInShop })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: { brandInShop, updatedAt: new Date() },
    });
  return { saved: true };
}
