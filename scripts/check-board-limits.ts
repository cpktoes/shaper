/**
 * PROVES THE SAVED-BOARD LIMIT WHERE IT RUNS (Phase 28, D-18) — asks a real database whether two saves at once can get
 * past a plan's number, and whether two Make Private changes at once can get past its private number.
 *
 * The unit tests pin those statements as text (`lib/db/board-writes.test.ts`); only a database can say whether two
 * batches for the same account really wait for each other. This script is that proof, on the development database. Every
 * statement under proof is the app's own, from `lib/db/board-writes.ts`, sent in the same batches the app sends.
 *
 *   npx --no-install vercel env run -- npx --no-install tsx scripts/check-board-limits.ts
 *
 * from the repository root. The Vercel command supplies the Development settings for the length of the run; the script
 * reads them from the process and reads no file of any kind.
 *
 * It runs only with those Development settings, and stops at once, before it connects to anything, everywhere else
 * (`lib/pro-files/cap-check-guard.ts`, which is tested): when Vercel says the environment is anything but development,
 * when the Clerk key in the process is the production instance's, when there is no development Clerk key in the process
 * at all, and when any option is typed (it has none). What the guard cannot see: a process deliberately given the
 * development Clerk key and the production database's address. No command in this repository makes one.
 *
 * What it checks, in order:
 *
 * 1. the isolation level a batch runs at (read committed is what the lock relies on);
 * 2. that the lock's hash function, `hashtextextended`, exists;
 * 3. one save at a time, with a limit of 3: three land, the fourth does not;
 * 4. eight saves sent together, with a limit of 3, five rounds in a row: exactly 3 boards each time;
 * 5. a note, never a failure: the same eight saves with no lock, which says whether they overlapped at all;
 * 6. eight Make Private changes sent together, with a private limit of 5, five rounds in a row: exactly 5 private;
 * 7. a copy that is refused leaves its original's copy count alone, and a copy that lands raises it by one.
 *
 * What it writes: rows in `models` under an account id it invents for the run (`check-board-limits-` and random letters,
 * so it can never be a real shaper's), each a real preset's board named as a test row. It deletes every one of them
 * before it ends, on a surprise too, then reads back that none is left. No real account's board is read or changed.
 * The boards are private, or hidden from the Shop, except the one original of step 7: that one stands in the
 * development Shop for the moment the step takes.
 *
 * It prints one plain line per step and exits 1 on the first surprise. Only counts, the isolation level and an error's
 * kind and code are ever printed: never the database's address and never the driver's own message.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import {
  CHECK_OWNER_PREFIX,
  CHECK_ROUNDS,
  CHECK_TOGETHER,
  CheckSurprise,
  describeCheckFailure,
  inventedOwner,
  raceVerdict,
} from "@/lib/db/board-limit-check";
import {
  boardCounts,
  guardedBoardInsert,
  guardedCopyBump,
  guardedGoPrivate,
  ownerLock,
  wroteARow,
  type NewBoard,
} from "@/lib/db/board-writes";
import { models } from "@/lib/db/schema";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { buildSnapshot, parseSnapshot } from "@/lib/models/design-snapshot";
import { capCheckRefusal } from "@/lib/pro-files/cap-check-guard";

const HOW_TO_RUN = "npx --no-install vercel env run -- npx --no-install tsx scripts/check-board-limits.ts";

/** The name every row carries, so a person reading the table knows what it is. */
const TEST_NAME = "TEST ROW check-board-limits";

/** The saved limit the save races are run against. */
const RACE_SAVED_CAP = 3;

/** The private limit the Make Private race is run against. */
const RACE_PRIVATE_CAP = 5;

/** A limit no run reaches, for the number a step is not testing. */
const OUT_OF_THE_WAY = 100;

/** A real preset's board, stored the way a save stores one: checked by the app's own reader and wrapped. */
function testBoardSnapshot() {
  const fields = parseSnapshot(
    buildSnapshot({
      ...presetDesignFields(BOARD_PRESETS[0]),
      volume: DEFAULT_VOLUME_SPEC,
      finsImportTemplate: true,
      railsImportFoilThickness: true,
      boardName: TEST_NAME,
      finSystem: "fcs2",
    }),
  );
  return buildSnapshot({ ...fields, boardName: TEST_NAME });
}

