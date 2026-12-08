"use client";

/**
 * Holds the shaper's own brand (Phase 19, D-05, D-16), and is the one hook the order form, App Default Settings and the
 * 3D bay read and change it through.
 *
 * The server decides premium and hands down `locked`, `unreadable` or the stored brand (`lib/brand-server.ts`). For a
 * premium shaper the stored brand is held here, and every change applies to it at once — so `activeBrand`, what the
 * order form prints and the bay shows, follows the moment a line is typed or a logo picked — then saves behind on the
 * account through the house's write queue and its retry ladder (1 s, 4 s, 15 s; `lib/preference-handoff.ts`), like
 * Units and the fit defaults (D-16). Two queues:
 *
 * - the lines and layout: each save a per-field patch of only what changed (WR-02), gathered while a save is in flight
 *   exactly as `fit-defaults-provider.tsx` gathers, so a phone changing its phone line can't wipe an address another
 *   device just typed; a failure retries silently;
 * - the logo, with its width and height in the same write (D-06): when its ladder gives up, `logoSaveFailed` turns on,
 *   because a logo that silently failed to save would vanish on the next load (UI-SPEC Amended 5).
 *
 * The setters do nothing unless the server said premium; the actions check premium again on every write (D-05). Nothing
 * is kept in the browser — no storage and no mirror of any kind — so a shared computer that signs out keeps nothing.
 * `activeBrand` is set only for a premium shaper with a logo stored (D-23), else `null` and today's sheet prints.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { saveBrandLogo, saveBrandPreference } from "@/app/actions/brand";
import {
  activeBrandOf,
  applyBrandEdit,
  bayLogoOf,
  BRAND_LINE_MAX,
  type BayLogo,
  type BrandHandoff,
  type BrandLayout,
  type BrandLineKey,
  type BrandLogo,
  type BrandPatch,
  type SheetBrand,
  type StoredBrand,
} from "@/lib/brand-preference";
import { createPreferenceWriteQueue, type PreferenceWriteQueue } from "@/lib/preference-handoff";

/** A logo as the logo save sends it: the PNG data URL and its size, or `null` to remove it. */
type LogoUpload = { dataUrl: string; width: number; height: number } | null;

interface BrandContextValue {
  handoff: BrandHandoff;
  /** The premium shaper's brand as it stands now, every change included; `null` unless the server said premium. */
  stored: StoredBrand | null;
  activeBrand: SheetBrand | null;
  /**
   * The logo the 3D bay's walls hang (D-26): the wall logo whenever one is stored, else the paper logo, else `null` for
   * the founder's two. Only for a premium shaper.
   */
  bayLogo: BayLogo | null;
  setBrandLine: (key: BrandLineKey, value: string) => void;
  setBrandLayout: (layout: BrandLayout) => void;
  setBrandLogo: (logo: BrandLogo | null) => void;
  /** True once the last logo change could not be saved after every retry; cleared by the next logo change. */
  logoSaveFailed: boolean;
  clearLogoSaveFailed: () => void;
}

const BrandContext = createContext<BrandContextValue | null>(null);

function storedOf(handoff: BrandHandoff): StoredBrand | null {
  return handoff.kind === "premium" ? handoff.brand : null;
}

