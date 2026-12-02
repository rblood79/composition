import { radius } from "@composition/rendering/primitives/radius";

/** 월 셀과 일정 목록의 글자 행 높이. DOM과 Canvas가 같은 크기 단계를 읽는다. */
export const EVENT_CALENDAR_METRICS = {
  S: { font: 12, line: 18 },
  M: { font: 14, line: 21 },
  L: { font: 16, line: 24 },
} as const;

/**
 * 일정 chip 의 고정 값 — Gantt 작업 막대와 같은 모양 (일정 색의 옅은 칠 · radius `sm` · 이름 500).
 * DOM (rule `rootSelectors` · inline) 과 Canvas (`eventCalendarShapes`) 가 같이 읽는다.
 */
export const EVENT_CALENDAR_CHIP = {
  radius: radius.sm,
  /** 일정 색 위 칠의 불투명도 — `GANTT_BAR_OPACITY.base` 와 같다 (모델 테스트가 대조). */
  tint: 0.2,
  /** chip 안 좌우 여백 · 제목과 시각 사이. */
  pad: 5,
  gap: 6,
  /** 칸 · 열 가장자리에서 chip 까지. */
  inset: 2,
  titleWeight: 500,
} as const;

/** 주말 칸 · 열의 바탕 — Gantt 주말 본문과 같은 토큰 · 값 (`GANTT_OFF_DAY.bodyOpacity`). */
export const EVENT_CALENDAR_OFF_DAY_OPACITY = 0.25;

/** Calendar 의 요일 머리 (`CalendarCommon.css` `th` — 옅은 색 · bold · 가운데). */
export const EVENT_CALENDAR_HEAD_WEIGHT = 700;

/**
 * 일정 목록 = GridList 의 행 · 구역 머리 (`GridList.css` — S2 ListView 행: 8 · 12 여백, 이름 위 설명,
 * 최소 40, 아래 선). 행 앞 표시 자리 (grid 첫 열, 글자 앞 8) 에 일정 색 점을 둔다. Canvas 가 같은
 * 값으로 그린다 (parity 테스트가 DOM 과 대조).
 */
export const EVENT_CALENDAR_LIST = {
  head: {
    font: 16,
    line: 24,
    weight: 500,
    padX: 16,
    padY: 4,
    border: 0.5,
    radius: 8,
  },
  row: {
    padX: 12,
    padY: 8,
    font: 14,
    // GridListItem rule 의 글자 단계 (`{typography.text-sm}` — 14 · 행 18).
    line: 18,
    gap: 2,
    minHeight: 40,
    border: 1,
  },
  description: { font: 12, line: 16 },
  dot: { size: 8, gap: 8 },
} as const;

/** 한 크기 단계의 격자 치수 — 두 consumer 가 이 함수 하나를 읽는다. */
export function eventCalendarLayout(metrics: { font: number; line: number }) {
  const { font, line } = metrics;
  const bar = line + 4;
  // 날짜 숫자 = Calendar 의 날짜 칸 (원형 · M 에서 30).
  const day = line + 9;
  const dayInset = 4;
  return {
    font,
    line,
    /** chip 높이. */
    bar,
    /** chip 한 줄의 간격 (chip + 2). */
    lane: bar + 2,
    /** 요일 머리 · 열 제목 행. */
    head: line + 12,
    /** 날짜 숫자 칸의 지름 · 칸 가장자리에서의 거리 · 오늘 점 (Calendar `[data-today]::after`). */
    day,
    dayInset,
    todayDot: 6,
    /** 월 칸에서 chip 첫 줄의 위치. */
    cellTop: dayInset + day + 2,
    /** 종일 행의 위 여백. */
    top: 6,
    /** 월 chip 의 시작 시각 자리 폭 · 그 자리를 여는 chip 최소 폭. */
    timeSlot: font * 5,
    timeFrom: font * 11,
    /** 시간 격자의 시각 눈금 폭 · 끝 여백 · 눈금 글자 (Gantt 시간축 눈금과 같은 12 · 400). */
    gutter: font * 5,
    gutterEnd: 8,
    tick: 12,
    tickWeight: 400,
  };
}
export type EventCalendarLayout = ReturnType<typeof eventCalendarLayout>;

/**
 * 시간 일정 chip 안 글자 자리: 두 줄 (제목 · 시각) 이 들어가면 위에서 2, 아니면 제목 한 줄을 가운데.
 */
export function eventCalendarBlockText(layout: EventCalendarLayout, h: number) {
  const two = h >= 2 * layout.line + 4;
  return { two, pad: two ? 2 : Math.max(0, (h - layout.line) / 2) };
}

/** 월 칸의 최소 높이: 날짜 숫자 줄 + chip 줄 + 아래 여백. */
export function eventCalendarCellMin(
  layout: EventCalendarLayout,
  lines: number,
) {
  return layout.cellTop + lines * layout.lane + layout.dayInset;
}
