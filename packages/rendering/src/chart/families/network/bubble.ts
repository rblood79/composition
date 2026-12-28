/**
 * bubble — 원 채우기 (reaviz `BubbleChart` — 사용자 결정 2026-12-01, 그전 산점도의 프리셋 행). 항목 하나 = 원 하나,
 * 넓이 ∝ 값 (반지름 ∝ √값). 축 없이 그림 영역에 원을 서로 닿게 채운다 (d3 `pack().padding(3)` — `pack.ts`).
 *
 * - 놓는 순서 = 데이터 순서 (reaviz 의 정렬 비교는 객체끼리 빼서 NaN 이라 실제로 데이터 순서다). `sort` 로 큰 · 작은
 *   순서를 고를 수 있다.
 * - 칠 = 항목마다 팔레트 색 (reaviz `BubbleSeries` 의 `getColor(index)`). `highlight` 를 주면 고른 항목 밖이 옅다.
 * - 원 안 글자 = 이름 (reaviz `BubbleLabel` — 단어 사이 줄바꿈) + 들어가면 값 — 칠의 해석된 색에서 대비 큰 쪽
 *   (`TextMark.inkOn`). 원에 들어가지 않으면 적지 않는다 (값은 툴팁).
 * - reaviz 프로퍼티 → 우리 prop: `Bubble` 의 `mask` (빗금) · `glow` → `fillPattern` · `glow`, `BubbleLabel` 표시 →
 *   `showValueLabels`, `tooltip` → `showTooltip`.
 */
import { isChartMarkPattern } from "../../markPatterns";
import { hasHighlight, highlightIndex } from "../../highlight";
import { circlePath } from "../../marks/dots";
import { gradientAlphaAt, shapeFillGradient } from "../../marks/gradientStops";
import { r2 } from "../../scales";
import type { ChartTarget, Mark, TextMark } from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  sortByValue,
  sortOf,
  type CategoryContext,
} from "../category/common";
import { readLabel, readNumber, requireField } from "../fields";
import { fitText, wrapWords } from "../shapes";
import { packCircles } from "./pack";
import { pct } from "./tree";

/** 원 사이 틈 (reaviz `pack().padding(3)`). */
export const BUBBLE_PADDING = 3;

export interface BubbleItem {
  row: number;
  label: string;
  value: number;
}

export function bubbleModel(ctx: CategoryContext): BubbleItem[] | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null) return null;
  const items: BubbleItem[] = [];
  let excluded = 0;
  rows.forEach((row, i) => {
    const value = readNumber(row, metric);
    if (!(Number.isFinite(value) && value > 0)) {
      excluded++;
      return;
    }
    items.push({ row: i, label: readLabel(row, dimension), value });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no value or a value of 0 or less`,
      String(excluded),
    );
  return sortByValue(items, sortOf(props, "none"));
}

export function bubbleScene(ctx: CategoryContext) {
  const items = bubbleModel(ctx);
  if (items === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const circles = packCircles(
    items.map((item) => item.value),
    outer.w,
    outer.h,
    BUBBLE_PADDING,
  );
  const palette = Math.max(1, ctx.metrics.seriesCount);
  const picked = hasHighlight(props.highlight)
    ? highlightIndex(
        props.highlight,
        items.map((item) => item.label),
        items.map((item) => item.value),
        -1,
      )
    : null;
  const labels = props.showValueLabels !== false;
  // reaviz `Bubble` 의 `mask` (빗금) · `glow` → `fillPattern` · `glow` (2026-12-01).
  const pattern = isChartMarkPattern(props.fillPattern)
    ? props.fillPattern
    : null;
  const effects = {
    ...(pattern ? { fillPattern: pattern } : {}),
    ...(props.glow === true ? { glow: true } : {}),
  };
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  let hidden = 0;
  items.forEach((item, k) => {
    const c = circles[k];
    const r = c.r;
    if (!(r >= 0.5) && !props.everyTarget) {
      hidden++;
      return;
    }
    const cx = outer.x + c.x;
    const cy = outer.y + c.y;
    const color = k % palette;
    const dim = picked !== null && picked !== k ? 0.35 : 1;
    const id = `item-${k}`;
    const d = circlePath(cx, cy, r);
    const bbox = {
      x: r2(cx - r),
      y: r2(cy - r),
      w: r2(r * 2),
      h: r2(r * 2),
    };
    // 세로 gradient (reaviz `Bubble` `gradient` — 5단계 D5d, 기본 꺼짐) — 흐리기는 stop 에 곱한다.
    const fillGradient = props.shapeGradient
      ? shapeFillGradient(bbox, dim)
      : undefined;
    marks.push({
      kind: "path",
      brighten: [id],
      d,
      bbox,
      fillSeries: color,
      ...(fillGradient ? { fillGradient } : { fillOpacity: dim }),
      ...effects,
    });
    const share = pct(total > 0 ? (item.value / total) * 100 : 0);
    if (labels) {
      // 원 안 글자 — 칠 위 대비 글자색. 빗금 칠은 칠이 대부분 비어 바탕 글자색이다 (흐린 원도 바탕에 가깝다).
      const ink = dim < 1 || pattern ? {} : { inkOn: color };
      const lineH = fontSize * 1.25;
      // 글자 칸 = 가운데 가로줄의 80 %, 쌓을 수 있는 줄 = 지름의 70 % 높이 (원 둘레에 닿지 않게).
      const room = r * 1.6;
      const fits = Math.floor((r * 1.4) / lineH);
      const valueText = fitText(input.formatValue(item.value), room, fontSize);
      // 이름은 단어 사이에서 줄을 바꾼다 (reaviz `BubbleLabel` `wrap` 기본 true) — 값 한 줄 자리를 남긴다.
      const nameLines = wrapWords(
        item.label,
        room,
        fontSize,
        Math.max(1, fits - 1),
      );
      const withValue = valueText !== "" && nameLines.length + 1 <= fits;
      const rows =
        fits >= 1 && nameLines.length > 0
          ? [...nameLines, ...(withValue ? [valueText] : [])]
          : [];
      rows.forEach((text, j) =>
        texts.push({
          kind: "text",
          x: r2(cx),
          y: r2(cy + (j - (rows.length - 1) / 2) * lineH),
          text,
          anchor: "middle",
          baseline: "middle",
          role: "value",
          ...ink,
          // gradient 칠 위 글자 — 그 자리의 칠 불투명도로 대비를 고른다.
          ...("inkOn" in ink && fillGradient
            ? {
                inkAlpha: r2(
                  gradientAlphaAt(
                    fillGradient,
                    cx,
                    cy + (j - (rows.length - 1) / 2) * lineH,
                  ),
                ),
              }
            : {}),
        }),
      );
    }
    targets.push({
      id,
      x: r2(cx),
      y: r2(cy - r),
      // 히트 = 그린 원 (원끼리 틈 3px — 겹치지 않는다).
      path: d,
      rows: [item.row],
      title: item.label,
      entries: [
        { label: "Value", text: input.formatValue(item.value), series: color },
        { label: "Share", text: share },
      ],
    });
  });
  if (hidden > 0)
    input.warning(
      "budget.rowsTruncated",
      `${hidden} items are too small to draw`,
      String(hidden),
    );
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}
