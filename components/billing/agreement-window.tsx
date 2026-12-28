"use client";

/**
 * The agreement window (Phase 29, D-01): what a shaper reads and ticks between pressing Choose and Stripe's page.
 *
 * It says, in the app's own words, the plan and its price, that it renews until cancelled, how to cancel, the 14-day
 * refund and that the plan starts straight away, with one box to tick. Stripe's page shows none of this and will not
 * carry our words beside its button, so the yes is taken here, and the server stores it (which words, which plan and
 * price, when, whose account) before it asks Stripe for anything.
 *
 * Drawn once for the whole app, beside the top bar, and opened by a request (`lib/pricing/choose-plan.ts`): the
 * pricing page's own files import no billing code, so the button asks and this window listens. It draws nothing until
 * it is asked for.
 *
 * - The press tells the server which page the shaper was on before the plans page, so paying brings them back to
 *   it with their work, and to the home page when there was none.
 * - The button on to Stripe is dimmed until the box is ticked, and from the press until the browser has left: a second
 *   press, however quick, starts nothing.
 * - If the terms changed while the page was open, the server sends its own words back. The window shows those in place
 *   of the old ones with the box unticked again, so what a shaper agrees to is always what the server stores.
 * - The server decides everything: this window sends which plan, the tick, the version of the words it showed and
 *   where to come back to, and does what the answer says. On `go` the browser leaves for Stripe's page.
 * - If the shaper turns out to have a plan already, the window says which it is (in force, or waiting on a payment)
 *   and the page under it is read again, so the plan shows there too.
 * - Every answer but `go` is said in the window, in a line a screen reader hears arrive, and the shaper can try again.
 *
 * Every word comes from `lib/billing/billing-copy.ts`.
 */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { startCheckout, type StartCheckoutResult } from "@/app/actions/billing";
import { LOCK_EDGE } from "@/components/locks/plan-lock-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AGREEMENT_WORDS_VERSION, BILLING_COPY, agreementWords, offeredLookupKey, type AgreementWords } from "@/lib/billing/billing-copy";
import { PLAN_RETURN_PATH_KEY } from "@/lib/billing/plan-return-rules";
import { HOME_PATH } from "@/lib/billing/return-path";
import {
  agreementRequest,
  clearAgreementRequest,
  subscribeToAgreementRequests,
  type AgreementRequest,
} from "@/lib/pricing/choose-plan";
import { cn } from "@/lib/utils";

/** The app's primary button, as the lock window's See Plans. */
const PRIMARY_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

/** What the window says for each answer that keeps it open. */
const SAID: Record<Exclude<StartCheckoutResult["kind"], "go" | "have-plan">, string> = {
  "sign-in": BILLING_COPY.refusals.signedOut,
  "not-open": BILLING_COPY.refusals.notOpen,
  "words-changed": BILLING_COPY.refusals.wordsChanged,
  "not-agreed": BILLING_COPY.refusals.notAgreed,
  "too-many": BILLING_COPY.refusals.tooMany,
  "try-again": BILLING_COPY.refusals.tryAgain,
};

/**
 * The page the shaper was on before the plans page, as this tab remembered it (`components/billing/plan-return.tsx`),
 * or null. It is only ever sent to the server, which matches it against its own list of the app's pages: the browser
 * never goes to it.
 */
function rememberedPath(): string | null {
  try {
    return window.sessionStorage.getItem(PLAN_RETURN_PATH_KEY);
  } catch {
    // A browser that keeps no memory for the visit: they come back to the home page.
    return null;
  }
}

/** The server asks for no window: one only ever follows a press. */
function noRequest(): AgreementRequest | null {
  return null;
}

