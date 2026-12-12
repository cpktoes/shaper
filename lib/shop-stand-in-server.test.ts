import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHOP_STAND_IN_COOKIE } from "@/lib/shop/shop-stand-in";

/**
 * The `NODE_ENV === "production"` half of the Shop stand-in's guard, run through the real server files (Phase 21, review
 * WT-02). `e2e/prod/shop-stand-in.spec.ts` can only show that the flag is absent from a production server — that spec
 * would pass identically with the `nodeEnv` comparison deleted. This is the case it cannot make: the flag IS set to "1",
 * the cookie asks for the founder, and the build says production — and the Shop still answers as the real site would.
 *
 * `process.env.NODE_ENV` and the flag are read at call time by `lib/shop-stand-in-server.ts` and
 * `lib/community-server.ts` (the two files that read the Shop's flag on a request), so `vi.stubEnv` reaches them. A
 * development control case in each test proves the stand-in is genuinely on under the same cookie, so a green production
 * case means the guard held, not that the stand-in was never reachable.
 */

const cookieReads = vi.hoisted(() => ({ names: [] as string[] }));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      cookieReads.names.push(name);
      return name === "shaper-shop-stand-in" ? { value: "founder" } : undefined;
    },
  })),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: null, sessionClaims: null })) }));
vi.mock("@/lib/db/queries", () => ({
  readDisplayNamePreference: vi.fn(async () => null),
  readBrandInShopPreference: vi.fn(async () => null),
}));

const { shopStandInForRequest } = await import("./shop-stand-in-server");
const { resolveCommunityHandoff } = await import("./community-server");

beforeEach(() => {
  cookieReads.names.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the Shop stand-in is off in a production build even when its flag is set (T-21-03)", () => {
  it("the cookie's name is the one this test plays", () => {
    expect(SHOP_STAND_IN_COOKIE).toBe("shaper-shop-stand-in");
  });

  it("lib/shop-stand-in-server.ts: NODE_ENV production + the flag '1' + a founder cookie answers null and never reads a cookie", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SHAPER_SHOP_STAND_IN", "1");
    await expect(shopStandInForRequest()).resolves.toBeNull();
    expect(cookieReads.names).toEqual([]);
  });

  it("control: the same flag and cookie outside production play the founder", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SHAPER_SHOP_STAND_IN", "1");
    const answer = await shopStandInForRequest();
    expect(answer?.choice).toBe("founder");
    expect(cookieReads.names).toContain("shaper-shop-stand-in");
  });

  it("lib/community-server.ts: NODE_ENV production + the flag '1' + a founder cookie hands a signed-out visitor nothing made up", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SHAPER_SHOP_STAND_IN", "1");
    await expect(resolveCommunityHandoff()).resolves.toEqual({ kind: "signed-out" });
    expect(cookieReads.names).toEqual([]);
  });

  it("control: outside production the same hand-off plays a signed-in shaper", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SHAPER_SHOP_STAND_IN", "1");
    await expect(resolveCommunityHandoff()).resolves.toMatchObject({ kind: "signed-in" });
  });
});
