import type { StickyConstraints } from "../../../../../../../packages/shared/src/catalog/runtime/engineTypes";
import type { ChartMarkPattern } from "@composition/rendering";
import type { EmbindEnumEntity, Image as SkImage } from "canvaskit-wasm";
import type { ClipPathShape } from "../styleConversion/styleConverter";
import type { SideWidths } from "../styleConversion/borderGeometry";
import type {
  DropShadowEffect,
  EffectStyle,
  FillStyle,
  MaskImageStyle,
  TextShadow,
} from "./types";

export interface PartialBorderData {
  sides: { top?: boolean; right?: boolean; bottom?: boolean; left?: boolean };
  strokeColor: Float32Array;
  strokeWidth: number;
  strokeDasharray?: number[];
  borderRadius: [number, number, number, number];
}

/** ADR-299 — one run of a range-formatted text (`[start, end)` in `text.content`). */
export interface SkiaTextRun {
  start: number;
  end: number;
  fontWeight?: number;
  /** 0 normal · 1 italic · 2 oblique (`text.fontStyle`). */
  fontStyle?: number;
  fontSize?: number;
  color?: Float32Array;
  /** The run's own decoration bits (`parseTextDecoration`); 0 = none. */
  decoration?: number;
  /**
   * An inline box behind the run (a TokenInput's token chip — S2 체크리스트 §4.1 TokenField Phase 3):
   * `inset` (padding + border, each side) is a zero-height placeholder at each end (`addInlineEdge`, as
   * the layout measure), the box spans the font's content area + the border.
   */
  chip?: {
    inset: number;
    borderWidth: number;
    radius: number;
    fill?: Float32Array;
    stroke?: Float32Array;
  };
}

