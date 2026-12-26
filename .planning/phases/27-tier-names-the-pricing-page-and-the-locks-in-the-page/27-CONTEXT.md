# Phase 27: Tier Names, the Pricing Page and the Locks in the Page - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

The tiers get their real names, anyone can open a pricing page built from the one tier table, and every control a tier
lacks carries a lock that names the tier and leads to that page. It covers the locks that can only live in the page
(full-size printing, the order form's line, photo tracing, opening a `.brd` as a board), listed in one place and tested.

All of it sits behind the go-live switch: the live site (`interim`) and a Preview (off) look and behave exactly as today
until charging starts.

Not here: saved-board and private-board limits (Phase 28), checkout, managing a plan, trials and granted tiers (Phase
29), the founders' reward (Phase 30), the terms and the billing FAQ (Phase 31).

Below, "the low tier" is GOOD ($6) and "the high tier" is EPIC ($15).

</domain>

<decisions>
## Implementation Decisions

### The names
- **D-01: The tiers are FAIR, GOOD and EPIC, always in capitals.** The founder picked them from the mock-up (sketch 029, 2026-12-25): "I think Free (aka Fair), Good, and Epic are our best tier names." He then asked for capitals: "Fair good and Epic should be in all caps." The stored names are the capitals themselves, so they read the same in a sentence, on a button, on a receipt and to a search, and nothing depends on a text style. FAIR is the free tier, and its price reads "Free", so nobody has to guess that it costs nothing. GOOD is the $6 tier and EPIC the $15 one. — **Reversibility:** costly — the names go into the page's words, Stripe's product names and, later, emails.
- **D-02: The ids `free`, `low` and `high` do not change.** A display name is set once, beside the tier table, and everything that shows a name reads it from there: the pricing page, the lock window, the dev picker and Stripe's product names (`PRODUCTS` in `lib/billing/stripe-catalog.ts`; re-running the catalogue script is the founder's step). On its own a receipt line reading "GOOD" says nothing, so Stripe's product names read "Shaper Assistant Plan: GOOD" and "Shaper Assistant Plan: EPIC" (the founder's wording, 2026-12-25, with the names in capitals).

### The pricing page
- **D-03: Three cards, then a full table.** Free and the two paid tiers stand side by side with a price and a few highlights, stacked on a phone. Below them a table ticks every feature per tier. Both are built from the tier table, so moving a feature moves it on the page. Each card has a band of colour across its top with the tier's name in it, from the app's own palette and following the theme (sketch 029, Colour): sand for FAIR, the accent for GOOD, ink for EPIC. No new hues, and never Surfline's.
- **D-04: A Monthly / Yearly switch that opens on Monthly**, showing $6 and $15 a month, with the saving ("save a third") on the Yearly side. Yearly shows $48 and $120. A line says tax is added at checkout where it applies.
- **D-05: Shapers find the page from the locks and from the footer.** A Pricing link stands beside Terms and Privacy. The founder did not pick the menus or the home page, so neither gets a link of its own. The footer link shows only when the switch is on.

### The locks
- **D-06: A locked control stays in its place, readable, with a small padlock and nothing more.** It is not greyed out and it can be pressed. The founder chose the padlock alone over the tier's name on the button (sketch 029). The name is given by the window a press opens (D-07), by the note a mouse gets on hover, and by the control's spoken name, which is how "every locked control says which tier unlocks it" (BILL-07) is met. This replaces the greyed One Long Sheet card and the grey CAD buttons once the switch is on.
- **D-07: Pressing a locked control opens a small window, never the pricing page directly.** One sentence on what the control does, which tier has it and its price, with See Plans (to the pricing page) and Not Now. The open board is untouched either way.
- **D-08: Previews stay free; only the print or download is locked.** In Print Template a Free shaper can pick the Full Sized Template, the Paper Saver and the One Long Sheet and see each preview; its Print or Download PDF button carries the lock. RAILS' View Full Sized follows the same rule: the view is free, its print is the low tier's. A `.brd` file's preview stays free and its Open as a Board is locked (TIER-06).

### What Free prints
- **D-09: The whole order form is free, with its Bottom Contours pages and its Rail Band Instructions page.** The paid printing is the true-size sheets: the Full Sized Template, the Paper Saver and RAILS' full-size rail (low tier), and the One Long Sheet (high tier). This settles "the rail and bottom printouts" in TIER-04, which now means RAILS' full-size rail alone.
- **D-10 (replaced by D-26, 2026-12-26): The line at the foot of every order form page depends on the tier.** Today every page prints the web address there.
  - Free: "Designed with Shaper Assistant" beside the address.
  - Low tier: the small address alone, as today, and our logo stays in the logo box.
  - High tier with the shaper's own logo: "Made with www.ShaperAssistant.com", unchanged from Phase 19's D-22, so the address never reads as the shop's own.
  - High tier with no logo of its own: the same sheet as the low tier.

