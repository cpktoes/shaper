import { readFileSync } from "node:fs";
import { expect, test, type Download, type Page, type Request } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
import { PRO_FILE_COPY } from "../components/pro-files/pro-file-copy";
import { PRO_FILE_DELIVERY_TEST_KEY, PRO_FILE_FRAME_LINGER_MS } from "../components/pro-files/pro-file-delivery";
import { RACK_COPY } from "../components/setup/rack-config";
import { presetDesignFields } from "../lib/blanks/preset-blanks";
import { CNC_LAYERS } from "../lib/export/cnc-files";
import { DXF_MILLIMETRES, readDxf } from "../lib/export/dxf";
import { readStep, STEP_SCHEMA } from "../lib/export/step";
import { DEFAULT_BOTTOM, pickCut, startingChannels, type BoardBottom } from "../lib/geometry/bottom";
import { LIVE_DESIGN_RULES, designBottomBoard, designFinPlacement, designSideProfile } from "../lib/geometry/design";
import { buildOutline } from "../lib/geometry/outline";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { inchesToMm } from "../lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "../lib/geometry/volume";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { boardFileStem } from "../lib/models/board-file";
import type { DesignSnapshotFields } from "../lib/models/design-snapshot";
import { OPEN_BOARD_STORAGE_KEY, openBoardCopyJson } from "../lib/models/open-board";
import { PRO_FILE_FIELDS, PRO_FILE_TIMEOUT_MS } from "../lib/pro-files/protocol";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { freshPracticeRack } from "./helpers/practice-rack";
import { answerRoute, answerRouteWithoutCookie, becomeNewVisitor, holdRoute, routeRequestsOf, useDelivery } from "./helpers/pro-files";
import { goToScreen } from "./helpers/screens";

/**
 * Export STEP File and Export 3D .dxf File on the 3D page (Phase 20, R2, R3, R4; D-13, D-15; Phase 26, D-01, D-04, D-09):
 * since Phase 26 the server makes each file when its own button is pressed, and nothing before. The pressed button reads
 * Preparing… while the server works; then the file saves (one tap, the way that ships) or, in the two-tap fallback
 * (`useDelivery(page, "blob")`), the button reads its Save label and the second press saves it. A free or signed-out
 * shaper sees the pair greyed with the one premium line, and the page asks the server for nothing.
 *
 * Premium is played with the dev-only brand stand-in (`brandStandIn`: `wide` is premium, `unreadable` is premium whose
 * brand failed to load, no cookie is free); the server reads the same stand-in. Every test is its own visitor
 * (`becomeNewVisitor`), so no test's files count against another's 25 an hour. The route is held (`holdRoute`) to read
 * Preparing…, and answered in the server's place (`answerRoute`) for a failure or the cap. Every label comes from
 * `THREE_D_COPY` or `PRO_FILE_COPY`, every file name from `boardFileStem`, and every saved file is read back with the
 * writer's own reader (`readStep`, `readDxf`), so nothing here is typed twice. The iPhone project is WebKit, so the
 * saves are proven there too. Every case runs signed out.
 */

/** WebKit draws its first frame slowly on the suite's development server. */
const FIRST_FRAME_MS = 30_000;
/** How long a file may take to arrive from the development server: it compiles the route on the first ask. */
const ARRIVE_MS = 120_000;
/** Vercel's limit on an answer that is not streamed: 4.5 MB. */
const VERCEL_UNSTREAMED_LIMIT_BYTES = 4.5 * 1024 * 1024;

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

/**
 * A preset as its card opens it, named, at its own length or another, kept in this browser as an earlier visit left it;
 * with a `bottom` of its own when one is given.
 */
async function keepBoard(page: Page, presetName: string, boardName: string, lengthMm?: number, bottom?: BoardBottom) {
  const preset = BOARD_PRESETS.find((p) => p.name === presetName);
  if (!preset) throw new Error(`no ${presetName} preset`);
  const base = presetDesignFields(preset);
  const fields: DesignSnapshotFields = {
    ...base,
    outline: lengthMm === undefined ? base.outline : { ...base.outline, length: lengthMm as typeof base.outline.length },
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName,
    finSystem: "fcs2",
    ...(bottom ? { bottom } : {}),
  };
  const raw = openBoardCopyJson(fields, { modelId: null, ownerId: null, locked: false, dirty: true });
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [OPEN_BOARD_STORAGE_KEY, raw] as const);
}

