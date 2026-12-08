"use client";

/**
 * One logo row of YOUR BRAND (Phase 19; plan 19-07's controls, made into a row by plan 19-09 for D-26): the swatch with
 * its caption under it, the row's Upload… / Replace… button and its Remove… text button — or, while it is asked, the
 * in-place removal question — the row's hidden picker, and the row's own status line across its full width. The Paper
 * row is the logo the order form prints; the Wall row is the optional second logo for the 3D bay's walls. Both take a
 * picture through the very same `prepareLogo` (the 1024 → 768 → 512 ladder, the 500,000-character cap and the same four
 * refusals; D-07, D-19), apply it at once and save it behind (D-16), each through its own setter and its own save.
 *
 * The question (UI-SPEC § 2, Amended 8, item 25): Keep first and focused when it opens, so an accidental Enter keeps the
 * logo; Keep returns focus to the row's Remove… button; Remove clears the logo, drops any picture still being read and
 * moves focus to the row's Upload… button. While it is open the row tells its owner how to close it
 * (`onQuestionChange`), so the dialog's Esc closes the question rather than the settings.
 */

import { type ChangeEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { BrandLogo, BrandLogoKind } from "@/lib/brand-preference";
import { LOGO_ACCEPT } from "@/lib/brand/logo-size";
import { prepareLogo, type LogoProblem, type PreparedLogo } from "./logo-picture";

/** What a row's status line is saying (UI-SPEC § "The logo's status line" and its wall table). */
export type LogoStatus = "reading" | LogoProblem | "small" | "save-failed";

/** The two lines in muted ink; every other line is a refusal or a failure, in warning ink. */
const MUTED_STATUS: ReadonlySet<LogoStatus> = new Set<LogoStatus>(["reading", "small"]);

/** The 64-px swatch's frame, shared by both rows' swatches. */
export const SWATCH_CLASS = "size-16 overflow-hidden rounded-md border border-surf-line";
/** The dashed `No logo` box. */
export const EMPTY_SWATCH_CLASS =
  "flex size-16 items-center justify-center rounded-md border border-dashed border-surf-line text-center text-[11px] text-surf-ink-muted";
const CAPTION_CLASS = "text-[11px] text-surf-ink-muted";
/** Remove…: the Restore button's text-button class, in warning ink (UI-SPEC § 2). */
const REMOVE_LINK_CLASS =
  "focus-ring-accent cursor-pointer text-left text-[11px] font-bold text-surf-warning-ink coarse:flex coarse:min-h-11 coarse:items-center";
/** The confirm button's accent fill, the house's (`remove-blank-dialog.tsx`). */
const ACCENT_FILL_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

/** Each row's own test hooks (UI-SPEC item 31): the Paper row keeps 19-07's names, the Wall row has its own. */
const HOOKS: Record<BrandLogoKind, { input: string; status: string; confirm: string }> = {
  paper: { input: "data-brand-logo-input", status: "data-brand-logo-status", confirm: "data-brand-remove-confirm" },
  wall: { input: "data-brand-wall-logo-input", status: "data-brand-wall-logo-status", confirm: "data-brand-wall-remove-confirm" },
};

export interface BrandLogoRowWords {
  upload: string;
  replace: string;
  remove: string;
  question: string;
  line: string;
  keep: string;
  confirm: string;
  status: Record<LogoStatus, string>;
}

export function BrandLogoRow({
  kind,
  logo,
  swatch,
  caption,
  words,
  setLogo,
  saveFailed,
  clearSaveFailed,
  asking,
  onAsk,
  onDone,
  onQuestionChange,
  note,
}: {
  kind: BrandLogoKind;
  /** This row's own stored logo (the Wall row's is the wall logo alone, even while its swatch shows the paper logo). */
  logo: BrandLogo | null;
  /** The 64-px box, drawn by the section (its look and its test hook differ by row). */
  swatch: ReactNode;
  caption: string;
  words: BrandLogoRowWords;
  setLogo: (logo: BrandLogo | null) => void;
  /** This row's own save gave up after its retries. */
  saveFailed: boolean;
  clearSaveFailed: () => void;
  /** This row's question is the one open (one at a time: the section holds which). */
  asking: boolean;
  onAsk: () => void;
  onDone: () => void;
  /** Told the function that closes the question while it is open, and null when it closes. */
  onQuestionChange?: (keep: (() => void) | null) => void;
  /** A line under the status line, the row's last item (the Wall row's hint, D-28). */
  note?: ReactNode;
}) {
  const hooks = HOOKS[kind];
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLButtonElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<LogoStatus | null>(null);
  // Counts picks, so a picture that finishes after a newer pick (or a removal) began is dropped, never stored over it.
  const pickRef = useRef(0);

  const handlePick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Emptied at once, so picking the very same file again still counts as a pick.
    input.value = "";
    setStatus(null);
    clearSaveFailed();
    // A cancelled picker: everything stays as it was (UI E02).
    if (!file) return;
    const id = ++pickRef.current;
    // The old logo (or the No logo box) stays on screen until the new picture is ready (UI E03, E07, E08).
    setStatus("reading");
    // `prepareLogo` guards the throwers it knows of; anything else it did not foresee must still end in the contract's
    // "couldn't be opened" line, never leave "Getting your logo ready…" on screen for good (code review IN-01).
    const prepared = await prepareLogo(file).catch((): PreparedLogo => ({ ok: false, problem: "cannot-open" }));
    if (id !== pickRef.current) return;
    if (!prepared.ok) {
      setStatus(prepared.problem);
      return;
    }
    // D-16: everything that shows this logo follows at once; the account write runs behind.
    setLogo(prepared.logo);
    setStatus(prepared.small ? "small" : null);
  };

  /* -- Remove…, confirmed in place -------------------------------------------------------------------------- */
  const showConfirm = asking && logo !== null;
  // Where focus goes once the question closes: back to Remove… (kept), or to Upload… (removed).
  const focusAfterRef = useRef<"remove" | "upload" | null>(null);

  const keep = useCallback(() => {
    focusAfterRef.current = "remove";
    onDone();
  }, [onDone]);

  const remove = () => {
    focusAfterRef.current = "upload";
    pickRef.current += 1; // a picture still being read never lands after the removal
    setStatus(null);
    setLogo(null);
    onDone();
  };

  // Keep takes focus when the question opens; focus moves on when it closes. A question closed because the other row's
  // opened moves focus nowhere.
  useEffect(() => {
    if (showConfirm) {
      keepRef.current?.focus();
      return;
    }
    const target = focusAfterRef.current;
    focusAfterRef.current = null;
    if (target === "remove") removeRef.current?.focus();
    else if (target === "upload") uploadRef.current?.focus();
  }, [showConfirm]);

  // The owner hears of the open question (and how to close it), so an Esc closes the question rather than the settings.
  const onQuestionChangeRef = useRef(onQuestionChange);
  useEffect(() => {
    onQuestionChangeRef.current = onQuestionChange;
  });
  useEffect(() => {
    if (!showConfirm) return;
    onQuestionChangeRef.current?.(keep);
    return () => onQuestionChangeRef.current?.(null);
  }, [showConfirm, keep]);

  // A failed save is said until a newer pick or removal clears it (19-04's onGiveUp, UI-SPEC Amended 5).
  const shownStatus: LogoStatus | null = saveFailed ? "save-failed" : status;

  return (
    <div data-brand-logo-row={kind} className="flex flex-wrap items-start gap-3">
      <div className="flex flex-col items-center gap-1">
        {swatch}
        <span className={CAPTION_CLASS}>{caption}</span>
      </div>
      {showConfirm ? (
        // Beside the swatch where there is room, under it on a phone; never a second dialog over this one.
        <div {...{ [hooks.confirm]: "" }} className="flex min-w-0 flex-1 basis-48 flex-col items-start gap-1">
          <p className="text-sm text-surf-ink">{words.question}</p>
          <p className="text-xs text-surf-ink-muted">{words.line}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button ref={keepRef} type="button" variant="outline" onClick={keep}>
              {words.keep}
            </Button>
            <Button type="button" onClick={remove} className={ACCENT_FILL_CLASS}>
              {words.confirm}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-1">
          {/* Opens the picker inside the tap itself: Safari opens it from nowhere else. */}
          <Button ref={uploadRef} type="button" variant="outline" onClick={() => inputRef.current?.click()}>
            {logo === null ? words.upload : words.replace}
          </Button>
          {logo !== null && (
            <button ref={removeRef} type="button" className={REMOVE_LINK_CLASS} onClick={onAsk}>
              {words.remove}
            </button>
          )}
        </div>
      )}
      {/* JPEG first, so an iPhone hands a HEIC photo over as a JPEG; no `capture`, so the camera is offered, never forced. */}
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={LOGO_ACCEPT}
        {...{ [hooks.input]: "" }}
        onChange={(event) => void handlePick(event)}
      />
      {/* Always in the page, so a screen reader hears each change; across the row's full width, under the buttons.
          When empty it gives back the row gap above it, so an empty line adds no height. */}
      <p
        role="status"
        aria-live="polite"
        {...{ [hooks.status]: shownStatus ?? "" }}
        className={`basis-full text-xs empty:-mt-3 ${
          shownStatus !== null && MUTED_STATUS.has(shownStatus) ? "text-surf-ink-muted" : "text-surf-warning-ink"
        }`}
      >
        {shownStatus === null ? null : words.status[shownStatus]}
      </p>
      {note}
    </div>
  );
}
