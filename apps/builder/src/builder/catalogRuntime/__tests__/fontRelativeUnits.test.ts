import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type { NodeEntry } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { catalogCanvasNodeData } from "../canvasBinding";

/**
 * `em` (and `ch` · `ex`, the engine's half-em) on a box's own lengths is the box's own computed font
 * size — its declared size, else the one it inherits (CSS Values 4 §6.1.1). The engine has no font
 * size and read every one against 16: a `2em` wide frame under a 24px font was 32 on the Canvas and
 * 48 in the Preview.
 */
const set = <T>(value: T) => ({ kind: "set" as const, value });
const BODY = "project:node:home-body" as NodeEntry["id"];

type Frame = {
  id: string;
  parent?: string;
  visual?: Record<string, unknown>;
  layout?: Record<string, string>;
  sizing?: Record<string, number>;
};

async function layOut(frames: readonly Frame[]) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:em" as const,
        name: "EM",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `em-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const frameDefinition = catalogPaletteDefinitionId(
    workspace.runtime.graph.library,
    "frame",
  ) as NodeEntry["definitionId"];
  const idOf = (name: string) => `project:node:${name}` as NodeEntry["id"];
  const writes = (values: Record<string, unknown> | undefined) =>
    Object.fromEntries(
      Object.entries(values ?? {}).map(([key, value]) => [key, set(value)]),
    );
  const entry = (frame: Frame): NodeEntry =>
    ({
      kind: "node",
      id: idOf(frame.id),
      definitionId: frameDefinition,
      children: frames
        .filter((each) => each.parent === frame.id)
        .map((each) => idOf(each.id)),
      props: {},
      visual: writes(frame.visual),
      layout: writes(frame.layout),
      sizing: writes(frame.sizing),
      descendantOverrides: [],
    }) as unknown as NodeEntry;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: frames.map(entry),
      rootIds: frames
        .filter((each) => !each.parent)
        .map((each) => idOf(each.id)),
      newId: workspace.newId,
    }),
  );
  const recordOf = (name: string) =>
    [...workspace.root.canvasInputs.values()].find(
      (each) => each.sourceId === idOf(name),
    )!;
  return Object.assign(
    (name: string) => {
      const record = recordOf(name);
      return workspace.root.getGeometry([record.id]).get(record.id)!;
    },
    {
      /** Write a node's visual keys (one step, as the Styles panel). */
      write: (name: string, visual: Record<string, unknown>) =>
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: idOf(name) }],
            visual: Object.fromEntries(
              Object.entries(visual).map(([key, value]) => [key, set(value)]),
            ),
          }),
        ),
      /** The Canvas transform matrix's x translation (CanvasKit row-major 3×3). */
      translateX: (name: string) =>
        catalogCanvasNodeData(workspace.root, recordOf(name).id).transform![2],
    },
  );
}

describe("em is the box's own font size", () => {
  it("a box's own declared size: width · min-height", async () => {
    const rect = await layOut([
      { id: "box", visual: { fontSize: 24, width: "2em", minHeight: "1.5em" } },
    ]);
    expect(rect("box").width).toBe(48);
    expect(rect("box").height).toBe(36);
  });

  it("an inherited size: a box without its own font reads its nearest declaring ancestor's", async () => {
    const rect = await layOut([
      { id: "outer", visual: { fontSize: 20 } },
      { id: "middle", parent: "outer" },
      { id: "inner", parent: "middle", visual: { width: "3em" } },
    ]);
    expect(rect("inner").width).toBe(60);
  });

  it("a child's own size wins over its parent's", async () => {
    const rect = await layOut([
      { id: "outer", visual: { fontSize: 20 } },
      { id: "inner", parent: "outer", visual: { fontSize: 10, width: "4em" } },
    ]);
    expect(rect("inner").width).toBe(40);
  });

  it("ch is the engine's half em of the box's own size", async () => {
    const rect = await layOut([
      { id: "box", visual: { fontSize: 24, width: "10ch" } },
    ]);
    expect(rect("box").width).toBe(120);
  });

  it("rem stays the root's 16", async () => {
    const rect = await layOut([
      { id: "box", visual: { fontSize: 24, width: "2rem" } },
    ]);
    expect(rect("box").width).toBe(32);
  });

  it("an authored transform on the Canvas: translateX(1em) at the box's own size", async () => {
    const rect = await layOut([
      { id: "outer", visual: { fontSize: 24 } },
      {
        id: "box",
        parent: "outer",
        visual: { transform: "translateX(1em)" },
        sizing: { width: 10, height: 10 },
      },
    ]);
    expect(rect.translateX("box")).toBeCloseTo(24, 4);
  });

  it("an ancestor's font edit re-lays the em box under it (and its transform)", async () => {
    const rect = await layOut([
      { id: "outer", visual: { fontSize: 20 } },
      { id: "inner", parent: "outer", visual: { width: "3em" } },
      {
        id: "moved",
        parent: "outer",
        visual: { transform: "translateX(1em)" },
        sizing: { width: 10, height: 10 },
      },
    ]);
    expect(rect("inner").width).toBe(60);
    rect.write("outer", { fontSize: 30 });
    expect(rect("inner").width).toBe(90);
    expect(rect.translateX("moved")).toBeCloseTo(30, 4);
  });
});
