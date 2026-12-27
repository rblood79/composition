/**
 * ADR-207 — radial 마크 (호 막대). **범주가 링 · 값이 각도**다 — radar 와 축이
 * 정반대다 (radar 는 범주가 각도 · 값이 반지름).
 *
 * 링마다 **트랙 호 + 값 호 2겹**을 낸다. 트랙(전체 한 바퀴)은 "여기까지가 100%" 를
 * 보여 주는 축 노릇을 하므로 `role: "grid"` 로 축 토큰을 쓴다 — 그래서 radial 은
 * 별도 극좌표 축을 그리지 않는다 (겹치면 이중선이 된다).
 *
 * 누적은 `stackBands`(ADR-194 의 `StackMode`) 를 **각도 축**에 적용한다 — bar 가
 * 값 축에 적용하는 것과 같은 함수다 (shadcn `chart-radial-stacked`).
 */
import {
  centerCaptionLabel,
  centerTotalLabels,
  pieCenterTextY,
  roundedSlicePath,
} from "./pie";
import { approxTextWidth, r2, toFiniteNumber } from "../scales";
import {
  isUpperHalfRadial,
  markColorIndex,
  RADIAL_NAME_ROOM,
  radialNamesRings,
} from "../budget";
import { polarPoint } from "../polar";
import {
  chartStackMode,
  gridSeriesCount,
  readField,
  stackBands,
} from "../series";
import type { SeriesGrid, StackMode } from "../series";
import type {
  ChartLabelFormatter,
  ChartProps,
  ChartRow,
  ChartType,
  PathMark,
  TextMark,
} from "../types";
import type { PolarCenter } from "../polarAxes";

/**
 * 링 사이 간격 = 링 한 칸의 15 % (reaviz `StackedRadialGaugeSeries` `arcPadding` 0.15 — d3 band 안쪽 간격,
 * 사용자 결정 2026-11-30). 그전에는 3px 고정이라 링이 굵으면 틈이 안 보였다.
 */
export const RADIAL_RING_PADDING = 0.15;

/** 링 한 칸 (`ringSpan`) 의 링 두께 — scene 과 DOM (Recharts `RadialBar` `barSize`) 이 같이 쓴다. */
export function radialRingThickness(ringSpan: number): number {
  return Math.max(1, ringSpan * (1 - RADIAL_RING_PADDING));
}

/**
 * 고리 끝의 둥근 모서리 반지름 (ADR-352 — 참조 `ring-default`) — 두께의 절반. 한 고리에 조각이 여럿 (누적) 이면 0:
 * 조각 사이가 둥글면 이어진 값이 끊겨 보인다. scene 과 DOM 이 같이 쓴다.
 */
export function radialCap(
  thickness: number,
  slices: number,
  /** `cornerRadius` (px) — 적은 값, 0 이면 각진 끝 (ADR-352 Phase 7, 참조 `ring-arc`). */
  corner?: number,
): number {
  if (corner === undefined) return slices > 1 ? 0 : thickness / 2;
  return Math.min(thickness / 2, Math.max(0, corner));
}

/**
 * 가운데 글자의 자리와 설명. 위쪽 반원에서 설명을 적으면 (`centerLabel` · `centerNote`) 세 줄이 반원 안에 든다 — 적지
 * 않은 저장본은 그전 자리 (밑선) 다. scene · DOM · 가리킨 값이 같이 쓴다.
 */
export function radialCenterY(
  props: Pick<
    ChartProps,
    "chartType" | "startAngle" | "endAngle" | "centerLabel" | "centerNote"
  >,
  cy: number,
  hole: number,
): number {
  return pieCenterTextY(
    cy,
    hole,
    isUpperHalfRadial(props.chartType, props) &&
      !!(props.centerLabel || props.centerNote),
  );
}

/**
 * 고리 조각의 값 글자. 한 고리에 조각이 여럿이면 자기 조각 가운데에 두고 (한 자리에 겹쳐 읽을 수 없었다), 조각보다 긴
 * 글자는 뺀다. 조각이 하나면 고리 맨 위다.
 */
export function radialValueLabel(
  center: { x: number; y: number },
  ring: { inner: number; outer: number },
  slice: { start: number; sweep: number },
  many: boolean,
  text: string,
  fontSize: number,
): TextMark | null {
  const radius = (ring.inner + ring.outer) / 2;
  if (
    many &&
    (radius * slice.sweep * Math.PI) / 180 < approxTextWidth(text, fontSize) + 4
  )
    return null;
  const at = many
    ? polarPoint(center.x, center.y, radius, slice.start + slice.sweep / 2)
    : { x: center.x, y: center.y - radius + fontSize * 0.35 };
  return {
    kind: "text",
    x: r2(at.x),
    y: r2(at.y),
    text,
    anchor: "middle",
    baseline: "middle",
    role: "value",
  };
}

