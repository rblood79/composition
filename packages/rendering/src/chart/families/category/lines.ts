/**
 * ADR-306 Phase 3 — category family 의 선 · 흐름 종류 4: sparkline · stream · bump · slope.
 * 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/charts/{sparkline,stream,bump,slope}.tsx`) 을 따른다.
 * stream · bump 는 시리즈 격자 (`buildSeriesGrid` — 같은 (범주, 시리즈) 는 합산) 를 지난다
 * (breakdown §4.2 — category family 만 격자를 쓴다).
 */
import { isChartMarkPattern } from "../../markPatterns";
import { chartSyncGroup } from "../../brushKinds";
import {
  chartDetailOn,
  chartEmphasisOn,
  chartHoverPointOf,
  chartSpotlightOn,
} from "../../hoverKinds";
import { hoverStrokeMark } from "../../marks/seriesStyle";
import { areaFillGradient } from "../../marks/area";
import {
  AREA_FILL_BASE_OPACITY,
  uniformFillGradient,
} from "../../marks/gradientStops";
import { chartItemLooks } from "../../marks/itemLook";
import { chartSignIdentity, seriesIdentity } from "../../presentation";
import { chartActiveForm } from "../../roles";
import {
  hasHighlight,
  highlightColor,
  highlightIndex,
  highlightSet,
} from "../../highlight";
import { curveCommands, monotoneTangents } from "../../curves";
import type { AxialPoint } from "../../curves";
import { circleShape } from "../../marks/dots";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import {
  buildSeriesGrid,
  seriesCellRows,
  seriesLabel,
  seriesTotals,
} from "../../series";
import { chartCellKeys } from "../../selection";
import { markSelectKeys, markSelectTargets } from "../../selectionPaint";
import type {
  AxisScene,
  ChartCurve,
  ChartPaintRole,
  ChartTarget,
  ChartTargetPart,
  LineMark,
  Mark,
  PathFillGradient,
  PathMark,
  TextMark,
} from "../../types";
import { fieldKey, readLabel, readNumber, requireField } from "../fields";
import { fitDomain } from "../niceScale";
import {
  dodgeVertical,
  fitText,
  insideOut,
  ranks,
  CHART_LINE_HIT,
  roundRectPath,
  stack,
} from "../shapes";
import {
  argMax,
  argMin,
  categoryLabels,
  evenX,
  finiteExtent,
  hiddenEmptyScene,
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  stayFor,
  truncated,
  type CategoryContext,
  type FamilyLegendItem,
} from "./common";
import { chartHiddenSet } from "../../hiddenSeries";
import {
  chartSeriesLookup,
  chartSeriesFill,
  chartSeriesItems,
  chartSeriesName,
  chartSeriesStroke,
  chartSeriesSwatch,
  type ChartSeriesItem,
} from "../../seriesItems";

/** reaviz `AreaSparklineChart` 면 gradient stop (바닥 → 위, 2026-12-01). */
const SPARKLINE_AREA_STOPS = [
  { offset: 0.1, opacity: 0 },
  { offset: 0.8, opacity: 1 },
] as const;

/** 단색 면 — 바닥 0 → 꼭대기 0.35 (선이 주인공으로 남는다). */
const SPARKLINE_FADE_STOPS = [
  { offset: 0, opacity: 0 },
  { offset: 1, opacity: 0.35 },
] as const;

/** 선 굵기 — 참조 `sparkline-area` 1.5. */
const SPARKLINE_WIDTH = 1.5;
/** sparkline 의 색 자리 — 계열이 하나다. */
const FIRST_SERIES = 0;
/** 점의 바탕색 테두리 (참조 `bump-default` · `slope-default` 2px) — 선이 점에 닿기 전에 끊겨 보인다. */
const DOT_RING = { strokePaint: "surface", strokeWidth: 2 } as const;

const CURVES: readonly ChartCurve[] = ["linear", "monotone", "step"];

// ── sparkline ──────────────────────────────────────────────────────────────

export interface SparklineModel {
  labels: string[];
  values: number[];
  rows: number[];
  /** 마지막 숫자 값의 인덱스 (-1 = 없음) */
  last: number;
  /** ADR-306 Phase 6 — 표시 점 (`highlight`, 비면 `last`; −1 = 없음). */
  mark: number;
}

export function sparklineModel(ctx: CategoryContext): SparklineModel | null {
  const { props, rows, input } = ctx;
  const metric = requireField(input, "Value", props.metric);
  const dimension = fieldKey(props.dimension);
  if (!input.ok || metric === null) return null;
  const values = rows.map((row) => readNumber(row, metric));
  let last = values.length - 1;
  while (last >= 0 && !Number.isFinite(values[last])) last--;
  return {
    labels: rows.map((row, i) =>
      dimension === null ? String(i + 1) : readLabel(row, dimension),
    ),
    values,
    rows: rows.map((_, i) => i),
    last,
    // ADR-306 Phase 6 — 표시 점 (ztd sparkline `mark` → `highlight`: last · max · min · none · 이름). 비면 마지막.
    mark: highlightIndex(
      ctx.props.highlight,
      rows.map((row, i) =>
        dimension === null ? String(i + 1) : readLabel(row, dimension),
      ),
      values,
      last,
    ),
  };
}

