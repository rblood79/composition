import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { manualBoxRule } from "../../../../../../packages/shared/src/catalog/document/manualBoxRules";
import { catalogSlotMarks } from "../../workspace/canvas/catalog/catalogChrome";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { CatalogCanvasScene } from "../canvasScene";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * Canvas ≠ Preview differences of the palette's collections found on 2026-12-24 (the Preview is
 * checked live — `.agent/runs/2026-12-24-preexisting-parity`): what the Canvas reads of their boxes.
 */
const BODY = "project:node:home-body" as NodeId;
const OWNER = "project:node:owner" as NodeId;

async function open(
  type: string,
  width: number,
  height?: number,
  props: Record<string, unknown> = {},
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:collection-box" as EntryId<"project">,
        name: "Collection box",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `collection-box-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  let next = 0;
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:c${++next}` as EntryId<K>;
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
    sizing: {
      width: { kind: "set", value: width },
      ...(height === undefined
        ? {}
        : { height: { kind: "set", value: height } }),
    },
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
  const records = [...workspace.root.canvasInputs.values()];
  const ofType = (name: string) =>
    records.filter((record) => workspace.root.typeOf(record) === name);
  /** The slot marks (editor chrome) of the records of type `name`. */
  const slotMarksOf = (name: string) => {
    const ids = new Set(ofType(name).map((record) => record.id));
    return catalogSlotMarks(
      workspace,
      scene.stream.boundsMap,
      scene.stream.hitBoundsMap,
    ).filter((mark) => ids.has(mark.identity));
  };
  return { workspace, scene, ofType, slotMarksOf };
}

/** A ListBoxItem's drawn row: its corners [tl, tr, br, bl] and the line under it (color · share). */
function rowOf(id: string) {
  const item = getSkiaNode(id)!;
  const radius = item.box?.borderRadius;
  const line = (item.children ?? []).find(
    (child) => child.type === "box" && child.height > 0 && child.height < 1,
  );
  const color = line?.box?.fillColor;
  return {
    corners: typeof radius === "number" ? Array(4).fill(radius) : [...radius!],
    line: color && [...color].map((channel) => Math.round(channel * 100) / 100),
  };
}

