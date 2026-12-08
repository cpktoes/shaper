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
 * The logo's own controls — upload, replace, remove and the status line — are plan 19-07's; this section shows the logo
 * the account already has, on white paper and on the bay's wall colour. If a stored picture ever fails to show, the
 * section behaves as "no logo" until a new one is stored (UI E03's backstop).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";
import { useBrand } from "@/components/brand-provider";
import { SheetPageSvg } from "@/components/print-sheets/sheet-page-svg";
import { Input } from "@/components/ui/input";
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

export function YourBrandSection() {
  const { stored: storedOrNull, setBrandLine, setBrandLayout } = useBrand();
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
