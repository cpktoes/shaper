/**
 * The Community Board Shop's stand-in for the browser suite (Phase 21, D-21; the practice rack's seam,
 * `lib/models/rack-stand-in.ts`, and the brand's, `lib/brand/brand-stand-in.ts`). The suite runs signed out with no
 * database, so it can never see a public board; this builds twenty stand-in boards from the app's own presets — a
 * 4'0" and a 12'0" board, a swallow, a winged board, a board with two cuts and six channels, long names and names with
 * quotes, a board rated 1,234 times and several nobody has rated — so every Shop surface can be seen and tested.
 *
 * It is honoured only outside a production build AND with `SHAPER_SHOP_STAND_IN` exactly "1". That flag is set only in
 * `playwright.config.ts`'s `webServer.env`, which `playwright.prod.config.ts` strips, and never in Vercel or any env
 * file. `lib/shop-stand-in-server.ts` passes the literal `process.env.NODE_ENV` (never through a variable), because
 * that literal property access is what Next inlines as `"production"` at build time — which is what makes the stand-in
 * provably dead on the live site (T-21-03). A test picks what the Shop does with the `shaper-shop-stand-in` cookie:
 * `free`, `pro` or `founder` (a signed-in viewer of that kind), `empty` (no boards), `error` (the read fails), `many`
 * (51 boards, two pages); no cookie (or an unknown one) is twenty boards and a signed-out viewer.
 *
 * Pure: no React, browser or database import, and never the blank catalogue's disk reader — the presets' own blanks
 * ship with the app in `preset-blanks`, which is all this reads. The rows carry no owner and no account id.
 */
