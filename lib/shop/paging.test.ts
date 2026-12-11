import { describe, expect, it } from "vitest";
import { clampPage, pageCount, SHOP_PAGE_SIZE, SHOP_SHELF_SIZE, shopPageOf } from "./paging";

describe("the Shop's pages (D-15, D-16)", () => {
  it("is twenty on the shelf and fifty a page", () => {
    expect(SHOP_SHELF_SIZE).toBe(20);
    expect(SHOP_PAGE_SIZE).toBe(50);
  });

  it.each([
    [undefined, 1],
    ["0", 1],
    ["-3", 1],
    ["abc", 1],
    ["2.5", 1],
    ["", 1],
    [["1", "2"], 1],
    ["1", 1],
    ["7", 7],
    ["99999999999999999999", 1],
  ] as const)("reads ?page=%j as page %d", (param, page) => {
    expect(shopPageOf(param as string | string[] | undefined)).toBe(page);
  });

  it("counts pages, never fewer than one", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(1)).toBe(1);
    expect(pageCount(50)).toBe(1);
    expect(pageCount(51)).toBe(2);
    expect(pageCount(100)).toBe(2);
    expect(pageCount(101)).toBe(3);
  });

  it("clamps a page past the end to the last", () => {
    expect(clampPage(7, 51)).toBe(2);
    expect(clampPage(2, 51)).toBe(2);
    expect(clampPage(1, 0)).toBe(1);
    expect(clampPage(3, 0)).toBe(1);
    expect(clampPage(0, 51)).toBe(1);
  });
});
