import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogBoundRow } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { scheduleBinding } from "../../../../../../packages/shared/src/catalog/runtime/scheduleEditing";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { catalogBuilderBoundRows } from "../../../builder/catalogRuntime/catalogDataRead";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { withHierarchies } from "./support/hierarchy";

/**
 * ADR-351 G7 · G1 — the hierarchy a Table shows is one answer on the Canvas, in the Preview and for a
 * Gantt's writes; an edited parent is never written over by the tree made before the edit. Weights
 * A 10 · B 20 · C 30 — assembly: C under A, B alone (leaves 50); location: A › B › C (leaves 30).
 */
afterEach(() => vi.restoreAllMocks());
const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
const TOTALS = [{ key: "qty", fn: "sum" as const, tree: "leaves" as const }];

async function open(
  rows?: Record<string, unknown>[],
  oneHierarchy = false,
  /** The Table shows a hierarchy whose parent is a formula. */
  computed = false,
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr280Preview(["Table"]);
  const id = h.ids[0] as NodeId;
  act(() => {
    h.session.receive(
      withHierarchies(
        {
          type: "CATALOG_DATA",
          version: 1,
          variables: [],
          apiEndpoints: [],
          collections: [
            {
              id: "parts",
              name: "Parts",
              keyField: "f-id",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                { id: "f-parent", key: "parent", type: "string" },
                { id: "f-loc", key: "loc", type: "string" },
                { id: "f-qty", key: "qty", type: "number" },
                { id: "f-from", key: "from", type: "date" },
                ...(computed
                  ? [
                      {
                        id: "f-code",
                        key: "code",
                        type: "string",
                        formula: "'f-loc'",
                      },
                    ]
                  : []),
              ],
              useMockData: true,
              mockData: rows ?? [
                { id: "A", parent: null, loc: null, qty: 10 },
                { id: "B", parent: null, loc: "A", qty: 20 },
                { id: "C", parent: "A", loc: "B", qty: 30 },
              ],
            },
          ],
        },
        [
          { parentId: "f-parent", name: "Assembly" },
          ...(oneHierarchy ? [] : [{ parentId: "f-loc", name: "Location" }]),
          ...(computed ? [{ parentId: "f-code", name: "Code" }] : []),
        ],
      ) as never,
    );
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: {
          parentId: computed ? "f-code" : "f-parent",
          start: "f-from",
        },
      } as never)!,
    ),
  );
  if (!oneHierarchy)
    h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: {
          treeFields: {
            kind: "set",
            value: [{ parentId: "f-parent" }, { parentId: "f-loc" }] as never,
          },
          treeBy: { kind: "set", value: "f-loc" },
        },
      }),
    );
  h.flush();
  await settle();
  const table = () =>
    [...h.session.root!.domInputs.values()].find(
      (record) => record.ruleId === "Table",
    )!;
  const summary = (out: readonly CatalogBoundRow[] & { totals?: unknown }) => ({
    tops: out.map((row) => row.key),
    leaves: (out.totals as Record<string, unknown>).qty,
  });
  /** The rows each side's own row source gives for what its resolver asks. */
  const canvas = () => {
    const node = h.workspace.runtime.graph.getEntry(id);
    if (node?.kind !== "node") throw new Error("node");
    const props = h.workspace.root.domInputs.get(
      h.workspace.root.recordsOfSource(id)[0]!,
    )!.props;
    return summary(
      catalogBuilderBoundRows(
        h.workspace.runtime.graph,
        node.binding!,
        "items",
        id,
        {
          tree: { expanded: "all" },
          totals: TOTALS,
          treeBy: props.treeBy as string,
        },
      )! as never,
    );
  };
  const preview = () => {
    const node = h.session.graph!.getEntry(id);
    if (node?.kind !== "node") throw new Error("node");
    return summary(
      (
        h.session as unknown as {
          boundRows: (...args: unknown[]) => CatalogBoundRow[];
        }
      ).boundRows(
        node.binding,
        "items",
        id,
        { tree: { expanded: "all" }, totals: TOTALS, treeBy: "f-loc" },
        table().id,
      ) as never,
    );
  };
  const writes = () =>
    scheduleBinding(
      {
        root: h.session.root!,
        node: { id: table().id },
        schedule: {
          collections: h.session.collections,
          tables: h.session.tables,
        } as never,
      },
      "Gantt",
    )?.hierarchy?.parentId;
  const items = () =>
    (h.session.collectionItems("parts") as Record<string, unknown>[]).map(
      ({ id, parent, loc }) => ({ id, parent, loc }),
    );
  return { h, id, table, canvas, preview, writes, items };
}

