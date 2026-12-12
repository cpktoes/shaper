"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

interface ReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sends the report; the preview's status line says how it went, so this confirm closes once it settles. */
  onSend: () => Promise<void>;
}

/**
 * Report Board's one short confirm (Phase 21, 21-03; UI-SPEC § G, E09): `Report this board?`, one sentence saying the
 * board's name and number go to Shaper Assistant — and nothing about the reporter, who is never named (D-28) — and
 * `Cancel` / `Send Report`. No message is typed. The house's small dialog (`board-name-prompt.tsx`), nested inside the
 * preview so closing it comes back there; never inside a menu.
 */
export function ReportDialog({ open, onOpenChange, onSend }: ReportDialogProps) {
  const [sending, setSending] = useState(false);
  // Same render-phase reset as the delete confirm: a fresh opening is never left mid-send by the last one.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSending(false);
  }

  const handleSend = async () => {
    setSending(true);
    try {
      await onSend();
    } finally {
      setSending(false);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-shop-report-dialog className="border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-surf-ink">{SHOP_COPY.report.title}</DialogTitle>
          <DialogDescription className="text-surf-ink-muted">{SHOP_COPY.report.body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-shop-report-cancel />}>
            {SHOP_COPY.report.cancel}
          </DialogClose>
          <Button type="button" data-lock-exempt data-shop-report-send disabled={sending} onClick={() => void handleSend()}>
            {SHOP_COPY.report.send}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
