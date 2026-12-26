import type { Page } from "@playwright/test";

/**
 * Stands in for Clerk's own script in the browser (Phase 27, plan 27-15). Under this suite's fake keys that script never
 * arrives, so everything that waits for it stays shut: the top bar's Sign in, the design screens' sign-in banner, and the
 * save box, which opens only for somebody Clerk says is signed in. This puts a `window.Clerk` on the page before the app
 * looks for one, which is where Clerk's own loader looks first, so no network is asked and no app code knows.
 *
 * - `signedIn: false`: Clerk has loaded and nobody is signed in.
 * - `signedIn: true`: Clerk has loaded and says a shaper is signed in. Only the browser believes it: the server still has
 *   no session, so pair it with `asShaper` (`plan.ts`), which plays the plan on the server's side.
 *
 * The sign-in card draws a plain box of about the real card's size (400 by 480) in place of Clerk's form. Everything else
 * Clerk offers does nothing. Call it before the first `goto`.
 */
export async function standInClerk(page: Page, { signedIn }: { signedIn: boolean }): Promise<void> {
  await page.addInitScript((isSignedIn) => {
    const user = isSignedIn ? { id: "user_stand-in", publicMetadata: {}, unsafeMetadata: {}, organizationMemberships: [] } : null;
    // Clerk's own hooks refuse a session with no claims, so the pretend token carries the plainest ones.
    const lastActiveToken = { jwt: { claims: { sub: "user_stand-in", sid: "sess_stand-in" } }, getRawString: () => "" };
    const session = isSignedIn ? { id: "sess_stand-in", status: "active", user, lastActiveToken, getToken: async () => null } : null;
    const resources = { client: { id: "client_stand-in", sessions: [], signIn: {}, signUp: {} }, session, user, organization: null };
    const known: Record<string, unknown> = {
      ...resources,
      loaded: true,
      status: "ready",
      isSignedIn,
      telemetry: undefined,
      load: async () => undefined,
      addListener: (listener: (now: typeof resources) => void) => {
        listener(resources);
        return () => undefined;
      },
      mountSignIn: (node: HTMLElement) => {
        const card = document.createElement("div");
        card.setAttribute("data-stand-in-sign-in", "");
        card.style.cssText = "width:min(400px,100%);height:480px;margin:auto;border:1px solid currentColor";
        node.replaceChildren(card);
      },
      __internal_lastEmittedResources: resources,
    };
    // Anything else the app or Clerk's own React package calls answers nothing. `then` stays missing, so an await of the
    // stand-in itself settles at once.
    (window as unknown as { Clerk: unknown }).Clerk = new Proxy(known, {
      get: (target, key) => (key in target ? target[key as string] : typeof key === "symbol" || key === "then" ? undefined : () => undefined),
    });
  }, signedIn);
}
