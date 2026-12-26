/**
 * ADR-194 후속 (shadcn tooltip 대조) — 툴팁 데이터 + 히트 판정.
 *
 * hover 는 D1 상호작용이라 **Preview/Publish(DOM) 소유**다 (Skia 빌더 캔버스는
 * 정적 렌더를 유지한다 — 메모리 `feedback-skia-builder-not-frontend-interaction-belongs-to-preview`).
 * 그렇다고 포인터→범주 계산을 DOM 쪽에 두면 밴드 규칙이 마크 기하와 갈려
 * 툴팁이 가리키는 막대와 실제 막대가 어긋난다. 그래서 **데이터와 히트 기하는
 * 기하 함수가 내고, DOM 은 판정 함수를 호출만** 한다.
 */
import { formatTick, r2 } from "./scales";
import { categoryColorIndex } from "./budget";
import type { BandScale } from "./scales";
import { seriesLabel } from "./series";
import type { SeriesGrid, StackMode } from "./series";
import { bandCenter } from "./marks/line";
import type {
  ChartOrientation,
  ChartTarget,
  Rect,
  TooltipBand,
  TooltipEntry,
  TooltipScene,
} from "./types";

/**
 * 값 문자열 (ADR-210) — 미지정이면 기존 `formatTick`. tooltip 값은 stack 모드와
 * 무관하게 **raw** 라 정규화 context 가 없다 (breakdown §3.1).
 */
export type TooltipValueFormatter = (raw: number) => string;

export interface BandTooltipInput {
  grid: SeriesGrid;
  /** 쌓기 모드 — 목표 줄 (`seriesGoalEntry`) 은 나란히일 때만. */
  stackMode: StackMode;
  band: BandScale;
  plot: Rect;
  orientation: ChartOrientation;
  seriesCount: number;
  formatValue?: TooltipValueFormatter;
  /**
   * ADR-327 Phase 2 — 줄의 색 자리 (시리즈 자리 · 범주 → 팔레트 번호). 없으면 시리즈 색. 막대는 그린 막대의 색
   * (`markColorIndex` — 범주색 · 강조 밖 neutral) — DOM host 의 툴팁이 같은 줄을 그린다.
   */
  colorIndexOf?: (seriesPosition: number, categoryIndex: number) => number;
  /** ADR-352 Phase 2 — 줄에 서식 전 값을 싣는다 (`chartDetailOn`). */
  withRaw?: boolean;
}

/**
 * 막대 목표 줄 (3단계 D3b — `goalField`) — 시리즈 줄 바로 뒤. 시리즈가 하나면 「Target」, 여럿이면 「이름 · Target」.
 * scene 툴팁과 DOM (Recharts 툴팁 줄) 이 같이 부른다.
 */
export function seriesGoalEntry(
  grid: Pick<SeriesGrid, "series">,
  seriesPosition: number,
  categoryIndex: number,
  /** 목표 표시는 나란히 막대만 그린다 (`barTargetMarks`) — 누적이면 툴팁 줄도 없다 (Codex 판독 2026-12-01). */
  stackMode: StackMode,
): { label: string; raw: number } | null {
  if (stackMode !== "none") return null;
  const series = grid.series[seriesPosition];
  const goal = series?.extras?.goal?.get(categoryIndex);
  if (goal === undefined) return null;
  return {
    label:
      grid.series.length > 1 ? `${seriesLabel(series)} · Target` : "Target",
    raw: goal,
  };
}

function entriesOf(
  grid: SeriesGrid,
  categoryIndex: number,
  formatValue: TooltipValueFormatter,
  stackMode: StackMode,
  colorIndexOf?: BandTooltipInput["colorIndexOf"],
  withRaw?: boolean,
): TooltipEntry[] {
  const entries: TooltipEntry[] = [];
  grid.series.forEach((series, si) => {
    const v = series.values.get(categoryIndex);
    if (v === undefined) return;
    const colorIndex = colorIndexOf?.(si, categoryIndex) ?? series.seriesIndex;
    entries.push({
      label: seriesLabel(series),
      colorIndex,
      text: formatValue(v),
      ...(withRaw ? { raw: v, si } : {}),
    });
    const goal = seriesGoalEntry(grid, si, categoryIndex, stackMode);
    if (goal)
      entries.push({
        label: goal.label,
        colorIndex,
        text: formatValue(goal.raw),
      });
  });
  return entries;
}

