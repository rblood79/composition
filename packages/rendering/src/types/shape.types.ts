/**
 * Shape Types
 *
 * Component Spec에서 사용하는 도형 타입 정의
 * React와 Skia 렌더러에서 해석 가능한 도형 구조
 *
 * @packageDocumentation
 */

import type { ChartMarkPattern } from "../chart/types";
import type { TokenRef } from "./token.types";

/**
 * 색상 값 (토큰 참조 또는 직접 값)
 */
export type ColorValue = TokenRef | string | number;

/**
 * 모든 Shape의 공통 속성
 * Border/Shadow 타겟팅을 위한 id 포함
 */
export interface ShapeBase {
  /** 고유 식별자 (Border/Shadow 적용 대상 지정용) */
  id?: string;
  /**
   * ADR-311 — 한 노드 안에서 이 도형이 그리는 부품의 이름 (Chart 시리즈 · 달력의 날). Skia 변환이 노드 데이터로 옮기고
   * SVG 미리보기의 가이드가 읽는다. 그리는 코드는 읽지 않는다 (`id` 는 border · shadow 대상이라 뜻이 다르다).
   */
  part?: string;
  /** ADR-187: canonical top-level fill을 실제로 소비하는 paint primitive. */
  presentationRole?: "background-fill";
  /** canonical fill alpha 위에 유지할 primitive 고유 opacity multiplier. */
  presentationOpacityMultiplier?: number;
}

/**
 * Shape 유니온 타입
 * 모든 Shape는 ShapeBase를 포함 (& 교차 타입)
 */
export type Shape =
  | (RectShape & ShapeBase)
  | (RoundRectShape & ShapeBase)
  | (CircleShape & ShapeBase)
  | (ArcShape & ShapeBase)
  | (TextShape & ShapeBase)
  | (ShadowShape & ShapeBase)
  | (BorderShape & ShapeBase)
  | (ContainerShape & ShapeBase)
  | (GradientShape & ShapeBase)
  | (ImageShape & ShapeBase)
  | (LineShape & ShapeBase)
  | (PathShape & ShapeBase)
  | (IconFontShape & ShapeBase);

/**
 * 사각형
 */
export interface RectShape {
  type: "rect";
  x: number;
  y: number;
  width: number | "auto";
  height: number | "auto";
  fill?: ColorValue;
  fillAlpha?: number;
}

/**
 * 둥근 사각형
 */
export interface RoundRectShape {
  type: "roundRect";
  x: number;
  y: number;
  width: number | "auto";
  height: number | "auto";
  radius: number | [number, number, number, number]; // [tl, tr, br, bl]
  fill?: ColorValue;
  fillAlpha?: number;
}

/**
 * 원
 */
export interface CircleShape {
  type: "circle";
  x: number;
  y: number;
  radius: number;
  fill?: ColorValue;
  fillAlpha?: number;
  /** 테두리 색상 (stroke 기반 링 표현용) */
  stroke?: ColorValue;
  /** 테두리 두께 */
  strokeWidth?: number;
}

/**
 * 호 (Arc) — 원형 진행률 표시 등에 사용
 *
 * stroke 기반 부분 원호를 그린다.
 * startAngle/sweepAngle은 도(degree) 단위, 12시 방향 = -90°.
 */
export interface ArcShape {
  type: "arc";
  /** 중심 X */
  x: number;
  /** 중심 Y */
  y: number;
  /** 외부 반지름 */
  radius: number;
  /** 호 시작 각도 (degree, 3시 방향 = 0°) */
  startAngle: number;
  /** 호 스윕 각도 (degree, 양수 = 시계방향) */
  sweepAngle: number;
  /** 선 두께 */
  strokeWidth: number;
  /** 선 색상 */
  stroke: ColorValue;
  /** 선 투명도 0-1 (기본 1) — staticColor track wash(0.25) 등. hex8 은 색 채널 시프트
   *  함정이 있어(builder 색 파서 hex6 전용) alpha 는 본 필드로 운반한다. */
  strokeAlpha?: number;
  /** 선 끝 모양 */
  strokeCap?: "butt" | "round" | "square";
}