export function BrandProvider({ handoff, children }: { handoff: BrandHandoff; children: ReactNode }) {
  const [stored, setStored] = useState<StoredBrand | null>(() => storedOf(handoff));
  const [edited, setEdited] = useState(false);
  const [seenHandoff, setSeenHandoff] = useState(handoff);
  const [logoSaveFailed, setLogoSaveFailed] = useState(false);

  // A new handoff from the server (a sign-in, a sign-out, a page refresh after another save) is taken as the brand —
  // unless it is still premium and the shaper has already changed the brand here, where this tab's own changes are the
  // newest and are saving behind, so a refresh drawn before they landed must not put the old lines back.
  if (handoff !== seenHandoff) {
    const stillPremium = handoff.kind === "premium" && seenHandoff.kind === "premium";
    setSeenHandoff(handoff);
    if (!(stillPremium && edited)) {
      setStored(storedOf(handoff));
      setEdited(false);
    }
  }

  const premium = handoff.kind === "premium";

  /* -- the background account writes ------------------------------------------------------------------------- */
  const unsavedPatchRef = useRef<BrandPatch>({});
  const linesQueueRef = useRef<PreferenceWriteQueue<BrandPatch> | null>(null);
  const logoQueueRef = useRef<PreferenceWriteQueue<LogoUpload> | null>(null);

  const getLinesQueue = useCallback((): PreferenceWriteQueue<BrandPatch> => {
    if (linesQueueRef.current === null) {
      linesQueueRef.current = createPreferenceWriteQueue<BrandPatch>({
        save: async (sent) => {
          await saveBrandPreference(sent);
          const unsaved = unsavedPatchRef.current as Record<string, unknown>;
          const saved = sent as Record<string, unknown>;
          for (const key of Object.keys(saved)) {
            if (Object.prototype.hasOwnProperty.call(unsaved, key) && unsaved[key] === saved[key]) delete unsaved[key];
          }
        },
        setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      });
    }
    return linesQueueRef.current;
  }, []);

  const getLogoQueue = useCallback((): PreferenceWriteQueue<LogoUpload> => {
    if (logoQueueRef.current === null) {
      logoQueueRef.current = createPreferenceWriteQueue<LogoUpload>({
        save: (sent) => saveBrandLogo(sent),
        setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
        onGiveUp: () => setLogoSaveFailed(true),
      });
    }
    return logoQueueRef.current;
  }, []);

  // Nothing keeps firing after the provider is gone.
  useEffect(() => {
    return () => {
      linesQueueRef.current?.dispose();
      logoQueueRef.current?.dispose();
    };
  }, []);

  const saveLinesPatch = useCallback(
    (patch: BrandPatch) => {
      unsavedPatchRef.current = { ...unsavedPatchRef.current, ...patch };
      getLinesQueue().request({ ...unsavedPatchRef.current });
    },
    [getLinesQueue],
  );

  /* -- the setters: each applies at once, then saves behind; nothing at all unless premium -------------------- */
  const setBrandLine = useCallback(
    (key: BrandLineKey, value: string) => {
      if (!premium) return;
      // Kept within its cap here, so the server never refuses a line the screen is showing.
      const kept = value.slice(0, BRAND_LINE_MAX[key]);
      setStored((current) => (current ? applyBrandEdit(current, { kind: "line", key, value: kept }) : current));
      setEdited(true);
      saveLinesPatch({ [key]: kept } as BrandPatch);
    },
    [premium, saveLinesPatch],
  );

  const setBrandLayout = useCallback(
    (layout: BrandLayout) => {
      if (!premium) return;
      setStored((current) => (current ? applyBrandEdit(current, { kind: "layout", layout }) : current));
      setEdited(true);
      saveLinesPatch({ layout });
    },
    [premium, saveLinesPatch],
  );

  const setBrandLogo = useCallback(
    (logo: BrandLogo | null) => {
      if (!premium) return;
      setStored((current) => (current ? applyBrandEdit(current, { kind: "logo", logo }) : current));
      setEdited(true);
      setLogoSaveFailed(false);
      getLogoQueue().request(logo ? { dataUrl: logo.src, width: logo.width, height: logo.height } : null);
    },
    [premium, getLogoQueue],
  );

  const clearLogoSaveFailed = useCallback(() => setLogoSaveFailed(false), []);

  const activeBrand = useMemo(
    () => (premium && stored ? activeBrandOf({ kind: "premium", brand: stored }) : null),
    [premium, stored],
  );

  const bayLogo = useMemo(
    () => (premium && stored ? bayLogoOf({ kind: "premium", brand: stored }) : null),
    [premium, stored],
  );

  const value = useMemo(
    () => ({
      handoff,
      stored: premium ? stored : null,
      activeBrand,
      bayLogo,
      setBrandLine,
      setBrandLayout,
      setBrandLogo,
      logoSaveFailed,
      clearLogoSaveFailed,
    }),
    [handoff, premium, stored, activeBrand, bayLogo, setBrandLine, setBrandLayout, setBrandLogo, logoSaveFailed, clearLogoSaveFailed],
  );
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export function useBrand(): BrandContextValue {
  const value = useContext(BrandContext);
  if (!value) throw new Error("useBrand must be used inside BrandProvider");
  return value;
}