/** 폭에 드는 만큼 (넘치면 「…」). */
const clipText = (text: string, width: number, fontSize: number): string => {
  if (approxTextWidth(text, fontSize) <= width) return text;
  let end = text.length;
  while (end > 1 && approxTextWidth(`${text.slice(0, end)}…`, fontSize) > width)
    end -= 1;
  return `${text.slice(0, end)}…`;
};

/** 반원 radial 의 눈금 — 양 끝 아래 (하한 · 상한) 와 꼭대기 (가운데 값). 반원이 아니면 없다. scene · DOM 공용. */
export function radialHalfLabels(
  props: { chartType: ChartType } & Parameters<typeof radialNamesRings>[1],
  center: { x: number; y: number; outer: number; inner: number },
  domain: readonly [number, number],
  fontSize: number,
  format: (value: number) => string,
  /** 고리 (바깥부터) — 이름은 `radialNamesRings` 일 때 고리 시작 아래에 세워 적는다. */
  grid: Pick<SeriesGrid, "categories" | "goalOf">,
): TextMark[] {
  if (!isUpperHalfRadial(props.chartType, props)) return [];
  const { x, y, outer } = center;
  const lo = Math.max(0, domain[0]);
  const hi = Math.max(lo, domain[1]);
  const label = (
    at: number,
    top: number,
    value: number,
    anchor: TextMark["anchor"],
  ): TextMark => ({
    kind: "text",
    x: r2(at),
    y: r2(top),
    // (고리마다 제 목표가 끝이면 눈금은 값이 아니라 목표의 몫이다.)
    text: grid.goalOf
      ? `${Math.round((value / (hi || 1)) * 100)}%`
      : format(value),
    anchor,
    baseline: "middle",
    role: "tick",
  });
  const span = (outer - center.inner) / Math.max(1, grid.categories.length);
  const named = radialNamesRings(props.chartType, props);
  return [
    ...(named
      ? grid.categories.map((name, ci): TextMark => {
          const text = clipText(name, fontSize * RADIAL_NAME_ROOM, fontSize);
          return {
            kind: "text",
            x: r2(x - outer + span * ci + radialRingThickness(span) / 2),
            y: r2(y + fontSize * 0.5 + approxTextWidth(text, fontSize) / 2),
            text,
            anchor: "middle",
            baseline: "middle",
            role: "tick",
            angle: -90,
          };
        })
      : [label(x - outer, y + fontSize, lo, "start")]),
    label(x, y - outer - fontSize * 0.8, (lo + hi) / 2, "middle"),
    label(x + outer, y + fontSize, hi, "end"),
  ];
}

export interface RadialMarkInput {
  grid: SeriesGrid;
  center: PolarCenter;
  /** 값 → 각도의 기준 범위. 상한이 한 바퀴(360°) 다. */
  domain: readonly [number, number];
  seriesCount: number;
  stackMode: StackMode;
  /** 고리마다의 목표 — 그 고리의 한 바퀴 (`goalField`). 없는 고리는 `domain` 의 끝이다. */
  goals?: readonly (number | undefined)[];
  /** 고리 끝의 모서리 (`cornerRadius`). */
  corner?: number;
  /** 가운데 글자의 자리 (`radialCenterY`). */
  centerY?: number;
  /** 합계를 끈 가운데 글자 (`centerLabel` — pie 와 같다). */
  centerCaption?: string;
  /**
   * 값 호가 도는 각도 범위 (도, 12시=0 시계). `endAngle - startAngle` 이 값 상한이
   * 차지하는 각도다 — 0 이하·360 초과는 한 바퀴로 접는다.
   */
  startAngle: number;
  endAngle: number;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 (값/범주명 판정은 `computeChartScene`) */
  labelText: ChartLabelFormatter;
  /** 구멍 안 합계 표시 (shadcn `chart-radial-text` · `-shape` · `-stacked`) */
  showTotal: boolean;
  /** 합계 아래 설명 — metric 필드명 */
  totalCaption: string;
  /** 합계 문자열 (ADR-210 raw 형식). 미지정이면 기존 `formatTick`. */
  totalText?: (total: number) => string;
  fontSize: number;
}

