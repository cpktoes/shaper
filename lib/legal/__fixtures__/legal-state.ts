/**
 * Which terms and privacy page are live in this checkout: today's, or the new ones filled in from the drafts (Phase 31).
 * There is nothing between the two. A page half changed, a slot left in, or one page new and the other old is a fault,
 * and `lib/legal/drafts.test.ts` fails on it before it can reach the live site.
 *
 * Test-only: it reads the pages with Node's own file function, never through the server's reader
 * (`lib/legal/read-document.ts`), which `lib/legal/wiring.test.ts` keeps to the server's own files.
 *
 * No fault ever quotes a line of a page: it gives the line's number, because one line of each page holds a person's name.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LEGAL_DOCUMENTS, type LegalSlug } from "../documents";
import { LegalDaysRefusal, effectiveDayOf, fillLegalDays, newPrivacyDayFor, newTermsDayOf, slotLeftIn } from "../fill-days";

const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url));

/** The drafts of the two new pages, which no page serves. */
export const LEGAL_DRAFTS = { terms: "content/legal/drafts/terms.md", privacy: "content/legal/drafts/privacy.md" } as const satisfies Record<LegalSlug, string>;

/**
 * Today's two live pages, by the SHA-256 of their bytes. If one of them is changed on purpose before the new pages go
 * live, pin its new sum here in the same commit (`shasum -a 256` on the file prints it).
 */
const TODAYS_PAGES: Record<LegalSlug, string> = {
  terms: "47af0f1cb5eadb18b9c2396d1fc88f132a618a167771399cc08f3b6b7dd6114e",
  privacy: "e2f9bea1aef1a524018d201221b7abf76b3a5be89dd879805b5f449296256348",
};

export type LegalPages = Record<LegalSlug, string>;

const read = (file: string) => readFileSync(join(REPO_ROOT, file), "utf8");

export const readLivePages = (): LegalPages => ({ terms: read(LEGAL_DOCUMENTS.terms.file), privacy: read(LEGAL_DOCUMENTS.privacy.file) });
export const readDrafts = (): LegalPages => ({ terms: read(LEGAL_DRAFTS.terms), privacy: read(LEGAL_DRAFTS.privacy) });

const isTodays = (slug: LegalSlug, page: string) => createHash("sha256").update(page, "utf8").digest("hex") === TODAYS_PAGES[slug];

/**
 * `frozen` while both live pages are today's, byte for byte; `filled` once neither is. One of each throws. It says which
 * state the pages are meant to be in, and `filledPagesFault` below says whether the filled ones are right.
 */
export function legalStateOf(pages: LegalPages): "frozen" | "filled" {
  const terms = isTodays("terms", pages.terms);
  const privacy = isTodays("privacy", pages.privacy);
  if (terms !== privacy) {
    const [old, changed] = terms ? (["terms", "privacy"] as const) : (["privacy", "terms"] as const);
    throw new Error(
      `${LEGAL_DOCUMENTS[changed].file} has changed and ${LEGAL_DOCUMENTS[old].file} has not. The two pages go live together: ` +
        "put the changed one back, or fill in both with scripts/fill-legal-days.ts.",
    );
  }
  return terms ? "frozen" : "filled";
}

/** The state of the two pages as they stand in this checkout. */
export const liveLegalState = (): "frozen" | "filled" => legalStateOf(readLivePages());

/** The number of the first line on which two texts differ, or null when they are the same text. */
export function firstLineThatDiffers(one: string, other: string): number | null {
  if (one === other) return null;
  const [a, b] = [one.split("\n"), other.split("\n")];
  for (let at = 0; ; at += 1) if (a[at] !== b[at]) return at + 1;
}

/** What is wrong with a pair of filled live pages, in one plain sentence; null when each is its draft with its days filled in. */
export function filledPagesFault(pages: LegalPages, drafts: LegalPages): string | null {
  for (const slug of ["terms", "privacy"] as const) {
    const slot = slotLeftIn(pages[slug]);
    if (slot !== null) return `${LEGAL_DOCUMENTS[slug].file} still holds the slot ${slot}: fill in both pages with scripts/fill-legal-days.ts.`;
  }
  const noticeDay = effectiveDayOf(pages.terms);
  const newTermsDay = newTermsDayOf(pages.terms);
  if (noticeDay === null || newTermsDay === null) {
    return `${LEGAL_DOCUMENTS.terms.file} does not give its two days on its dated line: fill in both pages with scripts/fill-legal-days.ts.`;
  }
  if (effectiveDayOf(pages.privacy) !== newPrivacyDayFor(noticeDay)) {
    return `${LEGAL_DOCUMENTS.privacy.file} is not dated the day after ${LEGAL_DOCUMENTS.terms.file}: fill in both pages with scripts/fill-legal-days.ts.`;
  }
  for (const slug of ["terms", "privacy"] as const) {
    let filled: string;
    try {
      filled = fillLegalDays(drafts[slug], { noticeDay, newTermsDay });
    } catch (error) {
      if (error instanceof LegalDaysRefusal) return `The days in the live pages are not ones the fill-in rule takes. ${error.message}`;
      throw error;
    }
    const line = firstLineThatDiffers(pages[slug], filled);
    if (line !== null) {
      return (
        `${LEGAL_DOCUMENTS[slug].file} was edited by hand: line ${line} is not the draft's. ` +
        `Change ${LEGAL_DRAFTS[slug]} and fill in both pages with scripts/fill-legal-days.ts.`
      );
    }
  }
  return null;
}
