import { expect, test, type Locator, type Page } from "@playwright/test";
import { turnAngle, type Quat } from "../lib/geometry/view-3d";
import { dragWireTurn, WIRE_OPENING, wireTurnText } from "../lib/geometry/wire-view";
import { formatRatingFigures } from "../lib/shop/rating";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { SHOP_WIRE_EDGE } from "../lib/shop/wire-look";
import { SHOP_STAND_IN_BROKEN_ID, SHOP_STAND_IN_FLAKY_ID, standInRowsFor } from "../lib/shop/shop-stand-in";
import { hideDevBadge } from "./helpers/dev-badge";
import { forgetOpenBoardOnEveryLoad } from "./helpers/open-board";
import { openShopCard, quietShopPage, rateInPreview, ratingLine, shopCard, shopCards, shopStandIn } from "./helpers/shop";

/**
 * The Community Board Shop's preview (Phase 21, 21-01; sketch 024, round sixteen): the header's words, the drawn stars, the
 * one sentence and the three drawings in order once the full board lands — the 3D the shaper spins, the bottom with the fins'
 * footprints and the rocker with no fins — stacked and lying on a phone, and on a computer one row with the 3D in a faint
 * window on the left and the two standing nose up on the right (round eighteen), fitted to the screen; the failed load, and
 * Sign in to rate. Every board is the dev-only Shop stand-in's.
 */

const SHORTBOARD = `Shortboard 6'0"`;
const LONGBOARD = `Longboard 12'0"`;

