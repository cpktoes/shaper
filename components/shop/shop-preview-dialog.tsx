"use client";

import { useEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
import { openShopBoard } from "@/app/actions/shop-board";
import { BAND_PAD, CAPTION_CLASS, FOOTER_BUTTON_CLASS, PRIMARY_CLASS } from "@/components/3d/brd-preview-dialog";
import { THREE_D_COPY } from "@/components/3d/three-d-copy";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { FULL_SCREEN_CLASS, LARGE_DIALOG_CLASS } from "@/components/rocker/blank-picker-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useUnits } from "@/components/units-provider";
import { formatSummaryLine } from "@/lib/geometry/summary-line";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { ShopCard, ShopViewer } from "@/lib/shop/shop-board";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { cn } from "@/lib/utils";
import { RatingRow } from "./rating-row";
import { shopBoardFacts, shopBottomLine, ShopBottomView, ShopSideView, ShopTopView } from "./shop-preview-drawings";

/** `BOTTOM`, the caption's first word, standing alone until the board's bottom is known. */
const BOTTOM_WORD = SHOP_COPY.preview.bottom("").split(" · ")[0];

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
export default function ShopPreviewDialog({ card, viewer, onOpenChange, onOpenCopy, finalFocus, children }: ShopPreviewDialogProps) {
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
        {card && <PreviewBody key={card.id} card={card} viewer={viewer} onOpenCopy={onOpenCopy} />}
        {children}
      </DialogContent>
    </Dialog>
  );
}

type FullBoard = { status: "loading" } | { status: "ready"; request: ShopCopyRequest } | { status: "failed" };

function PreviewBody({ card, viewer, onOpenCopy }: { card: ShopCard; viewer: ShopViewer; onOpenCopy: (request: ShopCopyRequest) => void }) {
  const { system } = useUnits();
  const [full, setFull] = useState<FullBoard>({ status: "loading" });

  // The rest of the board, fetched once per opening (this body remounts for each card). A late answer for a closed preview
  // is dropped.
  useEffect(() => {
    let live = true;
    openShopBoard(card.id)
      .then((result) => {
        if (!live) return;
        setFull(result.ok ? { status: "ready", request: { fields: result.fields, startedFrom: result.startedFrom } } : { status: "failed" });
      })
      .catch(() => {
        if (live) setFull({ status: "failed" });
      });
    return () => {
      live = false;
    };
  }, [card.id]);

  const failed = full.status === "failed";
  // The side and bottom drawings' facts, worked out once when the board lands.
  const facts = useMemo(() => (full.status === "ready" ? shopBoardFacts(full.request.fields) : null), [full]);
  // Sign in to rate (signed out): the sign-in popup, nested over the preview so closing it comes back here.
  const [signInOpen, setSignInOpen] = useState(false);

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
        {card.displayName !== null && (
          <p data-shop-preview-shaped-by className="text-xs text-surf-ink-muted">
            {SHOP_COPY.preview.shapedBy(card.displayName)}
          </p>
        )}
        {card.startedFromName !== null && (
          <p data-shop-preview-started-from className="text-xs text-surf-ink-muted">
            {SHOP_COPY.preview.startedFrom(card.startedFromName)}
          </p>
        )}
        <DialogDescription data-shop-preview-dims className="text-xs text-surf-ink-muted">
          {formatSummaryLine(card.summary, system)}
        </DialogDescription>
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto", BAND_PAD)} data-shop-preview-body>
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3 [@media(max-height:500px)]:max-w-[560px]">
          <RatingRow card={card} viewer={viewer} onSignIn={() => setSignInOpen(true)} />
          <p className="text-sm text-surf-ink">{SHOP_COPY.preview.sentence}</p>
          <div>
            <div data-shop-caption="top" className={cn(CAPTION_CLASS, "mb-1")}>
              {THREE_D_COPY.previewTopView}
            </div>
            <ShopTopView outline={card.outline} fins={facts?.placement ?? null} />
          </div>
          {/* The side and the bottom: their boxes stand at their own shapes while the board is on its way, and collapse
              if it cannot be loaded. */}
          {!failed && (
            <>
              <div>
                <div data-shop-caption="side" className={cn(CAPTION_CLASS, "mb-1")}>
                  {SHOP_COPY.preview.sideView}
                </div>
                <ShopSideView summary={card.summary} facts={facts} />
              </div>
              <div>
                <div data-shop-caption="bottom" className={cn(CAPTION_CLASS, "mb-1")}>
                  {facts ? SHOP_COPY.preview.bottom(shopBottomLine(facts)) : BOTTOM_WORD}
                </div>
                <ShopBottomView summary={card.summary} facts={facts} />
              </div>
            </>
          )}
        </div>
      </div>

      <div className={cn("flex flex-none flex-col gap-1 border-t border-surf-line-faint", BAND_PAD)}>
        <p data-shop-preview-status role="status" aria-live="polite" className="text-xs text-surf-warning-ink empty:hidden">
          {failed ? SHOP_COPY.preview.loadFailed : null}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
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
      {!viewer.signedIn && <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} title={SHOP_COPY.rating.signInTitle} />}
    </div>
  );
}
