import { describe, expect, it } from "vitest";
import { SLOTS, forbiddenPhrasesIn, planNameRuleBreaks } from "./__fixtures__/words-page";
import { entriesOf, phase32Words, wordsOf32 } from "./__fixtures__/words-page-32";
import { TERMS_NOTICE_COPY } from "./terms-notice-copy";

/**
 * Every new line of Phase 32, held to the founder's words page, `32-WORDS.md`, letter for letter (plan 32-03). A line he
 * changes on the page fails here until the code follows. The days are written as the page's own slots.
 */

/** Every line the code writes, by its key on the page. */
const LINES: Record<string, string> = {
  N1: TERMS_NOTICE_COPY.sentence({ noticeDay: SLOTS.noticeDay, newTermsDay: SLOTS.newTermsDay }),
  N2: TERMS_NOTICE_COPY.link,
  N3: TERMS_NOTICE_COPY.close,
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

  it("the page holds no line the code does not write", () => {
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
