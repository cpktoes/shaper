"use client";

/**
 * The printed order form's own pages, stacked on the desk colour, with a `Print PDF` button under them.
 *
 * What is drawn here is the page description (`buildOrderFormSheets`) as SVG — the very list the PDF is drawn from — so the
 * screen shows exactly what prints. Today's SUMMARY still shows its own HTML sheets; for now these pages are reached from the
 * temporary preview page (`/design/summary/pdf-pages`) beside it.
 *
 * Printing: `openPrintTab` runs inside the tap (an iPhone blocks a tab opened later), the label reads `Preparing…` while the
 * fonts load and the PDF is built, and then `printOrderFormPdf` hands the PDF to the print path. If anything fails the tab it
 * opened is closed and one short sentence says so.
 */
import { useMemo, useState } from "react";
import { buildOrderFormSheets } from "@/components/print-sheets/order-form-sheets";
import { printOrderFormPdf } from "@/components/print-sheets/print-order-form";
import { SheetPageSvg } from "@/components/print-sheets/sheet-page-svg";
import { openPrintTab } from "@/components/template/print-pdf";
import { Button } from "@/components/ui/button";
import { useOrderFormSheetInput } from "./use-order-form-sheet-input";

export function OrderFormPages() {
  const input = useOrderFormSheetInput();
  const doc = useMemo(() => buildOrderFormSheets(input), [input]);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function print() {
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
      data-order-form-pages
      className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto bg-surf-ground px-6 py-8"
    >
      <div className="flex w-full max-w-[880px] flex-none flex-col gap-8">
        {doc.pages.map((page, index) => (
          <SheetPageSvg key={page.label} page={page} pageIndex={index} />
        ))}
      </div>
      <div className="mt-4 flex flex-none flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          data-lock-exempt
          data-print-pdf-button
          disabled={preparing}
          onClick={print}
          className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
        >
          {preparing ? "Preparing…" : "Print PDF"}
        </Button>
        {failed && (
          <span role="alert" className="text-xs text-surf-ink-muted">
            {failed}
          </span>
        )}
      </div>
    </div>
  );
}