/**
 * bar/line/area 의 툴팁. 히트 영역은 **밴드 사이 여백까지 포함한 기둥**이다 —
 * 막대 폭으로만 잡으면 막대 사이에서 툴팁이 끊겨 값을 읽다 놓친다.
 */
export function buildBandTooltip(input: BandTooltipInput): TooltipScene | null {
  const { grid, band, plot, orientation, seriesCount } = input;
  const formatValue = input.formatValue ?? formatTick;
  if (grid.categories.length === 0) return null;

  const bands: TooltipBand[] = [];
  for (let ci = 0; ci < grid.categories.length; ci++) {
    const entries = entriesOf(
      grid,
      ci,
      formatValue,
      input.stackMode,
      input.colorIndexOf,
      input.withRaw,
    );
    if (entries.length === 0) continue;
    const start = band.at(ci) - (band.step - band.bandwidth) / 2;
    const center = bandCenter(band, ci);
    bands.push({
      categoryIndex: ci,
      label: grid.categories[ci] || "",
      rect:
        orientation === "horizontal"
          ? { x: plot.x, y: r2(start), w: plot.w, h: r2(band.step) }
          : { x: r2(start), y: plot.y, w: r2(band.step), h: plot.h },
      arc: null,
      anchor:
        orientation === "horizontal"
          ? { x: r2(plot.x + plot.w / 2), y: r2(center) }
          : { x: r2(center), y: r2(plot.y) },
      entries,
    });
  }
  if (bands.length === 0) return null;
  void seriesCount;
  return { bands, center: null };
}

export interface RadialTooltipInput {
  grid: SeriesGrid;
  /** 조각 각도 — buildPieMarks 와 같은 순서·같은 각도여야 한다 */
  slices: Array<{
    categoryIndex: number;
    start: number;
    sweep: number;
    raw: number;
    /** 안쪽 고리의 조각 (누적 pie — `PieHit`) — 히트 반지름. */
    ring?: { inner: number; outer: number };
  }>;
  seriesCount: number;
  center: { x: number; y: number; outer: number; inner: number };
  formatValue?: TooltipValueFormatter;
  withRaw?: boolean;
}

export function buildRadialTooltip(
  input: RadialTooltipInput,
): TooltipScene | null {
  const { grid, slices, seriesCount, center } = input;
  const formatValue = input.formatValue ?? formatTick;
  if (slices.length === 0) return null;
  const palette = Math.max(1, seriesCount);
  const bands: TooltipBand[] = slices.map((slice) => {
    const midAngle = slice.start + slice.sweep / 2;
    const radians = ((midAngle - 90) * Math.PI) / 180;
    const ring = slice.ring ?? center;
    const radius = (ring.outer + ring.inner) / 2;
    const label = grid.categories[slice.categoryIndex] || "";
    return {
      categoryIndex: slice.categoryIndex,
      label,
      rect: null,
      arc: { start: r2(slice.start), end: r2(slice.start + slice.sweep) },
      ...(slice.ring ? { ring: slice.ring } : {}),
      anchor: {
        x: r2(center.x + radius * Math.cos(radians)),
        y: r2(center.y + radius * Math.sin(radians)),
      },
      entries: [
        {
          label,
          colorIndex: categoryColorIndex(slice.categoryIndex, palette, grid),
          text: formatValue(slice.raw),
          ...(input.withRaw ? { raw: slice.raw, si: 0 } : {}),
        },
      ],
    };
  });
  return { bands, center };
}

