import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site/metadata";

/**
 * The web app manifest (quick 261010-km7, D-03, D-10; standalone since quick 261212-w3q; the icons
 * redrawn in quick 261214-f8t). It puts the founder's ring logo on the shaper's Home Screen and among
 * his computer's apps, labelled "Shaper Assistant", and decides how the installed app opens. (An iPhone
 * or iPad takes its label from the page's own apple-mobile-web-app-title tag, see `lib/site/metadata.ts`.)
 *
 * The icons are sketch 026's A, the founder's pick of 2026-12-14: the ring logo in Daylight ink #1f2a3b
 * on white, given room.
 * - The two purpose-"any" pictures are what Chrome and Edge store as the installed app's icon on a
 *   computer, and Chrome on a Mac shows them as served with no mask of its own. So they carry Apple's
 *   grid themselves: a white rounded square 824 of 1024 wide with the sketch's superellipse corner, a
 *   soft shadow in a see-through margin, and the ring logo inside at 78% of the square.
 * - The two purpose-"maskable" pictures are full bleed, for Android to cut to its own shape (a circle,
 *   a rounded square), inside the 80% safe circle Android keeps. Chrome on a Mac also takes the maskable
 *   picture and masks it into the rounded square itself (the install test of 2026-12-14), so the
 *   maskable ring is drawn at 62.4% of the picture (78% of the middle 80%) to land at 78% of the tile.
 *   Following Google's guidance, no picture is marked for both purposes.
 * - The iPhone's and iPad's `app/apple-icon.png` (180) is a full-bleed white square with the ring at
 *   78%, and iOS rounds its corners itself.
 * Chrome keeps the icon it was given at install: an app installed before this change shows the new
 * icon only after it is removed and installed again. How the pictures are drawn is in `brand/README.md`,
 * sections 4 and 5.
 *
 * `display: "standalone"` — the founder's ruling, 2026-12-12: "yes, go standalone". It used to be
 * "browser", because an app opened from the Home Screen ignores the page's own print call, which once
 * made every Print button on an iPhone do nothing. That reason is gone: since quick 261202-v6c every
 * printout (the order form, the template, the overview sheet, RAILS' full-sized rail) is a PDF built in
 * the browser, never the page's own print, and the export dialogs start every download inside the tap.
 * So with standalone, Chrome and Edge offer their own Install (which the install note's Install key
 * opens, `components/install/install-note.tsx`), the installed app opens without the browser's bars —
 * the whole point for a drawing program — and an iPhone's Add to Home Screen opens it as an app.
 *
 * Still no `theme_color`, which would recolour the browser's own bar.
 *
 * iOS 26 opens a site added to the Home Screen as a web app by default anyway (WebKit, "News from
 * WWDC25"), with or without a manifest.
 *
 * The 192 and 512 pictures live in `public/`, never as `icon*.png` under `app/`: Next would turn
 * those into the browser tab's icon, and the tab has its own icon, the ring and "sa" on a white
 * rounded tile (`app/icon.svg`, `app/favicon.ico`, quick 261214-i5g).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    icons: [
      { src: "/home-screen-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/home-screen-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/home-screen-icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/home-screen-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
