import { cssFontVariations, fontFamily } from "@composition/rendering";
import { docCounters } from "../../../../../packages/shared/src/catalog/docCounters";
import { inlineTextContent } from "../../../../../packages/shared/src/catalog/runtime/inlineText";
import { measureCssLineBox } from "../workspace/canvas/utils/cssLineBoxMetrics";
import type { EmbindEnumEntity, Paragraph, Typeface } from "canvaskit-wasm";
import { DEFAULT_FONT_FEATURES } from "../workspace/canvas/layout/engines/cssResolver";
import {
  calculateMaxContentWidth,
  calculateMinContentWidth,
  measureTextWidth,
  measureTextWithWhiteSpace,
} from "../workspace/canvas/layout/engines/utils";
import { skiaFontManager } from "../workspace/canvas/skia/fontManager";
import {
  addChipPlaceholder,
  chipParagraphIndices,
} from "../workspace/canvas/skia/inlineEdge";
import {
  breakBeforeSplitWord,
  paragraphRangeWidth,
  tellNormalLines,
} from "../workspace/canvas/utils/textWrapUtils";
import {
  getCanvasKit,
  isCanvasKitInitialized,
} from "../workspace/canvas/skia/initCanvasKit";
import {
  catalogRunFont,
  catalogInlineLineMetrics,
  type CatalogTextMeasure,
  type CatalogTextRunFont,
} from "./compositionRoot";
import {
  alignTextRuns,
  sliceTextRuns,
} from "../workspace/canvas/utils/textRunAlign";
import {
  CATALOG_LINE_FIT_SLACK,
  catalogFontFamilies,
  catalogTextBreaksWords,
} from "./boxModel";
import {
  collapsesSegmentBreaks,
  transformSegmentBreaks,
} from "../workspace/canvas/utils/textWhiteSpace";
import {
  cssFontFamilyList,
  measureFontBox,
} from "../workspace/canvas/utils/textMeasure";

type Font = Parameters<CatalogTextMeasure>[1];
// Canvas2D accepts CSS generic families; Skia's registered-family list must not replace them.
const cssTextFamily = (font: Font) =>
  cssFontFamilyList((font.fontFamily ?? fontFamily.sans).split(","));
type Cluster = ReturnType<
  NonNullable<CatalogTextMeasure["inline"]>
>["clusters"][number];

/**
 * ADR-319 Phase 3 (Decision 3) — the paragraphs a size preview keeps: one per text leaf (the
 * `leaf` a `rewrap` measure names), shaped once and laid out again at each width (SkParagraph
 * keeps the shaping across `layout` — the result equals a new paragraph's, Phase 0 prototype). A
 * leaf whose text · font · runs change replaces its paragraph (the old one deleted at once). The
 * last release deletes all at once: a measured paragraph is never handed to a draw (the Canvas draws
 * the paint's own — `nodeRendererText`), so no frame can hold it (ADR-174's loss was a drawn
 * paragraph deleted mid-frame). Nothing else keeps a measured paragraph.
 */
type HeldParagraph = {
  readonly text: string;
  readonly font: Font;
  readonly runs: string | undefined;
  readonly paragraph: Paragraph;
  readonly max: number;
  readonly min: number;
};
let heldParagraphs: Map<string, HeldParagraph> | undefined;
let paragraphHolds = 0;
/** Dev · test: paragraphs held now · made for a hold · deleted from it (`made = deleted` once closed). */
const holdStats = { made: 0, deleted: 0, peak: 0 };
export function catalogMeasureParagraphHoldStats(): {
  held: number;
  made: number;
  deleted: number;
  peak: number;
} {
  return { held: heldParagraphs?.size ?? 0, ...holdStats };
}
export function resetCatalogMeasureParagraphHoldStats(): void {
  holdStats.made = holdStats.deleted = holdStats.peak = 0;
}
function dropHeld(entry: HeldParagraph): void {
  entry.paragraph.delete();
  holdStats.deleted += 1;
}
function holdMeasureParagraphs(): () => void {
  paragraphHolds += 1;
  heldParagraphs ??= new Map();
  let open = true;
  return () => {
    if (!open) return;
    open = false;
    paragraphHolds -= 1;
    if (paragraphHolds > 0 || !heldParagraphs) return;
    const held = heldParagraphs;
    heldParagraphs = undefined;
    for (const entry of held.values()) dropHeld(entry);
  };
}
const runsKey = (runs: readonly CatalogTextRunFont[] | undefined) =>
  runs?.length ? JSON.stringify(runs) : undefined;

