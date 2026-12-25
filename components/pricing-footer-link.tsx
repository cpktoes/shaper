"use client";

/**
 * The site footer's Pricing link (Phase 27, D-05), first in the row, before Terms and Privacy. It is drawn only once
 * charging has started: with the go-live switch off or at interim, and on a Preview, the footer is exactly today's.
 *
 * A file of its own because the footer holds no state and is drawn by server pages and design screens alike, while the
 * answer "has charging started" reaches the page through `useEntitlements()`, which is the server's own word. Outside a
 * provider the answer is no, so nothing is drawn. The footer passes its own link style, so the three read as one row.
 */

import Link from "next/link";
import { useEntitlements } from "@/components/entitlements-provider";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

export function PricingFooterLink({ className }: { className?: string }) {
  const { live } = useEntitlements();
  if (!live) return null;
  return (
    <Link href={PRICING_ROUTE} data-footer-pricing className={className}>
      {PRICING_COPY.footerLink}
    </Link>
  );
}
