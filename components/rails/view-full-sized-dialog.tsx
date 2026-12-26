"use client";

/**
 * The "View Full Sized" dialog (RAIL-04, D-12–D-16): the VIEWER tab's rail cross-section drawn at
 * true, physical scale, so a shaper can hold a ruler or a scrap of foam against the screen — and Print puts the same rail on
 * paper at true size as a PDF (`components/print-sheets/rail-full-size-sheet.ts`, quick 261202-v6c, D-06), through the app's one
 * print path, never the page's own print (a Home Screen web app silently ignores that). One
 * toolbar button opens it (`rail-band-editor.tsx`); Nose/Center/Tail tabs inside let a shaper flip
 * between rails without closing the dialog. It always offers all three tabs — a rail's band data
 * is computed even when its plot is hidden on VIEWER — opening on the first section whose sidebar
 * disclosure is open, Nose then Center then Tail, or Nose if every section is collapsed.
 *
 * Renders through the same `RailSectionPlot` every other rail drawing in this app shares — no
 * second plot component — but sized in explicit CSS pixels equal to the drawing's real inches
 * times a locally measured px-per-inch, never a percentage viewBox fit and never a multiply by the
 * browser's device pixel ratio. The drawing is never scaled down to fit the dialog: if a rail's
 * true size exceeds the dialog's available area, the plot's own container scrolls instead.
 *
 * Looking is free on every plan; printing the rail at full size comes with a paid one (Phase 27, D-08, D-09). Once charging
 * starts, Print carries a small padlock for a shaper whose plan lacks it: it stays in its place, is never greyed, and a press
 * opens the lock window inside this view, so Escape closes that window alone. Today Print prints for everyone.
 */

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LOCK_COPY, lockedName, lockedNote } from "@/components/locks/lock-copy";
import { LockedNote, PadlockInline } from "@/components/locks/padlock";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { PrintAccountDialog } from "@/components/locks/print-account-dialog";
import { useLock, usePrintNeedsAccount } from "@/components/locks/use-lock";
import { TabbedPanel, type PanelTab } from "@/components/viewer/tabbed-panel";
import { printRailFullSize } from "@/components/print-sheets/print-rail-full-size";
import { openPrintTab } from "@/components/template/print-pdf";
import { useUnits } from "@/components/units-provider";
import { useBrand } from "@/components/brand-provider";
import { formatCalibrationMark } from "@/lib/geometry/measure-display";
import type { RailBandsOutput, RailSectionKey } from "@/lib/geometry/rail-bands";
import { inchesToMm, mmToInches, type Mm } from "@/lib/geometry/units";
import { RailKeySwatch, RailSectionPlot, SCALE, buildRailLegend, computeRailPlotBounds } from "./rail-section-plot";

const SECTION_ORDER: RailSectionKey[] = ["nose", "center", "tail"];
const SECTION_TITLE: Record<RailSectionKey, string> = { nose: "Nose", center: "Center", tail: "Tail" };

/** The first section whose sidebar disclosure is open, Nose then Center then Tail order — Nose
 * when every section is collapsed, so the dialog is never a zero- or one-tab surface (UI-SPEC,
 * "Default tab"). */
export function firstOpenSection(sectionOpen: Record<RailSectionKey, boolean>): RailSectionKey {
  return SECTION_ORDER.find((key) => sectionOpen[key]) ?? "nose";
}

/**
 * The Full Sized Template's own scale-check measurement, derived the same way rather than
 * hand-typed — neither jsPDF builder exports its own copy of this constant, and D-14's whole point
 * is that this bar and that square agree, so this dialog derives the identical value through
 * `lib/geometry/units.ts` instead of reaching into `components/template/*`, which stays untouched.
 */
const CHECK_BAR_MM: Mm = inchesToMm(2);

/** The footer button's words and its look, the same with a padlock and without. */
const PRINT_LABEL = "Print";
const PRINT_BUTTON_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

/**
 * CSS px per inch, measured rather than assumed — a live 1in-wide probe element, read and removed.
 * A screen has no guaranteed relationship between a CSS inch and a real one (browser zoom, an
 * uncalibrated display), so this is measured on the fly rather than trusting the CSS-spec value.
 * Falls back to that CSS-spec value (96) only when the measurement comes back non-positive
 * (T-08-12) — the same guard the app's own print-fit sizing already uses for the same reason,
 * replicated locally here rather than imported: that module scales printed PAGES to fit paper,
 * this one scales a drawing to true size, and CLAUDE.md names that module's own copy of this
 * technique as a sanctioned exception rather than a shared utility.
 */
