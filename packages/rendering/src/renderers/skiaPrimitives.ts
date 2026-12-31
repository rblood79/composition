/**
 * ADR-142 — `skiaPrimitive` draw module 레지스트리.
 *
 * 비-DOM-trivial primitive(box+text 로 표현 안 되는 도형 — 원/선/아이콘 등)의
 * Skia shape descriptor 생성기. `PrimitiveBinding.skiaPrimitive` 키로 dispatch 된다.
 *
 * **정본 모델 (사용자 정정 2026-05-31)**: 컴포넌트별 시각 차이는 buildCatalogShapes 안의
 * `if (props.isDot) / if (divider) / if (iconName)` **컴포넌트 식별 분기**가 아니라,
 * binding 의 `skiaPrimitive` **데이터**로 표현한다. buildCatalogShapes 는 모든 frame 이
 * 공유하는 보편 box+text 시각(fill/border/radius/padding/text)만 generic 처리한다.
 *
 * - primitive 종류는 유한(원/선/아이콘/arc/track/...) → 키 추가는 컴포넌트 N++ 가 아니다.
 * - 컴포넌트는 이 키 중 하나를 binding 에서 가리킬 뿐, 함수 안에 컴포넌트 식별 분기 없음.
 *
 * 설계: docs/adr/design/142-starter-spec-component-system-cutover-breakdown.md §3 (`skiaPrimitive`)
 */

import { chartFrame } from "../chart/frame";
import { chartEmptyScene } from "../chart/sceneStates";
import type { ChartLargeIndex } from "../chart/largeRows";
import {
  CATALOG_COLOR_CHECKER,
  CATALOG_COLOR_CONTROL_OUTLINE,
  CATALOG_COLOR_SWATCH_BORDER,
  CATALOG_COLOR_SWATCH_CHECKER,
  CATALOG_COLOR_SWATCH_SELECTION,
  CATALOG_COLOR_SWATCH_SLASH,
  catalogColorCheckerPath,
  LISTBOX_JOINED_SELECTION_LINE,
  parseBorderWidth,
  parsePxValue,
  parseShadow,
  S2_STATIC_OVERLAY_ALPHA,
  snapBorderWidth,
} from "../primitives";
import {
  fontFamily,
  getTextLineHeight,
  getDescriptionLineHeight,
} from "../primitives/typography";
import {
  COLLECTION_TEXT_DEFAULT_FONT_SIZE,
  resolveCollectionRowMetric,
  resolveListBoxItemInset,
} from "./utils/collectionItemMetrics";
import {
  buildDateInputDisplayText,
  buildDatePickerShapes,
  buildDatePlaceholder,
  DATE_PICKER_SIZES,
} from "./datePickerShapes";
import { namePart } from "./shapePart";
import type {
  BorderStyleValue,
  ColorValue,
  PathShape,
  Shape,
  SizeSpec,
  TokenRef,
} from "../types";
import {
  CHART_DEFAULT_PROPS,
  CHART_OTHERS_COLOR_INDEX,
  chartToneOfColor,
  CHART_OTHERS_FALLBACK_TOKEN,
  CHART_REFERENCE_FALLBACK_TOKEN,
  chartPaintToken,
  chartHint,
  withChartPropMetrics,
  withRangeControlMarks,
  CHART_UNCONNECTED_TEXT,
  chartUnconnected,
  computeChartSkeletonScene,
  computeChartScene,
  computeLargeChartScene,
  chartFacetProps,
  pickChartFamilyProps,
  r2,
  resolveChartMetrics,
  barRectPath,
  chartGlow,
  chartGlowPad,
  resolveChartPalette,
  toSkiaTextGeometry,
} from "../chart";
import type {
  ChartColorBy,
  ChartCurve,
  ChartGridLine,
  ChartLegendPosition,
  ChartOrientation,
  ChartRow,
  ChartRuleChannel,
  ChartStackType,
  ChartProps,
  ChartType,
  ChartPaintRole,
  PolarGridType,
  Mark,
  PathFillGradient,
  TextMark,
} from "../chart";
import {
  resolveSpecFontSize,
  resolveSpecIconSize,
} from "./utils/resolveSpecFontSize";
import { calendarCellHeight } from "./utils/calendarCell";
import { resolveBorderWidthPx, resolveToken } from "./utils/tokenResolver";
import { resolveTextSourceText } from "./utils/textSource";
import type { ComponentVisualRule } from "./utils/resolveComponentVisual";
import type { CatalogResolvedPaint } from "./catalogPaint";
import { resolveLeadingSlot, resolveTreeIndent } from "./buildCatalogShapes";
import { measureSpecTextWidth } from "./utils/measureText";

/**
 * A calendar's day as the Calendar rule draws it (`rule/calendarDom.ts`): every day's number at one
 * weight — today's too (S2 Calendar gives today a dot, no weight), the page's as the rule states none
 * (`inheritsFont: "weight"` — the style's) — and today's dot from
 * `.react-aria-CalendarCell[data-today]::after`: 6px across, 2px above the cell's bottom. The
 * Canvas drew today's number bold and its dot a pixel low — 2026-12-24.
 */
const CALENDAR_TODAY_DOT = { radius: 3, bottom: 2 } as const;
/** The weight of words whose rule states none (`inheritsFont`): the parent's, given in the style. */
const inheritedWeight = (style: Record<string, unknown> | undefined): number =>
  Number(style?.fontWeight) || 400;

/**
 * skiaPrimitive draw module 1개의 시그니처 — props/size/visual/resolved paint에서 Shape[] 생성.
 * **null 반환** = "이 props 에는 내 primitive 가 적용되지 않음" → caller 가 보편 box+text
 * (buildCatalogShapes)로 fallback. 예: `dot` 은 `props.isDot` 일 때만 circle, 아니면 null
 * (text Badge 는 일반 frame box+text). 이는 컴포넌트 식별이 아니라 primitive 자체의 적용
 * 조건이다 — "dot primitive 는 isDot 일 때 그린다"(Badge 라는 컴포넌트를 식별하지 않음).
 *
 * **ADR-912 후속 Phase 2**: caller가 shared resolver로 root paint를 해소해 `paint`로 주입한다.
 * primitive는 root fill/text/border 상태를 다시 선택하지 않고 shape 필드로만 투영한다.
 * `visual`에는 fillBar/slot/typography처럼 root 3채널로 환원되지 않는 메타만 남는다.
 */
export type SkiaPrimitiveDrawFn = (ctx: {
  props: Record<string, unknown>;
  size: SizeSpec;
  visual: ComponentVisualRule | undefined;
  paint: CatalogResolvedPaint;
  style: Record<string, unknown> | undefined;
  /** The Canvas theme (a primitive that resolves a theme-dependent token itself — a shadow). */
  theme?: "light" | "dark";
}) => Shape[] | null;

/**
 * `icon_font` — Lucide 아이콘 단일 glyph. **iconSize 가 크기 채널**, 사용자 fontSize 만 override.
 * 색은 style.color → variant.text. (Icon primitive)
 *
 * **fontSize 를 base 로 읽으면 안 된다 (2026-07-14 회귀)**: ADR-912 `toSkiaStyle` 이후 `style`
 * 은 override 전용이 아니라 **rule base ⊕ override 병합 map** 이다. base 에 rule 의 `fontSize`
 * (typography)와 `iconSize`(아이콘 스케일)가 **둘 다** 들어오므로, `style.fontSize != null` 로
 * override 를 판정하면 **항상 참** 이 되어 iconSize 가 죽는다. 옛 SelectIcon 은 두 축의 값이 달라
 * (L: iconSize 22 vs text-lg 18, XL: 28 vs 20) glyph 가 박스보다 작게 그려졌다 — 박스는
 * iconSize 로 배치되는데 glyph 만 typography 를 따라간 비대칭.
 *
 * Icon(일반) 이 멀쩡해 보였던 건 **우연**이다 — catalog Icon 은 fontSize 와 iconSize 가 값이
 * 같게(16/16, 24/24, 48/48) 작성돼 있어 어느 쪽이 이기든 결과가 같았다.
 *
 * 따라서 크기 채널은 `iconSize`(merged → rule 순)로 읽고, `fontSize` 는 **사용자가 props.style
 * 에 직접 넣었을 때만** override 로 받는다(merged base 의 fontSize 는 무시).
 */
const iconFont: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  // 크기 채널 = iconSize (merged map 우선 — size 별 rule 값이 이미 해소돼 들어온다).
  const iconSize = resolveSpecFontSize(
    (style?.iconSize as string | number | undefined) ?? size.iconSize ?? 24,
    24,
  );
  // fontSize override 는 **사용자 입력(props.style)** 일 때만 — merged base 의 rule fontSize 아님.
  const userFontSize = (props.style as Record<string, unknown> | undefined)
    ?.fontSize as string | number | undefined;
  const effectiveSize =
    userFontSize != null
      ? resolveSpecFontSize(userFontSize, iconSize)
      : iconSize;
  return [
    {
      type: "icon_font",
      iconName: (props.iconName as string) ?? "circle",
      iconVariant: props.size as string | undefined,
      x: effectiveSize / 2,
      y: effectiveSize / 2,
      fontSize: effectiveSize,
      fill: paint.color,
      strokeWidth: (props.strokeWidth as number | undefined) ?? 2,
    },
  ];
};

/**
 * `dot` — 채워진 원(텍스트 없는 점): 배치된 상자를 채운다 (크기는 rule 의 `[data-dot]` 블록이 상자에 준다). fill 은
 * variant.fill base, 테두리 (outline) 는 variant 의 테두리 색.
 * `props.isDot` 일 때만 적용 — 아니면 null(text 는 보편 box+text 로 fallback).
 */
const dot: SkiaPrimitiveDrawFn = ({ props, size, paint }) => {
  if (!props.isDot) return null;
  const box = props as {
    _containerWidth?: unknown;
    _containerHeight?: unknown;
  };
  const width = Number(box._containerWidth) || Number(size.height) || 0;
  const height = Number(box._containerHeight) || Number(size.height) || 0;
  const radius = Math.min(width, height) / 2;
  // (A box the author stretched is a pill — the sheet's full corner.)
  const face: Shape =
    width === height
      ? {
          id: "bg",
          presentationRole: "background-fill",
          type: "circle",
          x: radius,
          y: radius,
          radius,
          fill: paint.backgroundColor,
        }
      : {
          id: "bg",
          presentationRole: "background-fill",
          type: "roundRect",
          x: 0,
          y: 0,
          width,
          height,
          radius,
          fill: paint.backgroundColor,
        };
  const borderWidth = parseBorderWidth(
    (props.style as Record<string, unknown> | undefined)?.borderWidth,
    resolveBorderWidthPx(size.borderWidth) ?? 0,
  );
  if (
    !(borderWidth > 0) ||
    !paint.borderColor ||
    paint.borderColor === "{color.transparent}"
  )
    return [face];
  return [
    face,
    {
      type: "border",
      target: "bg",
      borderWidth,
      color: paint.borderColor,
      radius,
      ...authoredBorderStyle(
        props.style as Record<string, unknown> | undefined,
      ),
    },
  ];
};

/** The authored `border-style` of a primitive's own border shape (unset → the converter's solid). */
const authoredBorderStyle = (
  style: Record<string, unknown> | undefined,
): { style?: BorderStyleValue } =>
  style?.borderStyle ? { style: style.borderStyle as BorderStyleValue } : {};

/**
 * `table_row_divider` — Table 행 하단 구분선(append). bg box 위에 행 높이 아래쪽에 1px line.
 *
 * **ADR-912 Pattern B (TableRow catalog cutover, 2026-06-13)**: TableRow.spec.render.shapes 의
 *   하단 line(`y1: rowHeight, x2: _rowWidth`)을 이전. `divider`(Separator — 선 자체가 상자)와 별개 —
 *   본 module 은 행 배경(buildCatalogShapes bg box) **아래쪽 경계**에 그리는 구분선이라 append +
 *   `y: rowHeight` 절대 배치. 폭은 projection 이 주입한 `_rowWidth`(전체 컬럼 합) — 미주입 시
 *   layout width fallback. 선색 = style.borderColor → variant.border → `{color.border}`.
 *   컴포넌트 식별 분기 아님 — `_rowWidth` 데이터 유무로만 분기(ADR-142 §3, 미주입 type 은
 *   layout width 사용 → 무영향).
 */
const tableRowDivider: SkiaPrimitiveDrawFn = ({
  props,
  size,
  paint,
  style,
}) => {
  const lineColor = paint.borderColor ?? ("{color.border}" as TokenRef);
  const rowHeight =
    typeof style?.height === "number" && style.height > 0
      ? style.height
      : typeof size.height === "number" && size.height > 0
        ? size.height
        : 44;
  const rowWidth =
    typeof props._rowWidth === "number" && props._rowWidth > 0
      ? props._rowWidth
      : ("auto" as unknown as number);
  return [
    {
      type: "line",
      x1: 0,
      y1: rowHeight,
      x2: rowWidth,
      y2: rowHeight,
      stroke: lineColor,
      strokeWidth: 1,
    },
  ];
};

/**
 * `tablist_divider` — TabList 하단(horizontal) 또는 우측(vertical) 구분선(append).
 *
 * **ADR-912 projection 3 cutover (2026-06-15, table_row_divider 동형)**: TabList.spec.render.shapes
 *   의 구분선 line(`y: h, x2: _containerWidth`)을 이전. base box(buildCatalogShapes, transparent
 *   shell) 아래쪽/우측 경계에 1px line → append. 폭/높이는 projection·CONTAINER_DIMENSION_TAGS 가
 *   주입한 `_containerWidth`/`_containerHeight`(전체 탭 폭/높이) — 미주입 시 layout width fallback.
 *   선색 = style.borderColor → visual.border → `{color.border}`. orientation 데이터 분기만(ADR-142 §3).
 */
const tablistDivider: SkiaPrimitiveDrawFn = ({ props, size, paint }) => {
  const lineColor = paint.borderColor ?? ("{color.border}" as TokenRef);
  const isVertical = (props.orientation as string | undefined) === "vertical";
  const h =
    typeof size.height === "number" && size.height > 0 ? size.height : 29;
  const w =
    typeof props._containerWidth === "number" && props._containerWidth > 0
      ? props._containerWidth
      : ("auto" as unknown as number);
  const fullH =
    typeof props._containerHeight === "number" && props._containerHeight > 0
      ? props._containerHeight
      : h;
  // horizontal: 하단(y=h) 가로선 0→w. vertical: 우측(x=0) 세로선 0→fullH.
  return [
    {
      type: "line",
      x1: 0,
      y1: isVertical ? 0 : h,
      x2: isVertical ? 0 : w,
      y2: isVertical ? fullH : h,
      stroke: lineColor,
      strokeWidth: 1,
    },
  ];
};

/**
 * `breadcrumb_crumb` — Breadcrumb 단일 조각: label + (비-마지막) 구분자 Icon (replace).
 *
 * **ADR-912 projection 3 cutover (2026-06-15)**: label text 위치가 label 폭만큼 우측 누적이라
 *   buildCatalogShapes 의 single-text(좌측 고정) 가정과 충돌 → replace 로 자체 생성. `_isLast` 데이터 분기만
 *   (ADR-142 §3).
 *
 * **2026-09-29 구분자 = Icon (사용자 결정)**: 조합 자식 [label Text, 구분자 Icon] 을 가진 조각 (정적 항목 ·
 *   Components origin) 은 자식이 그린다 → `_hasChildren` 이면 빈 배열 (투명 컨테이너). 자식이 없는 조각 (데이터
 *   행 projection · legacy plain) 만 여기서 label + catalog 기본 구분자 Icon (`trailingIcon` — 이름 · 색,
 *   `sizes.iconSize` · `sizes.gap`) 을 그린다. DOM `Breadcrumbs.tsx` 행도 같은 catalog 기본 Icon.
 */
const breadcrumbCrumb: SkiaPrimitiveDrawFn = ({
  props,
  size,
  visual,
  paint,
  style,
}) => {
  if (props._hasChildren === true) return [];
  const ff = (style?.fontFamily as string) || fontFamily.sans;
  // ADR-923 r15m1 — 텍스트 원천은 타입별 계약 (Breadcrumb 은 기본 군 `children`).
  const text = resolveTextSourceText("Breadcrumb", props).trim();
  const isLast = props._isLast === true;
  const fontSize = resolveSpecFontSize(
    (style?.fontSize as string | number | undefined) ?? size.fontSize,
    16,
  );
  const iconSize = resolveSpecFontSize(
    size.iconSize as string | number | undefined,
    16,
  );
  const gap = typeof size.gap === "number" ? size.gap : 0;
  const height =
    typeof size.height === "number" && size.height > 0 ? size.height : 24;

  const shapes: Shape[] = [];
  let x = 0;

  const labelFw = isLast ? (visual?.currentTextWeight ?? 600) : 400;
  const labelFill: TokenRef | string = isLast
    ? ("{color.accent}" as TokenRef)
    : (paint.color ?? ("{color.neutral-subdued}" as TokenRef));

  if (text) {
    const estW = measureSpecTextWidth(text, fontSize, ff, labelFw);
    shapes.push({
      type: "text" as const,
      x,
      y: height / 2,
      text,
      fontSize,
      fontFamily: ff,
      fontWeight: labelFw,
      fill: labelFill,
      align: "left" as const,
      baseline: "middle" as const,
      maxWidth: estW + fontSize,
    });
    x += estW;
  }

  // 데이터 행: `_separatorIcon` = origin 구분자 설정 (null = 끔 · 문자열 = 이름, 부재 = catalog 기본).
  const separatorIcon = props._separatorIcon;
  if (!isLast && separatorIcon !== null) {
    x += gap;
    shapes.push({
      type: "icon_font",
      iconName:
        typeof separatorIcon === "string" && separatorIcon
          ? separatorIcon
          : (visual?.trailingIcon?.name ?? "chevron-right"),
      x: x + iconSize / 2,
      y: height / 2,
      fontSize: iconSize,
      fill:
        (visual?.trailingIcon?.color as TokenRef | undefined) ??
        ("{color.neutral-subdued}" as TokenRef),
      baseline: "middle",
    });
  }

  return shapes;
};

/** GridListItem/ListBoxItem template placeholder(`{label}` 등) → sample 미리보기 판정. */
function isCardTemplatePlaceholder(value: unknown): boolean {
  return typeof value === "string" && /^\{[^}]+\}$/.test(value);
}

/** props.children/textValue/value 에서 카드 label 텍스트 추출 (Item spec readText 동형). */
function readCardText(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) {
    return isCardTemplatePlaceholder(value) ? null : value;
  }
  if (typeof value === "number") return String(value);
  return null;
}

/**
 * `gridlist_card` — GridList 카드 항목 (box bg+border + label + description, replace 모드).
 *
 * **ADR-912 collection sub-part cutover (2026-06-14, Avatar replace 선례 동형)**: GridListItem 은
 *   catalog 미등록 상태에서 `GridListItem.spec.render.shapes`(카드 roundRect {color.layer-1} +
 *   border {color.border} + label fw600 + description {color.neutral-subdued})가 Skia 시각 유일
 *   source 였다. catalog 등록으로 rule(`COMPONENT_RULES_TABLE.GridListItem`: fill.default.base +
 *   colors.border + textWeight + sizes.{fontSize/paddingX/paddingY/gap/borderRadius}) + 본 escape 로
 *   이전 → spec 의존 끊기(step 4 삭제 안전).
 *
 *   **replace 모드인 이유**: 카드는 label(상단 top-left) + description(2번째 줄) **2-line top-aligned**
 *   레이아웃이라, buildCatalogShapes 의 box-center/single-text 가정과 충돌(height>0 box 로 오판 →
 *   label center/middle drift). Avatar/SliderTrack 처럼 box+text 전체를 escape 가 자체 생성.
 *   spec.render.shapes(GridListItem.spec.ts:124-217) 좌표 공식과 1:1 대칭.
 *
 *   label/description = projection 이 주입한 props.children/description(보편 데이터, ADR-142 §3 —
 *   컴포넌트 식별 분기 0). template placeholder(`{label}`) → "Label"/"Description" sample.
 */
