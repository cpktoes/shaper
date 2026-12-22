import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getTableColumns } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { accountEntitlements } from "@/lib/db/schema";

/**
 * The source contract of the founder's move script, `scripts/move-hand-marks.ts` (Phase 25, D-09, D-11, D-13, D-15).
 *
 * The script decides who keeps Pro at go-live, and it talks to Clerk and to the database, so it cannot be run by a
 * unit test. Its rules are tested on their own in `move-plan.test.ts`. What is held here is the script's own text, with
 * comments stripped: that it can only add (and remove only behind the one flag), that it never changes anything in
 * Clerk, that it says counts and nothing about a person, and that no connection is opened before the settings and the
 * key have been judged. Each rule is a small detector that answers a plain sentence or null, tried on invented
 * offenders as well as run over the real file.
 */

const SCRIPT = "scripts/move-hand-marks.ts";
const SOURCE = readFileSync(fileURLToPath(new URL(`../../${SCRIPT}`, import.meta.url)), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const CODE = stripComments(SOURCE);

/** How many times a pattern appears in a text. */
function count(text: string, pattern: RegExp): number {
  return [...text.matchAll(pattern)].length;
}

/** The whole statement around a position: from the semicolon or brace before it to the semicolon after it. */
function statementAround(code: string, at: number): string {
  const before = Math.max(code.lastIndexOf(";", at), code.lastIndexOf("{", at), code.lastIndexOf("}", at));
  const after = code.indexOf(";", at);
  return code.slice(before + 1, after === -1 ? code.length : after + 1);
}

/** The text between the brackets of every `console.` call, brackets inside it balanced. */
function consoleArguments(code: string): { method: string; args: string }[] {
  const calls: { method: string; args: string }[] = [];
  for (const found of code.matchAll(/\bconsole\s*\.\s*(\w+)\s*\(/g)) {
    let depth = 1;
    let at = found.index + found[0].length;
    const start = at;
    while (at < code.length && depth > 0) {
      if (code[at] === "(") depth += 1;
      else if (code[at] === ")") depth -= 1;
      at += 1;
    }
    calls.push({ method: found[1], args: code.slice(start, at - 1) });
  }
  return calls;
}

/** Names that, inside something printed, would put a person, a key or a whole row on the terminal. */
const NEVER_PRINTED =
  /\b(?:id|email|emailAddress|emailAddresses|firstName|lastName|username|publicMetadata|accounts|rows|user|users|toWrite|written|removed|secretKey|settingsFile|resolved|env|message|stack|JSON)\b/;

/** Answers a plain sentence when the script writes to the record in a way the move is not allowed to, or null. */
function writeViolation(code: string): string | null {
  if (/\.\s*update\s*\(/.test(code)) return `${SCRIPT} calls .update(: the move never changes a row that exists`;
  if (/onConflictDoUpdate/.test(code)) return `${SCRIPT} uses onConflictDoUpdate: the move never overwrites a row something else wrote`;
  if (/\.\s*(?:execute|batch)\s*\(|\bsql\s*`|\bsql\s*\.\s*raw\b/.test(code)) return `${SCRIPT} runs SQL of its own writing: its only writes are the one insert and the one guarded delete`;
  if (!/\.onConflictDoNothing\s*\(/.test(code)) return `${SCRIPT} holds no insert that does nothing on a conflict: a second run could fail or overwrite`;
  if (count(code, /\.\s*insert\s*\(/g) !== 1) return `${SCRIPT} must hold exactly one insert`;
  const insert = statementAround(code, code.search(/\.\s*insert\s*\(/));
  if (!/\.onConflictDoNothing\s*\(/.test(insert)) return `${SCRIPT}'s insert does not end in onConflictDoNothing`;
  const deletes = count(code, /\.\s*delete\s*\(/g);
  if (deletes !== 1) return `${SCRIPT} holds ${deletes} deletes: it may hold exactly one, the one behind --remove-unmarked`;
  const removal = statementAround(code, code.search(/\.\s*delete\s*\(/));
  if (!removal.includes("removeUnmarked")) return `${SCRIPT}'s delete is not behind removeUnmarked: Pro is taken back only when the founder asks`;
  if (!removal.includes('"hand-mark"')) return `${SCRIPT}'s delete is not limited to hand-mark rows: the site owner's row and a later phase's row are never removed`;
  if (!/\.where\s*\(/.test(removal)) return `${SCRIPT}'s delete has no where: it would empty the record`;
  return null;
}

/** Answers a plain sentence when the script could change something in Clerk, or null. It may only list accounts. */
function clerkViolation(code: string): string | null {
  const writer = code.match(/\.\s*((?:update|delete|create|ban|unban|lock|unlock|set|replace|revoke|verify)[A-Z]\w*)\s*\(/);
  if (writer) return `${SCRIPT} calls ${writer[1]}(: the move only reads Clerk, and the old mark stays where it is`;
  const reached = [...code.matchAll(/\bclerk\s*\.\s*(\w+)/g)].map((found) => found[1]);
  const strangers = reached.filter((name) => name !== "users");
  if (strangers.length > 0) return `${SCRIPT} reaches clerk.${strangers[0]}: it may reach clerk.users alone`;
  const methods = [...code.matchAll(/\busers\s*\.\s*(\w+)/g)].map((found) => found[1]);
  const others = methods.filter((name) => name !== "getUserList");
  if (others.length > 0) return `${SCRIPT} calls users.${others[0]}(: listing accounts is the only thing it asks of Clerk`;
  if (methods.length !== 1) return `${SCRIPT} must list Clerk's accounts in exactly one place`;
  return null;
}

/** Answers a plain sentence when something printed could name a person, a key or a row, or null. */
function printViolation(code: string): string | null {
  for (const call of consoleArguments(code)) {
    if (call.method !== "log" && call.method !== "error") return `${SCRIPT} calls console.${call.method}(: only fixed lines are printed`;
    // A sentence in plain quotes is fixed text and can name nothing; only what stands outside one is judged.
    const named = call.args.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)*'/g, "''").match(NEVER_PRINTED);
    if (named) return `${SCRIPT} prints something that names ${named[0]}: every line is a fixed sentence with counts`;
  }
  if (/process\s*\.\s*(?:stdout|stderr)/.test(code)) return `${SCRIPT} writes to the terminal past console: every line goes through the fixed sentences`;
  return null;
}

describe("the move script can only add, and removes only behind the one flag (D-11, D-15)", () => {
  it("its one insert does nothing on a conflict, it holds no update, and its one delete is behind removeUnmarked and limited to hand-mark rows", () => {
    expect(writeViolation(CODE)).toBeNull();
    expect(CODE).toContain("onConflictDoNothing");
    expect(CODE).not.toContain(".update(");
    expect(CODE).not.toContain("onConflictDoUpdate");
    expect(count(CODE, /\.delete\(/g)).toBe(1);
  });

  it("the insert writes exactly the rows the rules hand it", () => {
    expect(CODE).toMatch(/db\.insert\(accountEntitlements\)\.values\(toWrite\)\.onConflictDoNothing\(\)/);
    expect(CODE).toMatch(/const toWrite = moveRows\(plan\);/);
  });

  it("the delete names the planned list and the hand-mark source together, and counts what the database really removed", () => {
    const removal = statementAround(CODE, CODE.search(/\.\s*delete\s*\(/));
    expect(removal).toMatch(/options\.removeUnmarked\s*&&\s*plan\.removable\.length\s*>\s*0/);
    expect(removal).toMatch(/and\(\s*inArray\(accountEntitlements\.clerkUserId,\s*plan\.removable\),\s*eq\(accountEntitlements\.grantSource,\s*"hand-mark"/);
    expect(removal).toMatch(/\.returning\(/);
  });

  it("--check stops before any write: its block returns above the insert and the delete", () => {
    const check = CODE.search(/if\s*\(options\.check\)\s*\{/);
    expect(check).toBeGreaterThan(-1);
    const closes = CODE.indexOf("\n  }", check);
    const block = CODE.slice(check, closes);
    expect(block).toMatch(/return;\s*$/);
    expect(block).not.toMatch(/\.\s*(?:insert|delete|update)\s*\(/);
    expect(CODE.search(/\.\s*insert\s*\(/)).toBeGreaterThan(closes);
    expect(CODE.search(/\.\s*delete\s*\(/)).toBeGreaterThan(closes);
  });

  it("removing is refused, before any write, when the accounts and the record do not belong together", () => {
    const refusal = CODE.indexOf("removalRefusal(accounts, rows)");
    expect(refusal).toBeGreaterThan(-1);
    expect(refusal).toBeLessThan(CODE.search(/\.\s*insert\s*\(/));
    expect(refusal).toBeLessThan(CODE.search(/\.\s*delete\s*\(/));
  });

  it("every run, a check included, proves Clerk's list was read whole before the database is even loaded (review WR-02)", () => {
    const stop = CODE.indexOf("const listingStop = listingRefusal(accounts, totalCount) ?? siteOwnerRefusal(accounts, options.production);");
    expect(stop).toBeGreaterThan(-1);
    expect(CODE).toMatch(/totalCount = listed\.totalCount;/);
    expect(stop).toBeGreaterThan(CODE.search(/getUserList\(/));
    expect(stop).toBeLessThan(CODE.indexOf('import("drizzle-orm")'));
    expect(stop).toBeLessThan(CODE.indexOf('import("../lib/db/client")'));
    expect(stop).toBeLessThan(CODE.search(/if\s*\(options\.check\)\s*\{/));
  });

  it("every run, a check included, proves the key and the database belong together before it writes anything (review WR-01)", () => {
    const pairing = CODE.indexOf("pairingRefusal({");
    expect(pairing).toBeGreaterThan(-1);
    expect(pairing).toBeGreaterThan(CODE.indexOf("const rows = await readRecord();"));
    expect(pairing).toBeLessThan(CODE.search(/if\s*\(options\.check\)\s*\{/));
    expect(pairing).toBeLessThan(CODE.search(/\.\s*insert\s*\(/));
    expect(pairing).toBeLessThan(CODE.search(/\.\s*delete\s*\(/));
    // Counts only: the two reads are distinct-owner counts, never a list of who.
    const reads = [...CODE.matchAll(/countDistinct\(models\.clerkUserId\)/g)];
    expect(reads.length).toBe(2);
    expect(CODE).toMatch(/const pairing = pairingRefusal\(\{ accounts, rows, ownersInDatabase: Number\(owners\), ownersListed \}\);/);
  });

  it("a run that may write ends in the same read-back as --check, from a fresh read", () => {
    const afterWrites = CODE.slice(CODE.search(/\.\s*delete\s*\(/));
    expect(afterWrites).toMatch(/summariseCheck\(accounts,\s*await readRecord\(\)\)/);
    expect(afterWrites).toMatch(/if\s*\(checkFails\(summary\)\)\s*process\.exitCode\s*=\s*1/);
  });

  it.each([
    ["updates a row", "await db.update(accountEntitlements).set({ grantTier: 'high' });", "calls .update("],
    ["overwrites on a conflict", "await db.insert(t).values(r).onConflictDoNothing(); await db.insert(t).values(r).onConflictDoUpdate({});", "onConflictDoUpdate"],
    ["inserts with no conflict rule", "await db.insert(accountEntitlements).values(rows);", "holds no insert that does nothing on a conflict"],
    ["runs SQL of its own", "await db.insert(t).values(r).onConflictDoNothing(); await db.execute(sql`delete from account_entitlements`);", "runs SQL of its own writing"],
    [
      "deletes with no flag",
      'const a = await db.insert(t).values(r).onConflictDoNothing(); const b = await db.delete(t).where(eq(t.grantSource, "hand-mark"));',
      "not behind removeUnmarked",
    ],
    [
      "deletes rows of any source",
      "const a = await db.insert(t).values(r).onConflictDoNothing(); const b = options.removeUnmarked ? await db.delete(t).where(inArray(t.clerkUserId, plan.removable)) : [];",
      "not limited to hand-mark rows",
    ],
    [
      "deletes twice",
      'const a = await db.insert(t).values(r).onConflictDoNothing(); const b = options.removeUnmarked ? await db.delete(t).where(eq(t.grantSource, "hand-mark")) : []; await db.delete(t);',
      "holds 2 deletes",
    ],
    [
      "deletes with no where",
      'const a = await db.insert(t).values(r).onConflictDoNothing(); const b = options.removeUnmarked ? await db.delete(t).returning({ source: "hand-mark" }) : [];',
      "has no where",
    ],
  ])("an invented script that %s is caught with a plain sentence", (_name, invented, expected) => {
    expect(writeViolation(invented)).toContain(expected);
  });
});

describe("the move script never changes anything in Clerk (D-09)", () => {
  it("the only thing it asks of Clerk is the list of accounts, in one place", () => {
    expect(clerkViolation(CODE)).toBeNull();
    expect(count(CODE, /createClerkClient\s*\(/g)).toBe(1);
    expect(CODE).toMatch(/const clerk = createClerkClient\(\{ secretKey \}\);/);
  });

  it("it lists 500 at a time, oldest first, and stops at a short page", () => {
    expect(CODE).toMatch(/const PAGE_SIZE = 500;/);
    expect(CODE).toMatch(/getUserList\(\{ limit: PAGE_SIZE, offset: page \* PAGE_SIZE, orderBy: "\+created_at" \}\)/);
    expect(CODE).toMatch(/if \(listed\.data\.length < PAGE_SIZE\) break;/);
  });

  it("each account is cut down to its marks at once, and nothing else about it is kept", () => {
    expect(CODE).toMatch(/for \(const user of listed\.data\) accounts\.push\(accountFromClerk\(user\)\);/);
    expect(count(CODE, /\buser\b/g)).toBe(2);
    expect(count(CODE, /\blisted\b/g)).toBe(4);
  });

  it.each([
    ["clears the old mark", "await clerk.users.updateUserMetadata(id, { publicMetadata: {} });", "calls updateUserMetadata("],
    ["updates an account", "await clerk.users.updateUser(id, {});", "calls updateUser("],
    ["deletes an account", "await clerk.users.deleteUser(id);", "calls deleteUser("],
    ["bans an account", "await clerk.users.banUser(id);", "calls banUser("],
    ["makes an account", "await clerk.users.createUser({});", "calls createUser("],
    ["reads one account by id", "await clerk.users.getUser(id);", "calls users.getUser("],
    ["reaches past the accounts", "await clerk.sessions.getSessionList();", "reaches clerk.sessions"],
  ])("an invented script that %s is caught with a plain sentence", (_name, invented, expected) => {
    expect(clerkViolation(`const clerk = createClerkClient({ secretKey });\nawait clerk.users.getUserList({});\n${invented}`)).toContain(expected);
  });
});

describe("the move script says counts and nothing about a person (D-13)", () => {
  it("nothing it prints names an id, an email, a name, a mark, a key, a row or an error's own words", () => {
    expect(printViolation(CODE)).toBeNull();
  });

  it("everything printed is a refusal's fixed reason, one of the rules' fixed lines, or the instance's name", () => {
    const printed = consoleArguments(CODE).map((call) => call.args.replace(/\s+/g, " ").trim());
    expect(printed.length).toBeGreaterThan(5);
    for (const args of printed) {
      const fixed =
        args === "line" ||
        args === "options.reason" ||
        args === "use.reason" ||
        args === "refusal" ||
        args === "pairing" ||
        args === "listingStop" ||
        args === "`Clerk instance: ${use.instance}`" ||
        args === 'failureLine(error, process.argv.includes("--verbose"))' ||
        (/^"[^"$]*",?$/.test(args) && !args.includes("${"));
      expect(fixed, `printed: ${args}`).toBe(true);
    }
  });

  it("a failure prints through failureLine alone, so an error's own words appear only with --verbose and only scrubbed", () => {
    expect(CODE).toMatch(/main\(\)\.catch\(\(error: unknown\) => \{\s*console\.error\(failureLine\(error, process\.argv\.includes\("--verbose"\)\)\);\s*process\.exitCode = 1;\s*\}\);/);
    expect(count(CODE, /\.catch\s*\(/g)).toBe(1);
    expect(CODE).not.toMatch(/\.message\b|\.stack\b/);
  });

  it.each([
    ["prints an account's id", "console.log(`moved ${account.id}`);", "names id"],
    ["prints the accounts it read", "console.log(accounts);", "names accounts"],
    ["prints an email", "console.log(user.emailAddresses[0].emailAddress);", "names user"],
    ["prints a name", "console.log(`${u.firstName} ${u.lastName}`);", "names firstName"],
    ["prints the mark itself", "console.log(u.publicMetadata);", "names publicMetadata"],
    ["prints the key", "console.log(`key ${secretKey}`);", "names secretKey"],
    ["prints the rows it removed", "console.log(removed);", "names removed"],
    ["prints an error's own words", "console.error(error.message);", "names message"],
    ["prints the settings", "console.log(process.env.DATABASE_URL);", "names env"],
    ["prints a table", "console.table(rows);", "calls console.table("],
    ["writes past console", "process.stdout.write(String(count));", "writes to the terminal past console"],
  ])("an invented script that %s is caught with a plain sentence", (_name, invented, expected) => {
    expect(printViolation(invented)).toContain(expected);
  });
});

describe("no connection is opened before the settings and the key have been judged", () => {
  it("the database client, the schema, Drizzle and Clerk are loaded by a dynamic import, never at the top of the file", () => {
    const statics = [...CODE.matchAll(/(?:^|\n)\s*import\s+[^;]*?from\s+["']([^"']+)["']/g)].map((found) => found[1]);
    expect(statics.sort()).toEqual([
      "../lib/entitlements/hand-mark",
      "../lib/entitlements/move-plan",
      "../lib/entitlements/tier-table",
      "node:fs",
      "node:path",
    ]);
    const dynamics = [...CODE.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)].map((found) => found[1]);
    expect(dynamics).toEqual(["@clerk/nextjs/server", "drizzle-orm", "../lib/db/client", "../lib/db/schema"]);
  });

  it("every dynamic import comes after the options, the MOVE_ENV_FILE handling and the key guard", () => {
    const firstDynamic = CODE.search(/\bimport\s*\(/);
    const options = CODE.indexOf("readMoveOptions(process.argv.slice(2))");
    const settings = CODE.lastIndexOf("MOVE_ENV_FILE");
    const loaded = CODE.indexOf("process.loadEnvFile(");
    const guard = CODE.indexOf("keyUse(classifyClerkKey(secretKey), options.production)");
    const refused = CODE.indexOf('if (use.status === "refused")');
    for (const [name, at] of Object.entries({ options, settings, loaded, guard, refused })) {
      expect(at, name).toBeGreaterThan(-1);
      expect(at, `${name} comes before the first dynamic import`).toBeLessThan(firstDynamic);
    }
    expect(options).toBeLessThan(settings);
    expect(loaded).toBeLessThan(guard);
    expect(CODE.indexOf('import("../lib/db/client")')).toBeGreaterThan(guard);
  });

  it("with MOVE_ENV_FILE set, the three settings are dropped from the shell before the file is loaded", () => {
    const start = CODE.indexOf("process.env.MOVE_ENV_FILE");
    const block = CODE.slice(start, CODE.indexOf("process.loadEnvFile("));
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "CLERK_SECRET_KEY"]) {
      expect(block, name).toContain(`delete process.env.${name};`);
    }
  });

  it("it reads four settings and no other, and has no file of its own to fall back on", () => {
    const names = [...CODE.matchAll(/process\.env\.(\w+)/g)].map((found) => found[1]);
    expect([...new Set(names)].sort()).toEqual(["CLERK_SECRET_KEY", "DATABASE_URL", "DATABASE_URL_UNPOOLED", "MOVE_ENV_FILE"]);
    expect(CODE).not.toMatch(/process\.env\s*\[/);
    expect(CODE).not.toMatch(/["'`]\.env/);
    expect(CODE).not.toMatch(/\?\?\s*["'`]/);
    expect(count(CODE, /process\.loadEnvFile\(/g)).toBe(1);
    expect(CODE).toMatch(/process\.loadEnvFile\(resolved\)/);
  });

  it("a comment can never satisfy or trip a rule: the whole header is stripped before anything is judged", () => {
    expect(SOURCE).toContain("MOVES THE HAND-MARKED PRO ACCOUNTS");
    expect(CODE).not.toContain("MOVES THE HAND-MARKED PRO ACCOUNTS");
    expect(SOURCE).toContain("There is no update anywhere in this file.");
    expect(CODE).not.toContain("There is no update anywhere in this file.");
  });
});

describe("the removal is written for the record as it stands today (D-15)", () => {
  it("the account record has exactly the six columns this script was written for", () => {
    const columns = Object.keys(getTableColumns(accountEntitlements));
    expect(
      columns,
      "the account record has a new column. scripts/move-hand-marks.ts --remove-unmarked deletes the whole row, which was " +
        "right while the row held nothing but the grant. With a seventh column the row also holds something another phase " +
        "wrote (billing, the founding shapers' months), so --remove-unmarked must be changed from deleting the row to " +
        "clearing its three grant columns (grant_tier, grant_source, grant_ends_at) before it is trusted again. Change the " +
        "script and its tests first, then this list.",
    ).toEqual(["clerkUserId", "grantTier", "grantSource", "grantEndsAt", "createdAt", "updatedAt"]);
  });
});
