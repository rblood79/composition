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
import { toScreen } from "../curves";
import { approxTextWidth, r2 } from "../scales";
import type { BandScale, LinearScale } from "../scales";
import { timeLabelParser } from "../series";
import type { SeriesGrid, StackMode } from "../series";
import type { ChartProps, Mark, PathMark, Rect, TextMark } from "../types";
import { circlePath, neutralDotsFirst } from "./dots";
import { fittedSizeRange } from "./sizeRange";
export { SIZE_RANGE_DEFAULT } from "./sizeRange";
import { chartLook } from "../families/registry";
import { seriesAxialPoints } from "./line";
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

export function buildSeriesExtraMarks(
  input: SeriesExtraInput,
): SeriesExtraMarks {
  const t = input.props.chartType;
  // (범위 띠 · 끝 이름표 · 마지막 값 — 켠 차트만 받는 chunk 가 그린다. 켠 것의 판정은 `chartLookNeeded` 다.)
  if (t === "line" || t === "area")
    return chartLook()?.drawLineExtras(input) ?? EMPTY;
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
  // (사분면 · 추세선은 켠 차트만 받는 chunk 가 그린다. 켠 것의 판정은 `chartLookNeeded` 다.)
  const flat = all.flat();
  const notes = chartLook()?.drawScatterNotes(input, flat);
  back.push(...(notes?.back ?? []));
  front.push(...(notes?.front ?? []));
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