const gridListCard: SkiaPrimitiveDrawFn = ({
  props,
  size,
  visual,
  paint,
  style,
}) => {
  // ADR-148 후속 (2026-07-17) — reusable origin 은 slot 자식이 실 scene 노드로 서므로
  //   (canvasSceneNode unfold), 자식 실재(`_hasChildren` — buildSpecNodeData 주입) 시
  //   내용(text)은 자식이 담당하고 본 escape 는 card shell(bg+border)만 그린다.
  //   projection 행은 자식이 없어 미주입 → 기존 flat-props 렌더(BC).
  const contentHidden = props._hasChildren === true;
  // 2026-07-22 parity sweep: 카드 label/description 은 item fontSize 를 안 쓴다 — react-aria-Text
  //   기본 16(COLLECTION_TEXT_DEFAULT_FONT_SIZE)으로 산출(아래). item fontSize 는 소비처 0.
  // ADR-148 Phase 4 — slot 구성 소비 (listbox_item 동형: projection 이 GridListItem origin
  //   slot 자식에서 파생해 주입한 props._slots — 존재 gating + style overlay + 스택 순서).
  //   _slots 부재 = legacy 문서/비-projection 경로 → 기존 flat-props 동작(BC).
  const slotComposition = readInjectedSlotComposition(props._slots);
  const slotEnabled = (role: string): boolean =>
    !slotComposition || slotComposition.slots[role] != null;
  const labelSlotStyle = slotComposition?.slots["label"]?.style;
  const descriptionSlotStyle = slotComposition?.slots["description"]?.style;
  // 카드 padding: longhand 우선 → shorthand → rule sizes (style-ssot.md).
  const cardPaddingX = parsePxValue(
    style?.paddingLeft ?? style?.padding,
    typeof size.paddingX === "number" ? size.paddingX : 16,
  );
  const cardPaddingY = parsePxValue(
    style?.paddingTop ?? style?.padding,
    typeof size.paddingY === "number" ? size.paddingY : 12,
  );
  const cardBorderRadius = parsePxValue(
    style?.borderRadius,
    typeof size.borderRadius === "number" ? size.borderRadius : 8,
  );
  // slot 자식 style overlay (fontSize) — 부재 시 react-aria-Text 기본 16 (label·description 둘 다,
  //   GridList slot 은 override 없음). 과거 label=fontSize(item)·desc=fontSize-2 는 실 렌더(둘 다 16,
  //   라이브 확인)와 어긋나 카드가 origin/CSS 대비 짧고 desc 가 label size 에 결합됐다. 명시 slot 우선.
  const labelFontSize =
    labelSlotStyle?.fontSize != null
      ? resolveSpecFontSize(
          labelSlotStyle.fontSize as string | number,
          COLLECTION_TEXT_DEFAULT_FONT_SIZE,
        )
      : COLLECTION_TEXT_DEFAULT_FONT_SIZE;
  // label↔description 수직 간격 = GridListItem rule `sizes.*.gap` (D3 SSOT — 생성 CSS 의 항목 gap 과
  //   같은 값). ADR-295 Phase 3d: 종전엔 `collectionItemMetrics` 의 손 사본 (`descGap: 2`) 을 읽었다 —
  //   rule 을 거치지 않아 rule 값이 바뀌어도 Canvas 만 2 로 남는 숨은 사본. 작성 style.gap 은 종전처럼
  //   읽지 않는다 (동작 불변 — padding 처럼 rule 값을 받되 fallback 은 옛 값).
  const descGap = typeof size.gap === "number" ? size.gap : 2;
  const descFontSize =
    descriptionSlotStyle?.fontSize != null
      ? resolveSpecFontSize(
          descriptionSlotStyle.fontSize as string | number,
          COLLECTION_TEXT_DEFAULT_FONT_SIZE,
        )
      : COLLECTION_TEXT_DEFAULT_FONT_SIZE;
  const ff = (style?.fontFamily as string) || fontFamily.sans;
  const textColor = paint.color ?? ("{color.neutral}" as TokenRef);
  const bgColor = paint.backgroundColor ?? ("{color.layer-1}" as TokenRef);
  // ADR-913 slice 4 (2026-06-19): selected 카드 테두리 — DOM(builder GridList.css
  //   `[data-selected]{border-color:var(--accent);border-width:2px}`)과 대칭. listbox_item
  //   형제가 isSelected → accent-subtle row-bg 를 honor 하는 것과 동형(buildCatalogShapes
  //   selected→selectedBorder 정본 패턴). style.borderColor 사용자 편집 우선.
  const isSelected = props.isSelected === true;
  const borderColor = paint.borderColor ?? ("{color.border}" as TokenRef);

  // template placeholder(`{label}`) → sample 미리보기 (빈 화면 방지, Item spec 패턴).
  const labelRaw = props.children ?? props.textValue ?? props.value;
  const isTemplatePreview = isCardTemplatePlaceholder(labelRaw);
  const label = isTemplatePreview
    ? "Label"
    : (readCardText(props.children) ??
      readCardText(props.textValue) ??
      readCardText(props.value) ??
      "");
  const descriptionRaw = isTemplatePreview
    ? props.description != null && props.description !== ""
      ? "Description"
      : null
    : readCardText(props.description);
  // 구성 gating — slot 자식이 구성에 없으면 데이터가 있어도 미렌더 (ADR-148 Decision 3).
  const description = slotEnabled("description") ? descriptionRaw : null;
  const showLabel = slotEnabled("label");

  // label/description 수직 스택 순서 — slot 자식 등장 순서 소비 (기본: label → description).
  const stackEntries: Array<"label" | "description"> = [];
  const pushStackEntry = (entry: "label" | "description") => {
    if (stackEntries.includes(entry)) return;
    if (entry === "label" && !showLabel) return;
    if (entry === "description" && !description) return;
    stackEntries.push(entry);
  };
  if (slotComposition) {
    for (const role of slotComposition.order) {
      if (role === "label" || role === "description") pushStackEntry(role);
    }
  }
  pushStackEntry("label");
  pushStackEntry("description");

  // 카드 콘텐츠 = label line box + gap + description line box. 2026-07-22 parity sweep: label/
  //   description 은 **Text** leaf 라 line box = 1.5×fs(getTextLineHeight) — GridList slot 은
  //   `[slot=*]` line-height override 가 없어 기본 Text 1.5 로 렌더(라이브 확인, origin 76). 과거
  //   getLabelLineHeight(typography 토큰) + base 14/desc 12 는 실 렌더(둘 다 16→24) 대비 카드가
  //   짧았다(-10). label/description 각자 size 로 1.5×fs 산출.
  const entryLineHeight = (entry: "label" | "description"): number =>
    entry === "label"
      ? getTextLineHeight(labelFontSize)
      : getTextLineHeight(descFontSize);
  // GridListItem 은 굵기를 선언하지 않는다 (사용자 결정 2026-09-29) — 선언이 없으면 기본 400.
  const labelFontWeight =
    (style?.fontWeight as string | number | undefined) ??
    visual?.textWeight ??
    400;
  const labelWeight =
    (labelSlotStyle?.fontWeight as string | number | undefined) ??
    labelFontWeight;
  const descriptionWeight =
    (descriptionSlotStyle?.fontWeight as string | number | undefined) ?? 400;
  // 실제 카드 폭(px) — buildSpecNodeData width injection 이 layout 폭을 style.width 로 주입
  //   (projection 행 원본은 "100%"/calc 이라 number 판정 후 fallback 200). 좌우 padding 차감이
  //   텍스트 wrap 폭.
  const cardWidth =
    typeof style?.width === "number" && style.width > 0 ? style.width : 200;
  // ADR-160: 카드 geometry(블록 wrap 측정 + top-anchored 스택 + cardHeight)를 layout(M1)·escape
  //   공유 SSOT `resolveCollectionRowMetric` 로 위임(design §2.1). GridList 계약: singleEntryCentered
  //   미설정(항상 top) + textX=cardPaddingX(icon/check 예약 없음) + description lineHeight 1.5×.
  //   `cardWidth`(=style.width)는 buildSpecNodeData width injection 이 확정한 실제 카드 폭.
  const explicitHeight = parsePxValue(style?.height, undefined);
  const cardMetric = resolveCollectionRowMetric({
    containerWidth: cardWidth,
    paddingTop: cardPaddingY,
    paddingRight: cardPaddingX,
    paddingBottom: cardPaddingY,
    paddingLeft: cardPaddingX,
    gap: descGap,
    explicitHeight:
      typeof explicitHeight === "number" ? explicitHeight : undefined,
    textX: cardPaddingX,
    rightReserve: 0,
    fontFamily: ff,
    entries: [
      ...stackEntries.map((entry) => ({
        role: entry,
        text: entry === "label" ? label : (description ?? ""),
        fontSize: entry === "label" ? labelFontSize : descFontSize,
        fontWeight: entry === "label" ? labelWeight : descriptionWeight,
        lineHeight: entryLineHeight(entry),
      })),
    ],
    fallbackLineHeight: 0,
  });
  const textMaxWidth = cardMetric.maxWidth;
  const entryBlockHeight = (entry: "label" | "description"): number =>
    cardMetric.slotBlocks[entry]?.height ?? entryLineHeight(entry);
  const cardHeight = cardMetric.rowHeight;

  const shapes: Shape[] = [];

  // 카드 박스 (bg + border) — GridListItem.spec renderOneCard 정본.
  //   shell 모드(자식이 내용 담당)에서는 높이를 layout 결과("auto" = node height)에 위임 —
  //   metric cardHeight 는 flat props 기준이라 자식 합산 높이와 어긋난다.
  shapes.push({
    id: "card-bg",
    presentationRole: "background-fill",
    type: "roundRect",
    x: 0,
    y: 0,
    width: "auto",
    height: contentHidden ? ("auto" as unknown as number) : cardHeight,
    radius: cardBorderRadius,
    fill: bgColor,
  });
  shapes.push({
    type: "border",
    target: "card-bg",
    // selected → 2px (DOM `[data-selected]{border-width:2px}` 정합). style.borderWidth 우선.
    borderWidth: parsePxValue(
      style?.borderWidth,
      isSelected ? 2 : resolveBorderWidthPx(size.borderWidth),
    ),
    color: borderColor,
    radius: cardBorderRadius,
    ...authoredBorderStyle(style),
  });

  // label/description 수직 스택 (top-left) — slot 자식 순서/스타일 소비 (ADR-148 Phase 4).
  //   entry y = 이전 entry **wrap 블록** 아래 + descGap. 과거 단일 줄 lineHeight 로만 증가시켜
  //   label 이 wrap(멀티라인)되면 description 이 label 아래 줄 위에 겹쳤다(2026-07-22, listbox_item
  //   동형). text 는 top-anchored(baseline 미지정) 라 y=블록 top 직접, maxWidth 명시로 measure↔paint
  //   wrap 폭 정합, lineHeight 명시로 converter strut 정합.
  const labelFill = (labelSlotStyle?.color as string | undefined) ?? textColor;
  const descriptionFill =
    (descriptionSlotStyle?.color as string | undefined) ??
    ("{color.neutral-subdued}" as TokenRef);
  let stackY = cardPaddingY;
  // shell 모드: 내용 스택은 실 자식 노드가 렌더 (이중 렌더 차단).
  for (const entry of contentHidden ? [] : stackEntries) {
    if (entry === "label") {
      shapes.push({
        type: "text",
        x: cardPaddingX,
        y: stackY,
        text: label,
        fontSize: labelFontSize,
        fontFamily: ff,
        fontWeight: labelWeight,
        fill: labelFill,
        maxWidth: textMaxWidth,
        lineHeight: entryLineHeight("label"),
      });
    } else {
      shapes.push({
        type: "text",
        x: cardPaddingX,
        y: stackY,
        text: description ?? "",
        fontSize: descFontSize,
        fontFamily: ff,
        fontWeight: descriptionWeight,
        fill: descriptionFill,
        maxWidth: textMaxWidth,
        lineHeight: entryLineHeight("description"),
      });
    }
    stackY += entryBlockHeight(entry) + descGap;
  }

  return shapes;
};

/**
 * ADR-148 Phase 0 — projection 이 주입한 slot 구성(`props._slots`)의 방어적 판독.
 *
 * 계약 정본: `packages/shared/src/catalog/slotRoles.ts` `SlotComposition` — package boundary
 * (rendering ← shared) 때문에 본 파일이 shared 를 import 할 수 없어 동일 shape 를 구조적으로
 * 읽는다. shape 이 어긋나면 null (legacy flat-props 동작 fallback).
 */
type InjectedSlotComposition = {
  order: string[];
  slots: Record<string, { style?: Record<string, unknown> } | undefined>;
};

function readInjectedSlotComposition(
  raw: unknown,
): InjectedSlotComposition | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const slots = record.slots;
  if (!slots || typeof slots !== "object" || Array.isArray(slots)) return null;
  const order = Array.isArray(record.order)
    ? record.order.filter((role): role is string => typeof role === "string")
    : [];
  return { order, slots: slots as InjectedSlotComposition["slots"] };
}

/**
 * `listbox_item` — ListBox 행 항목 (selection row-bg + icon + label + description + check, replace 모드).
 *
 * **ADR-912 collection sub-part cutover (2026-06-14, gridlist_card replace 선례 동형)**: ListBoxItem 은
 *   catalog 미등록 상태에서 `ListBoxItem.spec.render.shapes`(selection/hover row-bg + icon(좌측) +
 *   label(fw600) + description(2번째 줄 neutral-subdued) + check(우측 selection))가 Skia 시각 유일
 *   source 였다. catalog 등록으로 rule(fill.default{base transparent / hover layer-1 / selected
 *   accent-subtle} + colors.text + textWeight + sizes.{paddingX/paddingY/gap/iconSize}) + 본 escape 로
 *   이전.
 *
 *   **replace 모드인 이유**: 행은 icon|label/description(수직 스택)|check 의 multi-slot 레이아웃이라
 *   buildCatalogShapes 의 box+single-text 가정으로 재현 불가. ListBoxItem.spec.ts:200-292 좌표 공식과
 *   1:1 대칭. selection 은 props.isSelected(보편 축, ADR-142 §3) — 빌더 정적 캔버스는 default state 라
 *   hover/pressed row-bg 는 미발생(projection default state, spec state 분기 중 selection 만 유효).
 *
 *   icon/label/description = projection(appendListBoxRowProjection)이 주입한 props.icon/children/
 *   description 보편 데이터. template placeholder(`{label}`) → "Label"/"Description" sample.
 *
 *   **ADR-148 Phase 0 (slot 자식 배선)**: projection 이 origin slot 조합 자식(Icon/Label/
 *   Description, `metadata.slotRole`)에서 파생한 `props._slots`(SlotComposition) 를 함께
 *   주입하며, 본 escape 는 이를 slot **존재 gating**(구성에 없는 slot 은 데이터가 있어도
 *   미렌더 — origin 에서 slot 자식을 지우면 사라진다), **스타일 overlay**(slot 자식
 *   props.style 의 fontSize/fontWeight/color), **스택 순서**(label/description 등장 순서)로
 *   소비한다. `_slots` 부재 = legacy 문서/비-projection 경로 → 기존 flat-props 동작(BC).
 */