test.describe("the Community Board Shop's preview", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the iPhone and the computer carry the preview's proof");
    test.setTimeout(90_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  for (const name of [SHORTBOARD, LONGBOARD]) {
    test(`v1. ${name}: the header, Rate This Board, the sentence and three drawings in order, fitted to the screen`, async ({ page }, testInfo) => {
      await page.goto("/");
      await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
      const preview = await openShopCard(page, name);
      await expect(preview.locator("[data-shop-preview-name]")).toHaveText(name);
      // The order form's seven dimensions, each caption over its value with its own unit (round nineteen): one row on a
      // computer, two on an iPhone.
      const dims = preview.locator("[data-shop-preview-dim]");
      await expect(dims).toHaveCount(7);
      await expect(dims.first()).toContainText(/Length/i);
      await expect(dims.last()).toContainText(/ L$/);
      const dimRows = new Set((await dims.evaluateAll((cells) => cells.map((c) => Math.round(c.getBoundingClientRect().top)))));
      expect(dimRows.size).toBe(testInfo.project.name === "desktop" ? 1 : 2);
      await expect(preview).toContainText(SHOP_COPY.preview.sentence);

      // Rate This Board stands over the stars; the stars are drawn but not pressable yet; a signed-out reader is offered
      // Sign in to rate. The board's present rating reads as five stars with the figure and the count.
      await expect(preview.locator("[data-shop-rate-label]")).toHaveText(SHOP_COPY.rating.callToAction);
      await expect(preview.locator("[data-shop-rating-line] [data-shop-five-stars] svg")).toHaveCount(5);
      const stars = preview.locator('[data-shop-stars] [role="radio"]');
      await expect(stars).toHaveCount(5);
      for (const star of await stars.all()) await expect(star).toHaveAttribute("aria-disabled", "true");
      await expect(preview.locator("[data-shop-sign-in-to-rate]")).toHaveText(SHOP_COPY.rating.signIn);

      // The full board lands: Open as a Copy wakes, and the three captions stand in order over their drawings — the 3D, the
      // bottom, and the rocker under it (sketch 024, round sixteen).
      await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
      const wire = preview.locator('[data-shop-drawing="wire"]');
      await expect(wire.locator("[data-shop-wire-solid]")).toHaveAttribute("d", /^M-?\d/, { timeout: 30_000 });
      // The heavy dark outline is gone (the founder's ruling of 2026-12-15, quick 261215-s5l): no line round the board, or a
      // faint hairline in the muted ink, whichever SHOP_WIRE_EDGE ships with.
      if (SHOP_WIRE_EDGE === "none") {
        await expect(wire.locator("[data-shop-wire-outline]")).toHaveCount(0);
      } else {
        await expect(wire.locator('[data-shop-wire-outline="hairline"]')).toHaveCount(1);
        await expect(wire.locator('[data-shop-wire-outline="hairline"]')).toHaveAttribute("stroke-width", "0.5");
      }
      await expect(wire.locator('path[stroke-width="1.2"]')).toHaveCount(0);
      const captions = await preview.locator("[data-shop-caption]").allTextContents();
      expect(captions).toEqual([SHOP_COPY.preview.wire, SHOP_COPY.preview.bottom("All flat"), SHOP_COPY.preview.rocker]);
      const boxes = [];
      for (const which of ["wire", "bottom", "rocker"]) {
        const drawing = preview.locator(`[data-shop-drawing="${which}"]`);
        await expect(drawing.locator("path").first()).toHaveAttribute("d", /\S/);
        const box = (await drawing.boundingBox())!;
        expect(box.height).toBeGreaterThan(20);
        boxes.push(box);
      }
      const [wireBox, bottomBox, rockerBox] = boxes;
      if (testInfo.project.name === "desktop") {
        // A computer: one row — the 3D's window on the left, then the bottom and the rocker standing nose up at one height.
        expect(wireBox.x + wireBox.width).toBeLessThan(bottomBox.x);
        expect(bottomBox.x + bottomBox.width).toBeLessThan(rockerBox.x);
        for (const standing of [bottomBox, rockerBox]) expect(standing.height).toBeGreaterThan(2 * standing.width);
        expect(Math.abs(bottomBox.height - rockerBox.height)).toBeLessThanOrEqual(1);
        await expect(preview.locator('[data-shop-drawing="bottom"] > g[transform="rotate(90)"]')).toHaveCount(1);
        await expect(preview.locator('[data-shop-drawing="rocker"] > g[transform="rotate(90)"]')).toHaveCount(1);
        const window = preview.locator('[data-shop-drawing-box="wire"]');
        expect(await window.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
        expect(await window.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("10px");
      } else {
        // A phone: stacked and lying, the 3D first.
        expect(wireBox.y).toBeLessThan(bottomBox.y);
        expect(bottomBox.y).toBeLessThan(rockerBox.y);
        for (const lying of [bottomBox, rockerBox]) expect(lying.width).toBeGreaterThan(lying.height);
        await expect(preview.locator('[data-shop-drawing] > g[transform="rotate(90)"]')).toHaveCount(0);
      }
      // The fins stand on the 3D and on the bottom; the rocker has none (the founder, round sixteen).
      expect(await wire.locator("[data-shop-wire-fins] path").count()).toBeGreaterThan(0);
      expect(await preview.locator("[data-bottom-fins] line").count()).toBeGreaterThan(0);
      await expect(preview.locator('[data-shop-drawing="rocker"] [data-shop-rocker-fins]')).toHaveCount(0);

      // A drag across the 3D spins it.
      const opening = await wire.getAttribute("data-shop-wire-view");
      const box = (await wire.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 6 });
      await page.mouse.up();
      await expect.poll(() => wire.getAttribute("data-shop-wire-view")).not.toBe(opening);

      // The preview fits the screen (a 1280 × 800 computer without scrolling; a 390 × 664 iPhone with Safari's bar by at most
      // a few dots, the 3D's least height).
      const body = preview.locator("[data-shop-preview-body]");
      // 32 on the iPhone, not 24: a Pro maker's logo makes the credit row 32 dots, not the words' 16 (measured 25 on a 390 × 664 iPhone, 2026-12-12; the founder's ruling, 21-10).
      const most = testInfo.project.name === "iphone" ? 32 : 1;
      await expect.poll(async () => body.evaluate((el) => el.scrollHeight - el.clientHeight), { timeout: 10_000 }).toBeLessThanOrEqual(most);
    });
  }

  test("v2. a cut bottom names its cuts and channels; a copy's preview says what it started from and who shaped it", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    let preview = await openShopCard(page, "Channel Bottom Thruster");
    await expect(preview.locator('[data-shop-caption="bottom"]')).toHaveText(SHOP_COPY.preview.bottom("2 cuts · 6 channels"), { timeout: 30_000 });
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();

    preview = await openShopCard(page, "Keel Twin");
    await expect(preview.locator("[data-shop-preview-started-from]")).toHaveText(SHOP_COPY.preview.startedFrom("Fish"));
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();

    preview = await openShopCard(page, SHORTBOARD);
    await expect(preview.locator("[data-shop-preview-shaped-by]")).toHaveText(SHOP_COPY.preview.shapedBy("Salt Line"));
  });

  test("v3. a board that will not load draws nothing, says so, and keeps Open as a Copy asleep", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, `Twin Fish 5'8"`);
    await expect(preview.locator("[data-shop-preview-status]")).toHaveText(SHOP_COPY.preview.loadFailed, { timeout: 30_000 });
    await expect(preview.locator('[data-shop-drawing="rocker"]')).toHaveCount(0);
    await expect(preview.locator('[data-shop-drawing="bottom"]')).toHaveCount(0);
    await expect(preview.locator('[data-shop-drawing="wire"]')).toHaveCount(0);
    await expect(preview.locator("[data-shop-preview-open-copy]")).toBeDisabled();
  });

  test("v4. Sign in to rate opens the sign-in popup over the preview, in its own words", async ({ page }) => {
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, "Fish");
    await preview.locator("[data-shop-sign-in-to-rate]").click();
    await expect(page.getByRole("dialog", { name: SHOP_COPY.rating.signInTitle })).toBeVisible();
  });

  test("v5. signed in, the reader's own board says so and offers no sign-in", async ({ page }) => {
    await shopStandIn(page, "free");
    await page.goto("/");
    await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
    const preview = await openShopCard(page, "My Daily Driver");
    await expect(preview.locator("[data-shop-rating-line]")).toContainText(SHOP_COPY.rating.own);
    await expect(preview.locator("[data-shop-sign-in-to-rate]")).toHaveCount(0);
  });

  // The preview stays a picture and a few words (D-14, 21-08): no table, no definition list, and every piece of text outside
  // the drawings is one of the contract's own — the name, the seven dimension captions over their values, `Shaped by`,
  // `Started from`, the one sentence, the three drawing captions, the rating, the footer's buttons. Anything else (a facts
  // line, a data row, a stray label) fails by its text. A computer's proof: the words do not change with the screen.
  /** The order form's seven dimension captions, as `dimensionsRow` writes them. */
  const DIMENSION_CAPTIONS = ["Length", "Nose", "Widepoint", "Offset", "Tail", "Thickness", "Volume"];
  for (const viewer of ["signed-out", "founder"] as const) {
    test(`v6. the preview holds no table and no facts line — only the contract's words (${viewer})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "the words are the same on every screen; the computer proves them");
      if (viewer === "founder") await shopStandIn(page, "founder");
      await page.goto("/");
      await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
      const preview = await openShopCard(page, SHORTBOARD);
      // The whole board has landed: the footer's last button is awake and the bottom's caption has its words.
      await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
      await expect(preview.locator('[data-shop-caption="bottom"]')).toHaveText(/^BOTTOM · /);

      await expect(preview.locator("table")).toHaveCount(0);
      await expect(preview.locator("dl")).toHaveCount(0);

      // Every text node outside an SVG, trimmed, in page order; the seven dimension cells read as caption + value pairs.
      const { lines, dims } = await preview.evaluate((root) => {
        const lines: string[] = [];
        const dims: { label: string; value: string }[] = [];
        const clean = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();
        for (const cell of root.querySelectorAll("[data-shop-preview-dim]")) {
          const [label, value] = Array.from(cell.children);
          dims.push({ label: clean(label?.textContent ?? null), value: clean(value?.textContent ?? null) });
        }
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const text = clean(node.textContent);
          const parent = node.parentElement;
          if (text === "" || !parent || parent.closest("svg") || parent.closest("[data-shop-preview-dim]")) continue;
          lines.push(text);
        }
        return { lines, dims };
      });

      expect(dims.map((cell) => cell.label)).toEqual(DIMENSION_CAPTIONS);
      for (const cell of dims) expect(cell.value, `the ${cell.label} value`).toMatch(/^-?\d/);

      const allowed: (string | RegExp)[] = [
        SHOP_COPY.heading, // the dialog's title
        "—", // the screen-reader-only lead-in's dash, after the name (two text nodes)
        SHORTBOARD,
        SHOP_COPY.preview.shapedBy("Salt Line"),
        SHOP_COPY.rating.callToAction,
        "★", // the five pressable stars
        /^\d\.\d \([\d,]+\)$/, // the figures: 4.8 (40)
        SHOP_COPY.notRatedWords,
        SHOP_COPY.rating.signIn,
        SHOP_COPY.rating.rate,
        SHOP_COPY.preview.sentence,
        SHOP_COPY.preview.wire,
        SHOP_COPY.preview.mesh, // the 3D drawing's MESH switch (quick 261215-s5l)
        /^BOTTOM · .+/,
        SHOP_COPY.preview.rocker,
        SHOP_COPY.preview.close,
        SHOP_COPY.preview.openCopy,
        ...(viewer === "founder" ? [SHOP_COPY.preview.report, SHOP_COPY.preview.hide] : []),
      ];
      const strays = lines.filter((line) => !allowed.some((ok) => (typeof ok === "string" ? ok === line : ok.test(line))));
      expect(strays, `text in the preview that is not one of the contract's words: ${JSON.stringify(strays)}`).toEqual([]);
      // A bound on the amount of text, so a new facts line cannot hide among the allowed words: the title, the sr-only lead-in
      // (the name and its dash), the name, the credit, the pill's label and five stars, the figures, a suffix, the sentence,
      // three captions, the MESH switch and four buttons (the founder's) — twenty-two at most, and a signed-out reader's is two
      // fewer.
      expect(lines.length).toBeLessThanOrEqual(viewer === "founder" ? 22 : 20);
    });
  }
});

