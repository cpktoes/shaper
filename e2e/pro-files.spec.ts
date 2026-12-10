import { readFileSync } from "node:fs";
import { expect, test, type Download, type Page, type Request } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { BOARD_LOCK_COPY } from "../components/design/board-lock-copy";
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
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { freshPracticeRack } from "./helpers/practice-rack";
import { goToScreen } from "./helpers/screens";

/**
 * Export STEP File and Export 3D .dxf File on the 3D page (Phase 20, R2, R3, R4; D-05, D-13, D-15, D-19): a premium
 * shaper's board is made into one STEP solid and one 3D .dxf by a background worker as soon as the page has the board, and
 * each button's tap saves its file; a free or signed-out shaper sees the pair greyed with the one premium line, and the
 * page never asks for the worker or the writers.
 *
 * Premium is played with the dev-only brand stand-in (`brandStandIn`: `wide` is premium, `unreadable` is premium whose
 * brand failed to load, no cookie is free). Every label comes from `THREE_D_COPY`, every file name from `boardFileStem`,
 * and every downloaded file is read back with the writer's own reader (`readStep`, `readDxf`), so nothing here is typed
 * twice. The
 * iPhone project is WebKit, so the downloads are proven there too. Every case runs signed out.
 */

/** WebKit draws its first frame slowly on the suite's development server. */
const FIRST_FRAME_MS = 30_000;
/** How long the background worker may take on the development server, the 12'0" board on WebKit included. */
const BUILD_MS = 60_000;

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

/** A request for the CAD worker or either writer: what a free page must never make. */
const isBuilderRequest = (url: string) => /cad-files[._]worker|lib[/_]export[/_](step|cad-files)/.test(url);

/** Every request the page and its workers make, from the first load on. */
function watchRequests(page: Page): string[] {
  const urls: string[] = [];
  page.context().on("request", (request: Request) => urls.push(request.url()));
  return urls;
}

/**
 * Waits for the STEP button to be made live by the background worker, and answers how long that took: from the board's
 * first frame, and from the last worker the page started (in development React starts every effect twice).
 */
async function waitForStep(page: Page, workerStarted: () => number | null) {
  const ready = Date.now();
  await expect(stepButton(page)).toBeEnabled({ timeout: BUILD_MS });
  const live = Date.now();
  await expect(stepButton(page)).toHaveText(THREE_D_COPY.exportStepButton);
  const started = workerStarted();
  return { fromFirstFrameMs: live - ready, fromWorkerMs: started === null ? null : live - started };
}

/** Records when the page last started a worker. */
function watchWorkers(page: Page): () => number | null {
  let at: number | null = null;
  page.on("worker", () => {
    at = Date.now();
  });
  return () => at;
}

/** Taps Export STEP File and reads the file the browser saved back with the writer's own reader. */
async function saveStep(page: Page, boardName: string) {
  const [download] = (await Promise.all([page.waitForEvent("download"), stepButton(page).click()])) as [Download, void];
  const fileName = `${boardFileStem(boardName)}.step`;
  expect(download.suggestedFilename()).toBe(fileName);
  const path = await download.path();
  if (!path) throw new Error("the download has no file");
  const back = readStep(new TextDecoder().decode(readFileSync(path)));
  expect(back.solids).toBe(1);
  expect(back.shells).toBe(1);
  expect(back.unitMm).toBe(true);
  expect(back.schema).toBe(STEP_SCHEMA);
  expect(back.sectionCount).not.toBeNull();
  // every edge tells a CAD program where it sits on its two faces (D-22): its two pcurves, one on each face
  expect(back.edgePcurves.edges).toBeGreaterThan(0);
  expect(back.edgePcurves.otherwise).toBe(0);
  return { fileName, back };
}

/**
 * Taps Export 3D .dxf File and reads the file the browser saved back with the writer's own reader: millimetres, the four
 * curve layers and MESH, and a mesh. The slice count is the file's own: its distinct SLICES stations.
 */