export interface RingTooltipInput {
  rings: ReadonlyArray<{
    categoryIndex: number;
    label: string;
    inner: number;
    outer: number;
    slices: ReadonlyArray<{
      colorIndex: number;
      start: number;
      sweep: number;
      raw: number;
    }>;
  }>;
  seriesKeys: readonly string[];
  center: { x: number; y: number; outer: number; inner: number };
  formatValue?: TooltipValueFormatter;
  withRaw?: boolean;
}

/**
 * ADR-207 — radial 툴팁. **링 하나 = 밴드 하나**이고 히트는 반지름으로 갈린다
 * (각도로 갈리는 pie 와 다른 축이다 — 누적이면 한 링 안에 시리즈가 각도로 쌓여
 * 있어 각도 히트는 시리즈를 가리키지 범주를 가리키지 않는다).
 */
export function buildRingTooltip(input: RingTooltipInput): TooltipScene | null {
  const { rings, seriesKeys, center } = input;
  const formatValue = input.formatValue ?? formatTick;
  if (rings.length === 0) return null;
  const bands: TooltipBand[] = rings.map((ring) => ({
    categoryIndex: ring.categoryIndex,
    label: ring.label,
    rect: null,
    arc: { start: 0, end: 360 },
    ring: { inner: r2(ring.inner), outer: r2(ring.outer) },
    // 링 위쪽 가운데 — 12시 방향이 값 호의 시작이라 커서가 어디 있든 같은 자리다.
    anchor: {
      x: r2(center.x),
      y: r2(center.y - (ring.inner + ring.outer) / 2),
    },
    entries: ring.slices.map((slice, si) => ({
      label: seriesKeys[si] ?? ring.label,
      colorIndex: slice.colorIndex,
      text: formatValue(slice.raw),
      ...(input.withRaw ? { raw: slice.raw, si } : {}),
    })),
  }));
  return { bands, center };
}

/** 12시=0, 시계 방향의 각도 (0~360). */
function angleOf(dx: number, dy: number): number {
  const degrees = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return ((degrees % 360) + 360) % 360;
}

/**
 * 포인터 → 툴팁 밴드. 못 찾으면 null (툴팁을 닫는다).
 *
 * DOM 이 이 함수를 부르는 것이 계약이다 — 밴드 폭·조각 각도를 DOM 이 다시
 * 계산하면 마크와 어긋난다.
 */
export function hitTooltipBand(
  tooltip: TooltipScene | null,
  x: number,
  y: number,
): TooltipBand | null {
  if (!tooltip) return null;

  if (tooltip.center) {
    const { x: cx, y: cy, outer, inner } = tooltip.center;
    const dx = x - cx;
    const dy = y - cy;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const inCenter = distance <= outer && distance >= inner;
    const angle = angleOf(dx, dy);
    for (const band of tooltip.bands) {
      if (!band.arc) continue;
      // 반지름 밴드가 있으면 그 반지름이 히트다 (ADR-207 radial — 링이 히트 단위 · 누적 pie 의 안쪽 고리 조각 ·
      //   explode 로 짧은 조각 — ADR-327 Phase 2). 각도도 본다 (radial 링은 0 ~ 360 이라 무관).
      if (
        band.ring
          ? distance < band.ring.inner || distance > band.ring.outer
          : !inCenter
      )
        continue;
      // 부채꼴이 12시를 넘어 감기는 경우 (radar 의 첫 범주 — start 300, end 420):
      //   각도를 한 바퀴 올려 같은 구간 안으로 되돌린다.
      const a = angle < band.arc.start ? angle + 360 : angle;
      if (a >= band.arc.start && a < band.arc.end) return band;
    }
    // 마지막 조각이 360 에 닿는 부동소수 경계
    const last = tooltip.bands[tooltip.bands.length - 1];
    // (그 조각의 각도 안일 때만 — explode 로 짧은 조각 밖 빈 자리가 마지막 범주를 내던 것, ADR-327 Phase 2.)
    return inCenter &&
      !last?.ring &&
      last?.arc &&
      last.arc.end >= 359.99 &&
      angle >= last.arc.start
      ? last
      : null;
  }

  for (const band of tooltip.bands) {
    const rect = band.rect;
    if (!rect) continue;
    if (
      x >= rect.x &&
      x <= rect.x + rect.w &&
      y >= rect.y &&
      y <= rect.y + rect.h
    ) {
      return band;
    }
  }
  return null;
}

