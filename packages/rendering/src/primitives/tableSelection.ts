/**
 * A Table's 「Selection style」 highlight rows (S2 TableView `selectionStyle: highlight` — ADR-257
 * 사용자 결정 6): a selected row is the accent washed over the base, its words the neutral color,
 * and a thin accent line (the theme's border width) runs around the selected rows that touch (inside the row's box, above its
 * own bottom line). One value for the sheet (the Table rule's
 * `[data-selection-style="highlight"] .react-aria-Row` block reads the CSS) and the Canvas
 * (`rulePaint` · `buildCatalogShapes` — the Row's paint).
 */
import type { BorderWidthTokens } from "../types/token.types";
import { getBorderWidthToken } from "./border";

export const TABLE_HIGHLIGHT_ROW = {
  accent: "{color.accent}",
  base: "{color.base}",
  text: "{color.neutral}",
  /** The accent's share of the wash, in percent — at rest, hovered · pressed. */
  rest: 10,
  active: 15,
  /** The line around the rows: the theme's border width of this name (`{border.width.thin}`). */
  line: "thin",
} as const satisfies { line: keyof BorderWidthTokens } & Record<
  string,
  unknown
>;
/** The line's CSS length — the theme's variable (the sheet's inset shadows). */
export const TABLE_HIGHLIGHT_LINE_CSS = `var(--border-width-${TABLE_HIGHLIGHT_ROW.line})`;
/** …and its px in the installed theme (the Canvas line). */
export const tableHighlightLine = (): number =>
  getBorderWidthToken(TABLE_HIGHLIGHT_ROW.line);
/** The wash as the sheet writes it: `percent` of the accent over the base. */
export const tableHighlightWashCss = (percent: number): string =>
  `color-mix(in srgb, var(--accent) ${percent}%, var(--bg))`;

const channels = (color: string): [number, number, number] | undefined => {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())?.[1];
  if (hex) {
    const full =
      hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
    return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)) as [
      number,
      number,
      number,
    ];
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/i.exec(
    color.trim(),
  );
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : undefined;
};
/**
 * CSS `color-mix(in srgb, <color> <percent>%, <over>)` of two opaque colors (`#rgb` · `#rrggbb` ·
 * `rgb()`), as `#rrggbb`; undefined when either is not one.
 */
export function mixOpaqueSrgb(
  color: string,
  over: string,
  percent: number,
): string | undefined {
  const top = channels(color);
  const bottom = channels(over);
  if (!top || !bottom) return undefined;
  const share = percent / 100;
  return `#${top
    .map((value, at) =>
      Math.round(value * share + bottom[at]! * (1 - share))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
