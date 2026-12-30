import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EntitlementsHandoff } from "@/lib/entitlements/reader";
import { FAQ_LINKS, FAQ_ROUTE } from "@/lib/faq/faq-links";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { copyrightNotice } from "@/lib/site/footer";
import { EntitlementsProvider } from "./entitlements-provider";
import { PlansOpenProvider } from "./launch/plans-open-provider";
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

  /** The footer as a page draws it, inside the server's two answers: are plans on, and is a launch notice showing. */
  function drawnWith({ live = false, noticeShowing = false }: { live?: boolean; noticeShowing?: boolean }): string {
    const handoff: EntitlementsHandoff = {
      tier: "free",
      live,
      unreadable: false,
      signedIn: false,
      features: [],
      limits: { savedBoards: null, privateBoards: 0 },
      picker: null,
    };
    // What each provider holds is handed over as the third argument, which their own types cannot see.
    const entitlements = { handoff } as ComponentProps<typeof EntitlementsProvider>;
    const plansOpen = { noticeShowing } as ComponentProps<typeof PlansOpenProvider>;
    return renderToStaticMarkup(createElement(EntitlementsProvider, entitlements, createElement(PlansOpenProvider, plansOpen, createElement(SiteFooter, {}))));
  }
  const linksIn = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], m[2]]);

  it("has no Pricing and no FAQ link while their pages are not found: Terms and Privacy alone, as today (Phase 27, D-05; Phase 31, D-10)", () => {
    expect(linksIn(markup)).toEqual([
      ["/terms", "Terms"],
      ["/privacy", "Privacy"],
    ]);
    // With the server's answers on the page, no notice showing and charging not started, the footer is the same to the letter.
    expect(drawnWith({})).toBe(markup);
  });

  it.each([
    ["a launch notice is showing", { noticeShowing: true }],
    ["charging has started", { live: true }],
    ["both are said at once", { live: true, noticeShowing: true }],
  ])("reads Pricing, FAQ, Terms, Privacy while %s, the four in one style", (_when, answers) => {
    const open = drawnWith(answers);
    expect(linksIn(open)).toEqual([
      [PRICING_ROUTE, PRICING_COPY.footerLink],
      [FAQ_ROUTE, FAQ_LINKS.footerLink],
      ["/terms", "Terms"],
      ["/privacy", "Privacy"],
    ]);
    const styles = [...open.matchAll(/<a [^>]*class="([^"]+)"/g)].map((m) => m[1]);
    expect(styles).toHaveLength(4);
    expect(new Set(styles).size).toBe(1);
  });

  it("types neither link's words or address: both are read from their own files", () => {
    for (const file of ["components/site-footer.tsx", "components/pricing-footer-link.tsx"]) {
      const code = readFileSync(join(fileURLToPath(new URL("..", import.meta.url)), file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(code, file).not.toMatch(/["'`]\/(?:faq|pricing)["'`]/);
      expect(code, file).not.toMatch(/(?:>|["'`])\s*(?:FAQ|Pricing)\s*(?:<|["'`])/);
    }
    const links = readFileSync(fileURLToPath(new URL("./pricing-footer-link.tsx", import.meta.url)), "utf8");
    expect(links).toMatch(/href=\{FAQ_ROUTE\} data-footer-faq/);
    expect(links).toContain("{FAQ_LINKS.footerLink}");
  });
});