/**
 * The paint's paragraph of `text` in `font` (its `runs` each in its own — ADR-299), built and not
 * laid out. The caller lays it out and deletes it.
 */
function measureParagraphOf(
  text: string,
  font: Font,
  runs: readonly CatalogTextRunFont[] | undefined,
): Paragraph {
  const ck = getCanvasKit();
  const families = catalogFontFamilies(font.fontFamily).map((family) =>
    skiaFontManager.resolveFamily(family),
  );
  const slant =
    font.fontStyle === "italic"
      ? ck.FontSlant.Italic
      : font.fontStyle === "oblique"
        ? ck.FontSlant.Oblique
        : ck.FontSlant.Upright;
  const weight =
    (Object.values(ck.FontWeight) as EmbindEnumEntity[]).find(
      (entry) => entry?.value === font.fontWeight,
    ) ?? ck.FontWeight.Normal;
  const heightMultiplier = font.lineHeight > 0 ? font.lineHeight : undefined;
  const textStyle = {
    fontFamilies: families,
    fontSize: font.fontSize,
    locale: font.locale,
    fontStyle: { weight, slant },
    fontFeatures: DEFAULT_FONT_FEATURES,
    ...(font.letterSpacing ? { letterSpacing: font.letterSpacing } : {}),
    ...(heightMultiplier !== undefined
      ? { heightMultiplier, halfLeading: true }
      : {}),
  };
  const builder = ck.ParagraphBuilder.MakeFromFontCollection(
    new ck.ParagraphStyle({
      textStyle,
      ...(heightMultiplier !== undefined
        ? {
            strutStyle: {
              strutEnabled: true,
              fontFamilies: families,
              fontSize: font.fontSize,
              heightMultiplier,
              halfLeading: true,
            },
          }
        : {}),
    }),
    skiaFontManager.getFontCollection(),
  );
  builder.pushStyle(
    new ck.TextStyle({
      ...textStyle,
      fontVariations: cssFontVariations(font.fontWeight, 100, font.fontSize),
    }),
  );
  if (runs?.length) {
    // ADR-299 — each run in its own font (the paint's `pushStyle` per run, `nodeRendererText`).
    let at = 0;
    for (const run of runs) {
      if (run.start > at) builder.addText(text.slice(at, run.start));
      const runFont = catalogRunFont(font, run);
      const runWeight =
        (Object.values(ck.FontWeight) as EmbindEnumEntity[]).find(
          (entry) => entry?.value === runFont.fontWeight,
        ) ?? ck.FontWeight.Normal;
      const runStyle = new ck.TextStyle({
        ...textStyle,
        fontSize: runFont.fontSize,
        fontStyle: {
          weight: runWeight,
          slant:
            runFont.fontStyle === "italic"
              ? ck.FontSlant.Italic
              : runFont.fontStyle === "oblique"
                ? ck.FontSlant.Oblique
                : ck.FontSlant.Upright,
        },
        fontVariations: cssFontVariations(
          runFont.fontWeight,
          100,
          runFont.fontSize,
        ),
      });
      if (run.inset) {
        // (A token chip — S2 체크리스트 §4.1 TokenField Phase 3: one placeholder as wide as its text +
        //  both insets, as the paint builds it, `addChipPlaceholder`.)
        const chip = ck.ParagraphBuilder.MakeFromFontCollection(
          new ck.ParagraphStyle({ textStyle }),
          skiaFontManager.getFontCollection(),
        );
        chip.pushStyle(runStyle);
        chip.addText(text.slice(run.start, run.end));
        const chipText = chip.build();
        chipText.layout(100000);
        addChipPlaceholder(
          ck,
          builder,
          chipText.getMaxIntrinsicWidth() + 2 * run.inset,
        );
        chipText.delete();
        chip.delete();
      } else {
        builder.pushStyle(runStyle);
        builder.addText(text.slice(run.start, run.end));
        builder.pop();
      }
      at = run.end;
    }
    if (at < text.length) builder.addText(text.slice(at));
  } else builder.addText(text);
  if (process.env.NODE_ENV === "development") docCounters.paragraphBuilds += 1;
  const paragraph = builder.build();
  builder.delete();
  return paragraph;
}

