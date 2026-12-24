import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogLibrary,
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { CatalogCanvasScene } from "../canvasScene";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A box's line is painted as wide as the border it is laid out with (2026-12-24).
 *
 * The layout reads a rule's root border as the definition gives it — the container's own width
 * first (`ruleDefinition.ts` `borderAt`: a ListBox's `{border.width.hairline}`, 0.5px), then the
 * size's. The Canvas paint read the size's alone and fell back to the thin 1px: a ListBox's box
 * was laid out — and drawn by the DOM — with a half pixel line, and painted with a whole one.
 */
const BODY = "project:node:home-body" as NodeId;
const ROOT = "project:node:root" as NodeId;

async function open(library: CatalogLibrary, type: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:border-width" as EntryId<"project">,
        name: "Border width",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `border-width-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  let next = 0;
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:b${++next}` as EntryId<K>;
  const entry: NodeEntry = {
    kind: "node",
    id: ROOT,
    definitionId: catalogPaletteDefinitionId(library, type),
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [entry],
      rootIds: [ROOT],
      newId,
    }),
  );
  return workspace;
}

/** Each drawn box whose one-width line differs from the border the engine laid it out with. */
function mismatches(workspace: CatalogWorkspace): string[] {
  const scene = new CatalogCanvasScene(workspace.root);
  const out: string[] = [];
  const px = (text: unknown) => Number.parseFloat(String(text ?? 0)) || 0;
  const get = (id: string | undefined) =>
    id === undefined ? undefined : workspace.root.canvasInputs.get(id);
  const shown = (record: ReturnType<typeof get>): boolean =>
    !record || (!record.hidden && shown(get(record.parentId ?? undefined)));
  for (const record of workspace.root.canvasInputs.values()) {
    if (!shown(record)) continue;
    const box = getSkiaNode(record.id)?.box;
    // (a line on some sides only is drawn per side — `sideBorderContentInset.test.ts`; a dashed
    //  one is the editor's empty drop spot — a Skeleton, an ImageCoordinator: no document paint)
    if (
      !box?.strokeColor ||
      box.strokeColor[3] === 0 ||
      box.strokeWidths ||
      box.strokeStyle === "dashed"
    )
      continue;
    const input = JSON.parse(
      workspace.root.getAppliedLayoutInput(record.id) ?? "{}",
    ) as Record<string, unknown>;
    if (input.display === "none") continue;
    // (a fixed box holding nothing — a toggle's indicator its owner draws: its line is inside
    //  the square, nothing is laid out by it)
    const fixed = (key: string) => /^\d+(\.\d+)?px$/.test(String(input[key]));
    if (!record.children.length && fixed("width") && fixed("height")) continue;
    const laid = ["borderTop", "borderRight", "borderBottom", "borderLeft"].map(
      (side) => px(input[side]),
    );
    const painted = box.strokeWidth ?? 0;
    if (laid.some((width) => width !== painted))
      out.push(
        `${workspace.root.typeOf(record)}: painted ${painted}, laid out ${laid.join(" ")}`,
      );
  }
  scene.dispose();
  return out;
}

describe("a box's line is as wide as the border it is laid out with", () => {
  it("a ListBox's hairline", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = await open(library, "ListBox");
    const root = [...workspace.root.canvasInputs.values()].find(
      (record) => record.sourceId === ROOT,
    )!;
    const scene = new CatalogCanvasScene(workspace.root);
    expect(root.visual.borderWidth).toBe(0.5);
    expect(getSkiaNode(root.id)?.box?.strokeWidth).toBe(0.5);
    scene.dispose();
  });

  it("every palette type", async () => {
    const library = await buildCodeCatalogLibrary();
    const seen = new Set<string>();
    const found: string[] = [];
    let opened = 0;
    for (const definition of library.definitions.values()) {
      if (seen.has(definition.name)) continue;
      seen.add(definition.name);
      let workspace: CatalogWorkspace;
      try {
        workspace = await open(library, definition.name);
      } catch {
        // (not a palette type, or one the page body does not take)
        continue;
      }
      opened += 1;
      found.push(
        ...new Set(
          mismatches(workspace).map((line) => `${definition.name} › ${line}`),
        ),
      );
    }
    expect(found).toEqual([]);
    // (the sweep ran: the palette has well over a hundred types)
    expect(opened).toBeGreaterThan(100);
  }, 240_000);
});
