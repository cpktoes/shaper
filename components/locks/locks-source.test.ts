import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The lock parts stay away from the board (Phase 27, SRV-03), pinned on the source in the idiom of
 * `lib/entitlements/switch-source.test.ts`: read the real files, strip comments (so a sentence in a comment can never
 * trip an assertion), check a structural property, and try each detector on an invented offender before trusting it.
 *
 * Why it matters: a lock only ever hides a control behind a small window. It must never change or remove a value on a
 * board, never drop a traced photo and never write to the server. The surest way to hold that is that no file under
 * `components/locks/` can even reach the board's state, a photo, a Server Action or the billing code. So a lock window
 * opened on a board that uses a locked feature leaves that board exactly as it was.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const LOCKS_FOLDER = "components/locks";

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

function read(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), "utf8");
}

/** A file's code with comments stripped. */
function code(relativePath: string): string {
  return stripComments(read(relativePath));
}

/** Every non-test `.ts`/`.tsx` file under `components/locks/`, as repository-relative paths. */
function lockFiles(): string[] {
  return readdirSync(join(REPO_ROOT, LOCKS_FOLDER))
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith(".d.ts"))
    .map((name) => `${LOCKS_FOLDER}/${name}`)
    .sort();
}

/**
 * Every module a file reaches, as written: `import … from`, `export … from`, a bare `import "…"`, a dynamic
 * `import("…")` and a `require("…")`, in single, double or back-tick quotes. Handed code with comments stripped.
 */
function importsOf(stripped: string): string[] {
  return [
    ...stripped.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...stripped.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...stripped.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => m[1]);
}

/**
 * The photo's modules, as `lib/photo-isolation.test.ts` lists them. Read from that file's own source, so the list is
 * never typed twice and a photo module added there is refused here the same day.
 */
