---
phase: 30
slug: the-founders-reward
status: draft
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
# The thirteen that waited for the gate and the two sittings closed on January 1, 2027 (see the audit trail).
# status stays draft until production has its migrations (32-GO-LIVE steps 7 to 9).
threats_waiting: 0
asvs_level: 1
register_authored_at_plan_time: true
created: 2026-12-30
# Audited at 52bf2204 on turn-on-pro, against the phase start 35493497^. The tree was clean and the branch did not
# move while the audit ran. Not "verified" until the thirteen settle and production has migrations 0023 and 0024.
---

# Phase 30 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audited by gsd-security-auditor (Fable) at source `52bf2204` against the phase start `35493497^`. The register was
> written at plan time, in the threat models of fourteen plans (30-01 to 30-09 and 30-11 to 30-15; plan 30-10 has
> none); nothing was added to it here. Eighty-six threat ids: T-30-01 to T-30-86 without a T-30-59, and T-30-SC, which
> every plan repeats. Audited at ASVS level 1 with the block set at high. Nothing was run against Stripe, Clerk or a
> database, no settings file was read, and no browser suite was run. Thirty-six unit files were run on two workers:
> 3,936 of 3,936 tests passed. One throwaway check was run outside the repository (the time zone, below).
>
> Short names used below: `billing.ts` is `app/actions/billing.ts`, `reader.ts` is `lib/entitlements/reader.ts`,
> `founding.ts` is `lib/entitlements/founding.ts`, `early-users-plan.ts` and `move-plan.ts` are the files of those
> names under `lib/entitlements/`, `early-user-server.ts` is `lib/early-user-server.ts`, and `ownership.test.ts` is
> `lib/db/ownership.test.ts`. A bare file name such as `checkout.ts`, `first-payment.ts`, `founders-guard.ts`,
> `plan-state.ts`, `plan-change.ts`, `plan-view.ts`, `sync.ts`, `webhook.ts`, `move-up.ts`, `portal-configs.ts`,
> `billing-copy.ts`, `early-copy.ts`, `early-user-copy.ts` or `billing-stand-in.ts` is the file of that name under
> `lib/billing/`, and its test sits beside it. "The mark script" is `scripts/mark-early-users.ts`, "the hand-marks
> script" is `scripts/move-hand-marks.ts`, and "the to-do" is
> `.planning/todos/pending/2026-12-30-what-the-early-users-phase-leaves-for-go-live.md`. Other paths are relative to
> the repo root.
>
> In plain words: a shaper who had an account before launch day gets a free month of GOOD and 60 days in which either
> plan can be started at half price, and a plan bought in the free month is first charged the moment the free month
> ends. Who is an early user is one date on the account's own record, and only one script, run by hand, can write it.
> The browser never tells the server a price, a plan's price name, a date or an account: it sends one of four plan
> names, a tick, the version of the words it showed, a page to come back to and a time zone, and the time zone can only
> change how a day is spelled. Half price, the day of the first payment and the words a shaper agrees to are all worked
> out again on the server from that record and the server's own clock, and a yes is stored with exactly the words and
> the price the server stands behind before Stripe is asked for a page. The site owner's own account is never shown a
> price, a button that pays or a reminder, and is refused at every door. The line that named the seller is gone, with
> its settings and its files, and nothing of it is left behind. Every safeguard the plans promised for the code that
> is built is in the code. Thirteen safeguards are about things that have not happened yet (two sittings with test
> money, and the phase gate) and are listed as waiting, not as done.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser to the seven billing actions (`billing.ts`) | New in this phase: a time zone on `startCheckout`, `moveUpOffer` and `startMoveUp`. Everything still arrives as `unknown`. The eighth action (who is selling) is gone | one of four plan names, a tick, the words' version, a page to come back to, a zone in; no price, amount, date, account or customer in; the server's own words, one of Stripe's addresses or the caller's own plan out |
| Server to a signed-in shaper's own pages | An early user's page is handed the free month's end, the half-price end and, only while half price is on offer to them, four figures in cents. A paying shaper's page is handed what they themselves pay | nothing about any other account; the amount another owner pays is not even selected by the one read of another owner's record (the Shop's logo) |
| The account record to the reader | One date, the launch moment, decides the free month and the 60 days; the server's clock decides where in them an account stands; only with the switch at `on` and no dev view | written by one script only; billing reads it and never sets it |
| A developer's shell to the record | The mark script and the hand-marks script | Clerk is only read; three statements in one batch; production only with the production option, a live Clerk key, a key and a database that belong together, and the founder's own hand-written file |
| Server to Stripe | A checkout may now carry the moment of a first payment; a read of Stripe may now end one plan (the unpaid lower plan that gives way to the top one) | the moment is the server's, from the record; the plan ended is one Stripe's own list shows unpaid, for the caller's own customer |
| Internet to `/api/webhooks/stripe` | As before, only Stripe's signature makes a message real. New: an answer of 500, so that Stripe sends the message again, when the lower plan could not be ended | a signed message in; one fixed sentence out |
| The Terms file to the server | The day on its Effective date line is read on the server and named in the words a shaper ticks | the day alone, as a short text, goes to the browser |
| Dev cookie to server | Ten new pretend early users for the browser suite | honoured only outside a production build, with the suite's flag, for a caller with no session |
| App to Resend | The founder's note gains the price a plan charges and, for a plan bought in the free month, the time of its first payment | to support@ only, from the live site only |
| Planning pages to the repository | The walk sheet, the words page, the go-live list | lines to paste with `<file>` where the founder's file goes; no key, id, link, name or address |
| Branch to the live site | Nothing was pushed or deployed by the phase. Migrations 0023 and 0024 must reach production before the next push | at `off` and `interim` nobody is an early user and nothing is sold |

---

## Threat Register

