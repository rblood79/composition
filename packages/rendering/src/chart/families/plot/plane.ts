/**
 * ADR-352 Phase 6 — 두 축이 모두 숫자인 그림의 공용 자리: 눈금 · 격자 · 눈금 글자의 여백과 화면 좌표. 네 종류가 같은 축을
 * 쓴다 — 값 축 (`valueAxisX` · `valueAxisY`) 의 모양 · 글자 솎기는 다른 family 와 같다. 격자는 가로선만 긋는다 (참조와 같다).
 */
import { chartHiddenSet } from "../../hiddenSeries";
import {
  CHART_AUTO_NUMBER_FORMAT,
  chartValueFormatter,
} from "../../presentation";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import type { LinearScale } from "../../scales";
import { chartSeriesItems, chartSeriesName } from "../../seriesItems";
import type {
  AxisScene,
  ChartLegendPosition,
  ChartRow,
  Rect,
} from "../../types";
import {
  tickColumnWidth,
  valueAxisX,
  valueAxisY,
  type CategoryContext,
  type FamilyLegendItem,
} from "../category/common";
import { fieldKey, readLabel } from "../fields";
import { niceDomain, ticksFor } from "../niceScale";

export type Span = readonly [number, number];
type Format = (value: number) => string;

/** `valueFormat` 은 주 값에만 걸린다 — 나머지 축은 자동 형식. */
export const plainNumber = chartValueFormatter(CHART_AUTO_NUMBER_FORMAT);

/** 비율 → 「33.4%」. */
export const percentText = (share: number) =>
  `${Math.round(share * 1000) / 10}%`;

/** 열 이름 — 기본 열 (새 차트의 표본) 이면 축 이름. */
export const axisName = (ref: unknown, own: string, fallback: string) => {
  const key = fieldKey(ref);
  return key === null || key === own ? fallback : key;
};

/** 간격 (칸 · 격자) 이 갈라 볼 수 있는 자릿수까지만 — 축의 값 크기와 무관하다 (연도 · 큰 번호도 서로 갈린다). */
export const nearTo = (value: number, gap: number) =>
  Number(
    value.toFixed(
      gap > 0 ? Math.min(12, Math.max(0, 1 - Math.floor(Math.log10(gap)))) : 12,
    ),
  );

/** 자동 자릿수로 자른 값 — 통계값의 긴 소수를 읽을 만큼만 남긴다. */
export const rounded = (value: number, digits = 4) =>
  Number.isFinite(value) ? Number(value.toPrecision(digits)) : value;

export interface PlaneInput {
  x: Span;
  y: Span;
  formatX: Format;
  formatY: Format;
  /** 표식이 축 글자를 덮지 않게 안으로 들이는 폭 (px). */
  inset?: number;
  /** 깔끔한 눈금까지 넓힌다 (기본). 끄면 준 범위 그대로. */
  nice?: boolean;
  /** 범례가 선 자리 — 그쪽은 축 글자의 끝부터 범례까지가 틈이다. */
  legend?: ChartLegendPosition;
}

export interface Plane {
  plot: Rect;
  x: LinearScale;
  y: LinearScale;
  axes: AxisScene[];
}

/** 눈금 수 — 가로는 눈금 하나에 90px, 세로는 45px. */
const tickCount = (px: number, each: number, most: number) =>
  Math.max(1, Math.min(most, Math.round(px / each)));

const widened = (given: Span, count: number, nice: boolean): Span => {
  let [lo, hi] = given;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  if (lo === hi) {
    const by = Math.abs(lo) * 0.2 || 1;
    [lo, hi] = [lo - by, hi + by];
  }
  if (!nice) return [lo, hi];
  // 넓히면 눈금 간격이 커질 수 있다 — 양 끝이 눈금에 설 때까지.
  for (let turn = 0; turn < 3; turn++) {
    const [from, to] = niceDomain(lo, hi, count, { zero: false });
    if (from === lo && to === hi) break;
    [lo, hi] = [from, to];
  }
  return [lo, hi];
};