describe("ADR-351 G7 — the hierarchy shown now", () => {
  it("the authored one opens on both; switching it moves the Preview's rows · totals and the Gantt's column", async () => {
    const t = await open();
    expect(t.canvas()).toEqual({ tops: ["A"], leaves: 30 });
    expect(t.preview()).toEqual({ tops: ["A"], leaves: 30 });
    expect(t.writes()).toBe("loc");
    act(() =>
      t.h.session.tables.setTableState(t.table().id, { treeBy: "parent" }),
    );
    await settle();
    expect(t.preview()).toEqual({ tops: ["A", "B"], leaves: 50 });
    expect(t.writes()).toBe("parent");
    // (The viewer's choice is the Preview's: the document's stays.)
    expect(t.canvas()).toEqual({ tops: ["A"], leaves: 30 });
    t.h.view.unmount();
  }, 60_000);
});

describe("ADR-351 G7 — the hierarchy the Preview draws before anyone chooses", () => {
  const drawn = (t: Awaited<ReturnType<typeof open>>) =>
    [
      ...t.h.view.container.querySelectorAll(
        'tbody:not([data-empty]) [role="row"]',
      ),
    ].length;
  it("an authored hierarchy is drawn at once, and the binding's again when it is cleared", async () => {
    const t = await open();
    // (Location: A alone at the top. Assembly: A and B.)
    expect(drawn(t)).toBe(1);
    t.h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: t.id }],
        props: { treeBy: { kind: "remove" } },
      }),
    );
    t.h.flush();
    await settle();
    expect(drawn(t)).toBe(2);
    t.h.view.unmount();
  }, 60_000);
});

