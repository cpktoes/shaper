import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../../components/3d/three-d-copy";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { becomeNewVisitor } from "../helpers/pro-files";

/**
 * Production-build proof (Phase 26, SRV-01, success criterion 2; T-26-40) that runs against a real `next build`: the
 * free app no longer carries the code that builds a Pro file.
 *
 * `lib/export/pro-files-source.test.ts` proves it on the source, by walking the browser's whole import graph. This spec
 * proves it on what was actually built, which is what a shaper's browser downloads: every built file is read from the
 * disk and searched for one piece of each builder's own text.
 *
 * Each marker is held to two things, and the first is what makes the second mean anything:
 *
 * 1. It IS found somewhere in the server's built files (`.next/server`). So the search is able to see that marker in
 *    built, minified code, and the server really carries the builder.
 * 2. It is found NOWHERE in the browser's built files (`.next/static`, everything a browser can download).
 *
 * A marker that is not found on the server side fails the test. That never means "weaken the check": it means the
 * builder's text changed (or a bundler rewrote it), and the marker must be replaced with another piece of text the built
 * builder keeps and no browser module holds.
 *
 * Beside the files on disk, one check in a real browser: on the free 3D page (its Board file preview opened) and in the
 * free Print Template window, every script the page loads is fetched and searched for the same markers.
 */

/**
 * One piece of text per builder that its built code must keep and that no module the browser loads also holds (checked
 * across `app/`, `components/` and `lib/` when these were chosen, Phase 26 plan 26-07). `lib/pro-files/protocol.ts`, the
 * Board file preview's words and `lib/geometry/template.ts` are browser modules, so nothing they contain can be a marker.
 */
const BUILDER_MARKERS = [
  {
    builder: "the STEP writer (lib/export/step.ts)",
    // The STEP entity that makes the board one solid: the format requires the word, written out in the file's text.
    marker: "MANIFOLD_SOLID_BREP",
  },
  {
    builder: "the 3D .dxf writer (lib/export/dxf.ts)",
    // The DXF header variable that says the drawing is in millimetres.
    marker: "$INSUNITS",
  },
  {
    builder: "the board-file writer (lib/export/brd.ts)",
    // One of the machine fields AkuShaper's format carries, in that program's own spelling. The reader never names it.
    marker: "noseAngelWings",
  },
  {
    builder: "the long sheet's builder (components/template/build-long-sheet-pdf.ts)",
    // The builder writes no words of its own: its captions live in `lib/geometry/template.ts`, which the free prints load
    // too. So its marker is a name instead of a caption: the slot it places the two shop lines in. A property's name is
    // kept by the minifier, and no other file in the app uses this one.
    marker: "shopSlot",
  },
] as const;

/** The 3D page's own marker on its Export STEP File button: found in the browser's files, it proves a search of them reads real code. */
const BROWSER_CONTROL = "data-three-d-step";

/** Every file under a folder, however deep, whose name ends one of these ways. */
function filesUnder(dir: string, endings: readonly string[]): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...filesUnder(full, endings));
    else if (entry.isFile() && endings.some((ending) => entry.name.endsWith(ending))) found.push(full);
  }
  return found;
}

async function dismissStrips(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
}

/**
 * The address of every one of the app's own built scripts this page asks for from now on (a worker's script included).
 * The app's own are the ones under `/_next/static/`; the sign-in service's script comes from its own site and holds none
 * of this app's code.
 */
function scriptsOf(page: Page): Set<string> {
  const scripts = new Set<string>();
  page.on("request", (request) => {
    const address = new URL(request.url());
    if (address.pathname.includes("/_next/static/") && /\.m?js$/.test(address.pathname)) scripts.add(address.href);
  });
  return scripts;
}

