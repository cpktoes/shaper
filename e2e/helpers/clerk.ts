import type { Page } from "@playwright/test";

/** What the stand-in leaves on the page for `cardProps` and `finishSignIn`. */
interface StandInWindow {
  standInSignIn: { props: () => Record<string, unknown>; finish: (half: "sign-in" | "sign-up") => Promise<void> };
}

/** What Clerk's own Next package (7.8.2) puts on the page for its script to call. */
interface ClerkInTheApp {
  __internal_onBeforeSetActive?: () => Promise<void> | void;
  __internal_onAfterSetActive?: () => void;
  __clerk_internal_navigations?: { push?: { fun?: (to: string) => Promise<void> } };
}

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
 * The sign-in card draws a plain box of about the real card's size (400 by 480) in place of Clerk's form, and remembers
 * what the app handed it, so a test can finish a sign-in there (`finishSignIn` below). Everything else Clerk offers does
 * nothing. Call it before the first `goto`.
 */
export async function standInClerk(page: Page, { signedIn }: { signedIn: boolean }): Promise<void> {
  await page.addInitScript((isSignedIn) => {
    const user = isSignedIn ? { id: "user_stand-in", publicMetadata: {}, unsafeMetadata: {}, organizationMemberships: [] } : null;
    // Clerk's own hooks refuse a session with no claims, so the pretend token carries the plainest ones.
    const lastActiveToken = { jwt: { claims: { sub: "user_stand-in", sid: "sess_stand-in" } }, getRawString: () => "" };
    const session = isSignedIn ? { id: "sess_stand-in", status: "active", user, lastActiveToken, getToken: async () => null } : null;
    const resources = { client: { id: "client_stand-in", sessions: [], signIn: {}, signUp: {} }, session, user, organization: null };
    const listeners = new Set<(now: typeof resources) => void>();
    let cardProps: Record<string, unknown> = {};
    const known: Record<string, unknown> = {
      ...resources,
      loaded: true,
      status: "ready",
      isSignedIn,
      telemetry: undefined,
      load: async () => undefined,
      addListener: (listener: (now: typeof resources) => void) => {
        listeners.add(listener);
        listener(known.__internal_lastEmittedResources as typeof resources);
        return () => listeners.delete(listener);
      },
      __internal_updateProps: ({ props }: { props?: Record<string, unknown> }) => {
        cardProps = props ?? cardProps;
      },
      mountSignIn: (node: HTMLElement, props?: Record<string, unknown>) => {
        cardProps = props ?? {};
        const card = document.createElement("div");
        card.setAttribute("data-stand-in-sign-in", "");
        card.style.cssText = "width:min(400px,100%);height:480px;margin:auto;border:1px solid currentColor";
        node.replaceChildren(card);
      },
      __internal_lastEmittedResources: resources,
    };
    (window as unknown as StandInWindow).standInSignIn = {
      props: () => cardProps,
      finish: async (half) => {
        const app = window as unknown as ClerkInTheApp;
        // The step the real card is on, which it keeps after the page's address.
        window.location.hash = half === "sign-up" ? "/create/verify-email-address" : "/factor-one";
        const to = (half === "sign-up" ? cardProps.signUpForceRedirectUrl : cardProps.forceRedirectUrl) ?? "/";
        await app.__internal_onBeforeSetActive?.();
        await app.__clerk_internal_navigations?.push?.fun?.(String(to));
        const shaper = { id: "user_stand-in", publicMetadata: {}, unsafeMetadata: {}, organizationMemberships: [] };
        const token = { jwt: { claims: { sub: "user_stand-in", sid: "sess_stand-in" } }, getRawString: () => "" };
        const now = { ...resources, user: shaper, session: { id: "sess_stand-in", status: "active", user: shaper, lastActiveToken: token, getToken: async () => null } } as typeof resources;
        Object.assign(known, now, { isSignedIn: true, __internal_lastEmittedResources: now });
        for (const listener of [...listeners]) listener(now);
        app.__internal_onAfterSetActive?.();
      },
    };
    // Anything else the app or Clerk's own React package calls answers nothing. `then` stays missing, so an await of the
    // stand-in itself settles at once.
    (window as unknown as { Clerk: unknown }).Clerk = new Proxy(known, {
      get: (target, key) => (key in target ? target[key as string] : typeof key === "symbol" || key === "then" ? undefined : () => undefined),
    });
  }, signedIn);
}

/** What the app handed the open sign-in card. */
export const cardProps = (page: Page) => page.evaluate(() => (window as unknown as StandInWindow).standInSignIn.props());

/**
 * Finishes a sign-in in the open card the way Clerk's script does (clerk-js 6, read 2026-12-29): the card's own step is
 * left after a `#`, the app is asked to forget its cached pages, the browser is sent to the address the card was handed,
 * or to the home page where it was handed none, by the app's own router; only then does the page hear of a session, and
 * the app reads its page again. Needs `standInClerk(page, { signedIn: false })`, and `asShaper` first, which plays the
 * server's side of the session.
 */
export const finishSignIn = (page: Page, half: "sign-in" | "sign-up") =>
  page.evaluate((which) => (window as unknown as StandInWindow).standInSignIn.finish(which), half);
