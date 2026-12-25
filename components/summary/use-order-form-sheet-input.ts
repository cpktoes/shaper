"use client";

/**
 * Gathers what the printed order form reads about the open board into one `OrderFormSheetInput`
 * (`components/print-sheets/order-form-input.ts`): the design store's calculated values, the shaper's chosen system, the
 * Planer Max Depth, the "Include Rail Band Instructions in Print" tick and the Summary's ticked legend lines.
 *
 * The one thing it has to ask the page for is the chosen theme's print shade — the spine labels' fill, which is the one
 * coloured thing on a sheet (P-05). The theme keeps it as a CSS colour (`--surf-print-shade`, each theme's accent at 20%
 * on white), so a hidden probe is painted with it and its colour read back, then turned into `#rrggbb` through a canvas
 * pixel (which accepts any colour form the browser reports). The theme is a class on the page's root element, so a watcher
 * on that class asks again whenever the theme changes.
 *
 * The fin box system the board stores is deliberately NOT read here (D-04): that cell prints blank.
 */
import { useMemo, useSyncExternalStore } from "react";
import { useBrand } from "@/components/brand-provider";
import { useDesign } from "@/components/design/design-store";
import { useFitDefaults } from "@/components/fit-defaults-provider";
import { useLock } from "@/components/locks/use-lock";
import { usePrintRailInstructions } from "@/components/print-instructions-provider";
import type { OrderFormSheetInput } from "@/components/print-sheets/order-form-input";
import { GATEABLE_RAIL_REFERENCE_GROUPS } from "@/components/rails/rail-reference-paths";
import { useRailLegend } from "@/components/rails/rail-legend-provider";
import { useUnits } from "@/components/units-provider";

/** What a Daylight theme's print shade is, used until the page has been asked (and by a server render). */
const FALLBACK_PRINT_SHADE = "#e8f3f1";

/** The page's `--surf-print-shade` as `#rrggbb`, or null when it cannot be read. */
function readPrintShade(): string | null {
  const probe = document.createElement("span");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;color:var(--surf-print-shade)";
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#000000";
  context.fillStyle = computed;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Tells React when the root element's class (where the theme lives) changes. */
function subscribeToThemeClass(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

/** The print shade for the theme class now on the page; read once per class, not on every render. */
let shadeCache: { classes: string; shade: string } | null = null;
function currentPrintShade(): string {
  const classes = document.documentElement.className;
  if (shadeCache?.classes !== classes) shadeCache = { classes, shade: readPrintShade() ?? FALLBACK_PRINT_SHADE };
  return shadeCache.shade;
}

export function useOrderFormSheetInput(): OrderFormSheetInput {
  const design = useDesign();
  const { system } = useUnits();
  const { defaults } = useFitDefaults();
  const { included: printRailInstructions } = usePrintRailInstructions();
  const { visibleGroups } = useRailLegend();
  const printShade = useSyncExternalStore(subscribeToThemeClass, currentPrintShade, () => FALLBACK_PRINT_SHADE);
  // A premium shaper's logo and lines (Phase 19): set only when the server said premium and a logo is stored (D-23).
  const { activeBrand } = useBrand();
  // Our own line at every page's foot (Phase 27, D-10): only once charging has started, and only for a visitor or a shaper on
  // the free tier. Today, before charging starts, and whenever the plan could not be read, it is off (D-16).
  const formLock = useLock("order-form-clean");
  const designedWith = formLock === "padlock";

  const {
    outline,
    outlineGeometry,
    sideProfile,
    railBands,
    railBandsOnBottom,
    finPlacement,
    effectiveFins,
    quotedVolumeLitres,
    boardName,
    blank,
    bottom,
    bottomBoard,
    resolvedBottom,
    bottomSectionAt,
  } = design;

  return useMemo(
    () => ({
      system,
      boardName,
      outline,
      outlineGeometry,
      sideProfile,
      boardThickness: railBands.center.boardThickness,
      railBandsOnBottom,
      finPlacement,
      finSetup: effectiveFins.finSetup,
      quotedVolumeLitres,
      blank,
      bottom,
      bottomBoard,
      resolvedBottom,
      bottomSectionAt,
      planerMaxDepth: defaults.planerMaxDepth,
      printRailInstructions,
      railLegendVisible: GATEABLE_RAIL_REFERENCE_GROUPS.filter((group) => visibleGroups.has(group)),
      printShade,
      brand: activeBrand,
      designedWith,
    }),
    [
      system,
      boardName,
      outline,
      outlineGeometry,
      sideProfile,
      railBands,
      railBandsOnBottom,
      finPlacement,
      effectiveFins,
      quotedVolumeLitres,
      blank,
      bottom,
      bottomBoard,
      resolvedBottom,
      bottomSectionAt,
      defaults.planerMaxDepth,
      printRailInstructions,
      visibleGroups,
      printShade,
      activeBrand,
      designedWith,
    ],
  );
}
