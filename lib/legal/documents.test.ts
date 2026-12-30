import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PRIVACY_ROUTE } from "@/lib/privacy/copy";
import { OFFERED_PLANS, agreementText, agreementWords, termsLineText } from "@/lib/billing/billing-copy";
import { LEGAL_DOCUMENTS, SIGN_UP_CONSENT, TERMS_ROUTE, isTermsDay, legalOutline, signUpConsentText, termsEffectiveDay } from "./documents";

/**
 * The legal pages' addresses and the outline reader (quick 261006-fom, D-01). The expected
 * headings are read from the founder's own files on disk, never typed into the code: only the
 * first and last section of each, and the counts, are pinned here, so a reworded section in the
 * middle never fails a test while a lost or added section does.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function readDocument(file: string): string {
  return readFileSync(join(REPO_ROOT, file), "utf8");
}

describe("the legal pages' addresses", () => {
  it("Terms lives at /terms", () => {
    expect(TERMS_ROUTE).toBe("/terms");
    expect(LEGAL_DOCUMENTS.terms).toEqual({ route: "/terms", file: "content/legal/terms.md" });
  });

  it("Privacy keeps the existing /privacy address", () => {
    expect(LEGAL_DOCUMENTS.privacy).toEqual({ route: PRIVACY_ROUTE, file: "content/legal/privacy.md" });
    expect(LEGAL_DOCUMENTS.privacy.route).toBe("/privacy");
  });
});

describe("legalOutline", () => {
  it("reads the Terms of Service: its title and 15 sections", () => {
    const outline = legalOutline(readDocument(LEGAL_DOCUMENTS.terms.file));
    expect(outline.title).toBe("Terms of Service");
    expect(outline.sections).toHaveLength(15);
    expect(outline.sections[0]).toBe("1. What the Service is");
    expect(outline.sections.at(-1)).toBe("15. Contact");
  });

  it("reads the Privacy Policy: its title and 11 sections", () => {
    const outline = legalOutline(readDocument(LEGAL_DOCUMENTS.privacy.file));
    expect(outline.title).toBe("Privacy Policy");
    expect(outline.sections).toHaveLength(11);
    expect(outline.sections[0]).toBe("1. Who we are");
    expect(outline.sections.at(-1)).toBe("11. Contact");
  });

  it("says in section 6, Your choices, that a downloaded file can come back (quick 261103-k8o, the founder's ruling)", () => {
    const policy = readDocument(LEGAL_DOCUMENTS.privacy.file);
    const sentence = "You can put a downloaded file back onto your account with Import my designs.";
    const section6 = policy.slice(policy.indexOf("## 6."), policy.indexOf("## 7."));
    expect(section6.split(sentence)).toHaveLength(2);
    expect(policy.split(sentence)).toHaveLength(2);
    const exportLine = section6.split("\n").find((line) => line.startsWith("- **Export your designs:**"));
    expect(exportLine?.endsWith(` ${sentence}`)).toBe(true);
  });

  it("ignores a ### sub-heading and trims trailing spaces", () => {
    const outline = legalOutline("# Title  \n\n## One \n### Not a section\n## Two\n");
    expect(outline).toEqual({ title: "Title", sections: ["One", "Two"] });
  });

  it("gives an empty title when the text has none", () => {
    expect(legalOutline("Just words.")).toEqual({ title: "", sections: [] });
  });
});

/**
 * The day the Terms are dated (Phase 30, D-17). The window before Stripe's page names the Terms by it, and the words a
 * shaper agrees to are stored with it, so it is typed once, on the Terms page. Every date line in these tests is made
 * up but for the real file's, and the real file's day is never typed here: it is read, and held to the page it came
 * from.
 */
