"use client";

/**
 * Top nav shared by the whole app (mounted once in app/layout.tsx), so a shaper can move between
 * the setup screen, the outline editor, the rail band calculator, the volume estimator, the fin
 * placement screen, the summary dashboard and the 3D board entirely via client-side navigation, never by
 * editing the URL. An anonymous or never-saved board still lives only in the design store's
 * memory, so a hard navigation would drop it — but a saved board on a signed-in shaper's account
 * now survives one, since it autosaves to Postgres regardless of how the shaper moves between
 * screens. The logo (quick 261010-km7: the founder's "shaperassistant.com", in place of the
 * name set in capitals) links back to `/` for the same client-side-navigation reason.
 * Client component because it reads the active path (usePathname) to highlight the current link,
 * and mounts the nav's right-hand chrome cluster: the settings menu, the Save control (D-05), and
 * the sign-in/account control (D-02).
 */

import Link from "next/link";
import { HouseIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { SettingsMenu } from "@/components/settings-menu";
import { NavAuthControl } from "@/components/auth/nav-auth-control";
import { SaveButton } from "@/components/design/save-button";
import { PhoneTopBar } from "@/components/design/phone-top-bar";
import { Wordmark } from "@/components/wordmark";
import { ShopMark, usePageShopMark } from "@/components/shop/shop-mark";
import { cn } from "@/lib/utils";

/** The eight design screens, in order — the one copy every reader shares, so the labels and order can
 * never drift: the desktop row below, the phone menu's eight screen tiles (handed this same list as a
 * prop by this file, see the `PhoneTopBar` mount below; quick 261003-q2f) and the Back and Next
 * pair at the end of each screen's controls (`step-nav.tsx`). 3D (Phase 16) is the last, after
 * SUMMARY: the board seen as a solid once it is designed, and the CNC export. BOTTOM (Phase 17, D-01)
 * is the third, between ROCKER and RAILS — the order a board is shaped: the bottom is planed and its
 * contours cut before the rails are banded. */
export const NAV_LINKS = [
  { href: "/design/outline", label: "TEMPLATE" },
  { href: "/design/rocker", label: "ROCKER" },
  { href: "/design/bottom", label: "BOTTOM" },
  { href: "/design/rails", label: "RAILS" },
  { href: "/design/volume", label: "VOLUME" },
  { href: "/design/fins", label: "FINS" },
  { href: "/design/summary", label: "SUMMARY" },
  { href: "/design/3d", label: "3D" },
] as const;

/** One entry of NAV_LINKS, exported so `components/design/phone-menu.tsx` can type the `screens`
 * prop it receives without re-deriving the shape itself (quick 260930-r8s). */
export type NavLink = (typeof NAV_LINKS)[number];

/** Below the shell breakpoint, every page the app draws uses the phone's top bar — there is no
 * fixed list of addresses this applies to, because the not-found page can sit at any address
 * (P-2, quick 260930-fjm). Its menu opens the eight screen tiles on every page, so no page needs a
 * bar of its own (the old bottom tab bar each page used to mount was removed in quick
 * 261003-q2f). Before this change a mistyped address gave a phone the desktop link row squeezed
 * into its width, with no phone top bar at all (measured 2026-09-30, quick 260930-fjm).
 *
 * Since quick 260930-r8s (Phase 13 item 9d, the founder: "On horizontal phone, we need to reduce
 * the nav bar to one thin line... so that Shaper Assistant does wrap[sic, doesn't wrap]") this row
 * also hides on a short screen, 500 dots tall or less, AT ANY WIDTH — not only below the shell
 * breakpoint — and the phone's thin bar takes its place there too. That is CLAUDE.md's third
 * switch: width alone picks the LAYOUT (the desktop shell stays, so a sideways phone keeps its
 * controls beside the board), pointer alone picks a control's SIZE, and screen height alone
 * decides what a short screen does — written inline as `[@media(max-height:500px)]`, exactly as
 * `design-screen-shell.tsx`, RAILS and FINS already do, never as a named variant. A real desktop
 * window is never under 500 dots tall, so a mouse never sees this. Measured before this change: at
 * 844x390 (a real iPhone sideways) and 863x360 (a real Pixel 7 sideways) this row drew 93 dots
 * tall in the test harness (about 105 on the live site, where Clerk's real account button is
 * wider than the harness's signed-out stand-in) with the name wrapped onto two lines; the
 * phone's bar draws 56 dots with the name on one line.
 *
 * The row's side margins are 24 dots up to 1279 wide and 48 from 1280 (`xl:px-12`). They used to
 * widen at 1024 (`lg:px-12`); keeping them at 24 up to 1279 is what makes room for the Home house
 * from 1024 up (see the house's own comment below; the founder, 2026-10-04). */
const DESKTOP_NAV_CLASS =
  "flex flex-none items-center justify-between gap-10 border-b border-surf-line-faint bg-surf-ground px-6 py-6 xl:px-12 max-shell:hidden [@media(max-height:500px)]:hidden";

/** While the Shop's mark draws, the logo stands 24 dots from the links below 1024 wide instead of 40 (Phase 27, D-28; the
 * measurements are beside the links' own gap below). */
const NAV_WITH_SHOP_MARK_CLASS = "max-lg:gap-6";

export function SiteNav() {
  const pathname = usePathname();
  // The Shop's mark beside Save (quick 261213-fah): every saved board on a design screen, private ones too (D-28).
  const shopMark = usePageShopMark();

  return (
    <>
      <nav data-print-hide className={cn(DESKTOP_NAV_CLASS, shopMark !== null && NAV_WITH_SHOP_MARK_CLASS)}>
        {/* The founder's logo (quick 261010-km7, D-07). It takes exactly the room the name took:
            10.96rem (175.4 dots, the name's width on one line at text-sm) and no narrower than
            6.26rem (100.2 dots, the name's width wrapped onto two lines), so the row's flex layout
            sees the same inputs it always did. From 820 to 1023 wide, where the name used to wrap
            onto two lines, the logo shrinks between those two instead and the row is 8 dots
            shorter, with nothing wrapped. 20.3 dots tall at full width (the Inter logo, 2026-11-23,
            quick 261123-dn6), under the row's tallest control (32), so the row's height is the
            controls' height, as before. */}
        <Link
          href="/"
          className="block w-[10.96rem] min-w-[6.26rem] text-surf-ink transition-colors hover:text-surf-accent-ink"
        >
          <Wordmark className="block h-auto w-full" />
        </Link>
        {/* The gap between the links steps with the width — 6 dots below 1024, 12 from 1024, 20
            from 1280 — so eight links, the chrome and `Sign in` fit at 820 without overflowing, and
            from 910 `Sign in` stays on one line (Phase 17 UI-SPEC §10, measured with BOTTOM added:
            with the old 12 / 16 / 20 the row overflowed by 63 dots at 820 and `Sign in` wrapped at
            1024; 8 below 1024 still overflowed by 15). From 1280 up the gap is exactly as it was.

            While the Shop's mark draws beside Save (quick 261213-fah, sketch 025) the gap below 1024 is 4 dots instead of
            6, and the logo stands 24 dots from the links instead of 40, and only then. Since Phase 27 (D-28) that is
            every saved board on a design screen, private ones included. The mark is 16 dots and one more gap; at 820 the
            logo is already at its 100.2-dot floor, so nothing else can give. Measured on the real app (a practice-rack
            board): at 820 the row ends 24 dots inside the window with the logo at 105.1 (102.5 with Unlock in place of
            Saved), and on an iPad held upright, 820 wide with a 44-dot account button, 13 inside (10.3 with Unlock). With
            the old gaps of 6 and 40 that iPad's row ran 7 dots past the window for every saved board and the page slid
            sideways. At 1024 (gaps 12) the logo gives 18 dots (175.4 to 157.1), and from 1060 it is whole.

            From 1120 wide a private board's mark is its tag, 87.6 dots with the word PRIVATE, and on a computer nothing
            gives for it: the logo is at its full 175.4 at 1120 with Saved or Unlock, and at 1280, where the gaps and the
            margins widen. (With an iPad's account button the logo gives up to 13 at those two widths.) At 1100 the logo
            would give 14 to 17, which is why the word starts at 1120. A page with no mark — the home page or a never-saved
            board — keeps the row exactly as it was. Width alone picks all of it; nothing here reads the pointer or the
            height. */}
        <div
          className={
            shopMark === null ? "flex items-center gap-1.5 lg:gap-3 xl:gap-5" : "flex items-center gap-1 lg:gap-3 xl:gap-5"
          }
        >
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || pathname?.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  "border-b-2 pb-0.5 text-xs font-bold tracking-architectural uppercase transition-colors " +
                  (active
                    ? "border-surf-accent text-surf-ink"
                    : "border-transparent text-surf-ink-muted hover:text-surf-ink")
                }
              >
                {link.label}
              </Link>
            );
          })}
          {/* Sits inside the same right-hand cluster as the screen links, separated by a rule
              rather than by distance: it is chrome, not a ninth screen, so it should read as a
              different kind of thing without drifting away from the group. */}
          <span aria-hidden className="ml-1 h-4 w-px bg-surf-line-faint" />
          {/* A way home that isn't the logo, sitting beside the gear as the same kind of
              chrome. Shown from 1024px up (the founder, 2026-10-04, after an iPad 9th gen held
              sideways showed none): an iPad held sideways is 1024 to 1194 wide — 1080 on that
              iPad, 1133 on an iPad mini, 1024 on older models — so every iPad on its side gets
              the house. It used to start at 1280. Held upright, that iPad is 810 wide and gets
              the phone's top bar, whose menu has its own Home row. The room comes from the row's
              side margins staying at 24px up to 1279 (`xl:px-12` above): at 1024 that leaves
              the logo at full size with 38px to spare beyond the 40px gap (measured on the
              live site, signed out, mouse and touch alike). Below 1024 — a narrow but tall
              window, 820 to 1023 wide, or an 11-inch iPad held upright — the logo stays the
              way home, since at 820 the cluster already ends at the padding edge with the
              logo shrunk to its narrowest. (A phone held sideways never reaches this row:
              since quick 260930-r8s it gets the phone's thin bar, where Home is the wordmark and
              the menu's own Home row.) */}
          <Link
            href="/"
            aria-label="Home"
            className="hidden lg:flex -mr-1 cursor-pointer items-center rounded-md p-1 text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink"
          >
            <HouseIcon aria-hidden className="size-4" />
          </Link>
          <SettingsMenu />
          {/* Save (D-05) and the auth control (D-02) share this cluster, both chrome rather than
              a design screen, in the order a shaper acts: save the work, then who's signed in. */}
          <span aria-hidden className="h-4 w-px bg-surf-line-faint" />
          {/* The Shop's mark (quick 261213-fah): just left of Save, a reminder that saving this board changes the Shop. */}
          <ShopMark face={shopMark} iconClassName="size-4" tag="wide" />
          <SaveButton />
          <NavAuthControl />
        </div>
      </nav>
      {/* The phone's compact top bar (D-08) — a sibling of the desktop row above, shown on every
          address below the shell breakpoint (P-2), since the not-found page can render at any
          of them, and (since quick 260930-r8s, item 9d) on a short screen at ANY width, replacing
          the desktop row there too. Both are always in the server-rendered tree; CSS alone decides
          which paints, so the first frame is right on every device with no JavaScript check.
          `NAV_LINKS` is handed down as a prop rather than imported back inside `PhoneTopBar` (which
          mounts the menu that needs it): the menu lives inside the component this file already
          imports, so importing the list from there too would form an import loop. Handing it down
          keeps one list and no loop. */}
      <PhoneTopBar screens={NAV_LINKS} />
    </>
  );
}
