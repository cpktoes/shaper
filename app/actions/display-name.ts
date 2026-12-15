"use server";

/**
 * Server Action for saving the shaper's display name (Phase 21, D-04, D-22, D-25, D-36, D-38, D-40; UI-SPEC § K and its
 * "Amended 2026-12-12" note): the name their public boards are credited with as `Shaped by …`. Follows
 * `app/actions/units.ts` exactly: `await auth()` runs before any database statement, and the parameter list never accepts
 * a user id — the writing identity always comes from the session (`lib/db/ownership.test.ts`'s walk).
 *
 * The typed value arrives over the wire as `unknown` and goes through the one reader, `readDisplayNameInput`, before
 * anything is written: text only, trimmed, never empty (D-36: every shaper has a name), at most 32 characters, and no
 * blocked word (the list stays on the server).
 *
 * D-38: no two shapers share a name. The action never pre-checks one: it writes, and the unique index (migration 0018,
 * rebuilt by 0019 under the same name so spaces never count, quick 261214-kh5) answers. A unique violation on that index
 * (Postgres 23505, read by `isDisplayNameTaken` from the error's code and constraint, never its message) is the refusal
 * `taken`. A re-save of the shaper's own name in new capitals or new spacing updates their own row, so the index allows it. Two shapers typing one name at the same moment cannot both win.
 *
 * D-40: a name holding "Shaper Assistant" in any spelling is kept for accounts whose primary sign-in email is verified
 * and at exactly shaperassistant.com. Clerk is asked only for a name that hits that pattern, and only about the session's
 * own user; the email never leaves `reservedNameAllowed` — never stored, logged or returned.
 *
 * Answers carry only `saved` and, when refused, `reason` — never who holds a name:
 * - `{ saved: true }` — stored;
 * - `{ saved: false, reason }` — refused, nothing written: `blocked-name`, `empty`, `taken` or `reserved`; the screen says
 *   one fixed sentence and keeps the typed text for fixing;
 * - `{ saved: false }` — declined for any other reason (signed out, not text, too long), nothing written.
 *
 * Any other database failure throws, so the browser's write queue retries it (`lib/preference-handoff.ts`).
 *
 * The stand-in: signed out under the Shop stand-in's `free`, `pro` or `founder` cookie (the browser suite only), the
 * name is kept in the dev server's memory instead (`lib/community-server.ts`), after the same reader, with the same
 * `taken` and `reserved` refusals played there.
 */

import { auth, clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { userPreferences } from "@/lib/db/schema";
import { saveStandInDisplayName } from "@/lib/community-server";
import { readDisplayNameInput } from "@/lib/shop/display-name";
import { emailDomainAllowed, isDisplayNameTaken, isReservedName } from "@/lib/shop/display-name-choice";

export type DisplayNameSaveResult =
  | { saved: true }
  | { saved: false; reason?: "blocked-name" | "taken" | "empty" | "reserved" };

/**
 * D-40: may this account take the reserved name? True only when its primary email address is verified and at exactly
 * shaperassistant.com. Any failure answers false (fail closed) and logs the error's kind only — never the error, the user
 * id or an address.
 */
async function reservedNameAllowed(userId: string): Promise<boolean> {
  try {
    const user = await (await clerkClient()).users.getUser(userId);
    const primary = user.emailAddresses.find((entry) => entry.id === user.primaryEmailAddressId);
    if (primary === undefined) return false;
    return primary.verification?.status === "verified" && emailDomainAllowed(primary.emailAddress);
  } catch (error) {
    console.error(
      "Shaper: the reserved-name check could not read the account",
      error instanceof Error ? error.name : typeof error,
    );
    return false;
  }
}

export async function saveDisplayName(name: unknown): Promise<DisplayNameSaveResult> {
  const { userId } = await auth();

  const read = readDisplayNameInput(name);
  if (!read.ok) {
    return read.reason === "blocked-name" || read.reason === "empty" ? { saved: false, reason: read.reason } : { saved: false };
  }

  if (!userId) {
    const answer = await saveStandInDisplayName(read.name);
    if (answer === "taken" || answer === "reserved") return { saved: false, reason: answer };
    if (answer === "off") return { saved: false };
    revalidatePath("/");
    revalidatePath("/shop");
    return { saved: true };
  }

  if (isReservedName(read.name) && !(await reservedNameAllowed(userId))) {
    return { saved: false, reason: "reserved" };
  }

  try {
    await db.insert(userPreferences)
      .values({ clerkUserId: userId, displayName: read.name })
      .onConflictDoUpdate({
        target: userPreferences.clerkUserId,
        set: { displayName: read.name, updatedAt: new Date() },
      });
  } catch (error) {
    if (isDisplayNameTaken(error)) return { saved: false, reason: "taken" };
    throw error;
  }

  // The home page's shelf and /shop credit the maker by this name.
  revalidatePath("/");
  revalidatePath("/shop");
  return { saved: true };
}