/**
 * 텍스트
 */
export interface TextShape {
  type: "text";
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight?: string | number;
  fontStyle?: "normal" | "italic";
  fill?: ColorValue;
  /**
   * 글자가 놓인 칠 색 (2026-11-30 — Chart 칸 안 이름표). 있으면 `fill` 대신 이 색을 해석해 검정 · 흰색 중
   * WCAG 대비가 큰 쪽으로 그린다 (`chartInkIsWhite`).
   */
  inkOn?: ColorValue;
  /** `inkOn` 칠 아래 바탕 — 반투명 칠은 이 위에 합성한 색으로 판정한다 (없으면 흰 바탕). */
  inkBase?: ColorValue;
  /** `inkOn` 칠의 그 자리 불투명도 (gradient 로 옅어진 칠 — 없으면 1). 칠 알파에 곱한 뒤 합성한다. */
  inkAlpha?: number;
  align?: "left" | "center" | "right";
  /** `hanging` = y 가 DOM `dominant-baseline: hanging` 자리 (차트 글자), `top` = y 가 줄 상자 위 끝. */
  baseline?: "top" | "middle" | "bottom" | "hanging";
  /**
   * `y` is a point coordinate (a Chart's text — ADR-352): a `middle` text at `y ≤ 0` is not centred in
   * the box, and a text past the top edge is not pushed down.
   */
  absoluteY?: boolean;
  /**
   * The box's top · bottom border widths where they differ (a line under a Table cell only). A
   * `middle` text at `y: 0` is centred in the box between them — the DOM's content box — not in the
   * whole box.
   */
  contentInsetY?: readonly [top: number, bottom: number];
  /**
   * 글자를 돌려 그린다 — 도 (양수 = 시계 방향) · 중심점 `(x, y)` 는 상자 좌표 (Chart 범주 X 축 글자, 2단계 D2b —
   * DOM `rotate(angle x y)` 와 같은 뜻). 문단 배치는 그대로, 그리기만 돈다.
   */
  rotate?: { angle: number; x: number; y: number };

  /**
   * 텍스트 glyph 세로 정렬 (CSS `vertical-align` 대응, nodeRendererText computeDrawY 소비).
   * baseline(좌표 계산용)과 별개 — "middle" 이면 `(node.height - textHeight)/2` 진짜 세로 중앙.
   * 미지정 시 top 정렬(위쪽). Style 패널 Typography Vertical Align 과 동일 축.
   */
  verticalAlign?: "top" | "middle" | "bottom" | "baseline";

  /** 줄 높이 (배수, 예: 1.5) */
  lineHeight?: number;

  /** 자간 (px) */
  letterSpacing?: number;

  /**
   * 텍스트 장식 (CSS `text-decoration-line`)
   *
   * 단일 값 또는 공백 구분 조합 허용:
   * `"none" | "underline" | "overline" | "line-through"` +
   * `"underline overline"`, `"underline line-through"`, `"overline line-through"`,
   * `"underline overline line-through"`
   */
  textDecoration?: string;

  /** 텍스트 장식 스타일 (CSS `text-decoration-style`) */
  decorationStyle?: "solid" | "dashed" | "dotted" | "double" | "wavy";

  /** 텍스트 장식 색상 (CSS `text-decoration-color`) */
  decorationColor?: string;

  /** 텍스트 변환 */
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";

  /** 최대 너비 (말줄임 처리) */
  maxWidth?: number;

