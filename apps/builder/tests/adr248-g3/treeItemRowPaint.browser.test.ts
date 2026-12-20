/** A tree item's own box (fill · border · radius · shadow) covers its row, on both sides.
 *  On the Canvas the item is a column — its row, then its child items; RAC draws those as the next
 *  rows, so the DOM's element of the item is the row alone. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import {
  insertNodes,
  setFields,
} from "../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type { NodeEntry } from "../../../../packages/shared/src/catalog/document/types";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { catalogCanvasNodeData } from "@/builder/catalogRuntime/canvasBinding";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";

const actEnvironment = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT?: boolean;
};
const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
const css = document.createElement("style");
let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;

beforeAll(async () => {
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  await initEngineWasm();
  library = await buildCodeCatalogLibrary();
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
});
afterAll(() => {
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  css.remove();
});

/** A palette Tree · SideNav with one parent item open (its child items on the next rows). */
async function mount(owner: "Tree" | "SideNav" | "Table", itemType: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:rows",
        name: "Rows",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `rows-${Math.random()}`),
    {
      engine: createLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: (text, font) => ({
        width: (text.length * font.fontSize) / 2,
        minWidth: (text.length * font.fontSize) / 2,
        height: font.fontSize * font.lineHeight,
      }),
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" },
      entries: [
        {
          kind: "node",
          id: "project:node:owner",
          definitionId: catalogPaletteDefinitionId(library, owner),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as unknown as NodeEntry,
      ],
      rootIds: ["project:node:owner" as NodeEntry["id"]],
      newId: workspace.newId,
    }),
  );
  const root = () => workspace.root;
  const records = (type: string) =>
    [...root().canvasInputs.values()].filter((n) => root().typeOf(n) === type);
  const parent = () =>
    records(itemType).find((item) =>
      item.children.some(
        (id) => root().typeOf(root().canvasInputs.get(id)!) === itemType,
      ),
    )!;
  const write = (
    id: string,
    fields: {
      props?: Record<string, unknown>;
      visual?: Record<string, unknown>;
    },
  ) => {
    const set = (values: Record<string, unknown> = {}) =>
      Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      );
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(id)!.target],
        props: set(fields.props),
        visual: set(fields.visual),
      } as never),
    );
  };
  // (A Table starts with no row that holds rows — its case adds one.)
  const parentKey = owner === "Table" ? "" : String(parent().props.id);
  if (parentKey)
    write(records(owner)[0]!.id, { props: { expandedKeys: [parentKey] } });

  /** The record that draws an item's own box: its row content — a Table row draws its own. */
  const rowOf = (id: string) =>
    root()
      .canvasInputs.get(id)!
      .children.find((child) =>
        /ItemContent$/.test(root().typeOf(root().canvasInputs.get(child)!)),
      ) ?? id;
  const host = document.body.appendChild(document.createElement("div"));
  let react = createRoot(host);
  const rows = () => [...host.querySelectorAll<HTMLElement>('[role="row"]')];
  /** Canvas: the height the item's own box paints. DOM: the parent item's row element. */
  const read = async () => {
    // A new mount each time — a RAC collection keeps the rows it built.
    await act(async () => react.unmount());
    react = createRoot(host);
    await act(async () =>
      react.render(renderCatalogDom(root(), records(owner)[0]!.id)),
    );
    await expect.poll(() => rows().length).toBeGreaterThan(2);
    const data = catalogCanvasNodeData(root(), rowOf(parent().id));
    const row = rows().find(
      (element) => element.getAttribute("data-key") === parentKey,
    )!;
    return {
      data,
      canvas: data.paintHeight ?? data.height,
      column: root().getGeometry([parent().id]).get(parent().id)!.height,
      dom: row.getBoundingClientRect().height,
      domFill: getComputedStyle(row).backgroundColor,
    };
  };
  return {
    records,
    parent,
    parentKey,
    write,
    read,
    canvasData: (id: string) => catalogCanvasNodeData(root(), rowOf(id)),
    /** A child row with one cell per cell of `id`'s row, as its last child. */
    insertRow: (id: string, cells: number) => {
      const node = (nodeId: string, type: string, children: string[] = []) =>
        ({
          kind: "node",
          id: nodeId,
          definitionId: `lib:definition:type-${type}`,
          children,
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        }) as unknown as NodeEntry;
      const cellIds = Array.from(
        { length: cells },
        (_, index) => `project:node:cell-${index}`,
      );
      workspace.execute(
        insertNodes({
          parent: workspace.positionOfRecord(id)!.target as never,
          entries: [
            node("project:node:child-row", "Row", cellIds),
            ...cellIds.map((cell) => node(cell, "Cell")),
          ],
          rootIds: ["project:node:child-row" as NodeEntry["id"]],
          newId: workspace.newId,
        }),
      );
    },
    paintedHeight: (id: string) => {
      const data = catalogCanvasNodeData(root(), rowOf(id));
      return data.paintHeight ?? data.height;
    },
    dispose: async () => {
      await act(async () => react.unmount());
      host.remove();
      workspace.dispose();
    },
  };
}

