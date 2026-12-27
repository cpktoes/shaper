---
phase: quick-261226-svh
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - components/setup/rack-config.ts
  - components/setup/rack-config.test.ts
  - lib/shop/shop-copy.ts
  - lib/shop/shop-source.test.ts
  - components/setup/rack-card-menu.tsx
  - components/setup/rack-caption.tsx
  - components/setup/board-rack.tsx
  - components/setup/rack-lock-source.test.ts
  - components/noted-mark.tsx
  - components/locks/phase27-words.test.ts
  - .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md
  - e2e/shop-make-public.spec.ts
  - e2e/shop-unhide.spec.ts
  - e2e/shop-mark-on-pages.spec.ts
  - e2e/locks-account.spec.ts
  - e2e/locks-never-strip.spec.ts
  - e2e/locks-phone.spec.ts
  - e2e/tier-picker.spec.ts
  - e2e/board-file.spec.ts
  - e2e/board-rack-phone.spec.ts
  - e2e/board-rack.spec.ts
  - .planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/pictures/
  - .planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/261226-svh-SUMMARY.md
autonomous: true
requirements:
  - SVH-01-row-says-state-then-press
  - SVH-02-words-only-where-nothing-can-be-pressed
  - SVH-03-good-row-carries-the-count
  - SVH-04-fits-a-360-phone
  - SVH-05-nothing-else-moves

estimate:
  tokens: 90000
  raw_tokens: 90000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "D-01: a shaper whose plan has private boards reads `Board is private - Make public` or `Board is public - Make private` in a board's three-dot menu. One press does what it does today, the menu closes, and the row is a plain menu row with no tick and no globe"
    - "D-01: a private board whose shaper has no private boards reads `Board is private - Make public…` and still opens the one-way box"
    - "D-01: a public board on the live site, or for a visitor, reads `Board is public`. Where the plan can't be read, the menu reads `Board is public` or `Board is private`. In both cases it is words only: not a button, never focused, read by a screen reader"
    - "D-01, D-03: once charging starts, FAIR's public board reads `Board is public - Make private` with the padlock, and a press opens the lock window and changes nothing"
    - "D-02: on GOOD the row carries `2 of 5 private boards used` as a small muted second line, on private and public boards alike: the very string the rack's heading shows. FAIR, EPIC, a visitor and the live site show none"
    - "A board the founder hid is unchanged: Unhide on his own rack, no row on anyone else's"
    - "At 360 wide every row's words stand on one line, the menu is about 256 dots wide and inside the screen, and every row that can be pressed is at least 44 dots tall for a finger"
  artifacts:
    - path: components/setup/rack-config.ts
      provides: "rackShopRowOf with the words-only answer, and rackShopRowWords: the one rule for the row's words (D-01's table)"
      contains: "rackShopRowWords"
    - path: lib/shop/shop-copy.ts
      provides: "the row's five strings, written once"
      contains: "Board is public - Make private"
    - path: components/setup/rack-card-menu.tsx
      provides: "the row as a plain Menu.Item, the words-only line as the label of the group that holds the lock row, and GOOD's count under the words"
      contains: "data-rack-shop-state"
    - path: components/setup/rack-config.test.ts
      provides: "every row of D-01's table, by board, plan and founder"
      contains: "rackShopRowWords"
  key_links:
    - from: components/setup/board-rack.tsx
      to: components/setup/rack-card-menu.tsx
      via: "privateCount, the heading's own string, handed down through rack-caption.tsx"
      pattern: "privateCount=\\{privateCount\\}"
    - from: components/setup/rack-card-menu.tsx
      to: components/setup/rack-config.ts
      via: "rackShopRowOf picks the row, rackShopRowWords its words"
      pattern: "rackShopRowWords\\("
    - from: components/locks/phase27-words.test.ts
      to: .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md
      via: "the founder's words page, held to the code row for row"
      pattern: "SHOP_COPY.rack.makePrivate"
