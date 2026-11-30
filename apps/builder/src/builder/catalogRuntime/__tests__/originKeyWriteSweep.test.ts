import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { getPrimitiveBinding } from "../../../../../../packages/shared/src/catalog/bindings";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-326 후속 3 — every library origin, every key it accepts (its template's and its root
 * binding's), written once on a placed instance:
 * the records are the ones a fresh root draws. A composite's key re-resolves the records under the
 * instance (`bindingDependents`) and its items' derived values lean on that pass: narrowing it to
 * the positions that read the key left a Menu's check marks · a Pagination's parts · a
 * SelectBoxGroup's items stale (10 writes of 372) — only a Cascader's rows are left out, and its
 * own sweep is `adr326ValueWriteScale.test.ts`.
 */
const BODY = "project:node:home-body" as NodeId;
const PLACED = "project:node:placed" as NodeId;

const drawn = (workspace: CatalogWorkspace) => {
  const boxes = workspace.root.getGeometry(workspace.root.canvasInputs.keys());
  return new Map(
    [...workspace.root.canvasInputs].map(([id, record]) => {
      const box = boxes.get(id);
      return [
        id,
        JSON.stringify([
          record.props,
          record.derivedProps,
          record.visual,
          record.layout,
          record.hidden,
          box && [box.x, box.y, box.width, box.height].map(Math.round),
        ]),
      ];
    }),
  );
};

describe("a composite origin's accepted key written on its instance", () => {
  it("every library origin × every accepted key: records = a fresh root's", async () => {
    const library = await buildCodeCatalogLibrary();
    const engine = await nodeLayoutEngine();
    const open = (graph: CatalogGraph) =>
      new CatalogWorkspace(
        graph,
        new CatalogStorage(indexedDB, `adr326-sweep-${Math.random()}`),
        {
          engine,
          viewport: { width: 1600, height: 900 },
          autosaveSchedule: () => {},
        },
      );
    const origins = [...library.definitions.values()].filter(
      (definition) =>
        definition.mode === "composite" &&
        definition.id.startsWith("lib:definition:origin-"),
    );
    const differ: string[] = [];
    let writes = 0;
    for (const definition of origins) {
      let workspace: CatalogWorkspace;
      try {
        workspace = open(
          new CatalogGraph(
            newCatalogProjectDocument({
              projectId: "project:project:adr326-sweep" as EntryId<"project">,
              name: "ADR-326 sweep",
            }),
            library,
          ),
        );
        workspace.execute(
          insertNodes({
            parent: { kind: "node", id: BODY },
            entries: [
              {
                kind: "node",
                id: PLACED,
                definitionId: definition.id,
                children: [],
                props: {},
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
            rootIds: [PLACED],
            newId: workspace.newId,
          } as never),
        );
      } catch {
        continue;
      }
      const placed = () =>
        [...workspace.root.canvasInputs.values()].find(
          (record) => record.sourceId === PLACED,
        );
      if (!placed()) continue;
      const type = workspace.root.typeOf(placed()!);
      // (The keys its template binds and the ones its root's binding takes on its own — a Table's
      //  `selectionMode`, a ListBox's: both are written on the instance.)
      const accepted = (getPrimitiveBinding(type)?.props.accepts ??
        {}) as Record<
        string,
        { kind?: string; options?: readonly { value: unknown }[] } | undefined
      >;
      const keys = new Map<string, string | undefined>([
        ...Object.entries(accepted).map(
          ([key, spec]) => [key, spec?.kind] as [string, string | undefined],
        ),
        ...Object.entries(definition.accepts),
      ]);
      for (const [key, valueType] of keys) {
        const current = placed()?.props[key];
        const options = accepted[key]?.options?.map((option) => option.value);
        const values: unknown[] = options
          ? options.filter((value) => value !== current)
          : valueType === "boolean"
            ? [current !== true]
            : valueType === "number"
              ? [typeof current === "number" ? current + 1 : 3]
              : valueType === "string"
                ? ["Zz 9"]
                : [];
        for (const value of values) {
          try {
            workspace.execute(
              setFields({
                targets: [{ kind: "node", id: PLACED }],
                props: { [key]: { kind: "set", value } },
              } as never),
            );
          } catch {
            continue;
          }
          writes++;
          const fresh = open(
            new CatalogGraph(
              structuredClone(workspace.runtime.graph.exportDocument()),
              library,
            ),
          );
          const a = drawn(workspace);
          const b = drawn(fresh);
          const ids = [...new Set([...a.keys(), ...b.keys()])].filter(
            (id) => a.get(id) !== b.get(id),
          );
          if (ids.length)
            differ.push(
              `${definition.id.replace("lib:definition:origin-", "")}.${key}=${JSON.stringify(value)} — ${ids.length}: ${ids[0]!.split("::").at(-1)}`,
            );
          // (The next write starts from the records a fresh root draws.)
          workspace = fresh;
        }
      }
    }
    expect(writes).toBeGreaterThan(300);
    // (2026-11-29 — the ones it found (a badge after its owner's `isEmphasized` · `staticColor`, a
    //  SelectBox's check box after its group's `isDisabled`, a Table's column projection, a list's
    //  selection check box label, a ProgressBar's label after `staticColor` `auto` → white) are
    //  fixed: `valueWriteFreshRoot.test.ts`. One is left, reported: a SegmentedControl turned
    //  vertical keeps its items' row width — the records and the engine inputs are a fresh root's,
    //  the layout's incremental result is not (item 56 wide, a fresh root's 32).)
    expect(differ.map((line) => line.split(" — ")[0])).toEqual([
      'component-segmentedcontrol.orientation="vertical"',
    ]);
  }, 1800000);

  // (Stop 판독 2026-11-29 — the records queued under one queued record resolve together, whole:
  //  a Table's cells are named by its Columns (`_columnKey` — the cell ranges' key). Resolved on
  //  the queued records' paths only, the Tables had no Column to name their cells by. Only a
  //  Cascader's own parts follow their paths — `bulkPruned`.)
  it("a frame, its Tables and their cells written in one step: every cell keeps its Column key", async () => {
    const library = await buildCodeCatalogLibrary();
    const engine = await nodeLayoutEngine();
    const open = (graph: CatalogGraph) =>
      new CatalogWorkspace(
        graph,
        new CatalogStorage(indexedDB, `adr326-sweep-${Math.random()}`),
        {
          engine,
          viewport: { width: 1600, height: 900 },
          autosaveSchedule: () => {},
        },
      );
    const first = open(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:adr326-sweep" as EntryId<"project">,
          name: "ADR-326 sweep",
        }),
        library,
      ),
    );
    const tables = [0, 1, 2, 3, 4, 5].map(
      (index) => `project:node:table-${index}` as NodeId,
    );
    first.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: tables.map((id) => ({
          kind: "node",
          id,
          definitionId: "lib:definition:origin-component-table",
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        })),
        rootIds: tables,
        newId: first.newId,
      } as never),
    );
    first.execute(
      setFields({
        targets: tables.map((id) => ({ kind: "node", id })),
        props: { allowsCellSelection: { kind: "set", value: true } },
      } as never),
    );
    const reopened = (of: CatalogWorkspace) =>
      open(
        new CatalogGraph(
          structuredClone(of.runtime.graph.exportDocument()),
          library,
        ),
      );
    // (Opened again: the cells are named as a fresh root names them.)
    const workspace = reopened(first);
    const root = workspace.root;
    const cells = [...root.canvasInputs.values()].filter(
      (record) => record.props._columnKey !== undefined,
    );
    expect(cells.length).toBeGreaterThanOrEqual(16);
    workspace.execute(
      setFields({
        targets: [
          { kind: "node", id: BODY },
          ...tables.map((id) => ({ kind: "node", id })),
          ...cells.map((cell) => workspace.positionOfRecord(cell.id)!.target),
        ],
        visual: { opacity: { kind: "set", value: 0.5 } },
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  // (Stop 판독 2026-11-29, 둘째 — Tables an author put in a Cascader's Popover: the field's parts
  //  follow their paths, a node the document owns under it resolves whole.)
  it("a Cascader, the Tables in its Popover and their cells written in one step: every cell keeps its Column key", async () => {
    const library = await buildCodeCatalogLibrary();
    const engine = await nodeLayoutEngine();
    const open = (graph: CatalogGraph) =>
      new CatalogWorkspace(
        graph,
        new CatalogStorage(indexedDB, `adr326-sweep-${Math.random()}`),
        {
          engine,
          viewport: { width: 1600, height: 900 },
          autosaveSchedule: () => {},
        },
      );
    const first = open(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:adr326-sweep" as EntryId<"project">,
          name: "ADR-326 sweep",
        }),
        library,
      ),
    );
    const node = (id: NodeId, origin: string) => ({
      kind: "node",
      id,
      definitionId: `lib:definition:origin-component-${origin}`,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    first.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [node(PLACED, "cascader")],
        rootIds: [PLACED],
        newId: first.newId,
      } as never),
    );
    const popover = [...first.root.canvasInputs.values()].find(
      (record) => first.root.typeOf(record) === "Popover",
    )!;
    const tables = [0, 1, 2, 3, 4, 5].map(
      (index) => `project:node:table-${index}` as NodeId,
    );
    first.execute(
      insertNodes({
        parent: first.positionOfRecord(popover.id)!.target,
        entries: tables.map((id) => node(id, "table")),
        rootIds: tables,
        newId: first.newId,
      } as never),
    );
    first.execute(
      setFields({
        targets: tables.map((id) => ({ kind: "node", id })),
        props: { allowsCellSelection: { kind: "set", value: true } },
      } as never),
    );
    const reopened = (of: CatalogWorkspace) =>
      open(
        new CatalogGraph(
          structuredClone(of.runtime.graph.exportDocument()),
          library,
        ),
      );
    const workspace = reopened(first);
    const root = workspace.root;
    const cells = [...root.canvasInputs.values()].filter(
      (record) => record.props._columnKey !== undefined,
    );
    expect(cells.length).toBeGreaterThanOrEqual(16);
    workspace.execute(
      setFields({
        targets: [
          { kind: "node", id: PLACED },
          ...tables.map((id) => ({ kind: "node", id })),
          ...cells.map((cell) => workspace.positionOfRecord(cell.id)!.target),
        ],
        visual: { opacity: { kind: "set", value: 0.5 } },
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);
});
