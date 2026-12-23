import { readFileSync } from "node:fs";
import { expect, test, type Download, type Locator, type Page } from "@playwright/test";
import { buildOutline } from "../lib/geometry/outline";
import { computeLongSheetLayout, LONG_SHEET_WIDTH_MM } from "../lib/geometry/template";
import { mmToInches } from "../lib/geometry/units";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { boardFileStem } from "../lib/models/board-file";
import type { DesignSnapshotFields } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRO_FILE_BODY_MAX_BYTES, PRO_FILE_CAP_PER_HOUR, PRO_FILE_FIELDS, parseProFileResult } from "../lib/pro-files/protocol";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import {
  becomeNewVisitor,
  freshToken,
  postProFile,
  presetBoard,
  proFileForm,
  resultCookieOf,
  routeRequestsOf,
} from "./helpers/pro-files";

/**
 * A Pro file made on the server (Phase 26, SRV-01; the first of them, the One Long Sheet). A shaper whose tier includes
 * it taps Download PDF in TEMPLATE's print window and the PDF that saves was made by the server: the page sends the
 * board's settings and nothing else, and the sheet comes back with the shaper's logo, which the page never sent. Nothing
 * asks the server before the tap. A caller without the tier is refused whatever they send, and 25 files an hour is the
 * limit.
 *
 * A Pro shaper is played with the dev-only brand stand-in (`brandStandIn`: `wide` is a Pro shaper with a logo; no
 * cookie is a signed-out visitor on the free app). Every test is its own visitor, so one test's files never count
 * against another's 25. The saved PDF is read back from disk on both projects: the iPhone project is WebKit, where a
 * save that waited after the tap would be blocked.
 */

/** How long the first ask may take on the suite's development server, which compiles the route on first ask. */
const ARRIVE_MS = 90_000;

async function dismissStrips(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

/** Keeps a board in this browser as an earlier visit left it, so TEMPLATE opens on it. */
async function keepBoard(page: Page, fields: DesignSnapshotFields) {
  const raw = openBoardCopyJson(fields, { modelId: null, ownerId: null, locked: false, dirty: true });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
}

const dialogOf = (page: Page) => page.getByRole("dialog", { name: "Print Template" });
const longSheetCard = (page: Page) => dialogOf(page).locator('[data-export-card="long-sheet"]');
const downloadButton = (page: Page) => dialogOf(page).getByRole("button", { name: /^(Download PDF|Preparing…)$/ });

/** Waits until React owns the element, so a tap right after the page loads never lands on server HTML. */
async function waitForReactOwned(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), { timeout: 30_000 })
    .toBe(true);
}

/** The saved PDF's page box, in points (the check of `e2e/long-sheet.spec.ts`). */
function mediaBox(pdf: string): { width: number; height: number } {
  const match = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
  if (!match) throw new Error("the PDF has no page box");
  return { width: Number(match[1]), height: Number(match[2]) };
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000);
  await dismissStrips(page);
});

