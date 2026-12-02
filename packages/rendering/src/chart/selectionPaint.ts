/**
 * ADR-327 Phase 2 — 선택 밖 neutral 칠 (breakdown §5 칠 규칙, 사용자 결정 3 = neutral).
 *
 * 칠은 표식이 아니라 격자 변환이다 — 모델 (layout · 예산) 뒤 격자에 「선택 밖 칸」 을 얹고 색 자리
 * (`markColorIndex` 의 시리즈 자리 인자) 가 읽는다. 기존 7 종류의 Recharts host 는 scene 표식을 그리지 않아, 두
 * consumer 가 이 한 함수를 부른다 (HC2). 축 · 눈금 · 표식 자리는 다시 풀지 않는다 (HC3).
 *
 * - 칸의 key 는 부분 key 와 같은 함수 · 같은 행 (`chartCellKeys` · `seriesCellRows`) — 고른 부분이 곧 칠한 칸이다.
 * - 고른 칸이 하나도 없는 시리즈는 `seriesIndex` 를 neutral 로 (선 · 면 · radar 의 선 · 채우기 — 규칙 1).
 * - key 가 없는 칸 (집계 bucket · 기타 · 표기가 섞인 시간 범주) 은 선택 밖이다 (규칙 2).
 * - 선택이 비어 있지 않으면 작성한 `highlight` 는 꺼진다 (규칙 3 — `withoutGridHighlight`).
 * - 선택이 비었거나 선택을 켜지 않았으면 같은 격자 객체 (HC1).
 */
import { CHART_OTHERS_COLOR_INDEX } from "./budget";
import { withoutGridHighlight } from "./highlightGrid";
import { chartCellKeys, chartSelecting } from "./selection";
import { seriesCellRows } from "./series";
import type { SeriesGrid } from "./series";
import type { ChartProps, ChartRow } from "./types";

/** 칠에 쓸 선택 — 선택을 켠 Chart 의 비어 있지 않은 key 집합만 (아니면 null — 칠하지 않는다). */
export function chartPaintSelection(
  props: Pick<ChartProps, "selectionMode" | "defaultSelectedKeys">,
  /** 실행 값 (DOM host). 없으면 기본값 (`defaultSelectedKeys` — Canvas). */
  selectedKeys?: readonly string[],
): ReadonlySet<string> | null {
  if (!chartSelecting(props)) return null;
  const keys = selectedKeys ?? props.defaultSelectedKeys;
  return keys && keys.length > 0 ? new Set(keys) : null;
}

export function applyChartSelection(
  grid: SeriesGrid,
  props: ChartProps,
  rows: readonly ChartRow[],
  selected: ReadonlySet<string> | null,
): SeriesGrid {
  if (!selected) return grid;
  const keyOf = chartCellKeys(props, rows);
  if (!keyOf) return grid;
  const base = withoutGridHighlight(grid);
  const unselected = base.series.map((series, si) => {
    const out = new Set<number>();
    for (const ci of series.values.keys()) {
      const key = keyOf(seriesCellRows(base, rows, props, ci, si), series.key);
      if (key === undefined || !selected.has(key)) out.add(ci);
    }
    return out;
  });
  return {
    ...base,
    unselected,
    series: base.series.map((series, si) =>
      unselected[si]!.size === series.values.size
        ? { ...series, seriesIndex: CHART_OTHERS_COLOR_INDEX }
        : series,
    ),
  };
}
