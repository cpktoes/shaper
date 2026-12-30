/**
 * What a shaper answered in the choose-a-plan window (Phase 32, D-11) and to the email question (D-12): the only reads
 * and writes of `plan_choices` and `email_answers`.
 *
 * Three rules, each pinned as SQL in `plan-choice-writes.test.ts`:
 *
 * - **A choice is written once.** The account is the table's key and a second write does nothing, so two tabs answering
 *   at once keep the first answer, and no statement here changes or removes one. Only deleting the account does
 *   (`lib/db/account-deletion.ts`).
 * - **An email answer is added, never changed.** A row goes in when the account has no answer yet or when the new one
 *   differs from the newest one, decided inside the one statement; the same answer again adds nothing. So the newest
 *   row is what holds now, and the rows before it show each change of mind and when. Two presses of the same answer at
 *   the very same moment could both be kept: that is the same answer twice, and it changes nothing.
 * - **Neither is a plan.** Nothing that decides what an account may open reads these tables, and nothing under
 *   `lib/entitlements` or `lib/billing` may import this file. That is also why the choices are the plans' names on the
 *   screen and not the tiers' own ids.
 *
 * A value that is not allowed is refused with an error before any statement is made; the errors are fixed words and
 * never name an account. Every function takes the database as a parameter and none imports "./client", so the
 * statements are tested with a database that is never dialled.
 */

import { asc, desc, eq, sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import type { PgColumn } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { emailAnswers, planChoices, type EmailAnswerRow, type PlanChoiceRow } from "./schema";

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

/** Where an email answer can be given: the choose-a-plan window, or the switch in App Default Settings. */
export const EMAIL_ANSWER_PLACES = ["choose-a-plan", "app-default-settings"] as const;
export type EmailAnswerPlace = (typeof EMAIL_ANSWER_PLACES)[number];

/** The most characters of shown words one answer may keep. The question is a label and a line, so this is far above it. */
export const EMAIL_ANSWER_WORDS_MAX = 1_000;

/** One answer to the email question: who, yes or no, where it was given, and the words they were shown. */
export interface EmailAnswerToRecord {
  clerkUserId: string;
  /** True for "yes, email me", false for no. */
  saidYes: boolean;
  place: EmailAnswerPlace;
  wordsVersion: string;
  /** The words themselves, as shown. */
  words: string;
}

/** Throws unless the version of the words says something. */
function refuseEmptyVersion(wordsVersion: string): void {
  if (wordsVersion.trim() === "") throw new Error("the version of the words shown is empty");
}

/** A column's own name from the schema, quoted, so a renamed column is renamed here too. */
const named = (column: PgColumn) => sql.identifier(column.name);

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

/**
 * Adds an answer where the account's newest answer is not the same one. `is distinct from` counts "no answer yet" as
 * different from both yes and no, so a first no is kept too. A row comes back only when one was added.
 */
export function recordEmailAnswerStatement(database: PlanChoiceDatabase, answer: EmailAnswerToRecord) {
  const columns = sql.join([emailAnswers.clerkUserId, emailAnswers.saidYes, emailAnswers.place, emailAnswers.wordsVersion, emailAnswers.words].map(named), sql`, `);
  const newest = sql`(select "last".${named(emailAnswers.saidYes)} from ${emailAnswers} as "last" where "last".${named(emailAnswers.clerkUserId)} = ${answer.clerkUserId} order by "last".${named(emailAnswers.answeredAt)} desc limit 1)`;
  return database.execute<{ id: string }>(
    sql`insert into ${emailAnswers} (${columns}) select ${answer.clerkUserId}::text, ${answer.saidYes}::boolean, ${answer.place}::text, ${answer.wordsVersion}::text, ${answer.words}::text where ${newest} is distinct from ${answer.saidYes}::boolean returning ${named(emailAnswers.id)}`,
  );
}

/** The account's newest answer. */
export function latestEmailAnswerStatement(database: PlanChoiceDatabase, clerkUserId: string) {
  return database.select().from(emailAnswers).where(eq(emailAnswers.clerkUserId, clerkUserId)).orderBy(desc(emailAnswers.answeredAt)).limit(1);
}

/** Every answer of the account, oldest first. */
export function emailAnswersStatement(database: PlanChoiceDatabase, clerkUserId: string) {
  return database.select().from(emailAnswers).where(eq(emailAnswers.clerkUserId, clerkUserId)).orderBy(asc(emailAnswers.answeredAt));
}

/** Keeps an answer when it is a first one or a change of mind. True when it was added; false for the same answer again. */
export async function recordEmailAnswer(database: PlanChoiceDatabase, answer: EmailAnswerToRecord): Promise<boolean> {
  if (!EMAIL_ANSWER_PLACES.includes(answer.place)) throw new Error("email answer: not a place an answer can be given");
  refuseEmptyVersion(answer.wordsVersion);
  if (answer.words.trim() === "") throw new Error("email answer: the words shown are empty");
  if (answer.words.length > EMAIL_ANSWER_WORDS_MAX) throw new Error("email answer: the words shown are too long to keep");
  const written = await recordEmailAnswerStatement(database, answer);
  return written.rows.length > 0;
}

/** The answer that holds now (yes or no, when, where, which wording), or null when the account was never asked. */
export async function latestEmailAnswer(database: PlanChoiceDatabase, clerkUserId: string): Promise<EmailAnswerRow | null> {
  const [row] = await latestEmailAnswerStatement(database, clerkUserId);
  return row ?? null;
}

/** Every answer the account has given, oldest first, for the Your data page. */
export async function emailAnswersOf(database: PlanChoiceDatabase, clerkUserId: string): Promise<EmailAnswerRow[]> {
  return emailAnswersStatement(database, clerkUserId);
}