/** 툴팁 히트용 — 링 하나의 반지름 밴드 + 그 안의 조각 각도. */
export interface RadialRing {
  categoryIndex: number;
  label: string;
  inner: number;
  outer: number;
  slices: Array<{
    seriesIndex: number;
    /** ADR-327 Phase 2 — 격자의 시리즈 자리 (`seriesIndex` 는 팔레트 번호). */
    series: number;
    colorIndex: number;
    start: number;
    sweep: number;
    raw: number;
  }>;
}

export interface RadialMarks {
  marks: PathMark[];
  labels: TextMark[];
  rings: RadialRing[];
}

function arcMark(
  center: PolarCenter,
  outer: number,
  inner: number,
  start: number,
  sweep: number,
  paint: { fillSeries: number } | { fillRole: "grid" },
  /** 끝을 둥글게 (`radialCap`). */
  cap = 0,
): PathMark | null {
  const d = roundedSlicePath(
    center.x,
    center.y,
    outer,
    inner,
    start,
    sweep,
    cap,
  );
  if (!d) return null;
  return {
    kind: "path",
    d,
    bbox: {
      x: r2(center.x - outer),
      y: r2(center.y - outer),
      w: r2(outer * 2),
      h: r2(outer * 2),
    },
    fillRule: "evenodd",
    ...paint,
  };
}

/**
 * radial 의 값 → 각도 (도, 12시 = 0 시계). 호 (`buildRadialMarks`) 와 기준선
 * (`buildPolarReferenceLineMarks`) 이 같은 식을 쓴다. `toAngle` 은 `originAngle` 에서 잰 각도다.
 */
export function radialValueAngle(
  domain: readonly [number, number],
  startAngle: number,
  endAngle: number,
): {
  originAngle: number;
  totalSweep: number;
  toAngle: (value: number) => number;
} {
  // 값 → 각도. domain 하한은 0 으로 접는다 (`radiusScale` 과 같은 규약 — 극좌표에
  //   "축 아래" 가 없다). 상한이 domain 폭을 다 쓰면 한 바퀴다.
  const d0 = Math.max(0, domain[0]);
  const d1 = Math.max(d0, domain[1]);
  const width = d1 - d0;
  // 값이 도는 각도 폭. 뒤집힌 범위·0·한 바퀴 초과는 전부 한 바퀴로 접는다 —
  //   반원 게이지(0~180) 같은 부분 범위만 그대로 쓴다.
  const rawSweep = endAngle - startAngle;
  const totalSweep = rawSweep > 0 && rawSweep < 360 ? rawSweep : 360;
  const originAngle = Number.isFinite(startAngle) ? startAngle : 0;
  const toAngle = (value: number): number => {
    if (!Number.isFinite(value) || width === 0) return 0;
    const t = Math.min(1, Math.max(0, (value - d0) / width));
    return r2(t * totalSweep);
  };
  return { originAngle, totalSweep, toAngle };
}

/**
 * ADR-352 Phase 7 — 고리마다의 목표 (`goalField`). 그 범주의 첫 유효한 양수. 읽는 열이 없으면 undefined — 두 consumer 가 이
 * 함수와 `radialGoalScale` 로 같은 각도를 낸다. 100 % 누적은 고리가 이미 비율이라 목표를 읽지 않는다.
 */
export function withRadialGoals(
  props: Pick<ChartProps, "chartType" | "goalField" | "stackType">,
  grid: SeriesGrid,
  rows: readonly ChartRow[],
): SeriesGrid {
  const { goalField } = props;
  if (
    props.chartType !== "radial" ||
    !goalField ||
    chartStackMode(props, gridSeriesCount(grid)) === "expand"
  )
    return grid;
  const goalOf = new Map<string, number>();
  grid.categories.forEach((name, ci) => {
    for (const row of grid.rowsAt?.[ci] ?? []) {
      const goal = toFiniteNumber(readField(rows[row]!, goalField));
      if (goal === null || goal <= 0) continue;
      goalOf.set(name, goal);
      return;
    }
  });
  return goalOf.size > 0 ? { ...grid, goalOf } : grid;
}

/** 그리는 격자의 고리마다의 목표 (범주 순서) — 목표가 없으면 없다. */
export const radialGoals = (
  grid: Pick<SeriesGrid, "categories" | "goalOf">,
): (number | undefined)[] | undefined =>
  grid.goalOf && grid.categories.map((name) => grid.goalOf!.get(name));

/** 값에 곱해 `domain` 의 끝을 그 고리의 목표에 맞춘다. */
export const radialGoalScale = (
  goals: readonly (number | undefined)[] | undefined,
  ci: number,
  domain: readonly [number, number],
): number => {
  const goal = goals?.[ci];
  return goal ? domain[1] / goal : 1;
};

