import type {
  CanvasKit,
  Canvas,
  FontMgr,
  Paragraph,
  Paint,
  EmbindEnumEntity,
} from "canvaskit-wasm";
import {
  CODE_FONT_FAMILY,
  CODE_FONT_WEIGHT,
  codeFontParts,
  cssFontVariations,
} from "@composition/rendering";
import {
  resolveFontVariantFeatures,
  DEFAULT_FONT_FEATURES,
} from "../layout/engines/cssResolver";
import {
  cssNormalBreakProcess,
  computeKeepAllWidth,
  hintedLinesFit,
  layoutToldLines,
  tellParagraphLines,
  preprocessBreakWordText,
} from "../utils/textWrapUtils";
import { USE_CANVAS2D_MEASURE } from "../wasm-bindings/featureFlags";
import { CATALOG_LINE_FIT_SLACK } from "@/builder/catalogRuntime/boxModel";
import { collapseTextWhiteSpace } from "../utils/textWhiteSpace";
import {
  isSyntheticSmallCaps,
  SMALL_CAPS_SCALE,
  splitSmallCapsRuns,
} from "../utils/smallCapsSynthesis";
import {
  needsFallback,
  measureWithCanvas2D,
  segmentGraphemes,
} from "../utils/canvas2dSegmentCache";
import {
  cssFontFamilyList,
  measureFontBox,
  type TextMeasureStyle,
} from "../utils/textMeasure";
import { registerSkiaCacheDestroy, SkiaDisposable } from "./disposable";
import { acquirePooledPaint, releasePooledPaint } from "./paints";
import { drawSkeletonLines } from "./skeletonLines";
import { buildPath } from "./buildPath";
import { withSystemGlyphs } from "./systemGlyphFonts";
import { skiaFontManager } from "./fontManager";
import { noteTextFaces } from "./nodeRendererTextFonts";
import { observe } from "../../../utils/perfMarks";
import { getCacheMetrics } from "./cacheMetrics";
import { renderCounters, renderScope } from "./renderCounters";
import {
  drainPendingWasmDisposals,
  scheduleWasmDisposal,
} from "./deferredDisposal";
import type { SkiaNodeData, SkiaTextRun } from "./nodeRendererTypes";
import { alignTextRuns, sliceTextRuns } from "../utils/textRunAlign";
import {
  addChipPlaceholder,
  changesSize,
  chipParagraphIndices,
} from "./inlineEdge";
import {
  getTextParagraphCacheKey,
  textNeedsEllipsis,
} from "./textParagraphKey";
import {
  getRetainedParagraphCount,
  lastParagraphMissReason,
  resolveRetainedParagraph,
  retainParagraph,
} from "./retainedParagraph";
import {
  baselineCorrection,
  expectsOneLine,
  rebreaksHintedLines,
  resolveCssBaselineCorrection,
  resolveNowrapAlignOffset,
  snapLineTopToDevice,
} from "./textGlyphCentering";
import { measureCssLineBox } from "../utils/cssLineBoxMetrics";
import { withTextInk } from "./textInkPaint";
import { paintGridReach, paintGridY } from "./paintGrid";
import {
  cssLetterSpacingShift,
  resolveCssDecorationLines,
  type CssDecorationLine,
} from "./textDecorationGeometry";
import {
  decorationInkCrossings,
  drawWithInkGaps,
} from "./textDecorationSkipInk";

// paragraph 소유 = 텍스트 노드 (ADR-174). 구 전역 content-키 LRU 와 전환
// 플래그는 Phase 3 에서 제거됨 — 상한/퇴거 개념 자체가 사라졌고, 수명은
// 노드 수명이다 (해제 경로: retainedParagraph.releaseParagraphsIn).

// ── dev 계측 (ADR-174 Phase 0) ────────────────────────────────────────────
// paragraph 는 유일하게 계측 채널이 없던 캐시였고, 그것이 상한 스래싱 →
// 텍스트 소실이 조용히 진행된 이유이기도 하다. hit/miss/eviction/size 는 다른
// 캐시(nodePicture/paintPool)와 같은 `__composition_CACHE_METRICS__` 채널로,
// walk 당 draw 수와 고유 키 수(= 중복 계수, G1)는 census 로 노출한다.
const PARAGRAPH_METRICS_DEV = process.env.NODE_ENV === "development";
const PARAGRAPH_MISS_COUNTER = {
  first: "paragraphMissFirst",
  released: "paragraphMissReleased",
  key: "paragraphMissKey",
  fontMgr: "paragraphMissFontMgr",
} as const;

let censusActive = false;
let censusDraws = 0;
const censusKeys = new Set<string>();
const censusNodes = new Set<string>();

/**
 * 캐시 조회 직전에 호출 — hit/miss 와 무관하게 "이 프레임이 그린 텍스트" 1건.
 *
 * `nodes` 는 per-node retained 소유 시의 보유 개수, `keys` 는 현행 content 키의
 * 보유 개수다. 둘의 비가 retained 전환으로 잃는 dedup 크기 = 중복 계수 (G1).
 * 프레임을 가로질러 누적하므로 여러 프레임/여러 페이지를 훑어 문서 전체 집계에
 * 쓸 수 있다 (draws 만 프레임 반복에 비례해 부풀어난다).
 */
function observeParagraphDraw(
  key: string,
  elementId: string | undefined,
): void {
  if (!censusActive) return;
  censusDraws++;
  censusKeys.add(key);
  if (elementId !== undefined) censusNodes.add(elementId);
}

function syncParagraphMetricsSize(): void {
  if (PARAGRAPH_METRICS_DEV) {
    getCacheMetrics("paragraph").setSize(getRetainedParagraphCount());
  }
}

/**
 * 프레임 밖 pending 폐기 배수 — 캔버스 teardown / 명시 정리.
 *
 * retained paragraph 자체의 해제는 노드 사망 경로가 담당한다
 * (`releaseParagraphsIn` — registerSkiaNode 교체 / unregisterSkiaNode /
 * clearSkiaRegistry). 여기서는 그 경로가 예약해 둔 pending 폐기를 프레임
 * 밖에서 즉시 배수해 WASM 누수를 막는다 (R3).
 */
export function clearTextParagraphCache(): void {
  drainPendingWasmDisposals();
}

// 통합 해제 경로 등록 (ADR-153 Phase 2 레지스트리) — 캔버스 teardown 시 배수.
// paragraph 는 종전 이 레지스트리에 없어 unmount 시 WASM Paragraph 가 그대로
// 남았다 (ADR-174 Phase 1 에서 해소 — 폐기 경로 단일화의 일부).
registerSkiaCacheDestroy("paragraphCache", clearTextParagraphCache);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    drainPendingWasmDisposals();
  });
}

// dev 전용 디버그 전역 — ADR-174 실측/검증 probe (nodePictureCache 와 동일 패턴).
// census 는 "한 walk 이 그린 텍스트 draw 수 / 그 중 고유 캐시 키 수" 를 재며,
// 둘의 비(중복 계수)가 per-node retained 전환 시 잃는 dedup 크기다 (G1).
if (typeof window !== "undefined" && import.meta.env?.DEV) {
  (
    window as unknown as Record<string, unknown>
  ).__composition_PARAGRAPH_DEBUG__ = {
    size: (): number => getRetainedParagraphCount(),
    census: {
      start(): void {
        censusActive = true;
        censusDraws = 0;
        censusKeys.clear();
        censusNodes.clear();
      },
      stop(): void {
        censusActive = false;
      },
      report(): {
        active: boolean;
        draws: number;
        uniqueKeys: number;
        uniqueNodes: number;
        duplicationFactor: number;
        retainedCount: number;
      } {
        return {
          active: censusActive,
          draws: censusDraws,
          uniqueKeys: censusKeys.size,
          uniqueNodes: censusNodes.size,
          // per-node retained ÷ content-키 dedup — 노드 소유가 지불하는 중복 배수
          duplicationFactor:
            censusKeys.size === 0 ? 0 : censusNodes.size / censusKeys.size,
          // 실제 보유량 (G1 재측정의 관측 지점) — 살아 있는 텍스트 노드 수와 같다
          retainedCount: getRetainedParagraphCount(),
        };
      },
    },
  };
}

/** 텍스트를 그린 노드-로컬 원점 — ADR-027 D2 오버레이 정렬용 (executor 가 element-local 로 환산). */
export interface TextDrawPoint {
  drawX: number;
  drawY: number;
  /**
   * 그린 글자가 노드 상자 밖으로 나갔다 (`clipText` 가 아니면 자르지 않는다). hit bounds 밖 paint 라
   * damage 부분 재기록이 그 영역을 모른다 (ADR-263).
   */
  overflows: boolean;
}

/** 1 px 넘게 상자 밖이면 넘친 것으로 본다 (안티앨리어싱 · 반올림 여유). */
const PAINT_OVERFLOW_TOLERANCE = 1;
/** A width no line wraps at — the unbounded layout width this file lays single lines out at. */
const UNWRAPPED_WIDTH = 100000;

