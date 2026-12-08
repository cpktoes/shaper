/**
 * The premium stand-in for the browser suite (Phase 19, research Pattern 8; the practice rack's seam,
 * `lib/models/rack-stand-in.ts`). The suite runs signed out under fake Clerk keys, so no page there is ever premium; this
 * lets a test say which brand a signed-out visitor should be handed, through the real server handoff and the real
 * provider, so the order form and the bay are tested as a premium shaper sees them.
 *
 * It is honoured only outside a production build AND with `SHAPER_BRAND_STAND_IN` exactly "1". That flag is set only in
 * `playwright.config.ts`'s `webServer.env`, which `playwright.prod.config.ts` strips, and never in Vercel or any env
 * file. `lib/brand-server.ts` passes the literal `process.env.NODE_ENV` (never through a variable), because that literal
 * property access is what Next inlines as the string `"production"` at build time — which is what makes the stand-in
 * provably dead on the live site, proven by `e2e/prod/brand-stand-in.spec.ts`. A test picks the brand with the
 * `shaper-brand-stand-in` cookie; no cookie (or an unknown value) is a free visitor.
 *
 * Pure: no React, browser, database or disk access. The fixture logos are read from disk by the server, only on this
 * path.
 */
import type { BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import type { BrandLayout, BrandLines } from "@/lib/brand-preference";

export const BRAND_STAND_IN_ENV = "SHAPER_BRAND_STAND_IN";

export const BRAND_STAND_IN_COOKIE = "shaper-brand-stand-in";

/**
 * True only when BOTH are true: `nodeEnv` is not the literal `"production"` string, and `flag` is exactly `"1"`. Every
 * other combination — including a real production build with the flag somehow set — is false.
 */
export function brandStandInEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}

/** A made-up shop's five lines (UI-SPEC's measured example set). */
export const SALT_LINE_LINES: BrandLines = {
  name: "Salt Line Surfboards",
  phone: "(805) 555-0123",
  address1: "120 Harbor Way, Unit 4",
  address2: "Santa Cruz, CA 95060",
  contact: "www.saltlinesurfboards.com",
};

/** A longer set (UI-SPEC's measured long example): a long name and a long first address line. */
export const KONTOES_LINES: BrandLines = {
  name: "Kontoes Surfboards & Design Co.",
  phone: "(805) 555-0123",
  address1: "1234 Pacific Coast Highway, Suite 200 CA",
  address2: "Santa Cruz, CA 95060",
  contact: "orders@saltlinesurfboards.com",
};

/**
 * A stand-in brand: which fixture logo (none for a premium shaper who has not uploaded one), which wall logo for the 3D
 * bay (none for nearly every choice; D-26), the stored layout and the lines.
 */
export interface BrandStandInBrand {
  logo: BrandFixtureLogoKey | null;
  wallLogo: BrandFixtureLogoKey | null;
  layout: BrandLayout | null;
  lines: BrandLines;
}

/**
 * Every brand a test can ask for, by cookie value; `unreadable` stands in for a premium account whose brand could not be
 * read. `wide-white-wall` is the wide paper logo with a white wall logo beside it, and `wall-only` the white wall logo
 * with no paper logo (D-26): the walls hang the white logo for both, and the order form prints the wide logo or nothing.
 */
export const BRAND_STAND_IN_CHOICES = {
  wide: { logo: "wide", wallLogo: null, layout: null, lines: SALT_LINE_LINES },
  "wide-left": { logo: "wide", wallLogo: null, layout: "left", lines: SALT_LINE_LINES },
  square: { logo: "square", wallLogo: null, layout: null, lines: SALT_LINE_LINES },
  "square-long": { logo: "square", wallLogo: null, layout: "left", lines: KONTOES_LINES },
  "too-long": {
    logo: "square",
    wallLogo: null,
    layout: "left",
    lines: { ...SALT_LINE_LINES, name: "Pacific Coast Custom Surfboards, Glassing & Design Workshop" },
  },
  tall: { logo: "tall", wallLogo: null, layout: "left", lines: SALT_LINE_LINES },
  "very-wide": { logo: "veryWide", wallLogo: null, layout: null, lines: SALT_LINE_LINES },
  "lines-only": { logo: null, wallLogo: null, layout: null, lines: SALT_LINE_LINES },
  "wide-white-wall": { logo: "wide", wallLogo: "wallWhite", layout: null, lines: SALT_LINE_LINES },
  "wall-only": { logo: null, wallLogo: "wallWhite", layout: null, lines: SALT_LINE_LINES },
  unreadable: "unreadable",
} as const satisfies Record<string, BrandStandInBrand | "unreadable">;

export type BrandStandInChoice = keyof typeof BRAND_STAND_IN_CHOICES;

/**
 * The stand-in's save switch (the practice rack's `RACK_STAND_IN_SAVE_COOKIE`): with the stand-in on, a signed-out
 * caller carrying this cookie set to `fail` gets an error from either brand action, so a test can watch the write queue
 * retry and give up. It can only make a save fail — nothing is ever written for a signed-out caller.
 */
export const BRAND_STAND_IN_SAVE_COOKIE = "shaper-brand-stand-in-save";

/** True for exactly `fail`; no cookie, or any other value, is a quiet signed-out save that writes nothing. */
export function brandStandInSaveFails(raw: string | undefined): boolean {
  return raw === "fail";
}

/**
 * What a stand-in save does (Phase 19 code review, WR-01): `fail` throws (the network down: the queue retries and gives
 * up), `refuse` answers `{ saved: false }` at once (the server declining a lapsed session: terminal, no retries), and
 * anything else lands quietly — nothing written, but answered as saved, so the premium stand-in's own saves behave as a
 * premium shaper's do.
 */
export type BrandStandInSaveMode = "fail" | "refuse" | "land";

export function brandStandInSaveMode(raw: string | undefined): BrandStandInSaveMode {
  if (raw === "fail") return "fail";
  if (raw === "refuse") return "refuse";
  return "land";
}

/** The choice a cookie names, or `null` (a free visitor) for no cookie or anything that is not exactly a choice's name. */
export function brandStandInChoice(raw: string | undefined): BrandStandInChoice | null {
  if (raw === undefined) return null;
  return Object.hasOwn(BRAND_STAND_IN_CHOICES, raw) ? (raw as BrandStandInChoice) : null;
}
