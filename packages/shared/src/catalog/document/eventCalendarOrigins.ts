import { EVENT_DAY_LIST_DEFINITION } from "./dialogIdentity";
import { eventEditorDefinition, eventEditorParts } from "./eventEditorOrigins";
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const root = "lib:template:component-eventcalendar" as const;
const id = (name: string) => `${root}__${name}` as const;

export const EVENT_CALENDAR_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-eventcalendar",
  name: "EventCalendar",
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId: root,
};

export const eventDayListDefinition: LibraryDefinition = {
  ...EVENT_CALENDAR_DEFINITION,
  id: EVENT_DAY_LIST_DEFINITION,
  name: "Day events",
  templateRootId: id("day-list-popover"),
};

function part(
  name: string,
  definitionId: LibraryTemplateNode["definitionId"],
  props: LibraryTemplateNode["props"],
  children: string[] = [],
  localizedProps?: LibraryTemplateNode["localizedProps"],
): LibraryTemplateNode {
  return {
    id: id(name),
    definitionId,
    props,
    visual: {},
    children: children.map(id),
    ...(localizedProps ? { localizedProps } : {}),
  };
}

// (The period Select's items — a view's period. A list and 「Resources」 are their own toggles: a
//  different kind of choice than the period, 사용자 결정 2026-12-08.)
const views = [
  ["month", "Month", "월"],
  ["week", "Week", "주"],
  ["day", "Day", "일"],
  ["days", "Several days", "여러 날"],
] as const;
const displays = [
  ["grid", "Calendar", "달력"],
  ["list", "List", "목록"],
] as const;

