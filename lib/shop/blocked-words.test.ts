import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { guideFixtureBoards } from "@/lib/geometry/__fixtures__/guide-fixture-boards";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { standInRackRows } from "@/lib/models/rack-stand-in";
import { BLOCKED_WORDS, HONEST_FORMS, STRONG_ANYWHERE, STRONG_WITH_ENDINGS } from "./blocked-words.list";
import { BLOCKED_WORD_SOURCE, isBlockedName, normaliseName } from "./blocked-words";

/**
 * Phase 21's blocked-word filter (R8, D-17, D-25): the pruned LDNOOBW list, the cleaner-upper that undoes
 * case, accents, number-for-letter tricks and stretched letters, and the whole-word match. The 82-name
 * sample is the proof that a real shaper's board is never refused; the walk at the bottom is the proof
 * that the list never reaches a browser.
 */

describe("normaliseName: how a name is cleaned up before it is matched", () => {
  it("undoes number-for-letter tricks", () => {
    expect(normaliseName("Sh1t Stick")).toBe("shit stick");
    expect(normaliseName("5h!t")).toBe("shit");
    expect(normaliseName("@$$")).toBe("ass");
  });

  it("keeps a doubled letter, so ass is not as", () => {
    expect(normaliseName("a$$ hat")).toBe("ass hat");
    expect(normaliseName("Bob's Fish")).toBe("bob s fish");
  });

  it("cuts a letter stretched to three or more back to two", () => {
    expect(normaliseName("Fuuuuck")).toBe("fuuck");
    expect(normaliseName("Shiiit")).toBe("shiit");
  });

  it("drops accents and lowercases", () => {
    expect(normaliseName("Café Racer")).toBe("cafe racer");
    expect(normaliseName("ÉCLAIR")).toBe("eclair");
  });

  it("turns punctuation into one space and trims", () => {
    expect(normaliseName("  Semi-Gun!!  ")).toBe("semi gun");
    expect(normaliseName("Step-Up 6'6\"")).toBe("step up");
  });

  it("reads a number standing alone as a number, not a disguised word", () => {
    expect(normaliseName("Model 717")).toBe("model");
    expect(normaliseName("455")).toBe("");
  });

  it("answers the empty string to anything that is not a string", () => {
    expect(normaliseName(42)).toBe("");
    expect(normaliseName(null)).toBe("");
    expect(normaliseName(undefined)).toBe("");
    expect(normaliseName({})).toBe("");
    expect(normaliseName("")).toBe("");
  });
});

describe("isBlockedName: a blocked word, whole, is refused", () => {
  it("catches the word plain and in capitals, with blanks around it", () => {
    expect(isBlockedName("SHIT")).toBe(true);
    expect(isBlockedName(" shit ")).toBe(true);
    expect(isBlockedName("Total Shit Show")).toBe(true);
  });

  it("catches the number-for-letter disguises", () => {
    expect(isBlockedName("Sh1t Stick")).toBe(true);
    expect(isBlockedName("a$$ hat")).toBe(true);
    expect(isBlockedName("5h!t")).toBe(true);
    expect(isBlockedName("Shit!")).toBe(true);
  });

  it("catches a word stretched on purpose", () => {
    expect(isBlockedName("Shiiiit")).toBe(true);
    expect(isBlockedName("Fuuuuck Off")).toBe(true);
    expect(isBlockedName("Asssss")).toBe(true);
  });

  it("catches a word with its accent or a hyphen in front of it", () => {
    expect(isBlockedName("Big-Shít")).toBe(true);
  });

  it("matches a multi-word entry as a whole phrase, however it is spaced or capitalised", () => {
    const phrase = BLOCKED_WORDS.find((entry) => entry === "blow job");
    expect(phrase).toBe("blow job");
    expect(isBlockedName("Blow Job")).toBe(true);
    expect(isBlockedName("  BLOW    JOB  Special")).toBe(true);
    expect(isBlockedName("Blow-Job")).toBe(true);
    expect(isBlockedName("Blow My Job")).toBe(false);
  });

  it("is refused whichever way the list spells a phrase", () => {
    for (const entry of ["dirty sanchez", "golden shower", "dry hump", "date rape"]) {
      expect(BLOCKED_WORDS).toContain(entry);
      expect(isBlockedName(entry)).toBe(true);
      expect(isBlockedName(entry.toUpperCase())).toBe(true);
    }
  });
});

