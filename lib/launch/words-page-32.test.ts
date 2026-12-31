import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { SLOTS, forbiddenPhrasesIn, planNameRuleBreaks } from "./__fixtures__/words-page";
import { entriesOf, phase32Words, wordsOf32 } from "./__fixtures__/words-page-32";
import { CHOOSE_PLAN_COPY, EMAIL_BOX_STARTS_TICKED, EMAIL_QUESTION_VERSION, PLAN_CHOICE_VERSION } from "./choose-plan-copy";
import { TERMS_NOTICE_COPY } from "./terms-notice-copy";

/**
 * Every new line of Phase 32, held to the founder's words page, `32-WORDS.md`, letter for letter (plan 32-03). A line he
 * changes on the page fails here until the code follows. The days are written as the page's own slots.
 */

const { early, everyone, compare, email, yourData } = CHOOSE_PLAN_COPY;

/** Every line the code writes, by its key on the page. */
const LINES: Record<string, string> = {
  N1: TERMS_NOTICE_COPY.sentence({ noticeDay: SLOTS.noticeDay, newTermsDay: SLOTS.newTermsDay }),
  N2: TERMS_NOTICE_COPY.link,
  N3: TERMS_NOTICE_COPY.close,
  C1: early.title,
  C2: early.freeMonth(SLOTS.lastFreeDay),
  C3: early.halfPrice(SLOTS.halfPriceDay),
  C4: early.boards,
  C5: early.keepFree,
  C6: early.afterFree(SLOTS.lastFreeDay),
  C7: early.high,
  C8: everyone.title,
  C9: everyone.designing,
  C10: everyone.startFree,
  C11: everyone.paid,
  C12: compare,
  Q1: email.label,
  Q2: email.line,
  Q3: email.settingsLine,
  Q4: email.notSaved,
  Q5: yourData.emailYes("[DAY]"),
  Q6: yourData.emailNo,
  Q7: yourData.plan("[PLAN]", "[DAY]"),
  Q8: yourData.nothing,
};

/** The privacy page's changed lines. `lib/legal/drafts.test.ts` holds the draft to them. */
const PRIVACY_LINES = ["V1", "V2", "V3", "V4"];

describe("the reader of the page", () => {
  it("hands back each entry's quoted lines by key, and nothing that stands outside one", () => {
    const page = "# A page\n> Not this.\n### A1 · One.\n> First.\n\nA note.\n### B2 · Two.\n> Two.\n> Three.\n## A part\n> Nor this.\n";
    expect([...entriesOf(page)]).toEqual([
      ["A1", "First."],
      ["B2", "Two.\nThree."],
    ]);
  });

  it("throws, naming the key, for a key that is there twice and for an entry with no line", () => {
    expect(() => entriesOf("### A1 · Once.\n> One.\n### A1 · Again.\n> Two.\n")).toThrow("A1 twice");
    expect(() => entriesOf("### A1 · Nothing.\n\n### B1 · Fine.\n> One.\n")).toThrow("entry A1");
    expect(() => wordsOf32("NOT-THERE")).toThrow("NOT-THERE");
  });
});

describe("every line is the words page's own", () => {
  it.each(Object.entries(LINES))("%s", (key, line) => {
    expect(line).toBe(wordsOf32(key));
  });

  it("the page holds no line the code does not write, in the order a shaper meets them", () => {
    expect([...phase32Words().keys()]).toEqual([...Object.keys(LINES), ...PRIVACY_LINES]);
  });
});

describe("the word rules", () => {
  it("every plan's name has the word plan after it, nobody is called a founder, and no forbidden phrase stands", () => {
    for (const [key, words] of phase32Words()) {
      expect(planNameRuleBreaks(words), key).toEqual([]);
      expect(forbiddenPhrasesIn(words), key).toEqual([]);
      expect(words, key).not.toMatch(/founder/i);
    }
  });
});

/** Every wording the email question has had, by its version. A new wording is a new entry: an old one is never edited. */
const EMAIL_WORDINGS: Record<string, readonly [label: string, line: string, settingsLine: string]> = {
  "email-question-1": [
    "Email me news and offers from Shaper Assistant",
    "Now and then. You can change this any time in App Default Settings.",
    "Now and then. You can turn this off any time.",
  ],
};

describe("the email question (D-12)", () => {
  it("its version names exactly the words shown, so a changed word needs a new version", () => {
    expect([email.label, email.line, email.settingsLine]).toEqual(EMAIL_WORDINGS[EMAIL_QUESTION_VERSION]);
  });

  it("the box starts unticked", () => {
    expect(EMAIL_BOX_STARTS_TICKED).toBe(false);
  });
});

/** Every wording the window's own twelve lines have had, by its version. A new wording is a new entry: an old one is never edited. */
const WINDOW_WORDINGS: Record<string, readonly string[]> = {
  "choose-a-plan-1": [
    "Thanks for being an early user",
    "You get the GOOD plan free through [LAST FREE DAY]. You don't need a card, and you're never charged for it.",
    "You get half off the GOOD plan or the EPIC plan, for as long as you keep your plan current. Start by [HALF PRICE DAY].",
    "You keep every board you've saved, on any plan.",
    "Keep GOOD Plan Free",
    "After [LAST FREE DAY] you're on the FAIR plan, which is free, unless you choose another.",
    "Want the EPIC plan? The first payment is today, at half price, and it opens right away.",
    "Choose a plan",
    "Designing stays free, whichever you choose.",
    "Start on the FAIR Plan",
    "Paid plans add full-size templates and CNC files.",
    "Compare the Plans",
  ],
};

describe("the choose-a-plan window (D-11, D-14)", () => {
  it("its version names exactly the words shown, so a changed word needs a new version", () => {
    const shown = Object.entries(LINES).filter(([key]) => key.startsWith("C"));
    expect(shown.map(([, line]) => line)).toEqual(WINDOW_WORDINGS[PLAN_CHOICE_VERSION]);
  });

  it("no line says a choice is final, and none names a price", () => {
    for (const [key, line] of Object.entries(LINES)) {
      expect(line, key).not.toMatch(/\bfinal\b|for good|can't change|permanent/i);
      expect(line, key).not.toContain("$");
    }
  });

  it("the file types no plan's name, day or number", () => {
    const source = readFileSync(fileURLToPath(new URL("./choose-plan-copy.ts", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const name of Object.values(TIER_NAMES)) expect(source).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(source.replace(EMAIL_QUESTION_VERSION, "").replace(PLAN_CHOICE_VERSION, "")).not.toMatch(/\d/);
  });
});
