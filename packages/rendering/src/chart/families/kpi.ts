/**
 * ADR-306 — kpi family (gauge · bullet · dumbbell). 통계 없음 · 격자 없음 (breakdown §2.2 · §8 Phase 2).
 *
 * 종류의 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/charts/radial.tsx` `GaugeChart` ·
 * `bullet.tsx` · `dumbbell.tsx`) 을 따른다: gauge 는 첫 행의 값을 `[valueMin, valueMax]` 위 비율로
 * (자동 domain 이 아니다), bullet 은 행마다 `niceDomain(0, max(값 · 목표 · 구간), 4)`, dumbbell 은
 * `fitDomain(min, max, 4, { zero, pad: 0.08 })` 과 이후 값 정렬. 배치 수치 (반지름 · 두께 · 줄 높이) 는
 * ztd 의 비율을 그대로 쓰고 글자 크기만 rule metric (`fontSize`) 에 맞춘다.
 *
 * 단계는 검증 → 모델 (`gaugeModel` · `bulletModel` · `dumbbellModel` — 크기 독립, 테스트가 직접 잰다)
 * → 예산 (줄 수) → 기하 (크기 의존) 순서다.
 */
import { areaFillGradient } from "../marks/area";
import { chartPropsWantTargets } from "../brushKinds";
import { highlightSet } from "../highlight";
import { placeLegend } from "../legend";
import { chartFrame } from "../frame";
import { circlePath } from "../marks/dots";
import { roundedSlicePath } from "../marks/pie";
import { polarPoint } from "../polar";
import { approxTextWidth, linearScale, r2, toFiniteNumber } from "../scales";
import {
  CHART_INVALID_SETTINGS_TEXT,
  CHART_NO_DATA_TEXT,
  chartEmptyScene,
} from "../sceneStates";
import { CHART_ARC_ROOM, resolveChartArcWidth } from "../arcWidth";
import type {
  ChartMetrics,
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartArcWidth,
  ChartShape,
  ChartSize,
  ChartSort,
  ChartTarget,
  FamilyChartType,
  LineMark,
  Mark,
  Rect,
  TextMark,
} from "../types";
import type { ChartFamily } from "./types";
import {
  fieldKey,
  familyInput,
  numberOption,
  readLabel,
  readNumber,
  requireField,
  type FamilyInput,
} from "./fields";
import { fitDomain, niceDomain, ticksFor } from "./niceScale";
import { fitText } from "./shapes";
import { withRowPolicy } from "./rowPolicy";
import { meterScene } from "./meter";
import {
  chartSeriesFill,
  chartSeriesItems,
  chartSeriesName,
  chartSeriesSwatch,
  type ChartSeriesItem,
} from "../seriesItems";
import { markSelectTargets } from "../selectionPaint";

// ── gauge ──────────────────────────────────────────────────────────────────

export const GAUGE_SHAPES: readonly ChartShape[] = [
  "arc",
  "semi",
  "ring",
  "ticks",
  "custom",
];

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

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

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

/**
 * `arcWidth` 프리셋의 고정 두께 (px) — thin 5 = reaviz `RadialGaugeSeries` `arcWidth` 기본값. thick 은
 * 반지름에서 정한다 (`gaugeGeometry`).
 */
const GAUGE_ARC_WIDTH = { thin: 5, medium: 10 } as const;

/**
 * 자유 각도 (shape `custom` — reaviz `RadialGauge` `startAngle` · `endAngle`, 4단계 D4d). 칸 값은 도 (0 ~ 360) — 끝이 시작보다
 * 작거나 같으면 한 바퀴를 더한다 (240 → 120 = 아래가 열린 240° 호). 같으면 한 바퀴.
 */
