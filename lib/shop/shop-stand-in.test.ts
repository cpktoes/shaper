import { existsSync, readdirSync, readFileSync } from "node:fs";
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
import type { ShopRow } from "@/lib/db/shop-queries";
import {
  EMPTY_SHOP_STAND_IN_STATE,
  SHOP_STAND_IN_FLAKY_ID,
  SHOP_STAND_IN_SESSION_COOKIE,
  applyStandInState,
  foldRating,
  shopStandInSession,
  standInHiddenRowsFor,
  standInRowsFor,
  standInStartedFromId,
  type ShopStandInState,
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
  standInShopRows,
  SHOP_STAND_IN_COUNT,
  SHOP_STAND_IN_LOGOS,
  shopStandInLogoBoardId,
  type ShopStandInLogoCase,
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
    expect(orderForShop(rows).map((row) => row.id)).toEqual(rows.map((row) => row.id));
    const many = standInShopRows(51);
    expect(new Set(many.map((row) => row.id)).size).toBe(51);
    expect(new Set(many.map((row) => row.name)).size).toBe(51);
  });

  it("the shelf reads as the live Shop would: same stars with more ratings first, a middling 3.5 underneath (quick 261214-kh3)", () => {
    // Under the old live average (4.94 over these rows) Winged Step-Up stood above Log 9'4" and My Daily Driver above
    // Longboard 12'0", so this pin fails if an average of the Shop's ratings ever comes back into the order.
    expect(rows.map((row) => row.name)).toEqual([
      STAND_IN_LONG_NAME,
      "Mid-length",
      "Channel Bottom Thruster",
      `Shortboard 6'0"`,
      `Noserider 8'8"`,
      "Fish",
      `Log 9'4"`,
      `Longboard 12'0"`,
      "Groveler Fish",
      "Winged Step-Up",
      `Twin Fish 5'8"`,
      "My Daily Driver",
      `Step-Up 6'6"`,
      `Egg 8'0"`,
      `Grom Stick 4'0"`,
      SHOP_STAND_IN_SIXTY_NAME,
      "Keel Twin",
      `Point Break Mid 7'8"`,
      `Summer Board 6'2"`,
      "Longboard",
    ]);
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

describe("the stand-in's logo cases (21-10, D-30 to D-32)", () => {
  const CASES: ShopStandInLogoCase[] = ["shown", "alone", "widest", "lapsed", "off", "free"];
  // The board each entry's comment names: a shifted recipe fails here loudly, never quietly moves a case.
  const NAMED: Record<ShopStandInLogoCase, string> = {
    shown: `Shortboard 6'0"`,
    alone: "Fish",
    widest: `Longboard 12'0"`,
    free: "Winged Step-Up",
    lapsed: "Channel Bottom Thruster",
    off: "Mid-length",
  };
  const rows = standInShopRows(SHOP_STAND_IN_COUNT);

  it("every case appears exactly once, and shopStandInLogoBoardId answers it", () => {
    const cases = Object.values(SHOP_STAND_IN_LOGOS).map((entry) => entry.case).sort();
    expect(cases).toEqual([...CASES].sort());
    for (const c of CASES) expect(SHOP_STAND_IN_LOGOS[shopStandInLogoBoardId(c)].case).toBe(c);
  });

  it("each keyed board is the one its comment names, on the shelf", () => {
    for (const c of CASES) {
      const row = rows.find((r) => r.id === shopStandInLogoBoardId(c));
      expect(row?.name, c).toBe(NAMED[c]);
      expect(row?.own, c).toBe(false);
    }
  });

  it("shown and widest have a display name, widest the longest; alone has none", () => {
    const named = (c: ShopStandInLogoCase) => rows.find((r) => r.id === shopStandInLogoBoardId(c))!.displayName;
    expect(named("shown")).not.toBeNull();
    expect(named("widest")).toBe(SHOP_STAND_IN_LONG_DISPLAY_NAME);
    expect(named("alone")).toBeNull();
    const longest = Math.max(...rows.map((r) => r.displayName?.length ?? 0));
    expect(named("widest")!.length).toBe(longest);
  });

  it("each case's owner is what its name says", () => {
    const entry = (c: ShopStandInLogoCase) => SHOP_STAND_IN_LOGOS[shopStandInLogoBoardId(c)];
    for (const c of ["shown", "alone", "widest"] as const) {
      expect(entry(c)).toMatchObject({ premium: true, brandInShop: true });
      expect(entry(c).logo).not.toBeNull();
    }
    expect(entry("shown").logo).toBe("wide");
    expect(entry("alone").logo).toBe("tall");
    expect(entry("widest").logo).toBe("veryWide");
    expect(entry("lapsed")).toMatchObject({ premium: false, logo: "wide", brandInShop: true });
    expect(entry("off")).toMatchObject({ premium: true, logo: "wide", brandInShop: false });
    expect(entry("free")).toMatchObject({ premium: false, logo: null });
  });
});

describe("a session's stand-in writes (21-03): stars, hidden boards and the flaky card", () => {
  const rows = standInRowsFor("pro");
  const byName = (list: readonly ShopRow[], name: string) => list.find((row) => row.name === name)!;
  // `blanked` defaults to the hidden boards, as a hide sets both — so every case written before the Unhide keeps its meaning.
  const state = (ratings: [string, number][] = [], hidden: string[] = [], blanked: string[] = hidden): ShopStandInState => ({
    ratings: new Map(ratings),
    hidden: new Set(hidden),
    blanked: new Set(blanked),
  });

  it("holds a flaky card that opens like any other, and a session id that is its own or the shared one", () => {
    expect(rows.some((row) => row.id === SHOP_STAND_IN_FLAKY_ID)).toBe(true);
    expect(shopStandInIdOf(SHOP_STAND_IN_FLAKY_ID)).toBe(SHOP_STAND_IN_FLAKY_ID);
    expect(SHOP_STAND_IN_SESSION_COOKIE).toBe("shaper-shop-stand-in-session");
    expect(shopStandInSession("abc-123_X")).toBe("abc-123_X");
    expect(shopStandInSession(undefined)).toBe("shared");
    expect(shopStandInSession("no spaces; please")).toBe("shared");
  });

  it("with nothing written, the rows are the fixture's own", () => {
    expect(standInRowsFor("pro", EMPTY_SHOP_STAND_IN_STATE)).toEqual(rows);
    expect(standInRowsFor(null).filter((row) => row.own)).toHaveLength(0);
    expect(rows.filter((row) => row.own)).toHaveLength(1);
  });

  it("a session's rating sets myStars and folds into the fixture's own figures by the plain mean", () => {
    const before = byName(rows, `Shortboard 6'0"`);
    const after = byName(applyStandInState(rows, state([[before.id, 4]]), 20), `Shortboard 6'0"`);
    const sum = before.ratingAverage! * before.ratingCount + 4;
    expect(after.myStars).toBe(4);
    expect(after.ratingCount).toBe(before.ratingCount + 1);
    expect(after.ratingAverage).toBeCloseTo(sum / (before.ratingCount + 1), 12);
    expect(formatRatingLine(after.ratingAverage, after.ratingCount)).toBe(
      formatRatingLine(sum / (before.ratingCount + 1), before.ratingCount + 1),
    );
  });

  it("a second rating replaces the first; an unrated board's first rating is the rating itself", () => {
    const shortboard = byName(rows, `Shortboard 6'0"`);
    const twice = byName(applyStandInState(rows, state([[shortboard.id, 2]]), 20), shortboard.name);
    expect(twice.ratingCount).toBe(shortboard.ratingCount + 1);
    expect(twice.ratingAverage).toBeCloseTo((shortboard.ratingAverage! * shortboard.ratingCount + 2) / (shortboard.ratingCount + 1), 12);
    const grom = byName(rows, `Grom Stick 4'0"`);
    expect(grom.ratingCount).toBe(0);
    const rated = byName(applyStandInState(rows, state([[grom.id, 5]]), 20), grom.name);
    expect(rated).toMatchObject({ myStars: 5, ratingAverage: 5, ratingCount: 1 });
    expect(foldRating(null, 0, 3)).toEqual({ ratingAverage: 3, ratingCount: 1 });
  });

  it("never rates the reader's own board", () => {
    const own = rows.find((row) => row.own)!;
    const after = applyStandInState(rows, state([[own.id, 5]]), 20).find((row) => row.id === own.id)!;
    expect(after).toEqual(own);
  });

  it("the Shop's order follows the new figures", () => {
    const grom = byName(rows, `Grom Stick 4'0"`);
    const after = applyStandInState(rows, state([[grom.id, 5]]), 20);
    expect(after.map((row) => row.id)).toEqual(orderForShop(after).map((row) => row.id));
    expect(after.findIndex((row) => row.id === grom.id)).toBeLessThan(rows.findIndex((row) => row.id === grom.id));
  });

  it("a hidden board is gone, and its copy's Started from line goes blank (D-27)", () => {
    const fish = byName(rows, "Fish");
    const keel = byName(rows, "Keel Twin");
    expect(keel.startedFromName).toBe("Fish");
    expect(standInStartedFromId(keel.id, 20)).toBe(fish.id);
    const after = applyStandInState(rows, state([], [fish.id]), 20);
    expect(after.some((row) => row.id === fish.id)).toBe(false);
    expect(after).toHaveLength(19);
    expect(byName(after, "Keel Twin").startedFromName).toBeNull();
    // Hiding any other board leaves the copy's line.
    expect(byName(applyStandInState(rows, state([], [byName(rows, "Mid-length").id]), 20), "Keel Twin").startedFromName).toBe("Fish");
  });

  it("hide then Unhide brings the board back with the same figures and the session's own stars (quick 261213-363)", () => {
    const fish = byName(rows, "Fish");
    const rated = byName(standInRowsFor("founder", state([[fish.id, 5]])), "Fish");
    expect(rated.myStars).toBe(5);
    // Hidden: gone from the Shop. Unhidden (hidden no more, blanked kept): back with the very same figures.
    expect(standInRowsFor("founder", state([[fish.id, 5]], [fish.id])).some((row) => row.id === fish.id)).toBe(false);
    const back = byName(standInRowsFor("founder", state([[fish.id, 5]], [], [fish.id])), "Fish");
    expect(back).toEqual(rated);
  });

  it("a copy that started from a hidden board keeps its blank Started from after the Unhide (D-27 is one-way)", () => {
    const fish = byName(rows, "Fish");
    const after = standInRowsFor("founder", state([], [], [fish.id]));
    expect(after.some((row) => row.id === fish.id)).toBe(true);
    expect(byName(after, "Keel Twin").startedFromName).toBeNull();
  });

  it("the Hidden boards are the founder's alone: none for every other cookie, whatever the session hid", () => {
    const fish = byName(rows, "Fish");
    const hid = state([], [fish.id]);
    expect(standInHiddenRowsFor(null, hid)).toEqual([]);
    for (const choice of ["free", "pro", "empty", "error", "many"] as const) expect(standInHiddenRowsFor(choice, hid), choice).toEqual([]);
    expect(standInHiddenRowsFor("founder", EMPTY_SHOP_STAND_IN_STATE)).toEqual([]);
  });

  it("for the founder they are the session's hidden boards, newest-hidden first, with their figures and his own stars", () => {
    const fish = byName(rows, "Fish");
    const mid = byName(rows, "Mid-length");
    const keel = byName(rows, "Keel Twin");
    // Fish was hidden first and Mid-length after it; Keel Twin (a copy of Fish) last, so its line reads blank.
    const hidden = standInHiddenRowsFor("founder", state([[fish.id, 5]], [fish.id, mid.id, keel.id]));
    expect(hidden.map((row) => row.name)).toEqual(["Keel Twin", "Mid-length", "Fish"]);
    const founderFish = byName(standInRowsFor("founder", state([[fish.id, 5]])), "Fish");
    expect(byName(hidden, "Fish")).toEqual(founderFish);
    expect(byName(hidden, "Fish")).toMatchObject({ myStars: 5, ...foldRating(fish.ratingAverage, fish.ratingCount, 5) });
    expect(byName(hidden, "Mid-length")).toMatchObject({ ratingAverage: mid.ratingAverage, ratingCount: mid.ratingCount });
    expect(byName(hidden, "Keel Twin").startedFromName).toBeNull();
    // The founder's own board, hidden, still reads as his own.
    const own = rows.find((row) => row.own)!;
    expect(standInHiddenRowsFor("founder", state([], [own.id]))[0].own).toBe(true);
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

  /** Every file under `dir` whose name matches, skipping dependency and build folders; none when the folder is absent. */
  function filesUnder(dir: string, pattern: RegExp): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "test-results") return [];
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return filesUnder(full, pattern);
      return pattern.test(entry.name) ? [full] : [];
    });
  }

  // Every server file that decides, on a request, whether a Shop stand-in is on (review WT-04): the Shop's own reads and
  // writes, the community hand-off (the signed-in shaper the cookie plays), and the logo reader (the brand stand-in's flag
  // beside the same NODE_ENV). Each must pass the LITERAL property accesses Next inlines at build time — never `const env =
  // process.env` or a destructure, which a production build cannot replace.
  it.each(["lib/shop-stand-in-server.ts", "lib/community-server.ts", "lib/shop-logo-server.ts"])(
    "%s reads the literal process.env.NODE_ENV, the form Next inlines in a real build",
    (file) => {
      const source = readFileSync(join(REPO_ROOT, file), "utf8");
      expect(source, file).toContain("nodeEnv: process.env.NODE_ENV");
      expect(source, file).toMatch(/flag: process\.env\.SHAPER_(?:SHOP|BRAND)_STAND_IN/);
      expect(source, file).not.toMatch(/const\s+\w+\s*=\s*process\.env\.NODE_ENV/);
      // No hoisted copy of the whole environment, no destructuring out of it.
      expect(source, file).not.toMatch(/=\s*process\.env\s*[;,)\n]/);
      expect(source, file).not.toMatch(/\}\s*=\s*process\.env\b/);
    },
  );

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

  it("only lib/shop-server.ts (the reads), app/actions/shop.ts (the writes, 21-03), lib/shop-logo-server.ts (the maker's logo, 21-10), app/actions/brand-in-shop.ts (its switch, 21-10) and lib/rack-stand-in-server.ts (the practice rack's founder, quick 261213-363) import it", () => {
    const importers = [...sourceFiles(join(REPO_ROOT, "app")), ...sourceFiles(join(REPO_ROOT, "lib"))]
      .filter((file) => /from\s+["'][^"']*shop-stand-in-server["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"))
      .sort();
    expect(importers).toEqual([
      "app/actions/brand-in-shop.ts",
      "app/actions/shop.ts",
      "lib/rack-stand-in-server.ts",
      "lib/shop-logo-server.ts",
      "lib/shop-server.ts",
    ]);
  });

  it("only playwright.config.ts sets the flag — not the app, the libraries, the scripts, the specs, the root configs or the workflows", () => {
    const config = readFileSync(join(REPO_ROOT, "playwright.config.ts"), "utf8");
    expect(config).toMatch(/SHAPER_SHOP_STAND_IN:\s*"1"/);
    // Where an environment variable is actually set: code, scripts, the package's own script lines, the root configs and
    // CI workflow folders (review WT-04). `playwright.config.ts` is the one allowed setter. The flag assigned to 1 in a
    // command line, an object or a workflow file all count, quoted or not.
    const exists = (path: string) => existsSync(join(REPO_ROOT, path));
    const rootFiles = ["next.config.ts", "package.json", "vercel.json", "drizzle.config.ts", "vitest.config.ts", "playwright.prod.config.ts", "proxy.ts"]
      .filter(exists)
      .map((file) => join(REPO_ROOT, file));
    const workflowFiles = [".github", "workflows"]
      .filter(exists)
      .flatMap((dir) => filesUnder(join(REPO_ROOT, dir), /\.(ya?ml|json|sh|mjs|cjs|js|ts)$/));
    const setters = [
      ...sourceFiles(join(REPO_ROOT, "app")),
      ...sourceFiles(join(REPO_ROOT, "lib")),
      ...sourceFiles(join(REPO_ROOT, "components")),
      ...filesUnder(join(REPO_ROOT, "scripts"), /\.(ts|tsx|mjs|cjs|js|sh)$/),
      ...filesUnder(join(REPO_ROOT, "e2e"), /\.(ts|tsx)$/),
      ...rootFiles,
      ...workflowFiles,
    ]
      .filter((file) => /SHAPER_SHOP_STAND_IN\s*[:=]\s*["']?1\b/.test(readFileSync(file, "utf8")))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"));
    expect(setters).toEqual([]);
  });
});
