import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { BRAND_STAND_IN_COOKIE } from "@/lib/brand/brand-stand-in";
import { TIER_VIEW_COOKIE, type AccountRecord } from "@/lib/entitlements/reader";
import { standInRowsFor, type ShopStandInChoice } from "@/lib/shop/shop-stand-in";

/**
 * `readShopLogo` (Phase 21, plan 21-10, D-30 to D-33; Phase 25, plan 25-04, SRV-02; T-21-27, T-25-18, T-25-19) against
 * fake reads: the board's owner is read with their own account record in one query, the one reader decides from that
 * record whether the logo shows, the logo columns are read only after the reader said yes (Phase 19 D-05), every
 * failure answers null with a log that never names the owner, and the answer is a picture's three keys and nothing
 * else.
 *
 * Clerk is never asked about anyone. Its client is a spy here, and every case in this file ends by checking that the
 * spy was not called (`afterEach` below). The reader and the tier table underneath are the real ones: only what
 * `lib/entitlements-server.ts` itself reaches for outside the app (the request's cookies, the record's read) is fake.
 */

const OWNER = "user_owner_secret_42";
const BOARD = "11111111-1111-4111-8111-111111111111";

const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };
const LOW: AccountRecord = { grantTier: "low", grantEndsAt: null };
/** What the owner read answers for an owner with no account record: the left join's two empty columns. */
const NO_RECORD: AccountRecord = { grantTier: null, grantEndsAt: null };

const clerk = vi.hoisted(() => {
  // If anything ever did ask, Clerk would say Pro: so a case that expects no logo cannot pass by Clerk saying no.
  const getUser = vi.fn(async (): Promise<{ publicMetadata: unknown }> => ({ publicMetadata: { plan: "pro" } }));
  return { getUser, client: vi.fn(async () => ({ users: { getUser } })) };
});
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: null, sessionClaims: null })),
  clerkClient: clerk.client,
}));

/** The cookies this request's browser sent, by name. */
const jar = vi.hoisted(() => ({ values: {} as Record<string, string> }));
const cookies = vi.hoisted(() =>
  vi.fn(async () => ({
    get: (name: string) => (Object.hasOwn(jar.values, name) ? { name, value: jar.values[name] } : undefined),
  })),
);
vi.mock("next/headers", () => ({ cookies }));

/** The visitor's own record read. The logo is about the board's OWNER, so no case here may ever reach it. */
const readAccountEntitlement = vi.hoisted(() => vi.fn(async (): Promise<AccountRecord | null> => null));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement }));

type OwnerRead = { ownerId: string; brandInShop: boolean | null; hasLogo: boolean; record: AccountRecord };
const reads = vi.hoisted(() => ({
  shopLogoOwnerOf: vi.fn<(id: string) => Promise<OwnerRead | null>>(async () => null),
  shopLogoColumnsOf: vi.fn<(id: string) => Promise<{ src: string | null; width: number | null; height: number | null } | null>>(
    async () => null,
  ),
}));
vi.mock("@/lib/db/shop-logo-queries", () => reads);

const standIn = vi.hoisted(() => ({ shopStandInForRequest: vi.fn(async (): Promise<unknown> => null) }));
vi.mock("@/lib/shop-stand-in-server", () => standIn);
vi.mock("@/lib/community-server", () => ({ standInBrandInShop: vi.fn(async () => true) }));

/** The real reader, with a spy laid over the two questions this file asks so a case can see which was asked, and with what. */
const tiers = vi.hoisted(() => ({
  ownerEntitlements: vi.fn(),
  standInEntitlements: vi.fn(),
}));
vi.mock("@/lib/entitlements-server", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/entitlements-server")>();
  tiers.ownerEntitlements.mockImplementation(real.ownerEntitlements);
  tiers.standInEntitlements.mockImplementation(real.standInEntitlements);
  return { ...real, ownerEntitlements: tiers.ownerEntitlements, standInEntitlements: tiers.standInEntitlements };
});

const { readShopLogo } = await import("./shop-logo-server");

const WIDE = brandFixtureLogo("wide");

/** An owner with a logo, the switch never set, and this account record. */
function ownerWith(record: AccountRecord, extra: Partial<OwnerRead> = {}): OwnerRead {
  return { ownerId: OWNER, brandInShop: null, hasLogo: true, record, ...extra };
}