export function gaugeAngles(props: {
  startAngle?: unknown;
  endAngle?: unknown;
}): { start: number; sweep: number } {
  const num = (v: unknown, d: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : d;
  const start = num(props.startAngle, 0);
  const end = num(props.endAngle, 360);
  const raw = end - start;
  const sweep = raw > 0 ? Math.min(360, raw) : ((raw % 360) + 360) % 360 || 360;
  return { start, sweep };
}

/** 단위 반지름 호 (중심 포함 — 가운데 숫자 자리) 의 상자 — 12 시 = 0°, 시계 방향. */
function unitArcBox(start: number, sweep: number) {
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

export function gaugeGeometry(
  shape: ChartShape,
  outer: Rect,
  fontSize: number,
  arcWidth?: ChartArcWidth,
  arcWidthValue?: number,
  /** shape `custom` 의 각도 (`gaugeAngles`) */
  angles?: { start: number; sweep: number },
): GaugeGeometry {
  if (shape === "custom")
    return gaugeCustomGeometry(
      outer,
      fontSize,
      angles ?? { start: 0, sweep: 360 },
      arcWidth,
      arcWidthValue,
    );
  const sweep = shape === "ring" ? 360 : shape === "semi" ? 180 : 240;
  const start = shape === "ring" ? 0 : -sweep / 2;
  // min · max 글자 자리 (ring 은 없다).
  const labelRoom = shape === "ring" ? 0 : fontSize * 2;
  const room = Math.max(0, outer.h - labelRoom);
  // 호의 세로 길이 = 반지름 × (위 1 + 아래 −cos(sweep/2)) — semi 1 · arc 1.5 · ring 2.
  const down =
    shape === "ring"
      ? 1
      : Math.max(0, -Math.cos(((sweep / 2) * Math.PI) / 180));
  const radius = Math.max(0, Math.min(room / (1 + down), outer.w / 2));
  const cx = outer.x + outer.w / 2;
  const cy =
    shape === "ring"
      ? outer.y + outer.h / 2
      : outer.y + (room - radius * (1 + down)) / 2 + radius;
  // thick = 차트 크기를 따르는 두께 (≤ 반지름의 절반). thin · medium 은 고정 값이되 thick 을 넘지
  //   않는다 — 작은 게이지 (반지름 < 59) 에서 Medium 10 이 Thick 8 보다 두꺼워지지 않게.
  //   눈금 모양은 눈금 길이가 이 값에서 나온다 — 얇은 호 값으로 줄이지 않는다.
  const thick = Math.max(
    Math.min(radius / 2, 8),
    Math.min(shape === "ring" ? 16 : 20, radius * 0.17),
  );
  //   custom · full 은 바깥 절반 (`CHART_ARC_ROOM`) 의 % 그대로 — 가운데 숫자 자리는 남는다.
  const arc = resolveChartArcWidth("gauge", { arcWidth, arcWidthValue });
  const thickness =
    shape === "ticks"
      ? thick
      : arc.kind === "percent"
        ? (radius * CHART_ARC_ROOM.gauge * arc.percent) / 100
        : arc.preset === "thick"
          ? thick
          : Math.min(thick, GAUGE_ARC_WIDTH[arc.preset]);
  return {
    cx: r2(cx),
    cy: r2(cy),
    radius: r2(radius),
    thickness: r2(thickness),
    start,
    sweep,
  };
}

/** 호 두께 (`gaugeGeometry` 와 같은 식 — 모양이 아닌 반지름과 두께 칸에서). */
function gaugeThickness(
  shape: ChartShape,
  radius: number,
  full: boolean,
  arcWidth?: ChartArcWidth,
  arcWidthValue?: number,
): number {
  const thick = Math.max(
    Math.min(radius / 2, 8),
    Math.min(full ? 16 : 20, radius * 0.17),
  );
  const arc = resolveChartArcWidth("gauge", { arcWidth, arcWidthValue });
  return shape === "ticks"
    ? thick
    : arc.kind === "percent"
      ? (radius * CHART_ARC_ROOM.gauge * arc.percent) / 100
      : arc.preset === "thick"
        ? thick
        : Math.min(thick, GAUGE_ARC_WIDTH[arc.preset]);
}

/**
 * 자유 각도 기하 — 호 (와 가운데 숫자 자리) 가 상자에 가장 크게 들어가는 반지름 · 중심. 한 바퀴가 아니면 아래에 끝 글자 두
 * 줄 자리 (arc 와 같다).
 */
function gaugeCustomGeometry(
  outer: Rect,
  fontSize: number,
  angles: { start: number; sweep: number },
  arcWidth?: ChartArcWidth,
  arcWidthValue?: number,
): GaugeGeometry {
  const { start, sweep } = angles;
  const full = sweep >= 360;
  const box = full
    ? { x0: -1, x1: 1, y0: -1, y1: 1 }
    : unitArcBox(start, sweep);
  const labelRoom = full ? 0 : fontSize * 2;
  const room = Math.max(0, outer.h - labelRoom);
  const bw = Math.max(1e-9, box.x1 - box.x0);
  const bh = Math.max(1e-9, box.y1 - box.y0);
  const radius = Math.max(0, Math.min(outer.w / bw, room / bh));
  const cx = outer.x + outer.w / 2 - ((box.x0 + box.x1) / 2) * radius;
  const cy = outer.y + (room - bh * radius) / 2 - box.y0 * radius;
  return {
    cx: r2(cx),
    cy: r2(cy),
    radius: r2(radius),
    thickness: r2(
      gaugeThickness("custom", radius, full, arcWidth, arcWidthValue),
    ),
    start,
    sweep,
  };
}

/**
 * 게이지 하나 — 상자 `outer` 안의 호 · 눈금 · 목표 · 가운데 숫자 · 끝 글자와 툴팁 대상 (`id`). 반지름이 0 이면 null.
 */
function drawGauge(
  props: ChartProps,
  model: GaugeModel,
  outer: Rect,
  fontSize: number,
  input: FamilyInput,
  id: string,
  /** 툴팁 제목 (여럿이면 범주 이름 — 없으면 가운데 설명 · 값 필드) */
  title?: string,
): { marks: Mark[]; target: ChartTarget } | null {
  const g = gaugeGeometry(
    model.shape,
    outer,
    fontSize,
    props.arcWidth,
    props.arcWidthValue,
    gaugeAngles(props),
  );
  if (g.radius <= 0) return null;
  const { cx, cy, radius, thickness, start, sweep } = g;
  // 한 바퀴 (ring · 한 바퀴 custom) — 끝 글자 · 목표 글자 없음, 가운데 숫자는 원 가운데.
  const full = sweep >= 360;
  const inner = Math.max(0, radius - thickness);
  const at = (frac: number) => start + sweep * frac;
  const marks: Mark[] = [];
  // 값 툴팁의 히트 고리 (도 · 반지름) — 그린 모양과 같게: 호 모양은 값 호 (값이 없으면 트랙), 눈금 모양은 첫 눈금 ~
  //   마지막 켜진 눈금 (둥근 끝 · 굵기 포함 — 눈금 사이 틈은 막대의 범주 띠처럼 한 띠로 잡는다). Codex 판독 둘.
  let hit = {
    r0: Math.max(0, radius - thickness),
    r1: radius,
    a0: start,
    a1: start + sweep * (model.frac > 0.002 ? model.frac : 1),
  };
  const box: Rect = {
    x: r2(cx - radius),
    y: r2(cy - radius),
    w: r2(radius * 2),
    h: r2(radius * 2),
  };

  if (model.shape === "ticks") {
    // 눈금 호 — 값까지 켜진다 (ztd `TickArc`). 개수는 호 길이 / 8px 를 24 ~ 64 로.
    const length = thickness * 1.3;
    const arcLength = ((radius - length / 2) * sweep * Math.PI) / 180;
    const count = Math.max(
      2,
      Math.round(Math.max(24, Math.min(64, arcLength / 8))),
    );
    const gap = arcLength / (count - 1);
    const width = r2(Math.max(1.6, Math.min(3.4, gap * 0.42)));
    const litAt = (t: number) => model.frac > 0.002 && t <= model.frac + 1e-6;
    let lastLit = -1;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const a = polarPoint(cx, cy, radius - length, at(t));
      const b = polarPoint(cx, cy, radius - 1, at(t));
      const lit = litAt(t);
      if (lit) lastLit = t;
      marks.push({
        kind: "line",
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        role: "grid",
        width,
        // 켜진 눈금 = 값 — 가리키면 값 호처럼 밝아진다 (사용자 2026-12-01).
        ...(lit ? { paint: "accent" as const, brighten: [id] } : {}),
      });
    }
    // 반 굵기 = 둥근 끝 (DOM `strokeLinecap: round`) — 반지름 · 각도 양쪽으로.
    const half = width / 2;
    const halfDeg = (half / Math.max(1, radius - length / 2)) * (180 / Math.PI);
    hit = {
      r0: Math.max(0, radius - length - half),
      r1: radius - 1 + half,
      a0: at(0) - halfDeg,
      a1: at(lastLit >= 0 ? lastLit : 1) + halfDeg,
    };
  } else {
    // 트랙 = 전체 범위 (radial 트랙과 같은 `fillRole: grid`), 값 = accent 호. 모서리 둥글기 = reaviz
    //   `RadialGaugeArc` 의 `cornerRadius` (기본 0 — 2026-12-01).
    const corner = numberOption(props.cornerRadius, 0, 0, 100);
    marks.push({
      kind: "path",
      d: roundedSlicePath(cx, cy, radius, inner, start, sweep, corner),
      bbox: box,
      fillRole: "grid",
      fillRule: "evenodd",
    });
    for (const band of model.bands) {
      const f = (band - model.min) / (model.max - model.min);
      const a = polarPoint(cx, cy, inner - 3, at(f));
      const b = polarPoint(cx, cy, radius + 2, at(f));
      marks.push({
        kind: "line",
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        role: "axis",
        width: 2,
      });
    }
    if (model.frac > 0.002)
      marks.push({
        kind: "path",
        // 값 호 — 차트 전체가 대상 하나 (`value`) 라 가리키면 값 호가 밝아진다 (hover 강조, 2026-11-30).
        brighten: [id],
        d: roundedSlicePath(
          cx,
          cy,
          radius,
          inner,
          start,
          sweep * model.frac,
          corner,
        ),
        bbox: box,
        fillPaint: "accent",
        fillRule: "evenodd",
      });
  }
  if (Number.isFinite(model.targetFrac)) {
    const a = polarPoint(cx, cy, inner - 4, at(model.targetFrac));
    const b = polarPoint(cx, cy, radius + 4, at(model.targetFrac));
    marks.push({
      kind: "line",
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      role: "reference",
      width: 2.5,
    });
    if (props.showValueLabels && !full) {
      const p = polarPoint(
        cx,
        cy,
        radius + fontSize * 1.3,
        at(model.targetFrac),
      );
      const s = Math.sin((at(model.targetFrac) * Math.PI) / 180);
      marks.push({
        kind: "text",
        x: p.x,
        y: p.y,
        text: input.formatValue(model.target),
        anchor: s > 0.2 ? "start" : s < -0.2 ? "end" : "middle",
        baseline: "middle",
        role: "reference",
      });
    }
  }

  // 가운데 숫자 (+ 설명), 끝 글자 min · max.
  const big = Math.max(18, Math.min(42, radius * 0.42));
  const scale = r2(big / fontSize);
  // 가운데 설명 — 게이지가 여럿이면 범주 이름이 아래에 붙어 (reaviz `RadialGaugeLabel`) 같은 설명을 게이지마다 겹쳐
  //   싣지 않는다 (4단계 D4d — `title` 이 있으면 여럿).
  const label = title ? "" : (props.centerLabel ?? "");
  const valueY =
    model.shape === "semi"
      ? cy - big * 0.55
      : full
        ? cy - (label ? big * 0.18 : 0)
        : cy - (label ? big * 0.18 : 0);
  marks.push({
    kind: "text",
    x: cx,
    y: r2(valueY),
    text: input.formatValue(model.value),
    anchor: "middle",
    baseline: "middle",
    role: "value",
    fontScale: scale,
    // 진입 때 최솟값에서 값까지 세어 올린다 (DOM 만 — reaviz `Count`, 7차 3번). 호가 최솟값에서 차므로 같은 시작점.
    count: { from: model.min, to: model.value },
  });
  if (label)
    marks.push({
      kind: "text",
      x: cx,
      y: r2(model.shape === "semi" ? cy - fontSize * 0.6 : cy + big * 0.5),
      text: label,
      anchor: "middle",
      baseline: "middle",
      role: "tick",
    });
  if (!full) {
    const a = polarPoint(cx, cy, radius - thickness / 2, start);
    const b = polarPoint(cx, cy, radius - thickness / 2, start + sweep);
    const off = model.shape === "semi" ? fontSize : thickness / 2 + fontSize;
    // 끝 글자는 아래 남긴 자리 (`labelRoom` — 글자 2 줄) 안에 — 두꺼운 호에서 상자 밖으로 밀리지 않게.
    const labelY = (y: number) =>
      r2(Math.min(y + off, outer.y + outer.h - fontSize * 0.6));
    marks.push(
      {
        kind: "text",
        x: a.x,
        y: labelY(a.y),
        text: input.formatValue(model.min),
        anchor: "middle",
        baseline: "middle",
        role: "tick",
      },
      {
        kind: "text",
        x: b.x,
        y: labelY(b.y),
        text: input.formatValue(model.max),
        anchor: "middle",
        baseline: "middle",
        role: "tick",
      },
    );
  }

  const name = title || label || (fieldKey(props.metric) ?? "Value");
  const entries: ChartTarget["entries"][number][] = [
    { label: "Current", text: input.formatValue(model.value), paint: "accent" },
  ];
  if (Number.isFinite(model.target)) {
    entries.push({ label: "Target", text: input.formatValue(model.target) });
    if (model.target)
      entries.push({
        label: "Achieved",
        text: `${r2((model.value / model.target) * 100)}%`,
      });
  }
  entries.push({
    label: "Range",
    text: `${input.formatValue(model.min)} – ${input.formatValue(model.max)}`,
  });
  return {
    marks,
    target: {
      id,
      x: cx,
      y: r2(cy - radius),
      r: radius,
      // 히트 = 그린 모양 (`hit` — Codex 판독: 위 점 둘레 원이라 값 호 시작 쪽은 잡히지 않고 트랙 · 가운데가 값
      //   호를 밝혔다).
      arc: {
        cx,
        cy,
        r0: r2(hit.r0),
        r1: r2(hit.r1),
        a0: (hit.a0 * Math.PI) / 180,
        a1: (hit.a1 * Math.PI) / 180,
      },
      rows: [model.row],
      title: name,
      entries,
    },
  };
}

/** 게이지 칸 최소 폭 · 칸 여백 (reaviz `RadialGaugeSeries` `minGaugeWidth` 50 · `padding` 20, 4단계 D4d). */
export const GAUGE_MIN_WIDTH = 50;
export const GAUGE_PADDING = 20;
/** 그리는 게이지 수 상한 (넘으면 앞 범주만 + `budget.rowsTruncated`). */
export const GAUGE_MAX_COUNT = 24;

/**
 * 게이지 칸 — 한 줄에 모두, 칸 폭이 `GAUGE_MIN_WIDTH` 보다 좁으면 줄을 늘린다 (reaviz `RadialGaugeSeries` — `scaleBand`
 * `rangeRound`: 칸 폭 = 내림, 남는 폭은 양쪽에 반씩).
 */
export function gaugeCells(n: number, outer: Rect): Rect[] {
  let rows = 1;
  let columns = n;
  while (rows < n && outer.w / columns < GAUGE_MIN_WIDTH) {
    rows += 1;
    columns = Math.ceil(n / rows);
  }
  const w = Math.floor(outer.w / columns);
  const h = Math.floor(outer.h / rows);
  const x0 = outer.x + Math.round((outer.w - w * columns) / 2);
  const y0 = outer.y + Math.round((outer.h - h * rows) / 2);
  return Array.from({ length: n }, (_, i) => ({
    x: x0 + (i % columns) * w,
    y: y0 + Math.floor(i / columns) * h,
    w,
    h,
  }));
}

function gaugeScene(
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
): ChartScene {
  const frame = chartFrame(size, metrics);
  const { outer, fontSize } = frame;
  const input = familyInput(props);
  const model = gaugeModel(props, rows, input);
  if (model === null)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_INVALID_SETTINGS_TEXT,
      input.diagnostics,
    );
  // 범주 (Category 역할) 가 있으면 범주마다 게이지 하나 (reaviz `RadialGauge` 의 data 배열 — 4단계 D4d). 행 정책이
  //   범주마다 한 행으로 합쳐 둔다 (`roles.ts` — 범주가 없으면 모든 행이 한 항목). 값이 빈 범주만 빼고 나머지는 그린다 —
  //   첫 범주가 비어도 뒤 범주를 버리지 않는다 (Codex 종료 판독 2026-12-01).
  const models: GaugeModel[] = model === "empty" ? [] : [model];
  if (fieldKey(props.dimension) !== null) {
    // 한도는 그리는 게이지 수 — 빈 범주는 세지 않는다 (Codex 종료 판독 2026-12-01: 행 번호로 세면 빈 범주 24 개 뒤의
    //   값이 「No data」 였다).
    let drawable = models.length;
    for (let i = 1; i < rows.length; i++) {
      const next = gaugeModel(props, rows, familyInput(props), i);
      if (next === null || next === "empty") continue;
      drawable++;
      if (models.length < GAUGE_MAX_COUNT) models.push(next);
    }
    if (drawable > GAUGE_MAX_COUNT)
      input.warning(
        "budget.rowsTruncated",
        `only the first ${GAUGE_MAX_COUNT} gauges are drawn (${drawable})`,
        String(drawable),
      );
  }
  if (models.length === 0 || outer.w <= 0 || outer.h <= 0)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_NO_DATA_TEXT,
      input.diagnostics,
    );
  const multi = models.length > 1;
  const cells = multi ? gaugeCells(models.length, outer) : [outer];
  const marks: Mark[] = [];
  const names: Mark[] = [];
  const targets: ChartTarget[] = [];
  models.forEach((m, i) => {
    const cell = cells[i];
    // 여럿이면 칸 여백 (reaviz `padding` 20 — 칸의 ¼ 을 넘으면 ¼) · 아래 이름 한 줄 (`RadialGaugeLabel` — 칸 아래 끝).
    const pad = multi ? Math.min(GAUGE_PADDING, cell.w / 4, cell.h / 4) : 0;
    const nameH = multi && m.label ? fontSize * 1.4 : 0;
    const rect: Rect = {
      x: cell.x + pad,
      y: cell.y + pad,
      w: Math.max(0, cell.w - pad * 2),
      h: Math.max(0, cell.h - pad * 2 - nameH),
    };
    const drawn = drawGauge(
      props,
      m,
      rect,
      fontSize,
      input,
      multi ? `value-${i}` : "value",
      multi ? m.label : undefined,
    );
    if (drawn === null) return;
    marks.push(...drawn.marks);
    targets.push(drawn.target);
    if (nameH > 0) {
      const text = fitText(m.label, cell.w, fontSize);
      if (text)
        names.push({
          kind: "text",
          x: r2(cell.x + cell.w / 2),
          y: r2(cell.y + cell.h - pad),
          text,
          anchor: "middle",
          baseline: "bottom",
          role: "tick",
        });
    }
  });
  if (marks.length === 0)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_NO_DATA_TEXT,
      input.diagnostics,
    );
  return {
    size: frame.size,
    plot: outer,
    marks: [...marks, ...names],
    axes: [],
    legend: null,
    tooltip: null,
    empty: false,
    targets: chartPropsWantTargets(props) ? targets : [],
    ...(input.diagnostics.length > 0 ? { diagnostics: input.diagnostics } : {}),
  };
}

