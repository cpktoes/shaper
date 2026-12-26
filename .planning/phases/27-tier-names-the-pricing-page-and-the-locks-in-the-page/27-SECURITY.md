---
phase: 27
slug: tier-names-the-pricing-page-and-the-locks-in-the-page
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-25
# The first audit covers plans 27-01 to 27-11. Plan 27-12 and the code review's fixes were built after it and checked by the
# orchestrator, not the auditor: see "Built after this audit". Plans 27-13 to 27-16 have their own: see "Follow-up audit".
---

# Phase 27 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited by gsd-security-auditor (Fable) at source `1f11f42e` against the phase start `4d83a140`. While the audit ran
> the branch's tip moved to `91d17dd5`, a planning-only commit (plan 27-12, D-23, the roadmap); no source file differs
> between the two, so every line cited here holds at both. The register was written at plan time, in the eleven plans'
> own threat models; nothing was added to it here. Paths are relative to the repo root. Audited at ASVS level 1 with
> the block set at high.
>
> In plain words: the app can now draw a padlock on whatever a plan lacks, and it has a pricing page, and all of it
> stays asleep until charging starts. A padlock on the screen is only a sign on the door. For the eight things worth
> protecting (the four Pro files, private boards, a shaper's own logo and its place in the Shop) the server still says
> no on its own, and this phase did not change a line of that. Three things are made entirely in the shaper's own
> browser (true-size printing, photo tracing, opening a .brd as a board; a fourth, the order form without our line, was
> retired by plan 27-13), so the
> padlock is the only lock they have. That was accepted, and they are listed by name so the gap cannot quietly grow.
> Every safeguard the eleven plans promised is in the code. Nothing here blocks the phase.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Server → the page | The one thing a page knows about a shaper's plan is what the server hands it when the page is drawn | tier, whether charging has started, whether the record could be read, whether the shaper is signed in (new), the list of features, the two board counts |
| The page → server | A padlock only puts a small window in front of a button. Every file and every save is decided again by the server | nothing new: the same four fields for a Pro file, the same Server Actions |
| The save box → `/api/private-boards` (plan 27-15) | The signed-in shaper's own count of private boards, for one line of words | nothing in; one number or `null` out |
| Anyone → `/pricing` | An open address, asked for in any state of the switch | none typed in; a signed-in shaper sees "Your plan" on their own card |
| The page → the printer | The order form, the Full Sized Template, the Paper Saver and RAILS' full-size rail are made in the browser | nothing reaches a server, so nothing can be refused there |
| The browser's memory | A traced photo and an opened .brd file never leave the browser | nothing |
| Lock code → the board | A lock must only ever open a window, never touch what the shaper made | nothing: the lock parts import no board store, photo store or Server Action |
| Lock window → the sign-in card | Clerk's own card, opened inside the two small windows | Clerk's own; the app passes it no forwarding address |
| Dev cookies → server | The "See the app as" picker and the test stand-in are cookies any browser can send, to the live site too | honoured only outside a production build |
| Server files → browser files | The Stripe price list holds the founders' half prices | none may reach a file a browser loads |
| Repository → Stripe | The catalogue script writes the two product names to Stripe | only when the founder types it |
| Branch → the live site | Nothing in this phase was pushed, merged to main or deployed | one approved change will show before charging starts (D-22) |

---

## Threat Register

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|------------|--------|
| T-27-01 | 01 | Elevation of privilege | high | mitigate | `lib/entitlements-server.ts:116-135` (signed in is the session's own account id; the test stand-in counts only outside a production build, `lib/brand/brand-stand-in.ts:28-30`), handed to the page at `:203-209`; tests `lib/entitlements-server.test.ts:621-697` (`:650` every cookie and the old Pro mark sign nobody in; `:686` a production build), `:308-322` (the source reads no header, body or cookie for it). What the page does with it is draw: `lib/entitlements/lock.ts:60-62`, `components/locks/plan-lock-dialog.tsx:62`, `components/locks/print-account-dialog.tsx:40`, `components/setup/board-rack.tsx:152-153`. The server never takes it back from the page: `lib/pro-files/serve.ts:173-181` | closed |
| T-27-02 | 01 | Elevation of privilege | medium | accept | AR-27-01. As built: `components/setup/brd-fit-dialog.tsx:116`, `:353-381`; listed at `lib/entitlements/enforcement.ts:43`; scan `lib/entitlements/enforcement.test.ts:271-296` | closed |
| T-27-03 | 01 | Information disclosure | medium | mitigate | `app/pricing/page.tsx:38-39` (not found unless charging has started, decided by the server on every visit), `:32-35` (the not-found page's own title, which is stronger than the empty title the plan asked for); `lib/auth/open-access.test.ts:118-133`; browser `e2e/locks-tracer.spec.ts:223`, `:238`; production build `e2e/prod/pricing.spec.ts:26-61` (the answer is a real 404 at `:28`) | closed |
| T-27-04 | 01 | Denial of service | medium | mitigate | `lib/entitlements/lock.ts:35-39`, `:60-62`; tests `lib/entitlements/lock.test.ts:130-142`, `:220-225`. The server still stops on its own: `lib/pro-files/serve.ts:171-178`, `lib/entitlements-server.ts:154-157` | closed |
| T-27-05 | 01 | Spoofing | high | mitigate | `lib/entitlements/reader.ts:186-188`, `lib/entitlements-server.ts:85-93`; the phase changed only the picker's three labels (`components/tier-picker.tsx`); it is mounted only outside a production build: `components/app-settings-dialog.tsx:82`, `:400`; tests `lib/entitlements-server.test.ts:456-486`; production build `e2e/prod/pricing.spec.ts:54-61`, `e2e/prod/tier-picker.spec.ts:59-118` | closed |
| T-27-06 | 02 | Tampering | high | mitigate | `scripts/` is identical to the phase start; the rename is proven on the plan's own output: `lib/billing/stripe-catalog.test.ts:649-690`; the names are built at `lib/billing/stripe-catalog.ts:62-74`; a live key is refused unless `--live` is typed: `:170-183`; the founder's two commands are text on `27-WALK.md:157-175`. See note 3: that no agent ran it is the executors' own word, which code cannot prove | closed |
| T-27-07 | 02 | Information disclosure | medium | mitigate | `lib/entitlements/names-source.test.ts:362-377`; at HEAD no file under `app/` or `components/` imports `lib/billing` (searched; test files aside); the half prices are typed only at `lib/billing/stripe-catalog.ts:95-98`, and the tier table holds none: `names-source.test.ts:347` | closed |
| T-27-08 | 02 | Tampering | high | mitigate | `lib/entitlements/tier-table.ts:49-52` (the four normal prices, typed once); `lib/billing/stripe-catalog.ts:91-94` (read, never typed); tests `names-source.test.ts:341-360`, `lib/billing/stripe-isolation.test.ts:378-381` | closed |
| T-27-09 | 03 | Information disclosure | medium | mitigate | The page and its title as T-27-03; the link: `components/pricing-footer-link.tsx:18-19`; tests `components/site-footer.test.ts:55-74`; browser `e2e/pricing.spec.ts:354`; production build `e2e/prod/pricing.spec.ts:26-61`, the dev cookie included (`:54-61`). See UF-2 for what this does not cover | closed |
| T-27-10 | 03 | Information disclosure | medium | mitigate | `lib/pricing/pricing-model.ts:19-28` (it reads the tier table and nothing else); `components/pricing/pricing-source.test.ts:93-109`, `:122`; browser `e2e/pricing.spec.ts:273-290` | closed |
| T-27-11 | 03 | Tampering | medium | mitigate | `lib/pricing/pricing-model.ts:178` (built from a table handed in); `app/pricing/page.tsx:48`; `lib/pricing/pricing-model.test.ts:108-164` (a feature is moved and the page's data follows) | closed |
| T-27-12 | 03 | Repudiation | low | mitigate | `lib/pricing/pricing-copy.test.ts:38-39`, `:75-80` | closed |
| T-27-13 | 03 | Spoofing | low | accept | AR-27-02. As built: `lib/pricing/choose-plan.ts:17-22`, `components/pricing/plan-button.tsx:41-59`; `lib/pricing/pricing-copy.test.ts:111-118`; browser `e2e/pricing.spec.ts:218` | closed |
| T-27-14 | 04 | Elevation of privilege | medium | accept | AR-27-01. As built: `components/rails/view-full-sized-dialog.tsx:137`, `:165-174`; listed at `lib/entitlements/enforcement.ts:40-41` | closed |
| T-27-15 | 04 | Tampering | high | mitigate | `components/locks/locks-source.test.ts:111-167` (no lock part imports the board store, a photo module, a Server Action or billing); the two gates only open a window: `components/rails/view-full-sized-dialog.tsx:167-174`, `components/summary/order-form-pages.tsx:66-70`; browser `e2e/locks-never-strip.spec.ts:240-410` (the board kept in the browser is compared before and after at `:283`, `:366` and on) | closed |
| T-27-16 | 04 | Denial of service | medium | mitigate | `lib/entitlements/lock.ts:38`, `:61`; `components/rails/view-full-sized-dialog.tsx:137-140`; tests `lib/entitlements/lock.test.ts:130-142`, `:220` | closed |
| T-27-17 | 04 | Information disclosure | low | mitigate | `components/summary/use-order-form-sheet-input.ts:76-77`; `components/print-sheets/order-form-words.ts:106-109`; tests `components/print-sheets/order-form-foot.test.ts:150`, `:167`; browser `e2e/locks-paper.spec.ts:128`, `:134` . Closed by removal since plan 27-13: nobody's order form can print "Designed with Shaper Assistant" any more, and every sheet reads "Made with www.ShaperAssistant.com" by the founder's ruling D-26 (`components/print-sheets/order-form-words.ts:84-88`, `components/print-sheets/order-form-foot.test.ts:114-128`) | closed |
| T-27-18 | 05 | Elevation of privilege | high | mitigate | `components/template/export-preview-dialog.tsx:570`, `:614` (the two guards on the server's answer, word for word), `:580` (the only request, behind the guard), `:632-634` (the padlocked button's own handler opens the window and nothing else), `:643` (what may be saved follows the server's answer alone); tests `lib/export/pro-files-source.test.ts:832-857`, `:865`; the route on its own: `lib/pro-files/serve.ts:173-181`; browser `e2e/locks-template.spec.ts:309` | closed |
| T-27-19 | 05 | Elevation of privilege | medium | accept | AR-27-01. As built: `components/template/export-preview-dialog.tsx:338`, `:487-490`; listed at `lib/entitlements/enforcement.ts:40` | closed |
| T-27-20 | 05 | Tampering | high | mitigate | No line was removed from `lib/export/pro-files-source.test.ts` in the phase (compared against `4d83a140`: additions only, `:752-884`); the held lines are at `components/template/export-preview-dialog.tsx:335`, `:570`, `:614`, `:643`; the order of the checks is held at `pro-files-source.test.ts:770` | closed |
| T-27-21 | 05 | Denial of service | medium | mitigate | `components/template/export-preview-dialog.tsx:343-346`, `:638-640`; `lib/export/pro-files-source.test.ts:859`; `lib/pro-files/serve.ts:171-178` | closed |
| T-27-22 | 06 | Elevation of privilege | high | mitigate | `lib/pro-files/serve.ts:173-181`, `lib/pro-files/protocol.ts:34-39`; `app/api`, `lib/pro-files` and `components/pro-files` are identical to the phase start; `lib/pro-files/serve.test.ts`, `tier-matrix.test.ts` and `route-source.test.ts` run green at HEAD. Page side: `components/3d/three-d-screen.tsx:399`, `:666`, `components/3d/three-d-controls.tsx:385-406` | closed |
| T-27-23 | 06 | Elevation of privilege | medium | accept | AR-27-01. As built: `components/outline/photo-guide-button.tsx:211`, `:224-246`; listed at `lib/entitlements/enforcement.ts:42` | closed |
| T-27-24 | 06 | Tampering | high | mitigate | `components/outline/photo-guide-button.tsx:224-246` (the locked branch touches only the open-or-closed flag); `components/outline/photo-lock-source.test.ts:42-49`; `lib/photo-isolation.test.ts`; browser `e2e/locks-design.spec.ts:240` | closed |
| T-27-25 | 06 | Tampering | high | mitigate | `components/3d/three-d-screen.tsx:573-574` (both held lines); `components/3d/three-d-locks-source.test.ts:55-58`; no line was removed from `components/3d/brd-refusal-words.test.ts` or `lib/export/pro-files-source.test.ts` | closed |
| T-27-26 | 06 | Denial of service | medium | mitigate | `components/3d/three-d-screen.tsx:578-583`, `:737`; `components/3d/three-d-locks-source.test.ts:67-74`, `:100-106`; browser `e2e/locks-design.spec.ts:410` | closed |
| T-27-27 | 07 | Elevation of privilege | high | mitigate | `app/design/actions.ts:503`, `:516-518`; `lib/brand/brand-write.ts:19`; `lib/brand-server.ts:70-89`; `app/design/actions.ts`, `app/actions`, `lib/brand`, `lib/brand-server.ts`, `lib/shop-logo-server.ts` and `lib/db` are identical to the phase start | closed |
| T-27-28 | 07 | Tampering | high | mitigate | `components/setup/board-rack.tsx:613`, `components/setup/rack-card-menu.tsx:197-207`; `components/setup/rack-lock-source.test.ts:71-90`; browser `e2e/locks-account.spec.ts:223` (every POST watched at `:252-254`), `e2e/locks-never-strip.spec.ts:510-571` | closed |
| T-27-29 | 07 | Information disclosure | medium | mitigate | `components/brand/your-brand.tsx:53`, `:66-73`, `:82-98` (a line and one button); `lib/brand-server.ts:86-89` (an account without branding never has its brand read); browser `e2e/locks-account.spec.ts:135` | closed |
| T-27-30 | 07 | Denial of service | medium | mitigate | `components/brand/your-brand.tsx:66-73`; `components/setup/board-rack.tsx:151-153` with `components/setup/rack-config.ts:88`; `lib/shop/shop-copy.ts:195-209`; tests `lib/shop/save-box-lead.test.ts:27`, `components/setup/rack-config.test.ts:231`, `components/setup/rack-lock-source.test.ts:44` | closed |
| T-27-31 | 08 | Elevation of privilege | medium | accept | AR-27-01. The list: `lib/entitlements/enforcement.ts:38-42` (three since plan 27-13), `:55-64` (the eight the server refuses) | closed |
| T-27-32 | 08 | Elevation of privilege | high | mitigate | `lib/entitlements/enforcement.test.ts:214-247`, with invented offenders at `:436-465` | closed |
| T-27-33 | 08 | Tampering | high | mitigate | `lib/entitlements/enforcement.test.ts:271-296` (each gate file with its lock call taken out is reported by name), `:298-311` (the server files) | closed |
| T-27-34 | 08 | Tampering | high | mitigate | `e2e/locks-never-strip.spec.ts:240-410` (board, photo, no tab, no Pro file asked for), `:510-571` (no POST at all, private boards still private); `components/locks/locks-source.test.ts:111-167` | closed |
| T-27-35 | 09 | Tampering | high | mitigate | Compared against `4d83a140` by the auditor: `e2e/interim.spec.ts`, both Playwright configs, `lib/geometry`, `scripts/` and both package files are identical; no baseline picture, fixture or golden file is in the phase's diff. The runs are on record in `27-09-SUMMARY.md` ("The gate, as it came out") and `27-11-SUMMARY.md`. See notes 2 and 4 | closed |
| T-27-36 | 09 | Tampering | high | mitigate | `27-WALK.md:157-175` (the two commands, as text); `scripts/stripe-catalog.ts` has no commit in the phase; see T-27-06 and note 3 | closed |
| T-27-37 | 09 | Repudiation | medium | mitigate | `27-WORDS.md`; `components/locks/phase27-words.test.ts:415-480` (run green at HEAD). See note 8 | closed |
| T-27-38 | 09 | Denial of service | medium | mitigate | `e2e/locks-phone.spec.ts:245-436` (ten cases at 360 wide, 430 wide and held sideways, `:50-56`; Safari's engine and Chrome's, `playwright.config.ts:122-123`); the 44-dot rule at `:48` | closed |
| T-27-SC | 01 to 09 | Tampering | high | mitigate | `package.json` and `package-lock.json` are identical between `4d83a140` and HEAD (the comparison prints nothing) | closed |
| T-27-10-01 | 10 | Tampering | none given | mitigate | `components/ui/dialog.tsx:46-58` (the new setting is optional; left out, the output is today's); `components/locks/locks-source.test.ts:342-368`; `e2e/interim.spec.ts` identical to the phase start | closed |
| T-27-11-01 | 11 | Elevation of privilege | none given | mitigate | Commit `d0e2bc00` removes three `variant="outline"` words and nothing else in the two screen files; the padlocked button still only opens the window: `components/setup/brd-fit-dialog.tsx:353-363`; browser `e2e/locks-tracer.spec.ts:140` | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

41 threats: 35 mitigate, 6 accept, 0 transfer. All closed. No threat is open at any severity. Two threats (plans 10 and
11) were written without a severity; both are closed, and either would have counted as critical had it been open.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-27-01 | T-27-02, T-27-14, T-27-19, T-27-23, T-27-31 (plans 01, 04, 05, 06, 08) | Three features (four until plan 27-13 retired "order form without our line") are made entirely in the shaper's own browser: true-size printing (the Full-Size Template, the Paper Saver, RAILS' full-size rail), tracing over a photo, and opening a .brd as a board. Nothing is sent to a server, so there is nothing a server could refuse, and a determined person who edits the page by hand can use them. The gap is held to exactly these four: they are named in `lib/entitlements/enforcement.ts:39-44`, and a test fails if a fifth is added without being placed or a gate is removed. The eight features worth protecting are refused by the server whatever the page shows | the founder's requirement SRV-03 (`.planning/REQUIREMENTS.md:36`), which names the four as locks that can only live in the page; planned at 27-01, 27-04, 27-05, 27-06, 27-08 | 2026-12-25 |
| AR-27-02 | T-27-13 (plan 03) | Until Phase 29 builds checkout, a Choose button answers "Payment isn't open yet." and does nothing else. No money can move, and the page cannot be reached on the live site before charging starts | planned at 27-03 under the discretion the founder left for these buttons (`27-CONTEXT.md`, Claude's Discretion); recorded by the orchestrator. Not yet in the founder's own words | 2026-12-25 |

*Accepted risks do not resurface in future audit runs.*

---

## Beyond the register: the six questions asked of this audit

| Question | Answer | Where |
|----------|--------|-------|
| Can a page lock be mistaken for the real gate? | No. The server asks its own reader and refuses each of the four Pro files before any file is made, and the phase changed no file under `app/api`, `lib/pro-files`, `components/pro-files`, `app/actions`, `lib/brand` or `lib/db`. The page still sends four fields and no fifth; the new "signed in" answer travels from the server to the page only and is never read back | `lib/pro-files/serve.ts:163-181`, `lib/pro-files/request.ts:116-124`, `components/pro-files/pro-file-delivery.ts:169`, `:195` |
| Can the dev-only plan picker or its cookies change anything in a production build? | No. Both cookies are opened only outside a production build and only with their own setting on; in a production build the request's cookies are never opened for them. The phase changed the picker's three labels and nothing in that rule | `lib/entitlements/reader.ts:186-188`, `lib/entitlements-server.ts:85-99`, `lib/entitlements-server.test.ts:464-486`, `:650`, `:686`; `e2e/prod/pricing.spec.ts:54-61`, `e2e/prod/tier-picker.spec.ts`, `e2e/prod/brand-stand-in.spec.ts` |
| Does anything secret or server-only reach the browser's files? | Not by any road in the source. No page or component imports `lib/billing`; the only non-test importers are the two Stripe scripts. `lib/entitlements-server.ts` is imported by nine files, none of them a browser file. The switch's own setting is read in one line of one server file, and the page is told only yes or no. See UF-2 and UF-3 for two things that are not secrets but are worth knowing | `lib/entitlements-server.ts:81`; searches of `app/`, `components/`, `lib/` at HEAD |
| Does the pricing page read or reveal account data, and does it answer 404 exactly when the switch says? | It asks one thing, the visitor's own plan, and shows it only to that signed-in shaper as "Your plan" on their own card; a visitor and a shaper whose record could not be read get no mark. It takes nothing typed and nothing from the address. It answers not found whenever charging has not started (off, interim, any Preview), under the not-found page's own title, and the production-build spec asserts a real 404 | `app/pricing/page.tsx:32-39`, `:48`; `e2e/prod/pricing.spec.ts:28` |
| Does the sign-in card inside a lock window add an open redirect or a leak? | No. It is the same one card, mounted exactly as before; the phase adds one label on it for tests and passes it no forwarding address. The only links the phase adds are fixed: `/pricing` twice and `/` once. The lock windows read the server's word on who is signed in and never ask Clerk. Plan 27-12 will edit this card: check it again then | `components/auth/sign-in-dialog.tsx:92`, `:98`; `components/locks/plan-lock-dialog.tsx:114`; `components/locks/locks-source.test.ts:169-204`, `:206-262`, `:313-340` |
| Do e2e or script changes touch a real account, a live key or production? | No. `scripts/` and both Playwright configs are identical to the phase start. The new specs run against localhost under the suite's fake Clerk keys with the switch pinned off, play a plan through the two dev cookies, and name no outside address, key or account | `e2e/helpers/plan.ts`, `e2e/helpers/tier.ts`; `playwright.config.ts:103-113`, `playwright.prod.config.ts:52` |

---

## New surface with no threat id (unregistered flags)

None of these blocks. Each is something the plans' threat models did not name.

| Flag | What it is | Suggested |
|------|------------|-----------|
| UF-1 | **The visitor's "account before printing" rule is a fifth lock only the page holds.** Once charging starts a visitor is asked for a free account before printing (D-12). That rule lives in the page alone (`lib/entitlements/lock.ts:60-62`, checked in the four print handlers before a tab opens). It is not one of the four in `lib/entitlements/enforcement.ts` and no threat accepts it by name. A visitor who edits the page by hand prints what a free account prints, without making one. Low: nothing paid is given away | One line in AR-27-01 by the founder's word, or name the rule in the list file |
| UF-2 | **The plan names, the normal prices and the pricing page's words appear to travel in the live site's files from the day this deploys**, though nothing draws them. Read from the imports, not checked on a build: the footer on every page imports the pricing page's words (`components/pricing-footer-link.tsx:14`), and the design screens import the lock windows' words, which read FAIR, GOOD, EPIC and the $6 and $15 figures from the tier table (`components/locks/lock-copy.ts:23`). Someone who reads the site's code could learn the names and prices before they are announced. The founders' half prices are not among them | Nothing, unless the names should stay private until launch; then load the words only once charging has started |
| UF-3 | **The founders' price list is kept from the browser by a direct-import check.** `lib/entitlements/names-source.test.ts:362-377` fails if a page or component imports it. A road through another `lib/` file would not be caught. None exists today | When Phase 29 or 30 first reads that list on the server, give it the same follow-every-import walk the Pro files have (`lib/export/pro-files-source.test.ts`) |

---

## Built after this audit

Checked by the orchestrator by reading the diff from `1f11f42e`, not by the auditor. No server file changed after the
audit: nothing under `app/`, not `lib/entitlements-server.ts`, no package file and no script.

| Threat ID | Plan | Category | Disposition | State |
|-----------|------|----------|-------------|-------|
| T-27-12-01 | 12 | Tampering | mitigate | **CLOSED.** The sign-in card's two new props (`overWindow`, `refreshOnSignIn`) are optional and only the two small lock windows pass them; left out, the card draws as before. `e2e/board-name-band.spec.ts` is unedited and passed. The refresh reads the same page again and names no address |

Two of the code review's fixes were read for the same reason. **WR-02:** with a record that could not be read, the One
Long Sheet's Download PDF now asks the server, which reads the record again and decides; a padlocked button still never
asks. This is what 3D's buttons already did, and the server's own gate is untouched. **WR-01:** App Default Settings
closes when the page changes, or when See Plans is pressed. It moves no data.

---

## Follow-up audit: plans 27-13 to 27-16 (2026-12-26)

> Audited by gsd-security-auditor (Fable) at source `d19184de` against `92e17e6f`: the code under `app/`, `lib/` and
> `components/`, 94 files. These four plans carry no threat model, so the four rows below were written at audit time
> from the orchestrator's four questions, each with a severity. Paths are relative to the repo root.
>
> In plain words: the app gained one new address, `/api/private-boards`, which tells a signed-in shaper how many of
> their own boards are private so the save box can say "you've used 2". It can only ever answer about the person
> asking, it tells a visitor nothing, and nothing on the server acts on the number. A private board now shows a
> PRIVATE mark, drawn from what the browser remembers; the server never reads that memory. The "order form without
> our line" lock is gone because every order form now reads "Made with www.ShaperAssistant.com" (D-26); it was only
> ever a lock in the page, so no server check depended on it. The limit of five private boards on GOOD is still words
> only: the server does not count yet, exactly as before these plans. That is Phase 28.

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|-----------------------|--------|
| T-27-15-01 | 15 | Information disclosure | medium | mitigate | The new address answers only the caller's own count. `app/api/private-boards/route.ts:22` (takes no argument), `:25-26` (the session's own account id; signed out, the database is not asked), `:27-29` (a failure logs one fixed line, no id, no caught error), `:30` (always `{ used }`, status 200, `Cache-Control: private, no-store`), `:20` (never prerendered). `lib/db/queries.ts:79-84` (one read of two columns, filtered to that id; nothing written). `lib/rack-stand-in-server.ts:303` with `lib/models/rack-stand-in.ts:42-44` (the practice rack answers only outside a production build and with its own setting exactly "1"). Tests `lib/private-boards-route.test.ts:75-123` (run green by the auditor), `lib/models/rack-stand-in.test.ts:48-70`, `:382-408` | closed |
| T-27-14-01 | 14 | Elevation of privilege | high | mitigate | The browser's copy of the open board, whose Shop state may now be "not known", is never read by the server. `lib/models/open-board.ts:116`, `:129`, `:159`; its one importer is `components/design/design-store.tsx:199` (in at `:2202`, out to the browser's own storage at `:2246`). The one reader of the store's value draws a mark: `components/shop/shop-mark.tsx:89`, `lib/shop/shop-mark.ts:42-59` (not known draws nothing). No save sends it: `components/design/design-store.tsx:2079-2084`, `:2114`. The server decides from its own reader: `app/design/actions.ts:147`, `:181-182`, `:494`, `:517-518`, a file with no commit in the range | closed |
| T-27-13-01 | 13 | Elevation of privilege | high | mitigate | No server check depended on `order-form-clean`. It was page-only from the start (T-27-14, AR-27-01). `lib/entitlements/tier-table.ts:55-80` (eleven features), `lib/entitlements/enforcement.ts:38-42` (three page-only), `:55-64` (the same eight the server refuses, in the same six files). The id appears nowhere under `app/`, `lib/`, `components/`, `e2e/`, `scripts/` or `drizzle/`. A check for an id the table lacks can only refuse (`tier-table.ts:127-131`). Server files in the range: the new address and one read added to each of `lib/db/queries.ts` and `lib/rack-stand-in-server.ts`; `app/design/actions.ts`, `app/actions`, `lib/pro-files`, `lib/entitlements-server.ts`, `lib/entitlements/reader.ts`, `lib/entitlements/lock.ts`, `lib/brand`, `lib/shop-logo-server.ts`, `proxy.ts`, `scripts/` and both package files are identical. Tests `lib/entitlements/enforcement.test.ts:37`, `:227-230` | closed |
| T-27-15-02 | 14, 15 | Elevation of privilege | high | mitigate | The private count becomes words and nothing else. Save box: `components/setup/board-name-prompt.tsx:82-94` into `lib/shop/shop-copy.ts:234-239`. Board Rack: `components/setup/board-rack.tsx:441-446`, `:696-700` into `components/setup/rack-config.ts:64-97`. It enables, hides or re-points no control; the menu's rule does not read it (`rack-config.ts:122-140`). The server's make-private rule is unchanged (`app/design/actions.ts:517-518`): it asks whether the plan has private boards and does not count them, as before | closed |

4 threats, all mitigate, all closed.

### The new address, question by question

| Question | Answer | Where |
|----------|--------|-------|
| Does it take anything from the request? | No. GET only, no argument, no address part, header or cookie read by the route | `app/api/private-boards/route.ts:22`; `lib/private-boards-route.test.ts:118-123` |
| Can it answer about another shaper? | No. The only id is the one Clerk reads from the session | `route.ts:25-26`, `lib/db/queries.ts:82`; test `:75-86` |
| Does a signed-out caller reach the database? | No. The count is never called, and the database driver opens nothing until a query is sent | `route.ts:26`, `lib/db/client.ts:12-14`; test `:88-91` |
| Can the test stand-in answer in a production build? | No. It returns nothing before it opens a cookie, and the two reads behind it carry the same lock | `lib/rack-stand-in-server.ts:303`, `:234`, `:291`; `lib/models/rack-stand-in.ts:42-44` |
| Do failures leak an id or a database message? | No. One fixed log line; the caller gets the same `null` a visitor gets, with status 200 | `route.ts:27-30`; test `:101-111` |
| Can it be kept or shared between accounts? | No. `private, no-store`, never prerendered, the page asks with `no-store`, and the count remembers nothing between calls | `route.ts:20`, `:30`; `components/setup/use-private-count.ts:36` |
| What could another website learn from a signed-in shaper's browser? | Nothing it can read. The answer carries no cross-origin permission (none is set anywhere in the app), so another site's script cannot see it. Asking changes nothing, so there is nothing to forge. Loaded as a script or picture it is JSON, which browsers withhold. Opened as a whole page it shows in the shaper's own tab only | no `Access-Control` header under `app/`, `lib/`, `proxy.ts` or `next.config.ts`; no `vercel.json` |
| Are repeated calls worth limiting? | No. Signed out it costs no database work. Signed in it is one indexed read of two small columns, cheaper than the home page, which the same caller can ask for as often and which reads every board whole. The app limits only what is costly or reaches outside (Pro files, the contact form, Shop reports) | `lib/db/schema.ts:137`, `app/page.tsx:60-98`, `lib/db/queries.ts:54-68` |

### New surface and notes (none blocks)

| Flag | What it is | Suggested |
|------|------------|-----------|
| UF-4 | **The new address** (27-15-SUMMARY's one threat flag). Now registered as T-27-15-01 | Nothing |
| UF-5 | **No production-build check asks the new address.** The route's unit test swaps the practice rack for a stub (`lib/private-boards-route.test.ts:43`), so "never in a production build" rests on reading `lib/rack-stand-in-server.ts:303` and on the shared rule's own test | One case in `e2e/prod/test-rack.spec.ts`: signed out, with the practice rack's cookies, the address answers `{ "used": null }` with `private, no-store` |
| UF-6 | **The PRIVATE mark on a design screen is the browser's memory, not a fresh answer.** If a shaper makes the board public on another device, this browser goes on saying "Private. Only you can see this board." until the board is opened again from the rack (`components/setup/setup-screen.tsx:98`). Before D-28 a private board showed no mark, so the stale case said nothing. Display only, and only the shaper's own action causes it. Low | The founder's word to accept it, or put the mark right from the server when the board is next saved |
| UF-7 | **For Phase 28.** (a) The limit must be counted by the server inside the write itself; this address and anything the page sends are for words only. (b) The count follows the rack's mark, so a board that is not public but carries the founder's hidden mark reads "hidden" and is not counted (`lib/models/rack-models.ts:59-62`). A shaper cannot hide a board themself, so it opens nothing today | Count boards that are not public, whatever the hidden mark says |

Carried notes:

10. **Clerk's cookie setting could not be confirmed from this repository.** Clerk documents its session cookie as
    SameSite=Lax, which would make a background request from another site arrive signed out. Clerk's own script sets
    it at run time. The answer in the table above does not rest on it.
11. **The count is done in the server's memory after fetching every one of the shaper's rows** (`lib/db/queries.ts:80-83`).
    Until Phase 28 caps saved boards an account can hold any number. Not a security matter; counting in the database
    would make the cost the same for 10 boards or 10,000.
12. **The sign-in card's new link (D-30)**, which the first audit said to check again: a fixed link to `/pricing`,
    drawn only once charging has started, with no forwarding address (`components/auth/sign-in-dialog.tsx:105-121`).
13. **Three page-only fixes sit between the earlier record and this range** (`3da7cb63`, `ea6d8cd5`, `9e17e3e3`): seven
    files under `components/`, no server file. The Board Rack's menu offers fewer rows while a plan cannot be read
    (D-24), and one hover note. Read; nothing found.
14. **The gate files the first audit cited were only reworded** ("Full Sized" to "Full-Size", "Photo Guide" to "Trace a
    Photo"): `components/template/export-preview-dialog.tsx` 18 lines for 18, `components/rails/view-full-sized-dialog.tsx`
    5 for 5, `components/outline/photo-guide-button.tsx` 2 for 2, every one a comment, a title or a sentence, so the
    cited line numbers still hold. `lib/export/pro-files-source.test.ts` had two comments and one test's title
    reworded and no check changed.

---

## Carried notes (no threat id)

1. **This file covers eleven plans.** Do not treat it as the phase's last word until plan 27-12 is built and checked.
2. **The whole gate has not run on the merged tree.** Plan 27-09's gate (the whole unit suite, the regression set on
   three profiles, the production-build suite) ran on a branch forked before plan 27-11 was merged. Plan 27-11 ran
   its own four specs and said so: "The whole unit suite and the whole browser suite were not run here." Settle it at
   the push gate, on the tree that will be pushed, with 27-12 in it.
3. **Still the founder's own.** None is an open threat; each is something no test can show.
   a. Signing in for real from both small windows. The suite runs signed out under fake keys, so where a shaper lands
      after signing in, that the window closes, and that nothing prints by itself are unproven until he walks it.
   b. The two Stripe commands on `27-WALK.md:157-175`, test mode only. That no agent ran them is recorded in
      `27-09-SUMMARY.md:93`; the code can show only that the script was not edited and refuses a live key by itself.
   c. His iPhone.
4. **One change shows on the live site before charging starts**, by the founder's ruling D-22: Open as a Board and the
   Shop's Open as a Copy draw in the accent colour in the two dark themes. Three words removed, no behaviour changed.
5. **When a shaper's record cannot be read, the page opens everything and the server still refuses** (D-16). During a
   database outage every signed-in shaper would get the four page-only features for that visit, and none of the
   server's eight. Nobody can cause that from a browser.
6. **Phase 26's note 7 is settled.** Export .brd File now carries its own padlock once charging is on
   (`components/3d/three-d-screen.tsx:578`, `:666`), and the server's refusal reads the plan's name.
7. **Phase 29 inherits one seam.** Every Choose button asks `lib/pricing/choose-plan.ts`, which today answers "not
   open". When checkout is built, the price must be looked up on the server from the plan and the interval; a price
   or a tier sent by the page must never be trusted.
8. **The words test can rewrite the founder's page.** Run with `WRITE_PHASE27_WORDS=1`,
   `components/locks/phase27-words.test.ts:406-413` rewrites the tables of `27-WORDS.md` from the code. A normal run
   only reads. The page's history in git is what shows what he was actually shown.
9. **The browser specs were not run by the auditor.** They are cited as present, with the runs recorded in the plans'
   summaries.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 4 (mitigate), plans 27-13 to 27-16, written at audit time | 4 | 0 | gsd-security-auditor (Fable), source `d19184de` against `92e17e6f`; one unit test file run and green (7 tests); server files, package files and scripts compared. No build, browser test, database or Stripe run by the auditor |
| 2026-12-25 | 1 (mitigate), plan 27-12, plus the review's fixes | 1 | 0 | the orchestrator, by reading the diff |
| 2026-12-25 | 41 (35 mitigate, 6 accept, 0 transfer), plans 27-01 to 27-11 | 41 | 0 | gsd-security-auditor (Fable), source `1f11f42e` (tip `91d17dd5`, planning only), phase start `4d83a140`; 38 unit test files / 1,880 tests run and green; package files, scripts, Playwright configs, `e2e/interim.spec.ts`, the server gate files and the baseline pictures compared against the phase start. No build, browser test, database or Stripe run by the auditor |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-25 for plans 27-01 to 27-11. Plan 27-12 added the same day, once built. Plans 27-13 to 27-16 verified 2026-12-26.
