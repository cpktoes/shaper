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
  /** The paper logo: the one the order form prints (D-23). */
  logo: BrandLogo | null;
  /**
   * A second, optional logo for the 3D bay's walls only (D-26) — a white one that reads on the dark wall, say. The
   * walls hang it whenever one is stored (`bayLogoOf`); the paper logo stays the order form's, and this one never prints.
   */
  wallLogo: BrandLogo | null;
  layout: BrandLayout | null;
  lines: BrandLines;
}

/**
 * The twelve columns the brand is kept in on the account's settings row, by their schema names: the nine of migration
 * 0014 (D-06), then the wall logo's three of migration 0015 (D-26). The brand stays on the account: Export my designs
 * skips these keys (`lib/account/account-data.ts`; T-19-44), the wall logo included.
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
  "brandWallLogo",
  "brandWallLogoWidth",
  "brandWallLogoHeight",
] as const;

/** The twelve brand columns as the database hands them back; every one may be null (not entered yet). */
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
  /** The wall logo (D-26): a PNG data URL, written together with its width and height. */
  brandWallLogo: string | null;
  brandWallLogoWidth: number | null;
  brandWallLogoHeight: number | null;
}

/** Which column each of the five lines is kept in. */
export const BRAND_LINE_COLUMN: Record<
  BrandLineKey,
  "brandName" | "brandPhone" | "brandAddress1" | "brandAddress2" | "brandContact"
> = {
  name: "brandName",
  phone: "brandPhone",
  address1: "brandAddress1",
  address2: "brandAddress2",
  contact: "brandContact",
};

/** The only kind of logo ever kept or let back out: a PNG, as a base64 data address. */
export const BRAND_LOGO_PREFIX = "data:image/png;base64,";

/** The most characters a stored logo may have, its prefix included. */
export const BRAND_LOGO_MAX_CHARS = 500_000;

/** The most pixels a stored logo may be on either side. */
export const BRAND_LOGO_MAX_PX = 1024;

/** Letters, digits, `+` and `/`, then at most two `=` at the very end. */
const BASE64_BODY = /^[A-Za-z0-9+/]+={0,2}$/;

/** The eight bytes every PNG file opens with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The first 24 bytes (signature, IHDR length and name, width, height) are the first 32 base64 characters. */
const HEADER_BASE64_CHARS = 32;

function isPixelSide(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= BRAND_LOGO_MAX_PX;
}

/**
 * A stored logo, or `null` (T-19-08). Let through only when the value is a string of at most `BRAND_LOGO_MAX_CHARS`
 * starting exactly `data:image/png;base64,`, whose body is base64, whose bytes open with the PNG signature and an IHDR
 * header, and whose header's width and height equal the stored ones, each 1 to `BRAND_LOGO_MAX_PX`. The value is later
 * fed to an `<img src>`, an SVG `<image href>` and the bay's texture loader, so nothing but a real PNG may come out.
 */
export function parseStoredLogo(src: unknown, width: unknown, height: unknown): BrandLogo | null {
  if (typeof src !== "string" || src.length > BRAND_LOGO_MAX_CHARS) return null;
  if (!src.startsWith(BRAND_LOGO_PREFIX)) return null;
  if (!isPixelSide(width) || !isPixelSide(height)) return null;
  const body = src.slice(BRAND_LOGO_PREFIX.length);
  if (body.length < HEADER_BASE64_CHARS || !BASE64_BODY.test(body)) return null;
  let header: string;
  try {
    header = atob(body.slice(0, HEADER_BASE64_CHARS));
  } catch {
    return null;
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (header.charCodeAt(i) !== PNG_SIGNATURE[i]) return null;
  }
  if (header.slice(12, 16) !== "IHDR") return null;
  const uint32At = (at: number) =>
    ((header.charCodeAt(at) << 24) >>> 0) +
    (header.charCodeAt(at + 1) << 16) +
    (header.charCodeAt(at + 2) << 8) +
    header.charCodeAt(at + 3);
  if (uint32At(16) !== width || uint32At(20) !== height) return null;
  return { src, width, height };
}

/** No logo, no layout chosen, five empty lines: an account with nothing entered. */
export const EMPTY_STORED_BRAND: StoredBrand = Object.freeze({
  logo: null,
  wallLogo: null,
  layout: null,
  lines: Object.freeze({ ...EMPTY_BRAND_LINES }),
}) as StoredBrand;

/**
 * The one rule for a brand line as kept — in the provider's state and in what the server stores: trimmed at both ends, cut
 * to its cap, and trimmed again where the cut left a space (code review IN-08).
 */
export function keptBrandLine(key: BrandLineKey, value: string): string {
  return value.trim().slice(0, BRAND_LINE_MAX[key]).trimEnd();
}

