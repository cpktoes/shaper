---
phase: 24-stripe-confirmed-and-set-up-in-test-mode
reviewed: 2026-12-22T02:21:41Z
depth: standard
files_reviewed: 13
files_reviewed_list:
  - lib/billing/stripe-catalog.ts
  - lib/billing/portal-configs.ts
  - lib/billing/founders-guard.ts
  - lib/billing/test-checkout.ts
  - lib/billing/stripe-catalog.test.ts
  - lib/billing/portal-configs.test.ts
  - lib/billing/founders-guard.test.ts
  - lib/billing/test-checkout.test.ts
  - lib/billing/stripe-isolation.test.ts
  - scripts/stripe-catalog.ts
  - scripts/stripe-test-checkout.ts
  - package.json
  - lib/shop/shop-source.test.ts
findings:
  critical: 0
  warning: 9
  info: 6
  total: 15
fixed: 7
fixed_findings:
  WR-04: b54be142
  WR-05: 596adae8
  WR-06: bb64754d
  WR-07: a6b1abf2
  WR-08: 71007587
  WR-09: 00515d53
  IN-01: 174fb7c8
deferred_to_todos:
  - WR-01
  - WR-02
  - WR-03
left_open:
  - IN-02
  - IN-03
  - IN-04
  - IN-05
  - IN-06
status: partially_fixed
---

# Phase 24: Code Review Report

**Reviewed:** 2026-12-22T02:21:41Z
**Depth:** standard
**Files Reviewed:** 13
**Status:** partially_fixed (7 of 15 fixed; WR-01, WR-02 and WR-03 deferred to to-dos; IN-02 to IN-06 left open)

## Summary

Reviewed against the phase's start (`a74b3263..HEAD`): the price list, the two portal setups, the founders' rule and the test-checkout data under `lib/billing/`, their five test files, the two scripts, the `stripe` pin and the one-line change to the Shop's package list. `npx vitest run lib/billing` passes (5 files, 548 tests) and `npx tsc --noEmit` exits 0. Nothing that talks to Stripe or Vercel was run, and no settings file was read.

What holds up, checked line by line:

- **The eight prices and their lookup keys are right.** 600 / 4800 / 1500 / 12000 cents and exactly half for the founders' four, each on the right product, tax added on top, `txcd_10103000`, US dollars.
- **A live key cannot get through by accident.** The key is judged by an allow-list of five beginnings before Stripe's library is loaded; a live key without `--live` and `--live` with a test key are both refused before any request; `--check` returns before any write; the test tool refuses every live key and refuses `--live` by name; every object Stripe hands back is checked for the wrong mode.
- **The key is not printed, logged or written** on any path that handles it: only its kind and mode are printed, and Stripe's own error text goes through `redactStripeKeys`. (One exception that does not involve the key variable itself is WR-04.)
- **The catalogue script changes nothing on a second run** for everything it compares, and never edits or deletes a price.
- The `stripe` package is pinned exactly (23.4.0) with a matching lockfile entry, and no page, component, `proxy.ts` or `next.config.ts` imports it.

There are **no critical findings**: no page uses billing yet, and nothing here can charge a real card or touch the live site. The nine warnings are about what this code will do when Phases 29, 30 and 32 lean on it, and three of them are about money:

1. **WR-01** — the founders' rule sends a founding shaper who is on the normal High price to the normal portal setup, where the Low tier costs $6, although the same rule says that account is owed the Low tier at $3. Its own comment says this cannot happen.
2. **WR-02** — replacing a price takes the lookup key away from the price existing plans are on, and every later phase reads a plan by its lookup key.
3. **WR-03** — neither script checks which Stripe account its key belongs to, and the catalogue script is built to be run with a live key.

**The two known items.** Neither is made worse by the code, with one thing to know about each:

