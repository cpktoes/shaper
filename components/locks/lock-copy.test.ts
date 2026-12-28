import { describe, expect, it } from "vitest";
import { lockTierOf } from "../../lib/entitlements/lock";
import { FEATURE_IDS, TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS, tierHas, type TierId } from "../../lib/entitlements/tier-table";
import { formatMark } from "../../lib/geometry/measure-display";
import { LONG_SHEET_ROLL_WIDTH_MM } from "../../lib/geometry/template";
import { priceText } from "../../lib/pricing/price-text";
import {
  LOCK_COPY,
  LOCK_REFUSAL_FEATURES,
  LOCK_SUBJECTS,
  LOCK_SUBJECT_FEATURE,
  lockRefusal,
  lockWindowWords,
  lockedName,
  lockedNote,
} from "./lock-copy";

/**
 * Every lock's words (Phase 27, D-06, D-07, D-11, D-12, D-19; BILL-07). What is held here is that a tier's name and a
 * price always come from the tier table: every expected name and figure below is read from `TIER_NAMES` and
 * `TIER_PRICE_CENTS`, never typed, so moving a feature or changing a price moves the words with no edit here.
 */

/** A roll's width as text, the way `formatMark` would hand it over. Only the One Long Sheet's sentence uses it. */
const ROLL = '24"';

/** "The {TIER} plan is {month} a month or {year} a year.", worked out here from the table for the tier that has a feature. */
function priceLineFor(tier: TierId): string {
  if (tier === "free") throw new Error("a free feature has no lock to word");
  const price = TIER_PRICE_CENTS[tier];
  return `The ${TIER_NAMES[tier]} plan is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`;
}

