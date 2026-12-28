import { DEFAULT_SANS_STACK } from "@composition/rendering/primitives/spectrumFonts";

/** Gantt 시간축 열의 CSS px 치수. DOM과 Skia가 같은 열·행 안에서 사용한다.
 *  막대 · 요약선 · 눈금 글자는 ReUI Gantt 블록 (reui.io/blocks/application/gantt — 2026-12-03 실측:
 *  막대 20px · 이름 12px/500 · 밖 이름 간격 8px · 요약선 6px + 끝 표시 2×12 · 눈금 12px/400) 을 따른다.
 *  모서리는 ReUI 6px 대신 테마 Radius 의 `sm` 단 (기본 4px — `themeRadius.ts`). */
export const GANTT_METRICS = {
  taskHeight: 20,
  taskRadius: "sm",
  labelFont: 12,
  labelWeight: 500,
  labelInset: 5,
  outsideLabelGap: 8,
  autoLabelWidth: 112,
  summaryHeight: 6,
  summaryCapWidth: 2,
  summaryCapHeight: 12,
  // (2026-12-28 — shadcn.io `gantt-default`: a 12px square on its corner, it was 8.)
  milestoneBounds: 12 * Math.SQRT2,
  tickInset: 3,
  tickFont: 12,
  // Pretendard 400 at 12px: the widest weekday · day label is 41.43px in en-US ("28 Wed" — ko-KR
  // "30일 (금)" is 46.49px); with both insets the en-US one fits from 48px on.
  compactTickWidth: 48,
  // Pretendard 400 at 12px: the widest of 00:00–23:59 measures 32.66px.
  // Round up to the next 4px and leave the insets outside this text budget.
  hourLabelWidth: 36,
  hourFontFamily: DEFAULT_SANS_STACK,
  tickWeight: 400,
  offscreenChip: 20,
  offscreenChipInset: 4,
} as const;

/**
 * A group's row (2026-12-29 — shadcn.io `gantt-default` measured): its name is bold and its time axis stands
 * on a faint band of the text color.
 */
export const GANTT_GROUP = {
  nameWeight: 600,
  band: "{color.neutral}",
  bandOpacity: 0.05,
} as const;

/**
 * The dependency lines (2026-12-28 사용자 「Gantt 마우스오버·스타일 모두 참조에 맞춰」 — shadcn.io `gantt-default`
 * measured): a light gray line with round elbows and an open arrow. Widths are times the theme's thin
 * border. `lit*` = a line of the task pointed at. `dash` = a violated line's (on · off).
 */
export const GANTT_LINK = {
  color: "{color.border-hover}",
  width: 1.25,
  litColor: "{color.neutral-subdued}",
  litWidth: 1.5,
  radius: 4,
  arrow: 4.5,
  dash: 3,
} as const;

/**
 * Pointing at a task's bar (the same reference): the task's bar and name and the lines that touch it keep
 * their opacity; the other bars · names fade to `rest`, the other lines to `restLink`.
 */
export const GANTT_SPOTLIGHT = {
  rest: 0.3,
  restLink: 0.18,
  duration: 120,
} as const;

/** Where a task's name stands before the user picks one: inside its bar, after the bar once the
 *  bar is narrower than `autoLabelWidth` (ReUI's blocks keep short bars' names readable). */
export const GANTT_DEFAULT_BAR_LABEL = "auto" as const;

/** Whether a task's name stands after its bar (px along the time axis). `auto` moves it out of a
 *  narrow bar only while the room after the bar is wider than the room inside it — a short bar at
 *  the axis' end edge keeps its name inside rather than losing it past the edge. */
export function ganttLabelOutside(
  mode: "inside" | "outside" | "auto",
  barStart: number,
  barWidth: number,
  axisWidth: number,
) {
  if (mode !== "auto") return mode === "outside";
  if (barWidth >= GANTT_METRICS.autoLabelWidth) return false;
  const after =
    axisWidth - (barStart + barWidth) - GANTT_METRICS.outsideLabelGap;
  return after > barWidth - 2 * GANTT_METRICS.labelInset;
}

/** ReUI off-day backdrop, in CSS pixels along the 135-degree gradient axis. */
export const GANTT_OFF_DAY = {
  angle: 135,
  period: 6,
  stripeWidth: 1,
  headerOpacity: 0.4,
  bodyOpacity: 0.25,
  stripeOpacity: 0.35,
} as const;

/**
 * The today line (2026-12-05 사용자 「ReUI 의 색 처리는 가져와 — accent 로」 · 「머리글에는 6px 점」): ReUI
 * Gantt's now indicator — one line down the whole list, fading top to bottom (`from-…/80 via-…/45
 * to-…/15`), and a dot on the header. The accent here, not ReUI's destructive.
 */
export const GANTT_TODAY = {
  /** The line's alpha at the list's top, middle and bottom. */
  fade: [0.8, 0.45, 0.15],
  /** The header dot's diameter. */
  dot: 6,
} as const;

/** The today line's alpha at `at` (0 = the list's top, 1 = its bottom) — `GANTT_TODAY.fade`. */
export function ganttTodayAlpha(at: number): number {
  const [top, middle, bottom] = GANTT_TODAY.fade;
  const t = Math.min(1, Math.max(0, at));
  return t <= 0.5
    ? top + (middle - top) * (t / 0.5)
    : middle + (bottom - middle) * ((t - 0.5) / 0.5);
}

/** The planned (baseline) line under a task's bar: where it stands in the lane, its thickness. */
export const GANTT_BASELINE = { at: 0.82, height: 3 } as const;

export const GANTT_HOUR_TICK_WIDTH =
  GANTT_METRICS.hourLabelWidth + 2 * GANTT_METRICS.tickInset;

/** Panning can expose only the trailing or leading sliver of a time cell. */
export function ganttTickText(
  tick: { label: string; compact: string; clippedHour?: boolean },
  width: number,
) {
  if (tick.clippedHour && width < GANTT_HOUR_TICK_WIDTH - 0.01) return "";
  return width < GANTT_METRICS.compactTickWidth ? tick.compact : tick.label;
}

export function ganttLaneHeight(lanes: number) {
  return lanes > 1 ? lanes * (GANTT_METRICS.taskHeight + 4) + 4 : 0;
}
