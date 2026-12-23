"use client";

/**
 * Renewing a sign-in that has just gone stale (Phase 26, code review WR-02).
 *
 * Clerk's sign-in cookie lasts 60 seconds and the page renews it in the background. A Pro file is asked for with a POST,
 * and for a POST that arrives with an expired cookie Clerk answers "signed out". So a shaper who comes back to a sleeping
 * tab and presses Export in the moment before the renewal lands is answered "sign in", although they are signed in. The
 * screen then reads its failed words, "try again" (`proFileLine`, `signedIn`).
 *
 * This makes that retry work at once: on such an answer the page asks Clerk for a fresh sign-in straight away
 * (`getToken` with `skipCache`, which fetches a new token and writes the cookie the server reads), instead of leaving it
 * to Clerk's own renewal a few seconds later. It asks for nothing else, shows nothing, and never fails out loud: if
 * Clerk has not loaded or cannot be reached, the next press is simply answered as it would have been.
 *
 * It decides nothing. Whether a file may be made is the server's answer alone; this only renews what the server reads.
 */

import { useAuth } from "@clerk/nextjs";
import { useCallback } from "react";
import { isStaleSignIn } from "./pro-file-copy";
import type { ProFileOutcome } from "./pro-file-delivery";

/**
 * For a screen that only draws its button live for a signed-in shaper: hand it what became of the tap, and when the
 * server answered "sign in" it asks Clerk for a fresh sign-in at once. Any other outcome does nothing.
 */
export function useRefreshSignIn(): (outcome: ProFileOutcome) => void {
  const { getToken } = useAuth();
  return useCallback(
    (outcome: ProFileOutcome) => {
      if (!isStaleSignIn(outcome)) return;
      try {
        void getToken({ skipCache: true }).catch(() => undefined);
      } catch {
        // Clerk is not there to ask: the retry waits for its own renewal, as before.
      }
    },
    [getToken],
  );
}
