import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The brand's privacy and weight rules, pinned on the source (Phase 19, R1, R5; T-19-02, T-19-04). Source-contract tests in
 * the idiom of `lib/db/ownership.test.ts` and `lib/units-isolation.test.ts`: read the real files, strip comments (so a doc
 * comment can never trip an assertion), and check a structural property. The forbidden words are named only here.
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

/** Every `.ts`/`.tsx` source file under these folders, test files left out, as repository-relative paths. */
function sourceFiles(...folders: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path);
      } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out;
}

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
function isClientFile(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

/** Every module a file imports (or re-exports from), as written. */
function importsOf(source: string): string[] {
  const stripped = stripComments(source);
  return [...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']/g), ...stripped.matchAll(/(?:^|\n)\s*import\s+["']([^"']+)["']/g)].map(
    (m) => m[1],
  );
}

const BROWSER_STORAGE = /\b(?:localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/;
const PUBLIC_METADATA = /\bpublicMetadata\b|\bpublic_metadata\b/;
const METADATA_WRITE = /\bupdateUserMetadata\b|\bupdateUser\s*\(|\bunsafeMetadata\b|\bprivateMetadata\b/;

describe("the brand keeps nothing in the browser (R1, T-19-04)", () => {
  it("the brand provider and every file under components/brand/ use no web storage and no document cookie", () => {
    const files = ["components/brand-provider.tsx", ...sourceFiles("components/brand")];
    for (const file of files) expect(stripComments(read(file)), file).not.toMatch(BROWSER_STORAGE);
  });
});

describe("the provider keeps what the server keeps (code review IN-08)", () => {
  it("the provider keeps a typed line through keptBrandLine before applying or sending it", () => {
    expect(stripComments(read("components/brand-provider.tsx"))).toMatch(/const setBrandLine = useCallback\([\s\S]*?keptBrandLine\(key, value\)/);
  });
});

describe("premium is decided on the server only (R5, D-05, T-19-02)", () => {
  it("no browser file imports the server's tier file or reads the account's public metadata", () => {
    const clientFiles = sourceFiles("app", "components").filter((file) => isClientFile(read(file)));
    expect(clientFiles.length).toBeGreaterThan(10);
    for (const file of clientFiles) {
      const source = read(file);
      expect(importsOf(source).filter((spec) => /(?:^|\/)lib\/entitlements-server$|^@\/lib\/entitlements-server$/.test(spec)), file).toEqual([]);
      expect(stripComments(source), file).not.toMatch(PUBLIC_METADATA);
    }
  });

  it("the server's brand handoff is reached from no component", () => {
    for (const file of sourceFiles("components")) {
      expect(importsOf(read(file)).filter((spec) => /brand-server$/.test(spec)), file).toEqual([]);
    }
  });

  it("the tier table and the early users' dates import nothing, and the reader imports only those two (Phase 30)", () => {
    expect(importsOf(read("lib/entitlements/tier-table.ts"))).toEqual([]);
    expect(importsOf(read("lib/entitlements/founding.ts"))).toEqual([]);
    expect([...new Set(importsOf(read("lib/entitlements/reader.ts")))].sort()).toEqual(["./founding", "./tier-table"]);
  });
});

describe("the brand is never put in Clerk metadata (R1)", () => {
  it("no source file under app/, lib/ or components/ writes a user's metadata", () => {
    for (const file of sourceFiles("app", "lib", "components")) {
      expect(stripComments(read(file)), file).not.toMatch(METADATA_WRITE);
    }
  });
});

describe("the brand block stays light (UI-SPEC § 8)", () => {
  it("order-form-brand.ts imports only the sheet's text and page modules, the layout file, the wordmark and the brand's types", () => {
    const allowed = new Set(["./sheet-text", "./sheet-page", "./order-form-layout", "@/components/wordmark-path", "@/lib/brand-preference"]);
    const source = read("components/print-sheets/order-form-brand.ts");
    const imports = importsOf(source);
    expect(imports.length).toBeGreaterThan(0);
    for (const spec of imports) expect(allowed.has(spec), spec).toBe(true);
    // The brand's own module is read for its types alone.
    expect(stripComments(source)).toMatch(/import\s+type\s+\{[^}]*\}\s+from\s+["']@\/lib\/brand-preference["']/);
    expect(stripComments(source)).not.toMatch(/import\s+\{[^}]*\}\s+from\s+["']@\/lib\/brand-preference["']/);
    expect(source).not.toMatch(/lib\/geometry\/units/);
  });
});

describe("App Default Settings stays light: the premium section loads on demand (P16, research Pitfall 5)", () => {
  const SHEET_DRAWING = [
    /(?:^|\/)your-brand-section$/,
    /(?:^|\/)brand-preview$/,
    /(?:^|\/)sheet-page-svg$/,
    /(?:^|\/)order-form-brand$/,
    /(?:^|\/)order-form-page-1$/,
    /(?:^|\/)order-form-page-2$/,
    /(?:^|\/)order-form-sheets$/,
  ];

  it("the always-mounted dialog and YOUR BRAND's light part import nothing that draws a sheet", () => {
    for (const file of ["components/app-settings-dialog.tsx", "components/brand/your-brand.tsx"]) {
      const imports = importsOf(read(file));
      expect(imports.length, file).toBeGreaterThan(0);
      for (const spec of imports) {
        for (const pattern of SHEET_DRAWING) expect(spec, `${file} imports ${spec}`).not.toMatch(pattern);
      }
    }
  });

  it("YOUR BRAND and the settings dialog never import each other: the group-label type lives in its own file (code review IN-03)", () => {
    for (const file of sourceFiles("components/brand")) {
      expect(importsOf(read(file)).filter((spec) => /(?:^|\/)app-settings-dialog$/.test(spec)), file).toEqual([]);
    }
    expect(importsOf(read("components/app-settings-styles.ts"))).toEqual([]);
    for (const file of ["components/app-settings-dialog.tsx", "components/brand/your-brand.tsx"]) {
      expect(importsOf(read(file)), file).toContain("@/components/app-settings-styles");
    }
  });

  it("YOUR BRAND reaches the premium section only through one next/dynamic import()", () => {
    const source = stripComments(read("components/brand/your-brand.tsx"));
    expect(importsOf(source)).toContain("next/dynamic");
    const inDynamic = source.match(/dynamic\(\s*\(\)\s*=>\s*import\(\s*["']\.\/your-brand-section["']\s*\)/g) ?? [];
    expect(inDynamic).toHaveLength(1);
    // The only other mention is the preload, an import() call too: never a static import.
    expect(source).not.toMatch(/(?:^|\n)\s*import\s[^;]*?from\s+["']\.\/your-brand-section["']/);
  });

  it("the premium section, its logo rows and the preview import neither page builder nor the whole order form", () => {
    // Plan 19-09: the Paper and Wall rows (components/brand/brand-logo-row.tsx) are held to the same rule.
    for (const file of [
      "components/brand/your-brand-section.tsx",
      "components/brand/brand-logo-row.tsx",
      "components/brand/brand-preview.ts",
    ]) {
      const imports = importsOf(read(file));
      expect(imports.length, file).toBeGreaterThan(0);
      for (const spec of imports) {
        expect(spec, `${file} imports ${spec}`).not.toMatch(
          /(?:^|\/)order-form-page-1$|(?:^|\/)order-form-page-2$|(?:^|\/)order-form-sheets$/,
        );
      }
    }
  });

  it("no shipped source file imports a __fixtures__ module as a value: the stand-in loads its logos from disk lazily (IN-02)", () => {
    // `lib/brand-server.ts` reads the fixture PNGs with node:fs, so a static import would put them in every page's server
    // bundle and in production's import graph. A type-only import is erased and is fine; `import()` on the stand-in path
    // alone is the way in.
    const offenders: string[] = [];
    for (const file of sourceFiles("app", "components", "lib")) {
      const stripped = stripComments(read(file));
      const valueImports = [
        ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/g),
        ...stripped.matchAll(/(?:^|\n)\s*import\s+["']([^"']+)["']/g),
      ].map((m) => m[1]);
      for (const spec of valueImports) if (spec.includes("__fixtures__")) offenders.push(`${file} imports ${spec}`);
    }
    expect(offenders).toEqual([]);
    expect(stripComments(read("lib/brand-server.ts"))).toMatch(
      /await\s+import\(\s*["']\.\/brand\/__fixtures__\/brand-fixture-logos["']\s*\)/,
    );
  });
});
