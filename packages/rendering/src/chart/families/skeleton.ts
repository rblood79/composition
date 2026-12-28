/**
 * ADR-352 Phase 7 — 데이터가 없는 차트의 자리 모양 (조회 중 · 연결 전). 그 종류의 장면 계산을 그대로 쓰고 이름도 뜻도 없는 행을
 * 넣은 뒤, 글자는 막대로 · 색은 회색으로 바꾼다. 수치 · 가리킬 대상 · 범례 항목은 남기지 않는다 — 자리만 차지한다.
 *
 * `look` 처럼 종류가 아닌 묶음이다: 자리 모양을 그릴 때만 받는다. 표본 (`<family>Samples.ts`) 은 쓰지 않는다 — Publish 에는 없다.
 */
import { CHART_DEFAULT_PROPS } from "../metrics";
import { CHART_ROLE_KEYS } from "../roles";
import { approxTextWidth, r2 } from "../scales";
import type {
  ChartMetrics,
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
  ChartType,
  LineMark,
  Mark,
  PathFillGradient,
  PathMark,
  RectMark,
  TextMark,
} from "../types";
import type { ChartFamily, ChartSceneOf } from "./types";

/** 그림의 모양 · 방향 · 자리를 정하는 설정만 남긴다 — 필드 · 레이어 · 서식 · 조작은 그 차트의 데이터를 전제한다. */
const SHAPE_KEYS: readonly (keyof ChartProps)[] = [
  "chartType",
  "orientation",
  "itemLayout",
  "stackType",
  "curve",
  "showDots",
  "innerRadius",
  "startAngle",
  "endAngle",
  "pieSpan",
  "arcWidth",
  "arcWidthValue",
  "gridType",
  "showSpokes",
  "gridRings",
  "fillGrid",
  "fillArea",
  "showAxis",
  "axisLine",
  "gridLine",
  "gridDirection",
  "gridFade",
  "edgeFade",
  "xAxisPosition",
  "yAxisPosition",
  "tickDensity",
  "tickLabels",
  "tickLabelAxis",
  "showLegend",
  "legendPosition",
  "shape",
  "funnelOrientation",
  "barListType",
  "cells",
  "columns",
  "curvedBars",
  "barRadius",
  "barPadding",
  "barGap",
  "treeLayout",
  "calendarView",
  "weekStart",
  "projection",
  "lineWidth",
  "showLine",
  "streamOffset",
  "vennLayout",
  "tilePadding",
  "cellRadius",
  "cellPadding",
  "nodeWidth",
  "nodePadding",
  "cornerRadius",
];

const NAMES = ["Aeroxu", "Belomira", "Cadio", "Dovelin", "Elsa", "Foramine"];
const name = (i: number) => NAMES[i % NAMES.length]! + "x".repeat(i / 6);
const wave = (i: number, k = 0) =>
  Math.round(52 + 26 * Math.sin(i * 1.15 + k * 1.9) + 14 * Math.cos(i * 0.6));
const list = (n: number, row: (i: number) => ChartRow): ChartRow[] =>
  Array.from({ length: n }, (_, i) => row(i));
const grid = (n: number, m: number, row: (i: number, k: number) => ChartRow) =>
  list(n * m, (i) => row(Math.floor(i / m), i % m));
const day = (i: number) =>
  new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
/** −1 ~ 1 에 고르지 않게 흩어진 값 (난수 없이). */
const scatter = (i: number) => {
  const at = Math.sin(i * 12.9898) * 43758.5453;
  return (at - Math.floor(at)) * 2 - 1;
};
const bell = (i: number) =>
  (scatter(i) + scatter(i + 71) + scatter(i + 137)) / 3;

const one = (n: number) =>
  list(n, (i) => ({ category: name(i), value: wave(i) }));
const several = (n: number, m: number) =>
  grid(n, m, (i, k) => ({
    category: name(i),
    series: name(k),
    value: wave(i, k),
  }));