const listBoxItem: SkiaPrimitiveDrawFn = ({
  props,
  size,
  visual,
  paint,
  style,
}) => {
  // ADR-148 후속 (2026-07-17) — reusable origin 은 slot 자식이 실 scene 노드로 서므로
  //   (canvasSceneNode unfold), 자식 실재(`_hasChildren`) 시 내용(icon/label/description)은
  //   자식이 담당하고 본 escape 는 shell(selection row-bg + check)만 그린다.
  //   projection 행은 자식이 없어 미주입 → 기존 flat-props 렌더(BC).
  const contentHidden = props._hasChildren === true;
  // ADR-148 Phase 0 — slot 구성 소비 (존재 gating + style overlay + 스택 순서).
  const slotComposition = readInjectedSlotComposition(props._slots);
  const slotEnabled = (role: string): boolean =>
    !slotComposition || slotComposition.slots[role] != null;
  const slotStyleOf = (role: string): Record<string, unknown> | undefined =>
    slotComposition?.slots[role]?.style;
  const labelSlotStyle = slotStyleOf("label");
  const descriptionSlotStyle = slotStyleOf("description");
  const iconSlotStyle = slotStyleOf("icon");
  // padding longhand 우선 → shorthand → rule sizes (style-ssot.md).
  const paddingLeft = parsePxValue(
    style?.paddingLeft ?? style?.padding,
    typeof size.paddingX === "number" ? size.paddingX : 12,
  );
  const paddingRight = parsePxValue(
    style?.paddingRight ?? style?.padding,
    typeof size.paddingX === "number" ? size.paddingX : 12,
  );
  const paddingTop = parsePxValue(
    style?.paddingTop ?? style?.padding,
    typeof size.paddingY === "number" ? size.paddingY : 4,
  );
  const paddingBottom = parsePxValue(
    style?.paddingBottom ?? style?.padding,
    typeof size.paddingY === "number" ? size.paddingY : 4,
  );
  const rowGap = parsePxValue(
    style?.rowGap ?? style?.columnGap ?? style?.gap,
    typeof size.gap === "number" ? size.gap : 2,
  );
  // label/description fontSize: slot 자식 style overlay(props.size fold 포함) 우선.
  //   미지정 label 은 react-aria-Text 기본 16 (부모/item fontSize 미상속 — 라이브 실측 2026-07-22).
  //   과거 fallback `fontSize`(=item 14)는 default instance label 을 -3px 짧게(21 vs 실 렌더 24) 그렸다.
  const labelFontSize =
    labelSlotStyle?.fontSize != null
      ? resolveSpecFontSize(
          labelSlotStyle.fontSize as string | number,
          COLLECTION_TEXT_DEFAULT_FONT_SIZE,
        )
      : COLLECTION_TEXT_DEFAULT_FONT_SIZE;
  // description 은 label size 와 무관한 자체 기본(--text-xs = 12) — CSS [slot="description"] 정합.
  //   명시 slot size 우선.
  const descriptionFontSize = parsePxValue(descriptionSlotStyle?.fontSize, 12);
  // lineHeight: label 은 slot CSS override 없어 1.5×fs (getTextLineHeight) — react-aria-Text 기본·
  //   origin 실 Text 자식·CSS 동일 모델. description 은 CSS [slot=description] line-height 토큰으로
  //   1.333×fs (getDescriptionLineHeight) — label 1.5× 와 대조 (라이브 실측 2026-07-22: desc 12→16,
  //   14→18.67). 과거 desc 에 getTextLineHeight(1.5×) 적용 시 12→18 로 +2 과대해 DOM(16) 과 발산.
  const labelLineHeight = getTextLineHeight(labelFontSize);
  const descriptionLineHeight = getDescriptionLineHeight(descriptionFontSize);
  const entryLineHeight = (entry: "label" | "description"): number =>
    entry === "label" ? labelLineHeight : descriptionLineHeight;

  // template placeholder 처리 (Item spec readText 동형).
  const labelRaw = props.children ?? props.textValue ?? props.value;
  const isTemplatePreview = isCardTemplatePlaceholder(labelRaw);
  const label = isTemplatePreview
    ? "Label"
    : (readCardText(props.children) ??
      readCardText(props.textValue) ??
      readCardText(props.value) ??
      "");
  const descriptionRaw = isTemplatePreview
    ? props.description != null && props.description !== ""
      ? "Description"
      : null
    : readCardText(props.description);
  // 구성 gating — slot 자식이 구성에 없으면 데이터가 있어도 미렌더 (ADR-148 Decision 3).
  const description = slotEnabled("description") ? descriptionRaw : null;
  const showLabel = slotEnabled("label");

  // label/description 수직 스택 순서 — slot 자식 등장 순서 소비 (기본: label → description).
  const stackEntries: Array<"label" | "description"> = [];
  const pushStackEntry = (entry: "label" | "description") => {
    if (stackEntries.includes(entry)) return;
    if (entry === "label" && !showLabel) return;
    if (entry === "description" && !description) return;
    stackEntries.push(entry);
  };
  if (slotComposition) {
    for (const role of slotComposition.order) {
      if (role === "label" || role === "description") pushStackEntry(role);
    }
  }
  pushStackEntry("label");
  pushStackEntry("description");

  const minHeight = parsePxValue(style?.minHeight, 20);
  // The item's laid-out box (`_containerWidth` · `_containerHeight` — the runtime's `BOX_SIZE_TYPES`).
  //   `style` carries the rule's size values, not the box: its `height: 0` made the row 0 tall
  //   and the width fell back to 200 (2026-12-24 — the line under the item was drawn at its top).
  const laidOutWidth = Number(props._containerWidth);
  const laidOutHeight = Number(props._containerHeight);
  const width =
    laidOutWidth > 0
      ? laidOutWidth
      : typeof style?.width === "number" && style.width > 0
        ? style.width
        : 200;
  const textColor = props.isDisabled
    ? ("{color.neutral-subdued}" as TokenRef)
    : (paint.color ?? ("{color.neutral}" as TokenRef));
  // icon/check slot (spec ListBoxItem.spec.ts:180-195 좌표 공식) — 구성 gating + style overlay.
  const iconName = slotEnabled("icon") ? readCardText(props.icon) : null;
  const iconSize = parsePxValue(
    iconSlotStyle?.fontSize,
    resolveSpecIconSize(size.iconSize) ?? 16,
  );
  const slotGap = 6;
  // No check glyph (2026-10-13 — the reference standalone list shows its selection by the row's
  // highlight only; a picker's list is the dropdown sheet's, which the Canvas does not draw).
  const showCheck = false;
  const checkSize = iconSize;
  const slotInset = typeof size.paddingX === "number" ? size.paddingX : 12;
  // ADR-160 후속: textX/rightReserve 산출을 layout(M1)과 공유 SSOT `resolveListBoxItemInset` 로 위임
  //   — icon/check wrap 폭 예약 공식을 escape·M1 단일 소스화(§2.1 발견 1 입력 산출 봉쇄).
  const { textX, rightReserve } = resolveListBoxItemInset({
    paddingLeft,
    slotInset,
    iconSize,
    hasIcon: Boolean(iconName),
    showCheck,
    checkSize,
    slotGap,
  });
  const ff = (style?.fontFamily as string) || fontFamily.sans;
  const labelFontWeight =
    (style?.fontWeight as string | number | undefined) ??
    visual?.textWeight ??
    600;
  const labelWeight =
    (labelSlotStyle?.fontWeight as string | number | undefined) ??
    labelFontWeight;
  const descriptionWeight =
    (descriptionSlotStyle?.fontWeight as string | number | undefined) ?? 400;
  // ADR-160: 행 geometry(블록 wrap 측정 + 스택 offset + rowHeight)를 layout(M1)·escape 공유
  //   SSOT `resolveCollectionRowMetric` 로 위임 — escape 자체 재측정 통로 봉쇄(design §2.1). ListBox
  //   계약: singleEntryCentered(1줄 세로 중앙) + icon/check-aware maxWidth(textX/rightReserve) +
  //   description lineHeight 1.333×. `width` 는 엔진이 확정한 실제 행 폭 (`_containerWidth`) —
  //   측정 주체 계약(scene %/calc 아님) 성립.
  const explicitHeight =
    laidOutHeight > 0 ? laidOutHeight : parsePxValue(style?.height, undefined);
  const rowMetric = resolveCollectionRowMetric({
    containerWidth: width,
    paddingTop,
    paddingRight,
    paddingBottom,
    paddingLeft,
    gap: rowGap,
    minHeight,
    explicitHeight:
      typeof explicitHeight === "number" ? explicitHeight : undefined,
    textX,
    rightReserve,
    fontFamily: ff,
    entries: stackEntries.map((entry) => ({
      role: entry,
      text: entry === "label" ? label : (description ?? ""),
      fontSize: entry === "label" ? labelFontSize : descriptionFontSize,
      fontWeight: entry === "label" ? labelWeight : descriptionWeight,
      lineHeight: entryLineHeight(entry),
    })),
    singleEntryCentered: true,
    fallbackLineHeight: labelLineHeight,
  });
  const maxWidth = rowMetric.maxWidth;
  const entryBlockHeight = (entry: "label" | "description"): number =>
    rowMetric.slotBlocks[entry]?.height ?? entryLineHeight(entry);
  const rowHeight = rowMetric.rowHeight;

  const shapes: Shape[] = [];

  // 행-root appearance — background / border / box-shadow / radius 를 origin style override
  //   층(ADR-154 responsive 해석 포함)에서 렌더한다. background 특정이 아니라 Style 패널
  //   appearance 전반: 행이 일반 box 처럼 border·box-shadow 도 그린다 (2026-07-21).
  //   selected 행: projection 이 Selected variant origin style 을 merge 주입 → 그 값이 우선.
  //   hover/pressed 는 빌더 정적 캔버스 미발생.
  const rowCorner = parsePxValue(
    style?.borderRadius,
    typeof size.borderRadius === "number" ? size.borderRadius : 4,
  );
  // Two selected items that touch in a standalone list (the ListBox rule's `[data-selected]:has(+
  // [data-selected])` · `[data-selected] + [data-selected]`; `_joinPrevious` · `_joinNext` are the
  // resolver's — `catalogListItemEdges`; an item with a radius written on it comes without them,
  // `rulePaint`): the corners between them are square.
  const joinPrevious = props._joinPrevious === true;
  const joinNext = props._joinNext === true;
  const rowRadius: number | [number, number, number, number] =
    joinPrevious || joinNext
      ? [
          joinPrevious ? 0 : rowCorner,
          joinPrevious ? 0 : rowCorner,
          joinNext ? 0 : rowCorner,
          joinNext ? 0 : rowCorner,
        ]
      : rowCorner;
  const rowBgFill = paint.backgroundColor;
  const rowBorderWidth = parseBorderWidth(style?.borderWidth, 0);
  const rowBorderColor = paint.borderColor;
  const rowBoxShadows =
    typeof style?.boxShadow === "string" && style.boxShadow !== "none"
      ? parseShadow(style.boxShadow)
      : [];
  // border/box-shadow 는 row-bg 를 target 으로 참조하므로, 배경 fill 이 없어도 target 노드가
  //   존재해야 한다 — 이 경우 transparent fill 로 노드만 보장(시각 무변).
  const hasResolvedRowBackground =
    style?.backgroundColor != null ||
    (rowBgFill != null &&
      rowBgFill !== "{color.transparent}" &&
      paint.backgroundAlpha !== 0);
  const needsRowRect =
    hasResolvedRowBackground || rowBorderWidth > 0 || rowBoxShadows.length > 0;
  if (needsRowRect) {
    shapes.push({
      id: "row-bg",
      presentationRole: "background-fill",
      type: "roundRect",
      x: 0,
      y: 0,
      width: "auto",
      height: "auto" as unknown as number,
      radius: rowRadius,
      fill: rowBgFill ?? ("{color.transparent}" as TokenRef),
    });
  }
  // box-shadow — CSS 문자열 parseShadow 로 분해해 target row-bg 뒤에 렌더 (다중 shadow 지원).
  for (const sh of rowBoxShadows) {
    shapes.push({
      type: "shadow",
      target: "row-bg",
      offsetX: sh.offsetX,
      offsetY: sh.offsetY,
      blur: sh.blur,
      spread: sh.spread,
      color: sh.color,
      alpha: sh.alpha,
      inset: sh.inset,
      radius: rowRadius,
    });
  }
  // border — borderWidth>0 시 target row-bg 에 stroke. borderStyle 부재 시 solid (origin
  //   responsive override 가 width+color 만 담기도 함 → DOM/standalone 렌더 parity).
  if (rowBorderWidth > 0) {
    shapes.push({
      type: "border",
      target: "row-bg",
      borderWidth: rowBorderWidth,
      color: rowBorderColor ?? ("{color.border}" as TokenRef),
      style: (style?.borderStyle as BorderStyleValue | undefined) ?? "solid",
      radius: rowRadius,
    });
  }

  // icon slot (좌측, 수직 중앙) — 구성 gating 은 iconName 계산에서 선반영.
  //   shell 모드: icon 은 실 자식(Icon 노드)이 렌더.
  if (!contentHidden && iconName) {
    shapes.push({
      type: "icon_font",
      iconName,
      x: slotInset + iconSize / 2,
      y: rowHeight / 2,
      fontSize: iconSize,
      fill: props.isDisabled
        ? textColor
        : ((iconSlotStyle?.color as string | undefined) ?? textColor),
      baseline: "middle",
    });
  }

  // label + (optional) description 수직 스택 — slot 자식 순서/스타일 소비 (ADR-148 Phase 0).
  //   단일 줄이면 rowHeight/2 세로 중앙, 2줄이면 paddingTop 기준 스택 (label/description
  //   각자 line box 높이로 배치 — size 비대칭 정합). descriptionFontSize/line height 는 상단 정의.
  const labelFill = props.isDisabled
    ? textColor
    : ((labelSlotStyle?.color as string | undefined) ?? textColor);
  const descriptionFill =
    (descriptionSlotStyle?.color as string | undefined) ??
    ("{color.neutral-subdued}" as TokenRef);
  // slot 자식 배경(fills → backgroundColor fold, slotRoles.ts) — 해당 slot 텍스트 line box
  //   뒤에 밴드로 렌더. origin 은 실 자식 Text 노드가 fills→box 배경을 그리지만, projection
  //   행은 escape 가 flat 렌더하므로 여기서 재현 (2026-07-21 사용자 보고).
  const slotBgOf = (
    slotStyle: Record<string, unknown> | undefined,
  ): { fill: string; radius: number } | null => {
    const bg = slotStyle?.backgroundColor;
    if (typeof bg !== "string" || bg === "" || bg === "transparent")
      return null;
    return { fill: bg, radius: parsePxValue(slotStyle?.borderRadius, 0) };
  };
  const labelSlotBg = slotBgOf(labelSlotStyle);
  const descriptionSlotBg = slotBgOf(descriptionSlotStyle);
  // lineHeight(px) 명시 — 미지정 시 converter(specShapeConverter)가 getLabelLineHeight
  //   (1.5×fs) 기본을 쓰는데 description 은 CSS [slot=description] 1.333×fs 라 wrap 시
  //   줄 간격이 CSS/행 높이 측정과 발산한다. 측정(entryBlockHeight)과 paint 가 동일 strut 사용.
  const stackTextShape = (entry: "label" | "description", y: number): Shape =>
    entry === "label"
      ? {
          type: "text",
          x: textX,
          y,
          text: label,
          fontSize: labelFontSize,
          fontFamily: ff,
          fontWeight: labelWeight,
          fill: labelFill,
          align: "left",
          baseline: "middle",
          maxWidth,
          overflow: "ellipsis",
          lineHeight: labelLineHeight,
        }
      : {
          type: "text",
          x: textX,
          y,
          text: description ?? "",
          fontSize: descriptionFontSize,
          fontFamily: ff,
          fontWeight: descriptionWeight,
          fill: descriptionFill,
          align: "left",
          baseline: "middle",
          maxWidth,
          overflow: "ellipsis",
          lineHeight: descriptionLineHeight,
        };

  // shell 모드: label/description 스택은 실 자식 노드가 렌더 (이중 렌더 차단).
  if (!contentHidden && stackEntries.length > 0) {
    // 각 entry y — converter 는 baseline:"middle" + y>0 을 "paragraph top = y − 단일줄
    //   lineHeight/2" 로 해석하고 wrap 은 아래로 흐른다. 따라서 y 는 항상 **단일 줄
    //   lineHeight/2** 기준으로 잡되, 두 번째 entry 의 top 은 첫 entry 의 **wrap 블록
    //   높이**(entryBlockHeight) 뒤에 둔다 — 단일 줄 가정 offset 은 label 이 wrap 되면
    //   description 과 겹친다 (2026-07-22). 단일 entry 는 블록 전체를 세로 중앙 배치.
    // ADR-160: 스택 offset(블록 top)은 rowMetric.slotBlocks[entry].y — escape 는 baseline:middle
    //   이므로 텍스트 y = 블록 top + 단일 줄 lineHeight/2. 2-entry top-anchored / 1-entry 세로 중앙은
    //   metric 이 소유(singleEntryCentered).
    const centerYs: number[] = stackEntries.map(
      (entry) =>
        (rowMetric.slotBlocks[entry]?.y ?? 0) + entryLineHeight(entry) / 2,
    );
    // slot 배경 밴드 먼저 (텍스트 뒤). label/description wrap 블록 전체를 채운다.
    stackEntries.forEach((entry, i) => {
      const bg = entry === "label" ? labelSlotBg : descriptionSlotBg;
      if (!bg) return;
      const lh = entryLineHeight(entry);
      shapes.push({
        id: `${entry}-bg`,
        type: "roundRect",
        x: textX,
        y: centerYs[i]! - lh / 2,
        width: maxWidth,
        height: entryBlockHeight(entry),
        radius: bg.radius,
        fill: bg.fill,
      });
    });
    // 텍스트
    stackEntries.forEach((entry, i) => {
      shapes.push(stackTextShape(entry, centerYs[i]!));
    });
  }

  // The line under a standalone list's item but the last (2026-10-13 — the ListBox rule's
  // `.react-aria-ListBoxItem:not(:last-child)::after`: 0.5px of `--border-color` on the item's
  // bottom, half of `{spacing.xl}` in from each side at every size, hidden on a selected item).
  // `_lastItem` is the resolver's (`catalogListItemEdges`) — absent outside a standalone ListBox.
  const separator = snapBorderWidth(
    resolveBorderWidthPx("{border.width.hairline}" as TokenRef),
  );
  // Between two selected items it is the on-accent color at 30% (`_joinLine`).
  const joinedLine = props.isSelected === true && props._joinLine === true;
  if (props._lastItem === false && (!props.isSelected || joinedLine)) {
    const separatorInset =
      (Number(resolveToken("{spacing.xl}" as TokenRef)) || 24) / 2;
    shapes.push({
      id: "separator",
      type: "roundRect",
      x: separatorInset,
      y: rowHeight - separator,
      width: Math.max(0, width - 2 * separatorInset),
      height: separator,
      radius: 0,
      fill: (joinedLine
        ? LISTBOX_JOINED_SELECTION_LINE.token
        : "{color.border}") as TokenRef,
      ...(joinedLine
        ? { fillAlpha: LISTBOX_JOINED_SELECTION_LINE.percent / 100 }
        : {}),
    });
  }

  return shapes;
};

/**
 * `checkbox` — 체크박스 indicator: box(roundRect, size.indicator.boxSize) + border +
 * checkmark(2 line)/indeterminate(1 line, isChecked·isSelected 시). label 은 자식 Label
 * Element 가 담당하므로 여기서 안 그린다. 색상은 공통 catalog 상태 트리에서 읽는다.
 */
const checkbox: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  const boxSize = size.indicator?.boxSize ?? 20;
  const isChecked = props.isSelected === true;

  // 상자 radius 는 indicator 자기 값 (DOM `.checkbox` `--radius-sm`). `style.borderRadius` 는 toggle
  //   root 의 것 (size `{radius.none}`) — DOM 은 root 요소에 걸고 상자에는 안 건다 (2026-10-09).
  const borderRadius = size.indicator?.boxRadius ?? 4;
  const borderWidth = parseBorderWidth(style?.borderWidth, 2);

  // selected/indeterminate·invalid·disabled 우선순위는 catalog paint가 결정한다.
  const bgColor = paint.backgroundColor ?? ("{color.base}" as TokenRef);
  const borderColor = paint.borderColor ?? ("{color.border}" as TokenRef);

  const shapes: Shape[] = [
    {
      id: "box",
      presentationRole: "background-fill",
      type: "roundRect",
      x: 0,
      y: 0,
      width: boxSize,
      height: boxSize,
      radius: borderRadius as unknown as number,
      fill: bgColor,
    },
    {
      type: "border",
      target: "box",
      borderWidth,
      color: borderColor,
      radius: borderRadius as unknown as number,
    },
  ];

  // glyph = DOM 의 lucide `Check` (`M20 6 9 17l-5-5`) · `Minus` (`M5 12h14`) — viewBox 24 · stroke 4 ·
  //   round cap/join. DOM svg 는 `.checkbox` content box (border 안쪽) 에 `meet` 으로 들어가므로
  //   그림 영역 = border 만큼 들어간 (boxSize − 2·border) 정사각형 (live 실측 2026-10-09: md svg x 2 ·
  //   폭 16 · 높이 20). 두 선의 round cap 이 꺾이는 점의 round join 을 만든다.
  const glyph = (boxSize - borderWidth * 2) / 24;
  const glyphLine = (
    [x1, y1]: readonly [number, number],
    [x2, y2]: readonly [number, number],
  ): Shape => ({
    type: "line",
    x1: borderWidth + x1 * glyph,
    y1: borderWidth + y1 * glyph,
    x2: borderWidth + x2 * glyph,
    y2: borderWidth + y2 * glyph,
    stroke: (style?.indicatorColor as TokenRef) ?? ("{color.base}" as TokenRef),
    strokeWidth: 4 * glyph,
    strokeCap: "round",
  });
  if (props.isIndeterminate) shapes.push(glyphLine([5, 12], [19, 12]));
  else if (isChecked)
    shapes.push(glyphLine([20, 6], [9, 17]), glyphLine([9, 17], [4, 12]));

  return shapes;
};

/**
 * `radio` — 라디오 indicator. 미선택: base 바탕 + border. 선택: Radio.css
 * `[data-selected] .indicator` 와 같은 모양 — 선택 테두리 색 (visual.selectedBorder = `--radio-color`)
 * 의 두꺼운 링 안쪽이 `.indicator`의 base 바탕색으로 남는다. 가운데 지름 = rule
 * `size.indicator.dotSize` (= boxSize − 2 × 선택 테두리). label 은 자식 Label Element 담당.
 * (Radio primitive)
 *
 * Why (2026-10-09): 종전 선택 모양은 얇은 링 + 흰 틈 + dotSize 크기 accent 점 — CSS 와 색이 거꾸로였다.
 */
const radio: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  const outer = size.indicator?.boxSize ?? 20;
  const inner = size.indicator?.dotSize ?? 8;
  const outerRadius = outer / 2;
  const isSelected = props.isSelected === true;

  const borderWidth = parseBorderWidth(style?.borderWidth, 2);
  // ring border: selected=selectedBorder, 미선택=visual.border (이전 RADIO_*_COLORS 흡수).
  // fallback 은 variant 누락 방어 — 정상 spec 에선 도달 안 함(타입 만족).
  const borderColor = paint.borderColor ?? ("{color.border-hover}" as TokenRef);

  if (isSelected)
    return [
      {
        id: "ring",
        type: "circle",
        x: outerRadius,
        y: outerRadius,
        radius: outerRadius,
        fill: borderColor,
      },
      {
        type: "circle",
        x: outerRadius,
        y: outerRadius,
        radius: inner / 2,
        fill: paint.backgroundColor ?? ("{color.base}" as TokenRef),
      },
    ];

  // 미선택 링의 바탕도 DOM과 동일한 catalog paint를 소비한다.
  const ringFill = paint.backgroundColor ?? ("{color.base}" as TokenRef);

  const shapes: Shape[] = [
    {
      id: "ring",
      type: "circle",
      x: outerRadius,
      y: outerRadius,
      radius: outerRadius,
      fill: ringFill,
    },
    {
      type: "border",
      target: "ring",
      borderWidth,
      color: borderColor,
      radius: outerRadius,
    },
  ];

  return shapes;
};

/**
 * `switch_toggle` — 스위치 indicator: track(roundRect) + border(비선택) + thumb(circle,
 * thumbX=isChecked? 우:좌). label 은 자식 Label Element 담당.
 * track과 thumb 색은 공통 catalog 상태 트리에서 해석한 paint/style을 소비한다.
 */
const switchToggle: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  const trackWidth = size.indicator?.trackWidth ?? 36;
  const trackHeight = size.indicator?.trackHeight ?? 20;
  const thumbSize = size.indicator?.thumbSize ?? 16;
  const thumbOffset = size.indicator?.thumbOffset ?? 2;

  const isChecked = props.isSelected === true;
  const trackColor = paint.backgroundColor ?? ("{color.base}" as TokenRef);

  // ADR-295 Phase 3c-2b: S2 grows the selected thumb (track height − 6 vs − 8) and sits it 3 from the
  //   end (4 from the start unselected) — `thumbSizeSelected` · `thumbOffsetSelected`.
  const thumb = isChecked
    ? (size.indicator?.thumbSizeSelected ?? thumbSize)
    : thumbSize;
  const thumbX = isChecked
    ? trackWidth - thumb - (size.indicator?.thumbOffsetSelected ?? thumbOffset)
    : thumbOffset;
  const trackRadius = trackHeight / 2;

  const shapes: Shape[] = [
    {
      id: "track",
      type: "roundRect",
      x: 0,
      y: 0,
      width: trackWidth,
      height: trackHeight,
      radius: trackRadius,
      fill: trackColor,
    },
  ];

  if (!isChecked) {
    shapes.push({
      type: "border",
      target: "track",
      borderWidth: size.indicator?.trackBorderWidth ?? 2,
      color: paint.borderColor ?? ("{color.border-hover}" as TokenRef),
      radius: trackRadius,
    });
  }

  shapes.push({
    id: "thumb",
    type: "circle",
    x: thumbX + thumb / 2,
    y: trackHeight / 2,
    radius: thumb / 2,
    fill: (style?.indicatorColor as TokenRef) ?? ("{color.base}" as TokenRef),
  });

  return shapes;
};

/**
 * `slider_thumb` — Slider 핸들 (replace): 자기 box 를 채우는 둥근 상자 + 2px 테두리.
 *
 * ADR-256 Phase 7c: SliderThumb 노드가 자기 handle 을 그린다 — box 는 RAC 배치와 같은 자리
 * (`catalogSliderThumbLayout` — 엔진이 absolute 를 배치한다). S2 1.8.2 `Slider.tsx` `thumb`
 * (2026-11-18): 원 (default) · 좁은 막대 (precise — 6 × size + 2) 모두 모서리 full, 칠 = rule 트리
 * (바탕 `gray-25` · 테두리 `gray-800`, 비활성 테두리 `disabled`) — slider archetype sheet 와 같은 값.
 */
const sliderThumb: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  const width =
    typeof props._containerWidth === "number" && props._containerWidth > 0
      ? (props._containerWidth as number)
      : typeof style?.width === "number" && style.width > 0
        ? (style.width as number)
        : typeof size.height === "number"
          ? size.height
          : 18;
  const height =
    typeof props._containerHeight === "number" && props._containerHeight > 0
      ? (props._containerHeight as number)
      : width;
  const radius = Math.min(width, height) / 2;
  return [
    {
      id: "thumb",
      type: "roundRect",
      x: 0,
      y: 0,
      width,
      height,
      radius,
      fill: paint.backgroundColor ?? ("{color.base}" as TokenRef),
    },
    {
      type: "border",
      target: "thumb",
      borderWidth: 2,
      color: paint.borderColor ?? ("{color.neutral}" as TokenRef),
      radius,
    },
  ];
};

// ===========================================================================
// ADR-258 Phase 2 — the Color controls' parts. Their values are derived record props (shared
// `runtime/colorControlParts.ts` — the document value's function RAC's hooks compute for the
// Preview): `_colorGradient` (the area · track · ring gradient, colors `#rrggbbaa`) and
// `_colorThumb` (the handle's color, ring and shadow from the ColorThumb rule).
// ===========================================================================

type ColorGradientLayer = { to: "right" | "left" | "top"; stops: string[] };
type ColorPaint =
  | {
      kind: "layers";
      layers: ColorGradientLayer[];
      base?: string;
      blend?: "screen";
    }
  | {
      kind: "wheel";
      stops: string[];
      fromDeg: number;
      outerRadius: number;
      innerRadius: number;
    }
  | {
      kind: "solid";
      color: string;
      ring?: { outerRadius: number; innerRadius: number };
    };

function colorPaintOf(props: Record<string, unknown>): ColorPaint | undefined {
  return typeof props._colorGradient === "string"
    ? (JSON.parse(props._colorGradient) as ColorPaint)
    : undefined;
}

/** The box a part draws in (`BOX_SIZE_TYPES` — the layout's). */
function colorBox(props: Record<string, unknown>): { w: number; h: number } {
  const w = Number(props._containerWidth);
  const h = Number(props._containerHeight);
  return { w: w > 0 ? w : 0, h: h > 0 ? h : 0 };
}

/** The converter's linear angle (0 = to bottom, 90 = to right) of a CSS `to <side>`. */
const LINEAR_ANGLE: Readonly<Record<ColorGradientLayer["to"], number>> = {
  right: 90,
  left: 270,
  top: 180,
};

const evenStops = (stops: readonly string[]) =>
  stops.map((color, index) => ({
    offset: stops.length > 1 ? index / (stops.length - 1) : 0,
    color,
  }));

/** CSS `background: <layers…>, <base>` — bottom first (every Canvas gradient interpolates premultiplied, as CSS). */
function colorLayerShapes(
  paint: ColorPaint,
  w: number,
  h: number,
  radius: number,
): Shape[] {
  if (paint.kind === "solid")
    return [
      paint.ring
        ? {
            type: "gradient",
            x: 0,
            y: 0,
            width: w,
            height: h,
            radius,
            gradient: {
              type: "linear",
              stops: [
                { offset: 0, color: paint.color },
                { offset: 1, color: paint.color },
              ],
            },
            ring: {
              outer: paint.ring.outerRadius,
              inner: paint.ring.innerRadius,
            },
          }
        : {
            type: "roundRect",
            x: 0,
            y: 0,
            width: w,
            height: h,
            radius,
            fill: paint.color,
          },
    ];
  if (paint.kind === "wheel")
    return [
      {
        type: "gradient",
        x: 0,
        y: 0,
        width: w,
        height: h,
        // CSS `conic-gradient(from 90deg …)` — the converter turns the CSS angle (0 = 12 o'clock)
        // to Skia's sweep (0 = 3 o'clock): from 90deg needs no turn.
        gradient: {
          type: "conic",
          angle: paint.fromDeg,
          stops: evenStops(paint.stops),
        },
        ring: { outer: paint.outerRadius, inner: paint.innerRadius },
      },
    ];
  const shapes: Shape[] = [];
  if (paint.base)
    shapes.push({
      type: "roundRect",
      x: 0,
      y: 0,
      width: w,
      height: h,
      radius,
      fill: paint.base,
    });
  for (const layer of [...paint.layers].reverse())
    shapes.push({
      type: "gradient",
      x: 0,
      y: 0,
      width: w,
      height: h,
      radius,
      gradient: {
        type: "linear",
        angle: LINEAR_ANGLE[layer.to],
        stops: evenStops(layer.stops),
      },
      // (rgb: every gradient layer screens the ones below — the base is the bottom layer.)
      ...(paint.blend ? { blendMode: paint.blend } : {}),
    });
  return shapes;
}

