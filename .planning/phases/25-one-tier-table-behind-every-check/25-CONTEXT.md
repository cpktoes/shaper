# Phase 25: One Tier Table Behind Every Check - Context

**Gathered:** 2026-12-21
**Status:** Ready for planning

<domain>
## Phase Boundary

Groundwork behind a switch. Nothing a shaper sees on the live site changes. By the end of this phase:

1. **One tier table** says what Free, the low tier and the high tier each include, both features and limits (TIER-07). It
   holds the founder's tier contents from REQUIREMENTS.md: TIER-02..TIER-05, boards 3 / 25 / 100 with none / 5 / all
   private, and `.brd` export plus Open as a Board on the low tier (his ruling of 2026-12-21). Moving a feature or
   changing a count is a one-line change there.
2. **One reader** built on that table is the only thing every server check asks (SRV-02): saving, making a board
   private, branding, the Shop logo, the Pro files. A test fails if anything still reads the old `{"plan":"pro"}` mark.
3. **The app's own account record** (a new, additive database table) holds each account's tier. The accounts the
   founder marked Pro by hand are moved into it by a script he runs, and he reads their count back. Deleting an account
   deletes its record.
4. **A go-live switch** keeps every new lock and limit off on the live site until go-live. On his own machine the
   founder can see the app as Free, the low tier, the high tier, or as the live site is today.

Out of this phase: the tier names and the pricing page (27), the locks drawn in the page (27), building the Pro files on
the server (26), the board limits themselves (28), checkout and the Stripe webhook (29), the founders' reward (30), and
the free-accounts tool (to-do, 29–31). This phase builds the table and reader those phases read. It does not switch any
of them on.

</domain>

<decisions>
## Implementation Decisions

### The go-live switch
- **D-01:** **The switch is a Vercel environment setting**, set separately for Production, Preview and Development.
  Turning it on at go-live is one deliberate step plus a redeploy (about 2 minutes), at the same moment Stripe's live
  keys go in (Phase 32). Vercel's Instant Rollback undoes it. It costs no database read on any page. The founder sets
  it in Vercel himself. Agents never read, print or name an env file (CLAUDE.md § Database). **An unset value means
  off**, so the live site is safe by default. The variable's name is the planner's call. — **Reversibility:** reversible
  — one setting.
- **D-02:** **Preview links behave exactly like the live site**: the switch is off there. Previews read the real
  shapers' production database, so no tier may be tried on them. The founder tries tiers on his own machine instead
  (D-05..D-07).
- **D-03:** **On the founder's own machine the switch is on by default.** His Development setting turns it on, so the dev
  server behaves the way the live site will after go-live while Phases 27 and 28 build the locks and limits. He can turn
  it off, or use the picker's "As the live site is today" choice (D-06).
- **D-04:** **"Switch off" means exactly today's site.** Everything free today stays free for everyone, with no new lock
  and no new limit. An account whose record holds the high tier (the hand-marked accounts, D-08) gets exactly today's
  Pro bundle: logo and branding, private boards, the Pro files, the Shop logo. Every other account is today's free
  account: new boards public, no board count. Success criterion 1 is this decision. The browser and e2e suites that
  prove today's behaviour must stay green with the switch off.

### Trying the tiers at home
- **D-05:** **A tier picker in App Default Settings**, shown only by the dev server: a "See the app as" row in the gear
  menu on a computer and the ☰ menu on a phone. It is dead in a production build, and an `e2e/prod/` spec proves it can
  never appear on the live site, the way the brand, Shop and rack stand-ins are proven dead today
  (`lib/brand/brand-stand-in.ts`, `e2e/prod/brand-stand-in.spec.ts`).
- **D-06:** **Four choices: Free / Low tier / High tier / As the live site is today.** The fourth shows the switch-off
  behaviour (D-04) without touching the Vercel setting, so the founder can check that nothing leaked out from behind the
  switch. The tier labels use the stand-in names until Phase 27 names the tiers.
