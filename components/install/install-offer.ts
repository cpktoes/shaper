/**
 * The browser's own install offer, caught once for the whole page (quick 261212-w3q; EQinizer's `install-offer.ts` in
 * shape). Chrome and Edge, on a computer and on Android, fire `beforeinstallprompt` once per page load and only to whoever
 * is listening then, so an offer made while the shaper was on another screen would otherwise be lost. The root layout's
 * `InstallOfferKeeper` loads this module on every page, so it listens from the first load; the install note reads the
 * kept offer through `useSyncExternalStore` and its Install key opens it.
 *
 * One deliberate difference from EQinizer: this never calls `preventDefault()` on the offer. Cancelling it only hides
 * Chrome's own install bar on Android (web.dev, "customize-install"); the founder asked for the invitation, so the
 * browser's own bar keeps showing as one more of them, and the kept offer can still be opened once from the Install key.
 *
 * Safari never fires the event (an iPhone installs through Share, a Mac through File, then Add to Dock), so there this
 * stays empty. Nothing here calls the network.
 */

/** The browser's own install prompt (Chromium's `beforeinstallprompt` event), which TypeScript's DOM types do not name. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

export interface InstallOffer {
  /** The browser's offer, kept until it is used or the app is installed. */
  readonly prompt: InstallPromptEvent | null;
  /** The app was installed from this page (`appinstalled`). */
  readonly installed: boolean;
}

const NONE: InstallOffer = { prompt: null, installed: false };

let offer: InstallOffer = NONE;
let listening = false;
const listeners = new Set<() => void>();

function set(next: InstallOffer): void {
  offer = next;
  for (const listener of listeners) listener();
}

/** Starts listening for the browser's offer, once per page, from the first caller; does nothing on the server. */
export function catchInstallOffer(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    // Kept for the Install key, and deliberately not cancelled: the browser's own install bar still shows (see above).
    set({ prompt: event as InstallPromptEvent, installed: offer.installed });
  });
  window.addEventListener("appinstalled", () => set({ prompt: null, installed: true }));
}

// Listening from the moment this module loads in the browser: the root layout's keeper loads it on every page.
catchInstallOffer();

/** The offer as it stands; the same object until it changes, as `useSyncExternalStore` needs. */
export function installOffer(): InstallOffer {
  return offer;
}

/** On the server, and before hydration: no offer. */
export function noInstallOffer(): InstallOffer {
  return NONE;
}

export function subscribeInstallOffer(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Opens the browser's own install prompt. An offer can be used once, so it is let go first; a refused prompt is fine. */
export function openInstallOffer(): void {
  const prompt = offer.prompt;
  if (prompt === null) return;
  set({ prompt: null, installed: offer.installed });
  try {
    void prompt.prompt().catch(() => undefined);
  } catch {
    // A browser that throws rather than rejecting (an offer already used): the key has gone either way.
  }
}
