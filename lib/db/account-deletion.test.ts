import { is } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";
import { accountDeletionStatements, deleteAccountData } from "./account-deletion";
import * as schema from "./schema";

/**
 * TDD RED for quick 260930-ckm, Task 1: an unconnected Drizzle instance (the fit-defaults-save.test.ts
 * idiom) so the exact SQL of the two owner-scoped deletes can be pinned without dialling Neon, plus
 * a schema scan (behavior 10) that fails the moment a future table with a clerk_user_id column is
 * added without joining the deletion — the blanks catalogue, which has no owner column, must never
 * be a target.
 *
 * Phase 29 (plan 29-01, D-01) adds the one table that has an owner column and is NOT deleted with the account:
 * `billing_consents`, the record of each yes given in the agreement window before paying. It is kept on purpose, by
 * name, in `KEPT_AFTER_DELETION` below, and behavior 10 holds both halves: every other owner table is deleted, and
 * this one never is.
 *
 * Phase 30 (plan 30-03) adds no table and no statement. Its case (behavior 15) says what the existing delete means for
 * an early user: the launch moment and the price a plan really charges both live on the account's own record, so they
 * go with it, whole, and the proof of consent to the half price stays.
 *
 * Phase 32 (plan 32-04, D-12) adds two tables and both go with the account: the plan chosen at the first visit after
 * plans started, and every answer to the email question. Neither is proof of a payment, so neither is kept (behavior 17).
 */

/**
 * The tables that carry a `clerk_user_id` and are kept when the account is deleted, each with why.
 *
 * `billing_consents`: California's automatic renewal law asks a seller to keep proof of a buyer's consent for at least
 * three years, or one year after the plan ends, whichever is longer (Bus. & Prof. Code 17602). The row holds the words
 * agreed to, the plan, the price and the time, and an account id that no longer leads to anyone once the account is
 * gone. The privacy page already says records the law requires are kept.
 *
 * Adding a table here is a decision about a shaper's data: it needs the founder's ruling and a line in the privacy
 * page, never just an edit to get a test past.
 */
const KEPT_AFTER_DELETION: Readonly<Record<string, string>> = {
  billing_consents: "proof of consent to a renewing plan, kept as the law requires (Phase 29, D-01)",
};

const testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema });

