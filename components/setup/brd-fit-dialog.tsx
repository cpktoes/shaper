"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { BAND_PAD, CAPTION_CLASS, FOOTER_BUTTON_CLASS, PRIMARY_CLASS } from "@/components/3d/brd-preview-dialog";
import { lockedName, lockedNote } from "@/components/locks/lock-copy";
import { LockedNote, PadlockInline } from "@/components/locks/padlock";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { PrintAccountDialog } from "@/components/locks/print-account-dialog";
import { useLock, usePrintNeedsAccount } from "@/components/locks/use-lock";
import { BrdBlankSuggestions, useBrdBlankWords } from "@/components/setup/brd-blank-suggestions";
import { THREE_D_COPY } from "@/components/3d/three-d-copy";
import { HeightPicker } from "@/components/bottom/bottom-section";
import { railLineProps } from "@/components/bottom/side-profile-key";
import { FULL_SCREEN_CLASS, LARGE_DIALOG_CLASS } from "@/components/rocker/blank-picker-dialog";
import { openPrintTab } from "@/components/template/print-pdf";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useUnits } from "@/components/units-provider";
import { useSvgClientSize } from "@/components/viewer/callout-primitives";
import { BRD_PREVIEW_SIDE_HEIGHT } from "@/lib/export/brd-preview";
import {
  BRD_FIT_COPY,
  brdBottomFrames,
  brdBottomRows,
  brdFitFrames,
  brdFitSheet,
  brdRailFrames,
  brdRailRows,
  type BrdFitBottomBlock,
  type BrdFitLook,
  type BrdFitFinsBlock,
  type BrdFitRailsBlock,
  type BrdFitTable,
} from "@/lib/export/brd-fit-preview";
import { sectionHeightLabel, type SectionHeight } from "@/lib/geometry/bottom-draw";
import { keepFiguresTogether } from "@/lib/geometry/keep-figures-together";
import { cn } from "@/lib/utils";

export interface BrdFitDialogProps {
  /** The file as read and our closest fit to it; null while the dialog is closed. */
  look: BrdFitLook | null;
  /** The picked file's name, shown as plain text (never as HTML). */
  fileName: string;
  onOpenChange: (open: boolean) => void;
  /** Open as a Board: opens our closest fit as a new board and closes this preview. Null when the fit can't open (no button). */
  onOpenBoard: (() => void) | null;
  /** The Open a board file… button: focus goes back to it when the dialog closes. */
  finalFocus: RefObject<HTMLButtonElement | null>;
}

const pointsOf = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => `${x},${y}`).join(" ");

