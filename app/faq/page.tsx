import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RECOVERY_COLUMN, RECOVERY_HEADING, RECOVERY_LEAD, RECOVERY_MAIN } from "@/components/error-pages/recovery-styles";
import { PAGE_FOOTER_FRAME, SiteFooter } from "@/components/site-footer";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { NOT_FOUND_COPY } from "@/lib/error-pages/copy";
import { FAQ_LINKS, faqTopLine } from "@/lib/faq/faq-links";
import { resolveLaunchNotice } from "@/lib/launch-day-server";

/**
 * The `/faq` page (Phase 31, LEGAL-03): plain answers about the plans, in the same column as the Terms and Privacy pages.
 * Open to anyone, signed in or not.
 *
 * It is open exactly when the pricing page can be read (D-10): once plans are on, and before that while a launch day is
 * set. With neither it answers as an address that does not exist, under the not-found page's own title. The server
 * decides that on every visit; the browser is never asked.
 *
 * No word is typed here: they are in `lib/faq/`, held to the founder's words page.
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
      </div>
      <div className={PAGE_FOOTER_FRAME}>
        <SiteFooter className="mt-0" />
      </div>
    </main>
  );
}
