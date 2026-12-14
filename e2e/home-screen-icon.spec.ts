import { expect, test, type Page } from "@playwright/test";

/**
 * The installed app's icons (quick 261010-km7, D-03, D-10, D-15; redrawn as sketch 026's A in quick
 * 261214-f8t): what the page's head says to an iPhone and to Android, and what the manifest and the
 * five icon files serve — two pictures for a computer (purpose any), two for Android to cut (purpose
 * maskable) and the iPhone's full-bleed apple-touch-icon. The manifest asks for standalone (the
 * founder's ruling, 2026-12-12, quick 261212-w3q), and it is the one switch for how the installed app
 * opens — so the head still carries no "capable" tag of its own. The browser tab shows its own icon, the
 * ring and "sa" on a white rounded tile (sketch 027's E1, quick 261214-i5g), served as drawn shapes.
 */

async function head(page: Page, route: string) {
  await page.goto(route);
  const links = await page.locator("head link").evaluateAll((els) =>
    els.map((el) => ({
      rel: el.getAttribute("rel"),
      href: el.getAttribute("href"),
      sizes: el.getAttribute("sizes"),
      type: el.getAttribute("type"),
    })),
  );
  const metas = await page.locator("head meta").evaluateAll((els) =>
    els.map((el) => ({ name: el.getAttribute("name"), content: el.getAttribute("content") })),
  );
  return { links, metas };
}

test.describe("the head of the page (desktop project)", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "head tags do not vary by device");
  });

  for (const route of ["/", "/design/outline"]) {
    test(`${route}: manifest link, apple-touch-icon 180, the iOS label, no capable tag beside the manifest, the tab shows the ring and "sa"`, async ({
      page,
    }) => {
      const { links, metas } = await head(page, route);

      expect(links.some((l) => l.rel === "manifest" && l.href?.includes("manifest"))).toBe(true);

      const touch = links.find((l) => l.rel === "apple-touch-icon");
      expect(touch, "an apple-touch-icon link").toBeDefined();
      expect(touch!.sizes).toBe("180x180");

      const title = metas.find((m) => m.name === "apple-mobile-web-app-title");
      expect(title?.content).toBe("Shaper Assistant");

      expect(metas.find((m) => m.name === "mobile-web-app-capable")).toBeUndefined();
      expect(metas.find((m) => m.name === "apple-mobile-web-app-capable")).toBeUndefined();

      // The browser tab shows its own icon (the ring and "sa" on a white tile), never an app picture.
      const tabIcons = links.filter((l) => l.rel === "icon");
      expect(tabIcons.some((l) => l.type === "image/svg+xml" && l.href?.includes("/icon.svg"))).toBe(true);
      expect(tabIcons.some((l) => l.href?.includes("home-screen-icon"))).toBe(false);
    });
  }

  test("the manifest serves display standalone, the name, and four icons — two any, two maskable — each a PNG of the size it states", async ({
    request,
  }) => {
    const response = await request.get("/manifest.webmanifest");
    expect(response.status()).toBe(200);
    const manifest = await response.json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.name).toBe("Shaper Assistant");
    expect(manifest.short_name).toBe("Shaper Assistant");
    expect(manifest.theme_color).toBeUndefined();
    expect(manifest.icons).toHaveLength(4);

    const purposes = (manifest.icons as { purpose: string }[]).map((icon) => icon.purpose);
    expect([...purposes].sort()).toEqual(["any", "any", "maskable", "maskable"]);
    // No picture is marked for both purposes (Google's guidance): each purpose is one word.
    for (const purpose of purposes) expect(purpose).not.toContain(" ");

    for (const icon of manifest.icons) {
      const png = await request.get(icon.src);
      expect(png.status(), icon.src).toBe(200);
      expect(png.headers()["content-type"]).toContain("image/png");
      const bytes = await png.body();
      // A PNG's width and height are its header's bytes 16 to 23.
      expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
    }
  });

  test("the apple-touch-icon address serves a 180 PNG with nothing see-through", async ({ page, request }) => {
    const { links } = await head(page, "/");
    const touch = links.find((l) => l.rel === "apple-touch-icon");
    const png = await request.get(touch!.href!);
    expect(png.status()).toBe(200);
    expect(png.headers()["content-type"]).toContain("image/png");
    const bytes = await png.body();
    expect({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }).toEqual({ width: 180, height: 180 });
    // Colour type 2 is RGB: no alpha channel, so iOS gets a full-bleed square with no see-through at all.
    expect(bytes[25]).toBe(2);
  });

  test('the tab\'s drawn icon address serves the white rounded tile with the ring and "sa" as shapes, no text or style', async ({
    page,
    request,
  }) => {
    const { links } = await head(page, "/");
    const svgIcon = links.find((l) => l.rel === "icon" && l.type === "image/svg+xml");
    expect(svgIcon, "an image/svg+xml icon link").toBeDefined();
    const response = await request.get(svgIcon!.href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    const body = await response.text();
    expect(body).toContain('rx="7.04"');
    expect(body).toContain('r="14"');
    expect(body).not.toContain("<text");
    expect(body).not.toContain("<style");
  });

  test("/favicon.ico serves the same tile as three PNG frames, 16, 32 and 48", async ({ request }) => {
    const response = await request.get("/favicon.ico");
    expect(response.status()).toBe(200);
    const bytes = await response.body();
    // An .ico's directory: a 6-byte header (reserved, type, count), then one 16-byte entry per frame.
    expect(bytes.readUInt16LE(0)).toBe(0);
    expect(bytes.readUInt16LE(2)).toBe(1);
    expect(bytes.readUInt16LE(4)).toBe(3);
    const widths: number[] = [];
    for (let i = 0; i < 3; i++) {
      const at = 6 + 16 * i;
      const width = bytes[at] || 256;
      widths.push(width);
      expect(bytes[at + 1] || 256).toBe(width);
      const length = bytes.readUInt32LE(at + 8);
      const offset = bytes.readUInt32LE(at + 12);
      expect(offset + length).toBeLessThanOrEqual(bytes.length);
      // Every frame is a PNG of its entry's size (a PNG's width and height are its header's bytes 16 to 23).
      expect(bytes.subarray(offset + 1, offset + 4).toString("latin1")).toBe("PNG");
      expect(bytes.readUInt32BE(offset + 16)).toBe(width);
      expect(bytes.readUInt32BE(offset + 20)).toBe(width);
    }
    expect(widths).toEqual([16, 32, 48]);
  });
});