test.describe("a Pro file made on the server", () => {
  test("a Pro shaper taps Download PDF once: the server makes the long sheet, with the logo the page never sent", async ({ page }) => {
    const boardName = `Fish 5'10"`;
    const fields = presetBoard("Fish", boardName);
    await becomeNewVisitor(page);
    await brandStandIn(page, "wide");
    const asked = routeRequestsOf(page);
    await keepBoard(page, fields);
    await page.goto("/design/outline");

    const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
    await expect(trigger).toBeVisible({ timeout: 30_000 });
    await waitForReactOwned(trigger);
    await trigger.click();
    await expect(dialogOf(page)).toBeVisible();
    await longSheetCard(page).click();
    await expect(longSheetCard(page)).toHaveAttribute("aria-pressed", "true");
    await expect(downloadButton(page)).toHaveText("Download PDF", { timeout: ARRIVE_MS });
    await expect(downloadButton(page)).toBeEnabled();

    // Opening the window and picking the card asked the server for nothing: a file is made by a tap and by nothing else.
    await page.waitForTimeout(1_500);
    expect(asked).toHaveLength(0);

    const [download] = (await Promise.all([
      page.waitForEvent("download", { timeout: ARRIVE_MS }),
      downloadButton(page).click(),
    ])) as [Download, void];

    // The tap asked once, with exactly the four fields: no logo, no sizes, no tier.
    expect(asked).toHaveLength(1);
    expect(asked[0].method()).toBe("POST");
    const sent = new URLSearchParams(asked[0].postData() ?? "");
    expect([...sent.keys()].sort()).toEqual(Object.values(PRO_FILE_FIELDS).sort());
    expect(sent.get(PRO_FILE_FIELDS.kind)).toBe("long-sheet");
    expect(sent.get(PRO_FILE_FIELDS.system)).toBe("imperial");
    expect(sent.get(PRO_FILE_FIELDS.token)).toMatch(/^[0-9a-f]{16}$/);
    const board = JSON.parse(sent.get(PRO_FILE_FIELDS.payload) ?? "null") as DesignSnapshotFields;
    expect(board.boardName).toBe(boardName);
    expect(board.outline.length).toBe(fields.outline.length);
    expect(asked[0].postData() ?? "").not.toContain("data%3Aimage");

    // The file that saves is named for the board and is the long sheet's one tall page.
    expect(download.suggestedFilename()).toBe(`${boardFileStem(boardName)}-long-sheet.pdf`);
    const path = await download.path();
    if (!path) throw new Error("the download has no file");
    const pdf = readFileSync(path).toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("/Count 1");
    const box = mediaBox(pdf);
    const layout = computeLongSheetLayout(buildOutline(fields.outline));
    expect(Math.abs(box.width - mmToInches(LONG_SHEET_WIDTH_MM) * 72)).toBeLessThan(0.05);
    expect(Math.abs(box.height - mmToInches(layout.heightMm) * 72)).toBeLessThan(0.05);
    // The shaper's logo is on it: the server's own copy, since the page sent none.
    expect(pdf).toMatch(/\/Subtype\s*\/Image/);

    // The window closes, and the tap asked only once.
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 30_000 });
    expect(asked).toHaveLength(1);
  });

  test("a caller without the tier is refused, and so is a request that is not the page's own", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    const board = presetBoard("Shortboard", "Shortboard");

    // Signed out on the free app: asked to sign in, told so through the token's cookie, and handed no file.
    const token = freshToken();
    const signedOut = await postProFile(page, address, proFileForm({ kind: "long-sheet", token, payload: board }));
    expect(signedOut.status()).toBe(401);
    expect(resultCookieOf(signedOut, token)).toBe("err:signin");
    expect((await signedOut.body()).toString("latin1").startsWith("%PDF-")).toBe(false);
    expect(signedOut.headers()["content-disposition"]).toBeUndefined();

    // A logo or a tier written into the request changes nothing.
    const dressed = freshToken();
    const withExtras = await postProFile(
      page,
      address,
      `${proFileForm({ kind: "long-sheet", token: dressed, payload: board })}&tier=high&logo=data%3Aimage%2Fpng%3Bbase64%2CAAAA`,
    );
    expect(withExtras.status()).toBe(401);
    expect(resultCookieOf(withExtras, dressed)).toBe("err:signin");

    // A kind that does not exist.
    const unknownToken = freshToken();
    const unknown = await postProFile(page, address, proFileForm({ kind: "zip", token: unknownToken, payload: board }));
    expect(unknown.status()).toBe(400);
    expect(resultCookieOf(unknown, unknownToken)).toBe("err:bad");

    // A body past the size limit.
    const big = await postProFile(
      page,
      address,
      proFileForm({ kind: "long-sheet", token: freshToken(), payload: JSON.stringify({ boardName: "x".repeat(PRO_FILE_BODY_MAX_BYTES) }) }),
    );
    expect(big.status()).toBe(413);

    // A request another site's page started.
    const crossToken = freshToken();
    const crossSite = await postProFile(page, address, proFileForm({ kind: "long-sheet", token: crossToken, payload: board }), {
      "sec-fetch-site": "cross-site",
    });
    expect(crossSite.status()).toBe(403);
    expect(resultCookieOf(crossSite, crossToken)).toBeNull();
  });

  test("the route answers nothing but a POST", async ({ page }) => {
    await becomeNewVisitor(page);
    const got = await page.request.get("/api/pro-files", { failOnStatusCode: false });
    expect(got.status()).toBe(405);
  });

  test("25 files an hour: the 26th is refused and told how many minutes to wait", async ({ page }) => {
    const address = await becomeNewVisitor(page);
    await brandStandIn(page, "wide");
    const board = presetBoard("Shortboard", "Shortboard");

    for (let made = 1; made <= PRO_FILE_CAP_PER_HOUR; made += 1) {
      const token = freshToken();
      const response = await postProFile(page, address, proFileForm({ kind: "long-sheet", token, payload: board }));
      expect(response.status(), `file ${made}`).toBe(200);
      expect(resultCookieOf(response, token), `file ${made}`).toBe("ok");
      if (made === 1) {
        const pdf = (await response.body()).toString("latin1");
        expect(pdf.startsWith("%PDF-")).toBe(true);
        expect(response.headers()["content-type"]).toBe("application/pdf");
        expect(response.headers()["content-disposition"]).toContain('filename="Shortboard-long-sheet.pdf"');
        expect(response.headers()["cache-control"]).toBe("no-store");
      }
    }

    const token = freshToken();
    const refused = await postProFile(page, address, proFileForm({ kind: "long-sheet", token, payload: board }));
    expect(refused.status()).toBe(429);
    const told = parseProFileResult(resultCookieOf(refused, token) ?? "");
    expect(told).not.toBeNull();
    expect(told).toMatchObject({ ok: false, code: "cap" });
    const minutes = told && !told.ok ? told.minutes : null;
    expect(minutes).not.toBeNull();
    expect(minutes!).toBeGreaterThanOrEqual(1);
    expect(minutes!).toBeLessThanOrEqual(60);
    expect((await refused.body()).toString("latin1").startsWith("%PDF-")).toBe(false);

    // Another visitor is not held up by this one's 25.
    const other = await becomeNewVisitor(page);
    const otherToken = freshToken();
    const fresh = await postProFile(page, other, proFileForm({ kind: "long-sheet", token: otherToken, payload: board }));
    expect(fresh.status()).toBe(200);
  });
});