### Visitors who are not signed in
- **D-11: A visitor sees the same locks as Free**, Export .brd File included, and the lock window adds "Already have a plan? Sign in".
- **D-12: Printing needs a free account once charging starts.** Today a visitor prints the Overview Sheet and the order form without one. With the switch on, a visitor still opens the print window, sees every preview and sees the whole order form on SUMMARY. Pressing Print on something Free includes opens a small window, "Printing is free with an account", with Sign Up and Sign In. The Print Overview button in the `.brd` preview follows the same rule. — **Reversibility:** reversible — one rule behind the switch.

### Rulings from planning research (2026-12-25)
- **D-13: The Board Rack's menu shows "Make Private" with a padlock to a FAIR shaper.** The founder's answer. It appears on a public board only while the switch is on; pressing it opens the lock window for private boards, which come with GOOD. With the switch off or at `interim` the menu is unchanged. — **Reversibility:** reversible — one row.
- **D-14: The save box's "Private boards are a premium feature" line stays on the live site until charging starts.** The founder chose to leave it, though it is wrong for signed-in shapers during the free period. With the switch on it reads by tier: FAIR is told private boards come with GOOD, GOOD that a board can be made private from the rack, EPIC sees no line.
- **D-15: Every print and download button follows the visitor rule in D-12.** Download PDF and Save PDF on the One Long Sheet count as printing. A paid lock is checked first, then whether the visitor has an account.
- **D-16: A shaper whose plan could not be read never sees a padlock.** The screen treats every feature as open and prints without our line, because telling a paying shaper they have no plan is the worse mistake. The server still refuses to make a Pro file, with "try again".
- **D-17 (replaced by D-26, 2026-12-26): On two bottom sheets the free form's foot title is shortened.** "Bottom Contours · Layout Marks" and "Bottom Contours · Reading the Tables" print as "Layout Marks" and "Reading the Tables", because our line would run into the full title. Only the sheets that carry the "Designed with" line change.
- **D-18: The pricing page makes no promise the terms don't.** A price held until renewal, with 30 or 60 days' notice, waits for Phase 31's terms.
- **D-19: Sign Up and Sign In both open the app's one sign-in card.** Sign Up tries to open it on its create-account side.
- **D-20: EPIC's band on the pricing page is the warmer sand, `#d2b887`, in Slate.** The founder, 2026-12-25, from a side-by-side picture: "yes, use the warmer sand for EPIC in Slate." Dark letters on it, as on the near white it replaces. Slate only: Daylight and Chalk keep the dark ink band, and Phosphor keeps its green. It goes in as a theme colour in `app/globals.css`, never typed in a component.
- **D-21: Phosphor's three bands stand further apart.** The founder, 2026-12-25: "there needs to be a bigger difference in the shades. Maybe brighter on epic, and a barely brighter shade of the backgraound for free (something so you just kinda see the banner and it doesn't blend right into the background, like slate handles it)." FAIR's band is `#142414` (the canvas green), EPIC's is `#6dff6d` with the dark letters, GOOD's stays the accent. These shades are Claude's reading of his words, shown to him as option A. Theme colours in `app/globals.css`, on the pricing bands only.
- **D-22: Two live buttons get their proper colour in the dark themes.** The founder, 2026-12-25, after seeing Open as a Board grey in Slate and unreadable in Phosphor on the preview site: "yes please fix". Open as a Board (the .brd preview) and Open as a Copy (the Shop preview) draw in the accent in every theme. This is the one change of this phase that shows on the live site while the switch is at `interim`. ROCKER's Remove Blank was named to him as a third by mistake; it is already right and stays as it is.
- **D-23: Two wordings changed from the words page.** The founder, 2026-12-25: "yes, make both wording changes". The sign-in card opened from "Already have a plan? Sign in" is headed "Sign in to use your plan". On a phone, RAILS' View Full Sized drops "tap Print for the full-sized rail" while its Print is padlocked and reads "Shown smaller than actual size."
- **D-24: No Shop choice while a plan can't be read.** The founder, 2026-12-25: "yes, hide the Shop choice when the plan can't be read". A board's menu on the Board Rack then has no Shop row of any kind (no "Make public…", no tick), whichever state the switch is in, because the box behind it says a board can't be made private again and that is untrue for a paying shaper. The founder's own Unhide stays: it asks nothing of a plan.
- **D-25: On Your data, Import's button is the same color as Export's.** The founder, 2026-12-26, on his walk: "Under my data, the import and export buttons should be the same color."
  Choose a file… is filled with the accent, like Export my designs, in every state of the switch. Cancel and Keep my account stay outlined.