function colorRadius(style: Record<string, unknown> | undefined): number {
  const radius = Number(style?.borderRadius);
  return Number.isFinite(radius) && radius > 0 ? radius : 0;
}

/** A rounded box's edge as an SVG path (`inset` px in from the box). */
function roundedBoxPath(w: number, h: number, radius: number, inset: number) {
  const x = inset;
  const y = inset;
  const width = w - inset * 2;
  const height = h - inset * 2;
  const r = Math.max(0, Math.min(radius - inset, width / 2, height / 2));
  return (
    `M${x + r} ${y}h${width - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${height - r * 2}` +
    `a${r} ${r} 0 0 1 ${-r} ${r}h${-(width - r * 2)}a${r} ${r} 0 0 1 ${-r} ${-r}` +
    `v${-(height - r * 2)}a${r} ${r} 0 0 1 ${r} ${-r}z`
  );
}

/**
 * S2's face outline of a Color control (`outline: 1px gray-1000/10`, offset −1 — the 1px band inside
 * the edge, `colorHandle.ts`); none on a disabled (one-color) part.
 */
function colorFaceOutline(
  w: number,
  h: number,
  radius: number,
  {
    width,
    token,
    alpha,
  }: {
    width: number;
    token: string;
    alpha: number;
  } = CATALOG_COLOR_CONTROL_OUTLINE,
): Shape {
  return {
    type: "path",
    d: roundedBoxPath(w, h, radius, width / 2),
    width: w,
    height: h,
    stroke: token as TokenRef,
    strokeAlpha: alpha,
    strokeWidth: width,
  };
}

/** S2's checkerboard under a ColorSlider's track gradient (`colorHandle.ts`). */
function colorChecker(w: number, h: number, radius: number): Shape[] {
  return [
    {
      type: "roundRect",
      x: 0,
      y: 0,
      width: w,
      height: h,
      radius,
      fill: CATALOG_COLOR_CHECKER.light,
    },
    {
      type: "path",
      d: catalogColorCheckerPath(w, h),
      width: w,
      height: h,
      fill: CATALOG_COLOR_CHECKER.dark,
      clip: { x: 0, y: 0, width: w, height: h, radius },
    },
  ];
}

/** The border the author gave a color face, over the color (the rule has none). */
function authoredFaceBorder(
  w: number,
  h: number,
  radius: number,
  own: unknown,
): Shape[] {
  const style = own as Record<string, unknown> | undefined;
  const borderWidth = parseBorderWidth(style?.borderWidth, 0);
  if (!(borderWidth > 0) || !style?.borderColor || style.borderStyle === "none")
    return [];
  return [
    {
      id: "face",
      type: "roundRect",
      x: 0,
      y: 0,
      width: w,
      height: h,
      radius,
      fill: "transparent",
    },
    {
      type: "border",
      target: "face",
      borderWidth,
      color: style.borderColor as ColorValue,
      radius,
      ...authoredBorderStyle(style),
    },
  ];
}

/** `color_area_fill` (replace) — a ColorArea's gradient layers in its rounded box, S2's outline. */
const colorAreaFill: SkiaPrimitiveDrawFn = ({ props, style }) => {
  const paint = colorPaintOf(props);
  if (!paint) return null;
  const { w, h } = colorBox(props);
  const radius = colorRadius(style);
  const shapes = [
    ...colorLayerShapes(paint, w, h, radius),
    ...authoredFaceBorder(w, h, radius, props.style),
  ];
  return paint.kind === "solid"
    ? shapes
    : [...shapes, colorFaceOutline(w, h, radius)];
};

/**
 * `color_slider_track` (replace) — a ColorSlider's SliderTrack: its channel gradient over S2's
 * checkerboard in the track box, S2's outline. A Slider's track has no `_colorGradient` and keeps its
 * rule box (null → the base shapes).
 */
const colorSliderTrack: SkiaPrimitiveDrawFn = ({ props, style }) => {
  const paint = colorPaintOf(props);
  if (!paint) return null;
  const { w, h } = colorBox(props);
  const radius = colorRadius(style);
  const shapes = colorLayerShapes(paint, w, h, radius);
  return paint.kind === "solid"
    ? shapes
    : [
        ...colorChecker(w, h, radius),
        ...shapes,
        colorFaceOutline(w, h, radius),
      ];
};

/**
 * `color_wheel_track` (replace) — a ColorWheel's hue sweep in its ring, S2's outer outline (offset
 * −1) and its inner `div`'s outline (outside the inner radius).
 */
const colorWheelTrack: SkiaPrimitiveDrawFn = ({ props }) => {
  const paint = colorPaintOf(props);
  if (!paint) return null;
  const { w, h } = colorBox(props);
  const shapes = colorLayerShapes(paint, w, h, 0);
  if (paint.kind !== "wheel") return shapes;
  const { width, token, alpha } = CATALOG_COLOR_CONTROL_OUTLINE;
  const ring = (radius: number): Shape => ({
    type: "circle",
    x: w / 2,
    y: h / 2,
    radius,
    fillAlpha: alpha,
    stroke: token as TokenRef,
    strokeWidth: width,
  });
  return [...shapes, ring(paint.outerRadius), ring(paint.innerRadius + width)];
};

/**
 * S2 ColorSwatch's background over the rule's fill (its color): a translucent color over the swatch
 * checkerboard (`0% 50%` in the padding box), alpha 0 = the red slash only (`no-repeat` in the padding
 * box — CSS `to bottom right`, 4px across the middle). An opaque color adds nothing.
 */
function colorSwatchFace(
  color: unknown,
  w: number,
  h: number,
  radius: number,
): Shape[] {
  if (typeof color !== "string" || !/^#[0-9a-f]{8}$/i.test(color)) return [];
  const alpha = Number.parseInt(color.slice(7), 16);
  const inset = CATALOG_COLOR_SWATCH_BORDER.width;
  if (alpha === 255) return [];
  if (alpha === 0) {
    const iw = w - inset * 2;
    const ih = h - inset * 2;
    // (The CSS corner gradient's line: 2wh / √(w² + h²) long.)
    const half =
      CATALOG_COLOR_SWATCH_SLASH.width /
      2 /
      ((2 * iw * ih) / Math.hypot(iw, ih));
    const clear = "#00000000";
    const red = CATALOG_COLOR_SWATCH_SLASH.token as TokenRef;
    return [
      {
        type: "gradient",
        x: inset,
        y: inset,
        width: iw,
        height: ih,
        radius: Math.max(0, radius - inset),
        gradient: {
          type: "linear",
          to: "bottom right",
          stops: [
            { offset: 0, color: clear },
            { offset: 0.5 - half, color: clear },
            { offset: 0.5 - half, color: red },
            { offset: 0.5 + half, color: red },
            { offset: 0.5 + half, color: clear },
            { offset: 1, color: clear },
          ],
        },
      },
    ];
  }
  const { light, dark, place } = CATALOG_COLOR_SWATCH_CHECKER;
  return [
    { type: "roundRect", x: 0, y: 0, width: w, height: h, radius, fill: light },
    {
      type: "path",
      d: catalogColorCheckerPath(w, h, { ...place, inset }),
      width: w,
      height: h,
      fill: dark,
      clip: { x: 0, y: 0, width: w, height: h, radius },
    },
    { type: "roundRect", x: 0, y: 0, width: w, height: h, radius, fill: color },
  ];
}

/**
 * `color_swatch` (append) — S2's ColorSwatch over its color: the checkerboard · slash background
 * (`colorSwatchFace`), the 1px `gray-1000/42` border inside the box, and on a picker's selected swatch (`_swatchSelected`) S2's selection `div` filling the item — a
 * 2px `gray-900` border and a 2px `gray-25` outline 4px in (`outline-offset: -4`, the band 2 ~ 4 in),
 * the swatch's corner (`colorHandle.ts`).
 */
const colorSwatch: SkiaPrimitiveDrawFn = ({ props, style }) => {
  const { w, h } = colorBox(props);
  if (!(w > 0 && h > 0)) return null;
  const radius = Math.min(colorRadius(style), w / 2, h / 2);
  // (An authored border takes the place of S2's own 1px edge, as the inline style does in the DOM.)
  const own = authoredFaceBorder(w, h, radius, props.style);
  const face = [
    ...colorSwatchFace(props._swatchColor, w, h, radius),
    ...(own.length
      ? own
      : [colorFaceOutline(w, h, radius, CATALOG_COLOR_SWATCH_BORDER)]),
  ];
  if (!props._swatchSelected) return face;
  const { border, outline } = CATALOG_COLOR_SWATCH_SELECTION;
  const outlineInset = -outline.offset - outline.width / 2;
  return [
    ...face,
    {
      type: "path",
      d: roundedBoxPath(w, h, radius, border.width / 2),
      width: w,
      height: h,
      stroke: border.token as TokenRef,
      strokeWidth: border.width,
    },
    {
      type: "path",
      d: roundedBoxPath(w, h, radius, outlineInset),
      width: w,
      height: h,
      stroke: outline.token as TokenRef,
      strokeWidth: outline.width,
    },
  ];
};

/** A resolved shadow token's layers as shadow shapes on the thumb (the color as hex + alpha). */
function thumbShadows(value: string): Shape[] {
  return parseShadow(value).flatMap((layer): Shape[] => {
    const rgb = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(layer.color);
    if (!rgb || layer.inset) return [];
    const hex = (value: string) => Number(value).toString(16).padStart(2, "0");
    return [
      {
        type: "shadow",
        target: "thumb",
        offsetX: layer.offsetX,
        offsetY: layer.offsetY,
        blur: layer.blur,
        ...(layer.spread ? { spread: layer.spread } : {}),
        color: `#${hex(rgb[1])}${hex(rgb[2])}${hex(rgb[3])}`,
        alpha: layer.alpha,
      },
    ];
  });
}

/**
 * `color_thumb` (replace) — a ColorThumb: S2 `ColorHandle` — the displayed color over the
 * checkerboard (a color with alpha shows it), the rule's border ring and its outline outside, the
 * inner `div` ring inside the border (`colorHandle.ts`), the rule's shadow if it has one (the CSS
 * `border-box` handle). A disabled handle is one color (no checkerboard).
 */
const colorThumb: SkiaPrimitiveDrawFn = ({ props, theme }) => {
  if (typeof props._colorThumb !== "string") return null;
  const thumb = JSON.parse(props._colorThumb) as {
    color: string;
    size: number;
    borderWidth: number;
    borderColor: string;
    outline?: { width: number; color: string; alpha: number };
    innerRing?: { width: number; color: string; alpha: number };
    checker?: boolean;
    shadow?: string;
  };
  const { w } = colorBox(props);
  const radius = (w > 0 ? w : thumb.size) / 2;
  const shadow =
    thumb.shadow && thumb.shadow.startsWith("{")
      ? resolveToken(thumb.shadow as TokenRef, theme ?? "light")
      : thumb.shadow;
  // (A `#rrggbbaa` color under 1 alpha shows the checkerboard below it — S2's background layers.)
  const translucent =
    /^#[0-9a-f]{8}$/i.test(thumb.color) &&
    thumb.color.slice(7).toLowerCase() !== "ff";
  const side = radius * 2;
  return [
    ...(thumb.checker && translucent
      ? ([
          {
            type: "circle",
            x: radius,
            y: radius,
            radius,
            fill: CATALOG_COLOR_CHECKER.light,
          },
          {
            type: "path",
            d: catalogColorCheckerPath(side, side),
            width: side,
            height: side,
            fill: CATALOG_COLOR_CHECKER.dark,
            clip: { x: 0, y: 0, width: side, height: side, radius },
          },
        ] satisfies Shape[])
      : []),
    // One box, as the CSS handle: the color fills it (under the ring too — `background-clip:
    // border-box`), the ring is its border over it, the shadow is the box's.
    {
      id: "thumb",
      type: "circle",
      x: radius,
      y: radius,
      radius,
      fill: thumb.color,
      stroke: thumb.borderColor as TokenRef,
      strokeWidth: thumb.borderWidth,
    },
    // S2's inner `div`: a ring filling the box inside the border (its own 1px border).
    ...(thumb.innerRing
      ? ([
          {
            type: "circle",
            x: radius,
            y: radius,
            radius: radius - thumb.borderWidth,
            fillAlpha: thumb.innerRing.alpha,
            stroke: thumb.innerRing.color,
            strokeWidth: thumb.innerRing.width,
          },
        ] satisfies Shape[])
      : []),
    // The rule's `outline` — a ring outside the border box.
    ...(thumb.outline
      ? ([
          {
            type: "circle",
            x: radius,
            y: radius,
            radius: radius + thumb.outline.width,
            fillAlpha: thumb.outline.alpha,
            stroke: thumb.outline.color,
            strokeWidth: thumb.outline.width,
          },
        ] satisfies Shape[])
      : []),
    ...(typeof shadow === "string" ? thumbShadows(shadow) : []),
  ];
};

// ===========================================================================
// ADR-142 Inc3 family ⑥(overlays) — overlay 시각 패턴 draw module (append 모드).
//
// portal/overlay 의 비-box+text 시각(shadow / V-arrow / backdrop)을 그린다. 값은 module 내부
// 상수(현 render.shapes 하드코딩 1:1 이식) — spec runtime 참조 0(#8), ComponentRule 스키마
// 확장 불필요(ADR-142 R4/HC#11 정본: 비-DOM-trivial = skiaPrimitive). dashed border 는 보편
// box 속성이라 buildCatalogShapes 가 직접 emit(별도 module 아님).
//
// **append 모드**: 이 draw fn 의 출력은 buildCatalogShapes(box+text) 출력에 **합성**된다
// (dispatch 가 SKIA_PRIMITIVE_MODES 로 판정). 기존 6 primitive 는 replace(box+text 대체).
// ===========================================================================

/*
 * ADR-256 Phase 8a — `tooltip_arrow` / `popover_arrow` 제거됨 (사용자 승인 2026-10-08, 8e): overlay 의
 * 화살표는 `OverlayArrow` 노드다. Canvas 는 열린 overlay 를 그리지 않아 그 상자가 없다 (binding 연결은
 * 8a 에서 뗐고, 읽던 `showArrow` 는 accepts 에 없어 그 전부터 그려지지 않았다).
 */

/*
 * ADR-166 Phase 4 (2026-07-25) — `dialog_shadow` / `popover_shadow` 제거됨.
 *
 * 두 primitive 는 인자 무관 하드코딩 상수라 테마를 따르지 않았고, catalog
 * `containerStyles.boxShadow` 와 별개 값이라 D3 SSOT 밖의 두 번째 그림자 소스였다.
 *
 * **그리고 실제로는 캔버스에 닿지도 않았다** (2026-07-25 실측). 둘 다 `target: "bg"` shadow
 * shape 인데, `specShapeConverter` 는 bg box 가 root 로 추출되면(`bgExtracted`) `nodeById` 에
 * **spread 사본**을 넣는다. shadow 는 그 사본의 `effects` 에 push 되고, root 조립부는 `bgBox` 와
 * `children` 만 읽으므로 사본은 버려진다. border 는 `targetNode.box === bgBox` 분기로 bgBox 에
 * 직접 write-through 하지만 shadow 에는 그 분기가 없다. 즉 Popover 는 Phase 3 이전까지 캔버스
 * 그림자가 **아예 없었고**, Phase 4 는 이중 그리기 해소가 아니라 **죽은 코드 제거**(시각 변화 0)다.
 *
 * 재도입 금지 — 그림자는 catalog `containerStyles.boxShadow` = `{shadow.*}` TokenRef 단일 채널.
 * (`target: "bg"` shadow 가 삼켜지는 위 결함 자체는 ADR-166 범위 밖 — design §8 참조.)
 */

/**
 * `overlay_backdrop` — Dialog 반투명 backdrop(전체 화면 rect, rgba(0,0,0,0.5)).
 * 값은 (구) DialogSpec.render.shapes 하드코딩 1:1 이식. modal overlay 패턴.
 */
const overlayBackdrop: SkiaPrimitiveDrawFn = () => [
  {
    type: "rect",
    x: -9999,
    y: -9999,
    width: 99999,
    height: 99999,
    fill: "rgba(0, 0, 0, 0.5)" as unknown as TokenRef,
    fillAlpha: 0.5,
  },
];

/**
 * `calendar_grid` — 월 단위 날짜 grid(nav + month/year text + 7 weekday + 최대 31 date cell +
 * today dot). box+text 로 표현 불가한 복합 primitive → `"replace"` 모드(box+text 대체).
 *
 * 값/좌표식은 `CalendarSpec.render.shapes`(Calendar.spec.ts) 1:1 이식 — 단, 옛 spec variant 색
 * 대신 보편 rule 테이블에서 해소된
 * `ctx.visual`(text/border/fill.default[state]) + `ctx.size`(fontSize/borderRadius/iconSize)를
 * 읽는다(ADR-912 ②-6-A theme rule base SSOT 정합 — spec-free). RangeCalendar 도 동일 primitive
 * 사용(RangeCalendar.spec = `...CalendarSpec`, 시각 동형). 자식이 있으면(`_hasChildren`)
 * shell(bg+border)만, standalone 이면 full grid.
 */

/**
 * Calendar/RangeCalendar 의 nav chevron 은 DOM(`<ChevronLeft size={16}>`)에서 **size 무관 고정
 * 16px** 이다 (Calendar.tsx:122-126). Skia glyph 도 동일 16 으로 못 박아 CSS↔Skia 대칭 유지 —
 * rule `size.fontSize` 파생(가변) 금지. TagGroup remove X 축1 과 동형(DOM 고정-크기 아이콘 컨벤션).
 *
 * `calendar_grid` (standalone — 자식 없을 때 Calendar 가 직접 그리는 nav row) 가 쓴다. 과거
 * `fontSize+2` 로 남아 sm 14 / md 16 / lg 18 로 가변했다 — **md 만 우연히 DOM 16 과 일치**하고
 * sm/lg 는 어긋남. (CalendarHeader 의 `inline_icon_text` 는 ADR-256 Phase 9 에서 삭제 — header 는
 * Button · CalendarHeading 노드.)
 */
const CALENDAR_CHEVRON_DOM_PX = 16;

const calendarGrid: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  const borderRadius = parsePxValue(
    style?.borderRadius,
    size.borderRadius as unknown as number,
  );
  const cellSize = (resolveSpecIconSize(size.iconSize) ?? 28) + 4;
  const gap = (size.gap as unknown as number) || 6;
  // (The rule's padding — 0 since 2026-10-13, as the references: `??`, not `||`.)
  const paddingX = (size.paddingX as unknown as number) ?? 8;
  const paddingY = (size.paddingY as unknown as number) ?? 8;
  const fontSize = resolveSpecFontSize(size.fontSize as string | number, 14);
  const calendarWidth = cellSize * 7 + gap * 6 + paddingX * 2;
  const ff = (style?.fontFamily as string) || fontFamily.sans;
  const dayWeight = inheritedWeight(style);

  const textColor = paint.color ?? ("{color.neutral}" as TokenRef);
  // The border is the rule's (or the document's) — none by default: the RAC starter's and S2's
  // calendar draw none (사용자 2026-10-13), and the generated sheet says `border: none`.
  const borderColor = paint.borderColor;
  const bgColor = paint.backgroundColor ?? ("{color.base}" as TokenRef);

  const headerHeight = cellSize;
  const navRowY = paddingY;
  const weekdayY = navRowY + headerHeight + gap;
  const gridStartY = weekdayY + cellSize;

  // January 2024: starts on Monday(dayOffset=1), 31 days. today=15(선택/today 표시 예시).
  const dayOffset = 1;
  const totalDays = 31;
  const today = 15;
  const totalRows = Math.ceil((totalDays + dayOffset) / 7);
  const totalHeight =
    gridStartY + totalRows * (cellSize + gap) - gap + paddingY;

  const hasChildren = !!(props as Record<string, unknown>)._hasChildren;

  const shapes: Shape[] = [
    {
      id: "bg",
      presentationRole: "background-fill",
      type: "roundRect" as const,
      x: 0,
      y: 0,
      width: hasChildren ? ("auto" as unknown as number) : calendarWidth,
      height: hasChildren ? ("auto" as unknown as number) : totalHeight,
      radius: borderRadius,
      fill: bgColor,
    },
    ...(borderColor
      ? [
          {
            type: "border" as const,
            target: "bg",
            borderWidth: parseBorderWidth(style?.borderWidth, 1),
            color: borderColor,
            radius: borderRadius,
            ...authoredBorderStyle(style),
          },
        ]
      : []),
  ];

  if (hasChildren) return shapes;

  shapes.push(
    {
      type: "icon_font" as const,
      iconName: "chevron-left",
      x: paddingX + cellSize / 2,
      y: navRowY + headerHeight / 2,
      // DOM `<ChevronLeft size={16}>` 고정 — fontSize 파생(가변) 금지 (inline_icon_text 와 동일).
      fontSize: CALENDAR_CHEVRON_DOM_PX,
      fill: textColor,
      strokeWidth: 2,
    },
    {
      type: "text" as const,
      x: paddingX + cellSize,
      y: navRowY + headerHeight / 2,
      text: (() => {
        const loc = props.calendarSystem
          ? `${props.locale || "en-US"}-u-ca-${props.calendarSystem}`
          : (props.locale as string) || "ko-KR";
        try {
          return new Intl.DateTimeFormat(loc, {
            year: "numeric",
            month: "long",
          }).format(new Date());
        } catch {
          return "2024년 1월";
        }
      })(),
      fontSize,
      fontFamily: ff,
      fontWeight: 700,
      fill: textColor,
      align: "center" as const,
      baseline: "middle" as const,
      maxWidth: calendarWidth - (paddingX + cellSize) * 2,
    },
    {
      type: "icon_font" as const,
      iconName: "chevron-right",
      x: calendarWidth - paddingX - cellSize / 2,
      y: navRowY + headerHeight / 2,
      // DOM `<ChevronRight size={16}>` 고정 — fontSize 파생(가변) 금지 (inline_icon_text 와 동일).
      fontSize: CALENDAR_CHEVRON_DOM_PX,
      fill: textColor,
      strokeWidth: 2,
    },
  );

  const effectiveLocale = props.calendarSystem
    ? `${props.locale || "en-US"}-u-ca-${props.calendarSystem}`
    : (props.locale as string) || "en-US";
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2024, 0, 7 + i); // 2024-01-07 = Sunday
    try {
      return new Intl.DateTimeFormat(effectiveLocale, {
        weekday: "short",
      }).format(d);
    } catch {
      return ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][i];
    }
  });
  for (let col = 0; col < 7; col++) {
    const cellLeft = paddingX + col * (cellSize + gap);
    shapes.push({
      type: "text" as const,
      x: cellLeft,
      y: weekdayY + cellSize / 2,
      text: weekdays[col],
      fontSize: fontSize - 2,
      fontFamily: ff,
      fontWeight: 700,
      fill: "{color.neutral-subdued}" as TokenRef,
      align: "center" as const,
      baseline: "middle" as const,
      maxWidth: cellSize,
      whiteSpace: "nowrap" as const,
    });
  }

  for (let day = 1; day <= totalDays; day++) {
    const idx = day - 1 + dayOffset;
    const row = Math.floor(idx / 7);
    const col = idx % 7;
    const cellLeft = paddingX + col * (cellSize + gap);
    const cx = cellLeft + cellSize / 2;
    const cy = gridStartY + row * (cellSize + gap) + cellSize / 2;

    shapes.push({
      type: "text" as const,
      x: cellLeft,
      y: cy,
      text: String(day),
      fontSize,
      fontFamily: ff,
      fontWeight: dayWeight,
      fill: textColor,
      align: "center" as const,
      baseline: "middle" as const,
      maxWidth: cellSize,
      whiteSpace: "nowrap" as const,
    });

    if (day === today) {
      shapes.push({
        type: "circle" as const,
        x: cx,
        y:
          cy +
          cellSize / 2 -
          CALENDAR_TODAY_DOT.bottom -
          CALENDAR_TODAY_DOT.radius,
        radius: CALENDAR_TODAY_DOT.radius,
        fill: "{color.accent}" as TokenRef,
      });
    }
  }

  return shapes;
};

