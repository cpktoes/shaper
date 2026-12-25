import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NEVER_LOCKED_FILES, PAGE_ONLY_FEATURES, SERVER_ENFORCED_FEATURES, isPageOnly } from "./enforcement";
import { FEATURE_IDS } from "./tier-table";

/**
 * Where each feature's lock lives, held to the code (Phase 27, SRV-03, TIER-06; T-27-32, T-27-33). A source test in
 * the house idiom (`lib/entitlements/switch-source.test.ts`): read the real files, strip comments, check a structural
 * property, and try each detector on an invented source before trusting it.
 *
 * Why it matters to a shaper: four things are locked in the page alone, and that is a gap the founder accepted. A
 * list nobody checks drifts: a gate is dropped in a tidy-up, a new feature ships with no lock anywhere, or a lock
 * creeps onto a shaper's own files. So this test fails, in one plain sentence, when
 *
 * 1. a feature in the tier table is in neither list, or in both, or a list names something the table does not;
 * 2. a file the list names is not there;
 * 3. a page-only feature's gate file no longer asks the one lock rule about it by name;
 * 4. a gate for a page-only feature turns up in a file the list does not name;
 * 5. a server-enforced feature's server file no longer names it in its code;
 * 6. a file behind a shaper's own data imports a lock part or asks the lock rule.
 *
 * They are text checks: a determined rewrite could slip past one. They show that a gate is in place, not that it is
 * drawn right; the browser specs (`e2e/locks-*.spec.ts`) press each one.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** This list's own file, as a failure sentence names it. */
const LIST_FILE = "lib/entitlements/enforcement.ts";

/**
 * SRV-03's own four names, typed here once on purpose: the requirement's wording, to hold the list to. Full-size
 * printing, the order form without our line, photo tracing, and opening a `.brd` as a board.
 */
const SRV_03_PAGE_ONLY = ["full-size-printing", "order-form-clean", "photo-trace", "brd-open"] as const;

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

const exists = (relativePath: string) => existsSync(join(REPO_ROOT, relativePath));
/** A file's text, or null when it is not there. */
const read = (relativePath: string): string | null => (exists(relativePath) ? readFileSync(join(REPO_ROOT, relativePath), "utf8") : null);

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);
const CODE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;