/**
 * The preview's three actions (21-03): a signed-in shaper presses a star — it checks at once, one rating per board,
 * changeable, never on their own board — reports a board in two taps, and the founder alone hides one. Every write lands in
 * the dev-only stand-in's memory for this test's own session (`shopStandIn` starts a fresh one), never a database, and
 * never an email. The figures after a rating are worked out here from the fixture's own, never typed.
 */
/** Each write is a Server Action and a fresh read of the page behind it, which a busy dev server can take seconds over. */
const settled = expect.configure({ timeout: 60_000 });

test.describe("the preview's rating, Report Board and Hide from the Shop", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await hideDevBadge(page);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  const FLAKY = standInRowsFor("pro").find((row) => row.id === SHOP_STAND_IN_FLAKY_ID)!.name;

  /** A stand-in board's figures after one more rating of `stars`: the plain mean over the fixture's own count plus one. */
  function figuresAfter(name: string, stars: number): string {
    const row = standInRowsFor("pro").find((r) => r.name === name)!;
    const count = row.ratingCount + 1;
    const mean = ((row.ratingAverage ?? 0) * row.ratingCount + stars) / count;
    return formatRatingFigures(mean, count)!;
  }

  async function openShelf(page: Page, count = 20): Promise<void> {
    await page.goto("/");
    await settled(shopCards(page)).toHaveCount(count, { timeout: 90_000 });
  }

  function previewStatus(preview: Locator): Locator {
    return preview.locator("[data-shop-preview-status]");
  }

  function suffix(page: Page): Locator {
    return ratingLine(page).locator("[data-shop-rating-suffix]");
  }

  test("a1. a press checks the star at once, the line reads Your rating, and the figures fold the rating in", async ({ page }) => {
    await shopStandIn(page, "pro");
    await openShelf(page);
    const preview = await openShopCard(page, SHORTBOARD);
    const stars = preview.locator('[data-shop-stars] [role="radio"]');
    for (const star of await stars.all()) await settled(star).not.toHaveAttribute("aria-disabled", "true");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.rate);
    await settled(preview.locator("[data-shop-sign-in-to-rate]")).toHaveCount(0);

    await rateInPreview(page, 4);
    await settled(preview.locator('[data-shop-stars] [role="radio"][aria-checked="true"]')).toHaveAttribute("data-shop-star", "4");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(4));
    await settled(ratingLine(page).locator("[data-shop-rating-figures]")).toHaveText(figuresAfter(SHORTBOARD, 4));
    await settled(previewStatus(preview)).toBeEmpty();

    // Changeable any time: the second press replaces the first, never adds a second rating.
    await rateInPreview(page, 2);
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(2));
    await settled(ratingLine(page).locator("[data-shop-rating-figures]")).toHaveText(figuresAfter(SHORTBOARD, 2));

    // The rating sticks: closed and opened again, the preview still reads it, and so does the card.
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();
    await settled(shopCard(page, SHORTBOARD)).toContainText(figuresAfter(SHORTBOARD, 2));
    const again = await openShopCard(page, SHORTBOARD);
    await settled(again.locator('[data-shop-stars] [role="radio"][aria-checked="true"]')).toHaveAttribute("data-shop-star", "2");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(2));
  });

  test("a2. the keyboard: one tab stop, the arrows step across the stars, Space gives the focused one", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a keyboard is the computer's");
    await shopStandIn(page, "pro");
    await openShelf(page);
    const preview = await openShopCard(page, "Fish");
    const group = preview.locator("[data-shop-stars]");
    await settled(group.locator('[tabindex="0"]')).toHaveCount(1);
    await group.locator('[data-shop-star="1"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await settled(group.locator('[data-shop-star="3"]')).toBeFocused();
    await settled(group.locator('[aria-checked="true"]')).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");
    await settled(group.locator('[data-shop-star="2"]')).toBeFocused();
    await page.keyboard.press("Space");
    await settled(group.locator('[data-shop-star="2"]')).toHaveAttribute("aria-checked", "true");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.yours(2));
    await settled(group.locator('[tabindex="0"]')).toHaveCount(1);
  });

  test("a3. the reader's own board draws its stars and says Your board; they cannot be pressed", async ({ page }) => {
    await shopStandIn(page, "pro");
    await openShelf(page);
    const preview = await openShopCard(page, "My Daily Driver");
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.own);
    for (const star of await preview.locator('[data-shop-stars] [role="radio"]').all()) {
      await settled(star).toHaveAttribute("aria-disabled", "true");
    }
  });

  test("a4. a save that fails puts the stars back and says so", async ({ page }) => {
    await shopStandIn(page, "pro");
    await openShelf(page);
    const preview = await openShopCard(page, FLAKY);
    await preview.locator('[data-shop-stars] [data-shop-star="4"]').click();
    await settled(previewStatus(preview)).toHaveText(SHOP_COPY.rating.failed);
    await settled(preview.locator('[data-shop-stars] [aria-checked="true"]')).toHaveCount(0);
    await settled(suffix(page)).toHaveText(SHOP_COPY.rating.rate);
  });

  test("a5. Report Board asks once, then thanks the shaper and stays pressed; a report that can't go says so", async ({ page }) => {
    await shopStandIn(page, "pro");
    await openShelf(page);
    let preview = await openShopCard(page, SHORTBOARD);
    await settled(preview.locator("[data-shop-preview-hide]")).toHaveCount(0);
    const report = preview.locator("[data-shop-preview-report]");
    await settled(report).toHaveText(SHOP_COPY.preview.report);
    await report.click();
    const confirm = page.locator("[data-shop-report-dialog]");
    await settled(confirm).toBeVisible();
    await settled(confirm.getByRole("heading")).toHaveText(SHOP_COPY.report.title);
    await settled(confirm).toContainText(SHOP_COPY.report.body);
    await settled(confirm.locator("[data-shop-report-cancel]")).toHaveText(SHOP_COPY.report.cancel);
    await confirm.locator("[data-shop-report-send]").click();
    await settled(confirm).toBeHidden();
    await settled(previewStatus(preview)).toHaveText(SHOP_COPY.report.done);
    await settled(report).toBeDisabled();

    // Closed and opened again on the same page, the board's Report Board stays pressed.
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();
    preview = await openShopCard(page, SHORTBOARD);
    await settled(preview.locator("[data-shop-preview-report]")).toBeDisabled();
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();

    preview = await openShopCard(page, FLAKY);
    await preview.locator("[data-shop-preview-report]").click();
    await page.locator("[data-shop-report-dialog] [data-shop-report-send]").click();
    await settled(previewStatus(preview)).toHaveText(SHOP_COPY.report.failed);
    await settled(preview.locator("[data-shop-preview-report]")).toBeEnabled();
  });

  test("a6. the sixth report inside an hour is turned away kindly", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the limit is the server's; the iPhone and the computer carry it");
    await shopStandIn(page, "pro");
    await openShelf(page);
    const names = standInRowsFor("pro")
      .filter((row) => row.id !== SHOP_STAND_IN_FLAKY_ID && row.id !== SHOP_STAND_IN_BROKEN_ID)
      .slice(0, 6)
      .map((row) => row.name);
    for (const [i, name] of names.entries()) {
      const preview = await openShopCard(page, name);
      await preview.locator("[data-shop-preview-report]").click();
      await page.locator("[data-shop-report-dialog] [data-shop-report-send]").click();
      await settled(previewStatus(preview)).toHaveText(i < 5 ? SHOP_COPY.report.done : SHOP_COPY.report.tooMany);
      await page.keyboard.press("Escape");
      await settled(preview).toBeHidden();
    }
  });

  test("a7. who sees what: signed out no Report and no Hide; a free shaper Report and no Hide", async ({ page }) => {
    await openShelf(page);
    let preview = await openShopCard(page, "Fish");
    await settled(preview.locator("[data-shop-preview-report]")).toHaveCount(0);
    await settled(preview.locator("[data-shop-preview-hide]")).toHaveCount(0);
    await settled(preview.locator("[data-shop-sign-in-to-rate]")).toHaveText(SHOP_COPY.rating.signIn);
    for (const star of await preview.locator('[data-shop-stars] [role="radio"]').all()) {
      await settled(star).toHaveAttribute("aria-disabled", "true");
    }

    await shopStandIn(page, "free");
    await openShelf(page);
    preview = await openShopCard(page, "Fish");
    await settled(preview.locator("[data-shop-preview-report]")).toBeVisible();
    await settled(preview.locator("[data-shop-preview-hide]")).toHaveCount(0);
  });

  test("a8. the founder hides a board: one confirm, the preview closes and the card is gone; a failed hide stays open", async ({ page }) => {
    await shopStandIn(page, "founder");
    await openShelf(page);
    let preview = await openShopCard(page, SHORTBOARD);
    await settled(preview.locator("[data-shop-preview-report]")).toBeVisible();
    const hide = preview.locator("[data-shop-preview-hide]");
    await settled(hide).toHaveText(SHOP_COPY.preview.hide);
    await hide.click();
    const confirm = page.locator("[data-shop-hide-dialog]");
    await settled(confirm.getByRole("heading")).toHaveText(SHOP_COPY.hide.title(SHORTBOARD));
    await settled(confirm).toContainText(SHOP_COPY.hide.body);
    await confirm.locator("[data-shop-hide-confirm]").click();
    await settled(confirm).toBeHidden();
    await settled(preview).toBeHidden();
    await settled(shopCard(page, SHORTBOARD)).toHaveCount(0);
    await settled(shopCards(page)).toHaveCount(19);

    preview = await openShopCard(page, FLAKY);
    await preview.locator("[data-shop-preview-hide]").click();
    await page.locator("[data-shop-hide-dialog] [data-shop-hide-confirm]").click();
    await settled(page.locator("[data-shop-hide-dialog] [data-shop-hide-error]")).toHaveText(SHOP_COPY.hide.failed);
    await settled(page.locator("[data-shop-hide-dialog]")).toBeVisible();
    await settled(shopCard(page, FLAKY)).toHaveCount(1);
  });

  test("a9. hiding a board blanks Started from on its copies (D-27)", async ({ page }) => {
    await shopStandIn(page, "founder");
    await openShelf(page);
    let preview = await openShopCard(page, "Keel Twin");
    await settled(preview.locator("[data-shop-preview-started-from]")).toHaveText(SHOP_COPY.preview.startedFrom("Fish"));
    await page.keyboard.press("Escape");
    await settled(preview).toBeHidden();

    preview = await openShopCard(page, "Fish");
    await preview.locator("[data-shop-preview-hide]").click();
    await page.locator("[data-shop-hide-dialog] [data-shop-hide-confirm]").click();
    await settled(preview).toBeHidden();
    await settled(shopCard(page, "Fish")).toHaveCount(0);

    // Read again from the server, the copy no longer names the hidden board.
    await openShelf(page, 19);
    preview = await openShopCard(page, "Keel Twin");
    await settled(preview.locator("[data-shop-preview-name]")).toHaveText("Keel Twin");
    await settled(preview.locator("[data-shop-preview-started-from]")).toHaveCount(0);
  });
});