/**
 * The closest-fit preview of a `.brd` file (quick 261113-d9b, the founder's ruling R1; extended by quick 261113-et0, E1-E3):
 * the file in solid ink, our closest fit dashed over it, how close that gets, the widths, rocker and thickness at our five
 * stations beside the file's own, and the settings that make the fit. Three ways out, in the footer: Print Overview (a
 * one-page sheet to keep beside the opened board; the preview stays open), Open as a Board (our fit as a new, unsaved board,
 * the setup screen asking its usual question first when a board is in progress) and Close, which changes nothing. Escape and
 * the backdrop close it too. `lib/export/brd-fit-preview.ts` works every shape, word and table out, once, in `brdFitSheet`,
 * which the printed page reads too; this only paints them, in the Board file preview's own family (same bands, same tokens,
 * same nose-left drawing). The PDF library loads only when Print Overview is pressed. Under the rocker table sits the SUGGESTED
 * BLANKS block (quick 261113-gwo): one blank from each maker the shaper shows, its rocker closest to the file's, fetched and
 * worked out only while this preview is open (`brd-blank-suggestions.tsx`); a suggestion only, Open as a Board still opens the
 * fit with no blank picked. Under that sits the BOTTOM block (quick 261113-gwr): three of the file's cross-sections with our
 * fitted bottom dashed over each (their own Height pick, opening at x4), and a Nose / Centre / Tail table of what the file
 * measures at each, the cut and depth we fitted, and its sliders. Open as a Board opens with those cuts on BOTTOM. Under that
 * sits the RAILS block (quick 261113-kvo): the same three cross-sections with the rail drawn, the file's solid and ours dashed,
 * under their own Height pick (opening at true height; quick 261114-vyl), and a table of the fitted RAILS settings in RAILS' own
 * words; Open as a Board opens with those rails on RAILS.
 *
 * Phase 27 (D-06, D-07, D-08): once charging starts, opening a .brd as a board comes with a paid plan. The preview itself
 * stays free for everyone: the file opens, every drawing and table shows, Print Overview and Close work. Only Open as a
 * Board changes, and only for a shaper whose plan lacks it: it keeps its place and its look, gains a small padlock, and a
 * press opens the lock window (which names the plan and leads to the pricing page) instead of opening the board. It is
 * never greyed and never blocked. With the go-live switch off or at interim, and for a shaper whose record could not be
 * read, the button is exactly as it has always been.
 *
 * Print Overview has no padlock on any plan: the Overview is free. Its one rule (D-12) is that, once charging starts, a
 * visitor is asked for a free account first: the press opens the small "Printing is free with an account" window and
 * opens no tab and makes no file. Anyone signed in, and everyone while the switch is off or at interim, prints as always.
 */
export function BrdFitDialog({ look, fileName, onOpenBoard, onOpenChange, finalFocus }: BrdFitDialogProps) {
  return (
    <Dialog open={look !== null} onOpenChange={onOpenChange}>
      <DialogContent
        data-brd-fit
        showCloseButton={false}
        finalFocus={finalFocus}
        // Focus starts on Close, in the pinned footer: starting on the first control in the scrolling body would scroll the
        // drawings out from under the header on a short screen.
        initialFocus={() => document.querySelector<HTMLElement>("[data-brd-fit-close]")}
        className={cn(LARGE_DIALOG_CLASS, FULL_SCREEN_CLASS)}
      >
        {look && <FitBody look={look} fileName={fileName} onOpenBoard={onOpenBoard} />}
      </DialogContent>
    </Dialog>
  );
}

