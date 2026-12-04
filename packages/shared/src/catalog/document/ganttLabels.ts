import { ganttDialogWords } from "./ganttDialogLabels";
import { ganttNavWords } from "./ganttNavLabels";

export const ganttWords = {
  en: {
    ...ganttNavWords.en,
    ...ganttDialogWords.en,
    zoomControl: "Zoom controls",
    hints: "Creation hint",
    infinite: "Scroll into adjacent periods",
    inside: "Label inside bar",
    outside: "Label beside bar",
    auto: "Automatic label position",
    vertical: "Vertical grid lines",
    both: "Horizontal and vertical grid lines",
    none: "Hide grid lines",
    reset: "Reset view options",

    treeWidth: "Resize task pane",
    settings: "Time axis",
    summary: "Summary progress",
    dependencies: "Dependency arrows",
    baseline: "Planned dates",
    early: "Ahead of plan",
    late: "Behind plan",
    "on-time": "On time",
    indicators: "Off-screen indicators",
    labels: "Bar labels",
    grid: "Grid lines",
    pan: "Horizontal scroll",
    move: "Drag to move",
    resize: "Drag to resize",
    createSlot: "Create on track",
    todayMarker: "Today marker",
    weekends: "Non-working days",
    reorder: "Reorder rows",

    create: "Create schedule",

    topLevel: "Top level",

    start: "Start",
    end: "End (exclusive)",

    cancelled: "Cancelled",
  },
  ko: {
    ...ganttNavWords.ko,
    ...ganttDialogWords.ko,
    zoomControl: "확대·축소 조작",
    hints: "일정 추가 위치 표시",
    infinite: "인접 기간 스크롤",
    inside: "막대 안에 이름 표시",
    outside: "막대 옆에 이름 표시",
    auto: "막대 이름 위치 자동",
    vertical: "세로 격자선",
    both: "가로·세로 격자선",
    none: "격자선 숨기기",
    reset: "보기 옵션 초기화",

    treeWidth: "작업 목록 너비",
    settings: "시간축",
    summary: "요약 진행률",
    dependencies: "의존선",
    baseline: "계획 기간",
    early: "계획보다 빠름",
    late: "계획보다 늦음",
    "on-time": "계획대로",
    indicators: "화면 밖 일정 표시",
    labels: "막대 이름",
    grid: "격자선",
    pan: "가로 스크롤",
    move: "끌어서 이동",
    resize: "끌어서 기간 조절",
    createSlot: "행에서 일정 추가",
    todayMarker: "오늘 표시",
    weekends: "휴무일 표시",
    reorder: "행 순서 변경",

    create: "일정 추가",

    topLevel: "최상위",

    start: "시작",
    end: "끝 (미포함)",

    cancelled: "취소됨",
  },
};