/** Every string the file exports, however deep, with the functions called on plain arguments. */
function everyWord(): string[] {
  const out: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") out.push(value);
    else if (typeof value === "function") {
      // Two kinds of function live in the words: one takes a tier's id, the other the roll's width as text. Each is
      // given what it takes; a tier's price line handed anything else has no price to read, which is not a word.
      for (const argument of [...TIER_IDS, ROLL]) {
        try {
          walk((value as (argument: string) => unknown)(argument));
        } catch {
          /* not an argument this one takes */
        }
      }
    } else if (value !== null && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(LOCK_COPY);
  for (const subject of LOCK_SUBJECTS) {
    walk(lockWindowWords(subject, ROLL));
    walk(lockedName("Print", LOCK_SUBJECT_FEATURE[subject]));
    walk(lockedNote("Print", LOCK_SUBJECT_FEATURE[subject]));
  }
  for (const feature of LOCK_REFUSAL_FEATURES) walk(lockRefusal(feature));
  return out;
}

describe("Open as a Board's lock window", () => {
  const feature = LOCK_SUBJECT_FEATURE["brd-open"];
  const tier = lockTierOf(feature);
  const name = TIER_NAMES[tier];
  const words = lockWindowWords("brd-open", ROLL);

  it("its title names the tier that has it, from the table, in capitals", () => {
    expect(words.title).toContain(name);
    expect(name).toBe(name.toUpperCase());
    expect(words.title).toBe(`Open as a Board comes with the ${name} plan`);
    expect(words.tier).toBe(name);
  });

  it("its body says in one sentence what the control does, then the tier's price from the table's own cents", () => {
    const line = priceLineFor(tier);
    expect(LOCK_COPY.priceLine(tier)).toBe(line);
    expect(words.body).toBe(`Opens a .brd file as a board you can edit. ${line}`);
  });

  it("offers See Plans and Not Now", () => {
    expect(LOCK_COPY.seePlans).toBe("See Plans");
    expect(LOCK_COPY.notNow).toBe("Not Now");
  });
});

describe("the eleven lock subjects", () => {
  it("are the eleven locked things a shaper can press, each named once", () => {
    expect([...LOCK_SUBJECTS].sort()).toEqual(
      [
        "branding",
        "brd-export",
        "brd-open",
        "dxf-export",
        "full-size-rail",
        "full-size-template",
        "long-sheet",
        "paper-saver",
        "photo-trace",
        "private-boards",
        "step-export",
      ].sort(),
    );
    expect(new Set(LOCK_SUBJECTS).size).toBe(LOCK_SUBJECTS.length);
    expect(Object.keys(LOCK_COPY.subjects).sort()).toEqual([...LOCK_SUBJECTS].sort());
    expect(Object.keys(LOCK_SUBJECT_FEATURE).sort()).toEqual([...LOCK_SUBJECTS].sort());
  });

  it("each belongs to a feature in the tier table that the free tier does not have", () => {
    for (const subject of LOCK_SUBJECTS) {
      const feature = LOCK_SUBJECT_FEATURE[subject];
      expect(FEATURE_IDS, subject).toContain(feature);
      expect(tierHas("free", feature), `${subject} is a paid feature`).toBe(false);
    }
  });

  it("full-size printing is one feature behind three controls, and every other subject is a feature of the same name", () => {
    const fullSize = LOCK_SUBJECTS.filter((subject) => LOCK_SUBJECT_FEATURE[subject] === "full-size-printing");
    expect([...fullSize].sort()).toEqual(["full-size-rail", "full-size-template", "paper-saver"]);
    for (const subject of LOCK_SUBJECTS) {
      if (fullSize.includes(subject)) continue;
      expect(LOCK_SUBJECT_FEATURE[subject]).toBe(subject);
    }
  });

  it("every paid feature a shaper can press has a subject; the two left over are not controls anyone presses", () => {
    const worded = new Set<string>(Object.values(LOCK_SUBJECT_FEATURE));
    const unworded = FEATURE_IDS.filter((feature) => !tierHas("free", feature) && !worded.has(feature));
    // New boards starting private is a default; the Shop's logo is drawn or not drawn.
    // A new paid feature lands here until it is given words or named as one of these.
    expect([...unworded].sort()).toEqual(["private-by-default", "shop-logo"]);
  });

  it.each(LOCK_SUBJECTS.map((subject) => [subject] as const))("%s has a title that ends in its plan, the tier's name in capitals, and one sentence", (subject) => {
    const name = TIER_NAMES[lockTierOf(LOCK_SUBJECT_FEATURE[subject])];
    const { title, sentence } = LOCK_COPY.subjects[subject];
    expect(name).toBe(name.toUpperCase());
    expect(title).toMatch(/ comes? with /);
    expect(title.endsWith(` with the ${name} plan`)).toBe(true);
    const said = sentence(ROLL);
    expect(said.length).toBeGreaterThan(20);
    expect(said.endsWith(".")).toBe(true);
    // One sentence: a full stop at the end and none before it (a file's own dot, as in .brd or .dxf, is not a stop).
    expect(said.slice(0, -1)).not.toMatch(/[.!?]\s/);
  });

  it.each(LOCK_SUBJECTS.map((subject) => [subject] as const))("%s's window: the title, the tier's name, and the sentence followed by that tier's price from the table", (subject) => {
    const tier = lockTierOf(LOCK_SUBJECT_FEATURE[subject]);
    const words = lockWindowWords(subject, ROLL);
    expect(words.title).toBe(LOCK_COPY.subjects[subject].title);
    expect(words.tier).toBe(TIER_NAMES[tier]);
    expect(words.body).toBe(`${LOCK_COPY.subjects[subject].sentence(ROLL)} ${priceLineFor(tier)}`);
  });

  it("the titles read as the founder's rule has them: the control's own name, then comes with, and private boards come with", () => {
    const starts: Record<(typeof LOCK_SUBJECTS)[number], string> = {
      "photo-trace": "Trace a Photo comes with ",
      "full-size-template": "Full-Size Template comes with ",
      "paper-saver": "Paper Saver comes with ",
      "full-size-rail": "Full-Size Rail comes with ",
      "brd-export": "Export .brd File comes with ",
      "brd-open": "Open as a Board comes with ",
      "long-sheet": "One Long Sheet comes with ",
      "step-export": "STEP File comes with ",
      "dxf-export": "3D .dxf File comes with ",
      branding: "Your Logo comes with ",
      "private-boards": "Private boards come with ",
    };
    for (const subject of LOCK_SUBJECTS) {
      const name = TIER_NAMES[lockTierOf(LOCK_SUBJECT_FEATURE[subject])];
      expect(LOCK_COPY.subjects[subject].title).toBe(`${starts[subject]}the ${name} plan`);
    }
  });

  it("the Paper Saver's sentence is about landscape pages, and promises no page count", () => {
    const said = LOCK_COPY.subjects["paper-saver"].sentence(ROLL);
    expect(said).toBe("Prints your outline at true size on landscape pages.");
    expect(said).not.toMatch(/\d/);
  });

  it("no sentence quotes a count of boards or pages: nothing is promised that is not built", () => {
    for (const subject of LOCK_SUBJECTS) {
      // The roll is handed in as a word here, so any digit left is one the sentence typed itself. "3D" and "Shape3D"
      // are names.
      const said = LOCK_COPY.subjects[subject].sentence("ROLL").replace(/\b(?:Shape)?3D\b/g, "");
      expect(said, subject).not.toMatch(/\d/);
    }
  });
});

describe("the One Long Sheet's sentence holds the roll's width in the shaper's own system", () => {
  it.each([["imperial"], ["metric"]] as const)("%s", (system) => {
    const roll = formatMark(LONG_SHEET_ROLL_WIDTH_MM, system);
    const words = lockWindowWords("long-sheet", roll);
    expect(roll.length).toBeGreaterThan(1);
    expect(LOCK_COPY.subjects["long-sheet"].sentence(roll)).toBe(`Saves your half template as one page for a ${roll} roll.`);
    expect(words.body).toContain(` ${roll} roll.`);
  });

  it("the two systems write the roll differently, and no other subject's sentence changes with it", () => {
    const imperial = formatMark(LONG_SHEET_ROLL_WIDTH_MM, "imperial");
    const metric = formatMark(LONG_SHEET_ROLL_WIDTH_MM, "metric");
    expect(imperial).not.toBe(metric);
    for (const subject of LOCK_SUBJECTS) {
      const same = LOCK_COPY.subjects[subject].sentence(imperial) === LOCK_COPY.subjects[subject].sentence(metric);
      expect(same, subject).toBe(subject !== "long-sheet");
    }
  });
});

describe("a locked control's spoken name and hover note", () => {
  const name = TIER_NAMES[lockTierOf("brd-open")];

  it("the spoken name is the label, a comma, then the plan: the tier's name from the table and the word plan", () => {
    expect(lockedName("Open as a Board", "brd-open")).toBe(`Open as a Board, ${name} plan`);
    expect(lockedName("Open as a Board", "brd-open").endsWith(`${name} plan`)).toBe(true);
  });

  it("the hover note is the label, a colon, then the plan", () => {
    expect(lockedNote("Open as a Board", "brd-open")).toBe(`Open as a Board: ${name} plan`);
  });

  it("both name the right plan for every subject's feature", () => {
    for (const subject of LOCK_SUBJECTS) {
      const feature = LOCK_SUBJECT_FEATURE[subject];
      const tier = TIER_NAMES[lockTierOf(feature)];
      expect(lockedName("Print", feature)).toBe(`Print, ${tier} plan`);
      expect(lockedNote("Print", feature)).toBe(`Print: ${tier} plan`);
    }
  });
});

describe("the price line", () => {
  it("is built from the table's cents for each paid tier, and the free tier has none", () => {
    for (const tier of ["low", "high"] as const) {
      const price = TIER_PRICE_CENTS[tier];
      expect(LOCK_COPY.priceLine(tier)).toBe(`The ${TIER_NAMES[tier]} plan is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`);
    }
    expect(LOCK_COPY.priceLine("free")).toBeNull();
  });

  it("the two paid tiers' lines differ, and each holds its own tier's name and both of its prices", () => {
    const low = LOCK_COPY.priceLine("low")!;
    const high = LOCK_COPY.priceLine("high")!;
    expect(low).not.toBe(high);
    for (const [tier, line] of [["low", low], ["high", high]] as const) {
      expect(line.startsWith(`The ${TIER_NAMES[tier]} plan is `)).toBe(true);
      expect(line).toContain(priceText(TIER_PRICE_CENTS[tier].month));
      expect(line).toContain(priceText(TIER_PRICE_CENTS[tier].year));
    }
  });
});

describe("the line a visitor gets in a lock window (D-11)", () => {
  it("asks whether they already have a plan, and its text button says Sign in", () => {
    expect(LOCK_COPY.visitor.question).toBe("Already have a plan?");
    expect(LOCK_COPY.visitor.signIn).toBe("Sign in");
  });

  it("the sign-in card it opens says what signing in is for: using their plan, not saving boards (D-23)", () => {
    expect(LOCK_COPY.visitor.signInHeading).toBe("Sign in to use your plan");
  });
});

describe("RAILS' View Full-Size on a phone, while its Print is padlocked (D-23)", () => {
  it("says the drawing is shrunk and stops there: a shaper is never told to tap a padlocked Print", () => {
    expect(LOCK_COPY.lockedRailCaption).toBe("Shown smaller than actual size.");
    expect(LOCK_COPY.lockedRailCaption).not.toMatch(/print/i);
  });
});

describe("the window that asks a visitor for a free account before printing (D-12, D-19)", () => {
  it("says printing is free with an account, in one line, with Sign In and Sign Up", () => {
    expect(LOCK_COPY.print.title).toBe("Printing is free with an account");
    expect(LOCK_COPY.print.body).toBe("It takes a minute, and your board stays as it is.");
    expect(LOCK_COPY.print.signIn).toBe("Sign In");
    expect(LOCK_COPY.print.signUp).toBe("Sign Up");
  });

  it("each button's sign-in card has its own heading", () => {
    expect(LOCK_COPY.print.signInHeading).toBe("Sign in to print");
    expect(LOCK_COPY.print.signUpHeading).toBe("Create a free account");
    expect(LOCK_COPY.print.signInHeading).not.toBe(LOCK_COPY.print.signUpHeading);
  });

  it("names no tier and no price: printing what the free tier includes is free", () => {
    for (const said of Object.values(LOCK_COPY.print)) {
      for (const tier of TIER_IDS) expect(said).not.toContain(TIER_NAMES[tier]);
      expect(said).not.toContain("$");
    }
  });
});

describe("what the screen says when the server refuses a file after a plan lapsed mid-visit", () => {
  it("covers the four files the server makes", () => {
    expect([...LOCK_REFUSAL_FEATURES].sort()).toEqual(["brd-export", "dxf-export", "long-sheet", "step-export"]);
  });

  it.each([
    ["brd-export", ".brd files come with "],
    ["step-export", "STEP files come with "],
    ["dxf-export", "3D .dxf files come with "],
    ["long-sheet", "The One Long Sheet comes with "],
  ] as const)("%s: names the file and the plan that has it, from the table", (feature, start) => {
    const name = TIER_NAMES[lockTierOf(feature)];
    expect(lockRefusal(feature)).toBe(`${start}the ${name} plan.`);
    expect(LOCK_COPY.refusals[feature]).toBe(lockRefusal(feature));
  });
});

describe("the house rules for every word in the file", () => {
  const words = everyWord();

  it("the walk finds the words: titles, sentences, buttons, refusals and the print window among them", () => {
    expect(words.length).toBeGreaterThan(60);
    expect(words).toContain(LOCK_COPY.seePlans);
    expect(words).toContain(LOCK_COPY.print.title);
    expect(words).toContain(lockRefusal("long-sheet"));
    expect(words).toContain(LOCK_COPY.subjects["private-boards"].title);
  });

  it("no em dash, and no en dash, in any of them", () => {
    for (const said of words) expect(said, said).not.toMatch(/[\u2014\u2013]/);
  });

  it("none is empty or carries a stray space at either end", () => {
    for (const said of words) {
      expect(said.length).toBeGreaterThan(0);
      expect(said).toBe(said.trim());
    }
  });

  it("wherever a tier is named the word plan follows it, except the bare name a window hands its screen (D-23 of Phase 28)", () => {
    const names = TIER_IDS.map((tier) => TIER_NAMES[tier]);
    const sentences = words.filter((said) => !names.includes(said as never));
    const naming = sentences.filter((said) => names.some((name) => said.includes(name)));
    expect(naming.length).toBeGreaterThan(40);
    for (const said of naming) {
      for (const name of names) expect(said, said).not.toMatch(new RegExp(`\\b${name}\\b(?! plan\\b)`));
    }
  });

  it("wherever a tier is named it is in capitals, exactly as the table has it", () => {
    const names = TIER_IDS.map((tier) => TIER_NAMES[tier]);
    for (const said of words) {
      for (const name of names) {
        const anyCase = new RegExp(`\\b${name}\\b`, "gi");
        for (const found of said.match(anyCase) ?? []) expect(found, said).toBe(name);
      }
    }
  });
});
