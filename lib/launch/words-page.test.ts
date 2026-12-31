import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FIRST_PAYMENT_LEAD_MS, freeMonthEndAhead } from "@/lib/billing/first-payment";
import { LIMITS, TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { FORBIDDEN_PHRASES, SLOTS, WORDS_PAGE_NAME, forbiddenPhrasesIn, phase31Words, planNameRuleBreaks, wordsOf } from "./__fixtures__/words-page";

/**
 * Holds the shape and the word rules of the founder's words page for Phase 31, `31-WORDS.md`. The page is the one place
 * a sentence of that phase is settled, and every later test of the phase compares its screen with an entry of it, so
 * the page may not lose an entry, name a plan wrongly, disagree with the app's own prices and board numbers, or bring
 * back the old rule for a plan bought in the free month.
 *
 * No plan name and no price is typed here: both come from the tier table.
 */

/** Every entry the page must hold, in the page's own order. */
const KEYS = [
  ...["T1", "T2", "T3", "P1", "P2", "P3"],
  ...["F0", "F0-TAB", "F-TOP", "F-TOP-LATE"],
  ...["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F-END"],
  ...["PR1", "PR1-LATE", "PR2", "PR2-LATE", "PR3", "PR3-LATE", "PR4", "PR5"],
  ...["S1", "S1-LATE", "S2", "S3", "S4", "S4-LATE", "S5", "S5-LATE", "S6", "S6-LATE", "S7", "S7-LATE", "S8", "S8-LATE"],
  ...["S9", "S9A", "S10", "S11", "S12", "S12-LATE", "S13"],
  ...["E1", "E2", "E3", "E4"],
];

const EARLY_USER_RULE = "Everyone with an account before plans start is an early user.";

const { free: FREE, low: LOW, high: HIGH } = TIER_NAMES;

const entries = () => [...phase31Words()];

/** Every entry that fails a check, as `key: what was found`, so a failure names the line to look at. */
function found(look: (words: string, key: string) => readonly string[]): string[] {
  return entries().flatMap(([key, words]) => look(words, key).map((what) => `${key}: ${what}`));
}

describe("the reader of the words page", () => {
  const made: string[] = [];
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  /** A made-up planning folder with a words page a few folders down, or with none. */
  function planning(page: string | null): string {
    const dir = mkdtempSync(join(tmpdir(), "words-page-"));
    made.push(dir);
    const deep = join(dir, "milestones", "an-archive", "a-phase");
    mkdirSync(deep, { recursive: true });
    writeFileSync(join(dir, "OTHER.md"), "### A1 · Not this page.\n> No.\n");
    if (page !== null) writeFileSync(join(deep, WORDS_PAGE_NAME), page);
    return dir;
  }

  it("finds the page however deep it lies, and hands back each entry's quoted lines by key", () => {
    const page = [
      "# A page",
      "> Not in an entry.",
      "### A1 · One line.",
      "> First.",
      "",
      "Note: not quoted.",
      "### B-LATE · Three lines, the middle one empty.",
      "> Two.",
      ">",
      "> - Three.",
      "## A part",
      "> Not in an entry either.",
    ].join("\n");
    expect([...phase31Words(planning(page))]).toEqual([
      ["A1", "First."],
      ["B-LATE", "Two.\n\n- Three."],
    ]);
  });

  it("throws, naming the file, when the page is missing", () => {
    expect(() => phase31Words(planning(null))).toThrow(WORDS_PAGE_NAME);
  });

  it("throws, naming the file and the key, when a key is there twice", () => {
    const twice = () => phase31Words(planning("### A1 · Once.\n> One.\n### A1 · Again.\n> Two.\n"));
    expect(twice).toThrow(WORDS_PAGE_NAME);
    expect(twice).toThrow("A1");
  });

  it("throws, naming the file and the key, when an entry has no quoted line", () => {
    const bare = () => phase31Words(planning("### A1 · Nothing under it.\n\n### B1 · Fine.\n> One.\n"));
    expect(bare).toThrow(WORDS_PAGE_NAME);
    expect(bare).toThrow("A1");
  });

  it("answers one entry by its key, and throws, naming the key, when the page has no such entry", () => {
    expect(wordsOf("F0")).toBe(phase31Words().get("F0"));
    expect(() => wordsOf("NOT-THERE")).toThrow("NOT-THERE");
  });
});

describe("the founder's words page", () => {
  it("holds exactly the 56 entries of the phase, each once, in the order a shaper meets them", () => {
    expect(KEYS).toHaveLength(56);
    expect([...phase31Words().keys()]).toEqual(KEYS);
  });

  it.each(["T3", "F8", "PR2", "PR2-LATE"])("says who is an early user in the same sentence, word for word: %s (D-13)", (key) => {
    expect(wordsOf(key)).toContain(EARLY_USER_RULE);
  });

  it("holds no square-bracket slot but the seven known ones, and uses every one of them", () => {
    const known: readonly string[] = Object.values(SLOTS);
    const slotsIn = (words: string) => words.match(/\[[^\]]*\]/g) ?? [];
    expect(known).toHaveLength(7);
    expect(found((words) => slotsIn(words).filter((slot) => !known.includes(slot)))).toEqual([]);
    expect(new Set(entries().flatMap(([, words]) => slotsIn(words)))).toEqual(new Set(known));
  });

  it("names no day in a line that is shown once launch day has passed", () => {
    const late = entries().filter(([key]) => key.endsWith("-LATE"));
    expect(late).toHaveLength(11);
    expect(late.filter(([, words]) => /[[\]]/.test(words))).toEqual([]);
  });

  it("never leaves a plan's name standing without the word plan (D-01)", () => {
    expect(found(planNameRuleBreaks)).toEqual([]);
  });

  it("calls nobody a founder, names no seller and never says the old rule for a plan bought in the free month", () => {
    expect(found((words) => words.match(/founder/gi) ?? [])).toEqual([]);
    expect(found(forbiddenPhrasesIn)).toEqual([]);
  });

  it.each(["T3", "F8"])("says that nothing is charged in the free month for the lower plan alone, and that the high plan is paid for when it is bought: %s (D-08; 32-CONTEXT D-14)", (key) => {
    // The promise names the plan it is made for: the one the free month already gives.
    expect(wordsOf(key)).toMatch(new RegExp(`[Bb]uy the ${LOW} plan during your free month,? (?:and )?nothing is charged before your free month ends, unless you buy in its last two hours\\.`));
    expect(wordsOf(key)).toMatch(/cancel before that first payment,? (?:and )?you're never charged\./i);
    // The plan above it is paid for when it is bought, and opens on that payment. Never before it.
    expect(wordsOf(key)).toMatch(new RegExp(`[Bb]uy the ${HIGH} plan[^.]*you pay (?:when you buy|that day), and (?:it|the ${HIGH} plan) opens (?:right away|when your payment goes through)\\.`));
    expect(wordsOf(key)).not.toMatch(/opens the day you buy it|The same goes for moving up/);
  });

  it("no page promises that a plan left unnamed is charged nothing in the free month: that is the lower plan's alone (32-CONTEXT D-14)", () => {
    expect(found((words) => words.match(/buy (?:a plan )?during your free month/gi) ?? [])).toEqual([]);
    expect(found((words) => words.match(/nothing to pay until/gi) ?? [])).toEqual([]);
    // Moving up in the free month is said as what it costs: the high plan that day, and nothing for the lower one.
    expect(wordsOf("F6")).toContain(`In your free month, you pay for the ${HIGH} plan the day you move up, and nothing is charged for the ${LOW} plan.`);
    expect(wordsOf("T3")).toContain(`A ${LOW} plan that was waiting for its first payment ends then, and nothing is charged for it.`);
  });

  it("the two hours are the checkout's own: a plan bought with less than that left is charged at once, and the pages never promise otherwise", () => {
    const HOUR = 60 * 60 * 1000;
    expect(FIRST_PAYMENT_LEAD_MS).toBe(2 * HOUR);
    const ends = new Date("2027-02-12T20:00:00Z");
    expect(freeMonthEndAhead(ends, ends.getTime() - 2 * HOUR)).toEqual(ends);
    expect(freeMonthEndAhead(ends, ends.getTime() - 2 * HOUR + 1)).toBeNull();
    for (const key of ["T3", "F8"]) expect(wordsOf(key), key).toContain("in its last two hours.");
    expect(wordsOf("T3")).toContain("Then you pay when you buy.");
    // Wherever a page says nothing is charged, or nothing is to pay, until the free month ends, the exception follows.
    expect(found((words) => words.match(/(?:nothing is charged before|nothing to pay until) (?:your free month|it) ends(?!, unless you (?:buy|move up) in its last two hours)/g) ?? [])).toEqual([]);
  });

  it("names the plans as the tier table does", () => {
    const names: readonly string[] = Object.values(TIER_NAMES);
    expect(found((words) => [...words.matchAll(/\b([A-Z]{2,}) [Pp]lan/g)].map((m) => m[1]).filter((name) => !names.includes(name)))).toEqual([]);
    expect(wordsOf("E4")).toContain(`three plans: ${FREE}, ${LOW} and ${HIGH}.`);
  });

  it("quotes the tier table's four normal prices, and no other figure in dollars", () => {
    const dollars = /\$[\d.,]*\d/g;
    const { low, high } = TIER_PRICE_CENTS;
    expect(wordsOf("F2")).toContain(`The ${LOW} plan is ${priceText(low.month)} a month or ${priceText(low.year)} a year.`);
    expect(wordsOf("F2")).toContain(`The ${HIGH} plan is ${priceText(high.month)} a month or ${priceText(high.year)} a year.`);
    expect(wordsOf("F2").match(dollars)).toHaveLength(4);
    expect(found((words, key) => (key === "F2" ? [] : (words.match(/\$/g) ?? [])))).toEqual([]);
  });

  it("quotes the tier table's board numbers", () => {
    const answers = wordsOf("F1").split("\n").slice(1);
    expect(answers).toHaveLength(TIER_IDS.length);
    TIER_IDS.forEach((id, i) => {
      expect(answers[i]).toMatch(new RegExp(`^The ${TIER_NAMES[id]} plan `));
      expect(answers[i].match(/saves up to (\d+) boards\.$/)?.[1]).toBe(String(LIMITS[id].savedBoards));
    });
    expect(wordsOf("F4")).toContain(`more than the ${FREE} plan's ${LIMITS.free.savedBoards},`);
    expect(wordsOf("F10")).toContain(`The ${LOW} plan lets you make up to ${LIMITS.low.privateBoards} private.`);
    for (const key of ["E4", "S7", "S7-LATE"]) expect(wordsOf(key), key).toContain(`saving more than ${LIMITS.free.savedBoards} boards`);
  });

  it("ends the email with the town and ZIP alone, and puts no price in it (D-09)", () => {
    const lines = wordsOf("E4").split("\n");
    expect(lines.slice(-3)).toEqual(["Shaper Assistant", "Oceanside, CA 92054 USA", `Unsubscribe from news and offers: ${SLOTS.unsubscribeLink}`]);
    expect(wordsOf("E4")).not.toContain("$");
  });
});

describe("the plan-name rule", () => {
  it.each([
    `${LOW} and ${HIGH} plans`,
    `${LOW} or ${HIGH} plan`,
    `${FREE} and ${LOW} plans`,
    `${FREE} or ${LOW} plan`,
    `three plans: ${FREE}, ${LOW} and ${HIGH}`,
  ])("passes the list form: %s", (form) => {
    expect(planNameRuleBreaks(`Here is ${form}. It ends.`)).toEqual([]);
  });

  it("passes a name followed by plan or Plan, across a line's end too", () => {
    expect(planNameRuleBreaks(`The ${LOW} plan, the ${FREE} plan's boards, ${HIGH} Plan and the ${HIGH}\nplan.`)).toEqual([]);
  });

  it("catches every bare name, and a list in any other form", () => {
    expect(planNameRuleBreaks(`${LOW} adds printing, and ${HIGH} adds files.`)).toHaveLength(2);
    expect(planNameRuleBreaks(`Pick ${LOW}.`)[0]).toContain(LOW);
    expect(planNameRuleBreaks(`The ${LOW} planner.`)).toHaveLength(1);
    expect(planNameRuleBreaks(`The ${LOW} and ${HIGH} plan.`)).toHaveLength(1);
    expect(planNameRuleBreaks(`We have ${FREE}, ${LOW} and ${HIGH}.`)).toHaveLength(3);
  });
});

describe("the forbidden phrases", () => {
  it("are each caught, in any case and across a line's end", () => {
    for (const phrase of FORBIDDEN_PHRASES) {
      expect(forbiddenPhrasesIn(`So: ${phrase.toUpperCase().replace(" ", "\n")}.`), phrase).toContain(phrase);
    }
  });

  it("leave the rule that stands alone", () => {
    expect(forbiddenPhrasesIn("Your first payment is taken on the day your free month ends. Sold through Link.")).toEqual([]);
  });
});
