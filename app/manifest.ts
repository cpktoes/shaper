import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site/metadata";

/**
 * The web app manifest (quick 261010-km7, D-03, D-10; standalone since quick 261212-w3q). It puts the
 * founder's circle logo on the shaper's Home Screen, labelled "Shaper Assistant", and decides how the
 * installed app opens. (An iPhone or iPad takes its icon from `app/apple-icon.png` and its label from
 * the page's own apple-mobile-web-app-title tag, see `lib/site/metadata.ts`.)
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
 * those into the browser tab's icon, and the tab keeps the board drawing (`app/icon.svg`,
 * `app/favicon.ico`).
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
    ],
  };
}
