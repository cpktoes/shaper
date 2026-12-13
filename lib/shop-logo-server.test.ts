import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";

/**
 * `readShopLogo` (Phase 21, plan 21-10, D-30 to D-33; T-21-27, T-21-29, T-21-30) against a fake Clerk and fake reads:
 * Clerk is asked only for an owner with the switch on and a logo, the logo columns are read only after Clerk said premium
 * (Phase 19 D-05), every failure answers null with a log that never names the owner, and the answer is a picture's three
 * keys and nothing else.
 */

const OWNER = "user_owner_secret_42";
const BOARD = "11111111-1111-4111-8111-111111111111";

const clerk = vi.hoisted(() => ({
  getUser: vi.fn<(id: string) => Promise<{ publicMetadata: unknown }>>(async () => ({ publicMetadata: {} })),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: null, sessionClaims: null })),
  clerkClient: vi.fn(async () => ({ users: { getUser: clerk.getUser } })),
}));

const reads = vi.hoisted(() => ({
  shopLogoOwnerOf: vi.fn<(id: string) => Promise<{ ownerId: string; brandInShop: boolean | null; hasLogo: boolean } | null>>(async () => null),
  shopLogoColumnsOf: vi.fn<(id: string) => Promise<{ src: string | null; width: number | null; height: number | null } | null>>(
    async () => null,
  ),
}));
vi.mock("@/lib/db/shop-logo-queries", () => reads);

const standIn = vi.hoisted(() => ({ shopStandInForRequest: vi.fn(async (): Promise<unknown> => null) }));
vi.mock("@/lib/shop-stand-in-server", () => standIn);
vi.mock("@/lib/community-server", () => ({ standInBrandInShop: vi.fn(async () => true) }));

const { readShopLogo } = await import("./shop-logo-server");

const WIDE = brandFixtureLogo("wide");

beforeEach(() => {
  vi.clearAllMocks();
  standIn.shopStandInForRequest.mockResolvedValue(null);
  reads.shopLogoOwnerOf.mockResolvedValue({ ownerId: OWNER, brandInShop: null, hasLogo: true });
  reads.shopLogoColumnsOf.mockResolvedValue({ src: WIDE.src, width: WIDE.width, height: WIDE.height });
  clerk.getUser.mockResolvedValue({ publicMetadata: { plan: "pro" } });
});

describe("readShopLogo — the owner's logo for one public board's preview", () => {
  it("a premium owner with a logo and the switch on (never set): the logo, its three keys and nothing else", async () => {
    const logo = await readShopLogo(BOARD);
    expect(logo).toEqual(WIDE);
    expect(Object.keys(logo!).sort()).toEqual(["height", "src", "width"]);
    expect(JSON.stringify(logo)).not.toContain(OWNER);
    expect(clerk.getUser).toHaveBeenCalledTimes(1);
    expect(clerk.getUser).toHaveBeenCalledWith(OWNER);
    expect(reads.shopLogoOwnerOf).toHaveBeenCalledWith(BOARD);
    expect(reads.shopLogoColumnsOf).toHaveBeenCalledWith(BOARD);
  });

  it("switched off: Clerk is never asked and the logo is never read", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue({ ownerId: OWNER, brandInShop: false, hasLogo: true });
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(clerk.getUser).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("no logo: Clerk is never asked and the logo columns are never read", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue({ ownerId: OWNER, brandInShop: true, hasLogo: false });
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(clerk.getUser).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("a free or lapsed owner: null, and the logo columns are never read (Phase 19 D-05)", async () => {
    for (const publicMetadata of [{}, { plan: "free" }, null]) {
      vi.clearAllMocks();
      clerk.getUser.mockResolvedValue({ publicMetadata });
      expect(await readShopLogo(BOARD)).toBeNull();
      expect(clerk.getUser).toHaveBeenCalledTimes(1);
      expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
    }
  });

  it("Clerk unreachable: null, and one log line that never names the owner", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    clerk.getUser.mockRejectedValue(Object.assign(new Error(`Clerk could not find ${OWNER}`), { name: "ClerkAPIResponseError" }));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain(OWNER);
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("the database failing: null, and the same single log line", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    reads.shopLogoOwnerOf.mockRejectedValue(new Error("connection refused"));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(clerk.getUser).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("a stored picture the allow-list refuses: null", async () => {
    const body = WIDE.src.slice("data:image/png;base64,".length);
    reads.shopLogoColumnsOf.mockResolvedValue({ src: `data:image/svg+xml;base64,${body}`, width: WIDE.width, height: WIDE.height });
    expect(await readShopLogo(BOARD)).toBeNull();
    reads.shopLogoColumnsOf.mockResolvedValue({ src: WIDE.src, width: WIDE.width + 1, height: WIDE.height });
    expect(await readShopLogo(BOARD)).toBeNull();
  });

  it("a board that is not public (or hidden, or gone): null with no Clerk call", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue(null);
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(clerk.getUser).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("an id that is neither a uuid nor taken by the stand-in: null with no read at all", async () => {
    for (const id of ["stand-in-shop-01", "'; drop table models; --", "", "not-a-uuid"]) {
      expect(await readShopLogo(id)).toBeNull();
    }
    expect(reads.shopLogoOwnerOf).not.toHaveBeenCalled();
    expect(clerk.getUser).not.toHaveBeenCalled();
  });
});

describe("the stand-in's logo follows the real read for a hidden board (quick 261213-363)", () => {
  const FISH = "stand-in-shop-02";
  const state = (hidden: string[]) => ({ ratings: new Map(), hidden: new Set(hidden), blanked: new Set(hidden) });

  it("a board in the Shop shows its owner's logo; the same board hidden in the session shows none", async () => {
    standIn.shopStandInForRequest.mockResolvedValue({ choice: "founder", state: state([]), session: "s" });
    await expect(readShopLogo(FISH)).resolves.not.toBeNull();
    standIn.shopStandInForRequest.mockResolvedValue({ choice: "founder", state: state([FISH]), session: "s" });
    await expect(readShopLogo(FISH)).resolves.toBeNull();
  });
});

describe("who may read the owner's logo (T-21-27)", () => {
  const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(full);
      return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
    });
  }

  function stripComments(source: string): string {
    return source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
  }

  it("only the preview's fetch and Report Board import lib/shop-logo-server.ts", () => {
    const importers = ["app", "components", "lib"]
      .flatMap((dir) => sourceFiles(join(REPO_ROOT, dir)))
      .filter((file) => /from\s+["'][^"']*shop-logo-server["']/.test(stripComments(readFileSync(file, "utf8"))))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"))
      .sort();
    expect(importers).toEqual(["app/actions/shop-board.ts", "app/actions/shop.ts"]);
  });
});
