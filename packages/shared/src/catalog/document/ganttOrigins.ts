import {
  GANTT_GROUP_ID,
  GANTT_VIEW_ID,
  GANTT_NAV_ID,
  GANTT_GROUP_TEMPLATE,
  GANTT_NAV_TEMPLATE,
} from "./ganttIdentity";
export {
  GANTT_GROUP_ID,
  GANTT_VIEW_ID,
  GANTT_NAV_ID,
  GANTT_GROUP_TEMPLATE,
  GANTT_NAV_TEMPLATE,
  ganttNavPart,
} from "./ganttIdentity";
import { ganttWords } from "./ganttLabels";
import { GANTT_FEATURES, TABLE_TIMELINE_SCALES } from "../runtime/tableState";
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

/** Keep the original table identity for bindings, virtual windows and saved edits. */
const root = "lib:template:component-gantt" as const;
const headerHeight = 2 * 32;
const id = (part: string) => (part ? (`${root}__${part}` as const) : root);
export const GANTT_DEFINITION: LibraryDefinition = {
  id: GANTT_VIEW_ID,
  name: "GanttView",
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId: root,
};

export const GANTT_GROUP_DEFINITIONS: readonly LibraryDefinition[] = [
  {
    ...GANTT_DEFINITION,
    id: GANTT_GROUP_ID,
    name: "Gantt",
    templateRootId: GANTT_GROUP_TEMPLATE,
  },
  {
    ...GANTT_DEFINITION,
    id: GANTT_NAV_ID,
    name: "GanttNav",
    templateRootId: GANTT_NAV_TEMPLATE,
  },
];
const columns = [
  ["task", "Task", 200],
  ["timeline", "Timeline", 560],
  ["start", "Start", 120],
  ["end", "End", 120],
] as const;
interface SampleTask {
  key: string;
  title: string;
  start?: string;
  end?: string;
  progress?: number;
  children?: SampleTask[];
}
const sample: SampleTask[] = [
  {
    key: "planning",
    title: "Planning",
    children: [
      {
        key: "brief",
        title: "Project brief",
        start: "2026-11-23",
        end: "2026-11-25",
        progress: 60,
      },
      {
        key: "scope",
        title: "Scope review",
        start: "2026-11-25",
        end: "2026-11-26",
        progress: 0,
      },
    ],
  },
  {
    key: "design",
    title: "Design",
    children: [
      {
        key: "wireframes",
        title: "Wireframes",
        start: "2026-11-24",
        end: "2026-11-26",
        progress: 40,
      },
      {
        key: "visual-design",
        title: "Visual design",
        start: "2026-11-26",
        end: "2026-11-28",
      },
    ],
  },
  { key: "review", title: "Review", start: "2026-11-26", end: "2026-11-26" },
];
function part(
  key: string,
  type: string,
  props: LibraryTemplateNode["props"],
  children: string[] = [],
): LibraryTemplateNode {
  return {
    id: id(key),
    definitionId: `lib:definition:type-${type}`,
    props,
    children: children.map(id),
    visual: {},
  };
}
type Word = keyof typeof ganttWords.en;
const navId = (key: string) => `${GANTT_NAV_TEMPLATE}__${key}` as const;
function navPart(
  key: string,
  type: string,
  children: string[] = [],
  props: LibraryTemplateNode["props"] = {},
  word?: Word,
): LibraryTemplateNode {
  return {
    id: navId(key),
    definitionId: `lib:definition:${type}`,
    children: children.map(navId),
    props: { ...props, ...(word ? { children: ganttWords.en[word] } : {}) },
    ...(word
      ? { localizedProps: { children: { ko: ganttWords.ko[word] } } }
      : {}),
    visual: {},
  };
}
function navButton(
  key: string,
  icon?: string,
  word?: Word,
): LibraryTemplateNode {
  return {
    ...navPart(key, "origin-component-button", [], {
      variant: "secondary",
      size: "S",
      icon: icon ?? "",
      label: word ? ganttWords.en[word] : "",
    }),
    ...(word ? { localizedProps: { label: { ko: ganttWords.ko[word] } } } : {}),
  };
}
const settings: [string, Word][] = [
  ...(
    [
      ...TABLE_TIMELINE_SCALES,
      "plus",
      "minus",
      "today",
      "prev",
      "next",
      "inside",
      "outside",
      "auto",
      "vertical",
      "both",
      "none",
      "reset",
    ] as const
  ).map((key): [string, Word] => [key, key]),
  ...GANTT_FEATURES.filter((key) => key !== "grid").map(
    (key): [string, Word] => [
      "toggle-" + key,
      key === "create" ? "createSlot" : key === "today" ? "todayMarker" : key,
    ],
  ),
];
const navParts: LibraryTemplateNode[] = [
  navButton("today", undefined, "today"),
  {
    ...navPart("scale", "type-Select", ["scale-button", "scale-popover"], {
      placeholder: "Time scale",
      defaultValue: "week",
      size: "S",
    }),
    visual: { width: 90 },
  },
  navPart("scale-button", "type-Button", ["scale-value", "scale-chevron"], {
    variant: "secondary",
    size: "S",
  }),
  navPart("scale-value", "type-SelectValue"),
  navPart("scale-chevron", "type-Icon", [], {
    iconName: "chevron-down",
    size: "XS",
  }),
  navPart("scale-popover", "type-Popover", ["scales"]),
  navPart(
    "scales",
    "type-ListBox",
    TABLE_TIMELINE_SCALES.map((key) => "scale-" + key),
  ),
  ...TABLE_TIMELINE_SCALES.map((key) =>
    navPart("scale-" + key, "type-ListBoxItem", [], { id: key }, key),
  ),
  // The period is a Calendar's header as it stands (사용자 결정 2026-12-03): `CalendarHeader >
  // CalendarMonth > Button[previous] + CalendarHeading + Button[next]` — the Calendar rule's nav
  // squares and bold heading. The heading shows the Gantt's period (`projectGanttNav`); there is
  // no date popover. A set width keeps the next Button in place while the month name changes.
  {
    ...navPart("period-header", "type-CalendarHeader", ["period-month"]),
    visual: { width: 200 },
    layout: { flexShrink: "0" },
  },
  navPart("period-month", "type-CalendarMonth", ["prev", "period", "next"]),
  ...(
    [
      ["prev", "previous", "chevron-left"],
      ["next", "next", "chevron-right"],
    ] as const
  ).flatMap(([key, slot, iconName]) => [
    navPart(key, "type-Button", [key + "-icon"], { slot, children: "" }),
    navPart(key + "-icon", "type-Icon", [], { iconName, size: "XS" }),
  ]),
  navPart("period", "type-CalendarHeading"),
  navButton("minus", "minus"),
  navButton("plus", "plus"),
  navPart("settings-trigger", "type-MenuTrigger", [
    "settings",
    "settings-popover",
  ]),
  navButton("settings", "ellipsis"),
  navPart("settings-popover", "type-Popover", ["menu"]),
  navPart(
    "menu",
    "type-Menu",
    settings.map(([key]) => "option-" + key),
  ),
  ...settings.flatMap(([key, word]) => [
    navPart("option-" + key, "type-MenuItem", ["option-text-" + key], {
      id: key,
    }),
    navPart("option-text-" + key, "text", [], { slot: "label" }, word),
  ]),
  navButton("create", "calendar-plus"),
  navButton("addTask", undefined, "addTask"),
];
export const GANTT_GROUP_PARTS = [
  {
    id: GANTT_GROUP_TEMPLATE,
    definitionId: "lib:definition:type-Group",
    props: {},
    // (User decision 2026-12-03: a placed Gantt spans its parent and is as tall as its toolbar and
    //  Table — every task row, the Table not scrolling inside a fixed height.)
    visual: { width: "100%", height: "fit-content" },
    layout: { display: "flex", flexDirection: "column", alignItems: "stretch" },
    children: [`${GANTT_GROUP_TEMPLATE}__nav`, `${GANTT_GROUP_TEMPLATE}__view`],
    slot: { name: "Parts", required: false },
  },
  {
    id: `${GANTT_GROUP_TEMPLATE}__nav`,
    definitionId: GANTT_NAV_ID,
    children: [],
    props: {},
    visual: {},
  },
  {
    id: GANTT_NAV_TEMPLATE,
    definitionId: "lib:definition:type-Toolbar",
    children: [
      "today",
      "scale",
      "period-header",
      "minus",
      "plus",
      "settings-trigger",
      "create",
      "addTask",
    ].map(navId),
    props: { orientation: "horizontal" },
    layout: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      flexShrink: "0",
    },
    visual: { width: "100%", height: "fit-content", gap: 4 },
  },
  {
    id: `${GANTT_GROUP_TEMPLATE}__view`,
    definitionId: GANTT_VIEW_ID,
    children: [],
    props: {},
    // Grow · shrink from the Table's own height (basis auto), not from 0: a set group height is
    // filled, a Fit content group is as tall as the Table's content. A 0 basis collapsed the Table
    // (`overflow: auto` — no content minimum) to its min-height in a Fit content group.
    visual: { width: "100%", height: "100%" },
    layout: { flexGrow: "1", flexShrink: "1" },
  },
] as const satisfies readonly LibraryTemplateNode[];

