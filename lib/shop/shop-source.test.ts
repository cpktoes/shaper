import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { shopCardsFromRows } from "./shop-board";
import { SHOP_SHELF_SIZE } from "./paging";
import { SHOP_COPY } from "./shop-copy";
import { standInShopRows } from "./shop-stand-in";
import { SHOP_WIRE_EDGE } from "./wire-look";

/**
 * The Community Board Shop's source contract (Phase 21, 21-08). The rules the Shop promised, written down as tests that read
 * the real files — in the idiom of `lib/units-isolation.test.ts`, `lib/models/rack-stand-in.test.ts` and
 * `components/brand/brand-source.test.ts`: strip comments (so a doc comment can never trip an assertion), then check one
 * structural property. The forbidden things are named only here.
 *
 * Every importer list and allow-list below was filled from the tree at test-writing time (2026-12-12, by a scratch script
 * that resolves every import specifier to a repository file) and pasted once. A new importer fails its test BY NAME, so the
 * person adding it has to read why the list exists before extending it.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8");
}

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);

/** Every `.ts`/`.tsx` file under these folders (relative to the repo root), test and spec files left out, as repo-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path);
      } else if (/\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
function isClientFile(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

/** Every module a file imports (or re-exports from, or imports dynamically), as written, with whether it was `import type`. */
function importsOf(source: string): { specifier: string; typeOnly: boolean }[] {
  const stripped = stripComments(source);
  const found: { specifier: string; typeOnly: boolean }[] = [];
  for (const m of stripped.matchAll(/(?:^|\n)\s*(import|export)(\s+type)?\s[^;]*?from\s+["']([^"']+)["']/g)) {
    found.push({ specifier: m[3], typeOnly: m[1] === "import" && m[2] !== undefined });
  }
  for (const m of stripped.matchAll(/(?:^|\n)\s*import\s+["']([^"']+)["']/g)) found.push({ specifier: m[1], typeOnly: false });
  for (const m of stripped.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) found.push({ specifier: m[1], typeOnly: false });
  return found;
}

/** The repo file an import specifier names (`@/…` or relative), or null for a package or an unresolvable name. */
function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = specifier.slice(2);
  else if (specifier.startsWith(".")) base = normalize(join(dirname(from), specifier));
  else return null;
  for (const candidate of [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(join(REPO_ROOT, candidate))) return candidate;
  }
  return null;
}

