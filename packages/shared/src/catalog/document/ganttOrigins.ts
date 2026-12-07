import {
  ganttDialogParts,
  ganttEditorId,
  ganttEditorTemplate,
  ganttEditorSlot,
} from "./ganttDialogOrigins";
import {
  GANTT_ID,
  GANTT_NAV_TEMPLATE,
  GANTT_ROOT_TEMPLATE,
  GANTT_TABLE_ID,
  GANTT_TABLE_TEMPLATE,
} from "./ganttIdentity";
export {
  GANTT_ID,
  GANTT_NAV_TEMPLATE,
  GANTT_ROOT_TEMPLATE,
  GANTT_TABLE_ID,
  GANTT_TABLE_TEMPLATE,
} from "./ganttIdentity";
import { ganttNavWords } from "./ganttNavLabels";
import { TABLE_TIMELINE_SCALES } from "../runtime/tableState";
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

/** The Table part keeps its id: bindings, virtual windows and saved edits address its rows. */
const root = GANTT_TABLE_TEMPLATE;
const headerHeight = 2 * 32;
const id = (part: string) => (part ? (`${root}__${part}` as const) : root);
/**
 * ADR-334 — one origin: `Gantt` (type) > Toolbar + Table (+ the task editor). Its parts are the
 * template's positions; a placed Gantt owns them (`Parts`). The Toolbar's controls are linked by
 * RAC `slot`, not by their template ids.
 */
export const GANTT_DEFINITION: LibraryDefinition = {
  id: GANTT_ID,
  name: "Gantt",
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId: GANTT_ROOT_TEMPLATE,
};

/** The Gantt's Table (named Table — Layers · Code view show the RAC part). */
export const GANTT_TABLE_DEFINITION: LibraryDefinition = {
  ...GANTT_DEFINITION,
  id: GANTT_TABLE_ID,
  name: "Table",
  templateRootId: root,
};

/** The task editor the Gantt root opens (ADR-332 — an origin part of its own). */
export const GANTT_EDITOR_DEFINITION: LibraryDefinition = {
  ...GANTT_DEFINITION,
  id: ganttEditorId,
  name: "Task editor",
  templateRootId: ganttEditorTemplate,
};
const columns = [
  ["task", "Task", 200],
  ["timeline", "Timeline", 560],
  ["start", "Start", 120],
  ["end", "End", 120],
] as const;
// (ADR-335 Phase 3 — the column names in the site's language, as the toolbar's: an untouched header
//  follows it, `localizedProps`.)
const columnKo: Readonly<Record<(typeof columns)[number][0], string>> = {
  task: "작업",
  timeline: "일정",
  start: "시작",
  end: "종료",
};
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
/** The first day of the sample tasks — the origin's Start date. A palette insert moves both to the
 *  day the Gantt is placed (`paletteInsert.ts` `catalogPlacementCommand`). */
