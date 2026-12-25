/**
 * Every lock's words, in one file (Phase 27, D-06, D-07; BILL-07). What a shaper reads when a control is locked: the
 * small window's title and its one sentence, its two buttons, the note a mouse gets on hover and the name a screen
 * reader hears. The founder marks up this one file; the screens only read it.
 *
 * A tier's name and a price are never typed here. The name is `TIER_NAMES[lockTierOf(feature)]`, the lowest tier that
 * has the feature, worked out from the tier table, so moving a feature between tiers moves the name in every window.
 * The price is `TIER_PRICE_CENTS` written by `priceText`.
 *
 * A lock subject is one locked thing a shaper can press. Most subjects are a feature of the same name; a few features
 * lock more than one control, each with its own sentence, so a subject names the control and `LOCK_SUBJECT_FEATURE`
 * says which feature it belongs to.
 *
 * It imports the tier table, the lock rule and the price formatter, and nothing from the board, a photo or the server.
 */

import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES, TIER_PRICE_CENTS, type FeatureId, type TierId } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";

/** Every locked thing a shaper can press. */
export const LOCK_SUBJECTS = ["brd-open"] as const;

export type LockSubject = (typeof LOCK_SUBJECTS)[number];

/** The feature each subject belongs to: the tier table's own id, which is what decides the lock and names the tier. */
export const LOCK_SUBJECT_FEATURE = Object.freeze({
  "brd-open": "brd-open",
} as const satisfies Record<LockSubject, FeatureId>);

/** One subject's words: what it is called, whether that name is plural, and one sentence on what it does. */
interface SubjectWords {
  /** The control's name as the window's title starts: "Open as a Board". */
  what: string;
  /** True when the name is plural, so the title reads "come with" and not "comes with". */
  plural?: boolean;
  /** One sentence on what the control does. `roll` is the plotter roll's width as text, for the one subject that needs it. */
  sentence: (roll: string) => string;
}

const SUBJECT_WORDS: Readonly<Record<LockSubject, SubjectWords>> = Object.freeze({
  "brd-open": { what: "Open as a Board", sentence: () => "Opens a .brd file as a board you can edit." },
});

/** The name a shaper reads for the tier that has `feature`. */
function tierNameOf(feature: FeatureId): string {
  return TIER_NAMES[lockTierOf(feature)];
}

/** "{TIER} is {month} a month or {year} a year.", from the table's own cents. The free tier has no price, so no line. */
function priceLine(tier: TierId): string | null {
  if (tier === "free") return null;
  const price = TIER_PRICE_CENTS[tier];
  return `${TIER_NAMES[tier]} is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`;
}

/** "{What} comes with {TIER}" for one subject. */
function titleOf(subject: LockSubject): string {
  const words = SUBJECT_WORDS[subject];
  return `${words.what} ${words.plural ? "come" : "comes"} with ${tierNameOf(LOCK_SUBJECT_FEATURE[subject])}`;
}

/** What a window is drawn from, for one subject: its finished title and its one sentence. */
interface SubjectCopy {
  title: string;
  sentence: (roll: string) => string;
}

/** Every subject's title and sentence, built once from the list above. */
function subjectsCopy(): Readonly<Record<LockSubject, SubjectCopy>> {
  const out = {} as Record<LockSubject, SubjectCopy>;
  for (const subject of LOCK_SUBJECTS) out[subject] = Object.freeze({ title: titleOf(subject), sentence: SUBJECT_WORDS[subject].sentence });
  return Object.freeze(out);
}

export const LOCK_COPY = Object.freeze({
  /** The window's two buttons (D-07). */
  seePlans: "See Plans",
  notNow: "Not Now",
  /** "{TIER} is {month} a month or {year} a year." for a paid tier; null for the free one. */
  priceLine,
  /** Each subject's title and its one sentence. */
  subjects: subjectsCopy(),
} as const);

/**
 * What one lock window says: its title, its body (the one sentence, then the tier's price) and the tier's name. `roll`
 * is the plotter roll's width as the shaper's own system writes it (`formatMark`), used by the One Long Sheet alone.
 */
export function lockWindowWords(subject: LockSubject, roll: string): { title: string; body: string; tier: string } {
  const feature = LOCK_SUBJECT_FEATURE[subject];
  const words = LOCK_COPY.subjects[subject];
  const price = priceLine(lockTierOf(feature));
  const sentence = words.sentence(roll);
  return { title: words.title, body: price === null ? sentence : `${sentence} ${price}`, tier: tierNameOf(feature) };
}

/** A locked control's spoken name: its own label, a comma, then the name of the tier that has it. */
export function lockedName(label: string, feature: FeatureId): string {
  return `${label}, ${tierNameOf(feature)}`;
}

/** A locked control's hover note, for a mouse: its own label, a colon, then the name of the tier that has it. */
export function lockedNote(label: string, feature: FeatureId): string {
  return `${label}: ${tierNameOf(feature)}`;
}
