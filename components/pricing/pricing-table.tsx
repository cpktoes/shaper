"use client";

/**
 * The pricing page's full table, Everything, side by side (Phase 27, D-03): each plan's name with its price under it, then
 * five groups of rows, each cell a tick, a dash or a short value. Which plan has what comes from the pricing model, worked
 * out from the tier table.
 *
 * It is a real table, so a screen reader names the plan and the row for every cell. The columns have fixed shares of the
 * width, the first one wraps, and the type drops a size below the app's 820-dot line, so on the narrowest phone the whole
 * table fits the page and nothing scrolls sideways.
 */

import { CheckIcon } from "lucide-react";
import { useId } from "react";
import { RollWords } from "@/components/pricing/pricing-card";
import { TIER_IDS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY, cellText } from "@/lib/pricing/pricing-copy";
import type { PricingCell, PricingInterval, PricingModel, PricingRowKey } from "@/lib/pricing/pricing-model";

const COPY = PRICING_COPY.table;
/** A lighter line between rows than under a group: in the light themes the faint line is as strong as the full one. */
const ROW_LINE = "border-b border-surf-line/40";
const CELL = "px-2 py-2.5 max-shell:px-[3px] max-shell:py-[9px]";

function Cell({ cell }: { cell: PricingCell }) {
  if (cell.kind === "tick") {
    return <CheckIcon role="img" aria-label={COPY.included} strokeWidth={3} className="mx-auto size-[18px] text-surf-accent-ink" />;
  }
  if (cell.kind === "blank") {
    return (
      <span role="img" aria-label={COPY.notIncluded} className="text-surf-ink-muted">
        {COPY.notIncludedMark}
      </span>
    );
  }
  return cellText(cell);
}

function RowWords({ row, roll }: { row: PricingRowKey; roll: string }) {
  const words = COPY.rows[row];
  return typeof words === "function" ? <RollWords words={words} roll={roll} /> : words;
}

export function PricingTable({ model, interval, roll }: { model: PricingModel; interval: PricingInterval; roll: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-[17px] font-extrabold text-surf-ink">
        {COPY.heading}
      </h2>
      <table
        data-pricing-table
        aria-labelledby={headingId}
        className="mt-1 w-full table-fixed border-collapse text-sm text-surf-ink max-shell:text-[13px]"
      >
        <colgroup>
          <col />
          {TIER_IDS.map((tier) => (
            <col key={tier} className="w-[19%] max-shell:w-[20%]" />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b-2 border-surf-line">
            <th scope="col" className="relative">
              <span className="sr-only">{COPY.whatColumn}</span>
            </th>
            {model.cards.map((card) => (
              <th
                key={card.tier}
                scope="col"
                data-pricing-head={card.tier}
                className="relative px-2 py-2.5 text-[15px] leading-tight font-extrabold max-shell:px-[3px] max-shell:py-2 max-shell:text-xs"
              >
                {card.name}{" "}
                <span data-pricing-head-price className="block text-[13px] font-semibold text-surf-ink-muted">
                  {card.cents ? priceText(card.cents[interval]) : PRICING_COPY.free}
                  {card.cents && <span className="sr-only"> {interval === "year" ? PRICING_COPY.aYear : PRICING_COPY.aMonth}</span>}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {model.groups.map((group) => (
          <tbody key={group.key} data-pricing-group={group.key}>
            <tr className="border-b border-surf-line">
              <th scope="rowgroup" colSpan={1 + model.cards.length} className="pt-6 pr-2 pb-2.5 text-left font-extrabold">
                {COPY.groups[group.key]}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.key} data-pricing-row={row.key} className={ROW_LINE}>
                <th scope="row" className="py-2.5 pr-2 text-left font-normal max-shell:py-[9px]">
                  <RowWords row={row.key} roll={roll} />
                </th>
                {model.cards.map((card) => (
                  <td key={card.tier} data-pricing-cell={card.tier} className={`${CELL} text-center`}>
                    <Cell cell={row.cells[card.tier]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}