function paragraphOverflows(
  paragraph: Paragraph,
  drawX: number,
  drawY: number,
  width: number,
  height: number,
): boolean {
  const right = drawX + paragraph.getLongestLine();
  const bottom = drawY + paragraph.getHeight();
  // (`lineTop` moves a line to the page's device px grid, up to `paintGridReach()` — a partial
  //  redraw clears that much more too (`SkiaRenderer.renderDamagedContent`), so it is no overflow.
  //  A title whose glyphs start 1px above its box stood at −1.08 at a fractional place: every edit
  //  around it drew the screen in full, 2026-12-26.)
  const toleranceY = PAINT_OVERFLOW_TOLERANCE + paintGridReach();
  return (
    drawX < -PAINT_OVERFLOW_TOLERANCE ||
    drawY < -toleranceY ||
    right > width + PAINT_OVERFLOW_TOLERANCE ||
    bottom > height + toleranceY
  );
}

/**
 * What a paragraph was built from: its characters, the runs over them and the runs' places in the
 * paragraph's own text (a chip run is one placeholder — `chipParagraphIndices`).
 */
interface PaintedText {
  readonly text: string;
  readonly runs: readonly SkiaTextRun[] | undefined;
  readonly toParagraph: ((index: number) => number) | undefined;
}
const paintedTextOf = (
  text: string,
  runs: readonly SkiaTextRun[] | undefined,
): PaintedText => {
  const indices = runs?.some((run) => run.chip)
    ? chipParagraphIndices(text, runs)
    : undefined;
  return {
    text,
    runs,
    toParagraph: indices ? (index) => indices[index]! : undefined,
  };
};
/** The text the paragraph itself holds: a chip run is one placeholder character there. */
function paragraphTextOf({ text, runs, toParagraph }: PaintedText): string {
  if (!toParagraph || !runs) return text;
  let out = "";
  let at = 0;
  for (const run of runs) {
    if (!run.chip || run.end <= run.start) continue;
    out += `${text.slice(at, run.start)}\uFFFC`;
    at = run.end;
  }
  return out + text.slice(at);
}
type DecorationStyle = NonNullable<
  NonNullable<SkiaNodeData["text"]>["decorationStyle"]
>;
/**
 * Of a retained paragraph that is not simply its node's text: `painted` — its lines were told, so
 * its runs are over the told text; `split` — some of its lines run out of the box and start at its
 * start edge, so it is drawn in blocks (made again for each record: a paragraph has one alignment).
 */
const retainedPaint = new WeakMap<
  Paragraph,
  { readonly painted: PaintedText; readonly split: boolean }
>();

/** Whether an ellipsized line kept none of its text (SkParagraph: "…" and the first character do not fit). */
function ellipsisDroppedAll(paragraph: Paragraph): boolean {
  const line = paragraph.getLineMetrics()[0];
  return !!line && line.endIndex === line.startIndex;
}

const ONE_ELLIPSIZED_LINE = { maxLines: 1, ellipsis: "\u2026" } as const;