/**
 * `calendar_month_grid` — Calendar compound 의 **CalendarGrid 자식** leaf(요일 헤더 7 + 날짜 셀 +
 * today dot circle). nav(월/년 + chevron)는 **CalendarHeader 자식**(`inline_icon_text`)이 담당하므로
 * 본 escape 는 nav 없이 grid 부분만 self-render — 부모 `calendar_grid`(Calendar 전체, nav 포함)와 별개.
 *
 * **ADR-912 (A/2D) CalendarGrid 발효 (replace, 2026-06-08)**: recon(6축) 으로 즉시 차단 absent 확정 —
 *   day cell 을 spec self-render(자식 NO_SPEC 차단 없음), date state = static props 자기충족
 *   (dayOffset/totalDays/todayDate, RAC CalendarState 비의존 — SliderTrack controller-free 동형).
 *   CalendarHeader 동형 standalone replace escape. circle(today dot) + 2D 절대좌표 self-positioning →
 *   generic buildCatalogShapes box+text 로 재현 불가 → replace 모드(자체 grid box 생성).
 *
 * 좌표 = CalendarGrid.spec.ts render.shapes 1:1: cellSize=iconSize+4, weekdayY=cellSize/2,
 *   gridStartY=cellSize(요일 행 바로 아래, nav 없음). day x=cellLeft(col*(cellSize+gap)),
 *   y=gridStartY+row*(cellSize+gap)+cellSize/2. today circle x=cellCenter, y=cy+cellSize/2-4, radius:3.
 * spec-free: visual rule(text/transparent fill) + props(dayOffset/totalDays/todayDate/locale) 만 읽음.
 *
 * **DOM = 부모 Calendar/RangeCalendar self-compose(독립 노드 0)**: Calendar.tsx:122-128 의
 *   `<div className="calendar-grids"><CalendarGrid offset>{(date)=><CalendarCell/>}</CalendarGrid>`
 *   가 RAC self-compose → canonical CalendarGrid 자식은 DOM drop. 발효 가치 = Skia 대칭 한정.
 */
/** The calendar model a grid record carries (`_calendarGrid` — JSON of `catalogCalendarGrid`). */
function calendarGridModel(value: unknown):
  | {
      weekdays: string[];
      rows: string[][];
      today?: [number, number];
      selected?: [number, number, string][];
      disabled?: [number, number][];
      unavailable?: [number, number][];
      invalid?: true;
    }
  | undefined {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const parsed = JSON.parse(value) as {
      weekdays?: unknown;
      rows?: unknown;
      today?: unknown;
    };
    if (!Array.isArray(parsed.weekdays) || !Array.isArray(parsed.rows))
      return undefined;
    return parsed as {
      weekdays: string[];
      rows: string[][];
      today?: [number, number];
      selected?: [number, number, string][];
      disabled?: [number, number][];
      unavailable?: [number, number][];
      invalid?: true;
    };
  } catch {
    return undefined;
  }
}

const calendarMonthGrid: SkiaPrimitiveDrawFn = ({
  props,
  size,
  paint,
  style,
}) => {
  const iconSize = resolveSpecIconSize(size.iconSize) ?? 26;
  // A column's share of the laid-out grid less the td padding (the calendar has no size — 2026-10-13:
  // its month follows its width — `catalogCalendarCellSize`, the DOM's `100cqw / 7 - 4px`); 30 at
  // the month's own width. The weekday row keeps 30.
  const widest = iconSize + 4;
  const model = calendarGridModel(props._calendarGrid);
  const columns = model?.weekdays.length || 7;
  const boxWidth = Number(props._containerWidth);
  const cellSize = boxWidth > 0 ? Math.max(0, boxWidth / columns - 4) : widest;
  // ADR-151 B1/B2 (2026-07-16): DOM 셀 박스 모델 정렬 — table `td { padding: 2px }`
  //   (CalendarCommon.css --spacing-2xs) → 셀 pitch = cellSize + 4, inter-cell gap 없음.
  //   구 코드의 sizes.gap(컨테이너 세로 gap 값) 오용은 셀 간격 6px 로 DOM(4px)과 발산.
  // ADR-345 Phase 1: the installed `{spacing.2xs}` — the active design system set's step.
  const CELL_PAD = Number(resolveToken("{spacing.2xs}" as TokenRef)) || 0;
  const cellBox = cellSize + CELL_PAD * 2;
  // (A cell narrower than its line of text is that line tall: the rows never overlap.)
  const cellHeight = calendarCellHeight(cellSize);
  const rowBox = cellHeight + CELL_PAD * 2;
  const fontSize = resolveSpecFontSize(size.fontSize as string | number, 14);
  const ff =
    ((props.style as Record<string, unknown> | undefined)
      ?.fontFamily as string) || fontFamily.sans;
  const dayWeight = inheritedWeight(style);

  const textColor = paint.color ?? ("{color.neutral}" as TokenRef);

  // 요일 헤더 행 바로 아래에서 날짜 그리드 시작 (nav 없음 — CalendarGrid.spec.ts:147-148 동형).
  const weekdayY = widest / 2;
  const gridStartY = widest;

  // ADR-256 Phase 9: the grid's weekday row and week rows from the calendar model (shared
  // `calendarModel.ts` — RAC's date arithmetic for the calendar's duration, first day and weeks).
  if (model) {
    const shapes: Shape[] = [];
    // (The weekday cell's own side padding — the sheet's `th`: a name wider than what it leaves starts there.)
    const weekdayPad = Number(resolveToken("{spacing.xs}" as TokenRef)) || 0;
    model.weekdays.forEach((weekday, col) => {
      shapes.push({
        type: "text" as const,
        x: col * cellBox + weekdayPad,
        y: weekdayY,
        text: weekday,
        fontSize,
        fontFamily: ff,
        fontWeight: 700,
        fill: "{color.neutral-subdued}" as TokenRef,
        align: "center" as const,
        baseline: "middle" as const,
        maxWidth: Math.max(1, cellBox - weekdayPad * 2),
        whiteSpace: "nowrap" as const,
        part: "weekday",
      });
    });
    const [todayRow, todayCol] =
      props.defaultToday === true && model.today ? model.today : [-1, -1];
    // ADR-309 Decision 4 — the selected cells (the calendar model — RAC's `data-selected` ·
    // `-selection-start` · `-end`), in the calendar rule's paint (`_selectedFill` … — the Builder
    // reads the rule's day-cell state tree). A range's band runs along each week row (`td::before` —
    // every run ends at a range end, a week edge or a month edge, so each is a pill), under the
    // ends' circles.
    const selection = new Map<string, string>();
    for (const [row, col, how] of model.selected ?? [])
      selection.set(`${row}:${col}`, how);
    // (RAC's invalid value — `model.invalid`: its selected cells in the rule's invalid paint.)
    const invalid = model.invalid === true;
    // ADR-344 — 선택 칸의 면 · 글자 · 오늘 표시는 한 쌍이다 (invalid 는 `negative-fill` · `on-negative`).
    const selectedText = invalid
      ? ((props._invalidText as ColorValue | undefined) ??
        ("{color.on-negative}" as TokenRef))
      : ((props._selectedText as ColorValue | undefined) ??
        ("{color.on-accent-fill}" as TokenRef));
    const selectedFill = invalid
      ? ((props._invalidFill as ColorValue | undefined) ??
        ("{color.negative-fill}" as TokenRef))
      : ((props._selectedFill as ColorValue | undefined) ??
        ("{color.accent-fill}" as TokenRef));
    const bandFill = invalid
      ? ((props._bandInvalidFill as ColorValue | undefined) ??
        ("{color.negative-subtle}" as TokenRef))
      : (props._bandFill as ColorValue | undefined);
    const bandBorder = invalid
      ? ((props._bandInvalidBorder as ColorValue | undefined) ??
        ("{color.negative}" as TokenRef))
      : (props._bandBorder as ColorValue | undefined);
    // ADR-309 — a day RAC disables (outside Min · Max) in the rule's disabled text color.
    const disabled = new Set(
      (model.disabled ?? []).map(([row, col]) => `${row}:${col}`),
    );
    const disabledText = props._disabledText as ColorValue | undefined;
    // S2 `isDateUnavailable` (부록 D.3 2단계) — RAC's `data-unavailable` days: S2 `Calendar.tsx`
    // `unavailableStyles` — a 2px round bar over half the cell (+1 each end), turned −16°, in the
    // day's text color.
    const unavailable = new Set(
      (model.unavailable ?? []).map(([row, col]) => `${row}:${col}`),
    );
    model.rows.forEach((cells, row) => {
      let runStart = -1;
      const inBand = (col: number) => {
        const how = selection.get(`${row}:${col}`);
        return how === "start" || how === "end" || how === "middle";
      };
      for (let col = 0; col <= cells.length; col++) {
        const banded = col < cells.length && !!cells[col] && inBand(col);
        if (banded && runStart < 0) runStart = col;
        if (!banded && runStart >= 0) {
          const top = gridStartY + row * rowBox + CELL_PAD;
          const id = `range-band-${row}-${runStart}`;
          shapes.push({
            id,
            type: "roundRect" as const,
            x: runStart * cellBox + CELL_PAD,
            y: top,
            width: (col - runStart) * cellBox - CELL_PAD * 2,
            height: cellHeight,
            radius: cellHeight / 2,
            fill: bandFill ?? ("{color.accent-subtle}" as TokenRef),
            part: "range",
          });
          shapes.push({
            type: "border" as const,
            target: id,
            borderWidth: 1,
            color: bandBorder ?? ("{color.focus-ring}" as TokenRef),
            radius: cellHeight / 2,
          });
          runStart = -1;
        }
      }
    });
    model.rows.forEach((cells, row) => {
      cells.forEach((day, col) => {
        if (!day) return;
        const cellLeft = col * cellBox + CELL_PAD;
        const cy = gridStartY + row * rowBox + CELL_PAD + cellHeight / 2;
        const isToday = row === todayRow && col === todayCol;
        const how = selection.get(`${row}:${col}`);
        const filled =
          how === "selected" ||
          how === "start" ||
          how === "end" ||
          how === "startEnd";
        if (filled)
          shapes.push(
            cellHeight > cellSize
              ? {
                  type: "roundRect" as const,
                  x: cellLeft,
                  y: cy - cellHeight / 2,
                  width: cellSize,
                  height: cellHeight,
                  radius: cellSize / 2,
                  fill: selectedFill,
                  part: "selected",
                }
              : {
                  type: "circle" as const,
                  x: cellLeft + cellSize / 2,
                  y: cy,
                  radius: cellSize / 2,
                  fill: selectedFill,
                  part: "selected",
                },
          );
        const dayFill = filled
          ? selectedText
          : disabled.has(`${row}:${col}`)
            ? (disabledText ?? ("{color.disabled-content}" as TokenRef))
            : textColor;
        if (unavailable.has(`${row}:${col}`)) {
          const half = cellSize / 4;
          const angle = (16 * Math.PI) / 180;
          const cx = cellLeft + cellSize / 2;
          shapes.push({
            type: "line" as const,
            x1: cx - half * Math.cos(angle),
            y1: cy + half * Math.sin(angle),
            x2: cx + half * Math.cos(angle),
            y2: cy - half * Math.sin(angle),
            stroke: dayFill,
            strokeWidth: 2,
            strokeCap: "round" as const,
          });
        }
        // (The day is centred in its cell even where it is wider than it — the DOM cell is a flex box, its
        //  text an item that runs out both sides; a text's own `center` starts such a line at its edge.)
        shapes.push({
          type: "text" as const,
          x: cellLeft - fontSize,
          y: cy,
          text: day,
          fontSize,
          fontFamily: ff,
          fontWeight: dayWeight,
          fill: dayFill,
          align: "center" as const,
          baseline: "middle" as const,
          maxWidth: cellSize + fontSize * 2,
          whiteSpace: "nowrap" as const,
          part: "day",
        });
        if (isToday)
          shapes.push({
            type: "circle" as const,
            x: cellLeft + cellSize / 2,
            y:
              cy +
              cellHeight / 2 -
              CALENDAR_TODAY_DOT.bottom -
              CALENDAR_TODAY_DOT.radius,
            radius: CALENDAR_TODAY_DOT.radius,
            part: "today",
            fill: filled
              ? invalid
                ? ((props._invalidTodayDot as ColorValue | undefined) ??
                  selectedText)
                : ((props._selectedTodayDot as ColorValue | undefined) ??
                  selectedText)
              : disabled.has(`${row}:${col}`)
                ? ((props._disabledTodayDot as ColorValue | undefined) ??
                  dayFill)
                : ("{color.accent}" as TokenRef),
          });
      });
    });
    return shapes;
  }

  const now = new Date();
  // S2 `firstDayOfWeek` / the locale's first day (Sunday = 0): the first column of the weekday
  // header and of the day rows (without a model — a bare primitive).
  const weekStart = Number(props._weekStart) || 0;
  const dayOffset =
    (props.dayOffset as number | undefined) ??
    (new Date(now.getFullYear(), now.getMonth(), 1).getDay() - weekStart + 7) %
      7;
  const totalDays =
    (props.totalDays as number | undefined) ??
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const showToday = props.defaultToday === true;
  const today = showToday
    ? ((props.todayDate as number | undefined) ?? now.getDate())
    : -1;

  const shapes: Shape[] = [];

  const effectiveLocale = props.calendarSystem
    ? `${props.locale || "en-US"}-u-ca-${props.calendarSystem}`
    : (props.locale as string) || "en-US";
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const day = (weekStart + i) % 7;
    const d = new Date(2024, 0, 7 + day); // 2024-01-07 = Sunday
    try {
      return new Intl.DateTimeFormat(effectiveLocale, {
        weekday: "short",
      }).format(d);
    } catch {
      return ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][day];
    }
  });
  for (let col = 0; col < 7; col++) {
    const cellLeft = col * cellBox + CELL_PAD;
    shapes.push({
      type: "text" as const,
      x: cellLeft,
      y: weekdayY,
      text: weekdays[col],
      fontSize,
      fontFamily: ff,
      fontWeight: 700,
      fill: "{color.neutral-subdued}" as TokenRef,
      align: "center" as const,
      baseline: "middle" as const,
      maxWidth: cellSize,
      whiteSpace: "nowrap" as const,
    });
  }

  for (let day = 1; day <= totalDays; day++) {
    const idx = day - 1 + dayOffset;
    const row = Math.floor(idx / 7);
    const col = idx % 7;
    const cellLeft = col * cellBox + CELL_PAD;
    const cx = cellLeft + cellSize / 2;
    const cy = gridStartY + row * rowBox + CELL_PAD + cellHeight / 2;

    shapes.push({
      type: "text" as const,
      x: cellLeft,
      y: cy,
      text: String(day),
      fontSize,
      fontFamily: ff,
      fontWeight: dayWeight,
      fill: textColor,
      align: "center" as const,
      baseline: "middle" as const,
      maxWidth: cellSize,
      whiteSpace: "nowrap" as const,
    });

    if (day === today) {
      shapes.push({
        type: "circle" as const,
        x: cx,
        y:
          cy +
          cellHeight / 2 -
          CALENDAR_TODAY_DOT.bottom -
          CALENDAR_TODAY_DOT.radius,
        radius: CALENDAR_TODAY_DOT.radius,
        fill: "{color.accent}" as TokenRef,
      });
    }
  }

  return shapes;
};

/**
 * `datefield_trigger` — DatePicker/DateRangePicker 의 입력 trigger field(input box + display
 * text + 후행 calendar icon). box+text+icon 복합 → `"replace"` 모드(box+text 대체).
 *
 * 값/좌표식은 `buildDatePickerShapes`(DatePicker.spec.ts) 재사용 — display text 는 props 의
 * value/startDate·endDate/placeholder 에서 조립(DatePicker = value, DateRangePicker = range).
 * 자식이 있으면(`_hasChildren`) `null` — 상자 (작성한 배경 · 테두리) 는 base shell 이 그린다. DateRangePicker 는 기본 폭 320.
 * spec-free: buildDatePickerShapes 는 props.style/sizeEntry(size) 만 읽어 spec VariantSpec 미참조.
 */
const datefieldTrigger: SkiaPrimitiveDrawFn = ({ props, size }) => {
  if ((props as Record<string, unknown>)._hasChildren) return null;

  const locale = (props.locale as string) || "en-US";
  const isRange =
    props.startDate !== undefined ||
    props.endDate !== undefined ||
    props._dateRange === true;

  let displayText: string;
  let hasValue: boolean;
  let defaultContainerWidth: number;
  if (isRange) {
    if (props.startDate && props.endDate) {
      displayText = `${props.startDate} – ${props.endDate}`;
      hasValue = true;
    } else {
      // range placeholder = "single – single" (DateRangePicker.spec buildRangePlaceholder 동형,
      // 파일-로컬 helper 재export 대신 공개 buildDatePlaceholder 로 인라인 조립).
      const single = buildDatePlaceholder(locale);
      displayText = (props.placeholder as string) || `${single} – ${single}`;
      hasValue = false;
    }
    defaultContainerWidth = 320;
  } else {
    displayText =
      (props.value as string) ||
      (props.placeholder as string) ||
      buildDatePlaceholder(locale);
    hasValue = !!props.value;
    defaultContainerWidth = 200;
  }

  // sizeEntry 는 DATE_PICKER_SIZES(spec 공유 sizes) 에서 size 이름으로 조회 — ctx.size 의
  // calendar 류 base 가 아니라 date-picker 전용 height/padding/iconSize 가 필요하기 때문.
  const sizeName = (props.size as string) || "M";
  const sizeEntry =
    (DATE_PICKER_SIZES as Record<string, Record<string, unknown>>)[sizeName] ??
    (DATE_PICKER_SIZES as Record<string, Record<string, unknown>>).M ??
    (size as unknown as Record<string, unknown>);

  return buildDatePickerShapes({
    props: props as unknown as Record<string, unknown>,
    sizeEntry,
    displayText,
    hasValue,
    defaultContainerWidth,
  });
};

/**
 * `datefield_segments` — DateField/TimeField/DatePicker/DateRangePicker 의 **입력 영역 자식**
 * (DateInput leaf): input box + border + 세그먼트 placeholder text(+picker 일 때 후행 calendar
 * icon). box+border+text(+icon) 복합 → `"replace"` 모드(box+text 대체).
 *
 * **datefield_trigger 와 구분**: datefield_trigger 는 **부모 DatePicker/DateRangePicker 가 그리는
 * trigger field 전체** (자식 없을 때, buildDatePickerShapes 재사용). datefield_segments 는 **자식
 * DateInput element 자신** 이 그리는 입력 box+segment placeholder. 부모가 `_hasChildren` 으로 자식
 * DateInput 에 위임하면(datefield_trigger 가 `[]` 반환) DateInput 자식이 본 escape 로 그린다.
 *
 * spec-free: DateInput.spec.ts:218-331 render.shapes 의 4-parent 분기(`_parentTag`) 를 이식.
 * props 의 `_parentTag`/`_granularity`/`_hourCycle`/`_locale`/`_containerWidth` + visual rule
 * (variant text/border/fill) 만 읽음 — spec VariantSpec 미참조. controller(RAC DateFieldState) 비의존
 * (static placeholder text, CalendarGrid 동형).
 */
