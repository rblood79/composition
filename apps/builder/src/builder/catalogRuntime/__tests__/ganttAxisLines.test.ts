import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Shape } from "@composition/rendering";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { GANTT_ID } from "../../../../../../packages/shared/src/catalog/document/ganttOrigins";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { CATALOG_CELL_LINE_PROP } from "../../../../../../packages/shared/src/catalog/runtime/tableCellMerge";
import type { CatalogConsumerNode } from "../compositionRoot";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { tableTimelineShapes } from "../tableTimelineShapes";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A Gantt's time axis on the Canvas, line by line as the DOM draws it (2026-12-24 — the Preview is
 * checked live, `.agent/runs/2026-12-24-remaining-parity-2/artifacts/gantt`).
 *
 * The DOM's track is `inset: 0` in the cell's padding box: over the header Column's bottom line
 * (the Table's part rule — its own color) and over a row line a cell carries in its box. The
 * Canvas drew on the whole border box: a second header line in the border color over the
 * Column's, the periods' line half a pixel low, and — with a row line in the cell — the bars half
 * a pixel low and the grid a pixel into the next row.
 */
const BODY = "project:node:home-body" as NodeId;
const GANTT = "project:node:gantt" as NodeId;

async function gantt() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:gantt-axis" as EntryId<"project">,
        name: "Gantt axis",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `gantt-axis-${Math.random()}`),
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
  const records = [...workspace.root.canvasInputs.values()];
  const table = records.find(
    (node) => typeof node.props.catalogTimelineSource === "string",
  )!;
  const shapesOf = (
    node: CatalogConsumerNode,
    type: "Column" | "Cell",
    height: number,
  ) =>
    tableTimelineShapes(
      {
        node,
        type,
        rule: workspace.runtime.graph.library.rules.get(node.ruleId!)!,
        rect: { width: 700, height },
        authoredVisual: {},
        paintProps: { table: table.props, bodyY: 0, bodyHeight: 287 },
      },
      "sans-serif",
      (ref) => ref,
    );
  return { records, shapesOf };
}
const rects = (shapes: Shape[]) =>
  shapes.filter(
    (shape): shape is Extract<Shape, { type: "rect" }> => shape.type === "rect",
  );

describe("a Gantt's time axis draws in its cell's padding box", () => {
  it("the header: no line of its own under the units, the periods' line over the half", async () => {
    const { records, shapesOf } = await gantt();
    const axis = records.find(
      (node) =>
        node.ruleId === "Column" &&
        node.props.catalogTimelinePart !== undefined,
    )!;
    // (the Column is 64 with its 1px bottom line: the track is 63, a tier 31.5)
    const lines = rects(shapesOf(axis, "Column", 64)).filter(
      (shape) => shape.width === 700 && shape.height === 1,
    );
    expect(lines.map((line) => line.y)).toEqual([30.5]);
    const ticks = rects(shapesOf(axis, "Column", 64)).filter(
      (shape) => shape.width === 1 && Number(shape.height) > 1,
    );
    // (a period's tick over its line, a unit's down to the Column's line — and no further)
    const spans = [...new Set(ticks.map((tick) => `${tick.y}+${tick.height}`))];
    expect(spans).toContain("31.5+31.5");
    expect(
      spans.filter((span) => span !== "31.5+31.5" && span !== "0+30.5"),
    ).toEqual([]);
  }, 60_000);

  it("a body cell: 1px tick boxes from the tick, into the row line's pixel and no further", async () => {
    const { records, shapesOf } = await gantt();
    const cell = records.find(
      (node) =>
        node.ruleId === "Cell" && node.props.catalogTimelinePart !== undefined,
    )!;
    const { [CATALOG_CELL_LINE_PROP]: _line, ...unlined } = cell.props;
    const plain = shapesOf({ ...cell, props: unlined }, "Cell", 40);
    // (no stroked line: it stood half a pixel before the tick, with round caps)
    expect(
      plain.filter(
        (shape) => shape.type === "line" && shape.strokeAlpha === 0.4,
      ),
    ).toEqual([]);
    const ticks = rects(plain).filter((shape) => shape.fillAlpha === 0.4);
    expect(ticks.length).toBeGreaterThan(3);
    for (const tick of ticks)
      expect([tick.y, tick.width, tick.height]).toEqual([0, 1, 41]);

    // A cell carrying its row's line in its own box (41 tall): the track is the 40 over it.
    for (const kind of ["bottom", "clear"]) {
      const lined = shapesOf(
        { ...cell, props: { ...cell.props, [CATALOG_CELL_LINE_PROP]: kind } },
        "Cell",
        41,
      );
      for (const tick of rects(lined).filter(
        (shape) => shape.fillAlpha === 0.4,
      ))
        expect([kind, tick.height]).toEqual([kind, 41]);
      const row = rects(lined).filter(
        (shape) => shape.width === 700 && shape.height === 1,
      );
      expect([kind, row.map((line) => line.y)]).toEqual([
        kind,
        kind === "bottom" ? [40] : [],
      ]);
      // (a bar is centered in the 40, not the 41)
      const bars = lined.filter(
        (shape): shape is Extract<Shape, { type: "roundRect" }> =>
          shape.type === "roundRect",
      );
      expect(bars.length).toBeGreaterThan(0);
      const bar = bars[0]!;
      expect([kind, Number(bar.y) + Number(bar.height) / 2]).toEqual([
        kind,
        20,
      ]);
    }
  }, 60_000);

  it("the DOM's cell has no corner of its own (a virtual Table's every cell is an only child)", () => {
    const sheet = readFileSync(
      resolve(
        process.cwd(),
        "../../packages/shared/src/components/styles/Table.css",
      ),
      "utf8",
    );
    const block = /\n {2}\.react-aria-Cell \{([\s\S]*?)\n {2}\}/.exec(
      sheet,
    )?.[1];
    expect(block).toBeDefined();
    expect(block).not.toMatch(/border-radius/);
  });
});
