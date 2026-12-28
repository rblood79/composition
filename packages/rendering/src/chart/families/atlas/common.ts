/** ADR-352 Phase 6 — 지도 넷이 같이 쓰는 입력 읽기 · 원 · 크기 범례. */
import { chartHiddenSet } from "../../hiddenSeries";
import { chartEmphasisOn } from "../../hoverKinds";
import { circleShape } from "../../marks/dots";
import { approxTextWidth, r2 } from "../../scales";
import {
  chartSeriesItems,
  chartSeriesLookup,
  type ChartSeriesLookup,
} from "../../seriesItems";
import type { Mark, PathMark, Rect } from "../../types";
import {
  categoryContext,
  seriesLegend,
  withPlot,
  type CategoryContext,
} from "../category/common";
import { fieldKey, numberList, readLabel, readNumber } from "../fields";
import type { ChartVisitInput } from "../types";
import { BORDER, type LonLat } from "./flat";

export const validLonLat = (lon: number, lat: number): boolean =>
  Math.abs(lon) <= 180 && Math.abs(lat) <= 90;

/** 좌표 글자 — 소수 넷째 자리까지 (Map 과 같다). */
export const coordinate = (value: number): string =>
  String(Math.round(value * 1e4) / 1e4);

export function excludedRows(ctx: CategoryContext, count: number, why: string) {
  if (count > 0)
    ctx.input.warning("values.excluded", `${count} rows ${why}`, String(count));
}

/** 표식 하나 — 행 하나. */
export interface Spot {
  row: number;
  at: LonLat;
  /** 크기 값 — 역할이 없으면 undefined. */
  size?: number;
  group: string;
  label: string;
}

/** 경도 · 위도 · 크기 · 그룹 · 이름을 읽는 지점 (bubble map · globe). */
export function readSpots(ctx: CategoryContext): Spot[] {
  const { props, rows } = ctx;
  const lonKey = fieldKey(props.dimension);
  const latKey = fieldKey(props.metric);
  const sizeKey = fieldKey(props.sizeField);
  const groupKey = fieldKey(props.color);
  const labelKey = fieldKey(props.labelField);
  let off = 0;
  let sizeless = 0;
  const out = rows.flatMap((row, i): Spot[] => {
    const lon = readNumber(row, lonKey);
    const lat = readNumber(row, latKey);
    if (!validLonLat(lon, lat)) {
      off++;
      return [];
    }
    const size = sizeKey === null ? undefined : readNumber(row, sizeKey);
    if (size !== undefined && !(size >= 0)) {
      sizeless++;
      return [];
    }
    return [
      {
        row: i,
        at: [lon, lat],
        ...(size !== undefined ? { size } : {}),
        group: groupKey === null ? "" : readLabel(row, groupKey),
        label: labelKey === null ? "" : readLabel(row, labelKey),
      },
    ];
  });
  excludedRows(ctx, off, "have no longitude · latitude in range");
  excludedRows(ctx, sizeless, "have no size or a size below 0");
  return out;
}

/** 장면 · 방문자 조작이 같이 읽는 입력. 나라의 통계는 행 전체에서 낸다 — 앞에서 자르면 행 순서가 값을 바꾼다. */
export const atlasContext = (
  ...[props, rows, size, metrics]: ChartVisitInput
): CategoryContext =>
  categoryContext(props, rows, size, metrics, props.chartType !== "choropleth");

/** 가장 큰 값 — 행이 많아도 인자로 펴지 않는다. */
export const largestOf = (values: readonly (number | undefined)[]) =>
  values.reduce<number>((a, b) => Math.max(a, b ?? 0), 0);

/** 그릴 표식이 상한을 넘으면 고르게 솎고 알린다. 표는 모두 싣는다. */
export function fewer<T>(ctx: CategoryContext, items: readonly T[]): T[] {
  const most = ctx.props.everyTarget ? Infinity : ctx.metrics.pointBudget;
  if (items.length <= most) return [...items];
  const every = Math.ceil(items.length / most);
  const kept = items.filter((_, i) => i % every === 0);
  ctx.input.warning(
    "budget.pointsThinned",
    `showing ${kept.length} of ${items.length} markers`,
    String(items.length),
  );
  return kept;
}

export const spotTitle = ({ label, at }: Spot): string =>
  label !== "" ? label : `${coordinate(at[1])}, ${coordinate(at[0])}`;

/** 그룹 색 · 범례 — 그룹이 없으면 첫 색 하나. 숨긴 그룹은 범례에만 남는다. */
export interface Groups {
  lookup: ChartSeriesLookup;
  color: (group: string) => number;
  hidden: (group: string) => boolean;
  grouped: boolean;
}
export function readGroups(ctx: CategoryContext): Groups & {
  legend: ReturnType<typeof seriesLegend>;
} {
  const { props, rows, metrics } = ctx;
  const grouped = fieldKey(props.color) !== null;
  const items = grouped
    ? chartSeriesItems(props, rows, metrics.seriesCount, {
        diagnostics: ctx.input.diagnostics,
      })
    : [];
  const off = chartHiddenSet(props);
  const lookup = chartSeriesLookup(items);
  const hidden = (group: string) =>
    off?.has(lookup.get(group)?.id ?? "") === true;
  return {
    lookup,
    grouped,
    hidden,
    color: (group) => lookup.get(group)?.seriesIndex ?? 0,
    legend: seriesLegend(
      ctx,
      items.map((item) => ({
        label: item.label ?? item.key,
        seriesIndex: item.seriesIndex,
        id: item.id,
        ...(hidden(item.key) ? { hidden: true } : {}),
      })),
    ),
  };
}

