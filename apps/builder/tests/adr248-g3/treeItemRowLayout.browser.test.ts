/** The box styles written on a tree item are its row's, on both sides — RAC's element of the item is
 *  the row (child items are the next rows); on the Canvas the item is a column holding its row. */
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
import {
  bindCatalogCanvas,
  catalogCanvasNodeData,
} from "@/builder/catalogRuntime/canvasBinding";
import { getSkiaNode } from "@/builder/workspace/canvas/skia/useSkiaNode";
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

type Fields = {
  visual?: Record<string, unknown>;
  sizing?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};

const CASES: [string, Fields][] = [
  [
    "border",
    {
      // (What the panel writes: a width with a line style — CSS draws none without one.)
      visual: {
        borderWidth: 2,
        borderStyle: "solid",
        borderColor: "#0000ff",
      },
    },
  ],
  ["vertical padding", { visual: { paddingTop: 10, paddingBottom: 10 } }],
  ["start padding", { visual: { paddingLeft: 40 } }],
  ["height", { sizing: { height: 70 } }],
  ["min height", { visual: { minHeight: 70 } }],
  ["width", { sizing: { width: 300 } }],
  ["top margin", { layout: { marginTop: "12px" } }],
  ["bottom margin", { layout: { marginBottom: "12px" } }],
  ["start margin", { layout: { marginLeft: "12px" } }],
];

/** A palette Tree · SideNav with one parent item open. */
async function mount(owner: "Tree" | "SideNav", itemType: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:rows",
        name: "Rows",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `row-layout-${Math.random()}`),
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
  const holdsItems = (id: string) =>
    root()
      .canvasInputs.get(id)!
      .children.some(
        (child) => root().typeOf(root().canvasInputs.get(child)!) === itemType,
      );
  const parent = () => records(itemType).find((item) => holdsItems(item.id))!;
  const leaf = () =>
    records(itemType)
      .filter((item) => !holdsItems(item.id) && item.id !== parent().id)
      .at(-1)!;
  const write = (id: string, fields: Fields & { props?: object }) => {
    const set = (values: object = {}) =>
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
        sizing: set(fields.sizing),
        layout: set(fields.layout),
      } as never),
    );
  };
  write(records(owner)[0]!.id, {
    props: { expandedKeys: [String(parent().props.id)] },
  });

  const host = document.body.appendChild(document.createElement("div"));
  host.style.width = "1000px";
  let react = createRoot(host);
  /** Every item's row, `[x, y, height, text x, text y]` from its owner's corner, per side. */
  const read = async () => {
    await act(async () => react.unmount());
    react = createRoot(host);
    await act(async () =>
      react.render(renderCatalogDom(root(), records(owner)[0]!.id)),
    );
    await expect
      .poll(() => host.querySelectorAll('[role="row"]').length)
      .toBeGreaterThan(2);
    const rows = [...host.querySelectorAll<HTMLElement>('[role="row"]')];
    const origin = host
      .querySelector('[role="treegrid"]')!
      .getBoundingClientRect();
    const canvasAt = (id: string) => {
      let x = 0;
      let y = 0;
      for (
        let cursor = root().canvasInputs.get(id);
        cursor && root().typeOf(cursor) !== owner;
        cursor = root().canvasInputs.get(cursor.parentId)
      ) {
        const rect = root().getGeometry([cursor.id]).get(cursor.id)!;
        x += rect.x;
        y += rect.y;
      }
      return { x, y };
    };
    const textOf = (id: string): string | undefined => {
      const node = root().canvasInputs.get(id)!;
      if (root().typeOf(node) === "Text") return id;
      for (const child of node.children) {
        if (root().typeOf(root().canvasInputs.get(child)!) === itemType)
          continue;
        const found = textOf(child);
        if (found) return found;
      }
      return undefined;
    };
    const canvas: Record<string, number[]> = {};
    const dom: Record<string, number[]> = {};
    for (const item of records(itemType)) {
      const key = String(item.props.id);
      const row = rows.find((r) => r.getAttribute("data-key") === key)!;
      const content = item.children.find(
        (child) => root().typeOf(root().canvasInputs.get(child)!) !== itemType,
      )!;
      const text = textOf(item.id)!;
      const at = canvasAt(content);
      const textAt = canvasAt(text);
      const rect = root().getGeometry([content]).get(content)!;
      canvas[key] = [at.x, at.y, rect.height, textAt.x, textAt.y].map(
        Math.round,
      );
      const box = row.getBoundingClientRect();
      const label = row
        .querySelector(`[data-catalog-id="${CSS.escape(text)}"]`)!
        .getBoundingClientRect();
      dom[key] = [
        box.x - origin.x,
        box.y - origin.y,
        box.height,
        label.x - origin.x,
        label.y - origin.y,
      ].map(Math.round);
    }
    return { canvas, dom };
  };
  return {
    workspace,
    root,
    parent,
    leaf,
    write,
    read,
    canvasData: (id: string) => catalogCanvasNodeData(root(), id),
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
] as const)
  for (const which of ["parent", "leaf"] as const)
    for (const [name, fields] of CASES)
      it(`${owner} ${which} item · ${name}: the rows sit as the DOM's`, async () => {
        const h = await mount(owner, itemType);
        try {
          h.write(h[which]().id, fields);
          const { canvas, dom } = await h.read();
          expect(canvas).toEqual(dom);
        } finally {
          await h.dispose();
        }
      });

