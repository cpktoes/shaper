"use client";

/**
 * DATA page: the merged three-column rail data table, ported from the prototype's
 * `railDataGroups` merge (reference/project/Rails.dc.html lines 1314-1336) plus its italic
 * footnote card (line 444).
 *
 * Metric (D-10): every cell reads a bare whole millimetre and each open section's own column
 * header gains ` (mm)` — `formatCell` is the one choke point every cell flows through. Imperial stays
 * byte-identical: cells keep their inch marks and headers carry no suffix. (The order form's printed Rail
 * Bands table reads the same cell words through `railCellText`, drawn by `components/print-sheets`; the
 * compact variant this table once had for the old HTML sheet went with it, quick 261202-v6c.)
 */

import { mergeRailDataTable, type RailDataGroup, type RailSectionKey } from "@/lib/geometry/rail-bands";
import { columnUnitSuffix } from "@/lib/geometry/measure-display";
import { railCellText } from "@/components/print-sheets/order-form-words";
import { useUnits } from "@/components/units-provider";

interface RailDataTableSection {
  key: RailSectionKey;
  title: string;
  dataGroups: RailDataGroup[];
}

interface RailDataTableProps {
  sections: RailDataTableSection[];
}

// The cell's words are said once, in the module the printed order form's pages read too (quick 261202-v6c, P-09).
const formatCell = railCellText;

export function RailDataTable({ sections }: RailDataTableProps) {
  const { system } = useUnits();
  const merged = mergeRailDataTable(sections.map((s) => ({ key: s.key, dataGroups: s.dataGroups })));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-12 overflow-y-auto pt-10">
      <div>
        {/* D-04: the box scrolls sideways on a narrow phone instead of dropping a column, keeping
            every section's every mark. The trailing fade (24px, toward --surf-panel — the card
            this table always sits inside, per TabbedPanel) is the "there's more, keep going"
            hint, chosen over a caption so it needs no re-authoring per unit system (UI-SPEC,
            "Sideways-scrolling data tables"). Constant, not scroll-position-driven — a static hint
            is enough for a fixed-column table and needs no extra scroll-tracking state; this DATA
            page's own full card. The table ends in
            24px of empty room the same width as the fade, so the fade lands on that room and never
            dims the last section's column — on a computer, where nothing scrolls, and on a phone
            scrolled to the end — while mid-scroll it still covers whatever runs on past the edge
            (fast task, 2026-10-03, the same fix as the ROCKER DATASHEET's). The minimum width grew
            by the same 24px, so a phone's columns keep their 480px. */}
        <div className="overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
          <div className="min-w-[504px] pr-[24px]">
            <div className="mb-3 flex gap-2 border-b-2 border-surf-line-faint pb-2">
              <div className="min-w-0 flex-[1.4]" />
              {sections.map((s) => (
                <div key={s.key} className="min-w-0 flex-1 text-right text-sm font-extrabold text-surf-ink">
                  {s.title}
                  {columnUnitSuffix("mark", system)}
                </div>
              ))}
            </div>
            {merged.map((group) => (
              <div key={group.heading} className="mb-4">
                <div className="mb-2 text-[10px] font-display text-surf-ink uppercase tracking-architectural font-extrabold">
                  {group.heading}
                </div>
                {group.rows.map((row) => (
                  <div key={row.label} className="flex gap-2 border-b border-surf-line-faint py-1.5 text-sm">
                    <div className="min-w-0 flex-[1.4] text-surf-ink-muted">{row.label}</div>
                    {row.cells.map((cell, i) => (
                      <div key={i} className="min-w-0 flex-1 text-right font-bold whitespace-nowrap text-surf-ink">
                        {formatCell(cell, system)}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="max-w-prose text-xs leading-relaxed text-surf-ink-muted italic">
        This rail band calculator is intended to provide a quantitative aspect to shaping
        consistent surfboard rails. It&apos;s recommended to understand how rail shapes affect
        surfboard performance, and how these marks can result in producing your desired outcome.
      </div>
    </div>
  );
}
