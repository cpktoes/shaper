import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";
import {
  PLAN_CHOICES,
  planChoiceOf,
  planChoiceStatement,
  recordPlanChoice,
  recordPlanChoiceStatement,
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