it("Tree: the row follows an item's edit and its undo", async () => {
  const h = await mount("Tree", "TreeItem");
  try {
    const before = await h.read();
    h.write(h.parent().id, { sizing: { height: 70 } });
    const tall = await h.read();
    expect(tall.canvas).toEqual(tall.dom);
    expect(tall.canvas).not.toEqual(before.canvas);
    h.workspace.undo();
    const undone = await h.read();
    expect(undone.canvas).toEqual(before.canvas);
  } finally {
    await h.dispose();
  }
});

for (const [owner, itemType] of [
  ["Tree", "TreeItem"],
  ["SideNav", "SideNavItem"],
] as const)
  it(`${owner}: a parent item's paint and opacity are on its row`, async () => {
    const h = await mount(owner, itemType);
    try {
      h.write(h.parent().id, {
        visual: { backgroundColor: "#ff0000", opacity: 0.5 },
      });
      const item = h.parent();
      const content = item.children.find(
        (child) =>
          h.root().typeOf(h.root().canvasInputs.get(child)!) !== itemType,
      )!;
      const whole = h.canvasData(item.id);
      const row = h.canvasData(content);
      // Nothing on the column — its opacity would take the child rows along.
      expect(whole.box, "column paint").toBeUndefined();
      expect(whole.effects ?? [], "column effects").toEqual([]);
      expect(row.box?.fillColor, "row fill").toEqual(
        Float32Array.of(1, 0, 0, 1),
      );
      expect(row.effects, "row opacity").toEqual([
        expect.objectContaining({ type: "opacity", value: 0.5 }),
      ]);
      // A paint-only edit reaches the row.
      h.write(item.id, { visual: { backgroundColor: "#00ff00" } });
      expect(h.canvasData(content).box?.fillColor).toEqual(
        Float32Array.of(0, 1, 0, 1),
      );
    } finally {
      await h.dispose();
    }
  });

it("Tree: a held preview of an item's box styles is its row's, and ends with it", async () => {
  const h = await mount("Tree", "TreeItem");
  try {
    const item = h.parent().id;
    const content = h
      .parent()
      .children.find(
        (child) =>
          h.root().typeOf(h.root().canvasInputs.get(child)!) !== "TreeItem",
      )!;
    const height = (id: string) =>
      Math.round(h.root().getGeometry([id]).get(id)!.height);
    const before = [height(content), height(item)];
    h.root().previewRecord(item, { sizing: { height: 70 } });
    expect(height(content), "row").toBe(70);
    expect(height(item), "column").toBe(before[1]! + 70 - before[0]!);
    h.root().previewRecord(item);
    expect([height(content), height(item)]).toEqual(before);
  } finally {
    await h.dispose();
  }
});

it("Tree: the bound Canvas redraws the row after an edit of its item, and after its undo", async () => {
  const h = await mount("Tree", "TreeItem");
  try {
    const item = h.parent().id;
    const content = h
      .parent()
      .children.find(
        (child) =>
          h.root().typeOf(h.root().canvasInputs.get(child)!) !== "TreeItem",
      )!;
    const binding = bindCatalogCanvas(h.root(), h.root().pageRootRecords());
    try {
      const fill = () => getSkiaNode(content)?.box?.fillColor;
      const edit = (backgroundColor: string) => {
        h.write(item, { visual: { backgroundColor } });
        expect(binding.update().status).not.toBe("rebind-required");
      };
      edit("#ff0000");
      expect(fill()).toEqual(Float32Array.of(1, 0, 0, 1));
      edit("#00ff00");
      expect(fill()).toEqual(Float32Array.of(0, 1, 0, 1));
      h.workspace.undo();
      binding.update();
      expect(fill()).toEqual(Float32Array.of(1, 0, 0, 1));
      expect(getSkiaNode(item)?.box).toBeUndefined();
    } finally {
      binding.dispose();
    }
  } finally {
    await h.dispose();
  }
});
