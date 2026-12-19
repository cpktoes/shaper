"use client";

/**
 * The Camera button at the left end of TEMPLATE's VIEWER toolbar and its Photo Guide menu (Phase 23, D-01, D-02, D-14,
 * D-21). In its own file so TEMPLATE's editor holds the same toolbar buttons it always did: it is appended last in the
 * toolbar's row, and the row draws right to left, so it is the leftmost button and nothing that was there moves.
 *
 * The menu is a Popover, not a Menu (a Menu's typeahead takes the keys of the slider a later plan adds), opened under
 * the button and kept inside the window on a phone. Its rows are a column that later rows join without reshaping it.
 * Free for everyone, signed in or not: no lock, no Pro mark, no sign-in check (D-14). It only changes what is seen, so
 * every control is `data-lock-exempt`.
 */
import { CameraIcon, CrosshairIcon, UploadIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import { COARSE_TOUCH_BOX } from "@/components/viewer/zoom-viewport";
import { cn } from "@/lib/utils";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import type { PhotoLengthNote } from "@/lib/geometry/photo-guide-text";
import type { PhotoGuideHostState } from "./photo-guide-host";

const ROW_CLASS =
  "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-surf-ink outline-none hover:bg-surf-accent hover:text-surf-on-accent focus-visible:ring-2 focus-visible:ring-surf-accent-ink coarse:min-h-11 [&_svg]:size-4 [&_svg]:flex-none [&_svg]:text-surf-ink-muted hover:[&_svg]:text-surf-on-accent";

function MenuRow({ icon, children, onClick, row }: { icon: ReactNode; children: ReactNode; onClick: () => void; row: string }) {
  return (
    <button type="button" data-lock-exempt data-photo-row={row} className={ROW_CLASS} onClick={onClick}>
      {icon}
      {children}
    </button>
  );
}

/**
 * The two notes D-02 and D-08 put under the menu's rows and at the foot of the Pick the Tips view: the length note, with
 * the board's live length in bold (built by `photoLengthNote`, never formatted here), then the privacy line.
 */
export function PhotoNotes({ lengthNote, className }: { lengthNote: PhotoLengthNote; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1 text-xs leading-[1.45] text-surf-ink-muted", className)}>
      <p data-photo-length-note>
        {lengthNote.before}
        <b className="font-semibold text-surf-ink">{lengthNote.length}</b>
        {lengthNote.after}
      </p>
      <p data-photo-privacy-note>{PHOTO_GUIDE_COPY.privacy}</p>
    </div>
  );
}

export function PhotoGuideButton({ host }: { host: PhotoGuideHostState }) {
  const hasPhoto = host.photo !== null;
  return (
    <Popover open={host.menuOpen} onOpenChange={(open) => host.setMenuOpen(open)}>
      <PopoverTrigger
        render={
          <ViewerToolbarButton
            label={PHOTO_GUIDE_COPY.button}
            data-photo-guide-button
            data-lock-exempt
            className={cn("data-popup-open:bg-surf-accent data-popup-open:text-surf-on-accent", COARSE_TOUCH_BOX)}
          >
            <CameraIcon className="size-6" />
          </ViewerToolbarButton>
        }
      />
      <PopoverContent data-photo-menu side="bottom" align="start" className="w-[300px] p-1.5">
        <div className="flex flex-col gap-0.5">
          <div className="mb-1 flex items-center gap-2 border-b border-surf-line-faint px-2.5 py-2">
            <CameraIcon className="size-4 text-surf-ink-muted" aria-hidden />
            <PopoverTitle>{PHOTO_GUIDE_COPY.heading}</PopoverTitle>
          </div>
          <MenuRow row="upload" icon={<UploadIcon aria-hidden />} onClick={host.chooseFile}>
            {hasPhoto ? PHOTO_GUIDE_COPY.replace : PHOTO_GUIDE_COPY.upload}
          </MenuRow>
          {hasPhoto && (
            <MenuRow row="again" icon={<CrosshairIcon aria-hidden />} onClick={host.pickAgain}>
              {PHOTO_GUIDE_COPY.pickAgain}
            </MenuRow>
          )}
          {host.problem !== null && (
            <p role="alert" data-photo-problem className="px-2.5 py-1.5 text-xs leading-[1.45] text-surf-warning-ink">
              {host.problem}
            </p>
          )}
          <PhotoNotes lengthNote={host.lengthNote} className="px-2.5 pt-1.5 pb-1" />
        </div>
      </PopoverContent>
    </Popover>
  );
}
