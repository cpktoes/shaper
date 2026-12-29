import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { and, eq, getTableColumns, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { describe, expect, it } from "vitest";
import { accountEntitlements } from "@/lib/db/schema";
import { HAND_MARK_SOURCE, SITE_OWNER_SOURCE } from "./move-plan";
import type { GrantSource } from "./tier-table";

/**
 * The source contract of the founder's early users' script, `scripts/mark-early-users.ts` (Phase 30, plan 30-05; D-09,
 * D-21, D-22; T-30-11, T-30-13, T-30-19).
 *
 * The script decides who gets a free month and a lower price, and ends the plans the old Pro tag gave. It talks to
 * Clerk and to the database, so it cannot be run by a unit test. Its rules are tested on their own in
 * `early-users-plan.test.ts`. What is held here is the script's own text, with comments stripped, in the manner of
 * `move-script-source.test.ts`:
 *
 * - its only writes are three statements, each handed to the one batch and to nothing else: the mark (an insert that
 *   writes the launch moment where a row holds none), the move (an update of that same column on rows that hold one)
 *   and the ending (an update of a grant's end date under its own condition, the hand mark's source);
 * - the first two name the launch moment and no other column; the ending names the end date and no other column;
 * - no statement sets a grant's tier or source, and there is no delete;
 * - `--check` returns above every write;
 * - it never changes anything in Clerk, and never reads the old tag there;
 * - it says counts and days and nothing about a person;
 * - no connection is opened before the settings and the key have been judged.
 *
 * Each rule is a small detector that answers a plain sentence or null, tried on invented offenders as well as run over
 * the real file. The three statements are held word for word, and the SQL those same words become is pinned beside
 * them. They are text checks: a determined rewrite could slip past one. They are here so that an ordinary edit (a
 * third column, a second source, a write outside the batch) fails a test and is looked at by a person.
 */

const SCRIPT = "scripts/mark-early-users.ts";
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

/** The whole statement around a position: from the semicolon before it to the semicolon after it. */
function statementAround(code: string, at: number): string {
  const before = code.lastIndexOf(";", at);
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

/** A text with every run of white space taken out, so two layouts of the same words compare equal. */
const squash = (text: string) => text.replace(/\s+/g, "").replace(/,(?=[)}\]])/g, "");

/** The only SQL the script may write by hand: the launch moment of the row its insert was about to make. */
const EXCLUDED = "sql`excluded.founding_launch_at`";

/** The record's columns the script may name: the account, the launch moment, the grant, and Stripe's word for a plan. */
const SCRIPT_MAY_NAME = ["clerkUserId", "foundingLaunchAt", "grantTier", "grantSource", "grantEndsAt", "paidStatus"];
/** Every other column of the record. The script never names one. */
const NEVER_NAMED = Object.keys(getTableColumns(accountEntitlements)).filter((name) => !SCRIPT_MAY_NAME.includes(name));
/** The columns it may read and may never give a value. */
const READ_ONLY = ["clerkUserId", "grantTier", "grantSource", "paidStatus"];

/** The names a `.set({ … })` gives a value to. */
function setNames(statement: string): string[] {
  const body = /\.set\(\s*\{([^}]*)\}\s*\)/.exec(statement)?.[1] ?? /\bset:\s*\{([^}]*)\}/.exec(statement)?.[1] ?? "";
  return [...body.matchAll(/(\w+)\s*:/g)].map((found) => found[1]);
}