const PLACES: readonly (readonly [number, number])[] = [
  [-100, 40],
  [-60, -15],
  [10, 48],
  [25, 5],
  [78, 22],
  [120, 32],
  [138, -26],
];
const places = () =>
  PLACES.map(([category, value], i) => ({
    category,
    value,
    size: 20 + i * 12,
  }));

const ROWS: Partial<Record<ChartType, () => ChartRow[]>> = {
  area: () => one(12),
  line: () => one(12),
  bar: () => one(7),
  pie: () => one(5),
  radial: () => one(4),
  radar: () => one(6),
  scatter: () =>
    list(36, (i) => ({ category: day(i), value: 50 + 40 * bell(i) })),
  bubble: () => one(8),
  venn: () => [
    { category: "A", value: 90 },
    { category: "B", value: 80 },
    { category: "C", value: 70 },
    { category: "A|B", value: 26 },
    { category: "B|C", value: 22 },
    { category: "A|C", value: 20 },
    { category: "A|B|C", value: 8 },
  ],
  wordCloud: () => one(14),
  map: () => places().map((row) => ({ ...row, label: "" })),
  gauge: () => [{ category: name(0), value: 64 }],
  meter: () => [{ label: name(0), value: 64 }],
  bullet: () =>
    list(4, (i) => ({ category: name(i), value: wave(i), goal: 78 })),
  dumbbell: () =>
    list(6, (i) => ({
      category: name(i),
      start: 30 + 4 * i,
      end: 52 + wave(i) / 3,
    })),
  segmented: () => one(5),
  waffle: () => one(3),
  funnel: () => list(4, (i) => ({ category: name(i), value: 100 * 0.68 ** i })),
  pareto: () => list(7, (i) => ({ category: name(i), value: 100 * 0.72 ** i })),
  waterfall: () =>
    [80, 24, -14, 18, -22].map((value, i) => ({
      category: name(i),
      value,
      ...(i === 0 ? { kind: "total" } : {}),
    })),
  sparkline: () => list(24, (i) => ({ category: day(i), value: wave(i / 2) })),
  barList: () => list(6, (i) => ({ category: name(i), value: 100 * 0.8 ** i })),
  radialArea: () =>
    list(24, (i) => ({
      category: `${String(i).padStart(2, "0")}:00`,
      value: wave(i / 2),
    })),
  radialScatter: () =>
    list(48, (i) => ({
      category: `${String(i % 24).padStart(2, "0")}:00`,
      value: 60 + 30 * scatter(i),
    })),
  radialColumn: () => one(8),
  sonar: () =>
    grid(30, 2, (i, k) => ({
      category: `${String(i).padStart(2, "0")}:00`,
      series: name(k),
      value: wave(i / 2, k),
    })),
  marimekko: () => several(4, 3),
  stream: () => several(12, 3),
  bump: () =>
    grid(6, 4, (i, k) => ({
      category: name(i),
      series: name(k),
      rank: i > 2 && k > 1 ? 6 - k : k + 1,
    })),
  slope: () =>
    grid(2, 5, (i, k) => ({
      category: name(i),
      series: name(k),
      value: 20 + k * 16 + (i ? (k % 2 ? -9 : 8) : 0),
    })),
  skyline: () => several(9, 3),
  histogram: () => list(180, (i) => ({ value: 50 + 46 * bell(i) })),
  ecdf: () => list(60, (i) => ({ value: 50 + 46 * bell(i) })),
  box: () =>
    grid(4, 30, (i, k) => ({
      category: name(i),
      value: 40 + i * 5 + 30 * bell(i * 97 + k),
    })),
  beeswarm: () =>
    grid(4, 26, (i, k) => ({
      category: name(i),
      value: 40 + i * 4 + 34 * bell(i * 97 + k),
    })),
  ridgeline: () =>
    grid(5, 40, (i, k) => ({
      category: name(i),
      value: 40 + i * 5 + 34 * bell(i * 97 + k),
    })),
  heatmap: () =>
    grid(8, 5, (i, k) => ({
      category: name(i),
      row: name(k),
      value: wave(i, k),
    })),
  calendar: () => list(364, (i) => ({ category: day(i), value: wave(i) })),
  candlestick: () =>
    list(30, (i) => {
      const open = 60 + wave(i / 3) / 2;
      const close = 60 + wave((i + 1) / 3) / 2;
      return {
        category: day(i),
        open,
        value: close,
        high: Math.max(open, close) + 4,
        low: Math.min(open, close) - 4,
      };
    }),
  parallel: () =>
    list(8, (i) => ({
      label: name(i),
      a: wave(i),
      b: wave(i, 1),
      c: wave(i, 2),
      d: wave(i, 3),
    })),
  treemap: () =>
    grid(3, 3, (i, k) => ({
      group: name(i),
      category: name(k),
      value: 60 / (i + k + 1),
    })),
  sunburst: () =>
    grid(3, 3, (i, k) => ({
      group: name(i),
      category: name(k),
      value: 60 / (i + k + 2),
    })),
  sankey: () =>
    [
      [0, 3, 30],
      [1, 3, 18],
      [1, 4, 16],
      [2, 4, 20],
      [3, 5, 34],
      [4, 5, 22],
    ].map(([from, to, value]) => ({
      source: name(from!),
      target: name(to!),
      value: value!,
    })),
  chord: () =>
    grid(4, 3, (i, k) => ({
      source: name(i),
      target: name((i + k + 1) % 4),
      value: wave(i, k),
    })),
  hexbin: () =>
    list(320, (i) => {
      const x = bell(i) * 50;
      return { category: 50 + x, value: 50 + x * 0.7 + 22 * bell(i + 900) };
    }),
  density2d: () =>
    list(120, (i) => ({
      category: (i % 2 ? 30 : 72) + 26 * bell(i),
      value: (i % 2 ? 66 : 34) + 24 * bell(i + 900),
    })),
  vectorField: () =>
    grid(12, 7, (i, k) => ({
      category: i,
      value: k,
      u: Math.cos((i + k) / 5) * 6,
      v: Math.sin((i - k) / 4) * 6,
    })),
  nodeTree: () =>
    list(13, (i) => ({
      target: name(i),
      source: i === 0 ? "" : name(Math.floor((i - 1) / 3)),
    })),
  nodeLink: () =>
    list(17, (i) => ({
      source: name(i < 3 ? i : (i - 3) % 3),
      target: name(i < 3 ? (i + 1) % 3 : i),
      value: 1,
    })),
  choropleth: () =>
    ["840", "076", "250", "356", "036", "566"].map((category, i) => ({
      category,
      value: 1 + (i % 3),
    })),
  bubbleMap: places,
  globe: places,
  routeMap: () =>
    PLACES.slice(1).map(([longitude, latitude], i) => ({
      category: PLACES[0]![0],
      value: PLACES[0]![1],
      longitude,
      latitude,
      size: 2 + (i % 3),
    })),
};

