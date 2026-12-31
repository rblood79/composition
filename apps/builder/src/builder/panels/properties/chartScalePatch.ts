import {
  CHART_DEFAULT_PROPS,
  CHART_DEFAULT_SERIES_COUNT,
  buildSeriesGrid,
  chartColumnAvoided,
  chartColumnsOfRows,
  resolveChartPresentation,
} from "@composition/rendering";
import type {
  ChartDimensionScale,
  ChartProps,
  ChartRow,
  ChartSourceColumn,
} from "@composition/rendering";

/**
 * ADR-352 — 「범주 간격」 을 바꿀 때의 patch. `undefined` = 그 값으로는 그릴 것이 없어 고를 수 없다.
 *
 * 산점도의 X 는 스케일이 읽을 수 있는 열이어야 한다 (새 산점도는 날짜가 X 다). 지금 X 를 못 읽으면 같은 편집에서
 * 읽는 열로 X 를 옮긴다 — 숫자는 Y · 크기 · 계열이 쓰지 않는 숫자 열, 시간은 날짜 열. 자동으로 고르지 않는 열
 * (key · 식별자 · 감사 · 숨김) 로는 옮기지 않는다. 숫자로 갈 열이 없으면 고를 수
 * 없고, 시간은 입력 형식 칸으로 읽게 할 수 있어 그대로 고른다.
 *
 * 값은 지우지 않고 적는다 — 컴포넌트의 instance 는 지우면 원본의 값을 다시 물려받는다.
 */
export function chartScalePatch(
  props: Readonly<Record<string, unknown>>,
  scale: ChartDimensionScale,
  rows: readonly ChartRow[],
  /** 연결의 원천 열 (`chartPanelSourceColumns`) — 없으면 예시 행의 열 */
  sourceColumns?: readonly ChartSourceColumn[],
): { dimensionScale: ChartDimensionScale; dimension?: string } | undefined {
  const plain = { dimensionScale: scale };
  if (props.chartType !== "scatter" || rows.length === 0) return plain;
  const effective = {
    ...CHART_DEFAULT_PROPS,
    ...Object.fromEntries(
      Object.entries(props).filter(([, value]) => value !== undefined),
    ),
    dimensionScale: scale === "time" ? "time" : undefined,
  } as ChartProps;
  const presentation = resolveChartPresentation(
    effective,
    CHART_DEFAULT_SERIES_COUNT,
  );
  if (!presentation.ok) return plain;
  const reads = (dimension: string) =>
    buildSeriesGrid(
      rows,
      { ...effective, dimension },
      CHART_DEFAULT_SERIES_COUNT,
      presentation,
    ).categories.length > 0;
  if (reads(effective.dimension ?? "category")) return plain;
  const record = effective as unknown as Record<string, unknown>;
  const taken = new Set(
    [
      record.metric,
      record.color,
      record.sizeField ?? "size",
      ...(Array.isArray(record.valueFields) ? record.valueFields : []),
    ].filter((ref): ref is string => typeof ref === "string"),
  );
  const stored = (column: ChartSourceColumn) =>
    column.id ? `#${column.id}` : column.key;
  const next = (sourceColumns ?? chartColumnsOfRows(rows)).find(
    (column) =>
      // (ADR-338 — 참조를 따라 읽는 열은 작성자가 고른다.)
      !(column as { label?: string }).label &&
      column.type === (scale === "time" ? "date" : "number") &&
      !chartColumnAvoided(column) &&
      !taken.has(column.key) &&
      !taken.has(stored(column)) &&
      reads(stored(column)),
  );
  if (next) return { ...plain, dimension: stored(next) };
  return scale === "time" ? plain : undefined;
}
