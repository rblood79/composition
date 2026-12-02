/**
 * ADR-194 — 범례. swatch(색 띠) + 레이블 텍스트 쌍의 배치.
 *
 * top/bottom 은 가로로 흘리고 left/right 는 세로로 쌓는다. 가로 배치에서 폭을
 * 넘으면 줄바꿈한다 — 넘친 항목을 잘라내면 사용자가 정의한 시리즈가 화면에서
 * 사라지는데, 그게 색만 보이고 이름이 없는 상태보다 나쁘다.
 */
import { approxTextWidth, r2 } from "./scales";
import type {
  ChartLegendPosition,
  ChartPaintRole,
  LegendItem,
  LegendScene,
  Rect,
} from "./types";

/**
 * 범례 한 줄. **grid.series 가 아니라 이 목록**을 받는다 — 색을 가르는 축이
 * 차트마다 다르기 때문이다 (pie 와 bar mixed 는 범주가, 나머지는 시리즈가
 * 색을 가른다). grid 를 직접 읽던 때는 pie 범례가 조각과 무관한 시리즈 이름을
 * 나열했다 (2026-09-08 shadcn 대조에서 발견).
 */
export interface LegendEntry {
  label: string;
  /** 팔레트 인덱스 (이미 modulo 됨) */
  colorIndex: number;
  /** 팔레트 대신 역할 색 (dumbbell 의 이전 · 이후 = neutral · accent). */
  fillPaint?: ChartPaintRole;
  /**
   * ADR-327 Phase 2-d — 숨긴 항목 (`hiddenSeries`). 항목은 자리를 지키고 흐리게 그린다 — 띠는 neutral 칠, 글자는
   * 축 보조색 (Recharts 범례의 `inactiveColor` 와 같은 뜻 — 두 consumer 가 같은 mark 를 읽는다).
   */
  hidden?: boolean;
  /**
   * ADR-327 Phase 4 — 항목 identity (숨김 값 `hiddenSeries` 의 모양): 시리즈 범례 = `seriesIdentity()`, 범주 범례 =
   * `chartCategoryIdentity(범주 값)`. 없으면 토글 대상이 아니다 (「기타」 묶음 · 집계 bucket · 값 필드 범례).
   */
  id?: string;
}

export interface LegendInput {
  entries: readonly LegendEntry[];
  /** 범례가 차지하도록 배정된 영역 */
  box: Rect;
  position: ChartLegendPosition;
  /** 차트 기본 글자 크기 (축 글자 — `metrics.fontSize`). 글자 mark 의 배율 기준이다. */
  fontSize: number;
  /** 범례 글자 크기 (`metrics.legendFontSize`) — 항목 폭 · 줄 높이 · 글자 배율. */
  legendFontSize: number;
}

/**
 * 색 표시 = 15×3 가로 띠 · 띠 ↔ 글자 8 · 가로 항목 사이 16 (reaviz `DiscreteLegendSymbol` · `DiscreteLegendEntry`
 * — 사용자 결정 2026-11-30, 그전 10×10 사각 · 6 · 14). 줄 사이 16 (reaviz `.entry { padding: 8px }` 위아래 합 —
 * 2026-12-01 기본값 맞추기, 그전 6).
 */
export const LEGEND_SWATCH_W = 15;
export const LEGEND_SWATCH_H = 3;
export const LEGEND_LABEL_GAP = 8;
export const LEGEND_ROW_GAP = 16;
export const LEGEND_ITEM_GAP = 16;
/**
 * 범례와 차트 사이 (범례 내용 ↔ 차트 내용) — 사용자 결정 2026-11-16 「차트 기준 범례와 간격 위 · 아래 8px」 → 같은 날
 * 16px · 좌우도 16px. 줄 사이 (`LEGEND_ROW_GAP`) · 가로 항목 사이 (`LEGEND_ITEM_GAP`) 와 별개다.
 */
export const LEGEND_CHART_GAP = 16;

/** 항목 하나의 폭 — `fontSize` 는 범례 글자 크기. */
export function legendItemWidth(label: string, fontSize: number): number {
  return LEGEND_SWATCH_W + LEGEND_LABEL_GAP + approxTextWidth(label, fontSize);
}

/** 범례가 필요로 하는 높이 (top/bottom) 또는 폭 (left/right) — `fontSize` 는 범례 글자 크기. */
export function legendExtent(
  entries: readonly LegendEntry[],
  position: ChartLegendPosition,
  available: number,
  fontSize: number,
): number {
  const labels = entries.map((e) => e.label);
  if (labels.length === 0) return 0;
  const rowHeight = Math.max(LEGEND_SWATCH_H, fontSize) + LEGEND_ROW_GAP;

  if (position === "left" || position === "right") {
    let widest = 0;
    for (const label of labels) {
      const w = legendItemWidth(label, fontSize);
      if (w > widest) widest = w;
    }
    return r2(widest + LEGEND_CHART_GAP);
  }

  let rows = 1;
  let x = 0;
  for (const label of labels) {
    const w = legendItemWidth(label, fontSize);
    if (x > 0 && x + w > available) {
      rows++;
      x = 0;
    }
    x += w + LEGEND_ITEM_GAP;
  }
  // 줄 내용 높이 (마지막 줄 뒤 줄 간격 없음) + 차트 쪽 간격.
  return r2(rows * rowHeight - LEGEND_ROW_GAP + LEGEND_CHART_GAP);
}

/**
 * 범례 자리 떼기 — `position` 쪽 가장자리에서 `extent` (가로면 폭 · 세로면 높이) 만큼 범례 상자를 떼고
 * 남은 그림 영역을 돌려준다. 시리즈 경로 (`layout.ts`) 와 family (`placeLegend`) 가 같은 배치를 쓴다.
 */
