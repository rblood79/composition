/**
 * ADR-194 — pie / donut 마크. 자체 `arcPath` 로 SVG `A` 명령을 낸다.
 *
 * CanvasKit `Path.MakeFromSVGString` 이 `A` 를 파싱한다는 것은 Phase 1 의
 * `nodeRendererPath.integration.test.ts` 가 실제 픽셀로 확인했다 — 이 파일이
 * 그 전제 위에 선다.
 *
 * 파이는 범주 축·값 축이 없다: **범주가 조각**이고 **시리즈가 링**이다
 * (shadcn `chart-pie-stacked` 의 이중 링). 안쪽 반지름(innerRadius)이 0 보다
 * 크면 도넛이고, 그 구멍에 합계를 적을 수 있다 (`chart-pie-donut-text`).
 */
import { polarPoint } from "../polar";
import { d3ArcPath } from "./d3Arc";
import { markColorIndex } from "../budget";
import { approxTextWidth, formatTick, r2 } from "../scales";
import type { SeriesGrid, StackMode } from "../series";
import type {
  ChartLabelFormatter,
  ChartProps,
  PathMark,
  Rect,
  TextMark,
} from "../types";
import { pieLabeledRadius, pieOutsideLabels } from "./pieLabels";
import type { PieLabelSlice } from "./pieLabels";

export interface PieMarkInput {
  grid: SeriesGrid;
  plot: Rect;
  /** 팔레트 길이 — 파이는 **범주**가 색을 가르므로 범주 인덱스를 여기로 modulo 한다. */
  seriesCount: number;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 (값/범주명 판정은 `computeChartScene`) */
  labelText: ChartLabelFormatter;
  /** 바깥 반지름 대비 안쪽 반지름 비율 (0~90, %) */
  innerRadius: number;
  /** 구멍 안 합계 표시 (도넛일 때만) */
  showTotal: boolean;
  /** ADR-306 Phase 5 — 합계를 끈 도넛의 가운데 글자 (`centerLabel`). 합계를 켜면 합계 아래 설명이 된다. */
  centerCaption?: string;
  /** 가리킨 값이 가운데 글자를 대신한다 (`chartCenterLive`). */
  centerLive?: boolean;
  /** 합계 아래 설명 — metric 필드명 */
  totalCaption: string;
  /** 합계 문자열 (ADR-210 raw 형식). 미지정이면 기존 `formatTick`. */
  totalText?: (total: number) => string;
  /** 시리즈를 링으로 나눌지 (dodged 면 첫 시리즈만 그린다) */
  stackMode: StackMode;
  fontSize: number;
  /**
   * 조각 모양 (reaviz `PieArcSeries` 프로퍼티 — 2026-12-01). DOM 은 Recharts `Pie` 의 `paddingAngle` · `cornerRadius` ·
   * 조각 shape 로 같은 값을 그린다 (`chartPieShape`).
   */
  shape?: ChartPieShape;
}

/**
 * 조각 사이 틈 (도) · 모서리 둥글기 (px) · 값에 비례한 바깥 반지름 (reaviz `explode`). 틈 분배는 Recharts `Pie`
 * (`polar/Pie.js` — 조각이 둘 이상일 때만, 한 바퀴면 조각 수만큼 틈을 빼고 나눈다) 와 같다.
 */
export interface ChartPieShape {
  padAngle: number;
  /**
   * 틈 반지름 px (reaviz `padRadius`, 3단계 D4a). 0 이면 Recharts 식 각도 틈 (조각 각도에서 틈을 빼 나눈다), 0 보다
   * 크면 reaviz 식 — 조각 각도는 틈 없이 나누고 d3 `arc` 가 변을 `padRadius × sin(padAngle / 2)` 만큼 안으로 민다
   * (변이 나란한 틈, `paddedSlicePath`).
   */
  padRadius: number;
  cornerRadius: number;
  explode: boolean;
  /** 작은 조각에도 바깥 이름표 (reaviz `PieArcSeries` `displayAllLabels` — 기본 6° 미만 조각은 뺀다). */
  allLabels: boolean;
  /** 위쪽 반원 (ADR-352 Phase 2 — `pieSpan: "half"`). */
  half: boolean;
}