  /**
   * 우측 안쪽 여백 (px). `maxWidth` 미지정 시 converter 가 줄바꿈 폭을 `containerWidth − x − paddingRight`
   * 로 잰다 — 종전엔 좌측 `x` 만 빼서 (center 는 `x × 2`) 비대칭 padding 의 우측이 줄바꿈 폭에 남았다
   * (2026-09-20, Text `padding: 30px` 의 한글 줄이 상자 우측 padding 안까지 그려짐).
   */
  paddingRight?: number;

  /** 오버플로우 처리 */
  overflow?: "visible" | "ellipsis" | "clip";

  /** `overflow: "clip"` 이 자르는 자리 — 글자 띠 (`x` · `maxWidth`) 밖으로 이만큼 (그 글자 요소의 padding, px). */
  clipInset?: number;

  /** 줄 수 제한 (multiline 텍스트) */
  maxLines?: number;

  /**
   * 줄바꿈 제어 — "nowrap"이면 다중 줄 보정 로직 우회. pre 계열은 `\n` 이 hard break
   * (ADR-027 D3 — 사용자 style.whiteSpace 가 buildSpecNodeData 에서 실린다).
   */
  whiteSpace?: "normal" | "nowrap" | "pre" | "pre-wrap" | "pre-line";
}

/**
 * 그림자
 *
 * [적용 방식]
 * - target이 없으면: shapes 배열에서 바로 앞의 도형에 적용
 * - target이 있으면: 해당 id를 가진 도형에 적용
 */
export interface ShadowShape {
  type: "shadow";

  /** 적용 대상 shape의 id (없으면 이전 shape에 적용) */
  target?: string;

  /** 그림자가 적용될 영역 (target 없이 직접 지정 시) */
  x?: number;
  y?: number;
  width?: number | "auto";
  height?: number | "auto";
  radius?: number | [number, number, number, number];

  /** 그림자 오프셋 */
  offsetX: number;
  offsetY: number;

  /** 블러 반경 */
  blur: number;

  /** 확산 (CSS spread) */
  spread?: number;

  /** 그림자 색상 */
  color: ColorValue;

  /** 투명도 */
  alpha?: number;

  /** 내부 그림자 여부 */
  inset?: boolean;
}

/**
 * CSS border-style 값 집합 (Skia nodeRendererBorders 8종 렌더 대응).
 */
export type BorderStyleValue =
  | "solid"
  | "dashed"
  | "dotted"
  | "double"
  | "groove"
  | "ridge"
  | "inset"
  | "outset";

/**
 * 테두리
 *
 * [적용 방식]
 * - target이 없으면: shapes 배열에서 바로 앞의 도형 윤곽에 적용
 * - target이 있으면: 해당 id를 가진 도형에 적용
 */
export interface BorderShape {
  type: "border";

  /** 적용 대상 shape의 id (없으면 이전 shape에 적용) */
  target?: string;

  /** 테두리가 적용될 영역 (target 없이 직접 지정 시) */
  x?: number;
  y?: number;
  width?: number | "auto";
  height?: number | "auto";

  /** 테두리 두께 */
  borderWidth: number;

  /**
   * 변마다 다른 두께 [top, right, bottom, left] (CSS `border-*-width` longhand — 한 변만 있는 선).
   * 글자 · 아이콘이 시작하는 내용 가장자리를 변별로 정한다 (`borderWidth` 하나로 읽으면 선이 없는
   * 변에서도 내용이 밀린다). 선 자체의 변별 그리기는 작성 칠 (`applyCatalogAuthoredPaint`) 이 한다.
   */
  sideWidths?: [number, number, number, number];

  /** 테두리 색상 */
  color: ColorValue;

  /**
   * 테두리 스타일. Skia 렌더러(nodeRendererBorders)가 8종 전부 지원하고,
   * 사용자 style.borderStyle(패널 select)도 8종을 방출하므로 CSS border-style
   * 전체 집합을 수용한다. sides(partial_border) 경로는 dashed/dotted 만 dasharray
   * 로 표현하고 나머지는 solid 선으로 degrade.
   */
  style?: BorderStyleValue;