// ── bullet ─────────────────────────────────────────────────────────────────

export interface BulletRowModel {
  row: number;
  label: string;
  /** NaN = 값 없음 (0 으로 읽히지 않게 길이 0 · 글자 「-」) */
  value: number;
  target: number;
  ranges: number[];
  /** 행의 축 상한 — `niceDomain(0, max(값 · 목표 · 구간), 4)[1]` */
  max: number;
}

export interface BulletModel {
  rows: BulletRowModel[];
  /** 모든 행 (잘리기 전) 의 상한 최댓값 — `independent: false` 의 공용 축 */
  globalMax: number;
  independent: boolean;
}

export function bulletModel(
  props: ChartProps,
  rows: readonly ChartRow[],
  input: FamilyInput = familyInput(props),
): BulletModel | null {
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  const goal = fieldKey(props.goalField);
  const rangeRefs = props.rangeFields ?? [];
  if (
    !Array.isArray(rangeRefs) ||
    rangeRefs.some((ref) => typeof ref !== "string")
  )
    input.error("rangeFields.invalid", "rangeFields must be field names");
  if (!input.ok || dimension === null || metric === null) return null;
  const rangeKeys = rangeRefs
    .map((ref) => fieldKey(ref))
    .filter((k): k is string => k !== null);
  const out: BulletRowModel[] = rows.map((row, i) => {
    const value = readNumber(row, metric);
    const target = goal === null ? NaN : readNumber(row, goal);
    const ranges = rangeKeys
      .map((key) => readNumber(row, key))
      .filter(Number.isFinite);
    const top = Math.max(
      Number.isFinite(value) ? value : 0,
      Number.isFinite(target) ? target : 0,
      ...ranges,
    );
    return {
      row: i,
      label: readLabel(row, dimension),
      value,
      target,
      ranges,
      max: niceDomain(0, top, 4)[1],
    };
  });
  return {
    rows: out,
    globalMax: Math.max(1, ...out.map((r) => r.max)),
    independent: props.independent !== false,
  };
}