function photoModuleNames(): string[] {
  const listed = read("lib/photo-isolation.test.ts").match(/const PHOTO_MODULE_NAMES = \[([\s\S]*?)\];/);
  if (!listed) throw new Error("lib/photo-isolation.test.ts no longer lists PHOTO_MODULE_NAMES: update this reader");
  return [...listed[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
}

const PHOTO_MODULES = photoModuleNames();

/** True when a module specifier names a photo module: its last path part, or the pick view's own prefix. */
function namesPhotoModule(specifier: string): boolean {
  const last = (specifier.split("/").pop() ?? "").replace(/\.(ts|tsx)$/, "");
  return PHOTO_MODULES.includes(last) || last.startsWith("pick-tips-");
}

/** What a lock file may never import, each with the plain reason the failure gives. */
const FORBIDDEN: { what: string; names: (specifier: string) => boolean; why: string }[] = [
  {
    what: "the design store",
    names: (specifier) => /(?:^|\/)design-store(?:\.tsx?)?$/.test(specifier),
    why: "a lock must never be able to change or remove a value on a board",
  },
  {
    what: "a photo module",
    names: namesPhotoModule,
    why: "a lock must never be able to drop or carry a traced photo",
  },
  {
    what: "a Server Action",
    names: (specifier) => /(?:^|\/)app\/design\/actions(?:\.ts)?$/.test(specifier) || /(?:^|\/)app\/actions\//.test(specifier),
    why: "a lock only opens a window, it never writes to the server",
  },
  {
    what: "the billing folder",
    names: (specifier) => /(?:^|\/)lib\/billing(?:\/|$)/.test(specifier) || /^(?:\.\.\/)+billing\//.test(specifier),
    why: "the lock windows read names and normal prices from the tier table, never from the catalogue that holds the founders' prices",
  },
];

/** Judges one lock file. Answers a plain sentence for the first thing it must not import, or null when it is fine. */
function lockFileViolation(path: string, stripped: string): string | null {
  const specifiers = importsOf(stripped);
  for (const rule of FORBIDDEN) {
    const reached = specifiers.filter(rule.names);
    if (reached.length > 0) return `${path} imports ${rule.what} (${reached.join(", ")}): ${rule.why}`;
  }
  if (/["']use server["']/.test(stripped)) return `${path} is marked use server: a lock only opens a window, it never writes to the server`;
  return null;
}

describe("no lock part can reach the board, a photo, a Server Action or the billing code (SRV-03)", () => {
  const files = lockFiles();

  it("the walk really reads the lock parts: the words, the hook, the padlock and the window among them", () => {
    expect(files).toEqual(
      expect.arrayContaining([
        `${LOCKS_FOLDER}/lock-copy.ts`,
        `${LOCKS_FOLDER}/padlock.tsx`,
        `${LOCKS_FOLDER}/plan-lock-dialog.tsx`,
        `${LOCKS_FOLDER}/use-lock.ts`,
      ]),
    );
    for (const file of files) expect(importsOf(code(file)).length, `${file} has imports to judge`).toBeGreaterThan(0);
  });

  it("the photo modules are read from lib/photo-isolation.test.ts, and the photo store is among them", () => {
    expect(PHOTO_MODULES.length).toBeGreaterThanOrEqual(5);
    expect(PHOTO_MODULES).toContain("photo-guide-store");
  });

  for (const file of lockFiles()) {
    it(`${file} imports none of them`, () => {
      expect(lockFileViolation(file, code(file))).toBeNull();
    });
  }

  it.each([
    ["the design store", 'import { useDesign } from "@/components/design/design-store";', "imports the design store"],
    ["the design store, by a relative path", 'import { useDesign } from "../design/design-store";', "imports the design store"],
    ["the photo store", 'import { dropTemplatePhoto } from "@/components/outline/photo-guide-store";', "imports a photo module"],
    ["the Camera's own button", 'import { PhotoGuideButton } from "@/components/outline/photo-guide-button";', "imports a photo module"],
    ["the Pick the Tips view", 'const m = await import("@/components/outline/pick-tips-dialog");', "imports a photo module"],
    ["the design screens' Server Actions", 'import { saveModel } from "@/app/design/actions";', "imports a Server Action"],
    ["an account Server Action", 'import { deleteAccount } from "@/app/actions/account";', "imports a Server Action"],
    ["the Stripe catalogue", 'import { PRICES } from "@/lib/billing/stripe-catalog";', "imports the billing folder"],
    ["the billing folder, by a relative path", 'import { PRICES } from "../../lib/billing/stripe-catalog";', "imports the billing folder"],
  ])("an invented lock file that imports %s is caught with a plain sentence", (_name, line, expected) => {
    const invented = `"use client";\n\nimport { useState } from "react";\n${line}\nexport function Lock() { return useState(false); }\n`;
    const said = lockFileViolation(`${LOCKS_FOLDER}/invented.tsx`, stripComments(invented));
    expect(said).toContain(`${LOCKS_FOLDER}/invented.tsx`);
    expect(said).toContain(expected);
  });

  it("an invented lock file marked use server is caught too", () => {
    const said = lockFileViolation(`${LOCKS_FOLDER}/invented.ts`, '"use server";\nexport async function unlock() {}\n');
    expect(said).toContain("marked use server");
  });

  it("a sentence in a comment is never mistaken for an import, and an honest lock file passes", () => {
    const honest =
      '"use client";\n\n/** Never import { useDesign } from "@/components/design/design-store" here. */\n' +
      '// import { PRICES } from "@/lib/billing/stripe-catalog";\n' +
      'import { useEntitlements } from "@/components/entitlements-provider";\nexport const x = useEntitlements;\n';
    expect(lockFileViolation(`${LOCKS_FOLDER}/invented.tsx`, stripComments(honest))).toBeNull();
  });
});

describe("the lock window leads to the pricing page by a link, never by a push (D-07)", () => {
  const WINDOW = `${LOCKS_FOLDER}/plan-lock-dialog.tsx`;
  const source = code(WINDOW);

  it("imports Next's Link and the pricing page's one address", () => {
    expect(source).toMatch(/import\s+Link\s+from\s+"next\/link"/);
    expect(source).toMatch(/import\s*\{\s*PRICING_ROUTE\s*\}\s*from\s*"@\/lib\/pricing\/pricing-route"/);
  });

  it("See Plans is a Link to PRICING_ROUTE, so the board, its undo history and a traced photo survive the visit", () => {
    const link = source.match(/<Link\b[\s\S]*?>/);
    expect(link, "the window's Link").not.toBeNull();
    expect(link![0]).toMatch(/href=\{PRICING_ROUTE\}/);
    expect(link![0]).toContain("data-plan-lock-see-plans");
  });

  it("types no address of its own and never pushes the router", () => {
    expect(source).not.toMatch(/["'`]\/pricing/);
    expect(source).not.toMatch(/router\s*\.\s*push|useRouter|window\s*\.\s*location|location\s*\.\s*(?:href|assign|replace)/);
  });
});
