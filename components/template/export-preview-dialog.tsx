"use client";

/**
 * The preview-first print window (D-04): an artifact picker (Overview Sheet vs. Full Sized Template)
 * over shared paper-size/preview chrome, before any PDF bytes exist, then builds the PDF only
 * when "Print" is pressed and hands it to the browser's print window (fast task, 2026-10-15, the
 * founder: "print the output rather than force a download. The user can save to PDF if they want.
 * But everything else on the app prints rather than downloads" — `print-pdf.ts`). It was the
 * "Export Template" window with a "Download PDF" button until then. Shared by both entry points
 * (Template screen toolbar, Summary screen action row, D-03) via the `trigger` prop, so there is
 * exactly one dialog implementation.
 *
 * Post-checkpoint addition (03-04): originally this dialog only ever built the full, true-size
 * tiled template. Modeled on the user's own iShaper reference screenshot, it now opens on an
 * artifact picker — "Overview Sheet" (one page, every input value plus a scaled reference
 * drawing, `build-overview-pdf.ts`) and "Full Sized Template" (the original tape-together tiled
 * template, `build-template-pdf.ts`, unchanged) — so a shaper who just wants the numbers doesn't
 * have to tape sixteen pages together to get them. Full Sized Template stays the default selection: the
 * dialog's pre-existing behavior regresses for nobody who doesn't touch the new picker. "One
 * capability, one name" (D-03) still holds for the Print button itself — one accent-filled
 * action regardless of which artifact is selected, per the UI spec's accent reservation.
 *
 * Quick task 260902-cj5 added a third card, "Paper Saver" (`build-strip-pdf.ts`): the same board
 * as a single-column strip of landscape pages, each one slid sideways onto the curve, printing
 * noticeably fewer sheets than the Full Sized Template's two-column grid for the same board and paper.
 * Full Sized Template is STILL the dialog's default selection — nothing about picking Paper Saver ever
 * runs unless a shaper actively selects that card. The picker's own layout went from a two-up
 * grid to one stacked column (three cards no longer fit two-up without wrapping their titles),
 * and the dialog gained a max-height + scroll so the taller picker can never push the Print
 * button off a laptop-height screen.
 *
 * Phase 20 (D-10, D-12, D-14, D-15, D-19, D-23) added a fourth card, last: "Full Sized Template - One Long
 * Sheet", the half board drawn once, true size, on a single 23"-wide page as long as the board, for a print
 * shop's or plotter's 24" roll (`build-long-sheet-pdf.ts`). It is the one card that does not print: picking it
 * hides the paper-size buttons (the page has one width whatever the home printer takes), draws one tall page
 * in the preview, and turns the accent button into Download PDF, which saves the sheet as a file. It is a
 * premium printout: the tier's answer for the long sheet (`useEntitlements().has("long-sheet")`, the server's
 * hand-off) is the only thing read to decide it.
 * A free, signed-out or lapsed shaper sees the card greyed with one line saying so. Full Sized Template is still the
 * card picked when the window opens.
 *
 * Phase 26 (D-01, D-02, D-04, D-05, D-06, D-09): the sheet is made on the server, never in the page. The window carries
 * no code that can make one, for anyone, and asks the server for nothing until Download PDF is pressed: not when it
 * opens, not when the card is picked, not when the board changes. The tap asks the server (`startProFile`,
 * `components/pro-files/pro-file-delivery.ts`): the board's settings go up, the server checks the shaper's tier and
 * reads their logo itself, and the browser saves the PDF that comes back. The button reads Preparing… until the answer
 * arrives. In the one-tap way that ships the PDF saves and the window closes; in the two-tap fallback the button then
 * reads Save PDF, and that second tap saves it and closes the window. When nothing saves, the window's failure line says
 * why in plain words (`proFileLine`): no connection, too many files this hour, the premium line, or the sheet's own
 * failed line, and pressing again is the retry. The preview is drawn from the template's own layout, as before.
 *
 * Phase 27 (D-08, D-09, D-12, D-15): once charging starts, every card can be picked and previewed by everyone and only
 * the button at the window's foot locks. With the Full Sized Template or the Paper Saver picked, a shaper whose plan has
 * no full-size printing sees Print in its usual place and colour with a small padlock, never greyed, and a press opens
 * the small lock window that names the plan. The Overview Sheet has no padlock on any plan. A visitor is asked for a free
 * account before anything prints or downloads. The paid lock is always asked first, then the account, and both before a
 * print tab is opened or the server is asked. Both small windows are drawn inside this one, so Escape closes the top one
 * alone. With the go-live switch off or at interim the window is exactly as it was, the greyed One Long Sheet included.
 *
 * The One Long Sheet follows the same rule: its card is an ordinary card, its preview (a picture of the page's own
 * geometry, never the file) is free, and Download PDF carries the padlock. That button has its own small handler, which
 * can only open the lock window. A shaper whose record could not be read is never told they lack a plan (D-16): the
 * three printouts print, the long sheet is picked and previewed with no padlock, and Download PDF asks the server, as 3D's
 * buttons do: the server reads the record again and sends the sheet, or the window reads the sheet's own try-again line
 * (the code review's WR-02). In that state `proFiles` is false while the lock rule answers `open`, so `proFiles` alone must
 * never decide a premium line or an ask here: `sheetPreviewFree` and `sheetUnread` are asked first.
 *
 * Reads `useDesign()` itself rather than taking design props — the Summary screen and the
 * Template screen share the same live design store, so no prop threading is needed to reach
 * either screen. The paper pick and the artifact pick are both local `useState`, never
 * design-store fields: view preferences, exactly like `showConstruction`/`orientation` in
 * `outline-editor.tsx`.
 *
 * The dialog's own trigger is rendered through Base UI's `DialogTrigger` `render` prop, which
 * auto-manages `aria-expanded`/`aria-haspopup` on whatever element each screen supplies — that is
 * what lets each entry point style its own "dialog is open" background purely in CSS
 * (`aria-expanded:...`) without this component threading its open state back out.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useBrand } from "@/components/brand-provider";
import { useEntitlements } from "@/components/entitlements-provider";
import { lockedName, lockedNote, lockRefusal, type LockSubject } from "@/components/locks/lock-copy";
import { LockedNote, PadlockInline } from "@/components/locks/padlock";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { PrintAccountDialog } from "@/components/locks/print-account-dialog";
import { useLock, usePrintNeedsAccount } from "@/components/locks/use-lock";
import { useDesign } from "@/components/design/design-store";
import { startProFile } from "@/components/pro-files/pro-file-delivery";
import { PRO_FILE_COPY, proFileLine } from "@/components/pro-files/pro-file-copy";
import { useRefreshSignIn } from "@/components/pro-files/use-refresh-sign-in";
import { wingFigures } from "@/lib/geometry/wing-figures";
import { placedWings } from "@/lib/geometry/wings";
import { bottomPrintLines } from "@/lib/geometry/bottom-print";
import { useUnits } from "@/components/units-provider";
import { printOverviewPdf } from "@/components/template/build-overview-pdf";
import { printTemplatePdf } from "@/components/template/build-template-pdf";
import { printStripPdf } from "@/components/template/build-strip-pdf";
import { openPrintTab } from "@/components/template/print-pdf";
import {
  PAPER_MM,
  computeStripLayout,
  computeTemplateLayout,
  computeLongSheetLayout,
  computeTemplateMarks,
  LONG_SHEET_LOCKED_CAPTION,
  LONG_SHEET_PREVIEW_NAME,
  longSheetCaption,
  longSheetPreviewCaption,
  paperSaverCaption,
  type PaperSize,
  type StripLayout,
  type TemplateLayout,
} from "@/lib/geometry/template";
import { cn } from "@/lib/utils";
import { PrinterIcon } from "lucide-react";

/** Which printable artifact the dialog is currently building — "full" is the default so the
 * dialog's pre-existing single-artifact behavior stays the path of least surprise. "long-sheet" is
 * the One Long Sheet (Phase 20), the one artifact that downloads rather than prints. */