function FitBody({ look, fileName, onOpenBoard }: { look: BrdFitLook; fileName: string; onOpenBoard: (() => void) | null }) {
  const { system } = useUnits();
  const topRef = useRef<SVGSVGElement>(null);
  const box = useSvgClientSize(topRef);
  // Opens at true height each time (this body remounts); never saved.
  const [height, setHeight] = useState<SectionHeight>(BRD_PREVIEW_SIDE_HEIGHT);
  // The cross-sections have their own Height, opening at x4 as BOTTOM's own section does (D-13); never saved.
  const [sectionHeight, setSectionHeight] = useState<SectionHeight>(4);
  // The RAILS block's cross-sections have their own Height too (quick 261114-vyl), opening at true height as the block always drew; never saved.
  const [railHeight, setRailHeight] = useState<SectionHeight>(1);
  const sheet = useMemo(() => brdFitSheet(look, fileName, system), [look, fileName, system]);
  const blanks = useBrdBlankWords(look, system);
  const [preparing, setPreparing] = useState(false);
  const [printProblem, setPrintProblem] = useState(false);
  const preparingRef = useRef(false);
  // Is opening a .brd as a board locked for this shaper? `padlock` only once charging starts and their plan lacks it.
  const openLock = useLock("brd-open");
  const [lockWindowOpen, setLockWindowOpen] = useState(false);
  // Print Overview is free on every plan, so it has no padlock. Once charging starts a visitor is asked for a free
  // account first (Phase 27, D-12); today, and for anyone signed in, this is false and the button prints as always.
  const needsAccount = usePrintNeedsAccount();
  const [accountWindowOpen, setAccountWindowOpen] = useState(false);
  // A window whose reason has gone (the visitor signed in, or the shaper's plan now has the feature) is closed for good,
  // so it can never come back on its own later.
  if (lockWindowOpen && openLock !== "padlock") setLockWindowOpen(false);
  if (accountWindowOpen && !needsAccount) setAccountWindowOpen(false);
  // Nothing is drawn until the column is measured, so the server and the first client paint agree.
  const frames = useMemo(() => (box.width > 0 ? brdFitFrames(look, box.width, height) : null), [look, box.width, height]);
  const sections = useMemo(() => brdBottomFrames(brdBottomRows(look), sectionHeight), [look, sectionHeight]);
  const railDrawings = useMemo(() => brdRailFrames(brdRailRows(look), look, railHeight), [look, railHeight]);
  const c = BRD_FIT_COPY;

  /** Print Overview: the sheet the screen is painted from, on paper (a tab to print from on an iPhone, a download on Android). */
  const handlePrint = () => {
    // Before anything is started and before a tab is opened: a visitor is shown the account window, and nothing prints.
    if (needsAccount) {
      setAccountWindowOpen(true);
      return;
    }
    if (preparingRef.current) return;
    preparingRef.current = true;
    setPreparing(true);
    setPrintProblem(false);
    // On a finger the PDF opens in a new tab to print from, and that tab has to open inside the tap itself or the browser
    // blocks it. On a mouse or trackpad nothing opens (`print-pdf.ts`).
    const tab = openPrintTab();
    // One tick later so "Preparing…" paints; the PDF library is fetched only now, so the home page doesn't carry it.
    window.setTimeout(() => {
      void (async () => {
        try {
          const { printBrdOverviewPdf } = await import("@/components/template/build-brd-overview-pdf");
          // The suggested blanks print once they are worked out; asked for a second early, the page goes without the block.
          printBrdOverviewPdf({ look, sheet, fileName, height, sectionHeight, railHeight, blanks: blanks.status === "loading" ? null : blanks }, tab);
        } catch {
          tab?.close();
          setPrintProblem(true);
        } finally {
          preparingRef.current = false;
          setPreparing(false);
        }
      })();
    }, 0);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex-none border-b border-surf-line-faint", BAND_PAD)}>
        <DialogTitle className="text-sm font-extrabold tracking-architectural text-surf-ink uppercase">{sheet.title}</DialogTitle>
        <DialogDescription className="text-xs text-surf-ink-muted">{c.description}</DialogDescription>
        <p data-brd-fit-from className="text-xs text-surf-ink-muted">
          {sheet.from}
        </p>
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto", BAND_PAD)} data-brd-fit-body>
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3 [@media(max-height:500px)]:max-w-[560px]">
          <div>
            <div className={cn(CAPTION_CLASS, "mb-1")}>{THREE_D_COPY.previewTopView}</div>
            <svg
              ref={topRef}
              data-brd-fit-top
              role="img"
              aria-label={c.topName}
              viewBox={frames ? `0 0 ${frames.width} ${frames.top.height}` : undefined}
              className="block w-full"
              style={{ height: frames ? frames.top.height : 0 }}
            >
              {frames && (
                <>
                  <polygon data-brd-fit-line="file" points={pointsOf(frames.top.file)} fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1} />
                  <line
                    x1={frames.top.stringer.x1}
                    x2={frames.top.stringer.x2}
                    y1={frames.top.stringer.y}
                    y2={frames.top.stringer.y}
                    stroke="var(--outline-station-line)"
                    strokeWidth={1}
                    strokeDasharray="var(--outline-stringer-dash)"
                  />
                  <polygon data-brd-fit-line="fit" points={pointsOf(frames.top.fit)} fill="none" {...railLineProps(1)} />
                  {frames.top.fins.file.map(([a, b], k) => (
                    <line key={`file-${k}`} data-brd-fit-fin="file" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--outline-ink)" strokeWidth={1.8} strokeLinecap="round" />
                  ))}
                  {frames.top.fins.fit.map(([a, b], k) => (
                    <line key={`fit-${k}`} data-brd-fit-fin="fit" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} fill="none" {...railLineProps(1)} />
                  ))}
                </>
              )}
            </svg>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className={CAPTION_CLASS} data-brd-fit-side-caption>
                {THREE_D_COPY.previewSideViewAt(sectionHeightLabel({ heightAsked: height, heightDrawn: height }))}
              </div>
              <div data-brd-fit-height>
                <HeightPicker height={height} onHeight={setHeight} which="side" />
              </div>
            </div>
            <svg
              data-brd-fit-side
              data-brd-fit-side-height={height}
              role="img"
              aria-label={c.sideName}
              viewBox={frames ? `0 0 ${frames.width} ${frames.side.height}` : undefined}
              className="block w-full"
              style={{ height: frames ? frames.side.height : 0 }}
            >
              {frames && (
                <>
                  <polygon data-brd-fit-line="file" points={pointsOf(frames.side.file)} fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1} />
                  <polyline data-brd-fit-line="fit-bottom" points={pointsOf(frames.side.fitBottom)} fill="none" {...railLineProps(1)} />
                  <polyline data-brd-fit-line="fit-deck" points={pointsOf(frames.side.fitDeck)} fill="none" {...railLineProps(1)} />
                </>
              )}
            </svg>
            <div data-brd-fit-key className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-surf-ink-muted">
              <KeyEntry dashed={false} word={c.keyFile} />
              <KeyEntry dashed word={c.keyOurs} />
            </div>
          </div>

          <p data-brd-fit-size className="text-xs text-surf-ink">
            {sheet.size}
          </p>

          <div className="flex flex-col gap-1">
            <div className={CAPTION_CLASS}>{c.howClose}</div>
            <p data-brd-fit-close-outline className="text-xs text-surf-ink">
              {sheet.closeness.outline}
            </p>
            <p data-brd-fit-close-rocker className="text-xs text-surf-ink">
              {sheet.closeness.rocker}
            </p>
            <p data-brd-fit-close-thickness className="text-xs text-surf-ink">
              {sheet.closeness.thickness}
            </p>
            {sheet.closeness.bottom !== null && (
              <p data-brd-fit-close-bottom className="text-xs text-surf-ink">
                {sheet.closeness.bottom}
              </p>
            )}
            {sheet.closeness.rails !== null && (
              <p data-brd-fit-close-rails className="text-xs text-surf-ink">
                {keepFiguresTogether(sheet.closeness.rails)}
              </p>
            )}
            {sheet.closeness.fins !== null && (
              <p data-brd-fit-close-fins className="text-xs text-surf-ink">
                {keepFiguresTogether(sheet.closeness.fins)}
              </p>
            )}
            {sheet.wings.map((words, k) => (
              <p key={k} data-brd-fit-wing={k + 1} className="text-xs text-surf-ink">
                {keepFiguresTogether(words)}
              </p>
            ))}
            <p data-brd-fit-tips className="text-xs text-surf-ink-muted">
              {sheet.tipsNote}
            </p>
          </div>

          <div data-brd-fit-tables className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-4">
            {sheet.tables.map((table) => (
              <FitTable key={table.kind} table={table} />
            ))}
          </div>
          <div className="flex flex-col gap-1">
            <p data-brd-fit-rocker-use className="text-xs text-surf-ink-muted">
              {sheet.rockerUse}
            </p>
            {sheet.pointNotes.map((note) => (
              <p key={note} data-brd-fit-point-note className="text-xs text-surf-ink-muted">
                {note}
              </p>
            ))}
            <p data-brd-fit-rocker-lines className="text-xs text-surf-ink-muted">
              {sheet.rockerLines}
            </p>
            {sheet.stringerNote !== null && (
              <p data-brd-fit-stringer-note className="text-xs text-surf-ink-muted">
                {sheet.stringerNote}
              </p>
            )}
          </div>

          <BrdBlankSuggestions words={blanks} />

          <BottomBlock block={sheet.bottom} sections={sections} sectionHeight={sectionHeight} onSectionHeight={setSectionHeight} />

          <RailsBlock block={sheet.rails} drawings={railDrawings} height={railHeight} onHeight={setRailHeight} />

          {sheet.fins !== null && <FinsBlock block={sheet.fins} />}

          <div className="flex flex-col gap-1">
            <div className={CAPTION_CLASS}>{c.controls}</div>
            <div data-brd-fit-controls className="flex flex-col gap-1 text-xs text-surf-ink">
              <p data-brd-fit-control="outline">{sheet.controls.outline}</p>
              <p data-brd-fit-control="nose">{sheet.controls.nose}</p>
              <p data-brd-fit-control="tail">{sheet.controls.tail}</p>
              <p data-brd-fit-control="rocker">{sheet.controls.rocker}</p>
              <p data-brd-fit-control="thickness">{sheet.controls.thickness}</p>
              {sheet.controls.bottom !== null && <p data-brd-fit-control="bottom">{sheet.controls.bottom}</p>}
              {sheet.controls.rails !== null && <p data-brd-fit-control="rails">{keepFiguresTogether(sheet.controls.rails)}</p>}
              {sheet.controls.fins !== null && <p data-brd-fit-control="fins">{keepFiguresTogether(sheet.controls.fins)}</p>}
            </div>
          </div>

          <p data-brd-fit-not-read className="text-xs text-surf-ink-muted">
            {sheet.notRead}
          </p>
        </div>
      </div>

      <div className={cn("flex flex-none flex-col gap-1 border-t border-surf-line-faint", BAND_PAD)}>
        {printProblem && (
          <p data-brd-fit-print-problem role="status" className="text-xs text-surf-warning-ink">
            {c.printProblem}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            data-lock-exempt
            data-brd-fit-print
            disabled={preparing}
            onClick={handlePrint}
            className={FOOTER_BUTTON_CLASS}
          >
            {preparing ? c.printing : c.print}
          </Button>
          {onOpenBoard && openLock === "padlock" && (
            // Locked (D-06): the same button in the same place, with a small padlock. A press opens the lock window and
            // never the board. Not disabled and not dimmed: a shaper can always press it to learn what it comes with.
            <LockedNote note={lockedNote(c.openBoard, "brd-open")} align="end">
              <Button
                type="button"
                variant="outline"
                data-lock-exempt
                data-brd-fit-open
                aria-label={lockedName(c.openBoard, "brd-open")}
                title=""
                onClick={() => setLockWindowOpen(true)}
                className={cn(FOOTER_BUTTON_CLASS, PRIMARY_CLASS)}
              >
                <PadlockInline />
                {c.openBoard}
              </Button>
            </LockedNote>
          )}
          {onOpenBoard && openLock !== "padlock" && (
            <Button
              type="button"
              variant="outline"
              data-lock-exempt
              data-brd-fit-open
              onClick={onOpenBoard}
              className={cn(FOOTER_BUTTON_CLASS, PRIMARY_CLASS)}
            >
              {c.openBoard}
            </Button>
          )}
          <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-brd-fit-close className={FOOTER_BUTTON_CLASS} />}>
            {c.close}
          </DialogClose>
        </div>
      </div>
      {/* The lock window lives inside this preview, so Escape closes it alone and the preview stays open under it. */}
      {openLock === "padlock" && <PlanLockDialog subject="brd-open" open={lockWindowOpen} onOpenChange={setLockWindowOpen} />}
      {needsAccount && <PrintAccountDialog open={accountWindowOpen} onOpenChange={setAccountWindowOpen} />}
    </div>
  );
}

