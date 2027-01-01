import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setDataEntries } from "../../../../../../packages/shared/src/catalog/commands/data";
import type {
  DataBindingRef,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
import { CATALOG_TREE_COLUMN_PROP } from "../../../../../../packages/shared/src/catalog/resolution/tableColumns";
import { CATALOG_TREE_CELL_PROP } from "../../../../../../packages/shared/src/catalog/runtime/tableTreeCell";
import { catalogBindingRef } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { catalogTableTotalsCommand } from "../tableTotals";
import { openWorkspace } from "./support/sampleWorldHarness";

/**
 * A tree's cells on the Builder's Canvas against RAC's: the DOM gives every row's cell in the tree
 * Column a button or a blank of its size (`isTreeColumn` — the Column decides, not what the cell
 * holds). A bound Gantt's 「task」 cell names no field of its rows, so its Canvas drew neither; a row
 * without child rows kept no room in a Table either, its name 22px before its siblings'.
 */
const BODY = "project:node:home-body" as NodeId;
const NODE = "project:node:tree" as NodeId;
const COLLECTION = "data:collection:jobs" as DataBindingRef["collectionId"];
const MIXED = {
  j1: undefined,
  j2: "j1",
  j3: undefined,
  j4: "j3",
  j5: undefined,
};
const FLAT = { j1: undefined, j2: undefined, j3: undefined };

interface Case {
  type: "Gantt" | "Table";
  parents: Record<string, string | undefined>;
  /** The binding names the parent field. */
  tree: boolean;
  /** The first data Column hidden: the next one holds the buttons. */
  hideFirst?: boolean;
  /** The first cell holds a sentence, no lone field. */
  sentence?: boolean;
  selects?: boolean;
  totals?: boolean;
}

async function marksOf(one: Case) {
  const workspace = await openWorkspace("tree-cells", { rows: true });
  const graph = workspace.runtime.graph;
  workspace.execute(
    setDataEntries({
      puts: [
        {
          kind: "collection",
          id: COLLECTION,
          name: "Jobs",
          keyField: "f-id",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-name", key: "name", type: "string" },
            { id: "f-type", key: "type", type: "string" },
            { id: "f-start", key: "start", type: "date" },
            { id: "f-end", key: "end", type: "date" },
            {
              id: "f-parent",
              key: "parent",
              type: "string",
              reference: {
                collectionId: "jobs",
                keyField: "f-id",
                hierarchy: { name: "parent", kind: "containment" },
              },
            },
          ],
          mockData: Object.entries(one.parents).map(([id, parent]) => ({
            id,
            name: `Job ${id}`,
            type: "A",
            start: "2026-11-23",
            end: "2026-11-26",
            parent: parent ?? null,
          })),
          useMockData: true,
        } as never,
      ],
    }),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: NODE,
          definitionId: catalogPaletteDefinitionId(graph.library, one.type),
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
    catalogBindingCommand(
      [{ kind: "node", id: NODE }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "jobs",
        name: "Jobs",
        fieldMap: {
          ...(one.type === "Gantt"
            ? { title: "f-name", start: "f-start", end: "f-end" }
            : {}),
          ...(one.tree ? { parentId: "f-parent" } : {}),
        },
      })!,
    ),
  );
  const root = workspace.root;
  const all = (type: string) =>
    [...root.canvasInputs.values()].filter(
      (record) => root.typeOf(record) === type,
    );
  const kids = (record: { children: readonly string[] }, type: string) =>
    record.children
      .map((id) => root.canvasInputs.get(id)!)
      .filter((child) => root.typeOf(child) === type);
  const isSelection = (cell: { children: readonly string[] }) =>
    kids(cell, "Checkbox").length > 0;
  const write = (
    record: { id: string },
    props: Record<string, unknown>,
  ): void => {
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(record.id)!.target],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set", value },
          ]),
        ) as never,
      }),
    );
  };
  const dataColumns = () =>
    all("Column").filter((column) => !isSelection(column));
  if (one.sentence)
    write(
      kids(
        all("Row").find((row) => row.rowIndex !== undefined)!,
        "Cell",
      ).find((cell) => !isSelection(cell))!,
      { children: "Job: {name}" },
    );
  if (one.hideFirst) write(dataColumns()[0]!, { defaultHidden: true });
  if (one.selects) write(all("Table")[0]!, { selectionMode: "multiple" });
  if (one.totals)
    workspace.execute(
      catalogTableTotalsCommand(graph, NODE, true, workspace.newId),
    );

  const header = kids(all("TableHeader")[0]!, "Column");
  const place = header.findIndex(
    (column) => column.props[CATALOG_TREE_COLUMN_PROP] === true,
  );
  const read = (row: ReturnType<typeof all>[number]) =>
    kids(row, "Cell").map((cell) => ({
      mark: cell.props[CATALOG_TREE_CELL_PROP],
      left: catalogBoxModel(cell).padding?.left as number,
    }));
  const rowsIn = (type: string) =>
    all(type).flatMap((body) => kids(body, "Row"));
  return {
    place,
    firstShown: header.findIndex(
      (column) => !isSelection(column) && column.props._columnHidden !== true,
    ),
    rows: rowsIn("TableBody").map(read),
    totals: rowsIn("TableFooter").map(read),
  };
}

