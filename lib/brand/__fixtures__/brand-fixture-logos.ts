/**
 * The brand's five test logos (node only), drawn by `scripts/make-brand-fixture-logos.ts` and committed beside this file:
 * a wide one (4:1), a square one, a tall one (1:2) and a very wide one (the Shaper Assistant wordmark's own shape, about
 * 8.6:1) — each a teal shape with one white shape inside it on a see-through background, so a test or a picture can tell
 * whether the see-through part survived — and a white wall logo (2:1, Phase 19 D-26): a white rounded shape with a
 * see-through bar inside, the kind of logo that reads on the 3D bay's dark walls, which show through the bar.
 * `brandFixtureLogo` hands one over exactly as a stored logo is kept: a PNG data URL and its size in pixels.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

export const BRAND_FIXTURE_LOGOS = {
  wide: { file: "logo-wide.png", width: 1024, height: 256 },
  square: { file: "logo-square.png", width: 600, height: 600 },
  tall: { file: "logo-tall.png", width: 300, height: 600 },
  veryWide: { file: "logo-very-wide.png", width: 1024, height: 119 },
  wallWhite: { file: "logo-wall-white.png", width: 1024, height: 512 },
} as const;

export type BrandFixtureLogoKey = keyof typeof BRAND_FIXTURE_LOGOS;

/** Where the logos live, from the repository root (the test runner, the scripts and the dev server all run from it). */
export const BRAND_FIXTURE_DIR = path.join(process.cwd(), "lib", "brand", "__fixtures__");

/** A fixture logo as the app stores one: its PNG as a `data:image/png;base64,` address, and its width and height in pixels. */
export function brandFixtureLogo(key: BrandFixtureLogoKey): { src: string; width: number; height: number } {
  const { file, width, height } = BRAND_FIXTURE_LOGOS[key];
  const bytes = readFileSync(path.join(BRAND_FIXTURE_DIR, file));
  return { src: `data:image/png;base64,${bytes.toString("base64")}`, width, height };
}
