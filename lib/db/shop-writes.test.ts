import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the Community Board Shop's writes (Phase 21, 21-03; D-06, D-07, D-22, D-27; T-21-01, T-21-08,
 * T-21-11) — the sibling of `ownership.test.ts` and `shop-queries.test.ts`.
 *
 * Why `app/actions/shop.ts` and `lib/db/shop-writes.ts` are NOT in `ownership.test.ts`'s walked list (21-RESEARCH.md
 * Pattern 2): that test proves each statement is scoped to the caller's own rows, and these cannot be — a rating lands
 * on someone else's board by its id, a report reads someone else's board, and the founder's hide updates a board he does
 * not own. So this file pins the rules that stand in for it, from the source: `await auth()` comes first in every action;
 * no action takes an owner, a plan or a role from the browser; the action holds no `db.` call of its own; no select hands
 * back the owner's id; the rating is one upsert on the table's own composite key.
 *
 * A shaper taking back their own rating (quick 261213-34o) is the Shop's one delete, and it is pinned here in the walk's own
 * form: `eq(modelRatings.clerkUserId, userId)`, beside the board's id — so a removal can only ever reach the reader's own row.
 *
 * The founder's Unhide (quick 261213-363, the founder's ruling of 2026-12-13) is pinned here beside the hide: the action
 * `unhideModel` checks the founder's claim and the id before it writes, and the write `unhideModelById` empties the hidden
 * mark alone — never the board's public setting, its copies' names, its copy count or its ratings.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

/** Every `export async function NAME(params) {` with its brace-matched body (`ownership.test.ts`'s helper). */
function exportedAsyncFunctions(source: string): { name: string; params: string; body: string }[] {
  const results: { name: string; params: string; body: string }[] = [];
  const re = /export\s+async\s+function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)[^{]*\{/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const [, name, params] = match;
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let i = bodyStart;
    for (; i < source.length && depth > 0; i++) {
      if (source[i] === "{") depth++;
      else if (source[i] === "}") depth--;
    }
    results.push({ name, params, body: source.slice(bodyStart, i - 1) });
  }
  return results;
}

/** Every exported function signature, async or not. */
function exportedFunctionSignatures(source: string): { name: string; params: string }[] {
  const results: { name: string; params: string }[] = [];
  const re = /export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) results.push({ name: match[1], params: match[2] });
  return results;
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

/** The brace-matched body of `export async function NAME(...)` in `text`. */
function bodyOf(text: string, name: string): string {
  const found = exportedAsyncFunctions(text).find((fn) => fn.name === name);
  if (!found) throw new Error(`no exported async function ${name}`);
  return found.body;
}

const rawActionSource = readFileSync(join(REPO_ROOT, "app/actions/shop.ts"), "utf8");
const actionSource = stripComments(rawActionSource);
const rawWritesSource = readFileSync(join(REPO_ROOT, "lib/db/shop-writes.ts"), "utf8");
const writesSource = stripComments(rawWritesSource);