/**
 * The Canvas paint's own paragraph (`nodeRendererText`: shared font collection, Pretendard with
 * the default font features and the `wght` variation) measured without drawing: intrinsic widths
 * and, at `maxWidth`, the wrapped line count. Undefined before CanvasKit and the font are ready.
 */
function paragraphMetrics(
  text: string,
  font: Font,
  maxWidth?: number,
  runs?: readonly CatalogTextRunFont[],
  collectInline = false,
  leaf?: string,
):
  | {
      max: number;
      min: number;
      lines: number;
      height: number;
      firstBaseline?: number;
      clusters?: Cluster[];
    }
  | undefined {
  if (!isCanvasKitInitialized() || !skiaFontManager.hasFont("Pretendard"))
    return undefined;
  // (A size preview's paragraph for this leaf, shaped from the same text · font · runs.)
  const held =
    leaf !== undefined && !collectInline ? heldParagraphs : undefined;
  if (held) {
    const key = runsKey(runs);
    const entry = held.get(leaf!);
    if (
      entry &&
      entry.font === font &&
      entry.text === text &&
      entry.runs === key
    ) {
      if (maxWidth === undefined) entry.paragraph.layout(100000);
      return paragraphResult(
        entry.paragraph,
        text,
        font,
        maxWidth,
        runs,
        entry.max,
        entry.min,
        undefined,
      );
    }
    if (entry) {
      held.delete(leaf!);
      dropHeld(entry);
    }
  }
  const paragraph = measureParagraphOf(text, font, runs);
  paragraph.layout(100000);
  const max = paragraph.getMaxIntrinsicWidth();
  const min = paragraph.getMinIntrinsicWidth();
  const clusters: Cluster[] | undefined = collectInline ? [] : undefined;
  if (clusters) {
    for (let at = 0; at < text.length;) {
      const info = paragraph.getGlyphInfoAt(at);
      const end =
        info?.graphemeClusterTextRange.end ??
        at + (text.codePointAt(at)! > 0xffff ? 2 : 1);
      const run = runs?.find((run) => run.start <= at && run.end > at);
      const ownFont = run ? catalogRunFont(font, run) : font;
      const { height, baseline } = catalogInlineLineMetrics(
        catalogTextMeasure,
        text.slice(at, end),
        ownFont,
      );
      clusters.push({
        start: at,
        end,
        width: info
          ? Math.abs(
              info.graphemeLayoutBounds[2] - info.graphemeLayoutBounds[0],
            )
          : 0,
        height,
        baseline,
      });
      at = Math.max(at + 1, end);
    }
  }
  if (held) {
    held.set(leaf!, { text, font, runs: runsKey(runs), paragraph, max, min });
    holdStats.made += 1;
    holdStats.peak = Math.max(holdStats.peak, held.size);
    return paragraphResult(
      paragraph,
      text,
      font,
      maxWidth,
      runs,
      max,
      min,
      clusters,
    );
  }
  try {
    return paragraphResult(
      paragraph,
      text,
      font,
      maxWidth,
      runs,
      max,
      min,
      clusters,
    );
  } finally {
    paragraph.delete();
  }
}

