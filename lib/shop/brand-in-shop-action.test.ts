import { beforeEach, describe, expect, it, vi } from "vitest";
import { BRAND_STAND_IN_SAVE_COOKIE } from "@/lib/brand/brand-stand-in";

/**
 * `saveBrandInShopPreference` (Phase 21, plan 21-10, D-31; T-21-31): `Show my logo in the Shop` saved on the shaper's own
 * account. Clerk's session, the database client, the request's cookies and the two stand-in stores are fakes, so nothing
 * here reaches a database.
 */

const mocks = vi.hoisted(() => {
  const calls: string[] = [];
  const recorded: { values: unknown[]; conflict: unknown[] } = { values: [], conflict: [] };
  const auth = vi.fn(async (): Promise<{ userId: string | null }> => {
    calls.push("auth");
    return { userId: null };
  });
  const insert = vi.fn(() => {
    calls.push("insert");
    return {
      values: (values: unknown) => {
        recorded.values.push(values);
        return {
          onConflictDoUpdate: async (conflict: unknown) => {
            recorded.conflict.push(conflict);
          },
        };
      },
    };
  });
  const cookieJar = new Map<string, string>();
  const shopStandInForRequest = vi.fn(async (): Promise<{ choice: string | null } | null> => null);
  const saveStandInBrandInShop = vi.fn<(value: boolean) => Promise<boolean>>(async () => true);
  return { calls, recorded, auth, insert, cookieJar, shopStandInForRequest, saveStandInBrandInShop };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/client", () => ({ db: { insert: mocks.insert } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (mocks.cookieJar.has(name) ? { value: mocks.cookieJar.get(name) } : undefined) }),
}));
vi.mock("@/lib/shop-stand-in-server", () => ({ shopStandInForRequest: mocks.shopStandInForRequest }));
vi.mock("@/lib/community-server", () => ({ saveStandInBrandInShop: mocks.saveStandInBrandInShop }));

const { saveBrandInShopPreference } = await import("@/app/actions/brand-in-shop");

const SESSION_ID = "user_fake_session";

function signedInAs(userId: string | null) {
  mocks.auth.mockImplementation(async () => {
    mocks.calls.push("auth");
    return { userId };
  });
}

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.recorded.values.length = 0;
  mocks.recorded.conflict.length = 0;
  mocks.insert.mockClear();
  mocks.cookieJar.clear();
  mocks.shopStandInForRequest.mockReset();
  mocks.shopStandInForRequest.mockResolvedValue(null);
  mocks.saveStandInBrandInShop.mockClear();
  signedInAs(null);
});

describe("saveBrandInShopPreference (D-31)", () => {
  it("signed in: one upsert of the session's own row, and it answers saved", async () => {
    signedInAs(SESSION_ID);
    await expect(saveBrandInShopPreference(false)).resolves.toEqual({ saved: true });
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(mocks.recorded.values).toEqual([{ clerkUserId: SESSION_ID, brandInShop: false }]);
    const conflict = mocks.recorded.conflict[0] as { set: { brandInShop: unknown; updatedAt: unknown } };
    expect(conflict.set.brandInShop).toBe(false);
    expect(conflict.set.updatedAt).toBeInstanceOf(Date);
    expect(Object.keys(conflict.set).sort()).toEqual(["brandInShop", "updatedAt"]);
  });

  it("auth() answers before any database call", async () => {
    signedInAs(SESSION_ID);
    await saveBrandInShopPreference(true);
    expect(mocks.calls).toEqual(["auth", "insert"]);
  });

  it("anything but a real boolean is declined with no database call", async () => {
    signedInAs(SESSION_ID);
    for (const value of ["false", 0, null, undefined, {}]) {
      await expect(saveBrandInShopPreference(value)).resolves.toEqual({ saved: false });
    }
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("signed out with no stand-in: declined, nothing written anywhere", async () => {
    await expect(saveBrandInShopPreference(false)).resolves.toEqual({ saved: false });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.saveStandInBrandInShop).not.toHaveBeenCalled();
  });

  it("signed out under the Shop stand-in's signed-out reader: declined", async () => {
    mocks.shopStandInForRequest.mockResolvedValue({ choice: null });
    await expect(saveBrandInShopPreference(false)).resolves.toEqual({ saved: false });
    expect(mocks.saveStandInBrandInShop).not.toHaveBeenCalled();
  });

  it("signed out under the stand-in's pro: kept in the stand-in's store, never the database", async () => {
    mocks.shopStandInForRequest.mockResolvedValue({ choice: "pro" });
    await expect(saveBrandInShopPreference(false)).resolves.toEqual({ saved: true });
    expect(mocks.saveStandInBrandInShop).toHaveBeenCalledWith(false);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("the stand-in's save cookie set to refuse: declined, and nothing stored", async () => {
    mocks.shopStandInForRequest.mockResolvedValue({ choice: "pro" });
    mocks.cookieJar.set(BRAND_STAND_IN_SAVE_COOKIE, "refuse");
    await expect(saveBrandInShopPreference(false)).resolves.toEqual({ saved: false });
    expect(mocks.saveStandInBrandInShop).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("the stand-in's save cookie set to fail: the action throws, so the queue retries", async () => {
    mocks.shopStandInForRequest.mockResolvedValue({ choice: "pro" });
    mocks.cookieJar.set(BRAND_STAND_IN_SAVE_COOKIE, "fail");
    await expect(saveBrandInShopPreference(false)).rejects.toThrow();
    expect(mocks.saveStandInBrandInShop).not.toHaveBeenCalled();
  });
});
