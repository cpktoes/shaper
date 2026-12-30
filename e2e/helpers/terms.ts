import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "../../lib/legal/documents";

/**
 * The day the Terms of Service are dated, for the suite (Phase 30, plan 30-06, D-17).
 *
 * The window before Stripe's page names the Terms by the day on the Effective date line of the Terms' own page, and
 * the words a shaper agrees to are stored and versioned with it. So a spec that builds a window's words, to compare
 * them with what is on the screen or to know the version a press must carry, needs the same day the server reads.
 *
 * `termsDay()` reads it from the real file, `content/legal/terms.md`, with the app's own reader. No spec types the
 * day: change the date on the Terms page and every expected sentence and version follows it.
 */
export function termsDay(): string {
  const day = termsEffectiveDay(readFileSync(join(process.cwd(), LEGAL_DOCUMENTS.terms.file), "utf8"));
  if (day === null) throw new Error(`${LEGAL_DOCUMENTS.terms.file} has no day on its Effective date line`);
  return day;
}