/**
 * A quick flick to the right on the preview's 3D, fired from inside the page in one go (as e2e/three-d-view.spec.ts's
 * `flick`: a driven mouse's moves arrive far slower than any hand): a touch pressed at the drawing's centre, six moves to the
 * right each a thirtieth of the drawing's shorter side, and let go. Records when `data-shop-wire-view` changed after the
 * release (ms), how many times it changed at all and every change of the drawing's `viewBox`, over 2.5 s. With `pressAfterMs`
 * a second press lands on the centre that long after the release, and the turn is read right after it, 400 ms later, and
 * 300 ms after that press is let go.
 */
async function flickWire(wire: Locator, pressAfterMs?: number) {
  return wire.evaluate(async (el, pressAfter) => {
    const svg = el as SVGSVGElement;
    const box = svg.getBoundingClientRect();
    const short = svg.clientWidth > 0 && svg.clientHeight > 0 ? Math.min(svg.clientWidth, svg.clientHeight) : Math.min(box.width, box.height);
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const fire = (type: string, at: number) =>
      svg.dispatchEvent(
        new PointerEvent(type, { pointerId: 41, pointerType: "touch", isPrimary: true, clientX: x + at, clientY: y, bubbles: true, cancelable: true }),
      );
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const read = () => svg.getAttribute("data-shop-wire-view");
    const changesAfterRelease: number[] = [];
    const viewBoxChanges: string[] = [];
    let turnChanges = 0;
    let released = 0;
    let atRelease = "";
    let lastTurn = read() ?? "";
    // The observer is told after the fact, so it compares values: only a turn unlike the last one counts.
    const watch = new MutationObserver((records) => {
      for (const record of records) {
        if (record.attributeName === "viewBox") viewBoxChanges.push(svg.getAttribute("viewBox") ?? "");
      }
      const now = read() ?? "";
      if (now !== lastTurn) {
        turnChanges++;
        lastTurn = now;
      }
      if (released && now !== atRelease) {
        changesAfterRelease.push(performance.now() - released);
        atRelease = now;
      }
    });
    watch.observe(svg, { attributes: true, attributeFilter: ["data-shop-wire-view", "viewBox"] });
    fire("pointerdown", 0);
    for (let i = 1; i <= 6; i++) fire("pointermove", (i * short) / 30);
    fire("pointerup", short / 5);
    released = performance.now();
    atRelease = read() ?? "";
    let atPress: string | null = null;
    let afterHold: string | null = null;
    let afterLetGo: string | null = null;
    if (pressAfter !== undefined) {
      await wait(pressAfter);
      fire("pointerdown", 0);
      atPress = read();
      await wait(400);
      afterHold = read();
      fire("pointerup", 0);
      await wait(300);
      afterLetGo = read();
    }
    await wait(2_500);
    watch.disconnect();
    return { changesAfterRelease, turnChanges, viewBoxChanges, atPress, afterHold, afterLetGo };
  }, pressAfterMs);
}

