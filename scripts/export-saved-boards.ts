/**
 * SAVES EVERY BOARD ANYONE HAS SAVED ON THE SITE INTO ONE FILE ON THIS MAC (quick 261130-iq0).
 *
 * Each board in the file has who owns it (their account id), its name, whether it is locked, when it was first
 * saved and last changed, its length, width, centre thickness and litres when it opens, and its whole design
 * exactly as stored. It only reads the database — one select, nothing is changed.
 *
 * The terminal shows exactly two lines and nothing else — how many boards were saved (and how many of them open),
 * then where the file went — never a board name, an owner, a design or the connection string. If something goes
 * wrong it prints one sentence with the kind of error only; add `--verbose` to the command to see the database's
 * own message too.
 *
 * Where the file goes: board-exports/saved-boards-YYYY-MM-DD-HHMM.json in the project folder, named with this
 * Mac's date and time. Git ignores that folder, and the file is readable only by you. Keep it private: it holds
 * every owner's account id. `--out <file>` puts it somewhere else instead.
 *
 * Import my designs (Your data) accepts the file (fast 223): it adds every board that opens to the account you
 * are signed in to, as your own copies. The owners' boards are never touched, and a board already on your account
 * is left as it is.
 *
 * One thing worth knowing: a board saved before Phase 12 with no Tip Style of its own is opened here with the
 * out-of-the-box Tip Style (its owner's own is not looked up), exactly as scripts/check-saved-boards.ts reads it.
 * The design in the file is exactly as stored either way.
 *
 * Commands (nothing in package.json; `--no-install` means npx can only ever run the tsx already in
 * node_modules, never download one):
 *
 *   development, from the main checkout (reads .env.local — the Neon development branch):
 *     npx --no-install tsx scripts/export-saved-boards.ts
 *   development, from a worktree (names the main checkout's env file):
 *     CHECK_ENV_FILE=/Users/kontoes/Code/shaper/.env.local npx --no-install tsx scripts/export-saved-boards.ts --out <file>
 *   production — the founder only. The production env is pulled to a temporary file, and the `; rm -f` ending
 *   deletes it whether or not the export succeeds:
 *     npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/export-saved-boards.ts; rm -f .env.production.pull
 *
 * Which env file is read is controlled by `CHECK_ENV_FILE` (default `.env.local`, resolved from the current
 * directory), exactly as scripts/check-saved-boards.ts: when the file exists, any DATABASE_URL /
 * DATABASE_URL_UNPOOLED already in the shell is dropped first, because `process.loadEnvFile` never overwrites a
 * variable that already exists. The database client reads DATABASE_URL the moment it loads, so it is imported
 * only after the env file is loaded.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/** One of this script's own sentences — none of them can hold a secret, so it is printed in full. */
class UsageError extends Error {}

async function main(): Promise<void> {
  // The arguments first, before the env file loads, so a mistyped command is caught before anything reaches the database.
  const outIndex = process.argv.indexOf("--out");
  const outArg = outIndex === -1 ? undefined : process.argv[outIndex + 1];
  if (outIndex !== -1 && (outArg === undefined || outArg.startsWith("--"))) {
    throw new UsageError("--out needs a file path after it");
  }

  const envFile = path.resolve(process.cwd(), process.env.CHECK_ENV_FILE ?? ".env.local");
  if (existsSync(envFile)) {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    process.loadEnvFile(envFile);
  } else if (process.env.CHECK_ENV_FILE) {
    throw new UsageError(`CHECK_ENV_FILE names ${process.env.CHECK_ENV_FILE}, which does not exist`);
  }
  if (!process.env.DATABASE_URL) {
    throw new UsageError(
      "no DATABASE_URL — run this from the project folder that holds .env.local, or set CHECK_ENV_FILE",
    );
  }

  // Relative imports on purpose: the script always uses the lib/ files that sit next to it. The database
  // client is imported only now, after the env file is loaded.
  const { asc } = await import("drizzle-orm");
  const { db } = await import("../lib/db/client");
  const { models } = await import("../lib/db/schema");
  const { BOARD_EXPORT_DIR, boardExportFile, defaultExportFileName } = await import("../lib/models/board-export");

  // Read-only: one select of the seven columns, ordered so two exports list boards the same way.
  const rows = await db
    .select({
      id: models.id,
      clerkUserId: models.clerkUserId,
      name: models.name,
      snapshot: models.snapshot,
      createdAt: models.createdAt,
      updatedAt: models.updatedAt,
      locked: models.locked,
    })
    .from(models)
    .orderBy(asc(models.createdAt), asc(models.id));

  // The select and the JSON are both done before anything is written, so a failure never leaves a half file.
  const now = new Date();
  const file = boardExportFile(rows, now);
  const json = `${JSON.stringify(file, null, 2)}\n`;
  const outFile = path.resolve(
    process.cwd(),
    outArg ?? path.join(BOARD_EXPORT_DIR, defaultExportFileName(now)),
  );
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, json, { mode: 0o600 });

  console.log(`saved boards exported: ${file.boardCount}; open: ${file.openCount} of ${file.boardCount}`);
  console.log(`file: ${outFile}`);
}

/**
 * A failure in words that never quote the database driver: its own message can name the database
 * host (`getaddrinfo ENOTFOUND ep-…neon.tech`), so by default only the error's kind (`name`) and
 * its `code`, when it has one, are printed. `--verbose` appends the driver's message for debugging.
 */
function describeFailure(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const rawCode =
    typeof error === "object" && error !== null && "code" in error ? (error as { code: unknown }).code : undefined;
  const kind = rawCode === undefined || rawCode === null ? name : `${name}, code ${String(rawCode)}`;
  if (process.argv.includes("--verbose")) {
    return `(${kind}): ${error instanceof Error ? error.message : String(error)}`;
  }
  return `(${kind}). Run again with --verbose to see the database driver's own message.`;
}

main().catch((error: unknown) => {
  console.error(
    error instanceof UsageError ? error.message : `Could not export the saved boards ${describeFailure(error)}`,
  );
  process.exitCode = 1;
});
