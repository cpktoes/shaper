import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the top bar's Save (Phase 28, plan 28-10): what it is waiting for belongs to the board it was
 * asked about, and to no other. The button stays on the page while the shaper opens another board, so each thing it
 * remembers is compared with the store's board-on-screen number. `e2e/late-answers.spec.ts` walks what a browser can.
 */

const SOURCE = readFileSync(new URL("./save-button.tsx", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n")
  .map((line) => line.replace(/\/\/.*$/, ""))
  .join("\n");

/** One of the component's own functions, from its `const` to the line that closes it. */
function bodyOf(name: string): string {
  const start = SOURCE.indexOf(`  const ${name} = `);
  expect(start, name).toBeGreaterThan(0);
  return SOURCE.slice(start, SOURCE.indexOf("\n  };", start));
}

describe("save-button.tsx: what Save is waiting for belongs to the board it was about", () => {
  it("reads the board on screen from the store", () => {
    expect(SOURCE).toMatch(/\bboardOnScreen\b[^;]*\} = useDesign\(\);/);
  });

  it("Saving… shows only for the board whose first save is on its way", () => {
    expect(SOURCE).toMatch(/const savingThisBoard = firstSaveInFlight === boardOnScreen;/);
    expect(SOURCE).toMatch(/disabled=\{savingThisBoard\}/);
    expect(SOURCE).toMatch(/\{savingThisBoard \? "Saving…" : "Save"\}/);
    const body = bodyOf("runFirstSave");
    expect(body).toMatch(/const board = boardOnScreen;\s*setFirstSaveInFlight\(board\);/);
    // An older board's save finishing never ends a newer board's.
    expect(body).toMatch(/finally \{\s*setFirstSaveInFlight\(\(prev\) => \(prev === board \? null : prev\)\);/);
  });

  it("Not saved shows only for the board whose first save failed", () => {
    expect(SOURCE).toMatch(/const failedThisBoard = firstSaveError\?\.board === boardOnScreen;/);
    expect(SOURCE).toMatch(/\{failedThisBoard \? \(/);
    expect(SOURCE).toMatch(/setFirstSaveError\(\{ board: boardOnScreen, line: /);
  });

  it("a save waiting for a display name is forgotten once another board has the screen, before anything could run it", () => {
    const forgets = SOURCE.search(
      /if \(resumeSaveBoard\.current === boardOnScreen\) return;\s*resumeSaveBoard\.current = boardOnScreen;\s*resumeSaveAfterName\.current = null;\s*\}, \[boardOnScreen\]\);/,
    );
    expect(forgets).toBeGreaterThan(0);
    // Effects run in order: a name and another board arriving together still forget first.
    expect(forgets).toBeLessThan(SOURCE.indexOf("const waiting = resumeSaveAfterName.current;"));
  });

  it("holds the choose-a-plan window back while this board's first save is on its way or waits for a display name (Phase 32)", () => {
    expect(SOURCE).toMatch(/const firstSaveUnfinished = savingThisBoard \|\| waitsForName === boardOnScreen;/);
    expect(SOURCE).toMatch(/useEffect\(\(\) => \(firstSaveUnfinished \? holdPlanChoice\(\) : undefined\), \[firstSaveUnfinished\]\);/);
    expect(bodyOf("runFirstSave")).toMatch(/if \(error instanceof NoDisplayNameError\) setWaitsForName\(board\);/);
    // Let go in the same step that sends the save again, so there is no moment between the two.
    expect(SOURCE).toMatch(/setWaitsForName\(null\);\s*setFirstSaveError\(null\);\s*runFirstSave\(waiting\)/);
  });

  it("the name box belongs to the board it was opened for, so an older board's answer never closes a newer board's box", () => {
    expect(SOURCE).toMatch(/const namePromptOpen = namePromptBoard === boardOnScreen;/);
    expect(bodyOf("setNamePromptOpen")).toMatch(/next \? boardOnScreen : prev === boardOnScreen \? null : prev/);
    expect(SOURCE).toMatch(/<BoardNamePrompt\s+key=\{boardOnScreen\}/);
  });

  it("a press that waited for the rack's count goes no further once another board has the screen", () => {
    const body = bodyOf("startSave");
    const waited = body.indexOf("if (full !== false && (await full)) return;");
    const moved = body.indexOf("if (boardNow.current !== boardOnScreen) return;");
    expect(waited).toBeGreaterThan(0);
    expect(moved).toBeGreaterThan(waited);
    expect(body.indexOf("setNamePromptOpen(true)")).toBeGreaterThan(moved);
    expect(body.indexOf("runFirstSave(")).toBeGreaterThan(moved);
  });
});
