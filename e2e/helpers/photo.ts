import { expect, type Locator, type Page } from "@playwright/test";
import type { FilePayload } from "./brand-pictures";

/**
 * What the photo guide's browser tests share (Phase 23). Every picture is a made-up board drawn in the page at test time —
 * never a real photo, never a committed file. Later plans' specs use the options here and leave this file alone while
 * they run side by side.
 */

export interface PicturePoint {
  x: number;
  y: number;
}

export interface MadeUpBoardOptions {
  /** The picture's size in pixels; 1000 × 1000 unless said. */
  width?: number;
  height?: number;
  /** A turn of the whole picture (board, block and decoy together) about its middle, in degrees, clockwise on screen. */
  turnDegrees?: number;
  /** A second board beside the first, as on a maker's product shot. */
  decoy?: boolean;
  /** A swallow tail in place of the plain pin-like one. */
  tail?: "plain" | "swallow";
  /** PNG unless said. */
  type?: "png" | "jpeg";
}

export interface MadeUpBoardPhoto {
  file: FilePayload;
  width: number;
  height: number;
  /** The board's nose tip and the tail's end on the stringer, in picture pixels (after any turn). */
  nose: PicturePoint;
  tail: PicturePoint;
  /** The middle of the small pure-red block drawn to the right of the nose (in the board's own upright frame). */
  block: PicturePoint;
}

/**
 * A made-up board on a pale ground, drawn with a canvas in the page: a filled lens from a nose point to a tail point, a
 * small pure-red block to the right of the nose, and on request a turn of the whole picture, a decoy board beside it and a
 * swallow tail. Answers the file as the file chooser takes it, the picture's size and its tips in picture pixels.
 */
export async function madeUpBoardPhoto(page: Page, options: MadeUpBoardOptions = {}): Promise<MadeUpBoardPhoto> {
  const width = options.width ?? 1000;
  const height = options.height ?? 1000;
  const turn = options.turnDegrees ?? 0;
  const type = options.type ?? "png";
  const drawn = await page.evaluate(
    async ({ width, height, turn, decoy, swallow, type }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no 2d context");
      context.fillStyle = "#eef2f4";
      context.fillRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const theta = (turn * Math.PI) / 180;
      context.translate(cx, cy);
      context.rotate(theta);
      context.translate(-cx, -cy);

      // The board, upright in its own frame: nose at the top, tail at the bottom, on the picture's middle line.
      const length = Math.min(width, height) * 0.8;
      const nose = { x: cx, y: cy - length / 2 };
      const tail = { x: cx, y: cy + length / 2 };
      const half = length * 0.13;

      function board(x: number, fill: string) {
        if (!context) return;
        context.beginPath();
        context.moveTo(x, nose.y);
        context.bezierCurveTo(x + half * 1.3, nose.y + length * 0.25, x + half * 1.3, tail.y - length * 0.3, x + half * 0.35, tail.y);
        if (swallow) {
          context.lineTo(x, tail.y - length * 0.06);
          context.lineTo(x - half * 0.35, tail.y);
        } else {
          context.lineTo(x, tail.y);
          context.lineTo(x - half * 0.35, tail.y);
        }
        context.bezierCurveTo(x - half * 1.3, tail.y - length * 0.3, x - half * 1.3, nose.y + length * 0.25, x, nose.y);
        context.closePath();
        context.fillStyle = fill;
        context.fill();
        context.lineWidth = 3;
        context.strokeStyle = "#2f4f66";
        context.stroke();
        // The stringer.
        context.beginPath();
        context.moveTo(x, nose.y);
        context.lineTo(x, swallow ? tail.y - length * 0.06 : tail.y);
        context.lineWidth = 1;
        context.stroke();
      }

      if (decoy) board(cx - length * 0.36, "#c9d7cf");
      board(cx, "#8fb8d4");
      const block = { x: cx + length * 0.12, y: nose.y + length * 0.06 };
      const side = length * 0.04;
      context.fillStyle = "#ff0000";
      context.fillRect(block.x - side / 2, block.y - side / 2, side, side);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, type === "jpeg" ? "image/jpeg" : "image/png", 0.92),
      );
      if (!blob) throw new Error("no picture");
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let text = "";
      for (const byte of bytes) text += String.fromCharCode(byte);

      // The same turn the canvas made, carried onto the points it was given.
      const turned = (p: { x: number; y: number }) => ({
        x: cx + (p.x - cx) * Math.cos(theta) - (p.y - cy) * Math.sin(theta),
        y: cy + (p.x - cx) * Math.sin(theta) + (p.y - cy) * Math.cos(theta),
      });
      return { base64: btoa(text), nose: turned(nose), tail: turned(tail), block: turned(block) };
    },
    { width, height, turn, decoy: options.decoy ?? false, swallow: options.tail === "swallow", type },
  );
  const extension = type === "jpeg" ? "jpg" : "png";
  return {
    file: {
      name: `made-up-board.${extension}`,
      mimeType: type === "jpeg" ? "image/jpeg" : "image/png",
      buffer: Buffer.from(drawn.base64, "base64"),
    },
    width,
    height,
    nose: drawn.nose,
    tail: drawn.tail,
    block: drawn.block,
  };
}