export interface PolarBandTooltipInput {
  grid: SeriesGrid;
  angle: { (index: number): number; readonly step: number };
  center: { x: number; y: number; outer: number; inner: number };
  seriesCount: number;
  formatValue?: TooltipValueFormatter;
  withRaw?: boolean;
}

/**
 * ADR-207 — radar 툴팁. **범주 하나 = 각도 부채꼴 하나**이고, 그 부채꼴 안에서는
 * 시리즈 전부를 한 줄씩 보여 준다 (직교 `buildBandTooltip` 의 기둥과 같은 뜻 —
 * 축만 각도로 바뀐 것이다).
 */
export function buildPolarBandTooltip(
  input: PolarBandTooltipInput,
): TooltipScene | null {
  const { grid, angle, center, seriesCount } = input;
  const formatValue = input.formatValue ?? formatTick;
  const count = grid.categories.length;
  if (count === 0 || center.outer <= 0) return null;
  const palette = Math.max(1, seriesCount);
  const half = angle.step / 2;

  const bands: TooltipBand[] = [];
  for (let ci = 0; ci < count; ci++) {
    const mid = angle(ci);
    const start = (((mid - half) % 360) + 360) % 360;
    const entries: TooltipEntry[] = [];
    for (const [si, series] of grid.series.entries()) {
      const raw = series.values.get(ci);
      if (raw === undefined) continue;
      entries.push({
        label: seriesLabel(series),
        colorIndex: series.seriesIndex % palette,
        text: formatValue(raw),
        ...(input.withRaw ? { raw, si } : {}),
      });
    }
    const radians = ((mid - 90) * Math.PI) / 180;
    bands.push({
      categoryIndex: ci,
      label: grid.categories[ci] || "",
      rect: null,
      arc: { start: r2(start), end: r2(start + angle.step) },
      anchor: {
        x: r2(center.x + center.outer * Math.cos(radians)),
        y: r2(center.y + center.outer * Math.sin(radians)),
      },
      entries,
    });
  }
  return { bands, center };
}

/**
 * ADR-327 Phase 2 — 기존 7 종류의 hover · 키보드 대상 (Decision 2 · breakdown §3.1): 툴팁 띠 하나 = 대상 하나, 히트
 * 모양도 띠의 것 그대로 (직교 띠 = rect · pie 조각 · radar 부채꼴 = 각도 · radial 고리 = 반지름). 각도는 대상 규약
 * (라디안 — 12 시 = 0 · 시계 방향) 으로 옮긴다. `rowsOf` = 그 범주의 원본 행 번호.
 */
export function chartTooltipTargets(
  tooltip: TooltipScene,
  rowsOf: (categoryIndex: number) => readonly number[],
): ChartTarget[] {
  const { center } = tooltip;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  return tooltip.bands.map((band) => {
    const target: ChartTarget = {
      id: `band-${band.categoryIndex}`,
      key: band.label,
      x: band.anchor.x,
      y: band.anchor.y,
      rows: rowsOf(band.categoryIndex),
      title: band.label,
      entries: band.entries.map((entry) => ({
        label: entry.label,
        text: entry.text,
        series: entry.colorIndex,
        ...(entry.raw !== undefined ? { raw: entry.raw, si: entry.si } : {}),
      })),
    };
    if (band.rect) target.rect = band.rect;
    else if (center && band.arc)
      target.arc = {
        cx: center.x,
        cy: center.y,
        r0: band.ring?.inner ?? center.inner,
        r1: band.ring?.outer ?? center.outer,
        a0: radians(band.arc.start),
        a1: radians(band.arc.end),
      };
    return target;
  });
}