/** The server's settings for one case. Anything not named is unset, as on the live site today. */
function settings(values: { nodeEnv?: string; live?: string; vercelEnv?: string; picker?: string; brandStandIn?: string }) {
  vi.stubEnv("NODE_ENV", values.nodeEnv ?? "development");
  vi.stubEnv("SHAPER_TIERS_LIVE", values.live);
  vi.stubEnv("VERCEL_ENV", values.vercelEnv);
  vi.stubEnv("SHAPER_TIER_PICKER", values.picker);
  vi.stubEnv("SHAPER_BRAND_STAND_IN", values.brandStandIn);
}

/** Forgets every call so far, keeping what each fake answers. */
function forgetCalls() {
  for (const spy of [
    clerk.client,
    clerk.getUser,
    cookies,
    readAccountEntitlement,
    reads.shopLogoOwnerOf,
    reads.shopLogoColumnsOf,
    tiers.ownerEntitlements,
    tiers.standInEntitlements,
  ]) {
    spy.mockClear();
  }
}

beforeEach(() => {
  forgetCalls();
  jar.values = {};
  settings({});
  standIn.shopStandInForRequest.mockResolvedValue(null);
  reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(HIGH));
  reads.shopLogoColumnsOf.mockResolvedValue({ src: WIDE.src, width: WIDE.width, height: WIDE.height });
});

afterEach(() => {
  // Every case in this file, whatever else it checks: Clerk was not asked about anyone, and the visitor's own account
  // record was not read to answer a question about somebody else's board.
  expect(clerk.client).not.toHaveBeenCalled();
  expect(clerk.getUser).not.toHaveBeenCalled();
  expect(readAccountEntitlement).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});