describe("isBlockedName: an ordinary name is not", () => {
  it("answers false to nothing, blanks and junk, and never throws", () => {
    expect(isBlockedName("")).toBe(false);
    expect(isBlockedName("   ")).toBe(false);
    expect(isBlockedName("\n\t")).toBe(false);
    expect(isBlockedName(null)).toBe(false);
    expect(isBlockedName(undefined)).toBe(false);
    expect(isBlockedName(42)).toBe(false);
    expect(isBlockedName({ name: "shit" })).toBe(false);
    expect(isBlockedName(["shit"])).toBe(false);
    expect(isBlockedName(Symbol("shit"))).toBe(false);
    expect(isBlockedName("\u0000\uD800")).toBe(false);
    expect(isBlockedName("surf ".repeat(20_000))).toBe(false);
  });

  const TRICKY = [
    "Classic",
    "Scunthorpe",
    "Spoon",
    "Magic Board",
    "Cockatoo",
    "Assassin",
    "Grasshopper",
    "Bass",
    "Titan",
    "Cumbria",
    "Analog",
    "Penistone",
    "Lightwater",
    "Dickens",
    "Hancock",
    "Analysis",
    "Essex",
    "Sussex",
    "Middlesex",
    "Clitheroe",
    "Matsushita",
    "Mishit",
    "Hot Water",
  ];

  it.each(TRICKY)("a rude word hidden inside %s does not block it", (name) => {
    expect(isBlockedName(name)).toBe(false);
  });

  it("does not block a small word that an entry squeezes down to", () => {
    expect(isBlockedName("As Good As It Gets")).toBe(false);
    expect(isBlockedName("Bob's Twin")).toBe(false);
    expect(isBlockedName("Con Air")).toBe(false);
  });

  it("does not read a model number as a disguised word", () => {
    expect(isBlockedName("Boeing 717")).toBe(false);
    expect(isBlockedName("Model 455 Fish")).toBe(false);
  });

  it("lets the pruned entries through", () => {
    expect(isBlockedName("Dick Brewer Gun")).toBe(false);
    expect(isBlockedName("Sexy Fish")).toBe(false);
    expect(isBlockedName("Butt Crack Swallow")).toBe(false);
    expect(isBlockedName("Sex Wax Special")).toBe(false);
    expect(isBlockedName("Hardcore Gun")).toBe(false);
  });
});

describe("the list itself", () => {
  it("names its source", () => {
    expect(BLOCKED_WORD_SOURCE).toBe("LDNOOBW/en, CC-BY-4.0, pruned (D-25)");
    const header = readFileSync(fileURLToPath(new URL("./blocked-words.list.ts", import.meta.url)), "utf8");
    expect(header).toContain("CC-BY-4.0");
    expect(header).toContain("LDNOOBW");
  });

  it("holds no ordinary first name or mild word the founder pruned", () => {
    for (const pruned of ["dick", "butt", "sexy", "sex", "hell", "damn", "crap", "bloody"]) {
      expect(BLOCKED_WORDS).not.toContain(pruned);
    }
  });

  it("is lowercase, trimmed, free of duplicates and not empty", () => {
    expect(BLOCKED_WORDS.length).toBeGreaterThan(300);
    for (const entry of BLOCKED_WORDS) {
      expect(entry).toBe(entry.trim());
      expect(entry).toBe(entry.toLowerCase());
      expect(entry.length).toBeGreaterThan(0);
    }
    expect(new Set(BLOCKED_WORDS).size).toBe(BLOCKED_WORDS.length);
  });

  it("is still a list that refuses something real: every entry that cleans up to a word blocks itself", () => {
    const refused = BLOCKED_WORDS.filter((entry) => normaliseName(entry) !== "").every((entry) => isBlockedName(entry));
    expect(refused).toBe(true);
  });
});

