import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * How many private boards a shaper has, as the save box asks for it (Phase 27, D-31): `GET /api/private-boards`. The
 * answer is counted from the signed-in shaper's own rows and from nobody else's, a board the founder hid is not a private
 * one, and whatever goes wrong the answer is null, so the save box can only ever say less, never something untrue.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const HIDDEN_ON = new Date(Date.UTC(2026, 11, 1));

/** Two shapers' boards. Ana: two private, one public, one public that was hidden. Ben: three private. */
const ROWS = [
  { owner: "user_ana", isPublic: false, hiddenAt: null },
  { owner: "user_ana", isPublic: false, hiddenAt: null },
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
  asked: [] as { columns: string[]; sql: string; params: unknown[] }[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => {
    if (state.signInBroken) throw new Error("no session today");
    return { userId: state.userId };
  },
}));

vi.mock("@/lib/rack-stand-in-server", () => ({ standInPrivateCountForRequest: async () => state.practice }));

// A database of the rows above that honours the read's own WHERE: it hands back only the owner the statement names.
vi.mock("@/lib/db/client", () => ({
  db: {
    select: (columns: Record<string, unknown>) => ({
      from: () => ({
        where: async (condition: SQL) => {
          const query = new PgDialect().sqlToQuery(condition);
          state.asked.push({ columns: Object.keys(columns).sort(), sql: query.sql, params: query.params });
          if (state.broken) throw new Error("the database is away");
          if (query.sql !== '"models"."clerk_user_id" = $1') throw new Error(`an unexpected filter: ${query.sql}`);
          return ROWS.filter((row) => row.owner === query.params[0]).map(({ isPublic, hiddenAt }) => ({ isPublic, hiddenAt }));
        },
      }),
    }),
  },
}));

const { GET } = await import("@/app/api/private-boards/route");

const answer = async () => {
  const response = await GET();
  return { status: response.status, cache: response.headers.get("Cache-Control"), body: await response.json() };
};

beforeEach(() => {
  Object.assign(state, { userId: null, broken: false, signInBroken: false, practice: null, asked: [] });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/private-boards", () => {
  it("counts the signed-in shaper's own private boards: not a public one, and not one the founder hid", async () => {
    state.userId = "user_ana";
    expect((await answer()).body).toEqual({ used: 2 });
    expect(state.asked).toEqual([{ columns: ["hiddenAt", "isPublic"], sql: '"models"."clerk_user_id" = $1', params: ["user_ana"] }]);
  });

  it("each shaper reads their own count, never another's, and one with no boards reads none", async () => {
    state.userId = "user_ben";
    expect((await answer()).body).toEqual({ used: 3 });
    state.userId = "user_new";
    expect((await answer()).body).toEqual({ used: 0 });
  });

  it("signed out: null, and the database is never asked", async () => {
    expect((await answer()).body).toEqual({ used: null });
    expect(state.asked).toEqual([]);
  });

  it("signed out on the practice rack: the practice rack's own count; signed in, the practice rack is never asked", async () => {
    state.practice = 14;
    expect((await answer()).body).toEqual({ used: 14 });
    expect(state.asked).toEqual([]);
    state.userId = "user_ana";
    expect((await answer()).body).toEqual({ used: 2 });
  });

  it("a read that fails is null with an ordinary answer, and the log names nobody", async () => {
    state.userId = "user_ana";
    state.broken = true;
    const said = await answer();
    expect(said).toMatchObject({ status: 200, body: { used: null } });
    const logged = vi.mocked(console.error).mock.calls.flat().map(String).join(" ");
    expect(logged).not.toBe("");
    expect(logged).not.toMatch(/user_ana|the database is away/);
    state.signInBroken = true;
    expect(await answer()).toMatchObject({ status: 200, body: { used: null } });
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
});
