/**
 * ADR-352 Phase 7-B — 분포 종류의 두 방향과 항목 색. 묶음을 늘어놓는 종류 (box · beeswarm) 는 배치를 (범주 자리, 값 자리) 로 한
 * 번만 계산하고, 화면 좌표는 여기서 낸다 — 가로 · 세로가 같은 식을 쓴다.
 */
import { CHART_OTHERS_COLOR_INDEX } from "../../budget";
import { chartItemLooks, type ChartItemLook } from "../../marks/itemLook";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import type { LinearScale } from "../../scales";
import {
  chartSeriesItems,
  chartSeriesLookup,
  type ChartSeriesItem,
} from "../../seriesItems";
import type {
  AxisScene,
  ChartLegendPosition,
  ChartPaintRole,
  Rect,
  TextMark,
} from "../../types";
import {
  tickColumnWidth,
  truncated,
  valueAxisX,
  valueAxisY,
  type CategoryContext,
  type FamilyLegendItem,
} from "../category/common";
import { fieldKey, readLabel } from "../fields";
import { ticksFor } from "../niceScale";
import { fitText } from "../shapes";

/** 이름 열의 폭 상한 (그림 폭 대비) 과 글자 뒤 여유 — 줄로 늘어놓는 종류가 같이 쓴다. */
export function nameColumn(
  names: readonly string[],
  width: number,
  fontSize: number,
): number {
  return Math.min(
    width * 0.26,
    names.reduce((m, n) => Math.max(m, approxTextWidth(n, fontSize)), 20) + 10,
  );
}

/** 줄 왼쪽의 이름 — `right` 에 끝 정렬, 이름 자리 (`width`) 보다 길면 줄인다. */
export function nameText(
  name: string,
  right: number,
  y: number,
  width: number,
  fontSize: number,
): TextMark {
  return {
    kind: "text",
    x: r2(right),
    y: r2(y),
    text: fitText(name, width, fontSize),
    anchor: "end",
    baseline: "middle",
    role: "tick",
  };
}

export interface GroupPlane {
  value: LinearScale;
  axis: AxisScene;
  /** 그리는 묶음 수 (자리가 모자라면 앞의 것만). */
  shown: number;
  /** 범주 축의 두 끝 · 값 축의 화면 상자 (작은 좌표 · 길이) · 값이 가장 작은 자리. */
  from: number;
  to: number;
  near: number;
  length: number;
  floor: number;
  /** 이름 열의 폭과 그 안에서 글자가 쓸 수 있는 폭 (`rows` 만). */
  labelW: number;
  nameW: number;
  at(along: number, across: number): [number, number];
  /** (범주 자리, 값 자리) 의 상자 → 화면 상자 (반올림 전). */
  box(along: number, across: number, size: number, length: number): Rect;
}

export const roundRect = ({ x, y, w, h }: Rect): Rect => ({
  x: r2(x),
  y: r2(y),
  w: r2(w),
  h: r2(h),
});

