import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EntitlementsHandoff } from "@/lib/entitlements/reader";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { copyrightNotice } from "@/lib/site/footer";
import { EntitlementsProvider } from "./entitlements-provider";
import { SiteFooter } from "./site-footer";

/**
 * The site footer, rendered on the server the way every page draws it (quick 261006-fom, D-02):
 * the founder's notice, a link to each legal page, and never on paper.
 */
describe("SiteFooter", () => {
  const markup = renderToStaticMarkup(createElement(SiteFooter, {}));

  it("holds this year's notice", () => {
    expect(markup).toContain(copyrightNotice());
  });

  it("links Terms to /terms and Privacy to /privacy", () => {
    expect(markup).toMatch(/<a [^>]*href="\/terms"[^>]*>Terms<\/a>/);
    expect(markup).toMatch(/<a [^>]*href="\/privacy"[^>]*>Privacy<\/a>/);
  });

  it("is marked as the footer and is never printed", () => {
    expect(markup).toMatch(/^<footer [^>]*data-site-footer=/);
    expect(markup).toMatch(/^<footer [^>]*data-print-hide=/);
    expect(markup).toMatch(/^<footer [^>]*class="[^"]*\bprint:hidden\b/);
  });

  it("keeps the faint rule above it whatever a placement adds", () => {
    const placed = renderToStaticMarkup(createElement(SiteFooter, { className: "max-w-80 pb-8" }));
    expect(placed).toMatch(/class="[^"]*border-t border-surf-line-faint[^"]*max-w-80 pb-8/);
  });

  /** The footer as a page draws it, inside the server's answer about the shaper's plan. */
  function drawnWith(live: boolean): string {
    const handoff: EntitlementsHandoff = {
      tier: "free",
      live,
      unreadable: false,
      signedIn: false,
      features: [],
      limits: { savedBoards: null, privateBoards: 0 },
      picker: null,
    };
    // The footer is handed over as the third argument, which the provider's own type cannot see.
    const props = { handoff } as ComponentProps<typeof EntitlementsProvider>;
    return renderToStaticMarkup(createElement(EntitlementsProvider, props, createElement(SiteFooter, {})));
  }
  const linksIn = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], m[2]]);

  it("has no Pricing link until charging starts: Terms and Privacy alone, as today (Phase 27, D-05)", () => {
    expect(linksIn(markup)).toEqual([
      ["/terms", "Terms"],
      ["/privacy", "Privacy"],
    ]);
    // With the server's answer on the page and charging not started, the footer is the same to the letter.
    expect(drawnWith(false)).toBe(markup);
  });

  it("reads Pricing, Terms, Privacy once charging has started, the three in one style", () => {
    const live = drawnWith(true);
    expect(linksIn(live)).toEqual([
      [PRICING_ROUTE, PRICING_COPY.footerLink],
      ["/terms", "Terms"],
      ["/privacy", "Privacy"],
    ]);
    const styles = [...live.matchAll(/<a [^>]*class="([^"]+)"/g)].map((m) => m[1]);
    expect(styles).toHaveLength(3);
    expect(new Set(styles).size).toBe(1);
  });
});