- **D-26: Every order form's foot reads "Made with www.ShaperAssistant.com".** The founder, 2026-12-26, on his walk: "Add Made with www.ShaperAssistant.com Line (like EPIC) to ALL order form footers (Fair, good, and epic), regardless if there is a logo or not." For everyone: a visitor, all three tiers, with or without a logo, in every state of the switch, so it shows on the live site too. Replaces D-10's three readings, and D-17's shortened titles with it, since the longer line they made room for is gone.
- **D-27: The pricing table's Order form row reads tick, tick, "Your Brand".** The founder, 2026-12-26: "Pricing table looks good. But the Order Form Line should have check marks for Fair and Good, and Your Brand for Epic." The cards follow, because both bullets would now be untrue: FAIR's drops "with our small line", and GOOD's "Order form without our line" goes. The clean order form stops being something a tier unlocks, so it leaves the tier table.
- **D-28: A private board is marked, plainly.** The founder, 2026-12-26: "I think it needs to have a more distinct Private Board mark" and "EPIC: boards shoudl be marked clearly that they are Private." Reverses sketch 025's "a private board shows nothing". Every private saved board, on any tier and in every state of the switch. Claude's reading, for his look: a small outlined tag, a crossed-out globe and the word PRIVATE, after the board's name on the Board Rack; the same crossed-out globe wherever the Shop's globe already goes on the design pages, with the word beside it where the row has room. Never a padlock, which means a locked board or a locked feature.
- **D-29: The Board Rack says how much of the private allowance is used.** The founder, 2026-12-26: "And for good how many of the private board allowance you've used." On the rack's heading line, "2 of 5 private boards used", only on a tier whose private boards are counted apart from its saved boards (GOOD). EPIC and FAIR say nothing, nor does the live site before charging starts. A count over the allowance is said as it is, since nothing is ever taken away. The allowance is enforced in Phase 28, not here.
- **D-30: The sign-in card links to the pricing page.** The founder, 2026-12-26, on his walk: "as a visitor, the sign in/up clerk card doesn't have a pricing link." One small line under the card, "See plans and pricing", wherever the card opens, once charging has started; with the switch off or at `interim` the card is as it is.
- **D-31: GOOD's save box says how many private boards the plan has and how many are used.** The founder, 2026-12-26: "you can make one private from your rack. - this should tell you how many you have and how many you've used." "Saved boards join the Community Board Shop. You can make 5 private from your rack, and you've used 2." While the number is being read, or if it can't be, the line stops after "from your rack." rather than guess.
- **D-32: EPIC's save box gets a line.** The founder, 2026-12-26: "lets add a line when saving boards that says On the epic plan, all boards are saved private, but you can choose to make them public (with the how the shop works link)". "On the EPIC plan, all boards are saved private, but you can choose to make them public." with How the Shop works after it. Replaces D-14's "EPIC sees no line", once charging has started; until then the box is unchanged.
- **D-33: The four wording questions.** The founder, 2026-12-26: "1 ok. 2 trace a photo. 3 full-size. 4 All ( I may chang the count later)."
  1. The Add Your Logo window's words stay.
  2. The Camera has one name, "Trace a Photo", on its button, its menu and everywhere a shaper reads or hears it. "Photo Guide" goes.
  3. "Full-Size" everywhere: the Full-Size Template, RAILS' View Full-Size, the full-size rail. "Full Sized" and "full-sized" go. Items 2 and 3 show on the live site as soon as they are pushed.
  4. EPIC's private boards read "All" in the pricing table. The founder may change the count itself later; it is one number in the tier table, and "All" follows it by rule.
- **D-34: The walk sheet's "Things to decide" stand as built.** The founder, 2026-12-26: "all good". One card for Sign Up and Sign In; no Shop choice while a plan can't be read (D-24); the two promises on the pricing page as worded; the Paper Saver's "on landscape pages"; the three cards stack where the app turns to its phone layout.