export function sparklineScene(ctx: CategoryContext) {
  const model = sparklineModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.last < 0 || outer.w <= 0 || outer.h <= 0) return noDataScene(ctx);
  const { props, input } = ctx;
  const shape =
    props.shape === "line" || props.shape === "bar" ? props.shape : "area";
  // reaviz `SparklineChart` 프로퍼티 (2026-12-01): `interpolation` → `curve` (기본 smooth = monotone) · 면 `mask`
  //   (`AreaSparklineChart` 의 빗금) → `fillPattern` · `glow` → `glow` (선 · 막대).
  const curve = CURVES.includes(props.curve) ? props.curve : "monotone";
  // 면은 아래로 사라지는 옅은 채움 (ADR-352 — 참조 `sparkline-area`), 빗금은 고른 때만.
  const pattern = isChartMarkPattern(props.fillPattern)
    ? props.fillPattern
    : null;
  const glow = props.glow === true;
  const vals = model.values;
  const n = vals.length;
  const valText =
    props.showTotal !== false ? input.formatValue(vals[model.last]) : "";
  // ADR-352 Phase 7 — 기간의 처음에서 끝까지의 방향 (`trendColor`) · 값의 부호 (`signColors`).
  const first = vals.find((v) => Number.isFinite(v)) ?? 0;
  const signed = (v: number): ChartPaintRole =>
    v > 0 ? "positive" : v < 0 ? "negative" : "neutral";
  // (줄어드는 쪽이 좋은 값 — `betterWhen` — 은 추세의 뜻만 뒤집는다. 값의 부호는 그대로다.)
  const trend: ChartPaintRole | undefined =
    props.trendColor === true
      ? signed(
          (vals[model.last]! - first) * (props.betterWhen === "lower" ? -1 : 1),
        )
      : undefined;
  const fill = trend
    ? { fillPaint: trend }
    : { fillSeries: FIRST_SERIES, fillOpacity: 1 };
  /** 채움의 명암 — 끄면 (`shapeGradient: false`) 고른 불투명도. */
  const shade = (gradient: PathFillGradient, opacity: number) =>
    props.shapeGradient === false
      ? uniformFillGradient(gradient, opacity)
      : gradient;
  const valPaint =
    props.signColors === true ? signed(vals[model.last]!) : trend;
  const valScale = 1.2;
  const valW = valText ? approxTextWidth(valText, fontSize * valScale) + 10 : 0;
  const x0 = outer.x + 2;
  const x1 = Math.max(x0 + 1, outer.x + outer.w - valW - 4);
  const [mn, mx] = finiteExtent(vals);
  const domain: [number, number] =
    shape === "bar"
      ? [Math.min(0, mn), Math.max(0, mx) || (mn < 0 ? 0 : 1)]
      : [mn, mx === mn ? mn + 1 : mx];
  // 위아래 여백 (5 · 4) 은 낮은 상자에서 높이의 절반까지만 — 표의 칸처럼 낮으면 위아래가 뒤바뀌어 오르는 값이 내려갔다.
  const tight = Math.min(1, outer.h / 18);
  const y = linearScale(domain, [
    outer.y + outer.h - 4 * tight,
    outer.y + 5 * tight,
  ]);
  // 예산 — 2px 에 점 하나보다 촘촘하면 묶음마다 대표 하나 (마지막 · 0 에서 먼 값).
  const per = Math.max(1, Math.ceil(n / Math.max(1, (x1 - x0) / 2)));
  const bw = Math.max(1, ((x1 - x0) / Math.max(1, n)) * per * 0.7);
  // 막대는 가운데가 점 자리라 양끝 막대의 반 폭을 안에 둔다 — 넓은 상자에서 첫 막대가 상자 밖으로 나갔다.
  const inset = shape === "bar" ? Math.min(bw / 2, (x1 - x0) / 2) : 0;
  const xs = evenX(n, x0 + inset, x1 - inset);
  let idx = vals
    .map((v, k) => (Number.isFinite(v) ? k : -1))
    .filter((k) => k >= 0);
  if (per > 1) {
    const out: number[] = [];
    let best = -1;
    let group = -1;
    for (const k of idx) {
      const g = Math.floor(k / per);
      if (g !== group) {
        if (best >= 0) out.push(best);
        group = g;
        best = k;
      } else if (
        k === model.mark ||
        (best !== model.mark && Math.abs(vals[k]) > Math.abs(vals[best]))
      )
        best = k;
    }
    if (best >= 0) out.push(best);
    idx = out;
  }
  const marks: Mark[] = [];
  /** 선 표식의 자리 — 가리킴 강조가 읽는다. */
  let lineAt = -1;
  const bbox = { x: r2(x0), y: outer.y, w: r2(x1 - x0), h: outer.h };
  if (shape === "bar") {
    const y0 = y(0);
    for (const k of idx) {
      const yy = y(vals[k]);
      const bx =
        per > 1
          ? xs(Math.min(n - 1, (Math.floor(k / per) + 0.5) * per - 0.5))
          : xs(k);
      marks.push({
        kind: "path",
        // 막대 모양 — 가리킨 점의 막대가 밝아진다 (사용자 2026-12-01).
        brighten: [`point-${k}`],
        d: roundRectPath(
          bx - bw / 2,
          Math.min(yy, y0),
          bw,
          Math.max(0.5, Math.abs(y0 - yy)),
          // 모서리 = 테마를 따르는 rule `chart.barRadius` (ADR-352 — 다른 막대와 같은 값), 좁은 막대는 폭의 절반까지.
          Math.min(ctx.metrics.barRadius, bw / 2),
        ),
        bbox: {
          x: r2(bx - bw / 2),
          y: r2(Math.min(yy, y0)),
          w: r2(bw),
          h: r2(Math.abs(y0 - yy)),
        },
        // (강조를 정한 막대만 갈린다 — 나머지는 neutral.)
        ...(props.signColors === true
          ? { fillPaint: signed(vals[k]) }
          : hasHighlight(props.highlight) && k !== model.mark
            ? { fillPaint: "neutral" as const }
            : fill),
        ...(pattern ? { fillPattern: pattern } : {}),
        ...(glow ? { glow: true } : {}),
        // 기본 막대와 같은 gradient (바닥선 쪽 0.3 → 80 % 지점 1 — 사용자 결정 2026-11-30 family gradient).
        fillGradient: shade(
          areaFillGradient(
            {
              x: r2(bx - bw / 2),
              y: r2(Math.min(yy, y0)),
              w: r2(bw),
              h: r2(Math.abs(y0 - yy)),
            },
            "vertical",
            y0,
          ),
          1,
        ),
      });
    }
  } else {
    const points = idx.map((k) => ({ along: xs(k), across: y(vals[k]) }));
    const pointIds = idx.map((k) => `point-${k}`);
    const line = curveCommands(points, curve, "vertical", true);
    if (shape === "area" && points.length > 1) {
      const floor = r2(outer.y + outer.h - 2 * tight);
      // reaviz `AreaSparklineChart` gradient — 바닥 10 % 지점 0 → 80 % 지점 1 (2026-12-01 기본값 맞추기, 그전 기본
      //   면과 같은 0.3 → 1).
      const peak = Math.min(...points.map((p) => p.across));
      marks.push({
        kind: "path",
        d: `${line} L ${r2(points[points.length - 1].along)} ${floor} L ${r2(points[0].along)} ${floor} Z`,
        bbox,
        // (ADR-327 Phase 2-e — 면 · 선은 모든 점을 잇는다: 점 하나라도 고르면 제 색.)
        ...markSelectTargets(props, pointIds),
        ...fill,
        ...(pattern ? { fillPattern: pattern } : {}),
        fillGradient: shade(
          {
            ...areaFillGradient(
              { x: bbox.x, y: r2(peak), w: bbox.w, h: r2(floor - peak) },
              "vertical",
              floor,
            ),
            stops: pattern ? SPARKLINE_AREA_STOPS : SPARKLINE_FADE_STOPS,
          },
          // (무늬는 사이가 비어 있어 옅게 하면 보이지 않는다.)
          pattern ? 1 : AREA_FILL_BASE_OPACITY,
        ),
      });
    }
    lineAt = marks.length;
    marks.push({
      kind: "path",
      d: line,
      bbox,
      ...markSelectTargets(props, pointIds),
      ...(trend ? { strokePaint: trend } : { strokeSeries: FIRST_SERIES }),
      strokeWidth: SPARKLINE_WIDTH,
      ...(glow ? { glow: true } : {}),
    });
  }
  if (props.showExtremes && n > 2)
    for (const k of [argMax(vals), argMin(vals)]) {
      if (k < 0) continue;
      const cx = r2(xs(k));
      const cy = r2(y(vals[k]));
      marks.push({
        kind: "path",
        ...circleShape(cx, cy, 2.4),
        role: "axis",
        strokeWidth: 1.3,
      });
    }
  // (끝 점은 끝 값 글자와 한 쌍이다 — 값을 끄면 고른 점만.)
  if (
    shape !== "bar" &&
    (valText || hasHighlight(props.highlight)) &&
    model.mark >= 0 &&
    Number.isFinite(vals[model.mark])
  ) {
    const cx = r2(xs(model.mark));
    const cy = r2(y(vals[model.mark]));
    marks.push({
      kind: "path",
      ...circleShape(cx, cy, 3.2),
      ...markSelectTargets(props, [`point-${model.mark}`]),
      ...fill,
    });
  }
  if (valText)
    marks.push({
      kind: "text",
      x: r2(outer.x + outer.w - 2),
      y: r2(outer.y + outer.h / 2),
      text: valText,
      anchor: "end",
      baseline: "middle",
      role: "value",
      ...(valPaint ? { paint: valPaint } : {}),
      fontScale: valScale,
    });
  const step = n > 1 ? (x1 - x0) / (n - 1) : x1 - x0;
  // 히트 띠 = 그 대표가 맡은 묶음 전체 (`per` 점). 대표 점 자리의 한 칸만 잡으면 묶음 가운데에 그린 막대의 가운데가
  //   어느 띠에도 들지 않았다 (Codex 판독 2026-12-01). `per` = 1 이면 점 한 칸 그대로.
  const bucketOf = (k: number) => {
    const from = Math.floor(k / per) * per;
    return [from, Math.min(n - 1, from + per - 1)] as const;
  };
  const spotlight = chartSpotlightOn(props);
  const points =
    shape !== "bar" && chartHoverPointOf(props, spotlight) !== "none";
  const detail = chartDetailOn(props);
  const targets: ChartTarget[] = idx.map((k) => ({
    ...(points
      ? {
          points: [
            {
              x: r2(xs(k)),
              y: r2(y(vals[k])),
              series: FIRST_SERIES,
              si: 0,
              ...(trend ? { paint: trend } : {}),
            },
          ],
        }
      : {}),
    id: `point-${k}`,
    x: r2(xs(k)),
    y: r2(y(vals[k])),
    rect: {
      x: r2(xs(bucketOf(k)[0]) - step / 2),
      y: outer.y,
      w: r2(Math.max(1, step * (bucketOf(k)[1] - bucketOf(k)[0] + 1))),
      h: outer.h,
    },
    // 선 · 면 모양은 점 하나의 그림이 없다 — Recharts 선 · 면처럼 그 자리에 점선 안내선 (사용자 2026-12-01).
    ...(shape === "bar"
      ? {}
      : { guide: { y0: outer.y, y1: r2(outer.y + outer.h) } }),
    rows: [model.rows[k]],
    title: model.labels[k],
    // (묶음에 든 sparkline — 다른 차트와 맞춰 볼 범주 이름, ADR-352 Phase 3.)
    ...(chartSyncGroup(ctx.props) ? { key: model.labels[k] } : {}),
    entries: [
      {
        label: "Value",
        text: input.formatValue(vals[k]),
        // (색 띠 = 그 점의 그림 색 — 추세 · 부호 색을 켜면 그 색이다.)
        ...(shape === "bar" && props.signColors === true
          ? { paint: signed(vals[k]!) }
          : trend
            ? { paint: trend }
            : { series: FIRST_SERIES }),
        ...(detail ? { raw: vals[k], si: 0 } : {}),
      },
    ],
  }));
  const scene = sceneOf(ctx, { marks, targets });
  if (!spotlight || shape === "bar") return scene;
  // ADR-352 Phase 2 — 가리킴 강조: 선 · 면을 흐리고 가리킨 구간만 다시 긋는다 (직교 선과 같은 표시, DOM 전용).
  const mark = hoverStrokeMark(marks[lineAt] as PathMark);
  return {
    ...scene,
    ...(mark ? { hoverLines: [{ si: 0, mark }] } : {}),
    hoverDim: marks.slice(0, lineAt + 1).map((_, i) => ({
      mark: i,
      kind: i === lineAt ? ("line" as const) : ("area" as const),
    })),
  };
}

