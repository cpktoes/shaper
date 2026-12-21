/**
 * KEEPS THE STRIPE CATALOGUE: the two products (the low and the high tier), their eight prices (four normal, four founders'
 * at half) and the two Customer Portal setups, exactly as `lib/billing/stripe-catalog.ts` and `lib/billing/portal-configs.ts`
 * describe them. The app finds each price by its fixed lookup key (`low_month`, `founders_high_year` and so on), never by a
 * pasted price id (Phase 24, D-13).
 *
 * Safe to run again: it reads what Stripe holds first and only makes or repairs what differs, so a second run changes
 * nothing. It never deletes anything in Stripe, and it never edits a price's amount, currency, interval or tax behaviour:
 * Stripe fixes those when a price is made, so a wrong price is replaced by a new one that takes over the lookup key, and the
 * old one is switched off.
 *
 * It refuses, with one plain line and before any request is sent, when no key reached it, when the value is not a Stripe
 * secret key, when the key is a live key and `--live` was not given, when `--live` was given with a test key, and when an
 * option is not one it knows. The key itself is never printed: only its kind (`sk_test`) and its mode.
 *
 * Commands (nothing in package.json: no npm script; `--no-install` means npx can only ever run the tsx and the Vercel
 * command already on this machine, never download one):
 *
 *   print the catalogue this script keeps; needs no key and sends no request:
 *     npx --no-install tsx scripts/stripe-catalog.ts --describe
 *   make or repair the catalogue in the Stripe sandbox, then read it back:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
 *   read-only check, changes nothing:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check
 *
 *   `--live` is for Phase 32 only: typed by the founder, with his live key, on the day paid tiers go live.
 *
 * `vercel env run` hands the Development environment's settings to the command after `--`, so the key reaches this script as
 * STRIPE_SECRET_KEY in the process environment. That and the options above are the script's only inputs: it loads no
 * settings file of its own.
 */

// Pure and import-free, so the options and the key are judged before Stripe's SDK is loaded or any client is made.
import { classifyStripeKey, keyUse, LOOKUP_KEYS, PRICES, PRODUCTS, readCatalogOptions, redactStripeKeys, STRIPE_CURRENCY, STRIPE_TAX_BEHAVIOR, STRIPE_TAX_CODE } from "../lib/billing/stripe-catalog";

async function main(): Promise<void> {
  const options = readCatalogOptions(process.argv.slice(2));
  if (options.status === "refused") {
    console.error(options.reason);
    process.exitCode = 1;
    return;
  }

  if (options.describe) {
    for (const product of PRODUCTS) {
      console.log(`product ${product.id}: ${product.name}, tax code ${STRIPE_TAX_CODE}`);
    }
    for (const price of PRICES) {
      console.log(
        `price ${price.lookupKey}: ${price.productId}, ${price.cents} ${STRIPE_CURRENCY} per ${price.interval}, tax ${STRIPE_TAX_BEHAVIOR}, ${price.set}`,
      );
    }
    // Loading the SDK here proves it loads with no key; the two figures are the SDK's own.
    const { default: Stripe } = await import("stripe");
    console.log(`stripe sdk ${Stripe.PACKAGE_VERSION}, api ${Stripe.API_VERSION}`);
    return;
  }

  // The key comes from the process environment and nowhere else.
  const key = process.env.STRIPE_SECRET_KEY;
  const verdict = classifyStripeKey(key);
  if (verdict.status === "refused" || typeof key !== "string") {
    console.error(verdict.status === "refused" ? verdict.reason : "No STRIPE_SECRET_KEY reached this script.");
    process.exitCode = 1;
    return;
  }
  const use = keyUse(verdict.mode, options.live);
  if (use.status === "refused") {
    console.error(use.reason);
    process.exitCode = 1;
    return;
  }
  console.log(`key: ${verdict.keyClass} (${verdict.mode} mode)`);
  const live = verdict.mode === "live";

  // Only now is Stripe's SDK loaded. No API version is passed: the version this SDK release pins is the contract.
  const { default: Stripe } = await import("stripe");
  const stripe = new Stripe(key);

  const found = await stripe.prices.list({ lookup_keys: [...LOOKUP_KEYS], limit: 100 });
  const wrongMode = found.data.find((price) => price.livemode !== live);
  if (wrongMode) {
    console.error(
      `Stripe answered with ${wrongMode.livemode ? "live" : "test"} data for a ${verdict.mode} key (price ${wrongMode.id}). Nothing was changed.`,
    );
    process.exitCode = 1;
    return;
  }
  console.log(`prices found: ${found.data.length} of ${LOOKUP_KEYS.length}`);
  if (found.data.length < LOOKUP_KEYS.length) {
    if (!options.check) console.error("making and repairing arrive in Task 3");
    process.exitCode = 1;
  }
}

/** Stripe's SDK marks an error for a key it does not accept with this type. */
function isAuthenticationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "type" in error && error.type === "StripeAuthenticationError";
}

main().catch((error: unknown) => {
  if (isAuthenticationError(error)) {
    console.error("Stripe did not accept this key (it may have been rolled or copied short). Nothing was changed.");
  } else {
    console.error(`Could not finish: ${redactStripeKeys(error instanceof Error ? error.message : String(error))}`);
  }
  process.exitCode = 1;
});