describe("termsEffectiveDay", () => {
  it("reads the day after Effective date:, exactly as the page writes it", () => {
    expect(termsEffectiveDay("# Terms\n\n**Somebody** (example.com)\nEffective date: March 2, 2027\n\nWords.")).toBe("March 2, 2027");
  });

  it("takes the day and stops there, when the line goes on after a full stop", () => {
    const line = "Effective date: March 2, 2027. If you had an account before that day, these Terms apply to you from April 5, 2027. Until then the Terms dated May 9, 2025 apply.";
    expect(termsEffectiveDay(`# Terms\n\n${line}\n`)).toBe("March 2, 2027");
  });

  it.each([
    ["a day of two figures", "Effective date: December 24, 2026", "December 24, 2026"],
    ["a line indented, with spaces after it", "   Effective date: January 1, 2030   ", "January 1, 2030"],
    ["a label in bold", "**Effective date:** July 4, 2028", "July 4, 2028"],
    ["a comma after the year", "Effective date: July 4, 2028, as amended", "July 4, 2028"],
    ["Windows line ends", "# Terms\r\nEffective date: June 30, 2029\r\nWords", "June 30, 2029"],
  ])("reads %s", (_name, text, day) => {
    expect(termsEffectiveDay(text)).toBe(day);
  });

  it.each([
    ["no such line", "# Terms\n\nThese Terms are a contract.\n"],
    ["a date still to be filled in", "Effective date: [NOTICE DAY]. If you had an account before that day, the Terms dated March 2, 2027 apply."],
    ["nothing after the label", "Effective date:"],
    ["a month cut short", "Effective date: Mar 2, 2027"],
    ["no year", "Effective date: March 2"],
    ["a day of the month that is none", "Effective date: March 32, 2027"],
    ["a year of five figures", "Effective date: March 2, 20270"],
    ["a year run into a word", "Effective date: March 2, 2027th"],
    ["figures alone", "Effective date: 2027-03-02"],
    ["the label inside a sentence", "The Effective date: March 2, 2027"],
    ["an empty text", ""],
  ])("gives no day for %s", (_name, text) => {
    expect(termsEffectiveDay(text)).toBeNull();
  });

  it("reads only the first line that starts with the label: a second one further down is never the day", () => {
    expect(termsEffectiveDay("Effective date: to be decided\nEffective date: March 2, 2027")).toBeNull();
    expect(termsEffectiveDay("Effective date: March 2, 2027\nEffective date: April 5, 2027")).toBe("March 2, 2027");
  });

  it("isTermsDay is true for exactly one day as written, and for nothing else", () => {
    expect(isTermsDay("March 2, 2027")).toBe(true);
    for (const not of ["March 2, 2027.", " March 2, 2027", "March 2, 2027 ", "march 2, 2027", "March 02, 2027", "2 March 2027", "", null, undefined, 20270302, ["March 2, 2027"]]) {
      expect(isTermsDay(not), JSON.stringify(not)).toBe(false);
    }
  });
});

describe("the real Terms page, and the window that names it by its date (D-17)", () => {
  const terms = readDocument(LEGAL_DOCUMENTS.terms.file);
  const day = termsEffectiveDay(terms);

  it("the Terms page has a day on its Effective date line, and it is the text that follows the label there", () => {
    expect(day).not.toBeNull();
    expect(isTermsDay(day)).toBe(true);
    const dateLines = terms.split(/\r?\n/).filter((line) => line.trim().startsWith("Effective date:"));
    expect(dateLines).toHaveLength(1);
    expect(dateLines[0].trim().startsWith(`Effective date: ${day}`)).toBe(true);
  });

  it("the first-plan window's terms line names the Terms by that very day, in every plan's window and in the stored text", () => {
    const line = `Our Terms of Service, dated ${day}, apply to your plan.`;
    for (const plan of OFFERED_PLANS) {
      const words = agreementWords(plan.lookupKey, day);
      expect(words, plan.lookupKey).not.toBeNull();
      expect(termsLineText(words!.terms), plan.lookupKey).toBe(line);
      expect(words!.terms.link).toBe(legalOutline(terms).title);
      expect(agreementText(plan.lookupKey, day)!.split("\n"), plan.lookupKey).toContain(line);
    }
  });
});

describe("the sign-up consent line (D-04)", () => {
  it("reads the founder's sentence, with its full stop", () => {
    expect(signUpConsentText()).toBe("By creating an account you agree to our Terms of Service and Privacy Policy.");
  });

  it("names the two documents exactly as their pages are titled in the sentence", () => {
    expect(SIGN_UP_CONSENT.terms).toBe("Terms of Service");
    expect(SIGN_UP_CONSENT.privacy).toBe("Privacy Policy");
  });
});
