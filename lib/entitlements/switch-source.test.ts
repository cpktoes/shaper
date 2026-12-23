import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TIERS_LIVE_ENV } from "./reader";

/**
 * The go-live switch stays on the server (Phase 26, D-11; T-26-25). A source test in the house idiom
 * (`lib/entitlements/stand-in-source.test.ts`, `lib/pro-files/route-source.test.ts`): read the real files, strip
 * comments, check a structural property, and try each detector on an invented offender before trusting it.
 *
 * Since Phase 26 the switch has three states, and the middle one decides what every signed-in shaper may do until
 * charging starts. So where the setting is read matters more than it did:
 *
 * 1. The setting is read from the server's own settings in one file, `lib/entitlements-server.ts`. The pure reader
 *    (`lib/entitlements/reader.ts`) only holds its name as a constant and works the state out from a text it is handed.
 * 2. The two browser-suite configs are the only other files that name it, and they pin it off: a value written for
 *    the server they start, never one read from this machine.
 * 3. It has no public twin. Next hands the browser every setting whose name starts with the public prefix, so a twin
 *    of the switch under that prefix would put the go-live state in every visitor's page, and would be a second
 *    opinion about it besides.
 * 4. `switchMode`, the one function that turns the setting's text into a state, is called in the server's tier file
 *    and nowhere else outside a test.
 * 5. No file marked for the browser imports the server's tier file, names the setting, or calls `switchMode`.
 *
 * `lib/pro-files/route-source.test.ts` (plan 26-01) holds the first rule over the app's own folders. This file is the
 * fuller one: it walks the browser tests too, looks for the twin in every file with comments left in, and reads the
 * root's configs. The two agree, and a change to either rule should be made in both.
 *
 * They are text checks: a determined rewrite could slip past one. They are here so that an ordinary edit (a setting
 * read in a component, a twin added to make a page "know" the state) fails a test and is looked at by a person.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const SERVER_FILE = "lib/entitlements-server.ts";
const READER = "lib/entitlements/reader.ts";
const SUITE_CONFIGS = ["playwright.config.ts", "playwright.prod.config.ts"];

/** The setting's name, taken from the reader's own constant so this file never spells it a second way. */
const SETTING = TIERS_LIVE_ENV;
/** The prefix Next gives a setting the browser may read, put together here so this file does not hold a twin's name. */
const PUBLIC_PREFIX = ["NEXT", "PUBLIC", ""].join("_");
/** The twin this file must never find: the setting's own name behind the public prefix. */
const PUBLIC_TWIN = `${PUBLIC_PREFIX}${SETTING}`;

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

const read = (relativePath: string) => readFileSync(join(REPO_ROOT, relativePath), "utf8");
const code = (relativePath: string) => stripComments(read(relativePath));

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);
const CODE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

/** Every code file under these folders as repository-relative paths; unit tests are left out unless asked for. */
function sourceFiles(folders: readonly string[], options: { tests?: boolean } = {}): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (CODE_FILE.test(name) && !name.endsWith(".d.ts") && (options.tests === true || !TEST_FILE.test(name))) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** The code files that sit at the repository's root: the proxy and the configs. */
function rootFiles(): string[] {
  return readdirSync(REPO_ROOT)
    .filter((name) => CODE_FILE.test(name) && !name.endsWith(".d.ts") && statSync(join(REPO_ROOT, name)).isFile())
    .sort();
}