describe("quick 261228-f4z: the forms of the strongest words are refused", () => {
  it.each(["fucker", "Fucker", "FUCKER", "The Fucker 5'10"])("refuses the word that reached the Shop: %s", (name) => {
    expect(isBlockedName(name)).toBe(true);
  });

  it.each(["Fuck3r", "Fuuuucker", "Fücker", "Big-Fúcker"])("refuses it disguised: %s", (name) => {
    expect(isBlockedName(name)).toBe(true);
  });

  it.each(["motherfuckers", "clusterfucked", "fuckface", "assholes", "A55hole5", "jizzed"])(
    "refuses three words anywhere inside a word: %s",
    (name) => {
      expect(isBlockedName(name)).toBe(true);
    },
  );

  // One or more for each kind of ending.
  it.each([
    "shits",
    "shitter",
    "shitters",
    "shitted",
    "shittier",
    "shittiest",
    "shitting",
    "shittin'",
    "shithead",
    "shitfaced",
    "shithole",
    "bullshitter",
    "cunts",
    "cunty",
    "bitched",
    "bitchy",
    "whores",
    "whoring",
    "sluts",
    "slutty",
    "wanker",
    "wankers",
    "twats",
    "dildos",
    "pussies",
    "pussying",
    "cocksucker",
    "cocksuckers",
    "niggers",
    "niggas",
    "faggots",
    "fags",
    "kikes",
    "trannies",
    "ragheads",
  ])("refuses a strong word with an ordinary ending: %s", (name) => {
    expect(isBlockedName(name)).toBe(true);
  });

  // D-07: the joined-up words, plurals and misspellings the plan first left out.
  it.each([
    "shithouse",
    "shitshow",
    "shitstorm",
    "shitbag",
    "dipshit",
    "horseshit",
    "batshit",
    "apeshit",
    "dumbass",
    "dickhead",
    "bastards",
    "rapists",
    "fuk",
    "fuks",
    "fuker",
    "fuking",
    "niggaz",
    "Shithouses",
    "Dumbasses",
    "D1ckheads",
    "Dipsh!t",
    "Fuuuuk",
  ])("refuses a joined-up word, plural or misspelling written out by hand: %s", (name) => {
    expect(isBlockedName(name)).toBe(true);
  });

  it.each(["Sh1thead", "Shiiithead", "Wh0ring", "Sluuuutty", "W4nker", "Pu55ies", "Puuussies", "C0cksuck3rs", "N1gga5"])(
    "refuses a form disguised: %s",
    (name) => {
      expect(isBlockedName(name)).toBe(true);
    },
  );

  it("refuses every row of the table: the word, its plural and each second spelling", () => {
    expect(STRONG_WITH_ENDINGS.length).toBeGreaterThan(30);
    const tried = STRONG_WITH_ENDINGS.flatMap(([word, ...spellings]) => [
      word,
      `${word}s`,
      ...spellings.map((spelling) => `${spelling}ed`),
    ]);
    expect(tried.filter((name) => !isBlockedName(name))).toEqual([]);
  });
});

describe("29-REVIEW WR-06: a doubled letter no longer gets one of the strongest words past the check", () => {
  // The five names the code review ran against the check as it stood: every one of them passed as a clean name.
  it.each(["Fuuck Stick", "Fucck Stick", "Shiit Stick", "Asshoole", "Cuunt"])("refuses %s", (name) => {
    expect(isBlockedName(name)).toBe(true);
  });

  it.each(["FUUCK", "Fuckk", "Motherfuucker", "Assholle", "Aasshole", "Jiizz", "Shiit", "Shitt", "Shiithead", "Biitch", "Bitchh", "Whoore", "Sluut", "Cunnt", "Cuunts", "Twaat", "Pussyy", "Sh1it Stick", "Cüunt", "Twaatt"])(
    "refuses the same trick on the other strongest words and their forms: %s",
    (name) => {
      expect(isBlockedName(name)).toBe(true);
    },
  );

  // Honest names holding doubled letters close to those words. None was refused before, and none is now.
  it.each([
    "Bass",
    "Grass",
    "Assassin",
    "Shirt",
    "Cannon",
    "Kook's Class",
    "Glass Slipper",
    "Bassoon",
    "Shiitake",
    "Mississippi Mud",
    "Hawaiian Gun",
    "Hull Cruiser",
    "Buttery Egg",
    "Scuttle",
    "Butter Knife",
    "Kitty Hawk",
    "Sassy Fish",
    "Bitchin' Fiish",
    "Faggin",
    "Twatt",
    "Twatt Bay Twin",
    "Passion Fruit",
    "Cockatoo",
    "Coffee Table",
    "Wookiee",
  ])("still allows the honest name %s", (name) => {
    expect(isBlockedName(name)).toBe(false);
  });

  it("the squeeze is for the strongest words only: a doubled letter never matches the rest of the list squeezed", () => {
    // "ass" is on the whole list and squeezes down to "as". A word is tried against the whole list squeezed only
    // when it is stretched to three of a letter, as before, so these names with one doubled letter stay names.
    expect(isBlockedName("ass")).toBe(true);
    for (const name of ["As Good As It Gets", "Aas", "Bob's Twin", "Bobb's Twin", "Con Air", "Conn Air"]) {
      expect(isBlockedName(name), name).toBe(false);
    }
    // A stretched word is still tried against the whole list.
    expect(isBlockedName("Asssss")).toBe(true);
  });
});

