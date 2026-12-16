import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { YourDataPage } from "@/components/account/your-data-page";
import { rackStandInRouteEnabled } from "@/lib/models/rack-stand-in";

export const metadata: Metadata = {
  title: "Shaper Assistant — Your data stand-in",
  robots: { index: false, follow: false },
};

/**
 * A test-only address (quick 261215-qip): the real Your data page, drawn on a box painted exactly
 * the way Clerk paints its account panel's card. The browser suite runs on fake Clerk keys, and
 * under those keys Clerk never draws its panel at all (`e2e/phone-account.spec.ts`'s header), so
 * the suite could never see Your data on the colour a shaper actually sees it on. This box stands
 * in for Clerk's card.
 *
 * The box's two colours are Clerk UI 1.47.6's own card expressions (`dist/foundations/colors.js`):
 * a background of `var(--clerk-color-background, light-dark(#ffffff, #212126))` and words of
 * `var(--clerk-color-foreground, light-dark(#212126, white))`. So while `app/globals.css` hands
 * Clerk the app's theme colours, this box takes them exactly as Clerk's card does; and if that
 * block were ever removed, this box would turn Clerk's own grey in a dark theme, reproducing the
 * founder's report of 2026-12-14 exactly as Clerk would.
 *
 * The flag this reads is set only in `playwright.config.ts`'s `webServer.env`, which
 * `playwright.prod.config.ts` strips — so this route is provably dead in a real build
 * (`e2e/prod/your-data-stand-in.spec.ts` proves it's an ordinary not-found page there).
 * `nodeEnv: process.env.NODE_ENV` must be this literal property access, not read through a
 * variable — that literal form is what Next inlines as the string `"production"` at build time.
 */
export default function TestYourDataPage() {
  const enabled = rackStandInRouteEnabled({
    nodeEnv: process.env.NODE_ENV,
    flag: process.env.SHAPER_YOUR_DATA_STAND_IN,
  });

  if (!enabled) {
    notFound();
  }

  return (
    <main className="min-h-0 flex-1 overflow-y-auto p-4">
      <div
        data-your-data-stand-in-panel
        className="mx-auto max-w-2xl rounded-xl p-6"
        style={{
          backgroundColor: "var(--clerk-color-background, light-dark(#ffffff, #212126))",
          color: "var(--clerk-color-foreground, light-dark(#212126, white))",
        }}
      >
        <YourDataPage />
      </div>
    </main>
  );
}