describe("accountDeletionStatements", () => {
  it("9. renders exactly the eight pinned SQL strings, in order, each parameterised on the id", () => {
    const [modelsDelete, prefsDelete, blanksDelete] = accountDeletionStatements(testDb, "user_test");

    expect(modelsDelete.toSQL()).toEqual({
      sql: 'delete from "models" where "models"."clerk_user_id" = $1 returning "id"',
      params: ["user_test"],
    });
    expect(prefsDelete.toSQL()).toEqual({
      sql: 'delete from "user_preferences" where "user_preferences"."clerk_user_id" = $1 returning "clerk_user_id"',
      params: ["user_test"],
    });
    // Quick 261016-mkb: the shaper's saved blanks go with the account.
    expect(blanksDelete.toSQL()).toEqual({
      sql: 'delete from "user_blanks" where "user_blanks"."clerk_user_id" = $1 returning "id"',
      params: ["user_test"],
    });
    // Phase 21: the stars the shaper gave other shapers' Shop boards go with the account.
    const ratingsDelete = accountDeletionStatements(testDb, "user_test")[3];
    expect(ratingsDelete.toSQL()).toEqual({
      sql: 'delete from "model_ratings" where "model_ratings"."clerk_user_id" = $1 returning "model_id"',
      params: ["user_test"],
    });
    // Phase 25: the account's own record of its tier goes with the account.
    const entitlementsDelete = accountDeletionStatements(testDb, "user_test")[4];
    expect(entitlementsDelete.toSQL()).toEqual({
      sql: 'delete from "account_entitlements" where "account_entitlements"."clerk_user_id" = $1 returning "clerk_user_id"',
      params: ["user_test"],
    });
    // Phase 26: the count of Pro files made for the shaper goes with the account.
    const proFileEventsDelete = accountDeletionStatements(testDb, "user_test")[5];
    expect(proFileEventsDelete.toSQL()).toEqual({
      sql: 'delete from "pro_file_events" where "pro_file_events"."clerk_user_id" = $1 returning "id"',
      params: ["user_test"],
    });
    // Phase 32: the plan they chose and every answer to the email question go with the account.
    const [planChoiceDelete, emailAnswersDelete] = accountDeletionStatements(testDb, "user_test").slice(6);
    expect(planChoiceDelete.toSQL()).toEqual({
      sql: 'delete from "plan_choices" where "plan_choices"."clerk_user_id" = $1 returning "clerk_user_id"',
      params: ["user_test"],
    });
    expect(emailAnswersDelete.toSQL()).toEqual({
      sql: 'delete from "email_answers" where "email_answers"."clerk_user_id" = $1 returning "id"',
      params: ["user_test"],
    });
    expect(accountDeletionStatements(testDb, "user_test")).toHaveLength(8);
  });

  it("10. covers every schema table with a clerk_user_id column but the one kept by law, and no other — the blanks catalogue is never a target", () => {
    // Each schema export is typed as its own specific PgTableWithColumns<...> shape, which TS's
    // generic variance rules won't narrow to the plain `PgTable` union `is()` checks against at
    // runtime — the cast below bridges that, not a loosening of the runtime check itself.
    const schemaTables = Object.values(schema).filter((value) => is(value, PgTable)) as unknown as PgTable[];
    const tablesWithOwner = schemaTables
      .filter((table) => getTableConfig(table).columns.some((c) => c.name === "clerk_user_id"))
      .map((table) => getTableConfig(table).name)
      .sort();

    expect(tablesWithOwner, "add the new owner-scoped table to accountDeletionStatements in lib/db/account-deletion.ts").toEqual([
      "account_entitlements",
      "billing_consents",
      "email_answers",
      "model_ratings",
      "models",
      "plan_choices",
      "pro_file_events",
      "user_blanks",
      "user_preferences",
    ]);

    // The named exception: kept on purpose, and it is a real table that really has an owner column.
    expect(Object.keys(KEPT_AFTER_DELETION)).toEqual(["billing_consents"]);
    for (const kept of Object.keys(KEPT_AFTER_DELETION)) expect(tablesWithOwner, kept).toContain(kept);
    const tablesDeleted = tablesWithOwner.filter((name) => !(name in KEPT_AFTER_DELETION));

    const statements = accountDeletionStatements(testDb, "user_test");
    expect(
      statements.length,
      "the number of delete statements must match the number of clerk_user_id-owned tables above, less the ones kept by law",
    ).toBe(tablesDeleted.length);

    // Each statement deletes from one of the tables that go, each of those tables has its statement, and no statement
    // ever touches a kept table.
    const targets = statements.map((statement) => /^delete from "(\w+)"/.exec(statement.toSQL().sql)?.[1]);
    expect([...targets].sort()).toEqual(tablesDeleted);
    for (const kept of Object.keys(KEPT_AFTER_DELETION)) {
      for (const statement of statements) expect(statement.toSQL().sql, kept).not.toContain(`"${kept}"`);
    }
  });
});

describe("deleteAccountData", () => {
  it("11. resolves { boards, settings, savedBlanks, ratings, entitlements, proFileEvents, planChoices, emailAnswers } from the eight returned row arrays (one per statement, the email answers last), batch called once with eight statements", async () => {
    const batchSpy = vi
      .spyOn(testDb, "batch")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .mockResolvedValue([[{ id: "a" }, { id: "b" }], [{ clerkUserId: "user_test" }], [{ id: "c" }, { id: "d" }, { id: "e" }], [{ modelId: "m1" }], [{ clerkUserId: "user_test" }], [{ id: 7 }, { id: 8 }], [{ clerkUserId: "user_test" }], [{ id: "f" }, { id: "g" }, { id: "h" }]] as any);

    const result = await deleteAccountData(testDb, "user_test");

    expect(result).toEqual({ boards: 2, settings: 1, savedBlanks: 3, ratings: 1, entitlements: 1, proFileEvents: 2, planChoices: 1, emailAnswers: 3 });
    expect(batchSpy).toHaveBeenCalledTimes(1);
    expect(batchSpy.mock.calls[0][0]).toHaveLength(8);
    batchSpy.mockRestore();
  });

  it("12. an empty repeat delivery resolves { boards: 0, settings: 0, savedBlanks: 0, ratings: 0, entitlements: 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 }", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const batchSpy = vi.spyOn(testDb, "batch").mockResolvedValue([[], [], [], [], [], [], [], []] as any);

    const result = await deleteAccountData(testDb, "user_test");

    expect(result).toEqual({ boards: 0, settings: 0, savedBlanks: 0, ratings: 0, entitlements: 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 });
    batchSpy.mockRestore();
  });

  it("13. a batch rejection propagates so the caller can answer 500", async () => {
    const failure = new Error("Failed query: ...\nparams: [\"user_test\"]");
    const batchSpy = vi.spyOn(testDb, "batch").mockRejectedValue(failure);

    await expect(deleteAccountData(testDb, "user_test")).rejects.toThrow(failure);
    batchSpy.mockRestore();
  });

  it("14. run twice on the same id (Delete my account, then Clerk's later user.deleted message), the second run finds nothing in any of the eight tables and neither throws", async () => {
    // Quick 261006-g4u (2026-10-06, D-03): the Your data page deletes the boards and settings
    // itself before closing the account in Clerk, so Clerk's own user.deleted message arrives to
    // an account already emptied — and a shaper pressing Delete again after a Clerk failure runs
    // this a second time too. Both must be harmless.
    const batchSpy = vi
      .spyOn(testDb, "batch")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .mockResolvedValueOnce([[{ id: "a" }, { id: "b" }], [{ clerkUserId: "user_test" }], [{ id: "c" }], [{ modelId: "m1" }], [{ clerkUserId: "user_test" }], [{ id: 7 }], [{ clerkUserId: "user_test" }], [{ id: "f" }]] as any)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .mockResolvedValueOnce([[], [], [], [], [], [], [], []] as any);

    const first = await deleteAccountData(testDb, "user_test");
    const second = await deleteAccountData(testDb, "user_test");

    expect(first).toEqual({ boards: 2, settings: 1, savedBlanks: 1, ratings: 1, entitlements: 1, proFileEvents: 1, planChoices: 1, emailAnswers: 1 });
    expect(second).toEqual({ boards: 0, settings: 0, savedBlanks: 0, ratings: 0, entitlements: 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 });
    expect(batchSpy).toHaveBeenCalledTimes(2);
    batchSpy.mockRestore();
  });
});

