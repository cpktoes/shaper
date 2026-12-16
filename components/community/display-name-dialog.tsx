"use client";

/**
 * The one dialog that asks a signed-in shaper for a display name (Phase 21, D-36; UI-SPEC § K, "Amended 2026-12-12"):
 * `Pick a display name`, one sentence, the Display name box and one button, `Save`.
 *
 * - **When it opens.** On any page, when the community hand-off says signed in, read cleanly (`nameRead`) and no name
 *   stored — `shouldAskDisplayName`, with the provider's current name in place of the hand-off's, so a saved name closes it
 *   at once. Never from the browser's own sign-in state (Clerk's refresh after sign-in lands a moment later), never on a
 *   failed read, never for a signed-out visitor. Every account with no name is asked once, the founder's included.
 *   The server's refusal of a public write (a board going into the Shop from an account with no name; quick 261215-s5k)
 *   opens it too, even when this tab thought a name was there (`askedByServer`); a saved name closes it.
 * - **It cannot be dismissed (D-36).** Held open by `open`, with `disablePointerDismissal` and no close button, and an
 *   `onOpenChange` that ignores every request to close: Escape and a tap outside do nothing. Only a saved name closes it.
 * - **A Pro's brand name is ready.** The form is mounted while the popup is open, so its first draft is worked out the
 *   moment it opens: for a Pro, the same brand name App Default Settings' `Use my brand name` offers, cut to 32; else empty.
 * - **Refusals.** One line under the box, `data-reason` `blocked-name | taken | empty | reserved | failed`: the refusals in
 *   the destructive ink, a failed save in the warning ink (the write queue keeps retrying behind it). Any change to the box
 *   clears it; the typed name stays for fixing. A refusal never says who holds a name.
 * - **The way out.** A quiet `Sign out` line at the foot (the founder, 2026-12-12), in its own file so this one never
 *   imports Clerk.
 * - **The install note (quick 261212-w3q).** Between the Display name box and the Save row, how to install the app on this
 *   device and that a bigger screen helps (`components/install/install-note.tsx`, the words in
 *   `lib/install/install-copy.ts`). It adds no button unless the browser has offered its own install, when an Install key
 *   joins it (never submitting the name); the popup takes App Default Settings' height cap and scrolls inside itself, so
 *   Save and Sign out can always be reached on a short screen.
 *
 * Mounted once in `app/layout.tsx`, a sibling of `<SiteNav />` under `CommunityProvider` — never inside a menu, whose
 * typeahead would take its keys. Imports neither the word list nor anything server-side.
 */

import { useState, type FormEvent } from "react";
import { BLOCK_LABEL_CLASS } from "@/components/app-settings-styles";
import { useBrand } from "@/components/brand-provider";
import { useCommunity, type DisplayNameSave } from "@/components/community-provider";
import { DisplayNameSignOut } from "@/components/community/display-name-sign-out";
import { InstallNote } from "@/components/install/install-note";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { shouldAskDisplayName } from "@/lib/shop/display-name-choice";
import { DISPLAY_NAME_MAX } from "@/lib/shop/display-name-limit";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

const COPY = SHOP_COPY.displayNameChoice;

/** The app's primary action, copied from `components/setup/make-public-dialog.tsx` (21-04's confirm grammar). */
const PRIMARY_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

type Refusal = Extract<DisplayNameSave, { ok: false }>["reason"];

/** The one sentence each refusal shows. */
function refusalLine(reason: Refusal): string {
  switch (reason) {
    case "blocked-name":
      return SHOP_COPY.blockedName;
    case "taken":
      return COPY.taken;
    case "empty":
      return COPY.empty;
    case "reserved":
      return COPY.reserved;
    case "failed":
      return SHOP_COPY.rack.toggleFailed;
  }
}

export function DisplayNameDialog() {
  const { handoff, displayName, askedByServer } = useCommunity();
  const open = shouldAskDisplayName(
    handoff.kind === "signed-in"
      ? { kind: "signed-in", nameRead: handoff.nameRead, displayName, askedByServer }
      : { kind: "signed-out" },
  );

  return (
    <Dialog
      open={open}
      disablePointerDismissal
      onOpenChange={() => {
        // D-36: Escape and a tap outside must do nothing; only a saved name closes this dialog.
      }}
    >
      <DialogContent data-display-name-dialog showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DisplayNameForm />
      </DialogContent>
    </Dialog>
  );
}

function DisplayNameForm() {
  const { handoff, save } = useCommunity();
  const { stored: brand } = useBrand();
  const [draft, setDraft] = useState(() => {
    const brandName = handoff.kind === "signed-in" && handoff.premium ? (brand?.lines.name.trim() ?? "") : "";
    return brandName.slice(0, DISPLAY_NAME_MAX);
  });
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [busy, setBusy] = useState(false);

  const empty = draft.trim() === "";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (empty || busy) return;
    setBusy(true);
    const result = await save(draft);
    setBusy(false);
    // On a saved name the provider's name changes and the dialog closes by itself.
    if (!result.ok) setRefusal(result.reason);
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{COPY.dialogTitle}</DialogTitle>
        <DialogDescription>{COPY.dialogLead}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1">
          <span className={BLOCK_LABEL_CLASS}>{SHOP_COPY.settings.label}</span>
          <Input
            type="text"
            data-display-name-dialog-field
            maxLength={DISPLAY_NAME_MAX}
            autoComplete="nickname"
            autoCapitalize="words"
            spellCheck={false}
            value={draft}
            aria-invalid={(refusal !== null && refusal !== "failed") || undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              setRefusal(null);
            }}
            className="bg-surf-ground text-surf-ink"
          />
        </label>
        {refusal !== null && (
          <p
            role="alert"
            data-display-name-dialog-error
            data-reason={refusal}
            className={refusal === "failed" ? "text-xs text-surf-warning-ink" : "text-sm text-destructive"}
          >
            {refusalLine(refusal)}
          </p>
        )}
      </div>
      <InstallNote place="name-box" />
      <DialogFooter className="flex-col sm:flex-col sm:items-end">
        <Button type="submit" data-display-name-dialog-save className={PRIMARY_CLASS} disabled={empty || busy}>
          {COPY.save}
        </Button>
        <DisplayNameSignOut />
      </DialogFooter>
    </form>
  );
}
