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
import { installAdvice, type InstallWay } from "@/lib/install/install-way";
import { installOffer, noInstallOffer, openInstallOffer, subscribeInstallOffer } from "./install-offer";

/** Every display mode an installed app can run in: any match means the shaper is already in the app. */
const INSTALLED_DISPLAY_MODES = [
  "(display-mode: standalone)",
  "(display-mode: fullscreen)",
  "(display-mode: minimal-ui)",
  "(display-mode: window-controls-overlay)",
] as const;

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

function readRunningInstalled(): boolean {
  // The iPhone's own flag, true in a Home Screen app on older iOS that never matched a display mode.
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || INSTALLED_DISPLAY_MODES.some((query) => window.matchMedia(query).matches);
}

function serverRunningInstalled(): boolean {
  return false;
}

export interface InstallAdviceState {
  way: InstallWay;
  /** The bigger-screen sentence follows the install sentence: wherever one shows (the founder, 2026-12-12). */
  biggerScreen: boolean;
  /** Opens the browser's own install offer, once. */
  install: () => void;
}

export function useInstallAdvice(): InstallAdviceState {
  const offer = useSyncExternalStore(subscribeInstallOffer, installOffer, noInstallOffer);
  const userAgent = useSyncExternalStore(subscribeNever, readUserAgent, serverUserAgent);
  const maxTouchPoints = useSyncExternalStore(subscribeNever, readMaxTouchPoints, serverMaxTouchPoints);
  const runningInstalled = useSyncExternalStore(subscribeRunningInstalled, readRunningInstalled, serverRunningInstalled);

  const { way, biggerScreen } = installAdvice({
    userAgent,
    maxTouchPoints,
    promptHeld: offer.prompt !== null,
    runningInstalled,
    installedHere: offer.installed,
  });

  return { way, biggerScreen, install: openInstallOffer };
}
