import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { setBorderSnapRatio, type Shape } from "@composition/rendering";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { GANTT_ID } from "../../../../../../packages/shared/src/catalog/document/ganttOrigins";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { activeComponentRulesTable } from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { GANTT_METRICS } from "../../../../../../packages/shared/src/catalog/rule/tableTimeline";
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

async function gantt(props: NodeEntry["props"] = {}) {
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
    props,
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
    width = 700,
  ) =>
    tableTimelineShapes(
      {
        node,
        type,
        rule: workspace.runtime.graph.library.rules.get(node.ruleId!)!,
        rect: { width, height },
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

  it("its boxes stand on the device px grid, each edge on its own — words and links keep their place", async () => {
    const { records, shapesOf } = await gantt();
    const column = records.find(
      (node) =>
        node.ruleId === "Column" &&
        node.props.catalogTimelinePart !== undefined,
    )!;
    const cells = records.filter(
      (node) =>
        node.ruleId === "Cell" && node.props.catalogTimelinePart !== undefined,
    );
    // (a track width the dates do not divide: every tick · bar end is at a fraction)
    const WIDTH = 1718.3;
    const all = () => [
      ...shapesOf(column, "Column", 64, WIDTH),
      ...cells.flatMap((cell) => shapesOf(cell, "Cell", 41, WIDTH)),
    ];
    const boxes = (shapes: Shape[]) =>
      shapes.filter(
        (
          shape,
        ): shape is Shape & {
          x: number;
          y: number;
          width: number;
          height: number;
        } =>
          ["rect", "roundRect", "gradient", "container"].includes(shape.type),
      );
    const edges = (shapes: Shape[]) =>
      boxes(shapes).flatMap((box) => [
        box.x,
        box.y,
        box.x + box.width,
        box.y + box.height,
      ]);
    const offGrid = (values: number[], ratio: number) =>
      values.filter(
        (value) => Math.abs(value * ratio - Math.round(value * ratio)) > 1e-6,
      );
    const free = all();
    // (unsnapped — a realm that sets no ratio: the edges are where the dates put them)
    expect(offGrid(edges(free), 2).length).toBeGreaterThan(10);
    for (const ratio of [1, 2]) {
      setBorderSnapRatio(ratio);
      try {
        const snapped = all();
        expect([ratio, offGrid(edges(snapped), ratio)]).toEqual([ratio, []]);
        // each edge is the nearest grid line to where it was: a 1px line stays 1px or the grid's step
        const before = boxes(free);
        const after = boxes(snapped);
        expect(after.length).toBe(before.length);
        after.forEach((box, at) => {
          const was = before[at]!;
          expect(box.x).toBe(Math.round(was.x * ratio) / ratio);
          expect(box.x + box.width).toBeCloseTo(
            Math.round((was.x + was.width) * ratio) / ratio,
            9,
          );
        });
        // words · dependency lines · milestones are not boxes: as given
        const others = (shapes: Shape[]) =>
          shapes.filter(
            (shape) =>
              !["rect", "roundRect", "gradient", "container"].includes(
                shape.type,
              ),
          );
        expect(others(snapped)).toEqual(others(free));
        // …and what a clip box holds stays where it was inside the box (a hatch's tile) and
        // fills the snapped box — a fraction short, the off day kept a bare sliver at its end.
        const clips = (shapes: Shape[]) =>
          shapes.filter(
            (shape): shape is Extract<Shape, { type: "container" }> =>
              shape.type === "container",
          );
        const place = (shape: Shape) => {
          const {
            width: _width,
            height: _height,
            ...rest
          } = shape as Shape & {
            width: number;
            height: number;
          };
          return rest;
        };
        expect(clips(snapped).length).toBeGreaterThan(0);
        let hatches = 0;
        clips(snapped).forEach((clip, at) => {
          const was = clips(free)[at]!;
          expect(clip.children.map(place)).toEqual(was.children.map(place));
          for (const child of clip.children) {
            // (a hatch — the box's own fill; a link's lines have no box to fill)
            if (child.type !== "gradient") continue;
            hatches += 1;
            expect(child.width).toBe(clip.width);
            expect(child.y + Number(child.height)).toBeCloseTo(
              Number(clip.height),
              9,
            );
          }
        });
        expect(hatches).toBeGreaterThan(0);
      } finally {
        setBorderSnapRatio(undefined);
      }
    }
  }, 60_000);

  it("an off-screen bar's button is as wide as the DOM's — its line inside the circle", async () => {
    // (a day's view: the tasks of the other days are off the axis)
    const { records, shapesOf } = await gantt({
      defaultScale: { kind: "set", value: "day" },
    });
    const cells = records.filter(
      (node) =>
        node.ruleId === "Cell" && node.props.catalogTimelinePart !== undefined,
    );
    const circles = cells
      .flatMap((cell) => shapesOf(cell, "Cell", 41))
      .filter(
        (shape): shape is Extract<Shape, { type: "circle" }> =>
          shape.type === "circle",
      );
    expect(circles.length).toBeGreaterThan(0);
    for (const circle of circles)
      expect(circle.radius * 2).toBe(GANTT_METRICS.offscreenChip);
    // its glyph is the weight of the DOM's — the chip is a RAC Button there, its weight the Button
    // sheet's (the active Button rule's default size); the Canvas drew 400
    const glyphs = cells
      .flatMap((cell) => shapesOf(cell, "Cell", 41))
      .filter(
        (shape): shape is Extract<Shape, { type: "text" }> =>
          shape.type === "text" && (shape.text === "›" || shape.text === "‹"),
      );
    expect(glyphs.length).toBe(circles.length);
    const button = activeComponentRulesTable().Button;
    const weight = button.sizes[button.defaultSize!]!.fontWeight;
    expect(weight).toBeGreaterThan(0);
    for (const glyph of glyphs) expect(glyph.fontWeight).toBe(weight);
    const sheet = readFileSync(
      resolve(
        process.cwd(),
        "../../packages/shared/src/components/styles/generated/Button.css",
      ),
      "utf8",
    );
    expect(
      /^\.react-aria-Button \{[\s\S]*?\n {2}font-weight: (\d+);/m.exec(
        sheet,
      )?.[1],
    ).toBe(String(weight));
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