async function saveDxf(page: Page, boardName: string) {
  const [download] = (await Promise.all([page.waitForEvent("download"), dxfButton(page).click()])) as [Download, void];
  const fileName = `${boardFileStem(boardName)}-3d.dxf`;
  expect(download.suggestedFilename()).toBe(fileName);
  const path = await download.path();
  if (!path) throw new Error("the download has no file");
  const back = readDxf(new TextDecoder().decode(readFileSync(path)));
  expect(back.header.$INSUNITS).toBe(String(DXF_MILLIMETRES));
  const layers = new Set([...back.polylines.map((p) => p.layer), ...back.faces.map((f) => f.layer)]);
  expect([...layers].sort()).toEqual(
    [CNC_LAYERS.outline, CNC_LAYERS.deck, CNC_LAYERS.bottom, CNC_LAYERS.slices, CNC_LAYERS.mesh].sort(),
  );
  expect(back.faces.length).toBeGreaterThan(0);
  const slices = new Set(back.polylines.filter((p) => p.layer === CNC_LAYERS.slices).map((p) => p.points[0][0].toFixed(3))).size;
  return { fileName, slices, faces: back.faces.length };
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await dismissStrips(page);
});

test.describe("Export STEP File and Export 3D .dxf File on the 3D page", () => {
  test("free: both buttons are greyed with the one premium line, and the page never asks for the builder", async ({ page }) => {
    const urls = watchRequests(page);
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
    // A moment more for anything late, then: no worker and no writer was ever asked for.
    await page.waitForTimeout(2_000);
    expect(urls.filter(isBuilderRequest)).toEqual([]);
  });

  test("premium: Preparing… then each tap saves its file — the solid, then the 3D .dxf — each with its done line", async ({ page }, info) => {
    await brandStandIn(page, "wide");
    const urls = watchRequests(page);
    const workerStarted = watchWorkers(page);
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await expect(stepButton(page)).toBeVisible({ timeout: FIRST_FRAME_MS });
    // Until the worker answers both buttons are dimmed and read Preparing… (they may already be live on a fast machine).
    const first = (await stepButton(page).textContent()) ?? "";
    expect([THREE_D_COPY.exportPreparing, THREE_D_COPY.exportStepButton]).toContain(first);
    const firstDxf = (await dxfButton(page).textContent()) ?? "";
    expect([THREE_D_COPY.exportPreparing, THREE_D_COPY.exportDxfButton]).toContain(firstDxf);
    await waitForBoard(page);
    const timing = await waitForStep(page, workerStarted);
    console.log(`[pro-files] ${info.project.name} Shortboard: STEP ready ${JSON.stringify(timing)}`);
    // One build makes both files, so the .dxf button is live with the STEP's.
    await expect(dxfButton(page)).toBeEnabled();
    await expect(dxfButton(page)).toHaveText(THREE_D_COPY.exportDxfButton);
    await expect(stepButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(dxfButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(0);
    // Each button's line is in the page, empty, before the tap.
    await expect(cadStatuses(page)).toHaveCount(2);
    await expect(stepStatus(page)).toHaveText("");
    await expect(dxfStatus(page)).toHaveText("");

    const { fileName, back } = await saveStep(page, "Shortboard");
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone(fileName, back.sectionCount!),
    );
    await expect(stepStatus(page).locator("span.text-surf-ink")).toHaveText(fileName);

    // The 3D .dxf: its own tap, its own file, its own line quoting the file's own counts; the STEP's line stays.
    const dxf = await saveDxf(page, "Shortboard");
    await expect(page.locator('[data-three-d-dxf-status="done"]')).toHaveText(
      THREE_D_COPY.exportDxfDone(dxf.fileName, dxf.slices, dxf.faces),
    );
    await expect(dxfStatus(page).locator("span.text-surf-ink")).toHaveText(dxf.fileName);
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone(fileName, back.sectionCount!),
    );
    // The .brd's own line is still the one status line in its block, and still empty.
    await expect(brdStatus(page)).toHaveCount(1);
    await expect(brdStatus(page)).toHaveText("");
    // Nothing under either CAD button says anything was left out: nothing was.
    const said = (await cadBlock(page).textContent()) ?? "";
    expect(said).not.toContain(THREE_D_COPY.exportSwallowNote);
    expect(said).not.toContain(THREE_D_COPY.exportChannelsNote);
    expect(said).not.toContain(THREE_D_COPY.exportQuadNote);
    // The page did ask for the worker (so the free case's watch would have seen it).
    expect(urls.some(isBuilderRequest), `requests: ${urls.filter((u) => /worker|export/.test(u)).join(" ")}`).toBe(true);
  });

  test(`premium: a name with ' and " saves as a safe file name`, async ({ page }) => {
    const name = `Fish 5'10"`;
    await brandStandIn(page, "wide");
    await keepBoard(page, "Fish", name);
    await page.goto("/design/3d");
    await waitForBoard(page);
    await expect(stepButton(page)).toBeEnabled({ timeout: BUILD_MS });
    const { fileName, back } = await saveStep(page, name);
    expect(fileName).toBe("Fish 5'10.step");
    expect(back.product).toMatch(/^[A-Za-z0-9 .\-_]{1,80}$/);
    const dxf = await saveDxf(page, name);
    expect(dxf.fileName).toBe("Fish 5'10-3d.dxf");
  });

  test("premium with a brand that failed to load: both buttons are still live", async ({ page }) => {
    await brandStandIn(page, "unreadable");
    await keepBoard(page, "Shortboard", "Shortboard");
    await page.goto("/design/3d");
    await waitForBoard(page);
    await expect(stepButton(page)).toBeEnabled({ timeout: BUILD_MS });
    await expect(dxfButton(page)).toBeEnabled();
    await expect(stepButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(dxfButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(page.locator("[data-three-d-cad-locked]")).toHaveCount(0);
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
    await expect(stepButton(page)).toBeEnabled({ timeout: BUILD_MS });
    await saveStep(page, board1.name);
    await saveDxf(page, board1.name);
  });

  test("premium, 12'0\" Longboard: the whole board is made in the background and saved", async ({ page }, info) => {
    test.setTimeout(300_000);
    await brandStandIn(page, "wide");
    const workerStarted = watchWorkers(page);
    await keepBoard(page, "Longboard", "Longboard 12ft", inchesToMm(144));
    await page.goto("/design/3d");
    await waitForBoard(page);
    const timing = await waitForStep(page, workerStarted);
    console.log(`[pro-files] ${info.project.name} Longboard 12'0": STEP ready ${JSON.stringify(timing)}`);
    const { back } = await saveStep(page, "Longboard 12ft");
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone("Longboard 12ft.step", back.sectionCount!),
    );
  });

  test("premium, Fish with eight channels on a Rolled Vee tail: the channelled board is made in the background and saved as one solid", async ({ page }, info) => {
    test.setTimeout(300_000);
    await brandStandIn(page, "wide");
    const workerStarted = watchWorkers(page);
    await keepBoard(page, "Fish", "Fish 8 channels", undefined, rolledVeeEightChannels("Fish"));
    await page.goto("/design/3d");
    await waitForBoard(page);
    const timing = await waitForStep(page, workerStarted);
    console.log(`[pro-files] ${info.project.name} Fish 8 channels: STEP ready ${JSON.stringify(timing)}`);
    const { back } = await saveStep(page, "Fish 8 channels");
    await expect(page.locator('[data-three-d-step-status="done"]')).toHaveText(
      THREE_D_COPY.exportStepDone("Fish 8 channels.step", back.sectionCount!),
    );
  });
});
