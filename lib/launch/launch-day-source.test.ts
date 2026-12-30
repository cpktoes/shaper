import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LAUNCH_DAY_COOKIE, launchNoticeAt } from "./launch-day";

/**
 * The launch day has one reader (Phase 31, plan 31-03; T-31-22, T-31-23, T-31-24). A source test in the manner of
 * `lib/entitlements/switch-source.test.ts`: read the real files, strip comments, check where the setting stands, and
 * try each detector on an invented offender before trusting it.
 *
 * 1. Outside tests, the setting's name stands in one file under `app/`, `components/`, `lib/` and `scripts/`, comments
 *    included: `lib/launch-day-server.ts`.
 * 2. It has no public twin. Next hands the browser every setting whose name starts with the public prefix.
 * 3. No file marked for the browser imports the reader, and nothing under `components/` does.
 * 4. Neither browser-suite config names it, so the suite proves the site with no launch day.
 *
 * Then the reader itself is asked, with fakes for the request: a real build never opens the stand-in's cookie, and
 * with plans on neither the cookie nor the setting is read.
 *
 * The name is put together from two parts here, so this file is not a second place it stands whole.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const READER = "lib/launch-day-server.ts";
const SUITE_CONFIGS = ["playwright.config.ts", "playwright.prod.config.ts"];
const SETTING = ["SHAPER", "LAUNCH_DAY"].join("_");
const PUBLIC_PREFIX = ["NEXT", "PUBLIC", ""].join("_");
const PUBLIC_TWIN = `${PUBLIC_PREFIX}${SETTING}`;

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
    .join("\n");
}

const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

const SKIP_DIRS = new Set(["node_modules", ".next", "__fixtures__", "test-results", "playwright-report"]);
const CODE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

/** Every code file under these folders, tests and all, as repository-relative paths. */
function sourceFiles(folders: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(path);
      } else if (CODE_FILE.test(name) && !name.endsWith(".d.ts")) {
        out.push(relative(REPO_ROOT, path).split(sep).join("/"));
      }
    }
  };
  for (const folder of folders) walk(join(REPO_ROOT, folder));
  return out.sort();
}

/** The code files at the repository's root: the proxy and the configs. */
const ROOT = readdirSync(REPO_ROOT).filter((name) => CODE_FILE.test(name) && !name.endsWith(".d.ts") && statSync(join(REPO_ROOT, name)).isFile());
const EVERYTHING = [...sourceFiles(["app", "components", "lib", "scripts", "e2e", "db"]), ...ROOT];
const WALKED = sourceFiles(["app", "components", "lib", "scripts"]).filter((path) => !TEST_FILE.test(path));

/** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
const isBrowserFile = (source: string) => /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
const IMPORTS_THE_READER = /(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*)["'`][^"'`]*launch-day-server(?:\.[jt]sx?)?["'`]/;

/** Judges one file's whole text. A plain sentence, or null when the file keeps every rule. */
function violation(path: string, source: string): string | null {
  if (source.includes(PUBLIC_TWIN)) return `${path} names ${PUBLIC_TWIN}: the launch day has no setting the browser can read`;
  if (IMPORTS_THE_READER.test(stripComments(source))) {
    if (isBrowserFile(source)) return `${path} is a browser file and imports the launch day's reader: the server hands the page its answer`;
    if (path.startsWith("components/")) return `${path} imports the launch day's reader: a page's own server file asks it and hands the answer on`;
  }
  if (path !== READER && !TEST_FILE.test(path) && source.includes(SETTING)) return `${path} names the launch day's setting: only ${READER} reads it`;
  return null;
}

describe("the launch day's setting has one reader", () => {
  it("the walk reaches the app's own files", () => {
    expect(WALKED.length).toBeGreaterThan(400);
    expect(WALKED).toEqual(expect.arrayContaining([READER, "app/faq/page.tsx", "lib/launch/launch-day.ts", "components/site-footer.tsx", "scripts/fill-legal-days.ts"]));
    expect(ROOT).toEqual(expect.arrayContaining([...SUITE_CONFIGS, "next.config.ts", "proxy.ts"]));
    expect(WALKED.filter((path) => isBrowserFile(read(path))).length).toBeGreaterThan(50);
  });

  it("its name stands in that one file", () => {
    expect(WALKED.filter((path) => read(path).includes(SETTING))).toEqual([READER]);
  });

  it("the reader reads it once, as a literal", () => {
    const code = stripComments(read(READER));
    expect(code.match(new RegExp(SETTING, "g"))).toHaveLength(1);
    expect(code).toContain(`process.env.${SETTING}`);
    expect(code).not.toMatch(/process\.env\s*\[/);
  });

  it("the reader asks whether this is a real build in the literal form Next writes in", () => {
    expect(stripComments(read(READER))).toContain("tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })");
  });

  it("no file anywhere breaks a rule: tests, comments and configs included", () => {
    expect(EVERYTHING.map((path) => violation(path, read(path))).filter((said) => said !== null)).toEqual([]);
  });

  it("neither browser-suite config names it", () => {
    for (const path of SUITE_CONFIGS) expect(read(path), path).not.toContain(SETTING);
  });

  it("the rule is pure: it imports the calendar helper and the early-user rule, and reads no setting", () => {
    const rule = stripComments(read("lib/launch/launch-day.ts"));
    expect([...rule.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1])).toEqual(["@/lib/entitlements/founding", "./calendar-day"]);
    expect(rule).not.toMatch(/process\s*\.\s*env|Date\.now|new Date\(\)/);
  });
});

