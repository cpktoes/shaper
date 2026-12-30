import type { Metadata, Viewport } from "next";
import { geistMono, inter } from "./fonts";
import { SITE_METADATA } from "@/lib/site/metadata";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { SiteNav } from "@/components/site-nav";
import { SiteAnalytics } from "@/components/site-analytics";
import { InstallOfferKeeper } from "@/components/install/install-offer-keeper";
import { DesignProvider as Provider } from "@/components/design/design-store";
import { ThemeProvider } from "@/components/theme-provider";
import { UnitsProvider } from "@/components/units-provider";
import { PrintInstructionsProvider } from "@/components/print-instructions-provider";
import { FitDefaultsProvider } from "@/components/fit-defaults-provider";
import { BlankMakersProvider } from "@/components/blank-makers-provider";
import { StarredBlanksProvider } from "@/components/starred-blanks-provider";
import { EntitlementsProvider } from "@/components/entitlements-provider";
import { PlansOpenProvider } from "@/components/launch/plans-open-provider";
import { BrandProvider } from "@/components/brand-provider";
import { CommunityProvider } from "@/components/community-provider";
import { DisplayNameDialog } from "@/components/community/display-name-dialog";
import { BoardLimitProvider } from "@/components/limits/board-limit-provider";
import { BoardLimitWindow } from "@/components/limits/board-limit-window";
import { AgreementWindow } from "@/components/billing/agreement-window";
import { PlanReturn } from "@/components/billing/plan-return";
import { PrintTabNotice } from "@/components/template/print-tab-notice";
import { AppSettingsProvider } from "@/components/app-settings-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { resolveUnitsHandoff } from "@/lib/units-server";
import { resolvePrintRailInstructionsHandoff } from "@/lib/print-instructions-server";
import { resolveFitDefaultsHandoff } from "@/lib/fit-defaults-server";
import { resolveBlankMakersHandoff } from "@/lib/blank-makers-server";
import { resolveStarredBlanksHandoff } from "@/lib/starred-blanks-server";
import { resolveBrandHandoff } from "@/lib/brand-server";
import { resolveCommunityHandoff } from "@/lib/community-server";
import { resolveEntitlementsHandoff } from "@/lib/entitlements-server";
import { resolveEarlyUser } from "@/lib/early-user-server";
import { resolveLaunchNotice } from "@/lib/launch-day-server";
import { PRIVACY_ROUTE } from "@/lib/privacy/copy";
import { TERMS_ROUTE } from "@/lib/legal/documents";
import { readTermsDay } from "@/lib/legal/read-document";

export const metadata: Metadata = SITE_METADATA;

