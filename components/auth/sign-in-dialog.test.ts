import { readFileSync } from "node:fs";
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
