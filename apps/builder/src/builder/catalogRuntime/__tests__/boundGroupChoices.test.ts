import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogCollectionSelectedKeys } from "../../../../../../packages/shared/src/catalog/runtime/delegatedDom.runtime";
import { catalogItemSelected } from "../../../../../../packages/shared/src/catalog/runtime/groupSelection";
import type { CatalogBoundRow } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import {
  catalogGroupKeysFields,
  catalogGroupKeysWriteCommand,
} from "../singleSelection";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-28 — a bound group's field offers every row of its table: its records are the rows the
 * Canvas's page shows (`rowSample`) of the rows its window reads (100), and the field listed the
 * records only, so a row below them could not be picked.
 */
const ROWS: CatalogBoundRow[] = Array.from({ length: 180 }, (_, index) => ({
  key: `r${index}`,
  values: {
    id: `r${index}`,
    label: `Row ${index}`,
    description: "",
    icon: "",
    value: `r${index}`,
    name: `Name ${index}`,
  },
}));

async function open(
  type: string,
  props: Record<string, unknown> = {},
  bound = true,
) {
  // (The Canvas's row source: the window, the kept keys' rows past it, or every row.)
  const rows = vi.fn(
    (
      _binding: unknown,
      _kind?: unknown,
      _owner?: unknown,
      _path?: unknown,
      slices?: { whole?: boolean; keepKeys?: readonly string[] },
    ) =>
      slices?.whole
        ? ROWS
        : Object.assign(
            ROWS.filter(
              (row, index) =>
                index < 100 || slices?.keepKeys?.includes(row.key),
            ),
            { total: ROWS.length },
          ),
  );
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:bound-choices" as EntryId<"project">,
        name: "Bound choices",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `bound-choices-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 600 },
      autosaveSchedule: () => {},
      root: { rowSample: true, rows: rows as never },
    },
  );
  const id = workspace.execute(
    catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        records: workspace.root.domInputs,
        selection: () => [],
        itemOfRecord: (record) => workspace.itemOfRecord(record),
        pageContent: () => ({
          kind: "node",
          id: "project:node:home-body" as NodeId,
        }),
        newId: workspace.newId,
      },
      type,
      props,
    )!,
  ).plan.selectAfter![0] as NodeId;
  if (bound)
    workspace.execute(
      catalogBindingCommand([{ kind: "node", id }], {
        collectionId: "data:collection:c1",
        fieldMap: {},
      } as never),
    );
  const group = () =>
    [...workspace.root.canvasInputs.values()].find(
      (record) => record.sourceId === id,
    )!;
  const field = (key?: string) => {
    const fields = catalogGroupKeysFields(
      workspace.root,
      group().id,
      (record, prop) => {
        const target = workspace.itemOfRecord(record)?.target;
        return target && workspace.readModel.propSource(target, prop).value;
      },
    );
    return key ? fields.find((item) => item.key === key)! : fields[0]!;
  };
  const write = (key: string, value: unknown) =>
    workspace.execute(
      catalogGroupKeysWriteCommand(workspace, group().id, key, value)!,
    );
  const built = (itemType: string) =>
    [...workspace.root.canvasInputs.values()].filter(
      (record) => workspace.root.typeOf(record) === itemType,
    );
  return { workspace, rows, id, group, field, write, built };
}

describe("a bound group's field offers every row", () => {
  it.each([
    ["Select", "ListBoxItem", "Row"],
    ["ComboBox", "ListBoxItem", "Row"],
    ["ListBox", "ListBoxItem", "Row"],
    ["GridList", "GridListItem", "Row"],
    // (A Table's rows are named by their first cell — its `{name}` template.)
    ["Table", "Row", "Name"],
  ])("%s", async (type, itemType, label) => {
    const h = await open(
      type,
      type === "ComboBox" ? {} : { selectionMode: "single" },
    );
    expect(h.built(itemType).length).toBeLessThan(100);
    const { options } = h.field();
    expect(options.map((option) => option.value)).toEqual(
      ROWS.map((row) => row.key),
    );
    expect(options[1]!.label).toBe(`${label} 1`);
    expect(options[179]!.label).toBe(`${label} 179`);
    expect(
      h.field("disabledKeys").options.map((option) => option.value),
    ).toHaveLength(180);
  });

  it("Select: a row past the window is picked and shown; the table is read whole once per read", async () => {
    const h = await open("Select");
    h.write("value", "r150");
    expect(h.field().value).toBe("r150");
    const value = h.built("SelectValue")[0]!;
    expect(value.derivedProps?.children).toBe("Row 150");
    h.field();
    const whole = () =>
      h.rows.mock.calls.filter(([, , , , slices]) => slices?.whole).length;
    const before = whole();
    h.field();
    h.field("disabledKeys");
    expect(whole()).toBe(before);
  });

  it("a static group offers its own items", async () => {
    const h = await open("Select", {}, false);
    expect(h.field().options.map((option) => option.label)).toEqual([
      "Aardvark",
      "Cat",
      "Dog",
      "Kangaroo",
    ]);
  });
});

describe("a group's value in its mode's shape", () => {
  it("one key read as several, several as one — and a pick after the switch keeps the first", async () => {
    const h = await open("Select");
    const mode = (selectionMode: string) =>
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: h.id }],
          props: { selectionMode: { kind: "set", value: selectionMode } },
        }),
      );
    h.write("value", "r3");
    mode("multiple");
    expect(h.field()).toMatchObject({ many: true, value: ["r3"] });
    h.write("value", [...(h.field().value as string[]), "r5"]);
    expect(h.group().props.value).toEqual(["r3", "r5"]);
    mode("single");
    expect(h.field()).toMatchObject({ many: false, value: "r3" });
  });

  // (Evaluator 2026-12-28: the panel said one row, the Canvas · Preview painted both.)
  it.each([
    ["ListBox", "ListBoxItem"],
    ["GridList", "GridListItem"],
    ["Table", "Row"],
  ])(
    "%s: the Canvas · DOM select the key the panel shows",
    async (type, itemType) => {
      const h = await open(type, { selectionMode: "multiple" });
      const root = h.workspace.root;
      const mode = (selectionMode: string) =>
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id: h.id }],
            props: { selectionMode: { kind: "set", value: selectionMode } },
          }),
        );
      const canvas = () =>
        h
          .built(itemType)
          .filter((item) =>
            catalogItemSelected(
              item,
              (id) => root.canvasInputs.get(id),
              (node) => root.typeOf(node),
            ),
          )
          .map((item) => item.props.id);
      const dom = () =>
        catalogCollectionSelectedKeys(root, root.domInputs.get(h.group().id)!);
      h.write("defaultSelectedKeys", ["r1", "r3"]);
      expect([canvas(), dom()]).toEqual([
        ["r1", "r3"],
        ["r1", "r3"],
      ]);
      mode("single");
      expect(h.field().value).toBe("r1");
      expect([canvas(), dom()]).toEqual([["r1"], ["r1"]]);
      // (The stored list stays: back in multiple mode both are selected again.)
      mode("multiple");
      expect(h.field().value).toEqual(["r1", "r3"]);
      // (Selecting nothing: no item is, the field shows the key it keeps.)
      mode("none");
      h.write("defaultSelectedKeys", "r5");
      expect(h.field().value).toBe("r5");
      expect([canvas(), dom()]).toEqual([[], []]);
    },
  );

  it('ListBox: every item stored ("all") is its first one in single mode', async () => {
    const h = await open("ListBox", {
      selectionMode: "single",
      defaultSelectedKeys: "all",
    });
    expect(h.field().value).toBe("r0");
    expect(
      catalogCollectionSelectedKeys(
        h.workspace.root,
        h.workspace.root.domInputs.get(h.group().id)!,
      ),
    ).toEqual(["r0"]);
  });
});