const datefieldSegments: SkiaPrimitiveDrawFn = ({ props, size, paint }) => {
  const p = props as Record<string, unknown>;
  const style = (p.style as Record<string, unknown> | undefined) ?? undefined;

  const sizeName = (p.size as string) || "M";
  const parentTag = (p._parentTag as string) || "DateField";
  const granularity =
    (p._granularity as string) ||
    (parentTag === "TimeField" ? "minute" : "day");
  const hourCycle = p._hourCycle as number | undefined;
  const locale = (p._locale as string) || "en-US";

  const DF_HEIGHT: Record<string, number> = {
    XS: 20,
    S: 22,
    M: 30,
    L: 42,
    XL: 54,
  };
  const DF_PADDING_X: Record<string, number> = {
    XS: 4,
    S: 8,
    M: 12,
    L: 16,
    XL: 24,
  };
  const DF_RADIUS: Record<string, number> = {
    XS: 4,
    S: 6,
    M: 8,
    L: 10,
    XL: 12,
  };

  const inputHeight = DF_HEIGHT[sizeName] ?? DF_HEIGHT.M;
  const paddingX = DF_PADDING_X[sizeName] ?? DF_PADDING_X.M;
  const borderRadius = DF_RADIUS[sizeName] ?? DF_RADIUS.M;
  const fontSize = resolveSpecFontSize(
    (style?.fontSize as string | number | undefined) ??
      (size.fontSize as string | number | undefined),
    14,
  );
  const containerWidth =
    (typeof p._containerWidth === "number" && (p._containerWidth as number)) ||
    (typeof style?.width === "number" && (style.width as number)) ||
    200;

  const borderColor = paint.borderColor ?? ("{color.border}" as TokenRef);
  const bgColor = paint.backgroundColor ?? ("{color.layer-2}" as TokenRef);
  const textColor = paint.color ?? ("{color.neutral}" as TokenRef);
  const ff = (style?.fontFamily as string | undefined) || fontFamily.sans;

  // segment text 세로 정렬: element.props.style.verticalAlign(Style 패널 Typography Vertical
  //   Align) 우선, 미지정 시 기본 "middle". specShapeConverter 가 node.text.verticalAlign 로
  //   전달 → nodeRendererText computeDrawY 가 `(node.height-textHeight)/2` 진짜 세로 중앙.
  //   CalendarHeader inline_icon_text 동형(2026-07-02 전수조사) — y:0+baseline:"middle" 은
  //   computeDrawY hasExplicitBottomPadding fallback 으로도 중앙 근사되지만, verticalAlign 을
  //   명시 전달해야 Style 패널 Vertical Align 편집이 Skia 에 반영(패널↔Skia 동기화).
  const textVerticalAlign =
    (style?.verticalAlign as "top" | "middle" | "bottom" | undefined) ??
    "middle";

  // 세그먼트 placeholder text — buildDateInputDisplayText 단일 소스 (datePickerShapes).
  //   layout 의 콘텐츠 폭 측정(calculateContentWidth dateinput 분기)이 동일 함수를 써서
  //   box 폭(layout)과 그려지는 텍스트(여기)가 어긋나지 않게 통일.
  //   (ADR-253: a range picker's start · end are DateInput nodes of their own — one date each.)
  const displayText = buildDateInputDisplayText({
    parentTag: parentTag === "DateRangePicker" ? "DatePicker" : parentTag,
    granularity,
    hourCycle,
    locale,
  });

  // RAC 세그먼트 run (Canvas executor 가 레이아웃과 같은 측정으로 준 `_segmentRuns`): 세그먼트마다
  //   자기 위치에 그린다 — 편집 세그먼트는 owner `[data-placeholder]` 색, literal 은 field 색.
  //   run 이 없으면 (측정기 없는 소비자) 근사 placeholder 문자열 하나로 그린다.
  const runs = Array.isArray(p._segmentRuns)
    ? (p._segmentRuns as Array<{
        text: string;
        x: number;
        editable: boolean;
        placeholder?: boolean;
      }>)
    : undefined;
  const placeholderFill =
    (p._segmentPlaceholderFill as ColorValue | undefined) ?? textColor;
  const placeholderItalic = p._segmentPlaceholderItalic === true;
  const segmentTexts = (x: number): Shape[] =>
    (runs?.length
      ? runs
      : [{ text: displayText, x, editable: false, placeholder: undefined }]
    ).map((run) => {
      // (ADR-309: a segment showing the value is the field's text — not the placeholder paint.)
      const empty = run.editable && run.placeholder !== false;
      return {
        type: "text" as const,
        x: run.x,
        y: 0,
        text: run.text,
        fontSize,
        fontFamily: ff,
        fontWeight: 400,
        fill: empty ? placeholderFill : textColor,
        ...(empty && placeholderItalic ? { fontStyle: "italic" as const } : {}),
        align: "left" as const,
        baseline: "middle" as const,
        verticalAlign: textVerticalAlign,
        whiteSpace: "nowrap" as const,
        part: run.editable ? "segment" : "literal",
      };
    });

  // ADR-253: DateInput 은 어느 부모 안에서든 자기 노드 값으로 상자를 그린다 (DateInput 원본의 instance).
  //   DatePicker 의 DateInput 은 상자이고, DateRangePicker 의 start · end 는 template 이 상자를 지운 자리다
  //   (투명 배경 · 테두리 0 — Group 이 상자를 그린다).
  // 단독 field 의 상자 = 노드 자신의 상자: 레이아웃 높이와 catalog 모서리 · 테두리 두께 (DOM DateInput 의
  //   padding + line-height · `var(--border-radius)`). 측정기 없는 소비자만 크기 표 폴백.
  const boxHeight =
    (typeof p._containerHeight === "number" &&
      (p._containerHeight as number) > 0 &&
      (p._containerHeight as number)) ||
    inputHeight;
  const boxRadius =
    typeof p._boxRadius === "number" ? (p._boxRadius as number) : borderRadius;
  const boxBorderWidth =
    typeof p._boxBorderWidth === "number" ? (p._boxBorderWidth as number) : 1;

  return [
    {
      id: "input-bg",
      presentationRole: "background-fill",
      type: "roundRect" as const,
      x: 0,
      y: 0,
      width: containerWidth,
      height: boxHeight,
      radius: boxRadius,
      fill: bgColor,
    },
    ...(boxBorderWidth > 0
      ? [
          {
            type: "border" as const,
            target: "input-bg",
            borderWidth: boxBorderWidth,
            color: borderColor,
            radius: boxRadius,
            ...authoredBorderStyle(style),
          },
        ]
      : []),
    ...segmentTexts(paddingX),
  ];
};

/**
 * `value_fill_arc` — 원형 진행률의 value 비례 호 (append 모드, ProgressCircle).
 *
 * track arc(buildCatalogShapes box 위 — 단, ProgressCircle 은 box 대신 arc track 을
 * 별도 그려야 함 → 본 primitive 가 track + indicator 둘 다 그린다, replace 가 아니라
 * append 지만 track box 가 무의미하므로 자체 track arc 포함).
 * - `props.value`(0~100) → `sweepAngle = value%×360` indicator arc.
 * - `props.isIndeterminate` → 270° 정적 호.
 * - `props._hasChildren` → 자식이 담당 → `[]`.
 *
 * 색: track = `visual.fill.default.base`(neutral-subtle) / indicator = `visual.fillBar` → `{color.accent}`.
 */
const valueFillArc: SkiaPrimitiveDrawFn = ({
  props,
  size,
  visual,
  paint,
  style,
}) => {
  if ((props as Record<string, unknown>)._hasChildren) return [];

  // (The largest circle in the laid-out content box, in its middle — `ProgressCircle.tsx` `cqw`/`cqh`.)
  const laid = props as Record<string, unknown>;
  const [top = 0, right = 0, bottom = 0, left = 0] = (laid._contentInset ??
    []) as number[];
  const boxWidth = Number(laid._containerWidth) - left - right;
  const boxHeight = Number(laid._containerHeight) - top - bottom;
  const isLaid = Number.isFinite(boxWidth) && Number.isFinite(boxHeight);
  if (isLaid && !(boxWidth > 0 && boxHeight > 0)) return [];
  const diameter = isLaid
    ? Math.min(boxWidth, boxHeight)
    : (typeof size.width === "number" ? size.width : 0) ||
      (typeof size.height === "number" ? size.height : 0) ||
      32;
  // (S2 S 2 · M 3 · L 4 — rule `indicator.strokeWidth`; a flat `strokeWidth` is the caller's own.)
  const strokeWidth =
    typeof size.strokeWidth === "number"
      ? size.strokeWidth
      : (size.indicator?.strokeWidth ?? 3);
  const outerRadius = diameter / 2;
  const cx = isLaid ? left + boxWidth / 2 : outerRadius;
  const cy = isLaid ? top + boxHeight / 2 : outerRadius;
  const trackRadius = outerRadius - strokeWidth / 2;

  // staticColor(over background, §2-F 2026-08-21): S2 1.8.0 `ProgressCircle` (2026-10-10) — track =
  //   static 색 0.17 (`transparent-overlay-300`) / indicator = 0.94 (`-900`). 사용자
  //   style.backgroundColor/color 가 항상 우선. α 는 DOM `ProgressCircle.tsx` 와 같은 `S2_STATIC_OVERLAY_ALPHA`.
  const staticArc =
    props.staticColor === "white"
      ? "#ffffff"
      : props.staticColor === "black"
        ? "#000000"
        : undefined;
  const trackColor =
    paint.backgroundColor ?? ("{color.neutral-subtle}" as TokenRef);
  const trackAlpha =
    staticArc != null && style?.backgroundColor == null
      ? S2_STATIC_OVERLAY_ALPHA[300]
      : undefined;
  const indicatorAlpha =
    staticArc != null ? S2_STATIC_OVERLAY_ALPHA[900] : undefined;
  // (S2 strokes a fixed color — the component has no words for an authored `color` to paint.)
  const indicatorColor =
    staticArc ?? visual?.fillBar ?? ("{color.accent}" as TokenRef);

  const shapes: Shape[] = [
    {
      presentationRole: "background-fill",
      type: "arc",
      x: cx,
      y: cy,
      radius: trackRadius,
      startAngle: 0,
      sweepAngle: 360,
      strokeWidth,
      stroke: trackColor,
      ...(trackAlpha != null ? { strokeAlpha: trackAlpha } : {}),
      strokeCap: "butt",
      part: "track",
    },
  ];

  if (props.isIndeterminate) {
    shapes.push({
      type: "arc",
      x: cx,
      y: cy,
      radius: trackRadius,
      startAngle: -90,
      sweepAngle: 270,
      strokeWidth,
      stroke: indicatorColor,
      ...(indicatorAlpha != null ? { strokeAlpha: indicatorAlpha } : {}),
      strokeCap: "round",
    });
  } else {
    // (value-min)/(max-min) 정규화 — DOM ProgressCircle.tsx 와 동일 공식
    //   (형제 대칭 §1-3, 2026-08-21 — 구 0-100 하드코딩 해소). span<=0 방어는 0 비율.
    const p = props as Record<string, unknown>;
    const min = typeof p.minValue === "number" ? p.minValue : 0;
    const max = typeof p.maxValue === "number" ? p.maxValue : 100;
    const span = max - min;
    const raw = typeof props.value === "number" ? props.value : 0;
    const clamped = Math.max(min, Math.min(max, raw));
    const fraction = span > 0 ? (clamped - min) / span : 0;
    if (fraction > 0) {
      shapes.push({
        type: "arc",
        x: cx,
        y: cy,
        radius: trackRadius,
        startAngle: -90,
        sweepAngle: fraction * 360,
        strokeWidth,
        stroke: indicatorColor,
        ...(indicatorAlpha != null ? { strokeAlpha: indicatorAlpha } : {}),
        strokeCap: "round",
      });
    }
  }
  return namePart(shapes, "value", 1);
};

/**
 * `leading_icon` — 텍스트 좌측 아이콘 (DisclosureHeader chevron 등, ADR-912 (B+icon), append 모드).
 *
 * base box+text(buildCatalogShapes 가 그림) **위에** 좌측 leading icon glyph 를 덧그린다. text 는
 * buildCatalogShapes 가 `size.iconSize` 존재 시 `iconSize + gap` 만큼 우측 shift 하므로 본 module 은
 * icon 만 그린다(text 미생성 — 중복 방지). icon_font(중앙 고정 단일 glyph)와 달리 **좌측 paddingX
 * 기준 배치** — generic leading-icon 채널.
 *
 * 데이터 분기(컴포넌트 식별 없음 — ADR-142 §3):
 * - `visual.leadingIcon` 미정의 → `[]`(leading icon 없는 일반 box+text 는 본 module 미적용).
 * - icon glyph 크기 = `size.iconSize`(rule, size 별). 미정의 시 fontSize 기반 fallback.
 * - x = paddingX(buildCatalogShapes 와 동일 기준: style.paddingLeft ?? size.paddingX ?? 0) + iconSize/2.
 * - y = size.height/2(box 수직 중앙 — base text baseline:"middle" 과 정렬). height 0 이면 fontSize 기반.
 * - color = visual.leadingIcon.color → visual.text fallback.
 */
const leadingIcon: SkiaPrimitiveDrawFn = ({
  props,
  size,
  visual,
  paint,
  style,
}) => {
  const li = visual?.leadingIcon;
  if (!li) return [];

  // ADR-912 R1 후속 (TreeItem catalog cutover): TreeItem chevron 은 자식 TreeItem 이
  //   있을 때만 표시한다. buildSpecNodeData 가 `_hasTreeChildren`(boolean)을 주입 —
  //   명시적 false 면 chevron skip(leaf TreeItem). 미주입(undefined, 예 DisclosureHeader)
  //   은 기존대로 항상 표시(데이터 분기 — 컴포넌트별 if 아님, ADR-142 §3).
  if (props._hasTreeChildren === false) return [];

  const fontSize = resolveSpecFontSize(
    (style?.fontSize as string | number | undefined) ?? size.fontSize,
    14,
  );
  // 좌측 슬롯 게이팅(2026-08-21): 이름/크기 판정은 buildCatalogShapes 의 text shift 와
  //   **같은 helper**(resolveLeadingSlot) 로 한다 — 갈리면 "폭은 밀렸는데 아이콘이 없다"
  //   (또는 반대) 가 된다. avatar 가 이긴 항목은 `leading_avatar` 가 그리므로 여기선 미생성.
  const slot = resolveLeadingSlot(visual, props, size, fontSize);
  if (slot?.kind !== "icon") return [];
  const resolvedName = slot.name;
  const iconSize = slot.size;
  const paddingX =
    parsePxValue(
      (style?.paddingLeft ?? style?.paddingRight ?? style?.padding) as
        string | number | undefined,
      size.paddingX ?? 0,
    ) + resolveTreeIndent(props, size); // TreeItem depth 들여쓰기 (text 와 동일 helper)
  const height =
    typeof size.height === "number" && size.height > 0
      ? size.height
      : fontSize + 16; // height 미지정 시 fontSize + paddingY*2(8*2) 가정
  const iconColor =
    (style?.color as string | undefined) ??
    li.color ??
    paint.color ??
    ("{color.neutral-subdued}" as TokenRef);

  // ADR-912 Disclosure 버그 수정 (2026-06-10): chevron 류 leadingIcon 은 isExpanded
  //   상태에 따라 방향 전환. RAC 공식 CSS 는 `&[data-expanded] svg { rotate: 90deg }`
  //   (chevron-right → 90° = ⌄) 인데 Skia 는 transient rotate 미지원이라 glyph 자체를
  //   chevron-down(expanded)/chevron-right(collapsed)로 바꾼다. isExpanded 는 부모
  //   Disclosure 에서 buildSpecNodeData(resolveDisclosureHeaderParent)가 전파. chevron 류가
  //   아닌 leadingIcon(다른 컴포넌트)은 li.name 그대로 — 데이터 분기(컴포넌트 식별 없음).
  const isChevron =
    resolvedName === "chevron-right" || resolvedName === "chevron-down";
  const iconName =
    isChevron && props.isExpanded === true ? "chevron-down" : resolvedName;

  return [
    {
      type: "icon_font",
      iconName,
      x: paddingX + iconSize / 2,
      y: height / 2,
      fontSize: iconSize,
      fill: iconColor,
      strokeWidth: (props.strokeWidth as number | undefined) ?? 2,
    },
  ];
};

/**
 * `leading_avatar` — 텍스트 좌측 **원형 이미지** 슬롯 (Tag chip 아바타, 2026-08-21, append 모드).
 *
 * `leading_icon` 과 같은 좌측 슬롯·같은 배치 규칙(paddingX 기준, 세로 중앙)이고 표현만 다르다
 * (glyph → 이미지). 슬롯 판정은 `resolveLeadingSlot` 단일 helper — avatar 가 이긴 항목에서만
 * 그리고, 그 결정은 buildCatalogShapes 의 text shift 와 같은 값을 쓴다.
 *
 * **circle bg 를 먼저 그린다**: Skia 이미지는 비동기 로드(specShapeConverter 가 캐시 미스 시
 * 로딩 트리거)라 첫 프레임엔 이미지가 없다. 원 배경이 없으면 chip 좌측이 잠깐 비어 보이고
 * URL 이 잘못된 항목은 영구히 빈 자리로 남는다 — DOM `<img>` 의 빈 영역과 대응하는 자리표시.
 * `avatar` primitive(내부 leaf, replace)와 달리 이니셜 텍스트는 두지 않는다(chip 안 원은
 * 16px 라 2글자가 들어가지 않는다).
 */
const leadingAvatar: SkiaPrimitiveDrawFn = ({
  props,
  size,
  visual,
  paint,
  style,
}) => {
  if (!visual?.leadingAvatar) return [];
  const fontSize = resolveSpecFontSize(
    (style?.fontSize as string | number | undefined) ?? size.fontSize,
    14,
  );
  const slot = resolveLeadingSlot(visual, props, size, fontSize);
  if (slot?.kind !== "avatar") return [];

  const paddingX = parsePxValue(
    (style?.paddingLeft ?? style?.paddingRight ?? style?.padding) as
      string | number | undefined,
    size.paddingX ?? 0,
  );
  const height =
    typeof size.height === "number" && size.height > 0
      ? size.height
      : fontSize + 16;
  const diameter = slot.size;
  const radius = diameter / 2;
  const top = Math.round((height - diameter) / 2);

  return [
    {
      id: "avatar-bg",
      type: "circle" as const,
      x: paddingX + radius,
      y: top + radius,
      radius,
      fill:
        slot.fallbackFill ??
        paint.borderColor ??
        ("{color.neutral-subtle}" as TokenRef),
    },
    {
      type: "image" as const,
      x: paddingX,
      y: top,
      width: diameter,
      height: diameter,
      src: slot.src,
      radius,
    },
  ];
};

/**
 * `status_light` — 상태 표시 dot(circle) + 라벨 text. escape(append 모드).
 *
 * **ADR-912 진로 1번 StatusLight proof slice (2026-06-06)**: catalog 등록 시 buildCatalogShapes
 *   box+text 는 circle 미지원 → spec.render.shapes(StatusLight.spec.ts:362-425)의 dot circle +
 *   text 로직을 escape 로 이전(spec 의존 0 — seam 제거). 기존 `dot` primitive(`props.isDot` gate,
 *   Checkbox/Radio 전용 + text 미렌더)와 별개 — 회귀 위험 0.
 *
 *   dot 색 = visual.fill.default.base(variant status 색), text 색 = visual.text. dotSize/gap/height
 *   는 ctx.size(rule sizes). DOM(StatusLight.tsx) 인라인 style 과 시각 대칭.
 */
const statusLight: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  const dotSize = size.indicator?.dotSize ?? 10;
  const dotRadius = dotSize / 2;
  const gap = typeof size.gap === "number" ? size.gap : 8;
  // (The row is its text line — S2 sets no height (ADR-295 후속 B3): the laid-out box.)
  const laidOut = Number((props as Record<string, unknown>)._containerHeight);
  const h =
    laidOut > 0
      ? laidOut
      : typeof size.height === "number" && size.height > 0
        ? size.height
        : 24;
  // (Where the flex box lays the label and the dot before it — `flexWordsPlace`.)
  const words = (props as Record<string, unknown>)._flexWords as
    { x: number; dot?: { x: number; y: number } } | undefined;
  const dotLeft = words?.dot?.x ?? 0;
  const centerY = words?.dot ? words.dot.y + dotRadius : h / 2;

  const dotColor =
    paint.backgroundColor ?? ("{color.neutral-subdued}" as TokenRef);
  const textColor = paint.color ?? ("{color.neutral}" as TokenRef);

  const shapes: Shape[] = [
    // 상태 표시 dot (수직 중앙 정렬)
    {
      id: "dot",
      presentationRole: "background-fill",
      type: "circle" as const,
      x: dotLeft + dotRadius,
      y: centerY,
      radius: dotRadius,
      fill: dotColor,
    },
  ];

  // 자식 보유(미래 확장) 시 dot 만 — 라벨은 자식이 담당.
  if ((props as Record<string, unknown>)._hasChildren) return shapes;

  const text = props.children;
  if (text) {
    const fontSize = resolveSpecFontSize(
      (style?.fontSize as string | number | undefined) ?? size.fontSize,
      14,
    );
    const fwRaw = style?.fontWeight;
    const fw =
      fwRaw != null
        ? typeof fwRaw === "number"
          ? fwRaw
          : parseInt(String(fwRaw), 10) || 400
        : 400;
    const ff = (style?.fontFamily as string) || fontFamily.sans;

    shapes.push({
      type: "text" as const,
      x: words?.x ?? dotSize + gap,
      y: centerY,
      text: text as string,
      fontSize,
      fontFamily: ff,
      fontWeight: fw,
      fill: textColor,
      align: "left" as const,
      baseline: "middle" as const,
    });
  }

  return shapes;
};

/**
 * `avatar` — 사용자 아바타 circle bg + (image | initials text). escape(replace 모드).
 *
 * **ADR-912 진로 1번 Avatar proof slice (2026-06-06)**: catalog 등록 시 buildCatalogShapes 는
 *   roundRect+border+text 만 그린다 — circle 은 roundRect(full)로 근사 가능하나 **image fill 미지원**
 *   → 구 spec.render.shapes(Avatar.spec.ts, 2026-06-16 삭제)의 circle bg + image|initials 로직을
 *   escape 로 이전(spec 의존 0 — seam 제거). circle 이 전체 shape 라 base box 무의미 → **replace** 모드.
 *
 *   circle bg 색 = style.backgroundColor → visual.fill.default.base(rule "default" variant), text 색 =
 *   style.color → visual.text. 지름 = size.height(rule sizes). image shape 는 specShapeConverter.ts:1006
 *   가 렌더(fit "cover"). DOM(Avatar.tsx) 인라인 style 과 시각 대칭.
 */