/** 구간 띠의 불투명도 단계 — 구간이 많을수록 진하게 (ztd 의 중립 3 단). */
const RANGE_OPACITY = [0.18, 0.32, 0.5];

function bulletScene(
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
): ChartScene {
  const frame = chartFrame(size, metrics);
  const { outer, fontSize } = frame;
  const input = familyInput(props);
  const capped =
    rows.length > metrics.rowCap ? rows.slice(0, metrics.rowCap) : rows;
  const model = bulletModel(props, capped, input);
  if (model === null)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_INVALID_SETTINGS_TEXT,
      input.diagnostics,
    );
  if (rows.length > metrics.rowCap)
    input.warning(
      "budget.rowsTruncated",
      `showing the first ${metrics.rowCap} rows`,
      String(rows.length),
    );
  if (model.rows.length === 0 || outer.w <= 0 || outer.h <= 0)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_NO_DATA_TEXT,
      input.diagnostics,
    );

  const axisH = model.independent ? 0 : fontSize + 6;
  // 예산 — 줄 하나가 글자 1.6 줄보다 낮아지면 앞 줄만 (공용 축은 잘리기 전 전체의 최댓값).
  const minRow = Math.max(16, fontSize * 1.6);
  const fit = Math.max(0, Math.floor((outer.h - axisH) / minRow));
  const shown = model.rows.slice(0, fit);
  if (shown.length < model.rows.length)
    input.warning(
      "budget.rowsTruncated",
      `showing ${shown.length} of ${model.rows.length} rows`,
      String(model.rows.length),
    );
  if (shown.length === 0)
    return {
      size: frame.size,
      plot: outer,
      marks: [],
      axes: [],
      legend: null,
      tooltip: null,
      empty: false,
      diagnostics: input.diagnostics,
    };

  const labelW = Math.min(
    outer.w * 0.34,
    Math.max(...shown.map((r) => approxTextWidth(r.label, fontSize)), 30) + 10,
  );
  const valW =
    Math.max(
      ...shown.map((r) =>
        approxTextWidth(input.formatValue(r.value), fontSize),
      ),
      20,
    ) + 12;
  const x0 = r2(outer.x + labelW + 6);
  const x1 = r2(Math.max(x0, outer.x + outer.w - valW));
  const band = (outer.h - axisH) / shown.length;
  const barH = Math.max(6, Math.min(12, band * 0.26));
  const rangeH = Math.max(12, Math.min(26, band * 0.58));
  const marks: Mark[] = [];
  const labels: TextMark[] = [];
  const targets: ChartTarget[] = [];
  // ADR-306 Phase 6 — `highlight` 를 주면 그 행만 accent, 나머지 neutral (ztd bullet — 값 / 목표, 기본 min).
  const picked = highlightSet(
    props.highlight,
    shown.map((r) => r.label),
    shown.map((r) => (r.target ? r.value / r.target : NaN)),
  );
  shown.forEach((r, k) => {
    const sx = linearScale(
      [0, model.independent ? r.max : model.globalMax],
      [x0, x1],
    );
    const cy = outer.y + band * k + band / 2;
    const edges = [0, ...r.ranges, r.max].filter(
      (v, j, a) => j === 0 || v > a[j - 1],
    );
    for (let j = 0; j < edges.length - 1; j++) {
      const shade = Math.min(
        RANGE_OPACITY.length - 1,
        Math.round(
          (j / Math.max(1, edges.length - 2)) * (RANGE_OPACITY.length - 1),
        ),
      );
      const left = sx(edges[j]);
      marks.push({
        kind: "rect",
        x: r2(left),
        y: r2(cy - rangeH / 2),
        w: r2(sx(edges[j + 1]) - left),
        h: r2(rangeH),
        seriesIndex: 0,
        fillPaint: "neutral",
        fillOpacity: RANGE_OPACITY[shade],
      });
    }
    const end = Number.isFinite(r.value) ? Math.max(x0, sx(r.value)) : x0;
    const bar = {
      x: x0,
      y: r2(cy - barH / 2),
      w: r2(end - x0),
      h: r2(barH),
    };
    marks.push({
      kind: "rect",
      brighten: [`row-${r.row}`],
      ...bar,
      seriesIndex: 0,
      fillPaint: picked && !picked.has(k) ? "neutral" : "accent",
      // 기본 막대와 같은 gradient (시작 쪽 0.3 → 80 % 지점 1 — 사용자 결정 2026-11-30 family gradient).
      fillGradient: areaFillGradient(bar, "horizontal", x0),
      grow: "x",
    });
    if (Number.isFinite(r.target)) {
      // 목표 자리 — 값 막대 끝처럼 0 자리 (`x0`) 아래로 내려가지 않는다 (축은 0 부터). 목표선과 차이 띠가 같은
      //   자리를 쓴다 — 음수 목표의 선이 차트 밖 (이름 칸) 에 남아 0 에서 멈춘 띠와 떨어졌고, 음수 값 · 목표가 같은데
      //   띠가 0 왼쪽 멀리까지 그려졌다 (Codex 판독 둘).
      const tx = r2(Math.max(x0, sx(r.target)));
      // 값 ↔ 목표 차이 띠 (reaviz `BarTargetMarker` 의 delta — 1 px, 막대 가운데). 막대 위에 그려 넘은 몫도
      //   보인다. 색은 못 미치면 negative · 넘거나 같으면 positive (reaviz 는 목표가 오른쪽이면 초록 — 반대로 읽힌다).
      //   값 = 목표이거나 두 자리가 같으면 띠가 없다.
      if (
        Number.isFinite(r.value) &&
        r.value !== r.target &&
        Math.abs(tx - end) >= 0.01
      )
        marks.push({
          kind: "rect",
          x: r2(Math.min(end, tx)),
          y: r2(cy - 0.5),
          w: r2(Math.abs(tx - end)),
          h: 1,
          // (ADR-327 Phase 2-e — 차이 띠는 그 항목의 것.)
          ...markSelectTargets(props, [`row-${r.row}`]),
          seriesIndex: 0,
          fillPaint: r.value < r.target ? "negative" : "positive",
        });
      // 목표선 — reaviz 와 같은 2 px, 트랙 (구간 띠) 높이만큼.
      marks.push({
        kind: "line",
        x1: tx,
        y1: r2(cy - rangeH / 2),
        x2: tx,
        y2: r2(cy + rangeH / 2),
        role: "reference",
        width: 2,
      });
    }
    labels.push(
      {
        kind: "text",
        x: r2(outer.x + labelW),
        y: r2(cy),
        text: r.label,
        anchor: "end",
        baseline: "middle",
        role: "legend",
      },
      {
        kind: "text",
        x: r2(outer.x + outer.w),
        y: r2(cy),
        text: input.formatValue(r.value),
        anchor: "end",
        baseline: "middle",
        role: "value",
      },
    );
    const entries: ChartTarget["entries"][number][] = [
      { label: "Actual", text: input.formatValue(r.value), paint: "accent" },
    ];
    if (Number.isFinite(r.target)) {
      entries.push({ label: "Target", text: input.formatValue(r.target) });
      if (r.target && Number.isFinite(r.value))
        entries.push({
          label: "Achieved",
          text: `${r2((r.value / r.target) * 100)}%`,
        });
    }
    targets.push({
      id: `row-${r.row}`,
      x: r2(end),
      y: r2(cy - rangeH / 2),
      rect: { x: outer.x, y: r2(cy - band / 2), w: outer.w, h: r2(band) },
      rows: [r.row],
      title: r.label,
      entries,
    });
  });
  const axisTicks: TextMark[] = [];
  if (!model.independent) {
    const sx = linearScale([0, model.globalMax], [x0, x1]);
    for (const t of ticksFor(0, model.globalMax, 4))
      axisTicks.push({
        kind: "text",
        x: r2(sx(t)),
        y: r2(outer.y + outer.h - axisH / 2),
        text: input.formatValue(t),
        anchor: "middle",
        baseline: "middle",
        role: "tick",
      });
  }
  return {
    size: frame.size,
    plot: outer,
    marks: [...marks, ...labels],
    axes: axisTicks.length
      ? [{ axis: "x", line: null, grid: [], ticks: axisTicks }]
      : [],
    legend: null,
    tooltip: null,
    empty: false,
    targets: chartPropsWantTargets(props) ? targets : [],
    ...(input.diagnostics.length > 0 ? { diagnostics: input.diagnostics } : {}),
  };
}

