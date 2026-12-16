"use client";

/**
 * Holds the shaper's own display name (Phase 21, D-04, D-22), and is the one hook App Default Settings' COMMUNITY group
 * reads and saves it through.
 *
 * The server decides everything and hands down `signed-out` or `signed-in` with the stored name and the premium flag
 * (the layout's `resolveCommunityHandoff`); the browser never sees a claim. A save goes through the house's write queue and its retry
 * ladder (1 s, 4 s, 15 s; `lib/preference-handoff.ts`), like Units and the brand's lines. Two ways a save can fail, told
 * apart as `lib/brand/lines-saves.ts` tells them:
 *
 * - the server refused the name (`{ saved: false, reason }` with `blocked-name`, or since 21-11 `taken`, `empty` or
 *   `reserved`): terminal — no retry, nothing stored, and the save answers that reason so the field or the dialog can say
 *   its one sentence;
 * - anything else (the network threw, or the server declined with no reason): `failed`, and the queue retries behind;
 *   `status` reads `failed` until a later save lands.
 *
 * Only the blocked-word list knows whether a name is allowed, and it lives on the server, so the stored name changes here
 * once the server has said yes; until then the field holds the typed text as its own draft.
 *
 * Nothing is kept in the browser — no storage of any kind — so a shared computer that signs out keeps nothing.
 *
 * Since 21-11 (D-36) the hand-off also says whether the name was read cleanly (`nameRead`), which the display-name dialog
 * reads to decide whether to ask for one.
 *
 * Since 21-10 (D-31) it also holds `Show my logo in the Shop` (`brandInShop`, on unless the shaper turned it off): a press
 * sets it at once and a second write queue saves it (`saveBrandInShopPreference`); `brandInShopStatus` reads `failed` when
 * the queue gives up or the server declines it.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { saveBrandInShopPreference } from "@/app/actions/brand-in-shop";
import { saveDisplayName } from "@/app/actions/display-name";
import { createPreferenceWriteQueue, type PreferenceWriteQueue } from "@/lib/preference-handoff";

/**
 * What the browser is told about the shaper's display name — the same shape the server's `resolveCommunityHandoff`
 * returns; the layout passes one to the other, so the compiler holds the two together.
 */
export type CommunityHandoff =
  | { kind: "signed-out" }
  | { kind: "signed-in"; nameRead: boolean; displayName: string | null; premium: boolean; brandInShop: boolean };

/** The server's refusals: terminal, nothing stored. */
export type DisplayNameRefusal = "blocked-name" | "taken" | "empty" | "reserved";

export type DisplayNameSave = { ok: true } | { ok: false; reason: DisplayNameRefusal | "failed" };

export type CommunitySaveStatus = "idle" | "saving" | "failed";

interface CommunityContextValue {
  handoff: CommunityHandoff;
  /** The stored display name, `null` for none (no credit shown anywhere) or signed out. */
  displayName: string | null;
  /** Saves a typed name (trimmed; empty clears it). Resolves once the server has answered the first time. */
  save: (name: string) => Promise<DisplayNameSave>;
  status: CommunitySaveStatus;
  /** `Show my logo in the Shop` (D-31): on unless the shaper turned it off. */
  brandInShop: boolean;
  /** Sets the switch at once and saves it to the account. */
  setBrandInShop: (value: boolean) => void;
  brandInShopStatus: CommunitySaveStatus;
  /** True once the server refused a write that would put a board in the Shop for want of a display name (quick 261215-s5k). */
  askedByServer: boolean;
  /** Opens the Pick a display name box on the server's word; a saved name closes it. Does nothing signed out. */
  askForDisplayName: () => void;
}

const CommunityContext = createContext<CommunityContextValue | null>(null);

function storedOf(handoff: CommunityHandoff): string | null {
  return handoff.kind === "signed-in" ? handoff.displayName : null;
}

function brandInShopOfHandoff(handoff: CommunityHandoff): boolean {
  return handoff.kind === "signed-in" ? handoff.brandInShop : true;
}

/** A save waiting for the server's first answer about its name. */
interface Waiter {
  name: string;
  resolve: (result: DisplayNameSave) => void;
}