export function groupPlane(
  ctx: CategoryContext,
  input: {
    domain: readonly [number, number];
    names: readonly string[];
    /** 줄로 늘어놓는다 (가로 값 축). */
    rows: boolean;
    /** 묶음 하나의 최소 폭 (px). */
    least: number;
    /** 묶음 이름을 줄 왼쪽에 둔다 (`rows`). */
    named?: boolean;
    /** 값 축 위쪽에 비우는 줄 (세로 값 축). */
    head?: number;
    legend?: ChartLegendPosition;
    /** 끝 눈금 글자가 상자를 넘지 않게 값 축을 줄인다. */
    clearEnd?: boolean;
  },
): GroupPlane | null {
  const { outer, fontSize, size } = ctx.frame;
  const { domain, names, rows, least, legend } = input;
  const right = outer.x + outer.w;
  const bottom =
    outer.y + outer.h - (fontSize + (legend === "bottom" ? 5 : 10));
  const count = (px: number) =>
    Math.max(1, Math.min(names.length, Math.floor(px / least)));
  if (!rows) {
    const ticks = ticksFor(
      domain[0],
      domain[1],
      Math.max(2, Math.round(outer.h / 70)),
    );
    const left =
      outer.x +
      tickColumnWidth(ticks, ctx.input.formatValue, fontSize) -
      (legend === "left" ? 2 : 0);
    const top =
      outer.y + fontSize * (legend === "top" ? 0.5 : 0.6) + (input.head ?? 0);
    if (bottom - top < 8) return null;
    const shown = count(right - left - 8);
    truncated(ctx, shown, names.length);
    const value = linearScale(domain, [bottom, top]);
    return {
      value,
      axis: valueAxisY(ctx, domain, ticks, value, left, right),
      shown,
      from: left + 4,
      to: right - 4,
      near: top,
      length: bottom - top,
      floor: bottom,
      labelW: 0,
      nameW: 0,
      at: (along, across) => [along, across],
      box: (x, y, w, h) => ({ x, y, w, h }),
    };
  }
  const top = outer.y + (legend === "top" ? 0 : 6);
  if (bottom - top < 8) return null;
  const shown = count(bottom - top);
  truncated(ctx, shown, names.length);
  const labelW = input.named
    ? nameColumn(names.slice(0, shown), outer.w, fontSize) -
      (legend === "left" ? 10 : 0)
    : 0;
  const ticks = Math.max(2, Math.round(outer.w / 110));
  const end = input.clearEnd
    ? approxTextWidth(
        ctx.input.formatValue(
          ticksFor(domain[0], domain[1], ticks).at(-1) ?? 0,
        ),
        fontSize,
      ) /
        2 -
      (legend === "right" ? 0 : size.width - right)
    : 0;
  const near = outer.x + labelW + 10;
  const far = right - Math.max(10, end);
  const value = linearScale(domain, [near, far]);
  return {
    value,
    axis: valueAxisX(ctx, domain, value, top, bottom, ticks),
    shown,
    from: top,
    to: bottom,
    near,
    length: far - near,
    floor: near,
    labelW,
    // (왼쪽 범례에는 이름 앞 여유가 없다 — 열의 폭이 곧 글자의 자리다.)
    nameW: legend === "left" ? labelW : labelW - 4,
    at: (along, across) => [across, along],
    box: (y, x, h, w) => ({ x, y, w, h }),
  };
}

/** 칠 하나 — 역할 색이거나 팔레트 자리 (툴팁 견본도 같은 모양이다). */
export type Tone = { paint: ChartPaintRole } | { series: number };
export const toneFill = (tone: Tone) =>
  "series" in tone ? { fillSeries: tone.series } : { fillPaint: tone.paint };
export const toneStroke = (tone: Tone) =>
  "series" in tone
    ? { strokeSeries: tone.series }
    : { strokePaint: tone.paint };
/** 가리킨 점 (`ChartActivePoint`) 의 색. */
export const tonePoint = (tone: Tone) =>
  "series" in tone ? tone : { series: 0, paint: tone.paint };
/** 이어지는 색 (`withItemLook`) 의 첫 색. */
export const toneColor = (tone: Tone) =>
  "series" in tone ? tone.series : tone.paint;

/** 묶음을 나누지 않은 차트의 칠 — 고른 강조가 없으면 (`hi` < 0) 모두 첫 계열 색, 있으면 고른 것만 색 (참조 전수 맞춤 2026-12-28). */
export const plainTone = (hi: number, k: number): Tone =>
  hi < 0 ? { series: 0 } : { paint: k === hi ? "accent" : "neutral" };

/** `color` 로 나눈 묶음 — 이름 · 색 · 순서는 시리즈 표시 표. */
export interface ColorGroups {
  items: readonly ChartSeriesItem[];
  of(row: number): ChartSeriesItem;
  nameOf(item: ChartSeriesItem): string;
  /** 칠과 모양 — `off` (적은 강조 밖) 면 중립색이고 무늬도 없다. */
  tone(item: ChartSeriesItem, off: boolean): Tone;
  look(item: ChartSeriesItem, off: boolean): ChartItemLook | undefined;
  legend: FamilyLegendItem[];
}

/** `color` 를 적은 차트만 — 적지 않았으면 null 이고 지금 그림이다. */
export function colorGroups(ctx: CategoryContext): ColorGroups | null {
  const { props, rows, metrics, input } = ctx;
  const key = fieldKey(props.color);
  if (key === null) return null;
  const items = chartSeriesItems(props, rows, metrics.seriesCount, {
    diagnostics: input.diagnostics,
  });
  const lookup = chartSeriesLookup(items);
  const looks = chartItemLooks(props, metrics.seriesCount);
  const nameOf = (item: ChartSeriesItem) => lookup.nameOf(item.key);
  return {
    items,
    of: (row) => lookup.get(readLabel(rows[row]!, key))!,
    nameOf,
    tone: (item, off) => ({
      series: off ? CHART_OTHERS_COLOR_INDEX : item.seriesIndex,
    }),
    look: (item, off) => (off ? undefined : looks.get(item.id)),
    legend: items.map((item) => ({
      label: nameOf(item),
      seriesIndex: item.seriesIndex,
    })),
  };
}
