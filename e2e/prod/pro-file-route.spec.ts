import { expect, test } from "@playwright/test";
import { BRAND_STAND_IN_COOKIE } from "../../lib/brand/brand-stand-in";
import { readBrdText } from "../../lib/export/brd-read-client";
import { unscrambleBrd } from "../../lib/export/brd-scramble";
import { buildSnapshot, parseSnapshot } from "../../lib/models/design-snapshot";
import { BRD_MIME, brdProFile } from "../../lib/pro-files/brd-file";
import { becomeNewVisitor, freshToken, postProFile, presetBoard, proFileForm, resultCookieOf } from "../helpers/pro-files";

/**
 * Production-build proof (Phase 26, SRV-01; T-26-13) that runs against a real `next start`, never the dev server.
 *
 * Two things only a production build can say. First, the route that makes the Pro files loads there at all: it carries
 * the PDF writer inside the server, and a route whose code could not be put together would answer every request 500.
 * Second, the dev-only stand-in that plays a Pro shaper for the browser suite is dead here: even with its cookie sent, a
 * signed-out caller is asked to sign in and handed no file.
 *
 * A production build cannot play a signed-in shaper, so the files that need an account (the STEP file, the 3D .dxf, the
 * One Long Sheet, the 25 MB ones among them) are proven on the dev server (`e2e/pro-file-route.spec.ts`,
 * `e2e/pro-file-kinds.spec.ts`), in the unit suite, and on Vercel by the founder's Preview look.
 *
 * But one file needs no account until charging starts (D-07): the .brd. So since plan 26-07 this spec also has the
 * production build serve a real file end to end: a signed-out visitor's .brd comes back whole through the route and is,
 * byte for byte, what the board-file writer makes for the same board in this spec's own process. The same visitor's STEP
 * request is refused.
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

  test("a signed-out visitor's .brd comes back whole and is the writer's own bytes; the same visitor's STEP is refused 401", async ({ page }) => {
    test.setTimeout(120_000);
    // A visitor of this test's own: a made file counts against a visitor's 25 an hour, and a reused server keeps its count.
    const address = await becomeNewVisitor(page);
    const board = presetBoard("Shortboard", "Shortboard");

    const token = freshToken();
    const response = await postProFile(page, address, proFileForm({ kind: "brd", token, payload: board }));
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers["content-type"]).toBe(BRD_MIME);
    expect(headers["content-disposition"]).toContain('filename="Shortboard.brd"');
    expect(headers["cache-control"]).toBe("no-store");
    // Streamed: the answer names no length.
    expect(headers["content-length"]).toBeUndefined();

    // The body, read to the end, against the builder run here on the board as the route checks it (the save's own reader).
    const body = await response.body();
    const own = brdProFile(parseSnapshot(buildSnapshot(board)));
    expect(own.fileName).toBe("Shortboard.brd");
    expect(body.byteLength).toBe(own.bytes.byteLength);
    expect(body.equals(Buffer.from(own.bytes))).toBe(true);
    expect(resultCookieOf(response, token)).toBe(`ok:${own.counts[0]}`);
    // And it is a board file a program can open: it unlocks and reads back, with its two empty ends.
    const read = readBrdText(unscrambleBrd(new Uint8Array(body)));
    expect(read.sections.length).toBe(own.counts[0] + 2);

    // The same visitor, the same board, a STEP file: asked to sign in, and handed no file.
    const stepToken = freshToken();
    const step = await postProFile(page, address, proFileForm({ kind: "step", token: stepToken, payload: board }));
    expect(step.status()).toBe(401);
    expect(resultCookieOf(step, stepToken)).toBe("err:signin");
    expect(step.headers()["content-disposition"]).toBeUndefined();
    expect((await step.body()).toString("latin1")).not.toContain("ISO-10303-21");
  });

  test("a kind that does not exist is refused 400: the route loaded and read the request", async ({ page }) => {
    const token = freshToken();
    const response = await postProFile(page, ADDRESS, proFileForm({ kind: "zip", token, payload: presetBoard("Shortboard", "Shortboard") }));
    expect(response.status()).toBe(400);
    expect(resultCookieOf(response, token)).toBe("err:bad");
  });
});