  /** 모서리 반경 */
  radius?: number | [number, number, number, number];

  /** 특정 변만 적용 */
  sides?: {
    top?: boolean;
    right?: boolean;
    bottom?: boolean;
    left?: boolean;
  };
}

/**
 * 컨테이너 레이아웃 설정
 */
export interface ContainerLayout {
  /** 레이아웃 타입 */
  display?: "flex" | "block" | "grid" | "none";

  /** 포지션 타입 */
  position?: "relative" | "absolute";

  /** absolute 포지션일 때 위치 */
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;

  /** z-index (레이어 순서) */
  zIndex?: number;

  // ─── Flex 레이아웃 ───
  flexDirection?: "row" | "column" | "row-reverse" | "column-reverse";
  flexWrap?: "nowrap" | "wrap" | "wrap-reverse";
  justifyContent?:
    | "flex-start"
    | "center"
    | "flex-end"
    | "space-between"
    | "space-around"
    | "space-evenly";
  alignItems?: "flex-start" | "center" | "flex-end" | "stretch" | "baseline";
  alignContent?:
    | "flex-start"
    | "center"
    | "flex-end"
    | "stretch"
    | "space-between"
    | "space-around";

  // ─── Grid 레이아웃 ───
  gridTemplateColumns?: string; // "1fr 1fr" | "repeat(3, 100px)"
  gridTemplateRows?: string;
  gridGap?: number | [number, number]; // [rowGap, columnGap]
  gridAutoFlow?: "row" | "column" | "dense";

  // ─── 공통 ───
  gap?: number;
  rowGap?: number;
  columnGap?: number;
  padding?: number | [number, number, number, number];
  margin?: number | [number, number, number, number];

  // ─── 자식 요소용 (flex item) ───
  flexGrow?: number;
  flexShrink?: number;
  flexBasis?: number | "auto";
  alignSelf?: "auto" | "flex-start" | "center" | "flex-end" | "stretch";
}

/**
 * 컨테이너 (자식 요소 그룹)
 */
export interface ContainerShape {
  type: "container";
  x: number;
  y: number;
  width?: number | "auto";
  height?: number | "auto";
  children: Shape[];
  clip?: boolean;

  /** 캔버스 shape 변환에 사용하는 레이아웃 설정 */
  layout?: ContainerLayout;
}

/**
 * 그라디언트 (ColorPicker, Slider 등에서 사용)
 */
export interface GradientShape {
  type: "gradient";
  x: number;
  y: number;
  width: number | "auto";
  height: number | "auto";
  radius?: number | [number, number, number, number];
  gradient: {
    type: "linear" | "radial" | "conic";
    angle?: number; // linear/conic gradient 각도 (0-360)
    /**
     * CSS 모서리 방향 (`linear-gradient(to bottom right, …)`) — 각도 · 길이가 상자 비율로 정해진다 (ADR-297 후속 ⑥).
     * 있으면 `angle` 대신.
     */
    to?: "bottom right";
    /**
     * Linear tile from the local origin, in CSS pixels. The Canvas draws such a box where it lies
     * (not on the device px grid): its tile runs on through the boxes beside it.
     */
    repeatVector?: [number, number];
    stops: Array<{
      offset: number; // 0-1
      color: ColorValue;
      alpha?: number;
    }>;
  };
  /**
   * ADR-258 (Color 조작기): 아래 층과의 blend (rgb ColorArea 의 `background-blend-mode: screen`), 고리 clip
   * (ColorWheelTrack — 상자 중앙의 바깥 · 안 반지름 evenodd). 보간은 모든 그라데이션이 CSS 처럼 premultiplied
   * (`fills.ts` `GRADIENT_PREMUL`).
   */
  blendMode?: "screen";
  ring?: { outer: number; inner: number };
}

/**
 * 이미지
 */
