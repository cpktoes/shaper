import { eq } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import type { AccountDataDeleted } from "@/lib/clerk-webhook";
import * as schema from "./schema";
import { accountEntitlements, emailAnswers, modelRatings, models, planChoices, proFileEvents, userBlanks, userPreferences } from "./schema";

/**
 * Phase 13 item 11a: the atomic delete a signed Clerk `user.deleted` message triggers. Every
 * delete runs through `database.batch`, which Neon's HTTP driver turns into ONE HTTP request and
 * ONE non-interactive Postgres transaction — never boards gone with settings left behind, or the
 * reverse; since quick 261016-mkb (2026-10-16) the shaper's saved blanks go in the same batch
 * (`db.transaction` throws "No transactions support in neon-http driver" on this driver, so `batch`
 * is the only way to make several statements atomic here).
 *
 * This file takes the database and the owner id as parameters and never imports "./client" —
 * that module dials Neon at module load, and a unit test importing this file statically must
 * never trigger that dial. The route passes the real `db` in.
 *
 * Unlike lib/db/queries.ts, this file's owner id comes only from a Clerk-signed webhook event,
 * never from a browser request — so it is not one of the functions lib/db/ownership.test.ts
 * guards. Trusting `clerkUserId` here is safe because the only caller (lib/clerk-webhook.ts) only
 * ever passes the id Clerk's own verified signature vouched for.
 */

export type ShaperDatabase = NeonHttpDatabase<typeof schema>;

/**
 * The eight owner-scoped deletes, in the order `deleteAccountData` batches them: saved boards,
 * the settings row, (quick 261016-mkb) the shaper's saved blanks, (Phase 21) the stars they gave, (Phase 25) the
 * account's own record of its tier, (Phase 26) the count of Pro files made for them, and (Phase 32) the plan they chose
 * in the choose-a-plan window and every answer they gave to the email question. Every table in
 * lib/db/schema.ts with a clerk_user_id column belongs here — lib/db/account-deletion.test.ts's
 * schema scan fails the moment a future table joins that group without being added below. The
 * blanks catalogue has no owner column at all and is never a target.
 */
export function accountDeletionStatements(database: ShaperDatabase, clerkUserId: string) {
  return [
    database.delete(models).where(eq(models.clerkUserId, clerkUserId)).returning({ id: models.id }),
    database
      .delete(userPreferences)
      .where(eq(userPreferences.clerkUserId, clerkUserId))
      .returning({ clerkUserId: userPreferences.clerkUserId }),
    database.delete(userBlanks).where(eq(userBlanks.clerkUserId, clerkUserId)).returning({ id: userBlanks.id }),
    // Phase 21: the stars this shaper gave other shapers' Shop boards. (Ratings on their own boards go with the boards,
    // through the table's ON DELETE CASCADE.)
    database
      .delete(modelRatings)
      .where(eq(modelRatings.clerkUserId, clerkUserId))
      .returning({ modelId: modelRatings.modelId }),
    // Phase 25: the account's own record of its tier. A deleted account leaves no grant behind.
    database
      .delete(accountEntitlements)
      .where(eq(accountEntitlements.clerkUserId, clerkUserId))
      .returning({ clerkUserId: accountEntitlements.clerkUserId }),
    // Phase 26: the count of Pro files the server made for this shaper. A deleted account leaves no trace of them.
    database.delete(proFileEvents).where(eq(proFileEvents.clerkUserId, clerkUserId)).returning({ id: proFileEvents.id }),
    // Phase 32 (D-11, D-12): the plan they chose and all their answers to the email question. Neither is proof of a
    // payment, so neither is kept.
    database.delete(planChoices).where(eq(planChoices.clerkUserId, clerkUserId)).returning({ clerkUserId: planChoices.clerkUserId }),
    database.delete(emailAnswers).where(eq(emailAnswers.clerkUserId, clerkUserId)).returning({ id: emailAnswers.id }),
  ] as const;
}

export async function deleteAccountData(
  database: ShaperDatabase,
  clerkUserId: string,
): Promise<AccountDataDeleted> {
  const [deletedModels, deletedPreferences, deletedBlanks, deletedRatings, deletedEntitlements, deletedProFileEvents, deletedPlanChoices, deletedEmailAnswers] =
    await database.batch(accountDeletionStatements(database, clerkUserId));
  return {
    boards: deletedModels.length,
    settings: deletedPreferences.length,
    savedBlanks: deletedBlanks.length,
    ratings: deletedRatings.length,
    entitlements: deletedEntitlements.length,
    proFileEvents: deletedProFileEvents.length,
    planChoices: deletedPlanChoices.length,
    emailAnswers: deletedEmailAnswers.length,
  };
}