export function AgreementWindow() {
  const shown = useSyncExternalStore(subscribeToAgreementRequests, agreementRequest, noRequest);
  // What was last shown stays drawn while the window closes, so its words never blank out on the way.
  const [drawn, setDrawn] = useState<AgreementRequest | null>(null);
  if (shown !== null && shown !== drawn) setDrawn(shown);
  const request = shown ?? drawn;

  // Back from Stripe's page by the browser's own Back button, the page comes back just as it was left, with this
  // window still waiting. Put it away.
  useEffect(() => {
    const cameBack = (event: PageTransitionEvent) => {
      if (event.persisted) clearAgreementRequest();
    };
    window.addEventListener("pageshow", cameBack);
    return () => window.removeEventListener("pageshow", cameBack);
  }, []);

  const handleOpenChange = (open: boolean) => {
    if (!open) clearAgreementRequest();
  };

  return (
    <Dialog open={shown !== null} onOpenChange={handleOpenChange}>
      {/* A new press is a new window: nothing ticked, nothing said. */}
      {request !== null && <AgreementContent key={request.serial} request={request} />}
    </Dialog>
  );
}

function AgreementContent({ request }: { request: AgreementRequest }) {
  const router = useRouter();
  const [ticked, setTicked] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  // The server's own words and their version, once it has said the ones this page came with are out of date.
  const [fresh, setFresh] = useState<{ words: AgreementWords; version: string } | null>(null);
  // True from a press until its answer is dealt with, and for good once the browser is leaving. Held in a ref as well
  // as on the button, so a second press in the same instant, before the button has been redrawn dimmed, starts nothing.
  const pressed = useRef(false);

  const lookupKey = offeredLookupKey(request.tier, request.interval);
  const words = fresh?.words ?? agreementWords(lookupKey);
  if (words === null) return null;

  const go = async () => {
    if (!ticked || waiting || pressed.current) return;
    pressed.current = true;
    setWaiting(true);
    setSaid(null);
    let answer: StartCheckoutResult;
    try {
      answer = await startCheckout(lookupKey, ticked, fresh?.version ?? AGREEMENT_WORDS_VERSION, rememberedPath() ?? HOME_PATH);
    } catch {
      answer = { kind: "try-again" };
    }
    // Closed while the server was answering: they changed their mind, so nothing more happens here.
    if (agreementRequest()?.serial !== request.serial) return;
    if (answer.kind === "go") {
      // The button stays dimmed, and a press stays refused, while the browser leaves.
      window.location.assign(answer.url);
      return;
    }
    pressed.current = false;
    setWaiting(false);
    if (answer.kind === "words-changed") {
      // The new words take the old ones' place, and the yes given to the old ones is not carried over to them.
      if (answer.words !== null) setFresh({ words: answer.words, version: answer.version });
      setTicked(false);
      setSaid(BILLING_COPY.refusals.wordsChanged);
      return;
    }
    if (answer.kind === "have-plan") {
      // The server has just read their plan from Stripe: draw the page under the window again, so it shows.
      setSaid(answer.unlocked ? BILLING_COPY.refusals.havePlan : BILLING_COPY.refusals.planWaiting);
      router.refresh();
      return;
    }
    setSaid(SAID[answer.kind]);
  };

  return (
    <DialogContent
      data-agreement={lookupKey}
      showCloseButton={false}
      // The lock windows' panel and edge, on the ordinary ground every other window stands on: this one was asked for.
      className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-sm", LOCK_EDGE)}
    >
      <DialogHeader>
        <DialogTitle data-agreement-title className="leading-snug text-surf-ink">
          {words.title}
        </DialogTitle>
        <DialogDescription render={<div />} data-agreement-lines className="flex flex-col gap-1.5 text-surf-ink">
          {words.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </DialogDescription>
      </DialogHeader>
      {/* One box, in a row 44 dots tall so a finger can't miss it. */}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold text-surf-ink">
        <input
          type="checkbox"
          data-lock-exempt
          data-agreement-tick
          checked={ticked}
          disabled={waiting}
          onChange={(event) => setTicked(event.target.checked)}
          className="size-5 shrink-0 accent-surf-accent"
        />
        <span>{words.tick}</span>
      </label>
      {/* Always in the window, so a screen reader hears the words arrive. */}
      <p role="status" data-agreement-said className="min-h-4 text-[13px] leading-4 text-surf-ink empty:hidden">
        {said}
      </p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-agreement-cancel />}>{words.cancel}</DialogClose>
        <Button type="button" data-lock-exempt data-agreement-go disabled={!ticked || waiting} onClick={go} className={PRIMARY_CLASS}>
          {words.go}
        </Button>
      </div>
    </DialogContent>
  );
}
