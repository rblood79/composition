/**
 * Bar List — 이름 + 가로 막대 목록 (reaviz `BarList` · `BarListSeries` — 사용자 「새 종류 추가」 2026-12-01).
 *
 * reaviz 그대로 옮긴 것:
 * - 막대 길이 = 값 / 가장 큰 값 (`scaleLinear().domain([0, max]).rangeRound([0, 100])` — % 를 반올림), 기본 정렬 큰 값부터
 *   (`sortDirection: desc` → 우리 `sort` 기본 `descending`).
 * - 항목 = 이름 줄 (`labelPosition: top`) + 막대 칸 높이 10 · 막대 두께 5 (가운데) · 줄 사이 3 · 항목 아래 5.
 * - 칠 = 항목마다 팔레트 색 (`getColor(index)`).
 * - 값 글자 (`valuePosition`) — reaviz 기본 none. `showValueLabels` 를 켜면 막대 오른쪽 50px 칸 (`valueEnd`).
 *
 * 우리가 더한 것: 막대가 0 에서 자라는 진입 animation 은 DOM 만 (`RectMark.grow`, bullet 과 같은 장치) — Canvas 는 다
 * 자란 모양. 넘치는 항목은 앞 항목만 + `budget.rowsTruncated`.
 */
import { hasHighlight, highlightIndex } from "../../highlight";
import { r2 } from "../../scales";
import type { ChartTarget, Mark, TextMark } from "../../types";
import { readLabel, readNumber, requireField } from "../fields";
import { fitText } from "../shapes";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  sortByValue,
  sortOf,
  truncated,
  type CategoryContext,
} from "./common";
import { pct } from "./bars";

/** 막대 칸 높이 · 막대 두께 · 이름 ↔ 막대 · 항목 사이 (reaviz `BarListSeries.module.css`). */
export const BAR_LIST_TRACK = 10;
export const BAR_LIST_BAR = 5;
export const BAR_LIST_ROW_GAP = 3;
export const BAR_LIST_ITEM_GAP = 5;
/** 값 글자 칸 폭 (reaviz `valueEnd` — `grid-template-columns: 1fr 50px`) · 칸 사이 (`grid-column-gap: 5px`). */
export const BAR_LIST_VALUE_COLUMN = 50;
export const BAR_LIST_COLUMN_GAP = 5;

export interface BarListItem {
  row: number;
  label: string;
  value: number;
}

export function barListModel(ctx: CategoryContext): BarListItem[] | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null) return null;
  const items: BarListItem[] = [];
  let excluded = 0;
  rows.forEach((row, i) => {
    const value = readNumber(row, metric);
    if (!Number.isFinite(value)) {
      excluded++;
      return;
    }
    items.push({ row: i, label: readLabel(row, dimension), value });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no value`,
      String(excluded),
    );
  return sortByValue(items, sortOf(props, "descending"));
}

/** 막대 길이 비율 — reaviz `rangeRound([0, 100])` 의 정수 % (음수 · 0 은 0). */
export function barListPercent(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.round((value / max) * 100);
}

export function barListScene(ctx: CategoryContext) {
  const items = barListModel(ctx);
  if (items === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const lineH = fontSize * 1.25;
  const itemH = lineH + BAR_LIST_ROW_GAP + BAR_LIST_TRACK + BAR_LIST_ITEM_GAP;
  const fit = Math.max(1, Math.floor((outer.h + BAR_LIST_ITEM_GAP) / itemH));
  const shown = items.slice(0, fit);
  truncated(ctx, shown.length, items.length);
  const max = Math.max(0, ...items.map((item) => item.value));
  const total = items.reduce((s, item) => s + Math.max(0, item.value), 0);
  const values = props.showValueLabels === true;
  const barW = Math.max(
    1,
    outer.w - (values ? BAR_LIST_VALUE_COLUMN + BAR_LIST_COLUMN_GAP : 0),
  );
  const palette = Math.max(1, ctx.metrics.seriesCount);
  const picked = hasHighlight(props.highlight)
    ? highlightIndex(
        props.highlight,
        shown.map((item) => item.label),
        shown.map((item) => item.value),
        -1,
      )
    : null;
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  shown.forEach((item, k) => {
    const top = outer.y + k * itemH;
    const trackY = top + lineH + BAR_LIST_ROW_GAP;
    const barY = trackY + (BAR_LIST_TRACK - BAR_LIST_BAR) / 2;
    const w = (barListPercent(item.value, max) / 100) * barW;
    const color = k % palette;
    const dim = picked !== null && picked !== k ? 0.35 : 1;
    const id = `item-${k}`;
    if (w > 0)
      marks.push({
        kind: "rect",
        brighten: [id],
        x: r2(outer.x),
        y: r2(barY),
        w: r2(w),
        h: BAR_LIST_BAR,
        seriesIndex: color,
        ...(dim < 1 ? { fillOpacity: dim } : {}),
        grow: "x",
      });
    const name = fitText(item.label, outer.w, fontSize);
    if (name)
      texts.push({
        kind: "text",
        x: r2(outer.x),
        y: r2(top + lineH / 2),
        text: name,
        anchor: "start",
        baseline: "middle",
        role: "legend",
      });
    if (values) {
      const text = fitText(
        input.formatValue(item.value),
        BAR_LIST_VALUE_COLUMN,
        fontSize,
      );
      if (text)
        texts.push({
          kind: "text",
          x: r2(outer.x + barW + BAR_LIST_COLUMN_GAP),
          y: r2(trackY + BAR_LIST_TRACK / 2),
          text,
          anchor: "start",
          baseline: "middle",
          role: "value",
        });
    }
    targets.push({
      id,
      x: r2(outer.x + Math.max(w, 1) / 2),
      y: r2(barY),
      // 히트 = 항목 줄 전체 (이름 + 막대 칸) — 목록 항목 (`role="listitem"`) 처럼.
      rect: {
        x: r2(outer.x),
        y: r2(top),
        w: r2(outer.w),
        h: r2(lineH + BAR_LIST_ROW_GAP + BAR_LIST_TRACK),
      },
      rows: [item.row],
      title: item.label,
      entries: [
        { label: "Value", text: input.formatValue(item.value), series: color },
        {
          label: "Share",
          text: pct(total > 0 ? (Math.max(0, item.value) / total) * 100 : 0),
        },
      ],
    });
  });
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}