const PROPS: Partial<Record<ChartType, Partial<ChartProps>>> = {
  gauge: { valueMin: 0, valueMax: 100 },
  meter: { valueMin: 0, valueMax: 100 },
  scatter: { dimensionScale: "time" },
  parallel: { dataMode: "columns", valueFields: ["a", "b", "c", "d"] },
  globe: { centerLongitude: 20, centerLatitude: 10, graticule: "30" },
  choropleth: { graticule: "30" },
  bubbleMap: { graticule: "30" },
  routeMap: { graticule: "30" },
};

const FILL = 0.4;
const STROKE = 0.55;
const BAR_HEIGHT = 6;

/** 값 단계 (`step-0` ~ `step-4`) 의 농담은 남긴다 — 칸의 모양이 그것으로 읽힌다. */
const fillOf = (
  paint: ChartPaintRole | undefined,
  own = 1,
  /** 맞닿은 계열 · 조각은 농담으로 갈린다. */
  series = 0,
): number =>
  paint?.startsWith("step-")
    ? 0.12 + 0.1 * Number(paint.slice(5))
    : r2(FILL * Math.min(1, own) * (1 - 0.22 * (Math.max(0, series) % 3)));

/** 색은 빼고 농담만 — 진한 끝도 다른 칸보다 진하지 않게. */
const plainGradient = (gradient: PathFillGradient): PathFillGradient => {
  const top = Math.max(...gradient.stops.map((stop) => stop.opacity));
  return {
    ...gradient,
    stops: gradient.stops.map(({ offset, opacity }) => ({
      offset,
      opacity: top > FILL ? r2((opacity / top) * FILL) : opacity,
    })),
  };
};

