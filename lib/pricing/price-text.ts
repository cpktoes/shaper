/**
 * Prices as a shaper reads them (Phase 27, D-02, D-04). Every price on the pricing page and in a lock window is one of
 * the tier table's figures (`TIER_PRICE_CENTS`, in US cents) written by these two functions, so a price is never typed
 * in a sentence and changing one in the table changes it everywhere.
 *
 * Pure: no imports. It is handed cents and answers words.
 */

/**
 * A price in US dollars: whole dollars with no decimals (`600` reads `$6`), anything else with two (`750` reads
 * `$7.50`). A figure that is not a whole number of cents is rounded to the nearest cent first.
 */
export function priceText(cents: number): string {
  const whole = Math.round(cents);
  const sign = whole < 0 ? "-" : "";
  const dollars = Math.floor(Math.abs(whole) / 100);
  const rest = Math.abs(whole) % 100;
  return rest === 0 ? `${sign}$${dollars}` : `${sign}$${dollars}.${String(rest).padStart(2, "0")}`;
}

/**
 * What a year's price comes to each month: a twelfth of it, written the same way (`4800` reads `$4`). For the yearly
 * side of the pricing page, which says the monthly figure beside "paid once a year".
 */
export function monthOfYearText(yearCents: number): string {
  return priceText(yearCents / 12);
}