type ExportArtifact = "overview" | "full" | "strip" | "long-sheet";

/** Where the One Long Sheet's Download PDF stands (Phase 26, D-02): waiting for a tap, waiting for the server's
 * sheet (Preparing…), or holding the sheet for a second tap (the two-tap way only, Save PDF). */
type LongSheetState = { phase: "idle" } | { phase: "preparing" } | { phase: "ready"; save: () => void };

const LONG_SHEET_IDLE: LongSheetState = { phase: "idle" };

/** The window's opening line. The three printouts open the browser's print window, so the line tells a
 * shaper how to keep a file from there. The One Long Sheet saves a file itself and never opens a print
 * window, so with it picked the line is the first sentence alone (the founder, 2026-12-09, at the 20-04
 * look: "and choose what to print sounds good"). */
const PRINT_INTRO = "Choose what to print. To keep a file, pick Save as PDF in the print window.";
const LONG_SHEET_INTRO = "Choose what to print.";

/** The failure line under the three printouts' previews when their pages could not be made. */
const PRINT_FAILED = "Couldn't get the pages ready to print — try again.";
/** The failure line with the One Long Sheet picked (UI-SPEC § 4, open item 5): the server could not make the
 * sheet, or no answer came. Pressing Download PDF again is the retry. No connection and the hour's cap have their own
 * lines (`components/pro-files/pro-file-copy.ts`). */
const LONG_SHEET_FAILED = "Couldn't make the sheet — try again.";
/** The accent button's words with the One Long Sheet picked, and while the server makes it. */
const DOWNLOAD_PDF_LABEL = "Download PDF";
/** The accent button's word with any of the three printouts picked. */
const PRINT_LABEL = "Print";
const PREPARING_LABEL = "Preparing…";

/** The lock window each card's foot button opens when the shaper's plan lacks it (Phase 27). The Overview Sheet is free on
 * every plan, so it has none. */
const LOCK_SUBJECT_OF: Readonly<Record<ExportArtifact, LockSubject | null>> = {
  overview: null,
  full: "full-size-template",
  strip: "paper-saver",
  "long-sheet": "long-sheet",
};

/** The picker's cards — stacked one per row (quick task 260902-cj5: a two-up grid shredded "Paper
 * Saver" onto two lines and squeezed every description at three columns). Never "segments" for the
 * strip's own name — it is a continuous strip, not cut-apart pieces. The fourth, last, is the One
 * Long Sheet (D-12): its words come from `lib/geometry/template.ts`, the roll's width in the chosen
 * system; for a shaper without premium files it is `locked`, and its description is the one line
 * saying why (D-15). Once charging starts (`sheetPreviewFree`, Phase 27, D-08, D-16) it is an ordinary card for them too:
 * anyone may pick it and see its preview, and only the button at the window's foot locks. */
