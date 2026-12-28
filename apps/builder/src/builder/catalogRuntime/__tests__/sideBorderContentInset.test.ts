import { GANTT_GROUP } from "../../../../../../packages/shared/src/catalog/rule/tableTimeline";
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { GANTT_ID } from "../../../../../../packages/shared/src/catalog/document/ganttOrigins";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { CatalogCanvasScene } from "../canvasScene";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A box with a line on some sides only starts its own words and glyphs inside each side's own
 * width (2026-12-24). A Gantt's task-name column is pinned: its cells have a 1px line at the end
 * alone (`border-width: 0 1px 0 0`). The Canvas read the border as one width on every side and drew
 * the name and its chevron 1px in from the start, where the Preview's start at the padding.
 */
const BODY = "project:node:home-body" as NodeId;
const GANTT = "project:node:gantt" as NodeId;

describe("a box's content starts inside each side's own border width", () => {
  it("a Gantt's task-name cell: the name at its padding, the chevron in its square", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:side-border" as EntryId<"project">,
          name: "Side border",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `side-border-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1920, height: 1080 },
        autosaveSchedule: () => {},
      },
    );
    const entry: NodeEntry = {
      kind: "node",
      id: GANTT,
      definitionId: GANTT_ID,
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
        rootIds: [GANTT],
        newId: workspace.newId,
      }),
    );
    const scene = new CatalogCanvasScene(workspace.root);
    // The task-name column's cells — the pinned column's, drawn with a line at the end alone. A
    // parent row's has a chevron, a leaf's has none.
    const cells = [...workspace.root.canvasInputs.values()].filter((record) => {
      if (workspace.root.typeOf(record) !== "Cell") return false;
      const node = getSkiaNode(record.id);
      return (
        node?.box?.strokeWidths?.join() === "0,1,0,0" &&
        (node.children ?? []).some((part) => part.type === "text")
      );
    });
    expect(cells.length).toBeGreaterThan(1);
    const drawn = cells.map((record) => {
      const node = getSkiaNode(record.id)!;
      const parts = (node.children ?? []) as SkiaNodeData[];
      const text = parts.find((part) => part.type === "text")?.text;
      const chevron = parts.find((part) => part.type === "icon_path")?.iconPath;
      const start = Number(catalogBoxModel(record).padding?.left ?? 0);
      return {
        // (the line is on the end side alone)
        strokes: node.box?.strokeWidths,
        // S2 cell `controlFont()` — normal 400; a group's name (it has a chevron) is bold (`GANTT_GROUP`)
        weight: text?.fontWeight,
        // the name starts at the cell's start padding (indent + the chevron's square + gap)
        textInset: (text?.paddingLeft ?? NaN) - start,
        // the chevron's centre: half its 1lh square (18) before the 4px gap, from the padding edge
        chevronFromText:
          chevron === undefined ? undefined : start - 4 - 9 - chevron.cx,
      };
    });
    for (const cell of drawn) {
      expect(cell.strokes).toEqual([0, 1, 0, 0]);
      expect(cell.weight).toBe(
        cell.chevronFromText === undefined ? 400 : GANTT_GROUP.nameWeight,
      );
      expect(cell.textInset).toBe(0);
      if (cell.chevronFromText !== undefined)
        expect(cell.chevronFromText).toBe(0);
    }
    // (the sample has rows with a chevron and rows without)
    expect(drawn.some((cell) => cell.chevronFromText !== undefined)).toBe(true);
    expect(drawn.some((cell) => cell.chevronFromText === undefined)).toBe(true);
    scene.dispose();
  }, 60_000);

  it("the DOM's chevron button is the cell's line square, as a leaf row's blank is", () => {
    // (`1lh` on a `<button>` is the UA's own line — 16 at 13.33px — unless it takes the cell's font;
    //  the Canvas's square is the cell's 18, `tableTreeCell.ts`.)
    const sheet = readFileSync(
      resolve(
        process.cwd(),
        "../../packages/shared/src/components/styles/Table.css",
      ),
      "utf8",
    );
    const block =
      /\.react-aria-Cell \.table-tree-chevron \{([\s\S]*?)\n {4}&\[data-focus-visible\]/.exec(
        sheet,
      )?.[1];
    expect(block).toMatch(/font-size: inherit;/);
    expect(block).toMatch(/line-height: inherit;/);
    expect(block).toMatch(/inline-size: 1lh;/);
  });
});