export function renderText(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
  fontMgr: FontMgr,
): TextDrawPoint | undefined {
  if (!node.text) return undefined;

  // fontMgr 교체 시 일괄 clear 는 없다 — retained entry 가 생성 시점 fontMgr 을
  // 들고 있어 resolveRetainedParagraph 가 per-entry 로 무효 판정 + 지연 폐기한다.

  const whiteSpace = node.text.whiteSpace ?? "normal";
  // CSS §4.1.1 공백 처리 — normal · nowrap 은 `\n` 도 공백으로 접는다 (DOM 과 같이).
  const processedText = collapseTextWhiteSpace(node.text.content, whiteSpace);

  const layoutMaxWidth =
    whiteSpace === "nowrap" || whiteSpace === "pre"
      ? 100000
      : node.text.maxWidth;
  const wordBreak = node.text.wordBreak ?? "normal";
  const overflowWrap = node.text.overflowWrap ?? "normal";
  const heightMultiplier = node.text.lineHeight
    ? node.text.lineHeight / node.text.fontSize
    : 0;
  const textIndent = node.text.textIndent ?? 0;
  const isEllipsis = textNeedsEllipsis(node);

  const key = getTextParagraphCacheKey(node, processedText);

  // ADR-299 — a range-formatted text: its runs over the text the paragraph is built from. The
  // paragraph breaks its own lines (no Canvas 2D hints — one style cannot measure runs of several
  // sizes), as the layout measure does (`catalogTextMeasure` — the same runs, the same paragraph).
  const richRuns = node.text.runs?.length ? node.text.runs : undefined;
  const richText = processedText;
  const alignedRuns = richRuns
    ? alignTextRuns(node.text.content, richRuns, richText)
    : undefined;
  // The families a part of the text is drawn in: the node's, and the fonts of the characters they miss.
  const paintFamilies = (text: string, run?: SkiaTextRun): string[] => {
    const { fontFamilies, fontSize, fontWeight, fontStyle, locale } =
      node.text!;
    return withSystemGlyphs(
      fontFamilies.map((family) => skiaFontManager.resolveFamily(family)),
      text,
      {
        families: fontFamilies,
        fontSize: run?.fontSize ?? fontSize,
        fontWeight: run?.fontWeight ?? fontWeight,
        italic: !!(run?.fontStyle ?? fontStyle),
        locale,
      },
    );
  };
  // The code font has one face: at a bold request SkParagraph emboldens it, the DOM draws it as it is. The
  //   parts of a text that font draws are asked at its own weight; the rest keep the style's (`codeFontParts`
  //   — `undefined` when there is nothing to split).
  const codeParts = (text: string, weight: number) =>
    codeFontParts(text, node.text!.fontFamilies, weight, {
      loaded: (family) => skiaFontManager.hasFont(family),
      draws: (char) => skiaFontManager.hasGlyph(CODE_FONT_FAMILY, char),
    });
  // A chip run's text on its own (its width is the placeholder's · drawn at it — `addChipPlaceholder`):
  //   the main paragraph's text style with the run's weight · size · color. Laid out; the caller deletes.
  const chipTextParagraph = (run: SkiaTextRun, text: string): Paragraph => {
    const families = paintFamilies(text, run);
    const features = [
      ...DEFAULT_FONT_FEATURES,
      ...resolveFontVariantFeatures(node.text!.fontVariant ?? "normal"),
    ];
    const fontSize = run.fontSize ?? node.text!.fontSize;
    const weight = run.fontWeight ?? node.text!.fontWeight ?? 400;
    const styleAt = (weight: number) => ({
      fontFamilies: families,
      locale: node.text!.locale,
      fontSize,
      fontStyle: {
        weight:
          (Object.values(ck.FontWeight) as EmbindEnumEntity[]).find(
            (entry) => entry?.value === weight,
          ) ?? ck.FontWeight.Normal,
        slant: ck.FontSlant.Upright,
        width: ck.FontWidth.Normal,
      },
      color: run.color ?? node.text!.color,
      letterSpacing: node.text!.letterSpacing ?? 0,
      ...(heightMultiplier > 0 ? { heightMultiplier, halfLeading: true } : {}),
      ...(features.length > 0 ? { fontFeatures: features } : {}),
      fontVariations: cssFontVariations(weight, 100, fontSize),
    });
    const style = styleAt(weight);
    const builder = ck.ParagraphBuilder.MakeFromFontCollection(
      new ck.ParagraphStyle({ textStyle: style }),
      skiaFontManager.getFontCollection(),
    );
    // (The ink every paragraph takes — `withTextInk`: a token's label is the weight of the
    //  Preview's whatever its color.)
    const push = (weight: number): void => {
      const textStyle = new ck.TextStyle(styleAt(weight));
      if (
        !withTextInk(ck, style.color, (fg, bg) =>
          builder.pushPaintStyle(textStyle, fg, bg),
        )
      )
        builder.pushStyle(textStyle);
    };
    push(weight);
    for (const part of codeParts(text, weight) ?? [{ text, own: false }]) {
      if (part.own) push(CODE_FONT_WEIGHT);
      builder.addText(part.text);
      if (part.own) builder.pop();
    }
    const paragraph = builder.build();
    builder.delete();
    paragraph.layout(100000);
    return paragraph;
  };

  const devicePixelRatio =
    typeof globalThis.devicePixelRatio === "number"
      ? globalThis.devicePixelRatio
      : undefined;
  // The painted baseline at the CSS line box's: SkParagraph rounds it to whole px, Chrome works in
  // device px. The DOM's own line box of this font and line height is read first (as a text record's
  // `baseline` is — `measureCssLineBox`); the same rule from the font's box where no layout measures
  // (`resolveCssBaselineCorrection`).
  const cssBaselineShift = (paragraph: Paragraph): number => {
    const baseline = paragraph.getLineMetrics()[0]?.baseline;
    if (baseline === undefined) return 0;
    if (node.text!.baseline !== undefined)
      return node.text!.baseline - Math.round(baseline);
    const lineHeight = node.text!.lineHeight;
    if (!lineHeight) return 0;
    const fontFamily = cssFontFamilyList(node.text!.fontFamilies);
    const fontWeight = node.text!.fontWeight ?? 400;
    const measured = measureCssLineBox({
      fontFamily,
      fontSize: node.text!.fontSize,
      fontWeight,
      ...(node.text!.fontStyle ? { fontStyle: "italic" } : {}),
      lineHeight: lineHeight / node.text!.fontSize,
      ...(node.text!.locale ? { locale: node.text!.locale } : {}),
    });
    if (measured) return baselineCorrection(measured.baseline, baseline);
    const font = measureFontBox(
      fontFamily,
      node.text!.fontSize,
      fontWeight,
      node.text!.locale,
    );
    if (!font) return 0;
    return resolveCssBaselineCorrection({
      lineHeight,
      fontAscent: font.ascent,
      fontDescent: font.descent,
      paragraphBaseline: baseline,
      devicePixelRatio,
    });
  };

  // The text block as CSS sizes it: each line is the line height (SkParagraph rounds a line's own —
  // a 13.2px line reports 13). Runs of their own sizes grow their lines: the paragraph's height.
  const cssBlockHeight = (paragraph: Paragraph): number => {
    const lineHeight = node.text!.lineHeight;
    if (!lineHeight || alignedRuns) return paragraph.getHeight();
    return Math.max(1, paragraph.getLineMetrics().length) * lineHeight;
  };
  // (The line box's top lands on the device px grid, as Chrome paints its text.)
  const lineTop = (top: number): number =>
    snapLineTopToDevice(top, devicePixelRatio, paintGridY());

  const computeDrawY = (paragraph: Paragraph): number => {
    const verticalAlign = node.text!.verticalAlign;
    const hasExplicitBottomPadding =
      typeof node.text!.paddingBottom === "number" &&
      node.text!.paddingBottom >= 0;

    // explicit "top" 은 아래 paddingTop 분기로 보낸다 (2026-09-03, ADR-923 TextArea rows) — 종전엔
    //   explicit paddingBottom 이 있으면 "top" 도 여기서 중앙 배치돼 Style 패널 "top" 이 no-op 이었고,
    //   TextArea Input placeholder 가 rows 상자 중앙에 놓였다 (DOM `<textarea>` 는 위).
    if (
      hasExplicitBottomPadding &&
      (!verticalAlign || verticalAlign === "baseline")
    ) {
      // The line box (one line or many) centred in the content box, as the DOM centres it. Not by
      //   the glyphs' ink: that lifted a Badge's "gButton" above the same text in a Button (2026-11-02).
      const contentHeight =
        node.height - node.text!.paddingTop - (node.text!.paddingBottom ?? 0);
      return (
        lineTop(
          node.text!.paddingTop +
            Math.max(0, (contentHeight - cssBlockHeight(paragraph)) / 2),
        ) + cssBaselineShift(paragraph)
      );
    }

    const shift = cssBaselineShift(paragraph);
    if (
      !verticalAlign ||
      verticalAlign === "top" ||
      verticalAlign === "baseline"
    ) {
      return lineTop(node.text!.paddingTop) + shift;
    }
    const textHeight = cssBlockHeight(paragraph);
    switch (verticalAlign) {
      case "middle":
        return lineTop((node.height - textHeight) / 2) + shift;
      case "bottom":
        return lineTop(node.height - textHeight) + shift;
      default:
        return lineTop(node.text!.paddingTop) + shift;
    }
  };

  // G4: text-shadow 2-pass — shadow를 원본 텍스트보다 먼저 렌더.
  // CSS 스펙: 첫 번째 shadow가 맨 위 → 역순 순회로 아래부터 렌더.
  // ColorFilter.MakeMatrix로 원본 paragraph 색상을 shadow 색상으로 오버라이드.
  const renderTextShadows = (
    paragraph: Paragraph,
    drawX: number,
    drawY: number,
  ): void => {
    if (!node.text!.textShadows?.length) return;
    for (let si = node.text!.textShadows.length - 1; si >= 0; si--) {
      const shadow = node.text!.textShadows[si];
      canvas.save();
      canvas.translate(shadow.offsetX, shadow.offsetY);

      let blurLayerAdded = false;
      if (shadow.sigma > 0) {
        const blurFilter = ck.ImageFilter.MakeBlur(
          shadow.sigma,
          shadow.sigma,
          ck.TileMode.Decal,
          null,
        );
        const blurPaint = acquirePooledPaint(ck);
        blurPaint.setImageFilter(blurFilter);
        canvas.saveLayer(blurPaint);
        releasePooledPaint(blurPaint);
        blurFilter.delete();
        blurLayerAdded = true;
      }

      // 행렬 레이아웃 (4x5 row-major):
      //   [0  0  0  0  sr]  R' = sr
      //   [0  0  0  0  sg]  G' = sg
      //   [0  0  0  0  sb]  B' = sb
      //   [0  0  0  sa 0 ]  A' = A * sa (원본 alpha에 shadow alpha 곱)
      const sr = shadow.color[0];
      const sg = shadow.color[1];
      const sb = shadow.color[2];
      const sa = shadow.color[3];
      const shadowFilter = ck.ColorFilter.MakeMatrix([
        0,
        0,
        0,
        0,
        sr,
        0,
        0,
        0,
        0,
        sg,
        0,
        0,
        0,
        0,
        sb,
        0,
        0,
        0,
        sa,
        0,
      ]);
      const shadowPaint = acquirePooledPaint(ck);
      shadowPaint.setColorFilter(shadowFilter);
      canvas.saveLayer(shadowPaint);
      releasePooledPaint(shadowPaint);
      // The layer holds the filter (sk_sp): drop the handle like the blur's (audit L11).
      shadowFilter.delete();

      canvas.drawParagraph(paragraph, drawX, drawY);

      canvas.restore(); // color filter saveLayer
      if (blurLayerAdded) canvas.restore(); // blur saveLayer
      canvas.restore(); // translate
    }
  };

  const drawTextWithPresentationColor = (
    paragraph: Paragraph,
    drawX: number,
    drawY: number,
  ): void => {
    const presentationColor = node.text!.presentationColor;
    const canonicalColor = node.text!.color;
    const presentationColorIsCanonical =
      !presentationColor ||
      !canonicalColor ||
      (presentationColor.length === canonicalColor.length &&
        presentationColor.every(
          (channel, index) => channel === canonicalColor[index],
        ));
    if (presentationColorIsCanonical) {
      canvas.drawParagraph(paragraph, drawX, drawY);
      return;
    }

    // Keep paragraph metrics and the retained paragraph cache canonical. The
    // presentation slot only changes the paint color for this draw pass.
    const colorFilter = ck.ColorFilter.MakeMatrix([
      0,
      0,
      0,
      0,
      presentationColor[0],
      0,
      0,
      0,
      0,
      presentationColor[1],
      0,
      0,
      0,
      0,
      presentationColor[2],
      0,
      0,
      0,
      presentationColor[3],
      0,
    ]);
    const colorPaint = acquirePooledPaint(ck);
    colorPaint.setColorFilter(colorFilter);
    canvas.saveLayer(colorPaint);
    releasePooledPaint(colorPaint);
    colorFilter.delete();
    canvas.drawParagraph(paragraph, drawX, drawY);
    canvas.restore();
  };

  // text-decoration lines as the Preview draws them (`resolveCssDecorationLines`): along each line's
  // advance (letter spacing included, as CSS), from the painted baseline — SkParagraph paints a line
  // at its baseline rounded to whole px.
  const drawCssDecorations = (
    paragraph: Paragraph,
    drawX: number,
    drawY: number,
    painted: PaintedText,
  ): void => {
    const text = node.text!;
    if (painted.runs) {
      drawRunDecorations(
        ck,
        canvas,
        paragraph,
        text,
        painted.runs,
        drawX,
        drawY,
        painted,
      );
      return;
    }
    if (!text.decoration) return;
    const font = measureFontBox(
      cssFontFamilyList(text.fontFamilies),
      text.fontSize,
      text.fontWeight ?? 400,
      text.locale,
    );
    const lines = paragraph.getLineMetrics();
    if (lines.length === 0) return;
    const color = text.decorationColor ?? text.presentationColor ?? text.color;
    const style = text.decorationStyle ?? "solid";
    const dpr =
      typeof globalThis.devicePixelRatio === "number"
        ? globalThis.devicePixelRatio
        : 1;
    const paint = acquirePooledPaint(ck);
    try {
      paint.setAntiAlias(true);
      paint.setColor(color);
      for (const [index, line] of lines.entries()) {
        if (line.width <= 0) continue;
        const x0 = drawX + line.left;
        const x1 = x0 + line.width;
        const baseline = drawY + Math.round(line.baseline);
        const decorated = resolveCssDecorationLines({
          fontSize: text.fontSize,
          fontAscent: font?.ascent ?? line.ascent,
          baseline,
          dpr,
          decoration: text.decoration,
        });
        for (const each of decorated)
          drawInkSkippingLine(ck, canvas, paint, style, x0, x1, each, {
            paragraph,
            text: painted.text,
            line: index,
            x: drawX,
            baseline,
          });
      }
    } finally {
      paint.setStyle(ck.PaintStyle.Fill);
      paint.setPathEffect(null);
      paint.setStrokeWidth(1);
      releasePooledPaint(paint);
    }
  };

  // The retained hit and the fresh miss draw the same: shadows and text inside the `clipText` box
  // (ellipsis lays out one line). The hit path drew unclipped — a re-recorded fixed-height text
  // overflowed its box where the DOM clips it (audit M9).
  const drawParagraphBox = (
    paragraph: Paragraph,
    drawX: number,
    drawY: number,
    painted: PaintedText,
    align: unknown = node.text?.align,
  ): void => {
    const shouldClip = node.text?.clipText === true && !isEllipsis;
    // A rotated label (Chart category X axis — D2b) turns the whole draw (shadows, glyphs, decorations) about
    //   its anchor, as the DOM `rotate(angle x y)` does.
    const rotate = node.text?.rotate;
    // (The box does not turn with its label.)
    if (shouldClip) {
      const inset = node.text!.clipTextInset ?? 0;
      const [top, right, bottom, left] =
        typeof inset === "number" ? [inset, inset, inset, inset] : inset;
      canvas.save();
      canvas.clipRect(
        ck.XYWHRect(
          left,
          top,
          Math.max(0, node.width - left - right),
          Math.max(0, node.height - top - bottom),
        ),
        ck.ClipOp.Intersect,
        true,
      );
    }
    if (rotate) {
      canvas.save();
      canvas.rotate(rotate.angle, rotate.x, rotate.y);
    }
    // (`clipBand` — the label's own element clips it, inside a drawing of many labels.)
    const band = node.text?.clipBand;
    if (band !== undefined) {
      canvas.save();
      canvas.clipRect(
        ck.XYWHRect(
          node.text!.paddingLeft - band,
          0,
          node.text!.maxWidth + 2 * band,
          node.height,
        ),
        ck.ClipOp.Intersect,
        true,
      );
    }
    // An ellipsis line wider than its box (a first character that does not fit beside "…"): cut there.
    const cutsEllipsis =
      isEllipsis && paragraph.getLongestLine() > node.text!.maxWidth;
    if (cutsEllipsis) {
      canvas.save();
      canvas.clipRect(
        ck.XYWHRect(
          0,
          0,
          node.text!.paddingLeft + node.text!.maxWidth,
          node.height,
        ),
        ck.ClipOp.Intersect,
        true,
      );
    }
    // Glyphs where CSS puts them: SkParagraph splits the letter spacing around each glyph.
    const glyphX =
      drawX + cssLetterSpacingShift(node.text?.letterSpacing, align);
    const skeleton = node.text?.skeleton;
    if (skeleton) {
      // (No decoration: the generated `CatalogSkeleton.css` hides it on the DOM too.)
      const text = node.text!;
      const border = node.box?.strokeWidths?.[1] ?? node.box?.strokeWidth ?? 0;
      drawSkeletonLines(ck, canvas, paragraph, glyphX, drawY, skeleton, {
        keepTrailingSpaces: whiteSpace === "pre" || whiteSpace === "pre-wrap",
        fontBox: measureFontBox(
          cssFontFamilyList(text.fontFamilies),
          text.fontSize,
          text.fontWeight ?? 400,
          text.locale,
        ),
        ...(isEllipsis ? { ellipsisRight: node.width - border - glyphX } : {}),
      });
      if (cutsEllipsis) canvas.restore();
      if (band !== undefined) canvas.restore();
      if (rotate) canvas.restore();
      if (shouldClip) canvas.restore();
      return;
    }
    if (painted.toParagraph && painted.runs)
      drawRunChips(
        ck,
        canvas,
        paragraph,
        node.text!,
        painted.runs,
        (run) => chipTextParagraph(run, painted.text.slice(run.start, run.end)),
        glyphX,
        drawY,
      );
    renderTextShadows(paragraph, glyphX, drawY);
    drawTextWithPresentationColor(paragraph, glyphX, drawY);
    // Decorations from the same origin: SkParagraph's line `left` already holds the leading half
    //   of the spacing, so the line spans the CSS advance (live Compare Mode 2026-11-02).
    drawCssDecorations(paragraph, glyphX, drawY, painted);
    if (cutsEllipsis) canvas.restore();
    if (band !== undefined) canvas.restore();
    if (rotate) canvas.restore();
    if (shouldClip) canvas.restore();
  };

  observeParagraphDraw(key, node.elementId);

  // 소유자는 이 텍스트 노드 객체다. 노드 identity 는 내용이 실제로 바뀔 때만
  // 교체되므로 (StoreRenderBridge.registerBuiltNode — 이동은 교체하지 않는다),
  // 팬/드래그 중에도 hit 이 유지된다.
  const retained = resolveRetainedParagraph(node, key, fontMgr);
  const retainedAs = retained && retainedPaint.get(retained.paragraph);
  if (retained && !retainedAs?.split) {
    noteTextFaces(retained.paragraph, node.text);
    if (PARAGRAPH_METRICS_DEV) getCacheMetrics("paragraph").recordHit();
    const drawY = computeDrawY(retained.paragraph);
    const drawX = node.text.paddingLeft + textIndent + retained.alignOffset;
    drawParagraphBox(
      retained.paragraph,
      drawX,
      drawY,
      retainedAs?.painted ?? paintedTextOf(richText, alignedRuns),
    );
    return {
      drawX,
      drawY,
      overflows:
        !(node.text?.clipText === true && !isEllipsis) &&
        paragraphOverflows(
          retained.paragraph,
          drawX,
          drawY,
          node.width,
          node.height,
        ),
    };
  }
  if (PARAGRAPH_METRICS_DEV) {
    getCacheMetrics("paragraph").recordMiss();
    // ADR-266 Phase 0: 미스 사유 · full 기록 안에서 새로 만든 paragraph 수
    renderCounters[PARAGRAPH_MISS_COUNTER[lastParagraphMissReason()]] += 1;
    if (renderScope.kind === "full") renderCounters.contentRecordedText += 1;
  }

  const scope = new SkiaDisposable();
  try {
    let textAlign: EmbindEnumEntity;
    const rawAlign = node.text.align;
    if (typeof rawAlign === "string") {
      const alignMap: Record<string, EmbindEnumEntity> = {
        left: ck.TextAlign.Left,
        center: ck.TextAlign.Center,
        right: ck.TextAlign.Right,
      };
      textAlign = alignMap[rawAlign] ?? ck.TextAlign.Left;
    } else {
      textAlign = rawAlign ?? ck.TextAlign.Left;
    }

    const fontWeightMap: Record<number, EmbindEnumEntity> = {
      100: ck.FontWeight.Thin,
      200: ck.FontWeight.ExtraLight,
      300: ck.FontWeight.Light,
      400: ck.FontWeight.Normal,
      500: ck.FontWeight.Medium,
      600: ck.FontWeight.SemiBold,
      700: ck.FontWeight.Bold,
      800: ck.FontWeight.ExtraBold,
      900: ck.FontWeight.Black,
    };
    const fontWeight =
      fontWeightMap[node.text.fontWeight ?? 400] ?? ck.FontWeight.Normal;

    const fontSlantMap: Record<number, EmbindEnumEntity> = {
      0: ck.FontSlant.Upright,
      1: ck.FontSlant.Italic,
      2: ck.FontSlant.Oblique,
    };
    const fontSlant =
      fontSlantMap[node.text.fontStyle ?? 0] ?? ck.FontSlant.Upright;

    const fontVariantStr = node.text.fontVariant ?? "normal";
    const variantFeatures = resolveFontVariantFeatures(fontVariantStr);
    const fontFeatureTags = [...DEFAULT_FONT_FEATURES, ...variantFeatures];
    // small-caps 합성 (smallCapsSynthesis.ts): 번들 폰트에 smcp 가 없어 feature 태그만으로는 소문자
    //   그대로였다 — Chrome 처럼 소문자 run 을 대문자 × 0.7 로 그린다. 줄 높이는 strut 이 본문 크기로 고정.
    const synthSmallCaps = isSyntheticSmallCaps(fontVariantStr);

    const heightMultiplierOpt =
      heightMultiplier > 0 ? heightMultiplier : undefined;

    const resolvedFamilies = paintFamilies(processedText);

    const paraStyle = new ck.ParagraphStyle({
      textStyle: {
        fontFamilies: resolvedFamilies,
        locale: node.text!.locale,
        fontSize: node.text.fontSize,
        fontStyle: {
          weight: fontWeight,
          slant: fontSlant,
          width: ck.FontWidth.Normal,
        },
        color: node.text.color,
        letterSpacing: node.text.letterSpacing ?? 0,
        wordSpacing: node.text.wordSpacing ?? 0,
        ...(heightMultiplierOpt !== undefined
          ? { heightMultiplier: heightMultiplierOpt, halfLeading: true }
          : {}),
        ...(fontFeatureTags.length > 0
          ? { fontFeatures: fontFeatureTags }
          : {}),
      },
      textAlign,
      ...(heightMultiplierOpt !== undefined || synthSmallCaps
        ? {
            strutStyle: {
              strutEnabled: true,
              fontFamilies: resolvedFamilies,
              fontSize: node.text.fontSize,
              ...(heightMultiplierOpt !== undefined
                ? { heightMultiplier: heightMultiplierOpt, halfLeading: true }
                : {}),
              // (Runs of other sizes grow their line past the strut, as a CSS line box grows with
              //  its tallest inline box — ADR-299. A text of one size keeps the forced strut: a line
              //  that holds a token chip alone is a line high too.)
              forceStrutHeight: !changesSize(alignedRuns, node.text.fontSize),
            },
          }
        : {}),
      ...(isEllipsis ? ONE_ELLIPSIZED_LINE : {}),
    });
    const ellipsisStyle = () =>
      isEllipsis
        ? paraStyle
        : new ck.ParagraphStyle({
            ...paraStyle,
            textAlign: ck.TextAlign.Left,
            ...ONE_ELLIPSIZED_LINE,
          });

    let renderableText = alignedRuns ? richText : processedText;
    /** The runs over `renderableText`. */
    let renderableRuns = alignedRuns;
    let effectiveLayoutWidth = isEllipsis ? node.text.maxWidth : layoutMaxWidth;
    /** The line breaks are Canvas 2D's (`measureWithCanvas2D` — ADR-051). */
    let hinted = false;
    /** Hinted lines the paragraph broke again by its own measure — its lines are the layout's. */
    let rebroken = false;

    if (!alignedRuns && !isEllipsis && layoutMaxWidth < 100000) {
      // ADR-051: Canvas 2D Break Hint Injection
      // Canvas 2D가 결정한 줄바꿈을 \n으로 삽입하여 CanvasKit 렌더링에 강제.
      // 측정(Canvas 2D)과 렌더링(CanvasKit)의 줄바꿈 일치를 구조적으로 보장.
      const c2dStyle: TextMeasureStyle = {
        locale: node.text.locale,
        fontSize: node.text.fontSize,
        fontFamily: node.text.fontFamilies.join(", "),
        fontWeight: node.text.fontWeight,
        fontStyle: node.text.fontStyle,
        fontVariant: node.text.fontVariant,
        letterSpacing: node.text.letterSpacing,
        wordSpacing: node.text.wordSpacing,
        lineHeight: node.text.lineHeight,
        wordBreak,
        overflowWrap,
        whiteSpace,
      };

      if (USE_CANVAS2D_MEASURE && !needsFallback(c2dStyle)) {
        const c2dResult = measureWithCanvas2D(
          processedText,
          c2dStyle,
          layoutMaxWidth,
        );
        hinted = true;
        renderableText = c2dResult.hintedText;
        // +1: Canvas 2D↔CanvasKit sub-pixel 차이로 인한 오발 줄바꿈 방지
        effectiveLayoutWidth = Math.max(
          layoutMaxWidth,
          Math.ceil(c2dResult.width) + 1,
        );
      } else if (wordBreak === "normal" && overflowWrap === "normal") {
        const result = cssNormalBreakProcess(
          ck,
          paraStyle,
          skiaFontManager.getFontCollection(),
          processedText,
          layoutMaxWidth,
        );
        renderableText = result.text;
        effectiveLayoutWidth = result.effectiveWidth;
      } else if (wordBreak === "break-all") {
        // (Its lines are told below, from the paragraph's own widths — as the layout measure's.)
        effectiveLayoutWidth = layoutMaxWidth;
      } else if (overflowWrap === "break-word" || overflowWrap === "anywhere") {
        if (wordBreak === "keep-all") {
          effectiveLayoutWidth = computeKeepAllWidth(
            ck,
            paraStyle,
            skiaFontManager.getFontCollection(),
            processedText,
            layoutMaxWidth,
            true,
          );
        } else {
          renderableText = preprocessBreakWordText(
            ck,
            paraStyle,
            skiaFontManager.getFontCollection(),
            processedText,
            layoutMaxWidth,
          );
          effectiveLayoutWidth = layoutMaxWidth;
        }
      } else if (wordBreak === "keep-all") {
        effectiveLayoutWidth = computeKeepAllWidth(
          ck,
          paraStyle,
          skiaFontManager.getFontCollection(),
          processedText,
          layoutMaxWidth,
          false,
        );
      }
    }

    // ⚠️ per-call builder (`Make` + fontMgr 직접 전달) 금지 — 호출마다 새
    // FontCollection 이 만들어져, 아래 pushStyle 의 fontVariations 가 paragraph
    // 마다 ~5.78 MB variable font 인스턴스를 따로 보유하게 된다 (2026-07-31
    // 실측 — fontManager.getFontCollection() 주석 참조). 공유 collection 은
    // (typeface × variation) 인스턴스를 paragraph 간 공유해 이 비용을 없앤다.
    const builder = scope.track(
      ck.ParagraphBuilder.MakeFromFontCollection(
        paraStyle,
        observe("render.text.fontCollection", () =>
          skiaFontManager.getFontCollection(),
        ),
      ),
    );
    // Variable font: fontFeatures + fontVariations(wght axis)를 pushStyle로 명시 적용.
    // ParagraphStyle.textStyle만으로는 CanvasKit에서 Variable font의
    // weight/fontFeatures가 렌더링에 반영되지 않는 문제 대응.
    //
    // Decorations are not SkParagraph's: it places them from the font's underline metrics, the
    // Preview by Chrome's rules — `drawCssDecorations` draws them after the text (2026-11-02).
    // (`weight`: the code font's own, for the parts it draws at a bold request — `addText`.)
    const runTextStyle = (
      fontSize: number,
      run?: SkiaTextRun,
      weight: number | undefined = run?.fontWeight,
    ) =>
      new ck.TextStyle({
        fontFamilies: run
          ? paintFamilies(processedText, run)
          : resolvedFamilies,
        locale: node.text!.locale,
        fontSize,
        fontStyle: {
          weight:
            weight !== undefined
              ? (fontWeightMap[weight] ?? fontWeight)
              : fontWeight,
          slant:
            run?.fontStyle !== undefined
              ? (fontSlantMap[run.fontStyle] ?? fontSlant)
              : fontSlant,
          width: ck.FontWidth.Normal,
        },
        color: run?.color ?? node.text!.color,
        letterSpacing: node.text!.letterSpacing ?? 0,
        wordSpacing: node.text!.wordSpacing ?? 0,
        ...(heightMultiplierOpt !== undefined
          ? { heightMultiplier: heightMultiplierOpt, halfLeading: true }
          : {}),
        ...(fontFeatureTags.length > 0
          ? { fontFeatures: fontFeatureTags }
          : {}),
        fontVariations: cssFontVariations(
          weight ?? node.text!.fontWeight ?? 400,
          100,
          fontSize,
        ),
      });
    // (The glyphs' paint: the style's color through `withTextInk` — one ink for every color.)
    const pushRun = (
      target: typeof builder,
      fontSize: number,
      run?: SkiaTextRun,
      weight?: number,
    ): void => {
      const style =
        weight === undefined
          ? runTextStyle(fontSize, run)
          : runTextStyle(fontSize, run, weight);
      if (
        !withTextInk(ck, run?.color ?? node.text!.color, (fg, bg) =>
          target.pushPaintStyle(style, fg, bg),
        )
      )
        target.pushStyle(style);
    };
    // Text in the style pushed for it (`fontSize` · `run` are that style's). Where the code font draws
    //   at a bold request, its parts go in at the face's own weight (`codeParts`).
    const addText = (
      target: typeof builder,
      text: string,
      fontSize: number,
      run?: SkiaTextRun,
    ): void => {
      const parts = codeParts(
        text,
        run?.fontWeight ?? node.text!.fontWeight ?? 400,
      );
      if (!parts) {
        target.addText(text);
        return;
      }
      for (const part of parts) {
        if (part.own) pushRun(target, fontSize, run, CODE_FONT_WEIGHT);
        target.addText(part.text);
        if (part.own) target.pop();
      }
    };
    // ADR-299 — each run in its own style over the node's (the small-caps synthesis inside it).
    const addRuns = (
      target: typeof builder,
      text: string,
      runs: readonly SkiaTextRun[],
    ): void => {
      const addPart = (part: string, run?: SkiaTextRun) => {
        const size = run?.fontSize ?? node.text!.fontSize;
        if (!synthSmallCaps) {
          addText(target, part, size, run);
          return;
        }
        for (const piece of splitSmallCapsRuns(part, fontVariantStr)) {
          if (!piece.small) {
            addText(target, piece.text, size, run);
            continue;
          }
          pushRun(target, size * SMALL_CAPS_SCALE, run);
          addText(target, piece.text, size * SMALL_CAPS_SCALE, run);
          target.pop();
        }
      };
      let at = 0;
      for (const run of runs) {
        if (run.start > at) addPart(text.slice(at, run.start));
        pushRun(target, run.fontSize ?? node.text!.fontSize, run);
        if (run.chip) {
          const chipText = chipTextParagraph(
            run,
            text.slice(run.start, run.end),
          );
          addChipPlaceholder(
            ck,
            target,
            chipText.getMaxIntrinsicWidth() + 2 * run.chip.inset,
          );
          chipText.delete();
        } else addPart(text.slice(run.start, run.end), run);
        target.pop();
        at = run.end;
      }
      if (at < text.length) addPart(text.slice(at));
    };
    /** `text` (the node's, or some of its lines) as the paragraph's content. */
    const addContent = (
      target: typeof builder,
      text: string,
      runs: readonly SkiaTextRun[] | undefined,
    ): void => {
      pushRun(target, node.text!.fontSize);
      if (runs) addRuns(target, text, runs);
      else if (synthSmallCaps) {
        // 소문자 run 만 축소 TextStyle 로 — 공백 · 숫자 · 한글 · 대문자는 본문 크기 (Chrome 합성과 같다).
        for (const run of splitSmallCapsRuns(text, fontVariantStr)) {
          if (run.small) {
            pushRun(target, node.text!.fontSize * SMALL_CAPS_SCALE);
            addText(target, run.text, node.text!.fontSize * SMALL_CAPS_SCALE);
            target.pop();
          } else {
            addText(target, run.text, node.text!.fontSize);
          }
        }
      } else addText(target, text, node.text!.fontSize);
    };
    const contentParagraph = (
      style: typeof paraStyle,
      text: string,
      runs: readonly SkiaTextRun[] | undefined,
    ): Paragraph => {
      const own = scope.track(
        ck.ParagraphBuilder.MakeFromFontCollection(
          style,
          skiaFontManager.getFontCollection(),
        ),
      );
      addContent(own, text, runs);
      return own.build();
    };
    addContent(builder, renderableText, alignedRuns);
    let paragraph = observe("render.text.paragraph.build", () =>
      builder.build(),
    );
    observe("render.text.paragraph.layout", () =>
      paragraph.layout(effectiveLayoutWidth),
    );
    // ADR-299 runs: the paragraph breaks its own lines, and where they are not CSS's they are told
    // (`tellParagraphLines` — a URL is one word, a word wider than the box is let out alone or fills
    // its lines; the layout measure asks the same). The runs go with their characters.
    let runsLaidOut = false;
    if (
      !isEllipsis &&
      layoutMaxWidth < UNWRAPPED_WIDTH &&
      (wordBreak === "break-all" || (alignedRuns && wordBreak === "normal"))
    ) {
      const { toParagraph } = paintedTextOf(renderableText, alignedRuns);
      const fit = layoutMaxWidth + CATALOG_LINE_FIT_SLACK;
      const told = tellParagraphLines(ck, paragraph, renderableText, fit, {
        breakAll: wordBreak === "break-all",
        breaksWords:
          overflowWrap === "break-word" || overflowWrap === "anywhere",
        ...(toParagraph && alignedRuns
          ? {
              atoms: alignedRuns.filter((run) => run.chip),
              indices: chipParagraphIndices(renderableText, alignedRuns),
            }
          : {}),
      });
      if (told !== undefined) {
        renderableRuns =
          alignedRuns && alignTextRuns(renderableText, alignedRuns, told);
        renderableText = told;
        paragraph.delete();
        paragraph = contentParagraph(paraStyle, told, renderableRuns);
        effectiveLayoutWidth = layoutToldLines(paragraph, fit);
        runsLaidOut = true;
      }
    }
    /** The first character of `text` and "…", on a line of their own width. */
    const firstLetterParagraph = (
      text: string,
      run: SkiaTextRun | undefined,
    ): Paragraph | undefined => {
      const [first] = segmentGraphemes(text.trimStart());
      if (first === undefined) return undefined;
      const narrow = scope.track(
        ck.ParagraphBuilder.MakeFromFontCollection(
          ellipsisStyle(),
          skiaFontManager.getFontCollection(),
        ),
      );
      pushRun(narrow, run?.fontSize ?? node.text!.fontSize, run);
      addText(
        narrow,
        `${first}\u2026`,
        run?.fontSize ?? node.text!.fontSize,
        run,
      );
      const own = narrow.build();
      own.layout(100000);
      own.layout(Math.ceil(own.getMaxIntrinsicWidth()) + 1);
      return own;
    };
    // (Read before the first character is put back below: that paragraph's width is not the text's.)
    const ellipsisRunsOut =
      isEllipsis &&
      paragraph.getMaxIntrinsicWidth() >
        node.text.maxWidth + CATALOG_LINE_FIT_SLACK;
    if (isEllipsis && ellipsisDroppedAll(paragraph)) {
      // CSS Overflow 3 `text-overflow`: a line's first character is clipped, never replaced by the
      // ellipsis. SkParagraph drops it when the two do not fit together and draws nothing (2026-12-22 —
      // a narrow NumberField's text): the first character and "…" on their own, cut at the box
      // (`drawParagraphBox`).
      const narrow = firstLetterParagraph(processedText, alignedRuns?.[0]);
      if (narrow) {
        paragraph.delete();
        paragraph = narrow;
      }
    }

    // The hints stand only while the paragraph's own measure agrees with them (`hintedLinesFit` —
    // Canvas 2D measures without the font's features, a little narrow: a line that ends within a px
    // of its box kept a word the Preview wraps, and the layout measure had counted the Preview's
    // lines). A text that does not break inside words is then broken by the paragraph's own measure,
    // from the text as given: at the box when every word fits it, and with its lines told when one
    // does not (`tellParagraphLines`, as the layout measure asks — that word alone is let out; laid out at the word's width the
    // paragraph broke every line that wide, 수리 검증 2026-12-24). One that breaks inside words
    // goes through the same repair as a hinted line broken again, below.
    const hintsFit =
      !hinted ||
      synthSmallCaps ||
      wordBreak !== "normal" ||
      hintedLinesFit(
        renderableText,
        paragraph.getLineMetrics().map((line) => line.width),
        layoutMaxWidth + CATALOG_LINE_FIT_SLACK,
      );
    if (!hintsFit && overflowWrap === "normal") {
      const ownOf = (text: string): void => {
        renderableText = text;
        paragraph.delete();
        paragraph = contentParagraph(paraStyle, text, undefined);
        paragraph.layout(UNWRAPPED_WIDTH);
      };
      const fit = layoutMaxWidth + CATALOG_LINE_FIT_SLACK;
      ownOf(processedText);
      const told = tellParagraphLines(ck, paragraph, processedText, fit);
      effectiveLayoutWidth = fit;
      if (told !== undefined) {
        ownOf(told);
        effectiveLayoutWidth = layoutToldLines(paragraph, fit);
      }
      paragraph.layout(effectiveLayoutWidth);
      rebroken = true;
    }

    // A hinted line the paragraph broke again inside a word: Canvas 2D measured the word's piece
    // narrower than it is drawn (it has no font features — `CATALOG_FONT_FEATURES`), so its break
    // left a piece that does not fit and CanvasKit dropped the last letter to a line of its own
    // (2026-12-24: a `<textarea>`'s long word — "…ghij" 231.25 measured, 233.59 drawn, in 232). The
    // word breaks where the paragraph's own shaping says — the DOM's too, with the same features —
    // from the text as given, at the width the layout measured its lines (`catalogTextMeasure`).
    if (
      hinted &&
      !synthSmallCaps &&
      !rebroken &&
      (rebreaksHintedLines({
        wordBreak,
        overflowWrap,
        hintLines: renderableText.split("\n").length,
        paragraphLines: paragraph.getLineMetrics().length,
      }) ||
        (!hintsFit &&
          wordBreak === "normal" &&
          (overflowWrap === "break-word" || overflowWrap === "anywhere")))
    ) {
      renderableText = preprocessBreakWordText(
        ck,
        paraStyle,
        skiaFontManager.getFontCollection(),
        processedText,
        layoutMaxWidth,
      );
      paragraph.delete();
      paragraph = contentParagraph(paraStyle, renderableText, undefined);
      effectiveLayoutWidth = layoutMaxWidth + CATALOG_LINE_FIT_SLACK;
      paragraph.layout(effectiveLayoutWidth);
      rebroken = true;
    }

    // ADR-299 — the measure's wrap width (`paragraphMetrics`: no less than min-content unless the
    // text breaks inside words, + the line-fit slack for a line that fits to the sub-pixel).
    if (alignedRuns && !runsLaidOut && !isEllipsis && layoutMaxWidth < 100000) {
      const breaksWords =
        wordBreak === "break-all" ||
        overflowWrap === "break-word" ||
        overflowWrap === "anywhere";
      effectiveLayoutWidth =
        (breaksWords
          ? layoutMaxWidth
          : Math.max(layoutMaxWidth, paragraph.getMinIntrinsicWidth())) +
        CATALOG_LINE_FIT_SLACK;
      paragraph.layout(effectiveLayoutWidth);
    }

    // CanvasKit 큰 width 렌더링 실패 방지:
    // paragraph.layout(100000+) 시 텍스트가 보이지 않는 CanvasKit 내부 버그.
    // nowrap/pre → maxIntrinsicWidth + 1로 재레이아웃하여 정확한 폭 사용.
    // ellipsis 는 예외 — 이미 maxWidth 로 layout 했고 (maxLines 1 + ellipsis), intrinsic 폭으로
    //   다시 layout 하면 "…" 이 사라진다 (사용자 live 2026-09-20: Truncate Text 가 Preview 는
    //   "ABCDEFG AB…", Canvas 는 678px 한 줄 전부).
    if (layoutMaxWidth >= 100000 && !isEllipsis) {
      const maxIntrinsic = paragraph.getMaxIntrinsicWidth();
      effectiveLayoutWidth = Math.ceil(maxIntrinsic) + 1;
      paragraph.layout(effectiveLayoutWidth);
    }

    // Canvas 2D↔CanvasKit 오발 줄바꿈 교정:
    // hintedText에 \n이 없는데(Canvas 2D가 한 줄 판정) CanvasKit이 줄바꿈한 경우
    // → CanvasKit 자체 측정(getMaxIntrinsicWidth)으로 재layout
    // \n이 있는 다줄 텍스트는 의도된 줄바꿈이므로 건드리지 않음
    //
    // ⚠️ ADR-057 Phase A: break-all / break-word / anywhere 경로는
    // ZWS 삽입 또는 preprocessBreakWordText 변환으로 legitimate wrap을 만든다.
    // renderableText가 원본 processedText와 다르면 그 변환 결과를 신뢰하고
    // 교정 로직을 스킵 — 그렇지 않으면 break-all의 4줄 wrap이 1줄로 잘못 복구된다.
    if (
      !alignedRuns &&
      !isEllipsis &&
      layoutMaxWidth < 100000 &&
      expectsOneLine(renderableText, processedText, rebroken)
    ) {
      const lineMetrics = paragraph.getLineMetrics();
      if (lineMetrics.length > 1) {
        const maxIntrinsic = paragraph.getMaxIntrinsicWidth();
        effectiveLayoutWidth = Math.max(
          effectiveLayoutWidth,
          Math.ceil(maxIntrinsic) + 1,
        );
        paragraph.layout(effectiveLayoutWidth);
      }
    }

    // (SkParagraph lays out at the whole px below the width it is given: a centred · right-aligned
    //  text in a 150.9px box stood up to a px left of the browser's — the rest is put back here.)
    const laidOutWidth = Math.floor(effectiveLayoutWidth);
    const alignWidth = isEllipsis ? node.text.maxWidth : layoutMaxWidth;
    let alignOffset = 0;
    if (ellipsisRunsOut) {
      // (A line too long for its box starts at its start edge and is cut there — the cut line is a
      //  little short of the box, and its alignment moved it into the middle of what was left.)
      alignOffset = -(paragraph.getLineMetrics()[0]?.left ?? 0);
    } else if (alignWidth < 100000) {
      const widthDiff = laidOutWidth - alignWidth;
      if (textAlign === ck.TextAlign.Center) {
        alignOffset = -widthDiff / 2;
      } else if (textAlign === ck.TextAlign.Right) {
        alignOffset = -widthDiff;
      }
    } else if (!isEllipsis) {
      // nowrap/pre + center/right 정렬 (ADR-151 후속 2026-07-17): nowrap 은 위에서 paragraph 를 자기
      // 폭 (올림 + 1) 으로 재layout 하므로 paragraph 내부 align 은 그 폭 안에서만 동작한다 — CSS 는
      // white-space:nowrap 이어도 밴드 (`maxWidth`) 안에서 text-align 을 유지하므로 남는 만큼을 밖에서
      // 옮긴다 (`resolveNowrapAlignOffset` — 밴드가 글자 폭과 같을 때도: 올림한 폭의 절반만큼 오른쪽에
      // 그려졌다, 2026-12-24 ActionButton · ToggleButton · Pagination).
      alignOffset = resolveNowrapAlignOffset({
        align:
          textAlign === ck.TextAlign.Center
            ? "center"
            : textAlign === ck.TextAlign.Right
              ? "right"
              : "left",
        band: node.text.maxWidth,
        lineWidth: paragraph.getMaxIntrinsicWidth(),
        layoutWidth: laidOutWidth,
      });
    }

    // CSS aligns each line in the box, and one wider than the box starts at its start edge. The
    // paragraph aligned every line in the width of its widest: moved back by the difference its
    // other lines stand right and that one ran out of the start edge (a centred long word 97px to
    // the left, 2026-12-29). A text of one line is moved whole; of more, each group of lines on
    // either side of the box's width is drawn as a paragraph of its own.
    const band = node.text.maxWidth;
    // (`ellipsisLines`: each such line ends in an ellipsis at the box's edge, whatever the alignment.)
    const { ellipsisLines } = node.text;
    const lines =
      ellipsisLines ||
      textAlign === ck.TextAlign.Center ||
      textAlign === ck.TextAlign.Right
        ? paragraph.getLineMetrics()
        : [];
    const runsOut = (line: { width: number }) =>
      line.width > band + CATALOG_LINE_FIT_SLACK;
    const blocks: { from: number; out: boolean }[] = [];
    if (!isEllipsis && band < UNWRAPPED_WIDTH && lines.some(runsOut)) {
      if (lines.length === 1 && !ellipsisLines)
        alignOffset = resolveNowrapAlignOffset({
          align: textAlign === ck.TextAlign.Center ? "center" : "right",
          band,
          lineWidth: lines[0]!.width,
          layoutWidth: laidOutWidth,
        });
      else {
        const rest = band - laidOutWidth;
        alignOffset =
          textAlign === ck.TextAlign.Center
            ? rest / 2
            : textAlign === ck.TextAlign.Right
              ? rest
              : 0;
        for (const [from, line] of lines.entries()) {
          const out = runsOut(line);
          if (blocks[blocks.length - 1]?.out !== out || (out && ellipsisLines))
            blocks.push({ from, out });
        }
      }
    }

    const painted = paintedTextOf(renderableText, renderableRuns);
    if (
      blocks.length > 0 ||
      renderableRuns !== alignedRuns ||
      renderableText !== richText
    )
      retainedPaint.set(paragraph, { painted, split: blocks.length > 0 });
    retainParagraph(node, paragraph, key, fontMgr, alignOffset);
    noteTextFaces(paragraph, node.text);
    syncParagraphMetricsSize();
    const drawY = computeDrawY(paragraph);

    const drawX = node.text.paddingLeft + textIndent + alignOffset;
    if (blocks.length === 0) drawParagraphBox(paragraph, drawX, drawY, painted);
    // (A line's place in the drawn text: the paragraph's own, or — with chips — through their map.)
    const lineStart = (line: number): number => {
      const at = lines[line]!.startIndex;
      if (!painted.toParagraph) return at;
      let index = 0;
      while (index < renderableText.length && painted.toParagraph(index) < at)
        index++;
      return index;
    };
    for (const [index, { from, out }] of blocks.entries()) {
      const next = blocks[index + 1]?.from;
      const start = lineStart(from);
      const text = renderableText
        .slice(start, next === undefined ? undefined : lineStart(next))
        .replace(next === undefined ? /$/ : /\n$/, "");
      const runs =
        renderableRuns &&
        sliceTextRuns(renderableRuns, start, start + text.length);
      const cut = out && ellipsisLines;
      let block = contentParagraph(
        cut
          ? ellipsisStyle()
          : out
            ? { ...paraStyle, textAlign: ck.TextAlign.Left }
            : paraStyle,
        text,
        runs,
      );
      block.layout(cut ? band : effectiveLayoutWidth);
      const narrow =
        cut && ellipsisDroppedAll(block)
          ? firstLetterParagraph(text, runs?.[0])
          : undefined;
      if (narrow) {
        block.delete();
        block = narrow;
      }
      // (Freed after the frame, as every paragraph drawn in it.)
      scheduleWasmDisposal(block);
      drawParagraphBox(
        block,
        out ? node.text.paddingLeft + textIndent : drawX,
        // (The painted baseline is a whole px of the paragraph's — `cssBaselineShift`.)
        drawY +
          Math.round(lines[from]!.baseline) -
          Math.round(block.getLineMetrics()[0]?.baseline ?? 0),
        paintedTextOf(text, runs),
        out ? "left" : node.text.align,
      );
    }
    return {
      drawX,
      drawY,
      overflows:
        !(node.text?.clipText === true && !isEllipsis) &&
        paragraphOverflows(paragraph, drawX, drawY, node.width, node.height),
    };
  } finally {
    scope.dispose();
  }
}

