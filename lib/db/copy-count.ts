/**
 * The one write a copy ever makes to the board it was copied from (Phase 21, D-12, R6): the original's count of copies
 * goes up by one when the copy is saved for the first time.
 *
 * It is a single statement, `copy_count = copy_count + 1` by the original's row id, handed back unrun so `saveModel` can
 * send it in the same `db.batch` as the copy's own insert — one round trip, and the database adds the one itself, so two
 * copies saved at the same moment both count. Nothing else on the original is touched, and nothing here names who made
 * the copy: the original's maker learns that a copy was made, never by whom. An original deleted or hidden before the
 * copy's first save simply matches no row, and the copy still saves.
 *
 * No React, browser or request import: the caller has already decided who is saving.
 */

import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { models } from "@/lib/db/schema";

/** The original's copy count raised by one, as an unrun statement for `db.batch`. */
export function copyCountIncrement(originalId: string) {
  return db.update(models)
    .set({ copyCount: sql`${models.copyCount} + 1` })
    .where(eq(models.id, originalId));
}
