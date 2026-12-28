/**
 * Every word of YOUR BRAND in App Default Settings (Phase 19, D-03, D-04, D-10, D-11, D-16, D-23), copied character for
 * character from 19-UI-SPEC.md § Copywriting Contract: the premium section, the section a free, signed-out or lapsed shaper
 * sees, and the logo's status line. The contract is the source; change the words there first.
 *
 * Plan 19-06 draws the section, the fields, the tiles, the preview and its notes. Plan 19-07 uses the logo's buttons
 * (`logo.upload`, `logo.replace`, `logo.remove`), the removal's in-place confirmation (`remove`) and the seven status lines
 * (`status`).
 *
 * Plan 19-09 adds the Wall row's words (D-26: `wallLogo`, `wallRemove`, `wallStatus`, `remove.lineWallStays` and
 * `preview.notes.noLogoWallOnly`), the Wall row's hint line (D-28, `wallLogo.hint`) and the note under the five lines
 * (D-27, `fieldsNote`), from 19-UI-SPEC.md § "Added at 19-07's look (2026-12-08, plan 19-09)";
 * `your-brand-copy.test.ts` holds each to the contract character for character. The Wall row's four refusals are the
 * paper row's own lines (`status`), word for word.
 *
 * The code review (2026-12-08) adds the lines' save-failed line (`linesStatus`, UI-SPEC item 34).
 */
import type { BrandLayout, BrandLineKey } from "@/lib/brand-preference";

interface FieldCopy {
  readonly label: string;
  readonly placeholder: string;
}

interface LayoutCopy {
  readonly name: string;
  readonly spoken: string;
}