/**
 * ADR-299 Decision 2 — a range-formatted text's decoration lines: the ancestor's (CSS propagation —
 * in the decorating box's color and size, under every run) and then each run's own (`run mark ??
 * node's own`, in the run's color and size), along the run's glyph rects on each line, from the
 * line's painted baseline (SkParagraph's whole px — as the one-style `drawCssDecorations`).
 */
function drawRunDecorations(
  ck: CanvasKit,
  canvas: Canvas,
  paragraph: Paragraph,
  text: NonNullable<SkiaNodeData["text"]>,
  runs: readonly SkiaTextRun[],
  drawX: number,
  drawY: number,
  painted: PaintedText,
): void {
  const toParagraph = painted.toParagraph ?? ((index: number) => index);
  const paragraphText = paragraphTextOf(painted);
  const ancestor = text.ancestorDecoration;
  if (!ancestor && !runs.some((run) => run.decoration)) return;
  const lines = paragraph.getLineMetrics();
  if (lines.length === 0) return;
  const families = cssFontFamilyList(text.fontFamilies);
  const style = text.decorationStyle ?? "solid";
  const dpr =
    typeof globalThis.devicePixelRatio === "number"
      ? globalThis.devicePixelRatio
      : 1;
  const lineOf = (top: number, bottom: number) => {
    const middle = (top + bottom) / 2;
    return Math.max(
      0,
      lines.findIndex(
        (line) =>
          middle >= line.baseline - line.ascent &&
          middle <= line.baseline + line.descent,
      ),
    );
  };
  const paint = acquirePooledPaint(ck);
  try {
    paint.setAntiAlias(true);
    const draw = (
      start: number,
      end: number,
      decoration: number,
      fontSize: number,
      fontWeight: number,
      color: Float32Array,
    ) => {
      if (!decoration || end <= start) return;
      const font = measureFontBox(families, fontSize, fontWeight, text.locale);
      paint.setColor(color);
      for (const box of paragraph.getRectsForRange(
        toParagraph(start),
        toParagraph(end - 1) + 1,
        ck.RectHeightStyle.Tight,
        ck.RectWidthStyle.Tight,
      )) {
        const [left, top, boxRight, bottom] = box.rect;
        const index = lineOf(top!, bottom!);
        const line = lines[index]!;
        // (The space a line breaks at hangs past its end: CSS draws no line under it.)
        const right = Math.min(boxRight!, line.left + line.width);
        if (right - left! <= 0) continue;
        const baseline = drawY + Math.round(line.baseline);
        for (const each of resolveCssDecorationLines({
          fontSize,
          fontAscent: font?.ascent ?? line.ascent,
          baseline,
          dpr,
          decoration,
        }))
          drawInkSkippingLine(
            ck,
            canvas,
            paint,
            style,
            drawX + left!,
            drawX + right,
            each,
            {
              paragraph,
              text: paragraphText,
              line: index,
              x: drawX,
              baseline,
              start: toParagraph(start),
              end: toParagraph(end - 1) + 1,
            },
          );
      }
    };
    const color = text.presentationColor ?? text.color;
    let end = 0;
    for (const run of runs) end = Math.max(end, run.end);
    if (ancestor)
      draw(
        0,
        end,
        ancestor.decoration,
        ancestor.fontSize ?? text.fontSize,
        400,
        ancestor.color ?? color,
      );
    for (const run of runs)
      draw(
        run.start,
        run.end,
        run.decoration ?? 0,
        run.fontSize ?? text.fontSize,
        run.fontWeight ?? text.fontWeight ?? 400,
        text.decorationColor ?? run.color ?? color,
      );
  } finally {
    paint.setStyle(ck.PaintStyle.Fill);
    paint.setPathEffect(null);
    paint.setStrokeWidth(1);
    releasePooledPaint(paint);
  }
}

