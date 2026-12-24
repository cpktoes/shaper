/**
 * Server-side read of the shaper's own brand (Phase 19, D-05; the shape of `lib/starred-blanks-server.ts`).
 *
 * `app/layout.tsx` awaits this beside the other account handoffs and passes the result to `BrandProvider`. Whether the
 * brand is unlocked is decided HERE, on the server, by asking the one reader for `branding`
 * (`resolveEntitlements` in `lib/entitlements-server.ts`, Phase 25, SRV-02): the account's own record over the one tier
 * table. The session gives this file the account's id and nothing else. Its claims are never read, so a Pro mark set
 * by hand in Clerk unlocks nothing, and the browser never decides.
 *
 * - Signed out: `{ kind: "locked" }` (or, on the dev server only, the stand-in and the picker below).
 * - Signed in, on a tier without branding, or lapsed: `{ kind: "locked" }`, and the account's brand columns are never
 *   read (D-05). A lapsed account's brand is kept, not shown: nothing here or anywhere on a lapse writes or clears a
 *   column (D-03), so a new grant hands the same stored brand back.
 * - Signed in, the account's tier could not be read: the reader answers as a free account, so `{ kind: "locked" }`.
 *   That is right for a path that only draws; the fact that the tier was unreadable travels on the entitlements
 *   handoff, not here. Nothing is written.
 * - Signed in, with branding: `{ kind: "premium", brand }` from `readBrandPreference` (plan 19-02), read with the
 *   session's own `userId`; or `{ kind: "unreadable" }` when that read fails (a database hiccup, or the columns not there
 *   yet between a deploy and the production migration) — never an empty brand (the starred-blanks P-3 rule), and never a
 *   broken page.
 *
 * The brand stand-in (`lib/brand/brand-stand-in.ts`): only for a signed-out caller, only outside a production build and
 * only with `SHAPER_BRAND_STAND_IN` exactly "1" (set in `playwright.config.ts`'s `webServer.env` alone), the
 * `shaper-brand-stand-in` cookie lets the browser suite — always signed out under fake Clerk keys — see a Pro shaper's
 * order form. The cookie does two separate jobs in two separate files. Whether the visitor is unlocked at all is the
 * reader's answer: `lib/entitlements-server.ts` hands the reader a pretend high-tier record for that cookie, and the
 * reader decides under the real go-live switch. THIS file reads the cookie only to learn WHICH fixture brand to hand
 * over, and only after the reader said yes (`lib/entitlements/stand-in-source.test.ts` holds it to that).
 *
 * The dev picker ("See the app as", D-07) wins wherever the visitor's own tier is asked, and it is asked here. Picked
 * Free or the low tier over a brand stand-in: locked. Picked the high tier with no brand stand-in, signed out: unlocked,
 * with the empty brand an account with no settings row has.
 *
 * `process.env.NODE_ENV` and `process.env.SHAPER_BRAND_STAND_IN` are passed as literal property accesses, never through
 * a variable, because that literal form is what Next inlines at build time, so a production build reads `"production"`
 * and the stand-in is dead there (`e2e/prod/brand-stand-in.spec.ts`).
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { BRAND_STAND_IN_CHOICES, BRAND_STAND_IN_COOKIE, brandStandInChoice, brandStandInEnabled } from "./brand/brand-stand-in";
import { brandFromRow, brandHandoffFor, readBrandOrUnreadable, type BrandHandoff } from "./brand-preference";
import { readBrandPreference } from "./db/queries";
import { resolveEntitlements } from "./entitlements-server";

/**
 * WHICH brand the stand-in's cookie asks for, or null with no cookie (or an unknown one). It answers nothing about
 * whether the visitor is unlocked: the caller has already asked the reader that.
 */
async function standInBrand(): Promise<BrandHandoff | null> {
  const choice = brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value);
  if (choice === null) return null;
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
  const { userId } = await auth();
  // The one reader says whether this caller has branding. An account whose tier could not be read is answered as one
  // with no record: free with the go-live switch off or on, and in its interim state what every signed-in shaper has.
  const tier = await resolveEntitlements();
  const branding = tier.entitlements.has("branding");
  if (!userId) {
    // A signed-out visitor has branding only on the dev server: the brand stand-in's pretend record, or the dev picker.
    if (!branding) return { kind: "locked" };
    if (brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })) {
      const standIn = await standInBrand();
      if (standIn) return standIn;
    }
    // Unlocked by the dev picker with no brand to stand in: the empty brand an account with no settings row has.
    return { kind: "premium", brand: brandFromRow(undefined) };
  }
  // An account without branding never has its brand columns read (D-05); an account with it has them read with the
  // session's own id, and a failed read answers unreadable — never an empty brand (P-3). Nothing here writes or clears a
  // column (D-03).
  return brandHandoffFor(branding, () => readBrandOrUnreadable(() => readBrandPreference(userId)));
}
