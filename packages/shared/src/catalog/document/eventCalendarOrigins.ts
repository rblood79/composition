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
    children: ["header", "view", "event"].map(id),
    slot: { name: "Events", required: false },
    props: { defaultDate: "2026-11-23", size: "M" },
    layout: { maxWidth: "100%" },
    visual: { width: 640 },
  },
  {
    ...part("header", "lib:definition:type-frame", {}, [
      "previous",
      "next",
      "today",
      "create",
      "title",
      "views",
    ]),
    visual: { gap: 8 },
    layout: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
    },
  },
  ...(["previous", "next"] as const).flatMap((name) => [
    part(name, "lib:definition:type-Button", { slot: name }, [name + "-icon"]),
    part(name + "-icon", "lib:definition:type-Icon", {
      iconName: name === "previous" ? "chevron-left" : "chevron-right",
      size: "XS",
    }),
  ]),
  part(
    "today",
    "lib:definition:origin-component-button",
    { slot: "today", label: "Today" },
    [],
    { label: { ko: "오늘" } },
  ),
  part(
    "create",
    "lib:definition:origin-component-button",
    { slot: "create", label: "Create event" },
    [],
    { label: { ko: "일정 만들기" } },
  ),
  {
    ...part("title", "lib:definition:heading", { slot: "title" }),
    visual: { width: "fit-content" },
  },
  part(
    "views",
    "lib:definition:type-ToggleButtonGroup",
    {
      slot: "view",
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
      { id: key, label },
      [],
      { label: { ko } },
    ),
  ),
  {
    ...part("view", "lib:definition:type-EventCalendarView", {}),
    visual: { width: "100%", height: 480, overflow: "auto" },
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
];