/** Waits until React owns an element, so a tap right after a page load is never lost on server HTML. */
async function waitForReactOwned(page: Page, selector: string): Promise<void> {
  await expect
    .poll(() =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))),
    )
    .toBe(true);
}

/** Opens the Camera's Trace a Photo menu (a no-op when it is open already) and answers once it shows. */
export async function openPhotoMenu(page: Page): Promise<void> {
  const button = page.locator("[data-photo-guide-button]");
  await expect(button).toBeVisible();
  await waitForReactOwned(page, "[data-photo-guide-button]");
  const menu = page.locator("[data-photo-menu]");
  // A menu still closing takes no presses: wait it out before opening it again.
  await expect(page.locator("[data-photo-menu][data-closed]")).toHaveCount(0);
  await expect(async () => {
    if (!(await menu.isVisible())) await button.click();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

/** Chooses a file through the Camera's menu, as a shaper does: Upload Photo… (or Replace Photo…), then the file window. */
export async function choosePhoto(page: Page, file: FilePayload): Promise<void> {
  await openPhotoMenu(page);
  const row = page.locator('[data-photo-row="upload"]');
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), row.click()]);
  await chooser.setFiles(file);
}

/** Waits for the Pick the Tips view to finish opening, so the picture's screen matrix no longer moves. */
export async function pickViewSettled(page: Page): Promise<void> {
  await expect(page.locator("[data-pick-tips]")).toBeVisible();
  await expect(page.locator("[data-pick-image]")).toBeVisible();
  await expect
    .poll(() =>
      page.locator("[data-pick-tips]").evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length),
    )
    .toBe(0);
}