// ── 시리즈 격자 (stream · bump · skyline) ──────────────────────────────────

export interface SeriesTable {
  categories: string[];
  names: string[];
  /** 팔레트 자리 */
  colors: number[];
  /** `[계열][범주]` — 없으면 NaN */
  values: number[][];
  /** 자르기 전 시리즈 수 (`maxSeries` · `pointBudget` 로 앞 시리즈만 펼쳤을 때 진단용) */
  total: number;
  /** 펼친 시리즈에 유한한 값이 하나라도 있는가 (전부 결측이면 No data — 0 과 구분) */
  hasValues: boolean;
  /** 펼친 시리즈의 원본 합 (구간 평균 전 — radial column 중앙 합계) */
  sum: number;
  /** 범주를 구간으로 묶었으면 구간마다 [첫 범주, 끝 범주] 이름 (`categoryBudget`) — 값은 구간 평균 */
  spans?: [string, string][];
  /**
   * ADR-327 Phase 4 — 범례 항목: 숨기기 전 펼친 시리즈 (숨긴 시리즈는 `hidden` — 자리를 지키고 흐리게). `names` · `colors` ·
   * `values` 는 숨긴 시리즈를 뺀 것이다 (그리는 것만). 숨긴 것이 없으면 `names` · `colors` 와 같은 항목.
   */
  legend: FamilyLegendItem[];
  /**
   * ADR-327 Phase 2 — 칸 (범주 `k` × 펼친 시리즈 `s`) 의 선택 key (`chartCellKeys` — 기존 7 종류와 같은 함수). 선택을
   * 켠 Chart 만 (HC1). 범주를 구간으로 묶은 칸은 여러 표식이라 없다.
   */
  keyOf?: (k: number, s: number) => string | undefined;
  /**
   * ADR-327 Phase 2 — 범주 (구간) `k` 의 원본 행 — 펼친 시리즈의 행만 (격자의 `rowsAt`, `ctx.rows` 의 index — 행 정책이
   * 원본 번호로 되돌린다). 범주 열 대상 (stream · sonar · bump) 이 싣는다 — `!item` 이 그린 표식의 행을 읽는다.
   */
  rowsOf: (k: number) => number[];
  /** ADR-328 — 원본 범주 이름의 자리 (묶었으면 구간 자리). 레이어가 base 의 범주 격자에 값을 맞춘다. 없는 범주는 undefined. */
  indexOf: (category: string) => number | undefined;
}

/** 대상에 펼칠 `parts` (비면 없음 — 선택을 켜지 않은 scene 은 그대로, HC1). */
export const partsOf = (
  parts: readonly ChartTargetPart[],
): { parts?: readonly ChartTargetPart[] } =>
  parts.length > 0 ? { parts } : {};

/** ADR-327 Phase 2 — family 의 대상에 싣는 부분 (key 가 있는 칸만). 없으면 빈 배열. */
export function tableParts(
  table: SeriesTable,
  k: number,
  shapeOf: (s: number) => Omit<ChartTargetPart, "selectKey" | "series"> | null,
): ChartTargetPart[] {
  if (!table.keyOf) return [];
  const parts: ChartTargetPart[] = [];
  for (let s = 0; s < table.names.length; s++) {
    const key = table.keyOf(k, s);
    const shape = key === undefined ? null : shapeOf(s);
    if (key !== undefined && shape)
      parts.push({ selectKey: key, series: s, ...shape });
  }
  return parts;
}

export interface SeriesTableLimit {
  /** 펼칠 시리즈 수 상한 */
  maxSeries?: number;
  /**
   * 시리즈 × (묶은 뒤) 범주 상한 — 넘으면 `floor(budget / 범주)` 시리즈만 (적어도 하나). 이 예산으로 자를 때는 값이
   * 있는 시리즈를 먼저 남긴다 (순서는 원래대로). `maxSeries` 는 자리가 뜻이라 (Sonar — 첫 시리즈 위 · 둘째 아래)
   * 원래 순서의 앞 시리즈를 쓴다.
   */
  pointBudget?: number;
  /** 범주 수 상한 — 넘으면 연속 구간 평균 (펼치기 전에 희소 값에서 묶는다) */
  categoryBudget?: number;
}

/**
 * 시리즈 격자 → 표. `metricKey` 로 값 필드를 바꿔 읽을 수 있다 (bump 의 순위 필드). group 모드는
 * `color` 가 시리즈, columns 모드는 `valueFields` 하나하나가 시리즈.
 */