describe("ADR-351 G1 — an edit of a parent, before and after it is saved", () => {
  const ROWS = () => [
    { id: "A", parent: null, loc: null },
    { id: "B", parent: null, loc: null },
    { id: "C", parent: "A", loc: "B" },
  ];
  it("a changed parent and a row added under one keep their values; a discard takes both back", async () => {
    const t = await open(ROWS(), true);
    const before = t.items();
    act(() => {
      expect(t.h.session.update("parts", "C", { parent: "B" }).ok).toBe(true);
      expect(t.h.session.append("parts", { id: "D" }, "A").ok).toBe(true);
    });
    const parents = () =>
      Object.fromEntries(t.items().map((row) => [row.id, row.parent]));
    expect(parents()).toEqual({ A: null, B: null, C: "B", D: "A" });
    // (The rows a screen shows: C under B, D under A.)
    expect(t.preview().tops).toEqual(["A", "B"]);
    act(() => t.h.session.discardChanges("parts"));
    expect(t.items()).toEqual(before);
    t.h.view.unmount();
  }, 60_000);

  it("a move under another row writes the parent column; a reorder keeps it; no row goes under its own child", async () => {
    const t = await open(ROWS(), true);
    act(() => {
      expect(t.h.session.move("parts", ["B"], { index: 0 }, "A").ok).toBe(true);
    });
    expect(t.items().map((row) => [row.id, row.parent])).toEqual([
      ["A", null],
      ["B", "A"],
      ["C", "A"],
    ]);
    act(() => {
      expect(t.h.session.move("parts", ["B"], { index: 1 }).ok).toBe(true);
      expect(t.h.session.move("parts", ["A"], { index: 0 }, "C").ok).toBe(
        false,
      );
    });
    expect(t.items().map((row) => [row.id, row.parent])).toEqual([
      ["A", null],
      ["C", "A"],
      ["B", "A"],
    ]);
    t.h.view.unmount();
  }, 60_000);

  it("a removed row takes only itself (사용자 결정 7): its children stand at the top", async () => {
    const t = await open(ROWS(), true);
    act(() => {
      expect(t.h.session.remove("parts", ["A"]).ok).toBe(true);
    });
    expect(t.items().map((row) => [row.id, row.parent])).toEqual([
      ["B", null],
      ["C", "A"],
    ]);
    expect(t.preview().tops).toEqual(["B", "C"]);
    t.h.view.unmount();
  }, 60_000);

  it("two hierarchies: a parent goes to the one shown, and nowhere when screens do not say", async () => {
    const t = await open(ROWS());
    act(() => {
      expect(t.h.session.append("parts", { id: "D" }, "A").ok).toBe(true);
    });
    expect(t.items().at(-1)).toEqual({ id: "D", parent: undefined, loc: "A" });
    t.h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id: t.id }], undefined),
    );
    t.h.flush();
    await settle();
    act(() => {
      const refused = t.h.session.append("parts", { id: "E" }, "A");
      expect(refused.ok).toBe(false);
      expect(refused.reason).toContain("둘 이상");
    });
    t.h.view.unmount();
  }, 60_000);

  it("a flat list only reorders: the parent column is not written, nothing is refused (판독 HIGH-1)", async () => {
    const t = await open(
      [
        { id: "A", parent: null },
        { id: "B", parent: "A" },
        { id: "C", parent: "A" },
        { id: "D", parent: "B" },
      ],
      true,
    );
    // (The Table shows no hierarchy: its rows are a list.)
    t.h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: t.id }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "parts",
          name: "Parts",
        } as never)!,
      ),
    );
    t.h.flush();
    await settle();
    const from = t.table().id;
    const parents = () => t.items().map((row) => [row.id, row.parent]);
    act(() => {
      expect(
        t.h.session.move("parts", ["D"], { before: "C" }, undefined, from).ok,
      ).toBe(true);
      expect(
        t.h.session.move("parts", ["A"], { after: "C" }, undefined, from).ok,
      ).toBe(true);
      expect(
        t.h.session.move("parts", ["C"], { index: 0 }, undefined, from).ok,
      ).toBe(true);
      expect(
        t.h.session.insert(
          "parts",
          { before: "D" },
          { id: "N" },
          undefined,
          from,
        ).ok,
      ).toBe(true);
    });
    expect(parents()).toEqual([
      ["C", "A"],
      ["B", "A"],
      ["N", undefined],
      ["D", "B"],
      ["A", null],
    ]);
    expect(t.h.session.unsavedCount("parts")).toBe(1);
    t.h.view.unmount();
  }, 60_000);

  it("the screen an edit comes from decides, not the collection's other hierarchies; a reorder under one parent writes nothing", async () => {
    const t = await open(ROWS());
    const from = t.table().id;
    act(() => t.h.session.tables.setTableState(from, { treeBy: "parent" }));
    await settle();
    act(() => {
      expect(
        t.h.session.move("parts", ["B"], { after: "A" }, undefined, from).ok,
      ).toBe(true);
    });
    expect(t.h.session.unsavedCount("parts")).toBe(0);
    act(() => {
      expect(
        t.h.session.move("parts", ["B"], { before: "C" }, undefined, from).ok,
      ).toBe(true);
    });
    expect(t.items().find((row) => row.id === "B")).toEqual({
      id: "B",
      parent: "A",
      loc: null,
    });
    t.h.view.unmount();
  }, 60_000);

  it("a computed hierarchy on the screen refuses a new parent, though another could be written (판독 HIGH-2)", async () => {
    await loadFormulaEngine();
    const t = await open(ROWS(), true, true);
    act(() => {
      for (const result of [
        t.h.session.append("parts", { id: "N" }, "A", { from: t.table().id }),
        t.h.session.move("parts", ["B"], { index: 0 }, "A", t.table().id),
      ]) {
        expect(result.ok).toBe(false);
        expect(result.reason).toContain("계산 필드");
      }
    });
    expect(t.items().map((row) => row.id)).toEqual(["A", "B", "C"]);
    t.h.view.unmount();
  }, 60_000);
});