/** Every non-test file that imports `target`, repo-relative and sorted, with whether every one of its imports of it is type-only. */
function importersOf(target: string): { file: string; typeOnly: boolean }[] {
  const files = [...sourceFiles("app", "components", "lib", "e2e", "scripts"), "proxy.ts"];
  const out: { file: string; typeOnly: boolean }[] = [];
  for (const file of files) {
    const hits = importsOf(read(file)).filter((entry) => resolveImport(file, entry.specifier) === target);
    if (hits.length > 0) out.push({ file, typeOnly: hits.every((hit) => hit.typeOnly) });
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

/** The folders whose files draw or hand off a Shop screen in the browser's reach (the plan's `SHOP_CLIENT_DIRS`). */
const SHOP_CLIENT_DIRS = ["components/shop", "components/community", "app/shop"];

/**
 * The server-only files (the founder's mark, the Shop's reads and writes, the stand-in's server half, the report limiter, the
 * display-name hand-off, the logo's owner read) and, for each, EXACTLY the non-test files that may import it. A client file
 * importing one of these would carry a role, an owner id or a database read to the browser (T-21-01, T-21-12).
 */
const SHOP_SERVER_FILES: Record<string, string[]> = {
  // `app/page.tsx` is a SERVER component: it reads the founder's mark once and hands the rack one boolean, `canUnhide`
  // (quick 261213-363) — the browser never reads a claim. `lib/entitlements/hand-mark.ts` (Phase 25) takes the role's
  // NAME alone, never the claims reader, so the founder's move script can tell his account apart; nothing in the app
  // imports that file (`lib/entitlements/hand-mark.test.ts`).
  // `lib/plan-choice-asked-server.ts` asks it so that the site's owner is never asked to choose a plan (plan 32-06).
  "lib/founder.ts": ["app/actions/shop.ts", "app/page.tsx", "lib/entitlements/hand-mark.ts", "lib/plan-choice-asked-server.ts", "lib/shop-server.ts"],
  // `components/shop/shop-shelf.tsx` is a SERVER component (no "use client"): the home page's shelf reads on the server.
  "lib/shop-server.ts": ["app/actions/shop-board.ts", "app/shop/page.tsx", "components/shop/shop-shelf.tsx"],
  // `lib/rack-stand-in-server.ts` asks it whether the practice rack's visitor plays the founder (quick 261213-363), so the
  // Shop stand-in's production locks stay the one guard on that cookie.
  "lib/shop-stand-in-server.ts": [
    "app/actions/brand-in-shop.ts",
    "app/actions/shop.ts",
    "lib/rack-stand-in-server.ts",
    "lib/shop-logo-server.ts",
    "lib/shop-server.ts",
  ],
  "lib/shop-report-server.ts": ["app/actions/shop.ts"],
  "lib/community-server.ts": ["app/actions/brand-in-shop.ts", "app/actions/display-name.ts", "app/layout.tsx", "lib/shop-logo-server.ts"],
  // `lib/shop/shop-board.ts`, `lib/shop/shop-stand-in.ts` and the founder's hidden read (`lib/db/shop-hidden-queries.ts`,
  // quick 261213-363) take the row's TYPE only (`import type`), asserted below.
  "lib/db/shop-queries.ts": ["lib/db/shop-hidden-queries.ts", "lib/shop-server.ts", "lib/shop/shop-board.ts", "lib/shop/shop-stand-in.ts"],
  // The founder's read of the boards he hid (quick 261213-363): only the server reads, which call it after the founder check.
  "lib/db/shop-hidden-queries.ts": ["lib/shop-server.ts"],
  // `app/design/actions.ts` asks `shopWriteTargetOf` whether the board a copy started from is really in the Shop (review WR-02).
  "lib/db/shop-writes.ts": ["app/actions/shop.ts", "app/design/actions.ts"],
  "lib/shop-logo-server.ts": ["app/actions/shop-board.ts", "app/actions/shop.ts"],
  "lib/db/shop-logo-queries.ts": ["lib/shop-logo-server.ts"],
};

/** Server components under `components/` that may import a server file, by file: the only ones, and each is asserted not client. */
const SERVER_COMPONENT_IMPORTERS: Record<string, string[]> = {
  "lib/shop-server.ts": ["components/shop/shop-shelf.tsx"],
};

/** Every non-test file that may import the blocked-word checker: the three save paths that refuse a name, and the display-name reader. */
const BLOCKED_WORDS_IMPORTERS = ["app/actions/account.ts", "app/design/actions.ts", "lib/shop/display-name.ts"];

/**
 * The names the Shop's screens may take from `lib/geometry/*`, by module (`GEOMETRY_IMPORTS_ALLOWED`): a function the
 * calculators own, a constant they export, or a type. The Shop draws and words; it never works out a number of its own.
 * Filled from `components/shop`'s own import lines.
 */
const GEOMETRY_IMPORTS_ALLOWED: Record<string, string[]> = {
  bottom: ["BottomBoard", "DEFAULT_BOTTOM", "ResolvedBottom", "resolveBottom"],
  "bottom-side-view": ["SIDE_VIEW_ROOM_ABOVE", "SIDE_VIEW_ROOM_BELOW", "sideProfileRise", "sideViewFrame", "sideViewPaths"],
  "bottom-tile-art": ["bottomTileLine"],
  design: ["DesignSummary", "LIVE_DESIGN_RULES", "designBottomBoard", "designFinPlacement", "designSideProfile"],
  fins: ["FinPlacementResult"],
  outline: ["OutlineGeometry", "buildOutline"],
  "screen-tiles": ["outlineTileArt"],
  "side-profile": ["SideProfileLines", "sideProfileLines"],
  "summary-line": ["formatLengthByWidth"],
  units: ["formatLitres"],
  "wire-view": ["GLIDE_SAMPLE_MS", "WIRE_OPENING", "WireModel", "dragWireTurn", "projectWire", "wireGlideTurn", "wireReleaseVelocity", "wireTurnText"],
};

describe("the Shop's source contract (Phase 21, 21-08)", () => {
  it("1. /shop is not one of the eight screens: NAV_LINKS names no Shop page and the phone menu still counts eight tiles", () => {
    const nav = stripComments(read("components/site-nav.tsx"));
    const links = /export const NAV_LINKS = \[([\s\S]*?)\] as const/.exec(nav);
    expect(links, "NAV_LINKS was not found in components/site-nav.tsx").not.toBeNull();
    expect(links![1]).not.toMatch(/\/shop/);
    expect([...links![1].matchAll(/href:\s*"([^"]+)"/g)].map((m) => m[1])).toEqual([
      "/design/outline",
      "/design/rocker",
      "/design/bottom",
      "/design/rails",
      "/design/volume",
      "/design/fins",
      "/design/summary",
      "/design/3d",
    ]);
    // The browser suite's own count of the ☰ sheet's tiles is still eight.
    expect(read("e2e/helpers/screens.ts")).toContain("toHaveCount(8)");
  });

  it("2. Rule 2: no Shop screen formats a unit on its own (no 25.4, no toFixed(, no toLocaleString()", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(...SHOP_CLIENT_DIRS)) {
      const stripped = stripComments(read(file));
      if (/\b25\.4\b/.test(stripped)) offenders.push(`${file}: 25.4`);
      if (/\.toFixed\s*\(/.test(stripped)) offenders.push(`${file}: toFixed(`);
      if (/\.toLocaleString\s*\(/.test(stripped)) offenders.push(`${file}: toLocaleString(`);
      // A litre rounded by hand (review WT-11): `Math.round(` is allowed (test 3) for what is not a measurement — a wire
      // view's yaw — but never on a line that handles litres or volume, which belong to `formatLitres`.
      if (/Math\.round\s*\([^)]*(?:litre|volume)/i.test(stripped)) offenders.push(`${file}: Math.round( of a litre`);
    }
    expect(offenders, `a Shop screen formats a unit itself: ${offenders.join(", ")}`).toEqual([]);
  });

  it("3. Rule 1: no Shop screen computes geometry — only a few Math calls, and every geometry import is on the allow-list", () => {
    const allowedMath = new Set(["max", "min", "round", "floor", "ceil", "abs"]);
    const offenders: string[] = [];
    for (const file of sourceFiles(...SHOP_CLIENT_DIRS)) {
      const stripped = stripComments(read(file));
      for (const m of stripped.matchAll(/\bMath\.(\w+)/g)) {
        if (!allowedMath.has(m[1])) offenders.push(`${file}: Math.${m[1]}`);
      }
      for (const m of stripped.matchAll(/import\s+(type\s+)?([^;]*?)\s+from\s+["'](?:@\/)?lib\/geometry\/([^"']+)["']/g)) {
        const geometryModule = m[3];
        const clause = m[2].trim();
        if (!clause.startsWith("{")) {
          offenders.push(`${file}: a default or namespace import from lib/geometry/${geometryModule}`);
          continue;
        }
        const names = clause
          .replace(/^\{|\}$/g, "")
          .split(",")
          .map((part) => part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0])
          .filter((name) => name !== "");
        const allowed = GEOMETRY_IMPORTS_ALLOWED[geometryModule];
        if (!allowed) {
          offenders.push(`${file}: lib/geometry/${geometryModule} is not on the allow-list`);
          continue;
        }
        for (const name of names) if (!allowed.includes(name)) offenders.push(`${file}: ${name} from lib/geometry/${geometryModule}`);
      }
    }
    expect(offenders, `a Shop screen does maths or takes a geometry name that is not on the list: ${offenders.join("; ")}`).toEqual([]);
  });

  it("4. the CAD and board-file writers are untouched by the Shop: no Shop file imports lib/export, the one shared chain apart", () => {
    const files = [
      ...sourceFiles("components/shop", "components/community", "app/shop", "lib/shop"),
      ...sourceFiles("lib/db").filter((file) => /^lib\/db\/shop-/.test(file)),
      ...sourceFiles("lib").filter((file) => /^lib\/(?:shop-[^/]+|founder)\.tsx?$/.test(file)),
    ];
    expect(files.length).toBeGreaterThan(30);
    // Phase 26 (D-05): the Shop's wire board and every file the server makes are built by ONE chain,
    // `lib/export/design-surface.ts`, so the two can never draw two different boards. It is not a writer: it turns a
    // board's settings into its surface and nothing more. The wire model is the one Shop file that may take it.
    const SHARED_CHAIN = "lib/export/design-surface.ts";
    const exportsTaken = files.flatMap((file) =>
      importsOf(read(file))
        .filter((entry) => /(?:^|\/)lib\/export(?:\/|$)/.test(entry.specifier))
        .map((entry) => `${file} -> ${resolveImport(file, entry.specifier) ?? entry.specifier}`),
    );
    expect(exportsTaken, `a Shop file imports lib/export: ${exportsTaken.join(", ")}`).toEqual([`lib/shop/shop-wire.ts -> ${SHARED_CHAIN}`]);
    // And no writer can be reached through it: the chain itself imports from lib/geometry and from nowhere else.
    const chainImports = importsOf(read(SHARED_CHAIN)).map((entry) => resolveImport(SHARED_CHAIN, entry.specifier) ?? entry.specifier);
    expect(chainImports.length).toBeGreaterThan(0);
    expect(chainImports.filter((file) => !file.startsWith("lib/geometry/"))).toEqual([]);
  });

  it("5. the blocked-word list never reaches a browser: the checker's importers are exactly the pinned ones, the list's is the checker", () => {
    const importers = importersOf("lib/shop/blocked-words.ts").map((entry) => entry.file);
    expect(importers, "a new file imports lib/shop/blocked-words.ts — read why the list is server-only, then decide").toEqual(
      BLOCKED_WORDS_IMPORTERS,
    );
    expect(importersOf("lib/shop/blocked-words.list.ts").map((entry) => entry.file)).toEqual(["lib/shop/blocked-words.ts"]);
    // And not one of the importers is a client file.
    for (const file of BLOCKED_WORDS_IMPORTERS) expect(isClientFile(read(file)), `${file} is a client file`).toBe(false);
  });

  describe("6. the server files stay on the server (T-21-01, T-21-12)", () => {
    for (const [target, pinned] of Object.entries(SHOP_SERVER_FILES)) {
      it(`${target}: its importers are exactly the pinned ones, none a client file`, () => {
        const importers = importersOf(target);
        expect(
          importers.map((entry) => entry.file),
          `the importers of ${target} changed — a new one must be a server file, and the list below its reason`,
        ).toEqual(pinned);
        for (const { file } of importers) {
          expect(isClientFile(read(file)), `${file} is a client file and imports ${target}`).toBe(false);
        }
        // Under components/ only the named server components may import one (and they are not client files, just checked).
        const allowedUnderComponents = SERVER_COMPONENT_IMPORTERS[target] ?? [];
        const underComponents = importers.map((entry) => entry.file).filter((file) => file.startsWith("components/"));
        expect(underComponents, `a component imports ${target}`).toEqual(allowedUnderComponents);
      });
    }

    it("lib/db/shop-queries.ts is read by lib/shop/* and the founder's hidden read for its row TYPE alone", () => {
      for (const entry of importersOf("lib/db/shop-queries.ts")) {
        if (entry.file.startsWith("lib/shop/") || entry.file === "lib/db/shop-hidden-queries.ts") {
          expect(entry.typeOnly, `${entry.file} imports a value from lib/db/shop-queries.ts`).toBe(true);
        }
      }
    });

    it("the Shop's, the community's and the setup screens' components hold no session claim and no founder reader", () => {
      const offenders: string[] = [];
      for (const file of sourceFiles("components/shop", "components/community", "components/setup")) {
        const stripped = stripComments(read(file));
        if (/\bsessionClaims\b/.test(stripped)) offenders.push(`${file}: sessionClaims`);
        if (/\bisFounderClaims\b/.test(stripped)) offenders.push(`${file}: isFounderClaims`);
      }
      expect(offenders).toEqual([]);
    });
  });

  it("7. the stand-in's rows and cards carry no owner: as JSON they hold no user_, no clerk, no @, no logo (the real query's shape is pinned by lib/db/shop-queries.test.ts)", () => {
    const rows = standInShopRows(51);
    expect(rows).toHaveLength(51);
    const cards = shopCardsFromRows(rows, () => {});
    expect(cards.length).toBe(51);
    for (const [label, value] of [
      ["the rows", rows],
      ["the cards", cards],
    ] as const) {
      const text = JSON.stringify(value);
      expect(text, `${label} carry a user_ id`).not.toMatch(/user_/);
      expect(text, `${label} carry a clerk word`).not.toMatch(/clerk/i);
      expect(text, `${label} carry an @`).not.toContain("@");
      // The maker's logo rides on the opened preview alone (D-33): a shelf or /shop page never holds one.
      expect(text, `${label} carry a picture`).not.toContain("data:image");
      expect(text, `${label} carry a logo`).not.toMatch(/"logo"/);
    }
  });

  it("8. the stars are hand-built glyphs and drawn shapes, never a library icon", () => {
    const rating = stripComments(read("components/shop/rating-row.tsx"));
    expect(rating).toContain("★");
    // The unrated line's empty star lives in the copy, not in a component (sketch 024 drew the card's stars as shapes).
    expect(SHOP_COPY.notRated.startsWith("☆")).toBe(true);
    expect(stripComments(read("lib/shop/shop-copy.ts"))).toContain("☆");
    const offenders = sourceFiles(...SHOP_CLIENT_DIRS).filter((file) =>
      /import\s*\{[^}]*\bStar(?:Icon)?\b[^}]*\}\s*from\s*["']lucide-react["']/.test(stripComments(read(file))),
    );
    expect(offenders, `a Shop file imports a library star: ${offenders.join(", ")}`).toEqual([]);
  });

  it("9. the Copywriting Contract's strings are the strings the Shop shows (21-UI-SPEC.md, typed once)", () => {
    // The contract's own sentences, typed here once. `SHOP_COPY.settings.help` was pinned last, by the orchestrator after 21-08 and
    // 21-11 merged (D-36 shortened it to "Shown with your public boards." while 21-08 was being written).
    expect(SHOP_COPY.settings.help).toBe("Shown with your public boards.");
    expect(SHOP_COPY.heading).toBe("Community Board Shop");
    expect(SHOP_COPY.kicker).toBe("Boards shared by other shapers — open one to look closer, rate it, or make it your own.");
    expect(SHOP_COPY.notRated).toBe("☆ Not rated");
    expect(SHOP_COPY.page.line).toBe("The fifty boards shapers rate highest, fifty to a page.");
    expect(SHOP_COPY.preview.sentence).toBe("Shared by a shaper like you. Take what works, change what doesn't, and pass it on.");
    expect(SHOP_COPY.blockedName).toBe("Pick another name — this one can't be shown in the Shop.");
    expect(SHOP_COPY.saveBox.lead).toBe("Saved boards join the Community Board Shop. Private boards are a premium feature. ");
    expect(SHOP_COPY.saveBox.link).toBe("How the Shop works");
    expect(SHOP_COPY.settings.group).toBe("COMMUNITY");
    // D-37: "makers" became "defaults" at the founder's look, 2026-12-12 — the contract table carries the new line.
    expect(SHOP_COPY.settings.menuSubtitle).toBe("Units, theme, defaults, fit, name, brand");
  });

  it("9b. the rest of the contract's words, typed once, hold too", () => {
    expect(SHOP_COPY.viewAll).toBe("VIEW ALL");
    expect(SHOP_COPY.viewAllLabel).toBe("View all boards in the Community Board Shop");
    expect(SHOP_COPY.empty).toBe("Nothing on the racks yet — the first boards shapers share will stand here.");
    expect(SHOP_COPY.error).toBe("The Shop couldn't be reached just now — try again in a moment.");
    expect(SHOP_COPY.page.title).toBe("Shaper Assistant — Community Board Shop");
    expect(SHOP_COPY.page.back).toBe("Home");
    expect(SHOP_COPY.page.backLabel).toBe("Back to the home page");
    expect(SHOP_COPY.page.previous).toBe("Previous");
    expect(SHOP_COPY.page.next).toBe("Next");
    expect(SHOP_COPY.page.previousLabel).toBe("Previous page");
    expect(SHOP_COPY.page.nextLabel).toBe("Next page");
    expect(SHOP_COPY.page.pagesLabel).toBe("Pages");
    expect(SHOP_COPY.page.pageOf(2, 7)).toBe("Page 2 of 7");
    expect(SHOP_COPY.preview.shapedBy("Salt Line")).toBe("Shaped by Salt Line");
    expect(SHOP_COPY.preview.startedFrom("Fish")).toBe("Started from Fish");
    expect(SHOP_COPY.preview.loadFailed).toBe("Couldn't load the rest of this board — try again.");
    expect(SHOP_COPY.preview.report).toBe("Report Board");
    expect(SHOP_COPY.preview.hide).toBe("Hide from the Shop");
    expect(SHOP_COPY.preview.close).toBe("Close");
    expect(SHOP_COPY.preview.openCopy).toBe("Open as a Copy");
    expect(SHOP_COPY.preview.bottom("ALL FLAT")).toBe("BOTTOM · ALL FLAT");
    expect(SHOP_COPY.rating.rate).toBe("· Rate this board");
    expect(SHOP_COPY.rating.yours(4)).toBe("· Your rating 4");
    expect(SHOP_COPY.rating.own).toBe("· Your board");
    expect(SHOP_COPY.rating.signIn).toBe("Sign in to rate");
    expect(SHOP_COPY.rating.signInTitle).toBe("Sign in to rate boards");
    expect(SHOP_COPY.rating.failed).toBe("Couldn't save your rating — try again.");
    expect(SHOP_COPY.rating.remove).toBe("Remove rating");
    expect(SHOP_COPY.rating.removeFailed).toBe("Couldn't remove your rating — try again.");
    // The Report body is the contract's as amended by D-28: the report never names the reporter.
    expect(SHOP_COPY.report.title).toBe("Report this board?");
    expect(SHOP_COPY.report.body).toBe("Its name and number go to Shaper Assistant, and we'll have a look.");
    expect(SHOP_COPY.report.cancel).toBe("Cancel");
    expect(SHOP_COPY.report.send).toBe("Send Report");
    expect(SHOP_COPY.report.done).toBe("Thanks — we'll have a look.");
    expect(SHOP_COPY.report.failed).toBe("Couldn't send the report — try again.");
    expect(SHOP_COPY.report.tooMany).toBe("You've sent a few reports already — try again in an hour.");
    expect(SHOP_COPY.hide.title("Fish")).toBe('Hide "Fish" from the Shop?');
    expect(SHOP_COPY.hide.body).toBe("It leaves the Shop at once and stays private for its owner.");
    expect(SHOP_COPY.hide.cancel).toBe("Cancel");
    expect(SHOP_COPY.hide.confirm).toBe("Hide Board");
    // The ⋯ menu's row says where the board stands, then what the press does (quick 261226-svh, the founder 2026-12-26).
    expect(SHOP_COPY.rack.makePublic).toBe("Board is private - Make public");
    expect(SHOP_COPY.rack.makePublicDots).toBe("Board is private - Make public…");
    expect(SHOP_COPY.rack.makePrivate).toBe("Board is public - Make private");
    expect(SHOP_COPY.rack.isPublic).toBe("Board is public");
    expect(SHOP_COPY.rack.isPrivate).toBe("Board is private");
    expect(SHOP_COPY.rack.confirmTitle("Fish")).toBe('Make "Fish" public?');
    expect(SHOP_COPY.rack.confirmBody).toBe(
      "It joins the Community Board Shop, where any shaper can see it, rate it and open a copy. It can't be made private again — only deleted.",
    );
    expect(SHOP_COPY.rack.keepPrivate).toBe("Keep Private");
    expect(SHOP_COPY.rack.confirmAction).toBe("Make Public");
    // The rack card's Shop words left its Last touched line for the Shop's mark (quick 261213-fah, sketch 025).
    expect(Object.keys(SHOP_COPY.rack)).not.toContain("captionInShop");
    expect(Object.keys(SHOP_COPY.rack)).not.toContain("captionHidden");
    // Nor does the menu's row say In the Shop any more (quick 261226-svh).
    expect(Object.keys(SHOP_COPY.rack)).not.toContain("inShop");
    // A copy's Started from is its own line under Last touched (quick 261214-kh4), in the preview's own words.
    expect(SHOP_COPY.rack.captionStartedFrom("Fish")).toBe("Started from Fish");
    expect(SHOP_COPY.rack.captionStartedFrom("Fish")).toBe(SHOP_COPY.preview.startedFrom("Fish"));
    // The Shop's mark on the rack card and the design pages (quick 261213-fah, sketch 025, the founder's choice of 2026-12-13).
    expect(SHOP_COPY.mark.public).toBe("In the Shop — anyone can see this board.");
    expect(SHOP_COPY.mark.hidden).toBe("Hidden from the Shop — only you see this.");
    expect(SHOP_COPY.mark.pagePublic).toBe("In the Shop — saving this board updates it there too.");
    expect(SHOP_COPY.mark.pageHidden).toBe("Hidden from the Shop — only you see this board.");
    expect(SHOP_COPY.settings.label).toBe("Display name");
    expect(SHOP_COPY.settings.useBrandName).toBe("Use my brand name");
    expect(SHOP_COPY.openCopyMode.title).toBe("Open a copy of this board?");
    expect(SHOP_COPY.openCopyMode.action).toBe("Discard & Open");
    expect(SHOP_COPY.openCopyMode.verb).toBe("opening this copy");
    // The founder's Unhide (quick 261213-363, the founder's ruling of 2026-12-13).
    expect(SHOP_COPY.rack.unhide).toBe("Unhide");
    expect(SHOP_COPY.preview.unhide).toBe("Unhide");
    expect(SHOP_COPY.hidden.heading).toBe("Hidden boards");
    expect(SHOP_COPY.hidden.lead).toBe(
      "Only you see these. Unhide puts a board back in the Shop, ratings and all — its copies' Started from lines stay blank.",
    );
    expect(SHOP_COPY.hidden.empty).toBe("No boards are hidden.");
    expect(SHOP_COPY.hidden.unhideFailed).toBe("Couldn't unhide this board — try again.");
  });

  it("9c. two preview captions follow sketch 024, not the contract's first draft (the founder's rounds nine and sixteen)", () => {
    // The contract's row reads `SIDE VIEW · 2× HEIGHT`; sketch 024 named the side drawing the rocker and added the 3D, and the
    // founder approved both; on 2026-12-13 he changed the rocker to true height ("For rocker, just show 1x please", quick
    // 261212-w0v). The class draws these in capitals.
    expect(SHOP_COPY.preview.rocker).toBe("Rocker · true height");
    expect(SHOP_COPY.preview.wire).toBe("3D · drag to spin · outline, rocker, rails, bottom and fins at once");
  });

  it("9d. the preview's rocker is drawn at true height (the founder, 2026-12-13: \"For rocker, just show 1x please\")", () => {
    expect(read("components/shop/shop-preview-drawings.tsx")).toContain("export const SHOP_SIDE_FACTOR = 1;");
  });

  it("9e. the shelf's line says the shelf's own size and names View All the way the button reads (quick 261215-s5j, the founder's words of 2026-12-15)", () => {
    expect(SHOP_COPY.shelfLine).toBe("The twenty boards shapers rate highest. View All shows every board.");
    // The sentence's `twenty` IS SHOP_SHELF_SIZE: change the shelf's size or the word and this test fails by name.
    expect(SHOP_SHELF_SIZE).toBe(20);
    // `View All` is the button as it reads (drawn in caps from SHOP_COPY.viewAll), plain words in the sentence.
    expect("View All".toUpperCase()).toBe(SHOP_COPY.viewAll);
    expect(SHOP_COPY.shelfLine).toContain("View All");
  });

  it("9f. the preview's 3D board is edged by the founder's pick: no line, or a faint hairline (quick 261215-s5l)", () => {
    // The founder's ruling of 2026-12-15: the heavy dark outline is gone. He looked at pictures of both edges and chose no
    // line ("Mesh always on (no toggle needed), no outline."); the hairline stays one line away.
    expect(["none", "hairline"]).toContain(SHOP_WIRE_EDGE);
  });

  it("9b. /shop counts the boards and clamps the page BEFORE it runs the page query, so no query runs at a far-off offset (review WR-05)", () => {
    const server = stripComments(read("lib/shop-server.ts"));
    const start = server.indexOf("export async function readShopPage(");
    const body = server.slice(start, server.indexOf("export async function readShopBoard("));
    const count = body.indexOf("countPublicBoards()");
    const clamp = body.indexOf("clampPage(page, total)");
    const list = body.indexOf("listPublicBoards(");
    expect(count).toBeGreaterThan(-1);
    expect(clamp).toBeGreaterThan(count);
    expect(list).toBeGreaterThan(clamp);
    // The offset comes from the clamped page, never from the raw one.
    expect(body).not.toMatch(/\(\s*page\s*-\s*1\s*\)\s*\*/);
    expect(body).not.toMatch(/Promise\.all/);
  });

  it("10. the Shop added no new package: every dependency name is one the phase started with (versions are free to move)", () => {
    // The phase's promise (D-22 and the plan's own list): no new package name. Which version of a package is installed is
    // nobody's business here — an unrelated bump must never fail this — so only NAMES are held, and only additions fail.
    // The names are those of package.json at the phase's base (4c240cce). A new package added later for its own reason is
    // a decision somebody makes: add its name here beside the reason.
    const BASE_DEPENDENCIES = [
      "@base-ui/react", "@clerk/nextjs", "@neondatabase/serverless", "@vercel/analytics", "class-variance-authority", "clsx",
      "drizzle-orm", "jspdf", "lucide-react", "next", "react", "react-dom", "react-markdown", "remark-gfm", "shadcn",
      "tailwind-merge", "three", "tw-animate-css", "zod",
      // Phase 24 (D-13, the founder's ruling of 2026-12-20): Stripe's own SDK, for the paid tiers. Nothing in the Shop uses it,
      // and lib/billing/stripe-isolation.test.ts keeps every page and component from importing it.
      "stripe",
    ];
    const BASE_DEV_DEPENDENCIES = [
      "@playwright/test", "@tailwindcss/postcss", "@types/node", "@types/react", "@types/react-dom", "@types/three", "drizzle-kit",
      "eslint", "eslint-config-next", "tailwindcss", "tsx", "typescript", "vitest",
    ];
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const added = (map: Record<string, string>, known: string[]) => Object.keys(map).filter((name) => !known.includes(name));
    expect(added(pkg.dependencies, BASE_DEPENDENCIES), "a new runtime package: name it in this list with its reason").toEqual([]);
    expect(added(pkg.devDependencies, BASE_DEV_DEPENDENCIES), "a new dev package: name it in this list with its reason").toEqual([]);
  });
});