describe("palette collections: the Canvas reads the box the Preview draws", () => {
  it("a Table clips its header and rows to its rounded padding box (the sheet's `overflow: auto`)", async () => {
    const { scene, ofType } = await open("Table", 340);
    const table = getSkiaNode(ofType("Table")[0]!.id)!;
    expect(table.box?.borderRadius).toBe(6);
    // (inside the 1px border: the header's square background stays off the rounded border)
    expect([table.clipChildren, table.clipBorderInset]).toEqual([true, 1]);
    scene.dispose();
  });

  it("a scrolled Table keeps its header at the top of its box (the sheet's sticky header)", async () => {
    // Header 32 + a row 41 in a box 48 high: 10px of the rows is scrolled away.
    const { scene, ofType } = await open("Table", 340, 48);
    const table = ofType("Table")[0]!.id;
    const header = ofType("TableHeader")[0]!.id;
    const row = ofType("Row").at(-1)!.id;
    const top = (id: string) =>
      scene.stream.boundsMap.get(id)!.y - scene.stream.boundsMap.get(table)!.y;
    const before = { header: top(header), row: top(row) };
    expect(scene.scrollBy(table, 0, 10)).toBe(true);
    scene.sync();
    expect(top(header)).toBe(before.header);
    expect(top(row)).toBe(before.row - 10);
    // (the header is drawn after the rows it is stuck over)
    const starts = (
      scene.stream as unknown as {
        subtreeSpans: Map<string, { start: number }>;
      }
    ).subtreeSpans;
    expect(starts.get(header)!.start).toBeGreaterThan(starts.get(row)!.start);
    scene.dispose();
  });

  it("the sticky header is the DOM sheet's too — the same edge and inset", () => {
    const sheet = readFileSync(
      resolve(
        process.cwd(),
        "../../packages/shared/src/components/styles/Table.css",
      ),
      "utf8",
    );
    const block = /\n {4}\.react-aria-TableHeader \{([\s\S]*?)\n {6}\/\*/.exec(
      sheet,
    )?.[1];
    expect(block).toMatch(/position: sticky;/);
    expect(block).toMatch(/top: 0;/);
    const part = manualBoxRule("Table")!.parts!.find(
      (rule) => rule.childType === "TableHeader",
    )!;
    expect(part.layout).toEqual({ position: "sticky", insetTop: "0px" });
  });

  it("an empty slot of no height (the Table's footer) is marked inside the Table's box, not where the clipped rows would end", async () => {
    // (The footer has no height, so it has no clipped box of its own: its band was drawn at its own
    //  place whatever clipped it — under a Table whose rows are cut at its height, over the page.)
    const roomy = await open("Table", 340);
    expect(roomy.slotMarksOf("TableFooter")).toHaveLength(1);
    roomy.scene.dispose();
    // Header 32 + a row 41 in a box 40 high: the footer is past the box.
    const short = await open("Table", 340, 40);
    expect(short.slotMarksOf("TableFooter")).toEqual([]);
    short.scene.dispose();
  });

  it("a standalone ListBox's lines sit under every item but the last, 12 in from each side", async () => {
    const { scene, ofType } = await open("ListBox", 200);
    const lines = ofType("ListBoxItem").map((record) => {
      const item = getSkiaNode(record.id)!;
      const line = (item.children ?? []).find(
        (child) => child.type === "box" && child.height > 0 && child.height < 1,
      );
      return (
        line && {
          x: line.x,
          bottom: line.y + line.height - item.height,
          right: item.width - (line.x + line.width),
        }
      );
    });
    expect(lines).toEqual([
      { x: 12, bottom: 0, right: 12 },
      { x: 12, bottom: 0, right: 12 },
      undefined,
    ]);
    scene.dispose();
  });

  // The ListBox rule's `[data-selected]:has(+ [data-selected])` · `[data-selected] + [data-selected]`.
  it("selected items that touch share square corners and a light line; a lone one keeps its corners and has none", async () => {
    const WHITE_30 = [1, 1, 1, 0.3];
    const all = await open("ListBox", 200, undefined, {
      selectionMode: "multiple",
      defaultSelectedKeys: "all",
    });
    const [first, second, third] = all
      .ofType("ListBoxItem")
      .map((record) => rowOf(record.id));
    const r = first!.corners[0] as number;
    expect(r).toBeGreaterThan(0);
    expect(first).toEqual({ corners: [r, r, 0, 0], line: WHITE_30 });
    expect(second).toEqual({ corners: [0, 0, 0, 0], line: WHITE_30 });
    // (the last item has no line — `:not(:last-child)`)
    expect(third).toEqual({ corners: [0, 0, r, r], line: undefined });
    all.scene.dispose();

    const keys = (await open("ListBox", 200))
      .ofType("ListBoxItem")
      .map((record) => String(record.props.id));
    // The first and the last: no selected item touches another.
    const apart = await open("ListBox", 200, undefined, {
      selectionMode: "multiple",
      defaultSelectedKeys: [keys[0]!, keys[2]!],
    });
    const rows = apart.ofType("ListBoxItem").map((record) => rowOf(record.id));
    expect(rows.map((row) => row.corners)).toEqual([
      [r, r, r, r],
      [r, r, r, r],
      [r, r, r, r],
    ]);
    // (a selected item hides its line; the unselected middle keeps the border's)
    expect(rows[0]!.line).toBeUndefined();
    expect(rows[1]!.line).not.toEqual(WHITE_30);
    expect(rows[1]!.line).toBeDefined();
    apart.scene.dispose();
  });

  it("an item whose key leaves the selection parts from the item beside it", async () => {
    const { workspace, scene, ofType } = await open("ListBox", 200, undefined, {
      selectionMode: "multiple",
      defaultSelectedKeys: "all",
    });
    const items = ofType("ListBoxItem");
    const r = (rowOf(items[0]!.id).corners[0] as number) || 0;
    // The first two selected, by key: the third is no longer.
    const keys = items.map((record) => String(record.props.id));
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: OWNER }],
        props: {
          defaultSelectedKeys: { kind: "set", value: [keys[0]!, keys[1]!] },
        },
      }),
    );
    scene.sync();
    expect(items.map((record) => rowOf(record.id).corners)).toEqual([
      [r, r, 0, 0],
      [0, 0, r, r],
      [r, r, r, r],
    ]);
    scene.dispose();
  });

  it("an item whose own key changes parts from both neighbours (its key is its selection)", async () => {
    const keys = (await open("ListBox", 200))
      .ofType("ListBoxItem")
      .map((record) => String(record.props.id));
    const { workspace, scene, ofType } = await open("ListBox", 200, undefined, {
      selectionMode: "multiple",
      defaultSelectedKeys: keys,
    });
    const items = ofType("ListBoxItem");
    const r = rowOf(items[0]!.id).corners[0] as number;
    expect(rowOf(items[1]!.id).corners).toEqual([0, 0, 0, 0]);
    // The middle item's key is no longer one of the selected keys.
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(items[1]!.id)!.target],
        props: { id: { kind: "set", value: "renamed" } },
      }),
    );
    scene.sync();
    expect(items.map((record) => rowOf(record.id).corners)).toEqual([
      [r, r, r, r],
      [r, r, r, r],
      [r, r, r, r],
    ]);
    scene.dispose();
  });

  it("a radius written on a joined item keeps its corners (inline in the DOM, over the sheet's 0) — the line stays", async () => {
    const { workspace, scene, ofType } = await open("ListBox", 200, undefined, {
      selectionMode: "multiple",
      defaultSelectedKeys: "all",
    });
    const items = ofType("ListBoxItem");
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(items[1]!.id)!.target],
        visual: { radius: { kind: "set", value: 4 } },
      }),
    );
    scene.sync();
    const middle = rowOf(items[1]!.id);
    expect(middle.corners).toEqual([4, 4, 4, 4]);
    expect(middle.line).toEqual([1, 1, 1, 0.3]);
    scene.dispose();
  });
});
