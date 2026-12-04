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

const views = [
  ["month", "Month", "월"],
  ["week", "Week", "주"],
  ["day", "Day", "일"],
  ["days", "Several days", "여러 날"],
  ["resource", "Resources", "자원별"],
  ["agenda", "Agenda", "일정 목록"],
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
    // 머리줄 순서 (ReUI Event Calendar 대조 2026-12-03): 오늘 · 이전 · 다음 · 기간 제목 — 끝에 보기
    // 전환과 「일정 만들기」. 버튼은 Gantt 탐색 도구와 같은 저장소 패턴 (secondary Button `S`) 이다
    // (사용자 결정 2026-12-03 「우리의 디자인 패턴으로 — 컴포넌트의 일관성」).
    ...part("header", "lib:definition:type-frame", {}, [
      "today",
      "previous",
      "next",
      "title",
      "spacer",
      "views",
      "create",
    ]),
    visual: { gap: 4 },
    layout: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
    },
  },
  ...(["previous", "next"] as const).map((name) =>
    part(name, "lib:definition:origin-component-button", {
      slot: name,
      variant: "secondary",
      size: "S",
      icon: name === "previous" ? "chevron-left" : "chevron-right",
      label: "",
    }),
  ),
  part(
    "today",
    "lib:definition:origin-component-button",
    { slot: "today", variant: "secondary", size: "S", label: "Today" },
    [],
    { label: { ko: "오늘" } },
  ),
  part(
    "create",
    "lib:definition:origin-component-button",
    {
      slot: "create",
      variant: "secondary",
      size: "S",
      icon: "plus",
      label: "Create event",
    },
    [],
    { label: { ko: "일정 만들기" } },
  ),
  {
    ...part("title", "lib:definition:heading", { slot: "title" }),
    visual: { width: "fit-content" },
    layout: { marginLeft: "8px" },
  },
  {
    ...part("spacer", "lib:definition:type-frame", {}),
    layout: { flexGrow: "1", flexShrink: "1", flexBasis: "0px" },
  },
  part(
    "views",
    "lib:definition:type-ToggleButtonGroup",
    {
      slot: "view",
      size: "S",
      selectionMode: "single",
      disallowEmptySelection: true,
      defaultSelectedKeys: ["month"],
    },
    views.map(([key]) => key),
  ),
  ...views.map(([key, label, ko]) =>
    part(
      key,
      "lib:definition:origin-component-togglebutton",
      { id: key, label, size: "S" },
      [],
      { label: { ko } },
    ),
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