/** The screen point (CSS pixels) of a picture pixel in the pick view, through the picture's own screen matrix. */
async function pickScreenPoint(page: Page, point: PicturePoint): Promise<PicturePoint> {
  return page.locator("[data-pick-image]").evaluate((el, p) => {
    const matrix = (el as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    const s = new DOMPoint(p.x, p.y).matrixTransform(matrix);
    return { x: s.x, y: s.y };
  }, point);
}

/** Presses the pick view's stage at a picture pixel. */
export async function pickPoint(page: Page, point: PicturePoint): Promise<void> {
  const screen = await pickScreenPoint(page, point);
  await page.mouse.click(screen.x, screen.y);
}

/** Chooses a made-up board, picks its nose then its tail, presses Done and waits for the picture under the outline. */
export async function tracePhoto(page: Page, photo: MadeUpBoardPhoto): Promise<void> {
  await choosePhoto(page, photo.file);
  await pickViewSettled(page);
  await pickPoint(page, photo.nose);
  await expect(page.locator('[data-pick-marker="nose"]')).toHaveCount(1);
  await pickPoint(page, photo.tail);
  await expect(page.locator('[data-pick-marker="tail"]')).toHaveCount(1);
  await page.locator("[data-pick-tips]").getByRole("button", { name: "Done" }).click();
  await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
  await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
}

export interface PhotoRegistration {
  /** Screen dots between the picked nose (through the picture's matrix) and the drawing's nose tip. */
  nose: number;
  /** Screen dots between the picked tail and the tail's end at the stringer. */
  tail: number;
}

/**
 * How far the picture's picked tips lie from the drawing's tips, in screen dots. The drawing's tips are read from the
 * silhouette's own box in its own units (the top centre is the nose tip, the bottom centre the tail's end at the
 * stringer), carried through the silhouette's screen matrix; the picks from the layer's attributes, through the
 * picture's own screen matrix. A stroked element's client rectangle is never measured.
 */
export async function photoRegistration(page: Page, options: { scope?: Locator } = {}): Promise<PhotoRegistration> {
  // `scope`: the one drawing to measure in (the WINGS whole-board view), measured against its own outline as the VIEWER is.
  const within = options.scope ?? page;
  return within.locator("[data-photo-layer]").evaluate((layer) => {
    const svg = (layer as SVGGElement).ownerSVGElement;
    const silhouette = svg?.querySelector<SVGGraphicsElement>('[data-board-silhouette="outline"]');
    const image = layer.querySelector<SVGGraphicsElement>("[data-photo-image]");
    if (!silhouette || !image) throw new Error("no silhouette or picture");
    const box = silhouette.getBBox();
    const boardMatrix = silhouette.getScreenCTM();
    const imageMatrix = image.getScreenCTM();
    if (!boardMatrix || !imageMatrix) throw new Error("no screen matrix");
    const read = (name: string) => {
      const [x, y] = (layer.getAttribute(name) ?? "").split(",").map(Number);
      return new DOMPoint(x, y).matrixTransform(imageMatrix);
    };
    const noseTip = new DOMPoint(box.x + box.width / 2, box.y).matrixTransform(boardMatrix);
    const tailTip = new DOMPoint(box.x + box.width / 2, box.y + box.height).matrixTransform(boardMatrix);
    const pickedNose = read("data-photo-nose");
    const pickedTail = read("data-photo-tail");
    return {
      nose: Math.hypot(pickedNose.x - noseTip.x, pickedNose.y - noseTip.y),
      tail: Math.hypot(pickedTail.x - tailTip.x, pickedTail.y - tailTip.y),
    };
  });
}

/**
 * How far the picture's picked tips lie from the WINGS close-up's own tips, in screen dots (Phase 23, D-15, D-11).
 *
 * The close-up shows only the tail end of the board, so its nose is never drawn and its ink line starts at the tail's
 * pod; neither the fill's box nor the ink line's own tail edge is station zero. What is always true is that the ink
 * line `[data-board-silhouette='wings']` runs up each side to the window's cut at `hi`, so the nose-side (top) edge of
 * its own box, in the drawing's units, is `closeUpFrame`'s `toY(hi)`. With the svg's `data-window-hi-in` (hi) and
 * `data-units-per-inch`, and the `[data-wing-stringer]` line's `x1` (the frame's `cx`), the frame's `toY(0)` (the
 * tail's end) is that edge plus `hi` inches and its `toY(length)` (the nose tip) is that edge less `length - hi` inches,
 * both on the stringer (the tail is at the bottom). Both are carried to the screen through the ink line's own screen
 * matrix, the picks through the picture's. `lengthIn` is the open board's length, read from lib code by the caller.
 * Reads four hooks the close-up already carries and adds none.
 */
export async function closeUpRegistration(page: Page, lengthIn: number): Promise<PhotoRegistration> {
  return page.locator("svg[data-wing-close-up]").evaluate((svg, length) => {
    const ink = svg.querySelector<SVGGraphicsElement>('[data-board-silhouette="wings"]');
    const stringer = svg.querySelector<SVGLineElement>("[data-wing-stringer]");
    const layer = svg.querySelector<SVGGElement>("[data-photo-layer]");
    const image = layer?.querySelector<SVGGraphicsElement>("[data-photo-image]");
    if (!ink || !stringer || !layer || !image) throw new Error("no ink line, stringer or picture in the close-up");
    const hi = Number(svg.getAttribute("data-window-hi-in"));
    const unitsPerInch = Number(svg.getAttribute("data-units-per-inch"));
    const cx = Number(stringer.getAttribute("x1"));
    if (!Number.isFinite(hi) || !Number.isFinite(unitsPerInch) || !Number.isFinite(cx)) throw new Error("unreadable close-up hooks");
    const hiY = ink.getBBox().y;
    const inkMatrix = ink.getScreenCTM();
    const imageMatrix = image.getScreenCTM();
    if (!inkMatrix || !imageMatrix) throw new Error("no screen matrix");
    const tailTip = new DOMPoint(cx, hiY + hi * unitsPerInch).matrixTransform(inkMatrix);
    const noseTip = new DOMPoint(cx, hiY - (length - hi) * unitsPerInch).matrixTransform(inkMatrix);
    const read = (name: string) => {
      const [x, y] = (layer.getAttribute(name) ?? "").split(",").map(Number);
      return new DOMPoint(x, y).matrixTransform(imageMatrix);
    };
    const pickedNose = read("data-photo-nose");
    const pickedTail = read("data-photo-tail");
    return {
      nose: Math.hypot(pickedNose.x - noseTip.x, pickedNose.y - noseTip.y),
      tail: Math.hypot(pickedTail.x - tailTip.x, pickedTail.y - tailTip.y),
    };
  }, lengthIn);
}

/** Where an element holding the picture's address sits. */
export interface PhotoUrlHolder {
  /** The element's tag and the attribute that holds the address. */
  tag: string;
  attribute: string;
  /**
   * `drawing`: TEMPLATE's own picture layer (`[data-photo-image]` in a drawing that carries the board's outline or the
   * WINGS close-up's line); `pick`: inside the Pick the Tips view; `dialog`: inside any other open dialog (the Print
   * Template window); `other`: anywhere else on the page.
   */
  where: "drawing" | "pick" | "dialog" | "other";
}

/**
 * Every element on the page whose attributes hold one of the picture's addresses (Phase 23, D-15) — any attribute, not
 * only `href` and `src`, so an inline style or a data attribute is caught too — with where each sits. `urls` are the
 * addresses to look for (the picture's object URL, and any earlier one).
 */
export async function photoUrlHolders(page: Page, urls: string[]): Promise<PhotoUrlHolder[]> {
  return page.evaluate((wanted) => {
    const found: { tag: string; attribute: string; where: "drawing" | "pick" | "dialog" | "other" }[] = [];
    for (const el of document.querySelectorAll("*")) {
      for (const attr of el.attributes) {
        if (!wanted.some((url) => url && attr.value.includes(url))) continue;
        const svg = el.closest("svg");
        const inDrawing =
          el.matches("[data-photo-image]") &&
          !!svg &&
          !!svg.querySelector('[data-board-silhouette="outline"], [data-board-silhouette="wings"]');
        const where = el.closest("[data-pick-tips]")
          ? "pick"
          : inDrawing && !el.closest('[role="dialog"]')
            ? "drawing"
            : el.closest('[role="dialog"]')
              ? "dialog"
              : "other";
        found.push({ tag: el.tagName.toLowerCase(), attribute: attr.name, where });
      }
    }
    return found;
  }, urls);
}

/** One recorded request: its method, address and body. */
export interface RecordedRequest {
  method: string;
  url: string;
  body: Buffer | null;
}

/**
 * Starts recording every http(s) request the page sends — method, address and body — and answers a reader of all of them
 * so far (Phase 23, D-18). Start it before the picture is chosen.
 */
export function recordUploads(page: Page): () => RecordedRequest[] {
  const requests: RecordedRequest[] = [];
  // The whole browser context, so a tab the page opens (an iPhone's print tab) is recorded too.
  page.context().on("request", (request) => {
    const url = request.url();
    if (!url.startsWith("http")) return;
    requests.push({ method: request.method(), url, body: request.postDataBuffer() });
  });
  return () => requests.slice();
}

/** One body the page handed to the network that Playwright's own request records cannot see: a file, a form or raw bytes. */
export interface RecordedFileBody {
  /** Which door it went out of: fetch, xhr or beacon. */
  via: "fetch" | "xhr" | "beacon";
  /** What it was: a Blob or File, a FormData holding one, an ArrayBuffer, a typed array or a stream. */
  kind: string;
  /** Its size in bytes (-1 when a stream cannot be measured without reading it). */
  size: number;
}

/**
 * Starts recording every body that is a file, a form, raw bytes or a stream, handed to `fetch`, `XMLHttpRequest.send` or
 * `navigator.sendBeacon` in any page of the browser context (Phase 23, D-18, WR-01). Playwright's `postDataBuffer()`
 * reports none of a Blob body, a form holding a file or a beacon's Blob, so `recordUploads` alone could never see a photo
 * sent as a file. Plain text bodies (JSON, a query string) are not recorded: they are in `recordUploads`' own bytes. Start
 * it BEFORE the first `page.goto`, because the wrappers are installed as an init script.
 */
export function recordFileBodies(page: Page): () => RecordedFileBody[] {
  const bodies: RecordedFileBody[] = [];
  const context = page.context();
  void context.exposeFunction("__recordFileBody", (via: RecordedFileBody["via"], kind: string, size: number) => {
    bodies.push({ via, kind, size });
  });
  void context.addInitScript(() => {
    type Door = "fetch" | "xhr" | "beacon";
    const report = (via: Door, kind: string, size: number) => {
      void (window as unknown as { __recordFileBody?: (...a: unknown[]) => Promise<void> }).__recordFileBody?.(via, kind, size);
    };
    const look = (via: Door, body: unknown) => {
      if (body == null || typeof body === "string" || body instanceof URLSearchParams) return;
      if (body instanceof Blob) return report(via, body instanceof File ? "File" : "Blob", body.size);
      if (body instanceof FormData) {
        let size = 0;
        let held = false;
        for (const [, value] of body.entries()) {
          if (typeof value !== "string") {
            held = true;
            size += value.size;
          }
        }
        return report(via, held ? "FormData with a file" : "FormData", size);
      }
      if (body instanceof ArrayBuffer) return report(via, "ArrayBuffer", body.byteLength);
      if (ArrayBuffer.isView(body)) return report(via, body.constructor.name, body.byteLength);
      if (typeof ReadableStream !== "undefined" && body instanceof ReadableStream) return report(via, "ReadableStream", -1);
      report(via, Object.prototype.toString.call(body), -1);
    };
    const realFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        look("fetch", init?.body);
        if (input instanceof Request && input.body && !init?.body) report("fetch", "Request with a body", -1);
      } catch {
        // A recorder must never change what the page does.
      }
      return realFetch(input, init);
    };
    const realSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
      try {
        if (body && !(typeof Document !== "undefined" && body instanceof Document)) look("xhr", body);
      } catch {
        // A recorder must never change what the page does.
      }
      return realSend.call(this, body);
    };
    const realBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
      try {
        look("beacon", data);
      } catch {
        // A recorder must never change what the page does.
      }
      return realBeacon(url, data);
    };
  });
  return () => bodies.slice();
}