export const EVENT_CALENDAR_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: root,
    definitionId: "lib:definition:type-EventCalendar",
    children: ["header", "view", "event", "event-dialog", "day-list"].map(id),
    slot: { name: "Events", required: false },
    props: { defaultDate: "2026-11-23", size: "M" },
    layout: { maxWidth: "100%" },
    visual: { width: 880 },
  },
  {
    // 머리줄 순서 (ReUI Event Calendar 대조 2026-12-03): 오늘 · 기간 (이전 · 제목 · 다음) — 끝에 보기
    // 선택과 「일정 만들기」. 머리줄은 Gantt 탐색 도구와 같은 RAC `Toolbar` (S2 `ActionButtonGroup`) 이고
    // 버튼은 ActionButton, 보기는 Gantt 의 척도와 같은 Select, 기간은 Gantt 와 같은 Calendar 머리
    // (사용자 지적 · 요청 2026-12-08). 배치 · 간격은 Toolbar rule, 크기는 Toolbar 의 것 — 달력 root 에
    // Size 를 쓰면 그 값 (resolver `scheduleWrittenProp`). 이름은 resolver 가 사이트 언어로 준다
    // (`eventCalendarNavigationProps`).
    ...part(
      "header",
      "lib:definition:type-Toolbar",
      // (No size of its own: the Toolbar's default M — the calendar's — and the Size written on the
      //  calendar root over it. An authored S read S under an M calendar — 사용자 지적 2026-12-08.)
      { orientation: "horizontal" },
      [
        "today",
        "period-header",
        "spacer",
        "views",
        "display",
        "resources",
        "create",
      ],
    ),
    // (가로 Toolbar 는 달력 폭 — spacer 가 보기 선택 · 만들기를 끝으로 민다.)
    visual: { width: "100%" },
    layout: { flexShrink: "0" },
  },
  part(
    "today",
    "lib:definition:origin-component-actionbutton",
    { slot: "today", icon: "", label: "Today" },
    [],
    { label: { ko: "오늘" } },
  ),
  // 기간 = Gantt 와 같은 Calendar 머리 (`CalendarHeader > CalendarMonth > 이전 + CalendarHeading + 다음`):
  // 이전 · 다음은 S2 `CalendarButton` (quiet icon-only ActionButton), 제목은 달력의 `title` slot. 제목의
  // 최소 폭이 달 이름이 바뀌어도 다음 버튼을 제자리에 두고, 주 · 일 보기의 더 긴 범위 제목은 늘어난다.
  {
    ...part("period-header", "lib:definition:type-CalendarHeader", {}, [
      "period-month",
    ]),
    visual: { width: "fit-content" },
    layout: { flexShrink: "0" },
  },
  part("period-month", "lib:definition:type-CalendarMonth", {}, [
    "previous",
    "title",
    "next",
  ]),
  ...(["previous", "next"] as const).map((name) =>
    part(name, "lib:definition:origin-component-actionbutton", {
      slot: name,
      icon: name === "previous" ? "chevron-left" : "chevron-right",
      label: "",
      isQuiet: true,
    }),
  ),
  {
    ...part("title", "lib:definition:type-CalendarHeading", { slot: "title" }),
    visual: { minWidth: 128 },
    layout: { flexShrink: "0" },
  },
  part(
    "create",
    "lib:definition:origin-component-actionbutton",
    { slot: "create", icon: "plus", label: "Create event" },
    [],
    { label: { ko: "일정 만들기" } },
  ),
  {
    ...part("spacer", "lib:definition:type-frame", {}),
    layout: { flexGrow: "1", flexShrink: "1", flexBasis: "0px" },
  },
  // 기간 = Gantt 의 척도와 같은 Select (사용자 요청 2026-12-08), 표시 (달력 · 목록) 와 「자원별」 은 따로
  // 전환한다 — 기간과 성격이 다른 선택 (사용자 결정 2026-12-08). 달력은 셋을 합쳐 보기 하나로 읽는다
  // (`eventCalendarSelectedView`).
  {
    ...part(
      "views",
      "lib:definition:type-Select",
      { slot: "view", placeholder: "View", value: "month" },
      ["views-button", "views-popover"],
      { placeholder: { ko: "보기" } },
    ),
    visual: { width: "fit-content", minWidth: 90 },
  },
  part("views-button", "lib:definition:type-Button", { variant: "secondary" }, [
    "views-value",
    "views-chevron",
  ]),
  part("views-value", "lib:definition:type-SelectValue", {}),
  part("views-chevron", "lib:definition:type-Icon", {
    iconName: "chevron-down",
    size: "XS",
  }),
  part("views-popover", "lib:definition:type-Popover", {}, ["views-list"]),
  part(
    "views-list",
    "lib:definition:type-ListBox",
    {},
    views.map(([key]) => key),
  ),
  ...views.map(([key, label, ko]) =>
    part(
      key,
      "lib:definition:type-ListBoxItem",
      { id: key, children: label },
      [],
      { children: { ko } },
    ),
  ),
  part(
    "display",
    "lib:definition:type-ToggleButtonGroup",
    {
      slot: "display",
      selectionMode: "single",
      disallowEmptySelection: true,
      defaultSelectedKeys: ["grid"],
    },
    displays.map(([key]) => "display-" + key),
  ),
  ...displays.map(([key, label, ko]) =>
    part(
      "display-" + key,
      "lib:definition:origin-component-togglebutton",
      { id: key, label },
      [],
      { label: { ko } },
    ),
  ),
  // (「자원별」 — a day's time grid split by resource: the calendar enables it in Day's grid only.)
  part(
    "resources",
    "lib:definition:origin-component-togglebutton",
    { slot: "resources", label: "Resources" },
    [],
    { label: { ko: "자원별" } },
  ),
  {
    ...part("view", "lib:definition:type-EventCalendarView", {}),
    visual: { width: "100%", height: 640, overflow: "auto" },
  },
  part(
    "event",
    "lib:definition:type-EventCalendarEvent",
    {
      id: "kickoff",
      label: "Project kickoff",
      start: "2026-11-23",
      end: "2026-11-25",
    },
    [],
    { label: { ko: "프로젝트 시작" } },
  ),
  {
    ...part(
      "event-dialog",
      eventEditorDefinition.id as LibraryTemplateNode["definitionId"],
      {},
    ),
    fixedPart: true,
  },
  { ...part("day-list", eventDayListDefinition.id, {}), fixedPart: true },
  {
    ...part(
      "day-list-popover",
      "lib:definition:type-Popover",
      { placement: "bottom start" },
      ["day-list-dialog"],
    ),
    fixedPart: true,
  },
  {
    ...part("day-list-dialog", "lib:definition:type-Dialog", {}, [
      "day-list-events",
    ]),
    visual: { minWidth: 320 },
    fixedPart: true,
  },
  {
    ...part("day-list-events", "lib:definition:type-GridList", {}),
    fixedPart: true,
  },
  ...eventEditorParts,
];
