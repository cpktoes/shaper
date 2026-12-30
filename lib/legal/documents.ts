/**
 * The legal pages' pure parts (quick 261006-fom, the founder's request of 2026-10-06, D-01): where
 * the Terms of Service and the Privacy Policy live, and the one helper that reads their headings.
 *
 * The WORDS of both pages are not here. They are the founder's own text in
 * `content/legal/terms.md` and `content/legal/privacy.md`, which the founder edits as plain text
 * with no code change; the pages read those files at each visit (`lib/legal/read-document.ts`,
 * `components/legal/legal-page.tsx`). This file only names where each one lives, so the footer,
 * the sign-up consent line and the browser specs all link to the same two addresses. And, since Phase 30, it reads one
 * thing out of the Terms' text: the day on their Effective date line (`termsEffectiveDay`), which the window before
 * Stripe's page names the Terms by.
 *
 * No React, Next, browser API or file-system import anywhere in this file: the footer, the
 * consent line and the Playwright specs import it, and a test reads it in isolation.
 */

import { PRIVACY_ROUTE } from "../privacy/copy";

/** The Terms of Service page's address. The privacy page keeps the existing `PRIVACY_ROUTE`, so
 * one constant stays the one source for each address. */
export const TERMS_ROUTE = "/terms";

/** Each legal page's address, and the founder's markdown file it is drawn from (a path relative to
 * the project root — the same relative path `next.config.ts` names so Vercel ships the file). */
export const LEGAL_DOCUMENTS = {
  terms: { route: TERMS_ROUTE, file: "content/legal/terms.md" },
  privacy: { route: PRIVACY_ROUTE, file: "content/legal/privacy.md" },
} as const;

export type LegalSlug = keyof typeof LEGAL_DOCUMENTS;

export interface LegalOutline {
  /** The document's title: its first `# ` line. */
  title: string;
  /** Every `## ` section heading, in reading order. */
  sections: string[];
}

/**
 * The title and section headings of one of the founder's markdown documents, read straight from
 * the text, so the page's browser tab title and the browser specs never type a heading of their
 * own: change a heading in the file and both follow it.
 */
export function legalOutline(markdown: string): LegalOutline {
  const lines = markdown.split(/\r?\n/);
  const titleLine = lines.find((line) => /^#\s/.test(line));
  const title = titleLine ? titleLine.replace(/^#\s+/, "").trim() : "";
  const sections = lines.filter((line) => /^##\s/.test(line)).map((line) => line.replace(/^##\s+/, "").trim());
  return { title, sections };
}

/** The months as the legal pages write them, in full. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** A day as the legal pages write one: a month in full, a day of the month, a comma and a four-figure year. */
const DAY_AS_WRITTEN = `(?:${MONTHS.join("|")}) (?:[1-9]|[12]\\d|3[01]), \\d{4}`;
const WHOLE_DAY = new RegExp(`^${DAY_AS_WRITTEN}$`);
const DATE_LINE = /^(?:\*\*)?Effective date:(?:\*\*)?/;
const DAY_AFTER_LABEL = new RegExp(`^(?:\\*\\*)?Effective date:(?:\\*\\*)?\\s*(${DAY_AS_WRITTEN})(?!\\w)`);

/**
 * True for a text that is exactly one day as the legal pages write it ("March 2, 2027") and nothing more. The
 * agreement window's words name the Terms of Service by this day, so they are only ever built from a text that is one
 * (`lib/billing/billing-copy.ts`).
 */
export function isTermsDay(value: unknown): value is string {
  return typeof value === "string" && WHOLE_DAY.test(value);
}

/**
 * The day written after "Effective date:" on one of the founder's legal pages, exactly as the page writes it, or null
 * (Phase 30, D-17). The agreement window names the Terms of Service by this day, and the words a shaper agrees to are
 * stored and versioned with it, so the day is typed once, on the page, and read from there.
 *
 * It takes the day and stops: a line that goes on after it ("Effective date: March 2, 2027. For an account made
 * before that day ...") gives the same day as one that ends there. Only the first line that starts with the label is
 * read. Null when there is no such line, or when what follows the label is not a month, a day and a year: a page with
 * a date still to be filled in gives no day, and with no day nothing is sold.
 */
export function termsEffectiveDay(markdown: string): string | null {
  const line = markdown
    .split(/\r?\n/)
    .map((one) => one.trim())
    .find((one) => DATE_LINE.test(one));
  if (line === undefined) return null;
  return DAY_AFTER_LABEL.exec(line)?.[1] ?? null;
}

/**
 * The sign-up consent line under Clerk's card in the sign-in / sign-up dialog (quick 261006-fom,
 * D-04): the founder's own words, "By creating an account you agree to our Terms of Service and
 * Privacy Policy" — the comma that ended their quotation becomes the sentence's full stop. Split
 * into pieces so `components/auth/sign-up-consent.tsx` can link the two names without typing a
 * word of its own.
 */
export const SIGN_UP_CONSENT = {
  lead: "By creating an account you agree to our",
  terms: "Terms of Service",
  joiner: "and",
  privacy: "Privacy Policy",
  end: ".",
} as const;

/** The consent line as one sentence, exactly as a shaper reads it. */
export function signUpConsentText(): string {
  const { lead, terms, joiner, privacy, end } = SIGN_UP_CONSENT;
  return `${lead} ${terms} ${joiner} ${privacy}${end}`;
}
