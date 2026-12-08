/**
 * Server-side read of the shaper's own brand (Phase 19, D-05; the shape of `lib/starred-blanks-server.ts`).
 *
 * `app/layout.tsx` awaits this beside the other account handoffs and passes the result to `BrandProvider`. Premium is
 * decided HERE, on the server, by the one reader `isPremiumClaims` (`lib/premium.ts`) on the session's own claims — no
 * network call, and the browser never decides.
 *
 * - Signed out: `{ kind: "locked" }` (or, in the browser suite only, the stand-in below).
 * - Signed in, free or lapsed: `{ kind: "locked" }`, and the account's brand columns are never read (D-05). A lapsed
 *   account's brand is kept, not shown: nothing here or anywhere on a lapse writes or clears a column (D-03), so marking
 *   the account premium again hands the same stored brand back.
 * - Signed in, premium: `{ kind: "premium", brand }` from `readBrandPreference` (plan 19-02), read with the session's own
 *   `userId`; or `{ kind: "unreadable" }` when that read fails (a database hiccup, or the columns not there yet between a
 *   deploy and the production migration) — never an empty brand (the starred-blanks P-3 rule), and never a broken page.
 *
 * The premium stand-in (`lib/brand/brand-stand-in.ts`): only for a signed-out caller, only outside a production build and
 * only with `SHAPER_BRAND_STAND_IN` exactly "1" (set in `playwright.config.ts`'s `webServer.env` alone), the
 * `shaper-brand-stand-in` cookie picks a fixture brand, so the browser suite — always signed out under fake Clerk keys —
 * can see a premium shaper's order form. `process.env.NODE_ENV` and `process.env.SHAPER_BRAND_STAND_IN` are passed as
 * literal property accesses, never through a variable, because that literal form is what Next inlines at build time, so
 * a production build reads `"production"` and the stand-in is dead there (`e2e/prod/brand-stand-in.spec.ts`).
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { BRAND_STAND_IN_CHOICES, BRAND_STAND_IN_COOKIE, brandStandInChoice, brandStandInEnabled } from "./brand/brand-stand-in";
import { brandHandoffFor, readBrandOrUnreadable, type BrandHandoff } from "./brand-preference";
import { readBrandPreference } from "./db/queries";
import { isPremiumClaims } from "./premium";

/** The handoff the stand-in's cookie asks for, or `locked` with no cookie (or an unknown one). */
async function standInHandoff(): Promise<BrandHandoff> {
  const choice = brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value);
  if (choice === null) return { kind: "locked" };
  const picked = BRAND_STAND_IN_CHOICES[choice];
  if (picked === "unreadable") return { kind: "unreadable" };
  // The fixture logos are read from disk (node:fs), so they are imported here, on the stand-in's path alone — never at
  // the top of the file, which would put the fixtures module in every page's server bundle and in production's import
  // graph (code review IN-02). Only a signed-out caller outside a production build with the flag on ever reaches this.
  const { brandFixtureLogo } = await import("./brand/__fixtures__/brand-fixture-logos");
  return {
    kind: "premium",
    brand: {
      logo: picked.logo === null ? null : brandFixtureLogo(picked.logo),
      wallLogo: picked.wallLogo === null ? null : brandFixtureLogo(picked.wallLogo),
      layout: picked.layout,
      lines: { ...picked.lines },
    },
  };
}

export async function resolveBrandHandoff(): Promise<BrandHandoff> {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    if (brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })) {
      return standInHandoff();
    }
    return { kind: "locked" };
  }
  // A free or lapsed account's brand columns are never read (D-05); a premium account's are read with the session's own
  // id, and a failed read answers unreadable — never an empty brand (P-3). Nothing here writes or clears a column (D-03).
  return brandHandoffFor(isPremiumClaims(sessionClaims), () => readBrandOrUnreadable(() => readBrandPreference(userId)));
}
