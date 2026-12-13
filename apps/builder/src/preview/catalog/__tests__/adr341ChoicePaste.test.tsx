import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import type {
  NodeId,
  NodeParent,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { catalogColumnEditableCommand } from "../../../builder/catalogRuntime/tableEditableCell";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-341 Phase 5 (G4) — a typed · pasted cell of a field with meaning: a choice field takes a choice
 * (the pasted text names it by value, then by label — 사용자 결정 13), a text no choice has is skipped
 * and counted, an inactive choice is refused, an audit column takes nothing.
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const USERS = {
  id: "users",
  name: "Users",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-name", key: "name", type: "string" },
    {
      id: "f-status",
      key: "status",
      type: "string",
      options: [
        { value: "A", label: "Open" },
        { value: "B", label: "Done" },
        { value: "Z", label: "Gone", inactive: true },
      ],
    },
    // (An audit column: written by the server — a paste does not reach it.)
    { id: "f-type", key: "type", type: "string", role: "audit" },
  ],
  mockData: [
    { id: "p1", name: "Bora", status: "B", type: "x" },
    { id: "p2", name: "Chan", status: "B", type: "y" },
    { id: "p3", name: "Dami", status: "A", type: "z" },
  ],
  useMockData: true,
};

async function openTable(props: Record<string, unknown> = {}) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["Table"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [USERS],
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  const id = h.ids[0] as NodeId;
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
      })!,
    ),
  );
  for (const [key, value] of Object.entries(props))
    h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: { [key]: { kind: "set", value } } as never,
      }),
    );
  h.flush();
  await settle();
  const session = h.session;
  const internals = session as unknown as {
    currentRoot: { refreshRows: (...args: unknown[]) => unknown[] };
  };
  const refreshes = vi.spyOn(internals.currentRoot, "refreshRows");
  // (ADR-325 — an edit is one numbered write into the store's changes: the session's edit number.)
  const edits = () => session.editSeq();
  const item = (key: string) =>
    (session.collectionItems("users") as Record<string, unknown>[]).find(
      (each) => each.id === key,
    )!;
  const root = () => h.workspace.root;
  /** A header Column's position (by its key) — for its 「Editable」. */
  const column = (key: string): NodeParent => {
    const header = [...root().canvasInputs.values()].find(
      (record) => root().typeOf(record as never) === "TableHeader",
    )!;
    const record = header.children
      .map((child) => root().canvasInputs.get(child)!)
      .find((each) => each.props.key === key)!;
    return h.workspace.positionOfRecord(record.id)!.target as NodeParent;
  };
  const editable = async (key: string) => {
    h.workspace.execute(
      catalogColumnEditableCommand(
        h.workspace.runtime.graph,
        column(key),
        true,
        h.workspace.newId,
        { edit: (label) => `Edit ${label}` },
      ),
    );
    h.flush();
    await settle();
  };
  /** The Preview's Table record. */
  const table = () => {
    const preview = (
      session as unknown as {
        root: { domInputs: Map<string, { ruleId: string; id: string }> };
      }
    ).root;
    return [...preview.domInputs.values()].find(
      (record) => record.ruleId === "Table",
    )!.id;
  };
  return { h, session, refreshes, edits, item, editable, table };
}

describe("ADR-341 Phase 5 — a pasted cell reads its field", () => {
  it("a label or a value → the choice's value; an unknown text · an inactive choice · an audit column → skipped, counted", async () => {
    const t = await openTable({ allowsCellSelection: true });
    await t.editable("status");
    await t.editable("type");
    const result = t.session.tables.editTableCells(t.table(), [
      { row: "p1", column: "status", value: "Open" },
      { row: "p2", column: "status", value: "A" },
      { row: "p3", column: "status", value: "Nowhere" },
      { row: "p3", column: "status", value: "Gone" },
      { row: "p1", column: "type", value: "q" },
    ]);
    expect(result.written).toEqual([
      { key: "p1", field: "status" },
      { key: "p2", field: "status" },
    ]);
    expect(result.skipped).toEqual({
      notAChoice: 1,
      inactiveOption: 1,
      notEditable: 1,
    });
    expect(t.item("p1")).toMatchObject({ status: "A", type: "x" });
    expect(t.item("p2")).toMatchObject({ status: "A" });
    expect(t.item("p3")).toMatchObject({ status: "A" });
    t.h.view.unmount();
  }, 120_000);

  it("a Column's candidate values are its choices: in order, labelled, an unused one counted 0, an inactive one marked", async () => {
    const t = await openTable({ allowsCellSelection: true });
    const facet = t.session.tables.tableFacet(t.table(), "status");
    expect(facet?.ordered).toBe(true);
    expect(
      facet?.values.map((item) => [item.value, item.label, item.count]),
    ).toEqual([
      ["A", "Open", 1],
      ["B", "Done", 2],
      ["Z", "Gone", 0],
    ]);
    expect(facet?.values[2]?.inactive).toBe(true);
    t.h.view.unmount();
  }, 120_000);
});