/** Answers a plain sentence when the script writes to the record in a way it is not allowed to, or null. */
function writeViolation(code: string): string | null {
  if (/\.\s*execute\s*\(|\bsql\s*\.\s*raw\b/.test(code)) return `${SCRIPT} runs SQL of its own writing: its only writes are the mark, the move and the ending`;
  const byHand = [...code.matchAll(/\bsql\s*`[^`]*`/g)].map((found) => found[0].replace(/\s+/g, ""));
  if (byHand.some((text) => text !== EXCLUDED)) return `${SCRIPT} runs SQL of its own writing: the only SQL it may write by hand is the launch moment an insert carries`;
  const named = NEVER_NAMED.find((name) => new RegExp(`\\b${name}\\b`).test(code));
  if (named) return `${SCRIPT} names ${named}: it reads the launch moment, the grant and Stripe's word for a plan, and writes two columns`;
  const given = READ_ONLY.find((name) => new RegExp(`\\b${name}\\s*:(?!\\s*accountEntitlements\\.${name}\\b)`).test(code));
  if (given) return `${SCRIPT} gives ${given} a value: it never sets a grant's tier or source, an account or a plan`;
  if (/["'`]site-owner["'`]|\bSITE_OWNER_SOURCE\b/.test(code)) return `${SCRIPT} names the site owner's source: no statement of this script may reach the site owner's row`;

  const deletes = count(code, /\.\s*delete\s*\(/g);
  if (deletes !== 0) return `${SCRIPT} holds ${deletes} deletes: it never removes a row`;
  if (count(code, /\.\s*insert\s*\(/g) !== 1) return `${SCRIPT} must hold exactly one insert, the mark`;
  if (count(code, /\.\s*update\s*\(/g) !== 2) return `${SCRIPT} must hold exactly two updates, the move and the ending`;

  // Every write is handed to the one batch and to nothing else.
  if (count(code, /\.\s*batch\s*\(/g) !== 1 || !/await db\.batch\(\[ending, \.\.\.moving, \.\.\.marking\]\)/.test(code)) {
    return `${SCRIPT} does not hand its three writes to the one batch: the launch moment and the ending go together or not at all`;
  }
  if (/await\s+(?:db\s*\.\s*(?:insert|update)|ending|moving|marking)\b|\b(?:ending|moving|marking)\s*\.\s*(?:then|execute)\b|Promise\s*\.\s*all/.test(code)) {
    return `${SCRIPT} runs a write outside the batch: the launch moment and the ending go together or not at all`;
  }

  const mark = statementAround(code, code.search(/\.\s*insert\s*\(/));
  if (!/^\s*const marking =/.test(mark)) return `${SCRIPT}'s insert is not the mark that is handed to the batch`;
  if (/onConflictDoNothing/.test(code)) return `${SCRIPT} uses onConflictDoNothing: an account whose row billing made first would be passed by and never marked`;
  if (count(code, /onConflictDoUpdate/g) !== 1 || !/\.onConflictDoUpdate\s*\(/.test(mark)) return `${SCRIPT}'s insert has no rule for a row that already exists: a second run could fail or overwrite`;
  if (!/target:\s*accountEntitlements\.clerkUserId\b/.test(mark)) return `${SCRIPT}'s insert does not say which row is the one that already exists: it must be the account's own`;
  if (setNames(mark).join(",") !== "foundingLaunchAt") return `${SCRIPT}'s insert writes something other than the launch moment onto a row that exists`;
  if (!/setWhere:\s*isNull\(accountEntitlements\.foundingLaunchAt\),?\s*\}/.test(mark)) return `${SCRIPT}'s insert can write over a launch moment a row already holds: there is one launch moment, and a marked row is left as it is`;

  const updates = [...code.matchAll(/\.\s*update\s*\(/g)].map((found) => statementAround(code, found.index));
  const move = updates.find((statement) => setNames(statement).includes("foundingLaunchAt"));
  const ending = updates.find((statement) => setNames(statement).includes("grantEndsAt"));
  if (move === undefined || ending === undefined || move === ending) return `${SCRIPT}'s two updates are not the move (the launch moment) and the ending (a grant's end date)`;

  if (!/^\s*const moving =/.test(move)) return `${SCRIPT}'s move is not the statement that is handed to the batch`;
  if (setNames(move).join(",") !== "foundingLaunchAt") return `${SCRIPT}'s move writes something other than the launch moment`;
  if (!/verdict\.kind === "move"/.test(move)) return `${SCRIPT}'s move is not behind --move-launch-to: a plain run never changes a launch moment a row holds`;
  if (!/\.where\(\s*isNotNull\(accountEntitlements\.foundingLaunchAt\)\s*\)/.test(move)) return `${SCRIPT}'s move is not limited to rows that hold a launch moment: it would mark every row in the record`;

  if (!/^\s*const ending =/.test(ending)) return `${SCRIPT}'s ending is not the statement that is handed to the batch`;
  if (setNames(ending).join(",") !== "grantEndsAt") return `${SCRIPT}'s ending writes something other than a grant's end date: the tier and the source stay on the row`;
  if (!/\.where\s*\(/.test(ending)) return `${SCRIPT}'s ending has no where: it would end every grant in the record, the site owner's included`;
  const sources = [...ending.matchAll(/eq\(\s*accountEntitlements\.grantSource\s*,\s*([^)]*)\)/g)].map((found) => found[1].trim());
  if (sources.length === 0) return `${SCRIPT}'s ending does not name the hand mark's source: it could end the site owner's plan`;
  if (sources.length !== 1 || sources[0] !== '"hand-mark" satisfies GrantSource') return `${SCRIPT}'s ending names a source other than the hand mark's: only a plan the old Pro tag gave ends`;
  if (!squash(ending).includes(squash('.where(and(eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),'))) {
    return `${SCRIPT}'s ending does not put the hand mark's source first in its condition, joined by and: every row it reaches must be from the old Pro tag`;
  }
  return null;
}

/** The script's three writes, word for word. */
const ENDING_WORDS = `
  db
    .update(accountEntitlements)
    .set({ grantEndsAt: moment })
    .where(
      and(
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        or(isNull(accountEntitlements.grantEndsAt), ne(accountEntitlements.grantEndsAt, moment)),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId })`;
const MOVE_WORDS = `
  db
    .update(accountEntitlements)
    .set({ foundingLaunchAt: moment })
    .where(isNotNull(accountEntitlements.foundingLaunchAt))
    .returning({ key: accountEntitlements.clerkUserId })`;
const MARK_WORDS = `
  db
    .insert(accountEntitlements)
    .values(part)
    .onConflictDoUpdate({
      target: accountEntitlements.clerkUserId,
      set: { foundingLaunchAt: sql\`excluded.founding_launch_at\` },
      setWhere: isNull(accountEntitlements.foundingLaunchAt),
    })
    .returning({ key: accountEntitlements.clerkUserId })`;

/** A small script that keeps every rule, for the invented offenders to be made from. */
const KEPT = [
  "const moment = verdict.launchAt;",
  `const ending = ${ENDING_WORDS.trim()};`,
  `const moving = verdict.kind === "move" ? [${MOVE_WORDS.trim()}] : [];`,
  `const marking = parts.map((part) => ${MARK_WORDS.trim()});`,
  "const [ended, ...others] = await db.batch([ending, ...moving, ...marking]);",
].join("\n");

/** Answers a plain sentence when the script could change something in Clerk, or null. It may only list accounts. */
function clerkViolation(code: string): string | null {
  const writer = code.match(/\.\s*((?:update|delete|create|ban|unban|lock|unlock|set|replace|revoke|verify)[A-Z]\w*)\s*\(/);
  if (writer) return `${SCRIPT} calls ${writer[1]}(: it only reads Clerk, and clearing the old Pro tag there is the founder's own hand`;
  const reached = [...code.matchAll(/\bclerk\s*\.\s*(\w+)/g)].map((found) => found[1]);
  const strangers = reached.filter((name) => name !== "users");
  if (strangers.length > 0) return `${SCRIPT} reaches clerk.${strangers[0]}: it may reach clerk.users alone`;
  // Not the script's own file name inside a sentence it prints (`…-users.ts`).
  const methods = [...code.matchAll(/(?<![-\w])users\s*\.\s*(\w+)/g)].map((found) => found[1]);
  const others = methods.filter((name) => name !== "getUserList");
  if (others.length > 0) return `${SCRIPT} calls users.${others[0]}(: listing accounts is the only thing it asks of Clerk`;
  if (methods.length !== 1) return `${SCRIPT} must list Clerk's accounts in exactly one place`;
  return null;
}

/** Names that, inside something printed, would put a person, a key or a whole row on the terminal. */
const NEVER_PRINTED =
  /\b(?:id|key|email|emailAddress|emailAddresses|firstName|lastName|username|publicMetadata|accounts|rows|user|users|plan|parts|toMark|markedKeys|ended|others|listedIds|secretKey|settingsFile|resolved|env|message|stack|JSON)\b/;

/** Answers a plain sentence when something printed could name a person, a key or a row, or null. */
function printViolation(code: string): string | null {
  for (const call of consoleArguments(code)) {
    if (call.method !== "log" && call.method !== "error") return `${SCRIPT} calls console.${call.method}(: only fixed lines are printed`;
    // A sentence in plain quotes is fixed text and can name nothing; only what stands outside one is judged.
    const named = call.args.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)*'/g, "''").match(NEVER_PRINTED);
    if (named) return `${SCRIPT} prints something that names ${named[0]}: every line is a fixed sentence with counts and days`;
  }
  if (/process\s*\.\s*(?:stdout|stderr)/.test(code)) return `${SCRIPT} writes to the terminal past console: every line goes through the fixed sentences`;
  return null;
}

describe("the early users' script writes two columns, in one batch, and nothing else (T-30-11)", () => {
  it("its only writes are the mark, the move and the ending, each handed to the one batch", () => {
    expect(writeViolation(CODE)).toBeNull();
    expect(writeViolation(KEPT)).toBeNull();
    expect(count(CODE, /\.insert\(/g)).toBe(1);
    expect(count(CODE, /\.update\(/g)).toBe(2);
    expect(count(CODE, /\.delete\(/g)).toBe(0);
    expect(count(CODE, /\.batch\(/g)).toBe(1);
  });

  it("the three statements are the ones held here, word for word, and the batch takes exactly those three", () => {
    expect(squash(CODE)).toContain(squash(`const ending = ${ENDING_WORDS};`));
    expect(squash(CODE)).toContain(squash(`const moving = verdict.kind === "move" ? [${MOVE_WORDS}] : [];`));
    expect(squash(CODE)).toContain(squash(`const marking = parts.map((part) => ${MARK_WORDS});`));
    expect(CODE).toMatch(/const \[ended, \.\.\.others\] = await db\.batch\(\[ending, \.\.\.moving, \.\.\.marking\]\);/);
  });

  it("the one moment every statement writes is the rules' own verdict, and who is marked is the rules' own plan", () => {
    expect(CODE).toMatch(/const moment = verdict\.launchAt;/);
    expect(CODE).toMatch(/const plan = planEarlyUsers\(accounts, rows, moment\);/);
    expect(CODE).toMatch(/parts\.push\(plan\.toMark\.slice\(at, at \+ MARK_CHUNK\)\)/);
    // Once where it is taken, three times in the statements, once handed to the plan and once to the read-back.
    expect(count(CODE, /\bmoment\b/g)).toBe(6);
  });

  it("the ending's own condition is the hand mark's source, which is the very word the move's rules write, and never the site owner's", () => {
    expect(HAND_MARK_SOURCE).toBe("hand-mark");
    expect(SITE_OWNER_SOURCE).not.toBe(HAND_MARK_SOURCE);
    expect(count(CODE, /"hand-mark"/g)).toBe(1);
    expect(CODE).not.toContain(SITE_OWNER_SOURCE);
  });

  it("what it says it marked, moved and ended is what the database handed back, not what was planned", () => {
    expect(CODE).toMatch(/const movedCount = others\.slice\(0, moving\.length\)\.reduce\(\(sum, answer\) => sum \+ answer\.length, 0\);/);
    expect(CODE).toMatch(/const markedKeys = others\.slice\(moving\.length\)\.flatMap\(\(answer\) => answer\.map\(\(one\) => one\.key\)\);/);
    expect(CODE).toMatch(/const done = \{ kind: verdict\.kind, moved: movedCount, marked: markedKeys\.length, markedPaying: payingAmong\(rows, markedKeys\), ended: ended\.length \};/);
    expect(CODE).toMatch(/for \(const line of writtenLines\(done\)\) console\.log\(line\);/);
    for (const statement of [ENDING_WORDS, MOVE_WORDS, MARK_WORDS]) expect(statement).toMatch(/\.returning\(\{ key: accountEntitlements\.clerkUserId \}\)$/);
  });

  it("the record is read with the launch moment, the grant and Stripe's word for a plan, and with no other column", () => {
    const read = statementAround(CODE, CODE.indexOf("const readRecord"));
    expect(squash(read)).toContain(
      squash(`db.select({
        id: accountEntitlements.clerkUserId,
        foundingLaunchAt: accountEntitlements.foundingLaunchAt,
        grantTier: accountEntitlements.grantTier,
        grantSource: accountEntitlements.grantSource,
        grantEndsAt: accountEntitlements.grantEndsAt,
        paidStatus: accountEntitlements.paidStatus,
      }).from(accountEntitlements)`),
    );
    for (const name of NEVER_NAMED) expect(CODE, name).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(NEVER_NAMED).toEqual(expect.arrayContaining(["stripeCustomerId", "paidTier", "paidAmountCents", "stripeSubscriptionId", "updatedAt"]));
    expect(NEVER_NAMED).toHaveLength(13);
  });

  it("--check stops before any write: its block returns above the three statements and the batch", () => {
    const check = CODE.search(/if\s*\(options\.check\)\s*\{/);
    expect(check).toBeGreaterThan(-1);
    const closes = CODE.indexOf("\n  }", check);
    const block = CODE.slice(check, closes);
    expect(block).toMatch(/return;\s*$/);
    expect(block).not.toMatch(/\.\s*(?:insert|delete|update|batch)\s*\(/);
    // What kind of check it is comes from the rules, never from a word typed here: a first moment or a move is looked
    // at, and the record's own moment is read back and can fail (`checkStage`).
    expect(block).toMatch(/stage: checkStage\(verdict\.kind\),\s*siteOwnerPlansBefore: null,/);
    expect(block).not.toMatch(/stage: "(?:look|read-back)"/);
    for (const write of [/\.\s*insert\s*\(/, /\.\s*update\s*\(/, /\.\s*batch\s*\(/]) expect(CODE.search(write)).toBeGreaterThan(closes);
  });

  it("every run, a check included, proves Clerk's list was read whole and every creation time plausible before the database is even loaded", () => {
    const stop = CODE.indexOf("const listingStop = listingRefusal(accountsForGuards(accounts), totalCount) ?? creationTimeRefusal(accounts, clock);");
    expect(stop).toBeGreaterThan(-1);
    expect(CODE).toMatch(/totalCount = listed\.totalCount;/);
    expect(stop).toBeGreaterThan(CODE.search(/getUserList\(/));
    expect(stop).toBeLessThan(CODE.indexOf('import("drizzle-orm")'));
    expect(stop).toBeLessThan(CODE.indexOf('import("../lib/db/client")'));
    expect(stop).toBeLessThan(CODE.search(/if\s*\(options\.check\)\s*\{/));
  });

  it("every run, a check included, proves the key and the database belong together before it writes anything", () => {
    const pairing = CODE.indexOf("pairingRefusal({");
    expect(pairing).toBeGreaterThan(CODE.indexOf("const rows = await readRecord();"));
    expect(pairing).toBeLessThan(CODE.search(/if\s*\(options\.check\)\s*\{/));
    expect(pairing).toBeLessThan(CODE.search(/\.\s*batch\s*\(/));
    // Counts only: the two reads are distinct-owner counts, never a list of who.
    expect(count(CODE, /countDistinct\(models\.clerkUserId\)/g)).toBe(2);
    expect(CODE).toMatch(/const pairing = pairingRefusal\(\{ accounts: accountsForGuards\(accounts\), rows: rowsForGuards\(rows\), ownersInDatabase: Number\(owners\), ownersListed \}\);/);
  });

  it("the launch moment is judged, and the site owner's plan counted, before the check and before any write (D-21, T-30-19)", () => {
    const check = CODE.search(/if\s*\(options\.check\)\s*\{/);
    const verdict = CODE.indexOf("const verdict = launchVerdict({");
    const refused = CODE.indexOf('if (verdict.status === "refused")');
    const counted = CODE.indexOf("const ownerPlansBefore = siteOwnerPlans(rows);");
    const stop = CODE.indexOf("const ownerStop = siteOwnerPlanRefusal(ownerPlansBefore, options.production);");
    for (const [name, at] of Object.entries({ verdict, refused, counted, stop })) {
      expect(at, name).toBeGreaterThan(-1);
      expect(at, `${name} comes before the check`).toBeLessThan(check);
    }
    expect(verdict).toBeLessThan(refused);
    expect(counted).toBeLessThan(stop);
    expect(CODE).toMatch(/held: heldMoments\(rows\),\s*now: clock,\s*production: options\.production,\s*slipped: options\.launchSlipped,/);
  });

  it("the word now is the script's own clock, read once at the start and used for every row", () => {
    expect(count(CODE, /new Date\(/g)).toBe(1);
    const clock = CODE.indexOf("const clock = new Date();");
    expect(clock).toBeGreaterThan(-1);
    expect(clock).toBeLessThan(CODE.search(/\bimport\s*\(/));
    expect(CODE).not.toMatch(/Date\.now\(/);
    expect(CODE).toMatch(/typed: \{ launchAt: momentTyped\(options\.launchAt, clock\), moveLaunchTo: momentTyped\(options\.moveLaunchTo, clock\) \}/);
  });

  it("a run that writes ends in the same summary as --check, from a fresh read, with the site owner's count as it was before the write", () => {
    const afterWrites = CODE.slice(CODE.search(/\.\s*batch\s*\(/));
    expect(afterWrites).toMatch(/rows: await readRecord\(\),/);
    expect(afterWrites).toMatch(/stage: "read-back",\s*siteOwnerPlansBefore: ownerPlansBefore,/);
    expect(afterWrites).toMatch(/if\s*\(earlyCheckFails\(summary\)\)\s*process\.exitCode\s*=\s*1/);
  });

  it.each([
    ["writes a third column", KEPT.replace(".set({ grantEndsAt: moment })", ".set({ grantEndsAt: moment, updatedAt: moment })"), "names updatedAt"],
    ["writes a billing column beside the mark", KEPT.replace("set: { foundingLaunchAt: sql`excluded.founding_launch_at` }", "set: { foundingLaunchAt: sql`excluded.founding_launch_at`, paidTier: null }"), "names paidTier"],
    ["sets a grant's tier", KEPT.replace(".set({ grantEndsAt: moment })", ".set({ grantEndsAt: moment, grantTier: null })"), "gives grantTier a value"],
    ["sets a grant's source", KEPT.replace(".set({ grantEndsAt: moment })", '.set({ grantEndsAt: moment, grantSource: "ended" })'), "gives grantSource a value"],
    ["empties the grant instead of ending it", KEPT.replace(".set({ grantEndsAt: moment })", ".set({ grantTier: null, grantSource: null, grantEndsAt: null })"), "gives grantTier a value"],
    ["ends a grant without naming the hand mark's source", KEPT.replace(/eq\(accountEntitlements\.grantSource, "hand-mark" satisfies GrantSource\),/, ""), "ending does not name the hand mark's source"],
    ["names another source there", KEPT.replace('"hand-mark" satisfies GrantSource', '"founding-months" satisfies GrantSource'), "ending names a source other than the hand mark's"],
    ["names the site owner's source there", KEPT.replace('"hand-mark" satisfies GrantSource', '"site-owner" satisfies GrantSource'), "names the site owner's source"],
    ["ends a grant of either source", KEPT.replace("and(\n        eq(accountEntitlements.grantSource", "or(\n        eq(accountEntitlements.grantSource"), "does not put the hand mark's source first in its condition"],
    ["ends every grant in the record", KEPT.replace(/\.set\(\{ grantEndsAt: moment \}\)\s*\.where\([\s\S]*?\n    \)/, ".set({ grantEndsAt: moment })"), "ending has no where"],
    ["writes the mark outside the batch", `${KEPT}\nawait db.insert(accountEntitlements).values(part);`, "must hold exactly one insert"],
    ["runs the ending by itself", KEPT.replace("await db.batch([ending, ...moving, ...marking])", "[await ending, ...moving, ...marking]"), "does not hand its three writes to the one batch"],
    ["runs the ending again after the batch", `${KEPT}\nawait ending;`, "runs a write outside the batch"],
    ["leaves the ending out of the batch", KEPT.replace("db.batch([ending, ...moving, ...marking])", "db.batch([...moving, ...marking])"), "does not hand its three writes to the one batch"],
    ["writes one statement at a time", KEPT.replace("await db.batch([ending, ...moving, ...marking])", "await Promise.all([ending, ...moving, ...marking])"), "does not hand its three writes to the one batch"],
    ["deletes a row", `${KEPT}\nawait db.delete(accountEntitlements).where(isNull(accountEntitlements.foundingLaunchAt));`, "holds 1 deletes"],
    ["updates a third time", `${KEPT}\nconst extra = db.update(accountEntitlements).set({ foundingLaunchAt: null });`, "must hold exactly two updates"],
    ["moves the launch moment on a plain run", KEPT.replace('verdict.kind === "move" ? [', "[").replace("] : [];", "];"), "move is not behind --move-launch-to"],
    ["marks every row in the record on a move", KEPT.replace(".where(isNotNull(accountEntitlements.foundingLaunchAt))", ""), "move is not limited to rows that hold a launch moment"],
    ["writes over a launch moment a row already holds", KEPT.replace(/\s*setWhere:[^\n]*\n/, "\n"), "can write over a launch moment a row already holds"],
    ["does nothing where a row exists", KEPT.replace(/\.onConflictDoUpdate\(\{[\s\S]*?\n    \}\)/, ".onConflictDoNothing()"), "uses onConflictDoNothing"],
    ["inserts with no conflict rule", KEPT.replace(/\.onConflictDoUpdate\(\{[\s\S]*?\n    \}\)/, ""), "has no rule for a row that already exists"],
    ["runs SQL of its own", `${KEPT}\nawait db.execute(sql\`update account_entitlements set grant_ends_at = now()\`);`, "runs SQL of its own writing"],
    ["writes other SQL by hand", KEPT.replace("sql`excluded.founding_launch_at`", "sql`now()`"), "the only SQL it may write by hand"],
    ["builds SQL from a value", KEPT.replace("sql`excluded.founding_launch_at`", "sql`${moment}`"), "the only SQL it may write by hand"],
  ])("an invented script that %s is caught with a plain sentence", (_name, invented, expected) => {
    expect(invented, "the invented script is the kept one, unchanged").not.toBe(KEPT);
    expect(writeViolation(invented)).toContain(expected);
  });
});

/**
 * The same three statements, built here from the very words held above and read as the SQL they become (the idiom of
 * lib/db/billing-writes.test.ts: a statement is built and read, never run; the database is never dialled).
 */
describe("the SQL the early users' script's three writes become", () => {
  const db = drizzle(neon("postgresql://nobody:nothing@localhost/none"));
  const moment = new Date("2027-01-05T17:00:00.000Z");
  const part = [
    { clerkUserId: "user_made-up-a", foundingLaunchAt: moment },
    { clerkUserId: "user_made-up-b", foundingLaunchAt: moment },
  ];

  const ending = db
    .update(accountEntitlements)
    .set({ grantEndsAt: moment })
    .where(
      and(
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        or(isNull(accountEntitlements.grantEndsAt), ne(accountEntitlements.grantEndsAt, moment)),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId });
  const move = db
    .update(accountEntitlements)
    .set({ foundingLaunchAt: moment })
    .where(isNotNull(accountEntitlements.foundingLaunchAt))
    .returning({ key: accountEntitlements.clerkUserId });
  const mark = db
    .insert(accountEntitlements)
    .values(part)
    .onConflictDoUpdate({
      target: accountEntitlements.clerkUserId,
      set: { foundingLaunchAt: sql`excluded.founding_launch_at` },
      setWhere: isNull(accountEntitlements.foundingLaunchAt),
    })
    .returning({ key: accountEntitlements.clerkUserId });

  it("the ending: the end date alone, on a row whose grant source is the hand mark's, where it is not already the moment", () => {
    expect(ending.toSQL()).toEqual({
      sql:
        'update "account_entitlements" set "grant_ends_at" = $1 where ("account_entitlements"."grant_source" = $2 ' +
        'and ("account_entitlements"."grant_ends_at" is null or "account_entitlements"."grant_ends_at" <> $3)) returning "clerk_user_id"',
      params: ["2027-01-05T17:00:00.000Z", "hand-mark", "2027-01-05T17:00:00.000Z"],
    });
  });

  it("the move: the launch moment alone, on every row that holds one", () => {
    expect(move.toSQL()).toEqual({
      sql: 'update "account_entitlements" set "founding_launch_at" = $1 where "account_entitlements"."founding_launch_at" is not null returning "clerk_user_id"',
      params: ["2027-01-05T17:00:00.000Z"],
    });
  });

  it("the mark: a new row gets the account and the moment, a row that holds no moment gets the moment, and a row that holds one is not touched", () => {
    const built = mark.toSQL();
    const [values, conflict] = built.sql.split(" on conflict ");
    expect(conflict).toBe(
      '("clerk_user_id") do update set "founding_launch_at" = excluded.founding_launch_at where "account_entitlements"."founding_launch_at" is null returning "clerk_user_id"',
    );
    // What is written onto a row that exists is the launch moment and nothing of the grant's or of billing's.
    expect(conflict).not.toMatch(/grant_|stripe_|paid_|past_due|refunded|billing_synced|updated_at|created_at/);
    // The values carried are the account and the moment; every other column is left to its default.
    expect(built.params).toEqual(["user_made-up-a", "2027-01-05T17:00:00.000Z", "user_made-up-b", "2027-01-05T17:00:00.000Z"]);
    expect(values.match(/\$\d+/g)).toEqual(["$1", "$2", "$3", "$4"]);
  });

  it("the names written by hand and by Drizzle are the record's own column names", () => {
    const columns = getTableColumns(accountEntitlements);
    expect([columns.foundingLaunchAt.name, columns.grantEndsAt.name, columns.grantSource.name]).toEqual(["founding_launch_at", "grant_ends_at", "grant_source"]);
    expect(EXCLUDED).toBe(`sql\`excluded.${columns.foundingLaunchAt.name}\``);
  });

  it("the statements read here are the script's own: its words, squashed, are the words these were built from", () => {
    // This file's own text, with the backslash a template text needs before a backtick taken out.
    const here = squash(readFileSync(fileURLToPath(import.meta.url), "utf8")).replace(/\\`/g, "`");
    for (const words of [ENDING_WORDS, MOVE_WORDS, MARK_WORDS]) {
      const body = squash(words).replace(/^db/, "");
      // Once in the constant, once in the statement built in this block.
      expect(here.split(body).length - 1, words).toBeGreaterThanOrEqual(2);
      expect(squash(CODE)).toContain(body);
    }
  });
});

describe("the early users' script never changes anything in Clerk, and never reads the old tag there (D-22)", () => {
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

  it("each account is cut down at once to its id and the time it was made, and nothing else about it is kept", () => {
    expect(CODE).toMatch(/for \(const user of listed\.data\) accounts\.push\(earlyAccountFrom\(user\)\);/);
    expect(count(CODE, /\buser\b/g)).toBe(2);
    expect(count(CODE, /\blisted\b/g)).toBe(4);
  });

  it("it never names the old tag's shape or the file that reads it: which plans end is the record's own word", () => {
    expect(CODE).not.toMatch(/hand-mark["'`]\s*\)|\/hand-mark\b/);
    expect(CODE).not.toMatch(/\bpublicMetadata\b|\bpublic_metadata\b|\bhandMark\b|\bsiteOwner\b|\baccountFromClerk\b/);
  });

  it.each([
    ["clears the old tag", "await clerk.users.updateUserMetadata(id, { publicMetadata: {} });", "calls updateUserMetadata("],
    ["updates an account", "await clerk.users.updateUser(id, {});", "calls updateUser("],
    ["deletes an account", "await clerk.users.deleteUser(id);", "calls deleteUser("],
    ["reads one account by id", "await clerk.users.getUser(id);", "calls users.getUser("],
    ["reaches past the accounts", "await clerk.sessions.getSessionList();", "reaches clerk.sessions"],
  ])("an invented script that %s is caught with a plain sentence", (_name, invented, expected) => {
    expect(clerkViolation(`const clerk = createClerkClient({ secretKey });\nawait clerk.users.getUserList({});\n${invented}`)).toContain(expected);
  });
});

describe("the early users' script says counts and days and nothing about a person (T-30-13)", () => {
  it("nothing it prints names an id, an email, a name, a key, a row or an error's own words", () => {
    expect(printViolation(CODE)).toBeNull();
  });

  it("everything printed is a refusal's fixed reason, one of the rules' fixed lines, or the instance's name", () => {
    const printed = consoleArguments(CODE).map((call) => call.args.replace(/\s+/g, " ").trim());
    expect(printed.length).toBeGreaterThan(8);
    for (const args of printed) {
      const fixed =
        args === "line" ||
        args === "options.reason" ||
        args === "use.reason" ||
        args === "listingStop" ||
        args === "pairing" ||
        args === "verdict.reason" ||
        args === "ownerStop" ||
        args === "`Clerk instance: ${use.instance}`" ||
        args === 'failureLine(error, process.argv.includes("--verbose"))' ||
        (/^"[^"$]*",?$/.test(args) && !args.includes("${"));
      expect(fixed, `printed: ${args}`).toBe(true);
    }
  });

  it("every printed line comes from the rules: the look, what was written, and the read-back", () => {
    expect(count(CODE, /for \(const line of earlyCheckLines\(summary\)\) console\.log\(line\);/g)).toBe(2);
    expect(count(CODE, /for \(const line of writtenLines\(done\)\) console\.log\(line\);/g)).toBe(1);
    expect(count(CODE, /console\.log\(line\)/g)).toBe(3);
  });

  it("a failure prints through failureLine alone, so an error's own words appear only with --verbose and only scrubbed", () => {
    expect(CODE).toMatch(/main\(\)\.catch\(\(error: unknown\) => \{\s*console\.error\(failureLine\(error, process\.argv\.includes\("--verbose"\)\)\);\s*process\.exitCode = 1;\s*\}\);/);
    expect(count(CODE, /\.catch\s*\(/g)).toBe(1);
    expect(CODE).not.toMatch(/\.message\b|\.stack\b/);
  });

  it.each([
    ["prints an account's id", "console.log(`marked ${account.id}`);", "names id"],
    ["prints the ids it marked", "console.log(markedKeys);", "names markedKeys"],
    ["prints the rows it ended", "console.log(ended);", "names ended"],
    ["prints the accounts it read", "console.log(accounts);", "names accounts"],
    ["prints who it would mark", "console.log(plan.toMark);", "names plan"],
    ["prints an email", "console.log(user.emailAddresses[0].emailAddress);", "names user"],
    ["prints the key", "console.log(`secret ${secretKey}`);", "names secretKey"],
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
    expect(statics.sort()).toEqual(["../lib/entitlements/early-users-plan", "../lib/entitlements/move-plan", "../lib/entitlements/tier-table", "node:fs", "node:path"]);
    const dynamics = [...CODE.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)].map((found) => found[1]);
    expect(dynamics).toEqual(["@clerk/nextjs/server", "drizzle-orm", "../lib/db/client", "../lib/db/schema"]);
  });

  it("the one thing it takes from the tier table is a type", () => {
    expect(CODE).toMatch(/import type \{ GrantSource \} from "\.\.\/lib\/entitlements\/tier-table";/);
  });

  it("every dynamic import comes after the options, the EARLY_ENV_FILE handling and the key guard", () => {
    const firstDynamic = CODE.search(/\bimport\s*\(/);
    const options = CODE.indexOf("readEarlyOptions(process.argv.slice(2))");
    const settings = CODE.lastIndexOf("EARLY_ENV_FILE");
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

  it("with EARLY_ENV_FILE set, the three settings are dropped from the shell before the file is loaded", () => {
    const start = CODE.indexOf("process.env.EARLY_ENV_FILE");
    const block = CODE.slice(start, CODE.indexOf("process.loadEnvFile("));
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "CLERK_SECRET_KEY"]) {
      expect(block, name).toContain(`delete process.env.${name};`);
    }
  });

  it("it reads four settings and no other, and has no file of its own to fall back on", () => {
    const names = [...CODE.matchAll(/process\.env\.(\w+)/g)].map((found) => found[1]);
    expect([...new Set(names)].sort()).toEqual(["CLERK_SECRET_KEY", "DATABASE_URL", "DATABASE_URL_UNPOOLED", "EARLY_ENV_FILE"]);
    expect(CODE).not.toMatch(/process\.env\s*\[/);
    expect(CODE).not.toMatch(/["'`]\.env/);
    expect(CODE).not.toMatch(/\?\?\s*["'`]/);
    expect(count(CODE, /process\.loadEnvFile\(/g)).toBe(1);
    expect(CODE).toMatch(/process\.loadEnvFile\(resolved\)/);
  });

  it("a comment can never satisfy or trip a rule: the whole header is stripped before anything is judged", () => {
    expect(SOURCE).toContain("MARKS THE EARLY USERS, AND ENDS THE PLANS THE OLD PRO TAG GAVE");
    expect(CODE).not.toContain("MARKS THE EARLY USERS");
    expect(SOURCE).toContain("It never sets a grant's tier or source, never deletes a row");
    expect(CODE).not.toContain("never deletes a row");
  });
});
