/**
 * ADR-352 Phase 1-C — 가리킴 강조의 자리 계산 (범주 대상 · 다시 긋는 구간 · 범주 배지의 글자 칸과 세로 자리). scene 과 두
 * DOM host 만 읽는다 — 종류 표 (`hoverKinds.ts`) 와 나눈 것은 Publish 첫 로드에 계산이 실리지 않게 하기 위해서다
 * (`publishFirstLoad.build.test.ts`).
 */
import { CHART_GUIDE_TYPES, chartGuideOf } from "./hoverKinds";
import type {
  ChartPaintRole,
  AxisScene,
  ChartProps,
  ChartTarget,
  Rect,
} from "./types";

const BAND = "band-";

/** 범주 대상 (`band-<범주 index>`) 의 범주 index — 범주 대상이 아니면 null. */
export function chartBandTargetIndex(id: string): number | null {
  if (!id.startsWith(BAND)) return null;
  const ci = Number(id.slice(BAND.length));
  return Number.isInteger(ci) ? ci : null;
}

/**
 * 가리킴 강조가 계열 선을 다시 긋는 구간 — 가리킨 범주의 앞 · 뒤 **관측** 사이 (진행축), 교차축은 상자 전체. 앞 · 뒤는
 * 바로 옆 범주가 아니라 대상이 있는 가장 가까운 범주다 — 모든 계열이 빈 범주는 대상이 없어 (`connectNulls` 로 이어진
 * 선의 빈 자리) 옆 index 만 보면 구간이 사라진다. 끝 범주는 남은 한쪽만, 관측이 하나뿐이면 null.
 */
export function chartSpotlightClip(
  targets: readonly Pick<ChartTarget, "id" | "x" | "y">[],
  ci: number,
  horizontal: boolean,
  size: { width: number; height: number },
): Rect | null {
  const along = (t: { x: number; y: number }) => (horizontal ? t.y : t.x);
  let here: number | null = null;
  let before: { ci: number; at: number } | null = null;
  let after: { ci: number; at: number } | null = null;
  for (const target of targets) {
    const index = chartBandTargetIndex(target.id);
    if (index === null) continue;
    const at = along(target);
    if (index === ci) here = at;
    else if (index < ci) {
      if (!before || index > before.ci) before = { ci: index, at };
    } else if (!after || index < after.ci) after = { ci: index, at };
  }
  if (here === null) return null;
  const a = before?.at ?? here;
  const b = after?.at ?? here;
  const from = Math.min(a, b, here);
  const to = Math.max(a, b, here);
  if (!(to > from)) return null;
  return horizontal
    ? { x: 0, y: from, w: size.width, h: to - from }
    : { x: from, y: 0, w: to - from, h: size.height };
}

/** 가리킨 범주의 안내선 (`chartHoverGuide`). */
export interface ChartHoverGuide {
  /** 진행축 자리 px. */
  at: number;
  /** 안내선이 지나는 상자 — `point` 는 바닥선에서 가리킨 점까지. */
  plot: Rect;
  kind: "solid" | "plain" | "dashed" | "point";
  width: number;
  /** 봉의 방향 색 (candlestick). 없으면 축 색. */
  paint?: ChartPaintRole;
}

/**
 * 가리킨 범주의 안내선 — 두 DOM host 가 같이 읽는다 (`guideLine` · `guideWidth`, 없으면 가리킴 표시 방식). 범주 대상 (날짜로
 * 묶은 산점도 포함) 만. `point` 는 가리킨 점들 가운데 바닥선에서 가장 먼 점에서 끝난다.
 */
export function chartHoverGuide(
  props: ChartProps,
  target: ChartTarget | null,
  spotlight: boolean,
  plot: Rect,
): ChartHoverGuide | null {
  if (
    !target ||
    !props.showTooltip ||
    !CHART_GUIDE_TYPES.has(props.chartType) ||
    (!target.guide && chartBandTargetIndex(target.id) === null)
  )
    return null;
  // (제 안내선 구간을 실은 대상 — sparkline · candlestick: 그 구간 · 그 색.)
  const strip = target.guide;
  const kind = chartGuideOf(props, spotlight);
  if (kind === "none") return null;
  // (제 구간을 실은 종류는 늘 세로 — 종류를 바꾼 뒤 남은 방향 값을 읽지 않는다.)
  const horizontal = !strip && props.orientation === "horizontal";
  const own = props.guideWidth;
  const guide = {
    at: horizontal ? target.y : target.x,
    width:
      typeof own === "number" && Number.isFinite(own)
        ? Math.min(40, Math.max(1, own))
        : 1,
    ...(strip?.paint ? { paint: strip.paint } : {}),
  };
  if (strip) {
    const y = kind === "point" ? target.y : strip.y0;
    return {
      ...guide,
      kind,
      plot: { ...plot, y, h: Math.max(0, strip.y1 - y) },
    };
  }
  if (kind !== "point" || !target.points?.length)
    return { ...guide, plot, kind: kind === "point" ? "solid" : kind };
  if (horizontal) {
    const end = Math.max(...target.points.map((p) => p.x));
    return { ...guide, kind, plot: { ...plot, w: Math.max(0, end - plot.x) } };
  }
  const top = Math.min(...target.points.map((p) => p.y));
  return {
    ...guide,
    kind,
    plot: { ...plot, y: top, h: Math.max(0, plot.y + plot.h - top) },
  };
}