export function seriesTable(
  ctx: CategoryContext,
  metricKey: string | undefined = ctx.props.metric,
  limit: SeriesTableLimit = {},
): SeriesTable {
  const { props, rows, metrics } = ctx;
  const grid = buildSeriesGrid(
    rows,
    {
      dimension: props.dimension,
      metric: metricKey ?? "",
      color: props.color,
      dataMode: props.dataMode,
      valueFields: props.valueFields,
      seriesConfig: props.seriesConfig,
      chartType: "line",
    },
    metrics.seriesCount,
  );
  const nk = grid.categories.length;
  const names = grid.series.map((s) => seriesLabel(s, "Value"));
  const cellKey =
    props.selectionMode === "single" || props.selectionMode === "multiple"
      ? chartCellKeys(props, rows)
      : null;
  // ADR-306 Phase 6 — `highlight` 를 주면 강조 밖 시리즈는 neutral (others 색 index — stream · skyline 뒷 계열).
  const totals = seriesTotals(grid);
  const picked = highlightSet(props.highlight, names, totals);
  // 펼치기 (`[계열][범주]` 밀집 배열) 전에 범주를 묶고 시리즈를 자른다 — 희소 격자 (행마다 다른 범주 · 시리즈) 가
  //   N × N 으로 커지지 않게 (Codex 판독 2026-12-01). 시리즈 예산은 묶은 뒤 범주 수로 나눈다.
  const per =
    limit.categoryBudget !== undefined && nk > limit.categoryBudget
      ? Math.ceil(nk / Math.max(1, limit.categoryBudget))
      : 1;
  const groups = Math.ceil(nk / per);
  const byPoints =
    limit.pointBudget !== undefined
      ? Math.max(1, Math.floor(limit.pointBudget / Math.max(1, groups)))
      : Infinity;
  const keep = Math.min(
    grid.series.length,
    limit.maxSeries ?? Infinity,
    byPoints,
  );
  // 점 예산으로 자르면 값이 있는 시리즈 먼저 (순서는 원래대로) — 빈 시리즈가 자리를 차지해 값이 사라지지 않게.
  const order = grid.series.map((_, i) => i);
  const shownBefore =
    keep < grid.series.length && keep === byPoints
      ? [
          ...order.filter((i) => grid.series[i].values.size > 0),
          ...order.filter((i) => grid.series[i].values.size === 0),
        ]
          .slice(0, keep)
          .sort((a, b) => a - b)
      : order.slice(0, keep);
  // ADR-327 Phase 4 — 숨긴 시리즈 (`hiddenSeries` — 시리즈 identity) 는 그리지 않는다. 범례에는 남는다 (흐리게). 팔레트
  //   번호는 그대로다 (`seriesIndex` — 남은 시리즈의 색이 바뀌지 않는다).
  const hidden = chartHiddenSet(props);
  const legend: FamilyLegendItem[] = shownBefore.map((i) => ({
    label: names[i]!,
    seriesIndex: highlightColor(picked, i, grid.series[i]!.seriesIndex),
    id: grid.series[i]!.id,
    ...(hidden?.has(grid.series[i]!.id) ? { hidden: true } : {}),
  }));
  const chosen = hidden
    ? shownBefore.filter((i) => !hidden.has(grid.series[i]!.id))
    : shownBefore;
  const values = chosen.map((i) => {
    const s = grid.series[i];
    if (per === 1)
      return Array.from({ length: nk }, (_, k) => s.values.get(k) ?? NaN);
    const sum = new Array<number>(groups).fill(0);
    const count = new Array<number>(groups).fill(0);
    // 범주 순서로 더한다 — 희소 Map 은 행 순서라, 같은 데이터의 행만 재배열해도 부동소수 합이 달라져 툴팁 값이
    //   바뀌었다 (0.025 → 0.03 / 0.02 — Codex 판독 2026-12-01).
    for (const k of [...s.values.keys()].sort((a, b) => a - b)) {
      const v = s.values.get(k)!;
      if (Number.isFinite(v)) {
        const g = Math.floor(k / per);
        sum[g] += v;
        count[g]++;
      }
    }
    return sum.map((v, g) => (count[g] > 0 ? v / count[g] : NaN));
  });
  let categoryAt: Map<string, number> | undefined;
  return {
    categories:
      per === 1
        ? grid.categories
        : Array.from({ length: groups }, (_, g) => grid.categories[g * per]),
    names: chosen.map((i) => names[i]),
    colors: chosen.map((i) =>
      highlightColor(picked, i, grid.series[i].seriesIndex),
    ),
    values,
    total: grid.series.length,
    legend,
    hasValues: values.some((row) => row.some(Number.isFinite)),
    sum: chosen.reduce((t, i) => t + totals[i]!, 0),
    indexOf: (category: string) => {
      categoryAt ??= new Map(grid.categories.map((c, i) => [String(c), i]));
      const at = categoryAt.get(category);
      return at === undefined ? undefined : Math.floor(at / per);
    },
    rowsOf: (k: number) => {
      const out = new Set<number>();
      for (let c = k * per; c < Math.min(nk, (k + 1) * per); c++)
        for (const si of chosen)
          for (const r of seriesCellRows(grid, rows, props, c, si)) out.add(r);
      return [...out].sort((a, b) => a - b);
    },
    ...(per === 1 && cellKey
      ? {
          keyOf: (k: number, s: number) => {
            const si = chosen[s];
            if (si === undefined) return undefined;
            return cellKey(
              seriesCellRows(grid, rows, props, k, si),
              grid.series[si]!.key,
            );
          },
        }
      : {}),
    ...(per === 1
      ? {}
      : {
          spans: Array.from({ length: groups }, (_, g): [string, string] => [
            String(grid.categories[g * per]),
            String(grid.categories[Math.min(nk, (g + 1) * per) - 1]),
          ]),
        }),
  };
}

/** columns 모드인가 (값 필드 목록이 시리즈). */
export function columnsMode(ctx: CategoryContext): boolean {
  return (
    ctx.props.dataMode === "columns" &&
    Array.isArray(ctx.props.valueFields) &&
    ctx.props.valueFields.length > 0
  );
}

// ── stream ─────────────────────────────────────────────────────────────────

export interface StreamModel {
  table: SeriesTable;
  /** 그리는 순서 (계열 인덱스) */
  order: number[];
  y0: number[][];
  y1: number[][];
}

export function streamModel(
  ctx: CategoryContext,
  budget = Infinity,
): StreamModel | null {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return null;
  const table = seriesTable(ctx, props.metric, { categoryBudget: budget });
  const order =
    props.reorder === false
      ? table.values.map((_, i) => i)
      : insideOut(table.values);
  const st = stack(
    order.map((s) => table.values[s]),
    props.streamOffset === "silhouette" ? "silhouette" : "wiggle",
  );
  return { table, order, y0: st.y0, y1: st.y1 };
}

/**
 * 띠 안의 계열 이름 (참조 `stream-default`) — 글자 폭 전체에서 띠가 가장 두꺼운 자리의 가운데. 글자가 띠를 벗어나면 없다.
 */
function bandName(
  text: string,
  fontSize: number,
  xs: readonly number[],
  /** 띠의 위 · 아래 변 (화면 y). */
  upper: readonly number[],
  lower: readonly number[],
): Pick<TextMark, "text" | "x" | "y"> | null {
  const half = approxTextWidth(text, fontSize) / 2 + 6;
  let best = fontSize * 1.4;
  let found: Pick<TextMark, "text" | "x" | "y"> | null = null;
  xs.forEach((x, k) => {
    if (x - half < xs[0]! || x + half > xs[xs.length - 1]!) return;
    let top = upper[k]!;
    let bottom = lower[k]!;
    // (글자 폭에 걸친 구간의 바깥 점까지 — 점 사이의 경계는 두 점 사이에 있다.)
    for (const step of [-1, 1])
      for (let j = k; xs[j] !== undefined; j += step) {
        top = Math.max(top, upper[j]!);
        bottom = Math.min(bottom, lower[j]!);
        if (Math.abs(xs[j]! - x) >= half) break;
      }
    if (bottom - top > best) {
      best = bottom - top;
      found = { text, x: r2(x), y: r2((top + bottom) / 2) };
    }
  });
  return found;
}