- *A change of plan bills nothing on the day* (`create_prorations`, `lib/billing/portal-configs.ts:83`). Not made worse. But the catalogue script treats any other value as a fault and puts `create_prorations` back on its next run (`portal-configs.ts:294`, printed as "how a change of plan is charged"). So the fix for that to-do has to be made in this file: a change tried in Stripe's dashboard will be undone by the next catalogue run. The comment on line 82 ("is charged or credited for the part of the period that is left") also says more than the sandbox showed.
- *The founders' setup keeps offering the founders' High prices after the 60 days.* Not made worse. WR-01 is its mirror image, and one extra portal setup would close both.

## Warnings

### WR-01: A founding shaper on the normal High price is shown the Low tier at full price

**Status: DEFERRED.** A decision recorded as a to-do by the orchestrator; not changed here.

**File:** `lib/billing/founders-guard.ts:100`, `lib/billing/founders-guard.ts:112-124` (pinned by `lib/billing/founders-guard.test.ts:275-281`)

**Issue:** The two rules in this file disagree about the same account. After the first 60 days a founding shaper has the `low-only` offer. `offeredLookupKey` then gives the High tier at the normal price (`high_month`, $15) and the Low tier at the founders' price (`founders_low_month`, $3). But `portalSetForLookupKey` picks the portal setup from the price the plan is on and nothing else, so a founding shaper who took `high_month` opens the **normal** setup, which lists the Low tier only at `low_month` ($6) and `low_year` ($48).

Confirmed by running the two functions: `offeredLookupKey({ foundersOffer: "low-only", tier: "high", interval: "month" })` gives `high_month`; `portalSetForLookupKey("high_month")` gives `normal`; that setup's Low-tier prices are `low_month`, `low_year`; and for the same account `offeredLookupKey({ ..., tier: "low" })` gives `founders_low_month`.

The comment on `portalSetForLookupKey` (lines 116-119) says "a founding shaper changing plan is never shown a normal price". That is true only while the plan is on a founders' price. The test at `founders-guard.test.ts:275` ("the setup follows the price offered") locks the behaviour in.

**Failure scenario:** Day 70 after launch. A founding shaper on `founders_low_month` moves up to the High tier and pays $15. Two months later they open the portal to go back to the Low tier. The portal offers $6 a month or $48 a year, waits for the period's end, and lands the plan on `low_month`. From then on the plan is on a normal price, so the normal setup opens every time, and the $3 price FOUND-02 and FOUND-04 promise (their plan never lapsed) cannot be reached in the portal at all. They pay double for as long as they stay.