/** 범주 배지의 한 칸에 쌓는 값의 상한 — 넘으면 굴리지 않고 글자만 낸다 (범주가 수천 개여도 배지의 요소 수는 그대로). */
export const CHART_PILL_MAX_ROWS = 60;

const pillParts = (title: string): string[] => {
  const trimmed = title.trim();
  return trimmed === "" ? [""] : trimmed.split(/\s+/);
};

/**
 * 굴리는 이름의 한 칸 안 글자 수 차 상한. 칸의 폭은 그 칸의 가장 넓은 값이라, 길이가 크게 다른 값이 한 칸에 들면 짧은 값
 * 둘레가 넓게 빈다 (「1」 이 「International」 폭의 칸 가운데에 선다) — 그런 이름은 굴리지 않는다.
 */
export const CHART_PILL_LENGTH_SPREAD = 2;

/**
 * 범주 배지의 글자 칸 (참조 `bkm-hov-pill-col`) — 범주 이름을 공백으로 나눈 조각마다 한 칸, 칸에는 그 자리에 오는 값이
 * 처음 나온 순서로 한 번씩 쌓인다 (「Oct 30 · Oct 31 · Nov 1」 → [Oct, Nov] · [30, 31, 1]). 가리킨 범주가 바뀌면 칸마다
 * 그 값의 줄로 굴러 간다.
 *
 * 칸 구조는 날짜처럼 **모양이 같은 이름**에서만 성립한다 — 참조의 배지는 날짜 전용이고 우리 범주는 임의의 글자다. 다음이면
 * null (배지는 굴리지 않고 글자만 낸다 — 가리킨 이름만큼의 폭): 이름이 없다 · 조각 수가 서로 다르다 (짧은 이름이 왼쪽
 * 칸에만 남아 가리킨 자리에서 벗어난다) · 한 칸의 글자 수 차가 `CHART_PILL_LENGTH_SPREAD` 를 넘는다 · 한 칸의 값이
 * `maxRows` 를 넘는다.
 */
export function chartPillColumns(
  titles: readonly string[],
  maxRows: number,
): string[][] | null {
  if (titles.length === 0) return null;
  const parts = titles.map(pillParts);
  const count = parts[0]!.length;
  if (parts.some((own) => own.length !== count)) return null;
  const columns: string[][] = [];
  for (let c = 0; c < count; c += 1) {
    const rows = new Set<string>();
    let shortest = Infinity;
    let longest = 0;
    for (const own of parts) {
      const value = own[c]!;
      const length = [...value].length;
      shortest = Math.min(shortest, length);
      longest = Math.max(longest, length);
      if (longest - shortest > CHART_PILL_LENGTH_SPREAD) return null;
      rows.add(value);
      if (rows.size > maxRows) return null;
    }
    columns.push([...rows]);
  }
  return columns;
}

/** 칸마다 `title` 의 조각이 놓인 줄 (`chartPillColumns` 의 칸 순서) — 칸에 없는 값이면 첫 줄. */
export function chartPillRows(
  columns: readonly (readonly string[])[],
  title: string,
): number[] {
  const parts = pillParts(title);
  return columns.map((rows, c) => Math.max(0, rows.indexOf(parts[c] ?? "")));
}

/**
 * 범주 배지가 설 세로 자리 — 가로로 놓인 범주 축 (아래 · 위) 눈금 글자 첫 줄의 가운데. 배지는 가린 눈금 글자를 그 자리에서
 * 대신한다 (참조 — 배지와 날짜 글자의 가운데가 같다). 눈금 글자를 내지 않거나 돌려 놓았으면 null — 호출부가 그림 영역
 * 바깥 (`spotlight.pillGap`) 에 세운다.
 */
export function chartPillCenter(
  axes: readonly AxisScene[],
  fontSize: number,
): number | null {
  const axis = axes.find((own) => own.axis === "x" && !own.secondary);
  let center: number | null = null;
  for (const tick of axis?.ticks ?? []) {
    if (tick.angle || tick.baseline === "middle") return null;
    const below = tick.baseline === "top";
    const own = tick.y + (below ? fontSize / 2 : -fontSize / 2);
    // 첫 줄 = 축선에 가장 가까운 줄 (시간축의 큰 단위 줄은 그 바깥이다).
    if (center === null || (below ? own < center : own > center)) center = own;
  }
  return center;
}