export function planeOf(ctx: CategoryContext, input: PlaneInput): Plane {
  const { outer, fontSize } = ctx.frame;
  const { nice = true, inset = 0, formatX, formatY } = input;
  // 눈금 글자를 두면 그림 자리가 남지 않는 작은 상자는 그림만.
  const shown =
    ctx.props.showAxis !== false &&
    outer.w >= fontSize * 9 &&
    outer.h >= fontSize * 5;
  const ny = tickCount(outer.h, 45, 6);
  const domainY = widened(input.y, ny, nice);
  const ticksY = ticksFor(domainY[0], domainY[1], ny);
  // (글자는 그림에서 6px 떨어져 끝난다 — `tickColumnWidth` 는 상자 끝과의 여유를 더 둔다. 왼쪽 범례에는 여유가 없다.)
  const left = !shown
    ? 0
    : input.legend === "left"
      ? Math.max(...ticksY.map((t) => approxTextWidth(formatY(t), fontSize))) +
        6
      : tickColumnWidth(ticksY, formatY, fontSize);
  const nx = tickCount(outer.w - left, 90, 8);
  const domainX = widened(input.x, nx, nice);
  const last = ticksFor(domainX[0], domainX[1], nx).at(-1);
  // 오른쪽 끝 눈금 글자의 반 폭이 차트 상자 (여백 포함) 를 넘지 않게.
  const spare = ctx.frame.size.width - outer.x - outer.w;
  const half =
    shown && last !== undefined
      ? approxTextWidth(formatX(last), fontSize) / 2
      : 0;
  const right =
    input.legend === "right"
      ? half
      : half > 0
        ? Math.max(0, half - spare + 2)
        : 0;
  const top = !shown
    ? 0
    : input.legend === "top"
      ? fontSize / 2
      : Math.max(0, fontSize / 2 - outer.y + 2);
  const bottom = shown ? fontSize + (input.legend === "bottom" ? 5 : 8) : 0;
  const plot: Rect = {
    x: r2(outer.x + left),
    y: r2(outer.y + top),
    w: r2(Math.max(1, outer.w - left - right)),
    h: r2(Math.max(1, outer.h - top - bottom)),
  };
  const by = Math.min(inset, plot.w / 4, plot.h / 4);
  const x = linearScale(domainX, [plot.x + by, plot.x + plot.w - by]);
  const y = linearScale(domainY, [plot.y + plot.h - by, plot.y + by]);
  const x1 = plot.x + plot.w;
  const y1 = plot.y + plot.h;
  const axisY = valueAxisY(ctx, domainY, ticksY, y, plot.x, x1, formatY);
  if (!shown) return { plot, x, y, axes: [{ ...axisY, ticks: [] }] };
  const axisX = valueAxisX(
    {
      ...ctx,
      props: { ...ctx.props, gridLine: "none" },
      input: { ...ctx.input, formatValue: formatX },
    },
    domainX,
    x,
    plot.y,
    y1,
    nx,
  );
  return { plot, x, y, axes: [axisY, axisX] };
}

export interface PlaneGroup {
  key: string;
  name: string;
  series: number;
}

/** 색으로 가르는 묶음 — 표시 표 (`seriesConfig`) 의 순서 · 이름 · 색, 숨긴 것은 범례에만. 묶는 열이 없으면 하나. */
export function planeGroups(
  ctx: CategoryContext,
  rows: readonly ChartRow[],
): {
  groups: PlaneGroup[];
  legend: FamilyLegendItem[];
  groupOf: (row: ChartRow) => string;
} {
  const { props, metrics, input } = ctx;
  const color = fieldKey(props.color);
  if (color === null)
    return {
      groups: [{ key: "", name: "", series: 0 }],
      legend: [],
      groupOf: () => "",
    };
  const hidden = chartHiddenSet(props);
  const items = chartSeriesItems(props, rows, metrics.seriesCount, {
    diagnostics: input.diagnostics,
  });
  return {
    groups: items
      .filter((item) => !hidden?.has(item.id))
      .map((item) => ({
        key: item.key,
        name: chartSeriesName(item),
        series: item.seriesIndex,
      })),
    legend: items.map((item) => ({
      label: chartSeriesName(item),
      seriesIndex: item.seriesIndex,
      id: item.id,
      ...(hidden?.has(item.id) ? { hidden: true } : {}),
    })),
    groupOf: (row) => readLabel(row, color),
  };
}

/** 그릴 점이 예산을 넘으면 고르게 솎는다 (표는 전부 읽는다). */
export function thinned<T>(ctx: CategoryContext, items: readonly T[]): T[] {
  const most = ctx.props.everyTarget ? Infinity : ctx.metrics.pointBudget;
  if (items.length <= most) return [...items];
  const every = Math.ceil(items.length / most);
  const kept = items.filter((_, i) => i % every === 0);
  ctx.input.warning(
    "budget.pointsThinned",
    `showing ${kept.length} of ${items.length} points`,
    String(items.length),
  );
  return kept;
}

/** 빠진 행의 진단. */
export function excluded(ctx: CategoryContext, count: number, why: string) {
  if (count > 0)
    ctx.input.warning("values.excluded", `${count} rows ${why}`, String(count));
}

export const extent = (values: Iterable<number>): Span => {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
};
