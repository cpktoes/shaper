import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PAGE_FOOTER_FRAME, SiteFooter } from "@/components/site-footer";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";

/**
 * The `/pricing` page (Phase 27, BILL-01): the three plans, by name, with what each costs. Open to anyone, signed in
 * or not; `proxy.ts` protects nothing.
 *
 * It exists only once charging starts. With the go-live switch off or at interim (and always on a Preview deployment)
 * the page answers exactly as an address that does not exist: the app's own not-found page, and no title of its own,
 * so the live site shows no sign of it. The server decides that on every visit, from the same answer every other
 * check reads; the browser is never asked.
 *
 * Nothing here types a plan's name or a price. The names come from `TIER_NAMES` and the prices from
 * `TIER_PRICE_CENTS`, both beside the tier table, so the page, the lock windows and Stripe can never disagree.
 *
 * This is the page's first slice: the headline and each plan's name and price. Plan 27-03 builds the cards' highlights,
 * the Monthly and Yearly switch and the full table on this same route.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { entitlements } = await resolveEntitlements();
  return entitlements.live ? { title: PRICING_COPY.pageTitle } : {};
}

export default async function PricingPage() {
  const { entitlements } = await resolveEntitlements();
  if (!entitlements.live) notFound();

  return (
    <main data-pricing-page className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">
      <div className="mx-auto max-w-4xl px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6 max-shell:pb-8">
        <h1 className="font-display text-3xl leading-[1.2] font-extrabold tracking-architectural text-surf-ink uppercase max-shell:text-xl">
          {PRICING_COPY.headline}
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-surf-ink">{PRICING_COPY.lead}</p>
        <ul className="mt-8 grid grid-cols-3 gap-4 max-shell:mt-6 max-shell:grid-cols-1">
          {TIER_IDS.map((tier) => (
            <li
              key={tier}
              data-pricing-tier={tier}
              className="flex flex-col gap-2 rounded-lg border border-surf-line-faint bg-surf-panel p-6 max-shell:p-4"
            >
              <h2 data-pricing-name className="font-display text-xl font-extrabold tracking-architectural text-surf-ink">
                {TIER_NAMES[tier]}
              </h2>
              {tier === "free" ? (
                <p data-pricing-price className="text-sm text-surf-ink">
                  <span className="text-2xl font-extrabold">{PRICING_COPY.free}</span>
                </p>
              ) : (
                <>
                  <p data-pricing-price className="text-sm text-surf-ink">
                    <span data-pricing-month className="text-2xl font-extrabold">
                      {priceText(TIER_PRICE_CENTS[tier].month)}
                    </span>{" "}
                    {PRICING_COPY.aMonth}
                  </p>
                  <p data-pricing-year className="text-sm text-surf-ink-muted">
                    {PRICING_COPY.orAYear(priceText(TIER_PRICE_CENTS[tier].year))}
                  </p>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className={PAGE_FOOTER_FRAME}>
        <SiteFooter className="mt-0" />
      </div>
    </main>
  );
}
