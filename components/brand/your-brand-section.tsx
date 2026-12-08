"use client";

/**
 * YOUR BRAND for a premium shaper (Phase 19, D-10, D-11, D-16, D-23; UI-SPEC § 2, § 4, § 5, § 8): the logo the account
 * already has, the five lines, the two layout tiles and the order-form box exactly as it prints, with a note whenever the
 * box drew the lines smaller, cut one, left a character off, or has no logo yet.
 *
 * Loaded on demand by `your-brand.tsx` (`next/dynamic`), because it draws the order form's own logo box through the sheet's
 * own renderer and fonts, which every other page must not carry.
 *
 * Like the rest of the dialog there is no Save (D-16). A line keeps a draft while it is typed in, and the tiles and the
 * preview redraw from it at every keystroke; it saves when the field is left, on Enter (focus kept, the MeasureField rule)
 * or when the dialog closes with a field still being typed in — and only when its trimmed value differs from the saved one
 * ("only a real change counts"). A layout tile stores at once when it differs from the one shown pressed. Every change goes
 * through the brand provider's setters, which apply it at once and save it behind (19-04).
 *
 * The logo shows on white paper and on the bay's wall colour. If a stored picture ever fails to show, the section behaves
 * as "no logo" until a new one is stored (UI E03's backstop).
 *
 * The logo's own controls (plan 19-07; D-06, D-07, D-16, D-19; UI-SPEC § 2, § 3, § 15, Amended 4 and 8): Upload Logo… —
 * Replace Logo… once a logo is stored — opens the picker inside the tap; the picked picture is resized to a PNG in the
 * browser (`logo-picture.ts`) while the old logo stays on screen, then stored at once through the provider, which saves it
 * behind. Remove Logo… asks first, in place, never in a second dialog. One polite status line under the buttons says what
 * is happening or what went wrong, in the contract's words, and is empty otherwise.
 */

import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";
import { useBrand } from "@/components/brand-provider";
import { SheetPageSvg } from "@/components/print-sheets/sheet-page-svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOGO_ACCEPT } from "@/lib/brand/logo-size";
import {
  BRAND_LINE_KEYS,
  BRAND_LINE_MAX,
  EMPTY_STORED_BRAND,
  preselectedLayout,
  type BrandLayout,
  type BrandLineKey,
  type BrandLines,
} from "@/lib/brand-preference";
import { BRAND_PREVIEW_PAGE_INDEX, BRAND_TILE_PAGE_INDEX, brandDraftInput, brandPreviewNotes, brandPreviewPage } from "./brand-preview";
import { prepareLogo, type LogoProblem } from "./logo-picture";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

const COPY = YOUR_BRAND_COPY;

/** How each field behaves on a phone's keyboard (UI-SPEC § 4's table). Nothing checks a phone's digits or an email's `@`. */
const FIELD_INPUT: Record<
  BrandLineKey,
  { inputMode: "text" | "tel" | "email"; autoComplete: string; autoCapitalize: "words" | "off" }
> = {
  name: { inputMode: "text", autoComplete: "organization", autoCapitalize: "words" },
  phone: { inputMode: "tel", autoComplete: "tel", autoCapitalize: "off" },
  address1: { inputMode: "text", autoComplete: "address-line1", autoCapitalize: "words" },
  address2: { inputMode: "text", autoComplete: "address-line2", autoCapitalize: "words" },
  contact: { inputMode: "email", autoComplete: "email", autoCapitalize: "off" },
};

const LAYOUTS: readonly BrandLayout[] = ["top", "left"];

const BLOCK_CLASS = "flex flex-col gap-2";
const BLOCK_LABEL_CLASS = "text-sm text-surf-ink";
const SWATCH_CLASS = "size-16 overflow-hidden rounded-md border border-surf-line";
const CAPTION_CLASS = "text-[11px] text-surf-ink-muted";
/** Remove Logo…: the Restore button's text-button class, in warning ink (UI-SPEC § 2). */
const REMOVE_LINK_CLASS =
  "focus-ring-accent cursor-pointer text-left text-[11px] font-bold text-surf-warning-ink coarse:flex coarse:min-h-11 coarse:items-center";
/** The confirm button's accent fill, the house's (`remove-blank-dialog.tsx`). */
const ACCENT_FILL_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

