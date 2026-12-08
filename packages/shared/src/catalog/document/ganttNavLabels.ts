import { scheduleNavWords } from "./scheduleNav";

/** 원본 툴바와 작성 시점의 작업 이름에 필요한 문구 — 공용 머리줄 문구 (ADR-336) 위에 Gantt 의 것. */
export const ganttNavWords = {
  en: {
    day: scheduleNavWords.en.day,
    week: scheduleNavWords.en.week,
    month: scheduleNavWords.en.month,
    quarter: scheduleNavWords.en.quarter,
    year: scheduleNavWords.en.year,
    plus: "Zoom in",
    minus: "Zoom out",
    today: scheduleNavWords.en.today,
    prev: scheduleNavWords.en.previousPeriod,
    next: scheduleNavWords.en.nextPeriod,
    addTask: "Add task",
    title: "Task",
  },
  ko: {
    day: scheduleNavWords.ko.day,
    week: scheduleNavWords.ko.week,
    month: scheduleNavWords.ko.month,
    quarter: scheduleNavWords.ko.quarter,
    year: scheduleNavWords.ko.year,
    plus: "확대",
    minus: "축소",
    today: scheduleNavWords.ko.today,
    prev: scheduleNavWords.ko.previousPeriod,
    next: scheduleNavWords.ko.nextPeriod,
    addTask: "작업 추가",
    title: "작업",
  },
};