export interface ImageShape {
  type: "image";
  x: number;
  y: number;
  width: number | "auto";
  height: number | "auto";
  src: string;
  fit?: "contain" | "cover" | "fill" | "none";
  radius?: number | [number, number, number, number];
}

/**
 * 선
 */
export interface LineShape {
  type: "line";
  x1: number | "auto";
  y1: number | "auto";
  x2: number | "auto";
  y2: number | "auto";
  stroke: ColorValue;
  /** 선 투명도 0-1. presentation background 역할의 line alpha 운반 채널. */
  strokeAlpha?: number;
  strokeWidth: number;
  strokeDasharray?: number[];
  strokeCap?: "butt" | "round" | "square";
  /**
   * 선의 투명도에 곱하는 linear stop (Chart 가로 격자선의 끝 흐림 `gridFade` — ADR-352 Phase 1-C). `PathShape.fade` 와
   * 같은 뜻 · 같은 좌표계 (선의 두 끝과 같은 px).
   */
  fade?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    stops: { offset: number; alpha: number }[];
  };
}

/**
 * 임의 벡터 형상 (SVG path data)
 *
 * ADR-194 Phase 1. `d` 는 CanvasKit `Path.MakeFromSVGString` 이 그대로 소비하는
 * SVG path 문자열 (M/L/C/Q/A/Z). 좌표계는 **노드 로컬 px** 이며 `x`/`y` 오프셋만
 * 별도로 적용된다 — DOM 은 같은 문자열을 `<path d>` 에 그대로 싣는다 (기하 함수가
 * SSOT, 두 consumer 는 좌표를 복사만 한다).
 *
 * **`width`/`height` (bbox) 는 필수** (ADR-194 R9): Skia 노드의 width/height 가
 * AABB 컬링과 Picture 캐시 키의 축이라, `d` 만 있는 노드는 0 크기로 취급돼 화면
 * 밖 판정·캐시 키가 무너진다. 기하 모듈이 좌표를 이미 알고 있으므로 `d` 재파싱
 * 없이 bbox 를 함께 싣는다.
 */