export function chartPieShape(props: {
  padAngle?: unknown;
  padRadius?: unknown;
  cornerRadius?: unknown;
  explode?: unknown;
  displayAllLabels?: unknown;
  pieSpan?: unknown;
}): ChartPieShape {
  const num = (v: unknown, max: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(max, Math.max(0, v))
      : 0;
  return {
    padAngle: num(props.padAngle, 20),
    padRadius: num(props.padRadius, 1000),
    cornerRadius: num(props.cornerRadius, 100),
    explode: props.explode === true,
    allLabels: props.displayAllLabels === true,
    half: props.pieSpan === "half",
  };
}

/**
 * 반원 (`pieSpan: "half"`) 이 그림 상자를 채우게 하는 원의 상자 — 아래 반은 그리지 않으므로 상자 밖으로 나가도 된다. 한 바퀴면
 * 받은 상자 그대로. 두 consumer 가 같은 상자에서 중심 · 반지름을 낸다.
 */
export function pieSpanPlot(plot: Rect, half: boolean): Rect {
  if (!half) return plot;
  const r = Math.max(0, Math.min(plot.w / 2, plot.h));
  return {
    x: r2(plot.x + plot.w / 2 - r),
    y: r2(plot.y + (plot.h - r) / 2),
    w: r2(r * 2),
    h: r2(r * 2),
  };
}

/** 가운데 글자의 세로 자리 — 반원은 구멍의 아래 변 위로 올린다. */
export const pieCenterTextY = (cy: number, hole: number, half: boolean) =>
  half ? r2(cy - hole * 0.35) : cy;

/** explode — 조각 바깥 반지름 = 안쪽 + 두께 × 값 / 가장 큰 값 (reaviz `calculateOuterRadius` — 구멍이 있으면 두께 기준). */
export function pieSliceOuter(
  outer: number,
  inner: number,
  magnitude: number,
  max: number,
  explode: boolean,
): number {
  if (!explode || !(max > 0)) return outer;
  return inner + ((outer - inner) * magnitude) / max;
}

/** 툴팁 히트용 — **바깥 링**의 조각 각도 (marks 와 같은 계산에서 나온 값). */
export interface PieHit {
  center: { x: number; y: number; outer: number; inner: number };
  slices: Array<{
    categoryIndex: number;
    start: number;
    sweep: number;
    raw: number;
    /**
     * 이 조각의 반지름 — `center` 의 고리 (처음 그린 고리) 에 없는 범주 (누적 pie — 그 범주는 안쪽 고리에서 처음 그려진
     * 조각이 히트, ADR-327 Phase 2) 와 explode 로 바깥 반지름이 고리보다 작은 조각만.
     */
    ring?: { inner: number; outer: number };
  }>;
}

export interface PieMarks {
  marks: PathMark[];
  /** 바깥 이름표의 선 (값 라벨이 켜졌을 때 바깥 링 — `pieOutsideLabels`) */
  leaders: PathMark[];
  /** 바깥 이름표 글자 (`leaders` 와 짝 — DOM 은 이 둘만 겹 그림으로 그린다) */
  outsideLabels: TextMark[];
  /** 안쪽 링의 값 라벨 · 가운데 합계 */
  labels: TextMark[];
  hit: PieHit | null;
  /**
   * ADR-327 Phase 2 — 조각마다 (범주 · 격자 시리즈 자리 = 고리 · 반지름 · 각도 (도 — 12 시 = 0, 시계 방향)) — 누적
   * pie 의 선택 부분 히트 모양.
   */
  cells: {
    ci: number;
    si: number;
    r0: number;
    r1: number;
    start: number;
    sweep: number;
  }[];
}

/** 링 사이 간격 — 붙여 그리면 두 링의 경계가 조각 경계처럼 보인다. */
const RING_GAP = 2;

/**
 * 구멍 안 합계 텍스트 (도넛 · radial 게이지 공용).
 *
 * 구멍이 글자보다 작으면 **안 그린다** — 겹쳐 그리면 값도 못 읽고 도형도 가린다.
 * 설명 줄은 구멍이 두 줄을 받을 만큼일 때만 붙는다. radial 이 같은 함수를 쓰므로
 * 두 극좌표 계열의 중앙 텍스트 자리가 갈리지 않는다 (shadcn `chart-radial-text`).
 */
/** 가운데 설명을 구멍 폭 (중심에서 `dy` 떨어진 줄의 현) 에 맞춰 줄인다 — 넘치면 조각 · 막대를 덮는다. */
function fitCaption(
  text: string,
  hole: number,
  dy: number,
  fontSize: number,
): string {
  const room = 2 * Math.sqrt(Math.max(0, hole * hole - dy * dy));
  if (approxTextWidth(text, fontSize) <= room) return text;
  const chars = [...text];
  while (
    chars.length > 0 &&
    approxTextWidth(`${chars.join("")}…`, fontSize) > room
  )
    chars.pop();
  return chars.length > 0 ? `${chars.join("").trimEnd()}…` : "";
}

/** 가리킨 값이 가운데 글자를 대신하는가 (`centerValue`). */
export const chartCenterLive = (
  props: Pick<ChartProps, "showTooltip" | "centerValue">,
): boolean =>
  props.showTooltip === true &&
  !!props.centerValue &&
  props.centerValue !== "total";

/** 가운데 글자의 내용 — 합계 (와 설명), 합계를 껐으면 적은 글자. */
export interface CenterText {
  showTotal: boolean | undefined;
  total: number;
  totalCaption: string;
  totalText?: (total: number) => string;
  caption: string | undefined;
}

/**
 * 가운데 글자 — 두 host 와 scene 이 같이 쓴다. `live` 면 가리키는 동안 물러난다: 어느 대상도 이 글자의 것이 아니라, scene host 의
 * 상세 chunk 가 숨기고 그 자리에 가리킨 값을 적는다 (`ChartDetail.tsx` `ActiveCenter`).
 */
export function centerLabels(
  cx: number,
  cy: number,
  hole: number,
  fontSize: number,
  text: CenterText,
  live?: boolean,
): TextMark[] {
  const labels = text.showTotal
    ? centerTotalLabels(
        cx,
        cy,
        hole,
        text.total,
        text.totalCaption,
        fontSize,
        text.totalText,
      )
    : centerCaptionLabel(cx, cy, hole, text.caption ?? "", fontSize);
  return live ? labels.map((label) => ({ ...label, focus: [] })) : labels;
}

/** ADR-306 Phase 5 — 합계 없이 가운데 글자 한 줄 (구멍이 글자보다 작으면 그리지 않는다). */
function centerCaptionLabel(
  cx: number,
  cy: number,
  hole: number,
  caption: string,
  fontSize: number,
): TextMark[] {
  if (!caption || hole < fontSize) return [];
  const text = fitCaption(caption, hole, 0, fontSize);
  if (!text) return [];
  return [
    {
      kind: "text",
      x: r2(cx),
      y: r2(cy),
      text,
      anchor: "middle",
      baseline: "middle",
      role: "value",
    },
  ];
}

/**
 * 합계 아래 설명 — 적은 가운데 글자, 없으면 값 필드 이름. 이름이 기본 열 (`value`) 이면 뜻이 없으니 「Total」
 * (Donut Chart 의 기본 글자와 같다).
 */
export function chartTotalCaption(props: {
  centerLabel?: string;
  centerNote?: string;
  metric?: string;
}): string {
  const caption =
    props.centerLabel ||
    (!props.metric || props.metric === "value" ? "Total" : props.metric);
  // (둘째 줄 — ADR-352 Phase 7 `centerNote`. 배치 함수 `centerTotalLabels` 가 줄을 가른다.)
  return props.centerNote ? `${caption}\n${props.centerNote}` : caption;
}

/**
 * 합계 숫자의 배율 — 기본 1.8 배, 구멍이 크면 구멍 반지름의 0.36 배까지 (3 배 상한, 구멍 폭의 3/4 안). 구멍보다 넓으면
 * (숫자 줄의 현 — 가운데에서 `lift` 자 위) 글자 크기까지 줄이고, 그래도 넘치면 0.
 */
function totalScale(
  text: string,
  hole: number,
  fontSize: number,
  lift: number,
): number {
  const width = Math.max(1, approxTextWidth(text, fontSize));
  let scale = Math.max(
    1.8,
    Math.min((hole * 0.36) / fontSize, (hole * 1.5) / width, 3),
  );
  const over = () =>
    Math.hypot((width * scale) / 2, fontSize * (lift + scale * 0.35)) > hole;
  while (scale > 1 && over()) scale = Math.max(1, scale - 0.05);
  return over() ? 0 : r2(scale);
}

export function centerTotalLabels(
  cx: number,
  cy: number,
  hole: number,
  total: number,
  caption: string,
  fontSize: number,
  totalText: (total: number) => string = formatTick,
): TextMark[] {
  if (hole < fontSize) return [];
  const [own = "", second = ""] = caption.split("\n");
  // (세 줄이 들어갈 때만 둘째 줄까지 — 아니면 설명 한 줄.)
  const note = second && hole >= fontSize * 3.2 ? second : "";
  caption = own;
  const number = totalText(total);
  // 설명까지 두 줄이 안 들어가면 숫자만 가운데에 둔다.
  const two =
    caption && hole >= fontSize * 2
      ? totalScale(number, hole, fontSize, 0.5)
      : 0;
  const fontScale = two || totalScale(number, hole, fontSize, 0);
  if (!fontScale) return [];
  // 숫자와 설명 두 줄의 가운데가 원의 가운데 — 두 줄 사이는 글자 0.35 자.
  const captionY = fontSize * (fontScale / 2 + 0.35);
  const line = two ? fitCaption(caption, hole, captionY, fontSize) : "";
  const labels: TextMark[] = [
    {
      kind: "text",
      x: r2(cx),
      y: r2(cy - fontSize * (line ? (note ? 1.05 : 0.5) : 0)),
      text: number,
      anchor: "middle",
      baseline: "middle",
      role: "value",
      // (참조의 가운데 숫자 — 굵게.)
      weight: 600,
      fontScale,
    },
  ];
  const below = note
    ? fitCaption(note, hole, captionY + fontSize * 0.75, fontSize)
    : "";
  for (const [k, text] of [line, below].entries())
    if (text)
      labels.push({
        kind: "text",
        x: r2(cx),
        y: r2(cy + captionY + fontSize * (note ? 1.3 * k - 0.55 : 0)),
        text,
        anchor: "middle",
        baseline: "middle",
        role: "tick",
      });
  return labels;
}

/**
 * 각도(도) → 원 위의 점. 12시 방향을 0° 로 두고 시계 방향.
 * 규약 정본은 `polar.ts` 의 `polarPoint` 다 (ADR-207) — 여기서는 튜플로만 바꿔 쓴다.
 * 두 극좌표 계열(파이 · radar/radial)이 같은 각도 원점을 갖도록 구현을 하나로 둔다.
 */
function polar(
  cx: number,
  cy: number,
  radius: number,
  degrees: number,
): [number, number] {
  const point = polarPoint(cx, cy, radius, degrees);
  return [point.x, point.y];
}

function circleCommands(
  cx: number,
  cy: number,
  radius: number,
  sweepFlag: 0 | 1,
): string {
  const [ax, ay] = polar(cx, cy, radius, 0);
  const [bx, by] = polar(cx, cy, radius, 180);
  const r = r2(radius);
  return `M ${ax} ${ay} A ${r} ${r} 0 1 ${sweepFlag} ${bx} ${by} A ${r} ${r} 0 1 ${sweepFlag} ${ax} ${ay} Z`;
}

/**
 * 조각 하나의 path. 360°(단일 조각)는 `A` 하나로 표현할 수 없어
 * (시작=끝이면 호가 사라진다) 반원 2개로 쪼갠다.
 *
 * `innerRadius > 0` 이면 고리 조각이다 — 바깥 호를 시계 방향으로 긋고 안쪽 호를
 * 반대 방향으로 되짚어 닫는다. 전체 고리(360°)는 두 원의 감김 방향을 반대로
 * 두고 소비처가 `evenodd` 로 뚫는다.
 */
export function arcSlicePath(
  cx: number,
  cy: number,
  radius: number,
  innerRadius: number,
  startDeg: number,
  sweepDeg: number,
): string {
  if (sweepDeg <= 0 || radius <= 0) return "";
  const inner = Math.max(0, Math.min(innerRadius, radius));
  const full = sweepDeg >= 359.999;

  if (full) {
    const outer = circleCommands(cx, cy, radius, 1);
    return inner > 0 ? `${outer} ${circleCommands(cx, cy, inner, 0)}` : outer;
  }

  const [sx, sy] = polar(cx, cy, radius, startDeg);
  const [ex, ey] = polar(cx, cy, radius, startDeg + sweepDeg);
  const largeArc = sweepDeg > 180 ? 1 : 0;
  const ro = r2(radius);

  if (inner <= 0) {
    return `M ${r2(cx)} ${r2(cy)} L ${sx} ${sy} A ${ro} ${ro} 0 ${largeArc} 1 ${ex} ${ey} Z`;
  }

  const [isx, isy] = polar(cx, cy, inner, startDeg + sweepDeg);
  const [iex, iey] = polar(cx, cy, inner, startDeg);
  const ri = r2(inner);
  return `M ${sx} ${sy} A ${ro} ${ro} 0 ${largeArc} 1 ${ex} ${ey} L ${isx} ${isy} A ${ri} ${ri} 0 ${largeArc} 0 ${iex} ${iey} Z`;
}

/**
 * 변이 나란한 틈의 조각 (reaviz `PieArcSeries` `padAngle` + `padRadius` — `calculateInnerArc` 의 d3 `arc` 를 옮긴
 * `arcPath`, 3단계 D4a). 각도는 우리 규약 (12 시 = 0°, 시계 방향) 이고 d3 `arc` 의 규약과 같다. 틈이 조각보다 넓으면 그
 * 반지름의 변이 가운데 한 점으로 모인다 (d3).
 */
export function paddedSlicePath(
  cx: number,
  cy: number,
  radius: number,
  innerRadius: number,
  startDeg: number,
  sweepDeg: number,
  padDeg: number,
  padRadius: number,
  cornerRadius: number,
): string {
  if (!(radius > 0) || !(sweepDeg > 0)) return "";
  const RAD = Math.PI / 180;
  return d3ArcPath({
    cx,
    cy,
    innerRadius: Math.max(0, Math.min(innerRadius, radius)),
    outerRadius: radius,
    startAngle: startDeg * RAD,
    endAngle: (startDeg + sweepDeg) * RAD,
    padAngle: Math.max(0, padDeg) * RAD,
    padRadius,
    cornerRadius: Math.max(0, cornerRadius),
  });
}

/**
 * 모서리가 둥근 조각 (reaviz `PieArcSeries` · `RadialGaugeArc` 의 `cornerRadius` — 2026-12-01). DOM 의 Recharts
 * `Sector` (`getSectorWithCorner` — recharts 3.11.2 `shape/Sector.js`) 와 같은 기하를 옮겼다: 좁은 조각은 d3-shape
 * 처럼 모서리 반지름을 줄여 맞춘다. 각도는 우리 규약 (12 시 = 0°, 시계 방향) 이고 안에서 Recharts 규약 (3 시 = 0°,
 * 반시계) 으로 바꾼다. 모서리가 없거나 한 바퀴면 `arcSlicePath`.
 */
export function roundedSlicePath(
  cx: number,
  cy: number,
  radius: number,
  innerRadius: number,
  startDeg: number,
  sweepDeg: number,
  cornerRadius: number,
): string {
  const corner = Math.max(
    0,
    Math.min(cornerRadius, (radius - innerRadius) / 2),
  );
  if (!(corner > 0) || sweepDeg >= 359.999 || sweepDeg <= 0 || radius <= 0)
    return arcSlicePath(cx, cy, radius, innerRadius, startDeg, sweepDeg);
  const RAD = Math.PI / 180;
  const at = (r: number, a: number) => ({
    x: r2(cx + r * Math.cos(-a * RAD)),
    y: r2(cy + r * Math.sin(-a * RAD)),
  });
  const startAngle = 90 - startDeg;
  const endAngle = 90 - (startDeg + sweepDeg);
  const sign = Math.sign(endAngle - startAngle);
  const delta = Math.abs(startAngle - endAngle);
  const tangent = (
    r: number,
    angle: number,
    s: number,
    external: boolean,
    c: number,
  ) => {
    const centerRadius = c * (external ? 1 : -1) + r;
    const theta = Math.asin(c / centerRadius) / RAD;
    const centerAngle = angle + s * theta;
    return {
      circle: at(r, centerAngle),
      line: at(centerRadius * Math.cos(theta * RAD), angle),
      theta,
    };
  };
  const fit = delta < 180;
  const sinHalf = Math.sin((delta / 2) * RAD);
  const outerC = fit
    ? Math.min(corner, (radius * sinHalf) / (1 + sinHalf))
    : corner;
  const inner = Math.max(0, Math.min(innerRadius, radius));
  const innerC = fit
    ? Math.min(corner, (inner * sinHalf) / (1 - sinHalf))
    : corner;
  const so = tangent(radius, startAngle, sign, false, outerC);
  const eo = tangent(radius, endAngle, -sign, false, outerC);
  const outerArc = delta - so.theta - eo.theta;
  const ro = r2(radius);
  const co = r2(outerC);
  const ccw = +(sign < 0);
  let d =
    `M ${so.line.x} ${so.line.y} A ${co} ${co} 0 0 ${ccw} ${so.circle.x} ${so.circle.y} ` +
    `A ${ro} ${ro} 0 ${+(outerArc > 180)} ${ccw} ${eo.circle.x} ${eo.circle.y} ` +
    `A ${co} ${co} 0 0 ${ccw} ${eo.line.x} ${eo.line.y}`;
  if (inner > 0) {
    const si = tangent(inner, startAngle, sign, true, innerC);
    const ei = tangent(inner, endAngle, -sign, true, innerC);
    const innerArc = delta - si.theta - ei.theta;
    const ri = r2(inner);
    const ci = r2(innerC);
    d +=
      ` L ${ei.line.x} ${ei.line.y} A ${ci} ${ci} 0 0 ${ccw} ${ei.circle.x} ${ei.circle.y} ` +
      `A ${ri} ${ri} 0 ${+(innerArc > 180)} ${+(sign > 0)} ${si.circle.x} ${si.circle.y} ` +
      `A ${ci} ${ci} 0 0 ${ccw} ${si.line.x} ${si.line.y} Z`;
  } else d += ` L ${r2(cx)} ${r2(cy)} Z`;
  return d;
}

/** 구 API — 속이 찬 조각. */
export function arcPath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  sweepDeg: number,
): string {
  return arcSlicePath(cx, cy, radius, 0, startDeg, sweepDeg);
}

