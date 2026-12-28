import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * How many boards a shaper has, as the page asks for it (Phase 27, D-31; Phase 28): `GET /api/private-boards`. The answer
 * is `{ used, saved }`: every board the signed-in shaper owns, and how many of those are not public. It is counted from
 * their own rows and from nobody else's, by the one counting rule the server's writes use (`boardCounts` in
 * `lib/db/board-writes.ts`), so a private board the founder also hid is still a private one. Whatever goes wrong both
 * numbers are null, so the page can only ever say less, never something untrue.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const HIDDEN_ON = new Date(Date.UTC(2026, 11, 1));

/** Two shapers' boards. Ana: two private, one private that was hidden, one public, one public that was hidden. Ben: three private. */
const ROWS = [
  { owner: "user_ana", isPublic: false, hiddenAt: null },
  { owner: "user_ana", isPublic: false, hiddenAt: null },
  { owner: "user_ana", isPublic: false, hiddenAt: HIDDEN_ON },
  { owner: "user_ana", isPublic: true, hiddenAt: null },
  { owner: "user_ana", isPublic: true, hiddenAt: HIDDEN_ON },
  { owner: "user_ben", isPublic: false, hiddenAt: null },
  { owner: "user_ben", isPublic: false, hiddenAt: null },
  { owner: "user_ben", isPublic: false, hiddenAt: null },
];