function artifactCards(
  system: Parameters<typeof paperSaverCaption>[0],
  proFiles: boolean,
  sheetPreviewFree: boolean,
): { value: ExportArtifact; title: string; description: string; locked: boolean }[] {
  const longSheetOpen = proFiles || sheetPreviewFree;
  return [
    {
      value: "overview",
      title: "Overview Sheet",
      description: "Every input value and the outline, one page.",
      locked: false,
    },
    {
      value: "full",
      title: "Full Sized Template",
      description: "True-size, full-length half board template.",
      locked: false,
    },
    {
      value: "strip",
      title: "Full Sized Template - Paper Saver",
      description: paperSaverCaption(system),
      locked: false,
    },
    {
      value: "long-sheet",
      title: "Full Sized Template - One Long Sheet",
      description: longSheetOpen ? longSheetCaption(system) : LONG_SHEET_LOCKED_CAPTION,
      locked: !longSheetOpen,
    },
  ];
}

/** The One Long Sheet's preview (UI-SPEC § 14): one tall page at the sheet's own proportions, from the
 * same page size the PDF is drawn on, so the picture can never disagree with the file. As wide as the
 * other previews' widest cell unless that would make it taller than their height budget, and never
 * narrower than their narrowest cell. */
function computeLongSheetCell(geometry: Parameters<typeof computeLongSheetLayout>[0]): DiagramSizing {
  const layout = computeLongSheetLayout(geometry);
  const aspect = layout.heightMm / layout.widthMm; // > 1: the page is as long as the board.
  const cellWidth = Math.max(DIAGRAM_MIN_CELL_WIDTH_PX, Math.min(DIAGRAM_MAX_CELL_WIDTH_PX, DIAGRAM_MAX_HEIGHT_PX / aspect));
  return { cellWidth, cellHeight: cellWidth * aspect };
}

/** Selected state is an accent BORDER, not the accent FILL the Print button carries — the
 * UI spec reserves solid accent fill for that one button and the tile diagram's nose-page badge,
 * so the picker's own selected state uses the same border+ring treatment
 * `preset-card.tsx`/`board-rack-card.tsx` already use for their own hover/focus states, just
 * driven by `aria-pressed` instead. */
const ARTIFACT_CARD_CLASS =
  "flex flex-col gap-1 rounded-lg border border-surf-line bg-surf-canvas p-3 text-left outline-none transition-colors hover:border-surf-accent-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink aria-pressed:border-surf-accent-ink aria-pressed:ring-2 aria-pressed:ring-surf-accent-ink";

/** Pixel budget the tile diagram must stay inside, regardless of board shape — the dialog's own
 * `sm:max-w-sm` content width (384px) minus its `p-4` padding on both sides. Sized well under
 * that so a multi-column grid (the 25in-widepoint case) never pushes the dialog wider. */
const DIAGRAM_MAX_WIDTH_PX = 260;
const DIAGRAM_MAX_HEIGHT_PX = 280;
/** Cell size floor/ceiling — the floor keeps a many-page grid's numbers legible, the ceiling
 * keeps a one- or two-page grid from rendering a single giant cell. */
const DIAGRAM_MIN_CELL_WIDTH_PX = 14;
const DIAGRAM_MAX_CELL_WIDTH_PX = 56;
const DIAGRAM_GAP_PX = 2;

interface DiagramSizing {
  cellWidth: number;
  cellHeight: number;
}

/** Derives one cell size (in CSS pixels) that fits `layout`'s full `rows` x `columns` grid, at the
 * chosen paper's own portrait aspect ratio, inside the fixed pixel budget above — the "doesn't
 * overflow or crowd the dialog" contract Task 3's held-out visual check verifies. */
function computeDiagramSizing(layout: TemplateLayout): DiagramSizing {
  const paperDims = PAPER_MM[layout.paper];
  const paperAspect = paperDims.height / paperDims.width; // > 1: portrait, taller than wide.

  const widthBound = (DIAGRAM_MAX_WIDTH_PX - (layout.columns - 1) * DIAGRAM_GAP_PX) / layout.columns;
  const heightBound =
    (DIAGRAM_MAX_HEIGHT_PX - (layout.rows - 1) * DIAGRAM_GAP_PX) / (layout.rows * paperAspect);

  const cellWidth = Math.min(
    DIAGRAM_MAX_CELL_WIDTH_PX,
    Math.max(DIAGRAM_MIN_CELL_WIDTH_PX, Math.min(widthBound, heightBound)),
  );
  return { cellWidth, cellHeight: cellWidth * paperAspect };
}

/** The Paper Saver's preview (fast task, 2026-10-15, the founder: "add a preview of the paper layout
 * like the full sized template has"): its landscape pages in one column, each set across by the
 * same share of a page as the real sheet slides sideways to follow the rail, so the column wanders
 * down the board the way the printed strip does. */
interface StripDiagramSizing {
  cellWidth: number;
  cellHeight: number;
  /** Each page's left edge, in CSS pixels from the column's leftmost page. */
  offsets: number[];
  width: number;
}

