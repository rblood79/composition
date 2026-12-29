/**
 * 2026-12-29 — what an author adds to a list's item · a crumb, and the weight a component's words
 * inherit, on the Canvas and in the Preview DOM.
 *
 * - An Icon put in a GridList row stood over the selection checkbox (both consumers: one column for
 *   both); in a picker's option it stood over the check in the DOM alone (the old slotless check's
 *   box), 18~36px left of the Canvas's.
 * - What was put in a crumb was beside its label on the Canvas, after the separator, and under the
 *   label in the DOM.
 * - A bold page made a ProgressBar's value, a calendar's days … bold in the DOM alone.
 */
import { createElement } from "react";
import { I18nProvider } from "react-aria-components";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CatalogCanvasScene } from "@/builder/catalogRuntime/canvasScene";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { catalogBindingCommand } from "@/builder/catalogRuntime/dataBindingCommand";
import { calendarShapeRenderer } from "@/builder/catalogRuntime/eventCalendarShapeLoader";
import { catalogPaletteInsertPlan } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { getPaletteItems } from "@/builder/panels/components/paletteItems";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "@/builder/workspace/canvas/skia/useSkiaNode";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import {
  moveNodes,
  setFields,
} from "../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";
import { catalogBoundRows } from "../../../../packages/shared/src/catalog/runtime/dataBinding";
import { CatalogCurrentRouteContext } from "../../../../packages/shared/src/catalog/runtime/sideNavRoute";
import type { CatalogConsumerNode } from "../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { installFieldScene, library, set } from "./fieldScene";
import { lineBoxOf } from "./lineBox";

const BODY = "project:node:home-body" as NodeId;
type Box = { x: number; y: number; width: number; height: number };

let engine: ReturnType<typeof createLayoutEngine>;
beforeAll(async () => {
  await installFieldScene();
  engine = createLayoutEngine();
  // (A schedule's painter is a chunk of its own.)
  await vi.waitUntil(
    () => calendarShapeRenderer("calendar") && calendarShapeRenderer("gantt"),
  );
});

const COLLECTIONS = [
  {
    id: "aircraft",
    name: "Aircraft",
    schema: [
      { id: "id", key: "id" },
      { id: "name", key: "name" },
    ],
    mockData: [
      { id: "a", name: "KF-21" },
      { id: "b", name: "FA-50" },
      { id: "c", name: "KUH-1" },
    ],
    useMockData: true,
  },
] as unknown as Parameters<typeof catalogBoundRows>[1];