describe("quick 261228-f4z: honest names that look close still pass", () => {
  // A fixed list, not the Mac's dictionary, which a build machine may lack.
  it.each([
    "Bitchin' Fish",
    "Bitchin",
    "Bitching",
    "B1tchin",
    "Biiitchin Fish",
    "Niggardly",
    "Scunthorpe",
    "Matsushita",
    "Mishit",
    "Hancock",
    "Cockatoo",
    "Swanky",
    "Sweetwater",
    "Dick",
    "Dick Brewer",
    "Pussycat",
    "Pussyfoot",
    "Shittim",
    "Shiitake",
    "Wankel",
    "Twatt",
    "Whorl",
    "Whortleberry",
    "Faggin",
    "Fagin",
    "Fager",
    "Fages",
    "Sluter",
    "Kiker",
    "Ojos Negros",
    "Fishmonger",
    "Beanery",
    "Glass Hole",
    "Bass Hole",
    "Niger",
    "Nigeria",
    // Beside the D-07 words.
    "Jackass",
    "Bustard",
    "Rapier",
    "Dumbo",
    "Horseshoe",
    "Batfish",
    "Dipper",
    "Fukui",
    "Fukuoka",
    "Fukushima",
  ])("lets %s through", (name) => {
    expect(isBlockedName(name)).toBe(false);
  });

  // D-01: these words have no endings, because an ending on the whole list would refuse ordinary words.
  it.each([
    "spicy",
    "spiced",
    "spicing",
    "cumin",
    "groper",
    "groping",
    "titer",
    "titter",
    "cocky",
    "cocker",
    "cocked",
    "vibratory",
    "anally",
    "barebacked",
  ])("leaves the weaker words without endings: %s", (name) => {
    expect(isBlockedName(name)).toBe(false);
  });
});

describe("quick 261228-f4z: our own tables of strong words", () => {
  it("are lowercase a to z only, with no word twice across the two groups", () => {
    const every = [...STRONG_ANYWHERE, ...STRONG_WITH_ENDINGS.flat(), ...HONEST_FORMS];
    expect(every.filter((entry) => !/^[a-z]+$/.test(entry))).toEqual([]);
    const words = [...STRONG_ANYWHERE, ...STRONG_WITH_ENDINGS.map(([word]) => word)];
    expect(new Set(words).size).toBe(words.length);
  });

  it("every honest form kept passes the check", () => {
    expect(HONEST_FORMS.length).toBeGreaterThan(0);
    expect(HONEST_FORMS.filter((name) => isBlockedName(name))).toEqual([]);
  });
});

