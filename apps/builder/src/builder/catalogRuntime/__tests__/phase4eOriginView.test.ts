import "fake-indexeddb/auto";
import { panelTokenUse } from "../panelTokens";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { tokenToCSSVar } from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  LibraryDefinitionId,
  NodeId,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  LIBRARY_COMPONENT_PAGE,
  LOCAL_COMPONENT_PAGE,
  projectInstancesOf,
  withoutComponentPages,
} from "../../../../../../packages/shared/src/catalog/document/componentPages";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { resolveCatalogNode } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { CANVAS_VIEWPORT } from "../../../../../../packages/shared/src/catalog/runtime/canvasBreakpoints";
import {
  catalogSlotBand,
  catalogSlotMarks,
} from "../../workspace/canvas/catalog/catalogChrome";
import { resolveCatalogClickRecord } from "../canvasPick";
import { CatalogLayerTreeStore } from "../layerTree";
import {
  catalogComponentRole,
  catalogComponentState,
} from "../componentActions";
import { catalogComponentsPageCards } from "../componentsPage";
import { catalogBuiltinOrigins } from "../layouts";
import { getPaletteItems } from "../../panels/components/paletteItems";
import {
  CatalogOriginEditError,
  COMPONENTS_VIEW,
  ORIGIN_VIEW_NODE,
  PROJECT_ORIGIN_VIEW_NODE,
  originCardId,
  originInstanceId,
  originSampleId,
  componentPageNodeId,
  isPageCard,
} from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-248 4e (user 2026-10-01 · 2026-10-05): the Navigator Components tab opens the Components
 * page — one derived page (never in the document) that draws every built-in component origin
 * (the types the Components palette registers) by palette category, each with its state variants
 * as instances beside it. Root edits on an origin's sample are the project's defaults for that
 * origin (every instance shows them, undo takes them back); its children, its other fields, the
 * state variants and the page's own frames are not editable (user decision: root only).
 */
const BODY = "project:node:home-body" as NodeId;
const PLACED = "project:node:placed" as NodeId;

async function open() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:origin-view" as EntryId<"project">,
        name: "Origin view",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr248-4e-origin-view-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  // Button (ADR-276): its origin root takes `label` (a Button's text is a template child).
  const button = catalogBuiltinOrigins(library).find(
    (origin) => origin.name === "Button",
  )!;
  // A Button placed on the page (an instance of the origin).
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: PLACED,
          definitionId: button.id,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [PLACED],
      newId: workspace.newId,
    }),
  );
  return { workspace, library, button };
}
const graphOf = (workspace: CatalogWorkspace) => workspace.runtime.graph;
/** A line's cells frame: a grid (a theme card's captioned cells) or a wrapping row (user 2026-10-25). */
const isLineFrame = (child: NodeEntry | undefined) =>
  child?.definitionId === "lib:definition:type-frame" &&
  (child.layout?.gridTemplateColumns !== undefined ||
    child.layout?.flexWrap !== undefined);
/**
 * What a card holds after its title, its stage and lines frames opened up (user 2026-12-15 「Frame -
 * title - frame (center) - component - frame (Variants or Item)」): the stage frame stays one node
 * (its sample inside), the lines frame gives its lines.
 */
/** The names of a card's lines frame (its third frame — not a line's own cells frame). */
const LINES_FRAMES = new Set(["Variants", "Item", "Types"]);
const cardBody = (card: NodeEntry, nodeOf: (id: string) => NodeEntry) =>
  card.children
    .slice(1)
    .map(nodeOf)
    .flatMap((child) =>
      LINES_FRAMES.has(child.name ?? "") && !isLineFrame(child)
        ? child.children.map(nodeOf)
        : [child],
    );
/**
 * A card's lines (user 2026-10-25 — no frame per line or per cell): after the title, each line's
 * name (a Text) and its grids (frames named as the line) — a grid's first row the samples, the
 * rows under it their captions.
 */
const cardLines = (card: NodeEntry, nodeOf: (id: string) => NodeEntry) => {
  const lines: { name: string; grids: NodeEntry[] }[] = [];
  for (const child of cardBody(card, nodeOf)) {
    if (!isLineFrame(child)) continue;
    const last = lines.at(-1);
    if (last && last.name === child.name) last.grids.push(child);
    else lines.push({ name: child.name!, grids: [child] });
  }
  return lines;
};
/** A caption's mark (a theme card's — a component card's cells have none, user 2026-10-25). */
const captioned = (children: NodeEntry[]) =>
  children.some((child) => /^[◆◇] /.test(child.name ?? ""));
/**
 * A line's cells: each sample and the name of the caption under it — or, uncaptioned (a component
 * card's, user 2026-10-25 「origin, instance 표시 텍스트 제거」), the sample's own name.
 */
const lineCells = (
  line: { grids: NodeEntry[] },
  nodeOf: (id: string) => NodeEntry,
) =>
  line.grids.flatMap((grid) => {
    const children = grid.children.map(nodeOf);
    if (!captioned(children))
      return children.map((sample) => ({ name: sample.name, sample }));
    const columns = String(
      (grid.layout?.gridTemplateColumns as { value: string }).value,
    ).split(" ").length;
    return children.slice(0, columns).map((sample, at) => ({
      name: children[columns + at]!.name,
      sample,
    }));
  });
/**
 * A card holds its origin's cells itself, right under its title (user 2026-10-25 — no Origin line
 * name, no Origin line frame): the samples before its first line — an overlay's in its body line
 * (ADR-278: the body to the right of its trigger).
 */
const aloneCells = (card: NodeEntry, nodeOf: (id: string) => NodeEntry) => {
  const children = cardBody(card, nodeOf);
  // (A line: its name — a Text named as the grid after it — then its grids.)
  const grid = isLineFrame;
  const first = children.findIndex(
    (child, at) =>
      grid(child) ||
      (grid(children[at + 1]) && children[at + 1]!.name === child.name),
  );
  return children
    .slice(0, first < 0 ? undefined : first)
    .map((cell) =>
      cell.name === "Body line" || cell.name === "Stage"
        ? nodeOf(cell.children[0]!)
        : cell,
    )
    .map((sample) => ({ sample, name: sample.name }));
};
/** A Components page node's id: its stored one once the page is stored (ADR-282 Phase 3). */
const pageNode = (workspace: CatalogWorkspace, viewId: string): NodeId => {
  const stored = componentPageNodeId(viewId);
  return (graphOf(workspace).storedEntry(stored) ? stored : viewId) as NodeId;
};
const placedLabel = (workspace: CatalogWorkspace) =>
  resolveCatalogNode(graphOf(workspace), PLACED).props.label;

// ADR-306 — the Library page stores its Chart type cards once the families are loaded.
beforeAll(preloadChartFamilies);