export interface SkiaNodeData {
  type:
    | "box"
    | "text"
    | "image"
    | "container"
    | "line"
    | "arc"
    | "icon_path"
    | "path"
    | "partial_border";
  elementId?: string;
  /**
   * ADR-311 — the part of its node this draws (`ShapeBase.part`, carried over as it is): an
   * illustration's guides find a chart's series or a calendar's day by it. The Canvas never reads it.
   */
  part?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /**
   * The height the node's own box paints (fill · border · shadow) when it is less than its layout
   * box — a tree item's column holds its child items, and the item's element in the DOM is its row
   * alone. Bounds, clip and children keep `height`.
   */
  paintHeight?: number;
  visible: boolean;
  effects?: EffectStyle[];
  blendMode?: string;
  box?: {
    fillColor: Float32Array;
    fill?: FillStyle;
    /**
     * Drawn where it lies, not on the page's device px grid (`renderBox` — `paintGrid.ts`): a
     * window on a pattern that runs on through its neighbours' (a Gantt's off-day hatch, one tile
     * down the body — each row's piece rounded on its own broke the stripes at every row line,
     * 수리 검증 2026-12-24). Its clip box is what stands on the grid.
     */
    offGrid?: boolean;
    /**
     * 맨 위 층 **아래** 의 fill (아래 → 위, enabled 2개 이상일 때만). renderBox 가 같은 기하로
     * 층마다 한 번씩 칠한 뒤 맨 위 층을 `fill` / `fillColor` 로 그린다 (DOM `background-image`
     * 층 쌓기 대칭, 2026-09-15) — presentation 패치 (색 슬롯 in-place) 는 그 채널에만 닿는다.
     */
    fillUnderlays?: FillStyle[];
    borderRadius: number | [number, number, number, number];
    strokeColor?: Float32Array;
    /** 균일 폭 (비균일이면 최대값 — 게이트용, 실제 변 폭은 `strokeWidths`) */
    strokeWidth?: number;
    /**
     * ADR-219 — 변별 폭 `[top, right, bottom, left]`. 있으면 비균일: solid (와 double
     * 계열 강등) 은 even-odd 띠, dashed/dotted 는 `renderSidedStroke`. 균일이면 없다.
     */
    strokeWidths?: [number, number, number, number];
    strokeStyle?:
      | "solid"
      | "dashed"
      | "dotted"
      | "double"
      | "groove"
      | "ridge"
      | "inset"
      | "outset";
    outlineColor?: Float32Array;
    outlineWidth?: number;
    outlineOffset?: number;
    /** G1+G2: CSS box-shadow 목록. renderBoxShadows()에서 RRect로 직접 렌더 */
    shadows?: DropShadowEffect[];
  };
  /** ADR-187: canonical top-level fill을 실제로 소비하는 draw color slot들. */
  presentationFillTargets?: readonly SkiaPresentationFillTarget[];
  /** ADR-187 Phase 5: style paint가 소비하는 mutable stroke color slots. */
  presentationStrokeTargets?: readonly SkiaPresentationStrokeTarget[];
  /** ADR-187 Phase 5: box-shadow가 소비하는 mutable effect slots. */
  presentationShadowTargets?: readonly SkiaPresentationShadowTarget[];
  /** ADR-187 Phase 5: text color가 소비하는 mutable presentation slots. */
  presentationTextTargets?: readonly SkiaPresentationTextTarget[];
  /** ADR-187 Phase 5: fixed Text leaf font-size가 소비하는 paragraph slots. */
  presentationTextMetricTargets?: readonly SkiaPresentationTextMetricTarget[];
  text?: {
    content: string;
    fontFamilies: string[];
    locale?: string;
    fontSize: number;
    fontWeight?: number;
    fontStyle?: number;
    color: Float32Array;
    /** Continuous presentation override; paragraph layout/style remains canonical. */
    presentationColor?: Float32Array;
    /**
     * Draw the paragraph rotated — degrees (positive = clockwise) about `(x, y)` in this node's box (Chart
     * category X-axis labels, D2b — the DOM's `rotate(angle x y)`). Layout is unchanged; only the draw turns.
     */
    rotate?: { angle: number; x: number; y: number };
    align?: EmbindEnumEntity | "left" | "center" | "right";
    letterSpacing?: number;
    wordSpacing?: number;
    lineHeight?: number;
    /** Baseline from the engine's inline fragment, relative to this text line box. */
    baseline?: number;
    decoration?: number;
    paddingLeft: number;
    paddingTop: number;
    paddingBottom?: number;
    maxWidth: number;
    /** CSS-layout advance from the catalog's cached text measurement, before clipping. */
    intrinsicWidth?: number;
    autoCenter?: boolean;
    verticalAlign?: "top" | "middle" | "bottom" | "baseline";
    whiteSpace?: "normal" | "nowrap" | "pre" | "pre-wrap" | "pre-line";
    wordBreak?: "normal" | "break-all" | "keep-all";
    overflowWrap?: "normal" | "break-word" | "anywhere";
    textOverflow?: "ellipsis" | "clip";
    decorationStyle?: "solid" | "dashed" | "dotted" | "double" | "wavy";
    decorationColor?: Float32Array;
    textIndent?: number;
    fontVariant?: string;
    clipText?: boolean;
    /** The borders `clipText` leaves out of its cut (CSS clips at the padding box): one width, or top · right · bottom · left. */
    clipTextInset?: number | SideWidths;
    /** Cut this many px outside the text's own band (`paddingLeft` · `maxWidth`): a label whose element clips inside a bigger drawing. */
    clipBand?: number;
    /** CSS `text-overflow: ellipsis` over lines that wrap: each line wider than the band ends in an ellipsis. */
    ellipsisLines?: boolean;
    /** G4: CSS text-shadow 목록 (shadow-first 2-pass 렌더링) */
    textShadows?: TextShadow[];
    /**
     * ADR-299 — a range-formatted text's runs over `content` (each its own type over the node's).
     * With runs, `decoration` is absent: every run carries its own line (`run mark ?? node's own`).
     */
    runs?: readonly SkiaTextRun[];
    /**
     * ADR-299 — the ancestor's decoration a range-formatted text's runs cannot remove (CSS
     * propagation), drawn in the decorating box's color and font size under the runs' own lines.
     */
    ancestorDecoration?: {
      decoration: number;
      color?: Float32Array;
      fontSize?: number;
    };
    /**
     * ADR-314 Phase 3 — S2 `SkeletonText`: the words (and their decoration) are not drawn;
     * each laid-out line's box (the inline span's line box fragment — `skeletonLines.ts`) is a rounded
     * rect in `color` (the still frame of the loading look, `rule/skeletonLook.ts`). The paragraph
     * stays the words' (HC3).
     */
    skeleton?: { color: Float32Array; radius: number };
  };
  /**
   * ADR-270 Phase 2: the image's own size (`naturalWidth/Height` — object-fit reads it) is apart from
   * the drawn `bitmap` (its pixels — the source rect). They are equal today; a smaller decoded bitmap
   * changes the source rect only, not the content rect. Before the load: no bitmap, natural = box.
   */
  image?: {
    /** The image cache key (a URL or an `asset:` ref) — kept before and after the load. */
    src: string;
    bitmap: SkImage | null;
    naturalWidth: number;
    naturalHeight: number;
    contentX: number;
    contentY: number;
    contentWidth: number;
    contentHeight: number;
    altText?: string;
  };
  line?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    strokeColor: Float32Array;
    strokeWidth: number;
    strokeDasharray?: number[];
    strokeCap?: "butt" | "round" | "square";
    /**
     * 끝 흐림 (LineShape `fade` — Chart 가로 격자선) — 선의 alpha 에 곱하는 linear stop (`path.fade` 와 같은 모양).
     * `alphas[i]` 는 `positions[i]` 자리의 배율 (0 ~ 1).
     */
    fade?: {
      start: [number, number];
      end: [number, number];
      alphas: number[];
      positions: number[];
    };
  };
  arc?: {
    cx: number;
    cy: number;
    radius: number;
    startAngle: number;
    sweepAngle: number;
    strokeColor: Float32Array;
    strokeWidth: number;
    strokeCap?: "butt" | "round" | "square";
  };
  /**
   * ADR-194: 임의 벡터 형상 (SVG path data). `d` 는 부모 노드 좌표계 기준이고
   * offsetX/offsetY 로만 이동한다 — 노드 자체는 원점(x=0,y=0)에 서고 width/height 는
   * offset 을 포함한 원점 기준 extent(=AABB 상위집합)라 컬링이 오판하지 않는다 (R9).
   */
  path?: {
    d: string;
    offsetX: number;
    offsetY: number;
    fillColor?: Float32Array;
    /**
     * 채우기 linear gradient (Chart 면) — 있으면 `fillColor` 대신 이 shader 로 채운다. 두 점은 `d` 좌표계
     * (offset 전), `colors` 는 stop 마다 RGBA 4 개 (같은 색 · 다른 alpha), `positions` 는 0 ~ 1.
     */
    fillGradient?: {
      /** 둥근 gradient — `start` 중심, 반지름 = `start` ~ `end` 거리. */
      radial?: boolean;
      start: [number, number];
      end: [number, number];
      colors: Float32Array;
      positions: number[];
    };
    /** 선 linear gradient (Chart 선 gradient — 5단계 D5c, `fillGradient` 와 같은 모양). */
    strokeGradient?: {
      start: [number, number];
      end: [number, number];
      colors: Float32Array;
      positions: number[];
    };
    /**
     * 채움 · 선 전체의 투명도에 곱하는 linear stop (PathShape `fade` — Chart 선 · 면의 끝 흐림). 두 점은 `d` 좌표계,
     * `alphas[i]` 는 `positions[i]` 자리의 배율 (0 ~ 1).
     */
    fade?: {
      start: [number, number];
      end: [number, number];
      alphas: number[];
      positions: number[];
    };
    /** 채우기를 45° 빗금에만 (PathShape `fillPattern` — `d` 를 자르고 빗금 선을 긋는다). */
    fillPattern?: ChartMarkPattern;
    /**
     * 둘레 번짐 (PathShape `glow` — 같은 칠 · 선을 σ 로 흐려 dx · dy 만큼 옮기고 불투명도를 곱해 먼저 그린다).
     */
    glow?: { sigma: number; dx: number; dy: number; opacity: number };
    strokeColor?: Float32Array;
    strokeWidth: number;
    strokeCap?: "butt" | "round" | "square";
    strokeJoin?: "miter" | "round" | "bevel";
    fillRule?: "nonzero" | "evenodd";
    /** ADR-306 Phase 6 — 선 파선. */
    strokeDasharray?: number[];
    /** ADR-306 Phase 6 — 이 상자 안만 그린다 (노드 로컬 px, offset 전 좌표). `radius` = 둥근 상자. */
    clip?: {
      x: number;
      y: number;
      width: number;
      height: number;
      radius?: number;
    };
  };
  partialBorder?: PartialBorderData;
  iconPath?: {
    paths: string[];
    viewBoxSize?: number;
    filled?: boolean;
    circles?: Array<{ cx: number; cy: number; r: number }>;
    cx: number;
    cy: number;
    size: number;
    strokeColor: Float32Array;
    strokeWidth: number;
  };
  /** CSS mask-image. nodeRendererMask.ts의 SkSL RuntimeEffect로 처리 */
  maskImage?: MaskImageStyle;
  transform?: Float32Array;
  clipPath?: ClipPathShape;
  clipChildren?: boolean;
  /**
   * Opt-in child clip inset — the border's width, or `[top, right, bottom, left]` when the sides
   * differ. Existing Builder node builders leave this unset.
   */
  clipBorderInset?: number | SideWidths;
  contentMinHeight?: number;
  zIndex?: number;
  isStackingContext?: boolean;
  /**
   * ADR-267 — CSS `position: sticky` constraints from the engine (the scroll container as a record
   * id): `visitElement` moves the box by that container's scroll position (`resolveStickyOffset`).
   */
  sticky?: StickyConstraints<string | null>;
  /** A layer of its own (`will-change: transform`): its origin stands on a whole device px of the page. */
  ownLayer?: boolean;
  /** CSS position: fixed — top layer (no producer before ADR-267 Phase 2). */
  isFixed?: boolean;
  /** Portal 본체·Sheet viewport: 페이지의 일반 내용과 fixed 요소 위에 그린다. */
  isOverlay?: boolean;
  /** 본체 밖에 함께 그리는 모달 배경막의 로컬 pointer 영역. 선택 테두리는 본체 크기를 쓴다. */
  pointerBounds?: { x: number; y: number; width: number; height: number };
  children?: SkiaNodeData[];
}

