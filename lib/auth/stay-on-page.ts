/**
 * Signing in or signing up leaves a shaper on the page they were on (quick 261229-1a8).
 *
 * Clerk's card goes to an address of its own choosing once somebody is signed in, and with none given that is the home
 * page: a shaper who pressed Choose on the pricing page landed there on the free plan, and nothing asked for payment. So
 * the card is handed the address of the page it is open over (`components/auth/sign-in-dialog.tsx`), made here.
 *
 * Only ever an address of this app: the page's own path and its own query, as the browser has them, and never something
 * written inside a query. A path that would leave the app (`//elsewhere.com`), one a browser would read as another path
 * (`/..//elsewhere.com`, which it turns into the first), or one holding a mark no address of the app holds, is the home
 * page. What follows a `#` is never kept: it is Clerk's own step, or a place on the page.
 *
 * Pure: no React, browser or Clerk.
 */

/** Where the card leaves a shaper when the page can't be told. */
const HOME = "/";

/** No real site: only there so an address can be read the way a browser reads it. */
const ANY_SITE = "https://app.invalid";

/** `pathname` is the page's path, `query` its query with or without the question mark. */
export function stayOnPage(pathname: string | null, query: string): string {
  // One slash and then anything but another: a browser reads two slashes, or a slash and a backslash, as another site.
  if (pathname === null || !/^\/(?![/\\])/.test(pathname)) return HOME;
  const asked = query.replace(/^\?/, "");
  const address = asked === "" ? pathname : `${pathname}?${asked}`;
  if (/[\u0000-\u001f\u007f\\#]/.test(address)) return HOME;
  // A path that came from the browser reads back as itself. One that doesn't is not the page it says it is.
  const read = new URL(address, ANY_SITE);
  return read.origin === ANY_SITE && read.pathname === pathname ? address : HOME;
}
