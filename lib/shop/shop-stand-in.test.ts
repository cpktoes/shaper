import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { STAND_IN_LONG_NAME } from "@/lib/models/rack-stand-in";
import { parseSnapshot } from "@/lib/models/design-snapshot";
import { LIVE_DESIGN_RULES, designBottomBoard, designFinPlacement, designSideProfile } from "@/lib/geometry/design";
import { resolveBottom, DEFAULT_BOTTOM } from "@/lib/geometry/bottom";
import { bottomTileLine } from "@/lib/geometry/bottom-tile-art";
import { buildOutline } from "@/lib/geometry/outline";
import { inchesToMm } from "@/lib/geometry/units";
import { formatRatingLine, orderForShop } from "./rating";
import { shopCardsFromRows } from "./shop-board";
import {
  SHOP_STAND_IN_BROKEN_ID,
  SHOP_STAND_IN_CHOICES,
  SHOP_STAND_IN_COOKIE,
  SHOP_STAND_IN_ENV,
  SHOP_STAND_IN_LONG_DISPLAY_NAME,
  SHOP_STAND_IN_SIXTY_NAME,
  shopStandInChoice,
  shopStandInEnabled,
  shopStandInIdOf,
  shopStandInViewer,
  standInShopMean,
  standInShopRows,
} from "./shop-stand-in";

describe("the Shop stand-in is dev-only (T-21-03)", () => {
  it("names its flag and cookie", () => {
    expect(SHOP_STAND_IN_ENV).toBe("SHAPER_SHOP_STAND_IN");
    expect(SHOP_STAND_IN_COOKIE).toBe("shaper-shop-stand-in");
    expect(SHOP_STAND_IN_CHOICES).toEqual(["free", "pro", "founder", "empty", "error", "many"]);
  });

  it.each([
    ["development", "1", true],
    ["test", "1", true],
    [undefined, "1", true],
    ["production", "1", false],
    ["development", "true", false],
    ["development", " 1", false],
    ["development", undefined, false],
    ["production", undefined, false],
  ] as const)("NODE_ENV %s with the flag %j is %s", (nodeEnv, flag, enabled) => {
    expect(shopStandInEnabled({ nodeEnv, flag })).toBe(enabled);
  });

  it("reads the cookie's choice, and nothing else", () => {
    for (const choice of SHOP_STAND_IN_CHOICES) expect(shopStandInChoice(choice)).toBe(choice);
    expect(shopStandInChoice(undefined)).toBeNull();
    expect(shopStandInChoice("admin")).toBeNull();
    expect(shopStandInChoice("")).toBeNull();
  });

  it("stands in for a signed-out visitor, a free shaper, a Pro and the founder", () => {
    expect(shopStandInViewer(null)).toMatchObject({ signedIn: false, canHide: false, premium: false, userId: null });
    expect(shopStandInViewer("empty")).toMatchObject({ signedIn: false });
    expect(shopStandInViewer("free")).toMatchObject({ signedIn: true, canHide: false, premium: false });
    expect(shopStandInViewer("pro")).toMatchObject({ signedIn: true, canHide: false, premium: true });
    expect(shopStandInViewer("founder")).toMatchObject({ signedIn: true, canHide: true, premium: true });
  });

  it("reads only its own ids", () => {
    expect(shopStandInIdOf("stand-in-shop-07")).toBe("stand-in-shop-07");
    expect(shopStandInIdOf(SHOP_STAND_IN_BROKEN_ID)).toBe(SHOP_STAND_IN_BROKEN_ID);
    expect(shopStandInIdOf("stand-in-07")).toBeNull();
    expect(shopStandInIdOf("stand-in-shop-'; drop table models")).toBeNull();
    expect(shopStandInIdOf(7)).toBeNull();
  });
});