/** One pixels-per-millimetre scale for the whole column — the pages' own landscape size and their
 * slides read at the same scale — fitted inside the same pixel budget as the Full Sized Template's
 * grid, with the same cell-width floor and ceiling. */
function computeStripDiagramSizing(layout: StripLayout): StripDiagramSizing {
  const paperDims = PAPER_MM[layout.paper];
  const pageWidthMm = paperDims.height; // landscape: the long edge runs across the board
  const pageHeightMm = paperDims.width;
  const slides = layout.pages.map((page) => page.halfWidthRange[0]);
  const minSlide = Math.min(...slides);
  const spreadMm = Math.max(...slides) - minSlide;
  const n = layout.pages.length;

  const widthBound = DIAGRAM_MAX_WIDTH_PX / (spreadMm + pageWidthMm);
  const heightBound = (DIAGRAM_MAX_HEIGHT_PX - (n - 1) * DIAGRAM_GAP_PX) / (n * pageHeightMm);
  const pxPerMm =
    Math.min(DIAGRAM_MAX_CELL_WIDTH_PX, Math.max(DIAGRAM_MIN_CELL_WIDTH_PX, Math.min(widthBound, heightBound) * pageWidthMm)) /
    pageWidthMm;

  return {
    cellWidth: pageWidthMm * pxPerMm,
    cellHeight: pageHeightMm * pxPerMm,
    offsets: slides.map((slide) => (slide - minSlide) * pxPerMm),
    width: (spreadMm + pageWidthMm) * pxPerMm,
  };
}

/** One numbered page in a preview — page 1 (the nose) filled with the accent, the rest outlined. */
function PreviewPage({ index, style }: { index: number; style?: CSSProperties }) {
  return (
    <div
      style={style}
      className={cn(
        "flex items-center justify-center rounded-sm border text-[10px] font-medium leading-none",
        index === 0
          ? "border-surf-on-accent bg-surf-accent text-surf-on-accent"
          : "border-surf-line bg-surf-panel text-surf-ink-muted",
      )}
    >
      {index + 1}
    </div>
  );
}

