import type { ChartRow } from "@composition/rendering";

export const EMPTY_CHART_ROWS: readonly ChartRow[] = [];

/**
 * Canvas 가 그리는 입력 — record 의 props · 행 (`data` — 연결된 Chart 는 보기의 조건 · 정렬 · 묶기를 지난
 * 행, resolver `rowing.records`). 패널의 계약 값은 그와 다를 수 있다: 원본 collection 행 (보기 전), 컴포넌트
 * instance 안 Chart 의 template 값 (Codex 판독 2026-12-03 두 건). record 가 없을 때만 계약 값.
 */
export function chartHighlightInput(
  workspace:
    | {
        root: {
          domInputs: {
            get(id: string): { props?: Record<string, unknown> } | undefined;
          };
        };
      }
    | null
    | undefined,
  elementId: string,
  fallbackProps: Record<string, unknown>,
  fallbackRows: readonly ChartRow[],
): { props: Record<string, unknown>; rows: readonly ChartRow[] } {
  const props = workspace?.root.domInputs.get(elementId)?.props;
  if (!props) return { props: fallbackProps, rows: fallbackRows };
  return {
    props,
    rows: Array.isArray(props.data)
      ? (props.data as ChartRow[])
      : EMPTY_CHART_ROWS,
  };
}