/** A shaped paragraph's metrics at `maxWidth` (laid out at 100000 when absent — the caller's). */
function paragraphResult(
  paragraph: Paragraph,
  text: string,
  font: Font,
  maxWidth: number | undefined,
  runs: readonly CatalogTextRunFont[] | undefined,
  max: number,
  min: number,
  clusters: Cluster[] | undefined,
) {
  // CSS `white-space: normal` breaks only at break opportunities: a word wider than the box
  // overflows on its own line (the paragraph would split it), so wrap at no less than min-content
  // — unless the text may break inside a word (`overflow-wrap` / `word-break`), as the paragraph
  // does. (+ the line-fit slack: the paragraph breaks a line that fits to the sub-pixel.)
  let laid = paragraph;
  // A word wider than the box lets only itself out: every other line still breaks at the box
  // (`tellNormalLines` — the lines the paint tells its paragraph). Laid out at the word's width
  // the paragraph counted every line that wide — fewer lines than are drawn, a box shorter than
  // its text (수리 검증 2026-12-24). Styled runs keep the one width (ADR-299 — a told line
  // moves their ranges).
  const told =
    maxWidth !== undefined &&
    !runs?.length &&
    !catalogTextBreaksWords(font) &&
    (font.wordBreak ?? "normal") === "normal" &&
    (min > maxWidth || mayHoldLongToken(text, maxWidth, font.fontSize))
      ? longWordLines(paragraph, text, maxWidth + CATALOG_LINE_FIT_SLACK)
      : undefined;
  if (told !== undefined) {
    laid = measureParagraphOf(told, font, undefined);
    laid.layout(100000);
    let width = maxWidth! + CATALOG_LINE_FIT_SLACK;
    // (Whole px above the widest line — the paragraph floors the width it is laid out at.)
    for (const line of laid.getLineMetrics())
      width = Math.max(width, Math.ceil(line.width) + 1);
    laid.layout(width);
  } else if (maxWidth !== undefined) {
    const width =
      (catalogTextBreaksWords(font) ? maxWidth : Math.max(maxWidth, min)) +
      CATALOG_LINE_FIT_SLACK;
    paragraph.layout(width);
    // CSS starts a word it has to break on a line of its own (`breakBeforeSplitWord` — the
    // paragraph breaks it where it stands, in the room left on its line): the lines the paint
    // draws (its hints · the same turns), so the box is as tall as its text. Asked until no word
    // is left so split — a paragraph of its own each turn, never the held one (its text is the
    // leaf's at every width).
    if (
      (font.wordBreak ?? "normal") === "normal" &&
      (font.overflowWrap === "break-word" || font.overflowWrap === "anywhere")
    ) {
      const chips = runs?.some((run) => run.inset)
        ? chipParagraphIndices(
            text,
            runs.map((run) => ({ ...run, chip: run.inset || undefined })),
          )
        : undefined;
      const fromParagraph = (index: number): number => {
        if (!chips) return index;
        let at = 0;
        while (at < text.length && chips[at]! < index) at++;
        return at;
      };
      let current = text;
      for (;;) {
        const next = breakBeforeSplitWord(
          current,
          laid.getLineMetrics().map((line) => fromParagraph(line.startIndex)),
        );
        if (next === current) break;
        current = next;
        if (laid !== paragraph) laid.delete();
        laid = measureParagraphOf(current, font, runs);
        laid.layout(width);
      }
    }
  }
  try {
    return laidParagraphResult(laid, text, font, runs, max, min, clusters);
  } finally {
    if (laid !== paragraph) laid.delete();
  }
}

const LONG_RUNS = new Map<number, RegExp>();
/**
 * Whether `text` has a run without white space long enough to be wider than `width` (a glyph is
 * no wider than its font size; CJK folds between characters). The paragraph's min-content does
 * not see such a word when it is a URL · a path: ICU breaks after "/" · "?" where the browser —
 * and the paint's tokens — keep it whole, so the measure counted lines the paint does not draw
 * (a Text's box a line shorter than its lines, 독립 확인 2026-12-24).
 */
function mayHoldLongToken(
  text: string,
  width: number,
  fontSize: number,
): boolean {
  const count = Math.max(2, Math.floor(width / Math.max(1, fontSize)));
  if (text.length < count) return false;
  let run = LONG_RUNS.get(count);
  if (!run) {
    run = new RegExp(
      `[^\\s\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af\\uff00-\\uffef]{${count},}`,
    );
    LONG_RUNS.set(count, run);
  }
  return run.test(text);
}

