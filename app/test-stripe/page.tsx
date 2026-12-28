import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BILLING_STAND_IN_TO, billingStandInEnabled, billingStandInLinks } from "@/lib/billing/billing-stand-in";

export const metadata: Metadata = {
  title: "Shaper Assistant — Payment page stand-in",
  robots: { index: false, follow: false },
};

/**
 * A test-only address (Phase 29, plan 29-11): the page the browser suite sees where Stripe's own payment page would
 * be. The suite must never send Stripe a request, so under its stand-in (`lib/billing/billing-stand-in.ts`) a press on
 * the agreement window's button is sent here instead, with the page to come back to in the address.
 *
 * It has the two ways out that Stripe's page has, and nothing else:
 *
 * - **Paid**: back to the page the shaper left, with the mark Stripe's page adds, so the page asks the server what
 *   their plan is.
 * - **Back**: back to that page alone, as when a shaper backs out of paying.
 *
 * Both are plain links that load the page whole, the way Stripe sends a browser back. The page to go back to is
 * matched against the app's own pages again here (`billingStandInLinks`), so nothing typed into this address can send
 * a browser anywhere else.
 *
 * It charges nothing, stores nothing and reaches no Stripe code. What "paid" then unlocks is the test's own choice,
 * made with the stand-in's cookie.
 *
 * The flag this reads is set only in `playwright.config.ts`'s `webServer.env`, which `playwright.prod.config.ts`
 * strips, so this route is provably dead in a real build (`e2e/prod/billing-stand-in.spec.ts` proves it's an ordinary
 * not-found page there). `nodeEnv: process.env.NODE_ENV` must be this literal property access, not read through a
 * variable: that literal form is what Next writes in as the string `"production"` when it builds.
 */
export default async function TestStripePage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const enabled = billingStandInEnabled({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_BILLING_STAND_IN,
  });

  if (!enabled) {
    notFound();
  }

  const links = billingStandInLinks((await searchParams)[BILLING_STAND_IN_TO]);
  const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-surf-line px-4 text-sm font-bold text-surf-ink";

  return (
    <main data-billing-stand-in className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="mx-auto flex max-w-sm flex-col gap-4 rounded-xl border border-surf-line bg-surf-panel p-6 text-surf-ink">
        <h1 className="text-base font-bold">Payment page stand-in</h1>
        <p className="text-sm">Stripe&apos;s own page would be here. Nothing is charged.</p>
        <div className="flex flex-wrap gap-2">
          <a data-billing-stand-in-paid href={links.paid} className={button}>
            Paid
          </a>
          <a data-billing-stand-in-back href={links.back} className={button}>
            Back
          </a>
        </div>
      </div>
    </main>
  );
}
