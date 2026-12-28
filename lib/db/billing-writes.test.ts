import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { describe, expect, it, vi } from "vitest";
import {
  CONSENT_KIND_NEW,
  CONSENT_WINDOW_MS,
  attachCheckoutSessionStatement,
  billingRowStatement,
  billingStoreOn,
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

describe("the copy of a plan: the latest read of Stripe wins", () => {
  it("writes the nine billing columns, only where the record was last written from an earlier read", () => {
    const built = writePaidFactsStatement(testDb, "cus_test", FACTS, AT).toSQL();
    expect(built.sql).toBe(
      'update "account_entitlements" set "stripe_subscription_id" = $1, "paid_tier" = $2, "paid_interval" = $3, "paid_status" = $4, ' +
        '"paid_period_end" = $5, "paid_cancel_at" = $6, "past_due_since" = $7, "billing_synced_at" = $8, "paid_plan_count" = $9 ' +
        'where ("account_entitlements"."stripe_customer_id" = $10 and ("account_entitlements"."billing_synced_at" is null or ' +
        '"account_entitlements"."billing_synced_at" < $11)) returning "clerk_user_id"',
    );
    expect(built.params).toEqual(["sub_test", "low", "month", "active", "2027-02-10T12:00:00.000Z", null, null, AT.toISOString(), 1, "cus_test", AT.toISOString()]);
  });

  it("the time written and the time guarded against are the same one: when this read of Stripe began", () => {
    const { params } = writePaidFactsStatement(testDb, "cus_test", FACTS, AT).toSQL();
    expect(params[7]).toBe(params[10]);
  });

  it("it sets only billing columns: never the grant, the customer, the refund mark or the record's own dates", () => {
    const set = columnsSet(writePaidFactsStatement(testDb, "cus_test", FACTS, AT).toSQL().sql);
    expect(set).toEqual([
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
      expect(set, never).not.toContain(never);
    }
  });

  it("no plan at all is written as empty columns and a count of none", () => {
    const none: PaidFactsToWrite = { subscriptionId: null, tier: null, interval: null, status: null, periodEnd: null, cancelAt: null, pastDueSince: null, liveCount: 0 };
    expect(writePaidFactsStatement(testDb, "cus_test", none, AT).toSQL().params.slice(0, 9)).toEqual([null, null, null, null, null, null, null, AT.toISOString(), 0]);
  });

  it("answers true when a row was written and false when a newer read had already been", async () => {
    const answering = (rows: unknown[]) => ({ update: () => ({ set: () => ({ where: () => ({ returning: async () => rows }) }) }) }) as unknown as BillingDatabase;
    expect(await writePaidFacts(answering([{ clerkUserId: "user_test" }]), "cus_test", FACTS, AT)).toBe(true);
    expect(await writePaidFacts(answering([]), "cus_test", FACTS, AT)).toBe(false);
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
      ["attachCheckoutSession", "recentConsentCount", "recordConsent", "rememberCustomer", "replaceCustomer", "rowOfCustomer", "rowOfOwner", "writePaidFacts"],
    );
  });
});