function measurePxPerInch(): number {
  const probe = document.createElement("div");
  probe.style.cssText = "width:1in;height:0;position:absolute;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const px = probe.getBoundingClientRect().width;
  probe.remove();
  return px > 0 ? px : 96;
}

/** Measures the live CSS px-per-inch when the element this ref is attached to mounts. The probe
 * itself is appended to `document.body`, not to the dialog, so it would read correctly at any
 * moment — tying the reading to this element's mount is purely for freshness, so a shaper who
 * changes browser zoom and reopens the dialog gets a new reading rather than a stale one. The
 * returned callback is deliberately stable (an empty dependency array): React re-attaches a ref
 * callback whenever its identity changes, so an inline arrow here would remeasure on every render
 * while the dialog sits open, not just once per open. */
function useMeasuredPxPerInch(): [number, (node: Element | null) => void] {
  const [pxPerInch, setPxPerInch] = useState(96);
  const measureRef = useCallback((node: Element | null) => {
    if (node) {
      setPxPerInch(measurePxPerInch());
    }
  }, []);
  return [pxPerInch, measureRef];
}

export interface ViewFullSizedDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The three sections' already-computed rail outputs — the same `bands` the VIEWER tab reads. */
  bands: RailBandsOutput;
  /** The smallest xAxisMin across the VIEWER's open sections, so this dialog's drawing shares the
   * VIEWER's own axis rather than a second, possibly-disagreeing one. */
  sharedXAxisMin: Mm;
  /** The sidebar's own open/collapsed record — read only to pick the dialog's default tab; a
   * collapsed section's rail is still drawn here, since its band data is always computed. */
  sectionOpen: Record<RailSectionKey, boolean>;
  /** Draw the finished rail and its key entry (quick 261102-gec plan 02, R13): the VIEWER's Finished Rail
   * switch, passed through so this view always matches the VIEWER it opened from. View state only. */
  finishedRail?: boolean;
  /** Fade the cut bands under the finished rail (the VIEWER's Ghost Bands switch, fast task, 2026-11-02),
   * passed through for the same reason as `finishedRail`: this view always matches the VIEWER it opened
   * from. View state only. */
  ghostBands?: boolean;
}