/** `tellNormalLines` of a shaped paragraph's text, by its own widths laid out unbroken. */
function longWordLines(
  paragraph: Paragraph,
  text: string,
  fit: number,
): string | undefined {
  const ck = getCanvasKit();
  paragraph.layout(100000);
  return tellNormalLines(text, fit, (start, end) =>
    paragraphRangeWidth(ck, paragraph, start, end),
  );
}

/** The metrics of a paragraph laid out at its width (`paragraphResult`). */
function laidParagraphResult(
  paragraph: Paragraph,
  text: string,
  font: Font,
  runs: readonly CatalogTextRunFont[] | undefined,
  max: number,
  min: number,
  clusters: Cluster[] | undefined,
) {
  const lineMetrics = paragraph.getLineMetrics();
  const firstLine = lineMetrics[0];
  let firstBaseline = catalogTextMeasure.fontBox?.(font)
    ? undefined
    : firstLine?.baseline;
  if (runs?.length && firstLine) {
    const baselineOf = (value: Font) => {
      const box = catalogTextMeasure.fontBox?.(value);
      return box
        ? catalogInlineLineMetrics(catalogTextMeasure, text, value).baseline
        : undefined;
    };
    firstBaseline = baselineOf(font);
    for (const run of runs) {
      if (run.start >= firstLine.endIndex || run.end <= firstLine.startIndex)
        continue;
      const baseline = baselineOf(catalogRunFont(font, run));
      if (baseline !== undefined)
        firstBaseline = Math.max(firstBaseline ?? 0, baseline);
    }
  }
  const metrics = {
    max,
    min,
    lines: lineMetrics.length,
    height: paragraph.getHeight(),
    ...(firstBaseline !== undefined ? { firstBaseline } : {}),
    ...(clusters ? { clusters } : {}),
  };
  return metrics;
}

/**
 * ADR-248 layout text measurement for the catalog composition root. With CanvasKit ready it
 * measures the paint's own paragraph (the glyphs the Canvas draws — default font features such as
 * Pretendard cv11 change advances, which Canvas 2D `measureText` cannot apply); before that the
 * shared Canvas 2D metrics. Without `maxWidth`: single-line max-content / min-content widths
 * (`width` ceil, intrinsic `exactWidth` and `minWidth` unrounded for CSS flex sizing) and one
 * line box; with `maxWidth` the `white-space: normal` wrapped height.
 */
export const catalogTextMeasure: CatalogTextMeasure = (
  raw,
  font,
  maxWidth,
  runs,
  leaf,
) => {
  // CSS white-space processing (the paint's paragraph follows the same rule, ADR-027): under
  // `normal` / `nowrap` a line break is one space; under the `pre` family it is a hard break, so
  // each line is measured on its own (`pre` never wraps) — the box grows with the lines.
  if (collapsesSegmentBreaks(font.whiteSpace)) {
    const block = transformSegmentBreaks(raw);
    return measureOneBlock(
      block,
      font,
      maxWidth,
      runs && alignTextRuns(raw, runs, block),
      leaf,
    );
  }
  // (One paragraph per leaf is held — a text of hard-broken lines measures each line anew.)
  if (!raw.includes("\n"))
    return measureOneBlock(raw, font, maxWidth, runs, leaf);
  const lineHeight =
    font.lineHeight > 0 ? font.fontSize * font.lineHeight : undefined;
  const lines = raw.split("\n");
  const lineWidth = font.whiteSpace === "pre" ? undefined : maxWidth;
  let height = 0;
  let width = 0;
  let minWidth = 0;
  let lineStart = 0;
  let firstBaseline: number | undefined;
  for (const [index, line] of lines.entries()) {
    const lineRuns =
      runs && sliceTextRuns(runs, lineStart, lineStart + line.length);
    lineStart += line.length + 1;
    const metrics = measureOneBlock(line || " ", font, lineWidth, lineRuns);
    // (The first line owns the first baseline, even at zero height.)
    if (index === 0) firstBaseline = metrics.firstBaseline;
    height += line ? metrics.height : (lineHeight ?? metrics.height);
    width = Math.max(width, metrics.width);
    minWidth = Math.max(minWidth, metrics.minWidth ?? metrics.width);
  }
  const baseline = firstBaseline !== undefined ? { firstBaseline } : {};
  return maxWidth === undefined
    ? { width, exactWidth: width, minWidth, height, ...baseline }
    : { width: maxWidth, height, ...baseline };
};

