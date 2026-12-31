import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FEATURES, FEATURE_IDS, TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS, type FeatureId, type TierId } from "../entitlements/tier-table";
import {
  agreementRequest,
  choosePlan,
  clearAgreementRequest,
  lineUnderPlan,
  requestAgreement,
  sayUnderPlan,
  subscribeToAgreementRequests,
} from "./choose-plan";
import { priceText } from "./price-text";
import { PRICING_COPY, boardsBullet, cellText, privateCountText } from "./pricing-copy";
import { buildPricingModel } from "./pricing-model";

/**
 * The pricing page's words (Phase 27, BILL-01, D-04, D-18): one file the founder marks up. What is held here is their
 * shape: every key the page draws has words, no name or price is typed, and nothing promises what the terms do not.
 */

const ROLL = "ROLL-WIDTH";
const NAME = "PLAN-NAME";

/** Every string in the copy, the functions called with stand-in words, each with where it sits. */
function everyString(): [string, string][] {
  const found: [string, string][] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === "string") found.push([path, value]);
    else if (typeof value === "function") {
      const written = (value as (text: string) => unknown)(path.includes("long-sheet") ? ROLL : NAME);
      expect(typeof written, path).toBe("string");
      found.push([path, written as string]);
    } else if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
  };
  walk(PRICING_COPY, "PRICING_COPY");
  for (const boards of [
    { saved: 3, private: 0, startPrivate: false },
    { saved: 25, private: 5, startPrivate: false },
    { saved: 100, private: 100, startPrivate: true },
    { saved: 100, private: 100, startPrivate: false },
  ]) {
    found.push([`boardsBullet ${JSON.stringify(boards)}`, boardsBullet(boards)]);
  }
  return found;
}

/** The words a price promise would use (D-18): the page never says a price will hold. */
const PRICE_PROMISE = /guarantee|locked[ -]in|for life|never go(?:es)? up|\bhold(?:s|ing)?\b|same price|price lock|forever/i;

describe("the pricing page's words", () => {
  it("cover every bullet, group, row and word the model can ask for, whatever tier a feature sits on", () => {
    const tables: Record<FeatureId, TierId>[] = [FEATURES];
    for (const id of FEATURE_IDS) for (const tier of TIER_IDS) tables.push({ ...FEATURES, [id]: tier });
    for (const table of tables) {
      const model = buildPricingModel(table);
      for (const card of model.cards) {
        expect(PRICING_COPY.cardLine[card.tier]).toBeTruthy();
        for (const bullet of card.bullets) if (!bullet.boards) expect(PRICING_COPY.bullets[bullet.key as keyof typeof PRICING_COPY.bullets], bullet.key).toBeTruthy();
      }
      for (const group of model.groups) {
        expect(PRICING_COPY.table.groups[group.key], group.key).toBeTruthy();
        for (const row of group.rows) {
          expect(PRICING_COPY.table.rows[row.key], row.key).toBeTruthy();
          for (const tier of TIER_IDS) {
            const cell = row.cells[tier];
            if (cell.kind !== "tick" && cell.kind !== "blank") expect(cellText(cell), `${row.key} ${tier}`).toBeTruthy();
          }
        }
      }
    }
  });

  it("hold no em dash", () => {
    for (const [path, text] of everyString()) expect(text, path).not.toContain("—");
  });

  it("type no tier name and no price: both arrive from the tier table", () => {
    for (const [path, text] of everyString()) {
      for (const tier of TIER_IDS) expect(text, path).not.toMatch(new RegExp(`\\b${TIER_NAMES[tier]}\\b`));
      expect(text, path).not.toMatch(/\$\s*\d/);
    }
  });

  it("never promise that a price will hold (D-18)", () => {
    for (const [path, text] of everyString()) expect(text, path).not.toMatch(PRICE_PROMISE);
    for (const offender of ["Your price is guaranteed", "locked in for life", "Prices never go up", "We hold your price"]) {
      expect(offender).toMatch(PRICE_PROMISE);
    }
  });

  it("never say a board is taken away", () => {
    expect(PRICING_COPY.promises.boards.body).toBe("Drop a plan and every board stays as it is. You just can't add more past your limit.");
  });

  it("put the name they are given into the sentence, with the word plan after it (Phase 28, D-23)", () => {
    expect(PRICING_COPY.everythingIn(NAME)).toBe(`Everything in the ${NAME} plan, plus`);
    expect(PRICING_COPY.choose(NAME)).toBe(`Choose ${NAME} Plan`);
    expect(PRICING_COPY.promises.oneBoard.body(NAME)).toBe(`Take one month, print your template, then drop back to the ${NAME} plan.`);
  });

  it("put the roll's width they are given into the One Long Sheet's bullet and row", () => {
    expect(PRICING_COPY.bullets["long-sheet"](ROLL)).toContain(ROLL);
    expect(PRICING_COPY.table.rows["long-sheet"](ROLL)).toContain(ROLL);
  });

  it("say the board counts they are given", () => {
    expect(boardsBullet({ saved: 3, private: 0, startPrivate: false })).toBe("Save up to 3 boards, shown in the Shop");
    expect(boardsBullet({ saved: 1, private: 0, startPrivate: false })).toBe("Save up to 1 board, shown in the Shop");
    expect(boardsBullet({ saved: 25, private: 5, startPrivate: false })).toBe("25 saved boards, 5 of them private");
    expect(boardsBullet({ saved: 100, private: 100, startPrivate: true })).toBe("100 saved boards, private from the start");
    expect(boardsBullet({ saved: 40, private: 40, startPrivate: false })).toBe("40 saved boards, private if you like");
    expect(privateCountText(0, 3)).toBe("None");
    expect(privateCountText(5, 25)).toBe("5");
    expect(privateCountText(100, 100)).toBe("All");
  });
});

