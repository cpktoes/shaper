import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONSENT_KIND_NEW,
  CONSENT_WINDOW_MS,
  attachCheckoutSessionStatement,
  billingRowStatement,
  billingStoreOn,
  noteRefund,
  noteRefundStatement,
  customerRowStatement,
  recentConsentCount,
  recentConsentCountStatement,
  recordConsent,
  recordConsentStatement,
  rememberCustomer,
  rememberCustomerStatement,
  replaceCustomer,
  replaceCustomerStatement,
  writePaidFacts,
  writePaidFactsStatement,
  type BillingDatabase,
  type ConsentToRecord,
  type PaidFactsToWrite,
} from "./billing-writes";
import * as schema from "./schema";

/**
 * Everything billing asks of the database (Phase 29, plan 29-01), pinned as the exact SQL each statement sends. The
 * database here is never dialled (the idiom of account-deletion.test.ts): a statement is built and read, not run.
 */

const testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema });

const AT = new Date("2027-01-10T12:00:00.000Z");
const BILLING_COLUMNS =
  '"clerk_user_id", "stripe_customer_id", "stripe_subscription_id", "paid_tier", "paid_interval", "paid_status", ' +
  '"paid_period_end", "paid_cancel_at", "past_due_since", "billing_synced_at", "paid_plan_count"';

const CONSENT: ConsentToRecord = {
  clerkUserId: "user_test",
  kind: CONSENT_KIND_NEW,
  tier: "low",
  interval: "month",
  amountCents: 600,
  currency: "usd",
  wordsVersion: "version-one",
  words: "the words as shown",
};

const FACTS: PaidFactsToWrite = {
  subscriptionId: "sub_test",
  tier: "low",
  interval: "month",
  status: "active",
  periodEnd: new Date("2027-02-10T12:00:00.000Z"),
  cancelAt: null,
  pastDueSince: null,
  liveCount: 1,
};

/** Every column a statement sets, read from its SQL. */
function columnsSet(sql: string): string[] {
  const set = /\bset (.*?) where\b/.exec(sql)?.[1] ?? "";
  return [...set.matchAll(/"(\w+)" = /g)].map((found) => found[1]);
}

describe("reading the billing columns", () => {
  it("one account's record, by the account's own id", () => {
    expect(billingRowStatement(testDb, "user_test").toSQL()).toEqual({
      sql: `select ${BILLING_COLUMNS} from "account_entitlements" where "account_entitlements"."clerk_user_id" = $1 limit $2`,
      params: ["user_test", 1],
    });
  });

  it("the record that holds a Stripe customer, by the customer's id", () => {
    expect(customerRowStatement(testDb, "cus_test").toSQL()).toEqual({
      sql: `select ${BILLING_COLUMNS} from "account_entitlements" where "account_entitlements"."stripe_customer_id" = $1 limit $2`,
      params: ["cus_test", 1],
    });
  });

  it("neither reads the grant: what was granted is the reader's business, not billing's", () => {
    for (const statement of [billingRowStatement(testDb, "user_test"), customerRowStatement(testDb, "cus_test")]) {
      expect(statement.toSQL().sql).not.toMatch(/grant_/);
    }
  });
});

