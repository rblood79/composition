import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setDataEntries } from "../../../../../../packages/shared/src/catalog/commands/data";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogTimelineSourceOf } from "../../../../../../packages/shared/src/catalog/resolution/tableTimelineSource";
import { eventCalendarScene } from "../../../../../../packages/shared/src/catalog/runtime/eventCalendarScene";
import type { EventCalendarSource } from "../../../../../../packages/shared/src/catalog/runtime/eventCalendarSource";
import { catalogBindingRef } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { openWorkspace } from "./support/sampleWorldHarness";

/**
 * A schedule's resource on the Canvas: grouped by the stored value, named by what a display place
 * shows (a reference's target title, a choice's label). It showed the stored key — a person's number.
 */
const BODY = "project:node:home-body" as NodeId;
const NODE = "project:node:schedule" as NodeId;
const PEOPLE = [
  { no: "E-1", name: "Mina" },
  { no: "E-2", name: "Joon" },
  { no: "E-3", name: "Mina" },
  { no: "E-4", name: "" },
];
const REFERENCE = {
  type: "reference",
  reference: { collectionId: "people", keyField: "p-id", constraints: {} },
};
const CHOICE = {
  type: "string",
  options: [
    { value: "a", label: "Line A" },
    { value: "b", label: "Line B" },
  ],
};
/** [what, the field, stored values, the groups' names in order] */
const CASES: [string, object, unknown[], string[]][] = [
  [
    "a reference's target title",
    REFERENCE,
    ["E-2", "E-1", "E-2"],
    ["Joon", "Mina"],
  ],
  [
    "two people of one name stay apart",
    REFERENCE,
    ["E-1", "E-3"],
    ["Mina", "Mina"],
  ],
  [
    "a target with no title · no row keeps its key",
    REFERENCE,
    ["E-4", "E-9"],
    ["E-4", "E-9"],
  ],
  ["a choice's label", CHOICE, ["b", "a", "b"], ["Line B", "Line A"]],
  [
    "plain text",
    { type: "string" },
    ["Room 1", "Room 2"],
    ["Room 1", "Room 2"],
  ],
];

async function open(
  type: "Gantt" | "EventCalendar",
  field: object,
  values: unknown[],
) {
  const workspace = await openWorkspace("schedule-resource", { rows: true });
  const people = (rows: object[]) => ({
    kind: "collection",
    id: "data:collection:people",
    name: "People",
    keyField: "p-id",
    titleField: "p-name",
    schema: [
      { id: "p-id", key: "no", type: "string" },
      { id: "p-name", key: "name", type: "string" },
    ],
    mockData: rows,
    useMockData: true,
  });
  const put = (...puts: object[]) =>
    workspace.execute(setDataEntries({ puts: puts as never }));
  put(people(PEOPLE), {
    kind: "collection",
    id: "data:collection:jobs",
    name: "Jobs",
    keyField: "f-id",
    schema: [
      { id: "f-id", key: "id", type: "string" },
      { id: "f-title", key: "title", type: "string" },
      { id: "f-start", key: "start", type: "date" },
      { id: "f-end", key: "end", type: "date" },
      { id: "f-who", key: "who", ...field },
    ],
    mockData: values.map((who, at) => ({
      id: `j${at}`,
      title: `Job ${at}`,
      start: "2026-11-23T09:00:00Z",
      end: "2026-11-23T10:00:00Z",
      who,
    })),
    useMockData: true,
  });
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: NODE,
          definitionId: catalogPaletteDefinitionId(
            workspace.runtime.graph.library,
            type,
          ),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [NODE],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: NODE }],
      props: { defaultDate: { kind: "set", value: "2026-11-23" } },
    }),
  );
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: NODE }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "jobs",
        name: "Jobs",
        fieldMap: {
          title: "f-title",
          start: "f-start",
          end: "f-end",
          resource: "f-who",
        },
      })!,
    ),
  );
  const records = () => [...workspace.root.canvasInputs.values()];
  /** Each group: [its stored value, its name]. */
  const groups = (): [unknown, string][] => {
    if (type === "Gantt") {
      const source = records()
        .map((record) => catalogTimelineSourceOf(record.props))
        .find(Boolean)!;
      return source.rows.map((row) => [row.resource, row.title]);
    }
    const view = records()
      .map((record) => record.derivedProps?._eventCalendarView)
      .find((value) => typeof value === "string") as string;
    const source = JSON.parse(view) as EventCalendarSource;
    const scene = eventCalendarScene({
      ...source,
      view: "resource",
    }) as unknown as {
      timeGrid: { columns: { resource?: string; label: string }[] };
    };
    return scene.timeGrid.columns.map(({ resource, label }) => [
      resource,
      label,
    ]);
  };
  return { groups, put, people };
}

describe.each(["Gantt", "EventCalendar"] as const)("%s resources", (type) => {
  it.each(CASES)("%s", async (_, field, values, names) => {
    const { groups } = await open(type, field, values);
    expect(groups()).toEqual(
      [...new Set(values)].map((value, at) => [value, names[at]]),
    );
  });

  it("follows the target's new name", async () => {
    const { groups, put, people } = await open(type, REFERENCE, ["E-2"]);
    put(people([{ no: "E-2", name: "Joon Park" }]));
    expect(groups()).toEqual([["E-2", "Joon Park"]]);
  });
});
