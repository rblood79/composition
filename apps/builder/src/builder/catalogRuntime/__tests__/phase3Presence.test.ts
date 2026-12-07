import { resolveToken } from "@composition/rendering";
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  buildCodeCatalogLibrary,
  catalogTypeDefinitionId,
} from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogDocument,
  DefinitionId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { LayoutEngineAPI } from "../../workspace/canvas/wasm-bindings/layoutBridge";
import {
  CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "../compositionRoot";
import { catalogTextMetrics } from "../boxModel";
import { catalogDateInputPaintProps, catalogRuleShapes } from "../ruleShapes";
import { catalogNodeState } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { CatalogRuntime } from "../controller";
import { CatalogStorage } from "../storage";
import { racDateSegmentParts } from "../../../../../../packages/shared/src/catalog/document/dateSegments";

/**
 * The light text roles (ADR-302 `ca2be22b3`: Spectrum gray-800 · gray-700 — the Tailwind neutral 900 ·
 * 600 before).
 */
const LIGHT_NEUTRAL = resolveToken("{color.neutral}", "light");
const LIGHT_NEUTRAL_SUBDUED = resolveToken("{color.neutral-subdued}", "light");
// (7f76a6ee8 — S2 `tab` `isDisabled: 'disabled'`: a disabled Tab's label is gray-400.)
const LIGHT_DISABLED_CONTENT = resolveToken(
  "{color.disabled-content}",
  "light",
);

/** RAC's empty ko-KR date row (`연도. 월. 일.` placeholders around the locale's literals). */
// (Each RAC segment is a flex item: its collapsible end spaces are not drawn — ADR-256 후속 8.)
const racKoreanRow = () =>
  racDateSegmentParts({ locale: "ko-KR" })
    .map((part) => part.text.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, ""))
    .join("");

/**
 * ADR-248 Phase 3 resting-state presence: nodes a component keeps closed/unselected get no
 * layout box (`display: none`), and a value change of the presence scope (Tabs selection)
 * re-derives exactly the dependent panels — the same inputs as a freshly built root.
 */
class StyleLayoutEngine implements LayoutEngineAPI {
  private next = 1;
  readonly styles = new Map<number, Record<string, unknown>>();
  readonly byElement = new Map<string, number>();
  isAvailable() {
    return true;
  }
  hasBinaryProtocol() {
    return false;
  }
  buildTreeBatch(json: string) {
    return (
      JSON.parse(json) as {
        elementId?: string;
        style: Record<string, unknown>;
      }[]
    ).map((node) => {
      const handle = this.next++;
      this.styles.set(handle, node.style);
      return handle;
    });
  }
  buildTreeBatchBinary(): number[] {
    throw new Error("not used");
  }
  createNodeRaw(json: string) {
    const handle = this.next++;
    this.styles.set(handle, JSON.parse(json));
    return handle;
  }
  updateStyleRaw(handle: number, json: string) {
    this.styles.set(handle, JSON.parse(json));
  }
  setChildren() {}
  markDirty() {}
  removeNode() {}
  setViewport() {}
  computeLayout() {}
  getLayoutsBatch() {
    return new Map();
  }
  clear() {}
  nodeCount() {
    return this.next - 1;
  }
}