/** What a decoration line is drawn under: its paragraph, that text, and the line's place. */
interface DecoratedLine {
  readonly paragraph: Paragraph;
  readonly text: string;
  readonly line: number;
  readonly x: number;
  readonly baseline: number;
  /** The decorated part of the text (a run) — its glyphs alone make gaps in its line. */
  readonly start?: number;
  readonly end?: number;
}

/** A decoration line, with the gaps CSS leaves around the glyphs an underline · overline crosses. */
function drawInkSkippingLine(
  ck: CanvasKit,
  canvas: Canvas,
  paint: Paint,
  style: DecorationStyle,
  x0: number,
  x1: number,
  { top, thickness, skipsInk }: CssDecorationLine,
  under: DecoratedLine,
): void {
  const draw = () =>
    drawDecorationLine(ck, canvas, paint, style, x0, x1, top, thickness);
  if (!skipsInk) return draw();
  const { above, below } = decorationReach(style, thickness);
  const stripe = { top: top - above, bottom: top + below };
  const crossings = decorationInkCrossings(
    ck,
    under.paragraph,
    under.text,
    {
      top: stripe.top - under.baseline,
      bottom: stripe.bottom - under.baseline,
    },
    under.start,
    under.end,
  )[under.line];
  drawWithInkGaps(
    ck,
    canvas,
    crossings ?? [],
    under.x,
    stripe,
    thickness,
    draw,
  );
}

