import { describe, expect, it } from "vitest";
import { SHOP_COPY } from "./shop-copy";
import { pageShopMark, rackShopMark } from "./shop-mark";

/** The Shop's mark (quick 261213-fah, sketch 025): which picture, if any, and which words, by the board's Shop state. */

describe("rackShopMark — the rack card's mark after a board's name", () => {
  it("a public board gets the globe with the rack's note", () => {
    expect(rackShopMark("public")).toEqual({ state: "public", icon: "globe", note: SHOP_COPY.mark.public });
  });

  it("a board the founder hid gets the crossed-out eye with the rack's note", () => {
    expect(rackShopMark("hidden")).toEqual({ state: "hidden", icon: "eye-off", note: SHOP_COPY.mark.hidden });
  });

  it("a private board gets the crossed-out globe with the rack's note, never a padlock (D-28)", () => {
    expect(rackShopMark("private")).toEqual({ state: "private", icon: "globe-off", note: SHOP_COPY.mark.private });
  });

  it("each state has its own picture and its own words", () => {
    const faces = (["public", "hidden", "private"] as const).map(rackShopMark);
    expect(new Set(faces.map((face) => face.icon)).size).toBe(3);
    expect(new Set(faces.map((face) => face.note)).size).toBe(3);
  });

  it("the private mark's words, as the founder's page has them", () => {
    expect(SHOP_COPY.mark.private).toBe("Private. Only you can see this board.");
    expect(SHOP_COPY.mark.pagePrivate).toBe("Private. Only you can see this board.");
    expect(SHOP_COPY.mark.privateWord).toBe("Private");
  });
});

describe("pageShopMark — the design pages' mark beside Save and in the tab band", () => {
  const SCREENS = ["/design/outline", "/design/rocker", "/design/summary", "/design/3d"];

  for (const pathname of SCREENS) {
    it(`on ${pathname}, a saved public board gets the globe with the page's note`, () => {
      expect(pageShopMark({ modelId: "m1", shop: "public", pathname })).toEqual({
        state: "public",
        icon: "globe",
        note: SHOP_COPY.mark.pagePublic,
      });
    });

    it(`on ${pathname}, a saved hidden board gets the crossed-out eye with the page's note`, () => {
      expect(pageShopMark({ modelId: "m1", shop: "hidden", pathname })).toEqual({
        state: "hidden",
        icon: "eye-off",
        note: SHOP_COPY.mark.pageHidden,
      });
    });

    it(`on ${pathname}, a saved private board gets the crossed-out globe with the page's note (D-28)`, () => {
      expect(pageShopMark({ modelId: "m1", shop: "private", pathname })).toEqual({
        state: "private",
        icon: "globe-off",
        note: SHOP_COPY.mark.pagePrivate,
      });
    });

    it(`on ${pathname}, a saved board whose Shop state is not known gets nothing, never a guess that it is private`, () => {
      expect(pageShopMark({ modelId: "m1", shop: null, pathname })).toBeNull();
    });
  }

  it("a board never saved gets nothing, whatever its state says", () => {
    for (const shop of ["public", "hidden", "private"] as const) {
      expect(pageShopMark({ modelId: null, shop, pathname: "/design/outline" }), shop).toBeNull();
    }
  });

  it("the home page, the Shop, the legal pages, /design itself and an unknown address get nothing", () => {
    for (const pathname of ["/", "/shop", "/privacy", "/terms", "/design", "/design/", "/designer/outline", null]) {
      expect(pageShopMark({ modelId: "m1", shop: "public", pathname }), String(pathname)).toBeNull();
      expect(pageShopMark({ modelId: "m1", shop: "hidden", pathname }), String(pathname)).toBeNull();
      expect(pageShopMark({ modelId: "m1", shop: "private", pathname }), String(pathname)).toBeNull();
    }
  });
});
