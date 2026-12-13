"use client";

/**
 * Listens for the browser's own install offer from the first load of any page (quick 261212-w3q; EQinizer's
 * `install-offer-keeper.tsx` in shape), mounted once in the root layout, so App Default Settings' Install key and the
 * Pick a display name box's are there even when Chrome made its offer while the shaper was on another screen. It draws
 * nothing and makes no network call.
 */

import { useEffect } from "react";
import { catchInstallOffer } from "./install-offer";

export function InstallOfferKeeper() {
  // The store starts listening as it loads; this keeps it loaded on every page, and asks again in case it had not.
  useEffect(() => {
    catchInstallOffer();
  }, []);
  return null;
}
