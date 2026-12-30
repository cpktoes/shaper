"use client";

/**
 * The pricing page below its headline (Phase 27, BILL-01, D-03, D-04): the Monthly and Yearly switch, the three plans'
 * cards, the tax line, three short promises and the full table.
 *
 * The switch opens on Monthly and is the one thing this holds. It changes how the prices read on the cards and in the
 * table's head, and nothing is kept: it is not a choice of plan.
 *
 * What each plan has arrives from the server, worked out from the tier table (`buildPricingModel`), and so does the
 * plan of a signed-in shaper, for the Your plan mark. Three across at the app's own 820-dot line and above, one under
 * the other below it. Every word is in `lib/pricing/pricing-copy.ts`.
 *
 * A signed-in shaper on a paid plan also gets one line under the cards, Manage Your Plan (Phase 29, D-03), which opens
 * the Your plan page in the app's own window. The line, its word and its window are the account folder's own
 * (`components/account/your-plan-page.tsx`): this file only decides who sees it.
 *
 * An early user (Phase 30, plan 30-07) reads one sentence above the cards: what is free, and by which day a plan can be
 * started, or moved up to, at half price. Which sentence, and whether there is one, is the model's. Its days are written in
 * the shaper's own time zone, which only their browser knows, so its room is there from the first draw and its words are
 * shown once the page is awake: nothing on the page moves, and no other place's day is ever read.
 *
 * **The page to be read (Phase 31, D-07, D-13).** Before plans start the server may hand this three lines as plain
 * words (`toRead`). Then the line that says when plans start and the early users' line stand above the cards, where an
 * early user's own sentence stands on the ordinary page; each paid card is told its start line, which it draws in
 * place of its button; and no plan is marked as the reader's and no Manage Your Plan line is drawn, whatever else was
 * handed in. Everything else is the ordinary page, from the same model. The words and their days are worked out on the
 * server, the same for every reader, so they are there from the first draw.
 *
 * Under the tax line, on both forms of the page, one link goes to the plan questions and answers (Phase 31, D-10). Its
 * words and its address are handed in by the server, from `lib/faq/faq-links.ts`. That page is open whenever this one is.
 */

import Link from "next/link";
import { useState } from "react";
import { ManageYourPlan } from "@/components/account/your-plan-page";
import { PricingCard, useAwake } from "@/components/pricing/pricing-card";
import { PricingTable } from "@/components/pricing/pricing-table";
import { useUnits } from "@/components/units-provider";
import { lastWholeDayText } from "@/lib/entitlements/founding";
import type { TierId } from "@/lib/entitlements/tier-table";
import { formatMark } from "@/lib/geometry/measure-display";
import { LONG_SHEET_ROLL_WIDTH_MM } from "@/lib/geometry/template";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import type { PricingEarly, PricingInterval, PricingModel } from "@/lib/pricing/pricing-model";
import { cn } from "@/lib/utils";

const INTERVALS: readonly PricingInterval[] = ["month", "year"];
const THREE_ACROSS = "grid grid-cols-3 max-shell:grid-cols-1";

/** The sentence above the cards, with its days as they fall in a time zone: the browser's own when none is given. */
function earlyWords({ line, halfPriceUntil }: PricingEarly, names: { low: string; high: string }, timeZone?: string): string | null {
  const by = lastWholeDayText(halfPriceUntil, timeZone);
  if (line === null || by === null) return null;
  if (line === "move-up") return PRICING_COPY.early.aboveMoveUp(names.high, by);
  // In the free month and after it the sentence is the same one (plan 30-10): the lower card says the free month's day.
  return PRICING_COPY.early.aboveStart(by);
}

/** An early user's sentence above the cards. Unseen, and unheard, until the browser can write its days. */
function EarlyLine({ early, names }: { early: PricingEarly; names: { low: string; high: string } }) {
  const awake = useAwake();
  const words = awake ? earlyWords(early, names) : earlyWords(early, names, "UTC");
  if (words === null) return null;
  return (
    <p data-pricing-early className={cn("mb-[22px] max-w-[72ch] text-base leading-normal font-semibold text-surf-ink", !awake && "invisible")}>
      {words}
    </p>
  );
}

/** The lines added to the page while it can only be read, each already written out by the server. */
export interface PricingToRead {
  /** Above the cards: when plans start, and that nothing can be bought. */
  starts: string;
  /** Under it: who is an early user and what they get. */
  offer: string;
  /** On each paid card, where its button will be. */
  cardStarts: string;
}

