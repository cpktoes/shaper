"use client";

/**
 * The Summary screen: the order form's own pages, stacked one under the other on the desk colour, with the print controls
 * beneath them (quick 261202-v6c, plan 07).
 *
 * What is drawn here is the page description (`buildOrderFormSheets`) as SVG — the very list the PDF is drawn from — so the
 * screen shows exactly what prints: the same pages, the same count, in full ink on a locked board. Each page is as wide as the
 * screen up to the 880-dot design width, so an upright phone shows whole pages with no sideways scroll. The pages are
 * pictures: nothing on them can be pressed or typed into. The board's name is typed into the Board Name box among the controls
 * instead, and the printed sheet shows what it says.
 *
 * Printing: `openPrintTab` runs inside the tap (an iPhone blocks a tab opened later), the label reads `Preparing…` while the
 * fonts load and the PDF is built, and then `printOrderFormPdf` hands the PDF to the app's one print path
 * (`components/template/print-pdf.ts`): a print window on a computer, a tab holding the PDF on an iPhone or iPad (a Home
 * Screen web app ignores the browser's own print, which is what this replaced), a download on Android. If anything fails, the
 * tab it opened is closed and one short sentence says so.
 *
 * The order form is free on every plan, so nothing here ever carries a padlock. Once charging starts a visitor is asked for a
 * free account first (Phase 27, D-12): the press opens the small "Printing is free with an account" window and prints nothing.
 *
 * Below the pages, as they were on the old sheets: Print Template, the Include Rail Band Instructions in Print tick (shared
 * with TEMPLATE), the line of what comes off the printer, the nine instruction-line ticks when the instructions are ticked,
 * Back to FINS and the site footer.
 */
import { useMemo, useState } from "react";
import { useDesign } from "@/components/design/design-store";
import { StepNav } from "@/components/design/step-nav";
import { useControlsLocked } from "@/components/design/use-controls-locked";
import { PrintAccountDialog } from "@/components/locks/print-account-dialog";
import { usePrintNeedsAccount } from "@/components/locks/use-lock";
import { usePrintRailInstructions } from "@/components/print-instructions-provider";
import { buildOrderFormSheets } from "@/components/print-sheets/order-form-sheets";
import { BOARD_NAME_PLACEHOLDER, orderFormSheetCount, printHint } from "@/components/print-sheets/order-form-words";
import { printOrderFormPdf } from "@/components/print-sheets/print-order-form";
import { SheetPageSvg } from "@/components/print-sheets/sheet-page-svg";
import { RailLegendTicks } from "@/components/rails/rail-legend-ticks";
import { SiteFooter } from "@/components/site-footer";
import { ExportPreviewDialog } from "@/components/template/export-preview-dialog";
import { openPrintTab } from "@/components/template/print-pdf";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useOrderFormSheetInput } from "./use-order-form-sheet-input";

