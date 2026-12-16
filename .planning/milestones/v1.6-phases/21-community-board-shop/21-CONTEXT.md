# Phase 21: Community Board Shop - Context

**Gathered:** 2026-12-10
**Status:** Ready for planning. The founder ruled on 2026-12-10 that planning waits until Fable is back, after 4 am on Friday 2026-12-11 (see D-23).

<domain>
## Phase Boundary

A Community Board Shop where shapers see each other's boards and rate them:

- A free shaper's boards are public. A premium (Pro) shaper's boards are private by default and can be made public.
- Signed-in shapers rate public boards from 1 to 5 stars.
- The top 20 show as small cards in a section under Start a Board on the home page.
- A **View all** page, with Back, lists the top 50 with a page turner for the next 50, and so on.
- Tapping a card opens a mostly visual preview, where the shaper can rate the board or open it as a copy of their own.
- Reports, a word filter and a take-down control for the founder keep the Shop's names clean.

The founder's words of 2026-12-09, recorded in memory as `shaper-community-board-shop`, are the source.

</domain>

<decisions>
## Implementation Decisions

### Who is public, and boards saved before
- **D-01:** Boards saved before the Shop opens stay private. Each gets a **Make public** switch, so a shaper opts in, and nothing is published without their knowing. — **Reversibility:** one-way — once a board has been shown publicly it cannot be un-shown, so the default for existing rows must be private from the first migration.
- **D-02:** After the Shop opens, every board a free shaper saves is public. **A free shaper cannot make a board private: privacy is the Pro perk.** The save box says so plainly, with one line pointing to Pro for private boards. A free shaper can still take a board out of the Shop by deleting it.
- **D-03:** A Pro shaper's boards are private by default, and each can be made public, or private again, at any time.
- **D-04:** A board in the Shop shows no maker by default. *(Amended 2026-12-12 by D-36: every signed-in shaper has a display name, so every board in the Shop shows its maker's chosen name.)* A shaper may choose a **display name** in settings to take credit; a Pro shaper's Phase 19 brand name is offered as theirs. An account name, email or user id is never shown or sent to the page.
- **D-05:** A Pro shaper who drops back to free keeps the boards they saved as private private. Only boards saved from then on follow the free rule (D-02). *(Planning note, 2026-12-11: the terms page as it stands says the opposite — "If a paid plan ends, your designs become public again" — and the research confirmed the UI-SPEC § L paragraphs replace it; the amended wording "your boards stay as they are" says exactly this rule.)*

### Stars: who rates, and what "top" means
- **D-06:** Only signed-in shapers can rate: one rating per account per board, changeable later. Signed-out visitors see the stars and are asked to sign in to rate.
- **D-07:** A shaper cannot rate their own board.
- **D-08:** **"Top" is a weighted average** (a Bayesian or IMDb-style score), pulled toward the Shop's overall average until a board has enough ratings, so one 5-star vote cannot beat forty 4.8s. The card shows the plain average and the count, for example `★ 4.8 (40)`. The researcher proposes the constants. *(The founder, 2026-12-14: anchored at a fixed 3.5 after a one-vote board outranked a two-vote one at the same stars — quick 261214-kh3. The pull is now toward a middling 3.5 board, as 21-RESEARCH.md § C first proposed, not toward the Shop's live average; one 5-star vote still cannot beat forty 4.8s, five 4s draw level with one 5 and win on their count.)*
- **D-09:** The order is rated boards by weighted score, then unrated boards, newest first.