// ── dumbbell ───────────────────────────────────────────────────────────────

export interface DumbbellRowModel {
  row: number;
  label: string;
  start: number;
  end: number;
}

export interface DumbbellModel {
  rows: DumbbellRowModel[];
  domain: [number, number];
  startName: string;
  endName: string;
}

const SORTS: readonly ChartSort[] = ["none", "ascending", "descending"];

export function dumbbellModel(
  props: ChartProps,
  rows: readonly ChartRow[],
  input: FamilyInput = familyInput(props),
): DumbbellModel | null {
  const dimension = requireField(input, "Category", props.dimension);
  const start = requireField(input, "Start", props.startField);
  const end = requireField(input, "End", props.endField);
  if (!input.ok || dimension === null || start === null || end === null)
    return null;
  const sort: ChartSort = SORTS.includes(props.sort as ChartSort)
    ? (props.sort as ChartSort)
    : "descending";
  let out = rows
    .map((row, i) => ({
      row: i,
      label: readLabel(row, dimension),
      start: readNumber(row, start),
      end: readNumber(row, end),
    }))
    .filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end));
  if (sort !== "none")
    out = [...out].sort((a, b) =>
      sort === "descending" ? b.end - a.end : a.end - b.end,
    );
  let lo = Infinity;
  let hi = -Infinity;
  for (const r of out) {
    lo = Math.min(lo, r.start, r.end);
    hi = Math.max(hi, r.start, r.end);
  }
  const domain = out.length
    ? fitDomain(lo, hi, 4, { zero: props.includeZero === true, pad: 0.08 })
    : ([0, 1] as [number, number]);
  return { rows: out, domain, startName: start, endName: end };
}