describe("readShopLogo — the owner's logo for one public board's preview", () => {
  it("an owner whose record holds the high tier, with a logo and the switch on (never set): the logo, its three keys and nothing else", async () => {
    const logo = await readShopLogo(BOARD);
    expect(logo).toEqual(WIDE);
    expect(Object.keys(logo!).sort()).toEqual(["height", "src", "width"]);
    expect(JSON.stringify(logo)).not.toContain(OWNER);
    expect(reads.shopLogoOwnerOf).toHaveBeenCalledTimes(1);
    expect(reads.shopLogoOwnerOf).toHaveBeenCalledWith(BOARD);
    expect(tiers.ownerEntitlements).toHaveBeenCalledTimes(1);
    expect(tiers.ownerEntitlements).toHaveBeenCalledWith(HIGH);
    expect(reads.shopLogoColumnsOf).toHaveBeenCalledWith(BOARD);
  });

  it("the owner's tier comes from the record alone: no cookie of the visitor's is opened and the stand-in's question is never asked", async () => {
    expect(await readShopLogo(BOARD)).toEqual(WIDE);
    expect(cookies).not.toHaveBeenCalled();
    expect(tiers.standInEntitlements).not.toHaveBeenCalled();
  });

  it("switched off: the tier is not even looked at and the logo is never read", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(HIGH, { brandInShop: false }));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("no logo: the tier is not even looked at and the logo columns are never read", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(HIGH, { brandInShop: true, hasLogo: false }));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it.each<[string, AccountRecord]>([
    ["no record at all", NO_RECORD],
    ["a grant on the low tier", LOW],
    ["a high-tier grant whose end date has passed", { grantTier: "high", grantEndsAt: new Date(Date.now() - 60_000) }],
    ["tier text the table does not know (HIGH in capitals)", { grantTier: "HIGH", grantEndsAt: null }],
    ["tier text the table does not know (the old word pro)", { grantTier: "pro", grantEndsAt: null }],
    ["an empty tier text", { grantTier: "", grantEndsAt: null }],
  ])("today's site (the go-live switch off), an owner with %s: null, and the logo columns are never read (Phase 19 D-05)", async (_, record) => {
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(record));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(tiers.ownerEntitlements).toHaveBeenCalledWith(record);
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("a high-tier grant whose end date is still ahead: the logo", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith({ grantTier: "high", grantEndsAt: new Date(Date.now() + 86_400_000) }));
    expect(await readShopLogo(BOARD)).toEqual(WIDE);
  });

  it("with the new tiers on, a low-tier owner shows no logo and a high-tier owner shows theirs", async () => {
    settings({ live: "1" });
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(LOW));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(HIGH));
    expect(await readShopLogo(BOARD)).toEqual(WIDE);
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(NO_RECORD));
    expect(await readShopLogo(BOARD)).toBeNull();
  });

  it.each<[string, AccountRecord]>([
    ["no record at all", NO_RECORD],
    ["a grant on the low tier", LOW],
    ["a high-tier grant whose end date has passed", { grantTier: "high", grantEndsAt: new Date(Date.now() - 60_000) }],
  ])("the interim state (Phase 26, D-11), an owner with %s: the logo shows, as for every signed-in shaper until charging starts", async (_, record) => {
    settings({ live: "interim" });
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(record));
    expect(await readShopLogo(BOARD)).toEqual(WIDE);
    expect(tiers.ownerEntitlements).toHaveBeenCalledWith(record);
    expect(reads.shopLogoColumnsOf).toHaveBeenCalledWith(BOARD);
    // The visitor here is signed out (this file's session has no account id): the owner is the one who counts.
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the interim state still honours the owner's own switch and a missing logo: neither shows one", async () => {
    settings({ live: "interim" });
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(NO_RECORD, { brandInShop: false }));
    expect(await readShopLogo(BOARD)).toBeNull();
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(NO_RECORD, { brandInShop: true, hasLogo: false }));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("the interim setting on a Preview deployment is off: an owner with no record shows no logo", async () => {
    settings({ live: "interim", vercelEnv: "preview" });
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(NO_RECORD));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("the logo columns' read failing: null, and one log line that never names the owner", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    reads.shopLogoColumnsOf.mockRejectedValue(Object.assign(new Error(`could not read ${OWNER}`), { name: "NeonDbError" }));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain(OWNER);
    log.mockRestore();
  });

  it("the database failing: null, and the same single log line that never names the owner", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    reads.shopLogoOwnerOf.mockRejectedValue(new Error(`connection refused while reading ${OWNER}`));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain(OWNER);
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("a stored picture the allow-list refuses: null", async () => {
    const body = WIDE.src.slice("data:image/png;base64,".length);
    reads.shopLogoColumnsOf.mockResolvedValue({ src: `data:image/svg+xml;base64,${body}`, width: WIDE.width, height: WIDE.height });
    expect(await readShopLogo(BOARD)).toBeNull();
    reads.shopLogoColumnsOf.mockResolvedValue({ src: WIDE.src, width: WIDE.width + 1, height: WIDE.height });
    expect(await readShopLogo(BOARD)).toBeNull();
  });

  it("a board that is not public (or hidden, or gone): null with no tier looked at", async () => {
    reads.shopLogoOwnerOf.mockResolvedValue(null);
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
  });

  it("an id that is neither a uuid nor taken by the stand-in: null with no read at all", async () => {
    for (const id of ["stand-in-shop-01", "'; drop table models; --", "", "not-a-uuid"]) {
      expect(await readShopLogo(id)).toBeNull();
    }
    expect(reads.shopLogoOwnerOf).not.toHaveBeenCalled();
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
  });
});

describe("the visitor's dev picker never changes another account's tier (T-25-18, D-07)", () => {
  it("the picker set to Free, looking at a high-tier owner's board: still the logo", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(HIGH));
    expect(await readShopLogo(BOARD)).toEqual(WIDE);
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the picker set to High, looking at a free owner's board: still no logo, and its columns are never read", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high" };
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(NO_RECORD));
    expect(await readShopLogo(BOARD)).toBeNull();
    expect(reads.shopLogoColumnsOf).not.toHaveBeenCalled();
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the picker set to the low tier with the new tiers on changes nothing either way", async () => {
    settings({ picker: "1", live: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "low" };
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(HIGH));
    expect(await readShopLogo(BOARD)).toEqual(WIDE);
    reads.shopLogoOwnerOf.mockResolvedValue(ownerWith(LOW));
    expect(await readShopLogo(BOARD)).toBeNull();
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

  it("a stand-in board that is somebody else's answers its own made-up owner, whoever the viewer plays and whatever the picker says", async () => {
    settings({ picker: "1", brandStandIn: "1" });
    for (const view of ["free", "high"]) {
      jar.values = { [TIER_VIEW_COOKIE]: view };
      for (const choice of ["free", "pro", "founder", null] as const) {
        standIn.shopStandInForRequest.mockResolvedValue({ choice, state: state([]), session: "s" });
        // `stand-in-shop-02` is a Pro owner with a logo; `stand-in-shop-06` a lapsed one whose logo is kept, not shown.
        await expect(readShopLogo(FISH), `${view} ${choice}`).resolves.not.toBeNull();
        await expect(readShopLogo("stand-in-shop-06"), `${view} ${choice}`).resolves.toBeNull();
      }
    }
    expect(tiers.standInEntitlements).not.toHaveBeenCalled();
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
  });
});