### Tapping a board in the Shop
- **D-10:** Tapping a card opens a **preview** over the page. **Open as a copy** makes the board the shaper's own, and the original is never touched. The preview is modelled on the .brd Board file preview, but see D-14.
- **D-11:** Stars are given **in the preview only**. The small card only shows them.
- **D-12:** A copy quietly remembers which Shop board it came from: a small `Started from <name>` line on the copy, and the original keeps a count of its copies. The original's maker never learns who copied it. *(Planning note, 2026-12-11: the line's form on the rack card is D-24 — folded into the Last touched line; the hidden-name rule is D-27.)*
- **D-13:** A signed-out visitor can open a Shop board as a copy, kept in their browser like any signed-out board. Signing in is needed only to save it or to rate.
- **D-14 (the founder's direction, 2026-12-10):** **The preview is mostly visual:**
  - the outline from above, the rocker profile from the side, the bottom contour, and so on, as in the .brd import preview;
  - far fewer words than that preview, kept "simple, interesting and editorial";
  - its tone promotes sharing ideas and kindness to the community.

  No data tables or dense facts lines: the board's name, its dims, its litres and its stars are enough words. This is a design brief for `/gsd-ui-phase 21`.

### The small cards and bad names
- **D-15:** Each small card draws the board's **outline from above**, small, beside its name, Length, Width, Volume and stars. It is drawn from the saved board, with no photos.
- **D-16:** On an upright phone the home page shows the top 20 as **one row swiped sideways**. View all shows **3 cards a row**, 2 on the narrowest phones, scrolling down, 50 to a page. A computer shows up to 10 a row.
- **D-17:** Bad names are handled three ways: *(Planning note, 2026-12-11: the list is D-25, the founder's identity for Hide is D-26, the report's contents D-28.)*
  - a **Report** button in the preview, for signed-in shapers, whose reports reach support@ by email through the existing Resend path;
  - a **Hide** control only the founder can use, which takes a board out of the Shop at once and leaves it private for its owner;
  - a **blocked-word filter** checked when a board goes public: a blocked name asks the shaper to rename it before it is shown.
- **D-18:** Signed-out visitors see the Shop: the top 20 on the home page and the View all page.

### Claude's Discretion
These are the orchestrator's calls. The founder saw them listed and did not object; he can change them later.
- **D-19:** A new paragraph on the Privacy and Terms pages says that free boards are public and Pro boards private, what is shown (no account details), and how to take a board out (delete it, or upgrade). It is linked from the save box and shown before sign-up.
- **D-20:** Until paid tiers launch, "Pro" means the premium mark the founder sets by hand: Clerk public metadata `{"plan":"pro"}`, the one that unlocks the CAD files today.
- **D-21:** The ratings, the visibility column, the display name and the origin link are **additive** database changes. Production is migrated **before** the deploy (CLAUDE.md's rule), with the founder typing `db:migrate:prod`.
- **D-22:** The public read path returns only public, unhidden boards and only their design fields. It never returns an owner id, email or name, only the chosen display name.

### Rulings from planning research (2026-12-11)
The Fable researcher's open questions, put to the founder as one card on 2026-12-11; D-28 and D-29 are the orchestrator's calls from the same research, listed and not objected to.
- **D-24:** **Started from rides on the Last touched line.** A copy's rack caption reads `Last touched Oct 4, 2026 · Started from Fish` on one truncating line, so the swipe rack's pinned budgets (118 caption dots, 306 phone chrome) do not move and no board draws shorter on a phone; the preview header keeps `Started from {name}` as its own line. Measured: a separate line would have cost 20.8 dots. — **Reversibility:** reversible (a string and a class).
- **D-25:** **The blocked-word list is the LDNOOBW English list (CC-BY-4.0), pruned.** Entries that are also ordinary first names or mild words (`dick`, `butt`, `sexy`, the `hell` class) come off before it ships; matching is word-boundary after normalisation (case, accents, leet, repeats), never substring; the 82 real board and blank names the research checked are pinned in a test; the file is server-only and the founder's to edit. — **Reversibility:** reversible (a list).
- **D-26:** **The founder is a Clerk role mark.** Public metadata `{"plan":"pro","role":"founder"}` on his account, read on the server by a pure twin of `isPremiumClaims`; the founder sets it by hand on both Clerk instances (Development and Production) at go-live, a blocking checkpoint like the `plan: pro` mark was; the page receives one boolean (`canHide`) and the Hide action re-checks the claim. — **Reversibility:** reversible (a claim and one reader).
- **D-27:** **Hide also blanks the hidden name from copies.** Hiding a board for a bad name nulls `started_from_name` on every copy made from it, so the name is shown nowhere; the copies and their count stay. — **Reversibility:** one-way for the blanked names (they are not kept), by design.
- **D-28:** **A report never names the reporter** (orchestrator's call from the research). The email to support@ carries the board's id, name and display name, a link and the time — never the reporter's Clerk id or email (the sign-up note's own rule); the 5-an-hour per-account limit stands in for traceability. — **Reversibility:** reversible.
- **D-29:** **The save box links to `/privacy` plain** (orchestrator's call). The amended "Your designs" paragraph sits under the heading "2. What we collect", so a heading anchor would not land on it; no heading ids are added. — **Reversibility:** reversible.

**Added 2026-12-11 during execution, after sketch 024 (the founder, in the sketch conversation): a Pro shaper's logo in the Shop.**

- **D-30:** **A Pro shaper's logo shows on the preview of their public boards** (the founder: *"How about pro users get a small logo added to the preview when they opt to make public boards? Good marketing?"* — then *"Add it."*). The paper logo Phase 19 already holds on the account (`brand_logo`, the order form's) is drawn in the preview's head beside the `Shaped by` line, about 32 dots tall at its own aspect, on a public board whose owner is premium at read time and has a logo. The preview only: never on the shelf or /shop cards (142 dots, full), never in the rack. A free shaper's preview draws nothing — no empty slot, no mark.
- **D-31:** **The shaper can turn it off** (the founder: *"But the user needs the option to turn it off if they want."*). A `Show my logo in the Shop` switch in the COMMUNITY group of App Default Settings (21-05's group, under Display name), on by default, shown only to a Pro shaper who has a logo; stored as one nullable boolean column on `user_preferences` (`brand_in_shop`, null reads as on) by an additive migration (0017) that production receives BEFORE the deploy, in the same `npm run db:migrate:prod` as 0016 at 21-09 (CLAUDE.md's order; Drizzle names every column on insert, so the column must exist first).
- **D-32:** **Lapse follows Phase 19's D-03.** Premium is decided on the server at read time (`isPremium`'s pure twin on the owner's Clerk mark, as D-20/D-26 read it); a lapsed owner's logo stops showing in the Shop and nothing is cleared, so a renewed account's logo returns on its own.
- **D-33:** **The logo rides only on the opened preview's payload**, read on the server by the public board's OWNER id (not the session's — the first read of another account's brand column in the app, so it goes through `parseStoredLogo`'s allow-list, and only a real PNG data URL ever reaches a stranger), never on the shelf or /shop page reads (a logo may be 500 KB). The cards' payloads do not change.
- **D-34:** **A report covers the logo.** Report Board's email to support@ says when the board showed its maker's logo, so the founder can judge the picture as well as the name; Hide from the Shop (D-21) already takes the board, and its logo with it, off the Shop. No separate logo report.
- **D-35:** **Plan placement:** one plan, 21-10, in Wave 3 beside 21-08's proofs, depending on 21-01 (the preview and its server read), 21-03 (the report email) and 21-05 (the COMMUNITY group); 21-08's proofs then also depend on 21-10 (Wave 4) and 21-09 moves to Wave 5, so the stand-in, ownership and public-read proofs cover the logo read too.

**Added 2026-12-12 during execution, at Wave 2's checkpoints (the founder's answers to 21-04 and 21-05).**

- **D-36:** **Every signed-in shaper has a display name, chosen once at account setup.** The founder, 2026-12-12, in three steps: *"at first board save, prompt the user to create a display name for the public board shop. Otherwise we'll have too many anonymous."* → *"Display name should be account level and unique, prompting users when that display name already exists. Maybe we need to add create display name at account setup and offer anonymous as an option in settings."* → *"Let's not allow anonymous actually."* So: the first time an account loads the app signed in with no display name stored, one dialog asks — *Pick a display name* — a Display name box with 21-05's help line, a Pro shaper's brand name already filled in, and one button, **Save**, live once a name is typed. It cannot be dismissed: no close, Escape and a tap outside do nothing, so the app waits until a name is saved (signed-out visitors are never asked, and a signed-in shaper is asked exactly once). Every signed-in account with no name is asked — every shaper who signed up before the Shop, the founder included, once at their next visit; Pro shapers too. Settings keep the name changeable (21-05's box as built) but never empty: clearing it is refused with one sentence. **This amends D-04:** a board in the Shop always shows its maker's display name; "no maker by default" is gone (an account name, email or user id is still never shown or sent). The earlier readings of this ruling (a field in the save box at the first board save; a Stay Anonymous choice) are dropped. — **Plan placement:** its own plan, **21-11**, in Wave 4 beside 21-08, after 21-10 (which also changes the community hand-off, the provider and the settings field). — **Reversibility:** reversible (a dialog and one refusal).
- **D-37:** **The gear menu's second line reads `Units, theme, defaults, fit, name, brand`** (the founder, 2026-12-12: *'Change "makers" to defaults'*), replacing 21-05's `makers`; `tips` stays dropped as the executor had it.
- **D-38:** **Display names are unique across accounts.** Two accounts can never show the same name: compared with case folded and runs of spaces collapsed (`Salt Line`, `salt line` and `Salt  Line` are one name), enforced by a unique index on that key in migration **0018** (applied with 0016 and 0017 in the founder's one `npm run db:migrate:prod` at 21-09) and read by the save action as the refusal **"That name is taken — pick another."** — the action never pre-checks, it writes and reads the index's answer, so two shapers typing the same name at once can't both win. A shaper's own current name is never "taken" for them. — **Reversibility:** reversible (the index drops cleanly; the column stays).
- **D-39:** **Nothing new is stored for the choice.** A null `user_preferences.display_name` means not yet chosen, so the dialog shows; a name means chosen. Migration **0018** carries only D-38's unique index — no new column. (The founder's "offer anonymous as an option in settings" of the same morning was withdrawn an hour later: *"Let's not allow anonymous actually."*) — **Reversibility:** reversible.
- **D-40:** **"Shaper Assistant" is reserved for the founder's own accounts.** The founder, 2026-12-12: *"Save the name shaper assistant for Me (accounts only with domain ShaperAssistant.com)."* A display name whose key (case folded, spaces, hyphens, underscores and dots removed) contains `shaperassistant` is refused for every account except one whose primary, verified sign-in email is at exactly `shaperassistant.com` (never a look-alike domain, never a subdomain). The check runs on the server inside the display-name save, and only when the typed name hits the pattern, by one Clerk Backend read of the account's own user record — the email itself is never stored, logged or shown; the refusal says only **"That name is reserved."** The stand-in's `founder` state counts as such an account so the dialog's tests can cover both sides. Blocked words (D-17, D-25) stay a separate list; this is one reserved name, kept in code beside the key rule, not on the word list. — **Reversibility:** reversible.

### Process
- **D-23:** Planning, research and the UI design contract for this phase run on **Fable**, once its pause ends after 4 am on Friday 2026-12-11 (the founder, 2026-12-10). Nothing for Phase 21 is planned before then.

### Folded Todos
- **`2026-11-15-community-board-rack.md`** (a community Board Rack of boards other shapers have made public).
  - Its two ways of filling the rack are both taken, as D-01 to D-03: free boards public from now on, plus opt-in.
  - Its open questions are answered: maker name (D-04), copy link (D-12), and where the rack lives (D-15, D-16, D-18).
  - Its moderation (D-17) and its public read path (D-22) are taken too.
  - Its "the same sideways rack" shape is replaced by small cards (D-15).

  Move it to completed when this phase closes.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The ask
- `.planning/todos/pending/2026-11-15-community-board-rack.md`: the earlier idea folded in here; its privacy cautions still apply.
- `.planning/ROADMAP.md` § Phase 21: the goal.
- `CLAUDE.md` § Database: additive migrations go to production before the deploy; two Neon branches.

### Data and privacy
- `lib/db/schema.ts`: `models`, with `clerkUserId`, `name`, `snapshot`, `locked`, and `userPreferences`, which holds the Phase 19 brand fields.
- `lib/db/queries.ts`: `listModels` and the ownership checks. `lib/db/ownership.test.ts` covers the ownership rules.
- `app/privacy/page.tsx` and `app/terms/page.tsx`: the pages that gain D-19's paragraph.
- `lib/brand-server.ts`, `lib/brand-preference.ts` and `components/brand-provider.tsx`: the premium mark and the brand name (D-04, D-20).

### The home page and the cards
- `app/page.tsx`: the home page server component. Its Suspense pattern lets a slow read never block Start a Board.
- `components/setup/setup-screen.tsx`, `components/setup/preset-card.tsx` and `components/setup/card-thumbnail.tsx`: the Start a Board cards the small cards follow.
- `components/setup/board-file-copy.ts`: the existing "open as a copy", which makes a new id (D-10, D-12).
- The `sketch-findings-shaper` skill: the drafting grammar of the viewers, the Board Rack, and the phone's swipe patterns.

### The preview
- `lib/export/brd-preview.ts` and `components/setup/brd-fit-dialog.tsx`: the .brd import preview. D-14 asks for its drawings with far fewer words.
- `lib/geometry/side-profile.ts`: the rocker and the bottom at the rail, for the side view.

### Email for reports
- `app/api/webhooks/clerk/route.ts` and the Contact page's Resend call: the support@ email path for D-17's reports.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **Start a Board cards** (`preset-card.tsx`, `card-thumbnail.tsx`): the small Shop card is a smaller sibling, with the outline drawn from a board.
- **Open as a copy** (`board-file-copy.ts`): already makes a new board id from someone else's board.
- **The .brd preview** (`brd-preview.ts`, `brd-fit-dialog.tsx`): drawings of the board from above, from the side and in section, to reuse for D-14.
- **Swipe and hover racks** (`swipe-rack.tsx`, `hover-rack.tsx`): proven sideways swipe on a phone, usable for D-16's home row.
- **The premium mark** (`useBrand()`, `lib/brand-server.ts`): decides private-by-default.

### Established Patterns
- The home page reads in a nested async server component behind Suspense. A failure degrades to "no boards", never a broken page.
- `models.locked` is the model for a nullable, additive, per-board setting. Visibility follows it, with existing rows null, meaning private (D-01).
- Every user-visible number goes through `lib/geometry/units.ts` (Rule 2): the card's Length and Width as dims, and litres.
- The three screen switches (width, pointer, height) are never conflated.

### Integration Points
- The home page, under Start a Board: the top-20 section.
- A new `/shop` route, or similar, for View all with Back.
- The board's own menu on the rack (`rack-card-menu.tsx`): the Make public switch.
- The save box (`board-name-prompt.tsx`): the free-is-public line.
- Settings, the gear and ☰ menus: the display name.

</code_context>

<specifics>
## Specific Ideas

- The founder, 2026-12-10: *"the preview of the community boards should be mostly visual. Outline, rocker profile, bottom contour etc similar to the import preview, but with way less words. Keep it simple, interesting and editorial. We want to promote sharing ideas and kindness to the community."*
- The editorial feel of the marketing card (memory `shaper-marketing-card`) is a reference for that tone.
- Cards: the name, Length, Width, Volume and `★ 4.8 (40)`, and the outline drawn.

</specifics>

<deferred>
## Deferred Ideas

- Comments or written reviews on a board: not asked for; a rating is stars only.
- A "most copied" order or badge. D-12 keeps the count so it is possible later.
- The founder's Featured picks, which lead the Shop. Not chosen (D-09 orders by score and then newest), but cheap to add later.

### Reviewed Todos (not folded)
- `2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`: premium work, but about the CAD files; it belongs before M5's billing, not in the Shop.
- `2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`: .brd import work, unrelated.

</deferred>

---

*Phase: 21-community-board-shop*
*Context gathered: 2026-12-10*