/** 범례 견본 — 시리즈 표의 견본 규칙 (`chartSeriesSwatch`) 을 범례 항목 모양으로. */
const legendSwatch = (
  item: ChartSeriesItem | undefined,
  paint: ChartPaintRole,
): { colorIndex: number; fillPaint?: ChartPaintRole } => {
  const swatch = chartSeriesSwatch(item, paint);
  return "series" in swatch
    ? { colorIndex: swatch.series }
    : { colorIndex: 0, fillPaint: swatch.paint };
};

function dumbbellScene(
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
): ChartScene {
  const frame = chartFrame(size, metrics);
  const { fontSize } = frame;
  let { outer } = frame;
  const input = familyInput(props);
  const capped =
    rows.length > metrics.rowCap ? rows.slice(0, metrics.rowCap) : rows;
  const model = dumbbellModel(props, capped, input);
  // ADR-312 Phase 4 — 앞 · 뒤 값의 표시 이름 · 색 (시리즈 표시 표 — `["field", key]`). 색을 정하지 않은 쪽은
  //   역할 칠 (앞 neutral · 뒤 accent) 그대로.
  const series = chartSeriesItems(props, capped, metrics.seriesCount, {
    diagnostics: input.diagnostics,
  });
  const startItem = series.find((item) => item.key === model?.startName);
  const endItem = series.find((item) => item.key === model?.endName);
  const startName = startItem ? chartSeriesName(startItem) : model?.startName;
  const endName = endItem ? chartSeriesName(endItem) : model?.endName;
  if (model === null)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_INVALID_SETTINGS_TEXT,
      input.diagnostics,
    );
  if (rows.length > metrics.rowCap)
    input.warning(
      "budget.rowsTruncated",
      `showing the first ${metrics.rowCap} rows`,
      String(rows.length),
    );
  if (model.rows.length === 0 || outer.w <= 0 || outer.h <= 0)
    return chartEmptyScene(
      frame.size,
      outer,
      CHART_NO_DATA_TEXT,
      input.diagnostics,
    );

  // 범례 — 이전 (neutral) · 이후 (accent) 견본을 범례 자리 (`legendPosition`) 에 놓고 남은 영역에 그린다.
  //   위 여백은 눈금선 끝 몫만.
  const placed = props.showLegend
    ? placeLegend({
        entries: [
          {
            item: startItem,
            entry: {
              label: startName!,
              ...legendSwatch(startItem, "neutral"),
            },
          },
          {
            item: endItem,
            entry: { label: endName!, ...legendSwatch(endItem, "accent") },
          },
        ]
          .sort((a, b) => series.indexOf(a.item!) - series.indexOf(b.item!))
          .map(({ entry }) => entry),
        outer,
        position: props.legendPosition,
        fontSize,
        legendFontSize: frame.legendFontSize,
      })
    : { legend: null, plot: outer };
  outer = placed.plot;
  // 범례 쪽 가장자리는 자기 여백 없이 — 범례 ↔ 그림 간격은 `LEGEND_CHART_GAP` (16) 하나 (사용자 결정 2026-11-16).
  //   위: 눈금선 위끝 (top − 4) 이 영역 경계, 아래: 눈금 글자 아래끝이 영역 경계.
  const legendSide = placed.legend?.position;
  const top = legendSide === "top" ? 4 : fontSize * 0.5;
  const bottom = fontSize + (legendSide === "bottom" ? 3.5 : 7);
  const minRow = Math.max(14, fontSize * 1.4);
  const fit = Math.max(0, Math.floor((outer.h - top - bottom) / minRow));
  const shown = model.rows.slice(0, fit);
  if (shown.length < model.rows.length)
    input.warning(
      "budget.rowsTruncated",
      `showing ${shown.length} of ${model.rows.length} rows`,
      String(model.rows.length),
    );
  if (shown.length === 0)
    return {
      size: frame.size,
      plot: outer,
      marks: [],
      axes: [],
      legend: null,
      tooltip: null,
      empty: false,
      diagnostics: input.diagnostics,
    };

  // 왼쪽 범례면 행 이름 왼끝이 영역 경계 (앞 여백 10 없음 — 범례 ↔ 그림 = `LEGEND_CHART_GAP`).
  const labelW = Math.min(
    outer.w * 0.3,
    Math.max(...shown.map((r) => approxTextWidth(r.label, fontSize)), 24) +
      (legendSide === "left" ? 0 : 10),
  );
  const valPad = props.showValueLabels
    ? Math.max(
        ...shown.map((r) =>
          approxTextWidth(input.formatValue(r.end), fontSize),
        ),
        10,
      ) + 14
    : 8;
  const left = outer.x + labelW + 10;
  const band = (outer.h - top - bottom) / shown.length;
  const yOf = (k: number) => outer.y + top + band * k + band / 2;
  const radius = Math.max(3, Math.min(5.5, band * 0.22));
  const tickValues = ticksFor(
    model.domain[0],
    model.domain[1],
    Math.max(2, Math.round(outer.w / 120)),
  );
  const right = Math.max(
    left,
    legendSide === "right"
      ? dumbbellRightEdge({
          left,
          edge: outer.x + outer.w,
          domain: model.domain,
          ends: shown.map((r) => ({
            value: Math.max(r.start, r.end),
            extra:
              props.showValueLabels && r.end >= r.start
                ? 10 + approxTextWidth(input.formatValue(r.end), fontSize)
                : radius,
          })),
          ticks: tickValues.map((t) => ({
            value: t,
            extra: approxTextWidth(input.formatValue(t), fontSize) / 2,
          })),
        })
      : outer.x + outer.w - valPad,
  );
  const x = linearScale(model.domain, [left, right]);

  const grid: LineMark[] = [];
  const ticks: TextMark[] = [];
  for (const t of tickValues) {
    const tx = r2(x(t));
    grid.push({
      kind: "line",
      x1: tx,
      y1: r2(outer.y + top - 4),
      x2: tx,
      y2: r2(outer.y + outer.h - bottom),
      role: "grid",
    });
    ticks.push({
      kind: "text",
      x: tx,
      y: r2(outer.y + outer.h - bottom + 3.5 + fontSize / 2),
      text: input.formatValue(t),
      anchor: "middle",
      baseline: "middle",
      role: "tick",
    });
  }
  const marks: Mark[] = [];
  const labels: TextMark[] = [];
  const targets: ChartTarget[] = [];
  // ADR-306 Phase 6 — `highlight` 를 주면 그 행의 끝점 · 연결선만 accent (ztd dumbbell — 차이, 기본 max).
  const picked = highlightSet(
    props.highlight,
    shown.map((r) => r.label),
    shown.map((r) => r.end - r.start),
  );
  shown.forEach((r, k) => {
    const cy = r2(yOf(k));
    const xa = r2(x(r.start));
    const xb = r2(x(r.end));
    // 가리킨 줄의 연결선 · 두 점이 밝아진다 (사용자 2026-12-01).
    const brighten = [`row-${r.row}`];
    marks.push(
      {
        kind: "line",
        brighten,
        x1: xa,
        y1: cy,
        x2: xb,
        y2: cy,
        role: "grid",
        paint: picked?.has(k) ? "accent" : "neutral",
        width: 4,
      },
      {
        kind: "path",
        brighten,
        d: circlePath(xa, cy, radius * 0.82),
        bbox: {
          x: r2(xa - radius),
          y: r2(cy - radius),
          w: r2(radius * 2),
          h: r2(radius * 2),
        },
        ...chartSeriesFill(startItem, "neutral"),
      },
      {
        kind: "path",
        brighten,
        d: circlePath(xb, cy, radius),
        bbox: {
          x: r2(xb - radius),
          y: r2(cy - radius),
          w: r2(radius * 2),
          h: r2(radius * 2),
        },
        ...(picked && !picked.has(k)
          ? { fillPaint: "neutral" as const }
          : chartSeriesFill(endItem, "accent")),
      },
    );
    labels.push({
      kind: "text",
      x: r2(outer.x + labelW),
      y: cy,
      text: r.label,
      anchor: "end",
      baseline: "middle",
      role: "legend",
    });
    if (props.showValueLabels) {
      const rightward = xb >= xa;
      labels.push({
        kind: "text",
        x: r2(rightward ? xb + 10 : xb - 10),
        y: cy,
        text: input.formatValue(r.end),
        anchor: rightward ? "start" : "end",
        baseline: "middle",
        role: "value",
      });
    }
    const diff = r.end - r.start;
    targets.push({
      id: `row-${r.row}`,
      x: r2(Math.max(xa, xb)),
      y: r2(cy - radius),
      rect: { x: outer.x, y: r2(cy - band / 2), w: outer.w, h: r2(band) },
      rows: [r.row],
      title: r.label,
      entries: [
        {
          label: startName!,
          text: input.formatValue(r.start),
          ...chartSeriesSwatch(startItem, "neutral"),
        },
        {
          label: endName!,
          text: input.formatValue(r.end),
          ...chartSeriesSwatch(endItem, "accent"),
        },
        {
          label: "Difference",
          text: `${diff >= 0 ? "+" : "−"}${input.formatValue(Math.abs(diff))}`,
        },
      ],
    });
  });

  // 범례 — 이전 (중립) · 이후 (accent), 이름은 필드 이름.
  return {
    size: frame.size,
    plot: outer,
    marks: [...marks, ...labels],
    axes: [{ axis: "x", line: null, grid, ticks }],
    legend: placed.legend,
    tooltip: null,
    empty: false,
    targets: chartPropsWantTargets(props) ? targets : [],
    ...(input.diagnostics.length > 0 ? { diagnostics: input.diagnostics } : {}),
  };
}