/** The link under the plans to the questions and answers: where it goes and what it says. */
export interface PricingFaqLink {
  href: string;
  words: string;
}

export function PricingView({
  model,
  currentTier,
  faq,
  toRead,
}: {
  model: PricingModel;
  /** The signed-in shaper's plan, or null for a visitor and for a shaper whose plan could not be read. */
  currentTier: TierId | null;
  /** The link to the plan questions and answers, under the tax line. */
  faq: PricingFaqLink;
  /** The page to be read's lines, before plans start. Left out on the ordinary page. */
  toRead?: PricingToRead;
}) {
  // On the page to be read no plan is the reader's own, whoever is looking.
  const ownTier = toRead ? null : currentTier;
  const { system } = useUnits();
  const [billing, setBilling] = useState<PricingInterval>("month");
  const roll = formatMark(LONG_SHEET_ROLL_WIDTH_MM, system);
  const [{ name: freeName }, { name: low }, { name: high }] = model.cards;
  const promises = [
    { ...PRICING_COPY.promises.cancel, key: "cancel" },
    { ...PRICING_COPY.promises.boards, key: "boards" },
    { title: PRICING_COPY.promises.oneBoard.title, body: PRICING_COPY.promises.oneBoard.body(freeName), key: "one-board" },
  ];

  return (
    <>
      <div
        role="group"
        aria-label={PRICING_COPY.interval.label}
        data-pricing-switch
        className="my-[22px] inline-flex rounded-lg border border-surf-line bg-surf-ground text-surf-ink"
      >
        {INTERVALS.map((option) => {
          const pressed = option === billing;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={pressed}
              data-pricing-interval={option}
              onClick={() => setBilling(option)}
              className={cn(
                "focus-ring-accent min-h-11 cursor-pointer px-4 text-sm font-bold first:rounded-l-[7px] last:rounded-r-[7px] last:border-l last:border-surf-line",
                pressed && "bg-surf-accent text-surf-on-accent",
              )}
            >
              {PRICING_COPY.interval[option]}
              {option === "year" && <span className="text-[13px] font-semibold"> {PRICING_COPY.interval.yearNote}</span>}
            </button>
          );
        })}
      </div>

      {toRead ? (
        <div className="mb-[22px] flex max-w-[72ch] flex-col gap-1.5 text-base leading-normal text-surf-ink">
          <p data-pricing-notice className="font-semibold">
            {toRead.starts}
          </p>
          <p data-pricing-offer>{toRead.offer}</p>
        </div>
      ) : (
        model.early && <EarlyLine early={model.early} names={{ low, high }} />
      )}
      <ul data-pricing-cards className={cn(THREE_ACROSS, "gap-4")}>
        {model.cards.map((card) => (
          <PricingCard
            key={card.tier}
            card={card}
            interval={billing}
            roll={roll}
            current={card.tier === ownTier}
            freeUntil={toRead ? null : (model.early?.freeUntil ?? null)}
            startsLine={toRead?.cardStarts ?? null}
          />
        ))}
      </ul>
      <p data-pricing-tax className="mt-3 text-[13px] text-surf-ink-muted">
        {PRICING_COPY.tax}
      </p>
      <p className="mt-2">
        {/* A text link in the line: 44 dots tall for a finger, with no change to the line a mouse sees. */}
        <Link
          href={faq.href}
          data-pricing-faq
          className="focus-ring-accent rounded-sm text-sm font-bold text-surf-accent-ink underline-offset-4 hover:underline coarse:inline-flex coarse:min-h-11 coarse:items-center"
        >
          {faq.words}
        </Link>
      </p>
      {/* Only for a shaper whose own plan is a paid one. A visitor, the free plan and an unreadable plan see no line. */}
      {ownTier !== null && ownTier !== "free" && <ManageYourPlan className="mt-2" />}

      <div data-pricing-promises className={cn(THREE_ACROSS, "mt-[30px] mb-10 gap-5 max-shell:gap-3.5")}>
        {promises.map((promise) => (
          <div key={promise.key} className="text-sm leading-normal">
            <h3 className="font-bold text-surf-ink">{promise.title}</h3>
            <p className="text-surf-ink-muted">{promise.body}</p>
          </div>
        ))}
      </div>

      <PricingTable model={model} interval={billing} roll={roll} />
    </>
  );
}
