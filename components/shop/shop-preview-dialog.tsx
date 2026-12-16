"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { hideModel, rateModel, removeRating, reportModel, unhideModel } from "@/app/actions/shop";
import { openShopBoard } from "@/app/actions/shop-board";
import { BAND_PAD, CAPTION_CLASS, FOOTER_BUTTON_CLASS, PRIMARY_CLASS } from "@/components/3d/brd-preview-dialog";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { FULL_SCREEN_CLASS, LARGE_DIALOG_CLASS } from "@/components/rocker/blank-picker-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useBelowShellWidth } from "@/components/design/use-viewer-media";
import { ViewerToolbar, ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import { COARSE_TOUCH_BOX } from "@/components/viewer/zoom-viewport";
import { dimensionsRow } from "@/components/print-sheets/order-form-words";
import { useUnits } from "@/components/units-provider";
import type { BrandLogo } from "@/lib/brand-preference";
import { buildOutline } from "@/lib/geometry/outline";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { ShopCard, ShopViewer } from "@/lib/shop/shop-board";
import { PREVIEW_WIRE_LEAST, previewFitScale, previewWireFit } from "@/lib/shop/preview-fit";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { shopLogoBox } from "@/lib/shop/shop-logo";
import { cn } from "@/lib/utils";
import { RatingRow } from "./rating-row";
import { HideDialog } from "./hide-dialog";
import { ReportDialog } from "./report-dialog";
import { shopBoardFacts, shopBottomLine, ShopBottomView, shopDrawingShapes, ShopRockerView } from "./shop-preview-drawings";
import { ShopWireView, useShopWireModel } from "./shop-wire-view";

/** `BOTTOM`, the caption's first word, standing alone until the board's bottom is known. */
const BOTTOM_WORD = SHOP_COPY.preview.bottom("").split(" · ")[0];

/** A few dots held back from the fit, so the drawings' rounding never tips the body into a scroll. */
const FIT_SLACK = 4;

/** The least height of the computer's row of drawings, in dots: below it the body scrolls (a phone held sideways). */
const ROW_LEAST = 160;

/** The board a copy is opened from, and the design it opens with. */
export interface ShopCopyRequest {
  fields: DesignSnapshotFields;
  startedFrom: { id: string; name: string };
}

export interface ShopPreviewDialogProps {
  /** The card being looked at; null while the preview is closed. */
  card: ShopCard | null;
  viewer: ShopViewer;
  onOpenChange: (open: boolean) => void;
  /** Open as a Copy, once the full board is in hand. */
  onOpenCopy: (request: ShopCopyRequest) => void;
  /** Where focus goes when the preview closes: the card that opened it. */
  finalFocus: RefObject<HTMLButtonElement | null>;
  /** The boards reported while this page is open: their Report Board stays pressed for the page's life. */
  reportedIds: ReadonlySet<string>;
  /** A report was sent for this board. */
  onReported: (id: string) => void;
  /** The founder hid this board: the preview closes and its card leaves the page at once. */
  onHidden: (id: string) => void;
  /** Opened from the founder's Hidden boards (quick 261213-363): the footer offers Unhide in place of Hide from the Shop. */
  fromHidden?: boolean;
  /** The founder unhid this board: the preview closes and its card leaves the Hidden boards at once. */
  onUnhidden?: (id: string) => void;
  /** A dialog that stands over the preview (the replace-board question), nested inside it so closing it returns here. */
  children?: ReactNode;
}

/**
 * The Community Board Shop's preview (Phase 21, D-10, D-14; UI-SPEC § D): one board, looked at closely before it is opened.
 * The header names it — `COMMUNITY BOARD SHOP` over the board's name, who shaped it and what it was started from, then its
 * dims — and the body carries its rating, the one sentence and its drawings. TOP VIEW draws at once from the card; the rest
 * of the board is fetched when the preview opens, and `Open as a Copy` waits for it.
 *
 * Loaded only when a card is first pressed (`lazy()` in `shop-boards.tsx`), so the home page's first load carries none of
 * the drawing code.
 */
export default function ShopPreviewDialog({
  card,
  viewer,
  onOpenChange,
  onOpenCopy,
  finalFocus,
  reportedIds,
  onReported,
  onHidden,
  fromHidden = false,
  onUnhidden = () => {},
  children,
}: ShopPreviewDialogProps) {
  return (
    <Dialog open={card !== null} onOpenChange={onOpenChange}>
      <DialogContent
        data-shop-preview
        showCloseButton={false}
        finalFocus={finalFocus}
        // Focus starts on Close, in the pinned footer, so the drawings never scroll out from under the header.
        initialFocus={() => document.querySelector<HTMLElement>("[data-shop-preview-close]")}
        className={cn(LARGE_DIALOG_CLASS, FULL_SCREEN_CLASS)}
      >
        {card && (
          <PreviewBody
            key={card.id}
            card={card}
            viewer={viewer}
            onOpenCopy={onOpenCopy}
            reported={reportedIds.has(card.id)}
            onReported={onReported}
            onHidden={onHidden}
            fromHidden={fromHidden}
            onUnhidden={onUnhidden}
          />
        )}
        {children}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The rest of the board, once fetched. The maker's logo (21-10, D-30) is kept beside the copy request, never inside it, so
 * it can never travel into a copy or the open-board memory.
 */
type FullBoard = { status: "loading" } | { status: "ready"; request: ShopCopyRequest; logo: BrandLogo | null } | { status: "failed" };

interface PreviewBodyProps {
  card: ShopCard;
  viewer: ShopViewer;
  onOpenCopy: (request: ShopCopyRequest) => void;
  reported: boolean;
  onReported: (id: string) => void;
  onHidden: (id: string) => void;
  fromHidden: boolean;
  onUnhidden: (id: string) => void;
}

function PreviewBody({ card, viewer, onOpenCopy, reported, onReported, onHidden, fromHidden, onUnhidden }: PreviewBodyProps) {
  const { system } = useUnits();
  const [full, setFull] = useState<FullBoard>({ status: "loading" });

  // The rest of the board, fetched once per opening (this body remounts for each card). A late answer for a closed preview
  // is dropped.
  useEffect(() => {
    let live = true;
    openShopBoard(card.id)
      .then((result) => {
        if (!live) return;
        setFull(
          result.ok
            ? { status: "ready", request: { fields: result.fields, startedFrom: result.startedFrom }, logo: result.logo ?? null }
            : { status: "failed" },
        );
      })
      .catch(() => {
        if (live) setFull({ status: "failed" });
      });
    return () => {
      live = false;
    };
  }, [card.id]);

  const failed = full.status === "failed";
  // The maker's logo (D-30): only a Pro owner's, only once the board has landed, and gone if the picture won't draw.
  const [logoBroken, setLogoBroken] = useState(false);
  const logo = full.status === "ready" && !logoBroken ? full.logo : null;
  const logoBox = logo ? shopLogoBox(logo) : null;
  // The side and bottom drawings' facts, worked out once when the board lands.
  const facts = useMemo(() => (full.status === "ready" ? shopBoardFacts(full.request.fields) : null), [full]);
  // Sign in to rate (signed out): the sign-in popup, nested over the preview so closing it comes back here.
  const [signInOpen, setSignInOpen] = useState(false);
  // A sign-in through that popup makes the stars pressable at once, with no reload; the page is read again behind the
  // preview so the viewer (and the reader's own rating, if any) come from the server (UI-SPEC E17).
  const { isSignedIn } = useUser();
  const router = useRouter();
  const signedIn = viewer.signedIn || isSignedIn === true;
  useEffect(() => {
    if (isSignedIn === true && !viewer.signedIn) router.refresh();
  }, [isSignedIn, viewer.signedIn, router]);
  // The footer's one status line: a failed save, a sent or refused report (UI-SPEC § Copywriting, Rating and Report).
  const [status, setStatus] = useState<{ text: string; tone: "muted" | "warning" } | null>(null);

  // Report Board (UI-SPEC § G, E09): one confirm, then one email to support@ that never names the reader (D-28). A sent
  // report leaves the button pressed for this board while the page is open; the answer reads in the status line.
  const [reportOpen, setReportOpen] = useState(false);
  const sendReport = async () => {
    setStatus(null);
    try {
      const result = await reportModel(card.id);
      if (result.ok && result.delivered) {
        setStatus({ text: SHOP_COPY.report.done, tone: "muted" });
        onReported(card.id);
      } else if (!result.ok && result.reason === "too-many-reports") {
        setStatus({ text: SHOP_COPY.report.tooMany, tone: "muted" });
      } else {
        setStatus({ text: SHOP_COPY.report.failed, tone: "warning" });
      }
    } catch {
      setStatus({ text: SHOP_COPY.report.failed, tone: "warning" });
    }
  };

  // Hide from the Shop (UI-SPEC § H, E10): the founder's alone — `canHide` is the server's one boolean, and the server asks
  // again on every hide. A refusal throws, which keeps the confirm open with its failed line.
  const [hideOpen, setHideOpen] = useState(false);
  const hide = async () => {
    const result = await hideModel(card.id);
    if (!result.ok) throw new Error(result.reason);
    onHidden(card.id);
  };

  // Unhide (quick 261213-363, the founder's ruling of 2026-12-13): on a board opened from the founder's Hidden boards, one
  // press with no confirm (Hide, which undoes it, keeps its own) puts the board back in the Shop. Report Board and the stars'
  // press are left out on a hidden board, because the server would refuse both. A refusal or a throw says so in the status
  // line, in the warning ink, and the button can be pressed again.
  const [unhiding, setUnhiding] = useState(false);
  const unhide = async () => {
    setStatus(null);
    setUnhiding(true);
    try {
      const result = await unhideModel(card.id);
      if (result.ok) {
        onUnhidden(card.id);
        return;
      }
    } catch {
      // Said below, like a refusal.
    }
    setUnhiding(false);
    setStatus({ text: SHOP_COPY.hidden.unhideFailed, tone: "warning" });
  };

  // The 3D wire model, built in the background once the board lands; a board whose surface can't be built leaves the 3D out.
  const wire = useShopWireModel(full.status === "ready" ? full.request.fields : null);
  const showWire = !failed && wire.status !== "failed";
  // MESH is on at every opening: this body remounts per card (`key={card.id}`) and unmounts when the preview closes, and the
  // switch is never saved or remembered (quick 261215-s5l, the founder's ruling of 2026-12-15).
  const [mesh, setMesh] = useState(true);

  // The fit (sketch 024, rounds two, nine, sixteen and eighteen).
  // - Below 820 dots (the stack): under the rating band, the sentence and the captions, the bottom and the rocker lie along
  //   the column at one scale in at most 55% of the room the screen leaves, never under 35% of the column, and the 3D takes
  //   the rest — so the preview fits without scrolling.
  // - At 820 and up (a computer's row, by width alone like every layout): the 3D in its window on the left, the bottom and
  //   the rocker standing nose up on the right at the row's full height — the room under the band, the sentence and the
  //   caption line — and the window takes every dot of width they leave.
  // A phone held sideways, or an iPhone with Safari's bar by a few dots, may still scroll, which the short-screen rule allows.
  const row = !useBelowShellWidth();
  const dims = useMemo(
    () =>
      dimensionsRow({
        outline: card.outline,
        outlineGeometry: buildOutline(card.outline),
        thickness: card.summary.centerThickness,
        volume: card.summary.volumeLitres,
        system,
      }),
    [card.outline, card.summary, system],
  );
  const bodyRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ width: 0, scale: 1, wireHeight: PREVIEW_WIRE_LEAST, rowHeight: 0, windowFrame: 0 });
  const shapes = useMemo(() => shopDrawingShapes(card.summary, facts), [card.summary, facts]);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const column = columnRef.current;
    if (!body || !column) return;
    const measure = () => {
      const style = getComputedStyle(body);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const drawings = column.querySelector<HTMLElement>("[data-shop-drawings]");
      if (row) {
        // Everything above the row (the band, the sentence and their gaps) and one caption line come off the body's height.
        const above = drawings ? drawings.getBoundingClientRect().top - column.getBoundingClientRect().top : 0;
        const caption = column.querySelector<HTMLElement>("[data-shop-drawing-box] > [data-shop-caption]");
        const captionLine = caption ? caption.getBoundingClientRect().height + parseFloat(getComputedStyle(caption).marginBottom) : 0;
        const rowHeight = Math.max(ROW_LEAST, body.clientHeight - padding - above - captionLine - FIT_SLACK);
        const windowBox = column.querySelector<HTMLElement>('[data-shop-drawing-box="wire"]');
        const ws = windowBox ? getComputedStyle(windowBox) : null;
        const windowFrame = ws
          ? parseFloat(ws.paddingTop) + parseFloat(ws.paddingBottom) + parseFloat(ws.borderTopWidth) + parseFloat(ws.borderBottomWidth)
          : 0;
        setFit((prev) =>
          Math.abs(prev.rowHeight - rowHeight) < 0.5 && Math.abs(prev.windowFrame - windowFrame) < 0.5 ? prev : { ...prev, rowHeight, windowFrame },
        );
        return;
      }
      let drawn = 0;
      for (const drawing of column.querySelectorAll("[data-shop-drawing]")) drawn += drawing.getBoundingClientRect().height;
      // Everything in the column but the drawings: the rating band, the sentence, the captions and the gaps.
      const others = column.getBoundingClientRect().height - drawn;
      const width = column.clientWidth;
      const room = body.clientHeight - padding - others - FIT_SLACK;
      const next = showWire ? previewWireFit(room, width, shapes) : { scale: previewFitScale(room, width, shapes), wireHeight: 0 };
      setFit((prev) =>
        Math.abs(prev.scale - next.scale) < 0.002 && Math.abs(prev.width - width) < 0.5 && Math.abs(prev.wireHeight - next.wireHeight) < 0.5
          ? prev
          : { ...prev, width, ...next },
      );
    };
    measure();
    const observer = new ResizeObserver(() => measure());
    observer.observe(body);
    observer.observe(column);
    return () => observer.disconnect();
  }, [shapes, showWire, row]);
  const fitWidth = !row && fit.scale < 1 && fit.width > 0 ? fit.width * fit.scale : null;
  const standingHeight = row && fit.rowHeight > 0 ? fit.rowHeight : null;
  const wireHeight = row ? Math.max(0, fit.rowHeight - fit.windowFrame) : fit.wireHeight;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex-none border-b border-surf-line-faint", BAND_PAD)}>
        <DialogTitle className="text-sm font-extrabold tracking-architectural text-surf-ink uppercase">
          <span className="sr-only">{card.name} — </span>
          {SHOP_COPY.heading}
        </DialogTitle>
        <p data-shop-preview-name className="line-clamp-2 text-[20px] leading-[1.2] font-semibold break-words text-surf-ink">
          {card.name}
        </p>
        {/* The credit row: a Pro maker's logo, small on a white plate so a dark paper logo reads on every theme, then
            "Shaped by …" (21-10, D-30). With neither, nothing — a free shaper's preview is exactly as it was. */}
        {(card.displayName !== null || (logo && logoBox)) && (
          <div data-shop-preview-credit className="flex items-center gap-2">
            {logo && logoBox && (
              // eslint-disable-next-line @next/next/no-img-element -- a data URL from the account, never optimised
              <img
                data-shop-preview-logo
                src={logo.src}
                width={logoBox.width}
                height={logoBox.height}
                style={{ width: `${logoBox.width}px`, height: `${logoBox.height}px` }}
                alt={card.displayName ?? SHOP_COPY.logo.alt}
                onError={() => setLogoBroken(true)}
                className="flex-none rounded-sm bg-white"
              />
            )}
            {card.displayName !== null && (
              <p data-shop-preview-shaped-by className="min-w-0 text-xs text-surf-ink-muted">
                {SHOP_COPY.preview.shapedBy(card.displayName)}
              </p>
            )}
          </div>
        )}
        {card.startedFromName !== null && (
          <p data-shop-preview-started-from className="text-xs text-surf-ink-muted">
            {SHOP_COPY.preview.startedFrom(card.startedFromName)}
          </p>
        )}
        {/* The order form's own seven dimensions, each caption over its value with its own unit (the founder, sketch 024
            round nineteen): one row on a computer, wrapping to two on a phone. */}
        <DialogDescription
          data-shop-preview-dims
          render={<div />}
          className="mt-1.5 flex flex-wrap gap-x-[18px] gap-y-1 text-surf-ink max-shell:gap-x-3.5"
        >
          {dims.map((cell) => (
            <span key={cell.label} data-shop-preview-dim className="flex flex-col">
              <span className="text-[9px] leading-[1.3] font-bold tracking-architectural text-surf-ink-muted uppercase">{cell.label}</span>
              <span className="text-[13px] leading-[1.3] font-semibold text-surf-ink tabular-nums">{cell.value}</span>
            </span>
          ))}
        </DialogDescription>
      </div>

      <div ref={bodyRef} className={cn("min-h-0 flex-1 overflow-y-auto", BAND_PAD)} data-shop-preview-body>
        <div
          ref={columnRef}
          data-shop-preview-fit={row ? "row" : fit.scale}
          className="mx-auto flex w-full max-w-[760px] flex-col gap-2 shell:max-w-none max-shell:[@media(max-height:500px)]:max-w-[560px]"
        >
          <RatingRow
            card={card}
            viewer={{ ...viewer, signedIn }}
            onRate={signedIn && !card.own && !fromHidden ? (stars) => rateModel(card.id, stars) : undefined}
            onRemove={signedIn && !card.own && !fromHidden ? () => removeRating(card.id) : undefined}
            onStatus={(text) => setStatus(text === null ? null : { text, tone: "muted" })}
            onSignIn={() => setSignInOpen(true)}
          />
          <p className="text-xs leading-[1.4] text-surf-ink-muted">{SHOP_COPY.preview.sentence}</p>
          {/* The 3D, then the bottom, then the rocker: stacked and lying below 820 dots; on a computer one row, the 3D in its
              faint window on the left and the two standing on the right (the founder, sketch 024 round eighteen). Their boxes
              stand at their own shapes while the board is on its way, and collapse if it cannot be loaded. */}
          {!failed && (
            <div data-shop-drawings className="flex flex-col gap-2 shell:flex-row shell:items-start shell:gap-6">
              {showWire && (
                <div
                  data-shop-drawing-box="wire"
                  className="shell:min-w-0 shell:flex-1 shell:self-stretch shell:rounded-[10px] shell:border shell:border-surf-line-faint shell:px-2.5 shell:pt-2 shell:pb-1.5"
                >
                  <div data-shop-caption="wire" className={cn(CAPTION_CLASS, "mb-1")}>
                    {SHOP_COPY.preview.wire}
                  </div>
                  {/* The MESH switch floats over the drawing's top-right corner, as the 3D page's Contour Stripes floats over its
                      viewer's (the founder, 2026-12-15). The wrapper adds no height and the row is out of flow, so neither
                      fit's measurement moves. */}
                  <div className="relative">
                    <ShopWireView model={wire.status === "ready" ? wire.model : null} height={wireHeight} mesh={mesh} />
                    <ViewerToolbar>
                      <ViewerToolbarButton
                        label={SHOP_COPY.preview.mesh}
                        pressed={mesh}
                        onClick={() => setMesh(!mesh)}
                        data-lock-exempt
                        data-shop-preview-mesh
                        className={COARSE_TOUCH_BOX}
                      >
                        <span className="flex h-6 items-center px-1.5 text-[10px] leading-none font-bold tracking-architectural uppercase">
                          {SHOP_COPY.preview.mesh}
                        </span>
                      </ViewerToolbarButton>
                    </ViewerToolbar>
                  </div>
                </div>
              )}
              <div data-shop-drawing-box="bottom" className="shell:flex-none shell:text-center">
                <div data-shop-caption="bottom" className={cn(CAPTION_CLASS, "mb-1 shell:whitespace-nowrap")}>
                  {facts ? SHOP_COPY.preview.bottom(shopBottomLine(facts)) : BOTTOM_WORD}
                </div>
                <ShopBottomView summary={card.summary} facts={facts} fitWidth={fitWidth} standingHeight={standingHeight} />
              </div>
              <div data-shop-drawing-box="rocker" className="shell:flex-none shell:text-center">
                <div data-shop-caption="rocker" className={cn(CAPTION_CLASS, "mb-1 shell:whitespace-nowrap")}>
                  {SHOP_COPY.preview.rocker}
                </div>
                <ShopRockerView summary={card.summary} facts={facts} fitWidth={fitWidth} standingHeight={standingHeight} />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={cn("flex flex-none flex-col gap-1 border-t border-surf-line-faint", BAND_PAD)}>
        <p
          data-shop-preview-status
          role="status"
          aria-live="polite"
          className={cn("text-xs empty:hidden", failed || status?.tone === "warning" ? "text-surf-warning-ink" : "text-surf-ink-muted")}
        >
          {failed ? SHOP_COPY.preview.loadFailed : (status?.text ?? null)}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* A hidden board's one moderation button, the founder's Unhide (quick 261213-363): plain ink, because it puts
              something back and removes nothing. */}
          {fromHidden && viewer.canHide && (
            <div data-shop-preview-moderation className="mr-auto flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                data-lock-exempt
                data-shop-preview-unhide
                disabled={unhiding}
                onClick={() => void unhide()}
                className={cn(FOOTER_BUTTON_CLASS, "whitespace-nowrap")}
              >
                {SHOP_COPY.preview.unhide}
              </Button>
            </div>
          )}
          {/* Report Board (signed in) stands at the footer's left, as the .brd preview's Cancel does (UI-SPEC § D). */}
          {signedIn && !fromHidden && (
            <div data-shop-preview-moderation className="mr-auto flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                data-lock-exempt
                data-shop-preview-report
                disabled={reported}
                onClick={() => setReportOpen(true)}
                className={cn(FOOTER_BUTTON_CLASS, "whitespace-nowrap")}
              >
                {SHOP_COPY.preview.report}
              </Button>
              {viewer.canHide && (
                <Button
                  type="button"
                  variant="ghost"
                  data-lock-exempt
                  data-shop-preview-hide
                  onClick={() => setHideOpen(true)}
                  className={cn(FOOTER_BUTTON_CLASS, "whitespace-nowrap text-surf-warning-ink hover:text-surf-warning-ink")}
                >
                  {SHOP_COPY.preview.hide}
                </Button>
              )}
            </div>
          )}
          <DialogClose
            render={<Button type="button" variant="outline" data-lock-exempt data-shop-preview-close className={FOOTER_BUTTON_CLASS} />}
          >
            {SHOP_COPY.preview.close}
          </DialogClose>
          <Button
            type="button"
            variant="outline"
            data-lock-exempt
            data-shop-preview-open-copy
            disabled={full.status !== "ready"}
            onClick={full.status === "ready" ? () => onOpenCopy(full.request) : undefined}
            className={cn(FOOTER_BUTTON_CLASS, PRIMARY_CLASS, "whitespace-nowrap")}
          >
            {SHOP_COPY.preview.openCopy}
          </Button>
        </div>
      </div>
      {signedIn && !fromHidden && <ReportDialog open={reportOpen} onOpenChange={setReportOpen} onSend={sendReport} />}
      {viewer.canHide && !fromHidden && <HideDialog open={hideOpen} onOpenChange={setHideOpen} boardName={card.name} onHide={hide} />}
      {!viewer.signedIn && <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} title={SHOP_COPY.rating.signInTitle} />}
    </div>
  );
}