/**
 * The BOTTOM block: its caption, then (when the file's bottom was read) the cross-sections with their own Height pick and the
 * Nose / Centre / Tail table, or the one line saying it could not be read. Every word is the sheet's own; the drawings are
 * `brdBottomFrames`'. Strokes keep their screen width however the drawing is scaled.
 */
function BottomBlock({
  block,
  sections,
  sectionHeight,
  onSectionHeight,
}: {
  block: BrdFitBottomBlock;
  sections: ReturnType<typeof brdBottomFrames>;
  sectionHeight: SectionHeight;
  onSectionHeight: (height: SectionHeight) => void;
}) {
  if (!block.read) {
    return (
      <div data-brd-fit-bottom className="flex flex-col gap-1">
        <div className={CAPTION_CLASS}>{block.caption}</div>
        <p data-brd-fit-bottom-unread className="text-xs text-surf-ink-muted">
          {block.line}
        </p>
      </div>
    );
  }
  return (
    <div data-brd-fit-bottom className="flex flex-col gap-2">
      <div className={CAPTION_CLASS}>{block.caption}</div>
      {sections.drawings.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <div className={CAPTION_CLASS} data-brd-fit-sections-caption>
              {BRD_FIT_COPY.bottomSectionsCaption(sectionHeightLabel(sections))}
            </div>
            <div data-brd-fit-section-height>
              <HeightPicker height={sectionHeight} onHeight={onSectionHeight} which="section" />
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-3">
            {sections.drawings.map((drawing) => {
              const column = block.columns.find((col) => col.key === drawing.key);
              return (
                <figure key={drawing.key} data-brd-fit-section={drawing.key} className="m-0 flex flex-col gap-0.5">
                  {/* The captions sit at the bottom of their row, so the three drawings stand level however a caption wraps. */}
                  <figcaption data-brd-fit-section-caption className="flex flex-1 items-end text-[10px] font-bold tracking-architectural text-surf-ink-muted uppercase">
                    {column?.drawingCaption}
                  </figcaption>
                  <svg role="img" aria-label={column?.drawingCaption ?? ""} viewBox={`0 0 ${sections.width} ${sections.height}`} className="block h-auto w-full">
                    <line
                      x1={drawing.straightedge.x1}
                      x2={drawing.straightedge.x2}
                      y1={drawing.straightedge.y}
                      y2={drawing.straightedge.y}
                      stroke="var(--outline-station-line)"
                      strokeWidth={1}
                      strokeDasharray="var(--outline-stringer-dash)"
                      vectorEffect="non-scaling-stroke"
                    />
                    <line
                      x1={drawing.stringer.x}
                      x2={drawing.stringer.x}
                      y1={drawing.stringer.y1}
                      y2={drawing.stringer.y2}
                      stroke="var(--outline-station-line)"
                      strokeWidth={1}
                      strokeDasharray="var(--outline-stringer-dash)"
                      vectorEffect="non-scaling-stroke"
                    />
                    <polyline data-brd-fit-line="file" points={pointsOf(drawing.file)} fill="none" stroke="var(--outline-ink)" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
                    <polyline data-brd-fit-line="fit" points={pointsOf(drawing.fit)} fill="none" {...railLineProps(1)} vectorEffect="non-scaling-stroke" />
                  </svg>
                </figure>
              );
            })}
          </div>
        </div>
      )}
      <table data-brd-fit-bottom-table className="w-full table-fixed border-collapse text-xs text-surf-ink">
        <thead>
          <tr className="border-b border-surf-line-faint">
            <td className="w-[22%]" />
            {block.columns.map((col) => (
              <th key={col.key} scope="col" className="px-1 py-0.5 text-left font-semibold">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.key} data-brd-fit-bottom-row={row.key} className="align-top">
              <th scope="row" className="py-0.5 pr-1 text-left font-normal text-surf-ink-muted">
                {row.label}
              </th>
              {row.cells.map((text, i) => (
                <td key={block.columns[i].key} data-brd-fit-cell={block.columns[i].key} className="px-1 py-0.5 tabular-nums">
                  {text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {block.notes.map((note) => (
        <p key={note} data-brd-fit-bottom-note className="text-xs text-surf-ink-muted">
          {note}
        </p>
      ))}
    </div>
  );
}

/**
 * The RAILS block (quick 261113-kvo), in the BOTTOM block's family: its caption, the three cross-sections with the file's rail
 * solid and ours dashed (the rail at the right, the stringer toward the left) under their own Height pick — BOTTOM's buttons,
 * opening at true height, so a small rail can be opened up to read (quick 261114-vyl, the founder 2026-11-14) — and the Nose /
 * Centre / Tail table of the fitted settings in RAILS' own words and how close. Every word is the sheet's own but the drawings'
 * caption, which says the Height the frames were drawn at; the drawings are `brdRailFrames`'.
 */
function RailsBlock({
  block,
  drawings,
  height,
  onHeight,
}: {
  block: BrdFitRailsBlock;
  drawings: ReturnType<typeof brdRailFrames>;
  height: SectionHeight;
  onHeight: (height: SectionHeight) => void;
}) {
  if (!block.read) {
    return (
      <div data-brd-fit-rails className="flex flex-col gap-1">
        <div className={CAPTION_CLASS}>{block.caption}</div>
        <p data-brd-fit-rails-unread className="text-xs text-surf-ink-muted">
          {block.line}
        </p>
      </div>
    );
  }
  return (
    <div data-brd-fit-rails className="flex flex-col gap-2">
      <div className={CAPTION_CLASS}>{block.caption}</div>
      {drawings.drawings.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <div className={CAPTION_CLASS} data-brd-fit-rail-sections-caption>
              {BRD_FIT_COPY.railSectionsCaption(sectionHeightLabel(drawings))}
            </div>
            <div data-brd-fit-rail-height>
              <HeightPicker height={height} onHeight={onHeight} which="section" />
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-3">
            {drawings.drawings.map((drawing) => {
              const column = block.columns.find((col) => col.key === drawing.key);
              return (
                <figure key={drawing.key} data-brd-fit-rail-section={drawing.key} className="m-0 flex flex-col gap-0.5">
                  <figcaption data-brd-fit-rail-section-caption className="flex flex-1 items-end text-[10px] font-bold tracking-architectural text-surf-ink-muted uppercase">
                    {keepFiguresTogether(column?.drawingCaption ?? "")}
                  </figcaption>
                  <svg role="img" aria-label={column?.drawingCaption ?? ""} viewBox={`0 0 ${drawings.width} ${drawings.height}`} className="block h-auto w-full">
                    <line
                      x1={drawing.bottomLine.x1}
                      x2={drawing.bottomLine.x2}
                      y1={drawing.bottomLine.y}
                      y2={drawing.bottomLine.y}
                      stroke="var(--outline-station-line)"
                      strokeWidth={1}
                      strokeDasharray="var(--outline-stringer-dash)"
                      vectorEffect="non-scaling-stroke"
                    />
                    <polyline data-brd-fit-line="file" points={pointsOf(drawing.file)} fill="none" stroke="var(--outline-ink)" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
                    <polyline data-brd-fit-line="fit" points={pointsOf(drawing.fit)} fill="none" {...railLineProps(1)} vectorEffect="non-scaling-stroke" />
                  </svg>
                </figure>
              );
            })}
          </div>
        </div>
      )}
      <table data-brd-fit-rails-table className="w-full table-fixed border-collapse text-xs text-surf-ink">
        <thead>
          <tr className="border-b border-surf-line-faint">
            <td className="w-[22%]" />
            {block.columns.map((col) => (
              <th key={col.key} scope="col" className="px-1 py-0.5 text-left font-semibold">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.key} data-brd-fit-rails-row={row.key} className="align-top">
              <th scope="row" className="py-0.5 pr-1 text-left font-normal text-surf-ink-muted">
                {row.label}
              </th>
              {row.cells.map((text, i) => (
                <td key={block.columns[i].key} data-brd-fit-cell={block.columns[i].key} className="px-1 py-0.5 tabular-nums">
                  {/* A figure and its unit, or a whole number and its fraction, never split across two lines. */}
                  {keepFiguresTogether(text)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {block.notes.map((note) => (
        <p key={note} data-brd-fit-rails-note className="text-xs text-surf-ink-muted">
          {note}
        </p>
      ))}
    </div>
  );
}

/** One swatch of the key: a short line in the drawing's own stroke, then what it is (like `SideProfileKey`'s entries). */
/** The FINS block (quick 261113-qyz): the file's fins beside ours as marks, then what stopped short and what the file did not say. */
function FinsBlock({ block }: { block: BrdFitFinsBlock }) {
  return (
    <div data-brd-fit-fins className="flex flex-col gap-2">
      <div className={CAPTION_CLASS}>{block.caption}</div>
      <table data-brd-fit-fins-table className="w-full border-collapse text-xs text-surf-ink">
        <thead>
          <tr className="border-b border-surf-line-faint">
            <td />
            <th scope="col" className="px-1 py-0.5 text-right font-semibold">
              {BRD_FIT_COPY.columnFile}
            </th>
            <th scope="col" className="px-1 py-0.5 text-right font-semibold">
              {BRD_FIT_COPY.columnFit}
            </th>
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row.key} data-brd-fit-fins-row={row.key}>
              <th scope="row" className="py-0.5 pr-1 text-left font-normal text-surf-ink-muted">
                {row.label}
              </th>
              <td data-brd-fit-cell="file" className="px-1 py-0.5 text-right tabular-nums">
                {keepFiguresTogether(row.file)}
              </td>
              <td data-brd-fit-cell="fit" className="px-1 py-0.5 text-right tabular-nums">
                {keepFiguresTogether(row.fit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {block.notes.map((note) => (
        <p key={note} data-brd-fit-fins-note className="text-xs text-surf-ink-muted">
          {keepFiguresTogether(note)}
        </p>
      ))}
    </div>
  );
}

function KeyEntry({ dashed, word }: { dashed: boolean; word: string }) {
  return (
    <div data-brd-fit-key-entry={dashed ? "fit" : "file"} className="flex items-center gap-1.5">
      <svg aria-hidden width={24} height={6} viewBox="0 0 24 6" className="flex-none">
        <line x1={0} x2={24} y1={3} y2={3} {...(dashed ? railLineProps(1) : { stroke: "var(--outline-ink)", strokeWidth: 1.1 })} />
      </svg>
      <span>{word}</span>
    </div>
  );
}

/** One table of the sheet: the file's figure and ours at each row, the figures right-aligned. */
function FitTable({ table }: { table: BrdFitTable }) {
  return (
    <table data-brd-fit-table={table.kind} className="w-full border-collapse text-xs text-surf-ink">
      <caption className={cn(CAPTION_CLASS, "mb-1 text-left")}>{table.caption}</caption>
      <thead>
        <tr className="border-b border-surf-line-faint">
          <td />
          <th scope="col" className="px-1 py-0.5 text-right font-semibold">
            {BRD_FIT_COPY.columnFile}
          </th>
          <th scope="col" className="px-1 py-0.5 text-right font-semibold">
            {BRD_FIT_COPY.columnFit}
          </th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row.key} data-brd-fit-row={row.key}>
            <th scope="row" className="py-0.5 pr-1 text-left font-normal text-surf-ink-muted">
              {row.label}
            </th>
            <td data-brd-fit-cell="file" className="px-1 py-0.5 text-right tabular-nums">
              {row.file}
            </td>
            <td data-brd-fit-cell="fit" className="px-1 py-0.5 text-right tabular-nums">
              {row.fit}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