- **D-07:** **The picker works signed in and signed out**, including on his phone over Wi-Fi against the dev server.
  Signed in to his development account, the picked tier overrides that account's real tier, so the server checks
  (saving, making a board private, branding) follow the picked tier. Signed out, it shows what a visitor meets at each
  tier. It never writes to the account record: it is a view, not a grant.

### The hand-marked accounts
- **D-08:** **Hand-marked accounts are held on the high tier with no end date.** They keep exactly what they have today.
  What they get after go-live, as founders (REQUIREMENTS.md header: "hand-marked Pro accounts treated as founders"), is
  settled in Phase 30, not here. The record says where a grant came from (moved from a hand mark), so Phase 30 can tell
  these accounts apart.
- **D-09:** **The old `{"plan":"pro"}` mark is left in Clerk until go-live, and the app stops reading it.** A test proves
  that no code path reads it (success criterion 3). The leftover mark is the record of who was marked, so the move can
  be re-run if anything goes wrong. It is cleared at go-live (a Phase 32 step).
- **D-10:** **The founder's own account gets the high tier for good**, with no end date, in the record. His existing
  `{"role":"founder"}` mark (the one that can Unhide Shop boards, `lib/founder.ts`) is untouched and stays separate from
  tiers. At the Phase 32 smoke test he can still buy a plan with his own card.
- **D-11:** **Until go-live, a new Pro account is made by setting the Clerk mark and re-running the move script.** The
  script is re-runnable: running it twice changes nothing, and a mark set later is copied in on the next run. The mark
  alone still turns nothing on, so it is no back door. A proper way to grant and take back free accounts is the "Free
  accounts" to-do (Phases 29–31).

### The move into the record (order and proof)
- **D-12:** **The live order is migrate, move, read back, then deploy.** (1) The founder adds the new table to production
  by hand and reads its columns back. (2) He runs the move script and reads back the count of moved accounts. (3) Only
  then does the code that ignores the old mark ship. This way no hand-marked account loses Pro for even a minute. It is
  the CLAUDE.md "additive changes migrate production first" rule plus a backfill before the deploy. The founder runs
  every production step from a connection-details file he writes by hand (CLAUDE.md § Database), and agents never type
  those commands or name the file. The move script needs Clerk's production secret too; how he supplies it follows the
  same file rule. — **Reversibility:** one-way — the table is a production migration (additive, but every later phase
  reads its shape).
- **D-13:** **The move script prints counts only, never names, emails or account ids** (the house rule of
  `scripts/export-saved-boards.ts`). It has a `--check` mode that reads every moved account back against the Clerk marks
  and reports any mismatch as a count, modelled on `scripts/seed-blanks.ts --check`. The founder reads that count
  back, as success criterion 2 asks.

### Rulings from planning research (2026-12-21)
- **D-14:** **Phase 25 does not go live on its own; it ships with Phase 26.** The founder's answer to research open question 1. Phase 25 ends verified on the branch with no production step and no push. The D-12 order (migrate, move, read back, deploy) still applies, at the Phase 26 go-live: the migration, the move and its `--check` read-back run first, then the deploy. Plans in this phase write the founder's steps down (a checklist) but schedule none of them. — **Reversibility:** reversible — a scheduling choice.
- **D-15:** **Taking Pro back needs an explicit flag.** A normal run of the move script only adds. A separate `--remove-unmarked` run deletes only rows whose source is a hand mark and whose account no longer carries the Clerk mark, never the site owner's row and never a row a later phase wrote, and prints a count. Until it is run, `--check` reports such accounts as a count without failing. The founder's answer to research open question 2. — **Reversibility:** reversible — the mark can be set again and the script re-run.
- **D-16:** **On the low tier new boards start public**; a low-tier shaper makes up to 5 private by hand, and only the high tier is private by default. One word in the tier table. Phase 28 builds the behaviour. The founder's answer to research open question 3. — **Reversibility:** reversible — one word in the table.
- **D-17:** **A Preview deployment forces the switch off** even if the variable is set there (`VERCEL_ENV=preview`), as a second guard behind D-02. A planning default the founder was told of, not asked. — **Reversibility:** reversible — one line.

