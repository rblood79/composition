// kpi.ts 와 meter.ts 가 같이 쓰는 gauge 모델 — kpi.ts 에 두면 두 파일이 서로를 import 한다.
import { toFiniteNumber } from "../scales";
import type { ChartProps, ChartRow, ChartShape } from "../types";
import {
  fieldKey,
  familyInput,
  readLabel,
  readNumber,
  requireField,
  type FamilyInput,
} from "./fields";

// ── gauge ──────────────────────────────────────────────────────────────────

export const GAUGE_SHAPES: readonly ChartShape[] = [
  "arc",
  "semi",
  "ring",
  "ticks",
  "custom",
  "none",
];

/** gauge 의 호 기하 — 12시 = 0°, 시계 방향 (pie 규약). */
export interface GaugeGeometry {
  cx: number;
  cy: number;
  radius: number;
  thickness: number;
  /** 시작 각도 (도) */
  start: number;
  /** 호가 도는 각도 (도) */
  sweep: number;
}

/** 눈금으로 그리는 모양 — semi 는 위쪽 반원 눈금 (참조 gauge-semicircle). */
export function isTickShape(shape: ChartShape): boolean {
  return shape === "ticks" || shape === "semi";
}

/** 단위 반지름 호 (중심 포함 — 가운데 숫자 자리) 의 상자 — 12 시 = 0°, 시계 방향. */
export function unitArcBox(start: number, sweep: number) {
  const pts: [number, number][] = [[0, 0]];
  const at = (deg: number) => {
    const r = (deg * Math.PI) / 180;
    pts.push([Math.sin(r), -Math.cos(r)]);
  };
  at(start);
  at(start + sweep);
  for (let k = Math.ceil(start / 90); k * 90 <= start + sweep; k++) at(k * 90);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
}

export interface GaugeModel {
  /** 값을 읽은 원본 행 */
  row: number;
  /** 범주 이름 (Category 역할 — 없으면 빈 글자) */
  label: string;
  value: number;
  /** NaN = 목표 없음 */
  target: number;
  min: number;
  max: number;
  /** 값의 비율 `[0, 1]` (범위 밖은 끝에 붙는다) */
  frac: number;
  /** 목표의 비율 (NaN = 없음) */
  targetFrac: number;
  /** `(min, max)` 안의 구간 경계 */
  bands: number[];
  shape: ChartShape;
}

/** `colorRamp` 의 색 — 막대와 같은 팔레트 앞쪽 세 자리. */
export const rampColors = (seriesCount: number): number[] =>
  [0, 1, 2].map((i) => i % Math.max(1, seriesCount));

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** 검증 + 모델. 설정 오류면 null (진단은 `input` 에). 행이 없으면 `"empty"`. */
export function gaugeModel(
  props: ChartProps,
  rows: readonly ChartRow[],
  input: FamilyInput = familyInput(props),
  /** 읽을 행 (게이지 여럿 — 범주마다 한 행, 4단계 D4d) */
  index = 0,
): GaugeModel | "empty" | null {
  const metric = requireField(input, "Value", props.metric);
  const goal = fieldKey(props.goalField);
  const min = props.valueMin ?? 0;
  const max = props.valueMax ?? 100;
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min)
    input.error(
      "valueRange.invalid",
      "valueMax must be greater than valueMin",
      `${min}..${max}`,
    );
  // 모양 기본 = ring (한 바퀴 — reaviz `RadialGauge` `startAngle 0` · `endAngle 2π`, 2026-12-01 기본값 맞추기 —
  //   그전 240° arc).
  const shape: ChartShape = GAUGE_SHAPES.includes(props.shape as ChartShape)
    ? (props.shape as ChartShape)
    : "ring";
  // 패널의 목록 칸은 글자로 쓴다 (`string-array`) — 숫자 글자는 숫자로 읽고, 아닌 값은 진단.
  const rawBands: readonly unknown[] = Array.isArray(props.bands)
    ? props.bands
    : props.bands === undefined
      ? []
      : [props.bands];
  const parsedBands = rawBands.map((b) => toFiniteNumber(b));
  if (parsedBands.some((b) => b === null))
    input.error("bands.invalid", "bands must be numbers");
  if (!input.ok || metric === null) return null;
  if (rows.length <= index) return "empty";
  const value = readNumber(rows[index], metric);
  if (!Number.isFinite(value)) return "empty";
  const target = goal === null ? NaN : readNumber(rows[index], goal);
  const dimension = fieldKey(props.dimension);
  const span = max - min;
  return {
    row: index,
    label: dimension === null ? "" : readLabel(rows[index], dimension),
    value,
    target,
    min,
    max,
    frac: clamp01((value - min) / span),
    targetFrac: Number.isFinite(target) ? clamp01((target - min) / span) : NaN,
    bands: parsedBands
      .filter((b): b is number => b !== null && b > min && b < max)
      .sort((a, b) => a - b),
    shape,
  };
}
