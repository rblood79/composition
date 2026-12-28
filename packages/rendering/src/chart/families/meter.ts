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
import { fitText, roomScale } from "./shapes";
import { chartPropsWantTargets } from "../brushKinds";
import { barRectPath } from "../marks/bar";
import { rampGradient } from "../marks/itemLook";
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
import { familyInput, fieldKey, numberOption, readLabel } from "./fields";
import { gaugeModel, rampColors } from "./gaugeModel";
import { ticksFor } from "./niceScale";

/** 칸 높이 · 칸 사이 기본 (reaviz `MeterColumn` `height` · `Meter` `gap`). */
export const METER_HEIGHT = 32;
export const METER_GAP = 15;
/** 큰 값의 글자 배율 · 두 줄과 칸 사이 · 두 줄을 그리려면 남아야 하는 칸 높이. */
const METER_VALUE_SCALE = 1.5;
const METER_HEAD_GAP = 8;
const METER_MIN_CELL = 12;

/** 칸의 눈금 값 (d3 `ticks(columns)`) — 칸 하나 = 눈금 하나. */
export function meterTicks(
  min: number,
  max: number,
  columns: number,
): number[] {
  const count = Math.max(1, Math.round(columns));
  const ticks = ticksFor(min, max, count);
  if (ticks.length > 0) return ticks;
  // d3-array `ticks` 의 재시도 — 눈금이 없고 count < 2 면 count × 2 로 한 번 더 (`[11, 19]` · 1 → `[15]`). 그래도 없으면
  //   범위 시작 하나 (칸 0 개 · 툴팁 NaN 이 되지 않게 — Codex 판독 2026-12-01).
  const retry = count < 2 ? ticksFor(min, max, count * 2) : [];
  return retry.length > 0 ? retry : [min];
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
  // ADR-352 Phase 7 — 큰 값과 그 아래 이름 (`showValueLabels`). 칸과 두 줄이 한 묶음으로 가운데 선다.
  const scale = roomScale(outer);
  const line = frame.fontSize * scale;
  const name =
    readLabel(rows[model.row], fieldKey(props.labelField)) ||
    (fieldKey(props.metric) ?? "");
  const head =
    props.showValueLabels === true &&
    outer.h >= line * (METER_VALUE_SCALE + 2) + METER_HEAD_GAP + METER_MIN_CELL
      ? line * (METER_VALUE_SCALE + 1.5) + METER_HEAD_GAP
      : 0;
  const gap = numberOption(props.barGap, METER_GAP, 0, 40);
  // 칸이 1px 보다 좁아지면 틈을 줄인다 (칸이 사라지지 않게).
  const fitGap = Math.min(gap, Math.max(0, (outer.w - n) / Math.max(1, n - 1)));
  const w = (outer.w - fitGap * (n - 1)) / n;
  const h = Math.min(METER_HEIGHT * scale, outer.h - head);
  const y = outer.y + (outer.h - h - head) / 2 + head;
  const marks: Mark[] = [];
  if (head > 0) {
    const text = (
      said: string,
      at: number,
      role: "value" | "tick",
      size: number,
    ): Mark => ({
      kind: "text",
      x: r2(outer.x),
      y: r2(y - head + line * at),
      text: fitText(said, outer.w, line * size),
      anchor: "start",
      baseline: "middle",
      role,
      fontScale: r2(scale * size),
    });
    marks.push(
      text(
        input.formatValue(model.value),
        METER_VALUE_SCALE / 2,
        "value",
        METER_VALUE_SCALE,
      ),
      text(name, METER_VALUE_SCALE + 0.75, "tick", 1),
    );
  }
  // ADR-352 Phase 7-B — 켜진 칸마다 앞 색에서 뒤 색으로 이어진다 (막대의 `colorRamp` 와 같은 세 색).
  const ramp =
    props.colorRamp === true ? rampColors(metrics.seriesCount) : null;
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
        ? {
            fillSeries: 0,
            ...(ramp
              ? {
                  fillGradient: rampGradient(
                    ramp,
                    [box.x, box.y],
                    [r2(box.x + box.w), box.y],
                  ),
                }
              : {}),
            brighten: ["value"],
          }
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
    targets: chartPropsWantTargets(props)
      ? [
          {
            id: "value",
            x: r2(outer.x + litW / 2),
            y: r2(y),
            // 히트 = 켜진 칸 띠 (없으면 전체 — 값이 범위 아래).
            rect: { x: r2(outer.x), y: r2(y), w: r2(litW), h: r2(h) },
            rows: [model.row],
            // 제목 = 연결한 값 필드 이름. meter 는 `centerLabel` 을 읽지 않고 (편집 칸이 없어, 표본 문구가 저장되면 다른
            //   지표를 연결해도 「Storage used」 로 남았다 — Codex 판독 2026-12-01) 이름 칸 역할도 없다 (종류를 바꾸면
            //   남는 `dimension` 을 읽지 않는다).
            title:
              props.showValueLabels === true
                ? name
                : (fieldKey(props.metric) ?? ""),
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