export function ViewFullSizedDialog({
  open,
  onOpenChange,
  bands,
  sharedXAxisMin,
  sectionOpen,
  finishedRail = false,
  ghostBands = false,
}: ViewFullSizedDialogProps) {
  const { system } = useUnits();
  // The Shaper Assistant mark at the printed page's foot carries a premium shaper's logo in our wordmark's place (quick
  // 261209-keo); with no brand switched on it is our wordmark.
  const { activeBrand } = useBrand();
  const brandLogo = activeBrand?.logo ?? null;
  const [activeSection, setActiveSection] = useState<RailSectionKey>(() => firstOpenSection(sectionOpen));

  // Is printing at full size locked for this shaper? `padlock` only once charging starts and their plan lacks it.
  const railLock = useLock("full-size-printing");
  const [lockWindowOpen, setLockWindowOpen] = useState(false);
  // The account rule comes after the paid lock: it is reached only by a visitor whose plan has full-size printing.
  const needsAccount = usePrintNeedsAccount();
  const [accountWindowOpen, setAccountWindowOpen] = useState(false);
  // A window whose reason has gone (the plan now has the feature, or the visitor signed in) is closed for good.
  if (lockWindowOpen && railLock !== "padlock") setLockWindowOpen(false);
  if (accountWindowOpen && !needsAccount) setAccountWindowOpen(false);

  // Re-picks the default tab every time the dialog transitions from closed to open — a render-
  // phase reset, the same pattern components/template/export-preview-dialog.tsx's own `wasOpen`
  // uses to re-arm state on a fresh open rather than inside a useEffect.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    // A window opened from inside this view goes with it, and never comes back by itself on the next open.
    setLockWindowOpen(false);
    setAccountWindowOpen(false);
    if (open) setActiveSection(firstOpenSection(sectionOpen));
  }

  const [pxPerInch, measureRef] = useMeasuredPxPerInch();

  // Print builds the open section's page as a PDF at true size and hands it to the app's one print path: a print window on a
  // computer, a tab holding the PDF on an iPhone or iPad (Share, then Print), a download on Android. The tab is opened inside the
  // tap itself, before anything is awaited — an iPhone blocks one opened later — and closed again if the PDF cannot be built.
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  async function print() {
    // Before a tab is opened or anything is built: the paid lock first, then the account a visitor needs. Neither prints.
    if (railLock === "padlock") {
      setLockWindowOpen(true);
      return;
    }
    if (needsAccount) {
      setAccountWindowOpen(true);
      return;
    }
    const tab = openPrintTab();
    setPreparing(true);
    setFailed(null);
    try {
      await printRailFullSize(
        { section: activeSection, output: bands[activeSection], sharedXAxisMin, system, finishedRail, ghostBands, brandLogo },
        tab,
      );
    } catch (error) {
      if (tab && !tab.closed) tab.close();
      setFailed(error instanceof Error ? error.message : "The full-sized rail could not be printed. Please try again.");
    } finally {
      setPreparing(false);
    }
  }

  const output = bands[activeSection];
  const bounds = computeRailPlotBounds(output, sharedXAxisMin);
  // The plot's own viewBox width/height are expressed in SCALE units per real inch (chrome
  // padding for the axis-tick labels included) — dividing by SCALE recovers the drawing's true
  // physical size, in inches, chrome and all, so scaling the WHOLE box by the measured
  // px-per-inch below reproduces every part of it — segments, grid and chrome alike — at true
  // scale, rather than only the segments while the chrome eats into that scale.
  const plotWidthIn = bounds.width / SCALE;
  const plotHeightIn = bounds.height / SCALE;
  const checkBarWidthIn = mmToInches(CHECK_BAR_MM);
  const legend = buildRailLegend(output, { finishedRail });

  const tabs: PanelTab<RailSectionKey>[] = SECTION_ORDER.map((key) => ({ id: key, label: SECTION_TITLE[key] }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-view-full-sized-dialog
        /* Wide enough for the true-size drawing (fast task 172, the founder, 2026-10-17: "needs to be
         * wider"): every rail section's plot is 8.69 in wide — 835 CSS px, chrome included — and the
         * old `sm:max-w-3xl` (768 px) cut it off behind a sideways scroll. In the desktop shell the
         * dialog now sizes itself to its drawing (`w-auto`, about 870 px with its padding), capped at
         * 95vw so a narrow window still scrolls rather than clips; below the shell width the plot is
         * fitted to the dialog anyway (`max-shell:!w-full` on the box), so the dialog stays full-width
         * there and nothing on a phone moves. */
        className="max-w-[95vw] shell:w-auto shell:max-w-[95vw] max-h-[90dvh] overflow-y-auto border-surf-line-faint bg-surf-panel text-surf-ink"
      >
        {/* The printed page carries this name too (the shaper asked for it on 2026-09-08: three printed rails on a
         * bench are indistinguishable without a name) — `rail-full-size-sheet.ts` writes the same words. */}
        <DialogHeader>
          <DialogTitle className="text-surf-ink">
            {SECTION_TITLE[activeSection]} Rail
            {/* The desktop "— Actual Size" suffix (D-13): on a phone the drawing below is
             * shrunk to fit, not true size, so saying "Actual Size" there would be a lie. Kept
             * on the desktop screen exactly as Phase 8 built it; the printed page always says it. */}
            <span className="max-shell:hidden"> — Actual Size</span>
          </DialogTitle>
        </DialogHeader>

        <TabbedPanel tabs={tabs} active={activeSection} onSelect={setActiveSection} panelClassName="gap-4">
          {/* Removed on a phone screen, kept on the desktop screen (D-05's second exception, D-13): once the
           * drawing below is no longer true size, both the caveat sentence and the check bar would mislead.
           * The printed page has its own copy of both (`rail-full-size-sheet.ts`), always at true size. */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surf-line-faint pb-3 max-shell:hidden">
            <p className="max-w-md text-sm text-surf-ink-muted max-shell:hidden">
              {"This assumes a standard screen at 100% zoom — check it against the bar below."}
            </p>
            <div className="max-shell:hidden">
              <div className="flex flex-none flex-col items-center gap-1">
                {/* Drawn as SVG paint (a `<rect fill>`), not a painted-on background colour: the plain, foreground-ink way
                 * to draw a bar a shaper measures with a ruler. */}
                <svg
                  data-actual-size-box="check-bar"
                  ref={measureRef}
                  className="block h-1.5 text-surf-ink"
                  aria-hidden
                  style={{ width: `${checkBarWidthIn * pxPerInch}px` }}
                >
                  <rect x="0" y="0" width="100%" height="100%" rx="3" ry="3" fill="currentColor" />
                </svg>
                <span className="text-xs text-surf-ink-muted">Check bar: {formatCalibrationMark(CHECK_BAR_MM, system)}</span>
              </div>
            </div>
          </div>

          {/* Phone only (D-13): the drawing is not true size here — no ruler check applies, so
           * neither the check bar above nor the drawing below claim to be one. One line instead,
           * naming what a shaper can still do: print it — the PDF is true size, in the iPhone Home-Screen
           * app too. While Print is padlocked the line stops after the first half (Phase 27, D-23): a shaper is never told
           * to tap a padlocked button. No width variant needed here — the <p> itself is already phone-only. */}
          <p className="hidden text-sm text-surf-ink-muted max-shell:block">
            {railLock === "padlock" ? LOCK_COPY.lockedRailCaption : "Shown smaller than actual size — tap Print for the full-sized rail."}
          </p>

          <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-auto py-3">
            {/* True size on a desktop screen (D-13's kept case): explicit CSS pixels from the measured px-per-inch,
             * unchanged from Phase 8. On a phone screen the same box is shrunk to fit the dialog's own width instead
             * — a true-size view there would misrepresent a size no shaper is measuring against — via `max-shell:`
             * overrides on this wrapper alone; the plot inside still renders through the same RailSectionPlot,
             * fitted to whichever width this wrapper resolves to. */}
            <div
              data-actual-size-box="plot"
              className="max-shell:!h-auto max-shell:!w-full"
              style={{ width: `${plotWidthIn * pxPerInch}px`, height: `${plotHeightIn * pxPerInch}px` }}
            >
              <RailSectionPlot
                sectionKey={activeSection}
                output={output}
                xAxisMin={sharedXAxisMin}
                fit="width"
                finishedRail={finishedRail}
                ghostBands={ghostBands}
              />
            </div>

            {legend.length > 0 && (
              <div className="flex flex-none flex-wrap items-center justify-center gap-x-6 gap-y-2">
                {legend.map((entry) => (
                  <span key={entry.label} className="flex items-center gap-1.5 text-[10px] text-surf-ink-muted">
                    <RailKeySwatch entry={entry} />
                    {entry.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </TabbedPanel>

        <DialogFooter className="sm:justify-between">
          {/* The Fit-to-page note comes first, then the Print button. The footer is column-reverse under 640 dots, so on a phone
           * the button draws on top and the note under it. The note still applies: the PDF is true size only if it is printed at
           * 100% / Actual Size. A failed print says so in one short line under it. */}
          <div className="flex flex-col gap-2">
            <p className="text-sm text-surf-ink-muted">
              {"In your print dialog, turn off 'Fit to page' — scaling to fit would break the true size."}
            </p>
            {failed && (
              <p role="alert" className="text-sm text-surf-ink-muted">
                {failed}
              </p>
            )}
          </div>
          {railLock === "padlock" ? (
            // Locked: the same button in the same place, with a small padlock. Not disabled and not dimmed: a shaper can
            // always press it to learn what it comes with.
            <LockedNote note={lockedNote(PRINT_LABEL, "full-size-printing")} align="end">
              <Button type="button" aria-label={lockedName(PRINT_LABEL, "full-size-printing")} title="" onClick={print} className={PRINT_BUTTON_CLASS}>
                <PadlockInline />
                {PRINT_LABEL}
              </Button>
            </LockedNote>
          ) : (
            <Button type="button" disabled={preparing} onClick={print} className={PRINT_BUTTON_CLASS}>
              {preparing ? "Preparing…" : PRINT_LABEL}
            </Button>
          )}
        </DialogFooter>
        {/* Both windows live inside this view, so Escape closes the one on top alone and the full-sized rail stays open. */}
        {railLock === "padlock" && <PlanLockDialog subject="full-size-rail" open={lockWindowOpen} onOpenChange={setLockWindowOpen} />}
        {needsAccount && <PrintAccountDialog open={accountWindowOpen} onOpenChange={setAccountWindowOpen} />}
      </DialogContent>
    </Dialog>
  );
}