const CASES: [string, Case][] = (["Gantt", "Table"] as const).flatMap(
  (type): [string, Case][] => [
    [
      `${type}: rows with and without child rows`,
      { type, parents: MIXED, tree: true },
    ],
    [`${type}: a hierarchy no row uses`, { type, parents: FLAT, tree: true }],
    [`${type}: no hierarchy`, { type, parents: FLAT, tree: false }],
    [
      `${type}: the first cell holds a sentence`,
      { type, parents: MIXED, tree: true, sentence: true },
    ],
    [
      `${type}: rows selected with checkboxes`,
      { type, parents: MIXED, tree: true, selects: true },
    ],
  ],
);
CASES.push(
  [
    "Table: the first Column hidden",
    { type: "Table", parents: MIXED, tree: true, hideFirst: true },
  ],
  [
    "Table: a totals row",
    { type: "Table", parents: MIXED, tree: true, totals: true },
  ],
);

describe("a tree Table's cells on the Canvas", () => {
  it.each(CASES)(
    "%s",
    async (_, one) => {
      const drawn = await marksOf(one);
      const tops = Object.keys(one.parents).filter((id) => !one.parents[id]);
      const holds = new Set(Object.values(one.parents));
      expect(drawn.rows).toHaveLength(tops.length);
      if (!one.tree) {
        expect(drawn.place).toBe(-1);
        expect(drawn.rows.flat().every(({ mark }) => mark === undefined)).toBe(
          true,
        );
        return;
      }
      // (RAC's tree Column: the first one shown.)
      expect(drawn.place).toBe(drawn.firstShown);
      drawn.rows.forEach((cells, index) =>
        cells.forEach(({ mark }, at) =>
          expect([index, at, mark]).toEqual([
            index,
            at,
            at !== drawn.place
              ? undefined
              : holds.has(tops[index])
                ? "closed"
                : "leaf",
          ]),
        ),
      );
      // Every name begins at one x — after the button or its room.
      const starts = new Set(
        [...drawn.rows, ...drawn.totals].map(
          (cells) => cells[drawn.place]!.left,
        ),
      );
      expect(starts.size).toBe(1);
      expect([...starts][0]).toBeGreaterThan(16);
      if (one.totals) {
        expect(drawn.totals).toHaveLength(1);
        expect(
          drawn.totals[0]!.map(({ mark }) => mark).filter(Boolean),
        ).toEqual(["leaf"]);
      }
    },
    120_000,
  );
});
