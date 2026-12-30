import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { liveLegalState } from "./__fixtures__/legal-state";
import { LEGAL_DOCUMENTS, legalOutline } from "./documents";

/**
 * The Community Board Shop's two legal paragraphs (Phase 21, D-19, D-05, D-29), held to the words the
 * founder approved: 21-UI-SPEC.md § L. The Privacy page's "Your designs." paragraph and the Terms page's
 * "Public and private boards." paragraph must each be § L's block-quoted paragraph exactly, one line, every
 * character — so a wording change is made once, in the contract, and this test names the file that drifted.
 *
 * The contract is found by name anywhere under `.planning/`, because a finished phase moves to the archive
 * (the idiom of `components/guide/words/read-words-page.ts`).
 *
 * Phase 31's new pages rewrite these paragraphs for the three plans, on purpose. So the three cases that hold the words of
 * 2026-12 run only while today's pages are live; what the new pages say is held in `drafts.test.ts`, which runs in both
 * states. Once the new pages are live, those three can be deleted.
 */

/** For the words the new pages change on purpose: their new truth is in `drafts.test.ts`. */
const whileTodaysPagesAreLive = it.runIf(liveLegalState() === "frozen");

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const PLANNING = join(REPO_ROOT, ".planning");
const CONTRACT_NAME = "21-UI-SPEC.md";

function findContract(dir: string): string | null {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isFile() && entry.name === CONTRACT_NAME) return path;
    if (entry.isDirectory()) {
      const found = findContract(path);
      if (found) return found;
    }
  }
  return null;
}

function readContract(): string {
  const path = findContract(PLANNING);
  if (!path) throw new Error(`${CONTRACT_NAME} not found under .planning/`);
  return readFileSync(path, "utf8");
}

/** § L's paragraph that opens with `lead`, with the `> ` block-quote prefix removed. Exactly one must exist. */
function contractParagraph(contract: string, lead: string): string {
  const matches = contract.split(/\r?\n/).filter((line) => line.startsWith(`> ${lead}`));
  expect(matches, `${CONTRACT_NAME} should block-quote exactly one paragraph opening "${lead}"`).toHaveLength(1);
  return matches[0].slice(2);
}

function readLegal(slug: keyof typeof LEGAL_DOCUMENTS): string {
  return readFileSync(join(REPO_ROOT, LEGAL_DOCUMENTS[slug].file), "utf8");
}

/** The lines of a legal file that open with `lead` — a paragraph in these files is one line. */
function linesOpening(markdown: string, lead: string): string[] {
  return markdown.split(/\r?\n/).filter((line) => line.startsWith(lead));
}

/** `legalOutline(...).sections` for each file, printed from the files as they stood before this plan
 * (2026-12-11) and pasted here once: the paragraphs change, no heading does. */
const PRIVACY_SECTIONS = [
  "1. Who we are",
  "2. What we collect",
  "3. Why we use it",
  "4. Who else sees it",
  "5. How long we keep it",
  "6. Your choices",
  "7. Children",
  "8. Security",
  "9. International visitors",
  "10. Changes",
  "11. Contact",
];

const TERMS_SECTIONS = [
  "1. What the Service is",
  "2. Design guidance only — verify before you cut",
  "3. Early access",
  "4. Your account",
  "5. Your designs",
  "6. What's ours",
  "7. Acceptable use",
  "8. Paid plans",
  "9. Ending things",
  "10. No warranty",
  "11. Limitation of liability",
  "12. Indemnity",
  "13. Changes to these Terms",
  "14. Governing law",
  "15. Contact",
];

describe("the Shop's paragraphs on the Privacy and Terms pages match 21-UI-SPEC.md § L", () => {
  const contract = readContract();

  whileTodaysPagesAreLive("the Privacy page's Your designs paragraph is § L's, word for word, before Your brand", () => {
    const expected = contractParagraph(contract, "**Your designs.**");
    const privacy = readLegal("privacy");
    expect(linesOpening(privacy, "**Your designs.**")).toEqual([expected]);

    const lines = privacy.split(/\r?\n/);
    const at = lines.indexOf(expected);
    expect(lines[at + 1]).toBe("");
    expect(lines[at + 2].startsWith("**Your brand.**")).toBe(true);
  });

  whileTodaysPagesAreLive("the Terms page's Public and private boards paragraph is § L's, word for word, between You own them and Don't save", () => {
    const expected = contractParagraph(contract, "**Public and private boards.**");
    const terms = readLegal("terms");
    expect(linesOpening(terms, "**Public and private boards.**")).toEqual([expected]);

    const lines = terms.split(/\r?\n/);
    const at = lines.indexOf(expected);
    expect(lines[at - 2].startsWith("**You own them.**")).toBe(true);
    expect(lines[at - 1]).toBe("");
    expect(lines[at + 1]).toBe("");
    expect(lines[at + 2].startsWith("**Don't save what you can't share.**")).toBe(true);
    expect(lines[at - 4]).toBe("## 5. Your designs");
  });

  it("the old words are gone — including the promise that a lapsed plan's designs become public again (D-05)", () => {
    const privacy = readLegal("privacy");
    const terms = readLegal("terms");
    expect(privacy).not.toContain("On a free account, your designs and your display name are public");
    expect(privacy).not.toContain("On a paid plan they are private unless you share them");
    expect(terms).not.toContain("**Free accounts: designs are public.**");
    expect(terms).not.toContain("**Paid accounts: designs are private.**");
    expect(terms).not.toContain("become public again");
  });

  it("the sentence calling a display name optional is gone from both pages — every shaper picks one (21-11, D-36, D-04 amended)", () => {
    const optional =
      "A display name is optional and unset by default — set one in App Default Settings only if you want it shown next to " +
      "your public boards.";
    expect(readLegal("privacy")).not.toContain(optional);
    expect(readLegal("terms")).not.toContain(optional);
  });

  whileTodaysPagesAreLive("the Privacy page's Your brand paragraph ends with where a Pro shaper's logo appears, naming the setting (21-10)", () => {
    const brand = linesOpening(readLegal("privacy"), "**Your brand.**");
    expect(brand).toHaveLength(1);
    expect(brand[0].endsWith(
      " Your logo is the one exception: while you're on a paid plan, it's shown small on the preview of each of your public " +
        "boards in the Community Board Shop, unless you turn off Show my logo in the Shop in App Default Settings.",
    )).toBe(true);
    // The setting's own name, so the page and the tick box can't drift apart.
    expect(brand[0]).toContain(SHOP_COPY.logo.settingsLabel);
  });

  it("no heading moved: both pages keep the sections they had", () => {
    expect(legalOutline(readLegal("privacy")).sections).toEqual(PRIVACY_SECTIONS);
    expect(legalOutline(readLegal("terms")).sections).toEqual(TERMS_SECTIONS);
  });
});