describe("what an early user reads on the cards (Phase 30, plan 30-02; D-06, D-11, D-12)", () => {
  const { early } = PRICING_COPY;
  /** The button that keeps the free month's plan, by the month and by the year. */
  const KEEP = (name: string, price: string) => [early.keepPlan(name, price, "month"), early.keepPlan(name, price, "year")];

  it("the free month's line names the day it is handed and says no card is needed", () => {
    expect(early.freeThrough("Jan 28, 2027")).toBe("Free through Jan 28, 2027. No card needed.");
    expect(early.freeThrough("THE-DAY")).toBe("Free through THE-DAY. No card needed.");
  });

  // Changed in the open by plan 30-10 (the founder's "shorten"): the line no longer says who it is for. The sentence
  // above the cards says "You're an early user", and only an early user's page draws this line at all.
  it("the half-price line says the usual price it is handed, as the card writes a price", () => {
    const usual = [priceText(TIER_PRICE_CENTS.low.month), PRICING_COPY.aMonth].join(" ");
    expect(early.halfPrice(usual)).toBe(`Half price. Usually ${usual}.`);
    expect(early.halfPrice("THE-USUAL")).toBe("Half price. Usually THE-USUAL.");
  });

  // Changed in the open by plan 30-13 (D-24, the founder's ruling): a plan bought in the free month is first paid for
  // the day the free month ends, so neither button says that paying starts now. The free month's own card keeps its
  // plan; the card above it gets its plan now.
  // Changed again on 2026-12-31, the founder's words: the button that keeps the plan says its price, by the month or by
  // the year. The choose-a-plan window has one that keeps the same plan free.
  it("the free month's two buttons say keep and get, each with the plan's name it is handed, and the first with its price", () => {
    expect(early.keepPlan(NAME, "THE-PRICE", "month")).toBe(`Keep ${NAME} Plan for THE-PRICE a Month`);
    expect(early.keepPlan(NAME, "THE-PRICE", "year")).toBe(`Keep ${NAME} Plan for THE-PRICE a Year`);
    expect(early.getPlanNow(NAME)).toBe(`Get ${NAME} Plan Now`);
    expect(early.keepPlan(TIER_NAMES.low, "$3", "month")).toBe("Keep GOOD Plan for $3 a Month");
    expect(early.keepPlan(TIER_NAMES.low, "$24", "year")).toBe("Keep GOOD Plan for $24 a Year");
    expect(early.getPlanNow(TIER_NAMES.high)).toBe(`Get ${TIER_NAMES.high} Plan Now`);
  });

  it("neither button says anything is paid, today or ever: the window says when the first payment is", () => {
    for (const written of [...KEEP(NAME, "$3"), early.getPlanNow(NAME)]) expect(written).not.toMatch(/\bpa(?:y|id)/i);
  });

  // Changed in the open by plan 30-10 (the founder's "shorten"): three forms became two. In the free month and after
  // it the line is one sentence, and the free month's own day is said by the lower card and nowhere above the cards.
  it("the line above the cards, in each of its two forms, says the plan and the day it is handed (plan 30-07, cut by plan 30-10)", () => {
    const high = TIER_NAMES.high;
    expect(early.aboveStart("Mar 5, 2027")).toBe("You're an early user. Start either plan by Mar 5, 2027 for half price.");
    expect(early.aboveMoveUp(high, "Mar 5, 2027")).toBe(`You're an early user. Move up to the ${high} plan by Mar 5, 2027 for half price.`);
    expect(Object.keys(early).sort()).toEqual(["aboveMoveUp", "aboveStart", "freeThrough", "getPlanNow", "halfPrice", "keepPlan"]);
  });

  it("the half-price line reads by the month and by the year", () => {
    const usual = (interval: "month" | "year") => [priceText(TIER_PRICE_CENTS.high[interval]), interval === "month" ? PRICING_COPY.aMonth : PRICING_COPY.aYear].join(" ");
    expect(early.halfPrice(usual("month"))).toBe(`Half price. Usually ${priceText(TIER_PRICE_CENTS.high.month)} a month.`);
    expect(early.halfPrice(usual("year"))).toBe(`Half price. Usually ${priceText(TIER_PRICE_CENTS.high.year)} a year.`);
  });

  const ABOVE = [early.aboveStart(""), early.aboveMoveUp("", "")];

  it("each is a function of what it is handed: no day, no price and no plan's name is typed", () => {
    for (const written of [early.freeThrough(""), early.halfPrice(""), early.getPlanNow(""), ...KEEP("", ""), ...ABOVE]) {
      expect(written).not.toMatch(/\d/);
      for (const tier of TIER_IDS) expect(written).not.toMatch(new RegExp(`\\b${TIER_NAMES[tier]}\\b`));
    }
  });

  it("calls the shaper an early user, never a founder, and promises nothing about what a price will be", () => {
    for (const written of [early.freeThrough(NAME), early.halfPrice(NAME), early.getPlanNow(NAME), ...KEEP(NAME, "THE-PRICE"), ...ABOVE]) {
      expect(written).not.toMatch(/found(er|ing)/i);
      expect(written).not.toMatch(PRICE_PROMISE);
    }
    // Changed in the open by plan 30-10: the half-price line no longer says who it is for, so the words "early user"
    // are held where they are now said, at the head of each sentence above the cards.
    for (const above of ABOVE) expect(above).toMatch(/^You're an early user\. /);
    expect(early.halfPrice(NAME)).not.toMatch(/early|found/i);
  });
});

/**
 * The two labels that said paying starts now are gone (plan 30-13, D-24). Held over the real files, in the house form
 * of a source test: each detector is tried on an invented offender first, and every string looked for is put together
 * from parts so that this file does not find itself.
 */
describe("the two labels that said paying starts now are in no file (plan 30-13, D-24)", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const FOLDERS = ["app", "components", "lib", "e2e", "scripts"];
  const SKIPPED = new Set(["node_modules", ".next"]);

  function filesUnder(folder: string): string[] {
    return readdirSync(folder).flatMap((entry) => {
      if (SKIPPED.has(entry)) return [];
      const path = join(folder, entry);
      if (statSync(path).isDirectory()) return filesUnder(path);
      return /\.(?:ts|tsx|mts|cts|mjs|cjs|js|jsx)$/.test(entry) ? [path] : [];
    });
  }

  /** The lower card's old label, word for word. */
  const OLD_KEEP = ["Start", "Paying", "Now"].join(" ");
  /** The higher card's old label, with whatever plan's name stood in it. */
  const OLD_GET = new RegExp(`${["Pay", "for"].join(" ")} [^\n]{0,40}${["Plan", "Now"].join(" ")}`);
  /** The two names the labels were kept under. */
  const OLD_NAMES = new RegExp(`\\b(?:${["start", "Paying", "Now"].join("")}|${["pay", "Now"].join("")})\\b`);

  /** What is wrong with one file's text, or nothing. Comments count: a comment that quotes an old label is stale. */
  const complaint = (text: string): string | null => {
    if (text.includes(OLD_KEEP)) return `holds "${OLD_KEEP}"`;
    const get = OLD_GET.exec(text);
    if (get !== null) return `holds "${get[0]}"`;
    const name = OLD_NAMES.exec(text);
    return name === null ? null : `names ${name[0]}`;
  };

  it("each detector sees an invented offender, and passes what is said now", () => {
    expect(complaint(`const label = "${OLD_KEEP}";`)).toBe(`holds "${OLD_KEEP}"`);
    expect(complaint(`// reads "${["Pay", "for"].join(" ")} (the plan) ${["Plan", "Now"].join(" ")}"`)).toContain("holds");
    expect(complaint(`PRICING_COPY.early.${["start", "Paying", "Now"].join("")}`)).toContain("names");
    expect(complaint(`early.${["pay", "Now"].join("")}(name)`)).toContain("names");
    // What stands in their place, the mark the tests find both buttons by, and a longer name that only begins the same.
    expect(complaint(`${PRICING_COPY.early.keepPlan(NAME, "THE-PRICE", "month")} ${PRICING_COPY.early.getPlanNow(NAME)}`)).toBeNull();
    expect(complaint("data-pricing-start-paying")).toBeNull();
    expect(complaint(`summary.${["pay", "Now"].join("")}Url`)).toBeNull();
  });

  it("no file under app, components, lib, e2e or scripts holds either label or either name", () => {
    const files = FOLDERS.flatMap((folder) => filesUnder(join(REPO_ROOT, folder)));
    expect(files.length).toBeGreaterThan(500);
    const found = files.flatMap((path) => {
      const said = complaint(readFileSync(path, "utf8"));
      return said === null ? [] : [`${relative(REPO_ROOT, path).split(sep).join("/")} ${said}`];
    });
    expect(found).toEqual([]);
  });
});

