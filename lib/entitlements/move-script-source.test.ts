import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { and, eq, getTableColumns, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { describe, expect, it } from "vitest";
import { accountEntitlements } from "@/lib/db/schema";
import type { GrantSource } from "./tier-table";

/**
 * The source contract of the founder's move script, `scripts/move-hand-marks.ts` (Phase 25, D-09, D-11, D-13, D-15).
 *
 * The script decides who keeps Pro at go-live, and it talks to Clerk and to the database, so it cannot be run by a
 * unit test. Its rules are tested on their own in `move-plan.test.ts`. What is held here is the script's own text, with
 * comments stripped: that it can only add (and remove only behind the one flag), that it never changes anything in
 * Clerk, that it says counts and nothing about a person, and that no connection is opened before the settings and the
 * key have been judged. Each rule is a small detector that answers a plain sentence or null, tried on invented
 * offenders as well as run over the real file.
 *
 * Phase 29 (plan 29-07) changed three of the script's statements on purpose, and this file with them, in the open.
 * The account record used to hold nothing but the grant; it now also holds billing's facts (an account's Stripe
 * customer and what Stripe said of its plan). So:
 *
 * - The insert no longer "does nothing" where a row exists. Billing makes a row the first time a shaper presses
 *   Choose, so a hand-marked shaper could have a row with no grant on it, and doing nothing would pass them by. The
 *   insert now writes the grant onto a row that holds NO grant at all, and still writes nothing onto a row that holds
 *   any part of one. It names the three grant columns and no billing column.
 * - The delete is limited to rows with no Stripe customer.
 * - There is one update, where before there was none: behind the same flag, it clears the three grant columns of a
 *   hand-mark row that HAS a Stripe customer, and leaves the row and everything billing wrote on it.
 *
 * The three statements are held word for word below, and the SQL those same words become is pinned beside them.
 *
 * Phase 30 (plan 30-01) added two columns to the record, and the pin on its columns below was brought from seventeen
 * to nineteen in the open: the launch moment that makes an account an early user (`foundingLaunchAt`, written only by
 * the early users' script) and what a plan really charges (`paidAmountCents`, billing's, written from plan 30-03 on).
 * The script itself was not changed here. Its removal rule is rewritten for the new mark in plan 30-05, before any row
 * holds a launch moment: until then `--remove-unmarked` still deletes a row with no Stripe customer, which would lose
 * an early user's mark if a row held one.
 *
 * Phase 30 (plan 30-03) then gave `paidAmountCents` its writer, and the last case below was changed for it in the
 * open, as plan 30-01 said it would be: billing's columns are now twelve, the price a plan charges among them, and the
 * launch moment alone is set apart. Billing's file now names the launch moment too, to read it; it is still no
 * statement's to write (`lib/db/billing-writes.test.ts` holds that).
 *
 * Phase 30 (plan 30-05) then changed the script for the new mark, and this file with it, in the open, before any row
 * holds a launch moment (that phase's D-21 and D-22: from launch day the old Pro tag gives nothing, and no early
 * user's mark may be taken). Three things:
 *
 * - The record is read with each row's launch moment beside its Stripe customer, because the rules need it: once any
 *   row holds one, they hand back no row to write for a tag and refuse every removal.
 * - The delete and the update each gained one condition, tested in the database itself as the Stripe customer is: the
 *   row holds no launch moment. So even a run that got past the refusal could never delete or empty a row that holds an
 *   early user's mark. Both still name the hand mark's own source, so the site owner's row is out of reach as before.
 * - The script may now name the launch moment, to read it and to test it, and may never give it a value: writing it is
 *   the early users' script's alone (`early-users-source.test.ts`).
 *
 * The insert's own condition is unchanged on purpose: the site owner's grant must still be written onto his row when
 * that row holds a launch moment and no grant. The nineteen-column pin stays as plan 30-01 left it.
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

/** The only SQL the script may write by hand: the three grant values of the row its insert was about to make. */
const EXCLUDED = ["sql`excluded.grant_tier`", "sql`excluded.grant_source`", "sql`excluded.grant_ends_at`"];

/**
 * The record's columns the move is about, the one of billing's it may read and test (never write), and the early
 * users' launch moment, which it may read and test and never write either (plan 30-05).
 */
const GRANT_COLUMNS = ["grantTier", "grantSource", "grantEndsAt"];
const MOVE_MAY_NAME = ["clerkUserId", ...GRANT_COLUMNS, "stripeCustomerId", "foundingLaunchAt"];
/** Every other column of the record: billing's own, and the two dates. The script never names one. */
const NEVER_NAMED = Object.keys(getTableColumns(accountEntitlements)).filter((name) => !MOVE_MAY_NAME.includes(name));

/** Answers a plain sentence when the script writes to the record in a way the move is not allowed to, or null. */
function writeViolation(code: string): string | null {
  if (/\.\s*(?:execute|batch)\s*\(|\bsql\s*\.\s*raw\b/.test(code)) return `${SCRIPT} runs SQL of its own writing: its only writes are the one insert, the one guarded delete and the one guarded update`;
  const byHand = [...code.matchAll(/\bsql\s*`[^`]*`/g)].map((found) => found[0].replace(/\s+/g, ""));
  if (byHand.some((text) => !EXCLUDED.includes(text))) return `${SCRIPT} runs SQL of its own writing: the only SQL it may write by hand is the three grant values an insert carries`;
  const named = NEVER_NAMED.find((name) => new RegExp(`\\b${name}\\b`).test(code));
  if (named) return `${SCRIPT} names ${named}: billing's columns are billing's alone, and the move writes the grant and nothing else`;
  if (/\bstripeCustomerId\s*:(?!\s*accountEntitlements\.stripeCustomerId\b)/.test(code)) return `${SCRIPT} gives stripeCustomerId a value: the move may read an account's Stripe customer and never write it`;
  if (/\bfoundingLaunchAt\s*:(?!\s*accountEntitlements\.foundingLaunchAt\b)/.test(code)) return `${SCRIPT} gives foundingLaunchAt a value: the launch moment is the early users' script's alone to write`;

  if (count(code, /\.\s*insert\s*\(/g) !== 1) return `${SCRIPT} must hold exactly one insert`;
  if (/onConflictDoNothing/.test(code)) return `${SCRIPT} uses onConflictDoNothing: a marked account whose row billing made first would be passed by and lose Pro`;
  const insert = statementAround(code, code.search(/\.\s*insert\s*\(/));
  if (count(code, /onConflictDoUpdate/g) !== 1 || !/\.onConflictDoUpdate\s*\(/.test(insert)) {
    return `${SCRIPT} holds no insert with a rule for a row that already exists: a second run could fail or overwrite`;
  }
  if (!/setWhere:\s*and\(\s*isNull\(accountEntitlements\.grantTier\),\s*isNull\(accountEntitlements\.grantSource\),\s*isNull\(accountEntitlements\.grantEndsAt\),?\s*\)/.test(insert)) {
    return `${SCRIPT}'s insert can write onto a row that already holds a grant: the move never overwrites a row something else wrote`;
  }
  const set = /\bset:\s*\{([^}]*)\}/.exec(insert)?.[1] ?? "";
  const setNames = [...set.matchAll(/(\w+)\s*:/g)].map((found) => found[1]);
  if (setNames.join(",") !== GRANT_COLUMNS.join(",")) return `${SCRIPT}'s insert writes something other than the three grant columns onto a row that exists: it touches no billing column`;
  if (!/target:\s*accountEntitlements\.clerkUserId\b/.test(insert)) return `${SCRIPT}'s insert does not say which row is the one that already exists: it must be the account's own`;

  const deletes = count(code, /\.\s*delete\s*\(/g);
  if (deletes !== 1) return `${SCRIPT} holds ${deletes} deletes: it may hold exactly one, the one behind --remove-unmarked`;
  const removal = statementAround(code, code.search(/\.\s*delete\s*\(/));
  if (!removal.includes("removeUnmarked")) return `${SCRIPT}'s delete is not behind removeUnmarked: Pro is taken back only when the founder asks`;
  if (!removal.includes('"hand-mark"')) return `${SCRIPT}'s delete is not limited to hand-mark rows: the site owner's row and a later phase's row are never removed`;
  if (!/\.where\s*\(/.test(removal)) return `${SCRIPT}'s delete has no where: it would empty the record`;
  if (!/isNull\(accountEntitlements\.stripeCustomerId\)/.test(removal)) return `${SCRIPT}'s delete can remove a row that has a Stripe customer: that row holds a paying shaper's plan`;
  if (!/isNull\(accountEntitlements\.foundingLaunchAt\)/.test(removal)) return `${SCRIPT}'s delete can remove a row that holds a launch moment: that row holds an early user's mark`;

  const updates = count(code, /\.\s*update\s*\(/g);
  if (updates !== 1) return `${SCRIPT} holds ${updates} updates: it may hold exactly one, the clearing behind --remove-unmarked`;
  const clearing = statementAround(code, code.search(/\.\s*update\s*\(/));
  if (!clearing.includes("removeUnmarked")) return `${SCRIPT}'s update is not behind removeUnmarked: Pro is taken back only when the founder asks`;
  if (!/\.set\(\s*\{\s*grantTier:\s*null,\s*grantSource:\s*null,\s*grantEndsAt:\s*null,?\s*\}\s*\)/.test(clearing)) {
    return `${SCRIPT}'s update does something other than clear the three grant columns: it never changes a grant and never touches a billing column`;
  }
  if (!clearing.includes('"hand-mark"')) return `${SCRIPT}'s update is not limited to hand-mark rows: the site owner's row and a later phase's row are never cleared`;
  if (!/\.where\s*\(/.test(clearing)) return `${SCRIPT}'s update has no where: it would clear every grant in the record`;
  if (!/isNotNull\(accountEntitlements\.stripeCustomerId\)/.test(clearing)) return `${SCRIPT}'s update is not limited to rows with a Stripe customer: a row with none is removed, never left behind empty`;
  if (!/isNull\(accountEntitlements\.foundingLaunchAt\)/.test(clearing)) return `${SCRIPT}'s update can clear a row that holds a launch moment: from launch day nothing is taken back`;
  return null;
}

/** A text with every run of white space taken out, so two layouts of the same words compare equal. */
const squash = (text: string) => text.replace(/\s+/g, "").replace(/,(?=[)}\]])/g, "");

/** The script's three writes, word for word. */
const INSERT_WORDS = `
  db
    .insert(accountEntitlements)
    .values(toWrite)
    .onConflictDoUpdate({
      target: accountEntitlements.clerkUserId,
      set: { grantTier: sql\`excluded.grant_tier\`, grantSource: sql\`excluded.grant_source\`, grantEndsAt: sql\`excluded.grant_ends_at\` },
      setWhere: and(isNull(accountEntitlements.grantTier), isNull(accountEntitlements.grantSource), isNull(accountEntitlements.grantEndsAt)),
    })
    .returning({ key: accountEntitlements.clerkUserId })`;
const DELETE_WORDS = `
  db
    .delete(accountEntitlements)
    .where(
      and(
        inArray(accountEntitlements.clerkUserId, plan.removable),
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        isNull(accountEntitlements.stripeCustomerId),
        isNull(accountEntitlements.foundingLaunchAt),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId })`;
const UPDATE_WORDS = `
  db
    .update(accountEntitlements)
    .set({ grantTier: null, grantSource: null, grantEndsAt: null })
    .where(
      and(
        inArray(accountEntitlements.clerkUserId, plan.clearable),
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        isNotNull(accountEntitlements.stripeCustomerId),
        isNull(accountEntitlements.foundingLaunchAt),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId })`;

/** A small script that keeps every rule, for the invented offenders to be made from. */
const KEPT = [
  `const written = toWrite.length > 0 ? await ${INSERT_WORDS.trim()} : [];`,
  `const removed = options.removeUnmarked && plan.removable.length > 0 ? await ${DELETE_WORDS.trim()} : [];`,
  `const cleared = options.removeUnmarked && plan.clearable.length > 0 ? await ${UPDATE_WORDS.trim()} : [];`,
].join("\n");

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

describe("the move script can only add, and takes Pro back only behind the one flag (D-11, D-15; plan 29-07)", () => {
  it("its one insert writes the grant onto no row that holds one, its one delete and its one update are behind removeUnmarked and limited to hand-mark rows", () => {
    expect(writeViolation(CODE)).toBeNull();
    expect(writeViolation(KEPT)).toBeNull();
    expect(count(CODE, /\.insert\(/g)).toBe(1);
    expect(count(CODE, /\.delete\(/g)).toBe(1);
    expect(count(CODE, /\.update\(/g)).toBe(1);
    expect(CODE).not.toContain("onConflictDoNothing");
  });

  it("the insert writes exactly the rows the rules hand it, word for word", () => {
    expect(squash(CODE)).toContain(squash(INSERT_WORDS));
    expect(CODE).toMatch(/const toWrite = moveRows\(plan\);/);
    expect(squash(CODE)).toContain(squash(`const written = toWrite.length > 0 ? await ${INSERT_WORDS} : [];`));
  });

  it("the delete names the planned list, the hand-mark source, no Stripe customer and no launch moment together, and counts what the database really removed", () => {
    const removal = statementAround(CODE, CODE.search(/\.\s*delete\s*\(/));
    expect(removal).toMatch(/options\.removeUnmarked\s*&&\s*plan\.removable\.length\s*>\s*0/);
    expect(squash(removal)).toContain(squash(DELETE_WORDS));
    expect(removal).toMatch(/\.returning\(/);
  });

  it("the update names the planned list, the hand-mark source, a Stripe customer and no launch moment together, clears the three grant columns and nothing else, and counts what the database really cleared", () => {
    const clearing = statementAround(CODE, CODE.search(/\.\s*update\s*\(/));
    expect(clearing).toMatch(/options\.removeUnmarked\s*&&\s*plan\.clearable\.length\s*>\s*0/);
    expect(squash(clearing)).toContain(squash(UPDATE_WORDS));
    expect(clearing).toMatch(/\.returning\(/);
  });

  it("what is printed as removed and as cleared is what the database handed back, each from its own statement", () => {
    expect(CODE).toMatch(/const removedCount = options\.removeUnmarked \? removed\.length : null;/);
    expect(CODE).toMatch(/const clearedCount = options\.removeUnmarked \? cleared\.length : null;/);
    expect(CODE).toMatch(/moveLines\(\{ instance: use\.instance, accounts, plan, moved, removed: removedCount, cleared: clearedCount \}\)/);
  });

  it("the record is read with the account's Stripe customer and its launch moment beside its grant, and with no other billing column", () => {
    const read = statementAround(CODE, CODE.indexOf("const readRecord"));
    expect(squash(read)).toContain(
      squash(`db.select({
        id: accountEntitlements.clerkUserId,
        grantTier: accountEntitlements.grantTier,
        grantSource: accountEntitlements.grantSource,
        grantEndsAt: accountEntitlements.grantEndsAt,
        stripeCustomerId: accountEntitlements.stripeCustomerId,
        foundingLaunchAt: accountEntitlements.foundingLaunchAt,
      }).from(accountEntitlements)`),
    );
    expect(count(CODE, /\bstripeCustomerId\b/g)).toBe(4);
    // The launch moment is named in the read (twice: the key and the column), in the delete and in the update, and
    // nowhere else: the insert's own condition is as it was.
    expect(count(CODE, /\bfoundingLaunchAt\b/g)).toBe(4);
    expect(statementAround(CODE, CODE.search(/\.\s*insert\s*\(/))).not.toContain("foundingLaunchAt");
    for (const name of NEVER_NAMED) expect(CODE, name).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(NEVER_NAMED).toEqual(expect.arrayContaining(["paidTier", "paidStatus", "stripeSubscriptionId", "refundedAt", "billingSyncedAt"]));
  });

  it("--check stops before any write: its block returns above the insert, the delete and the update", () => {
    const check = CODE.search(/if\s*\(options\.check\)\s*\{/);
    expect(check).toBeGreaterThan(-1);
    const closes = CODE.indexOf("\n  }", check);
    const block = CODE.slice(check, closes);
    expect(block).toMatch(/return;\s*$/);
    expect(block).not.toMatch(/\.\s*(?:insert|delete|update)\s*\(/);
    expect(CODE.search(/\.\s*insert\s*\(/)).toBeGreaterThan(closes);
    expect(CODE.search(/\.\s*delete\s*\(/)).toBeGreaterThan(closes);
    expect(CODE.search(/\.\s*update\s*\(/)).toBeGreaterThan(closes);
  });

  it("removing is refused, before any write, when the accounts and the record do not belong together", () => {
    const refusal = CODE.indexOf("removalRefusal(accounts, rows)");
    expect(refusal).toBeGreaterThan(-1);
    expect(refusal).toBeLessThan(CODE.search(/\.\s*insert\s*\(/));
    expect(refusal).toBeLessThan(CODE.search(/\.\s*delete\s*\(/));
    expect(refusal).toBeLessThan(CODE.search(/\.\s*update\s*\(/));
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
    expect(pairing).toBeLessThan(CODE.search(/\.\s*update\s*\(/));
    // Counts only: the two reads are distinct-owner counts, never a list of who.
    const reads = [...CODE.matchAll(/countDistinct\(models\.clerkUserId\)/g)];
    expect(reads.length).toBe(2);
    expect(CODE).toMatch(/const pairing = pairingRefusal\(\{ accounts, rows, ownersInDatabase: Number\(owners\), ownersListed \}\);/);
  });

  it("a run that may write ends in the same read-back as --check, from a fresh read", () => {
    const lastWrite = Math.max(CODE.search(/\.\s*insert\s*\(/), CODE.search(/\.\s*delete\s*\(/), CODE.search(/\.\s*update\s*\(/));
    const afterWrites = CODE.slice(lastWrite);
    expect(afterWrites).toMatch(/summariseCheck\(accounts,\s*await readRecord\(\)\)/);
    expect(afterWrites).toMatch(/if\s*\(checkFails\(summary\)\)\s*process\.exitCode\s*=\s*1/);
  });

  it.each([
    ["changes a grant", `${KEPT}\nawait db.update(accountEntitlements).set({ grantTier: "high" });`, "holds 2 updates"],
    ["clears grants with no flag", KEPT.replace("options.removeUnmarked && plan.clearable.length > 0", "plan.clearable.length > 0"), "update is not behind removeUnmarked"],
    ["clears a row whatever its source", KEPT.replace(/(plan\.clearable\),\s*)eq\(accountEntitlements\.grantSource, "hand-mark" satisfies GrantSource\),/, "$1"), "update is not limited to hand-mark rows"],
    ["clears rows that have no Stripe customer too", KEPT.replace(/isNotNull\(accountEntitlements\.stripeCustomerId\),?/, ""), "update is not limited to rows with a Stripe customer"],
    ["clears every grant in the record", KEPT.replace(/\.set\(\{ grantTier: null, grantSource: null, grantEndsAt: null \}\)\s*\.where\([\s\S]*?\n    \)/, '.set({ grantTier: null, grantSource: null, grantEndsAt: null }).returning({ source: "hand-mark", has: isNotNull(accountEntitlements.stripeCustomerId) })'), "update has no where"],
    ["sets a grant instead of clearing it", KEPT.replace(".set({ grantTier: null, grantSource: null, grantEndsAt: null })", '.set({ grantTier: "low", grantSource: null, grantEndsAt: null })'), "does something other than clear the three grant columns"],
    ["clears a billing column as well", KEPT.replace(".set({ grantTier: null, grantSource: null, grantEndsAt: null })", ".set({ grantTier: null, grantSource: null, grantEndsAt: null, paidTier: null })"), "names paidTier"],
    ["writes an account's Stripe customer", KEPT.replace(".set({ grantTier: null, grantSource: null, grantEndsAt: null })", ".set({ grantTier: null, grantSource: null, grantEndsAt: null, stripeCustomerId: null })"), "gives stripeCustomerId a value"],
    ["does nothing where a row exists", KEPT.replace(/\.onConflictDoUpdate\(\{[\s\S]*?\n    \}\)/, ".onConflictDoNothing()"), "uses onConflictDoNothing"],
    ["inserts with no conflict rule", KEPT.replace(/\.onConflictDoUpdate\(\{[\s\S]*?\n    \}\)/, ""), "holds no insert with a rule for a row that already exists"],
    ["writes over any row that exists", KEPT.replace(/\s*setWhere:[^\n]*\n/, "\n"), "can write onto a row that already holds a grant"],
    ["writes over a row whose grant has only its end date", KEPT.replace(", isNull(accountEntitlements.grantEndsAt)),", "),"), "can write onto a row that already holds a grant"],
    ["writes a billing column onto a row that exists", KEPT.replace("grantEndsAt: sql`excluded.grant_ends_at` }", "grantEndsAt: sql`excluded.grant_ends_at`, paidTier: null }"), "names paidTier"],
    ["writes only part of the grant onto a row that exists", KEPT.replace("grantSource: sql`excluded.grant_source`, ", ""), "writes something other than the three grant columns"],
    ["inserts twice", `${KEPT}\nawait db.insert(accountEntitlements).values(toWrite);`, "must hold exactly one insert"],
    ["runs SQL of its own", `${KEPT}\nawait db.execute(sql\`delete from account_entitlements\`);`, "runs SQL of its own writing"],
    ["writes other SQL by hand", KEPT.replace("sql`excluded.grant_tier`", "sql`'high'`"), "the only SQL it may write by hand"],
    ["builds SQL from a value", KEPT.replace("sql`excluded.grant_tier`", "sql`${tier}`"), "the only SQL it may write by hand"],
    ["deletes with no flag", KEPT.replace("options.removeUnmarked && plan.removable.length > 0", "plan.removable.length > 0"), "delete is not behind removeUnmarked"],
    ["deletes rows of any source", KEPT.replace(/(plan\.removable\),\s*)eq\(accountEntitlements\.grantSource, "hand-mark" satisfies GrantSource\),/, "$1"), "delete is not limited to hand-mark rows"],
    ["deletes twice", `${KEPT}\nawait db.delete(accountEntitlements);`, "holds 2 deletes"],
    ["deletes with no where", KEPT.replace(/\.delete\(accountEntitlements\)\s*\.where\([\s\S]*?\n    \)/, '.delete(accountEntitlements).returning({ source: "hand-mark", none: isNull(accountEntitlements.stripeCustomerId) })'), "delete has no where"],
    ["deletes a row that has a Stripe customer", KEPT.replace(/isNull\(accountEntitlements\.stripeCustomerId\),\s*isNull\(accountEntitlements\.foundingLaunchAt\),\s*\),\s*\)\s*\.returning/, "isNull(accountEntitlements.foundingLaunchAt),),).returning"), "delete can remove a row that has a Stripe customer"],
    ["deletes a row that holds a launch moment", KEPT.replace(/(isNull\(accountEntitlements\.stripeCustomerId\),\s*)isNull\(accountEntitlements\.foundingLaunchAt\),/, "$1"), "delete can remove a row that holds a launch moment"],
    ["clears a row that holds a launch moment", KEPT.replace(/(isNotNull\(accountEntitlements\.stripeCustomerId\),\s*)isNull\(accountEntitlements\.foundingLaunchAt\),/, "$1"), "update can clear a row that holds a launch moment"],
    ["clears the launch moment as well", KEPT.replace(".set({ grantTier: null, grantSource: null, grantEndsAt: null })", ".set({ grantTier: null, grantSource: null, grantEndsAt: null, foundingLaunchAt: null })"), "gives foundingLaunchAt a value"],
    ["writes a launch moment onto a row that exists", KEPT.replace("grantEndsAt: sql`excluded.grant_ends_at` }", "grantEndsAt: sql`excluded.grant_ends_at`, foundingLaunchAt: null }"), "gives foundingLaunchAt a value"],
  ])("an invented script that %s is caught with a plain sentence", (_name, invented, expected) => {
    expect(invented, "the invented script is the kept one, unchanged").not.toBe(KEPT);
    expect(writeViolation(invented)).toContain(expected);
  });
});

/**
 * The same three statements, built here from the very words held above and read as the SQL they become (the idiom of
 * lib/db/billing-writes.test.ts: a statement is built and read, never run; the database is never dialled).
 */
describe("the SQL the move script's three writes become (plan 29-07)", () => {
  const db = drizzle(neon("postgresql://nobody:nothing@localhost/none"));
  const toWrite: { clerkUserId: string; grantTier: "high"; grantSource: GrantSource; grantEndsAt: null }[] = [
    { clerkUserId: "user_made-up-a", grantTier: "high", grantSource: "hand-mark", grantEndsAt: null },
    { clerkUserId: "user_made-up-owner", grantTier: "high", grantSource: "site-owner", grantEndsAt: null },
  ];
  const plan = { removable: ["user_made-up-b"], clearable: ["user_made-up-c"] };

  const insert = db
    .insert(accountEntitlements)
    .values(toWrite)
    .onConflictDoUpdate({
      target: accountEntitlements.clerkUserId,
      set: { grantTier: sql`excluded.grant_tier`, grantSource: sql`excluded.grant_source`, grantEndsAt: sql`excluded.grant_ends_at` },
      setWhere: and(isNull(accountEntitlements.grantTier), isNull(accountEntitlements.grantSource), isNull(accountEntitlements.grantEndsAt)),
    })
    .returning({ key: accountEntitlements.clerkUserId });
  const removal = db
    .delete(accountEntitlements)
    .where(
      and(
        inArray(accountEntitlements.clerkUserId, plan.removable),
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        isNull(accountEntitlements.stripeCustomerId),
        isNull(accountEntitlements.foundingLaunchAt),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId });
  const clearing = db
    .update(accountEntitlements)
    .set({ grantTier: null, grantSource: null, grantEndsAt: null })
    .where(
      and(
        inArray(accountEntitlements.clerkUserId, plan.clearable),
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        isNotNull(accountEntitlements.stripeCustomerId),
        isNull(accountEntitlements.foundingLaunchAt),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId });

  it("the insert: a new row gets the grant, a row with no grant at all gets the grant written onto it, and a row that holds any part of one is not touched", () => {
    const built = insert.toSQL();
    const [, conflict] = built.sql.split(" on conflict ");
    expect(conflict).toBe(
      '("clerk_user_id") do update set "grant_tier" = excluded.grant_tier, "grant_source" = excluded.grant_source, "grant_ends_at" = excluded.grant_ends_at ' +
        'where ("account_entitlements"."grant_tier" is null and "account_entitlements"."grant_source" is null and "account_entitlements"."grant_ends_at" is null) ' +
        'returning "clerk_user_id"',
    );
    // What is written onto a row that exists is the three grant columns and nothing of billing's.
    expect(conflict).not.toMatch(/stripe_|paid_|past_due|refunded|billing_synced|updated_at|created_at/);
    // The values carried are the account, the tier, where the grant came from and its end date (none); every other
    // column is left to its default.
    expect(built.params).toEqual(["user_made-up-a", "high", "hand-mark", null, "user_made-up-owner", "high", "site-owner", null]);
  });

  it("the names written by hand are the record's own column names", () => {
    const columns = getTableColumns(accountEntitlements);
    expect([columns.grantTier.name, columns.grantSource.name, columns.grantEndsAt.name]).toEqual(["grant_tier", "grant_source", "grant_ends_at"]);
    expect(EXCLUDED).toEqual(["grant_tier", "grant_source", "grant_ends_at"].map((name) => `sql\`excluded.${name}\``));
  });

  it("the delete: only a hand-mark row, of a listed account, that has no Stripe customer and holds no launch moment", () => {
    expect(removal.toSQL()).toEqual({
      sql:
        'delete from "account_entitlements" where ("account_entitlements"."clerk_user_id" in ($1) and "account_entitlements"."grant_source" = $2 ' +
        'and "account_entitlements"."stripe_customer_id" is null and "account_entitlements"."founding_launch_at" is null) returning "clerk_user_id"',
      params: ["user_made-up-b", "hand-mark"],
    });
  });

  it("the update: the three grant columns are cleared on a hand-mark row that has a Stripe customer and holds no launch moment, and the row and everything billing wrote stay", () => {
    expect(clearing.toSQL()).toEqual({
      sql:
        'update "account_entitlements" set "grant_tier" = $1, "grant_source" = $2, "grant_ends_at" = $3 where ("account_entitlements"."clerk_user_id" in ($4) ' +
        'and "account_entitlements"."grant_source" = $5 and "account_entitlements"."stripe_customer_id" is not null ' +
        'and "account_entitlements"."founding_launch_at" is null) returning "clerk_user_id"',
      params: [null, null, null, "user_made-up-c", "hand-mark"],
    });
  });

  it("the statements read here are the script's own: its words, squashed, are the words these were built from", () => {
    // This file's own text, with the backslash a template text needs before a backtick taken out.
    const here = squash(readFileSync(fileURLToPath(import.meta.url), "utf8")).replace(/\\`/g, "`");
    for (const words of [INSERT_WORDS, DELETE_WORDS, UPDATE_WORDS]) {
      const body = squash(words).replace(/^db/, "");
      // Once in the constant, once in the statement built in this block.
      expect(here.split(body).length - 1, words).toBeGreaterThanOrEqual(2);
      expect(squash(CODE)).toContain(body);
    }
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
    expect(SOURCE).toContain("A normal run never changes a row that already holds a grant.");
    expect(CODE).not.toContain("A normal run never changes a row that already holds a grant.");
  });
});

describe("the removal is written for the record as it stands today (D-15; plan 29-07)", () => {
  // Plan 29-07 changed this case on purpose. It held the record to six columns, and failed the day billing's eleven
  // arrived (migration 0023), which is what it was for: --remove-unmarked deleted the whole row, and a row had begun
  // to hold a paying shaper's plan. The script now deletes a row only when it has no Stripe customer and clears the
  // grant on one that has, so the list below was the seventeen columns that rule was written for.
  //
  // Plan 30-01 brought it to nineteen, in the open (see the header). The two new columns are the last two. One of
  // them is exactly the case the sentence below warns of: a row with no Stripe customer CAN hold a launch moment, and
  // deleting that row would lose an early user's mark. Plan 30-05 rewrote the removal rule for it before any row held
  // one: with a launch moment on the record every removal is refused, and the delete and the update each require, in
  // the database itself, a row that holds none. The list of columns is as plan 30-01 left it.
  it("the account record has exactly the nineteen columns: the seventeen this script was written for and the early users' two", () => {
    const columns = Object.keys(getTableColumns(accountEntitlements));
    expect(
      columns,
      "the account record has a new column. scripts/move-hand-marks.ts --remove-unmarked deletes a row only when it has " +
        "no Stripe customer, which is right while everything else a row can hold beside the grant is billing's and " +
        "hangs off that customer. A new column may be something a row with no customer can hold (the founding shapers' " +
        "months, say), and deleting the row would lose it. Decide whether a row holding it may still be deleted, change " +
        "the script and its tests first, then this list.",
    ).toEqual([
      "clerkUserId",
      "grantTier",
      "grantSource",
      "grantEndsAt",
      "createdAt",
      "updatedAt",
      "stripeCustomerId",
      "stripeSubscriptionId",
      "paidTier",
      "paidInterval",
      "paidStatus",
      "paidPeriodEnd",
      "paidCancelAt",
      "pastDueSince",
      "refundedAt",
      "billingSyncedAt",
      "paidPlanCount",
      "foundingLaunchAt",
      "paidAmountCents",
    ]);
  });

  // Plan 30-01 changed this case too, in the open. It held everything beside the grant to billing's eleven columns,
  // and set the early users' two apart by name before that was checked: `foundingLaunchAt` is not billing's at all
  // (billing never writes it), and `paidAmountCents` was billing's with no statement yet to write it.
  //
  // Plan 30-03 changed it again, in the open: the plan's one guarded write now sets `paidAmountCents`, so it is the
  // twelfth of billing's columns and is held to the same rule as the other eleven (named in billing's file, written
  // only by a statement that is handed the Stripe customer). The launch moment alone is still set apart, and nothing
  // else may be.
  it("everything a row holds beside the grant, its two dates and the launch moment is billing's, and every statement of billing's that writes the record is handed the Stripe customer", () => {
    const EARLY_USERS_COLUMNS = ["foundingLaunchAt"];
    const all = Object.keys(getTableColumns(accountEntitlements));
    for (const name of EARLY_USERS_COLUMNS) expect(all, name).toContain(name);
    const beside = all.filter((name) => !["clerkUserId", ...GRANT_COLUMNS, "createdAt", "updatedAt", ...EARLY_USERS_COLUMNS].includes(name));
    expect(beside).toHaveLength(12);
    expect(beside[0]).toBe("stripeCustomerId");
    expect(beside).toContain("paidAmountCents");
    // The one file that writes them. Each of its statements that writes the record takes the customer: it stores one,
    // swaps one, or finds its row by one. So a row with no Stripe customer holds nothing of billing's.
    const writes = stripComments(readFileSync(fileURLToPath(new URL("../db/billing-writes.ts", import.meta.url)), "utf8"));
    for (const name of beside) expect(writes, name).toMatch(new RegExp(`\\b${name}\\b`));
    const writers = writes.split(/(?=\bexport\s+(?:async\s+)?function\s)/).filter((part) => /\.\s*(?:insert|update)\s*\(\s*accountEntitlements\b/.test(part));
    const named = writers.map((part) => /function\s+(\w+)\s*\(([^)]*)\)/.exec(part)!);
    expect(named.map((found) => found[1]).sort()).toEqual(["noteRefundStatement", "rememberCustomerStatement", "replaceCustomerStatement", "writePaidFactsStatement"]);
    for (const [, name, params] of named) expect(params, name).toMatch(/\bstripeCustomerId: string\b/);
  });
});