/**
 * 오른쪽 범례일 때 dumbbell 값 축의 오른쪽 끝 — 가장 오른쪽으로 나가는 것 (끝 점 · 값 이름표 · 눈금 글자 반) 이 영역
 * 끝 (`edge`) 에 정확히 닿는 값. 각 항목은 `left + f · (right − left) + extra ≤ edge` (f = 값의 축 비율) 이다.
 */
function dumbbellRightEdge(o: {
  left: number;
  edge: number;
  domain: readonly [number, number];
  ends: readonly { value: number; extra: number }[];
  ticks: readonly { value: number; extra: number }[];
}): number {
  // 축 끝 (nice 범위의 끝) 에는 그려지는 것이 없을 수 있어 `edge` 로 자르지 않는다 — 그려진 것의 끝이 경계에 닿는다.
  const span = o.domain[1] - o.domain[0] || 1;
  let right = Infinity;
  for (const { value, extra } of [...o.ends, ...o.ticks]) {
    const f = (value - o.domain[0]) / span;
    if (f > 0) right = Math.min(right, o.left + (o.edge - o.left - extra) / f);
  }
  return Number.isFinite(right) ? right : o.edge;
}

// ── family ─────────────────────────────────────────────────────────────────

/** 새 차트의 기본 행 — ztd `spec/samples.ts` 의 gauge · bullet · dumbbell 표본. */
const SAMPLES: Record<KpiType, readonly ChartRow[]> = {
  gauge: [{ label: "Goal reached", value: 73, target: 85 }],
  // 저장 공간 사용률 (reaviz `Meter` story — 값 하나).
  meter: [{ label: "Storage used", value: 64 }],
  bullet: [
    { kpi: "Revenue", actual: 27.4, target: 30, poor: 18, ok: 25, good: 34 },
    { kpi: "Profit", actual: 4.1, target: 3.6, poor: 2, ok: 3, good: 5 },
    {
      kpi: "New customers",
      actual: 12.8,
      target: 15,
      poor: 8,
      ok: 12,
      good: 18,
    },
    {
      kpi: "Satisfaction",
      actual: 4.3,
      target: 4.5,
      poor: 3.5,
      ok: 4,
      good: 5,
    },
  ],
  dumbbell: [
    { region: "Seoul", before: 3.2, after: 4.6 },
    { region: "Gyeonggi", before: 2.8, after: 3.9 },
    { region: "Busan", before: 2.1, after: 2.6 },
    { region: "Daegu", before: 1.9, after: 2.2 },
    { region: "Incheon", before: 2.3, after: 3.1 },
    { region: "Gwangju", before: 1.6, after: 1.8 },
    { region: "Daejeon", before: 1.7, after: 2.4 },
  ],
};