export interface PathShape {
  type: "path";
  /** SVG path data (M/L/C/Q/A/Z). 좌표계 = 노드 로컬 px. */
  d: string;
  /** 그리기 오프셋 X (기본 0) */
  x?: number;
  /** 그리기 오프셋 Y (기본 0) */
  y?: number;
  /** bbox 너비 — 노드 width/컬링/캐시 키 축 (필수) */
  width: number;
  /** bbox 높이 — 노드 height/컬링/캐시 키 축 (필수) */
  height: number;
  /** 채우기 색 (미지정 시 fill 안 함) */
  fill?: ColorValue;
  /** 채우기 투명도 0-1. hex8 색 채널 시프트 함정 회피 — alpha 는 본 필드로 운반. */
  fillAlpha?: number;
  /**
   * 채우기 linear gradient (Chart 면 — 2026-11-29). `fill` 색 하나에 stop 마다 다른 투명도
   * (× `fillAlpha`) 를 준다. 두 점은 `d` 와 같은 좌표계 (노드 로컬 px, offset 전), 마지막 stop 뒤는 그 값.
   */
  fillGradient?: {
    /** 둥근 gradient — (`x1`,`y1`) 중심, 반지름 = (`x2`,`y2`) 까지의 거리 (Chart radar 채우기). */
    shape?: "radial";
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    /** `color` 가 있으면 그 stop 은 그 색 (없으면 `fill`) — sankey 흐름의 출발 → 도착 색. */
    stops: { offset: number; alpha: number; color?: ColorValue }[];
  };
  /**
   * 채우기를 무늬에만 남긴다 — `stripes` 는 45° 빗금 (원점 기준 `(x + y) / √2` 가 4px 마다 1px — Chart `chartStripeLines`) 에만 남긴다 (Chart
   * 막대 · 면 — 2026-11-30). 좌표는 `d` 와 같다 (offset 전).
   */
  fillPattern?: ChartMarkPattern;
  /**
   * 칠 · 선 둘레 번짐 (Chart `glow` — `chartGlow`, DOM `feDropShadow` 와 같은 값): Gaussian σ · 자리 · 불투명도.
   */
  glow?: { sigma: number; dx: number; dy: number; opacity: number };
  /** 선 색 (미지정 시 stroke 안 함) */
  stroke?: ColorValue;
  /**
   * 선 linear gradient (Chart 선 gradient — 5단계 D5c). `stroke` 색 하나에 stop 마다 다른 투명도 (× `strokeAlpha`) —
   * `fillGradient` 와 같은 모양 · 좌표계.
   */
  strokeGradient?: {
    shape?: "radial";
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    stops: { offset: number; alpha: number; color?: ColorValue }[];
  };
  /**
   * 표식 전체 (채움 + 선) 의 투명도에 곱하는 linear stop (Chart 선 · 면의 끝 흐림 `edgeFade` — ADR-352 Phase 1-C).
   * 색은 없다 — `fillGradient` · `strokeGradient` 와 따로 곱해진다. 좌표계는 `d` 와 같다 (offset 전).
   */
  fade?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    stops: { offset: number; alpha: number }[];
  };
  /** 선 투명도 0-1 */
  strokeAlpha?: number;
  /** 선 두께 (기본 1) */
  strokeWidth?: number;
  /** 선 끝 모양 (기본 butt) */
  strokeCap?: "butt" | "round" | "square";
  /** 선 이음 모양 (기본 miter) */
  strokeJoin?: "miter" | "round" | "bevel";
  /** 채우기 규칙 (기본 nonzero — pie donut 등 구멍 뚫린 형상은 evenodd) */
  fillRule?: "nonzero" | "evenodd";
  /** 선 파선 (ADR-306 Phase 6 — Chart 예측 구간 · 추세선). */
  strokeDasharray?: number[];
  /**
   * 이 상자 안만 그린다 (ADR-306 Phase 6 — Chart 손익 색 · 예측 구간). 노드 로컬 px. `radius` 는 둥근
   * 상자 (S2 Color 조작기의 체커보드 — 원형 thumb · 둥근 track, 2026-11-18).
   */
  clip?: {
    x: number;
    y: number;
    width: number;
    height: number;
    radius?: number;
  };
}

/**
 * 아이콘 (SVG 경로 기반)
 *
 * Lucide 등 아이콘 라이브러리의 SVG 경로 데이터를 사용하여
 * CanvasKit Path로 렌더링. 원본 viewBox는 24x24 기준.
 */
export interface IconFontShape {
  type: "icon_font";
  /** 아이콘 이름 (lucideIcons 레지스트리에서 조회) */
  iconName: string;
  /** 아이콘 라이브러리 (기본: 'lucide') */
  iconFontFamily?: string;
  /** 크기별 SVG optical variant. */
  iconVariant?: string;
  /** 아이콘 중심 X 좌표 */
  x: number;
  /** 아이콘 중심 Y 좌표 */
  y: number;
  /** 렌더링 크기 (px, 기본: 16) */
  fontSize?: number;
  /** 선 두께 (기본: 2) — Lucide 기본 strokeWidth */
  strokeWidth?: number;
  /** 채우기 색상 (stroke 색상으로 사용) */
  fill?: ColorValue;
  /** 수평 정렬: "center" 시 containerWidth 기준 중앙 배치 */
  align?: "left" | "center" | "right";
  /** 수직 정렬: "middle" 시 containerHeight 기준 수직 중앙 배치 */
  baseline?: "top" | "middle" | "bottom";
  /** With `baseline: "middle"` — the middle of the box between these lines (`TextShape.contentInsetY`). */
  contentInsetY?: readonly [top: number, bottom: number];
}
