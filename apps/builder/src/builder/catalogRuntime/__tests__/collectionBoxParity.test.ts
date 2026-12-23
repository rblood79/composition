import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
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

async function open(type: string, width: number, height?: number) {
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
    props: {},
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

describe("palette collections: the Canvas reads the box the Preview draws", () => {
  it("a Table clips its header and rows to its rounded padding box (the sheet's `overflow: auto`)", async () => {
    const { scene, ofType } = await open("Table", 340);
    const table = getSkiaNode(ofType("Table")[0]!.id)!;
    expect(table.box?.borderRadius).toBe(6);
    // (inside the 1px border: the header's square background stays off the rounded border)
    expect([table.clipChildren, table.clipBorderInset]).toEqual([true, 1]);
    scene.dispose();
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
});