interface Slice {
  categoryIndex: number;
  magnitude: number;
  raw: number;
}

function slicesOf(
  grid: SeriesGrid,
  seriesIdx: number,
): {
  slices: Slice[];
  total: number;
} {
  const series = grid.series[seriesIdx];
  const slices: Slice[] = [];
  let total = 0;
  if (!series) return { slices, total };
  for (let ci = 0; ci < grid.categories.length; ci++) {
    const v = series.values.get(ci);
    if (v === undefined) continue;
    // 음수는 각도를 만들 수 없다 — 절대값으로 비중을 낸다 (파이에 음수를 넣은
    //   입력을 버리지 않고 크기로 해석. 부호는 파이가 표현할 수 없는 축이다).
    const magnitude = Math.abs(v);
    if (magnitude === 0) continue;
    slices.push({ categoryIndex: ci, magnitude, raw: v });
    total += magnitude;
  }
  return { slices, total };
}

/**
 * 원 (바깥 링) 의 반지름 — 값 라벨이 켜졌으면 바깥 이름표 자리만큼 작다 (`pieLabeledRadius`). scene
 * (`buildPieMarks`) 과 DOM (Recharts 원형 · 누적 링) 이 같은 식을 쓴다 — 조각 히트 (`PieHit`) 는 첫 시리즈가 비면
 * 없어서 반지름 출처로 쓰지 않는다.
 */