describe("choosePlan: what the screen does about a press on Choose (Phase 29)", () => {
  const signedIn = { signedIn: true, held: "free", unreadable: false } as const;

  it("nobody signed in: the sign-in card first, whatever else is true", () => {
    for (const tier of ["low", "high"] as const) {
      for (const held of TIER_IDS) {
        for (const unreadable of [true, false]) expect(choosePlan({ signedIn: false, held, unreadable }, tier)).toEqual({ kind: "sign-in" });
      }
    }
  });

  it("a plan that could not be read: nothing is sold on a guess, whichever card was pressed", () => {
    for (const tier of ["low", "high"] as const) {
      for (const held of TIER_IDS) expect(choosePlan({ signedIn: true, held, unreadable: true }, tier)).toEqual({ kind: "not-open" });
    }
  });

  it("no paid plan, and a paid card pressed: the agreement window", () => {
    expect(choosePlan(signedIn, "low")).toEqual({ kind: "agree" });
    expect(choosePlan(signedIn, "high")).toEqual({ kind: "agree" });
  });

  it("on the lower paid plan, pressing the higher one: the server is asked, since only it can tell a plan paid for from one given (plan 29-06)", () => {
    expect(choosePlan({ ...signedIn, held: "low" }, "high")).toEqual({ kind: "ask" });
  });

  it("the five answers are the only ones, across every plan held and every card pressed", () => {
    const kinds = new Set<string>();
    for (const tier of ["low", "high"] as const) {
      for (const held of TIER_IDS) {
        for (const isSignedIn of [true, false]) for (const unreadable of [true, false]) kinds.add(choosePlan({ signedIn: isSignedIn, held, unreadable }, tier).kind);
      }
    }
    expect([...kinds].sort()).toEqual(["agree", "ask", "not-open", "sign-in", "your-plan"]);
  });

  it("the plan they hold, or one below it: nothing is bought", () => {
    expect(choosePlan({ ...signedIn, held: "low" }, "low")).toEqual({ kind: "your-plan" });
    expect(choosePlan({ ...signedIn, held: "high" }, "high")).toEqual({ kind: "your-plan" });
    expect(choosePlan({ ...signedIn, held: "high" }, "low")).toEqual({ kind: "your-plan" });
  });

  it("the words the button itself can say", () => {
    expect(PRICING_COPY.notOpen).toBe("Payment isn't open yet.");
    expect(PRICING_COPY.cantCheck).toBe("Try again in a moment.");
    expect(PRICING_COPY.onHigherPlan).toBe("You're on a higher plan.");
    // Each is drawn on one line in the room a card leaves under its button, as the line it replaced was.
    for (const line of [PRICING_COPY.cantCheck, PRICING_COPY.onHigherPlan]) expect(line.length).toBeLessThanOrEqual(PRICING_COPY.notOpen.length + 1);
    expect(PRICING_COPY.signInToChoose).toBe("Sign in to choose a plan");
  });
});