describe("the 82-name sample: real boards and real shaper words, none blocked", () => {
  const presetNames = BOARD_PRESETS.map((preset) => preset.name);
  const rackNames = standInRackRows(16).map((row) => row.name);
  const guideNames = guideFixtureBoards("imperial").map((board) => board.label);
  const blankNames = [`5'10" RP`, `6'0" RP`, `6'3" RP`, `7'0" SP`, `7'4" SP`, `8'6" B`, `9'4" B`, `9'6" B`];
  const shaperWords = [
    // The names a plain substring match would trip on, and the three the pruning lets through.
    "Dick Brewer Gun",
    "Sexy Fish",
    "Butt Crack Swallow",
    "Sex Wax Special",
    "Classic",
    "Scunthorpe",
    "Spoon",
    "Magic Board",
    "Cockatoo",
    "Assassin",
    "Grasshopper",
    "Bass",
    "Titan",
    "Cumbria",
    "Analog",
    "Penistone",
    "Lightwater",
    "Dickens",
    "Hancock",
    "Analysis",
    "Essex",
    "Sussex",
    "Middlesex",
    "Clitheroe",
    "Matsushita",
    "Mishit",
    "Hot Water",
    // Ordinary shaping words.
    "Fish",
    "Gun",
    "Egg",
    "Log",
    "Thruster",
    "Quad",
    "Twin",
    "Bonzer",
    "Hull",
    "Stubby",
    "Mini Simmons",
    "Step-Up",
    "Grovel",
    "Fun Board",
    "Pintail",
  ];
  const sample = [...presetNames, ...rackNames, ...guideNames, ...blankNames, ...shaperWords];

  it("is made of the four presets, sixteen rack boards, twelve GUIDE boards, eight blanks and forty-two shaper words", () => {
    expect(presetNames).toHaveLength(4);
    expect(rackNames).toHaveLength(16);
    expect(guideNames).toHaveLength(12);
    expect(blankNames).toHaveLength(8);
    expect(shaperWords).toHaveLength(42);
    expect(sample).toHaveLength(82);
  });

  it("yields no false positive", () => {
    expect(sample.filter((name) => isBlockedName(name))).toEqual([]);
  });
});

describe("boundary: the list stays on the server", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const SKIP_DIRS = new Set(["node_modules", ".next", "test-results", "playwright-report"]);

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
          out.push(relative(REPO_ROOT, path).split(sep).join("/"));
        }
      }
    };
    for (const folder of folders) walk(join(REPO_ROOT, folder));
    return out;
  }

  function stripComments(source: string): string {
    return source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
  }

  /** True when a file's first statement is the `"use client"` directive (it runs in the browser). */
  function isClientFile(source: string): boolean {
    return /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
  }

  const IMPORTS_FILTER = /(?:from|import)\s*\(?\s*["'][^"']*blocked-words(?:\.list)?["']/;
  const IMPORTS_LIST = /(?:from|import)\s*\(?\s*["'][^"']*blocked-words\.list["']/;

  const importersOfFilter = sourceFiles("app", "components", "lib").filter(
    (file) => !file.startsWith("lib/shop/blocked-words") && IMPORTS_FILTER.test(stripComments(readFileSync(join(REPO_ROOT, file), "utf8"))),
  );

  it("nothing under components/ imports the filter or the list", () => {
    expect(importersOfFilter.filter((file) => file.startsWith("components/"))).toEqual([]);
  });

  it("no client file imports the filter or the list", () => {
    const clientImporters = importersOfFilter.filter((file) => isClientFile(readFileSync(join(REPO_ROOT, file), "utf8")));
    expect(clientImporters).toEqual([]);
  });

  it("the filter and the list themselves are not client files", () => {
    for (const file of ["lib/shop/blocked-words.ts", "lib/shop/blocked-words.list.ts"]) {
      expect(isClientFile(readFileSync(join(REPO_ROOT, file), "utf8"))).toBe(false);
    }
  });

  it("nothing under app/ imports the filter except the Server Actions (21-08 pins the exact files)", () => {
    const outsideActions = importersOfFilter
      .filter((file) => file.startsWith("app/"))
      .filter((file) => !(/^app\/actions\/[^/]+\.ts$/.test(file) || file === "app/design/actions.ts"));
    expect(outsideActions).toEqual([]);
  });

  it("only blocked-words.ts imports the list", () => {
    const listImporters = sourceFiles("app", "components", "lib").filter(
      (file) => file !== "lib/shop/blocked-words.ts" && IMPORTS_LIST.test(stripComments(readFileSync(join(REPO_ROOT, file), "utf8"))),
    );
    expect(listImporters).toEqual([]);
  });
});