async function open(
  definitionId: DefinitionId,
  name: string,
  project: { children?: NodeId[]; nodes?: NodeEntry[] } = {},
) {
  const library = await buildCodeCatalogLibrary();
  const projectId = "project:project:presence" as const;
  const pageId = "project:page:main" as const;
  const nodeId = "project:node:subject" as NodeId;
  const subject: NodeEntry = {
    kind: "node",
    id: nodeId,
    definitionId,
    children: project.children ?? [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  const document: CatalogDocument = {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: 102,
    revision: 0,
    projectId,
    rootId: projectId,
    entries: {
      [projectId]: {
        kind: "project",
        id: projectId,
        name,
        pageIds: [pageId],
        definitionIds: [],
        overrideIds: [],
        themeIds: [],
        tokenIds: [],
        stateVariableIds: [],
        interactionIds: [],
        assetIds: [],
      },
      [pageId]: {
        kind: "page",
        id: pageId,
        name: "Main",
        route: "/",
        children: [nodeId],
      },
      [nodeId]: subject,
      ...Object.fromEntries(
        (project.nodes ?? []).map((entry) => [entry.id, entry]),
      ),
    },
  };
  const runtime = new CatalogRuntime(
    new CatalogGraph(document, library),
    new CatalogStorage(indexedDB, `adr248-presence-${name}`),
  );
  const engine = new StyleLayoutEngine();
  const root = new CatalogCompositionRoot(runtime, engine, {
    width: 1440,
    height: 900,
  });
  const typeOf = (node: CatalogConsumerNode) =>
    node.ruleId ??
    runtime.graph.getDefinition(node.definitionId as DefinitionId)?.name ??
    "";
  const byType = (type: string) =>
    [...root.canvasInputs.values()].filter((input) => typeOf(input) === type);
  /** Drawn records only (none under a hidden one — a picker's TimeField off a time granularity). */
  const drawn = (input: CatalogConsumerNode) => {
    for (
      let cursor: CatalogConsumerNode | undefined = input;
      cursor;
      cursor = cursor.parentId
        ? root.canvasInputs.get(cursor.parentId)
        : undefined
    )
      if (cursor.hidden) return false;
    return true;
  };
  const drawnByType = (type: string) => byType(type).filter(drawn);
  const fresh = () =>
    new Map(
      new CatalogCompositionRoot(runtime, new StyleLayoutEngine(), {
        width: 1440,
        height: 900,
      }).canvasInputs,
    );
  return { root, runtime, engine, nodeId, typeOf, byType, drawnByType, fresh };
}

describe("ADR-248 Phase 3 resting-state presence", () => {
  it("shows only the selected TabPanel and follows a selection edit incrementally", async () => {
    const scene = await open(
      "lib:definition:origin-component-tabs" as DefinitionId,
      "tabs",
    );
    const panels = scene.byType("TabPanel");
    expect(panels.map((panel) => panel.hidden === true)).toEqual([false, true]);
    const tabs = scene.byType("Tabs")[0];
    const notified: string[] = [];
    for (const id of scene.root.canvasInputs.keys())
      scene.root.subscribeCanvas(id, () => notified.push(id));
    // Disabling the first tab moves RAC's default selection to the next enabled tab.
    scene.root.dispatch("disable first tab", [
      {
        kind: "upsertDescendant",
        id: scene.nodeId,
        override: {
          kind: "patch",
          address: {
            instances: [scene.nodeId],
            templatePath: [
              "lib:template:component-tabs",
              "lib:template:component-tabs__1",
              "lib:template:component-tabs__1__tab-1",
            ] as never,
          },
          props: { isDisabled: { kind: "set", value: true } },
        },
      },
    ]);
    const after = scene.byType("TabPanel");
    expect(after.map((panel) => panel.hidden === true)).toEqual([true, false]);
    // Only the edited Tab and the two panels changed; the result equals a fresh root.
    const firstTab = [...scene.root.canvasInputs.values()].find(
      (input) =>
        input.sourceId === "lib:template:component-tabs__1__tab-1" ||
        input.collapsedSourceIds?.includes(
          "lib:template:component-tabs__1__tab-1",
        ),
    )!;
    expect(firstTab.id).not.toBe(tabs.id);
    // The selection moves to the second Tab: it is `data-selected` now (its indicator and paint).
    const tabInputs = scene.byType("Tab");
    expect(tabInputs.map((tab) => tab.derivedProps?._isSelected)).toEqual([
      false,
      true,
    ]);
    // Their label Texts take the item color (`[data-selected] { color: var(--fg) }` moves).
    const labels = tabInputs
      .flatMap((tab) => tab.children)
      .filter((id) => scene.root.canvasInputs.get(id)!.bindingId === "text");
    // (The selection bar moves with it — the Tabs' SelectionIndicator nodes, ADR-256 Phase 5e.)
    const indicators = scene.byType("SelectionIndicator");
    expect(indicators.map((indicator) => indicator.hidden === true)).toEqual([
      true,
      false,
    ]);
    expect(
      labels.map((id) => scene.root.canvasInputs.get(id)!.derivedProps?.color),
    ).toEqual([LIGHT_DISABLED_CONTENT, LIGHT_NEUTRAL]);
    expect(new Set(notified)).toEqual(
      new Set([
        ...tabInputs.map((tab) => tab.id),
        ...labels,
        ...indicators.map((indicator) => indicator.id),
        ...panels.map((panel) => panel.id),
      ]),
    );
    expect(new Map(scene.root.canvasInputs)).toEqual(scene.fresh());
  });

  it("repaints the other Tab's label Text when a value edit moves the Tabs' selection", async () => {
    const id = (name: string) => `project:node:${name}` as NodeId;
    const entry = (
      name: string,
      type: string,
      props: NodeEntry["props"] = {},
      children: NodeId[] = [],
    ): NodeEntry => ({
      kind: "node",
      id: id(name),
      definitionId: catalogTypeDefinitionId(type) as DefinitionId,
      children,
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const tab = (name: string) => [
      entry(name, "Tab", {}, [id(`${name}-label`)]),
      entry(`${name}-label`, "Text", {
        children: { kind: "set", value: name },
      }),
    ];
    const scene = await open(
      "lib:definition:type-Tabs" as DefinitionId,
      "tabs-value",
      {
        children: [id("list")],
        nodes: [
          entry("list", "TabList", {}, [id("one"), id("two")]),
          ...tab("one"),
          ...tab("two"),
        ],
      },
    );
    const input = (name: string) =>
      [...scene.root.canvasInputs.values()].find(
        (node) => node.sourceId === id(name),
      )!;
    const colors = () =>
      ["one-label", "two-label"].map((name) => input(name).derivedProps?.color);
    expect(colors()).toEqual([LIGHT_NEUTRAL, LIGHT_NEUTRAL_SUBDUED]);
    // In dark mode the label reads the item color in that mode (not the light value — a
    // near-black selected tab on a dark surface).
    const dark = new CatalogCompositionRoot(
      scene.runtime,
      new StyleLayoutEngine(),
      { width: 1440, height: 900 },
      undefined,
      undefined,
      undefined,
      undefined,
      { colorMode: "dark" },
    );
    expect(
      ["one-label", "two-label"].map(
        (name) =>
          [...dark.canvasInputs.values()].find(
            (node) => node.sourceId === id(name),
          )!.derivedProps?.color,
      ),
    ).toEqual([
      resolveToken("{color.neutral}", "dark"),
      resolveToken("{color.neutral-subdued}", "dark"),
    ]);
    const notified: string[] = [];
    for (const key of scene.root.canvasInputs.keys())
      scene.root.subscribeCanvas(key, () => notified.push(key));
    scene.root.dispatch("disable first tab", [
      {
        kind: "patchNodeProp",
        id: id("one"),
        key: "isDisabled",
        write: { kind: "set", value: true },
      },
    ]);
    expect(colors()).toEqual([LIGHT_DISABLED_CONTENT, LIGHT_NEUTRAL]);
    expect(notified).toContain(input("two-label").id);
    expect(new Map(scene.root.canvasInputs)).toEqual(scene.fresh());
  });

  it("paints RAC `data-selected`: a selected Tag's selected variant over the typed default variant, a selected Tab's indicator (state origin and Tabs' selected key)", async () => {
    const shapesOf = (
      scene: Awaited<ReturnType<typeof open>>,
      type: string,
      input = scene.byType(type)[0],
    ) =>
      catalogRuleShapes({
        node: input.derivedProps
          ? { ...input, props: { ...input.props, ...input.derivedProps } }
          : input,
        rect: { width: 120, height: 30 },
        rule: scene.runtime.graph.library.rules.get(type as never)!,
        type,
        authoredVisual: {},
        state: catalogNodeState(input.displayState),
      });
    const filledRect =
      (fill: string) => (shapes: ReturnType<typeof catalogRuleShapes>) =>
        shapes.filter(
          (shape) =>
            (shape.type === "rect" || shape.type === "roundRect") &&
            (shape as { fill?: unknown }).fill === fill,
        );
    const accentRect = filledRect("{color.accent}");
    // (A selected Tag is neutral — accent only in an emphasized TagGroup: S2, 2026-10-10.)
    const selectedTagRect = filledRect("{color.neutral}");
    // Tag: no `variant` (RAC · S2 Tag has none — 2026-10-09); the selected state origin paints
    // its selected state (ADR-308: a Tag has no `isSelected` of its own — its TagGroup's keys are
    // the selection, so the display state reaches the paint state only).
    const tag = await open(
      "lib:definition:origin-component-tag-item-default" as DefinitionId,
      "tag-selected",
    );
    expect(tag.byType("Tag")[0].props.variant).toBeUndefined();
    expect(tag.byType("Tag")[0].props.isSelected).toBeUndefined();
    expect(selectedTagRect(shapesOf(tag, "Tag")).length).toBeGreaterThan(0);
    const tagUnselected = await open(
      "lib:definition:origin-component-tag-item-default--unselected" as DefinitionId,
      "tag-unselected",
    );
    expect(selectedTagRect(shapesOf(tagUnselected, "Tag"))).toEqual([]);
    // Tab state origin: selected → its SelectionIndicator node is there (the 3px bottom bar —
    // ADR-256 Phase 5e; the Tab itself paints none); its hover variant is a hovered, unselected Tab.
    const tab = await open(
      "lib:definition:origin-component-tab-item-default" as DefinitionId,
      "tab-selected",
    );
    expect(accentRect(shapesOf(tab, "Tab"))).toEqual([]);
    const shownIndicators = (scene: Awaited<ReturnType<typeof open>>) =>
      scene
        .byType("SelectionIndicator")
        .map((indicator) => indicator.hidden !== true);
    expect(shownIndicators(tab)).toEqual([true]);
    // The bar along the bottom edge, full width (its geometry: `adr256TabsNodeTree.test.tsx`).
    const bar = tab.byType("SelectionIndicator")[0];
    expect(bar.layout).toMatchObject({
      position: "absolute",
      insetBottom: "0px",
    });
    // (S2 `selectedIndicator` horizontal height `[2px]` — 7f76a6ee8.)
    expect(bar.visual).toMatchObject({ width: "100%", height: 2 });
    const tabHover = await open(
      "lib:definition:origin-component-tab-item-default--hover" as DefinitionId,
      "tab-hover",
    );
    expect(shownIndicators(tabHover)).toEqual([false]);
    // Tabs: the Tab its selected key picks shows its indicator, the others none.
    const tabs = await open(
      "lib:definition:origin-component-tabs" as DefinitionId,
      "tabs-indicator",
    );
    expect(shownIndicators(tabs)).toEqual([true, false]);
    // Collections decide their items' selection like the DOM binding: TagGroup none (its Tags are
    // instances of the selected Tag origin), ListBox its `selectedKey`.
    const tagGroup = await open(
      "lib:definition:origin-component-taggroup" as DefinitionId,
      "taggroup-selection",
    );
    const tagInputs = tagGroup.byType("Tag");
    expect(tagInputs.length).toBeGreaterThan(1);
    expect(tagInputs.map((input) => input.derivedProps?._isSelected)).toEqual(
      tagInputs.map(() => false),
    );
    expect(
      tagInputs.map(
        (input) => accentRect(shapesOf(tagGroup, "Tag", input)).length,
      ),
    ).toEqual(tagInputs.map(() => 0));
    const listBox = await open(
      "lib:definition:origin-component-listbox" as DefinitionId,
      "listbox-selection",
    );
    const items = listBox.byType("ListBoxItem");
    expect(items.length).toBeGreaterThan(1);
    expect(items.map((input) => input.derivedProps?._isSelected)).toEqual(
      items.map(() => false),
    );
    // No origin authors a background: the selected look is the ListBoxItem rule's selected paint
    // (2026-10-13 — the RAC reference highlight; the old `--accent-subtle` state layer is gone),
    // shown by the selected origin (its display state) and inside a ListBox by the collection's
    // selection.
    expect(items.map((input) => input.visual.backgroundColor)).toEqual(
      items.map(() => undefined),
    );
    const item = async (definition: string) =>
      (await open(definition as DefinitionId, definition)).byType(
        "ListBoxItem",
      )[0];
    const selected = await item(
      "lib:definition:origin-component-listbox-item-default",
    );
    expect(selected.visual.backgroundColor).toBeUndefined();
    expect(selected.displayState).toBe("selected");
    for (const variant of ["unselected", "hover", "pressed"])
      expect(
        (
          await item(
            `lib:definition:origin-component-listbox-item-default--${variant}`,
          )
        ).visual.backgroundColor,
      ).toBeUndefined();
  });

  it("paints a Tab/Tag label Text in its item's color (`.react-aria-Tab/Tag .react-aria-Text { color: inherit }`)", async () => {
    const labelColors = (
      scene: Awaited<ReturnType<typeof open>>,
      type: string,
    ) =>
      scene.byType(type).map((item) => {
        // (A Tag's Text sits in its S2 `TagWrapper` frame — 74d31b094; the label's own parent is passed.)
        const find = (
          parent: typeof item,
        ): { label: typeof item; parent: typeof item } | undefined => {
          for (const id of parent.children) {
            const child = scene.root.canvasInputs.get(id)!;
            if (scene.typeOf(child) === "Text") return { label: child, parent };
            if (scene.typeOf(child) === "frame") {
              const hit = find(child);
              if (hit) return hit;
            }
          }
          return undefined;
        };
        const { label, parent } = find(item)!;
        return catalogTextMetrics(label, parent).color;
      });
    const origin = async (suffix: string) => {
      const name = `origin-component-${suffix}`;
      return open(`lib:definition:${name}` as DefinitionId, name);
    };
    const neutral = LIGHT_NEUTRAL;
    const subdued = LIGHT_NEUTRAL_SUBDUED;
    // Tab: rule text (neutral-subdued), `[data-hovered]` textHover, `[data-selected] { color: var(--fg) }`.
    expect(labelColors(await origin("tab-item-default"), "Tab")).toEqual([
      neutral,
    ]);
    expect(
      labelColors(await origin("tab-item-default--unselected"), "Tab"),
    ).toEqual([subdued]);
    expect(labelColors(await origin("tab-item-default--hover"), "Tab")).toEqual(
      [neutral],
    );
    // Tabs: the selected key's Tab label only.
    expect(labelColors(await origin("tabs"), "Tab")).toEqual([
      neutral,
      subdued,
    ]);
    // Tag: the chip text (`--tag-text`) — `[data-selected]` on-accent.
    expect(labelColors(await origin("tag-item-default"), "Tag")).toEqual([
      "#ffffff",
    ]);
    expect(
      labelColors(await origin("tag-item-default--unselected"), "Tag"),
    ).toEqual([neutral]);
    const tagGroup = labelColors(await origin("taggroup"), "Tag");
    expect(tagGroup).toEqual(tagGroup.map(() => neutral));
  });

  it("keeps collapsed TreeItem children and closed trigger overlays out of layout", async () => {
    const tree = await open(
      "lib:definition:origin-component-tree" as DefinitionId,
      "tree",
    );
    const items = tree.byType("TreeItem");
    const nested = items.filter(
      (item) =>
        tree.typeOf(tree.root.canvasInputs.get(item.parentId)!) === "TreeItem",
    );
    expect(nested.length).toBeGreaterThan(0);
    for (const item of items)
      expect(item.hidden === true).toBe(nested.includes(item));
    // (A leaf item's chevron glyph rests hidden too — `Tree.css` hides the button of an item
    // without child items, ADR-256 Phase 5h.)
    const hiddenGlyphs = tree
      .byType("Icon")
      .filter((icon) => icon.hidden === true);
    expect(hiddenGlyphs.length).toBeGreaterThan(0);
    const nestedHandleStyles = [...tree.engine.styles.values()].filter(
      (style) => style.display === "none",
    );
    // (A row's selection Checkbox shows only while the Tree selects with checkboxes — S2's default
    // `checkbox` since 2026-11-18 §7-5, so a visible row's shows; a collapsed row's rests hidden
    // with its row.)
    const hiddenSelections = tree
      .byType("Checkbox")
      .filter((checkbox) => checkbox.hidden === true);
    expect(
      tree.byType("Checkbox").some((checkbox) => checkbox.hidden !== true),
    ).toBe(true);
    // Every record that rests hidden is out of layout — the collapsed items, the leaf glyphs, the
    // selection Checkboxes, the collection's empty state while it has items (2026-10-23
    // `b24a4b77f`) and the parts their own rules hide (an empty Description …).
    const hiddenRecords = [...tree.root.canvasInputs.values()].filter(
      (record) => record.hidden === true,
    );
    expect(hiddenRecords).toEqual(
      expect.arrayContaining([...nested, ...hiddenGlyphs, ...hiddenSelections]),
    );
    expect(nestedHandleStyles.length).toBe(hiddenRecords.length);

    const select = await open(
      "lib:definition:origin-component-select" as DefinitionId,
      "select",
    );
    // The items sit in the Select's ListBox (ADR-253 Phase 4), in its Popover (ADR-256 Phase 6c):
    // the closed Popover is hidden, and its subtree with it.
    const popover = select.byType("Popover");
    expect(popover.map((node) => node.hidden)).toEqual([true]);
    const list = select.byType("ListBox");
    expect(list.map((node) => node.parentId)).toEqual([popover[0]!.id]);
    const listItems = select.byType("ListBoxItem");
    expect(listItems.length).toBeGreaterThan(0);
    expect(listItems.every((item) => item.parentId === list[0]!.id)).toBe(true);
    const boxes = select.root.getGeometry(listItems.map((item) => item.id));
    for (const item of listItems) {
      const box = boxes.get(item.id) as { width: number; height: number };
      expect((box?.width ?? 0) * (box?.height ?? 0)).toBe(0);
    }
    expect(select.byType("Group").every((node) => !node.hidden)).toBe(true);
  });

  it("re-derives panel presence on a value-only Tab edit (incremental path)", async () => {
    const id = (name: string) => `project:node:${name}` as NodeId;
    const entry = (
      name: string,
      type: string,
      children: string[] = [],
      props: NodeEntry["props"] = {},
    ): NodeEntry => ({
      kind: "node",
      id: id(name),
      definitionId: `lib:definition:type-${type}` as DefinitionId,
      children: children.map(id),
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const scene = await open(
      "lib:definition:type-Tabs" as DefinitionId,
      "tabs-project",
      {
        children: [id("list"), id("panels")],
        nodes: [
          entry("list", "TabList", ["tab-a", "tab-b"]),
          entry("tab-a", "Tab"),
          entry("tab-b", "Tab"),
          entry("panels", "TabPanels", ["panel-a", "panel-b"]),
          entry("panel-a", "TabPanel"),
          entry("panel-b", "TabPanel"),
        ],
      },
    );
    const panelHidden = () =>
      scene.byType("TabPanel").map((panel) => panel.hidden === true);
    expect(panelHidden()).toEqual([false, true]);
    const tabSelected = () =>
      scene.byType("Tab").map((tab) => tab.derivedProps?._isSelected);
    expect(tabSelected()).toEqual([true, false]);
    const notified: string[] = [];
    for (const key of scene.root.canvasInputs.keys())
      scene.root.subscribeCanvas(key, () => notified.push(key));
    scene.root.dispatch("disable tab a", [
      {
        kind: "patchNodeProp",
        id: id("tab-a"),
        key: "isDisabled",
        write: { kind: "set", value: true },
      },
    ]);
    expect(panelHidden()).toEqual([true, false]);
    expect(scene.root.metrics.traversedWholeInputGraph).toBe(false);
    const byId = (name: string) =>
      [...scene.root.canvasInputs.values()].find(
        (input) => input.sourceId === id(name),
      )!.id;
    expect(tabSelected()).toEqual([false, true]);
    expect(new Set(notified)).toEqual(
      new Set([byId("tab-a"), byId("tab-b"), byId("panel-a"), byId("panel-b")]),
    );
    expect(new Map(scene.root.canvasInputs)).toEqual(scene.fresh());
    // Hidden panel → `display: none` layout input; shown panel → its own style.
    const displays = [...scene.engine.styles.values()].filter(
      (style) => style.display === "none",
    );
    expect(displays.length).toBeGreaterThan(0);
  });
  it("paints a crumb label in the crumb's text color, the current one neutral (S2 current crumb)", async () => {
    const id = (name: string) => `project:node:${name}` as NodeId;
    const entry = (
      name: string,
      type: string,
      props: NodeEntry["props"] = {},
      children: NodeId[] = [],
    ): NodeEntry => ({
      kind: "node",
      id: id(name),
      definitionId: catalogTypeDefinitionId(type) as DefinitionId,
      children,
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const crumb = (name: string) => [
      entry(name, "Breadcrumb", {}, [id(`${name}-label`), id(`${name}-sep`)]),
      entry(`${name}-label`, "Text", {
        children: { kind: "set", value: name },
      }),
      entry(`${name}-sep`, "Icon", {
        slot: { kind: "set", value: "separator" },
        iconName: { kind: "set", value: "chevron-right" },
      }),
    ];
    const scene = await open(
      "lib:definition:type-Breadcrumbs" as DefinitionId,
      "breadcrumb-color",
      {
        children: [id("home"), id("page")],
        nodes: [...crumb("home"), ...crumb("page")],
      },
    );
    const input = (name: string) =>
      [...scene.root.canvasInputs.values()].find(
        (node) => node.sourceId === id(name),
      )!;
    const color = (name: string) =>
      catalogTextMetrics(input(name), input(name.replace(/-label$/, ""))).color;
    // `.breadcrumb-link .react-aria-Text { color: inherit }`: the link's color — catalog
    // `Breadcrumb` paint (S2 `neutral-subdued`), the current crumb's S2 `currentStyles` `neutral`.
    expect(color("home-label")).toBe(LIGHT_NEUTRAL_SUBDUED);
    expect(color("page-label")).toBe("var(--fg)");
  });

  it("derives the calendar heading from the Calendar, and lays the header row out of its nodes (ADR-256 Phase 9)", async () => {
    const id = (name: string) => `project:node:${name}` as NodeId;
    const entry = (
      name: string,
      type: string,
      children: NodeId[] = [],
      props: NodeEntry["props"] = {},
    ): NodeEntry => ({
      kind: "node",
      id: id(name),
      definitionId: `lib:definition:type-${type}` as DefinitionId,
      children,
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const scene = await open(
      "lib:definition:type-Calendar" as DefinitionId,
      "calendar-project",
      {
        children: [id("header"), id("grid")],
        nodes: [
          // (The parts take no text or locale of their own — RAC reads the Calendar's. S2's tree:
          // the header row's heading group, then the grid.)
          entry("header", "CalendarHeader", [id("month")]),
          entry("month", "CalendarMonth", [
            id("previous"),
            id("heading"),
            id("next"),
          ]),
          entry("previous", "Button", [], {
            slot: { kind: "set", value: "previous" },
          }),
          entry("heading", "CalendarHeading"),
          entry("next", "Button", [], {
            slot: { kind: "set", value: "next" },
          }),
          entry("grid", "CalendarGrid", [id("cell")]),
          entry("cell", "CalendarCell"),
        ],
      },
    );
    const title = (locale: string) =>
      new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
      }).format(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    // The Calendar sets no locale: the rendering environment's (the DOM consumer's provider).
    const measured: string[] = [];
    const build = (engine: StyleLayoutEngine) =>
      new CatalogCompositionRoot(
        scene.runtime,
        engine,
        { width: 1440, height: 900 },
        undefined,
        undefined,
        (text) => {
          measured.push(text);
          return { width: 120, minWidth: 70, height: 21 };
        },
        "ja-JP",
      );
    const engine = new StyleLayoutEngine();
    const root = build(engine);
    const record = (name: string) =>
      [...root.canvasInputs.values()].find(
        (input) => input.sourceId === id(name),
      )!;
    expect(record("heading").derivedProps?.children).toBe(title("ja-JP"));
    expect(measured).toContain(title("ja-JP"));
    // The nav Buttons are the calendar sheet's boxes (squares — 2026-10-13: 30 × 30; the calendar has
    // no size), the heading fills the row between them (`flex: 1`) — the heading group's part rules.
    const nav = () => [record("previous").visual, record("next").visual];
    expect(nav()).toEqual([
      expect.objectContaining({ width: 30, height: 30, fill: "transparent" }),
      expect.objectContaining({ width: 30, height: 30, fill: "transparent" }),
    ]);
    expect(record("heading").layout).toEqual(
      expect.objectContaining({ flexGrow: "1" }),
    );
    expect(record("heading").visual).toEqual(
      expect.objectContaining({ fontSize: 14, fontWeight: 700 }),
    );
  });

  it("lays a StatusLight out as its dot, gap and label (the DOM flex row), not the label alone", async () => {
    const scene = await open(
      "lib:definition:origin-component-statuslight" as DefinitionId,
      "status-light",
    );
    const engine = new StyleLayoutEngine();
    new CatalogCompositionRoot(
      scene.runtime,
      engine,
      { width: 1440, height: 900 },
      undefined,
      undefined,
      () => ({ width: 120, minWidth: 120, height: 20 }),
    );
    // md: dot 10 (rule `indicator.dotSize`) + gap 6 (S2 `text-to-visual` 6/14 em of 14 — ADR-295
    // 후속) + the label's 120.
    expect(
      [...engine.styles.values()].filter(
        (style) => style.contentMaxWidth === 136,
      ),
    ).toEqual([expect.objectContaining({ contentMinWidth: 136 })]);
  });

  it("paints a Button's Icon and Text in the Button's text color in every state (Preview `.button-base > *` inherit)", async () => {
    const id = (name: string) => `project:node:${name}` as NodeId;
    const entry = (
      name: string,
      type: string,
      props: NodeEntry["props"] = {},
    ): NodeEntry => ({
      kind: "node",
      id: id(name),
      definitionId: catalogTypeDefinitionId(type) as DefinitionId,
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const scene = await open(
      "lib:definition:type-Button" as DefinitionId,
      "button-child-color",
      {
        children: [id("icon"), id("label")],
        nodes: [
          entry("icon", "Icon", { iconName: { kind: "set", value: "star" } }),
          entry("label", "Text", {
            children: { kind: "set", value: "Button" },
          }),
        ],
      },
    );
    const colors = (state?: "hover" | "pressed") => {
      const root = new CatalogCompositionRoot(
        scene.runtime,
        new StyleLayoutEngine(),
        { width: 1440, height: 900 },
        state,
      );
      const inputs = [...root.canvasInputs.values()];
      const of = (name: string) =>
        inputs.find((node) => node.sourceId === id(name))!;
      return [
        of("subject").visual.color,
        of("icon").visual.color,
        of("label").visual.color,
      ];
    };
    for (const state of [undefined, "hover", "pressed"] as const) {
      const [button, icon, label] = colors(state);
      expect([icon, label]).toEqual([button, button]);
    }
  });

  it("measures a DateInput as the RAC segment row: padded editable parts and literals — a range's start and end one row each", async () => {
    // Fake measurer: 10px per character, so the expected widths read off the segment text.
    const measure = (text: string) => ({ width: text.length * 10, height: 20 });
    const widthOf = async (definition: string) => {
      const scene = await open(
        definition as DefinitionId,
        `segments-${definition}`,
      );
      const engine = new StyleLayoutEngine();
      const root = new CatalogCompositionRoot(
        scene.runtime,
        engine,
        { width: 1440, height: 900 },
        undefined,
        undefined,
        measure,
        "en-US",
      );
      const input = [...root.canvasInputs.values()].find(
        (node) => node.bindingId === "dateinput",
      )!;
      const trigger = root.canvasInputs.get(input.parentId)!;
      const style = [...engine.styles.values()].filter(
        (entry) => typeof entry.contentMinWidth === "number",
      );
      return { style, gap: Number(trigger.visual.gap ?? 0) };
    };
    // en-US `mm/dd/yyyy`: 10 characters + 3 editable parts × `0 2px` padding.
    const row = 10 * 10 + 3 * 2 * 2;
    const picker = await widthOf("lib:definition:origin-component-datepicker");
    expect(picker.style.some((entry) => entry.contentMinWidth === row)).toBe(
      true,
    );
    const range = await widthOf(
      "lib:definition:origin-component-daterangepicker",
    );
    // (ADR-253: a range picker's start and end are DateInput nodes of their own.)
    expect(
      range.style.filter((entry) => entry.contentMinWidth === row),
    ).toHaveLength(2);
  });

  it("paints a DatePicker's DateInput as its own box, a range's pair bare inside the Group, and the button glyph from the picker's `iconName`", async () => {
    const pickerScene = async (definition: string) => {
      const scene = await open(
        definition as DefinitionId,
        `paint-${definition}`,
      );
      const input = scene.byType("DateInput")[0]!;
      const shapes = catalogRuleShapes({
        node: input.derivedProps
          ? { ...input, props: { ...input.props, ...input.derivedProps } }
          : input,
        rect: { width: 200, height: 20 },
        rule: scene.runtime.graph.library.rules.get("DateInput" as never)!,
        type: "DateInput",
        authoredVisual: {},
      });
      // The button glyph: the Icon inside the FieldButton instance in the Group (ADR-253).
      const icon = () => {
        const records = scene.root.canvasInputs;
        const button = scene
          .byType("Group")[0]!
          .children.map((id) => records.get(id)!)
          .find((node) => node.bindingId === "button")!;
        return records.get(button.children[0]!)!;
      };
      return { scene, shapes, icon };
    };
    const texts = (shapes: ReturnType<typeof catalogRuleShapes>) =>
      shapes.flatMap((shape) =>
        shape.type === "text" ? [(shape as { text: string }).text] : [],
      );
    const boxes = (shapes: ReturnType<typeof catalogRuleShapes>) =>
      shapes.filter(
        (shape) => shape.type === "roundRect" || shape.type === "border",
      );
    const iconName = (node: CatalogConsumerNode) =>
      node.derivedProps?.iconName ?? node.props.iconName;

    // DatePicker: the DateInput (an instance of the DateInput origin) draws the box.
    const picker = await pickerScene(
      "lib:definition:origin-component-datepicker",
    );
    expect(boxes(picker.shapes).length).toBeGreaterThan(0);
    expect(texts(picker.shapes)).toHaveLength(1);
    expect(iconName(picker.icon())).toBe("calendar");
    // The owner's icon edit reaches the trigger icon (incremental = fresh).
    picker.scene.root.dispatch("picker icon", [
      {
        kind: "patchNodeProp",
        id: picker.scene.nodeId,
        key: "iconName",
        write: { kind: "set", value: "clock" },
      },
    ]);
    expect(iconName(picker.icon())).toBe("clock");
    expect(new Map(picker.scene.root.canvasInputs)).toEqual(
      picker.scene.fresh(),
    );

    // DateRangePicker: the Group draws the box (S2 `FieldGroup` — 2026-11-14); RAC's start/end pair are
    // two DateInput instances that lay their box down in it (`CATALOG_FIELD_BOX_INPUT_STYLE` — the
    // Canvas paints them bare), around the separator Text.
    const range = await pickerScene(
      "lib:definition:origin-component-daterangepicker",
    );
    // (the field's own pair — its Popover's TimeFields stay hidden off a time granularity)
    const pair = range.scene.drawnByType("DateInput");
    expect(pair.map((node) => node.props.slot)).toEqual(["start", "end"]);
    for (const node of pair) expect(node.visual.fill).toBeUndefined();
    expect(texts(range.shapes)[0]).not.toContain("–");
    expect(
      range.scene.byType("Text").some((node) => node.props.children === "–"),
    ).toBe(true);
    expect(iconName(range.icon())).toBe("calendar");

    // A standalone DateField's DateInput stays its own field box.
    const field = await pickerScene(
      "lib:definition:origin-component-datefield",
    );
    expect(boxes(field.shapes).length).toBeGreaterThan(0);
  });

  it("gives a field Label's necessity part its text alike on a fresh build and after an `isRequired` edit", async () => {
    // (The value pass reads the field, not the Label's not-yet-derived `_necessityText` — a fresh
    //   build gave "" and an `isRequired` edit kept "(optional)", 2026-11-09.)
    for (const definition of ["datepicker", "textfield"]) {
      const scene = await open(
        `lib:definition:origin-component-${definition}` as DefinitionId,
        `necessity-${definition}`,
      );
      // (the field's own Label — a picker's Popover TimeFields stay hidden off a time granularity)
      const shown = (records: Map<string, CatalogConsumerNode>) => {
        const visible = (node: CatalogConsumerNode) => {
          for (
            let cursor: CatalogConsumerNode | undefined = node;
            cursor;
            cursor = cursor.parentId ? records.get(cursor.parentId) : undefined
          )
            if (cursor.hidden && cursor.id !== node.id) return false;
          return true;
        };
        return [...records.values()].filter(visible);
      };
      const text = (records: Map<string, CatalogConsumerNode>) =>
        shown(records)
          .filter((node) => node.props.slot === "necessity-label")
          .map((node) => [node.props.children, node.derivedProps?.children]);
      const write = (key: string, value: string | boolean) =>
        scene.root.dispatch(key, [
          {
            kind: "patchNodeProp",
            id: scene.nodeId,
            key,
            write: { kind: "set", value },
          },
        ]);
      write("necessityIndicator", "label");
      expect(text(new Map(scene.root.canvasInputs))).toEqual([
        ["(optional)", "(optional)"],
      ]);
      expect(text(scene.fresh())).toEqual([["(optional)", "(optional)"]]);
      write("isRequired", true);
      expect(text(new Map(scene.root.canvasInputs))).toEqual([
        ["(required)", "(required)"],
      ]);
      expect(text(scene.fresh())).toEqual([["(required)", "(required)"]]);
    }
  });

  it("paints a DateInput's RAC segments where the layout measured them, empty segments in the owner's placeholder paint", async () => {
    const measure = (text: string) => ({ width: text.length * 10, height: 20 });
    const paintOf = async (
      definition: string,
      locale: string,
      hourCycle?: string,
    ) => {
      const scene = await open(
        definition as DefinitionId,
        `segment-paint-${definition}-${locale}-${hourCycle ?? ""}`,
      );
      if (hourCycle)
        scene.root.dispatch("hour cycle", [
          {
            kind: "patchNodeProp",
            id: scene.nodeId,
            key: "hourCycle",
            write: { kind: "set", value: hourCycle },
          },
        ]);
      const root = new CatalogCompositionRoot(
        scene.runtime,
        new StyleLayoutEngine(),
        { width: 1440, height: 900 },
        undefined,
        undefined,
        measure,
        locale,
      );
      const input = [...root.canvasInputs.values()].find(
        (node) => node.bindingId === "dateinput",
      )!;
      const paint = root.dateSegmentPaint(input.id)!;
      const shapes = catalogRuleShapes({
        node: input.derivedProps
          ? { ...input, props: { ...input.props, ...input.derivedProps } }
          : input,
        rect: { width: 300, height: 20 },
        rule: scene.runtime.graph.library.rules.get("DateInput" as never)!,
        type: "DateInput",
        authoredVisual: {},
        paintProps: {
          _segmentRuns: paint.runs,
          _segmentPlaceholderFill: "#11223399",
        },
      });
      const texts = shapes.flatMap((shape) =>
        shape.type === "text"
          ? [shape as { text: string; x: number; fill?: unknown }]
          : [],
      );
      return { paint, texts };
    };
    // en-US `mm/dd/yyyy`: editable spans inset by the segment padding (2px each side).
    const picker = await paintOf(
      "lib:definition:origin-component-datepicker",
      "en-US",
    );
    expect(picker.paint.placeholder).toEqual({
      color: "var(--fg-muted)",
      opacity: 0.6,
    });
    // (2026-11-13: the DatePicker's Group is the box (S2 `FieldGroup`) — its DateInput is bare, as the
    //  range picker's: no border, no padding.)
    expect(picker.texts.map(({ text, x }) => [text, x])).toEqual([
      ["mm", 2],
      ["/", 24],
      ["dd", 36],
      ["/", 58],
      ["yyyy", 70],
    ]);
    expect(picker.texts.map(({ fill }) => fill === "#11223399")).toEqual([
      true,
      false,
      true,
      false,
      true,
    ]);
    // Range: the start DateInput is one row of its own (bare — no border, no padding).
    const range = await paintOf(
      "lib:definition:origin-component-daterangepicker",
      "en-US",
    );
    expect(range.texts.map(({ text, x }) => [text, x])).toEqual([
      ["mm", 2],
      ["/", 24],
      ["dd", 36],
      ["/", 58],
      ["yyyy", 70],
    ]);
    // ko-KR: the locale's own order and placeholders, not the en order.
    const korean = await paintOf(
      "lib:definition:origin-component-datepicker",
      "ko-KR",
    );
    expect(korean.texts.map(({ text }) => text).join("")).toBe(racKoreanRow());
    // TimeField: RAC formats the time fields only (`maxGranularity: "hour"`). The typed
    // `hourCycle` enum ("24" default) is what the DOM renderer gives RAC as a number: 24 → no day
    // period; 12 → the placeholder midnight's day period, in the locale's position.
    const time = await paintOf(
      "lib:definition:origin-component-timefield",
      "en-US",
    );
    expect(time.texts.map(({ text }) => text)).toEqual(["––", ":", "––"]);
    const dayPeriod = (locale: string) =>
      new Intl.DateTimeFormat(locale, { hour: "numeric", hour12: true })
        .formatToParts(new Date(2000, 0, 1, 0))
        .find((part) => part.type === "dayPeriod")!.value;
    const time12 = await paintOf(
      "lib:definition:origin-component-timefield",
      "en-US",
      "12",
    );
    expect(time12.texts.at(-1)).toEqual(
      expect.objectContaining({ text: dayPeriod("en-US"), fill: "#11223399" }),
    );
    const koreanTime = await paintOf(
      "lib:definition:origin-component-timefield",
      "ko-KR",
      "12",
    );
    expect(koreanTime.texts[0]).toEqual(
      expect.objectContaining({ text: dayPeriod("ko-KR") }),
    );
    expect(koreanTime.texts.map(({ text }) => text).slice(-3)).toEqual([
      "––",
      ":",
      "––",
    ]);
  });

  it("draws a DateField's input box at its laid-out height and the DateInput rule's corner, its empty segments in the DateInput rule's placeholder paint", async () => {
    const measure = (text: string, font: { fontStyle?: string }) => ({
      width: text.length * (font.fontStyle === "italic" ? 11 : 10),
      height: 20,
    });
    const scene = await open(
      "lib:definition:origin-component-datefield" as DefinitionId,
      "datefield-box",
    );
    scene.root.dispatch("size", [
      {
        kind: "patchNodeProp",
        id: scene.nodeId,
        key: "size",
        write: { kind: "set", value: "L" },
      },
    ]);
    const root = new CatalogCompositionRoot(
      scene.runtime,
      new StyleLayoutEngine(),
      { width: 1440, height: 900 },
      undefined,
      undefined,
      measure as never,
      "en-US",
    );
    const input = [...root.canvasInputs.values()].find(
      (node) => node.bindingId === "dateinput",
    )!;
    const paint = root.dateSegmentPaint(input.id)!;
    // (ADR-253: one DateSegment definition — the DateInput rule's — for every date field: no
    // italic, the field font.)
    expect(paint.placeholder.fontStyle).toBeUndefined();
    // `mm` 20 + 2×2 padding, then `/` — from the DateInput's own edge: it lays its box down in the
    // field's S2 `FieldGroup` (2026-11-14), whose border 2 and `edge-to-text` 15 (40 × 3/8 — ADR-295
    // Phase 3c-3) are before it.
    expect(paint.runs.slice(0, 2).map(({ text, x }) => [text, x])).toEqual([
      ["mm", 2],
      ["/", 24],
    ]);
    const shapes = catalogRuleShapes({
      node: input.derivedProps
        ? { ...input, props: { ...input.props, ...input.derivedProps } }
        : input,
      rect: { width: 300, height: 42 },
      rule: scene.runtime.graph.library.rules.get("DateInput" as never)!,
      type: "DateInput",
      authoredVisual: {},
      paintProps: catalogDateInputPaintProps(root, input),
    });
    expect(shapes.find((shape) => shape.type === "roundRect")).toEqual(
      expect.objectContaining({ height: 42, radius: input.visual.radius }),
    );
    // (The corner follows the DateInput rule's size step — L 9px, 2026-10-30.)
    expect(input.visual.radius).toBe(9);
    const texts = shapes.filter((shape) => shape.type === "text") as Array<{
      text: string;
      fontStyle?: string;
    }>;
    expect(texts.map(({ text, fontStyle }) => [text, fontStyle])).toEqual([
      ["mm", undefined],
      ["/", undefined],
      ["dd", undefined],
      ["/", undefined],
      ["yyyy", undefined],
    ]);
  });

  it("sizes a glyph by its authored fontSize over the size scale's iconSize (Preview renderIcon)", async () => {
    const scene = await open(
      "lib:definition:type-Icon" as DefinitionId,
      "glyph-project",
    );
    const base = (engine: StyleLayoutEngine) =>
      [...engine.styles.values()].find(
        (style) => typeof style.contentMinWidth === "number",
      )?.contentMinWidth;
    const scale = scene.byType("Icon")[0]!.visual.iconSize;
    expect(base(scene.engine)).toBe(scale);
    scene.root.dispatch("icon font size", [
      {
        kind: "patchNodeVisual",
        id: scene.nodeId,
        key: "fontSize",
        write: { kind: "set", value: 30 },
      },
    ]);
    // (ADR-295 Phase 3b: M is the S2 icon step 18 — the authored size is one no step has.)
    expect(30).not.toBe(scale);
    expect(
      [...scene.engine.styles.values()].some(
        (style) => style.contentMinWidth === 30 && style.contentHeight === 30,
      ),
    ).toBe(true);
  });
});
