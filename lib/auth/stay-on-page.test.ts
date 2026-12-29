import { describe, expect, it } from "vitest";
import { stayOnPage } from "./stay-on-page";

/** The address the sign-in card leaves a shaper at (quick 261229-1a8): the page it is open over, and never another site. */

const SITE = "https://www.shaperassistant.com";

describe("the page a shaper stays on", () => {
  it.each([
    ["/", "", "/"],
    ["/pricing", "", "/pricing"],
    ["/design/outline", "", "/design/outline"],
    ["/shop", "page=2", "/shop?page=2"],
    ["/shop", "?page=2", "/shop?page=2"],
    ["/shop", "?", "/shop"],
    ["/design/outline/", "", "/design/outline/"],
    ["/caf%C3%A9%20boards/7'2", "size=6%270&page=2", "/caf%C3%A9%20boards/7'2?size=6%270&page=2"],
  ])("%s with the query %j is %s", (pathname, query, address) => {
    expect(stayOnPage(pathname, query)).toBe(address);
  });

  it("is the home page when the page can't be told", () => {
    expect(stayOnPage(null, "")).toBe("/");
    expect(stayOnPage("", "page=2")).toBe("/");
  });

  it.each([["//elsewhere.com"], ["//elsewhere.com/pricing"], ["/\\elsewhere.com"], ["https://elsewhere.com"], ["javascript:alert(1)"], ["pricing"], ["/pricing\\..\\x"], ["/pricing\n"], ["/pricing#/factor-one"], ["/..//elsewhere.com"], ["/.//elsewhere.com"], ["/%2e%2e//elsewhere.com"], ["/a/..//elsewhere.com"]])(
    "%j is no page of this app, and is the home page",
    (pathname) => {
      expect(stayOnPage(pathname, "")).toBe("/");
    },
  );

  it("an address written inside a query is carried as it stands and never gone to", () => {
    const address = stayOnPage("/pricing", "redirect_url=https%3A%2F%2Felsewhere.com");
    expect(address).toBe("/pricing?redirect_url=https%3A%2F%2Felsewhere.com");
    expect(new URL(address, SITE).pathname).toBe("/pricing");
  });

  it("whatever it is handed, the address is on this site, and its path is no other site's either", () => {
    for (const pathname of ["/", "/pricing", "//elsewhere.com", "/\\elsewhere.com", "\t//elsewhere.com", "/ /elsewhere.com", "https:elsewhere.com", "@elsewhere.com", "/..//elsewhere.com", "/%2e%2e//elsewhere.com"]) {
      for (const query of ["", "page=2", "//elsewhere.com", "#//elsewhere.com"]) {
        const read = new URL(stayOnPage(pathname, query), SITE);
        expect(read.origin, `${pathname} ${query}`).toBe(SITE);
        // Clerk may take the site's name off again and hand on the rest, so the path must not start as another site does.
        expect(read.pathname, `${pathname} ${query}`).toMatch(/^\/(?!\/)/);
      }
    }
  });
});
