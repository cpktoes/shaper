"use client";

/**
 * The window a shaper sees when their plan has no room for another board (Phase 28, D-02, D-03). Pressing Save on a new
 * board at a full rack opens it: what the plan saves, how many they have, the two ways to make room, and that the board
 * on screen stays open. Its buttons are Not Now, Save as a File, Go to My Boards and See Plans; the top plan has no
 * plan above it, so its window has no See Plans.
 *
 * The same window answers two other refusals, each with See Plans and Not Now only: a copy that the rack has no room
 * for (D-17), and a board that can't go private because every private board the plan keeps is used (D-07). Neither has
 * a never-saved board on screen, so neither offers a file or a way back to the rack.
 *
 * Save as a File keeps the never-saved board as the app's own board file, the one Open a board file already reads. The
 * file is made inside the press itself, with nothing awaited first: Safari, an iPhone's above all, refuses a download
 * that starts after the tap has gone stale. The window stays open afterwards and says the file's name.
 *
 * It is mounted once, in the root layout beside the display name's box and never inside a menu, and it is drawn on the
 * lock window's pattern: the lock window's edge and dimmed ground, no close cross, and focus starting on Not Now, so Enter or Space on a
 * window nobody asked for closes it and never leaves the page.
 *
 * It changes no board. It imports neither the design's store nor any Server Action: everything it shows and the fields
 * it writes to a file arrive in what `showLimit` was handed (`components/limits/limits-source.test.ts`).
 */

import Link from "next/link";
import { useRef, useState } from "react";
import { useBoardLimit, type LimitShown } from "@/components/limits/board-limit-provider";
import { LIMIT_COPY, limitWindowWords, saveFileName } from "@/components/limits/limit-copy";
import { LOCK_EDGE, LOCK_OVERLAY } from "@/components/locks/plan-lock-dialog";
import { downloadBoardFile } from "@/components/setup/board-file-download";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { nextTierOf } from "@/lib/entitlements/board-limits";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { cn } from "@/lib/utils";

/** See Plans stands out the way the lock window's does: the accent fill, with the ink that reads on it. */
const SEE_PLANS_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85 hover:text-surf-on-accent";

/** The home page, where the Board Rack is. */
const MY_BOARDS_ROUTE = "/";

export function BoardLimitWindow() {
  const { shown, close } = useBoardLimit();
  // What was last shown stays drawn while the window closes, so its words never blank out on the way.
  const [drawn, setDrawn] = useState<LimitShown | null>(null);
  // The line under the buttons after Save as a File: the file's name, or that it could not be made.
  const [fileNote, setFileNote] = useState<string | null>(null);
  if (shown !== null && shown !== drawn) {
    setDrawn(shown);
    setFileNote(null);
  }
  const limit = shown ?? drawn;

  const handleOpenChange = (open: boolean) => {
    if (!open) close();
  };

  return (
    <Dialog open={shown !== null} onOpenChange={handleOpenChange}>
      {limit !== null && <LimitContent limit={limit} fileNote={fileNote} onFileNote={setFileNote} onLeave={close} />}
    </Dialog>
  );
}

/** The window's own content: the words for what was refused, and its buttons. */
function LimitContent({
  limit,
  fileNote,
  onFileNote,
  onLeave,
}: {
  limit: LimitShown;
  fileNote: string | null;
  onFileNote: (note: string) => void;
  /** Closes the window as a link takes the shaper to another page. */
  onLeave: () => void;
}) {
  const notNowRef = useRef<HTMLButtonElement>(null);
  const words = limitWindowWords(limit);
  const hasPlanAbove = nextTierOf(limit.room.tier) !== null;

  /** Inside the press, with nothing awaited first (Safari saves a file only inside the tap). The window stays open. */
  const saveAsFile = () => {
    if (limit.kind !== "save") return;
    try {
      onFileNote(LIMIT_COPY.savedAsFile(downloadBoardFile(saveFileName(limit.name), limit.fields)));
    } catch {
      onFileNote(LIMIT_COPY.saveFileFailed);
    }
  };

  return (
    <DialogContent
      data-board-limit={limit.kind}
      showCloseButton={false}
      overlay={LOCK_OVERLAY}
      // Focus starts on Not Now (D-02): Enter or Space on a window nobody asked for closes it, and never leaves the page.
      initialFocus={notNowRef}
      className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-sm", LOCK_EDGE)}
    >
      <DialogHeader>
        <DialogTitle data-board-limit-title className="leading-snug text-surf-ink">
          {words.title}
        </DialogTitle>
        <DialogDescription data-board-limit-body className="text-surf-ink">
          {words.body}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DialogClose render={<Button ref={notNowRef} type="button" variant="outline" data-lock-exempt data-board-limit-not-now />}>
            {LIMIT_COPY.notNow}
          </DialogClose>
          {limit.kind === "save" && (
            <>
              <Button type="button" variant="outline" data-lock-exempt data-board-limit-save-file onClick={saveAsFile}>
                {LIMIT_COPY.saveFile}
              </Button>
              {/* Through `cn`, as the Button itself does: it drops the base style's see-through edge, so this link draws
                  the same edge as the two buttons beside it. */}
              <Link href={MY_BOARDS_ROUTE} data-board-limit-my-boards onClick={onLeave} className={cn(buttonVariants({ variant: "outline" }))}>
                {LIMIT_COPY.myBoards}
              </Link>
            </>
          )}
          {hasPlanAbove && (
            <Link href={PRICING_ROUTE} data-board-limit-see-plans onClick={onLeave} className={cn(buttonVariants(), SEE_PLANS_CLASS)}>
              {LIMIT_COPY.seePlans}
            </Link>
          )}
        </div>
        {/* Always in the page, empty until Save as a File is pressed, so a screen reader hears the line when it arrives. */}
        <p data-board-limit-file-note role="status" aria-live="polite" className="text-sm text-surf-ink-muted [&:not(:empty)]:mt-3">
          {fileNote}
        </p>
      </div>
    </DialogContent>
  );
}