function expectThat(condition: boolean, line: string): void {
  if (!condition) throw new CheckSurprise(line);
  console.log(`ok: ${line}`);
}

/**
 * Waits for every request that was sent together, after a failure too: one still on its way when the clean-up ran could
 * leave a row behind.
 */
async function together<T>(sent: PromiseLike<T>[]): Promise<T[]> {
  const settled = await Promise.allSettled(sent);
  return settled.map((one) => {
    if (one.status === "rejected") throw one.reason;
    return one.value;
  });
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
  const { db } = await import("@/lib/db/client");

  const owner = inventedOwner(randomBytes(8).toString("hex"));
  const snapshot = testBoardSnapshot();

  const removeRows = () => db.delete(models).where(eq(models.clerkUserId, owner));
  const rowsLeft = async () => {
    const result = await db.select({ rows: sql<number>`count(*)::int` }).from(models).where(eq(models.clerkUserId, owner));
    return result[0]?.rows ?? 0;
  };

  /** A new board of the invented account, as the guarded write takes it. */
  const newBoard = (startedFromId: string | null = null): NewBoard => ({
    id: randomUUID(),
    owner,
    name: TEST_NAME,
    snapshot,
    isPublic: false,
    startedFromId,
    startedFromName: startedFromId === null ? null : TEST_NAME,
  });
  const savedLimits = { savedBoards: RACE_SAVED_CAP, privateBoards: OUT_OF_THE_WAY };
  /** One save as the app sends it: the lock on the owner, then the guarded insert, in one batch. */
  const save = () => db.batch([ownerLock(db, owner), guardedBoardInsert(db, newBoard(), savedLimits)]);

  let failed = false;
  try {
    // 1. The level a batch runs at, read inside a batch as the app's writes run.
    const [isolation] = await db.batch([db.execute<{ transaction_isolation: string }>(sql`show transaction_isolation`)]);
    const level = isolation.rows[0]?.transaction_isolation ?? "not answered";
    expectThat(level === "read committed", `a batch runs at isolation level ${level} (read committed is needed)`);

    // 2. The lock, on its own first, so a database without its hash function says so in words of its own.
    try {
      await ownerLock(db, owner);
    } catch (error) {
      throw new CheckSurprise(`the lock could not be taken: its hash function, hashtextextended, may be missing (${describeCheckFailure(error)})`);
    }
    console.log("ok: the lock's hash function, hashtextextended, exists and the lock is taken");

    // 3. One at a time.
    const answers: string[] = [];
    for (let sent = 0; sent <= RACE_SAVED_CAP; sent += 1) {
      const [, made] = await save();
      answers.push(wroteARow(made) ? "saved" : "refused");
    }
    const oneByOne = await boardCounts(db, owner);
    expectThat(
      answers.join(", ") === "saved, saved, saved, refused" && oneByOne.saved === RACE_SAVED_CAP,
      `one at a time, with a limit of ${RACE_SAVED_CAP}: ${answers.join(", ")}; the app's own count reads ${oneByOne.saved}`,
    );

    // 4. Together.
    for (let round = 1; round <= CHECK_ROUNDS; round += 1) {
      await removeRows();
      const sent = await together(Array.from({ length: CHECK_TOGETHER }, () => save()));
      const answered = sent.filter(([, made]) => wroteARow(made)).length;
      const verdict = raceVerdict((await boardCounts(db, owner)).saved, RACE_SAVED_CAP);
      expectThat(
        verdict.passed && answered === RACE_SAVED_CAP,
        `round ${round} of ${CHECK_ROUNDS}: ${CHECK_TOGETHER} saves sent together, ${verdict.line} (${answered} answered with a row)`,
      );
    }

    // 5. The same write with no lock. It proves nothing about the app: it says whether these requests overlap at all,
    // without which a pass in step 4 would say little. It is printed, never judged.
    let most = 0;
    for (let round = 1; round <= CHECK_ROUNDS; round += 1) {
      await removeRows();
      const sent = await together(Array.from({ length: CHECK_TOGETHER }, () => guardedBoardInsert(db, newBoard(), savedLimits)));
      most = Math.max(most, sent.filter((made) => wroteARow(made)).length);
    }
    console.log(
      most > RACE_SAVED_CAP
        ? `note: with no lock the same write let ${most} in past a limit of ${RACE_SAVED_CAP}, so the rounds above did meet a race`
        : `note: with no lock the same write let ${most} in, never past the limit of ${RACE_SAVED_CAP}: these requests may not have overlapped`,
    );

    // 6. Make Private, together. The boards are public and hidden, so the Shop never lists them.
    for (let round = 1; round <= CHECK_ROUNDS; round += 1) {
      await removeRows();
      const ids = Array.from({ length: CHECK_TOGETHER }, () => randomUUID());
      await db.insert(models).values(
        ids.map((id) => ({ id, clerkUserId: owner, name: TEST_NAME, snapshot, isPublic: true, hiddenAt: new Date() })),
      );
      const sent = await together(ids.map((id) => db.batch([ownerLock(db, owner), guardedGoPrivate(db, { id, owner }, RACE_PRIVATE_CAP)])));
      const answered = sent.filter(([, changed]) => changed.length > 0).length;
      const verdict = raceVerdict((await boardCounts(db, owner)).private, RACE_PRIVATE_CAP);
      expectThat(
        verdict.passed && answered === RACE_PRIVATE_CAP,
        `round ${round} of ${CHECK_ROUNDS}: ${CHECK_TOGETHER} Make Private changes sent together, ${verdict.line} (${answered} answered with a row)`,
      );
    }

    // 7. The copy count. The original is public and not hidden, which is the only kind a copy counts for.
    await removeRows();
    const originalId = randomUUID();
    await db.insert(models).values({ id: originalId, clerkUserId: owner, name: TEST_NAME, snapshot, isPublic: true });
    const copyCount = async () => {
      const result = await db
        .select({ copies: models.copyCount })
        .from(models)
        .where(and(eq(models.id, originalId), eq(models.clerkUserId, owner)));
      return result[0]?.copies ?? -1;
    };
    /** One copy as the app sends it, with room for `savedBoards` boards in all. */
    const copy = async (savedBoards: number) => {
      const board = newBoard(originalId);
      const [, made] = await db.batch([
        ownerLock(db, owner),
        guardedBoardInsert(db, board, { savedBoards, privateBoards: OUT_OF_THE_WAY }),
        guardedCopyBump(db, originalId, board.id),
      ]);
      return wroteARow(made);
    };

    const before = await copyCount();
    const refusedLanded = await copy(1);
    const afterRefused = await copyCount();
    expectThat(
      !refusedLanded && afterRefused === before,
      `a copy with no room ${refusedLanded ? "landed" : "was refused"}, and the original's copy count went from ${before} to ${afterRefused}`,
    );
    const landed = await copy(2);
    const afterLanded = await copyCount();
    expectThat(
      landed && afterLanded === before + 1,
      `a copy with room ${landed ? "landed" : "was refused"}, and the original's copy count went from ${before} to ${afterLanded}`,
    );
  } catch (error) {
    failed = true;
    console.error(`SURPRISE: ${describeCheckFailure(error)}`);
    process.exitCode = 1;
  } finally {
    // Always: every row of the invented account goes, and the table is read back to prove it.
    await removeRows();
    const left = await rowsLeft();
    if (left === 0) {
      console.log("ok: every row this check wrote was removed (0 left)");
    } else {
      failed = true;
      console.error(`SURPRISE: ${left} of this check's rows are still in the table.`);
      process.exitCode = 1;
    }
  }

  if (!failed) console.log("ok: every board-limit check passed");
}

main().catch((error: unknown) => {
  console.error(`Could not finish the check: ${describeCheckFailure(error)}. Its rows may still be in models under an id starting ${CHECK_OWNER_PREFIX}.`);
  process.exitCode = 1;
});