/** 원의 넓이가 값에 비례한다 — 가장 큰 값이 `largest` px. */
export const areaRadius =
  (largest: number, max: number) =>
  (value: number): number =>
    max > 0 ? largest * Math.sqrt(value / max) : 0;

/** 가장 큰 원의 반지름 — 작성한 범위의 큰 쪽, 없으면 그림 크기에서. (작은 쪽은 넓이의 비례를 깨서 읽지 않는다.) */
export function largestRadius(
  ctx: CategoryContext,
  box: Rect,
  share: number,
  most: number,
): number {
  const own = numberList(ctx.props.sizeRange).at(-1);
  return own !== undefined && own > 0
    ? Math.min(80, own)
    : Math.min(most, Math.max(6, Math.min(box.w, box.h) * share));
}

/** 바탕 땅과 갈리는 테두리 (`border` px) 를 두른 원. */
export const spotMark = (
  id: string,
  x: number,
  y: number,
  r: number,
  series: number,
  opacity: number,
  border: number,
): PathMark => ({
  kind: "path",
  brighten: [id],
  focus: [id],
  ...circleShape(x, y, r),
  fillSeries: series,
  fillOpacity: opacity,
  ...BORDER,
  strokeWidth: border,
});

/** 가리킨 원 — 맨 위에 축 색 테두리로 다시 그린다 (참조 `bubble-map-default` · `globe-default`). */
export const spotLift = (
  ctx: CategoryContext,
  ...[id, x, y, r, series, opacity]: Parameters<typeof spotMark>
) =>
  chartEmphasisOn(ctx.props)
    ? {
        lift: [
          {
            ...spotMark(id, x, y, r, series, opacity, 1.5),
            strokePaint: undefined,
            role: "axis" as const,
          },
        ],
      }
    : {};

/** 크기 지도의 원 불투명도 (참조 실측) — 범례의 견본도 같다. */
export const BUBBLE_OPACITY = 0.65;

/** 유효 숫자 둘로 자른 값 — 범례의 눈금. */
const round = (value: number): number => {
  const unit = 10 ** Math.floor(Math.log10(value) - 1);
  return Number((Math.round(value / unit) * unit).toPrecision(6));
};

/**
 * 크기 범례 — 원 셋 (가장 큰 값 · 그 1/4 · 1/16) 과 값. 분류 범례 (`seriesLegend`) 와 따로, 그림의 아래 (범례가 위면 위) 에
 * 한 줄로 놓는다. 자리가 모자라면 (그림의 1/4 을 넘으면) 두지 않는다.
 */
export function sizeLegend(
  ctx: CategoryContext,
  max: number,
  largest: number,
  name: string,
  /** 색으로 그룹을 가르는 지도의 견본은 역할 색이다. */
  grouped: boolean,
): { marks: Mark[]; ctx: CategoryContext } {
  const { outer, fontSize, legendFontSize } = ctx.frame;
  const height = Math.max(largest * 2, fontSize) + 12;
  if (!ctx.props.showLegend || !(max > 0) || height > outer.h / 4)
    return { marks: [], ctx };
  const radius = areaRadius(largest, max);
  const scale = legendFontSize / fontSize;
  const text = (label: string) => approxTextWidth(label, legendFontSize);
  const samples = [...new Set([1, 1 / 4, 1 / 16].map((s) => round(max * s)))]
    .filter((value) => value > 0)
    .map((value) => ({
      r: radius(value),
      label: ctx.input.formatValue(value),
    }));
  const GAP = 14;
  const width =
    text(name) +
    samples.reduce((sum, s) => sum + GAP + s.r * 2 + 6 + text(s.label), 0);
  if (width > outer.w) return { marks: [], ctx };
  const top = ctx.props.legendPosition === "top";
  const y = top ? outer.y + height / 2 - 6 : outer.y + outer.h - height / 2 + 6;
  let x = outer.x + (outer.w - width) / 2;
  const marks: Mark[] = [];
  const write = (label: string) => {
    marks.push({
      kind: "text",
      x: r2(x),
      y: r2(y),
      text: label,
      anchor: "start",
      baseline: "middle",
      role: "legend",
      ...(scale === 1 ? {} : { fontScale: scale }),
    });
    x += text(label);
  };
  write(name);
  for (const { r, label } of samples) {
    x += GAP;
    marks.push({
      kind: "path",
      ...circleShape(x + r, y, r),
      ...(grouped ? { fillPaint: "neutral" } : { fillSeries: 0 }),
      fillOpacity: grouped ? 0.35 : BUBBLE_OPACITY,
    });
    x += r * 2 + 6;
    write(label);
  }
  return {
    marks,
    ctx: withPlot(ctx, {
      ...outer,
      y: top ? r2(outer.y + height) : outer.y,
      h: r2(outer.h - height),
    }),
  };
}