const waveAmplitude = (thickness: number) => Math.max(1, thickness * 1.5);
/** How far a style's drawing reaches above · below its line's top. */
function decorationReach(
  style: DecorationStyle,
  thickness: number,
): { above: number; below: number } {
  if (style === "double") return { above: 0, below: 3 * thickness };
  if (style === "wavy") {
    // (A quadratic's peak is half its control point's height.)
    const reach = waveAmplitude(thickness) / 2;
    return { above: reach, below: thickness + reach };
  }
  return { above: 0, below: thickness };
}

/**
 * One decoration line, `top` · `thickness` as CSS lays it. Solid is a rect; double a second line
 * one thickness under (over, for an overline — CSS keeps the pair inside the line's side); dotted ·
 * dashed · wavy stroke the centre line (Chrome: dots one thickness apart, dashes three thicknesses).
 */
function drawDecorationLine(
  ck: CanvasKit,
  canvas: Canvas,
  paint: Paint,
  style: DecorationStyle,
  x0: number,
  x1: number,
  top: number,
  thickness: number,
): void {
  if (style === "solid" || style === "double") {
    paint.setStyle(ck.PaintStyle.Fill);
    canvas.drawRect(ck.LTRBRect(x0, top, x1, top + thickness), paint);
    if (style === "double") {
      const second = top + thickness * 2;
      canvas.drawRect(ck.LTRBRect(x0, second, x1, second + thickness), paint);
    }
    return;
  }
  const y = top + thickness / 2;
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setStrokeWidth(thickness);
  if (style === "wavy") {
    const wave = Math.max(2, thickness * 3);
    const amp = waveAmplitude(thickness);
    const path = buildPath(ck, (sink) => {
      sink.moveTo(x0, y);
      for (let x = x0, up = true; x < x1; x += wave, up = !up) {
        sink.quadTo(
          x + wave / 2,
          up ? y - amp : y + amp,
          Math.min(x1, x + wave),
          y,
        );
      }
    });
    canvas.drawPath(path, paint);
    path.delete();
    return;
  }
  const dash = style === "dotted" ? thickness : thickness * 3;
  const effect = ck.PathEffect.MakeDash([dash, dash], 0);
  paint.setPathEffect(effect);
  canvas.drawLine(x0, y, x1, y, paint);
  paint.setPathEffect(null);
  effect?.delete();
}

