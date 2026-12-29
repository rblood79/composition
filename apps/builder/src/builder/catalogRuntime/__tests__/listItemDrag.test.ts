import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogCanvasGestures } from "../canvasGesture";
import { pickTopmostRecord } from "../canvasPick";
import { CatalogCanvasScene } from "../canvasScene";
import { listWorkspace } from "./support/listWorkspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: only a layout box took a drag on the Canvas. An item's own list was passed over: a
 * Checkbox dragged a little — back over its own place — left its group for the page, and a
 * ListBoxItem, which a page refuses, did not move at all.
 */
let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

function open(owner: string, item: string, bound = false) {
  const list = listWorkspace(library, engine, owner, item, bound);
  const { workspace } = list;
  /** Drag an item's centre to a point of another record's box (0..1 of its width · height). */
  const drag = (
    from: string,
    over: string,
    at: { x: number; y: number },
    copy = false,
  ) => {
    const scene = new CatalogCanvasScene(workspace.root);
    const gestures = new CatalogCanvasGestures({
      get records() {
        return workspace.root.domInputs;
      },
      graph: workspace.runtime.graph,
      bounds: (id: string) => scene.stream.boundsMap.get(id),
      pick: (x: number, y: number) =>
        pickTopmostRecord(scene.stream, x, y, scene.stream.hitBoundsMap.keys()),
      selection: () => workspace.session.getSnapshot().selection,
      itemOfRecord: (id: string) => workspace.itemOfRecord(id),
      editingContext: () => workspace.session.getSnapshot().editingContext,
      selectRecords: (ids: readonly string[]) => workspace.selectRecords(ids),
      breakpoint: () => workspace.session.getSnapshot().breakpoint,
      execute: (command: Parameters<typeof workspace.execute>[0]) => {
        workspace.execute(command);
      },
      newId: workspace.newId,
      guideLines: () => ({ x: [], y: [] }),
      reflow: () => {},
      spacingLive: () => {},
      ownFields: () => undefined,
      viewport: () => workspace.root.viewport,
    } as unknown as ConstructorParameters<typeof CatalogCanvasGestures>[0]);
    const start = scene.stream.boundsMap.get(from)!;
    const end = scene.stream.boundsMap.get(over)!;
    const x = start.x + start.width / 2;
    const y = start.y + start.height / 2;
    workspace.selectRecords([from]);
    gestures.beginMove(x, y, from, { copy });
    gestures.update(x + 6, y + 2, 1);
    gestures.update(end.x + end.width * at.x, end.y + end.height * at.y, 1);
    gestures.finish();
  };
  return {
    ...list,
    drag,
    order: () => list.items().map((id) => list.nodeOf(id)),
  };
}

/** [collection, item, its items stand side by side]. */
const LISTS: readonly (readonly [string, string, boolean])[] = [
  ["CheckboxGroup", "Checkbox", false],
  ["RadioGroup", "Radio", false],
  ["ToggleButtonGroup", "ToggleButton", true],
  ["ActionButtonGroup", "ActionButton", true],
  ["SegmentedControl", "SegmentedControlItem", true],
  ["Nav", "Link", true],
  ["Tree", "TreeItem", false],
  ["CardView", "Card", true],
  ["ListBox", "ListBoxItem", false],
  ["GridList", "GridListItem", false],
  ["SelectBoxGroup", "SelectBox", true],
  ["TagGroup", "Tag", true],
  ["Tabs", "Tab", true],
  ["Timeline", "TimelineItem", false],
  ["StepList", "Step", true],
];

describe("an item dragged on the Canvas", () => {
  it.each(LISTS)("%s: a little move leaves it where it is", (owner, item) => {
    const list = open(owner, item);
    const before = list.order();
    const parent = list.record(list.items()[0]!)!.parentId;
    list.drag(list.items()[0]!, list.items()[0]!, { x: 0.6, y: 0.6 });
    expect(list.order()).toEqual(before);
    expect(list.record(list.items()[0]!)!.parentId).toBe(parent);
  });

  it.each(LISTS)(
    "%s: past the last one it goes last",
    (owner, item, across) => {
      const list = open(owner, item);
      const [first, ...rest] = list.order();
      const last = list.items().at(-1)!;
      list.drag(
        list.items()[0]!,
        last,
        across ? { x: 0.92, y: 0.5 } : { x: 0.5, y: 0.92 },
      );
      expect(list.order()).toEqual([...rest, first]);
      list.workspace.undo();
      expect(list.order()).toEqual([first, ...rest]);
    },
  );

  it.each([
    ["CardView", "Card", { x: 0.92, y: 0.5 }],
    ["GridList", "GridListItem", { x: 0.5, y: 0.92 }],
  ])("%s: past the second it goes second", (owner, item, at) => {
    // (A Card is a layout box too: the next Card is a neighbour, not where the first one goes.)
    const list = open(owner, item);
    const [first, second, ...rest] = list.order();
    expect(rest.length).toBeGreaterThan(0);
    list.drag(list.items()[0]!, list.items()[1]!, at);
    expect(list.order()).toEqual([second, first, ...rest]);
  });

  it("a Checkbox dropped outside its group leaves it", () => {
    const list = open("CheckboxGroup", "Checkbox");
    list.workspace.selectRecords([]);
    const frame = list.place("Heading");
    const [first] = list.items();
    const id = list.nodeOf(first!);
    const heading = [...list.workspace.recordsOfNode(frame)][0]!;
    list.drag(first!, heading, { x: 0.5, y: 0.9 });
    const [record] = [...list.workspace.recordsOfNode(id)];
    expect(list.typeOf(list.record(record!)!.parentId)).toBe("body");
  });

  it("a bound list's row stays the one template", () => {
    const list = open("ListBox", "ListBoxItem", true);
    const before = list.rows();
    list.drag(list.items()[0]!, list.items().at(-1)!, { x: 0.5, y: 0.92 });
    expect(list.rows()).toEqual(before);
  });

  it("a copy (Alt) goes where it is dropped, with a key of its own", () => {
    const list = open("RadioGroup", "Radio");
    const count = list.items().length;
    list.drag(
      list.items()[0]!,
      list.items().at(-1)!,
      { x: 0.5, y: 0.92 },
      true,
    );
    const values = list.items().map((id) => list.record(id)!.props.value);
    expect(values).toHaveLength(count + 1);
    expect(new Set(values).size).toBe(count + 1);
  });
});
