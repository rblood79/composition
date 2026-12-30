import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDataStore } from "../../stores/data";
import { bindCatalogDataStore } from "../catalogDataStore";
import {
  applyOps,
  collectionsOf,
  openWorkspace,
  ORDERS,
  tables,
} from "./support/sampleWorldHarness";

/**
 * ADR-355 G1 (a) · (b) — what a change does when the document changes while it waits for the formula
 * engine. The engine is the real one; only when it counts as loaded is held here.
 */
const engine = vi.hoisted(() => ({
  cold: true,
  broken: false,
  open: () => {},
}));
vi.mock(
  "../../../../../../packages/shared/src/collections/formula/engine",
  async (original) => {
    const actual =
      await original<
        typeof import("../../../../../../packages/shared/src/collections/formula/engine")
      >();
    return {
      ...actual,
      formulaRuntimeSync: () =>
        engine.cold ? undefined : actual.formulaRuntimeSync(),
      loadFormulaEngine: async () => {
        if (engine.broken) throw new TypeError("Failed to fetch module");
        const loaded = await actual.loadFormulaEngine();
        if (engine.cold)
          await new Promise<void>((resolve) => {
            engine.open = resolve;
          });
        engine.cold = false;
        return loaded;
      },
    };
  },
);
beforeEach(() => {
  engine.cold = true;
  engine.broken = false;
  engine.open = () => {};
});
/** Lets the wait end once it has begun. */
const loaded = () =>
  vi.waitFor(() => {
    engine.open();
    expect(engine.cold).toBe(false);
  });

const ITEMS: DataOp = {
  op: "create_collection",
  id: "items",
  name: "items",
  keyField: "i-id",
  schema: [
    { id: "i-id", key: "id", type: "string" },
    { id: "i-note", key: "note", type: "string" },
  ],
  rows: [{ id: "a" }, { id: "b" }, { id: "c" }],
};
/** Orders and a note on item `b`, by the row number it has in the document now. */
const withNote = (): DataOp[] => {
  const rows = tables().find((table) => table.id === "items")!.mockData;
  const rowIndex = rows.findIndex((row) => row.id === "b");
  return [
    ...ORDERS,
    ...(rowIndex < 0
      ? []
      : [
          {
            op: "set_cell",
            collectionId: "items",
            rowIndex,
            fieldId: "i-note",
            value: "sample",
          } as DataOp,
        ]),
  ];
};
const notes = () =>
  tables()
    .find((table) => table.id === "items")!
    .mockData.map((row) => [row.id, row.note]);

describe("ADR-355 G1 — the document a waiting change was made for", () => {
  it("(a) another project opened meanwhile: neither document gets a table, whatever projectId it carries", async () => {
    const first = await openWorkspace("adr355-a");
    const second = await openWorkspace("adr355-b", { bind: false });
    const before = [first, second].map((ws) => ws.runtime.graph.revision);
    const sent = applyOps(
      ORDERS.map((op) => ({ ...op, projectId: "adr355-a" }) as DataOp),
      {
        projectId: "adr355-a",
        rebuild: () => ({ change: { ops: ORDERS, origin: "user" } }),
      },
    );
    const refused = expect(sent).rejects.toMatchObject({
      messageKey: "dataError.projectSwitched",
    });
    useDataStore.getState().reset();
    bindCatalogDataStore(second);
    await loaded();
    await refused;
    expect([first, second].map((ws) => collectionsOf(ws).length)).toEqual([
      0, 0,
    ]);
    expect([first, second].map((ws) => ws.runtime.graph.revision)).toEqual(
      before,
    );
  });

  it("(a) the project closed meanwhile: refused", async () => {
    const workspace = await openWorkspace("adr355-closed", { bind: false });
    useDataStore.getState().reset();
    const unbind = bindCatalogDataStore(workspace);
    const refused = expect(applyOps(ORDERS)).rejects.toMatchObject({
      messageKey: "dataError.projectSwitched",
    });
    unbind();
    await loaded();
    await refused;
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("(b) a row removed meanwhile: refused without a rebuild — no other row is written", async () => {
    const workspace = await openWorkspace("adr355-edited");
    await applyOps([ITEMS]);
    const refused = expect(applyOps(withNote())).rejects.toMatchObject({
      messageKey: "dataError.documentEdited",
    });
    // (The edit itself needs no engine: it goes in at once.)
    await applyOps([
      { op: "remove_rows", collectionId: "items", rowIndexes: [0] },
    ]);
    await loaded();
    await refused;
    expect(collectionsOf(workspace)).toHaveLength(1);
    expect(notes()).toEqual([
      ["b", undefined],
      ["c", undefined],
    ]);
  });

  it("(b) with a rebuild: the change made from the document as it is now, on the same row", async () => {
    const workspace = await openWorkspace("adr355-rebuilt");
    await applyOps([ITEMS]);
    const rebuild = vi.fn(() => ({
      change: { ops: withNote(), origin: "user" as const },
    }));
    const sent = applyOps(withNote(), { rebuild });
    await applyOps([
      { op: "remove_rows", collectionId: "items", rowIndexes: [0] },
    ]);
    const before = workspace.runtime.graph.revision;
    await loaded();
    await sent;
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(workspace.runtime.graph.revision).toBe(before + 1);
    expect(collectionsOf(workspace)).toHaveLength(3);
    expect(notes()).toEqual([
      ["b", "sample"],
      ["c", undefined],
    ]);
  });

  it("nothing changed meanwhile: applied as made, the rebuild not called", async () => {
    const workspace = await openWorkspace("adr355-still");
    const rebuild = vi.fn();
    const sent = applyOps(ORDERS, { rebuild });
    await loaded();
    await sent;
    expect(rebuild).not.toHaveBeenCalled();
    expect(collectionsOf(workspace)).toHaveLength(2);
  });

  it("the engine cannot be loaded: refused with words a person can act on", async () => {
    const workspace = await openWorkspace("adr355-no-engine");
    engine.broken = true;
    await expect(applyOps(ORDERS)).rejects.toMatchObject({
      messageKey: "dataError.engineLoad",
    });
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("a change that needs no engine is applied at the call, engine or not", async () => {
    const workspace = await openWorkspace("adr355-sync");
    void applyOps([ITEMS]);
    expect(collectionsOf(workspace)).toHaveLength(1);
    expect(engine.cold).toBe(true);
  });
});