/** The folders the plan names: the app, its components, its library, its scripts and its browser tests. */
const WALKED_FOLDERS = ["app", "components", "lib", "scripts", "e2e", "db"];

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
function isBrowserFile(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

/** Any naming of the setting in code: its own name, or the constant that holds it. */
const NAMES_THE_SETTING = new RegExp(`${SETTING}|\\bTIERS_LIVE_ENV\\b`);
/** The setting read from the process's settings, by a dot, by brackets, by the constant, or by taking it apart. */
const READS_THE_SETTING = new RegExp(
  [
    `process\\s*\\.\\s*env\\s*\\.\\s*${SETTING}\\b`,
    `process\\s*\\.\\s*env\\s*\\[\\s*["'\`]${SETTING}["'\`]\\s*\\]`,
    `process\\s*\\.\\s*env\\s*\\[\\s*TIERS_LIVE_ENV\\s*\\]`,
    `\\{[^}]*\\b${SETTING}\\b[^}]*\\}\\s*=\\s*process\\s*\\.\\s*env\\b`,
    `import\\s*\\.\\s*meta\\s*\\.\\s*env\\s*\\.\\s*${SETTING}\\b`,
  ].join("|"),
);
/** Any setting behind the public prefix that names the tiers' switch, however the rest is spelled. */
const NAMES_A_PUBLIC_TWIN = new RegExp(`${PUBLIC_PREFIX}[A-Z0-9_]*TIERS?_?(?:LIVE|INTERIM|MODE|SWITCH)[A-Z0-9_]*|${PUBLIC_PREFIX}\\$\\{\\s*TIERS_LIVE_ENV\\s*\\}`);
const IMPORTS_THE_SERVER_FILE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["'`][^"'`]*entitlements-server["'`]/;

/**
 * Judges one file's code (comments already stripped) against the rule for where the setting may be named. Answers a
 * plain sentence, or null when the file keeps the rule.
 */
function settingViolation(path: string, stripped: string): string | null {
  const browser = isBrowserFile(stripped);
  if (browser && IMPORTS_THE_SERVER_FILE.test(stripped)) {
    return `${path} is a browser file and imports the server's tier file: what an account may do is decided on the server and handed to the page`;
  }
  if (browser && /\bswitchMode\b/.test(stripped)) {
    return `${path} is a browser file and names switchMode: the browser never works out the go-live switch's state`;
  }
  if (path === SERVER_FILE) return null;
  if (path === READER) {
    if (/process\s*\.\s*env\b/.test(stripped)) return `${path} reads the server's settings: the pure reader is handed the setting's text and never reads it`;
    const named = stripped.match(new RegExp(SETTING, "g")) ?? [];
    if (named.length !== 1) return `${path} names the setting ${named.length} times: it holds the name once, as the constant TIERS_LIVE_ENV`;
    return null;
  }
  if (SUITE_CONFIGS.includes(path)) {
    if (READS_THE_SETTING.test(stripped)) return `${path} reads the go-live switch from this machine's settings: the suite pins it and reads nothing`;
    return null;
  }
  if (READS_THE_SETTING.test(stripped) || NAMES_THE_SETTING.test(stripped)) {
    return browser
      ? `${path} is a browser file and names the go-live switch's setting: the browser never learns the switch from a setting`
      : `${path} names the go-live switch's setting: only ${SERVER_FILE} reads it, and only ${READER} holds its name`;
  }
  if (/\bswitchMode\s*\(/.test(stripped)) return `${path} calls switchMode: only ${SERVER_FILE} turns the setting into a state`;
  return null;
}

/** Judges one file's whole text, comments included, for a public twin of the switch. A sentence, or null. */
function publicTwinViolation(path: string, source: string): string | null {
  const found = source.match(NAMES_A_PUBLIC_TWIN);
  return found ? `${path} names ${found[0]}: the go-live switch has no setting the browser can read` : null;
}

const WALKED = sourceFiles(WALKED_FOLDERS);
const ROOT = rootFiles();

describe("the files this test reads are the ones that exist", () => {
  it("walks the app, its components, its library, its scripts and its browser tests, and the root's configs", () => {
    expect(WALKED.length).toBeGreaterThan(400);
    for (const folder of ["app/", "components/", "lib/", "scripts/", "e2e/"]) {
      expect(WALKED.some((path) => path.startsWith(folder)), folder).toBe(true);
    }
    expect(WALKED).toEqual(expect.arrayContaining([SERVER_FILE, READER, "app/api/pro-files/route.ts", "components/tier-picker.tsx", "e2e/tier-picker.spec.ts"]));
    expect(ROOT).toEqual(expect.arrayContaining([...SUITE_CONFIGS, "next.config.ts", "proxy.ts"]));
  });

  it("the setting is SHAPER_TIERS_LIVE, and its twin would be that name behind Next's public prefix", () => {
    expect(SETTING).toBe("SHAPER_TIERS_LIVE");
    expect(PUBLIC_TWIN).toBe(`${PUBLIC_PREFIX}SHAPER_TIERS_LIVE`);
    expect(PUBLIC_TWIN.startsWith("NEXT_")).toBe(true);
    expect(PUBLIC_TWIN).toMatch(NAMES_A_PUBLIC_TWIN);
  });

  it("the walk can tell a browser file from a server one", () => {
    expect(isBrowserFile(read("components/tier-picker.tsx"))).toBe(true);
    expect(isBrowserFile(read(SERVER_FILE))).toBe(false);
    expect(WALKED.filter((path) => isBrowserFile(read(path))).length).toBeGreaterThan(50);
  });
});

describe("the setting is read in one server file", () => {
  it("no file the walk reaches breaks the rule", () => {
    const offenders = [...WALKED, ...ROOT].map((path) => settingViolation(path, code(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("the server's tier file is the only one that reads it from the process's settings, and it reads it once, as a literal", () => {
    const readers = [...WALKED, ...ROOT].filter((path) => READS_THE_SETTING.test(code(path)));
    expect(readers).toEqual([SERVER_FILE]);
    const server = code(SERVER_FILE);
    expect(server.match(new RegExp(SETTING, "g")) ?? []).toHaveLength(1);
    expect(server).toMatch(new RegExp(`switchMode\\(\\s*process\\.env\\.${SETTING}\\s*,\\s*process\\.env\\.VERCEL_ENV\\s*\\)`));
    expect(server).not.toMatch(/process\.env\s*\[/);
  });

  it("the pure reader names it once, as the exported constant, and reads no setting at all", () => {
    const reader = code(READER);
    expect(reader).toMatch(new RegExp(`export const TIERS_LIVE_ENV\\s*=\\s*"${SETTING}"`));
    expect(reader.match(new RegExp(SETTING, "g")) ?? []).toHaveLength(1);
    expect(reader).not.toMatch(/process\s*\.\s*env\b/);
  });

  it("in the app's own code and its browser tests, only those two files name it", () => {
    const naming = WALKED.filter((path) => NAMES_THE_SETTING.test(code(path)));
    expect(naming).toEqual([SERVER_FILE, READER]);
  });

  it("at the root, only the two browser-suite configs name it: each pins it off once and reads nothing", () => {
    const naming = ROOT.filter((path) => NAMES_THE_SETTING.test(code(path)));
    expect(naming).toEqual(SUITE_CONFIGS);
    for (const path of SUITE_CONFIGS) {
      const text = code(path);
      expect(text, path).toMatch(new RegExp(`${SETTING}\\s*:\\s*"0"`));
      expect(text.match(new RegExp(SETTING, "g")) ?? [], path).toHaveLength(1);
      expect(text, path).not.toMatch(READS_THE_SETTING);
    }
  });

  it("the app's own config hands the browser no setting: it has no env block and never names the switch", () => {
    const config = code("next.config.ts");
    expect(config).not.toMatch(NAMES_THE_SETTING);
    expect(config).not.toMatch(/\benv\s*:/);
    expect(config).not.toMatch(/\bpublicRuntimeConfig\b/);
  });
});

describe("the switch has no public twin", () => {
  it("no file anywhere names one: unit tests and comments included", () => {
    const everything = [...sourceFiles(WALKED_FOLDERS, { tests: true }), ...ROOT];
    expect(everything.length).toBeGreaterThan(WALKED.length + ROOT.length);
    const offenders = everything.map((path) => publicTwinViolation(path, read(path))).filter((said) => said !== null);
    expect(offenders).toEqual([]);
  });

  it("no file names the setting's exact name behind the public prefix, in any folder the walk reaches", () => {
    const everything = [...sourceFiles(WALKED_FOLDERS, { tests: true }), ...ROOT];
    expect(everything.filter((path) => read(path).includes(PUBLIC_TWIN))).toEqual([]);
  });
});

describe("switchMode is called in one place", () => {
  it("outside tests, only the reader (which defines it) and the server's tier file name it", () => {
    const naming = [...WALKED, ...ROOT].filter((path) => /\bswitchMode\b/.test(code(path)));
    expect(naming).toEqual([SERVER_FILE, READER]);
  });

  it("the server's tier file calls it exactly once; the reader defines it and never calls it", () => {
    expect(code(SERVER_FILE).match(/\bswitchMode\s*\(/g) ?? []).toHaveLength(1);
    const reader = code(READER);
    expect(reader.match(/\bswitchMode\b/g) ?? []).toHaveLength(1);
    expect(reader).toMatch(/export function switchMode\(/);
  });
});

describe("no browser file reaches the switch", () => {
  const BROWSER_FILES = WALKED.filter((path) => isBrowserFile(read(path)));

  it("no file marked for the browser imports the server's tier file", () => {
    expect(BROWSER_FILES.filter((path) => IMPORTS_THE_SERVER_FILE.test(code(path)))).toEqual([]);
  });

  it("no file marked for the browser names the setting or switchMode", () => {
    expect(BROWSER_FILES.filter((path) => NAMES_THE_SETTING.test(code(path)) || /\bswitchMode\b/.test(code(path)))).toEqual([]);
  });

  it("the picker is told the state by the server: it takes a mode and reads no setting", () => {
    const picker = code("components/tier-picker.tsx");
    expect(picker).toMatch(/data-tier-switch=\{mode\}/);
    expect(picker).not.toMatch(/process\s*\.\s*env\b/);
  });
});

describe("the detectors see what they claim", () => {
  const BROWSER_READS_IT = `"use client";\n\nexport function Locks() {\n  const live = process.env.${SETTING} === "interim";\n  return live ? null : null;\n}\n`;
  const NAMES_THE_TWIN = `export const state = process.env.${PUBLIC_TWIN} ?? "0";\n`;

  it("an invented browser file that reads the setting is caught with a plain sentence", () => {
    const said = settingViolation("components/setup/board-rack.tsx", stripComments(BROWSER_READS_IT));
    expect(said).toBe("components/setup/board-rack.tsx is a browser file and names the go-live switch's setting: the browser never learns the switch from a setting");
  });

  it("an invented file that names the public twin is caught with a plain sentence", () => {
    const said = publicTwinViolation("lib/tiers-state.ts", NAMES_THE_TWIN);
    expect(said).toBe(`lib/tiers-state.ts names ${PUBLIC_TWIN}: the go-live switch has no setting the browser can read`);
    // And by the setting rule as well: behind the prefix it is still the setting's name, read outside the one file.
    expect(settingViolation("lib/tiers-state.ts", stripComments(NAMES_THE_TWIN))).toContain("names the go-live switch's setting");
  });

  it.each([
    ["a server file that reads it by a dot", "lib/shop-server.ts", `export const live = process.env.${SETTING} === "1";\n`, "names the go-live switch's setting"],
    ["a server file that reads it by brackets", "app/actions/account.ts", `"use server";\nexport const live = process.env["${SETTING}"];\n`, "names the go-live switch's setting"],
    ["a file that reads it through the reader's constant", "lib/brand-server.ts", 'import { TIERS_LIVE_ENV } from "./entitlements/reader";\nexport const live = process.env[TIERS_LIVE_ENV];\n', "names the go-live switch's setting"],
    ["a file that takes it apart from the settings", "scripts/report.ts", `const { ${SETTING} } = process.env;\nconsole.log(${SETTING});\n`, "names the go-live switch's setting"],
    ["a browser test that reads it", "e2e/interim.spec.ts", `test("x", async () => { expect(process.env.${SETTING}).toBe("interim"); });\n`, "names the go-live switch's setting"],
    ["a second caller of switchMode", "lib/community-server.ts", 'import { switchMode } from "./entitlements/reader";\nexport const mode = switchMode(text, env);\n', "calls switchMode"],
    ["a browser file that works the state out itself", "components/tier-picker.tsx", '"use client";\nimport { switchMode } from "@/lib/entitlements/reader";\nexport const mode = switchMode("interim", undefined);\n', "is a browser file and names switchMode"],
    ["a browser file that imports the server's tier file", "components/3d/three-d-screen.tsx", '"use client";\nimport { resolveEntitlements } from "@/lib/entitlements-server";\n', "is a browser file and imports the server's tier file"],
    ["a pure reader that reads the setting itself", READER, `export const TIERS_LIVE_ENV = "${SETTING}";\nexport const mode = process.env.${SETTING};\n`, "reads the server's settings"],
    ["a suite config that reads this machine's setting", "playwright.config.ts", `export default { webServer: { env: { ${SETTING}: process.env.${SETTING} ?? "0" } } };\n`, "reads the go-live switch from this machine's settings"],
  ])("an invented offender, %s, is caught", (_name, path, source, expected) => {
    expect(settingViolation(path, stripComments(source))).toContain(expected);
  });

  it.each([
    ["a twin spelled without the app's name", `const a = process.env.${PUBLIC_PREFIX}TIERS_LIVE;\n`],
    ["a twin for the interim state alone", `const a = process.env.${PUBLIC_PREFIX}SHAPER_TIERS_INTERIM;\n`],
    ["a twin named for the state", `const a = process.env.${PUBLIC_PREFIX}TIER_MODE;\n`],
    ["a twin put together from the reader's constant", `const a = process.env[\`${PUBLIC_PREFIX}\${TIERS_LIVE_ENV}\`];\n`],
    ["a twin named only in a comment", `// set ${PUBLIC_TWIN}=interim in Vercel\nexport const a = 1;\n`],
  ])("%s is caught", (_name, source) => {
    expect(publicTwinViolation("lib/anything.ts", source)).toContain("the go-live switch has no setting the browser can read");
  });

  it("the real files, a comment and an unrelated public setting are let through", () => {
    expect(settingViolation(SERVER_FILE, code(SERVER_FILE))).toBeNull();
    expect(settingViolation(READER, code(READER))).toBeNull();
    for (const path of SUITE_CONFIGS) expect(settingViolation(path, code(path)), path).toBeNull();
    expect(settingViolation("lib/brand-server.ts", stripComments(`// ${SETTING} is read in lib/entitlements-server.ts\nexport const x = 1;\n`))).toBeNull();
    expect(settingViolation("app/design/actions.ts", '"use server";\nimport { requireEntitlements } from "@/lib/entitlements-server";\n')).toBeNull();
    expect(publicTwinViolation("lib/anything.ts", `const key = process.env.${PUBLIC_PREFIX}CLERK_PUBLISHABLE_KEY;\n`)).toBeNull();
    expect(publicTwinViolation(READER, read(READER))).toBeNull();
  });
});
