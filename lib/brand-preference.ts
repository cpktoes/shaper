/**
 * A premium shaper's own brand — their logo and five lines of name and address — as it is kept, handed from the server to
 * the page, and decided active (Phase 19, D-01, D-05, D-09, D-10, D-11, D-23).
 *
 * Pure: types and small rules only, no React, no database and no Clerk, so every rule here is tested in isolation. The
 * server decides whether an account is premium (`lib/premium.ts`, read in `lib/brand-server.ts`); a page is handed a
 * `BrandHandoff`, and the brand prints only when `activeBrandOf` says it is active.
 */

/** Where the logo sits in page 1's logo box: across the top with the lines centred under it, or at the left with the lines beside it. */
export type BrandLayout = "top" | "left";

/** The five lines, in the order they print. */
export const BRAND_LINE_KEYS = ["name", "phone", "address1", "address2", "contact"] as const;

export type BrandLineKey = (typeof BRAND_LINE_KEYS)[number];

/** The five lines as typed; an empty string is a line not typed (it prints nothing and takes no room, D-11). */
export type BrandLines = Record<BrandLineKey, string>;

/** The most characters each line keeps. */
export const BRAND_LINE_MAX: Record<BrandLineKey, number> = { name: 60, phone: 30, address1: 60, address2: 60, contact: 80 };

/** Five lines, none typed. */
export const EMPTY_BRAND_LINES: BrandLines = { name: "", phone: "", address1: "", address2: "", contact: "" };

/** A stored logo: a PNG as a `data:image/png;base64,` address, and its width and height in pixels. */
export interface BrandLogo {
  src: string;
  width: number;
  height: number;
}

/** The brand as kept on a premium account: the logo (none yet is `null`), the layout (`null` = not chosen yet) and the five lines. */
export interface StoredBrand {
  logo: BrandLogo | null;
  layout: BrandLayout | null;
  lines: BrandLines;
}

/**
 * The nine columns the brand is kept in on the account's settings row (migration 0014, D-06), by their schema names. The
 * brand stays on the account: Export my designs skips these keys (`lib/account/account-data.ts`).
 */
export const BRAND_PREFERENCE_KEYS = [
  "brandLogo",
  "brandLogoWidth",
  "brandLogoHeight",
  "brandLayout",
  "brandName",
  "brandPhone",
  "brandAddress1",
  "brandAddress2",
  "brandContact",
] as const;

/** The nine brand columns as the database hands them back; every one may be null (not entered yet). */
export interface BrandRow {
  brandLogo: string | null;
  brandLogoWidth: number | null;
  brandLogoHeight: number | null;
  brandLayout: string | null;
  brandName: string | null;
  brandPhone: string | null;
  brandAddress1: string | null;
  brandAddress2: string | null;
  brandContact: string | null;
}

/** The brand the order form prints: a logo always, the layout decided. */
export interface SheetBrand {
  logo: BrandLogo;
  layout: BrandLayout;
  lines: BrandLines;
}

/**
 * What the server hands a page about the brand (D-05). `locked`: signed out, free or lapsed — nothing else is sent.
 * `unreadable`: premium, but the brand could not be read — never mistaken for "no brand". `premium`: the stored brand.
 */
export type BrandHandoff = { kind: "locked" } | { kind: "unreadable" } | { kind: "premium"; brand: StoredBrand };

/** A logo at least this many times as wide as it is tall goes across the top until the shaper picks (UI-SPEC § 5). */
export const BRAND_TOP_FROM_ASPECT = 2;

/** The layout shown as picked while the shaper has not chosen one: Logo on Top for a wide logo (or none yet), else Logo at Left. */
export function preselectedLayout(logo: { width: number; height: number } | null): BrandLayout {
  if (!logo) return "top";
  return logo.width / logo.height >= BRAND_TOP_FROM_ASPECT ? "top" : "left";
}

/**
 * The brand the order form prints, or `null` for today's sheet: active only when the server said premium AND a logo is
 * stored (D-23). The layout not chosen yet reads as `preselectedLayout` picks it.
 */
export function activeBrandOf(handoff: BrandHandoff): SheetBrand | null {
  if (handoff.kind !== "premium") return null;
  const { logo, layout, lines } = handoff.brand;
  if (!logo) return null;
  return { logo, layout: layout ?? preselectedLayout(logo), lines };
}

/**
 * The handoff for an account (D-05): a free account gets `{ kind: "locked" }` and its brand is never read; a premium one
 * gets its stored brand, or `{ kind: "unreadable" }` when the read fails.
 */
export async function brandHandoffFor(
  premium: boolean,
  read: () => Promise<StoredBrand | "unreadable">,
): Promise<BrandHandoff> {
  if (!premium) return { kind: "locked" };
  const brand = await read();
  if (brand === "unreadable") return { kind: "unreadable" };
  return { kind: "premium", brand };
}