export interface SkiaPresentationFillTarget {
  /** box fillColor / line·arc strokeColor가 공유하는 mutable Color4f slot. */
  readonly color: Float32Array;
  /** canonical fill alpha 위에 유지할 primitive 고유 opacity. */
  readonly opacityMultiplier: number;
  /**
   * gradient background이 소비하는 mutable stop color slots.
   * `color`는 기존 fallback/primitive slot이고, 이 배열이 있으면 paint lane이
   * shader를 재생성하지 않고 기존 FillStyle 배열만 교체한다.
   */
  readonly gradientColors?: readonly Float32Array[];
  /** gradient stop position slots (`FillStyle.positions`의 동일 배열). */
  readonly gradientPositions?: number[];
  /** gradient target과 canonical fill을 연결하는 semantic fill id. */
  readonly fillId?: string;
  /** gradient geometry를 재계산하지 않기 위한 build-time 기준 크기. */
  readonly gradientWidth?: number;
  readonly gradientHeight?: number;
}

export interface SkiaPresentationStrokeTarget {
  /** box.strokeColor와 공유하는 mutable Color4f slot. */
  readonly color: Float32Array;
}

export interface SkiaPresentationShadowTarget {
  /** node.effects 안의 기존 drop-shadow object를 직접 갱신한다. */
  readonly effect: DropShadowEffect;
}

export interface SkiaPresentationTextTarget {
  /** Text draw color override consumed without changing paragraph metrics. */
  readonly color: Float32Array;
}

export interface SkiaPresentationTextMetricTarget {
  /** The text object is retained so paragraph-key inputs can change in place. */
  readonly text: NonNullable<SkiaNodeData["text"]>;
}