describe("ADR-248 4e library origin view", () => {
  it("lists one built-in origin per palette component, in palette order", async () => {
    const { library } = await open();
    const origins = catalogBuiltinOrigins(library);
    expect(origins.length).toBeGreaterThan(30);
    expect(
      origins.every((origin) => origin.id.startsWith("lib:definition:origin-")),
    ).toBe(true);
    // State variants (`--hover` …) are not listed; each origin once.
    // (ADR-349: the ColorPicker's shared-mode origin is an origin of its own, not a state.)
    expect(
      origins.filter(
        (origin) =>
          origin.id.includes("--") &&
          origin.id !== "lib:definition:origin-component-colorpicker--shared",
      ),
    ).toEqual([]);
    expect(new Set(origins.map((origin) => origin.id)).size).toBe(
      origins.length,
    );
    expect(origins.map((origin) => origin.name)).toEqual(
      expect.arrayContaining(["Button", "ToggleButton", "TextField"]),
    );
  });

  it("opening an origin shows the Components page (stored as the project's Library page the first time — ADR-282 Phase 3) with its sample selected", async () => {
    const { workspace, button } = await open();
    const sampleId = originSampleId(button.id);
    const revealed: string[] = [];
    workspace.subscribeRevealRecord((identity) => revealed.push(identity));
    workspace.showDefinition(button.id);
    expect(workspace.session.getSnapshot().definitionView).toBe(
      COMPONENTS_VIEW,
    );
    // The Canvas is asked to bring that component's card into view.
    expect(revealed).toEqual([
      workspace.itemsOfNode(pageNode(workspace, originCardId(button.id)), 1)[0]!
        .identity,
    ]);
    expect(
      workspace.session.getSnapshot().selection.map((item) => item.target),
    ).toEqual([{ kind: "node", id: sampleId }]);
    const roots = [...workspace.root.domInputs.values()].filter(
      (record) => record.parentId === "catalog:root",
    );
    expect(roots.map((record) => record.sourceId)).toEqual([
      ORIGIN_VIEW_NODE,
      PROJECT_ORIGIN_VIEW_NODE,
    ]);
    // Layers: the stored page is a page (user 2026-10-25) — body > cards > lines; the Origin
    // line's first row is the origin (its sample), the other lines' the instances.
    const store = new CatalogLayerTreeStore(
      {
        readModel: workspace.readModel,
        graph: graphOf(workspace),
        subscribeSteps: (listener) =>
          workspace.runtime.subscribeSteps(listener),
      },
      COMPONENTS_VIEW,
    );
    store.connect();
    const [root] = store.getSnapshot();
    expect(root!.role).toBe(undefined);
    expect(root!.body).toBe(true);
    const expandTo = (...records: string[]) =>
      store.setExpanded(
        new Set(
          records.flatMap((record) => {
            const path = record.split("::")[0]!.split("/");
            return path.map(
              (id, at) => `${path.slice(0, at + 1).join("/")}::${id}`,
            );
          }),
        ),
      );
    const rowOf = (
      rows: ReturnType<typeof store.getSnapshot>,
      id: string,
    ): (typeof rows)[number] | undefined => {
      for (const row of rows) {
        if (row.id === id) return row;
        const found = rowOf(row.children ?? [], id);
        if (found) return found;
      }
      return undefined;
    };
    const sampleRecord = workspace.itemsOfNode(sampleId, 1)[0]!.identity;
    const hoverRecord = workspace.itemsOfNode(
      pageNode(workspace, originInstanceId(button.id, "primary")),
      1,
    )[0]!.identity;
    expandTo(sampleRecord, hoverRecord);
    const originRow = rowOf(store.getSnapshot(), sampleRecord)!;
    expect(originRow.role).toBe("origin");
    expect(originRow.name).toBe("Button");
    expect(originRow.hasChildren).toBe(true);
    const hoverRow = rowOf(store.getSnapshot(), hoverRecord)!;
    expect(hoverRow.role).toBe("instance");
    // The card's frames are rows (a page's frames): the card under the body, then its line.
    const names = sampleRecord
      .split("::")[0]!
      .split("/")
      .map(
        (id) =>
          (graphOf(workspace).getEntry(id) as NodeEntry | undefined)?.name,
      );
    // (No Origin line: the ◆ stands right under the card's title — user 2026-10-25.)
    expect(names.filter(Boolean)).not.toContain("Origin");
    expect(names.filter(Boolean)[0]).toBe("Button");
    expect(catalogComponentRole(graphOf(workspace), sampleId)).toBe("origin");
    const hover = pageNode(workspace, originInstanceId(button.id, "primary"));
    expect(catalogComponentRole(graphOf(workspace), hover)).toBe("instance");
    // Every drawn node has a position (selection, panels): the Button origin and a variant.
    for (const id of [sampleId, hover]) {
      const [item] = workspace.itemsOfNode(id, 1);
      expect(workspace.positionOfRecord(item!.identity)).toBeDefined();
    }
    // A Canvas click picks the sample or instance under it; a card's own frames pick the card.
    const records = workspace.root.domInputs;
    const recordOf = (id: string) =>
      workspace.itemsOfNode(id as NodeId, 1)[0]!.identity;
    const label = [...records.values()].find(
      (record) =>
        record.sourceId ===
        componentPageNodeId(
          `${ORIGIN_VIEW_NODE}/origin/${button.id}/line/variants/label`,
        ),
    )!;
    expect(resolveCatalogClickRecord(records, label.id, undefined)).toBe(
      recordOf(pageNode(workspace, originCardId(button.id))),
    );
    for (const id of [sampleId, hover])
      expect(resolveCatalogClickRecord(records, recordOf(id), undefined)).toBe(
        recordOf(id),
      );
    // The page is the document's (a component page — not a route, not Preview's); its samples are
    // not. Opening it made no history step.
    const graph = graphOf(workspace);
    const exported = graph.exportDocument();
    expect(exported.entries[ORIGIN_VIEW_NODE]).toBeDefined();
    expect(exported.entries[sampleId]).toBe(undefined);
    expect(exported.entries[LIBRARY_COMPONENT_PAGE]).toMatchObject({
      kind: "page",
      children: [ORIGIN_VIEW_NODE],
    });
    const project = exported.entries[graph.projectId] as ProjectEntry;
    expect(project.componentPageIds).toEqual([
      LIBRARY_COMPONENT_PAGE,
      LOCAL_COMPONENT_PAGE,
    ]);
    expect(project.pageIds).not.toContain(LIBRARY_COMPONENT_PAGE);
    expect(project.pageIds).not.toContain(LOCAL_COMPONENT_PAGE);
    expect(
      withoutComponentPages(exported).entries[ORIGIN_VIEW_NODE],
    ).toBeUndefined();
    // (The fixture's own insert only.)
    expect(workspace.history.getSnapshot().labels).toEqual(["Insert"]);
    // The showcase instances are not the project's (what an origin edit is said to reach).
    expect(projectInstancesOf(graph, button.id)).toEqual([PLACED]);
    workspace.showDefinition(undefined);
    expect(graph.getEntry(ORIGIN_VIEW_NODE)).toBeDefined();
    expect(graph.viewEntryIds()).toEqual([]);
    workspace.dispose();
  });

  it("shows the editable item first in its collection, preserving the other instances and their sample text", async () => {
    const { workspace } = await open();
    const graph = graphOf(workspace);
    const lib = (key: string): LibraryDefinitionId =>
      `lib:definition:origin-component-${key}`;
    const collections = [
      [
        "menu",
        "menu-item-default",
        "Popover/Menu",
        "MenuItem",
        ["Menu Item 1", "Menu Item 2", "Menu Item 3"],
      ],
      ["tabs", "tab-item-default", "TabList", "Tab", ["Tab 1", "Tab 2"]],
      [
        "breadcrumbs",
        "breadcrumb-item-default",
        null,
        "Breadcrumb",
        ["Home", "Category", "Page"],
      ],
      [
        "sidenav",
        "sidenavitem",
        null,
        "SideNavItem",
        ["Home", "Guides", "Settings"],
      ],
      ["tree", "tree-item-default", null, "TreeItem", ["Node 1", "Node 2"]],
      [
        "listbox",
        "listbox-item-default",
        null,
        "ListBoxItem",
        ["Inbox", "Starred", "Archive"],
      ],
      [
        "gridlist",
        "gridlist-item-default",
        null,
        "GridListItem",
        ["Documents", "Images", "Downloads"],
      ],
      [
        "taggroup",
        "tag-item-default",
        "TagList",
        "Tag",
        ["Chocolate", "Mint", "Strawberry", "Vanilla"],
      ],
    ] as const;
    workspace.showDefinition(COMPONENTS_VIEW);
    for (const unlocked of [false, true]) {
      if (unlocked) workspace.setLibraryUnlocked(true);
      const { root } = workspace;
      const drawn = (definition: LibraryDefinitionId) =>
        unlocked
          ? graph.getDefinitionOverride(definition)!.templateRootId!
          : originSampleId(definition);
      const record = (id: string) => root.canvasInputs.get(id)!;
      const children = (id: string, type: string) =>
        record(id)
          .children.map(record)
          .filter((item) => root.typeOf(item) === type);
      const texts = (id: string): string[] => {
        const { props, children } = record(id);
        return [
          ...(typeof props.children === "string" ? [props.children] : []),
          ...children.flatMap(texts),
        ];
      };
      for (const [host, part, list, type, labels] of collections) {
        const card = componentPageNodeId(originCardId(lib(host)));
        const cardId = workspace.itemsOfNode(card)[0]!.identity;
        const body = record(cardId)
          .children.slice(1)
          .map((id) => (graph.getEntry(record(id).sourceId) as NodeEntry).name);
        expect(body, host).toEqual([host === "menu" ? "Body line" : "Stage"]);
        // The same origin can also appear inside another card (SideNavPanel).
        const parent = record(record(cardId).children[1]!).children[0]!;
        expect(record(parent).sourceId, host).toBe(drawn(lib(host)));
        const holder = list
          ? list.split("/").reduce((id, t) => children(id, t)[0]!.id, parent)
          : parent;
        if (host === "menu") {
          expect(record(holder).props.selectionMode).toBe("single");
          expect(record(holder).props.selectedKeys).toEqual(["item-2"]);
        }
        const items = children(holder, type);
        expect(items, host).toHaveLength(labels.length);
        if (host === "menu") {
          expect(items.map((item) => item.derivedProps?._isSelected)).toEqual([
            false,
            true,
            false,
          ]);
          const action = componentPageNodeId(originCardId(lib("actionmenu")));
          const actionId = workspace.itemsOfNode(action)[0]!.identity;
          const trigger = record(record(actionId).children[1]!).children[0]!;
          const popup = children(trigger, "Popover")[0]!;
          const menu = children(popup.id, "Menu")[0]!;
          const actionItem = children(menu.id, "MenuItem")[0]!;
          expect(actionItem.sourceId).not.toBe(drawn(lib(part)));
          expect(
            resolveCatalogClickRecord(root.domInputs, actionItem.id, undefined),
          ).not.toBe(actionItem.id);
        }
        const origin = lib(part);
        const first = items[0]!;
        expect(first.sourceId, host).toBe(drawn(origin));
        for (const [index, item] of items.entries()) {
          const { target } = workspace.itemOfRecord(item.id)!;
          const state = catalogComponentState(graph, target, COMPONENTS_VIEW);
          expect(
            (index === 0 ? state.originOf : state.instanceOf)?.definitionId,
            host,
          ).toBe(origin);
          expect(texts(item.id), host).toContain(labels[index]);
        }
        if (host === "tree") expect(texts(first.id)).toContain("Node 1.1");
        if (host === "sidenav")
          expect(texts(items[1]!.id)).toContain("Getting started");
        expect(
          resolveCatalogClickRecord(root.domInputs, first.id, undefined),
          host,
        ).toBe(first.id);
        const reveal: string[] = [];
        const stop = workspace.subscribeRevealRecord((id) => reveal.push(id));
        workspace.showDefinition(origin);
        stop();
        expect(reveal, host).toEqual([cardId]);
        expect(workspace.session.getSnapshot().selection, host).toEqual([
          workspace.itemOfRecord(first.id),
        ]);
      }
    }
    workspace.dispose();
  }, 30000);

  it("the page: standalone origins have a card, StepList and Disclosure share their parent's", async () => {
    const { workspace, library } = await open();
    workspace.showDefinition(COMPONENTS_VIEW);
    const graph = graphOf(workspace);
    const nodeOf = (id: string) =>
      graph.getEntry(pageNode(workspace, id)) as NodeEntry;
    // Only the two dedicated origins move inside a card. Shared controls keep their own.
    const cards = catalogComponentsPageCards(graph).map(nodeOf);
    // (No Icons card — user 2026-10-25; no Typography · Spacing card — user 2026-11-27.)
    const THEME = ["Colors"];
    expect(
      cards
        .map((card) => card.name)
        .filter((name) => !THEME.includes(name!))
        .sort(),
    ).toEqual(
      catalogBuiltinOrigins(library)
        .map((origin) => origin.name)
        .filter((name) => name !== "Disclosure" && name !== "StepList")
        .sort(),
    );
    // The theme's cards come first, titled by name (no number — user 2026-10-25); its values are the
    // theme color table's (a swatch per color).
    const titleOf = (name: string) =>
      nodeOf(cards.find((candidate) => candidate.name === name)!.children[0]!)
        .name;
    expect(THEME.map(titleOf)).toEqual(["COLORS"]);
    expect(
      THEME.map((name) => cards.findIndex((card) => card.name === name)),
    ).toEqual([0]);
    const themeNode = (path: string) =>
      nodeOf(`${ORIGIN_VIEW_NODE}/theme/${path}`);
    expect(themeNode("colors/accent/sample").visual).toMatchObject({
      backgroundColor: {
        kind: "set",
        // The `{color.accent}` token, not the hex it resolves to — the page is stored, so the swatch
        // follows the theme when its accent changes (user 2026-12-15).
        value: panelTokenUse(tokenToCSSVar("{color.accent}")),
      },
    });
    // A swatch is a 24 × 24 cell over its name alone — no hex line (user 2026-11-27 「견본 격자,
    // hex 빼기, 크기도 24*24」: the card took 1440px).
    expect(themeNode("colors/accent/sample").sizing).toMatchObject({
      width: { kind: "set", value: 24 },
      height: { kind: "set", value: 24 },
    });
    expect(
      graph.getEntry(
        pageNode(
          workspace,
          `${ORIGIN_VIEW_NODE}/theme/colors/accent/caption/0`,
        ),
      ),
    ).toBeDefined();
    expect(
      graph.getEntry(
        pageNode(
          workspace,
          `${ORIGIN_VIEW_NODE}/theme/colors/accent/caption/1`,
        ),
      ),
    ).toBeUndefined();
    // Colors keeps its first twelve roles and adds a third row of semantic colors.
    const linesOf = (name: string) =>
      cardLines(
        cards.find((candidate) => candidate.name === name)!,
        nodeOf,
      );
    const cellsOf = (line: { grids: NodeEntry[] }) => lineCells(line, nodeOf);
    const colorRows = linesOf("Colors");
    expect(colorRows).toHaveLength(1);
    // Six columns — three on the mobile page.
    const [swatchGrid] = colorRows[0]!.grids;
    expect(colorRows[0]!.grids).toHaveLength(1);
    expect(new Set(swatchGrid!.children).size).toBe(17);
    expect(
      String(
        (swatchGrid!.layout?.gridTemplateColumns as { value: string }).value,
      ),
    ).toBe("repeat(6, minmax(0, 1fr))");
    expect(
      String(
        (
          swatchGrid!.responsive?.mobile?.layout?.gridTemplateColumns as {
            value: string;
          }
        ).value,
      ),
    ).toBe("repeat(3, minmax(0, 1fr))");
    const roleOf = (cell: NodeEntry) => nodeOf(cell.children[1]!).name;
    expect(swatchGrid!.children.map(nodeOf).map(roleOf)).toEqual([
      "background",
      "foreground",
      "primary",
      "secondary",
      "muted",
      "accent",
      "border",
      "chart-1",
      "chart-2",
      "chart-3",
      "chart-4",
      "chart-5",
      "neutral",
      "notice",
      "informative",
      "positive",
      "negative",
    ]);
    const samples = swatchGrid!.children.map((id) =>
      nodeOf(nodeOf(id).children[0]!),
    );
    expect(new Set(samples.map((sample) => sample.id)).size).toBe(17);
    for (const [index, name] of (
      ["neutral", "notice", "informative", "positive", "negative"] as const
    ).entries()) {
      expect(samples[index + 12]!.visual.backgroundColor).toEqual({
        kind: "set",
        value: panelTokenUse(tokenToCSSVar(`{color.${name}}`)),
      });
    }
    // No Typography · Spacing card (user 2026-11-27 「typo, spacing 은 빼도 되지 않을까」).
    expect(
      graph.getEntry(
        pageNode(workspace, `${ORIGIN_VIEW_NODE}/theme/spacing/card`),
      ),
    ).toBeUndefined();
    expect(
      graph.getEntry(
        pageNode(workspace, `${ORIGIN_VIEW_NODE}/theme/typography/card`),
      ),
    ).toBeUndefined();
    const card = cards.find((candidate) => candidate.name === "Button")!;
    const title = nodeOf(card.children[0]!);
    const rows = linesOf("Button");
    expect(title.name).toBe("BUTTON");
    // The origin under the title (no Origin line — user 2026-10-25), then its instances: a line
    // per variant (no line of sizes — a size is a prop of every instance, and the line took most
    // of a card).
    // (one line of the variants, each at rest — no state instances; user 2026-12-15)
    expect(rows.map((row) => row.name)).toEqual(["Variants"]);
    const sampleOf = (cell: { sample: NodeEntry }) => cell.sample;
    const origin = "lib:definition:origin-component-button";
    // The origin's cell holds its one editable sample — no caption under it (user 2026-10-25
    // 「origin, instance 표시 텍스트 제거」: Layers marks it ◆).
    const [originCell] = aloneCells(card, nodeOf);
    expect(originCell!.name).toBe("Button");
    expect(sampleOf(originCell!).id).toBe(originSampleId(origin));
    // The Variants line: an instance of the origin per variant, at rest — one grid, named by their
    // instances; no Disabled · Hover · Pressed · Focus Visible instance.
    expect(rows[0]!.grids).toHaveLength(1);
    const variantCells = cellsOf(rows[0]!);
    expect(variantCells.map((cell) => cell.name)).toEqual([
      "Button / Accent",
      "Button / Primary",
      "Button / Secondary",
      "Button / Negative",
      "Button / Premium",
      "Button / Genai",
    ]);
    expect(
      variantCells.every((cell) => sampleOf(cell).definitionId === origin),
    ).toBe(true);
    // A card has no Parts row (it drew the origin once more).
    expect(linesOf("TextField").map((row) => row.name)).not.toContain("Parts");
    expect(linesOf("Menu")).toEqual([]);
    // (No States line — a state is not drawn as an instance, user 2026-12-15.)
    expect(linesOf("SideNavPanel").map((row) => row.name)).toEqual([]);
    // A field with a control Group (ADR-256 Phase 6b — a ComboBox's list items sit in its ListBox
    // part) is not a collection: no Item line.
    expect(linesOf("ComboBox").map((row) => row.name)).not.toContain("Item");
    const ITEM_ORIGIN =
      "lib:definition:origin-component-menu-item-default" as LibraryDefinitionId;
    const itemSample = nodeOf(originSampleId(ITEM_ORIGIN));
    expect(itemSample.definitionId).toBe(ITEM_ORIGIN);
    expect(
      catalogComponentState(graph, itemSample.id, COMPONENTS_VIEW),
    ).toMatchObject({
      originOf: { definitionId: ITEM_ORIGIN },
    });
    // (Its label filled in as the instances' — the origin's `{label}` alone draws nothing.)
    expect(
      itemSample.descendantOverrides.find(
        (item) => item.kind === "patch" && item.props,
      ),
    ).toMatchObject({
      address: { instances: [itemSample.id] },
      props: { children: { kind: "set", value: "Menu Item 1" } },
    });
    // Every page node stands in one place (no item origin's sample is drawn twice).
    const placed = new Map<string, number>();
    const visit = (id: string) => {
      for (const child of (graph.getEntry(id) as NodeEntry | undefined)
        ?.children ?? []) {
        placed.set(child, (placed.get(child) ?? 0) + 1);
        visit(child);
      }
    };
    visit(ORIGIN_VIEW_NODE);
    expect([...placed].filter(([, count]) => count > 1)).toEqual([]);
    expect(workspace.itemsOfNode(originSampleId(ITEM_ORIGIN))).toHaveLength(1);
    // An item origin with a card of its own (a ButtonGroup's Button) is not drawn again.
    const buttonGroup = cards.find(
      (candidate) => candidate.name === "ButtonGroup",
    );
    if (buttonGroup) {
      const groupRows = linesOf("ButtonGroup");
      const itemRow = groupRows.find((row) => row.name === "Item");
      if (itemRow)
        expect(cellsOf(itemRow).map((cell) => cell.name)[0]).toMatch(
          /^ButtonGroup \/ Item \//,
        );
    }
    // The Library is locked: the item origin's sample takes no edit (user 2026-10-25).
    expect(() =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: itemSample.id }],
          visual: { paddingTop: { kind: "set", value: 20 } },
        }),
      ),
    ).toThrow(new CatalogOriginEditError("LIBRARY_LOCKED"));
    const accentCell = sampleOf(cellsOf(rows[0]!)[0]!);
    expect(accentCell.definitionId).toBe(origin);
    expect(accentCell.props).toEqual({
      variant: { kind: "set", value: "accent" },
    });
    expect(catalogComponentRole(graph, accentCell.id)).toBe("instance");
    // No instance of a card sets a size.
    expect(
      rows.flatMap((row) =>
        cellsOf(row).map((cell) => sampleOf(cell).props.size),
      ),
    ).toEqual(rows.flatMap((row) => cellsOf(row).map(() => undefined)));
    const cardOf = (name: string) =>
      cards.find((candidate) => candidate.name === name)!;
    // Dialog · Popover · ContextualHelp (their body open), CardView and the collections · groups ·
    // containers draw their origin alone — no filled instance beside it (user 2026-10-25).
    for (const name of [
      "Dialog",
      "Popover",
      "ContextualHelp",
      "CardView",
      "ListBox",
      "GridList",
      "Tree",
      "Table",
      "CheckboxGroup",
      "RadioGroup",
      "Toolbar",
      "ToggleButtonGroup",
      "ButtonGroup",
      "Accordion",
      "Nav",
      "SideNav",
      "Card",
      "Tabs",
      "Breadcrumbs",
      "AvatarGroup",
      "Form",
      "TagGroup",
      "Menu",
      "Tooltip",
    ])
      expect([
        name,
        aloneCells(cardOf(name), nodeOf).map((cell) => cell.name),
      ]).toEqual([name, [name]]);
    // These cards draw no Variants line (user 2026-10-25) — the Origin line alone, held by the
    // card itself: no line name or frame, the ◆ after the title (user 2026-10-25).
    for (const name of [
      "CardView",
      "Badge",
      "Meter",
      "StatusLight",
      "InlineAlert",
      "Toast",
      "LinkButton",
      "Card",
    ])
      expect([name, linesOf(name).length]).toEqual([name, 0]);
    const meter = cardOf("Meter");
    expect(aloneCells(meter, nodeOf).map((cell) => cell.name)).toEqual([
      "Meter",
    ]);
    // (The card's stage frame draws the ◆ — and holds its origin reference.)
    const stage = nodeOf(meter.children[1]!);
    expect(stage.name).toBe("Stage");
    expect(nodeOf(stage.children[0]!).id).toBe(
      originSampleId(
        "lib:definition:origin-component-meter" as LibraryDefinitionId,
      ),
    );
    expect(
      (
        graph.storedEntry(
          pageNode(
            workspace,
            `${originCardId(
              "lib:definition:origin-component-meter" as LibraryDefinitionId,
            ).slice(0, -"/card".length)}/origin/stage` as NodeId,
          ),
        ) as NodeEntry
      ).originOf,
    ).toBe("lib:definition:origin-component-meter");
    // A Chart card is its origin alone (user 2026-12-15 「차트도 library 에서는 1개만」): no Types line
    // of the palette's chart types, no layer presets (ADR-328 Decision 15 — palette creations).
    expect(linesOf("Chart")).toEqual([]);
    const rectOf = (id: string) => {
      const [record] = workspace.root.recordsOfSource(id);
      return workspace.root.getGeometry([record!]).get(record!)!;
    };
    // The ◆ is the card's inner width.
    const chart =
      "lib:definition:origin-component-chart" as LibraryDefinitionId;
    const chartInner =
      rectOf(pageNode(workspace, originCardId(chart))).width - 2 * 24;
    expect(rectOf(pageNode(workspace, originSampleId(chart))).width).toBe(
      chartInner,
    );
    // A ColorSlider's and a DropZone's ◆ fill their card (no 300px cap · the DropZone's height its
    // content's — the page's values, the rule's stay the origin's and its instances'), a
    // ColorField's Input its field (the rule's per-size `ch` cap is gone) — user 2026-10-25.
    const innerOf = (name: string) =>
      rectOf(
        pageNode(
          workspace,
          originCardId(
            `lib:definition:origin-component-${name}` as LibraryDefinitionId,
          ),
        ),
      ).width -
      2 * 24;
    const sampleRect = (name: string) =>
      rectOf(
        pageNode(
          workspace,
          originSampleId(
            `lib:definition:origin-component-${name}` as LibraryDefinitionId,
          ),
        ),
      );
    const colorField = workspace.root.recordsOfSource(
      pageNode(
        workspace,
        originSampleId(
          "lib:definition:origin-component-colorfield" as LibraryDefinitionId,
        ),
      ),
    )[0]!;
    // (The control is the field's box Group — S2 `FieldGroup`, 2026-11-14 — it fills the field.)
    const fieldInput = workspace.root.canvasInputs
      .get(colorField)!
      .children.find(
        (id) =>
          workspace.root.canvasInputs.get(id)?.definitionId ===
          "lib:definition:type-Group",
      )!;
    const widthOf = (record: string) =>
      workspace.root.getGeometry([record]).get(record)!.width;
    expect([
      sampleRect("colorslider").width,
      sampleRect("dropzone").width,
      // The DropZone fits its IllustratedMessage and heading inside the card.
      sampleRect("dropzone").height < 200,
      widthOf(fieldInput),
    ]).toEqual([
      innerOf("colorslider"),
      innerOf("dropzone"),
      true,
      widthOf(colorField),
    ]);
    // A Menu's trigger button has the Button's metrics at the same size (padding, min width).
    // ADR-278: the card draws the Menu's body (its Popover, open) beside the trigger, so the
    // sample's box is wider and taller than the trigger's (the 2026-10-21 test checks the body).
    const menuSample = originSampleId(
      "lib:definition:origin-component-menu" as LibraryDefinitionId,
    );
    const menuRect = rectOf(menuSample);
    const [menuRecord] = workspace.root.recordsOfSource(menuSample);
    const triggerRecord = workspace.root.canvasInputs.get(menuRecord!)!
      .children[0]!;
    const triggerRect = workspace.root
      .getGeometry([triggerRecord])
      .get(triggerRecord)!;
    // (A Button instance at rest: its cell hugs it, as the trigger's.)
    const buttonRect = rectOf(
      pageNode(
        workspace,
        originInstanceId(
          "lib:definition:origin-component-button" as LibraryDefinitionId,
          "primary",
        ),
      ),
    );
    expect([triggerRect.width, triggerRect.height]).toEqual([
      buttonRect.width,
      buttonRect.height,
    ]);
    expect(menuRect.width).toBeGreaterThan(buttonRect.width);
    expect(menuRect.height).toBeGreaterThan(buttonRect.height);
    // The body is a grid of twelve equal columns on desktop (user 2026-12-16 「12 column」; 4 until
    // then), the cards directly in it in their numbered order, row by row; it is the breakpoint's
    // page wide (a page body's width — desktop, tablet, mobile) and as tall as its cards
    // (`height: 100%`).
    const body = nodeOf(ORIGIN_VIEW_NODE);
    expect(body.layout).toMatchObject({
      display: { kind: "set", value: "grid" },
      gridTemplateColumns: {
        kind: "set",
        value: "repeat(12, minmax(0, 1fr))",
      },
    });
    expect(body.children.every((id) => isPageCard(id))).toBe(true);
    // Every card is its grid column's width (`width: 100%` — user 2026-10-25).
    expect(
      new Set(
        body.children.map((id) => JSON.stringify(nodeOf(id).visual.width)),
      ),
    ).toEqual(new Set([JSON.stringify({ kind: "set", value: "100%" })]));
    // … its min · max sizes auto (user 2026-10-25).
    expect(
      body.children.flatMap((id) => {
        const { visual, sizing } = nodeOf(id) as NodeEntry & {
          sizing?: Record<string, unknown>;
        };
        return ["minWidth", "maxWidth", "minHeight", "maxHeight"].filter(
          (key) =>
            (visual as Record<string, unknown>)[key] !== undefined ||
            sizing?.[key] !== undefined,
        );
      }),
    ).toEqual([]);
    const boxes = body.children.map((id) => rectOf(id));
    // Cards differ in size (user 2026-12-16 「각 컴퍼넌트 마다 영역」): a card takes `columns × rows`
    // of the grid (`LIBRARY_CARD_AREA`), placed by its own lines — k columns plus the gaps between
    // them, and, with rows, rows of 144 plus the gaps. (`libraryCardFit.test.ts` holds every card
    // to its area.)
    const share = (CANVAS_VIEWPORT.desktop.width - 2 * 16 - 11 * 16) / 12;
    const lineOf = (id: NodeId, key: string) =>
      (nodeOf(id).layout as Record<string, { value?: string }>)[key]?.value;
    const spanOfCard = (id: NodeId) =>
      Number(lineOf(id, "gridColumnEnd")!.replace("span ", ""));
    const spans = body.children.map(spanOfCard);
    expect(new Set(spans).size).toBeGreaterThan(4);
    expect(
      body.children.every(
        (id, at) =>
          Math.abs(
            boxes[at]!.width - (spans[at]! * share + (spans[at]! - 1) * 16),
          ) < 1 &&
          Math.abs(
            boxes[at]!.x -
              (16 + (Number(lineOf(id, "gridColumnStart")) - 1) * (share + 16)),
          ) < 1,
      ),
    ).toBe(true);
    // … no two cards overlap.
    const overlap = (a: (typeof boxes)[number], b: (typeof boxes)[number]) =>
      a.x < b.x + b.width - 1 &&
      b.x < a.x + a.width - 1 &&
      a.y < b.y + b.height - 1 &&
      b.y < a.y + a.height - 1;
    expect(
      boxes.some((box, at) =>
        boxes.slice(at + 1).some((other) => overlap(box, other)),
      ),
    ).toBe(false);
    // The rows are Auto — no row template, `grid-auto-rows` is one unit at least (user 2026-12-16
    // 「rows 69 를 auto 로」): a card's top is its row line's, a card is its rows' height, and a row
    // nothing starts in is as tall as the rest.
    const bodyLayout = body.layout as Record<string, { value?: string }>;
    expect(bodyLayout.gridTemplateRows).toBeUndefined();
    expect(bodyLayout.gridAutoRows?.value).toBe("144px");
    expect(
      body.children.every((id) => {
        const height = (nodeOf(id).sizing as Record<string, { value?: string }>)
          .height?.value;
        return height === "100%" || height === undefined;
      }),
    ).toBe(true);
    expect(
      body.children.every((id, at) => {
        const rowStart = Number(lineOf(id, "gridRowStart"));
        const rows = Number(lineOf(id, "gridRowEnd")!.replace("span ", ""));
        return (
          Math.abs(boxes[at]!.y - (16 + (rowStart - 1) * 160)) < 1 &&
          Math.abs(boxes[at]!.height - (rows * 144 + (rows - 1) * 16)) < 1
        );
      }),
    ).toBe(true);
    expect(boxes[0]!.x).toBe(16);
    expect(rectOf(ORIGIN_VIEW_NODE).width).toBe(CANVAS_VIEWPORT.desktop.width);
    const lastCard = boxes.at(-1)!;
    expect(rectOf(ORIGIN_VIEW_NODE).height).toBeCloseTo(
      Math.max(...boxes.map((box) => box.y + box.height)) + 16,
      0,
    );
    expect(lastCard.y).toBeGreaterThan(CANVAS_VIEWPORT.desktop.height);
    // Two columns on tablet (a card wider than six of the twelve spans both), one on mobile (none).
    for (const [breakpoint, columns] of [
      ["tablet", 2],
      ["mobile", 1],
    ] as const) {
      workspace.setBreakpoint(breakpoint);
      const xs = body.children.map((id) => rectOf(id).x);
      const share =
        (CANVAS_VIEWPORT[breakpoint].width - 2 * 16 - (columns - 1) * 16) /
        columns;
      expect([
        breakpoint,
        rectOf(ORIGIN_VIEW_NODE).width,
        new Set(xs).size,
        [
          ...new Set(body.children.map((id) => Math.round(rectOf(id).width))),
        ].sort((x, y) => x - y),
      ]).toEqual([
        breakpoint,
        CANVAS_VIEWPORT[breakpoint].width,
        columns,
        columns === 1
          ? [Math.round(share)]
          : [Math.round(share), Math.round(2 * share + 16)],
      ]);
    }
    // On mobile the Chart no longer widens the one column past the page (user 2026-10-25: its
    // fixed 248px type columns and 320px ◆ made every card 512 wide). (This env's text is
    // narrower than a browser's: live, the five-column state lines still do — 2026-10-25.)
    expect(new Set(body.children.map((id) => rectOf(id).width))).toEqual(
      new Set([CANVAS_VIEWPORT.mobile.width - 2 * 16]),
    );
    // … nor, unlocked, an origin's copy (its own width — a Dialog's, 400 until 2026-10-25; user 2026-10-25
    // 「edit 모드시 다시 mobile 넓이를 넘어선다」): the columns are equal shares.
    workspace.setLibraryUnlocked(true);
    expect(new Set(body.children.map((id) => rectOf(id).width))).toEqual(
      new Set([CANVAS_VIEWPORT.mobile.width - 2 * 16]),
    );
    workspace.setLibraryUnlocked(false);
    // A component card's lines wrap (a flex row as wide as the card — user 2026-10-25: five
    // `auto` columns of states made every mobile card 525 wide live); a theme card's captioned
    // cells and a Chart's types (two `1fr` columns) stay grids.
    const lineFrames = body.children
      .flatMap((id) => cardBody(nodeOf(id), nodeOf))
      .filter(isLineFrame);
    const wrapping = lineFrames.filter(
      (line) => line.layout?.flexWrap !== undefined,
    );
    expect(wrapping.map((line) => line.name)).toEqual(["Variants"]);
    expect(
      new Set(
        wrapping.map((line) =>
          JSON.stringify([line.layout?.flexWrap, line.visual.width]),
        ),
      ),
    ).toEqual(
      new Set([
        JSON.stringify([
          { kind: "set", value: "wrap" },
          { kind: "set", value: "100%" },
        ]),
      ]),
    );
    expect(
      lineFrames
        .filter((line) => line.layout?.flexWrap === undefined)
        .every(
          (line) =>
            captioned(line.children.map(nodeOf)) ||
            // (The Colors card's swatch grid.)
            line.name === "Swatches" ||
            line.name === "Types",
        ),
    ).toBe(true);
    workspace.setBreakpoint("desktop");
    workspace.dispose();
  });

  it("locked, the Library takes no edit — not even an origin's root defaults; unlocked, the ◆ is the copy and every instance follows (user 2026-10-25)", async () => {
    const { workspace, button } = await open();
    const SAMPLE = originSampleId(button.id);
    const before = placedLabel(workspace);
    workspace.showDefinition(button.id);
    const steps = workspace.history.getSnapshot().labels.length;
    expect(() =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: SAMPLE }],
          props: { label: { kind: "set", value: "Go" } },
        }),
      ),
    ).toThrow(new CatalogOriginEditError("LIBRARY_LOCKED"));
    expect(workspace.history.getSnapshot().labels.length).toBe(steps);
    expect(placedLabel(workspace)).toBe(before);
    const graph = graphOf(workspace);
    const project = graph.getEntry(graph.projectId);
    expect(project?.kind === "project" && project.overrideIds).toEqual([]);
    // Unlocked: the ◆ is the origin's copy root; its style reaches the placed instance.
    workspace.setLibraryUnlocked(true);
    const copyRoot = graph.getDefinitionOverride(button.id)!.templateRootId!;
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: copyRoot }],
        visual: { paddingTop: { kind: "set", value: 20 } },
      }),
    );
    const placedPadding = () => {
      workspace.showDefinition(undefined);
      const [item] = workspace.itemsOfNode(PLACED, 1);
      const padding = workspace.root.domInputs.get(item!.identity)!.visual
        .paddingTop;
      workspace.showDefinition(button.id);
      return padding;
    };
    expect(placedPadding()).toBe(20);
    workspace.undo();
    expect(placedPadding()).not.toBe(20);
    workspace.dispose();
  });

  it("locked, nothing on the Library page takes an edit (its samples, its own nodes); unlocked, its own nodes do", async () => {
    const { workspace, button } = await open();
    const SAMPLE = originSampleId(button.id);
    workspace.showDefinition(button.id);
    const steps = workspace.history.getSnapshot().labels.length;
    expect(() =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: SAMPLE }],
          breakpoint: "mobile",
          visual: { paddingTop: { kind: "set", value: 4 } },
        }),
      ),
    ).toThrow(CatalogOriginEditError);
    expect(() =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: SAMPLE }],
          sizing: { width: { kind: "set", value: 300 } },
        }),
      ),
    ).toThrow(CatalogOriginEditError);
    expect(workspace.history.getSnapshot().labels.length).toBe(steps);
    // The stored page's own nodes take edits as a page's do (user 2026-10-25 — library-body is a
    // page's body) — once the Library is unlocked; locked, they take none.
    const pageNodes = [
      pageNode(workspace, originInstanceId(button.id, "primary")),
      ORIGIN_VIEW_NODE,
    ];
    for (const id of pageNodes)
      expect(() =>
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id }],
            visual: { paddingTop: { kind: "set", value: 4 } },
          }),
        ),
      ).toThrow(new CatalogOriginEditError("LIBRARY_LOCKED"));
    workspace.setLibraryUnlocked(true);
    for (const id of pageNodes) {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          visual: { paddingTop: { kind: "set", value: 4 } },
        }),
      );
      workspace.undo();
    }
    workspace.setLibraryUnlocked(false);
    // A write that skips the origin view's translation never stages the sample.
    let code: string | undefined;
    try {
      workspace.root.execute(
        setFields({
          targets: [{ kind: "node", id: SAMPLE }],
          props: { label: { kind: "set", value: "X" } },
        }),
      );
    } catch (error) {
      code = (error as { code?: string }).code;
    }
    expect(code).toBe("VIEW_ENTRY_READ_ONLY");
    workspace.dispose();
  });

  it("the Component section: the sample is the origin (its instances), a placed one an instance", async () => {
    const { workspace, button } = await open();
    const SAMPLE = originSampleId(button.id);
    workspace.showDefinition(button.id);
    const graph = graphOf(workspace);
    expect(catalogComponentState(graph, SAMPLE, COMPONENTS_VIEW)).toMatchObject(
      {
        originOf: {
          definitionId: button.id,
          project: false,
          instanceIds: [PLACED],
        },
      },
    );
    expect(catalogComponentState(graph, PLACED, COMPONENTS_VIEW)).toMatchObject(
      {
        instanceOf: {
          definitionId: button.id,
          project: false,
          instanceIds: [PLACED],
        },
      },
    );
    workspace.dispose();
  });
  it("draws each origin as the DOM sizes it: circle height, owner-sized glyphs and members, track variants, slots", async () => {
    const { workspace, button } = await open();
    const lib = (name: string) =>
      `lib:definition:origin-component-${name}` as LibraryDefinitionId;
    const recordOf = (id: string) =>
      workspace.root.recordsOfSource(pageNode(workspace, id))[0]!;
    const rectOf = (id: string) =>
      workspace.root.getGeometry([recordOf(id)]).get(recordOf(id))!;
    const inputOf = (record: string) =>
      workspace.root.canvasInputs.get(record)!;
    const under = (record: string, binding: string): string[] =>
      inputOf(record).children.flatMap((child) => [
        ...(inputOf(child).bindingId === binding ? [child] : []),
        ...under(child, binding),
      ]);
    // Instances of an origin at a size, placed on the page (the Components page draws no sizes).
    const sized = (origin: string, size: string) =>
      `project:node:sized-${origin}-${size}` as NodeId;
    const sizedPairs = [
      ...["S", "M", "L"].map((size) => ["progresscircle", size] as const),
      ...[
        "select",
        "combobox",
        "datepicker",
        "daterangepicker",
        "numberfield",
      ].flatMap((origin) => [[origin, "XS"] as const, [origin, "XL"] as const]),
      ["avatargroup", "XL"] as const,
      ["buttongroup", "XS"] as const,
    ];
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: sizedPairs.map(([origin, size]) => ({
          kind: "node" as const,
          id: sized(origin, size),
          definitionId: lib(origin),
          children: [],
          props: { size: { kind: "set" as const, value: size } },
          visual: {},
          sizing: {},
          descendantOverrides: [],
        })),
        rootIds: sizedPairs.map(([origin, size]) => sized(origin, size)),
        newId: workspace.newId,
      }),
    );
    // A ProgressCircle is its diameter square (the `progress` archetype drops a bar's height).
    for (const [key, diameter] of [
      ["S", 16], // S2 ProgressCircle S (ADR-295 Phase 3c-3c)
      ["M", 32],
      ["L", 64],
    ] as const) {
      const rect = rectOf(sized("progresscircle", key));
      expect([rect.width, rect.height]).toEqual([diameter, diameter]);
    }
    // A field's button is a FieldButton instance (ComboBox · DatePicker · DateRangePicker), a
    // Select's trigger a Button instance (ADR-253): the glyph is the field rule's — XS 12 · S 14 ·
    // M 16 · L 18 · XL 20 (사용자 2026-11-13), not the Button's icon step.
    // (The field's own button — not the nav glyphs of a picker's calendar in its closed Popover,
    // ADR-256 Phase 9.)
    const inPopover = (record: string): boolean => {
      for (
        let cursor = inputOf(record).parentId;
        cursor && inputOf(cursor);
        cursor = inputOf(cursor).parentId
      )
        if (inputOf(cursor).bindingId === "popover") return true;
      return false;
    };
    // (ADR-276: a Button position's template `{icon}` glyph is there unfilled — hidden, no box.)
    const buttonGlyphs = (origin: string, size: string) =>
      under(recordOf(sized(origin, size)), "icon")
        .filter((record) => !inPopover(record) && !inputOf(record).hidden)
        .map((record) => inputOf(record).visual.iconSize);
    for (const origin of [
      "combobox",
      "select",
      "datepicker",
      "daterangepicker",
    ]) {
      expect(buttonGlyphs(origin, "XS")).toEqual([12]);
      expect(buttonGlyphs(origin, "XL")).toEqual([20]);
    }
    // A NumberField's steppers are Button instances (ADR-253) in RAC's `decrement` · `increment`
    // slots: their glyphs are the field buttons' size (XS 12 · XL 20 — 사용자 2026-11-13), not the
    // Button's scale.
    expect(buttonGlyphs("numberfield", "XS")).toEqual([12, 12]);
    expect(buttonGlyphs("numberfield", "XL")).toEqual([20, 20]);
    // A group's size reaches its members. (A calendar has no size — 2026-10-13.)
    const sizesUnder = (origin: string, size: string, binding: string) =>
      under(recordOf(sized(origin, size)), binding).map(
        (record) => inputOf(record).props.size,
      );
    expect(sizesUnder("avatargroup", "XL", "avatar")).toEqual([
      "XL",
      "XL",
      "XL",
    ]);
    expect(sizesUnder("buttongroup", "XS", "button")).toEqual(["XS", "XS"]);
    // A Card placed on a page: its regions are slots — filled ones are not marked (its footer holds
    // a Button since 2026-10-25: none is left empty).
    const CARD = "project:node:card-placed" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: CARD,
            definitionId: lib("card"),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [CARD],
        newId: workspace.newId,
      }),
    );
    const pageBounds = new Map(
      [...workspace.root.canvasInputs.keys()].flatMap((record) => {
        const rect = workspace.root.getGeometry([record]).get(record);
        return rect ? [[record, rect] as const] : [];
      }),
    );
    const placedCard = recordOf(CARD);
    expect(
      catalogSlotMarks(workspace, pageBounds, pageBounds)
        .filter((mark) => inputOf(placedCard).children.includes(mark.identity))
        .map((mark) => [
          inputOf(mark.identity).slot?.name,
          mark.empty,
          mark.role,
        ]),
    ).toEqual([]);
    workspace.showDefinition(button.id);
    // A Meter's track takes its owner's variant: the track rule paints every one of them
    // (a missing variant painted no track). (The ProgressBar has no variant — 2026-10-12.)
    // (The Meter card has no Variants line — user 2026-10-25: a negative Meter placed on the
    // page, then taken back.)
    workspace.showDefinition(undefined);
    const METER = "project:node:negative-meter" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: METER,
            definitionId: lib("meter"),
            children: [],
            props: { variant: { kind: "set", value: "negative" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [METER],
        newId: workspace.newId,
      }),
    );
    const negativeTrack = under(
      workspace.root.recordsOfSource(METER)[0]!,
      "metertrack",
    ).map((record) => inputOf(record).derivedProps?.variant);
    expect(negativeTrack).toEqual(["negative"]);
    workspace.undo();
    workspace.showDefinition(button.id);
    expect(
      Object.keys(COMPONENT_RULES_TABLE.Meter.variants).filter(
        (variant) => !(variant in COMPONENT_RULES_TABLE.MeterTrack.variants),
      ),
    ).toEqual([]);
    const bounds = new Map(
      [...workspace.root.canvasInputs.keys()].flatMap((record) => {
        const rect = workspace.root.getGeometry([record]).get(record);
        return rect ? [[record, rect] as const] : [];
      }),
    );
    // Declared slots (2026-12-15 「잠금 · 해제에 차이를 둘 필요가 있나」): a Library origin's sample
    // draws what its slots hold — locked or unlocked, no filled instance sits beside it — and only
    // a slot that holds nothing is hatched.
    const slotMarks = catalogSlotMarks(workspace, bounds, bounds);
    const marksUnder = (record: string) =>
      slotMarks.filter((mark) =>
        inputOf(record).children.includes(mark.identity),
      );
    // (ADR-310 Phase 2 `02eb776c5`: the Tabs' items are nodes in its root slot — the origin root is
    //   the slot; its TabList · TabPanels are drawn, so the slot is not marked.)
    const tabsOrigin = recordOf(originSampleId(lib("tabs")));
    expect(slotMarks.filter((mark) => mark.identity === tabsOrigin)).toEqual(
      [],
    );
    expect(inputOf(tabsOrigin).children.length).toBeGreaterThan(0);
    expect(
      inputOf(tabsOrigin).children.map(
        (child) => inputOf(child).visual.opacity,
      ),
    ).not.toContain(0);
    // A slot that has a box is hatched at that box at every zoom (a zoomed-out Components page
    // must not grow it over the row below); only one of no height gets the visible band, which
    // never exceeds 48 scene px.
    for (const mark of slotMarks)
      for (const zoom of [0.1, 0.25, 1, 4])
        if (mark.box.height > 0)
          expect(catalogSlotBand(mark.box.height, zoom)).toBe(mark.box.height);
    expect([0.25, 1, 4].map((zoom) => catalogSlotBand(0, zoom))).toEqual([
      48, 48, 12,
    ]);
    // ADR-277: the Table origin's header · body hold the starter (3 Columns · a Row) — drawn, so
    // only its slot that holds nothing (the footer — ADR-315 Phase 5) is hatched.
    const tableMarks = marksUnder(recordOf(originSampleId(lib("table"))));
    expect(tableMarks.map((mark) => [mark.empty, mark.role])).toEqual([
      [true, "origin"],
    ]);
    expect(tableMarks.every((mark) => mark.box.height > 0)).toBe(true);
    expect(tableMarks.every((mark) => mark.box.width > 0)).toBe(true);
    // A collection whose root holds its items is itself the slot: what it holds is drawn, so the
    // origin's root is not hatched either.
    const listOrigin = recordOf(originSampleId(lib("listbox")));
    expect(inputOf(listOrigin).children.length).toBeGreaterThan(0);
    expect(
      inputOf(listOrigin).children.map(
        (child) => inputOf(child).visual.opacity,
      ),
    ).not.toContain(0);
    expect(slotMarks.filter((mark) => mark.identity === listOrigin)).toEqual(
      [],
    );
    // All repeated controls fit in the group without a fixed slot height.
    for (const origin of ["togglebuttongroup", "buttongroup", "toolbar"]) {
      const empty = rectOf(originSampleId(lib(origin)));
      expect([origin, empty.height > 0, empty.height < 120]).toEqual([
        origin,
        true,
        true,
      ]);
    }
    // A Card's regions are its slots (S2 Card — ADR-256 Phase 10: preview, content, footer): the
    // origin draws what they hold, so none of the three is hatched.
    const slotNames = (record: string) =>
      marksUnder(record).map((mark) => inputOf(mark.identity).slot?.name);
    expect(slotNames(recordOf(originSampleId(lib("card"))))).toEqual([]);
    // No Slots row: the origin shows them.
    const entryOf = (id: string) =>
      graphOf(workspace).getEntry(id) as NodeEntry;
    const tabsCard = catalogComponentsPageCards(graphOf(workspace))
      .map(entryOf)
      .find((candidate) => candidate.name === "Tabs")!;
    expect(tabsCard.children.map(entryOf).map((row) => row.name)).not.toContain(
      "Slots",
    );
    workspace.dispose();
  });
  it("Library page (2026-10-21): a trigger Button is a part, not an Item; a collection keeps its sample items; a FieldButton draws its glyph; a ContextualHelp's trigger holds one Icon", async () => {
    const { workspace } = await open();
    workspace.showDefinition(COMPONENTS_VIEW);
    const graph = graphOf(workspace);
    const nodeOf = (id: string) =>
      graph.getEntry(pageNode(workspace, id)) as NodeEntry;
    const cards = catalogComponentsPageCards(graph).map(nodeOf);
    const cardOf = (name: string) => {
      const card = cards.find((candidate) => candidate.name === name);
      if (!card)
        throw new Error(
          `no card "${name}" — cards: ${cards.map((c) => c.name).join(", ")}`,
        );
      return card;
    };
    const rowsOf = (name: string) =>
      cardBody(cardOf(name), nodeOf)
        .flatMap((row) =>
          row.name === "Stage" ? row.children.map(nodeOf) : [row],
        )
        .map((row) => row.name);
    // A picker's or an overlay's trigger is a Button held once, outside any slot: a part. Its
    // items (a Menu's, a Select's) are in a popup — no Item line (the Button card has the
    // states). Live 2026-10-21: 7 cards drew the Button's 5 states as their "Item".
    // Menu shows its editable item inside the open popover.
    for (const name of [
      "Select",
      "SearchField",
      "Dialog",
      "Popover",
      "ContextualHelp",
      "Tooltip",
    ])
      expect([name, rowsOf(name)]).toEqual([
        name,
        expect.not.arrayContaining(["Item"]),
      ]);
    expect(rowsOf("Menu")).not.toContain("Item");
    for (const name of ["EventCalendar", "FullscreenDialog", "AlertDialog"])
      expect(rowsOf(name), name).not.toContain("Item");
    // A Nav's and a group's card draw their origin alone — no Item line (user 2026-10-25). (A
    // Link and a Checkbox have a card of their own; a Radio has none.)
    for (const name of [
      "Nav",
      "CheckboxGroup",
      "RadioGroup",
      "Pagination",
      "Accordion",
      "ToggleButtonGroup",
      "Toolbar",
      "ButtonGroup",
    ])
      expect([name, rowsOf(name)]).toEqual([name, [name]]);
    // Both states share one stage without a separate States or Emphasized line.
    expect(cards.some((card) => card.name === "Disclosure")).toBe(false);
    for (const name of ["Checkbox", "Switch", "ToggleButton"])
      expect(rowsOf(name)).toEqual([name, `${name} / Selected`]);
    expect(
      cards
        .filter((card) =>
          ["Link", "Checkbox", "Radio"].includes(card.name ?? ""),
        )
        .map((card) => card.name),
    ).toEqual(["Link", "Checkbox"]);
    const lib = (name: string) =>
      `lib:definition:origin-component-${name}` as LibraryDefinitionId;
    const recordOf = (id: string) =>
      workspace.root.recordsOfSource(pageNode(workspace, id))[0]!;
    const rectOf = (id: string) =>
      workspace.root.getGeometry([recordOf(id)]).get(recordOf(id))!;
    const inputOf = (record: string) =>
      workspace.root.canvasInputs.get(record)!;
    // All three collections show three entries, including each Card instance in CardView.
    for (const origin of ["listbox", "gridlist", "cardview"]) {
      const id = originSampleId(lib(origin));
      if (origin !== "cardview")
        expect(rectOf(id).height, origin).toBeLessThan(300);
      expect(
        inputOf(recordOf(id)).children.filter(
          (child) => !inputOf(child).hidden,
        ),
        origin,
      ).toHaveLength(3);
    }
    const icons = (record: string): string[] =>
      inputOf(record).children.flatMap((child) => [
        ...(workspace.root.typeOf(inputOf(child)) === "Icon" ? [child] : []),
        ...icons(child),
      ]);
    // A FieldButton on its own (ADR-276: a Button instance, no label) draws a glyph — a
    // ComboBox's or DatePicker's instance sets its own. Live 2026-10-21: an empty card.
    expect(
      icons(recordOf(originSampleId(lib("fieldbutton")))).map(
        (icon) => inputOf(icon).props.iconName,
      ),
    ).toEqual(["chevron-down"]);
    // A ContextualHelp's trigger holds one Icon — the Button origin's icon slot takes the
    // variant's glyph (resolver). Live 2026-10-21: two glyphs (ADR-276 kept the trigger's own
    // Icon child beside the Button's).
    expect(
      icons(recordOf(originSampleId(lib("contextualhelp")))).map(
        (icon) => inputOf(icon).props.iconName,
      ),
    ).toEqual(["circle-question-mark"]);
    // The base parts close the page as a Parts section (user 2026-10-21: they opened it as if
    // components of their own), each titled as a part; the palette's components come first.
    const origins = catalogBuiltinOrigins(graph.library);
    const firstPart = origins.findIndex(
      (origin) => origin.category === "parts",
    );
    expect(firstPart).toBeGreaterThan(0);
    expect(
      origins.slice(firstPart).every((origin) => origin.category === "parts"),
    ).toBe(true);
    const titleOf = (name: string) =>
      (nodeOf(cardOf(name).children[0]!).props.children as { value: string })
        .value;
    expect(titleOf("Label")).toBe("LABEL · PART");
    expect(titleOf("Button")).toBe("BUTTON");
    // Categories (2026-10-21, Framer's "what you are adding" grouping): value displays with
    // ProgressBar, Menu with the layout · navigation group, AvatarGroup with Avatar.
    const palette = getPaletteItems();
    const categoryOf = (name: string) =>
      palette.find((item) => item.type === name)!.category;
    expect(
      ["Meter", "Menu", "AvatarGroup", "CardView"].map(categoryOf),
    ).toEqual(["content", "layout", "content", "layout"]);
    // ADR-278 (user decision 2): an overlay origin's card draws its body open beside the
    // trigger — the Origin line's ◆ trigger, then the Modal · Popover · Tooltip to its right,
    // with a size; a picker's Popover (a Select's list) stays closed. The page's own instances
    // and the page canvas keep every overlay closed (`adr278OverlayBodySlot`).
    const overlayOf = (origin: string, type: string) => {
      const sample = recordOf(originSampleId(lib(origin)));
      const under = (id: string): string[] => [
        id,
        ...inputOf(id).children.flatMap(under),
      ];
      const id = under(sample).find(
        (record) => workspace.root.typeOf(inputOf(record)) === type,
      );
      expect(id, `${origin}: no ${type}`).toBeDefined();
      return id!;
    };
    // 원본 편집의 Sheet 본문은 열린 견본이며 페이지 전체를 가리는 portal이 아니다.
    const sheetOverlay = overlayOf("sheet", "SheetOverlay");
    expect(inputOf(sheetOverlay).derivedProps?._sheetViewport).toBeUndefined();
    expect(workspace.root.getLayoutInput(sheetOverlay)!.position).not.toBe(
      "fixed",
    );
    for (const [origin, type] of [
      ["dialog", "Modal"],
      ["popover", "Popover"],
      ["tooltip", "Tooltip"],
      ["contextualhelp", "Popover"],
      ["menu", "Popover"],
    ] as const) {
      const overlay = overlayOf(origin, type);
      expect([origin, inputOf(overlay).hidden ?? false]).toEqual([
        origin,
        false,
      ]);
      const sample = recordOf(originSampleId(lib(origin)));
      const trigger = inputOf(sample).children[0]!;
      const box = workspace.root.getGeometry([overlay, trigger]);
      const body = box.get(overlay)!;
      const button = box.get(trigger)!;
      expect([origin, body.width > 0 && body.height > 0]).toEqual([
        origin,
        true,
      ]);
      // (A Dialog's and a Popover's body under it — user 2026-10-25.)
      expect([
        origin,
        origin === "dialog" || origin === "popover"
          ? body.y >= button.y + button.height
          : body.x >= button.x + button.width,
      ]).toEqual([origin, true]);
    }
    // A Dialog's body line, Modal and Dialog fill the card's width (user 2026-10-25).
    {
      const modal = overlayOf("dialog", "Modal");
      const dialog = inputOf(modal).children[0]!;
      const line = recordOf(
        `${originCardId(lib("dialog")).slice(0, -"/card".length)}/origin/body-line`,
      );
      const card = recordOf(originCardId(lib("dialog")));
      const box = workspace.root.getGeometry([card, line, modal, dialog]);
      const inner = box.get(card)!.width - 2 * 24;
      expect(
        [line, modal, dialog].map((id) => Math.round(box.get(id)!.width)),
      ).toEqual([inner, inner, inner].map(Math.round));
    }
    expect(inputOf(overlayOf("select", "Popover")).hidden).toBe(true);
    workspace.dispose();
  });
});