function lineFrom(value: unknown, key: BrandLineKey): string {
  if (typeof value !== "string") return "";
  return keptBrandLine(key, value);
}

/**
 * The account's twelve brand columns read through the allow-list (R1). No row reads as the empty brand. Each logo — the
 * paper logo and the wall logo (D-26, T-19-42) — is kept only when `parseStoredLogo` accepts it with its stored size, so
 * a damaged wall logo reads as none and leaves everything else as it was; the layout only when it is `top` or `left`; each line is
 * trimmed and cut to its cap, and anything that is not text reads as empty. A fresh object every time.
 */
export function brandFromRow(row: BrandRow | undefined): StoredBrand {
  if (!row) return { logo: null, wallLogo: null, layout: null, lines: { ...EMPTY_BRAND_LINES } };
  const layout: unknown = row.brandLayout;
  const lines = { ...EMPTY_BRAND_LINES };
  for (const key of BRAND_LINE_KEYS) lines[key] = lineFrom(row[BRAND_LINE_COLUMN[key]], key);
  return {
    logo: parseStoredLogo(row.brandLogo, row.brandLogoWidth, row.brandLogoHeight),
    wallLogo: parseStoredLogo(row.brandWallLogo, row.brandWallLogoWidth, row.brandWallLogoHeight),
    layout: layout === "top" || layout === "left" ? layout : null,
    lines,
  };
}

/**
 * A premium account's brand read, or `"unreadable"` when the read throws (the starred-blanks P-3 rule; T-19-11): a
 * database hiccup or a column not there yet is never mistaken for "no brand", and never breaks the page.
 */