export function CommunityProvider({ handoff, children }: { handoff: CommunityHandoff; children: ReactNode }) {
  const [displayName, setDisplayName] = useState<string | null>(() => storedOf(handoff));
  const [status, setStatus] = useState<CommunitySaveStatus>("idle");
  const [seenHandoff, setSeenHandoff] = useState(handoff);
  const [edited, setEdited] = useState(false);
  const [brandInShop, setBrandInShopState] = useState<boolean>(() => brandInShopOfHandoff(handoff));
  const [brandInShopStatus, setBrandInShopStatus] = useState<CommunitySaveStatus>("idle");
  const [brandInShopEdited, setBrandInShopEdited] = useState(false);
  const [askedByServer, setAskedByServer] = useState(false);

  // A new hand-off from the server (a sign-in, a sign-out, a refresh after a save) is taken as the name — unless the
  // shaper is still signed in and has saved here, where this tab's own saves are the newest.
  if (handoff !== seenHandoff) {
    const stillSignedIn = handoff.kind === "signed-in" && seenHandoff.kind === "signed-in";
    setSeenHandoff(handoff);
    // A server ask belongs to the account that was signed in: a sign-out ends it (quick 261215-s5k).
    if (handoff.kind === "signed-out") setAskedByServer(false);
    if (!(stillSignedIn && edited)) {
      setDisplayName(storedOf(handoff));
      setEdited(false);
      setStatus("idle");
    }
    if (!(stillSignedIn && brandInShopEdited)) {
      setBrandInShopState(brandInShopOfHandoff(handoff));
      setBrandInShopEdited(false);
      setBrandInShopStatus("idle");
    }
  }

  const signedIn = handoff.kind === "signed-in";

  const waitersRef = useRef<Waiter[]>([]);
  const queueRef = useRef<PreferenceWriteQueue<string> | null>(null);
  /** The name the shaper asked for last: an older save's answer never overwrites a newer one's. */
  const wantedRef = useRef<string | null>(null);

  /**
   * Answers every waiting save for `name`, and every older one it superseded, with `result`. The queue sends only the
   * newest name, so a save asked for between two asks of the same name was never sent and takes this answer too.
   */
  const answer = useCallback((name: string, result: DisplayNameSave) => {
    const waiting = waitersRef.current;
    let index = -1;
    for (let i = waiting.length - 1; i >= 0; i -= 1) {
      if (waiting[i].name === name) {
        index = i;
        break;
      }
    }
    if (index === -1) return;
    const answered = waiting.slice(0, index + 1);
    waitersRef.current = waiting.slice(index + 1);
    for (const w of answered) w.resolve(result);
  }, []);

  const getQueue = useCallback((): PreferenceWriteQueue<string> => {
    if (queueRef.current === null) {
      queueRef.current = createPreferenceWriteQueue<string>({
        save: async (name) => {
          let result: Awaited<ReturnType<typeof saveDisplayName>>;
          try {
            result = await saveDisplayName(name);
          } catch (error) {
            if (wantedRef.current === name) setStatus("failed");
            answer(name, { ok: false, reason: "failed" });
            throw error;
          }
          if (result.saved) {
            if (wantedRef.current === name) {
              setDisplayName(name === "" ? null : name);
              setStatus("idle");
            }
            // A saved name closes the box the server's refusal opened (quick 261215-s5k).
            if (name !== "") setAskedByServer(false);
            answer(name, { ok: true });
            return;
          }
          if (result.reason !== undefined) {
            // Terminal: resolving settles this write with no retry; nothing was stored.
            if (wantedRef.current === name) setStatus("idle");
            answer(name, { ok: false, reason: result.reason });
            return;
          }
          if (wantedRef.current === name) setStatus("failed");
          answer(name, { ok: false, reason: "failed" });
          throw new Error("The display name's save was declined");
        },
        setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
        onGiveUp: (name) => {
          if (wantedRef.current === name) setStatus("failed");
        },
      });
    }
    return queueRef.current;
  }, [answer]);

  const brandInShopQueueRef = useRef<PreferenceWriteQueue<boolean> | null>(null);
  /** The switch the shaper asked for last: an older save's answer never overwrites a newer one's status. */
  const wantedBrandInShopRef = useRef<boolean | null>(null);

  const getBrandInShopQueue = useCallback((): PreferenceWriteQueue<boolean> => {
    if (brandInShopQueueRef.current === null) {
      brandInShopQueueRef.current = createPreferenceWriteQueue<boolean>({
        save: async (value) => {
          const result = await saveBrandInShopPreference(value);
          if (wantedBrandInShopRef.current !== value) return;
          // A decline (`saved: false`) is terminal, as the brand's own refused saves are: no retry, the line says so.
          setBrandInShopStatus(result.saved ? "idle" : "failed");
        },
        setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
        clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
        onGiveUp: (value) => {
          if (wantedBrandInShopRef.current === value) setBrandInShopStatus("failed");
        },
      });
    }
    return brandInShopQueueRef.current;
  }, []);

  // Nothing keeps firing after the provider is gone.
  useEffect(() => {
    return () => {
      queueRef.current?.dispose();
      brandInShopQueueRef.current?.dispose();
    };
  }, []);

  const save = useCallback(
    (typed: string): Promise<DisplayNameSave> => {
      if (!signedIn) return Promise.resolve({ ok: false, reason: "failed" });
      const name = typed.trim();
      wantedRef.current = name;
      setEdited(true);
      setStatus("saving");
      return new Promise<DisplayNameSave>((resolve) => {
        waitersRef.current = [...waitersRef.current, { name, resolve }];
        getQueue().request(name);
      });
    },
    [signedIn, getQueue],
  );

  const setBrandInShop = useCallback(
    (next: boolean) => {
      if (!signedIn) return;
      wantedBrandInShopRef.current = next;
      setBrandInShopState(next);
      setBrandInShopEdited(true);
      setBrandInShopStatus("saving");
      getBrandInShopQueue().request(next);
    },
    [signedIn, getBrandInShopQueue],
  );

  const askForDisplayName = useCallback(() => {
    if (signedIn) setAskedByServer(true);
  }, [signedIn]);

  const value = useMemo(
    () => ({
      handoff,
      displayName: signedIn ? displayName : null,
      save,
      status,
      brandInShop: signedIn ? brandInShop : true,
      setBrandInShop,
      brandInShopStatus,
      askedByServer: signedIn ? askedByServer : false,
      askForDisplayName,
    }),
    [handoff, signedIn, displayName, save, status, brandInShop, setBrandInShop, brandInShopStatus, askedByServer, askForDisplayName],
  );
  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>;
}

export function useCommunity(): CommunityContextValue {
  const value = useContext(CommunityContext);
  if (!value) throw new Error("useCommunity must be used inside CommunityProvider");
  return value;
}