describe("one customer per account", () => {
  it("rememberCustomer is one statement: it makes the record or keeps the customer already stored, and answers the one stored", () => {
    const built = rememberCustomerStatement(testDb, "user_test", "cus_test").toSQL();
    expect(built.sql).toMatch(/^insert into "account_entitlements" \(/);
    expect(built.sql).toMatch(
      / on conflict \("clerk_user_id"\) do update set "stripe_customer_id" = coalesce\("account_entitlements"\."stripe_customer_id", excluded\.stripe_customer_id\) returning "stripe_customer_id"$/,
    );
    expect(built.params).toEqual(["user_test", "cus_test"]);
  });

  it("a record it makes holds the account, the customer and nothing else: every other column is left to its default", () => {
    const { sql } = rememberCustomerStatement(testDb, "user_test", "cus_test").toSQL();
    const names = /\(([^)]*)\) values \(([^)]*)\)/.exec(sql);
    const columns = names![1].split(", ").map((name) => name.replaceAll('"', ""));
    const values = names![2].split(", ");
    const given = columns.filter((_column, at) => values[at] !== "default");
    expect(given).toEqual(["clerk_user_id", "stripe_customer_id"]);
  });

  it("on a record that exists it changes the customer column alone: the grant is never touched", () => {
    const { sql } = rememberCustomerStatement(testDb, "user_test", "cus_test").toSQL();
    const update = sql.slice(sql.indexOf("do update set"));
    expect([...update.matchAll(/"(\w+)" = /g)].map((found) => found[1])).toEqual(["stripe_customer_id"]);
  });

  it("the function answers the customer the database says is stored, which may be another tab's", async () => {
    const database = { insert: () => ({ values: () => ({ onConflictDoUpdate: () => ({ returning: async () => [{ stripeCustomerId: "cus_the_first_tab" }] }) }) }) };
    expect(await rememberCustomer(database as unknown as BillingDatabase, "user_test", "cus_the_second_tab")).toBe("cus_the_first_tab");
  });

  it("a customer Stripe no longer has is swapped only where the record still holds it, and the old plan's copy is emptied", () => {
    const built = replaceCustomerStatement(testDb, "user_test", "cus_gone", "cus_new", AT).toSQL();
    expect(built.sql).toBe(
      'update "account_entitlements" set "stripe_customer_id" = $1, "stripe_subscription_id" = $2, "paid_tier" = $3, "paid_interval" = $4, ' +
        '"paid_status" = $5, "paid_period_end" = $6, "paid_cancel_at" = $7, "past_due_since" = $8, "billing_synced_at" = $9, "paid_plan_count" = $10 ' +
        'where ("account_entitlements"."clerk_user_id" = $11 and "account_entitlements"."stripe_customer_id" = $12) returning "stripe_customer_id"',
    );
    expect(built.params).toEqual(["cus_new", null, null, null, null, null, null, null, AT.toISOString(), 0, "user_test", "cus_gone"]);
  });

  it("when another tab swapped it first, the function answers what is stored now", async () => {
    const database = {
      update: () => ({ set: () => ({ where: () => ({ returning: async () => [] }) }) }),
      select: () => ({ from: () => ({ where: () => ({ limit: async () => [{ stripeCustomerId: "cus_the_other_tabs" }] }) }) }),
    };
    expect(await replaceCustomer(database as unknown as BillingDatabase, "user_test", "cus_gone", "cus_mine", AT)).toBe("cus_the_other_tabs");
  });
});

