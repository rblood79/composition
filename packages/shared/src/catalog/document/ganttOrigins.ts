import { GANTT_METRICS } from "../rule/tableTimeline";
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

/** Keep the original table identity for bindings, virtual windows and saved edits. */
const root = "lib:template:component-gantt" as const;
const id = (part: string) => (part ? (`${root}__${part}` as const) : root);
export const GANTT_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-gantt",
  name: "GanttView",
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId: root,
};
export const GANTT_GROUP_ID = "lib:definition:origin-component-gantt-chart";
export const GANTT_VIEW_ID = GANTT_DEFINITION.id;
export const GANTT_NAV_ID = "lib:definition:gantt-nav";
export const GANTT_GROUP_TEMPLATE = "lib:template:component-gantt-chart";
export const GANTT_NAV_TEMPLATE = "lib:template:gantt-nav";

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
  ["start", "Start", 120],
  ["end", "End", 120],
  ["timeline", "Timeline", 560],
] as const;
const sample = [
  ["planning", "Planning", "2026-11-23", "2026-11-26", 40],
  ["review", "Review", "2026-11-26", "2026-11-26", 0],
] as const;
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
export const GANTT_GROUP_PARTS = [
  {
    id: GANTT_GROUP_TEMPLATE,
    definitionId: "lib:definition:type-Group",
    props: {},
    visual: { width: 720, height: 320 },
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
    children: [],
    props: { orientation: "horizontal" },
    layout: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      flexShrink: "0",
    },
    visual: { width: "100%", height: 32, gap: GANTT_METRICS.navGap },
  },
  {
    id: `${GANTT_GROUP_TEMPLATE}__view`,
    definitionId: GANTT_VIEW_ID,
    children: [],
    props: {},
    visual: { width: "100%", height: "100%" },
    layout: { flexGrow: "1", flexShrink: "1", flexBasis: "0px" },
  },
] as const satisfies readonly LibraryTemplateNode[];

export const GANTT_TEMPLATES: readonly LibraryTemplateNode[] = [
  ...GANTT_GROUP_PARTS,
  {
    ...part("", "Table", { selectionMode: "multiple" }, ["header", "body"]),
    visual: { width: 720, height: 320 },
  },
  {
    ...part(
      "header",
      "TableHeader",
      {},
      columns.map(([key]) => "col-" + key),
    ),
    visual: { height: 40 },
    slot: { name: "Columns", required: false },
  },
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
    visual: { height: 40 },
  })),
  {
    ...part(
      "body",
      "TableBody",
      {},
      sample.map(([key]) => key),
    ),
    slot: { name: "Rows", required: false },
  },
  ...sample.flatMap(([key, title, start, end, progress]) => [
    part(
      key,
      "Row",
      { id: key },
      columns.map(([col]) => key + "-" + col),
    ),
    ...[title, start, end, String(progress)].map((value, index) =>
      part(key + "-" + columns[index]![0], "Cell", { children: value }),
    ),
  ]),
];
