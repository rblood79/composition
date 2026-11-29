import type { LibraryDefinition, LibraryTemplateNode } from "./types";

/** Gantt is an authored Table. The date columns and timeline column remain independently editable. */
const root = "lib:template:component-gantt" as const;
const id = (part: string) => (part ? (`${root}__${part}` as const) : root);
export const GANTT_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-gantt",
  name: "Gantt",
  mode: "composite",
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId: root,
};
const columns = [
  ["task", "Task", 160],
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
export const GANTT_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    ...part("", "Table", { selectionMode: "none" }, ["header", "body"]),
    visual: { width: 720, height: 320 },
  },
  {
    ...part(
      "header",
      "TableHeader",
      {},
      columns.map(([key]) => "col-" + key),
    ),
    slot: { name: "Columns", required: false },
  },
  ...columns.map(([key, label, width]) =>
    part("col-" + key, "Column", {
      children: label,
      width,
      ...(key === "task" ? { isRowHeader: true, defaultPinned: "start" } : {}),
      ...(key === "timeline"
        ? {
            columnKind: "timeline",
            axisScale: "day",
            axisStart: "2026-11-22",
            axisEnd: "2026-11-29",
          }
        : {}),
    }),
  ),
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
