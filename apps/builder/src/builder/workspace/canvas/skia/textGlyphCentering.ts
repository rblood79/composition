/**
 * How far to move a paragraph so its painted first baseline sits where a CSS line box puts it.
 *
 * SkParagraph paints each line at its baseline **rounded to whole px** inside the paragraph
 * (16px Pretendard in a 20px line: reported 15.6875, painted 16 — measured on a CanvasKit raster
 * surface 2026-11-02). Chrome's line box works in device px (Blink lays out zoomed by the device
 * scale): the font's ascent and descent are rounded there (`SimpleFontData`), and the half-leading
 * is floored there (`FontHeight::AddLeading`). At 2x, 16px in a 20px line: (30 + floor((40 − 30 − 8)
 * / 2)) / 2 = 15.5; 12px in a 13.2px line: (23 + floor((26.4 − 23 − 6) / 2)) / 2 = 10.5 — whole css
 * px rounding gave 10.6 and a Gantt time axis label sat off its Preview's (2026-12-24).
 *
 * `fontAscent` · `fontDescent` are the DOM font's ascent / descent (Canvas 2D `fontBoundingBox*`).
 * Only for an explicit line height — `normal` follows other rules. Bounded to ±1px: a wider gap means
 * the DOM font is not the drawn one (not loaded yet). The renderer reads the DOM's own line box first
 * (`measureCssLineBox`) — this is the same rule where there is no layout to measure.
 */
export interface CssBaselineCorrectionInput {
  lineHeight: number;
  fontAscent: number;
  fontDescent: number;
  /** The paragraph's first-line baseline as SkParagraph reports it (paragraph top based). */
  paragraphBaseline: number;
  /** The device px of one css px (`devicePixelRatio`); 1 when unknown. */
  devicePixelRatio?: number;
}

const deviceScale = (value: number | undefined): number =>
  typeof value === "number" && value > 0 ? value : 1;

/** The first baseline of a CSS line box of `lineHeight`, from its top (css px). */
export function cssLineBoxBaseline(
  input: Omit<CssBaselineCorrectionInput, "paragraphBaseline">,
): number {
  const scale = deviceScale(input.devicePixelRatio);
  const ascent = Math.round(input.fontAscent * scale);
  const descent = Math.round(input.fontDescent * scale);
  return (
    (ascent + Math.floor((input.lineHeight * scale - ascent - descent) / 2)) /
    scale
  );
}

/**
 * From the paragraph's first baseline to the CSS line box's (`cssBaseline` — measured, or
 * `cssLineBoxBaseline`): a rounding difference, a px at most. Further apart, the line is not this
 * font's alone — a larger run raised it (ADR-299), and the paragraph's own baseline stands.
 */
export function baselineCorrection(
  cssBaseline: number,
  paragraphBaseline: number,
): number {
  const correction = cssBaseline - Math.round(paragraphBaseline);
  return Math.abs(correction) <= 1 ? correction : 0;
}

/**
 * Whether hinted lines (Canvas 2D's breaks) the paragraph broke again are broken by the paragraph's
 * own measure instead: a text that breaks inside words, of several hinted lines. One hinted line is
 * Canvas 2D saying the text fits (`expectsOneLine`), and `keep-all` breaks by its own rule — the
 * re-break tokenizes as `normal`.
 */
export function rebreaksHintedLines(input: {
  readonly wordBreak: string;
  readonly overflowWrap: string;
  readonly hintLines: number;
  readonly paragraphLines: number;
}): boolean {
  return (
    input.wordBreak === "normal" &&
    (input.overflowWrap === "break-word" ||
      input.overflowWrap === "anywhere") &&
    input.hintLines > 1 &&
    input.paragraphLines > input.hintLines
  );
}

/**
 * Whether a paragraph's text is one line by the measure that broke it — the text as given, with no
 * break: wrapped, it is laid out again at its own width (Canvas 2D ↔ CanvasKit disagree by a
 * fraction of a px). Lines the paragraph broke again by its own measure (`rebroken`) are the
 * layout's: such a sentence comes back as given, and was drawn on one line (리뷰 2026-12-24).
 */
export function expectsOneLine(
  text: string,
  source: string,
  rebroken: boolean,
): boolean {
  return !rebroken && !text.includes("\n") && text === source;
}

export function resolveCssBaselineCorrection(
  input: CssBaselineCorrectionInput,
): number {
  const { lineHeight, fontAscent, fontDescent, paragraphBaseline } = input;
  if (!(lineHeight > 0) || !(fontAscent > 0) || !(fontDescent >= 0)) return 0;
  return baselineCorrection(cssLineBoxBaseline(input), paragraphBaseline);
}

/**
 * A line box's top as Chrome paints its text: on the device px grid (Blink rounds a text
 * fragment's top — `TextFragmentPainter`, "round the y-axis to ensure consistent line heights").
 * A line centred in its box at a fractional top (a 13.2px line in a 31.5px header — 9.15) paints at
 * 9.0 at 2x.
 *
 * The place rounded is the line's on the page: `origin` is where the element's own origin stands
 * there (css px — `paintGrid.ts`), and the result is still from the element's origin. A title at
 * 7.25 with its line at 0 paints at 7.5 (15 device px at 2x), not at 7.25 (a Gantt toolbar's period,
 * 2026-12-24). A half goes up, in 1/64 px steps (`LayoutUnit::Round`).
 */
export function snapLineTopToDevice(
  top: number,
  devicePixelRatio: number | undefined,
  origin = 0,
): number {
  const scale = deviceScale(devicePixelRatio);
  const device = Math.round((origin + top) * scale * 64) / 64;
  return Math.floor(device + 0.5) / scale - origin;
}

/**
 * Where a `nowrap` line starts inside its band (`maxWidth`), as CSS `text-align` puts it. The
 * paragraph was laid out again at `layoutWidth` (its own width, rounded up) and aligns the line
 * inside that — so the offset is what is left: a line as wide as its band starts at the band's
 * start (a centred ActionButton label sat half the rounding to the right — 2026-12-24), a line wider
 * than its band starts there too and runs out of its end.
 */
export function resolveNowrapAlignOffset(input: {
  align: "left" | "center" | "right";
  /** The box the text aligns in; absent or unbounded = the line's own width. */
  band: number | undefined;
  /** The line's own width (`getMaxIntrinsicWidth`). */
  lineWidth: number;
  /** The width the paragraph was laid out at. */
  layoutWidth: number;
}): number {
  if (input.align === "left") return 0;
  const band =
    typeof input.band === "number" && input.band < 100000
      ? Math.max(input.band, input.lineWidth)
      : input.lineWidth;
  const rest = band - input.layoutWidth;
  return input.align === "center" ? rest / 2 : rest;
}
