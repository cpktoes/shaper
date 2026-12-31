import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A phone (or any other device) on the home Wi-Fi reaches `npm run dev` at the Mac's network
  // address, not at localhost. The dev server refuses to hand its own scripts to any origin it was
  // not started on unless that origin is listed here, so the page arrives but nothing behind the
  // buttons ever loads ("Blocked cross-origin request to Next.js dev resource ..."). The founder
  // asked for every origin to be allowed (2026-09-26); Next.js refuses a bare "*" by design, so
  // this is the widest pattern it accepts — any dotted host name or address. Development only;
  // it has no effect on a production build.
  allowedDevOrigins: ["**.*"],
  // The Terms and Privacy pages read the founder's markdown from disk at each visit (quick
  // 261006-fom, D-01). Vercel only ships the files the build can see a page needs, and a file read
  // with `fs` at request time is invisible to that check — so each one must be named here, against
  // the page that reads it, or the live page fails to find its own words (T-261006-05).
  // `lib/legal/wiring.test.ts` pins this mapping.
  //
  // The Terms file is also packed with every route, under the key that targets them all (Phase 30, D-17). The window
  // before Stripe's page names the Terms of Service by the day on their Effective date line, and the words a shaper
  // agrees to are stored with that day. The server reads it from this file in two places that belong to no one page:
  // the root layout, which hands the window the day on every page, and the billing Server Actions, which run under
  // whichever page the shaper pressed Choose on. Without the file beside a route nothing could be sold from it.
  //
  // The Privacy file is packed with every route too: the home page and the design pages read the day a new policy takes
  // effect from it, for the window that What Changes opens (`resolveNewPrivacyDay`). Without it the line would never show.
  outputFileTracingIncludes: {
    "/terms": ["./content/legal/terms.md"],
    "/privacy": ["./content/legal/privacy.md"],
    "/*": ["./content/legal/terms.md", "./content/legal/privacy.md"],
  },
  // Every Pro file is made in a worker of its own on the server (lib/pro-files/build-in-worker.ts, Phase 26 code
  // review CR-01). Turbopack, which builds the live site and runs `npm run dev`, finds the worker's built file by
  // itself. The browser suite starts its dev server with webpack instead (IS_WEBPACK_TEST=1), and webpack would look for
  // the worker's file at the web address "/_next/..." as if it were a browser's, so every file failed there. This tells
  // webpack the worker's file sits beside the server's own built files. It is added only when webpack is the bundler:
  // Next.js refuses to build with Turbopack while a webpack setting is present, so it must never be there otherwise.
  ...(process.env.IS_WEBPACK_TEST
    ? {
        webpack: (config: { output: { workerPublicPath?: string } }, { isServer }: { isServer: boolean }) => {
          if (isServer) config.output.workerPublicPath = "./";
          return config;
        },
      }
    : {}),
  experimental: {
    // Production server chunks otherwise carry a `.js.map` alongside each chunk that embeds the
    // original source text verbatim — including strings that only ever reach the client inside a
    // `process.env.NODE_ENV === "development"`-gated block (e.g. the dev-only preset-capture
    // affordance in components/outline/outline-editor.tsx). The compiled `.js` itself already
    // drops that block via dead-code elimination; this flag keeps the accompanying source map from
    // re-leaking the same source text into the production build output.
    turbopackSourceMaps: false,
  },
};

export default nextConfig;
