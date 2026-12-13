import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShopRow } from "@/lib/db/shop-queries";
import { standInShopRows } from "./shop-stand-in";

/**
 * The founder's Hidden boards, read on the server (quick 261213-363, the founder's ruling of 2026-12-13):
 * `readHiddenShopBoards` and the hidden-board fallback in `readShopBoard`. Clerk's session, the request's cookies and both
 * query files are fakes, and the Shop stand-in's flag is unset, so every call here takes the real path without a database.
 * It proves that nobody but the founder ever reaches the hidden read, and that the shelf and the /shop pages never do.
 */

const mocks = vi.hoisted(() => {
  const auth = vi.fn(async (): Promise<{ userId: string | null; sessionClaims: unknown }> => ({ userId: null, sessionClaims: null }));
  const listPublicBoards = vi.fn(async (): Promise<unknown[]> => []);
  const countPublicBoards = vi.fn(async () => 0);
  const publicBoardById = vi.fn(async (): Promise<unknown> => null);
  const listHiddenBoards = vi.fn(async (): Promise<unknown[]> => []);
  const hiddenBoardById = vi.fn(async (): Promise<unknown> => null);
  return { auth, listPublicBoards, countPublicBoards, publicBoardById, listHiddenBoards, hiddenBoardById };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/db/shop-queries", () => ({
  listPublicBoards: mocks.listPublicBoards,
  countPublicBoards: mocks.countPublicBoards,
  publicBoardById: mocks.publicBoardById,
}));
vi.mock("@/lib/db/shop-hidden-queries", () => ({
  listHiddenBoards: mocks.listHiddenBoards,
  hiddenBoardById: mocks.hiddenBoardById,
}));

beforeAll(() => {
  // The real path: the stand-in is off whatever the shell running the tests carries.
  vi.stubEnv("SHAPER_SHOP_STAND_IN", "");
});

const { readHiddenShopBoards, readShopBoard, readShopPage, readShopShelf } = await import("@/lib/shop-server");

const SESSION_ID = "user_fake_founder";
const BOARD_ID = "0b6f2c1e-5f1a-4c7e-9a43-2d8e6f0a1b2c";
const FOUNDER = { metadata: { plan: "pro", role: "founder" } };
const ROWS: ShopRow[] = standInShopRows(3).map((row, i) => ({ ...row, id: `0b6f2c1e-5f1a-4c7e-9a43-2d8e6f0a1b2${i}` }));
const NOT_FOUNDERS: [string, string | null, unknown][] = [
  ["signed out", null, null],
  ["a signed-in shaper with no role", "user_fake_shaper", null],
  ["a premium shaper", "user_fake_shaper", { metadata: { plan: "pro" } }],
  ["an admin who is not the founder", "user_fake_shaper", { metadata: { role: "admin" } }],
];

function lookingAs(userId: string | null, sessionClaims: unknown) {
  mocks.auth.mockImplementation(async () => ({ userId, sessionClaims }));
}

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  mocks.listPublicBoards.mockResolvedValue([]);
  mocks.countPublicBoards.mockResolvedValue(0);
  mocks.publicBoardById.mockResolvedValue(null);
  mocks.listHiddenBoards.mockResolvedValue(ROWS);
  mocks.hiddenBoardById.mockResolvedValue(ROWS[0]);
  lookingAs(null, null);
});