Not recorded: section 9 of `24-STRIPE-ANSWERS.md` covers only the opposite direction (the founders' High prices still offered after day 60).

**Fix:** Stripe allows one price per product and billing period in a setup, so a third setup is legal and closes this and the known 60-day item together: `founders-low` listing `founders_low_month`, `founders_low_year`, `high_month`, `high_year`. Then let the setup follow the account's offer as well as the plan's price:

```ts
export type PortalSet = "normal" | "founders" | "founders-low";

export function portalSetFor(input: { foundersOffer: unknown; lookupKey: unknown }): PortalSet | null {
  if (!isCatalogueLookupKey(input.lookupKey)) return null;
  const offer = FOUNDERS_OFFERS.find((known) => known === input.foundersOffer);
  if (offer === undefined) return null;
  if (offer === "low-and-high") return "founders";
  if (offer === "low-only") return "founders-low"; // founders' Low, normal High, whichever the plan is on
  return isFoundersLookupKey(input.lookupKey) ? "founders" : "normal";
}
```

If that decision is left to Phase 30, then at least correct the comment on lines 116-119, add this case to "What Phase 30 must still decide" in `24-STRIPE-ANSWERS.md`, and add a test that names it, so Phase 29 does not build on a sentence that is not true.

### WR-02: Replacing a price leaves every plan already on the old one with no lookup key

**Status: DEFERRED.** A decision recorded as a to-do by the orchestrator; not changed here.

**File:** `lib/billing/stripe-catalog.ts:351-360`, `scripts/stripe-catalog.ts:225-256`

**Issue:** When a price differs from the catalogue, the script makes a new price with `transfer_lookup_key: true` and switches the old one off. Stripe then holds the old price with `lookup_key: null`. Plans that were bought on the old price stay on it. Everything written this phase, and everything later phases are told to build on, reads a plan by the lookup key of its price: `portalSetForLookupKey(null)` answers `null` (no portal setup), `summariseSubscription` reports `every price is a founders' price: no`, and "the lookup keys are the contract every later phase reads" (D-13). The script does this the same way with a live key, printing only one `replaced price …` line, and it does not look for plans on the price it is about to strip.

**Failure scenario:** After go-live, one of the open items in section 11 is settled the other way (tax inside the price for UK and EU buyers, or a different tax behaviour), or a price is raised. The founder changes the figure in `PRICES` and runs the script with `--live`. Every founding shaper already paying $3 is now on a price with no lookup key: the app cannot tell which tier they bought, cannot pick a portal setup for them, and a webhook that maps `lookup_key` to a tier drops them to Free.

**Fix:** Two parts.

1. Give later phases a way to read a plan that survives a replacement. The script already writes `metadata: { catalogue, tier, interval }` on every price (`scripts/stripe-catalog.ts:234`), and that stays on the old price. Add a pure reader in `lib/billing/stripe-catalog.ts` that identifies a price from its lookup key **or**, failing that, from that metadata, and have `portalSetForLookupKey`'s callers use it.
2. With a live key, refuse to replace a price unless told to by name:

```ts
// scripts/stripe-catalog.ts, before carrying out the plan
const replacements = cataloguePlan.actions.filter((action) => action.kind === "create-price" && action.replaces !== null);
if (live && replacements.length > 0 && !options.replacePrices) {
  for (const action of replacements) console.error(describeCatalogueAction(action));
  console.error("These prices may have paying shapers on them. Nothing was changed. Run again with --replace-prices to go ahead.");
  process.exitCode = 1;
  return;
}
```

### WR-03: Neither script checks which Stripe account the key belongs to

**Status: DEFERRED.** A decision recorded as a to-do by the orchestrator; not changed here.

**File:** `scripts/stripe-catalog.ts:336-354`, `scripts/stripe-test-checkout.ts:679-698`

**Issue:** The only things known about the key are its beginning and its mode. D-01 says the founder's Stripe login may hold more than one account and that Shaper Assistant's "money, tax and test data never mix with another business". A key copied while the dashboard's account switcher is on the other business is accepted, and the script then makes two products, eight prices and two portal setups there and ends with `catalogue as expected`. The wrong-mode guard cannot catch this: the mode is right, the account is wrong.

**Failure scenario:** Phase 32. The founder copies a live key with the dashboard showing his other business and runs the script with `--live`. Real products and prices are made in that business's live account; Shaper Assistant's own account stays empty, and the mistake shows only when the app's checkout finds no price.

**Fix:** Ask Stripe which account the key is for (`GET /v1/account`) straight after the key guard, print its id and name, and with a live key require the founder to name it:

```ts
const account = await stripe.accounts.retrieveCurrent();
console.log(`account: ${account.id} (${account.settings?.dashboard.display_name ?? "no name"})`);
if (live && account.id !== options.account) {
  console.error("A live run needs --account <the Shaper Assistant account id>, and it must match this key's account. Nothing was changed.");
  process.exitCode = 1;
  return;
}
```

The test tool should print the same `account:` line, so a test customer never lands in another business's sandbox unnoticed.

### WR-04: The catalogue script prints back whatever it was given as an option, a key included

**Status: FIXED in `b54be142`.** The refusal now goes through one shared rule, `repeatedBack` in `lib/billing/stripe-catalog.ts` (key-shaped text becomes `<key>`, one line, cut at 40 characters), which the test tool now uses too. `stripe-catalog.test.ts` pins that a key-shaped argument is never printed.

**File:** `lib/billing/stripe-catalog.ts:178-183` (printed at `scripts/stripe-catalog.ts:310`)

**Issue:** `readCatalogOptions` puts the unknown argument into its refusal word for word, and `main` prints it. The test tool does the right thing for the same case (`said()` at `lib/billing/test-checkout.ts:387-389` takes out anything shaped like a key and cuts it to 40 characters); the catalogue script, the one that is meant to be run with a live key, does not. Confirmed with a made-up value: `readCatalogOptions(["--key=sk_live_MADEUPVALUE1234"])` answers `Unknown option --key=sk_live_MADEUPVALUE1234. …`, while the test tool answers `Unknown command <key>.` for the same input.

**Failure scenario:** On go-live day the founder, told the script needs "his live key", types it after the script's name instead of setting it. The script's header promises "the key itself is never printed", and it prints the whole live key to the terminal and into any log or transcript that captures the output.

**Fix:**

```ts
const unknown = args.find((arg) => !KNOWN_OPTIONS.includes(arg));
if (unknown !== undefined) {
  const shown = redactStripeKeys(unknown).replace(/\s+/g, " ").slice(0, 40);
  return { status: "refused", reason: `Unknown option ${shown}. This script knows only ${KNOWN_OPTIONS.join(", ")}. Nothing was read or changed.` };
}
```

Add the case to `stripe-catalog.test.ts` beside the test tool's "never repeats anything shaped like a key in a refusal".

### WR-05: A portal setup's own sign-in page is neither switched off nor checked

**Status: FIXED in `596adae8`.** Both setups now send and compare `login_page` (off) and `customer_update` (off). The plan did not state a `customer_update` value; off is the most restrictive choice that still lets a shaper update their payment details (the card is `payment_method_update`, which stays on). `proration_behavior` is unchanged.

**File:** `lib/billing/portal-configs.ts:60-77`, `lib/billing/portal-configs.ts:112-136`, `lib/billing/portal-configs.ts:275-304`

**Issue:** Section 8 of `24-STRIPE-ANSWERS.md` concludes that the portal is no guard and that the server's choice of setup is "the only guard". Each Stripe portal setup can also have a hosted sign-in page (`login_page.enabled`), a web address where anybody who types a customer's email is let into **that** setup. The script does not send `login_page`, and `setupDifferences` does not compare it, so `--check` reports `catalogue as expected` whether it is on or off. The same is true of `customer_update` (a buyer editing their own address or tax id, which the Managed Payments checkout refuses) and of anything else not named in `PortalSetupParams`.

**Failure scenario:** Someone switches on the shareable link for the founders' setup in Stripe's dashboard (it is one toggle, offered on every setup). Any paying shaper on `low_month` who gets that address signs in with their own email and is offered $3, $24, $7.50 and $60, exactly what link 4 of the sandbox test showed. Every catalogue check still passes.

**Fix:** Send it and compare it:

```ts
// PortalSetupParams
login_page: { enabled: boolean };
// portalSetupParams
login_page: { enabled: false },
// ObservedPortalSetup + observedPortalSetup
loginPage: found.login_page.enabled,
// setupDifferences
if (found.loginPage) differences.push("its own sign-in page is switched on");
```

and do the same for `features.customer_update.enabled`.

### WR-06: The read-back passes a price whose money can differ from the catalogue

**Status: FIXED in `bb64754d`.** Each price read back carries its other currencies, usage type and billing scheme, and any difference from none / licensed / per_unit replaces the price. The three price lists ask for `currency_options` by name (`PRICE_LIST_EXPAND`). `transform_quantity` is not compared (not in the requested scope).

**File:** `lib/billing/stripe-catalog.ts:217-229`, `lib/billing/stripe-catalog.ts:271-288`, `scripts/stripe-catalog.ts:95-109`

**Issue:** `priceDifferences` compares the amount, the currency, the period, the product and the tax behaviour. It does not look at `currency_options` (a fixed amount in pounds or euros, which Stripe lets anyone add to an existing price), `recurring.usage_type` (metered), `billing_scheme` (tiered) or `transform_quantity`, and `observedPrice` does not carry them. The header of the script says a run "can never report success on a catalogue that does not match".

**Failure scenario:** Stripe's reply to question 10 suggests per-currency prices for UK and EU buyers (section 11). Someone adds "£2.00" to `founders_low_month` in the dashboard to try it. From then on a UK buyer is charged the hand-typed figure, and `--check` keeps printing `prices: 8 of 8 as expected`.

**Fix:** Carry the fields across and treat any of them as a difference:

```ts
// ObservedPrice
otherCurrencies: string[];      // Object.keys(price.currency_options ?? {}) minus the price's own currency (ask for it with expand)
usageType: string | null;       // price.recurring?.usage_type
billingScheme: string;          // price.billing_scheme
// priceDifferences
if (found.otherCurrencies.length > 0) differences.push(`its own amounts in ${found.otherCurrencies.join(", ")}`);
if (found.usageType !== null && found.usageType !== "licensed") differences.push("billed by use, not a flat price");
if (found.billingScheme !== "per_unit") differences.push("a tiered price");
```

`currency_options` is left out of Stripe's answer unless asked for, like the portal's price list was, so the two `prices.list` calls need `expand: ["data.currency_options"]`.

### WR-07: The test that keeps Stripe out of pages only sees a direct import

**Status: FIXED in `a6b1abf2`.** Back-tick imports are seen; every code file at the repository root is walked; a new rule fails any file outside `lib/billing/` and `scripts/stripe-*.ts` that imports a billing file which itself imports Stripe. The `server-only` suggestion in the Fix section was not taken (the simpler rule the founder's brief allowed was used instead).

**File:** `lib/billing/stripe-isolation.test.ts:119-126`, `lib/billing/stripe-isolation.test.ts:88-98`, `lib/billing/stripe-isolation.test.ts:25`

**Issue:** The rule lets every file under `lib/billing/` import Stripe's library, and says so on purpose "so the phases that add checkout, the portal and the webhook under lib/billing/ never need to edit this test". But nothing stops a page or a browser component from importing such a file. The failure sentence promises "no page, no component and nothing that runs on every request can reach Stripe or its key", and the rule proves only that none imports the package by name. Two smaller holes in the same walk: an import written with a back-tick string (`` import(`stripe`) ``, `` require(`stripe`) ``) is not seen by `specifiersOf`, and of the files at the repository's root only `proxy.ts` and `next.config.ts` are read (a later `instrumentation.ts` would not be).

**Failure scenario:** Phase 29 adds `lib/billing/stripe-client.ts`, which imports `stripe` and reads the key. A `"use client"` pricing button imports a helper from it. This test stays green, and the first sign is a build that pulls Stripe's server library toward the browser, or a key read in the wrong place.

**Fix:** Add a second rule now, while it is cheap: a file under `lib/billing/` that imports `stripe` must also import `server-only`, and no file under `components/` or with `"use client"` may import a `lib/billing/` file that is not in `PURE_BILLING_MODULES`.

```ts
function serverOnlyViolation(path: string, source: string): string | null {
  if (!path.startsWith(STRIPE_IMPORTER_FOLDER) || path.endsWith(".test.ts") || !importsStripe(source)) return null;
  return specifiersOf(source).includes("server-only") ? null : `${path} imports stripe without importing server-only.`;
}
```

Add `` ` `` to the quote classes of the dynamic-import and `require` patterns, and walk every `*.ts` / `*.mjs` at the root instead of two named files.

### WR-08: The script's lines call cents "usd"

**Status: FIXED in `71007587`.** The three lines (and the "replaced price" line's old amount) now read as dollars, for example `made price high_year $120.00 a year`, through `dollars` and `priceInDollars` in `lib/billing/stripe-catalog.ts`.

**File:** `lib/billing/stripe-catalog.ts:398`, `scripts/stripe-catalog.ts:240`, `scripts/stripe-catalog.ts:321`

**Issue:** Three lines print the amount in cents followed by the currency: `missing: price high_year (12000 usd per year on shaper_high)`, `made price high_year 12000 usd per year`, and `--describe`'s `price low_month: shaper_low, 600 usd per month`. The same file says "cents" correctly in `priceDifferences` and `priceInWords`, and the test tool prints `48.00 usd (4800)`. These are the lines the founder reads as proof of what was made, and the project's rule is that he is not a developer.

**Failure scenario:** On the live run the founder reads "made price high_year 12000 usd per year" for a $120 price. Either he stops the go-live to find out why the price is a hundred times too high, or he learns that the figures on these lines are not to be read, which is worse on the day one of them is wrong.

**Fix:** Print dollars with the raw figure beside them, the way the test tool does:

```ts
const inDollars = (cents: number) => `$${(cents / 100).toFixed(2)} (${cents} cents)`;
// `missing: price high_year ($120.00 (12000 cents) per year on shaper_high)`
```

### WR-09: `read` reports the bank's extra check from the customer's newest charge, not from this checkout

**Status: FIXED in `00515d53`, needs one real sandbox read-back to confirm.** `read` follows the checkout's own invoice to its one paid payment to that payment's charge (`ownPaymentOf`, `ownChargeOf`, `bankCheckLine` in `lib/billing/test-checkout.ts`, tested). It relies on Stripe filling the session's `invoice` field on a subscription checkout; if it does not, the line says "not readable here" and why.

**File:** `scripts/stripe-test-checkout.ts:364-375`

**Issue:** The 3D Secure result is taken from `stripe.charges.list({ customer, limit: 3 }).data[0]`, the newest charge the customer has, whatever it was for. It is right only while the checkout's own payment is the customer's latest charge. The line it prints is filed as the proof for SC2.

**Failure scenario:** Case C (`high_month`, the card that always asks for the check) renews on 2027-01-21. Its renewal is tried with nobody at the screen. Anyone who reads checkout C back after that, for instance during the California repeat in January, gets the renewal's charge: `bank's extra check: not readable here` for a checkout whose record says `authenticated`. The same happens to the founding shaper's customer once the waiting items from the portal test are billed.

**Fix:** Follow the checkout to its own payment: read the session with `expand: ["invoice.payments.data.payment.payment_intent.latest_charge"]` (or list charges for the session's own payment intent) and take the result from that charge; if it cannot be reached, say "not readable here" and name the charge that was looked at.

## Info

### IN-01: The test tool has its own copy of the portal reader, with the fault that was fixed in the other script

**Status: FIXED in `174fb7c8`.** The test tool now asks with `portalSetupsListParams` and reads with `observedPortalSetup`; the source test covers both scripts.

**File:** `scripts/stripe-test-checkout.ts:384-412` (line 403)

**Issue:** `readPortalSetups` repeats `observedPortalSetup` by hand, does not ask Stripe for the price list, and turns a list that was not handed back into an empty one (`update.products ?? []`). That is the exact mistake commit `b66424fe` fixed in the catalogue script, and the test that forbids it (`lib/billing/portal-configs.test.ts:431-436`) reads only `scripts/stripe-catalog.ts`. It is harmless today because `findPortalSetupId` reads only the id, the mark and whether the setup is switched on.

**Fix:** Replace the body with `stripe.billingPortal.configurations.list(portalSetupsListParams(PAGE_SIZE))` and `observedPortalSetup(found)`, and point the same source test at both scripts.

### IN-02: A run that stops between "new price made" and "old price switched off" is not repaired by the next run

**File:** `lib/billing/stripe-catalog.ts:357-361`, `lib/billing/stripe-catalog.ts:368-374`

**Issue:** After the new price has taken the lookup key, the old one holds none. If the run stops there (a dropped connection), the next run sees the old price only as "an extra price is switched on" and, by design, leaves it alone. The read-back then fails on every run until someone switches it off in Stripe by hand. Confirmed with the planner: no action, one `extras` line, `8 of 8 as expected`. Nothing is silent, but "safe to run again" does not mean "running again finishes the job".

**Fix:** Say so in the extra's sentence ("this may be the old price left by a replacement that did not finish"), or switch each old price off straight after its replacement is made instead of at the end.

### IN-03: Any refusal that mentions Managed Payments is read as "the sandbox cannot run Managed Payments"

**File:** `lib/billing/test-checkout.ts:322-325`

**Issue:** On the managed path, a refusal whose message contains "managed payments" answers `managed-payments` (exit 2, "try again with --path stand-in") whatever parameter Stripe named. A refusal about a price (`line_items[0][price]`, "This price cannot be used with Managed Payments") gets the same answer, confirmed with the classifier, and would send the January California repeat down the stand-in path when the catalogue is what needs fixing. Stripe's own message is printed, so it can be caught by reading.

**Fix:** Answer `managed-payments` only when the named parameter is `managed_payments` or no parameter is named; otherwise `other`.

### IN-04: The test tool prints every currency as if it had two decimal places

**File:** `scripts/stripe-test-checkout.ts:123-126`

**Issue:** `money()` divides by 100 for every currency. Stripe's reply 2 says Adaptive Pricing is always on under Managed Payments, so a test from Japan would print 8,000 yen as `80.00 jpy (8000)`. The raw figure is beside it. Not reached by the four cases.

**Fix:** Use `new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits` to pick the divisor.

### IN-05: Small things in the price list

**File:** `lib/billing/stripe-catalog.ts:41`, `scripts/stripe-catalog.ts:139-140`, `scripts/stripe-catalog.ts:233-234`

**Issue:**
- `STRIPE_KEY_ENV` is exported and tested, but both scripts read `process.env.STRIPE_SECRET_KEY` by its literal name (`scripts/stripe-catalog.ts:336`, `scripts/stripe-test-checkout.ts:679`), so the constant pins nothing.
- Stripe's `lookup_keys` filter takes at most 10 keys (the SDK's own note on the parameter). The catalogue has 8, and all are sent in one request. A third tier would make 12 and Stripe would refuse the read. No test holds the count to 10.
- Each price is made with a `nickname` and `metadata` (`catalogue`, `tier`, `interval`), and neither is ever read back or compared. If WR-02's fix leans on that metadata, the read-back must start comparing it.

**Fix:** Use the constant (`process.env[STRIPE_KEY_ENV]`), add `expect(LOOKUP_KEYS.length).toBeLessThanOrEqual(10)` or ask in pages of 10, and compare the metadata in `priceDifferences`.

### IN-06: The three founders' offers are defined by the calendar, which FOUND-04 can contradict

**File:** `lib/billing/founders-guard.ts:31-42`

**Issue:** `low-only` is described as "a founding shaper after the first 60 days" and `low-and-high` as "inside the first 60 days". A founding shaper who took the founders' High price inside the 60 days, then cancels on day 80 and comes back on day 100, is "after the first 60 days", so the description gives them `low-only` and a High tier at $15. FOUND-04 says they have 30 days "to come back at that price" ($7.50). The function itself is right for whichever offer it is handed; the trap is in the words Phase 30 will follow when it works the offer out.

**Fix:** Define the offers by what the account is entitled to ("may take the High tier at the founders' price: inside the first 60 days, or held it and is inside the 30 days to come back"), and add the case to section 9 of `24-STRIPE-ANSWERS.md`.

---

_Reviewed: 2026-12-22T02:21:41Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
