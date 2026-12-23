import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { describe, expect, it, vi } from "vitest";
import * as schema from "@/lib/db/schema";
import {
  CAP_READ_FAILED_LINE,
  CAP_WRITE_FAILED_LINE,
  checkProFileCap,
  recordProFile,
  waitMinutes,
  type ProFileCapStore,
} from "./cap";
import { capReadQuery, capRecordStatements, proFileCapStore } from "./cap-store";
import { PRO_FILE_CAP_PER_HOUR } from "./protocol";
import { proFileVisitorCap, proFileVisitorKey } from "./visitor-cap";

/**
 * The 25-an-hour rule (Phase 26, D-08, D-16, D-17), with a store written in the test: no database, no real clock.
 * The store's own two statements are pinned as SQL on an unconnected Drizzle instance (the idiom of
 * `lib/db/account-deletion.test.ts`), and run for real against the development database by
 * `scripts/check-pro-file-cap.ts`.
 */

const USER = "user_cap_test";

function storeWith(used: number, wait: number | null = null): ProFileCapStore & { recorded: [string, string][] } {
  const recorded: [string, string][] = [];
  return {
    recorded,
    read: async () => ({ used, waitMinutes: wait }),
    record: async (userId, kind) => {
      recorded.push([userId, kind]);
    },
  };
}

describe("checkProFileCap", () => {
  it("24 used passes: the 25th file is allowed", async () => {
    const log = vi.fn();
    expect(await checkProFileCap({ store: storeWith(24), userId: USER, log })).toEqual({ allowed: true });
    expect(log).not.toHaveBeenCalled();
  });

  it("none used passes", async () => {
    expect(await checkProFileCap({ store: storeWith(0), userId: USER, log: vi.fn() })).toEqual({ allowed: true });
  });

  it("25 used is refused with the store's own minutes: the 26th file waits", async () => {
    expect(await checkProFileCap({ store: storeWith(25, 12), userId: USER, log: vi.fn() })).toEqual({ allowed: false, minutes: 12 });
  });

  it("more than 25 used (two requests raced) is refused too", async () => {
    expect(await checkProFileCap({ store: storeWith(27, 59), userId: USER, log: vi.fn() })).toEqual({ allowed: false, minutes: 59 });
  });

  it.each([
    ["zero", 0, 1],
    ["a negative wait", -3, 1],
    ["a fraction", 11.2, 12],
    ["over an hour", 75, 60],
    ["not a number", Number.NaN, 60],
  ])("a wait the store got wrong (%s) is still told as 1 to 60 whole minutes", async (_name, wait, minutes) => {
    expect(await checkProFileCap({ store: storeWith(25, wait), userId: USER, log: vi.fn() })).toEqual({ allowed: false, minutes });
  });

  it("25 used with no wait worked out is told the whole hour", async () => {
    expect(await checkProFileCap({ store: storeWith(25, null), userId: USER, log: vi.fn() })).toEqual({ allowed: false, minutes: 60 });
  });

  it("a read that throws passes (D-17), and logs one fixed line with neither the account nor the error in it", async () => {
    const log = vi.fn();
    const store: ProFileCapStore = {
      read: async () => {
        throw new Error(`Failed query: select ... params: ["${USER}"] relation "pro_file_events" does not exist`);
      },
      record: async () => undefined,
    };
    expect(await checkProFileCap({ store, userId: USER, log })).toEqual({ allowed: true });
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("warn", CAP_READ_FAILED_LINE);
    expect(JSON.stringify(log.mock.calls)).not.toContain(USER);
    expect(JSON.stringify(log.mock.calls)).not.toContain("Failed query");
  });
});

describe("recordProFile", () => {
  it("writes one made file, with the account and the kind", async () => {
    const store = storeWith(3);
    await recordProFile({ store, userId: USER, kind: "long-sheet", log: vi.fn() });
    expect(store.recorded).toEqual([[USER, "long-sheet"]]);
  });

  it("a write that throws does not throw, and logs one fixed line with neither the account nor the error in it", async () => {
    const log = vi.fn();
    const store: ProFileCapStore = {
      read: async () => ({ used: 0, waitMinutes: null }),
      record: async () => {
        throw new Error(`Failed query: insert ... params: ["${USER}"]`);
      },
    };
    await expect(recordProFile({ store, userId: USER, kind: "step", log })).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("warn", CAP_WRITE_FAILED_LINE);
    expect(JSON.stringify(log.mock.calls)).not.toContain(USER);
    expect(JSON.stringify(log.mock.calls)).not.toContain("Failed query");
  });
});