/** Every `.ts` and `.tsx` file under these folders that is not a unit test, as repository-relative paths. */
function sourceFiles(folders: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (CODE_FILE.test(name) && !name.endsWith(".d.ts") && !TEST_FILE.test(name)) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

type FileLists = Readonly<Record<string, readonly string[]>>;

// ---------------------------------------------------------------------------------------------------------------------
// The detectors. Each answers plain sentences (or null, or an empty list) and is tried on invented sources below.
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Every feature id a file asks the lock rule about: each quoted word inside the brackets of a `lockOf(` or `useLock(`
 * call. Takes a file's text with its comments left in and strips them itself, so a call in a comment is never counted.
 */
function lockCallFeatures(source: string): string[] {
  const code = stripComments(source);
  const found: string[] = [];
  for (const call of code.matchAll(/\b(?:lockOf|useLock)\s*\(/g)) {
    // Walk to the bracket that closes this call, so `lockOf(useEntitlements(), "brd-open")` is read whole.
    let depth = 1;
    let at = call.index + call[0].length;
    const start = at;
    while (at < code.length && depth > 0) {
      if (code[at] === "(") depth++;
      else if (code[at] === ")") depth--;
      at++;
    }
    for (const quoted of code.slice(start, at).matchAll(/["'`]([^"'`\n]+)["'`]/g)) found.push(quoted[1]);
  }
  return found;
}

/** True when a file's code (comments stripped) holds `id` as a quoted word. */
function namesInCode(source: string, id: string): boolean {
  const code = stripComments(source);
  return [`"${id}"`, `'${id}'`, `\`${id}\``].some((quoted) => code.includes(quoted));
}

/** Every module a file reaches, as written: `import … from`, a bare `import "…"`, a dynamic `import("…")`, a `require("…")`. */
function importsOf(source: string): string[] {
  const code = stripComments(source);
  return [
    ...code.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["'`]([^"'`]+)["'`]/g),
    ...code.matchAll(/(?:^|\n)\s*import\s+["'`]([^"'`]+)["'`]/g),
    ...code.matchAll(/\bimport\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
    ...code.matchAll(/\brequire\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
  ].map((m) => m[1]);
}

/** Where an import leads, as a path from the repository's root: `@/…` is the root, a dotted path starts at the file's own folder. */
function resolved(fromFile: string, spec: string): string {
  if (spec.startsWith("@/")) return spec.slice(2);
  if (spec.startsWith(".")) return posix.normalize(posix.join(posix.dirname(fromFile), spec));
  return spec;
}

/** The lock parts' folder and the lock rule's own file: what a file behind a shaper's own data may never import. */
const LOCK_MODULE = /^components\/locks(?:\/|$)|^lib\/entitlements\/lock(?:\.ts)?$/;

/**
 * Judges the two lists against the tier table's ids. Answers one plain sentence per problem: a feature in neither
 * list, in both, listed with no file, or a listed name the table does not hold.
 */
function placementProblems(featureIds: readonly string[], pageOnly: FileLists, serverEnforced: FileLists): string[] {
  const said: string[] = [];
  for (const id of featureIds) {
    const inPage = Object.hasOwn(pageOnly, id);
    const inServer = Object.hasOwn(serverEnforced, id);
    if (!inPage && !inServer) {
      said.push(
        `The feature "${id}" is in the tier table but in neither list in ${LIST_FILE}: place it in PAGE_ONLY_FEATURES with the file that locks it in the page, or in SERVER_ENFORCED_FEATURES with the server file that refuses it.`,
      );
    }
    if (inPage && inServer) {
      said.push(`The feature "${id}" is in both lists in ${LIST_FILE}: a feature is either locked by the page alone or refused by the server, so list it once.`);
    }
  }
  for (const [name, list] of [
    ["PAGE_ONLY_FEATURES", pageOnly],
    ["SERVER_ENFORCED_FEATURES", serverEnforced],
  ] as const) {
    for (const [id, files] of Object.entries(list)) {
      if (!featureIds.includes(id)) said.push(`${name} in ${LIST_FILE} lists "${id}", which is not a feature in the tier table: take it off the list.`);
      if (files.length === 0) said.push(`${name} in ${LIST_FILE} lists "${id}" with no file: name the file that holds its lock.`);
    }
  }
  return said;
}

/**
 * Judges one gate file of a page-only feature: it must be there, and must ask the one lock rule about the feature by
 * name. `source` is the file's text, or null when the file is missing. A plain sentence, or null.
 */
function gateProblem(feature: string, file: string, source: string | null): string | null {
  if (source === null) return `${file} is listed as the page's gate for "${feature}", but there is no such file: the list in ${LIST_FILE} is out of date, or the gate has gone.`;
  if (lockCallFeatures(source).includes(feature)) return null;
  return `${file} is listed as the page's gate for "${feature}", but it holds no lockOf( or useLock( call that names "${feature}": the lock has gone from that file, or is written another way.`;
}

/**
 * Judges one file that is not on a page-only feature's gate list: it may not ask the lock rule about that feature. A
 * second gate nobody listed is a gate no test watches. `listed` is every gate file the list names for the feature.
 */
function unlistedGateProblem(feature: string, file: string, source: string, listed: readonly string[]): string | null {
  if (listed.includes(file) || !lockCallFeatures(source).includes(feature)) return null;
  return `${file} asks the lock rule about "${feature}", which only the page locks, but ${LIST_FILE} does not list it as a gate for "${feature}": add it to PAGE_ONLY_FEATURES so this test watches it.`;
}

/**
 * Judges one server file of a server-enforced feature: it must be there, and must name the feature in its code (a
 * mention in a comment does not count). A plain sentence, or null.
 */
function serverProblem(feature: string, file: string, source: string | null): string | null {
  if (source === null) return `${file} is listed as the server file that refuses "${feature}", but there is no such file: the list in ${LIST_FILE} is out of date.`;
  if (namesInCode(source, feature)) return null;
  return `${file} is listed as the server file that refuses "${feature}", but its code never names "${feature}": the server's check has moved or gone.`;
}

/**
 * Judges one file behind a shaper's own data: it must be there, import no lock part and never ask the lock rule.
 * `behind` is what the file is for, in the words on its button. A plain sentence, or null.
 */
function neverLockedProblem(file: string, behind: string, source: string | null): string | null {
  if (source === null) return `${file} is listed as behind a shaper's own data (${behind}), but there is no such file: the list in ${LIST_FILE} is out of date.`;
  const lockImports = importsOf(source).filter((spec) => LOCK_MODULE.test(resolved(file, spec)));
  if (lockImports.length > 0) {
    return `${file} is behind a shaper's own data (${behind}) and imports a lock part (${lockImports.join(", ")}): a shaper's own data is never locked, on any plan.`;
  }
  if (/\b(?:lockOf|useLock)\s*\(/.test(stripComments(source))) {
    return `${file} is behind a shaper's own data (${behind}) and asks the lock rule (a lockOf( or useLock( call): a shaper's own data is never locked, on any plan.`;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// The real lists and the real files.
// ---------------------------------------------------------------------------------------------------------------------

const PAGE_ONLY: FileLists = PAGE_ONLY_FEATURES;
const SERVER_ENFORCED: FileLists = SERVER_ENFORCED_FEATURES;
const NEVER_LOCKED: Readonly<Record<string, string>> = NEVER_LOCKED_FILES;

/** Every (feature, file) pair of a list, for one test per pair. */
const pairsOf = (list: FileLists): [string, string][] => Object.entries(list).flatMap(([feature, files]) => files.map((file): [string, string] => [feature, file]));

describe("every feature is placed once: the page alone locks it, or the server refuses it", () => {
  it("the page-only features are exactly SRV-03's four: full-size printing, the clean order form, photo tracing and opening a .brd", () => {
    expect(Object.keys(PAGE_ONLY).sort()).toEqual([...SRV_03_PAGE_ONLY].sort());
  });

  it("the two lists share no feature, and together they hold every feature in the tier table and nothing else", () => {
    expect(placementProblems(FEATURE_IDS, PAGE_ONLY, SERVER_ENFORCED)).toEqual([]);
    const listed = [...Object.keys(PAGE_ONLY), ...Object.keys(SERVER_ENFORCED)];
    expect(listed.sort()).toEqual([...FEATURE_IDS].sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("the server enforces the other eight", () => {
    expect(Object.keys(SERVER_ENFORCED).sort()).toEqual(
      ["branding", "brd-export", "dxf-export", "long-sheet", "private-boards", "private-by-default", "shop-logo", "step-export"].sort(),
    );
    expect(FEATURE_IDS).toHaveLength(12);
  });

  it("isPageOnly answers yes for the four and no for the eight", () => {
    for (const id of FEATURE_IDS) expect(isPageOnly(id), id).toBe((SRV_03_PAGE_ONLY as readonly string[]).includes(id));
  });

  it("the lists cannot be changed while the app runs", () => {
    expect(Object.isFrozen(PAGE_ONLY_FEATURES)).toBe(true);
    expect(Object.isFrozen(SERVER_ENFORCED_FEATURES)).toBe(true);
    expect(Object.isFrozen(NEVER_LOCKED_FILES)).toBe(true);
    for (const files of [...Object.values(PAGE_ONLY), ...Object.values(SERVER_ENFORCED)]) expect(Object.isFrozen(files)).toBe(true);
  });

  it("the list's own file is pure: it imports the tier table and nothing else", () => {
    expect([...new Set(importsOf(read(LIST_FILE) ?? ""))]).toEqual(["./tier-table"]);
  });
});

describe("every file the lists name is there", () => {
  const everyFile = [...new Set([...Object.values(PAGE_ONLY).flat(), ...Object.values(SERVER_ENFORCED).flat(), ...Object.keys(NEVER_LOCKED)])];

  it("the lists name five gate files, six server files and five files behind a shaper's own data", () => {
    expect(new Set(Object.values(PAGE_ONLY).flat()).size).toBe(5);
    expect(new Set(Object.values(SERVER_ENFORCED).flat()).size).toBe(6);
    expect(Object.keys(NEVER_LOCKED)).toHaveLength(5);
  });

  it.each(everyFile)("%s exists", (file) => {
    expect(exists(file), `${file} is named in ${LIST_FILE} but is not in the repository`).toBe(true);
  });

  it("a gate file is a page's file and a server file is not a browser file", () => {
    for (const file of Object.values(PAGE_ONLY).flat()) expect(file, file).toMatch(/^components\//);
    for (const file of Object.values(SERVER_ENFORCED).flat()) {
      expect(file, file).toMatch(/^(?:app|lib)\//);
      expect(/^\s*["']use client["']/.test(stripComments(read(file) ?? "")), `${file} is marked for the browser`).toBe(false);
    }
  });
});

describe("every page-only feature has its gate where the list says", () => {
  it.each(pairsOf(PAGE_ONLY))("%s is asked about, by name, in %s", (feature, file) => {
    expect(gateProblem(feature, file, read(file))).toBeNull();
  });

  it.each(pairsOf(PAGE_ONLY))("%s: the real %s with its lock call taken out would be reported", (feature, file) => {
    const source = read(file) ?? "";
    const without = source.replace(/\b(?:lockOf|useLock)\s*\(/g, "noLock(");
    expect(without).not.toBe(source);
    expect(gateProblem(feature, file, without)).toContain(`${file} is listed as the page's gate for "${feature}"`);
  });

  it("no gate for a page-only feature sits in a file the list does not name", () => {
    const walked = sourceFiles(["app", "components"]);
    expect(walked.length).toBeGreaterThan(200);
    const said: string[] = [];
    for (const file of walked) {
      const source = read(file) ?? "";
      for (const [feature, listed] of Object.entries(PAGE_ONLY)) {
        const problem = unlistedGateProblem(feature, file, source, listed);
        if (problem) said.push(problem);
      }
    }
    expect(said).toEqual([]);
  });
});

describe("every server-enforced feature is named in the server file listed for it", () => {
  it.each(pairsOf(SERVER_ENFORCED))("%s is named in the code of %s", (feature, file) => {
    expect(serverProblem(feature, file, read(file))).toBeNull();
  });
});

describe("the real server files with the feature's name taken out would be reported", () => {
  it.each(pairsOf(SERVER_ENFORCED))("%s in %s", (feature, file) => {
    const source = read(file) ?? "";
    const without = source.split(`"${feature}"`).join('"nothing"');
    expect(without).not.toBe(source);
    expect(serverProblem(feature, file, without)).toContain(`its code never names "${feature}"`);
  });
});

describe("a shaper's own data is never locked (TIER-06)", () => {
  it("the list holds the files behind Save board as file, Open a board file, Export my designs, Import my designs and deleting an account", () => {
    expect(Object.keys(NEVER_LOCKED).sort()).toEqual(
      [
        "components/account/import-designs-section.tsx",
        "components/account/import-designs-view.tsx",
        "components/account/your-data-page.tsx",
        "components/setup/board-file-download.ts",
        "components/setup/open-board-file.tsx",
      ].sort(),
    );
    for (const behind of Object.values(NEVER_LOCKED)) expect(behind.length).toBeGreaterThan(5);
  });

  it.each(Object.entries(NEVER_LOCKED))("%s (%s) imports no lock part and never asks the lock rule", (file, behind) => {
    expect(neverLockedProblem(file, behind, read(file))).toBeNull();
  });

  it("no file is both a gate and behind a shaper's own data", () => {
    const gates = new Set(Object.values(PAGE_ONLY).flat());
    expect(Object.keys(NEVER_LOCKED).filter((file) => gates.has(file))).toEqual([]);
  });

  it("the files really are the ones behind those controls", () => {
    expect(stripComments(read("components/setup/board-file-download.ts") ?? "")).toMatch(/export function downloadBoardFile\b/);
    expect(stripComments(read("components/account/your-data-page.tsx") ?? "")).toMatch(/\bexportMyDesigns\b/);
    expect(stripComments(read("components/account/your-data-page.tsx") ?? "")).toMatch(/\bdeleteMyAccount\b/);
    expect(stripComments(read("components/account/import-designs-section.tsx") ?? "")).toMatch(/\bimportMyDesigns\b/);
    expect(stripComments(read("components/setup/open-board-file.tsx") ?? "")).toMatch(/\breadOneBoardFile\b/);
  });
});

describe("the detectors see what they claim", () => {
  const HAS_THE_CALL = '"use client";\nimport { useLock } from "@/components/locks/use-lock";\nexport function Camera() {\n  const photoLock = useLock("photo-trace");\n  return photoLock === "padlock" ? null : null;\n}\n';
  const ONLY_IN_A_COMMENT = '"use client";\n// const photoLock = useLock("photo-trace");\n/* lockOf(entitlements, "photo-trace") used to sit here */\nexport function Camera() {\n  return null;\n}\n';
  const WITHOUT_IT = '"use client";\nexport function Camera() {\n  const label = "photo-trace";\n  return label;\n}\n';

  describe("the gate detector", () => {
    it("a source with the call passes", () => {
      expect(lockCallFeatures(HAS_THE_CALL)).toEqual(["photo-trace"]);
      expect(gateProblem("photo-trace", "components/outline/photo-guide-button.tsx", HAS_THE_CALL)).toBeNull();
    });

    it("a source with the call only in a comment is reported, naming the file and the feature", () => {
      expect(lockCallFeatures(ONLY_IN_A_COMMENT)).toEqual([]);
      expect(gateProblem("photo-trace", "components/outline/photo-guide-button.tsx", ONLY_IN_A_COMMENT)).toBe(
        'components/outline/photo-guide-button.tsx is listed as the page\'s gate for "photo-trace", but it holds no lockOf( or useLock( call that names "photo-trace": the lock has gone from that file, or is written another way.',
      );
    });

    it("a source that names the feature but never asks the lock rule about it is reported", () => {
      expect(gateProblem("photo-trace", "components/outline/photo-guide-button.tsx", WITHOUT_IT)).toContain('holds no lockOf( or useLock( call that names "photo-trace"');
    });

    it("a gate file with its lock call removed is reported in one plain sentence", () => {
      const removed = HAS_THE_CALL.replace('useLock("photo-trace")', '"open"');
      const said = gateProblem("photo-trace", "components/outline/photo-guide-button.tsx", removed);
      expect(said).toContain("components/outline/photo-guide-button.tsx");
      expect(said).toContain('"photo-trace"');
      expect(said?.split("\n")).toHaveLength(1);
    });

    it("a call about another feature does not count for this one", () => {
      const other = HAS_THE_CALL.replace("photo-trace", "brd-open");
      expect(gateProblem("photo-trace", "components/outline/photo-guide-button.tsx", other)).not.toBeNull();
      expect(gateProblem("brd-open", "components/setup/brd-fit-dialog.tsx", other)).toBeNull();
    });

    it("the pure rule called with the page's hand-off counts, and so does a call broken over lines", () => {
      expect(lockCallFeatures('const a = lockOf(useEntitlements(), "brd-open");')).toEqual(["brd-open"]);
      expect(lockCallFeatures("const a = useLock(\n  'full-size-printing',\n);")).toEqual(["full-size-printing"]);
      expect(lockCallFeatures('const a = lockOf(entitlements, "step-export"); const b = lockOf(entitlements, "dxf-export");')).toEqual(["step-export", "dxf-export"]);
    });

    it("a look-alike function is not the lock rule", () => {
      expect(lockCallFeatures('const a = useLockedBoard("photo-trace"); const b = unlockOf(x, "photo-trace");')).toEqual([]);
    });

    it("a missing gate file is reported", () => {
      expect(gateProblem("brd-open", "components/setup/brd-fit-dialog.tsx", null)).toBe(
        `components/setup/brd-fit-dialog.tsx is listed as the page's gate for "brd-open", but there is no such file: the list in ${LIST_FILE} is out of date, or the gate has gone.`,
      );
    });

    it("a gate in a file the list does not name is reported, and a listed file is not", () => {
      const listed = ["components/outline/photo-guide-button.tsx"];
      expect(unlistedGateProblem("photo-trace", "components/outline/outline-editor.tsx", HAS_THE_CALL, listed)).toBe(
        `components/outline/outline-editor.tsx asks the lock rule about "photo-trace", which only the page locks, but ${LIST_FILE} does not list it as a gate for "photo-trace": add it to PAGE_ONLY_FEATURES so this test watches it.`,
      );
      expect(unlistedGateProblem("photo-trace", "components/outline/photo-guide-button.tsx", HAS_THE_CALL, listed)).toBeNull();
      expect(unlistedGateProblem("photo-trace", "components/outline/outline-editor.tsx", ONLY_IN_A_COMMENT, listed)).toBeNull();
    });
  });

  describe("the server detector", () => {
    const NAMES_IT = 'export function canWrite(input) {\n  return input.userId !== null && input.entitlements.has("branding");\n}\n';
    const COMMENT_ONLY = '/** True when the tier has("branding"). */\n// entitlements.has("branding")\nexport function canWrite(input) {\n  return input.userId !== null;\n}\n';
    const NEVER = "export function canWrite(input) {\n  return input.userId !== null;\n}\n";

    it("a source that names the feature in its code passes", () => {
      expect(serverProblem("branding", "lib/brand/brand-write.ts", NAMES_IT)).toBeNull();
    });

    it("a source that names it only in a comment is reported, naming the file and the feature", () => {
      expect(serverProblem("branding", "lib/brand/brand-write.ts", COMMENT_ONLY)).toBe(
        'lib/brand/brand-write.ts is listed as the server file that refuses "branding", but its code never names "branding": the server\'s check has moved or gone.',
      );
    });

    it("a source without it is reported", () => {
      expect(serverProblem("branding", "lib/brand/brand-write.ts", NEVER)).toContain('its code never names "branding"');
    });

    it("a longer word that only holds the id is not the id", () => {
      expect(serverProblem("branding", "lib/brand/brand-write.ts", 'export const x = "branding-notes";\n')).not.toBeNull();
      expect(serverProblem("long-sheet", "lib/pro-files/protocol.ts", 'export const SUFFIX = "-long-sheet.pdf";\n')).not.toBeNull();
    });

    it("a missing server file is reported", () => {
      expect(serverProblem("shop-logo", "lib/shop-logo-server.ts", null)).toContain("there is no such file");
    });
  });

  describe("the placement detector", () => {
    const PAGE = { "photo-trace": ["components/outline/photo-guide-button.tsx"] };
    const SERVER = { branding: ["lib/brand-server.ts"] };

    it("a made-up feature in neither list is reported in one plain sentence that says to place it", () => {
      expect(placementProblems(["photo-trace", "branding", "glassing-schedule"], PAGE, SERVER)).toEqual([
        `The feature "glassing-schedule" is in the tier table but in neither list in ${LIST_FILE}: place it in PAGE_ONLY_FEATURES with the file that locks it in the page, or in SERVER_ENFORCED_FEATURES with the server file that refuses it.`,
      ]);
    });

    it("a feature in both lists is reported", () => {
      const said = placementProblems(["photo-trace", "branding"], PAGE, { ...SERVER, "photo-trace": ["lib/brand-server.ts"] });
      expect(said).toHaveLength(1);
      expect(said[0]).toContain('The feature "photo-trace" is in both lists');
    });

    it("a listed name the tier table does not hold is reported", () => {
      const said = placementProblems(["photo-trace", "branding"], { ...PAGE, "fin-models": ["components/fins/fin-viewer.tsx"] }, SERVER);
      expect(said).toEqual([`PAGE_ONLY_FEATURES in ${LIST_FILE} lists "fin-models", which is not a feature in the tier table: take it off the list.`]);
    });

    it("a feature listed with no file is reported", () => {
      const said = placementProblems(["photo-trace", "branding"], PAGE, { branding: [] });
      expect(said).toEqual([`SERVER_ENFORCED_FEATURES in ${LIST_FILE} lists "branding" with no file: name the file that holds its lock.`]);
    });

    it("two complete lists pass", () => {
      expect(placementProblems(["photo-trace", "branding"], PAGE, SERVER)).toEqual([]);
    });
  });

  describe("the never-locked detector", () => {
    const FILE = "components/setup/board-file-download.ts";
    const BEHIND = "Save board as file";
    const CLEAN = 'import { download } from "@/components/download";\nexport function downloadBoardFile(board) {\n  download(board);\n}\n';

    it("a file that imports nothing from the locks and never asks the rule passes", () => {
      expect(neverLockedProblem(FILE, BEHIND, CLEAN)).toBeNull();
    });

    it("a made-up file that imports a lock part is reported in one plain sentence", () => {
      const offender = `import { PadlockInline } from "@/components/locks/padlock";\n${CLEAN}`;
      expect(neverLockedProblem(FILE, BEHIND, offender)).toBe(
        `${FILE} is behind a shaper's own data (${BEHIND}) and imports a lock part (@/components/locks/padlock): a shaper's own data is never locked, on any plan.`,
      );
    });

    it("a lock part reached by a dotted path, or a dynamic import, or the rule's own file, is caught too", () => {
      expect(neverLockedProblem(FILE, BEHIND, `import { useLock } from "../locks/use-lock";\n${CLEAN}`)).toContain("imports a lock part (../locks/use-lock)");
      expect(neverLockedProblem(FILE, BEHIND, `${CLEAN}const m = await import("@/components/locks/plan-lock-dialog");\n`)).toContain("imports a lock part");
      expect(neverLockedProblem(FILE, BEHIND, `import { lockTierOf } from "@/lib/entitlements/lock";\n${CLEAN}`)).toContain("imports a lock part (@/lib/entitlements/lock)");
    });

    it("a made-up file that asks the lock rule is reported in one plain sentence", () => {
      const offender = `${CLEAN}export function gate(entitlements) {\n  return lockOf(entitlements, "brd-open");\n}\n`;
      expect(neverLockedProblem(FILE, BEHIND, offender)).toBe(
        `${FILE} is behind a shaper's own data (${BEHIND}) and asks the lock rule (a lockOf( or useLock( call): a shaper's own data is never locked, on any plan.`,
      );
    });

    it("a sentence in a comment, and a folder that only sounds like the locks, are let through", () => {
      const commented = `// never import { useLock } from "@/components/locks/use-lock" here, and never call useLock("brd-open")\n/* lockOf(entitlements, "brd-open") */\n${CLEAN}`;
      expect(neverLockedProblem(FILE, BEHIND, commented)).toBeNull();
      expect(neverLockedProblem(FILE, BEHIND, `import { useBoardLock } from "@/components/design/board-lock";\n${CLEAN}`)).toBeNull();
    });

    it("a missing file is reported", () => {
      expect(neverLockedProblem(FILE, BEHIND, null)).toContain("there is no such file");
    });
  });
});