describe("asking for the agreement window", () => {
  it("a press is a request for one plan, paid how often, and each press is its own request", () => {
    clearAgreementRequest();
    expect(agreementRequest()).toBeNull();
    requestAgreement("low", "month");
    const first = agreementRequest();
    expect(first).toMatchObject({ tier: "low", interval: "month" });
    // The same object until something changes, so a screen that reads it twice does not draw twice.
    expect(agreementRequest()).toBe(first);
    requestAgreement("low", "month");
    expect(agreementRequest()).not.toBe(first);
    expect(agreementRequest()!.serial).toBe(first!.serial + 1);
    requestAgreement("high", "year");
    expect(agreementRequest()).toMatchObject({ tier: "high", interval: "year" });
    clearAgreementRequest();
    expect(agreementRequest()).toBeNull();
  });

  it("a request says what the press wants: the window at once unless it says otherwise (plan 29-06)", () => {
    requestAgreement("low", "month");
    expect(agreementRequest()!.want).toBe("agree");
    requestAgreement("high", "month", "ask");
    expect(agreementRequest()).toMatchObject({ tier: "high", interval: "month", want: "ask" });
    requestAgreement("low", "year", "see");
    expect(agreementRequest()).toMatchObject({ tier: "low", interval: "year", want: "see" });
    clearAgreementRequest();
  });

  it("a line said after a request stays: a press on a card below their own says its line and asks to see Your plan", () => {
    requestAgreement("low", "month", "see");
    sayUnderPlan("low", "a line under the low card");
    expect(lineUnderPlan("low")).toBe("a line under the low card");
    // Putting the request away leaves the line where it is.
    clearAgreementRequest();
    expect(lineUnderPlan("low")).toBe("a line under the low card");
    sayUnderPlan("low", null);
  });

  it("a line under a card belongs to one plan, and a new press clears every line", () => {
    sayUnderPlan("low", "a line under the low card");
    expect(lineUnderPlan("low")).toBe("a line under the low card");
    expect(lineUnderPlan("high")).toBeNull();
    sayUnderPlan("high", "a line under the high card");
    sayUnderPlan("low", null);
    expect(lineUnderPlan("low")).toBeNull();
    expect(lineUnderPlan("high")).toBe("a line under the high card");
    requestAgreement("low", "month");
    expect(lineUnderPlan("high")).toBeNull();
    clearAgreementRequest();
  });

  it("a listener hears every change, and none after it stops listening", () => {
    let heard = 0;
    const stop = subscribeToAgreementRequests(() => {
      heard += 1;
    });
    requestAgreement("low", "year");
    sayUnderPlan("low", "a line");
    clearAgreementRequest();
    // Putting away a request that is already away changes nothing, so nothing is said.
    clearAgreementRequest();
    expect(heard).toBe(3);
    stop();
    requestAgreement("high", "month");
    expect(heard).toBe(3);
    clearAgreementRequest();
  });
});
