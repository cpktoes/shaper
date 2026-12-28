/**
 * Every lock's words, in one file (Phase 27, D-06, D-07, D-11, D-12, D-19; BILL-07). What a shaper reads when a control
 * is locked: the small window's title and its one sentence, its two buttons, the line a visitor gets about signing in,
 * the note a mouse gets on hover, the name a screen reader hears, the window that asks a visitor for a free account
 * before printing, and the line shown when the server refuses a file after a plan lapsed mid-visit. The founder marks
 * up this one file; the screens only read it and add no word of their own.
 *
 * A tier's name and a price are never typed here. The name is `TIER_NAMES[lockTierOf(feature)]`, the lowest tier that
 * has the feature, worked out from the tier table, so moving a feature between tiers moves the name in every window.
 * The price is `TIER_PRICE_CENTS` written by `priceText`. In a sentence a plan is always "the {name} plan" and in a label
 * "{name} plan", never the bare name (Phase 28, D-23); `thePlan` and `planLabel` are the two places that build them.
 *
 * A lock subject is one locked thing a shaper can press. Most subjects are a feature of the same name. Full-size
 * printing is one feature that locks three controls (the Full-Size Template, the Paper Saver and RAILS' full-size
 * rail), each with its own sentence, so a subject names the control and `LOCK_SUBJECT_FEATURE` says which feature it
 * belongs to.
 *
 * No sentence promises anything that is not built: none quotes a board count or a page count.
 *
 * It imports the tier table, the lock rule and the price formatter, and nothing from the board, a photo or the server.
 */

import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES, TIER_PRICE_CENTS, type FeatureId, type TierId } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";

/** Every locked thing a shaper can press: the eleven lock subjects. */
export const LOCK_SUBJECTS = [
  "photo-trace",
  "full-size-template",
  "paper-saver",
  "full-size-rail",
  "brd-export",
  "brd-open",
  "long-sheet",
  "step-export",
  "dxf-export",
  "branding",
  "private-boards",
] as const;

export type LockSubject = (typeof LOCK_SUBJECTS)[number];

/** The feature each subject belongs to: the tier table's own id, which is what decides the lock and names the tier. */
export const LOCK_SUBJECT_FEATURE = Object.freeze({
  "photo-trace": "photo-trace",
  "full-size-template": "full-size-printing",
  "paper-saver": "full-size-printing",
  "full-size-rail": "full-size-printing",
  "brd-export": "brd-export",
  "brd-open": "brd-open",
  "long-sheet": "long-sheet",
  "step-export": "step-export",
  "dxf-export": "dxf-export",
  branding: "branding",
  "private-boards": "private-boards",
} as const satisfies Record<LockSubject, FeatureId>);

/** One subject's words: what it is called, whether that name is plural, and one sentence on what it does. */
interface SubjectWords {
  /** The control's name as the window's title starts. */
  what: string;
  /** True when the name is plural, so the title reads "come with" and not "comes with". */
  plural?: boolean;
  /** One sentence on what the control does. `roll` is the plotter roll's width as text, for the one subject that needs it. */
  sentence: (roll: string) => string;
}

const SUBJECT_WORDS: Readonly<Record<LockSubject, SubjectWords>> = Object.freeze({
  "photo-trace": {
    what: "Trace a Photo",
    sentence: () => "Puts a photo of a board behind your outline so you can trace its template.",
  },
  "full-size-template": {
    what: "Full-Size Template",
    sentence: () => "Prints your outline at true size, ready to trace onto foam.",
  },
  "paper-saver": {
    what: "Paper Saver",
    sentence: () => "Prints your outline at true size on landscape pages.",
  },
  "full-size-rail": {
    what: "Full-Size Rail",
    sentence: () => "Prints your rail cross-sections at true size.",
  },
  "brd-export": {
    what: "Export .brd File",
    sentence: () => "Saves your board for AkuShaper and Shape3D.",
  },
  "brd-open": {
    what: "Open as a Board",
    sentence: () => "Opens a .brd file as a board you can edit.",
  },
  "long-sheet": {
    what: "One Long Sheet",
    sentence: (roll) => `Saves your half template as one page for a ${roll} roll.`,
  },
  "step-export": {
    what: "STEP File",
    sentence: () => "Saves your board as a solid for CAD programs.",
  },
  "dxf-export": {
    what: "3D .dxf File",
    sentence: () => "Saves your board as a 3D surface for cutting software.",
  },
  branding: {
    what: "Your Logo",
    sentence: () => "Puts your logo on order forms, in the 3D bay and in the Shop.",
  },
  "private-boards": {
    what: "Private boards",
    plural: true,
    sentence: () => "Keeps a board out of the Community Board Shop.",
  },
});

/** The name a shaper reads for the tier that has `feature`. */
function tierNameOf(feature: FeatureId): string {
  return TIER_NAMES[lockTierOf(feature)];
}