/**
 * The font box a CSS line box is built from — ascent · descent (Chrome rounds each to whole px)
 * and the x-height (`vertical-align: middle`) — for `leafBaseline` · the strut · `middle`.
 * Read from the CanvasKit typeface the Canvas paints with (the same Pretendard file the Preview
 * loads): Canvas 2D `fontBoundingBox*` reads the builder document's font, which may still be
 * loading when the root is built (a fallback font's 11.5 baseline instead of 12 — live 2026-11-02).
 * Before CanvasKit, the Canvas 2D metrics.
 */
catalogTextMeasure.fontBox = (font) =>
  canvasKitFontBox(font) ??
  measureFontBox(
    cssTextFamily(font),
    font.fontSize,
    font.fontWeight,
    font.locale,
  );

catalogTextMeasure.hold = holdMeasureParagraphs;

catalogTextMeasure.lineMetrics = (font) =>
  measureCssLineBox(
    { ...font, fontFamily: cssTextFamily(font) },
    isCanvasKitInitialized() ? skiaFontManager.getFontCollection() : undefined,
  );

type FontBox = { ascent: number; descent: number; xHeight: number };
/** Per typeface (a reloaded font is a new object) and size. */
const fontBoxCache = new WeakMap<Typeface, Map<number, FontBox>>();

function canvasKitFontBox(font: Font): FontBox | undefined {
  if (!isCanvasKitInitialized() || !skiaFontManager.hasFont("Pretendard"))
    return undefined;
  const typeface =
    catalogFontFamilies(font.fontFamily)
      .map(
        (family) =>
          // FontMgr의 내부 alias는 Paragraph 등록용이다. Typeface 저장소는 사용자 family로 찾는다.
          skiaFontManager.getTypeface(
            family,
            String(font.fontWeight ?? 400),
            font.fontStyle ?? "normal",
          ) ?? skiaFontManager.getTypeface(family),
      )
      .find((face) => face !== undefined) ??
    skiaFontManager.getTypeface("Pretendard");
  if (!typeface) return undefined;
  let sizes = fontBoxCache.get(typeface);
  if (!sizes) fontBoxCache.set(typeface, (sizes = new Map()));
  const cached = sizes.get(font.fontSize);
  if (cached) return cached;
  const ck = getCanvasKit();
  // Glyph bounds come back in whole px (16px "x" → 9, Chrome's x-height 8.48): read the outline at
  // 1000px and scale.
  const face = new ck.Font(typeface, X_HEIGHT_PROBE_SIZE);
  try {
    const metrics = face.getMetrics();
    const bounds = face.getGlyphBounds(face.getGlyphIDs("x"));
    const scale = font.fontSize / X_HEIGHT_PROBE_SIZE;
    const box = {
      ascent: -metrics.ascent * scale,
      descent: metrics.descent * scale,
      xHeight: -bounds[1]! * scale,
    };
    sizes.set(font.fontSize, box);
    return box;
  } finally {
    face.delete();
  }
}
const X_HEIGHT_PROBE_SIZE = 1000;