/**
 * A preset's bottom with a Rolled Vee tail and eight channels on their starting numbers, built with the app's own helpers
 * against the board the preset makes, in the order the channelled test boards use them
 * (`lib/geometry/__fixtures__/phase17-channel-boards.ts`).
 */
function rolledVeeEightChannels(presetName: string): BoardBottom {
  const preset = BOARD_PRESETS.find((p) => p.name === presetName);
  if (!preset) throw new Error(`no ${presetName} preset`);
  const fields = presetDesignFields(preset);
  const board = designBottomBoard(
    fields.outline,
    buildOutline(fields.outline),
    designSideProfile(fields, LIVE_DESIGN_RULES),
    designFinPlacement(fields),
  );
  const cuts = pickCut(DEFAULT_BOTTOM, "tail", "Rolled Vee", board);
  return { ...cuts, channels: startingChannels(8, board, cuts.channels) };
}

const stepButton = (page: Page) => page.locator("[data-three-d-step]");
const dxfButton = (page: Page) => page.locator("[data-three-d-dxf]");
const cadBlock = (page: Page) => page.locator("[data-three-d-cad-export]");
/** Both CAD buttons' status lines: two on a premium page, none on a locked one. */
const cadStatuses = (page: Page) => page.locator("[data-three-d-cad-export] [role='status']");
const stepStatus = (page: Page) => page.locator("[data-three-d-step-status]");
const dxfStatus = (page: Page) => page.locator("[data-three-d-dxf-status]");
const brdStatus = (page: Page) => page.locator("[data-three-d-export] [role='status']");

async function waitForBoard(page: Page) {
  await expect(page.locator("[data-board-3d]")).toHaveAttribute("data-board-state", "ready", { timeout: FIRST_FRAME_MS });
}

/** A request for the old background build (its worker or either writer): what no page may make any more. */
const isBuilderRequest = (url: string) => /cad-files[._]worker|lib[/_]export[/_](step|cad-files)/.test(url);

/** Every request the page and its workers make, from the first load on. */
function watchRequests(page: Page): string[] {
  const urls: string[] = [];
  page.context().on("request", (request: Request) => urls.push(request.url()));
  return urls;
}

/** Every file the browser saves, from now on. */
function watchDownloads(page: Page): Download[] {
  const saved: Download[] = [];
  page.on("download", (download) => saved.push(download));
  return saved;
}

/** The four fields a request carried, as the route reads them. */
function sentFields(request: Request): URLSearchParams {
  return new URLSearchParams(request.postData() ?? "");
}

/** The bytes the browser saved. */
async function savedBytes(download: Download): Promise<Buffer> {
  const path = await download.path();
  if (!path) throw new Error("the download has no file");
  return readFileSync(path);
}

/** Presses a button and answers the file the browser saved (one tap: the press itself; two taps: the Save press). */
async function pressAndSave(page: Page, button: ReturnType<typeof stepButton>): Promise<Download> {
  const [download] = (await Promise.all([page.waitForEvent("download", { timeout: ARRIVE_MS }), button.click()])) as [
    Download,
    void,
  ];
  return download;
}

/** Reads a saved STEP back with the writer's own reader, and checks its name. */
async function readSavedStep(download: Download, boardName: string) {
  const fileName = `${boardFileStem(boardName)}.step`;
  expect(download.suggestedFilename()).toBe(fileName);
  const bytes = await savedBytes(download);
  const back = readStep(new TextDecoder().decode(bytes));
  expect(back.solids).toBe(1);
  expect(back.shells).toBe(1);
  expect(back.unitMm).toBe(true);
  expect(back.schema).toBe(STEP_SCHEMA);
  expect(back.sectionCount).not.toBeNull();
  // every edge tells a CAD program where it sits on its two faces (D-22): its two pcurves, one on each face
  expect(back.edgePcurves.edges).toBeGreaterThan(0);
  expect(back.edgePcurves.otherwise).toBe(0);
  return { fileName, back, size: bytes.byteLength };
}

/**
 * Reads a saved 3D .dxf back with the writer's own reader: millimetres, the four curve layers and MESH, and a mesh. The
 * slice count is the file's own: its distinct SLICES stations.
 */