function selectionCheckbox(key: string): LibraryTemplateNode {
  return {
    ...part(key, "Checkbox", { slot: "selection", children: "" }),
    definitionId: "lib:definition:origin-component-checkbox",
  };
}

function taskTemplates(task: SampleTask): LibraryTemplateNode[] {
  const {
    key,
    title,
    start = "",
    end = "",
    progress = 0,
    children = [],
  } = task;
  return [
    part(key, "Row", { id: key }, [
      key + "-selection",
      ...columns.map(([col]) => key + "-" + col),
      ...children.map((child) => child.key),
    ]),
    part(key + "-selection", "Cell", {}, [key + "-checkbox"]),
    selectionCheckbox(key + "-checkbox"),
    ...columns.map(([col]) =>
      part(key + "-" + col, "Cell", {
        children: { task: title, start, end, timeline: String(progress) }[col],
      }),
    ),
    ...children.flatMap(taskTemplates),
  ];
}

export const GANTT_TEMPLATES: readonly LibraryTemplateNode[] = [
  ...GANTT_GROUP_PARTS,
  ...navParts,
  {
    ...part("", "Table", { selectionMode: "none" }, [
      "header",
      "body",
      "empty-state",
    ]),
    // (The Gantt's own default — its parent's width, as tall as its rows: user decision 2026-12-03.)
    visual: { width: "100%", height: "fit-content" },
  },
  // The collection's empty state (catalog-subparts.md — every collection origin holds one, the
  // Table's after its TableBody; user decision 2026-12-03 for the Gantt).
  {
    id: id("empty-state"),
    definitionId: "lib:definition:origin-component-illustratedmessage",
    children: [],
    props: {},
    visual: {},
    layout: {
      marginTop: "40px",
      marginRight: "auto",
      marginBottom: "40px",
      marginLeft: "auto",
    },
    descendantPatches: [
      {
        templatePath: [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration",
        ],
        props: { iconName: "folder-open" },
      },
    ],
  } as LibraryTemplateNode,
  {
    ...part("header", "TableHeader", {}, [
      "col-selection",
      ...columns.map(([key]) => "col-" + key),
    ]),
    visual: { height: headerHeight },
    slot: { name: "Columns", required: false },
  },
  part("col-selection", "Column", {}, ["select-all"]),
  selectionCheckbox("select-all"),
  ...columns.map(([key, label, width]) => ({
    ...part("col-" + key, "Column", {
      children: label,
      ...(key === "timeline" ? {} : { width }),
      ...(key === "start" || key === "end"
        ? { defaultHidden: true, allowsHiding: true }
        : {}),
      ...(key === "task" ? { isRowHeader: true, defaultPinned: "start" } : {}),
      ...(key === "timeline"
        ? {
            columnKind: "timeline",
            axisScale: "week",
            axisStart: "2026-11-23",
          }
        : {}),
    }),
    visual: { height: headerHeight },
  })),
  {
    ...part(
      "body",
      "TableBody",
      {},
      sample.map((task) => task.key),
    ),
    slot: { name: "Rows", required: false },
  },
  ...sample.flatMap(taskTemplates),
];
/** The preset's leaf Row provides the catalog Row, Cell and selection parts for new tasks. */
export const GANTT_TASK_TEMPLATE = id("review");
