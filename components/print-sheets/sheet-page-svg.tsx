import type { CSSProperties, ReactNode } from "react";
import "./sheet-fonts.css";
import type { SheetItem, SheetPage, SheetPathCommand } from "./sheet-page";
import { pointsToMm, textWidthMm } from "./sheet-text";

/**
 * One printed page, drawn on screen as SVG from the very same description the PDF is drawn from (`sheet-pdf.ts`).
 *
 * The drawing's coordinate system IS the page's: one unit is a millimetre, and its view box is the sheet's box on the paper
 * (no blank margin around it on screen, as today). It scales to the width it is given, up to 880 dots. White paper and the
 * print's own ink, in every theme, because this is the page itself.
 *
 * Text is placed exactly as the PDF places it — left-aligned at a start worked out from the measured width — in the same
 * Inter, with kerning and ligatures off so a word is as wide on screen as on paper. Each text carries its measured width
 * (`data-sheet-width-mm`) so a browser test can prove it. React escapes every string; nothing here sets inner HTML.
 */

/** The widest a page is drawn on screen, in dots: today's design width. */
export const SHEET_PAGE_MAX_WIDTH_PX = 880;

const TEXT_STYLE: CSSProperties = {
  fontFamily: '"Sheet Inter", Inter, sans-serif',
  fontKerning: "none",
  fontVariantLigatures: "none",
  fontFeatureSettings: '"kern" 0, "liga" 0, "calt" 0',
  textRendering: "geometricPrecision",
};

type TextItem = Extract<SheetItem, { kind: "text" }>;

function pathData(d: readonly SheetPathCommand[]): string {
  return d
    .map((command) => {
      switch (command.op) {
        case "M":
        case "L":
          return `${command.op}${command.x} ${command.y}`;
        case "C":
          return `C${command.x1} ${command.y1} ${command.x2} ${command.y2} ${command.x} ${command.y}`;
        case "Z":
          return "Z";
      }
    })
    .join(" ");
}

function dashArray(dash: number[] | undefined): string | undefined {
  return dash && dash.length > 0 ? dash.join(" ") : undefined;
}

function TextRun({ item }: { item: TextItem }): ReactNode {
  if (item.text.length === 0) return null;
  const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
  const back = item.align === "right" ? width : item.align === "center" ? width / 2 : 0;
  const rotated = item.rotate === -90;
  // The same start the PDF uses: upright runs start before their anchor, rotated ones (reading up the page) below it.
  const along = rotated ? item.y + back : item.x - back;
  const x = rotated ? item.x : along;
  const y = rotated ? along : item.y;
  const spacing = item.letterSpacingEm ? pointsToMm(item.sizePt * item.letterSpacingEm) : 0;
  const text = (
    <text
      x={x}
      y={y}
      fontSize={pointsToMm(item.sizePt)}
      fontWeight={item.weight}
      fill={item.color}
      transform={rotated ? `rotate(-90 ${x} ${y})` : undefined}
      style={spacing ? { ...TEXT_STYLE, letterSpacing: `${spacing}px` } : TEXT_STYLE}
      data-sheet-text
      data-sheet-width-mm={width}
      data-sheet-tracking-mm={spacing}
      data-sheet-part={item.part}
    >
      {item.text}
    </text>
  );
  if (!item.link) return text;
  return (
    <a href={item.link} target="_blank" rel="noopener noreferrer">
      {text}
    </a>
  );
}

function Item({ item, index }: { item: SheetItem; index: string }): ReactNode {
  switch (item.kind) {
    case "text":
      return <TextRun item={item} />;
    case "line":
      return (
        <line
          x1={item.x1}
          y1={item.y1}
          x2={item.x2}
          y2={item.y2}
          stroke={item.color}
          strokeWidth={item.widthMm}
          strokeDasharray={dashArray(item.dash)}
          strokeLinecap={item.cap === "round" ? "round" : "butt"}
          data-sheet-part={item.part}
        />
      );
    case "rect": {
      const stroked = item.stroke !== undefined && (item.strokeMm ?? 0) > 0;
      return (
        <rect
          x={item.x}
          y={item.y}
          width={item.w}
          height={item.h}
          rx={item.radiusMm}
          fill={item.fill ?? "none"}
          stroke={stroked ? item.stroke : "none"}
          strokeWidth={stroked ? item.strokeMm : undefined}
          data-sheet-part={item.part}
        />
      );
    }
    case "path": {
      const stroked = item.stroke !== undefined && (item.strokeMm ?? 0) > 0;
      return (
        <path
          d={pathData(item.d)}
          fill={item.fill ?? "none"}
          fillRule={item.fillRule}
          stroke={stroked ? item.stroke : "none"}
          strokeWidth={stroked ? item.strokeMm : undefined}
          strokeDasharray={dashArray(item.dash)}
          strokeLinecap={item.cap === "round" ? "round" : "butt"}
          strokeLinejoin={item.join === "round" ? "round" : "miter"}
          data-sheet-part={item.part}
        />
      );
    }
    case "image":
      return (
        <image
          href={item.src}
          x={item.x}
          y={item.y}
          width={item.w}
          height={item.h}
          preserveAspectRatio="none"
          data-sheet-part={item.part}
        />
      );
    case "group": {
      const clipId = item.clip || item.clipPath ? `sheet-clip-${index}` : undefined;
      return (
        <g opacity={item.opacity} clipPath={clipId ? `url(#${clipId})` : undefined} data-sheet-part={item.part}>
          {clipId && (
            <clipPath id={clipId}>
              {item.clipPath ? (
                <path d={pathData(item.clipPath)} />
              ) : item.clip ? (
                <rect x={item.clip.x} y={item.clip.y} width={item.clip.w} height={item.clip.h} />
              ) : null}
            </clipPath>
          )}
          {item.items.map((child, i) => (
            <Item key={i} item={child} index={`${index}-${i}`} />
          ))}
        </g>
      );
    }
  }
}

/** One page of a `SheetDoc`, as SVG. `pageIndex` keeps clip-path ids apart when several pages share a screen. */
export function SheetPageSvg({ page, pageIndex = 0 }: { page: SheetPage; pageIndex?: number }) {
  const { x, y, w, h } = page.sheet;
  return (
    <svg
      role="img"
      aria-label={page.label}
      viewBox={`${x} ${y} ${w} ${h}`}
      data-sheet-page
      data-sheet-label={page.label}
      style={{ display: "block", width: "100%", maxWidth: SHEET_PAGE_MAX_WIDTH_PX, height: "auto", background: "#ffffff" }}
    >
      {page.items.map((item, i) => (
        <Item key={i} item={item} index={`${pageIndex}-${i}`} />
      ))}
    </svg>
  );
}
