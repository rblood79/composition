import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  duplicateNodes,
  insertNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { resolveToken, type TokenRef } from "@composition/rendering";
import { activeComponentRulesTable } from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { catalogDerivedPropsDependents } from "../../../../../../packages/shared/src/catalog/runtime/presence";
import { TREE_ROW_KEY } from "../../../../../../packages/shared/src/catalog/rule/treeDom";
import type { CatalogConsumerNode } from "../compositionRoot";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { CatalogCanvasScene } from "../canvasScene";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * Selected rows that touch, on the Canvas as the sheet draws them (2026-12-24 — the Preview is
 * checked live, `.agent/runs/2026-12-24-remaining-parity-2`).
 *
 * The sheets read a row's neighbours with sibling selectors (`[data-selected]:has(+
 * [data-selected])` · `[data-selected] + [data-selected]`): the Canvas reads none, so each state a
 * neighbour decides is a derived value (`presence.ts`). A Tree's rows kept square corners where the
 * sheet rounds them, and a Table's 「Selection style」 highlight rows were painted as checkbox rows.
 */
const BODY = "project:node:home-body" as NodeId;
const OWNER = "project:node:owner" as NodeId;

async function open(type: string, props: Record<string, unknown> = {}) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:selection-join" as EntryId<"project">,
        name: "Selection join",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `selection-join-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  let next = 0;
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:j${++next}` as EntryId<K>;
  const entry: NodeEntry = {
    kind: "node",
    id: OWNER,
    definitionId: catalogPaletteDefinitionId(library, type),
    children: [],
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [
        key,
        { kind: "set", value },
      ]),
    ) as NodeEntry["props"],
    visual: {},
    sizing: { width: { kind: "set", value: 400 } },
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [entry],
      rootIds: [OWNER],
      newId,
    }),
  );
  const scene = new CatalogCanvasScene(workspace.root);
  const ofType = (name: string) =>
    [...workspace.root.canvasInputs.values()].filter(
      (record) => workspace.root.typeOf(record) === name,
    );
  const set = (values: Record<string, unknown>) => {
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: OWNER }],
        props: Object.fromEntries(
          Object.entries(values).map(([key, value]) => [
            key,
            { kind: "set", value },
          ]),
        ) as never,
      }),
    );
    scene.sync();
  };
  return { workspace, scene, ofType, set, newId };
}

const corners = (node: SkiaNodeData | undefined): number[] => {
  const radius = node?.box?.borderRadius ?? 0;
  return typeof radius === "number" ? Array(4).fill(radius) : [...radius];
};
const rgba = (color: Float32Array | undefined) =>
  color && [...color].map((channel) => Math.round(channel * 255) / 255);

describe("a Tree's selected rows", () => {
  /** The shown rows in the drawn order: an item's row is its `TreeItemContent`'s node. */
  const rowsOf = (opened: Awaited<ReturnType<typeof open>>) => {
    const { workspace } = opened;
    const get = (id: string) => workspace.root.canvasInputs.get(id);
    const rows: { key: string; corners: number[] }[] = [];
    const visit = (record: CatalogConsumerNode) => {
      for (const id of record.children) {
        const child = get(id);
        if (!child || workspace.root.typeOf(child) !== "TreeItem") continue;
        if (child.hidden) continue;
        const content = child.children
          .map(get)
          .find(
            (part) => part && workspace.root.typeOf(part) === "TreeItemContent",
          )!;
        rows.push({
          key: String(child.props.id),
          corners: corners(getSkiaNode(content.id)),
        });
        visit(child);
      }
    };
    visit(opened.ofType("Tree")[0]!);
    return rows;
  };

  it("take the sheet's corner, square between two that touch in the drawn order", async () => {
    // (the sheet's row corner — `var(--radius-sm)`; the Canvas's is the same step)
    const sheet = (
      activeComponentRulesTable().Tree!.partStateStyles![TREE_ROW_KEY] as {
        borderRadius: { default: string };
      }
    ).borderRadius.default;
    expect(sheet).toBe("var(--radius-sm)");

    const one = await open("Tree", {
      selectionMode: "multiple",
      defaultSelectedKeys: ["item-2"],
    });
    const lone = rowsOf(one).find((row) => row.key === "item-2")!;
    const r = lone.corners[0]!;
    expect(r).toBe(4);
    expect(lone.corners).toEqual([r, r, r, r]);
    one.scene.dispose();

    // Every row selected, the parent open: the parent's row, its child's, the next top row's.
    const all = await open("Tree", {
      selectionMode: "multiple",
      defaultSelectedKeys: "all",
      expandedKeys: ["item-1"],
    });
    expect(rowsOf(all)).toEqual([
      { key: "item-1", corners: [r, r, 0, 0] },
      { key: "item-1-1", corners: [0, 0, 0, 0] },
      { key: "item-2", corners: [0, 0, r, r] },
    ]);
    // The parent closed: its row touches the next top row's.
    all.set({ expandedKeys: [] });
    expect(rowsOf(all)).toEqual([
      { key: "item-1", corners: [r, r, 0, 0] },
      { key: "item-2", corners: [0, 0, r, r] },
    ]);
    // Open again, the child between them no longer selected: no two touch.
    all.set({
      expandedKeys: ["item-1"],
      defaultSelectedKeys: ["item-1", "item-2"],
    });
    expect(rowsOf(all).map((row) => row.corners)).toEqual([
      [r, r, r, r],
      [r, r, r, r],
      [r, r, r, r],
    ]);
    all.scene.dispose();
  });

  it("a selected parent row's chevron keeps the row's neutral color (the DOM Icon's own)", async () => {
    const { workspace, scene, ofType } = await open("Tree", {
      selectionMode: "multiple",
      defaultSelectedKeys: ["item-1"],
    });
    const item = ofType("TreeItem").find(
      (record) => record.props.id === "item-1",
    )!;
    const get = (id: string) => workspace.root.canvasInputs.get(id)!;
    const button = item.children
      .map(get)
      .flatMap((part) => part.children.map(get))
      .find(
        (part) =>
          workspace.root.typeOf(part) === "Button" &&
          part.props.slot === "chevron",
      )!;
    const glyph = button.children
      .map(get)
      .find((part) => workspace.root.typeOf(part) === "Icon")!;
    const neutral = String(
      resolveToken("{color.neutral}" as TokenRef, "light"),
    );
    expect(glyph.derivedProps?.color).toBe(neutral);
    scene.dispose();
  });

  it("a row whose own key changes parts from its neighbours; a radius written on a row stays", async () => {
    const { workspace, scene, ofType } = await open("Tree", {
      selectionMode: "multiple",
      defaultSelectedKeys: ["item-1", "item-1-1", "item-2"],
      expandedKeys: ["item-1"],
    });
    const child = ofType("TreeItem").find(
      (record) => record.props.id === "item-1-1",
    )!;
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(child.id)!.target],
        props: { id: { kind: "set", value: "renamed" } },
      }),
    );
    scene.sync();
    expect(rowsOf({ workspace, scene, ofType } as never)).toEqual([
      { key: "item-1", corners: [4, 4, 4, 4] },
      { key: "renamed", corners: [4, 4, 4, 4] },
      { key: "item-2", corners: [4, 4, 4, 4] },
    ]);
    scene.dispose();

    const written = await open("Tree", {
      selectionMode: "multiple",
      defaultSelectedKeys: "all",
    });
    const first = written
      .ofType("TreeItem")
      .find((record) => record.props.id === "item-1")!;
    written.workspace.execute(
      setFields({
        targets: [written.workspace.itemOfRecord(first.id)!.target],
        visual: { radius: { kind: "set", value: 12 } },
      }),
    );
    written.scene.sync();
    expect(rowsOf(written)).toEqual([
      { key: "item-1", corners: [12, 12, 12, 12] },
      { key: "item-2", corners: [0, 0, 4, 4] },
    ]);
    written.scene.dispose();
  });
});

describe("a Tree row's child rows change: the row after them joins the new last one", () => {
  /** A Tree whose first item is open and holds three child rows. */
  async function tree() {
    const opened = await open("Tree", {
      selectionMode: "multiple",
      expandedKeys: ["item-1"],
    });
    const { workspace, scene, ofType, newId } = opened;
    const idOf = (key: string) =>
      (
        workspace.itemOfRecord(
          ofType("TreeItem").find((record) => record.props.id === key)!.id,
        )!.target as { id: NodeId }
      ).id;
    const childKeys = () => {
      const parent = ofType("TreeItem").find(
        (record) => record.props.id === "item-1",
      )!;
      return parent.children
        .map((id) => workspace.root.canvasInputs.get(id)!)
        .filter((record) => workspace.root.typeOf(record) === "TreeItem")
        .map((record) => String(record.props.id));
    };
    for (let more = 0; more < 2; more += 1)
      workspace.execute(
        duplicateNodes({ ids: [idOf(childKeys().at(-1)!)], newId }),
      );
    scene.sync();
    /** The corners of the row after the children — `item-2`'s. */
    const after = () => {
      const item = ofType("TreeItem").find(
        (record) => record.props.id === "item-2",
      )!;
      const content = item.children
        .map((id) => workspace.root.canvasInputs.get(id)!)
        .find((part) => workspace.root.typeOf(part) === "TreeItemContent")!;
      return corners(getSkiaNode(content.id));
    };
    return { ...opened, idOf, childKeys, after };
  }

  it("a selected last child duplicated, removed, hidden", async () => {
    const t = await tree();
    const kids = t.childKeys();
    expect(kids).toHaveLength(3);
    // Every row selected: the next row joins the last child.
    t.set({ defaultSelectedKeys: ["item-1", ...kids, "item-2"] });
    expect(t.after()).toEqual([0, 0, 4, 4]);
    // The last child duplicated — the copy's key is not selected: the next row parts from it.
    t.workspace.execute(
      duplicateNodes({ ids: [t.idOf(kids.at(-1)!)], newId: t.newId }),
    );
    t.scene.sync();
    expect(t.childKeys()).toHaveLength(4);
    expect(t.after()).toEqual([4, 4, 4, 4]);
    // The copy removed: the selected child is the last again.
    t.workspace.execute(
      removeTargets({
        targets: [{ kind: "node", id: t.idOf(t.childKeys().at(-1)!) }],
      }),
    );
    t.scene.sync();
    expect(t.after()).toEqual([0, 0, 4, 4]);
    // The last child no longer selected, then hidden: the next row joins the one before it.
    t.set({ defaultSelectedKeys: ["item-1", ...kids.slice(0, 2), "item-2"] });
    expect(t.after()).toEqual([4, 4, 4, 4]);
    t.workspace.execute(
      removeTargets({
        targets: [{ kind: "node", id: t.idOf(kids.at(-1)!) }],
      }),
    );
    t.scene.sync();
    expect(t.after()).toEqual([0, 0, 4, 4]);
    t.scene.dispose();
  });
});

describe("a Table's 「Selection style」 highlight rows", () => {
  /** A Table of three body rows, its row keys in order. */
  async function table(props: Record<string, unknown>) {
    const opened = await open("Table", props);
    const { workspace, scene, ofType, newId } = opened;
    const bodyRows = () =>
      ofType("Row").filter((record) => {
        const parent = workspace.root.canvasInputs.get(record.parentId!);
        return !!parent && workspace.root.typeOf(parent) === "TableBody";
      });
    for (let more = 0; more < 2; more += 1)
      workspace.execute(
        duplicateNodes({
          ids: [
            (
              workspace.itemOfRecord(bodyRows().at(-1)!.id)!.target as {
                id: NodeId;
              }
            ).id,
          ],
          newId,
        }),
      );
    scene.sync();
    const keys = () => bodyRows().map((record) => String(record.props.id));
    /** Each row's drawn fill, its words' color and the 1px accent lines on its sides. */
    const drawn = () =>
      bodyRows().map((record) => {
        const node = getSkiaNode(record.id)!;
        const width = node.width;
        const height = node.paintHeight ?? node.height;
        const lines = (node.children ?? []).filter(
          (part) =>
            part.type === "box" &&
            (Math.round(part.width) === 1 || Math.round(part.height) === 1),
        );
        const side = (name: string) =>
          lines.some((line) =>
            name === "left"
              ? line.x === 0 && Math.round(line.width) === 1
              : name === "right"
                ? Math.round(line.x + line.width) === Math.round(width) &&
                  Math.round(line.width) === 1
                : name === "top"
                  ? line.y === 0 && Math.round(line.height) === 1
                  : Math.round(line.y + line.height) ===
                      Math.round(height) - 1 && Math.round(line.height) === 1,
          );
        // (the row's words: the first text drawn under it — a cell's own, or its Text child's)
        const textOf = (id: string): Float32Array | undefined => {
          const drawnNode = getSkiaNode(id);
          const own =
            drawnNode?.text?.color ??
            (drawnNode?.children ?? []).find((part) => part.type === "text")
              ?.text?.color;
          if (own) return own;
          for (const child of workspace.root.canvasInputs.get(id)?.children ??
            []) {
            const found = textOf(child);
            if (found) return found;
          }
          return undefined;
        };
        return {
          fill: rgba(node.box?.fillColor),
          text: rgba(textOf(record.id)),
          sides: ["top", "right", "bottom", "left"].filter(side).join(" "),
        };
      });
    return { ...opened, keys, drawn };
  }
  // (the sheet's `color-mix(in srgb, var(--accent) 10%, var(--bg))` — the accent's tenth over the
  //  base, light theme `#1073cc` over white = `#e7f1fa` in the Builder)
  const channels = (token: string) => {
    const hex = String(resolveToken(token as TokenRef, "light")).slice(1);
    return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
  };
  const ACCENT = [...channels("{color.accent}"), 255];
  const WASH = [
    ...channels("{color.accent}").map((value, at) =>
      Math.round(value * 0.1 + channels("{color.base}")[at]! * 0.9),
    ),
    255,
  ];

  it("a selected row is the accent's wash with a 1px accent line around the rows that touch", async () => {
    const t = await table({
      selectionMode: "multiple",
      selectionStyle: "highlight",
    });
    const [first, second, third] = t.keys();
    t.set({ defaultSelectedKeys: [first, second, third] });
    const all = t.drawn();
    for (const row of all) {
      expect(row.fill!.map((c) => Math.round(c * 255))).toEqual(WASH);
      // (the words stay the neutral color — not the checkbox style's on-accent white)
      expect(row.text!.map((c) => Math.round(c * 255))).toEqual([
        ...channels("{color.neutral}"),
        255,
      ]);
    }
    expect(all.map((row) => row.sides)).toEqual([
      "top right left",
      "right left",
      "right bottom left",
    ]);
    // The first and the last: each its own box.
    t.set({ defaultSelectedKeys: [first, third] });
    expect(t.drawn().map((row) => row.sides)).toEqual([
      "top right bottom left",
      "",
      "top right bottom left",
    ]);
    t.scene.dispose();
  });

  it("a row's change reaches the rows beside it — not every row of the Table", async () => {
    const t = await table({
      selectionMode: "multiple",
      selectionStyle: "highlight",
    });
    const root = t.workspace.root;
    const rows = t
      .ofType("Row")
      .filter(
        (record) =>
          root.typeOf(root.canvasInputs.get(record.parentId!)!) === "TableBody",
      );
    expect(rows.length).toBe(3);
    const rowsReached = (at: number) =>
      catalogDerivedPropsDependents(
        rows[at]!,
        (id) => root.canvasInputs.get(id),
        root.typeOf,
      )
        .filter((record) => root.typeOf(record) === "Row")
        .map((record) => rows.findIndex((row) => row.id === record.id));
    expect(rowsReached(0)).toEqual([1]);
    expect(rowsReached(1)).toEqual([0, 2]);
    expect(rowsReached(2)).toEqual([1]);
    t.scene.dispose();
  });

  it("the checkbox style keeps the accent fill and no line", async () => {
    const t = await table({ selectionMode: "multiple" });
    t.set({ defaultSelectedKeys: t.keys() });
    for (const row of t.drawn()) {
      expect(row.fill!.map((c) => Math.round(c * 255))).toEqual(ACCENT);
      expect(row.text!.map((c) => Math.round(c * 255))).toEqual([
        ...channels("{color.on-accent}"),
        255,
      ]);
      expect(row.sides).toBe("");
    }
    // The style set after the insert reaches the rows drawn already — and back.
    t.set({ selectionStyle: "highlight" });
    expect(t.drawn().map((row) => row.sides)).toEqual([
      "top right left",
      "right left",
      "right bottom left",
    ]);
    expect(t.drawn()[0]!.fill!.map((c) => Math.round(c * 255))).toEqual(WASH);
    t.set({ selectionStyle: "checkbox" });
    expect(t.drawn()[0]!.fill!.map((c) => Math.round(c * 255))).toEqual(ACCENT);
    t.scene.dispose();
  });
});
