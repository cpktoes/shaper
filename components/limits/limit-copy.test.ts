import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { BoardRoom } from "@/lib/entitlements/board-limits";
import { LIMITS, TIER_IDS, TIER_NAMES, type TierId } from "@/lib/entitlements/tier-table";
import { LIMIT_COPY, saveFileName, saveWindowWords } from "./limit-copy";

/**
 * The saved-board limit's words (Phase 28), held line for line. A tier's name is read from the tier table and a plan's
 * number from its limits, here as in the copy file itself: neither is typed, so renaming a plan or changing what it
 * saves moves every sentence and every expectation together.
 */

const SOURCE = readFileSync(new URL("./limit-copy.ts", import.meta.url), "utf8");

/** The numbers a refusal carries for a shaper on `tier` with `saved` boards. */
function room(tier: TierId, saved: number, privateBoards = 0): BoardRoom {
  return { tier, saved, savedLimit: LIMITS[tier].savedBoards, private: privateBoards, privateLimit: LIMITS[tier].privateBoards };
}

const FREE = TIER_NAMES.free;
const LOW = TIER_NAMES.low;
const HIGH = TIER_NAMES.high;
const FREE_SAVES = LIMITS.free.savedBoards;
const LOW_SAVES = LIMITS.low.savedBoards;
const HIGH_SAVES = LIMITS.high.savedBoards;

describe("the window's buttons", () => {
  it("are See Plans, Go to My Boards, Save as a File and Not Now", () => {
    expect(LIMIT_COPY.seePlans).toBe("See Plans");
    expect(LIMIT_COPY.myBoards).toBe("Go to My Boards");
    expect(LIMIT_COPY.saveFile).toBe("Save as a File");
    expect(LIMIT_COPY.notNow).toBe("Not Now");
  });

  it("Save as a File says the file's name once it is made, and says so when the browser would not make it", () => {
    expect(LIMIT_COPY.savedAsFile("Fish.shaper-board.json")).toBe("Saved as Fish.shaper-board.json.");
    expect(LIMIT_COPY.saveFileFailed).toBe("Couldn't save this board as a file. Try again.");
  });
});

describe("saveWindowWords: a new board refused because the rack is full (D-02)", () => {
  it("at the number: what the plan saves, how many they have, the two ways to make room, and that the board stays open", () => {
    expect(saveWindowWords(room("free", FREE_SAVES))).toEqual({
      title: "Your rack is full",
      body: `${FREE} saves ${FREE_SAVES} boards and you have ${FREE_SAVES}. To save this one, delete a board, or ${LOW} saves ${LOW_SAVES}. This board stays open here.`,
    });
    expect(saveWindowWords(room("low", LOW_SAVES)).body).toBe(
      `${LOW} saves ${LOW_SAVES} boards and you have ${LOW_SAVES}. To save this one, delete a board, or ${HIGH} saves ${HIGH_SAVES}. This board stays open here.`,
    );
  });

  it("over the number: the same two facts and how far to come down, never a count in front of a smaller number (D-20)", () => {
    expect(saveWindowWords(room("free", 12)).body).toBe(
      `${FREE} saves ${FREE_SAVES} boards and you have 12. To save a new one, get under ${FREE_SAVES}, or ${LOW} saves ${LOW_SAVES}. This board stays open here.`,
    );
  });

  it("the top plan's window names no plan above it", () => {
    expect(saveWindowWords(room("high", HIGH_SAVES)).body).toBe(
      `${HIGH} saves ${HIGH_SAVES} boards and you have ${HIGH_SAVES}. To save this one, delete a board. This board stays open here.`,
    );
    expect(saveWindowWords(room("high", HIGH_SAVES + 5)).body).toBe(
      `${HIGH} saves ${HIGH_SAVES} boards and you have ${HIGH_SAVES + 5}. To save a new one, get under ${HIGH_SAVES}. This board stays open here.`,
    );
  });

  it("a rack that had room again by the time it was counted says so, rather than quote a count that reads as room", () => {
    const { body } = saveWindowWords(room("free", FREE_SAVES - 1));
    expect(body).toBe(`${FREE} saves ${FREE_SAVES} boards and your rack was full a moment ago. Press Save to try again. This board stays open here.`);
  });

  it("every tier's window names that tier, and says the board stays open", () => {
    for (const tier of TIER_IDS) {
      const { title, body } = saveWindowWords(room(tier, LIMITS[tier].savedBoards));
      expect(title).toBe(LIMIT_COPY.rackFullTitle);
      expect(body.startsWith(`${TIER_NAMES[tier]} saves ${LIMITS[tier].savedBoards} boards`), tier).toBe(true);
      expect(body.endsWith(LIMIT_COPY.staysOpen), tier).toBe(true);
    }
  });
});

describe("saveFileName: the name Save as a File gives the file (D-03, D-14)", () => {
  it("is Untitled Board for a board with no name", () => {
    expect(LIMIT_COPY.untitledFile).toBe("Untitled Board");
    expect(saveFileName("")).toBe("Untitled Board");
    expect(saveFileName("   ")).toBe("Untitled Board");
  });

  it("is the name that was typed, trimmed", () => {
    expect(saveFileName(" Fish ")).toBe("Fish");
    expect(saveFileName("Salt Fish 5'10\"")).toBe("Salt Fish 5'10\"");
  });
});

describe("components/limits/limit-copy.ts as a file", () => {
  it("has no em dash and no en dash in any word a shaper reads", () => {
    const code = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/[\u2014\u2013]/);
  });

  it("types no tier's name: each comes from the tier table", () => {
    for (const name of Object.values(TIER_NAMES)) expect(SOURCE, name).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(SOURCE).toMatch(/TIER_NAMES\[/);
  });

  it("imports the tier table and the rule, and nothing from the board, a photo or the server", () => {
    const imports = [...SOURCE.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]).sort();
    expect(imports).toEqual(["@/lib/entitlements/board-limits", "@/lib/entitlements/tier-table"]);
  });
});