---

<objective>
A saved board's three-dot menu on the Board Rack says where the board stands, then what pressing the row does.

The founder, 2026-12-26: "Maybe Board is private - Make public, and Board is public - Make private (if available, otherwise
just Board is public). Would be nice for good uses to have a n of m private count too."

Today the row is a tick that reads `Make public`, or `In the Shop` with a globe, and on the live site a public board has no
row at all. After this:

1. The row reads `Board is private - Make public` or `Board is public - Make private`, and is a plain action.
2. Where there is nothing to press, the menu still says `Board is public`.
3. A GOOD shaper reads `2 of 5 private boards used` under the row.

Purpose: a shaper can see whether a board is public, and change it, without working out what a tick means.
Output: the rule and its words in one tested place, the menu, the count, the browser proofs, pictures for the founder.

What a press does, who may do it, the one-way box and every server rule stay exactly as they are. Nothing enforces the 5
(Phase 28).
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/261226-svh-CONTEXT.md
@components/setup/rack-card-menu.tsx
@components/setup/rack-config.ts
@lib/shop/shop-copy.ts

**House rules for this run**
- Work in this checkout: no worktree, no branch change, no push. Commit once per task, staging files by name. Never touch
  `STATE.md` or `ROADMAP.md`, and never read or name an environment file.
- Another agent works in this checkout, in `.planning/quick/261226-skr-*` and the geometry files. Leave its files alone. If
  tsc or a test fails in a file this plan does not list, report it and do not fix it.
- One `next dev` per checkout: check none is running here before a browser run.
- Comments and commit messages in plain words, as the files around them read. No em dash in new shown words.

**The words, exactly (D-01; his spaced hyphen).** The keys in `SHOP_COPY.rack` keep their names where they exist, so a
spec that reads a key follows by itself.

| Key | Today | New |
|---|---|---|
| `makePublic` | Make public | Board is private - Make public |
| `makePublicDots` | Make public… | Board is private - Make public… |
| `makePrivate` | Make Private | Board is public - Make private |
| `isPublic` (new) | none | Board is public |
| `isPrivate` (new) | none | Board is private |
| `inShop` | In the Shop | removed: only the menu row used it |

`SHOP_COPY.mark.*`, `confirmTitle`, `confirmAction`, `keepPrivate` and the save box's lines are separate strings and stay.
The Privacy page's "unless you choose Make public on one" is still true, so `content/legal/` stays as it is.

