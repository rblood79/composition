import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { CatalogCanvasGestures } from "../canvasGesture";
import { pickTopmostRecord } from "../canvasPick";
import { CatalogCanvasScene } from "../canvasScene";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: Buttons side by side on a page body (a block — its inline-level children sit on lines)
 * went to the front wherever they were dropped: the slot was read by height alone, as in a column.
 */
const BODY = "project:node:home-body" as NodeId;
const id = (name: string) => `project:node:${name}` as NodeId;

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

/** A page body with, by name: `b…` a Button 100 wide, `l…` one 800 wide, `w…` a full-width
 * one, `f…` a Heading (a block), `n…` one 200 wide. */
function open(names: readonly string[]) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:line-drop" as EntryId<"project">,
        name: "Line drop",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `line-drop-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const entries = names.map((name) => {
    const block = /^[fn]/.test(name);
    return {
      kind: "node",
      id: id(name),
      definitionId: block
        ? catalogPaletteDefinitionId(library, "Heading")
        : catalogPaletteDefinitionId(library, "Button"),
      children: [],
      props: {},
      visual: name.startsWith("w")
        ? { width: { kind: "set", value: "100%" } }
        : {},
      sizing: {
        height: { kind: "set", value: 40 },
        ...(name.startsWith("b") ? { width: { kind: "set", value: 100 } } : {}),
        ...(name.startsWith("n") ? { width: { kind: "set", value: 200 } } : {}),
        ...(name.startsWith("l") ? { width: { kind: "set", value: 800 } } : {}),
      },
      descendantOverrides: [],
    } as unknown as NodeEntry;
  });
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries,
      rootIds: names.map(id),
      newId: workspace.newId,
    }),
  );
  const scene = new CatalogCanvasScene(workspace.root);
  const gestures = new CatalogCanvasGestures({
    get records() {
      return workspace.root.domInputs;
    },
    graph: workspace.runtime.graph,
    bounds: (record) => scene.stream.boundsMap.get(record),
    pick: (x, y) =>
      pickTopmostRecord(scene.stream, x, y, scene.stream.hitBoundsMap.keys()),
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (record) => workspace.itemOfRecord(record),
    editingContext: () => workspace.session.getSnapshot().editingContext,
    selectRecords: (ids, options) => workspace.selectRecords(ids, options),
    breakpoint: () => workspace.session.getSnapshot().breakpoint,
    execute: (command) => {
      workspace.execute(command);
      scene.sync();
    },
    newId: workspace.newId,
    guideLines: () => ({ x: [], y: [] }),
    reflow: (target, patch) => {
      workspace.root.previewRecord(target, patch);
      scene.sync();
    },
    spacingLive: () => {},
    ownFields: (target) => workspace.readModel.ownFields(target),
    viewport: () => workspace.root.viewport,
  });
  const record = (name: string) => workspace.root.recordsOfSource(id(name))[0]!;
  const box = (name: string) => scene.stream.boundsMap.get(record(name))!;
  /** Drag the boxes from the middle of the first to a point; `at` = where over `over` (0 – 1). */
  const drag = (
    dragged: readonly string[],
    over: string,
    at: readonly [number, number],
    copy = false,
  ) => {
    workspace.selectRecords(dragged.map(record));
    const from = box(dragged[0]!);
    const to = box(over);
    const x = to.x + to.width * at[0];
    const y = to.y + to.height * at[1];
    gestures.beginMove(
      from.x + from.width / 2,
      from.y + from.height / 2,
      record(dragged[0]!),
      { copy },
    );
    gestures.update(x, y, 1);
    const line = gestures.preview()?.line;
    gestures.finish();
    return line;
  };
  const order = () =>
    (workspace.runtime.graph.getEntry(BODY) as NodeEntry).children.map(
      (child) => child.replace("project:node:", ""),
    );
  return { workspace, box, drag, order };
}
const stepsOf = (workspace: CatalogWorkspace, run: () => unknown) => {
  const before = workspace.runtime.historyDepth.undo;
  run();
  return workspace.runtime.historyDepth.undo - before;
};

describe("a drop on the lines of a block container", () => {
  it("the fixture: Buttons share a line, a full-width one and a Heading take their own", () => {
    const { box } = open(["b1", "b2", "f1", "w1", "w2"]);
    expect(box("b2").y).toBe(box("b1").y);
    expect(box("b2").x).toBeGreaterThan(box("b1").x);
    expect(box("w2").y).toBeGreaterThan(box("w1").y);
  });

  it.each([
    ["b1", "b3", 0.9, ["b2", "b3", "b1"]],
    ["b1", "b2", 0.9, ["b2", "b1", "b3"]],
    ["b3", "b1", 0.1, ["b3", "b1", "b2"]],
    ["b3", "b2", 0.1, ["b1", "b3", "b2"]],
  ] as const)("%s over %s at %s", (dragged, over, at, expected) => {
    const { workspace, drag, order } = open(["b1", "b2", "b3"]);
    let line: ReturnType<typeof drag>;
    expect(
      stepsOf(workspace, () => (line = drag([dragged], over, [at, 0.5]))),
    ).toBe(1);
    expect(order()).toEqual(expected);
    // (Between two boxes of a line: an upright line as tall as they are.)
    expect(line).toMatchObject({ width: 0, height: 40 });
    workspace.undo();
    expect(order()).toEqual(["b1", "b2", "b3"]);
  });

  it("put back where it was: no step", () => {
    const { workspace, drag, order } = open(["b1", "b2", "b3"]);
    expect(stepsOf(workspace, () => drag(["b2"], "b2", [0.6, 0.6]))).toBe(0);
    expect(order()).toEqual(["b1", "b2", "b3"]);
  });

  it("several together, and a copy", () => {
    const { drag, order } = open(["b1", "b2", "b3", "b4"]);
    drag(["b1", "b2"], "b4", [0.9, 0.5]);
    expect(order()).toEqual(["b3", "b4", "b1", "b2"]);
    drag(["b3"], "b4", [0.9, 0.5], true);
    expect(order().slice(0, 2)).toEqual(["b3", "b4"]);
    expect(order().slice(3)).toEqual(["b1", "b2"]);
  });

  it("the second line of a wrapped one", () => {
    const { box, drag, order } = open(["l1", "l2", "l3", "l4"]);
    expect(box("l2").y).toBe(box("l1").y);
    expect(box("l3").y).toBeGreaterThan(box("l1").y);
    drag(["l1"], "l4", [0.9, 0.5]);
    expect(order()).toEqual(["l2", "l3", "l4", "l1"]);
  });

  it.each([
    [["b2"], ["b1", "b3", "b2"]],
    [
      ["b1", "b3"],
      ["b2", "b4", "b1", "b3"],
    ],
  ] as const)(
    "past the last of a line with %j dragged out of it: the line is at its end",
    (dragged, expected) => {
      const names =
        dragged.length > 1 ? ["b1", "b2", "b3", "b4"] : ["b1", "b2", "b3"];
      const { drag, order, box } = open(names);
      const last = names.at(-1)!;
      const { x, width } = box(last);
      const line = drag(dragged, last, [1.5, 0.5]);
      expect(line).toMatchObject({ x: x + width, width: 0 });
      expect(order()).toEqual(expected);
    },
  );

  it("beside a block: above or below it by height, whatever the x", () => {
    const { drag, order } = open(["b1", "b2", "f1", "b3"]);
    const line = drag(["b1"], "f1", [0.02, 0.9]);
    expect(line).toMatchObject({ height: 0 });
    expect(order()).toEqual(["b2", "f1", "b1", "b3"]);
    drag(["b3"], "f1", [0.9, 0.1]);
    expect(order()).toEqual(["b2", "b3", "f1", "b1"]);
  });

  it("past the end of a line, right under a block: after its last box", () => {
    const { drag, order, box } = open(["f1", "b1", "b2", "b3"]);
    const past = (800 - box("b3").x) / box("b3").width;
    drag(["b1"], "b3", [past, 0.05]);
    expect(order()).toEqual(["f1", "b2", "b3", "b1"]);
  });

  it("beside a narrow block: its line, not the block under it", () => {
    const { drag, order } = open(["n1", "f1", "b1", "b2"]);
    drag(["b2"], "n1", [3.2, 0.3]);
    expect(order()).toEqual(["b2", "n1", "f1", "b1"]);
  });

  it("a stack (blocks, full-width Buttons) stays a column", () => {
    const { drag, order } = open(["f1", "w1", "w2", "f2"]);
    const line = drag(["f1"], "w2", [0.1, 0.9]);
    expect(line).toMatchObject({ height: 0 });
    expect(order()).toEqual(["w1", "w2", "f1", "f2"]);
  });
});