import type { BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import type { ShopRow } from "@/lib/db/shop-queries";
import { DEFAULT_BOTTOM, startingChannels, startingCut, type BoardBottom } from "@/lib/geometry/bottom";
import { LIVE_DESIGN_RULES, designBottomBoard, designFinPlacement, designSideProfile } from "@/lib/geometry/design";
import { buildOutline } from "@/lib/geometry/outline";
import { BOARD_PRESETS, type BoardPreset } from "@/lib/geometry/presets";
import { inchesToMm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { wingFinEdges } from "@/lib/geometry/wing-lock";
import { nextWing } from "@/lib/geometry/wings";
import { buildSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { STAND_IN_LONG_NAME } from "@/lib/models/rack-stand-in";
import { orderForShop, SHOP_PRIOR_MEAN_FALLBACK } from "./rating";
import type { ShopViewer } from "./shop-board";

export const SHOP_STAND_IN_ENV = "SHAPER_SHOP_STAND_IN";

export const SHOP_STAND_IN_COOKIE = "shaper-shop-stand-in";

/** What a test can ask the Shop to do. Unset is twenty boards and a signed-out viewer. */
export const SHOP_STAND_IN_CHOICES = ["free", "pro", "founder", "empty", "error", "many"] as const;

export type ShopStandInChoice = (typeof SHOP_STAND_IN_CHOICES)[number];

/** The stand-in viewer's own id when the cookie signs them in — never a real account's. */
export const SHOP_STAND_IN_USER = "stand-in-shop-user";

/** The card whose full board never arrives: its preview says it couldn't load the rest. */
export const SHOP_STAND_IN_BROKEN_ID = "stand-in-shop-broken";

/**
 * The card that opens fully but whose rating, report and hide all fail (21-03), so the three failed lines can be seen and
 * tested: a rating falls back, a report says it couldn't send, a hide keeps its confirm open.
 */
export const SHOP_STAND_IN_FLAKY_ID = "stand-in-shop-flaky";

/**
 * The cookie that keeps one browser's stand-in ratings, reports and hides apart from every other's (21-03, the practice
 * rack's `shaper-rack-stand-in-session`): a random id each test sets, so no test sees another's stars or hidden boards.
 */
export const SHOP_STAND_IN_SESSION_COOKIE = "shaper-shop-stand-in-session";

/** The session a visitor with no (or an unreadable) session cookie shares. */
export const SHOP_STAND_IN_SHARED_SESSION = "shared";

/** A session cookie's value when it is a plain id of 1 to 64 letters, digits, `-` or `_`; anything else is the shared one. */
export function shopStandInSession(raw: string | undefined): string {
  return raw !== undefined && /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : SHOP_STAND_IN_SHARED_SESSION;
}

/** One browser session's stand-in writes: its stars by board, and the boards the founder hid. */
export interface ShopStandInState {
  ratings: ReadonlyMap<string, number>;
  /** The boards hidden now, in the order they were hidden. */
  hidden: ReadonlySet<string>;
  /**
   * The boards whose hide blanked their copies' `Started from` lines (D-27): every board ever hidden in the session, kept
   * after an Unhide (quick 261213-363), because the blanking is one-way on purpose.
   */
  blanked: ReadonlySet<string>;
}

/** A session that has rated nothing and hidden nothing. */
export const EMPTY_SHOP_STAND_IN_STATE: ShopStandInState = { ratings: new Map(), hidden: new Set(), blanked: new Set() };

/** A stand-in board's id (`stand-in-shop-07`, `stand-in-shop-broken`), or null — only ever honoured under the stand-in. */
export function shopStandInIdOf(value: unknown): string | null {
  return typeof value === "string" && /^stand-in-shop-[a-z0-9]{1,16}$/.test(value) ? value : null;
}

/** The stand-in board with a name of exactly sixty characters, the longest the Shop is tested with. */
export const SHOP_STAND_IN_SIXTY_NAME = "Big Wave Gun for the Biggest Day of the Long Winter Swell 9'";

/** The stand-in display name of exactly thirty-two characters, the field's longest. */
export const SHOP_STAND_IN_LONG_DISPLAY_NAME = "Salt Line Surfboards Santa Cruz!";

/**
 * The community stand-in's no-name state (21-11, D-36): with this cookie set to `"1"` beside a signed-in Shop choice, the
 * stand-in shaper has no display name until one is saved, so the dialog that asks for one opens. Without it every stand-in
 * session starts named `COMMUNITY_STAND_IN_DEFAULT_NAME`, so no browser test written before the dialog ever meets it.
 */
export const COMMUNITY_STAND_IN_NO_NAME_COOKIE = "shaper-community-stand-in-no-name";

/** The display name every stand-in session starts with, unless the no-name cookie is set (21-11). */
export const COMMUNITY_STAND_IN_DEFAULT_NAME = "Stand-in Shaper";

/** How many boards the shelf's stand-in holds with no cookie, and with `many`. */
export const SHOP_STAND_IN_COUNT = 20;
export const SHOP_STAND_IN_MANY_COUNT = 51;

/**
 * True only when BOTH are true: `nodeEnv` is not the literal `"production"` string, and `flag` is exactly `"1"`. Every
 * other combination — including a real production build with the flag somehow set — is false.
 */
export function shopStandInEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}

/** The cookie's value as a choice, or null for no cookie or an unknown value. */
export function shopStandInChoice(value: string | undefined): ShopStandInChoice | null {
  return (SHOP_STAND_IN_CHOICES as readonly string[]).includes(value ?? "") ? (value as ShopStandInChoice) : null;
}

/** The viewer a choice stands in for: `free`, `pro` and `founder` are signed in; anything else is signed out. */
export function shopStandInViewer(
  choice: ShopStandInChoice | null,
): ShopViewer & { userId: string | null; premium: boolean } {
  if (choice === "free") return { signedIn: true, canHide: false, userId: SHOP_STAND_IN_USER, premium: false };
  if (choice === "pro") return { signedIn: true, canHide: false, userId: SHOP_STAND_IN_USER, premium: true };
  if (choice === "founder") return { signedIn: true, canHide: true, userId: SHOP_STAND_IN_USER, premium: true };
  return { signedIn: false, canHide: false, userId: null, premium: false };
}

/**
 * The stand-in's logo cases (21-10, D-30 to D-32): which boards' previews show their maker's logo, and why the others
 * don't. Tests and pictures find a board by its case (`shopStandInLogoBoardId`), never by a typed name.
 */
export type ShopStandInLogoCase = "shown" | "alone" | "widest" | "lapsed" | "off" | "free";

/** One case's owner: whether they are premium, which fixture paper logo they hold (none = null) and their switch. */
export interface ShopStandInLogo {
  case: ShopStandInLogoCase;
  premium: boolean;
  logo: BrandFixtureLogoKey | null;
  brandInShop: boolean;
}

/**
 * The boards whose owners the logo cases stand in for, keyed by the first pass's ids (`stand-in-shop-01` is `RECIPES[0]`).
 * Every board not here is a free shaper's, with no logo. The viewer's own board (`My Daily Driver`, the recipe marked
 * `own`) is not here: its logo follows the stand-in viewer (`lib/shop-logo-server.ts`).
 */
export const SHOP_STAND_IN_LOGOS: Readonly<Record<string, ShopStandInLogo>> = {
  // `Shortboard 6'0"`, shaped by Salt Line: a Pro owner with a display name and the wide logo — the logo shown.
  "stand-in-shop-01": { case: "shown", premium: true, logo: "wide", brandInShop: true },
  // `Fish`, no display name: a Pro owner with the tall logo — the logo standing alone in the row.
  "stand-in-shop-02": { case: "alone", premium: true, logo: "tall", brandInShop: true },
  // `Longboard 12'0"`, the longest display name: a Pro owner with the very wide logo — the 160-dot cap.
  "stand-in-shop-03": { case: "widest", premium: true, logo: "veryWide", brandInShop: true },
  // `Winged Step-Up`: a free shaper with no logo — nothing drawn.
  "stand-in-shop-05": { case: "free", premium: false, logo: null, brandInShop: true },
  // `Channel Bottom Thruster`: a lapsed plan with a logo still kept — nothing drawn, nothing cleared.
  "stand-in-shop-06": { case: "lapsed", premium: false, logo: "wide", brandInShop: true },
  // `Mid-length`: a Pro owner with a logo who switched Show my logo in the Shop off — nothing drawn.
  "stand-in-shop-09": { case: "off", premium: true, logo: "wide", brandInShop: false },
};

/** The one stand-in board carrying a logo case. */
export function shopStandInLogoBoardId(c: ShopStandInLogoCase): string {
  const found = Object.entries(SHOP_STAND_IN_LOGOS).find(([, entry]) => entry.case === c);
  if (!found) throw new Error(`no stand-in board for the logo case ${c}`);
  return found[0];
}

type PresetId = BoardPreset["id"];

/** One stand-in board: which preset it starts from and what changes. Ratings are a fixed table, not a typed score. */
interface ShopRecipe {
  preset: PresetId;
  name: string;
  /** A new length in inches (the board leaves its blank, as the practice rack's hand-set boards do). */
  inches?: number;
  /** One wing, the one "+ Add a wing" adds. */
  wing?: true;
  /** Two cuts and six channels. */
  cutBottom?: true;
  ratingAverage: number | null;
  ratingCount: number;
  displayName?: string;
  startedFromName?: string;
  /** The recipe this board was copied from (`startedFromName` is that recipe's name), so hiding the original blanks the
   * copy's line (D-27). */
  startedFromRecipe?: number;
  /** The stand-in viewer owns this one (seen only when the cookie signs them in). */
  own?: true;
  /** This card's full board never arrives. */
  broken?: true;
  /** This card's rating, report and hide fail (`SHOP_STAND_IN_FLAKY_ID`). */
  flaky?: true;
}

/** The twenty, in the order they were "saved" — newest first. The Shop's own order is worked out from their ratings. */
const RECIPES: readonly ShopRecipe[] = [
  { preset: "shortboard", name: `Shortboard 6'0"`, inches: 72, ratingAverage: 4.75, ratingCount: 40, displayName: "Salt Line" },
  { preset: "fish", name: "Fish", ratingAverage: 4.6, ratingCount: 12 },
  { preset: "longboard", name: `Longboard 12'0"`, inches: 144, ratingAverage: 4.2, ratingCount: 7, displayName: SHOP_STAND_IN_LONG_DISPLAY_NAME },
  { preset: "shortboard", name: `Grom Stick 4'0"`, inches: 48, ratingAverage: null, ratingCount: 0 },
  { preset: "shortboard", name: "Winged Step-Up", wing: true, ratingAverage: 4, ratingCount: 3 },
  { preset: "shortboard", name: "Channel Bottom Thruster", cutBottom: true, ratingAverage: 4.9, ratingCount: 22 },
  { preset: "midlength", name: STAND_IN_LONG_NAME, ratingAverage: 5, ratingCount: 1234 },
  { preset: "longboard", name: SHOP_STAND_IN_SIXTY_NAME, ratingAverage: null, ratingCount: 0 },
  { preset: "midlength", name: "Mid-length", ratingAverage: 4.95, ratingCount: 20 },
  { preset: "fish", name: "Keel Twin", inches: 66, ratingAverage: null, ratingCount: 0, startedFromName: "Fish", startedFromRecipe: 1 },
  { preset: "shortboard", name: "My Daily Driver", inches: 70, ratingAverage: 3.5, ratingCount: 2, own: true },
  { preset: "fish", name: "Groveler Fish", inches: 64, ratingAverage: 3.9, ratingCount: 9, flaky: true },
  { preset: "midlength", name: `Point Break Mid 7'8"`, inches: 92, ratingAverage: null, ratingCount: 0 },
  { preset: "longboard", name: `Log 9'4"`, inches: 112, ratingAverage: 4.4, ratingCount: 15 },
  { preset: "midlength", name: `Egg 8'0"`, inches: 96, ratingAverage: 2.5, ratingCount: 4 },
  { preset: "shortboard", name: `Step-Up 6'6"`, inches: 78, ratingAverage: 1, ratingCount: 1 },
  { preset: "shortboard", name: `Summer Board 6'2"`, ratingAverage: null, ratingCount: 0 },
  { preset: "longboard", name: `Noserider 8'8"`, inches: 104, ratingAverage: 4.7, ratingCount: 30 },
  { preset: "longboard", name: "Longboard", ratingAverage: null, ratingCount: 0 },
  { preset: "fish", name: `Twin Fish 5'8"`, inches: 68, ratingAverage: 3.8, ratingCount: 5, broken: true },
];

/**
 * The stand-in boards' distinct display names, read from the recipe table above, never typed (21-11, D-38): the names
 * other shapers already hold, so the stand-in refuses them as taken.
 */
export const SHOP_STAND_IN_DISPLAY_NAMES: readonly string[] = [
  ...new Set(RECIPES.flatMap((recipe) => (recipe.displayName === undefined ? [] : [recipe.displayName]))),
];

/** The newest stand-in board's save time; each later recipe is one hour older. */
const NEWEST_SAVE_MS = Date.UTC(2026, 11, 1, 12);

const HOUR_MS = 3_600_000;

function presetById(id: PresetId): BoardPreset {
  const found = BOARD_PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`no preset ${id}`);
  return found;
}

/** A recipe's design: the preset's own fields plus the defaults a saved board carries, then its changes. */
function recipeFields(recipe: ShopRecipe): DesignSnapshotFields {
  let fields: DesignSnapshotFields = {
    ...presetDesignFields(presetById(recipe.preset)),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: recipe.name,
    finSystem: "fcs2",
  };
  if (recipe.inches !== undefined) {
    fields = { ...fields, outline: { ...fields.outline, length: inchesToMm(recipe.inches) }, blank: null };
  }
  if (recipe.wing) {
    const placement = designFinPlacement(fields);
    const wing = nextWing([], wingFinEdges(placement.marks), buildOutline(fields.outline), "imperial");
    fields = { ...fields, outline: { ...fields.outline, wings: [wing] } };
  }
  if (recipe.cutBottom) {
    const board = designBottomBoard(
      fields.outline,
      buildOutline(fields.outline),
      designSideProfile(fields, LIVE_DESIGN_RULES),
      designFinPlacement(fields),
    );
    const bottom: BoardBottom = {
      ...DEFAULT_BOTTOM,
      center: startingCut("center", "Deep Single Concave", board),
      tail: startingCut("tail", "Double Concave Exit", board),
      channels: startingChannels(6, board, DEFAULT_BOTTOM.channels),
    };
    fields = { ...fields, bottom };
  }
  return fields;
}

/** Row `i`'s id: `stand-in-shop-01` onwards, but the first pass's broken and flaky recipes take their own ids. */
function standInRowId(i: number): string {
  const recipe = RECIPES[i % RECIPES.length];
  const firstPass = i < RECIPES.length;
  if (firstPass && recipe.broken) return SHOP_STAND_IN_BROKEN_ID;
  if (firstPass && recipe.flaky) return SHOP_STAND_IN_FLAKY_ID;
  return `stand-in-shop-${String(i + 1).padStart(2, "0")}`;
}

/** The id of the board stand-in row `id` was copied from, or null (not a copy). The original is in the copy's own pass. */
export function standInStartedFromId(id: string, count: number): string | null {
  for (let i = 0; i < count; i++) {
    if (standInRowId(i) !== id) continue;
    const recipe = RECIPES[i % RECIPES.length];
    if (recipe.startedFromRecipe === undefined) return null;
    const original = Math.floor(i / RECIPES.length) * RECIPES.length + recipe.startedFromRecipe;
    return original < count ? standInRowId(original) : null;
  }
  return null;
}

/** Row `i`: the twenty recipes, then the same again with `#2`, `#3` on their names and new ids. */
/** Each recipe's design, worked out once per server (the wing and the cut bottom take the app's own maths). */
const RECIPE_FIELDS = new Map<number, DesignSnapshotFields>();

function standInRow(i: number): ShopRow {
  const recipeIndex = i % RECIPES.length;
  const recipe = RECIPES[recipeIndex];
  const pass = Math.floor(i / RECIPES.length);
  const name = pass === 0 ? recipe.name : `${recipe.name} #${pass + 1}`;
  let base = RECIPE_FIELDS.get(recipeIndex);
  if (base === undefined) {
    base = recipeFields(recipe);
    RECIPE_FIELDS.set(recipeIndex, base);
  }
  const fields = { ...base, boardName: name };
  const id = standInRowId(i);
  return {
    id,
    name,
    snapshot: JSON.parse(JSON.stringify(buildSnapshot(fields))),
    updatedAt: new Date(NEWEST_SAVE_MS - i * HOUR_MS),
    copyCount: 0,
    startedFromName: recipe.startedFromName ?? null,
    displayName: recipe.displayName ?? null,
    ratingAverage: recipe.ratingCount > 0 ? recipe.ratingAverage : null,
    ratingCount: recipe.ratingCount,
    myStars: null,
    own: recipe.own === true && pass === 0,
  };
}

/** The Shop's mean over the rows' ratings — every rating counted once — or the fallback when nobody has rated. */
export function standInShopMean(rows: readonly ShopRow[], fallback: number): number {
  let sum = 0;
  let count = 0;
  for (const row of rows) {
    if (row.ratingAverage === null || row.ratingCount <= 0) continue;
    sum += row.ratingAverage * row.ratingCount;
    count += row.ratingCount;
  }
  return count > 0 ? sum / count : fallback;
}

/**
 * `count` stand-in Shop boards, in the Shop's own order (`orderForShop`, the oracle of the SQL order). Deterministic —
 * the same count always gives the same boards. Every row passes `shopCardsFromRows` (the rule a real public board
 * passes), proven for every count from 1 to 51 by `shop-stand-in.test.ts`.
 */
export function standInShopRows(count: number, fallbackMean = SHOP_PRIOR_MEAN_FALLBACK): ShopRow[] {
  const rows = Array.from({ length: Math.max(0, count) }, (_, i) => standInRow(i));
  return orderForShop(rows, standInShopMean(rows, fallbackMean));
}

/** A board's figures with one more rating folded in: the plain mean of its `count` ratings and the new one, over `count + 1`. */
export function foldRating(average: number | null, count: number, stars: number): { ratingAverage: number; ratingCount: number } {
  const rated = average !== null && count > 0;
  const sum = rated ? average * count : 0;
  const n = (rated ? count : 0) + 1;
  return { ratingAverage: (sum + stars) / n, ratingCount: n };
}

/**
 * One session's stand-in writes laid over the fixture's rows (21-03), as the real Shop reads them after the same writes:
 *
 * - a hidden board is gone, and every copy that started from a board ever hidden has its `Started from` name blanked —
 *   still after the founder's Unhide (D-27, one-way; quick 261213-363);
 * - a board the session rated carries the session's stars as `myStars`, and its figures fold that one rating into the
 *   fixture's own (`foldRating`) — the session's later rating replaces its earlier one, never adds to it;
 * - the rows are put back in the Shop's order (`orderForShop` over the new figures), as the SQL order reads them.
 *
 * The reader's own board never takes a stand-in rating (D-07). `count` is how many rows the stand-in holds, so a copy's
 * original is found in the same pass.
 */
export function applyStandInState(
  rows: readonly ShopRow[],
  state: ShopStandInState,
  count: number,
  fallbackMean = SHOP_PRIOR_MEAN_FALLBACK,
): ShopRow[] {
  const kept = rows.filter((row) => !state.hidden.has(row.id)).map((row) => withStandInWrites(row, state, count));
  return orderForShop(kept, standInShopMean(kept, fallbackMean));
}

/** One row with the session's writes laid over it: its copies' blanked line and the session's own stars. */
function withStandInWrites(row: ShopRow, state: ShopStandInState, count: number): ShopRow {
  let next = row;
  const original = standInStartedFromId(row.id, count);
  if (original !== null && state.blanked.has(original)) next = { ...next, startedFromName: null };
  const stars = state.ratings.get(row.id);
  if (stars !== undefined && !row.own) next = { ...next, myStars: stars, ...foldRating(row.ratingAverage, row.ratingCount, stars) };
  return next;
}

/**
 * The stand-in's rows for a choice, as the viewer it stands in for reads them with this session's writes laid over:
 * none for `empty`; fifty-one for `many`; twenty otherwise. The one own board is the reader's only when signed in.
 */
export function standInRowsFor(choice: ShopStandInChoice | null, state: ShopStandInState = EMPTY_SHOP_STAND_IN_STATE): ShopRow[] {
  if (choice === "empty") return [];
  const viewer = shopStandInViewer(choice);
  const count = choice === "many" ? SHOP_STAND_IN_MANY_COUNT : SHOP_STAND_IN_COUNT;
  const rows = standInShopRows(count).map((row) => ({ ...row, own: row.own && viewer.signedIn }));
  return applyStandInState(rows, state, count);
}

/**
 * The founder's Hidden boards (quick 261213-363), as the stand-in's founder reads them: none for anyone else — no cookie,
 * `free`, `pro`, `empty`, `error`, `many` — and for `founder` the session's hidden boards, newest-hidden first (the set is
 * kept in hide order and read backwards), each with its ratings and blanked line laid over as `applyStandInState` lays
 * them, and its own flag resolved. The figures stay the board's own while it is hidden, so they come back with it.
 */
export function standInHiddenRowsFor(choice: ShopStandInChoice | null, state: ShopStandInState = EMPTY_SHOP_STAND_IN_STATE): ShopRow[] {
  const viewer = shopStandInViewer(choice);
  if (!viewer.canHide) return [];
  const count = SHOP_STAND_IN_COUNT;
  const byId = new Map(standInShopRows(count).map((row) => [row.id, { ...row, own: row.own && viewer.signedIn }]));
  return [...state.hidden].reverse().flatMap((id) => {
    const row = byId.get(id);
    return row ? [withStandInWrites(row, state, count)] : [];
  });
}
