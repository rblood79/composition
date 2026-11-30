/**
 * Meter — 칸으로 나눈 진행 막대 (reaviz `Meter` · `MeterColumn` — 사용자 「새 종류 추가」 2026-12-01). kpi family.
 *
 * reaviz 그대로 옮긴 것:
 * - 칸 = `scaleLinear().domain([min, max]).ticks(columns)` 의 눈금마다 하나 (기본 columns 10 → 0, 10, …, 100 의 11 칸),
 *   칸이 켜지는 조건 = 눈금 ≤ 값 (`scale(index) <= scale(value)`).
 * - 칸 사이 15px (`gap`), 칸 높이 32 (`height` — 상자가 낮으면 상자 높이), 칸 폭 = 남는 폭을 같게 (`flex: 1`), 세로
 *   가운데 (`align-items: center`).
 * - 켜진 칸 = 첫 팔레트 색 (`activeFill` = `schemes.cybertron[0]`), 꺼진 칸 = 트랙 색 (`inActiveFill #414242` → gauge
 *   트랙과 같은 격자 칠 — 테마 색 두 축 결정).
 *
 * 값 = 첫 행의 `metric` (gauge 와 같은 모델 — `valueMin` · `valueMax`). 칸 수 = `columns` (waffle 과 나눠 쓰는 키 — 기본
 * 10 같음), 칸 사이 = `barGap` (막대와 나눠 쓰는 키 — binding 기본값 없음, 코드 기본 15).
 */
import { barRectPath } from "../marks/bar";
import { r2 } from "../scales";
import {
  CHART_INVALID_SETTINGS_TEXT,
  CHART_NO_DATA_TEXT,
  chartEmptyScene,
} from "../sceneStates";
import { chartFrame } from "../frame";
import type {
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
  Mark,
} from "../types";
import { familyInput, numberOption } from "./fields";
import { gaugeModel } from "./kpi";
import { ticksFor } from "./niceScale";

/** 칸 높이 · 칸 사이 기본 (reaviz `MeterColumn` `height` · `Meter` `gap`). */
export const METER_HEIGHT = 32;
export const METER_GAP = 15;

/** 칸의 눈금 값 (d3 `ticks(columns)`) — 칸 하나 = 눈금 하나. */
export function meterTicks(
  min: number,
  max: number,
  columns: number,
): number[] {
  return ticksFor(min, max, Math.max(1, Math.round(columns)));
}

export function meterScene(
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
): ChartScene {
  const frame = chartFrame(size, metrics);
  const { outer } = frame;
  const input = familyInput(props);
  const model = gaugeModel(props, rows, input);
  if (model === null)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_INVALID_SETTINGS_TEXT,
      input.diagnostics,
    );
  if (model === "empty" || outer.w <= 0 || outer.h <= 0)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_NO_DATA_TEXT,
      input.diagnostics,
    );
  const ticks = meterTicks(
    model.min,
    model.max,
    numberOption(props.columns, 10, 1, 40),
  );
  const n = ticks.length;
  const gap = numberOption(props.barGap, METER_GAP, 0, 40);
  // 칸이 1px 보다 좁아지면 틈을 줄인다 (칸이 사라지지 않게).
  const fitGap = Math.min(gap, Math.max(0, (outer.w - n) / Math.max(1, n - 1)));
  const w = (outer.w - fitGap * (n - 1)) / n;
  const h = Math.min(METER_HEIGHT, outer.h);
  const y = outer.y + (outer.h - h) / 2;
  const marks: Mark[] = [];
  let lit = 0;
  ticks.forEach((t, i) => {
    const x = outer.x + i * (w + fitGap);
    const on = t <= model.value;
    if (on) lit++;
    const box = { x: r2(x), y: r2(y), w: r2(w), h: r2(h) };
    marks.push({
      kind: "path",
      d: barRectPath(box.x, box.y, box.w, box.h),
      bbox: box,
      ...(on
        ? { fillSeries: 0, brighten: ["value"] }
        : { fillRole: "grid" as const }),
    });
  });
  const litW =
    lit > 0 ? lit * w + (lit - 1) * fitGap : n * w + (n - 1) * fitGap;
  return {
    size: frame.size,
    plot: outer,
    marks,
    axes: [],
    legend: null,
    tooltip: null,
    empty: false,
    targets: props.showTooltip
      ? [
          {
            id: "value",
            x: r2(outer.x + litW / 2),
            y: r2(y),
            // 히트 = 켜진 칸 띠 (없으면 전체 — 값이 범위 아래).
            rect: { x: r2(outer.x), y: r2(y), w: r2(litW), h: r2(h) },
            rows: [model.row],
            title: props.centerLabel || props.metric || "",
            entries: [
              {
                label: "Value",
                text: input.formatValue(model.value),
                series: 0,
              },
              {
                label: "Range",
                text: `${input.formatValue(model.min)} – ${input.formatValue(model.max)}`,
              },
            ],
          },
        ]
      : [],
    ...(input.diagnostics.length > 0 ? { diagnostics: input.diagnostics } : {}),
  };
}