| Threat ID | Plan | Category | Severity | Disposition | Mitigation / evidence | Status |
|-----------|------|----------|----------|-------------|------------|--------|
| T-30-01 | 01 | Elevation of privilege | high | mitigate | The free month is given by the reader alone, from the stored launch moment: `founding.ts:127-134` (a missing or invalid moment gives no dates), `reader.ts:277-295` (`earlyStanding`: nothing before the moment), `:430-433` (joined only where the switch is `on` and no view overrides). Tests `reader.test.ts:796-812`, `:935-975` (to the second) | closed |
| T-30-02 | 01 | Tampering | high | mitigate | A search of `app`, `lib`, `components` and `scripts` finds two statements that set the launch moment, both in the mark script (`:299`, `:313`). Every other write of the account record is in `lib/db/billing-writes.ts`, `lib/db/account-deletion.ts` and the hand-marks script (the three grant columns only). Tests `lib/db/billing-writes.test.ts:438-444`, `lib/entitlements/early-users-source.test.ts:378-446`. No single test walks the whole repository for a second writer; this row rests on the search and those two tests | closed |
| T-30-03 | 01 | Elevation of privilege | medium | mitigate | `reader.ts:428-434` (the dev views and `interim` answer before the moment is looked at), `lib/entitlements-server.ts:189` (the early standing is handed on only with the switch `on`, no view and a readable record). Tests `reader.test.ts:894-926` | closed |
| T-30-04 | 01 | Tampering | high | mitigate | Migration 0024 adds two nullable columns and nothing else (`drizzle/0024_early_users.sql`). `30-01-SUMMARY.md:69` opens with the founder's production step, and `:109-116` records the development run and how it is known to be development. No page read here shows an agent typing a production option. The migration itself has still to reach production before the push: carried W-1 under "Waiting" | closed |
| T-30-05 | 01 | Denial of service | high | mitigate | `reader.ts:431-432`: the free month is joined as the better of the grant, the paid plan and the free month, never in place of a grant. Tests `reader.test.ts:847-883`, `:1003-1046` | closed |
| T-30-06 | 02 | Elevation of privilege | high | mitigate | `checkout.ts:335-373` (`checkoutOfferFor`, from the server's own read of the record and its own clock), `:494-495` (a founders' price named by a browser is an unknown plan), `:506-508`; `founders-guard.ts:117-152`; `billing.ts:254-257` (what the server read about the caller, nothing from the browser). Tests `checkout.test.ts:75`, `:730-1000`, `every-door.test.ts:867-956` | closed |
| T-30-07 | 02 | Tampering | high | mitigate | `checkout.ts:509`, `:417-439` (`wordsChangedFor`: the server's own words back, with the reason when the price is what changed); nothing is written and no session is made before it. Tests `checkout.test.ts:98`, `:142`, `first-payment-later.test.ts:159` | closed |
| T-30-08 | 02 | Information disclosure | medium | mitigate | The figures are typed only in the price list. `stripe-isolation.test.ts:379-404` follows every import from every file a browser loads and finds none that reaches it. `early-user-server.ts:180-195` hands cents down only while half price is on offer to that account, `:203-220` only for the caller's own record | closed |
| T-30-09 | 02 | Tampering | high | mitigate | `checkout.ts:445-452` (`priceForPlan`: cents, currency, interval and product), `:552-553` (no match, nothing sold, one fixed log line). Tests `checkout.test.ts:717`, `:725`, `:916` | closed |
| T-30-10 | 05 | Elevation of privilege | high | mitigate | `early-users-plan.ts:511-528` (made strictly before the moment, `:517`), `:397-471` (`launchVerdict`: one moment only, a different typed one refused, on production within 48 hours of now, a move only later, more than 48 hours later only with the slipped word); the mark script `:230-242`, `:257-271` (look first), `:329-340` (a read-back that fails the run). Tests `early-users-plan.test.ts:251`, `:366` | closed |
| T-30-11 | 05 | Tampering | high | mitigate | The mark script `:282-291` (an end date, on rows whose source is the hand mark), `:294-303` and `:307-317` (the launch moment alone), all in one batch at `:322`; no delete, no tier and no source set. Tests `early-users-source.test.ts:220-342`, `:378-446` | closed |
| T-30-12 | 05 | Denial of service | high | mitigate | The mark script `:158-163` (the Clerk key's kind held against the production option before any connection), `:183-188` (the list whole, with real creation times), `:210-225` (the key and the database proved to belong together); `move-plan.ts:333-336`, `:357-370`. Test `early-users-source.test.ts:546-592` | closed |
| T-30-13 | 05 | Information disclosure | medium | mitigate | `early-users-plan.ts` (`earlyCheckLines`, `writtenLines`: fixed sentences with counts and days, never which account), the mark script `:343-346` (failures through `failureLine`). Test `early-users-source.test.ts:493-529` reads every printed line | closed |
| T-30-14 | 05 | Tampering | high | mitigate | `move-plan.ts:186-227`: with a launch moment held no tagged account is written (`:201`) and nothing is listed to be removed or cleared (`:214`). The hand-marks script's delete (`:255-264`) and update (`:273-283`) each require an empty launch moment in their own SQL. Tests `move-plan.test.ts:923-971` | closed |
| T-30-15 | 05 | Information disclosure | medium | mitigate | `stripe-isolation.test.ts:379-404`, with invented offenders | closed |
| T-30-16 | 02 | Repudiation | medium | mitigate | `checkout.ts:555-564`: the row holds the offer's own cents, version and text, written before Stripe is asked for a page (`:576`). Tests `checkout.test.ts:150-322`, `first-payment-later.test.ts:132` | closed |
| T-30-17 | 02 | Spoofing | medium | mitigate | `billing-stand-in.ts:86-88` (not a production build, and the flag exactly "1"), `lib/billing-stand-in-server.ts:28-33` (never for a caller with a session). The flag is set only in `playwright.config.ts:107`. The built-site spec that sends every choice (`e2e/prod/billing-stand-in.spec.ts:40`, `:68-101`) was read, not run: its run is the gate's (W-3) | closed |
| T-30-18 | 02 | Tampering | high | mitigate | `checkout.ts:498` (refused before the tick is looked at and before anything is read, written or asked of Stripe), `move-up.ts:460`, `early-user-server.ts:217` (no early view, so no button that pays). Tests `checkout.test.ts:1055-1081`, `every-door.test.ts:794-820`. The browser check (`e2e/pricing-early.spec.ts:310`) was read, not run (W-3) | closed |
| T-30-19 | 05 | Denial of service | high | mitigate | The mark script `:246-252` (his plan counted before any write; a production run that finds none stops), `:282-291` (the ending names the hand mark's source, so his grant is out of reach); `early-users-plan.ts:560-572`, `:770-777` (the count must be the same after a run as before it, on any environment). Test `early-users-source.test.ts:311` | closed |
| T-30-20 | 03 | Tampering | medium | mitigate | `plan-state.ts:270-272` (`centsOf`: a whole number above zero, or none), `:370` (read from the plan's own price at Stripe), written in the sync's one guarded write. Tests `lib/db/billing-writes.test.ts:269`, `:296-298` | closed |
| T-30-21 | 03 | Tampering | high | mitigate | `lib/db/billing-writes.ts` selects the column (`:146`, `:302`) and no statement in it sets it. Tests `lib/db/billing-writes.test.ts:438-444`, and the pinned SQL at `:269`, `:296-298` | closed |
| T-30-22 | 03 | Elevation of privilege | medium | mitigate | `plan-change.ts:232-240` (`atUnearnedPrice`), `:305` (told once: only by the write that first finds it so); `move-up.ts:188-194` (`other-price`: no move up from the app). Tests `move-up.test.ts:172-178`. The look at Link's own page is the first sitting's (W-1, with T-30-63) | closed |
| T-30-23 | 03 | Information disclosure | low | mitigate | `lib/contact/plan-notice.ts`: a note gains a price line. Since plans 30-11 and 30-12 it also gains the time of a first payment and, at `:90` and `:237`, "Cancelled before its first payment. Nothing was charged." Fixed words, a plan's name, a figure and a time; to support@ only. That is a little more than this row promised: UF-7 | closed |
| T-30-24 | 03 | Repudiation | medium | mitigate | `plan-view.ts:196-202`: the price line is the stored amount, and the tier table's only where none is stored | closed |
| T-30-25 | 04 | Elevation of privilege | high | mitigate | `move-up.ts:209-222` (`moveUpTarget`, from the plan as Stripe holds it and the server's own early standing), `:584-595` (the yes stores the target's cents). The action takes a yes, a version, a page to come back to and a zone, and nothing else: `ownership.test.ts:220-267`. Tests `every-door.test.ts:608-685`, `:867-956` | closed |
| T-30-26 | 04 | Elevation of privilege | high | mitigate | `portal-configs.ts:138-145` (six moves, two prices each), `:172-174` (manage lists no price), `:95` (the two retired marks), `:355-362`, `:754-757` (a retired setup is never found). Tests `portal-configs.test.ts:258-262`, `:321`, `:462`, `:609`, `:966`. Switching the old setup off in Stripe itself is the catalogue's writing run, the founder's, at the first sitting | closed |
| T-30-27 | 04 | Tampering | high | mitigate | `move-up.ts:562-571`: a version that is not the one the server would show now writes nothing and answers the server's own words, with the reason. Tests `every-door.test.ts:608-685` | closed |
| T-30-28 | 04 | Elevation of privilege | medium | mitigate | As T-30-22: `move-up.ts:188-194`, `plan-change.ts:305`. Link's own page: W-1 | closed |
| T-30-29 | 04 | Repudiation | medium | mitigate | `move-up.ts:584-595`, before the page is asked of Stripe at `:606` | closed |
| T-30-30 | 06 | Repudiation | high | mitigate | `lib/legal/read-document.ts` (`readTermsDay`: one literal path, one fixed log sentence), `checkout.ts:502-503`, `billing-copy.ts:240-242` (the Terms line, with its day, is in the stored text), `:280-283` (and so in the version). Test `lib/legal/wiring.test.ts:234` | closed |
| T-30-31 | 06 | Tampering | high | mitigate | `checkout.ts:509`, `move-up.ts:562-571`. Tests `checkout.test.ts:98`, `first-payment-later.test.ts:159` | closed |
| T-30-32 | 06 | Denial of service | medium | mitigate | `next.config.ts:26` (the Terms file packed with every route), `lib/legal/wiring.test.ts:92`, `:220`; `checkout.ts:502-503` (no day, nothing sold). The built site's own file lists (`e2e/prod/terms-day.spec.ts:68`) were read, not run (W-3) | closed |
| T-30-33 | 06 | Information disclosure | low | mitigate | `lib/legal/wiring.test.ts:183-212`: three files import the reader, none is one a browser loads, and the window takes the day as a plain text | closed |
| T-30-34 | 06 | Tampering | low | mitigate | `components/billing/agreement-window.tsx:602` (`rel="noopener noreferrer"`), `billing-copy.ts:168` (the address is `TERMS_ROUTE`) | closed |
| T-30-35 | 04 | Tampering | high | mitigate | `checkout.ts:533-540` (a live plan is told so), `:498`. Tests `every-door.test.ts:775-776`, `:794-820` | closed |
| T-30-36 | 04 | Information disclosure | medium | mitigate | `early-copy.ts:64-66` (no price list among its imports: prices arrive as numbers), `plan-view.ts:196-202` (only what the account itself pays) | closed |
| T-30-37 | 06 | Information disclosure | high | mitigate | Overtaken by D-25. The seller's line, both settings, the reader and the action are gone. A search of everything outside `.planning` for the settings' stem, the old line's opening words, the action's name and the removed files finds nothing, and the four removed files do not exist. The values the suite once used were made up (added `b1d742da`, removed `7e79d61c`). Held by `no-seller-source.test.ts:152-192` | closed (overtaken by D-25) |
| T-30-38 | 06 | Information disclosure | high | mitigate | Overtaken by D-25: there is no line to reach a page. `no-seller-source.test.ts:341-387`: a built site sells with neither setting there, and no answer of either press says who is selling | closed (overtaken by D-25) |
| T-30-39 | 06 | Tampering | medium | mitigate | Overtaken by D-25: no window waits for a seller's line, and both presses go on without one (`no-seller-source.test.ts:369-381`) | closed (overtaken by D-25) |
| T-30-40 | 07 | Information disclosure | medium | mitigate | `components/pricing/pricing-source.test.ts:127` (no billing import, no typed price in any pricing file), `early-user-server.ts:203-220`. The spec for a visitor and a shaper who is not an early user (`e2e/pricing-early.spec.ts:287`) was read, not run (W-3) | closed |
| T-30-41 | 07 | Tampering | high | mitigate | `app/pricing/page.tsx` builds its model from the same server reads the checkout asks, and shows the usual prices when what a shaper pays cannot be told (`early-user-server.ts:259-283`). The window and the server decide again (T-30-06, -07, -25, -27). Tests `lib/pricing/pricing-model.test.ts:245-273`. The specs for after the 60 days (`e2e/pricing-early.spec.ts:272`, `:287`) were read, not run (W-3) | closed |
| T-30-42 | 07 | Elevation of privilege | low | accept | AR-30-01 | closed (accepted) |
| T-30-43 | 07 | Tampering | high | mitigate | `lib/db/board-limits-source.test.ts:804-816`: the webhook, the billing files, the reader and the plan scripts are all read, and none writes, hides, publishes or deletes a board or imports anything that can. The browser walk is the gate's (W-3) | closed |
| T-30-44 | 07 | Information disclosure | low | mitigate | `early-user-server.ts:229-235` (only in the free month's last seven days, gone at its end), `:203-220` (the caller's own record) | closed |
| T-30-45 | 06 | Repudiation | low | mitigate | Overtaken by D-25: there is no line left to keep out of the words. What a yes stores is still exactly what was shown (T-30-16, T-30-76) | closed (overtaken by D-25) |
| T-30-46 | 07 | Tampering | medium | mitigate | `early-user-server.ts:217`, `reader.ts:343-346` (`heldForGood`). Test `reader.test.ts:1003-1046`. The three specs (`e2e/pricing-early.spec.ts:310`, `e2e/early-user-strip.spec.ts:145`, `e2e/your-plan-early.spec.ts:176`) were read, not run (W-3) | closed |
| T-30-47 | 06 | Denial of service | low | accept | Overtaken by D-25: the action is gone, so there is nothing left to accept. `ownership.test.ts:228-229` holds seven actions and none whose name speaks of selling | closed (overtaken by D-25) |
| T-30-48 | 06 | Spoofing | medium | mitigate | Overtaken by D-25. The seven actions that remain each ask who is calling first: `ownership.test.ts:220-256` | closed (overtaken by D-25) |
| T-30-49 | 07 | Tampering | medium | mitigate | `lib/pricing/pricing-model.test.ts:245-273` (the four cases of a shaper paying for GOOD) | closed |
| T-30-50 | 08 | Tampering | medium | mitigate | `components/billing/phase30-words.test.ts:460-489`; it passed in this audit's run | closed |
| T-30-51 | 08 | Information disclosure | high | mitigate | Every page in the phase folder and the to-do were searched for the shapes of a Stripe key, a signing value, a database address, a Stripe address, and customer, plan, price, session, bill, account and Clerk ids: none. The only email address is support@. No page names the committer, and no street-address or postcode shape is on any page. The words page names no seller (`phase30-words.test.ts:637`) | closed |
| T-30-52 | 08 | Information disclosure | low | mitigate | `e2e/prod/terms-day.spec.ts:91` (with a control), read, not run (W-3); `lib/legal/wiring.test.ts:183-212` holds the same from the source | closed |
| T-30-53 | 08 | Denial of service | medium | mitigate | `next.config.ts:26`, `lib/legal/wiring.test.ts:92`; `e2e/prod/terms-day.spec.ts:68` read, not run (W-3); the first preview deploy is named as the last proof on the to-do, `:87-89` | closed |
| T-30-54 | 08 | Information disclosure | high | mitigate | Overtaken by D-25: the built-site spec was removed with the settings, and nothing is left for a browser's files to carry. `no-seller-source.test.ts:177` reads every folder for either name | closed (overtaken by D-25) |
| T-30-55 | 08 | Denial of service | low | mitigate | The to-do `:237-241` names both words pages and their switches as an agent's step in the same commit as the new date | closed |
| T-30-56 | 05 | Elevation of privilege | high | mitigate | `move-plan.ts:145-147` (`launchHeld`), `:201`. Tests `move-plan.test.ts:873-1007` (no row, a row with no grant, an ended grant; a launch moment still ahead stops it just the same) | closed |
| T-30-57 | 05 | Denial of service | high | mitigate | The mark script `:322` (the moment and the endings in one batch), `early-users-plan.ts:761-764` (the read-back fails on an old-tag plan with no end date or one that ends at another instant). Tests `early-users-plan.test.ts:599-621` (one millisecond either side, on the real reader) | closed |
| T-30-58 | 05 | Tampering | low | accept | AR-30-02 | closed (accepted) |
| T-30-60 | 09 | Information disclosure | high | mitigate | Plan 30-09 is a sitting with the founder that has not happened; its record does not exist yet. Today the walk sheet and the to-do hold lines to paste and no key, id, link, name or address (the search of T-30-51) | closed, January 1: 30-SITTING.md, sitting one |
| T-30-61 | 09 | Tampering | medium | mitigate | Not happened. The plan keeps the catalogue's writing run, every link, every card and every press on Stripe's pages for the founder; `scripts/stripe-test-checkout.ts:966-974` still refuses every live key | closed, January 1: 30-SITTING.md, sitting one |
| T-30-62 | 09 | Elevation of privilege | high | mitigate | Not happened. What is in place: the mark script refuses a key and a database that do not belong together (T-30-12), and the practice option is refused beside the production option (T-30-74) | closed, January 1: 30-SITTING.md, sitting one |
| T-30-63 | 09 | Elevation of privilege | medium | accept | AR-30-03, with a look that has not happened yet: a price changed on Link's own page. The app's part is built (T-30-22, T-30-28) | accepted (AR-30-03). The sittings never changed a price on Link's own page; the look with real money is on 32-GO-LIVE.md |
| T-30-64 | 09 | Denial of service | medium | mitigate | Not happened. What is in place: the read-back's own line for the site owner's plan, and a run that fails when the count changes (T-30-19) | closed, January 1: 30-SITTING.md, sitting one |
| T-30-65 | 11 | Tampering | high | mitigate | `checkout.ts:257-277` (the first payment's moment at `:269` is the offer's own, from the record), `first-payment.ts:49-58`; no argument of `startCheckout` reaches it (`ownership.test.ts:262`). The zone is cleaned at `billing.ts:290-292` and goes only to the day's formatter, which falls back for a name it does not know (`plan-view.ts:299-317`, `founding.ts:180-192`). Tests `checkout.test.ts:1163-1293`, `:1333`, `first-payment-later.test.ts:159-180` | closed |
| T-30-66 | 11 | Elevation of privilege | high | mitigate | `plan-state.ts:314-334`. Tests `plan-state.test.ts:577-815` (the table of every other state). The plan said one caller; since plan 30-12 the rule has three more doors, each named and held to one call by `plan-state.test.ts:819-860` (the checkout's look, the read's ending, the move up's standing) | closed |
| T-30-67 | 11 | Tampering | high | mitigate | `first-payment.ts:32` (two hours), `:56-58` (rounded up to the second), `:81-97`; `checkout.ts:512-514` (`not-yet`). Tests `checkout.test.ts:1343-1406`, `first-payment-later.test.ts:116-126`. Whether Stripe really bills at that second is the second sitting's to see (T-30-84) | closed |
| T-30-68 | 11 | Repudiation | medium | mitigate | `checkout.ts:555-564`. Tests `first-payment-later.test.ts:97`, `:132`, `:159`; the sentences are on `30-WORDS.md`, held by `phase30-words.test.ts:600-627` | closed |
| T-30-69 | 11 | Denial of service | medium | mitigate | `plan-state.ts:373` (a plan waiting for its first payment is paid up to that payment's own moment), `reader.ts:192-210`. Tests `first-payment-later.test.ts:245-254` | closed |
| T-30-70 | 12 | Tampering | high | mitigate | `sync.ts:226-234` (only two live plans, both bought in the free month and not yet charged, one top and one lower, and nothing paid on the lower one's bill), `plan-state.ts:341-345`. No action takes a plan's id: `ownership.test.ts:220-267`. Tests `sync.test.ts:1183-1310` | closed |
| T-30-71 | 12 | Tampering | high | mitigate | `checkout.ts:484-490`, `:533-540` (a second page only beside exactly one unpaid early GOOD plan); `sync.ts:276-297` (ended, then judged by Stripe's list after the attempt), `:347`; `webhook.ts:238-241` (500, so Stripe sends the message again). Tests `first-payment-later.test.ts:438-484`, `sync.test.ts:1314-1451`, `webhook.test.ts:437-485` | closed |
| T-30-72 | 12 | Elevation of privilege | high | mitigate | `move-up.ts:184` (`not-charged`: never offered or sent to Stripe's move-up page). Tests `every-door.test.ts:480-600` | closed |
| T-30-73 | 12 | Repudiation | medium | mitigate | `early-user-copy.ts:159-166` (said only when the plan stops no later than its first payment), `plan-change.ts` (`planChangesOf`, the same rule for the founder's note). Tests `first-payment-later.test.ts:691-737`. Reading Stripe's own end back is the second sitting's (W-2) | closed |
| T-30-74 | 12 | Elevation of privilege | high | mitigate | `early-users-plan.ts:280` (refused by name beside the production option, before anything is read), `:412` (and again in the verdict). Tests `early-users-plan.test.ts:1024-1033` | closed |
| T-30-75 | 13 | Information disclosure | high | mitigate | As T-30-37: the read, the action and both settings are deleted, nothing outside `.planning` names them, and `no-seller-source.test.ts:152-192` fails if either returns. No real name or address was met anywhere in this audit | closed |
| T-30-76 | 13 | Repudiation | medium | mitigate | `billing-copy.ts:165`, `:240-242` (the copy-by-email line is part of the stored text). Tests `no-seller-source.test.ts:313-326` (exactly once in every window, and in every version) | closed |
| T-30-77 | 13 | Denial of service | medium | mitigate | Nothing in `components/billing/agreement-window.tsx` asks for a seller's line before it draws its box (`no-seller-source.test.ts:187`). The browser rows that tick the box the moment the window opens were not run (W-3) | closed |
| T-30-78 | 13 | Tampering | low | mitigate | `billing-stand-in.test.ts:166-287` (each choice is a record read by the reader's own rules), `:292-491` (the ten early ones) | closed |
| T-30-79 | 14 | Information disclosure | high | mitigate | Checked today for the two pages plan 30-14 has written, the walk sheet and the to-do: no key, signing value, database address, link, id, name or address (the search of T-30-51). The gate's own record is still to be written | closed, January 1: 30-GATE.md, `GATE: passed` |
| T-30-80 | 14 | Elevation of privilege | high | mitigate | The gate has not run. This audit listed, read and named no settings file, so it cannot say whether the founder's file is in the folder | closed, January 1: 30-GATE.md, `GATE: passed` |
| T-30-81 | 14 | Repudiation | medium | mitigate | The gate has not run | closed, January 1: 30-GATE.md, `GATE: passed` |
| T-30-82 | 14 | Tampering | medium | mitigate | The gate has not run | closed, January 1: 30-GATE.md, `GATE: passed` |
| T-30-83 | 15 | Information disclosure | high | mitigate | Plan 30-15 is the second sitting, not happened; its record does not exist yet | closed, January 1: 30-SITTING.md, sitting two |
| T-30-84 | 15 | Tampering | high | mitigate | Not happened. The code's side is closed (T-30-67); what only Stripe can show is the time on each first bill | closed, January 1: 30-SITTING.md, sitting two |
| T-30-85 | 15 | Elevation of privilege | high | mitigate | Not happened. In place as for T-30-62 | closed, January 1: 30-SITTING.md, sitting two |
| T-30-86 | 15 | Denial of service | medium | mitigate | Not happened. In place as for T-30-64 | closed, January 1: 30-SITTING.md, sitting two |
| T-30-SC | all | Tampering | high | mitigate | `git diff 35493497^ 52bf2204 -- package.json package-lock.json` is empty across the phase's commits | closed |

*Status: open · closed · waiting · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

**Counts:** 86 threats. 73 closed: 64 with the safeguard found in the code, 7 overtaken by D-25 (T-30-37, -38, -39, -45, -47, -48, -54) and 2 accepted (T-30-42, T-30-58). 0 open. 13 waiting: seven high (T-30-60, -62, -79, -80, -83, -84, -85) and six medium (T-30-61, -63, -64, -81, -82, -86). No plan names a T-30-59.

---

## Waiting: what will settle each

None of these is a safeguard missing from code that is built. Each is about something that has not happened yet.

| # | Threats | Severity | What is in place today | What settles it |
|---|---------|----------|------------------------|-----------------|
| W-1 | T-30-60, -61, -62, -63, -64 (plan 30-09, the first sitting) | high, medium, high, medium, medium | The walk sheet for the sitting; the marking script's refusals; the catalogue check; the app's own part of the Link question (T-30-22, T-30-28) | The founder's sitting with test money. Afterwards: its record holds counts, prices and days only, with the scratch script deleted (the search of T-30-51 run again finds nothing); no command in it carries the production option; the read-back's line for the site owner's plan is quoted before and after and agrees; Link's own page was looked at, and what it lets a shaper change is written down |
| W-2 | T-30-83, -84, -85, -86 (plan 30-15, the second sitting) | high, high, high, medium | The code's side of the first payment (T-30-65 to T-30-73) and its unit tests | The second sitting. Each first bill's time is read from Stripe and written beside the moment the free month ended: a bill before that moment is an open item marked high. Stripe's own end date for a plan cancelled before its first payment is read back (T-30-73). What Stripe reports about a plan before its first payment is seen for the first time (30-REVIEW IN-01, IN-02; UF-8). The site owner's line agrees with the one quoted before the first sitting. The record is searched as in W-1 |
| W-3 | T-30-79, -80, -81, -82 (plan 30-14, the gate, Tasks 2 and 3) | high, high, medium, medium | The walk sheet and the to-do are written and clean. The browser specs this register leans on exist and were read here, not run | The gate runs: the whole unit suite, types, lint, every phase spec on three devices, a production build and the built-site specs, each with its own exit line read in its own call and anything unfinished written NOT RUN; failures handed back, not edited away. Task 3 starts only once the founder says his file is not in the folder. The gate's record is searched as in W-1. The specs that the rows above mark "read, not run" must be among those that pass: `e2e/prod/billing-stand-in.spec.ts`, `e2e/prod/terms-day.spec.ts`, `e2e/pricing-early.spec.ts`, `e2e/early-user-strip.spec.ts`, `e2e/your-plan-early.spec.ts`, `e2e/early-window.spec.ts` |
| carried | Phase 29's W-1 (T-29-41), now with this phase's migration | high | `30-01-SUMMARY.md:69` and the to-do both open with the step and its read-back. The new code names the two new columns on every signed-in page load | The founder runs the migrations on production BEFORE this branch is next pushed: one run applies 0023 and 0024. The read-back shows `(19 of 19 columns)`, `(11 of 11 columns)` and two more migrations recorded. No agent types it |

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-30-01 | T-30-42 | Start Paying Now and See Plans only ask for the window or open the pricing page. Checked against the code: the server decides every purchase again, whatever a page drew (T-30-06, T-30-07, T-30-18) | the founder, via plan approval (plan 30-07's register) | 2026-12-30 |
| AR-30-02 | T-30-58 | The two marking scripts could meet if run in the same second. One person runs both by hand, in the order the to-do gives, and the hand-marks script reads the record just before it writes. Since plan 30-05 that script writes nothing from a hand mark once a launch moment is held, which narrows it further | the founder, via plan approval (plan 30-05's register) | 2026-12-30 |
| AR-30-03 | T-30-63 | A price changed on Link's own page cannot be closed from the app. The app's part: such a plan cannot move up from the app and the founder is told once. Still to do: the look at the first sitting, and again with real money in Phase 32 | the founder, via plan approval (plan 30-09's register); the look itself waits (W-1) | 2026-12-30 |
| AR-30-04 | D-24 (no threat id) | An early user can hold the EPIC plan with nothing paid: from the day they buy it in the free month to the free month's end, and then, with a card that fails, through the same 14 days any failed card gets. They can also cancel before the first payment and keep it until that day. Once for each account, and only for accounts made before launch: a deleted account that signs up again is not an early user. The founder was told and ruled on both ("epic right away"; "both defaults are good"), 30-CONTEXT.md D-24 | the founder, 2026-12-29 | 2026-12-29 |

T-30-47 was an accepted risk in plan 30-06's register. The action it was about no longer exists, so nothing is accepted for it.

*Accepted risks do not resurface in future audit runs.*

### Review notes (30-REVIEW.md, with its "Fixes")

| Note | What it is | Where it stands |
|------|------------|-----------------|
| CR-01 | The lower plan's ending was judged by whether the request threw, not by what Stripe then held | Fixed (`1bffeb7e`, `c5fde038`): judged by Stripe's list after the attempt, `sync.ts:284-288`; a plan still live makes the webhook answer 500 so Stripe sends the message again, `webhook.ts:238-241`. Tests pass. See UF-6 for what that answer can and cannot be made to do |
| WR-01 | A plan paid for before launch and renewing inside the free month was once read as waiting for its first payment | Fixed (`88e3dccb`, `c270c8bd`): the price is part of the rule, `plan-change.ts:192-204`. Tests `reader.test.ts:1152-1211` |
| IN-01, IN-02 | What Stripe really reports about a plan and its bill before a first payment has not been seen | Waits for the second sitting (W-2). The rule that opens such a plan reads neither. The one place a bill is read (may the lower plan give way) fails shut: a bill Stripe calls paid leaves both plans alone and the shaper is told they have a plan |
| IN-03 | A launch on the 28th, 29th or 30th of January gives a free month that ends on the last day of February | By design. It is a date to stay away from, not a safeguard |

---

## New surface with no threat id (unregistered flags)

None blocks. UF-1 to UF-3 are the plans' own summaries' flags. UF-4 to UF-9 were found by this audit; each has its
severity, what could happen, and the smallest change that would close it.

| # | Where | What could happen | Severity | Smallest fix, or where it stands |
|---|-------|-------------------|----------|----------------------------------|
| UF-1 | `billing.ts` (the stand-in for a move up), flagged by 30-04-SUMMARY | The browser suite's pretend shaper is read by its pretend tier when it asks to move up | none on the live site | A test-only road: dead in a production build and for any caller with a session (T-30-17) |
| UF-2 | `next.config.ts:26`, `components/billing/agreement-window.tsx:602`, flagged by 30-06-SUMMARY | The Terms file is packed with every route and read on every page; the window opens the Terms in a new tab | low | Maps to T-30-32, -33 and -34. The third thing flagged there, the action that answered who is selling, is gone (D-25) |
| UF-3 | `lib/db/queries.ts` (`readPaidPlanFacts`), `early-user-server.ts:229-283`, flagged by 30-07-SUMMARY | One more read of the caller's own record for the pricing page, and a reminder strip in the free month's last week | low | Maps to T-30-40, -41 and -44. The caller's own record only, and one fixed log line when it cannot be read |
| UF-4 | `billing.ts:290-292`, `checkout.ts:506-509`, `:555-564` | The time zone a browser names now also decides how the DAY of a first payment is written in the words stored with a yes. A buyer who sends a far-off zone and the matching version has a yes on record that names a day one later (or earlier) than the day in California. The moment Stripe charges does not move. They could later say they were charged a day before the day they agreed to. Tried here with 43 odd values through the action's own cleaner: none made the server throw, and only two days were ever written. Bare offsets such as `+14` pass the cleaner and are zones the server knows. The zone is never logged | low | Take only names from the server's own list of zones (`Intl.supportedValuesOf("timeZone")`, plus `UTC`): that drops the bare offsets. One real zone is still 14 hours ahead of UTC, so a day's spread stays by nature. Stripe's own record of the first payment's moment settles any argument. Same standing as Phase 29's UF-6 |
| UF-5 | `checkout.ts:140`, `:275`; the six move-up setups | Half price is decided when the page is made, and Stripe's page stays open for 31 minutes. A page made in the last minute of the 60 days can still be paid at half price half an hour after they end. A move-up page opened just before the end can likewise be confirmed just after | low | None needed. If wanted: stop offering half price once fewer than 31 minutes of the 60 days are left, one comparison in `founders-guard.ts` (`foundersOfferAt`) |
| UF-6 | `webhook.ts:238-241`, `sync.ts:276-297` | The 500 answer that makes Stripe send a message again. An outsider cannot reach it: a message with no good signature is turned away with 400 before anything is read. An account stuck with a lower plan Stripe will not end gets 500 for its own customer's messages only, each costing two list reads and one try at ending the plan, at Stripe's own slowing pace, and only until the lower plan's first payment comes (after that the rule no longer picks it and the answer is 200). The founder is told once, with the day both plans will be charged. The shaper's own road to a read is limited to 30 in ten minutes | low | None needed. To know: if that day comes with both plans still live, both are charged, and ending one by hand before then is the founder's. The two-plans note is that warning (T-30-71) |
| UF-7 | `lib/contact/plan-notice.ts` | The founder's note now carries the price a plan charges, the time of a first payment, and whether a plan was cancelled before it, beside the name, email and customer id it always had. T-30-23 promised "a price and nothing else" | low | None needed: still to support@ only, from the live site only, never logged. For the privacy page's rewrite in Phase 31, with Phase 29's UF-2 |
| UF-8 | `plan-state.ts:341-345`, `sync.ts:226-234` (30-REVIEW IN-01, IN-02) | Nobody has yet seen what Stripe reports about a plan's bill before its first payment. If Stripe shows a paid bill of zero there, the door that lets EPIC take the place of an unpaid GOOD plan stays shut | low | Fails shut: the shaper is told they have a plan and nothing is sold twice. The second sitting sees it (W-2) |
| UF-9 | `reader.ts:343-346` | "Held for good" is any account with a top-tier plan given with no end date, whatever its source, not only the site owner's. After the launch run that is his alone, because every old-tag plan is given an end. A plan given by hand later with no end date would make that account one that is sold nothing | none (it fails toward never charging) | None needed. To know before giving anyone a plan with no end date |

---

## What was tried beyond the register

Each of these was an attempt to get something the app should not give. None succeeded.

| # | Tried | What happened |
|---|-------|---------------|
| 1 | A browser choosing its own price or plan: naming a founders' price by its key; a normal plan with the early words' version, and the reverse; pressing as an account with no launch moment, before launch, and after the 60 days | An unknown plan, or the server's own words back with nothing stored, or the usual price. The price is always the server's, from its own read of the record (`checkout.ts:494-509`; tests `checkout.test.ts:75`, `:730-1000`, `every-door.test.ts:867-956`) |
| 2 | A browser choosing its own date | No argument of any action carries a moment. The first payment's moment is worked out from the record and the server's clock, and the version a browser sends cannot move it (T-30-65) |
| 3 | A browser choosing its own account | Every action takes the session's own id first. None has an argument for an account, a customer or a plan (`ownership.test.ts:220-267`) |
| 4 | A browser choosing its own time zone | See UF-4. Checked by a pattern, 64 characters at most, handed only to the day's formatter, never able to throw, never logged. It can spell a day one off and nothing else |
| 5 | Making the 500 answer loop or flood | See UF-6. Signed messages only; one account's own messages only; ends by itself at the first payment's moment |
| 6 | Reaching a stand-in or a pretend shaper on the live site | Each of the six stand-in switches needs a build that is not a production build (the literal `NODE_ENV`) and a flag that is set only in `playwright.config.ts`; the billing one also needs a caller with no session (`lib/billing-stand-in-server.ts:28-33`). The two test pages are gated the same way (`app/test-stripe/page.tsx:36`, `app/test-your-plan/page.tsx:33`) |
| 7 | Either marking tool writing to production by accident | Without the production option a live Clerk key is refused before any connection; with it a test key is. The key and the database must be proved to belong together. Production's address comes only from a file the founder writes by hand and names himself. The practice option that brings a free month's end near is refused beside the production option, twice. A moment typed on production must be within 48 hours of now, and a move can only go later |
| 8 | Selling to the site owner's account | Refused at the checkout before the tick is even looked at, and at the move up; no early view, no price, no button that pays, no strip. The mark script's one statement that ends a plan names the old tag's source, so his is out of reach; a production run that finds no such plan stops; a run that changes the count fails. A record that cannot be read sells nothing to anyone |
| 9 | Finding an id, a key or a person's details in a log, a note, an error or what a browser receives | The phase added eleven log lines to the app, each a fixed sentence; the webhook's also names the kind of message and nothing of what was thrown. The scripts print counts and days. Notes go to support@ only. A browser receives dates, figures in cents and the words: no customer, plan or account id |
| 10 | The paid amount reaching a browser it should not | It is read for the caller's own record only. The one read of another owner's record (the Shop's logo) does not select it, and that record never leaves the server (`lib/db/shop-logo-queries.ts:38-88`) |
| 11 | Ending someone's paid plan by a forged press | No press ends a plan. Only a read of Stripe does, for the caller's own customer, and only the one shape T-30-70 allows |
| 12 | Moving the launch moment after plans are bought | The rule accepts a first payment later than the launch moment and no later than the free month's end, so a move to a later moment keeps a bought plan open. That shaper is then charged at the earlier moment, which is the day they agreed to; the to-do already says so and says to ask before typing the line |

---

## Carried notes (no threat id)

- **What was and was not run.** Nothing was run against Stripe, Clerk or a database. No settings file was read, listed
  or named. No browser suite was run: every browser spec quoted above was read, and its run is the gate's (W-3).
  Thirty-six unit files were run in one command on two workers (the billing, entitlements, legal-wiring, pricing,
  words and source tests of the phase): 36 files and 3,936 tests passed, exit 0. That includes the nine tests the
  code review said would fail until plan 30-13 landed. One throwaway script was run from a scratch folder outside the
  repository, for UF-4. Nothing in the repository was changed, and nothing was committed.
- **The seller's line (D-25) left nothing behind.** Outside `.planning` no file names either old setting, the old
  line, the action or the removed files. The two old settings may still exist in Vercel: the to-do tells the founder
  to delete them there if they do. The planning pages name the settings only as history. The values the suite once
  used were made up. No real name or address was met in this audit. The public Terms and Privacy pages do name the
  seller, on purpose; they are not part of this phase's register.
- **A yes still stores exactly what was shown.** Both doors compare the version the browser sent with the version of
  the words the server would show this account now, and store the server's own text and price, never the browser's
  (`checkout.ts:509`, `:555-564`; `move-up.ts:562-595`). The copy-by-email line is in every window's stored text and
  version.
- **The words' version is a short mark, not a lock.** It is a plain checksum of the words (`billing-copy.ts:258`),
  as in Phase 29. It does not need to be more: the server never trusts it for what to store or charge, only for
  whether to send its own words back.
- **Phase 31's files were left alone**, as asked: the launch notice, the legal drafts and their date filler, the FAQ.
- **The gate for this phase is still ahead.** Until W-3 runs, "closed" in the rows marked "read, not run" means the
  safeguard is in the code and its unit tests pass, and the browser's own proof has not been seen by this audit.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-30 | 86 | 73 | 0 open, 13 waiting (W-1 to W-3), and Phase 29's W-1 carried | gsd-security-auditor (Fable), at `52bf2204` |
| 2027-01-01 | the 13 that waited | 12, and T-30-63 accepted | 0 open, 0 waiting; the production migrations still carried | the orchestrator, from 30-GATE.md and 30-SITTING.md |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] The thirteen waiting threats settled, January 1, 2027 (W-1 the first sitting, W-2 the second sitting, W-3 the gate)
- [ ] Production has migrations 0023 and 0024 (carried from Phase 29's W-1)
- [ ] `status: verified` set in frontmatter

**Approval:** pending. Nothing that is built is missing a safeguard. Not verified until both sittings are recorded, the gate has run, and production has both migrations.
