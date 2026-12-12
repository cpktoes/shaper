"use server";

/**
 * Server Action for saving the shaper's display name (Phase 21, D-04, D-22, D-25; UI-SPEC § K, E14, E15): the name their
 * public boards are credited with as `Shaped by …`. Follows `app/actions/units.ts` exactly: `await auth()` runs before any
 * database statement, and the parameter list never accepts a user id — the writing identity always comes from the
 * session (`lib/db/ownership.test.ts`'s walk).
 *
 * The typed value arrives over the wire as `unknown` and goes through the one reader, `readDisplayNameInput`, before
 * anything is written: text only, trimmed, at most 32 characters, and no blocked word (the list stays on the server).
 * An empty name clears the stored one (`null`), so the shaper's boards show no credit.
 *
 * Answers:
 * - `{ saved: true }` — stored (or cleared);
 * - `{ saved: false, reason: "blocked-name" }` — refused, nothing written; the field says the house's one sentence and
 *   keeps the typed text for fixing;
 * - `{ saved: false }` — declined for any other reason (signed out, not text, too long), nothing written.
 *
 * A database failure throws, so the browser's write queue retries it (`lib/preference-handoff.ts`).
 *
 * The stand-in: signed out under the Shop stand-in's `free`, `pro` or `founder` cookie (the browser suite only), the
 * name is kept in the dev server's memory instead (`lib/community-server.ts`), after the same reader.
 */

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { userPreferences } from "@/lib/db/schema";
import { saveStandInDisplayName } from "@/lib/community-server";
import { readDisplayNameInput } from "@/lib/shop/display-name";

export type DisplayNameSaveResult = { saved: true } | { saved: false; reason?: "blocked-name" };

export async function saveDisplayName(name: unknown): Promise<DisplayNameSaveResult> {
  const { userId } = await auth();

  const read = readDisplayNameInput(name);
  if (!read.ok) return read.reason === "blocked-name" ? { saved: false, reason: "blocked-name" } : { saved: false };

  if (!userId) {
    return (await saveStandInDisplayName(read.name)) ? { saved: true } : { saved: false };
  }

  await db.insert(userPreferences)
    .values({ clerkUserId: userId, displayName: read.name })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: { displayName: read.name, updatedAt: new Date() },
    });

  // The home page's shelf and /shop credit the maker by this name.
  revalidatePath("/");
  revalidatePath("/shop");
  return { saved: true };
}