export function streamScene(ctx: CategoryContext) {
  const { fontSize } = ctx.frame;
  let { outer } = ctx.frame;
  const model = streamModel(ctx, Math.max(40, Math.round(outer.w / 2)));
  if (model === null) return invalidScene(ctx);
  const { table } = model;
  const nk = table.categories.length;
  if (nk === 0 || table.values.length === 0 || outer.w <= 0 || outer.h <= 0)
    return hiddenEmptyScene(ctx, table.legend);
  const { props, input } = ctx;
  const placed = seriesLegend(ctx, table.legend);
  const { legend } = placed;
  ctx = placed.ctx;
  outer = ctx.frame.outer;
  // 범례 쪽 가장자리는 자기 여백 없이 (범례 ↔ 그림 = `LEGEND_CHART_GAP`) — 아래는 범주 글자 아래끝이 경계.
  const top = outer.y + (legend?.position === "top" ? 0 : 4);
  const bottom =
    outer.y + outer.h - (fontSize + (legend?.position === "bottom" ? 6 : 10));
  const all = [...model.y0.flat(), ...model.y1.flat()];
  const [lo, hi] = finiteExtent(all);
  const y = linearScale([lo, hi === lo ? lo + 1 : hi], [bottom, top]);
  // 처음 · 마지막 범주 이름은 점 위에 가운데 정렬 — 왼쪽 · 오른쪽 범례면 그 이름 끝이 영역 경계에 오도록 안쪽으로
  //   (범례 ↔ 그림 = `LEGEND_CHART_GAP`). 다른 쪽은 지금처럼 4.
  const edgeIn = (side: "left" | "right", label: string | undefined) =>
    legend?.position === side
      ? Math.max(4, approxTextWidth(label ?? "", fontSize) / 2)
      : 4;
  const xs = evenX(
    nk,
    outer.x + edgeIn("left", table.categories[0]),
    outer.x + outer.w - edgeIn("right", table.categories[nk - 1]),
  );
  const curve = CURVES.includes(props.curve) ? props.curve : "monotone";
  // 가리킨 띠는 DOM 이 색 번호로 고른다 (`ChartShapeFocus`) — 범례가 없으면 계열 자리로 (색이 겹쳐도 띠 하나).
  const keyed = (s: number) => ({
    colorKey: table.colors[s]!,
    ...(chartEmphasisOn(props) && !legend ? { legendKey: s } : {}),
  });
  const centers = table.categories.map((_, k) => xs(k));
  const names: TextMark[] = [];
  const marks: PathMark[] = model.order.map((s, li) => {
    const label = bandName(
      table.names[s]!,
      fontSize,
      centers,
      model.y1[li]!.map(y),
      model.y0[li]!.map(y),
    );
    if (label)
      names.push({
        kind: "text",
        ...label,
        anchor: "middle",
        baseline: "middle",
        role: "value",
        weight: 600,
        inkOn: table.colors[s]!,
        ...keyed(s),
      });
    const topPts = model.y1[li].map((v, k) => ({ along: xs(k), across: y(v) }));
    const botPts = model.y0[li]
      .map((v, k) => ({ along: xs(k), across: y(v) }))
      .reverse();
    return {
      kind: "path",
      d: `${curveCommands(topPts, curve, "vertical", true)}${curveCommands(botPts, curve, "vertical", false)} Z`,
      bbox: { x: outer.x, y: r2(top), w: outer.w, h: r2(bottom - top) },
      // (ADR-327 Phase 2-e — 층은 시리즈의 모든 칸을 잇는다.)
      ...markSelectKeys(
        props,
        table.categories.map((_, k) => table.keyOf?.(k, s)),
      ),
      fillSeries: table.colors[s],
      fillOpacity: 1,
      // 띠 사이의 바탕색 선 (참조 1px).
      strokePaint: "surface",
      strokeWidth: 1,
      ...keyed(s),
    };
  });
  const step = nk > 1 ? (xs(nk - 1) - xs(0)) / (nk - 1) : outer.w;
  const targets: ChartTarget[] = table.categories.map((label, k) => ({
    id: `col-${k}`,
    x: r2(xs(k)),
    y: r2(Math.min(...model.y1.map((row) => y(row[k])))),
    rect: {
      x: r2(xs(k) - step / 2),
      y: r2(top),
      w: r2(step),
      h: r2(bottom - top),
    },
    // 층은 범주 열 전체에 걸친다 — 층을 밝히지 않고 그 열에 점선 안내선 (Recharts 면 차트와 같다, 사용자 2026-12-01).
    guide: { y0: r2(top), y1: r2(bottom) },
    rows: table.rowsOf(k),
    ...partsOf(
      tableParts(table, k, (s) => {
        const li = model.order.indexOf(s);
        const v0 = model.y0[li]?.[k];
        const v1 = model.y1[li]?.[k];
        if (li < 0 || !Number.isFinite(table.values[s]?.[k])) return null;
        if (!Number.isFinite(v0) || !Number.isFinite(v1)) return null;
        const a = y(v0!);
        const b = y(v1!);
        return {
          rect: {
            x: r2(xs(k) - step / 2),
            y: r2(Math.min(a, b)),
            w: r2(step),
            h: r2(Math.abs(a - b)),
          },
        };
      }),
    ),
    title: label,
    entries: table.names
      .map((name, s) => ({ name, s, v: table.values[s][k] }))
      .filter((e) => Number.isFinite(e.v))
      .sort((a, b) => b.v - a.v)
      .map((e) => ({
        label: e.name,
        text: input.formatValue(e.v),
        series: table.colors[e.s],
      })),
  }));
  const axes: AxisScene[] = [
    categoryLabels(
      ctx,
      table.categories,
      table.categories.map((_, k) => xs(k)),
      bottom + fontSize * 0.5 + 6,
    ),
  ];
  return sceneOf(ctx, { marks: [...marks, ...names], axes, legend, targets });
}

// ── bump ───────────────────────────────────────────────────────────────────

export interface BumpModel {
  categories: string[];
  lines: {
    name: string;
    ranks: number[];
    hi: boolean;
    /** 색 자리 — 강조를 정한 차트는 항목의 색을 정한 것만 (나머지는 역할 칠). */
    color?: number;
    lineWidth?: number;
    /** 시점마다의 값 (순위 열을 적은 형태는 없다). */
    values?: number[];
    /** 그 항목의 원본 행 (모든 시점). */
    rows: number[];
  }[];
  maxRank: number;
  /** ADR-327 Phase 2 — 시점 `k` 의 항목 선 `s` 의 선택 key (선택을 켠 Chart 만 — `SeriesTable.keyOf`). */
  keyOf?: SeriesTable["keyOf"];
  /** ADR-327 Phase 2 — 시점 `k` 의 원본 행 (`SeriesTable.rowsOf`). */
  rowsOf: SeriesTable["rowsOf"];
}

