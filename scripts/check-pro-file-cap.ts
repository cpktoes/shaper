/**
 * CHECKS THE 25-AN-HOUR COUNT WHERE IT RUNS (Phase 26, D-08, D-16) — runs the count's own two statements against a
 * real database and proves they say what the app relies on: nothing made reads as 0, 24 made reads as 24 and the next
 * file is allowed, 25 made reads as 25 and the next file is refused with a wait of 1 to 60 minutes.
 *
 * The unit tests pin those statements as text (`lib/pro-files/cap.test.ts`); only a database can say whether the text
 * means what it should. This script is that proof, on the development database.
 *
 *   npx --no-install vercel env run -- npx --no-install tsx scripts/check-pro-file-cap.ts
 *
 * from the repository root. The Vercel command supplies the Development settings for the length of the run; the script
 * reads them from the process and reads no file of any kind.
 *
 * It runs only with those Development settings, and stops at once, before it connects to anything, everywhere else
 * (`lib/pro-files/cap-check-guard.ts`, which is tested). A database's address does not say which database it is, so the
 * proof is the one `scripts/move-hand-marks.ts` uses, the Clerk key that arrives beside the address. It stops when:
 *
 * - Vercel says the environment is anything but development (Production, or Preview, which reads production's data);
 * - the Clerk key in the process is the production instance's;
 * - there is no development Clerk key in the process at all. That is what stops a shell that holds only a database
 *   address, such as the founder's hand-written production file;
 * - any option is typed: it has none, and one typed by mistake is refused by name.
 *
 * What the guard cannot see: a process deliberately given the development Clerk key and the production database's
 * address. No command in this repository makes one.
 *
 * What it writes: 25 rows in `pro_file_events` under an account id it invents for the run (`check-pro-file-cap-` and
 * random letters, so it can never be a real shaper's), and it deletes every one of them before it ends, on a surprise
 * too, then reads back that none is left. No real account's count is read or changed.
 *
 * It prints one plain line per step and exits 1 on the first surprise. Only counts and minutes are ever printed: never
 * the database's address, and on a failure only the error's kind and code, never the driver's own message, which can
 * name the database's host.
 */
import { randomBytes } from "node:crypto";
import { capCheckRefusal } from "@/lib/pro-files/cap-check-guard";

const HOW_TO_RUN = "npx --no-install vercel env run -- npx --no-install tsx scripts/check-pro-file-cap.ts";

/** A surprise: the database said something the app does not expect. */
class Surprise extends Error {}

function expectThat(condition: boolean, line: string): void {
  if (!condition) throw new Surprise(line);
  console.log(`ok: ${line}`);
}

/** A failure in words that never quote the database driver (its message can name the database's host). */
function describeFailure(error: unknown): string {
  if (error instanceof Surprise) return error.message;
  const name = error instanceof Error ? error.name : typeof error;
  const rawCode = typeof error === "object" && error !== null && "code" in error ? (error as { code: unknown }).code : undefined;
  return rawCode === undefined || rawCode === null ? `a ${name}` : `a ${name}, code ${String(rawCode)}`;
}

async function main(): Promise<void> {
  const refusal = capCheckRefusal(
    { VERCEL_ENV: process.env.VERCEL_ENV, DATABASE_URL: process.env.DATABASE_URL, CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY },
    process.argv.slice(2),
    HOW_TO_RUN,
  );
  if (refusal !== null) {
    console.error(refusal);
    process.exitCode = 1;
    return;
  }

  // The database client reads its address the moment it loads, so it is loaded only after the guard above has passed.
  const { eq, sql } = await import("drizzle-orm");
  const { db } = await import("@/lib/db/client");
  const { proFileEvents } = await import("@/lib/db/schema");
  const { checkProFileCap } = await import("@/lib/pro-files/cap");
  const { proFileCapStore } = await import("@/lib/pro-files/cap-store");
  const { PRO_FILE_CAP_PER_HOUR } = await import("@/lib/pro-files/protocol");

  const userId = `check-pro-file-cap-${randomBytes(8).toString("hex")}`;
  const store = proFileCapStore(db);
  const quiet = () => undefined;
  const rowsLeft = async () => {
    const result = await db.select({ rows: sql<number>`count(*)::int` }).from(proFileEvents).where(eq(proFileEvents.clerkUserId, userId));
    return result[0]?.rows ?? 0;
  };

  let surprise: unknown = null;
  try {
    const empty = await store.read(userId);
    expectThat(empty.used === 0, `an account that has made nothing reads as 0 used (read ${empty.used})`);
    expectThat((await checkProFileCap({ store, userId, log: quiet })).allowed, "and its first file is allowed");

    for (let made = 1; made < PRO_FILE_CAP_PER_HOUR; made += 1) await store.record(userId, "long-sheet");
    const almost = await store.read(userId);
    expectThat(almost.used === PRO_FILE_CAP_PER_HOUR - 1, `after ${PRO_FILE_CAP_PER_HOUR - 1} files it reads as ${PRO_FILE_CAP_PER_HOUR - 1} used (read ${almost.used})`);
    expectThat((await checkProFileCap({ store, userId, log: quiet })).allowed, `and file ${PRO_FILE_CAP_PER_HOUR} is allowed`);

    await store.record(userId, "long-sheet");
    const full = await store.read(userId);
    expectThat(full.used === PRO_FILE_CAP_PER_HOUR, `after ${PRO_FILE_CAP_PER_HOUR} files it reads as ${PRO_FILE_CAP_PER_HOUR} used (read ${full.used})`);
    expectThat(
      typeof full.waitMinutes === "number" && Number.isInteger(full.waitMinutes) && full.waitMinutes >= 1 && full.waitMinutes <= 60,
      `and the database works out a wait of 1 to 60 whole minutes (read ${String(full.waitMinutes)})`,
    );
    const refused = await checkProFileCap({ store, userId, log: quiet });
    expectThat(
      !refused.allowed && refused.minutes >= 1 && refused.minutes <= 60,
      `and file ${PRO_FILE_CAP_PER_HOUR + 1} is refused, told to wait ${refused.allowed ? "nothing" : `${refused.minutes} minutes`}`,
    );
    expectThat((await rowsLeft()) === PRO_FILE_CAP_PER_HOUR, `the table holds exactly ${PRO_FILE_CAP_PER_HOUR} rows for the invented account`);
  } catch (error) {
    surprise = error;
  }

  // Always: every row of the invented account goes, and the table is read back to prove it.
  await db.delete(proFileEvents).where(eq(proFileEvents.clerkUserId, userId));
  const left = await rowsLeft();

  if (surprise !== null) {
    console.error(`SURPRISE: ${describeFailure(surprise)}`);
    process.exitCode = 1;
  }
  if (left !== 0) {
    console.error(`SURPRISE: ${left} of this check's rows are still in the table.`);
    process.exitCode = 1;
    return;
  }
  console.log("ok: every row this check wrote was removed (0 left)");
}

main().catch((error: unknown) => {
  console.error(`Could not finish the check: ${describeFailure(error)}. Its rows may still be in pro_file_events under an id starting check-pro-file-cap-.`);
  process.exitCode = 1;
});
