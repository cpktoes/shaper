import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The source contract of the saved-board limit's proof, `scripts/check-board-limits.ts` (Phase 28, D-18).
 *
 * The script needs a real database, so no unit test can run it. What is held here is its own text, with comments
 * stripped: that it asks the guard before anything that connects is loaded, that the statements it proves are the app's
 * own, that everything it deletes is the invented account's, that the clean-up sits in a `finally`, and that nothing it
 * prints is a driver's message. The last two are small detectors, also tried on invented offenders so that they can
 * fail.
 */

const SCRIPT = "scripts/check-board-limits.ts";
const SOURCE = readFileSync(fileURLToPath(new URL(`../../${SCRIPT}`, import.meta.url)), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const CODE = stripComments(SOURCE);

/** The text between an opening bracket at `open` and the one that closes it. */
function inside(code: string, open: number, pair: "()" | "{}"): string {
  let depth = 1;
  let at = open + 1;
  while (at < code.length && depth > 0) {
    if (code[at] === pair[0]) depth += 1;
    else if (code[at] === pair[1]) depth -= 1;
    at += 1;
  }
  return code.slice(open + 1, at - 1);
}

/** What every `console.` call is handed. */
function consoleArguments(code: string): string[] {
  return [...code.matchAll(/\bconsole\s*\.\s*\w+\s*\(/g)].map((found) => inside(code, found.index + found[0].length - 1, "()"));
}

/** A plain sentence when something printed could quote the database driver or a setting, or null. */
function printViolation(code: string): string | null {
  const reached = code.match(/\.\s*(message|stack|cause)\b/);
  if (reached) return `${SCRIPT} reads .${reached[1]}: a driver's own words can name the database's host`;
  for (const args of consoleArguments(code)) {
    // A failure may be handed to the one function that answers its kind and code, and nowhere else.
    const rest = args.replace(/\bdescribeCheckFailure\s*\(\s*\w+\s*\)/g, "");
    const leaked = rest.match(/\b(error|err|reason|isolation|settings|env|DATABASE_URL|CLERK_SECRET_KEY)\b/);
    if (leaked) return `${SCRIPT} hands console \`${leaked[1]}\` as it is`;
  }
  return null;
}

/** A plain sentence when a delete could reach a row the check did not invent, or null. */
function deleteViolation(code: string): string | null {
  if (/\bdelete\s+from\b|\btruncate\b|\bdrop\s+table\b/i.test(code)) return `${SCRIPT} removes rows with SQL of its own writing`;
  const deletes = [...code.matchAll(/\.\s*delete\s*\(/g)];
  if (deletes.length === 0) return `${SCRIPT} holds no delete: it leaves its rows behind`;
  for (const found of deletes) {
    const statement = code.slice(found.index, code.indexOf(";", found.index));
    if (!/^\.\s*delete\s*\(\s*models\s*\)\s*\.where\(\s*eq\(\s*models\.clerkUserId\s*,\s*owner\s*\)\s*\)\s*$/.test(statement)) {
      return `${SCRIPT} holds a delete that does not name the invented owner and nothing wider: ${statement.trim()}`;
    }
  }
  return null;
}

describe("the guard speaks before anything connects", () => {
  it("is asked first, returns on a refusal, and only then is the database client loaded", () => {
    const guard = CODE.indexOf("capCheckRefusal(");
    const client = CODE.indexOf('import("@/lib/db/client")');
    expect(guard).toBeGreaterThan(-1);
    expect(client).toBeGreaterThan(guard);
    expect(CODE.slice(guard, client)).toMatch(/refusal !== null[\s\S]*return;/);
  });

  it("loads the client that one way, opens no connection of its own and reads no settings file", () => {
    expect(CODE.match(/lib\/db\/client/g)).toHaveLength(1);
    expect(CODE).not.toMatch(/@neondatabase|\bneon\s*\(|\bdrizzle\s*\(/);
    expect(CODE).not.toMatch(/loadEnvFile|dotenv|readFileSync|_ENV_FILE/);
  });
});

describe("what is proven is what ships", () => {
  const imported = CODE.match(/import\s*\{([^}]*)\}\s*from\s*"@\/lib\/db\/board-writes"/);

  it("imports the statements under proof from lib/db/board-writes.ts, once, and sends each", () => {
    expect(CODE.match(/from "@\/lib\/db\/board-writes"/g)).toHaveLength(1);
    const names = (imported?.[1] ?? "").split(",").map((name) => name.trim());
    for (const name of ["ownerLock", "guardedBoardInsert", "guardedCopyBump", "guardedGoPrivate", "boardCounts"]) {
      expect(names, name).toContain(name);
      expect(CODE, name).toMatch(new RegExp(`\\b${name}\\(db\\b`));
      expect(CODE, name).not.toMatch(new RegExp(`(function|const|let)\\s+${name}\\b`));
    }
  });

  it("holds no copy of them: no lock, no insert written by hand and no update", () => {
    expect(CODE).not.toMatch(/pg_advisory|\binsert\s+into\b|\bupdate\s+\S+\s+set\b|\.\s*update\s*\(/i);
  });

  it("sends a save as the app does: the lock and the guarded insert in one batch", () => {
    expect(CODE).toMatch(/db\.batch\(\[\s*ownerLock\(db, owner\),\s*guardedBoardInsert\(db,/);
    expect(CODE).toMatch(/db\.batch\(\[\s*ownerLock\(db, owner\),\s*guardedGoPrivate\(db,/);
  });
});

describe("it writes and removes only its own rows", () => {
  it("invents the owner once, and every row it sets up names it", () => {
    expect(CODE.match(/\bowner\s*=(?!=)/g)).toHaveLength(1);
    expect(CODE).toMatch(/const owner = inventedOwner\(randomBytes\(8\)/);
    const inserts = [...CODE.matchAll(/\.\s*insert\s*\(\s*models\s*\)\s*\.values\(/g)];
    expect(inserts.length).toBeGreaterThan(0);
    for (const found of inserts) {
      expect(inside(CODE, found.index + found[0].length - 1, "()")).toMatch(/clerkUserId: owner\b/);
    }
    // The rows the guarded insert writes take the same owner.
    expect(CODE).toMatch(/const newBoard = [\s\S]{0,120}NewBoard => \(\{\s*id: randomUUID\(\),\s*owner,/);
  });

  it("every delete names the invented owner", () => {
    expect(deleteViolation(CODE)).toBeNull();
  });

  it("the detector can fail", () => {
    expect(deleteViolation("await db.delete(models);")).toMatch(/does not name the invented owner/);
    expect(deleteViolation("await db.delete(models).where(eq(models.name, TEST_NAME));")).toMatch(/does not name/);
    expect(deleteViolation("await db.delete(models).where(or(eq(models.clerkUserId, owner), sql`true`));")).toMatch(/does not name/);
    expect(deleteViolation("await db.execute(sql`delete from models`);")).toMatch(/SQL of its own/);
    expect(deleteViolation("const nothing = 1;")).toMatch(/holds no delete/);
  });
});

describe("the clean-up runs on a surprise too", () => {
  const at = CODE.indexOf("finally {");
  const block = at === -1 ? "" : inside(CODE, at + "finally ".length, "{}");

  it("sits in a finally, removes the rows and reads back that none is left", () => {
    expect(at).toBeGreaterThan(-1);
    expect(block).toMatch(/await removeRows\(\);/);
    expect(block).toMatch(/await rowsLeft\(\)/);
    expect(block).toMatch(/left === 0/);
    expect(CODE).toMatch(/const removeRows = \(\) => db\.delete\(models\)\.where\(eq\(models\.clerkUserId, owner\)\);/);
    expect(CODE).toMatch(/const rowsLeft = async \(\) => \{[\s\S]{0,200}?\.where\(eq\(models\.clerkUserId, owner\)\)/);
  });

  it("nothing leaves the process early, and nothing sent together is still on its way when it runs", () => {
    expect(CODE).not.toMatch(/process\.exit\s*\(/);
    expect(CODE).toMatch(/Promise\.allSettled\(/);
    expect(CODE).not.toMatch(/Promise\.(all|race|any)\(/);
  });
});

describe("it prints counts, the level and an error's kind and code, never a driver's words", () => {
  it("reads no error's message and hands console no failure as it is", () => {
    expect(consoleArguments(CODE).length).toBeGreaterThan(0);
    expect(printViolation(CODE)).toBeNull();
  });

  it("the detector can fail", () => {
    expect(printViolation("console.error(error.message);")).toMatch(/reads \.message/);
    expect(printViolation("console.error(`Failed: ${error}`);")).toMatch(/hands console `error`/);
    expect(printViolation("console.log(process.env.DATABASE_URL);")).toMatch(/hands console/);
    expect(printViolation("console.error(`Failed: ${describeCheckFailure(error)}`);")).toBeNull();
  });

  it("ends by saying every board-limit check passed, only when nothing was a surprise", () => {
    expect(CODE).toMatch(/if \(!failed\) console\.log\("ok: every board-limit check passed"\);/);
  });
});