/** One block of text with no hard breaks (the measure before white-space was read). */
const measureOneBlock = (
  text: string,
  font: Parameters<CatalogTextMeasure>[1],
  maxWidth: number | undefined,
  runs?: readonly CatalogTextRunFont[],
  leaf?: string,
): ReturnType<CatalogTextMeasure> => {
  const lineHeight =
    font.lineHeight > 0 ? font.fontSize * font.lineHeight : undefined;
  const paragraph = paragraphMetrics(text, font, maxWidth, runs, false, leaf);
  if (paragraph) {
    // (Runs of other sizes make a line taller than the strut — the paragraph's own height, as the
    //  CSS line box grows with its tallest inline box.)
    const lineBox = (lines: number) =>
      lineHeight !== undefined && !runs?.length
        ? lines * lineHeight
        : paragraph.height;
    if (maxWidth === undefined)
      return {
        width: Math.ceil(paragraph.max),
        exactWidth: paragraph.max,
        minWidth: paragraph.min,
        height: lineBox(1),
        ...(paragraph.firstBaseline !== undefined
          ? { firstBaseline: paragraph.firstBaseline }
          : {}),
      };
    return {
      width: maxWidth,
      height: lineBox(Math.max(1, paragraph.lines)),
      ...(paragraph.firstBaseline !== undefined
        ? { firstBaseline: paragraph.firstBaseline }
        : {}),
    };
  }
  if (maxWidth === undefined) {
    const width = calculateMaxContentWidth(
      text,
      font.fontSize,
      cssTextFamily(font),
      font.fontWeight,
      font.locale,
    );
    const oneLine = measureTextWithWhiteSpace(
      text,
      font.fontSize,
      cssTextFamily(font),
      font.fontWeight,
      "nowrap",
      width,
      undefined,
      undefined,
      lineHeight,
      font.letterSpacing,
      font.locale,
    );
    return {
      width,
      exactWidth: measureTextWidth(
        text,
        font.fontSize,
        cssTextFamily(font),
        font.fontWeight,
        {
          locale: font.locale,
          letterSpacing: font.letterSpacing,
          fontStyle: font.fontStyle,
        },
      ),
      minWidth: calculateMinContentWidth(
        text,
        font.fontSize,
        cssTextFamily(font),
        font.fontWeight,
        font.wordBreak ?? "normal",
        font.locale,
      ),
      height: oneLine.height,
    };
  }
  const wrapped = measureTextWithWhiteSpace(
    text,
    font.fontSize,
    cssTextFamily(font),
    font.fontWeight,
    "normal",
    maxWidth,
    font.wordBreak,
    font.overflowWrap ??
      (font.wordBreak === "break-word" ? "break-word" : undefined),
    lineHeight,
    font.letterSpacing,
    font.locale,
  );
  return { width: maxWidth, height: wrapped.height };
};

/** Shape one unwrapped stream. Rust consumes advances and Unicode text, not pre-positioned lines. */
catalogTextMeasure.inline = (raw, font, runs) => {
  const ws = font.whiteSpace ?? "normal";
  const text = inlineTextContent(raw, ws);
  const normalizedRuns = runs && alignTextRuns(raw, runs, text);
  const shaped = paragraphMetrics(text, font, undefined, normalizedRuns, true);
  const { height, baseline } = catalogInlineLineMetrics(
    catalogTextMeasure,
    text,
    font,
  );
  const clusters =
    shaped?.clusters ??
    [
      ...new Intl.Segmenter(font.locale, { granularity: "grapheme" }).segment(
        text,
      ),
    ].map(({ index, segment }) => ({
      start: index,
      end: index + segment.length,
      width:
        measureTextWidth(
          text.slice(0, index + segment.length),
          font.fontSize,
          cssTextFamily(font),
          font.fontWeight,
          {
            locale: font.locale,
            letterSpacing: font.letterSpacing,
            fontStyle: font.fontStyle,
          },
        ) -
        measureTextWidth(
          text.slice(0, index),
          font.fontSize,
          cssTextFamily(font),
          font.fontWeight,
          {
            locale: font.locale,
            letterSpacing: font.letterSpacing,
            fontStyle: font.fontStyle,
          },
        ),
      height,
      baseline,
    }));
  return {
    text,
    clusters,
    nowrap: ws === "nowrap" || ws === "pre",
    breakAll: font.wordBreak === "break-all",
    keepAll: font.wordBreak === "keep-all",
    preserveSpaces: ws === "pre" || ws === "pre-wrap",
  };
};