const SAMPLE_PROPS: Record<KpiType, Partial<ChartProps>> = {
  gauge: {
    dimension: "label",
    metric: "value",
    goalField: "target",
    centerLabel: "Goal reached",
    valueMin: 0,
    valueMax: 100,
    // 새 gauge = 한 바퀴 (reaviz `RadialGauge`, 2026-12-01 기본값 맞추기 — 그전 arc).
    shape: "ring",
  },
  bullet: {
    dimension: "kpi",
    metric: "actual",
    goalField: "target",
    rangeFields: ["poor", "ok", "good"],
  },
  dumbbell: {
    dimension: "region",
    startField: "before",
    endField: "after",
    showValueLabels: true,
  },
  meter: {
    dimension: "label",
    metric: "value",
    valueMin: 0,
    valueMax: 100,
  },
};

const KPI_TYPES = ["gauge", "bullet", "dumbbell", "meter"] as const;
type KpiType = (typeof KPI_TYPES)[number];
const isKpi = (type: FamilyChartType): type is KpiType =>
  (KPI_TYPES as readonly string[]).includes(type);

export const kpiFamily: ChartFamily = {
  id: "kpi",
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    switch (props.chartType) {
      case "gauge":
        return gaugeScene(props, rows, size, metrics);
      case "bullet":
        return bulletScene(props, rows, size, metrics);
      case "dumbbell":
        return dumbbellScene(props, rows, size, metrics);
      case "meter":
        return meterScene(props, rows, size, metrics);
      default:
        return chartEmptyScene(
          chartFrame(size, metrics).size,
          chartFrame(size, metrics).outer,
          CHART_INVALID_SETTINGS_TEXT,
          [
            {
              code: "chartType.unsupported",
              severity: "error",
              message: `kpi family does not draw ${String(props.chartType)}`,
              value: String(props.chartType),
            },
          ],
        );
    }
  }),
  sample(type) {
    return isKpi(type) ? SAMPLES[type].map((row) => ({ ...row })) : [];
  },
  sampleProps(type) {
    return isKpi(type) ? { ...SAMPLE_PROPS[type] } : {};
  },
};