function grayPath(mark: PathMark): PathMark {
  const filled = mark.fillSeries !== undefined || mark.fillPaint !== undefined;
  const drawn =
    mark.strokeSeries !== undefined ||
    (mark.strokePaint !== undefined &&
      mark.strokePaint !== "halo" &&
      mark.strokePaint !== "surface");
  return {
    kind: "path",
    d: mark.d,
    bbox: mark.bbox,
    ...(mark.strokeD ? { strokeD: mark.strokeD } : {}),
    ...(mark.fillRule ? { fillRule: mark.fillRule } : {}),
    ...(mark.role ? { role: mark.role } : {}),
    ...(mark.fillRole ? { fillRole: mark.fillRole } : {}),
    ...(mark.fade ? { fade: mark.fade } : {}),
    ...(mark.clip ? { clip: mark.clip } : {}),
    ...(mark.dash ? { dash: mark.dash } : {}),
    ...(mark.strokeWidth !== undefined
      ? { strokeWidth: mark.strokeWidth }
      : {}),
    ...(mark.strokeCap ? { strokeCap: mark.strokeCap } : {}),
    ...(filled
      ? {
          fillPaint: "neutral" as const,
          fillOpacity: fillOf(
            mark.fillPaint,
            mark.fillOpacity,
            mark.fillSeries,
          ),
          ...(mark.fillGradient
            ? { fillGradient: plainGradient(mark.fillGradient) }
            : {}),
        }
      : {}),
    ...(drawn
      ? {
          strokePaint: "neutral" as const,
          strokeOpacity: STROKE * (mark.strokeOpacity ?? 1),
        }
      : mark.strokePaint
        ? {
            strokePaint: mark.strokePaint,
            ...(mark.strokeOpacity !== undefined
              ? { strokeOpacity: mark.strokeOpacity }
              : {}),
          }
        : {}),
  };
}

const grayRect = (mark: RectMark): RectMark => ({
  kind: "rect",
  x: mark.x,
  y: mark.y,
  w: mark.w,
  h: mark.h,
  seriesIndex: 0,
  fillPaint: "neutral",
  fillOpacity: fillOf(mark.fillPaint, mark.fillOpacity, mark.seriesIndex),
  ...(mark.fillGradient
    ? { fillGradient: plainGradient(mark.fillGradient) }
    : {}),
  ...(mark.radius !== undefined ? { radius: mark.radius } : {}),
});

const grayLine = (mark: LineMark): LineMark => ({
  kind: "line",
  x1: mark.x1,
  y1: mark.y1,
  x2: mark.x2,
  y2: mark.y2,
  role: mark.role,
  ...(mark.width !== undefined ? { width: mark.width } : {}),
  ...(mark.dash ? { dash: mark.dash } : {}),
  ...(mark.fade ? { fade: mark.fade } : {}),
  ...(mark.paint || mark.role === "reference"
    ? { paint: "neutral" as const, opacity: STROKE }
    : mark.opacity !== undefined
      ? { opacity: mark.opacity }
      : {}),
});

