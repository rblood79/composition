/**
 * Bar List — 이름 + 가로 막대 목록 (reaviz `BarList` · `BarListSeries` — 사용자 「새 종류 추가」 2026-12-01).
 *
 * reaviz 그대로 옮긴 것:
 * - 막대 길이 = 값 / 가장 큰 값 (`scaleLinear().domain([0, max]).rangeRound([0, 100])` — % 를 반올림), 기본 정렬 큰 값부터
 *   (`sortDirection: desc` → 우리 `sort` 기본 `descending`).
 * - 항목 = 이름 줄 (`labelPosition: top`) + 막대 칸 높이 10 · 막대 두께 5 (가운데 — 이름이 위 · 아래일 때) · 줄 사이 3 · 항목 아래 5.
 * 참조 (shadcn `bar-sources`, 2026-12-28) 에 맞춘 것: 모든 막대가 한 계열 색 · 둥근 모서리 (rule `chart.barRadius`), 이름이
 * 옆이면 줄이 상자를 채우고 막대가 줄의 80 % 다.
 * - 값 글자 (`valuePosition`) — reaviz 기본 none. `showValueLabels` 를 켜면 값 글자, 자리는 `itemValuePosition` (기본
 *   end = 막대 오른쪽 50px 칸). 이름 자리 (`labelPosition`) → `itemLabelPosition`, 길이 기준 (`type`) → `barListType`
 *   (3단계 D4a — `barListItemLayout`).
 *
 * 우리가 더한 것: 막대가 0 에서 자라는 진입 animation 은 DOM 만 (`RectMark.grow`, bullet 과 같은 장치) — Canvas 는 다
 * 자란 모양. 넘치는 항목은 앞 항목만 그리고 그 아래 줄에 「+N」 (+ `budget.rowsTruncated`).
 */
import { highlightColor, highlightSet } from "../../highlight";
import { approxTextWidth, r2 } from "../../scales";
import type { ChartTarget, Mark, TextMark } from "../../types";
import { readLabel, readNumber, requireField } from "../fields";
import { fitText, moreText, roomScale } from "../shapes";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  sortByValue,
  sortOf,
  stayFor,
  truncated,
  type CategoryContext,
} from "./common";
import { pct } from "./bars";

/** 막대 칸 높이 · 막대 두께 · 이름 ↔ 막대 · 항목 사이 (reaviz `BarListSeries.module.css`). */
export const BAR_LIST_TRACK = 10;
export const BAR_LIST_BAR = 5;
/** 이름이 옆인 목록의 줄 높이 상한 · 막대의 몫 (참조 `bar-sources` 실측 — 42.6 에 34.1 = 0.8).
 * 상한은 여섯 항목이 640 × 360 을 채우는 높이다 — 참조는 상자 높이가 264 로 정해져 있다. */
const BAR_LIST_ROW_MAX = 56;
const BAR_LIST_ROW_FILL = 0.8;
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

/**
 * 막대 길이 % — count 는 가장 큰 값 기준, percent 는 값이 곧 % (reaviz `BarList` `type` — domain `[0, 100]`). reaviz 는
 * 100 을 넘는 값을 칸 밖까지 그리고, 우리는 칸 끝 (100) 에서 멈춘다.
 */
export function barListLength(
  value: number,
  max: number,
  type: "count" | "percent",
): number {
  if (type !== "percent") return barListPercent(value, max);
  return Math.min(100, Math.max(0, Math.round(value)));
}

export type BarListLabelPosition = "top" | "start" | "end" | "bottom" | "none";
export type BarListValuePosition = "none" | "start" | "end" | "bottom";

/** 항목 안 자리 (항목 위 끝 · 왼쪽 끝 기준) — reaviz `BarListSeries.module.css` 의 grid 를 옮겼다. */
export interface BarListItemLayout {
  /** 항목 높이 (항목 아래 틈 제외). */
  height: number;
  /** 막대 칸 (높이 `BAR_LIST_TRACK`) 의 위 끝 · 왼쪽 끝 · 폭. */
  bar: { x: number; y: number; w: number };
  /** 이름 글자 자리 (가운데 줄) · 칸 폭. 없으면 null. */
  label: { x: number; y: number; w: number } | null;
  value: { x: number; y: number; w: number } | null;
}

/**
 * 이름 · 값 자리 조합 → 항목 안 칸. reaviz 가 정한 조합은 그대로 (이름 start + 값 end = `2fr 2fr 1fr`, 이름 end + 값
 * start = `50px 1fr 1fr`, 이름 top · bottom · none + 값 start · end = 값 칸 50px). reaviz 가 정하지 않은 조합 (이름과 값이
 * 같은 쪽, 이름 bottom + 값 bottom) 은 같은 규칙을 이어 쓴다: 칸 순서 = [이름 start][값 start][막대][값 end][이름 end],
 * 이름 칸 : 막대 = 1 : 1 · 값 칸 50px, 줄 순서 = [이름 top][막대][값 bottom][이름 bottom].
 */
