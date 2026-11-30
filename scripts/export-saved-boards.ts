/**
 * SAVES EVERY BOARD ANYONE HAS SAVED ON THE SITE INTO ONE FILE ON THIS MAC (quick 261130-iq0).
 *
 * Each board in the file has who owns it (their account id), its name, whether it is locked, when it was first
 * saved and last changed, its length, width, centre thickness and litres when it opens, and its whole design
 * exactly as stored. It only reads the database — one select, nothing is changed.
 *
 * The terminal shows exactly two lines and nothing else — how many boards were saved (and how many open), then
 * where the file went — never a board name, an owner, a design or the connection string.
 *
 * Commands (nothing in package.json; `--no-install` means npx can only ever run the tsx already in
 * node_modules, never download one):
 *
 *   development, from a worktree (names the main checkout's env file):
 *     CHECK_ENV_FILE=/Users/kontoes/Code/shaper/.env.local npx --no-install tsx scripts/export-saved-boards.ts --out <file>
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

async function main(): Promise<void> {
  const outIndex = process.argv.indexOf("--out");
  const outArg = outIndex === -1 ? undefined : process.argv[outIndex + 1];
  if (outArg === undefined || outArg.startsWith("--")) {
    throw new Error("--out needs a file path after it");
  }
  const outFile = path.resolve(process.cwd(), outArg);

  const envFile = path.resolve(process.cwd(), process.env.CHECK_ENV_FILE ?? ".env.local");
  if (existsSync(envFile)) {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    process.loadEnvFile(envFile);
  } else if (process.env.CHECK_ENV_FILE) {
    throw new Error(`CHECK_ENV_FILE names ${process.env.CHECK_ENV_FILE}, which does not exist`);
  }
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "no DATABASE_URL — run this from the project folder that holds .env.local, or set CHECK_ENV_FILE",
    );
  }

  // Relative imports on purpose, and the database client only now, after the env file is loaded.
  const { asc } = await import("drizzle-orm");
  const { db } = await import("../lib/db/client");
  const { models } = await import("../lib/db/schema");
  const { boardExportFile } = await import("../lib/models/board-export");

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

  const file = boardExportFile(rows, new Date());
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });

  console.log(`saved boards exported: ${file.boardCount}; open: ${file.openCount} of ${file.boardCount}`);
  console.log(`file: ${outFile}`);
}

main().catch((error: unknown) => {
  console.error(`Could not export the saved boards (${error instanceof Error ? error.name : typeof error}).`);
  process.exitCode = 1;
});
