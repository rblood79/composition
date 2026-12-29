import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { catalogCanvasNodeData } from "../canvasBinding";
import type { CatalogTextMeasure } from "../compositionRoot";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * Badge `isDot`: the box (selection · layout) and the painted dot are the rule's `[data-dot]` square at
 * every size — before, the box kept the words' width and the size's minimum height, the dot was 12.
 */
const BODY = "project:node:home-body" as NodeId;
const BADGE = "project:node:badge" as NodeId;
const measure: CatalogTextMeasure = (value, font) => ({
  width: value.length * font.fontSize * 0.5,
  exactWidth: value.length * font.fontSize * 0.5,
  minWidth: value.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});

async function place() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:badge-dot" as EntryId<"project">,
        name: "Badge dot",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `badge-dot-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
      textMeasure: measure,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: BADGE,
          definitionId:
            "lib:definition:origin-component-badge" as LibraryDefinitionId,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [BADGE],
      newId: workspace.newId,
    }),
  );
  const { root } = workspace;
  const id = String(root.recordsOfSource(BADGE)[0]!);
  const write = (props: Record<string, string | boolean>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: BADGE }],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set" as const, value },
          ]),
        ),
      }),
    );
  const box = () => {
    const { width, height } = root.getGeometry([id]).get(id)!;
    return { width, height };
  };
  /** The painted dot: the deepest filled box. */
  const dot = () => {
    const find = (data: SkiaNodeData): SkiaNodeData | undefined =>
      (data.children ?? []).map(find).find(Boolean) ??
      (data.box?.borderRadius ? data : undefined);
    return find(catalogCanvasNodeData(root, id))!;
  };
  return { write, box, dot };
}

describe("Badge isDot", () => {
  it("its box and dot are the rule's square at each size; off again it holds its words", async () => {
    const { write, box, dot } = await place();
    const words = box();
    for (const [size, side] of [
      ["XS", 8],
      ["S", 8],
      ["M", 10],
      ["L", 12],
      ["XL", 14],
    ] as const) {
      write({ isDot: true, size });
      expect(box(), size).toEqual({ width: side, height: side });
      expect(dot(), size).toMatchObject({
        width: side,
        height: side,
        box: { borderRadius: side / 2 },
      });
    }
    write({ isDot: false, size: "S" });
    expect(box()).toEqual(words);
  });

  it("outline draws the variant's edge", async () => {
    const { write, dot } = await place();
    write({ isDot: true });
    expect(dot().box?.strokeWidth ?? 0).toBe(0);
    write({ fillStyle: "outline" });
    expect(dot().box?.strokeWidth).toBe(1);
  });
});