export function carveLegend(
  outer: Rect,
  extent: number,
  position: ChartLegendPosition,
): { box: Rect; plot: Rect } {
  const e = r2(extent);
  if (position === "top")
    return {
      box: { x: outer.x, y: outer.y, w: outer.w, h: e },
      plot: { ...outer, y: r2(outer.y + e), h: r2(outer.h - e) },
    };
  if (position === "left")
    return {
      box: { x: outer.x, y: outer.y, w: e, h: outer.h },
      plot: { ...outer, x: r2(outer.x + e), w: r2(outer.w - e) },
    };
  if (position === "right")
    return {
      box: { x: r2(outer.x + outer.w - e), y: outer.y, w: e, h: outer.h },
      plot: { ...outer, w: r2(outer.w - e) },
    };
  return {
    box: { x: outer.x, y: r2(outer.y + outer.h - e), w: outer.w, h: e },
    plot: { ...outer, h: r2(outer.h - e) },
  };
}

/** 범례 자리 이름 — 모르는 값은 기본 (bottom). */
export function legendPositionOf(value: unknown): ChartLegendPosition {
  return value === "top" || value === "left" || value === "right"
    ? value
    : "bottom";
}

/**
 * family 범례 — 자리 (`legendPosition`) 에 범례를 놓고 남은 그림 영역을 돌려준다 (2026-11-16 /fix — 전에는
 * family 마다 위에 고정해 그렸다). 범례가 그 방향 길이의 1/3 을 넘으면 내지 않는다 — 작은 상자 (Library
 * 표본 칸 · 좁은 카드) 에서 범례가 그림을 밀어내 아무것도 읽히지 않는다 (색 이름은 툴팁에 남는다).
 */
export function placeLegend(input: {
  entries: readonly LegendEntry[];
  outer: Rect;
  position: unknown;
  fontSize: number;
  legendFontSize: number;
}): { legend: LegendScene | null; plot: Rect } {
  const { entries, outer, fontSize, legendFontSize } = input;
  const position = legendPositionOf(input.position);
  const vertical = position === "left" || position === "right";
  const extent = legendExtent(entries, position, outer.w, legendFontSize);
  if (extent <= 0 || extent > (vertical ? outer.w : outer.h) / 3)
    return { legend: null, plot: outer };
  const { box, plot } = carveLegend(outer, extent, position);
  return {
    legend: buildLegend({ entries, box, position, fontSize, legendFontSize }),
    plot,
  };
}

export function buildLegend(input: LegendInput): LegendScene | null {
  const { entries, box, position, fontSize, legendFontSize } = input;
  if (entries.length === 0) return null;

  const items: LegendItem[] = [];
  const rowHeight = Math.max(LEGEND_SWATCH_H, legendFontSize) + LEGEND_ROW_GAP;
  // 글자 mark 는 차트 기본 글자 기준 배율로 크기를 싣는다 (DOM `em` · Skia `metrics.fontSize` 곱).
  const fontScale =
    fontSize > 0 && legendFontSize !== fontSize
      ? legendFontSize / fontSize
      : undefined;
  const vertical = position === "left" || position === "right";

  // 상자의 여백 (`legendExtent` 의 LEGEND_CHART_GAP) 은 그림 쪽에 둔다 — top · left 는 상자 끝,
  //   bottom · right 는 상자 시작. 늘 시작점부터 놓으면 bottom · right 범례가 그림 (축 글자 · 막대) 에 붙는다
  //   (2026-11-16 /fix — 사용자 보고 「legend bottom 일 때 chart 와 여백이 없다」).
  const startX = box.x + (position === "right" ? LEGEND_CHART_GAP : 0);
  let x = startX;
  let y = box.y + (position === "bottom" ? LEGEND_CHART_GAP : 0);

  for (const entry of entries) {
    const label = entry.label;
    const width = legendItemWidth(label, legendFontSize);
    if (!vertical && x > startX && x + width > box.x + box.w) {
      x = startX;
      y += rowHeight;
    }

    // 줄 가운데 — 띠와 글자가 같은 세로 가운데를 쓴다.
    const middle = y + (rowHeight - LEGEND_ROW_GAP) / 2;
    items.push({
      label,
      seriesIndex: entry.colorIndex,
      hit: {
        x: r2(x),
        y: r2(y),
        w: r2(width),
        h: r2(rowHeight - LEGEND_ROW_GAP),
      },
      swatch: {
        kind: "rect",
        x: r2(x),
        y: r2(middle - LEGEND_SWATCH_H / 2),
        w: LEGEND_SWATCH_W,
        h: LEGEND_SWATCH_H,
        seriesIndex: entry.colorIndex,
        // 숨긴 항목 (ADR-327 Phase 2-d) 은 neutral 띠 — 글자와 같은 역할 색.
        ...(entry.hidden
          ? { fillPaint: "neutral" as const }
          : entry.fillPaint
            ? { fillPaint: entry.fillPaint }
            : {}),
      },
      text: {
        kind: "text",
        x: r2(x + LEGEND_SWATCH_W + LEGEND_LABEL_GAP),
        y: r2(middle),
        text: label,
        anchor: "start",
        baseline: "middle",
        role: "legend",
        ...(entry.hidden ? { paint: "neutral" as const } : {}),
        ...(fontScale !== undefined ? { fontScale } : {}),
      },
      ...(entry.hidden ? { hidden: true } : {}),
      ...(entry.id !== undefined ? { id: entry.id } : {}),
    });

    if (vertical) y += rowHeight;
    else x += width + LEGEND_ITEM_GAP;
  }

  return { position, items };
}