for (const [owner, itemType] of [
  ["Tree", "TreeItem"],
  ["SideNav", "SideNavItem"],
] as const) {
  it(`${owner}: an authored fill on an open parent item covers its row only`, async () => {
    const h = await mount(owner, itemType);
    try {
      h.write(h.parent().id, { visual: { backgroundColor: "#ff0000" } });
      const first = await h.read();
      expect(first.data.box?.fillColor, "authored fill").toEqual(
        Float32Array.of(1, 0, 0, 1),
      );
      expect(first.domFill).toBe("rgb(255, 0, 0)");
      expect(
        first.column,
        "the item's column holds its child row",
      ).toBeGreaterThan(first.dom);
      expect(first.canvas, "painted height").toBeCloseTo(first.dom, 0);

      // An edit after the first paint keeps the row.
      h.write(h.parent().id, { visual: { backgroundColor: "#00ff00" } });
      const edited = await h.read();
      expect(edited.domFill).toBe("rgb(0, 255, 0)");
      expect(edited.canvas, "painted height after an edit").toBeCloseTo(
        edited.dom,
        0,
      );

      // A border: as tall as an item with no child items (the Canvas row is the content inside the
      //   border — its height against the DOM is the same for every item, open or not).
      const border = { borderColor: "#0000ff", borderWidth: 2 };
      const leaf = h
        .records(itemType)
        .filter((item) => item.id !== h.parent().id)
        .at(-1)!;
      h.write(leaf.id, { visual: border });
      h.write(h.parent().id, { visual: border });
      expect((await h.read()).canvas, "bordered parent row").toBeCloseTo(
        h.paintedHeight(leaf.id),
        0,
      );
    } finally {
      await h.dispose();
    }
  });
}

it("Tree: a selected open parent item's fill covers its row only", async () => {
  const h = await mount("Tree", "TreeItem");
  try {
    h.write(h.records("Tree")[0]!.id, {
      props: { selectionMode: "single", selectedKeys: [h.parentKey] },
    });
    const selected = await h.read();
    expect(selected.data.box?.fillColor[3], "selected fill").toBeGreaterThan(0);
    expect(selected.canvas, "painted height").toBeCloseTo(selected.dom, 0);
  } finally {
    await h.dispose();
  }
});

it("Table: an authored fill on a row holding child rows covers its own row only", async () => {
  const h = await mount("Table", "Row");
  try {
    const [row] = h.records("Row");
    const alone = h.paintedHeight(row!.id);
    const cells = row!.children.length;
    h.insertRow(row!.id, cells);
    const parent = h.parent();
    h.write(parent.id, { visual: { backgroundColor: "#ff0000" } });
    const data = h.canvasData(h.parent().id);
    expect(data.box?.fillColor, "authored fill").toEqual(
      Float32Array.of(1, 0, 0, 1),
    );
    expect(data.height, "the row's column holds its child row").toBeGreaterThan(
      alone,
    );
    expect(h.paintedHeight(h.parent().id), "painted height").toBeCloseTo(
      alone,
      0,
    );
  } finally {
    await h.dispose();
  }
});