export function barListItemLayout(
  labelPos: BarListLabelPosition,
  valuePos: BarListValuePosition,
  width: number,
  fontSize: number,
  /** 가장 긴 이름 · 값의 폭 — 이름이 옆이면 두 칸이 이보다 넓지 않다 (남는 폭은 막대가 쓴다). */
  widest: { label: number; value: number } = {
    label: Infinity,
    value: Infinity,
  },
): BarListItemLayout {
  const lineH = fontSize * 1.25;
  const gap = BAR_LIST_COLUMN_GAP;
  const labelCol = labelPos === "start" || labelPos === "end";
  const valueCol = valuePos === "start" || valuePos === "end";
  // 칸 폭.
  let labelW = 0;
  let valueW = 0;
  const gaps = (labelCol ? gap : 0) + (valueCol ? gap : 0);
  const room = Math.max(0, width - gaps);
  if (labelCol && valueCol && labelPos === "start" && valuePos === "end") {
    labelW = (room * 2) / 5;
    valueW = room / 5;
  } else {
    valueW = valueCol ? Math.min(BAR_LIST_VALUE_COLUMN, room) : 0;
    labelW = labelCol ? (room - valueW) / 2 : 0;
  }
  if (labelCol) {
    labelW = Math.min(labelW, widest.label);
    valueW = Math.min(valueW, widest.value);
  }
  const barW = Math.max(1, room - labelW - valueW);
  // 칸 x — [이름 start][값 start][막대][값 end][이름 end].
  let x = 0;
  const labelStartX = x;
  if (labelPos === "start") x += labelW + gap;
  const valueStartX = x;
  if (valuePos === "start") x += valueW + gap;
  const barX = x;
  x += barW;
  if (valuePos === "end") x += gap;
  const valueEndX = x;
  if (valuePos === "end") x += valueW;
  if (labelPos === "end") x += gap;
  const labelEndX = x;
  // 줄 — 막대 줄 높이 = 막대 칸과 같은 줄에 선 글자 중 큰 것 (값 글자는 reaviz `line-height: 10px`).
  const barRowH = Math.max(BAR_LIST_TRACK, labelCol ? lineH : 0);
  let y = 0;
  let labelY = -1;
  if (labelPos === "top") {
    labelY = lineH / 2;
    y += lineH + BAR_LIST_ROW_GAP;
  }
  const barRowY = y;
  y += barRowH;
  let valueY = barRowY + barRowH / 2;
  if (valuePos === "bottom") {
    y += BAR_LIST_ROW_GAP;
    valueY = y + BAR_LIST_TRACK / 2;
    y += BAR_LIST_TRACK;
  }
  if (labelPos === "bottom") {
    y += BAR_LIST_ROW_GAP;
    labelY = y + lineH / 2;
    y += lineH;
  }
  if (labelCol) labelY = barRowY + barRowH / 2;
  const label =
    labelPos === "none"
      ? null
      : labelPos === "start"
        ? { x: labelStartX, y: labelY, w: labelW }
        : labelPos === "end"
          ? { x: labelEndX, y: labelY, w: labelW }
          : { x: 0, y: labelY, w: width };
  const value =
    valuePos === "none"
      ? null
      : valuePos === "start"
        ? { x: valueStartX, y: valueY, w: valueW }
        : valuePos === "end"
          ? { x: valueEndX, y: valueY, w: valueW }
          : { x: 0, y: valueY, w: width };
  return {
    height: y,
    bar: { x: barX, y: barRowY + (barRowH - BAR_LIST_TRACK) / 2, w: barW },
    label,
    value,
  };
}