describe("an early user's account that is deleted (Phase 30)", () => {
  const columnsOf = (table: PgTable) => getTableConfig(table).columns.map((column) => column.name);

  it("15. the launch moment and the stored price go with the account's record, whole, and the proof of consent stays", () => {
    // Both live on the account's own record and nowhere else.
    expect(columnsOf(schema.accountEntitlements as unknown as PgTable)).toEqual(expect.arrayContaining(["founding_launch_at", "paid_amount_cents"]));
    const schemaTables = Object.values(schema).filter((value) => is(value, PgTable)) as unknown as PgTable[];
    const holders = schemaTables.filter((table) => columnsOf(table).some((name) => name === "founding_launch_at" || name === "paid_amount_cents"));
    expect(holders.map((table) => getTableConfig(table).name)).toEqual(["account_entitlements"]);

    // That record is deleted as a row. Nothing is blanked column by column, so nothing of it can be left behind: no
    // launch moment survives to make the next account at that address an early user (D-14).
    const statements = accountDeletionStatements(testDb, "user_test").map((statement) => statement.toSQL());
    const record = statements.filter((statement) => statement.sql.includes('"account_entitlements"'));
    expect(record).toEqual([{ sql: 'delete from "account_entitlements" where "account_entitlements"."clerk_user_id" = $1 returning "clerk_user_id"', params: ["user_test"] }]);
    for (const statement of statements) {
      expect(statement.sql).toMatch(/^delete from "/);
      expect(statement.sql).not.toMatch(/\bupdate\b|\bset\b/);
      expect(statement.params).toEqual(["user_test"]);
    }

    // The proof of what was agreed to, the half price in it, is kept: no statement names its table.
    expect(columnsOf(schema.billingConsents as unknown as PgTable)).toEqual(expect.arrayContaining(["clerk_user_id", "amount_cents", "words", "words_version"]));
    for (const statement of statements) expect(statement.sql).not.toContain('"billing_consents"');
  });

  it("16. deleting twice is as harmless for an early user as for anyone: the second run finds no record", async () => {
    const batchSpy = vi
      .spyOn(testDb, "batch")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .mockResolvedValueOnce([[], [], [], [], [{ clerkUserId: "user_test" }], [], [], []] as any)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .mockResolvedValueOnce([[], [], [], [], [], [], [], []] as any);
    expect((await deleteAccountData(testDb, "user_test")).entitlements).toBe(1);
    expect((await deleteAccountData(testDb, "user_test")).entitlements).toBe(0);
    batchSpy.mockRestore();
  });
});

describe("the plan choice and the email answers of an account that is deleted (Phase 32)", () => {
  it("17. both go by the account's own id, in the one batch with the rest: every email answer, not only the newest", () => {
    const statements = accountDeletionStatements(testDb, "user_test").map((statement) => statement.toSQL());
    for (const table of ["plan_choices", "email_answers"]) {
      const found = statements.filter((statement) => statement.sql.includes(`"${table}"`));
      expect(found, table).toHaveLength(1);
      // The account's id is the only condition, so no row of theirs is left whatever it says or when it was written.
      expect(found[0].sql).toMatch(new RegExp(`^delete from "${table}" where "${table}"\\."clerk_user_id" = \\$1 returning "\\w+"$`));
      expect(found[0].params).toEqual(["user_test"]);
      expect(KEPT_AFTER_DELETION).not.toHaveProperty(table);
    }
  });
});