export function bumpModel(ctx: CategoryContext): BumpModel | null {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  requireField(input, "Series", props.color);
  // ADR-312 — 형태는 `dataMode` 로만 (ranked = 순위 열 그대로, group = 값으로 순위를 낸다).
  const byRank = chartActiveForm(props).id === "ranked";
  if (byRank) requireField(input, "Rank", props.rankField);
  else requireField(input, "Value", props.metric);
  if (!input.ok) return null;
  const table = seriesTable(ctx, byRank ? props.rankField : props.metric);
  const nk = table.categories.length;
  const rk = table.values.map(() => new Array<number>(nk).fill(NaN));
  for (let k = 0; k < nk; k++) {
    if (byRank) table.values.forEach((row, s) => (rk[s][k] = row[k]));
    else {
      // (값이 없는 항목은 어느 쪽 순서에서든 끝이다.)
      const ascending = props.rankOrder === "ascending";
      const col = table.values.map((row) =>
        Number.isFinite(row[k]) ? row[k] : ascending ? Infinity : -Infinity,
      );
      const r = ranks(col, !ascending);
      table.values.forEach(
        (row, s) => (rk[s][k] = Number.isFinite(row[k]) ? r[s] : NaN),
      );
    }
  }
  const improve = rk.map((r) => {
    const a = r.find(Number.isFinite) ?? 0;
    const b = [...r].reverse().find(Number.isFinite) ?? 0;
    return a - b;
  });
  const looks = chartItemLooks(props, ctx.metrics.seriesCount);
  // (범례에는 숨긴 계열도 남는다 — 그린 것만 세야 이름 · 값과 자리가 맞다.)
  const drawn = table.legend.filter((item) => !item.hidden);
  const hi = highlightIndex(ctx.props.highlight, table.names, improve, -1);
  const picked = hasHighlight(props.highlight);
  const field = fieldKey(props.color);
  const rowsById = new Map<string, number[]>();
  ctx.rows.forEach((row, i) => {
    const id = seriesIdentity("group", readLabel(row, field));
    const own = rowsById.get(id);
    if (own) own.push(i);
    else rowsById.set(id, [i]);
  });
  return {
    categories: table.categories,
    lines: table.names.map((name, s) => {
      const id = drawn[s]?.id ?? "";
      const look = looks.get(id);
      const color =
        look?.paletteIndex ?? (picked ? undefined : table.colors[s]);
      return {
        name,
        ranks: rk[s],
        hi: s === hi,
        rows: rowsById.get(id) ?? [],
        ...(byRank ? {} : { values: table.values[s] }),
        ...(color !== undefined ? { color } : {}),
        ...(look?.lineWidth ? { lineWidth: look.lineWidth } : {}),
      };
    }),
    maxRank: Math.max(table.names.length, ...rk.flat().filter(Number.isFinite)),
    ...(table.keyOf ? { keyOf: table.keyOf } : {}),
    rowsOf: table.rowsOf,
  };
}

/** bump 의 맨 아래 순위 줄과 기간 글자 윗변 사이. */
const BUMP_AXIS_GAP = 12;

/** 선 하나의 툴팁에 적는 시점 수 — 넘으면 마지막 시점부터. */
const BUMP_ENTRIES_MAX = 12;

/** monotone 곡선을 잘게 자른 꺾은선 — 선 대상의 히트 (`ChartTarget.path` + `stroke`) 는 `M` · `L` 만 읽는다. */
function curveHitPath(points: readonly AxialPoint[]): string {
  const slope = monotoneTangents(
    points.map((p) => p.along),
    points.map((p) => p.across),
  );
  let d = `M${r2(points[0]!.along)},${r2(points[0]!.across)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dx = b.along - a.along;
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      const across =
        u * u * (1 + 2 * t) * a.across +
        t * t * (3 - 2 * t) * b.across +
        t * u * dx * (u * slope[i - 1]! - t * slope[i]!);
      d += `L${r2(a.along + dx * t)},${r2(across)}`;
    }
  }
  return d;
}

export function bumpScene(ctx: CategoryContext) {
  const model = bumpModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  const nk = model.categories.length;
  if (nk === 0 || model.lines.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props } = ctx;
  const lastRank = (r: readonly number[]) =>
    [...r].reverse().find(Number.isFinite);
  // 왼쪽은 시작 순위, 오른쪽은 이름 (참조 `bump-default`).
  const lw = approxTextWidth(`#${model.maxRank}`, fontSize) + 16;
  const rw = Math.min(
    outer.w * 0.26,
    // (굵은 글자 — 근사 폭에 여유.)
    Math.max(
      ...model.lines.map((l) => approxTextWidth(l.name, fontSize) * 1.08),
      20,
    ) + 16,
  );
  const top = outer.y + fontSize;
  // 맨 아래 순위의 점 (반지름 4.6 까지) 과 기간 글자 사이를 비운다.
  const bottom = outer.y + outer.h - (fontSize + BUMP_AXIS_GAP);
  const x0 = outer.x + lw;
  const x1 = Math.max(x0 + 1, outer.x + outer.w - rw);
  const xs = evenX(nk, x0, x1);
  const rowH = (bottom - top) / Math.max(1, model.maxRank - 1 || 1);
  const yr = (r: number) => top + (r - 1) * rowH;
  const marks: Mark[] = [];
  const labels: TextMark[] = [];
  const ordered = [...model.lines].sort((a, b) => Number(a.hi) - Number(b.hi));
  // 가리킴 강조는 선 하나가 대상이다 (참조 `bump-default` — slope 와 같은 규칙), 아니면 시점의 열.
  const byLine = chartEmphasisOn(props);
  const lineWidth = (l: BumpModel["lines"][number]) =>
    l.lineWidth ?? (l.hi ? 3.4 : 2);
  const dotRadius = (l: BumpModel["lines"][number]) => (l.hi ? 4.6 : 4);
  const pointsOf = (l: BumpModel["lines"][number]) =>
    l.ranks
      .map((r, k) => ({ along: xs(k), across: yr(r), k }))
      .filter((p) => Number.isFinite(p.across));
  for (const l of ordered) {
    const s = model.lines.indexOf(l);
    const stay = byLine ? { stay: [`item-${s}`] } : {};
    // (ADR-327 Phase 2-e — 칸 key 는 시점마다 [항목]: 선은 그 항목의 모든 시점, 점은 그 시점.)
    const keyAt = (k: number) =>
      Number.isFinite(l.ranks[k]) ? model.keyOf?.(k, s) : undefined;
    const pts = pointsOf(l);
    if (pts.length > 1)
      marks.push({
        kind: "path",
        d: curveCommands(pts, "monotone", "vertical", true),
        bbox: { x: r2(x0), y: r2(top), w: r2(x1 - x0), h: r2(bottom - top) },
        ...markSelectKeys(
          props,
          pts.map((p) => keyAt(p.k)),
        ),
        ...(l.color !== undefined
          ? { strokeSeries: l.color }
          : { strokePaint: l.hi ? "accent" : "neutral" }),
        strokeWidth: lineWidth(l),
        ...stay,
      });
    const rr = dotRadius(l);
    for (const p of pts)
      marks.push({
        kind: "path",
        // 가리킨 열의 점들이 밝아진다 (Recharts 선의 activeDot 자리 — 사용자 2026-12-01).
        ...(byLine ? stay : { brighten: [`col-${p.k}`] }),
        ...markSelectKeys(props, [keyAt(p.k)]),
        ...circleShape(r2(p.along), r2(p.across), rr),
        ...(l.color !== undefined
          ? { fillSeries: l.color, fillOpacity: 1 }
          : { fillPaint: l.hi ? "accent" : "neutral" }),
        ...DOT_RING,
      });
    // 줄 간격이 글자보다 좁으면 이름 라벨이 포개진다 — 내지 않는다 (툴팁에 남는다).
    if (props.showValueLabels !== false && rowH >= fontSize * 1.1) {
      const r0 = l.ranks.find(Number.isFinite);
      const r1 = lastRank(l.ranks);
      if (r0 !== undefined)
        labels.push({
          kind: "text",
          x: r2(x0 - 10),
          y: r2(yr(r0)),
          text: `#${r0}`,
          anchor: "end",
          baseline: "middle",
          role: "tick",
          ...stay,
        });
      if (r1 !== undefined)
        labels.push({
          kind: "text",
          x: r2(x1 + 10),
          y: r2(yr(r1)),
          text: fitText(l.name, rw - 10, fontSize),
          anchor: "start",
          baseline: "middle",
          role: "legend",
          weight: 600,
          ...stay,
        });
    }
  }
  const step = nk > 1 ? (x1 - x0) / (nk - 1) : x1 - x0;
  const swatch = (l: BumpModel["lines"][number]) =>
    l.color !== undefined
      ? { series: l.color }
      : { paint: l.hi ? ("accent" as const) : ("neutral" as const) };
  const lineTargets = (): ChartTarget[] =>
    model.lines.flatMap((l, s) => {
      const pts = pointsOf(l);
      const mid = pts[Math.floor(pts.length / 2)];
      if (!mid) return [];
      const last = pts[pts.length - 1]!.k;
      return {
        id: `item-${s}`,
        x: r2(mid.along),
        y: r2(mid.across),
        // (점이 하나면 선이 없다 — 점 둘레로 맞는다.)
        ...(pts.length > 1
          ? {
              path: curveHitPath(pts),
              // 순위 줄 사이 어디서나 가장 가까운 선이 맞는다.
              stroke: r2(Math.max(CHART_LINE_HIT, rowH)),
              strokeWidth: lineWidth(l),
            }
          : {}),
        dotR: dotRadius(l),
        z: ordered.indexOf(l),
        rows: l.rows,
        title: l.name,
        entries: pts.slice(-BUMP_ENTRIES_MAX).map(({ k }) => ({
          label: model.categories[k]!,
          text: `#${l.ranks[k]}${l.values ? ` · ${ctx.input.formatValue(l.values[k]!)}` : ""}`,
          ...(k === last ? swatch(l) : {}),
        })),
      };
    });
  const columnTargets = (): ChartTarget[] =>
    model.categories.map((label, k) => ({
      id: `col-${k}`,
      x: r2(xs(k)),
      y: r2(top),
      rect: {
        x: r2(xs(k) - step / 2),
        y: outer.y,
        w: r2(Math.max(1, step)),
        h: outer.h,
      },
      guide: { y0: r2(top), y1: r2(bottom) },
      rows: model.rowsOf(k),
      // (부분 = 그 시점의 항목 선 — 고르는 것은 선, key 는 [항목] — breakdown §3.)
      ...partsOf(
        model.keyOf
          ? model.lines.flatMap((l, s): ChartTargetPart[] => {
              const rank = l.ranks[k];
              const key = Number.isFinite(rank)
                ? model.keyOf!(k, s)
                : undefined;
              return key === undefined
                ? []
                : [
                    {
                      selectKey: key,
                      series: s,
                      x: r2(xs(k)),
                      y: r2(yr(rank)),
                    },
                  ];
            })
          : [],
      ),
      title: label,
      entries: model.lines
        .filter((l) => Number.isFinite(l.ranks[k]))
        .sort((a, b) => a.ranks[k] - b.ranks[k])
        .map((l) => ({
          label: l.name,
          text: `#${l.ranks[k]}`,
          ...swatch(l),
        })),
    }));
  const axes: AxisScene[] = [
    categoryLabels(
      ctx,
      model.categories,
      model.categories.map((_, k) => xs(k)),
      bottom + fontSize * 0.5 + BUMP_AXIS_GAP,
    ),
  ];
  return sceneOf(ctx, {
    marks: [...marks, ...labels],
    axes,
    targets: byLine ? lineTargets() : columnTargets(),
  });
}