async function readSavedDxf(download: Download, boardName: string) {
  const fileName = `${boardFileStem(boardName)}-3d.dxf`;
  expect(download.suggestedFilename()).toBe(fileName);
  const bytes = await savedBytes(download);
  const back = readDxf(new TextDecoder().decode(bytes));
  expect(back.header.$INSUNITS).toBe(String(DXF_MILLIMETRES));
  const layers = new Set([...back.polylines.map((p) => p.layer), ...back.faces.map((f) => f.layer)]);
  expect([...layers].sort()).toEqual(
    [CNC_LAYERS.outline, CNC_LAYERS.deck, CNC_LAYERS.bottom, CNC_LAYERS.slices, CNC_LAYERS.mesh].sort(),
  );
  expect(back.faces.length).toBeGreaterThan(0);
  const slices = new Set(back.polylines.filter((p) => p.layer === CNC_LAYERS.slices).map((p) => p.points[0][0].toFixed(3))).size;
  return { fileName, slices, faces: back.faces.length, size: bytes.byteLength };
}

/** One tap on Export STEP File: the file saves, and the done line names it and quotes the count read from it. */
async function saveStep(page: Page, boardName: string) {
  const step = await readSavedStep(await pressAndSave(page, stepButton(page)), boardName);
  await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
    THREE_D_COPY.exportStepDone(step.fileName, step.back.sectionCount!),
    { timeout: 30_000 },
  );
  await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
  return step;
}

/** One tap on Export 3D .dxf File: the file saves, and the done line quotes the file's own two counts. */
async function saveDxf(page: Page, boardName: string) {
  const dxf = await readSavedDxf(await pressAndSave(page, dxfButton(page)), boardName);
  await expect(page.locator('[data-three-d-dxf-status="done"]')).toHaveText(
    THREE_D_COPY.exportDxfDone(dxf.fileName, dxf.slices, dxf.faces),
    { timeout: 30_000 },
  );
  await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
  return dxf;
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await dismissStrips(page);
  await becomeNewVisitor(page);
});