describe("the twenty stand-in boards", () => {
  const rows = standInShopRows(20);
  const cards = shopCardsFromRows(rows, vi.fn());
  const byName = (name: string) => rows.find((row) => row.name === name);

  it("every count from 1 to 51 parses through shopCardsFromRows with no drop", () => {
    // Each row is built on its own, so the 51 rows hold every row of every smaller count: proving all 51 parse proves
    // every count does, and each count is checked to be exactly a subset of them.
    const log = vi.fn();
    const all = standInShopRows(51);
    expect(shopCardsFromRows(all, log)).toHaveLength(51);
    expect(log).not.toHaveBeenCalled();
    const byId = new Map(all.map((row) => [row.id, JSON.stringify(row)]));
    for (let n = 1; n <= 51; n += 1) {
      const built = standInShopRows(n);
      expect(built).toHaveLength(n);
      for (const row of built) expect(JSON.stringify(row)).toBe(byId.get(row.id));
    }
  }, 60_000);

  it("is deterministic, with unique ids, in the Shop's own order", () => {
    expect(standInShopRows(20)).toEqual(rows);
    expect(new Set(rows.map((row) => row.id)).size).toBe(20);
    expect(orderForShop(rows, standInShopMean(rows, 3.5)).map((row) => row.id)).toEqual(rows.map((row) => row.id));
    const many = standInShopRows(51);
    expect(new Set(many.map((row) => row.id)).size).toBe(51);
    expect(new Set(many.map((row) => row.name)).size).toBe(51);
  });

  it("carries no owner and no account id", () => {
    const text = JSON.stringify(standInShopRows(51));
    expect(text).not.toMatch(/user_/);
    expect(text).not.toMatch(/clerk/i);
  });

  it("holds the boards the Shop is tested with", () => {
    const lengths = cards.map((card) => Math.round(card.outline.length));
    expect(lengths).toContain(Math.round(inchesToMm(48)));
    expect(lengths).toContain(Math.round(inchesToMm(144)));
    expect(cards.some((card) => card.outline.tail.kind === "swallow")).toBe(true);
    expect(cards.some((card) => (card.outline.wings ?? []).length > 0)).toBe(true);
    expect(byName(STAND_IN_LONG_NAME)?.name).toHaveLength(45);
    expect(SHOP_STAND_IN_SIXTY_NAME).toHaveLength(60);
    expect(byName(SHOP_STAND_IN_SIXTY_NAME)).toBeDefined();
    expect(rows.some((row) => row.name.includes("'"))).toBe(true);
    expect(rows.some((row) => row.name.includes('"'))).toBe(true);
    expect(rows.filter((row) => row.ratingCount === 0).length).toBeGreaterThanOrEqual(3);
    expect(rows.some((row) => row.startedFromName !== null)).toBe(true);
    expect(SHOP_STAND_IN_LONG_DISPLAY_NAME).toHaveLength(32);
    expect(rows.some((row) => row.displayName === SHOP_STAND_IN_LONG_DISPLAY_NAME)).toBe(true);
    expect(rows.filter((row) => row.own)).toHaveLength(1);
    expect(rows.some((row) => row.id === SHOP_STAND_IN_BROKEN_ID)).toBe(true);
  });

  it("reads 1,234 ratings, a 4.95 that reads 5.0, and Not rated", () => {
    const lines = rows.map((row) => formatRatingLine(row.ratingAverage, row.ratingCount));
    expect(lines).toContain("★ 5.0 (1,234)");
    expect(lines).toContain("★ 5.0 (20)");
    expect(lines).toContain("☆ Not rated");
  });

  it("one board reads two cuts and six channels from below, and a preset reads all flat", () => {
    const lineOf = (name: string) => {
      const fields = parseSnapshot(byName(name)!.snapshot);
      const board = designBottomBoard(
        fields.outline,
        buildOutline(fields.outline),
        designSideProfile(fields, LIVE_DESIGN_RULES),
        designFinPlacement(fields),
      );
      return bottomTileLine(resolveBottom(fields.bottom ?? DEFAULT_BOTTOM, board));
    };
    expect(lineOf("Channel Bottom Thruster")).toBe("2 cuts · 6 channels");
    expect(lineOf("Fish")).toBe("All flat");
  });
});

describe("boundary: the Shop stand-in stays on the server and off the live site", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    });
  }

  it("lib/shop-stand-in-server.ts reads the literal process.env.NODE_ENV, the form Next inlines in a real build", () => {
    const source = readFileSync(join(REPO_ROOT, "lib/shop-stand-in-server.ts"), "utf8");
    expect(source).toContain("nodeEnv: process.env.NODE_ENV");
    expect(source).toContain("flag: process.env.SHAPER_SHOP_STAND_IN");
    expect(source).not.toMatch(/const\s+\w+\s*=\s*process\.env\.NODE_ENV/);
  });

  it("nothing under components/ imports lib/shop-stand-in-server.ts or the database reads", () => {
    const offenders = sourceFiles(join(REPO_ROOT, "components")).filter((file) =>
      /from\s+["'][^"']*(shop-stand-in-server|shop-queries)["']/.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("no browser component imports lib/shop-server.ts (only the shelf, a Server Component, reads through it)", () => {
    const offenders = sourceFiles(join(REPO_ROOT, "components")).filter((file) => {
      const source = readFileSync(file, "utf8");
      return /^["']use client["']/.test(source.trimStart()) && /from\s+["'][^"']*shop-server["']/.test(source);
    });
    expect(offenders).toEqual([]);
  });

  it("only lib/shop-server.ts imports it", () => {
    const importers = [...sourceFiles(join(REPO_ROOT, "app")), ...sourceFiles(join(REPO_ROOT, "lib"))]
      .filter((file) => /from\s+["'][^"']*shop-stand-in-server["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"))
      .sort();
    expect(importers).toEqual(["lib/shop-server.ts"]);
  });

  it("only playwright.config.ts sets the flag", () => {
    const config = readFileSync(join(REPO_ROOT, "playwright.config.ts"), "utf8");
    expect(config).toMatch(/SHAPER_SHOP_STAND_IN:\s*"1"/);
    const setters = [...sourceFiles(join(REPO_ROOT, "app")), ...sourceFiles(join(REPO_ROOT, "lib")), ...sourceFiles(join(REPO_ROOT, "components"))]
      .filter((file) => /SHAPER_SHOP_STAND_IN\s*[:=]\s*["']1["']/.test(readFileSync(file, "utf8")));
    expect(setters).toEqual([]);
  });
});