/** 이름 자리의 막대. 수치와 칠한 칸 위의 글자는 자리도 남기지 않는다. */
function wordBar(mark: TextMark, fontSize: number, axis: boolean): Mark[] {
  if (
    !axis &&
    (/\d/.test(mark.text) ||
      mark.inkOn !== undefined ||
      mark.paint === "on-fill")
  )
    return [];
  const size = fontSize * (mark.fontScale ?? 1);
  const h = Math.max(BAR_HEIGHT, r2(size / 2));
  const w = mark.angle
    ? size
    : Math.max(
        size,
        Math.min(
          size * 5,
          approxTextWidth(mark.title ?? mark.text, size) * 0.8,
        ),
      );
  if (mark.text.trim() === "") return [];
  const x =
    mark.angle || mark.anchor === "middle"
      ? mark.x - w / 2
      : mark.anchor === "end"
        ? mark.x - w
        : mark.x;
  const y =
    mark.baseline === "top"
      ? mark.y + (size - h) / 2
      : mark.baseline === "bottom"
        ? mark.y - (size + h) / 2
        : mark.y - h / 2;
  return [
    {
      kind: "rect",
      x: r2(x),
      y: r2(y),
      w: r2(w),
      h,
      seriesIndex: 0,
      fillPaint: "neutral",
      fillOpacity: FILL,
      radius: h / 2,
    },
  ];
}

const gray = (mark: Mark, fontSize: number): Mark[] =>
  mark.kind === "text"
    ? wordBar(mark, fontSize, false)
    : [
        mark.kind === "path"
          ? grayPath(mark)
          : mark.kind === "rect"
            ? grayRect(mark)
            : grayLine(mark),
      ];

/** 그 차트의 자리 모양을 낼 입력 — 모양 설정과 이름 없는 행. */
export function chartSkeletonInput(props: ChartProps): {
  props: ChartProps;
  rows: readonly ChartRow[];
} {
  const own: Record<string, unknown> = { ...CHART_DEFAULT_PROPS };
  for (const key of SHAPE_KEYS)
    if (props[key] !== undefined) own[key] = props[key];
  // (역할은 표의 기본 열 이름으로 읽힌다.)
  for (const key of CHART_ROLE_KEYS) delete own[key];
  return {
    props: {
      ...own,
      isAnimationActive: false,
      showTooltip: false,
      showValueLabels: false,
      ...PROPS[props.chartType],
    } as ChartProps,
    rows: ROWS[props.chartType]?.() ?? one(6),
  };
}

function skeletonScene(
  compute: ChartSceneOf,
  props: ChartProps,
  size: ChartSize,
  metrics: ChartMetrics,
): ChartScene {
  const input = chartSkeletonInput(props);
  const drawn = compute(input.props, input.rows, size, metrics);
  const { fontSize } = metrics;
  // (너무 작은 상자 · 받지 못한 묶음 — 자리도 비운다.)
  if (drawn.empty) return { ...drawn, marks: [], diagnostics: undefined };
  const words = [
    ...drawn.axes.flatMap((axis) =>
      axis.ticks.flatMap((tick) => wordBar(tick, fontSize, true)),
    ),
    ...(drawn.legend?.items.flatMap((item) => [
      grayRect(item.swatch),
      ...wordBar(item.text, fontSize, true),
    ]) ?? []),
  ];
  return {
    size: drawn.size,
    plot: drawn.plot,
    marks: [...drawn.marks.flatMap((mark) => gray(mark, fontSize)), ...words],
    axes: drawn.axes.map((axis) => ({ ...axis, ticks: [] })),
    legend: null,
    tooltip: null,
    empty: false,
  };
}

export const skeletonFamily: ChartFamily = {
  id: "skeleton",
  skeleton: skeletonScene,
  buildScene: () => {
    throw new Error("CHART_SKELETON_DRAWS_NO_TYPE");
  },
  sample: () => [],
  sampleProps: () => ({}),
};