describe("the Shop's actions (app/actions/shop.ts)", () => {
  const actions = exportedAsyncFunctions(actionSource);

  it("is a Server Function file with the Shop's actions in it", () => {
    expect(actionSource.trimStart().startsWith('"use server"')).toBe(true);
    expect(actions.map((fn) => fn.name)).toContain("rateModel");
    expect(actions.map((fn) => fn.name)).toContain("removeRating");
  });

  it("every exported action awaits auth() as its first awaited statement, before any write or read", () => {
    for (const fn of actions) {
      const firstAwait = fn.body.search(/\bawait\b/);
      expect(firstAwait, `${fn.name} awaits nothing`).toBeGreaterThanOrEqual(0);
      expect(fn.body.slice(firstAwait), `${fn.name}'s first await is not auth()`).toMatch(/^await\s+auth\(\)/);
    }
  });

  it("no exported signature takes an owner, a plan or a role from the browser", () => {
    const signatures = exportedFunctionSignatures(actionSource);
    expect(signatures.length).toBeGreaterThan(0);
    const offenders = signatures.filter((fn) => /owner|userId|clerkUserId|plan|role|premium|founder/i.test(fn.params));
    expect(offenders, JSON.stringify(offenders)).toEqual([]);
  });

  it("holds no db. call of its own — every statement lives in lib/db/shop-writes.ts", () => {
    expect(actionSource).not.toMatch(/\bdb\s*\./);
    expect(actionSource).not.toMatch(/from\s+["']@\/lib\/db\/client["']/);
    expect(actionSource).toMatch(/from\s+["']@\/lib\/db\/shop-writes["']/);
  });

  it("checks the arguments with zod before the database: a uuid, and a whole number of stars from 1 to 5", () => {
    expect(actionSource).toMatch(/z\.uuid\(\)/);
    expect(actionSource).toMatch(/z\.number\(\)\.int\(\)\.min\(1\)\.max\(5\)/);
    const rate = bodyOf(actionSource, "rateModel");
    expect(rate.indexOf("safeParse")).toBeGreaterThan(-1);
    expect(rate.indexOf("safeParse")).toBeLessThan(rate.indexOf("shopWriteTargetOf"));
  });

  it("a report is limited per account once the board is known to be in the Shop and before anything is sent, writes nothing, and never names the reporter", () => {
    expect(actions.map((fn) => fn.name)).toContain("reportModel");
    const report = bodyOf(actionSource, "reportModel");
    // The board is resolved first so a "not public" answer never burns a slot (review WR-04); the slot is taken before
    // the logo read, the delivery and the send, so nothing leaves the server without one.
    const slot = report.indexOf("takeShopReportSlotForRequest(userId)");
    expect(slot).toBeGreaterThan(-1);
    expect(report.indexOf("reportTargetOf")).toBeGreaterThan(-1);
    expect(slot).toBeGreaterThan(report.indexOf("reportTargetOf"));
    expect(slot).toBeLessThan(report.indexOf("readShopLogo"));
    expect(slot).toBeLessThan(report.indexOf("sendWithResend("));
    expect(report).toMatch(/kind === "none"\)\s*return\s*\{\s*ok:\s*true,\s*delivered:\s*false\s*\}/);
    expect(report).toMatch(/sendWithResend\(/);
    expect(report).not.toMatch(/upsertRating|hideModelById|deleteRating/);
    // The email builder is handed the board's facts and the time — no user id, no email, no reply-to.
    const call = report.slice(report.indexOf("buildReportNotice("), report.indexOf("sendWithResend("));
    expect(call).not.toMatch(/userId|sessionClaims|email|reply/i);
    expect(rawActionSource).not.toMatch(/RESEND_API_KEY/);
  });

  it("refuses the reader's own board, and reads the Shop again after a rating", () => {
    const rate = bodyOf(actionSource, "rateModel");
    expect(rate).toMatch(/target\.own\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"own-board"\s*\}/);
    expect(actionSource).toContain('revalidatePath("/")');
    expect(actionSource).toContain('revalidatePath("/shop")');
  });

  it("a removal checks the id, finds the board in the Shop, refuses the reader's own, then deletes (quick 261213-34o)", () => {
    const remove = bodyOf(actionSource, "removeRating");
    const parse = remove.indexOf("safeParse");
    const target = remove.indexOf("shopWriteTargetOf");
    const own = remove.search(/target\.own\)\s*return/);
    const del = remove.indexOf("deleteRating(");
    const summary = remove.indexOf("ratingSummaryOf(");
    expect(parse).toBeGreaterThan(-1);
    expect(parse).toBeLessThan(target);
    expect(target).toBeLessThan(own);
    expect(own).toBeLessThan(del);
    expect(del).toBeLessThan(summary);
    expect(remove).toMatch(/target\.own\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"own-board"\s*\}/);
    // The reader's id is the session's: the delete is handed `userId` from auth(), never an argument.
    expect(remove).toMatch(/deleteRating\(\s*\{\s*modelId:\s*target\.id\s*,\s*userId\s*\}\s*\)/);
    expect(remove).toMatch(/refreshTheShop\(\)/);
  });
});

describe("the Shop's writes (lib/db/shop-writes.ts)", () => {
  it("says in its header why it is outside ownership.test.ts's walk", () => {
    expect(rawWritesSource).toMatch(/outside `lib\/db\/ownership\.test\.ts`'s walk/);
  });

  it("every select names its columns, and none hands back the owner's id", () => {
    const shapes = selectShapes(writesSource);
    expect(shapes.length).toBeGreaterThan(0);
    for (const shape of shapes) expect(shape, shape).not.toMatch(/clerkUserId\s*:/);
    expect(writesSource).not.toMatch(/\.select\(\s*\)/);
  });

  it("compares the owner only inside SQL, as one boolean", () => {
    expect(bodyOf(writesSource, "shopWriteTargetOf")).toMatch(/own:\s*sql<boolean>`\(\$\{models\.clerkUserId\}\s*=\s*\$\{viewerId\}\)`/);
  });

  it("a rating is one upsert on the table's composite key, so an account holds one rating per board", () => {
    const upsert = bodyOf(writesSource, "upsertRating");
    expect(upsert).toMatch(/\.insert\(\s*modelRatings\s*\)/);
    expect(upsert).toMatch(/target:\s*\[\s*modelRatings\.modelId\s*,\s*modelRatings\.clerkUserId\s*\]/);
    expect(upsert).toMatch(/set:\s*\{\s*stars\s*,\s*updatedAt:\s*new Date\(\)\s*\}/);
  });

  it("the hide is one batch of two updates: hidden_at alone, then the copies' started_from_name alone (D-27)", () => {
    const hide = bodyOf(writesSource, "hideModelById");
    expect(hide).toMatch(/db\.batch\(\s*\[/);
    const sets = [...hide.matchAll(/\.set\(\s*\{([^}]*)\}\s*\)/g)].map((m) => m[1].trim());
    expect(sets).toEqual(["hiddenAt: new Date()", "startedFromName: null"]);
    expect(hide).toMatch(/\.set\(\{ hiddenAt: new Date\(\) \}\)\.where\(and\(eq\(models\.id, id\), isNull\(models\.hiddenAt\)\)\)/);
    expect(hide).toMatch(/\.set\(\{ startedFromName: null \}\)\.where\(eq\(models\.startedFromId, id\)\)/);
    expect(hide.match(/db\.update\(/g)).toHaveLength(2);
  });

  it("the one delete is the reader's own rating, scoped by both columns of its key (quick 261213-34o)", () => {
    expect(writesSource.match(/\.delete\(/g) ?? []).toHaveLength(1);
    expect(writesSource.match(/\bdb\s*\.\s*delete\(\s*modelRatings\s*\)/g) ?? []).toHaveLength(1);
    const remove = bodyOf(writesSource, "deleteRating");
    expect(remove).toMatch(
      /\.delete\(\s*modelRatings\s*\)\s*\.where\(\s*and\(\s*eq\(\s*modelRatings\.modelId\s*,\s*modelId\s*\)\s*,\s*eq\(\s*modelRatings\.clerkUserId\s*,\s*userId\s*\)\s*\)\s*\)/,
    );
    // The walk's own owner form (ownership.test.ts).
    expect(remove).toMatch(/eq\(\s*modelRatings\.clerkUserId\s*,\s*userId\s*\)/);
    // A board the reader never rated is a quiet ok: nothing counted, nothing thrown.
    expect(remove).not.toMatch(/returning|rowCount|throw/);
    expect(bodyOf(writesSource, "hideModelById")).not.toMatch(/delete/);
  });

  it("the action writes the hide only after the founder's claim", () => {
    const hide = bodyOf(actionSource, "hideModel");
    expect(hide.indexOf("isFounderClaims(sessionClaims)")).toBeGreaterThan(-1);
    expect(hide.indexOf("isFounderClaims(sessionClaims)")).toBeLessThan(hide.indexOf("hideModelById("));
    expect(hide).toMatch(/!isFounderClaims\(sessionClaims\)\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"not-founder"\s*\}/);
  });

  it("the Unhide is one update of the hidden mark alone, on a hidden board, and nothing else (quick 261213-363)", () => {
    const unhide = bodyOf(writesSource, "unhideModelById");
    expect(unhide.match(/db\.update\(/g)).toHaveLength(1);
    expect(unhide).not.toMatch(/db\.(batch|insert|delete|select)\s*\(/);
    const sets = [...unhide.matchAll(/\.set\(\s*\{([^}]*)\}\s*\)/g)].map((m) => m[1].trim());
    expect(sets).toEqual(["hiddenAt: null"]);
    expect(unhide).toMatch(/\.where\(and\(eq\(models\.id, id\), isNotNull\(models\.hiddenAt\)\)\)/);
    // The board's public setting, its copies' blanked names (D-27, one-way), its copy count and its ratings stay as they are.
    expect(unhide).not.toMatch(/startedFromName|copyCount|isPublic|modelRatings/);
  });

  it("the action writes the Unhide only after the founder's claim and the id's check (quick 261213-363)", () => {
    const actions = exportedAsyncFunctions(actionSource).map((fn) => fn.name);
    expect(actions).toContain("unhideModel");
    const unhide = bodyOf(actionSource, "unhideModel");
    const founder = unhide.indexOf("isFounderClaims(sessionClaims)");
    const parse = unhide.indexOf("safeParse");
    const write = unhide.indexOf("unhideModelById(");
    expect(founder).toBeGreaterThan(-1);
    expect(parse).toBeGreaterThan(founder);
    expect(write).toBeGreaterThan(parse);
    expect(unhide).toMatch(/!isFounderClaims\(sessionClaims\)\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"not-founder"\s*\}/);
    expect(unhide).toMatch(/unhideModelById\(id\.data\)/);
    expect(unhide).toMatch(/refreshTheShop\(\)/);
  });

  it("a rating lands only on a public, unhidden board", () => {
    expect(writesSource).toMatch(/eq\(\s*models\.isPublic\s*,\s*true\s*\)/);
    expect(writesSource).toMatch(/isNull\(\s*models\.hiddenAt\s*\)/);
    expect(bodyOf(writesSource, "shopWriteTargetOf")).toContain("inTheShop()");
  });
});