describe("the consent record (D-01)", () => {
  it("one row for one yes: who, the kind, the plan, the price, the words' version and the words, answering the row's id", () => {
    expect(recordConsentStatement(testDb, CONSENT).toSQL()).toEqual({
      sql:
        'insert into "billing_consents" ("id", "clerk_user_id", "created_at", "kind", "tier", "interval", "amount_cents", "currency", ' +
        '"words_version", "words", "checkout_session_id") values (default, $1, default, $2, $3, $4, $5, $6, $7, $8, default) returning "id"',
      params: ["user_test", "new", "low", "month", 600, "usd", "version-one", "the words as shown"],
    });
  });

  it("the row's time and id are the database's own: neither is handed in", () => {
    const { sql } = recordConsentStatement(testDb, CONSENT).toSQL();
    expect(sql).toMatch(/values \(default, \$1, default,/);
  });

  it("a database that wrote nothing is an error, never an id: no consent, no checkout", async () => {
    const database = { insert: () => ({ values: () => ({ returning: async () => [] }) }) };
    await expect(recordConsent(database as unknown as BillingDatabase, CONSENT)).rejects.toThrow("the consent row was not written");
  });

  it("Stripe's checkout is noted on the row once: a row that has one keeps it", () => {
    expect(attachCheckoutSessionStatement(testDb, "consent-id", "cs_test").toSQL()).toEqual({
      sql: 'update "billing_consents" set "checkout_session_id" = $1 where ("billing_consents"."id" = $2 and "billing_consents"."checkout_session_id" is null) returning "id"',
      params: ["cs_test", "consent-id"],
    });
  });

  it("an account's rows since a moment are counted, by the account's own id", () => {
    expect(recentConsentCountStatement(testDb, "user_test", AT).toSQL()).toEqual({
      sql: 'select count(*)::int from "billing_consents" where ("billing_consents"."clerk_user_id" = $1 and "billing_consents"."created_at" > $2)',
      params: ["user_test", AT.toISOString()],
    });
  });

  it("the count looks back one hour from now", async () => {
    expect(CONSENT_WINDOW_MS).toBe(60 * 60 * 1000);
    const where = vi.fn(async () => [{ count: 7 }]);
    const database = { select: () => ({ from: () => ({ where }) }) };
    expect(await recentConsentCount(database as unknown as BillingDatabase, "user_test", AT)).toBe(7);
    const since = recentConsentCountStatement(testDb, "user_test", new Date(AT.getTime() - CONSENT_WINDOW_MS)).toSQL().params[1];
    expect(since).toBe("2027-01-10T11:00:00.000Z");
  });

  it("no statement here deletes or rewrites a consent row's words", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/db/billing-writes.ts"), "utf8");
    expect(source).not.toMatch(/\.delete\(/);
    expect(attachCheckoutSessionStatement(testDb, "consent-id", "cs_test").toSQL().sql).not.toMatch(/"words|"tier"|"amount_cents"|"clerk_user_id" =/);
  });
});

/** The eight columns that are the copy of a plan, in the order every statement names them. */
const PLAN_COLUMN_NAMES = ["stripe_subscription_id", "paid_tier", "paid_interval", "paid_status", "paid_period_end", "paid_cancel_at", "past_due_since", "paid_plan_count"];

/**
 * A database that answers one statement with the rows it is given, and is never dialled: the driver's own request is
 * caught before it leaves, so what is tested is how the real driver and query builder read a real answer.
 */
function answering(rows: unknown[][]) {
  const sent: { query: string; params: unknown[] }[] = [];
  neonConfig.fetchFunction = async (_address: unknown, request: { body: string }) => {
    sent.push(JSON.parse(request.body));
    const fields = (rows[0] ?? []).map((_value, at) => ({ name: `c${at}`, dataTypeID: 25 }));
    return new Response(JSON.stringify({ command: "UPDATE", rowCount: rows.length, rowAsArray: true, fields, rows }), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { database: drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema }), sent };
}

afterEach(() => {
  neonConfig.fetchFunction = undefined;
});

describe("the copy of a plan: the latest read of Stripe wins, and one statement says what it changed (plan 29-04)", () => {
  const built = writePaidFactsStatement(testDb, "cus_test", FACTS, AT).toSQL();
  const WAS = PLAN_COLUMN_NAMES.map((name) => `"was"."${name}"`).join(", ");
  const NOW = PLAN_COLUMN_NAMES.map((name) => `"account_entitlements"."${name}"`).join(", ");

  it("is one statement: it locks the record, reads the plan as it was, writes the new one, and returns both", () => {
    expect(built.sql).toBe(
      'update "account_entitlements" set "stripe_subscription_id" = $1, "paid_tier" = $2, "paid_interval" = $3, "paid_status" = $4, ' +
        '"paid_period_end" = $5, "paid_cancel_at" = $6, "past_due_since" = $7, "billing_synced_at" = $8, "paid_plan_count" = $9 ' +
        `from (select "clerk_user_id", "billing_synced_at", ${PLAN_COLUMN_NAMES.map((name) => `"${name}"`).join(", ")} from "account_entitlements" ` +
        'where "account_entitlements"."stripe_customer_id" = $10 for update) "was" ' +
        'where ("account_entitlements"."clerk_user_id" = "was"."clerk_user_id" and ("was"."billing_synced_at" is null or "was"."billing_synced_at" < $11)) ' +
        `returning "account_entitlements"."clerk_user_id", ${NOW}, ${WAS}`,
    );
    expect(built.params).toEqual(["sub_test", "low", "month", "active", "2027-02-10T12:00:00.000Z", null, null, AT.toISOString(), 1, "cus_test", AT.toISOString()]);
    // One statement: nothing is read first and compared afterwards, where two writes could both see the same "before".
    expect(built.sql.match(/\bupdate\b/g)).toHaveLength(2); // the verb, and the lock's `for update`
    expect(built.sql).not.toContain(";");
  });

  it("the record is locked where it is read, so a second write waits and then reads what the first one wrote", () => {
    expect(built.sql).toMatch(/from \(select [^)]* from "account_entitlements" where "account_entitlements"\."stripe_customer_id" = \$10 for update\) "was"/);
  });

  it("the guard is on the time the record was last written from Stripe, as it stood under the lock", () => {
    expect(built.sql).toContain('("was"."billing_synced_at" is null or "was"."billing_synced_at" < $11)');
  });

  it("the time written and the time guarded against are the same one: when this read of Stripe began", () => {
    expect(built.params[7]).toBe(built.params[10]);
  });

  it("it sets only billing columns: never the grant, the customer, the refund mark or the record's own dates", () => {
    const columns = columnsSet(built.sql);
    expect(columns).toEqual([
      "stripe_subscription_id",
      "paid_tier",
      "paid_interval",
      "paid_status",
      "paid_period_end",
      "paid_cancel_at",
      "past_due_since",
      "billing_synced_at",
      "paid_plan_count",
    ]);
    for (const never of ["grant_tier", "grant_source", "grant_ends_at", "clerk_user_id", "stripe_customer_id", "refunded_at", "created_at", "updated_at"]) {
      expect(columns, never).not.toContain(never);
    }
  });

  it("it never names the refund's column anywhere, to set it, read it or return it, nor the grant", () => {
    expect(built.sql).not.toMatch(/refunded_at|grant_/);
  });

  it("it names one table and no other", () => {
    expect([...built.sql.matchAll(/\b(?:update|from|join|into) "(\w+)"/g)].map((found) => found[1])).toEqual(["account_entitlements", "account_entitlements"]);
  });

  it("no plan at all is written as empty columns and a count of none", () => {
    const none: PaidFactsToWrite = { subscriptionId: null, tier: null, interval: null, status: null, periodEnd: null, cancelAt: null, pastDueSince: null, liveCount: 0 };
    expect(writePaidFactsStatement(testDb, "cus_test", none, AT).toSQL().params.slice(0, 9)).toEqual([null, null, null, null, null, null, null, AT.toISOString(), 0]);
  });

  it("answers the plan as it was and as it is, read from the one row the statement returns", async () => {
    const { database, sent } = answering([
      [
        "user_test",
        // As it is now.
        "sub_new", "high", "year", "active", "2028-01-10 12:00:00+00", null, null, 1,
        // As it was.
        "sub_old", "low", "month", "past_due", "2027-01-05 12:00:00+00", "2027-01-06 12:00:00+00", "2027-01-07 12:00:00+00", 2,
      ],
    ]);
    const written = await writePaidFacts(database, "cus_test", FACTS, AT);
    expect(written).toEqual({
      after: { subscriptionId: "sub_new", tier: "high", interval: "year", status: "active", periodEnd: new Date("2028-01-10T12:00:00.000Z"), cancelAt: null, pastDueSince: null, liveCount: 1 },
      before: {
        subscriptionId: "sub_old",
        tier: "low",
        interval: "month",
        status: "past_due",
        periodEnd: new Date("2027-01-05T12:00:00.000Z"),
        cancelAt: new Date("2027-01-06T12:00:00.000Z"),
        pastDueSince: new Date("2027-01-07T12:00:00.000Z"),
        liveCount: 2,
      },
    });
    // One request was sent for it, and it was the statement pinned above.
    expect(sent).toHaveLength(1);
    expect(sent[0].query).toBe(built.sql);
  });

  it("a record that held no plan reads as every column empty before", async () => {
    const { database } = answering([["user_test", "sub_new", "low", "month", "active", "2027-02-10 12:00:00+00", null, null, 1, null, null, null, null, null, null, null, null]]);
    const written = await writePaidFacts(database, "cus_test", FACTS, AT);
    expect(written?.before).toEqual({ subscriptionId: null, tier: null, interval: null, status: null, periodEnd: null, cancelAt: null, pastDueSince: null, liveCount: null });
    expect(written?.after.tier).toBe("low");
  });

  it("answers nothing when the guard stopped the write: a newer read had already been stored", async () => {
    const { database, sent } = answering([]);
    expect(await writePaidFacts(database, "cus_test", FACTS, AT)).toBeNull();
    expect(sent).toHaveLength(1);
  });
});

describe("the time of an account's latest refund (plan 29-04, D-07, T-29-23)", () => {
  const REFUNDED_AT = new Date("2027-03-01T09:30:00.000Z");
  const built = noteRefundStatement(testDb, "cus_test", REFUNDED_AT).toSQL();

  it("is one statement: it locks the record, reads the time that stood there, writes the new one, and returns the earlier one", () => {
    expect(built.sql).toBe(
      'update "account_entitlements" set "refunded_at" = $1 ' +
        'from (select "clerk_user_id", "refunded_at" from "account_entitlements" where "account_entitlements"."stripe_customer_id" = $2 for update) "was" ' +
        'where ("account_entitlements"."clerk_user_id" = "was"."clerk_user_id" and ("was"."refunded_at" is null or "was"."refunded_at" < $3)) ' +
        'returning "account_entitlements"."clerk_user_id", "was"."refunded_at"',
    );
    expect(built.params).toEqual([REFUNDED_AT.toISOString(), "cus_test", REFUNDED_AT.toISOString()]);
    expect(built.sql).not.toContain(";");
  });

  it("it sets one column and no other: never the plan, the grant, the customer or the time of the last read", () => {
    expect(columnsSet(built.sql)).toEqual(["refunded_at"]);
  });

  it("it is guarded on that same column: only where no refund is stored or the stored one is earlier", () => {
    expect(built.sql).toContain('("was"."refunded_at" is null or "was"."refunded_at" < $3)');
    // The time written and the time guarded against are the same one, so the same message a second time writes nothing.
    expect(built.params[0]).toBe(built.params[2]);
    // It is not held back by the plan's own guard: a refund is noted whenever Stripe was last read.
    expect(built.sql).not.toContain("billing_synced_at");
  });

  it("it returns the earlier value, the one that stood there under the lock, and not the one it just wrote", () => {
    expect(built.sql).toMatch(/returning "account_entitlements"\."clerk_user_id", "was"\."refunded_at"$/);
  });

  it("it names one table and no other", () => {
    expect([...built.sql.matchAll(/\b(?:update|from|join|into) "(\w+)"/g)].map((found) => found[1])).toEqual(["account_entitlements", "account_entitlements"]);
  });

  it("a first refund answers that none stood there before", async () => {
    const { database, sent } = answering([["user_test", null]]);
    expect(await noteRefund(database, "cus_test", REFUNDED_AT)).toEqual({ before: null });
    expect(sent).toHaveLength(1);
    expect(sent[0].query).toBe(built.sql);
  });

  it("a later refund answers the time of the earlier one", async () => {
    const { database } = answering([["user_test", "2027-02-01 08:00:00+00"]]);
    expect(await noteRefund(database, "cus_test", REFUNDED_AT)).toEqual({ before: new Date("2027-02-01T08:00:00.000Z") });
  });

  it("the same time again, an earlier one, or a customer no record holds: nothing is written and nothing is answered", async () => {
    const { database } = answering([]);
    expect(await noteRefund(database, "cus_test", REFUNDED_AT)).toBeNull();
  });

  it("it is the only statement in the file that writes the refund's time", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/db/billing-writes.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    expect(code.match(/\.set\(\{[^}]*\brefundedAt\b/g)).toHaveLength(1);
    expect(code).not.toMatch(/refunded_at/);
  });
});

describe("the file itself", () => {
  const source = readFileSync(resolve(process.cwd(), "lib/db/billing-writes.ts"), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

  it("imports the query builder and the schema, and nothing else: no board file, no Stripe, no framework", () => {
    const imports = [...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports.sort()).toEqual(["./schema", "./schema", "drizzle-orm", "drizzle-orm/neon-http"]);
  });

  it("never names the boards table", () => {
    expect(code).not.toMatch(/\bmodels\b/);
  });

  it("takes the database as a parameter everywhere: it never opens a connection of its own", () => {
    expect(code).not.toMatch(/\.\/client/);
    for (const found of code.matchAll(/export (?:async )?function (\w+)\(\s*(\w+)/g)) expect(found[2], found[1]).toBe("database");
  });

  it("billingStoreOn binds every function to the one database it is handed", async () => {
    const store = billingStoreOn(testDb);
    expect(Object.keys(store).sort()).toEqual(
      ["attachCheckoutSession", "noteRefund", "recentConsentCount", "recordConsent", "rememberCustomer", "replaceCustomer", "rowOfCustomer", "rowOfOwner", "writePaidFacts"],
    );
  });
});