function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:item-parts" as EntryId<"project">,
        name: "Item parts",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `item-parts-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: catalogTextMeasure,
      locale: "en-US",
      root: { rows: (binding) => catalogBoundRows(binding, COLLECTIONS) },
    },
  );
  const { root } = workspace;
  const place = (type: string): NodeId => {
    const plan = catalogPaletteInsertPlan(
      {
        graph: workspace.runtime.graph,
        records: root.domInputs,
        selection: () => workspace.session.getSnapshot().selection,
        itemOfRecord: (id) => workspace.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: BODY }),
        newId: workspace.newId,
      },
      type,
      getPaletteItems().find((item) => item.type === type)?.initialProps,
    );
    if (!plan.command) throw new Error(`not placed: ${type}`);
    workspace.execute(plan.command);
    return plan.id as NodeId;
  };
  const write = (
    id: NodeId,
    fields: { props?: object; visual?: object },
  ): void => {
    const sets = (values: object = {}) =>
      Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, set(value)]),
      );
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: sets(fields.props),
        visual: sets(fields.visual),
      } as Parameters<typeof setFields>[0]),
    );
  };
  const under = (node: NodeId, type: string): CatalogConsumerNode[] => {
    const out: CatalogConsumerNode[] = [];
    const visit = (id: string) => {
      const record = root.canvasInputs.get(id);
      if (!record) return;
      if (root.typeOf(record) === type) out.push(record);
      record.children.forEach(visit);
    };
    [...workspace.recordsOfNode(node)].forEach(visit);
    return out;
  };
  /** Adds a palette component to a record, as a click in the Components panel does. */
  const add = (record: string, type: string): NodeId => {
    workspace.selectRecords([record]);
    const id = place(type);
    workspace.selectRecords([]);
    return id;
  };
  /** Connects a list to the three aircraft rows. */
  const connect = (list: NodeId) =>
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: list }],
        {
          collectionId: "data:collection:aircraft",
          fieldMap: { label: "data:field:name", value: "data:field:id" },
        } as Parameters<typeof catalogBindingCommand>[1],
        workspace.newId,
      ),
    );
  return { workspace, root, place, write, under, add, connect };
}

type Scene = ReturnType<typeof open>;

/** Runs `read` with the page mounted as the Preview. */
async function withDom<T>(
  { root, workspace }: Scene,
  read: (element: (id: string) => HTMLElement) => T,
  /** Waited for: some words come late (a schedule's · a chart's own chunk, its counting numbers). */
  ready?: (element: (id: string) => HTMLElement) => boolean,
): Promise<T> {
  const body = [...workspace.recordsOfNode(BODY)][0]!;
  const host = document.createElement("div");
  host.style.cssText = `position:absolute;left:0;top:0;width:${root.getGeometry([body]).get(body)!.width}px;height:800px`;
  document.body.append(host);
  const react = createRoot(host);
  try {
    flushSync(() =>
      react.render(
        createElement(
          CatalogCurrentRouteContext.Provider,
          { value: "/" },
          createElement(I18nProvider, {
            locale: "en-US",
            children: renderCatalogDom(root, body),
          }),
        ),
      ),
    );
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    const element = (id: string) =>
      document.querySelector<HTMLElement>(
        `[data-catalog-id="${CSS.escape(id)}"]`,
      )!;
    if (ready) await vi.waitUntil(() => ready(element), { timeout: 5000 });
    return read(element);
  } finally {
    react.unmount();
    host.remove();
  }
}

const round = ({ x, y, width, height }: Box, from: Box) =>
  [x - from.x, y - from.y, width, height].map((value) => Math.round(value));

/** The shown parts of an item on both consumers, from the item's own corner. */
async function partsOf(scene: Scene, itemId: string) {
  const { root } = scene;
  const parts = root.canvasInputs
    .get(itemId)!
    .children.map((id) => root.canvasInputs.get(id)!)
    .filter((record) => !record.hidden);
  const ids = [itemId, ...parts.map(({ id }) => id)];
  const boxes = root.getGeometry(ids);
  const name = (record: CatalogConsumerNode) =>
    `${root.typeOf(record)}${record.props.slot ? `/${record.props.slot}` : ""}`;
  const named = (box: (id: string) => Box) =>
    parts.map(
      (record) =>
        [name(record), round(box(record.id), box(itemId))] as [
          string,
          number[],
        ],
    );
  // (Canvas boxes are from their parent record's corner: the item's is its own origin.)
  const canvas = named((id) =>
    id === itemId ? { ...boxes.get(id)!, x: 0, y: 0 } : boxes.get(id)!,
  );
  const dom = await withDom(scene, (element) =>
    named((id) => lineBoxOf(element(id))),
  );
  return { canvas, dom };
}

const overlaps = (parts: [string, number[]][]) =>
  parts.flatMap(([name, a], index) =>
    parts
      .slice(index + 1)
      .filter(
        ([, b]) =>
          Math.min(a[0]! + a[2]!, b[0]! + b[2]!) - Math.max(a[0]!, b[0]!) > 1 &&
          Math.min(a[1]! + a[3]!, b[1]! + b[3]!) - Math.max(a[1]!, b[1]!) > 1,
      )
      .map(([other]) => `${name} × ${other}`),
  );

const PICKERS = ["Select", "ComboBox"];
describe("an Icon added to a list's item stands clear of its selection mark", () => {
  it.each([
    ["GridList", "GridListItem", "none"],
    ["GridList", "GridListItem", "single"],
    ["GridList", "GridListItem", "multiple"],
    ["Select", "ListBoxItem", "single"],
    ["Select", "ListBoxItem", "multiple"],
    ["ComboBox", "ListBoxItem", undefined],
  ])("%s %s, selection %s", async (type, itemType, selectionMode) => {
    const scene = open();
    const list = scene.place(type);
    scene.add(scene.under(list, itemType)[0]!.id, "Icon");
    scene.write(list, {
      props: {
        ...(selectionMode ? { selectionMode } : {}),
        ...(PICKERS.includes(type) ? { isOpen: true } : {}),
      },
    });
    const { canvas, dom } = await partsOf(
      scene,
      scene.under(list, itemType)[0]!.id,
    );
    expect(canvas.map(([name]) => name)).toContain("Icon");
    if (selectionMode && selectionMode !== "none")
      expect(canvas.some(([name]) => name.endsWith("/selection"))).toBe(true);
    expect(overlaps(canvas)).toEqual([]);
    expect(dom).toEqual(canvas);
  });

  it("a GridList row's columns: the checkbox, the Icon, the texts", async () => {
    const scene = open();
    const list = scene.place("GridList");
    scene.add(scene.under(list, "GridListItem")[0]!.id, "Icon");
    scene.write(list, { props: { selectionMode: "multiple" } });
    const { canvas } = await partsOf(
      scene,
      scene.under(list, "GridListItem")[0]!.id,
    );
    const x = (name: string) =>
      canvas.find(([part]) => part.startsWith(name))![1][0]!;
    expect(x("Checkbox")).toBeLessThan(x("Icon"));
    expect(x("Icon")).toBeLessThan(x("Text"));
    // (A row holding no Icon keeps its texts right after the checkbox: the column is empty.)
    const other = await partsOf(
      scene,
      scene.under(list, "GridListItem")[1]!.id,
    );
    const [box, text] = [other.canvas[0]![1], other.canvas[1]![1]];
    expect(text[0]! - (box[0]! + box[2]!)).toBeLessThan(10);
    expect(other.dom).toEqual(other.canvas);
  });
});

describe("what is added to a crumb stands beside its label, before the separator", () => {
  it.each(["Icon", "Text", "Button"])("%s", async (type) => {
    const scene = open();
    const list = scene.place("Breadcrumbs");
    scene.connect(list);
    const crumbs = () => scene.under(list, "Breadcrumb");
    scene.add(crumbs()[0]!.id, type);
    expect(crumbs()).toHaveLength(3);
    for (const [index, crumb] of crumbs().entries()) {
      const { canvas, dom } = await partsOf(scene, crumb.id);
      expect(dom).toEqual(canvas);
      // Left to right: the label, what was added, the separator (none after the current crumb).
      const inOrder = [...canvas].sort(([, a], [, b]) => a[0]! - b[0]!);
      expect(inOrder.map(([name]) => name)).toEqual([
        "Text",
        type,
        ...(index < 2 ? ["Icon/separator"] : []),
      ]);
      expect(overlaps(canvas)).toEqual([]);
      const middles = canvas.map(([, box]) => box[1]! + box[3]! / 2);
      expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(
        1,
      );
    }
  });

  it("a crumb whose content is the author's own Link keeps its place", async () => {
    const scene = open();
    const list = scene.place("Breadcrumbs");
    scene.connect(list);
    scene.add(scene.under(list, "Breadcrumb")[0]!.id, "Link");
    const { canvas, dom } = await partsOf(
      scene,
      scene.under(list, "Breadcrumb")[0]!.id,
    );
    expect(canvas.map(([name]) => name)).toContain("Link");
    expect(dom).toEqual(canvas);
  });
});

/** The words a record draws and their weights: on the Canvas, and the same words in the DOM. */
function canvasWords(id: string): [string, number][] {
  const out: [string, number][] = [];
  const visit = (data?: SkiaNodeData) => {
    const content = data?.text?.content.trim();
    if (content) out.push([content, data!.text!.fontWeight ?? 400]);
    for (const child of data?.children ?? []) visit(child);
  };
  visit(getSkiaNode(id) as SkiaNodeData);
  return out;
}
/** Words the two consumers draw at different weights; `part`: a record whose words must be compared. */
async function differingWeights(
  scene: Scene,
  part?: string,
): Promise<string[]> {
  new CatalogCanvasScene(scene.root);
  let compared = 0;
  const read = (element: (id: string) => HTMLElement) =>
    [...scene.root.canvasInputs.values()].flatMap((record) => {
      const words = canvasWords(record.id);
      const node = words.length ? element(record.id) : undefined;
      if (!node) return [];
      const shown = new Map<string, number>();
      const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        shown.set(
          text.data.trim(),
          Number(getComputedStyle(text.parentElement!).fontWeight),
        );
      }
      if (record.id === part)
        compared = words.filter(([text]) => shown.has(text)).length;
      return words
        .filter(([text, weight]) => (shown.get(text) ?? weight) !== weight)
        .map(
          ([text, weight]) =>
            `${scene.root.typeOf(record)} "${text}" canvas ${weight} dom ${shown.get(text)}`,
        );
    });
  const out = await withDom(
    scene,
    read,
    part
      ? (element) =>
          canvasWords(part).some(([text]) =>
            element(part)?.textContent?.includes(text),
          )
      : undefined,
  );
  if (part) expect(compared).toBeGreaterThan(0);
  return out;
}

/** What each draws whose rule states no weight (`inheritsFont: "weight"`). */
const INHERITS = {
  ProgressBar: "ProgressBarValue",
  Meter: "MeterValue",
  Slider: "SliderOutput",
  RangeSlider: "SliderOutput",
  ColorSlider: "SliderOutput",
  FileUpload: "ProgressBarValue",
  StatusLight: "StatusLight",
  Calendar: "CalendarGrid",
  RangeCalendar: "CalendarGrid",
  EventCalendar: "EventCalendarView",
  Chart: "Chart",
} as const;

describe("the words of a rule that states no weight take the page's", () => {
  it.each(Object.entries(INHERITS))("%s", async (type, part) => {
    const scene = open();
    const id = scene.place(type);
    const weights = () => {
      new CatalogCanvasScene(scene.root);
      return new Set(
        canvasWords(scene.under(id, part)[0]!.id).map(([, weight]) => weight),
      );
    };
    expect(weights()).toContain(400);
    scene.write(BODY, { visual: { fontWeight: 800 } });
    expect(weights()).toContain(800);
    expect(weights()).not.toContain(400);
    const drawn = scene.under(id, part)[0]!.id;
    expect(await differingWeights(scene, drawn)).toEqual([]);
    // (…laid out with the weight they are drawn with.)
    const width = await withDom(
      scene,
      (element) => lineBoxOf(element(drawn)).width,
    );
    const laidOut = scene.root.getGeometry([drawn]).get(drawn)!.width;
    expect(Math.abs(laidOut - width)).toBeLessThanOrEqual(1);
    scene.workspace.undo();
    expect(weights()).toContain(400);
    expect(weights()).not.toContain(800);
  });

  it.each([
    ["week", "Select", "view", { value: "week" }],
    ["day", "Select", "view", { value: "day" }],
    ["list", "ToggleButtonGroup", "display", { defaultSelectedKeys: ["list"] }],
  ])("an EventCalendar's %s view", async (_view, type, slot, props) => {
    const scene = open();
    const id = scene.place("EventCalendar");
    const picker = scene
      .under(id, type)
      .find((record) => record.props.slot === slot)!;
    scene.workspace.execute(
      setFields({
        targets: [scene.workspace.itemOfRecord(picker.id)!.target],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [key, set(value)]),
        ),
      } as Parameters<typeof setFields>[0]),
    );
    scene.write(BODY, { visual: { fontWeight: 800 } });
    expect(
      await differingWeights(
        scene,
        scene.under(id, "EventCalendarView")[0]!.id,
      ),
    ).toEqual([]);
  });

  it("every palette component's words weigh the same on a bold page", async () => {
    const failed: string[] = [];
    for (const { type } of getPaletteItems()) {
      // (A chart's palette item is a Chart of that kind.)
      if (type.startsWith("chart-") || type === "Slot") continue;
      const scene = open();
      scene.place(type);
      scene.write(BODY, { visual: { fontWeight: 800 } });
      failed.push(...(await differingWeights(scene)));
      scene.workspace.dispose();
    }
    expect([...new Set(failed)]).toEqual([]);
  }, 120_000);

  it("an overlay's body is not on the page: its words keep the document's weight", async () => {
    const scene = open();
    const popover = scene.place("Popover");
    const moved = scene.place("StatusLight");
    const words = scene.under(popover, "Description")[0]!;
    scene.workspace.execute(
      moveNodes({
        ids: [moved],
        parent: scene.workspace.itemOfRecord(words.parentId)!
          .target as Parameters<typeof moveNodes>[0]["parent"],
        newId: scene.workspace.newId,
      }),
    );
    scene.write(popover, { props: { isOpen: true } });
    scene.write(BODY, { visual: { fontWeight: 800 } });
    new CatalogCanvasScene(scene.root);
    expect(scene.under(popover, "StatusLight")).toHaveLength(1);
    expect(canvasWords(scene.under(popover, "StatusLight")[0]!.id)[0]![1]).toBe(
      400,
    );
    const light = scene.under(popover, "StatusLight")[0]!.id;
    expect(await differingWeights(scene, light)).toEqual([]);
  });
});
