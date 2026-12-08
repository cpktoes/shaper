/**
 * Server-side read of the shaper's own brand (Phase 19, D-05; the shape of `lib/starred-blanks-server.ts`).
 *
 * `app/layout.tsx` awaits this beside the other account handoffs and passes the result to `BrandProvider`. Premium is
 * decided HERE, on the server, by the one reader `isPremiumClaims` (`lib/premium.ts`) on the session's own claims — no
 * network call, and the browser never decides. A free, lapsed or signed-out page is handed `{ kind: "locked" }` and
 * nothing else (`brandHandoffFor` never reads a free account's brand).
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
import { brandFixtureLogo } from "./brand/__fixtures__/brand-fixture-logos";
import { BRAND_STAND_IN_CHOICES, BRAND_STAND_IN_COOKIE, brandStandInChoice, brandStandInEnabled } from "./brand/brand-stand-in";
import { brandHandoffFor, type BrandHandoff } from "./brand-preference";
import { isPremiumClaims } from "./premium";

/** The handoff the stand-in's cookie asks for, or `locked` with no cookie (or an unknown one). */
async function standInHandoff(): Promise<BrandHandoff> {
  const choice = brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value);
  if (choice === null) return { kind: "locked" };
  const picked = BRAND_STAND_IN_CHOICES[choice];
  if (picked === "unreadable") return { kind: "unreadable" };
  return {
    kind: "premium",
    brand: { logo: picked.logo === null ? null : brandFixtureLogo(picked.logo), layout: picked.layout, lines: { ...picked.lines } },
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
  // The account's brand columns arrive in plan 19-02, whose read replaces this function argument; until then a premium
  // account honestly reads as unreadable — never as "no brand".
  return brandHandoffFor(isPremiumClaims(sessionClaims), async () => "unreadable");
}
