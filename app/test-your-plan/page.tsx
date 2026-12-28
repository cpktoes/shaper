import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { YourPlanPage } from "@/components/account/your-plan-page";
import { billingStandInEnabled } from "@/lib/billing/billing-stand-in";

export const metadata: Metadata = {
  title: "Shaper Assistant — Your plan stand-in",
  robots: { index: false, follow: false },
};

/**
 * A test-only address (Phase 29, plan 29-05): the real Your plan page, drawn on a box painted exactly the way Clerk
 * paints its account panel's card. The browser suite runs on fake Clerk keys, and under those keys Clerk never draws
 * its panel at all (`e2e/phone-account.spec.ts`'s header), so the suite could never see Your plan where a shaper
 * finds it. This box stands in for Clerk's card, as `app/test-your-data/page.tsx` does for Your data.
 *
 * What the page then shows is the test's own choice, made with the billing stand-in's cookie
 * (`lib/billing/billing-stand-in.ts`): the page asks the server what the plan is, and for a caller with no session
 * the server answers from that cookie. Its buttons lead to the stand-in's own page where Stripe's would be. Nothing
 * here reaches Stripe.
 *
 * The box's two colours are Clerk UI's own card expressions, as on the Your data stand-in: while `app/globals.css`
 * hands Clerk the app's theme colours, this box takes them exactly as Clerk's card does.
 *
 * The flag this reads is set only in `playwright.config.ts`'s `webServer.env`, which `playwright.prod.config.ts`
 * strips, so this route is provably dead in a real build (`e2e/prod/billing-stand-in.spec.ts` proves it's an ordinary
 * not-found page there). `nodeEnv: process.env.NODE_ENV` must be this literal property access, not read through a
 * variable: that literal form is what Next writes in as the string `"production"` when it builds.
 */
export default function TestYourPlanPage() {
  const enabled = billingStandInEnabled({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_BILLING_STAND_IN,
  });

  if (!enabled) {
    notFound();
  }

  return (
    <main className="min-h-0 flex-1 overflow-y-auto p-4">
      <div
        data-your-plan-stand-in-panel
        className="mx-auto max-w-2xl rounded-xl p-6"
        style={{
          backgroundColor: "var(--clerk-color-background, light-dark(#ffffff, #212126))",
          color: "var(--clerk-color-foreground, light-dark(#212126, white))",
        }}
      >
        <YourPlanPage />
      </div>
    </main>
  );
}