const avatar: SkiaPrimitiveDrawFn = ({ props, size, paint, style }) => {
  // The laid-out box when the consumer passes it (a slot chip resizes the avatar), else the size.
  const box = props as {
    _containerWidth?: unknown;
    _containerHeight?: unknown;
  };
  const isLaid =
    typeof box._containerWidth === "number" &&
    typeof box._containerHeight === "number";
  const diameter = isLaid
    ? Math.min(Number(box._containerWidth), Number(box._containerHeight))
    : typeof size.height === "number"
      ? size.height
      : 32;
  // The whole laid-out box under the rule's corner (`full` — a circle while square, else a pill), with
  //   the border the author gave it.
  const own = props.style as Record<string, unknown> | undefined;
  const width = isLaid ? Number(box._containerWidth) : diameter;
  const height = isLaid ? Number(box._containerHeight) : diameter;
  const borderWidth =
    paint.borderColor && own?.borderStyle !== "none"
      ? parseBorderWidth(own?.borderWidth, 0)
      : 0;
  const corner =
    own?.borderRadius === undefined
      ? Math.min(width, height) / 2
      : parsePxValue(own.borderRadius as string, 0);
  const bgColor =
    paint.backgroundColor ?? ("{color.neutral-subtle}" as TokenRef);

  const shapes: Shape[] = [
    {
      id: "bg",
      presentationRole: "background-fill",
      type: "roundRect" as const,
      x: 0,
      y: 0,
      width,
      height,
      radius: corner,
      fill: bgColor,
    },
    ...(borderWidth > 0
      ? [
          {
            type: "border" as const,
            target: "bg",
            borderWidth,
            color: paint.borderColor!,
            radius: corner,
            ...authoredBorderStyle(own),
          },
        ]
      : []),
  ];
  // S2 `isOverBackground`: a solid outline in the background color outside the circle — 1px, 2px
  // at numeric size 64 (S2 `imageStyles` `isLarge`); `lh` uses one line's actual height.
  // The DOM's `outline` (`Avatar.tsx`) is drawn last, over
  // the image or the initials it does not touch. A box border lies inside its edge, so the ring's box
  // is the avatar's plus the whole outline.
  const sourceSize = props.size;
  const large =
    typeof sourceSize === "number"
      ? sourceSize >= 64
      : typeof sourceSize === "string" && sourceSize.endsWith("lh")
        ? Number(props._avatarLineHeight) > 64
        : diameter >= 64;
  const outline = props.isOverBackground === true ? (large ? 2 : 1) : 0;
  const withOutline = (list: Shape[]): Shape[] =>
    outline
      ? [
          ...list,
          {
            id: "ring",
            type: "roundRect" as const,
            x: -outline,
            y: -outline,
            width: width + outline * 2,
            height: height + outline * 2,
            radius: corner && corner + outline,
            fill: "transparent",
          },
          {
            type: "border" as const,
            target: "ring",
            borderWidth: outline,
            color: "{color.base}" as TokenRef,
            radius: corner && corner + outline,
          },
        ]
      : list;

  // 자식 보유(미래 확장) 시 shell(circle bg)만 — 내용은 자식이 담당.
  if ((props as Record<string, unknown>)._hasChildren)
    return withOutline(shapes);

  // 이미지가 있으면 image shape (specShapeConverter 가 fit cover 로 원 안에 채움)
  if (props.src) {
    shapes.push({
      type: "image" as const,
      x: borderWidth,
      y: borderWidth,
      width: width - borderWidth * 2,
      height: height - borderWidth * 2,
      src: props.src as string,
      radius: Math.max(0, corner - borderWidth),
    });
    return withOutline(shapes);
  }

  // 이니셜 텍스트 (src 없을 때) — initials || alt 첫 2글자 || "?"
  const text =
    (props.initials as string | undefined) ||
    (props.alt as string | undefined)?.slice(0, 2).toUpperCase() ||
    "?";
  const fontSize = resolveSpecFontSize(
    (style?.fontSize as string | number | undefined) ?? size.fontSize,
    14,
  );
  const fwRaw = style?.fontWeight;
  const fw =
    fwRaw != null
      ? typeof fwRaw === "number"
        ? fwRaw
        : parseInt(String(fwRaw), 10) || 500
      : 500;
  const ff = (style?.fontFamily as string) || fontFamily.sans;
  const textColor = paint.color ?? ("{color.neutral}" as TokenRef);

  // x=0/y=0 + align:center/baseline:middle → 컨테이너 전체 기준 정중앙 (text 의 x 는 중심이 아니라 왼쪽
  // 오프셋이다). 작성한 정렬 (`_wordsAt` — DOM 의 flex 상자가 span 을 놓는 자리) 이 있으면 그 변에 붙는다.
  const at = props._wordsAt as { x: number; y: number } | undefined;
  shapes.push({
    type: "text" as const,
    x: 0,
    y: 0,
    text,
    fontSize,
    fontFamily: ff,
    fontWeight: fw,
    fill: textColor,
    align: at?.x === 0 ? "left" : at?.x === 1 ? "right" : "center",
    ...(at?.y === 0
      ? { baseline: "top" as const }
      : {
          baseline: "middle" as const,
          ...(at?.y === 1 ? { verticalAlign: "bottom" as const } : {}),
        }),
  });

  return withOutline(shapes);
};

/** skiaPrimitive 키 → draw module. binding.skiaPrimitive 가 이 키를 가리킨다. */

// ─── ADR-194 chart_scene ────────────────────────────────────────────────────

/**
 * `chart_scene` — 차트 Skia consumer (replace).
 *
 * **기하를 여기서 만들지 않는다.** `computeChartScene`(../chart) 이 낸 좌표를 Shape 로
 * 옮기기만 한다 — DOM 의 `Chart.tsx` 도 같은 scene 의 같은 숫자를 `<svg>` 로 옮긴다.
 * 두 파일이 각자 좌표를 계산하면 그 차이는 단위 테스트가 아니라 화면에서만 보인다.
 *
 * **색은 TokenRef 로 싣는다**: scene 은 팔레트 **인덱스** 만 들고 있고, 여기서 rule 의
 * `chart.series[i]` TokenRef 를 Shape 의 `fill`/`stroke` 에 그대로 넣는다. hex 로 미리
 * 풀면 dark 전환 때 Skia 만 옛 색으로 남는다 — converter(`colorValueToFloat32`)가
 * theme 과 함께 푸는 것이 대칭 경로다.
 *
 * ctx 에 데이터 채널이 없으므로(`SkiaPrimitiveDrawFn` 은 props/size/visual/paint/style)
 * 행과 rule chart 채널은 scene-node 층이 `_chartRows` / `_chartRule` 로 주입한다
 * (`buildSpecNodeData` 의 `_containerWidth` 주입과 같은 자리, ADR-194 R8).
 */
/** ADR-210 표시 설정 키 — DOM `Chart.tsx` destructure 와 같은 8개. */
const CHART_PRESENTATION_KEYS = [
  "dataMode",
  "valueFields",
  "seriesConfig",
  "valueFormat",
  "valueLocale",
  "valueFractionDigits",
  "valueCurrency",
  "valuePercentUnit",
  // ADR-211 — 표시 예산 4 키 (breakdown §2.6 결선 inventory · Skia allowlist 단계).
  "budgetOverflow",
  "budgetAggregate",
  "budgetAxis",
  "budgetOthersLabel",
  // ADR-216 — 시간축 3 키 (breakdown §2.5 결선 inventory · Skia allowlist 단계).
  "dimensionScale",
  "dimensionFormat",
  "dimensionLabelFormat",
  // ADR-217 — 기준선 (DOM `Chart.tsx` 도 같은 키를 통과시킨다).
  "referenceLines",
  // ADR-327 Phase 2 — 선택 기본값 (선택 밖 neutral) · 그 key 를 읽는 원천의 행 key (resolver 가 싣는다 — DOM 과 같은 key).
  "selectionMode",
  "defaultSelectedKeys",
  "dataKeys",
  // ADR-341 Phase 4 — what the data fields say of folding (a refused cell · aggregate).
  "dataFieldRules",
  // ADR-327 Phase 2-d — 숨김 기본값 (숨긴 범례 항목은 격자에서 빠지고 범례에 흐리게 남는다).
  "defaultHiddenSeries",
] as const;

function pickChartPresentationProps(
  props: Record<string, unknown>,
): Partial<ChartProps> {
  const out: Record<string, unknown> = {};
  for (const key of CHART_PRESENTATION_KEYS) {
    if (props[key] !== undefined) out[key] = props[key];
  }
  return out as Partial<ChartProps>;
}

const chartScene: SkiaPrimitiveDrawFn = ({
  props: given,
  size,
  paint,
  style,
}) => {
  const props = chartFacetProps(given);
  const channel = props._chartRule as ChartRuleChannel | undefined;
  const width = parsePxValue(
    props._containerWidth,
    parsePxValue(style?.width, 0),
  );
  const height = parsePxValue(
    props._containerHeight,
    typeof size.height === "number" ? size.height : 0,
  );
  const metrics = resolveChartMetrics(
    channel,
    style,
    props.palette as string | undefined,
  );

  const rows = Array.isArray(props._chartRows)
    ? (props._chartRows as ChartRow[])
    : Array.isArray(props.data)
      ? (props.data as ChartRow[])
      : [];

  // ADR-352 Phase 2 — 안내문 줄 (DOM 과 같은 자리 · 같은 글자).
  // (ADR-352 Phase 7 — 데이터가 없는 차트의 자리 모양: 로딩 중인 Skeleton 안 · 연결도 표본도 없는 차트. 안내문 · 도구가 없다.)
  const file = props._chartFile as
    { index: ChartLargeIndex } | { text: string } | undefined;
  const vacant =
    props._chartSkeleton === true
      ? {}
      : !file && chartUnconnected(props, rows)
        ? { text: CHART_UNCONNECTED_TEXT }
        : null;
  const hint = vacant
    ? null
    : chartHint(
        props as Pick<ChartProps, "hintText">,
        { width, height },
        metrics,
      );
  const chartProps: ChartProps = {
    chartType:
      (props.chartType as ChartType | undefined) ??
      CHART_DEFAULT_PROPS.chartType,
    dimension:
      (props.dimension as string | undefined) ?? CHART_DEFAULT_PROPS.dimension,
    metric: (props.metric as string | undefined) ?? CHART_DEFAULT_PROPS.metric,
    // ADR-312 — 빈 글자는 「Series 해제」 (명시), 없음은 「기본 열 이름」 — 둘을 합치지 않는다.
    ...(typeof props.color === "string" ? { color: props.color } : {}),
    orientation:
      (props.orientation as ChartOrientation | undefined) ??
      CHART_DEFAULT_PROPS.orientation,
    stackType:
      (props.stackType as ChartStackType | undefined) ??
      CHART_DEFAULT_PROPS.stackType,
    curve: (props.curve as ChartCurve | undefined) ?? CHART_DEFAULT_PROPS.curve,
    showDots:
      (props.showDots as boolean | undefined) ?? CHART_DEFAULT_PROPS.showDots,
    showValueLabels:
      (props.showValueLabels as boolean | undefined) ??
      CHART_DEFAULT_PROPS.showValueLabels,
    colorBy:
      (props.colorBy as ChartColorBy | undefined) ??
      CHART_DEFAULT_PROPS.colorBy,
    innerRadius:
      (props.innerRadius as number | undefined) ??
      CHART_DEFAULT_PROPS.innerRadius,
    gridType:
      (props.gridType as PolarGridType | undefined) ??
      CHART_DEFAULT_PROPS.gridType,
    showSpokes:
      (props.showSpokes as boolean | undefined) ??
      CHART_DEFAULT_PROPS.showSpokes,
    gridRings:
      (props.gridRings as number | undefined) ?? CHART_DEFAULT_PROPS.gridRings,
    fillGrid:
      (props.fillGrid as boolean | undefined) ?? CHART_DEFAULT_PROPS.fillGrid,
    fillArea:
      (props.fillArea as boolean | undefined) ?? CHART_DEFAULT_PROPS.fillArea,
    startAngle:
      (props.startAngle as number | undefined) ??
      CHART_DEFAULT_PROPS.startAngle,
    endAngle:
      (props.endAngle as number | undefined) ?? CHART_DEFAULT_PROPS.endAngle,
    labelKey:
      (props.labelKey as ChartProps["labelKey"] | undefined) ??
      CHART_DEFAULT_PROPS.labelKey,
    showTotal:
      (props.showTotal as boolean | undefined) ?? CHART_DEFAULT_PROPS.showTotal,
    // 툴팁은 hover(D1) 라 Preview/Publish 소유다 — 캔버스는 정적이므로 히트
    //   기하를 계산할 이유가 없다. 마크는 이 값과 무관하다 (parity 유지).
    showTooltip: false,
    showAxis:
      (props.showAxis as boolean | undefined) ?? CHART_DEFAULT_PROPS.showAxis,
    gridLine:
      (props.gridLine as ChartGridLine | undefined) ??
      CHART_DEFAULT_PROPS.gridLine,
    showLegend:
      (props.showLegend as boolean | undefined) ??
      CHART_DEFAULT_PROPS.showLegend,
    legendPosition:
      (props.legendPosition as ChartLegendPosition | undefined) ??
      CHART_DEFAULT_PROPS.legendPosition,
    // ADR-210 표시 설정 8키 + ADR-211 예산 4키. 미설정은 싣지 않는다 (specs 가 group/auto 로 읽는다).
    //   검증은 `resolveChartPresentation` 이 하므로 여기서는 값을 그대로 넘긴다.
    ...pickChartPresentationProps(props),
    // ADR-306 — family 종류의 역할 · 옵션 (DOM 과 같은 목록 `CHART_FAMILY_PROP_KEYS`).
    ...pickChartFamilyProps(props),
  };
  // (ADR-352 Phase 3 — 구간 도구 줄 · 개요 손잡이의 정지한 모양은 Canvas 만 그린다: DOM 은 같은 자리에 RAC 요소다.)
  // (ADR-352 Phase 4 — 데이터 파일: 줄인 원행을 그린다. 아직 · 끝내 없으면 그 까닭만 — 표본으로 대신하지 않는다.)
  const box = hint?.size ?? { width, height };
  const scene = (vacant ? <T>(own: T) => own : withRangeControlMarks)(
    vacant
      ? computeChartSkeletonScene(chartProps, box, metrics, vacant.text)
      : !file
        ? computeChartScene(chartProps, rows, box, metrics)
        : "index" in file
          ? computeLargeChartScene(chartProps, file.index, box, metrics)
          : chartEmptyScene(
              chartFrame(box, metrics).size,
              chartFrame(box, metrics).outer,
              file.text,
            ),
    // (작성한 툴팁 값 — 상세 고정 버튼의 자리를 DOM 과 같게 비운다. 위의 scene 은 hover 가 없어 끈 값이다.)
    {
      ...chartProps,
      showTooltip:
        (props.showTooltip as boolean | undefined) ??
        CHART_DEFAULT_PROPS.showTooltip,
    },
    withChartPropMetrics(metrics, chartProps),
  );

  // ADR-215 — 팔레트 선택 (DOM 은 `data-palette` 로 같은 배열의 CSS 블록을 고른다).
  const palette = resolveChartPalette(
    channel,
    typeof props.palette === "string" ? props.palette : undefined,
  );
  const seriesToken = (index: number): TokenRef => {
    // ADR-211 others 범주 — 시리즈 팔레트가 아니라 `chart.others` 토큰 (DOM 은 `--chart-others`).
    if (index === CHART_OTHERS_COLOR_INDEX)
      return (channel?.others ?? CHART_OTHERS_FALLBACK_TOKEN) as TokenRef;
    const tone = chartToneOfColor(index);
    if (tone) return chartPaintToken(channel, tone) as TokenRef;
    if (palette.length === 0) return "{color.accent}" as TokenRef;
    return palette[index % palette.length] as TokenRef;
  };
  const axisToken = (channel?.axis ?? "{color.neutral-subdued}") as TokenRef;
  const gridToken = (channel?.grid ?? "{color.border}") as TokenRef;
  // ADR-217 — 기준선 (DOM 은 `--chart-reference`).
  const referenceToken = (channel?.reference ??
    CHART_REFERENCE_FALLBACK_TOKEN) as TokenRef;
  const textToken = (paint.color ?? "{color.neutral}") as TokenRef;
  // ADR-306 — paint 역할 (DOM 은 `--chart-paint-<role>`).
  const paintToken = (role: ChartPaintRole): TokenRef =>
    chartPaintToken(channel, role) as TokenRef;

  const shapes: Shape[] = [];

  // 컨테이너 box — replace 라 buildCatalogShapes 의 box 가 없다. DOM 은 같은 값을
  //   `.react-aria-Chart` 의 background/border 로 그린다.
  shapes.push({
    id: "chart-bg",
    presentationRole: "background-fill",
    type: "roundRect",
    x: 0,
    y: 0,
    width: "auto",
    height: "auto" as unknown as number,
    radius: parsePxValue(
      style?.borderRadius,
      typeof size.borderRadius === "number" ? size.borderRadius : 6,
    ),
    fill: (paint.backgroundColor ?? "{color.transparent}") as TokenRef,
  });
  const borderWidth = parseBorderWidth(style?.borderWidth, 1);
  if (borderWidth > 0 && paint.borderColor) {
    shapes.push({
      type: "border",
      target: "chart-bg",
      borderWidth,
      color: paint.borderColor as TokenRef,
      ...authoredBorderStyle(style),
    });
  }

  // (그림 대신 적는 글자는 문서의 말로 — DOM 은 방문자의 말이다. ADR-352 Phase 7.)
  const say = props._chartStateText as ((text: string) => string) | undefined;
  const pushText = (given: TextMark): void => {
    const mark =
      say && given.role === "empty"
        ? { ...given, text: say(given.text) }
        : given;
    // 회전은 `rotate` (범주 X 축 글자 — 2단계 D2b) 만, 나머지는 수평.
    //   `as Shape` 캐스팅을 쓰지 않는다: 초안이 필드명을 `content` 로 잘못 써도 캐스팅이
    //   타입 오류를 삼켜 **텍스트가 통째로 안 그려지는** 상태로 통과했다 (2026-09-08,
    //   parity 테스트의 type-check 가 잡음). 필드는 `text` 다.
    // 앵커 변환은 `toSkiaTextGeometry` 한 곳이 한다 — DOM 의 점 앵커와 Skia 의 문단 박스는
    //   의미가 달라서 좌표를 그대로 넘기면 중앙 정렬 레이블이 전부 상자 한가운데로 몰린다.
    // fontScale 은 DOM 의 `em` 과 같은 뜻 — 기준 글자 크기의 배율이다. 앵커 계산도
    //   같은 크기를 봐야 중앙 정렬이 어긋나지 않는다.
    const markFontSize = r2(metrics.fontSize * (mark.fontScale ?? 1));
    const geometry = toSkiaTextGeometry(mark, markFontSize);
    shapes.push({
      type: "text",
      x: geometry.x,
      y: mark.y,
      text: mark.text,
      fontSize: markFontSize,
      // (A mark of no weight is the svg's — the page's, as the DOM's `<text>` inherits it.)
      fontWeight: mark.weight ?? inheritedWeight(style),
      fontFamily: (style?.fontFamily as string) || fontFamily.sans,
      // 값 레이블·범례는 본문 전경색, tick/empty 는 축 보조색 (DOM ROLE_FILL 동형).
      fill:
        mark.fillSeries !== undefined
          ? seriesToken(mark.fillSeries)
          : mark.paint !== undefined
            ? paintToken(mark.paint)
            : mark.role === "reference"
              ? referenceToken
              : mark.role === "legend" || mark.role === "value"
                ? textToken
                : axisToken,
      // 칠 위 글자 — 그 칠 토큰을 넘기면 변환기가 해석한 색에서 검정 · 흰색을 고른다 (`chartInkIsWhite`,
      //   DOM 은 같은 식의 CSS 상대 색 — `ink.ts`).
      ...(mark.inkOn !== undefined || mark.inkOnPaint !== undefined
        ? {
            inkOn:
              mark.inkOn !== undefined
                ? seriesToken(mark.inkOn)
                : paintToken(mark.inkOnPaint!),
            ...(mark.inkAlpha !== undefined ? { inkAlpha: mark.inkAlpha } : {}),
            // 칠 아래 바탕 — 칸 아래 화면 색 (`_inkBase` — composition root 가 Chart 작성 칠 · rule 바탕 ·
            //   조상 바탕을 합성한 값), 없으면 Chart 상자 바탕. 반투명 칠은 그 위에 합성한 색으로 판정한다.
            ...(typeof props._inkBase === "string"
              ? { inkBase: props._inkBase }
              : paint.backgroundColor
                ? { inkBase: paint.backgroundColor as TokenRef }
                : {}),
          }
        : {}),
      align: geometry.align,
      ...(geometry.maxWidth !== undefined
        ? { maxWidth: geometry.maxWidth }
        : {}),
      // 돌린 눈금 글자 (2단계 D2b) — 앵커 점 (DOM `rotate(angle x y)` 의 점) 에서 돈다.
      ...(mark.angle
        ? { rotate: { angle: mark.angle, x: mark.x, y: mark.y } }
        : {}),
      baseline:
        mark.baseline === "top"
          ? "hanging"
          : mark.baseline === "bottom"
            ? "bottom"
            : "middle",
      absoluteY: true,
    });
  };

  // 번짐 한 벌 (5단계 D5b — `glowBlur` · `glowX` · `glowY` · `glowOpacity`, DOM `ChartGlowDefs` 와 같은 값).
  const glow = chartGlow(props as Partial<ChartProps>);
  const glowPad = chartGlowPad(glow);
  /** stop 이 든 색 (팔레트 자리 · 역할) 까지 옮긴다 — 없으면 표식의 색이다. DOM `AreaGradient` 와 같은 우선순위. */
  const gradientOf = (
    given: PathFillGradient,
  ): NonNullable<PathShape["fillGradient"]> => ({
    ...(given.shape ? { shape: given.shape } : {}),
    x1: given.x1,
    y1: given.y1,
    x2: given.x2,
    y2: given.y2,
    stops: given.stops.map((stop) => ({
      offset: stop.offset,
      alpha: stop.opacity,
      ...(stop.paint !== undefined
        ? { color: paintToken(stop.paint) }
        : stop.series !== undefined
          ? { color: seriesToken(stop.series) }
          : {}),
    })),
  });
  const pushMark = (mark: Mark): void => {
    switch (mark.kind) {
      case "rect":
        // 막대 gradient (2026-11-29) — rect shape 는 gradient 가 없어 같은 상자의 path 로 그린다 (면과 같은
        //   linear gradient shader). 불투명도는 stop 의 값 (`fillAlpha` 1).
        //   무늬 · 번짐 · 모서리도 path 만 받는다 (rect shape 는 읽지 않아 Canvas 에서만 빠졌다 — ADR-352 Phase 7-B).
        if (mark.fillGradient || mark.fillPattern || mark.glow || mark.radius) {
          shapes.push({
            type: "path",
            d: barRectPath(mark.x, mark.y, mark.w, mark.h, mark.radius),
            x: 0,
            y: 0,
            // 번짐은 상자 밖으로 번진다 (Gaussian 3σ) — 노드 extent (컬링 · damage) 를 그만큼 넓힌다.
            width: mark.x + mark.w + (mark.glow ? glowPad : 0),
            height: mark.y + mark.h + (mark.glow ? glowPad : 0),
            ...(mark.fillPattern ? { fillPattern: mark.fillPattern } : {}),
            ...(mark.glow ? { glow } : {}),
            fill:
              mark.fillPaint !== undefined
                ? paintToken(mark.fillPaint)
                : seriesToken(mark.seriesIndex),
            fillAlpha: mark.fillGradient ? 1 : (mark.fillOpacity ?? 1),
            ...(mark.fillGradient
              ? { fillGradient: gradientOf(mark.fillGradient) }
              : {}),
          } satisfies PathShape);
          return;
        }
        shapes.push({
          type: "rect",
          x: mark.x,
          y: mark.y,
          width: mark.w,
          height: mark.h,
          fill:
            mark.fillPaint !== undefined
              ? paintToken(mark.fillPaint)
              : seriesToken(mark.seriesIndex),
          ...(mark.fillOpacity !== undefined
            ? { fillAlpha: mark.fillOpacity }
            : {}),
        });
        return;
      case "path": {
        const shape: PathShape = {
          type: "path",
          d: mark.d,
          x: 0,
          y: 0,
          width: mark.bbox.x + mark.bbox.w + (mark.glow ? glowPad : 0),
          height: mark.bbox.y + mark.bbox.h + (mark.glow ? glowPad : 0),
          ...(mark.fillPattern ? { fillPattern: mark.fillPattern } : {}),
          ...(mark.glow ? { glow } : {}),
          // ADR-217 — 마크가 불투명도를 실으면 (산점도 1) 그대로, 아니면 현행 0.85 (DOM 과 같은 기본값).
          //   gradient 를 실은 면 (2026-11-29) 은 stop 의 불투명도로 채운다 (`fillAlpha` 1).
          ...(mark.fillSeries !== undefined
            ? {
                fill: seriesToken(mark.fillSeries),
                fillAlpha: mark.fillGradient ? 1 : (mark.fillOpacity ?? 0.85),
              }
            : {}),
          // 격자·축 path (ADR-207 극좌표) 는 시리즈 팔레트가 아니라 축 토큰을 쓴다
          //   — `LineMark.role` 과 같은 규약이라 DOM 쪽과 색이 갈리지 않는다.
          ...(mark.fillRole !== undefined
            ? {
                fill: mark.fillRole === "grid" ? gridToken : axisToken,
                fillAlpha: 0.35,
              }
            : {}),
          ...(mark.role !== undefined
            ? {
                // 기준선 path (radar 원 — 7차 2번) 는 기준선 토큰 (`LineMark` 와 같다).
                stroke:
                  mark.role === "grid"
                    ? gridToken
                    : mark.role === "reference"
                      ? referenceToken
                      : axisToken,
                strokeWidth: mark.strokeWidth ?? 1,
              }
            : {}),
          ...(mark.strokeSeries !== undefined
            ? {
                stroke: seriesToken(mark.strokeSeries),
                strokeWidth: mark.strokeWidth ?? metrics.strokeWidth,
              }
            : {}),
          // ADR-306 — paint 역할 칠 · 선 (불투명도 미지정 1 — DOM 과 같은 기본값).
          ...(mark.fillPaint !== undefined
            ? {
                fill: paintToken(mark.fillPaint),
                fillAlpha: mark.fillGradient ? 1 : (mark.fillOpacity ?? 1),
              }
            : {}),
          ...(mark.strokePaint !== undefined
            ? {
                stroke: paintToken(mark.strokePaint),
                strokeWidth: mark.strokeWidth ?? metrics.strokeWidth,
              }
            : {}),
          // 선 gradient (5단계 D5c — 선 색에 stop 의 불투명도, DOM `stroke="url(#…)"` 와 같은 두 점).
          ...(mark.strokeGradient &&
          (mark.strokeSeries !== undefined || mark.strokePaint !== undefined)
            ? {
                strokeGradient: gradientOf(mark.strokeGradient),
              }
            : {}),
          // 끝 흐림 (ADR-352 Phase 1-C — DOM 은 같은 두 점 · 같은 stop 의 mask). 채움 · 선 shape 둘 다 싣는다.
          ...(mark.fade
            ? {
                fade: {
                  x1: mark.fade.x1,
                  y1: mark.fade.y1,
                  x2: mark.fade.x2,
                  y2: mark.fade.y2,
                  stops: mark.fade.stops.map((stop) => ({
                    offset: stop.offset,
                    alpha: stop.opacity,
                  })),
                },
              }
            : {}),
          // 선 불투명도 (점 고리 0.5 — DOM `stroke-opacity` 와 같은 값).
          ...(mark.strokeOpacity !== undefined
            ? { strokeAlpha: mark.strokeOpacity }
            : {}),
          // ADR-306 Phase 6 — 파선 · 자르기 상자 (DOM `renderMark` 와 같은 값).
          ...(mark.dash ? { strokeDasharray: [...mark.dash] } : {}),
          ...(mark.clip
            ? {
                clip: {
                  x: mark.clip.x,
                  y: mark.clip.y,
                  width: mark.clip.w,
                  height: mark.clip.h,
                },
              }
            : {}),
          strokeCap: mark.strokeCap ?? "round",
          strokeJoin: "round",
          ...(mark.fillRule ? { fillRule: mark.fillRule } : {}),
          ...(mark.fillGradient
            ? {
                fillGradient: gradientOf(mark.fillGradient),
              }
            : {}),
        };
        // 면의 위 경계선 (`strokeD`) — 채우기 shape 와 선 shape 둘로 낸다 (DOM 은 Recharts 가 면 path 와
        //   위 곡선을 따로 그린다). 닫힌 `d` 를 그으면 옅은 바닥 · 옆 변에 선이 남는다.
        if (mark.strokeD !== undefined && shape.stroke !== undefined) {
          const {
            stroke,
            strokeWidth,
            strokeDasharray,
            strokeGradient,
            fill: _fill,
            fillAlpha: _fillAlpha,
            fillGradient: _fillGradient,
            fillRule: _fillRule,
            fillPattern: _fillPattern,
            ...frame
          } = shape;
          // 번짐은 면의 위 경계선만 (DOM 은 Recharts 면의 위 곡선에 `drop-shadow`) — 채우기 shape 에서 뺀다.
          const {
            stroke: _stroke,
            strokeWidth: _strokeWidth,
            strokeDasharray: _dash,
            strokeGradient: _strokeGradient,
            glow: _glow,
            ...fillOnly
          } = shape;
          shapes.push(fillOnly, {
            ...frame,
            d: mark.strokeD,
            stroke,
            ...(strokeWidth !== undefined ? { strokeWidth } : {}),
            ...(strokeDasharray ? { strokeDasharray } : {}),
            ...(strokeGradient ? { strokeGradient } : {}),
          });
          return;
        }
        shapes.push(shape);
        return;
      }
      case "line":
        shapes.push({
          type: "line",
          x1: mark.x1,
          y1: mark.y1,
          x2: mark.x2,
          y2: mark.y2,
          stroke:
            mark.paint !== undefined
              ? paintToken(mark.paint)
              : mark.role === "grid"
                ? gridToken
                : mark.role === "reference"
                  ? referenceToken
                  : axisToken,
          strokeWidth: mark.width ?? 1,
          ...(mark.opacity !== undefined ? { strokeAlpha: mark.opacity } : {}),
          // ADR-306 — 굵은 선 (게이지 눈금 · 덤벨 연결선) 의 끝 모양은 DOM 과 같은 round.
          ...(mark.width !== undefined ? { strokeCap: "round" as const } : {}),
          // ADR-217 — 기준선 파선 (DOM `stroke-dasharray` 와 같은 배열).
          ...(mark.dash ? { strokeDasharray: [...mark.dash] } : {}),
          // 격자 끝 흐림 (ADR-352 Phase 1-C — DOM 은 같은 두 점 · 같은 stop 의 선 gradient).
          ...(mark.fade
            ? {
                fade: {
                  x1: mark.fade.x1,
                  y1: mark.fade.y1,
                  x2: mark.fade.x2,
                  y2: mark.fade.y2,
                  stops: mark.fade.stops.map((stop) => ({
                    offset: stop.offset,
                    alpha: stop.opacity,
                  })),
                },
              }
            : {}),
        });
        return;
      case "text":
        pushText(mark);
        return;
    }
  };

  // 그리는 순서는 DOM `renderChartScene` 과 같다 — grid → 마크 → 축선/tick → 범례.
  //   순서가 갈리면 겹치는 자리에서만 두 화면이 달라진다.
  //   (부품 이름은 SVG 미리보기의 가이드가 읽는다 — `ShapeBase.part`.)
  let from = shapes.length;
  for (const axis of scene.axes) for (const line of axis.grid) pushMark(line);
  namePart(shapes, "grid", from);
  from = shapes.length;
  for (const mark of scene.marks) pushMark(mark);
  namePart(shapes, "mark", from);
  from = shapes.length;
  for (const axis of scene.axes) {
    if (axis.line) pushMark(axis.line);
    for (const mark of axis.tickMarks ?? []) pushMark(mark);
    for (const tick of axis.ticks) pushText(tick);
  }
  namePart(shapes, "axis", from);
  from = shapes.length;
  if (scene.legend) {
    for (const item of scene.legend.items) {
      pushMark(item.swatch);
      pushText(item.text);
      if (item.value) pushText(item.value);
      item.bar?.forEach(pushMark);
    }
    if (scene.legend.overflow) pushText(scene.legend.overflow.text);
  }
  namePart(shapes, "legend", from);
  if (hint) pushText(hint.mark);

  return shapes;
};

