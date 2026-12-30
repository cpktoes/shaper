import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";
import {
  EMAIL_ANSWER_PLACES,
  EMAIL_ANSWER_WORDS_MAX,
  PLAN_CHOICES,
  emailAnswersOf,
  emailAnswersStatement,
  latestEmailAnswer,
  latestEmailAnswerStatement,
  planChoiceOf,
  planChoiceStatement,
  recordEmailAnswer,
  recordEmailAnswerStatement,
  recordPlanChoice,
  recordPlanChoiceStatement,
  type EmailAnswerToRecord,
  type PlanChoiceDatabase,
  type PlanChoiceToRecord,
} from "./plan-choice-writes";
import * as schema from "./schema";

/**
 * What the choose-a-plan window and the email question ask of the database (Phase 32, plan 32-04), pinned as the exact
 * SQL each statement sends. The database here is never dialled (the idiom of billing-writes.test.ts): a statement is
 * built and read, not run.
 */

const testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema });

const AT = new Date("2027-01-10T12:00:00.000Z");

const CHOICE: PlanChoiceToRecord = { clerkUserId: "user_test", choice: "good", askedAsEarlyUser: true, wordsVersion: "version-one" };

/** A stand-in database whose one insert answers these rows. */
function insertAnswering(rows: unknown[]) {
  return { insert: () => ({ values: () => ({ onConflictDoNothing: () => ({ returning: async () => rows }) }) }) } as unknown as PlanChoiceDatabase;
}

/** A stand-in database whose one select answers these rows. */
function selectAnswering(rows: unknown[]) {
  return { select: () => ({ from: () => ({ where: () => ({ limit: async () => rows }) }) }) } as unknown as PlanChoiceDatabase;
}

describe("the choice of a plan", () => {
  it("has one row for each account: the account is the key, and there is no foreign key", () => {
    const table = getTableConfig(schema.planChoices);
    expect(table.columns.map((column) => [column.name, column.getSQLType(), column.notNull])).toEqual([
      ["clerk_user_id", "text", true],
      ["choice", "text", true],
      ["asked_as_early_user", "boolean", true],
      ["words_version", "text", true],
      ["chosen_at", "timestamp with time zone", true],
    ]);
    expect(table.columns.filter((column) => column.primary).map((column) => column.name)).toEqual(["clerk_user_id"]);
    expect(table.foreignKeys).toEqual([]);
    expect(table.checks).toEqual([]);
  });

  it("the insert names the five columns, lets the database say when, and does nothing for an account that has chosen", () => {
    expect(recordPlanChoiceStatement(testDb, CHOICE).toSQL()).toEqual({
      sql:
        'insert into "plan_choices" ("clerk_user_id", "choice", "asked_as_early_user", "words_version", "chosen_at") ' +
        'values ($1, $2, $3, $4, default) on conflict ("clerk_user_id") do nothing returning "clerk_user_id"',
      params: ["user_test", "good", true, "version-one"],
    });
  });

  it("no statement here changes or removes a choice", () => {
    for (const statement of [recordPlanChoiceStatement(testDb, CHOICE), planChoiceStatement(testDb, "user_test")]) {
      expect(statement.toSQL().sql).not.toMatch(/\bupdate\b|\bdelete\b|\bset\b/);
    }
  });

  it("answers true when the row was written, and false for an account that already has one", async () => {
    expect(await recordPlanChoice(insertAnswering([{ clerkUserId: "user_test" }]), CHOICE)).toBe(true);
    expect(await recordPlanChoice(insertAnswering([]), CHOICE)).toBe(false);
  });

  it("each of the three plans can be the choice, and anything else is refused before a statement is made", async () => {
    expect(PLAN_CHOICES).toEqual(["fair", "good", "epic"]);
    for (const choice of PLAN_CHOICES) expect(await recordPlanChoice(insertAnswering([{ clerkUserId: "user_test" }]), { ...CHOICE, choice })).toBe(true);

    const insert = vi.fn();
    const database = { insert } as unknown as PlanChoiceDatabase;
    for (const choice of ["", "high", "GOOD", "free"]) {
      await expect(recordPlanChoice(database, { ...CHOICE, choice: choice as PlanChoiceToRecord["choice"] })).rejects.toThrow("not one of the plans");
    }
    for (const wordsVersion of ["", "   "]) {
      await expect(recordPlanChoice(database, { ...CHOICE, wordsVersion })).rejects.toThrow("version");
    }
    expect(insert).not.toHaveBeenCalled();
  });

  it("is read back by the account's own id: the row, or nothing", async () => {
    expect(planChoiceStatement(testDb, "user_test").toSQL()).toEqual({
      sql:
        'select "clerk_user_id", "choice", "asked_as_early_user", "words_version", "chosen_at" from "plan_choices" ' +
        'where "plan_choices"."clerk_user_id" = $1 limit $2',
      params: ["user_test", 1],
    });
    const row = { ...CHOICE, chosenAt: AT };
    expect(await planChoiceOf(selectAnswering([row]), "user_test")).toEqual(row);
    expect(await planChoiceOf(selectAnswering([]), "user_test")).toBeNull();
  });
});

const ANSWER: EmailAnswerToRecord = {
  clerkUserId: "user_test",
  saidYes: true,
  place: "choose-a-plan",
  wordsVersion: "version-one",
  words: "the words as shown",
};

const ANSWER_COLUMNS = '"id", "clerk_user_id", "answered_at", "said_yes", "place", "words_version", "words"';

/** A stand-in database whose raw statement answers these rows. */
function executeAnswering(rows: unknown[]) {
  return { execute: async () => ({ rows }) } as unknown as PlanChoiceDatabase;
}

