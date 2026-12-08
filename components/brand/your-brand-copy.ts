/**
 * Every word of YOUR BRAND in App Default Settings (Phase 19, D-03, D-04, D-10, D-11, D-16, D-23), copied character for
 * character from 19-UI-SPEC.md § Copywriting Contract: the premium section, the section a free, signed-out or lapsed shaper
 * sees, and the logo's status line. The contract is the source; change the words there first.
 *
 * Plan 19-06 draws the section, the fields, the tiles, the preview and its notes. Plan 19-07 uses the logo's buttons
 * (`logo.upload`, `logo.replace`, `logo.remove`), the removal's in-place confirmation (`remove`) and the seven status lines
 * (`status`).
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
    keep: "Keep Logo",
    confirm: "Remove Logo",
  }),
  fields: Object.freeze({
    name: Object.freeze({ label: "Company or Shaper Name", placeholder: "Your company or your own name" }),
    phone: Object.freeze({ label: "Phone", placeholder: "Shop or mobile number" }),
    address1: Object.freeze({ label: "Address Line 1", placeholder: "Street address" }),
    address2: Object.freeze({ label: "Address Line 2", placeholder: "City, state and ZIP code" }),
    contact: Object.freeze({ label: "Email or Website", placeholder: "Email address or website" }),
  }) satisfies Record<BrandLineKey, FieldCopy>,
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
      cut: "A line too long for the box ends in “…”. Shorten it, or try the other layout.",
      /** Followed by the characters themselves, space-separated, each once, in the order typed. */
      missingPrefix: "These characters can't be printed and are left off: ",
      noLogo: "Upload a logo to put your brand on the order form and in the 3D bay.",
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
