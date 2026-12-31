import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { LEGAL_DOCUMENTS, termsEffectiveDay, type LegalSlug } from "./documents";

/**
 * Reads one of the founder's legal documents from disk, as UTF-8 text (quick 261006-fom, D-01).
 * Server-only by use: `components/legal/legal-page.tsx`, a Server Component, imports it for the pages, and the root
 * layout and the billing actions import it for the one day below. No file a browser loads does
 * (`lib/legal/wiring.test.ts` holds the list).
 *
 * The path comes ONLY from the fixed two-entry `LEGAL_DOCUMENTS` map, keyed by a typed slug that
 * the two page files hard-code — never from the address a visitor typed, a query or any other
 * value a visitor controls (T-261006-02), so nothing outside `content/legal/` can ever be read.
 *
 * On Vercel the files only exist beside the server code because `next.config.ts` names them under
 * `outputFileTracingIncludes` (T-261006-05): each against its own page, the Terms against every route as well,
 * because their day is read wherever a shaper can press Choose (see `readTermsDay`), and the Privacy Policy against every
 * route too, because the launch note on the home page and the design pages reads its day (`lib/launch-day-server.ts`).
 *
 * Each path is written out as a string literal rather than looked up through the map: Next's build
 * traces the files a page needs by following literal paths, and a path it cannot read at build time
 * ("Dynamic filesystem access") makes it ship the whole project folder with the page instead. The
 * `satisfies` checks keep the two literals equal to the map's entries, so the one source of each
 * file's name is still `LEGAL_DOCUMENTS` (and `lib/legal/wiring.test.ts` pins the pairing).
 */
export async function readLegalDocument(slug: LegalSlug): Promise<string> {
  const root = process.cwd();
  switch (slug) {
    case "terms":
      return readFile(path.join(root, "content/legal/terms.md" satisfies typeof LEGAL_DOCUMENTS.terms.file), "utf8");
    case "privacy":
      return readFile(path.join(root, "content/legal/privacy.md" satisfies typeof LEGAL_DOCUMENTS.privacy.file), "utf8");
  }
}

/** Said in the server's log when the Terms' day could not be read. One fixed sentence: no path, no error text. */
const NO_TERMS_DAY = "legal: the day on the Terms of Service's Effective date line could not be read, so no plan can be agreed to";

/** Reads the Terms and takes the day on their Effective date line. `readTermsDay` below is this, remembered for the request. */
async function readTermsDayNow(): Promise<string | null> {
  let day: string | null = null;
  try {
    day = termsEffectiveDay(await readLegalDocument("terms"));
  } catch {
    day = null;
  }
  if (day === null) console.error(NO_TERMS_DAY);
  return day;
}

/**
 * The day the Terms of Service are dated, as their own page writes it, or null (Phase 30, D-17). The server's one read
 * of that day: the window before Stripe's page names the Terms by it, and the words a shaper agrees to are stored and
 * versioned with it, so it is typed once, on the Effective date line of `content/legal/terms.md`, and read here.
 *
 * Null when the file cannot be read or its date line holds no day. Then nothing is sold: the billing actions answer
 * "try again" before any yes is stored, and the window shows that in place of its box.
 *
 * Remembered for the request, as the plan reader's answer is, so the root layout and an action in the same request
 * read the file once. The file is read by the same literal path the Terms page uses, so the build packs that one file.
 */
export const readTermsDay = cache(readTermsDayNow);
