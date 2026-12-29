import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountEntitlements, models, userPreferences } from "./schema";

/**
 * Source-contract tests for the Shop preview's logo reads (Phase 21, plan 21-10, D-33; T-21-27, Phase 19 D-05) — the
 * sibling of `shop-queries.test.ts`, outside `ownership.test.ts`'s walk for the same reason. They read the source and fail
 * loudly if a later edit lets a private or hidden board's owner be read, selects the owner's id anywhere but the one
 * place, reads the logo itself in the statement that only asks about the owner, writes anything, or lets another module
 * import the reads.
 *
 * Since Phase 25 (plan 25-04, SRV-02) the owner read also brings back the owner's own account record, from a left join
 * on `account_entitlements`, so the one reader can decide the owner's tier with no call to Clerk. The last block runs
 * `shopLogoOwnerOf` against a pretend database to pin what it asks for and what it answers.
 *
 * Since Phase 29 (plan 29-01) the same join also brings back the five facts of the owner's paid plan, because the reader
 * now counts a paid plan as well as a grant: without them a shaper paying for the tier that has the Shop logo would
 * lose their logo in the Shop. The pins below were widened for that and for nothing else: the owner's Stripe customer
 * and plan ids, and every other billing column, are still never selected.
 *
 * Since Phase 30 (plan 30-01) the join also brings back the launch moment that makes the owner an early user, because
 * the reader now counts an early user's free month as well: the owner is then read here exactly as they are read on
 * their own pages. The pins below were widened by that one column and nothing else. What the owner's plan charges
 * (`paidAmountCents`) is billing's and is still never selected.
 */

/** A pretend database: it records what one statement was built from and answers the rows a case set. */
const fake = vi.hoisted(() => {
  const built = {
    selects: [] as Record<string, unknown>[],
    from: [] as unknown[],
    joins: [] as { table: unknown; on: unknown }[],
    where: [] as unknown[],
    limits: [] as number[],
  };
  const answer = { rows: [] as unknown[] };
  const chain = {
    from(table: unknown) {
      built.from.push(table);
      return chain;
    },
    leftJoin(table: unknown, on: unknown) {
      built.joins.push({ table, on });
      return chain;
    },
    where(condition: unknown) {
      built.where.push(condition);
      return chain;
    },
    async limit(count: number) {
      built.limits.push(count);
      return answer.rows;
    },
  };
  const db = {
    select(shape: Record<string, unknown>) {
      built.selects.push(shape);
      return chain;
    },
  };
  return { built, answer, db };
});
vi.mock("@/lib/db/client", () => ({ db: fake.db }));

const { shopLogoOwnerOf } = await import("./shop-logo-queries");

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const source = stripComments(readFileSync(join(REPO_ROOT, "lib/db/shop-logo-queries.ts"), "utf8"));

/** Each `db.select(` statement: the text from it to the next one, or the end of the file. */
function statements(text: string): string[] {
  const starts: number[] = [];
  const re = /\bdb\s*\.\s*select\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) starts.push(match.index);
  return starts.map((start, i) => text.slice(start, i + 1 < starts.length ? starts[i + 1] : text.length));
}

/** One exported function's body, from its `export async function name(` to the next `export`, or the end. */
function functionBody(text: string, name: string): string {
  const start = text.indexOf(`export async function ${name}(`);
  if (start < 0) throw new Error(`no function ${name}`);
  const next = text.indexOf("export ", start + 1);
  return text.slice(start, next < 0 ? text.length : next);
}

