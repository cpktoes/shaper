import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { BoardRoom } from "@/lib/entitlements/board-limits";
import { LIMITS, TIER_IDS, TIER_NAMES, type TierId } from "@/lib/entitlements/tier-table";
import {
  LIMIT_COPY,
  copyAskWords,
  copyWindowWords,
  headingCountWords,
  limitWindowWords,
  nameBoxLineWords,
  overLineWords,
  privateWindowWords,
  publicAskWords,
  saveFileName,
  saveWindowWords,
  stripWords,
} from "./limit-copy";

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
      body: `The ${FREE} plan saves ${FREE_SAVES} boards and you have ${FREE_SAVES}. To save this one, delete a board, or the ${LOW} plan saves ${LOW_SAVES}. This board stays open here.`,
    });
    expect(saveWindowWords(room("low", LOW_SAVES)).body).toBe(
      `The ${LOW} plan saves ${LOW_SAVES} boards and you have ${LOW_SAVES}. To save this one, delete a board, or the ${HIGH} plan saves ${HIGH_SAVES}. This board stays open here.`,
    );
  });

  it("over the number: the same two facts and how far to come down, never a count in front of a smaller number (D-20)", () => {
    expect(saveWindowWords(room("free", 12)).body).toBe(
      `The ${FREE} plan saves ${FREE_SAVES} boards and you have 12. To save a new one, get under ${FREE_SAVES}, or the ${LOW} plan saves ${LOW_SAVES}. This board stays open here.`,
    );
  });

  it("the top plan's window names no plan above it", () => {
    expect(saveWindowWords(room("high", HIGH_SAVES)).body).toBe(
      `The ${HIGH} plan saves ${HIGH_SAVES} boards and you have ${HIGH_SAVES}. To save this one, delete a board. This board stays open here.`,
    );
    expect(saveWindowWords(room("high", HIGH_SAVES + 5)).body).toBe(
      `The ${HIGH} plan saves ${HIGH_SAVES} boards and you have ${HIGH_SAVES + 5}. To save a new one, get under ${HIGH_SAVES}. This board stays open here.`,
    );
  });

  it("a rack that had room again by the time it was counted says so, rather than quote a count that reads as room", () => {
    const { body } = saveWindowWords(room("free", FREE_SAVES - 1));
    expect(body).toBe(`The ${FREE} plan saves ${FREE_SAVES} boards and your rack was full a moment ago. Press Save to try again. This board stays open here.`);
  });

  it("every tier's window names that tier, and says the board stays open", () => {
    for (const tier of TIER_IDS) {
      const { title, body } = saveWindowWords(room(tier, LIMITS[tier].savedBoards));
      expect(title).toBe(LIMIT_COPY.rackFullTitle);
      expect(body.startsWith(`The ${TIER_NAMES[tier]} plan saves ${LIMITS[tier].savedBoards} boards`), tier).toBe(true);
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

describe("copyWindowWords: a copy refused because the rack is full (D-02, D-17)", () => {
  it("at the number: the same two facts, worded for the board being copied", () => {
    expect(copyWindowWords(room("free", FREE_SAVES), "Fish")).toEqual({
      title: "Your rack is full",
      body: `The ${FREE} plan saves ${FREE_SAVES} boards and you have ${FREE_SAVES}. To copy Fish, delete a board, or the ${LOW} plan saves ${LOW_SAVES}.`,
    });
  });

  it("over the number it says how far to come down, and the top plan names no plan above it", () => {
    expect(copyWindowWords(room("low", 40), "Salt Fish").body).toBe(
      `The ${LOW} plan saves ${LOW_SAVES} boards and you have 40. To copy Salt Fish, get under ${LOW_SAVES}, or the ${HIGH} plan saves ${HIGH_SAVES}.`,
    );
    expect(copyWindowWords(room("high", HIGH_SAVES), "Fish").body).toBe(
      `The ${HIGH} plan saves ${HIGH_SAVES} boards and you have ${HIGH_SAVES}. To copy Fish, delete a board.`,
    );
  });

  it("a board whose name is blank is still spoken of", () => {
    expect(copyWindowWords(room("free", FREE_SAVES), "  ").body).toContain("To copy this board, delete a board");
  });

  it("a rack that had room again by the time it was counted says so", () => {
    expect(copyWindowWords(room("free", FREE_SAVES - 1), "Fish").body).toBe(
      `The ${FREE} plan saves ${FREE_SAVES} boards and your rack was full a moment ago. Press Duplicate to try again.`,
    );
  });
});

describe("privateWindowWords: a board refused private because the private boards are used up (D-07)", () => {
  const LOW_PRIVATE = LIMITS.low.privateBoards;

  it("at the number: all of them are used, the ways forward, and that nothing changes on the board", () => {
    expect(privateWindowWords(room("low", 12, LOW_PRIVATE))).toEqual({
      title: `All ${LOW_PRIVATE} private boards are used`,
      body: `Make another board public or delete one, or the ${HIGH} plan keeps every board private. Nothing changes on this board.`,
    });
  });

  it("above the number the title says what the plan keeps and how many they have, never a count in front of a smaller number", () => {
    const words = privateWindowWords(room("low", 25, 20));
    expect(words.title).toBe(`The ${LOW} plan keeps ${LOW_PRIVATE} boards private and you have 20`);
    // One board made public would not be enough from here, so the way forward is the number to get under.
    expect(words.body).toBe(
      `To make this one private, get under ${LOW_PRIVATE} private boards, or the ${HIGH} plan keeps every board private. Nothing changes on this board.`,
    );
  });

  it("the top plan's window names no plan above it", () => {
    expect(privateWindowWords(room("high", HIGH_SAVES, LIMITS.high.privateBoards)).body).toBe(
      "Make another board public or delete one. Nothing changes on this board.",
    );
  });

  it("a plan with no private boards says so, and which plan has them", () => {
    expect(privateWindowWords(room("free", 2, 0))).toEqual({
      title: `The ${FREE} plan keeps no boards private`,
      body: `The ${LOW} plan keeps ${LOW_PRIVATE} boards private. Nothing changes on this board.`,
    });
  });

  it("private boards that were free again by the time they were counted say so", () => {
    expect(privateWindowWords(room("low", 12, LOW_PRIVATE - 1))).toEqual({
      title: `The ${LOW} plan keeps ${LOW_PRIVATE} boards private`,
      body: "Your private boards were all used a moment ago. Try again. Nothing changes on this board.",
    });
  });
});

describe("limitWindowWords: the one window's words, by what was refused", () => {
  const full = room("free", FREE_SAVES);
  const used = room("low", 12, LIMITS.low.privateBoards);

  it("a refused save reads as the save window, a refused copy as the copy window", () => {
    expect(limitWindowWords({ kind: "save", reason: "board-limit", room: full, name: "Fish" })).toEqual(saveWindowWords(full));
    expect(limitWindowWords({ kind: "copy", reason: "board-limit", room: full, name: "Fish" })).toEqual(copyWindowWords(full, "Fish"));
  });

  it("a board refused private reads as the private window, with or without a reason", () => {
    expect(limitWindowWords({ kind: "private", room: used })).toEqual(privateWindowWords(used));
    expect(limitWindowWords({ kind: "private", reason: "private-limit", room: used, name: "Fish" })).toEqual(privateWindowWords(used));
  });

  it("a save or a copy refused for the private boards never says the rack is full", () => {
    for (const kind of ["save", "copy"] as const) {
      const words = limitWindowWords({ kind, reason: "private-limit", room: used, name: "Fish" });
      expect(words, kind).toEqual(privateWindowWords(used));
      expect(words.title, kind).not.toBe(LIMIT_COPY.rackFullTitle);
    }
  });

  it("a copy with no name to say is still worded", () => {
    expect(limitWindowWords({ kind: "copy", reason: "board-limit", room: full }).body).toContain("To copy this board,");
  });
});

describe("stripWords: the strip over a never-saved board when the rack is full (D-01)", () => {
  it("at the number it counts against the plan", () => {
    expect(stripWords(room("free", FREE_SAVES)).text).toBe(`Your rack is full: ${FREE_SAVES} of ${FREE_SAVES} boards saved.`);
    expect(stripWords(room("low", LOW_SAVES)).text).toBe(`Your rack is full: ${LOW_SAVES} of ${LOW_SAVES} boards saved.`);
  });

  it("above the number it says what the plan saves and how many they have (D-20)", () => {
    expect(stripWords(room("free", 12)).text).toBe(`The ${FREE} plan saves ${FREE_SAVES} boards and you have 12.`);
  });

  it("carries the dismiss button's spoken label", () => {
    expect(stripWords(room("free", FREE_SAVES)).dismissLabel).toBe("Dismiss");
  });

  it("never says full of a rack with room", () => {
    expect(stripWords(room("free", FREE_SAVES - 1)).text).toBe(`${FREE_SAVES - 1} of ${FREE_SAVES} boards saved.`);
  });
});

describe("headingCountWords and overLineWords: the Board Rack's heading (D-05, D-11, D-15)", () => {
  it("counts against the plan's number", () => {
    expect(headingCountWords(2, 3)).toBe("2 of 3 boards");
    expect(headingCountWords(1, 3)).toBe("1 of 3 boards");
    expect(headingCountWords(12, 25)).toBe("12 of 25 boards");
    expect(headingCountWords(94, 100)).toBe("94 of 100 boards");
    expect(headingCountWords(0, 3)).toBe("0 of 3 boards");
  });

  it("over the number it is the plain count, never 12 of 3", () => {
    expect(headingCountWords(12, 3)).toBe("12 boards");
    expect(headingCountWords(4, 3)).toBe("4 boards");
    expect(headingCountWords(1, 0)).toBe("1 board");
  });

  it("the over line is the ruled sentence, with see plans as the words that become a link (D-15)", () => {
    expect(overLineWords(room("free", 12))).toEqual({
      text: `The ${FREE} plan saves ${FREE_SAVES} boards. You keep all 12, and they open, edit and save as before. To save a new one, get under ${FREE_SAVES} or see plans.`,
      linkWords: "see plans",
    });
    const { text, linkWords } = overLineWords(room("low", 40));
    expect(text).toBe(`The ${LOW} plan saves ${LOW_SAVES} boards. You keep all 40, and they open, edit and save as before. To save a new one, get under ${LOW_SAVES} or see plans.`);
    // The link's words stand once in the sentence, so the page can cut the sentence around them.
    expect(text.split(linkWords!)).toHaveLength(2);
    expect(text).not.toMatch(/print/i);
  });

  it("the top plan's over line has no plan to point at and no link words", () => {
    expect(overLineWords(room("high", HIGH_SAVES + 5))).toEqual({
      text: `The ${HIGH} plan saves ${HIGH_SAVES} boards. You keep all ${HIGH_SAVES + 5}, and they open, edit and save as before. To save a new one, get under ${HIGH_SAVES}.`,
      linkWords: null,
    });
  });

  it("under the number it promises nothing about getting under it", () => {
    const { text, linkWords } = overLineWords(room("free", 2));
    expect(text).toBe(`The ${FREE} plan saves ${FREE_SAVES} boards. You keep all 2, and they open, edit and save as before.`);
    expect(linkWords).toBeNull();
  });
});

describe("nameBoxLineWords: which board a new one will be (D-06)", () => {
  it("says the new board's place against the plan's number", () => {
    expect(nameBoxLineWords(1, 3)).toBe("This will be board 2 of 3.");
    expect(nameBoxLineWords(0, 3)).toBe("This will be board 1 of 3.");
    expect(nameBoxLineWords(24, 25)).toBe("This will be board 25 of 25.");
  });

  it("is left out whenever the new board would not fit", () => {
    expect(nameBoxLineWords(3, 3)).toBeNull();
    expect(nameBoxLineWords(12, 3)).toBeNull();
    expect(nameBoxLineWords(100, 100)).toBeNull();
  });

  it("is left out for a count that is no count", () => {
    expect(nameBoxLineWords(-1, 3)).toBeNull();
    expect(nameBoxLineWords(1.5, 3)).toBeNull();
    expect(nameBoxLineWords(Number.NaN, 3)).toBeNull();
  });
});

describe("publicAskWords: making a board public that couldn't be made private again (D-08)", () => {
  it("says how many private boards they have, what the plan keeps, and that this one can't come back until they are under it", () => {
    const LOW_PRIVATE = LIMITS.low.privateBoards;
    expect(publicAskWords(20, LOW_PRIVATE, "low", "Salt Fish")).toEqual({
      title: 'Make "Salt Fish" public?',
      body: `You have 20 private boards and the ${LOW} plan keeps ${LOW_PRIVATE}. You won't be able to make this one private again until you're under ${LOW_PRIVATE}.`,
      confirm: "Make Public",
      cancel: "Cancel",
    });
  });
});

describe("copyAskWords: duplicating a private board whose copy would be public (D-13)", () => {
  it("is the ruled sentence, with Duplicate and Cancel", () => {
    expect(copyAskWords()).toEqual({
      title: "Duplicate this board?",
      body: "This board is private. The copy will be in the Shop.",
      confirm: "Duplicate",
      cancel: "Cancel",
    });
  });
});

describe("no surface ever says 12 of 3 or board 4 of 3 (D-20)", () => {
  /** True when every "N of M" in the text has N at or under M. */
  function countsStayUnderTheirLimits(text: string): boolean {
    return [...text.matchAll(/(\d+) of (\d+)/g)].every(([, n, m]) => Number(n) <= Number(m));
  }

  /** Every sentence every word function writes for these numbers. */
  function everySentence(tier: TierId, count: number, limit: number): string[] {
    const numbers: BoardRoom = { tier, saved: count, savedLimit: limit, private: count, privateLimit: limit };
    const ask = publicAskWords(count, limit, tier, "Fish");
    const copyAsk = copyAskWords();
    return [
      ...Object.values(saveWindowWords(numbers)),
      ...Object.values(copyWindowWords(numbers, "Fish")),
      ...Object.values(privateWindowWords(numbers)),
      stripWords(numbers).text,
      headingCountWords(count, limit),
      overLineWords(numbers).text,
      nameBoxLineWords(count, limit) ?? "",
      ask.title,
      ask.body,
      copyAsk.title,
      copyAsk.body,
    ];
  }

  it("the check itself tells a count above its limit from one under it", () => {
    expect(countsStayUnderTheirLimits("12 of 3 boards")).toBe(false);
    expect(countsStayUnderTheirLimits("This will be board 4 of 3.")).toBe(false);
    expect(countsStayUnderTheirLimits("3 of 3 boards saved. 2 of 5 private boards used")).toBe(true);
    expect(countsStayUnderTheirLimits("no numbers at all")).toBe(true);
  });

  it("every word function, for every count from 0 to 120 against limits of 3, 5, 25 and 100, on every tier", () => {
    const offenders: string[] = [];
    let read = 0;
    for (const tier of TIER_IDS) {
      for (const limit of [3, 5, 25, 100]) {
        for (let count = 0; count <= 120; count += 1) {
          for (const sentence of everySentence(tier, count, limit)) {
            read += 1;
            if (!countsStayUnderTheirLimits(sentence)) offenders.push(`${tier} ${count}/${limit}: ${sentence}`);
            if (/[\u2014\u2013]/.test(sentence)) offenders.push(`a dash in: ${sentence}`);
            if (/undefined|null|NaN/.test(sentence)) offenders.push(`a missing value in: ${sentence}`);
          }
        }
      }
    }
    expect(read).toBeGreaterThan(15_000);
    expect(offenders).toEqual([]);
  });

  it("wherever a sentence names a plan, the word plan follows its name (D-23)", () => {
    const offenders: string[] = [];
    let naming = 0;
    const bare = new RegExp(`\\b(?:${Object.values(TIER_NAMES).join("|")})\\b(?! plan\\b)`);
    for (const tier of TIER_IDS) {
      for (const count of [0, 2, 3, 4, 5, 20, 25, 100, 120]) {
        for (const limit of [0, 1, 3, 5, 25, 100]) {
          for (const sentence of everySentence(tier, count, limit)) {
            if (Object.values(TIER_NAMES).some((name) => sentence.includes(name))) naming += 1;
            if (bare.test(sentence)) offenders.push(sentence);
            // The start of a sentence takes a capital, and the middle of one does not.
            if (/(?:^|[.?!] )the /.test(sentence) || /[^.?!] The (?!copy)/.test(sentence)) offenders.push(`the wrong case in: ${sentence}`);
          }
        }
      }
    }
    expect(naming).toBeGreaterThan(300);
    expect(offenders).toEqual([]);
  });

  it("above the number each surface still says how many the shaper has, as a plain fact", () => {
    const over = room("free", 12);
    for (const sentence of [saveWindowWords(over).body, copyWindowWords(over, "Fish").body, stripWords(over).text, overLineWords(over).text]) {
      expect(sentence).toContain("12");
      expect(sentence.toLowerCase()).toContain(`the ${FREE} plan saves ${FREE_SAVES} boards`.toLowerCase());
    }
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
