import type { ChartMarkPattern } from "./types";

/** 무늬 이름 (`solid` 밖) — 저장값의 판정과 패널의 목록이 같이 읽는다. 기하는 `marks/pattern.ts`. */
export const CHART_MARK_PATTERNS = [
  "stripes",
  "lines",
  "dots",
  "grid",
  "checks",
  "crosses",
  "waves",
  "dashes",
] as const satisfies readonly ChartMarkPattern[];

export const isChartMarkPattern = (value: unknown): value is ChartMarkPattern =>
  (CHART_MARK_PATTERNS as readonly unknown[]).includes(value);
