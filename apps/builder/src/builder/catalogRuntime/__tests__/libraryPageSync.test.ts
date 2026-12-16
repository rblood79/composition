/**
 * User 2026-10-31 「toast 컴퍼넌트 origin 이 library 에 없다」 — the Library page is stored the first
 * time it opens (ADR-282 Phase 3), so an origin that joined the palette later (Toast — 295 후속 C9)
 * never got a card there. The stored Library page records the origins it has given a card
 * (`PageEntry.originIds`): an origin not listed gets its card on open, in Library order, with no
 * history entry; a card the user deleted is not given again (user 2026-10-31 「Library 에서 지운
 * 카드는 다시 넣지 마라」); a page stored before the list gives every missing card once.
 */
import "fake-indexeddb/auto";
import { tokenToCSSVar } from "@composition/rendering";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { removeTargets } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
  PageEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogOperation } from "../../../../../../packages/shared/src/catalog/transactions/transaction";
import {
  LIBRARY_CARD_AREA,
  placeCards,
  placeLibraryCards,
  catalogComponentPageId,
  catalogComponentsPageCards,
} from "../componentsPage";
import {
  COMPONENTS_VIEW,
  componentPageNodeId,
  ORIGIN_VIEW_NODE,
  PROJECT_ORIGIN_VIEW_NODE,
  originCardId,
  originInstanceId,
  originSampleId,
} from "../originView";
import {
  catalogCreationStyle,
  catalogPaletteDefinitionId,
} from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const LIBRARY_PAGE = catalogComponentPageId(COMPONENTS_VIEW);