export async function readBrandOrUnreadable(read: () => Promise<StoredBrand>): Promise<StoredBrand | "unreadable"> {
  try {
    return await read();
  } catch (error) {
    console.error("Shaper: failed to read brand preference", error);
    return "unreadable";
  }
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

/** Which of a shaper's two logos: the paper logo the order form prints, or the wall logo for the bay (D-26). */
export type BrandLogoKind = "paper" | "wall";

/** The logo the bay's walls hang, and which of the two it is. */
export interface BayLogo {
  logo: BrandLogo;
  kind: BrandLogoKind;
}

/**
 * The logo the 3D bay's walls hang, or `null` for the founder's two (D-26, D-23, D-14, D-15). Only for a premium shaper
 * (R5: a locked or unreadable handoff hangs the founder's, whatever was stored): the wall logo whenever one is stored,
 * else the paper logo — the very one `activeBrandOf` hands the order form — else nothing. The order form's own rule,
 * `activeBrandOf`, is untouched: a shaper with only a wall logo gets it on the walls and today's plain page 1.
 */
export function bayLogoOf(handoff: BrandHandoff): BayLogo | null {
  if (handoff.kind !== "premium") return null;
  const { logo, wallLogo } = handoff.brand;
  if (wallLogo) return { logo: wallLogo, kind: "wall" };
  if (logo) return { logo, kind: "paper" };
  return null;
}

/** The five line columns. */
type BrandLineColumn = (typeof BRAND_LINE_COLUMN)[BrandLineKey];

/**
 * A change to the lines and layout as the provider sends it to the server: only the fields that changed (WR-02), so a
 * phone saving the phone line never wipes an address another device just typed. The logo is never part of it (D-06).
 */
export type BrandPatch = Partial<{ layout: BrandLayout } & Record<BrandLineKey, string>>;

/** The columns a line-and-layout save writes: only the ones its patch carried. */
export type BrandPatchColumns = Partial<Pick<BrandRow, "brandLayout" | BrandLineColumn>>;

/** The three columns a logo save writes, always together (D-06). */
export type BrandLogoColumns = Pick<BrandRow, "brandLogo" | "brandLogoWidth" | "brandLogoHeight">;

/** The three columns a wall-logo save writes, always together (D-26, D-06); never the paper logo's. */
export type BrandWallLogoColumns = Pick<BrandRow, "brandWallLogo" | "brandWallLogoWidth" | "brandWallLogoHeight">;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * A line-and-layout patch as it arrived over the wire, checked whole (T-19-24), or `null` to refuse the whole write — the
 * way `parseFitDefaultsPatch` refuses, so a crafted call can't write arbitrary content and a half-valid call writes
 * nothing. Allowed keys are `layout` (exactly `top` or `left`) and the five lines (text, trimmed, at most its cap after
 * trimming; trimmed to nothing it clears the column). An empty patch, an unknown key, or any wrong value is `null`.
 */
export function parseBrandPatch(raw: unknown): BrandPatchColumns | null {
  if (!isPlainObject(raw)) return null;
  const keys = Object.keys(raw);
  if (keys.length === 0) return null;
  const columns: BrandPatchColumns = {};
  for (const key of keys) {
    const value = raw[key];
    if (key === "layout") {
      if (value !== "top" && value !== "left") return null;
      columns.brandLayout = value;
      continue;
    }
    if (!(BRAND_LINE_KEYS as readonly string[]).includes(key)) return null;
    const lineKey = key as BrandLineKey;
    if (typeof value !== "string") return null;
    const line = value.trim();
    if (line.length > BRAND_LINE_MAX[lineKey]) return null;
    columns[BRAND_LINE_COLUMN[lineKey]] = line === "" ? null : line;
  }
  return columns;
}

/**
 * A logo upload as it arrived over the wire (D-06, T-19-23), or `null` to refuse the write. `null` itself is a removal:
 * all three columns cleared together. Otherwise it must be exactly `{ dataUrl, width, height }` and pass
 * `parseStoredLogo` — a PNG data URL of at most 500,000 characters whose header says the same width and height, each at
 * most 1024 pixels — so the logo, its width and its height are always written as one and can never disagree.
 */
export function parseBrandLogoUpload(raw: unknown): BrandLogoColumns | null {
  if (raw === null) return { brandLogo: null, brandLogoWidth: null, brandLogoHeight: null };
  const logo = uploadedLogo(raw);
  if (!logo) return null;
  return { brandLogo: logo.src, brandLogoWidth: logo.width, brandLogoHeight: logo.height };
}

/**
 * A wall-logo upload as it arrived over the wire (D-26, T-19-42), or `null` to refuse the write: exactly the paper
 * logo's rules (one shape check shared with `parseBrandLogoUpload`, so the two can never disagree), written to the three
 * wall columns only. `null` itself is a removal: all three wall columns cleared together.
 */
export function parseBrandWallLogoUpload(raw: unknown): BrandWallLogoColumns | null {
  if (raw === null) return { brandWallLogo: null, brandWallLogoWidth: null, brandWallLogoHeight: null };
  const logo = uploadedLogo(raw);
  if (!logo) return null;
  return { brandWallLogo: logo.src, brandWallLogoWidth: logo.width, brandWallLogoHeight: logo.height };
}

/**
 * An uploaded logo checked whole, for either logo: exactly the keys `dataUrl`, `height` and `width`, then
 * `parseStoredLogo` (a PNG data URL of at most 500,000 characters whose header says the same width and height, each at
 * most 1024 pixels). Anything else is `null`.
 */
function uploadedLogo(raw: unknown): BrandLogo | null {
  if (!isPlainObject(raw)) return null;
  const keys = Object.keys(raw).sort();
  if (keys.length !== 3 || keys[0] !== "dataUrl" || keys[1] !== "height" || keys[2] !== "width") return null;
  return parseStoredLogo(raw.dataUrl, raw.width, raw.height);
}

/**
 * The columns an upsert's UPDATE sets: only the brand columns it was given, plus `updatedAt`. A column not given is never
 * named, so the update can't touch it — a wall-logo save never names the paper logo's columns, or the other way round
 * (D-26); anything that is not one of the twelve brand columns is dropped.
 */
export function brandUpdateSet(
  columns: BrandPatchColumns | BrandLogoColumns | BrandWallLogoColumns,
  now: Date,
): Partial<BrandRow> & { updatedAt: Date } {
  const set: Partial<BrandRow> & { updatedAt: Date } = { updatedAt: now };
  const given = columns as Record<string, unknown>;
  const target = set as Record<string, unknown>;
  for (const key of BRAND_PREFERENCE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(given, key)) target[key] = given[key];
  }
  return set;
}

/**
 * One change a premium shaper makes in App Default Settings: a line, the layout, the paper logo or the wall logo (D-26),
 * either logo set or removed.
 */
export type BrandEdit =
  | { kind: "line"; key: BrandLineKey; value: string }
  | { kind: "layout"; layout: BrandLayout }
  | { kind: "logo"; logo: BrandLogo | null }
  | { kind: "wallLogo"; logo: BrandLogo | null };

/**
 * The stored brand with one change laid over it (D-16: a change applies as it is made). Everything the edit does not
 * name is kept as the very same object. A line is kept as typed — spaces and all, so typing a space between two words
 * works — but never longer than its cap; the server trims it when it saves.
 */
export function applyBrandEdit(stored: StoredBrand, edit: BrandEdit): StoredBrand {
  switch (edit.kind) {
    case "line":
      return { ...stored, lines: { ...stored.lines, [edit.key]: edit.value.slice(0, BRAND_LINE_MAX[edit.key]) } };
    case "layout":
      return { ...stored, layout: edit.layout };
    case "logo":
      return { ...stored, logo: edit.logo };
    case "wallLogo":
      return { ...stored, wallLogo: edit.logo };
  }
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
