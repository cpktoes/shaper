import { expect, test } from "@playwright/test";
import { BRAND_STAND_IN_COOKIE } from "../../lib/brand/brand-stand-in";
import { freshToken, postProFile, presetBoard, proFileForm, resultCookieOf } from "../helpers/pro-files";

/**
 * Production-build proof (Phase 26, SRV-01; T-26-13) that runs against a real `next start`, never the dev server.
 *
 * Two things only a production build can say. First, the route that makes the Pro files loads there at all: it carries
 * the PDF writer inside the server, and a route whose code could not be put together would answer every request 500.
 * Second, the dev-only stand-in that plays a Pro shaper for the browser suite is dead here: even with its cookie sent, a
 * signed-out caller is asked to sign in and handed no file.
 *
 * A production build cannot play a signed-in shaper, so this spec proves that the route loads and refuses, and nothing
 * more; the file itself is proven on the dev server (`e2e/pro-file-route.spec.ts`).
 */

/** An address in the documentation range, so nothing here counts against a real visitor. */
const ADDRESS = "2001:db8::26:1";

test.describe("the Pro files' route (production build)", () => {
  test.beforeEach(async ({ page }) => {
    const baseURL = test.info().project.use.baseURL;
    if (!baseURL) throw new Error("the Playwright project has no baseURL");
    // The stand-in's cookie, sent with every request below, to prove it changes nothing here.
    await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: "wide", url: baseURL }]);
  });

  test("signed out, with the stand-in's cookie sent: asked to sign in, told so through the cookie, and handed no file", async ({ page }) => {
    const token = freshToken();
    const response = await postProFile(
      page,
      ADDRESS,
      proFileForm({ kind: "long-sheet", token, payload: presetBoard("Shortboard", "Shortboard") }),
    );
    expect(response.status()).toBe(401);
    expect(resultCookieOf(response, token)).toBe("err:signin");
    expect((await response.body()).toString("latin1").startsWith("%PDF-")).toBe(false);
    expect(response.headers()["content-disposition"]).toBeUndefined();
  });

  test("a kind that does not exist is refused 400: the route loaded and read the request", async ({ page }) => {
    const token = freshToken();
    const response = await postProFile(page, ADDRESS, proFileForm({ kind: "zip", token, payload: presetBoard("Shortboard", "Shortboard") }));
    expect(response.status()).toBe(400);
    expect(resultCookieOf(response, token)).toBe("err:bad");
  });
});