test.describe("Export STEP File and Export 3D .dxf File on the 3D page", () => {
  test("free: both buttons are greyed with the one premium line, and the page never asks the server", async ({ page }) => {
    const urls = watchRequests(page);
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    for (const button of [stepButton(page), dxfButton(page)]) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
      await expect(button).toHaveAttribute("aria-describedby", "three-d-cad-locked");
      await expect(button).not.toHaveAttribute("disabled");
    }
    // One line for the pair, under the second button.
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(1);
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveText(THREE_D_COPY.exportCadLocked);
    await expect(page.locator("#three-d-cad-locked")).toHaveCount(1);
    await expect(cadStatuses(page)).toHaveCount(0);
    // The .brd keeps its one status line, untouched.
    await expect(brdStatus(page)).toHaveCount(1);
    // A press on a greyed button does nothing.
    await stepButton(page).dispatchEvent("click");
    await dxfButton(page).dispatchEvent("click");
    // A moment more for anything late, then: the route was never asked, and no builder was ever loaded.
    await page.waitForTimeout(2_000);
    expect(asked).toHaveLength(0);
    expect(urls.filter(isBuilderRequest)).toEqual([]);
  });

  test("premium, never before the tap: opening the page and changing the board ask the server nothing", async ({ page }) => {
    await brandStandIn(page, "wide");
    const urls = watchRequests(page);
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await expect(stepButton(page)).toBeVisible({ timeout: FIRST_FRAME_MS });
    // Live at once: no Preparing… until a press.
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    await waitForBoard(page);
    await expect(stepButton(page)).toBeEnabled();
    await expect(dxfButton(page)).toBeEnabled();
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);

    // The board changes on TEMPLATE: an inch off its length.
    await goToScreen(page, "TEMPLATE");
    const slider = page.getByRole("slider", { name: "Board Length" }).first();
    await expect(slider).toBeVisible({ timeout: 30_000 });
    const before = await slider.getAttribute("aria-valuenow");
    await expect(async () => {
      await slider.focus();
      await page.keyboard.press("ArrowLeft");
      expect(await slider.getAttribute("aria-valuenow")).not.toBe(before);
    }).toPass({ timeout: 30_000 });

    // Back on the 3D page, the changed board: both buttons still read their export labels, and nothing was asked.
    await goToScreen(page, "3D");
    await waitForBoard(page);
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    await expect(stepButton(page)).toBeEnabled();
    await page.waitForTimeout(2_000);
    expect(asked).toHaveLength(0);
    // And no page loads the old background build any more, a premium one included.
    expect(urls.filter(isBuilderRequest)).toEqual([]);
  });

  test("premium, one tap: Preparing… on the pressed button alone, then the solid saves, then the 3D .dxf, each with its done line", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);
    await expect(stepButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(dxfButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(0);
    // Each button's line is in the page, empty, before the tap.
    await expect(cadStatuses(page)).toHaveCount(2);
    await expect(stepStatus(page)).toHaveText("");
    await expect(dxfStatus(page)).toHaveText("");

    // The server is held: Export STEP File alone reads Preparing… and takes no second press. The server makes one file at a
    // time per shaper, so the other two buttons wait too (code review WR-01), with their words unchanged.
    const hold = await holdRoute(page);
    const download = page.waitForEvent("download", { timeout: ARRIVE_MS });
    await stepButton(page).click();
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportPreparing);
    await expect(stepButton(page)).toBeDisabled();
    await expect(stepStatus(page)).toHaveAttribute("data-three-d-step-status", "preparing");
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    await expect(dxfButton(page)).toBeDisabled();
    await expect(page.locator("[data-three-d-export] button").first()).toBeDisabled();
    await expect.poll(() => hold.held()).toBe(1);
    await hold.release();

    const step = await readSavedStep(await download, "Shortboard");
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone(step.fileName, step.back.sectionCount!),
      { timeout: 30_000 },
    );
    await expect(stepStatus(page).locator("span.text-surf-ink")).toHaveText(step.fileName);
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(stepButton(page)).toBeEnabled();
    await expect(dxfButton(page)).toBeEnabled();
    await expect(page.locator("[data-three-d-export] button").first()).toBeEnabled();

    // The tap asked once, with exactly the four fields: the kind, the system, the token and the board. No logo, no tier.
    expect(asked).toHaveLength(1);
    expect(asked[0].method()).toBe("POST");
    const sent = sentFields(asked[0]);
    expect([...sent.keys()].sort()).toEqual(Object.values(PRO_FILE_FIELDS).sort());
    expect(sent.get(PRO_FILE_FIELDS.kind)).toBe("step");
    expect(sent.get(PRO_FILE_FIELDS.system)).toBe("imperial");
    expect((JSON.parse(sent.get(PRO_FILE_FIELDS.payload) ?? "null") as DesignSnapshotFields).boardName).toBe("Shortboard");
    expect(asked[0].postData() ?? "").not.toContain("data%3Aimage");

    // The 3D .dxf: its own tap, its own file, its own line quoting the file's own counts; the STEP's line stays.
    const dxf = await saveDxf(page, "Shortboard");
    await expect(dxfStatus(page).locator("span.text-surf-ink")).toHaveText(dxf.fileName);
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone(step.fileName, step.back.sectionCount!),
    );
    expect(asked).toHaveLength(2);
    expect(sentFields(asked[1]).get(PRO_FILE_FIELDS.kind)).toBe("dxf");
    expect([...sentFields(asked[1]).keys()].sort()).toEqual(Object.values(PRO_FILE_FIELDS).sort());
    // The .brd's own line is still the one status line in its block, and still empty.
    await expect(brdStatus(page)).toHaveCount(1);
    await expect(brdStatus(page)).toHaveText("");
    // Nothing under either CAD button says anything was left out: nothing was.
    const said = (await cadBlock(page).textContent()) ?? "";
    expect(said).not.toContain(THREE_D_COPY.exportSwallowNote);
    expect(said).not.toContain(THREE_D_COPY.exportChannelsNote);
    expect(said).not.toContain(THREE_D_COPY.exportQuadNote);
  });

  test("premium, two taps: Preparing…, then Save STEP File with nothing saved, and the second press saves it; the same for the 3D .dxf", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    await useDelivery(page, "blob");
    const asked = routeRequestsOf(page);
    const saved = watchDownloads(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    const hold = await holdRoute(page);
    await stepButton(page).click();
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportPreparing);
    await expect(stepButton(page)).toBeDisabled();
    await expect.poll(() => hold.held()).toBe(1);
    await hold.release();

    // The file is in the page: the button reads Save STEP File, live, and nothing has saved yet.
    await expect(stepButton(page)).toHaveText(PRO_FILE_COPY.saveStep, { timeout: ARRIVE_MS });
    await expect(stepButton(page)).toBeEnabled();
    await expect(stepStatus(page)).toHaveText("");
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);
    const step = await readSavedStep(await pressAndSave(page, stepButton(page)), "Shortboard");
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone(step.fileName, step.back.sectionCount!),
    );
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    expect(asked).toHaveLength(1);
    expect([...sentFields(asked[0]).keys()].sort()).toEqual(Object.values(PRO_FILE_FIELDS).sort());

    // The 3D .dxf, the same way.
    await dxfButton(page).click();
    await expect(dxfButton(page)).toHaveText(PRO_FILE_COPY.saveDxf, { timeout: ARRIVE_MS });
    await expect(dxfButton(page)).toBeEnabled();
    await page.waitForTimeout(500);
    expect(saved).toHaveLength(1);
    const dxf = await readSavedDxf(await pressAndSave(page, dxfButton(page)), "Shortboard");
    await expect(page.locator('[data-three-d-dxf-status="done"]')).toHaveText(
      THREE_D_COPY.exportDxfDone(dxf.fileName, dxf.slices, dxf.faces),
    );
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    expect(asked).toHaveLength(2);
    expect(saved).toHaveLength(2);
  });

  test("premium, two taps: a board change drops a held file, and the button reads Export STEP File again", async ({ page }) => {
    await brandStandIn(page, "wide");
    await useDelivery(page, "blob");
    const saved = watchDownloads(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    await stepButton(page).click();
    await expect(stepButton(page)).toHaveText(PRO_FILE_COPY.saveStep, { timeout: ARRIVE_MS });

    // The board changes on this very page: the tail rail's Blends From, one step.
    const panel = page.locator("[data-three-d-controls]");
    await panel.getByRole("button", { name: new RegExp(THREE_D_COPY.railBlendHeading) }).click();
    const blends = panel.getByRole("slider", { name: THREE_D_COPY.tailRailBlendsFromSlider, exact: true });
    const before = await blends.getAttribute("aria-valuenow");
    await expect(async () => {
      await blends.focus();
      await page.keyboard.press("ArrowRight");
      expect(await blends.getAttribute("aria-valuenow")).not.toBe(before);
    }).toPass({ timeout: 30_000 });

    // The held file was the board before: it is dropped, and nothing saved.
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(stepButton(page)).toBeEnabled();
    await expect(stepStatus(page)).toHaveAttribute("data-three-d-step-status", "idle");
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);

    // Away to TEMPLATE and back, at Save STEP File again: leaving the page drops it too.
    await stepButton(page).click();
    await expect(stepButton(page)).toHaveText(PRO_FILE_COPY.saveStep, { timeout: ARRIVE_MS });
    await goToScreen(page, "TEMPLATE");
    await goToScreen(page, "3D");
    await waitForBoard(page);
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    expect(saved).toEqual([]);
  });

  test(`premium: a name with ' and " saves as a safe file name`, async ({ page }) => {
    const name = `Fish 5'10"`;
    await brandStandIn(page, "wide");
    await keepBoard(page, "Fish", name);
    await page.goto("/design/3d");
    await waitForBoard(page);
    const { fileName, back } = await saveStep(page, name);
    expect(fileName).toBe("Fish 5'10.step");
    expect(back.product).toMatch(/^[A-Za-z0-9 .\-_]{1,80}$/);
    const dxf = await saveDxf(page, name);
    expect(dxf.fileName).toBe("Fish 5'10-3d.dxf");
  });

  test("premium with a brand that failed to load: both buttons are live, and both files still save", async ({ page }) => {
    await brandStandIn(page, "unreadable");
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);
    await expect(stepButton(page)).toBeEnabled();
    await expect(dxfButton(page)).toBeEnabled();
    await expect(stepButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(dxfButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(0);
    // The CAD files carry no logo, so the server makes them whatever the brand.
    await saveStep(page, "Shortboard");
    await saveDxf(page, "Shortboard");
  });

  test("premium on a locked board: both buttons still save", async ({ page }) => {
    await brandStandIn(page, "wide");
    await forgetOpenBoardOnEveryLoad(page);
    await freshPracticeRack(page);
    const board1 = standInRackRows(5)[0];
    await page.goto(`${RACK_STAND_IN_ROUTE}?boards=5`);
    await expect(page.locator("[data-rack-board]")).toHaveCount(5);
    await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(5);
    await page.getByRole("button", { name: `Board actions for ${board1.name}` }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.getByRole("menu").getByRole("menuitemcheckbox", { name: BOARD_LOCK_COPY.lockBoard }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    const open = page.getByRole("group", { name: RACK_COPY.captionGroup(board1.name) }).getByRole("button", { name: RACK_COPY.open });
    await expect(open).toBeVisible();
    // A press that lands before React owns the button does nothing (or loads the page fresh and loses the lock).
    await open.evaluate(async (el) => {
      for (let i = 0; i < 100 && !Object.keys(el).some((k) => k.startsWith("__reactFiber")); i++) {
        await new Promise((r) => setTimeout(r, 50));
      }
    });
    await open.click();
    await page.waitForURL("**/design/outline");
    await expect(page.getByRole("button", { name: BOARD_LOCK_COPY.unlockLabel }).filter({ visible: true })).toHaveCount(1, {
      timeout: 20_000,
    });
    await goToScreen(page, "3D");
    await waitForBoard(page);
    await expect(stepButton(page)).toHaveAttribute("data-lock-exempt");
    await expect(dxfButton(page)).toHaveAttribute("data-lock-exempt");
    await expect(stepButton(page)).toBeEnabled();
    await saveStep(page, board1.name);
    await saveDxf(page, board1.name);
  });

  test("premium, 12'0\" Longboard: both files come whole through the server, each over 4.5 MB", async ({ page }, info) => {
    test.setTimeout(420_000);
    await brandStandIn(page, "wide");
    await keepBoard(page, "Longboard", "Longboard 12ft", inchesToMm(144));
    await page.goto("/design/3d");
    await waitForBoard(page);
    const started = Date.now();
    const step = await saveStep(page, "Longboard 12ft");
    const stepMs = Date.now() - started;
    const dxf = await saveDxf(page, "Longboard 12ft");
    console.log(
      `[pro-files] ${info.project.name} Longboard 12'0": STEP ${step.size} bytes in ${stepMs} ms; 3D .dxf ${dxf.size} bytes`,
    );
    expect(step.size).toBeGreaterThan(VERCEL_UNSTREAMED_LIMIT_BYTES);
    expect(dxf.size).toBeGreaterThan(VERCEL_UNSTREAMED_LIMIT_BYTES);
  });

  test("premium, Fish with eight channels on a Rolled Vee tail: the channelled board saves as one solid and its 3D .dxf", async ({
    page,
  }, info) => {
    test.setTimeout(300_000);
    await brandStandIn(page, "wide");
    await keepBoard(page, "Fish", "Fish 8 channels", undefined, rolledVeeEightChannels("Fish"));
    await page.goto("/design/3d");
    await waitForBoard(page);
    const step = await saveStep(page, "Fish 8 channels");
    const dxf = await saveDxf(page, "Fish 8 channels");
    console.log(`[pro-files] ${info.project.name} Fish 8 channels: STEP ${step.size} bytes; 3D .dxf ${dxf.size} bytes`);
  });

  test("premium: a file the server could not make reads the failed line in warning ink, and the next press saves", async ({ page }) => {
    await brandStandIn(page, "wide");
    const saved = watchDownloads(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    const answer = await answerRoute(page, { status: 500, result: "err:fail" });
    await stepButton(page).click();
    await expect(stepStatus(page)).toHaveText(THREE_D_COPY.exportFailed, { timeout: 30_000 });
    await expect(stepStatus(page)).toHaveClass(/text-surf-warning-ink/);
    expect(answer.answered()).toBe(1);
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(stepButton(page)).toBeEnabled();
    // The other button's line is its own.
    await expect(dxfStatus(page)).toHaveText("");
    await dxfButton(page).click();
    await expect(dxfStatus(page)).toHaveText(THREE_D_COPY.exportFailed, { timeout: 30_000 });
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);

    // Let through, the next press saves, and the line is the done line in muted ink.
    await answer.stop();
    await saveStep(page, "Shortboard");
    await expect(stepStatus(page)).not.toHaveClass(/text-surf-warning-ink/);
  });

  // Code review IN-02: the one-tap way learns its answer from a cookie. An answer that carries none (the host's own error
  // page when the route never answered) used to leave the button on Preparing… for the whole 45-second wait.
  test("premium, one tap: an answer with no cookie reads the failed line straight away, not after the 45-second wait", async ({ page }) => {
    await brandStandIn(page, "wide");
    const saved = watchDownloads(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    const answer = await answerRouteWithoutCookie(page, 504);
    const pressedAt = Date.now();
    await stepButton(page).click();
    await expect(stepStatus(page)).toHaveText(THREE_D_COPY.exportFailed, { timeout: 20_000 });
    // Well inside the 45 seconds the page would otherwise wait for a cookie.
    expect(Date.now() - pressedAt).toBeLessThan(20_000);
    expect(PRO_FILE_TIMEOUT_MS).toBeGreaterThanOrEqual(45_000);
    expect(answer.answered()).toBe(1);
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(stepButton(page)).toBeEnabled();
    await expect(dxfButton(page)).toBeEnabled();
    // The hidden frame the tap made is gone with the wait.
    await expect(page.locator('iframe[name^="pro-file-"]')).toHaveCount(0);
    expect(saved).toEqual([]);

    // Let through, the next press saves.
    await answer.stop();
    await saveStep(page, "Shortboard");
  });

  // Code review IN-06: the route lets a download run for two minutes, so the frame it runs through must stay that long.
  test("premium, one tap: the hidden frame a file saves through stays the two minutes the route allows a download, then goes", async ({ page }) => {
    await brandStandIn(page, "wide");
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);
    const frames = page.locator('iframe[name^="pro-file-"]');
    await expect(frames).toHaveCount(0);
    // The page's clock is the test's from here: the two minutes are moved forward, never slept through.
    await page.clock.install();

    await saveStep(page, "Shortboard");
    await expect(frames).toHaveCount(1);
    // A minute on, where the frame used to be removed, it is still there; and a second short of the two minutes.
    await page.clock.fastForward(61_000);
    await expect(frames).toHaveCount(1);
    await page.clock.fastForward(PRO_FILE_FRAME_LINGER_MS - 61_000 - 5_000);
    await expect(frames).toHaveCount(1);
    await page.clock.fastForward(10_000);
    await expect(frames).toHaveCount(0);
    expect(PRO_FILE_FRAME_LINGER_MS).toBe(120_000);
  });

  test("premium, no connection (D-04): the offline line at once on either button, and nothing asked", async ({ page }) => {
    await brandStandIn(page, "wide");
    const asked = routeRequestsOf(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    await page.context().setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await stepButton(page).click();
    await expect(stepStatus(page)).toHaveText(PRO_FILE_COPY.offline);
    await expect(stepStatus(page)).toHaveText("Needs a connection, try again when you're online.");
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(stepButton(page)).toBeEnabled();
    await dxfButton(page).click();
    await expect(dxfStatus(page)).toHaveText(PRO_FILE_COPY.offline);
    expect(asked).toHaveLength(0);
    await page.context().setOffline(false);
  });

  test("premium, the hour's cap (D-09): the line reads the server's own minutes, either way to save", async ({ page }) => {
    await brandStandIn(page, "wide");
    const saved = watchDownloads(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);

    const twelve = await answerRoute(page, { status: 429, result: "err:cap:12" });
    await stepButton(page).click();
    await expect(stepStatus(page)).toHaveText("You've made a lot of files in the last hour, try again in 12 minutes.", {
      timeout: 30_000,
    });
    await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
    await expect(stepButton(page)).toBeEnabled();
    await twelve.stop();

    // The two-tap way reads the same line from its own fetch.
    await page.evaluate(([key]) => window.sessionStorage.setItem(key, "blob"), [PRO_FILE_DELIVERY_TEST_KEY] as const);
    const one = await answerRoute(page, { status: 429, result: "err:cap:1" });
    await dxfButton(page).click();
    await expect(dxfStatus(page)).toHaveText(PRO_FILE_COPY.cap(1), { timeout: 30_000 });
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    await one.stop();
    await page.waitForTimeout(500);
    expect(saved).toEqual([]);
  });
});
