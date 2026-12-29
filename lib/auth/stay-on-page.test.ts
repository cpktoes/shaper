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
  ])("%s with the query %j is %s", (pathname, query, address) => {
    expect(stayOnPage(pathname, query)).toBe(address);
  });

  it("is the home page when the page can't be told", () => {
    expect(stayOnPage(null, "")).toBe("/");
    expect(stayOnPage("", "page=2")).toBe("/");
  });

  it.each([["//elsewhere.com"], ["//elsewhere.com/pricing"], ["/\\elsewhere.com"], ["https://elsewhere.com"], ["javascript:alert(1)"], ["pricing"], ["/pricing\\..\\x"], ["/pricing\n"], ["/pricing#/factor-one"]])(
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

  it("whatever it is handed, the address is on this site", () => {
    for (const pathname of ["/", "/pricing", "//elsewhere.com", "/\\elsewhere.com", "\t//elsewhere.com", "/ /elsewhere.com", "https:elsewhere.com", "@elsewhere.com"]) {
      for (const query of ["", "page=2", "//elsewhere.com", "#//elsewhere.com"]) {
        expect(new URL(stayOnPage(pathname, query), SITE).origin, `${pathname} ${query}`).toBe(SITE);
      }
    }
  });
});