/** Opens the Shortboard's preview and waits for its 3D drawing. */
async function openWire(page: Page): Promise<Locator> {
  await page.goto("/");
  await expect(shopCards(page)).toHaveCount(20, { timeout: 30_000 });
  const preview = await openShopCard(page, SHORTBOARD);
  await expect(preview.locator("[data-shop-preview-open-copy]")).toBeEnabled({ timeout: 30_000 });
  const wire = preview.locator('[data-shop-drawing="wire"]');
  // The solid skin draws whatever the edge and whether the mesh shows (quick 261215-s5l).
  await expect(wire.locator("[data-shop-wire-solid]")).toHaveAttribute("d", /^M-?\d/, { timeout: 30_000 });
  return wire;
}

test.describe("the preview's 3D turns like the 3D page's board (quick 261213-3ah)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  /** The drawing's turn, as it reports it: four numbers. */
  const turnOf = async (wire: Locator): Promise<number[]> => ((await wire.getAttribute("data-shop-wire-view")) ?? "").split(" ").map(Number);

  /** The drawing's centre and its shorter side in dots, the shorter side worked out as the drawing works it out. */
  async function wireGeometry(wire: Locator) {
    const box = (await wire.boundingBox())!;
    const short = await wire.evaluate((el) => {
      const svg = el as SVGSVGElement;
      if (svg.clientWidth > 0 && svg.clientHeight > 0) return Math.min(svg.clientWidth, svg.clientHeight);
      const r = svg.getBoundingClientRect();
      return Math.min(r.width, r.height);
    });
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, short };
  }

  /** The largest gap between two turns' four numbers, either way round: a quaternion and its negative turn a board
   * identically. */
  const turnGap = (got: readonly number[], want: readonly number[]) =>
    Math.min(Math.max(...got.map((v, i) => Math.abs(v - want[i]))), Math.max(...got.map((v, i) => Math.abs(v + want[i]))));

  /** The same turn within `tol` a number, either way round. */
  function expectSameTurn(got: readonly number[], want: readonly number[], tol: number) {
    expect({ got, want, gap: turnGap(got, want) <= tol }).toEqual({ got, want, gap: true });
  }

  /**
   * A drag from (x, y) by (dx, dy): a trusted finger on the Android phone (as e2e/three-d-view.spec.ts's dragBoard), the mouse
   * elsewhere. Each makes one move that goes nowhere first (the iPhone profile drops a drag's first move) and holds still
   * 200 ms before letting go, so the board does not glide.
   */
  async function dragWire(page: Page, projectName: string, x: number, y: number, dx: number, dy: number, steps = 10) {
    if (projectName === "android") {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
      for (let i = 1; i <= steps; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / steps, y: y + (dy * i) / steps }] });
      }
      await page.waitForTimeout(200);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
      return;
    }
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y);
    await page.mouse.move(x + dx, y + dy, { steps });
    await page.waitForTimeout(200);
    await page.mouse.up();
  }

  test("m1. MESH is pressed at every opening; a press leaves out the mesh lines and keeps the solid and the fins; a second brings them back (quick 261215-s5l)", async ({ page }, testInfo) => {
    const wire = await openWire(page);
    const preview = page.locator("[data-shop-preview]");
    const mesh = preview.locator("[data-shop-preview-mesh]");
    const solid = wire.locator("[data-shop-wire-solid]");
    const lines = wire.locator("[data-shop-wire-mesh]");

    await expect(mesh).toBeVisible();
    await expect(mesh).toHaveText(SHOP_COPY.preview.mesh);
    await expect(mesh).toHaveAttribute("aria-pressed", "true");
    await expect(mesh).toHaveAttribute("data-lock-exempt");
    await expect(lines).toHaveCount(2);

    // It sits in the drawing's top-right corner, inside the drawing.
    const drawing = (await wire.boundingBox())!;
    const button = (await mesh.boundingBox())!;
    expect(button.x).toBeGreaterThanOrEqual(drawing.x - 1);
    expect(button.y).toBeGreaterThanOrEqual(drawing.y - 1);
    expect(button.x + button.width).toBeLessThanOrEqual(drawing.x + drawing.width + 1);
    expect(button.y + button.height).toBeLessThanOrEqual(drawing.y + drawing.height + 1);
    expect(Math.abs(button.x + button.width - (drawing.x + drawing.width))).toBeLessThanOrEqual(1);
    expect(Math.abs(button.y - drawing.y)).toBeLessThanOrEqual(1);

    // One press: the lines go, the solid board and its fins stay.
    await mesh.click();
    await expect(mesh).toHaveAttribute("aria-pressed", "false");
    await expect(lines).toHaveCount(0);
    await expect(solid).toHaveAttribute("d", /^M-?\d/);
    expect(await wire.locator("[data-shop-wire-fins] path").count()).toBeGreaterThan(0);

    // A turn while the mesh is off draws the turned solid, still without the lines.
    const before = await solid.getAttribute("d");
    const turnBefore = await wire.getAttribute("data-shop-wire-view");
    const { x, y, short } = await wireGeometry(wire);
    await dragWire(page, testInfo.project.name, x, y, short / 4, 0);
    await expect(wire).not.toHaveAttribute("data-shop-wire-view", turnBefore!);
    await expect(solid).not.toHaveAttribute("d", before!);
    await expect(lines).toHaveCount(0);

    // A second press brings them back.
    await mesh.click();
    await expect(mesh).toHaveAttribute("aria-pressed", "true");
    await expect(lines).toHaveCount(2);

    // Not remembered: a closed and reopened preview starts with the mesh showing.
    await mesh.click();
    await expect(mesh).toHaveAttribute("aria-pressed", "false");
    await preview.locator("[data-shop-preview-close]").click();
    await expect(preview).toBeHidden();
    const again = await openShopCard(page, SHORTBOARD);
    await expect(again.locator('[data-shop-drawing="wire"] [data-shop-wire-solid]')).toHaveAttribute("d", /^M-?\d/, { timeout: 30_000 });
    await expect(again.locator("[data-shop-preview-mesh]")).toHaveAttribute("aria-pressed", "true");
    await expect(again.locator("[data-shop-wire-mesh]")).toHaveCount(2);

    // A finger gets a 44-dot touch box; a mouse none (e2e/rocker-custom.spec.ts's house rule: the button and the invisible
    // `::after` grown round it).
    const after = await again.locator("[data-shop-preview-mesh]").evaluate((el) => {
      const b = el as HTMLElement;
      const style = getComputedStyle(b, "::after");
      const grow = style.content === "none" || style.position !== "absolute" ? 0 : -parseFloat(style.left || "0");
      return { content: style.content, width: b.offsetWidth + 2 * grow, height: b.offsetHeight + 2 * grow };
    });
    if (testInfo.project.name === "iphone" || testInfo.project.name === "android") {
      expect(after.width, JSON.stringify(after)).toBeGreaterThanOrEqual(44);
      expect(after.height, JSON.stringify(after)).toBeGreaterThanOrEqual(44);
    } else {
      expect(after.content).toBe("none");
    }

    // The touch box never pushes the preview sideways.
    const body = again.locator("[data-shop-preview-body]");
    expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("t1. a drag of the drawing's shorter side turns the board half a turn, and the same drag back brings the opening back", async ({ page }, testInfo) => {
    const wire = await openWire(page);
    const solid = wire.locator("[data-shop-wire-solid]");
    await expect(wire).toHaveAttribute("data-shop-wire-view", wireTurnText(WIRE_OPENING));
    // The board never turns by itself.
    await page.waitForTimeout(1_000);
    await expect(wire).toHaveAttribute("data-shop-wire-view", wireTurnText(WIRE_OPENING));
    const opening = await solid.getAttribute("d");

    const { x, y, short } = await wireGeometry(wire);
    await dragWire(page, testInfo.project.name, x - short / 2, y, short, 0);
    await expect.poll(async () => Math.abs(turnAngle((await turnOf(wire)) as unknown as Quat, WIRE_OPENING) - Math.PI)).toBeLessThan(0.02);
    expectSameTurn(await turnOf(wire), dragWireTurn(WIRE_OPENING, short, 0, short), 2e-3);
    await expect(solid).not.toHaveAttribute("d", opening!);

    await dragWire(page, testInfo.project.name, x + short / 2, y, -short, 0);
    // Read number by number: a turn this close is lost in acos's rounding of four-figure numbers.
    await expect.poll(async () => turnGap(await turnOf(wire), WIRE_OPENING)).toBeLessThanOrEqual(2e-4);
    await expect(solid).toHaveAttribute("d", opening!);
  });

  test("t2. a drag down of half the shorter side tips it a quarter turn, the near side going down with the hand", async ({ page }, testInfo) => {
    const wire = await openWire(page);
    const { x, y, short } = await wireGeometry(wire);
    await dragWire(page, testInfo.project.name, x, y - short / 4, 0, short / 2);
    await expect.poll(async () => Math.abs(turnAngle((await turnOf(wire)) as unknown as Quat, WIRE_OPENING) - Math.PI / 2)).toBeLessThan(0.02);
    expectSameTurn(await turnOf(wire), dragWireTurn(WIRE_OPENING, 0, short / 2, short), 2e-3);
  });

  test("t3. let go of a moving drag and the board glides on, then comes to rest", async ({ page }) => {
    const wire = await openWire(page);
    const { changesAfterRelease } = await flickWire(wire);
    expect(changesAfterRelease.length).toBeGreaterThan(0);
    const lastChange = Math.max(...changesAfterRelease);
    expect(lastChange).toBeGreaterThanOrEqual(100);
    expect(lastChange).toBeLessThan(2_000);
    const rest = await wire.getAttribute("data-shop-wire-view");
    expect(rest).not.toBe(wireTurnText(WIRE_OPENING));
    await page.waitForTimeout(300);
    expect(await wire.getAttribute("data-shop-wire-view")).toBe(rest);
  });

  test("t4. a press stops a glide where it is", async ({ page }) => {
    const wire = await openWire(page);
    const { atPress, afterHold, afterLetGo } = await flickWire(wire, 150);
    expect(atPress).not.toBe(wireTurnText(WIRE_OPENING));
    expect(afterHold).toBe(atPress);
    // Let go of a press that never moved: no glide, its only sample being the press.
    expect(afterLetGo).toBe(atPress);
    expect(await wire.getAttribute("data-shop-wire-view")).toBe(atPress);
  });

  test("t6. the drawing fits the board at every turn: a quarter turn re-frames it, the drag straight back brings the opening frame back, and a glide moves it (quick 261213-btk)", async ({ page }, testInfo) => {
    const wire = await openWire(page);
    await expect(wire).toHaveAttribute("data-shop-wire-view", wireTurnText(WIRE_OPENING));
    const frame = await wire.getAttribute("viewBox");
    // The stand-in Shortboard 6'0"'s opening frame, as shipped before the one-frame change and read the same on the live site at 3e88041f (quick 261213-3ah SUMMARY).
    expect(frame).toBe("-892 -327 1760 636");
    const [, openY, openW, openH] = frame!.split(" ").map(Number);

    const { x, y, short } = await wireGeometry(wire);
    await dragWire(page, testInfo.project.name, x - short / 4, y, short / 2, 0);
    await expect.poll(async () => Math.abs(turnAngle((await turnOf(wire)) as unknown as Quat, WIRE_OPENING) - Math.PI / 2)).toBeLessThan(0.02);
    // Nearly end-on, the frame closes in round the board: much narrower, at the same height.
    await expect(wire).not.toHaveAttribute("viewBox", frame!);
    const [, turnY, turnW, turnH] = ((await wire.getAttribute("viewBox")) ?? "").split(" ").map(Number);
    expect(turnW).toBeLessThan(openW * 0.75);
    expect(Math.abs(turnY - openY)).toBeLessThanOrEqual(2);
    expect(Math.abs(turnH - openH)).toBeLessThanOrEqual(2);

    await dragWire(page, testInfo.project.name, x + short / 4, y, -short / 2, 0);
    await expect.poll(async () => turnGap(await turnOf(wire), WIRE_OPENING)).toBeLessThanOrEqual(2e-4);
    await expect(wire).toHaveAttribute("viewBox", frame!);

    // The frame follows the board while it glides.
    const { viewBoxChanges, turnChanges } = await flickWire(wire);
    expect(viewBoxChanges.length).toBeGreaterThan(0);
    expect(turnChanges).toBeGreaterThan(0);
  });
});

test.describe("the preview's 3D under reduced motion (quick 261213-3ah)", () => {
  test.use({ reducedMotion: "reduce" });

  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    await quietShopPage(page);
    await forgetOpenBoardOnEveryLoad(page);
  });

  test("t5. with reduced motion the board stops dead where it was let go", async ({ page }) => {
    const wire = await openWire(page);
    const { changesAfterRelease } = await flickWire(wire);
    expect(changesAfterRelease).toEqual([]);
    const soon = await wire.getAttribute("data-shop-wire-view");
    expect(soon).not.toBe(wireTurnText(WIRE_OPENING));
    await page.waitForTimeout(100);
    expect(await wire.getAttribute("data-shop-wire-view")).toBe(soon);
    await page.waitForTimeout(700);
    expect(await wire.getAttribute("data-shop-wire-view")).toBe(soon);
  });
});