/** "the {TIER} plan", as a sentence names one. `The` starts a sentence, `the` stands inside one. */
function thePlan(tier: TierId, the: "The" | "the"): string {
  return `${the} ${TIER_NAMES[tier]} plan`;
}

/** "{TIER} plan", for a label that is not a sentence: a hover note and a spoken name. */
function planLabel(feature: FeatureId): string {
  return `${tierNameOf(feature)} plan`;
}

/** "The {TIER} plan is {month} a month or {year} a year.", from the table's own cents. The free tier has no price, so no line. */
function priceLine(tier: TierId): string | null {
  if (tier === "free") return null;
  const price = TIER_PRICE_CENTS[tier];
  return `${thePlan(tier, "The")} is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`;
}

/** "{What} comes with the {TIER} plan" for one subject. */
function titleOf(subject: LockSubject): string {
  const words = SUBJECT_WORDS[subject];
  return `${words.what} ${words.plural ? "come" : "comes"} with ${thePlan(lockTierOf(LOCK_SUBJECT_FEATURE[subject]), "the")}`;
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

/** The four files the server makes, and so the four it can refuse after a plan lapsed mid-visit. */
export const LOCK_REFUSAL_FEATURES = ["brd-export", "step-export", "dxf-export", "long-sheet"] as const satisfies readonly FeatureId[];

export type LockRefusalFeature = (typeof LOCK_REFUSAL_FEATURES)[number];

/** What each refused file is called at the start of its line, and whether that name is plural. */
const REFUSAL_WORDS: Readonly<Record<LockRefusalFeature, { what: string; plural: boolean }>> = Object.freeze({
  "brd-export": { what: ".brd files", plural: true },
  "step-export": { what: "STEP files", plural: true },
  "dxf-export": { what: "3D .dxf files", plural: true },
  "long-sheet": { what: "The One Long Sheet", plural: false },
});

/** Every refusal line, built once: "{What} come with the {TIER} plan." */
function refusalsCopy(): Readonly<Record<LockRefusalFeature, string>> {
  const out = {} as Record<LockRefusalFeature, string>;
  for (const feature of LOCK_REFUSAL_FEATURES) {
    const words = REFUSAL_WORDS[feature];
    out[feature] = `${words.what} ${words.plural ? "come" : "comes"} with ${thePlan(lockTierOf(feature), "the")}.`;
  }
  return Object.freeze(out);
}

export const LOCK_COPY = Object.freeze({
  /** The lock window's two buttons (D-07). */
  seePlans: "See Plans",
  notNow: "Not Now",
  /**
   * The line a visitor gets under the window's words (D-11): the question, then the words of its text button. The last is
   * the heading over the sign-in card that button opens (D-23): signing in here is for using a plan, not saving a board.
   */
  visitor: Object.freeze({ question: "Already have a plan?", signIn: "Sign in", signInHeading: "Sign in to use your plan" }),
  /**
   * RAILS' View Full-Size on a phone, while its Print is padlocked (D-23): it stops before "tap Print", so a shaper is
   * never told to tap a padlocked button. In every other case the view says its own whole sentence.
   */
  lockedRailCaption: "Shown smaller than actual size.",
  /** "The {TIER} plan is {month} a month or {year} a year." for a paid tier; null for the free one. */
  priceLine,
  /** Each subject's title and its one sentence. */
  subjects: subjectsCopy(),
  /** What the screen says when the server refuses a file because the plan lapsed while the page was open. */
  refusals: refusalsCopy(),
  /**
   * The window a visitor gets at Print once charging starts (D-12, D-19): printing what FAIR includes is free, with an
   * account. Its two buttons both open the app's one sign-in card, each under its own heading.
   */
  print: Object.freeze({
    title: "Printing is free with an account",
    body: "It takes a minute, and your board stays as it is.",
    signIn: "Sign In",
    signUp: "Sign Up",
    signInHeading: "Sign in to print",
    signUpHeading: "Create a free account",
  }),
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

/** A locked control's spoken name: its own label, a comma, then the plan that has it: "Print, {TIER} plan". */
export function lockedName(label: string, feature: FeatureId): string {
  return `${label}, ${planLabel(feature)}`;
}

/** A locked control's hover note, for a mouse: its own label, a colon, then the plan that has it: "Print: {TIER} plan". */
export function lockedNote(label: string, feature: FeatureId): string {
  return `${label}: ${planLabel(feature)}`;
}

/**
 * The line a screen shows when the server refuses one of the four files it makes because the shaper's plan no longer
 * includes it. A padlocked button never asks the server, so this shows only when a plan lapsed while the page was open.
 */
export function lockRefusal(feature: LockRefusalFeature): string {
  return LOCK_COPY.refusals[feature];
}