export function pieOuterRadius(
  plot: Rect,
  fontSize: number,
  showValueLabels: boolean,
): number {
  return showValueLabels
    ? pieLabeledRadius(plot, fontSize)
    : Math.min(plot.w, plot.h) / 2;
}

export function buildPieMarks(input: PieMarkInput): PieMarks {
  const {
    grid,
    plot,
    seriesCount,
    showValueLabels,
    labelText,
    innerRadius,
    showTotal,
    totalCaption,
    totalText,
    stackMode,
    fontSize,
  } = input;
  const marks: PathMark[] = [];
  const labels: TextMark[] = [];
  let leaders: PathMark[] = [];
  let outsideLabels: TextMark[] = [];
  let hit: PieHit | null = null;
  const cells: PieMarks["cells"] = [];
  let hitRing = -1;
  const hitCategories = new Set<number>();

  const cx = plot.x + plot.w / 2;
  const cy = plot.y + plot.h / 2;
  // 값 라벨 = 바깥 링의 원 밖 이름표 (reaviz `PieArcLabel` — 사용자 결정 2026-11-30) — 원이 이름표 자리만큼 작다
  //   (`polarGeometry` 와 같은 식). 안쪽 링 (누적 시리즈) 의 라벨은 링 안 그대로다.
  const outerRadius = pieOuterRadius(plot, fontSize, showValueLabels);
  const outside: PieLabelSlice[] = [];
  if (outerRadius <= 0 || grid.series.length === 0)
    return { marks, leaders, outsideLabels, labels, hit, cells };

  const holeRatio = Math.min(Math.max(innerRadius, 0), 90) / 100;
  const holeRadius = r2(outerRadius * holeRatio);
  // 링은 누적 모드에서만 나눈다 — dodged 파이는 첫 시리즈만 그린다 (겹쳐 그리면
  //   뒤 시리즈가 통째로 가려져 화면에 없는 데이터가 된다).
  const ringCount = stackMode === "none" ? 1 : grid.series.length;
  const ringBand = (outerRadius - holeRadius) / ringCount;
  const palette = Math.max(1, seriesCount);

  let grandTotal = 0;

  for (let si = 0; si < ringCount; si++) {
    const { slices, total } = slicesOf(grid, si);
    if (total === 0) continue;
    grandTotal += total;

    const ringOuter = outerRadius - ringBand * si;
    const ringInner =
      ringCount > 1 ? ringOuter - ringBand + RING_GAP : holeRadius;
    if (ringOuter - ringInner <= 0) continue;

    if (!hit) {
      hitRing = si;
      hit = {
        center: {
          x: r2(cx),
          y: r2(cy),
          outer: r2(ringOuter),
          inner: r2(ringInner),
        },
        slices: [],
      };
    }

    const shape = input.shape ?? chartPieShape({});
    // 틈 반지름이 있으면 각도는 틈 없이 나누고 (reaviz 의 d3 `pie` 는 padAngle 을 받지 않는다) 조각 path 가 변을 민다.
    const radial = slices.length > 1 && shape.padRadius > 0;
    const pad = slices.length > 1 && !radial ? shape.padAngle : 0;
    const half = shape.half;
    const real = half
      ? 180 - (slices.length - 1) * pad
      : 360 - slices.length * pad;
    const maxMagnitude = Math.max(...slices.map((s) => s.magnitude));
    let angle = half ? -90 : 0;
    for (const [k, slice] of slices.entries()) {
      if (k > 0) angle += pad;
      const sweep = (slice.magnitude / total) * real;
      const sliceOuter = pieSliceOuter(
        ringOuter,
        ringInner,
        slice.magnitude,
        maxMagnitude,
        shape.explode,
      );
      const d = radial
        ? paddedSlicePath(
            cx,
            cy,
            sliceOuter,
            ringInner,
            angle,
            sweep,
            shape.padAngle,
            shape.padRadius,
            shape.cornerRadius,
          )
        : roundedSlicePath(
            cx,
            cy,
            sliceOuter,
            ringInner,
            angle,
            sweep,
            shape.cornerRadius,
          );
      const midAngle = angle + sweep / 2;
      cells.push({
        ci: slice.categoryIndex,
        si,
        r0: r2(ringInner),
        // (explode — 그린 조각의 바깥 반지름. 고리 바깥까지 잡으면 조각 밖 빈 자리가 히트다.)
        r1: r2(sliceOuter),
        start: angle,
        sweep,
      });
      if (hit && (si === hitRing || !hitCategories.has(slice.categoryIndex))) {
        hitCategories.add(slice.categoryIndex);
        hit.slices.push({
          categoryIndex: slice.categoryIndex,
          start: angle,
          sweep,
          raw: slice.raw,
          ...(si === hitRing && sliceOuter === ringOuter
            ? {}
            : { ring: { inner: r2(ringInner), outer: r2(sliceOuter) } }),
        });
      }
      angle += sweep;
      if (!d) continue;
      // 조각 색 — 범례 흐리기 색 번호도 같다 (값 라벨 · 이름표가 범례를 따라 흐린다, 사용자 2026-12-01).
      //   (ADR-327 Phase 2 — 선택 밖 칸 (고리 = 격자 시리즈 자리) 은 neutral.)
      const colorKey = markColorIndex(
        grid,
        slice.categoryIndex,
        0,
        true,
        palette,
        si,
      );
      marks.push({
        kind: "path",
        d,
        // 조각별 bbox 를 정확히 재려면 호의 극점 판정이 필요하다. 원 전체 bbox 는
        //   항상 상위집합이라 컬링이 오판하지 않는다 (R9 요구는 상위집합).
        bbox: {
          x: r2(cx - ringOuter),
          y: r2(cy - ringOuter),
          w: r2(ringOuter * 2),
          h: r2(ringOuter * 2),
        },
        // 파이는 시리즈가 아니라 **범주**가 색을 가른다 (조각마다 다른 색).
        fillSeries: colorKey,
        // 고리는 바깥/안쪽 두 경로가 겹친다 — evenodd 라야 구멍이 뚫린다.
        ...(ringInner > 0 ? { fillRule: "evenodd" as const } : {}),
      });

      if (showValueLabels && si === 0) {
        outside.push({
          mid: midAngle,
          sweep,
          text: labelText(slice.categoryIndex, slice.raw),
          colorKey,
        });
      } else if (showValueLabels) {
        const text = labelText(slice.categoryIndex, slice.raw);
        if (text !== "") {
          // 링 두께의 중앙 — 속이 찬 파이는 반지름의 62% (중심은 조각끼리 겹치고
          //   테두리는 잘린다).
          const radius =
            ringInner > 0 ? (ringOuter + ringInner) / 2 : ringOuter * 0.62;
          const [lx, ly] = polar(cx, cy, radius, midAngle);
          labels.push({
            kind: "text",
            x: lx,
            y: ly,
            text,
            anchor: "middle",
            baseline: "middle",
            role: "value",
            colorKey,
          });
        }
      }
    }
  }

  if (marks.length === 0)
    return { marks, leaders, outsideLabels, labels, hit: null, cells };
  if (outside.length > 0) {
    const placed = pieOutsideLabels({
      cx,
      cy,
      outer: outerRadius,
      plot,
      slices: outside,
      fontSize,
      allLabels: input.shape?.allLabels === true,
    });
    leaders = placed.leaders;
    outsideLabels = placed.labels;
  }

  // 구멍 안 합계 — 구멍이 글자보다 작으면 그리지 않는다.
  const innermost =
    ringCount > 1
      ? outerRadius - ringBand * (ringCount - 1) - ringBand + RING_GAP
      : holeRadius;
  const textY = pieCenterTextY(cy, innermost, input.shape?.half === true);
  labels.push(
    ...centerLabels(
      cx,
      textY,
      innermost,
      fontSize,
      {
        showTotal,
        total: grandTotal,
        totalCaption,
        totalText,
        caption: input.centerCaption,
      },
      input.centerLive,
    ),
  );

  return { marks, leaders, outsideLabels, labels, hit, cells };
}