describe("the stand-in viewer's own board follows the viewer, decided by the one reader (D-04, D-07)", () => {
  const state = () => ({ ratings: new Map(), hidden: new Set<string>(), blanked: new Set<string>() });
  const OWN = standInRowsFor("pro", state()).find((row) => row.own === true)!.id;

  /** The Shop stand-in plays this viewer, and the brand stand-in hands them the wide paper logo. */
  function play(choice: ShopStandInChoice, cookieJar: Record<string, string> = {}) {
    standIn.shopStandInForRequest.mockResolvedValue({ choice, state: state(), session: "s" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide", ...cookieJar };
  }

  it("the stand-in has a board of the viewer's own to ask about", () => {
    expect(OWN).toMatch(/^stand-in-shop-\d+$/);
  });

  it.each<[ShopStandInChoice, boolean]>([
    ["pro", true],
    ["founder", true],
    ["free", false],
  ])("no picker, the viewer plays %s: today's answer (logo shown: %s), asked through the reader with a pretend record", async (choice, shown) => {
    settings({ brandStandIn: "1" });
    play(choice);
    const logo = await readShopLogo(OWN);
    if (shown) expect(logo).toEqual(WIDE);
    else expect(logo).toBeNull();
    expect(tiers.standInEntitlements).toHaveBeenCalledTimes(1);
    expect(tiers.standInEntitlements).toHaveBeenCalledWith(shown);
    expect(tiers.ownerEntitlements).not.toHaveBeenCalled();
    expect(reads.shopLogoOwnerOf).not.toHaveBeenCalled();
  });

  it("the dev picker set to Free hides a pro viewer's own logo: it is the viewer's own tier being asked", async () => {
    settings({ brandStandIn: "1", picker: "1" });
    play("pro", { [TIER_VIEW_COOKIE]: "free" });
    expect(await readShopLogo(OWN)).toBeNull();
    play("founder", { [TIER_VIEW_COOKIE]: "low" });
    expect(await readShopLogo(OWN)).toBeNull();
  });

  it("the dev picker set to High shows a free viewer's own logo", async () => {
    settings({ brandStandIn: "1", picker: "1" });
    play("free", { [TIER_VIEW_COOKIE]: "high" });
    expect(await readShopLogo(OWN)).toEqual(WIDE);
  });

  it("the picker's cookie counts for nothing without the picker's own setting", async () => {
    settings({ brandStandIn: "1" });
    play("pro", { [TIER_VIEW_COOKIE]: "free" });
    expect(await readShopLogo(OWN)).toEqual(WIDE);
    play("free", { [TIER_VIEW_COOKIE]: "high" });
    expect(await readShopLogo(OWN)).toBeNull();
  });

  it("a pro viewer with no paper logo shows none", async () => {
    settings({ brandStandIn: "1" });
    play("pro", { [BRAND_STAND_IN_COOKIE]: "lines-only" });
    expect(await readShopLogo(OWN)).toBeNull();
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

  it("lib/shop-logo-server.ts has no way to ask Clerk: it imports nothing of Clerk's and names no account metadata", () => {
    const source = stripComments(readFileSync(join(REPO_ROOT, "lib/shop-logo-server.ts"), "utf8"));
    expect(source).not.toMatch(/@clerk\//);
    expect(source).not.toMatch(/\bclerkClient\b|\bgetUser\b|\bpublicMetadata\b|\bsessionClaims\b/);
    expect(source).toMatch(/ownerEntitlements\(\s*owner\.record\s*\)\s*\.has\(\s*"shop-logo"\s*\)/);
  });

  it("lib/shop/shop-logo.ts, the logo's pure rules, reads no account metadata and imports no premium reader", () => {
    const source = stripComments(readFileSync(join(REPO_ROOT, "lib/shop/shop-logo.ts"), "utf8"));
    expect(source).not.toMatch(/\bpublicMetadata\b|\bisPremiumClaims\b|\bownerIsPremium\b/);
    expect(source).not.toMatch(/from\s+["'][^"']*\/premium["']/);
  });
});