/**
 * The "cover" fit is what lets the safe-area insets (`env(safe-area-inset-*)`) reach the page at
 * all — the top bar's ends, the drawing column's right edge, the menu's sheet and the Undo/Redo
 * pair's corner all read them; the resizing-widget setting keeps the layout height in step with the
 * visible viewport so nothing anchored to the bottom is ever left under the iOS keyboard. No scale-limiting field is added here, ever: removing a shaper's ability to
 * pinch-zoom is a WCAG 2.1 1.4.4 failure, and the 16px touch-input text size is the correct and
 * sufficient cure for iOS zoom-on-focus.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

/**
 * Root layout — mounts the single shared board-state provider and top nav instance that both `/`
 * and every `/design/*` screen share, so a preset applied on `/` (or an edit made in the outline
 * editor) is visible everywhere without a remount. The wrapper div below is layout-critical, not
 * decoration — it passes full-height flex sizing from this file's `body` down to the design
 * screens' own flex-1 panels; dropping it collapses them to content height.
 *
 * `body` is clamped to exactly the viewport's visible height, matching `html`'s own dynamic
 * viewport height class below, with `overflow-hidden`, rather than a minimum-only height. A
 * minimum lets body grow taller than the viewport whenever any descendant's content demands it,
 * which turns the *whole page* into the scroll container instead of just the panel that should
 * scroll (e.g. the outline editor's control sidebar, which already opts into its own
 * `overflow-y-auto`). Clamping here is what makes that descendant-level scrolling possible
 * instead of page-level scrolling swallowing it. Dynamic viewport units, not a static percentage:
 * on a desktop the two resolve to the same number, but on a phone the dynamic unit tracks
 * Safari's toolbar coming and going, so the page itself never clips or traps scroll as the
 * visible viewport changes height (PHON-02).
 *
 * `async` because it calls `resolveUnitsHandoff()` before returning (D-12): the numbers a
 * shaper reads have to be right in the server's own HTML, not corrected after the fact like
 * the theme (CSS, patchable by the pre-hydration script below). Reading a cookie here opts
 * every route into dynamic rendering — a deliberate cost of "never a blink of inches", and
 * `app/page.tsx` already renders dynamically today for the same reason (its own `auth()` +
 * model-list read).
 *
 * Eight handoffs are resolved this way — units, the print-instructions tick, the shaper's fit and
 * tip defaults (D-09), which blank makers they have switched off (quick task 260926-wmf), the
 * account's list of starred blanks (quick task 261016-usz), the shaper's brand (Phase 19), their
 * display name for the Community Board Shop (Phase 21) and what the account's tier includes (Phase
 * 25: which Pro features it has and how many boards it may keep, read by every screen that shows
 * or hides one) — awaited together in one `Promise.all` rather than one after the other, so each extra one costs no
 * extra wait; the fit-defaults provider mounts above the design store so a brand-new board's tips
 * can come from it (D-09/D-19), and the blank makers provider sits just inside it so the nav's gear
 * menu, the phone menu and the ROCKER blank list can all read it.
 *
 * A ninth answer rides in the same `Promise.all` (Phase 30): what this shaper is owed as an early user, a shaper who
 * had an account before launch day. It is no provider's: it goes to the agreement window alone, which is drawn here
 * once for the whole app, so the window an early user ticks shows their own price. It is null for everyone else.
 *
 * And a tenth (Phase 30, D-17): the day the Terms of Service are dated, read on the server from the Terms page's own
 * Effective date line. The agreement window names the Terms by that day in the words a shaper ticks, so it is handed
 * the day, as a short text, and nothing else of the Terms: no file a browser loads takes in the Terms page. This layout
 * already answers per request (see above), so the read waits for nothing more. A page that Next builds ahead of time
 * (the not-found page) may carry the day as it stood at the build, and that is right: the Terms file changes only with
 * a deploy, which builds every such page again. Whatever a page shows, the server reads the day again before it stores
 * a yes.
 *
 * An eleventh (Phase 31, D-10): whether a launch notice is showing, which is when the pricing page and the FAQ can be
 * read before plans are on. Only that one yes or no goes to the browser, for the links to the two pages.
 */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [
    unitsHandoff,
    printInstructionsHandoff,
    fitDefaultsHandoff,
    blankMakersHandoff,
    starredBlanksHandoff,
    brandHandoff,
    communityHandoff,
    entitlementsHandoff,
    earlyUser,
    termsDay,
    launchNotice,
  ] = await Promise.all([
    resolveUnitsHandoff(),
    resolvePrintRailInstructionsHandoff(),
    resolveFitDefaultsHandoff(),
    resolveBlankMakersHandoff(),
    resolveStarredBlanksHandoff(),
    resolveBrandHandoff(),
    resolveCommunityHandoff(),
    resolveEntitlementsHandoff(),
    // What this shaper is owed as an early user (Phase 30): the agreement window's own words and prices for them.
    // It reads the same answer the line above does, remembered for the request, so it costs no second read.
    resolveEarlyUser(),
    // The day the Terms of Service are dated (Phase 30, D-17), for the line in the agreement window that names them.
    readTermsDay(),
    // Whether the pricing page and the FAQ can be read before plans are on (Phase 31, D-10). Remembered for the request,
    // so those two pages asking again cost nothing.
    resolveLaunchNotice(),
  ]);
  return (
    // ClerkProvider is the outermost app-level provider — it owns nothing about the theme or
    // the board, only the signed-in/signed-out session every screen can read via `useUser()`.
    // It wraps <html> rather than nesting inside <body> so a Clerk-rendered redirect or error
    // boundary (neither of which this phase triggers — D-01 keeps every route open) would still
    // have the full document to work with.
    //
    // `appearance={{ options: { privacyPageUrl } }}` (quick 260930-03d, Task 2, P-4) puts a
    // "Privacy" link in the footer of Clerk's sign-in and sign-up card, which opens /privacy in a
    // new tab. `options` is the key in the installed @clerk/nextjs 7.8.2 types — there is no
    // `layout` key in this version, which is the older SDK's name for the same setting. This isn't
    // asserted in the browser suite, because Clerk never actually renders its hosted UI under this
    // suite's fake keys (see e2e/phone-account.spec.ts's header); lib/privacy/wiring.test.ts guards
    // the source instead, and the founder checks the real footer link live.
    //
    // Quick 261006-fom (D-04, P-3) adds `termsPageUrl` beside it, so Clerk's card footer now links
    // Terms beside Privacy, each opening in a new tab: the "appearance options" half of the
    // founder's consent request. The sentence itself is drawn by the app's own sign-in dialog under
    // the card (components/auth/sign-up-consent.tsx); lib/legal/wiring.test.ts guards both.
    <ClerkProvider appearance={{ options: { privacyPageUrl: PRIVACY_ROUTE, termsPageUrl: TERMS_ROUTE } }}>
      <html
        lang="en"
        className={`${geistMono.variable} ${inter.variable} h-dvh antialiased`}
        // The init script below adds `light`/`dark` to this element's class list before React
        // hydrates, so the server's markup and the client's first render disagree by design.
        suppressHydrationWarning
      >
        <head>
          {/*
           * Restores a saved theme override before the first paint.
           *
           * This is the one place the theming system needs JavaScript, and only for an
           * *explicit* override — with no stored preference the CSS alone is already correct,
           * because bare `:root` is the light theme and a `prefers-color-scheme` block covers
           * OS dark (see app/globals.css).
           *
           * It must be a raw inline <script>, not next/script: the browser runs this
           * synchronously while parsing <head>, before anything is painted, which is what makes
           * the restore flash-free. A deferred or bundled script runs after first paint, so a
           * shaper who chose Dark would see a white flash on every reload. Per
           * node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md.
           *
           * The script's source lives in lib/theme.ts beside the function it duplicates, and
           * lib/theme.test.ts runs it against a fake DOM to prove the two agree.
           */}
          <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        </head>
        <body className="flex h-dvh flex-col overflow-hidden bg-surf-ground">
          {/* Outside ThemeProvider, not nested inside it — the units value has to be available
              to everything the nav renders, including the Imperial | Metric pair in App Default
              Settings beside its theme tiles. No pre-hydration script counterpart: units renders text, and the
              server snapshot above is already correct for first paint, so there is nothing to
              patch before paint the way THEME_INIT_SCRIPT patches a stale dark-theme class.
              First paint is not the whole story, though: the client's own snapshot can disagree
              with the server's right after mount (a signed-in shaper's browser still holding an
              older cached value from another device) — UnitsProvider's `reconciledRef` is what
              keeps that disagreement from ever reaching the screen as a flash; see its own
              doc comment (WR-02). */}
          <UnitsProvider handoff={unitsHandoff}>
            <PrintInstructionsProvider handoff={printInstructionsHandoff}>
              {/* Above the design store (and App Default Settings, which shows them) so every
                  screen — and a brand-new board's tips — can read the shaper's defaults. */}
              <FitDefaultsProvider handoff={fitDefaultsHandoff}>
                <BlankMakersProvider handoff={blankMakersHandoff}>
                  {/* The blanks starred in ROCKER's blank popup (quick 261015-ve9, D-06), beside
                      the makers. Signed in, they are the account's stars and follow the shaper to
                      any device (quick 261016-usz, D-03); signed out, this browser's. */}
                  <StarredBlanksProvider handoff={starredBlanksHandoff}>
                    {/* What the account's tier includes (Phase 25), outside the brand so every screen under it can
                        ask whether a Pro feature is theirs. For drawing only: the server decides every save again. */}
                    <EntitlementsProvider handoff={entitlementsHandoff}>
                      {/* One yes or no for the links to the pricing page and the FAQ (Phase 31, D-10): never the day. */}
                      <PlansOpenProvider noticeShowing={launchNotice.kind !== "none"}>
                      {/* A premium shaper's own brand (Phase 19), read by App Default Settings, SUMMARY and 3D. */}
                      <BrandProvider handoff={brandHandoff}>
                        {/* The shaper's own display name (Phase 21), read by App Default Settings' COMMUNITY group. */}
                        <CommunityProvider handoff={communityHandoff}>
                          <ThemeProvider>
                            {/* Inside all four settings providers, so the one App Default Settings pop-up
                                it renders can read units, fit and tip defaults, blank makers and theme. */}
                            <AppSettingsProvider>
                              {/* Where a save the plan has no room for asks for its window (Phase 28). Above the
                                  design's own provider, so the Save button's path can reach it. It holds what to show
                                  and nothing about any board. */}
                              <BoardLimitProvider>
                              <Provider>
                                {/* The marks' drawn notes (quick 261213-nt3): this draws no element, so the column below
                                    is untouched. It groups the notes of the Shop's mark and the padlock, so moving from
                                    the padlock to the globe hands the note over at once; each mark keeps its own 150 ms
                                    rest. */}
                                <TooltipProvider>
                                  <div className="flex min-h-0 flex-1 flex-col">
                                    <SiteNav />
                                    {/* Quick 261219-x69: in Safari on a Mac, a strip with a Print button while a printout's
                                        tab is open. Renders nothing otherwise, so the column is untouched. */}
                                    <PrintTabNotice />
                                    {/* Every signed-in shaper with no display name is asked for one, once, on whichever
                                        page they load first (Phase 21, D-36). Beside the nav, never inside a menu. */}
                                    <DisplayNameDialog />
                                    {/* The window a full rack opens when a new board is saved (Phase 28, D-02). Beside
                                        the nav, never inside a menu. Draws nothing until a save is refused for room. */}
                                    <BoardLimitWindow />
                                    {/* The window between Choose and Stripe's page: the price, that it renews, the
                                        refund and a box to tick (Phase 29, D-01). Draws nothing until a plan is chosen. */}
                                    <AgreementWindow early={earlyUser} termsDay={termsDay} />
                                    {/* Back from Stripe's page: reads the shaper's plan again and says what they are
                                        on (Phase 29). Draws nothing unless the address carries the mark. */}
                                    <PlanReturn />
                                    {children}
                                  </div>
                                </TooltipProvider>
                              </Provider>
                              </BoardLimitProvider>
                            </AppSettingsProvider>
                          </ThemeProvider>
                        </CommunityProvider>
                      </BrandProvider>
                      </PlansOpenProvider>
                    </EntitlementsProvider>
                  </StarredBlanksProvider>
                </BlankMakersProvider>
              </FitDefaultsProvider>
            </PrintInstructionsProvider>
          </UnitsProvider>
          {/* The visit counter (quick 260930-03d), which sends the page's address only — see
              components/site-analytics.tsx. Renders no DOM of its own, so the body's flex column
              above is untouched. */}
          <SiteAnalytics />
          {/* Chrome fires its install offer once per page load and only to whoever is listening then, so it is caught
              from the first load of any page (quick 261212-w3q). Draws nothing. */}
          <InstallOfferKeeper />
        </body>
      </html>
    </ClerkProvider>
  );
}