/** The SQL and values of a raw statement, as the driver would be handed them. */
function rawOf(answer: EmailAnswerToRecord) {
  const built = recordEmailAnswerStatement(testDb, answer).getQuery();
  return { sql: built.sql, params: built.params };
}

describe("the answers to the email question", () => {
  it("has a row for each answer, an index on the account with the newest first, and no foreign key", () => {
    const table = getTableConfig(schema.emailAnswers);
    expect(table.columns.map((column) => [column.name, column.getSQLType(), column.notNull])).toEqual([
      ["id", "uuid", true],
      ["clerk_user_id", "text", true],
      ["answered_at", "timestamp with time zone", true],
      ["said_yes", "boolean", true],
      ["place", "text", true],
      ["words_version", "text", true],
      ["words", "text", true],
    ]);
    expect(table.indexes.map((found) => found.config.name)).toEqual(["email_answers_owner_idx"]);
    expect(table.foreignKeys).toEqual([]);
    expect(table.checks).toEqual([]);
  });

  it("an answer is added only where the account's newest answer is not the same one, in one statement", () => {
    expect(rawOf(ANSWER)).toEqual({
      sql:
        'insert into "email_answers" ("clerk_user_id", "said_yes", "place", "words_version", "words") ' +
        "select $1::text, $2::boolean, $3::text, $4::text, $5::text " +
        'where (select "last"."said_yes" from "email_answers" as "last" where "last"."clerk_user_id" = $6 ' +
        'order by "last"."answered_at" desc limit 1) is distinct from $7::boolean returning "id"',
      params: ["user_test", true, "choose-a-plan", "version-one", "the words as shown", "user_test", true],
    });
    // A no is asked about as a no, never as "nothing said".
    expect(rawOf({ ...ANSWER, saidYes: false, place: "app-default-settings" }).params).toEqual([
      "user_test",
      false,
      "app-default-settings",
      "version-one",
      "the words as shown",
      "user_test",
      false,
    ]);
  });

  it("no statement here changes or removes an answer", () => {
    const statements = [rawOf(ANSWER).sql, latestEmailAnswerStatement(testDb, "user_test").toSQL().sql, emailAnswersStatement(testDb, "user_test").toSQL().sql];
    for (const sql of statements) expect(sql).not.toMatch(/\bupdate\b|\bdelete\b|\bset\b|on conflict/);
  });

  it("answers true when a row was added, and false when the same answer again added nothing", async () => {
    expect(await recordEmailAnswer(executeAnswering([{ id: "a" }]), ANSWER)).toBe(true);
    expect(await recordEmailAnswer(executeAnswering([]), ANSWER)).toBe(false);
  });

  it("the newest answer is read by the account's own id: the row, or nothing", async () => {
    expect(latestEmailAnswerStatement(testDb, "user_test").toSQL()).toEqual({
      sql: `select ${ANSWER_COLUMNS} from "email_answers" where "email_answers"."clerk_user_id" = $1 order by "email_answers"."answered_at" desc limit $2`,
      params: ["user_test", 1],
    });
    const row = { ...ANSWER, id: "a", answeredAt: AT };
    const database = (rows: unknown[]) =>
      ({ select: () => ({ from: () => ({ where: () => ({ orderBy: () => ({ limit: async () => rows }) }) }) }) }) as unknown as PlanChoiceDatabase;
    expect(await latestEmailAnswer(database([row]), "user_test")).toEqual(row);
    expect(await latestEmailAnswer(database([]), "user_test")).toBeNull();
  });

  it("every answer of the account is read oldest first", async () => {
    expect(emailAnswersStatement(testDb, "user_test").toSQL()).toEqual({
      sql: `select ${ANSWER_COLUMNS} from "email_answers" where "email_answers"."clerk_user_id" = $1 order by "email_answers"."answered_at" asc`,
      params: ["user_test"],
    });
    const rows = [
      { ...ANSWER, id: "a", answeredAt: AT },
      { ...ANSWER, id: "b", saidYes: false, answeredAt: new Date(AT.getTime() + 1000) },
    ];
    const database = { select: () => ({ from: () => ({ where: () => ({ orderBy: async () => rows }) }) }) } as unknown as PlanChoiceDatabase;
    expect(await emailAnswersOf(database, "user_test")).toEqual(rows);
  });

  it("words that are empty or too long, a place that is not one of the two, and an empty version are refused before a statement is made", async () => {
    expect(EMAIL_ANSWER_PLACES).toEqual(["choose-a-plan", "app-default-settings"]);
    const execute = vi.fn(async () => ({ rows: [{ id: "a" }] }));
    const database = { execute } as unknown as PlanChoiceDatabase;
    const refused: [Partial<EmailAnswerToRecord>, string][] = [
      [{ words: "x".repeat(EMAIL_ANSWER_WORDS_MAX + 1) }, "too long"],
      [{ words: " " }, "empty"],
      [{ place: "pricing" as EmailAnswerToRecord["place"] }, "place"],
      [{ place: "" as EmailAnswerToRecord["place"] }, "place"],
      [{ wordsVersion: "" }, "version"],
      [{ wordsVersion: "  " }, "version"],
    ];
    for (const [change, says] of refused) await expect(recordEmailAnswer(database, { ...ANSWER, ...change }), JSON.stringify(change).slice(0, 60)).rejects.toThrow(says);
    expect(execute).not.toHaveBeenCalled();

    for (const place of EMAIL_ANSWER_PLACES) {
      expect(await recordEmailAnswer(database, { ...ANSWER, place, words: "x".repeat(EMAIL_ANSWER_WORDS_MAX) })).toBe(true);
    }
  });
});