export const YOUR_BRAND_COPY = Object.freeze({
  section: Object.freeze({
    /** The `<section aria-label>` and its `<h3>`, in every state. */
    heading: "YOUR BRAND",
    /** Under the heading, for a premium shaper. */
    hint: "Printed on your order forms and hung on the walls of the 3D bay. A PNG with a see-through background looks best.",
  }),
  locked: Object.freeze({
    /** The one line a free, signed-out or lapsed shaper sees (the same for all three). */
    notPremium:
      "Put your own logo and contact details on the order form and on the 3D bay's walls. Branding is a premium feature.",
    /** A premium shaper whose brand could not be read. */
    unreadable: "Your brand couldn't be loaded. Reload the page to try again.",
    /**
     * The line once charging has started (Phase 27, D-06), for anyone whose plan lacks a logo: a visitor and every tier
     * below the one that has it. The plan's bare name is handed in from the tier table, never typed here, and the line
     * says "the … plan" around it (Phase 28, D-23). One line speaks for the order form, the 3D bay and the Shop, which
     * are two features in the table; `your-brand-copy.test.ts` fails if they ever part.
     */
    comesWith: (tierName: string) => `Your logo on order forms, in the 3D bay and in the Shop comes with the ${tierName} plan.`,
    /** The padlocked button under that line. It opens the lock window and nothing else. */
    addLogo: "Add Your Logo",
  }),
  logo: Object.freeze({
    label: "Logo",
    empty: "No logo",
    paper: "Paper",
    wall: "Wall",
    /** The Paper swatch's `alt` when no name is typed. */
    alt: "Your logo",
    upload: "Upload Logo…",
    replace: "Replace Logo…",
    remove: "Remove Logo…",
  }),
  remove: Object.freeze({
    question: "Remove your logo?",
    line: "Your order forms and the 3D bay go back to Shaper Assistant's own logo. Your lines are kept.",
    /** The paper question's line while a wall logo is stored (UI-SPEC item 26). */
    lineWallStays:
      "Your order forms go back to Shaper Assistant's own logo. Your wall logo stays in the 3D bay, and your lines are kept.",
    keep: "Keep Logo",
    confirm: "Remove Logo",
  }),
  /** The Wall row (D-26, UI-SPEC items 22–25 and 33). */
  wallLogo: Object.freeze({
    upload: "Upload Wall Logo…",
    replace: "Replace Wall Logo…",
    remove: "Remove Wall Logo…",
    /** The Wall swatch's `alt` while a wall logo is stored. */
    alt: "Your wall logo",
    /** The Wall row's hint line, its last item, in every wall-logo state (D-28). */
    hint: "A simple white logo on a see-through background looks best on the walls.",
  }),
  wallRemove: Object.freeze({
    question: "Remove your wall logo?",
    /** With a paper logo stored. */
    lineToPaper: "The 3D bay's walls go back to your paper logo. Your order forms don't change.",
    /** With no paper logo. */
    lineToOwn: "The 3D bay's walls go back to Shaper Assistant's own logo. Your order forms don't change.",
    keep: "Keep Wall Logo",
    confirm: "Remove Wall Logo",
  }),
  /** The Wall row's own status lines; its four refusals are `status`'s, word for word. */
  wallStatus: Object.freeze({
    reading: "Getting your wall logo ready…",
    small: "This logo is small, so it may look a little soft on the walls. A picture at least 1024 pixels across looks sharper.",
    saveFailed: "Your wall logo couldn't be saved. Check your connection and try again.",
  }),
  fields: Object.freeze({
    name: Object.freeze({ label: "Company or Shaper Name", placeholder: "Your company or your own name" }),
    phone: Object.freeze({ label: "Phone", placeholder: "Shop or mobile number" }),
    address1: Object.freeze({ label: "Address Line 1", placeholder: "Street address" }),
    address2: Object.freeze({ label: "Address Line 2", placeholder: "City, state and ZIP code" }),
    contact: Object.freeze({ label: "Email or Website", placeholder: "Email address or website" }),
  }) satisfies Record<BrandLineKey, FieldCopy>,
  /**
   * The five lines' own status line, under the fields and above the note below, in warning ink, shown only once a save of
   * the lines or the layout could not be kept (a refused save at once, or the retries run out; code review WR-02,
   * UI-SPEC item 34).
   */
  linesStatus: Object.freeze({
    saveFailed: "Your lines couldn't be saved. Check your connection and try again.",
  }),
  /** The muted note under the five fields, above Layout, for every premium shaper (D-27, UI-SPEC item 29). */
  fieldsNote:
    "All five lines are optional. Lines that fit the box print at full size; with Logo on Top, fewer lines leave more room for the logo.",
  layout: Object.freeze({
    label: "Layout",
    top: Object.freeze({ name: "Logo on Top", spoken: "Logo on Top: your logo above your lines" }),
    left: Object.freeze({ name: "Logo at Left", spoken: "Logo at Left: your logo beside your lines" }),
  }) satisfies { label: string } & Record<BrandLayout, LayoutCopy>,
  preview: Object.freeze({
    label: "On the Order Form",
    /** The preview SVG's `aria-label`. */
    spokenName: "Your logo box as it prints on the order form",
    notes: Object.freeze({
      smaller: "Your lines are drawn smaller so the longest fits the box. Shorten it, or try the other layout.",
      /** Followed by the characters themselves, space-separated, each once, in the order typed. */
      missingPrefix: "These characters can't be printed and are left off: ",
      noLogo: "Upload a logo to put your brand on the order form and in the 3D bay.",
      /** With no paper logo but a wall logo stored: the bay already carries the wall logo (UI-SPEC item 28). */
      noLogoWallOnly: "Upload a logo to put your brand on the order form.",
    }),
  }),
  status: Object.freeze({
    reading: "Getting your logo ready…",
    notAPicture: "That file isn't a PNG, JPG or SVG picture.",
    tooBig: "That picture is too big to use (over 20 MB). Pick a smaller file.",
    couldNotOpen: "That picture couldn't be opened. It may be damaged — try saving it again as a PNG.",
    tooMuchDetail: "That picture has too much detail to keep as a logo. Try a simpler version of it.",
    small: "This logo is small, so it may print a little soft. A picture at least 1024 pixels across prints sharper.",
    saveFailed: "Your logo couldn't be saved. Check your connection and try again.",
  }),
});