test.describe("the built app carries no code that builds a Pro file (production build)", () => {
  test("each builder's own text is in the server's built files and in none of the browser's", async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files are the same for every device; read them once");
    test.setTimeout(120_000);
    const root = path.dirname(testInfo.config.configFile ?? path.join(process.cwd(), "playwright.prod.config.ts"));
    // What the server runs, and everything a browser can download (scripts, and their source maps if any were built).
    const serverFiles = filesUnder(path.join(root, ".next", "server"), [".js", ".mjs", ".cjs"]);
    const browserFiles = filesUnder(path.join(root, ".next", "static"), [".js", ".mjs", ".map"]);
    // The search read a real build: many files on both sides, and the 3D page's own marker among the browser's.
    expect(serverFiles.length).toBeGreaterThan(10);
    expect(browserFiles.length).toBeGreaterThan(10);

    const serverText = serverFiles.map((file) => ({ file, text: readFileSync(file, "utf8") }));
    const browserText = browserFiles.map((file) => ({ file, text: readFileSync(file, "utf8") }));
    expect(browserText.filter(({ text }) => text.includes(BROWSER_CONTROL)).length).toBeGreaterThan(0);

    for (const { builder, marker } of BUILDER_MARKERS) {
      const onServer = serverText.filter(({ text }) => text.includes(marker)).map(({ file }) => path.relative(root, file));
      const inBrowser = browserText.filter(({ text }) => text.includes(marker)).map(({ file }) => path.relative(root, file));
      console.log(`pro-files chunks: ${JSON.stringify(marker)} (${builder}) — server files ${onServer.length} (${onServer[0] ?? "none"}), browser files ${inBrowser.length}`);
      expect(
        onServer.length,
        `${JSON.stringify(marker)} was not found in any built server file, so this search cannot see ${builder}. ` +
          "Replace the marker with another piece of text the built builder keeps and no browser module holds; never remove or weaken this check.",
      ).toBeGreaterThan(0);
      expect(inBrowser, `${builder} is in a file the browser downloads (found by ${JSON.stringify(marker)})`).toEqual([]);
    }
    console.log(`pro-files chunks: ${serverFiles.length} server files and ${browserFiles.length} browser files read`);
  });

  test("on the free 3D page and in the free Print Template window, no script the page loads carries a builder", async ({ page }) => {
    test.setTimeout(240_000);
    await dismissStrips(page);
    // A visitor of this test's own: the Board file preview asks the server for one .brd, which counts against a visitor.
    await becomeNewVisitor(page);
    const scripts = scriptsOf(page);

    // The free 3D page, drawn, and its Board file preview opened: the page reads and draws a .brd, and writes none.
    await page.goto("/design/3d");
    await expect(page.locator("[data-board-3d]")).toHaveAttribute("data-board-state", "ready", { timeout: 60_000 });
    const exportBrd = page.getByRole("button", { name: THREE_D_COPY.exportButton, exact: true });
    await expect(exportBrd).toBeEnabled({ timeout: 30_000 });
    await exportBrd.click();
    const preview = page.locator("[data-brd-preview]");
    await expect(preview).toBeVisible({ timeout: 120_000 });
    await expect(preview.getByText(THREE_D_COPY.previewTitle, { exact: true })).toBeVisible();

    // The free Print Template window, opened on TEMPLATE.
    await page.goto("/design/outline");
    const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
    await expect(trigger).toBeVisible({ timeout: 60_000 });
    const dialog = page.getByRole("dialog", { name: "Print Template" });
    // A tap that lands before React owns the button does nothing, so tap until the window opens.
    await expect(async () => {
      if (!(await dialog.isVisible())) await trigger.click();
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(dialog.locator('[data-export-card="long-sheet"]')).toBeVisible();

    // Every script either page asked for, fetched again and searched.
    expect(scripts.size).toBeGreaterThan(5);
    const carrying: string[] = [];
    let withControl = 0;
    let read = 0;
    for (const address of scripts) {
      const response = await page.request.get(address, { failOnStatusCode: false, timeout: 60_000 });
      if (!response.ok()) continue;
      const text = await response.text();
      read += 1;
      if (text.includes(BROWSER_CONTROL)) withControl += 1;
      for (const { builder, marker } of BUILDER_MARKERS) {
        if (text.includes(marker)) carrying.push(`${new URL(address).pathname} carries ${builder}`);
      }
    }
    console.log(`pro-files chunks: ${read} of ${scripts.size} loaded scripts read, the 3D page's own marker in ${withControl}`);
    // The search read the pages' real scripts, every one, and the 3D page's own marker among them.
    expect(read).toBe(scripts.size);
    expect(withControl).toBeGreaterThan(0);
    expect(carrying).toEqual([]);
  });
});
