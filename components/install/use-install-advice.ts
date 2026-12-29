"use client";

/**
 * The install note's one read of the browser (quick 261212-w3q): what the browser says it is, whether it holds its own
 * install offer, and whether the page is running as the installed app — each read through `useSyncExternalStore` in the
 * shape of `components/design/use-viewer-media.ts`, then handed to the pure `installAdvice` in
 * `lib/install/install-way.ts`, which decides the words.
 *
 * Every server snapshot is "nothing known yet" (an empty agent, no touch points, no offer, not installed), which the
 * picker answers with `none` — so the server draws nothing, the first frame draws nothing, and the words arrive on the
 * very next render with no hydration warning. No state is set inside an effect; every snapshot is a primitive or the
 * offer store's own stable object.
 *
 * Nothing here reads the window's width, the pointer or the height: which words show is a question about the browser,
 * never about the layout (CLAUDE.md's three screen switches).
 */

import { useSyncExternalStore } from "react";
import {
  INSTALL_NOTE_DISMISSAL_KEY,
  clearInstallNoteDismissal,
  readInstallNoteDismissal,
  writeInstallNoteDismissal,
} from "@/lib/install/install-dismissal";
import { installAdvice, type InstallWay } from "@/lib/install/install-way";
import { installOffer, noInstallOffer, openInstallOffer, subscribeInstallOffer } from "./install-offer";

/** The display modes only an installed app runs in. */
const APP_WINDOW_MODES = ["(display-mode: standalone)", "(display-mode: minimal-ui)", "(display-mode: window-controls-overlay)"] as const;

/**
 * Every display mode an installed app can run in: any match is taken to mean the shaper is already in the app. A plain
 * browser that fills the whole screen says "fullscreen" as well, and only goes without the install note until it is a
 * window again.
 */
const INSTALLED_DISPLAY_MODES = [...APP_WINDOW_MODES, "(display-mode: fullscreen)"] as const;

/** The browser's own facts never change while a page is open, so their subscription never fires. */
function subscribeNever(): () => void {
  return () => {};
}

function readUserAgent(): string {
  return navigator.userAgent;
}

function readMaxTouchPoints(): number {
  return navigator.maxTouchPoints ?? 0;
}

function serverUserAgent(): string {
  return "";
}

function serverMaxTouchPoints(): number {
  return 0;
}

function subscribeRunningInstalled(onStoreChange: () => void): () => void {
  const lists = INSTALLED_DISPLAY_MODES.map((query) => window.matchMedia(query));
  for (const list of lists) list.addEventListener("change", onStoreChange);
  return () => {
    for (const list of lists) list.removeEventListener("change", onStoreChange);
  };
}

function runsInOneOf(modes: readonly string[]): boolean {
  // The iPhone's own flag, true in a Home Screen app on older iOS that never matched a display mode.
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || modes.some((query) => window.matchMedia(query).matches);
}

/** Whether the page is running as the installed app. In the browser only. */
function readRunningInstalled(): boolean {
  return runsInOneOf(INSTALLED_DISPLAY_MODES);
}

/**
 * Whether the page is in an installed app's own window, which has no tabs, and not merely in a browser that fills the
 * whole screen, which has them. In the browser only. `components/billing/stripe-tab.ts` asks it.
 */
export function readInAppWindow(): boolean {
  return runsInOneOf(APP_WINDOW_MODES);
}

function serverRunningInstalled(): boolean {
  return false;
}

/** Subscribers for a Got it or Show how to install tapped in this tab, as `components/design/toolbar-tip.tsx` keeps one. */
const dismissalListeners = new Set<() => void>();

function emitDismissalChange(): void {
  for (const listener of dismissalListeners) listener();
}

/** This tab's own taps, and the `storage` event for a Got it tapped in another tab of the same browser. */
function subscribeDismissal(onStoreChange: () => void): () => void {
  dismissalListeners.add(onStoreChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === INSTALL_NOTE_DISMISSAL_KEY) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    dismissalListeners.delete(onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The server cannot see localStorage: not dismissed. */
function serverDismissed(): boolean {
  return false;
}

function dismiss(): void {
  writeInstallNoteDismissal();
  emitDismissalChange();
}

function showAgain(): void {
  clearInstallNoteDismissal();
  emitDismissalChange();
}

export interface InstallAdviceState {
  way: InstallWay;
  /** The bigger-screen sentence follows the install sentence: wherever one shows (the founder, 2026-12-12). */
  biggerScreen: boolean;
  /** Got it was tapped in this browser. */
  dismissed: boolean;
  /** Opens the browser's own install offer, once. */
  install: () => void;
  /** Got it: remembered in this browser. */
  dismiss: () => void;
  /** Show how to install: forgets Got it. */
  showAgain: () => void;
}

export function useInstallAdvice(): InstallAdviceState {
  const offer = useSyncExternalStore(subscribeInstallOffer, installOffer, noInstallOffer);
  const userAgent = useSyncExternalStore(subscribeNever, readUserAgent, serverUserAgent);
  const maxTouchPoints = useSyncExternalStore(subscribeNever, readMaxTouchPoints, serverMaxTouchPoints);
  const runningInstalled = useSyncExternalStore(subscribeRunningInstalled, readRunningInstalled, serverRunningInstalled);
  const dismissed = useSyncExternalStore(subscribeDismissal, readInstallNoteDismissal, serverDismissed);

  const { way, biggerScreen } = installAdvice({
    userAgent,
    maxTouchPoints,
    promptHeld: offer.prompt !== null,
    runningInstalled,
    installedHere: offer.installed,
  });

  return { way, biggerScreen, dismissed, install: openInstallOffer, dismiss, showAgain };
}