describe("readHiddenShopBoards (quick 261213-363)", () => {
  for (const [who, userId, claims] of NOT_FOUNDERS) {
    it(`answers null for ${who}, and never reads the hidden boards`, async () => {
      lookingAs(userId, claims);
      await expect(readHiddenShopBoards()).resolves.toBeNull();
      expect(mocks.listHiddenBoards).not.toHaveBeenCalled();
    });
  }

  it("for the founder: the hidden boards as the Shop's own cards, read with the session's own id", async () => {
    lookingAs(SESSION_ID, FOUNDER);
    const read = await readHiddenShopBoards();
    expect(read).not.toBeNull();
    expect(read!.ok).toBe(true);
    if (!read!.ok) return;
    expect(read!.viewer).toEqual({ signedIn: true, canHide: true });
    expect(read!.cards.map((card) => card.id)).toEqual(ROWS.map((row) => row.id));
    expect(mocks.listHiddenBoards).toHaveBeenCalledTimes(1);
    expect(mocks.listHiddenBoards).toHaveBeenCalledWith({ viewerId: SESSION_ID });
  });

  it("for the founder, a read that throws answers { ok: false } — the section's error line", async () => {
    lookingAs(SESSION_ID, FOUNDER);
    mocks.listHiddenBoards.mockRejectedValue(new Error("the database is away"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(readHiddenShopBoards()).resolves.toEqual({ ok: false });
    quiet.mockRestore();
  });

  it("for anyone else, a read that would throw still answers null — nothing tells them the section exists", async () => {
    mocks.listHiddenBoards.mockRejectedValue(new Error("the database is away"));
    for (const [, userId, claims] of NOT_FOUNDERS) {
      lookingAs(userId, claims);
      await expect(readHiddenShopBoards()).resolves.toBeNull();
    }
    expect(mocks.listHiddenBoards).not.toHaveBeenCalled();
  });

  it("a session that cannot be told answers null, never a broken page", async () => {
    mocks.auth.mockRejectedValue(new Error("Clerk is away"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(readHiddenShopBoards()).resolves.toBeNull();
    quiet.mockRestore();
    expect(mocks.listHiddenBoards).not.toHaveBeenCalled();
  });
});

describe("readShopBoard's hidden-board fallback (quick 261213-363)", () => {
  for (const [who, userId, claims] of NOT_FOUNDERS) {
    it(`a board the public read cannot find stays null for ${who}, and the hidden read is never asked`, async () => {
      lookingAs(userId, claims);
      await expect(readShopBoard(BOARD_ID)).resolves.toBeNull();
      expect(mocks.hiddenBoardById).not.toHaveBeenCalled();
    });
  }

  it("the founder gets the hidden board, read by its id and the session's own id", async () => {
    lookingAs(SESSION_ID, FOUNDER);
    await expect(readShopBoard(BOARD_ID)).resolves.toEqual(ROWS[0]);
    expect(mocks.hiddenBoardById).toHaveBeenCalledWith(BOARD_ID, SESSION_ID);
  });

  it("a board in the Shop is the public read's, for the founder too — the hidden read is never asked", async () => {
    lookingAs(SESSION_ID, FOUNDER);
    mocks.publicBoardById.mockResolvedValue(ROWS[1]);
    await expect(readShopBoard(BOARD_ID)).resolves.toEqual(ROWS[1]);
    expect(mocks.hiddenBoardById).not.toHaveBeenCalled();
  });

  it("an id that is not a uuid is null before any read", async () => {
    lookingAs(SESSION_ID, FOUNDER);
    await expect(readShopBoard("x' or 1=1")).resolves.toBeNull();
    expect(mocks.publicBoardById).not.toHaveBeenCalled();
    expect(mocks.hiddenBoardById).not.toHaveBeenCalled();
  });
});

describe("the shelf and the /shop pages never read a hidden board, for the founder either (quick 261213-363)", () => {
  it("readShopShelf and readShopPage(1) call neither hidden read", async () => {
    lookingAs(SESSION_ID, FOUNDER);
    mocks.listPublicBoards.mockResolvedValue(ROWS);
    mocks.countPublicBoards.mockResolvedValue(ROWS.length);
    const shelf = await readShopShelf();
    const page = await readShopPage(1);
    expect(shelf.ok && shelf.viewer.canHide).toBe(true);
    expect(page.ok && page.total).toBe(ROWS.length);
    expect(mocks.listHiddenBoards).not.toHaveBeenCalled();
    expect(mocks.hiddenBoardById).not.toHaveBeenCalled();
  });
});
