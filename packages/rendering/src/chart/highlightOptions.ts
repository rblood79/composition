/**
 * 강조 (`highlight`) 패널 선택지 — 사용자 결정 2026-12-03 「모드 선택과 항목 고르기」. 글자 칸 (쉼표 목록) 은 모드
 * 이름 (`max` …) 을 알아야 쓸 수 있었다.
 *
 * 항목 이름은 종류마다 맞춰 보는 대상이 다르다 (범주 · 시리즈 · 단계 · 잎 · 날짜 …) — 손으로 쓴 종류별 표는 그림과
 * 갈린다. 그래서 scene 을 한 번 계산하며 그리는 경로가 이름을 맞춰 본 항목을 그대로 받는다
 * (`captureHighlightCandidates`). 저장 값은 그대로 문자열 목록이다 (문서 변경 없음).
 */
import { chartTypesReading } from "./chartKinds";
import { computeChartScene, CHART_DEFAULT_PROPS } from "./computeChartScene";
import { captureHighlightCandidates } from "./highlight";
import type { HighlightCandidates } from "./highlight";
import type { ChartProps, ChartRow, ChartType } from "./types";

export type { HighlightCandidates } from "./highlight";

/** 강조 모드 — 항목 이름이 아닌 값 (`highlight.ts` `resolveHighlight`). */
export const CHART_HIGHLIGHT_MODES = [
  "none",
  "max",
  "min",
  "first",
  "last",
] as const;

let reading: ReadonlySet<string> | null = null;

/** 이 종류가 `highlight` 를 읽는가 (패널 칸의 표시 조건과 같은 목록). */
export function chartReadsHighlight(type: unknown): boolean {
  reading ??= new Set<string>(chartTypesReading("highlight"));
  return typeof type === "string" && reading.has(type);
}

/** 후보를 재는 상자 — 크기는 이름 목록에 영향이 없다 (표시 예산은 행 수로 정해진다). */
const PROBE_SIZE = { width: 640, height: 360 } as const;

/**
 * 이 Chart 가 강조 이름을 맞춰 보는 항목. 강조를 읽지 않는 종류 · 맞춰 볼 항목이 없는 경우 (행 0 · family 로드 전)
 * 는 null — 호출부는 family 로드 (`subscribeChartFamilies`) 뒤 다시 부른다.
 */
export function chartHighlightCandidates(
  props: Partial<ChartProps> & { chartType?: ChartType | string },
  rows: readonly ChartRow[],
): HighlightCandidates | null {
  if (!chartReadsHighlight(props.chartType)) return null;
  // 지정한 강조가 있어야 모든 경로가 이름을 맞춰 본다 (지정이 없으면 종류의 기본 강조만 쓰는 곳이 있다) — `none` 은
  //   이름과 겹치지 않는 모드다. 선택 기본값은 강조를 끄므로 (ADR-327 규칙 3) 뺀다.
  const probe = {
    ...CHART_DEFAULT_PROPS,
    ...props,
    highlight: ["none"],
    defaultSelectedKeys: undefined,
  } as ChartProps;
  return captureHighlightCandidates(() => {
    computeChartScene(probe, rows, PROBE_SIZE);
  });
}