export function OrderFormPages() {
  const { boardName, setBoardName } = useDesign();
  // A locked board's name is read-only and dimmed on screen; the printed sheet still shows it in full ink.
  const locked = useControlsLocked();
  const input = useOrderFormSheetInput();
  const doc = useMemo(() => buildOrderFormSheets(input), [input]);
  const { included: printRailInstructions, setIncluded: setPrintRailInstructions } = usePrintRailInstructions();
  // How many Bottom Contours sheets the board prints, read off the pages themselves so the line under the buttons can never
  // disagree with the stack above it.
  const bottomSheets = doc.pages.length - orderFormSheetCount(0, printRailInstructions);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // A visitor, once charging has started; false today, before charging starts, and for anyone signed in.
  const needsAccount = usePrintNeedsAccount();
  const [accountWindowOpen, setAccountWindowOpen] = useState(false);
  // The visitor signed in: the window is closed for good, so it can never come back on its own later.
  if (accountWindowOpen && !needsAccount) setAccountWindowOpen(false);

  async function print() {
    // Before a tab is opened or anything is built: a visitor is shown the account window, and nothing prints.
    if (needsAccount) {
      setAccountWindowOpen(true);
      return;
    }
    // Inside the tap itself, before anything is awaited: a finger's tab must be opened here or the browser blocks it.
    const tab = openPrintTab();
    setPreparing(true);
    setFailed(null);
    try {
      await printOrderFormPdf(doc, tab);
    } catch (error) {
      if (tab && !tab.closed) tab.close();
      setFailed(error instanceof Error ? error.message : "The order form could not be printed. Please try again.");
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div
      data-order-form-page
      className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto bg-surf-ground px-6 py-8"
    >
      <div data-order-form-pages className="flex w-full max-w-[880px] flex-none flex-col gap-8">
        {doc.pages.map((page, index) => (
          <SheetPageSvg key={page.label} page={page} pageIndex={index} />
        ))}
      </div>

      {/* Below the pages. Wraps (`flex-wrap`, centred) so a phone-width screen never forces the row's full unbroken width to
          overhang both edges — that overhang, once, made SUMMARY scroll sideways on a phone and hid the Print Order Form
          button half off the left edge. A computer fits the whole row on one line. */}
      <div className="mt-4 flex flex-none flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          data-lock-exempt
          data-print-pdf-button
          disabled={preparing}
          onClick={print}
          className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
        >
          {preparing ? "Preparing…" : "Print Order Form"}
        </Button>
        {needsAccount && <PrintAccountDialog open={accountWindowOpen} onOpenChange={setAccountWindowOpen} />}
        {/* One capability, one name, regardless of entry point — same label as the Template screen's own toolbar button.
            Neutral variant, not the accent-filled treatment Print Order Form carries: the UI spec reserves accent for the
            dialog's own Print button. */}
        <ExportPreviewDialog
          trigger={
            <Button type="button" variant="outline" data-lock-exempt>
              Print Template
            </Button>
          }
        />
        {/* The Board Name box (P-11): the board's name used to be typed straight onto the paper; the pages are pictures now,
            so it is typed here and the printed sheet shows what it says. Read-only and dimmed on a locked board: the lock
            protects the design, and this field is the board's own name on the order. */}
        <label className={cn("flex items-center gap-2 text-xs text-surf-ink-muted", locked && "opacity-40")}>
          Board Name
          <Input
            type="text"
            value={boardName}
            readOnly={locked}
            onChange={(event) => setBoardName(event.target.value)}
            placeholder={BOARD_NAME_PLACEHOLDER}
            className="w-52 bg-surf-panel text-surf-ink"
          />
        </label>
        {/* The mirror: identical label, same preference, beside the button that decides what actually comes off the
            printer — ticking either box updates the other, since both read/write usePrintRailInstructions() alone. */}
        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-surf-ink-muted">
          <Checkbox
            data-lock-exempt
            checked={printRailInstructions}
            onCheckedChange={() => setPrintRailInstructions(!printRailInstructions)}
          />
          Include Rail Band Instructions in Print
        </label>
        <span className="text-xs text-surf-ink-muted">{printHint(printRailInstructions, bottomSheets)}</span>
        {failed && (
          <span role="alert" className="text-xs text-surf-ink-muted">
            {failed}
          </span>
        )}
        {/* These are the RAILS tab's own nine ticks, not a second set — ticking one here changes the instructions page above
            immediately and the INSTRUCTIONS tab too. Gated on the same preference as the page itself: with the box unticked
            there is no instructions page on screen and none on paper, so nine ticks would have nothing to change. One nested
            `w-full` child, not nine more row siblings, so the buttons and hint keep line one on a computer and a phone gets a
            tidy block. */}
        {printRailInstructions && (
          <div className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-surf-ink-muted">
            <span>Lines on the instructions sheet:</span>
            <RailLegendTicks className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1" />
          </div>
        )}
      </div>
      {
        // SUMMARY's Back to FINS, after the print controls, then the site footer, the last thing on the page. `max-w-80` is
        // the widest the controls column's content ever gets on a computer (the 400px sidebar less its 40px padding each
        // side) and this page centres its children, so on a computer both sit centred under the print buttons rather than
        // stretching across the window; on a phone they take nearly the full width. `max-shell:pb-[calc(2.3125rem+...)]`
        // adds 37px plus the home-bar inset to the page's own 32px of bottom padding: 69px plus the inset under the footer
        // on an upright phone, the same room the other screens' controls end with, so the last row scrolls 9px clear of the
        // floating Undo/Redo pair, which sits 16px plus the inset up from the window's bottom corner. The room is padding on
        // this child, never more on the scroller itself (WebKit reads a scroller whose own padding outgrows its window as
        // fully clipped — fast task 144). If the pair's phone position ever moves, this must move together with the design
        // shell's end room.
      }
      <StepNav className="w-full max-w-80" />
      <SiteFooter className="w-full max-w-80 max-shell:pb-[calc(2.3125rem+env(safe-area-inset-bottom))]" />
    </div>
  );
}