/** Every `select({ … })` object literal, brace-matched. */
function selectShapes(text: string): string[] {
  const shapes: string[] = [];
  const re = /\.select\s*\(\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    let depth = 1;
    let i = match.index + match[0].length;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") depth--;
    }
    shapes.push(text.slice(match.index, i));
  }
  return shapes;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("the Shop preview's logo reads (lib/db/shop-logo-queries.ts)", () => {
  it("has its two statements", () => {
    expect(statements(source)).toHaveLength(2);
  });

  it("every statement reads only a public, unhidden board", () => {
    for (const statement of statements(source)) {
      expect(statement, statement.slice(0, 80)).toMatch(/eq\(\s*models\.isPublic\s*,\s*true\s*\)/);
      expect(statement, statement.slice(0, 80)).toMatch(/isNull\(\s*models\.hiddenAt\s*\)/);
    }
  });

  it("writes nothing", () => {
    expect(source).not.toMatch(/\bdb\s*\.\s*(insert|update|delete|batch|execute|transaction)\b/);
  });

  it("selects the owner's id only under the key ownerId, and only in shopLogoOwnerOf", () => {
    const shapes = selectShapes(source);
    expect(shapes).toHaveLength(2);
    const withOwner = shapes.filter((shape) => /models\.clerkUserId/.test(shape));
    expect(withOwner).toHaveLength(1);
    expect(withOwner[0]).toMatch(/\bownerId\s*:\s*models\.clerkUserId\b/);
    expect(selectShapes(functionBody(source, "shopLogoOwnerOf"))[0]).toMatch(/\bownerId\s*:\s*models\.clerkUserId\b/);
    expect(functionBody(source, "shopLogoColumnsOf")).not.toMatch(/ownerId/);
    for (const shape of shapes) expect(shape).not.toMatch(/clerkUserId\s*:/);
  });

  it("reads the owner's account record only in shopLogoOwnerOf: a left join by the owner's id, the grant's tier and end date, the paid plan's five facts, the early user's launch moment and nothing else", () => {
    const owner = functionBody(source, "shopLogoOwnerOf");
    expect(owner).toMatch(
      /\.leftJoin\(\s*accountEntitlements\s*,\s*eq\(\s*accountEntitlements\.clerkUserId\s*,\s*models\.clerkUserId\s*\)\s*\)/,
    );
    const shape = selectShapes(owner)[0];
    expect(shape).toMatch(/\bgrantTier\s*:\s*accountEntitlements\.grantTier\b/);
    expect(shape).toMatch(/\bgrantEndsAt\s*:\s*accountEntitlements\.grantEndsAt\b/);
    // Phase 29: the five facts of a paid plan the reader needs, each under the reader's own name for it.
    for (const fact of ["paidTier", "paidStatus", "paidPeriodEnd", "paidCancelAt", "pastDueSince"]) {
      expect(shape, fact).toMatch(new RegExp(`\\b${fact}\\s*:\\s*accountEntitlements\\.${fact}\\b`));
    }
    // Phase 30: the launch moment that makes the owner an early user, under the reader's own name for it.
    expect(shape).toMatch(/\bfoundingLaunchAt\s*:\s*accountEntitlements\.foundingLaunchAt\b/);
    // The record's own id, where the grant came from and its dates of writing are nobody's business here, and nor are
    // the owner's Stripe customer, their plan's id, what their plan charges or anything else billing keeps.
    expect(shape).not.toMatch(
      /accountEntitlements\.(clerkUserId|grantSource|createdAt|updatedAt|stripeCustomerId|stripeSubscriptionId|paidInterval|refundedAt|billingSyncedAt|paidPlanCount|paidAmountCents)\b/,
    );
    expect(functionBody(source, "shopLogoColumnsOf")).not.toMatch(/accountEntitlements/);
    // The record is joined once, never read on its own, and never by an id the caller hands in.
    expect(source.match(/leftJoin\(\s*accountEntitlements\b/g) ?? []).toHaveLength(1);
    expect(source).not.toMatch(/\.from\(\s*accountEntitlements\b/);
  });

  it("asks nobody but the database: no Clerk, no session and no cookie in the file", () => {
    expect(source).not.toMatch(/@clerk\/|next\/headers|\bcookies\b|\bauth\(/);
  });

  it("selects the logo itself only in shopLogoColumnsOf; the first statement only asks whether there is one", () => {
    const owner = selectShapes(functionBody(source, "shopLogoOwnerOf"))[0];
    expect(owner).not.toMatch(/:\s*userPreferences\.brandLogo\b/);
    expect(owner).not.toMatch(/userPreferences\.brandLogo(Width|Height)\b/);
    expect(owner).toMatch(/\$\{\s*userPreferences\.brandLogo\s*\}\s*is not null/);
    const columns = selectShapes(functionBody(source, "shopLogoColumnsOf"))[0];
    expect(columns).toMatch(/:\s*userPreferences\.brandLogo\s*,/);
    expect(columns).toMatch(/:\s*userPreferences\.brandLogoWidth\b/);
    expect(columns).toMatch(/:\s*userPreferences\.brandLogoHeight\b/);
    // Every mention of the logo column ITSELF — two: the `is not null` test in the first select and the `src:` column in the
    // second. `brandLogoWidth` and `brandLogoHeight` are not counted (`\b` fails before the `W` and the `H`). Raising this
    // number means the column is read somewhere else too, which Phase 19 D-05 forbids: do not "fix" it to match a change.
    expect(source.match(/userPreferences\.brandLogo\b/g) ?? []).toHaveLength(2);
  });

  it("is imported only by lib/shop-logo-server.ts", () => {
    const importers = ["app", "components", "lib"]
      .flatMap((dir) => sourceFiles(join(REPO_ROOT, dir)))
      .filter((file) => /from\s+["'][^"']*shop-logo-queries["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"))
      .sort();
    expect(importers).toEqual(["lib/shop-logo-server.ts"]);
  });
});

describe("shopLogoOwnerOf, run against a pretend database (Phase 25, plan 25-04)", () => {
  const BOARD = "11111111-1111-4111-8111-111111111111";
  const OWNER = "user_test_board_owner";
  const dialect = new PgDialect();
  const sqlOf = (part: unknown) => dialect.sqlToQuery(part as SQL);
  /**
   * The five facts of a paid plan (Phase 29) and the early user's launch moment (Phase 30), as they come back for an
   * owner who has no plan and is no early user.
   */
  const NO_PAID_PLAN = { paidTier: null, paidStatus: null, paidPeriodEnd: null, paidCancelAt: null, pastDueSince: null, foundingLaunchAt: null };

  beforeEach(() => {
    fake.built.selects.length = 0;
    fake.built.from.length = 0;
    fake.built.joins.length = 0;
    fake.built.where.length = 0;
    fake.built.limits.length = 0;
    fake.answer.rows = [];
  });

  it("is one statement: from the boards, left-joined to the owner's settings and to the owner's account record, one row", async () => {
    await shopLogoOwnerOf(BOARD);
    expect(fake.built.selects).toHaveLength(1);
    expect(fake.built.from).toEqual([models]);
    expect(fake.built.joins.map((join) => join.table)).toEqual([userPreferences, accountEntitlements]);
    expect(sqlOf(fake.built.joins[0].on).sql).toBe('"user_preferences"."clerk_user_id" = "models"."clerk_user_id"');
    expect(sqlOf(fake.built.joins[1].on).sql).toBe('"account_entitlements"."clerk_user_id" = "models"."clerk_user_id"');
    expect(fake.built.limits).toEqual([1]);
  });

  it("looks the board up by its id as a bound value, public and not hidden", async () => {
    await shopLogoOwnerOf(BOARD);
    const where = sqlOf(fake.built.where[0]);
    expect(where.sql).toBe('("models"."id" = $1 and "models"."is_public" = $2 and "models"."hidden_at" is null)');
    expect(where.params).toEqual([BOARD, true]);
  });

  it("selects eleven things: the owner, their switch, whether they have a logo, their record's tier and end date, the paid plan's five facts and the early user's launch moment", async () => {
    await shopLogoOwnerOf(BOARD);
    expect(Object.keys(fake.built.selects[0]).sort()).toEqual(
      ["brandInShop", "foundingLaunchAt", "grantEndsAt", "grantTier", "hasLogo", "ownerId", "paidCancelAt", "paidPeriodEnd", "paidStatus", "paidTier", "pastDueSince"],
    );
    expect(fake.built.selects[0].foundingLaunchAt).toBe(accountEntitlements.foundingLaunchAt);
    expect(fake.built.selects[0].grantTier).toBe(accountEntitlements.grantTier);
    expect(fake.built.selects[0].grantEndsAt).toBe(accountEntitlements.grantEndsAt);
    expect(fake.built.selects[0].paidTier).toBe(accountEntitlements.paidTier);
    expect(fake.built.selects[0].paidStatus).toBe(accountEntitlements.paidStatus);
    expect(fake.built.selects[0].paidPeriodEnd).toBe(accountEntitlements.paidPeriodEnd);
    expect(fake.built.selects[0].paidCancelAt).toBe(accountEntitlements.paidCancelAt);
    expect(fake.built.selects[0].pastDueSince).toBe(accountEntitlements.pastDueSince);
  });

  it("an owner with a record: the answer carries it, as the reader's own record shape", async () => {
    const ends = new Date("2027-06-01T00:00:00Z");
    fake.answer.rows = [{ ownerId: OWNER, brandInShop: null, hasLogo: true, grantTier: "high", grantEndsAt: ends, ...NO_PAID_PLAN }];
    const answer = await shopLogoOwnerOf(BOARD);
    expect(answer).toEqual({ ownerId: OWNER, brandInShop: null, hasLogo: true, record: { grantTier: "high", grantEndsAt: ends, ...NO_PAID_PLAN } });
    expect(Object.keys(answer!).sort()).toEqual(["brandInShop", "hasLogo", "ownerId", "record"]);
    expect(Object.keys(answer!.record).sort()).toEqual(
      ["foundingLaunchAt", "grantEndsAt", "grantTier", "paidCancelAt", "paidPeriodEnd", "paidStatus", "paidTier", "pastDueSince"],
    );
  });

  it("an owner who is an early user: the answer carries the launch moment as stored (Phase 30)", async () => {
    const launch = new Date("2027-01-20T17:00:00Z");
    fake.answer.rows = [{ ownerId: OWNER, brandInShop: true, hasLogo: true, grantTier: null, grantEndsAt: null, ...NO_PAID_PLAN, foundingLaunchAt: launch }];
    expect((await shopLogoOwnerOf(BOARD))?.record).toEqual({ grantTier: null, grantEndsAt: null, ...NO_PAID_PLAN, foundingLaunchAt: launch });
  });

  it("an owner who pays for a plan and holds no grant: the answer carries the paid plan's five facts as stored (Phase 29)", async () => {
    const periodEnd = new Date("2027-02-01T00:00:00Z");
    const paid = { paidTier: "high", paidStatus: "active", paidPeriodEnd: periodEnd, paidCancelAt: null, pastDueSince: null };
    fake.answer.rows = [{ ownerId: OWNER, brandInShop: true, hasLogo: true, grantTier: null, grantEndsAt: null, ...paid }];
    expect((await shopLogoOwnerOf(BOARD))?.record).toEqual({ grantTier: null, grantEndsAt: null, ...paid, foundingLaunchAt: null });
  });

  it("an owner with no record (the join found nothing): a record of eight nulls, which the reader reads as a free account", async () => {
    fake.answer.rows = [{ ownerId: OWNER, brandInShop: false, hasLogo: false, grantTier: null, grantEndsAt: null, ...NO_PAID_PLAN }];
    expect(await shopLogoOwnerOf(BOARD)).toEqual({
      ownerId: OWNER,
      brandInShop: false,
      hasLogo: false,
      record: { grantTier: null, grantEndsAt: null, ...NO_PAID_PLAN },
    });
  });

  it("a row that came back without the paid columns or the launch moment at all still answers nulls for them, never undefined", async () => {
    fake.answer.rows = [{ ownerId: OWNER, brandInShop: false, hasLogo: false, grantTier: null, grantEndsAt: null }];
    expect((await shopLogoOwnerOf(BOARD))?.record).toEqual({ grantTier: null, grantEndsAt: null, ...NO_PAID_PLAN });
  });

  it("the tier text is handed on as stored, never tidied here: what it means is the reader's decision", async () => {
    fake.answer.rows = [{ ownerId: OWNER, brandInShop: true, hasLogo: true, grantTier: " High ", grantEndsAt: null, ...NO_PAID_PLAN, paidTier: " Low " }];
    expect((await shopLogoOwnerOf(BOARD))?.record).toEqual({ grantTier: " High ", grantEndsAt: null, ...NO_PAID_PLAN, paidTier: " Low " });
  });

  it("no such public board: null", async () => {
    fake.answer.rows = [];
    expect(await shopLogoOwnerOf(BOARD)).toBeNull();
  });
});