export const SKIA_PRIMITIVES: Readonly<Record<string, SkiaPrimitiveDrawFn>> = {
  icon_font: iconFont,
  dot,
  // ADR-194: 차트 (replace — scene 전체를 자체 생성, box+text 대체).
  chart_scene: chartScene,
  // ADR-912 Pattern B (TableRow catalog cutover): 행 하단 구분선(append, y=rowHeight).
  table_row_divider: tableRowDivider,
  // ADR-912 projection 3 cutover (TabList): 하단/우측 구분선(append, table_row_divider 동형).
  tablist_divider: tablistDivider,
  // ADR-912 projection 3 cutover (Tab): 선택 시 accent 인디케이터 막대(append, 조건부).
  // ADR-912 projection 3 cutover (Breadcrumb): label + separator(replace, 위치 누적).
  breadcrumb_crumb: breadcrumbCrumb,
  // ADR-912 collection sub-part cutover (GridListItem): 카드 box+label+description(replace).
  gridlist_card: gridListCard,
  // ADR-912 collection sub-part cutover (ListBoxItem): row selection bg+icon+label+desc+check(replace).
  listbox_item: listBoxItem,
  checkbox,
  radio,
  switch_toggle: switchToggle,
  // ADR-912 collection sub-part cutover (SliderThumb): circle 핸들 + border(replace, radio 동형).
  slider_thumb: sliderThumb,
  // ADR-258 Phase 2: the Color controls' parts (replace — the gradient · handle is the whole look).
  color_area_fill: colorAreaFill,
  color_slider_track: colorSliderTrack,
  color_wheel_track: colorWheelTrack,
  color_thumb: colorThumb,
  color_swatch: colorSwatch,
  // ADR-142 Inc3 overlays (append 모드 — SKIA_PRIMITIVE_MODES 참조)
  // ADR-166 Phase 4: dialog_shadow / popover_shadow 제거 (catalog boxShadow 단일 채널)
  overlay_backdrop: overlayBackdrop,
  // ADR-912 단계 5 (1b) date escape (replace 모드 — box+text 대체)
  calendar_grid: calendarGrid,
  // ADR-912 (A/2D) CalendarGrid 자식 발효 (replace — nav 없는 grid + today circle, calendar_grid 부모와 별개)
  calendar_month_grid: calendarMonthGrid,
  datefield_trigger: datefieldTrigger,
  datefield_segments: datefieldSegments,
  // ADR-912 선행-2 value-fill escape: value_fill_arc = replace (자체 track arc + indicator arc —
  //   ProgressCircle, box 무의미). (ProgressBar · Meter · Slider 의 채움은 ADR-256 Phase 7 부터 노드.)
  value_fill_arc: valueFillArc,
  // ADR-912 진로 1번 internal leaf escape (append 모드 — placeholder+heading+description)
  // ADR-912 진로 1번 internal leaf escape (append 모드 — dot circle + label text)
  status_light: statusLight,
  // ADR-912 진로 1번 internal leaf escape (replace 모드 — circle bg + image|initials)
  avatar,
  // ADR-912 (B+icon) leading icon escape (append 모드 — 좌측 chevron, base text 위)
  leading_icon: leadingIcon,
  // 좌측 슬롯 이미지 표현 (append 모드 — Tag chip 아바타, 2026-08-21)
  leading_avatar: leadingAvatar,
  // 행 맨 앞 선택 체크박스 (append 모드 — Tree/컬렉션 행, 2026-08-21)
};

/** draw module 합성 모드. dispatch(buildSpecNodeData) + composeCatalogShapes 가 분기에 사용. */
export type SkiaPrimitiveMode = "replace" | "prepend" | "append";

/**
 * draw module 의 합성 모드.
 * - `"replace"`(기본): 출력이 box+text 를 **대체**한다(기존 6 leaf primitive — indicator 만 렌더).
 * - `"prepend"`: 출력이 buildCatalogShapes(box+text) 출력 **앞**(아래 레이어)에 합성된다 —
 *   backdrop(전체화면 rect). ADR-166 Phase 4 이후 shadow 계열은 이 모드를 쓰지 않는다
 *   (그림자는 primitive 가 아니라 catalog `boxShadow` → Skia effect 로 나간다).
 * - `"append"`: 출력이 box+text 출력 **뒤**(위 레이어)에 합성된다 — arrow(line).
 *
 * 미등록 키는 `"replace"` 로 간주(기존 호환).
 */
/**
 * Primitives that draw a mark inside the node's box (a dot, an arc, a checkbox) — the box itself (an
 * authored fill · border) is the consumer's to paint, never the mark's color.
 */
const MARK_PRIMITIVES: ReadonlySet<string> = new Set([
  "checkbox",
  "radio",
  "switch_toggle",
  "status_light",
  "value_fill_arc",
]);

export function isSkiaMarkPrimitive(key: string | undefined): boolean {
  return key !== undefined && MARK_PRIMITIVES.has(key);
}

const SKIA_PRIMITIVE_MODES: Readonly<Record<string, SkiaPrimitiveMode>> = {
  // ADR-194: chart_scene 은 컨테이너 box 부터 축·마크·범례까지 scene 전체를 자체 생성
  //   (좌표가 절대 배치라 buildCatalogShapes 의 box+center-text 가정과 충돌) → replace.
  //   미등록=replace 지만 의도 명시.
  chart_scene: "replace",
  // ADR-912 Pattern B: table_row_divider 는 bg box(buildCatalogShapes) 아래쪽 경계 line → append.
  table_row_divider: "append",
  // ADR-912 projection 3: tablist_divider 는 transparent shell 아래쪽/우측 경계 line → append.
  tablist_divider: "append",
  // ADR-912 projection 3: breadcrumb_crumb 은 label+separator 위치 누적 자체 생성 → replace
  //   (buildCatalogShapes single-text 좌측 고정 가정과 충돌).
  breadcrumb_crumb: "replace",
  // ADR-912 collection sub-part: gridlist_card 는 카드 box+label+description 전체 자체 생성
  //   (2-line top-aligned → buildCatalogShapes box-center 가정과 충돌) → replace.
  gridlist_card: "replace",
  // ADR-912 collection sub-part: listbox_item 은 selection bg+icon+label+desc+check multi-slot
  //   전체 자체 생성(buildCatalogShapes box+single-text 로 재현 불가) → replace.
  listbox_item: "replace",
  overlay_backdrop: "prepend",
  // S2 ColorSwatchPicker's selection `div` over the swatch box (2026-11-18).
  color_swatch: "append",
  // (value_fill_arc 는 자체 track+indicator arc 라 box+text 대체 → replace(기본, 미등록).)
  // ADR-912 SliderThumb: slider_thumb 는 circle 핸들이 전체 외형 → base box 무의미 → replace
  //   (avatar/radio 동형). 미등록=replace 지만 의도 명시.
  slider_thumb: "replace",
  // ADR-912 진로 1번: status_light 는 dot+text 자체 생성, box 무의미 → replace.
  //   rule fill base 는 dot 색(variant status). base box 로 칠하면 box 전체가 status 색 →
  //   DOM(dot 만 색) 과 비대칭. replace 로 base box 미생성, escape 가 dot circle + text 만 그림.
  status_light: "replace",
  // ADR-912 진로 1번: avatar 는 circle bg + image|initials 자체 생성, base roundRect box 무의미
  //   (circle 이 전체 외형) → replace. 미등록=replace 지만 의도 명시.
  avatar: "replace",
  // ADR-912 (B+icon): leading_icon 은 base box+text 위 좌측 chevron → append.
  //   text 는 buildCatalogShapes 가 iconSize 만큼 우측 shift, 본 module 은 icon 만 그림.
  leading_icon: "append",
  // 좌측 슬롯 이미지(2026-08-21): leading_icon 과 같은 합성 규칙 — base box+text 위 원+이미지.
  //   text 는 buildCatalogShapes 가 avatar 지름 + gap 만큼 우측 shift(동일 helper 판정).
  leading_avatar: "append",
  // ADR-912 (A/2D): calendar_month_grid 는 weekday + day cell 2D self-positioning + today circle 자체 생성,
  //   box+text 대체 → replace. 절대 좌표 grid 라 buildCatalogShapes box(y:0,height:auto)와 어긋남.
  calendar_month_grid: "replace",
  // ADR-912 deletion-risk(date): datefield_segments 는 input box + border + 세그먼트 placeholder text
  //   (+picker icon) 자체 생성, box+text 대체 → replace. DateInput.spec render.shapes 의 4-parent 분기
  //   이식. datefield_trigger(부모 picker 가 그리는 trigger field, 자식 없을 때)와 별개 — 자식 DateInput
  //   element 자신이 그림.
  datefield_segments: "replace",
};

export function getSkiaPrimitive(
  key: string | undefined,
): SkiaPrimitiveDrawFn | undefined {
  return key ? SKIA_PRIMITIVES[key] : undefined;
}

/** draw module 합성 모드. 미등록/미지정 키는 "replace"(box+text 대체, 기존 호환). */
export function getSkiaPrimitiveMode(
  key: string | undefined,
): SkiaPrimitiveMode {
  return (key && SKIA_PRIMITIVE_MODES[key]) || "replace";
}

export interface SkiaPresentationMaterializationContext {
  readonly ancestorTypes?: readonly string[];
  readonly hasGenericBackground?: boolean;
  readonly hasChildren?: boolean;
}

type PresentationFillCapability = (
  props: Readonly<Record<string, unknown>>,
  context: SkiaPresentationMaterializationContext,
) => boolean;

const PRESENTATION_FILL_CAPABILITIES: Readonly<
  Record<string, PresentationFillCapability>
> = {
  avatar: () => true,
  calendar_grid: () => true,
  checkbox: () => true,
  datefield_segments: (_props, context) =>
    !context.ancestorTypes?.some(
      (type) => type === "DatePicker" || type === "DateRangePicker",
    ),
  datefield_trigger: (_props, context) => context.hasChildren !== true,
  dot: (props) => props.isDot === true,
  gridlist_card: () => true,
  listbox_item: () => true,
  status_light: () => true,
  value_fill_arc: (_props, context) => context.hasChildren !== true,
};

/**
 * ADR-187 fill pilot owner gate.
 *
 * prepend/append primitive는 generic background box를 유지하는 renderer에서만 가능하다.
 * replace primitive는 실제 background-fill role을 내는 capability만 허용한다. `dot`이
 * 적용되지 않는 경우에는 primitive가 null을 반환하므로 generic background 계약을 확인한다.
 */
export function canMaterializeSkiaPresentationFill(
  primitiveBinding: string | readonly string[] | undefined,
  props: Readonly<Record<string, unknown>>,
  context: SkiaPresentationMaterializationContext = {},
): boolean {
  const keys = primitiveBinding
    ? Array.isArray(primitiveBinding)
      ? primitiveBinding
      : [primitiveBinding]
    : [];

  let needsGenericBackground = keys.length === 0;
  for (const key of keys) {
    if (getSkiaPrimitiveMode(key) !== "replace") {
      needsGenericBackground = true;
      continue;
    }
    if (key === "dot" && props.isDot !== true) {
      needsGenericBackground = true;
      continue;
    }
    return PRESENTATION_FILL_CAPABILITIES[key]?.(props, context) ?? false;
  }
  return !needsGenericBackground || context.hasGenericBackground === true;
}