const state = vi.hoisted(() => ({
  userId: null as string | null,
  broken: false,
  signInBroken: false,
  practice: null as number | null,
  practiceCounts: null as { saved: number; private: number; named: boolean } | null,
  asked: [] as { sql: string; params: unknown[] }[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => {
    if (state.signInBroken) throw new Error("no session today");
    return { userId: state.userId };
  },
}));

// The practice rack's two answers. Its own private figure honours the practice counts when they are set, as the real one does.
vi.mock("@/lib/rack-stand-in-server", () => ({
  standInPrivateCountForRequest: async () => state.practiceCounts?.private ?? state.practice,
  standInBoardCountsForRequest: async () => state.practiceCounts,
}));

/** The one statement the route may send: both counts in one select, each filtered on the owner (`boardCountsQuery`). */
const COUNTS_SQL =
  'select (select count(*) from "models" as "mine" where "mine"."clerk_user_id" = $1)::int as "saved", ' +
  '(select count(*) from "models" as "mine" where "mine"."clerk_user_id" = $2 and not "mine"."is_public")::int as "private"';

// A database of the rows above that honours the statement's own filters: it counts only the owner the statement names,
// and it knows nothing of the hidden mark, because the statement never asks about it.
vi.mock("@/lib/db/client", () => ({
  db: {
    execute: async (statement: SQL) => {
      const query = new PgDialect().sqlToQuery(statement);
      state.asked.push({ sql: query.sql, params: query.params });
      if (state.broken) throw new Error("the database is away");
      if (query.sql !== COUNTS_SQL) throw new Error(`an unexpected statement: ${query.sql}`);
      const [savedOwner, privateOwner] = query.params;
      return {
        rows: [
          {
            saved: ROWS.filter((row) => row.owner === savedOwner).length,
            private: ROWS.filter((row) => row.owner === privateOwner && !row.isPublic).length,
          },
        ],
      };
    },
  },
}));

const { GET } = await import("@/app/api/private-boards/route");

const answer = async () => {
  const response = await GET();
  return { status: response.status, cache: response.headers.get("Cache-Control"), body: await response.json() };
};

beforeEach(() => {
  Object.assign(state, { userId: null, broken: false, signInBroken: false, practice: null, practiceCounts: null, asked: [] });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/private-boards", () => {
  it("counts the signed-in shaper's own boards: every one is saved, and every one that is not public is private", async () => {
    state.userId = "user_ana";
    expect((await answer()).body).toEqual({ used: 3, saved: 5 });
    expect(state.asked).toEqual([{ sql: COUNTS_SQL, params: ["user_ana", "user_ana"] }]);
  });

  it("a private board the founder hid is counted in used; a public board he hid is saved and not used", async () => {
    state.userId = "user_ana";
    const { body } = await answer();
    const mine = ROWS.filter((row) => row.owner === "user_ana");
    const hiddenPrivate = mine.filter((row) => !row.isPublic && row.hiddenAt !== null).length;
    const hiddenPublic = mine.filter((row) => row.isPublic && row.hiddenAt !== null).length;
    expect([hiddenPrivate, hiddenPublic]).toEqual([1, 1]);
    // Two plain private boards and the hidden private one; the hidden public one adds to saved alone.
    expect(body.used).toBe(2 + hiddenPrivate);
    expect(body.saved).toBe(mine.length);
    expect(state.asked[0].sql).not.toMatch(/hidden_at/);
  });

  it("each shaper reads their own counts, never another's, and one with no boards reads none", async () => {
    state.userId = "user_ben";
    expect((await answer()).body).toEqual({ used: 3, saved: 3 });
    state.userId = "user_new";
    expect((await answer()).body).toEqual({ used: 0, saved: 0 });
  });

  it("signed out: both null, and the database is never asked", async () => {
    expect((await answer()).body).toEqual({ used: null, saved: null });
    expect(state.asked).toEqual([]);
  });

  it("signed out on the practice rack with no practice counts: the practice rack's own private figure, and no saved number", async () => {
    state.practice = 14;
    expect((await answer()).body).toEqual({ used: 14, saved: null });
    expect(state.asked).toEqual([]);
  });

  it("signed out on the practice rack with practice counts: both numbers are the practice counts' own", async () => {
    state.practice = 14;
    state.practiceCounts = { saved: 25, private: 5, named: true };
    expect((await answer()).body).toEqual({ used: 5, saved: 25 });
    expect(state.asked).toEqual([]);
  });

  it("signed in, the practice rack is never asked, whatever it would say", async () => {
    state.practice = 14;
    state.practiceCounts = { saved: 25, private: 5, named: true };
    state.userId = "user_ana";
    expect((await answer()).body).toEqual({ used: 3, saved: 5 });
  });

  it("a read that fails is both null with an ordinary answer, and the log names nobody", async () => {
    state.userId = "user_ana";
    state.broken = true;
    const said = await answer();
    expect(said).toMatchObject({ status: 200, body: { used: null, saved: null } });
    const logged = vi.mocked(console.error).mock.calls.flat().map(String).join(" ");
    expect(logged).not.toBe("");
    expect(logged).not.toMatch(/user_ana|the database is away/);
    state.signInBroken = true;
    expect(await answer()).toMatchObject({ status: 200, body: { used: null, saved: null } });
  });

  it("is never kept by a browser or a network between, because it is one shaper's own number", async () => {
    state.userId = "user_ana";
    expect((await answer()).cache).toBe("private, no-store");
  });

  it("reads nothing of the request: GET alone, with no argument to name another shaper by", () => {
    const source = readFileSync(join(REPO_ROOT, "app/api/private-boards/route.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(GET.length).toBe(0);
    expect(source).toMatch(/export async function GET\(\): Promise<Response>/);
    expect(source).not.toMatch(/\b(?:POST|PUT|PATCH|DELETE)\b|searchParams|cookies\(|headers\(|\brequest\b/i);
  });

  it("counts by the one rule the server's writes count by, and reads no plan: no tier, no limit, no Shop mark of its own", () => {
    const strip = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const route = strip("app/api/private-boards/route.ts");
    expect(route).toMatch(/boardCounts\(db, userId\)/);
    expect(route).not.toMatch(/rackShopState|hiddenAt|entitlements|limits|LIMITS|tier/i);
    // The older read of the same number goes through the same rule, so there is no second way to count.
    const queries = strip("lib/db/queries.ts");
    const count = queries.slice(queries.indexOf("export async function countPrivateBoards("));
    expect(count.slice(0, count.indexOf("\n}\n"))).toMatch(/boardCounts\(db, clerkId\)/);
    expect(queries).not.toMatch(/rackShopState/);
  });
});