// ── slope ──────────────────────────────────────────────────────────────────

/** 끝 점의 반지름 (테두리 가운데까지). */
const SLOPE_DOT = 4;

const nameOf = (it: SlopeItem): string =>
  it.series ? chartSeriesName(it.series) : it.label;

export interface SlopeItem {
  label: string;
  a: number;
  b: number;
  rows: number[];
  /** ADR-312 Phase 4 — 시리즈 표시 표의 항목 (표시 이름 · 색). `label` 은 원본 값 (`highlight` 가 읽는다). */
  series?: ChartSeriesItem;
}

export interface SlopeModel {
  items: SlopeItem[];
  periods: [string, string];
  domain: [number, number];
  /** 가장 많이 오른 항목 */
  hi: number;
}

/**
 * ADR-312 — 역할의 뜻은 형태와 무관하다: `color` = 항목.
 * group 형태: `dimension` = 시점, `metric` = 값 — 첫 시점과 마지막 시점.
 * pair 형태: 항목마다 앞 · 뒤 두 값 (`startField` · `endField`). 같은 항목의 행이 여럿이면 마지막 행 (Phase 3 의 행 정책 전).
 */
export function slopeModel(ctx: CategoryContext): SlopeModel | null {
  const { props, rows, input } = ctx;
  const pair = chartActiveForm(props).id === "pair";
  let items: SlopeItem[] = [];
  let periods: [string, string] = ["", ""];
  if (pair) {
    const series = requireField(input, "Item", props.color);
    const a = requireField(input, "Start", props.startField);
    const b = requireField(input, "End", props.endField);
    if (!input.ok || series === null || a === null || b === null) return null;
    const map = new Map<string, SlopeItem>();
    rows.forEach((row, i) => {
      const label = readLabel(row, series);
      map.set(label, {
        label,
        a: readNumber(row, a),
        b: readNumber(row, b),
        rows: [i],
      });
    });
    items = [...map.values()];
    periods = [a, b];
  } else {
    const dimension = requireField(input, "Period", props.dimension);
    const series = requireField(input, "Item", props.color);
    const metric = requireField(input, "Value", props.metric);
    if (!input.ok || dimension === null || series === null || metric === null)
      return null;
    const xs = [...new Set(rows.map((row) => readLabel(row, dimension)))];
    const first = xs[0] ?? "";
    const last = xs[xs.length - 1] ?? "";
    periods = [first, last];
    const map = new Map<string, SlopeItem>();
    rows.forEach((row, i) => {
      const label = readLabel(row, series);
      const at = readLabel(row, dimension);
      let it = map.get(label);
      if (!it) {
        it = { label, a: NaN, b: NaN, rows: [] };
        map.set(label, it);
      }
      if (at === first) {
        it.a = readNumber(row, metric);
        it.rows.push(i);
      }
      if (at === last) {
        it.b = readNumber(row, metric);
        it.rows.push(i);
      }
    });
    items = [...map.values()];
  }
  items = items.filter((it) => Number.isFinite(it.a) && Number.isFinite(it.b));
  // ADR-312 Phase 4 — 항목 (`color` 값) 의 순서 · 이름 · 색은 시리즈 표시 표.
  const series = chartSeriesItems(props, rows, ctx.metrics.seriesCount, {
    diagnostics: input.diagnostics,
  });
  const lookup = chartSeriesLookup(series);
  items = items
    .map((it) => ({ ...it, series: lookup.get(it.label) }))
    .sort((a, b) => lookup.compare(a.label, b.label));
  const labels = props.periodLabels;
  if (Array.isArray(labels) && labels.length >= 2)
    periods = [String(labels[0]), String(labels[1])];
  const [mn, mx] = finiteExtent(items.flatMap((it) => [it.a, it.b]));
  const diffs = items.map((it) => it.b - it.a);
  return {
    items,
    periods,
    domain: fitDomain(mn, mx, 4, { zero: false, pad: 0.04 }),
    hi: highlightIndex(
      ctx.props.highlight,
      items.map((it) => it.label),
      diffs,
      argMax(diffs),
    ),
  };
}