describe("the detector sees what it claims", () => {
  it.each([
    ["a file that names the setting", "lib/shop-server.ts", `export const day = process.env.${SETTING};\n`, "names the launch day's setting"],
    ["a comment that names it", "lib/shop-server.ts", `// set ${SETTING} first\nexport const a = 1;\n`, "names the launch day's setting"],
    ["a suite config that sets it", "playwright.config.ts", `export default { env: { ${SETTING}: "2027-01-12" } };\n`, "names the launch day's setting"],
    ["a public twin", "lib/launch/twin.ts", `export const day = process.env.${PUBLIC_TWIN};\n`, "has no setting the browser can read"],
    ["a public twin in a test's comment", "lib/launch/twin.test.ts", `// ${PUBLIC_TWIN}\n`, "has no setting the browser can read"],
    ["a browser file that imports the reader", "app/strip.tsx", '"use client";\nimport { resolveLaunchNotice } from "@/lib/launch-day-server";\n', "is a browser file and imports the launch day's reader"],
    ["a browser file that loads it lazily", "app/strip.tsx", '"use client";\nconst reader = import("../lib/launch-day-server");\n', "is a browser file and imports the launch day's reader"],
    ["a component that imports it", "components/launch/strip.tsx", 'import { resolveLaunchNotice } from "@/lib/launch-day-server";\n', "a page's own server file asks it"],
  ])("%s is caught", (_name, path, source, expected) => {
    expect(violation(path, source)).toContain(expected);
  });

  it("the reader, a page's server file and a comment about the reader are let through", () => {
    expect(violation(READER, read(READER))).toBeNull();
    expect(violation("app/faq/page.tsx", 'import { resolveLaunchNotice } from "@/lib/launch-day-server";\n')).toBeNull();
    expect(violation("components/x.tsx", '"use client";\n// the answer comes from "@/lib/launch-day-server"\n')).toBeNull();
  });
});

const plans = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/entitlements-server", () => ({ resolveEntitlements: vi.fn(async () => ({ entitlements: { live: plans.on } })) }));

const jar = vi.hoisted(() => ({ values: {} as Record<string, string>, opened: 0 }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => {
    jar.opened += 1;
    return { get: (name: string) => (Object.hasOwn(jar.values, name) ? { name, value: jar.values[name] } : undefined) };
  }),
}));

const { resolveLaunchNoticeNow } = await import("@/lib/launch-day-server");

describe("the reader, asked on a request", () => {
  const NOW = new Date("2027-01-05T18:00:00Z");
  const SET = "2027-01-12";
  const PLAYED = "2027-06-01";

  function server(values: { nodeEnv?: string; picker?: string; setting?: string }) {
    vi.stubEnv("NODE_ENV", values.nodeEnv ?? "development");
    vi.stubEnv("SHAPER_TIER_PICKER", values.picker);
    vi.stubEnv(SETTING, values.setting);
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    plans.on = false;
    jar.values = {};
    jar.opened = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("answers the setting's day, and nothing with none or a mistyped one, which leaves one line in the log without what was typed", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    server({ nodeEnv: "production", setting: SET });
    expect(await resolveLaunchNoticeNow()).toEqual(launchNoticeAt(SET, false, NOW));
    for (const setting of [undefined, ""]) {
      server({ nodeEnv: "production", setting });
      expect(await resolveLaunchNoticeNow(), String(setting)).toEqual({ kind: "none" });
    }
    expect(logged).not.toHaveBeenCalled();
    const said = new Set<string>();
    for (const setting of ["2027-1-12", `${SET} `, `${SET}\n`, "a slip"]) {
      server({ nodeEnv: "production", setting });
      expect(await resolveLaunchNoticeNow(), setting).toEqual({ kind: "none" });
      expect(logged, setting).toHaveBeenCalledTimes(1);
      const words = logged.mock.calls[0].join(" ");
      expect(words).not.toContain(setting.trim());
      expect(words).not.toMatch(/\d/);
      said.add(words);
      logged.mockClear();
    }
    expect(said.size).toBe(1);
    logged.mockRestore();
  });

  it("a real build never opens the stand-in's cookie, even with the picker's setting there", async () => {
    jar.values = { [LAUNCH_DAY_COOKIE]: PLAYED };
    server({ nodeEnv: "production", picker: "1" });
    expect(await resolveLaunchNoticeNow()).toEqual({ kind: "none" });
    server({ nodeEnv: "production", picker: "1", setting: SET });
    expect(await resolveLaunchNoticeNow()).toEqual(launchNoticeAt(SET, false, NOW));
    expect(jar.opened).toBe(0);
  });

  it("a development server without the picker never opens it either", async () => {
    jar.values = { [LAUNCH_DAY_COOKIE]: PLAYED };
    server({});
    expect(await resolveLaunchNoticeNow()).toEqual({ kind: "none" });
    expect(jar.opened).toBe(0);
  });

  it("with the picker on, a test's cookie plays a day over the setting, and a cookie that is no day is passed over", async () => {
    server({ picker: "1", setting: SET });
    jar.values = { [LAUNCH_DAY_COOKIE]: PLAYED };
    expect(await resolveLaunchNoticeNow()).toEqual(launchNoticeAt(PLAYED, false, NOW));
    jar.values = { [LAUNCH_DAY_COOKIE]: "soon" };
    expect(await resolveLaunchNoticeNow()).toEqual(launchNoticeAt(SET, false, NOW));
  });

  it("with plans on it answers nothing, and opens no cookie", async () => {
    plans.on = true;
    server({ picker: "1", setting: SET });
    jar.values = { [LAUNCH_DAY_COOKIE]: PLAYED };
    expect(await resolveLaunchNoticeNow()).toEqual({ kind: "none" });
    expect(jar.opened).toBe(0);
  });
});
