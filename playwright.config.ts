import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config for Phase 9's "before" and "after" desktop/phone evidence (TEST-01). Every
 * `/design/*` route is open to a signed-out shaper (`proxy.ts` runs no `.protect()`), so this
 * suite never needs a real Clerk key or a real database — the three `webServer.env` values below
 * are deliberate non-secrets, not real credentials read from `.env.local`. Running signed out on
 * purpose also makes every run deterministic: there is no sign-in state to vary between runs.
 *
 * Port 3100, not 3000: the shaper's own `next dev` (and sometimes another project) holds 3000, so
 * this suite's dev server always starts on its own port instead of colliding with it.
 */
// Port 3100 by default (never 3000 — that is the shaper's own dev server). PW_PORT overrides it
// so several checkouts can run the suite at the same time without sharing one dev server:
// with reuseExistingServer on, a second run on the same port would silently test whatever
// code the first server is serving.
const port = Number(process.env.PW_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  // Quick 260930-fjm: the specs under e2e/prod/ only ever pass against a production build (run
  // through playwright.prod.config.ts, whose own testDir "./e2e/prod" is unaffected by this).
  // Without this, the everyday dev-server suite above also picked them up and failed all three
  // projects — on the dev server /test-error throws on purpose and the preview picture's address
  // is localhost, both correct for dev and both exactly what the prod-only specs assert against.
  testIgnore: ["**/prod/**"],
  fullyParallel: false,
  workers: 1,
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: `http://localhost:${port}/design/outline`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Deliberate non-secrets — never a real key. `pk_live_`/`sk_live_`, not `pk_test_`/
      // `sk_test_`: a `pk_test_` key marks the app as a Clerk "development" instance, and
      // @clerk/nextjs's clerkMiddleware then redirects every request through a dev-browser JWT
      // handshake against the decoded fake host (`example.clerk.accounts.dev`) before it ever
      // reaches the page — that handshake 400s ("Invalid host") against a host with no real
      // Clerk instance, which aborts navigation before the design screen ever paints, no matter
      // how open the route is. A `pk_live_`-prefixed key marks the instance "production", which
      // skips that dev-only handshake entirely, so Clerk gives up quietly (a console warning,
      // nothing more) and the app renders normally — confirmed with a scripted browser render,
      // not just a curl check, since curl never runs Clerk's client-side JS. Every /design/*
      // route is open to a signed-out shaper, so this suite runs signed out on every project.
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_ZXhhbXBsZS5jbGVyay5hY2NvdW50cy5kZXYk",
      // The secret key is deliberately NOT key-shaped (hyphens and words, not 43 base62
      // characters) so GitHub's secret scanner never mistakes it for a real Clerk key and
      // blocks a push. On a signed-out request the app only needs it to be a non-empty string.
      CLERK_SECRET_KEY: "sk_live_fake-not-a-secret-for-playwright-only",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/shaper",
      // This suite has no database (the DATABASE_URL above is a deliberate non-secret that points
      // nowhere), so without this the ROCKER blank list would always say "The blank catalog didn't
      // load". With it, lib/db/blanks.ts reads the committed catalogue CSVs under db/seed/blanks/
      // through the same tested reader the database seed uses, so the list a browser test sees is
      // the list the database holds. Test-only: never set this in Vercel or in any .env file.
      SHAPER_BLANKS_SOURCE: "seed-csv",
      // Quick 260929-u1t: the Contact form's test stand-in (P-3; sender became Resend in quick
      // 260929-w2k). Test-only, never set in Vercel or in any .env file. It is honoured only
      // outside a production build — lib/contact-server.ts reads the literal process.env.NODE_ENV,
      // which Next inlines as "production" on a real deploy, so this flag is provably inert there.
      // While it is on, the Contact form can't reach Resend even if a real RESEND_API_KEY happens
      // to be present in the environment; each test instead picks its outcome with the
      // shaper-contact-stand-in cookie: "sent", "failed", or no cookie at all for "no send path"
      // (the address-only page). playwright.prod.config.ts strips this whole env block, so it
      // never reaches a production server either.
      SHAPER_CONTACT_STAND_IN: "1",
      // Quick 260930-fjm: the forced-error switch (P-4) — test-only, never set in Vercel or in
      // any env file, honoured only outside a production build. It makes `/test-error` throw on
      // the server so e2e/error-pages.spec.ts can see the error screen.
      // playwright.prod.config.ts strips this whole env block, so it never reaches a production
      // server either.
      SHAPER_FORCED_ERROR: "1",
      // Phase 15: the Board Rack's practice rack at /test-rack — the real home screen holding
      // stand-in saved boards, since this suite runs signed out with no database and could never
      // see a saved board otherwise. Test-only, never set in Vercel or in any env file, honoured
      // only outside a production build (app/test-rack/page.tsx reads the literal
      // process.env.NODE_ENV). playwright.prod.config.ts strips this whole env block, so it never
      // reaches a production server either.
      SHAPER_RACK_STAND_IN: "1",
      // Phase 19: the premium stand-in — this suite runs signed out, so no page is ever premium; with this on, the
      // shaper-brand-stand-in cookie (e2e/helpers/brand.ts) picks the fixture brand a signed-out visitor is handed, through
      // the real server handoff (lib/brand-server.ts). Test-only, never set in Vercel or in any env file, honoured only
      // outside a production build (lib/brand-server.ts reads the literal process.env.NODE_ENV).
      // playwright.prod.config.ts strips this whole env block, so it never reaches a production server either.
      SHAPER_BRAND_STAND_IN: "1",
      // Phase 21 (D-21): the Community Board Shop's stand-in — twenty fixture boards on the home page's shelf and on /shop,
      // so the Shop can be seen with no database. The shaper-shop-stand-in cookie (e2e/helpers/shop.ts) picks the viewer
      // (free, pro, founder) or what the Shop does (empty, error, many). Test-only, never set in Vercel or in any env file,
      // honoured only outside a production build (lib/shop-stand-in-server.ts reads the literal process.env.NODE_ENV).
      // playwright.prod.config.ts strips this whole env block, so it never reaches a production server either.
      SHAPER_SHOP_STAND_IN: "1",
      // Quick 261215-qip: the Your data stand-in at /test-your-data — the real Your data page on a box painted the way
      // Clerk paints its account panel's card, since Clerk never draws its panel under this suite's fake keys. Test-only,
      // never set in Vercel or in any env file, honoured only outside a production build (app/test-your-data/page.tsx
      // reads the literal process.env.NODE_ENV). playwright.prod.config.ts strips this whole env block, so it never
      // reaches a production server either.
      SHAPER_YOUR_DATA_STAND_IN: "1",
      // Phase 29 (plan 29-11): the stand-in for Stripe. This suite runs signed out with no Stripe key and must never send
      // Stripe a request, so with this on the shaper-billing-stand-in cookie (e2e/helpers/billing.ts) picks what Stripe
      // would say about the suite's pretend shaper: no plan, a plan by the month or the year, one cancelled, one whose
      // card failed, or a server with no key. A press on Continue to Payment then lands on /test-stripe, the page the
      // suite sees where Stripe's own would be. Test-only, never set in Vercel or in any env file, honoured only outside
      // a production build and only for a caller with no session (lib/billing-stand-in-server.ts and
      // app/test-stripe/page.tsx read the literal process.env.NODE_ENV). playwright.prod.config.ts strips this whole env
      // block, so it never reaches a production server either.
      SHAPER_BILLING_STAND_IN: "1",
      // Phase 25 (D-03, D-04): the go-live switch, pinned OFF for this suite. The suite proves today's site: nothing new
      // locked, nothing new limited. The founder's own Development setting turns the new tiers on for his machine, and a
      // setting already in the server's process outranks any env file Next loads, so this "0" wins over it and the suite
      // can never quietly run with the tiers on. Off is anything that is not exactly "1" (lib/entitlements/reader.ts).
      SHAPER_TIERS_LIVE: "0",
      // Phase 25 (D-05): lets the dev-only "See the app as" picker's cookie (shaper-tier-view) be read, so a test can ask
      // for Free, the low tier, the high tier or the live site as it is today. With no cookie nothing changes: the
      // signed-out visitor (or a stand-in's pretend shaper) decides under the pinned switch above. Honoured only outside
      // a production build (lib/entitlements-server.ts reads the literal process.env.NODE_ENV).
      // playwright.prod.config.ts strips this whole env block, so it never reaches a production server either.
      SHAPER_TIER_PICKER: "1",
      // Phase 30 (plan 30-06, D-19): the seller's name and address the two payment windows show. On the live site they
      // are the founder's own, kept in his own settings and in no file. Both values here are made up and say so, and a
      // setting already in the server's process outranks any env file Next loads, so this suite's server draws these
      // whatever this machine's own settings hold: no picture, trace or report of a run can ever carry a real name or
      // a real address. Never type a real one here (lib/billing/seller-source.test.ts holds that each says Example).
      // playwright.prod.config.ts strips this whole env block, so a production build under test has neither: its
      // payment windows say try again and sell nothing, as a live site with no seller to show does.
      SHAPER_SELLER_NAME: "Example Seller (a made-up name)",
      SHAPER_SELLER_ADDRESS: "1 Example Street, Example Town, CA 00000",
    },
  },
  use: {
    baseURL: `http://localhost:${port}`,
  },
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,
      animations: "disabled",
    },
  },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 14"] } },
    { name: "android", use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    // Quick 261218-vwe: desktop Safari prints through a new tab, not the hidden frame; this is the one place the real WebKit desktop user-agent is driven.
    { name: "desktop-safari", testMatch: /desktop-safari-print\.spec\.ts/, use: { ...devices["Desktop Safari"] } },
  ],
});