/**
 * S2 체크리스트 §4.1 TokenField Phase 3 — each chip run at its placeholder (`addChipPlaceholder`), as the
 * Preview draws `.react-aria-Token` (`display: inline`): the box across the placeholder (text + the
 * inline padding + border each side) from the font's content area (ascent · descent — CSS paints an
 * inline box's background there, the line height aside) out by the border, then the token's text inside
 * the start inset on the line's baseline.
 */
function drawRunChips(
  ck: CanvasKit,
  canvas: Canvas,
  paragraph: Paragraph,
  text: NonNullable<SkiaNodeData["text"]>,
  runs: readonly SkiaTextRun[],
  chipText: (run: SkiaTextRun) => Paragraph,
  drawX: number,
  drawY: number,
): void {
  const lines = paragraph.getLineMetrics();
  if (lines.length === 0) return;
  const boxes = paragraph.getRectsForPlaceholders();
  const families = cssFontFamilyList(text.fontFamilies);
  const lineAt = (y: number) => {
    let best = 0;
    lines.forEach((line, index) => {
      if (y >= line.baseline - line.ascent - 0.5) best = index;
    });
    return best;
  };
  const paint = acquirePooledPaint(ck);
  try {
    paint.setAntiAlias(true);
    let index = 0;
    for (const run of runs) {
      const chip = run.chip;
      if (!chip || run.end <= run.start) continue;
      const box = boxes[index++];
      if (!box) break;
      const [left, top] = box.rect;
      const right = box.rect[2]!;
      const line = lines[lineAt(top!)]!;
      const baseline = drawY + Math.round(line.baseline);
      const font = measureFontBox(
        families,
        run.fontSize ?? text.fontSize,
        run.fontWeight ?? text.fontWeight ?? 400,
        text.locale,
      );
      const border = chip.borderWidth;
      const boxTop = baseline - (font?.ascent ?? line.ascent) - border;
      const boxBottom = baseline + (font?.descent ?? line.descent) + border;
      if (chip.fill) {
        paint.setStyle(ck.PaintStyle.Fill);
        paint.setColor(chip.fill);
        canvas.drawRRect(
          ck.RRectXY(
            ck.LTRBRect(drawX + left!, boxTop, drawX + right, boxBottom),
            chip.radius,
            chip.radius,
          ),
          paint,
        );
      }
      if (chip.stroke && border > 0) {
        const half = border / 2;
        paint.setStyle(ck.PaintStyle.Stroke);
        paint.setStrokeWidth(border);
        paint.setColor(chip.stroke);
        canvas.drawRRect(
          ck.RRectXY(
            ck.LTRBRect(
              drawX + left! + half,
              boxTop + half,
              drawX + right - half,
              boxBottom - half,
            ),
            Math.max(0, chip.radius - half),
            Math.max(0, chip.radius - half),
          ),
          paint,
        );
      }
      const glyphs = chipText(run);
      const own = glyphs.getLineMetrics()[0];
      canvas.drawParagraph(
        glyphs,
        drawX + left! + chip.inset,
        baseline - Math.round(own?.baseline ?? 0),
      );
      glyphs.delete();
    }
  } finally {
    paint.setStyle(ck.PaintStyle.Fill);
    paint.setStrokeWidth(1);
    releasePooledPaint(paint);
  }
}
