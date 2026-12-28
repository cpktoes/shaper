/**
 * Every word the Community Board Shop shows a shaper (Phase 21), written once — verbatim from 21-UI-SPEC.md's
 * Copywriting Contract. Later plans of the phase import keys and never edit the strings.
 *
 * One change from the contract, on the founder's ruling D-28: the Report body drops "with your account", because the
 * report never names the reporter.
 *
 * The TOP VIEW caption is `THREE_D_COPY.previewTopView` (the .brd preview's own); the preview's title is `heading`,
 * drawn in caps by its class.
 */

export const SHOP_COPY = {
  heading: "Community Board Shop",
  kicker: "Boards shared by other shapers — open one to look closer, rate it, or make it your own.",
  /** The shelf's second kicker sentence, drawn only when VIEW ALL is (quick 261215-s5j, the founder's words of 2026-12-15);
   * `twenty` is SHOP_SHELF_SIZE, held to it by lib/shop/shop-source.test.ts. */
  shelfLine: "The twenty boards shapers rate highest. View All shows every board.",
  viewAll: "VIEW ALL",
  viewAllLabel: "View all boards in the Community Board Shop",
  empty: "Nothing on the racks yet — the first boards shapers share will stand here.",
  error: "The Shop couldn't be reached just now — try again in a moment.",
  notRated: "☆ Not rated",
  /** A card's rating line after five empty stars (sketch 024, round eight): the words alone, the stars drawn. */
  notRatedWords: "Not rated",
  page: {
    title: "Shaper Assistant — Community Board Shop",
    back: "Home",
    backLabel: "Back to the home page",
    line: "The fifty boards shapers rate highest, fifty to a page.",
    previous: "Previous",
    next: "Next",
    previousLabel: "Previous page",
    nextLabel: "Next page",
    pagesLabel: "Pages",
    pageOf: (n: number, m: number) => `Page ${n} of ${m}`,
  },
  preview: {
    shapedBy: (name: string) => `Shaped by ${name}`,
    startedFrom: (name: string) => `Started from ${name}`,
    sentence: "Shared by a shaper like you. Take what works, change what doesn't, and pass it on.",
    /** The side view under the bottom (sketch 024, rounds nine and sixteen; true height since the founder's ruling of
     * 2026-12-13; drawn in caps by its class). */
    rocker: "Rocker · true height",
    /** The 3D drawing (sketch 024, round sixteen; drawn in caps by its class). */
    wire: "3D · drag to spin · outline, rocker, rails, bottom and fins at once",
    bottom: (line: string) => `BOTTOM · ${line}`,
    loadFailed: "Couldn't load the rest of this board — try again.",
    report: "Report Board",
    hide: "Hide from the Shop",
    /** The founder's button on a hidden board's preview, in place of Hide from the Shop (quick 261213-363, the founder's
     * ruling of 2026-12-13). */
    unhide: "Unhide",
    close: "Close",
    openCopy: "Open as a Copy",
  },
  rating: {
    group: "Your rating",
    /** The rating box's call to action (sketch 024, round nine; drawn in caps by its class). */
    callToAction: "Rate this board",
    star: (n: number) => (n === 1 ? "1 star" : `${n} stars`),
    rate: "· Rate this board",
    yours: (n: number) => `· Your rating ${n}`,
    own: "· Your board",
    signIn: "Sign in to rate",
    signInTitle: "Sign in to rate boards",
    failed: "Couldn't save your rating — try again.",
    /** Takes back the reader's own rating, at the end of the line beside the pill (quick 261213-34o, the founder's ask of 2026-12-13). */
    remove: "Remove rating",
    /** A removal that could not reach the server, in the preview's status line (quick 261213-34o, the founder's ask of 2026-12-13). */
    removeFailed: "Couldn't remove your rating — try again.",
  },
  report: {
    title: "Report this board?",
    body: "Its name and number go to Shaper Assistant, and we'll have a look.",
    cancel: "Cancel",
    send: "Send Report",
    done: "Thanks — we'll have a look.",
    failed: "Couldn't send the report — try again.",
    tooMany: "You've sent a few reports already — try again in an hour.",
  },
  hide: {
    title: (name: string) => `Hide "${name}" from the Shop?`,
    body: "It leaves the Shop at once and stays private for its owner.",
    cancel: "Cancel",
    confirm: "Hide Board",
    failed: "Couldn't hide this board — try again.",
  },
  rack: {
    /** The ⋯ menu's row says where the board stands, then what the press does, in the founder's words of 2026-12-26 (quick
     * 261226-svh). Which of these five shows is `rackShopRowWords`' one rule. This one: a private board, made public at once. */
    makePublic: "Board is private - Make public",
    /** The ⋯ menu's row on a board the founder hid, on his own rack, where Make public would stand (quick 261213-363, the
     * founder's ruling of 2026-12-13). */
    unhide: "Unhide",
    /** A private board whose shaper has no private boards: the ellipsis says a box follows. */
    makePublicDots: "Board is private - Make public…",
    /** A public board made private at once; or, once charging has started, the same words with the padlock for a shaper whose
     * plan has no private boards (Phase 27, D-13), where the press opens the lock window and changes nothing. */
    makePrivate: "Board is public - Make private",
    /** Where the board stands, with nothing to press: words only. */
    isPublic: "Board is public",
    isPrivate: "Board is private",
    confirmTitle: (name: string) => `Make "${name}" public?`,
    confirmBody:
      "It joins the Community Board Shop, where any shaper can see it, rate it and open a copy. It can't be made private again — only deleted.",
    keepPrivate: "Keep Private",
    confirmAction: "Make Public",
    publicFailed: "Couldn't make this board public — try again.",
    toggleFailed: "Couldn't save — try again.",
    /** A copy's own line under Last touched on the rack card, in the preview's own words (quick 261214-kh4, the founder
     * 2026-12-14, reversing Phase 21's D-24 one-line rule, which cut the original's name off after a few letters). */
    captionStartedFrom: (name: string) => `Started from ${name}`,
  },
  /**
   * The Shop's mark (sketch 025, the founder's choice of 2026-12-13): a small muted globe for a board in the Shop, a
   * crossed-out eye for one the founder hid, and since Phase 27 (D-28) a crossed-out globe for a private one. Each note is
   * the mark's hover note on a computer and its name for a screen reader.
   */
  mark: {
    /** The rack card's globe, after the board's name (and after its padlock when it is locked too). */
    public: "In the Shop — anyone can see this board.",
    /** The rack card's crossed eye, on a board the founder hid from the Shop. */
    hidden: "Hidden from the Shop — only you see this.",
    /** The design pages' globe, beside Save in the top bar and after the name in the tab band: a reminder that saving
     * this board changes what the Shop shows. */
    pagePublic: "In the Shop — saving this board updates it there too.",
    /** The design pages' crossed eye, on a board the founder hid from the Shop. */
    pageHidden: "Hidden from the Shop — only you see this board.",
    /** The rack card's crossed-out globe on a private board (Phase 27, D-28). */
    private: "Private. Only you can see this board.",
    /** The design pages' crossed-out globe on a private board. */
    pagePrivate: "Private. Only you can see this board.",
    /** The word drawn inside a private board's tag, in capitals by its class (reads PRIVATE). Seen, never spoken: the
     * mark's note is its spoken name and already says it. */
    privateWord: "Private",
  },
  /**
   * The founder's Hidden boards section at the foot of /shop (quick 261213-363, the founder's ruling of 2026-12-13): drawn
   * for him alone, never for anyone else.
   */
  hidden: {
    /** The section's heading, drawn in capitals by its class (reads HIDDEN BOARDS). */
    heading: "Hidden boards",
    /** The one line under the heading. */
    lead: "Only you see these. Unhide puts a board back in the Shop, ratings and all — its copies' Started from lines stay blank.",
    /** The section when nothing is hidden. */
    empty: "No boards are hidden.",
    /** An Unhide that did not land: the preview's status line, and the rack's status pill. */
    unhideFailed: "Couldn't unhide this board — try again.",
  },
  blockedName: "Pick another name — this one can't be shown in the Shop.",
  saveBox: {
    lead: "Saved boards join the Community Board Shop. Private boards are a premium feature. ",
    link: "How the Shop works",
    /** The leads once charging has started (Phase 27, D-14, D-31, D-32), picked by `saveBoxLead` below. Each ends with a space,
     * like `lead`, because the link follows it. This one names the plan private boards come with, handed in from the tier
     * table. */
    leadComesWith: (tierName: string) => `Saved boards join the Community Board Shop. Private boards come with the ${tierName} plan. `,
    /** A shaper whose plan has some private boards (D-31): how many, and how many are used. While the count is on its way,
     * or if it never comes (`used` null), the sentence stops after the rack instead of guessing. */
    leadAllowance: (allowance: number, used: number | null) =>
      `Saved boards join the Community Board Shop. You can make ${allowance} private from your rack${
        used === null ? "" : `, and you've used ${used === 0 ? "none yet" : used}`
      }. `,
    /** A shaper whose new boards start private (D-32), with their own plan's name handed in from the tier table. */
    leadStartsPrivate: (tierName: string) =>
      `On the ${tierName} plan, all boards are saved private, but you can choose to make them public. `,
    /** A shaper whose plan has private boards with no count of their own, while new boards still start public. */
    leadFromRack: "Saved boards join the Community Board Shop. You can make one private from your rack. ",
    /** A shaper whose record could not be read, who may be paying: no word about a plan (D-16). */
    leadPlain: "Saved boards join the Community Board Shop. ",
  },
  settings: {
    group: "COMMUNITY",
    label: "Display name",
    help: "Shown with your public boards.",
    useBrandName: "Use my brand name",
    menuSubtitle: "Units, theme, defaults, fit, name, brand",
  },
  /**
   * The display name every signed-in shaper picks once (21-11, D-36, D-38, D-40; UI-SPEC § K, "Amended 2026-12-12"): the
   * dialog that asks for it, and the refusals it and App Default Settings share. `signOut` is the founder's ruling of
   * 2026-12-12: a quiet way out of the dialog for a shaper who signed in by mistake on a shared computer.
   */
  displayNameChoice: {
    dialogTitle: "Pick a display name",
    dialogLead:
      "Every shaper in the Community Board Shop has one. It's shown with your public boards, and you can change it any time in App Default Settings.",
    taken: "That name is taken — pick another.",
    empty: "Every shaper in the Shop has a display name — this can't be left empty.",
    reserved: "That name is reserved.",
    save: "Save",
    signOut: "Sign out",
  },
  /** A Pro shaper's logo on their public boards' preview, and its switch in App Default Settings (21-10, D-30, D-31). */
  logo: {
    settingsLabel: "Show my logo in the Shop",
    settingsHelp: "Your order form's logo, shown small on the preview of each of your public boards.",
    saveFailed: "Your logo setting couldn't be saved. Check your connection and try again.",
    alt: "The maker's logo",
  },
  openCopyMode: {
    title: "Open a copy of this board?",
    action: "Discard & Open",
    verb: "opening this copy",
  },
} as const;

/**
 * Which lead the save box draws before `How the Shop works` (Phase 27, D-14, D-16, D-31, D-32), or null for no line at all.
 *
 * Until charging starts (`live` false) it is today's line, or none for a shaper whose new boards start private, whatever
 * else is true. After that: a shaper whose record could not be read is told only that saved boards join the Shop, because
 * they may be paying; one whose new boards start private is told so, by their own plan's name; one whose plan lacks private
 * boards (`locked`) is told which plan has them; one whose plan has a number of them (`allowance`, else null) is told how
 * many and how many are `used` (null while the count is unknown); anyone else, that a board can be made private from the
 * rack. Plain values in, words out, so this file imports nothing.
 */
export function saveBoxLead({
  live,
  unreadable,
  startsPrivate,
  locked,
  privateTierName,
  ownTierName,
  allowance,
  used,
}: {
  live: boolean;
  unreadable: boolean;
  startsPrivate: boolean;
  locked: boolean;
  /** The lowest plan that has private boards. */
  privateTierName: string;
  ownTierName: string;
  allowance: number | null;
  used: number | null;
}): string | null {
  const words = SHOP_COPY.saveBox;
  if (!live) return startsPrivate ? null : words.lead;
  if (unreadable) return words.leadPlain;
  if (startsPrivate) return words.leadStartsPrivate(ownTierName);
  if (locked) return words.leadComesWith(privateTierName);
  return allowance === null ? words.leadFromRack : words.leadAllowance(allowance, used);
}