export function barListScene(ctx: CategoryContext) {
  const items = barListModel(ctx);
  if (items === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const labelPos: BarListLabelPosition = props.itemLabelPosition ?? "top";
  const valuePos: BarListValuePosition =
    props.showValueLabels === true
      ? (props.itemValuePosition ?? "end")
      : "none";
  const type = props.barListType === "percent" ? "percent" : "count";
  // 큰 상자 = 항목 전체를 같은 배율로 (자리 · 두께 · 글자).
  const z = props.everyTarget ? 1 : roomScale(outer);
  const widest = (texts: string[]) =>
    Math.max(...texts.map((text) => approxTextWidth(text, fontSize))) + 2;
  // (그릴 수 있는 앞 항목만 잰다 — 보이지 않는 긴 이름이 막대를 좁히지 않는다.)
  const near = items.slice(0, Math.ceil(outer.h / BAR_LIST_TRACK));
  const layout = barListItemLayout(labelPos, valuePos, outer.w / z, fontSize, {
    label: widest(near.map((item) => item.label)),
    value: widest(near.map((item) => input.formatValue(item.value))),
  });
  const minH = (layout.height + BAR_LIST_ITEM_GAP) * z;
  const fit = Math.max(1, Math.floor((outer.h + BAR_LIST_ITEM_GAP * z) / minH));
  // 넘치면 마지막 항목 아래 한 줄이 「+N」 — 글자 한 줄이 들어갈 때까지 항목을 더 뺀다 (이름 없는 항목은 글자보다
  //   낮아 둘을 빼기도 한다). 하나만 남겨도 자리가 없으면 표시 없이 들어가는 만큼 그린다.
  const over = items.length > fit;
  const moreRoom = (n: number) => outer.h - n * minH >= fontSize * 1.25 * z;
  let count = fit;
  if (over && moreRoom(1)) while (!moreRoom(count)) count--;
  const shown = items.slice(0, count);
  truncated(ctx, shown.length, items.length);
  // 이름이 옆이면 줄을 늘려 상자를 채운다 (들어가는 수는 가장 낮은 줄로 이미 정했다).
  const inline = labelPos === "start" || labelPos === "end";
  const itemH =
    inline && !over
      ? Math.max(minH, Math.min(BAR_LIST_ROW_MAX * z, outer.h / shown.length))
      : minH;
  /** 늘어난 줄에서 글자 · 막대가 내려가는 몫. */
  const drop = (itemH - minH) / 2;
  const thick = inline ? itemH * BAR_LIST_ROW_FILL : BAR_LIST_BAR * z;
  const max = Math.max(0, ...items.map((item) => item.value));
  const total = items.reduce((s, item) => s + Math.max(0, item.value), 0);
  const radius = Math.min(ctx.metrics.barRadius, thick / 2);
  // 강조 = 고른 항목 전부 (`highlightSet` — 둘 이상 골라도 하나만 남던 것, Codex 판독 2026-12-01).
  const picked = highlightSet(
    props.highlight,
    shown.map((item) => item.label),
    shown.map((item) => item.value),
  );
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  shown.forEach((item, k) => {
    const top = outer.y + k * itemH + drop;
    const trackX = outer.x + layout.bar.x * z;
    const trackY = top + layout.bar.y * z;
    const barY = trackY + (BAR_LIST_TRACK * z - thick) / 2;
    const w = (barListLength(item.value, max, type) / 100) * layout.bar.w * z;
    const scaled = z > 1 ? { fontScale: r2(z) } : {};
    const color = highlightColor(picked, k, 0);
    const id = `item-${k}`;
    if (w > 0)
      marks.push({
        kind: "rect",
        brighten: [id],
        x: r2(trackX),
        y: r2(barY),
        w: r2(w),
        h: r2(thick),
        radius: r2(radius),
        seriesIndex: color,
        grow: "x",
      });
    if (layout.label) {
      const name = fitText(item.label, layout.label.w, fontSize);
      if (name)
        texts.push({
          kind: "text",
          // (왼쪽 이름은 막대 쪽에 붙는다 — 축 글자처럼.)
          x: r2(
            outer.x +
              (layout.label.x + (labelPos === "start" ? layout.label.w : 0)) *
                z,
          ),
          y: r2(top + layout.label.y * z),
          ...scaled,
          text: name,
          anchor: labelPos === "start" ? "end" : "start",
          baseline: "middle",
          role: inline ? "tick" : "legend",
        });
    }
    if (layout.value) {
      const text = fitText(
        input.formatValue(item.value),
        layout.value.w,
        fontSize,
      );
      if (text)
        texts.push({
          kind: "text",
          x: r2(outer.x + layout.value.x * z),
          y: r2(top + layout.value.y * z),
          ...scaled,
          text,
          anchor: "start",
          baseline: "middle",
          role: "value",
          ...stayFor(props, id),
        });
    }
    targets.push({
      id,
      x: r2(trackX + Math.max(w, 1) / 2),
      y: r2(barY),
      // 히트 = 항목 줄 전체 (이름 + 막대 칸 + 값) — 목록 항목 (`role="listitem"`) 처럼.
      rect: {
        x: r2(outer.x),
        y: r2(top - drop),
        w: r2(outer.w),
        h: r2(itemH - BAR_LIST_ITEM_GAP * z),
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
  if (over && moreRoom(count))
    texts.push(
      moreText(
        items.length - count,
        outer.x + (layout.label ?? layout.bar).x * z,
        outer.y + count * itemH + fontSize * 0.625 * z,
        { fontScale: z },
      ),
    );
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}
