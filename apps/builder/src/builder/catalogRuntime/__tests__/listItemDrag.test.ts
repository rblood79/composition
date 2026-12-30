import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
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
      hitBounds: (id: string) => scene.stream.hitBoundsMap.get(id),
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

  // 2026-12-30: a card's menu · button takes its size from the card (`{assetMenuSize}`), so the origin kept
  // the whole slot and nothing in it could be dragged. The drop makes the slot's children nodes, then moves one.
  it("AssetCard: its description goes over its title, in one step", () => {
    const list = open("CheckboxGroup", "Checkbox");
    const { workspace } = list;
    const id = list.place("AssetCard");
    const root = [...workspace.recordsOfNode(id)][0]!;
    const content = () =>
      list
        .record(root)!
        .children.find((child) => list.typeOf(child) === "Content")!;
    const words = () =>
      list
        .record(content())!
        .children.map((child) => String(list.record(child)!.props.children));
    const before = words();
    const texts = () =>
      list
        .record(content())!
        .children.filter((child) => list.typeOf(child) === "Text");
    list.drag(texts()[1]!, texts()[0]!, { x: 0.05, y: 0.08 });
    const after = words();
    expect(after).not.toEqual(before);
    expect([...after].sort()).toEqual([...before].sort());
    workspace.undo();
    expect(words()).toEqual(before);
  });

  it("ProductCard: its button leaves the card for the page", () => {
    const list = open("CheckboxGroup", "Checkbox");
    const { workspace } = list;
    const heading = list.place("Heading");
    const id = list.place("ProductCard");
    const root = [...workspace.recordsOfNode(id)][0]!;
    const footer = list
      .record(root)!
      .children.find((child) => list.typeOf(child) === "Footer")!;
    const [button] = list.record(footer)!.children;
    const size = list.record(button!)!.props.size;
    list.drag(button!, [...workspace.recordsOfNode(heading)][0]!, {
      x: 0.5,
      y: 0.9,
    });
    expect(list.record(footer)!.children).toHaveLength(0);
    const body = list.record(root)!.parentId;
    const moved = list
      .record(body)!
      .children.filter((child) => list.typeOf(child) === "Button");
    expect(moved).toHaveLength(1);
    expect(list.record(moved[0]!)!.props.size).toBe(size);
    workspace.undo();
    expect(list.record(footer)!.children).toHaveLength(1);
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

  // A Carousel shows one slide: its track's length stands for the order, a part per slide.
  it.each([
    ["a little move", 0.6, [0, 1, 2]],
    ["a third", 0.85, [1, 0, 2]],
    ["two thirds", 1.17, [1, 2, 0]],
    ["past the track", 2.4, [1, 2, 0]],
  ])("the one slide shown, dragged %s", (_, x, places) => {
    const list = open("Carousel", "CarouselSlide");
    const before = list.order();
    expect(before).toHaveLength(3);
    const [first] = list.items();
    list.drag(first!, first!, { x, y: 0.5 });
    expect(list.order()).toEqual(places.map((at) => before[at]));
    if (x === 0.6) return;
    list.workspace.undo();
    expect(list.order()).toEqual(before);
  });

  it.each([
    ["down a third", { x: 0.5, y: 0.85 }, [1, 0, 2]],
    ["down two thirds", { x: 0.5, y: 1.17 }, [1, 2, 0]],
    ["to its side", { x: 0.85, y: 0.5 }, [0, 1, 2]],
  ])("a vertical Carousel's slide dragged %s", (_, to, places) => {
    const list = open("Carousel", "CarouselSlide");
    list.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: list.list }],
        props: { orientation: { kind: "set", value: "vertical" } },
      }),
    );
    const before = list.order();
    const [first] = list.items();
    list.drag(first!, first!, to);
    expect(list.order()).toEqual(places.map((at) => before[at]));
  });

  it("the one slide shown, copied (Alt) a third on", () => {
    const list = open("Carousel", "CarouselSlide");
    const before = list.order();
    const [first] = list.items();
    list.drag(first!, first!, { x: 0.85, y: 0.5 }, true);
    const after = list.order();
    expect(after).toHaveLength(4);
    expect([after[0], after[1], after[3]]).toEqual(before);
  });
});