/** A project whose Library page is stored (opened once), then closed. */
async function stored() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:library-sync" as const,
        name: "Library sync",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `library-sync-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const graph = workspace.runtime.graph;
  const origin = (type: string) =>
    catalogPaletteDefinitionId(library, type) as LibraryDefinitionId;
  workspace.showDefinition(COMPONENTS_VIEW);
  workspace.showDefinition(undefined);
  const toastCard = componentPageNodeId(originCardId(origin("Toast")));
  const alertCard = componentPageNodeId(originCardId(origin("InlineAlert")));
  const body = () => {
    const entry = graph.storedEntry(ORIGIN_VIEW_NODE);
    return entry?.kind === "node" ? entry.children : [];
  };
  const page = () => graph.storedEntry(LIBRARY_PAGE) as PageEntry;
  const subtree = (id: string): string[] => {
    const entry = graph.storedEntry(id);
    return entry?.kind === "node"
      ? [id, ...entry.children.flatMap(subtree)]
      : [id];
  };
  /** The page as one stored before Toast joined: no Toast card, `originIds` as given. */
  const withoutToast = (originIds: readonly string[] | undefined) => {
    const removed = subtree(toastCard);
    const { originIds: _, ...rest } = page();
    workspace.runtime.load("Old page", [
      ...removed.map((id): CatalogOperation => ({
        kind: "remove",
        id: id as NodeId,
      })),
      {
        kind: "put",
        entry: {
          ...graph.storedEntry(ORIGIN_VIEW_NODE)!,
          children: body().filter((id) => id !== toastCard),
        } as never,
      },
      {
        kind: "put",
        entry: (originIds ? { ...rest, originIds } : rest) as never,
      },
    ]);
    expect(graph.storedEntry(toastCard)).toBeUndefined();
    return removed;
  };
  const toastBack = (removed: string[]) => {
    expect(body()[body().indexOf(alertCard) + 1]).toBe(toastCard);
    // The same card as a fresh page stores: every node back, the ◆ holder pointing at the origin.
    expect(subtree(toastCard).sort()).toEqual([...removed].sort());
    expect(
      subtree(toastCard).some((id) => {
        const entry = graph.storedEntry(id);
        return entry?.kind === "node" && entry.originOf === origin("Toast");
      }),
    ).toBe(true);
  };
  return {
    workspace,
    graph,
    origin,
    toastCard,
    alertCard,
    body,
    page,
    withoutToast,
    toastBack,
  };
}

// ADR-306 — the Library page stores its Chart type cards once the families are loaded.
beforeAll(preloadChartFamilies);

it("uses Surface pasteboard for the Library body and updates only the old default", async () => {
  const { workspace, graph } = await stored();
  const library = () => graph.storedEntry(ORIGIN_VIEW_NODE) as NodeEntry;
  const background = (name: string) =>
    catalogCreationStyle({
      style: { backgroundColor: tokenToCSSVar(`{color.${name}}`) },
    }).visual.backgroundColor;
  const pasteboard = {
    kind: "set",
    value: { kind: "token", tokenId: "lib:token:color_pasteboard" },
  };
  expect(library().visual.backgroundColor).toEqual(pasteboard);
  const reopenWith = (name: string) => {
    const root = library();
    workspace.runtime.load("Stored Library background", [
      {
        kind: "put",
        entry: {
          ...root,
          visual: { ...root.visual, backgroundColor: background(name) },
        },
      },
    ]);
    workspace.showDefinition(COMPONENTS_VIEW);
    workspace.showDefinition(undefined);
  };
  reopenWith("neutral-subtle");
  expect(library().visual.backgroundColor).toEqual(pasteboard);
  reopenWith("accent");
  expect(library().visual.backgroundColor).toEqual(background("accent"));
  workspace.dispose();
});

it("creates an empty Local body with the same defaults as a route page", async () => {
  const { workspace, graph } = await stored();
  const home = graph.storedEntry("project:node:home-body") as NodeEntry;
  expect(graph.storedEntry(PROJECT_ORIGIN_VIEW_NODE)).toEqual({
    ...home,
    id: PROJECT_ORIGIN_VIEW_NODE,
  });
  workspace.dispose();
});

it("removes the old Local placeholder and generated grid defaults, preserving other frames and authored fields", async () => {
  const { workspace, graph } = await stored();
  const local = () => graph.storedEntry(PROJECT_ORIGIN_VIEW_NODE) as NodeEntry;
  const empty = componentPageNodeId(PROJECT_ORIGIN_VIEW_NODE + "/empty/card");
  const other = "project:node:own-frame" as NodeId;
  const frame = (id: NodeId, name: string): NodeEntry => ({
    kind: "node",
    id,
    name,
    definitionId: "lib:definition:type-frame",
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  });
  const old = catalogCreationStyle({
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
      gridAutoRows: "max-content",
      padding: 16,
      gap: 16,
      paddingLeft: 30,
      backgroundColor: tokenToCSSVar("{color.neutral-subtle}"),
    },
  });
  const custom = catalogCreationStyle({
    style: { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" },
  }).layout!;
  const { name: _, ...body } = local();
  workspace.runtime.load("Legacy Local", [
    { kind: "put", entry: frame(empty, "No components") },
    { kind: "put", entry: frame(other, "Frame") },
    {
      kind: "put",
      entry: {
        ...body,
        ...old,
        children: [empty, other],
        responsive: {
          tablet: { layout: custom },
          mobile: {
            layout: catalogCreationStyle({
              style: { gridTemplateColumns: "repeat(1, minmax(0, 1fr))" },
            }).layout!,
          },
        },
      },
    },
  ]);
  workspace.showDefinition(COMPONENTS_VIEW);
  expect(graph.storedEntry(empty)).toBeUndefined();
  expect(local().children).toEqual([other]);
  expect(local().name).toBe("Body");
  expect(local().layout).toBeUndefined();
  expect(local().visual).toEqual({ paddingLeft: { kind: "set", value: 30 } });
  expect(local().responsive).toEqual({ tablet: { layout: custom } });
  const revision = graph.revision;
  workspace.showDefinition(undefined);
  workspace.showDefinition(COMPONENTS_VIEW);
  expect(graph.revision).toBe(revision);
  workspace.dispose();
});

describe("stored Library page follows the built-in origins", () => {
  it("removes only the old Toast and LinkButton Variants frames on reopen", async () => {
    const { workspace, graph, origin } = await stored();
    const get = (id: NodeId) => graph.storedEntry(id) as NodeEntry;
    const card = (name: string) =>
      get(componentPageNodeId(originCardId(origin(name))));
    const button = card("Button");
    const removed: NodeId[] = [];
    for (const name of ["Toast", "LinkButton"]) {
      const host = card(name);
      expect(host.children).toHaveLength(2);
      const frame = componentPageNodeId(
        `${ORIGIN_VIEW_NODE}/origin/${origin(name)}/lines`,
      );
      const sample = componentPageNodeId(
        originInstanceId(origin(name), "negative"),
      );
      removed.push(frame, sample);
      workspace.runtime.load("Old Variants frame", [
        {
          kind: "put",
          entry: { ...host, children: [...host.children, frame] },
        },
        {
          kind: "put",
          entry: { ...get(button.children[2]!), id: frame, children: [sample] },
        },
        {
          kind: "put",
          entry: {
            kind: "node",
            id: sample,
            definitionId: origin(name),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        },
      ]);
    }
    workspace.showDefinition(COMPONENTS_VIEW);
    for (const id of removed) expect(graph.storedEntry(id)).toBeUndefined();
    for (const name of ["Toast", "LinkButton"]) {
      const children = card(name).children;
      expect(children).toHaveLength(2);
      expect(get(children[1]!).originOf).toBe(origin(name));
    }
    expect(card("Button")).toEqual(button);
    expect(workspace.runtime.historyDepth.undo).toBe(0);
    const revision = graph.revision;
    workspace.showDefinition(undefined);
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(graph.revision).toBe(revision);
    workspace.dispose();
  });

  it.each(["Checkbox", "ToggleButton"])(
    "adds the selected %s once to a saved single-control stage and respects later deletion",
    async (name) => {
      const { workspace, graph, origin } = await stored();
      const control = origin(name);
      const id = componentPageNodeId(originInstanceId(control, "selected"));
      const card = graph.storedEntry(
        componentPageNodeId(originCardId(control)),
      ) as NodeEntry;
      const stage = () => graph.storedEntry(card.children[1]!) as NodeEntry;
      expect(stage().children).toEqual([id]);
      workspace.runtime.load("Previous single toggle", [
        { kind: "remove", id },
        {
          kind: "put",
          entry: {
            ...stage(),
            children: [],
            visual: { ...stage().visual, gap: { kind: "set", value: 12 } },
            layout: {
              ...stage().layout,
              flexDirection: { kind: "set", value: "row" },
            },
          },
        },
      ]);
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(stage().children).toEqual([id]);
      expect(stage().layout?.flexDirection).toEqual({
        kind: "set",
        value: name === "ToggleButton" ? "row" : "column",
      });
      expect(workspace.itemsOfNode(id)).toHaveLength(1);
      workspace.setLibraryUnlocked(true);
      workspace.execute(removeTargets({ targets: [{ kind: "node", id }] }));
      workspace.setLibraryUnlocked(false);
      workspace.showDefinition(undefined);
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(workspace.itemsOfNode(id)).toHaveLength(0);
      workspace.dispose();
    },
  );

  it("updates the old paired ToggleButton stage to a row without replacing its selected instance", async () => {
    const { workspace, graph, origin } = await stored();
    const toggle = origin("ToggleButton");
    const card = graph.storedEntry(
      componentPageNodeId(originCardId(toggle)),
    ) as NodeEntry;
    const stage = () => graph.storedEntry(card.children[1]!) as NodeEntry;
    const selected = stage().children;
    workspace.runtime.load("Previous paired toggle", [
      {
        kind: "put",
        entry: {
          ...stage(),
          layout: {
            ...stage().layout,
            flexDirection: { kind: "set", value: "column" },
          },
          visual: { ...stage().visual, gap: { kind: "set", value: 2 } },
        },
      },
    ]);
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(stage().children).toEqual(selected);
    expect(stage().layout?.flexDirection).toEqual({
      kind: "set",
      value: "row",
    });
    expect(stage().visual.gap).toEqual({ kind: "set", value: 8 });
    workspace.dispose();
  });

  it.each(["GridList", "Menu"])(
    "hides a saved %s Item line without deleting its frame or saving the sample selection",
    async (host) => {
      const { workspace, graph, origin } = await stored();
      const group = origin(host);
      const item: LibraryDefinitionId = `lib:definition:origin-component-${host.toLowerCase()}-item-default`;
      const card = graph.storedEntry(
        componentPageNodeId(originCardId(group)),
      ) as NodeEntry;
      const line = componentPageNodeId(
        `${ORIGIN_VIEW_NODE}/origin/${group}/lines`,
      );
      const cell = componentPageNodeId(
        `${ORIGIN_VIEW_NODE}/origin/${group}/line/items/1`,
      );
      workspace.runtime.load("Earlier collection card", [
        {
          kind: "put",
          entry: {
            ...card,
            id: cell,
            name: "Item",
            children: [],
            originOf: item,
          },
        },
        {
          kind: "put",
          entry: { ...card, id: line, name: "Item", children: [cell] },
        },
        { kind: "put", entry: { ...card, children: [...card.children, line] } },
      ]);
      const before = graph.exportDocument();
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(workspace.itemsOfNode(line)).toHaveLength(0);
      expect(workspace.itemsOfNode(originSampleId(item))).toHaveLength(1);
      expect(graph.exportDocument()).toEqual(before);
      workspace.setLibraryUnlocked(true);
      const fork = graph.getDefinitionOverride(group)!;
      const copy =
        host === "Menu"
          ? fork.templateMap!["lib:template:component-menu__menu"]!
          : fork.templateRootId!;
      const template = graph.storedEntry(copy) as NodeEntry;
      expect(template.props.selectionMode).toEqual({
        kind: "set",
        value: host === "Menu" ? "{selectionMode}" : "none",
      });
      expect(template.props.selectedKeys).toBeUndefined();
      expect(workspace.itemsOfNode(line)).toHaveLength(0);
      expect(
        workspace.libraryOriginItems(
          graph.getDefinitionOverride(item)!.templateRootId!,
        ),
      ).toHaveLength(1);
      workspace.showDefinition(undefined);
      expect(graph.storedEntry(line)).toBeDefined();
      workspace.dispose();
    },
  );

  it("shows one origin on a saved page that still owns the two older cards without rewriting its frames", async () => {
    const { workspace, graph, origin, body, toastCard, page } = await stored();
    const parts = ["StepList", "Disclosure"].map(origin);
    const cards = parts.map((id) => componentPageNodeId(originCardId(id)));
    const frame = graph.storedEntry(toastCard) as NodeEntry;
    const root = graph.storedEntry(ORIGIN_VIEW_NODE) as NodeEntry;
    workspace.runtime.load("Earlier Library", [
      ...cards.map((id, i): CatalogOperation => ({
        kind: "put",
        entry: {
          ...frame,
          id,
          children: [],
          originOf: parts[i],
          name: "Custom title",
        },
      })),
      {
        kind: "put",
        entry: { ...root, children: [...root.children, ...cards] },
      },
      {
        kind: "put",
        entry: { ...page(), originIds: [...page().originIds!, ...parts] },
      },
    ]);
    const revision = graph.revision;
    for (let i = 0; i < 2; i++) {
      workspace.showDefinition(COMPONENTS_VIEW);
      for (const card of cards) {
        expect(catalogComponentsPageCards(graph)).not.toContain(card);
        expect(workspace.itemsOfNode(card)).toHaveLength(0);
        expect(body()).toContain(card);
      }
      for (const part of parts)
        expect(workspace.itemsOfNode(originSampleId(part))).toHaveLength(1);
      workspace.showDefinition(undefined);
    }
    expect(graph.revision).toBe(revision);
    workspace.dispose();
  });

  it.each([
    { paletteOrder: true, previousSpans: "current", moved: false },
    { paletteOrder: true, previousSpans: "all", moved: false },
    { paletteOrder: true, previousSpans: "current", moved: true },
    { paletteOrder: false, previousSpans: "all", moved: false },
    { paletteOrder: false, previousSpans: "toggles", moved: false },
    { paletteOrder: false, previousSpans: "all", moved: true },
  ])(
    "updates an automatic grid once and preserves manual placement ($paletteOrder, $previousSpans, $moved)",
    async ({ paletteOrder, previousSpans, moved }) => {
      const { workspace, graph, body, page } = await stored();
      const frame = (id: NodeId) => graph.storedEntry(id) as NodeEntry;
      const original = body();
      const palette = [
        original[0]!,
        ...page().originIds!.map((id) => componentPageNodeId(originCardId(id))),
      ];
      const areas: typeof LIBRARY_CARD_AREA =
        previousSpans !== "current"
          ? {
              ...LIBRARY_CARD_AREA,
              ToggleButton: [1, 1],
              ToggleButtonGroup: [4, 1],
              DateRangePicker: [4, 1],
              ...(previousSpans === "all"
                ? { Toast: [6, 3] as const, LinkButton: [3, 2] as const }
                : {}),
            }
          : LIBRARY_CARD_AREA;
      const placements = paletteOrder
        ? placeCards(palette, (id) => areas[frame(id).name!]!, 12)
        : placeLibraryCards(
            new Map(original.map((id) => [id, frame(id).name!])),
            areas,
          );
      const coords = (ids: readonly NodeId[]) =>
        ids.map((id) => [id, frame(id).layout]);
      const grouped = coords(original);
      workspace.runtime.load("Saved automatic grid", [
        ...placements.map(
          ({ item, column, row, columns, rows }, i): CatalogOperation => ({
            kind: "put",
            entry: {
              ...frame(item),
              layout: {
                ...frame(item).layout,
                gridColumnStart: { kind: "set", value: String(column + 1) },
                gridColumnEnd: { kind: "set", value: `span ${columns}` },
                gridRowEnd: { kind: "set", value: `span ${rows}` },
                gridRowStart: {
                  kind: "set",
                  value: String(moved && i === 1 ? 80 : row + 1),
                },
              },
            },
          }),
        ),
        {
          kind: "put",
          entry: {
            ...frame(ORIGIN_VIEW_NODE),
            children: paletteOrder ? palette : original,
          },
        },
      ]);
      const saved = coords(body());
      expect(saved).not.toEqual(grouped);
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(coords(body())).toEqual(moved ? saved : grouped);
      const revision = graph.revision;
      workspace.showDefinition(undefined);
      workspace.showDefinition(COMPONENTS_VIEW);
      expect(graph.revision).toBe(revision);
      expect(workspace.history.getSnapshot().labels).toEqual([]);
      workspace.dispose();
    },
  );

  it("a new Library page records the origins it gave a card", async () => {
    const { workspace, page, origin, body, alertCard, toastCard } =
      await stored();
    expect(page().originIds).toContain(origin("Toast"));
    expect(page().originIds).toContain(origin("ColorSwatch"));
    expect(body()[body().indexOf(alertCard) + 1]).toBe(toastCard);
    workspace.dispose();
  });

  it("an origin the page has not given (Toast joined later) gets its card on open — after InlineAlert's, no history; then nothing to do", async () => {
    const { workspace, graph, origin, page, withoutToast, toastBack } =
      await stored();
    const removed = withoutToast(
      page().originIds!.filter((id) => id !== origin("Toast")),
    );
    const history = workspace.history.getSnapshot().labels;
    workspace.showDefinition(COMPONENTS_VIEW);
    toastBack(removed);
    expect(page().originIds).toContain(origin("Toast"));
    expect(workspace.history.getSnapshot().labels).toEqual(history);
    const revision = graph.revision;
    workspace.showDefinition(undefined);
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(graph.revision).toBe(revision);
    workspace.dispose();
  });

  it("a page stored before the list gives every missing card once, then records them", async () => {
    const { workspace, origin, page, withoutToast, toastBack } = await stored();
    const removed = withoutToast(undefined);
    workspace.showDefinition(COMPONENTS_VIEW);
    toastBack(removed);
    expect(page().originIds).toContain(origin("Toast"));
    workspace.dispose();
  });

  it("a card the user deleted is not given again", async () => {
    const { workspace, graph, page, origin, toastCard } = await stored();
    workspace.showDefinition(COMPONENTS_VIEW);
    workspace.setLibraryUnlocked(true);
    workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: toastCard }] }),
    );
    workspace.setLibraryUnlocked(false);
    expect(graph.storedEntry(toastCard)).toBeUndefined();
    workspace.showDefinition(undefined);
    const revision = graph.revision;
    workspace.showDefinition(COMPONENTS_VIEW);
    expect(graph.storedEntry(toastCard)).toBeUndefined();
    expect(graph.revision).toBe(revision);
    expect(page().originIds).toContain(origin("Toast"));
    workspace.dispose();
  });
});
