import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { proFileLine } from "@/components/pro-files/pro-file-copy";
import { LOCK_REFUSAL_FEATURES, lockRefusal } from "@/components/locks/lock-copy";
import { lockOf, lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES, type FeatureId } from "@/lib/entitlements/tier-table";
import { THREE_D_COPY } from "./three-d-copy";

/**
 * The 3D page's three export padlocks (Phase 27, TIER-04, TIER-05, D-06, D-16), pinned on the source: comments stripped, a
 * structural property checked. The screen is one large client component with no test harness of its own;
 * `e2e/locks-design.spec.ts` presses the real buttons.
 *
 * What it holds: one lock per file, so a tier table that parts STEP from the 3D .dxf locks one button and opens the other;
 * today's greyed pair is drawn only before charging starts, so a shaper whose record could not be read is never shown it;
 * the server's refusal reads which plan has the file once charging is on, and today's words until then; and a padlocked
 * button is never greyed, never blocked and never asks the server.
 */

function code(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const screen = code("./three-d-screen.tsx");
const controls = code("./three-d-controls.tsx");

const count = (source: string, text: string) => source.split(text).length - 1;

/** The source from `from` up to the next `to` after it. Fails when either is missing. */
function between(source: string, from: string, to: string): string {
  const start = source.indexOf(from);
  expect(start, `the source holds ${from}`).toBeGreaterThanOrEqual(0);
  const end = source.indexOf(to, start + from.length);
  expect(end, `the source holds ${to} after ${from}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

const FILES = [
  { feature: "brd-export", lock: "brdLock" },
  { feature: "step-export", lock: "stepLock" },
  { feature: "dxf-export", lock: "dxfLock" },
] as const;

describe("the 3D screen asks one lock per file", () => {
  it.each(FILES)("$feature: lockOf is asked once, and its answer is handed to the panel", ({ feature, lock }) => {
    expect(count(screen, `lockOf(entitlements, "${feature}")`)).toBe(1);
    expect(screen).toContain(`const ${lock} = lockOf(entitlements, "${feature}");`);
    expect(screen).toContain(`${lock}={${lock}}`);
  });

  it("the two lines Phase 25 pinned are still there, word for word", () => {
    expect(screen).toContain("const entitlements = useEntitlements();");
    expect(screen).toContain('const proFiles = entitlements.has("step-export") && entitlements.has("dxf-export");');
  });

  it("once charging is on each CAD button may ask by its own lock; until then by today's pair", () => {
    expect(screen).toContain('const stepAllowed = entitlements.live ? stepLock === "open" : proFiles;');
    expect(screen).toContain('const dxfAllowed = entitlements.live ? dxfLock === "open" : proFiles;');
    expect(screen).toMatch(/useServerCadFile\(\s*"step",\s*stepAllowed,/);
    expect(screen).toMatch(/useServerCadFile\(\s*"dxf",\s*dxfAllowed,/);
  });

  it("the greyed pair is drawn only before charging starts, so an unreadable record never sees it (D-16)", () => {
    expect(count(screen, '"locked"')).toBe(1);
    expect(screen).toContain('!entitlements.live && !proFiles ? "locked" : !built.ok ? "cant-build" : "ready"');
    // And the lock rule answers that shaper open for all three files.
    for (const { feature } of FILES) {
      expect(lockOf({ live: true, unreadable: true, has: () => false }, feature), feature).toBe("open");
    }
  });

  it("a table that parts STEP from the 3D .dxf locks one and opens the other", () => {
    const has = (feature: FeatureId) => feature === "step-export";
    expect(lockOf({ live: true, unreadable: false, has }, "step-export")).toBe("open");
    expect(lockOf({ live: true, unreadable: false, has }, "dxf-export")).toBe("padlock");
  });

  it("a padlocked .brd is refused before anything is worked out or asked for", () => {
    const body = between(screen, "const onExport = () => {", "fetchProFile(");
    expect(body.slice(body.indexOf("{") + 1).trimStart()).toMatch(/^if \(brdLock === "padlock"\) return;/);
  });
});

describe("the server's refusal reads by the switch", () => {
  it("the CAD hook's line takes its words from the hook's argument, never today's line straight in", () => {
    const hook = between(screen, "function useServerCadFile(", "return { state, press };");
    expect(hook).toContain("refusedByPlan: string");
    expect(hook).toContain("locked: refusedByPlan, signedIn: true");
    expect(hook).not.toContain("exportCadLocked");
  });

  it.each(["step-export", "dxf-export"])("%s: which plan has it once charging is on, today's premium line until then", (feature) => {
    expect(screen).toContain(`entitlements.live ? lockRefusal("${feature}") : THREE_D_COPY.exportCadLocked`);
  });

  it("a record the server could not read is never told a plan is missing, in either set of words", () => {
    const outcome = { kind: "refused", code: "unreadable", minutes: null } as const;
    for (const feature of LOCK_REFUSAL_FEATURES) {
      const line = proFileLine(outcome, { failed: THREE_D_COPY.exportFailed, locked: lockRefusal(feature) });
      expect(line, feature).toBe(THREE_D_COPY.exportFailed);
    }
  });

  it("each file's refusal names the plan the table gives it", () => {
    for (const { feature } of FILES) expect(lockRefusal(feature)).toContain(TIER_NAMES[lockTierOf(feature)]);
  });
});

describe("the panel's three padlocked buttons (D-06)", () => {
  /** Each button's locked branch, from its own lock's check to today's button. */
  const branches = FILES.map(({ feature, lock }) => ({
    feature,
    branch: between(controls, feature === "brd-export" ? '{lock === "padlock" ? (' : `{${lock} === "padlock" ? (`, ") : ("),
  }));
  const shared = between(controls, "function PadlockedExportButton(", "\nfunction ExportSection(");

  it.each(branches)("$feature: its locked branch draws the one padlocked button, for its own window, with nothing greyed", ({ feature, branch }) => {
    expect(branch).toContain("<PadlockedExportButton");
    expect(branch).toContain(`subject="${feature}"`);
    expect(branch).not.toMatch(/aria-disabled|aria-describedby|opacity-50|pointer-events|\bdisabled\b|role="status"|onExport/);
  });

  it("the padlocked button itself: lock-exempt, named for its plan, never disabled, and a press only opens the window", () => {
    const tag = between(shared, "<Button", "<PadlockInline />");
    expect(tag).toContain("data-lock-exempt");
    expect(tag).toContain("aria-label={lockedName(text, feature)}");
    expect(tag).toContain('title=""');
    expect(tag).toContain("onClick={() => setWindowOpen(true)}");
    const drawn = shared.slice(shared.indexOf("return ("));
    expect(drawn).not.toMatch(/aria-disabled|aria-describedby|opacity-50|pointer-events|\bdisabled\b/);
    expect(drawn).toContain("<PlanLockDialog subject={subject} open={windowOpen}");
  });

  it("the three locks are open unless the screen says otherwise, so a panel drawn without them is today's", () => {
    for (const { lock } of FILES) expect(controls).toContain(`${lock} = "open",`);
  });
});