/** What the logo's status line is saying (UI-SPEC § "The logo's status line"); the DOM's `data-brand-logo-status`. */
type LogoStatus = "reading" | LogoProblem | "small" | "save-failed";

const STATUS_TEXT: Record<LogoStatus, string> = {
  reading: COPY.status.reading,
  "not-a-picture": COPY.status.notAPicture,
  "too-big": COPY.status.tooBig,
  "cannot-open": COPY.status.couldNotOpen,
  "too-much-detail": COPY.status.tooMuchDetail,
  small: COPY.status.small,
  "save-failed": COPY.status.saveFailed,
};

/** The two lines in muted ink; every other line is a refusal or a failure, in warning ink. */
const MUTED_STATUS: ReadonlySet<LogoStatus> = new Set<LogoStatus>(["reading", "small"]);

export function YourBrandSection({
  onConfirmingChange,
}: {
  /**
   * Told when Remove Logo…'s confirmation opens (with the function that closes it) and when it closes (null), so the
   * dialog can turn an Esc into "close the confirmation" rather than "close the settings" (UI-SPEC Amended 8).
   */
  onConfirmingChange?: (close: (() => void) | null) => void;
} = {}) {
  const { stored: storedOrNull, setBrandLine, setBrandLayout, setBrandLogo, logoSaveFailed, clearLogoSaveFailed } = useBrand();
  // The section is mounted only for a premium handoff, where the provider always holds a brand.
  const stored = storedOrNull ?? EMPTY_STORED_BRAND;

  /* -- the drafts: what is being typed, before it saves ---------------------------------------------------- */
  const [drafts, setDrafts] = useState<Partial<BrandLines>>({});
  const draftsRef = useRef<Partial<BrandLines>>({});
  const storedRef = useRef(stored);
  const setBrandLineRef = useRef(setBrandLine);
  useEffect(() => {
    storedRef.current = stored;
    setBrandLineRef.current = setBrandLine;
  });

  const typeDraft = useCallback((key: BrandLineKey, value: string) => {
    draftsRef.current = { ...draftsRef.current, [key]: value };
    setDrafts(draftsRef.current);
  }, []);

  // Saves a field's draft if its trimmed value is a real change, then drops the draft so the field shows the saved line.
  const commit = useCallback((key: BrandLineKey) => {
    const draft = draftsRef.current[key];
    if (draft === undefined) return;
    const rest = { ...draftsRef.current };
    delete rest[key];
    draftsRef.current = rest;
    setDrafts(rest);
    const next = draft.trim();
    if (next !== storedRef.current.lines[key].trim()) setBrandLineRef.current(key, next);
  }, []);

  // The dialog unmounts its popup on Done, ✕, Esc or a tap outside: a field still being typed in saves then.
  useEffect(() => {
    return () => {
      for (const key of BRAND_LINE_KEYS) {
        const draft = draftsRef.current[key];
        if (draft === undefined) continue;
        const next = draft.trim();
        if (next !== storedRef.current.lines[key].trim()) setBrandLineRef.current(key, next);
      }
      draftsRef.current = {};
    };
  }, []);

  /* -- the logo, and the backstop for a picture that fails to show ----------------------------------------- */
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const logo = stored.logo;
  const logoBroken = logo !== null && brokenSrc === logo.src;
  const shownLogo = logoBroken ? null : logo;
  const markBroken = useCallback(() => {
    if (logo !== null) setBrokenSrc(logo.src);
  }, [logo]);

  /* -- picking a picture: Upload Logo… / Replace Logo… ----------------------------------------------------- */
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
    clearLogoSaveFailed();
    // A cancelled picker: everything stays as it was (UI E02).
    if (!file) return;
    const id = ++pickRef.current;
    // The old logo (or the No logo box) stays on screen until the new picture is ready (UI E03, E07, E08).
    setStatus("reading");
    const prepared = await prepareLogo(file);
    if (id !== pickRef.current) return;
    if (!prepared.ok) {
      setStatus(prepared.problem);
      return;
    }
    // D-16: the swatches, tiles, preview, SUMMARY and the bay follow at once; the account write runs behind.
    setBrandLogo(prepared.logo);
    setStatus(prepared.small ? "small" : null);
  };

  /* -- Remove Logo…, confirmed in place --------------------------------------------------------------------- */
  const [confirming, setConfirming] = useState(false);
  const showConfirm = confirming && shownLogo !== null;
  // Where focus goes once the confirmation closes: back to Remove Logo… (kept), or to Upload Logo… (removed).
  const focusAfterRef = useRef<"remove" | "upload" | null>(null);

  const keepLogo = useCallback(() => {
    focusAfterRef.current = "remove";
    setConfirming(false);
  }, []);

  const removeLogo = () => {
    focusAfterRef.current = "upload";
    pickRef.current += 1; // a picture still being read never lands after the removal
    setStatus(null);
    setBrandLogo(null);
    setConfirming(false);
  };

  // Keep Logo takes focus when the question opens, so an accidental Enter keeps the logo; focus moves on when it closes.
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

  // The dialog hears of the open question (and how to close it), so an Esc closes the question rather than the settings.
  const onConfirmingChangeRef = useRef(onConfirmingChange);
  useEffect(() => {
    onConfirmingChangeRef.current = onConfirmingChange;
  });
  useEffect(() => {
    if (!showConfirm) return;
    onConfirmingChangeRef.current?.(keepLogo);
    return () => onConfirmingChangeRef.current?.(null);
  }, [showConfirm, keepLogo]);

  // A failed save is said until a newer pick or removal clears it (19-04's onGiveUp, UI-SPEC Amended 5).
  const shownStatus: LogoStatus | null = logoSaveFailed ? "save-failed" : status;

  /* -- the tiles and the preview, redrawn from the drafts --------------------------------------------------- */
  const pressed: BrandLayout = stored.layout ?? preselectedLayout(shownLogo);
  const tiles = useMemo(
    () =>
      Object.fromEntries(
        LAYOUTS.map((layout) => [layout, brandPreviewPage(brandDraftInput(stored, drafts, { layout, logoBroken }), "").page]),
      ) as Record<BrandLayout, ReturnType<typeof brandPreviewPage>["page"]>,
    [stored, drafts, logoBroken],
  );
  const preview = useMemo(
    () => brandPreviewPage(brandDraftInput(stored, drafts, { logoBroken }), COPY.preview.spokenName),
    [stored, drafts, logoBroken],
  );
  const notes = brandPreviewNotes(preview.fit, shownLogo !== null);

  const typedName = (drafts.name ?? stored.lines.name).trim();

  return (
    <>
      <div className={BLOCK_CLASS}>
        <div className={BLOCK_LABEL_CLASS}>{COPY.logo.label}</div>
        <div className="flex flex-wrap items-start gap-3">
          {shownLogo === null ? (
            <div
              data-brand-logo-box="empty"
              className="flex size-16 items-center justify-center rounded-md border border-dashed border-surf-line text-center text-[11px] text-surf-ink-muted"
            >
              {COPY.logo.empty}
            </div>
          ) : (
            <div data-brand-logo-box="stored" className="flex gap-2">
              <div className="flex flex-col items-center gap-1">
                <div className={`${SWATCH_CLASS} bg-white`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the account, never optimised */}
                  <img
                    src={shownLogo.src}
                    alt={typedName.length > 0 ? typedName : COPY.logo.alt}
                    onError={markBroken}
                    className="size-full object-contain p-1"
                  />
                </div>
                <span className={CAPTION_CLASS}>{COPY.logo.paper}</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className={`${SWATCH_CLASS} bg-(--surf-3d-room-wall)`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the same picture, a second look */}
                  <img src={shownLogo.src} alt="" aria-hidden onError={markBroken} className="size-full object-contain p-1" />
                </div>
                <span className={CAPTION_CLASS}>{COPY.logo.wall}</span>
              </div>
            </div>
          )}
          {showConfirm ? (
            // Beside the swatches where there is room, under them on a phone; never a second dialog over this one.
            <div data-brand-remove-confirm className="flex min-w-0 flex-1 basis-48 flex-col items-start gap-1">
              <p className="text-sm text-surf-ink">{COPY.remove.question}</p>
              <p className="text-xs text-surf-ink-muted">{COPY.remove.line}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                <Button ref={keepRef} type="button" variant="outline" onClick={keepLogo}>
                  {COPY.remove.keep}
                </Button>
                <Button type="button" onClick={removeLogo} className={ACCENT_FILL_CLASS}>
                  {COPY.remove.confirm}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-1">
              {/* Opens the picker inside the tap itself: Safari opens it from nowhere else. */}
              <Button ref={uploadRef} type="button" variant="outline" onClick={() => inputRef.current?.click()}>
                {shownLogo === null ? COPY.logo.upload : COPY.logo.replace}
              </Button>
              {shownLogo !== null && (
                <button ref={removeRef} type="button" className={REMOVE_LINK_CLASS} onClick={() => setConfirming(true)}>
                  {COPY.logo.remove}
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
            data-brand-logo-input
            onChange={(event) => void handlePick(event)}
          />
          {/* Always in the page, so a screen reader hears each change; across the row's full width, under the buttons.
              When empty it gives back the row gap above it, so an empty line adds no height. */}
          <p
            role="status"
            aria-live="polite"
            data-brand-logo-status={shownStatus ?? ""}
            className={`basis-full text-xs empty:-mt-3 ${
              shownStatus !== null && MUTED_STATUS.has(shownStatus) ? "text-surf-ink-muted" : "text-surf-warning-ink"
            }`}
          >
            {shownStatus === null ? null : STATUS_TEXT[shownStatus]}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {BRAND_LINE_KEYS.map((key) => {
          const field = COPY.fields[key];
          const behaviour = FIELD_INPUT[key];
          return (
            <label key={key} className="flex flex-col gap-1">
              <span className={BLOCK_LABEL_CLASS}>{field.label}</span>
              <Input
                type="text"
                data-brand-field={key}
                maxLength={BRAND_LINE_MAX[key]}
                inputMode={behaviour.inputMode}
                autoComplete={behaviour.autoComplete}
                autoCapitalize={behaviour.autoCapitalize}
                spellCheck={false}
                placeholder={field.placeholder}
                value={drafts[key] ?? stored.lines[key]}
                onChange={(event) => typeDraft(key, event.target.value)}
                onBlur={() => commit(key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commit(key);
                  }
                }}
                className="bg-surf-ground text-surf-ink"
              />
            </label>
          );
        })}
      </div>

      <div className={BLOCK_CLASS}>
        <div className={BLOCK_LABEL_CLASS}>{COPY.layout.label}</div>
        <div role="group" aria-label={COPY.layout.label} className="grid grid-cols-2 gap-1.5">
          {LAYOUTS.map((layout) => {
            const isPressed = layout === pressed;
            return (
              <button
                key={layout}
                type="button"
                aria-pressed={isPressed}
                aria-label={COPY.layout[layout].spoken}
                data-brand-layout={layout}
                // Only a real change counts: tapping the layout already shown pressed stores nothing.
                onClick={() => {
                  if (layout !== pressed) setBrandLayout(layout);
                }}
                className="focus-ring-accent flex cursor-pointer flex-col items-stretch gap-1 rounded-md p-0 text-center coarse:min-h-11"
              >
                <span
                  aria-hidden
                  className={`relative block w-full overflow-hidden rounded-[4px] border border-surf-line-faint ${
                    isPressed ? "ring-2 ring-surf-accent-ink" : ""
                  }`}
                >
                  <SheetPageSvg page={tiles[layout]} pageIndex={BRAND_TILE_PAGE_INDEX[layout]} />
                  {isPressed && (
                    <span className="absolute top-0.5 right-0.5 flex size-3.5 items-center justify-center rounded-full bg-surf-accent text-surf-on-accent">
                      <CheckIcon className="size-2.5" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="block w-full text-[11px] leading-tight text-surf-ink">{COPY.layout[layout].name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={BLOCK_CLASS}>
        <div className={BLOCK_LABEL_CLASS}>{COPY.preview.label}</div>
        <div data-brand-preview className="overflow-hidden rounded-md border border-surf-line-faint">
          <SheetPageSvg page={preview.page} pageIndex={BRAND_PREVIEW_PAGE_INDEX} />
        </div>
        {notes.map((note) => (
          <p key={note.kind} className="text-xs text-surf-ink-muted" data-brand-note={note.kind}>
            {note.text}
          </p>
        ))}
      </div>
    </>
  );
}