### Claude's Discretion
- The exact words of the lock window, the pricing page and the visitor's print window. Plain and short; the founder sees them on the mock-up or at the look. Use what the research recommends saying on the page: cancel any time, and boards are never deleted, hidden or made public.
- What the plan buttons do before Phase 29 builds checkout. The page is reachable only where the switch is on, which is the founder's own machine, so a button that says payment isn't open yet is enough.
- Marking the shaper's current tier on the pricing page, and the page's address.
- Every "premium feature" wording becomes the tier's name when the switch is on (`exportCadLocked`, `exportBrdLocked`, `LONG_SHEET_LOCKED_CAPTION`, the YOUR BRAND line, the private boards line). With the switch off or at `interim` those words stay as they are.
- The dev picker's "Low tier" and "High tier" labels take the real names.
- How the page-only locks are listed in one place and tested (SRV-03). It must also prove that opening a board that uses a locked feature never changes or strips a value.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### What this phase must deliver
- `.planning/ROADMAP.md` § Phase 27 — the goal and five success criteria
- `.planning/REQUIREMENTS.md` — TIER-01..06, SRV-03, BILL-01, BILL-07, and the header's decided prices and limits
- `.planning/research/FEATURES.md` §3, §5 and §7 — what goes where, tier names already taken by others, the promises worth writing on the pricing page. Where its table puts `.brd` on the high tier it is superseded: it is on the low tier.

### Decisions this phase stands on
- `.planning/phases/25-one-tier-table-behind-every-check/25-CONTEXT.md` — the switch, what "off" means (D-04), the dev picker (D-05..D-07, D-18)
- `.planning/phases/26-pro-files-built-on-the-server/26-CONTEXT.md` — the `interim` state (D-11), what happens when charging starts (D-12), one-tap files (D-01)
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-CONTEXT.md` — D-14: the products are renamed in this phase

### Design
- `.planning/sketches/029-pricing-page/` — the approved mock-up of the page, the lock window and the visitor's print window (README.md has the decision; the words are first drafts)
- `.claude/skills/sketch-findings-shaper/SKILL.md` — the app's visual direction
- `CLAUDE.md` § Layout — width picks the layout, pointer the control size, height the short-screen rules

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/entitlements/tier-table.ts` — `FEATURES`, `LIMITS`, `tierHas`. The pricing table and every lock's tier come from here.
- `components/entitlements-provider.tsx` — `useEntitlements().has(id)`, already on every page.
- `lib/billing/stripe-catalog.ts` — the prices and the two products' names. The pricing page's figures must agree with it.
- `components/tier-picker.tsx` — how the founder sees each tier on his own machine.
- `components/print-sheets/order-form-page-2.ts` `pageMarkItems` — draws the foot of every order form page and already takes a `credit` switch (D-10).

### Established Patterns
- Copy lives in `*-copy.ts` files held by tests. The Pro files' refusal lines come from `components/pro-files/pro-file-copy.ts`.
- `lib/geometry/` and `components/print-sheets/` page builders are pure: the tier's line is passed in, never read there.
- Free order forms are pinned by `phase19-free-sheet-golden.test.ts`; with the switch off they must not move.

### Integration Points
- Locks: the Camera on TEMPLATE (`components/outline/outline-editor.tsx`), Print Template (`components/template/export-preview-dialog.tsx`), View Full Sized (`components/rails/view-full-sized-dialog.tsx`), the three exports on 3D (`components/3d/three-d-screen.tsx`), Open as a Board (`components/setup/brd-fit-dialog.tsx`), YOUR BRAND (`components/brand/your-brand.tsx`), private boards (`components/setup/rack-card-menu.tsx`, `board-name-prompt.tsx`).
- The visitor's print rule (D-12): `components/template/export-preview-dialog.tsx`, `components/summary/order-form-pages.tsx`, `components/setup/brd-fit-dialog.tsx`.
- The Pricing link: `components/site-footer.tsx`.
- The switch's three states: `lib/entitlements/reader.ts`. `live` is true only when the switch is on.

</code_context>

<specifics>
## Specific Ideas

- The names are surf-report words, in bands of the app's own colours.
- Names already used by rivals and to be avoided: Backyarder, Up and Comer, Heavyweight, Lite, Design, anything with Quiver, Shaping Bay.

</specifics>

<deferred>
## Deferred Ideas

- Telling signed-in shapers before charging starts that printing and the Pro files will change — Phase 31 (LAUNCH-03). It should mention that visitors will need a free account to print (D-12).

- The Privacy and Terms pages say every paid plan starts boards private and shows the logo in the Shop. The tier table gives both to EPIC only, and the table is right. Reword both pages in Phase 31, before anyone is charged.

### Reviewed Todos (not folded)
Ten open to-dos matched on shared words only; none belongs to this phase. The billing ones stay with Phases 29, 30 and 32, and the `.brd`, testing and blank ones stay as quick tasks.

</deferred>

---

*Phase: 27-Tier Names, the Pricing Page and the Locks in the Page*
*Context gathered: 2026-12-25*