export function buildRadialMarks(input: RadialMarkInput): RadialMarks {
  const {
    grid,
    center,
    domain,
    seriesCount,
    stackMode,
    startAngle,
    endAngle,
    showValueLabels,
    labelText,
    showTotal,
    totalCaption,
    totalText,
    fontSize,
  } = input;
  const marks: PathMark[] = [];
  const labels: TextMark[] = [];
  const rings: RadialRing[] = [];

  const count = grid.categories.length;
  const span = center.outer - center.inner;
  if (count === 0 || span <= 0) return { marks, labels, rings };

  const ringSpan = span / count;
  const thickness = radialRingThickness(ringSpan);
  const { originAngle, totalSweep, toAngle } = radialValueAngle(
    domain,
    startAngle,
    endAngle,
  );
  const palette = Math.max(1, seriesCount);
  // 시리즈가 하나면 색을 가르는 축이 **범주**다 (pie 와 같은 규약 — 링 하나에
  //   조각도 하나뿐이라 시리즈 색으로 칠하면 전부 같은 색이 된다).
  const byCategory = gridSeriesCount(grid) <= 1;

  let grandTotal = 0;
  for (let ci = 0; ci < count; ci++) {
    // 첫 범주가 가장 바깥 — 목록 순서와 시각 순서가 같아야 범례가 읽힌다.
    const outer = r2(center.outer - ringSpan * ci);
    const inner = r2(outer - thickness);

    // 트랙은 **채운다** — 두께 있는 고리를 선으로만 그으면 동심원 2개가 되어
    //   격자처럼 읽힌다 (`fillRole`, ADR-207).
    // 트랙도 **같은 범위만** 돈다 — 반원 차트에서 트랙만 한 바퀴면 값이 안 찬
    //   나머지 반원이 배경으로 남아 게이지가 아니라 도넛으로 읽힌다.
    const cap = radialCap(outer - inner, grid.series.length, input.corner);
    const track = arcMark(
      center,
      outer,
      inner,
      originAngle,
      totalSweep,
      { fillRole: "grid" },
      cap,
    );
    if (track) marks.push(track);

    const bands = stackBands(grid, ci, stackMode);
    const scale = radialGoalScale(input.goals, ci, domain);
    const slices: RadialRing["slices"] = [];
    for (const band of bands) {
      const start = r2(originAngle + toAngle(band.from * scale));
      const end = r2(originAngle + toAngle(band.to * scale));
      const sweep = r2(end - start);
      const raw = band.to - band.from;
      // 합계는 그린 각도가 아니라 값이다 — 목표를 넘겨 자리가 없는 조각도 든다 (DOM 과 같은 판정: 배율 전의 자리).
      if (toAngle(band.to) > toAngle(band.from)) grandTotal += raw;
      if (sweep <= 0) continue;
      const position = grid.series.indexOf(band.series);
      const colorIndex = markColorIndex(
        grid,
        ci,
        band.series.seriesIndex,
        byCategory,
        palette,
        position,
      );
      const arc = arcMark(
        center,
        outer,
        inner,
        start,
        sweep,
        { fillSeries: colorIndex },
        cap,
      );
      if (arc) marks.push(arc);
      slices.push({
        seriesIndex: band.series.seriesIndex,
        series: position,
        colorIndex,
        start,
        sweep,
        raw,
      });

      if (!showValueLabels) continue;
      const own = radialValueLabel(
        center,
        { inner, outer },
        { start, sweep },
        grid.series.length > 1,
        labelText(ci, raw),
        fontSize,
      );
      if (own) labels.push(own);
    }

    rings.push({
      categoryIndex: ci,
      label: grid.categories[ci] || "",
      inner,
      outer,
      slices,
    });
  }

  if (showTotal) {
    // 합계는 **모든 링의 값**을 더한다 — 링 하나가 범주 하나라 도넛의 조각 합과
    //   같은 뜻이다. 자리·크기 규약은 pie 와 한 함수를 공유한다.
    labels.push(
      ...centerTotalLabels(
        center.x,
        input.centerY ?? center.y,
        center.inner,
        grandTotal,
        totalCaption,
        fontSize,
        totalText,
      ),
    );
  } else if (input.centerCaption)
    labels.push(
      ...centerCaptionLabel(
        center.x,
        input.centerY ?? center.y,
        center.inner,
        input.centerCaption,
        fontSize,
      ),
    );

  return { marks, labels, rings };
}