describe("waitMinutes", () => {
  const NOW = 1_800_000_000_000;
  it.each([
    ["1 second", 1_000, 1],
    ["59 seconds", 59_000, 1],
    ["exactly a minute", 60_000, 1],
    ["61 seconds", 61_000, 2],
    ["59 minutes 1 second", 59 * 60_000 + 1_000, 60],
    ["exactly an hour", 60 * 60_000, 60],
    ["more than an hour", 3 * 60 * 60_000, 60],
    ["a time already past", -5_000, 1],
    ["right now", 0, 1],
  ])("%s away is told as %s", (_name, aheadMs, minutes) => {
    expect(waitMinutes(NOW + aheadMs, NOW)).toBe(minutes);
  });
});

describe("the signed-out cap, per connection", () => {
  it("the visitor is the first forwarded address, else the real one, else one shared key", () => {
    expect(proFileVisitorKey(new Headers({ "x-forwarded-for": "2001:db8::1, 10.0.0.1" }))).toBe("2001:db8::1");
    expect(proFileVisitorKey(new Headers({ "x-real-ip": "2001:db8::2" }))).toBe("2001:db8::2");
    expect(proFileVisitorKey(new Headers())).toBe("unknown");
  });

  it("25 files pass and the 26th waits, counted only when recorded", () => {
    // A key no other test or run can share: the store lives on globalThis.
    const key = `test-visitor-${Math.random().toString(16).slice(2)}`;
    const start = 1_800_000_000_000;
    for (let i = 0; i < PRO_FILE_CAP_PER_HOUR; i += 1) {
      expect(proFileVisitorCap.peek(key, start + i * 1000)).toEqual({ allowed: true });
      // A peek alone never counts.
      expect(proFileVisitorCap.peek(key, start + i * 1000)).toEqual({ allowed: true });
      proFileVisitorCap.record(key, start + i * 1000);
    }
    // The first was made at `start`; one minute in, it leaves in 59 minutes.
    expect(proFileVisitorCap.peek(key, start + 60_000)).toEqual({ allowed: false, minutes: 59 });
    // One second in, the wait is rounded up to the whole hour.
    expect(proFileVisitorCap.peek(key, start + 25_000)).toEqual({ allowed: false, minutes: 60 });
    // Another connection is untouched.
    expect(proFileVisitorCap.peek(`${key}-other`, start + 60_000)).toEqual({ allowed: true });
    // An hour after the first, one more is allowed.
    expect(proFileVisitorCap.peek(key, start + 60 * 60_000)).toEqual({ allowed: true });
  });
});

describe("the store's two statements, as SQL", () => {
  const testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema });

  it("the read is one statement: the last hour's count, and the minutes until the 25th most recent is an hour old", () => {
    const { sql, params } = capReadQuery(testDb, USER).toSQL();
    expect(sql).toBe(
      'select count(*)::int, ceil(extract(epoch from ((select "made_at" from "pro_file_events" where ("pro_file_events"."clerk_user_id" = $1 and "pro_file_events"."made_at" > now() - interval \'1 hour\') order by "pro_file_events"."made_at" desc limit $2 offset $3) + interval \'1 hour\' - now())) / 60)::int from "pro_file_events" where ("pro_file_events"."clerk_user_id" = $4 and "pro_file_events"."made_at" > now() - interval \'1 hour\')',
    );
    // The 25th most recent: skip 24, take 1. Only the account's id and those two numbers are parameters.
    expect(params).toEqual([USER, 1, PRO_FILE_CAP_PER_HOUR - 1, USER]);
  });

  it("the count is two statements: this file's row in, the account's rows older than a day out", () => {
    const [insert, prune] = capRecordStatements(testDb, USER, "long-sheet");
    expect(insert.toSQL()).toEqual({
      sql: 'insert into "pro_file_events" ("id", "clerk_user_id", "kind", "made_at") values (default, $1, $2, default)',
      params: [USER, "long-sheet"],
    });
    expect(prune.toSQL()).toEqual({
      sql: 'delete from "pro_file_events" where ("pro_file_events"."clerk_user_id" = $1 and "pro_file_events"."made_at" < now() - interval \'1 day\')',
      params: [USER],
    });
    expect(capRecordStatements(testDb, USER, "long-sheet")).toHaveLength(2);
  });

  it("the store counts in one batch, and reads through the one read", async () => {
    const batch = vi.spyOn(testDb, "batch").mockResolvedValue([] as never);
    await proFileCapStore(testDb).record(USER, "brd");
    expect(batch).toHaveBeenCalledTimes(1);
    expect(batch.mock.calls[0][0]).toHaveLength(2);
    batch.mockRestore();
  });
});
