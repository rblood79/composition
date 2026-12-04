import { ganttNavWords } from "./ganttNavLabels";

/** 편집 가능한 대화상자 원본에 저장하는 기본 문구. */
export const ganttDialogWords = {
  en: {
    addTask: ganttNavWords.en.addTask,
    title: ganttNavWords.en.title,
    resource: "Resource",
    parentTask: "Parent task",
    taskFailed:
      "Could not add the task. Check the parent and the writable fields.",
    remove: "Delete schedule",
    edit: "Edit task",
    color: "Color",
    date: "Date",
    period: "Task period",
    addEnd: "Add end date",
    removeEnd: "Remove end date",
    progress: "Progress (%)",
    save: "Save",
    close: "Close",
    failed:
      "Could not save the task. Check the period and the writable fields.",
  },
  ko: {
    addTask: ganttNavWords.ko.addTask,
    title: ganttNavWords.ko.title,
    resource: "리소스",
    parentTask: "상위 작업",
    taskFailed:
      "작업을 추가할 수 없습니다. 상위 작업과 쓰기 가능한 필드를 확인하세요.",
    remove: "일정 삭제",
    edit: "작업 편집",
    color: "색상",
    date: "날짜",
    period: "작업 기간",
    addEnd: "종료일 추가",
    removeEnd: "종료일 제거",
    progress: "진행률 (%)",
    save: "저장",
    close: "닫기",
    failed: "작업을 저장할 수 없습니다. 기간과 필드의 편집 권한을 확인하세요.",
  },
};

const korean: Record<string, string> = {
  gray: "회색",
  accent: "강조",
  informative: "정보",
  neutral: "중립",
  positive: "긍정",
  notice: "주의",
  negative: "부정",
  red: "빨강",
  orange: "주황",
  yellow: "노랑",
  green: "초록",
  blue: "파랑",
  purple: "보라",
  indigo: "남색",
  cyan: "시안",
  pink: "분홍",
  turquoise: "청록",
  fuchsia: "푸시아",
  magenta: "마젠타",
  chartreuse: "연두",
  celery: "셀러리",
  seafoam: "민트",
  brown: "갈색",
  cinnamon: "계피색",
  silver: "은색",
};
export const colorNames = { ko: korean, en: {} as Record<string, string> };
