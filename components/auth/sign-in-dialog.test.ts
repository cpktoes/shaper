import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EntitlementsProvider } from "@/components/entitlements-provider";
import type { EntitlementsHandoff } from "@/lib/entitlements/reader";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { SignInPricingLink } from "./sign-in-dialog";
import { CONSENT_LINK } from "./sign-up-consent";

/**
 * The pricing link under the sign-in card (Phase 27, D-30): its words, its address, and that it is drawn only once
 * charging has started. The card itself is a pop-up, which draws nothing on the server, so the link is rendered alone here
 * and `e2e/sign-in-pricing-link.spec.ts` presses it in the real card from every place that opens one.
 */

const VISITOR: EntitlementsHandoff = {
  tier: "free",
  live: true,
  unreadable: false,
  signedIn: false,
  features: [],
  limits: { savedBoards: 3, privateBoards: 0 },
  picker: null,
};

function drawn(handoff: Partial<EntitlementsHandoff>): string {
  // The link is handed over as the third argument, which the provider's own type cannot see.
  const props = { handoff: { ...VISITOR, ...handoff } } as ComponentProps<typeof EntitlementsProvider>;
  return renderToStaticMarkup(createElement(EntitlementsProvider, props, createElement(SignInPricingLink, { onPress: () => {} })));
}

describe("the sign-in card's pricing link", () => {
  it("reads See plans and pricing, and goes to the pricing page in this tab, once charging has started", () => {
    const markup = drawn({ live: true });
    expect(PRICING_COPY.signInCardLink).toBe("See plans and pricing");
    expect(markup.replace(/<[^>]+>/g, "")).toBe(PRICING_COPY.signInCardLink);
    expect(markup).toContain(`href="${PRICING_ROUTE}"`);
    expect(markup).not.toContain("target=");
  });

  it("wears the consent line's own link style", () => {
    expect(drawn({ live: true })).toContain(CONSENT_LINK);
  });

  it("draws nothing with the switch off or at interim, and nothing outside a provider", () => {
    expect(drawn({ live: false })).toBe("");
    expect(renderToStaticMarkup(createElement(SignInPricingLink, { onPress: () => {} }))).toBe("");
  });

  it("stands after the consent line, outside Clerk's own form, and a press closes the card and tells the window under it", () => {
    const source = readFileSync(join(fileURLToPath(new URL(".", import.meta.url)), "sign-in-dialog.tsx"), "utf8");
    const card = source.slice(source.indexOf("export function SignInDialog("));
    expect(card.indexOf("<SignInPricingLink")).toBeGreaterThan(card.indexOf("<SignUpConsent"));
    expect(card).toMatch(/onPress=\{\(\) => \{\s*onOpenChange\(false\);\s*onSeePricing\?\.\(\);\s*\}\}/);
  });
});

/**
 * Where the card leaves the shaper (quick 261229-1a8). Clerk's own card never draws under a test, so what can be held here
 * is what the app hands it: the page it is open over, for both halves of the card, from one place and nowhere else.
 * `e2e/sign-in-stays.spec.ts` plays Clerk's part in a browser, and the founder signs up with the real card.
 */
describe("the card leaves the shaper on the page they were on", () => {
  const ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const code = (path: string) =>
    readFileSync(join(ROOT, path), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|\s)\/\/.*$/gm, "$1");
  const DIALOG = "components/auth/sign-in-dialog.tsx";
  const source = code(DIALOG);

  it("both halves of the card are handed the page's own address, made by the one rule", () => {
    expect(source).toContain("const here = stayOnPage(usePathname(), useSearchParams().toString());");
    expect(source.match(/<SignIn\s[^>]*>/g)).toEqual(['<SignIn routing="hash" withSignUp forceRedirectUrl={here} signUpForceRedirectUrl={here} />']);
  });

  it("the address is only read inside the open popup, above the consent line", () => {
    const body = source.slice(source.indexOf("export function SignInDialog("));
    expect(body.match(/<ClerkCard \/>/g)).toHaveLength(1);
    expect(body.indexOf("<ClerkCard />")).toBeGreaterThan(body.indexOf("<DialogContent"));
    expect(body.indexOf("<ClerkCard />")).toBeLessThan(body.indexOf("<SignUpConsent"));
    expect(body).not.toMatch(/usePathname|useSearchParams|stayOnPage/);
  });

  it("nothing else in the app tells Clerk where to go after signing in, and no opener passes the card an address", () => {
    const files = ["app", "components", "lib"].flatMap((folder) =>
      readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
        .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
        .map((name) => `${folder}/${name}`),
    );
    expect(files.length).toBeGreaterThan(300);
    const telling = files.filter((path) => /(force|fallback)RedirectUrl|(ForceRedirect|FallbackRedirect)Url|afterSign(In|Up)Url|redirect_url/i.test(code(path)));
    expect(telling).toEqual([DIALOG]);
  });
});
