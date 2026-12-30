"use client";

/**
 * The site footer's Pricing link (Phase 27, D-05), first in the row, before Terms and Privacy. It is drawn only while
 * the pricing page can be opened (Phase 31, D-10): while a launch notice is showing, or once charging has started. At
 * any other time the footer is exactly as it always was, with no link to a page that is not found.
 *
 * A file of its own because the footer holds no state and is drawn by server pages and design screens alike, while the
 * answer reaches the page through `usePlansPagesOpen()`, which is the server's own word. Outside a provider the answer
 * is no, so nothing is drawn. The footer passes its own link style, so the row reads as one.
 */

import Link from "next/link";
import { usePlansPagesOpen } from "@/components/launch/plans-open-provider";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

export function PricingFooterLink({ className }: { className?: string }) {
  if (!usePlansPagesOpen()) return null;
  return (
    <Link href={PRICING_ROUTE} data-footer-pricing className={className}>
      {PRICING_COPY.footerLink}
    </Link>
  );
}