export const GANTT_SAMPLE_START = "2026-11-23";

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
type Word = keyof typeof ganttNavWords.en;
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
    props: { ...props, ...(word ? { children: ganttNavWords.en[word] } : {}) },
    ...(word
      ? { localizedProps: { children: { ko: ganttNavWords.ko[word] } } }
      : {}),
    visual: {},
  };
}
// (2026-12-04 — S2 `Toolbar` = `ActionButtonGroup`: the toolbar's buttons are ActionButtons, so the
//  Gantt's size · density · quiet · static color · disabled reach them through the group context,
//  as in the palette Toolbar. ADR-334: each control is a RAC `slot` of the Gantt's ButtonContext —
//  moved or removed, the others keep working.)
function navButton(
  key: string,
  slot: string,
  icon?: string,
  word?: Word,
  extra: LibraryTemplateNode["props"] = {},
): LibraryTemplateNode {
  return {
    ...navPart(key, "origin-component-actionbutton", [], {
      slot,
      icon: icon ?? "",
      label: word ? ganttNavWords.en[word] : "",
      ...extra,
    }),
    ...(word
      ? { localizedProps: { label: { ko: ganttNavWords.ko[word] } } }
      : {}),
  };
}
const navParts: LibraryTemplateNode[] = [
  navButton("today", "today", undefined, "today"),
  {
    ...navPart("scale", "type-Select", ["scale-button", "scale-popover"], {
      slot: "scale",
      placeholder: "Time scale",
    }),
    // (Its name — the placeholder RAC names the trigger by — in the site's language, ADR-335 Phase 3:
    //  the Builder's 「Time scale」 field is 「척도」 too.)
    localizedProps: { placeholder: { ko: "척도" } },
    // (As wide as the scale's name at the Gantt's size, at least 90 — the toolbar does not move
    //  between the short names at M. Fit content reads the value text's width since 2026-12-04.)
    visual: { width: "fit-content", minWidth: 90 },
  },
  // (The Select takes the Gantt's size — the resolver's `applyOwnerSize` — and gives it to its
  //  trigger and list.)
  navPart("scale-button", "type-Button", ["scale-value", "scale-chevron"], {
    variant: "secondary",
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
  // CalendarMonth > previous + CalendarHeading + next` — the Calendar rule's bold heading. The
  // heading is the Gantt's `title` slot (its period); there is no date popover. The previous ·
  // next buttons are S2 `CalendarButton`s — quiet icon-only ActionButtons — and take the Gantt's
  // size (사용자 요청 2026-12-04). A set heading width keeps the next button in place while the month
  // name changes; the header is as wide as its parts.
  {
    ...navPart("period-header", "type-CalendarHeader", ["period-month"]),
    visual: { width: "fit-content" },
    layout: { flexShrink: "0" },
  },
  navPart("period-month", "type-CalendarMonth", ["prev", "period", "next"]),
  navButton("prev", "previous", "chevron-left", undefined, { isQuiet: true }),
  navButton("next", "next", "chevron-right", undefined, { isQuiet: true }),
  {
    ...navPart("period", "type-CalendarHeading", [], { slot: "title" }),
    visual: { width: 128 },
    layout: { flexShrink: "0" },
  },
  // (−/+ = S2 icon-only ActionButtons: the size's square — 7px on each side at M (32 − 18 glyph),
  //  사용자 요청 2026-12-04. An authored 7px held them at 30px under S — 사용자 보고 2026-12-04.)
  navButton("minus", "zoomOut", "minus"),
  navButton("plus", "zoomIn", "plus"),
  navButton("addTask", "addTask", undefined, "addTask"),
];
const GANTT_ROOT_PARTS = [
  {
    id: GANTT_ROOT_TEMPLATE,
    definitionId: "lib:definition:type-Gantt",
    props: { defaultScale: "week", defaultDate: GANTT_SAMPLE_START },
    // (User decision 2026-12-03: a placed Gantt spans its parent and is as tall as its toolbar and
    //  Table — every task row, the Table not scrolling inside a fixed height.)
    visual: { width: "100%", height: "fit-content" },
    children: [
      GANTT_NAV_TEMPLATE,
      `${GANTT_ROOT_TEMPLATE}__table`,
      ganttEditorSlot.id,
    ],
    slot: { name: "Parts", required: false },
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
      "create",
    ].map(navId),
    props: { orientation: "horizontal" },
    // (The Toolbar rule lays it out — flex · centre · S2 group gap, its orientation · density blocks.
    //  No width: the Gantt stretches a horizontal toolbar; a vertical one stands at its start.)
    layout: { flexShrink: "0" },
    visual: { height: "fit-content" },
  },
  {
    id: `${GANTT_ROOT_TEMPLATE}__table`,
    definitionId: GANTT_TABLE_ID,
    children: [],
    props: {},
    // Grow · shrink from the Table's own height (basis auto), not from 0: a set Gantt height is
    // filled, a Fit content Gantt is as tall as the Table's content. A 0 basis collapsed the Table
    // (`overflow: auto` — no content minimum) to its min-height in a Fit content Gantt.
    visual: { width: "100%", height: "100%" },
    layout: { flexGrow: "1", flexShrink: "1" },
    // (A Gantt's rows are virtual — the owned Table keeps it, ADR-323 사용자 결정.)
    rowDisplay: { mode: "virtual" },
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
  ...GANTT_ROOT_PARTS,
  ...navParts,
  ...ganttDialogParts,
  ganttEditorSlot,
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
    // (A data column is the Table's Column origin — its name Text and menu mark, as the palette
    //  Table's: a column that resizes · hides has S2's column menu. The time axis is a bare Column.)
    ...part("col-" + key, "Column", {
      children: label,
      ...(key === "timeline" ? {} : { width }),
      ...(key === "start" || key === "end"
        ? { defaultHidden: true, allowsHiding: true }
        : {}),
      // (The task list's width is the Table's column resize — RAC `ColumnResizer`, S2
      //  `allowsResizing`: its start is the Gantt root's 「List width」, its least that field's.)
      ...(key === "task"
        ? {
            isRowHeader: true,
            defaultPinned: "start",
            allowsResizing: true,
            minWidth: 120,
          }
        : {}),
      ...(key === "timeline" ? { columnKind: "timeline" } : {}),
    }),
    localizedProps: { children: { ko: columnKo[key] } },
    ...(key === "timeline"
      ? {}
      : {
          definitionId: "lib:definition:origin-component-table-column" as const,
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