export function ExportPreviewDialog({ trigger }: { trigger: ReactElement }) {
  const {
    outline,
    outlineGeometry,
    boardName,
    templateValues,
    railValues,
    quotedVolumeLitres,
    wingFinEdges,
    resolvedBottom,
    bottomBoard,
    designSnapshotFields,
  } = useDesign();
  const { system } = useUnits();
  // The tier's answer for the long sheet (Phase 25), and the only thing read to decide whether the One Long Sheet is
  // live: it never depends on whether the shaper's brand loaded.
  // `activeBrand` is set only when the server said premium and a paper logo is stored (D-23): that logo takes our
  // wordmark's place in the Shaper Assistant mark every printout carries (quick 261209-keo); otherwise our wordmark prints.
  const { activeBrand } = useBrand();
  const proFiles = useEntitlements().has("long-sheet");
  // The window's locks once charging starts (Phase 27): `padlock` only when the new rules are in force and this
  // shaper's plan lacks it; `today` keeps everything below exactly as the live site has it.
  const fullSizeLock = useLock("full-size-printing");
  const sheetLock = useLock("long-sheet");
  const needsAccount = usePrintNeedsAccount();
  // Charging is on and this shaper's record could not be read (D-16): the lock rule answers `open` while `proFiles` is
  // false, and they may well be paying, so no line here may say they lack a plan.
  const { live, unreadable } = useEntitlements();
  const sheetUnread = live && unreadable;
  // The tier's answer for the long sheet is no, or unknown, and yet anyone may pick the card and see its preview (D-08).
  const sheetPreviewFree = sheetLock === "padlock" || sheetUnread;
  const brandLogo = activeBrand?.logo ?? null;
  const [open, setOpen] = useState(false);
  const [artifact, setArtifact] = useState<ExportArtifact>("full");
  const [paperSize, setPaperSize] = useState<PaperSize>("letter");
  const [generating, setGenerating] = useState(false);
  // The failure line's words when a press failed, or null.
  const [error, setError] = useState<string | null>(null);
  // The two small windows (Phase 27): which lock window is open, if any, and whether a visitor is being asked for a
  // free account. One whose reason has gone (the visitor signed in, or the plan now has the feature) is closed for good,
  // so it can never come back on its own later.
  const [lockSubject, setLockSubject] = useState<LockSubject | null>(null);
  const [accountWindowOpen, setAccountWindowOpen] = useState(false);
  if (lockSubject !== null && (lockSubject === "long-sheet" ? sheetLock : fullSizeLock) !== "padlock") setLockSubject(null);
  if (accountWindowOpen && !needsAccount) setAccountWindowOpen(false);
  // Synchronous guard against a second Print press landing before React has committed the
  // disabled-button re-render — `generating` state alone can't prevent that, since both clicks
  // could fire inside the same event-loop turn.
  const generatingRef = useRef(false);

  // Where the long sheet's Download PDF stands (Phase 26): idle, Preparing… from the tap until the server's answer, or
  // (the two-tap way) holding the sheet for Save PDF. The ref is the same-turn guard `generatingRef` is for Print; the
  // job is the tap's own wait or fetch, kept so closing the window, picking another card or losing the tier can stop it
  // and drop a held sheet.
  const [longSheet, setLongSheet] = useState<LongSheetState>(LONG_SHEET_IDLE);
  const longSheetBusyRef = useRef(false);
  const longSheetJob = useRef<{ cancel: () => void } | null>(null);
  /** Asks Clerk for a fresh sign-in when the server answers "sign in" to this signed-in screen (code review WR-02). */
  const refreshSignIn = useRefreshSignIn();

  // Re-arms every time the dialog is freshly opened, same render-phase reset pattern as
  // delete-confirm-dialog.tsx / rename-dialog.tsx: a stale error from a previous attempt never
  // bleeds into the next open.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setError(null);
  }

  // The One Long Sheet is premium, and `proFiles` can turn false while the window holds it picked (the shaper
  // signs out, or a lapse reaches the layout). Then the window behaves exactly as for a free visitor: back to
  // the Full Sized Template, with its paper row and Print button, and no failure line from the sheet left over.
  // Same render-phase reset as above (the Phase 20 code review, WR-03). The effect below stops any wait and drops
  // any held sheet, so nothing saves.
  // Once charging starts the pick is kept (Phase 27, D-08): the preview is free, and only Download PDF locks.
  if (!sheetPreviewFree) {
    if (!proFiles && artifact === "long-sheet") {
      setArtifact("full");
      setError(null);
    }
  }
  // A record that could not be read may ask the server (D-16), so its own wait and held sheet are kept. The one turn the
  // tier's answer goes from yes to anything else drops them whatever the record reads: the effect below stops that wait.
  const [hadProFiles, setHadProFiles] = useState(proFiles);
  if (hadProFiles !== proFiles) setHadProFiles(proFiles);
  if (!sheetUnread || (hadProFiles && !proFiles)) {
    if (!proFiles && longSheet.phase !== "idle") setLongSheet(LONG_SHEET_IDLE);
  }

  // Also run when the record turns readable or unreadable: a wait asked while unreadable stops if the tier then reads no.
  useEffect(() => {
    if (proFiles) return;
    longSheetJob.current?.cancel();
    longSheetJob.current = null;
    longSheetBusyRef.current = false;
  }, [proFiles, sheetUnread]);

  // Leaving the page stops a wait too.
  useEffect(() => {
    const job = longSheetJob;
    return () => job.current?.cancel();
  }, []);

  /** Stops the long sheet's wait or fetch, drops a held sheet, and puts Download PDF back. */
  function dropLongSheet() {
    longSheetJob.current?.cancel();
    longSheetJob.current = null;
    longSheetBusyRef.current = false;
    setLongSheet(LONG_SHEET_IDLE);
  }

  /** Opening and closing the window; closing it (Cancel, Escape, outside, or after a save) drops the long sheet's wait. */
  function changeOpen(next: boolean) {
    if (!next) dropLongSheet();
    setOpen(next);
  }

  /** Picks a card; a locked card cannot be picked. Any failure line belongs to the card it was shown
   * under, so picking a card clears it (UI E06), and a long sheet being made or held is dropped. */
  function pickArtifact(value: ExportArtifact, locked: boolean) {
    if (locked) return;
    if (value !== artifact) dropLongSheet();
    setArtifact(value);
    setError(null);
  }

  /** Picks the paper; a long sheet being made or held is dropped. */
  function pickPaper(size: PaperSize) {
    dropLongSheet();
    setPaperSize(size);
  }

  // Pure geometry, no IO — recomputed synchronously whenever the paper pick changes, so the page
  // count and the diagram both respond to it. No loading state: none is reachable here.
  const layout = useMemo(() => computeTemplateLayout(outlineGeometry, paperSize), [outlineGeometry, paperSize]);
  const stripLayout = useMemo(() => computeStripLayout(outlineGeometry, paperSize), [outlineGeometry, paperSize]);
  const diagram = useMemo(() => computeDiagramSizing(layout), [layout]);
  const stripDiagram = useMemo(() => computeStripDiagramSizing(stripLayout), [stripLayout]);
  // The Overview Sheet is always one portrait page — the same cell a one-page Full Sized Template gets.
  const overviewCell = useMemo(
    () => computeDiagramSizing({ ...layout, rows: 1, columns: 1 }),
    [layout],
  );
  // The wings the board draws and their printed figures, worked out once and handed to all three
  // printouts so the Overview Sheet, the Full Sized Template and the Paper Saver can never disagree
  // about a wing (quick 261015-sei, 2026-10-15, P8 — the founder: "Same as WINGS card").
  const placed = useMemo(() => placedWings(outline.wings ?? [], outlineGeometry), [outline.wings, outlineGeometry]);
  const wings = useMemo(() => wingFigures(placed, wingFinEdges, system), [placed, wingFinEdges, system]);
  // The marks both full-size prints draw — the station marks, plus one dashed line at each wing's
  // station (quick 261015-sei, D2). A board with no wings gets exactly the marks it always did.
  const marks = useMemo(() => computeTemplateMarks(outlineGeometry, placed), [outlineGeometry, placed]);
  // The bottom's cuts in words, for the Overview Sheet alone (Phase 17, D-26) — none for a flat bottom, so that
  // sheet prints as it always has. The Full Sized Template and the Paper Saver are never handed them: a template is
  // an outline to cut around, and a contour drawn on it would be a line to cut by mistake.
  const bottomLines = useMemo(() => bottomPrintLines(resolvedBottom, bottomBoard, system), [resolvedBottom, bottomBoard, system]);
  const longSheetCell = useMemo(() => computeLongSheetCell(outlineGeometry), [outlineGeometry]);
  const pageCount = layout.pages.length;
  const stripPageCount = stripLayout.pages.length;

  // Built once and handed to whichever of Full Sized Template / Paper Saver is selected, so the two
  // branches can never drift apart over what this board measures (post-checkpoint fix, defect 3
  // refinement carried forward from the Full Sized Template's own dims — see
  // components/summary/order-form.tsx's DimensionCell strip for where these values originate).
  const dims = {
    length: templateValues.length,
    widePointWidth: templateValues.widePointWidth,
    centerThickness: railValues.centerThickness,
    noseWidth12in: outlineGeometry.noseWidthAt12in,
    tailWidth12in: outlineGeometry.tailWidthAt12in,
    widePointOffset: outline.widePointOffset,
    volumeLitres: quotedVolumeLitres,
    // Each wing's numbers, listed in the name box under the dims row (quick 261015-sei, D2) — the
    // same array the Overview Sheet prints (P8).
    wings,
  };

  function handlePrint() {
    // Before anything is started and before a tab is opened (Phase 27, D-15): the paid lock first, then the account.
    if ((artifact === "full" || artifact === "strip") && fullSizeLock === "padlock") {
      setLockSubject(LOCK_SUBJECT_OF[artifact]);
      return;
    }
    if (needsAccount) {
      setAccountWindowOpen(true);
      return;
    }
    if (generatingRef.current) return;
    generatingRef.current = true;
    setGenerating(true);
    setError(null);
    // On a finger the PDF opens in a new tab to print from, and that tab has to open inside the tap
    // itself or the browser blocks it — so it opens now, empty, and is filled once the PDF is built.
    // On a mouse or trackpad nothing opens (`print-pdf.ts`).
    const tab = openPrintTab();
    // Deferred one tick so "Preparing…" actually paints before the synchronous jsPDF work
    // runs — a large multi-page board's drawing work is not guaranteed to be instant, and the
    // whole point of the label swap is a visible state between the press and the print window.
    window.setTimeout(() => {
      try {
        if (artifact === "overview") {
          printOverviewPdf({
            geometry: outlineGeometry,
            outline,
            paper: paperSize,
            boardName,
            system,
            wings,
            bottomLines,
            brandLogo,
          }, tab);
        } else if (artifact === "strip") {
          printStripPdf({
            layout: stripLayout,
            marks,
            geometry: outlineGeometry,
            paper: paperSize,
            boardName,
            dims,
            system,
            brandLogo,
          }, tab);
        } else {
          printTemplatePdf({
            layout,
            marks,
            geometry: outlineGeometry,
            paper: paperSize,
            boardName,
            dims,
            system,
            brandLogo,
          }, tab);
        }
        generatingRef.current = false;
        setGenerating(false);
        setOpen(false);
      } catch {
        tab?.close();
        generatingRef.current = false;
        setGenerating(false);
        setError(PRINT_FAILED);
      }
    }, 0);
  }

  /**
   * Download PDF, with the One Long Sheet picked (D-10; Phase 26, D-02): asks the server to make the sheet, started
   * inside the tap. Nothing is awaited and nothing deferred between the press and `startProFile`, because Safari (an
   * iPhone's, and the Home Screen app's above all) refuses a download that starts once the tap has gone stale. That is
   * why this path never goes near `handlePrint`'s one-tick deferral or the print tab: nothing prints.
   *
   * What goes up is the kind of file, the system on screen and the board's settings, and nothing else: not the logo and
   * not the dims. The server reads the shaper's own logo and works the numbers out from the board (D-05, D-06).
   *
   * The button reads Preparing… until the answer arrives. Then: the sheet is on its way (one tap), and the window closes
   * as it does after Print, the browser's own download tray naming the file; or the sheet is held in the page (two taps),
   * and the button reads Save PDF; or nothing was made, and the failure line says why in plain words, pressing Download
   * PDF again being the retry.
   */
  function handleDownloadLongSheet() {
    // The card was locked when the server's answer changed: nothing is asked for. A record that could not be read is no
    // locked card (D-16): the press asks, and the server reads the record again and decides.
    if (!sheetUnread) {
      if (!proFiles) return;
    }
    // A sign-in that ended mid-visit (Phase 27, D-15): the account window, and the server is not asked.
    if (needsAccount) {
      setAccountWindowOpen(true);
      return;
    }
    if (longSheetBusyRef.current) return;
    longSheetBusyRef.current = true;
    setLongSheet({ phase: "preparing" });
    setError(null);
    const job = startProFile({ kind: "long-sheet", system, snapshot: designSnapshotFields });
    longSheetJob.current = job;
    void job.done.then((outcome) => {
      // Dropped meanwhile (the window closed, another card, the tier turned off): nothing more to do.
      if (longSheetJob.current !== job) return;
      longSheetBusyRef.current = false;
      if (outcome.kind === "saved") {
        // The browser is saving through the tap's hidden frame, so the job is let go rather than stopped.
        longSheetJob.current = null;
        setLongSheet(LONG_SHEET_IDLE);
        setOpen(false);
      } else if (outcome.kind === "ready") {
        setLongSheet({ phase: "ready", save: outcome.save });
      } else {
        longSheetJob.current = null;
        setLongSheet(LONG_SHEET_IDLE);
        // The sheet's button is only live for a signed-in shaper whose tier has it, so a "sign in" answer is a sign-in that
        // has just gone stale: the failed words (and a retry works), never the locked caption.
        // A plan that lapsed before the page heard reads the plan's name once charging has started, and today's premium
        // line until then.
        const locked = live ? lockRefusal("long-sheet") : LONG_SHEET_LOCKED_CAPTION;
        setError(proFileLine(outcome, { failed: LONG_SHEET_FAILED, locked, signedIn: true }));
        // And the stale sign-in is renewed straight away, so the retry those words invite works at once.
        refreshSignIn(outcome);
      }
    });
  }

  /**
   * Save PDF, the two-tap way's second tap: saves the held sheet inside this tap, then closes the window. If the save
   * itself fails (the browser refuses it), the window stays open with the failed line, as the 3D page's second tap does
   * (code review IN-04): the held sheet is dropped, the button reads Download PDF again, and pressing it is the retry.
   */
  function handleSaveLongSheet() {
    // The same rule as the press that asked: the sheet held here is one the server chose to send.
    if (!sheetUnread) {
      if (!proFiles) return;
    }
    if (needsAccount) {
      setAccountWindowOpen(true);
      return;
    }
    if (longSheet.phase !== "ready") return;
    try {
      longSheet.save();
    } catch (error) {
      console.error("The long sheet could not be saved:", error);
      dropLongSheet();
      setError(LONG_SHEET_FAILED);
      return;
    }
    changeOpen(false);
  }

  /** Download PDF with its padlock (Phase 27, D-09): opens the lock window and does nothing else. The server is never asked. */
  function handleLockedLongSheet() {
    setLockSubject("long-sheet");
  }

  /** Download PDF while the shaper's record can't be read (Phase 27, D-16): the press asks the server, so "try again" is
   * true. Nothing here says a word about a plan; the server reads the record again and its answer is what the shaper gets. */
  function handleUnreadLongSheet() {
    handleDownloadLongSheet();
  }

  // What may be saved on the tier's yes. Never without it, even for the one render before the reset above lands. (A record
  // that could not be read saves only what the server itself chose to send.)
  const longSheetPicked = artifact === "long-sheet" && proFiles;
  // What is drawn: the sheet's intro line, preview and caption, free for everyone once charging starts (Phase 27, D-08).
  const longSheetShown = artifact === "long-sheet" && (proFiles || sheetPreviewFree);
  // The two-tap way's second tap (Phase 26, D-01's fallback): the sheet is in the page, and this saves it.
  const savePdfButton = (
    <Button
      type="button"
      data-export-save
      onClick={handleSaveLongSheet}
      className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
    >
      {PRO_FILE_COPY.savePdf}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[85dvh] overflow-y-auto border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-surf-ink">Print Template</DialogTitle>
          <DialogDescription>{longSheetShown ? LONG_SHEET_INTRO : PRINT_INTRO}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-2" role="group" aria-label="What to print">
            {artifactCards(system, proFiles, sheetPreviewFree).map((card) => (
              // A locked card (D-15) stays in its place and in the Tab order, so a screen reader hears its
              // title and the premium line inside it: `aria-disabled`, never `disabled`; it takes no pointer
              // and its click is ignored. Only the title dims, so the focus ring keeps its full strength.
              <button
                key={card.value}
                type="button"
                data-export-card={card.value}
                aria-pressed={card.locked ? false : artifact === card.value}
                aria-disabled={card.locked ? "true" : undefined}
                onClick={() => pickArtifact(card.value, card.locked)}
                className={cn(ARTIFACT_CARD_CLASS, card.locked && "pointer-events-none")}
              >
                <span className={cn("text-sm font-semibold text-surf-ink", card.locked && "opacity-50")}>{card.title}</span>
                <span className="text-xs text-surf-ink-muted">{card.description}</span>
              </button>
            ))}
          </div>

          {/* The One Long Sheet has one page width whatever the home printer takes, so there is no paper to pick. */}
          {!longSheetShown && (
            <div className="flex gap-2" role="group" aria-label="Paper size">
              <Button
                type="button"
                variant="outline"
                aria-pressed={paperSize === "letter"}
                onClick={() => pickPaper("letter")}
                className="flex-1 aria-pressed:bg-muted aria-pressed:text-foreground"
              >
                Letter
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-pressed={paperSize === "a4"}
                onClick={() => pickPaper("a4")}
                className="flex-1 aria-pressed:bg-muted aria-pressed:text-foreground"
              >
                A4
              </Button>
            </div>
          )}

          {longSheetShown ? (
            <>
              <div className="flex justify-center">
                <div role="img" aria-label={LONG_SHEET_PREVIEW_NAME} data-long-sheet-preview="">
                  <PreviewPage index={0} style={{ width: longSheetCell.cellWidth, height: longSheetCell.cellHeight }} />
                </div>
              </div>

              <p className="text-sm text-surf-ink-muted">{longSheetPreviewCaption(system)}</p>
            </>
          ) : artifact === "full" ? (
            <>
              <div className="flex justify-center">
                <div
                  role="img"
                  aria-label={`${layout.rows} row${layout.rows === 1 ? "" : "s"} by ${layout.columns} column${
                    layout.columns === 1 ? "" : "s"
                  } of pages, nose at page 1`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: `repeat(${layout.columns}, ${diagram.cellWidth}px)`,
                    gridTemplateRows: `repeat(${layout.rows}, ${diagram.cellHeight}px)`,
                    gap: DIAGRAM_GAP_PX,
                  }}
                >
                  {layout.pages.map((page) => (
                    <PreviewPage key={page.index} index={page.index} />
                  ))}
                </div>
              </div>

              <p className="text-sm text-surf-ink-muted">
                {pageCount === 1 ? "1 page — no taping needed." : `${pageCount} pages — tape nose to tail.`}
              </p>
            </>
          ) : artifact === "strip" ? (
            <>
              <div className="flex justify-center">
                <div
                  role="img"
                  aria-label={`${stripPageCount} sideways page${
                    stripPageCount === 1 ? "" : "s"
                  } in one column, each moved across to follow the rail, nose at page 1`}
                  className="flex flex-col"
                  style={{ width: stripDiagram.width, gap: DIAGRAM_GAP_PX }}
                >
                  {stripLayout.pages.map((page, i) => (
                    <PreviewPage
                      key={page.index}
                      index={page.index}
                      style={{
                        width: stripDiagram.cellWidth,
                        height: stripDiagram.cellHeight,
                        marginLeft: stripDiagram.offsets[i],
                      }}
                    />
                  ))}
                </div>
              </div>

              <p className="text-sm text-surf-ink-muted">
                {stripPageCount} page{stripPageCount === 1 ? "" : "s"} instead of {pageCount} — the curve only, one
                page at a time.
              </p>
            </>
          ) : (
            <>
              <div className="flex justify-center">
                <div role="img" aria-label="1 page">
                  <PreviewPage index={0} style={{ width: overviewCell.cellWidth, height: overviewCell.cellHeight }} />
                </div>
              </div>

              <p className="text-sm text-surf-ink-muted">
                1 page — all the numbers needed to recreate this board.
              </p>
            </>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
          {longSheetPicked && longSheet.phase === "ready" ? (
            savePdfButton
          ) : longSheetPicked ? (
            // The sheet leaves as a file, so the button says so, with no printer on it. Dimmed and reading
            // Preparing… from the tap until the server's answer arrives (Phase 26).
            <Button
              type="button"
              data-export-download
              onClick={handleDownloadLongSheet}
              disabled={longSheet.phase === "preparing"}
              className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
            >
              {longSheet.phase === "preparing" ? PREPARING_LABEL : DOWNLOAD_PDF_LABEL}
            </Button>
          ) : longSheetShown && sheetLock === "padlock" ? (
            // Locked (Phase 27, D-08, D-09): the sheet above is free to look at, and the file comes with a plan.
            <LockedNote note={lockedNote(DOWNLOAD_PDF_LABEL, "long-sheet")} align="end">
              <Button
                type="button"
                data-export-download
                aria-label={lockedName(DOWNLOAD_PDF_LABEL, "long-sheet")}
                title=""
                onClick={handleLockedLongSheet}
                className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
              >
                <PadlockInline />
                {DOWNLOAD_PDF_LABEL}
              </Button>
            </LockedNote>
          ) : longSheetShown ? (
            // The record could not be read (Phase 27, D-16): a plain button with no padlock and no plan named. Its press
            // asks the server, so it waits, and saves, as the live button does.
            longSheet.phase === "ready" ? (
              savePdfButton
            ) : (
              <Button
                type="button"
                data-export-download
                onClick={handleUnreadLongSheet}
                disabled={longSheet.phase === "preparing"}
                className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
              >
                {longSheet.phase === "preparing" ? PREPARING_LABEL : DOWNLOAD_PDF_LABEL}
              </Button>
            )
          ) : (artifact === "full" || artifact === "strip") && fullSizeLock === "padlock" ? (
            // Locked (Phase 27, D-06, D-09): the same button in the same place, a small padlock where the printer was.
            // Never disabled and never dimmed; `handlePrint` opens the lock window and prints nothing.
            <LockedNote note={lockedNote(PRINT_LABEL, "full-size-printing")} align="end">
              <Button
                type="button"
                data-export-print
                aria-label={lockedName(PRINT_LABEL, "full-size-printing")}
                title=""
                onClick={handlePrint}
                className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
              >
                <PadlockInline />
                {PRINT_LABEL}
              </Button>
            </LockedNote>
          ) : (
            <Button
              type="button"
              data-export-print
              onClick={handlePrint}
              disabled={generating}
              className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
            >
              <PrinterIcon aria-hidden="true" />
              {generating ? PREPARING_LABEL : PRINT_LABEL}
            </Button>
          )}
        </DialogFooter>

        {/* Inside this window, so Escape closes the small one alone. The subject falls back to the picked card's own, so
            the words do not change while the window fades out. */}
        {(fullSizeLock === "padlock" || sheetLock === "padlock") && (
          <PlanLockDialog
            subject={lockSubject ?? LOCK_SUBJECT_OF[artifact] ?? "full-size-template"}
            open={lockSubject !== null}
            onOpenChange={(next) => {
              if (!next) setLockSubject(null);
            }}
          />
        )}
        {needsAccount && <PrintAccountDialog open={accountWindowOpen} onOpenChange={setAccountWindowOpen} />}
      </DialogContent>
    </Dialog>
  );
}
