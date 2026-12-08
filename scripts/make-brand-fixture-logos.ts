/**
 * GENERATED FILE PRODUCER — draws the brand's five test logos into lib/brand/__fixtures__/ (logo-wide.png,
 * logo-square.png, logo-tall.png, logo-very-wide.png, logo-wall-white.png), at the sizes `BRAND_FIXTURE_LOGOS` names.
 *
 *   npx tsx --tsconfig ./tsconfig.json scripts/make-brand-fixture-logos.ts
 *
 * run from the repository root. The four paper logos are each a teal (#0c545c) rounded shape with one white shape inside
 * it — a rounded bar across the wide ones, a disc in the square one, an upright capsule in the tall one — on a fully
 * see-through background (every corner pixel's alpha is 0), so a picture of the printed sheet shows whether the
 * see-through part reached the paper. The fifth is for the 3D bay's walls (Phase 19, D-26): a white rounded shape with a
 * see-through rounded bar inside it (the wide logos' bar proportions), on a see-through background, so a picture of the
 * bay shows the wall's own colour through the bar. Edges are smoothed by sampling each pixel four times. No randomness
 * and no clock: running it twice writes the same bytes, and no logo is ever pasted into a test as text.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { BRAND_FIXTURE_DIR, BRAND_FIXTURE_LOGOS, type BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";

const TEAL: [number, number, number] = [0x0c, 0x54, 0x5c];
const WHITE: [number, number, number] = [0xff, 0xff, 0xff];

interface RoundBox {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  radius: number;
}

function inside(box: RoundBox, x: number, y: number): boolean {
  const ax = Math.abs(x - box.cx);
  const ay = Math.abs(y - box.cy);
  if (ax > box.halfW || ay > box.halfH) return false;
  const dx = Math.max(ax - (box.halfW - box.radius), 0);
  const dy = Math.max(ay - (box.halfH - box.radius), 0);
  return dx * dx + dy * dy <= box.radius * box.radius;
}

/** The teal shape and the white shape inside it, for a logo of this kind and size. */
function shapes(key: BrandFixtureLogoKey, w: number, h: number): { outer: RoundBox; inner: RoundBox } {
  const margin = Math.round(Math.min(w, h) * 0.04);
  const halfW = w / 2 - margin;
  const halfH = h / 2 - margin;
  const outer = { cx: w / 2, cy: h / 2, halfW, halfH, radius: Math.min(halfW, halfH) * 0.6 };
  if (key === "square") {
    const r = Math.min(halfW, halfH) * 0.55;
    return { outer, inner: { cx: w / 2, cy: h / 2, halfW: r, halfH: r, radius: r } };
  }
  if (key === "tall") {
    const capsuleW = halfW * 0.4;
    return { outer, inner: { cx: w / 2, cy: h / 2, halfW: capsuleW, halfH: halfH * 0.72, radius: capsuleW } };
  }
  const barH = halfH * 0.34;
  return { outer, inner: { cx: w / 2, cy: h / 2, halfW: halfW * 0.78, halfH: barH, radius: barH } };
}

const SAMPLES = [0.25, 0.75];

for (const key of Object.keys(BRAND_FIXTURE_LOGOS) as BrandFixtureLogoKey[]) {
  const { file, width, height } = BRAND_FIXTURE_LOGOS[key];
  const { outer, inner } = shapes(key, width, height);
  // The wall logo: white wherever the outer shape is and the bar is not; the bar and the background are see-through.
  const bytes = key === "wallWhite" ? pngBytes(width, height, (x, y) => {
    let white = 0;
    for (const sy of SAMPLES) {
      for (const sx of SAMPLES) {
        const px = x + sx;
        const py = y + sy;
        if (!inside(inner, px, py) && inside(outer, px, py)) white += 1;
      }
    }
    if (white === 0) return [0, 0, 0, 0];
    return [WHITE[0], WHITE[1], WHITE[2], Math.round((255 * white) / SAMPLES.length ** 2)];
  }) : pngBytes(width, height, (x, y) => {
    let teal = 0;
    let white = 0;
    for (const sy of SAMPLES) {
      for (const sx of SAMPLES) {
        const px = x + sx;
        const py = y + sy;
        if (inside(inner, px, py)) white += 1;
        else if (inside(outer, px, py)) teal += 1;
      }
    }
    const covered = teal + white;
    if (covered === 0) return [0, 0, 0, 0];
    const mix = (channel: 0 | 1 | 2) => Math.round((TEAL[channel] * teal + WHITE[channel] * white) / covered);
    return [mix(0), mix(1), mix(2), Math.round((255 * covered) / SAMPLES.length ** 2)];
  });
  const out = path.join(BRAND_FIXTURE_DIR, file);
  writeFileSync(out, bytes);
  console.log(`wrote ${path.relative(process.cwd(), out)}: ${width} × ${height}, ${bytes.length} bytes`);
}
