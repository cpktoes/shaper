/**
 * What a shaper answered in the choose-a-plan window (Phase 32, D-11): the only reads and writes of `plan_choices`.
 *
 * Two rules, each pinned as SQL in `plan-choice-writes.test.ts`:
 *
 * - **A choice is written once.** The account is the table's key and a second write does nothing, so two tabs answering
 *   at once keep the first answer, and no statement here changes or removes one. Only deleting the account does
 *   (`lib/db/account-deletion.ts`).
 * - **A choice is not a plan.** Nothing that decides what an account may open reads this table, and nothing under
 *   `lib/entitlements` or `lib/billing` may import this file. That is also why the choices are the plans' names on the
 *   screen and not the tiers' own ids.
 *
 * A value that is not allowed is refused with an error before any statement is made; the errors are fixed words and
 * never name an account. Every function takes the database as a parameter and none imports "./client", so the
 * statements are tested with a database that is never dialled.
 */

import { eq } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";
import { planChoices, type PlanChoiceRow } from "./schema";

export type PlanChoiceDatabase = NeonHttpDatabase<typeof schema>;

/** The choices that can be stored: the FAIR, GOOD and EPIC plans. */
export const PLAN_CHOICES = ["fair", "good", "epic"] as const;
export type PlanChoice = (typeof PLAN_CHOICES)[number];

/** One choice: who made it, which plan, how they were asked, and which wording they were shown. */
export interface PlanChoiceToRecord {
  clerkUserId: string;
  choice: PlanChoice;
  /** Whether the window asked them as an early user, or as everyone else. */
  askedAsEarlyUser: boolean;
  wordsVersion: string;
}

/** Throws unless the version of the words says something. */
function refuseEmptyVersion(wordsVersion: string): void {
  if (wordsVersion.trim() === "") throw new Error("plan choice: the version of the words is empty");
}

/** Writes the account's choice, unless it has one. A row comes back only when this statement wrote it. */
export function recordPlanChoiceStatement(database: PlanChoiceDatabase, choice: PlanChoiceToRecord) {
  return database
    .insert(planChoices)
    .values({
      clerkUserId: choice.clerkUserId,
      choice: choice.choice,
      askedAsEarlyUser: choice.askedAsEarlyUser,
      wordsVersion: choice.wordsVersion,
    })
    .onConflictDoNothing({ target: planChoices.clerkUserId })
    .returning({ clerkUserId: planChoices.clerkUserId });
}

/** The account's choice. */
export function planChoiceStatement(database: PlanChoiceDatabase, clerkUserId: string) {
  return database.select().from(planChoices).where(eq(planChoices.clerkUserId, clerkUserId)).limit(1);
}

/** Writes the account's choice once. True when it was written; false when the account had already chosen. */
export async function recordPlanChoice(database: PlanChoiceDatabase, choice: PlanChoiceToRecord): Promise<boolean> {
  if (!PLAN_CHOICES.includes(choice.choice)) throw new Error("plan choice: not one of the plans");
  refuseEmptyVersion(choice.wordsVersion);
  const written = await recordPlanChoiceStatement(database, choice);
  return written.length > 0;
}

/** What the account chose, or null when it has not chosen. */
export async function planChoiceOf(database: PlanChoiceDatabase, clerkUserId: string): Promise<PlanChoiceRow | null> {
  const [row] = await planChoiceStatement(database, clerkUserId);
  return row ?? null;
}