**The width, measured at plan time** (Inter 14, both browser engines): the words are 198 dots wide, 210 with the ellipsis.
The menu stays at its 256-dot least width in every case but one: with the padlock it is 257. At 360 wide its left edge
stands about 70 dots in from the screen's. So `min-w-64` stays, nothing wraps and nothing is shortened. App Default
Settings' two-line row (`components/settings-menu.tsx`) is 43 dots tall, so on a finger's menu GOOD's row still stands in
the 44 every row has, and the menu is no taller.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: The row says where the board stands and what the press does (D-01, D-03)</name>
  <files>components/setup/rack-config.ts, components/setup/rack-config.test.ts, lib/shop/shop-copy.ts, lib/shop/shop-source.test.ts, components/setup/rack-card-menu.tsx, components/setup/rack-lock-source.test.ts, components/locks/phase27-words.test.ts, .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md, e2e/shop-make-public.spec.ts</files>
  <behavior>
    `rackShopRowOf` answers, in this order:
    - hidden: `unhide` for the founder, else null (unchanged, and the only null left)
    - plan can't be read: `words`
    - plan has private boards: `toggle` (today's `tick`, renamed because the row is an action now)
    - private: `one-way`
    - public: `locked-private` when `privateLocked`, else `words`

    `rackShopRowWords({ row, shop })`, for every row but null:
    - toggle: private gives makePublic, public gives makePrivate
    - one-way: makePublicDots
    - words: private gives isPrivate, public gives isPublic
    - locked-private: makePrivate
    - unhide: unhide
  </behavior>
  <action>
    RED first. In `rack-config.test.ts` rewrite the `rackShopRowOf` block: the twelve-row TABLE takes the new answers
    (public without private boards is `words`, not null) and each row gains its words in full, typed out as D-01 has them,
    so the test reads as the founder's table. The unreadable-plan case (Phase 27 D-24) now expects `words`, with
    `Board is public` or `Board is private`, for every premium, founder and privateLocked value. Keep the cases for a hidden
    board, for `privateLocked` false and for a plan with private boards. In `shop-source.test.ts` pin the five strings and
    that `rack` has no `inShop` key, beside its two checks of that kind. Run them and see them fail.

    GREEN. Change `shop-copy.ts` and `rack-config.ts`, updating both functions' comments: the menu now always says where a
    board that is not hidden stands, and offers no press where the plan has none or can't be read.

    In `rack-card-menu.tsx` work out the row's words once from `rackShopRowWords` and draw every case from that value:
    - `toggle`: a plain `Menu.Item` calling `onTogglePublic`, in ROW_CLASS and plain ink. The globe at the row's right end
      goes with the tick, and so does its import. Keep `data-rack-make-public` on it in both states.
    - `one-way` and `unhide`: as they are, with the words from the rule.
    - `locked-private`: as it is, padlock included. Its hover note and spoken name keep the house rule, the row's own words
      and then the plan's name, so `lockedNote` and `lockedName` take the row's words. A screen reader must hear the words a
      shaper sees.
    - `words`: not a `Menu.Item`, because Base UI lets the arrow keys stop on a disabled item too. Draw a `Menu.Group` whose
      `Menu.GroupLabel` is the words and whose content is the lock row, so a screen reader hears "Board is public" as it
      reaches Lock board, and a finger swiping through hears it as plain text. Build the lock row once and draw it inside
      the group or on its own, never written twice. The label carries `data-rack-shop-state`, the rows' own side padding,
      type size and `select-none`, the muted ink, the arrow cursor and no highlight. It is not a touch target, so it does
      not take the 44-dot height: a phone keeps the room.
    - Every Shop row's words are `whitespace-nowrap`. The popup keeps `min-w-64`.
    Focus, closing on a press and what is announced stay as they are. Rewrite the file's header comment and the prop
    comments that speak of a tick, a globe or no row at all.

    `rack-lock-source.test.ts`: follow the row's words into the `lockedName` check; retitle the D-24 block, since an
    unreadable plan now offers nothing to press; add that the menu has exactly one `Menu.CheckboxItem` (the lock row) and
    that `data-rack-shop-state` sits on a `Menu.GroupLabel`.

    `phase27-words.test.ts`: the padlocked row's words follow the key by themselves; change the name its two window rows go
    by from `Make Private` to `Make private`. Add one bullet to the page's "Changed from the first draft" in the founder's
    plain style: a board's menu now says where the board stands, then what the press does, in his words of 2026-12-26, and
    this one does not wait for charging. Then let the test write the tables
    (`WRITE_PHASE27_WORDS=1 npx --no-install vitest run components/locks/phase27-words.test.ts`) and check the page's diff
    holds only those rows and that bullet.

    `e2e/shop-make-public.spec.ts`: mp1 and mp2 follow the keys. In mp1, after the board goes public, the menu holds no
    `data-rack-make-public`; `data-rack-shop-state` reads `isPublic`; the group of that name holds the lock row; pressing
    the words leaves the menu open; and on the computer the down arrow, pressed once per row and twice more, never puts the
    focus on the words. mp3 becomes the row that goes both ways: a `menuitem`, `makePublic` then `makePrivate`, with no
    picture in it, and Lock board the only `menuitemcheckbox`. mp4 and mp5: a hidden board's menu has no
    `data-rack-shop-state` either. In mp8 change only the two row lookups. Put the titles and header comment right.
  </action>
  <verify>
    <automated>npx --no-install vitest run components/setup components/locks lib/shop --maxWorkers=2 --testTimeout=30000 && npx --no-install tsc --noEmit && IS_WEBPACK_TEST=1 PW_PORT=3168 PW_PROD_PORT=3198 npx --no-install vercel env run -- npx --no-install playwright test e2e/shop-make-public.spec.ts --project=desktop --workers=1 --timeout=90000</automated>
  </verify>
  <done>D-01's table is a passing unit test in his words, and on a computer a private board goes public and back through the new row, a one-way board ends on the words `Board is public`, and the arrow keys never stop there. Committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: GOOD's row carries the private count (D-02)</name>
  <files>components/setup/board-rack.tsx, components/setup/rack-caption.tsx, components/setup/rack-card-menu.tsx, components/setup/rack-lock-source.test.ts, components/noted-mark.tsx, components/locks/phase27-words.test.ts, .planning/phases/27-tier-names-the-pricing-page-and-the-locks-in-the-page/27-WORDS.md, e2e/shop-make-public.spec.ts</files>
  <behavior>
    - GOOD, three private boards: the row's second line reads `3 of 5 private boards used`. After one goes public, the public
      board's row reads `2 of 5 private boards used`, and the rack's heading reads the same both times
    - FAIR, EPIC, a visitor, the live site and interim: no second line
  </behavior>
  <action>
    Write the browser checks first, in `e2e/shop-make-public.spec.ts`. mp8: each time the menu opens, the row's second line
    (`data-rack-menu-private-count`) has the heading's own text, on the private board and on the public one, and on the
    rack of sixteen. mp9: for each of the five, open the first board's menu and find no second line.

    `board-rack.tsx` already works the count out once for the heading (`privateCount`, from `rackPrivateCountText`). Hand
    that same value to `RackCaption` as `privateCount`, and from there to `RackCardMenu`, in both as an optional string or
    null that defaults to null. Nothing is counted or worded a second time, so the words, the number and the rule for when
    it shows are the heading's by construction (D-02).

    In the menu only the `toggle` row draws it: a plan with a count is a plan with private boards, so no other row can have
    one. With a count, draw the row as App Default Settings' row is drawn in `components/settings-menu.tsx`: a `flex-1
    leading-tight` block, the words at the row's size, the count beneath at 11px in the muted ink on one line, hooked
    `data-rack-menu-private-count`. Never reuse the heading's hook, which specs expect once on the page. With no count the
    row is drawn exactly as Task 1 left it, so it stays as tall as its neighbours for a mouse. A screen reader reads both
    lines as the row's name.

    `rack-lock-source.test.ts`: `privateCount={privateCount}` in the rack and in the caption, and `rackPrivateCountText(`
    called once in the rack.

    `phase27-words.test.ts`: add one row for the count's second place, under the menu row that makes a board public or
    private, seen by GOOD, from the same `counted` value. Write the tables again.

    Put right the comments these files carry about the old row: `board-rack.tsx`'s header, count and `handleTogglePublic`
    comments, `rack-caption.tsx`'s header ("the menu's own In the Shop globe") and prop comments, and `noted-mark.tsx`'s
    last bullet, since the menu now says `Board is public` in words. Change no other code in those files.
  </action>
  <verify>
    <automated>npx --no-install vitest run components/setup components/locks components/noted-mark.test.ts components/entitlements-provider-source.test.ts lib/shop lib/entitlements --maxWorkers=2 --testTimeout=30000 && npx --no-install tsc --noEmit && IS_WEBPACK_TEST=1 PW_PORT=3168 PW_PROD_PORT=3198 npx --no-install vercel env run -- npx --no-install playwright test e2e/shop-make-public.spec.ts --project=desktop --workers=1 --timeout=90000 -g "mp3|mp8|mp9"</automated>
  </verify>
  <done>On GOOD the menu's second line and the rack's heading always read the same count, on private and public boards. Nobody else sees a second line. Committed.</done>
</task>

<task type="auto">
  <name>Task 3: The other browser tests follow, the phones are proven, and the founder gets his pictures</name>
  <files>e2e/shop-make-public.spec.ts, e2e/shop-unhide.spec.ts, e2e/shop-mark-on-pages.spec.ts, e2e/locks-account.spec.ts, e2e/locks-never-strip.spec.ts, e2e/locks-phone.spec.ts, e2e/tier-picker.spec.ts, e2e/board-file.spec.ts, e2e/board-rack-phone.spec.ts, e2e/board-rack.spec.ts, .planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/pictures/, .planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/261226-svh-SUMMARY.md</files>
  <action>
    The one-way and padlocked rows are found by their keys and hooks, so most specs follow with nothing but a comment or a
    title to put right. The row that goes both ways changed its role and its public words. Swap `menuitemcheckbox` for
    `menuitem`, the old public key for `makePrivate`, and each ticked or unticked check for the row of that name being
    there (keep the long SERVER wait where one stands), in:
    - `locks-account.spec.ts` a5
    - `tier-picker.spec.ts` tp7
    - `locks-never-strip.spec.ts` n2
    - `shop-unhide.spec.ts` u1, where Unhide still stands between Save board as file… and Lock board
    - `shop-mark-on-pages.spec.ts` pm5, pm17, pm18 and pm20
    `locks-account.spec.ts` a6 also reads `Board is public` in `data-rack-shop-state`, and a4 finds no such line beside the
    padlocked row. `shop-unhide.spec.ts` n3 and n4 find none on a hidden board. `board-file`, `board-rack-phone` and
    `board-rack` need their comments and titles only; their lists of rows keep passing by key. Leave
    `lib/shop/public-board-needs-name.test.ts` alone: it reads the rack's handlers, which have not changed.

    `locks-phone.spec.ts` runs both phones at 360, 430 and held sideways. In ph7 add that the padlocked row's words are not
    cut and stand on one line, and that the open menu is no wider than 260 dots and inside the screen left to right. Add
    ph7b, on GOOD (`asShaper` with `lockTierOf("private-boards")`): the private board's row with its count, then the public
    board's, each reachable, at least THUMB tall, one line of words and one of count, in a menu held to the same width.
    If held sideways a row can't be reached, measure the old menu at the same size before changing anything, and report it.

    Pictures: in `shop-make-public.spec.ts` add mp10, skipped unless `LOOK_SHOTS` is set and skipped on android, hiding the
    dev badge as `shop-mark-on-pages.spec.ts` pm16 does. One picture of the whole window with the menu open for each:
    1. the live site, private: `Board is private - Make public…`
    2. the live site, public: `Board is public`
    3. GOOD, private, with the count
    4. GOOD, public, with the count
    5. FAIR once charging starts, public, with the padlock
    6. EPIC, private: no count
    Save them to this task's `pictures/` folder, on desktop and iphone, and open every one: one line of words, a quiet second
    line, the words-only line plainly not a button, and nothing off the screen. A plan that can't be read has no stand-in, so
    it has no picture; it is drawn as number 2 and held by the unit tests. Say so in the SUMMARY.

    Then the gate below, all of it on the finished tree. A browser failure is run again alone before it is believed: this
    Mac is shared, and long runs time out under load. If `vercel env run` is not available, run Playwright without it, since
    its config sets everything the suite needs, and say so.

    Write the SUMMARY in plain English for the founder: the words for each kind of shaper, GOOD's count, what did not change,
    the width found on the phones, the pictures, and the gate's results. Note for him that the padlocked row's hover note now
    reads `Board is public - Make private: GOOD`, by the rule every padlocked button follows. Commit the specs, the pictures
    and the SUMMARY.
  </action>
  <verify>
    <automated>npx --no-install tsc --noEmit && npx --no-install eslint components/setup components/locks components/noted-mark.tsx lib/shop e2e/shop-make-public.spec.ts e2e/shop-unhide.spec.ts e2e/shop-mark-on-pages.spec.ts e2e/locks-account.spec.ts e2e/locks-never-strip.spec.ts e2e/locks-phone.spec.ts e2e/tier-picker.spec.ts e2e/board-file.spec.ts e2e/board-rack-phone.spec.ts e2e/board-rack.spec.ts && npx --no-install vitest run components/setup components/locks components/noted-mark.test.ts components/entitlements-provider-source.test.ts lib/shop lib/entitlements lib/legal lib/units-isolation.test.ts --maxWorkers=2 --testTimeout=30000</automated>
    <automated>IS_WEBPACK_TEST=1 PW_PORT=3168 PW_PROD_PORT=3198 npx --no-install vercel env run -- npx --no-install playwright test e2e/shop-make-public.spec.ts e2e/shop-unhide.spec.ts e2e/shop-mark-on-pages.spec.ts --project=desktop --project=iphone --project=android --workers=1 --timeout=90000</automated>
    <automated>IS_WEBPACK_TEST=1 PW_PORT=3168 PW_PROD_PORT=3198 npx --no-install vercel env run -- npx --no-install playwright test e2e/locks-account.spec.ts e2e/locks-never-strip.spec.ts e2e/locks-phone.spec.ts e2e/tier-picker.spec.ts e2e/board-file.spec.ts e2e/board-rack-phone.spec.ts e2e/board-rack.spec.ts --project=desktop --project=iphone --project=android --workers=1 --timeout=90000 -g "a4\.|a5\.|a6\.|n2\.|ph7|tp7\.|f1\.|19p\.|m17\."</automated>
    <human-check>The founder looks at the twelve pictures: the open menu for each case, on a computer and an iPhone.</human-check>
  </verify>
  <done>Every spec that opens the menu's Shop row passes on the computer and both phones. ph7 and ph7b prove the fit at 360, 430 and sideways. Twelve pictures and the SUMMARY are committed. Nothing is pushed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser menu to `setModelPublic` | A press asks the server to change a board's visibility. The server decides again, and is not changed here |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-svh-01 | Elevation of Privilege | rack-card-menu.tsx, the new words on a plan without private boards | medium | mitigate | The words-only line has no handler. The padlocked row still calls only `onLockedPrivate`, held by `rack-lock-source.test.ts` and a4 (no request is sent). `setModelPublic`'s own refusal is untouched and tested |
| T-svh-02 | Information Disclosure | rackShopRowOf, a private board's state read wrongly | medium | mitigate | One pure rule for row and words, tested over every board, plan and founder combination. A hidden board never reads as public |
| T-svh-03 | Information Disclosure | the private count | low | accept | It is the shaper's own number, already on the rack's heading, from the same value |
</threat_model>

<verification>
- D-01: `rack-config.test.ts` holds the whole table in his words; mp1, mp3, a4, a5, a6 and ph7 show it in a browser.
- D-02: mp8, mp9 and ph7b, and the source check that the count is worked out once.
- D-03: a4 and ph7, the padlocked row and its window.
- Unchanged: the one-way box (mp1, mp2), a hidden board (u1, n3, n4, mp4, mp5), the lock row and Delete (m17, 19p, f1), and the
  marks on the design pages (`shop-mark-on-pages`).
- The full suite and the production-build specs are not part of this task; they belong to the go-live gate.
</verification>

<success_criteria>
- Every row of D-01's table reads exactly as he wrote it, and a press does what it did before.
- GOOD's row and the rack's heading always say the same count, and nobody else sees one.
- Nothing wraps, is cut or leaves the screen at 360 wide.
- tsc, eslint, the unit tests and the listed browser tests pass, and the pictures are ready for the founder.
</success_criteria>

<output>
Create `.planning/quick/261226-svh-the-rack-menu-says-where-a-board-stands-/261226-svh-SUMMARY.md` when done.
</output>