- **D-18:** **The picker gets a fifth choice, My own account, listed first.** It clears the picker's cookie, so the page and the server checks go back to the signed-in account's own record (or a signed-out visitor) under his Development switch setting, and it shows as picked whenever no other choice is. The other four choices and their order stay as D-06 has them. The founder's ruling after planning, 2026-12-21 (amends D-06's "four choices"). — **Reversibility:** reversible — one row.

### Claude's Discretion
- **How the reader learns the tier on each request.** Billing is Stripe directly (REQUIREMENTS.md), not Clerk Billing, so
  there is no Clerk plan claim. The research (`ARCHITECTURE.md` §2.2, `SUMMARY.md`'s rail table) suggests either a read
  of the new record or a small mark that the app alone writes into Clerk metadata, so the token carries it with no
  network call. Research picks one and measures the cost. **Constraint:** the account record in our database is the
  source of truth. Anything copied into the token is written only by the app, and is never something the founder sets
  by hand as a grant, so success criterion 2 holds. Other accounts' tiers (the Shop logo) come from the record, which
  removes today's per-preview Clerk call (`lib/shop-logo-server.ts`).
- The table's name and columns beyond what D-08..D-11 need. Leave room for Phase 29's billing fields and Phase 30's
  founder fields, but don't build them. The research sketch is `account_entitlements` (migration 0021) in
  `ARCHITECTURE.md` §2.4. Planning-time trim is expected.
- The switch variable's name, the picker's cookie or storage, and how the e2e suite sets tiers: extend the existing
  stand-in pattern, or replace the brand stand-in with the picker's mechanism.
- Whether `isPremiumClaims` survives as a one-phase shim while callers move, or is deleted in this phase. Either way it
  is gone by the end of the phase, and the success-criterion-3 test guards it.
- Feature ids and the shape of the tier table, kept as pure code under `lib/` with Vitest tests (Rule 1 style: no React,
  database or Clerk imports in the table or reader).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The milestone's rulings
- `.planning/REQUIREMENTS.md` — header rulings (prices, board counts, founders, `.brd` on the low tier), TIER-02..07,
  SRV-02, LIMIT-01..03 (Phase 28 reads the table's limits), FOUND-01 (hand-marked accounts are founders)
- `.planning/ROADMAP.md` § Phase 25 — goal and five success criteria

### Research (2026-12-20)
- `.planning/research/ARCHITECTURE.md` §0–§3, §7–§10 — the reader's shape, where it reads from, the gate inventory with
  file:line (every current caller), the sketch of the account record, the founder/backfill mechanism, the stand-in
  pattern, the anti-patterns. Written before the rail decision: its Clerk Billing `pla`/`fea` parts are superseded by
  Stripe directly.
- `.planning/research/SUMMARY.md` — the rail table (Stripe directly: tier in our own table plus an app-written Clerk mark
  for the token read), critical pitfall 4 (entitlement drift; the hand mark is a free back door until retired)
- `.planning/research/PITFALLS.md` — entitlement drift, data-hostage rules

### Prior phase
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-CONTEXT.md` — D-03 (Stripe keys only in Development;
  Preview reads production), D-10 (founders' free months are granted by the app's own record, Phase 25/30), the naming
  clash between "founder" (the site's founder role) and "founder" (every pre-go-live account)
- `.planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md` — how the founders' prices live in
  Stripe (Phase 29/30 fields the record must not block)

### Project rules
- `CLAUDE.md` § Database — additive migrations go to production first, founder-run with a hand-written connection file,
  read-back mandatory, agents never touch or name it
- `scripts/seed-blanks.ts`, `scripts/check-preference-columns.ts` — the re-runnable script with a `--check` read-back
- `scripts/export-saved-boards.ts` — counts only, never ids

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/premium.ts` (`isPremiumClaims`, `PREMIUM_PLAN = "pro"`): the reader being retired. Pure, no imports.
- `lib/founder.ts` (`isFounderClaims`, `role: "founder"`): stays untouched (D-10).
- Stand-ins: `lib/brand/brand-stand-in.ts` (+ `.test.ts`), `lib/shop-stand-in-server.ts`, `lib/rack-stand-in-server.ts`.
  These are the dev-only, literal-`process.env.NODE_ENV`, cookie-picked pattern the picker (D-05) follows, proven dead by
  `e2e/prod/brand-stand-in.spec.ts`.
- `components/settings-menu.tsx`, `components/app-settings-dialog.tsx`, `components/app-settings-provider.tsx`: App
  Default Settings, where the picker row goes.
- `lib/db/account-deletion.ts` + its schema-scan test: any new per-account table is forced into the deletion batch.

### Established Patterns
- Server callers of `isPremiumClaims` today: `app/design/actions.ts` (new board / copy public unless premium; private
  again only if premium), `app/actions/account.ts` (import), `lib/brand/brand-write.ts`, `lib/brand-server.ts`,
  `lib/community-server.ts` (the rack's Make-public tick), `lib/shop/shop-logo.ts` + `lib/shop-logo-server.ts` (owner's
  tier through a Clerk Backend call per preview).
- Client `premium` / `proFiles` readers come through `components/brand-provider.tsx` (and `community-provider.tsx`).
  Used by `board-rack.tsx`, `board-name-prompt.tsx`, `rack-card-menu.tsx`, `make-public-dialog.tsx`, `rack-caption.tsx`,
  `display-name-dialog.tsx`, `display-name-field.tsx`, `brand-in-shop-field.tsx`, `your-brand*.tsx`,
  `three-d-controls.tsx`, `three-d-screen.tsx`, `export-preview-dialog.tsx`, `view-full-sized-dialog.tsx`,
  `design-store.tsx`.
- No `users` table: everything per account is keyed by `clerk_user_id`. Neon HTTP driver: no transactions, only
  `db.batch`.
- The browser suite runs signed out under fake Clerk keys, so every server gate needs a stand-in to be tested in a
  browser.

### Integration Points
- `app/layout.tsx`'s `Promise.all` of handoffs, where a tier handoff would join.
- `app/api/webhooks/clerk/route.ts` (`user.deleted` → deletion batch).
- Last migration is `drizzle/0020_blank_curves.sql`, so the new table is 0021.

</code_context>

<specifics>
## Specific Ideas

- The picker's fourth choice exists so the founder can check, from his own machine, that nothing leaked out from behind
  the switch.
- Naming: in code, "founder" already means the site founder's own account (`role: "founder"`). In v1.8 "founder" also
  means every pre-go-live account. Keep the two apart in names (e.g. "founding shaper" or a `founding` field), as Phase
  24 warned.

</specifics>

<deferred>
## Deferred Ideas

- Clearing the old `{"plan":"pro"}` marks from Clerk: a go-live step (Phase 32), per D-09.
- What the hand-marked accounts get after go-live: Phase 30 (founders).
- A tool to grant and take back free accounts, and discount codes: the "Free accounts" to-do (Phases 29–31).

### Reviewed Todos (not folded)
- `2026-12-21-change-of-plan-bills-a-year-late-under-the-portal.md`: billing, Phase 29
- `2026-12-21-founders-portal-choices-after-day-60.md`: founders, Phase 30
- `2026-12-21-free-accounts-and-discount-codes.md`: Phases 29–31 (D-11 is the stopgap until then)
- `2026-12-21-repeat-the-california-test-checkout-on-or-after-2027-01-01.md`: Phase 24 follow-up, January
- `2026-12-21-safeguards-before-the-live-stripe-catalogue-run.md`: go-live, Phase 32
- `2026-12-21-switch-off-the-hand-made-live-stripe-product-at-go-live.md`: go-live, Phase 32

</deferred>

---

*Phase: 25-one-tier-table-behind-every-check*
*Context gathered: 2026-12-21*