export function slopeScene(ctx: CategoryContext) {
  const model = slopeModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const minGap = Math.max(12, fontSize * 1.35);
  const top = outer.y + fontSize * 2.4;
  const bottom = outer.y + outer.h - 10;
  const fit = Math.max(1, Math.floor((bottom - top) / minGap) + 1);
  const items = model.items.slice(0, fit);
  truncated(ctx, items.length, model.items.length);
  const lw = Math.min(
    outer.w * 0.34,
    Math.max(
      ...items.map((it) =>
        approxTextWidth(`${nameOf(it)} ${fx(it.a)}`, fontSize),
      ),
      30,
    ) + 16,
  );
  const rw = Math.min(
    outer.w * 0.34,
    Math.max(
      ...items.map((it) =>
        approxTextWidth(`${fx(it.b)} ${nameOf(it)}`, fontSize),
      ),
      30,
    ) + 16,
  );
  const xa = r2(outer.x + lw);
  const xb = r2(Math.max(xa + 1, outer.x + outer.w - rw));
  const y = linearScale(model.domain, [bottom, top]);
  const ysL = dodgeVertical(
    items.map((it) => y(it.a)),
    minGap,
    top,
    bottom,
  );
  const ysR = dodgeVertical(
    items.map((it) => y(it.b)),
    minGap,
    top,
    bottom,
  );
  // 칠의 순서는 고른 강조 > 항목의 색 > 부호의 색 > 기본 (오름 = positive · 내림 = negative — 참조는
  //   계열 색 하나로 오름을 칠하지만 기본 팔레트의 첫 색이 빨강이라 내림과 갈리지 않는다).
  const lower = props.betterWhen === "lower";
  const looks = chartItemLooks(props, ctx.metrics.seriesCount);
  const signColor = (it: SlopeItem) =>
    it.b === it.a
      ? undefined
      : looks.get(chartSignIdentity(it.b > it.a ? "up" : "down"))?.paletteIndex;
  const meant = lower || items.some((it) => signColor(it) !== undefined);
  const hiItem = hasHighlight(props.highlight)
    ? model.items[model.hi]
    : undefined;
  /** 팔레트 색으로 칠할 항목 (`colored`) — 아니면 역할 칠 (`paintOf`). */
  const colorOf = (it: SlopeItem): ChartSeriesItem | undefined => {
    if (it.series?.colored && (!meant || it !== hiItem)) return it.series;
    const seriesIndex = signColor(it);
    return it === hiItem || !it.series || seriesIndex === undefined
      ? undefined
      : { ...it.series, seriesIndex, colored: true };
  };
  const grid: LineMark[] = [
    {
      kind: "line",
      x1: xa,
      y1: r2(top - 4),
      x2: xa,
      y2: r2(bottom),
      role: "grid",
    },
    {
      kind: "line",
      x1: xb,
      y1: r2(top - 4),
      x2: xb,
      y2: r2(bottom),
      role: "grid",
    },
  ];
  const marks: Mark[] = [
    ...grid,
    {
      kind: "text",
      x: xa,
      y: r2(outer.y + fontSize * 0.8),
      text: model.periods[0],
      anchor: "middle",
      baseline: "middle",
      role: "legend",
      weight: 700,
    },
    {
      kind: "text",
      x: xb,
      y: r2(outer.y + fontSize * 0.8),
      text: model.periods[1],
      anchor: "middle",
      baseline: "middle",
      role: "legend",
      weight: 700,
    },
  ];
  const labels: TextMark[] = [];
  const ordered = items
    .map((it, k) => ({ it, k }))
    .sort((p, q) => Number(p.it === hiItem) - Number(q.it === hiItem));
  // 팔레트 색이 없는 항목의 역할 칠 — 선 · 점 · 툴팁 견본이 같다 (ADR-352 G-Visual).
  const paintOf = (it: (typeof items)[number]): ChartPaintRole =>
    it === hiItem
      ? "accent"
      : lower
        ? it.b < it.a
          ? "accent"
          : "neutral"
        : it.b < it.a
          ? "negative"
          : it.b > it.a
            ? "positive"
            : "neutral";
  // 선 굵기 — 그리기와 히트 (`ChartTarget.strokeWidth`) 가 같은 값.
  const lineWidth = (it: SlopeItem) =>
    looks.get(it.series?.id ?? "")?.lineWidth ?? 2;
  for (const { it, k } of ordered) {
    const paint = paintOf(it);
    const series = colorOf(it);
    const ya = r2(y(it.a));
    const yb = r2(y(it.b));
    const rr = SLOPE_DOT;
    // 가리킨 항목의 선 · 두 점이 밝아진다 (사용자 2026-12-01).
    const brighten = [`item-${k}`];
    marks.push(
      // 표에서 색을 정한 항목은 팔레트 색 선 (path — 선 마크는 역할 칠만 받는다).
      series?.colored
        ? {
            kind: "path",
            brighten,
            d: `M${xa},${ya}L${xb},${yb}`,
            bbox: {
              x: Math.min(xa, xb),
              y: Math.min(ya, yb),
              w: Math.abs(xb - xa),
              h: Math.abs(yb - ya),
            },
            ...chartSeriesStroke(series, "accent"),
            strokeWidth: lineWidth(it),
          }
        : {
            kind: "line",
            brighten,
            x1: xa,
            y1: ya,
            x2: xb,
            y2: yb,
            role: "grid",
            paint,
            width: lineWidth(it),
          },
      {
        kind: "path",
        brighten,
        ...circleShape(xa, ya, rr),
        ...chartSeriesFill(series, paint),
        ...DOT_RING,
      },
      {
        kind: "path",
        brighten,
        ...circleShape(xb, yb, rr),
        ...chartSeriesFill(series, paint),
        ...DOT_RING,
      },
    );
  }
  if (props.showValueLabels !== false)
    items.forEach((it, k) => {
      const role = it === hiItem ? "legend" : "tick";
      const stay = stayFor(props, `item-${k}`);
      labels.push(
        {
          kind: "text",
          x: r2(xa - 9),
          y: ysL[k],
          text: `${fitText(nameOf(it), lw - 10 - approxTextWidth(fx(it.a), fontSize), fontSize)} ${fx(it.a)}`,
          anchor: "end",
          baseline: "middle",
          role,
          ...stay,
        },
        {
          kind: "text",
          x: r2(xb + 9),
          y: ysR[k],
          text: `${fx(it.b)} ${fitText(nameOf(it), rw - 10 - approxTextWidth(fx(it.b), fontSize), fontSize)}`,
          anchor: "start",
          baseline: "middle",
          role,
          ...stay,
        },
      );
    });
  const targets: ChartTarget[] = items.map((it, k) => {
    const diff = it.b - it.a;
    return {
      id: `item-${k}`,
      x: r2((xa + xb) / 2),
      y: r2((y(it.a) + y(it.b)) / 2),
      r: 12,
      // 히트 = 그린 선 (사용자 2026-12-01) — 가운데 점 둘레만 잡으면 선 끝 · 다른 선의 가운데 근처에서 엇갈렸다.
      path: `M${xa},${r2(y(it.a))}L${xb},${r2(y(it.b))}`,
      stroke: CHART_LINE_HIT,
      // 그린 굵기 · 그린 순서 — 거의 포갠 선 · 교차점에서는 화면에 보이는 (위에 그린) 선이 맞는다.
      strokeWidth: lineWidth(it),
      dotR: SLOPE_DOT,
      z: ordered.findIndex((o) => o.k === k),
      rows: it.rows,
      title: nameOf(it),
      entries: [
        { label: model.periods[0], text: fx(it.a) },
        {
          label: model.periods[1],
          text: fx(it.b),
          ...chartSeriesSwatch(colorOf(it), paintOf(it)),
        },
        {
          label: "Change",
          text: `${diff >= 0 ? "+" : "−"}${fx(Math.abs(diff))}`,
        },
      ],
    };
  });
  return sceneOf(ctx, { marks: [...marks, ...labels], targets });
}
