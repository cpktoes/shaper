import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RECOVERY_COLUMN, RECOVERY_HEADING, RECOVERY_LEAD, RECOVERY_MAIN } from "@/components/error-pages/recovery-styles";
import { PAGE_FOOTER_FRAME, SiteFooter } from "@/components/site-footer";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { NOT_FOUND_COPY } from "@/lib/error-pages/copy";
import { faqEntries } from "@/lib/faq/faq-copy";
import { FAQ_LINKS, faqTopLine } from "@/lib/faq/faq-links";
import { resolveLaunchNotice } from "@/lib/launch-day-server";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

/** A question, an answer and a link in the type and colours the Terms and Privacy pages draw theirs in. */
const QUESTION = "mt-10 max-shell:mt-8 text-xs font-bold tracking-architectural uppercase text-surf-ink";
const ANSWER = "mt-3 text-sm leading-relaxed text-surf-ink";
/** On a touch screen the link gets a 44-dot finger box, as the site's foot gives its own, and the line never grows. */
const LINK =
  "relative font-bold text-surf-accent-ink underline-offset-4 hover:underline focus-ring-accent " +
  "coarse:after:absolute coarse:after:inset-x-0 coarse:after:top-1/2 coarse:after:h-11 coarse:after:-translate-y-1/2 coarse:after:content-['']";

/**
 * The `/faq` page (Phase 31, LEGAL-03): plain answers about the plans, in the same column as the Terms and Privacy pages.
 * Open to anyone, signed in or not.
 *
 * It is open exactly when the pricing page can be read (D-10): once plans are on, and before that while a launch day is
 * set. With neither it answers as an address that does not exist, under the not-found page's own title. The server
 * decides that on every visit; the browser is never asked.
 *
 * No word is typed here: they are in `lib/faq/`, held to the founder's words page, and their prices, board numbers and
 * days are the app's own. The link under the last answer is always good: the pricing page is open whenever this one is.
 */
async function faqAnswer() {
  const [{ entitlements }, notice] = await Promise.all([resolveEntitlements(), resolveLaunchNotice()]);
  return { open: entitlements.live || notice.kind !== "none", notice };
}

export async function generateMetadata(): Promise<Metadata> {
  const { open } = await faqAnswer();
  return { title: open ? FAQ_LINKS.pageTitle : NOT_FOUND_COPY.pageTitle };
}

export default async function FaqPage() {
  const { open, notice } = await faqAnswer();
  if (!open) notFound();
  const topLine = faqTopLine(notice);

  return (
    <main data-faq-page className={RECOVERY_MAIN}>
      <div className={RECOVERY_COLUMN}>
        <h1 className={RECOVERY_HEADING}>{FAQ_LINKS.heading}</h1>
        {topLine !== null && (
          <p data-faq-top className={RECOVERY_LEAD}>
            {topLine}
          </p>
        )}
        {faqEntries().map(({ question, answer }) => (
          <section key={question} data-faq-entry>
            <h2 className={QUESTION}>{question}</h2>
            {answer.map((line) => (
              <p key={line} className={ANSWER}>
                {line}
              </p>
            ))}
          </section>
        ))}
        <p className="mt-10 text-sm leading-relaxed max-shell:mt-8">
          <Link data-faq-pricing href={PRICING_ROUTE} className={LINK}>
            {FAQ_LINKS.toPricing}
          </Link>
        </p>
      </div>
      <div className={PAGE_FOOTER_FRAME}>
        <SiteFooter className="mt-0" />
      </div>
    </main>
  );
}
