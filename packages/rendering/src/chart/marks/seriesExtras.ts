/**
 * ADR-306 Phase 5 — 기존 종류 보강 (breakdown §2.1) 의 마크. **두 consumer 가 같이 부른다** (Canvas
 * `computeChartScene` · DOM `RechartsChart`) — 같은 격자 · 스케일이면 같은 좌표다. 뜻은 ztd-charts 0.5.0
 * (`3c4376c`, MIT — `src/charts/line.tsx` 범위 띠 · `endLabels`, `bubble.tsx` · `scatter-kit.tsx` 의 크기 ·
 * 이름 · `linearFit` · `quadrantTags`) 을 따른다.
 *
 * - line · area: 범위 띠 (`lowerFields` · `upperFields` — 누적이면 그리지 않는다, ztd 와 같음) · 끝 이름표.
 * - scatter: 점 크기 (`sizeField` — 면적 비례, 반지름 `sizeRange`) · 점 이름 (`labelField`) · 추세선
 *   (`fit: linear` — 최소제곱, 점의 x 범위 안 · y 축 밖은 자른다) · 사분면 이름 (`quadrants`).
 */
import { curveCommands, toScreen } from "../curves";
import type { AxialPoint, ScreenPoint } from "../curves";
import { approxTextWidth, cutToWidth, r2 } from "../scales";
import type { BandScale, LinearScale } from "../scales";
import { seriesLabel, stackRangeEdges, timeLabelParser } from "../series";
import { resolveAreaStack } from "./area";
import type { SeriesGrid, StackMode } from "../series";
import type {
  ChartProps,
  LineMark,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../types";
import { buildSelectionDotMarks, circlePath, neutralDotsFirst } from "./dots";
import { fittedSizeRange } from "./sizeRange";
export { SIZE_RANGE_DEFAULT } from "./sizeRange";
import { linearFit } from "./fit";
import { chartLook } from "../families/registry";
import { chartArtNeeded } from "../layerModel";
import { primarySeries } from "./seriesDecor";
import { bandCenter, seriesAxialPoints, splitRuns } from "./line";
import { forecastFrom, resolveAnnotations } from "./annotations";
import { chartBarOptions, chartBarSlots } from "./bar";
import { CHART_OTHERS_COLOR_INDEX, markColorIndex } from "../budget";

/**
 * ADR-306 Phase 6 — 범위 띠를 그리기 시작하는 범주 (ztd `bandStartIndex`). `forecast` 면 예측 주석의 시작
 * x 이상인 첫 범주 — 그런 범주가 없으면 범주 수 (띠 없음, ztd 와 같음). 비면 0.
 */
export function bandStartIndex(
  props: Pick<
    ChartProps,
    "bandFrom" | "annotations" | "dimensionFormat" | "valueLocale"
  >,
  grid: Pick<SeriesGrid, "categories" | "positions">,
): number {
  const n = grid.categories.length;
  if (props.bandFrom !== "forecast") return 0;
  const from = forecastFrom(resolveAnnotations(props.annotations));
  if (from === undefined) return n;
  const i = grid.categories.indexOf(from);
  if (i >= 0) return i;
  if (!grid.positions) return n;
  const t = timeLabelParser(props)(from);
  if (t === null) return n;
  const k = grid.positions.findIndex((p) => p >= t);
  return k < 0 ? n : k;
}

export interface SeriesExtraInput {
  props: Pick<
    ChartProps,
    | "chartType"
    | "orientation"
    | "barGap"
    | "colorBy"
    | "curve"
    | "endLabels"
    | "currentValue"
    | "trendColor"
    | "highlight"
    | "sizeField"
    | "sizeRange"
    | "labelField"
    | "fit"
    | "quadrants"
    | "bandFrom"
    | "outside"
    | "annotations"
    | "dimensionFormat"
    | "valueLocale"
  >;
  grid: SeriesGrid;
  band: BandScale;
  /** 점 분산 (`jitter`) 전의 자리 — 추세선이 읽는다. */
  axisBand: BandScale;
  value: LinearScale;
  plot: Rect;
  /**
   * 그림 오른쪽 축 여백 (`ChartLayout.axisGutters.right` — 세로 축이 오른쪽일 때, 2단계 D2a). 선 끝 이름표는 그
   * 축 글자 바깥에 놓인다. 필수다 — scene 과 DOM 이 이 입력을 따로 만든다.
   */
  axisRight: number;
  stackMode: StackMode;
  fontSize: number;
  /** 팔레트 길이 (`metrics.seriesCount`) — 막대 목표의 범례 색 번호 (`markColorIndex`, 막대와 같은 식). */
  seriesCount: number;
  /** 산점도 점 기본 반지름 (`dotRadius`). */
  dotRadius: number;
  /** 값의 글자 — 마지막 값 (`currentValue`) 의 숫자. */
  formatValue: (raw: number) => string;
  /** 사분면 가로 기준 — 값 축 기준선의 첫 값 (없으면 y 평균). */
  referenceY?: number;
  /** 사분면 세로 기준 px — x 세로선의 첫 값 자리 (5단계 D5a, 없으면 x 평균). */
  referenceXAt?: number;
}

export interface SeriesExtraMarks {
  /** 데이터 마크 뒤 (격자 위) — 범위 띠 · 사분면 선 · 이름. */
  back: Mark[];
  /** 산점도 크기 점 — 있으면 기본 점 대신 (시리즈당 path 하나, 반지름이 점마다 다르다). */
  dots: PathMark[] | null;
  /** 데이터 마크 앞 — 끝 이름표 · 점 이름 · 추세선. */
  front: Mark[];
}

const EMPTY: SeriesExtraMarks = { back: [], dots: null, front: [] };

/** 세로로 겹치는 이름표를 벌린다 (순서 유지, `[lo, hi]` 안). */
function dodge(ys: number[], gap: number, lo: number, hi: number): number[] {
  const idx = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const pos = idx.map((d) => Math.max(lo, Math.min(hi, d.y)));
  for (let k = 1; k < pos.length; k++)
    if (pos[k] - pos[k - 1] < gap) pos[k] = pos[k - 1] + gap;
  const over = pos.length ? pos[pos.length - 1] - hi : 0;
  if (over > 0) for (let k = 0; k < pos.length; k++) pos[k] -= over;
  const out = new Array<number>(ys.length);
  idx.forEach((d, k) => (out[d.i] = r2(pos[k])));
  return out;
}

export function buildSeriesExtraMarks(
  input: SeriesExtraInput,
): SeriesExtraMarks {
  const t = input.props.chartType;
  if (t === "line" || t === "area") return lineExtras(input);
  if (t === "scatter") return scatterExtras(input);
  if (t === "bar") return barTargetMarks(input);
  return EMPTY;
}

/** 목표선 두께 — reaviz `BarTargetMarker` `targetStrokeWidth` 2 (bullet 과 같다). */
const BAR_TARGET_WIDTH = 2;
/** 값 ↔ 목표 차이 띠 두께 — reaviz `deltaStrokeWidth` 1. */
const BAR_TARGET_DELTA = 1;

/**
 * 막대 목표 표시 (3단계 D3b — reaviz `Bar` `targetMarker` · `BarTargetMarker`): 목표 자리에 막대 폭의 2 px 선 (색은
 * 기준선 역할 — reaviz 는 `#fff` 고정), 값 끝 ↔ 목표 사이 막대 가운데 1 px 띠. 띠 색은 bullet 과 같은 뜻 — 못 미치면
 * negative · 넘거나 같으면 positive (reaviz 는 세로 · 가로에서 뜻이 반대로 읽힌다 — 화면 좌표 비교). 나란히 막대만
 * (누적 칸에는 목표 뜻이 없다). 막대 자리는 `buildBarMarks` 와 같은 칸 나눔 (`chartBarSlots`).
 */
function barTargetMarks(input: SeriesExtraInput): SeriesExtraMarks {
  const { props, grid, band, value, stackMode } = input;
  if (stackMode !== "none") return EMPTY;
  const horizontal = props.orientation === "horizontal";
  const slots = chartBarSlots(
    band.bandwidth,
    grid.series.length,
    chartBarOptions(props).gap,
  );
  const front: Mark[] = [];
  grid.series.forEach((series, si) => {
    const goals = series.extras?.goal;
    if (!goals) return;
    for (const [ci, goal] of goals) {
      const at = band.at(ci) + (slots.size + slots.gap) * si;
      // 범례 hover 흐리기 — 그 막대와 같은 색 번호 (`buildBarMarks` 의 `colorOf`).
      const colorKey = markColorIndex(
        grid,
        ci,
        series.seriesIndex,
        props.colorBy === "category",
        Math.max(1, input.seriesCount),
      );
      const g = r2(value(goal));
      const v = series.values.get(ci);
      if (v !== undefined && v !== goal) {
        const end = r2(value(v));
        if (Math.abs(end - g) >= 0.01) {
          const mid = r2(at + slots.size / 2 - BAR_TARGET_DELTA / 2);
          const lo = Math.min(end, g);
          const len = r2(Math.abs(end - g));
          front.push({
            kind: "rect",
            ...(horizontal
              ? { x: lo, y: mid, w: len, h: BAR_TARGET_DELTA }
              : { x: mid, y: lo, w: BAR_TARGET_DELTA, h: len }),
            seriesIndex: series.seriesIndex,
            colorKey,
            fillPaint: v < goal ? "negative" : "positive",
          });
        }
      }
      const a = r2(at);
      const b = r2(at + slots.size);
      front.push({
        kind: "line",
        ...(horizontal
          ? { x1: g, y1: a, x2: g, y2: b }
          : { x1: a, y1: g, x2: b, y2: g }),
        role: "reference",
        width: BAR_TARGET_WIDTH,
        colorKey,
      });
    }
  });
  return front.length > 0 ? { back: [], dots: null, front } : EMPTY;
}

function lineExtras(input: SeriesExtraInput): SeriesExtraMarks {
  const { props, grid, band, value, plot, stackMode, fontSize } = input;
  const orientation = props.orientation;
  const back: Mark[] = [];
  const front: Mark[] = [];
  // ADR-306 Phase 6 — 띠 시작 (`bandFrom`) · 띠 밖 점 (`outside`).
  const start = bandStartIndex(props, grid);
  // 범위 띠 — 위 경계를 앞으로, 아래 경계를 거꾸로 이어 닫는다 (area 와 같은 곡선).
  // 띠 밖 점 — 모든 시리즈를 모은 뒤 선택 밖 점을 아래로 (`neutralDotsFirst` — ADR-327 Phase 2).
  const outsideDots: PathMark[] = [];
  if (stackMode === "none")
    grid.series.forEach((series, si) => {
      const lower = series.extras?.lower;
      const upper = series.extras?.upper;
      if (!lower || !upper) return;
      if (props.outside === true) {
        // 띠 밖 점 — 시리즈 색 점 (ztd 의 바탕색 테두리는 역할 색이 없어 뺀다), 시리즈당 path 하나 — 선택 밖 점은
        //   neutral path 로 나눈다 (ADR-327 Phase 2).
        const points: ScreenPoint[] = [];
        const categories: number[] = [];
        for (let ci = start; ci < grid.categories.length; ci++) {
          const v = series.values.get(ci);
          const a = lower.get(ci);
          const b = upper.get(ci);
          if (v === undefined || a === undefined || b === undefined) continue;
          if (v >= Math.min(a, b) && v <= Math.max(a, b)) continue;
          points.push(
            toScreen(orientation, {
              along: bandCenter(band, ci),
              across: value(v),
            }),
          );
          categories.push(ci);
        }
        outsideDots.push(
          ...buildSelectionDotMarks(
            points,
            categories,
            series.seriesIndex,
            grid.unselected?.[si],
            3.6,
            1,
          ),
        );
      }
      const pts: { categoryIndex: number; lo: AxialPoint; hi: AxialPoint }[] =
        [];
      for (let ci = start; ci < grid.categories.length; ci++) {
        const a = lower.get(ci);
        const b = upper.get(ci);
        if (a === undefined || b === undefined) continue;
        const along = bandCenter(band, ci);
        pts.push({
          categoryIndex: ci,
          lo: { along, across: value(Math.min(a, b)) },
          hi: { along, across: value(Math.max(a, b)) },
        });
      }
      // (띠의 모양을 정한 차트는 `art` 가 그린다 — ADR-352 Phase 7-B.)
      const runs = chartArtNeeded(props)
        ? []
        : splitRuns(pts).filter((run) => run.length > 1);
      if (runs.length === 0) return;
      const d = runs
        .map(
          (run) =>
            `${curveCommands(
              run.map((p) => p.hi),
              props.curve,
              orientation,
              true,
            )}${curveCommands(
              run.map((p) => p.lo).reverse(),
              props.curve,
              orientation,
              false,
            )} Z`,
        )
        .join(" ");
      back.push({
        kind: "path",
        d,
        bbox: { ...plot },
        fillSeries: series.seriesIndex,
        fillOpacity: 0.18,
      });
    });
  front.push(...neutralDotsFirst(outsideDots));
  const look = chartLook();
  const current = look?.chartCurrentOn(props) ? look : null;
  if ((props.endLabels === true || current) && orientation !== "horizontal") {
    const ends: { si: number; x: number; y: number; raw: number }[] = [];
    // 누적 면은 띠의 끝 (0 에서 먼 경계 — 면의 선이 놓이는 곳) 을 가리킨다. 원래 값 위치에 두면 다른
    //   시리즈의 띠를 가리킨다.
    const ranges =
      props.chartType === "area"
        ? (resolveAreaStack(grid, stackMode, props.curve)?.pointRanges ?? null)
        : null;
    grid.series.forEach((_, si) => {
      const points = seriesAxialPoints(grid, si, band, value);
      const last = points[points.length - 1];
      if (!last) return;
      const range = ranges?.[si].get(last.categoryIndex);
      const p = toScreen(
        orientation,
        range
          ? { along: last.along, across: value(stackRangeEdges(range).far) }
          : last,
      );
      ends.push({ si, x: p.x, y: p.y, raw: last.raw });
    });
    const ys = dodge(
      ends.map((e) => e.y),
      fontSize * 1.2,
      plot.y + fontSize / 2,
      plot.y + plot.h - fontSize / 2,
    );
    const x =
      plot.x +
      plot.w +
      input.axisRight +
      (current ? current.currentValueGap(input.dotRadius) : 6);
    front.push(
      ...(current
        ? current.currentEndMarks(
            ends.map((e, k) => ({
              ...e,
              textX: x,
              textY: ys[k]!,
              text: seriesLabel(grid.series[e.si]),
            })),
            input,
            primarySeries(props, grid),
          )
        : ends.map((e, k): Mark => ({
            kind: "text",
            x: r2(x),
            y: ys[k],
            text: seriesLabel(grid.series[e.si]),
            anchor: "start",
            baseline: "middle",
            role: "legend",
          }))),
    );
  }
  return { back, dots: null, front };
}

/**
 * 산점도 크기 점의 반지름 (`sizeField` — 면적이 값에 비례: 반지름 ∝ √값, 가장 큰 값이 큰 반지름. 0 이하 · 결측은 작은
 * 반지름). 크기 점을 그리지 않으면 null (기본 점). 그리는 쪽 (`scatterExtras`) 과 가리킨 점의 표식 · 누르기 둘레
 * (`computeChartScene` 의 산점도 대상) 가 같이 읽는다.
 */
export function scatterSizeRadius(
  props: Pick<ChartProps, "sizeField" | "sizeRange">,
  grid: Pick<SeriesGrid, "series">,
  plot: Pick<Rect, "w" | "h">,
): ((si: number, ci: number) => number) | null {
  if (!props.sizeField || !grid.series.some((s) => s.extras?.size)) return null;
  const [rMin, rMax] = fittedSizeRange(props.sizeRange, plot.w, plot.h);
  let vmax = 0;
  for (const s of grid.series)
    for (const v of s.extras?.size?.values() ?? []) vmax = Math.max(vmax, v);
  return (si, ci) => {
    const v = grid.series[si]?.extras?.size?.get(ci);
    if (v === undefined || !(v > 0) || !(vmax > 0)) return rMin;
    return Math.max(rMin, r2(Math.sqrt(v / vmax) * rMax));
  };
}

function scatterExtras(input: SeriesExtraInput): SeriesExtraMarks {
  const { props, grid, band, value, plot, fontSize } = input;
  const orientation = props.orientation;
  // 화면 점 + 데이터 값 (x = 범주 위치의 데이터 값 — 화면에서 역산하지 않고 band 의 x 를 그대로 쓴다).
  const all = grid.series.map((_, si) =>
    seriesAxialPoints(grid, si, band, value).map((point) => ({
      ci: point.categoryIndex,
      raw: point.raw,
      ...toScreen(orientation, point),
    })),
  );
  // 점 크기 — 면적이 값에 비례 (반지름 ∝ √값), 가장 큰 값이 큰 반지름. 0 이하 · 결측은 작은 반지름.
  let dots: PathMark[] | null = null;
  const sizeOf = scatterSizeRadius(props, grid, plot);
  if (sizeOf) {
    dots = [];
    grid.series.forEach((series, si) => {
      const pts = all[si];
      if (pts.length === 0) return;
      const radius = (ci: number) => sizeOf(si, ci);
      // (ADR-327 Phase 2 — 선택 밖 점은 neutral path 로 나눈다: `grid.unselected` 의 칸, scene · DOM 같은 격자.)
      const unselected = grid.unselected?.[si];
      const groups: [number, typeof pts][] =
        unselected?.size && series.seriesIndex !== CHART_OTHERS_COLOR_INDEX
          ? [
              [
                CHART_OTHERS_COLOR_INDEX,
                pts.filter((p) => unselected.has(p.ci)),
              ],
              [series.seriesIndex, pts.filter((p) => !unselected.has(p.ci))],
            ]
          : [[series.seriesIndex, pts]];
      for (const [fillSeries, group] of groups) {
        if (group.length === 0) continue;
        let x0 = Infinity;
        let y0 = Infinity;
        let x1 = -Infinity;
        let y1 = -Infinity;
        // 큰 점을 먼저 (작은 점이 위에 — 겹쳐도 작은 점이 보인다; 한 path 라 nonzero 로 합쳐진다).
        const ordered = [...group].sort((a, b) => radius(b.ci) - radius(a.ci));
        const d = ordered
          .map((p) => {
            const r = radius(p.ci);
            x0 = Math.min(x0, p.x - r);
            y0 = Math.min(y0, p.y - r);
            x1 = Math.max(x1, p.x + r);
            y1 = Math.max(y1, p.y + r);
            return circlePath(p.x, p.y, r);
          })
          .join(" ");
        dots!.push({
          kind: "path",
          d,
          bbox: { x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0) },
          fillSeries,
          fillOpacity: 0.75,
        });
      }
    });
    dots = neutralDotsFirst(dots);
  }
  const back: Mark[] = [];
  const front: Mark[] = [];
  // 사분면 — 기준 x 는 x 세로선 (5단계 D5a) 의 첫 값이 있으면 그 자리, 없으면 점 x 평균 (화면 좌표의 평균 =
  //   데이터 평균 — 스케일이 선형), 기준 y 는 값 축 기준선의 첫 값이 있으면 그 값, 없으면 y 평균. 선 둘 + 각 칸 모서리 이름 (왼쪽 위 · 오른쪽 위 · 왼쪽 아래 ·
  //   오른쪽 아래 — ztd 순서).
  const names = Array.isArray(props.quadrants)
    ? props.quadrants.map((q) => String(q).trim())
    : [];
  const flat = all.flat();
  if (names.some(Boolean) && flat.length > 0 && orientation !== "horizontal") {
    const xr =
      input.referenceXAt ?? flat.reduce((s, p) => s + p.x, 0) / flat.length;
    const yr =
      input.referenceY !== undefined
        ? value(input.referenceY)
        : flat.reduce((s, p) => s + p.y, 0) / flat.length;
    const lines: LineMark[] = [
      {
        kind: "line",
        x1: r2(xr),
        y1: plot.y,
        x2: r2(xr),
        y2: r2(plot.y + plot.h),
        role: "reference",
        dash: [4, 4],
      },
      {
        kind: "line",
        x1: plot.x,
        y1: r2(yr),
        x2: r2(plot.x + plot.w),
        y2: r2(yr),
        role: "reference",
        dash: [4, 4],
      },
    ];
    back.push(...lines);
    const cells = [
      {
        x: plot.x + 4,
        y: plot.y + fontSize,
        w: xr - plot.x,
        h: yr - plot.y,
        anchor: "start" as const,
      },
      {
        x: plot.x + plot.w - 4,
        y: plot.y + fontSize,
        w: plot.x + plot.w - xr,
        h: yr - plot.y,
        anchor: "end" as const,
      },
      {
        x: plot.x + 4,
        y: yr + fontSize,
        w: xr - plot.x,
        h: plot.y + plot.h - yr,
        anchor: "start" as const,
      },
      {
        x: plot.x + plot.w - 4,
        y: yr + fontSize,
        w: plot.x + plot.w - xr,
        h: plot.y + plot.h - yr,
        anchor: "end" as const,
      },
    ];
    cells.forEach((q, k) => {
      const name = names[k];
      if (!name || q.h < fontSize * 2 || q.w < fontSize * 4) return;
      const room = q.w - 12;
      const text = cutToWidth(name, room, fontSize);
      if (!text) return;
      back.push({
        kind: "text",
        x: r2(q.x),
        y: r2(q.y),
        text,
        anchor: q.anchor,
        baseline: "middle",
        role: "tick",
      });
    });
  }
  // 추세선 — 보이는 점 전체 (시리즈를 가리지 않는다) 의 최소제곱. 화면 좌표에서 맞춘다 (x · y 스케일이
  //   선형이라 데이터에서 맞춘 직선과 같은 선이다). 점의 x 범위 안, 그림 위아래 밖은 자른다.
  if (props.fit === "linear" && orientation !== "horizontal") {
    // (점 분산은 읽기 위한 자리다 — 추세는 데이터의 자리에서 맞춘다.)
    const own =
      input.axisBand === band
        ? flat
        : grid.series.flatMap((_, si) =>
            seriesAxialPoints(grid, si, input.axisBand, value).map((point) =>
              toScreen(orientation, point),
            ),
          );
    const fit = linearFit(own);
    if (fit) {
      let a = own.reduce((m, p) => Math.min(m, p.x), Infinity);
      let b = own.reduce((m, p) => Math.max(m, p.x), -Infinity);
      const top = plot.y;
      const bottom = plot.y + plot.h;
      if (fit.slope !== 0) {
        const xa = a + (top - fit.at(a)) / fit.slope;
        const xb = a + (bottom - fit.at(a)) / fit.slope;
        a = Math.max(a, Math.min(xa, xb));
        b = Math.min(b, Math.max(xa, xb));
      }
      if (b > a)
        front.push({
          kind: "line",
          x1: r2(a),
          y1: r2(fit.at(a)),
          x2: r2(b),
          y2: r2(fit.at(b)),
          role: "reference",
          width: 1.5,
        });
    }
  }
  // 점 이름 — 크기가 있으면 큰 점부터, 겹치면 앞 이름만 (가로 · 세로 상자 겹침), 최대 40 개.
  if (props.labelField) {
    const items = grid.series.flatMap((series, si) =>
      all[si].flatMap((p) => {
        const text = series.extras?.label?.get(p.ci);
        if (!text) return [];
        const size = series.extras?.size?.get(p.ci) ?? 0;
        return [{ p, text, size }];
      }),
    );
    items.sort((a, b) => b.size - a.size);
    const placed: Rect[] = [];
    for (const item of items) {
      if (placed.length >= 40) break;
      const w = approxTextWidth(item.text, fontSize);
      const gap = input.dotRadius + 3;
      // 오른쪽 먼저, 그림 밖이면 왼쪽 (ztd 와 같은 차례 — 오른쪽 · 왼쪽).
      const right = item.p.x + gap;
      const left = item.p.x - gap - w;
      const x =
        right + w <= plot.x + plot.w ? right : left >= plot.x ? left : null;
      if (x === null) continue;
      const box = { x, y: item.p.y - fontSize * 0.6, w, h: fontSize * 1.2 };
      if (
        placed.some(
          (q) =>
            box.x < q.x + q.w &&
            q.x < box.x + box.w &&
            box.y < q.y + q.h &&
            q.y < box.y + box.h,
        )
      )
        continue;
      placed.push(box);
      front.push({
        kind: "text",
        x: r2(box.x),
        y: r2(item.p.y),
        text: item.text,
        anchor: "start",
        baseline: "middle",
        role: "value",
      } satisfies TextMark);
    }
  }
  return { back, dots, front };
}
